from pathlib import Path
from dotenv import load_dotenv
import os

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

PROJECT_NAME = "SHADROP"
VERSION = "1.0.0"

BOT_TOKEN = os.getenv("BOT_TOKEN")

DATABASE_PATH = BASE_DIR / "backend" / "shadrop.db"

DATABASE_URL = f"sqlite:///{DATABASE_PATH.as_posix()}"

START_DEMO_BALANCE = 0