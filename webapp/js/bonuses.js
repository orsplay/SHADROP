(() => {
  const wallet=window.ShadropBalance;
  let timer, pending=false, root;
  const find=s=>root.querySelector(s);
  const extras=[
    ["Рейкбэк","0,1% от суммы игр","TON_Holder","rakeback","За завершённые кейсы и апгрейды начисляем 0,1% от суммы игры, до 5 ⭐ за сутки по UTC. Накопленное можно забрать в любое время."],
    ["Кешбэк","2% за неделю","Gold_Miner","cashback","Учитываем расходы на игры за прошлую неделю за вычетом стоимости всех призов. Возвращаем 2% от разницы, до 20 ⭐. Забери один раз до следующего понедельника, 00:00 UTC."],
    ["Друзья","1% за пополнение","Yellow_Hug","friends","Друг должен впервые открыть SHADROP по твоей ссылке в Telegram. Через 30 дней после первого пополнения Stars или GRAM без возврата тебе будет доступен 1% от суммы, до 5 ⭐ за друга."],
    ["Стейкинг","0,1% за 7 дней","The_Original","stake_start","Размести от 100 до 1 000 внутренних звёзд на 7 дней. До окончания срока их нельзя потратить или снять. Сумма и бонус 0,1% вернутся автоматически, без продления."]
  ];
  const steps=ShadropLevels.rewardSteps();
  const amount=units=>(units/3000).toLocaleString("ru-RU",{maximumFractionDigits:3})+" ⭐";
  let programs,owner,loading=false;
  function invite(){
    const url="https://t.me/share/url?url="+encodeURIComponent(wallet.inviteLink())+"&text="+encodeURIComponent("Присоединяйся к SHADROP!");
    const tg=window.Telegram?.WebApp;
    if(tg?.initData&&tg.openTelegramLink)tg.openTelegramLink(url);
    else window.open(url,"_blank","noopener,noreferrer");
  }
  function showAmounts(){
    const user=wallet.getUser();
    find(".bn-extras").querySelectorAll("article").forEach((el,i)=>{
      const key=extras[i][3];
      const b=el.querySelector("button");
      b.textContent=!user?"Войти":!programs?"Открыть":key==="stake_start"?(programs.locked?"Срок":"Открыть"):
        programs[key]?amount(programs[key]).replace("⭐","★"):key==="friends"?"Позвать":"Условия";
    });
  }
  function showProgram(i){
    if(!wallet.getUser())return document.querySelector(".sd-enter")?.click();
    const [title,,,key,terms]=extras[i],box=find(".bn-dialog");
    box.dataset.index=i;
    box.querySelector("h2").textContent=title;
    box.querySelector("p").textContent=terms;
    box.querySelector("output").textContent="";
    box.querySelector("input").value="";
    box.showModal();
    updateBox();
    loadPrograms();
  }
  function updateBox(){
    const box=find(".bn-dialog");
    if(!box.open)return;
    const key=extras[box.dataset.index][3],stake=key==="stake_start";
    const submit=box.querySelector('[type="submit"]'),input=box.querySelector("input");
    const ready=!!programs&&!loading;
    box.querySelector("label").hidden=input.disabled=!stake||!!programs?.locked||!programs;
    box.querySelector(".bn-share").hidden=key!=="friends";
    box.querySelector(".bn-amount").textContent=!programs?"":!stake?"К получению "+amount(programs[key]):
      programs.locked?programs.locked+" ⭐ до "+new Date(programs.unlock).toLocaleString("ru-RU"):
      "Доступно "+Math.floor(programs.funds/3)+" ⭐";
    box.querySelector("small").textContent=programs?"Баланс пополняется шагом в ⅓ ⭐. Дробный остаток сохраняется для следующих наград. Сейчас в остатке "+amount(programs.carry)+".":"";
    submit.textContent=loading?"Обрабатываю…":!programs?"Обновить":stake?programs.locked?"Размещено":"Разместить на 7 дней":"Забрать";
    submit.disabled=loading||ready&&(stake?!!programs.locked:!programs[key]);
  }
  async function loadPrograms(action="programs"){
    const id=wallet.getUser()?.id;
    if(!id||loading||root.hidden)return;
    const box=find(".bn-dialog"),msg=box.querySelector("output");
    const cmd={action};
    if(action==="stake_start"){
      cmd.stars=Number(box.querySelector("input").value);
      if(cmd.stars*3>programs.funds){msg.textContent="Недостаточно звёзд.";return}
      cmd.key=programs.key;
    }
    loading=true;
    updateBox();
    try{
      const data=await wallet.request(cmd);
      if(wallet.getUser()?.id!==id)return;
      if(!data.key)throw Error();
      programs=data;
      if(action!=="programs"){
        msg.textContent=action==="stake_start"?"Звёзды размещены.":data.claimed?"Получено "+amount(data.claimed):"Доступных начислений нет.";
        await wallet.sync();
      }
    }catch{
      programs=null;
      msg.textContent=action==="programs"?"Не удалось загрузить бонусы.":"Обнови данные и проверь историю кошелька.";
    }finally{
      loading=false;
      showAmounts();
      updateBox();
    }
  }
  function setupPrograms(){
    const box=find(".bn-dialog");
    box.querySelector(".bn-close").onclick=()=>box.close();
    box.querySelector(".bn-share").onclick=invite;
    box.querySelector("form").onsubmit=e=>{
      e.preventDefault();
      loadPrograms(programs?extras[box.dataset.index][3]:"programs");
    };
    find(".bn-extras").querySelectorAll("article button").forEach((b,i)=>b.onclick=()=>showProgram(i));
  }


  function paint(){
    if(!root || root.hidden)return;
    const user=wallet.getUser();
    if(owner!==user?.id){
      owner=user?.id;
      setupTasks();
      if(!find(".bn-tasks").hidden)loadTasks()
      programs=null;
      find(".bn-dialog").close();
      showAmounts();
      loadPrograms();
    }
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
  }
  const groups=[
    ["Друзья","invite","M16 21v-2a6 6 0 0 0-6-6H8a6 6 0 0 0-6 6v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6m-3-3h6",{
      invite1:"Пригласи друга",invite3:"Пригласи 3 друзей",invite5:"Пригласи 5 друзей",premium:"Пригласи друга с Premium",premium10:"Пригласи 10 друзей с Premium",
      vip:"Пригласи друга с Premium и уровнем Telegram 1+",
      tg2:"Пригласи друга с уровнем Telegram 2+",tg3:"Пригласи друга с уровнем Telegram 3+",tg10:"Пригласи друга с уровнем Telegram 10+",tg40:"Пригласи друга с уровнем Telegram 40+",tg70:"Пригласи друга с уровнем Telegram 70+",
      funded:"Друг пополнил баланс от 100 ⭐",funded5:"5 друзей пополнили баланс от 100 ⭐"
    },"Учитываются новые игроки, впервые вошедшие по твоей ссылке. Уровень и Premium проверяются при входе. Пополнение GRAM учитывается сразу, Stars — спустя 30 дней без возврата."],
    ["Профиль","profile","M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0",{
      name1:"Оставь @shadrop_bot в имени на сутки",name7:"Оставь @shadrop_bot в имени на 7 дней",bio:"Добавь t.me/shadrop_bot в описание",bio7:"Сохрани ссылку в описании на 7 дней"
    },"Добавь упоминание или ссылку через пробел. Нажми «Проверить» сейчас и по истечении срока. Бот сверит имя и описание Telegram на момент каждой проверки. Если совпадения нет, отсчёт сбросится. Храним только даты проверок."],
    ["Пополнения","wallet","M3 7h17v14H3V5l14-3v5M20 11h-6v6h6",{gram10:"Пополни баланс на 10 GRAM",gram50:"Пополни баланс на 50 GRAM",nft:"Пополни инвентарь NFT"},"Суммируются подтверждённые пополнения GRAM. Для задания с NFT подарок должен поступить в инвентарь."],
    ["Апгрейды","upgrade","M4 13l8-8 8 8M4 20l8-8 8 8",{up1:"Сделай первый апгрейд",up10:"Сделай 10 апгрейдов",win80:"Выиграй с шансом до 80%",win30:"Выиграй с шансом до 30%",cat:"Получи Scared Cat в апгрейде",peach:"Получи Precious Peach в апгрейде"},"Учитываются завершённые апгрейды. Для побед с ограничением шанса берётся точное значение до округления."],
    ["Кейсы","cases","M3 8h18v5H3zM5 13v8h14v-8M12 8v13M12 8C1 8 6-3 12 8c6-11 11 0 0 0",{anime:"Открой кейс «Аниме»",ice:"Открой кейс «Ледяной»",boxes10:"Открой 10 платных кейсов",variety:"Открой 3 разных кейса за 7 дней",cap:"Получи Durov’s Cap из кейса"},"Учитываются платные открытия. Для трёх разных кейсов проверяются последние 168 часов."]
  ];
  let taskBusy=false;
  async function loadTasks(task){
    const panel=find(".bn-tasks"),note=panel.querySelector("output"),user=wallet.getUser();
    if(taskBusy||!user)return;
    const check=task==="profile";
    taskBusy=true;
    panel.setAttribute("aria-busy","true");
    panel.querySelectorAll("[data-task] button").forEach(b=>b.disabled=true);
    note.textContent=task&&!check?"Начисляем…":"Проверяем прогресс…";
    try{
      const data=await wallet.request(check?{action:"task_profile"}:task?{action:"task_claim",task}:{action:"tasks"});
      if(user.id!==wallet.getUser()?.id)return;
      if(!data.tasks?.length)throw Error();
      const byId=new Map(data.tasks.map(t=>[t.id,t]));
      for(const row of panel.querySelectorAll("[data-task]")){
        const t=byId.get(row.dataset.task);
        if(!t)continue;
        const b=row.querySelector("button"),label=row.querySelector("small"),bar=row.querySelector("progress");
        const ready=!t.done&&!t.locked&&t.progress>=t.goal;
        row.classList.toggle("locked",t.locked);
        row.classList.toggle("complete",t.done);
        row.querySelector("b span").textContent="+"+t.stars;
        bar.max=t.goal;
        bar.value=t.progress;
        bar.hidden=t.locked||t.done||t.goal===1;
        const scale=t.id.startsWith("gram")?100:1;
        label.textContent=t.done?"Награда получена":t.locked?"Забери предыдущую награду":ready?"Выполнено":(t.progress/scale).toLocaleString("ru-RU")+" из "+t.goal/scale+(scale===100?" GRAM":"");
        b.textContent=t.done?"Получено":t.locked?"Закрыто":ready?"Забрать":row.dataset.go;
        b.disabled=t.done||t.locked;
        b.classList.toggle("ready",ready);
      }
      note.textContent=check?"Профиль проверен. Смотри прогресс в заданиях.":task?(data.credited?"Начислено "+data.credited+" ⭐":"Задание уже получено или пока не выполнено."):"";
      if(data.credited)await wallet.sync();
    }catch{
      if(user.id!==wallet.getUser()?.id)return;
      for(const row of panel.querySelectorAll("[data-task]")){
        const b=row.querySelector("button");
        b.disabled=true;
        b.textContent="Нет данных";
        row.querySelector("small").textContent="Обнови задания";
      }
      note.textContent=check?"Бот не смог проверить профиль. Открой @shadrop_bot, нажми «Старт» и повтори проверку.":"Не удалось обновить задания. Проверь историю и нажми «Обновить»."}
    finally{
      panel.removeAttribute("aria-busy");taskBusy=false;
      if(wallet.getUser()?.id!==user.id&&!panel.hidden)loadTasks();
    }
  }
  function setupTasks(){
    const panel=find(".bn-tasks");
    panel.innerHTML=`<div class="bn-task-head"><h2>Задания</h2><button type="button">Обновить</button></div>
      <output aria-live="polite"></output>
      <div class="bn-categories">${groups.map(([name],i)=>`<button type="button" aria-pressed="${!i}">${name}</button>`).join("")}</div>
      ${groups.map(([,route,path,items,info],i)=>{
        const go=route==="profile"?"Проверить":route==="invite"?"Пригласить":route==="wallet"?"Пополнить":"Перейти";
        return `<section class="bn-list" data-route="${route}" ${i?"hidden":""}>
          <p>${info} Каждая награда выдаётся один раз.</p>
          ${Object.entries(items).map(([id,title])=>`<article data-task="${id}" data-go="${go}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>
            <div class="bn-goal"><strong>${title}</strong><small>${wallet.getUser()?"Проверяем…":"Войди для проверки"}</small><progress hidden aria-label="${title}"></progress></div>
            <div class="bn-task-action"><b><span></span><img src="assets/icons/telegram-star.png" alt="звёзд"></b><button type="button">Войти</button></div>
          </article>`).join("")}</section>`;
      }).join("")}`;
    const tabs=panel.querySelectorAll(".bn-categories button");
    tabs.forEach((b,i)=>b.onclick=()=>{
      tabs.forEach(t=>t.setAttribute("aria-pressed",t===b));
      panel.querySelectorAll("section").forEach((el,j)=>el.hidden=j!==i);
    });
    const refresh=panel.querySelector(".bn-task-head button");
    refresh.hidden=!wallet.getUser();
    refresh.onclick=()=>loadTasks();
    panel.onclick=e=>{
      const b=e.target.closest("[data-task] button");
      if(!b||taskBusy)return;
      if(!wallet.getUser())return document.querySelector(".sd-enter")?.click();
      if(b.classList.contains("ready"))return loadTasks(b.closest("article").dataset.task);
      const route=b.closest("section").dataset.route;
      if(route==="profile")loadTasks("profile");
      else if(route==="invite")invite();
      else if(route==="wallet")window.ShadropWallet.open(true);
      else document.querySelector('.nav-item[data-page="'+route+'"]')?.click();
    };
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
            <h2>Бонусы</h2>
            ${extras.map(([name,body,art])=>`<article>
              <img src="assets/bonuses/${art}.svg" alt="">
              <h3>${name}</h3>
              <p>${body}</p>
              <button type="button" aria-label="${name}">Войти</button>
            </article>`).join("")}
          </div>
        </div>
        <p role="status"></p>
        <dialog class="bn-dialog" aria-labelledby="bn-title">
          <button type="button" aria-label="Закрыть" class="bn-close">×</button>
          <h2 id="bn-title"></h2><p></p><strong class="bn-amount"></strong>
          <form>
            <label>Сумма в звёздах<input type="number" inputmode="numeric" min="100" max="1000" step="1" placeholder="100–1 000" required></label>
            <small></small><output aria-live="polite"></output>
            <button type="button" class="bn-share">Пригласить друга</button>
            <button type="submit"></button>
          </form>
        </dialog>
        <div class="bn-tasks" hidden></div>`;
      setupPrograms();
      setupTasks();
      const tabs=find(".bn-tabs");
      Array.from(tabs.children).forEach((tab,i)=>tab.onclick=()=>{
        tabs.classList.toggle("tasks",!!i);
        for(const b of tabs.children)b.setAttribute("aria-pressed",b===tab);
        find(".bn-tasks").hidden=!i;
        find(".bn-grid").hidden=!!i;
        if(i)loadTasks();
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
    loadPrograms();
    timer=setInterval(()=>{
      if(page.hidden)clearInterval(timer);
      else if(find(".bn-day button").disabled&&!pending)paint();
    },1000);
  };
})();
