// Logical height 600. Flight time follows the round clock (× = exp(t / 9)).
function rocketFrame(c, ship, paw, time, burst = -1, reduced = false) {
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
  const w=c.canvas.width*600/c.canvas.height;
  const resting=time<0, t=reduced?0:Math.max(time,0);
  const boost=ease(t/1.05), speed=boost*(.18+.82*ease(t/20));
  const phase=t*2.7+.072*t*t;
  const surge=sin(phase)*.72+.28*sin(phase*1.77);
  c.save();
  c.setTransform(c.canvas.height/600,0,0,c.canvas.height/600,0,0);
  c.clearRect(0,0,w,600);
  if(!resting&&!reduced&&burst<0){
    // Depth layers accelerate continuously as the multiplier grows.
    for(let i=1;i<=88;i++){
      const depth=.3+rand(i)*.7;
      const offset=(rand(i+171)+depth*(t*.35+t*t*.037))%1;
      const x=w-(w+220)*offset+110;
      const y=rand(i+91)*750-95+(offset-.5)*140;
      const size=depth*depth*(12+speed*203);
      const clearText=1-.92*(1-ease((Math.abs(x+size/2-w/2)-90)/130))*(1-ease((y-150)/65));
      c.globalAlpha=clamp(t*5)*depth*(.18+.54*speed)*clearText;
      c.lineWidth=1+depth*2;c.strokeStyle=["#ff87ff","#97caff","#fff","#78faff"][i%4];
      c.beginPath();c.moveTo(x,y);c.lineTo(x+size,y-size*.17);c.stroke();
    }
    c.globalAlpha=1;
  }
  const start=Math.max(210,w*.28);
  const x=start+(w*.59-start)*boost-18*sin(PI*clamp(t/.3))
    +speed*(w*.055*sin(phase*.56)+3*sin(47*t));
  const y=372-43*boost-42*ease(t/.58)*(1-boost)
    -speed*(47*surge+3*sin(41*t));
  c.translate(x,y);
  if(burst<.09){
    c.save();
    const pitch=-.34*sin(PI*clamp(t/1.1))-.06*boost-speed*(.19*cos(phase)+.055*sin(phase*1.77));
    c.rotate(pitch);
    const scale=Math.min(1.05,w/720)*(1-.13*boost+.07*speed*sin(phase*.56));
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

// Local practice only. No account, payment or inventory API.
window.initRocket = function(root) {
  const $=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)];
  const wallet=window.ShadropBalance,currency=window.ShadropCurrency;
  const canvas=$("canvas"),ctx=canvas.getContext("2d"),ship=new Image(),paw=new Image();
  ship.src="assets/icons/games/redo-rocket.png";
  paw.src="assets/icons/games/rocket-plush.png";
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const field=$(".rk-space"),history=$(".rk-history"),action=$(".rk-action"),dialog=$("dialog");
  const amount=$(".rk-amount input"),auto=$("[data-auto]"),target=$(".rk-x input"),status=$("[role=status]");
  const num=el=>Number(el.value.trim().replace(",","."));
  const text=n=>String(n).replace(".",",");
  const multi=n=>"×"+(n/100).toFixed(2).replace(".",",");
  const label=units=>currency.precisePrice(units/3)+(currency.code==="XTR"?" ★":" "+currency.units[currency.code][1]);
  const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  const hash=async seed=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(seed))));
  const funds=()=>Math.round(wallet.getBalance()*3);
  const fromInput=n=>Math.floor(currency.raw(n)*3+1e-6);
  let state,received=0,active=false,busy=false,offline=false,serial=0,timer,frame,idle=false;
  let gifts=[],useGift=false,selected=null,thirds=30,phase="",lastHistory,warning="",needItems=true;
  const commits=new Map();
  const clock=()=>state.now+performance.now()-received;
  const currentX=()=>Math.min(10000,Math.floor(100*Math.exp((clock()-state.start)/9000)));
  const gift=()=>gifts.find(g=>g.id===selected);
  const stake=()=>useGift?(gift()?.price||0)*3:thirds;
  function setAmount(n){
    thirds=Number.isFinite(n)?Math.max(0,Math.min(3000,n)):0;
    amount.value=text(currency.convert(thirds/3));
  }
  new ResizeObserver(()=>{
    if(!canvas.clientHeight)return;
    const density=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(canvas.clientWidth*density);
    canvas.height=Math.round(canvas.clientHeight*density);
    idle=false;
  }).observe(canvas);
  function popup(title,body){
    $("dialog h2").textContent=title;
    $("[data-body]").replaceChildren(body);
    if(!dialog.open)dialog.showModal();
  }
  function proof(r){
    const box=document.createElement("div");
    popup("Проверка раунда",box);
    function line(tag,txt){const el=document.createElement(tag);el.textContent=txt;box.append(el);return el}
    const result=line("p","Раунд №"+r.id);
    line("b","Хеш SHA-256");line("code",r.commitment);
    if(!r.seed){line("p","После взрыва выбери этот раунд в ленте множителей.");return}
    line("b","Сид");line("code",r.seed);
    line("p","Первые 8 знаков сида читаем как число в системе счисления с основанием 16 и делим на 2³². Затем 98 делим на единицу минус полученную долю и округляем вверх. Это сотые доли множителя. Ниже ×1 — мгновенный взрыв, выше ×100 — автовывод.");
    const raw=Math.ceil(98*4294967296/(4294967296-parseInt(r.seed.slice(0,8),16)));
    const prior=commits.get(r.id);
    hash(r.seed).then(h=>{
      const ok=h===r.commitment&&(!prior||prior===h)&&Math.max(100,Math.min(10000,raw))===r.x&&r.capped===(raw>10000);
      result.textContent+=" · "+multi(r.x)+" · "+(ok?(prior?"Проверен":"Расчёт совпал, хеш до старта не получен"):"Данные не совпали");
    }).catch(()=>result.textContent+=" · Проверка недоступна");
  }
  function inventory(){
    const list=$("[data-gifts]");
    list.replaceChildren();
    if(!gift())selected=null;
    for(const g of gifts){
      const el=document.createElement("button"),img=new Image();
      img.src=g.image;img.alt=g.name;img.loading="lazy";
      el.append(img,currency.money(g.price,"","exact"));el.title=g.name;
      el.setAttribute("aria-pressed",selected===g.id);
      el.onclick=()=>{selected=g.id;warning="";paint()};
      list.append(el);
    }
    if(!gifts.length)list.textContent="Нет доступных подарков от 1 до 1 000 ★";
  }
  function showPlayers(){
    const list=$("[data-entry]");
    list.replaceChildren();
    for(const p of state.players){
      const row=document.createElement("div");
      for(const value of [p.me?"Вы":p.name,label(p.stake),p.paid?multi(p.paid):p.result==="lost"?"Взрыв":"—"]){
        const el=document.createElement("span");el.textContent=value;row.append(el);
      }
      if(p.paid)row.className="rk-paid";
      list.append(row);
    }
    if(!state.players.length)list.textContent="Ставок пока нет";
  }
  function paint(){
    const b=state?.mine, waiting=phase==="wait", live=phase==="fly", guest=!wallet.getUser();
    const locked=!!b||busy||!waiting||offline||guest;
    $("[data-funds]").replaceChildren(guest?"—":currency.money(wallet.getBalance(),"","exact"));
    $(".rk-amount img").src=currency.icon();
    $("[data-cash]").hidden=useGift;
    $("[data-gifts]").hidden=!useGift;
    all("[data-mode]").forEach((el,i)=>el.setAttribute("aria-pressed",i===Number(useGift)));
    all(".rk-panel button:not(.rk-action),.rk-panel input").forEach(el=>el.disabled=locked);
    all("[data-gifts] button").forEach((el,i)=>el.setAttribute("aria-pressed",gifts[i].id===selected));
    target.disabled=locked||!auto.checked;
    const valid=stake()>=3&&stake()<=3000&&(useGift||stake()<=funds());
    for(const el of all(".rk-presets button")){
      const units=fromInput(+el.textContent);
      el.disabled=locked||units<3||units>3000||units>funds();
    }
    const canBet=waiting&&!b&&valid;
    const cancel=waiting&&b&&!b.result;
    const cash=live&&b&&!b.result;
    action.disabled=busy||(!guest&&(offline||!(canBet||cancel||cash)));
    action.textContent=guest?"Войти":busy?"Подтверждаем…":offline?"Нет связи":!state?"Подключение…":
      b?.result==="cancel"?"Ставка отменена":b?.paid?"Забрано "+multi(b.paid):b?.result==="lost"?"Ставка не сыграла":
      cancel?"Отменить ставку":cash?"Забрать":waiting?"Сделать ставку":"Следующий раунд";
    status.textContent=warning||(guest?"Войди, чтобы играть":offline?"Восстанавливаем соединение":!state?"":b?.result==="cancel"?"Ставка возвращена":
      b?.paid?(b.gift?"Подарок возвращён · +":"На баланс +")+label(b.credit):b?.result==="lost"?"Раунд завершён":
      b?(b.gift||label(b.thirds))+" · Автовывод "+multi(b.auto):
      !waiting?"Ставки откроются в следующем раунде":!valid?(useGift?"Выбери подарок":stake()>funds()?"Недостаточно средств":"Ставка от 1 до 1 000 ★"):
      (useGift?gift().name+" · ":"Спишется ")+label(stake())+(currency.code==="XTR"?"":" · "+(stake()/3).toLocaleString("ru-RU",{maximumFractionDigits:3})+" ★"));
    field.classList.toggle("crash",phase==="crash");
    field.classList.toggle("flying",live);
    $(".rk-readout small").textContent=offline?"Нет связи":waiting?"До старта":live?"Множитель":phase==="crash"?(state.history[0]?.capped?"Предел":"Взрыв"):"РОКЕТА";
  }
  function updatePhase(){
    const next=!state?"":state.finish?"crash":clock()<state.start?"wait":"fly";
    if(phase===next)return;
    if(next==="fly"&&phase==="wait"){
      if(dialog.open&&dialog.dataset.confirm)dialog.close();
      GameTools.cue("start");
    }
    if(next==="crash"&&phase==="fly"&&!state.history[0]?.capped)GameTools.cue("stop");
    phase=next;warning="";paint();
  }
  function accept(data){
    const prev=state;
    if(offline)warning="";
    state=data;received=performance.now();offline=false;
    if(data.now<data.start&&!commits.has(data.rid)){
      commits.set(data.rid,data.commitment);
      if(commits.size>25)commits.delete(commits.keys().next().value);
    }
    if(prev?.rid!==data.rid){
      warning="";
      if(prev)needItems=true;
      if(dialog.open&&dialog.dataset.confirm)dialog.close();
    }
    if(data.gifts){gifts=data.gifts;inventory();needItems=false}
    if(data.mine?.result!==prev?.mine?.result||!!data.mine!==!!prev?.mine){
      wallet.sync();needItems=true;
      if(data.mine?.paid&&data.mine.result!=="cancel"&&prev?.rid===data.rid)GameTools.cue("win");
    }
    if(lastHistory!==data.history[0]?.id){
      history.replaceChildren();lastHistory=data.history[0]?.id;
      for(const r of data.history){
        const el=document.createElement("button");
        el.textContent=multi(r.x);el.className=r.x>=500?"high":r.x>=200?"mid":"";
        el.onclick=()=>proof(r);history.append(el);
      }
      history.scrollLeft=0;
    }
    showPlayers();updatePhase();
    if(data.error)warning=({late:"Ставки уже закрыты",gift:"Подарок недоступен",funds:"Не хватает средств",limit:"Проверь сумму и множитель",already:"Одна ставка за раунд"})[data.error]||"Ставка не принята";
  }
  async function poll(mode="state",params={}){
    if(!active||busy||document.hidden)return;
    clearTimeout(timer);
    const id=++serial;
    if(!wallet.getUser()){paint();timer=setTimeout(()=>poll(),1000);return}
    busy=mode!=="state";
    if(busy){warning="";paint()}
    try{
      const data=await wallet.request({action:"rocket",mode,round:state?.rid,inventory:needItems?"yes":undefined,...params});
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
  let last=0;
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
    const title=!state||offline?"—":wait?(Math.ceil((state.start-time)/100)/10).toFixed(1).replace(".",",")+" с":multi(dead?state.history[0].x:x);
    const output=$(".rk-readout strong");
    if(output.textContent!==title)output.textContent=title;
    $(".rk-time").style.transform="scaleX("+(wait?Math.max(0,(state.start-time)/10000):0)+")";
    if(phase==="fly"&&state.mine&&!state.mine.result&&!busy&&!offline){
      const str="Забрать "+label(Math.floor(state.mine.thirds*Math.min(x,state.mine.auto)/100));
      if(action.textContent!==str)action.textContent=str;
    }
    if(!ship.naturalWidth)return;
    if(offline){
      if(!idle)rocketFrame(ctx,ship,paw,-1);
      idle=true;return;
    }
    const t=state?((state.finish||time)-state.start)/1000:-1;
    if(t<0&&idle)return;
    rocketFrame(ctx,ship,paw,t,dead&&!state.history[0]?.capped?(time-state.finish)/1000:-1,reduced);
    idle=t<0;
  }
  action.onclick=()=>{
    GameTools.enable();
    if(!wallet.getUser()){document.querySelector(".sd-enter")?.click();return}
    if(!state||offline||busy)return;
    if(state.mine)return poll(phase==="wait"?"cancel":"cash");
    if(phase!=="wait")return;
    const x=auto.checked?num(target):100;
    if(!(x>=1.01&&x<=100&&Math.round(x*100)/100===x)){warning="Автовывод от ×1,01 до ×100";paint();return}
    const params={thirds:stake(),auto:Math.round(x*100),gift:useGift?selected:null};
    if(!useGift)return poll("bet",params);
    const rid=state.rid,box=document.createElement("div"),ok=document.createElement("button");
    box.textContent=gift().name+" · "+label(params.thirds)+". При проигрыше подарок сгорит. При выводе вернём подарок и начислим разницу.";
    ok.textContent="Поставить подарок";
    ok.onclick=()=>{dialog.close();if(state.rid===rid&&phase==="wait")poll("bet",params)};
    box.append(document.createElement("br"),ok);popup("Подтверди ставку",box);dialog.dataset.confirm="1";
  };
  amount.oninput=()=>{thirds=fromInput(num(amount))||0;warning="";paint()};
  amount.onblur=()=>{amount.value=text(currency.convert(thirds/3))};
  all("[data-step]").forEach(el=>el.onclick=()=>{setAmount(thirds+Math.sign(+el.dataset.step)*Math.max(1,Math.round(currency.raw(1)*3)));warning="";paint()});
  all(".rk-presets button").forEach(el=>el.onclick=()=>{setAmount(fromInput(+el.textContent));warning="";paint()});
  auto.onchange=target.oninput=()=>{warning="";paint()};
  all("[data-mode]").forEach((el,i)=>el.onclick=()=>{useGift=i===1;warning="";paint()});
  $("[data-proof]").onclick=()=>state?proof(state.finish?state.history[0]:{id:state.rid,commitment:state.commitment}):popup("Проверка раунда","Подключись к раунду для проверки.");
  $("[data-help]").onclick=()=>popup("Как играть","10 секунд на одну ставку от 1 до 1 000 ★. До взлёта её можно отменить без повторной ставки. После взлёта забери выигрыш до взрыва. Учитывается момент обработки на сервере, возможна задержка связи. При равенстве с точкой взрыва ставка проигрывает. Автовывод работает и после выхода. Если ракета проходит ×100, сервер забирает выигрыш автоматически. За подарок вернут сам подарок и разницу. Баланс пополняется третями звезды, остаток переносится на следующую выплату. Теоретический RTP 98%. Нажми на множитель для проверки.");
  $("dialog button").onclick=()=>dialog.close();
  dialog.onclose=()=>delete dialog.dataset.confirm;
  $("[data-back]").onclick=()=>document.querySelector('.nav-item[data-page="games"]').click();
  for(const name of ["currency:changed","rates:updated","balance:updated"])document.addEventListener(name,()=>{
    if(!active)return;
    if(document.activeElement!==amount)amount.value=text(currency.convert(thirds/3));
    if(name!=="balance:updated")inventory();
    paint();
  });
  function open(){
    active=true;needItems=true;offline=true;
    amount.value=text(currency.convert(thirds/3));
    paint();poll();cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange",()=>{if(active&&!document.hidden)poll()});
  document.addEventListener("game:page",e=>{
    if(e.detail==="rocket")return;
    active=false;clearTimeout(timer);cancelAnimationFrame(frame);dialog.close();
  });
  open();
  return open;
};
