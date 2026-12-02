import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent
EXPORT = ROOT / "catalog_export"


RARITY_COLORS = {
    "none": "transparent",
    "common": "#9299A8",
    "rare": "#429BFF",
    "epic": "#A855F7",
    "mythic": "#FF4FC3",
    "legendary": "#FF4141",
    "exotic": "#FFCD00",
    "unknown": "#9299A8"
}


REGULAR_NAMES = {
    "5170145012310081615": "Heart",
    "5170233102089322756": "Teddy Bear",
    "5170250947678437525": "Gift Box",
    "5168103777563050263": "Rose",
    "5170144170496491616": "Birthday Cake",
    "5170314324215857265": "Bouquet",
    "5170564780938756245": "Rocket",
    "5168043875654172773": "Trophy",
    "5170690322832818290": "Diamond Ring",
    "5170521118301225164": "Diamond",
    "6028601630662853006": "Champagne"
}


def read_json(path):
    return json.loads(
        path.read_text(encoding="utf-8")
    )


def get_rarity(price):
    if price is None or price < 0:
        return "unknown"

    if price <= 99:
        return "common"

    if price <= 900:
        return "rare"

    if price <= 2800:
        return "epic"

    if price <= 5000:
        return "mythic"

    if price <= 9000:
        return "legendary"

    return "exotic"


def image_exists(path):
    return (
        path.is_file()
        and path.stat().st_size > 0
    )


def relative(path):
    return path.relative_to(ROOT).as_posix()


def main():

    base_catalog = read_json(
        EXPORT / "base_gifts.json"
    )

    gifts = []

    regular_count = 0
    base_count = 0
    nft_count = 0
    fallback_count = 0
    missing_count = 0

    unknown_names = []

    for base in base_catalog["gifts"]:

        folder = base["folder"]
        directory = EXPORT / folder

        collection = base["name"]
        gift_id = str(base["gift_id"])

        base_image = directory / "base.webp"

        base_path = (
            relative(base_image)
            if image_exists(base_image)
            else None
        )

        price = base.get("stars")

        models_path = directory / "models.json"

        gift_type = (
            "base"
            if models_path.exists()
            or base.get("upgrade_stars") is not None
            else "regular"
        )

        # Обычные подарки

        if gift_type == "regular":

            name = REGULAR_NAMES.get(
                gift_id,
                collection
            )

            if not name or name.startswith("Gift_"):

                unknown_names.append({
                    "gift_id": gift_id,
                    "image": base_path
                })

                print(
                    f"UNKNOWN NAME | {gift_id}"
                )

                name = "Gift"

            gifts.append({
                "id": f"base_{gift_id}",
                "gift_id": gift_id,
                "name": name,
                "collection": "",
                "type": "regular",
                "image": base_path,
                "price": price,
                "price_source": "telegram_original",
                "rarity": "none",
                "rarity_color": "transparent",
                "rarity_permille": None,
                "image_fallback": False,
                "sold_out": base.get(
                    "sold_out",
                    False
                )
            })

            regular_count += 1

            if base_path is None:
                missing_count += 1

            continue

        # Базовые подарки
        # Используются как изображения коллекций

        gifts.append({
            "id": f"base_{gift_id}",
            "gift_id": gift_id,
            "name": collection,
            "collection": collection,
            "type": "base",
            "image": base_path,
            "price": price,
            "price_source": "telegram_original",
            "rarity": "none",
            "rarity_color": "transparent",
            "rarity_permille": None,
            "image_fallback": False,
            "sold_out": base.get(
                "sold_out",
                False
            )
        })

        base_count += 1

        if base_path is None:
            missing_count += 1

        if not models_path.exists():
            continue

        # NFT-модели

        collection_data = read_json(
            models_path
        )

        for index, model in enumerate(
            collection_data["models"],
            1
        ):

            name = model["name"]

            document_id = model.get(
                "document_id"
            )

            model_id = (
                str(document_id)
                if document_id is not None
                else str(index)
            )

            source = model.get("image")

            image_path = None
            fallback = False

            # Поиск изображения модели

            if source:

                webp = (
                    ROOT / source
                ).with_suffix(".webp")

                if image_exists(webp):

                    image_path = relative(webp)

            # Резервное изображение

            if image_path is None:

                image_path = base_path

                fallback = image_path is not None

                if fallback:

                    fallback_count += 1

                    print(
                        f"FALLBACK | {collection} — {name}"
                    )

                else:

                    missing_count += 1

            # Рыночные цены пока отсутствуют

            price = None

            rarity = get_rarity(price)

            gifts.append({
                "id": f"nft_{gift_id}_{model_id}",
                "gift_id": gift_id,
                "name": name,
                "collection": collection,
                "type": "nft",
                "image": image_path,
                "price": price,
                "price_source": None,
                "rarity": rarity,
                "rarity_color": RARITY_COLORS[rarity],
                "rarity_permille": model.get(
                    "rarity_permille"
                ),
                "image_fallback": fallback
            })

            nft_count += 1

    # Формирование каталога

    output = {
        "total": len(gifts),
        "regular_count": regular_count,
        "base_count": base_count,
        "nft_count": nft_count,
        "fallback_count": fallback_count,
        "missing_count": missing_count,
        "rarity_colors": RARITY_COLORS,
        "gifts": gifts
    }

    target = EXPORT / "gifts.json"

    target.write_text(
        json.dumps(
            output,
            ensure_ascii=False,
            separators=(",", ":")
        ),
        encoding="utf-8"
    )

    # Подарки без известных названий

    unknown_target = ROOT / "unknown_gift_names.json"

    unknown_target.write_text(
        json.dumps(
            unknown_names,
            ensure_ascii=False,
            indent=4
        ),
        encoding="utf-8"
    )

    # Результат

    print("\n" + "=" * 50)

    print("КАТАЛОГ SHADROP СОБРАН")

    print("=" * 50)

    print(f"Всего подарков: {len(gifts)}")

    print(f"Обычных подарков: {regular_count}")

    print(f"Базовых изображений: {base_count}")

    print(f"NFT-моделей: {nft_count}")

    print(f"Заменённых изображений: {fallback_count}")

    print(f"Без изображений: {missing_count}")

    print(f"Без названий: {len(unknown_names)}")

    print(
        f"Размер JSON: "
        f"{target.stat().st_size / 1024 / 1024:.2f} MB"
    )

    print(f"Файл: {target}")

    print("=" * 50)


if __name__ == "__main__":
    main()