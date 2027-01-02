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
  // Cumulative targets. A null reward leaves its place on the free track empty.
  const slots = [
    [200, 1, "bear"], [400, 3, "heart"], [600, "bear", "gift"], [800, null, "rose"], [1000, "heart", "cake"],
    [1500, null, 25], [2000, "gift", "rocket"], [2500, 15, "cup"], [3000, null, "gem"], [3500, 25, "watch"],
    [4500, "cake", 75], [5500, null, "gem"], [6500, "rocket", 100], [7500, 40, "bag"], [8500, "cup", 150],
    [9700, null, "charm"], [10900, "gem", 200], [12100, 75, "king"], [13300, null, 250], [14500, "watch", "cub"]
  ];
  const day = 86400000;
  const star = '<img class="sp-star" src="assets/icons/telegram-star.png" alt="⭐">';
  const lock = '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
  const check = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4 10-10"/></svg>';
  const fmt = n => n.toLocaleString("ru-RU");
  const amount = n => fmt(n) + " " + star;
  const state={turnover:1250, level:6, end:Date.now()+60*day, taken:new Set()};
  let root, rail, timer;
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
      const item=slots[i][lane];
      if(item===null) return '<div class="sp-empty" aria-hidden="true"></div>';
      const {name,src}=reward(item);
      const label=typeof item==="number" ? amount(item) : name;
      return `<button type="button" class="sp-prize" value="${i}.${lane}" data-slot="${i}" data-lane="${lane}">
        <img class="sp-art" loading="lazy" draggable="false" src="${src}" alt="">
        <span>${label}</span><small>${i+1} ур.</small><i></i>
      </button>`;
    }
    rail.innerHTML=slots.map(([goal],i)=>`<div class="sp-column">
      <div class="sp-stop"><span>${amount(goal)}</span></div>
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
    find(".sp-total").innerHTML=amount(state.turnover);
    Array.from(rail.children).forEach((el,i)=>{
      el.classList.toggle("sp-reached",i<count);
      el.classList.toggle("sp-next-stop",i===count && !expired());
      el.style.setProperty("--progress", (i<count ? 100 : i===count ? percent : 0)+"%");
    });
    for(const card of cards()) {
      const {slot,lane}=card.dataset;
      const taken=state.taken.has(card.value), available=ready(card);
      card.classList.toggle("sp-ready",available);
      card.classList.toggle("sp-taken",taken);
      const status=taken ? "Получено" : expired() ? "Завершён" : available ? "Забрать" :
        lane==="2" && state.level<7 ? "С 7 уровня" : "Закрыто";
      card.querySelector("i").innerHTML=taken ? check : available ? "" : lock;
      card.setAttribute("aria-label",`Слот ${Number(slot)+1}, ${lane==="1"?"для всех":"Золото"}, ${reward(slots[slot][lane]).name}. ${status}`);
    }
  }

  function showDetails(card) {
    const {slot,lane}=card.dataset;
    const [goal]=slots[slot], prize=reward(slots[slot][lane]);
    const d=GameTools.sheet("Слот "+(Number(slot)+1));
    const taken=state.taken.has(card.value);
    const note=taken ? "Получено" : expired() ? "Сезон завершён" :
      [lane==="2" && state.level<7 ? "Нужен ранг «Золото» с 7-го уровня." : "",
      goal>state.turnover ? "Осталось набрать "+amount(goal-state.turnover)+" оборота." : ""].join(" ");
    d.insertAdjacentHTML("beforeend",`<section class="sp-detail">
      <img width="92" height="92" src="${prize.src}" alt=""><h3>${prize.name}</h3>
      <p>${lane==="1"?"Для всех":"Золото"} · ${amount(goal)} оборота</p>
      ${note.trim() ? `<p>${note}</p>` : ""}</section>`);
    if(ready(card)) {
      d.insertAdjacentHTML("beforeend",'<p>Начисления пока отключены.</p><button class="game-check primary-action">Забрать</button>');
      d.querySelector(".game-check").onclick=()=>{
        if(ready(card)) {
          state.taken.add(card.value);
          GameTools.tap("tick");
        }
        d.close();
        paint();
      };
    }
    d.showModal();
  }

  function rules() {
    const d=GameTools.sheet("Пасс");
    d.insertAdjacentHTML("beforeend",`<section>
      <b>1 сезон · 60 дней</b><p>Сумма ставок за сезон открывает слоты. Отменённые ставки не учитываются.</p>
      <b>Золото · с 7-го уровня</b><p>Откроются и золотые награды за пройденные слоты.</p>
      </section><p>Начисления пока отключены.</p>`);
    d.showModal();
    GameTools.highlight(find(".sp-info"),d);
  }

  function addCase(container) {
    if(container) container.append(window.shadropCaseArt(window.SHADROP_CASES.frostv2));
  }

  function mount() {
    root.className="sp-page";
    root.innerHTML=`
      <header class="sp-hero">
        <div class="sp-season">1 сезон</div>
        <h1><img src="assets/icons/pass-ice-title.webp" alt="Ледяной дроп" width="1100" height="165"></h1>
        <div class="sp-clock" role="timer" aria-label="До конца сезона"></div>
      </header>
      <div class="sp-heading"><h2>Награды</h2><div class="game-tools"><button type="button" class="sp-info" data-game-tool="info" aria-label="Как работает пасс" aria-haspopup="dialog">?</button></div><span>Оборот <b class="sp-total"></b></span></div>
      <div class="sp-board">
        <div class="sp-key">
          <div><span>Для всех</span></div>
          <div><span>Золото</span></div>
        </div>
        <div class="sp-rail" role="region" aria-label="Слоты сезона" tabindex="0"></div>
      </div>`;
    addCase(find(".sp-hero"));
    find(".sp-info").onclick=rules;
    rail=find(".sp-rail");
    buildTrack();
    rail.onclick=e=>{
      const card=e.target.closest(".sp-prize");
      if(card) showDetails(card);
    };

    // Touch scrolls natively. Capture the mouse only after a deliberate drag.
    rail.onpointerdown=e=>{
      if(e.pointerType!=="mouse" || e.button!==0) return;
      const start=rail.scrollLeft;
      rail.onpointermove=move=>{
        if(move.pointerId!==e.pointerId || !move.buttons) return;
        const dx=move.clientX-e.clientX;
        if(!rail.hasPointerCapture(e.pointerId)) {
          if(Math.abs(dx)<5) return;
          rail.setPointerCapture(e.pointerId);
          rail.classList.add("sp-drag");
        }
        rail.scrollLeft=start-dx;
      };
    };
    rail.onpointerup=rail.onpointercancel=rail.onlostpointercapture=()=>{
      rail.onpointermove=null;
      rail.classList.remove("sp-drag");
    };
  }

  addCase(document.querySelector(".sp-banner"));
  const bannerClock=document.querySelector(".sp-banner .sp-clock");
  watchClock(bannerClock);
  document.addEventListener("game:page",({detail})=>watchClock(detail==="games" ? bannerClock : null));
  window.showPass=page=>{
    root=page;
    if(!root.firstElementChild) mount();
    paint();
  };
})();
