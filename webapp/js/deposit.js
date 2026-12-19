(() => {
  window.ShadropDeposit={
    title:"Пополнение",
    presets:[100,500,1000],
    template:'<section class="wc-deposit" hidden></section>',
    render(root){
      if(window.ShadropStories){
        root.innerHTML=ShadropStories.template;
        ShadropStories.render(root);
      }else root.textContent="Подходят коллекционные NFT из Telegram. Обычные подарки и переводы через TON не принимаются.";
    }
  };
})();
