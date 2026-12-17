/* Keep What Matters: hand-mixed samples of what the proposed model should do.
   Every clip is a silent video plus its own sound and the sounds added to it, as separate audio files. Web Audio plays
   them in step with the video; the four versions only change how loud each one is. Nothing here is decided by a model. */
(function () {
  "use strict";
  const root = document.getElementById("kwm");
  if (!root || !window.KWM_CLIPS) return;
  const CLIPS = window.KWM_CLIPS;

  const VERSIONS = [
    { id: "original", name: "Original", sub: "as recorded", text: "Every sound as it was mixed: the clip's own sound plus the sounds added to it." },
    { id: "dialogue", name: "Dialogue boost", sub: "voices first", text: "What speech-enhancement tools do: voices stay, everything else is turned down by the same amount (10 dB), whether it matters or not." },
    { id: "category", name: "Category filter", sub: "mutes by type", text: "What category tools do: every sound of a listed type (typing, phones, sirens, machines, hums, background voices, music) is nearly muted wherever it occurs." },
    { id: "kwm", name: "Keep What Matters", sub: "keeps the sounds that carry meaning", text: "The aim of the project: sounds that carry the scene's meaning stay, the rest are turned down (24 dB). Here a person made the choices by hand." },
  ];
  const FILTERED = { typing: 1, phone: 1, siren: 1, machine: 1, hum: 1, voices: 1, music: 1 };
  const KIND_NAME = { typing: "typing", phone: "phones", siren: "sirens", machine: "machines", hum: "hums", voices: "background voices", music: "music" };

  // ---- small helpers ----
  const $ = (sel) => root.querySelector(sel);
  const db = (d) => Math.pow(10, d / 20);
  const fmt = (t) => `0:${String(Math.max(0, Math.floor(t))).padStart(2, "0")}`;
  function el(tag, attrs, kids) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "html") n.innerHTML = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    for (const c of kids || []) n.append(c);
    return n;
  }
  const EYE = '<svg viewBox="0 0 20 14" width="18" height="13" aria-hidden="true"><path d="M1 7s3.3-5.5 9-5.5S19 7 19 7s-3.3 5.5-9 5.5S1 7 1 7z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="7" r="2.6" fill="currentColor"/></svg>';

  // ---- state ----
  let clip = null, version = "original";
  let custom = null;              // {sound id: dB} once "Mix it yourself" is touched
  let ctx = null, master = null, volume = 0.7;
  let stems = [];                 // {id, sound, buffer, gain, src, level}
  let running = false, startCtx = 0, startOffset = 0;
  let video = null;               // the clip's video: its clock
  let loadToken = 0, raf = 0, dragging = false;

  const ui = {
    screen: $(".kwm-screen"), media: $(".kwm-media"), labels: $(".kwm-labels"), cap: $(".kwm-cap"), veil: $(".kwm-veil"),
    veilText: $(".kwm-veil span"), veilNote: $(".kwm-veil small"),
    play: $('[data-act="toggle"]'), restart: $('[data-act="restart"]'), seek: $(".kwm-seek"), time: $(".kwm-time-now"),
    vol: $(".kwm-vol input"), prev: $('[data-act="prev"]'), next: $('[data-act="next"]'),
    where: $(".kwm-where"), warn: $(".kwm-warn"),
    versions: $(".kwm-versions"), vdesc: $(".kwm-vdesc"), lanes: $(".kwm-lanes"), why: $(".kwm-why"),
    mix: $(".kwm-mix-body"), picker: $(".kwm-picker"),
  };

  // ---- sound ----
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume * volume;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function gainFor(s) {
    if (custom && s.id in custom) return custom[s.id];
    if (s.fixed) return 0;
    switch (version) {
      case "dialogue": return s.kind === "voice" ? 0 : -10;
      case "category": return FILTERED[s.kind] ? -30 : 0;
      case "kwm": return s.role === "keep" ? 0 : -24;
      default: return 0;
    }
  }
  // the clip's own sound: its level, minus what a version takes from the parts of it that it turns down (the viola)
  function ownLevel(t) {
    let g = custom && "own" in custom ? custom.own : 0;
    for (const s of clip.inner) if (!s.fixed && s.spans.some(([a, b]) => t >= a && t < b)) g += gainFor(s);
    return g;
  }
  const now = () => (video ? Math.min(clip.len, video.currentTime) : 0);

  function applyGains() {
    if (!ctx) return;
    const t = now();
    for (const st of stems) {
      const g = st.id === "own" ? ownLevel(t) : gainFor(st.sound) + st.sound.gainDb;
      st.level = g;
      st.gain.gain.setTargetAtTime(db(g), ctx.currentTime, 0.06);
    }
  }

  function startSources(t) {
    stopSources();
    const when = ctx.currentTime + 0.03;
    for (const st of stems) {
      if (!st.buffer || t >= st.buffer.duration) continue;
      const src = ctx.createBufferSource();
      src.buffer = st.buffer; src.connect(st.gain); src.start(when, Math.max(0, t));
      st.src = src;
    }
    running = true; startCtx = when; startOffset = t;
  }
  function stopSources() {
    for (const st of stems) { if (st.src) { try { st.src.stop(); } catch (e) { /* already stopped */ } st.src.disconnect(); st.src = null; } }
    running = false;
  }
  const audioTime = () => startOffset + (ctx.currentTime - startCtx);

  // ---- choosing a clip ----
  async function choose(id, autoplay) {
    const c = CLIPS.find((x) => x.id === id) || CLIPS[0];
    const token = ++loadToken;
    pause();
    if (video) { video.pause(); video.removeAttribute("src"); video.load(); }
    stopSources(); stems = []; clip = c; custom = null;
    const i = CLIPS.indexOf(c);
    for (const b of ui.picker.querySelectorAll(".kwm-pick")) b.setAttribute("aria-pressed", String(b.dataset.id === c.id));
    ui.where.innerHTML = `<span class="kwm-now">Now playing</span> <b>${i + 1}. ${c.title}</b> · ${c.where}`;
    ui.prev.disabled = i === 0; ui.next.disabled = i === CLIPS.length - 1;
    const harsh = c.sounds.filter((s) => s.harsh).map((s) => s.label.toLowerCase());
    ui.warn.hidden = !harsh.length;
    ui.warn.textContent = harsh.length ? `Heads-up: this clip has a loud sound (${harsh.join(", ")}).` : "";
    ui.labels.replaceChildren();
    ui.labels.classList.toggle("grid", !!c.grid);
    if (c.grid) for (const [n, x, y] of [["A", 1, 1], ["B", 51, 1], ["C", 1, 51], ["D", 51, 51]])
      ui.labels.append(el("span", { style: `left:calc(${x}% + 6px);top:calc(${y}% + 6px)`, text: n }));
    ui.seek.max = c.len; ui.seek.value = 0;
    buildLanes(); buildMix(); showVersion();
    draw(0);
    veil("Loading the clip…", "", true);

    video = el("video", { muted: "", playsinline: "", preload: "auto", poster: c.poster, "aria-label": `${c.title}: ${c.where}` });
    video.muted = true; video.src = c.video;
    ui.media.replaceChildren(video);
    const ready = new Promise((res) => { if (video.readyState >= 2) res(); else video.addEventListener("loadeddata", res, { once: true }); });
    try {
      const ac = audio();            // inside the tap that chose the clip: the browser lets the sound start
      const list = c.sounds.map((s) => ({ id: s.id, url: s.src, sound: s }));
      list.unshift({ id: "own", url: c.orig, sound: null });
      const bufs = await Promise.all(list.map((x) => fetch(x.url).then((r) => r.arrayBuffer()).then((a) => new Promise((ok, no) => ac.decodeAudioData(a, ok, no)))));
      await ready;
      if (token !== loadToken) return;
      stems = list.map((x, k) => { const g = ac.createGain(); g.connect(master); return { id: x.id, sound: x.sound, buffer: bufs[k], gain: g, src: null, level: 0 }; });
      applyGains();
      for (const b of [ui.play, ui.restart]) b.disabled = false;
      ui.seek.disabled = false;
      if (autoplay) play();
      else veil("Play", "Switch between the versions while it plays: only the sound changes.", false);
    } catch (e) {
      if (token === loadToken) veil("This clip's sound could not be loaded in this browser.", String(e && e.message || e), true);
    }
  }

  function veil(text, note, busy) {
    ui.veil.hidden = false; ui.veil.classList.toggle("busy", !!busy);
    ui.veilText.textContent = text; ui.veilNote.textContent = note || "";
    if (busy) { ui.play.disabled = true; ui.restart.disabled = true; ui.seek.disabled = true; }
  }

  // ---- playing ----
  function play() {
    if (!clip || !stems.length || !video) return;
    audio();
    if (video.currentTime >= clip.len - 0.05) video.currentTime = 0;
    const p = video.play();
    if (p && p.catch) p.catch(() => {});
    ui.veil.hidden = true; ui.veil.classList.remove("busy");
    root.classList.add("playing");
    ui.play.setAttribute("aria-label", "Pause");
    loop();
  }
  function pause(showVeil) {
    if (video) video.pause();
    stopSources();
    root.classList.remove("playing");
    ui.play.setAttribute("aria-label", "Play");
    if (showVeil && stems.length) veil("Play", "", false);
  }
  const playing = () => root.classList.contains("playing");
  function toggle() { playing() ? pause(true) : play(); }
  function seekTo(t) {
    if (!clip || !video) return;
    t = Math.max(0, Math.min(clip.len - 0.1, t));
    stopSources(); video.currentTime = t; draw(t);
  }

  function loop() {
    cancelAnimationFrame(raf);
    const step = () => { tick(); if (playing()) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }

  function tick() {
    if (!clip || !video) return;
    const t = now();
    const moving = !video.paused && !video.ended;
    if (moving && t >= clip.len - 0.05) {           // the end: stop, ready to play again
      pause(); video.currentTime = 0; draw(0);
      veil("Play again", ui.next.disabled ? "" : "Or go on to the next clip.", false);
      return;
    }
    if (ctx && moving) {
      if (!running) startSources(t);
      else if (Math.abs(audioTime() - t) > 0.12) startSources(t);   // keep the sounds on the video's clock
    } else if (running && !moving && playing() && t > 0.2) {
      stopSources();                                   // the video is buffering: wait for it
    }
    const own = ctx && stems.find((x) => x.id === "own");
    if (own) { const g = ownLevel(t); if (own.level !== g) { own.level = g; own.gain.gain.setTargetAtTime(db(g), ctx.currentTime, 0.06); } }
    draw(t);
  }

  // ---- drawing ----
  const at = (x) => `calc(var(--name) + 10px + (100% - var(--name) - 10px) * ${Math.max(0, Math.min(1, x)).toFixed(4)})`;
  function stateOf(s) { return gainFor(s) >= -6 ? "keep" : "down"; }

  function draw(t) {
    ui.time.textContent = `${fmt(t)} / ${fmt(clip.len)}`;
    if (!dragging) ui.seek.value = t;
    ui.seek.style.setProperty("--p", `${(100 * t / clip.len).toFixed(2)}%`);
    const ph = ui.lanes.querySelector(".kwm-playhead");
    if (ph) ph.style.left = at(t / clip.len);
    // on the video: the sounds playing now and what this version does to them, then who says what
    const lines = [];
    for (const s of [...clip.inner, ...clip.sounds]) {
      if (!s.spans.some(([a, b]) => t >= a && t < b)) continue;
      const k = stateOf(s);
      lines.push(`<span class="tag ${k}">[${s.label}${k === "keep" ? "" : " · turned down"}]</span>`);
    }
    const caps = clip.caps.filter((c) => t >= c.t0 && t < Math.max(c.t1, c.t0 + 1.2)).slice(-2);
    for (const c of caps) lines.push(`<span>${c.who ? `<b>${c.who}:</b>` : ""}${escapeHtml(c.text)}</span>`);
    const html = lines.join("");
    if (ui.cap.dataset.html !== html) { ui.cap.innerHTML = html; ui.cap.dataset.html = html; }
  }
  function escapeHtml(s) { return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  function buildLanes() {
    const L = clip.len;
    const rows = [{ label: "Speech", spans: clip.caps.map((c) => [c.t0, c.t1]), speech: true }]
      .concat(clip.inner.map((s) => ({ label: s.label, sound: s })), clip.sounds.map((s) => ({ label: s.label, sound: s })));
    ui.lanes.replaceChildren();
    for (const r of rows) {
      const track = el("div", { class: "kwm-lane-track" });
      for (const [a, b] of (r.sound ? r.sound.spans : r.spans)) {
        const sp = el("i", { class: "kwm-span" + (r.speech ? " speech" : "") });
        sp.style.left = `${(100 * a / L).toFixed(2)}%`; sp.style.width = `${Math.max(0.6, 100 * (b - a) / L).toFixed(2)}%`;
        if (r.sound) sp.dataset.sound = r.sound.id;
        track.append(sp);
      }
      ui.lanes.append(el("div", { class: "kwm-lane" }, [el("span", { class: "kwm-lane-name", text: r.label }), track]));
    }
    for (const r of clip.react) {
      const m = el("span", { class: "kwm-react", title: r.text, html: EYE });
      m.style.left = at(r.t / L);
      ui.lanes.append(m);
    }
    const ph = el("i", { class: "kwm-playhead" }); ph.style.left = at(0); ui.lanes.append(ph);
  }
  function paintLanes() {
    for (const sp of ui.lanes.querySelectorAll(".kwm-span[data-sound]")) {
      const s = [...clip.sounds, ...clip.inner].find((x) => x.id === sp.dataset.sound);
      sp.classList.toggle("down", stateOf(s) === "down");
    }
  }

  function reasonFor(s) {
    const g = gainFor(s);
    if (custom && s.id in custom) return `Your own level: ${g > 0 ? "+" : ""}${g} dB.`;
    switch (version) {
      case "original": return "Left as it was mixed.";
      case "dialogue": return s.kind === "voice" ? "Voices stay." : "It isn't speech, so it is turned down with everything else.";
      case "category": return FILTERED[s.kind] ? `"${KIND_NAME[s.kind]}" is on the list, so it is nearly muted here, even when it matters.` : "Not on the list, so it stays.";
      default: return s.why;
    }
  }
  function buildWhy() {
    ui.why.replaceChildren();
    for (const s of [...clip.inner, ...clip.sounds]) {
      const k = stateOf(s);
      ui.why.append(el("li", {}, [
        el("b", {}, [document.createTextNode(s.label + " · "), el("span", { class: "st" + (k === "keep" ? "" : " down"), text: k === "keep" ? "kept" : "turned down" })]),
        document.createTextNode(reasonFor(s)),
      ]));
    }
  }

  function buildMix() {
    ui.mix.replaceChildren();
    const rows = [{ id: "own", label: "The clip's own sound", min: -20, max: 0 }]
      .concat(clip.sounds.map((s) => ({ id: s.id, label: s.label, min: -40, max: 6 })));
    for (const r of rows) {
      const cur = r.id === "own" ? 0 : gainFor(clip.sounds.find((s) => s.id === r.id));
      const input = el("input", { type: "range", min: r.min, max: r.max, step: 1, value: cur, "aria-label": r.label, "data-id": r.id });
      const out = el("output", { text: `${cur} dB` });
      input.addEventListener("input", () => {
        if (!custom) { custom = {}; for (const s of clip.sounds) custom[s.id] = gainFor(s); custom.own = 0; }
        custom[r.id] = Number(input.value); out.textContent = `${input.value} dB`;
        showVersion(true);
      });
      ui.mix.append(el("label", { class: "kwm-slider" }, [el("span", { text: r.label }), input, out]));
    }
    const reset = el("button", { type: "button", class: "kwm-reset", text: "Back to the version" });
    reset.addEventListener("click", () => { custom = null; buildMix(); showVersion(); });
    ui.mix.append(reset);
  }

  function showVersion(fromSliders) {
    for (const b of ui.versions.querySelectorAll(".kwm-v")) {
      const on = !custom && b.dataset.v === version;
      b.setAttribute("aria-checked", String(on)); b.tabIndex = (custom ? b.dataset.v === version : on) ? 0 : -1;
    }
    const v = VERSIONS.find((x) => x.id === version);
    ui.vdesc.textContent = custom ? "Your own mix: each sound at the level you set." : v.text;
    applyGains(); paintLanes(); buildWhy();
    if (!fromSliders) for (const inp of ui.mix.querySelectorAll("input")) {
      const s = clip.sounds.find((x) => x.id === inp.getAttribute("data-id"));
      if (s) { inp.value = gainFor(s); inp.nextElementSibling.textContent = `${gainFor(s)} dB`; }
    }
    if (clip) draw(now());
  }
  function setVersion(id) { version = id; custom = null; buildMix(); showVersion(); }

  // ---- the controls, built once ----
  VERSIONS.forEach((v, k) => {
    const b = el("button", { type: "button", role: "radio", class: "kwm-v" + (v.id === "kwm" ? " ours" : ""), "data-v": v.id }, [
      el("span", { class: "kwm-key", text: String(k + 1), "aria-hidden": "true" }),
      el("span", { class: "kwm-vname" }, [document.createTextNode(v.name), el("small", { text: v.sub })]),
    ]);
    b.addEventListener("click", () => setVersion(v.id));
    ui.versions.append(b);
  });
  ui.versions.addEventListener("keydown", (e) => {
    const i = VERSIONS.findIndex((v) => v.id === version);
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault(); setVersion(VERSIONS[(i + d + VERSIONS.length) % VERSIONS.length].id);
    ui.versions.querySelector(`[data-v="${version}"]`).focus();
  });

  const GROUPS = [["data", "From research data and an open film"], ["lecture", "From public lectures"]];
  for (const [g, title] of GROUPS) {
    ui.picker.append(el("p", { class: "kwm-group", text: title }));
    const row = el("div", { class: "kwm-row" });
    for (const c of CLIPS.filter((x) => x.group === g)) {
      const b = el("button", { type: "button", class: "kwm-pick", "data-id": c.id, "aria-pressed": "false" }, [
        el("img", { src: c.poster, alt: "", loading: "lazy" }),
        el("span", {}, [document.createTextNode(`${CLIPS.indexOf(c) + 1}. ${c.title}`), el("small", { text: c.where })]),
      ]);
      b.addEventListener("click", () => { pick(c.id); });
      row.append(b);
    }
    ui.picker.append(row);
  }
  // a clip chosen by the visitor plays at once, and on a small screen the video comes back into view
  function pick(id) {
    choose(id, true);
    const r = ui.screen.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) ui.screen.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  }

  ui.play.addEventListener("click", toggle);
  ui.restart.addEventListener("click", () => seekTo(0));
  ui.veil.addEventListener("click", () => { if (!ui.veil.classList.contains("busy")) { play(); ui.screen.focus({ preventScroll: true }); } });
  ui.media.addEventListener("click", () => { if (playing()) pause(true); });
  ui.prev.addEventListener("click", () => { const i = CLIPS.indexOf(clip); if (i > 0) choose(CLIPS[i - 1].id, true); });
  ui.next.addEventListener("click", () => { const i = CLIPS.indexOf(clip); if (i < CLIPS.length - 1) choose(CLIPS[i + 1].id, true); });

  ui.seek.addEventListener("pointerdown", () => { dragging = true; });
  ui.seek.addEventListener("input", () => { dragging = true; seekTo(Number(ui.seek.value)); });
  ui.seek.addEventListener("change", () => { dragging = false; });
  window.addEventListener("pointerup", () => { dragging = false; });

  ui.vol.value = Math.round(volume * 100);
  ui.vol.addEventListener("input", () => {
    volume = Number(ui.vol.value) / 100;
    if (master) master.gain.setTargetAtTime(volume * volume, ctx.currentTime, 0.03);
    root.classList.toggle("muted", volume === 0);
  });

  // seeking on the lanes
  function laneSeek(e) {
    const r = ui.lanes.querySelector(".kwm-lane-track").getBoundingClientRect();
    seekTo((e.clientX - r.left) / r.width * clip.len);
  }
  ui.lanes.addEventListener("pointerdown", (e) => { if (!clip || !video) return; laneSeek(e); ui.lanes.setPointerCapture(e.pointerId); });
  ui.lanes.addEventListener("pointermove", (e) => { if (ui.lanes.hasPointerCapture(e.pointerId)) laneSeek(e); });
  ui.lanes.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d || !clip || !video) return;
    e.preventDefault(); seekTo(now() + d);
  });

  // keys: 1 to 4 switch versions, Space plays or pauses (when no button or slider has the focus)
  root.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName;
    if (/^[1-4]$/.test(e.key) && tag !== "INPUT") { setVersion(VERSIONS[Number(e.key) - 1].id); return; }
    if (e.key === " " && !/^(BUTTON|INPUT|SUMMARY|A)$/.test(tag)) { e.preventDefault(); if (!ui.play.disabled) toggle(); }
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden && playing()) pause(true); });
  setInterval(() => { if (playing()) tick(); }, 250);   // a fallback when frames are throttled

  choose(CLIPS[2].id, false);   // opens on clip 3 (building work and birds), waiting for Play
})();
