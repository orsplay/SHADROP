(() => {
  "use strict";
  const statuses={open:"Открыта",progress:"В работе",waiting:"Ждём ответа",closed:"Закрыта"};
  function make(tag,text){
    const node=document.createElement(tag);
    if(text!=null)node.textContent=text;
    return node;
  }
  function button(label,fn){
    const b=make("button",label);
    b.type="button";
    b.onclick=fn;
    return b;
  }
  function dialog(){
    const d=make("dialog");
    d.className="sd-help";
    document.body.append(d);
    return d;
  }
  const gate=dialog(), chat=dialog();
  gate.classList.add("sd-gate");
  chat.classList.add("sd-support");
  const bar=document.querySelector(".topbar");
  function layout(){
    const rect=bar.getBoundingClientRect();
    const top=Math.max(0,rect.bottom);
    document.body.style.setProperty("--sd-cover",top+"px");
    for(const d of [gate,chat]){
      d.style.setProperty("--bar-end",top+"px");
      d.style.setProperty("--help-width",(rect.width||380)+"px");
    }
  }
  new ResizeObserver(layout).observe(bar);
  window.addEventListener("resize",layout);
  const animations=new Map();
  function stop(d){
    animations.get(d)?.destroy();
    animations.delete(d);
  }
  function art(d,folder){
    stop(d);
    const box=make("div"),img=make("img");
    box.className="sd-mascot";
    box.setAttribute("aria-hidden","true");
    img.alt="";
    img.src="catalog_export/"+folder+"/base.webp";
    box.append(img);
    async function animate(){
      if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
      if(document.readyState!=="complete")await new Promise(r=>window.addEventListener("load",r,{once:true}));
      if(!window.lottie||!box.isConnected||!d.open)return;
      const data=await window.ShadropStories.animation(folder);
      if(!box.isConnected||!d.open)return;
      const player=window.lottie.loadAnimation({container:box,renderer:"svg",animationData:data,loop:true,autoplay:true});
      animations.set(d,player);
      player.addEventListener("DOMLoaded",()=>img.remove());
    }
    queueMicrotask(()=>animate().catch(()=>{}));
    return box;
  }
  gate.oncancel=e=>e.preventDefault();
  let gateKey="";
  function lock(data){
    if(!data.expired&&!data.blocked&&!data.maintenance){
      gateKey="";
      stop(gate);
      gate.close();
      return;
    }
    const title=data.expired?"Сеанс завершён":data.blocked?"Вы заблокированы":"Технический перерыв";
    const note=data.expired?"Заново открой SHADROP в Telegram.":data.blocked?"Причина: "+(data.reason||"не указана"):data.notice;
    if(gate.open&&gateKey===title+note)return;
    gateKey=title+note;
    const center=make("div");
    center.className="sd-center";
    center.append(art(gate,"Scared_Cat"),make("h2",title),make("p",note));
    if(!data.expired)center.append(button("Написать в поддержку",open));
    gate.replaceChildren(center);
    if(data.expired)chat.close();
    if(!gate.open){
      layout();
      const reopen=chat.open&&!data.expired;
      if(reopen)chat.close();
      gate.showModal();
      if(reopen)chat.showModal();
    }
  }
  let timer,version=0,back;
  chat.oncancel=e=>{e.preventDefault();back()};
  function open(){
    layout();
    if(!chat.open)chat.showModal();
    view();
  }
  function view(ticket=null,create=false){
    clearInterval(timer);
    stop(chat);
    chat.dataset.mode=create?"new":ticket?"thread":"list";
    const id=++version;
    const title=make("h2",create?"Новая заявка":ticket?"Заявка №"+ticket:"Поддержка");
    const header=make("header"),list=make("section"),err=make("small");
    err.role="alert";
    back=()=>ticket||create?view():chat.close();
    const arrow=button("",back);
    arrow.setAttribute("aria-label","Назад");
    arrow.innerHTML='<svg class="pf-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>';
    header.append(arrow,title);
    chat.setAttribute("aria-label",title.textContent);
    chat.replaceChildren(header,list,err);
    const form=make("form"),subject=make("input"),body=make("textarea"),send=make("button","Отправить");
    if(ticket||create){
      if(create){
        subject.setAttribute("aria-label","Тема");
        subject.placeholder="Тема";
        subject.maxLength=100;
        subject.required=true;
        form.append(subject);
      }
      body.setAttribute("aria-label","Сообщение");
      body.placeholder="Сообщение";
      body.maxLength=2000;
      body.required=true;
      form.append(body,send);
      chat.append(form);
      form.onsubmit=e=>{
        e.preventDefault();
        if(!body.value.trim()||create&&!subject.value.trim())return;
        update({action:create?"new":"message",subject:subject.value.trim(),ticket,body:body.value.trim()});
      };
    }else chat.append(button("Создать заявку",()=>view(null,true)));
    let last="",seq=0;
    async function update(cmd){
      if(!chat.open||id!==version){clearInterval(timer);return}
      if(!cmd&&(document.hidden||send.disabled))return;
      if(cmd)send.disabled=true;
      const call=++seq;
      try{
        const data=await window.ShadropBalance.request(cmd||{action:"tickets",ticket});
        if(!chat.open||id!==version||call!==seq)return;
        err.textContent="";
        if(cmd&&create)return view();
        if(cmd)body.value="";
        const snapshot=JSON.stringify(data);
        if(snapshot===last)return;
        const bottom=!last||cmd||list.scrollHeight-list.scrollTop-list.clientHeight<50;
        last=snapshot;
        stop(chat);
        list.replaceChildren();
        if(!ticket){
          if(!data.tickets.length){
            const center=make("div");
            center.className="sd-center";
            center.append(art(chat,"Toy_Bear"),make("h2","Заявок пока нет"),make("p","Опиши проблему, и мы ответим здесь"));
            list.append(center);
          }
          for(const t of data.tickets){
            const row=button("",()=>view(t.id));
            row.dataset.status=t.status;
            row.append(make("small","#"+t.id+" · "+new Date(t.updated_at).toLocaleDateString("ru-RU")),make("span",statuses[t.status]),make("strong",t.subject));
            list.append(row);
          }
          return;
        }
        const t=data.tickets.find(t=>t.id===ticket);
        title.textContent="#"+ticket+" · "+statuses[t.status];
        list.append(make("h3",t.subject));
        form.hidden=t.status==="closed";
        for(const m of data.messages){
          const msg=make("article");
          if(!m.staff)msg.className="mine";
          msg.append(make("small",(m.staff?"Поддержка":"Вы")+" · "+new Date(m.created_at).toLocaleString("ru-RU")),make("p",m.body));
          list.append(msg);
        }
        if(bottom)list.scrollTop=list.scrollHeight;
        if(t.status==="closed")list.append(make("p","Заявка закрыта"));
      }catch(e){
        err.textContent=({slow:"Подожди несколько секунд.",limit:"Уже открыто пять заявок.",closed:"Заявка закрыта."})[e.message]||"Ошибка связи. Попробуй ещё раз.";
      }finally{if(cmd)send.disabled=false}
    }
    if(!create){
      update();
      timer=setInterval(()=>update(),10000);
    }
  }
  chat.addEventListener("close",()=>{if(!chat.open){stop(chat);version++;clearInterval(timer)}});
  window.ShadropSupport=Object.freeze({open,lock});
})();
