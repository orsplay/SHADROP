/* ========================================
   SHADROP — ПРОФИЛЬ
======================================== */

(function () {

  const tg = window.Telegram?.WebApp;


  /* ===== ПОЛЬЗОВАТЕЛЬ TELEGRAM ===== */

  function getTelegramUser() {

    return window.ShadropBalance?.getUser() || null;

  }


  /* ========================================
     ЗАГРУЗКА АВАТАРА
  ======================================== */

  let fallbackRequest;
  function recoverAvatar(){
    const user=getTelegramUser();
    if(!user || fallbackRequest)return;
    fallbackRequest=window.ShadropBalance.request({action:"avatar"}).then(({url})=>{
      if(!url || user.telegram_id!==getTelegramUser()?.telegram_id)return;
      recoveredPhoto=url;
      renderHeaderAvatars();
    }).catch(()=>{});
  }
  let recoveredPhoto;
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
      img.referrerPolicy="no-referrer";

      img.onload = () => {

        img.hidden = false;

        img.classList.add("is-user-avatar");

        if (fallback) {
          fallback.hidden = true;
        }

      };

      img.onerror = () => {

        if(img.dataset.avatarUrl!==avatarUrl)return;
        recoverAvatar();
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

  let launchPhoto;
  document.addEventListener("telegram:photo",({detail})=>{
    launchPhoto=detail;
    renderHeaderAvatars();
  });
  function renderHeaderAvatars() {

    const user = getTelegramUser();

    const url=recoveredPhoto||user?.photo_url||launchPhoto;
    if(!url)return;
    const profilePhoto=document.getElementById("playerAvatar");
    if(profilePhoto)loadAvatar(profilePhoto,url,document.getElementById("playerInitial"));

    document.querySelectorAll(
      ".telegram-user-photo"
    ).forEach((img) => {

      loadAvatar(img,url);

    });

  }


  const bot = "https://t.me/shadrop_bot";
  const state = { items: [], availableItems: [], achievements: 0, games: 0, wins: 0, best: 0, bestMultiplier: 0, turnover: 0 };
  const amount = n => n.toLocaleString("ru-RU");

  function price(value) { return window.ShadropWallet.money(value); }
  document.addEventListener("currency:changed",()=>{
    paint();
    const profile=document.querySelector(".player-profile");
    if(profile) window.ShadropLevels.paint(profile);
  });
  document.addEventListener("wallet:ready", renderHeaderAvatars);
  window.ShadropProfileData = {state,amount,price};

  function paint(profile = document.querySelector(".player-profile")) {
    if (!profile) return;
    const values = {
      playerBalance: window.ShadropWallet.funds(window.ShadropBalance?.getBalance() || 0),
      inventoryCount: window.ShadropInventory.giftCount(state.items.length),
      inventoryValue: window.ShadropWallet.value(state.items.reduce((sum,gift) => sum + gift.price, 0)),
      playerGifts: amount(state.items.length),
      playerGames: amount(state.games),
      playerAchievements: amount(state.achievements),
      playerBest: window.ShadropWallet.value(state.best)
    };
    for (const [id,value] of Object.entries(values)) profile.querySelector("#"+id).textContent = value;
    window.ShadropWallet?.render();
    const prize = profile.querySelector(".pf-prize");
    prize.hidden = !state.best;
    profile.querySelector(".pf-game").classList.toggle("has-record", Boolean(state.best));
    profile.querySelector(".pf-game img").hidden = !state.best;
    if (state.best) {
      prize.removeAttribute("data-unit");
      prize.src = state.bestImage || window.ShadropWallet.icon();
      prize.alt = state.bestName || window.ShadropWallet.name;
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
    if(event.detail.stats)Object.assign(state,event.detail.stats);
    state.items = event.detail.items.filter(g => g && Number.isFinite(g.price) && g.price >= 0);
    state.availableItems=state.items.filter(g=>!g.staked);
    paint();
  });
  document.addEventListener("balance:updated", () => paint());

  function initProfileButtons(profile) {
    if (profile.dataset.initialized) return;
    profile.dataset.initialized = "true";
    function updateInvite(){
      const link=ShadropBalance.inviteLink();
      const rate=(ShadropBalance.getRules().economy?.ref??10).toLocaleString("ru-RU")+"%";
      profile.querySelector(".pf-invite p b").textContent=rate;
      profile.querySelectorAll("[data-ref-rate]").forEach(el=>el.textContent=rate);
      profile.querySelector("[data-invite-url]").textContent=link.replace("https://","")||"Войди через Telegram";
      profile.querySelectorAll(".pf-invite [data-pf=copy],.pf-invite [data-pf=share]").forEach(b=>b.disabled=!link);
    }
    updateInvite();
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
    const views = {inventory, referrals:window.renderReferrals, levels:window.ShadropLevels.render, statistics:window.ShadropStatistics.render,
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
    document.addEventListener("wallet:ready", () => {
      updateInvite();
      if(profile.dataset.page==="referrals" && content.querySelector(".ref-link input")?.value!==ShadropBalance.inviteLink()){
        profile.showPage("referrals");
      }
    });
    document.addEventListener("profile:inventory", () => {
      if (!dialog.hasAttribute("data-selling") && profile.dataset.page === "inventory" && !profile.closest("[hidden]")) profile.showPage("inventory");
    });
    let toastTimer;
    const toast=profile.querySelector(".pf-toast");
    profile.notify=message=>{
      clearTimeout(toastTimer);
      toast.textContent=message;
      toastTimer=setTimeout(()=>{toast.textContent="";},2400);
    };
    const actions = {
      docs:()=>openShadropDocs(), terms:()=>openShadropDocs("terms"), privacy:()=>openShadropDocs("privacy"),
      fair:()=>GameTools.openFair(),
      close: () => dialog.close(),
      referrals: () => showSelectedPage("referrals"),
      inventory: () => showSelectedPage("inventory"),
      levels: () => showSelectedPage("levels"),
      home: () => showSelectedPage("profile"),
      stats: () => showSelectedPage("statistics"),
      history: () => showSelectedPage("balance-history"),
      addgift: () => window.ShadropWallet.open("gift"),
      deposit: () => window.ShadropWallet.open(true),
      withdraw: () => window.ShadropWallet.open("withdraw"),
      support: () => window.ShadropSupport.open(),
      telegram: () => telegram(bot),
      share: () => telegram("https://t.me/share/url?url="+encodeURIComponent(ShadropBalance.inviteLink())+"&text="+encodeURIComponent("Присоединяйся к SHADROP!")),
      async copy() {
        try {
          await navigator.clipboard.writeText(ShadropBalance.inviteLink());
          profile.notify("Ссылка скопирована");
        } catch { profile.notify("Скопируй ссылку вручную"); }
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
      : "Игрок";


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
      recoveredPhoto||user?.photo_url||launchPhoto,
      initialElement
    );


    /* ===== КНОПКИ ===== */

    profile.querySelector(".pf-funds strong").textContent = "Баланс";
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
