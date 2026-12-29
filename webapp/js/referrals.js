window.renderReferrals=function(content){
  const wallet=window.ShadropBalance;
  const root=content.querySelector(".ref-page");
  const find=s=>root.querySelector(s);
  const user=wallet.getUser();
  const claim=find("[data-claim]"),refresh=find("[data-refresh]"),message=find("[data-message]");
  const format=n=>(n/3000).toLocaleString("ru-RU",{maximumFractionDigits:3});
  const active=()=>root.isConnected&&user?.id===wallet.getUser()?.id;
  if(!user?.invite_code){
    find("input").placeholder="Войди через Telegram";
    refresh.textContent="Войти";
    refresh.onclick=()=>document.querySelector(".sd-enter")?.click();
    return;
  }
  find("input").value=wallet.inviteLink();
  find("input").onclick=e=>e.target.select();
  root.querySelectorAll("[data-pf]").forEach(b=>b.disabled=false);
  function paint(data){
    find("[data-ready]").textContent=format(data.ready);
    find("[data-total]").textContent=data.total;
    find("[data-earned]").textContent=format(data.earned);
    claim.disabled=!data.ready;
  }
  async function load(collect=false){
    if(refresh.disabled||!active())return;
    refresh.disabled=claim.disabled=true;
    message.textContent="";
    try{
      if(collect){
        const result=await wallet.request({action:"friends"});
        if(!active())return;
        if(!Number.isFinite(result.claimed))throw Error();
        message.textContent=result.claimed?(result.carry?"Остаток учтён для следующей выплаты":"Переведено на баланс"):"Доступных наград нет";
        await wallet.sync();
      }
      const data=await wallet.request({action:"referrals"});
      if(active())paint(data);
    }catch{
      if(active())message.textContent=collect?"Проверь историю и обнови данные.":"Не удалось загрузить данные. Нажми «Обновить».";
    }finally{refresh.disabled=false;}
  }
  claim.onclick=()=>load(true);
  refresh.onclick=()=>load();
  load();
};
