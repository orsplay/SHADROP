(() => {
  const names = {
    admin_credit:"Начисление", level_reward:"Награда за уровень", sale:"Продажа подарка",
    gram_in:"Пополнение · GRAM", stars_in:"Пополнение · Stars", gift_in:"Внесён подарок", nft_in:"Внесён NFT",
    gram_out:"Вывод · GRAM", stars_out:"Вывод · Stars", gift_out:"Вывод подарка", nft_out:"Вывод NFT"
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
    row.querySelector("b").textContent = game
      ? upgrade ? "Апгрейд" : "Кейс · " + (window.SHADROP_CASES?.[e.kind]?.name || e.kind)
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
      amount.append(money(Math.abs(e.thirds)/3,pending || gift ? "" : positive ? "+" : "−"));
    }
    row.querySelector("time").textContent = date.format(new Date(e.created_at));
    return row;
  }

  function render(root) {
    const page = root.querySelector(".history-page");
    const find = s => page.querySelector(s);
    const list = find(".history-list"), more = find("[data-more]"), note = find("p");
    const wallet = window.ShadropBalance;
    find("[data-add]").onclick = () => window.ShadropWallet.open(true);
    find("[data-out]").onclick = () => window.ShadropWallet.open("withdraw");
    let filter = "all", cursor, serial = 0;
    async function load(reset) {
      const id = ++serial;
      if (reset) {
        cursor = null;
        list.replaceChildren();
        find("[data-current]").replaceChildren(window.ShadropWallet.money(wallet.getBalance()));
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
    page.refresh = () => load(true);
    page.refresh();
  }
  document.addEventListener("wallet:history",() => document.querySelector(".history-page")?.refresh());
  window.ShadropHistory = {render};
})();
