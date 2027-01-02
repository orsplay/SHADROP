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
  // A soft impact followed by overlapping metallic coin transients.
  function winSound(){
    const bus=audio.createGain();
    bus.connect(audio.destination);
    const start=audio.currentTime;
    bus.gain.setValueAtTime(.32,start);
    bus.gain.exponentialRampToValueAtTime(.001,start+1.05);
    function ring(offset,hz,end,level,decay){
      const t=start+offset,osc=audio.createOscillator(),gain=audio.createGain();
      osc.frequency.setValueAtTime(hz,t);
      osc.frequency.exponentialRampToValueAtTime(end,t+Math.min(.08,decay));
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(level,t+.003);
      gain.gain.exponentialRampToValueAtTime(.0001,t+decay);
      osc.connect(gain).connect(bus);
      osc.start(t);osc.stop(t+decay);
    }
    ring(0,245,78,.62,.22);
    for(const [at,hz] of [[0,940],[.066,1590],[.12,1260],[.18,2050],[.223,1850],[.29,2410]]){
      ring(at,hz,hz*.995,.43,.48);
      ring(at,hz*2.39,hz*2.37,.13,.18);
      ring(at,hz*3.1,hz*3.08,.06,.052);
    }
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
      if(kind==="win")return winSound();
      const [from,to,time]=({tick:[1150,600,.028],start:[430,780,.09],stop:[350,190,.14]})[kind];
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
  // A single continuous engine. Pitch and air pressure follow flight time, not frame rate.
  let engine,noise;
  function rocketSound(mode,seconds=0,shift=false){
    if(!audio||audio.state!=="running"||!settings.sound||document.hidden)mode="off";
    if(engine&&mode!=="fly"){
      const old=engine;engine=null;
      const t=audio.currentTime;
      old.gain.gain.cancelScheduledValues(t);
      old.gain.gain.setTargetAtTime(0,t,.015);
      old.wind.stop(t+.08);old.motor.stop(t+.08);
    }
    if(mode==="off")return;
    try{
      const t=audio.currentTime;
      const thrust=1-Math.exp(-seconds/13);
      const warp=Math.min(1,Math.max(0,(seconds-14)/9));
      const surge=Math.sin(2.7*seconds+.072*seconds*seconds);
      const pitch=83+75*thrust+34*warp+surge*(4+6*thrust);
      const cutoff=620+830*thrust+740*warp+surge*230;
      // A short glassy ping marks a multiplier without revving the engine.
      if(shift){
        const hz=930+220*thrust;
        for(const [ratio,level,decay] of [[1,.083,.32],[2.43,.027,.13]]){
          const ping=audio.createOscillator(), envelope=audio.createGain();
          ping.frequency.setValueAtTime(hz*ratio*.76,t);
          ping.frequency.exponentialRampToValueAtTime(hz*ratio,t+.035);
          envelope.gain.setValueAtTime(0,t);
          envelope.gain.linearRampToValueAtTime(level,t+.006);
          envelope.gain.exponentialRampToValueAtTime(.0001,t+decay);
          ping.connect(envelope).connect(audio.destination);
          ping.start(t);ping.stop(t+decay);
        }
      }
      if(engine){
        const {motor,filter,gain,pan}=engine;
        if(t>=engine.hold){
          motor.frequency.setTargetAtTime(pitch,t,.11);
          filter.frequency.setTargetAtTime(cutoff,t,.1);
          gain.gain.setTargetAtTime(.089+.017*surge+.018*warp,t,.1);
        }
        pan?.pan.setTargetAtTime(.22*Math.sin(seconds*1.6),t,.18);
        return;
      }
      if(!noise){
        noise=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      }
      const blast=mode==="blast",launch=seconds<.45;
      const wind=audio.createBufferSource(),motor=audio.createOscillator();
      const gain=audio.createGain(),filter=audio.createBiquadFilter(),tone=audio.createGain();
      const pan=audio.createStereoPanner?.();
      wind.buffer=noise;wind.loop=!blast;
      wind.connect(filter).connect(gain);motor.connect(tone).connect(gain);
      if(pan)gain.connect(pan).connect(audio.destination);
      else gain.connect(audio.destination);
      filter.type="lowpass";filter.frequency.value=blast?2600:launch?360:cutoff;
      motor.type=blast?"sine":"triangle";
      tone.gain.value=blast ? .32 : .21;
      motor.frequency.value=blast?145:launch?46:pitch;
      gain.gain.value=0;
      wind.start();motor.start();
      if(blast){
        gain.gain.linearRampToValueAtTime(.48,t+.008);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.86);
        motor.frequency.exponentialRampToValueAtTime(34,t+.36);
        filter.frequency.exponentialRampToValueAtTime(110,t+.7);
        motor.stop(t+.9);wind.stop(t+.9);
      }else{
        if(launch){
          motor.frequency.exponentialRampToValueAtTime(148,t+.48);
          motor.frequency.exponentialRampToValueAtTime(90,t+.88);
          filter.frequency.exponentialRampToValueAtTime(2300,t+.34);
          filter.frequency.exponentialRampToValueAtTime(670,t+.88);
          gain.gain.linearRampToValueAtTime(.29,t+.1);
          gain.gain.exponentialRampToValueAtTime(.09,t+.88);
        }else gain.gain.linearRampToValueAtTime(.09,t+.12);
        engine={gain,filter,wind,motor,pan,hold:t+(launch ? .88 : .12)};
      }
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
      const record={played:Date.now(),...seed,serverSeed:data.serverSeed,scope:box?.id||"upgrade"};
      if(box){
        record.table=box.rewards.map(r=>[r.code,Math.round(r.weight*(box.free?10:1))]);
        record.results=data.prizes?.map(p=>p.code)||[data.offer];
      }else Object.assign(record,{stake:params.stake,target:params.target,won:data.won});
      if(record.serverSeed)checkRound(record);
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
    muted:"M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5",
    sound:"M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12",
    fair:"M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5z M8.5 12l2.4 2.4 4.8-5",
    close:"M6 6l12 12M6 18 18 6"
  };
  const labels={guide:"Как это работает",history:"Мои раунды",round:"Проверка раунда",fast:"Быстрая прокрутка",fair:"Честная игра",sound:"Звук",vibrate:"Вибрация",info:"Как играть"};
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
      if(k==="info"){b.textContent="?";continue}
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k==='sound'&&!settings.sound?'muted':k]+'"/></svg>';
    }
  }
  function toggle(k){
    settings[k]=!settings[k];save(k,settings[k]);paint();
    if(k==="vibrate")tap("start");
    if(k==="sound"&&settings.sound){enable();cue("tick")}
    if(k==="sound"&&!settings.sound)rocketSound("off");
  }
  function setting(el,k){
    const b=add(el,"button",labels[k]);
    b.className="game-setting";b.type="button";b.dataset.gameTool=k;b.onclick=()=>toggle(k);
  }
  function bindGrip(box){
    const grip=box.querySelector(".bn-grip");
    let pointer,startY,slide;
    grip.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||slide)return;
      pointer=e.pointerId;
      startY=e.clientY;
      grip.setPointerCapture(pointer);
    };
    grip.onpointermove=e=>{
      if(pointer===e.pointerId)box.style.transform="translateY("+Math.max(0,e.clientY-startY)+"px)";
    };
    grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=e=>{
      if(pointer!==e.pointerId)return;
      pointer=null;
      const close=e.type==="pointerup"&&e.clientY-startY>54;
      const from=box.style.transform;
      box.style.transform="";
      if(!from||matchMedia("(prefers-reduced-motion: reduce)").matches){
        if(close)box.close();
        return;
      }
      const end=close?innerHeight-box.getBoundingClientRect().top:0;
      slide=box.animate([{transform:from},{transform:"translateY("+end+"px)"}],{duration:170,easing:"ease-out"});
      slide.onfinish=()=>{
        slide=null;
        if(close)box.close();
      };
    };
    box.addEventListener("close",()=>{
      pointer=null;
      slide?.cancel();
      slide=null;
      box.style.transform="";
    });
  }
  function copyField(parent,label,value){
    const row=add(parent,"div");row.className="game-code";
    const code=add(row,"code",value);
    const copy=add(row,"button");
    copy.type="button";copy.setAttribute("aria-label","Скопировать · "+label);
    copy.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="4"/><path d="M5 16a3 3 0 0 1-2-3V6a3 3 0 0 1 3-3h7a3 3 0 0 1 3 2"/></svg>';
    const msg=add(row,"small");msg.role="status";
    let timer;
    copy.onclick=async()=>{
      clearTimeout(timer);
      try{
        await navigator.clipboard.writeText(value);
        msg.textContent="Скопировано";
      }catch{
        const selection=getSelection();
        selection.selectAllChildren(code);
        msg.textContent="Текст выделен. Скопируй его вручную.";
      }
      timer=setTimeout(()=>msg.textContent="",2200);
    };
  }
  function outcome(r){
    const box=window.SHADROP_CASES?.[r.scope];
    return r.results?r.results.map(code=>{
      const gift=box?.rewards.find(g=>g.code===code);
      return gift?.stars?window.ShadropWallet.label(gift.value):gift?.name||code;
    }).join(" · "):(r.won?"Выигрыш":"Проигрыш")+" · шанс "+(97.5*r.stake/r.target).toLocaleString("ru-RU",{maximumFractionDigits:2})+"%";
  }
  const checking=new Map();
  function checkRound(r){
    const user=account();
    const key=[user,r.scope,r.request,r.commitment].join(":");
    if(checking.has(key))return checking.get(key);
    const task=(async()=>{
      try{
        if(!await verify(r))return "Хеш или результат не совпадает";
        if(r.verified)return true;
        if(!user||account()!==user)return "Проверка недоступна";
        const reply=await window.ShadropBalance.request({action:"game_check",request:r.request,commitment:r.commitment});
        if(reply.verified)return true;
        return reply.missing?"Раунд не найден в профиле":"Сервер не подтвердил результат";
      }catch{return "Не удалось проверить раунд. При следующем открытии проверка повторится."}
    })().finally(()=>checking.delete(key));
    checking.set(key,task);
    return task;
  }
  const rocketCommits=new Map();
  async function checkFlight(r){
    const bytes=new TextEncoder().encode(r.seed);
    const digest=await crypto.subtle.digest("SHA-256",bytes);
    const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
    const raw=Math.ceil(98*4294967296/(4294967296-parseInt(r.seed.slice(0,8),16)));
    const prior=rocketCommits.get(r.id);
    if(hash!==r.commitment||(prior&&prior!==hash)||Math.max(100,Math.min(10000,raw))!==r.x||r.capped!==(raw>10000))return false;
    return prior?true:null;
  }
  const factor=r=>"×"+(r.x/100).toFixed(2).replace(".",",");
  function dataPanel(d,fields){
    const details=add(d,"details");
    add(details,"summary","Данные раунда");
    const panel=add(details,"section");
    for(const [label,value] of fields){
      if(value==null)continue;
      add(panel,"b",label);copyField(panel,label,String(value));
    }
    return details;
  }
  function proof(d,r,mark,flight=false){
    add(d,"p",(flight?"Ракета":roundName(r))+(r.id!=null?" · Раунд №"+r.id:""));
    add(d,"strong",flight?factor(r):outcome(r));
    if(r.played)add(d,"p",new Date(r.played).toLocaleString("ru-RU"));
    const status=add(d,"p");status.role="status";
    const retry=add(d,"button","Проверить раунд");retry.className="game-check primary-action";
    async function runCheck(manual){
      retry.disabled=true;
      retry.textContent="Проверяем…";
      status.classList.remove("checked");
      status.textContent="Сверяем хеш и результат…";
      try{
        const [result]=await Promise.all([
          flight?checkFlight(r):checkRound(r),
          manual?new Promise(resolve=>setTimeout(resolve,550)):null
        ]);
        const checked=result===true||(flight&&result===null);
        status.textContent=checked?"Проверен":result||"Данные не совпали";
        status.classList.toggle("checked",checked);
        if(checked)mark?.();
      }catch{status.textContent="Проверка недоступна"}
      finally{retry.disabled=false;retry.textContent="Проверить ещё раз"}
    }
    retry.onclick=()=>runCheck(true);
    runCheck(false);
    const details=dataPanel(d,[["Раунд",r.id],["Хеш до ставки",r.commitment],["Сид сервера",flight?r.seed:r.serverSeed],...(flight?[]:[["Твой сид",r.request],["Режим",r.scope]])]);
    if(flight){
      if(!rocketCommits.has(r.id))add(details,"p","Хеш до старта на этом устройстве не сохранён. Проверяем данные из истории.");
      add(details,"p","Сверяем SHA-256 сида с хешем. Первые 8 знаков сида читаем как шестнадцатеричное число и делим на 2³². Затем 98 делим на единицу минус полученную долю и округляем вверх. Это сотые доли множителя. Ниже ×1 — мгновенный взрыв, выше ×100 — автовывод.");
      return;
    }
    add(details,"p","SHA-256 от байтов сида. HMAC-SHA-256 с тем же ключом от строки режим:твой_сид:номер:попытка. Нумерация с 1, попытки с 0.");
    add(details,"p",r.table?"Первые 32 бита по модулю суммы весов. Неполный последний диапазон отбрасывается.":"Первые 48 бит делятся на 2⁴⁸. Выигрыш, если доля меньше шанса. Суммы в третях звезды.");
    copyField(details,"Данные раунда",JSON.stringify(r));
  }
  function roundName(r){
    return r.scope==="upgrade"?"Апгрейд":window.SHADROP_CASES?.[r.scope]?.name||r.scope;
  }
  function history(d){
    const user=account();
    const list=add(d,"div");list.className="game-rounds";
    let queue=Promise.resolve();
    const draw=(parent,r,flight)=>{
      const b=add(parent,"button");
      b.className="game-round";
      const icon=add(b,"img");
      icon.alt="";icon.loading="lazy";
      icon.src=flight?"assets/icons/games/redo-rocket.webp":window.SHADROP_CASES?.[r.scope]?.image||"assets/icons/light/games/upgrade.webp";
      add(b,"strong",flight?"Ракета · №"+r.id:roundName(r));
      add(b,"small",(flight?factor(r)+" · ":"")+new Date(r.played).toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"}));
      const badge=add(b,"span");
      const paintStatus=()=>{
        badge.textContent=r.verified?"Проверен":"Не проверен";
        badge.classList.toggle("checked",!!r.verified);
      };
      paintStatus();
      const mark=()=>{r.verified=true;paintStatus()};
      b.onclick=()=>show("round",null,r,mark,flight);
      if(!r.verified)queue=queue.then(async()=>{
        if(!d.closest("dialog")?.open||r.verified||account()!==user)return;
        badge.textContent="Проверяем…";
        if(flight){
          const ok=await checkFlight(r).catch(()=>false);
          if(ok===true||ok===null)mark();else paintStatus();
        }else if(await checkRound(r)===true)mark();
        else paintStatus();
      });
    };
    const more=add(d,"button","Показать ещё");more.className="game-history-link";
    // Each endpoint returns one extra record to signal another page.
    const sources=[
      {query:{action:"game_history"},limit:10,rows:[]},
      {query:{action:"rocket",mode:"history"},limit:24,rows:[],flight:true}
    ];
    async function fill(source){
      if(source.done||source.rows.length>=10)return;
      const data=await window.ShadropBalance.request({...source.query,before:source.before});
      const rows=source.flight?data.history:data.games;
      const page=rows.slice(0,source.limit);
      source.rows.push(...page.filter(r=>!source.flight||r.mine===true));
      source.before=page.at(-1)?.id;
      source.done=rows.length<=source.limit;
    }
    more.onclick=async()=>{
      more.disabled=true;more.textContent="Загружаем…";
      try{
        const results=await Promise.allSettled(sources.map(fill));
        if(!d.isConnected||account()!==user)return;
        if(results.some(res=>res.status==="rejected"))throw Error();
        for(let i=0;i<10;i++){
          const [games,flights]=sources;
          const source=!games.rows.length||flights.rows.length&&Date.parse(flights.rows[0].played)>Date.parse(games.rows[0].played)?flights:games;
          const r=source.rows.shift();
          if(!r)break;
          if(!source.flight)try{
            const local=JSON.parse(get(storeKey({id:r.scope})));
            if(local&&local.request===r.request)r.commitment=local.commitment;
          }catch{}
          draw(list,r,!!source.flight);
        }
        if(!list.childElementCount)add(list,"p","Здесь появятся твои завершённые раунды.");
        more.hidden=sources.every(source=>source.done&&!source.rows.length);
        more.textContent="Показать ещё";
      }catch{more.textContent="Повторить загрузку"}
      finally{more.disabled=false}
    };
    if(!user){more.remove();add(list,"p","Войди в аккаунт");return}
    more.click();
  }
  function sheet(label){
    const d=add(document.body,"dialog");
    d.className="bn-dialog game-help";d.setAttribute("aria-label",label);
    add(d,"div").className="bn-grip";
    bindGrip(d);
    const title=add(d,"h2",label);title.tabIndex=-1;title.autofocus=true;
    const close=add(d,"button");
    close.className="bn-close";
    close.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths.close+'"/></svg>';
    close.setAttribute("aria-label","Закрыть");
    close.onclick=()=>d.close();
    d.onclose=()=>d.remove();
    d.onclick=e=>{if(e.target!==d)return;
      const rect=d.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close();
    };
    return d;
  }
  function rules(mode){
    const d=sheet(labels.info);
    const rows=mode==="rocket"?[
      ["До старта","За 10 секунд поставь сумму или один подарок. Лимит от 1 до 1 000 звёзд. До взлёта ставку можно отменить и поставить заново."],
      ["В полёте","Нажми «Забрать» до взрыва. Сервер учитывает время обработки запроса. При совпадении с точкой взрыва ставка проигрывает."],
      ["Следующий раунд","Во время полёта можно заранее поставить на следующий. Сумма или подарок резервируются сразу. Ставка сохранится после выхода, до взлёта её можно убрать."],
      ["Автовывод","Работает и с закрытым приложением. Если ракета проходит ×100, сервер забирает выигрыш автоматически."],
      ["Выигрыш","За подарок возвращаем сам подарок и разницу на баланс. Зачисляем третями звезды, остаток переносим на следующую выплату. Теоретический RTP 98%."]
    ]:mode==="upgrade"?[
        ["Мой подарок","Выбери один или несколько подарков либо сумму с баланса. Совместить их нельзя."],
        ["Хочу получить","Сначала выбран ближайший подарок дороже ставки. Чтобы выбрать деньги, нажми «На» со значком валюты в ленте."],
        ["Шанс","Стоимость ставки ÷ стоимость цели × 97,5 %. При проигрыше ставка сгорает. Молния ускоряет только анимацию."]
      ]:[
      ["Открытие","Выбери количество кейсов и проверь общую стоимость. Молния ускоряет только прокрутку."],
      ["Призы","Нажми на карточку, чтобы посмотреть шанс выпадения. В каждом кейсе выпадает один приз."],
      ["Получение","После прокрутки деньги поступят на баланс, подарки — в инвентарь. В NFT-кейсе для получения приза нужно выполнить условия приглашения друзей."]
    ];
    for(const [name,desc] of rows){
      const section=add(d,"section");
      add(section,"b",name);add(section,"p",desc);
    }
    d.showModal();return d;
  }
  async function latestFlight(d){
    const user=account();
    const label=add(d,"p",user?"Загружаем последний полёт…":"Войди, чтобы посмотреть свои раунды.");
    if(!user)return;
    try{
      const data=await window.ShadropBalance.request({action:"rocket",mode:"history"});
      if(!d.isConnected||account()!==user)return;
      const last=data.history.find(r=>r.mine===true);
      if(!last){label.textContent="Здесь появится твой первый завершённый полёт.";return}
      label.remove();
      proof(d,last,null,true);
    }catch{label.textContent="Не удалось загрузить последний полёт."}
  }
  function show(k,box,record,mark,flight=false,active=[]){
    if(k==="info")return rules(box?"case":"upgrade");
    const d=sheet(k==="round"?labels.fair:labels[k]);
    if(k==="history"){
      history(d);
    }else{
      const help=add(d,"button","?");
      help.className="bn-help";help.setAttribute("aria-label",labels.guide);
      help.onclick=()=>{
        const guide=sheet(labels.guide);
        for(const text of ["Скопируй хеш до старта. Он позволяет проверить, что сид сервера остался прежним.","В «Ракете» множитель зависит от сида сервера. В кейсах и апгрейде дополнительно используется твой сид.","Открой свой раунд. Проверка запустится автоматически. В данных раунда можно скопировать значения и сверить хеш."])add(guide,"section",text);
        guide.showModal();
      };
      if(record)proof(d,record,mark,flight);
      else if(flight){
        for(const r of active){
          add(d,"p","Ракета · Раунд №"+r.rid);
          const details=dataPanel(d,[["Раунд",r.rid],["Хеш до ставки",r.commitment]]);
          details.open=true;
        }
        if(!active.length)latestFlight(add(d,"div"));
      }else if(box===undefined){
        add(d,"p","Выбери раунд из истории. Хеш и результат проверим автоматически.");
      }else{
        const next=add(d,"section");
        add(next,"strong",box?"Хеш следующего раунда":"Хеш следующего апгрейда");
        const hint=add(next,"p",account()?"Загружаем…":"Войди в аккаунт");
        if(account())prepare(box).then(hash=>{
          hint.remove();copyField(next,"Хеш следующего раунда",hash);
        }).catch(()=>hint.textContent="Не удалось загрузить хеш");
      }
      if(!record||(flight&&!mark)){
        const link=add(d,"button","Мои раунды");link.className="game-history-link";
        link.onclick=()=>show("history");
      }
    }
    d.showModal();return d;
  }
  function mount(el,box,tools=box?["fast","info","fair","sound"]:["fast","sound","info","fair"]){
    el.querySelector(".game-tools")?.remove();
    const row=add(el,"div");row.className="game-tools";
    for(const k of tools){
      const b=add(row,"button");b.type="button";b.dataset.gameTool=k;
      b.setAttribute("aria-label",labels[k]);b.title=labels[k];
      if(k in settings)b.onclick=()=>toggle(k);
      else{
        b.setAttribute("aria-haspopup","dialog");
        b.onclick=()=>highlight(b,show(k,box));
      }
    }
    paint();
  }
  function highlight(button,panel){
    button.setAttribute("aria-expanded","true");
    panel.addEventListener("close",()=>button.setAttribute("aria-expanded","false"),{once:true});
  }
  window.GameTools={highlight,rules,rocketCommits,rocketFair:(record,active)=>show(record?"round":"fair",null,record,null,true,active),rocketSound,sheet,copyField,openFair:()=>show("fair"),bindGrip,settings,enable,cue,tap,follow,mount,begin,finish,profile(el){
    if(!el||el.querySelector(".game-setting"))return;
    setting(el,"sound");setting(el,"vibrate");paint();
  }};
})();
