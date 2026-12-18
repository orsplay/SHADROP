(() => {
  "use strict";
  const {state,amount,price} = window.ShadropProfileData;
  function giftCount(n) {
    const form = new Intl.PluralRules("ru").select(n);
    return amount(n) + " " + ({one:"подарок", few:"подарка"}[form] || "подарков");
  }

  function inventoryCard(gift, onSelect) {
    const card = window.ShadropGiftsUI.createGiftCard(gift);
    card.tabIndex = 0;
    card.setAttribute("role","button");
    card.setAttribute("aria-label",gift.name + ", " + window.ShadropWallet.label(gift.price));

    if (gift.demoReward) {
      const badge = document.createElement("span");
      badge.className = "pf-demo-tag";
      badge.textContent = "Демо";
      card.append(badge);
    }
    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.click(); }
    });
    card.addEventListener("click", typeof onSelect==="function" ? onSelect : () => card.dispatchEvent(
      new CustomEvent("inventory:inspect",{bubbles:true,detail:gift})
    ));
    return card;
  }

  function init({profile,content,dialog,body,show,paint}) {
    document.addEventListener("pointerdown", event => {
      const menu = content.querySelector(".inv-sort[open]");
      if (menu && !menu.contains(event.target)) menu.open = false;
    });
    function inventory() {
      const body = content;
      let query = "", order = "default";
      if (!state.items.length) {
        const empty = profile.querySelector("[data-empty]").cloneNode(true);
        empty.querySelector("span").textContent = "Внеси тестовый NFT";
        body.replaceChildren(empty);
        return;
      }
      const input = body.querySelector("input"), sort = body.querySelector(".inv-sort");
      const options = [
        ["default","По порядку","M4 6H20M4 12H20M4 18H20"],
        ["asc","Дешевле","M4 6H12M4 11H10M4 16H8M17 19V5M13 9L17 5L21 9"],
        ["desc","Дороже","M4 6H12M4 11H10M4 16H8M17 5V19M13 15L17 19L21 15"],
      ];
      for (const [value,name,path] of options) {
        const button = document.createElement("button");
        button.dataset.sort = value;
        button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>';
        button.append(name);
        button.onclick = () => {
          order = value;
          sort.querySelector("summary span").textContent = name;
          sort.open = false;
          limit = 30;
          render();
        };
        sort.querySelector(".inv-options").append(button);
      }
      sort.onkeydown = e => {
        if (e.key === "Escape") { sort.open = false; sort.querySelector("summary").focus(); }
      };
      const more = body.querySelector(".inv-more");
      const list = body.querySelector(".pf-grid");
      input.value = query;

      let limit = 30;
      function render() {
        const text = query.trim().toLowerCase();
        for (const btn of sort.querySelectorAll("[data-sort]")) btn.setAttribute("aria-pressed",btn.dataset.sort === order);
        sort.classList.toggle("filtered", order !== "default");
        const items = state.items.filter(g =>
          [g.name,g.collection].some(s => (s || "").toLowerCase().includes(text)));
        if (order !== "default") items.sort((a,b) => order === "desc" ? b.price-a.price : a.price-b.price);

        body.querySelector(".inv-summary span").replaceChildren(giftCount(items.length) + " · ", price(items.reduce((n,g) => n + g.price,0)));
        list.replaceChildren(...items.slice(0,limit).map(inventoryCard));
        body.querySelector("p").hidden = !!items.length;
        more.hidden = limit >= items.length;
      }
      input.oninput = () => { query = input.value; limit = 30; render(); };


      more.onclick = () => { limit += 30; render(); };
      render();
    }

    profile.addEventListener("inventory:inspect", ({detail:gift}) => {

      show("Подарок","");
      body.innerHTML = `
        <div class="inv-detail">
          <div class="inv-art"><img alt=""></div><h3></h3><span></span>
          <div class="pf-actions"><button>Продать за </button><button>Вывести в Telegram</button></div>
          <p role="status"></p>
        </div>`;
      body.querySelector("img").src = gift.image;
      const tint = gift.rarity_color || gift.rarityColor;
      if (tint && CSS.supports("color",tint)) body.querySelector(".inv-art").style.setProperty("--tint",tint);
      body.querySelector("h3").textContent = gift.name;
      body.querySelector("span").textContent = [gift.collection, gift.demoReward && "Демо · до перезагрузки"].filter(Boolean).join(" · ");

      const [sell, withdraw] = body.querySelectorAll("button");
      sell.append(price(gift.price));
      const status = body.querySelector("p");
      withdraw.onclick = () => {
        status.textContent = gift.demoReward ? "Демо-подарки нельзя вывести." : "Вывод NFT пока не подключён.";
      };
      sell.onclick = () => {
        if (!gift.demoReward) {
          status.textContent = "Продажа реальных подарков пока не подключена.";
          return;
        }
        show("Продать подарок?","");
        const payout = document.createElement("div");
        payout.className = "inv-payout";
        payout.append("На баланс придёт ", price(gift.price));
        body.append(payout);
        const buttons = document.createElement("div");
        buttons.className = "pf-actions inv-confirm";
        const confirm = document.createElement("button"), cancel = document.createElement("button");
        confirm.textContent = "Продать";
        cancel.textContent = "Оставить";
        cancel.onclick = () => dialog.close();
        confirm.onclick = async () => {
          const index = state.items.indexOf(gift);
          const wallet = window.ShadropBalance;
          const total = wallet.getDemoBalance() + gift.price;
          if (index < 0 || !Number.isSafeInteger(total)) return show("Продажа недоступна","Проверь подарок и баланс.");
          if (gift.selling) return;
          gift.selling = true;
          confirm.disabled = cancel.disabled = true;
          try {
            await wallet.operate("sale",gift.price,gift.walletId?{gift_key:gift.walletId}:{});
            const current = state.items.indexOf(gift);
            if (current >= 0) state.items.splice(current,1);
            paint(profile);
            if (dialog.open && buttons.isConnected) profile.showPage(profile.dataset.page);
            else if (profile.dataset.page === "inventory") profile.showPage("inventory");
          } catch (error) {
            if (dialog.open && buttons.isConnected) show("Продажа недоступна", error.message);
          } finally {
            delete gift.selling;
          }
        };
        buttons.append(cancel,confirm);
        body.append(buttons);
      };
    });
    return inventory;
  }
  window.ShadropInventory = {init,card:inventoryCard,giftCount};
})();
