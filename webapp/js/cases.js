/* ========================================
   SHADROP — КАТАЛОГ КЕЙСОВ
======================================== */

window.initShadropCases = function () {

  const container = document.getElementById(
    "casesPageContainer"
  );

  if (!container) return;

  const page = container.querySelector(".cases-page");

  if (!page) return;

  if (page.dataset.initialized === "true") return;

  page.dataset.initialized = "true";


  /* ===== ЭЛЕМЕНТЫ ===== */

  const filters = page.querySelectorAll(
    ".cases-filter"
  );

  const cards = Array.from(
    page.querySelectorAll(".case-card")
  );

  for(const card of cards){
    const config=window.SHADROP_CASES[card.dataset.case];
    card.querySelector(".case-card__price").replaceChildren(ShadropCurrency.money(config.price));
  }
  const grid = page.querySelector(".cases-grid");

  const title = page.querySelector(
    "#casesCategoryTitle"
  );

  const sortButton = page.querySelector(
    "#casesSort"
  );

  const empty = page.querySelector(".cases-empty");


  /* ===== НАЗВАНИЯ КАТЕГОРИЙ ===== */

  const titles = {
    all: "ВСЕ КЕЙСЫ",
    free: "БЕСПЛАТНЫЕ КЕЙСЫ",
    movies: "ФИЛЬМЫ",
    "50-50": "50/50",
    telegram: "TELEGRAM"
  };


  /* ===== СОСТОЯНИЕ ===== */

  let selectedCategory = "all";
  let reversed = false;


  /* ===== ФИЛЬТРАЦИЯ ===== */

  function selectCategory(category) {

    selectedCategory = category;

    let visibleCount = 0;


    /* Активная кнопка */

    filters.forEach((button) => {

      const active =
        button.dataset.filter === category;

      button.classList.toggle(
        "is-active",
        active
      );

      button.setAttribute(
        "aria-pressed",
        String(active)
      );

    });


    /* Заголовок категории */

    if (title) {

      title.textContent =
        titles[category] || "КЕЙСЫ";

    }


    /* Отображение карточек */

    cards.forEach((card) => {

      const visible =
        category === "all" ||
        card.dataset.category === category;

      card.hidden = !visible;

      if (visible) {
        visibleCount++;
      }

    });


    /* Пустая категория */

    if (empty) {
      empty.hidden = visibleCount !== 0;
    }

  }


  /* ===== НАЖАТИЯ НА КАТЕГОРИИ ===== */

  filters.forEach((button) => {

    button.addEventListener("click", () => {

      selectCategory(button.dataset.filter);

    });

  });


  /* ===== СОРТИРОВКА ===== */

  if (sortButton && grid) {

    sortButton.addEventListener("click", () => {

      reversed = !reversed;

      const sortedCards = [...cards];

      if (reversed) {
        sortedCards.reverse();
      }

      sortedCards.forEach((card) => {

        grid.appendChild(card);

      });

      if (empty) {
        grid.appendChild(empty);
      }

      sortButton.classList.toggle(
        "is-active",
        reversed
      );

      sortButton.setAttribute(
        "aria-pressed",
        String(reversed)
      );

      selectCategory(selectedCategory);

    });

  }


  /* ===== НАЧАЛЬНАЯ КАТЕГОРИЯ ===== */

  selectCategory("all");

};