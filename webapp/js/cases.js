const shellHeights = {
  friendsbox:97, vault:90, bunny:87, change45:97, play:85, elite:94, duo:86, launchgift:98,
  ringbloom:98, hatshoes:97, lovegenie:97, rabbithelm:97, heartband:97, sports:86, launch:86,
  resist:98, podium:97, food:87, anime:93, spooky:86, cookie:87, travel:89, founder:89, myths:86,
  dubai:98, magic:90, clover:97, sorcery:95, potter:98, films:90, wild:86, garage:86, eclipse:86,
  signals:98, frost:87, portalrun:97, strike:96, crush:98, heartbeat:97, love:93, wedding:98,
  order:87, webtrap:97, nightmare:95, beats:90, pitstop:92, birdsongs:96, bearcamp:97, venom:98,
  santa:87, fir:89, bells:97, snowglobe:98, candy:93, cherry:90, shard:90, bot:89, og:89
};

window.shadropCaseArt = function (box, lazy = false) {
  const art = document.createElement("span");
  art.className = "case-art";
  art.setAttribute("aria-hidden", "true");
  art.style.setProperty("--glow", box.color);
  let remaining = box.cover.length + 1;
  if (lazy) {
    art.classList.add("assembling");
    art.style.setProperty("--case-preview", 'url("' + new URL(box.image, document.baseURI).href + '")');
  }
  const add = src => {
    const img = new Image();
    img.alt = "";
    if (lazy) {
      img.loading = "lazy";
      // Keep the complete preview if any layer fails.
      img.onload = () => {
        if (!--remaining) art.classList.remove("assembling");
      };
    }
    img.src = src;
    art.append(img);
  };
  const shell = box.shell || box.image.replace(".webp", "-shell.webp");
  add(shell);
  // Visible height as % of the square WebP, excluding transparent padding.
  const height = shellHeights[shell.split("/").pop().replace("-shell.webp","")];
  if (height) art.style.setProperty("--fit", 88 / height);
  if (box.hue) art.firstElementChild.style.filter = "hue-rotate(" + box.hue + "deg)";
  if (box.cover.length === 2) art.classList.add("duel");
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
  // Build layered art just before it scrolls into view. Card sizes are fixed in CSS.
  function fillCard(card){
    const slot=card.querySelector(".case-card__image");
    if(slot.firstChild)return;
    const box=window.SHADROP_CASES[card.dataset.case];
    slot.append(window.shadropCaseArt(box,true));
    card.querySelector(".case-card__price").replaceChildren(priceTag(box));
  }
  const nearby=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      nearby.unobserve(entry.target);
      fillCard(entry.target);
    }
  },{rootMargin:"550px 0px"});
  const statuses=new Map();
  async function availability(card) {
    const slug = card.dataset.case;
    if (!window.SHADROP_CASES[slug]?.free) return;
    fillCard(card);
    const label = card.querySelector(".case-card__price");
    const friends = slug === "friendsbox";
    const wallet = window.ShadropBalance;
    const user = wallet?.getUser();
    clearTimeout(card.countdown);
    if (!user) {
      label.textContent = "Бесплатно";
      return;
    }
    let cached=statuses.get(slug);
    try {
      if(!cached||cached.user!==user.id||performance.now()-cached.time>10000){
        cached={user:user.id,time:performance.now(),data:wallet.request({action:"free_status",slug})};
        statuses.set(slug,cached);
      }
      const data=await cached.data;
      if(statuses.get(slug)!==cached)return;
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
    } catch { if(statuses.get(slug)===cached)statuses.delete(slug); }
  }
  document.addEventListener("cases:free-open",()=>statuses.clear());
  document.addEventListener("wallet:ready",()=>{
    statuses.clear();
    page.querySelectorAll('[data-theme="free"] .in-view').forEach(availability);
  });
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
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function jump(title) {
    title.scrollIntoView({block:"start", behavior:reduceMotion.matches ? "instant" : "smooth"});
    followScroll();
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

  function priceTag(box) {
    if (box.free) return "Бесплатно";
    if (box.price == null) return "Нет курса";
    return ShadropCurrency.money(box.price,"","catalog");
  }

  const desktop = matchMedia("(min-width:860px) and (pointer:fine)");
  function showSection({cards,more,group}) {
    const limit = desktop.matches ? 5 : 4;
    const expanded = more.getAttribute("aria-expanded") === "true";
    more.hidden = cards.length <= limit;
    more.textContent = expanded ? (desktop.matches ? "Свернуть" : "Скрыть") : (desktop.matches ? "Показать все " : "Все ") + cards.length;
    more.setAttribute("aria-label", more.textContent + " · " + group.name);
    cards.forEach((card,i) => card.hidden = !expanded && i >= limit);
  }
  desktop.addEventListener("change", () => sections.forEach(showSection));

  for (const group of window.SHADROP_CASE_COLLECTIONS) {
    const title = element("div");
    const heading = element("h2");
    title.className = "cases-category-title";
    const filter = button("", () => jump(title));
    for (const target of [heading, filter]) {
      const logo = new Image();
      logo.alt = group.name;
      logo.loading = "lazy";
      logo.draggable = false;
      logo.onerror = () => { target.textContent = target === heading ? group.name.toUpperCase() : group.name; };
      logo.src = `assets/icons/Cases/${group.id}-title.webp?v=2`;
      target.append(logo);
    }
    filter.className = "cases-filter";
    filter.dataset.filter = group.id;
    filters.append(filter);
    const grid = element("div");
    grid.className = "cases-grid";
    grid.dataset.theme = group.id;
    const scene = new Image();
    scene.alt = "";
    scene.loading = "lazy";
    scene.className = "cases-scene";
    scene.src = `assets/icons/Cases/${group.id}-bg.webp?v=4`;
    grid.append(scene);
    for (const id of group.cases) {
      const box = window.SHADROP_CASES[id];
      boxes.push(box);
      for (const reward of box.rewards) {
        if (reward.stars || (!reward.weight && !box.rub)) continue;
        const name = reward.collection || reward.name;
        if (!gifts.has(name)) gifts.set(name, {name, image:reward.image, boxes:new Set()});
        gifts.get(name).boxes.add(box);
      }
      const card = page.querySelector("template").content.firstElementChild.cloneNode(true);
      card.dataset.case = id;
      if(sections.length<2 && grid.childElementCount<=(desktop.matches?5:4))fillCard(card);
      else nearby.observe(card);
      card.querySelector(".case-card__name").textContent = box.free ? box.name : box.name.toUpperCase();
      grid.append(card);
      visibility.observe(card);
    }
    grid.id = "cases-" + group.id;
    const more = button("", () => {
      more.setAttribute("aria-expanded", String(more.getAttribute("aria-expanded") !== "true"));
      showSection(section);
      followScroll();
    });
    more.className = "cases-more";
    more.setAttribute("aria-controls", grid.id);
    more.setAttribute("aria-expanded", "false");
    title.append(heading, more);
    const section = {title, grid, group, filter, more, cards:[...grid.querySelectorAll(".case-card")]};
    sections.push(section);
    showSection(section);
    page.append(title, grid);
  }

  const toolbar = page.querySelector(".cases-toolbar");
  function followScroll() {
    if (page.closest("[hidden]")) return;
    const rect = toolbar.getBoundingClientRect();
    const edge = rect.bottom + 40;
    const pinned=rect.top <= parseFloat(getComputedStyle(toolbar).top)+1;
    const visible = sections.filter(s => !s.title.hidden);
    const bottom = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    // Titles follow document order. Only measure the few needed for the active tab.
    let lo=0,hi=visible.length;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(visible[mid].title.getBoundingClientRect().top<=edge)lo=mid+1;
      else hi=mid;
    }
    page.classList.toggle("is-pinned",pinned);
    highlight(visible[bottom?visible.length-1:Math.max(0,lo-1)]?.title);
  }
  window.addEventListener("scroll", followScroll, {passive:true});
  window.addEventListener("resize", followScroll);
  followScroll();

  picker.onclose = () => {
    searchArt.disconnect();
    matches.replaceChildren();
    menu.setAttribute("aria-expanded","false");
    sort.setAttribute("aria-expanded","false");
  };
  function openPicker(searching) {
    (searching ? menu : sort).setAttribute("aria-expanded","true");
    picker.querySelector("h2").textContent = searching ? "Поиск" : "Цена кейса";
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

  // Snap both handles to prices that exist in the catalog.
  const sorted = boxes.slice();
  let steps = [], last, full, selected, draft, descending = false, draftOrder;
  const presets = [[0,0],[1,99],[100,499],[500,999],[1000,Infinity]];
  const rail = prices.querySelector(".cases-range");
  const handles = [...rail.querySelectorAll("input")];
  const previews = prices.querySelectorAll(".cases-bounds strong");
  const reset = prices.querySelector(".cases-reset");
  const amount = n => ShadropCurrency.precisePrice(n,"catalog");
  const inPriceRange = (box,[low,high]) => box.price == null ? !low && high === last : steps[low] <= box.price && box.price <= steps[high];

  function priceText(text) {
    const label = element("span",text);
    const icon = new Image();
    icon.src = ShadropCurrency.icon();
    icon.alt = ShadropCurrency.name;
    label.append(icon);
    return label;
  }
  function presetLabel(i) {
    if (i === 0) return "Бесплатно";
    if (i === 1) return priceText("До " + amount(presets[i+1][0]));
    if (i === presets.length - 1) return priceText("От " + amount(presets[i][0]));
    return priceText(amount(presets[i][0]) + " – " + amount(presets[i+1][0]));
  }
  const shortcuts = presets.map(([min,max],i) => {
    const item = {i,min,max};
    item.btn = button("", () => {
      draft = [item.low,item.high];
      renderPrices();
    });
    bands.append(item.btn);
    return item;
  });
  function indexPrices() {
    const old = steps;
    sorted.sort((a,b) => a.price - b.price);
    steps = [...new Set(sorted.map(box => box.price).filter(n => n != null))];
    last = steps.length - 1;
    full = [0,last];
    const remap = range => {
      if (!range) return full;
      const lo = steps.findIndex(n => n >= old[range[0]]);
      const hi = steps.findLastIndex(n => n <= old[range[1]]);
      return lo < 0 || hi < lo ? full : [lo,hi];
    };
    selected = remap(selected);
    draft = remap(draft);
    for (const handle of handles) handle.max = last;
    for (const item of shortcuts) {
      item.low = steps.findIndex(n => n >= item.min);
      item.high = steps.findLastIndex(n => n <= item.max);
      item.btn.hidden = item.low < 0 || item.low > item.high;
    }
  }
  indexPrices();
  function renderPrices() {
    const list = sorted.filter(box => box.price != null && inPriceRange(box,draft));
    handles.forEach((handle,i) => {
      const box = i ? list.at(-1) : list[0];
      handle.value = draft[i];
      handle.setAttribute("aria-valuetext",amount(box.price) + " " + ShadropCurrency.name);
      const preview = previews[i];
      if (preview.dataset.case !== box.id) {
        preview.dataset.case = box.id;
        preview.parentElement.querySelector(".case-art")?.remove();
        preview.parentElement.prepend(window.shadropCaseArt(box));
      }
      preview.replaceChildren(priceText(amount(box.price)));
    });
    rail.style.setProperty("--low",draft[0] / (last || 1));
    rail.style.setProperty("--high",1 - draft[1] / (last || 1));
    for (const {btn,low,high} of shortcuts) {
      btn.setAttribute("aria-pressed",String(draft[0] === low && draft[1] === high));
    }
    [...order.children].forEach((btn,i) => btn.setAttribute("aria-pressed",String(!!i === draftOrder)));
    apply.textContent = "Показать " + caseCount(list.length);
    reset.disabled = !draft[0] && draft[1] === last && !draftOrder;
  }
  function moveHandle(i,n) {
    draft[i] = i ? Math.max(draft[0],n) : Math.min(draft[1],n);
    renderPrices();
  }
  handles.forEach((handle,i) => {
    handle.oninput = () => moveHandle(i,handle.valueAsNumber);
  });
  // Taps between the two native thumbs move the closer one.
  rail.onpointerdown = e => {
    if (handles.includes(e.target) || !e.isPrimary || e.button !== 0) return;
    const rect = rail.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const width = rect.width - 48;
    const i = x > 24 + width * (draft[0] + draft[1]) / (2 * (last || 1)) ? 1 : 0;
    const pos = (x - 12 - i * 24) / width;
    moveHandle(i,Math.round(Math.max(0,Math.min(1,pos)) * last));
  };
  function updatePrice() {
    const [a,b] = selected;
    clear.hidden = !a && b === last;
    if (!clear.hidden) {
      const lo = amount(steps[a]), hi = amount(steps[b]);
      const text = a === b ? lo : !a ? "До " + hi : b === last ? "От " + lo : lo + " – " + hi;
      clear.replaceChildren(!b ? "Бесплатно" : priceText(text)," ×");
    }
    for (const {btn,i} of shortcuts) btn.replaceChildren(presetLabel(i));
    if (picker.open && !prices.hidden) renderPrices();
  }
  function setPrice(range, reverse, navigate = true) {
    selected = range;
    descending = reverse;
    for (const section of sections) {
      const {title, grid, filter, more} = section;
      const cards = [...grid.querySelectorAll(".case-card")];
      const box = card => window.SHADROP_CASES[card.dataset.case];
      if (navigate) {
        grid.append(...cards.sort((a,b) => (box(a).price - box(b).price) * (descending ? -1 : 1)));
        more.setAttribute("aria-expanded", "false");
      }
      for (const card of cards) card.hidden = !inPriceRange(box(card),range);
      section.cards = cards.filter(card => !card.hidden);
      title.hidden = grid.hidden = filter.hidden = !section.cards.length;
      showSection(section);
    }
    updatePrice();
    fadeEdges();
    if (navigate) jump(sections.find(s => !s.title.hidden).title);
  }
  sort.onclick = () => {
    draft = [...selected];
    draftOrder = descending;
    updatePrice();
    renderPrices();
    openPicker(false);
  };
  reset.onclick = () => { draft = [...full]; draftOrder = false; renderPrices(); };
  [...order.children].forEach((btn,i) => btn.onclick = () => { draftOrder = !!i; renderPrices(); });
  apply.onclick = () => { picker.close(); setPrice(draft, draftOrder); };
  clear.onclick = () => setPrice(full,descending);
  document.addEventListener("currency:changed", updatePrice);
  document.addEventListener("rates:updated", updatePrice);
  document.addEventListener("cases:quoted", () => {
    indexPrices();
    for (const card of page.querySelectorAll('[data-theme="change"] .case-card')) {
      card.querySelector(".case-card__price").replaceChildren(priceTag(window.SHADROP_CASES[card.dataset.case]));
    }
    setPrice(selected,descending,false);
    if (picker.open && !search.hidden) findCases();
    followScroll();
  });

  const searchArt=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!target.isConnected)continue;
      searchArt.unobserve(target);
      target.replaceWith(window.shadropCaseArt(window.SHADROP_CASES[target.dataset.preview],true));
    }
  },{root:matches,rootMargin:"180px 0px"});
  function showCases(list) {
    const rows = element("div");
    rows.className = "cases-found";
    for (const box of list) {
      const row = button("", () => {
        picker.close();
        window.openShadropCase(box.id);
      });
      const slot=element("span");
      slot.style.aspectRatio="1";
      slot.dataset.preview=box.id;
      searchArt.observe(slot);
      row.append(slot, element("b",box.name),
        priceTag(box));
      rows.append(row);
    }
    matches.append(rows);
  }
  const aliases = {
    "Teddy Bear":"мишка медведь", "Gift Box":"подарок коробка", "Birthday Cake":"торт", Champagne:"шампанское",
    Trophy:"кубок", Diamond:"алмаз", Heart:"сердце", Rocket:"ракета",
    Rose:"роза", "Diamond Ring":"кольцо"
  };
  const searchNames = {
    blocks:"майнкрафт", arena:"мортал комбат mk", strike:"кс кс2 cs2 cs 2 counter strike",
    vicecity:"гта вайс сити", ancients:"дота дота 2", nightcity:"киберпанк",
    matrix:"matrix", titanic:"titanic", stellar:"interstellar", dune:"dune",
    thrones:"game of thrones", chemistry:"breaking bad", squid:"squid game",
    signals:"stranger things", voyage:"ван пис one piece", shinobi:"naruto",
    needforspeed:"нфс nfs нид фор спид", stardust:"старфилд", raid:"escape from tarkov eft",
    addams:"wednesday уэнсдей венсдей", blinders:"peaky blinders", wolfhunt:"witcher", darktime:"dark",
    jurassic:"jurassic park", rewind:"back to the future", secretagent:"джеймс бонд james bond", kpop:"к-поп кпоп kpop"
  };
  const normalized = s => s.toLowerCase().replaceAll("ё","е").trim();
  const plural = new Intl.PluralRules("ru");
  const caseCount = n => n + " " + ({one:"кейс",few:"кейса",many:"кейсов"})[plural.select(n)];
  const popular = [...gifts.values()].sort((a,b) => b.boxes.size - a.boxes.size);
  function findCases() {
    const query = normalized(input.value);
    const found = text => normalized(text).includes(query);
    searchArt.disconnect();
    matches.replaceChildren();
    matches.scrollTop = 0;
    const themes = element("div");
    themes.className = "cases-topics";
    for (const {group,title} of sections) {
      if (found(group.name) || (group.id === "telegram" && found("телеграм"))) themes.append(button(group.name, () => {
        picker.close();
        if (title.hidden) setPrice(full, descending);
        jump(title);
      }));
    }
    if (themes.childElementCount) matches.append(element("h3","Разделы"), themes);
    if (query) {
      const list = boxes.filter(box => found(box.name) || found(searchNames[box.id] || ""));
      if (list.length) {
        matches.append(element("h3","Кейсы"));
        showCases(list);
      }
    }
    const grid = element("div");
    grid.className = "cases-gifts";
    for (const gift of popular) {
      const byName = found(gift.name) || found(aliases[gift.name] || "");
      const list = byName ? [...gift.boxes] : [...gift.boxes].filter(box => box.rewards.some(r => r.collection === gift.name && found(r.name)));
      if (!list.length) continue;
      const tile = button("", () => {
        const back = button("‹  " + gift.name, findCases);
        back.className = "cases-return";
        searchArt.disconnect();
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
