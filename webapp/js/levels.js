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

  function render(root) {
    const page = root.matches(".levels-page") ? root : root.querySelector(".levels-page");
    const profile = page.closest(".player-profile");
    const find = selector => page.querySelector(selector);
    find("[data-number]").textContent = level;
    find("[data-title]").textContent = "Уровень " + level;
    find("[data-next]").textContent = level === cap ? "Максимальный уровень" : "До уровня " + (level+1);
    find("[data-points]").textContent = level === cap ? "MAX" : (goal-xp) + " XP";
    find("[data-unlocked]").textContent = available().length + " / " + frames.length;
    find("[data-xp-cost]").textContent = starsPerXP;
    progress(page);
    const grid = find(".lv-grid");
    grid.replaceChildren();
    for (const [start,id,name] of frames) {
      const button = find("template").content.firstElementChild.cloneNode(true);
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
    if (!gained) return;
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
