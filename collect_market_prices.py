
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

CATALOG_DIR = Path("catalog_export")
OUTPUT_FILE = Path("market_prices.json")

UPDATE_INTERVAL = 30 * 60
REQUEST_DELAY = 3
COLLECTION_DELAY = 5
PAGE_SIZE = 50

if not API_ID or not API_HASH:
    raise SystemExit("API_ID или API_HASH не найдены")

client = TelegramClient(
    "shadrop_catalog",
    int(API_ID),
    API_HASH,
    flood_sleep_threshold=0
)


def now():
    return datetime.now(timezone.utc).isoformat()


def load_collections():

    collections = []

    for path in CATALOG_DIR.glob("*/models.json"):

        data = json.loads(
            path.read_text(encoding="utf-8")
        )

        if not data.get("models"):
            continue

        collections.append({
            "gift_id": str(data["gift_id"]),
            "collection": data.get(
                "collection",
                path.parent.name.replace("_", " ")
            ),
            "models": data["models"]
        })

    return sorted(
        collections,
        key=lambda item: item["collection"]
    )


def load_progress():

    output = {
        "source": "telegram_market",
        "updated_at": now(),
        "collections": {}
    }

    if not OUTPUT_FILE.exists():
        return output

    data = json.loads(
        OUTPUT_FILE.read_text(encoding="utf-8")
    )

    if data.get("source") != "telegram_market":
        raise RuntimeError("Неизвестный источник цен")

    if isinstance(data.get("collections"), dict):
        return data

    # Перенос старых цен Plush Pepe.

    if data.get("gift_id") and data.get("models"):

        gift_id = str(data["gift_id"])

        output["collections"][gift_id] = {
            "collection": data.get("collection"),
            "gift_id": gift_id,
            "updated_at": data.get("updated_at"),
            "complete": True,
            "models_count": data.get("models_count"),
            "listings_count": data.get("listings_count"),
            "models": data["models"]
        }

    return output


def save_progress(output):

    output["updated_at"] = now()

    temporary = OUTPUT_FILE.with_suffix(".tmp")

    temporary.write_text(
        json.dumps(
            output,
            ensure_ascii=False,
            indent=4
        ),
        encoding="utf-8"
    )

    temporary.replace(OUTPUT_FILE)


async def request_market(gift_id, offset):

    while True:

        try:

            return await client(
                GetResaleStarGiftsRequest(
                    gift_id=int(gift_id),
                    offset=offset,
                    limit=PAGE_SIZE,
                    sort_by_price=True
                )
            )

        except FloodWaitError as error:

            wait = error.seconds + 5

            print(
                f"Telegram ограничил запросы. "
                f"Ожидание {wait} секунд."
            )

            await asyncio.sleep(wait)


async def collect_collection(collection):

    gift_id = collection["gift_id"]

    prices = {
        model["name"]: {
            "floor_stars": None,
            "floor_ton": None,
            "listings": 0
        }
        for model in collection["models"]
    }

    offset = ""
    seen_offsets = set()
    seen_gifts = set()

    page = 0

    while True:

        result = await request_market(
            gift_id,
            offset
        )

        page += 1

        for gift in result.gifts:

            slug = getattr(gift, "slug", None)

            if not slug:
                raise RuntimeError(
                    "Неизвестный идентификатор объявления"
                )

            if slug in seen_gifts:
                continue

            seen_gifts.add(slug)

            model_name = next(
                (
                    attr.name
                    for attr in gift.attributes
                    if type(attr).__name__
                    == "StarGiftAttributeModel"
                ),
                None
            )

            if not model_name:
                raise RuntimeError(
                    "Не удалось определить модель"
                )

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

                    value = (
                        price.amount / 1_000_000_000
                    )

                else:
                    continue

                if value <= 0:
                    continue

                current = model[key]

                if current is None or value < current:
                    model[key] = value

        print(
            f"  Страница {page} | "
            f"Объявлений: {len(seen_gifts)}"
        )

        next_offset = getattr(
            result,
            "next_offset",
            None
        )

        if not next_offset:
            break

        if next_offset in seen_offsets:
            raise RuntimeError(
                "Повторяющийся offset"
            )

        seen_offsets.add(next_offset)

        offset = next_offset

        await asyncio.sleep(REQUEST_DELAY)

    available = sum(
        item["listings"] > 0
        for item in prices.values()
    )

    unavailable = sum(
        item["listings"] == 0
        for item in prices.values()
    )

    print(f"  В наличии: {available}")
    print(f"  Нет объявлений: {unavailable}")

    return {
        "collection": collection["collection"],
        "gift_id": gift_id,
        "updated_at": now(),
        "complete": True,
        "models_count": len(prices),
        "listings_count": len(seen_gifts),
        "models": prices
    }


async def main():

    collections = load_collections()

    if not collections:
        raise SystemExit("Коллекции не найдены")

    output = load_progress()

    save_progress(output)

    total = len(collections)

    await client.connect()

    try:

        if not await client.is_user_authorized():

            print("Сессия не авторизована")

            return

        cycle = 0

        while True:

            cycle += 1

            updated = 0
            failed = 0

            print()
            print("=" * 60)
            print("SHADROP — TELEGRAM MARKET")
            print(f"Цикл обновления: {cycle}")
            print(f"Всего коллекций: {total}")
            print(f"Начало: {now()}")
            print("=" * 60)

            for index, collection in enumerate(
                collections,
                start=1
            ):

                gift_id = collection["gift_id"]
                name = collection["collection"]

                print()
                print(f"[{index}/{total}] {name}")

                try:

                    result = await collect_collection(
                        collection
                    )

                    output["collections"][gift_id] = result

                    save_progress(output)

                    updated += 1

                    print("  Цены обновлены!")

                except Exception as error:

                    failed += 1

                    print(f"  Ошибка: {error}")
                    print("  Предыдущие цены сохранены.")

                await asyncio.sleep(COLLECTION_DELAY)

            print()
            print("=" * 60)
            print("ЦИКЛ ОБНОВЛЕНИЯ ЗАВЕРШЁН")
            print(f"Обновлено: {updated}/{total}")
            print(f"Ошибок: {failed}")
            print(f"Время: {now()}")
            print(f"Файл: {OUTPUT_FILE.resolve()}")
            print("Следующий цикл через 30 минут")
            print("=" * 60)

            await asyncio.sleep(UPDATE_INTERVAL)

    finally:

        await client.disconnect()


if __name__ == "__main__":

    try:

        asyncio.run(main())

    except KeyboardInterrupt:

        print()
        print("Сбор цен остановлен.")
        print("Полученные данные сохранены.")
