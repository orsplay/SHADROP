(() => {
  "use strict";
  const {state,amount,price} = window.ShadropProfileData;
  function giftCount(n) {
    const form = new Intl.PluralRules("ru").select(n);
    return amount(n) + " " + ({one:"подарок", few:"подарка"}[form] || "подарков");
  }

  function inventoryCard(gift, onSelect) {
    const card = window.ShadropGiftsUI.createGiftCard(gift);
    if(gift.staked){
      const badge=document.createElement("span");
      badge.className="inv-staked";
      badge.textContent="В стейкинге";
      card.append(badge);
    }
    card.tabIndex = 0;
    card.setAttribute("role","button");
    card.setAttribute("aria-label",gift.name + ", " + window.ShadropWallet.label(gift.price)+(gift.staked?", в стейкинге":""));

    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.click(); }
    });
    card.addEventListener("click", typeof onSelect==="function" ? onSelect : () => card.dispatchEvent(
      new CustomEvent("inventory:inspect",{bubbles:true,detail:gift})
    ));
    return card;
  }

  const closeIcon='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6 18 18M18 6 6 18"/></svg>';
  async function sellGift(modal,gift,status){
    const controls=[...modal.querySelectorAll("button:not(:disabled)")];
    controls.forEach(button=>button.disabled=true);
    const preventClose=e=>e.preventDefault();
    modal.addEventListener("cancel",preventClose);
    status.textContent="";
    try{
      const result=await window.ShadropBalance.sell(gift.id);
      if(result.sold)modal.close();
      else status.textContent="Подарка уже нет в инвентаре.";
    }catch{
      status.textContent="Ошибка связи. Повторите продажу.";
    }finally{
      modal.removeEventListener("cancel",preventClose);
      controls.forEach(button=>button.disabled=false);
    }
  }

  function giftDialog(parent,gift,upgrade,format=""){
    const modal=document.createElement("dialog");
    modal.className="gift-decision";
    modal.classList.add("gift-win");
    modal.dataset.rarity=gift.tier?.key||gift.rarity||window.ShadropGifts.getRarity(gift.price);
    modal.innerHTML=`
      <button class="gd-close" type="button" aria-label="Закрыть">${closeIcon}</button>
      <img alt=""><h2></h2><p></p><div role="alert"></div>
      <button class="gd-alt" type="button"></button>
      <button class="gd-sell" type="button"></button>`;
    const [close,alt,sell]=modal.querySelectorAll("button");
    const title="Вы выиграли!";
    modal.setAttribute("aria-label",title);
    const image=modal.querySelector("img");
    image.src=gift.stars?window.ShadropCurrency.icon():gift.image;
    modal.querySelector("h2").textContent=title;
    close.onclick=()=>modal.close();
    modal.onclose=()=>modal.remove();
    if(gift.stars){
      image.dataset.unit=window.ShadropCurrency.code;
      image.alt=window.ShadropCurrency.name;
      const amount=document.createElement("b");
      amount.dataset.precise=format;
      window.ShadropCurrency.bind(amount,gift.value,"+");
      modal.querySelector("p").append(amount," на баланс");
      sell.textContent="Отлично";
      sell.onclick=close.onclick;
      alt.remove();
    }else{
      modal.querySelector("p").textContent=[gift.collection,gift.name].filter(Boolean).join(" · ");
      alt.textContent="Улучшить";
      if(format==="case")sell.append("Продать за ",window.ShadropCurrency.money(gift.price,"",format));
      else sell.textContent="Продать за "+window.ShadropWallet.label(gift.price);
      const rules=window.ShadropBalance.getRules();
      sell.disabled=rules.sale===false;
      alt.disabled=rules.upgrade===false||rules.gift_upgrade===false;
      alt.onclick=()=>{modal.close();upgrade(gift)};
      sell.onclick=()=>sellGift(modal,gift,modal.querySelector('[role=alert]'));
    }
    parent.append(modal);
    modal.showModal();
  }
  function init({profile,content,dialog,body,show,paint}) {
    document.addEventListener("pointerdown", event => {
      const menu = content.querySelector(".inv-sort[open]");
      if (menu && !menu.contains(event.target)) menu.open = false;
    });
    const canSell=g=>g.id!=null && g.price>0 && !g.locked && !g.staked && !g.withdraw_pending;
    function confirmSale(){
      const wallet=window.ShadropBalance;
      const owner=wallet.getUser()?.telegram_id;
      const batch=state.items.filter(canSell).map(({id,price})=>({id,price}));
      if(!owner||!batch.length||wallet.getRules().sale===false)return;
      show("Продать всё?","");
      body.innerHTML=`<div class="inv-sale-total"></div>
        <p role="status">Сумма поступит на баланс. Отменить продажу нельзя.</p>
        <div class="pf-actions inv-sale-actions"><button>Продать всё</button><button>Отмена</button></div>`;
      body.querySelector(".inv-sale-total").append(giftCount(batch.length),price(batch.reduce((n,g)=>n+g.price,0)));
      const [confirm,cancel]=body.querySelectorAll("button");
      const status=body.querySelector('[role="status"]');
      const close=dialog.querySelector('[data-pf="close"]');
      cancel.onclick=()=>dialog.close();
      confirm.onclick=async()=>{
        if(dialog.hasAttribute("data-selling"))return;
        dialog.dataset.selling="";
        confirm.disabled=cancel.disabled=close.disabled=true;
        const prevent=e=>e.preventDefault();
        dialog.addEventListener("cancel",prevent);
        let sold=0, failed=false;
        try{
          for(const gift of batch){
            if(!dialog.open || wallet.getUser()?.telegram_id!==owner || wallet.getRules().sale===false)break;
            if(!state.items.some(g=>g.id===gift.id && g.price===gift.price && canSell(g)))continue;
            status.textContent="Продаём подарки · "+sold+" из "+batch.length;
            const result=await wallet.sell(gift.id);
            if(result.sold)sold++;
          }
        }catch{
          failed=true;
          await wallet.sync().catch(()=>{});
        }finally{
          delete dialog.dataset.selling;
          dialog.removeEventListener("cancel",prevent);
          close.disabled=false;
          if(profile.dataset.page==="inventory")profile.showPage("inventory");
          const report="Продано "+sold+" из "+batch.length;
          profile.notify(failed?report+". Проверьте остаток в инвентаре.":report);
        }
      };
    }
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
      const sellAll=body.querySelector(".inv-sell-all");
      sellAll.onclick=confirmSale;
      const more = body.querySelector(".inv-more");
      const list = body.querySelector(".pf-grid");
      input.value = query;

      let limit = 30;
      function render() {
        const text = query.trim().toLowerCase();
        sellAll.hidden=!!text || window.ShadropBalance.getRules().sale===false || !state.items.some(canSell);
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

    dialog.querySelector('[data-pf="close"]').innerHTML=closeIcon;
    profile.addEventListener("inventory:inspect", ({detail:gift}) => {

      show("Подарок","");
      body.innerHTML = `
        <div class="inv-detail">
          <div class="inv-art"><img alt=""></div><h3></h3><span></span>
          <div class="pf-actions"><button>Продать за </button><button>Вывести в Telegram</button></div>
          <p role="status"></p>
        </div>`;
      body.querySelector("img").src = gift.image;
      body.querySelector(".inv-art").dataset.rarity=gift.rarity||window.ShadropGifts.getRarity(gift.price);
      const tint = gift.rarity_color || gift.rarityColor;
      if (tint && CSS.supports("color",tint)) body.querySelector(".inv-art").style.setProperty("--tint",tint);
      body.querySelector("h3").textContent = gift.name;
      body.querySelector("span").textContent = gift.collection || "";
      const [sell,withdraw]=body.querySelectorAll(".pf-actions button");
      const status=body.querySelector('[role="status"]');
      if(gift.staked){
        status.textContent="Подарок в стейкинге. Чтобы использовать его, открой «Бонусы» → «Стейкинг» и сними подарок.";
        sell.remove();
        withdraw.textContent="Перейти в бонусы";
        withdraw.onclick=()=>{
          dialog.close();
          document.querySelector('.nav-item[data-page="bonuses"]').click();
        };
        return;
      }
      withdraw.disabled=true;
      sell.append(price(gift.price));
      sell.disabled=gift.price<=0||window.ShadropBalance.getRules().sale===false;
      const actions=sell.parentElement;
      sell.onclick=()=>{
        const cancel=document.createElement("button");
        const confirm=document.createElement("button");
        cancel.textContent="Отмена";
        confirm.textContent="Подтвердить продажу";
        const title=dialog.querySelector("h2");
        const original=title.textContent;
        title.textContent="Продать за "+window.ShadropWallet.label(gift.price)+"?";
        actions.replaceChildren(cancel,confirm);
        cancel.onclick=()=>{
          status.textContent="";
          title.textContent=original;
          actions.replaceChildren(sell,withdraw);
        };
        confirm.onclick=()=>sellGift(dialog,gift,status);
      };
    });
    return inventory;
  }
  window.ShadropInventory = {init,giftDialog,card:inventoryCard,giftCount};
})();
