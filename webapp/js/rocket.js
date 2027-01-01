// Coordinates in a 960 × 600 logical canvas. Time in seconds.
function rocketFrame(c, ship, time, burst = -1) {
  const {sin,cos,PI,exp}=Math, tau=2*PI, phase=time*tau/3;
  const rand=i=>Math.abs(sin(i*173.216)*3421.3)%1;
  const disc=(x,y,r,color)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  };
  function light(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    disc(x,y,r,g);
  }
  c.save();
  c.setTransform(c.canvas.width/960,0,0,c.canvas.height/600,0,0);
  c.clearRect(0,0,960,600);
  c.translate(532+14*sin(phase),295-17*sin(phase*2)-4*sin(phase*3));
  if(burst<.09){
    c.save();
    c.rotate(-.07-.048*cos(phase*2)-.012*cos(phase*3));
    c.drawImage(ship,-204,-136,408,272);
    c.translate(-153,53);c.rotate(-.19);
    const pulse=sin(phase*15)*.055+sin(phase*23)*.04;
    const length=220*(1+pulse+.11*sin(phase*3));
    light(-35,0,76,'#25bdff85');
    for(let i=1;i<=21;i++){
      const u=(time*(2+i%3)/3+rand(i))%1;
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
  const currency=window.ShadropCurrency, canvas=$("canvas"), ctx=canvas.getContext("2d");
  const ship=new Image();
  ship.src="assets/icons/games/redo-rocket.png";
  const gifts=[["Vice_Cream",413],["Snow_Globe",700],["Toy_Bear",1000]];
  const amount=$(".rk-amount input"), auto=$("[data-auto]"), target=$(".rk-x input");
  const action=$(".rk-action"), field=$(".rk-space"), history=$(".rk-history"), dialog=$("dialog");
  const num=el=>Number(el.value.trim().replace(",","."));
  const text=n=>String(n).replace(".",",");
  const multi=n=>"×"+(n/100).toFixed(2).replace(".",",");
  const label=n=>currency.precisePrice(n)+(currency.code==="XTR"?" ★":" "+currency.units[currency.code][1]);
  const cent=n=>Math.round(n*100)/100;
  const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  const hash=async seed=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(seed))));
  const crash=seed=>Math.max(100,Math.min(10000,Math.floor(98/(1-parseInt(seed.slice(0,8),16)/4294967296))));
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let bank=1000,inventory=[true,true,true],gift=-1,stake=10,bet,round,frame,active=false;
  const past=[];
  const setStake=n=>{
    stake=Math.max(0,Math.min(bank,cent(n)));
    amount.value=text(currency.convert(stake));
  };
  const multiplier=now=>Math.floor(100*Math.exp(Math.max(0,now-round.start)/9000));
  const win=(m,automatic)=>{
    const total=Math.floor(bet.value*100*m/100+.000001)/100;
    if(bet.gift>=0)inventory[bet.gift]=true;
    bet.credit=cent(total-(bet.gift>=0?bet.value:0));
    bank=cent(bank+bet.credit);
    bet.paid=m;
    bet.automatic=automatic;
    if(active)GameTools.cue("win");
    paint();
  };
  function paint(){
    const locked=!!bet||round.phase!=="wait";
    $("[data-funds]").replaceChildren(currency.money(bank,"","exact"));
    $(".rk-amount img").src=currency.icon();
    $("[data-cash]").hidden=gift>=0;
    $("[data-gifts]").hidden=gift<0;
    all("[data-mode]").forEach((el,i)=>el.setAttribute("aria-pressed",i===Number(gift>=0)));
    all(".rk-panel button:not(.rk-action),.rk-panel input").forEach(el=>el.disabled=locked);
    target.disabled=locked||!auto.checked;
    $("[data-mode=gift]").disabled=locked||!inventory.some(Boolean);
    all("[data-gifts] button").forEach((el,i)=>{
      el.disabled=locked||!inventory[i];
      el.setAttribute("aria-pressed",i===gift);
      el.lastChild.textContent=currency.precisePrice(gifts[i][1]);
      const icon=new Image();
      icon.className="rk-unit";icon.src=currency.icon();icon.alt=currency.name;
      el.lastChild.append(icon);
    });
    $("[data-reset]").disabled=!!bet&&round.phase!=="crash";
    const paid=bet?.paid;
    const lost=round.phase==="crash"&&bet&&!paid;
    const waiting=round.phase==="wait";
    action.disabled=waiting?false:!bet||!!paid||!!lost;
    action.textContent=paid?"Забрано "+multi(paid):lost?"Ракета взорвалась":waiting?(bet?"Отменить ставку":"Сделать ставку"):"Следующий раунд";
    $("[role=status]").textContent=paid?(bet.gift>=0?"Подарок возвращён · +": "На демо-баланс +")+label(bet.credit):
      lost?"Ставка не сыграла":bet?(bet.auto?"Автовывод "+multi(bet.auto):"Ручной вывод"):"Демо без реальных списаний";
    $("[data-entry]").textContent=bet?"Вы · "+(bet.gift>=0?gifts[bet.gift][0].replace("_"," ")+" · ":"")+label(bet.value)+" · "+(paid?(bet.automatic?"Авто ":"")+multi(paid):lost?"Не успели":waiting?"Ставка принята":"В полёте"):"Ставок пока нет";
    field.classList.toggle("crash",round.phase==="crash");
    field.classList.toggle("flying",round.phase==="fly");
    $(".rk-readout small").textContent=waiting?"До старта":round.phase==="fly"?"Множитель":"Взрыв";
  }
  function begin(now){
    const seed=hex(crypto.getRandomValues(new Uint8Array(24)));
    const limit=crash(seed);
    round={seed,limit,commit:hash(seed),phase:"wait",start:now+10000,end:now+10000+9000*Math.log(limit/100)};
    bet=null;
    if(gift>=0&&!inventory[gift])gift=-1;
    setStake(stake);
    history.replaceChildren();
    if(!past.length)history.textContent="Здесь появятся результаты раундов";
    past.forEach(r=>{
      const el=document.createElement("button");
      el.textContent=multi(r.limit);
      el.className=r.limit>=500?"high":r.limit>=200?"mid":"";
      el.onclick=()=>proof(r);
      history.append(el);
    });
    paint();
  }
  function advance(now){
    if(!round)begin(now);
    if(now>=round.start&&round.phase==="wait"){
      round.phase="fly";
      if(active)GameTools.cue("start");
      paint();
    }
    if(round.phase==="fly"){
      if(bet?.auto&&!bet.paid&&bet.auto<round.limit&&multiplier(now)>=bet.auto)win(bet.auto,true);
      if(now>=round.end){
        round.phase="crash";
        past.unshift(round);
        past.length=Math.min(24,past.length);
        if(active)GameTools.cue("stop");
        paint();
      }
    }
    if(now>=round.end+2600)begin(now);
  }
  let last=0;
  function tick(now){
    if(!active)return;
    frame=requestAnimationFrame(tick);
    if(now-last<16)return;
    last=now;
    advance(now);
    const wait=round.phase==="wait", dead=round.phase==="crash";
    const m=multiplier(now);
    const title=wait?((round.start-now)/1000).toFixed(1).replace(".",",")+" с":multi(dead?round.limit:m);
    const readout=$(".rk-readout strong");
    if(readout.textContent!==title)readout.textContent=title;
    $(".rk-time").style.transform="scaleX("+(wait?(round.start-now)/10000:0)+")";
    if(!wait&&!dead&&bet&&!bet.paid){
      const str="Забрать "+label(Math.floor(bet.value*m+.000001)/100);
      if(action.textContent!==str)action.textContent=str;
    }
    if(!ship.naturalWidth)return;
    const t=(Math.min(now,round.end)-round.start)/1000;
    const lift=reduced?1:1-Math.exp(-Math.max(t,0)*2.1);
    canvas.style.left=(45+lift*7)+"%";
    canvas.style.top=(66-lift*6)+"%";
    rocketFrame(ctx,ship,reduced?0:t+12,dead?(now-round.end)/1000:-1);
  }
  action.onclick=()=>{
    GameTools.enable();
    const now=performance.now(), phase=round.phase;
    advance(now);
    if(phase!==round.phase)return;
    if(phase==="fly"){
      if(bet&&!bet.paid)win(Math.min(round.limit-1,multiplier(now)),false);
      return;
    }
    if(phase!=="wait")return;
    if(bet){
      if(bet.gift>=0)inventory[bet.gift]=true;
      else bank=cent(bank+bet.value);
      bet=null;
    }else{
      const value=gift<0?stake:gifts[gift][1], x=auto.checked?num(target):0;
      if(!Number.isFinite(value)||value<.01||(gift<0?value>bank:!inventory[gift]))return $("[role=status]").textContent="Проверь сумму ставки";
      if(auto.checked&&!(x>=1.01&&x<=99.99&&cent(x)===x))return $("[role=status]").textContent="Автовывод от ×1,01 до ×99,99";
      bet={gift,value,auto:Math.round(x*100)};
      if(gift>=0)inventory[gift]=false;
      else bank=cent(bank-value);
    }
    GameTools.cue("tick");
    paint();
  };
  amount.oninput=()=>{stake=cent(currency.raw(num(amount)))};
  amount.onblur=()=>{if(!Number.isFinite(stake)||stake<0)stake=0;amount.value=text(currency.convert(stake))};
  all("[data-step]").forEach(el=>el.onclick=()=>setStake(stake+currency.raw(+el.dataset.step)));
  all(".rk-presets button").forEach((el,i)=>el.onclick=()=>setStake([stake/2,stake*2,stake+currency.raw(10),bank][i]));
  auto.onchange=paint;
  for(const [i,[name]] of gifts.entries()){
    const el=document.createElement("button");
    el.innerHTML='<img src="catalog_export/'+name+'/base.webp" alt="'+name.replace("_"," ")+'"><span></span>';
    el.onclick=()=>{gift=i;paint()};
    $("[data-gifts]").append(el);
  }
  all("[data-mode]").forEach((el,i)=>el.onclick=()=>{gift=i?inventory.indexOf(true):-1;paint()});
  $("[data-reset]").onclick=()=>{
    bank=1000;inventory.fill(true);gift=-1;stake=10;auto.checked=false;
    past.length=0;begin(performance.now());
  };
  function popup(title,body){
    $("dialog h2").textContent=title;
    $("[data-body]").innerHTML=body;
    if(!dialog.open)dialog.showModal();
  }
  async function proof(r){
    const commit=await r.commit;
    if(!active)return;
    const done=r.phase==="crash";
    const checked=done&&commit===await hash(r.seed)&&crash(r.seed)===r.limit;
    popup("Проверка раунда",'<p>'+(done?multi(r.limit)+(checked?" · Проверен":" · Ошибка"):"Результат откроется после взрыва")+'</p>Хеш SHA-256<code>'+commit+'</code>'+
      (done?'Сид<code>'+r.seed+'</code>':'')+'<p>Локальное демо. Первые 8 знаков сида читаем как шестнадцатеричное число и делим на 2³². Затем 0,98 делим на единицу минус полученную долю. Округляем вниз до сотых, пределы ×1–×100.</p>');
    if(past.length&&r===round&&past[0]!==round){
      const el=document.createElement("button");el.textContent="Прошлый раунд";el.onclick=()=>proof(past[0]);$("[data-body]").append(el);
    }
  }
  $("[data-proof]").onclick=()=>proof(round);
  $("[data-help]").onclick=()=>popup("Как играть","<p>За 10 секунд до старта выбери сумму или один демо-подарок. До взлёта ставку можно отменить.</p><p>Забери выигрыш до взрыва. При совпадении множителей побеждает взрыв. Автовывод сработает на выбранном значении, если ракета пролетит дальше.</p><p>За подарок получишь его обратно и разницу на демо-баланс. При проигрыше ставка сгорает.</p><p>Щит показывает хеш. Нажми на прошлый множитель для проверки. Здесь играешь только ты, данные действуют до перезагрузки.</p>");
  $("dialog button").onclick=()=>dialog.close();
  $("[data-back]").onclick=()=>document.querySelector('.nav-item[data-page="games"]').click();
  function refresh(){if(round){amount.value=text(currency.convert(stake));paint()}}
  for(const name of ["currency:changed","rates:updated"])document.addEventListener(name,refresh);
  function open(){
    active=true;
    advance(performance.now());
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(tick);
  }
  document.addEventListener("game:page",e=>{
    if(e.detail==="rocket")return;
    active=false;cancelAnimationFrame(frame);dialog.close();
  });
  open();
  return open;
};
