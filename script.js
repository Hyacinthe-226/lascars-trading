document.documentElement.classList.add("js");

const menuButton = document.querySelector(".menu-toggle");
const siteNav = document.querySelector("#primary-nav");
const siteHeader = document.querySelector(".site-header");

function closeMenu() {
  if (!menuButton || !siteNav) return;
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Ouvrir le menu");
  siteNav.classList.remove("is-open");
}

if (menuButton && siteNav) {
  menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Ouvrir le menu" : "Fermer le menu");
    siteNav.classList.toggle("is-open", !isOpen);
  });

  siteNav.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) closeMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 680) closeMenu();
  });
}

function updateHeaderState() {
  siteHeader?.classList.toggle("is-scrolled", window.scrollY > 24);
}

updateHeaderState();
window.addEventListener("scroll", updateHeaderState, { passive: true });

const revealElements = document.querySelectorAll(".reveal");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if ("IntersectionObserver" in window && !reduceMotion) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12 });

  revealElements.forEach((element) => revealObserver.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add("is-visible"));
}

// Snapshot values observed on the public profiles; no live statistics API is available.
const statisticsConfig = {
  tiktokFollowers: { value: 74100 },
  tiktokLikes: { value: 168100 },
  facebookFollowers: { value: 5300 }
};
const statSection = document.querySelector(".numbers");
const statElements = document.querySelectorAll("[data-stat]");
let statisticsAnimated = false;
const activeStatAnimations = new WeakMap();

function formatCompactNumber(value) {
  return new Intl.NumberFormat("fr-FR", {
    notation: "compact",
    maximumFractionDigits: 1
  }).format(value);
}

function animateStatistic(element, target) {
  const output = element.querySelector("[data-stat-value]");
  if (!output) throw new Error(`Missing value element for statistic "${element.dataset.stat}".`);

  const activeFrame = activeStatAnimations.get(element);
  if (activeFrame) window.cancelAnimationFrame(activeFrame);

  if (reduceMotion) {
    output.textContent = formatCompactNumber(target);
    element.dataset.currentValue = String(target);
    return;
  }

  const initial = Number(element.dataset.currentValue || 0);
  const duration = 1400;
  const start = performance.now();

  function tick(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = initial + (target - initial) * eased;
    output.textContent = formatCompactNumber(value);
    element.dataset.currentValue = String(value);

    if (progress < 1) {
      activeStatAnimations.set(element, window.requestAnimationFrame(tick));
    } else {
      element.dataset.currentValue = String(target);
      activeStatAnimations.delete(element);
    }
  }

  activeStatAnimations.set(element, window.requestAnimationFrame(tick));
}

function initializeStatistics() {
  statElements.forEach((element) => {
    const statistic = statisticsConfig[element.dataset.stat];
    if (!statistic || !Number.isFinite(statistic.value) || statistic.value < 0) {
      throw new Error(`Missing or invalid statistic config for "${element.dataset.stat}".`);
    }
    const output = element.querySelector("[data-stat-value]");
    if (!output) throw new Error(`Missing value element for statistic "${element.dataset.stat}".`);
    element.dataset.currentValue = "0";
    output.textContent = formatCompactNumber(statistic.value);
  });
}

function animateStatistics() {
  if (statisticsAnimated) return;
  statisticsAnimated = true;
  statElements.forEach((element) => {
    animateStatistic(element, statisticsConfig[element.dataset.stat].value);
  });
}

function updateStatistic(key, value) {
  const statistic = statisticsConfig[key];
  if (!statistic) throw new RangeError(`Unknown statistic "${key}".`);
  if (!Number.isFinite(value) || value < 0) throw new RangeError("Statistic values must be non-negative numbers.");

  const element = [...statElements].find((item) => item.dataset.stat === key);
  if (!element) throw new Error(`Missing element for statistic "${key}".`);

  statistic.value = value;
  const output = element.querySelector("[data-stat-value]");
  if (!output) throw new Error(`Missing value element for statistic "${key}".`);

  if (statisticsAnimated) {
    animateStatistic(element, value);
  } else {
    output.textContent = formatCompactNumber(value);
  }
}

initializeStatistics();
window.updateLascarsStatistic = updateStatistic;

if (statSection && "IntersectionObserver" in window && !reduceMotion) {
  const statsObserver = new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    animateStatistics();
    observer.disconnect();
  }, { threshold: 0.25 });
  statsObserver.observe(statSection);
} else {
  animateStatistics();
}

const lightbox = document.querySelector(".lightbox");
const lightboxImage = lightbox?.querySelector("img");
const lightboxClose = lightbox?.querySelector(".lightbox-close");
const lightboxPrevious = lightbox?.querySelector(".lightbox-previous");
const lightboxNext = lightbox?.querySelector(".lightbox-next");
const lightboxCaption = lightbox?.querySelector(".lightbox-caption");
const lightboxTriggers = [...document.querySelectorAll("[data-lightbox]")];
let lastFocusedElement = null;
let activeLightboxIndex = -1;

function showLightboxImage(index) {
  if (!lightboxImage || lightboxTriggers.length === 0) return;
  activeLightboxIndex = (index + lightboxTriggers.length) % lightboxTriggers.length;
  const trigger = lightboxTriggers[activeLightboxIndex];
  lightboxImage.src = trigger.dataset.lightbox;
  lightboxImage.alt = trigger.dataset.alt || "";
  if (lightboxCaption) {
    lightboxCaption.textContent = `${trigger.dataset.caption || ""} · ${activeLightboxIndex + 1} / ${lightboxTriggers.length}`;
  }
}

lightboxTriggers.forEach((trigger, index) => {
  trigger.addEventListener("click", () => {
    if (!(lightbox instanceof HTMLDialogElement) || !lightboxImage) return;
    lastFocusedElement = trigger;
    showLightboxImage(index);
    lightbox.showModal();
    lightboxClose?.focus();
  });
});

lightboxClose?.addEventListener("click", () => lightbox?.close());
lightboxPrevious?.addEventListener("click", () => showLightboxImage(activeLightboxIndex - 1));
lightboxNext?.addEventListener("click", () => showLightboxImage(activeLightboxIndex + 1));
lightbox?.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    showLightboxImage(activeLightboxIndex - 1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    showLightboxImage(activeLightboxIndex + 1);
  }
});
lightbox?.addEventListener("click", (event) => {
  if (event.target === lightbox) lightbox.close();
});
lightbox?.addEventListener("close", () => {
  activeLightboxIndex = -1;
  if (lightboxImage) {
    lightboxImage.removeAttribute("src");
    lightboxImage.alt = "";
  }
  if (lightboxCaption) lightboxCaption.textContent = "";
  lastFocusedElement?.focus();
  lastFocusedElement = null;
});

const year = document.querySelector("#current-year");
if (year) year.textContent = String(new Date().getFullYear());
