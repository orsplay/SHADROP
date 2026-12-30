(() => {
  const tones=["#95a2b9","#43dfaa","#439aff","#ab77ff","#ff6199","#ffbd3d"];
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
  function card(reward,odds=false){
    const el=window.ShadropGiftsUI.createGiftCard({
      ...reward,price:reward.value,type:reward.collection?"nft":"regular",rarity_color:reward.tone
    });
    el.classList.add("cx-card");
    if(odds){
      const chance=node("span","cx-odds",(reward.weight/1000).toLocaleString("ru-RU",{maximumFractionDigits:3})+"%");
      el.append(chance);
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
    const rewards=config.rewards.map(r=>({...r,tone:tones[[100,500,1300,8000,40000].filter(min=>r.value>=min).length]}));
    let count=1;
    const view={refresh};
    current=view;
    root.style.setProperty("--accent",config.color);
    find("h1").textContent=config.name;
    find(".cx-back").onclick=()=>window.closeShadropCase();
    find(".cx-grid").replaceChildren(...rewards.slice().reverse().map(r=>card(r,true)));
    function reset(){
      result.close();
      status.textContent="";
      stage.className="cx-stage";
      stage.replaceChildren(config.cover ? window.shadropCaseArt(config) : art(config.image));
    }
    function refresh(){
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
    for(let i=1;i<=10;i++){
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
      const key="case:"+wallet.getUser().id+":"+id+":"+count;
      const retry=sessionStorage.getItem(key);
      if(!retry&&wallet.getBalance()<config.price*count){
        shortage(wallet.getBalance(),config.price*count);
        return;
      }
      const request=retry||crypto.randomUUID();
      sessionStorage.setItem(key,request);
      opening=true;
      view.ids=null;
      reset();refresh();
      stage.classList.add("charging");
      try{
        const data=await wallet.openCases({slug:id,quantity:count,cost:config.price*count*3,request});
        if(!data.prizes)throw Error("state");
        sessionStorage.removeItem(key);
        if(current!==view||root.closest("[hidden]"))return;
        const winners=data.prizes.map(p=>rewards.find(r=>r.code===p.code));
        stage.className="cx-stage rolling";
        stage.classList.toggle("many",count>1);
        stage.replaceChildren(...winners.map(r=>reel(rewards,r)));
        await Promise.allSettled(stage.getAnimations({subtree:true}).map(a=>a.finished));
        if(current!==view)return;
        stage.classList.add("landed");
        view.ids=data.prizes.map(p=>p.gift_id);
        syncItems();
        if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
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
        opening=false;
        current.refresh();
      }
    };
    controls.scrollLeft=0;
    reset();refresh();
  };
  document.addEventListener("wallet:ready",()=>{current?.refresh();current?.sync()});
})();