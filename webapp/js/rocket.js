// Logical height 600. Flight time follows the round clock (× = exp(t / 9)).
function rocketFrame(c, ship, paw, time, burst = -1, reduced = false, desktop = false, playHeight = c.canvas.height) {
  const {sin,cos,PI,exp}=Math, tau=2*PI;
  const rand=i=>Math.abs(sin(i*173.216)*3421.3)%1;
  const disc=(x,y,r,color)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  };
  function light(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    disc(x,y,r,g);
  }
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>clamp(x)**2*(3-2*clamp(x));
  // Paint through the mobile header while keeping the ship in the 600-unit play area.
  const unit=playHeight/600, top=(c.canvas.height-playHeight)/unit;
  const w=c.canvas.width/unit;
  const resting=time<0, t=reduced?0:Math.max(time,0);
  const boost=reduced&&!resting?1:ease(t/1.05), speed=boost*(.18+.82*ease(t/20));
  const phase=t*2.7+.072*t*t;
  const surge=sin(phase)*.72+.28*sin(phase*1.77);
  c.save();
  c.setTransform(unit,0,0,unit,0,c.canvas.height-playHeight);
  c.clearRect(0,-top,w,600+top);
  if(!resting&&!reduced&&burst<0){
    // The scene follows the same elapsed time as the ship, including late joins.
    const warp=ease((t-14)/9), night=ease(t/8);
    c.save();
    c.globalAlpha=night*.86;
    const space=c.createLinearGradient(0,-top,0,600);
    space.addColorStop(0,"#080f2b");space.addColorStop(.63,"#180e39");space.addColorStop(1,"#15133a00");
    c.fillStyle=space;c.fillRect(0,-top,w,600+top);
    light(w*(.82-.55*sin(t*.17)),150,400,"#682deb86");
    c.globalAlpha=warp;light(w*.77,155,400,"#1568eb86");c.globalAlpha=night*.86;
    light(w*.81,430,330,"#bf208c5c");
    c.restore();

    function planet(u,y,r,tilt,ice){
      if(u<=0||u>=1)return;
      c.save();
      const x=w+r*2.1-u*(w+r*4.2);
      c.translate(x,y+u*100);
      c.rotate(tilt);
      c.globalAlpha=.95*ease(u*7)*ease((1-u)*7);
      const rim=ice?"#63eaff":"#ffc899";
      light(0,0,r*1.52,ice?"#268cffb0":"#e34c94b0");
      function rings(front){
        for(const [size,width,color] of [[1.48,.055,"#fbf8ffa8"],[1.68,.22,"#cc98fc88"],[1.85,.04,rim]]){
          c.strokeStyle=color;c.lineWidth=r*width;c.beginPath();
          c.ellipse(0,0,r*size,r*size*.225,0,front?0:PI,front?PI:tau);c.stroke();
        }
      }
      rings(false);
      const surface=c.createLinearGradient(0,-r,0,r);
      const colors=ice?["#c1ffff","#35b5ff","#4977eb","#3634a7","#301853"]:["#fff3ad","#ff9667","#f7538d","#913697","#53268b"];
      colors.forEach((v,i)=>surface.addColorStop(i/4,v));
      disc(0,0,r,surface);
      c.save();c.clip();
      for(let i=0;i<18;i++){
        c.strokeStyle=i%2?"#fff1c132":"#49135733";c.lineWidth=(.018+rand(i)*.07)*r;
        c.beginPath();c.ellipse(0,(i/9-1.42)*r,1.3*r,.39*r,0,0,PI);c.stroke();
      }
      const shade=c.createRadialGradient(-r*.64,-r*.76,r*.08,-r*.55,-r*.62,r*1.64);
      shade.addColorStop(0,"#ffffff55");shade.addColorStop(.36,"#110b3200");
      shade.addColorStop(.78,"#100c3ce0");shade.addColorStop(1,"#0b0832fa");
      disc(0,0,r,shade);
      c.strokeStyle=rim;c.lineWidth=r*.045;c.beginPath();c.arc(0,0,r,2.7,5.25);c.stroke();
      c.restore();rings(true);c.restore();
    }
    planet((t-.45)/9,desktop?74:55,Math.min(w*.103,88),-.3,false);
    planet((t-7)/9,365,110,.21,true);
    planet((t-14)/7,52,80,-.43,true);
    for(let i=0;i<7;i++){
      const u=(t-4-i*1.4)/(1.65+rand(i));
      if(u<0||u>1)continue;
      c.save();
      c.translate(w*(1.15-u*1.3),rand(i+24)*310+u*250);
      c.rotate(-Math.atan2(250,w*1.3));c.globalAlpha=.85*sin(u*PI);
      const trail=c.createLinearGradient(0,0,150,0);
      trail.addColorStop(0,"#ffef9d");trail.addColorStop(.2,"#ff707c");trail.addColorStop(1,"#ff468000");
      c.fillStyle=trail;c.beginPath();c.moveTo(0,-6);c.lineTo(156,0);c.lineTo(0,6);c.fill();
      light(0,0,28,"#ff8159");disc(0,0,5,"#fff9c1");c.restore();
    }
    if(warp>0){
      const vx=w*.82,vy=210;
      c.globalAlpha=warp;light(vx,vy,240,"#62eaff59");
      for(let i=0;i<74;i++){
        const a=i*2.4,u=(rand(i)+t*(.68+rand(i+41)*.46))%1;
        const dx=cos(a)*w,dy=sin(a)*600,d=.08+u*u;
        c.globalAlpha=warp*sin(PI*u)*.64;
        c.lineWidth=.6+u*3;c.strokeStyle=i%3?"#64deff":"#e593ff";
        c.beginPath();c.moveTo(vx+dx*d,vy+dy*d);
        c.lineTo(vx+dx*(d+.28*u),vy+dy*(d+.28*u));c.stroke();
      }
      c.globalAlpha=1;
    }
    // Depth layers accelerate continuously as the multiplier grows.
    for(let i=1;i<=88;i++){
      const depth=.3+rand(i)*.7;
      const offset=(rand(i+171)+depth*(t*.35+t*t*.037))%1;
      const x=w-(w+220)*offset+110;
      const y=rand(i+91)*(750+top)-95-top+(offset-.5)*140;
      const size=depth*depth*(12+speed*203);
      const clearText=1-.92*(1-ease((Math.abs(x+size/2-w*.23)-w*.16)/(w*.1)))*(1-ease((Math.abs(y-230)-90)/80));
      c.globalAlpha=clamp(t*5)*depth*(.18+.54*speed)*clearText;
      c.lineWidth=1+depth*2;c.strokeStyle=["#ff87ff","#97caff","#fff","#78faff"][i%4];
      c.beginPath();c.moveTo(x,y);c.lineTo(x+size,y-size*.17);c.stroke();
    }
    c.globalAlpha=1;
  }
  const start=desktop?w*.21:Math.max(210,w*.28);
  const parked=desktop?Math.min(.94,w/1160):Math.min(1.05,w/720);
  const scale=(parked+(Math.min(1.46,w/764)-parked)*boost)*(1+.026*speed*sin(phase*.56));
  const x=start+(w*.71-start)*boost-13*sin(PI*clamp(t/.3))
    +speed*(w*.014*sin(phase*.56)+2*sin(47*t));
  const y=254+((desktop?212:118)-42*ease(t/.58))*(1-boost)
    -speed*(32*surge+2*sin(41*t));
  c.translate(x,y);
  if(burst<.09){
    c.save();
    const pitch=-.34*sin(PI*clamp(t/1.1))-.06*boost-speed*(.19*cos(phase)+.055*sin(phase*1.77));
    c.rotate(pitch);
    c.scale(scale,scale);
    c.drawImage(ship,-204,-136,408,272);
    if(t>.18&&paw.naturalWidth){
      // Hide the resting gloves inside the cockpit and pivot both sleeves independently.
      c.save();
      c.translate(-204,-136);c.scale(408/1536,272/1024);
      const up=ease((t-.18)/.36);
      c.globalAlpha=ease((t-.18)/.08);
      const coat=c.createLinearGradient(650,430,1000,530);
      coat.addColorStop(0,"#43262a");coat.addColorStop(.42,"#201323");
      coat.addColorStop(.74,"#170e20");coat.addColorStop(1,"#135785");
      c.fillStyle=coat;
      c.fill(new Path2D("M618 460 Q661 451 708 463 L796 447 909 415 Q1025 397 1040 476 L1020 514 Q834 589 633 560 Z"));
      c.strokeStyle="#f59440";c.lineWidth=8;
      c.beginPath();c.moveTo(800,446);c.lineTo(785,560);c.stroke();
      for(const side of [-1,1]){
        c.save();
        const wave=sin(phase*1.94+side*.72);
        c.translate(side<0?677:895,side<0?486:461);
        const angle=side*(.84+.32*wave+.055*sin(phase*4));
        c.rotate((side<0?-1.65:1.55)*(1-up)+angle*up);
        c.scale(-side,1);
        c.drawImage(paw,-92,-357,184,430);
        c.restore();
      }
      c.restore();
    }
    if(!resting){
      c.translate(-153,53);c.rotate(-.19);
      const pulse=sin(phase*15)*.055+sin(phase*23)*.04;
      const length=(reduced?100:clamp(t*7)*(165+185*speed+105*sin(PI*clamp(t/1.1))))*(1+pulse+.11*sin(phase*3));
      c.scale(1,.8+speed*.65);

      light(-35,0,76,'#25bdff85');
      for(let i=1;i<=21;i++){
        const u=(t*(2+i%3)/3+rand(i))%1;
        c.globalAlpha=sin(u*PI)*.83;
        c.fillStyle=i%2?'#66faff':'#ae75ff';
        c.fillRect(-u*300,(rand(30+i)-.5)*(32+u*77),-6-rand(i)*19,2);
      }
      c.globalAlpha=1;
      function jet(l,w,col,tip){
        const g=c.createLinearGradient(0,0,-l,0);
        g.addColorStop(0,col);g.addColorStop(.6,tip);g.addColorStop(1,tip.slice(0,7)+'00');
        c.fillStyle=g;c.beginPath();
        c.moveTo(0,-w);
        c.bezierCurveTo(-.25*l,-w*1.3,-.56*l,-w*.45,-l,w*pulse*2);
        c.bezierCurveTo(-.52*l,w*.3,-.23*l,w*1.4,0,w);
        c.quadraticCurveTo(13,0,0,-w);c.fill();
      }
      jet(length*1.24,21,'#148cff','#ae3aff');
      jet(length,18,'#8effff','#00ceff');
      jet(length*.68,12,'#ffffff','#afffff');
    }
    c.restore();
  }
  if(burst>=0 && burst<1.6){
    const t=burst, hot=Math.max(0,1-t/.54);
    const R=1-exp(-t*14);
    c.save();
    c.globalAlpha=hot;
    c.lineWidth=1+6*hot;c.strokeStyle='#ffae57';
    c.beginPath();c.ellipse(0,0,300*R,172*R,-.2,0,tau);c.stroke();
    light(0,0,R*242,'#ff451aed');
    c.restore();
    for(let i=1;i<=27;i++){
      const a=i*2.4, u=t/(.76+rand(i)*.78);
      if(u>=1)continue;
      const d=(1-exp(-u*5))*(56+rand(i+8)*101);
      const x=cos(a)*d*1.14,y=sin(a)*d*.78-u*81;
      const r=(28+rand(90+i)*40)*R*(1-u*u);
      c.globalAlpha=(1-u*u)*R;
      disc(x,y,r,'#392552');
      disc(x-r*.1,y-r*.13,r*.87,'#604077');
      c.globalAlpha*=Math.max(0,1-u*2.1);
      disc(x,y,r,'#ef3626');
      disc(x*.93,y*.93,r*.9,'#ff8b16');
      disc(x*.85,y*.85,r*.77,'#ffe958');
    }
    c.globalAlpha=hot;
    light(0,0,R*176,'#ffdb28ff');
    disc(0,0,120*R*hot,'#fff6ac');
    for(let i=1;i<=104;i++){
      const a=i*2.4, u=t/(.42+rand(i)*1.12);
      if(u>=1)continue;
      const d=(1-exp(-3*u))*(130+rand(i+11)*242);
      c.save();
      c.globalAlpha=1-u*u;
      c.translate(cos(a)*d,sin(a)*d*.61+u*u*91);
      c.rotate(a);
      if(i%5){
        c.fillStyle=['#fff2a1','#ff992c','#ff5765','#3dfcff'][i%4];
        c.fillRect(0,0,-(1-u)*(7+rand(i+5)*41),1+rand(i)*3);
      }else{
        c.rotate(u*(i%3?11:-14));c.scale(1-u*.7,1-u*.7);
        c.fillStyle='#45216b';
        c.beginPath();c.moveTo(-14,0);c.lineTo(9,-7);c.lineTo(6,5);c.lineTo(-8,8);c.fill();
        c.strokeStyle=['#ff49c9','#ffca00','#4be9ff'][i%3];c.lineWidth=3;
        c.beginPath();c.moveTo(-14,0);c.lineTo(9,-7);c.stroke();
      }
      c.restore();
    }
  }
  c.restore();
}

window.initRocket = function(root) {
  const $=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)];
  const wallet=window.ShadropBalance,currency=window.ShadropCurrency;
  const canvas=$("canvas"),ctx=canvas.getContext("2d"),ship=new Image(),paw=new Image();
  ship.src="assets/icons/games/redo-rocket.png";
  paw.src="assets/icons/games/rocket-plush.png";
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const field=$(".rk-space"),history=$(".rk-history"),action=$(".rk-action");
  const editor=$("template[data-editor]").content.firstElementChild,edit=sel=>editor.querySelector(sel);
  const desktop=matchMedia("(min-width:860px) and (pointer:fine)");
  const dock=$(".rk-dock"),bar=$(".rk-time");
  GameTools.mount($(".rk-sound"),null,["sound"]);
  const amount=edit(".wc-field input"),auto=edit("[data-auto]"),target=edit(".rk-x input");
  const submit=edit(".rk-confirm"),status=$("[role=status]"),quick=[];
  const num=el=>Number(el.value.trim().replace(",","."));
  const text=n=>String(n).replace(".",",");
  const multi=n=>"×"+(n/100).toFixed(2).replace(".",",");
  const stars=()=>currency.code==="XTR";
  const money=units=>currency.money(units/3,"",stars()?"case":undefined);
  const amountLabel=()=>stars()?currency.precisePrice(thirds/3,"case"):currency.value(thirds/3);
  const spendable=units=>stars()?units-units%3:units;
  function syncAmount(){
    thirds=spendable(thirds);
    amount.value=thirds?amountLabel().replace(/\s/g,""):"";
  }
  const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  const hash=async seed=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(seed))));
  const funds=()=>state?.funds??Math.round(wallet.getBalance()*3);
  const fromInput=n=>Math.floor(currency.raw(n)*3+1e-6);
  let state,received=0,active=false,busy=false,offline=false,serial=0,timer,frame,idle=false;
  let gifts=[],useGift=false,selected=null,thirds=0,phase="",lastHistory,warning="",needItems=true;
  const commits=new Map();
  const clock=()=>state.now+performance.now()-received;
  const currentX=()=>Math.min(10000,Math.floor(100*Math.exp((clock()-state.start)/9000)));
  const gift=()=>gifts.find(g=>g.id===selected);
  const stake=()=>useGift?(gift()?.price||0)*3:thirds;
  function setAmount(n){
    thirds=Number.isFinite(n)?Math.max(0,Math.min(3000,n)):0;
    syncAmount();
  }
  let playHeight;
  new ResizeObserver(()=>{
    if(!canvas.clientHeight)return;
    const density=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(canvas.clientWidth*density);
    canvas.height=Math.round(canvas.clientHeight*density);
    playHeight=Math.max(1,canvas.height-Math.round(parseFloat(getComputedStyle(field).paddingTop)*density));
    idle=false;
  }).observe(canvas);
  let dialog;
  function sheet(title){
    dialog?.close();
    dialog=GameTools.sheet(title);
    dialog.classList.add("rk-sheet");
    return dialog;
  }
  function add(parent,tag,content){
    const el=document.createElement(tag);
    if(content!=null)el.append(content);
    parent.append(el);
    return el;
  }
  function guide(){
    const d=sheet("Как играть");
    for(const [name,desc] of [
      ["До старта","За 10 секунд поставь сумму или один подарок. Лимит от 1 до 1 000 звёзд. До взлёта ставку можно отменить и поставить заново."],
      ["В полёте","Нажми «Забрать» до взрыва. Сервер учитывает время обработки запроса. При совпадении с точкой взрыва ставка проигрывает."],
      ["Следующий раунд","Во время полёта можно заранее поставить на следующий. Сумма или подарок резервируются сразу. Ставка сохранится после выхода, до взлёта её можно убрать."],
      ["Автовывод","Работает и с закрытым приложением. Если ракета проходит ×100, сервер забирает выигрыш автоматически."],
      ["Выигрыш","За подарок возвращаем сам подарок и разницу на баланс. Зачисляем третями звезды, остаток переносим на следующую выплату. Теоретический RTP 98%."]
    ]){
      const section=add(d,"section");
      add(section,"b",name);add(section,"p",desc);
    }
    d.showModal();
  }
  function metric(grid,label,value){
    const cell=add(grid,"div");
    add(cell,"small",label);
    const number=add(cell,"strong");
    number.append(value);
    return number;
  }
  async function stats(){
    if(!wallet.getUser()){
      document.querySelector(".sd-enter")?.click();
      return;
    }
    const d=sheet("Моя статистика");
    const note=add(d,"p","Загружаем…");
    d.showModal();
    try{
      const data=await wallet.request({action:"rocket",mode:"stats"});
      if(!d.open)return;
      if(!Number.isFinite(data.games))throw Error();
      note.textContent="Ракета · За всё время";
      const grid=add(d,"div");grid.className="rk-metrics";
      const net=metric(grid,"Общий результат",currency.money(data.net/3,data.net>0?"+":""));
      net.className=data.net<0?"negative":data.net>0?"positive":"";
      metric(grid,"Рекорд вывода",data.best?multi(data.best):"—");
      metric(grid,"Завершено игр",data.games);
      metric(grid,"Выигрышей",data.wins);
      add(d,"p","Учитываем зачисления за вычетом ставок. Возвращённый подарок сохраняет свою стоимость. Отмены не учитываются.");
      const link=add(d,"button","Мои раунды");link.className="rk-more";link.onclick=()=>proof();
    }catch{note.textContent="Не удалось загрузить статистику.";const retry=add(d,"button","Повторить");retry.className="rk-more";retry.onclick=stats}
  }
  function roundDetails(r){
    const d=sheet("Раунд №"+r.id);
    const grid=add(d,"div");grid.className="rk-metrics";
    metric(grid,r.capped?"Предел":"Множитель",multi(r.x)).className="factor";
    const bank=metric(grid,"Банк","—");
    if(r.mine){
      const check=add(d,"button","Проверить мой раунд");check.className="rk-more";check.onclick=()=>proof(r);
    }
    const title=add(d,"h3","Игроки");
    const rows=add(d,"div");rows.className="rk-archive";
    const more=add(d,"button");more.className="rk-more";
    async function load(){
      more.disabled=true;more.textContent="Загружаем…";
      try{
        const data=await publicRound("shadrop_rocket_round",{round_id:r.id,skip_rows:rows.childElementCount});
        if(!d.open)return;
        if(data.error){
          more.remove();
          title.textContent=data.error==="expired"?"Раунд уже вышел из истории":"История временно недоступна";
          return;
        }
        bank.replaceChildren(money(data.bank));
        title.textContent="Игроки · "+data.count;
        for(const p of data.players.slice(0,30))rows.append(playerRow(p,r.x));
        if(!rows.childElementCount)add(d,"p",data.count?"Участники скрыты":"Ставок не было");
        if(data.players.length>30)more.textContent="Показать ещё";
        else more.remove();
      }catch{more.textContent="Повторить загрузку"}
      finally{more.disabled=false}
    }
    more.onclick=load;
    d.showModal();
    load();
  }
  function myRounds(d){
    add(d,"b","Мои раунды");
    const recent=add(d,"div");recent.className="rk-recent";
    const more=add(d,"button");more.className="rk-more";
    let before;
    async function loadPage(){
      more.disabled=true;more.textContent="Загружаем…";
      try{
        const {history}=await wallet.request({action:"rocket",mode:"history",before});
        if(!d.open)return;
        const rows=history.filter(r=>r.mine===true);
        for(const r of rows.slice(0,24)){
          const button=add(recent,"button","№"+r.id);
          add(button,"b",multi(r.x));
          button.onclick=()=>proof(r);
          before=r.id;
        }
        if(!recent.childElementCount)add(d,"p","Здесь появятся завершённые раунды с твоими ставками.");
        if(rows.length<=24)more.remove();
        else more.textContent="Показать ещё";
      }catch{more.textContent="Повторить загрузку"}
      finally{more.disabled=false}
    }
    more.onclick=loadPage;
    loadPage();
  }
  function proof(record){
    if(record&&record.mine!==true)return;
    const d=sheet("Честная игра");
    if(!wallet.getUser())add(d,"p","Войди, чтобы посмотреть свои раунды.");
    const rounds=record?[record]:[state,state?.next].filter(r=>r?.mine&&!r.finish);
    for(const r of rounds){
      const box=add(d,"section");
      const title=add(box,"b",(r===state?.next?"Следующий раунд №":"Раунд №")+(r.id||r.rid));
      add(box,"p","Хеш SHA-256");
      GameTools.copyField(box,"Хеш",r.commitment);
      if(!r.seed)continue;
      add(box,"p","Сид");
      GameTools.copyField(box,"Сид",r.seed);
      const raw=Math.ceil(98*4294967296/(4294967296-parseInt(r.seed.slice(0,8),16)));
      const prior=commits.get(r.id);
      hash(r.seed).then(h=>{
        const ok=h===r.commitment&&(!prior||prior===h)&&Math.max(100,Math.min(10000,raw))===r.x&&r.capped===(raw>10000);
        title.append(" · "+multi(r.x)+" · "+(ok?(prior?"Проверен":"Расчёт совпал, хеш до старта не получен"):"Данные не совпали"));
      }).catch(()=>title.append(" · Проверка недоступна"));
    }
    const details=add(d,"details");
    add(details,"summary","Как проверить раунд");
    add(details,"p","Скопируй хеш до старта. После полёта выбери свой раунд. Сравним хеш сида с сохранённым и пересчитаем результат.");
    add(details,"p","Первые 8 знаков сида читаем как шестнадцатеричное число и делим на 2³². Затем 98 делим на единицу минус полученную долю и округляем вверх. Это сотые доли множителя. Ниже ×1 — мгновенный взрыв, выше ×100 — автовывод.");
    d.showModal();
    if(record){
      const back=add(d,"button","К моим раундам");back.className="rk-more";
      back.onclick=()=>proof();
    }
    else if(wallet.getUser())myRounds(d);
  }
  function inventory(items=gifts){
    const list=edit("[data-gifts]");
    const owned=new Map(ShadropProfileData.state.availableItems.map(g=>[String(g.id),g]));
    // Rocket determines eligibility and stake value. The profile supplies collection metadata.
    gifts=items.map(item=>{
      const profile=owned.get(String(item.id));
      const tier=ShadropGifts.getRarityInfo(item.price);
      return {...item,type:profile?.type,collection:profile?.collection,rarity:tier.key,rarity_color:tier.color};
    });
    list.replaceChildren(...gifts.map(g=>{
      const card=ShadropInventory.card(g,()=>{selected=selected===g.id?null:g.id;warning="";paint()});
      card.dataset.itemId=g.id;
      card.setAttribute("aria-pressed",selected===g.id);
      return card;
    }));
  }
  let lastPlayers="",liveRows=[],lastX=0;
  function playerRow(p,archiveX){
    const row=document.createElement("div");row.className="rk-player";
    if(p.me)row.classList.add("rk-me");
    const avatar=add(row,"span",Array.from(p.name.replace(/^@/,""))[0]?.toUpperCase()||"И");
    avatar.className="rk-avatar";
    const photo=p.me?wallet.getUser()?.photo_url||p.avatar:p.avatar;
    if(photo){
      const img=new Image();
      img.alt="";img.referrerPolicy="no-referrer";
      img.onload=()=>avatar.replaceChildren(img);
      img.src=photo;
    }
    const info=add(row,"div");
    const identity=add(info,"div");identity.className="rk-identity";
    add(identity,"b",p.name).className="rk-name";
    if(p.me)add(identity,"small","Вы");
    const wager=add(info,"div");wager.className="rk-wager";
    if(p.gift){
      if(p.image){
        const img=add(wager,"img");img.src=p.image;img.alt="";img.referrerPolicy="no-referrer";
      }
      add(wager,"span",p.gift);
    }else wager.append(money(p.stake));
    const lost=p.result==="lost";
    const factor=add(wager,"span",multi(p.paid||(lost?archiveX||state.history[0]?.x:0)||100));
    factor.className="rk-factor";
    const outcome=add(row,"div");outcome.className="rk-outcome";
    if(p.paid){
      if(p.credit==null){
        outcome.append("Расчёт…");
        return row;
      }
      row.classList.add("rk-paid");
      const payout=add(outcome,"span");payout.className="rk-payout";
      if(p.gift){
        if(p.image){
          outcome.classList.add("rk-with-gift");
          const prize=add(outcome,"img");prize.src=p.image;prize.alt=p.gift;prize.referrerPolicy="no-referrer";
        }else payout.append("Подарок");
        if(p.credit)payout.append("+");
      }
      if(!p.gift||p.credit)payout.append(money(p.credit));
      add(outcome,"small","Забрал");
    }else if(lost){
      row.classList.add("rk-lost");
      outcome.append(money(0));add(outcome,"small","Проиграл");
    }else{
      const total=money(p.stake);
      outcome.append(total);
      if(p.queued)add(outcome,"small","Резерв");
      else if(!archiveX&&phase==="fly")liveRows.push({factor,value:total.firstElementChild,stake:p.stake,thirds:p.stake});
      else if(archiveX||phase==="crash")add(outcome,"small","Расчёт");
    }
    return row;
  }
  function showPlayers(){
    if(!state)return;
    const list=$("[data-entry]");
    const queued=state.next?.mine;
    const key=JSON.stringify([state.rid,phase,currency.code,currency.convert(100),state.count,state.bank,state.players,queued]);
    if(key===lastPlayers)return;
    lastPlayers=key;liveRows=[];lastX=0;
    const rows=document.createDocumentFragment();
    const pinned=add(rows,"div");pinned.className="rk-pinned";
    const players=state.players.slice();
    const total=state.bank??players.reduce((sum,p)=>sum+p.stake,0);
    // The round API lists at most 60 players. Totals at the limit are lower bounds.
    const capped=state.count==null&&players.length>=60;
    const bank=$("[data-bank]");
    bank.toggleAttribute("data-watch",!!state.watch);
    bank.replaceChildren((state.count??players.length)+(capped?"+":"")+" · Банк "+(capped?"≥ ":""),money(total));
    if(queued&&!queued.result){
      const user=wallet.getUser();
      const me=players.find(p=>p.me);
      players.unshift({me:true,queued:true,name:me?.name||user?.first_name?.trim()||"Игрок",
        avatar:me?.avatar,stake:queued.thirds,gift:queued.gift,image:queued.image});
    }
    for(const p of players)(p.me?pinned:rows).append(playerRow(p));
    list.replaceChildren(rows);
    if(!players.length&&!state.count)list.textContent="Ставок пока нет";
  }
  const booking=()=>phase==="wait"?state:state?.next;
  const flyingBet=()=>phase==="fly"&&!!state?.mine&&!state.mine.result;
  const validAmount=()=>stars()?/^\d+$/.test(amount.value):/^\d*(?:[.,]\d?)?$/.test(amount.value);
  function stakeIssue(){
    if(useGift&&!gift())return "Выберите подарок";
    if(!useGift&&!thirds&&!amount.value)return "Введите сумму";
    if(!useGift&&!thirds&&!validAmount())return stars()?"Введите целое число звёзд":"Только один знак после запятой";
    if(stake()<3||stake()>3000)return "Ставка от "+currency.label(1)+" до "+currency.label(1000);
    if(!useGift&&thirds>funds())return "Недостаточно средств";
    const x=num(target);
    if(auto.checked&&!(x>=1.01&&x<=100&&Math.round(x*100)/100===x))return "Автовывод от ×1,01 до ×100";
    return "";
  }
  function showEditor(mode){
    useGift=mode==="gift";
    if(desktop.matches){
      (useGift?edit("[data-item-id]"):amount)?.focus();
      return;
    }
    const d=sheet(useGift?"Выберите подарок":"Введите сумму");
    d.classList.add("rk-bet-dialog");
    d.dataset.stake=intent();
    d.append(editor);
    d.showModal();
    paint();
  }
  function paintPicker(locked,packed){
    all("[data-options]").forEach(el=>el.hidden=packed);
    if(dialog?.open&&dialog.dataset.stake&&dialog.dataset.stake!==intent())dialog.close();
    if(packed)return;
    const mode=useGift?"gift":"funds",guest=!wallet.getUser();
    const choice=$('[data-open="choice"]'),item=gift();
    const label=useGift?item?.name:thirds?amountLabel():"";
    choice.classList.toggle("rk-empty",!label);
    choice.firstElementChild.textContent=label||(useGift?"Выберите подарок":"Введите сумму");
    choice.lastElementChild.textContent=auto.checked?"Автовывод "+text(num(target)||"—"):"";
    const icon=$('[data-open="funds"] img');
    if(icon.dataset.unit!==currency.code){icon.src=currency.icon();icon.dataset.unit=currency.code}
    for(const button of all("[data-open]")){
      button.disabled=locked&&!guest;
      if(button!==choice)button.setAttribute("aria-pressed",button.dataset.open===mode);
    }
    for(const button of quick){
      const units=Number(button.dataset.thirds);
      button.disabled=locked||units>funds();
      button.setAttribute("aria-pressed",!useGift&&units===thirds);
    }
    if(desktop.matches){
      for(const button of editor.querySelectorAll("[data-scale]")){
        const value=scaled(button);
        button.disabled=locked||value<3||value>3000||value>funds();
      }
      for(const button of editor.querySelectorAll("[data-factor]")){
        button.disabled=!auto.checked;
        button.setAttribute("aria-pressed",auto.checked&&num(target)===Number(button.dataset.factor));
      }
    }else{
      if(!dialog?.open||!dialog.contains(editor))return;
      const title=useGift?"Выберите подарок":"Введите сумму";
      dialog.querySelector("h2").textContent=title;
      dialog.setAttribute("aria-label",title);
    }
    editor.querySelectorAll("[data-mode]").forEach(el=>el.setAttribute("aria-pressed",el.dataset.mode===mode));
    edit('[data-mode="funds"]').textContent=desktop.matches?"Баланс":currency.name;
    edit("[data-cash]").hidden=useGift;
    edit("[data-gifts]").hidden=!useGift||!gifts.length;
    edit(".upgrade-inventory-empty").hidden=!useGift||!!gifts.length;
    editor.querySelectorAll("[data-gifts] [data-item-id]").forEach(el=>el.setAttribute("aria-pressed",el.dataset.itemId===String(selected)));
    edit("[data-funds]").replaceChildren(money(spendable(funds())));
    edit("[data-max]").disabled=locked||funds()<3;
    const token=edit(".wc-token");
    if(token.dataset.unit!==currency.code){token.src=currency.icon();token.dataset.unit=currency.code}
    const inputMode=stars()?"numeric":"decimal";
    if(amount.inputMode!==inputMode)amount.inputMode=inputMode;
    target.disabled=!auto.checked;
    editor.querySelectorAll("[data-step]").forEach(el=>el.disabled=!auto.checked);
    const error=stakeIssue();
    const empty=useGift?!gift():!amount.value;
    edit('[role="status"]').textContent=empty?"":error;
    submit.disabled=!guest&&(locked||!!error);
    submit.textContent=guest?"Войти":phase==="wait"?"Сделать ставку":"На следующий раунд";
  }

  function paint(){
    const round=booking(), b=round?.mine, live=flyingBet(), guest=!wallet.getUser();
    const waiting=phase==="wait",locked=!!b||live||busy||!round||offline||guest;
    const packed=!!b||live;
    $(".rk-panel").classList.toggle("rk-compact",packed);
    paintPicker(locked,packed);
    const cancel=b&&!b.result;
    action.disabled=busy||(!guest&&(offline||!(live||cancel||!locked)||(desktop.matches&&!packed&&!!stakeIssue())));
    action.classList.toggle("rk-stake",!guest&&!live&&(!b||cancel)&&!!state&&!offline);
    if(live&&!busy&&!offline)cashLabel(currentX());
    else action.textContent=guest?"Войти":busy?"Подтверждаем…":offline?"Нет связи":!state?"Подключение…":
      cancel?"Убрать ставку":
      waiting?"Сделать ставку":"На следующий раунд";
    status.textContent=warning;
    field.classList.toggle("crash",phase==="crash");
    field.classList.toggle("flying",phase==="fly");
    $(".rk-readout small").textContent=offline&&!guest?"Нет связи":waiting?"До старта":phase==="fly"?"Множитель":phase==="crash"?(state.history[0]?.capped?"Предел":"Взрыв"):"РАКЕТА";
    showPlayers();
  }
  let lastPayout;
  function showPayout(round){
    const b=round.mine;
    if(lastPayout===round.rid||!active||document.hidden)return;
    lastPayout=round.rid;
    GameTools.cue("win");
    const chip=[...document.querySelectorAll(".balance-chip__amount")].find(el=>el.getClientRects().length);
    const area=field.getBoundingClientRect();
    const x=area.left+area.width*.5,y=area.top+area.height*.7;
    const badge=add(document.body,"div");badge.className="rk-reward";
    badge.setAttribute("role","status");
    if(b.gift)badge.append(b.gift);
    if(b.credit>0)badge.append(currency.money(b.credit/3,"+"));
    else badge.append("возвращён");
    badge.style.left=x+"px";badge.style.top=y+"px";
    const end=b.credit&&chip?.getBoundingClientRect();
    const dx=end?end.left+end.width/2-x:0,dy=end?end.top+end.height/2-y:-32;
    const stay="translate(-50%,-50%)";
    const anim=badge.animate(reduced?[{opacity:1,offset:.75},{opacity:0}]:[
      {transform:stay+" scale(.6)",opacity:0},
      {transform:stay+" scale(1.05)",opacity:1,offset:.14},
      {transform:stay,opacity:1,offset:.56,easing:"cubic-bezier(.5,0,.7,1)"},
      {transform:stay+" translate("+dx+"px,"+dy+"px) scale(.25)",opacity:0}
    ],{duration:1380,fill:"forwards"});
    anim.onfinish=anim.oncancel=()=>badge.remove();
  }
  function cashLabel(x){
    const value=Math.floor(state.mine.thirds*Math.min(x,state.mine.auto)/100);
    const key=value+"-"+currency.code;
    if(action.firstElementChild?.dataset.cash===key)return;
    const sum=money(value);sum.dataset.cash=key;
    action.replaceChildren("Забрать ",sum);
  }
  function updatePhase(){
    const next=!state?"":state.finish?"crash":clock()<state.start?"wait":"fly";
    if(phase===next)return;
    if(next==="fly"&&phase==="wait"){
      GameTools.tap("start");
    }
    if(next==="crash"&&phase==="fly"&&!state.history[0]?.capped){
      GameTools.tap("stop");
      GameTools.rocketSound("blast");
    }else if(next!=="fly")GameTools.rocketSound("off");
    phase=next;warning="";
    if(dialog?.open&&dialog.dataset.confirm&&Number(dialog.dataset.confirm)!==booking()?.rid)dialog.close();
    paint();
  }
  function accept(data){
    const prev=state;
    if(offline)warning="";
    for(const round of [data,data.next]){
      if(!round)continue;
      round.attempt=round.mine?.attempt??1;
      if(round.mine?.result==="cancel"){
        round.attempt++;
        round.mine=null;
      }
    }
    if(prev?.watch!==data.watch)lastHistory=null;
    state=data;received=performance.now();offline=false;
    if(data.next&&!commits.has(data.next.rid))commits.set(data.next.rid,data.next.commitment);
    if(data.commitment&&data.now<data.start&&!commits.has(data.rid)){
      commits.set(data.rid,data.commitment);
    }
    while(commits.size>25)commits.delete(commits.keys().next().value);
    if(prev?.rid!==data.rid){
      warning="";
      if(prev)needItems=true;
    }
    if(data.gifts){inventory(data.gifts);needItems=false}
    if(data.mine?.result!==prev?.mine?.result||!!data.mine!==!!prev?.mine||
       data.next?.mine?.result!==prev?.next?.mine?.result||!!data.next?.mine!==!!prev?.next?.mine){
      wallet.sync();needItems=true;
      if(data.mine?.paid&&prev?.rid===data.rid&&prev.mine&&!prev.mine.result)showPayout(data);
    }
    if(lastHistory!==data.history[0]?.id){
      history.replaceChildren();lastHistory=data.history[0]?.id;
      for(const r of data.history){
        const el=document.createElement("button");
        el.textContent=multi(r.x);el.className=r.x===100?"instant":r.x>=200?"mid":"";
        el.toggleAttribute("data-mine",r.mine===true);
        el.setAttribute("aria-label","Раунд №"+r.id+" · "+multi(r.x));
        el.onclick=()=>roundDetails(r);
        history.append(el);
      }
      history.scrollLeft=0;
    }
    updatePhase();
    if(data.error)warning=({late:"Ставки уже закрыты",gift:"Подарок недоступен",funds:"Не хватает средств",limit:"Проверь сумму и множитель",already:"Ставка уже принята",stale:"Ставка изменилась. Проверь её ещё раз"})[data.error]||"Ставка не принята";
  }
  async function publicRound(name,params={}){
    const {url,key}=await import(new URL("js/live-project.js",document.baseURI).href);
    const res=await fetch(url+"/rest/v1/rpc/"+name,{
      method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify(params),
      cache:"no-store",signal:AbortSignal.timeout(6000)
    });
    if(!res.ok)throw Error("unavailable");
    return res.json();
  }
  async function watchRound(){
    const round=await publicRound("shadrop_rocket_watch");
    if(round.error)throw Error(round.error);
    return {...round,watch:true,players:round.players??[]};
  }
  async function poll(mode="state",params={}){
    if(!active||busy||document.hidden)return;
    clearTimeout(timer);
    const id=++serial;
    const guest=!wallet.getUser();
    if(guest&&mode!=="state")return;
    busy=mode!=="state";
    if(busy){warning="";paint()}
    try{
      const data=guest?await watchRound():await wallet.request({action:"rocket",mode,round:state?.rid,inventory:needItems?"yes":undefined,...params});
      if(!data.rid)throw Error("unavailable");
      if(id===serial)accept(data);
    }catch(e){
      if(id===serial){offline=true;warning=e.message==="closed"?"Режим недоступен":busy?"Проверяем статус операции…":""}
    }finally{
      if(id===serial){
        busy=false;paint();
        if(active)timer=setTimeout(()=>poll(),offline?1800:phase==="fly"?350:850);
      }
    }
  }
  const output=$(".rk-readout strong");
  const sign=add(output,"span"),digitsText=document.createTextNode("");
  output.append(digitsText);
  let last=0,pulseStep="";
  function updateReadout(title,x){
    const isX=title.startsWith("×");
    const digits=isX?String(Math.floor(x/100)).length:0;
    if(output.dataset.digits!==String(digits)){
      output.dataset.digits=digits;
      sign.textContent=isX?"×":"";
    }
    const value=isX?title.slice(1):title;
    if(digitsText.data!==value)digitsText.data=value;
    const step=phase==="fly"?Math.floor(x/(x<1000?100:500)):"";
    const key=phase+step;
    if(key===pulseStep)return;
    pulseStep=key;
    output.classList.toggle("rk-green",phase==="fly"?x>=200:phase==="crash"&&state.history[0].capped);
    if(reduced||offline||!output.animate||(!step&&phase!=="crash"))return;
    output.animate([
      {transform:"translateY(0) scale(1)"},
      {transform:"translateY(-3px) scale(1.05)",offset:.34,textShadow:"0 0 18px currentColor"},
      {transform:"translateY(0) scale(1)"}
    ],{duration:340,easing:"ease-out"});
  }
  let lastEngine=-Infinity;
  function tick(now){
    if(!active)return;
    frame=requestAnimationFrame(tick);
    if(now-last<16)return;
    last=now;
    if(state&&!offline&&performance.now()-received>3500){offline=true;paint()}
    if(!offline)updatePhase();
    const wait=phase==="wait",dead=phase==="crash";
    const time=state?clock():0;
    const x=state?currentX():0;
    const left=wait?Math.max(0,state.start-time):0;
    const countdown=(Math.ceil(left/100)/10).toFixed(1).replace(".",",")+" с";
    const title=!state||offline?"—":wait?countdown:multi(dead?state.history[0].x:x);
    updateReadout(title,dead?state.history[0].x:x);
    bar.style.transform="scaleX("+Math.min(1,left/10000)+")";
    if(flyingBet()&&!busy&&!offline){
      cashLabel(x);
    }
    if(phase==="fly"&&!offline&&liveRows.length&&lastX!==x){
      lastX=x;
      const str=multi(x);
      for(const row of liveRows){
        row.factor.textContent=str;
        const value=Math.floor(row.stake*x/100);
        if(value!==row.thirds){
          row.thirds=value;
          currency.bind(row.value,value/3);
        }
      }
    }
    if(offline)GameTools.rocketSound("off");
    else if(phase==="fly"&&now-lastEngine>200){
      GameTools.rocketSound("fly",(time-state.start)/1000);
      lastEngine=now;
    }
    if(!ship.naturalWidth)return;
    if(offline){
      if(!idle)rocketFrame(ctx,ship,paw,-1,-1,reduced,desktop.matches,playHeight);
      idle=true;return;
    }
    const t=state?((state.finish||time)-state.start)/1000:-1;
    if(t<0&&idle)return;
    field.classList.toggle("rk-launch",!reduced&&!dead&&t>=0&&t<.7);
    rocketFrame(ctx,ship,paw,t,dead&&!state.history[0]?.capped?(time-state.finish)/1000:-1,reduced,desktop.matches,playHeight);
    idle=t<0;
  }
  function intent(){
    if(flyingBet())return "cash:"+state.rid+":"+state.attempt;
    const dest=booking();
    return dest?(dest.mine?"cancel:":"bet:")+dest.rid+":"+dest.attempt:"";
  }
  let pressed;
  action.onpointerdown=submit.onpointerdown=()=>{pressed=intent()};
  action.onclick=submit.onclick=e=>{
    GameTools.enable();
    if(!wallet.getUser()){
      if(dialog?.open&&dialog.contains(editor))dialog.close();
      document.querySelector(".sd-enter")?.click();
      return;
    }
    if(!state||offline||busy||action.disabled)return;
    if(e.detail&&pressed&&pressed!==intent())return;
    if(e.currentTarget===submit&&(!dialog?.open||dialog.dataset.stake!==intent()||submit.disabled))return;
    if(flyingBet())return poll("cash",{attempt:state.attempt});
    const dest=booking();
    if(!dest)return;
    if(dest.mine)return poll("cancel",{round:dest.rid,attempt:dest.attempt});
    if(stakeIssue())return showEditor(useGift?"gift":"funds");
    if(e.currentTarget===submit)dialog.close();
    const x=auto.checked?num(target):100;
    const params={round:dest.rid,attempt:dest.attempt,thirds:stake(),auto:Math.round(x*100),gift:useGift?selected:null};
    if(!useGift)return poll("bet",params);
    const d=sheet("Подтверди ставку");
    d.dataset.confirm=String(dest.rid);
    d.classList.add("rk-bet-dialog");
    const box=add(d,"div");
    box.className="pf-grid";
    box.append(ShadropGiftsUI.createGiftCard(gift()));
    add(d,"p","Заберёшь ставку — вернём подарок и зачислим разницу на баланс. При проигрыше подарок сгорит.");
    const ok=add(d,"button",dest===state?"Поставить подарок":"На следующий раунд");
    ok.className="rk-confirm";
    ok.onclick=()=>{
      d.close();
      if(booking()?.rid===dest.rid&&booking().attempt===dest.attempt&&!booking().mine&&!offline)poll("bet",params);
    };
    d.showModal();
  };
  amount.oninput=()=>{
    const n=validAmount()?num(amount):0;
    thirds=Number.isFinite(n)&&n>0?fromInput(n):0;
    warning="";paint();
  };
  amount.onfocus=()=>amount.select();
  amount.onkeydown=target.onkeydown=e=>{
    if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur()}
  };
  amount.onblur=()=>{if(thirds>0&&thirds<=3000)setAmount(thirds)};
  edit(".up-cases").onclick=()=>{
    if(dialog?.open&&dialog.contains(editor))dialog.close();
    document.querySelector('.nav-item[data-page="cases"]').click();
  };
  edit("[data-max]").onclick=()=>{setAmount(Math.min(3000,funds()));paint()};
  for(const picker of [$(".rk-presets"),edit(".rk-presets")]){
    for(const n of [10,50,100,500]){
      const button=add(picker,"button");
      button.dataset.thirds=n*3;
      button.onclick=()=>{useGift=false;setAmount(n*3);warning="";paint()};
      quick.push(button);
    }
  }
  function presetPrices(){
    for(const button of quick)button.replaceChildren(money(+button.dataset.thirds));
  }
  const scaled=button=>spendable(Math.floor(thirds*Number(button.dataset.scale)));
  editor.querySelectorAll("[data-scale]").forEach(button=>button.onclick=()=>{
    setAmount(scaled(button));warning="";paint();
  });
  editor.querySelectorAll("[data-factor]").forEach(button=>button.onclick=()=>{
    target.value=text(button.dataset.factor);warning="";paint();
  });
  auto.onchange=target.oninput=()=>{warning="";paint()};
  editor.querySelectorAll("[data-step]").forEach(el=>el.onclick=()=>{
    const n=Math.round((num(target)||2)*100)+10*Number(el.dataset.step);
    target.value=text(Math.max(101,Math.min(10000,n))/100);paint();
  });
  editor.querySelectorAll("[data-mode]").forEach(el=>el.onclick=()=>{
    useGift=el.dataset.mode==="gift";warning="";paint();
  });
  for(const button of all("[data-open]"))button.onclick=()=>{
    const which=button.dataset.open;
    showEditor(which==="choice"?(useGift?"gift":"funds"):which);
  };

  $("[data-proof]").onclick=()=>proof();
  $("[data-help]").onclick=guide;
  $("[data-stats]").onclick=stats;
  $("[data-back]").onclick=()=>document.querySelector('.nav-item[data-page="games"]').click();
  for(const name of ["currency:changed","rates:updated","balance:updated"])document.addEventListener(name,()=>{
    if(!active)return;
    if(name==="currency:changed"||document.activeElement!==amount)syncAmount();
    if(name!=="balance:updated"){inventory();presetPrices()}
    paint();
  });
  function placeEditor(){
    if(desktop.matches){
      if(dialog?.open&&dialog.contains(editor))dialog.close();
      dock.append(editor);
    }else if(dock.contains(editor))editor.remove();
    idle=false;
    if(active)paint();
  }
  desktop.addEventListener("change",placeEditor);
  placeEditor();
  function open(){
    active=true;needItems=true;offline=true;
    presetPrices();
    syncAmount();
    paint();poll();cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);
  }
  document.addEventListener("wallet:ready",()=>{
    if(active&&(!state||state.watch)&&wallet.getUser())poll();
  });
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)GameTools.rocketSound("off");
    else if(active)poll();
  });
  document.addEventListener("game:page",e=>{
    if(e.detail==="rocket")return;
    document.querySelector(".rk-reward")?.remove();
    GameTools.rocketSound("off");
    active=false;clearTimeout(timer);cancelAnimationFrame(frame);dialog?.close();
  });
  open();
  return open;
};
