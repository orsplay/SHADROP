window.shadropCaseArt = function (box, lazy = false) {
  const art = document.createElement("span");
  art.className = "case-art";
  art.setAttribute("aria-hidden", "true");
  art.style.setProperty("--glow", box.color);
  const add = src => {
    const img = new Image();
    img.alt = "";
    if (lazy) img.loading = "lazy";
    img.src = src;
    art.append(img);
  };
  add(box.image.replace(".webp", "-shell.webp"));
  for (const code of box.cover) add(box.rewards.find(r => r.code === code).image);
  return art;
};


window.initShadropCases = function () {
  const page = document.querySelector("#casesPageContainer .cases-page");
  if (!page || page.dataset.initialized) return;
  const filters = page.querySelector(".cases-filters");
  const sort = page.querySelector("#casesSort");
  const all = page.querySelector('[data-filter="all"]');
  const sections = [];
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.classList.toggle("in-view", entry.isIntersecting);
  });

  function select(id) {
    for (const button of page.querySelectorAll(".cases-filter")) {
      const active = button.dataset.filter === id;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    for (const {title, grid, group} of sections) {
      title.hidden = grid.hidden = id !== "all" && group.id !== id;
    }
  }

  all.onclick = () => select("all");
  for (const group of window.SHADROP_CASE_COLLECTIONS) {
    const filter = document.createElement("button");
    filter.type = "button";
    filter.className = "cases-filter";
    filter.dataset.filter = group.id;
    filter.textContent = group.name;
    filter.onclick = () => select(group.id);
    filters.append(filter);

    const title = document.createElement("h2");
    title.className = "cases-category-title";
    title.textContent = group.name.toUpperCase();
    const grid = document.createElement("div");
    grid.className = "cases-grid";
    grid.dataset.theme = group.id;
    for (const id of group.cases) {
      const box = window.SHADROP_CASES[id];
      const card = page.querySelector("template").content.firstElementChild.cloneNode(true);
      card.dataset.case = id;
      card.querySelector(".case-card__image").append(window.shadropCaseArt(box, true));
      card.querySelector(".case-card__name").textContent = box.name.toUpperCase();
      card.querySelector(".case-card__price").append(ShadropCurrency.money(box.price));
      grid.append(card);
      visibility.observe(card);
    }
    sections.push({title, grid, group});
    page.append(title, grid);
  }

  sort.onclick = () => {
    sort.setAttribute("aria-pressed", String(sort.classList.toggle("is-active")));
    for (const {grid} of sections) grid.replaceChildren(...Array.from(grid.children).reverse());
  };
  select("all");
  page.dataset.initialized = "true";
};
