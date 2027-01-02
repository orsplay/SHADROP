(() => {
  const names = {
    task_reward:"Задание", rakeback:"Рейкбэк", cashback:"Кешбэк", friends:"Бонус за друзей", stake_start:"Стейкинг", stake_release:"Возврат из стейкинга", stake_income:"Доход от стейкинга", stake_return:"Возврат стейкинга с бонусом",
    free_case:"Бесплатный кейс", admin_credit:"Начисление", level_reward:"Ежедневный бонус", level_up:"Награда за уровни", promo:"Промокод", sale:"Продажа подарка",
    gram_in:"Пополнение · GRAM", stars_refund:"Возврат · Stars", stars_in:"Пополнение · Stars", gift_in:"Внесён подарок", nft_in:"Внесён NFT",
    gram_out:"Вывод · GRAM", stars_out:"Вывод · Stars", gift_out:"Вывод подарка", nft_out:"Вывод подарка"
  };
  const statuses = {pending:"Ожидает", processing:"В работе", paid:"Выполнено", rejected:"Отклонено", cancelled:"Отменено"};
  const date = new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
  function line(e) {
    const row = document.createElement("article");
    row.className = "history-row";
    row.innerHTML = '<i aria-hidden="true"></i><div><b></b><small></small><time></time></div><strong></strong>';
    const game = e.category === "games", upgrade = e.kind === "upgrade";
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
      image.src = upgrade ? "assets/icons/light/games/upgrade.webp" : box?.image || "assets/icons/light/games/cases.webp";
      row.querySelector("i").replaceChildren(image);
    }
    row.querySelector("b").textContent = game
      ? upgrade ? "Апгрейд" : "Кейс · " + (box?.name || e.kind)
      : names[e.kind] || (e.category === "out" ? "Вывод" : e.category === "in" ? "Пополнение" : "Операция");
    const detail = row.querySelector("small");
    const amount = row.querySelector("strong");
    const {money} = window.ShadropWallet;
    if (game) {
      detail.append(upgrade ? (e.status === "won" ? "Выигрыш" : "Проигрыш") : "Открытие", " · Ставка ", money(e.cost/3));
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
    const rocket = find(".history-rocket");
    let statsRequest = 0;
    async function loadStats() {
      const id = ++statsRequest;
      rocket.hidden = filter !== "games";
      if (rocket.hidden) return;
      const retry = find("[data-retry]");
      retry.hidden = true;
      find(".history-rocket dl").hidden = false;
      for (const cell of rocket.querySelectorAll("dd")) cell.textContent = "…";
      try {
        const data = await wallet.request({action:"rocket",mode:"stats"});
        if (id !== statsRequest || !page.isConnected) return;
        if (!Number.isFinite(data.games)) throw Error();
        const net = find("[data-net]");
        net.dataset.tone = data.net > 0 ? "plus" : data.net < 0 ? "minus" : "neutral";
        net.replaceChildren(window.ShadropWallet.money(data.net/3,data.net>0?"+":""));
        find("[data-best]").textContent = data.best ? "×"+String(data.best/100).replace(".",",") : "—";
        find("[data-games]").textContent = data.games;
        find("[data-wins]").textContent = data.wins;
      } catch {
        if (id !== statsRequest) return;
        find(".history-rocket dl").hidden = true;
        retry.hidden = false;
      }
    }
    find("[data-retry]").onclick = loadStats;
    async function load(reset) {
      const id = ++serial;
      if (reset) {
        cursor = null;
        loadStats();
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
        note.textContent = list.childElementCount ? "" : {all:"Операций пока нет",in:"Пополнений пока нет",out:"Выводов пока нет",games:""}[filter];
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
