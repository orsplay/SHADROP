import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent

CATALOG = ROOT / "catalog_export" / "gifts.json"


GIFT_NAMES = {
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
    "6028601630662853006": "Champagne",
    "5818708013426410448": "Telegram Pin",
    "5775955135867913556": "Tombstone",
    "5776227780391864916": "Coffin",
    "6003477390536213997": "Figure",
    "6001425315291727333": "Telegram Shirt",
    "6001229799790478558": "Sneakers",
    "5884080014126745057": "Briefcase",
    "5834918435477259676": "Sandcastle",
    "5832371318007268701": "Coconut Cocktail",
    "5897607679345427347": "Ice Cream",
    "5830323722413671504": "Red Star",
    "5832325860073407546": "Peace Dove",
    "5807641025165919973": "May Day",
    "5773791997064119815": "Easter Cake",
    "5933770397739647689": "Rose Eight"
}


ALLOWED_GIFTS = {
    "5170145012310081615",
    "5170233102089322756",
    "5170250947678437525",
    "5168103777563050263",
    "5170144170496491616",
    "5170314324215857265",
    "5170564780938756245",
    "5168043875654172773",
    "5170690322832818290",
    "5170521118301225164",
    "6028601630662853006"
}


data = json.loads(
    CATALOG.read_text(encoding="utf-8-sig")
)


gifts = [
    gift for gift in data["gifts"]
    if gift.get("type") == "regular"
]


if not gifts:
    raise SystemExit(
        "Обычные подарки не найдены"
    )


COLUMNS = 4

CARD_WIDTH = 250

CARD_HEIGHT = 270

GAP = 12


rows = (
    len(gifts) + COLUMNS - 1
) // COLUMNS


width = COLUMNS * (
    CARD_WIDTH + GAP
) + GAP


height = rows * (
    CARD_HEIGHT + GAP
) + GAP


canvas = Image.new(
    "RGB",
    (width, height),
    "#09090B"
)


draw = ImageDraw.Draw(canvas)


try:

    font = ImageFont.truetype(
        "arial.ttf",
        16
    )

    small_font = ImageFont.truetype(
        "arial.ttf",
        13
    )

except OSError:

    font = ImageFont.load_default()

    small_font = font


def center_text(text, x, y, color, used_font):

    draw.text(
        (x + CARD_WIDTH / 2, y),

        text,

        font=used_font,

        fill=color,

        anchor="mt"
    )


for index, gift in enumerate(gifts):

    col = index % COLUMNS

    row = index // COLUMNS

    x = GAP + col * (
        CARD_WIDTH + GAP
    )

    y = GAP + row * (
        CARD_HEIGHT + GAP
    )

    gift_id = str(
        gift.get("gift_id")
    )

    name = GIFT_NAMES.get(
        gift_id,
        gift.get("name") or "Gift"
    )

    allowed = gift_id in ALLOWED_GIFTS

    draw.rounded_rectangle(
        (
            x,
            y,
            x + CARD_WIDTH,
            y + CARD_HEIGHT
        ),

        radius=16,

        fill="#191D26",

        outline=(
            "#65D900"
            if allowed
            else "#343843"
        ),

        width=2
    )

    source = gift.get("image")

    if source:

        path = ROOT / source.lstrip("/")

        if path.exists():

            try:

                with Image.open(path) as original:

                    image = original.convert(
                        "RGBA"
                    )

                image.thumbnail(
                    (145, 145),

                    Image.Resampling.LANCZOS
                )

                image_x = x + (
                    CARD_WIDTH - image.width
                ) // 2

                image_y = y + 8 + (
                    145 - image.height
                ) // 2

                canvas.paste(
                    image,

                    (image_x, image_y),

                    image
                )

            except OSError:

                print(
                    f"IMAGE ERROR | {gift_id}"
                )

    center_text(
        name,

        x,

        y + 158,

        "#FFFFFF",

        font
    )

    center_text(
        f'{gift.get("price")} Stars',

        x,

        y + 182,

        "#FFCD00",

        font
    )

    center_text(
        gift_id,

        x,

        y + 208,

        "#9299A8",

        small_font
    )

    center_text(
        "IN CATALOG"
        if allowed
        else "HIDDEN",

        x,

        y + 235,

        "#65D900"
        if allowed
        else "#FF5268",

        small_font
    )


target = ROOT / "gift_preview.png"

canvas.save(target)


names_target = ROOT / "gift_names.json"

names_target.write_text(
    json.dumps(
        GIFT_NAMES,

        ensure_ascii=False,

        indent=4
    ),

    encoding="utf-8"
)


print("=" * 50)

print("GIFT PREVIEW")

print(f"Всего подарков: {len(gifts)}")

print(
    f"Разрешено: "
    f"{sum(str(g.get('gift_id')) in ALLOWED_GIFTS for g in gifts)}"
)

print(f"Изображение: {target}")

print(f"Названия: {names_target}")

print("=" * 50)