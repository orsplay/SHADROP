/* ========================================
   SHADROP — UPGRADE 1.0.35
======================================== */

(function () {
  "use strict";

  const STAR_ICON = "assets/icons/telegram-star.png";

  const rarityColors = {
    common: "#9299A8",
    rare: "#429BFF",
    epic: "#A855F7",
    mythic: "#FF4FC3",
    legendary: "#FF4141",
    exotic: "#FFCD00",
    unknown: "#9299A8"
  };

  const rarityOrder = {
    unknown: 0,
    common: 1,
    rare: 2,
    epic: 3,
    mythic: 4,
    legendary: 5,
    exotic: 6
  };

  const sortLabels = {
    default: "Цена",
    asc: "Дешёвые",
    desc: "Дорогие",
    rarity: "Редкие"
  };

  let currentPage = null;
  let currentCleanup = null;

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

    const formatter = new Intl.NumberFormat("ru-RU");

    const sheets = Array.from(
      page.querySelectorAll("[data-upgrade-sheet]")
    );

    const sheetStates = new WeakMap();

    const range = page.querySelector(".upgrade-range");
    const darkMode = page.querySelector(".upgrade-dark-mode");

    let activeSheet = null;
    let layoutObserver = null;

    function on(element, event, callback) {
      element?.addEventListener(event, callback, { signal });
    }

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
       ДАННЫЕ ИНВЕНТАРЯ
    ======================================== */

    function getGiftData(item) {

      const rawRarity =
        item.dataset.rarity?.toLowerCase() || "unknown";

      const rarity = Object.prototype.hasOwnProperty.call(
        rarityColors,
        rawRarity
      ) ? rawRarity : "unknown";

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
          item.querySelector(".upgrade-item-image")
            ?.getAttribute("src") || "",

        price:
          readPrice(item.dataset.price),

        rarity,

        rarityColor:
          rarityColors[rarity]
      };
    }

    function prepareItems(sheet) {

      getItems(sheet).forEach((item, index) => {

        if (item.dataset.originalOrder === undefined) {
          item.dataset.originalOrder = String(index);
        }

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
          if(gift.price!==null) ShadropWallet.bind(price,gift.price);
        }
      });
    }

    /* ========================================
       КОЛЛЕКЦИИ ИНВЕНТАРЯ
    ======================================== */

    function getCollections(sheet) {

      const collections = new Map();

      const state = sheetStates.get(sheet);
      const gifts = state.list ? state.list() : getItems(sheet).map(getGiftData);
      gifts.forEach(gift => {

        if (!gift.collection) return;

        if (!collections.has(gift.collection)) {
          collections.set(gift.collection, {
            name: gift.collection,
            image: gift.image,
            models: new Set(),
            minPrice: null
          });
        }

        const collection = collections.get(gift.collection);

        collection.models.add(gift.name);

        if (!collection.image && gift.image) {
          collection.image = gift.image;
        }

        if (
          gift.price !== null &&
          (
            collection.minPrice === null ||
            gift.price < collection.minPrice
          )
        ) {
          collection.minPrice = gift.price;
        }
      });

      return Array.from(collections.values())
        .sort((a, b) => a.name.localeCompare(b.name));
    }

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
       ИКОНКА КОЛЛЕКЦИЙ
    ======================================== */

    function createGridIcon() {

      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");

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

        const rect = document.createElementNS(ns, "rect");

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
       ПУНКТ КОЛЛЕКЦИИ
    ======================================== */

    function createCollectionOption(sheet, collection) {

      const state = sheetStates.get(sheet);

      const button = createElement(
        "button",
        "upgrade-collection-option"
      );

      button.type = "button";
      button.dataset.collectionValue = collection.value;

      const active = state.collection === collection.value;

      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));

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
          icon.replaceChildren(createGridIcon());
        }, { once: true });

        icon.appendChild(image);

      } else {
        icon.appendChild(createGridIcon());
      }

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
        "upgrade-collection-meta",
        formatModels(collection.count)
      );

      if (collection.minPrice !== null) {
        meta.append(
          ShadropWallet.bind(document.createElement("span"),collection.minPrice," · от "),
          createStar()
        );
      }

      const check = createElement(
        "span",
        "upgrade-collection-check",
        "✓"
      );

      info.append(name, meta);
      button.append(icon, info, check);

      return button;
    }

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
        (sum, collection) => sum + collection.models.size,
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

      const filtered = options.filter(collection =>
        collection.name.toLowerCase().includes(query)
      );

      const fragment = document.createDocumentFragment();

      filtered.forEach(collection => {
        fragment.appendChild(
          createCollectionOption(sheet, collection)
        );
      });

      list.replaceChildren(fragment);

      if (empty) {
        empty.hidden = filtered.length !== 0;
      }
    }

    /* ========================================
       СИНХРОНИЗАЦИЯ ФИЛЬТРОВ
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
        state.min !== null || state.max !== null
      );

      sheet.querySelectorAll("[data-sort-value]")
        .forEach(option => {

          const active =
            option.dataset.sortValue === state.sort;

          option.classList.toggle("is-active", active);

          option.setAttribute(
            "aria-pressed",
            String(active)
          );
        });

      const collectionSelect = sheet.querySelector(
        ".upgrade-collection-filter"
      );

      const sortSelect = sheet.querySelector(
        ".upgrade-sort"
      );

      if (collectionSelect) {

        collectionSelect.replaceChildren(
          new Option("Все коллекции", ""),

          ...getCollections(sheet).map(collection =>
            new Option(collection.name, collection.name)
          )
        );

        collectionSelect.value = state.collection;
      }

      if (sortSelect) {
        sortSelect.value = state.sort;
      }
    }

    /* ========================================
       ПОИСК И СОРТИРОВКА ИНВЕНТАРЯ
    ======================================== */

    function filterSheet(sheet) {

      if (!sheet) return;

      const state = sheetStates.get(sheet);
      if (state?.refresh) {
        syncFilters(sheet);
        state.refresh();
        return;
      }
      const grid = sheet.querySelector(".upgrade-items");

      if (!grid || !state) return;

      prepareItems(sheet);

      const query =
        sheet.querySelector(".upgrade-search-input")
          ?.value.trim().toLowerCase() || "";

      const items = getItems(sheet);
      const gifts = items.map(getGiftData);

      let visibleCount = 0;

      gifts.forEach(gift => {

        const matchesSearch =
          gift.name.toLowerCase().includes(query) ||
          gift.collection.toLowerCase().includes(query);

        const matchesCollection =
          !state.collection ||
          gift.collection === state.collection;

        const matchesMin =
          state.min === null ||
          (gift.price !== null && gift.price >= state.min);

        const matchesMax =
          state.max === null ||
          (gift.price !== null && gift.price <= state.max);

        const visible =
          matchesSearch &&
          matchesCollection &&
          matchesMin &&
          matchesMax;

        gift.element.hidden = !visible;

        if (visible) visibleCount++;
      });

      gifts.sort((a, b) => {

        if (state.sort === "rarity") {
          return rarityOrder[b.rarity] - rarityOrder[a.rarity];
        }

        if (state.sort === "asc" || state.sort === "desc") {

          if (a.price === null && b.price === null) return 0;
          if (a.price === null) return 1;
          if (b.price === null) return -1;

          return state.sort === "asc"
            ? a.price - b.price
            : b.price - a.price;
        }

        return Number(a.element.dataset.originalOrder) -
          Number(b.element.dataset.originalOrder);
      });

      const fragment = document.createDocumentFragment();

      gifts.forEach(gift => {
        fragment.appendChild(gift.element);
      });

      grid.appendChild(fragment);

      const inventoryEmpty = sheet.querySelector(
        ".upgrade-inventory-empty"
      );

      const catalogEmpty = sheet.querySelector(
        ".upgrade-catalog-empty"
      );

      if (inventoryEmpty) {
        inventoryEmpty.hidden = items.length > 0;
      }

      if (catalogEmpty) {
        catalogEmpty.hidden =
          visibleCount > 0 ||
          (Boolean(inventoryEmpty) && items.length === 0);
      }

      syncFilters(sheet);
    }

    /* ========================================
       ВЫПАДАЮЩИЕ МЕНЮ
    ======================================== */

    function closeMenus(sheet) {

      const state = sheetStates.get(sheet);

      if (!state) return;

      sheet.querySelectorAll("[data-upgrade-dropdown]")
        .forEach(menu => {

          if (menu.contains(document.activeElement)) {
            document.activeElement.blur();
          }

          menu.hidden = true;
        });

      sheet.querySelectorAll("[data-upgrade-menu]")
        .forEach(button => {
          button.setAttribute("aria-expanded", "false");
        });

      state.menu = null;
    }

    function positionMenu(sheet, menu, button) {

      const row = sheet.querySelector(".upgrade-filter-row");

      if (!row) return;

      const sheetRect = sheet.getBoundingClientRect();
      const buttonRect = button.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();

      const footer = sheet.querySelector(
        ".upgrade-sheet-footer"
      );

      const footerTop = footer
        ? footer.getBoundingClientRect().top
        : sheetRect.bottom - 12;

      const padding = parseFloat(
        getComputedStyle(sheet).paddingLeft
      ) || 14;

      const top = rowRect.bottom - sheetRect.top + 7;

      const maxHeight = Math.max(
        sheetStates.get(sheet).refresh ? 290 : 60,
        Math.min(340, footerTop - rowRect.bottom - 15)
      );

      menu.style.setProperty(
        "--dropdown-top",
        `${top}px`
      );

      menu.style.setProperty(
        "--dropdown-height",
        `${maxHeight}px`
      );

      menu.style.maxHeight = `${maxHeight}px`;

      if (menu.dataset.upgradeDropdown === "sort") {

        const menuWidth = menu.getBoundingClientRect().width;

        const left = Math.max(
          padding,
          Math.min(
            buttonRect.left - sheetRect.left,
            sheetRect.width - menuWidth - padding
          )
        );

        menu.style.setProperty(
          "--dropdown-left",
          `${left}px`
        );

        menu.style.overflowY = "auto";
      }
    }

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

      if (type === "collections") {

        const search = sheet.querySelector(
          ".upgrade-collection-search-input"
        );

        if (search) search.value = "";

        renderCollections(sheet);
      }

      if (type === "price") {

        const min = sheet.querySelector(".upgrade-price-min");
        const max = sheet.querySelector(".upgrade-price-max");
        const error = sheet.querySelector(".upgrade-price-error");

        if (min) min.value = state.min===null?"":ShadropWallet.convert(state.min);
        if (max) max.value = state.max===null?"":ShadropWallet.convert(state.max);
        if (error) error.hidden = true;
      }

      menu.hidden = false;
      state.menu = type;

      button.setAttribute("aria-expanded", "true");

      positionMenu(sheet, menu, button);
    }

    /* ========================================
       ФИЛЬТР СТОИМОСТИ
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
        (Boolean(minInput?.value) && min === null) ||
        (Boolean(maxInput?.value) && max === null) ||
        (min !== null && max !== null && min > max);

      if (invalid) {
        if (error) error.hidden = false;
        return;
      }

      if (error) error.hidden = true;

      state.min = ShadropWallet.raw(min);
      state.max = ShadropWallet.raw(max);

      closeMenus(sheet);
      filterSheet(sheet);
    }

    function resetPrice(sheet) {

      const state = sheetStates.get(sheet);

      const min = sheet.querySelector(".upgrade-price-min");
      const max = sheet.querySelector(".upgrade-price-max");
      const error = sheet.querySelector(".upgrade-price-error");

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

    function bindFilters(sheet) {
      const state = sheetStates.get(sheet);

      on(
        sheet.querySelector(".upgrade-search-input"),
        "input",
        () => filterSheet(sheet)
      );

      on(
        sheet.querySelector(".upgrade-collection-search-input"),
        "input",
        () => renderCollections(sheet)
      );

      on(sheet, "click", event => {

        const target = event.target;

        if (!(target instanceof Element)) return;

        const menuButton = target.closest("[data-upgrade-menu]");

        if (menuButton) {
          openMenu(sheet, menuButton.dataset.upgradeMenu);
          return;
        }

        const sortOption = target.closest("[data-sort-value]");

        if (sortOption) {

          const value = sortOption.dataset.sortValue;

          if (Object.prototype.hasOwnProperty.call(
            sortLabels,
            value
          )) {
            state.sort = value;
          }

          closeMenus(sheet);
          filterSheet(sheet);
          return;
        }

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

        if (target.closest(".upgrade-price-apply")) {
          applyPrice(sheet);
          return;
        }

        if (target.closest(".upgrade-price-reset")) {
          resetPrice(sheet);
          return;
        }

        if (
          state.menu &&
          !target.closest("[data-upgrade-dropdown]")
        ) {
          closeMenus(sheet);
        }
      });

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

      on(sheet, "cancel", event => {

        if (state.menu) {
          event.preventDefault();
          closeMenus(sheet);
        }
      });
    }
    sheets.forEach(bindFilters);

    page.bindDesktopFilters = (sheet, list, refresh, sort, lifetime) => {
      const state = {collection:"",sort,min:null,max:null,menu:null,list,refresh};
      sheetStates.set(sheet,state);
      bindFilters(sheet);
      syncFilters(sheet);
      closeMenus(sheet);
      document.addEventListener("pointerdown",event=>{
        if(state.menu && !sheet.contains(event.target))closeMenus(sheet);
      },{signal:lifetime});
      document.addEventListener("keydown",event=>{
        if(state.menu && event.key==="Escape")closeMenus(sheet);
      },{signal:lifetime});
      return items=>{
        const q=sheet.querySelector(".upgrade-search-input").value.trim().toLowerCase();
        const matches=items.filter(g=>
          (!state.collection||g.collection===state.collection) &&
          (state.min===null||g.price>=state.min) && (state.max===null||g.price<=state.max) &&
          (!q||[g.name,g.collection].join(" ").toLowerCase().includes(q)));
        if(state.sort==="rarity")return matches.sort((a,b)=>(rarityOrder[b.rarity]||0)-(rarityOrder[a.rarity]||0));
        if(state.sort==="default")return matches;
        return matches.sort((a,b)=>state.sort==="asc"?a.price-b.price:b.price-a.price);
      };
    };


    /* ========================================
       ОТКРЫТИЕ И ЗАКРЫТИЕ ОКОН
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
      filterSheet(sheet);

      activeSheet = sheet;

      sheet.showModal();
      sheet.dispatchEvent(new Event('upgrade:open'));

      sheet.querySelector(".upgrade-sheet-close")
        ?.focus({ preventScroll: true });
    }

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

    page.querySelectorAll("[data-upgrade-select]")
      .forEach(card => {

        on(card, "click", () => {
          openSheet(card.dataset.upgradeSelect);
        });
      });

    sheets.forEach(sheet => {

      sheet.querySelectorAll("[data-upgrade-close]")
        .forEach(button => {

          on(button, "click", () => {
            closeSheet(sheet);
          });
        });

      on(sheet, "click", event => {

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

      on(sheet, "close", () => {

        closeMenus(sheet);

        if (activeSheet === sheet) {
          activeSheet = null;
        }

        requestAnimationFrame(fitUpgrade);
      });
    });

    /* ========================================
       DARK MODE
    ======================================== */

    on(darkMode, "click", () => {

      const active = darkMode.classList.toggle("is-active");

      darkMode.setAttribute(
        "aria-pressed",
        String(active)
      );

      page.dataset.darkMode = String(active);
    });

    /* ========================================
       ОФОРМЛЕНИЕ ПОЛЗУНКА
    ======================================== */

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

      page.dataset.range = String(value);
    }

    on(range, "input", updateRange);

    /* ========================================
       АДАПТАЦИЯ КОЛЕСА
    ======================================== */

    // Keep the game geometry while the keyboard pans or shrinks either viewport.
    const viewport = window.visualViewport;
    const field = "input:not([type=range]), textarea";
    let keyboardBase = null;
    let frame = 0;
    function rememberViewport() {
      if (keyboardBase) return;
      keyboardBase = {
        width: window.innerWidth,
        height: window.innerHeight,
        visible: viewport?.height ?? window.innerHeight
      };
    }
    function keyboardActive() {
      if (!keyboardBase) return false;
      const {width, height, visible} = keyboardBase;
      if (Math.abs(window.innerWidth - width) > 40) {
        keyboardBase = null;
        return false;
      }
      if (page.querySelector("dialog[open]") ||
          window.innerHeight < height - 48 ||
          (viewport && viewport.height < visible - 48)) return true;
      keyboardBase = null;
      return false;
    }
    function fitInputDialog() {
      const dialog = page.querySelector("dialog[open]");
      if (!dialog) return;
      const top = Math.max(0, viewport?.offsetTop || 0);
      const height = Math.min(window.innerHeight, viewport?.height || window.innerHeight);
      const safe = Math.max(0, parseFloat(getComputedStyle(header).top) || 0);
      const inset = Math.min(safe, height * .32);
      dialog.style.setProperty("--dialog-top", (top + inset) + "px");
      dialog.style.setProperty("--dialog-space", Math.max(1, height - inset - 8) + "px");
    }
    function scheduleLayout() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (signal.aborted || !page.getClientRects().length) return;
        fitInputDialog();
        if (getComputedStyle(page.parentElement).position === "fixed" && !page.querySelector("dialog[open]") && window.scrollY) {
          window.scrollTo({top:0, left:0, behavior:"instant"});
        }
        fitUpgrade();
      });
    }
    function fitUpgrade() {

      if (!page.isConnected || signal.aborted) return;
      if (!page.getClientRects().length) return;

      if (activeSheet?.open) {

        const state = sheetStates.get(activeSheet);

        if (state?.menu) {

          const menu = activeSheet.querySelector(
            `[data-upgrade-dropdown="${state.menu}"]`
          );

          const button = activeSheet.querySelector(
            `[data-upgrade-menu="${state.menu}"]`
          );

          if (menu && button) {
            positionMenu(activeSheet, menu, button);
          }
        }

        return;
      }

      // Modal keyboards can temporarily pan or resize the visual viewport.
      if (page.querySelector("dialog[open]")) return;
      const wheel = page.querySelector(".upgrade-wheel");
      if (!wheel) return;

      if (keyboardActive()) return;
      const navSpace = navigation
        ? navigation.offsetHeight + (parseFloat(getComputedStyle(navigation).bottom) || 0)
        : 90;
      const host = page.parentElement;
      const mobile = !matchMedia("(min-width:860px) and (pointer:fine)").matches;
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-height")) || 170;
      const layoutHeight = window.innerHeight - navSpace - 8 - (mobile ? header + 16 : 0);
      // Keep the wheel size independent of the current vertical scroll position.
      const available = layoutHeight - (mobile ? 78 : 0);
      const fit = layoutHeight < 470 ? "short" : layoutHeight < 515 ? "compact" : layoutHeight < 705 ? "large" : "";
      if (mobile) host.style.setProperty("--upgrade-nav-space", navSpace+"px");
      if (fit) {
        if (page.dataset.fit !== fit) page.dataset.fit = fit;
      } else {
        delete page.dataset.fit;
      }

      const wheelHeight =
        wheel.getBoundingClientRect().height;

      const otherHeight =
        page.getBoundingClientRect().height - wheelHeight;

      const size = Math.max(
        mobile ? 172 : 82,
        Math.min(334, page.clientWidth, (fit === "short" ? layoutHeight : available) - otherHeight)
      );

      const value = Math.floor(size) + "px";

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
       ОБНОВЛЕНИЕ ИНВЕНТАРЯ
    ======================================== */

    function refreshCatalog() {

      sheets.forEach(sheet => {

        const state = sheetStates.get(sheet);
        const collections = getCollections(sheet);

        if (
          state.collection &&
          !collections.some(
            collection => collection.name === state.collection
          )
        ) {
          state.collection = "";
        }

        filterSheet(sheet);

        if (state.menu === "collections") {
          renderCollections(sheet);
        }
      });
    }

    on(
      page,
      "upgrade:catalog-updated",
      refreshCatalog
    );

    /* ========================================
       НАБЛЮДЕНИЕ ЗА РАЗМЕРАМИ
    ======================================== */

    const navigation = document.querySelector(".bottom-nav");
    const header = document.querySelector(".screen .topbar");
    on(window, "resize", scheduleLayout);
    on(window, "scroll", scheduleLayout);
    on(viewport, "resize", scheduleLayout);
    on(viewport, "scroll", scheduleLayout);
    on(page, "upgrade:leave", () => { keyboardBase = null; });
    page.querySelectorAll(".upgrade-sheet").forEach(sheet => {
      let pointer, startY, slide;
      on(sheet, "pointerdown", e => {
        if (!e.isPrimary || e.button !== 0 || slide || e.target.closest("button")) return;
        const grip = e.target.closest(".upgrade-sheet-handle, .upgrade-sheet-header");
        if (!grip) return;
        e.preventDefault();
        pointer = e.pointerId;
        startY = e.clientY;
        grip.setPointerCapture(pointer);
      });
      on(sheet, "pointermove", e => {
        if (pointer === e.pointerId) sheet.style.translate = "0 " + Math.max(0, e.clientY - startY) + "px";
      });
      function release(e) {
        if (pointer !== e.pointerId) return;
        pointer = null;
        const close = e.type === "pointerup" && e.clientY - startY > 54;
        const from = sheet.style.translate;
        sheet.style.translate = "";
        if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) {
          if (close) sheet.close();
          return;
        }
        slide = sheet.animate([{translate:from}, {translate:close ? "0 100%" : "0 0"}],
          {duration:170, easing:"ease-out"});
        slide.onfinish = () => {
          slide = null;
          if (close) sheet.close();
        };
      }
      for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) on(sheet, event, release);
      on(sheet, "close", () => {
        pointer = null;
        slide?.cancel();
        slide = null;
        sheet.style.translate = "";
      });
    });
    page.querySelectorAll("dialog").forEach(dialog => {
      for (const eventName of ["pointerdown", "focusin"]) {
        on(dialog, eventName, event => {
          if (event.target.matches(field)) rememberViewport();
        });
      }
      on(dialog, "toggle", scheduleLayout);
      on(dialog, "focusout", scheduleLayout);
      on(dialog, "close", scheduleLayout);
    });

    if ("ResizeObserver" in window) {

      layoutObserver = new ResizeObserver(fitUpgrade);
      layoutObserver.observe(page);
      if (navigation) layoutObserver.observe(navigation);
      if (header) layoutObserver.observe(header);
    }

    /* ========================================
       ОЧИСТКА ПРИ СМЕНЕ СТРАНИЦЫ
    ======================================== */

    currentCleanup = () => {

      cancelAnimationFrame(frame);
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
      startUpgrade,
      { once: true }
    );

  } else {

    startUpgrade();
  }

})();