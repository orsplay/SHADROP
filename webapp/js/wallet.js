(() => {
  "use strict";
  const wallet = window.ShadropBalance;
  // Demo units per 100 stars. Never use these rates for payments.
  const units = {
    XTR: ["Звёзды", "звёзд", 100, "#ffcd00"],
    RUB: ["Рубли", "₽", 150, "#84bcff"],
    GRAMM: ["GRAMM", "G", 1, "#bd98ff"],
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
  const symbol=document.createElement("span");
  symbol.className="wc-symbol";
  chip.append(symbol);
  chip.setAttribute("aria-haspopup","dialog");
  const modal=document.createElement("dialog");
  modal.className="wc";
  modal.setAttribute("aria-labelledby","wc-title");
  modal.innerHTML=`
    <header><h2 id="wc-title"></h2><button type="button" aria-label="Закрыть" data-close>×</button></header>
    <div class="wc-total"><small>Тестовый баланс</small><strong></strong></div>
    <section data-list><div class="wc-options"></div>
      <button class="wc-primary" data-fund>Перейти в кошелёк</button>
    </section>
    <form hidden>
      <button type="button" class="wc-switch">Сменить валюту</button>
      <label for="wc-input">Сумма пополнения</label>
      <div class="wc-field"><input id="wc-input" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="0"><b></b></div>
      <div class="wc-presets"></div>
      <p role="status"></p>
      <button class="wc-primary" type="submit">Пополнить</button>
    </form>
    <footer>Демо-режим · Условные курсы<br>100 звёзд = 150 ₽ = 1 GRAMM = 1,50 $</footer>`;
  document.body.append(modal);
  const find=s=>modal.querySelector(s);
  const form=find("form"), input=find("input"), submit=find("[type=submit]");
  const stars=()=>wallet.getDemoBalance();
  function money(n,prefix=""){
    const node=document.createElement("span");
    node.className="sd-number";
    node.append(prefix+value(n)+" ");
    if(code==="XTR"){
      const img=coin.cloneNode();
      img.className="pf-star";
      img.hidden=false;
      img.alt="звёзд";
      node.append(img);
    } else node.append(code==="GRAMM"?code:units[code][1]);
    return node;
  }
  function render(){
    chip.querySelector(".balance-chip__amount").textContent=value(stars());
    coin.hidden=code!=="XTR";
    symbol.hidden=code==="XTR";
    symbol.textContent=units[code][1];
    symbol.style.color=units[code][3];
    chip.title="Тестовый баланс · "+label(stars());
    chip.setAttribute("aria-label",chip.title+". Выбрать валюту");
    const balance=document.querySelector("#playerBalance");
    if(balance){
      balance.textContent=code==="XTR"?value(stars()):label(stars());
      balance.nextElementSibling.hidden=code!=="XTR";
    }
    find(".wc-total strong").replaceChildren(money(stars()));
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
    find("p").textContent=!raw?"Игры и ставки рассчитываются в звёздах.":valid?
      "Будет зачислено: "+number(n)+" звёзд"+(code==="XTR"?"":" ≈ "+label(n)):
      "Введи сумму от "+label(1);
    return valid?n:0;
  }
  function open(fund=false){
    render();
    find("h2").textContent=fund?"Кошелёк":"Валюта баланса";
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
    if(c==="XTR") icon.append(coin.cloneNode());
    else icon.textContent=sign;
    b.querySelector("span").textContent=name;
    b.onclick=()=>{
      code=c;
      try{localStorage.setItem("shadrop.currency",c);}catch{}
      render();
      document.dispatchEvent(new Event("currency:changed"));
      if(modal.dataset.return==="fund") open(true);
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
      find("p").textContent="Зачислено: "+number(n)+" звёзд";
    }catch(err){find("p").textContent=err.message;}
    finally{
      saving=false;
      for(const el of form.elements) el.disabled=false;
      submit.disabled=!input.value;
    }
  };
  modal.oncancel=e=>{if(saving)e.preventDefault();};
  modal.addEventListener("close",()=>{modal.dataset.return="";});
  document.addEventListener("demo-balance:updated",render);
  window.ShadropWallet={open,render,money};
  render();
})();
