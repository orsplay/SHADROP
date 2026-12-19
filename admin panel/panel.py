from contextlib import closing, contextmanager
from pathlib import Path
from getpass import getpass
import hashlib
import re
import secrets
import sqlite3
import time
from threading import BoundedSemaphore

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT.parent.parent / "SHADROP-ADMIN" / "frontend"
if not (FRONTEND / "index.html").is_file():
    FRONTEND = ROOT
DB = ROOT.parent / "backend" / "shadrop.db"
AUTH = ROOT / "private.sqlite3"
router = APIRouter(prefix="/admin")


@contextmanager
def accounts():
    with closing(sqlite3.connect(AUTH)) as db, db:
        db.row_factory = sqlite3.Row
        db.executescript("""
        CREATE TABLE IF NOT EXISTS staff(
          email TEXT PRIMARY KEY, salt BLOB, digest BLOB, owner INTEGER NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS only_owner ON staff(owner) WHERE owner=1;
        CREATE TABLE IF NOT EXISTS sessions(
          token TEXT PRIMARY KEY, email TEXT, expires INTEGER);
        CREATE TABLE IF NOT EXISTS disabled_staff(email TEXT PRIMARY KEY);
        CREATE TABLE IF NOT EXISTS attempts(ip TEXT, email TEXT, ts INTEGER);
        """)
        yield db


_slots = BoundedSemaphore(2)


def derive(password, salt):
    with _slots:
        return hashlib.scrypt(password.encode(), salt=salt, n=131072, r=8, p=1, maxmem=256*1024**2)


def add(email, password, owner=False):
    email = email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email) or len(email)>254:
        raise ValueError("Проверьте адрес почты")
    if not 15 <= len(password) <= 128:
        raise ValueError("Пароль должен содержать от 15 до 128 символов")
    salt = secrets.token_bytes(16)
    digest = derive(password, salt)
    with accounts() as db:
        db.execute("INSERT INTO staff VALUES(?,?,?,?)",(email,salt,digest,int(owner)))


def token(request):
    return hashlib.sha256(request.cookies.get("shadrop_admin","").encode()).hexdigest()


def check(request):
    if request.headers.get("X-Panel") != "1":
        raise HTTPException(403)
    local = request.url.hostname in ("localhost","127.0.0.1")
    if request.url.scheme != "https" and not local:
        raise HTTPException(403)
    if request.method == "POST" and request.headers.get("origin") != str(request.base_url).rstrip("/"):
        raise HTTPException(403)


def current(request, owner=False):
    check(request)
    with accounts() as db:
        row = db.execute("""SELECT email,owner FROM sessions JOIN staff USING(email)
            WHERE token=? AND expires>? AND email NOT IN (SELECT email FROM disabled_staff)""",(token(request),time.time())).fetchone()
    if not row:
        raise HTTPException(401)
    if owner and not row["owner"]:
        raise HTTPException(403)
    return dict(row)


class Credentials(BaseModel):
    email: str
    password: str


@router.get("", include_in_schema=False)
def home():
    return FileResponse(FRONTEND/"index.html", headers={"Cache-Control":"no-store",
        "Content-Security-Policy":"default-src 'none'; font-src 'self'; img-src 'self'; script-src 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"})



BANNERS = ROOT.parent/"webapp"/"assets"/"icons"/"banners"


@router.get("/assets/{name}")
def assets(name: str):
    if name == "style.css":
        return FileResponse(FRONTEND/name,media_type="text/css",headers={"Cache-Control":"no-cache"})
    if name in ("Onest.ttf","Unbounded.ttf","ScienceGothic.ttf"):
        return FileResponse(FRONTEND/"fonts"/name)
    if re.fullmatch(r"banner-[0-9]+[.]webp",name) and (BANNERS/name).is_file():
        return FileResponse(BANNERS/name)
    raise HTTPException(404)


@router.get("/section/{section}")
def section_data(section: str, request: Request, response: Response, page: int=0):
    current(request,section=="staff")
    response.headers["Cache-Control"]="no-store"
    if section=="staff":
        with accounts() as db:
            return [list(r) for r in db.execute("SELECT email,owner,email IN (SELECT email FROM disabled_staff) FROM staff ORDER BY owner DESC,email")]
    if section=="banners":
        return sorted(f.name for f in BANNERS.glob("banner-*.webp") if re.fullmatch(r"banner-[0-9]+[.]webp",f.name))
    queries={
        "payments": """SELECT t.type,u.telegram_id,t.amount,t.created_at FROM transactions t
            JOIN users u ON u.id=t.user_id ORDER BY t.created_at DESC,t.id DESC""",
        "gifts": """SELECT i.collection,i.model,u.telegram_id,i.acquired_at FROM inventory i
            JOIN users u ON u.id=i.user_id ORDER BY i.acquired_at DESC,i.id DESC"""
    }
    if section not in queries:
        raise HTTPException(404)
    with closing(sqlite3.connect(DB.as_uri()+"?mode=ro",uri=True)) as db:
        return [list(r) for r in db.execute(queries[section]+" LIMIT 16 OFFSET ?",(15*max(0,min(page,10000000)),))]


@router.get("/status")
def status(request: Request, response: Response):
    check(request)
    response.headers["Cache-Control"]="no-store"
    with accounts() as db:
        return {"ready": bool(db.execute("SELECT 1 FROM staff WHERE owner=1").fetchone())}


@router.post("/login")
def login(data: Credentials, request: Request, response: Response):
    check(request)
    email = data.email.strip().lower()[:255]
    now = int(time.time())
    ip = request.client.host
    with accounts() as db:
        db.execute("DELETE FROM attempts WHERE ts<?",(now-600,))
        if db.execute("SELECT count(*) FROM attempts WHERE ip=? OR email=?", (ip,email)).fetchone()[0]>=8:
            raise HTTPException(429,"Повторите через 10 минут")
        attempt = db.execute("INSERT INTO attempts VALUES(?,?,?)",(ip,email,now)).lastrowid
        row = db.execute("SELECT * FROM staff WHERE email=?", (email,)).fetchone()
    digest = derive(data.password[:129], row["salt"] if row else bytes(16))
    if not row or not secrets.compare_digest(row["digest"],digest):
        raise HTTPException(401,"Неверная почта или пароль")
    key = secrets.token_urlsafe(32)
    with accounts() as db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM disabled_staff WHERE email=?", (email,)).fetchone():
            raise HTTPException(403,"Доступ приостановлен. Обратитесь к владельцу.")
        db.execute("DELETE FROM attempts WHERE rowid=? AND ip=? AND email=?",(attempt,ip,email))
        db.execute("DELETE FROM sessions WHERE expires<=? OR token=?", (now,token(request)))
        db.execute("INSERT INTO sessions VALUES(?,?,?)",(hashlib.sha256(key.encode()).hexdigest(),email,now+28800))
    response.set_cookie("shadrop_admin",key,httponly=True,secure=request.url.scheme=="https",
                        samesite="strict",path="/admin",max_age=28800)
    return {"ok":True}


@router.post("/logout")
def logout(request: Request, response: Response):
    check(request)
    with accounts() as db:
        db.execute("DELETE FROM sessions WHERE token=?",(token(request),))
    response.delete_cookie("shadrop_admin",path="/admin")
    return {"ok":True}


@router.post("/staff")
def create(data: Credentials, request: Request):
    current(request,True)
    try:
        add(data.email,data.password)
    except ValueError as exc:
        raise HTTPException(400,str(exc))
    except sqlite3.IntegrityError:
        raise HTTPException(409,"Эта почта уже занята")
    return {"ok":True}


class AccessChange(BaseModel):
    email: str
    disabled: bool


@router.post("/staff/access")
def change_access(data: AccessChange, request: Request):
    current(request, True)
    with accounts() as db:
        db.execute("BEGIN IMMEDIATE")
        args = (data.email.strip().lower(),)
        if not db.execute("SELECT 1 FROM staff WHERE email=? AND owner=0", args).fetchone():
            raise HTTPException(403, "Можно менять доступ только сотрудникам")
        if data.disabled:
            db.execute("INSERT OR IGNORE INTO disabled_staff VALUES(?)", args)
            db.execute("DELETE FROM sessions WHERE email=?", args)
        else:
            db.execute("DELETE FROM disabled_staff WHERE email=?", args)
    return {"ok": True}


@router.get("/api")
def api(request: Request,response: Response,q: str="",page: int=0):
    user=current(request)
    response.headers["Cache-Control"]="no-store"
    try:
        return dict(overview(q.strip().lstrip("@")[:100], max(0,min(page,10000000))),account=user)
    except sqlite3.Error:
        raise HTTPException(503,"Не удалось прочитать базу SHADROP")

def overview(query, page):
    with closing(sqlite3.connect(DB.as_uri() + "?mode=ro", uri=True)) as db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN")
        totals = [db.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
                  for table in ("users", "inventory", "transactions")]
        rows = db.execute("""
            SELECT u.telegram_id, u.username, u.first_name,
                   u.last_login, (SELECT count(*) FROM inventory WHERE user_id=u.id) gifts
            FROM users u
            WHERE instr(lower(coalesce(u.username,'')),lower(?)) OR instr(cast(u.telegram_id as text),?)
            ORDER BY u.last_login DESC,u.id DESC LIMIT 16 OFFSET ?
        """, (query, query, page * 15)).fetchall()
        recent = db.execute("""
            SELECT u.telegram_id,t.type,t.amount,t.created_at FROM transactions t
            JOIN users u ON u.id=t.user_id ORDER BY t.created_at DESC,t.id DESC LIMIT 10
        """)
        return dict(totals=totals, users=list(map(dict, rows[:15])),
                    more=len(rows)>15, recent=list(map(dict, recent)))



if __name__ == "__main__":
    import uvicorn
    import webbrowser
    from threading import Timer
    from fastapi import FastAPI

    with accounts() as db:
        setup = not db.execute("SELECT 1 FROM staff WHERE owner=1").fetchone()
    if setup:
        print("Первый запуск. Создайте аккаунт владельца на этом компьютере.")
        while True:
            email = input("Почта: ")
            password = getpass("Пароль (15–128 символов): ")
            if password != getpass("Повторите пароль: "):
                print("Пароли не совпадают")
                continue
            try:
                add(email,password,True)
                del password
                break
            except ValueError as exc:
                print(exc)
    app = FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
    app.include_router(router)
    Timer(1,webbrowser.open,args=["http://127.0.0.1:8765/admin"]).start()
    uvicorn.run(app,host="127.0.0.1",port=8765,proxy_headers=False)



