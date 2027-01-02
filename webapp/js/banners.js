/* ========================================
   SHADROP — BANNER CAROUSEL
   ======================================== */

(function () {
    "use strict";

    // Интервал автоматического переключения
    const AUTO_SLIDE_DELAY = 5000;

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
        let autoSlideTimer = null;

        dotsContainer.replaceChildren();


        /* ===== ПЕРЕКЛЮЧЕНИЕ БАННЕРОВ ===== */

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


        /* ===== АВТОМАТИЧЕСКОЕ ПЕРЕЛИСТЫВАНИЕ ===== */

        function startAutoSlide() {

            stopAutoSlide();

            if (slides.length <= 1) return;

            autoSlideTimer = setInterval(() => {

                if (
                    !document.hidden &&
                    carousel.offsetWidth > 0 &&
                    pointerId === null
                ) {

                    goToSlide(currentIndex + 1);

                }

            }, AUTO_SLIDE_DELAY);

        }


        function stopAutoSlide() {

            clearInterval(autoSlideTimer);

            autoSlideTimer = null;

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

                startAutoSlide();

            });

            dotsContainer.appendChild(dot);

        });

        carousel.querySelectorAll("[data-slide-step]").forEach(button => {
            button.onclick = () => {
                goToSlide(currentIndex + Number(button.dataset.slideStep));
                startAutoSlide();
            };
        });

        if (slides.length === 1) {
            dotsContainer.parentElement.hidden = true;
        }


        /* ===== НАЧАЛО СВАЙПА ===== */

        track.addEventListener("pointerdown", event => {

            // Не перехватываем кнопки и ссылки.

            if (event.target.closest("button, a")) {
                return;
            }

            if (pointerId !== null) return;

            if (event.button !== 0) return;

            stopAutoSlide();

            pointerId = event.pointerId;

            startX = event.clientX;
            startY = event.clientY;

            track.setPointerCapture(pointerId);

        });


        /* ===== ЗАВЕРШЕНИЕ СВАЙПА ===== */

        track.addEventListener("pointerup", event => {

            if (event.pointerId !== pointerId) return;

            const differenceX = event.clientX - startX;
            const differenceY = event.clientY - startY;

            pointerId = null;

            if (
                Math.abs(differenceX) >= 40 &&
                Math.abs(differenceX) > Math.abs(differenceY)
            ) {

                if (differenceX < 0) {

                    goToSlide(currentIndex + 1);

                } else {

                    goToSlide(currentIndex - 1);

                }

            }

            startAutoSlide();

        });


        /* ===== ОТМЕНА СВАЙПА ===== */

        track.addEventListener("pointercancel", () => {

            pointerId = null;

            startAutoSlide();

        });


        track.addEventListener("lostpointercapture", () => {

            pointerId = null;

            startAutoSlide();

        });


        /* ===== ОСТАНОВКА В ФОНОВОМ РЕЖИМЕ ===== */

        document.addEventListener("visibilitychange", () => {

            if (document.hidden) {

                stopAutoSlide();

            } else {

                startAutoSlide();

            }

        });


        /* ===== ПЕРВЫЙ БАННЕР ===== */

        goToSlide(0);

        startAutoSlide();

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