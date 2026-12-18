from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from backend.database import init_db
from backend.routes import auth, balance


BASE_DIR = Path(__file__).resolve().parent.parent

WEBAPP_DIR = BASE_DIR / "webapp"


@asynccontextmanager
async def lifespan(app: FastAPI):

    init_db()

    print("SHADROP: База данных подключена")
    print("SHADROP: Frontend подключён")

    yield


app = FastAPI(
    title="SHADROP API",
    version="1.0.0",
    lifespan=lifespan
)


# ===== API =====

app.include_router(auth.router)
app.include_router(balance.router)


@app.get("/api/health")
async def health():

    return {
        "project": "SHADROP",
        "status": "ok",
        "backend": "working",
        "version": "1.0.0"
    }


# ===== FRONTEND =====

app.mount(
    "/",
    StaticFiles(
        directory=str(WEBAPP_DIR),
        html=True
    ),
    name="webapp"
)