from contextlib import asynccontextmanager
from pathlib import Path
from importlib.util import module_from_spec, spec_from_file_location

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from backend.database import init_db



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

# Telegram sign-in and the player ledger are handled by shadrop-player.
# Do not mount the retired SQLite simulation endpoints.

admin_spec = spec_from_file_location("shadrop_admin", BASE_DIR / "admin panel" / "panel.py")
admin = module_from_spec(admin_spec)
admin_spec.loader.exec_module(admin)
app.include_router(admin.router)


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
