(() => {
  "use strict";
  const units=window.ShadropRates, files=window.ShadropCurrencyFiles;
  let code="XTR";
  try {
    const stored=localStorage.getItem("shadrop.currency"); const saved=stored==="GRAMM"?"GRAM":stored;
    if(Object.hasOwn(units,saved)) code=saved;
  } catch {}
  const number=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:3});
  const value=(n,c=code)=>number(n*units[c][2]/100);
  const funds=(n,c=code)=>(n*units[c][2]/100).toLocaleString("ru-RU",{maximumFractionDigits:1});
  const label=(n,c=code)=>value(n,c)+" "+(c==="GRAM"?c:units[c][1]);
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
  function money(n,prefix=""){
    const node=document.createElement("span");
    node.className="sd-number";
    bind(node,n,prefix);
    const img=new Image();
    img.src=icon(); img.dataset.unit=code; img.className="pf-star"; img.alt=units[code][0];
    const wrap=document.createElement("span");
    wrap.className="sd-number";
    wrap.append(node," ",img);
    return wrap;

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
      const filters=[...document.querySelectorAll(".upgrade-price-min,.upgrade-price-max")].map(el=>[el,el.value?raw(el.value):null]);
      const oldCode=code;
      const previousRate=units[code][2];

      code=c;
      for(const [el,n] of filters) if(n!==null) el.value=convert(n);
      try{localStorage.setItem("shadrop.currency",c);}catch{}
      render();
      document.dispatchEvent(new CustomEvent("currency:changed",{detail:{oldCode,previousRate}}));
      refreshPrices();
      modal.close();
    };
    find(".wc-options").append(b);
  }
  }
  function display(root,stars){
    for(const button of root.querySelector(".wc-options").children){
      const c=button.dataset.currency;
      button.setAttribute("aria-pressed",c===code);
      button.querySelector("b").textContent=funds(stars,c);
    }
  }

  const api={funds,units,money,bind,value,label,icon,convert,raw,updateIcons,mount,display,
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
