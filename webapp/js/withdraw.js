window.ShadropWithdrawal={
  title:"Вывод",

  template:'<section class="wc-withdrawal" hidden><div class="wc-out-help">Выберите подарок. Вывод — 25 Telegram Stars.</div><div class="wc-gifts pf-grid"></div></section>',
  available(){
    return ShadropProfileData.state.availableItems.filter(g=>g.id!=null);
  },
  confirm(g,user){
    const dialog=document.createElement("dialog");
    dialog.className="wc-confirm";
    dialog.innerHTML='<img alt=""><h3>Вывод подарка</h3><strong></strong><div></div><small>Подарок передадим вручную. После оплаты отменить заявку нельзя. Статус будет в истории.</small><form method="dialog"><button value="back">Назад</button><button value="pay">Оплатить 25 ⭐</button></form>';
    dialog.querySelector("img").src=g.image;
    dialog.querySelector("strong").textContent=[g.collection,g.name].filter(Boolean).join(" · ");
    dialog.querySelector("div").textContent="Telegram ID "+user+" · 25 Telegram Stars";
    document.body.append(dialog);
    return new Promise(resolve=>{
      dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==="pay");};
      dialog.showModal();
    });
  },
  render(root,onSelect,selected){
    const grid=root.querySelector(".wc-gifts");
    grid.replaceChildren();
    for(const g of this.available()){
      const card=ShadropInventory.card(g,()=>{
        for(const other of grid.children)other.setAttribute("aria-pressed",String(other===card));
        onSelect(g);
      });
      card.setAttribute("aria-pressed",String(g.id===selected));
      grid.append(card);
    }
    root.querySelector(".wc-out-help").hidden=!grid.childElementCount;
    if(!grid.childElementCount){
      grid.innerHTML='<picture class="wc-redo"><source media="(prefers-reduced-motion: reduce)" srcset="catalog_export/Swiss_Watch/models/Gold_Band.webp"><img width="112" height="112" src="assets/icons/profile/gold-band.webp" alt=""></picture><span class="wc-no-gifts">В инвентаре нет подарков</span>';
    }
  }
};
