(() => {
  let timer;
  async function check(panel){
    if(!panel.isConnected||panel.closest("[hidden]"))return;
    let ready=false;
    try{
      const {url,key}=await import(new URL("js/live-project.js",document.baseURI).href);
      const res=await fetch(url+"/rest/v1/rpc/shadrop_nft_available",{
        method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:"{}",
        signal:AbortSignal.timeout(8000)
      });
      ready=res.ok&&await res.json()===true;
    }catch{}
    if(!panel.isConnected||panel.closest("[hidden]"))return;
    panel.querySelector("p").textContent=ready
      ?"Передай коллекционный подарок со своего аккаунта Telegram. Не скрывай имя отправителя. После проверки NFT появится в инвентаре."
      :"Приём NFT временно недоступен. Не отправляй подарки.";
    panel.querySelector("a").hidden=!ready;
    timer=setTimeout(()=>check(panel),20000);
  }
  window.ShadropDeposit={
    stop(){clearTimeout(timer);},
    title:"Пополнение",
    presets:[100,500,1000],
    template:'<section class="wc-deposit" hidden></section>',
    render(root){
      root.innerHTML=`<div class="nft-receiver">
        <strong>Пополнение подарком</strong>
        <p role="status">Проверяем доступность приёма…</p>
        <a hidden target="_blank" rel="noopener noreferrer" href="https://t.me/shadropgift">Открыть @shadropgift ↗</a>
        <small>Цена фиксируется при зачислении по минимальной цене коллекции на доступных рынках с наценкой 10% по курсу GRAM. Если цену или отправителя определить не удастся, потребуется ручная проверка.</small>
      </div>`;
      const panel=root.firstElementChild;
      panel.querySelector("a").onclick=e=>{
        const tg=window.Telegram?.WebApp;
        if(tg?.initData&&tg.openTelegramLink){e.preventDefault();tg.openTelegramLink(e.currentTarget.href);}
      };
      check(panel);
      if(window.ShadropStories){
        root.insertAdjacentHTML("beforeend",ShadropStories.template);
        ShadropStories.render(root);
      }
    }
  };
})();
