(() => {
  const slides=[
    ["Loot_Bag","Шаг 1 из 3","Открой Telegram","Нажми «Пополнить» под историей. Откроется чат с @shadropgift.","#ffda56"],
    ["Fine_Pen","Шаг 2 из 3","Выбери подарок","В своём профиле Telegram открой «Подарки». Выбери NFT с номером и нажми «Передать».","#ffda56"],
    ["Precious_Peach","Шаг 3 из 3","Подтверди передачу","Передай NFT пользователю @shadropgift с аккаунта, через который входишь в SHADROP.","#ffda56"],
    ["Plush_Pepe","После передачи","Проверь инвентарь","После проверки NFT появится в профиле SHADROP. Чтобы получить звёзды на баланс, продай подарок.","#62efbe"],
    ["Gift_5170233102089322756","Не подходят","Обычные подарки","Принимаем только коллекционные подарки Telegram с уникальным номером и моделью.","#ff939d"],
    ["Swiss_Watch","Не подходят","Переводы через TON","Передавай подарок внутри Telegram. Перевод на TON-кошелёк не попадёт в инвентарь.","#ff939d"]
  ];
  let stop=()=>{};
  const cache=new Map();
  const redoPath="catalog_export/Resistance_Dog/models/Ghost_Rider.tgs";
  async function animation(folder){
    if(!cache.has(folder))cache.set(folder,fetch(folder==="redo"?redoPath:folder==="cross"?"assets/icons/cross-motion.json":"catalog_export/"+folder+"/base.tgs").then(async r=>{
      if(!r.ok)throw Error("TGS unavailable");
      const data=new Uint8Array(await r.arrayBuffer());
      return data[0]===31?new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).text():new TextDecoder().decode(data);
    }).catch(error=>{cache.delete(folder);throw error;}));
    return JSON.parse(await cache.get(folder));
  }
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const visibility=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const redo=entry.target;
      redo.visible=entry.isIntersecting;
      redo.sync();
    }
  });
  customElements.define("sd-redo",class extends HTMLElement {
    connectedCallback(){
      this.replaceChildren();
      this.classList.remove("playing");
      visibility.observe(this);
      document.addEventListener("visibilitychange",this);
      motion.addEventListener("change",this);
    }
    disconnectedCallback(){
      visibility.unobserve(this);
      document.removeEventListener("visibilitychange",this);
      motion.removeEventListener("change",this);
      this.visible=false;
      this.player?.destroy();
      this.player=null;
    }
    handleEvent(){this.sync();}
    async sync(){
      if(!this.isConnected||!this.visible||document.hidden||motion.matches){
        this.player?.pause();
        return;
      }
      if(this.player)return this.player.play();
      if(this.loading)return;
      this.loading=true;
      try{
        const data=await animation("redo");
        if(!window.lottie&&document.readyState!=="complete"){
          await new Promise(resolve=>window.addEventListener("load",resolve,{once:true}));
        }
        if(!window.lottie||!this.isConnected||!this.visible||document.hidden||motion.matches)return;
        this.player=window.lottie.loadAnimation({container:this,renderer:"svg",animationData:data,loop:true,autoplay:true});
        this.player.setSubframe(false);
        this.classList.add("playing");
      }catch{
        this.replaceChildren();
      }finally{this.loading=false;}
    }
  });
  function render(root){
    stop();
    const get=sel=>root.querySelector(sel);
    const stage=get(".story"),art=get(".story-art");
    const bars=[...root.querySelectorAll(".story-track i")];
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let index=0,frame,player,cross,elapsed=0,previous=0,holding=false,serial=0;
    function sync(){
      const frozen=reduced||holding||document.hidden;
      cancelAnimationFrame(frame);
      if(frozen){player?.pause();cross?.pause();return;}
      player?.play();cross?.play();
      previous=performance.now();
      frame=requestAnimationFrame(tick);
    }
    function tick(now){
      elapsed+=Math.max(0,now-previous);
      previous=now;
      const progress=Math.min(1,elapsed/6000);
      bars[index].style.transform="scaleX("+progress+")";
      if(progress<1)frame=requestAnimationFrame(tick);
      else show(index+1);
    }
    function show(i){
      const direction=Math.sign(i-index);
      const panel=get(".story-panel");
      if(!reduced && direction){
        panel.getAnimations().forEach(a=>a.cancel());
        panel.animate([{opacity:0,transform:"translateX("+direction*56+"px)"},{opacity:1,transform:"translateX(0)"}],
          {duration:310,easing:"cubic-bezier(.2,.72,.24,1)"});
      }
      index=(i+slides.length)%slides.length;
      const [folder,tag,title,body,color]=slides[index];
      const id=++serial;
      elapsed=0;
      player?.destroy();player=null;cross?.destroy();cross=null;
      stage.style.setProperty("--accent",color);
      stage.style.setProperty("--rays",["255 118 18","92 165 255","255 142 90","55 240 113","255 190 0","255 222 20"][index]);
      bars.forEach((b,j)=>b.style.transform="scaleX("+(j<index?1:0)+")");
      get(".story-tag").textContent=tag;
      get("h3").textContent=title;
      get(".story-body").textContent=body;
      const image=new Image();
      image.src="catalog_export/"+folder+"/base.webp";image.alt="";
      if(folder.startsWith("Gift_")){
        const group=document.createElement("div");
        group.className="story-regular pf-nfts";
        // Rocket, bear, gift box, rose and heart from the regular gift catalog.
        for(const giftId of ["5170564780938756245","5170233102089322756","5170250947678437525","5168103777563050263","5170145012310081615"]){
          const item=new Image();
          item.src="catalog_export/Gift_"+giftId+"/base.webp";
          item.alt="";
          group.append(item);
        }
        art.replaceChildren(group);
      }else art.replaceChildren(image);
      if(color==="#ff939d"){
        const mark=document.createElement("aside");
        mark.className="story-cross";
        mark.textContent="×";
        art.append(mark);
        if(!reduced && window.lottie)animation("cross").then(data=>{
          if(id!==serial)return;
          mark.replaceChildren();
          cross=lottie.loadAnimation({container:mark,renderer:"svg",animationData:data,loop:true,autoplay:false});
          sync();
        }).catch(()=>{mark.textContent="×";});
      }
      sync();
      if(!folder.startsWith("Gift_") && !reduced && window.lottie)animation(folder).then(data=>{
        if(id!==serial)return;
        const el=document.createElement("div");
        art.append(el);
        player=lottie.loadAnimation({container:el,renderer:"svg",animationData:data,loop:true,autoplay:false});
        if(el.querySelector("svg"))image.hidden=true;
        sync();
      }).catch(()=>{if(id===serial)image.hidden=false;});
    }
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
      ++serial;cancelAnimationFrame(frame);player?.destroy();cross?.destroy();art.replaceChildren();
      document.removeEventListener("visibilitychange",sync);
      touch.onpointerdown=touch.onpointerup=touch.onpointercancel=root.onkeydown=null;
      get(".story-prev").onclick=get(".story-next").onclick=null;
      stop=()=>{};
    };
    show(0);
  }
  window.ShadropStories={animation,
    stop:()=>stop(),render,
    template:`
      <div class="story" aria-label="Как внести подарок">
        <div class="story-track">${slides.map(()=>"<span><i></i></span>").join("")}</div>
        <div class="story-panel"><div class="story-tools"><span class="story-tag"></span></div>
        <div class="story-art" aria-hidden="true"></div>
        <div class="story-copy"><h3></h3><div class="story-body"></div></div>
        </div>
        <div class="story-touch" aria-hidden="true"></div>
        <button type="button" class="story-prev" aria-label="Назад по историям">‹</button>
        <button type="button" class="story-next" aria-label="Следующая история">›</button>
      </div>
    `
  };
})();
