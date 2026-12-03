/* =========================================
   SHADROP — GIFTS UI
   ========================================= */

(function () {
    "use strict";

    const PAGE_SIZE = 48;
    const STAR_RATE = 0.016;
    const STAR_ICON = "assets/icons/telegram-star.png";

    const MARKET_URL = new URL(
        "market_prices.json",
        document.baseURI
    ).href;

    const SORT_VALUES = {
        default: "default",
        asc: "price_asc",
        desc: "price_desc",
        rarity: "rarity"
    };

    const SORT_LABELS = {
        default: "Цена",
        asc: "Дешёвые",
        desc: "Дорогие",
        rarity: "Категория цены"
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

    /* ===== TELEGRAM MARKET ===== */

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

    /* ===== TON → STARS ===== */

    function tonToStars(ton) {
        if (
            typeof ton !== "number" ||
            !Number.isFinite(ton) ||
            ton <= 0
        ) {
            return null;
        }

        const nanos = Math.round(ton * 1e9);

        if (!Number.isSafeInteger(nanos)) {
            return null;
        }

        return Math.max(
            1,
            Math.ceil(
                nanos / Math.round(STAR_RATE * 1e9)
            )
        );
    }

    /* ===== ЗАГРУЗКА РЫНОЧНЫХ ЦЕН ===== */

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

    /* ===== ОБЪЕДИНЕНИЕ КАТАЛОГОВ ===== */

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

        for (const [collection, models] of
            Object.entries(snapshot)) {

            for (const [name, model] of
                Object.entries(models)) {

                const price = tonToStars(
                    model.floor_ton
                );

                if (price === null) continue;

                const key = modelKey(collection, name);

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

                    image: original?.image ?? null,

                    rarity: rarity.key,

                    rarity_color: rarity.color,

                    rarity_name: rarity.name
                };

                if (!gift.image) {
                    withoutImage++;
                }

                items.push(gift);

                if (!groups.has(collection)) {
                    groups.set(collection, {
                        name: collection,
                        image: null
                    });
                }

                if (
                    !groups.get(collection).image &&
                    gift.image
                ) {
                    groups.get(collection).image =
                        gift.image;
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

        const isRegular = gift.type === "regular";

        const useMarket =
            showMarket && gift.type === "nft";

        const marketModel = useMarket
            ? getMarketModel(gift, snapshot)
            : null;

        const unavailable =
            useMarket && marketModel?.listings === 0;

        const displayPrice = useMarket
            ? getMarketPrice(gift, snapshot)
            : gift.price;

        card.dataset.type = gift.type;
        card.dataset.rarity = gift.rarity;

        card.style.setProperty(
            "--rarity-color",
            gift.rarity_color || "#9299A8"
        );

        /* ===== РЕДКОСТЬ ===== */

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

        const price = createElement(
            "div",
            "upgrade-item-price"
        );

        const value = createElement("b");

        /* ===== СТОИМОСТЬ ===== */

        if (unavailable) {

            value.textContent = "Нет в наличии";
            value.style.color = "#FF4141";
            value.style.fontSize = "9px";
            value.style.fontWeight = "600";
            value.style.fontFamily = '"Onest", sans-serif';
            value.style.whiteSpace = "nowrap";

            price.append(value);

        } else if (displayPrice != null) {

            value.textContent =
                displayPrice.toLocaleString("ru-RU", {
                    maximumFractionDigits: 2
                });

            if (useMarket) {
                value.style.fontSize =
                    "clamp(8px, 2.5vw, 11px)";

                price.title =
                    "Справочная цена из сохранённой базы, " +
                    "не подтверждение наличия. " +
                    marketModel.floor_ton +
                    " TON · 100 звёзд = 1,7066 TON";
            }

            const star = document.createElement("img");

            star.src = STAR_ICON;
            star.alt = "Звёзды";
            star.draggable = false;

            price.append(value, star);

        } else {

            const tonPrice = marketModel?.floor_ton;

            if (
                useMarket &&
                typeof tonPrice === "number" &&
                Number.isFinite(tonPrice) &&
                tonPrice > 0
            ) {
                value.textContent =
                    tonPrice.toLocaleString("ru-RU", {
                        maximumFractionDigits: 3
                    }) + " TON";
            } else {
                value.textContent = "Нет данных";
            }

            value.style.color = "#9299A8";
            value.style.fontSize = "9px";
            value.style.fontWeight = "600";
            value.style.fontFamily = '"Onest", sans-serif';
            value.style.whiteSpace = "nowrap";

            price.append(value);
        }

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

        /* ===== НАЛИЧИЕ ===== */

        if (unavailable) {
            card.dataset.availability = "unavailable";

            card.style.setProperty(
                "--rarity-color",
                "#454955"
            );

            image.style.filter = "grayscale(100%)";
            image.style.opacity = "0.35";
            rarity.style.opacity = "0.35";
            name.style.opacity = "0.45";
            collection.style.opacity = "0.45";

            price.title =
                "Нет объявлений на момент последней проверки";

        } else if (useMarket && marketModel?.listings > 0) {

            card.dataset.availability = "available";

        } else if (useMarket) {

            card.dataset.availability = "unknown";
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
                "text-align:center";

            return placeholder;
        }

        card.append(
            rarity,
            gift.image ? image : imagePlaceholder(),
            info
        );

        if (gift.image) {
            image.addEventListener(
                "error",
                () => image.replaceWith(imagePlaceholder()),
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

        const rarityOption = dialog.querySelector(
            '[data-sort-value="rarity"] span'
        );

        if (rarityOption) {
            rarityOption.textContent = "По категории цены";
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

        grid.className = "upgrade-items upgrade-catalog";

        more.className = "upgrade-sheet-done";
        more.style.width = "100%";
        more.style.marginTop = "10px";

        const counter = dialog.querySelector(
            "[data-gift-count]"
        );

        counter?.remove();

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

        let offset = 0;
        let ready = false;
        let loading = false;

        let selectedCollection = "all";
        let selectedSort = "default";

        let minPrice = null;
        let maxPrice = null;

        let activeMenu = null;
        let collections = [];

        let marketSnapshot = null;
        let sortedItems = [];
        let referenceItems = [];

        const marketNote = createElement(
            "p",
            "upgrade-status",
            "Справочный каталог Telegram Market"
        );

        marketNote.style.margin = "0";

        grid.before(marketNote);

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

            const query = normalizeName(search.value);

            const result = referenceItems.filter(gift =>

                (
                    !query ||
                    normalizeName(gift.name).includes(query) ||
                    normalizeName(gift.collection).includes(query)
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

            if (selectedSort === "asc") {
                result.sort((a, b) => a.price - b.price);
            }

            if (selectedSort === "default") {

    const priority = gift =>
        gift.type === "regular" && gift.price <= 100
            ? 0
            : 1;

    result.sort((a, b) => {
        const difference = priority(a) - priority(b);

        if (difference !== 0) {
            return difference;
        }

        if (priority(a) === 0) {
            return a.price - b.price;
        }

        return 0;
    });
}

            if (selectedSort === "desc") {
                result.sort((a, b) => b.price - a.price);
            }

            if (selectedSort === "rarity") {

                const order = {
                    none: 0,
                    unknown: 0,
                    common: 1,
                    rare: 2,
                    epic: 3,
                    mythic: 4,
                    legendary: 5,
                    exotic: 6
                };

                result.sort(
                    (a, b) =>
                        (order[b.rarity] ?? 0) -
                        (order[a.rarity] ?? 0)
                );
            }

            return result;
        }

        /* ===== ОТРИСОВКА ===== */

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
                fragment.append(
                    createGiftCard(
                        gift,
                        marketSnapshot,
                        true
                    )
                );
            });

            grid.append(fragment);

            offset += items.length;

            more.hidden = offset >= sortedItems.length;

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
            button.dataset.collectionValue = item.value;

            const active =
                selectedCollection === item.value;

            button.classList.toggle("is-active", active);

            button.setAttribute(
                "aria-pressed",
                String(active)
            );

            const icon = createElement(
                "span",
                "upgrade-collection-icon"
            );

            if (item.image) {

                const image = document.createElement("img");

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

            const info = createElement(
                "span",
                "upgrade-collection-info"
            );

            const name = createElement(
                "span",
                "upgrade-collection-name",
                item.name
            );

            const check = createElement(
                "span",
                "upgrade-collection-check",
                "✓"
            );

            info.append(name);

            button.append(icon, info, check);

            return button;
        }

        /* ===== СПИСОК КОЛЛЕКЦИЙ ===== */

        function renderCollections() {

            if (!collectionList) return;

            const query =
                collectionSearch?.value
                    .trim()
                    .toLowerCase() || "";

            const options = [

                {
                    value: "all",
                    name: "Все коллекции",
                    image: null
                },

                ...collections.map(item => ({
                    value: item.name,
                    name: item.name,
                    image: item.image
                }))
            ];

            const filtered = options.filter(item =>
                item.name.toLowerCase().includes(query)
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

        /* ===== СИНХРОНИЗАЦИЯ ФИЛЬТРОВ ===== */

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

            dialog.querySelector(
                ".upgrade-collection-button"
            )?.classList.toggle(
                "is-active",
                selectedCollection !== "all"
            );

            dialog.querySelector(
                ".upgrade-sort-button"
            )?.classList.toggle(
                "is-active",
                selectedSort !== "default"
            );

            dialog.querySelector(
                ".upgrade-filter-toggle"
            )?.classList.toggle(
                "is-active",
                minPrice !== null ||
                maxPrice !== null
            );

            dialog.querySelectorAll(
                "[data-sort-value]"
            ).forEach(option => {

                const active =
                    option.dataset.sortValue === selectedSort;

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

        function positionMenu(menu, button) {

            const row = dialog.querySelector(
                ".upgrade-filter-row"
            );

            if (!row) return;

            const dialogRect = dialog.getBoundingClientRect();
            const rowRect = row.getBoundingClientRect();
            const buttonRect = button.getBoundingClientRect();

            const top = rowRect.bottom - dialogRect.top + 7;

            const height = Math.max(
                60,
                Math.min(
                    340,
                    dialogRect.bottom - rowRect.bottom - 20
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

            menu.style.maxHeight = `${height}px`;

            if (menu.dataset.upgradeDropdown === "sort") {

                const width =
                    menu.getBoundingClientRect().width;

                const left = Math.max(
                    10,
                    Math.min(
                        buttonRect.left - dialogRect.left,
                        dialogRect.width - width - 10
                    )
                );

                menu.style.setProperty(
                    "--dropdown-left",
                    `${left}px`
                );

                menu.style.overflowY = "auto";
            }
        }

        function openMenu(type) {

            const wasOpen = activeMenu === type;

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
                    minInput.value = minPrice ?? "";
                }

                if (maxInput) {
                    maxInput.value = maxPrice ?? "";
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

            const value = input?.value.trim();

            if (!value) return null;

            return Number(value);
        }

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

        function resetPrice() {

            minPrice = null;
            maxPrice = null;

            if (minInput) minInput.value = "";
            if (maxInput) maxInput.value = "";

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
                showMessage("Загрузка подарков...");
            }

            try {

                const [metadata, freshSnapshot] =
                    await Promise.all([

                        window.ShadropGifts.load(),

                        loadMarketSnapshot()
                    ]);

                const result = buildReferenceCatalog(
                    freshSnapshot,
                    metadata
                );

                marketSnapshot = freshSnapshot;

                referenceItems = result.items;

                collections = result.collections;

                if (
                    selectedCollection !== "all" &&
                    !collections.some(
                        item => item.name === selectedCollection
                    )
                ) {
                    selectedCollection = "all";
                }

                const nftCount = referenceItems.filter(
                    gift => gift.type === "nft"
                ).length;

                marketNote.textContent =
                    `Справочный каталог · ` +
                    `${collections.length} коллекций · ` +
                    `${nftCount} NFT`;

                marketNote.title =
                    "Цены из сохранённого файла; " +
                    "наличие и актуальность не гарантированы.";

                console.log("[SHADROP Market]", {
                    collections: collections.length,
                    nft: nftCount,
                    withoutImage: result.withoutImage
                });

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
                        "Проверьте market_prices.json и " +
                        "catalog_export/gifts.json, затем " +
                        "откройте окно повторно"
                    );

                } else {

                    marketNote.textContent =
                        "Не удалось обновить справочные цены; " +
                        "показана предыдущая копия";
                }

            } finally {

                loading = false;
            }
        }

        /* =========================================
           ОБРАБОТЧИКИ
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

        dialog.addEventListener("click", event => {

            const target = event.target;

            if (!(target instanceof Element)) return;

            const menuButton = target.closest(
                "[data-upgrade-menu]"
            );

            if (menuButton) {

                openMenu(
                    menuButton.dataset.upgradeMenu
                );

                return;
            }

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

            const sortOption = target.closest(
                "[data-sort-value]"
            );

            if (sortOption) {

                const value = sortOption.dataset.sortValue;

                if (Object.hasOwn(SORT_VALUES, value)) {
                    selectedSort = value;
                }

                closeMenus();
                syncFilters();
                render();

                return;
            }

            if (target.closest(".upgrade-price-apply")) {
                applyPrice();
                return;
            }

            if (target.closest(".upgrade-price-reset")) {
                resetPrice();
                return;
            }

            if (
                activeMenu &&
                !target.closest("[data-upgrade-dropdown]")
            ) {
                closeMenus();
            }
        });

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

        /* ===== ОТКРЫТИЕ И ЗАКРЫТИЕ ===== */

        open.addEventListener("click", () => {

            if (!dialog.open) {
                dialog.showModal();
            }

            loadCatalog();
        });

        close.addEventListener("click", () => {

            closeMenus();

            dialog.close();
        });

        dialog.addEventListener(
            "close",
            closeMenus
        );

        dialog.addEventListener("cancel", event => {

            if (activeMenu) {
                event.preventDefault();
                closeMenus();
            }
        });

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