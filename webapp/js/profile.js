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
  function price(value) {
    const node = document.createElement("span");
    const img = new Image();
    img.src = "assets/icons/telegram-star.png";
    img.className = "pf-star";
    img.alt = "звёзд";
    node.append(amount(value), " ", img);
    return node;
  }
  function inventoryCard(gift) {
    const card = window.ShadropGiftsUI.createGiftCard(gift);
    card.tabIndex = 0;
    card.setAttribute("role","button");
    card.setAttribute("aria-label",gift.name + ", " + amount(gift.price) + " звёзд");

    if (gift.demoReward) {
      const badge = document.createElement("span");
      badge.className = "pf-demo-tag";
      badge.textContent = "Демо";
      card.append(badge);
    }
    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.click(); }
    });
    card.addEventListener("click", () => card.dispatchEvent(
      new CustomEvent("inventory:inspect",{bubbles:true,detail:gift})
    ));
    return card;
  }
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
    profile.querySelector("[data-empty]").hidden = Boolean(state.items.length);
    profile.querySelector("[data-preview]").replaceChildren(...state.items.slice(0,3).map(inventoryCard));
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
      if (detail.reward) state.items.unshift({...detail.reward,demoReward:true});
      if (detail.prize > state.best) {
        state.best = detail.prize;
        state.bestImage = detail.reward?.image;
        state.bestName = detail.reward?.name;
      }
    }
    paint();
  });
  document.addEventListener("demo-balance:updated", ({detail}) => {
    const change = detail.balance - previousBalance;
    previousBalance = detail.balance;
    if (change) {
      history.unshift([new Date().toLocaleTimeString("ru-RU"), price((change>0?"+":"") + amount(change))]);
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
        b.append(value);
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
    const sub = profile.querySelector(".pf-subpage");
    const content = sub.querySelector("[data-content]");
    function levels() {
      const current = profile.querySelector(".player-level").cloneNode(true);
      current.querySelector("button").remove();
      current.querySelector("[id]").removeAttribute("id");
      content.append(current);
      const title = document.createElement("h3");
      title.textContent = "Рамки аватара";
      content.append(title);
      const names = {silver:"Серебро",blue:"Лазурь",gold:"Золото",violet:"Аметист",ruby:"Рубин"};
      for (const [start,tier] of [...tiers].reverse()) {
        const row = document.createElement("div");
        row.className = "pf-box pf-tier";
        const avatar = profile.querySelector(".player-avatar").cloneNode(true);
        avatar.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
        avatar.dataset.tier = tier;
        const active = tier === profile.querySelector(".player-avatar").dataset.tier;
        row.classList.toggle("current",active);
        const info = document.createElement("span");
        info.textContent = active ? "Текущая" : "Ур. " + start;
        row.append(avatar,names[tier],info);
        content.append(row);
      }
    }
    profile.showPage = page => {
      if (dialog.open) dialog.close();
      profile.dataset.page = page;
      profile.querySelector(".pf-home").hidden = page !== "profile";
      sub.hidden = page === "profile";
      content.replaceChildren();
      sub.querySelector("h2").textContent = page === "levels" ? "Уровни" : "Инвентарь";
      if (page === "levels") levels();
      if (page === "inventory") inventory();
      window.scrollTo(0,0);
    };
    for (const [event,page] of [["profile:inventory","inventory"],["profile:level","levels"]]) {
      document.addEventListener(event, () => {
        if (profile.dataset.page === page && !profile.closest("[hidden]")) profile.showPage(page);
      });
    }
    document.addEventListener("pointerdown", event => {
      const menu = content.querySelector(".inv-sort[open]");
      if (menu && !menu.contains(event.target)) menu.open = false;
    });
    function inventory() {
      const body = content;
      let query = "", order = "default";
      if (!state.items.length) {
        const empty = profile.querySelector("[data-empty]").cloneNode(true);
        empty.querySelector("button").remove();
        body.append(empty);
        return;
      }
      body.innerHTML = `
        <div class="inv-tools">
          <input type="search" placeholder="Поиск подарков" aria-label="Название или коллекция">
          <details class="inv-sort">
            <summary><span>По порядку</span><svg class="pf-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></summary>
            <div class="inv-panel">
              <div class="inv-options"></div>
              <div class="inv-range">
                <input type="number" inputmode="numeric" min="0" placeholder="От" aria-label="Цена от">
                <input type="number" inputmode="numeric" min="0" placeholder="До" aria-label="Цена до">
                <img class="pf-star" src="assets/icons/telegram-star.png" alt="звёзд">
              </div>
              <button type="button" class="inv-reset">Сбросить фильтры</button>
            </div>
          </details>
        </div>
        <div class="inv-summary"><span></span></div>
        <div class="pf-grid"></div>
        <p hidden>По этим условиям подарков нет</p>
        <button class="inv-more" hidden>Показать ещё</button>`;
      const input = body.querySelector("input"), sort = body.querySelector(".inv-sort");
      const [min,max] = sort.querySelectorAll("input");
      const options = [
        ["default","По порядку","M4 6H20M4 12H20M4 18H20"],
        ["asc","Дешевле","M4 6H12M4 11H10M4 16H8M17 19V5M13 9L17 5L21 9"],
        ["desc","Дороже","M4 6H12M4 11H10M4 16H8M17 5V19M13 15L17 19L21 15"],
        ["rarity","По редкости","M3 9L7 4H17L21 9L12 21L3 9ZM3 9H21M7 4L12 21L17 4"]
      ];
      const ranks = ["unknown","common","rare","epic","mythic","legendary","exotic"];
      for (const [value,name,path] of options) {
        const button = document.createElement("button");
        button.dataset.sort = value;
        button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>';
        button.append(name);
        button.onclick = () => {
          order = value;
          sort.querySelector("summary span").textContent = name;
          sort.open = false;
          limit = 30;
          render();
        };
        sort.querySelector(".inv-options").append(button);
      }
      sort.onkeydown = e => {
        if (e.key === "Escape") { sort.open = false; sort.querySelector("summary").focus(); }
      };
      sort.querySelector(".inv-reset").onclick = () => {
        min.value = max.value = "";
        sort.querySelector("[data-sort=default]").click();
      };
      min.oninput = max.oninput = () => { limit = 30; render(); };
      const more = body.querySelector(".inv-more");
      const list = body.querySelector(".pf-grid");
      input.value = query;

      let limit = 30;
      function render() {
        const text = query.trim().toLowerCase();
        for (const btn of sort.querySelectorAll("[data-sort]")) btn.setAttribute("aria-pressed",btn.dataset.sort === order);
        sort.classList.toggle("filtered", Boolean(min.value || max.value || order !== "default"));
        const items = state.items.filter(g =>
          (!min.value || g.price >= Number(min.value)) && (!max.value || g.price <= Number(max.value)) &&
          [g.name,g.collection].some(s => (s || "").toLowerCase().includes(text)));
        if (order === "rarity") items.sort((a,b) => ranks.indexOf(b.rarity)-ranks.indexOf(a.rarity));
        else if (order !== "default") items.sort((a,b) => order === "desc" ? b.price-a.price : a.price-b.price);

        body.querySelector(".inv-summary span").replaceChildren(giftCount(items.length) + " · ", price(items.reduce((n,g) => n + g.price,0)));
        list.replaceChildren(...items.slice(0,limit).map(inventoryCard));
        body.querySelector("p").hidden = !!items.length;
        more.hidden = limit >= items.length;
      }
      input.oninput = () => { query = input.value; limit = 30; render(); };


      more.onclick = () => { limit += 30; render(); };
      render();
    }

    profile.addEventListener("inventory:inspect", ({detail:gift}) => {

      show("Подарок","");
      body.innerHTML = `
        <div class="inv-detail">
          <div class="inv-art"><img alt=""></div><h3></h3><span></span><strong></strong>
          <div class="pf-actions"><button>В апгрейд</button><button>Продать</button><button>Вывести</button></div>
          <small>Для пробного апгрейда используется копия подарка.</small>
          <p role="status"></p>
        </div>`;
      body.querySelector("img").src = gift.image;
      const tint = gift.rarity_color || gift.rarityColor;
      if (tint && CSS.supports("color",tint)) body.querySelector(".inv-art").style.setProperty("--tint",tint);
      body.querySelector("h3").textContent = gift.name;
      body.querySelector("span").textContent = [gift.collection, gift.demoReward && "Демо · до перезагрузки"].filter(Boolean).join(" · ");
      body.querySelector("strong").replaceChildren(price(gift.price));
      const [play, sell, withdraw] = body.querySelectorAll("button");
      const status = body.querySelector("p");
      withdraw.onclick = () => {
        status.textContent = gift.demoReward ? "Демо-подарки нельзя вывести." : "Вывод NFT пока не подключён.";
      };
      sell.onclick = () => {
        if (!gift.demoReward) {
          status.textContent = "Продажа реальных подарков пока не подключена.";
          return;
        }
        show("Продать подарок?","Тестовые звёзды обнулятся при выходе из апгрейда. Подарок исчезнет из инвентаря.");
        const buttons = document.createElement("div");
        buttons.className = "pf-actions inv-confirm";
        const confirm = document.createElement("button"), cancel = document.createElement("button");
        confirm.append("Продать за ",price(gift.price));
        cancel.textContent = "Отмена";
        cancel.onclick = () => dialog.close();
        confirm.onclick = () => {
          const index = state.items.indexOf(gift);
          const wallet = window.ShadropBalance;
          const total = wallet.getDemoBalance() + gift.price;
          if (index < 0 || !Number.isSafeInteger(total)) return show("Продажа недоступна","Проверь подарок и баланс.");
          state.items.splice(index,1);
          wallet.setDemoBalance(total);
          profile.showPage(profile.dataset.page);
        };
        buttons.append(confirm,cancel);
        body.append(buttons);
      };
      play.disabled = !gift.image || !(gift.price > 0);
      play.onclick = () => {
        dialog.close();
        window.openGiftUpgrade({...gift});
      };
    });
    let toastTimer;
    const actions = {
      close: () => dialog.close(),
      inventory: () => showSelectedPage("inventory"),
      levels: () => showSelectedPage("levels"),
      home: () => showSelectedPage("profile"),
      stats: () => show("Статистика","Апгрейды за текущую сессию",[
        ["Игр сыграно",state.games],["Побед",state.wins],
        ["Доля побед",state.games ? Math.round(100*state.wins/state.games)+"%" : "—"],
        ["Сумма ставок",price(state.turnover)],["Лучший выигрыш",price(state.best)]
      ]),
      history: () => show("История баланса",history.length ? "Изменения тестового баланса за сессию" : "За эту сессию операций пока нет.",history),
      deposit: () => show("Пополнение","Пополнение реальными звёздами пока недоступно. Тестовые звёзды можно добавить в разделе «Апгрейд» через «Мои подарки» → «С баланса»."),
      withdraw: () => show("Вывод","Тестовые звёзды нельзя вывести. Вывод реальных средств пока не подключён."),
      fair: () => show("Честная игра","В тестовом апгрейде шанс равен 98% от отношения стоимости ставки к стоимости цели. Например, для ставки 50 звёзд и цели 100 звёзд шанс равен 49%. Результат рассчитывается на устройстве."),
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

  window.renderShadropProfile = function (page = "profile") {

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
    profile.showPage(page);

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