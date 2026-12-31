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
  async function availability(card) {
    const slug = card.dataset.case;
    if (!window.SHADROP_CASES[slug]?.free) return;
    const label = card.querySelector(".case-card__price");
    const friends = slug === "friendsbox";
    const wallet = window.ShadropBalance;
    const user = wallet?.getUser();
    clearTimeout(card.countdown);
    if (!user) {
      label.textContent = "Бесплатно";
      return;
    }
    try {
      const data = await wallet.request({action:"free_status", slug});
      if (user.id !== wallet.getUser()?.id) return;
      const until = Date.parse(data.nextAt);
      const tick = () => {
        const minutes = Math.ceil((until-Date.now())/60000);
        label.textContent = minutes > 0 ? "Через " + (minutes >= 60 ? Math.floor(minutes/60)+" ч " : "") + minutes%60+" мин"
          : friends && data.revealed ? "Подробнее" : "Бесплатно";
        if(minutes>0 && card.classList.contains("in-view"))card.countdown=setTimeout(tick,60000);
      };
      clearTimeout(card.countdown);
      tick();
    } catch { /* Сохраняем последний подтверждённый статус. */ }
  }
  document.addEventListener("wallet:ready", () => page.querySelectorAll('[data-theme="free"] .in-view').forEach(availability));
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle("in-view", entry.isIntersecting);
      if (entry.isIntersecting) availability(entry.target);
      else clearTimeout(entry.target.countdown);
    }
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
      card.querySelector(".case-card__name").textContent = box.free ? box.name : box.name.toUpperCase();
      card.querySelector(".case-card__price").append(box.free ? "Бесплатно" : ShadropCurrency.money(box.price));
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
