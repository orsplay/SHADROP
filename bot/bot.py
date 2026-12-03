import asyncio
import os

from pathlib import Path
from dotenv import load_dotenv

from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import (
    Message,
    InlineKeyboardMarkup,
    InlineKeyboardButton,
    WebAppInfo
)


# ===== НАСТРОЙКИ =====

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

TOKEN = os.getenv("BOT_TOKEN")
WEB_APP_URL = os.getenv("DEMO_WEB_APP_URL")

if not TOKEN:
    raise RuntimeError("BOT_TOKEN не найден в .env")

bot = Bot(token=TOKEN)
dp = Dispatcher()


# ===== КОМАНДА /START =====

@dp.message(CommandStart())
async def start(message: Message):

    if not WEB_APP_URL:
        await message.answer(
            "SHADROP находится в разработке."
        )
        return

    keyboard = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text="Открыть демо SHADROP",
                    web_app=WebAppInfo(
                        url=WEB_APP_URL
                    )
                )
            ]
        ]
    )

    await message.answer(
        "Добро пожаловать в SHADROP!\n\n"
        "Демонстрационная версия приложения.",
        reply_markup=keyboard
    )


# ===== ЗАПУСК БОТА =====

async def main():

    print("SHADROP: Бот запущен")

    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())