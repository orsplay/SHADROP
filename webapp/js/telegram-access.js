/* ========================================
   SHADROP — TELEGRAM ACCESS
   ======================================== */

(function () {
    "use strict";

    const BOT_USERNAME = "shadrop_bot";

    const root = document.documentElement;

    root.dataset.auth = "pending";

    function createAuthScreen() {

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
                    ПРОВЕРКА ДОСТУПА
                </h1>

                <p class="sd-auth-description">
                    Проверяем авторизацию Telegram...
                </p>

                <a
                    class="sd-auth-button"
                    hidden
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

        return screen;
    }

    async function init() {

        const screen = createAuthScreen();

        const title = screen.querySelector(
            ".sd-auth-title"
        );

        const description = screen.querySelector(
            ".sd-auth-description"
        );

        const button = screen.querySelector(
            ".sd-auth-button"
        );

        const telegram = window.Telegram?.WebApp;

        function denyAccess(message) {

            root.dataset.auth = "denied";

            title.textContent = "ДОСТУП ОГРАНИЧЕН";

            description.textContent = message;

            if (
                BOT_USERNAME !== "YOUR_BOT_USERNAME" &&
                /^[a-zA-Z0-9_]+$/.test(BOT_USERNAME)
            ) {

                button.href =
                    `https://t.me/${BOT_USERNAME}`;

                button.hidden = false;
            }
        }

        if (!telegram?.initData) {

            denyAccess(
                "SHADROP доступен только внутри Telegram. " +
                "Открой приложение через нашего бота."
            );

            return;
        }

        telegram.ready();

        try {

            const response = await fetch(
                "/api/auth/telegram",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    cache: "no-store",

                    body: JSON.stringify({
                        init_data: telegram.initData
                    })
                }
            );

            if (!response.ok) {

                throw new Error(
                    `HTTP ${response.status}`
                );
            }

            const result = await response.json();

            if (
                result.success !== true ||
                !result.user
            ) {

                throw new Error(
                    "Авторизация не подтверждена"
                );
            }

            root.dataset.auth = "granted";

            screen.remove();

            console.log(
                "[SHADROP AUTH] Авторизация успешна"
            );

            window.dispatchEvent(new Event("resize"));

        } catch (error) {

            console.error(
                "[SHADROP AUTH]",
                error.message
            );

            denyAccess(
                "Не удалось подтвердить авторизацию. " +
                "Закрой приложение и открой его через Telegram."
            );
        }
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