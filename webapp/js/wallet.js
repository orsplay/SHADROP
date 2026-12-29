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
      <div class="wallet-operation">
      <div class="wc-method-title"></div>
      <div class="wc-methods">
        <button type="button" data-method="GRAM"><img src="assets/icons/shadrop-3d/gram.png" alt="">GRAM</button>
        <button type="button" data-method="XTR"><img src="assets/icons/shadrop-3d/star.png" alt="">Stars</button>
        <button type="button" data-method="gift"><img src="assets/icons/shadrop-3d/gift.png" alt="">Подарок</button>
      </div>
      <div class="wc-amount">
        <div class="wc-amount-head"><label for="wc-input">Сумма</label>
          <button type="button" class="wc-dismiss" hidden>Оставить</button>
        </div>
        <div class="wc-field"><input id="wc-input" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="0"><img class="wc-token" alt=""></div>
        <div class="wc-presets"></div>
      </div>
      ${deposit.template}
      ${withdrawal.template}
      <div class="ton-link" hidden>
        <img src="assets/icons/shadrop-3d/gram.png" alt="">
        <div><strong>Кошелёк TON</strong><small>Не подключён</small></div>
        <button type="button">Подключить</button>
      </div>
      <small class="wc-payout-info" hidden></small>
      <p role="status"></p>
      <button class="wc-primary" type="submit" disabled>Пополнить</button>
      <div class="wc-request" role="status" hidden>
        <strong></strong>
        <div><small></small><span></span></div>
        <b></b>
        <button type="button" class="wc-cancel-request" hidden>Отменить</button>
      </div>
      </div>
      <aside class="wallet-site">
        <div class="site-heading"><strong></strong></div>
        <div class="site-units">
          <div><img src="assets/icons/rub.svg" alt=""><span>Рубли<small>Скоро</small></span></div>
          <div><img src="assets/icons/usd.svg" alt=""><span>USDT<small>Скоро</small></span></div>
        </div>
        <button type="button" class="site-more" hidden><span>Больше на сайте</span><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15 15 5M5 5h10v10"/></svg></button>
      </aside>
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
  const site=find(".wallet-site button");
  const tg=window.Telegram?.WebApp;
  if(tg?.initData && tg.openLink){
    site.hidden=false;
    site.onclick=()=>tg.openLink("https://shadrop.com/");
  }
  const tonButton=find(".ton-link button"),address=find(".ton-link small");
  const shortAddress=full=>full.slice(0,6)+"…"+full.slice(-6);
  let pendingTon;
  function tonError(){
    address.textContent="Не удалось подключиться";
    tonButton.disabled=false;
  }
  function loadTon(){
    if(pendingTon)return pendingTon;
    pendingTon=(async()=>{
      tonButton.disabled=true;
      address.textContent="Подключение…";
      if(!window.TON_CONNECT_UI)await new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src="js/vendor/tonconnect-ui.min.js?v=6.2.2";
        script.onload=resolve;
        script.onerror=reject;
        document.head.append(script);
      });
      const {TonConnectUI,toUserFriendlyAddress}=window.TON_CONNECT_UI;
      const ui=new TonConnectUI({manifestUrl:"https://shadrop.com/tonconnect-manifest.json"});
      function sync(){
        const a=ui.account;
        tonAccount=a;
        if(method==="GRAM")preview();
        const full=a?toUserFriendlyAddress(a.address,a.chain==="-3"):"";
        address.textContent=a?(a.chain==="-3"?"Тестовая сеть · ":"")+shortAddress(full):"Не подключён";
        tonButton.classList.toggle("linked",!!a);
        tonButton.textContent=a?"Отвязать":"Подключить";
        find(".ton-link strong").textContent=a?"Кошелёк подключён":"Кошелёк TON";
        tonButton.disabled=false;
      }
      ui.onStatusChange(sync,tonError);
      await ui.connectionRestored;
      sync();
      return ui;
    })().catch(error=>{pendingTon=null;throw error});
    return pendingTon;
  }
  tonButton.onclick=async()=>{
    try{
      const ui=await loadTon();
      if(ui.account)await ui.disconnect();
      else await ui.openModal();
    }catch{tonError()}
  };
  const starsTerms=()=>!out&&method==="XTR"&&wallet.getRules()?.starsTerms;
  let invoicing=false;
  const gramRate=()=>!out&&method==="GRAM"&&wallet.getRules()?.gramMarket&&currency.tonMicro();
  let tonAccount;
  const payoutInfo=find(".wc-payout-info");
  let retry;
  function payout(){
    const rate=currency.tonMicro(), value=input.value.trim().replace(",",".");
    if(!rate||!/^\d{1,7}(\.\d{1,9})?$/.test(value))return;
    const [whole,fraction=""]=value.split(".");
    const nano=Number(whole+fraction.padEnd(9,"0"));
    if(!Number.isSafeInteger(nano)||nano<100000000)return;
    const thirds=Number((BigInt(nano)*BigInt(rate)+4999999999999n)/5000000000000n);
    return {rate,nano,thirds};
  }
  const confirmBox=document.createElement("dialog");
  confirmBox.className="wc-gram-confirm";
  confirmBox.setAttribute("aria-labelledby","wc-gram-confirm-title");
  confirmBox.innerHTML=`
    <form method="dialog">
      <h2 id="wc-gram-confirm-title">Подтвердите вывод</h2>
      <button autofocus value="cancel" aria-label="Отмена">×</button>
      <div><code dir="ltr"></code><span></span></div>
      <button value="send">Вывести</button>
    </form>`;
  document.body.append(confirmBox);
  let confirming=false;
  const gramAmount=nano=>String(nano/1e9).replace(".",",")+" GRAM";
  function confirmPayout(q,full){
    confirmBox.querySelector("span").textContent=gramAmount(q.nano);
    confirmBox.querySelector("code").textContent=shortAddress(full);
    confirmBox.returnValue="";
    confirmBox.showModal();
    confirming=true;
    return new Promise(resolve=>confirmBox.addEventListener("close",()=>{
      confirming=false;
      resolve(confirmBox.returnValue==="send");
    },{once:true}));
  }

  const requestCard=find(".wc-request");
  const states={pending:"В очереди",processing:"В работе",paid:"Выплачено",rejected:"Отклонено",cancelled:"Отменено"};
  const onWithdraw=()=>out&&method==="GRAM"&&form.isConnected&&!form.closest("[hidden]");
  let pollTimer,pollVersion=0,active=false,submitted;
  const cancelRequest=requestCard.querySelector(".wc-cancel-request");
  let cancelling=false;
  cancelRequest.onclick=async()=>{
    if(cancelling||!active||requestCard.dataset.state!=="pending")return;
    const id=cancelRequest.dataset.id;
    cancelling=true;
    cancelRequest.disabled=true;
    cancelRequest.textContent="Отменяем…";
    clearTimeout(pollTimer);
    pollVersion++;
    status.textContent="";
    try{
      const result=await wallet.request({action:"gram_cancel",id});
      if(result.cancelled){
        if(onWithdraw()&&cancelRequest.dataset.id===id){
          requestCard.dataset.state="cancelled";
          requestCard.querySelector("b").textContent=states.cancelled;
          cancelRequest.hidden=true;
          active=false;
          preview();
        }
        await wallet.sync();
      }else if(onWithdraw())status.textContent="Отмена уже недоступна.";
    }catch{
      if(onWithdraw())status.textContent="Не удалось подтвердить отмену. Проверь статус заявки.";
    }finally{
      cancelling=false;
      cancelRequest.disabled=false;
      cancelRequest.textContent="Отменить";
      if(onWithdraw())trackRequest();
    }
  };
  function showRequest(entry){
    active=entry?.status==="pending"||entry?.status==="processing";
    requestCard.hidden=!entry;
    if(entry){
      requestCard.dataset.state=entry.status;
      cancelRequest.dataset.id=entry.ref.slice(1);
      cancelRequest.hidden=entry.status!=="pending";
      requestCard.querySelector("strong").textContent="Заявка №"+entry.ref.slice(1);
      const details=submitted?.ref===entry.ref?submitted:null;
      requestCard.querySelector("span").textContent=details?.amount||entry.title;
      requestCard.querySelector("small").textContent=details?.address||new Date(entry.created_at).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
      requestCard.querySelector("b").textContent=states[entry.status]||"Уточняем";
    }
    preview();
  }
  async function trackRequest(){
    clearTimeout(pollTimer);
    const version=++pollVersion;
    if(!onWithdraw()||cancelling)return;
    if(!document.hidden){
      try{
        const {entries}=await wallet.request({action:"wallet",filter:"out"});
        if(version!==pollVersion||!onWithdraw())return;
        const entry=entries.find(e=>e.kind==="withdrawal"&&e.title==="GRAM");
        if(active&&submitted&&(!entry||Number(entry.ref.slice(1))<Number(submitted.ref.slice(1))))throw Error();
        const wasActive=active;
        showRequest(entry);
        if(wasActive&&!active)wallet.sync();
      }catch{
        if(version!==pollVersion||!onWithdraw())return;
        if(!requestCard.hidden)requestCard.querySelector("b").textContent="Уточняем";
      }
    }
    if(active)pollTimer=setTimeout(trackRequest,5000);
  }
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&onWithdraw())trackRequest();});

  async function withdrawGram(){
    const q=payout(),a=tonAccount;
    if(invoicing||!q||a?.chain!=="-239"||q.thirds>Math.round(stars()*3))return;
    const full=window.TON_CONNECT_UI.toUserFriendlyAddress(a.address,false);
    if(active||confirming||!(await confirmPayout(q,full)))return;
    if(!onWithdraw()||active||invoicing)return;
    if(a.address!==tonAccount?.address||tonAccount.chain!=="-239"||q.rate!==currency.tonMicro()||q.nano!==payout()?.nano||q.thirds>Math.round(stars()*3)){
      status.textContent="Данные изменились. Проверь сумму и адрес ещё раз.";
      return;
    }
    const key=[a.address,q.nano,q.rate].join("/");
    if(retry?.key!==key)retry={key,id:crypto.randomUUID()};
    invoicing=true;
    preview();
    const visible=onWithdraw;
    try{
      const data=await wallet.request({action:"gram_withdraw",request:retry.id,nano:q.nano,rate:q.rate,recipient:a.address,chain:a.chain});
      if(!data.id)throw Error();
      retry=null;
      if(visible()){
        input.value="";
        submitted={ref:"w"+data.id,amount:gramAmount(q.nano),address:shortAddress(full)};
        showRequest({...submitted,status:"pending",created_at:Date.now()});
        trackRequest();
      }
      await wallet.sync();
    }catch(error){
      if(visible()&&error.message==="active")trackRequest();
      if(error.message==="rate")document.dispatchEvent(new Event("rates:refresh"));
      if(visible())status.textContent=({active:"У тебя уже есть заявка. Проверь историю.",funds:"Недостаточно средств",rate:"Курс обновился. Проверь сумму ещё раз.",self:"Подключи другой кошелёк получателя.",closed:"Вывод недоступен","payout unavailable":"Вывод временно отключён"})[error.message]||"Не удалось подтвердить заявку. Проверь историю перед повтором.";
    }finally{invoicing=false;preview();}
  }


  function quote(rate){
    const value=input.value.trim().replace(",",".");
    if(!/^\d{1,5}(\.\d{1,9})?$/.test(value))return;
    const [whole,fraction=""]=value.split(".");
    const nano=Number(whole+fraction.padEnd(9,"0"));
    const units=Number((BigInt(nano)*BigInt(rate)+7500000000000n)/15000000000000n);
    if(nano>=100000000&&Number.isInteger(units)&&units>=1&&units<=10000)return {nano,units};
  }
  let checkingGram=false;
  async function checkGram(invoice){
    checkingGram=true;
    const start=Date.now();
    try{
      while(Date.now()-start<180000){
        await new Promise(resolve=>setTimeout(resolve,Date.now()-start<30000?3000:10000));
        if(document.hidden)continue;
        try{
          const result=await wallet.request({action:"gram_status",invoice});
          if(result.status==="paid"){
            await wallet.sync();
            return;
          }
        }catch{/* Retry transient connection errors without resending the transfer. */}
      }
    }finally{
      checkingGram=false;
      if(gramRate())preview();
    }
  }
  async function sendGram(){
    const rate=gramRate(), amount=quote(rate), sender=tonAccount?.address;
    if(!sender||!amount||tonAccount.chain!=="-239")return;
    invoicing=true;
    preview();
    try{
      const ui=await loadTon();
      const {invoice,...tx}=await wallet.request({action:"gram_invoice",withStatus:true,nano:amount.nano,units:amount.units,sender,chain:"-239"});
      if(!form.isConnected||form.closest("[hidden]")||!gramRate()||quote(gramRate())?.units!==amount.units||quote(rate)?.nano!==amount.nano||
         ui.account?.address!==sender||ui.account.chain!=="-239")return;
      if(tx.network!=="-239"||tx.from!==sender||tx.messages.length!==1||tx.messages[0].amount!==String(amount.nano))throw Error();
      await ui.sendTransaction(tx);
      if(gramRate()&&quote(rate)?.nano===amount.nano)input.value="";
      if(invoice)checkGram(invoice);
    }catch(error){
      if(error?.message==="gram_unavailable")document.dispatchEvent(new Event("rates:refresh"));
      if(gramRate()&&error?.name==="UserRejectsError")status.textContent="Оплата отменена";
    }finally{
      invoicing=false;
      preview();
    }
  }
  function preview(){
    payoutInfo.hidden=true;
    if(out&&method==="GRAM"){
      const q=payout(),enough=q&&q.thirds<=Math.round(stars()*3);
      const warning=tonAccount&&tonAccount.chain!=="-239"?"Подключи основную сеть TON":
        q&&!enough?"Недостаточно средств":"";
      payoutInfo.hidden=!warning;
      payoutInfo.textContent=warning;
      submit.disabled=invoicing||active||!enough||tonAccount?.chain!=="-239";
      submit.textContent=invoicing?"Обрабатываю…":"Вывести";
      return;
    }

    if(!out&&method==="GRAM"){
      const rate=gramRate(), amount=rate&&quote(rate);
      submit.disabled=checkingGram||invoicing||!amount||tonAccount?.chain!=="-239";
      submit.textContent=checkingGram||invoicing?"Обрабатываю…":"Пополнить";
      return;
    }
    const terms=starsTerms();
    if(terms){
      const valid=/^[1-9][0-9]{1,4}$/.test(input.value)&&Number(input.value)<=10000;
      submit.disabled=invoicing||!valid;
      submit.textContent=invoicing?"Обрабатываю…":"Пополнить";
      return;
    }
    submit.disabled=!(out&&isGift()&&gift&&wallet.getRules()?.starsTerms)||invoicing;
    submit.textContent=out?(invoicing?"Обрабатываю…":"Вывести"):"Пополнить";
  }
  function drawForm(reset=true){
    window.ShadropStories?.stop();
    deposit.stop();
    clearTimeout(pollTimer);
    pollVersion++;
    requestCard.hidden=true;
    active=false;
    if(out&&method==="GRAM")trackRequest();
    submit.hidden=isGift()&&!out;
    find(".wallet-site").hidden=submit.hidden;
    status.textContent="";
    if(reset){input.value="";gift=null;}
    find('[data-method="XTR"]').hidden=out;
    find(".wc-methods").classList.toggle("two",out);
    find(".wc-presets").hidden=out;
    find(".ton-link").hidden=method!=="GRAM";
    if(method==="GRAM")loadTon().catch(tonError);
    find(".site-heading strong").textContent=out?"Вывести через сайт":"Пополнить через сайт";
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
    const token=find(".wc-token");
    token.src=icon(method);
    token.alt=units[method][0];
    input.inputMode=method==="GRAM"?"decimal":"numeric";
    find(".wc-presets").replaceChildren(...deposit.presets.map(n=>{
      const b=document.createElement("button");
      b.type="button";
      const preset=method==="GRAM"?n/100:n;
      b.textContent=String(preset);
      b.onclick=()=>{
        status.textContent="";
        input.value=String(preset);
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
    method=tab==="gift"?"gift":out||currency.code==="GRAM"?"GRAM":"XTR";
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
  find("[data-fund]").onclick=()=>open(true);
  find(".wc-back").onclick=()=>{method=currency.code==="GRAM"?"GRAM":"XTR";drawForm();};
  const dismiss=find(".wc-dismiss"), viewport=window.visualViewport;
  const height=()=>viewport?.height??window.innerHeight;
  let fullHeight=height();
  function keyboard(){
    const focused=document.activeElement===input;
    if(!focused)fullHeight=Math.max(fullHeight,height());
    dismiss.hidden=!focused||!(fullHeight-height()>90||navigator.virtualKeyboard?.boundingRect.height>0);
  }
  input.addEventListener("focus",keyboard);
  input.addEventListener("blur",keyboard);
  (viewport||window).addEventListener("resize",keyboard);
  navigator.virtualKeyboard?.addEventListener("geometrychange",keyboard);
  window.addEventListener("orientationchange",()=>{fullHeight=height();});
  dismiss.onpointerdown=e=>e.preventDefault();
  dismiss.onclick=()=>input.blur();
  input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();input.blur();}};
  input.oninput=()=>{status.textContent="";preview();};
  document.addEventListener("profile:inventory",()=>queueMicrotask(()=>{
    if(!out||!isGift())return;
    gift=withdrawal.available().find(g=>g.id===gift?.id)||null;
    withdrawal.render(find(".wc-withdrawal"),g=>{gift=g;preview();},gift?.id);
    preview();
  }));
  async function withdrawGift(){
    const inventory=gift.id,user=wallet.getUser()?.telegram_id,terms=wallet.getRules()?.starsTerms;
    const current=()=>out&&isGift()&&user===wallet.getUser()?.telegram_id&&gift?.id===inventory&&form.isConnected&&!form.closest("[hidden]");
    if(!user||!terms||!await withdrawal.confirm(gift,user)||!current())return;
    invoicing=true;
    preview();
    try{
      const {url}=await wallet.request({action:"nft_invoice",inventory,terms,confirmInTelegram:true});
      if(!current())return;
      if(new URL(url).origin!=="https://t.me")throw Error();
      if(tg?.initData&&tg.openInvoice){
        tg.openInvoice(url,async state=>{
          if(state==="paid"||state==="pending"){
            for(const delay of [0,1500,3000,6000]){
              if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
              if(user!==wallet.getUser()?.telegram_id)break;
              await wallet.sync();
              if(!withdrawal.available().some(g=>g.id===inventory))break;
            }
          }else if(current())status.textContent=state==="cancelled"?"Оплата отменена":"Не удалось оплатить вывод";
        });
      }else location.assign(url);
    }catch{
      if(current())status.textContent="Не удалось открыть счёт. Проверьте инвентарь и историю.";
      wallet.sync();
    }finally{invoicing=false;preview();}
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    status.textContent="";
    preview();
    if(e.submitter===submit&&!submit.disabled&&out&&isGift())return withdrawGift();
    if(e.submitter===submit&&!submit.disabled&&out&&method==="GRAM")return withdrawGram();
    if(e.submitter===submit&&!submit.disabled&&gramRate())return sendGram();
    if(e.submitter!==submit||submit.disabled||!starsTerms())return;
    const amount=Number(input.value), terms=starsTerms();
    invoicing=true;
    preview();
    try{
      const {url}=await wallet.request({action:"stars_invoice",amount,confirmInTelegram:true,terms});
      if(!form.isConnected||form.closest("[hidden]")||terms!==starsTerms()||Number(input.value)!==amount)return;
      if(new URL(url).origin!=="https://t.me")throw Error();
      if(tg?.initData&&tg.openInvoice){
        tg.openInvoice(url,state=>{
          if(state==="paid"||state==="pending")wallet.sync();
          if(!starsTerms())return;
          if(state==="cancelled")status.textContent="Оплата отменена";
        });
      }else location.assign(url);
    }catch{ /* The form stays available for another attempt. */ }
    finally{invoicing=false;preview();}
  };

  document.addEventListener("rates:updated",()=>{if(method==="GRAM")preview();});
  document.addEventListener("balance:updated",()=>{
    render();
    if(method==="GRAM"&&!invoicing)preview();
    if(method==="XTR"&&!out&&form.isConnected&&!invoicing&&submit.disabled&&starsTerms()&&input.value)preview();
  });
  render();
})();
