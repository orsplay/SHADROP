window.ShadropWithdrawal={
  title:"Вывод",
  presets:[.25,.5,1],
  template:'<section class="wc-withdrawal" hidden><div class="wc-out-help">Для получения подарка напишите <b>@shadropgift</b> и дождитесь инструкции. Затем выберите подарок и подтвердите вывод.</div><div class="wc-gifts pf-grid"></div></section>',
  available(){
    return ShadropProfileData.state.items.filter(g=>g.demoReward && !g.selling && Number.isSafeInteger(g.price) && g.price>0);
  },
  render(root,onSelect){
    const grid=root.querySelector(".wc-gifts");
    grid.replaceChildren();
    for(const g of this.available()){
      const card=ShadropInventory.card(g,()=>{
        for(const other of grid.children)other.setAttribute("aria-pressed",String(other===card));
        onSelect(g);
      });
      card.setAttribute("aria-pressed","false");
      grid.append(card);
    }
    root.querySelector(".wc-out-help").hidden=!grid.childElementCount;
    if(!grid.childElementCount){
      grid.innerHTML='<picture class="wc-redo"><source media="(prefers-reduced-motion: reduce)" srcset="catalog_export/Resistance_Dog/models/Ghost_Rider.webp"><img width="112" height="112" src="assets/icons/profile/ghost-rider.webp" alt=""></picture><span class="wc-no-gifts">В инвентаре нет подарков</span>';
    }
  },
  confirmGift(gift){
    const dialog=document.createElement("dialog");
    dialog.className="wc-confirm";
    dialog.setAttribute("aria-labelledby","gift-question");
    dialog.innerHTML=`<img alt=""><h3 id="gift-question">Вы точно хотите вывести подарок?</h3>
      <strong></strong>
      <div>Для получения подарка напишите боту <b>@shadropgift</b> и дождитесь инструкции.</div>
      <small>Тестовый вывод уберёт подарок из инвентаря. Реальной отправки в Telegram не будет.</small>
      <form method="dialog"><button value="cancel" autofocus>ОТМЕНА</button><button value="yes">ВЫВЕСТИ</button></form>`;
    dialog.querySelector("img").src=gift.image;
    dialog.querySelector("strong").textContent=[gift.collection,gift.name].filter(Boolean).join(" · ");
    document.body.append(dialog);
    dialog.onclick=e=>{if(e.target===dialog)dialog.close("cancel");};
    return new Promise(resolve=>{
      dialog.onclose=()=>{const ok=dialog.returnValue==="yes";dialog.remove();resolve(ok);};
      dialog.showModal();
    });
  },

  async submit({method,n,wallet,publish,items,label,selected}){
    if(method!=="gift"){
      await wallet.operate(method==="GRAM"?"gram_out":"stars_out",n);
      return "Списано: "+label(n);
    }
    if(!items().includes(selected))throw Error("Подарок уже недоступен");
    if(selected.walletId)await wallet.operate("gift_out",n,{gift_key:selected.walletId});
    else publish(items().filter(g=>g!==selected));
    return "Тестовый вывод выполнен · "+selected.name;
  }
};
