console.log("Сайт «Наше место» загружен!");

const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) {
            entry.target.classList.add("active");
        }
    });
}, {
    threshold: 0.15
});

document.querySelectorAll(".reveal").forEach((element) => {
    observer.observe(element);
});
// Навигация
const header = document.querySelector(".header");
const burger = document.getElementById("burger");
const navigation = document.getElementById("navigation");
const compactNav = matchMedia("(max-width: 800px)");
const links = [...navigation.querySelectorAll('a[href^="#"]')];
const sections = links.map(link => document.querySelector(link.hash));
const pageBehind = document.querySelectorAll("body > section, body > footer, .logo");

function toggleNav(open, restoreFocus = true) {
    header.classList.toggle("expanded", open);
    navigation.inert = compactNav.matches && !open;
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    pageBehind.forEach(element => { element.inert = open; });
    if (open) links[0].focus({ preventScroll: true });
    else if (restoreFocus) burger.focus({ preventScroll: true });
}

toggleNav(false, false);
compactNav.addEventListener("change", () => toggleNav(false, false));
burger.addEventListener("click", () => toggleNav(burger.ariaExpanded !== "true"));
header.querySelector(".nav-shade").addEventListener("click", () => toggleNav(false));
navigation.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link || !compactNav.matches) return;
    toggleNav(false, !link.hash);
    if (link.hash) {
        const target = document.querySelector(link.hash);
        if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
        target.focus({ preventScroll: true });
    }
});
header.addEventListener("keydown", event => {
    if (!header.classList.contains("expanded")) return;
    if (event.key === "Escape") toggleNav(false);
    if (event.key !== "Tab") return;
    const last = navigation.querySelector(".nav-extra a");
    if (event.shiftKey && document.activeElement === burger) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        burger.focus();
    }
});

let activeLink;
function trackSection() {
    const marker = Math.max(header.offsetHeight + 8, innerHeight * .33);
    const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const index = atBottom ? links.length - 1 :
        sections.reduce((last, section, i) => section.getBoundingClientRect().top <= marker ? i : last, 0);
    header.classList.toggle("scrolled", scrollY > 8);
    if (activeLink === links[index]) return;
    activeLink?.removeAttribute("aria-current");
    activeLink = links[index];
    activeLink.setAttribute("aria-current", "location");
}
window.addEventListener("scroll", trackSection, { passive: true });
window.addEventListener("resize", trackSection);
trackSection();

// Слайдер напитков
const menu = document.querySelector("#menu");
const stage = menu.querySelector(".stage");
const drinks = [...stage.querySelectorAll(".drink")];
const steam = document.querySelector(".hero-image .steam");
stage.querySelectorAll(".product.hot").forEach(product => {
    product.append(steam.cloneNode(true));
});
const [previous, next] = stage.querySelectorAll("button");
const counter = menu.querySelector("output");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let current = 0;
let moving = false;

function updateSlideDetails() {
    stage.style.setProperty("--glow", drinks[current].dataset.glow);
    const number = value => String(value).padStart(2, "0");
    counter.textContent = number(current + 1) + " / " + number(drinks.length);
    counter.setAttribute("aria-label", drinks[current].querySelector("h3").textContent + ", " + counter.textContent);
}

async function switchDrink(direction) {
    if (moving) return;
    moving = true;
    const oldDrink = drinks[current];
    current = (current + direction + drinks.length) % drinks.length;
    const newDrink = drinks[current];
    try {
        const image = newDrink.querySelector("img");
        if (!image.complete) await image.decode().catch(() => {});
        newDrink.hidden = false;
        if (oldDrink.contains(document.activeElement)) {
            const selector = document.activeElement.matches(".drink-title") ? ".drink-title" : ".drink-photo";
            newDrink.querySelector(selector).focus({ preventScroll: true });
        }
        oldDrink.inert = true;
        oldDrink.setAttribute("aria-hidden", "true");
        updateSlideDetails();
        if (reducedMotion.matches || !stage.animate) return;

        const center = { transform: "translateX(0) rotate(0deg)", opacity: 1 };
        const side = sign => ({
            transform: "translateX(" + sign * 65 + "vw) rotate(" + sign * 10 + "deg)",
            opacity: 0
        });
        const options = { duration: 600, easing: "cubic-bezier(.55,0,.2,1)", fill: "both" };
        const animations = [
            oldDrink.querySelector(".visual").animate([center, side(-direction)], options),
            newDrink.querySelector(".visual").animate([side(direction), center], options),
            oldDrink.animate([{opacity: 1}, {opacity: 0}], {duration: 300, fill: "both"}),
            newDrink.animate([{opacity: 0}, {opacity: 1}], {duration: 420, delay: 180, fill: "both"})
        ];
        await Promise.allSettled(animations.map(animation => animation.finished));
        animations.forEach(animation => animation.cancel());
    } finally {
        oldDrink.hidden = true;
        oldDrink.inert = false;
        oldDrink.removeAttribute("aria-hidden");
        moving = false;
    }
}

updateSlideDetails();
previous.addEventListener("click", () => switchDrink(-1));
next.addEventListener("click", () => switchDrink(1));
menu.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    switchDrink(event.key === "ArrowRight" ? 1 : -1);
});

let start = null;
let draggedDrink = false;
stage.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.target.closest(".stage > button")) return;
    draggedDrink = false;
    start = event;
    (event.target.closest("button") || stage).setPointerCapture(event.pointerId);
});
stage.addEventListener("pointercancel", () => { start = null; draggedDrink = true; });
stage.addEventListener("pointerup", event => {
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    draggedDrink = Math.hypot(dx, dy) > 10;
    start = null;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4)) {
        switchDrink(dx < 0 ? 1 : -1);
    }
});

// Каталог независим от текущей позиции слайдера.
const catalog = document.querySelector("#catalog");
const categories = catalog.querySelector(".categories");
const content = catalog.querySelector(".catalog-content");
const closeCatalog = catalog.querySelector(".catalog-close");
const money = new Intl.NumberFormat("ru-BY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function showCategory(name) {
    for (const button of categories.children) {
        button.setAttribute("aria-pressed", String(button.textContent === name));
    }
    content.replaceChildren();
    const items = menuData[name];
    if (!items.length) {
        const title = document.createElement("h3");
        title.textContent = "Меню пока недоступно";
        const note = document.createElement("p");
        note.textContent = "Скоро здесь появятся все варианты напитков, фотографии и актуальные цены";
        content.append(title, note);
    }
    for (const item of items) {
        const row = document.createElement("article");
        if (item.image) {
            const photo = new Image();
            photo.alt = "";
            photo.loading = "lazy";
            photo.src = item.image;
            row.append(photo);
        }
        const title = document.createElement("h3");
        title.textContent = item.name;
        const description = document.createElement("p");
        description.textContent = item.description;
        row.append(title, description);
        for (const variant of item.variants) {
            const price = document.createElement("p");
            price.textContent = variant.volumeMl + " мл · " + money.format(variant.priceBYN) + " BYN";
            row.append(price);
        }
        content.append(row);
    }
}

drinks.forEach((drink, index) => {
    const title = drink.querySelector(".drink-title");
    const name = title.textContent;
    const category = document.createElement("button");
    category.type = "button";
    category.textContent = name;
    category.addEventListener("click", () => showCategory(name));
    categories.append(category);

    const photo = drink.querySelector("img");
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "drink-photo";
    trigger.setAttribute("aria-label", "Посмотреть ассортимент: " + name);
    trigger.setAttribute("aria-haspopup", "dialog");
    photo.replaceWith(trigger);
    trigger.append(photo);
    for (const button of [trigger, title]) {
        button.addEventListener("click", event => {
            if (moving || current !== index || (event.detail && draggedDrink)) return;
            showCategory(name);
            catalog.showModal();
            category.focus({ preventScroll: true });
        });
    }
});

closeCatalog.addEventListener("click", () => catalog.close());
catalog.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const last = categories.lastElementChild;
    if (event.shiftKey && document.activeElement === closeCatalog) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        closeCatalog.focus();
    }
});

// Команда. Нажатие закрепляет выбранный портрет.
const gallery = document.querySelector(".portraits");
const portraits = [...gallery.querySelectorAll(".portrait")];
let pinned = null;

function highlightPortrait(active) {
    portraits.forEach(item => {
        item.classList.toggle("is-active", item === active);
        item.setAttribute("aria-pressed", String(item === pinned));
    });
}

const arrivals = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.replace("waiting", "arrived");
        arrivals.unobserve(entry.target);
    });
}, { threshold: .08 });

const mobileTeam = matchMedia("(max-width: 900px)");
portraits.forEach((item, index) => {
    item.classList.add("waiting");
    arrivals.observe(item);
    item.addEventListener("pointerenter", event => {
        if (!mobileTeam.matches && event.pointerType === "mouse") highlightPortrait(item);
    });
    item.addEventListener("pointerleave", event => {
        if (!mobileTeam.matches && event.pointerType === "mouse") highlightPortrait(pinned);
    });
    item.addEventListener("focus", () => {
        item.classList.remove("waiting");
        if (!mobileTeam.matches) highlightPortrait(item);
    });
    item.addEventListener("blur", () => {
        if (!mobileTeam.matches) highlightPortrait(pinned);
    });
    item.addEventListener("click", event => {
        if (mobileTeam.matches) {
            if (!swiped || !event.detail) selectPortrait(index);
            return;
        }
        pinned = pinned === item ? null : item;
        highlightPortrait(pinned || (item.matches(":focus-visible") ? item : null));
    });
});
gallery.classList.add("enhanced");

// Мобильная галерея использует те же три портрета без копий.
const portraitNav = document.createElement("div");
portraitNav.className = "portrait-nav";
portraitNav.setAttribute("role", "group");
portraitNav.setAttribute("aria-label", "Выбор сотрудника");
const portraitDots = portraits.map((item, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", "Показать портрет: " + item.querySelector(".portrait-name").textContent);
    dot.addEventListener("click", () => selectPortrait(index));
    portraitNav.append(dot);
    return dot;
});
let portraitIndex = 0;
let gesture = null;
let swiped = false;
const portraitPosition = (i, center) => (i - center + 4) % 3 - 1;

function selectPortrait(index, animate = true) {
    const previousIndex = portraitIndex;
    portraitIndex = (index + portraits.length) % portraits.length;
    portraits.forEach((item, i) => {
        const before = portraitPosition(i, previousIndex);
        const after = portraitPosition(i, portraitIndex);
        item.getAnimations().forEach(animation => animation.cancel());
        item.style.setProperty("--offset", after * 101 + "%");
        item.classList.toggle("is-active", after === 0);
        item.setAttribute("aria-pressed", String(after === 0));
        item.tabIndex = after ? -1 : 0;
        if (after) portraitDots[i].removeAttribute("aria-current");
        else portraitDots[i].setAttribute("aria-current", "true");

        if (!animate || reducedMotion.matches || before === after || !item.animate) return;
        // Крайний портрет появляется с другого края, не пересекая центр.
        const wraps = Math.abs(before - after) === 2;
        const from = wraps ? after * 1.4 : before;
        item.animate([
            { transform: "translateX(" + from * 101 + "%) scale(" + (before ? .93 : 1) + ")",
              opacity: wraps ? 0 : before ? .58 : 1 },
            { transform: "translateX(" + after * 101 + "%) scale(" + (after ? .93 : 1) + ")",
              opacity: after ? .58 : 1 }
        ], { duration: 480, easing: "cubic-bezier(.22,.68,.24,1)" });
    });
}

function syncPortraitLayout() {
    gesture = null;
    swiped = false;
    if (mobileTeam.matches) {
        gallery.after(portraitNav);
        selectPortrait(portraitIndex, false);
    } else {
        portraitNav.remove();
        portraits.forEach(item => {
            item.style.removeProperty("--offset");
            item.removeAttribute("tabindex");
            item.getAnimations().filter(a => !a.animationName && !a.transitionProperty)
                .forEach(a => a.cancel());
        });
        highlightPortrait(pinned);
    }
}
mobileTeam.addEventListener("change", syncPortraitLayout);
syncPortraitLayout();

gallery.addEventListener("pointerdown", event => {
    if (!mobileTeam.matches || !event.isPrimary) return;
    swiped = false;
    gesture = event;
    event.target.setPointerCapture(event.pointerId);
});
gallery.addEventListener("pointercancel", () => { gesture = null; });
gallery.addEventListener("pointerup", event => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const dx = event.clientX - gesture.clientX;
    const dy = event.clientY - gesture.clientY;
    gesture = null;
    swiped = Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.3);
    if (swiped) selectPortrait(portraitIndex + (dx < 0 ? 1 : -1));
});
gallery.addEventListener("keydown", event => {
    if (!mobileTeam.matches || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    selectPortrait(portraitIndex + (event.key === "ArrowRight" ? 1 : -1));
    portraits[portraitIndex].focus({ preventScroll: true });
});
