(() => {
  "use strict";
  const wallet = window.ShadropBalance;
  const currency=window.ShadropCurrency;
  const {units,money,value,label,icon}=currency;
  const deposit=window.ShadropDeposit,withdrawal=window.ShadropWithdrawal;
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
    <div class="wc-total"><small>Тестовый баланс</small><strong></strong></div>
    ${currency.template}
    <form hidden>
      <div class="wc-tabs"><button type="button" data-tab="in">Пополнить</button><button type="button" data-tab="out">Вывести</button></div>
      <div class="wc-method-title"></div>
      <div class="wc-methods">
        <button type="button" data-method="GRAM"><img src="assets/icons/gramm.png" alt="">GRAM</button>
        <button type="button" data-method="XTR"><img src="assets/icons/telegram-star.png" alt="">Звезды</button>
        <button type="button" data-method="gift"><img src="catalog_export/Gift_5170250947678437525/base.webp" alt="">Подарок</button>
      </div>
      <div class="wc-amount">
        <label for="wc-input">Сумма</label>
        <div class="wc-field"><input id="wc-input" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="0"><b></b></div>
        <div class="wc-presets"></div>
      </div>
      ${deposit.template}
      ${withdrawal.template}
      <p role="status"></p>
      <button class="wc-primary" type="submit">Пополнить</button>
      <div class="wc-note"></div>
    </form>
`;
  document.body.append(modal);
  const find=s=>modal.querySelector(s);
  const form=find("form"), input=find("input"), submit=find("[type=submit]");
  const stars=()=>wallet.getDemoBalance();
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
    find(".wc-total").style.setProperty("--tint",units[currency.code][3]);
    currency.display(modal,stars());
  }
  let out=false,method="XTR",gift=null,confirming=false;
  const items=()=>ShadropProfileData.state.items;
  const publish=items=>document.dispatchEvent(new CustomEvent("profile:inventory",{detail:{items}}));
  const catalog=[["5170145012310081615", "Сердце", 15], ["5170233102089322756", "Мишка", 15], ["5170250947678437525", "Подарок", 25], ["5168103777563050263", "Роза", 25], ["5170144170496491616", "Торт", 50], ["5170314324215857265", "Букет", 50], ["5170564780938756245", "Ракета", 50], ["5168043875654172773", "Кубок", 100], ["5170690322832818290", "Кольцо", 100], ["5170521118301225164", "Алмаз", 100], ["6028601630662853006", "Шампанское", 50]].map(([id,name,price])=>({
    id:"base_"+id,gift_id:id,name,price,type:"regular",collection:"",demoReward:true,
    image:"catalog_export/Gift_"+id+"/base.webp",rarity:"common",rarity_color:"#9299A8"
  }));
  catalog.push(deposit.nft);
  const availableGifts=()=>withdrawal.available();
  document.addEventListener("wallet:gifts",({detail})=>{
    const owned=detail.flatMap(row=>{
      const item=catalog.find(g=>g.id===row.id);
      return item?[{...item,walletId:row.key}]:[];
    });
    if(owned.length || items().some(g=>g.walletId))publish([...owned,...items().filter(g=>!g.walletId)]);
  });
  const status=find("p");
  const isGift=()=>method==="gift";
  function preview(){
    if(isGift()&&!out){
      submit.disabled=saving;
      submit.textContent="Пополнить";
      status.textContent="";
      return 0;
    }
    const text=input.value.trim().replace(",",".");
    if(isGift()){
      const ready=availableGifts().includes(gift);
      submit.disabled=saving||!ready;
      submit.textContent="Вывести";
      status.textContent=ready?"Выбран подарок «"+gift.name+"»":"";
      return ready?gift.price:0;
    }
    const amount=Math.round(Number(text)*100/units[method][2]);
    const syntax=method==="GRAM"?/^\d+(\.\d{1,2})?$/.test(text):/^\d+$/.test(text);
    const valid=syntax && amount>0 && Number.isSafeInteger(amount) &&
      (out?amount<=stars():Number.isSafeInteger(stars()+amount));
    submit.disabled=saving||!valid;
    submit.textContent=confirming?"Подтвердить":out?"Вывести":"Пополнить";
    status.textContent=valid?(confirming?"Списать "+label(amount)+"?":(out?"Спишется: ":"Зачислится: ")+label(amount)):
      !text?"Введи сумму или выбери её выше":
      syntax && out && amount>stars()?"Недостаточно средств":
      method==="GRAM"?"Введи сумму с точностью до 0,01 GRAM":"Введи целое число больше нуля";
    return valid?amount:0;
  }
  function drawForm(reset=true){
    window.ShadropStories?.stop();
    if(reset){input.value="";gift=null;confirming=false;}
    for(const b of find(".wc-tabs").children)b.setAttribute("aria-pressed",b.dataset.tab===(out?"out":"in"));
    for(const b of find(".wc-methods").children)b.setAttribute("aria-pressed",b.dataset.method===method);
    find(".wc-method-title").textContent=out?"Способ вывода":"Способ пополнения";
    find(".wc-amount").hidden=isGift();
    modal.toggleAttribute("data-gift",isGift());
    find(".wc-back").hidden=!isGift();
    find("h2").textContent=isGift()?(out?"Вывод подарка":"Как внести подарок"):"Кошелёк";
    find(".wc-deposit").hidden=!isGift()||out;
    find(".wc-withdrawal").hidden=!isGift()||!out;
    find(".wc-note").textContent=isGift()&&!out?"Откроется @shadropgift · Не отправляй реальные NFT":"Тестовый режим · Без реальных переводов";
    preview();
    if(isGift()){
      if(out)withdrawal.render(find(".wc-withdrawal"),g=>{gift=g;confirming=false;preview();});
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
        confirming=false;preview();
      };
      return b;
    }));
  }
  for(const b of find(".wc-tabs").children)b.onclick=()=>{out=b.dataset.tab==="out";drawForm();};
  for(const b of find(".wc-methods").children)b.onclick=()=>{method=b.dataset.method;drawForm();};
  function open(fund=false){
    modal.removeAttribute("data-gift");
    find(".wc-back").hidden=true;
    render();
    find("h2").textContent=fund?"Кошелёк":"Выбор валюты";
    find("[data-list]").hidden=!!fund;
    form.hidden=!fund;
    find(".wc-total").hidden=!fund;
    if(fund){
      out=fund==="withdraw";
      method=fund==="gift"?"gift":currency.code==="GRAM"?"GRAM":"XTR";
      drawForm();
    }
    if(!modal.open) modal.showModal();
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
  find(".wc-back").onclick=()=>{method=currency.code==="GRAM"?"GRAM":"XTR";drawForm();};
  input.oninput=()=>{confirming=false;preview();};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(saving)return;
    if(isGift()&&!out){
      const url="https://t.me/shadropgift";
      const tg=window.Telegram?.WebApp;
      if(tg?.openTelegramLink)tg.openTelegramLink(url);
      else window.open(url,"_blank","noopener,noreferrer");
      return;
    }
    const n=preview();
    if(!n)return;
    if(out && isGift()){
      const requested=gift;
      if(!await withdrawal.confirmGift(requested))return;
      if(!modal.open || gift!==requested || !availableGifts().includes(requested)){drawForm();return;}
    }else if(out&&!confirming){confirming=true;preview();return;}
    const selected=gift;
    saving=true;
    if(selected)selected.selling=true;
    for(const el of form.elements)el.disabled=true;
    try{
      const message=await (out?withdrawal:deposit).submit({method,n,wallet,publish,items,label,selected});
      drawForm();
      status.textContent=message;
    }catch(error){status.textContent=error.message;}
    finally{
      if(selected)delete selected.selling;
      saving=false;confirming=false;
      for(const el of form.elements)el.disabled=false;
      const message=status.textContent;
      preview();status.textContent=message;
    }
  };

  modal.addEventListener("click",e=>{if(saving){e.preventDefault();e.stopImmediatePropagation();}},true);
  modal.addEventListener("close",()=>{if(!modal.open)window.ShadropStories?.stop();});
  modal.oncancel=e=>{if(saving)e.preventDefault();};

  document.addEventListener("demo-balance:updated",render);
  render();
})();
