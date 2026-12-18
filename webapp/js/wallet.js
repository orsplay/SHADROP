(() => {
  "use strict";
  const wallet = window.ShadropBalance;
  // Demo units per 100 stars. Never use these rates for payments.
  const units = {
    XTR: ["Звёзды", "звёзд", 100, "#ffcd00"],
    RUB: ["Рубли", "₽", 150, "#84bcff"],
    GRAMM: ["GRAMM", "G", 1, "#39abff"],
    USD: ["Доллары", "$", 1.5, "#63dfab"]
  };
  let code="XTR", saving=false;
  try {
    const saved=localStorage.getItem("shadrop.currency");
    if(Object.hasOwn(units,saved)) code=saved;
  } catch {}
  const number=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:3});
  const value=(n,c=code)=>number(n*units[c][2]/100);
  const label=(n,c=code)=>value(n,c)+" "+(c==="GRAMM"?c:units[c][1]);
  const chip=document.querySelector(".balance-chip");
  const coin=chip.querySelector("img");
  const files={XTR:"telegram-star.png",GRAMM:"gramm.png",RUB:"rub.svg",USD:"usd.svg"};
  const icon=(c=code)=>"assets/icons/"+files[c];
  const convert=n=>Number((Number(n)*units[code][2]/100).toFixed(3));
  const raw=n=>n===null?null:Number((Number(n)*100/units[code][2]).toFixed(7));
  const bind=(el,n,prefix="")=>{
    el.dataset.money=n;
    el.dataset.prefix=prefix;
    el.textContent=prefix+value(n);
    return el;
  };
  function updateIcons(root=document){
    root.querySelectorAll('img[src="assets/icons/telegram-star.png"],img[data-unit]').forEach(img=>{
      if(img.closest(".wc-options"))return;
      img.dataset.unit=code;
      if(img.getAttribute("src")!==icon())img.src=icon();
      if(img.alt)img.alt=units[code][0];
    });
  }
  function refreshPrices(){
    document.querySelectorAll("[data-money]").forEach(el=>bind(el,+el.dataset.money,el.dataset.prefix));
    updateIcons();
  }
  const api={open,render,money,bind,value,label,icon,convert,raw,updateIcons,
    get name(){return units[code][0]},get code(){return code}};
  window.ShadropWallet=api;
  chip.setAttribute("aria-haspopup","dialog");
  const modal=document.createElement("dialog");
  modal.className="wc";
  modal.setAttribute("aria-labelledby","wc-title");
  modal.innerHTML=`
    <header><h2 id="wc-title"></h2><button type="button" aria-label="Закрыть" data-close>×</button></header>
    <div class="wc-total"><small>Тестовый баланс</small><strong></strong></div>
    <section data-list><div class="wc-options"></div>
      <button class="wc-primary" data-fund>Пополнить баланс</button>
    </section>
    <form hidden>
      <button type="button" class="wc-switch">Сменить валюту</button>
      <label for="wc-input">Сумма пополнения</label>
      <div class="wc-field"><input id="wc-input" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="0"><b></b></div>
      <div class="wc-presets"></div>
      <p role="status"></p>
      <button class="wc-primary" type="submit">Пополнить</button>
    </form>
    <footer>Демо-режим · Курсы условные</footer>`;
  document.body.append(modal);
  const find=s=>modal.querySelector(s);
  const form=find("form"), input=find("input"), submit=find("[type=submit]");
  const stars=()=>wallet.getDemoBalance();
  function money(n,prefix=""){
    const node=document.createElement("span");
    node.className="sd-number";
    bind(node,n,prefix);
    const img=new Image();
    img.src=icon(); img.dataset.unit=code; img.className="pf-star"; img.alt=api.name;
    const wrap=document.createElement("span");
    wrap.className="sd-number";
    wrap.append(node," ",img);
    return wrap;

  }
  function render(){
    chip.querySelector(".balance-chip__amount").textContent=value(stars());
    coin.src=icon();
    coin.hidden=false;
    chip.title="Тестовый баланс · "+label(stars());
    chip.setAttribute("aria-label",chip.title+". Выбрать валюту");
    const balance=document.querySelector("#playerBalance");
    if(balance){
      balance.textContent=value(stars());
      balance.nextElementSibling.hidden=false;
      balance.nextElementSibling.src=icon();
    }
    find(".wc-total strong").replaceChildren(money(stars()));
    find(".wc-total").style.setProperty("--tint",units[code][3]);
    find("footer").textContent="Демо-курс · 100 звёзд = 150 ₽ = 1 GRAMM = 1,50 $";
    for(const button of find(".wc-options").children){
      const c=button.dataset.currency;
      button.setAttribute("aria-pressed",c===code);
      button.querySelector("b").textContent=value(stars(),c);
    }
  }
  function preview(){
    const raw=input.value.trim().replace(",",".");
    const n=Math.round(Number(raw)*100/units[code][2]);
    const valid=(code==="XTR"?/^\d+$/:/^\d+(\.\d{1,3})?$/).test(raw) && n>0 && Number.isSafeInteger(stars()+n);
    submit.disabled=saving||!valid;
    find("p").textContent=!raw?"Введи сумму или выбери вариант выше.":valid?
      "К зачислению: "+label(n):
      "Введи сумму от "+label(1);
    return valid?n:0;
  }
  function open(fund=false){
    if(!modal.open) modal.dataset.return="";
    render();
    find("h2").textContent=fund?"Кошелёк":"Выбор валюты";
    find("[data-list]").hidden=fund;
    form.hidden=!fund;
    if(fund){
      input.value="";
      find(".wc-field b").textContent=code==="XTR"?"Звёзды":code;
      find(".wc-presets").replaceChildren(...[100,500,1000].map(n=>{
        const b=document.createElement("button");
        b.type="button";
        b.textContent=value(n);
        b.onclick=()=>{input.value=String(n*units[code][2]/100).replace(".",",");preview();};
        return b;
      }));
      preview();
    }
    if(!modal.open) modal.showModal();
  }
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
    const sub=document.createElement("small");
    sub.textContent=c==="XTR"?"Telegram Stars":c==="GRAMM"?"Gram":c==="USD"?"USD":"RUB";
    caption.append(sub);
    b.onclick=()=>{
      const filters=[...document.querySelectorAll(".upgrade-price-min,.upgrade-price-max")].map(el=>[el,el.value?raw(el.value):null]);
      const oldCode=code;
      const previousRate=units[code][2];
      const entered=input.value.trim().replace(",",".");
      code=c;
      for(const [el,n] of filters) if(n!==null) el.value=convert(n);
      try{localStorage.setItem("shadrop.currency",c);}catch{}
      render();
      document.dispatchEvent(new CustomEvent("currency:changed",{detail:{oldCode,previousRate}}));
      refreshPrices();
      if(modal.dataset.return==="fund"){
        open(true);
        if(Number(entered)>0 && Number.isFinite(Number(entered))){
          input.value=String(convert(Math.round(Number(entered)*100/previousRate))).replace(".",",");
          preview();
        }
      }
      else modal.close();
    };
    find(".wc-options").append(b);
  }
  find("[data-close]").onclick=()=>modal.close();
  modal.onclick=e=>{if(e.target===modal)modal.close();};
  find("[data-fund]").onclick=()=>open(true);
  find(".wc-switch").onclick=()=>{modal.dataset.return="fund";open();};
  input.oninput=preview;
  form.onsubmit=async e=>{
    e.preventDefault();
    if(saving) return;
    const n=preview();
    if(!n) return;
    saving=true;
    for(const el of form.elements) el.disabled=true;
    try{
      await wallet.operate("credit",n);
      input.value="";
      find("p").textContent="Зачислено: "+label(n);
    }catch(err){find("p").textContent=err.message;}
    finally{
      saving=false;
      for(const el of form.elements) el.disabled=false;
      submit.disabled=!input.value;
    }
  };
  modal.addEventListener("click",e=>{if(saving){e.preventDefault();e.stopImmediatePropagation();}},true);
  modal.oncancel=e=>{if(saving)e.preventDefault();};
  modal.addEventListener("close",()=>{modal.dataset.return="";});
  document.addEventListener("demo-balance:updated",render);
  new MutationObserver(records=>{
    for(const record of records)for(const el of record.addedNodes){
      if(el.nodeType!==1 || code==="XTR" || el.closest(".wc"))continue;
      if(el.matches('img[src="assets/icons/telegram-star.png"]')) {
        el.dataset.unit=code;el.src=icon();if(el.alt)el.alt=api.name;
      } else if(el.childElementCount)updateIcons(el);
    }
  }).observe(document.body,{subtree:true,childList:true});
  refreshPrices();
  render();
})();
