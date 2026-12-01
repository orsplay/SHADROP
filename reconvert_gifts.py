import gzip
import json
from pathlib import Path
from rlottie_python import LottieAnimation

CATALOG = Path("catalog_export")

FRAME = 1
SIZE = 256
QUALITY = 85

files = sorted(CATALOG.rglob("*.tgs"))

success = 0
errors = []

print(f"Найдено подарков: {len(files)}")
print(f"Кадр: {FRAME}")
print("=" * 50)

for index, source in enumerate(files, 1):

    target = source.with_suffix(".webp")
    temporary = source.with_suffix(".tmp.webp")

    try:
        with gzip.open(source, "rt", encoding="utf-8") as file:
            data = json.load(file)

        animation = LottieAnimation.from_data(
            json.dumps(data)
        )

        total = animation.lottie_animation_get_totalframe()

        if total <= 0:
            raise ValueError("Нет кадров анимации")

        frame = min(FRAME, total - 1)

        image = animation.render_pillow_frame(
            frame_num=frame,
            width=SIZE,
            height=SIZE
        ).convert("RGBA")

        if not image.getchannel("A").getbbox():
            raise ValueError("Пустой кадр")

        image.save(
            temporary,
            "WEBP",
            quality=QUALITY,
            method=4
        )

        temporary.replace(target)

        success += 1

        percent = index / len(files) * 100

        print(
            f"[{index}/{len(files)}] "
            f"{percent:.1f}% | OK | {source}"
        )

    except Exception as error:

        temporary.unlink(missing_ok=True)

        errors.append({
            "file": str(source),
            "error": str(error)
        })

        print(
            f"[{index}/{len(files)}] "
            f"ERROR | {source} | {error}"
        )

with open(
    "reconvert_errors.json",
    "w",
    encoding="utf-8"
) as file:

    json.dump(
        errors,
        file,
        ensure_ascii=False,
        indent=4
    )

print("=" * 50)
print("КОНВЕРТАЦИЯ ЗАВЕРШЕНА")
print(f"Всего файлов: {len(files)}")
print(f"Успешно: {success}")
print(f"Ошибок: {len(errors)}")
print(f"Кадр: {FRAME}")
print("=" * 50)