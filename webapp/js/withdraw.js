window.ShadropWithdrawal={
  title:"Вывод",
  presets:[.25,.5,1],
  template:'<section class="wc-withdrawal" hidden><div class="wc-out-help">Выберите подарок из инвентаря.</div><div class="wc-gifts pf-grid"></div></section>',
  available(){
    return ShadropProfileData.state.items.filter(g=>g.id!=null);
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
  }
};
