(() => {
  const wallet=window.ShadropBalance;
  let timer, pending=false, root;
  const find=s=>root.querySelector(s);
  function paint(){
    if(!root || root.hidden)return;
    const user=wallet.getUser();
    const {level,rank,stars,left,progress,available,next,seconds}=ShadropLevels.bonusInfo(find(".lv-badge"));
    find(".bn-value span").textContent=stars;
    find(".bn-rank").textContent=rank+" · "+level+" ур.";
    find("progress").value=progress;
    find(".bn-next").textContent=!user?"Войди, чтобы увидеть свой прогресс":next?
      "За уровень "+(level+1)+" — "+next+" ⭐ · Осталось "+Math.ceil(left).toLocaleString("ru-RU")+" опыта":"Максимальный уровень";
    const day=find(".bn-day button"), claim=find(".bn-claim"),promo=find("form button");
    const paused=wallet.getRules().daily===false;
    day.disabled=pending||!!user&&(paused||seconds>0);
    day.textContent=!user?"Войти":paused?"Недоступно":seconds?[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":"):"Получить";
    claim.hidden=!user||!available;
    claim.disabled=pending;
    claim.textContent="Забрать "+available+" ⭐";
    promo.disabled=pending;
    promo.textContent=user?"Активировать":"Войти";
    find("input").required=!!user;
  }
  async function redeem(action){
    if(pending)return;
    if(!wallet.getUser())return document.querySelector(".sd-enter")?.click();
    const status=find("[role=status]"),input=find("input");
    const code=action==="promo"?input.value.trim().toUpperCase():"";
    if(action==="promo"&&!/^[A-Z0-9_-]{4,32}$/.test(code)){
      status.textContent="Введи промокод из 4–32 символов латиницей, цифрами, с дефисом или подчёркиванием.";
      return;
    }
    pending=true;
    paint();
    status.textContent="Обрабатываю…";
    try{
      const data=action==="daily"?await wallet.claim():await wallet.bonus(action,code);
      if(action==="daily")status.textContent=data.nextAt>data.now?"Бонус за сегодня получен.":"Проверь историю кошелька.";
      else if(data.bonusStars){
        status.textContent="Начислено "+data.bonusStars+" ⭐";
        if(action==="promo")input.value="";
      }else status.textContent=({invalid:"Промокод недействителен или закончился.",used:"Ты уже использовал этот промокод.",slow:"Подожди несколько секунд.",claimed:"Все доступные награды уже получены."})[data.bonusError]||"Награда пока недоступна.";
    }catch{status.textContent="Не удалось проверить начисление. Проверь историю кошелька."}
    finally{pending=false;paint();}
  }
  window.showBonuses=page=>{
    root=page;
    if(!page.firstElementChild){
      page.className="bn-page";
      page.innerHTML=`<h1>Бонусы</h1>
        <div class="bn-grid">
          <section class="bn-day">
            <img class="bn-art" src="catalog_export/Gift_5170250947678437525/base.webp" alt="">
            <h2>Ежедневный бонус</h2>
            <div class="bn-value"><span></span><img src="assets/icons/telegram-star.png" alt="звёзд"></div>
            <p>Раз в 24 часа · по рангу</p>
            <button type="button"></button>
          </section>
          <section>
            <div class="bn-head"><span class="lv-badge"></span><div><h2>Награды за уровни</h2><p class="bn-rank"></p></div></div>
            <progress max="1" aria-label="Прогресс уровня"></progress>
            <p class="bn-next"></p>
            <div class="bn-links"><button class="bn-claim" type="button"></button><button type="button" class="bn-details">Все уровни →</button></div>
          </section>
          <section class="bn-promo">
            <div><h2>Промокод</h2><p>Каждый код действует один раз на аккаунт</p></div>
            <form><input placeholder="Введи промокод" aria-label="Промокод" maxlength="32" autocomplete="off" spellcheck="false"><button></button></form>
          </section>
        </div><p role="status"></p>`;
      find(".bn-day button").onclick=()=>redeem("daily");
      find(".bn-claim").onclick=()=>redeem("claim_levels");
      find(".bn-details").onclick=()=>wallet.getUser()?setActive(document.querySelector('.nav-item[data-page="profile"]'),"levels"):document.querySelector(".sd-enter")?.click();
      find("form").onsubmit=e=>{e.preventDefault();redeem("promo");};
      document.addEventListener("wallet:ready",paint);
      document.addEventListener("levels:sync",paint);
    }
    if(!pending)find("[role=status]").textContent="";
    clearInterval(timer);
    paint();
    timer=setInterval(()=>{
      if(page.hidden)clearInterval(timer);
      else if(find(".bn-day button").disabled&&!pending)paint();
    },1000);
  };
})();
