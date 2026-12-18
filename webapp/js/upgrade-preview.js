(function () {
  "use strict";

  window.initUpgradePreview = function (page, browser, showCatalog, formatPrice, createStar) {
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

    const gifts = [null, null];
    const plusIcons = cards.map(card => card.querySelector(".upgrade-add svg"));
    const descriptions = cards.map(card => card.querySelector(".upgrade-card-description").textContent.trim());
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let catalog = [];
    let side = 1;
    let spinning = false;
    let activeMultiplier = null;
    const RTP = 0.98;
    let probability = 0;
    const prize = find(".upgrade-prize");
    const picks = find(".upgrade-picks");
    const factor = find(".upgrade-factor");
    const summary = find(".upgrade-summary");
    let lastBase;
    let lastTarget;
    const prompt = find(".upgrade-prompt");
    const filters = find(".upgrade-filters");

    const stars = find(".upgrade-stars");
    let session = 0;
    const wallet = window.ShadropBalance;
    const stakeDialog = find(".stake-dialog:not([data-reward-dialog])");
    const rewardDialog = find("[data-reward-dialog]");
    const rewardInput = find("#reward-value");
    const credit = find("[data-credit-value]");
    const creditButton = find("[data-credit]");
    const starMode = () => gifts[1]?.type === "stars";
    const maxReward = () => Number.MAX_SAFE_INTEGER - available() +
      (gifts[0]?.type === "balance" ? Math.min(available(), gifts[0].price) : 0);
    const stakeInput = find("#stake-value");
    const inventory = find('[data-upgrade-sheet="inventory"]');
    const sourceTitle = cards[0].querySelector(".upgrade-card-title");
    const giftTitle = sourceTitle.textContent.trim();
    const available = () => wallet.getDemoBalance();
    const insufficient = () => gifts[0]?.type === "balance" && gifts[0].price > available();

    const unit=window.ShadropWallet;
    for(const field of [stakeInput,rewardInput]){
      const button=document.createElement("button");
      button.type="button";
      button.className="unit-change";
      button.textContent="Сменить валюту";
      button.onclick=()=>unit.open();
      field.before(button);
    }
    function fields(){
      for(const field of [stakeInput,rewardInput]){
        field.step=unit.convert(1);
        field.inputMode="decimal";
      }
      credit.inputMode="decimal";
      credit.placeholder="Сумма · "+unit.name;
      stakeInput.min=unit.convert(1);
      stakeInput.placeholder="От "+unit.value(1);
      find('label[for="stake-value"]').textContent="Ставка · "+unit.name;
      find('label[for="reward-value"]').textContent="Выигрыш · "+unit.name;
      stars.title="Выигрыш · "+unit.name;
      stars.setAttribute("aria-label",stars.title);
      rewardDialog.setAttribute("aria-label",stars.title);
      page.querySelectorAll("[data-amount]").forEach(b=>b.textContent=unit.value(+b.dataset.amount));
    }
    fields();
    function refreshWallet() {
      const balance = available();
      page.querySelectorAll("[data-funds]").forEach(node => {
        node.replaceChildren(unit.value(balance), createStar());
      });
      stakeInput.max = unit.convert(balance);
      page.querySelectorAll("[data-amount]").forEach(button => {
        button.disabled = Number(button.dataset.amount) > balance;
      });
      const apply = stakeDialog.querySelector(".stake-apply");
      apply.disabled = !stakeInput.validity.valid;
      apply.textContent = !balance || unit.raw(stakeInput.valueAsNumber) > balance
        ? "Недостаточно средств" : "Выбрать сумму";
    }
    refreshWallet();
    if (wallet.local) stakeDialog.querySelector("p").textContent = "Локальный режим. При перезагрузке приложения тестовый баланс обнулится.";
    inventory.addEventListener("toggle", refreshWallet);
    function openStake() {
      if (inventory.open) inventory.close();
      stakeInput.value = gifts[0]?.type === "balance" ? unit.convert(gifts[0].price) : "";
      refreshWallet();
      stakeDialog.showModal();
    }
    find(".stake-open").addEventListener("click", openStake);
    function setReward(price, preset = null) {
      if (!gifts[0] || spinning || !Number.isSafeInteger(price) ||
          price <= gifts[0].price || price > maxReward()) return;
      select(1, {type:"stars", name:unit.name, price, rarity_color:"#ffcd00",
        image:unit.icon()}, preset);
    }
    stars.addEventListener("click", () => {
      if (!gifts[0] || spinning) return;
      if (starMode()) return open(1);
      setReward(Math.min(maxReward(), gifts[1]?.price || gifts[0].price * 2));
    });
    rewardDialog.querySelector("[data-stake-close]").onclick = () => rewardDialog.close();
    find("[data-show-gifts]").onclick = () => { rewardDialog.close(); open(1); };
    rewardDialog.querySelector("form").onsubmit = event => {
      event.preventDefault();
      rewardInput.blur();
      setReward(unit.raw(rewardInput.valueAsNumber));
      rewardDialog.close();
    };
    stakeDialog.querySelector("[data-stake-close]").onclick = () => stakeDialog.close();
    function canCredit() {
      const n = unit.raw(credit.value.replace(",","."));
      return /^\d+([.,]\d{1,3})?$/.test(credit.value) && Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(available() + n);
    }
    credit.oninput = () => { creditButton.disabled = !canCredit(); };
    credit.onkeydown = event => {
      if (event.key === "Enter") { event.preventDefault(); creditButton.click(); }
    };
    creditButton.onclick = async () => {
      if (!canCredit()) return;
      credit.blur();
      creditButton.disabled = credit.disabled = true;
      try {
        await wallet.operate("credit",unit.raw(credit.value.replace(",",".")));
      } catch (error) {
        creditButton.disabled = !canCredit();
        window.alert(error.message);
        return;
      } finally {
        credit.disabled = false;
      }
      credit.value = "";
      creditButton.disabled = true;
      refreshWallet();
      if (gifts[0]?.type === "balance") update();
    };
    stakeInput.addEventListener("input", refreshWallet);
    find(".stake-options").addEventListener("click", event => {
      if (!event.target.dataset.amount) return;
      stakeInput.value = unit.convert(+event.target.dataset.amount);
      refreshWallet();
    });
    stakeDialog.querySelector("form").addEventListener("submit", event => {
      event.preventDefault();
      const price = unit.raw(stakeInput.valueAsNumber);
      if (spinning || !Number.isSafeInteger(price) || price < 1 || price > available()) return;

      stakeInput.blur();
      select(0, {type:"balance", name:unit.name, price, rarity_color:"#ffcd00",
        image:unit.icon()});
      stakeDialog.close();
    });

    function giftColor(gift) {
      const color = gift?.rarity_color;
      return color && color !== "transparent" ? color : "#9299A8";
    }

    function syncPicks(source, target) {
      if (lastBase !== source || (target && !starMode() && ![...picks.children].some(b => b.gift === target))) {
        lastBase = source;
        picks.replaceChildren();
        const choices = catalog.filter(g => g.image && g.price > (source?.price || 0));
        const pool = new Set();
        for (const x of [1.5, 2, 4, 8, 16, 28, 3, 5, 10, 20, 25, 30]) {
          const desired = x * (source?.price || 10);
          const gift = (pool.size === 5 && target && !pool.has(target) && choices.includes(target)) ? target : choices.reduce((best, g) => {
            if (pool.has(g)) return best;
            return !best || Math.abs(g.price - desired) < Math.abs(best.price - desired) ? g : best;
          }, null);
          if (!gift) break;
          pool.add(gift);
          const button = document.createElement("button");
          button.type = "button";
          button.className = "upgrade-pick";
          button.title = gift.name + " · " + unit.label(gift.price);
          button.setAttribute("aria-label", button.title);
          const image = new Image();
          image.alt = "";
          image.src = gift.image;
          const ratio = source ? gift.price / source.price : 0;
          button.append(image, source ? "×" + formatPrice(ratio) : unit.value(gift.price));
          if (!source) button.append(createStar());
          button.addEventListener("click", () => select(source ? 1 : 0, gift));
          button.style.setProperty("--rarity-color", giftColor(gift));
          button.gift = gift;
          picks.append(button);
        }
      }
      for (const button of picks.children) {
        button.disabled = spinning;
        button.setAttribute("aria-pressed", String(button.gift === target));
      }
    }

    function reveal(won) {
      const result = won ? "win" : "loss";
      wheel.dataset.result = summary.dataset.result = result;
      label.textContent = won ? "Победа!" : "Неудача";
      if (reduceMotion.matches) return;
      prize.animate(won ? [
        {transform:"scale(.8)"}, {transform:"scale(1.16) translateY(-5%)"},
        {transform:"scale(.98)"}, {transform:"scale(1)"}
      ] : [
        {transform:"translateX(0)"}, {transform:"translateX(-7%) rotate(-6deg)"},
        {transform:"translateX(6%) rotate(5deg)"}, {transform:"translateX(-3%)"},
        {transform:"translateX(0)"}
      ], {duration: won ? 850 : 480, easing:"ease-out"});
      if (!won) return;
      for (let i = 0; i < 24; i++) {
        const bit = document.createElement("i");
        bit.className = "upgrade-spark";
        bit.style.background = ["#ffcd00","#55f2aa","#fff"][i % 3];
        wheel.append(bit);
        const angle = i * Math.PI / 12;
        const x = Math.cos(angle) * wheel.clientWidth * .52;
        const y = Math.sin(angle) * wheel.clientWidth * .46;
        const burst = bit.animate([
          {transform:"scale(.3)",opacity:0},
          {transform:"translate("+x+"px,"+y+"px) rotate(260deg)",opacity:1,offset:.55},
          {transform:"translate("+x*1.1+"px,"+(y+26)+"px) rotate(480deg)",opacity:0}
        ], {duration:850 + (i % 4)*85, easing:"ease-out"});
        burst.onfinish = () => bit.remove();
      }
    }

    function displayGift(card, i) {
      const gift = gifts[i];
      const icon = card.querySelector(".upgrade-add");
      const description = card.querySelector(".upgrade-card-description");
      icon.replaceChildren();
      if (gift) {
        const image = new Image();
        image.src = gift.image;
        image.alt = gift.name;
        card.style.setProperty("--rarity-color", giftColor(gift));
        icon.append(image);
        const price = document.createElement("b");
        price.append(unit.value(gift.price), createStar());
        const name = document.createElement("span");
        name.textContent = gift.name;
        description.replaceChildren(name, price);
        card.title = [gift.collection, gift.name, unit.label(gift.price)].filter(Boolean).join(" · ");
      } else {
        card.style.removeProperty("--rarity-color");
        icon.append(plusIcons[i]);
        description.textContent = descriptions[i];
        card.removeAttribute("title");
      }
    }

    function update() {
      const [source, target] = gifts;
      sourceTitle.textContent = source?.type === "balance" ? "С БАЛАНСА" : giftTitle;
      const valid = source && target && target.price > source.price;
      probability = valid ? RTP * source.price / target.price : 0;
      const value = probability * 100;
      percent.textContent = !valid ? "—" : value < .01 ? "<0,01%" :
        value > 99.99 ? ">99,99%" : value.toLocaleString("ru-RU", {maximumFractionDigits: 2}) + "%";
      label.textContent = source && target && !valid ? "НУЖНА ЦЕЛЬ ДОРОЖЕ" : "ШАНС";
      delete wheel.dataset.result;
      delete summary.dataset.result;
      if (lastTarget !== target) {
        lastTarget = target;
        if (target) prize.src = target.image;
        else prize.removeAttribute("src");
        prize.alt = target?.name || "";
        wheel.style.setProperty("--prize-color", target ? giftColor(target) : "#ffcd00");
      }
      filters.hidden = !source;
      summary.hidden = !source || !target;
      prompt.hidden = Boolean(source && target);
      prompt.querySelector("span").textContent = source ? "Выберите цель" : "Выберите подарок";
      prize.hidden = !target;
      wheel.classList.toggle("awaiting-source", Boolean(target && !source));
      syncPicks(source, target);
      const ratio = valid ? target.price / source.price : 2;
      const inStars = starMode();
      const limit = inStars ? Math.min(maxReward(), Math.max(source.price * 30, target.price)) : 30;
      stars.disabled = spinning;
      stars.setAttribute("aria-pressed", String(Boolean(inStars)));
      range.min = inStars ? source.price + 1 : 1.1;
      range.max = inStars ? Math.max(1, limit) : 30;
      range.step = inStars ? 1 : 0.1;
      if (inStars) {
        range.value = target.price;
        factor.replaceChildren(unit.value(target.price), createStar());
      } else {
        factor.textContent = "×" + formatPrice(ratio);
        if (document.activeElement !== range) range.value = ratio;
      }
      const span = range.max - range.min;
      const progress = span ? (range.value - range.min) / span : 1;
      range.style.setProperty("--range-progress", progress * 100 + "%");
      range.setAttribute("aria-label", inStars ? "Выигрыш · "+unit.name : "Подобрать цель по множителю");
      range.setAttribute("aria-valuetext", inStars ? unit.label(+range.value) : "×" + range.value);
      arc.style.setProperty("--half-sector", probability * 180 + "deg");
      pointer.style.removeProperty("transform");
      cards[0].disabled = spinning;
      cards[1].disabled = spinning || !source;
      controls.forEach(button => {
        const active = Number(button.dataset.multiplier) === activeMultiplier;
        button.disabled = !source || spinning;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      range.disabled = !source || spinning || (inStars && limit < 1);
      submit.disabled = !valid || spinning || insufficient();
      submit.textContent = spinning ? "ВРАЩЕНИЕ…" : insufficient() ? "НЕДОСТАТОЧНО СРЕДСТВ" : valid ? "УЛУЧШИТЬ" :
        source && target ? "ВЫБЕРИ ЦЕЛЬ ДОРОЖЕ" : "УЛУЧШИТЬ";
    }

    function select(i, gift, preset = null) {
      if (spinning || (i === 1 && !gifts[0])) return;
      if (i === 1 && gift.price <= gifts[0].price) return;
      if (i === 0 && gifts[1] && gifts[1].price <= gift.price) {
        gifts[1] = null;
        displayGift(cards[1], 1);
      }
      activeMultiplier = preset;
      gifts[i] = gift;
      displayGift(cards[i], i);
      update();
    }

    function open(i) {
      if (spinning || (i === 1 && !gifts[0])) return;
      side = i;
      title.textContent = i ? "Хочу получить" : "Мой подарок";
      browser.showModal();
      showCatalog(i === 1 ? gifts[0].price : 0);
    }

    find("[data-upgrade-demo]").addEventListener("click", () => {
      find('[data-upgrade-sheet="inventory"]').close();
      open(0);
    });
    cards[1].addEventListener("click", () => {
      if (!starMode()) return open(1);
      rewardInput.min = unit.convert(gifts[0].price + 1);
      rewardInput.max = unit.convert(maxReward());
      rewardInput.value = unit.convert(gifts[1].price);
      rewardDialog.showModal();
    });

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
      update();
      if (!best) submit.textContent = "НЕТ ЦЕЛИ ДОРОЖЕ";
    }
    controls.forEach(button => button.addEventListener("click", () => {
      const multiplier = Number(button.dataset.multiplier);
      if (starMode()) setReward(gifts[0].price * multiplier, multiplier);
      else autoPick(multiplier, multiplier);
    }));
    range.addEventListener("input", () => {
      if (starMode()) setReward(Number(range.value));
      else autoPick(Number(range.value), null);
    });

    function leaveUpgrade() {
      session++;
      pointer.getAnimations().forEach(animation => animation.cancel());
      page.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
      spinning = false;
      activeMultiplier = null;

      credit.value = stakeInput.value = rewardInput.value = "";
      creditButton.disabled = true;
      gifts.fill(null);
      cards.forEach(displayGift);
      refreshWallet();
      update();
    }
    page.addEventListener("upgrade:leave", leaveUpgrade);
    page.addEventListener("upgrade:gift", e => select(0,e.detail));
    window.addEventListener("pagehide", leaveUpgrade);

    submit.addEventListener("click", async () => {
      if (spinning || !probability) return;
      if (insufficient()) { update(); return; }
      const round = session;
      const stake = gifts[0].type === "balance" ? gifts[0].price : 0;
      spinning = true;
      update();
      let result;
      try {
        result = await wallet.operate("round", gifts[0].price, {
          source: stake ? "balance" : "gift", target:gifts[1].price, stars:starMode()
        });
      } catch (error) {
        if (round !== session) return;
        spinning = false;
        refreshWallet();
        update();
        window.alert(error.message);
        return;
      }
      if (round !== session) return;
      const {position,won} = result;
      // Zero degrees points down; the winning arc straddles zero.
      const angle = 1440 + position * 360;

      pointer.style.transformOrigin = "50% " + (pointer.offsetHeight + 1 - wheel.clientHeight / 2) + "px";
      const end = "translateX(-50%) rotate(" + angle + "deg)";
      const spin = pointer.animate({transform: ["translateX(-50%) rotate(0deg)", end]},
        {duration: reduceMotion.matches ? 0 : 2400, easing:"cubic-bezier(.15,.55,.18,1)"});
      await spin.finished.catch(() => {});
      if (round !== session) return;

      refreshWallet();
      spinning = false;
      update();
      pointer.style.transform = end;
      reveal(won);
      document.dispatchEvent(new CustomEvent("upgrade:completed", {
        detail: { won, stake: gifts[0].price, prize: gifts[1].price,
          reward: won && !stake && !starMode() ? gifts[1] : null }
      }));
      if (stake || (starMode() && won)) label.append(unit.bind(document.createElement("span"),won?gifts[1].price:stake,won?" +":" −"), createStar());
      if (!insufficient()) submit.textContent = "ПОВТОРИТЬ";
    });

    document.addEventListener("currency:changed",({detail})=>{
      const values=[credit,stakeInput,rewardInput].map(field=>field.value ?
        Math.round(Number(field.value.replace(",","."))*100/detail.previousRate) : null);
      fields();
      if(gifts[0]){
        rewardInput.min=unit.convert(gifts[0].price+1);
        rewardInput.max=unit.convert(maxReward());
      }
      [credit,stakeInput,rewardInput].forEach((field,i)=>{
        field.value=values[i]>0?String(unit.convert(values[i])):"";
      });
      creditButton.disabled=!canCredit();
      for(const gift of gifts) if(["balance","stars"].includes(gift?.type)){
        gift.name=unit.name; gift.image=unit.icon();
      }
      cards.forEach(displayGift);
      refreshWallet();
      lastBase=undefined;
      syncPicks(...gifts);
      if(starMode()){
        prize.src=unit.icon();
        factor.replaceChildren(unit.value(gifts[1].price),createStar());
        range.setAttribute("aria-valuetext",unit.label(+range.value));
      }
    });
    document.addEventListener("demo-balance:updated",()=>{
      refreshWallet();
      if(!spinning && gifts[0] && !wheel.dataset.result)update();
    });
    update();
    return {
      setCatalog(items) {
        catalog = items.filter(g => g.image && g.price > 0);
        lastBase = undefined;
        syncPicks(...gifts);
      },
      choose(gift) {
        if (spinning || !gift.image || !(gift.price > 0)) return;
        if (side === 1 && (!gifts[0] || gift.price <= gifts[0].price)) return;
        select(side, gift);
        browser.close();
      }
    };
  };
})();
