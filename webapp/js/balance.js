/* ========================================
   SHADROP — BALANCE SYSTEM
   ======================================== */

(function () {
    "use strict";

    const STAR_RATE = 0.016;

    let balance = 0, rules = Object.freeze({});

    /* ===== TON → STARS ===== */

    function tonToStars(ton) {

        if (
            typeof ton !== "number" ||
            !Number.isFinite(ton) ||
            ton < 0
        ) {
            return null;
        }

        return Math.ceil(
            Math.round(ton * 1e9) /
            Math.round(STAR_RATE * 1e9)
        );
    }

    /* ===== STARS → TON ===== */

    function starsToTon(stars) {

        if (
            typeof stars !== "number" ||
            !Number.isFinite(stars) ||
            stars < 0
        ) {
            return null;
        }

        return Number(
            (stars * STAR_RATE).toFixed(9)
        );
    }


    let user = null;
    const endpoint = "https://reofdidwevzyzxnemwuh.supabase.co/functions/v1/shadrop-player";
    function renderBalance(){
        document.querySelectorAll(".balance-chip__amount").forEach(el => {
            el.textContent = user ? window.ShadropCurrency.funds(balance) : "—";
        });
    }
    let settling=false,generation=0,session, previous, pending=false, timer;
    const badges=document.querySelectorAll(".sd-game[data-game-page]");
    let room="games",lastUpdate=0,reportTimer;
    function paintOnline(counts){
        for(const card of badges){
            const n=counts?.[card.dataset.gamePage];
            const badge=card.querySelector(".sd-game-badge");
            badge.hidden=!Number.isSafeInteger(n)||n<0;
            badge.textContent=badge.hidden?"":String(n);
        }
    }
    function reportRoom(){
        clearTimeout(reportTimer);
        if(!session||document.hidden)return;
        const current=room;
        reportTimer=setTimeout(async()=>{
            const id=++lastUpdate;
            try{
                const data=await request({action:"game_online",room:current});
                if(id===lastUpdate&&current===room&&room==="games")paintOnline(data.online);
            }catch{if(id===lastUpdate&&room==="games")paintOnline()}
        },180);
    }
    document.addEventListener("game:page",({detail:page})=>{
        const next=page==="case"?"cases":["cases","upgrade","games"].includes(page)?page:"away";
        if(next===room)return;
        room=next;
        if(room==="games")paintOnline();
        reportRoom();
    });
    async function connect(web){
        const init_data = window.Telegram?.WebApp?.initData;
        if(!init_data&&!web)throw Error("Открой приложение через Telegram.");
        const data=await send(web||{init_data});
        if(web){
            data.session ||= web.session;
            sessionStorage.setItem("sd.web",data.session);
        }
        // Only use the avatar after the server verifies this Telegram launch.
        try{
            const photo=JSON.parse(new URLSearchParams(init_data).get("user"))?.photo_url;
            if(photo)document.dispatchEvent(new CustomEvent("telegram:photo",{detail:photo}));
        }catch{/* Telegram may omit the profile photo. */}
        session=data.session;
        reportRoom();
        apply(data);
        clearInterval(timer);
        timer=setInterval(sync,30000);
    }
    async function sync(){
        if(document.hidden||settling||pending||!session)return;
        pending=true;
        const current=generation;
        try{
            const currentRoom=room,id=++lastUpdate;
            const data=await request({action:"state",room:currentRoom==="away"?undefined:currentRoom});
            if(id===lastUpdate&&room==="games"&&currentRoom===room)paintOnline(data.online);
            if(current===generation)apply(data);
        }
        catch(error){if(error.status===401){session=null;if(sessionStorage.getItem("sd.web")){sessionStorage.removeItem("sd.web");location.reload()}}}
        finally{pending=false}
    }
    document.addEventListener("visibilitychange",sync);
    function announceWin(cmd,active=()=>true){
      // Wait until the result (or the gift dialog) has had a frame to paint.
      requestAnimationFrame(()=>requestAnimationFrame(async()=>{
        if(!active())return;
        for(let attempt=0;attempt<3;attempt++){
          try{await request(cmd);return}
          catch(error){
            if(error.status===401||attempt===2)return;
            await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
          }
        }
      }));
    }
    async function upgrade(cmd,animate){
        if(settling)throw Error("busy");
        settling=true;
        const current=++generation;
        try{
            const data=await request({...cmd,action:"upgrade"});
            try{
                if(current===generation){
                    // The server already settled the round. Hide only the prize until reveal.
                    const credit=data.won&&!cmd.gift?cmd.target:0;
                    const remaining=data.user.balance_thirds-credit;
                    const prizeId="upgrade:"+data.user.telegram_id+":"+cmd.request;
                    const items=data.won&&cmd.gift?data.items.filter(g=>g.gift_id!==prizeId):data.items;
                    previous=null;
                    balance=remaining/3;
                    user=Object.freeze({...user,balance_thirds:remaining,balance:Math.floor(balance),usdt_cents:Math.floor(remaining/2)});
                    renderBalance();
                    if(cmd.inventory)document.dispatchEvent(new CustomEvent("profile:inventory",{detail:{items}}));
                    document.dispatchEvent(new CustomEvent("balance:updated",{detail:{balance}}));
                }
                await animate(data);
            }
            finally{if(current===generation)apply(data)}
            return data;
        }finally{settling=false}
    }
    async function transact(cmd){
        const data=await request(cmd);
        generation++;
        apply(data);
        return data;
    }
    function request(cmd){return send({session,cmd})}
    async function send(payload){
        const response = await fetch(endpoint,{
            method:"POST", cache:"no-store",redirect:"error",credentials:"omit",
            headers:{"Content-Type":"application/json"},
            priority:payload.cmd?.action==="rocket"&&payload.cmd.mode==="cash"?"high":"auto",
            body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)
        });
        if(response.status===451){window.denyRegion();throw Error('region')}
        if(response.status===401&&payload.cmd){
            if(!window.Telegram?.WebApp?.initData){
                sessionStorage.removeItem("sd.web");
                if(session)location.reload();
            }else window.ShadropSupport.lock({expired:true});
        }
        if(response.status===409)throw Error((await response.json()).error);
        if(!response.ok)throw Object.assign(Error("Закрой приложение и открой его заново через Telegram."),{status:response.status});
        return response.json();
    }
    function apply(data){
        window.ShadropSupport.lock(data);
        if(data.blocked||data.maintenance){previous=null;return}
        rules=Object.freeze(data.rules||{});
        if(Number.isFinite(data.nextAt))document.dispatchEvent(new CustomEvent("levels:sync",{detail:data}));
        const snapshot=JSON.stringify([rules,data.user?.telegram_id,data.user?.username,data.user?.first_name,data.user?.photo_url,data.user?.balance_thirds,data.stats,data.items,data.history,data.balance]);
        if(previous===snapshot)return;
        if(!Number.isSafeInteger(data.user?.telegram_id)||!Number.isSafeInteger(data.balance)||data.balance<0)throw Error("Ошибка аккаунта");
        previous=snapshot;
        user=Object.freeze({...data.user,id:data.user.telegram_id});
        balance=Number.isSafeInteger(user.balance_thirds)?user.balance_thirds/3:data.balance;
        renderBalance();
        for(const [name,detail] of Object.entries({
            "profile:inventory":{items:data.items,stats:data.stats},"wallet:history":data.history,
            "balance:updated":{balance},"wallet:ready":{}
        }))document.dispatchEvent(new CustomEvent(name,{detail}));
    }
    window.ShadropBalance=Object.freeze({STAR_RATE,tonToStars,starsToTon,getRules:()=>rules,openFreeCase:cmd=>transact({...cmd,action:"free_open"}),openCases:cmd=>transact({...cmd,action:"case_open"}),revealCase:cmd=>transact({...cmd,action:"reveal_case"}),getBalance:()=>balance,getUser:()=>user,inviteLink:()=>user?.invite_code?"https://t.me/shadrop_bot?startapp=ref_"+user.invite_code:"",upgrade,bonus:(action,code)=>transact({action,code}),claim:()=>transact({action:"daily"}),sell:inventory=>transact({action:"sell",inventory}),request,sync,connect,renderBalance,announceWin});
    renderBalance();
})();
