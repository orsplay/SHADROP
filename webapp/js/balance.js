/* ========================================
   SHADROP — BALANCE SYSTEM
   ======================================== */

(function () {
    "use strict";

    const STAR_RATE = 0.016;

    let balance = 0;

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
            el.textContent = user ? balance.toLocaleString("ru-RU") : "—";
        });
    }
    async function connect(){
        const init_data = window.Telegram?.WebApp?.initData;
        if(!init_data)throw Error("Открой приложение через Telegram.");
        const response = await fetch(endpoint,{
            method:"POST", cache:"no-store",redirect:"error",credentials:"omit",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({init_data}),signal:AbortSignal.timeout(20000)
        });
        if(!response.ok)throw Object.assign(Error("Закрой приложение и открой его заново через Telegram."),{status:response.status});
        const data=await response.json();
        if(!Number.isSafeInteger(data.user?.telegram_id)||!Number.isSafeInteger(data.balance)||data.balance<0)throw Error("Ошибка аккаунта");
        user=Object.freeze({...data.user,id:data.user.telegram_id});
        balance=data.balance;
        renderBalance();
        for(const [name,detail] of Object.entries({
            "profile:inventory":{items:data.items},"wallet:history":data.history,
            "balance:updated":{balance},"wallet:ready":{}
        }))document.dispatchEvent(new CustomEvent(name,{detail}));
    }
    window.ShadropBalance=Object.freeze({STAR_RATE,tonToStars,starsToTon,getBalance:()=>balance,getUser:()=>user,connect,renderBalance});
    renderBalance();
})();
