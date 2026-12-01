/* ========================================
   SHADROP — UPGRADE 1.0.22
======================================== */

(function () {

  function initUpgrade(root) {

    const page = root.matches?.(".upgrade-page")
      ? root
      : root.querySelector(".upgrade-page");

    if (!page) return;

    if (page.dataset.initialized === "true") return;

    page.dataset.initialized = "true";

    /* ========================================
       ЭЛЕМЕНТЫ
    ======================================== */

    const selectionCards = page.querySelectorAll(
      "[data-upgrade-select]"
    );

    const sheets = page.querySelectorAll(
      "[data-upgrade-sheet]"
    );

    const multipliers = page.querySelectorAll(
      ".upgrade-multiplier"
    );

    const darkMode = page.querySelector(
      ".upgrade-dark-mode"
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

    const inventorySheet = page.querySelector(
      '[data-upgrade-sheet="inventory"]'
    );

    const giftsSheet = page.querySelector(
      '[data-upgrade-sheet="gifts"]'
    );

    const balanceInput = inventorySheet?.querySelector(
      ".upgrade-balance-input"
    );

    const confirmButton = giftsSheet?.querySelector(
      "[data-upgrade-confirm]"
    );

    const selectedName = giftsSheet?.querySelector(
      "[data-upgrade-selected-name]"
    );

    /* ========================================
       СОСТОЯНИЕ
    ======================================== */

    let activeMultiplier = 2;
    let darkModeEnabled = false;

    let selectedGift = null;
    let pendingGift = null;
    let activeSheet = null;

    /* ========================================
       ЦВЕТА РЕДКОСТЕЙ
    ======================================== */

    const rarityColors = {

      common: "#9299A8",
      rare: "#429BFF",
      epic: "#A855F7",
      legendary: "#FFCD00",
      mythic: "#FF5268",
      unknown: "#9299A8"

    };

    /* ========================================
       ДАННЫЕ ПОДАРКА
    ======================================== */

    function getGiftData(item) {

      const image = item.querySelector(
        ".upgrade-item-image"
      );

      const name =
        item.dataset.name ||
        item.querySelector(".upgrade-item-name")
          ?.textContent.trim();

      const collection =
        item.dataset.collection || "";

      const rawPrice =
        item.dataset.price?.trim() || "";

      const numericPrice = Number(rawPrice);

      const price =
        rawPrice !== "" &&
        Number.isFinite(numericPrice) &&
        numericPrice >= 0
          ? numericPrice
          : null;

      const rawRarity =
        item.dataset.rarity?.trim().toLowerCase();

      const rarity =
        Object.prototype.hasOwnProperty.call(
          rarityColors,
          rawRarity
        )
          ? rawRarity
          : "unknown";

      return {

        element: item,

        name: name || "Подарок",

        collection,

        image: image?.getAttribute("src") || "",

        price,

        rarity,

        rarityColor: rarityColors[rarity]

      };

    }

    /* ========================================
       ФОРМАТИРОВАНИЕ ЦЕНЫ
    ======================================== */

    function formatPrice(price) {

      if (price === null) return "—";

      return new Intl.NumberFormat("ru-RU")
        .format(price);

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

      const priceElement = item.querySelector(
        ".upgrade-item-price b"
      );

      if (priceElement) {

        priceElement.textContent =
          formatPrice(gift.price);

      }

    }

    page.querySelectorAll(".upgrade-item")
      .forEach(styleGift);

    /* ========================================
       ПОИСК И ФИЛЬТРАЦИЯ
    ======================================== */

    function filterSheet(sheet) {

      if (!sheet) return;

      const grid = sheet.querySelector(
        ".upgrade-items"
      );

      if (!grid) return;

      const items = Array.from(
        grid.querySelectorAll(".upgrade-item")
      );

      const search = sheet.querySelector(
        ".upgrade-search-input"
      );

      const collectionFilter = sheet.querySelector(
        ".upgrade-collection-filter"
      );

      const sort = sheet.querySelector(
        ".upgrade-sort"
      );

      const priceMin = sheet.querySelector(
        ".upgrade-price-min"
      );

      const priceMax = sheet.querySelector(
        ".upgrade-price-max"
      );

      const empty = sheet.querySelector(
        ".upgrade-catalog-empty"
      );

      const inventoryEmpty = sheet.querySelector(
        ".upgrade-inventory-empty"
      );

      /* ===== КОЛЛЕКЦИИ ===== */

      if (collectionFilter) {

        const previousValue =
          collectionFilter.value;

        const collections = [
          ...new Set(
            items
              .map(item => item.dataset.collection)
              .filter(Boolean)
          )
        ];

        collectionFilter.replaceChildren(

          new Option("Коллекции", ""),

          ...collections.map(
            name => new Option(name, name)
          )

        );

        collectionFilter.value =
          collections.includes(previousValue)
            ? previousValue
            : "";

      }

      /* ===== ПАРАМЕТРЫ ===== */

      const query =
        search?.value.trim().toLowerCase() || "";

      const collection =
        collectionFilter?.value || "";

      const order =
        sort?.value || "default";

      const minValue =
        priceMin?.value.trim() || "";

      const maxValue =
        priceMax?.value.trim() || "";

      const min = minValue !== ""
        ? Number(minValue)
        : null;

      const max = maxValue !== ""
        ? Number(maxValue)
        : null;

      let visibleCount = 0;

      /* ===== ФИЛЬТРАЦИЯ ===== */

      items.forEach((item, index) => {

        if (item.dataset.originalOrder === undefined) {

          item.dataset.originalOrder =
            String(index);

        }

        const gift = getGiftData(item);

        const matchesSearch =

          gift.name.toLowerCase().includes(query) ||

          gift.collection.toLowerCase().includes(query);

        const matchesCollection =

          !collection ||

          gift.collection === collection;

        const matchesMin =

          min === null ||

          (gift.price !== null && gift.price >= min);

        const matchesMax =

          max === null ||

          (gift.price !== null && gift.price <= max);

        const visible =

          matchesSearch &&

          matchesCollection &&

          matchesMin &&

          matchesMax;

        item.hidden = !visible;

        if (visible) visibleCount++;

      });

      /* ===== СОРТИРОВКА ===== */

      items.sort((a, b) => {

        if (order === "default") {

          return Number(a.dataset.originalOrder) -
            Number(b.dataset.originalOrder);

        }

        const priceA = getGiftData(a).price;
        const priceB = getGiftData(b).price;

        if (priceA === null && priceB === null) return 0;

        if (priceA === null) return 1;

        if (priceB === null) return -1;

        return order === "asc"
          ? priceA - priceB
          : priceB - priceA;

      });

      items.forEach(item => grid.appendChild(item));

      /* ===== ПУСТОЙ ИНВЕНТАРЬ ===== */

      if (inventoryEmpty) {

        inventoryEmpty.hidden =
          items.length > 0;

      }

      /* ===== НИЧЕГО НЕ НАЙДЕНО ===== */

      if (empty) {

        empty.hidden =

          visibleCount > 0 ||

          (!!inventoryEmpty && items.length === 0);

      }

    }

    /* ========================================
       ДОПОЛНИТЕЛЬНЫЕ ФИЛЬТРЫ
    ======================================== */

    sheets.forEach((sheet) => {

      const toggle = sheet.querySelector(
        ".upgrade-filter-toggle"
      );

      const panel = sheet.querySelector(
        ".upgrade-price-filters"
      );

      const min = sheet.querySelector(
        ".upgrade-price-min"
      );

      const max = sheet.querySelector(
        ".upgrade-price-max"
      );

      const reset = sheet.querySelector(
        ".upgrade-price-reset"
      );

      if (!toggle || !panel || !min || !max) return;

      /* ===== АКТИВНЫЙ ФИЛЬТР ===== */

      function syncPriceFilter() {

        const active =
          min.value !== "" ||
          max.value !== "";

        toggle.classList.toggle(
          "is-active",
          active
        );

      }

      /* ===== ОТКРЫТИЕ И ЗАКРЫТИЕ ===== */

      toggle.addEventListener("click", () => {

        panel.hidden = !panel.hidden;

        toggle.setAttribute(
          "aria-expanded",
          String(!panel.hidden)
        );

      });

      /* ===== ИЗМЕНЕНИЕ ЦЕНЫ ===== */

      min.addEventListener(
        "input",
        syncPriceFilter
      );

      max.addEventListener(
        "input",
        syncPriceFilter
      );

      /* ===== СБРОС ===== */

      reset?.addEventListener("click", () => {

        min.value = "";
        max.value = "";

        syncPriceFilter();

        filterSheet(sheet);

      });

      /* ===== ЗАКРЫТИЕ ОКНА ===== */

      sheet.addEventListener("close", () => {

        panel.hidden = true;

        toggle.setAttribute(
          "aria-expanded",
          "false"
        );

      });

      syncPriceFilter();

    });

    /* ========================================
       ОБРАБОТЧИКИ ФИЛЬТРОВ
    ======================================== */

    sheets.forEach((sheet) => {

      sheet.querySelectorAll(

        ".upgrade-search-input, " +
        ".upgrade-collection-filter, " +
        ".upgrade-sort, " +
        ".upgrade-price-min, " +
        ".upgrade-price-max"

      ).forEach((input) => {

        const eventName =
          input.tagName === "SELECT"
            ? "change"
            : "input";

        input.addEventListener(eventName, () => {

          filterSheet(sheet);

        });

      });

    });

    /* ========================================
       ОТКРЫТИЕ ОКНА
    ======================================== */

    function openSheet(type) {

      const sheet = page.querySelector(
        `[data-upgrade-sheet="${type}"]`
      );

      if (!sheet || sheet.open) return;

      if (activeSheet?.open) {

        activeSheet.close();

      }

      if (type === "gifts") {

        pendingGift = selectedGift;

        updateSelection();

      }

      filterSheet(sheet);

      activeSheet = sheet;

      sheet.showModal();

      /* Не открываем клавиатуру автоматически */

      const closeButton = sheet.querySelector(
        ".upgrade-sheet-close"
      );

      closeButton?.focus({

        preventScroll: true

      });

    }

    /* ========================================
       ЗАКРЫТИЕ ОКНА
    ======================================== */

    function closeSheet(sheet = activeSheet) {

      if (!sheet?.open) return;

      const focused = document.activeElement;

      if (sheet.contains(focused)) {

        focused.blur();

      }

      sheet.close();

      if (activeSheet === sheet) {

        activeSheet = null;

      }

    }

    /* ===== ОСНОВНЫЕ КАРТОЧКИ ===== */

    selectionCards.forEach((card) => {

      card.addEventListener("click", () => {

        openSheet(card.dataset.upgradeSelect);

      });

    });

    /* ========================================
       УПРАВЛЕНИЕ ОКНАМИ
    ======================================== */

    sheets.forEach((sheet) => {

      sheet.querySelectorAll(
        "[data-upgrade-close]"
      ).forEach((button) => {

        button.addEventListener("click", () => {

          closeSheet(sheet);

        });

      });

      /* ===== ЗАКРЫТИЕ ПО ФОНУ ===== */

      sheet.addEventListener("click", (event) => {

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

      /* ===== СОБЫТИЕ ЗАКРЫТИЯ ===== */

      sheet.addEventListener("close", () => {

        if (activeSheet === sheet) {

          activeSheet = null;

        }

        requestAnimationFrame(fitUpgrade);

      });

    });

    /* ========================================
       ПРЕДВАРИТЕЛЬНАЯ СУММА
    ======================================== */

    balanceInput?.addEventListener("change", () => {

      if (balanceInput.value === "") return;

      const value = Number(balanceInput.value);

      balanceInput.value =

        Number.isFinite(value) && value >= 0

          ? String(Math.floor(value))

          : "0";

    });

    /* ========================================
       ВЫБОР ПОДАРКА
    ======================================== */

    function updateSelection() {

      giftsSheet?.querySelectorAll(
        ".upgrade-item"
      ).forEach((item) => {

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

      /* ===== НАЗВАНИЕ ===== */

      if (selectedName) {

        selectedName.textContent =
          pendingGift?.name || "Не выбран";

      }

      /* ===== КНОПКА ГОТОВО ===== */

      if (confirmButton) {

        confirmButton.disabled = !pendingGift;

      }

    }

    /* ===== НАЖАТИЕ НА ПОДАРОК ===== */

    giftsSheet?.addEventListener("click", (event) => {

      const item = event.target.closest(
        ".upgrade-item"
      );

      if (!item || !giftsSheet.contains(item)) return;

      pendingGift = getGiftData(item);

      updateSelection();

    });

    /* ========================================
       ОСНОВНАЯ КАРТОЧКА
    ======================================== */

    function renderSelectedGift(target, gift) {

      if (!target || !gift) return;

      const targetImage = target.querySelector(
        ".upgrade-add"
      );

      const description = target.querySelector(
        ".upgrade-card-description"
      );

      if (!targetImage || !description) return;

      /* ===== ИЗОБРАЖЕНИЕ ===== */

      const img = document.createElement("img");

      img.src = gift.image;
      img.alt = gift.name;
      img.draggable = false;

      targetImage.replaceChildren(img);

      /* ===== НАЗВАНИЕ ===== */

      const giftName = document.createElement("span");

      giftName.className = "upgrade-gift-name";

      giftName.title =
        `${gift.collection} — ${gift.name}`;

      /* ===== КАТЕГОРИЯ ===== */

      const collectionName =
        document.createElement("small");

      collectionName.textContent =
        gift.collection;

      /* ===== МОДЕЛЬ ===== */

      const modelName =
        document.createElement("span");

      modelName.textContent = gift.name;

      if (gift.collection) {

        giftName.appendChild(collectionName);

      }

      giftName.appendChild(modelName);

      /* ===== ЦЕНА ===== */

      const giftPrice =
        document.createElement("span");

      giftPrice.className = "upgrade-gift-price";

      const priceValue =
        document.createElement("span");

      priceValue.textContent =
        formatPrice(gift.price);

      /* ===== ИКОНКА ЗВЕЗДЫ ===== */

      const star =
        document.createElement("img");

      star.src = "assets/icons/telegram-star.png";
      star.alt = "⭐";
      star.draggable = false;

      giftPrice.append(
        priceValue,
        star
      );

      description.replaceChildren(
        giftName,
        giftPrice
      );

      /* ===== РЕДКОСТЬ И БЛИК ===== */

      target.dataset.rarity = gift.rarity;

      target.style.setProperty(
        "--rarity-color",
        gift.rarityColor
      );

      target.classList.add("is-selected");

    }

    /* ========================================
       КНОПКА ГОТОВО
    ======================================== */

    confirmButton?.addEventListener("click", () => {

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

      closeSheet();

    });

    /* ========================================
       X2 / X4 / X8
    ======================================== */

    multipliers.forEach((button) => {

      button.addEventListener("click", () => {

        activeMultiplier = Number(
          button.dataset.multiplier
        );

        multipliers.forEach((item) => {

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
          String(activeMultiplier);

      });

    });

    /* ========================================
       DARK MODE
    ======================================== */

    darkMode?.addEventListener("click", () => {

      darkModeEnabled = !darkModeEnabled;

      darkMode.classList.toggle(
        "is-active",
        darkModeEnabled
      );

      darkMode.setAttribute(
        "aria-pressed",
        String(darkModeEnabled)
      );

      page.dataset.darkMode =
        String(darkModeEnabled);

    });

    /* ========================================
       ПОЛЗУНОК
    ======================================== */

    function updateRange() {

      if (!range) return;

      const value = Number(range.value);

      range.style.setProperty(
        "--range-progress",
        `${value}%`
      );

      page.dataset.range = String(value);

    }

    range?.addEventListener(
      "input",
      updateRange
    );

    /* ========================================
       КНОПКА УЛУЧШИТЬ
    ======================================== */

    submit?.addEventListener("click", () => {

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

      if (activeSheet?.open) return;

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

      const currentWheelHeight =
        wheel.getBoundingClientRect().height;

      const otherContentHeight =
        pageRect.height - currentWheelHeight;

      const wheelSize = Math.max(
        90,
        Math.min(
          190,
          available - otherContentHeight
        )
      );

      const value =
        `${Math.floor(wheelSize)}px`;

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

    /* ===== ИЗМЕНЕНИЕ РАЗМЕРА ЭКРАНА ===== */

    window.addEventListener(
      "resize",
      fitUpgrade
    );

    window.visualViewport?.addEventListener(
      "resize",
      fitUpgrade
    );

    /* ===== НАБЛЮДЕНИЕ ЗА РАЗМЕРАМИ ===== */

    if ("ResizeObserver" in window) {

      const layoutObserver =
        new ResizeObserver(fitUpgrade);

      layoutObserver.observe(page);

    }

    /* ========================================
       ИНИЦИАЛИЗАЦИЯ
    ======================================== */

    updateRange();

    updateSelection();

    filterSheet(giftsSheet);

    filterSheet(inventorySheet);

    requestAnimationFrame(fitUpgrade);

    document.fonts?.ready.then(() => {

      fitUpgrade();

    });

  }

  /* ========================================
     ПУБЛИЧНАЯ ФУНКЦИЯ
  ======================================== */

  window.initUpgrade = function () {

    initUpgrade(document);

  };

  /* ========================================
     ДИНАМИЧЕСКАЯ ЗАГРУЗКА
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
      startUpgrade
    );

  } else {

    startUpgrade();

  }

})();