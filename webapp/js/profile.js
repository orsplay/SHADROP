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


  const bot = "https://t.me/shadrop_bot";
  const state = { items: [], achievements: 0, games: 0, wins: 0, best: 0, turnover: 0 };
  const amount = n => n.toLocaleString("ru-RU");
  const history = [];
  let previousBalance = 0;

  const tiers = [[20,"ruby"], [10,"violet"], [7,"gold"], [3,"blue"], [1,"silver"]];
  let progress = {level:1, xp:0, goal:100};

  function paintLevel(profile) {
    if (!profile) return;
    const { level, xp, goal } = progress;
    const badge = profile.querySelector("#playerLevel");
    badge.textContent = level;
    badge.toggleAttribute("data-wide", level >= 100);
    profile.querySelector(".player-avatar").dataset.tier = tiers.find(([start]) => level >= start)[1];
    profile.querySelector(".player-level__current").textContent = "Уровень " + level;
    profile.querySelector(".player-level__xp-total").textContent = amount(xp) + "/" + amount(goal);
    const track = profile.querySelector(".player-level__track");
    track.setAttribute("aria-valuemax", goal);
    track.setAttribute("aria-valuenow", xp);
    track.firstElementChild.style.width = (xp / goal * 100) + "%";
  }

  document.addEventListener("profile:level", ({detail}) => {
    const {level, xp, goal} = detail || {};
    if (![level,xp,goal].every(Number.isSafeInteger) || level < 1 || goal < 1 || xp < 0) return;
    progress = {level, xp:Math.min(xp,goal), goal};
    paintLevel(document.querySelector(".player-profile"));
  });

  function giftCount(n) {
    const form = new Intl.PluralRules("ru").select(n);
    return amount(n) + " " + ({one:"подарок", few:"подарка"}[form] || "подарков");
  }

  function paint(profile = document.querySelector(".player-profile")) {
    if (!profile) return;
    const values = {
      playerBalance: amount(window.ShadropBalance?.getDemoBalance() || 0),
      inventoryCount: giftCount(state.items.length),
      inventoryValue: amount(state.items.reduce((sum,gift) => sum + gift.price, 0)),
      playerGifts: amount(state.items.length),
      playerGames: amount(state.games),
      playerAchievements: amount(state.achievements),
      playerBest: amount(state.best)
    };
    for (const [id,value] of Object.entries(values)) profile.querySelector("#"+id).textContent = value;
    profile.querySelector("[data-empty]").hidden = Boolean(state.items.length);
    profile.querySelector("[data-preview]").replaceChildren(...state.items.slice(0,3).map(gift =>
      window.ShadropGiftsUI.createGiftCard(gift)
    ));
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
      state.best = Math.max(state.best,detail.prize);
    }
    paint();
  });
  document.addEventListener("demo-balance:updated", ({detail}) => {
    const change = detail.balance - previousBalance;
    previousBalance = detail.balance;
    if (change) {
      history.unshift([new Date().toLocaleTimeString("ru-RU"), (change>0?"+":"") + amount(change)+" ★"]);
      if (history.length > 100) history.pop();
    }
    paint();
  });

  function initProfileButtons(profile) {
    if (profile.dataset.initialized) return;
    profile.dataset.initialized = "true";
    profile.querySelector("[data-invite-url]").textContent = bot.replace("https://", "");
    const dialog = profile.querySelector(".pf-modal");
    const body = dialog.querySelector("[data-body]");
    function show(title, text, rows = []) {
      dialog.querySelector("h2").textContent = title;
      body.textContent = text;
      for (const [key,value] of rows) {
        const row = document.createElement("div");
        row.className = "pf-row";
        const b = document.createElement("strong");
        b.textContent = value;
        row.append(key,b);
        body.append(row);
      }
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    function telegram(url) {
      if (tg?.openTelegramLink) tg.openTelegramLink(url);
      else window.open(url,"_blank","noopener,noreferrer");
    }
    let toastTimer;
    const actions = {
      close: () => dialog.close(),
      inventory() {
        show("Инвентарь","");
        if (!state.items.length) {
          body.append(profile.querySelector("[data-empty]").cloneNode(true));
          return;
        }
        const list = document.createElement("div");
        list.className = "pf-grid";
        for (const gift of state.items) list.append(window.ShadropGiftsUI.createGiftCard(gift));
        body.append(list);
      },
      stats: () => show("Статистика","Апгрейды за текущую сессию",[
        ["Игр сыграно",state.games],["Побед",state.wins],
        ["Доля побед",state.games ? Math.round(100*state.wins/state.games)+"%" : "—"],
        ["Сумма ставок",amount(state.turnover)+" ★"],["Лучший выигрыш",amount(state.best)+" ★"]
      ]),
      history: () => show("История баланса",history.length ? "Изменения тестового баланса за сессию" : "За эту сессию операций пока нет.",history),
      deposit: () => show("Пополнение","Пополнение реальными звёздами пока недоступно. Тестовые звёзды можно добавить в разделе «Апгрейд» через «Мои подарки» → «С баланса»."),
      withdraw: () => show("Вывод","Тестовые звёзды нельзя вывести. Вывод реальных средств пока не подключён."),
      fair: () => show("Честная игра","В тестовом апгрейде шанс равен 98% от отношения стоимости ставки к стоимости цели. Например, для ставки 50 ★ и цели 100 ★ шанс равен 49%. Результат рассчитывается на устройстве."),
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
    paintLevel(profile);
    paint(profile);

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