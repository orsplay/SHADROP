(() => {
  "use strict";
  const {price,amount} = window.ShadropProfileData;
  const names = {gram_in:"Пополнение · GRAM",gram_out:"Вывод · GRAM",stars_out:"Вывод · Звезды",gift_out:"Вывод · Подарок",level_reward:"Награда за уровень",credit:"Пополнение",sale:"Продажа подарка",stake:"Ставка",win:"Выигрыш"};
  let entries = [], previous = 0;
  function refresh() {
    const page = document.querySelector(".history-page");
    if (page) render(page);
  }
  document.addEventListener("wallet:history", ({detail}) => {
    entries = detail;
    refresh();
  });
  document.addEventListener("demo-balance:updated", ({detail}) => {
    const delta = detail.balance - previous;
    previous = detail.balance;
    if (delta && window.ShadropBalance.local) {
      entries.unshift({amount:delta,date:new Date(),type:detail.kind || (delta > 0 ? "Поступление" : "Списание")});
      entries = entries.slice(0,100);
      refresh();
    }
  });
  document.addEventListener("currency:changed",refresh);
  function render(root) {
    const price=window.ShadropWallet.money;
    const page = root.matches(".history-page") ? root : root.querySelector(".history-page");
    const find = sel => page.querySelector(sel);
    const wallet = window.ShadropBalance;
    find("[data-current]").replaceChildren(price(wallet.getDemoBalance()));
    const total = sign => entries.reduce((sum,row) => sum + Math.max(0,sign*row.amount),0);
    find("[data-plus]").replaceChildren(price(total(1)));
    find("[data-minus]").replaceChildren(price(total(-1)));
    
      
    const list = find(".history-list");
    const buttons = page.querySelectorAll("[data-filter]");
    function filter(mode) {
      page.dataset.mode = mode;
      for (const button of buttons) button.setAttribute("aria-pressed",button.dataset.filter === mode);
      list.replaceChildren();
      for (const entry of entries) {
        const income = entry.amount > 0;
        if (mode !== "all" && (mode === "in") !== income) continue;
        const row = find("template").content.firstElementChild.cloneNode(true);
        row.querySelector("b").textContent = names[entry.type] || entry.type;
        row.querySelector("small").textContent = new Date(entry.date).toLocaleString("ru-RU",{
          day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
        row.classList.toggle("income",income);
        row.querySelector("strong").append(price(Math.abs(entry.amount),income ? "+" : "−"));
        list.append(row);
      }
      if (!list.childElementCount) {
        const empty = find("[data-empty-history]").content.cloneNode(true);
        if (mode !== "all") empty.querySelector("strong").textContent =
          mode === "in" ? "Поступлений пока нет" : "Списаний пока нет";
        empty.querySelector("small").textContent = {
          all: "Здесь появится история движения средств на твоём балансе.",
          in: "Здесь появятся пополнения, выигрыши и продажи подарков.",
          out: "Здесь появятся ставки с баланса и другие списания."
        }[mode];
        list.append(empty);
      }
    }
    for (const button of buttons) button.onclick = () => filter(button.dataset.filter);
    filter(page.dataset.mode || "all");
  }
  window.ShadropHistory = {render};
})();
