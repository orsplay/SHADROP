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
  const menu = page.querySelector("#casesMenu");
  const clear = page.querySelector(".cases-clear");
  const picker = page.querySelector(".cases-picker");
  const search = picker.querySelector(".cases-search");
  const input = search.querySelector("input");
  const matches = search.querySelector(".cases-matches");
  const prices = picker.querySelector(".cases-prices");
  const bands = prices.querySelector(".cases-bands");
  const order = prices.querySelector(".cases-order");
  const apply = prices.querySelector(".cases-apply");
  const sections = [];
  const boxes = [];
  const gifts = new Map();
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

  function element(tag, text) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    return item;
  }

  function button(text, click) {
    const item = element("button", text);
    item.type = "button";
    item.onclick = click;
    return item;
  }

  function fadeEdges() {
    const left = filters.scrollLeft;
    const right = filters.scrollWidth - filters.clientWidth - left;
    filters.style.setProperty("--fade-left", Math.min(24, Math.max(0, left)) + "px");
    filters.style.setProperty("--fade-right", Math.min(30, Math.max(0, right)) + "px");
  }
  filters.addEventListener("scroll", fadeEdges, {passive:true});
  new ResizeObserver(fadeEdges).observe(filters);
  function jump(title) {
    title.scrollIntoView({block:"start", behavior:"instant"});
    highlight(title);
  }
  function highlight(title) {
    const tab = sections.find(s => s.title === title)?.filter;
    if (!tab || tab.hasAttribute("aria-current")) return;
    filters.querySelector("[aria-current]")?.removeAttribute("aria-current");
    tab.setAttribute("aria-current", "location");
    const strip = filters.getBoundingClientRect(), rect = tab.getBoundingClientRect();
    if (rect.left < strip.left + 24 || rect.right > strip.right - 30) {
      filters.scrollLeft += rect.left - strip.left + (rect.width - strip.width) / 2;
    }
  }

  for (const group of window.SHADROP_CASE_COLLECTIONS) {
    const title = element("h2", group.name.toUpperCase());
    title.className = "cases-category-title";
    const filter = button(group.name, () => jump(title));
    filter.className = "cases-filter";
    filter.dataset.filter = group.id;
    filters.append(filter);
    const grid = element("div");
    grid.className = "cases-grid";
    grid.dataset.theme = group.id;
    for (const id of group.cases) {
      const box = window.SHADROP_CASES[id];
      boxes.push(box);
      for (const reward of box.rewards) {
        if (reward.stars || !reward.weight) continue;
        const name = reward.collection || reward.name;
        if (!gifts.has(name)) gifts.set(name, {name, image:reward.image, boxes:new Set()});
        gifts.get(name).boxes.add(box);
      }
      const card = page.querySelector("template").content.firstElementChild.cloneNode(true);
      card.dataset.case = id;
      card.querySelector(".case-card__image").append(window.shadropCaseArt(box, true));
      card.querySelector(".case-card__name").textContent = box.free ? box.name : box.name.toUpperCase();
      card.querySelector(".case-card__price").append(box.free ? "Бесплатно" : ShadropCurrency.money(box.price));
      grid.append(card);
      visibility.observe(card);
    }
    sections.push({title, grid, group, filter});
    page.append(title, grid);
  }

  const toolbar = page.querySelector(".cases-toolbar");
  function followScroll() {
    if (page.closest("[hidden]")) return;
    const edge = toolbar.getBoundingClientRect().bottom + 40;
    const visible = sections.filter(s => !s.title.hidden);
    const bottom = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const active = bottom ? visible.at(-1) : visible.findLast(s => s.title.getBoundingClientRect().top <= edge);
    highlight((active || visible[0])?.title);
  }
  window.addEventListener("scroll", followScroll, {passive:true});
  window.addEventListener("resize", followScroll);
  followScroll();

  picker.onclose = () => {
    menu.setAttribute("aria-expanded","false");
    sort.setAttribute("aria-expanded","false");
  };
  function openPicker(searching) {
    (searching ? menu : sort).setAttribute("aria-expanded","true");
    picker.querySelector("h2").textContent = searching ? "Поиск" : "Фильтры";
    search.hidden = !searching;
    prices.hidden = searching;
    picker.showModal();
    picker.scrollTop = 0;
  }
  picker.querySelector(".sd-dismiss").onclick = () => picker.close();
  picker.onclick = e => {
    if (e.target !== picker) return;
    const r = picker.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) picker.close();
  };

  // Use the same price buckets as the catalog, displaying their bounds in the selected unit.
  const ranges = [[0,Infinity],[0,1],[1,100],[100,500],[500,1000],[1000,Infinity]];
  const inRange = (box,i) => box.price >= ranges[i][0] && box.price < ranges[i][1];
  let band = 0, descending = false, draftBand, draftOrder;
  function rangeLabel(i) {
    if (i < 2) return element("span",i ? "Бесплатно" : "Все цены");
    const [low,high] = ranges[i];
    const label = element("span");
    const amount = n => ShadropCurrency.convert(n).toLocaleString("ru-RU",{maximumFractionDigits:3});
    label.append(i === 2 ? "До " + amount(high) : i === 5 ? "От " + amount(low) : amount(low) + " – " + amount(high));
    const icon = new Image();
    icon.src = ShadropCurrency.icon();
    icon.alt = ShadropCurrency.name;
    label.append(icon);
    return label;
  }
  function renderPrices() {
    [...order.children].forEach((btn,i) => btn.setAttribute("aria-pressed", String(!!i === draftOrder)));
    [...bands.children].forEach((option,i) => {
      option.setAttribute("aria-pressed", String(i === draftBand));
      option.firstChild.replaceWith(rangeLabel(i));
    });
    apply.textContent = "Показать " + caseCount(counts[draftBand]);
  }
  const counts = ranges.map((_,i) => boxes.filter(box => inRange(box,i)).length);
  counts.forEach((count,i) => {
    const option = button("", () => { draftBand = i; renderPrices(); });
    option.disabled = !count;
    const bar = element("i");
    bar.style.setProperty("--share", count / boxes.length * 100 + "%");
    option.append(rangeLabel(i),bar,element("small",String(count)));
    bands.append(option);
  });
  function updatePrice() {
    clear.hidden = !band;
    if (band) clear.replaceChildren(rangeLabel(band), " ×");
    if (picker.open && !prices.hidden) renderPrices();
  }
  function setPrice(i, reverse) {
    band = i;
    descending = reverse;
    for (const {title, grid, filter} of sections) {
      const cards = [...grid.children];
      const box = card => window.SHADROP_CASES[card.dataset.case];
      for (const card of cards) card.hidden = !inRange(box(card),band);
      title.hidden = grid.hidden = filter.hidden = cards.every(card => card.hidden);
      grid.classList.toggle("is-filtered", band > 1);
      grid.append(...cards.sort((a,b) => (box(a).price - box(b).price) * (descending ? -1 : 1)));
    }
    updatePrice();
    fadeEdges();
    jump(sections.find(s => !s.title.hidden).title);
  }
  sort.onclick = () => {
    draftBand = band;
    draftOrder = descending;
    renderPrices();
    openPicker(false);
  };
  [...order.children].forEach((btn,i) => btn.onclick = () => { draftOrder = !!i; renderPrices(); });
  apply.onclick = () => { picker.close(); setPrice(draftBand, draftOrder); };
  clear.onclick = () => setPrice(0,descending);
  document.addEventListener("currency:changed", updatePrice);
  document.addEventListener("rates:updated", updatePrice);

  function showCases(list) {
    const rows = element("div");
    rows.className = "cases-found";
    for (const box of list) {
      const row = button("", () => {
        picker.close();
        window.openShadropCase(box.id);
      });
      row.append(window.shadropCaseArt(box, true), element("b",box.name),
        box.free ? "Бесплатно" : ShadropCurrency.money(box.price));
      rows.append(row);
    }
    matches.append(rows);
  }
  const aliases = {
    "Teddy Bear":"мишка медведь", "Gift Box":"подарок коробка", "Birthday Cake":"торт", Champagne:"шампанское",
    Trophy:"кубок", Diamond:"алмаз", Heart:"сердце", Rocket:"ракета", "Telegram Pin":"значок телеграм",
    Rose:"роза", "Diamond Ring":"кольцо"
  };
  const normalized = s => s.toLowerCase().replaceAll("ё","е").trim();
  const plural = new Intl.PluralRules("ru");
  const caseCount = n => n + " " + ({one:"кейс",few:"кейса",many:"кейсов"})[plural.select(n)];
  const popular = [...gifts.values()].sort((a,b) => b.boxes.size - a.boxes.size);
  function findCases() {
    const query = normalized(input.value);
    const found = text => normalized(text).includes(query);
    matches.replaceChildren();
    matches.scrollTop = 0;
    const themes = element("div");
    themes.className = "cases-topics";
    for (const {group,title} of sections) {
      if (found(group.name) || (group.id === "telegram" && found("телеграм"))) themes.append(button(group.name, () => {
        picker.close();
        if (title.hidden) setPrice(0, descending);
        jump(title);
      }));
    }
    if (themes.childElementCount) matches.append(element("h3","Разделы"), themes);
    if (query) {
      const list = boxes.filter(box => found(box.name));
      if (list.length) {
        matches.append(element("h3","Кейсы"));
        showCases(list);
      }
    }
    const grid = element("div");
    grid.className = "cases-gifts";
    for (const gift of popular) {
      const byName = found(gift.name) || found(aliases[gift.name] || "");
      const list = [...gift.boxes].filter(box => byName || box.rewards.some(r => r.collection === gift.name && found(r.name)));
      if (!list.length) continue;
      const tile = button("", () => {
        const back = button("‹  " + gift.name, findCases);
        back.className = "cases-return";
        matches.replaceChildren(back);
        matches.scrollTop = 0;
        showCases(list);
      });
      const img = new Image();
      img.src = gift.image;
      img.alt = "";
      img.loading = "lazy";
      tile.append(img, element("b", gift.name), element("small",caseCount(list.length)));
      grid.append(tile);
    }
    if (grid.childElementCount) matches.append(element("h3","Подарки"), grid);
    if (!matches.childElementCount) matches.append(element("p","Ничего не найдено"));
  }
  menu.onclick = () => {
    input.value = "";
    findCases();
    openPicker(true);
    if (matchMedia("(pointer:fine)").matches) input.focus();
  };
  input.oninput = findCases;
  page.dataset.initialized = "true";
};
