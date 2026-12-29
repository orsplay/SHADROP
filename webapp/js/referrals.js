window.renderReferrals=function(content){
  const wallet=window.ShadropBalance;
  const root=content.querySelector(".ref-page");
  const find=s=>root.querySelector(s);
  const user=wallet.getUser();
  root.querySelectorAll("[data-ref-rate]").forEach(el=>el.textContent=(wallet.getRules?.().economy?.ref??10).toLocaleString("ru-RU")+"%");
  const claim=find("[data-claim]"),more=find("[data-more]");
  const list=find(".ref-list ul"),empty=find("[data-empty]");
  const currency=window.ShadropCurrency;
  const date=new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"short",year:"numeric"});
  const active=()=>root.isConnected&&!root.closest("[hidden]")&&user?.id===wallet.getUser()?.id;
  const notify=msg=>root.closest(".player-profile").notify(msg);
  if(!user?.invite_code){
    find("input").placeholder="Войди через Telegram";
    empty.textContent="Войди, чтобы увидеть друзей";
    claim.textContent="Войти";
    claim.onclick=()=>document.querySelector(".sd-enter")?.click();
    claim.disabled=false;
    return;
  }
  find("input").value=wallet.inviteLink();
  find("input").onclick=e=>e.target.select();
  root.querySelectorAll("[data-pf]").forEach(b=>b.disabled=false);
  let total=0,loading=false,available=false;
  function paint(data,append,auto){
    if(!Array.isArray(data.members))throw Error();
    total=data.total;
    available=data.ready>0;
    find("[data-ready]").replaceChildren(currency.money(data.ready/3000));
    find("[data-total]").textContent=find("[data-count]").textContent=total;
    find("[data-earned]").replaceChildren(currency.money(data.earned/3000));
    if(auto&&list.childElementCount>data.members.length)return;
    if(!append)list.replaceChildren();
    for(const friend of data.members){
      const row=document.createElement("li"),name=document.createElement("b"),initial=document.createElement("i"),time=document.createElement("time");
      initial.setAttribute("aria-hidden","true");
      initial.textContent=Array.from(friend.name)[0]?.toUpperCase()||"•";
      name.textContent=friend.name;
      time.dateTime=friend.joined;
      time.textContent=date.format(new Date(friend.joined));
      row.append(initial,name,time);
      list.append(row);
    }
    empty.hidden=!!total;
    empty.textContent="Здесь появятся приглашённые друзья";
    more.hidden=list.childElementCount>=total;
  }
  async function load(action){
    if(loading||!active()||(action==="claim"&&!available))return;
    const collect=action==="claim",append=action==="more",auto=action==="auto";
    loading=more.disabled=true;
    if(collect)claim.disabled=true;
    let notice="";
    try{
      if(collect){
        const result=await wallet.request({action:"friends"});
        if(!active())return;
        if(!Number.isFinite(result.claimed))throw Error();
        available=false;
        find("[data-ready]").replaceChildren(currency.money(0));
        notice=!result.claimed?"Пока нечего забирать":result.paid
          ?"Зачислено "+currency.label(result.paid/3)+(result.carry?". Остаток сохранён.":"")
          :"Дробный остаток сохранён до следующей выплаты";
        await wallet.sync();
      }
      const data=await wallet.request({action:"referrals",offset:append?list.childElementCount:0});
      if(!active())return;
      if(append&&total!==data.total){
        const first=await wallet.request({action:"referrals"});
        if(!active())return;
        paint(first,false);
        notice="Список друзей обновился";
      }else paint(data,append,auto&&total===data.total);
      if(notice)notify(notice);
    }catch{
      if(!active()||auto)return;
      if(!list.childElementCount)empty.textContent="Не удалось загрузить список";
      notify(collect?"Проверь историю и обнови баланс":"Не удалось загрузить данные. Повторим автоматически.");
    }finally{
      loading=more.disabled=false;
      claim.disabled=!available;
    }
  }
  claim.onclick=()=>load("claim");
  more.onclick=()=>load("more");
  load();
  const timer=setInterval(()=>{
    if(!active())clearInterval(timer);
    else if(!document.hidden)load("auto");
  },30000);
};
