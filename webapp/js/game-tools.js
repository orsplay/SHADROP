(() => {
  "use strict";
  const settings={sound:true,vibrate:true,fast:false};
  const get=k=>{try{return localStorage.getItem("sd.game."+k)}catch{return null}};
  const save=(k,v)=>{try{localStorage.setItem("sd.game."+k,v)}catch{}};
  for(const k in settings)settings[k]=(get(k)??String(settings[k]))==="true";
  let audio,lastTick=0,lastTap=0;
  function enable(){
    if(!settings.sound)return;
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==="suspended")audio.resume().catch(()=>{});
    }catch{}
  }
  function tap(kind){
    if(!settings.vibrate||document.hidden)return;
    try{
      const h=window.Telegram?.WebApp?.HapticFeedback;
      if(h && window.Telegram.WebApp.isVersionAtLeast?.("6.1")){
        if(kind==="win")h.notificationOccurred("success");
        else if(kind==="tick")h.selectionChanged();
        else h.impactOccurred(kind==="start"?"light":"soft");
      }else navigator.vibrate?.(kind==="win"?[18,42,18]:kind==="tick"?6:14);
    }catch{}
  }
  function cue(kind){
    if(document.hidden)return;
    const now=performance.now();
    if(kind==="tick"){
      if(now-lastTick<65)return;
      lastTick=now;
    }
    if(kind!=="tick"||now-lastTap>135){tap(kind);lastTap=now}
    if(!settings.sound||audio?.state!=="running")return;
    try{
      const [from,to,time]=({tick:[1150,600,.028],start:[430,780,.09],win:[520,1240,.24],stop:[350,190,.14]})[kind];
      const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
      osc.frequency.setValueAtTime(from,t);
      osc.frequency.exponentialRampToValueAtTime(to,t+time);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.055,t+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,t+time);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);osc.stop(t+time);
    }catch{}
  }
  function follow(animation,position,active){
    let prev=0;
    function frame(){
      if(animation.playState!=="running"||document.hidden||!active())return;
      const n=Math.floor(position(animation.effect.getComputedTiming().progress||0));
      if(n!==prev){prev=n;cue("tick")}
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  const account=()=>window.ShadropBalance.getUser()?.id;
  const mode=box=>box?(box.free?box.id:"case"):"upgrade";
  const storeKey=box=>"round."+account()+"."+(box?.id||"upgrade");
  const pending=new Map();
  function prepare(box){
    const type=mode(box),key=account()+":"+type;
    if(!pending.has(key)){
      const p=window.ShadropBalance.request({action:"game_commit",mode:type}).then(r=>{
        if(!/^[a-f0-9]{64}$/.test(r.commitment))throw Error("commitment");
        return r.commitment;
      }).catch(e=>{pending.delete(key);throw e});
      pending.set(key,p);
    }
    return pending.get(key);
  }
  async function begin(box,request){
    enable();
    const key=account()+":"+mode(box);
    const commitment=await prepare(box);
    pending.delete(key);
    const id="sd.proof."+key;
    let prev;
    try{prev=JSON.parse(sessionStorage.getItem(id))}catch{}
    const record={request,commitment:prev?.request===request?prev.commitment:commitment};
    try{sessionStorage.setItem(id,JSON.stringify(record))}catch{}
    return record;
  }
  function finish(box,seed,data,params){
    pending.delete(account()+":"+mode(box));
    cue(data.won===false?"stop":"win");
    try{
      const record={...seed,serverSeed:data.serverSeed,scope:box?.id||"upgrade"};
      if(box){
        record.table=box.rewards.map(r=>[r.code,Math.round(r.weight*(box.free?10:1))]);
        record.results=data.prizes?.map(p=>p.code)||[data.offer];
      }else Object.assign(record,{stake:params.stake,target:params.target,won:data.won});
      save(storeKey(box),JSON.stringify(record));
    }catch{}
  }
  async function verify(r){
    const bytes=Uint8Array.from(r.serverSeed.match(/../g),s=>parseInt(s,16));
    const hash=await crypto.subtle.digest("SHA-256",bytes);
    if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("")!==r.commitment)return false;
    const key=await crypto.subtle.importKey("raw",bytes,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
    const total=r.table?.reduce((s,row)=>s+row[1],0);
    if(r.table&&![100000,1000000,3000000].includes(total))return false;
    const rolls=[];
    for(let i=1;i<=(r.results?.length??1);i++){
      for(let a=0;a<100;a++){
        const msg=new TextEncoder().encode([r.scope,r.request,i,a].join(":"));
        const h=new DataView(await crypto.subtle.sign("HMAC",key,msg));
        const n=h.getUint32(0);
        if(!r.table){
          const roll=n*65536+h.getUint16(4);
          const win=BigInt(roll)*200n*BigInt(r.target)<281474976710656n*195n*BigInt(r.stake);
          return win===r.won?[roll]:false;
        }
        if(n>=Math.floor(4294967296/total)*total)continue;
        let pos=n%total;
        if(r.table.find(row=>(pos-=row[1])<0)?.[0]!==r.results[i-1])return false;
        rolls.push(n%total);
        break;
      }
    }
    return rolls.length===r.results.length&&rolls.length?rolls:false;
  }

  const paths={
    fast:"M13 2 4 14h7l-1 8 10-13h-8z",
    sound:"M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12",
    muted:"M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5",
    fair:"M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5z M8.5 12l2.4 2.4 4.8-5",
    info:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v5m0-9v.4",
    close:"M6 6l12 12M6 18 18 6"
  };
  const labels={fast:"Быстрая прокрутка",fair:"Честная игра",sound:"Звук",vibrate:"Вибрация",info:"Как играть"};
  function add(parent,tag,text){
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    parent.append(el);
    return el;
  }
  function paint(){
    for(const b of document.querySelectorAll("[data-game-tool]")){
      const k=b.dataset.gameTool;
      if(k in settings)b.setAttribute("aria-pressed",settings[k]);
      if(b.classList.contains("game-setting"))continue;
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k==="sound"&&!settings.sound?"muted":k]+'"/></svg>';
    }
  }
  function toggle(k){
    settings[k]=!settings[k];save(k,settings[k]);paint();
    if(k==="vibrate")tap("start");
    if(k==="sound"&&settings.sound){enable();cue("tick")}
  }
  function setting(el,k){
    const b=add(el,"button",labels[k]);
    b.className="game-setting";b.type="button";b.dataset.gameTool=k;b.onclick=()=>toggle(k);
  }
  function show(k,box){
    const d=add(document.body,"dialog");
    d.className="game-help";d.setAttribute("aria-label",labels[k]);
    const head=add(d,"div");
    add(head,"strong",labels[k]);
    const close=add(head,"button","×");
    close.setAttribute("aria-label","Закрыть");
    close.onclick=()=>d.close();
    d.onclose=()=>d.remove();
    d.onclick=e=>{if(e.target!==d)return;
      const rect=d.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close();
    };
    if(k==="info"){
      for(const [title,desc] of [
        ["Мой подарок","Выбери один или несколько подарков либо сумму с баланса. Совместить их нельзя."],
        ["Хочу получить","Сначала выбран ближайший подарок дороже ставки. Чтобы выбрать деньги, нажми «На» со значком валюты в ленте."],
        ["Шанс","Стоимость ставки ÷ стоимость цели × 97,5 %. При проигрыше ставка сгорает. Молния ускоряет только анимацию."]
      ]){add(d,"b",title);add(d,"p",desc)}
      setting(d,"sound");setting(d,"vibrate");paint();
    }else{
      add(d,"p","До запуска сервер фиксирует сид. После розыгрыша можно сверить его хеш и пересчитать результат здесь.");
      add(d,"b","Хеш следующего раунда");
      const next=add(d,"code",account()?"Загружаем…":"Войди в аккаунт");
      if(account())prepare(box).then(hash=>next.textContent=hash).catch(()=>next.textContent="Не удалось загрузить хеш");
      let r;
      try{r=JSON.parse(get(storeKey(box)))}catch{}
      add(d,"b","Последний раунд на устройстве");
      if(!r?.serverSeed)add(d,"p",r?"Для этого результата сид недоступен.":"Здесь появятся данные после розыгрыша.");
      else{
        const outcome=box?r.results.map(code=>{
          const gift=box.rewards.find(g=>g.code===code);
          return gift?.stars?window.ShadropWallet.label(gift.value):gift?.name||code;
        }).join(" · "):(r.won?"Выигрыш":"Проигрыш")+" · шанс "+(97.5*r.stake/r.target).toLocaleString("ru-RU",{maximumFractionDigits:2})+"%";
        add(d,"p",outcome);
        const check=add(d,"button","Проверить раунд");check.className="game-verify";
        const status=add(d,"p");status.role="status";
        check.onclick=async()=>{
          try{
            const rolls=await verify(r);
            status.textContent=rolls?"Хеш и результат совпали":"Хеш или результат не совпадает";
          }catch{status.textContent="Проверка недоступна на этом устройстве"}
        };
        const details=add(d,"details");add(details,"summary","Данные раунда");
        for(const [label,value] of [["Хеш до запуска",r.commitment],["Сид сервера",r.serverSeed],["Твой сид",r.request],["Режим",r.scope]]){
          add(details,"b",label);add(details,"code",value);
        }
        add(details,"p","SHA-256 от байтов сида. HMAC-SHA-256 с тем же ключом от строки режим:твой_сид:номер:попытка. Нумерация с 1, попытки с 0.");
        add(details,"p",r.table?"Первые 32 бита по модулю суммы весов. Неполный последний диапазон отбрасывается.":"Первые 48 бит делятся на 2⁴⁸. Выигрыш, если доля меньше шанса. Суммы в третях звезды.");
        add(details,"code",JSON.stringify(r));
      }
      setting(d,"vibrate");paint();
    }
    d.showModal();
  }
  function mount(el,box){
    el.querySelector(".game-tools")?.remove();
    const row=add(el,"div");row.className="game-tools";
    for(const k of box?["fast","fair","sound"]:["fast","sound","info","fair"]){
      const b=add(row,"button");b.type="button";b.dataset.gameTool=k;
      b.setAttribute("aria-label",labels[k]);b.title=labels[k];
      b.onclick=()=>k in settings?toggle(k):show(k,box);
    }
    paint();
  }
  window.GameTools={settings,enable,cue,tap,follow,mount,begin,finish,profile(el){
    if(!el||el.querySelector(".game-setting"))return;
    setting(el,"sound");setting(el,"vibrate");paint();
  }};
})();
