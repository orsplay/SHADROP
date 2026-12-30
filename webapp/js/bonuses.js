(() => {
  const wallet=window.ShadropBalance;
  let timer, pending=false, root;
  const find=s=>root.querySelector(s);
  // Fixed limits keep their own unit even when the wallet currency changes.
  function currencyIcons(el){
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode())if(/[⭐₽]/.test(walker.currentNode.data))nodes.push(walker.currentNode);
    for(const node of nodes)node.replaceWith(...node.data.split(/([⭐₽])/).map(part=>{
      if(part!=="⭐"&&part!=="₽")return part;
      const icon=document.createElement("span");
      icon.className="bn-unit";
      icon.setAttribute("role","img");
      icon.setAttribute("aria-label",part==="⭐"?"звёзд":"рублей");
      icon.style.backgroundImage="url("+ShadropCurrency.icon(part==="⭐"?"XTR":"RUB")+")";
      return icon;
    }));
  }
  const extras=[
    ["Рейкбэк","0,1% от суммы игр","TON_Holder","rakeback","Учитываем каждый завершённый апгрейд и платный кейс. Забрать накопленное можно в любой день."],
    ["Кешбэк","2% от потерь","cashback","cashback","Из расходов на игры вычитаем стоимость всех призов. Если расходы больше, возвращаем 2% разницы."],
    ["Друзья","10% с пополнений","friends","friends","10% с каждого пополнения друга."],
    ["Стейкинг","3% в сутки","The_Original","stake_start",""]
  ];
  const defaults={rake:0.1,dayCap:5,cash:2,weekCap:20,stake:3,base:100,step:100,minimum:10,ref:10};
  const policy=()=>programs?.terms||wallet.getRules().economy||defaults;
  const percent=n=>n.toLocaleString("ru-RU")+"%";
  const amount=units=>(units/3000).toLocaleString("ru-RU",{maximumFractionDigits:3})+" ⭐";
  let programs,owner,loading=false,lastRefresh=0;
  function invite(){
    if(!wallet.inviteLink())return document.querySelector(".sd-enter")?.click();
    const url="https://t.me/share/url?url="+encodeURIComponent(wallet.inviteLink())+"&text="+encodeURIComponent("Присоединяйся к SHADROP!");
    const tg=window.Telegram?.WebApp;
    if(tg?.initData&&tg.openTelegramLink)tg.openTelegramLink(url);
    else window.open(url,"_blank","noopener,noreferrer");
  }
  function showAmounts(){
    const user=wallet.getUser();
    const c=policy();
    const descriptions=[percent(c.rake)+" от суммы игр",percent(c.cash)+" от потерь",percent(c.ref)+" с пополнений",programs?.locked?"0,1% за 7 дней":percent(c.stake)+" в сутки"];
    find(".bn-extras").querySelectorAll("article").forEach((el,i)=>{
      const key=extras[i][3];
      const b=el.querySelector("button");
      el.querySelector("p").textContent=descriptions[i];
      if(user&&programs?.[key]){
        b.replaceChildren(window.ShadropCurrency.money(programs[key]/3000));
      }else b.textContent=!user?"Войти":key==="stake_start"&&programs?.locked?"Мой вклад":"Открыть";
    });
  }
  function showProgram(i){
    if(!wallet.getUser())return document.querySelector(".sd-enter")?.click();
    const [title,,,key]=extras[i],box=find(".bn-dialog");
    if(key==="friends"){
      programs=null;
      return setActive(document.querySelector('.nav-item[data-page="profile"]'),"referrals");
    }
    box.scrollTop=0;
    box.dataset.index=i;
    box.querySelector(".bn-info").hidden=true;
    box.querySelector(".bn-content").hidden=false;
    box.querySelector(".bn-help").setAttribute("aria-expanded","false");
    box.querySelector("h2").textContent=title;
    box.querySelector("img").src=find(".bn-extras").querySelectorAll("article>img")[i].src;
    box.dataset.source="balance";
    delete box.dataset.gift;
    box.querySelector("output").textContent="";
    box.querySelector("input").value="";
    box.showModal();
    updateBox();
    loadPrograms();
  }
  function stakeView(box){
    const gifts=box.dataset.source==="gifts", panel=box.querySelector(".bn-staking");
    const input=box.querySelector("input"),submit=box.querySelector("[type=submit]");
    const rub=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:2})+" ₽";
    const plan=programs.staking,fx=Number(plan.quote),position=plan.positions[box.dataset.source];
    const used=Object.values(plan.positions).reduce((n,p)=>n+p.value,0);
    const free=Math.max(0,plan.limit-used);
    box.querySelector(".bn-caption").textContent="Доход за сутки";
    box.querySelector(".bn-amount").textContent=percent(position?.rate??policy().stake);
    panel.querySelector(".bn-quota b").textContent=rub(free)+" из "+rub(plan.limit);
    panel.querySelector(".bn-income b").textContent=fx?rub(Math.floor(plan.income*fx/10)/100):amount(plan.income);
    const collect=panel.querySelector(".bn-income button");
    collect.disabled=loading||!plan.canClaim;
    collect.textContent=plan.canClaim?"Забрать":"От "+policy().minimum+" ₽";
    const placed=panel.querySelector(".bn-placed");
    placed.hidden=!position;
    if(position){
      placed.querySelector("b").textContent=(position.name?position.name+" · ":"В резерве · ")+rub(position.value);
      placed.querySelector("span").textContent="Начисление "+new Date(position.due).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
    }
    panel.querySelector(".bn-tabs").classList.toggle("tasks",gifts);
    for(const tab of panel.querySelectorAll("button[data-source]"))tab.setAttribute("aria-pressed",tab.dataset.source===box.dataset.source);
    const meter=panel.querySelector("progress");
    meter.max=plan.limit;
    meter.value=Math.min(used,plan.limit);
    const items=panel.querySelector(".bn-gifts");
    items.hidden=!gifts||!!position;
    items.replaceChildren();
    if(gifts&&!position){
      if(!plan.gifts.length)items.innerHTML="<p>Нет доступных подарков</p>";
      for(const gift of plan.gifts){
        const row=document.createElement("button"),img=new Image(),price=document.createElement("b");
        row.type="button";
        row.dataset.id=String(gift.id);
        img.src=gift.image;
        img.alt="";
        price.textContent=fx?rub(gift.price*3*fx):gift.price+" ⭐";
        row.disabled=loading||!fx||gift.price*3*fx>free;
        row.append(img,gift.name,price);
        row.onclick=()=>{box.dataset.gift=String(gift.id);checkStake(box)};
        items.append(row);
      }
    }
    input.closest("label").hidden=input.disabled=gifts||!!position||!fx;
    input.max=String(Math.floor(Math.min(free,programs.funds*fx)*100)/100);
    submit.textContent=loading?"Обрабатываю…":position?(gifts?"Снять подарок":"Вернуть на баланс"):"Положить";
    currencyIcons(panel);
    checkStake(box);
  }
  function checkStake(box){
    const plan=programs.staking,src=box.dataset.source,fx=Number(plan.quote);
    const submit=box.querySelector("[type=submit]"),hint=box.querySelector("small");
    const input=box.querySelector("input");
    const gift=plan.gifts.find(g=>String(g.id)===box.dataset.gift);
    for(const row of box.querySelectorAll(".bn-gifts button"))row.setAttribute("aria-pressed",String(row.dataset.id===box.dataset.gift));
    submit.disabled=loading;
    hint.textContent="";
    if(plan.positions[src]){hint.textContent="За неполные сутки дохода нет.";return}
    if(!fx){hint.textContent="Курс временно недоступен.";submit.disabled=true;return}
    if(src==="gifts"){
      const selected=box.querySelector('.bn-gifts [aria-pressed=true]:enabled');
      submit.disabled=loading||!gift||!selected;
      if(!loading&&plan.gifts.length&&!box.querySelector(".bn-gifts :enabled"))hint.textContent="Стоимость подарков выше свободного лимита.";
      return;
    }
    const units=Math.floor(Number(input.value)/fx+1e-9);
    submit.disabled=loading||!input.validity.valid||!units;
    hint.textContent=!input.value?"Доступно до "+input.max.replace(".",",")+" ₽":
      !input.validity.valid?"Проверь сумму. Доступно до "+input.max.replace(".",",")+" ₽":
      !units?"Минимум "+(Math.ceil(fx*100)/100).toLocaleString("ru-RU")+" ₽":
      "В резерв уйдёт "+(units*fx).toLocaleString("ru-RU",{maximumFractionDigits:2})+" ₽";
    currencyIcons(hint);
  }
  function updateBox(){
    const box=find(".bn-dialog");
    if(!box.open)return;
    const key=extras[box.dataset.index][3],stake=key==="stake_start";
    const submit=box.querySelector('[type="submit"]'),input=box.querySelector("input");
    const c=policy();
    box.querySelector(".bn-info").textContent=extras[box.dataset.index][4].replace("2% разницы",percent(c.cash)+" разницы");
    if(key==="stake_start")box.querySelector(".bn-info").innerHTML=`
      <b>Баланс</b>Сумма в резерве. Сними её в любой момент, чтобы вернуть на единый баланс.
      <b>Подарок</b>Цена фиксируется при размещении. Сначала сними подарок, чтобы продать, улучшить или вывести его.
      <b>Общий лимит</b>${c.base} ₽ и ещё 1 ₽ за каждые ${c.step} ₽ оборота за последние 7 дней. Учитываем платные кейсы и апгрейды с запуска стейкинга. Если лимит снизится, доход в его пределах распределится пропорционально.
      <b>Доход</b>${percent(c.stake)} для новых размещений за каждые полные 24 часа отдельно для суммы и подарка. Расчёт ведётся в звёздах, рублёвый эквивалент дохода меняется с курсом. Забирай от ${c.minimum}&nbsp;₽ по текущему курсу. За неполные сутки дохода нет.`;
    currencyIcons(box.querySelector(".bn-info"));
    const ready=!!programs&&!loading;
    const daily=stake&&programs?.staking&&!programs.locked;
    box.querySelector(".bn-staking").hidden=!daily;
    box.querySelector("dl").hidden=stake&&!programs?.locked;
    if(daily){
      stakeView(box);
      return;
    }
    input.closest("label").hidden=input.disabled=true;
    if(stake&&programs?.locked)box.querySelector(".bn-info").textContent="Этот вклад оформлен на 7 дней. Сумма и бонус 0,1% вернутся автоматически. После этого станет доступен новый стейкинг.";
    const cashback=key==="cashback";
    const date=d=>d.toLocaleDateString("ru-RU",{day:"numeric",month:"short",timeZone:"UTC"});
    const monday=new Date();
    monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
    monday.setUTCHours(0,0,0,0);
    const day=n=>date(new Date(+monday+n*86400000));
    const deadline=new Date(+monday+7*86400000).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
    const reset=new Date();
    reset.setUTCHours(24,0,0,0);
    box.querySelector(".bn-caption").textContent=stake?(programs?.locked?"Размещено":"На балансе"):cashback?"За "+day(-7)+" – "+day(-1):"К получению";
    const value=box.querySelector(".bn-amount");
    value.textContent="—";
    if(programs){
      if(stake)value.textContent=(programs.locked||Math.floor(programs.funds/3))+" ⭐";
      else value.replaceChildren(window.ShadropCurrency.money(programs[key]/3000));
    }
    const rows=cashback?[["Ставка",percent(c.cash)],["Лимит за неделю",c.weekCap+" ⭐"],["Забрать до",deadline]]:
      stake?[["Доход за 7 дней","0,1%"],["Возврат",new Date(programs?.unlock).toLocaleString("ru-RU")]]:
      [["Ставка",percent(c.rake)],["Лимит в сутки",c.dayCap+" ⭐"],["Сброс лимита",reset.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})]];
    const details=box.querySelector("dl");
    details.replaceChildren();
    for(const [name,text] of rows){
      const dt=document.createElement("dt"),dd=document.createElement("dd");
      dt.textContent=name;
      dd.textContent=text;
      details.append(dt,dd);
    }
    box.querySelector("small").textContent=programs?.carry&&!stake?"Остаток "+amount(programs.carry)+" добавим к следующей награде.":"";
    currencyIcons(details);
    currencyIcons(value);
    currencyIcons(box.querySelector("small"));
    submit.textContent=loading?"Обрабатываю…":!programs?"Обновить":stake?"Размещено":"Забрать";
    submit.disabled=loading||ready&&(stake||!programs[key]);
  }
  async function loadPrograms(action="programs",mode){
    const id=wallet.getUser()?.id;
    if(!id||loading||root.hidden)return;
    const box=find(".bn-dialog"),msg=box.querySelector("output");
    const cmd={action};
    if(action==="stake_start"){
      if(!programs?.staking)return;
      cmd.source=box.dataset.source;
      cmd.mode=mode||(programs.staking.positions[cmd.source]?"remove":"add");
      if(cmd.mode==="add"){
        cmd.agreedRate=policy().stake;
        cmd.quote=programs.staking.quote;
        if(cmd.source==="balance")cmd.kopecks=Math.round(Number(box.querySelector("input").value)*100);
        else{
          const g=programs.staking.gifts.find(item=>String(item.id)===box.dataset.gift);
          if(!g)return;
          cmd.id=g.id;
          cmd.price=g.price;
        }
      }
      cmd.key=programs.key;
    }
    loading=true;
    lastRefresh=Date.now();
    updateBox();
    try{
      const data=await wallet.request(cmd);
      if(wallet.getUser()?.id!==id)return;
      if(!data.key)throw Error();
      programs=data.staking?data:{...data,staking:programs?.staking,terms:programs?.terms};
      if(action!=="programs"){
        if(cmd.mode){
          box.querySelector("input").value="";
          delete box.dataset.gift;
        }
        msg.textContent=cmd.mode?({claim:"Доход зачислен",remove:"Снято со стейкинга",add:"Размещено"})[cmd.mode]:data.claimed?"Получено "+amount(data.claimed):"Доступных начислений нет.";
        currencyIcons(msg);
        await wallet.sync();
      }
    }catch{
      programs=null;
      msg.textContent=cmd.mode?"Проверь историю и обнови данные. Возможно, изменился курс или лимит.":action==="programs"?"Не удалось загрузить бонусы.":"Обнови данные и проверь историю кошелька.";
    }finally{
      loading=false;
      showAmounts();
      updateBox();
    }
  }
  function setupPrograms(){
    const box=find(".bn-dialog");
    const grip=box.querySelector(".bn-grip");
    let pointer,startY,slide;
    grip.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||slide)return;
      pointer=e.pointerId;
      startY=e.clientY;
      grip.setPointerCapture(pointer);
    };
    grip.onpointermove=e=>{
      if(pointer===e.pointerId)box.style.transform="translateY("+Math.max(0,e.clientY-startY)+"px)";
    };
    grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=e=>{
      if(pointer!==e.pointerId)return;
      pointer=null;
      const close=e.type==="pointerup"&&e.clientY-startY>54;
      const from=box.style.transform;
      box.style.transform="";
      if(!from||matchMedia("(prefers-reduced-motion: reduce)").matches){
        if(close)box.close();
        return;
      }
      const end=close?innerHeight-box.getBoundingClientRect().top:0;
      slide=box.animate([{transform:from},{transform:"translateY("+end+"px)"}],{duration:170,easing:"ease-out"});
      slide.onfinish=()=>{
        slide=null;
        if(close)box.close();
      };
    };
    box.addEventListener("close",()=>{
      pointer=null;
      slide?.cancel();
      slide=null;
      box.style.transform="";
    });
    box.querySelector(".bn-close").onclick=()=>box.close();
    const help=box.querySelector(".bn-help"),info=box.querySelector(".bn-info");
    help.onclick=()=>{
      info.hidden=!info.hidden;
      help.setAttribute("aria-expanded",String(!info.hidden));
      box.querySelector(".bn-content").hidden=!info.hidden;
      const title=extras[box.dataset.index][0];
      box.querySelector("h2").textContent=info.hidden?title:"Как работает "+title.toLowerCase();
    };

    box.querySelector(".bn-income button").onclick=()=>loadPrograms("stake_start","claim");
    box.querySelector("input").oninput=()=>{
      box.querySelector("output").textContent="";
      if(programs?.staking)checkStake(box);
    };
    for(const tab of box.querySelectorAll("button[data-source]"))tab.onclick=()=>{
      box.querySelector("output").textContent="";
      box.dataset.source=tab.dataset.source;
      updateBox();
    };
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
    find(".bn-track .bn-unit").hidden=!next;
    find(".bn-track b span").textContent=next?"+"+next:"";
    const steps=ShadropLevels.rewardSteps();
    const current=user?steps.findLastIndex(step=>step.start<=level):-1;
    find(".bn-steps").querySelectorAll("li").forEach((el,i)=>{
      el.classList.toggle("is-rank",i===current);
      el.querySelector("b").firstChild.data="+"+steps[i].stars;
    });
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
    currencyIcons(row.querySelector("strong"));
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
        currencyIcons(row.querySelector("output"));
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
    currencyIcons(panel);
    panel.onclick=e=>{
      const b=e.target.closest("button");
      if(!b||taskBusy)return;
      if(!wallet.getUser())return document.querySelector(".sd-enter")?.click();
      const row=b.closest("article"),route=row.dataset.route;
      if(!row.dataset.stage)return loadTasks();
      if(b.classList.contains("ready")||route==="profile")return loadTasks(row);
      if(route==="cases" && ["ice","anime"].includes(row.dataset.task))return window.openShadropCase(row.dataset.task);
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
        currencyIcons(status);
        if(action==="promo")input.value="";
      }else if(data.bonusError==="subscription"){
        status.textContent="Подпишись на ";
        const link=document.createElement("a");
        link.href="https://t.me/shadrop_news";
        link.textContent="@shadrop_news";
        link.target="_blank";
        link.rel="noopener noreferrer";
        link.style.color="inherit";
        link.onclick=e=>{
          if(window.Telegram?.WebApp?.openTelegramLink){
            e.preventDefault();
            Telegram.WebApp.openTelegramLink(link.href);
          }
        };
        status.append(link," и нажми «Применить» ещё раз.");
      }else if(data.bonusError==="deposit"){
        const source={balance:"Stars и GRAM",all:"Все способы",gram:"GRAM",stars:"Stars",nft:"Подарки"}[data.depositSources];
        const day=v=>new Date(v).toLocaleDateString("ru-RU",{dateStyle:"short"});
        const period=data.lastDays?"за "+data.lastDays+" дн.":data.depositsFrom?
          day(data.depositsFrom)+" – "+day(Date.parse(data.depositsUntil)-1):"за всё время";
        status.textContent="Пополнения "+period+" · "+source+". Зачтено "+data.deposited+" из "+data.requiredDeposit+" ⭐";
        currencyIcons(status);
      }else status.textContent=({
        invalid:"Промокод недействителен или закончился.",used:"Ты уже использовал этот промокод.",
        paused:"Промокод на паузе.",level:"Нужен уровень "+data.requiredLevel+" или выше.",
        channelUnavailable:"Не удалось проверить подписку. Попробуй позже.",
        slow:"Подожди несколько секунд.",claimed:"Все доступные награды уже получены."
      })[data.bonusError]||"Награда пока недоступна.";
    }catch{status.textContent="Не удалось проверить начисление. Проверь историю кошелька."}
    finally{pending=false;paint();}
  }
  window.showBonuses=page=>{
    root=page;
    if(!page.firstElementChild){
      const steps=ShadropLevels.rewardSteps();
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
            <div class="bn-value"><span></span>⭐ <small>раз в 24 часа</small></div>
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
                <b>+${stars}⭐</b>
              </li>`).join("")}
            </ol>
            <div class="bn-track">
              <div><p class="bn-next"></p><b><span></span>⭐</b></div>
              <progress max="1" aria-label="Прогресс уровня"></progress>
            </div>
            <div class="bn-links"><button class="bn-claim" type="button"><span></span> ⭐</button><button type="button" class="bn-details"></button></div>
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
          <div class="bn-grip" aria-hidden="true"></div>
          <button type="button" aria-label="Закрыть" class="bn-close">×</button>
          <button type="button" class="bn-help" aria-label="Условия" aria-expanded="false">?</button>
          <h2 id="bn-title"></h2>
          <div class="bn-info" hidden></div>
          <div class="bn-content">
          <div class="bn-summary"><img alt=""><span class="bn-caption"></span><strong class="bn-amount"></strong></div>
          <dl></dl>
          <div class="bn-staking" hidden>
            <div class="bn-income"><span>Накоплено<b></b></span><button type="button">Забрать</button></div>
            <div class="bn-tabs">
              <button type="button" data-source="balance">Баланс</button>
              <button type="button" data-source="gifts">Подарки</button>
            </div>
            <div class="bn-quota">Свободный лимит <b></b></div>
            <progress aria-label="Использовано лимита"></progress>
            <div class="bn-placed"><b></b><span></span></div>
            <div class="bn-gifts"></div>
          </div>
          <form>
            <label>Сумма в рублях<input type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0" required></label>
            <small></small><output aria-live="polite"></output>

            <button type="submit"></button>
          </form>
          </div>
        </dialog>
        <div class="bn-tasks bn-list" hidden></div>`;
      setupPrograms();
      setupTasks();
      currencyIcons(find(".bn-value"));
      currencyIcons(find(".bn-levels"));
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
      else if(find(".bn-dialog").open&&programs?.staking&&Date.now()-lastRefresh>60000&&!loading)loadPrograms();
      else if(find(".bn-day button").disabled&&!pending)paint();
    },1000);
  };
})();
