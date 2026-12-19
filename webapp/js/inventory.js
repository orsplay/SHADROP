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
        empty.querySelector("span").textContent = "Здесь появятся твои подарки";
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
      body.querySelector("span").textContent = gift.collection || "";
      const [sell,withdraw]=body.querySelectorAll(".pf-actions button");
      const status=body.querySelector('[role="status"]');
      withdraw.disabled=true;
      sell.append(price(gift.price));
      sell.disabled=gift.price<=0;
      sell.onclick=async()=>{
        if(sell.disabled||!confirm("Продать «"+gift.name+"» за "+window.ShadropWallet.label(gift.price)+"?"))return;
        sell.disabled=true;
        status.textContent="Продаём…";
        try{
          const result=await window.ShadropBalance.sell(gift.id);
          status.textContent=result.sold?"Продано · +"+window.ShadropWallet.label(result.sale_price):"Подарка уже нет в инвентаре.";
          withdraw.disabled=true;
        }catch{
          status.textContent="Не удалось проверить продажу. Повторите запрос.";
          sell.disabled=false;
        }
      };
    });
    return inventory;
  }
  window.ShadropInventory = {init,card:inventoryCard,giftCount};
})();
