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
    const RTP = 0.975;
    let probability = 0;
    const prize = find(".upgrade-prize");
    const picks = find(".upgrade-picks");
    const factor = find(".upgrade-factor");
    const summary = find(".upgrade-summary");
    let lastBase;
    let lastTarget;
    const prompt = find(".upgrade-prompt");


    const stars = find(".upgrade-stars");
    let session = 0;
    const wallet = window.ShadropBalance;
    GameTools.mount(find(".upgrade-brand"));
    const stakeDialog = find(".stake-dialog:not([data-reward-dialog])");
    const rewardDialog = find("[data-reward-dialog]");
    const rewardInput = find("#reward-value");
    const starMode = () => gifts[1]?.type === "stars";
    const maxReward = () => Math.min(units(gifts[0]?.price||0)*100/3,Math.floor(Number.MAX_SAFE_INTEGER/3) - available() +
      (gifts[0]?.type === "balance" ? Math.min(available(), gifts[0].price) : 0));
    const stakeInput = find("#stake-value");
    const inventory = find('[data-upgrade-sheet="inventory"]');
    const sourceTitle = cards[0].querySelector(".upgrade-card-title");
    const giftTitle = sourceTitle.textContent.trim();
    const available = () => wallet.getBalance();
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
    const units=n=>Math.round(n*3);
    const exact=n=>units(n)/3;
    // Keep round-trips from the three-decimal input. Otherwise round down to whole thirds.
    function amountInStars(value,rate){
      const raw=value*100/rate;
      const nearest=exact(raw);
      return Number((nearest*rate/100).toFixed(3))===value ? nearest : Math.floor(raw*3)/3;
    }
    const readAmount=field=>amountInStars(field.valueAsNumber,unit.units[unit.code][2]);
    const short=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:1,useGrouping:false});
    const inputAmount=n=>n>0&&unit.convert(n)<0.1?"<0,1":short(unit.convert(n));
    // Keep the selected thirds independent of the rounded display text.
    let draft=null;
    function writeStake(n){
      draft=n;
      sum.value=n?inputAmount(n):"";
    }
    const all=document.createElement("button");
    all.type="button";
    all.textContent="Всё";
    const options=find(".stake-options");
    options.style.gridTemplateColumns="repeat(5,minmax(0,1fr))";
    options.append(all);
    all.onclick=()=>{
      stakeInput.value=unit.convert(available());
      refreshWallet();
    };
    function fields(){
      for(const field of [stakeInput,rewardInput]){
        field.step="any";
        field.inputMode="decimal";
      }
      stakeInput.min=unit.convert(1/3);
      stakeInput.placeholder="От "+inputAmount(1/3);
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
        node.replaceChildren(inputAmount(balance), createStar());
      });
      all.disabled=balance<=0;
      stakeInput.max = unit.convert(balance);
      const stake=readAmount(stakeInput);

      page.querySelectorAll("[data-amount]").forEach(button => {
        button.disabled = Number(button.dataset.amount) > balance;
      });
      const apply = stakeDialog.querySelector(".stake-apply");
      apply.disabled = !stakeInput.validity.valid || !(stake>0 && stake<=balance);
      apply.textContent = !balance || stakeInput.validity.rangeOverflow
        ? "Недостаточно средств" : "Выбрать сумму";
    }
    refreshWallet();
    // Decimal keyboards in Telegram can insert either separator.
    function decimal(input){
      const text=input.value.trim().replace(",",".");
      return !text?0:/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)?Number(text):NaN;
    }
    function extra(input){
      if(input===sum && draft!==null)return draft<=available()?draft:NaN;
      const value=decimal(input);
      if(value===0)return 0;
      const max=unit.convert(available());
      if(!Number.isFinite(value)||value>max)return NaN;
      const n=value===max?available():amountInStars(value,unit.units[unit.code][2]);
      return n>0 && n<=available()?n:NaN;
    }
    function validateAmount(input,button){
      const n=extra(input);
      if(Number.isFinite(n)){
        input.removeAttribute("aria-invalid");
        button.textContent="Готово";
        return n;
      }
      const value=decimal(input);
      input.setAttribute("aria-invalid","true");
      button.textContent=!Number.isFinite(value)?"Проверьте сумму":
        value>unit.convert(available())?"Недостаточно средств":"Мин. "+inputAmount(1/3)+" "+unit.name;
      return n;
    }
    const stakeBar=find(".up-stake"), slider=find(".up-slider"), sum=find("#up-sum");
    const maxButton=find(".up-max"), giftMode=find(".up-gifts");
    const steps=stakeBar.querySelectorAll(".up-step");
    for(const step of steps)step.onclick=()=>changeStake((units(cashStake())+Number(step.dataset.step))/3);
    const cashStake=()=>gifts[0]?.type==="balance"?gifts[0].price:0;
    function paintStake(reset=false){
      const amount=cashStake();
      slider.max=units(available());
      slider.value=units(amount);
      slider.disabled=spinning||!available();
      maxButton.disabled=slider.disabled;
      steps[0].disabled=spinning||amount<=0;
      steps[1].disabled=spinning||amount>=available();
      sum.disabled=spinning||!wallet.getUser();
      maxButton.textContent="Макс. "+inputAmount(available());
      stakeBar.querySelector("img").src=unit.icon();
      stars.querySelector("img").src=unit.icon();
      if(inventory.open && reset!==true){
        if(draft!==null)slider.value=units(draft);
        track(extra(sum)||0);
        return;
      }
      writeStake(amount);
      sum.removeAttribute("aria-invalid");
      track(amount);
    }
    function track(amount){
      slider.style.setProperty("--fill",100*Number(slider.value)/(Number(slider.max)||1)+"%");
      slider.setAttribute("aria-valuetext",unit.label(amount));
    }
    function changeStake(amount){
      if(spinning||!Number.isFinite(amount)||amount<0||amount>available())return;
      if(amount||cashStake())selectItems([],amount);
    }
    slider.oninput=()=>{
      const raw=Number(slider.value)/3;
      const amount=available()<1||raw===available()?raw:Math.min(available(),Math.round(raw));
      slider.value=units(amount);
      writeStake(amount);
      track(amount);
      if(inventory.open)syncDraft();
    };
    slider.onchange=()=>desktop.matches&&changeStake(Number(slider.value)/3);
    maxButton.onclick=()=>{
      if(!inventory.open)return changeStake(available());
      slider.value=slider.max;
      slider.oninput();
    };
    sum.oninput=()=>{
      draft=null;
      const value=extra(sum);
      sum.setAttribute("aria-invalid",String(!Number.isFinite(value)));
      if(Number.isFinite(value)){slider.value=units(value);track(value)}
      if(inventory.open)syncDraft();
      else syncSubmit();
    };
    sum.onchange=()=>desktop.matches&&changeStake(extra(sum));
    sum.onkeydown=e=>{
      if(e.key!=="Enter"||e.isComposing)return;
      e.preventDefault();
      if(inventory.open)choose.click();
      else sum.blur();
    };
    page.addEventListener("click",event=>{
      if(event.target.closest(".up-cases")){
        inventory.close();
        document.querySelector('.nav-item[data-page="cases"]').click();
      }
    });
    let syncDraft;
    inventory.addEventListener("close",()=>paintStake());
    const choose=document.createElement("button");
    choose.type="button";
    choose.textContent="Готово";
    choose.className="choose-stake";
    inventory.append(choose);
    const selected=new Set();
    let angle=0, motion;

    const transform=a=>"translateX(-50%) rotate("+a+"deg)";
    function stopSpin(reset=false){
      motion?.cancel();
      motion=null;
      if(reset)angle=0;
      pointer.style.transform=transform(angle);
    }
    async function land(position){
      pointer.style.transformOrigin="50% "+(pointer.offsetHeight+1-wheel.clientHeight/2)+"px";
      const fast=GameTools.settings.fast;
      const distance=(fast?1:3)*360+((position*360-angle)%360+360)%360;
      motion=pointer.animate({transform:[transform(angle),transform(angle+distance)]},
        {duration:reduceMotion.matches?0:fast?800:3000,easing:"cubic-bezier(.12,.65,.25,1)",fill:"both"});
      const current=motion;
      if(!reduceMotion.matches)GameTools.follow(current,t=>distance*t/30,()=>motion===current);
      await current.finished.catch(()=>{});
      if(motion===current){angle=position*360;stopSpin()}
    }

    const plus=document.createElement("button");
    plus.type="button";
    plus.className="upgrade-add wheel-plus";
    plus.onclick=()=>{
      if(!desktop.matches&&!spinning)cards[gifts[0]?1:0].click();
    };
    plus.append(plusIcons[0].cloneNode(true));
    prompt.querySelector("svg").replaceWith(plus);
    page.addEventListener("invalid",event=>event.preventDefault(),true);

    const desktop = matchMedia("(min-width:860px) and (pointer:fine)");
    let desk;
    function setupDesktop(){
      plus.disabled=desktop.matches;
      if(!desktop.matches){
        inventory.querySelector(".stake-open").after(stakeBar);
        desk?.remove();
        desk=null;
        return;
      }
      if(desk)return;
      find(".upgrade-filters").before(stakeBar);
      const root=document.createElement("div");
      root.className="upgrade-desk";
      cards.forEach((card,i)=>{card.inert=true;if(!gifts[i])displayGift(card,i)});
      root.innerHTML=["Мои подарки","Каталог улучшений"].map((title,i)=>`
        <section>
          <header><h2>${title}</h2></header>
          ${i?"":'<div class="sd-locked"><strong>Вы не авторизованы</strong><p>Войдите, чтобы улучшать подарки</p><button class="sd-signin" type="button">Войти</button></div>'}
          <div class="desk-scroll"><div class="pf-grid" data-${i?"target":"owned"}-grid></div>
          ${i?'<button type="button" class="desk-more">Показать ещё</button>':""}</div>
        </section>`).join("");
      if(document.documentElement.classList.contains("web-guest")){
        const redo=document.createElement("sd-redo");
        redo.setAttribute("aria-hidden","true");
        root.querySelector(".sd-locked").prepend(redo);
      }
      page.append(root);
      const [owned,targets]=root.querySelectorAll(".pf-grid"),more=root.querySelector(".desk-more");
      const lifetime=new AbortController();
      const filters=[...root.children].map((section,i)=>{
        const scroll=section.querySelector(".desk-scroll");

        for(const node of inventory.querySelectorAll(".upgrade-search,.upgrade-filter-row,[data-upgrade-dropdown]")){
          scroll.before(node.cloneNode(true));
        }
        if(i){
          section.querySelectorAll('[data-sort-value="default"],[data-sort-value="rarity"]').forEach(el=>el.remove());
        }
        const list=()=>i?catalog:window.ShadropProfileData.state.availableItems;
        return page.bindDesktopFilters(section,list,()=>{
          if(i)lastCatalog=null;else lastItems=null;
          scroll.scrollTop=0;
          paint();
        },i?"asc":"default",lifetime.signal);
      });

      let lastItems,lastCatalog,lastSource,lastUnit,limit=24;
      function drawTargets(){
        const matches=filters[1](catalog.filter(g=>g.price>(gifts[0]?.price||0)&&(!gifts[0]||g.price<=maxReward())));
        targets.replaceChildren();
        for(const gift of matches.slice(0,limit)){
          const tile=window.ShadropInventory.card(gift,()=>select(1,gift));
          tile.dataset.targetId=gift.id;
          targets.append(tile);
        }
        if(!matches.length)targets.textContent=lastCatalog.length?"Нет подходящих подарков":"Загрузка каталога…";
        more.hidden=matches.length<=limit;
      }
      function paint(){
        const items=window.ShadropProfileData.state.availableItems;
        const source=gifts[0],currency=unit.name;
        root.inert=spinning;
        if(currency!==lastUnit)root.querySelectorAll(".upgrade-price-input img").forEach(img=>img.src=unit.icon());
        if(lastItems!==items||currency!==lastUnit){
          lastItems=items;
          owned.replaceChildren();
          for(const gift of filters[0](items)){
            const tile=window.ShadropInventory.card(gift,()=>{
              if(spinning)return;
              const current=gifts[0];
              const ids=new Set(!current||current.type==="balance"?[]:current.ids||[current.id]);
              if(ids.has(gift.id))ids.delete(gift.id);
              else if(ids.size<100)ids.add(gift.id);
              const list=window.ShadropProfileData.state.availableItems.filter(g=>ids.has(g.id));
              selectItems(list);
            });
            tile.dataset.itemId=gift.id;
            owned.append(tile);
          }
          if(!items.length){
            const empty=inventory.querySelector(".upgrade-inventory-empty").cloneNode(true);
            empty.hidden=false;
            owned.append(empty);
          }else if(!owned.childElementCount)owned.textContent="Нет подходящих подарков";
          owned.closest("section").classList.toggle("up-empty",!items.length);
        }
        if(lastCatalog!==catalog||lastSource!==source?.price||currency!==lastUnit){
          lastCatalog=catalog;lastSource=source?.price;lastUnit=currency;limit=24;
          drawTargets();
        }
        const ids=new Set((source?.ids||[source?.id]).map(String));
        for(const tile of owned.querySelectorAll("[data-item-id]"))tile.setAttribute("aria-pressed",String(ids.has(tile.dataset.itemId)));
        targets.inert=!source&&!document.documentElement.classList.contains("web-guest");
        for(const tile of targets.children)tile.setAttribute("aria-pressed",String(tile.dataset.targetId===String(gifts[1]?.id)));
      }
      more.onclick=()=>{limit+=24;drawTargets();paint()};
      desk={paint,remove:()=>{lifetime.abort();root.remove();cards.forEach((card,i)=>{card.inert=false;if(!gifts[i])displayGift(card,i)})}};
      paint();
    }
    desktop.addEventListener("change",setupDesktop);
    document.addEventListener("profile:inventory",()=>{
      const source=gifts[0];
      if(!spinning&&source&&source.type!=="balance"){
        const ids=source.ids||[source.id];
        if(window.ShadropProfileData.state.items.some(g=>g.staked&&ids.includes(g.id)))selectItems([]);
      }
      if(inventory.open&&window.ShadropProfileData.state.items.some(g=>g.staked&&inventory.querySelector('[data-owned="'+g.id+'"]')))drawInventory();
      if(desk)queueMicrotask(()=>desk?.paint());
    });
    setupDesktop();

    function drawInventory(){
      if(!inventory.open)return;
      refreshWallet();
      const items=window.ShadropProfileData.state.availableItems;
      const panel=find('[data-upgrade-panel="inventory"]');
      panel.querySelectorAll("[data-owned]").forEach(node=>node.remove());
      panel.querySelector(".upgrade-inventory-empty").hidden=items.length>0;
      inventory.classList.toggle("up-empty",!items.length);
      paintStake(true);
      const field=sum;
      syncDraft=sync;
      selected.clear();
      const active=gifts[0];
      if(active&&active.type!=="balance")for(const id of active.ids||[active.id])selected.add(id);
      const current=()=>window.ShadropProfileData.state.availableItems.filter(g=>selected.has(g.id));
      function sync(){
        const amount=validateAmount(field,choose);
        if(amount>0&&selected.size){
          selected.clear();
          for(const node of panel.querySelectorAll("[data-owned]"))node.setAttribute("aria-pressed","false");
        }
        const total=selected.size?current().reduce((sum,g)=>sum+g.price,0):amount;
        choose.disabled=!(total>0);
      }
      for(const gift of items){
        const card=window.ShadropInventory.card(gift,()=>{
          if(selected.has(gift.id))selected.delete(gift.id);
          else if(selected.size<100){
            selected.add(gift.id);
            writeStake(0);
            slider.value=0;
            track(0);
          }
          card.setAttribute("aria-pressed",selected.has(gift.id));
          sync();
        });
        card.setAttribute("aria-pressed",selected.has(gift.id));
        card.dataset.owned=String(gift.id);
        panel.append(card);
      }
      choose.onclick=()=>{
        const list=current();
        const amount=validateAmount(field,choose);
        if(!Number.isFinite(amount))return sync();
        if(list.length!==selected.size)return drawInventory();
        field.blur();
        inventory.close();
        selectItems(list,amount);
      };
      sync();
    }

    function selectItems(list,amount=0){
        if(!list.length){
          if(amount)return select(0,{type:"balance",name:unit.name,price:amount,rarity_color:"#ffcd00",image:unit.icon()});
          gifts.fill(null);activeMultiplier=null;cards.forEach(displayGift);update();return;
        }
        if(list.length===1)return select(0,list[0]);
        const price=exact(list.reduce((sum,g)=>sum+g.price,0));
        const n=list.length;
        const word={one:"подарок",few:"подарка",many:"подарков"}[new Intl.PluralRules("ru").select(n)];
        select(0,{...list[0],price,ids:list.map(g=>g.id),stickers:list.slice(0,3),
          collection:"",name:n+" "+word});
    }
    inventory.addEventListener("upgrade:open",drawInventory);
    if(inventory.open)drawInventory();
    function refreshEntry(previousRate){
      if(!inventory.open)return;
      const field=sum;
      if(draft!==null){
        writeStake(draft);
        slider.max=units(available());
        syncDraft();
        return;
      }
      if(previousRate && field.value){
        const value=amountInStars(decimal(field),previousRate);
        if(Number.isFinite(value)&&value>0)writeStake(value);
      }
      slider.max=units(available());
      syncDraft();
    }
    function openStake() {
      if (inventory.open) inventory.close();
      stakeInput.value = gifts[0]?.type === "balance" ? unit.convert(gifts[0].price) : "";
      refreshWallet();
      stakeDialog.showModal();
    }
    find(".stake-open").addEventListener("click", openStake);
    function setReward(price, preset = null) {
      if (!gifts[0] || spinning || !Number.isSafeInteger(units(price)) ||
          price <= gifts[0].price || price > maxReward()) return;
      price=exact(price);
      if(price<=gifts[0].price)return;
      select(1, {type:"stars", name:unit.name, price, rarity_color:"#ffcd00",
        image:unit.icon()}, preset);
    }
    stars.onclick=()=>{
      if(!gifts[0]||spinning)return;
      if(browser.open)browser.close();
      if(starMode())return editReward();
      const price=firstCashPrice(gifts[0]);
      setReward(price,price/gifts[0].price);
    };
    giftMode.onclick=()=>{
      if(!gifts[0]||spinning)return;
      if(starMode())return pickMinimum();
      if(!desktop.matches)open(1);
      else find(".upgrade-desk section:last-child").scrollIntoView({block:"nearest",behavior:reduceMotion.matches?"instant":"smooth"});
    };
    rewardDialog.querySelector("[data-stake-close]").onclick = () => rewardDialog.close();
    find("[data-show-gifts]").onclick = () => { rewardDialog.close(); open(1); };
    rewardDialog.querySelector("form").onsubmit = event => {
      event.preventDefault();
      rewardInput.blur();
      setReward(readAmount(rewardInput));
      rewardDialog.close();
    };
    stakeDialog.querySelector("[data-stake-close]").onclick = () => stakeDialog.close();
    stakeInput.addEventListener("input", refreshWallet);
    find(".stake-options").addEventListener("click", event => {
      if (!event.target.dataset.amount) return;
      stakeInput.value = unit.convert(+event.target.dataset.amount);
      refreshWallet();
    });
    stakeDialog.querySelector("form").addEventListener("submit", event => {
      event.preventDefault();
      const price = readAmount(stakeInput);
      if (spinning || !Number.isSafeInteger(units(price)) || price < 1/3 || price > available()) return;

      stakeInput.blur();
      select(0, {type:"balance", name:unit.name, price, rarity_color:"#ffcd00",
        image:unit.icon()});
      stakeDialog.close();
    });

    function giftColor(gift) {
      const color = gift?.rarity_color;
      return color && color !== "transparent" ? color : "#9299A8";
    }

    picks.addEventListener("wheel",event=>{
      if(event.ctrlKey||event.shiftKey||event.deltaX||!event.deltaY)return;
      const before=picks.scrollLeft;
      picks.scrollLeft+=event.deltaY*(event.deltaMode===1?16:1);
      if(before!==picks.scrollLeft)event.preventDefault();
    },{passive:false});

    function syncPicks(source, target) {
      if(!source){lastBase=undefined;picks.replaceChildren();return}
      const cash=starMode();
      if (lastBase !== source || cash !== picks.classList.contains("cash-picks") ||
          (!cash && target && ![...picks.children].some(b => b.gift === target))) {
        if(lastBase !== source || cash !== picks.classList.contains("cash-picks"))picks.scrollLeft=0;
        lastBase = source;
        picks.classList.toggle("cash-picks",cash);
        picks.replaceChildren();
        const choices = cash ? [] : catalog.filter(g => g.image && g.price > source.price && g.price<=maxReward());
        const pool = new Set();
        const minimum=choices.reduce((best,g)=>!best||g.price<best.price?g:best,null);
        const factors = cash ? [1.2,2,3,4,5,8,10,12,16,20,25,30] : [1.2,1,2,4,8,16,28,3,5,10,20,25];
        for (const x of factors) {
          const desired = x * source.price;
          let gift;
          const money=cash||x===1.2;
          if(money){
            const price=x===1.2?firstCashPrice(source):exact(desired);
            if(price<=source.price || price>maxReward() || pool.has(price))continue;
            if(cash)pool.add(price);
            gift={name:unit.name,price,image:unit.icon()};
          }else{
            gift = x===1 ? minimum : (pool.size === 5 && target && !pool.has(target) && choices.includes(target)) ? target : choices.reduce((best, g) => {
              if (pool.has(g)) return best;
              return !best || Math.abs(g.price - desired) < Math.abs(best.price - desired) ? g : best;
            }, null);
            if (!gift) break;
            pool.add(gift);
          }
          const button = document.createElement("button");
          button.type = "button";
          button.className = "upgrade-pick";
          button.dataset.rarity = gift.rarity || "unknown";
          button.title = gift.name + " · " + unit.label(gift.price);
          button.setAttribute("aria-label", button.title);
          const image = new Image();
          image.alt = "";
          image.src = gift.image;
          const ratio = gift.price / source.price;
          if(money){
            button.classList.add("cash-pick");
            button.title="На баланс · "+inputAmount(gift.price)+" "+unit.name;
            button.setAttribute("aria-label",button.title);
            const amount=document.createElement("span");
            amount.append(cash?inputAmount(gift.price):"На",image);
            button.append(amount);
            button.onclick=()=>setReward(gift.price,ratio);
          }else{
            button.append(image);
            button.onclick=()=>select(1,gift);
          }
          const multiplier=document.createElement("b");
          multiplier.textContent=factorLabel(ratio);
          multiplier.style.color=ratio>=10?"#ffda48":ratio>=5?"#cf9aff":ratio>=2?"#4ce1aa":"#fff";
          button.append(multiplier);
          button.style.setProperty("--rarity-color", money?"#ffcd00":giftColor(gift));
          button.gift = gift;
          picks.append(button);
        }
        if(cash){
          const button=document.createElement("button");
          button.type="button";
          button.className="upgrade-pick cash-pick";
          const label=document.createElement("span");
          button.title="На подарок";
          button.setAttribute("aria-label",button.title);
          const icon=new Image();
          icon.alt="";
          icon.src="catalog_export/Gift_5170250947678437525/base.webp";
          label.append("На",icon);
          button.append(label);
          button.onclick=()=>giftMode.click();
          picks.prepend(button);
        }else{
          const giftsOnly=Array.from(picks.children).slice(1);
          picks.append(...giftsOnly.sort((a,b)=>a.gift.price-b.gift.price));
        }
      }
      for (const button of picks.children) {
        button.disabled = spinning;
        if(!button.gift)continue;
        const chosen=cash ? units(button.gift.price)===units(target.price) : button.gift===target;
        if(chosen && button.getAttribute("aria-pressed")!=="true"){
          requestAnimationFrame(()=>{
            if(!button.isConnected||button.getAttribute("aria-pressed")!=="true")return;
            const strip=picks.getBoundingClientRect(), item=button.getBoundingClientRect();
            const delta=Math.min(0,item.left-strip.left)||Math.max(0,item.right-strip.right);
            if(delta)picks.scrollBy({left:delta,behavior:reduceMotion.matches?"instant":"smooth"});
          });
        }
        button.setAttribute("aria-pressed",String(chosen));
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
        card.style.setProperty("--rarity-color", giftColor(gift));
        const images=gift.stickers||[gift];
        images.forEach((item,index)=>{
          const image=new Image();
          image.src=item.image;
          image.alt=item.name;
          if(images.length>1){
            const offset=index-(images.length-1)/2;
            image.style.transform="translateX("+offset*35+"%) rotate("+offset*14+"deg)";
          }
          icon.append(image);
        });
        const price = document.createElement("b");
        price.append(inputAmount(gift.price), createStar());
        const name = document.createElement("span");
        name.textContent = gift.name;
        description.replaceChildren(name, price);
        card.title = [gift.collection, gift.name, unit.label(gift.price)].filter(Boolean).join(" · ");
      } else {
        card.style.removeProperty("--rarity-color");
        icon.append(plusIcons[i]);
        description.textContent = desktop.matches ? (i?"Выберите цель в каталоге":"Выберите подарок или баланс") : descriptions[i];
        card.removeAttribute("title");
      }
    }

    function update() {
      const [source, target] = gifts;
      sourceTitle.textContent = source?.type === "balance" ? "С БАЛАНСА" : giftTitle;
      const valid = source && target && target.price > source.price && target.price<=maxReward();
      probability = valid ? RTP * source.price / target.price : 0;
      const value = Number((probability * 100).toFixed(8));
      percent.textContent = !valid ? "—" : value < .01 ? "<0,01%" :
        value > 99.99 ? ">99,99%" : value.toLocaleString("ru-RU", {maximumFractionDigits: 1}) + "%";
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
      paintStake();
      picks.hidden=!source;
      giftMode.disabled=!source||spinning;
      giftMode.setAttribute("aria-pressed",String(!!source&&!starMode()));
      summary.hidden = !source || !target;
      prompt.hidden = Boolean(source && target);
      const hint=source?"Выберите цель":"Подарок или баланс";
      plus.setAttribute("aria-label",hint);
      prompt.querySelector("span").textContent=hint;
      prize.hidden = !target;
      wheel.classList.toggle("awaiting-source", Boolean(target && !source));
      syncPicks(source, target);
      const ratio = valid ? target.price / source.price : 2;
      const inStars = starMode();
      const limit = inStars ? Math.min(maxReward()/source.price,Math.max(30,ratio)) : 30;
      stars.disabled = !source || spinning;
      stars.setAttribute("aria-pressed", String(Boolean(inStars)));
      // More travel for small multipliers, then whole steps above ×2.
      range.min = 1;
      range.max = Math.ceil(limit)+8;
      range.step = 1;
      if(inStars || document.activeElement!==range)range.value=ratio<=2?(ratio-1)*10:ratio+8;
      if(inStars)factor.replaceChildren(inputAmount(target.price), createStar());
      else factor.textContent = factorLabel(ratio);
      const span = range.max - range.min;
      const progress = span ? (range.value - range.min) / span : 1;
      range.style.setProperty("--range-progress", progress * 100 + "%");
      range.setAttribute("aria-label", inStars ? "Выигрыш · "+unit.name : "Подобрать цель по множителю");
      range.setAttribute("aria-valuetext", inStars ? unit.label(target.price) : factorLabel(ratio));
      arc.style.setProperty("--half-sector", probability * 180 + "deg");

      cards[0].disabled = spinning;
      cards[1].disabled = spinning || (!source && !document.documentElement.classList.contains("web-guest"));
      controls.forEach(button => {
        const active = Number(button.dataset.multiplier) === activeMultiplier && (!inStars || units(target.price)===units(source.price)*activeMultiplier);
        button.disabled = !source || spinning;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      range.disabled = !source || spinning;
      syncSubmit();
    }
    function syncSubmit(){
      desk?.paint();
      const [source,target]=gifts;
      const valid=source&&target&&units(target.price)>units(source.price)&&units(target.price)<=100*units(source.price);
      const rules=wallet.getRules();
      const limited=rules.upgrade===false||(source&&((source.type!=="balance"&&rules.gift_upgrade===false)||
        source.price<(rules.stake_min??0)||source.price>(rules.stake_max??Infinity)));
      submit.disabled=spinning||(desktop.matches&&sum.getAttribute("aria-invalid")==="true")||!valid||limited||(source.type==="balance"?insufficient():!(source.ids||[source.id]).every(id=>window.ShadropProfileData.state.availableItems.some(item=>item.id===id)));
      submit.textContent=spinning?"УЛУЧШАЕМ…":insufficient()?"НЕДОСТАТОЧНО СРЕДСТВ":"УЛУЧШИТЬ";
    }

    function select(i, gift, preset = null) {
      if (spinning || (i === 1 && !gifts[0])) return;
      if (i === 1 && (gift.price <= gifts[0].price || gift.price>maxReward())) return;
      GameTools.tap("tick");
      activeMultiplier = preset;
      gifts[i] = gift;
      displayGift(cards[i], i);
      if(i===0)return pickMinimum();
      update();
    }

    function factorLabel(ratio){
      return ratio>1 && ratio<1.05 ? "×1+" : "×"+short(ratio);
    }

    function firstCashPrice(source){
      return Math.max((units(source.price)+1)/3,exact(source.price*1.2));
    }

    function pickMinimum(){
      const base=gifts[0].price, limit=maxReward();
      let minimum=null;
      for(const gift of catalog){
        if(gift.image && gift.price>base && gift.price<=limit && (!minimum||gift.price<minimum.price))minimum=gift;
      }
      activeMultiplier=null;
      gifts[1]=minimum;
      displayGift(cards[1],1);
      update();
    }

    function open(i) {
      if (spinning || (i === 1 && !gifts[0])) return;
      side = i;
      title.textContent = i ? "Хочу получить" : "Мой подарок";
      browser.showModal();
      showCatalog(i === 1 ? gifts[0].price : 0);
    }

    cards[1].addEventListener("click", () => {
      if (!desktop.matches || !starMode()) return open(1);
      editReward();
    });
    function editReward(){
      rewardInput.min = unit.convert((units(gifts[0].price)+1)/3);
      rewardInput.max = unit.convert(maxReward());
      rewardInput.value = "";
      rewardInput.placeholder = inputAmount(gifts[1].price);
      rewardDialog.showModal();
    }

    function autoPick(multiplier, preset) {
      if (!gifts[0] || spinning) return;
      const base = gifts[0].price;
      const desired = base * multiplier;
      let best = null;
      for (const gift of catalog) {
        if (gift.price <= base || gift.price>maxReward() || !gift.image) continue;
        if (!best || Math.abs(gift.price - desired) < Math.abs(best.price - desired)) best = gift;
      }
      gifts[1] = best;
      activeMultiplier = best ? preset : null;
      displayGift(cards[1], 1);
      range.value = multiplier<=2?(multiplier-1)*10:multiplier+8;
      update();
      if (!best) submit.textContent = "НЕТ ЦЕЛИ ДОРОЖЕ";
    }
    controls.forEach(button => button.addEventListener("click", () => {
      const multiplier = Number(button.dataset.multiplier);
      if (starMode()) setReward(gifts[0].price * multiplier, multiplier);
      else autoPick(multiplier, multiplier);
    }));
    range.addEventListener("input", () => {
      const position=Number(range.value);
      const x=position<=10?1+position/10:position-8;
      if (starMode())setReward(Math.min(maxReward(),Math.max((units(gifts[0].price)+1)/3,exact(gifts[0].price*x))),x);
      else autoPick(x,null);
    });

    let retry;
    submit.addEventListener("click",async()=>{
      syncSubmit();
      if(submit.disabled)return;
      const [source,target]=gifts;
      const params={inventory:source.type==="balance"?null:source.ids||source.id,stake:units(source.price),extra:0,target:units(target.price),
        gift:starMode()?null:String(target.id)};
      const key=JSON.stringify(params);
      const request=retry?.key===key?retry.request:crypto.randomUUID();
      const current=session;
      spinning=true;
      update();
      try{
        const seed=await GameTools.begin(null,request);
        if(current!==session)return;
        GameTools.cue("start");
        await wallet.upgrade({...params,...seed},async(data)=>{
        const {won,position}=data;
        if(current!==session)return;
        retry=null;
        await land(position);
        if(current!==session)return;
        spinning=false;
        update();

        GameTools.finish(null,seed,data,params);
        reveal(won);
        if(won&&!params.gift)wallet.announceWin({action:"reveal_win",request},()=>current===session);
        if(won&&params.gift){
          const itemId="upgrade:"+wallet.getUser().id+":"+request;
          const item=data.items.find(g=>g.gift_id===itemId);
          if(item){
            spinning=true;
            submit.disabled=true;
            if(!reduceMotion.matches)await new Promise(resolve=>setTimeout(resolve,GameTools.settings.fast?220:950));
            if(current!==session)return;
            spinning=false;
            window.ShadropInventory.giftDialog(page,item,gift=>select(0,gift));
            wallet.announceWin({action:"reveal_win",request},()=>current===session);
          }
        }
        });
        if(current===session){
          spinning=false;
          if(params.inventory||insufficient()){
            gifts.fill(null);
            cards.forEach(displayGift);
            sourceTitle.textContent=giftTitle;
            activeMultiplier=null;
            paintStake();
            stars.disabled=giftMode.disabled=true;
            stars.setAttribute("aria-pressed","false");
            giftMode.setAttribute("aria-pressed","false");
            picks.hidden=true;
            cards[1].disabled=range.disabled=true;
            controls.forEach(button=>button.disabled=true);
            submit.disabled=true;
          }
          syncSubmit();
        }
      }catch(error){
        if(current!==session)return;
        spinning=false;
        stopSpin();
        if(error.message==="catalog"){
          retry=null;
          gifts[1]=null;
          displayGift(cards[1],1);
          update();
          page.dispatchEvent(new Event("market:refresh"));
          return;
        }
        retry={key,request};
        update();
        submit.textContent="ПОВТОРИТЬ ЗАПРОС";
      }
    });
    function leaveUpgrade() {
      session++;
      stopSpin(true);
      page.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
      spinning = false;
      activeMultiplier = null;

      stakeInput.value = rewardInput.value = "";
      gifts.fill(null);
      cards.forEach(displayGift);
      refreshWallet();
      update();
    }
    page.addEventListener("upgrade:leave", leaveUpgrade);
    page.addEventListener("upgrade:gift", e=>{
      if(window.ShadropProfileData.state.availableItems.includes(e.detail))select(0,e.detail);
    });
    window.addEventListener("pagehide", leaveUpgrade);


    document.addEventListener("currency:changed",({detail})=>{
      const values=[stakeInput,rewardInput].map(field=>field.value ?
        amountInStars(field.valueAsNumber,detail.previousRate) : null);
      fields();
      refreshEntry(detail.oldCode!==unit.code?detail.previousRate:null);
      desk?.paint();
      if(gifts[0]){
        rewardInput.min=unit.convert((units(gifts[0].price)+1)/3);
        rewardInput.max=unit.convert(maxReward());
      }
      [stakeInput,rewardInput].forEach((field,i)=>{
        field.value=values[i]>0?String(unit.convert(values[i])):"";
      });
      for(const gift of gifts) if(["balance","stars"].includes(gift?.type)){
        gift.name=unit.name; gift.image=unit.icon();
      }
      cards.forEach(displayGift);
      paintStake();
      refreshWallet();
      lastBase=undefined;
      syncPicks(...gifts);
      if(starMode()){
        prize.src=unit.icon();
        factor.replaceChildren(inputAmount(gifts[1].price),createStar());
        range.setAttribute("aria-valuetext",unit.label(gifts[1].price));
      }
    });
    document.addEventListener("wallet:ready",paintStake);
    document.addEventListener("balance:updated",()=>{
      refreshWallet();
      refreshEntry();
      paintStake();
      if(!spinning && gifts[0] && !wheel.dataset.result)update();
      else if(!spinning)syncSubmit();
    });
    update();
    return {
      setCatalog(items) {
        catalog = items.filter(g => g.image && g.price > 0);
        if(!spinning && gifts[0] && (!gifts[1] || (gifts[1].type==="nft" && !catalog.some(g=>g.id===gifts[1].id && g.price===gifts[1].price)))){
          pickMinimum();
        }
        desk?.paint();
        lastBase = undefined;
        syncPicks(...gifts);
      },
      choose(gift) {
        if (side!==1 || spinning || !gift.image || !(gift.price > 0)) return;
        if (side === 1 && (!gifts[0] || gift.price <= gifts[0].price)) return;
        select(side, gift);
        browser.close();
      }
    };
  };
})();
