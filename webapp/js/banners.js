/* ========================================
   SHADROP — BANNER CAROUSEL
   ======================================== */

(function () {
    "use strict";

    function init() {

        const carousel = document.getElementById(
            "bannerCarousel"
        );

        const track = document.getElementById(
            "bannerTrack"
        );

        const dotsContainer = document.getElementById(
            "bannerDots"
        );

        if (!carousel || !track || !dotsContainer) {
            return;
        }

        const slides = Array.from(
            track.querySelectorAll(".sd-banner-slide")
        );

        if (!slides.length) return;

        let currentIndex = 0;
        let startX = 0;
        let startY = 0;
        let pointerId = null;

        dotsContainer.replaceChildren();


        /* ===== ПЕРЕКЛЮЧЕНИЕ ===== */

        function goToSlide(index) {

            currentIndex =
                (index + slides.length) % slides.length;

            track.style.transform =
                `translateX(-${currentIndex * 100}%)`;

            dotsContainer.querySelectorAll(
                ".sd-banner-dot"
            ).forEach((dot, i) => {

                const active = i === currentIndex;

                dot.classList.toggle(
                    "is-active",
                    active
                );

                dot.setAttribute(
                    "aria-pressed",
                    String(active)
                );

            });
        }


        /* ===== СОЗДАНИЕ ИНДИКАТОРОВ ===== */

        slides.forEach((slide, index) => {

            const dot = document.createElement("button");

            dot.type = "button";
            dot.className = "sd-banner-dot";

            dot.setAttribute(
                "aria-label",
                `Баннер ${index + 1}`
            );

            dot.addEventListener("click", () => {
                goToSlide(index);
            });

            dotsContainer.appendChild(dot);

        });

        if (slides.length === 1) {
            dotsContainer.hidden = true;
        }


        /* ===== СВАЙПЫ ===== */

        track.addEventListener("pointerdown", event => {

            // Не перехватываем нажатия на кнопки и ссылки.

            if (event.target.closest("button, a")) {
                return;
            }

            if (pointerId !== null) return;

            pointerId = event.pointerId;

            startX = event.clientX;
            startY = event.clientY;

            track.setPointerCapture(pointerId);

        });


        track.addEventListener("pointerup", event => {

            if (event.pointerId !== pointerId) return;

            const differenceX = event.clientX - startX;
            const differenceY = event.clientY - startY;

            pointerId = null;

            if (
                Math.abs(differenceX) < 40 ||
                Math.abs(differenceX) < Math.abs(differenceY)
            ) {
                return;
            }

            if (differenceX < 0) {

                goToSlide(currentIndex + 1);

            } else {

                goToSlide(currentIndex - 1);

            }

        });


        track.addEventListener("pointercancel", () => {
            pointerId = null;
        });


        track.addEventListener("lostpointercapture", () => {
            pointerId = null;
        });


        /* ===== ПЕРВЫЙ БАННЕР ===== */

        goToSlide(0);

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