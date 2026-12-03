from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse


BASE_DIR = Path(__file__).resolve().parent.parent

app = FastAPI(
    title="SHADROP Auth Test",
    version="1.0.0"
)


@app.get("/")
async def home():

    return FileResponse(
        BASE_DIR / "webapp" / "auth-test.html"
    )


@app.get("/api/health")
async def health():

    return {
        "project": "SHADROP DEMO",
        "status": "ok"
    }