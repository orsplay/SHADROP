(() => {
  let current, opening=false;
  const money=n=>window.ShadropCurrency.money(n);
  function shortage(balance, cost){
    const box=document.createElement("dialog");
    box.className="sd-short";
    box.setAttribute("aria-label","Недостаточно средств");
    box.innerHTML=`<button class="sd-dismiss" aria-label="Закрыть"></button>
      <h2>Недостаточно средств</h2>
      <div>На балансе</div><div>Не хватает</div>
      <button class="sd-signin">Пополнить</button>`;
    const [available, missing]=box.querySelectorAll("div");
    available.append(money(balance));
    missing.append(money(Math.max(0,cost-balance)));
    box.querySelector(".sd-dismiss").onclick=()=>box.close();
    box.querySelector(".sd-signin").onclick=()=>{box.close();window.ShadropWallet.open(true)};
    box.onclose=()=>box.remove();
    document.body.append(box);
    box.showModal();
  }
  function node(tag,cls,text){
    const el=document.createElement(tag);
    el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  }
  function art(src){
    const img=new Image();
    img.alt="";
    img.src=src;
    img.draggable=false;
    return img;
  }
  function balanceAmount(el,value){
    el.dataset.precise="";
    return window.ShadropCurrency.bind(el,value);
  }
  function details(reward,box){
    const dialog=node("dialog","cx-details");
    const close=node("button","","×");
    close.setAttribute("aria-label","Закрыть");
    close.onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
    const title=reward.collection||reward.name;
    dialog.setAttribute("aria-label",title);
    const image=art(reward.stars?window.ShadropCurrency.icon():reward.image);
    if(reward.stars)image.dataset.unit=window.ShadropCurrency.code;
    dialog.append(close,image,node("h2","",title));
    const line=(label,value)=>{
      const row=node("div","cx-detail",label);
      row.append(typeof value==="string"?node("b","",value):value);
      dialog.append(row);
    };
    if(reward.collection)line("Модель",reward.name);
    const rarity=node("b","",reward.tier.name);
    rarity.style.color=reward.tier.color;
    line("Редкость SHADROP",rarity);
    if(reward.permille!=null)line("Доля модели",(reward.permille/10).toLocaleString("ru-RU")+"%");
    if(reward.stars)line("Сумма",balanceAmount(node("b",""),reward.value));
    else line("Стоимость",money(reward.value));
    line(box.id==="friendsbox"?"Шанс при выборе приза":"Шанс выпадения",
      (reward.weight/1000).toLocaleString("ru-RU",{maximumFractionDigits:4})+"%");
    document.body.append(dialog);
    dialog.showModal();
  }

  function freePanel(box,root,view,wallet,refresh){
    const panel=root.querySelector(".cx-free");
    const friends=box.id==="friendsbox";
    let state,loading=false;
    const intro=node("p","cx-free-intro","Открой кейс и пригласи 5 друзей, чтобы забрать NFT.");
    if(friends)panel.before(intro);
    const hint=node("p","");
    const stage=root.querySelector(".cx-stage");
    const progress=node("div","cx-progress");
    const bars=node("progress","cx-bars");
    bars.max=5;
    const rules=node("details","cx-rules");
    rules.append(node("summary","","Условия"),hint);
    const buttons=node("div","cx-share");
    const invite=node("button","","Позвать друзей"),copy=node("button","cx-copy");
    copy.title="Скопировать ссылку";
    copy.setAttribute("aria-label",copy.title);
    const icon='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5a3 3 0 0 0-3-2H6a3 3 0 0 0-3 3v6a3 3 0 0 0 2 3"/></svg>';
    copy.innerHTML=icon;
    buttons.append(invite,copy);
    invite.onclick=()=>{
      const url="https://t.me/share/url?url="+encodeURIComponent(wallet.inviteLink())+"&text="+encodeURIComponent("Открой бесплатный кейс SHADROP!");
      const tg=window.Telegram?.WebApp;
      if(tg?.initData)tg.openTelegramLink(url);
      else window.open(url,"_blank","noopener,noreferrer");
    };
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(wallet.inviteLink());copy.textContent="✓"}
      catch{window.prompt("Ссылка для друзей",wallet.inviteLink())}
      setTimeout(()=>copy.innerHTML=icon,1800);
    };
    if(friends)panel.append(progress,bars,rules,buttons);
    else panel.append(hint);
    const draw=()=>{
      const wait=Math.max(0,Date.parse(state?.nextAt)-Date.now())||0;
      const offer=box.rewards.find(r=>r.code===state?.offer);
      panel.hidden=friends&&(!state?.revealed||!offer||!!wait);
      intro.hidden=!panel.hidden||!!wait;
      if(friends&&!panel.hidden&&stage.dataset.offer!==offer.collection){
        const reward=node("div","cx-offer");
        reward.append(art(offer.image),node("strong","",offer.collection),
          node("small","","Любая модель"),money(offer.value));
        stage.dataset.offer=offer.collection;
        stage.className="cx-stage cx-collection";
        stage.replaceChildren(reward);
      }
      bars.value=state?.friends||0;
      bars.setAttribute("aria-label","Засчитано друзей");
      progress.replaceChildren("Друзья",node("b","",bars.value+" / 5"));
      buttons.hidden=!wallet.inviteLink()||!!wait||!!state?.available;
      hint.textContent=friends?"Пригласи 5 новых друзей по ссылке. Нужен уровень Telegram 2+ и Premium или публичный NFT при входе. Друг засчитается после открытия бесплатного кейса. Новая пятёрка — через 24 часа после получения приза.":"Одно бесплатное открытие каждые 24 часа.";
      if(friends)hint.textContent+=" При выводе ты получишь любую модель из указанной коллекции.";
    };
    async function load(reveal=false){
      if(loading||!wallet.getUser()||current!==view||root.closest("[hidden]"))return;
      loading=true;
      try{
        const data=await wallet.request({action:"free_status",slug:box.id,reveal});
        if(reveal&&current===view&&data.revealed){
          const winner=box.rewards.find(r=>r.code===data.offer);
          if(!winner)throw Error("offer");
          stage.className="cx-stage rolling cx-spin";
          stage.replaceChildren(reel(box.rewards,winner));
          await Promise.allSettled(stage.getAnimations({subtree:true}).map(a=>a.finished));
        }
        if(current===view&&!view.busy){state=data;draw()}
      }catch{
        if(current===view&&(reveal||!state)){
          (friends?intro:hint).textContent="Не удалось проверить доступность. Попробуй ещё раз.";
        }
      }
      finally{loading=false;if(current===view)refresh()}
    }
    view.freeButton=(button)=>{
      const wait=Math.ceil((Date.parse(state?.nextAt)-Date.now())/1000);
      const showCase=friends&&state&&!state.revealed&&!state.nextAt;
      button.hidden=friends&&!panel.hidden&&!buttons.hidden;
      button.disabled=!!wallet.getUser()&&(view.busy||(!state&&loading)||(showCase?loading:!!state&&!state.available));
      button.textContent=view.busy||(showCase&&loading)?"Открываем…":!wallet.getUser()?"Войти":wait>0?
        "Через "+[Math.floor(wait/3600),Math.floor(wait/60)%60,wait%60].map(n=>String(n).padStart(2,"0")).join(":"):
        !state?(loading?"Проверяем…":"Проверить"):friends&&!showCase?"Забрать подарок":"Открыть бесплатно";
    };
    view.accept=data=>{state=data;draw()};
    view.retry=()=>{
      if(!state){load();return true}
      if(friends&&!state.revealed&&!state.nextAt){load(true);refresh();return true}
      return false;
    };
    let tick=0;
    view.timer=setInterval(()=>{
      if(current!==view||root.closest("[hidden]")){clearInterval(view.timer);return}
      if(document.hidden||view.busy)return;
      if(state?.nextAt){
        if(Date.parse(state.nextAt)<=Date.now())load();
        else refresh();
      }else if(++tick%15===0&&friends&&state?.revealed&&!state.available)load();
    },1000);
    view.load=()=>load();
    draw();load();
  }


  function card(reward,box){
    const el=window.ShadropGiftsUI.createGiftCard({
      ...reward,price:reward.value,type:reward.collection?"nft":"regular",rarity:reward.tier.key,rarity_color:reward.tier.color
    });
    el.classList.add("cx-card");
    if(reward.stars){
      el.querySelector(".upgrade-item-image").dataset.unit=window.ShadropCurrency.code;
      el.querySelector(".upgrade-item-price img")?.remove();
      balanceAmount(el.querySelector(".upgrade-item-price b"),reward.value);
    }
    if(box){
      el.tabIndex=0;
      el.setAttribute("role","button");
      el.onclick=()=>details(reward,box);
      el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();el.click()}};
    }
    el.title=[reward.collection,reward.name].filter(Boolean).join(" · ");
    return el;
  }
  function reel(rewards,winner){
    const row=node("div","cx-reel pf-grid"),track=node("div","cx-track");
    row.setAttribute("aria-hidden","true");
    for(let i=0;i<29;i++){
      // Decorative neighbours only. The middle slot is settled by the server.
      let sample=Math.random()*100000;
      const reward=i===22?winner:rewards.find(r=>(sample-=r.weight)<0);
      const tile=card(reward);
      if(i===22)tile.classList.add("cx-prize");
      track.append(tile);
    }
    row.append(track);
    return row;
  }

  window.renderShadropCase=id=>{
    const config=window.SHADROP_CASES[id];
    if(!config)return;
    const root=document.querySelector("#casePageContainer .shadrop-case-page");
    const find=s=>root.querySelector(s);
    const stage=find(".cx-stage"),controls=find(".cx-count"),open=find(".cx-open");
    const result=find(".cx-results"),status=find(".cx-status"),wallet=window.ShadropBalance;
    const rewards=config.rewards.map(r=>({...r,
      ...(r.stars?{name:"На баланс",image:window.ShadropCurrency.icon()}:{}),
      tier:window.ShadropGifts.getRarityInfo(r.value,r.stars?"balance":r.collection?"nft":"regular")}));
    let count=1;
    const view={refresh};
    clearInterval(current?.timer);
    current=view;
    let panel=find(".cx-free");
    if(!panel){panel=node("div","cx-free");controls.before(panel)}
    root.querySelector(".cx-free-intro")?.remove();
    panel.hidden=false;
    panel.replaceChildren();
    open.hidden=false;
    controls.hidden=find(".cx-total").hidden=!!config.free;
    root.style.setProperty("--accent",config.color);
    find("h1").textContent=config.name;
    find(".cx-back").onclick=()=>window.closeShadropCase();
    const listed=[];
    for(const reward of rewards){
      const same=id==="friendsbox"&&listed.find(r=>r.collection===reward.collection);
      if(same)same.weight+=reward.weight;
      else listed.push({...reward});
    }
    find(".cx-grid").replaceChildren(...listed.reverse().map(r=>card(r,config)));
    function reset(){
      result.close();
      status.textContent="";
      delete stage.dataset.offer;
      stage.className="cx-stage";
      stage.replaceChildren(config.cover ? window.shadropCaseArt(config) : art(config.image));
    }
    function refresh(){
      if(config.free){view.freeButton(open);return}
      const price=config.price*count;
      find(".cx-total").replaceChildren(money(price));
      open.disabled=opening;
      open.textContent=opening?"Открываем…":"Открыть кейс";
      for(const b of controls.children){
        b.disabled=opening;
        b.setAttribute("aria-pressed",String(+b.textContent===count));
      }
    }
    controls.replaceChildren();
    if(config.free)freePanel({...config,rewards},root,view,wallet,refresh);
    else for(let i=1;i<=10;i++){
      const b=node("button","",i);
      b.onclick=()=>{count=i;reset();refresh()};
      controls.append(b);
    }
    result.querySelector("header button").onclick=()=>result.close();
    function showResults(items){
      const list=find(".cx-results > div");
      list.replaceChildren();
      for(const item of items){
        const b=node("button","cx-result");
        b.append(art(item.image),node("b","",item.name),money(item.price),node("span","","›"));
        b.onclick=()=>window.ShadropInventory.giftDialog(document.body,item,gift=>{
          result.close();
          window.openGiftUpgrade(gift);
        });
        list.append(b);
      }
      if(!items.length)result.close();
      result.querySelector("h2").textContent=items.length===1?"Ваш подарок":"Ваши подарки · "+items.length;
    }
    function syncItems(){
      const ids=view.ids;
      if(ids)showResults(ids.map(gid=>window.ShadropProfileData.state.items.find(g=>g.gift_id===gid)).filter(Boolean));
    }
    view.sync=syncItems;
    open.onclick=async()=>{
      if(opening||!wallet.getUser())return;
      if(view.retry?.())return;
      const key="case:"+wallet.getUser().id+":"+id+":"+count;
      const retry=sessionStorage.getItem(key);
      if(!retry&&wallet.getBalance()<config.price*count){
        shortage(wallet.getBalance(),config.price*count);
        return;
      }
      const request=retry||crypto.randomUUID();
      sessionStorage.setItem(key,request);
      opening=true;view.busy=true;
      view.ids=null;
      if(id!=="friendsbox")reset();
      refresh();
      stage.classList.add("charging");
      try{
        const data=config.free?await wallet.openFreeCase({slug:id,request}):await wallet.openCases({slug:id,quantity:count,cost:config.price*count*3,request});
        if(config.free){
          if(current===view)view.accept(data);
          if(!data.prizes){sessionStorage.removeItem(key);if(current===view)stage.classList.remove("charging");return}
        }
        if(!data.prizes)throw Error("state");
        sessionStorage.removeItem(key);
        if(current!==view||root.closest("[hidden]"))return;
        const winners=data.prizes.map(p=>rewards.find(r=>r.code===p.code));
        if(id==="friendsbox"){
          reset();
          status.textContent=winners[0].collection+" в инвентаре";
        }else{
          stage.className="cx-stage rolling";
          stage.classList.toggle("many",count>1);
          stage.replaceChildren(...winners.map(r=>reel(rewards,r)));
          await Promise.allSettled(stage.getAnimations({subtree:true}).map(a=>a.finished));
          if(current!==view)return;
          stage.classList.add("landed");
          if(winners[0].stars){
            status.textContent="Зачислено на баланс";
            const amount=money(winners[0].value);
            balanceAmount(amount.querySelector("[data-money]"),winners[0].value);
            status.append(" ",amount);
            return;
          }
        }
        view.ids=data.prizes.map(p=>p.gift_id);
        syncItems();
        if(id!=="friendsbox"&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
          await Promise.allSettled(stage.getAnimations({subtree:true}).map(a=>a.finished));
        }
        if(current===view&&!root.closest("[hidden]")&&!document.querySelector("dialog[open]")&&find(".cx-result")){
          if(count===1)find(".cx-result").click();
          else result.showModal();
        }
      }catch(error){
        if(current===view)stage.classList.remove("charging");
        if(current===view && error.message==="funds")shortage(wallet.getBalance(),config.price*count);
        else if(current===view)status.textContent="Не удалось получить результат. Повторите запрос.";
      }finally{
        opening=false;view.busy=false;
        current.refresh();
      }
    };
    controls.scrollLeft=0;
    reset();refresh();
  };
  document.addEventListener("wallet:ready",()=>{current?.refresh();current?.sync();if(!current?.busy)current?.load?.()});
})();