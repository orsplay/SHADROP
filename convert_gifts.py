
import gzip
import json
import io
import time
import urllib.request
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent
CATALOG = ROOT / "catalog_export"

SIZE = 256
QUALITY = 85
FRAME_POSITION = 0.25

LOTTIE_FILE = ROOT / "lottie.min.js"
LOTTIE_URL = (
    "https://cdn.jsdelivr.net/npm/"
    "lottie-web@5.12.2/build/player/lottie.min.js"
)


def download_lottie():
    if not LOTTIE_FILE.exists():
        print("Загрузка Lottie...")
        urllib.request.urlretrieve(
            LOTTIE_URL,
            LOTTIE_FILE
        )


def convert_all():
    files = sorted(CATALOG.rglob("*.tgs"))
    total = len(files)

    if not files:
        print("TGS-файлы не найдены!")
        return

    download_lottie()

    converted = 0
    skipped = 0
    failed = 0
    errors = []

    started = time.time()

    print(f"Найдено подарков: {total}")
    print("Начинаем конвертацию...\n")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        page = browser.new_page(
            viewport={
                "width": SIZE,
                "height": SIZE
            },
            device_scale_factor=1
        )

        page.set_content(f"""
            <html>
            <head>
                <style>
                    html, body {{
                        margin: 0;
                        padding: 0;
                        background: transparent;
                        overflow: hidden;
                    }}

                    #gift {{
                        width: {SIZE}px;
                        height: {SIZE}px;
                    }}
                </style>
            </head>
            <body>
                <div id="gift"></div>
            </body>
            </html>
        """)

        page.add_script_tag(path=str(LOTTIE_FILE))

        for index, source in enumerate(files, 1):
            target = source.with_suffix(".webp")

            if target.exists() and target.stat().st_size > 0:
                skipped += 1
                continue

            try:
                with gzip.open(source, "rt", encoding="utf-8") as f:
                    data = json.load(f)

                page.evaluate(
                    """
                    async ({data, position}) => {
                        if (window.currentAnimation) {
                            window.currentAnimation.destroy();
                        }

                        const container =
                            document.getElementById("gift");

                        container.innerHTML = "";

                        await new Promise((resolve, reject) => {
                            const animation = lottie.loadAnimation({
                                container: container,
                                renderer: "svg",
                                loop: false,
                                autoplay: false,
                                animationData: data
                            });

                            window.currentAnimation = animation;

                            const timeout = setTimeout(() => {
                                reject(new Error("Render timeout"));
                            }, 15000);

                            animation.addEventListener(
                                "DOMLoaded",
                                () => {
                                    const frame = Math.floor(
                                        Math.max(
                                            0,
                                            animation.totalFrames - 1
                                        ) * position
                                    );

                                    animation.goToAndStop(
                                        frame,
                                        true
                                    );

                                    requestAnimationFrame(() => {
                                        requestAnimationFrame(() => {
                                            clearTimeout(timeout);
                                            resolve();
                                        });
                                    });
                                }
                            );

                            animation.addEventListener(
                                "data_failed",
                                () => {
                                    clearTimeout(timeout);
                                    reject(new Error("Lottie error"));
                                }
                            );
                        });
                    }
                    """,
                    {
                        "data": data,
                        "position": FRAME_POSITION
                    }
                )

                screenshot = page.screenshot(
                    omit_background=True
                )

                image = Image.open(
                    io.BytesIO(screenshot)
                ).convert("RGBA")

                if image.getbbox() is None:
                    raise ValueError("Пустое изображение")

                temporary = target.with_suffix(".webp.tmp")

                image.save(
                    temporary,
                    format="WEBP",
                    quality=QUALITY,
                    method=4
                )

                temporary.replace(target)

                converted += 1

                print(
                    f"[{index}/{total}] OK | "
                    f"{source.stem} | "
                    f"{target.stat().st_size / 1024:.1f} KB"
                )

            except Exception as error:
                failed += 1

                errors.append({
                    "file": str(source.relative_to(ROOT)),
                    "error": str(error)
                })

                print(
                    f"[{index}/{total}] ERROR | "
                    f"{source.stem}: {error}"
                )

        browser.close()

    elapsed = time.time() - started

    if errors:
        error_file = ROOT / "conversion_errors.json"

        error_file.write_text(
            json.dumps(
                errors,
                ensure_ascii=False,
                indent=2
            ),
            encoding="utf-8"
        )

    print("\n" + "=" * 45)
    print("КОНВЕРТАЦИЯ ЗАВЕРШЕНА")
    print(f"Всего: {total}")
    print(f"Конвертировано: {converted}")
    print(f"Пропущено: {skipped}")
    print(f"Ошибок: {failed}")
    print(f"Время: {elapsed / 60:.1f} мин.")
    print("=" * 45)


if __name__ == "__main__":
    convert_all()
