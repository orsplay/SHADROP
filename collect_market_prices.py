
import asyncio
import os
import json

from pathlib import Path
from datetime import datetime, timezone
from dotenv import load_dotenv
from telethon import TelegramClient
from telethon.errors import FloodWaitError
from telethon.tl.functions.payments import GetResaleStarGiftsRequest

load_dotenv()

API_ID = os.getenv("API_ID") or os.getenv("TELEGRAM_API_ID")
API_HASH = os.getenv("API_HASH") or os.getenv("TELEGRAM_API_HASH")

GIFT_ID = 5936013938331222567
COLLECTION = "Plush Pepe"

MODELS_FILE = Path("catalog_export/Plush_Pepe/models.json")
OUTPUT_FILE = Path("market_prices.json")

if not API_ID or not API_HASH:
    raise SystemExit("API_ID или API_HASH не найдены")

client = TelegramClient(
    "shadrop_catalog",
    int(API_ID),
    API_HASH
)


async def main():
    if not MODELS_FILE.exists():
        raise SystemExit("Файл models.json не найден")

    data = json.loads(MODELS_FILE.read_text(encoding="utf-8"))

    prices = {
        model["name"]: {
            "floor_stars": None,
            "floor_ton": None,
            "listings": 0
        }
        for model in data["models"]
    }

    await client.connect()

    try:
        if not await client.is_user_authorized():
            print("Сессия не авторизована")
            return

        offset = ""
        seen_offsets = set()
        seen_gifts = set()
        page = 0

        while True:
            try:
                result = await client(
                    GetResaleStarGiftsRequest(
                        gift_id=GIFT_ID,
                        offset=offset,
                        limit=50,
                        sort_by_price=True
                    )
                )

            except FloodWaitError as error:
                print(f"Ограничение Telegram: {error.seconds} сек.")
                return

            page += 1

            for gift in result.gifts:
                slug = getattr(gift, "slug", None)

                if slug and slug in seen_gifts:
                    continue

                if slug:
                    seen_gifts.add(slug)

                model_name = next(
                    (
                        attr.name
                        for attr in gift.attributes
                        if type(attr).__name__ == "StarGiftAttributeModel"
                    ),
                    None
                )

                if not model_name:
                    continue

                model = prices.setdefault(
                    model_name,
                    {
                        "floor_stars": None,
                        "floor_ton": None,
                        "listings": 0
                    }
                )

                model["listings"] += 1

                for price in gift.resell_amount or []:
                    price_type = type(price).__name__

                    if price_type == "StarsAmount":
                        key = "floor_stars"
                        value = price.amount + (
                            getattr(price, "nanos", 0) or 0
                        ) / 1_000_000_000

                    elif price_type == "StarsTonAmount":
                        key = "floor_ton"
                        value = price.amount / 1_000_000_000

                    else:
                        continue

                    current = model[key]

                    if current is None or value < current:
                        model[key] = value

            print(
                f"Страница {page} | "
                f"Получено объявлений: {len(seen_gifts)}"
            )

            next_offset = getattr(result, "next_offset", None)

            if not next_offset:
                break

            if next_offset in seen_offsets:
                raise RuntimeError("Повторяющийся offset")

            seen_offsets.add(next_offset)
            offset = next_offset

            await asyncio.sleep(2)

        output = {
            "source": "telegram_market",
            "collection": COLLECTION,
            "gift_id": str(GIFT_ID),
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "models_count": len(prices),
            "listings_count": len(seen_gifts),
            "models": prices
        }

        OUTPUT_FILE.write_text(
            json.dumps(output, ensure_ascii=False, indent=4),
            encoding="utf-8"
        )

        print("\n" + "=" * 50)

        for name, price in prices.items():
            print(
                f"{name} | "
                f"Stars: {price['floor_stars']} | "
                f"TON: {price['floor_ton']} | "
                f"Объявлений: {price['listings']}"
            )

        print("=" * 50)
        print("СБОР ЦЕН ЗАВЕРШЁН")
        print("Всего моделей:", len(prices))
        print("Объявлений:", len(seen_gifts))
        print("Файл:", OUTPUT_FILE.resolve())

    finally:
        await client.disconnect()


asyncio.run(main())
