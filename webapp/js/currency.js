(() => {
  "use strict";
  const units=window.ShadropRates, files=window.ShadropCurrencyFiles;
  let code="XTR",preferred=code;
  try {
    const stored=localStorage.getItem("shadrop.currency"); const saved=stored==="GRAMM"?"GRAM":stored;
    if(Object.hasOwn(units,saved)) preferred=saved;
  } catch {}
  let market=null,loading=false;
  const tonMicro=()=>market&&Date.now()<market.expires?market.tonMicro:null;
  if(units[preferred][2])code=preferred;
  const number=n=>n>0&&n<0.05?"<0,1":n<0&&n>-0.05?">−0,1":
    n.toLocaleString("ru-RU",{maximumFractionDigits:1});
  const value=(n,c=code)=>number(n*units[c][2]/100);
  const label=(n,c=code)=>value(n,c)+" "+(c==="GRAM"?c:units[c][1]);
  const icon=(c=code)=>"assets/icons/"+files[c];
  const convert=n=>Number((Number(n)*units[code][2]/100).toFixed(3));
  const raw=n=>n===null?null:Number((Number(n)*100/units[code][2]).toFixed(7));
  function precisePrice(n,format){
    const price=n*units[code][2]/100;
    const digits=format==="case"||format==="catalog" ? (code==="GRAM"||code==="USD"?2:0) : 3;
    if(price>0 && price<0.5*10**-digits)return digits===0?"<1":digits===2?"<0,01":"<0,001";
    return price.toLocaleString("ru-RU",{maximumFractionDigits:digits});
  }
  const bind=(el,n,prefix="")=>{
    el.dataset.money=n;
    el.dataset.prefix=prefix;
    el.textContent=prefix+(el.hasAttribute("data-precise")
      ? precisePrice(n,el.dataset.precise)
      : value(n));
    return el;
  };
  function updateIcons(root=document){
    root.querySelectorAll('img[src="assets/icons/telegram-star.png"],img[data-unit]').forEach(img=>{
      if(img.closest(".wc-options,.wc-methods"))return;
      img.dataset.unit=code;
      if(img.getAttribute("src")!==icon())img.src=icon();
      if(img.alt)img.alt=units[code][0];
    });
  }
  function refreshPrices(){
    document.querySelectorAll("[data-money]").forEach(el=>bind(el,+el.dataset.money,el.dataset.prefix));
    updateIcons();
  }
  function money(n,prefix="",format){
    const node=document.createElement("span");
    node.className="sd-number";
    if(format)node.dataset.precise=format;
    bind(node,n,prefix);
    const img=new Image();
    img.src=icon(); img.dataset.unit=code; img.className="pf-star"; img.alt=units[code][0];
    const wrap=document.createElement("span");
    wrap.className="sd-number";
    wrap.append(node," ",img);
    return wrap;

  }

  function changeCurrency(render,prices){
    const oldCode=code,previousRate=units[code][2];
    const filters=[...document.querySelectorAll(".upgrade-price-min,.upgrade-price-max")].map(el=>[el,el.value?raw(el.value):null]);
    if(prices!==undefined){
      market=prices;
      units.GRAM[2]=tonMicro()?1500000/tonMicro():null;
      units.RUB[2]=prices?.rub?1.5*prices.rub:null;
    }
    code=units[preferred][2]?preferred:"XTR";
    if(oldCode===code&&previousRate===units[code][2]){render();return;}
    for(const [el,n] of filters)if(n!==null)el.value=convert(n);
    render();
    document.dispatchEvent(new CustomEvent("currency:changed",{detail:{oldCode,previousRate}}));
    refreshPrices();
  }
  async function updateRates(render){
    if(loading||document.hidden)return;
    loading=true;
    const start=Date.now();
    let prices=null,changeCases=null;
    try{
      const response=await fetch("https://reofdidwevzyzxnemwuh.supabase.co/functions/v1/shadrop-player?rates=1",{
        cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(8000)
      });
      if(!response.ok)throw Error();
      const {tonMicro,rub,ttl,starMicro,changeCases:quotes}=await response.json();
      if(starMicro!==15000)throw Error();
      if(Number.isFinite(rub)&&rub>0)changeCases=quotes;
      prices={tonMicro:Number.isSafeInteger(tonMicro)&&tonMicro>0?tonMicro:null,
        expires:start+Math.min(ttl,300000),rub:Number.isFinite(rub)&&rub>0?rub:null};
    }catch{ /* Unavailable currencies stay disabled until a fresh response arrives. */ }
    finally{loading=false;}
    changeCurrency(render,prices);
    document.dispatchEvent(new CustomEvent("rates:updated",{detail:{changeCases}}));
  }
  function mount(modal,render){
    const find=selector=>modal.querySelector(selector);
  for(const [c,[name,sign,,color]] of Object.entries(units)){
    const b=document.createElement("button");
    b.dataset.currency=c;
    b.innerHTML='<i></i><span></span><b></b><em></em>';
    const icon=b.querySelector("i");
    icon.style.color=color;
    const token=new Image();
    token.src="assets/icons/"+files[c];token.alt="";
    icon.append(token);
    const caption=b.querySelector("span");
    caption.textContent=name;
    b.onclick=()=>{
      preferred=c;
      try{localStorage.setItem("shadrop.currency",c);}catch{}
      changeCurrency(render);
      modal.close();
    };
    find(".wc-options").append(b);
  }
    const refresh=()=>updateRates(render);
    document.addEventListener("rates:refresh",refresh);
    refresh();
    setInterval(refresh,30000);
    document.addEventListener("visibilitychange",refresh);
  }
  function display(root,stars){
    for(const button of root.querySelector(".wc-options").children){
      const c=button.dataset.currency;
      button.setAttribute("aria-pressed",c===code);
      button.disabled=!units[c][2];
      button.querySelector("b").textContent=button.disabled?"—":value(stars,c);
    }
  }

  const api={tonMicro,number,funds:value,units,money,precisePrice,bind,value,label,icon,convert,raw,updateIcons,mount,display,
    template:`    <section data-list><div class="wc-options"></div>
      <button class="wc-primary" data-fund>Пополнить баланс</button>
    </section>
`,get name(){return units[code][0]},get code(){return code}};
  window.ShadropCurrency=api;
  new MutationObserver(records=>{
    for(const record of records)for(const el of record.addedNodes){
      if(el.nodeType!==1 || code==="XTR" || el.closest(".wc"))continue;
      if(el.matches('img[src="assets/icons/telegram-star.png"]')) {
        el.dataset.unit=code;el.src=icon();if(el.alt)el.alt=api.name;
      } else if(el.childElementCount)updateIcons(el);
    }
  }).observe(document.body,{subtree:true,childList:true});
  refreshPrices();
})();
