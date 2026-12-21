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

  // one-click copy buttons (email and BibTeX)
  const copyText = (text) => {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error("copy failed"));
  };
  const wireCopy = (btn, getText, copiedAria, resetAria) => {
    let timer = 0;
    const label = btn.textContent;
    btn.addEventListener("click", () => {
      const text = getText();
      if (!text) return;
      const show = (msg, ok) => {
        clearTimeout(timer);
        btn.textContent = msg;
        if (ok) btn.setAttribute("data-copied", "");
        else btn.removeAttribute("data-copied");
        if (copiedAria) btn.setAttribute("aria-label", ok ? copiedAria : "Could not copy");
        timer = setTimeout(() => {
          btn.textContent = label;
          btn.removeAttribute("data-copied");
          if (resetAria) btn.setAttribute("aria-label", resetAria);
        }, 2000);
      };
      copyText(text).then(() => show("Copied", true)).catch(() => show("Copy failed", false));
    });
  };
  for (const btn of document.querySelectorAll("[data-copy-email]")) {
    wireCopy(btn, () => btn.getAttribute("data-copy-email"), "Email address copied", "Copy email address");
  }
  for (const btn of document.querySelectorAll("[data-copy-target]")) {
    wireCopy(btn, () => {
      const target = document.querySelector(btn.getAttribute("data-copy-target"));
      return target ? target.textContent.trim() : "";
    });
  }

  const videos = [...document.querySelectorAll("video[data-autoplay]")];
  if (!videos.length) return;
  const lessMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const syncToggle = (v, btn) => {
    if (!btn) return;
    const paused = v.paused;
    btn.textContent = paused ? "Play" : "Pause";
    btn.setAttribute("aria-pressed", String(paused));
    const base = btn.dataset.baseLabel || (btn.dataset.baseLabel = (btn.getAttribute("aria-label") || "preview video").replace(/^(Pause|Play)\s+/i, ""));
    btn.setAttribute("aria-label", `${paused ? "Play" : "Pause"} ${base}`);
  };
  const toggleVideo = (v, btn) => {
    if (v.paused) {
      delete v.dataset.userPaused;
      v.play().then(() => syncToggle(v, btn)).catch(() => { v.controls = true; syncToggle(v, btn); });
    } else {
      v.dataset.userPaused = "1";
      v.pause();
      syncToggle(v, btn);
    }
  };
  for (const v of videos) {
    v.muted = true;
    const box = v.closest(".clip-stage, .card-wrap");
    const btn = box && box.querySelector("[data-video-toggle]");
    if (lessMotion) {
      v.controls = true;
      if (btn) btn.hidden = true;
      continue;
    }
    if (btn) {
      btn.addEventListener("click", () => toggleVideo(v, btn));
      v.addEventListener("play", () => syncToggle(v, btn));
      v.addEventListener("pause", () => syncToggle(v, btn));
      syncToggle(v, btn);
    }
    // a click on a stage's own video pauses and plays it (a card's preview is inside a link)
    if (v.closest(".clip-stage")) {
      v.addEventListener("click", () => toggleVideo(v, btn));
    }
  }
  if (lessMotion || !("IntersectionObserver" in window)) return;
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.dataset.userPaused) v.play().catch(() => { v.controls = true; });
      } else {
        v.pause();
      }
    }
  }, { threshold: 0.25 });
  videos.forEach((v) => seen.observe(v));
})();
