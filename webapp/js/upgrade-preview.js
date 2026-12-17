(function () {
  "use strict";

  window.initUpgradePreview = function (page, browser, showCatalog, formatPrice) {
    const find = selector => page.querySelector(selector);
    const cards = [...page.querySelectorAll(".upgrade-select-card")];
    const controls = [...page.querySelectorAll(".upgrade-multiplier")];
    const range = find(".upgrade-range");
    const submit = find(".upgrade-submit");
    const pointer = find(".upgrade-pointer");
    const wheel = find(".upgrade-wheel");
    const label = find(".upgrade-chance");
    const percent = find(".upgrade-percent");
    const arc = find(".upgrade-wheel-progress");
    const title = browser.querySelector("#giftBrowserTitle");
    const reset = find(".upgrade-reset");
    const gifts = [null, null];
    const descriptions = cards.map(card => card.querySelector(".upgrade-card-description").textContent.trim());
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let catalog = [];
    let side = 1;
    let spinning = false;
    let activeMultiplier = null;
    let probability = 0;

    function displayGift(card, i) {
      const gift = gifts[i];
      const icon = card.querySelector(".upgrade-add");
      const description = card.querySelector(".upgrade-card-description");
      icon.replaceChildren();
      if (gift) {
        const image = new Image();
        image.src = gift.image;
        image.alt = gift.name;
        icon.style.setProperty("--rarity-color", gift.rarity_color || "#ffcd00");
        icon.append(image);
        description.textContent = gift.name + " · " + formatPrice(gift.price) + " ★";
        card.title = [gift.collection, description.textContent].filter(Boolean).join(" · ");
      } else {
        icon.textContent = "+";
        description.textContent = descriptions[i];
        card.removeAttribute("title");
      }
    }

    function update() {
      const [source, target] = gifts;
      const valid = source && target && target.price > source.price;
      probability = valid ? source.price / target.price : 0;
      const value = probability * 100;
      percent.textContent = !valid ? "—" : value < .01 ? "<0,01%" :
        value > 99.99 ? ">99,99%" : value.toLocaleString("ru-RU", {maximumFractionDigits: 2}) + "%";
      label.textContent = source || target ? "ДЕМО · ШАНС" : "ШАНС";
      arc.style.strokeDashoffset = String(628.32 * (source || target ? 1 - probability : 0));
      pointer.style.removeProperty("transform");
      cards.forEach((card, i) => {
        card.disabled = spinning;
        card.parentElement.querySelectorAll(".upgrade-clear")[i].hidden = !gifts[i] || spinning;
      });
      controls.forEach(button => {
        const active = Number(button.dataset.multiplier) === activeMultiplier;
        button.disabled = !source || spinning;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      range.disabled = !source || spinning;
      reset.disabled = !(source || target) || spinning;
      reset.classList.toggle("has-choice", !reset.disabled);
      submit.disabled = !valid || spinning;
      submit.textContent = spinning ? "ВРАЩЕНИЕ…" : valid ? "УЛУЧШИТЬ · ДЕМО" :
        source && target ? "ВЫБЕРИ ЦЕЛЬ ДОРОЖЕ" : "УЛУЧШИТЬ";
    }

    function select(i, gift) {
      activeMultiplier = null;
      gifts[i] = gift;
      displayGift(cards[i], i);
      update();
    }

    cards.forEach((card, i) => {
      const clear = document.createElement("button");
      clear.type = "button";
      clear.className = "upgrade-clear";
      clear.setAttribute("aria-label", i ? "Убрать цель" : "Убрать исходный подарок");
      clear.textContent = "×";
      clear.hidden = true;
      clear.addEventListener("click", () => select(i, null));
      card.parentElement.append(clear);
    });

    reset.addEventListener("click", () => {
      select(0, null);
      select(1, null);
    });

    function open(i) {
      if (spinning) return;
      side = i;
      title.textContent = i ? "Хочу получить" : "Мой подарок · Демо";
      browser.showModal();
      showCatalog();
    }

    find("[data-upgrade-demo]").addEventListener("click", () => {
      find('[data-upgrade-sheet="inventory"]').close();
      open(0);
    });
    cards[1].addEventListener("click", () => open(1));

    function autoPick(multiplier, preset) {
      if (!gifts[0] || spinning) return;
      const base = gifts[0].price;
      const desired = base * multiplier;
      let best = null;
      for (const gift of catalog) {
        if (gift.price <= base || !gift.image) continue;
        if (!best || Math.abs(gift.price - desired) < Math.abs(best.price - desired)) best = gift;
      }
      gifts[1] = best;
      activeMultiplier = best ? preset : null;
      displayGift(cards[1], 1);
      range.value = multiplier;
      range.style.setProperty("--range-progress", (multiplier - 1.1) / 8.9 * 100 + "%");
      range.setAttribute("aria-valuetext", "×" + multiplier);
      update();
      if (!best) submit.textContent = "НЕТ ЦЕЛИ ДОРОЖЕ";
    }
    controls.forEach(button => button.addEventListener("click", () => {
      const multiplier = Number(button.dataset.multiplier);
      autoPick(multiplier, multiplier);
    }));
    range.addEventListener("input", () => autoPick(Number(range.value), null));

    submit.addEventListener("click", async () => {
      if (spinning || !probability) return;
      spinning = true;
      update();
      const position = Math.random();
      const angle = 1440 + position * 360;
      pointer.style.transformOrigin = "50% " + (pointer.offsetHeight + 1 - wheel.clientHeight / 2) + "px";
      const end = "translateX(-50%) rotate(" + angle + "deg)";
      const spin = pointer.animate({transform: ["translateX(-50%) rotate(0deg)", end]},
        {duration: reduceMotion.matches ? 0 : 2400, easing:"cubic-bezier(.15,.55,.18,1)"});
      await spin.finished.catch(() => {});
      spinning = false;
      update();
      pointer.style.transform = end;
      label.textContent = position < probability ? "ДЕМО · УСПЕХ" : "ДЕМО · НЕУДАЧА";
      submit.textContent = "ПОВТОРИТЬ · ДЕМО";
    });

    update();
    return {
      setCatalog(items) { catalog = items; },
      choose(gift) {
        if (spinning || !gift.image || !(gift.price > 0)) return;
        select(side, gift);
        browser.close();
      }
    };
  };
})();
