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
    styleBadge(badge,level);
    badge.toggleAttribute("data-wide", level === cap);
    profile.querySelector(".pf-home .player-avatar").dataset.tier = selected()[1];
    profile.querySelector(".player-level__current").textContent = "Уровень " + level;
    profile.querySelector(".player-level__xp-total").textContent = level === cap ? "Макс." : xp + "/" + goal;
    progress(profile.querySelector(".pf-home"));
  }

  const colors = ["#c2d2e8","#58baff","#ffd34d","#c28aff","#ff6482","#43e8ad","#ff9045","#8ff4ff","#f0a3ff"];
  const tier = n => frames.findLastIndex(([start]) => start<=n);
  function styleBadge(el,n) {
    const i = tier(n);
    el.textContent = n;
    el.dataset.rank = frames[i][1];
    el.style.setProperty("--rank",colors[i]);
    el.closest(".lv-summary,.player-level")?.style.setProperty("--rank",colors[i]);
  }

  let claimed=1, nextAt=0, offset=0, busy=false, timer, initialized=false;
  const key = () => "shadrop.levels." + (ShadropBalance.getUser()?.id || window.Telegram?.WebApp?.initDataUnsafe?.user?.id || "local");
  function save() {
    try {
      localStorage.setItem(key(),JSON.stringify({choice,level,xp,remainder,claimed,nextAt}));
    } catch {}
  }
  function restore() {
    try { return JSON.parse(localStorage.getItem(key())) || {}; } catch { return {}; }
  }
  document.addEventListener("wallet:ready",()=>{
    if (!ShadropBalance.local) return;
    const data=restore();
    if (data.level) {
      ({level,xp,remainder,choice,claimed,nextAt}=data);
      refresh(level);
    }
  });
  document.addEventListener("levels:sync",({detail})=>{
    const previous=level;
    if (!initialized) choice=restore().choice;
    level=1+Math.floor(detail.spent/1000);
    xp=level===cap ? goal : Math.floor(detail.spent/10)%100;
    remainder=detail.spent%10;
    claimed=detail.claimed;
    nextAt=detail.nextAt;
    offset=detail.now-Date.now();
    refresh(initialized ? previous : level);
    initialized=true;
  });
  const remaining=()=>Math.max(0,Math.ceil((nextAt-Date.now()-offset)/1000));
  const amount=n=>5*n;
  const stars=n=>amount(n)+" тестовых звёзд";
  async function claim(n,page) {
    if (busy || n!==claimed+1 || n>level || remaining()) return;
    busy=true;
    const note=page.querySelector(".lv-feedback");
    note.textContent="";
    rewards(page);
    try {
      if (ShadropBalance.local) {
        const last=restore();
        if (last.claimed>=n || last.nextAt>Date.now()) throw Error("Обнови страницу для проверки награды");
        await ShadropBalance.operate("credit",amount(n));
        claimed=n;
        nextAt=Date.now()+86400000;
        save();
      } else await ShadropBalance.operate("level_reward",n);
      note.textContent="На тестовый баланс зачислено "+stars(n);
    } catch(error) { note.textContent=error.message; }
    finally {
      busy=false;
      const active=document.querySelector(".levels-page");
      if (active) rewards(active);
    }
  }

  function rewards(page) {
    const find=s=>page.querySelector(s);
    const grid=find(".lv-prizes"), range=find("input[type=range]");
    const dialog=find("dialog"), clock=find(".lv-clock");
    function popup(title,body,n) {
      const header=dialog.querySelector("strong");
      header.replaceChildren();
      if (n) {
        const badge=document.createElement("span");
        badge.className="lv-badge";
        styleBadge(badge,n);
        header.append(badge);
      }
      header.append(title);
      dialog.querySelector("p").textContent=body;
      dialog.showModal();
    }
    dialog.querySelector("button").onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    find(".lv-info").onclick=()=>popup("Как получить награды?",
      "Каждые 10 звёзд в ставках и платных кейсах дают 1 XP. Для нового уровня нужно 100 XP.\n\nСо 2-го уровня забирай награды по порядку, по одной каждые 24 часа. Каждый раз получишь на 5 тестовых звёзд больше. Пропущенные награды сохраняются. Рамки открываются сразу.");
    const focus=()=>Math.min(cap-2,claimed);
    let start=Number(grid.dataset.start)||focus();
    function draw(value) {
      start=Math.min(cap-2,Math.max(1,value));
      grid.dataset.start=range.value=start;
      find("[data-prev]").disabled=start===1;
      find("[data-next-bonus]").disabled=start===cap-2;
      grid.replaceChildren();
      for(let n=start;n<start+3;n++) {
        const card=find("[data-bonus-card]").content.firstElementChild.cloneNode(true);
        const info=card.querySelector(".lv-detail"), action=card.querySelector(".lv-action");
        const [threshold,,name]=frames[tier(n)];
        const unlock=threshold===n;
        card.style.setProperty("--rank",colors[tier(n)]);
        info.querySelector("small").textContent="Ур. "+n+(unlock?" ✦":"");
        info.querySelector("strong").textContent=n===1 ? name : "+"+amount(n);
        const img=info.querySelector("img");
        if(n===1) {
          const badge=document.createElement("span");
          badge.className="lv-badge";
          styleBadge(badge,n);
          img.replaceWith(badge);
        } else img.src="assets/icons/telegram-star.png";
        const taken=n<=claimed, ready=n===claimed+1 && n<=level && !remaining() && !busy;
        const status=taken ? (n===1?"Открыто":"Получено") : n>level ? "Закрыто" :
          n>claimed+1 ? "В очереди" : busy ? "Получение…" : remaining() ? "Ожидание" : "Забрать";
        info.setAttribute("aria-label","Уровень "+n+" · Подробнее");
        info.onclick=()=>popup("Уровень "+n,
          (n===1?"Стартовый уровень.":"Награда — "+stars(n)+".")+
          "\n"+(unlock?"Новая рамка и значок":"Рамка и значок")+" «"+name+"»."+
          "\n\n"+(n>level?"До открытия ещё "+((n-level)*goal-xp)+" XP.":
          n>claimed+1?"Сначала забери награду за уровень "+(claimed+1)+".":ready?"Можно забрать сейчас.":status),n);
        action.textContent=status;
        action.setAttribute("aria-label",status+" · уровень "+n);
        action.onclick=ready ? ()=>claim(n,page) : info.onclick;
        card.classList.toggle("ready",ready);
        card.classList.toggle("taken",taken);
        grid.append(card);
      }
    }
    range.oninput=()=>draw(+range.value);
    find("[data-jump]").onclick=()=>draw(focus());
    find("[data-prev]").onclick=()=>draw(start-3);
    find("[data-next-bonus]").onclick=()=>draw(start+3);
    let x,y;
    grid.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY;};
    grid.ontouchend=e=>{
      const dx=x-e.changedTouches[0].clientX;
      if(Math.abs(dx)>35 && Math.abs(dx)>Math.abs(y-e.changedTouches[0].clientY))
        draw(start+Math.sign(dx)*3);
    };
    draw(start);
    clearInterval(timer);
    function tick(){
      const t=remaining();
      if(!page.isConnected || !t || claimed===cap) {
        clearInterval(timer);
        clock.textContent=claimed===cap?"Все награды получены":level>claimed?"Доступна награда за уровень "+(claimed+1):"Следующая награда на уровне "+(claimed+1);
        if(!t) draw(start);
        return;
      }
      clock.textContent="До следующей награды  "+[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(v=>String(v).padStart(2,"0")).join(":");
    }
    timer=setInterval(tick,1000);
    tick();
  }

  function render(root) {
    const page = root.matches(".levels-page") ? root : root.querySelector(".levels-page");
    const profile = page.closest(".player-profile");
    const find = selector => page.querySelector(selector);
    styleBadge(find("[data-number]"),level);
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
        save();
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
    save();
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

  function awardXP({detail,type:eventType}) {
    const stake = detail?.stake;
    if (level >= cap || !Number.isSafeInteger(stake) || stake <= 0) return;
    if (!ShadropBalance.local) {
      if (eventType === "case:completed") ShadropBalance.operate("case_xp",stake)
        .catch(error => alert("Не удалось начислить опыт. " + error.message));
      return;
    }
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
