/* =========================================
   SHADROP — GIFTS UI 1.1.21
   ========================================= */

(function () {
    "use strict";

    const PAGE_SIZE = 48;
    const UPGRADE_DISPLAY_MARKUP = 1.10;

    const STAR_ICON = "assets/icons/telegram-star.png";

    const MARKET_URL = new URL(
        "market_prices.json",
        document.baseURI
    ).href;

    const SORT_VALUES = {
        asc: "price_asc",
        desc: "price_desc"
    };

    const SORT_LABELS = {
        asc: "Дешёвые",
        desc: "Дорогие"
    };


    /* ===== СОЗДАНИЕ ЭЛЕМЕНТОВ ===== */

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined) {
            element.textContent = text;
        }

        return element;
    }

    function createStar() {

        const star = document.createElement("img");

        star.src = STAR_ICON;
        star.alt = "Звёзды";
        star.draggable = false;

        return star;
    }


    /* ===== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ===== */

    function isRecord(value) {

        return value !== null &&
            typeof value === "object" &&
            !Array.isArray(value);
    }

    function normalizeName(value) {

        return String(value ?? "")
            .normalize("NFKC")
            .replace(/[’‘]/g, "'")
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    function modelKey(collection, model) {

        return JSON.stringify([
            normalizeName(collection),
            normalizeName(model)
        ]);
    }

    function formatPrice(price) {

        return price.toLocaleString("ru-RU", {
            maximumFractionDigits: 2
        });
    }


    /* ===== TON → STARS ===== */

    function tonToStars(ton) {

        if (
            typeof ton !== "number" ||
            !Number.isFinite(ton) ||
            ton <= 0
        ) {
            return null;
        }

        return window.ShadropBalance.tonToStars(
            ton * UPGRADE_DISPLAY_MARKUP
        );
    }


    /* =========================================
       ЗАГРУЗКА РЫНОЧНЫХ ЦЕН
       ========================================= */

    async function loadMarketSnapshot() {

        const response = await fetch(
            MARKET_URL,
            { cache: "no-store" }
        );

        if (!response.ok) {

            throw new Error(
                "market_prices.json: HTTP " +
                response.status
            );
        }

        const data = await response.json();

        if (
            !isRecord(data) ||
            !Object.values(data).every(models =>
                isRecord(models) &&
                Object.values(models).every(model =>
                    isRecord(model) &&
                    Object.hasOwn(model, "floor_ton")
                )
            )
        ) {

            throw new Error(
                "Некорректная структура market_prices.json"
            );
        }

        return data;
    }

    function getMarketModel(gift, snapshot) {

        if (gift.type !== "nft" || !snapshot) {
            return null;
        }

        return Object.hasOwn(snapshot, gift.collection) &&
            Object.hasOwn(
                snapshot[gift.collection],
                gift.name
            )
            ? snapshot[gift.collection][gift.name]
            : null;
    }

    function getMarketPrice(gift, snapshot) {

        return tonToStars(
            getMarketModel(gift, snapshot)?.floor_ton
        );
    }


    /* =========================================
       ОБЪЕДИНЕНИЕ КАТАЛОГОВ
       ========================================= */

    function buildReferenceCatalog(snapshot, metadata) {

        const byName = new Map();

        for (const gift of metadata) {

            if (gift.type !== "nft") continue;

            const key = modelKey(
                gift.collection,
                gift.name
            );

            if (!byName.has(key)) {
                byName.set(key, gift);
            }
        }

        const items = [];
        const groups = new Map();
        const seen = new Set();

        let withoutImage = 0;


        /* ===== NFT-ПОДАРКИ ===== */

        for (const [collection, models] of
            Object.entries(snapshot)) {

            for (const [name, model] of
                Object.entries(models)) {

                const price = tonToStars(
                    model.floor_ton
                );

                if (
                    price === null ||
                    !Number.isFinite(price) ||
                    price <= 0
                ) {
                    continue;
                }

                const key = modelKey(
                    collection,
                    name
                );

                if (seen.has(key)) continue;

                seen.add(key);

                const original = byName.get(key);

                const rarity =
                    window.ShadropGifts.getRarityInfo(
                        price,
                        "nft"
                    );

                const gift = {

                    ...original,

                    id: original?.id ?? "market:" + key,

                    type: "nft",

                    collection,

                    name,

                    price,

                    floor_ton: model.floor_ton,

                    image: original?.image ?? null,

                    rarity: rarity.key,

                    rarity_color: rarity.color,

                    rarity_name: rarity.name
                };

                if (!gift.image) {
                    withoutImage++;
                }

                items.push(gift);


                /* ===== КОЛЛЕКЦИИ ===== */

                if (!groups.has(collection)) {

                    groups.set(collection, {

                        name: collection,

                        image: null,

                        minPrice: price,

                        count: 0

                    });
                }

                const group = groups.get(collection);

                group.count++;

                group.minPrice = Math.min(
                    group.minPrice,
                    price
                );

                if (!group.image && gift.image) {
                    group.image = gift.image;
                }
            }
        }


        /* ===== ОБЫЧНЫЕ ПОДАРКИ ===== */

        for (const gift of metadata) {

            if (
                gift.type === "regular" &&
                Number.isFinite(gift.price) &&
                gift.price > 0
            ) {

                items.push(gift);
            }
        }

        return {

            items,

            collections: [...groups.values()].sort(
                (a, b) => a.name.localeCompare(b.name)
            ),

            withoutImage
        };
    }


    /* =========================================
       КАРТОЧКИ ПОДАРКОВ
       ========================================= */

    function createGiftCard(
        gift,
        snapshot = null,
        showMarket = false
    ) {

        const card = createElement(
            "article",
            "upgrade-item"
        );

        const isRegular =
            gift.type === "regular";

        const useMarket =
            showMarket && gift.type === "nft";

        const marketModel = useMarket
            ? getMarketModel(gift, snapshot)
            : null;

        const displayPrice = useMarket
            ? getMarketPrice(gift, snapshot)
            : gift.price;

        card.dataset.type = gift.type;

        card.dataset.rarity =
            gift.rarity || "unknown";

        card.style.setProperty(
            "--rarity-color",
            gift.rarity_color || "#9299A8"
        );


        /* ===== ПОЛОСКА РЕДКОСТИ ===== */

        const rarity = createElement(
            "span",
            "upgrade-item-rarity"
        );


        /* ===== ИЗОБРАЖЕНИЕ ===== */

        const image = createElement(
            "img",
            "upgrade-item-image"
        );

        image.loading = "lazy";
        image.decoding = "async";
        image.draggable = false;
        image.alt = gift.name;

        if (gift.image) {
            image.src = gift.image;
        }


        /* ===== ИНФОРМАЦИЯ ===== */

        const info = createElement(
            "div",
            "upgrade-item-info"
        );

        const collection = createElement(
            "small",
            "",
            gift.collection
        );

        const name = createElement(
            "span",
            "upgrade-item-name",
            gift.name
        );

        name.title = gift.name;


        /* ===== СТОИМОСТЬ ===== */

        const price = createElement(
            "div",
            "upgrade-item-price"
        );

        const value = createElement("b");

        if (
            typeof displayPrice === "number" &&
            Number.isFinite(displayPrice)
        ) {

            ShadropWallet.bind(value,displayPrice);

            if (useMarket) {

                value.style.fontSize =
                    "clamp(8px, 2.5vw, 11px)";

                const rate =
                    window.ShadropBalance.STAR_RATE;

                price.title =
                    "Справочная оценка NFT. " +
                    "Рыночная цена: " +
                    marketModel.floor_ton +
                    " TON. " +
                    "Внутренняя оценка: +10%. " +
                    ShadropWallet.label(1) + " = " + rate + " TON.";
            }

            price.append(
                value,
                createStar()
            );

        } else {

            value.textContent = "Нет данных";

            value.style.color = "#9299A8";
            value.style.fontSize = "9px";
            value.style.fontWeight = "600";
            value.style.fontFamily =
                '"Onest", sans-serif';

            value.style.whiteSpace = "nowrap";

            price.append(value);
        }


        /* ===== НАЗВАНИЯ ===== */

        if (!isRegular && gift.collection) {
            info.append(collection);
        }

        info.append(name, price);

        if (gift.image_fallback) {

            info.append(
                createElement(
                    "small",
                    "",
                    "Базовое изображение"
                )
            );
        }


        /* ===== ЗАГЛУШКА ИЗОБРАЖЕНИЯ ===== */

        function imagePlaceholder() {

            const placeholder = createElement(
                "div",
                "upgrade-item-image",
                "Нет изображения"
            );

            placeholder.style.cssText =
                "display:grid;" +
                "place-items:center;" +
                "font:10px Onest,sans-serif;" +
                "color:#858A98;" +
                "text-align:center;";

            return placeholder;
        }

        card.append(

            rarity,

            gift.image
                ? image
                : imagePlaceholder(),

            info
        );

        if (gift.image) {

            image.addEventListener(
                "error",
                () => image.replaceWith(
                    imagePlaceholder()
                ),
                { once: true }
            );
        }

        return card;
    }


    /* =========================================
       ВОССТАНОВЛЕНИЕ ФИЛЬТРОВ
       ========================================= */

    function restoreFilters(dialog, page) {

        const inventory = page.querySelector(
            '[data-upgrade-sheet="inventory"]'
        );

        const oldFilters = dialog.querySelector(
            ".sd-gifts-filters"
        );

        if (!inventory || !oldFilters) return;

        const selectors = [

            ".upgrade-filter-row",

            ".upgrade-sort-menu",

            ".upgrade-collection-menu",

            ".upgrade-price-menu"

        ];

        const fragment =
            document.createDocumentFragment();

        selectors.forEach(selector => {

            const element =
                inventory.querySelector(selector);

            if (element) {

                fragment.append(
                    element.cloneNode(true)
                );
            }
        });

        oldFilters.replaceWith(fragment);


        /* ===== УДАЛЯЕМ ЛИШНИЕ СОРТИРОВКИ ===== */

        dialog.querySelectorAll(

            '[data-sort-value="default"],' +
            '[data-sort-value="rarity"]'

        ).forEach(element => element.remove());


        /* ===== НАЗВАНИЯ СОРТИРОВОК ===== */

        const cheapLabel = dialog.querySelector(
            '[data-sort-value="asc"] span'
        );

        const expensiveLabel = dialog.querySelector(
            '[data-sort-value="desc"] span'
        );

        if (cheapLabel) {
            cheapLabel.textContent = "Дешёвые";
        }

        if (expensiveLabel) {
            expensiveLabel.textContent = "Дорогие";
        }
    }


    /* =========================================
       ИНИЦИАЛИЗАЦИЯ КАТАЛОГА
       ========================================= */

    function initGiftBrowser(dialog) {

        if (dialog.dataset.initialized) return;

        const page = dialog.closest(".upgrade-page");

        if (!page) return;

        const open = page.querySelector(
            "[data-gift-browser-open]"
        );

        const grid = dialog.querySelector(
            "[data-gift-grid]"
        );

        const search = dialog.querySelector(
            "[data-gift-search]"
        );

        const more = dialog.querySelector(
            "[data-gift-more]"
        );

        const close = dialog.querySelector(
            "[data-gift-browser-close]"
        );

        if (!open || !grid || !search || !more || !close) {
            return;
        }

        dialog.dataset.initialized = "true";

        restoreFilters(dialog, page);


        /* ===== ОФОРМЛЕНИЕ ===== */

        grid.className =
            "upgrade-items upgrade-catalog";

        more.className =
            "upgrade-sheet-done";

        more.style.width = "100%";
        more.style.marginTop = "10px";

        const counter = dialog.querySelector(
            "[data-gift-count]"
        );

        counter?.remove();


        /* ===== ЭЛЕМЕНТЫ ФИЛЬТРОВ ===== */

        const collectionList = dialog.querySelector(
            ".upgrade-collection-list"
        );

        const collectionSearch = dialog.querySelector(
            ".upgrade-collection-search-input"
        );

        const collectionEmpty = dialog.querySelector(
            ".upgrade-collection-empty"
        );

        const collectionLabel = dialog.querySelector(
            ".upgrade-collection-label"
        );

        const sortLabel = dialog.querySelector(
            ".upgrade-sort-label"
        );

        const minInput = dialog.querySelector(
            ".upgrade-price-min"
        );

        const maxInput = dialog.querySelector(
            ".upgrade-price-max"
        );

        const priceError = dialog.querySelector(
            ".upgrade-price-error"
        );


        /* ===== СОСТОЯНИЕ КАТАЛОГА ===== */

        let offset = 0;

        let ready = false;
        let loading = false;

        let selectedCollection = "all";
        let sourcePrice = 0;

        // По умолчанию — дешёвые подарки.
        let selectedSort = "asc";

        let minPrice = null;
        let maxPrice = null;

        let activeMenu = null;

        let collections = [];

        let marketSnapshot = null;

        let sortedItems = [];
        let referenceItems = [];


        /* ===== ИНФОРМАЦИЯ О КАТАЛОГЕ ===== */

        const marketNote = createElement(

            "p",

            "upgrade-status",

            ""

        );

        marketNote.style.margin = "0";




        /* ===== СООБЩЕНИЯ ===== */

        function showMessage(title, description = "") {

            const empty = createElement(
                "div",
                "upgrade-catalog-empty"
            );

            empty.append(
                createElement("h3", "", title)
            );

            if (description) {

                empty.append(
                    createElement("p", "", description)
                );
            }

            grid.replaceChildren(empty);

            more.hidden = true;
        }


        /* =========================================
           ПОИСК И СОРТИРОВКА
           ========================================= */

        function buildSortedItems() {

            const query = normalizeName(
                search.value
            );

            const result = referenceItems.filter(gift =>
                gift.price > sourcePrice && (!sourcePrice||gift.price<=Math.round(sourcePrice*3)*100/3) &&

                (
                    !query ||

                    normalizeName(gift.name)
                        .includes(query) ||

                    normalizeName(gift.collection)
                        .includes(query)
                ) &&

                (
                    selectedCollection === "all" ||

                    gift.collection === selectedCollection
                ) &&

                (
                    minPrice === null ||

                    gift.price >= minPrice
                ) &&

                (
                    maxPrice === null ||

                    gift.price <= maxPrice
                )
            );


            /* ===== СНАЧАЛА ДЕШЁВЫЕ ===== */

            if (selectedSort === "asc") {

                result.sort((a, b) =>

                    a.price - b.price

                );
            }


            /* ===== СНАЧАЛА ДОРОГИЕ ===== */

            if (selectedSort === "desc") {

                result.sort((a, b) =>

                    b.price - a.price

                );
            }

            return result;
        }


        /* =========================================
           ОТРИСОВКА ПОДАРКОВ
           ========================================= */

        function render(reset = true) {

            if (!ready) return;

            if (reset) {

                offset = 0;

                grid.replaceChildren();

                sortedItems = buildSortedItems();

                const body = dialog.querySelector(
                    ".upgrade-sheet-body"
                );

                if (body) {
                    body.scrollTop = 0;
                }
            }

            const items = sortedItems.slice(
                offset,
                offset + PAGE_SIZE
            );

            const fragment =
                document.createDocumentFragment();

            items.forEach(gift => {

                const card = createGiftCard(gift, marketSnapshot, true);
                if (gift.image && gift.price > 0) {
                    card.setAttribute("role", "button");
                    card.tabIndex = 0;
                    card.addEventListener("click", () => preview.choose(gift));
                    card.addEventListener("keydown", event => {
                        if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            card.click();
                        }
                    });
                }
                fragment.append(card);
            });

            grid.append(fragment);

            offset += items.length;

            more.hidden =
                offset >= sortedItems.length;

            if (sortedItems.length === 0) {

                showMessage(
                    "Ничего не найдено",
                    "Попробуйте изменить параметры поиска"
                );
            }
        }


        /* =========================================
           КАРТОЧКИ КОЛЛЕКЦИЙ
           ========================================= */

        function createCollectionOption(item) {

            const button = createElement(
                "button",
                "upgrade-collection-option"
            );

            button.type = "button";

            button.dataset.collectionValue =
                item.value;

            const active =
                selectedCollection === item.value;

            button.classList.toggle(
                "is-active",
                active
            );

            button.setAttribute(
                "aria-pressed",
                String(active)
            );


            /* ===== ИКОНКА КОЛЛЕКЦИИ ===== */

            const icon = createElement(
                "span",
                "upgrade-collection-icon"
            );

            if (item.image) {

                const image =
                    document.createElement("img");

                image.src = item.image;
                image.alt = "";
                image.loading = "lazy";
                image.draggable = false;

                icon.append(image);

            } else {

                icon.innerHTML = `

                    <svg viewBox="0 0 24 24"
                         fill="none"
                         stroke="currentColor"
                         stroke-width="1.7">

                        <rect x="3" y="3"
                              width="8" height="8" rx="2"/>

                        <rect x="13" y="3"
                              width="8" height="8" rx="2"/>

                        <rect x="3" y="13"
                              width="8" height="8" rx="2"/>

                        <rect x="13" y="13"
                              width="8" height="8" rx="2"/>

                    </svg>
                `;
            }


            /* ===== ИНФОРМАЦИЯ ===== */

            const info = createElement(
                "span",
                "upgrade-collection-info"
            );

            info.style.display = "flex";
            info.style.flexDirection = "column";
            info.style.alignItems = "flex-start";
            info.style.gap = "4px";
            info.style.minWidth = "0";

            const name = createElement(
                "span",
                "upgrade-collection-name",
                item.name
            );

            info.append(name);


            /* ===== МИНИМАЛЬНАЯ ЦЕНА ===== */

            if (
                typeof item.minPrice === "number" &&
                Number.isFinite(item.minPrice)
            ) {

                const meta = createElement(
                    "span",
                    "upgrade-collection-meta"
                );

                meta.style.display = "flex";
                meta.style.alignItems = "center";
                meta.style.gap = "4px";

                meta.style.fontFamily =
                    '"Onest", sans-serif';

                meta.style.fontSize = "11px";
                meta.style.fontWeight = "500";
                meta.style.color = "#9299A8";
                meta.style.lineHeight = "1.2";

                const value = createElement(
                    "span",
                    "",
                    "от " + formatPrice(item.minPrice)
                );

                const star = createStar();

                star.style.width = "12px";
                star.style.height = "12px";
                star.style.objectFit = "contain";

                ShadropWallet.bind(value,item.minPrice,"от ");
                meta.append(value, star);

                info.append(meta);
            }


            /* ===== ГАЛОЧКА ===== */

            const check = createElement(
                "span",
                "upgrade-collection-check",
                "✓"
            );

            button.append(
                icon,
                info,
                check
            );

            return button;
        }


        /* =========================================
           СПИСОК КОЛЛЕКЦИЙ
           ========================================= */

        function renderCollections() {

            if (!collectionList) return;

            const query = normalizeName(
                collectionSearch?.value
            );

            const eligible = new Map();
            if (sourcePrice) {
                for (const gift of referenceItems) {
                    if (!gift.collection || gift.price <= sourcePrice || gift.price>Math.round(sourcePrice*3)*100/3 || !gift.image) continue;
                    const entry = eligible.get(gift.collection) || { count: 0, minPrice: Infinity };
                    entry.count++;
                    entry.minPrice = Math.min(entry.minPrice, gift.price);
                    eligible.set(gift.collection, entry);
                }
            }
            const available = sourcePrice ? collections
                .filter(item => eligible.has(item.name))
                .map(item => ({ ...item, ...eligible.get(item.name) })) : collections;
            const options = [

                {
                    value: "all",
                    name: "Все коллекции",
                    image: null,
                    minPrice: null
                },

                ...available.map(item => ({

                    value: item.name,

                    name: item.name,

                    image: item.image,

                    minPrice: item.minPrice,

                    count: item.count

                }))
            ];

            const filtered = options.filter(item =>

                normalizeName(item.name)
                    .includes(query)
            );

            const fragment =
                document.createDocumentFragment();

            filtered.forEach(item => {

                fragment.append(
                    createCollectionOption(item)
                );
            });

            collectionList.replaceChildren(fragment);

            if (collectionEmpty) {

                collectionEmpty.hidden =
                    filtered.length !== 0;
            }
        }


        /* =========================================
           СИНХРОНИЗАЦИЯ ФИЛЬТРОВ
           ========================================= */

        function syncFilters() {

            if (collectionLabel) {

                collectionLabel.textContent =
                    selectedCollection === "all"

                        ? "Коллекции"

                        : selectedCollection;
            }

            if (sortLabel) {

                sortLabel.textContent =
                    SORT_LABELS[selectedSort];
            }


            /* ===== КНОПКА КОЛЛЕКЦИЙ ===== */

            dialog.querySelector(
                ".upgrade-collection-button"
            )?.classList.toggle(

                "is-active",

                selectedCollection !== "all"
            );


            /* ===== СОРТИРОВКА БЕЗ ЖЁЛТОГО ЦВЕТА ===== */

            const sortButton = dialog.querySelector(
                ".upgrade-sort-button"
            );

            sortButton?.classList.remove("is-active");

            if (sortLabel) {
                sortLabel.style.color = "#FFFFFF";
            }


            /* ===== ФИЛЬТР СТОИМОСТИ ===== */

            dialog.querySelector(
                ".upgrade-filter-toggle"
            )?.classList.toggle(

                "is-active",

                minPrice !== null ||
                maxPrice !== null
            );


            /* ===== АКТИВНЫЙ ПУНКТ СОРТИРОВКИ ===== */

            dialog.querySelectorAll(
                "[data-sort-value]"
            ).forEach(option => {

                const active =
                    option.dataset.sortValue ===
                    selectedSort;

                option.classList.toggle(
                    "is-active",
                    active
                );

                option.setAttribute(
                    "aria-pressed",
                    String(active)
                );
            });
        }


        /* =========================================
           ВЫПАДАЮЩИЕ МЕНЮ
           ========================================= */

        function closeMenus() {

            dialog.querySelectorAll(
                "[data-upgrade-dropdown]"
            ).forEach(menu => {

                menu.hidden = true;
            });

            dialog.querySelectorAll(
                "[data-upgrade-menu]"
            ).forEach(button => {

                button.setAttribute(
                    "aria-expanded",
                    "false"
                );
            });

            activeMenu = null;
        }


        /* ===== РАСПОЛОЖЕНИЕ МЕНЮ ===== */

        function positionMenu(menu, button) {

            const row = dialog.querySelector(
                ".upgrade-filter-row"
            );

            if (!row) return;

            const dialogRect =
                dialog.getBoundingClientRect();

            const rowRect =
                row.getBoundingClientRect();

            const buttonRect =
                button.getBoundingClientRect();

            const top =
                rowRect.bottom - dialogRect.top + 7;

            const height = Math.max(

                60,

                Math.min(
                    340,
                    dialogRect.bottom -
                    rowRect.bottom - 20
                )
            );

            menu.style.setProperty(
                "--dropdown-top",
                `${top}px`
            );

            menu.style.setProperty(
                "--dropdown-height",
                `${height}px`
            );

            menu.style.maxHeight =
                `${height}px`;

            if (menu.dataset.upgradeDropdown === "sort") {

                const width =
                    menu.getBoundingClientRect().width;

                const left = Math.max(

                    10,

                    Math.min(

                        buttonRect.left -
                        dialogRect.left,

                        dialogRect.width -
                        width - 10
                    )
                );

                menu.style.setProperty(
                    "--dropdown-left",
                    `${left}px`
                );

                menu.style.overflowY = "auto";
            }
        }


        /* ===== ОТКРЫТИЕ МЕНЮ ===== */

        function openMenu(type) {

            const wasOpen =
                activeMenu === type;

            closeMenus();

            if (wasOpen) return;

            const menu = dialog.querySelector(
                `[data-upgrade-dropdown="${type}"]`
            );

            const button = dialog.querySelector(
                `[data-upgrade-menu="${type}"]`
            );

            if (!menu || !button) return;

            if (type === "collections") {

                if (collectionSearch) {
                    collectionSearch.value = "";
                }

                renderCollections();
            }

            if (type === "price") {

                if (minInput) {
                    minInput.value = minPrice===null?"":ShadropWallet.convert(minPrice);
                }

                if (maxInput) {
                    maxInput.value = maxPrice===null?"":ShadropWallet.convert(maxPrice);
                }

                if (priceError) {
                    priceError.hidden = true;
                }
            }

            menu.hidden = false;

            activeMenu = type;

            button.setAttribute(
                "aria-expanded",
                "true"
            );

            positionMenu(menu, button);
        }


        /* =========================================
           ФИЛЬТР СТОИМОСТИ
           ========================================= */

        function readPrice(input) {

            const value =
                input?.value.trim();

            if (!value) return null;

            return ShadropWallet.raw(value);
        }


        /* ===== ПРИМЕНЕНИЕ ФИЛЬТРА ===== */

        function applyPrice() {

            const min = readPrice(minInput);
            const max = readPrice(maxInput);

            const invalid =

                minInput?.validity.badInput ||

                maxInput?.validity.badInput ||

                (
                    min !== null &&

                    (!Number.isFinite(min) || min < 0)
                ) ||

                (
                    max !== null &&

                    (!Number.isFinite(max) || max < 0)
                ) ||

                (
                    min !== null &&
                    max !== null &&
                    min > max
                );

            if (invalid) {

                if (priceError) {
                    priceError.hidden = false;
                }

                return;
            }

            minPrice = min;
            maxPrice = max;

            if (priceError) {
                priceError.hidden = true;
            }

            closeMenus();

            syncFilters();

            render();
        }


        /* ===== СБРОС ФИЛЬТРА ===== */

        function resetPrice() {

            minPrice = null;
            maxPrice = null;

            if (minInput) {
                minInput.value = "";
            }

            if (maxInput) {
                maxInput.value = "";
            }

            if (priceError) {
                priceError.hidden = true;
            }

            syncFilters();

            render();
        }


        /* =========================================
           ЗАГРУЗКА КАТАЛОГА
           ========================================= */

        async function loadCatalog() {

            if (loading) return;

            loading = true;

            if (!ready) {

                showMessage(
                    "Загрузка подарков..."
                );
            }

            try {

                if (!window.ShadropBalance) {

                    throw new Error(
                        "Не подключён balance.js"
                    );
                }

                if (!window.ShadropGifts) {

                    throw new Error(
                        "Не подключён gifts.js"
                    );
                }

                const [metadata, freshSnapshot] =
                    await Promise.all([

                        window.ShadropGifts.load(),

                        loadMarketSnapshot()

                    ]);

                const result = buildReferenceCatalog(
                    freshSnapshot,
                    metadata
                );

                marketSnapshot =
                    freshSnapshot;

                referenceItems =
                    result.items;

                collections =
                    result.collections;


                /* ===== ПРОВЕРКА КОЛЛЕКЦИИ ===== */

                if (

                    selectedCollection !== "all" &&

                    !collections.some(item =>

                        item.name === selectedCollection

                    )

                ) {

                    selectedCollection = "all";
                }


                /* ===== СТАТИСТИКА ===== */

                const nftCount = referenceItems.filter(
                    gift => gift.type === "nft"
                ).length;

                marketNote.remove();

                console.log("[SHADROP Market]", {

                    collections: collections.length,

                    nft: nftCount,

                    withoutImage: result.withoutImage,

                    rate: window.ShadropBalance.STAR_RATE,

                    markup: UPGRADE_DISPLAY_MARKUP

                });

                preview.setCatalog(referenceItems);
                ready = true;

                render();

                renderCollections();

                syncFilters();

            } catch (error) {

                console.error(
                    "[SHADROP Gifts]",
                    error
                );

                if (!ready) {

                    showMessage(

                        "Не удалось загрузить подарки",

                        "Проверьте market_prices.json, " +
                        "gifts.json и balance.js"

                    );

                } else {

                    grid.before(marketNote);
                    marketNote.textContent =

                        "Не удалось обновить цены. " +

                        "Показана предыдущая копия.";
                }

            } finally {

                loading = false;
            }
        }


        /* =========================================
           ОБРАБОТЧИКИ СОБЫТИЙ
           ========================================= */

        search.addEventListener(
            "input",
            () => render()
        );

        collectionSearch?.addEventListener(
            "input",
            renderCollections
        );

        more.addEventListener(
            "click",
            () => render(false)
        );


        /* ===== НАЖАТИЯ ВНУТРИ КАТАЛОГА ===== */

        dialog.addEventListener("click", event => {

            const target = event.target;

            if (!(target instanceof Element)) {
                return;
            }


            /* ===== ОТКРЫТИЕ ФИЛЬТРА ===== */

            const menuButton = target.closest(
                "[data-upgrade-menu]"
            );

            if (menuButton) {

                openMenu(
                    menuButton.dataset.upgradeMenu
                );

                return;
            }


            /* ===== ВЫБОР КОЛЛЕКЦИИ ===== */

            const collectionOption = target.closest(
                "[data-collection-value]"
            );

            if (collectionOption) {

                selectedCollection =
                    collectionOption.dataset.collectionValue;

                closeMenus();

                syncFilters();

                render();

                return;
            }


            /* ===== ВЫБОР СОРТИРОВКИ ===== */

            const sortOption = target.closest(
                "[data-sort-value]"
            );

            if (sortOption) {

                const value =
                    sortOption.dataset.sortValue;

                if (Object.hasOwn(SORT_VALUES, value)) {

                    selectedSort = value;
                }

                closeMenus();

                syncFilters();

                render();

                return;
            }


            /* ===== ПРИМЕНЕНИЕ ЦЕНЫ ===== */

            if (
                target.closest(".upgrade-price-apply")
            ) {

                applyPrice();

                return;
            }


            /* ===== СБРОС ЦЕНЫ ===== */

            if (
                target.closest(".upgrade-price-reset")
            ) {

                resetPrice();

                return;
            }


            /* ===== ЗАКРЫТИЕ МЕНЮ ===== */

            if (

                activeMenu &&

                !target.closest("[data-upgrade-dropdown]")

            ) {

                closeMenus();
            }
        });


        /* ===== ВВОД СТОИМОСТИ ===== */

        [minInput, maxInput].forEach(input => {

            input?.addEventListener(
                "keydown",
                event => {

                    if (event.key === "Enter") {

                        event.preventDefault();

                        applyPrice();
                    }
                }
            );
        });


        /* =========================================
           ОТКРЫТИЕ И ЗАКРЫТИЕ КАТАЛОГА
           ========================================= */

        const preview = window.initUpgradePreview(page, dialog, minimum => {
            if (sourcePrice !== minimum) {
                sourcePrice = minimum;
                selectedCollection = "all";
                search.value = "";
                if (collectionSearch) collectionSearch.value = "";
                minPrice = maxPrice = null;
                syncFilters();
                renderCollections();
            }
            if (!ready) loadCatalog();
            else render();
        }, formatPrice, createStar);

        loadCatalog();

        close.addEventListener("click", () => {

            closeMenus();

            dialog.close();
        });

        dialog.addEventListener(
            "close",
            closeMenus
        );

        dialog.addEventListener(
            "cancel",
            event => {

                if (activeMenu) {

                    event.preventDefault();

                    closeMenus();
                }
            }
        );


        /* ===== ПЕРВЫЙ ЗАПУСК ===== */

        closeMenus();

        syncFilters();
    }


    /* =========================================
       ИНИЦИАЛИЗАЦИЯ
       ========================================= */

    function init() {

        document.querySelectorAll(
            "[data-gift-browser]"
        ).forEach(initGiftBrowser);
    }


    /* ===== PUBLIC API ===== */

    window.ShadropGiftsUI = Object.freeze({

        createGiftCard

    });


    /* ===== ДИНАМИЧЕСКАЯ ЗАГРУЗКА ===== */

    function start() {

        const observer = new MutationObserver(init);

        observer.observe(document.body, {

            childList: true,

            subtree: true

        });

        init();
    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            start,
            { once: true }
        );

    } else {

        start();
    }

})();