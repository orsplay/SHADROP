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


    /* ===== ЭЛЕМЕНТЫ ===== */

    const tabs = page.querySelectorAll(".upgrade-tab");

    const panels = page.querySelectorAll(
      "[data-upgrade-panel]"
    );

    const multipliers = page.querySelectorAll(
      ".upgrade-multiplier"
    );

    const selectionCards = page.querySelectorAll(
      "[data-upgrade-select]"
    );

    const gifts = page.querySelectorAll(".upgrade-item");

    const darkMode = page.querySelector(".upgrade-dark-mode");

    const range = page.querySelector(".upgrade-range");

    const submit = page.querySelector(".upgrade-submit");

    const status = page.querySelector(".upgrade-status");


    /* ===== СОСТОЯНИЕ ===== */

    let activeTab = "inventory";
    let activeMultiplier = 2;
    let darkModeEnabled = false;
    let selectedGift = null;


    /* ========================================
       ЦВЕТА РЕДКОСТЕЙ
    ======================================== */

    const rarityColors = {
      common: "#9299A8",
      rare: "#429BFF",
      epic: "#A855F7",
      legendary: "#FFCD00",
      mythic: "#FF5268"
    };


    /* ========================================
       ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК
    ======================================== */

    function selectTab(tabName) {

      activeTab = tabName;

      tabs.forEach((tab) => {

        const active =
          tab.dataset.upgradeTab === activeTab;

        tab.classList.toggle("is-active", active);

        tab.setAttribute(
          "aria-pressed",
          String(active)
        );

      });

      panels.forEach((panel) => {

        panel.hidden =
          panel.dataset.upgradePanel !== activeTab;

      });

    }

    tabs.forEach((tab) => {

      tab.addEventListener("click", () => {

        selectTab(tab.dataset.upgradeTab);

      });

    });


    /* ========================================
       КАРТОЧКИ ВЫБОРА
    ======================================== */

    selectionCards.forEach((card) => {

      card.addEventListener("click", () => {

        selectTab(card.dataset.upgradeSelect);

      });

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

          item.classList.toggle("is-active", active);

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

    range?.addEventListener("input", updateRange);


    /* ========================================
       ОТОБРАЖЕНИЕ ВЫБРАННОГО ПОДАРКА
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
      giftName.textContent = gift.name;
      giftName.title = gift.name;


      /* ===== ЦЕНА ===== */

      const giftPrice = document.createElement("span");

      giftPrice.className = "upgrade-gift-price";

      const priceValue = document.createElement("span");

      priceValue.textContent = gift.price;


      /* ===== ЗВЕЗДА ===== */

      const star = document.createElement("img");

      star.src = "assets/icons/telegram-star.png";
      star.alt = "⭐";
      star.draggable = false;

      giftPrice.append(priceValue, star);


      /* ===== ОБНОВЛЕНИЕ ОПИСАНИЯ ===== */

      description.replaceChildren(
        giftName,
        giftPrice
      );


      /* ===== РЕДКОСТЬ И СВЕЧЕНИЕ ===== */

      target.dataset.rarity = gift.rarity;

      target.style.setProperty(
        "--rarity-color",
        gift.rarityColor
      );

      target.classList.add("is-selected");

    }


    /* ========================================
       ВЫБОР ПОДАРКА ИЗ КАТАЛОГА
    ======================================== */

    gifts.forEach((gift) => {

      gift.addEventListener("click", () => {

        const image = gift.querySelector("img");
        const name = gift.querySelector("span");

        if (!image || !name) return;


        /* ===== АКТИВНАЯ КАРТОЧКА ===== */

        gifts.forEach((item) => {

          item.classList.remove("is-selected");

          item.setAttribute(
            "aria-pressed",
            "false"
          );

        });

        gift.classList.add("is-selected");

        gift.setAttribute(
          "aria-pressed",
          "true"
        );


        /* ===== ДАННЫЕ ПОДАРКА ===== */

        const rawRarity =
          gift.dataset.rarity?.trim().toLowerCase();

        const rarity =
          Object.hasOwn(rarityColors, rawRarity)
            ? rawRarity
            : "unknown";

        const rawPrice = gift.dataset.price?.trim();

        selectedGift = {

          name: name.textContent.trim(),

          image: image.getAttribute("src"),

          price: rawPrice || "—",

          rarity: rarity,

          rarityColor:
            rarityColors[rarity] || "#9299A8"

        };


        /* ===== КАРТОЧКА ХОЧУ ПОЛУЧИТЬ ===== */

        const target = page.querySelector(
          '[data-upgrade-select="gifts"]'
        );

        renderSelectedGift(
          target,
          selectedGift
        );


        /* ===== СКРЫТИЕ УВЕДОМЛЕНИЯ ===== */

        if (status) {

          status.hidden = true;

        }

      });

    });


    /* ========================================
       КНОПКА УЛУЧШИТЬ
    ======================================== */

    submit?.addEventListener("click", () => {

      if (!status) return;

      status.hidden = false;

      if (!selectedGift) {

        status.textContent =
          "Выберите подарок из каталога";

        selectTab("gifts");

        return;

      }

      status.textContent =
        "В инвентаре пока нет предметов";

      selectTab("inventory");

    });


    /* ========================================
       ИНИЦИАЛИЗАЦИЯ
    ======================================== */

    selectTab("inventory");

    updateRange();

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