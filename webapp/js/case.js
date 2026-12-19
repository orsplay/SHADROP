
/* ===== SHADROP MULTI ROULETTE ===== */

(function () {
  "use strict";

  const ITEM_COUNT = 65;
  const WIN_INDEX = 55;
  const SPIN_DURATION = 5200;
  const GAP = 6;
  const STAR_ICON = "assets/icons/telegram-star.png";

  let activeCase = null;
  let multiplier = 1;
  let spinning = false;
  let spinToken = 0;

  function container() {
    return document.getElementById("casePageContainer");
  }

  function colorOf(reward) {
    return window.SHADROP_RARITIES?.[reward.rarity]?.color
      || "#398cff";
  }

  function rarityOf(reward) {
    return window.SHADROP_RARITIES?.[reward.rarity]?.name
      || "Обычный";
  }

  function formatStars(value) {
    return Number(value || 0).toLocaleString("ru-RU");
  }

  function randomReward() {
    const rewards = activeCase.rewards;
    return rewards[Math.floor(Math.random() * rewards.length)];
  }

  function createStarValue(value, className) {
    const element = document.createElement("div");
    element.className = className;

    const amount = document.createElement("span");
    ShadropWallet.bind(amount,Number(value||0));

    const star = document.createElement("img");
    star.src = STAR_ICON;
    star.alt = "Stars";

    element.append(amount, star);
    return element;
  }

  /* ===== ROULETTE ITEM ===== */

  function createItem(reward) {
    const item = document.createElement("div");

    item.className = "shadrop-roulette__item";
    item.style.setProperty("--reward-color", colorOf(reward));

    const img = document.createElement("img");
    img.src = reward.image;
    img.alt = reward.name;
    img.draggable = false;

    item.appendChild(img);
    return item;
  }

  /* ===== POSSIBLE REWARD CARD ===== */

  function createRewardCard(reward) {
    const card = document.createElement("div");

    card.className = "shadrop-reward-card";
    card.style.setProperty("--reward-color", colorOf(reward));

    const img = document.createElement("img");
    img.className = "shadrop-reward-card__image";
    img.src = reward.image;
    img.alt = reward.name;
    img.loading = "lazy";

    const name = document.createElement("div");
    name.className = "shadrop-reward-card__name";
    name.textContent = reward.name;

    const price = createStarValue(
      reward.value,
      "shadrop-reward-card__value"
    );

    card.append(img, name, price);
    return card;
  }

  /* ===== ROULETTE SIZES ===== */

  function updateRouletteSizes() {
    const root = container();
    if (!root) return;

    root.querySelectorAll(".shadrop-roulette")
      .forEach(roulette => {
        const viewport = roulette.querySelector(
          ".shadrop-roulette__viewport"
        );

        if (!viewport || !viewport.clientWidth) return;

        const itemSize = Math.floor(
          (viewport.clientWidth - GAP * 4) / 5
        );

        roulette.style.setProperty(
          "--roulette-item-size",
          `${itemSize}px`
        );
      });
  }

  /* ===== CREATE ROULETTE ===== */

  function createRoulette(index) {
    const roulette = document.createElement("div");
    roulette.className = "shadrop-roulette";
    roulette.dataset.rouletteIndex = index;

    const viewport = document.createElement("div");
    viewport.className = "shadrop-roulette__viewport";

    const track = document.createElement("div");
    track.className = "shadrop-roulette__track";

    viewport.appendChild(track);

    const top = document.createElement("div");
    top.className =
      "shadrop-roulette__pointer shadrop-roulette__pointer--top";

    const bottom = document.createElement("div");
    bottom.className =
      "shadrop-roulette__pointer shadrop-roulette__pointer--bottom";

    const center = document.createElement("div");
    center.className = "shadrop-roulette__center";

    roulette.append(viewport, top, bottom, center);

    return roulette;
  }

  /* ===== FILL TRACK ===== */

  function fillTrack(track, winner = null) {
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < ITEM_COUNT; i++) {
      const reward =
        winner && i === WIN_INDEX
          ? winner
          : randomReward();

      fragment.appendChild(createItem(reward));
    }

    track.style.transition = "none";
    track.style.transform = "translate3d(0,0,0)";
    track.replaceChildren(fragment);
  }

  function getTrackMetrics(track) {
    const first = track.firstElementChild;
    const width = first?.getBoundingClientRect().width || 65;

    const styles = getComputedStyle(track);
    const gap = parseFloat(styles.columnGap) || GAP;

    return {
      width,
      step: width + gap
    };
  }

  function getPosition(track, viewport, index) {
    const { width, step } = getTrackMetrics(track);
    const itemCenter = index * step + width / 2;

    return viewport.clientWidth / 2 - itemCenter;
  }

  function setPreviewPosition(track) {
    const roulette = track.closest(".shadrop-roulette");
    const viewport = roulette?.querySelector(
      ".shadrop-roulette__viewport"
    );

    if (!viewport) return;

    track.style.transition = "none";
    track.style.transform =
      `translate3d(${getPosition(track, viewport, 4)}px,0,0)`;
  }

  /* ===== RENDER ROULETTES ===== */

  function renderRoulettes() {
    const root = container()?.querySelector("#caseRoulettes");

    if (!root || !activeCase) return;

    root.replaceChildren();
    root.dataset.count = multiplier;

    for (let i = 0; i < multiplier; i++) {
      root.appendChild(createRoulette(i));
    }

    updateRouletteSizes();

    root.querySelectorAll(".shadrop-roulette__track")
      .forEach(track => {
        fillTrack(track);
        setPreviewPosition(track);
      });
  }

  /* ===== MULTIPLIERS ===== */

  function updateMultiplierButtons() {
    container()
      ?.querySelectorAll(".shadrop-multiplier")
      .forEach(button => {
        button.classList.toggle(
          "is-active",
          Number(button.dataset.multiplier) === multiplier
        );
      });
  }

  function updatePrice(){
    const root=container();
    const button=root.querySelector("#caseOpenButton");
    if(button){
      button.disabled=true;
      ShadropWallet.bind(root.querySelector("#caseOpenPrice"),activeCase.price*multiplier);
    }
  }
  function setSpinning(value) {
    spinning = value;

    const root = container();
    if (!root) return;

    const open = root.querySelector("#caseOpenButton");
    if(open)open.disabled=true;

    root.querySelectorAll(".shadrop-multiplier")
      .forEach(button => {
        button.disabled = value;
      });
  }

  /* ===== WIN MODAL ===== */

  function closeModal() {
    const overlay = container()?.querySelector("#caseWinOverlay");
    if (overlay) overlay.hidden = true;
  }

  function renderRewards() {
    const grid = container()?.querySelector("#caseRewardsGrid");

    if (!grid || !activeCase) return;

    const order = {
      legendary: 0,
      epic: 1,
      rare: 2,
      uncommon: 3,
      common: 4
    };

    const rewards = [...activeCase.rewards].sort(
      (a, b) =>
        (order[a.rarity] ?? 99) -
        (order[b.rarity] ?? 99)
    );

    grid.replaceChildren();

    rewards.forEach(reward => {
      grid.appendChild(createRewardCard(reward));
    });
  }

  /* ===== EVENTS ===== */

  function bindEvents() {
    const root = container();

    if (!root || root.dataset.caseEventsBound === "true") {
      return;
    }

    root.dataset.caseEventsBound = "true";

    root.querySelectorAll(".shadrop-multiplier")
      .forEach(button => {
        button.addEventListener("click", () => {
          if (spinning) return;

          multiplier = Number(button.dataset.multiplier);

          updateMultiplierButtons();
          updatePrice();
          renderRoulettes();
        });
      });


    root.querySelector("#caseWinClose")
      ?.addEventListener("click", closeModal);

    root.querySelector("#caseWinContinue")
      ?.addEventListener("click", closeModal);

    root.querySelector("#caseWinOverlay")
      ?.addEventListener("click", event => {
        if (event.target.id === "caseWinOverlay") {
          closeModal();
        }
      });
  }

  /* ===== CASE PAGE ===== */

  window.renderShadropCase = function (caseId) {
    const config = window.SHADROP_CASES?.[caseId];

    if (!config || !config.rewards?.length) {
      console.error("SHADROP: кейс не найден:", caseId);
      return;
    }

    spinToken++;
    spinning = false;

    activeCase = config;
    multiplier = 1;

    const root = container();
    if (!root) return;

    const page = root.querySelector(".shadrop-case-page");
    if (!page) return;

    page.style.setProperty(
      "--case-accent",
      config.color || "#a46aff"
    );

    closeModal();
    setSpinning(false);

    updateMultiplierButtons();
    updatePrice();

    renderRoulettes();
    renderRewards();
    bindEvents();
  };

  /* ===== RESPONSIVE ===== */

  window.addEventListener("resize", () => {
    if (!activeCase || spinning) return;

    const root = container();
    if (!root || root.hidden) return;

    updateRouletteSizes();

    root.querySelectorAll(".shadrop-roulette__track")
      .forEach(track => {
        setPreviewPosition(track);
      });
  });

})();
