(() => {
  "use strict";

  // Standalone preview. No wallet, inventory, or game events mutate these values.
  const prizes = {
    bear: ["Мишка", "5170233102089322756"], heart: ["Сердце", "5170145012310081615"],
    gift: ["Подарок", "5170250947678437525"], rose: ["Роза", "5168103777563050263"],
    cake: ["Торт", "5170144170496491616"], rocket: ["Ракета", "5170564780938756245"],
    cup: ["Кубок", "5168043875654172773"], gem: ["Алмаз", "5170521118301225164"],
    watch: ["Gold Band", "Gold_Band"], charm: ["Golden", "Golden"], cub: ["Golden Cub", "Golden_Cub"],
    bag: ["Rouge Royale", "Rouge_Royale"], king: ["The King", "The_King"]
  };
  // Seasonal turnover in stars, regular reward, Gold reward.
  const slots = [
    [100, 1, "bear"], [500, 3, "heart"], [1000, "bear", "gift"], [1500, 5, "rose"],
    [2000, "heart", "cake"], [3000, 10, 25], [4000, "gift", "rocket"], [5000, 15, "cup"],
    [6500, "rose", "gem"], [8000, 25, "watch"], [10000, "cake", 75], [12000, 35, "gem"],
    [14000, "rocket", 100], [16000, 40, "bag"], [18000, "cup", 150], [20000, 50, "charm"],
    [22500, "gem", 200], [25000, 75, "king"], [27500, 100, 250], [30000, "watch", "cub"]
  ];
  const max = slots.at(-1)[0];
  const day = 86400000;
  const star = '<img class="sp-star" src="assets/icons/telegram-star.png" alt="⭐">';
  const crown = '<img src="assets/icons/pass-crown.svg?v=2" alt="">';
  const lock = '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
  const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>';
  const fmt = n => n.toLocaleString("ru-RU");
  const amount = n => fmt(n) + " " + star;
  const initial = () => ({turnover:1250, level:6, end:Date.now()+30*day, taken:new Set()});
  let state=initial(), root, rail, timer;
  const find = sel => root.querySelector(sel);
  const completed = () => slots.filter(([goal])=>state.turnover>=goal).length;
  const expired = () => Date.now() >= state.end;
  const cards = () => rail.querySelectorAll(".sp-prize");
  const ready = card => !expired() && Number(card.dataset.slot)<completed()
    && (card.dataset.lane==="1" || state.level>=7) && !state.taken.has(card.value);

  function reward(item) {
    if (typeof item==="number") return {name:fmt(item)+" ⭐", src:"assets/icons/telegram-star.png"};
    const [name, id]=prizes[item];
    const src=/^\d+$/.test(id) ? "catalog_export/Gift_"+id+"/base.webp" : "assets/bonuses/"+id+".webp";
    return {name,src};
  }

  function buildTrack() {
    function card(i,lane) {
      const item=slots[i][lane], {name,src}=reward(item);
      const label=typeof item==="number" ? amount(item) : name;
      return `<button type="button" class="sp-prize" value="${i}.${lane}" data-slot="${i}" data-lane="${lane}">
        <img class="sp-art" loading="lazy" src="${src}" alt=""><span>${label}</span><small></small>
      </button>`;
    }
    rail.innerHTML=slots.map(([goal],i)=>`<div class="sp-column">
      <div class="sp-stop"><strong>${i+1}</strong><span>${amount(goal)}</span></div>
      ${card(i,1)}
      ${card(i,2)}
    </div>`).join("");
  }

  function watchClock(display) {
    clearInterval(timer);
    if(!display) return;
    if(expired()) {
      display.textContent="Сезон завершён";
      return;
    }
    display.innerHTML=["дн","ч","мин","сек"].map(unit=>`<span><b></b>${unit}</span>`).join("");
    const fields=display.querySelectorAll("b");
    function tick() {
      const ms=state.end-Date.now();
      if(ms<=0) {
        if(display.closest(".sp-page")) paint();
        else watchClock(display);
        return;
      }
      const values=[Math.floor(ms/day),Math.floor(ms/3600000%24),Math.floor(ms/60000%60),Math.floor(ms/1000%60)];
      fields.forEach((field,i)=>{
        const value=String(values[i]).padStart(2,"0");
        if(field.textContent!==value) field.textContent=value;
      });
    }
    timer=setInterval(tick,1000);
    tick();
  }

  function paint() {
    watchClock(find(".sp-clock"));
    const count=completed(), next=slots[count]?.[0], from=count ? slots[count-1][0] : 0;
    const percent=next ? (state.turnover-from)/(next-from)*100 : 100;
    find(".sp-level").textContent="Ур. "+state.level;
    find(".sp-total").innerHTML=amount(state.turnover);
    find(".sp-next").innerHTML=expired() ? "Сезон завершён" : next ?
      "До слота "+(count+1)+" ещё "+amount(next-state.turnover) : "Все слоты открыты";
    find(".sp-fill").style.width=percent+"%";
    find(".sp-count").textContent=count+" / "+slots.length;
    find(".sp-gold-state").textContent=state.level>=7 ? "Обе дорожки доступны" : "Золотая дорожка с 7-го уровня";
    find(".sp-add").disabled=expired() || count===slots.length;
    Array.from(rail.children).forEach((el,i)=>{
      el.classList.toggle("sp-reached",i<count);
      el.classList.toggle("sp-next-stop",i===count && !expired());
      el.style.setProperty("--progress", (i<count ? 100 : i===count ? percent : 0)+"%");
    });
    let pending=0;
    for(const card of cards()) {
      const {slot,lane}=card.dataset;
      const taken=state.taken.has(card.value), available=ready(card);
      if(available) pending++;
      card.classList.toggle("sp-ready",available);
      card.classList.toggle("sp-taken",taken);
      const status=taken ? "Получено" : expired() ? "Завершён" : available ? "Забрать" :
        lane==="2" && state.level<7 ? "С 7 уровня" : "Закрыто";
      card.querySelector("small").innerHTML=(!taken && !available ? lock : "")+status;
      card.setAttribute("aria-label",`Слот ${Number(slot)+1}, ${lane==="1"?"для всех":"Золото"}, ${reward(slots[slot][lane]).name}. ${status}`);
    }
    const all=find(".sp-all");
    all.hidden=!pending;
    all.textContent="Забрать все · "+pending;
    arrows();
  }

  function arrows() {
    find(".sp-left").disabled=rail.scrollLeft<2;
    find(".sp-right").disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2;
  }
  function scrollToSlot(i) {
    const column=rail.children[Math.max(0,Math.min(i,slots.length-1))];
    rail.scrollTo({left:column.offsetLeft-rail.firstElementChild.offsetLeft,
      behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }

  function showDetails(card) {
    const {slot,lane}=card.dataset;
    const [goal]=slots[slot], prize=reward(slots[slot][lane]);
    const d=GameTools.sheet("Слот "+(Number(slot)+1));
    const taken=state.taken.has(card.value);
    const note=taken ? "Уже получено в превью" : expired() ? "Сезон завершён" :
      [lane==="2" && state.level<7 ? "Нужен ранг «Золото» с 7-го уровня." : "",
      goal>state.turnover ? "Осталось набрать "+amount(goal-state.turnover)+" оборота." : ""].join(" ");
    d.insertAdjacentHTML("beforeend",`<section class="sp-detail">
      <img width="92" height="92" src="${prize.src}" alt=""><h3>${prize.name}</h3>
      <p>${lane==="1"?"Для всех":"Золото"} · ${amount(goal)} оборота</p>
      <p>${note}</p></section><p>Превью без начислений. Баланс и инвентарь не изменятся.</p>`);
    if(ready(card)) {
      d.insertAdjacentHTML("beforeend",'<button class="game-check primary-action">Забрать в превью</button>');
      d.querySelector(".game-check").onclick=()=>{ collect([card]); d.close(); };
    }
    d.showModal();
  }
  function collect(list) {
    for(const card of list) if(ready(card)) state.taken.add(card.value);
    paint();
    GameTools.tap("tick");
  }

  function settings() {
    const d=GameTools.sheet("Настроить превью");
    d.insertAdjacentHTML("beforeend",`<p>Пробные значения до перезагрузки страницы. Без ставок и реальных наград.</p>
      <section class="sp-settings">
        <label>Оборот <output></output><input type="range" min="0" max="${max}" step="50" value="${state.turnover}"></label>
        <label>Уровень <output></output><input type="range" min="1" max="10" value="${state.level}"></label>
        <label>День сезона <output></output><input type="range" min="1" max="31" value="${Math.min(31,31-Math.ceil((state.end-Date.now())/day))}"></label>
      </section>
      <button class="game-check primary-action">Применить</button>
      <button class="sp-reset">Начать превью заново</button>`);
    const [sum,level,date]=d.querySelectorAll("input");
    const startDay=+date.value;
    d.oninput=()=>{
      sum.previousElementSibling.innerHTML=amount(+sum.value);
      level.previousElementSibling.textContent=level.value+(+level.value>=7?" · Золото":"");
      date.previousElementSibling.textContent=+date.value>30 ? "Завершён" : date.value+" / 30";
    };
    d.oninput();
    d.querySelector(".game-check").onclick=()=>{
      const moved=state.turnover!==+sum.value;
      state.turnover=+sum.value;
      state.level=+level.value;
      if(startDay!==+date.value) state.end=Date.now()+(31-Number(date.value))*day;
      d.close();
      paint();
      if(moved) scrollToSlot(completed()-1);
    };
    d.querySelector(".sp-reset").onclick=()=>{
      state=initial();
      d.close();
      paint();
      scrollToSlot(0);
    };
    d.showModal();
  }
  function rules() {
    const d=GameTools.sheet("Как работает пасс");
    d.insertAdjacentHTML("beforeend",`<section><b>30 дней на сезон</b>
      <p>Оборот — сумма ставок в играх за сезон. Например, ставка в 100 ⭐ добавляет 100 ⭐ к обороту независимо от результата. Выигрыши и отменённые ставки не учитываются.</p>
      <b>Один слот, две награды</b><p>Достигни суммы под номером слота. Верхнюю награду может забрать каждый. С 7-го уровня SHADROP доступны и золотые награды за все пройденные слоты сезона.</p>
      <b>До конца сезона</b><p>Каждую награду можно забрать один раз. После завершения сезона выдача закрывается.</p></section>
      <p>Это превью. Для проверки меняй оборот и уровень в настройках пасса. Реальные игры на него не влияют.</p>`);
    d.showModal();
  }

  function mount() {
    root.className="sp-page";
    root.innerHTML=`
      <header class="sp-hero">
        <div class="sp-season">${crown} SHADROP PASS <span>Сезон 01</span></div>
        <div class="sp-tools">
          <div class="sp-clock" role="timer" aria-label="До конца сезона"></div>
          <button class="sp-info" aria-label="Как работает пасс">?</button>
        </div>
        <h1><img src="assets/icons/pass-coast-title.webp" alt="Золотой берег" width="880" height="451"></h1>
        <p>Сезон длится 30 дней. Оборот в играх открывает до ${slots.length} слотов с наградами.</p>
        <div class="sp-unlock">${crown}<span class="sp-gold-state"></span></div>
        <div class="sp-progress">
          <div><span>Оборот за сезон</span><strong class="sp-total"></strong></div>
          <div class="sp-track"><i class="sp-fill"></i></div>
          <div><span class="sp-next"></span><span class="sp-level"></span></div>
        </div>
      </header>
      <div class="sp-preview">
        <div><strong>Превью</strong><span>Без начислений</span></div>
        <button class="sp-add" aria-label="Добавить 500 звёзд к обороту в превью">+500 ${star} оборота</button>
        <button class="sp-config" aria-label="Настроить превью"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg><span>Настроить</span></button>
      </div>
      <div class="sp-heading"><h2>Награды</h2><span class="sp-count" aria-live="polite"></span>
        <button class="sp-all primary-action"></button>
        <button class="sp-left" aria-label="Предыдущие слоты">${arrow}</button><button class="sp-right" aria-label="Следующие слоты">${arrow}</button>
      </div>
      <div class="sp-board">
        <div class="sp-key">
          <button class="sp-current" aria-label="К текущему слоту" title="К текущему слоту">${arrow}</button>
          <div><img src="assets/bonuses/Daily_Gift.webp" alt=""><span>Для всех</span></div>
          <div>${crown}<span>Золото</span></div>
        </div>
        <div class="sp-rail" role="region" aria-label="Слоты сезона" tabindex="0"></div>
      </div>`;
    rail=find(".sp-rail");
    buildTrack();
    rail.onscroll=arrows;
    rail.onclick=e=>{
      const card=e.target.closest(".sp-prize");
      if(card) showDetails(card);
    };
    find(".sp-info").onclick=rules;
    find(".sp-config").onclick=settings;
    find(".sp-add").onclick=()=>{
      if(expired())return paint();
      state.turnover=Math.min(max,state.turnover+500);
      paint();
      scrollToSlot(completed()-1);
    };
    find(".sp-all").onclick=()=>collect(cards());
    find(".sp-current").onclick=()=>scrollToSlot(completed()-1);
    for(const direction of [-1,1]) {
      find(direction===1?".sp-right":".sp-left").onclick=()=>{
        const step=rail.children[1].offsetLeft-rail.children[0].offsetLeft;
        scrollToSlot(Math.round(rail.scrollLeft/step)+direction*Math.max(1,Math.floor(rail.clientWidth/step)-1));
      };
    }
    new ResizeObserver(arrows).observe(rail);
  }

  const bannerClock=document.querySelector(".sp-banner .sp-clock");
  watchClock(bannerClock);
  document.addEventListener("game:page",({detail})=>watchClock(detail==="games" ? bannerClock : null));
  window.showPass=page=>{
    root=page;
    if(!root.firstElementChild) mount();
    paint();
  };
})();
