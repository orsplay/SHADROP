(() => {
  "use strict";
  const {state,amount,price} = window.ShadropProfileData;
  function render(root) {
    const find = selector => root.querySelector(selector);
    const {games,wins,turnover,best} = state;
    const rate = games ? Math.round(wins * 1000 / games) / 10 : 0;
    find("[data-rate]").textContent = amount(rate) + "%";
    find(".stats-arc").style.strokeDashoffset = 100 - rate;
    find("[data-score]").textContent = games ? "Побед " + amount(wins) + " из " + amount(games) : "Пока нет игр";
    find("[data-games]").textContent = amount(games);
    find("[data-wins]").textContent = amount(wins);
    find("[data-turnover]").replaceChildren(price(turnover));
    find("[data-average]").replaceChildren(price(games ? Math.round(turnover * 100 / games) / 100 : 0));
    find("[data-items]").textContent = amount(state.items.length);
    find("[data-achievements]").textContent = amount(state.achievements);
    const image = find(".stats-record>img");
    image.hidden = !best;
    if (best) image.src = state.bestImage || "assets/icons/telegram-star.png";
    find(".stats-record strong").textContent = best ? state.bestName || "Звёзды" : "Пока нет побед";
    find(".stats-record span").replaceChildren(best ? price(best) : "");
  }
  window.ShadropStatistics = {render};
})();
