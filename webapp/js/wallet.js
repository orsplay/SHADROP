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
        <button type="button" data-method="GRAM"><img src="assets/icons/gramm.png" alt="">GRAM</button>
        <button type="button" data-method="XTR"><img src="assets/icons/telegram-star.png" alt="">Stars</button>
        <button type="button" data-method="gift"><img src="catalog_export/Gift_5170250947678437525/base.webp" alt="">Подарок</button>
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
        <img src="assets/icons/gramm.png" alt="">
        <div><strong>Кошелёк TON</strong><small>Не подключён</small></div>
        <button type="button">Подключить</button>
      </div>
      <p role="status"></p>
      <button class="wc-primary" type="submit" disabled>Пополнить</button>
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
        if(!out&&method==="GRAM")preview();
        const full=a?toUserFriendlyAddress(a.address,a.chain==="-3"):"";
        address.title=full;
        address.textContent=a?(a.chain==="-3"?"Тестовая сеть · ":"")+full.slice(0,6)+"…"+full.slice(-6):"Не подключён";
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
  const gramRate=()=>!out&&method==="GRAM"&&wallet.getRules()?.gramRate;
  let tonAccount;
  function quote(rate){
    const value=input.value.trim().replace(",",".");
    if(!/^\d{1,5}(\.\d{1,9})?$/.test(value))return;
    const [whole,fraction=""]=value.split(".");
    const nano=Number(whole+fraction.padEnd(9,"0"));
    const units=nano*rate/1e9;
    if(Number.isInteger(units)&&units>=10&&units<=10000)return {nano,units};
  }
  let lastGramNote="",checkingGram=false;
  async function checkGram(invoice,units){
    checkingGram=true;
    const start=Date.now();
    const update=text=>{
      lastGramNote=text;
      if(gramRate()&&!input.value)preview();
    };
    update("Перевод отправлен. Ждём подтверждения сети TON…");
    try{
      while(Date.now()-start<180000){
        await new Promise(resolve=>setTimeout(resolve,Date.now()-start<30000?3000:10000));
        if(document.hidden)continue;
        try{
          const result=await wallet.request({action:"gram_status",invoice});
          if(result.status==="paid"){
            update("Зачислено "+label(units));
            await wallet.sync();
            return;
          }
        }catch{/* Retry transient connection errors without resending the transfer. */}
        if(Date.now()-start>30000)update("Проверяем перевод. Можно закрыть окно, повторно платить не нужно.");
      }
      update("Зачисление пока не подтверждено. Проверьте историю перед повторной оплатой.");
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
    let note="Не удалось создать счёт. Обновите страницу.";
    try{
      const ui=await loadTon();
      const {invoice,...tx}=await wallet.request({action:"gram_invoice",withStatus:true,rate,units:amount.units,sender,chain:"-239"});
      if(!form.isConnected||form.closest("[hidden]")||rate!==gramRate()||quote(rate)?.nano!==amount.nano||
         ui.account?.address!==sender||ui.account.chain!=="-239")return;
      if(tx.network!=="-239"||tx.from!==sender||tx.messages.length!==1||tx.messages[0].amount!==String(amount.nano))throw Error();
      note="Подтверждения нет. Проверьте кошелёк перед повторной оплатой.";
      await ui.sendTransaction(tx);
      note="";
      if(gramRate()&&quote(rate)?.nano===amount.nano)input.value="";
      if(invoice)checkGram(invoice,amount.units);
      else lastGramNote="Проверяем перевод в сети TON. Зачисление появится в истории.";
    }catch(error){
      if(error?.name==="UserRejectsError")note="Оплата отменена";
    }finally{
      invoicing=false;
      preview();
      if(note&&gramRate())status.textContent=note;
    }
  }
  function preview(){
    if(!out&&method==="GRAM"){
      const rate=gramRate(), amount=rate&&quote(rate);
      submit.disabled=checkingGram||invoicing||!amount||tonAccount?.chain!=="-239";
      submit.textContent=checkingGram?"Проверяем перевод…":invoicing?"Подтвердите в кошельке":"Пополнить";
      status.textContent=
        lastGramNote&&!input.value?lastGramNote:
        !rate?"Пополнение GRAM пока недоступно":
        !tonAccount?"Подключите кошелёк TON":
        tonAccount.chain!=="-239"?"Переключите кошелёк на основную сеть TON":
        amount?"К зачислению "+(currency.code==="XTR"?amount.units+" ★":label(amount.units))+" · комиссия сети отдельно":
        input.value.trim()?"Введите от 0,1 до 100 GRAM с шагом 0,01":"";
      return;
    }
    const terms=starsTerms();
    if(terms){
      const valid=/^[1-9][0-9]{1,4}$/.test(input.value)&&Number(input.value)<=10000;
      submit.disabled=invoicing||!valid;
      submit.textContent=invoicing?"Создаём счёт…":"Пополнить";
      status.textContent=valid||!input.value?"":"Введите целое число от 10 до 10 000";
      return;
    }
    submit.disabled=true;
    submit.textContent=out?"Вывести":"Пополнить";
    status.textContent=isGift() ? (gift?"Выбран подарок «"+gift.name+"»":"") :
      input.value.trim() || out ? "" : "Введи сумму или выбери её выше";
  }
  function drawForm(reset=true){
    window.ShadropStories?.stop();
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
      b.textContent=value(n,method);
      b.onclick=()=>{
        input.value=String(n*units[method][2]/100).replace(".",",");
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
  input.oninput=()=>{preview();};
  form.onsubmit=async e=>{
    e.preventDefault();
    preview();
    if(e.submitter===submit&&!submit.disabled&&gramRate())return sendGram();
    if(e.submitter!==submit||submit.disabled||!starsTerms())return;
    const amount=Number(input.value), terms=starsTerms();
    invoicing=true;
    preview();
    let note="";
    try{
      const {url}=await wallet.request({action:"stars_invoice",amount,confirmInTelegram:true,terms});
      if(!form.isConnected||form.closest("[hidden]")||terms!==starsTerms()||Number(input.value)!==amount)return;
      if(new URL(url).origin!=="https://t.me")throw Error();
      if(tg?.initData&&tg.openInvoice){
        tg.openInvoice(url,state=>{
          if(state==="paid"||state==="pending")wallet.sync();
          if(!starsTerms())return;
          status.textContent=({paid:"Оплата прошла. Проверьте историю.",pending:"Платёж обрабатывается",cancelled:"Оплата отменена",failed:"Оплата не прошла"})[state]||"";
        });
      }else location.assign(url);
    }catch{note="Не удалось открыть счёт. Попробуйте позже."}
    finally{invoicing=false;preview();if(note&&starsTerms())status.textContent=note;}
  };

  document.addEventListener("balance:updated",()=>{
    render();
    if(gramRate()&&!invoicing&&input.value)preview();
    if(method==="XTR"&&!out&&form.isConnected&&!invoicing&&submit.disabled&&starsTerms()&&input.value)preview();
  });
  render();
})();
