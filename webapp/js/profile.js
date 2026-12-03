/* ========================================
   SHADROP — ПРОФИЛЬ
======================================== */

(function () {

  const tg = window.Telegram?.WebApp;


  /* ===== ПОЛЬЗОВАТЕЛЬ TELEGRAM ===== */

  function getTelegramUser() {

    return tg?.initDataUnsafe?.user || null;

  }


  /* ========================================
     ЗАГРУЗКА АВАТАРА
  ======================================== */

  function loadAvatar(img, url, fallback) {

    if (!img || !url) return;

    try {

      const parsed = new URL(url);

      if (parsed.protocol !== "https:") return;

      const avatarUrl = parsed.href;

      // Не загружаем аватар повторно

      if (img.dataset.avatarUrl === avatarUrl) {
        return;
      }

      img.dataset.avatarUrl = avatarUrl;

      img.decoding = "async";

      img.onload = () => {

        img.hidden = false;

        img.classList.add("is-user-avatar");

        if (fallback) {
          fallback.hidden = true;
        }

      };

      img.onerror = () => {

        delete img.dataset.avatarUrl;

        img.classList.remove("is-user-avatar");

        if (fallback) {

          img.hidden = true;

          fallback.hidden = false;

        } else {

          img.onerror = null;

          img.src = "assets/icons/profile.png";

        }

      };

      img.src = avatarUrl;

    } catch (error) {

      console.info(
        "Аватар Telegram недоступен"
      );

    }

  }


  /* ========================================
     АВАТАРКИ В МЕНЮ
  ======================================== */

  function renderHeaderAvatars() {

    const user = getTelegramUser();

    if (!user?.photo_url) return;

    document.querySelectorAll(
      ".telegram-user-photo"
    ).forEach((img) => {

      loadAvatar(img, user.photo_url);

    });

  }


  /* ========================================
     УВЕДОМЛЕНИЯ
  ======================================== */

  function showProfileNotice(message) {

    if (typeof tg?.showAlert === "function") {

      tg.showAlert(message);

    } else {

      window.alert(message);

    }

  }


  /* ========================================
     КНОПКИ ПРОФИЛЯ
  ======================================== */

  function initProfileButtons(profile) {

    if (profile.dataset.initialized === "true") {
      return;
    }

    profile.dataset.initialized = "true";


    const deposit = profile.querySelector(
      ".player-actions__deposit"
    );

    const withdraw = profile.querySelector(
      ".player-actions__withdraw"
    );

    const addGift = profile.querySelector(
      ".inventory-empty__button"
    );


    deposit?.addEventListener("click", () => {

      showProfileNotice(
        "Пополнение пока недоступно"
      );

    });


    withdraw?.addEventListener("click", () => {

      showProfileNotice(
        "Вывод пока недоступен"
      );

    });


    addGift?.addEventListener("click", () => {

      showProfileNotice(
        "Добавление подарков скоро появится"
      );

    });

  }


  /* ========================================
     ОТОБРАЖЕНИЕ ПРОФИЛЯ
  ======================================== */

  window.renderShadropProfile = function () {

    const profile = document.querySelector(
      ".player-profile"
    );

    if (!profile) return;

    const user = getTelegramUser();


    /* ===== ЭЛЕМЕНТЫ ===== */

    const nameElement = profile.querySelector(
      "#playerName"
    );

    const idElement = profile.querySelector(
      "#playerId"
    );

    const avatarElement = profile.querySelector(
      "#playerAvatar"
    );

    const initialElement = profile.querySelector(
      "#playerInitial"
    );


    /* ===== ИМЯ ===== */

    const name = user
      ? [user.first_name, user.last_name]
          .filter(Boolean)
          .join(" ")
          .trim()
      : "Тестовый игрок";


    if (nameElement) {

      nameElement.textContent =
        name || "Игрок";

    }


    /* ===== USERNAME ===== */

    if (idElement) {

      idElement.textContent = user?.username
        ? `@${user.username}`
        : user?.id
          ? `ID: ${user.id}`
          : "Telegram";

    }


    /* ===== АВАТАР ===== */

    if (initialElement) {

      initialElement.textContent =
        (name || "И")
          .charAt(0)
          .toUpperCase();

    }

    loadAvatar(
      avatarElement,
      user?.photo_url,
      initialElement
    );


    /* ===== КНОПКИ ===== */

    initProfileButtons(profile);

  };


  /* ========================================
     ИНИЦИАЛИЗАЦИЯ
  ======================================== */

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      renderHeaderAvatars
    );

  } else {

    renderHeaderAvatars();

  }

})();