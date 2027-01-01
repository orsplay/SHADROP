(() => {
  let current, opening=false;
  const money=n=>window.ShadropCurrency.money(n,"","case");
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
    el.dataset.precise="case";
    return window.ShadropCurrency.bind(el,value);
  }
  function details(reward,box){
    const dialog=node("dialog","cx-details");
    dialog.dataset.rarity=reward.tier.key;
    const close=node("button","sd-dismiss");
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
    if(reward.tier.key==="exotic")rarity.classList.add("cx-exotic-label");
    else rarity.style.color=reward.tier.color;
    line("Редкость SHADROP",rarity);
    if(reward.permille!=null)line("Доля модели",(reward.permille/10).toLocaleString("ru-RU")+"%");
    if(reward.stars)line("Сумма",balanceAmount(node("b",""),reward.value));
    else line("Стоимость",money(reward.value));
    const weight = box.rub ? box.rewards.find(r=>r.code===reward.code).weight / 30 : reward.weight;
    line(box.id==="friendsbox"?"Шанс при выборе приза":"Шанс выпадения",
      weight ? (weight/1000).toLocaleString("ru-RU",{maximumFractionDigits:6})+"%" : "Нет курса");
    document.body.append(dialog);
    dialog.showModal();
  }

  function freePanel(box,root,view,wallet,refresh){
    const panel=root.querySelector(".cx-free");
    const friends=box.id==="friendsbox";
    let state,loading=false;
    const guide=root.querySelector(".cx-rules");
    const stage=root.querySelector(".cx-stage");
    const progress=node("div","cx-progress");
    const bars=node("progress","cx-bars");
    bars.max=5;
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
    if(friends)panel.append(progress,bars,buttons);
    else panel.append(node("p","","Одно бесплатное открытие каждые 24 часа."));
    const draw=()=>{
      const wait=Math.max(0,Date.parse(state?.nextAt)-Date.now())||0;
      const offer=box.rewards.find(r=>r.code===state?.offer);
      panel.hidden=friends&&(!state?.revealed||!offer||!!wait);
      if(friends){
        if(guide.hidden&&!panel.hidden)guide.open=true;
        guide.hidden=panel.hidden;
      }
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
    };
    async function load(reveal=false){
      if(loading||!wallet.getUser()||current!==view||root.closest("[hidden]"))return;
      loading=true;
      if(reveal){GameTools.enable();charge(stage,view)}
      try{
        const seed=reveal?await GameTools.begin(box,crypto.randomUUID()):null;
        if(current!==view||root.closest("[hidden]"))return;
        if(reveal)GameTools.cue("start");
        const data=await wallet.request({action:"free_status",slug:box.id,reveal,...seed});
        if(reveal&&current===view&&data.revealed){
          const winner=box.rewards.find(r=>r.code===data.offer);
          if(!winner)throw Error("offer");
          await spin(stage,box.rewards,[winner],view);
          if(current===view)GameTools.finish(box,seed,data);
        }
        if(current===view&&!view.busy){state=data;draw()}
      }catch{
        if(current===view&&reveal)state=null;
      }
      finally{loading=false;if(current===view){stage.classList.remove("charging");refresh()}}
    }
    view.freeButton=(button)=>{
      const wait=Math.ceil((Date.parse(state?.nextAt)-Date.now())/1000);
      const showCase=friends&&state&&!state.revealed&&!state.nextAt;
      button.hidden=friends&&!panel.hidden&&!buttons.hidden;
      button.disabled=!!wallet.getUser()&&(view.busy||(!state&&loading)||(showCase?loading:!!state&&!state.available));
      button.textContent=view.busy||(showCase&&loading)?"Открываем…":!wallet.getUser()?"Войти":wait>0?
        "Через "+[Math.floor(wait/3600),Math.floor(wait/60)%60,wait%60].map(n=>String(n).padStart(2,"0")).join(":"):
        !state?(loading?"Проверяем…":"Повторить"):friends&&!showCase?"Забрать подарок":"Открыть бесплатно";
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
        if(Date.parse(state.nextAt)<=Date.now()||(!friends&&++tick%30===0))load();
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
    }
    balanceAmount(el.querySelector(".upgrade-item-price b"),reward.value);
    if(box){
      el.tabIndex=0;
      el.setAttribute("role","button");
      el.onclick=()=>details(reward,box);
      el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();el.click()}};
    }
    el.title=[reward.collection,reward.name].filter(Boolean).join(" · ");
    return el;
  }
  // One slot is exactly one track width. The server supplies the winning slot's contents.
  function reel(rewards,winner,templates,compact,start,center){
    const row=node("div","cx-reel pf-grid"),track=node("div","cx-track");
    row.setAttribute("aria-hidden","true");
    row.style.setProperty("--prize",winner.tier.color);
    row.dataset.rarity=winner.tier.key;
    // Cycle through a shuffled preview of the contents. Only the server determines the result.
    let pool=[];
    for(let i=0;i<=center+start;i++){
      let reward=winner;
      if(i!==center){
        if(!pool.length||i===start)pool=rewards.slice();
        const index=Math.floor(Math.random()*pool.length);
        reward=pool[index];
        pool[index]=pool.at(-1);
        pool.pop();
      }
      let template=templates.get(reward);
      if(!template){
        template=card(reward);
        if(compact){
          // Compact reels only show artwork and price, without inventory metadata.
          const image=template.querySelector(".upgrade-item-image");
          const price=template.querySelector(".upgrade-item-price");
          template.replaceChildren(image,price);
        }else if(reward.collection&&reward.permille===null){
          template.querySelector(".upgrade-item-name").textContent=reward.collection;
        }
        template.querySelector(".upgrade-item-image").loading="eager";
        templates.set(reward,template);
      }
      const tile=template.cloneNode(true);
      if(i===center)tile.classList.add("cx-prize");
      track.append(tile);
    }
    track.style.setProperty("--hit",center*100+"%");
    row.append(track);
    return row;
  }

  // Integrate a short acceleration and a long coast to a stop, with no reversal.
  function rollDistance(t){
    const ramp=.12,coast=(1-ramp)/3.3;
    const distance=t<ramp?t*t/(2*ramp):ramp/2+coast*(1-((1-t)/(1-ramp))**3.3);
    return distance/(ramp/2+coast);
  }

  async function spin(stage,rewards,winners,view){
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const templates=new Map();
    // Keep 19 moving slots and only enough padding to cover the viewport.
    const compact=winners.length>3;
    const start=Math.min(8,1+Math.ceil(stage.clientWidth/(2*(compact?66:92))));
    const center=start+19;
    const rows=winners.map(w=>reel(rewards,w,templates,compact,start,center));
    const tracks=rows.map(row=>row.firstChild);
    const active=()=>current===view&&!stage.closest("[hidden]");
    // Let the lid animation finish and warm the real prize images before scrolling.
    if(!reduced.matches){
      const ready=Array.from(templates.values(),tile=>tile.querySelector(".upgrade-item-image").decode());
      await Promise.race([Promise.allSettled([...ready,view.charge]),new Promise(done=>setTimeout(done,750))]);
    }
    if(!active())return;
    stage.className="cx-stage rolling";
    stage.classList.toggle("many",rows.length>1);
    stage.classList.toggle("compact",rows.length>3);
    stage.replaceChildren(...rows);
    const fast=GameTools.settings.fast;
    const duration=fast?780:rows.length>1?3550:4100;
    if(rows.length>1){
      // Move one composited layer per reel instead of resizing cards on every frame.
      rows.forEach(row=>row.append(node("div","cx-dim")));
      const frames=Array.from({length:91},(_,i)=>{
        const pos=start+(center-start)*rollDistance(i/90);
        return {transform:"translate3d("+(-100*(pos+.5))+"%,0,0)"};
      });
      const animations=tracks.map((track,i)=>track.animate(frames,{
        duration,delay:i*(fast?30:105),fill:"both"
      }));
      if(!reduced.matches)GameTools.follow(animations[0],t=>(center-start)*rollDistance(t),active);
      const finish=()=>animations.forEach(a=>a.finish());
      document.addEventListener("visibilitychange",finish,{once:true});
      if(reduced.matches||document.hidden)finish();
      try{
        await Promise.all(animations.map(async (motion,i)=>{
          await motion.finished;
          rows[i].classList.add("landed");
        }));
      }finally{
        document.removeEventListener("visibilitychange",finish);
      }
    }else{
      const track=tracks[0],began=performance.now();
      let previous=start;
      await new Promise(done=>{
        function frame(now){
          if(!active())return done();
          const t=reduced.matches||document.hidden?1:Math.min(1,Math.max(0,(now-began)/duration));
          const pos=start+(center-start)*rollDistance(t);
          track.style.transform="translate3d("+(-100*(pos+.5))+"%,0,0)";
          const left=Math.floor(pos);
          if(previous!==left){
            if(t<1)GameTools.cue("tick");
            for(const j of [previous,previous+1])track.children[j].style.removeProperty("transform");
            previous=left;
          }
          for(const j of [left,left+1]){
            const focus=(1+Math.cos(Math.PI*(pos-j)))/2;
            track.children[j].style.transform="scale("+(.83+.16*focus)+")";
          }
          if(t<1)return requestAnimationFrame(frame);
          rows[0].classList.add("landed");
          done();
        }
        frame(began);
      });
    }
    if(!active()||reduced.matches||document.hidden)return;
    await Promise.allSettled(rows.map(row=>row.querySelector(".cx-prize").getAnimations().find(a=>a.animationName==="cx-reveal")?.finished));
  }

  function charge(stage,view){
    const top=document.querySelector(".topbar")?.getBoundingClientRect().bottom||0;
    if(stage.getBoundingClientRect().top<top){
      stage.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    }
    stage.classList.add("charging");
    view.charge=stage.querySelector(".case-art")?.getAnimations().find(a=>a.animationName==="cx-charge")?.finished.catch(()=>{});
  }

  window.renderShadropCase=id=>{
    const config=window.SHADROP_CASES[id];
    if(!config)return;
    const root=document.querySelector("#casePageContainer .shadrop-case-page");
    root.dataset.box=id;
    const guide=root.querySelector(".cx-rules");
    guide.hidden=true;
    const find=s=>root.querySelector(s);
    const stage=find(".cx-stage"),controls=find(".cx-count"),open=find(".cx-open");
    const result=find(".cx-results"),status=find(".cx-status"),wallet=window.ShadropBalance;
    const rewards=config.rewards.map(r=>({...r,
      ...(r.stars?{name:"На баланс",image:window.ShadropCurrency.icon()}:{}),
      tier:window.ShadropGifts.getRarityInfo(r.value,r.stars?"balance":r.collection?"nft":"regular")}));
    let count=1;
    const view={refresh,config};
    let bar=find(".cx-bar");
    if(!bar){
      bar=node("div","cx-bar");
      controls.before(bar);
      bar.append(controls);
    }
    GameTools.mount(bar,config);
    clearInterval(current?.timer);
    current=view;
    let panel=find(".cx-free");
    if(!panel){panel=node("div","cx-free");bar.before(panel)}
    panel.hidden=false;
    panel.replaceChildren();
    open.hidden=false;
    controls.hidden=find(".cx-total").hidden=!!config.free;
    root.style.setProperty("--accent",config.color);
    find("h1").textContent=config.name;
    find(".cx-back").onclick=()=>window.closeShadropCase();
    find(".cx-grid").replaceChildren(...rewards.slice().reverse().map(r=>card(r,config)));
    function reset(){
      result.close();
      status.textContent="";
      delete stage.dataset.offer;
      stage.className="cx-stage";
      stage.replaceChildren(config.cover ? window.shadropCaseArt(config) : art(config.image));
    }
    function refresh(){
      if(config.free){view.freeButton(open);return}
      const total=find(".cx-total");
      if (config.price == null) {
        total.textContent="Нет актуального курса";
      } else {
        total.replaceChildren(money(config.price*count));
      }
      open.disabled=opening||config.price==null;
      open.textContent=opening?"Открываем…":config.price==null?"Ждём курс":"Открыть кейс";
      for(const b of controls.children){
        b.disabled=opening;
        b.setAttribute("aria-pressed",String(+b.textContent===count));
      }
    }
    controls.replaceChildren();
    if(config.free)freePanel({...config,rewards},root,view,wallet,refresh);
    else for(let i=1;i<=5;i++){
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
        const icon=art(item.stars?window.ShadropCurrency.icon():item.image);
        if(item.stars)icon.dataset.unit=window.ShadropCurrency.code;
        b.append(icon,node("b","",item.name),money(item.stars?item.value:item.price),node("span","","›"));
        b.onclick=()=>window.ShadropInventory.giftDialog(document.body,item,gift=>{
          result.close();
          window.openGiftUpgrade(gift);
        },"case");
        list.append(b);
      }
      if(!items.length)result.close();
      result.querySelector("h2").textContent=items.some(i=>i.stars)?"Выигрыши · "+items.length:items.length===1?"Ваш подарок":"Ваши подарки · "+items.length;
    }
    function syncItems(){
      if(view.prizes)showResults(view.prizes.map(p=>p.stars
        ? rewards.find(r=>r.code===p.code)
        : window.ShadropProfileData.state.items.find(g=>g.gift_id===p.gift_id)).filter(Boolean));
    }
    view.sync=syncItems;
    open.onclick=async()=>{
      if(opening||!wallet.getUser()||config.price==null)return;
      GameTools.enable();
      if(view.retry?.())return;
      const key="case:"+wallet.getUser().id+":"+id+":"+count;
      const retry=sessionStorage.getItem(key);
      const cost=Math.round(config.price*3)*count;
      if(!retry&&Math.round(wallet.getBalance()*3)<cost){
        shortage(wallet.getBalance(),config.price*count);
        return;
      }
      const request=retry||crypto.randomUUID();
      sessionStorage.setItem(key,request);
      opening=true;view.busy=true;
      let drawn;
      view.prizes=null;
      if(id!=="friendsbox")reset();
      refresh();
      if(id!=="friendsbox")charge(stage,view);
      try{
        const seed=id==="friendsbox"?{request}:await GameTools.begin(config,request);
        if(current!==view||root.closest("[hidden]")){stage.classList.remove("charging");return}
        GameTools.cue("start");
        const data=config.free?await wallet.openFreeCase({slug:id,...seed}):await wallet.openCases({slug:id,quantity:count,cost,...seed});
        if(config.free){
          if(current===view&&!data.prizes)view.accept(data);
          if(!data.prizes){sessionStorage.removeItem(key);if(current===view)stage.classList.remove("charging");return}
        }
        if(!data.prizes?.length)throw Error("state");
        drawn=data;
        sessionStorage.removeItem(key);
        if(current!==view||root.closest("[hidden]"))return;
        const winners=data.prizes.map(p=>rewards.find(r=>r.code===p.code));
        if(id!=="friendsbox"){
          await spin(stage,rewards,winners,view);
          if(current===view)GameTools.finish({...config,rewards},seed,data);
          if(current!==view||root.closest("[hidden]"))return;
        }
        // The stake is already paid. Only the server can release this saved roll.
        try{
          await wallet.revealCase({request,slug:id});
        }catch(error){
          if(error.status===401)throw error;
          await wallet.revealCase({request,slug:id});
        }
        if(current!==view||root.closest("[hidden]"))return;
        if(config.free)view.accept(data);
        reset();
        if(winners.length===1&&winners[0].stars){
          window.ShadropInventory.giftDialog(document.body,winners[0],null,"case");
          return;
        }
        view.prizes=data.prizes;
        syncItems();
        if(current===view&&!root.closest("[hidden]")&&!document.querySelector("dialog[open]")&&find(".cx-result")){
          if(count===1)find(".cx-result").click();
          else result.showModal();
        }
      }catch(error){
        if(current===view&&stage.classList.contains("rolling"))reset();
        if(current===view)stage.classList.remove("charging");
        if(drawn){
          if(current===view){
            status.textContent="Выигрыш сохранён. Зачислим его автоматически.";
            if(config.free)view.accept(drawn);
          }
        }else if(config.rub && error.message==="catalog"){
          sessionStorage.removeItem(key);
          document.dispatchEvent(new Event("rates:refresh"));
          if(current===view)status.textContent="Курс изменился. Проверьте стоимость перед открытием.";
        } else if(error.message==="catalog"){
          sessionStorage.removeItem(key);
          if(current===view)status.textContent="Данные раунда изменились. Повторите открытие.";
        } else if(current===view && error.message==="funds")shortage(wallet.getBalance(),config.price*count);
        else if(current===view)status.textContent="Не удалось получить результат. Повторите запрос.";
      }finally{
        opening=false;view.busy=false;
        current.refresh();
      }
    };
    controls.scrollLeft=0;
    reset();refresh();
  };
  document.addEventListener("cases:quoted",()=>{
    if(!current?.config.rub)return;
    document.querySelector("dialog.cx-details[open]")?.close();
    if(!current.busy)current.refresh();
  });
  document.addEventListener("wallet:ready",()=>{current?.refresh();current?.sync();if(!current?.busy)current?.load?.()});
})();