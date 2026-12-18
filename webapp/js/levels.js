(() => {
  "use strict";
  const cap = 999;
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
    badge.toggleAttribute("data-wide", level >= 100);
    profile.querySelector(".pf-home .player-avatar").dataset.tier = selected()[1];
    profile.querySelector(".player-level__current").textContent = "Уровень " + level;
    profile.querySelector(".player-level__xp-total").textContent = level === cap ? "Макс." : ShadropWallet.value(xp) + "/" + ShadropWallet.value(goal);
    progress(profile.querySelector(".pf-home"));
  }

  const colors = ["#c2d2e8","#58baff","#ffd34d","#c28aff","#ff6482","#43e8ad","#ff9045","#8ff4ff","#f0a3ff"];
  const tier = n => frames.findLastIndex(([start]) => start<=n);
  const daily=[25,40,60,80,100,150,200,300,500];
  const shapes=[
    "30,10 70,10 90,30 90,70 70,90 30,90 10,70 10,30",
    "50,9 90,25 85,68 50,91 15,68 10,25",
    "50,8 92,50 50,92 8,50",
    "9,18 31,34 50,10 69,34 91,18 80,84 20,84",
    "27,12 73,12 92,40 50,90 8,40",
    "50,8 67,22 90,20 84,66 50,92 16,66 10,20 33,22",
    "50,8 65,22 85,15 80,35 92,50 80,65 85,85 65,78 50,92 35,78 15,85 20,65 8,50 20,35 15,15 35,22",
    "8,22 29,30 50,8 71,30 92,22 80,58 86,66 50,92 14,66 20,58",
    "8,16 30,31 50,8 70,31 92,16 82,78 50,91 18,78"
  ];
  const outlines=shapes.map(shape=>{
    const points=shape.split(" ").map(pair=>pair.split(",").map(Number));
    return points.map(([x,y],i)=>{
      function inset([a,b]) {
        const t=Math.min(.12,4/Math.hypot(a-x,b-y));
        return [x+(a-x)*t,y+(b-y)*t].join(",");
      }
      const before=inset(points.at(i-1));
      const after=inset(points[(i+1)%points.length]);
      return (i?"L":"M")+before+" Q"+x+","+y+" "+after;
    }).join(" ")+" Z";
  });
  function styleBadge(el,n) {
    const i=tier(n);
    el.dataset.rank=frames[i][1];
    el.style.setProperty("--rank",colors[i]);
    el.closest(".lv-summary,.player-level")?.style.setProperty("--rank",colors[i]);
    el.innerHTML='<svg aria-hidden="true" viewBox="0 0 100 100"><path d="'+outlines[i]+'"/><text x="50" y="'+([3,8].includes(i)?69:62)+'" font-size="'+(n>=100?29:n>=10?36:41)+'">'+n+'</text></svg>';
  }

  const fmt=n=>n.toLocaleString("ru-RU");
  function threshold(n) {
    const k=n-1;
    return 100*k*k+Math.floor(19900*k*(k-1)/9702);
  }
  function updateSpent(value) {
    spent=Math.min(threshold(cap),value);
    level=1;
    while(level<cap && spent>=threshold(level+1)) level++;
    goal=threshold(level+1)-threshold(level);
    xp=level===cap ? goal : spent-threshold(level);
  }
  let spent=0,nextAt=0,offset=0,busy=false,timer;
  const key=()=>"shadrop.levels."+(ShadropBalance.getUser()?.id || window.Telegram?.WebApp?.initDataUnsafe?.user?.id || "local");
  function save() {
    try { localStorage.setItem(key(),JSON.stringify({nextAt})); } catch {}
  }
  function restore() {
    try { return JSON.parse(localStorage.getItem(key())) || {}; } catch { return {}; }
  }
  document.addEventListener("wallet:ready",()=>{
    if (!ShadropBalance.local) return;
    nextAt=restore().nextAt||0;
    refresh(level);
  });
  document.addEventListener("levels:sync",({detail})=>{
    const changed=nextAt!==detail.nextAt;
    nextAt=detail.nextAt;
    offset=detail.now-Date.now();
    if(changed) refresh(level);
  });
  const remaining=()=>Math.max(0,Math.ceil((nextAt-Date.now()-offset)/1000));
  async function claim(page) {
    if(busy || remaining()) return;
    busy=true;
    const note=page.querySelector(".lv-feedback");
    note.textContent="";
    rewards(page);
    try {
      const amount=daily[tier(level)];
      if(ShadropBalance.local) {
        if(restore().nextAt>Date.now()) throw Error("Обнови страницу для проверки награды");
        await ShadropBalance.operate("credit",amount);
        nextAt=Date.now()+86400000;
        save();
        rewards(page);
      } else await ShadropBalance.operate("level_reward",amount,{demo_turnover:spent});
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const card=page.querySelector(".lv-prize.current");
        card?.animate([{filter:"brightness(1.7)",transform:"scale(.92)"},{transform:"scale(1.04)"},{transform:"scale(1)"}],{duration:480});
        for(let i=0;card && i<10;i++){
          const star=new Image();
          star.src="assets/icons/telegram-star.png";
          star.className="lv-spark";
          star.alt="";
          card.append(star);
          const angle=i*Math.PI/5;
          star.animate([{opacity:1},{transform:"translate("+Math.cos(angle)*55+"px,"+(Math.sin(angle)*46-28)+"px) scale(.3)",opacity:0}],{duration:650,easing:"ease-out"}).onfinish=()=>star.remove();
        }
      }
    } catch(error) { note.textContent=error.message; }
    finally { busy=false; if(!remaining()) rewards(page); }
  }

  function rewards(page) {
    const find=s=>page.querySelector(s);
    const grid=find(".lv-prizes"), dialog=find("dialog");
    function popup(title,body,n) {
      const header=dialog.querySelector("strong");
      header.replaceChildren();
      if(n) {
        const badge=document.createElement("span");
        badge.className="lv-badge";
        styleBadge(badge,n);
        header.append(badge);
      }
      header.append(title);
      dialog.querySelector("p").replaceChildren(...[].concat(body));
      dialog.showModal();
    }
    dialog.querySelector("button").onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    find(".lv-info").onclick=()=>popup("Как получить награды?",
      "В тестовом режиме уровень сбрасывается при перезагрузке. Ставки и платные открытия кейсов увеличивают оборот. Для уровня 2 нужно "+ShadropWallet.label(100)+", для уровня 100 — "+ShadropWallet.label(1000000)+".\n\nРаз в 24 часа можно получить тестовую награду за свой текущий ранг. Рамки открываются автоматически. После уровня 100 награда и значок остаются прежними до уровня 999.");
    const current=tier(level);
    let start=+grid.dataset.level===level ? +grid.dataset.start : Math.max(0,current-1);
    grid.dataset.level=level;
    function draw(value) {
      start=Math.min(frames.length-3,Math.max(0,value));
      grid.dataset.start=start;
      find("[data-prev]").disabled=start===0;
      find("[data-next-bonus]").disabled=start===frames.length-3;
      grid.replaceChildren();
      for(let i=start;i<start+3;i++){
        const [n,,name]=frames[i];
        const card=find("[data-bonus-card]").content.firstElementChild.cloneNode(true);
        card.classList.toggle("current",current===i);
        card.style.setProperty("--rank",colors[i]);
        const end=(frames[i+1]?.[0]||1000)-1;
        card.querySelector("small").textContent="Ур. "+n+"–"+end;
        ShadropWallet.bind(card.querySelector("strong"),daily[i],"+");
        card.dataset.index=i;
        card.querySelector(".lv-action").textContent=i<current?"Пройдено":"Закрыто";
        card.setAttribute("aria-label",name+" · уровни "+n+"–"+end+" · "+ShadropWallet.label(daily[i]));
        card.querySelector(".lv-detail").onclick=()=>popup(name,["Уровни "+n+"–"+end+" · ",window.ShadropProfileData.price(daily[i])," в день\nРамка и значок «"+name+"»\n\n",(i===current?"Твой текущий ранг":i<current?"Ранг пройден":["До открытия ещё ",window.ShadropProfileData.price(threshold(n)-spent)," оборота"])].flat(),n);
        const action=card.querySelector(".lv-action");
        action.onclick=i===current ? ()=>claim(page) : card.querySelector(".lv-detail").onclick;
        grid.append(card);
      }
      updateButton();
    }
    find("[data-prev]").onclick=()=>draw(start-3);
    find("[data-next-bonus]").onclick=()=>draw(start+3);
    let x,y;
    grid.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY;};
    grid.ontouchend=e=>{
      const dx=x-e.changedTouches[0].clientX;
      if(Math.abs(dx)>32 && Math.abs(dx)>Math.abs(y-e.changedTouches[0].clientY)) draw(start+Math.sign(dx)*3);
    };
    draw(start);
    clearInterval(timer);
    function updateButton(){
      const button=grid.querySelector(".current .lv-action");
      if(!button) return;
      const t=remaining();
      button.disabled=busy||!!t;
      button.textContent=t?[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(v=>String(v).padStart(2,"0")).join(":"):busy?"…":"Получить";
      button.setAttribute("aria-label",t?"До награды "+button.textContent:"Получить "+ShadropWallet.label(daily[current]));
    }
    function tick(){
      updateButton();
      if(!remaining() || !page.isConnected) clearInterval(timer);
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
    const left = Math.max(0,goal-xp);
    find(".lv-xp").replaceChildren(level === cap ? "MAX" : window.ShadropProfileData.price(spent));
    const points = find("[data-points]");
    points.replaceChildren();
    if (level < cap) points.append("Ещё ",window.ShadropProfileData.price(left));
    rewards(page);
    find("[data-unlocked]").textContent = available().length + " / " + frames.length;

    progress(page);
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
    updateSpent(spent+stake);
    refresh(previous);
  }
  document.addEventListener("upgrade:completed", awardXP);
  document.addEventListener("case:completed", awardXP);

  window.ShadropLevels = {render,paint};
})();
