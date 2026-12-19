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
  gate.oncancel=e=>e.preventDefault();
  function lock(data){
    if(!data.expired&&!data.blocked&&!data.maintenance){gate.close();return}
    const title=data.expired?"Сеанс завершён":data.blocked?"Аккаунт заблокирован":"Технический перерыв";
    gate.replaceChildren(make("h2",title),make("p",data.expired?"Заново открой SHADROP в Telegram.":data.blocked?data.reason:data.notice));
    if(!data.expired)gate.append(button("Поддержка",open));
    if(data.expired)chat.close();
    if(!gate.open){
      const reopen=chat.open&&!data.expired;
      if(reopen)chat.close();
      gate.showModal();
      if(reopen)chat.showModal();
    }
  }
  let timer,version=0;
  function open(){
    if(!chat.open)chat.showModal();
    view();
  }
  function view(ticket=null,create=false){
    clearInterval(timer);
    const id=++version;
    const title=make("h2",create?"Новая заявка":ticket?"Заявка №"+ticket:"Поддержка");
    const header=make("header"),list=make("section"),err=make("small");
    err.role="alert";
    if(ticket||create)header.append(button("‹ Назад",()=>view()));
    header.append(title,button("Закрыть",()=>chat.close()));
    chat.replaceChildren(header,list,err);
    const form=make("form"),subject=make("input"),body=make("textarea"),send=make("button","Отправить");
    if(ticket||create){
      if(create){
        subject.placeholder="Тема";
        subject.maxLength=100;
        subject.required=true;
        form.append(subject);
      }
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
        if(cmd&&create)return view(data.ticket);
        if(cmd)body.value="";
        const snapshot=JSON.stringify(data);
        if(snapshot===last)return;
        const bottom=!last||cmd||list.scrollHeight-list.scrollTop-list.clientHeight<50;
        last=snapshot;
        list.replaceChildren();
        if(!ticket){
          if(!data.tickets.length)list.append(make("p","Заявок пока нет"));
          for(const t of data.tickets)list.append(button("#"+t.id+" · "+statuses[t.status]+"\n"+t.subject,()=>view(t.id)));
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
      }catch(e){
        err.textContent=({slow:"Подожди несколько секунд.",limit:"Уже открыто пять заявок.",closed:"Заявка закрыта."})[e.message]||"Ошибка связи. Попробуй ещё раз.";
      }finally{if(cmd)send.disabled=false}
    }
    if(!create){
      update();
      timer=setInterval(()=>update(),10000);
    }
  }
  chat.addEventListener("close",()=>{if(!chat.open){version++;clearInterval(timer)}});
  window.ShadropSupport=Object.freeze({open,lock});
})();
