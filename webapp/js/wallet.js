(() => {
  "use strict";
  const wallet = window.ShadropBalance;
  const currency=window.ShadropCurrency;
  const {units,money,value,label,icon}=currency;
  const deposit=window.ShadropDeposit,withdrawal=window.ShadropWithdrawal;
  const chip=document.querySelector(".balance-chip");
  const coin=chip.querySelector("img");
  window.ShadropWallet=Object.assign(Object.create(currency),{open,render,mountForm});
  chip.setAttribute("aria-haspopup","dialog");
  const modal=document.createElement("dialog");
  modal.className="wc";
  modal.setAttribute("aria-labelledby","wc-title");
  modal.innerHTML=`
    <div class="wc-grip" aria-hidden="true"></div>
    <header><button type="button" class="wc-back" aria-label="Назад" hidden>‹</button><h2 id="wc-title"></h2><button type="button" aria-label="Закрыть" data-close>×</button></header>
    <div class="wc-total"><small>Баланс</small><strong></strong></div>
    ${currency.template}
    <form hidden>
      <div class="wc-method-title"></div>
      <div class="wc-methods">
        <button type="button" data-method="GRAM"><img src="assets/icons/gramm.png" alt="">GRAM</button>
        <button type="button" data-method="XTR"><img src="assets/icons/telegram-star.png" alt="">Stars</button>
        <button type="button" data-method="gift"><img src="catalog_export/Gift_5170250947678437525/base.webp" alt="">Подарок</button>
      </div>
      <div class="wc-amount">
        <label for="wc-input">Сумма</label>
        <div class="wc-field"><input placeholder="0" id="wc-input" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="0"><b></b></div>
        <div class="wc-presets"></div>
      </div>
      ${deposit.template}
      ${withdrawal.template}
      <p role="status"></p>
      <button class="wc-primary" type="submit" disabled>Пополнить</button>
    </form>
`;
  document.body.append(modal);
  const form=modal.querySelector("form");
  const find=s=>form.querySelector(s)||modal.querySelector(s);
  const input=find("input"), submit=find("[type=submit]");
  const stars=()=>wallet.getBalance();
  function render(){
    chip.querySelector(".balance-chip__amount").textContent=currency.funds(stars());
    coin.src=icon();
    coin.hidden=false;
    chip.title="Баланс · "+label(stars());
    chip.setAttribute("aria-label",chip.title+". Выбрать валюту");
    const balance=document.querySelector("#playerBalance");
    if(balance){
      balance.textContent=currency.funds(stars());
      balance.nextElementSibling.hidden=false;
      balance.nextElementSibling.src=icon();
    }
    find(".wc-total strong").replaceChildren(money(stars()));
    find(".wc-total").style.setProperty("--tint",units[currency.code][3]);
    currency.display(modal,stars());
  }
  let out=false,method="XTR",gift=null;
  const status=find("p");
  const isGift=()=>method==="gift";
  function preview(){
    submit.disabled=true;
    submit.textContent=out?"Вывести":"Пополнить";
    status.textContent=isGift() ? (gift?"Выбран подарок «"+gift.name+"»":"") :
      input.value.trim() ? "" : "Введи сумму или выбери её выше";
  }
  function drawForm(reset=true){
    window.ShadropStories?.stop();
    if(reset){input.value="";gift=null;}
    for(const b of find(".wc-methods").children)b.setAttribute("aria-pressed",b.dataset.method===method);
    find(".wc-method-title").textContent=out?"Способ вывода":"Способ пополнения";
    find(".wc-amount").hidden=isGift();
    find(".wc-deposit").hidden=!isGift()||out;
    find(".wc-withdrawal").hidden=!isGift()||!out;
    preview();
    if(isGift()){
      if(out)withdrawal.render(find(".wc-withdrawal"),g=>{gift=g;preview();});
      else deposit.render(find(".wc-deposit"));
      return;
    }
    find(".wc-field b").textContent=units[method][0];
    input.inputMode=method==="GRAM"?"decimal":"numeric";
    find(".wc-presets").replaceChildren(...(out?withdrawal:deposit).presets.map(n=>{
      const b=document.createElement("button");
      b.type="button";
      b.textContent=out?(n===1?"Все":n*100+"%"):value(n,method);
      b.onclick=()=>{
        input.value=String((out?Math.floor(stars()*n):n)*units[method][2]/100).replace(".",",");
        preview();
      };
      return b;
    }));
  }
  for(const b of find(".wc-methods").children)b.onclick=()=>{method=b.dataset.method;drawForm();};
  function mountForm(panel,tab) {
    panel.append(form);
    form.hidden=false;
    out=tab==="withdraw";
    method=tab==="gift"?"gift":currency.code==="GRAM"?"GRAM":"XTR";
    drawForm();
  }
  function open(fund=false){
    if(fund){
      modal.close();
      window.ShadropHistory.open(fund===true?"deposit":fund);
      return;
    }
    render();
    find("h2").textContent="Выбор валюты";
    find(".wc-total").hidden=true;
    if(!modal.open)modal.showModal();
  }

  currency.mount(modal,render);
  find("[data-close]").onclick=()=>modal.close();
  modal.onclick=e=>{
    if(e.target!==modal) return;
    const rect=modal.getBoundingClientRect();
    if(e.clientY<rect.top || e.clientX<rect.left || e.clientX>rect.right)modal.close();
  };
  const grip=find(".wc-grip");
  let origin=null;
  grip.onpointerdown=e=>{
    origin=e.clientY;
    grip.setPointerCapture(e.pointerId);
  };
  grip.onpointermove=e=>{
    if(origin!==null)modal.style.transform="translateY("+Math.max(0,e.clientY-origin)+"px)";
  };
  grip.onpointerup=grip.onpointercancel=e=>{
    if(origin!==null && e.type==="pointerup" && e.clientY-origin>54)modal.close();
    modal.style.transform="";
    origin=null;
  };
  const historyLink = document.createElement("button");
  historyLink.className = "wallet-link";
  historyLink.textContent = "Кошелёк и история";
  historyLink.onclick=()=>open("history");
  find("[data-list]").append(historyLink);
  find("[data-fund]").onclick=()=>open(true);
  find(".wc-back").onclick=()=>{method=currency.code==="GRAM"?"GRAM":"XTR";drawForm();};
  input.oninput=()=>{preview();};
  form.onsubmit=e=>e.preventDefault();

  document.addEventListener("balance:updated",render);
  render();
})();
