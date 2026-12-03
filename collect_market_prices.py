import asyncio
import argparse
import json
import os
import shutil
import unicodedata
from pathlib import Path

from dotenv import load_dotenv
from telethon import TelegramClient
from telethon.errors import FloodWaitError
from telethon.tl.functions.payments import GetResaleStarGiftsRequest, GetStarGiftsRequest
from telethon.tl.types import StarGiftAttributeIdModel

BASE_DIR = Path(__file__).resolve().parent
CATALOG_DIR = BASE_DIR / "catalog_export"
OUTPUT_FILE = BASE_DIR / "market_prices.json"
SESSION_FILE = BASE_DIR / "shadrop_catalog"

UPDATE_INTERVAL = 30 * 60
REQUEST_DELAY = 1.5
COLLECTION_DELAY = 2
PAGE_SIZE = 100
GENERAL_PAGES = 6
FILTER_BATCH = 10

load_dotenv(BASE_DIR / ".env")


def name_key(name):
    # Не создаём дубликаты из-за вида апострофа или пробелов.
    name = unicodedata.normalize("NFC", name).replace("’", "'")
    return " ".join(name.split())


def load_collections():
    collections = []
    for path in sorted(CATALOG_DIR.glob("*/models.json")):
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        models = data.get("models") or []
        if not models:
            continue
        name = data.get("collection") or path.parent.name.replace("_", " ")
        names = {}
        for model in models:
            model_name = model["name"]
            names.setdefault(name_key(model_name), model_name)
        collections.append({
            "gift_id": int(data["gift_id"]),
            "collection": name,
            "models": names,
        })
    return sorted(collections, key=lambda item: item["collection"])


def load_progress():
    if not OUTPUT_FILE.exists():
        return {}
    output = json.loads(OUTPUT_FILE.read_text(encoding="utf-8-sig"))
    if not isinstance(output, dict):
        raise ValueError("market_prices.json должен содержать JSON-объект")
    for name, models in output.items():
        if not isinstance(models, dict) or any(
            not isinstance(item, dict) or "floor_ton" not in item
            for item in models.values()
        ):
            raise ValueError(f"Неожиданный формат коллекции: {name}. Файл не изменён.")
    return output


def save_progress(output):
    temporary = OUTPUT_FILE.with_suffix(".json.tmp")
    temporary.write_text(
        json.dumps(output, ensure_ascii=False, indent=4) + "\n",
        encoding="utf-8",
    )
    temporary.replace(OUTPUT_FILE)


def missing_models(output, collection):
    # Проверяем по паре «коллекция + модель», а не по одному названию модели.
    name = collection["collection"]
    existing_names = {name_key(key): key for key in output}
    target = existing_names.get(name_key(name), name)
    existing = output.get(target, {})
    existing_keys = {name_key(key) for key in existing}
    missing = {
        key: model_name for key, model_name in collection["models"].items()
        if key not in existing_keys
    }
    return target, missing


async def request_market(client, gift_id, offset, **kwargs):
    while True:
        try:
            result = await client(GetResaleStarGiftsRequest(
                gift_id=gift_id, offset=offset, limit=PAGE_SIZE,
                sort_by_price=True, **kwargs,
            ))
            await asyncio.sleep(REQUEST_DELAY)
            return result
        except FloodWaitError as error:
            wait = error.seconds + 5
            print(f"Telegram ограничил запросы. Ожидание {wait} секунд.")
            await asyncio.sleep(wait)


def page_floors(result, keys):
    floors = {}
    for gift in result.gifts:
        model_name = next((
            attr.name for attr in gift.attributes
            if type(attr).__name__ == "StarGiftAttributeModel"
        ), None)
        if model_name is None:
            raise RuntimeError("Не удалось определить модель объявления")
        key = name_key(model_name)
        if key not in keys:
            continue
        for price in getattr(gift, "resell_amount", None) or []:
            if type(price).__name__ == "StarsTonAmount" and price.amount > 0:
                floors[key] = min(floors.get(key, price.amount), price.amount)
    return floors


def save_models(collection, floors):
    if not floors:
        return 0
    output = load_progress()
    target, missing = missing_models(output, collection)
    new_models = {
        missing[key]: {"floor_ton": None if amount is None else amount / 1_000_000_000}
        for key, amount in floors.items() if key in missing
    }
    if new_models:
        output.setdefault(target, {}).update(new_models)
        save_progress(output)
        print(f"  Сохранено: +{len(new_models)} моделей", flush=True)
    return len(new_models)


def get_next_offset(result, seen):
    offset = getattr(result, "next_offset", None)
    if offset:
        if offset in seen:
            raise RuntimeError("Повторяющийся offset; оставшиеся модели не сохранены")
        seen.add(offset)
    return offset


async def collect_exact(client, collection, missing):
    # Полный обход: не предполагаем порядок цен в разных валютах.
    floors = dict.fromkeys(missing)
    offset = ""
    seen = set()
    page = 0
    while True:
        result = await request_market(client, collection["gift_id"], offset)
        for key, amount in page_floors(result, missing).items():
            if floors[key] is None or amount < floors[key]:
                floors[key] = amount
        page += 1
        print(f"  Страница {page} | Найдено: {sum(v is not None for v in floors.values())}/{len(floors)}", flush=True)
        offset = get_next_offset(result, seen)
        if not offset:
            return save_models(collection, floors)


async def collect_fast(client, collection, missing):
    # Быстрый режим: первые TON-цены по серверной сортировке.
    # Смешанный порядок TON/Stars не полностью описан в документации.
    # Для проверки всех объявлений используйте --exact на отдельной копии данных.
    pending = dict(missing)
    gift_id = collection["gift_id"]
    offset = ""
    seen = set()
    document_ids = {}
    saved = 0
    page = 0

    def commit(floors):
        nonlocal saved
        saved += save_models(collection, floors)
        for key in floors:
            pending.pop(key, None)

    while pending:
        kwargs = {"attributes_hash": 0} if page == 0 else {}
        result = await request_market(client, gift_id, offset, **kwargs)
        page += 1
        if page == 1:
            for attr in getattr(result, "attributes", None) or []:
                if type(attr).__name__ == "StarGiftAttributeModel":
                    doc_id = getattr(attr.document, "id", None)
                    if doc_id:
                        document_ids[name_key(attr.name)] = doc_id
        commit(page_floors(result, pending))
        print(f"  Страница {page} | Осталось: {len(pending)}/{len(missing)}", flush=True)
        if not pending:
            return saved
        offset = get_next_offset(result, seen)
        if not offset:
            commit(dict.fromkeys(pending))
            return saved
        # Если сервер не отдал ID модели, продолжаем обычный обход для неё.
        if page >= GENERAL_PAGES and all(key in document_ids for key in pending):
            break

    # Запрашиваем только ещё не найденные модели. Когда на странице
    # найдены цены, исключаем эти модели из следующего запроса.
    batches = list(pending)
    for batch_start in range(0, len(batches), FILTER_BATCH):
        batch = set(batches[batch_start:batch_start + FILTER_BATCH])
        offset = ""
        seen = set()
        while batch:
            filters = [StarGiftAttributeIdModel(document_id=document_ids[key])
                       for key in sorted(batch)]
            result = await request_market(client, gift_id, offset, attributes=filters)
            found = page_floors(result, batch)
            commit(found)
            batch.difference_update(found)
            print(f"  Фильтр | Осталось моделей: {len(pending)}", flush=True)
            if not batch:
                break
            next_offset = getattr(result, "next_offset", None)
            if not next_offset:
                commit(dict.fromkeys(batch))
                break
            if found:
                # Фильтр изменился: старый offset использовать нельзя.
                offset = ""
                seen = set()
            else:
                offset = get_next_offset(result, seen)
    return saved


async def discover_collections(client, collections):
    """Find additional collections in Telegram, without changing catalog_export."""
    while True:
        try:
            catalog = await client(GetStarGiftsRequest(hash=0))
            break
        except FloodWaitError as error:
            print(f"Telegram ограничил запросы: {error.seconds + 5} сек.", flush=True)
            await asyncio.sleep(error.seconds + 5)

    known_ids = {c["gift_id"] for c in collections}
    known_names = {name_key(c["collection"]): c["gift_id"] for c in collections}
    candidates = [g for g in catalog.gifts
                  if getattr(g, "availability_resale", 0) and g.id not in known_ids]
    print(f"Telegram: дополнительных типов на перепродаже: {len(candidates)}", flush=True)
    added = failed = 0
    for gift in candidates:
        if gift.id in known_ids:
            continue
        title = getattr(gift, "title", None)
        try:
            result = await request_market(client, gift.id, "", attributes_hash=0)
            # The unique gift's title is the collection name when present.
            title = next((g.title for g in result.gifts if getattr(g, "title", None)), title)
            if not title:
                raise RuntimeError("Telegram не вернул название коллекции")
            if name_key(title) in known_names and known_names[name_key(title)] != gift.id:
                raise RuntimeError("Название совпало с другой коллекцией; не объединяю автоматически")
            models = {}
            for attr in getattr(result, "attributes", None) or []:
                if type(attr).__name__ == "StarGiftAttributeModel":
                    models.setdefault(name_key(attr.name), attr.name)
            if not models:
                raise RuntimeError("Telegram не вернул полный список моделей")
            collections.append({"gift_id": gift.id, "collection": title, "models": models})
            known_ids.add(gift.id)
            known_names[name_key(title)] = gift.id
            added += 1
            print(f"  Найдена коллекция: {title} | Моделей: {len(models)}", flush=True)
        except Exception as error:
            failed += 1
            print(f"  Не удалось получить {title or gift.id}: {error}", flush=True)
    print(f"Дополнительных коллекций обнаружено: {added} | Ошибок поиска: {failed}", flush=True)
    return sorted(collections, key=lambda item: item["collection"]), failed


async def run_cycle(client, exact=False):
    load_progress()
    collections = load_collections()
    discovery_errors = 0
    try:
        collections, discovery_errors = await discover_collections(client, collections)
    except Exception as error:
        discovery_errors += 1
        print(f"Ошибка получения каталога Telegram: {error}. Продолжаю с локальным каталогом.", flush=True)
    if not collections:
        raise RuntimeError("Коллекции не найдены ни локально, ни в Telegram")
    output = load_progress()
    total = len(collections)
    added = skipped = 0
    failed = discovery_errors
    print(f"\nSHADROP — ДОПОЛНЕНИЕ КАТАЛОГА | Коллекций: {total}")

    for index, collection in enumerate(collections, start=1):
        target, missing = missing_models(output, collection)
        if not missing:
            skipped += 1
            print(f"[{index}/{total}] {target} | Уже собрано, пропускаю")
            continue
        print(f"[{index}/{total}] {target} | Новых моделей: {len(missing)}")
        try:
            collector = collect_exact if exact else collect_fast
            added += await collector(client, collection, missing)
            output = load_progress()
        except Exception as error:
            failed += 1
            print(f"  Ошибка: {error}. Предыдущий файл сохранён.")
            output = load_progress()
        await asyncio.sleep(COLLECTION_DELAY)

    print(f"\nДобавлено моделей: {added} | Пропущено коллекций: {skipped} | Ошибок: {failed}")
    print(f"Файл: {OUTPUT_FILE}")


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--exact", action="store_true", help="Полный обход вместо быстрого")
    parser.add_argument("--once", action="store_true", help="Завершить после одного цикла")
    args = parser.parse_args()
    print("Режим: " + ("ТОЧНЫЙ (полный обход)" if args.exact else "БЫСТРЫЙ (первые TON-цены по сортировке Telegram)"))
    api_id = os.getenv("API_ID") or os.getenv("TELEGRAM_API_ID")
    api_hash = os.getenv("API_HASH") or os.getenv("TELEGRAM_API_HASH")
    if not api_id or not api_hash:
        raise SystemExit("API_ID или API_HASH не найдены в .env")
    if OUTPUT_FILE.exists():
        backup = BASE_DIR / "market_prices.before_discovery.json"
        if not backup.exists():
            shutil.copy2(OUTPUT_FILE, backup)
            print(f"Резервная копия: {backup}", flush=True)
    client = TelegramClient(str(SESSION_FILE), int(api_id), api_hash, flood_sleep_threshold=0)
    await client.connect()
    try:
        if not await client.is_user_authorized():
            raise SystemExit("Сессия shadrop_catalog не авторизована")
        while True:
            await run_cycle(client, exact=args.exact)
            if args.once:
                break
            print("Следующая проверка новых моделей через 30 минут. Ctrl+C — остановить.")
            await asyncio.sleep(UPDATE_INTERVAL)
    finally:
        await client.disconnect()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nСбор остановлен. Уже записанные модели сохранены.")
