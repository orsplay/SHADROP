/* ===== TELEGRAM WEBAPP ===== */

const tg = window.Telegram?.WebApp;

if (tg) {
  tg.ready();
  tg.expand();

  // Keep catalog scrolling inside the Mini App (Bot API 7.7+).
  if (typeof tg.disableVerticalSwipes === 'function') {
    try {
      tg.disableVerticalSwipes();
    } catch (error) {
      console.info('Telegram swipe control unavailable:', error);
    }
  }

  // Полноэкранный режим Telegram
  if (typeof tg.requestFullscreen === 'function') {
    try {
      tg.requestFullscreen();
    } catch (error) {
      console.info('Полноэкранный режим недоступен:', error);
    }
  }

  tg.setBackgroundColor?.('#0D1017');
  tg.setHeaderColor?.('#0D1017');
}

const screen = document.getElementById('screen');
const sharedWins = document.getElementById('sharedWins');
const winsHomeSlot = document.createComment('LIVE WINS');
sharedWins.before(winsHomeSlot);
const nav = document.getElementById('bottomNav');
const navItems = document.querySelectorAll('.nav-item');
const navIndicator = document.getElementById('navIndicator');

const labels = {
  games: 'Игры',
  pass: 'Пасс',
  rocket: 'Ракета',
  cases: 'Кейсы',
  case: 'Кейс',
  upgrade: 'Апгрейд',
  bonuses: 'Бонусы',
  statistics: 'Общая статистика', 'balance-history': 'Кошелёк',
  referrals: 'Реферальная система', inventory: 'Инвентарь', levels: 'Уровни', profile: 'Профиль'
};


/* ========================================
   НИЖНЯЯ НАВИГАЦИЯ
======================================== */

document.querySelector('#bannerTrack .sd-banner-slide:nth-child(2) button')?.addEventListener('click',()=>{
  document.querySelector('.nav-item[data-page="bonuses"]').click();
});

const homeLogo = document.querySelector(".topbar > .topbar-logo");
homeLogo.onclick = event => {
  event.preventDefault();
  if (desktopMode.matches) navItems[0].click();
};
const desktopLinks = document.querySelector(".desk-links");
const desktopPages = document.querySelectorAll("[data-desk-page]");
function openGamePage(page) {
  if (page === "rocket" || page === "upgrade") setActive(navItems[0], page);
  else Array.from(navItems).find(item => item.dataset.page === page)?.click();
}
for (const button of desktopPages) {
  button.onclick = () => openGamePage(button.dataset.deskPage);
}
desktopLinks.querySelector("[data-desk-faq]").onclick = () => {
  const panel = GameTools.sheet("Частые вопросы");
  panel.classList.add("desk-faq");
  for (const [question, answer] of [
    ["Как войти на сайт?", "Нажми «Войти» в шапке и подтверди вход через Telegram."],
    ["Как сменить валюту?", "Нажми на сумму в шапке и выбери валюту. Баланс общий для всех игр."],
    ["Где найти мои подарки?", "Открой «Профиль» и перейди в инвентарь. Там можно посмотреть подарки и выбрать доступное действие."],
    ["Как проверить результат игры?", "Открой «Честную игру» в шапке, затем «Мои раунды». Выбери раунд, чтобы сверить результат и скопировать его данные."],
    ["Как обратиться в поддержку?", "Войди в аккаунт и нажми «Поддержка» в шапке. Если вопрос об игре, укажи её название и номер раунда."]
  ]) {
    const row = document.createElement("details");
    const title = document.createElement("summary");
    title.textContent = question;
    const text = document.createElement("p");
    text.textContent = answer;
    row.append(title, text);
    panel.append(row);
  }
  panel.showModal();
};
desktopLinks.querySelector("[data-desk-fair]").onclick = () => GameTools.openFair();
desktopLinks.querySelector("[data-desk-support]").onclick = () => document.querySelector(".sd-footer-help").click();
desktopLinks.querySelector("a").onclick = event => {
  if (tg?.initData && tg.openTelegramLink) {
    event.preventDefault();
    tg.openTelegramLink(event.currentTarget.href);
  }
};
const desktopMode = matchMedia("(min-width:860px) and (pointer:fine)");
function syncDesktopTools() {
  const host = desktopLinks.querySelector(".desk-sound");
  if (desktopMode.matches) {
    homeLogo.href = "./";
    GameTools.mount(host, null, ["sound"]);
  } else {
    homeLogo.removeAttribute("href");
    host.replaceChildren();
  }
}
desktopMode.addEventListener("change", syncDesktopTools);
syncDesktopTools();

function moveIndicator(activeButton) {
  if (!nav || !navIndicator || !activeButton) return;

  navIndicator.style.width = `${activeButton.offsetWidth}px`;
  navIndicator.style.left = `${activeButton.offsetLeft}px`;
}

function setActive(button, page = button?.dataset.page) {
  if (!button || !screen) return;

  navItems.forEach((item) => {
    const active = item === button;

    item.classList.toggle('is-active', active);

    if (active) {
      item.setAttribute('aria-current', 'page');
    } else {
      item.removeAttribute('aria-current');
    }
  });


  const label = labels[page] || '';

  screen.setAttribute('aria-label', label);

  moveIndicator(button);
  showSelectedPage(page);

  GameTools.tap("tick");
}

navItems.forEach((button) => {
  button.addEventListener('click', () => {
    setActive(button);
  });
});

window.addEventListener('resize', () => {
  const activeButton = document.querySelector(
    '.nav-item.is-active'
  );

  if (activeButton) {
    moveIndicator(activeButton);
  }
});

window.addEventListener('load', () => {
  if (currentPage !== 'games') return;
  const target=new URLSearchParams(location.search).get("notice");
  if(tg?.initData && ["inventory","balance-history","bonuses"].includes(target)){
    const tab=target==="bonuses"?"bonuses":"profile";
    const button=document.querySelector('.nav-item[data-page="'+tab+'"]');
    if(button)return setActive(button,target);
  }
  const activeButton =
    document.querySelector('.nav-item.is-active') ||
    navItems[0];

  if (activeButton) {
    setActive(activeButton);
  }
});


/* ========================================
   ВЕРХНИЕ КНОПКИ
======================================== */

const balanceButton = document.querySelector('.balance-chip');
const depositButton = document.querySelector('.deposit-button');
const profileButton = document.querySelector('.profile-button');

function showNotice(message) {
  if (typeof tg?.showAlert === 'function') {
    tg.showAlert(message);
  } else {
    window.alert(message);
  }
}

balanceButton?.addEventListener("click",()=>window.ShadropWallet.open());
depositButton?.addEventListener("click",()=>window.ShadropWallet.open(true));

profileButton?.addEventListener('click', () => {
  const profileTab = document.querySelector(
    '.nav-item[data-page="profile"]'
  );

  if (profileTab) {
    setActive(profileTab);
  }
});


/* ========================================
   СОСТОЯНИЕ СТРАНИЦ
======================================== */

let profileLoaded = false;
const profileTemplates = new Map(
  ["inventory","statistics","balance-history","levels","referrals"].map(name => [name,document.createElement("template")])
);
let casesLoaded = false;
let caseLoaded = false;
let upgradeLoaded = false;

let currentPage = 'games';
let selectedCaseId = null;
let catalogScroll = 0;

// Храним запросы, чтобы не загружать
// одну и ту же страницу несколько раз.

const pageRequests = {};


/* ========================================
   ОТКРЫТИЕ КЕЙСА
======================================== */

window.openShadropCase = function (caseId) {
  if (!caseId) return;

  selectedCaseId = caseId;
  if(window.SHADROP_CASES?.[caseId]?.free)document.dispatchEvent(new Event("cases:free-open"));

  // В нижнем меню оставляем активной
  // вкладку "Кейсы".

  const casesTab = document.querySelector(
    '.nav-item[data-page="cases"]'
  );

  if (casesTab) {
    navItems.forEach((item) => {
      const active = item === casesTab;

      item.classList.toggle('is-active', active);

      if (active) {
        item.setAttribute('aria-current', 'page');
      } else {
        item.removeAttribute('aria-current');
      }
    });

    moveIndicator(casesTab);
  }

  showSelectedPage('case');

  GameTools.tap("tick");
};


/* ========================================
   ВОЗВРАЩЕНИЕ В КАТАЛОГ
======================================== */

window.closeShadropCase = function () {
  const casesTab = document.querySelector(
    '.nav-item[data-page="cases"]'
  );

  if (casesTab) {
    setActive(casesTab);
  } else {
    showSelectedPage('cases');
  }
};


/* ========================================
   ОТКРЫТИЕ АПГРЕЙДА
======================================== */

window.openShadropUpgrade = () => openGamePage("upgrade");


/* ========================================
   СОЗДАНИЕ КОНТЕЙНЕРОВ
======================================== */

function getPageContainer(id) {
  if (!screen) return null;

  let container = document.getElementById(id);

  if (!container) {
    container = document.createElement('div');

    container.id = id;
    container.hidden = true;

    screen.appendChild(container);
  }

  return container;
}


/* ========================================
   ЗАГРУЗКА HTML
======================================== */

function loadRocketPage() {
  return loadPage(getPageContainer("rocketPageContainer"), "pages/rocket.html?v="+version, "rocket");
}

// Warm only static markup. The round clock and inventory must be fresh on entry.
const rocketTile = document.querySelector("[data-rocket]");
if (rocketTile && "IntersectionObserver" in window && !navigator.connection?.saveData) {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    loadRocketPage();
  });
  observer.observe(rocketTile);
}

async function loadPage(container, path, key) {
  if (!container) return false;

  if (!pageRequests[key]) {
    pageRequests[key] = (async () => {

      const response = await fetch(path, {
        signal: AbortSignal.timeout(10000),
        cache: ["cases","case","upgrade","rocket"].includes(key) ? "default" : "no-store"
      });

      if (!response.ok) {
        throw new Error('HTTP ' + response.status);
      }

      const html = await response.text();

      container.innerHTML = html;
      // Older page fragments can still contain a local copy of the shared feed.
      if (key === 'case') container.querySelectorAll('.sd-live-heading, .sd-live').forEach(el => el.remove());

      return true;
    })();
  }

  try {
    return await pageRequests[key];

  } catch (error) {

    // Разрешаем повторную загрузку после ошибки.

    delete pageRequests[key];

    console.error(
      `Не удалось загрузить страницу ${key}:`,
      error
    );

    container.textContent =
      'Не удалось загрузить страницу. Попробуйте ещё раз.';

    return false;
  }
}


/* ========================================
   ПЕРЕКЛЮЧЕНИЕ СТРАНИЦ SHADROP
======================================== */

let pendingGift = null;
window.openGiftUpgrade = gift => {
  if(!window.ShadropProfileData.state.items.includes(gift))return;
  pendingGift = gift;
  window.openShadropUpgrade();
};

let navigationId = 0;
async function showSelectedPage(page) {
  const id = ++navigationId;
  const loader = document.getElementById("sd-page-load");
  // A cached page can finish before the next paint.
  const frame = requestAnimationFrame(() => {
    if (id === navigationId) loader.classList.remove("done");
  });
  const finish = () => {
    cancelAnimationFrame(frame);
    if (id === navigationId) loader.classList.add("done");
  };
  let limit;
  try {
    await renderSelectedPage(page);
    if (id !== navigationId) return;
    limit = setTimeout(finish, 5000);
    const pending = [...screen.querySelectorAll(":scope > :not([hidden], .topbar, #sharedWins) img[src]")].filter(img => {
      if (img.complete) return false;
      const rect = img.getBoundingClientRect();
      return rect.width && rect.bottom >= 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
    });
    await Promise.allSettled(pending.map(img => {
      img.fetchPriority = "high";
      img.loading = "eager";
      return img.decode();
    }));
  } finally {
    clearTimeout(limit);
    finish();
  }
}

async function renderSelectedPage(page) {
  if (page !== "upgrade") pendingGift = null;
  if (!screen) return;

  if (currentPage === "upgrade" && page !== "upgrade") {
    document.querySelector(".upgrade-page")?.dispatchEvent(new Event("upgrade:leave"));
  }
  const fromCase = currentPage === 'case';
  if (page === 'case') catalogScroll = currentPage === 'cases' ? window.scrollY : 0;
  currentPage = page;
  const selected = page === "case" ? "cases" : profileTemplates.has(page) ? "profile" : page;
  for (const link of desktopPages) {
    if (link.dataset.deskPage === selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.dispatchEvent(new CustomEvent("game:page",{detail:page}));
  const pinWins = ['cases','case','upgrade'].includes(page);
  if (pinWins && sharedWins.parentElement !== screen) {
    screen.querySelector('.topbar').after(sharedWins);
  } else if (!pinWins && sharedWins.parentElement === screen) {
    winsHomeSlot.after(sharedWins);
  }


  /* ===== КОНТЕЙНЕР ПРОФИЛЯ ===== */

  const profileContainer = getPageContainer(
    'profilePageContainer'
  );


  /* ===== КОНТЕЙНЕР КАТАЛОГА КЕЙСОВ ===== */

  const casesContainer = getPageContainer(
    'casesPageContainer'
  );


  /* ===== КОНТЕЙНЕР УНИВЕРСАЛЬНОГО КЕЙСА ===== */

  const caseContainer = getPageContainer(
    'casePageContainer'
  );


  /* ===== КОНТЕЙНЕР АПГРЕЙДА ===== */

  const upgradeContainer = getPageContainer(
    'upgradePageContainer'
  );


  if (
    !profileContainer ||
    !casesContainer ||
    !caseContainer ||
    !upgradeContainer
  ) {
    return;
  }


  /* ===== СКРЫВАЕМ СОДЕРЖИМОЕ ГЛАВНОЙ ===== */

  // Верхнюю панель оставляем видимой.

  Array.from(screen.children).forEach((element) => {

    if (
      element === sharedWins ||
      element.classList.contains('topbar') ||
      element.id === 'profilePageContainer' ||
      element.id === 'casesPageContainer' ||
      element.id === 'casePageContainer' ||
      element.id === 'upgradePageContainer'
    ) {
      return;
    }

    element.hidden = page !== 'games';

  });


  /* ===== ПОКАЗЫВАЕМ НУЖНЫЙ КОНТЕЙНЕР ===== */

  const rocket=getPageContainer("rocketPageContainer");
  rocket.hidden=page!=="rocket";
  const pass=getPageContainer("passPageContainer");
  pass.hidden=page!=="pass";
  const bonuses=getPageContainer("bonusesPageContainer");
  bonuses.hidden=page!=="bonuses";
  if(!bonuses.hidden)window.showBonuses(bonuses);
  const inProfile = page === 'profile' || profileTemplates.has(page);
  profileContainer.hidden = !inProfile;
  casesContainer.hidden = page !== 'cases';
  caseContainer.hidden = page !== 'case';
  upgradeContainer.hidden = page !== 'upgrade';

  screen.setAttribute(
    'aria-label',
    labels[page] || ''
  );


  /* ========================================
     ПРОФИЛЬ
  ======================================== */

if (page === 'pass') {
  window.showPass(pass);
  window.scrollTo(0,0);
  return;
}

if (page === 'rocket') {
  window.GameTools?.enable();
  if (!await loadRocketPage() || currentPage !== 'rocket') return;
  if (rocket.resume) rocket.resume();
  else rocket.resume = window.initRocket(rocket);
  updateHeaderSpacing();
  window.scrollTo(0,0);
  return;
}

if (inProfile) {

  if (!profileLoaded) {

    const loaded = await loadPage(
      profileContainer,
      'pages/profile.html?v=28',
      'profile'
    );

    if (!loaded) return;

    profileLoaded = true;

  }

  if (currentPage !== page) return;

  const template = profileTemplates.get(page);
  if (template) {
    const ok = await loadPage(template, "pages/" + page + ".html?v=21", page);
    if (currentPage !== page) return;
    if (!ok) {
      showNotice("Не удалось загрузить раздел. Попробуйте ещё раз.");
      return;
    }
  }
  window.renderShadropProfile?.(page, template);
  GameTools.profile(document.querySelector(".player-profile .pf-home"));

  return;
}


  /* ========================================
     КАТАЛОГ КЕЙСОВ
  ======================================== */

  if (page === 'cases') {

    if (!casesLoaded) {

      const loaded = await loadPage(
        casesContainer,
        `pages/cases.html?v=${version}`,
        'cases'
      );

      if (!loaded) return;

      casesLoaded = true;

    }

    if (currentPage !== 'cases') return;

    updateHeaderSpacing();
    window.initShadropCases?.();
    if (fromCase) window.scrollTo(0, catalogScroll);

    return;
  }


  /* ========================================
     УНИВЕРСАЛЬНАЯ СТРАНИЦА КЕЙСА
  ======================================== */

  if (page === 'case') {

    if (!caseLoaded) {

      const loaded = await loadPage(
        caseContainer,
        `pages/case.html?v=${version}`,
        'case'
      );

      if (!loaded) return;

      caseLoaded = true;

    }

    if (currentPage !== 'case') return;

    caseContainer.hidden = false;

    const casePage = caseContainer.querySelector(
      '.shadrop-case-page'
    );

    if (!casePage) {

      console.error(
        'SHADROP: содержимое case.html не найдено'
      );

      caseContainer.textContent =
        'Ошибка: не удалось найти содержимое страницы кейса.';

      return;
    }

    if (typeof window.renderShadropCase !== 'function') {

      console.error(
        'SHADROP: скрипт js/case.js не загружен'
      );

      return;
    }

    console.log(
      'SHADROP: открываем кейс',
      selectedCaseId
    );

    window.renderShadropCase(selectedCaseId);
    window.scrollTo(0, 0);

    return;
  }


  /* ========================================
     АПГРЕЙД
  ======================================== */

  if (page === 'upgrade') {

    if (!upgradeLoaded) {

      const loaded = await loadPage(
        upgradeContainer,
        `pages/upgrade.html?v=${version}`,
        'upgrade'
      );

      if (!loaded) return;

      upgradeLoaded = true;

    }

    if (currentPage !== 'upgrade') return;

    upgradeContainer.hidden = false;

    const upgradePage = upgradeContainer.querySelector(
      '.upgrade-page'
    );

    if (!upgradePage) {

      console.error(
        'SHADROP: содержимое upgrade.html не найдено'
      );

      upgradeContainer.textContent =
        'Ошибка: не удалось загрузить раздел апгрейда.';

      return;
    }

    if (typeof window.initUpgrade !== 'function') {

      console.error(
        'SHADROP: скрипт js/upgrade.js не загружен'
      );

      return;
    }

    window.initUpgrade();
    upgradePage?.dispatchEvent(new Event("market:refresh"));
    if (pendingGift) {
      upgradePage.dispatchEvent(new CustomEvent("upgrade:gift", {detail:pendingGift}));
      pendingGift = null;
    }

    console.log(
      'SHADROP: страница апгрейда открыта'
    );

    return;
  }


  /* ========================================
     ГЛАВНАЯ И ОСТАЛЬНЫЕ ВКЛАДКИ
  ======================================== */

  // Для games отображается исходная главная.


}


/* ========================================
   ОБРАБОТКА НАЖАТИЙ НА КЕЙСЫ
======================================== */

// Делегирование событий позволяет работать
// с карточками, загруженными через fetch().

document.addEventListener('click', (event) => {

  if (!(event.target instanceof Element)) return;

  const card = event.target.closest(
    '#casesPageContainer .case-card'
  );

  if (!card) return;

  const caseId = card.dataset.case;

  if (!caseId) return;

  window.openShadropCase(caseId);

});


/* ========================================
   ВЫСОТА ВЕРХНЕЙ ПАНЕЛИ
======================================== */

function updateHeaderSpacing() {

  const header = document.querySelector('.topbar');

  if (!header) return;

  // WKWebView may pan the visual viewport while the keyboard is open.
  // Read the fixed CSS inset, never a transient screen coordinate.
  const inset = parseFloat(getComputedStyle(header).top);
  if (!Number.isFinite(inset) || !header.offsetHeight) return;
  const height = Math.max(0, inset) + header.offsetHeight;

  document.documentElement.style.setProperty(
    '--header-height',
    `${height}px`
  );

}

window.addEventListener(
  'DOMContentLoaded',
  updateHeaderSpacing
);

window.addEventListener(
  'resize',
  updateHeaderSpacing
);

// Telegram can move the fixed header without changing its dimensions.
for (const event of ['safeAreaChanged','contentSafeAreaChanged','fullscreenChanged']) {
  tg?.onEvent?.(event, updateHeaderSpacing);
}

if (window.ResizeObserver) {

  const header = document.querySelector('.topbar');

  if (header) {

    new ResizeObserver(
      updateHeaderSpacing
    ).observe(header);

  }

}


/* ========================================
   ЗАПРЕТ МАСШТАБИРОВАНИЯ НА IOS
======================================== */

[
  "gesturestart",
  "gesturechange",
  "gestureend"
].forEach((eventName) => {

  document.addEventListener(eventName, (event) => {

    event.preventDefault();

  }, { passive: false });

});

document.addEventListener("touchmove", (event) => {

  if (event.touches.length > 1) {

    event.preventDefault();

  }

}, { passive: false });

document.addEventListener("dblclick", (event) => {

  event.preventDefault();

}, { passive: false });

function openShadropDocs(section = 0) {
  const panel = document.createElement("dialog");
  panel.className = "sd-documents";
  panel.setAttribute("aria-label", "Документы SHADROP");
  panel.innerHTML = '<header><b>Документы SHADROP</b><button type="button" aria-label="Закрыть документы"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l10 10M14 4L4 14"/></svg></button></header><iframe title="Документы SHADROP"></iframe>';
  panel.querySelector("iframe").src = section === "terms" || section === "privacy" ? section + ".html?v=4" : "docs.html?v=4" + (section ? "#p" + section : "");
  panel.querySelector("button").onclick = () => panel.close();
  panel.onclick = e => { if (e.target === panel) panel.close(); };
  panel.onclose = () => panel.remove();
  document.body.append(panel);
  panel.showModal();
}

if (document.documentElement.classList.contains("web-browser") && !tg?.initData) {
  const footer = document.querySelector(".sd-footer");
  footer.hidden = false;
  for (const link of footer.querySelectorAll("[data-section]")) {
    link.onclick = () => openShadropDocs(link.dataset.section);
  }
  footer.querySelector(".sd-footer-help").onclick = () => {
    const login = document.querySelector(".sd-enter");
    if (login) login.click();
    else window.ShadropSupport.open();
  };
}
