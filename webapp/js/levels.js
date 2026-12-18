(() => {
  "use strict";
  const cap = 100;
  const starsPerXP = 10;
  let remainder = 0;
  const frames = [
    [1,"silver","Серебро"], [3,"blue","Лазурь"], [7,"gold","Золото"],
    [10,"violet","Аметист"], [20,"ruby","Рубин"], [35,"jade","Изумруд"],
    [50,"sun","Янтарь"], [75,"ice","Алмаз"], [100,"aurora","Сияние"]
  ];
  let level = 1, xp = 0, goal = 100, choice = null;
  const available = () => frames.filter(([start]) => start <= level);
  const selected = () => available().find(([,id]) => id === choice) || available().at(-1);

  function progress(root) {
    const track = root.querySelector(".player-level__track");
    track.setAttribute("aria-valuemax",goal);
    track.setAttribute("aria-valuenow",xp);
    track.firstElementChild.style.width = (xp / goal * 100) + "%";
  }

  function paint(profile) {
    if (!profile) return;
    const badge = profile.querySelector("#playerLevel");
    badge.textContent = level;
    badge.toggleAttribute("data-wide", level === cap);
    profile.querySelector(".pf-home .player-avatar").dataset.tier = selected()[1];
    profile.querySelector(".player-level__current").textContent = "Уровень " + level;
    profile.querySelector(".player-level__xp-total").textContent = level === cap ? "Макс." : xp + "/" + goal;
    progress(profile.querySelector(".pf-home"));
  }

  const received = new Set();
  const pending = new Set();
  const gifts = [
    ["5170145012310081615","Сердце"], ["5170233102089322756","Мишка"],
    ["5170250947678437525","Подарок"], ["5170144170496491616","Торт"],
    ["5168043875654172773","Кубок"], ["5170690322832818290","Кольцо"]
  ];

  function rewardFor(n) {
    if (n % 3 === 0 || n === cap) {
      const [id,name] = gifts[n === cap ? 5 : (n / 3 - 1) % gifts.length];
      return {id:"base_" + id, name, image:"catalog_export/Gift_" + id + "/base.webp"};
    }
    const stars = 10 + Math.floor(n / 5) * 5;
    return {stars, name:"+" + stars, image:"assets/icons/telegram-star.png"};
  }

  async function claim(n) {
    if (n < 2 || n > level || pending.has(n) || received.has(n)) return;
    pending.add(n);
    const reward = rewardFor(n);
    const notify = message => {
      const note = document.querySelector(".levels-page .lv-feedback");
      if (note) note.textContent = message;
    };
    try {
      if (reward.stars) {
        await window.ShadropBalance.operate("credit",reward.stars);
      } else {
        await window.ShadropGifts.load();
        const gift = window.ShadropGifts.getById(reward.id);
        if (!gift) throw new Error("Подарок недоступен. Попробуй позже.");
        const items = [{...gift,demoReward:true}, ...window.ShadropProfileData.state.items];
        document.dispatchEvent(new CustomEvent("profile:inventory",{detail:{items}}));
      }
      received.add(n);
      notify(reward.stars ? "Звёзды добавлены на тестовый баланс" : "Подарок добавлен в инвентарь");
    } catch (error) {
      notify(error.message);
    } finally {
      pending.delete(n);
      const page = document.querySelector(".levels-page");
      if (page) rewards(page);
    }
  }

  function rewards(page) {
    const grid = page.querySelector(".lv-prizes");
    const prev = page.querySelector("[data-prev]");
    const next = page.querySelector("[data-next-bonus]");
    let start = Number(grid.dataset.start) || Math.min(cap-2,Math.max(2,level-1));
    function draw() {
      grid.dataset.start = start;
      prev.disabled = start === 2;
      next.disabled = start === cap-2;
      grid.replaceChildren();
      for (let n=start; n<start+3; n++) {
        const card = page.querySelector("[data-bonus-card]").content.firstElementChild.cloneNode(true);
        const reward = rewardFor(n);
        const btn = card.querySelector("button");
        card.querySelector("small").textContent = "Ур. " + n;
        card.querySelector("img").src = reward.image;
        card.querySelector("strong").textContent = reward.name;
        const taken = received.has(n);
        btn.disabled = taken || n>level || pending.has(n);
        btn.textContent = taken ? "Получено" : n>level ? "Закрыто" : pending.has(n) ? "…" : "Забрать";
        btn.setAttribute("aria-label",btn.textContent + " · уровень " + n + " · " +
          (reward.stars ? reward.stars + " тестовых звёзд" : reward.name));
        card.classList.toggle("ready",!btn.disabled);
        card.classList.toggle("taken",taken);
        btn.onclick = () => { btn.disabled = true; btn.textContent = "…"; claim(n); };
        grid.append(card);
      }
    }
    prev.onclick = () => { start = Math.max(2,start-3); draw(); };
    next.onclick = () => { start = Math.min(cap-2,start+3); draw(); };
    draw();
  }

  function render(root) {
    const page = root.matches(".levels-page") ? root : root.querySelector(".levels-page");
    const profile = page.closest(".player-profile");
    const find = selector => page.querySelector(selector);
    find("[data-number]").textContent = level;
    find("[data-title]").textContent = "Уровень " + level;
    find("[data-next]").textContent = level === cap ? "Максимальный уровень" : "До уровня " + (level+1);
    const left = Math.max(0,(goal-xp)*starsPerXP - remainder);
    find(".lv-xp").textContent = level === cap ? "MAX" : xp + " / " + goal + " XP";
    const points = find("[data-points]");
    points.replaceChildren();
    if (level < cap) points.append("Ещё ",window.ShadropProfileData.price(left));
    rewards(page);
    find("[data-unlocked]").textContent = available().length + " / " + frames.length;

    progress(page);
    if (level < cap) find(".player-level__progress").style.width = ((xp + remainder/starsPerXP)/goal*100) + "%";
    const grid = find(".lv-grid");
    grid.replaceChildren();
    for (const [start,id,name] of frames) {
      const button = find("[data-frame-card]").content.firstElementChild.cloneNode(true);
      const avatar = profile.querySelector(".pf-home .player-avatar").cloneNode(true);
      avatar.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
      avatar.setAttribute("aria-hidden","true");
      avatar.dataset.tier = id;
      button.prepend(avatar);
      button.querySelector("strong").textContent = name;
      button.disabled = start > level;
      button.dataset.frame = id;
      button.onclick = () => {
        choice = id;
        paint(profile);
        sync();
      };
      grid.append(button);
    }
    function sync() {
      const [,active] = selected();
      grid.querySelectorAll("button").forEach((btn,i) => {
        const current = btn.dataset.frame === active;
        btn.setAttribute("aria-pressed",current);
        btn.querySelector("small").textContent = current ? "Выбрано" :
          btn.disabled ? "Ур. " + frames[i][0] : "Выбрать";
      });

    }
    sync();
  }

  function refresh(previous) {
    const profile = document.querySelector(".player-profile");
    paint(profile);
    const page = profile?.querySelector(".levels-page");
    if (page) render(page);
    if (level <= previous) return;
    const note = document.createElement("div");
    note.className = "lv-up";
    note.setAttribute("role","status");
    note.textContent = "Новый уровень · " + level;
    document.querySelector(".lv-up")?.remove();
    document.body.append(note);
    setTimeout(() => note.remove(),2400);
  }

  function awardXP({detail}) {
    const stake = detail?.stake;
    if (level >= cap || !Number.isSafeInteger(stake) || stake <= 0) return;
    const previous = level;
    remainder += stake % starsPerXP;
    const gained = Math.floor(stake / starsPerXP) + Math.floor(remainder / starsPerXP);
    remainder %= starsPerXP;
    if (!gained) { refresh(level); return; }
    xp += gained;
    level = Math.min(cap,level + Math.floor(xp / goal));
    xp = level === cap ? goal : xp % goal;
    refresh(previous);
  }
  document.addEventListener("upgrade:completed", awardXP);
  document.addEventListener("case:completed", awardXP);

  document.addEventListener("profile:level", ({detail}) => {
    if (!detail || ![detail.level,detail.goal,detail.xp].every(Number.isSafeInteger) ||
        detail.level < 1 || detail.level > cap || detail.goal < 1 || detail.xp < 0) return;
    remainder = 0;
    level = detail.level;
    goal = detail.goal;
    xp = level === cap ? goal : Math.min(detail.xp,goal);
    refresh(level);
  });
  window.ShadropLevels = {render,paint};
})();
