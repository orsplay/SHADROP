(() => {
  const nft={id:"nft_5868659926187901653_5289643711293055119",name:"Circus",collection:"Loot Bag",
    type:"nft",image:"catalog_export/Loot_Bag/models/Circus.webp",price:12244,demoReward:true,rarity:"exotic",rarity_color:"#ffcd00"};
  window.ShadropDeposit={
    nft,
    title:"Пополнение",
    presets:[100,500,1000],
    template:`<section class="wc-deposit" hidden>
      <div class="wc-showcase">
        <div class="wc-art"><img src="${nft.image}" alt="${nft.collection} · ${nft.name}"></div>
        <div class="wc-caption"><small>ТЕСТОВЫЙ NFT</small><h3>${nft.collection}</h3><span>${nft.name}</span></div>
        <div class="wc-quote"><span>Стоимость при продаже</span><strong></strong></div>
      </div>
      <div class="wc-explain">Сначала подарок попадёт в инвентарь. Чтобы пополнить баланс, продай его там.</div>
      <details><summary>Какие подарки подходят?</summary>Только коллекционные NFT из Telegram. Обычные подарки за звёзды и переводы через TON не поддерживаются.</details>
    </section>`,
    render(root,money){
      root.querySelector(".wc-quote strong").replaceChildren(money(nft.price));
      root.querySelector("details").open=false;
    },
    async submit({method,n,wallet,publish,items,label}){
      if(method!=="gift"){
        await wallet.operate(method==="GRAM"?"gram_in":"credit",n);
        return "Зачислено: "+label(n);
      }
      if(wallet.local)publish([{...nft},...items()]);
      else await wallet.operate("gift_in",nft.price,{gift_id:nft.id});
      return nft.collection+" · "+nft.name+" добавлен в инвентарь";
    }
  };
})();
