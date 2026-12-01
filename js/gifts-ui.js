
(function () {
    "use strict";

    const PAGE_SIZE = 48;

    function createGiftCard(gift) {

        const card = document.createElement("article");

        card.className = "sd-gift-card";
        card.dataset.rarity = gift.rarity;

        const rarity = document.createElement("span");
        rarity.className = "sd-gift-rarity";

        const visual = document.createElement("div");
        visual.className = "sd-gift-visual";

        const image = document.createElement("img");

        image.className = "sd-gift-image";
        image.loading = "lazy";
        image.decoding = "async";
        image.draggable = false;
        image.alt = gift.name;

        if (gift.image) {
            image.src = gift.image;
        }

        visual.append(image);

        const info = document.createElement("div");
        info.className = "sd-gift-info";

        const collection = document.createElement("span");

        collection.className = "sd-gift-collection";
        collection.textContent = gift.collection;

        const name = document.createElement("span");

        name.className = "sd-gift-name";
        name.textContent = gift.name;
        name.title = gift.name;

        const price = document.createElement("div");

        price.className = "sd-gift-price";

        if (gift.price === null) {

            price.classList.add("is-unknown");
            price.textContent = "Нет цены";

        } else {

            price.textContent =
                gift.price.toLocaleString("ru-RU");

            const star = document.createElement("img");

            star.src = "/assets/icons/telegram-star.png";
            star.alt = "Звёзды";

            price.append(star);
        }

        info.append(collection, name, price);

        if (gift.image_fallback) {

            const fallback = document.createElement("span");

            fallback.className = "sd-gift-fallback";
            fallback.textContent = "Базовое изображение";

            info.append(fallback);
        }

        card.append(rarity, visual, info);

        return card;
    }


    function initGiftBrowser(dialog) {

        if (dialog.dataset.initialized) return;

        dialog.dataset.initialized = "true";

        const grid = dialog.querySelector("[data-gift-grid]");
        const search = dialog.querySelector("[data-gift-search]");
        const collection = dialog.querySelector("[data-gift-collection]");
        const sort = dialog.querySelector("[data-gift-sort]");
        const type = dialog.querySelector("[data-gift-type]");
        const count = dialog.querySelector("[data-gift-count]");
        const more = dialog.querySelector("[data-gift-more]");

        let offset = 0;
        let ready = false;
        let loading = false;


        function render(reset = true) {

            if (!ready) return;

            if (reset) {
                offset = 0;
                grid.replaceChildren();
            }

            const result = window.ShadropGifts.filter({

                search: search.value,

                collection: collection.value,

                sort: sort.value,

                type: type.value,

                offset,

                limit: PAGE_SIZE
            });

            const fragment =
                document.createDocumentFragment();

            result.items.forEach(gift => {
                fragment.append(createGiftCard(gift));
            });

            grid.append(fragment);

            offset += result.items.length;

            count.textContent =
                `Показано ${offset.toLocaleString("ru-RU")} из ${result.total.toLocaleString("ru-RU")}`;

            more.hidden = !result.hasMore;

            if (result.total === 0) {

                const empty = document.createElement("div");

                empty.className = "sd-gifts-empty";
                empty.textContent = "Подарки не найдены";

                grid.append(empty);
            }
        }


        async function loadCatalog() {

            if (ready || loading) return;

            loading = true;

            count.textContent = "Загрузка подарков...";

            try {

                await window.ShadropGifts.load();

                collection.replaceChildren(
                    new Option("Все коллекции", "all")
                );

                window.ShadropGifts
                    .getCollections()
                    .forEach(item => {

                        const option = new Option(
                            `${item.name} (${item.count})`,
                            item.name
                        );

                        collection.append(option);
                    });

                ready = true;

                render();

            } catch (error) {

                console.error("[SHADROP Gifts]", error);

                count.textContent =
                    "Не удалось загрузить подарки. Откройте каталог повторно.";

            } finally {

                loading = false;
            }
        }


        search.addEventListener("input", () => render());

        collection.addEventListener("change", () => render());

        sort.addEventListener("change", () => render());

        type.addEventListener("change", () => render());

        more.addEventListener("click", () => render(false));

        dialog
            .querySelector("[data-gift-browser-close]")
            .addEventListener("click", () => dialog.close());

        const open = dialog.parentElement.querySelector(
            "[data-gift-browser-open]"
        );

        open.addEventListener("click", () => {

            if (!dialog.open) {
                dialog.showModal();
            }

            loadCatalog();
        });
    }


    function init() {

        document
            .querySelectorAll("[data-gift-browser]")
            .forEach(initGiftBrowser);
    }


    window.ShadropGiftsUI = Object.freeze({
        createGiftCard
    });


    const observer = new MutationObserver(init);

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    init();

})();
