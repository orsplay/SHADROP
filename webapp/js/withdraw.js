window.ShadropWithdrawal={
  title:"Вывод",
  presets:[.25,.5,1],
  template:'<section class="wc-withdrawal" hidden><div class="wc-gifts pf-grid"></div></section>',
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
    if(!grid.childElementCount)grid.textContent="В инвентаре пока нет подарков для вывода.";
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
