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
    if(folder==="redo"){
      img.src=matchMedia("(prefers-reduced-motion: reduce)").matches?"catalog_export/Resistance_Dog/models/Ghost_Rider.webp":"assets/icons/profile/ghost-rider.webp";
      box.append(img);
      return box;
    }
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
  async function compress(file){
    if(file.size>20971520||!file.type.startsWith("image/")||file.type.includes("svg"))throw Error();
    const image=new Image(),url=URL.createObjectURL(file);
    try{
      image.src=url;
      await image.decode();
      const canvas=make("canvas");
      for(const size of [1440,1080,800,540]){
        const ratio=Math.min(1,size/Math.max(image.naturalWidth,image.naturalHeight));
        canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
        canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
        canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
        const jpeg=canvas.toDataURL("image/jpeg",.82).split(",")[1];
        if(jpeg&&jpeg.length<=600000)return jpeg;
      }
      throw Error();
    }finally{URL.revokeObjectURL(url)}
  }
  function showPhoto(msg,id){
    const show=button("Загрузка…",async()=>{
      show.disabled=true;
      try{
        const {photo}=await window.ShadropBalance.request({action:"photo",message:id});
        const img=make("img");
        img.alt="Фото к заявке";
        img.src="data:image/jpeg;base64,"+photo;
        await img.decode();
        const list=msg.parentElement;
        if(!list)return;
        const stick=list.scrollHeight-list.scrollTop-list.clientHeight<60;
        show.replaceWith(img);
        reader?.observe(img);
        if(stick)list.scrollTop=list.scrollHeight;
      }catch{show.disabled=false;show.textContent="Загрузить ещё раз"}
    });
    msg.append(show);
    show.onclick();
  }
  function open(){
    layout();
    if(!chat.open)chat.showModal();
    view();
  }
  let reader;
  function view(ticket=null,create=false){
    clearInterval(timer);
    stop(chat);
    reader?.disconnect();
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
    let photo=null;
    const file=make("input"),preview=make("div"),clip=button("",()=>file.click());
    function clearPhoto(){
      photo=null;
      file.value="";
      preview.replaceChildren();
      body.required=true;
    }
    if(ticket){
      file.type="file";
      file.accept="image/*";
      file.hidden=true;
      preview.className="sd-preview";
      clip.className="sd-clip";
      clip.setAttribute("aria-label","Прикрепить фото");
      clip.innerHTML='<svg viewBox="0 0 24 24"><path d="M20 11 11 20a6 6 0 0 1-8-9l9-9a4 4 0 0 1 6 6L9 17a2 2 0 0 1-3-3l8-8"/></svg>';
      send.setAttribute("aria-label","Отправить");
      send.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>';
      form.append(file,clip);
      chat.append(preview);
      file.onchange=async()=>{
        const selected=file.files[0];
        if(!selected)return;
        clearPhoto();
        send.disabled=clip.disabled=true;
        err.textContent="";
        try{
          photo=await compress(selected);
          const img=make("img");
          img.alt="Выбранное фото";
          img.src="data:image/jpeg;base64,"+photo;
          const remove=button("×",clearPhoto);
          remove.setAttribute("aria-label","Убрать фото");
          preview.append(img,remove);
          body.required=false;
        }catch{err.textContent="Выбери другое фото до 20 МБ."}
        finally{clip.disabled=send.disabled=false}
      };
    }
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
        if(send.disabled||!photo&&!body.value.trim()||create&&!subject.value.trim())return;
        update({action:create?"new":"message",subject:subject.value.trim(),ticket,photo,body:body.value.trim()||"Фото"});
      };
    }else chat.append(button("Создать заявку",()=>view(null,true)));
    let last="",seq=0,seen=0;
    function markVisible(){
      if(!ticket||!chat.open||id!==version||document.hidden)return;
      const frame=list.getBoundingClientRect();
      let latest=seen;
      for(const row of list.querySelectorAll("[data-staff]")){
        const box=row.getBoundingClientRect();
        if(box.bottom>Math.max(0,frame.top)&&box.top<Math.min(innerHeight,frame.bottom)&&!row.querySelector("button"))
          latest=Math.max(latest,Number(row.dataset.staff));
      }
      if(latest===seen)return;
      const before=seen;
      seen=latest;
      window.ShadropBalance.request({action:"read",ticket,message:latest}).catch(()=>{if(seen===latest)seen=before});
    }
    if(ticket)reader=new IntersectionObserver(markVisible,{root:list});
    async function update(cmd){
      if(!chat.open||id!==version){clearInterval(timer);return}
      if(!cmd&&(document.hidden||send.disabled))return;
      if(cmd){send.disabled=clip.disabled=true;body.readOnly=true}
      const call=++seq;
      try{
        const data=await window.ShadropBalance.request(cmd||{action:"tickets",ticket});
        if(!chat.open||id!==version||call!==seq)return;
        err.textContent="";
        if(cmd&&create)return view();
        if(cmd){body.value="";clearPhoto()}
        const snapshot=JSON.stringify(data);
        if(snapshot===last)return markVisible();
        const bottom=!last||cmd||list.scrollHeight-list.scrollTop-list.clientHeight<50;
        last=snapshot;
        stop(chat);
        reader?.disconnect();
        list.replaceChildren();
        if(!ticket){
          if(!data.tickets.length){
            const center=make("div");
            center.className="sd-center";
            center.append(art(chat,"redo"),make("h2","Заявок пока нет"),make("p","Опиши проблему, и мы ответим здесь"));
            list.append(center);
          }
          for(const t of data.tickets){
            const row=button("",()=>view(t.id));
            row.dataset.status=t.status;
            row.append(make("small","#"+t.id+" • "+new Date(t.updated_at).toLocaleDateString("ru-RU")),make("span",statuses[t.status]),make("strong",t.subject));
            list.append(row);
          }
          return;
        }
        const t=data.tickets.find(t=>t.id===ticket);
        title.textContent="Заявка #"+ticket+" "+statuses[t.status];
        list.append(make("h3",t.subject));
        form.hidden=t.status==="closed";
        for(const m of data.messages){
          const msg=make("article");
          if(!m.staff)msg.className="mine";
          msg.append(make("small",(m.staff?"Поддержка":"Вы")+" · "+new Date(m.created_at).toLocaleString("ru-RU")),make("p",m.photo&&m.body==="Фото"?"":m.body));
          if(m.photo)showPhoto(msg,m.id);
          list.append(msg);
          if(m.staff){
            msg.dataset.staff=m.id;
            reader.observe(msg);
          }
        }
        if(bottom)list.scrollTop=list.scrollHeight;
        if(t.status==="closed")list.append(make("p","Заявка закрыта"));
      }catch(e){
        err.textContent=({slow:"Подожди несколько секунд.",limit:photo?"Лимит фото на сутки исчерпан.":"Уже открыто пять заявок.",closed:"Заявка закрыта."})[e.message]||"Ошибка связи. Попробуй ещё раз.";
      }finally{if(cmd){send.disabled=clip.disabled=false;body.readOnly=false}}
    }
    if(!create){
      update();
      timer=setInterval(()=>update(),10000);
    }
  }
  chat.addEventListener("close",()=>{if(!chat.open){reader?.disconnect();stop(chat);version++;clearInterval(timer)}});
  window.ShadropSupport=Object.freeze({open,lock});
})();
