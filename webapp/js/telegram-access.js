/* ========================================
   SHADROP — TELEGRAM ACCESS
   ======================================== */

(function () {
    "use strict";

    const BOT_USERNAME = "shadrop_bot";

    const root = document.documentElement;

    root.dataset.auth = "pending";

    function showAccessScreen() {

        root.dataset.auth = "denied";

        const screen = document.createElement("section");

        screen.className = "sd-auth-screen";

        screen.innerHTML = `
            <div class="sd-auth-content">

                <div class="sd-auth-logo">
                    SHA<span>DROP</span>
                </div>

                <div class="sd-auth-icon">

                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    >
                        <rect
                            x="4"
                            y="10"
                            width="16"
                            height="12"
                            rx="3"
                        />

                        <path d="M8 10V6a4 4 0 0 1 8 0v4"/>

                        <circle cx="12" cy="16" r="1"/>
                    </svg>

                </div>

                <h1 class="sd-auth-title">
                    ДОСТУП ОГРАНИЧЕН
                </h1>

                <p class="sd-auth-description">
                    SHADROP доступен только внутри Telegram.
                    Открой приложение через нашего бота.
                </p>

                <a
                    class="sd-auth-button"
                    href="https://t.me/${BOT_USERNAME}"
                    rel="noopener noreferrer"
                >
                    ОТКРЫТЬ В TELEGRAM
                </a>

                <div class="sd-auth-footer">
                    SHADROP © 2026
                </div>

            </div>
        `;

        document.body.appendChild(screen);
    }

    /* ===== ПРОВЕРКА ЗАПУСКА ===== */

    async function init() {
        if(!await window.regionReady)return;

        const telegram = window.Telegram?.WebApp;

        const isTelegram = Boolean(
            telegram?.initData
        );

        if (isTelegram) {

            telegram.ready();
            try {
                await window.ShadropBalance.connect();
            } catch (error) {
                showAccessScreen();
                const screen = document.querySelector(".sd-auth-screen");
                screen.querySelector("h1").textContent = "Не удалось войти";
                screen.querySelector("p").textContent = error.status === 401
                    ? error.message : "Нет соединения с сервером SHADROP.";
                const retry = screen.querySelector("a");
                retry.textContent = "Повторить";
                retry.href = location.href;
                if(error.status===401){
                    retry.textContent="Открыть бота";
                    retry.href="https://t.me/"+BOT_USERNAME;
                }else retry.onclick = e => { e.preventDefault(); location.reload(); };
                return;
            }
            root.dataset.auth = "granted";

            console.log(
                "[SHADROP] Telegram Mini App detected"
            );

            window.dispatchEvent(
                new Event("resize")
            );

            return;
        }

        await website();
    }

    async function website(){
        const saved=sessionStorage.getItem("sd.web");
        if(saved){
            try{
                await window.ShadropBalance.connect({session:saved,cmd:{action:"state"}});
                root.dataset.auth="granted";
                window.dispatchEvent(new Event("resize"));
                return;
            }catch{sessionStorage.removeItem("sd.web")}
        }
        root.dataset.auth="granted";
        root.classList.add("web-guest");
        document.querySelector(".topbar-actions").insertAdjacentHTML("afterend",'<button class="sd-enter">ВОЙТИ</button>');
        const modal=document.createElement("dialog");
        modal.className="sd-login";
        modal.setAttribute("aria-labelledby","login-title");
        modal.innerHTML='<article><aside><img src="assets/icons/login-18.webp" alt="18+"></aside><section><button class="sd-dismiss" aria-label="Закрыть"></button><h2 id="login-title">Вход в <b>SHA<span>DROP</span></b></h2><p>Войдите через Telegram, чтобы открыть свой профиль, баланс и подарки.</p><label><input type="checkbox">Мне исполнилось 18+</label><label><input type="checkbox">Я принимаю <button type="button" class="sd-rules">правила SHADROP</button></label><p class="sd-terms" hidden>Баланс и подарки используются внутри SHADROP. Выбор валюты меняет только отображение суммы. 100 звёзд соответствуют 150 ₽, 1 GRAM или 1,50 $. При продаже подарок удаляется из инвентаря, а его стоимость поступает на баланс. Награду за уровень можно получить раз в 24 часа. По вопросам об операциях откройте поддержку в профиле. <button type="button" class="sd-rules" data-documents>Все документы · черновик</button></p><div class="sd-doc-links"><button type="button" data-doc="terms">Соглашение</button><button type="button" data-doc="privacy">Конфиденциальность</button></div><a class="sd-submit" aria-disabled="true" target="_blank" rel="noopener noreferrer">ВОЙТИ ЧЕРЕЗ TELEGRAM</a><output></output></section></article>';
        document.body.append(modal);
        const submit=modal.querySelector(".sd-submit"), note=modal.querySelector("output");
        modal.querySelector(".sd-dismiss").onclick=()=>modal.close();
        modal.onclick=e=>{if(e.target===modal)modal.close()};
        modal.querySelector(".sd-rules").onclick=e=>{
            e.preventDefault();
            const terms=modal.querySelector(".sd-terms");
            terms.hidden=!terms.hidden;
        };
        modal.querySelector('[data-documents]').onclick=()=>openShadropDocs();
        for(const link of modal.querySelectorAll("[data-doc]")) link.onclick=()=>openShadropDocs(link.dataset.doc);
        let attempt, timer, prepared;
        const accepted=()=>!modal.querySelector("input:not(:checked)");
        function stop(){
            clearTimeout(timer);
            attempt=null;
            note.textContent="";
            prepared=null;
            submit.removeAttribute("href");
            submit.setAttribute("aria-disabled","true");
            if(modal.open && accepted())prepare();
        }
        modal.onclose=stop;
        modal.onchange=stop;
        async function poll(a){
            if(a!==attempt || a.busy || !modal.open)return;
            clearTimeout(timer);
            if(Date.now()>a.end){
                stop();
                note.textContent="Время истекло. Начните вход заново.";
                return;
            }
            if(document.hidden)return;
            a.busy=true;
            try{
                if(!a.session){
                    const res=await fetch("https://reofdidwevzyzxnemwuh.supabase.co/functions/v1/shadrop-bot",{
                        method:"POST",headers:{"Content-Type":"application/json"},
                        body:JSON.stringify({proof:a.proof}),signal:AbortSignal.timeout(9000),
                        cache:"no-store",credentials:"omit",redirect:"error"
                    });
                    if(!res.ok)throw Error();
                    a.session=(await res.json()).session;
                }
                if(a===attempt && modal.open && accepted() && a.session){
                    await window.ShadropBalance.connect({session:a.session,cmd:{action:"state"}});
                    root.classList.remove("web-guest");
                    modal.close();
                    modal.remove();
                    document.querySelector(".sd-enter").remove();
                    window.dispatchEvent(new Event("resize"));
                    return;
                }
            }catch{
                if(a===attempt)note.textContent="Проверяем соединение…";
            }finally{a.busy=false}
            if(a===attempt)timer=setTimeout(()=>poll(a),2500);
        }
        document.addEventListener("visibilitychange",()=>{if(attempt&&!document.hidden)poll(attempt)});
        async function prepare(){
            const proof=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
            prepared=proof;
            const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(proof));
            if(prepared!==proof || !accepted())return;
            const key=btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll("+","-").replaceAll("/","_").slice(0,43);
            submit.href="https://t.me/"+BOT_USERNAME+"?start=web_"+key;
            submit.setAttribute("aria-disabled","false");
        }
        submit.onclick=e=>{
            if(!accepted()||!submit.hasAttribute("href"))return e.preventDefault();
            if(attempt)return;
            const a=attempt={proof:prepared,end:Date.now()+300000};
            timer=setTimeout(()=>poll(a),2000);
        };
        document.addEventListener("click",e=>{
            if(root.classList.contains("web-guest")&&e.target.closest('.sd-enter,[data-page="profile"],.profile-button,.sd-signin,.cx-open,.upgrade-select-card,.wheel-plus,[data-target-grid] button')){
                e.stopImmediatePropagation();
                e.preventDefault();

                modal.showModal();
                stop();
            }
        },true);
        window.dispatchEvent(new Event("resize"));
    }


    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            init,
            { once: true }
        );

    } else {

        init();
    }

})();