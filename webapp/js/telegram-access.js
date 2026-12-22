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
        modal.innerHTML='<article><aside><img src="assets/icons/login-18.webp" alt="18+"></aside><section><button class="sd-dismiss" aria-label="Закрыть"></button><h2 id="login-title">Вход в <b>SHA<span>DROP</span></b></h2><p>Войдите через Telegram, чтобы открыть свой профиль, баланс и подарки.</p><label><input type="checkbox">Мне исполнилось 18+</label><label><input type="checkbox">Я принимаю <button type="button" class="sd-rules">правила SHADROP</button></label><p class="sd-terms" hidden>Баланс и подарки используются внутри SHADROP. Выбор валюты меняет только отображение суммы. 100 звёзд соответствуют 150 ₽, 1 GRAM или 1,50 $. При продаже подарок удаляется из инвентаря, а его стоимость поступает на баланс. Награду за уровень можно получить раз в 24 часа. По вопросам об операциях откройте поддержку в профиле.</p><button class="sd-submit" disabled>ВОЙТИ ЧЕРЕЗ TELEGRAM</button><output></output></section></article>';
        document.body.append(modal);
        const submit=modal.querySelector(".sd-submit"), note=modal.querySelector("output");
        const script=document.createElement("script");
        script.src="https://oauth.telegram.org/js/telegram-login.js?6";
        script.onerror=()=>note.textContent="Не удалось загрузить Telegram. Обновите страницу.";

        modal.querySelector(".sd-dismiss").onclick=()=>modal.close();
        modal.onclick=e=>{if(e.target===modal)modal.close()};
        modal.querySelector(".sd-rules").onclick=e=>{
            e.preventDefault();
            const terms=modal.querySelector(".sd-terms");
            terms.hidden=!terms.hidden;
        };
        modal.onchange=()=>submit.disabled=!!modal.querySelector("input:not(:checked)");
        submit.onclick=()=>{
            if(!window.Telegram?.Login){note.textContent="Telegram ещё загружается. Попробуйте снова.";return}
            note.textContent="";
            Telegram.Login.auth({client_id:8248925783},async result=>{
                if(!result?.id_token){note.textContent="Вход через Telegram не завершён.";return}
                submit.disabled=true;
                try{
                    await window.ShadropBalance.connect({id_token:result.id_token});
                    root.classList.remove("web-guest");
                    modal.close();
                    modal.remove();
                    document.querySelector(".sd-enter").remove();
                    window.dispatchEvent(new Event("resize"));
                }catch{note.textContent="Не удалось войти. Повторите попытку.";submit.disabled=false}
            });
        };
        document.addEventListener("click",e=>{
            if(root.classList.contains("web-guest")&&e.target.closest('.sd-enter,[data-page="profile"],.profile-button,.sd-signin,.cx-open,.upgrade-select-card,.wheel-plus,[data-target-grid] button')){
                e.stopImmediatePropagation();
                e.preventDefault();
                if(!script.isConnected)document.head.append(script);
                modal.showModal();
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