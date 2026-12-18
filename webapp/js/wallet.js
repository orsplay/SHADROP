(() => {
  "use strict";
  const wallet = window.ShadropBalance;
  // Demo units per 100 stars. Never use these rates for payments.
  const units = {
    XTR: ["Звезды", "звёзд", 100, "#ffcd00"],
    RUB: ["Рубли", "₽", 150, "#ffcd00"],
    GRAM: ["GRAM", "G", 1, "#39abff"],
    USD: ["Доллары", "$", 1.5, "#63dfab"]
  };
  let code="XTR", saving=false;
  try {
    const stored=localStorage.getItem("shadrop.currency"); const saved=stored==="GRAMM"?"GRAM":stored;
    if(Object.hasOwn(units,saved)) code=saved;
  } catch {}
  const number=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:3});
  const value=(n,c=code)=>number(n*units[c][2]/100);
  const label=(n,c=code)=>value(n,c)+" "+(c==="GRAM"?c:units[c][1]);
  const chip=document.querySelector(".balance-chip");
  const coin=chip.querySelector("img");
  const files={XTR:"telegram-star.png",GRAM:"gramm.png",RUB:"rub.svg?v=60",USD:"usd.svg?v=61"};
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
  const api={open,render,money,bind,value,label,icon,convert,raw,updateIcons,
    get name(){return units[code][0]},get code(){return code}};
  window.ShadropWallet=api;
  chip.setAttribute("aria-haspopup","dialog");
  const modal=document.createElement("dialog");
  modal.className="wc";
  modal.setAttribute("aria-labelledby","wc-title");
  modal.innerHTML=`
    <div class="wc-grip" aria-hidden="true"></div>
    <header><button type="button" class="wc-back" aria-label="Назад" hidden>‹</button><h2 id="wc-title"></h2><button type="button" aria-label="Закрыть" data-close>×</button></header>
    <div class="wc-total"><small>Тестовый баланс</small><strong></strong></div>
    <section data-list><div class="wc-options"></div>
      <button class="wc-primary" data-fund>Пополнить баланс</button>
    </section>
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
      <div class="wc-guide" hidden>
        <div class="accepted"><div><img src="catalog_export/Plush_Pepe/base.webp"><img src="catalog_export/Durov’s_Cap/base.webp"><img src="catalog_export/Loot_Bag/base.webp"></div><section>NFT-подарки<small>Оценка по цене рынка</small></section></div>
        <div><div><img src="catalog_export/Gift_5170233102089322756/base.webp"><img src="catalog_export/Gift_5170250947678437525/base.webp"><img src="catalog_export/Gift_5168103777563050263/base.webp"></div><section>Обычные подарки за звёзды<small>Не принимаем</small></section></div>
        <div><div><img src="catalog_export/Bonded_Ring/base.webp"><img src="catalog_export/Swiss_Watch/base.webp"></div><section>Подарки через блокчейн TON<small>Не принимаем на TON-кошелёк</small></section></div>
        <ol><li>Внеси тестовый NFT кнопкой ниже.</li><li>Подарок появится в инвентаре. Там его можно продать для пополнения баланса.</li></ol>
      </div>

      <div class="wc-gifts" hidden></div>
      <p role="status"></p>
      <button class="wc-primary" type="submit">Пополнить</button>
      <div class="wc-note"></div>
    </form>
`;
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
    for(const button of find(".wc-options").children){
      const c=button.dataset.currency;
      button.setAttribute("aria-pressed",c===code);
      button.querySelector("b").textContent=value(stars(),c);
    }
  }
  let out=false,method="XTR",gift=null,confirming=false;
  const items=()=>ShadropProfileData.state.items;
  const publish=items=>document.dispatchEvent(new CustomEvent("profile:inventory",{detail:{items}}));
  const catalog=[["5170145012310081615", "Сердце", 15], ["5170233102089322756", "Мишка", 15], ["5170250947678437525", "Подарок", 25], ["5168103777563050263", "Роза", 25], ["5170144170496491616", "Торт", 50], ["5170314324215857265", "Букет", 50], ["5170564780938756245", "Ракета", 50], ["5168043875654172773", "Кубок", 100], ["5170690322832818290", "Кольцо", 100], ["5170521118301225164", "Алмаз", 100], ["6028601630662853006", "Шампанское", 50]].map(([id,name,price])=>({
    id:"base_"+id,gift_id:id,name,price,type:"regular",collection:"",demoReward:true,
    image:"catalog_export/Gift_"+id+"/base.webp",rarity:"common",rarity_color:"#9299A8"
  }));
  const demoNFT={id:"nft_5868659926187901653_5289643711293055119",name:"Circus",collection:"Loot Bag",
    type:"nft",image:"catalog_export/Loot_Bag/models/Circus.webp",price:12244,demoReward:true,rarity:"exotic",rarity_color:"#ffcd00"};
  catalog.push(demoNFT);
  const availableGifts=()=>items().filter(g=>g.demoReward && !g.selling && Number.isSafeInteger(g.price) && g.price>0);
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
    const text=input.value.trim().replace(",",".");
    if(isGift()){
      const ready=!out || availableGifts().includes(gift);
      submit.disabled=saving||!ready;
      submit.textContent=!out?"Внести тестовый NFT":confirming?"Подтвердить вывод":"Вывести";
      status.textContent=!out?"":ready?(confirming?"Вывести «"+gift.name+"» из инвентаря?":"Выбран подарок «"+gift.name+"»"):
        availableGifts().length?"Выбери подарок из инвентаря":"";
      return ready?(out?gift.price:demoNFT.price):0;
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
  function showGifts(){
    const grid=find(".wc-gifts");
    grid.replaceChildren();
    const list=availableGifts();
    for(const g of list){
      const b=document.createElement("button");
      b.type="button";
      const img=new Image();
      img.src=g.image;img.alt="";
      const name=document.createElement("span");
      name.textContent=g.name;
      b.append(img,name,money(g.price));
      b.setAttribute("aria-pressed",g===gift);
      b.onclick=()=>{
        for(const el of grid.children)el.setAttribute("aria-pressed",el===b);
        gift=g;confirming=false;preview();
      };
      grid.append(b);
    }
    if(!list.length){
      grid.textContent="В инвентаре пока нет подарков для вывода.";
      status.textContent="";
    }
  }
  function drawForm(reset=true){
    if(reset){input.value="";gift=null;confirming=false;}
    for(const b of find(".wc-tabs").children)b.setAttribute("aria-pressed",b.dataset.tab===(out?"out":"in"));
    for(const b of find(".wc-methods").children)b.setAttribute("aria-pressed",b.dataset.method===method);
    find(".wc-method-title").textContent=out?"Способ вывода":"Способ пополнения";
    find(".wc-amount").hidden=isGift();
    modal.toggleAttribute("data-gift",isGift());
    find(".wc-back").hidden=!isGift();
    find("h2").textContent=isGift()?(out?"Вывод подарка":"Внести подарком"):"Кошелёк";
    find(".wc-guide").hidden=!isGift()||out;
    find(".wc-gifts").hidden=!isGift()||!out;
    find(".wc-note").textContent=isGift()&&!out?"Тестовый режим · Не отправляй реальные NFT":"Тестовый режим · Без реальных переводов";
    preview();
    if(isGift()){if(out)showGifts();return;}
    find(".wc-field b").textContent=units[method][0];
    input.inputMode=method==="GRAM"?"decimal":"numeric";
    find(".wc-presets").replaceChildren(...(out?[.25,.5,1]:[100,500,1000]).map(n=>{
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
      method=fund==="gift"?"gift":code==="GRAM"?"GRAM":"XTR";
      drawForm();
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
  find(".wc-back").onclick=()=>{method=code==="GRAM"?"GRAM":"XTR";drawForm();};
  input.oninput=()=>{confirming=false;preview();};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(saving)return;
    const n=preview();
    if(!n)return;
    if(out&&!confirming){confirming=true;preview();return;}
    const selected=gift;
    const kind=method==="GRAM"?(out?"gram_out":"gram_in"):(out?"stars_out":"credit");
    saving=true;
    if(selected)selected.selling=true;
    for(const el of form.elements)el.disabled=true;
    try{
      let message;
      if(isGift()){
        if(out){
          if(selected.walletId)await wallet.operate("gift_out",n,{gift_key:selected.walletId});
          else publish(items().filter(g=>g!==selected));
          message="Тестовый вывод выполнен · "+selected.name;
        }else{
          if(wallet.local)publish([{...demoNFT},...items()]);
          else await wallet.operate("gift_in",n,{gift_id:demoNFT.id});
          message="Loot Bag · Circus добавлен в инвентарь";
        }
      }else{
        await wallet.operate(kind,n);
        message=(out?"Списано: ":"Зачислено: ")+label(n);
      }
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
  modal.oncancel=e=>{if(saving)e.preventDefault();};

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
