(() => {
  const slides=[
    ["Plush_Pepe","Подходят","Коллекционные NFT","Проверь, что у подарка есть номер и модель. Подходят NFT из инвентаря Telegram.","#62efbe"],
    ["Gift_5170233102089322756","Не подходят","Обычные подарки","Мишки, розы и другие подарки за звёзды без коллекционного номера не принимаются.","#ff939d"],
    ["Swiss_Watch","Не подходят","Переводы через TON","Не отправляй NFT на адрес TON-кошелька. Перевод через блокчейн не попадёт в инвентарь SHADROP.","#ff939d"],
    ["Loot_Bag","Как внести","Через Telegram","Сначала напиши @shadropgift и дождись инструкции. После зачисления продай подарок в инвентаре, чтобы пополнить баланс.","#ffda56"]
  ];
  let stop=()=>{};
  const cache=new Map();
  async function animation(folder){
    if(!cache.has(folder))cache.set(folder,fetch("catalog_export/"+folder+"/base.tgs").then(async r=>{
      if(!r.ok)throw Error("TGS unavailable");
      const data=new Uint8Array(await r.arrayBuffer());
      return data[0]===31?new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).text():new TextDecoder().decode(data);
    }).catch(error=>{cache.delete(folder);throw error;}));
    return JSON.parse(await cache.get(folder));
  }
  function render(root){
    stop();
    const get=sel=>root.querySelector(sel);
    const stage=get(".story"),art=get(".story-art"),pause=get(".story-pause");
    const bars=[...root.querySelectorAll(".story-track i")];
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let index=0,frame,player,elapsed=0,previous=0,paused=reduced,holding=false,ended=false,serial=0;
    function sync(){
      const frozen=paused||holding||document.hidden||ended;
      cancelAnimationFrame(frame);
      pause.textContent=ended?"↻":paused?"▶":"Ⅱ";
      pause.setAttribute("aria-label",ended?"Смотреть заново":paused?"Продолжить":"Пауза");
      if(frozen){player?.pause();return;}
      player?.play();
      previous=performance.now();
      frame=requestAnimationFrame(tick);
    }
    function tick(now){
      elapsed+=Math.max(0,now-previous);
      previous=now;
      const progress=Math.min(1,elapsed/8000);
      bars[index].style.transform="scaleX("+progress+")";
      if(progress<1)frame=requestAnimationFrame(tick);
      else if(index<slides.length-1)show(index+1);
      else {ended=true;sync();}
    }
    function show(i){
      index=(i+slides.length)%slides.length;
      const [folder,tag,title,body,color]=slides[index];
      const id=++serial;
      ended=false;elapsed=0;
      player?.destroy();player=null;
      stage.style.setProperty("--accent",color);
      bars.forEach((b,j)=>b.style.transform="scaleX("+(j<index?1:0)+")");
      get(".story-tag").textContent=tag;
      get("h3").textContent=title;
      get(".story-body").textContent=body;
      const image=new Image();
      image.src="catalog_export/"+folder+"/base.webp";image.alt="";
      art.replaceChildren(image);
      sync();
      if(!reduced && window.lottie)animation(folder).then(data=>{
        if(id!==serial)return;
        const el=document.createElement("div");
        art.append(el);
        player=lottie.loadAnimation({container:el,renderer:"svg",animationData:data,loop:true,autoplay:false});
        if(el.querySelector("svg"))image.hidden=true;
        sync();
      }).catch(()=>{if(id===serial)image.hidden=false;});
    }
    const toggle=()=>{if(ended){paused=false;show(0);}else{paused=!paused;sync();}};
    pause.onclick=toggle;
    let start;
    const touch=get(".story-touch");
    touch.onpointerdown=e=>{
      start={x:e.clientX,time:performance.now()};
      touch.setPointerCapture(e.pointerId);
      holding=true;sync();
    };
    touch.onpointerup=e=>{
      if(!start)return;
      const dx=e.clientX-start.x;
      holding=false;
      if(Math.abs(dx)>32)show(index+(dx<0?1:-1));
      else if(performance.now()-start.time<320)show(index+(e.clientX<stage.getBoundingClientRect().left+stage.clientWidth*.38?-1:1));
      else sync();
      start=null;
    };
    touch.onpointercancel=()=>{start=null;holding=false;sync();};
    get(".story-prev").onclick=()=>show(index-1);
    get(".story-next").onclick=()=>show(index+1);
    root.onkeydown=e=>{
      if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();show(index+(e.key==="ArrowLeft"?-1:1));}
    };
    document.addEventListener("visibilitychange",sync);
    stop=()=>{
      ++serial;cancelAnimationFrame(frame);player?.destroy();art.replaceChildren();
      document.removeEventListener("visibilitychange",sync);
      touch.onpointerdown=touch.onpointerup=touch.onpointercancel=root.onkeydown=pause.onclick=null;
      get(".story-prev").onclick=get(".story-next").onclick=null;
      stop=()=>{};
    };
    show(0);
  }
  window.ShadropStories={
    stop:()=>stop(),render,
    template:`<section class="wc-deposit" hidden>
      <div class="story" aria-label="Как внести подарок">
        <div class="story-track">${slides.map(()=>"<span><i></i></span>").join("")}</div>
        <div class="story-tools"><span class="story-tag"></span><button type="button" class="story-pause"></button></div>
        <div class="story-art" aria-hidden="true"></div>
        <div class="story-copy"><h3></h3><div class="story-body"></div></div>
        <div class="story-touch" aria-hidden="true"></div>
        <button type="button" class="story-prev" aria-label="Назад по историям">‹</button>
        <button type="button" class="story-next" aria-label="Следующая история">›</button>
      </div>
    </section>`
  };
})();
