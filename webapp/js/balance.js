/* ========================================
   SHADROP — BALANCE SYSTEM
   ======================================== */

(function () {
    "use strict";

    const STAR_RATE = 0.016;

    let demoBalance = 0;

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

    /* ===== DEMO BALANCE ===== */

    function getDemoBalance() {
        return demoBalance;
    }

    function renderBalance() {

        document.querySelectorAll(
            ".balance-chip__amount"
        ).forEach(element => {

            element.textContent =
                demoBalance.toLocaleString("ru-RU");

        });

        document.querySelectorAll(
            ".balance-chip"
        ).forEach(element => {
            element.title = "Тестовый баланс";
            element.setAttribute(
                "aria-label",
                "Тестовый баланс"
            );
        });
    }

    function setDemoBalance(amount,kind) {

        if (
            !Number.isSafeInteger(amount) ||
            amount < 0
        ) {
            throw new Error(
                "Некорректный баланс"
            );
        }

        demoBalance = amount;

        renderBalance();

        document.dispatchEvent(
            new CustomEvent("demo-balance:updated", {
                detail: {
                    balance: demoBalance,kind
                }
            })
        );
    }

    const initData = window.Telegram?.WebApp?.initData;
    const local = !initData || location.hostname.endsWith(".github.io");
    let user = null;
    let busy = false;

    async function post(path, payload) {
        const response = await fetch(path, {
            method: "POST", redirect: "error", cache: "no-store",
            headers: {"Content-Type":"application/json"},
            body: JSON.stringify({...payload, init_data:initData}),
            signal: AbortSignal.timeout(12000)
        });
        if (!response.ok) {
            const error = new Error(response.status === 401
                ? "Открой приложение заново через Telegram."
                : response.status === 409 ? (await response.json()).detail
                : "Сервер SHADROP недоступен. Повтори позже.");
            error.status = response.status;
            throw error;
        }
        return response.json();
    }

    function sync(data) {
        setDemoBalance(data.demo_balance);
        if(data.wallet_gifts) document.dispatchEvent(new CustomEvent("wallet:gifts",{detail:data.wallet_gifts}));
        if (data.levels) document.dispatchEvent(new CustomEvent("levels:sync",{detail:data.levels}));
        document.dispatchEvent(new CustomEvent("wallet:history", {detail:data.history}));
    }

    async function connect() {
        if (local) {
            document.dispatchEvent(new Event("wallet:ready"));
            return;
        }
        const data = await post("/api/auth/telegram", {});
        user = {...data.user, id:data.user.telegram_id};
        sync(data);
        document.dispatchEvent(new Event("wallet:ready"));
    }

    async function operate(kind, amount, extra = {}) {
        if (busy) throw new Error("Дождись завершения операции.");
        if (local) {
            if (kind !== "round") {
                if (!Number.isSafeInteger(amount) || amount<=0) throw Error("Проверь сумму");
                if(kind==="gift_in" || kind==="gift_out") return;
                const debit=["gram_out","stars_out"].includes(kind);
                if(debit && demoBalance<amount) throw Error("Недостаточно средств");
                return setDemoBalance(demoBalance+(debit?-amount:amount),kind);
            }
            const position = Math.random();
            const won = Math.min(position,1-position) < 0.49 * amount / extra.target;
            const stake = extra.source === "balance" ? amount : 0;
            const payout = won && (stake || extra.stars) ? extra.target : 0;
            setDemoBalance(demoBalance - stake + payout);
            return {position,won};
        }
        if (!user) throw new Error("Открой приложение заново через Telegram.");
        busy = true;
        try {
            const op = {kind,amount,...extra,key:crypto.randomUUID()};
            let data;
            try {
                data = await post("/api/balance/demo",op);
            } catch (error) {
                if (error.status) throw error;
                data = await post("/api/balance/demo",op);
            }
            sync(data);
            return data;
        } catch (error) {
            if (error.status === 409) await connect();
            if (!error.status) throw new Error("Нет связи. Проверь баланс после перезапуска.");
            throw error;
        } finally {
            busy = false;
        }
    }

    /* ===== PUBLIC API ===== */

    window.ShadropBalance = Object.freeze({

        STAR_RATE,

        tonToStars,

        starsToTon,

        getDemoBalance,

        local, connect, operate,
        getUser: () => user,
        ...(local ? {setDemoBalance} : {}),

        renderBalance

    });

    renderBalance();

})();