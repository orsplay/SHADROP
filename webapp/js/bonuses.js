(() => {
  const wallet=window.ShadropBalance;
  let timer, pending=false, root;
  const find=s=>root.querySelector(s);
  const extras=[
    ["Рейкбэк","0,1% от суммы игр","TON_Holder","rakeback","За завершённые кейсы и апгрейды начисляем 0,1% от суммы игры, до 5 ⭐ за сутки по UTC. Накопленное можно забрать в любое время."],
    ["Кешбэк","2% за неделю","cashback","cashback","Учитываем расходы на игры за прошлую неделю за вычетом стоимости всех призов. Возвращаем 2% от разницы, до 20 ⭐. Забери один раз до следующего понедельника, 00:00 UTC."],
    ["Друзья","10% с пополнений","friends","friends","10% с каждого пополнения друга."],
    ["Стейкинг","0,1% за 7 дней","The_Original","stake_start","Размести от 100 до 1 000 внутренних звёзд на 7 дней. До окончания срока их нельзя потратить или снять. Сумма и бонус 0,1% вернутся автоматически, без продления."]
  ];
  const steps=ShadropLevels.rewardSteps();
  const amount=units=>(units/3000).toLocaleString("ru-RU",{maximumFractionDigits:3})+" ⭐";
  let programs,owner,loading=false;
  function invite(){
    if(!wallet.inviteLink())return document.querySelector(".sd-enter")?.click();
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
      if(user&&key==="friends"&&programs?.friends){
        b.replaceChildren(window.ShadropCurrency.money(programs.friends/3000));
        return;
      }
      b.textContent=!user?"Войти":!programs?"Открыть":key==="stake_start"?(programs.locked?"Срок":"Открыть"):
        programs[key]?amount(programs[key]).replace("⭐","★"):key==="friends"?"Открыть":"Условия";
    });
  }
  function showProgram(i){
    if(!wallet.getUser())return document.querySelector(".sd-enter")?.click();
    const [title,,,key,terms]=extras[i],box=find(".bn-dialog");
    if(key==="friends"){
      programs=null;
      return setActive(document.querySelector('.nav-item[data-page="profile"]'),"referrals");
    }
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
  const taskIcons={
    invite:"icons/shadrop-3d/friends.png",profile:"bonuses/task-plane.svg",wallet:"icons/shadrop-3d/wallet.png",
    upgrade:"icons/shadrop-3d/upgrade.png",cases:"icons/games/cases.png",
    anime:"icons/Cases/Anime.webp",ice:"icons/Cases/Ice.webp",
    premium:"bonuses/task-crown.svg",vip:"bonuses/task-crown.svg",nft:"bonuses/Daily_Gift.webp"
  };
  function taskTitle(id,title,goal){
    if(id==="gram")return "Пополни на "+goal/100+" GRAM";
    if(id==="name"||id==="bio"&&goal>1)return title+" на "+(goal===1?"сутки":goal===3?"3 дня":"7 дней");
    if(id==="bio")return title;
    if(id==="variety")return "Открой "+goal+" разных кейса за 7 дней";
    if(id==="boxes")return "Открой "+goal+" платных кейсов";
    if(id==="up")return goal===1?title:"Сделай "+goal+" апгрейдов";
    if(id==="funded")return "Пополнение от 100 ⭐ у "+goal+" "+(goal===1?"друга":"друзей");
    if(title.startsWith("Пригласи"))return title.replace("друзей",goal===1?"друга":goal+" друзей");
    return goal>1?title+" ×"+goal:title;
  }
  // First-stage previews for guests. Authenticated amounts and goals come from the server.
  const tasks=[
    ["invite","invite","Пригласи друзей",2],
    ["up","upgrade","Сделай апгрейд",2],
    ["bio","profile","Добавь t.me/shadrop_bot в описание",2],
    ["name","profile","Оставь @shadrop_bot в имени",3],
    ["gram","wallet","Пополни баланс в GRAM",25],
    ["nft","wallet","Пополни инвентарь NFT",25],
    ["anime","cases","Открой кейс «Аниме»",25],
    ["ice","cases","Открой кейс «Ледяной»",35],
    ["premium","invite","Пригласи друзей с Premium",5],
    ["funded","invite","Друзья пополнили от 100 ⭐",10],
    ["win80","upgrade","Выиграй в апгрейде с шансом до 80%",3],
    ["win30","upgrade","Выиграй в апгрейде с шансом до 30%",5],
    ["boxes","cases","Открой платные кейсы",50],
    ["variety","cases","Открой разные кейсы за 7 дней",25],
    ["cat","upgrade","Получи Scared Cat в апгрейде",25],
    ["peach","upgrade","Получи Precious Peach в апгрейде",75],
    ["cap","cases","Получи Durov’s Cap из кейса",50],
    ["vip","invite","Пригласи друзей с Premium и уровнем Telegram 1+",5],
    ...["2","3–9","10–39","40–69","70+"].map((level,i)=>["tg"+parseInt(level,10),"invite","Пригласи друзей с уровнем Telegram "+level,[3,5,10,10,10][i]])
  ];
  const verbs={invite:"Пригласить",wallet:"Пополнить",profile:"Проверить",upgrade:"Перейти",cases:"Перейти"};
  let taskBusy=false;
  function paintTask(row,t){
    const button=row.querySelector("button"),bar=row.querySelector("progress");
    const ready=!t.done&&t.progress>=t.goal;
    const title=taskTitle(t.id,row.dataset.title,t.goal);
    row.querySelector("strong").textContent=title;
    bar.setAttribute("aria-label",title);
    row.dataset.stage=t.stage;
    row.classList.toggle("complete",t.done);
    row.querySelector("b span").textContent="+"+t.stars;
    bar.max=t.goal;
    bar.value=t.progress;
    const count=n=>t.id==="gram"?(n/100).toLocaleString("ru-RU"):String(n);
    bar.nextElementSibling.textContent=count(t.progress)+"/"+count(t.goal);
    button.textContent=t.done?"Получено":ready?"Забрать":verbs[row.dataset.route];
    button.disabled=t.done;
    button.classList.toggle("ready",ready);
  }
  async function loadTasks(row){
    const panel=find(".bn-tasks"),user=wallet.getUser();
    if(taskBusy||!user||panel.hidden||root.hidden)return;
    const claim=row?.querySelector(".ready");
    const check=row&&!claim&&row.dataset.route==="profile";
    const cmd=claim?{action:"task_claim",task:row.dataset.task,stage:Number(row.dataset.stage)}:{action:check?"task_profile":"tasks"};
    taskBusy=true;
    panel.setAttribute("aria-busy","true");
    if(row)row.querySelector("button").textContent="…";
    try{
      const data=await wallet.request(cmd);
      if(wallet.getUser()?.id!==user.id)return;
      const byId=new Map(data.tasks.map(t=>[t.id,t]));
      for(const el of panel.querySelectorAll("article")){
        const t=byId.get(el.dataset.task);
        if(!t)throw Error();
        paintTask(el,t);
        el.querySelector("output").textContent="";
      }
      if(data.credited){
        row.querySelector("output").textContent="Получено +"+data.credited+" ⭐";
        await wallet.sync();
      }else if(check){
        row.querySelector("output").textContent="Профиль проверен";
      }
    }catch{
      if(wallet.getUser()?.id!==user.id)return;
      const failed=row?[row]:panel.querySelectorAll("article");
      for(const el of failed){
        el.dataset.stage="";
        const b=el.querySelector("button");
        b.classList.remove("ready");
        b.textContent="Повторить";
        b.disabled=false;
        el.querySelector("output").textContent=check?"Открой бота и нажми «Старт»":"Нет связи";
      }
    }finally{
      panel.removeAttribute("aria-busy");
      taskBusy=false;
      if(wallet.getUser()?.id!==user.id)loadTasks();
    }
  }
  function setupTasks(){
    const panel=find(".bn-tasks"),user=wallet.getUser();
    if(!user&&document.documentElement.classList.contains("web-guest")){
      panel.onclick=null;
      panel.innerHTML=`<div class="sd-locked">
        <sd-redo aria-hidden="true"></sd-redo>
        <strong>Вы не авторизованы</strong>
        <p>Войдите, чтобы выполнять задания</p>
        <button type="button" class="sd-signin">Войти</button>
      </div>`;
      return;
    }
    panel.innerHTML=tasks.map(([id,route,title,stars])=>{
      return `<article data-route="${route}" data-task="${id}" data-title="${title}">
        <img class="bn-task-icon" alt="" src="assets/${taskIcons[id]||taskIcons[route]}" loading="lazy">
        <div class="bn-goal"><strong>${title}</strong>
          <div class="bn-meter"><progress value="0" max="1" aria-label="${title}"></progress><span></span></div><output aria-live="polite"></output>
        </div>
        <div class="bn-task-action"><b><span>+${stars}</span><span role="img" aria-label="звёзд"></span></b>
          <button type="button" ${user?"disabled":""}>${user?"…":"Войти"}</button></div>
      </article>`;
    }).join("");
    panel.onclick=e=>{
      const b=e.target.closest("button");
      if(!b||taskBusy)return;
      if(!wallet.getUser())return document.querySelector(".sd-enter")?.click();
      const row=b.closest("article"),route=row.dataset.route;
      if(!row.dataset.stage)return loadTasks();
      if(b.classList.contains("ready")||route==="profile")return loadTasks(row);
      if(route==="invite")invite();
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
            <img class="bn-medal" src="assets/icons/shadrop-3d/trophy.png" alt="">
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
              <img src="assets/${art==="friends"||art==="cashback"?"icons/shadrop-3d/"+art+".png":"bonuses/"+art+".svg"}" alt="">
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
        <div class="bn-tasks bn-list" hidden></div>`;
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
      document.addEventListener("visibilitychange",()=>{if(!document.hidden)loadTasks()});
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
