/* ========================================
   SHADROP — ПРОФИЛЬ
======================================== */

(function () {

  const tg = window.Telegram?.WebApp;


  /* ===== ПОЛЬЗОВАТЕЛЬ TELEGRAM ===== */

  function getTelegramUser() {

    return window.ShadropBalance?.getUser() ||
      (window.ShadropBalance?.local ? tg?.initDataUnsafe?.user : null);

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


  const bot = "https://t.me/shadrop_bot";
  const state = { items: [], achievements: 0, games: 0, wins: 0, best: 0, bestMultiplier: 0, turnover: 0 };
  const amount = n => n.toLocaleString("ru-RU");

  function price(value) {
    const node = document.createElement("span");
    const img = new Image();
    img.src = "assets/icons/telegram-star.png";
    img.className = "pf-star";
    img.alt = "звёзд";
    node.className = "sd-number";
    node.append(amount(value), " ", img);
    return node;
  }
  document.addEventListener("wallet:ready", renderHeaderAvatars);
  window.ShadropProfileData = {state,amount,price};

  function paint(profile = document.querySelector(".player-profile")) {
    if (!profile) return;
    const values = {
      playerBalance: amount(window.ShadropBalance?.getDemoBalance() || 0),
      inventoryCount: window.ShadropInventory.giftCount(state.items.length),
      inventoryValue: amount(state.items.reduce((sum,gift) => sum + gift.price, 0)),
      playerGifts: amount(state.items.length),
      playerGames: amount(state.games),
      playerAchievements: amount(state.achievements),
      playerBest: amount(state.best)
    };
    for (const [id,value] of Object.entries(values)) profile.querySelector("#"+id).textContent = value;
    const prize = profile.querySelector(".pf-prize");
    prize.hidden = !state.best;
    profile.querySelector(".pf-game").classList.toggle("has-record", Boolean(state.best));
    profile.querySelector(".pf-game img").hidden = !state.best;
    if (state.best) {
      prize.src = state.bestImage || "assets/icons/telegram-star.png";
      prize.alt = state.bestName || "Звёзды";
      profile.querySelector("#bestGame").textContent = "Апгрейд";
      profile.querySelector("#bestGameInfo").replaceChildren("Рекорд · ", price(state.best));
    }
    const stats = profile.querySelector(".stats-page");
    if (stats) window.ShadropStatistics.render(stats);
    profile.querySelector("[data-empty]").hidden = Boolean(state.items.length);
    profile.querySelector("[data-preview]").replaceChildren(...state.items.slice(0,3).map(window.ShadropInventory.card));
  }

  document.addEventListener("profile:inventory", event => {
    if (!Array.isArray(event.detail?.items)) return;
    state.items = event.detail.items.filter(g => g && Number.isFinite(g.price) && g.price >= 0);
    paint();
  });
  document.addEventListener("upgrade:completed", ({detail}) => {
    state.games++;
    state.turnover += detail.stake;
    if (detail.won) {
      state.wins++;
      if (detail.stake > 0) state.bestMultiplier = Math.max(state.bestMultiplier, detail.prize / detail.stake);
      if (detail.reward) state.items.unshift({...detail.reward,demoReward:true});
      if (detail.prize > state.best) {
        state.best = detail.prize;
        state.bestImage = detail.reward?.image;
        state.bestName = detail.reward?.name;
      }
    }
    paint();
  });
  document.addEventListener("demo-balance:updated", () => paint());

  function initProfileButtons(profile) {
    if (profile.dataset.initialized) return;
    profile.dataset.initialized = "true";
    const artwork = new Image();
    artwork.onload = () => {
      profile.style.setProperty("--profile-art", 'url("' + artwork.src + '")');
      profile.classList.add("pf-art-ready");
    };
    artwork.src = "assets/icons/profile/rewards.png?v=52";
    profile.querySelector("[data-invite-url]").textContent = bot.replace("https://", "");
    const dialog = profile.querySelector(".pf-modal");
    const body = dialog.querySelector("[data-body]");
    function show(title, text) {
      dialog.querySelector("h2").textContent = title;
      body.textContent = text;
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    function telegram(url) {
      if (tg?.openTelegramLink) tg.openTelegramLink(url);
      else window.open(url,"_blank","noopener,noreferrer");
    }
    const sub = profile.querySelector(".pf-subpage");
    const content = sub.querySelector("[data-content]");
    const inventory = window.ShadropInventory.init({profile,content,dialog,body,show,paint});
    const views = {inventory, levels:window.ShadropLevels.render, statistics:window.ShadropStatistics.render,
      "balance-history":window.ShadropHistory.render};
    let template;
    profile.showPage = (page, nextTemplate = template) => {
      template = nextTemplate;
      if (dialog.open) dialog.close();
      profile.dataset.page = page;
      profile.querySelector(".pf-home").hidden = page !== "profile";
      sub.hidden = page === "profile";
      content.replaceChildren();
      sub.querySelector("h2").textContent = labels[page];
      if (views[page]) {
        content.append(template.content.cloneNode(true));
        views[page](content);
      }
      window.scrollTo(0,0);
    };
    document.addEventListener("profile:inventory", () => {
      if (profile.dataset.page === "inventory" && !profile.closest("[hidden]")) profile.showPage("inventory");
    });
    let toastTimer;
    const actions = {
      close: () => dialog.close(),
      inventory: () => showSelectedPage("inventory"),
      levels: () => showSelectedPage("levels"),
      home: () => showSelectedPage("profile"),
      stats: () => showSelectedPage("statistics"),
      history: () => showSelectedPage("balance-history"),
      deposit: () => show("Пополнение","Пополнение реальными звёздами пока недоступно. Тестовые звёзды можно добавить в разделе «Апгрейд» через «Мои подарки» → «С баланса»."),
      withdraw: () => show("Вывод","Тестовые звёзды нельзя вывести. Вывод реальных средств пока не подключён."),
      fair: () => show("Честная игра","В тестовом апгрейде шанс равен 98% от отношения стоимости ставки к стоимости цели. Например, для ставки 50 звёзд и цели 100 звёзд шанс равен 49%."),
      docs: () => show("Документы","Документы пока не опубликованы."),
      support: () => telegram(bot),
      telegram: () => telegram(bot),
      share: () => telegram("https://t.me/share/url?url="+encodeURIComponent(bot)+"&text="+encodeURIComponent("Присоединяйся к SHADROP!")),
      async copy() {
        const note = profile.querySelector(".pf-toast");
        try {
          await navigator.clipboard.writeText(bot);
          note.textContent = "Ссылка скопирована";
        } catch { note.textContent = "Скопируй ссылку вручную"; }
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { note.textContent = ""; }, 1700);
      }
    };
    profile.addEventListener("click", event => {
      const action = event.target.closest("[data-pf]")?.dataset.pf;
      if (Object.hasOwn(actions,action)) actions[action]();
    });
  }

  window.renderShadropProfile = function (page = "profile", template) {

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

    profile.querySelector(".pf-funds strong").textContent = window.ShadropBalance.local ? "Баланс" : "Тестовый баланс";
    initProfileButtons(profile);
    window.ShadropLevels.paint(profile);
    paint(profile);
    profile.showPage(page, template);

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