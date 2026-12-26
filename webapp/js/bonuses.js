(() => {
  const wallet=window.ShadropBalance;
  let timer, pending=false, root;
  const find=s=>root.querySelector(s);
  const extras=[
    ["Рейкбэк","Возврат части комиссии","TON_Holder"],
    ["Кешбэк","Раз в неделю","Gold_Miner"],
    ["Друзья","За пополнения друзей","Yellow_Hug",true],
    ["Стейкинг","Награды за хранение звёзд","The_Original"]
  ];
  const steps=ShadropLevels.rewardSteps();
  function invite(){
    const url="https://t.me/share/url?url="+encodeURIComponent("https://t.me/shadrop_bot")+"&text="+encodeURIComponent("Присоединяйся к SHADROP!");
    const tg=window.Telegram?.WebApp;
    if(tg?.initData&&tg.openTelegramLink)tg.openTelegramLink(url);
    else window.open(url,"_blank","noopener,noreferrer");
  }
  function paint(){
    if(!root || root.hidden)return;
    const user=wallet.getUser();
    const {level,rank,stars,left,progress,available,next,seconds}=ShadropLevels.bonusInfo(find(".lv-badge"));
    find(".bn-value span").textContent=(user?"":"от ")+stars;
    find(".bn-rank").textContent=user?rank+" · Уровень "+level:"Звёзды за каждый новый уровень";
    find(".bn-details").textContent=user?"Все уровни":"Войти";
    find(".bn-details").classList.toggle("bn-login",!user);
    find(".bn-track").hidden=!user;
    find(".lv-badge").hidden=!user;
    find(".bn-track progress").value=progress;
    find(".bn-next").textContent=next?
      "До уровня "+(level+1)+" ещё "+Math.ceil(left).toLocaleString("ru-RU")+" опыта":"Максимальный уровень";
    find(".bn-track img").hidden=!next;
    find(".bn-track b span").textContent=next?"+"+next:"";
    const current=user?steps.findLastIndex(step=>step.start<=level):-1;
    find(".bn-steps").querySelectorAll("li").forEach((el,i)=>el.classList.toggle("is-rank",i===current));
    const day=find(".bn-day button"), claim=find(".bn-claim"),promo=find("form button");
    const paused=wallet.getRules().daily===false;
    day.disabled=pending||!!user&&(paused||seconds>0);
    day.textContent=!user?"Войти":paused?"Недоступно":seconds?[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":"):"Забрать";
    claim.hidden=!user||!available;
    claim.disabled=pending;
    claim.querySelector("span").textContent="Забрать "+available;
    promo.disabled=pending;
    promo.textContent="Применить";
    find("input").required=!!user;
    const tasks=find(".bn-tasks");
    const key=[level,progress,!!user].join(":");
    if(tasks.dataset.level!==key){
      tasks.dataset.level=key;
      tasks.replaceChildren();
      for(const goal of ShadropLevels.goals()){
        const {number,reward,rank}=goal;
        const row=document.createElement("article");
        const current=number===level+1;
        row.innerHTML=`<details name="bonus-goals">
          <summary>
            <span class="lv-badge" aria-hidden="true"></span>
            <span class="bn-goal"><strong>Достигни уровня ${number}</strong>
              <small>${current?"Текущая цель":"После уровня "+(number-1)}</small>
              ${current?'<progress max="1" value="'+progress+'" aria-label="Прогресс задания"></progress>':""}
            </span>
            <span class="bn-task-action"><b>+${reward}<img src="assets/icons/telegram-star.png" alt="звёзд"></b>
              <span>Условия <i></i></span>
            </span>
          </summary>
          <p>Ранг «${rank}». ${user?"Осталось набрать "+goal.left.toLocaleString("ru-RU")+" опыта.":"Войди, чтобы увидеть свой прогресс."} Награду можно забрать один раз в блоке «Награды за уровни».</p>
        </details>`;
        ShadropLevels.styleBadge(row.querySelector(".lv-badge"),number);
        tasks.append(row);
      }
      tasks.insertAdjacentHTML("beforeend",`
        <h3>Скоро</h3>
        <article class="bn-future">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2m3-15v8m-4-4h8"/></svg>
          <div class="bn-goal"><strong>Пригласи друга</strong><small>Друг с подпиской Telegram Premium</small></div>
        </article>
        <article class="bn-future">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="15" rx="4"/><path d="M22 10h-6a2.5 2.5 0 0 0 0 5h6M5 5l12-3"/></svg>
          <div class="bn-goal"><strong>Пополни баланс</strong><small>Первое пополнение через Stars или GRAM</small></div>
        </article>
        <article class="bn-future">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19h18M5 15l5-6 4 3 6-8m-5 0h5v5"/></svg>
          <div class="bn-goal"><strong>Пополни баланс поэтапно</strong><small>Несколько этапов с растущей наградой</small></div>
        </article>`);
    }
  }
  async function redeem(action){
    if(pending)return;
    if(!wallet.getUser())return document.querySelector(".sd-enter")?.click();
    const status=find("[role=status]"),input=find("input");
    const target=action==="promo"?find(".bn-promo"):action==="daily"?find(".bn-day"):find(".bn-levels");
    target.append(status);
    const code=action==="promo"?input.value.trim().toUpperCase():"";
    if(action==="promo"&&!/^[A-Z0-9_-]{4,32}$/.test(code)){
      status.textContent="Введи промокод из 4–32 символов латиницей, цифрами, с дефисом или подчёркиванием.";
      return;
    }
    pending=true;
    paint();
    status.textContent="Обрабатываю…";
    try{
      const data=action==="daily"?await wallet.claim():await wallet.bonus(action,code);
      if(action==="daily")status.textContent=data.nextAt>data.now?"Бонус за сегодня получен.":"Проверь историю кошелька.";
      else if(data.bonusStars){
        status.textContent="Начислено "+data.bonusStars+" ⭐";
        if(action==="promo")input.value="";
      }else status.textContent=({invalid:"Промокод недействителен или закончился.",used:"Ты уже использовал этот промокод.",slow:"Подожди несколько секунд.",claimed:"Все доступные награды уже получены."})[data.bonusError]||"Награда пока недоступна.";
    }catch{status.textContent="Не удалось проверить начисление. Проверь историю кошелька."}
    finally{pending=false;paint();}
  }
  window.showBonuses=page=>{
    root=page;
    if(!page.firstElementChild){
      page.className="bn-page";
      page.innerHTML=`<header class="bn-stage">
          <h1><img src="assets/bonuses/title.svg" alt="Бонусы"></h1>
          ${["Rouge_Royale","Golden","Midas_Pepe","Ghost_Rider","The_King"].map(id=>`<img src="assets/bonuses/${id}.svg" alt="">`).join("")}
        </header>
        <div class="bn-tabs" role="group" aria-label="Раздел бонусов">
          <button type="button" aria-pressed="true">Бонусы</button><button type="button" aria-pressed="false">Задания</button>
        </div>
        <div class="bn-grid">
          <section class="bn-day bn-feature">
            <img class="bn-art" src="assets/bonuses/Durov_Day.svg" alt="">
            <h2>Ежедневный бонус</h2>
            <div class="bn-value"><span></span><img src="assets/icons/telegram-star.png" alt="звёзд"> <small>раз в 24 часа</small></div>
            <button type="button"></button>
          </section>
          <section class="bn-promo bn-feature">
            <img class="bn-art" src="assets/bonuses/Bitcoin.svg" alt="">
            <h2>Активируй <em>промокод</em></h2>
            <form><input placeholder="Введите промокод" aria-label="Промокод" maxlength="32" autocomplete="off" spellcheck="false"><button></button></form>
          </section>
          <section class="bn-levels">
            <img class="bn-medal" src="assets/bonuses/Medal.svg" alt="">
            <div class="bn-head">
              <h2>Награды за уровни</h2>
              <div><span class="lv-badge"></span><p class="bn-rank"></p></div>
            </div>
            <ol class="bn-steps" aria-label="Награда за каждый уровень">
              ${steps.map(({start,stars},i)=>`<li>
                <span>${steps[i+1]?start+"–"+(steps[i+1].start-1):start+"+"} ур.</span>
                <b>+${stars}<img src="assets/icons/telegram-star.png" alt="звёзд"></b>
              </li>`).join("")}
            </ol>
            <div class="bn-track">
              <div><p class="bn-next"></p><b><span></span><img src="assets/icons/telegram-star.png" alt="звёзд"></b></div>
              <progress max="1" aria-label="Прогресс уровня"></progress>
            </div>
            <div class="bn-links"><button class="bn-claim" type="button"><span></span> ★</button><button type="button" class="bn-details"></button></div>
          </section>
          <div class="bn-extras" role="group" aria-label="Бонусные программы">
            ${extras.map(([name,body,art,share])=>`<article>
              <img src="assets/bonuses/${art}.svg" alt="">
              <h3>${name}</h3>
              <p>${body}</p>
              ${share?'<button type="button" aria-label="Пригласить друга"><span>Пригласить</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg></button>':'<button type="button" disabled>Скоро</button>'}
            </article>`).join("")}
          </div>
        </div>
        <p role="status"></p>
        <div class="bn-tasks" hidden></div>`;
      find(".bn-extras button:enabled").onclick=invite;
      const tabs=find(".bn-tabs");
      Array.from(tabs.children).forEach((tab,i)=>tab.onclick=()=>{
        tabs.classList.toggle("tasks",!!i);
        for(const b of tabs.children)b.setAttribute("aria-pressed",b===tab);
        find(".bn-tasks").hidden=!i;
        find(".bn-extras").hidden=!!i;
        for(const card of page.querySelectorAll(".bn-feature"))card.hidden=!!i;
        find("[role=status]").textContent="";
      });
      find(".bn-day button").onclick=()=>redeem("daily");
      find(".bn-claim").onclick=()=>redeem("claim_levels");
      find(".bn-details").onclick=()=>wallet.getUser()?setActive(document.querySelector('.nav-item[data-page="profile"]'),"levels"):document.querySelector(".sd-enter")?.click();
      find("form").onsubmit=e=>{e.preventDefault();redeem("promo");};
      document.addEventListener("wallet:ready",paint);
      document.addEventListener("levels:sync",paint);
    }
    if(!pending)find("[role=status]").textContent="";
    if(find(".bn-tabs").classList.contains("tasks"))find(".bn-tabs button").click();
    clearInterval(timer);
    paint();
    timer=setInterval(()=>{
      if(page.hidden)clearInterval(timer);
      else if(find(".bn-day button").disabled&&!pending)paint();
    },1000);
  };
})();
