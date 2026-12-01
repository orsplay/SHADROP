/* ========================================
   SHADROP — UPGRADE 1.0.24
======================================== */

(function () {

  "use strict";

  const STAR_ICON = "assets/icons/telegram-star.png";

  const rarityColors = {
    common: "#9299A8",
    rare: "#429BFF",
    epic: "#A855F7",
    legendary: "#FFCD00",
    mythic: "#FF5268",
    unknown: "#9299A8"
  };

  const rarityOrder = {
    unknown: 0,
    common: 1,
    rare: 2,
    epic: 3,
    legendary: 4,
    mythic: 5
  };

  const sortLabels = {
    default: "Цена",
    asc: "Дешёвые",
    desc: "Дорогие",
    rarity: "Редкие"
  };

  let currentCleanup = null;
  let currentPage = null;

  /* ========================================
     ИНИЦИАЛИЗАЦИЯ
  ======================================== */

  function initUpgrade(root = document) {

    const page = root.matches?.(".upgrade-page")
      ? root
      : root.querySelector(".upgrade-page");

    if (!page) {

      currentCleanup?.();

      currentCleanup = null;
      currentPage = null;

      return;
    }

    if (currentPage === page) return;

    currentCleanup?.();

    currentPage = page;

    const controller = new AbortController();
    const signal = controller.signal;

    function on(element, event, callback) {

      element?.addEventListener(
        event,
        callback,
        { signal }
      );

    }

    const sheets = Array.from(
      page.querySelectorAll("[data-upgrade-sheet]")
    );

    const giftsSheet = page.querySelector(
      '[data-upgrade-sheet="gifts"]'
    );

    const inventorySheet = page.querySelector(
      '[data-upgrade-sheet="inventory"]'
    );

    const confirmButton = giftsSheet?.querySelector(
      "[data-upgrade-confirm]"
    );

    const selectedName = giftsSheet?.querySelector(
      "[data-upgrade-selected-name]"
    );

    const balanceInput = inventorySheet?.querySelector(
      ".upgrade-balance-input"
    );

    const range = page.querySelector(
      ".upgrade-range"
    );

    const submit = page.querySelector(
      ".upgrade-submit"
    );

    const status = page.querySelector(
      ".upgrade-status"
    );

    let selectedGift = null;
    let pendingGift = null;

    let activeSheet = null;

    const sheetStates = new WeakMap();

    const formatter = new Intl.NumberFormat("ru-RU");

    /* ========================================
       СОСТОЯНИЕ ФИЛЬТРОВ
    ======================================== */

    sheets.forEach(sheet => {

      sheetStates.set(sheet, {
        collection: "",
        sort: "default",
        min: null,
        max: null,
        menu: null
      });

    });

    /* ========================================
       ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
    ======================================== */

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

      const image = document.createElement("img");

      image.src = STAR_ICON;
      image.alt = "Звёзды";
      image.draggable = false;

      return image;

    }

    function formatPrice(price) {

      return price === null
        ? "—"
        : formatter.format(price);

    }

    function readPrice(value) {

      const raw = String(value ?? "").trim();

      if (!raw) return null;

      const number = Number(raw);

      return Number.isFinite(number) && number >= 0
        ? number
        : null;

    }

    function getItems(sheet) {

      return Array.from(
        sheet.querySelectorAll(".upgrade-item")
      );

    }

    /* ========================================
       ДАННЫЕ ПОДАРКОВ
    ======================================== */

    function getGiftData(item) {

      const image = item.querySelector(
        ".upgrade-item-image"
      );

      const rawRarity =
        item.dataset.rarity?.toLowerCase() || "unknown";

      const rarity = Object.prototype.hasOwnProperty.call(
        rarityColors,
        rawRarity
      )
        ? rawRarity
        : "unknown";

      return {

        element: item,

        name:
          item.dataset.name ||
          item.querySelector(".upgrade-item-name")
            ?.textContent.trim() ||
          "Подарок",

        collection:
          item.dataset.collection || "",

        image:
          image?.getAttribute("src") || "",

        price:
          readPrice(item.dataset.price),

        rarity,

        rarityColor:
          rarityColors[rarity]

      };

    }

    /* ========================================
       ОФОРМЛЕНИЕ ПОДАРКОВ
    ======================================== */

    function styleGift(item) {

      const gift = getGiftData(item);

      item.dataset.rarity = gift.rarity;

      item.style.setProperty(
        "--rarity-color",
        gift.rarityColor
      );

      const price = item.querySelector(
        ".upgrade-item-price b"
      );

      if (price) {

        price.textContent =
          formatPrice(gift.price);

      }

    }

    function prepareItems(sheet) {

      getItems(sheet).forEach((item, index) => {

        if (item.dataset.originalOrder === undefined) {

          item.dataset.originalOrder =
            String(index);

        }

        styleGift(item);

      });

    }

    /* ========================================
       СБОР КОЛЛЕКЦИЙ
    ======================================== */

    function getCollections(sheet) {

      const collections = new Map();

      getItems(sheet).forEach(item => {

        const gift = getGiftData(item);

        if (!gift.collection) return;

        if (!collections.has(gift.collection)) {

          collections.set(gift.collection, {

            name: gift.collection,

            image: gift.image,

            models: new Set(),

            minPrice: null

          });

        }

        const collection = collections.get(
          gift.collection
        );

        collection.models.add(gift.name);

        if (!collection.image && gift.image) {

          collection.image = gift.image;

        }

        if (gift.price !== null) {

          if (
            collection.minPrice === null ||
            gift.price < collection.minPrice
          ) {

            collection.minPrice = gift.price;

          }

        }

      });

      return Array.from(collections.values())
        .sort((a, b) => a.name.localeCompare(b.name));

    }

    /* ========================================
       КОЛИЧЕСТВО МОДЕЛЕЙ
    ======================================== */

    function formatModels(count) {

      const lastTwo = count % 100;
      const last = count % 10;

      let word = "моделей";

      if (lastTwo < 11 || lastTwo > 14) {

        if (last === 1) {
          word = "модель";
        } else if (last >= 2 && last <= 4) {
          word = "модели";
        }

      }

      return `${formatter.format(count)} ${word}`;

    }

    /* ========================================
       ИКОНКА ВСЕХ КОЛЛЕКЦИЙ
    ======================================== */

    function createGridIcon() {

      const svg = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
      );

      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "1.7");

      [
        [3, 3],
        [13, 3],
        [3, 13],
        [13, 13]
      ].forEach(([x, y]) => {

        const rect = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "rect"
        );

        rect.setAttribute("x", x);
        rect.setAttribute("y", y);
        rect.setAttribute("width", "8");
        rect.setAttribute("height", "8");
        rect.setAttribute("rx", "2");

        svg.appendChild(rect);

      });

      return svg;

    }

    /* ========================================
       СОЗДАНИЕ ПУНКТА КОЛЛЕКЦИИ
    ======================================== */

    function createCollectionOption(
      sheet,
      collection
    ) {

      const state = sheetStates.get(sheet);

      const button = createElement(
        "button",
        "upgrade-collection-option"
      );

      button.type = "button";

      button.dataset.collectionValue =
        collection.value;

      const active =
        state.collection === collection.value;

      button.classList.toggle(
        "is-active",
        active
      );

      button.setAttribute(
        "aria-pressed",
        String(active)
      );

      /* ===== ИКОНКА ===== */

      const icon = createElement(
        "span",
        "upgrade-collection-icon"
      );

      if (collection.image) {

        const image = document.createElement("img");

        image.src = collection.image;
        image.alt = "";
        image.loading = "lazy";
        image.draggable = false;

        image.addEventListener("error", () => {

          icon.replaceChildren(
            createGridIcon()
          );

        }, { once: true });

        icon.appendChild(image);

      } else {

        icon.appendChild(createGridIcon());

      }

      /* ===== ИНФОРМАЦИЯ ===== */

      const info = createElement(
        "span",
        "upgrade-collection-info"
      );

      const name = createElement(
        "span",
        "upgrade-collection-name",
        collection.name
      );

      const meta = createElement(
        "span",
        "upgrade-collection-meta"
      );

      meta.appendChild(
        document.createTextNode(
          formatModels(collection.count)
        )
      );

      if (collection.minPrice !== null) {

        meta.append(

          document.createTextNode(
            ` · от ${formatPrice(collection.minPrice)}`
          ),

          createStar()

        );

      }

      info.append(name, meta);

      /* ===== ГАЛОЧКА ===== */

      const check = createElement(
        "span",
        "upgrade-collection-check",
        "✓"
      );

      button.append(icon, info, check);

      return button;

    }

    /* ========================================
       СПИСОК КОЛЛЕКЦИЙ
    ======================================== */

    function renderCollections(sheet) {

      const list = sheet.querySelector(
        ".upgrade-collection-list"
      );

      const search = sheet.querySelector(
        ".upgrade-collection-search-input"
      );

      const empty = sheet.querySelector(
        ".upgrade-collection-empty"
      );

      if (!list) return;

      const collections = getCollections(sheet);

      const query =
        search?.value.trim().toLowerCase() || "";

      const total = collections.reduce(
        (sum, collection) =>
          sum + collection.models.size,
        0
      );

      const options = [

        {
          value: "",
          name: "Все коллекции",
          image: "",
          count: total,
          minPrice: null
        },

        ...collections.map(collection => ({

          value: collection.name,

          name: collection.name,

          image: collection.image,

          count: collection.models.size,

          minPrice: collection.minPrice

        }))

      ];

      const filtered = options.filter(
        collection =>
          collection.name.toLowerCase().includes(query)
      );

      const fragment =
        document.createDocumentFragment();

      filtered.forEach(collection => {

        fragment.appendChild(
          createCollectionOption(
            sheet,
            collection
          )
        );

      });

      list.replaceChildren(fragment);

      if (empty) {

        empty.hidden = filtered.length !== 0;

      }

    }

    /* ========================================
       СИНХРОНИЗАЦИЯ КНОПОК
    ======================================== */

    function syncFilters(sheet) {

      const state = sheetStates.get(sheet);

      const collectionButton = sheet.querySelector(
        ".upgrade-collection-button"
      );

      const collectionLabel = sheet.querySelector(
        ".upgrade-collection-label"
      );

      const sortButton = sheet.querySelector(
        ".upgrade-sort-button"
      );

      const sortLabel = sheet.querySelector(
        ".upgrade-sort-label"
      );

      const priceButton = sheet.querySelector(
        ".upgrade-filter-toggle"
      );

      if (collectionLabel) {

        collectionLabel.textContent =
          state.collection || "Коллекции";

      }

      collectionButton?.classList.toggle(
        "is-active",
        Boolean(state.collection)
      );

      if (sortLabel) {

        sortLabel.textContent =
          sortLabels[state.sort] || "Цена";

      }

      sortButton?.classList.toggle(
        "is-active",
        state.sort !== "default"
      );

      priceButton?.classList.toggle(

        "is-active",

        state.min !== null ||
        state.max !== null

      );

      sheet.querySelectorAll(
        "[data-sort-value]"
      ).forEach(option => {

        const active =
          option.dataset.sortValue === state.sort;

        option.classList.toggle(
          "is-active",
          active
        );

        option.setAttribute(
          "aria-pressed",
          String(active)
        );

      });

      /* ===== СКРЫТЫЕ SELECT ===== */

      const collectionSelect = sheet.querySelector(
        ".upgrade-collection-filter"
      );

      const sortSelect = sheet.querySelector(
        ".upgrade-sort"
      );

      if (collectionSelect) {

        collectionSelect.replaceChildren(

          new Option("Все коллекции", ""),

          ...getCollections(sheet).map(
            collection => new Option(
              collection.name,
              collection.name
            )
          )

        );

        collectionSelect.value =
          state.collection;

      }

      if (sortSelect) {

        sortSelect.value = state.sort;

      }

    }

    /* ========================================
       ПОИСК И ФИЛЬТРАЦИЯ
    ======================================== */

    function filterSheet(sheet) {

      if (!sheet) return;

      const state = sheetStates.get(sheet);

      const grid = sheet.querySelector(
        ".upgrade-items"
      );

      if (!grid || !state) return;

      prepareItems(sheet);

      const search = sheet.querySelector(
        ".upgrade-search-input"
      );

      const query =
        search?.value.trim().toLowerCase() || "";

      const items = getItems(sheet);

      const gifts = items.map(getGiftData);

      let visibleCount = 0;

      /* ===== ФИЛЬТРАЦИЯ ===== */

      gifts.forEach(gift => {

        const matchesSearch =

          gift.name.toLowerCase().includes(query) ||

          gift.collection.toLowerCase().includes(query);

        const matchesCollection =

          !state.collection ||

          gift.collection === state.collection;

        const matchesMin =

          state.min === null ||

          (
            gift.price !== null &&
            gift.price >= state.min
          );

        const matchesMax =

          state.max === null ||

          (
            gift.price !== null &&
            gift.price <= state.max
          );

        const visible =

          matchesSearch &&
          matchesCollection &&
          matchesMin &&
          matchesMax;

        gift.element.hidden = !visible;

        if (visible) visibleCount++;

      });

      /* ===== СОРТИРОВКА ===== */

      gifts.sort((a, b) => {

        if (state.sort === "rarity") {

          return rarityOrder[b.rarity] -
            rarityOrder[a.rarity];

        }

        if (
          state.sort === "asc" ||
          state.sort === "desc"
        ) {

          if (a.price === null && b.price === null) {
            return 0;
          }

          if (a.price === null) return 1;
          if (b.price === null) return -1;

          return state.sort === "asc"
            ? a.price - b.price
            : b.price - a.price;

        }

        return Number(
          a.element.dataset.originalOrder
        ) - Number(
          b.element.dataset.originalOrder
        );

      });

      const fragment =
        document.createDocumentFragment();

      gifts.forEach(gift => {

        fragment.appendChild(gift.element);

      });

      grid.appendChild(fragment);

      /* ===== ПУСТЫЕ СОСТОЯНИЯ ===== */

      const inventoryEmpty = sheet.querySelector(
        ".upgrade-inventory-empty"
      );

      const catalogEmpty = sheet.querySelector(
        ".upgrade-catalog-empty"
      );

      if (inventoryEmpty) {

        inventoryEmpty.hidden =
          items.length > 0;

      }

      if (catalogEmpty) {

        catalogEmpty.hidden =

          visibleCount > 0 ||

          (
            Boolean(inventoryEmpty) &&
            items.length === 0
          );

      }

      syncFilters(sheet);

    }

    /* ========================================
       ЗАКРЫТИЕ ВЫПАДАЮЩИХ МЕНЮ
    ======================================== */

    function closeMenus(sheet) {

      const state = sheetStates.get(sheet);

      if (!state) return;

      sheet.querySelectorAll(
        "[data-upgrade-dropdown]"
      ).forEach(menu => {

        if (menu.contains(document.activeElement)) {

          document.activeElement.blur();

        }

        menu.hidden = true;

      });

      sheet.querySelectorAll(
        "[data-upgrade-menu]"
      ).forEach(button => {

        button.setAttribute(
          "aria-expanded",
          "false"
        );

      });

      state.menu = null;

    }

    /* ========================================
       ПОЗИЦИОНИРОВАНИЕ МЕНЮ
    ======================================== */

    function positionMenu(sheet, menu, button) {

      const sheetRect =
        sheet.getBoundingClientRect();

      const buttonRect =
        button.getBoundingClientRect();

      const row = sheet.querySelector(
        ".upgrade-filter-row"
      );

      const rowRect =
        row.getBoundingClientRect();

      const footer = sheet.querySelector(
        ".upgrade-sheet-footer"
      );

      const footerTop = footer
        ? footer.getBoundingClientRect().top
        : sheetRect.bottom - 12;

      const padding = parseFloat(
        getComputedStyle(sheet).paddingLeft
      ) || 14;

      const top =
        rowRect.bottom - sheetRect.top + 7;

      const maxHeight = Math.max(

        60,

        Math.min(
          340,
          footerTop - rowRect.bottom - 15
        )

      );

      menu.style.setProperty(
        "--dropdown-top",
        `${top}px`
      );

      menu.style.setProperty(
        "--dropdown-height",
        `${maxHeight}px`
      );

      menu.style.maxHeight =
        `${maxHeight}px`;

      if (menu.dataset.upgradeDropdown === "sort") {

        const menuWidth =
          menu.getBoundingClientRect().width;

        const desiredLeft =
          buttonRect.left - sheetRect.left;

        const left = Math.max(

          padding,

          Math.min(

            desiredLeft,

            sheetRect.width -
            menuWidth -
            padding

          )

        );

        menu.style.setProperty(
          "--dropdown-left",
          `${left}px`
        );

        menu.style.overflowY = "auto";

      }

    }

    /* ========================================
       ОТКРЫТИЕ МЕНЮ
    ======================================== */

    function openMenu(sheet, type) {

      const state = sheetStates.get(sheet);

      const wasOpen = state.menu === type;

      closeMenus(sheet);

      if (wasOpen) return;

      const menu = sheet.querySelector(
        `[data-upgrade-dropdown="${type}"]`
      );

      const button = sheet.querySelector(
        `[data-upgrade-menu="${type}"]`
      );

      if (!menu || !button) return;

      /* ===== КОЛЛЕКЦИИ ===== */

      if (type === "collections") {

        const search = sheet.querySelector(
          ".upgrade-collection-search-input"
        );

        if (search) search.value = "";

        renderCollections(sheet);

      }

      /* ===== СТОИМОСТЬ ===== */

      if (type === "price") {

        const min = sheet.querySelector(
          ".upgrade-price-min"
        );

        const max = sheet.querySelector(
          ".upgrade-price-max"
        );

        const error = sheet.querySelector(
          ".upgrade-price-error"
        );

        if (min) {

          min.value = state.min ?? "";

        }

        if (max) {

          max.value = state.max ?? "";

        }

        if (error) error.hidden = true;

      }

      menu.hidden = false;

      state.menu = type;

      button.setAttribute(
        "aria-expanded",
        "true"
      );

      positionMenu(
        sheet,
        menu,
        button
      );

    }

    /* ========================================
       ПРИМЕНЕНИЕ СТОИМОСТИ
    ======================================== */

    function applyPrice(sheet) {

      const state = sheetStates.get(sheet);

      const minInput = sheet.querySelector(
        ".upgrade-price-min"
      );

      const maxInput = sheet.querySelector(
        ".upgrade-price-max"
      );

      const error = sheet.querySelector(
        ".upgrade-price-error"
      );

      const min = readPrice(minInput?.value);
      const max = readPrice(maxInput?.value);

      const invalid =

        Boolean(minInput?.validity.badInput) ||

        Boolean(maxInput?.validity.badInput) ||

        (
          minInput?.value !== "" &&
          min === null
        ) ||

        (
          maxInput?.value !== "" &&
          max === null
        ) ||

        (
          min !== null &&
          max !== null &&
          min > max
        );

      if (invalid) {

        if (error) {

          error.hidden = false;

        }

        return;

      }

      if (error) error.hidden = true;

      state.min = min;
      state.max = max;

      closeMenus(sheet);

      filterSheet(sheet);

    }

    /* ========================================
       СБРОС СТОИМОСТИ
    ======================================== */

    function resetPrice(sheet) {

      const state = sheetStates.get(sheet);

      const min = sheet.querySelector(
        ".upgrade-price-min"
      );

      const max = sheet.querySelector(
        ".upgrade-price-max"
      );

      const error = sheet.querySelector(
        ".upgrade-price-error"
      );

      if (min) min.value = "";
      if (max) max.value = "";

      if (error) error.hidden = true;

      state.min = null;
      state.max = null;

      filterSheet(sheet);

    }

    /* ========================================
       ОБРАБОТЧИКИ ФИЛЬТРОВ
    ======================================== */

    sheets.forEach(sheet => {

      const state = sheetStates.get(sheet);

      /* ===== ПОИСК ПОДАРКОВ ===== */

      on(

        sheet.querySelector(".upgrade-search-input"),

        "input",

        () => filterSheet(sheet)

      );

      /* ===== ПОИСК КОЛЛЕКЦИЙ ===== */

      on(

        sheet.querySelector(
          ".upgrade-collection-search-input"
        ),

        "input",

        () => renderCollections(sheet)

      );

      /* ===== НАЖАТИЯ ===== */

      on(sheet, "click", event => {

        const target = event.target;

        /* Открытие меню */

        const menuButton = target.closest(
          "[data-upgrade-menu]"
        );

        if (menuButton) {

          openMenu(
            sheet,
            menuButton.dataset.upgradeMenu
          );

          return;

        }

        /* Сортировка */

        const sortOption = target.closest(
          "[data-sort-value]"
        );

        if (sortOption) {

          const value =
            sortOption.dataset.sortValue;

          if (
            Object.prototype.hasOwnProperty.call(
              sortLabels,
              value
            )
          ) {

            state.sort = value;

          }

          closeMenus(sheet);

          filterSheet(sheet);

          return;

        }

        /* Выбор коллекции */

        const collectionOption = target.closest(
          "[data-collection-value]"
        );

        if (collectionOption) {

          state.collection =
            collectionOption.dataset.collectionValue;

          closeMenus(sheet);

          filterSheet(sheet);

          return;

        }

        /* Применить стоимость */

        if (target.closest(".upgrade-price-apply")) {

          applyPrice(sheet);

          return;

        }

        /* Сбросить стоимость */

        if (target.closest(".upgrade-price-reset")) {

          resetPrice(sheet);

          return;

        }

        /* Закрытие при нажатии вне меню */

        if (
          state.menu &&
          !target.closest("[data-upgrade-dropdown]")
        ) {

          closeMenus(sheet);

        }

      });

      /* ===== ОШИБКИ ПРИ ВВОДЕ ===== */

      sheet.querySelectorAll(

        ".upgrade-price-min, .upgrade-price-max"

      ).forEach(input => {

        on(input, "input", () => {

          const error = sheet.querySelector(
            ".upgrade-price-error"
          );

          if (error) error.hidden = true;

        });

        on(input, "keydown", event => {

          if (event.key === "Enter") {

            event.preventDefault();

            applyPrice(sheet);

          }

        });

      });

      /* ===== ESC ===== */

      on(sheet, "cancel", event => {

        if (state.menu) {

          event.preventDefault();

          closeMenus(sheet);

        }

      });

    });

    /* ========================================
       ОТКРЫТИЕ ОСНОВНОГО ОКНА
    ======================================== */

    function openSheet(type) {

      const sheet = page.querySelector(
        `[data-upgrade-sheet="${type}"]`
      );

      if (!sheet || sheet.open) return;

      if (activeSheet?.open) {

        closeSheet(activeSheet);

      }

      closeMenus(sheet);

      if (type === "gifts") {

        pendingGift = selectedGift;

        updateSelection();

      }

      filterSheet(sheet);

      activeSheet = sheet;

      sheet.showModal();

      sheet.querySelector(
        ".upgrade-sheet-close"
      )?.focus({

        preventScroll: true

      });

    }

    /* ========================================
       ЗАКРЫТИЕ ОСНОВНОГО ОКНА
    ======================================== */

    function closeSheet(sheet = activeSheet) {

      if (!sheet?.open) return;

      closeMenus(sheet);

      if (sheet.contains(document.activeElement)) {

        document.activeElement.blur();

      }

      sheet.close();

      if (activeSheet === sheet) {

        activeSheet = null;

      }

      requestAnimationFrame(fitUpgrade);

    }

    /* ========================================
       ОСНОВНЫЕ КАРТОЧКИ
    ======================================== */

    page.querySelectorAll(
      "[data-upgrade-select]"
    ).forEach(card => {

      on(card, "click", () => {

        openSheet(
          card.dataset.upgradeSelect
        );

      });

    });

    /* ========================================
       УПРАВЛЕНИЕ ОКНАМИ
    ======================================== */

    sheets.forEach(sheet => {

      sheet.querySelectorAll(
        "[data-upgrade-close]"
      ).forEach(button => {

        on(button, "click", () => {

          closeSheet(sheet);

        });

      });

      /* ===== НАЖАТИЕ ПО ФОНУ ===== */

      on(sheet, "click", event => {

        if (event.target !== sheet) return;

        const rect =
          sheet.getBoundingClientRect();

        const outside =

          event.clientX < rect.left ||

          event.clientX > rect.right ||

          event.clientY < rect.top ||

          event.clientY > rect.bottom;

        if (outside) {

          closeSheet(sheet);

        }

      });

      /* ===== ЗАКРЫТИЕ ===== */

      on(sheet, "close", () => {

        closeMenus(sheet);

        if (activeSheet === sheet) {

          activeSheet = null;

        }

        requestAnimationFrame(fitUpgrade);

      });

    });

    /* ========================================
       ВЫБОР ПОДАРКА
    ======================================== */

    function updateSelection() {

      if (!giftsSheet) return;

      getItems(giftsSheet).forEach(item => {

        const active =
          pendingGift?.element === item;

        item.classList.toggle(
          "is-selected",
          active
        );

        item.setAttribute(
          "aria-pressed",
          String(active)
        );

      });

      if (selectedName) {

        selectedName.textContent =
          pendingGift?.name || "Не выбран";

      }

      if (confirmButton) {

        confirmButton.disabled = !pendingGift;

      }

    }

    on(giftsSheet, "click", event => {

      const item = event.target.closest(
        ".upgrade-item"
      );

      if (!item || !giftsSheet.contains(item)) return;

      pendingGift = getGiftData(item);

      updateSelection();

    });

    /* ========================================
       ОТОБРАЖЕНИЕ ВЫБРАННОГО ПОДАРКА
    ======================================== */

    function renderSelectedGift(target, gift) {

      if (!target || !gift) return;

      const imageContainer = target.querySelector(
        ".upgrade-add"
      );

      const description = target.querySelector(
        ".upgrade-card-description"
      );

      if (!imageContainer || !description) return;

      /* ===== ИЗОБРАЖЕНИЕ ===== */

      const image = document.createElement("img");

      image.src = gift.image;
      image.alt = gift.name;
      image.draggable = false;

      imageContainer.replaceChildren(image);

      /* ===== НАЗВАНИЕ ===== */

      const name = createElement(
        "span",
        "upgrade-gift-name"
      );

      const collection = createElement(
        "small",
        "",
        gift.collection
      );

      const model = createElement(
        "span",
        "",
        gift.name
      );

      if (gift.collection) {

        name.appendChild(collection);

      }

      name.appendChild(model);

      /* ===== ЦЕНА ===== */

      const price = createElement(
        "span",
        "upgrade-gift-price"
      );

      const priceValue = createElement(
        "span",
        "",
        formatPrice(gift.price)
      );

      price.append(
        priceValue,
        createStar()
      );

      description.replaceChildren(
        name,
        price
      );

      /* ===== РЕДКОСТЬ ===== */

      target.dataset.rarity =
        gift.rarity;

      target.style.setProperty(

        "--rarity-color",

        gift.rarityColor

      );

      target.classList.add("is-selected");

    }

    /* ========================================
       ПОДТВЕРЖДЕНИЕ ВЫБОРА
    ======================================== */

    on(confirmButton, "click", () => {

      if (!pendingGift) return;

      selectedGift = pendingGift;

      const target = page.querySelector(
        '[data-upgrade-select="gifts"]'
      );

      renderSelectedGift(
        target,
        selectedGift
      );

      if (status) {

        status.hidden = true;

      }

      closeSheet(giftsSheet);

    });

    /* ========================================
       ПРЕДВАРИТЕЛЬНАЯ СУММА
    ======================================== */

    on(balanceInput, "change", () => {

      if (balanceInput.value === "") return;

      const value = Number(
        balanceInput.value
      );

      balanceInput.value =

        Number.isFinite(value) && value >= 0

          ? String(Math.floor(value))

          : "0";

    });

    /* ========================================
       ПЕРЕКЛЮЧАТЕЛИ
    ======================================== */

    const multipliers = page.querySelectorAll(
      ".upgrade-multiplier"
    );

    multipliers.forEach(button => {

      on(button, "click", () => {

        multipliers.forEach(item => {

          const active = item === button;

          item.classList.toggle(
            "is-active",
            active
          );

          item.setAttribute(
            "aria-pressed",
            String(active)
          );

        });

        page.dataset.multiplier =
          button.dataset.multiplier;

      });

    });

    /* ===== DARK MODE ===== */

    const darkMode = page.querySelector(
      ".upgrade-dark-mode"
    );

    on(darkMode, "click", () => {

      const active = darkMode.classList.toggle(
        "is-active"
      );

      darkMode.setAttribute(
        "aria-pressed",
        String(active)
      );

      page.dataset.darkMode =
        String(active);

    });

    /* ===== ПОЛЗУНОК ===== */

    function updateRange() {

      if (!range) return;

      const min = Number(range.min) || 0;
      const max = Number(range.max) || 100;
      const value = Number(range.value);

      const progress = max > min

        ? (value - min) / (max - min) * 100

        : 0;

      range.style.setProperty(

        "--range-progress",

        `${progress}%`

      );

      page.dataset.range =
        String(value);

    }

    on(range, "input", updateRange);

    /* ========================================
       ОСНОВНАЯ КНОПКА
    ======================================== */

    on(submit, "click", () => {

      if (!selectedGift) {

        openSheet("gifts");

        return;

      }

      openSheet("inventory");

    });

    /* ========================================
       АДАПТАЦИЯ ВЫСОТЫ
    ======================================== */

    function fitUpgrade() {

      if (!page.isConnected) return;

      if (!page.getClientRects().length) return;

      if (activeSheet?.open) {

        const state = sheetStates.get(
          activeSheet
        );

        if (state?.menu) {

          const menu = activeSheet.querySelector(
            `[data-upgrade-dropdown="${state.menu}"]`
          );

          const button = activeSheet.querySelector(
            `[data-upgrade-menu="${state.menu}"]`
          );

          if (menu && button) {

            positionMenu(
              activeSheet,
              menu,
              button
            );

          }

        }

        return;

      }

      const nav = document.querySelector(
        ".bottom-nav"
      );

      const wheel = page.querySelector(
        ".upgrade-wheel"
      );

      if (!wheel) return;

      const pageRect =
        page.getBoundingClientRect();

      const bottom = nav

        ? nav.getBoundingClientRect().top

        : window.innerHeight - 90;

      const available = Math.max(

        0,

        bottom - pageRect.top - 10

      );

      const wheelHeight =
        wheel.getBoundingClientRect().height;

      const otherHeight =
        pageRect.height - wheelHeight;

      const size = Math.max(

        90,

        Math.min(

          190,

          available - otherHeight

        )

      );

      const value =
        `${Math.floor(size)}px`;

      if (
        page.style.getPropertyValue(
          "--upgrade-wheel-size"
        ) !== value
      ) {

        page.style.setProperty(

          "--upgrade-wheel-size",

          value

        );

      }

    }

    /* ========================================
       ОБНОВЛЕНИЕ КАТАЛОГА
    ======================================== */

    function refreshCatalog() {

      sheets.forEach(sheet => {

        const state = sheetStates.get(sheet);

        const collections = getCollections(sheet);

        if (

          state.collection &&

          !collections.some(
            collection =>
              collection.name === state.collection
          )

        ) {

          state.collection = "";

        }

        filterSheet(sheet);

        if (state.menu === "collections") {

          renderCollections(sheet);

        }

      });

      if (
        selectedGift &&
        !selectedGift.element.isConnected
      ) {

        selectedGift = null;
        pendingGift = null;

        const target = page.querySelector(
          '[data-upgrade-select="gifts"]'
        );

        if (target) {

          target.classList.remove("is-selected");

          delete target.dataset.rarity;

          target.style.removeProperty(
            "--rarity-color"
          );

          const add = target.querySelector(
            ".upgrade-add"
          );

          const description = target.querySelector(
            ".upgrade-card-description"
          );

          if (add) add.textContent = "+";

          if (description) {

            description.textContent =
              "Выберите подарок";

          }

        }

      }

      if (
        pendingGift &&
        !pendingGift.element.isConnected
      ) {

        pendingGift = selectedGift;

      }

      updateSelection();

    }

    on(
      page,
      "upgrade:catalog-updated",
      refreshCatalog
    );

    /* ========================================
       НАБЛЮДЕНИЕ ЗА РАЗМЕРАМИ
    ======================================== */

    on(window, "resize", fitUpgrade);

    on(
      window.visualViewport,
      "resize",
      fitUpgrade
    );

    let layoutObserver = null;

    if ("ResizeObserver" in window) {

      layoutObserver =
        new ResizeObserver(fitUpgrade);

      layoutObserver.observe(page);

    }

    /* ========================================
       ОЧИСТКА ПРИ СМЕНЕ СТРАНИЦЫ
    ======================================== */

    currentCleanup = () => {

      controller.abort();

      layoutObserver?.disconnect();

      if (activeSheet?.open) {

        activeSheet.close();

      }

    };

    /* ========================================
       ПЕРВЫЙ ЗАПУСК
    ======================================== */

    sheets.forEach(sheet => {

      filterSheet(sheet);

      closeMenus(sheet);

    });

    updateRange();

    updateSelection();

    requestAnimationFrame(fitUpgrade);

    document.fonts?.ready.then(() => {

      if (!signal.aborted) {

        fitUpgrade();

      }

    });

  }

  /* ========================================
     ПУБЛИЧНАЯ ФУНКЦИЯ
  ======================================== */

  window.initUpgrade = function () {

    initUpgrade(document);

  };

  /* ========================================
     ДИНАМИЧЕСКАЯ ЗАГРУЗКА СТРАНИЦЫ
  ======================================== */

  function startUpgrade() {

    window.initUpgrade();

    const observer = new MutationObserver(() => {

      window.initUpgrade();

    });

    observer.observe(document.body, {

      childList: true,

      subtree: true

    });

  }

  /* ========================================
     ЗАПУСК
  ======================================== */

  if (document.readyState === "loading") {

    document.addEventListener(

      "DOMContentLoaded",

      startUpgrade,

      { once: true }

    );

  } else {

    startUpgrade();

  }

})();