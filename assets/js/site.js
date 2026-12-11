// The site's own small script: the dark / light switch, and silent preview videos that play only while on screen.
"use strict";
(() => {
  const root = document.documentElement;
  const toggle = document.querySelector("[data-theme-toggle]");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) { /* private mode: the choice lasts for this page */ }
    });
  }

  const videos = [...document.querySelectorAll("video[data-autoplay]")];
  if (!videos.length) return;
  const lessMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const v of videos) {
    v.muted = true;
    if (lessMotion) { v.controls = true; continue; }
    // a click on a stage's own video pauses and plays it (a card's preview is inside a link)
    if (v.closest(".clip-stage")) {
      v.addEventListener("click", () => { if (v.paused) v.play().catch(() => {}); else v.pause(); });
    }
  }
  if (lessMotion || !("IntersectionObserver" in window)) return;
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) v.play().catch(() => { v.controls = true; });
      else v.pause();
    }
  }, { threshold: 0.25 });
  videos.forEach((v) => seen.observe(v));
})();
