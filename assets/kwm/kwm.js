/* Keep What Matters: hand-mixed samples of what the proposed model should do.
   Every clip is a silent video plus its own sound and the sounds added to it, as separate audio files. Web Audio plays
   them in step with the video; the four versions only change how loud each one is. Nothing here is decided by a model.
   The timeline draws each file's real waveform (peaks.js, measured from the audio) at the level the version gives it. */
(function () {
  "use strict";
  const root = document.getElementById("kwm");
  if (!root || !window.KWM_CLIPS) return;
  const CLIPS = window.KWM_CLIPS, PEAKS = window.KWM_PEAKS || {};

  const VERSIONS = [
    { id: "original", name: "Full mix", text: "The complete recording with all added sounds at their original mixed levels." },
    { id: "dialogue", name: "Dialogue boost", text: "Prioritises speech by reducing competing sounds." },
    { id: "category", name: "Category filter", text: "Reduces predefined sound categories regardless of their role in the scene." },
    { id: "kwm", name: "Keep What Matters", text: "Preserves sounds that carry meaning in the scene while reducing potential distractions." },
  ];
  const FILTERED = { typing: 1, phone: 1, siren: 1, machine: 1, hum: 1, voices: 1, music: 1 };
  const LITTLE_SPEECH = "This clip has little speech, so dialogue enhancement has limited relevance here.";
  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  // preferences kept in this browser only (nothing is sent anywhere)
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked: not remembered */ } },
  };
  const KIND_NAME = { typing: "typing", phone: "phones", siren: "sirens", machine: "machines", hum: "hums", voices: "background voices", music: "music" };

  // ---- small helpers ----
  const $ = (sel) => root.querySelector(sel);
  const db = (d) => Math.pow(10, d / 20);
  const fmt = (t) => `0:${String(Math.max(0, Math.floor(t))).padStart(2, "0")}`;
  const two = (n) => String(n).padStart(2, "0");
  const fmtDb = (g) => (g === 0 ? "0 dB" : `${g > 0 ? "+" : "−"}${Math.abs(Math.round(g))} dB`);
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
  const EYE = '<svg viewBox="0 0 20 14" width="16" height="11" aria-hidden="true"><path d="M1 7s3.3-5.5 9-5.5S19 7 19 7s-3.3 5.5-9 5.5S1 7 1 7z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="7" r="2.4" fill="currentColor"/></svg>';

  // ---- state ----
  let clip = null, version = "original";
  let custom = null;              // {sound id: dB} once "Mix it yourself" is touched
  const savedVolume = store.get("kwm.volume");
  let ctx = null, master = null;
  let volume = savedVolume !== null && isFinite(Number(savedVolume)) ? Math.max(0, Math.min(1, Number(savedVolume))) : 0.7;
  let muted = store.get("kwm.muted") === "1";
  let stems = [];                 // {id, sound, buffer, gain, src, level}
  let running = false, startCtx = 0, startOffset = 0;
  let video = null;               // the clip's video: its clock
  let loadToken = 0, raf = 0, dragging = false;
  let rows = [];                  // the timeline's rows: {own, sound, inner, canvas, out, peaks}

  const ui = {
    screen: $(".kwm-screen"), media: $(".kwm-media"), labels: $(".kwm-labels"), cap: $(".kwm-cap"), veil: $(".kwm-veil"),
    veilText: $(".kwm-veil-text"),
    play: $('[data-act="toggle"]'), restart: $('[data-act="restart"]'), seek: $(".kwm-seek"), time: $(".kwm-time-now"),
    mute: $('[data-act="mute"]'), vol: $(".kwm-vol"), cc: $('[data-act="cc"]'), full: $('[data-act="full"]'),
    prev: $('[data-act="prev"]'), next: $('[data-act="next"]'),
    num: $(".kwm-num"), title: $(".kwm-title"), where: $(".kwm-where"), warn: $(".kwm-warn"),
    versions: $(".kwm-versions"), vdesc: $(".kwm-vdesc"), lanes: $(".kwm-lanes"), why: $(".kwm-why"),
    mix: $(".kwm-mix-body"), picker: document.querySelector(".kwm-picker"),
  };

  // ---- sound ----
  const outLevel = () => (muted ? 0 : volume * volume);
  function audio() {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* unsupported */ }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = outLevel();
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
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

  // ---- choosing a clip: it loads and waits for Play (never plays by itself) ----
  // opts: version (an explicit choice), at (seconds to start from), focus (move the focus to Play), from (a comparison button)
  async function choose(id, opts) {
    opts = opts || {};
    const c = CLIPS.find((x) => x.id === id) || CLIPS[0];
    const token = ++loadToken;
    pause();
    if (video) { video.pause(); video.removeAttribute("src"); video.load(); }
    stopSources(); stems = []; clip = c; custom = null;
    if (opts.version) version = opts.version;
    for (const b of document.querySelectorAll(".kwm-ctx")) b.setAttribute("aria-pressed", String(b === opts.from));
    root.classList.toggle("subsin", !!c.subsInVideo);   // subtitles already in the picture: no captions drawn over it
    const i = CLIPS.indexOf(c);
    for (const b of ui.picker.querySelectorAll(".kwm-pick")) b.setAttribute("aria-pressed", String(b.dataset.id === c.id));
    ui.num.textContent = `${two(i + 1)} / ${two(CLIPS.length)}`;
    ui.num.setAttribute("aria-label", `Clip ${i + 1} of ${CLIPS.length}`);
    ui.title.textContent = c.title;
    ui.where.textContent = c.where;
    ui.prev.disabled = i === 0; ui.next.disabled = i === CLIPS.length - 1;
    ui.warn.hidden = !c.warn;
    ui.warn.textContent = c.warn || "";
    ui.labels.replaceChildren();
    ui.labels.classList.toggle("grid", !!c.grid);
    if (c.grid) for (const [n, x, y] of [["A", 1, 1], ["B", 51, 1], ["C", 1, 51], ["D", 51, 51]])
      ui.labels.append(el("span", { style: `left:calc(${x}% + 6px);top:calc(${y}% + 6px)`, text: n }));
    ui.seek.max = c.len; ui.seek.value = 0;
    ui.lanes.setAttribute("aria-valuemax", String(Math.floor(c.len))); ui.lanes.dataset.sec = "";
    buildLanes(); buildMix(); showVersion();
    draw(0);
    veil("Loading the clip…", "busy");

    video = el("video", { muted: "", playsinline: "", preload: "auto", poster: c.poster, "aria-label": `${c.title}: ${c.where}` });
    video.muted = true; video.src = c.video;
    ui.media.replaceChildren(video);
    const ready = new Promise((res, rej) => {
      if (video.readyState >= 2) res();
      else {
        video.addEventListener("loadeddata", res, { once: true });
        video.addEventListener("error", () => rej(new Error("video load failed")), { once: true });
      }
    });
    video.addEventListener("ended", () => { if (token === loadToken && playing()) finishClip(); });
    try {
      const ac = audio();            // inside the tap that chose the clip: the browser lets the sound start
      const list = c.sounds.map((s) => ({ id: s.id, url: s.src, sound: s }));
      if (c.orig) list.unshift({ id: "own", url: c.orig, sound: null });   // a clip may have no sound of its own
      const bufs = await Promise.all(list.map((x) => fetch(x.url).then((r) => { if (!r.ok) throw new Error("audio fetch failed"); return r.arrayBuffer(); }).then((a) => new Promise((ok, no) => ac.decodeAudioData(a, ok, no)))));
      await ready;
      if (token !== loadToken) return;
      stems = list.map((x, k) => { const g = ac.createGain(); g.connect(master); return { id: x.id, sound: x.sound, buffer: bufs[k], gain: g, src: null, level: 0 }; });
      applyGains();
      for (const b of [ui.play, ui.restart]) b.disabled = false;
      ui.seek.disabled = false;
      if (opts.at) { video.currentTime = Math.min(c.len - 0.1, opts.at); draw(opts.at); }
      veil("Play", "play");
      if (opts.focus) ui.play.focus({ preventScroll: true });
    } catch (e) {
      if (token === loadToken) veil("This clip could not be loaded. Click to try again.", "retry");
    }
  }

  // the cover over the video: "busy" (a line of text), "retry" (clickable error), "play" or "again" (a plain glyph)
  function veil(text, mode) {
    ui.veil.hidden = false;
    const isText = mode === "busy" || mode === "retry";
    ui.veil.classList.toggle("busy", isText);
    ui.veil.classList.toggle("again", mode === "again");
    ui.veil.dataset.retry = mode === "retry" ? "1" : "";
    ui.veil.style.cursor = mode === "retry" ? "pointer" : "";
    ui.veilText.textContent = text;
    ui.veil.setAttribute("aria-label", text);
    if (isText) { ui.play.disabled = true; ui.restart.disabled = true; ui.seek.disabled = true; }
  }

  // ---- playing ----
  function finishClip() {
    pause();
    if (video) video.currentTime = 0;
    draw(0);
    veil("Play again", "again");
  }
  function play() {
    if (!clip || !stems.length || !video) return;
    audio();
    if (video.currentTime >= clip.len - 0.05) video.currentTime = 0;
    const p = video.play();
    if (p && p.catch) p.catch(() => { if (playing()) pause(true); });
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
    if (showVeil && stems.length) veil("Play", "play");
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
    if (video.ended || (moving && t >= clip.len - 0.05)) {   // the end: stop, ready to play again
      finishClip();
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
  function stateOf(s) { return gainFor(s) >= -6 ? "keep" : "down"; }
  const TAG_SECONDS = 4;   // how long a sound's name stays on the video after the sound begins

  function draw(t) {
    ui.time.textContent = `${fmt(t)} / ${fmt(clip.len)}`;
    if (!dragging) ui.seek.value = t;
    ui.seek.style.setProperty("--p", `${(100 * t / clip.len).toFixed(2)}%`);
    const ph = ui.lanes.querySelector(".kwm-playhead");
    if (ph) ph.style.left = `${(100 * Math.max(0, Math.min(1, t / clip.len))).toFixed(3)}%`;
    const sec = String(Math.floor(t));
    if (ui.lanes.dataset.sec !== sec) {
      ui.lanes.dataset.sec = sec;
      ui.lanes.setAttribute("aria-valuenow", sec);
      ui.lanes.setAttribute("aria-valuetext", `${fmt(t)} of ${fmt(clip.len)}`);
    }
    const ownRow = rows[0] && rows[0].own ? rows[0] : null;
    if (ownRow) { const g = fmtDb(ownLevel(t)); if (ownRow.out.textContent !== g) ownRow.out.textContent = g; }
    // on the video: the sounds playing now and what this version does to them, then who says what
    const lines = [];
    for (const s of [...clip.inner, ...clip.sounds]) {
      if (!s.spans.some(([a, b]) => t >= a && t < Math.min(b, a + TAG_SECONDS))) continue;   // as a caption does: at its start
      const k = stateOf(s);
      lines.push(`<span class="tag ${k}">[${s.label}${k === "keep" ? "" : " · turned down"}]</span>`);
    }
    const caps = clip.subsInVideo ? [] : clip.caps.filter((c) => t >= c.t0 && t < Math.max(c.t1, c.t0 + 1.2)).slice(-2);
    for (const c of caps) lines.push(`<span>${c.who ? `<b>${c.who}:</b>` : ""}${escapeHtml(c.text)}</span>`);
    const html = lines.join("");
    if (ui.cap.dataset.html !== html) { ui.cap.innerHTML = html; ui.cap.dataset.html = html; }
  }
  function escapeHtml(s) { return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  // ---- the timeline: one row per audio file (its real waveform), flat bars for the parts of the recording ----
  const peakCache = {};
  function peaksOf(clipId, id) {
    const key = `${clipId}/${id}`;
    if (!(key in peakCache)) {
      const s = PEAKS[clipId] && PEAKS[clipId][id];
      if (!s) peakCache[key] = null;
      else { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); peakCache[key] = a; }
    }
    return peakCache[key];
  }

  function buildLanes() {
    const L = clip.len, pct = (t) => `${(100 * t / L).toFixed(3)}%`;
    ui.lanes.replaceChildren(); rows = [];
    const lane = (o) => {
      const name = el("span", { class: "kwm-lane-name" }, [document.createTextNode(o.label)]);
      if (o.note) name.append(el("small", { text: o.note }));
      const track = el("div", { class: "kwm-lane-track" });
      const out = el("output", { class: "kwm-lane-db", text: "0 dB" });
      const row = el("div", { class: "kwm-lane " + o.cls }, [name, track, out]);
      if (o.sound) row.dataset.sound = o.sound.id;
      ui.lanes.append(row);
      const r = { own: !!o.own, sound: o.sound || null, isInner: !!o.inner, row, track, out, canvas: null, peaks: null };
      if (!o.inner) { r.canvas = el("canvas", { "aria-hidden": "true" }); track.append(r.canvas); r.peaks = peaksOf(clip.id, o.own ? "own" : o.sound.id); }
      rows.push(r);
      return r;
    };
    // 1. the recording itself
    if (clip.orig) lane({ own: true, cls: "own", label: clip.ownLabel || "Recorded sound" });
    // 2. parts of the recording that a version acts on: no file of their own, so flat bars, not waveforms
    for (const s of clip.inner) {
      const r = lane({ inner: true, sound: s, cls: "inner", label: s.label, note: "in the recording" });
      for (const [a, b] of s.spans) { const sp = el("i", { class: "kwm-span" }); sp.style.left = pct(a); sp.style.width = `${Math.max(0.6, 100 * (b - a) / L).toFixed(3)}%`; r.track.append(sp); }
    }
    // 3. the added sounds: each its own file, so its own waveform
    for (const s of clip.sounds) lane({ sound: s, cls: "wave", label: s.label });

    // the time axis, the moments people on screen react, and the playhead, all on the tracks' own width
    const over = el("div", { class: "kwm-over" });
    const axis = el("div", { class: "kwm-axis", "aria-hidden": "true" });
    const stepS = L > 16 ? 5 : 2;
    for (let t = 0; t <= L - 1; t += stepS) { const k = el("span", { text: fmt(t) }); k.style.left = pct(t); axis.append(k); }
    over.append(axis);
    for (const r of clip.react) {
      const m = el("button", { type: "button", class: "kwm-react", title: `${fmt(r.t)}  ${r.text}`, "aria-label": `People on screen react at ${fmt(r.t)}: ${r.text}. Go there.`, html: EYE });
      m.style.left = pct(r.t);
      m.addEventListener("click", (e) => { e.stopPropagation(); seekTo(r.t); });
      m.addEventListener("pointerdown", (e) => e.stopPropagation());
      over.append(m);
    }
    const ph = el("i", { class: "kwm-playhead" }); ph.style.left = "0%"; over.append(ph);
    ui.lanes.append(over);
  }

  // heights: a file's measured peak plus the gain the version gives it at that moment, on a square-root amplitude
  // scale (a sound turned down by 24 dB is drawn a quarter as tall, so it stays visible)
  const DB_FLOOR = -60, DB_TOP = -3;
  function paintLanes() {
    const css = getComputedStyle(root);
    const ink = { own: css.getPropertyValue("--kwm-speech").trim() || "#f5f3ed", keep: css.getPropertyValue("--kwm-active").trim() || "#73e5c3", down: css.getPropertyValue("--kwm-reduced").trim() || "#777a79" };
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const r of rows) {
      const s = r.sound;
      if (s) {
        const k = stateOf(s);
        r.row.dataset.state = k;
        r.out.textContent = fmtDb(gainFor(s));
        r.row.setAttribute("aria-label", `${s.label}: ${k === "keep" ? "kept" : "turned down"}, ${fmtDb(gainFor(s))}`);
      }
      const cv = r.canvas;
      if (!cv) continue;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) continue;
      const W = Math.round(w * dpr), H = Math.round(h * dpr), mid = H / 2;
      if (cv.width !== W) cv.width = W;
      if (cv.height !== H) cv.height = H;
      const g = cv.getContext("2d");
      g.clearRect(0, 0, W, H);
      const base = r.own ? ink.own : (stateOf(s) === "keep" ? ink.keep : ink.down);
      g.globalAlpha = 0.5; g.fillStyle = base; g.fillRect(0, Math.floor(mid), W, Math.max(1, Math.round(dpr * 0.75))); g.globalAlpha = 1;
      const p = r.peaks;
      if (!p) continue;
      const n = p.length, L = clip.len, fixed = r.own ? 0 : gainFor(s) + s.gainDb;
      for (let x = 0; x < W; x++) {
        const a = Math.floor(x * n / W), b = Math.max(a + 1, Math.floor((x + 1) * n / W));
        let m = 0;
        for (let k = a; k < b && k < n; k++) if (p[k] > m) m = p[k];
        const dbfs = m / 255 * 72 - 72;
        if (dbfs <= DB_FLOOR) continue;
        const gain = r.own ? ownLevel((x + 0.5) / W * L) : fixed;
        const v = Math.min(1, Math.pow(10, (dbfs + gain - DB_TOP) / 40));
        const hh = Math.max(1.5 * dpr, v * (H - 2));
        g.fillStyle = r.own ? (gain < -6 ? ink.down : ink.own) : base;
        g.fillRect(x, mid - hh / 2, 1, hh);
      }
    }
  }

  function reasonFor(s) {
    const g = gainFor(s);
    if (custom && s.id in custom) return `Your own level: ${fmtDb(g)}.`;
    switch (version) {
      case "original": return "At its original mixed level.";
      case "dialogue": return s.kind === "voice" ? "Main speakers' voices stay." : s.kind === "voices" ? "Background chatter is turned down to favour the main speakers." : "It isn't foreground speech, so it is turned down with everything else.";
      case "category": return FILTERED[s.kind] ? `"${KIND_NAME[s.kind]}" is on the list, so it is nearly muted here, even when it matters.` : "Not on the list, so it stays.";
      default: return s.why;
    }
  }
  function buildWhy() {
    ui.why.replaceChildren();
    for (const s of [...clip.inner, ...clip.sounds]) {
      const k = stateOf(s);
      ui.why.append(el("li", {}, [
        el("b", { text: s.label }),
        el("span", { class: "st" + (k === "keep" ? "" : " down"), text: k === "keep" ? "kept" : "turned down" }),
        el("span", { class: "r", text: reasonFor(s) }),
      ]));
    }
  }

  function buildMix() {
    ui.mix.replaceChildren();
    const list = (clip.orig ? [{ id: "own", label: clip.ownLabel || "The clip's own sound", min: -20, max: 0 }] : [])
      .concat(clip.sounds.map((s) => ({ id: s.id, label: s.label, min: -40, max: 6 })));
    for (const r of list) {
      const cur = r.id === "own" ? 0 : gainFor(clip.sounds.find((s) => s.id === r.id));
      const input = el("input", { type: "range", class: "kwm-range", min: r.min, max: r.max, step: 1, value: cur, "aria-label": `${r.label}, level in decibels`, "data-id": r.id });
      const out = el("output", { text: fmtDb(cur) });
      const fill = () => input.style.setProperty("--p", `${(100 * (Number(input.value) - r.min) / (r.max - r.min)).toFixed(1)}%`);
      fill();
      input.addEventListener("input", () => {
        if (!custom) { custom = {}; for (const s of clip.sounds) custom[s.id] = gainFor(s); custom.own = 0; }
        custom[r.id] = Number(input.value); out.textContent = fmtDb(Number(input.value)); fill();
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
    let text = custom ? "Your own mix: each sound at the level you set." : v.text;
    if (!custom && version === "dialogue" && clip && clip.littleSpeech) text += ` ${LITTLE_SPEECH}`;
    ui.vdesc.textContent = text;
    applyGains(); paintLanes(); buildWhy();
    if (!fromSliders) for (const inp of ui.mix.querySelectorAll("input")) {
      const s = clip.sounds.find((x) => x.id === inp.getAttribute("data-id"));
      if (s) { inp.value = gainFor(s); inp.nextElementSibling.textContent = fmtDb(gainFor(s)); inp.style.setProperty("--p", `${(100 * (gainFor(s) + 40) / 46).toFixed(1)}%`); }
    }
    if (clip) draw(now());
  }
  function setVersion(id) { version = id; custom = null; buildMix(); showVersion(); }

  // ---- the controls, built once ----
  VERSIONS.forEach((v, k) => {
    const b = el("button", { type: "button", role: "radio", class: "kwm-v", "data-v": v.id }, [
      el("i", { class: "kwm-dot", "aria-hidden": "true" }),
      el("span", { class: "kwm-vname", text: v.name }),
      el("kbd", { class: "kwm-key", text: String(k + 1), "aria-hidden": "true" }),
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

  // the examples: a thumbnail, its number, its title and where it comes from
  CLIPS.forEach((c, i) => {
    const b = el("button", { type: "button", class: "kwm-pick", "data-id": c.id, "aria-pressed": "false" }, [
      el("span", { class: "kwm-thumb" }, [el("img", { src: c.poster, alt: "", loading: "lazy" })]),
      el("span", { class: "kwm-pick-n", text: two(i + 1), "aria-hidden": "true" }),
      el("span", { class: "kwm-pick-t", text: c.title }),
      el("span", { class: "kwm-pick-w", text: c.where }),
    ]);
    b.setAttribute("aria-label", `Clip ${i + 1}: ${c.title}. ${c.where}.${c.warn ? " " + c.warn : ""}`);
    b.addEventListener("click", () => { pick(c.id); });
    ui.picker.append(b);
  });
  // a clip chosen by the visitor loads (it waits for Play), and the console comes back into view
  function toPlayer() {
    const r = root.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.5) root.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  }
  function pick(id) { choose(id); toPlayer(); }

  // "Same sound, different meanings": a button loads its clip on Keep What Matters, a second before that sound begins
  // (its longest marked span), and waits for Play. The same single player; nothing plays by itself.
  for (const b of document.querySelectorAll(".kwm-ctx")) {
    const c = CLIPS.find((x) => x.id === b.dataset.clip);
    const s = c && [...c.inner, ...c.sounds].find((x) => x.id === b.dataset.sound);
    if (!s) { b.hidden = true; continue; }
    const span = s.spans.reduce((a, q) => (q[1] - q[0] > a[1] - a[0] ? q : a));
    const at = Math.max(0, Math.round((span[0] - 1) * 10) / 10);
    const n = CLIPS.indexOf(c) + 1;
    const thumb = b.querySelector(".kwm-ctx-thumb");
    if (thumb) thumb.append(el("img", { src: c.poster, alt: "", loading: "lazy" }));
    const cn = b.querySelector(".kwm-ctx-n");
    if (cn) cn.textContent = `${two(n)} · ${c.title}`;
    const say = b.querySelector(".kwm-ctx-text");
    b.setAttribute("aria-label", `${b.dataset.role}. Clip ${n}, ${c.title}: ${say ? say.textContent : ""} Opens the clip on Keep What Matters at ${fmt(at)}.`);
    b.addEventListener("click", () => { choose(c.id, { version: "kwm", at, focus: true, from: b }); toPlayer(); });
  }

  ui.play.addEventListener("click", toggle);
  ui.restart.addEventListener("click", () => seekTo(0));
  ui.veil.addEventListener("click", () => {
    if (ui.veil.dataset.retry === "1" && clip) { choose(clip.id); return; }
    if (!ui.veil.classList.contains("busy")) { play(); ui.screen.focus({ preventScroll: true }); }
  });
  ui.media.addEventListener("click", () => { if (playing()) pause(true); });
  ui.prev.addEventListener("click", () => { const i = CLIPS.indexOf(clip); if (i > 0) choose(CLIPS[i - 1].id); });
  ui.next.addEventListener("click", () => { const i = CLIPS.indexOf(clip); if (i < CLIPS.length - 1) choose(CLIPS[i + 1].id); });

  ui.seek.addEventListener("pointerdown", () => { dragging = true; });
  ui.seek.addEventListener("input", () => { dragging = true; seekTo(Number(ui.seek.value)); });
  ui.seek.addEventListener("change", () => { dragging = false; });
  window.addEventListener("pointerup", () => { dragging = false; });

  // volume and mute
  function showVolume() {
    if (master) master.gain.setTargetAtTime(outLevel(), ctx.currentTime, 0.03);
    const off = muted || volume === 0;
    root.classList.toggle("muted", off);
    ui.mute.setAttribute("aria-pressed", String(off));
    ui.mute.setAttribute("aria-label", off ? "Sound on" : "Mute");
    ui.vol.style.setProperty("--p", `${off ? 0 : Math.round(volume * 100)}%`);
  }
  ui.vol.value = Math.round(volume * 100);
  const keepVolume = () => { store.set("kwm.volume", String(volume)); store.set("kwm.muted", muted ? "1" : "0"); };
  ui.vol.addEventListener("input", () => { volume = Number(ui.vol.value) / 100; muted = false; showVolume(); });
  ui.vol.addEventListener("change", keepVolume);
  ui.mute.addEventListener("click", () => {
    if (!muted && volume === 0) { volume = 0.7; ui.vol.value = 70; } else muted = !muted;
    showVolume(); keepVolume();
  });
  showVolume();

  // captions on the video, on or off
  ui.cc.addEventListener("click", () => {
    const off = root.classList.toggle("nocc");
    ui.cc.setAttribute("aria-pressed", String(!off));
    ui.cc.setAttribute("aria-label", off ? "Show captions" : "Hide captions");
  });

  // full screen: the video with its captions; the sound keeps playing
  const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
  if (!(ui.screen.requestFullscreen || ui.screen.webkitRequestFullscreen)) ui.full.hidden = true;
  ui.full.addEventListener("click", () => {
    if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const p = (ui.screen.requestFullscreen || ui.screen.webkitRequestFullscreen).call(ui.screen); if (p && p.catch) p.catch(() => {}); }
  });
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(ev, () => {
    const on = !!fsOn();
    root.classList.toggle("full", on);
    ui.full.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
  });
  ui.screen.addEventListener("dblclick", () => { if (fsOn()) ui.full.click(); });

  // seeking on the timeline
  function laneSeek(e) {
    const r = ui.lanes.querySelector(".kwm-over").getBoundingClientRect();
    seekTo((e.clientX - r.left) / r.width * clip.len);
  }
  ui.lanes.addEventListener("pointerdown", (e) => { if (!clip || !video) return; laneSeek(e); try { ui.lanes.setPointerCapture(e.pointerId); } catch (err) { /* no such pointer: a click is enough */ } });
  ui.lanes.addEventListener("pointermove", (e) => { if (ui.lanes.hasPointerCapture(e.pointerId)) laneSeek(e); });
  ui.lanes.addEventListener("keydown", (e) => {
    if (!clip || !video || e.target !== ui.lanes || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key, t = now();
    const to = k === "ArrowRight" || k === "ArrowUp" ? t + 1 : k === "ArrowLeft" || k === "ArrowDown" ? t - 1
      : k === "PageUp" ? t + 5 : k === "PageDown" ? t - 5 : k === "Home" ? 0 : k === "End" ? clip.len : null;
    if (to === null) return;
    e.preventDefault(); seekTo(to);
  });
  if (window.ResizeObserver) new ResizeObserver(() => { if (clip) paintLanes(); }).observe(ui.lanes);
  else window.addEventListener("resize", () => { if (clip) paintLanes(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (clip) paintLanes(); });

  // keys: 1 to 4 switch versions, Space plays or pauses (when no button or slider has the focus)
  root.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag) || e.target.isContentEditable) return;
    if (/^[1-4]$/.test(e.key)) { setVersion(VERSIONS[Number(e.key) - 1].id); return; }
    if (e.key === " " && !/^(BUTTON|SUMMARY|A)$/.test(tag)) { e.preventDefault(); if (!ui.play.disabled) toggle(); }
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden && playing()) pause(true); });
  setInterval(() => { if (playing()) tick(); }, 250);   // a fallback when frames are throttled

  // the lower page is folded under "Read more": a link to a part of it (the masthead's "Research proposal") opens it first
  const more = document.getElementById("kp-more");
  function unfold(hash) {
    if (!more || !hash || hash.length < 2) return null;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (target && more.contains(target) && !more.open) more.open = true;
    return target;
  }
  for (const a of document.querySelectorAll('a[href^="#"]')) a.addEventListener("click", () => unfold(a.getAttribute("href")));
  window.addEventListener("hashchange", () => unfold(location.hash));
  if (location.hash) { const t = unfold(location.hash); if (t && more && more.contains(t)) requestAnimationFrame(() => t.scrollIntoView()); }

  // one-click email copy button in the footer
  for (const btn of document.querySelectorAll("[data-copy-email]")) {
    let timer = 0;
    btn.addEventListener("click", () => {
      const addr = btn.getAttribute("data-copy-email");
      if (!addr) return;
      const show = (msg, ok) => {
        clearTimeout(timer);
        btn.textContent = msg;
        if (ok) btn.setAttribute("data-copied", "");
        else btn.removeAttribute("data-copied");
        btn.setAttribute("aria-label", ok ? "Email address copied" : "Could not copy email address");
        timer = setTimeout(() => {
          btn.textContent = "Copy";
          btn.removeAttribute("data-copied");
          btn.setAttribute("aria-label", "Copy email address");
        }, 2000);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(addr).then(() => show("Copied", true)).catch(() => show("Copy failed", false));
      } else {
        const ta = document.createElement("textarea");
        ta.value = addr; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0";
        document.body.appendChild(ta); ta.select();
        let ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        ta.remove();
        show(ok ? "Copied" : "Copy failed", ok);
      }
    });
  }

  choose(CLIPS[0].id);   // opens on clip 1, waiting for Play
})();
