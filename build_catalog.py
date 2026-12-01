
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent
EXPORT = ROOT / "catalog_export"

RARITY_COLORS = {
    "common": "#9299A8",
    "rare": "#429BFF",
    "epic": "#A855F7",
    "mythic": "#FF4FC3",
    "legendary": "#FF4141",
    "exotic": "#FFCD00",
    "unknown": "#9299A8"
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

    base_count = 0
    nft_count = 0
    fallback_count = 0
    missing_count = 0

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
        rarity = get_rarity(price)

        models_path = directory / "models.json"

        gift_type = (
            "base"
            if models_path.exists()
            or base.get("upgrade_stars") is not None
            else "regular"
        )

        gifts.append({
            "id": f"base_{gift_id}",
            "gift_id": gift_id,
            "name": collection,
            "collection": collection,
            "type": gift_type,
            "image": base_path,
            "price": price,
            "price_source": "telegram_original",
            "rarity": rarity,
            "rarity_color": RARITY_COLORS[rarity],
            "rarity_permille": None,
            "image_fallback": False,
            "sold_out": base.get("sold_out", False)
        })

        base_count += 1

        if base_path is None:
            missing_count += 1

        if not models_path.exists():
            continue

        collection_data = read_json(models_path)

        for index, model in enumerate(
            collection_data["models"], 1
        ):
            name = model["name"]

            document_id = model.get("document_id")
            model_id = (
                str(document_id)
                if document_id is not None
                else str(index)
            )

            source = model.get("image")

            image_path = None
            fallback = False

            if source:
                webp = (
                    ROOT / source
                ).with_suffix(".webp")

                if image_exists(webp):
                    image_path = relative(webp)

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

            gifts.append({
                "id": f"nft_{gift_id}_{model_id}",
                "gift_id": gift_id,
                "name": name,
                "collection": collection,
                "type": "nft",
                "image": image_path,
                "price": None,
                "price_source": None,
                "rarity": "unknown",
                "rarity_color": RARITY_COLORS["unknown"],
                "rarity_permille": model.get(
                    "rarity_permille"
                ),
                "image_fallback": fallback
            })

            nft_count += 1

    output = {
        "total": len(gifts),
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

    print("\n" + "=" * 45)
    print("КАТАЛОГ SHADROP СОБРАН")
    print(f"Всего подарков: {len(gifts)}")
    print(f"Базовых: {base_count}")
    print(f"NFT-моделей: {nft_count}")
    print(f"Заменённых изображений: {fallback_count}")
    print(f"Без изображений: {missing_count}")
    print(f"Размер JSON: {target.stat().st_size / 1024 / 1024:.2f} MB")
    print(f"Файл: {target}")
    print("=" * 45)


if __name__ == "__main__":
    main()
