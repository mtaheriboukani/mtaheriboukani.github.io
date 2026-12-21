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

  // one-click email copy buttons
  const copyText = (text) => {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignored */ }
    ta.remove();
    return Promise.resolve();
  };
  for (const btn of document.querySelectorAll("[data-copy-email]")) {
    let timer = 0;
    btn.addEventListener("click", () => {
      const addr = btn.getAttribute("data-copy-email");
      if (!addr) return;
      copyText(addr).then(() => {
        clearTimeout(timer);
        btn.textContent = "Copied";
        btn.setAttribute("data-copied", "");
        btn.setAttribute("aria-label", "Email address copied");
        timer = setTimeout(() => {
          btn.textContent = "Copy";
          btn.removeAttribute("data-copied");
          btn.setAttribute("aria-label", "Copy email address");
        }, 2000);
      }).catch(() => {});
    });
  }
  for (const btn of document.querySelectorAll("[data-copy-target]")) {
    let timer = 0;
    const label = btn.textContent;
    btn.addEventListener("click", () => {
      const target = document.querySelector(btn.getAttribute("data-copy-target"));
      if (!target) return;
      copyText(target.textContent.trim()).then(() => {
        clearTimeout(timer);
        btn.textContent = "Copied";
        btn.setAttribute("data-copied", "");
        timer = setTimeout(() => {
          btn.textContent = label;
          btn.removeAttribute("data-copied");
        }, 2000);
      }).catch(() => {});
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
