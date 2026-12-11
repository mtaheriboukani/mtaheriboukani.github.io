// The EarWitness stage.
// A short real recording plays as a drawing: the sound as one microphone hears it, the caption it would get, and
// under them one lane per person, drawn only up to the moment that is playing. Each question is answered at the
// moment from which it can be answered. The stage starts without sound, so it reads the same for a visitor who
// cannot hear it; the button in its bar plays the recording with it.
//
// The clip comes from window.EARWITNESS_CLIP (assets/earwitness/clip.js), the sound from the file named in
// data-audio on the stage element. No libraries.
"use strict";

(() => {
  const root = document.getElementById("earwitness");
  const clip = window.EARWITNESS_CLIP;
  if (!root || !clip) return;

  const $ = (sel) => root.querySelector(sel);
  const view = $(".ew-view");
  const canvas = $(".ew-canvas");
  const ink = canvas.getContext("2d");
  const lower = $(".ew-lower");
  const ui = {
    type: $(".ew-type"), count: $(".ew-count"), time: $(".ew-time"), q: $(".ew-q"), a: $(".ew-a"),
    track: $(".ew-track"), toggle: $("[data-act=toggle]"), sound: $("[data-act=sound]"),
    soundLabel: $(".ew-sound-label"), hint: $(".ew-hint"), left: null, arc: null,
  };

  const L = clip.length;                  // seconds
  const QS = clip.questions;
  const people = Object.fromEntries(clip.people.map((p) => [p.id, p]));
  const laughs = clip.events.filter((e) => e[1] === "laugh");
  const HOLD = 2600;                      // ms the end stays before the clip starts again
  const LINGER = 2.6;                     // s an answer stays before the next question takes over
  const ARC = 2 * Math.PI * 9;
  const SVG = "http://www.w3.org/2000/svg";
  const FONT = getComputedStyle(root).fontFamily;
  const MIX = "#7c8799", MUTED = "#9ba7bb", LINE = "rgba(255, 255, 255, 0.11)", GOLD = clip.laugh || "#ffd34d";
  const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const audio = new Audio();
  audio.preload = "none";
  audio.src = root.dataset.audio || "assets/earwitness/clip.mp3";

  let t = 0;                              // where the clip is, in seconds
  let playing = !lessMotion.matches;
  let sound = false;
  let done = false;                       // the clip stands on its end
  let onScreen = true;
  let scrub = null;
  let holdTimer = 0;
  let raf = 0, last = 0;
  let G = null;                           // geometry of the drawing at the current width
  const shown = {};

  const running = () => playing && onScreen && !document.hidden && !scrub;
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  function el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    for (const c of children) if (c != null) e.append(c);
    return e;
  }

  // ---- geometry ----

  function measure() {
    const W = view.clientWidth;
    if (!W) return;
    const narrow = W < 600;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const x0 = narrow ? 52 : 78, x1 = W - (narrow ? 14 : 24);
    const chipY = narrow ? 74 : 80;                       // the caption's line
    const mixH = narrow ? 15 : 20;
    const mixY = chipY + (narrow ? 38 : 44);
    const ruleY = mixY + mixH + (narrow ? 18 : 22);
    const step = narrow ? 46 : 56, half = narrow ? 14 : 18;
    const laneY = clip.people.map((_, k) => ruleY + (narrow ? 58 : 66) + k * step);
    const H = laneY[laneY.length - 1] + half + (narrow ? 20 : 26);
    // bars at least 3 px wide: several bins of the clip make one bar
    const bins = clip.mix.length;
    const group = Math.max(1, Math.ceil(3 / ((x1 - x0) / bins)));
    const nb = Math.ceil(bins / group);
    const pack = (a) => Array.from({ length: nb }, (_, i) => Math.max(...a.slice(i * group, (i + 1) * group)) / 99);
    const bars = { mix: pack(clip.mix) };
    for (const p of clip.people) bars[p.id] = pack(clip.level[p.id]);
    G = { W, H, narrow, dpr, x0, x1, chipY, mixY, mixH, ruleY, laneY, half, nb, bars, bw: (x1 - x0) / nb, dt: (L * group) / bins };
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.height = `${H}px`;
    label();
    reserve();
    draw();
  }

  const X = (s) => G.x0 + ((G.x1 - G.x0) * s) / L;

  // ---- the drawing ----

  function text(str, x, y, size, color, weight = 700, align = "left") {
    ink.font = `${weight} ${size}px ${FONT}`;
    ink.fillStyle = color;
    ink.textAlign = align;
    ink.textBaseline = "middle";
    ink.fillText(str, x, y);
  }

  function pill(x, y, w, h, r) {
    ink.beginPath();
    ink.roundRect ? ink.roundRect(x, y, w, h, r) : ink.rect(x, y, w, h);
  }

  function bars(vals, upTo, cy, half, colorAt) {
    for (let i = 0; i < upTo; i++) {
      const v = vals[i];
      if (v <= 0) continue;
      const h = Math.max(1.2, v * half);
      ink.fillStyle = colorAt(i);
      ink.fillRect(G.x0 + i * G.bw + 0.5, cy - h, Math.max(1, G.bw - 1), 2 * h);
    }
  }

  function draw() {
    if (!G) return;
    const { W, H, dpr, narrow } = G;
    ink.setTransform(dpr, 0, 0, dpr, 0, 0);
    ink.clearRect(0, 0, W, H);
    const edge = narrow ? 14 : 20;
    const upTo = t <= 0 ? 0 : Math.min(G.nb, Math.ceil(t / G.dt - 1e-6));     // only what has been heard

    // what a caption gives: the sound as one microphone hears it, and one word
    text(narrow ? "CAPTION" : "A CAPTION TODAY", edge, G.chipY, 12, MUTED);
    let free = 0;
    for (const e of laughs) {
      if (t < e[2]) continue;
      const word = "[laughter]";
      ink.font = `700 ${narrow ? 12 : 13}px ${FONT}`;
      const w = ink.measureText(word).width + (narrow ? 14 : 20);
      const x = Math.max(X(e[2]), free);
      free = x + w + 4;
      pill(x, G.chipY - 12, w, 24, 12);
      ink.fillStyle = "rgba(255, 211, 77, 0.12)";
      ink.fill();
      ink.strokeStyle = GOLD;
      ink.lineWidth = 1.5;
      ink.stroke();
      text(word, x + w / 2, G.chipY + 0.5, narrow ? 12 : 13, GOLD, 700, "center");
    }
    text("MIX", edge, G.mixY, 12, MUTED);
    ink.fillStyle = LINE;
    ink.fillRect(G.x0, G.mixY - 0.5, G.x1 - G.x0, 1);
    bars(G.bars.mix, upTo, G.mixY, G.mixH, () => MIX);

    // what EarWitness asks about: who made each sound
    ink.fillStyle = LINE;
    ink.fillRect(edge, G.ruleY, W - 2 * edge, 1);
    text(narrow ? "WHO MADE EACH SOUND" : "WHO MADE EACH SOUND · HUMAN ANNOTATION", edge, G.ruleY + (narrow ? 18 : 20), 12, MUTED);
    clip.people.forEach((p, k) => {
      const cy = G.laneY[k];
      const mine = clip.events.filter((e) => e[0] === p.id);
      const active = t > 0 && t < L && mine.some((e) => e[2] <= t && t < e[3]);
      // the speaker's letter: filled while that person makes a sound, an outline otherwise
      const bw = narrow ? 26 : 30, bh = narrow ? 24 : 26;
      pill(edge, cy - bh / 2, bw, bh, 6);
      if (active) { ink.fillStyle = p.color; ink.fill(); }
      else { ink.strokeStyle = p.color; ink.lineWidth = 1.5; ink.stroke(); }
      text(p.label, edge + bw / 2, cy + 0.5, narrow ? 14 : 15, active ? "#05070b" : p.color, 800, "center");
      ink.fillStyle = LINE;
      ink.fillRect(G.x0, cy - 0.5, G.x1 - G.x0, 1);
      const laughing = mine.filter((e) => e[1] === "laugh");
      bars(G.bars[p.id], upTo, cy, G.half, (i) => {
        const at = (i + 0.5) * G.dt;
        return laughing.some((e) => e[2] <= at && at < e[3]) ? GOLD : p.color;
      });
      for (const e of laughing) if (t >= e[2]) text("laugh", X(e[2]) + 1, cy - G.half - (narrow ? 8 : 9), 12, GOLD);
    });

    // the moment that is playing
    const x = X(Math.min(L, Math.max(0, t)));
    ink.fillStyle = "rgba(255, 255, 255, 0.6)";
    ink.fillRect(x - 0.75, G.mixY - G.mixH - 6, 1.5, G.laneY[G.laneY.length - 1] + G.half + 8 - (G.mixY - G.mixH - 6));
  }

  // ---- the lower third ----

  // Text with speakers marked in it. A marked speaker gets the colour and the letter of their lane.
  function fill(node, segments) {
    node.textContent = "";
    for (const [pid, str] of segments) {
      const person = pid && people[pid];
      if (!person) { node.append(str); continue; }
      const span = el("span", { class: "ew-pname" }, el("b", {}, person.label), str);
      span.style.setProperty("--c", person.color);
      node.append(span);
    }
  }

  function build() {
    QS.forEach((q) => {
      const tick = el("i", { class: "ew-tick" });
      tick.style.left = `${(q.reveal / L) * 100}%`;
      ui.track.append(tick);
      q.tick = tick;
    });
    ui.track.setAttribute("aria-valuemin", "0");
    ui.track.setAttribute("aria-valuemax", String(L));
  }

  function showQuestion(k) {
    const q = QS[k];
    ui.type.textContent = q.title;
    ui.count.textContent = `Question ${k + 1} of ${QS.length}`;
    fill(ui.q, q.q);
    // the moments the answer rests on. They light up on the track when the answer appears.
    ui.track.querySelectorAll(".ew-ev").forEach((e) => e.remove());
    for (const e of q.evidence) {
      const bar = el("i", { class: "ew-ev" });
      bar.style.left = `${(e.start / L) * 100}%`;
      bar.style.width = `${Math.max(0.6, ((e.end - e.start) / L) * 100)}%`;
      if (people[e.who]) {
        bar.style.setProperty("--c", people[e.who].color);
        bar.style.setProperty("--lane", String(clip.people.findIndex((p) => p.id === e.who)));
      }
      ui.track.append(bar);
    }
    shown.q = k;
    shown.answered = null;
    lower.classList.remove("swap");
    void lower.offsetWidth;               // restart the entrance of the new question
    lower.classList.add("swap");
  }

  // The answer box while the answer is still locked.
  function waiting(q) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "ew-wait-ring");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const cls of ["ew-wait-rail", "ew-wait-arc"]) {
      const circle = document.createElementNS(SVG, "circle");
      circle.setAttribute("class", cls);
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "12");
      circle.setAttribute("r", "9");
      svg.append(circle);
    }
    ui.arc = svg.lastChild;
    ui.arc.style.strokeDasharray = ARC.toFixed(2);
    ui.arc.style.strokeDashoffset = ARC.toFixed(2);
    ui.left = el("b", { class: "ew-wait-n" }, "0.0 s to go");
    ui.a.textContent = "";
    ui.a.append(svg, el("span", {}, `The answer unlocks at ${clock(q.reveal)}`), " ", ui.left);
  }

  // The lower third keeps the height of its tallest question and answer, so the page below never moves.
  function reserve() {
    const body = $(".ew-body");
    body.style.minHeight = "0px";
    let h = 0;
    QS.forEach((q, k) => {
      ui.type.textContent = q.title;
      ui.count.textContent = `Question ${k + 1} of ${QS.length}`;
      fill(ui.q, q.q);
      lower.classList.add("answered");
      fill(ui.a, q.a);
      h = Math.max(h, body.offsetHeight);
      lower.classList.remove("answered");
      waiting(q);
      h = Math.max(h, body.offsetHeight);
    });
    body.style.minHeight = `${Math.ceil(h)}px`;
    shown.q = -1;
    shown.answered = null;
    update();
  }

  function update() {
    const sec = Math.floor(t + 1e-6);
    if (sec !== shown.sec) {
      shown.sec = sec;
      ui.time.textContent = `${clock(t)} / ${clock(L)}`;
      ui.track.setAttribute("aria-valuenow", String(sec));
      ui.track.setAttribute("aria-valuetext", `${clock(t)} of ${clock(L)}`);
    }
    ui.track.style.setProperty("--p", (t / L).toFixed(4));
    // an answered question stays for a moment, then the next one takes over
    let k = QS.findIndex((q) => t < q.reveal + LINGER);
    if (k < 0) k = QS.length - 1;
    if (k !== shown.q) showQuestion(k);
    QS.forEach((q, j) => { q.tick.classList.toggle("on", t >= q.reveal); q.tick.classList.toggle("now", j === k && t < q.reveal); });
    const q = QS[k];
    const answered = t >= q.reveal;
    if (answered !== shown.answered) {
      const unlocked = answered && shown.answered === false;
      shown.answered = answered;
      shown.left = null;
      lower.classList.toggle("answered", answered);
      if (answered) fill(ui.a, q.a);
      else waiting(q);
      if (unlocked) {
        view.classList.remove("hit");
        void view.offsetWidth;            // restart the flash
        view.classList.add("hit");
      }
    }
    if (!answered) {
      const left = (q.reveal - t).toFixed(1);
      if (left !== shown.left) {
        shown.left = left;
        const from = k ? QS[k - 1].reveal : 0;
        const part = q.reveal > from ? Math.max(0, Math.min(1, (t - from) / (q.reveal - from))) : 1;
        ui.left.textContent = `${left} s to go`;
        ui.arc.style.strokeDashoffset = (ARC * (1 - part)).toFixed(2);
      }
    }
  }

  // ---- time ----

  function loop(now) {
    raf = 0;
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (running() && !done) {
      if (!sound) t += dt;
      else if (!audio.paused && audio.readyState >= 2) t = audio.currentTime;   // the drawing follows the sound
      if (t >= L - 0.01 || (sound && audio.ended)) finish();
    }
    draw();
    update();
    if ((running() && !done) || scrub) raf = requestAnimationFrame(loop);
  }
  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }

  // The clip is over: its end stays for a moment, then it starts again.
  function finish() {
    t = L;
    done = true;
    audio.pause();
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => { holdTimer = 0; if (running()) restart(); }, HOLD);
  }

  function restart() {
    clearTimeout(holdTimer);
    holdTimer = 0;
    done = false;
    t = 0;
    if (sound) startSound();
    wake();
  }

  function startSound() {
    try { audio.currentTime = Math.min(t, L - 0.05); } catch (e) { /* not loaded yet: it starts at the beginning */ }
    const started = audio.play();
    if (started) started.catch(() => { setSound(false); ui.hint.textContent = "The sound could not start. The drawing shows the same."; });
  }

  function label() {
    const narrow = G && G.narrow;
    ui.soundLabel.textContent = sound ? "Sound on" : narrow ? "Sound" : "Play with sound";
    ui.sound.setAttribute("aria-label", sound ? "Sound on. Press to turn the sound off." : "Play the clip with sound");
  }

  function setSound(on) {
    sound = on;
    root.classList.toggle("sound", on);
    ui.sound.setAttribute("aria-pressed", String(on));
    ui.hint.textContent = on ? "You are hearing the real meeting" : "No sound yet. Can you tell who laughed?";
    label();
    if (!on) { audio.pause(); wake(); return; }
    // with sound the clip starts from its beginning, so the whole of it is heard
    if (!playing) setPlaying(true);
    restart();
  }

  function setPlaying(on) {
    playing = on;
    root.classList.toggle("paused", !on);
    ui.toggle.setAttribute("aria-label", on ? "Pause the clip" : "Play the clip");
    sync();
  }

  // The clip runs only while the stage is on screen and not paused.
  function sync() {
    if (!running()) { audio.pause(); clearTimeout(holdTimer); holdTimer = 0; return; }
    if (done) { restart(); return; }
    if (sound && audio.paused) startSound();
    wake();
  }

  function seek(to) {
    clearTimeout(holdTimer);
    holdTimer = 0;
    done = false;
    t = Math.max(0, Math.min(L - 0.02, to));
    if (sound) { try { audio.currentTime = t; } catch (e) { /* not loaded yet */ } }
    draw();
    update();
  }

  // ---- input ----

  function bind() {
    ui.toggle.addEventListener("click", () => setPlaying(!playing));
    ui.sound.addEventListener("click", () => setSound(!sound));
    $("[data-act=restart]").addEventListener("click", () => { if (!playing) setPlaying(true); restart(); });
    view.addEventListener("click", () => setPlaying(!playing));

    const scrubTo = (e) => {
      const box = ui.track.getBoundingClientRect();
      seek(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * L);
    };
    ui.track.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      scrub = { id: e.pointerId };
      audio.pause();
      ui.track.setPointerCapture(e.pointerId);
      scrubTo(e);
      wake();
    });
    ui.track.addEventListener("pointermove", (e) => { if (scrub && e.pointerId === scrub.id) scrubTo(e); });
    const endScrub = (e) => {
      if (!scrub || e.pointerId !== scrub.id) return;
      scrub = null;
      sync();
    };
    ui.track.addEventListener("pointerup", endScrub);
    ui.track.addEventListener("pointercancel", endScrub);
    ui.track.addEventListener("keydown", (e) => {
      const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key];
      let to;
      if (by) to = t + by;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = L;
      else return;
      e.preventDefault();
      seek(to);
      sync();
    });

    let resizeTimer;
    window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(measure, 120); });
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }, { threshold: 0.1 }).observe(root);
    document.addEventListener("visibilitychange", sync);
  }

  build();
  measure();
  bind();
  root.classList.toggle("paused", !playing);
  if (!playing) ui.toggle.setAttribute("aria-label", "Play the clip");
  // for a still picture of any moment: ?ew=12.5 in the address holds the stage there
  const hold = new URLSearchParams(location.search).get("ew");
  if (hold !== null && !Number.isNaN(parseFloat(hold))) { playing = false; root.classList.add("paused"); seek(parseFloat(hold)); }
  wake();
})();
