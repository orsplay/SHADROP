(() => {
  "use strict";
  const wallet = window.ShadropBalance;
  const currency=window.ShadropCurrency;
  const {units,money,value,label,icon}=currency;
  const chip=document.querySelector(".balance-chip");
  const coin=chip.querySelector("img");
  let saving=false;
  window.ShadropWallet=Object.assign(Object.create(currency),{open,render});
  chip.setAttribute("aria-haspopup","dialog");
  const modal=document.createElement("dialog");
  modal.className="wc";
  modal.setAttribute("aria-labelledby","wc-title");
  modal.innerHTML=`
    <div class="wc-grip" aria-hidden="true"></div>
    <header><button type="button" class="wc-back" aria-label="Назад" hidden>‹</button><h2 id="wc-title"></h2><button type="button" aria-label="Закрыть" data-close>×</button></header>
    <div class="wc-total"><small>Баланс</small><strong></strong></div>
    ${currency.template}
    <p class="wc-note" hidden></p>`;
  document.body.append(modal);
  const find=s=>modal.querySelector(s);
  const stars=()=>wallet.getBalance();
  function render(){
    chip.querySelector(".balance-chip__amount").textContent=value(stars());
    coin.src=icon();
    coin.hidden=false;
    chip.title="Баланс · "+label(stars());
    chip.setAttribute("aria-label",chip.title+". Выбрать валюту");
    const balance=document.querySelector("#playerBalance");
    if(balance){
      balance.textContent=value(stars());
      balance.nextElementSibling.hidden=false;
      balance.nextElementSibling.src=icon();
    }
    find(".wc-total strong").replaceChildren(money(stars()));
    find(".wc-total").style.setProperty("--tint",units[currency.code][3]);
    currency.display(modal,stars());
  }
  function open(fund=false){
    render();
    find("h2").textContent=fund?"Кошелёк":"Выбор валюты";
    find("[data-list]").hidden=!!fund;
    find(".wc-total").hidden=!fund;
    find(".wc-note").hidden=!fund;
    find(".wc-note").textContent=fund==="withdraw"?"Вывод пока недоступен.":"Пополнение пока недоступно. Не отправляйте средства или подарки.";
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
    if(saving)return;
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
  find("[data-fund]").onclick=()=>open(true);
  document.addEventListener("balance:updated",render);
  render();
})();
