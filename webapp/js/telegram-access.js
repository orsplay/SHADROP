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

        showAccessScreen();
    }

    /* ===== ИНИЦИАЛИЗАЦИЯ ===== */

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