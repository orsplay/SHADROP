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

    function setDemoBalance(amount) {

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
                    balance: demoBalance
                }
            })
        );
    }

    /* ===== PUBLIC API ===== */

    window.ShadropBalance = Object.freeze({

        STAR_RATE,

        tonToStars,

        starsToTon,

        getDemoBalance,

        setDemoBalance,

        renderBalance

    });

    renderBalance();

})();