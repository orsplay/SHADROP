(() => {
  const nft={id:"nft_5868659926187901653_5289643711293055119",name:"Circus",collection:"Loot Bag",
    type:"nft",image:"catalog_export/Loot_Bag/models/Circus.webp",price:12244,demoReward:true,rarity:"exotic",rarity_color:"#ffcd00"};
  window.ShadropDeposit={
    nft,
    title:"Пополнение",
    presets:[100,500,1000],
    template:'<section class="wc-deposit" hidden></section>',
    render(root){
      if(window.ShadropStories){
        root.innerHTML=ShadropStories.template;
        ShadropStories.render(root);
      }else root.textContent="Подходят коллекционные NFT из Telegram. Обычные подарки и переводы через TON не принимаются.";
    },
    async submit({method,n,wallet,label}){
      if(method==="gift")throw Error("Приём NFT пока недоступен");
      await wallet.operate(method==="GRAM"?"gram_in":"credit",n);
      return "Зачислено: "+label(n);
    }
  };
})();
