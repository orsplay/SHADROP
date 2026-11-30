/* ========================================
   SHADROP — UPGRADE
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

    const catalog = page.querySelector(
      ".upgrade-catalog"
    );

    const gifts = Array.from(
      catalog?.querySelectorAll(".upgrade-item") || []
    );

    const search = page.querySelector(
      ".upgrade-search-input"
    );

    const collectionFilter = page.querySelector(
      ".upgrade-collection-filter"
    );

    const sort = page.querySelector(
      ".upgrade-sort"
    );

    const priceMin = page.querySelector(
      ".upgrade-price-min"
    );

    const priceMax = page.querySelector(
      ".upgrade-price-max"
    );

    const catalogEmpty = page.querySelector(
      ".upgrade-catalog-empty"
    );

    const confirmButton = page.querySelector(
      "[data-upgrade-confirm]"
    );

    const selectedName = page.querySelector(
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
       РЕДКОСТИ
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

      const name = item.dataset.name ||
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
       ОФОРМЛЕНИЕ КАТАЛОГА
    ======================================== */

    gifts.forEach((item) => {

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

        filterCatalog();

      }

      activeSheet = sheet;

      sheet.showModal();

    }


    /* ========================================
       ЗАКРЫТИЕ ОКНА
    ======================================== */

    function closeSheet(sheet = activeSheet) {

      if (!sheet?.open) return;

      sheet.close();

      if (activeSheet === sheet) {

        activeSheet = null;

      }

    }


    /* ========================================
       КАРТОЧКИ ВЫБОРА
    ======================================== */

    selectionCards.forEach((card) => {

      card.addEventListener("click", () => {

        openSheet(card.dataset.upgradeSelect);

      });

    });


    /* ========================================
       УПРАВЛЕНИЕ ОКНАМИ
    ======================================== */

    sheets.forEach((sheet) => {

      const closeButtons = sheet.querySelectorAll(
        "[data-upgrade-close]"
      );

      closeButtons.forEach((button) => {

        button.addEventListener("click", () => {

          closeSheet(sheet);

        });

      });


      /* ===== НАЖАТИЕ НА ЗАДНИЙ ФОН ===== */

      sheet.addEventListener("click", (event) => {

        if (event.target !== sheet) return;

        const rect = sheet.getBoundingClientRect();

        const outside =

          event.clientX < rect.left ||

          event.clientX > rect.right ||

          event.clientY < rect.top ||

          event.clientY > rect.bottom;

        if (outside) {

          closeSheet(sheet);

        }

      });


      /* ===== ЗАКРЫТИЕ ЧЕРЕЗ ESC ===== */

      sheet.addEventListener("close", () => {

        if (activeSheet === sheet) {

          activeSheet = null;

        }

      });

    });


    /* ========================================
       ПОИСК И ФИЛЬТРАЦИЯ
    ======================================== */

    function filterCatalog() {

      if (!catalog) return;

      const query =
        search?.value.trim().toLowerCase() || "";

      const collection =
        collectionFilter?.value || "";

      const sortType =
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

      gifts.forEach((item) => {

        const gift = getGiftData(item);

        const matchesSearch =

          gift.name.toLowerCase().includes(query) ||

          gift.collection.toLowerCase().includes(query);

        const matchesCollection =

          collection === "" ||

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

        if (visible) {

          visibleCount++;

        }

      });


      /* ===== СОРТИРОВКА ===== */

      const sorted = [...gifts];

      if (sortType === "asc" || sortType === "desc") {

        sorted.sort((a, b) => {

          const priceA = getGiftData(a).price;

          const priceB = getGiftData(b).price;

          if (priceA === null && priceB === null) {

            return 0;

          }

          if (priceA === null) return 1;

          if (priceB === null) return -1;

          return sortType === "asc"

            ? priceA - priceB

            : priceB - priceA;

        });

      }

      sorted.forEach((item) => {

        catalog.appendChild(item);

      });


      /* ===== ПУСТОЙ РЕЗУЛЬТАТ ===== */

      if (catalogEmpty) {

        catalogEmpty.hidden = visibleCount !== 0;

      }

    }


    search?.addEventListener(
      "input",
      filterCatalog
    );

    collectionFilter?.addEventListener(
      "change",
      filterCatalog
    );

    sort?.addEventListener(
      "change",
      filterCatalog
    );

    priceMin?.addEventListener(
      "input",
      filterCatalog
    );

    priceMax?.addEventListener(
      "input",
      filterCatalog
    );


    /* ========================================
       ВЫБОР ПОДАРКА
    ======================================== */

    function updateSelection() {

      gifts.forEach((item) => {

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


    gifts.forEach((item) => {

      item.addEventListener("click", () => {

        pendingGift = getGiftData(item);

        updateSelection();

      });

    });


    /* ========================================
       ОТОБРАЖЕНИЕ ПОДАРКА В КАРТОЧКЕ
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


      /* ===== НАЗВАНИЕ И КОЛЛЕКЦИЯ ===== */

      const giftName = document.createElement("span");

      giftName.className = "upgrade-gift-name";

      giftName.title = gift.collection
        ? `${gift.collection} — ${gift.name}`
        : gift.name;

      giftName.style.display = "flex";

      giftName.style.flexDirection = "column";

      giftName.style.justifyContent = "center";

      giftName.style.lineHeight = "1.1";


      const collectionName =
        document.createElement("small");

      collectionName.textContent = gift.collection;

      collectionName.style.color = "#858995";

      collectionName.style.fontSize = "8px";

      collectionName.style.fontWeight = "600";

      collectionName.style.textTransform = "uppercase";

      collectionName.style.overflow = "hidden";

      collectionName.style.textOverflow = "ellipsis";

      collectionName.style.whiteSpace = "nowrap";


      const modelName =
        document.createElement("span");

      modelName.textContent = gift.name;

      modelName.style.overflow = "hidden";

      modelName.style.textOverflow = "ellipsis";

      modelName.style.whiteSpace = "nowrap";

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


      /* ===== ЗВЕЗДА ===== */

      const star = document.createElement("img");

      star.src = "assets/icons/telegram-star.png";

      star.alt = "⭐";

      star.draggable = false;

      giftPrice.append(priceValue, star);


      /* ===== ОБНОВЛЕНИЕ КАРТОЧКИ ===== */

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
       ФИЛЬТРЫ X2 / X4 / X8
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

      if (status) {

        status.textContent =
          "Инвентарь пока пуст";

        status.hidden = false;

      }

    });


    /* ========================================
       ИНИЦИАЛИЗАЦИЯ
    ======================================== */

    updateRange();

    updateSelection();

    filterCatalog();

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

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      startUpgrade
    );

  } else {

    startUpgrade();

  }

})();