(() => {
  let timer;
  async function check(button){
    if(!button.isConnected||button.closest("[hidden]"))return;
    let ready=false;
    try{
      const {url,key}=await import(new URL("js/live-project.js",document.baseURI).href);
      const res=await fetch(url+"/rest/v1/rpc/shadrop_nft_available",{
        method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:"{}",
        signal:AbortSignal.timeout(8000)
      });
      ready=res.ok&&await res.json()===true;
    }catch{}
    if(!button.isConnected||button.closest("[hidden]"))return;
    button.disabled=!ready;
    button.title=ready?"":"Приём NFT временно недоступен";
    timer=setTimeout(()=>check(button),20000);
  }
  window.ShadropDeposit={
    stop(){clearTimeout(timer);},
    title:"Пополнение",
    presets:[100,500,1000],
    template:'<section class="wc-deposit" hidden></section>',
    render(root){
      root.innerHTML=window.ShadropStories?.template||"";
      window.ShadropStories?.render(root);
      const button=document.createElement("button");
      button.type="button";
      button.className="wc-primary";
      button.textContent="Пополнить";
      button.disabled=true;
      button.onclick=()=>{
        const url="https://t.me/shadropgift";
        const tg=window.Telegram?.WebApp;
        if(tg?.initData&&tg.openTelegramLink)tg.openTelegramLink(url);
        else window.open(url,"_blank","noopener,noreferrer");
      };
      root.append(button);
      check(button);
    }
  };
})();
