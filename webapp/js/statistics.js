(() => {
  "use strict";
  const {state,amount,price} = window.ShadropProfileData;
  function render(root) {
    const find = selector => root.querySelector(selector);
    const {games,wins,turnover,best} = state;
    const rate = games ? Math.round(wins * 1000 / games) / 10 : 0;
    find("[data-rate]").textContent = amount(rate) + "%";
    // Only completed upgrade rounds contribute to the current session.
    const plural = new Intl.PluralRules("ru").select(games);
    const unit = {one:"раунд",few:"раунда"}[plural] || "раундов";
    find(".stats-hero img").hidden = !games;
    find("[data-favorite]").textContent = games ? "Апгрейд" : "";
    find("[data-score]").textContent = games ? amount(games) + " " + unit : "Пока нет игр";
    find("[data-multiplier]").textContent = state.bestMultiplier
      ? "×" + state.bestMultiplier.toLocaleString("ru-RU",{maximumFractionDigits:2}) : "—";
    find("[data-games]").textContent = amount(games);
    find("[data-wins]").textContent = amount(wins);
    find("[data-turnover]").replaceChildren(price(turnover));
    find("[data-average]").replaceChildren(price(games ? Math.round(turnover * 100 / games) / 100 : 0));
    find("[data-items]").textContent = amount(state.items.length);
    find("[data-achievements]").textContent = amount(state.achievements);
    const image = find(".stats-record>img");
    image.hidden = !best;
    if (best) { image.removeAttribute("data-unit"); image.src = state.bestImage || window.ShadropWallet.icon(); }
    find(".stats-record strong").textContent = best ? state.bestName || window.ShadropWallet.name : "Пока нет побед";
    find(".stats-record span").replaceChildren(best ? price(best) : "");
  }
  window.ShadropStatistics = {render};
})();
