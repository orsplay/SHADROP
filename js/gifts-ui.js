
(function () {
    "use strict";

    const PAGE_SIZE = 48;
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
        rarity: "Редкие"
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

    async function loadMarketSnapshot() {

        try {

            const response = await fetch(
                MARKET_URL,
                { cache: "no-store" }
            );

            if (!response.ok) {
                throw new Error(
                    "HTTP " + response.status
                );
            }

            const data = await response.json();

            if (
                data.source !== "telegram_market" ||
                !data.collections ||
                typeof data.collections !== "object" ||
                Array.isArray(data.collections)
            ) {
                throw new Error(
                    "Некорректная структура market_prices.json"
                );
            }

            return data;

        } catch (error) {

            console.warn(
                "[SHADROP Market]",
                error
            );

            return null;
        }
    }

    function getMarketCollection(gift, snapshot) {

        if (
            gift.type !== "nft" ||
            !snapshot
        ) {
            return null;
        }

        const collection =
            snapshot.collections?.[String(gift.gift_id)];

        if (
            !collection?.complete ||
            !collection.models
        ) {
            return null;
        }

        return collection;
    }

    function getMarketModel(gift, snapshot) {

        const collection = getMarketCollection(
            gift,
            snapshot
        );

        if (!collection) return null;

        if (
            !Object.hasOwn(
                collection.models,
                gift.name
            )
        ) {
            return null;
        }

        return collection.models[gift.name];
    }

    function getMarketPrice(gift, snapshot) {

        const model = getMarketModel(
            gift,
            snapshot
        );

        const price = model?.floor_stars;

        return (
            typeof price === "number" &&
            Number.isFinite(price) &&
            price > 0
        ) ? price : null;
    }

    /* ===== НАЛИЧИЕ ===== */

    function getMarketStatus(gift, snapshot) {

        if (gift.type === "regular") {
            return 0;
        }

        const model = getMarketModel(
            gift,
            snapshot
        );

        if (!model) return 1;

        if (model.listings > 0) return 0;

        if (model.listings === 0) return 2;

        return 1;
    }

    /* ===== КАРТОЧКИ ПОДАРКОВ ===== */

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
            showMarket &&
            gift.type === "nft";

        const marketModel = useMarket
            ? getMarketModel(gift, snapshot)
            : null;

        const unavailable =
            useMarket &&
            marketModel?.listings === 0;

        const displayPrice = useMarket
            ? getMarketPrice(gift, snapshot)
            : gift.price;

        card.dataset.type = gift.type;
        card.dataset.rarity = gift.rarity;

        card.style.setProperty(
            "--rarity-color",
            gift.rarity_color || "#9299A8"
        );

        const rarity = createElement(
            "span",
            "upgrade-item-rarity"
        );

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
            value.style.fontFamily =
                '"Onest", sans-serif';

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

                const marketCollection =
                    getMarketCollection(
                        gift,
                        snapshot
                    );

                price.title =
                    "Справочная цена объявления Telegram Market. " +
                    "Обновлено: " +
                    (marketCollection?.updated_at || "—");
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

            const fallback = createElement(
                "small",
                "",
                "Базовое изображение"
            );

            info.append(fallback);
        }

        /* ===== НЕТ В НАЛИЧИИ ===== */

        if (unavailable) {

            card.dataset.availability =
                "unavailable";

            card.style.setProperty(
                "--rarity-color",
                "#454955"
            );

            image.style.filter =
                "grayscale(100%)";

            image.style.opacity = "0.35";

            rarity.style.opacity = "0.35";

            name.style.opacity = "0.45";

            collection.style.opacity = "0.45";

            price.title =
                "Нет объявлений на момент последней проверки";

        } else if (useMarket && marketModel?.listings > 0) {

            card.dataset.availability =
                "available";

        } else if (useMarket) {

            card.dataset.availability =
                "unknown";
        }

        card.append(rarity, image, info);

        return card;
    }

    /* ===== ВОССТАНОВЛЕНИЕ ФИЛЬТРОВ ===== */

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
    }

    /* ===== ИНИЦИАЛИЗАЦИЯ КАТАЛОГА ===== */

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

        const marketNote = createElement(
            "p",
            "upgrade-status",
            "Справочные цены Telegram Market"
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

        /* ===== СОРТИРОВКА НАЛИЧИЯ ===== */

        function buildSortedItems() {

            const result = window.ShadropGifts.filter({

                search: search.value,

                collection: selectedCollection,

                sort: SORT_VALUES[selectedSort],

                minPrice,

                maxPrice,

                offset: 0,

                limit: Number.MAX_SAFE_INTEGER
            });

            return result.items.slice().sort(
                (a, b) => {

                    const statusA = getMarketStatus(
                        a,
                        marketSnapshot
                    );

                    const statusB = getMarketStatus(
                        b,
                        marketSnapshot
                    );

                    return statusA - statusB;
                }
            );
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

            more.hidden =
                offset >= sortedItems.length;

            if (sortedItems.length === 0) {

                showMessage(
                    "Ничего не найдено",
                    "Попробуйте изменить параметры поиска"
                );
            }
        }

        /* ===== КАРТОЧКИ КОЛЛЕКЦИЙ ===== */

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

        /* ===== ВЫПАДАЮЩИЕ МЕНЮ ===== */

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

            menu.style.maxHeight =
                `${height}px`;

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

        /* ===== ФИЛЬТР СТОИМОСТИ ===== */

        function readPrice(input) {

            const value =
                input?.value.trim();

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

        /* ===== ОБНОВЛЕНИЕ КАТАЛОГА ===== */

        async function loadCatalog() {

            if (loading) return;

            loading = true;

            if (!ready) {

                showMessage(
                    "Загрузка подарков..."
                );
            }

            try {

                await window.ShadropGifts.load();

                const freshSnapshot =
                    await loadMarketSnapshot();

                if (freshSnapshot) {

                    marketSnapshot =
                        freshSnapshot;

                    const count = Object.values(
                        freshSnapshot.collections
                    ).filter(
                        item => item?.complete
                    ).length;

                    marketNote.textContent =
                        `Telegram Market · ${count} коллекций`;

                    marketNote.title =
                        "Последнее сохранение базы: " +
                        (freshSnapshot.updated_at || "—") +
                        ". Фильтры используют исходные цены каталога.";

                    console.log(
                        "[SHADROP Market]",
                        "Коллекций:", count,
                        "Обновлено:",
                        freshSnapshot.updated_at
                    );

                } else {

                    marketNote.textContent =
                        marketSnapshot
                            ? "Показаны последние сохранённые цены"
                            : "Справочные цены недоступны";
                }

                collections =
                    window.ShadropGifts.getCollections();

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
                        "Попробуйте открыть окно повторно"
                    );
                }

            } finally {

                loading = false;
            }
        }

        /* ===== ОБРАБОТЧИКИ ===== */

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

    /* ===== ИНИЦИАЛИЗАЦИЯ ===== */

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
