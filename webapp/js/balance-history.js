(() => {
  const names = {
    task_reward:"Задание", rakeback:"Рейкбэк", cashback:"Кешбэк", friends:"Бонус за друзей", stake_start:"Стейкинг", stake_release:"Возврат из стейкинга", stake_income:"Доход от стейкинга", stake_return:"Возврат стейкинга с бонусом",
    free_case:"Бесплатный кейс", admin_credit:"Начисление", level_reward:"Ежедневный бонус", level_up:"Награда за уровни", promo:"Промокод", sale:"Продажа подарка",
    gram_in:"Пополнение · GRAM", stars_refund:"Возврат · Stars", stars_in:"Пополнение · Stars", gift_in:"Внесён подарок", nft_in:"Внесён NFT",
    gram_out:"Вывод · GRAM", stars_out:"Вывод · Stars", gift_out:"Вывод подарка", nft_out:"Вывод подарка"
  };
  const statuses = {pending:"Ожидает", processing:"В работе", paid:"Выполнено", rejected:"Отклонено", cancelled:"Отменено"};
  const date = new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
  function gameDetails(e,name) {
    const d=GameTools.sheet(name);
    d.classList.add("history-detail");
    const mode=e.mode || (e.kind==="upgrade"?"upgrade":e.kind==="rocket"?"rocket":"cases");
    const {money}=window.ShadropWallet;
    const info=e.details||{};
    const factor=x=>"×"+String(x/100).replace(".",",");
    const total=n=>money(n/3,n>0?"+":"");
    function add(tag,content) {
      const node=document.createElement(tag);
      if(content!=null)node.append(content);
      d.append(node);
      return node;
    }
    function field(label,value) {
      const row=add("div");
      row.className="history-fact";
      const result=document.createElement("strong");
      result.append(value);
      row.append(label,result);
    }
    add("p",date.format(new Date(e.created_at)));
    if(info.round)field("Раунд","№"+info.round);
    if(info.quantity)field("Открыто кейсов",info.quantity);
    field(mode==="cases"?"Стоимость":"Ставка",money(e.cost/3));
    if(mode==="rocket"){
      if(e.title)field("Подарок",e.title);
      field("Результат",e.status==="lost"?"Проигрыш":info.result==="auto"?"Автовывод":"Ручной вывод");
      if(info.paid)field("Множитель",factor(info.paid));
      if(info.paid&&e.title)field("Возврат",e.title);
      field("На баланс",money(info.credit/3));
    }else{
      if(mode==="upgrade"&&info.target)field("Цель",e.title||money(info.target/3));
      if(mode==="cases"&&e.title)field("Призы",e.title);
      field("Выигрыш",money(e.thirds/3));
    }
    field("Итог игры",total(e.thirds-e.cost));
    add("h3",({rocket:"Ракета",upgrade:"Апгрейд",cases:"Кейсы"})[mode]+" · За всё время");
    const note=add("p","Загружаем статистику…");
    async function summary(){
      try{
        const data=await window.ShadropBalance.request({action:"wallet",filter:"games",summary:mode});
        if(!d.open)return;
        if(!Number.isFinite(data.games))throw Error();
        note.remove();
        field("Завершено игр",data.games);
        field(mode==="cases"?"В плюсе":"Выигрышей",data.wins);
        field(mode==="rocket"?"Рекорд вывода":"Макс. выигрыш",data.best==null?"—":mode==="rocket"?factor(data.best):money(data.best/3));
        field("Общий результат",total(data.net));
      }catch{
        note.textContent="Не удалось загрузить статистику.";
        const retry=add("button","Повторить");
        retry.onclick=()=>{retry.remove();note.textContent="Загружаем…";summary()};
      }
    }
    d.showModal();
    summary();
  }
  function line(e) {
    const row = document.createElement("article");
    row.className = "history-row";
    row.innerHTML = '<i aria-hidden="true"></i><div><b></b><small></small><time></time></div><strong></strong>';
    const game = e.category === "games", upgrade = e.kind === "upgrade", rocket = e.kind === "rocket";
    const pending = !game && e.status !== "paid";
    const gift = /^(gift|nft)_/.test(e.kind);
    const positive = game ? e.thirds > e.cost : e.thirds > 0;
    row.dataset.tone = pending || gift || (game && e.thirds === e.cost) ? "neutral" : positive ? "plus" : "minus";
    row.querySelector("i").textContent = game ? (upgrade ? "↟" : "◇") : positive ? "↙" : "↗";
    const art={stars_in:"star",gram_in:"gram",nft_in:"gift",gift_in:"gift",cashback:"cashback",friends:"friends",level_up:"trophy",level_reward:"trophy",task_reward:"bell",stars_refund:"wallet"}[e.kind];
    if(!game&&(art||e.category==="out")){
      const image=new Image();
      image.alt="";
      const icon=e.category==="out"?({paid:"success",pending:"pending",processing:"pending",cancelled:"error",rejected:"error"}[e.status]||"wallet"):art;
      image.src=({star:"assets/icons/telegram-star.png?history",gram:"assets/icons/gramm.png",gift:"catalog_export/Gift_5170250947678437525/base.webp"})[icon]||"assets/icons/shadrop-3d/"+icon+".png";
      row.querySelector("i").replaceChildren(image);
    }
    const box = window.SHADROP_CASES?.[e.kind] || window.SHADROP_CASES?.[e.kind+"v2"];
    if(game){
      const image = new Image();
      image.alt = "";
      image.src = rocket ? "assets/icons/games/redo-rocket.png" : upgrade ? "assets/icons/light/games/upgrade.webp" : box?.image || "assets/icons/light/games/cases.webp";
      row.querySelector("i").replaceChildren(image);
    }
    row.querySelector("b").textContent = game
      ? rocket ? "Ракета" : upgrade ? "Апгрейд" : "Кейс · " + (box?.name || e.kind)
      : names[e.kind] || (e.category === "out" ? "Вывод" : e.category === "in" ? "Пополнение" : "Операция");
    const detail = row.querySelector("small");
    const amount = row.querySelector("strong");
    const {money} = window.ShadropWallet;
    if (game) {
      row.setAttribute("role","button");
      row.setAttribute("aria-haspopup","dialog");
      row.tabIndex=0;
      row.onclick=()=>gameDetails(e,row.querySelector("b").textContent);
      row.onkeydown=event=>{
        if(event.key==="Enter"||event.key===" "){event.preventDefault();row.click()}
      };
      detail.append(rocket || upgrade ? (e.status === "won" ? "Выигрыш" : "Проигрыш") : "Открытие", " · Ставка ", money(e.cost/3));
      if (rocket && e.details?.paid) detail.append(" · ×"+String(e.details.paid/100).replace(".",","));
      if (e.title && e.status !== "lost") detail.append(" · " + e.title);
      const net = e.thirds - e.cost;
      amount.append(money(Math.abs(net)/3,net > 0 ? "+" : net < 0 ? "−" : ""));
      amount.append(document.createElement("small"));
      amount.lastChild.textContent = "Итог игры";
    } else {
      detail.textContent = [e.title,statuses[e.status]].filter(Boolean).join(" · ");
      amount.append(e.kind==="nft_out" ? "1 шт." : money(Math.abs(e.thirds)/3,pending || gift ? "" : positive ? "+" : "−"));
    }
    row.querySelector("time").textContent = date.format(new Date(e.created_at));
    return row;
  }

  let initial = "history";
  function open(tab) {
    initial = tab;
    setActive(document.querySelector('.nav-item[data-page="profile"]'),"balance-history");
  }
  function render(root) {
    const page = root.querySelector(".history-page");
    const find = s => page.querySelector(s);
    const list = find(".history-list"), more = find("[data-more]"), note = find("p");
    const wallet = window.ShadropBalance;
    const panel = find(".wallet-panel");
    let filter = "all", cursor, serial = 0;
    async function load(reset) {
      const id = ++serial;
      if (reset) {
        cursor = null;
        list.replaceChildren();
        for (const b of page.querySelectorAll("[data-filter]")) b.setAttribute("aria-pressed",b.dataset.filter === filter);
      }
      more.hidden = true;
      note.textContent = "Загрузка…";
      try {
        const {entries} = await wallet.request({action:"wallet",filter,before:cursor?.created_at,ref:cursor?.ref});
        if (id !== serial || !page.isConnected) return;
        const batch = entries.slice(0,20);
        list.append(...batch.map(line));
        cursor = batch.at(-1);
        note.textContent = list.childElementCount ? "" : {all:"Операций пока нет",in:"Пополнений пока нет",out:"Выводов пока нет",games:"Игр пока нет"}[filter];
        more.textContent = "Показать ещё";
        more.hidden = entries.length <= 20;
      } catch {
        if (id !== serial) return;
        note.textContent = "Не удалось загрузить историю";
        more.textContent = "Повторить";
        more.hidden = false;
      }
    }
    more.onclick = () => load(false);
    for (const b of page.querySelectorAll("[data-filter]")) b.onclick = () => {
      if (filter !== b.dataset.filter) { filter = b.dataset.filter; load(true); }
    };
    function select(tab) {
      window.ShadropStories?.stop();
      const history = tab === "history";
      find(".history-actions").style.setProperty("--offset",history?"200%":tab==="withdraw"?"100%":"0%");
      panel.hidden = history;
      find("[data-ledger]").hidden = !history;
      for (const b of page.querySelectorAll("[data-section]"))
        b.setAttribute("aria-pressed",b.dataset.section === (tab==="gift"?"deposit":tab));
      if (!history) window.ShadropWallet.mountForm(panel,tab);
      page.refresh();
    }
    page.refresh = () => {
      find("[data-current]").replaceChildren(window.ShadropWallet.money(wallet.getBalance()));
      if(panel.hidden) load(true);
    };
    for(const b of page.querySelectorAll("[data-section]")) b.onclick=()=>select(b.dataset.section);
    select(initial);
    initial="history";
  }
  document.addEventListener("wallet:history",() => document.querySelector(".history-page")?.refresh());
  window.ShadropHistory = {render,open};
})();
