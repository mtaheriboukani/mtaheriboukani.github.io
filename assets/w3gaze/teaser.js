// Live teaser of W3GazeVQA.
// The clips stand on a ring that turns one clip at a time. The clip at the front plays from
// its first frame, and each of its questions is answered at the frame from which it can be
// answered. The other clips keep playing behind it. The ring can be dragged, turned with the
// buttons or the arrow keys, and paused. The bar under the ring can be dragged to any frame
// of the clip at the front, and the answers lock and unlock with it.
//
// The clips come from window.W3GAZE_CLIPS when a page sets it (this also works on a page
// opened from disk), otherwise from the JSON file named in data-clips on the stage element
// (default data/clips.json).
//
// The ring plays small copies of the clips from the folder named in data-videos (default
// videos/teaser): 960 by 540 pixels at about 1.3 Mbit/s, with the same frames as the full
// video, and a JPEG of the first frame as the poster. A clip without a small copy plays
// its full video.
"use strict";

(() => {
  const root = document.getElementById("teaser");
  if (!root) return;

  const $ = (sel) => root.querySelector(sel);
  const ring = $(".ring");
  const orbit = $(".orbit");
  const lower = $(".lower");
  const ui = {
    type: $(".lower-type"), clip: $(".lower-clip"), frame: $(".lower-frame"),
    q: $(".lower-q"), a: $(".lower-a"), track: $(".track"), toggle: $("[data-act=toggle]"),
    left: null, arc: null,              // the countdown of a waiting answer
  };
  const DATA = root.dataset.clips || "data/clips.json";
  const SMALL = root.dataset.videos || "videos/teaser";

  const TAU = 2 * Math.PI;
  const CAM = 3;                        // camera distance in ring radii: the far side is drawn at half size
  const FAR = (CAM - 1) / (CAM + 1);    // scale of the clip at the back of the ring
  const YAW = 22;                       // degrees a clip turns to follow the curve of the ring
  const HOLD = 2600;                    // ms the last frame stays before the ring turns
  const LINGER = 38;                    // frames an answer stays before the next question takes over
  const ARC = 2 * Math.PI * 9;          // length of the countdown ring
  const SVG = "http://www.w3.org/2000/svg";
  const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else e.setAttribute(k, v);
    }
    for (const c of children) if (c != null) e.append(c);
    return e;
  }
  const mod = (a, n) => ((a % n) + n) % n;
  const plain = (segments) => segments.map((s) => s[1]).join("");

  let clips = [];
  let G = null;                         // geometry of the ring at the current width
  let angle = 0, target = 0, vel = 0;   // in clips: clip i is at the front when angle is i
  let front = 0;
  let playing = !lessMotion.matches;    // the clips run and the ring turns on its own
  let onScreen = true;
  let drag = null;
  let scrub = null;                     // the bar is being dragged: { id, idx, done }
  let glow = null, glowInk = null, glowTick = 0;
  let holdTimer = 0;
  let raf = 0, lastTime = 0;
  const pointer = { x: 0, tx: 0 };      // where the pointer is across the stage, from -1 to 1
  const shown = {};                     // what the lower third displays now

  const running = () => playing && onScreen && !document.hidden;

  // ---- which questions a clip shows ----

  // The kind of a question, read from its first words.
  function kindOf(text) {
    const t = text.trim().toLowerCase();
    if (t.startsWith("who")) return "who";
    if (t.startsWith("when") || t.includes("which frame")) return "when";
    if (t.startsWith("what") || t.startsWith("which")) return "what";
    if (t.startsWith("how many")) return "count";
    return "yesno";
  }
  const MID = ["who", "when", "what", "count", "yesno"];
  const END = ["what", "when", "who", "count", "yesno"];
  // The answers of these types are free text from the annotators, the teaser leaves them to the section below.
  const SKIP = new Set(["Face occlusion", "Face occlusion count", "Gaze while the face is blocked"]);

  // A clip shows at most two of its questions: one that is answered while it plays and one
  // that needs the whole clip. There must be time to read each of them, so the first is
  // answered after 2.5 s at the earliest and the second at least 3 s later. Types that
  // earlier clips already showed cost more, so the ten clips show a mix of types, and
  // short questions win over long ones.
  function pick(clip, used) {
    if (!clip.temporal.length) return [];
    const first = clip.frames[0], last = clip.frames[clip.frames.length - 1];
    const all = clip.temporal.map((t) => ({ t, kind: kindOf(plain(t.q)), long: plain(t.a).length > 110 }));
    const kept = all.filter((c) => !SKIP.has(c.t.title));
    const cands = kept.length ? kept : all;
    const cost = (c, order, avoid) =>
      order.indexOf(c.kind) * 10 + (used[c.t.title] || 0) * 15 + plain(c.t.q).length / 12 + (c.long ? 8 : 0) + (c.kind === avoid ? 25 : 0);
    const best = (list, order, avoid) =>
      list.reduce((b, c) => (!b || cost(c, order, avoid) < cost(b, order, avoid) ? c : b), null);
    const mid = best(cands.filter((c) => c.t.reveal >= first + 62 && c.t.reveal <= last - 40), MID);
    const end = best(cands.filter((c) => c.t.reveal >= last - 3 && (!mid || c.t.reveal - mid.t.reveal >= 75)), END, mid && mid.kind);
    const out = [mid, end].filter(Boolean);
    if (!out.length) out.push(cands.reduce((b, c) => (c.t.reveal > b.t.reveal ? c : b)));
    out.forEach((c) => { used[c.t.title] = (used[c.t.title] || 0) + 1; });
    return out.map((c) => c.t);
  }

  // ---- building ----

  function build(data) {
    // light in the colours of the clip at the front, behind the ring
    glow = el("canvas", { class: "glow", width: "48", height: "27", "aria-hidden": "true" });
    glowInk = glow.getContext("2d");
    ring.prepend(glow);
    const used = {};
    clips = data.clips.map((clip, i) => {
      const small = `${SMALL}/${clip.clip}`;
      const video = el("video", { src: `${small}.mp4`, poster: `${small}.jpg`, preload: "metadata", playsinline: "", muted: "", tabindex: "-1" });
      video.muted = true;
      video.loop = true;
      video.disablePictureInPicture = true;
      const shade = el("span", { class: "card-shade" });
      const card = el("div", { class: "card" }, video, shade);
      card.style.transitionDelay = `${80 + i * 45}ms`;
      ring.append(card);
      const c = {
        clip, i, video, card, shade, idx: 0, seeking: false,
        N: clip.frames.length, fps: clip.fps,
        people: Object.fromEntries(clip.people.map((p) => [p.id, p])),
        qs: pick(clip, used),
      };
      // the small copy is missing: play the full video instead
      video.addEventListener("error", () => {
        video.removeAttribute("poster");
        video.src = clip.video;
        if (running() && near(c)) start(video);
      }, { once: true });
      video.addEventListener("seeking", () => { c.seeking = true; });
      video.addEventListener("seeked", () => { c.seeking = false; });
      video.addEventListener("ended", () => { if (c.i === front) schedule(); });
      // follow the video frame by frame when the browser can
      if ("requestVideoFrameCallback" in HTMLVideoElement.prototype) {
        c.exact = true;
        const onFrame = (_, meta) => {
          if (!c.seeking) c.idx = Math.round(meta.mediaTime * c.fps);
          video.requestVideoFrameCallback(onFrame);
        };
        video.requestVideoFrameCallback(onFrame);
      }
      return c;
    });
  }

  // ---- geometry ----

  const scaleAt = (a) => (CAM - 1) / (CAM - Math.cos(a));

  function measure() {
    const W = ring.clientWidth;
    const narrow = W < 560;
    const frontW = Math.round(Math.min(500, Math.max(W * 0.42, Math.min(W * 0.66, 300))));
    const tile = frontW / 2.25;
    // the largest radius at which every clip stays inside the stage
    let R = Infinity;
    for (let d = 5; d < 180; d += 5) {
      const a = (d * Math.PI) / 180, s = scaleAt(a);
      R = Math.min(R, (W / 2 - 14 - (tile * s) / 2) / (Math.sin(a) * s));
    }
    // on a narrow stage that radius would hide the neighbours behind the clip at the front,
    // so the ring gets wider than the stage and its sides run off the edge
    R = Math.max(R, frontW * 1.15);
    const frontH = (frontW * 9) / 16;
    // the far side of the ring just shows over the clip at the front. A narrow stage lifts it clear.
    const lift = narrow ? frontH + 6 : frontH - 14;
    const top = 56, base = 28;
    const H = Math.round(top + lift + (tile * FAR * 9) / 16 + base);
    const step = TAU / clips.length;
    // a phone, or a visitor who asked to save data, plays only the clips next to the front
    const saving = navigator.connection && navigator.connection.saveData;
    const reach = saving ? 1 : narrow ? 2 : clips.length;
    G = { W, H, frontW, tile, R, lift, base, reach, step: R * Math.sin(step) * scaleAt(step) };
    ring.style.height = `${H}px`;
    root.style.setProperty("--front-w", `${frontW}px`);
    root.style.setProperty("--ring-base", `${base}px`);

    // the line on the floor that the clips stand on
    let d = "";
    for (let k = 0; k <= 90; k++) {
      const a = (k / 90) * TAU, s = scaleAt(a);
      const x = W / 2 + R * Math.sin(a) * s;
      const y = H - base - (lift * (1 - s)) / (1 - FAR);
      d += `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    orbit.setAttribute("viewBox", `0 0 ${W} ${H}`);
    orbit.firstElementChild.setAttribute("d", `${d}Z`);
    reserve();
  }

  // The lower third keeps the height of its tallest question and answer, so the page below never moves.
  function reserve() {
    const body = $(".lower-body");
    body.style.minHeight = "0px";
    lower.classList.add("answered");
    let h = 0;
    for (const c of clips) {
      for (const t of c.qs) {
        ui.type.textContent = t.title;
        fill(ui.q, t.q, c.people);
        fill(ui.a, t.a, c.people);
        h = Math.max(h, body.offsetHeight);
        lower.classList.remove("answered");
        waiting(t);
        h = Math.max(h, body.offsetHeight);
        lower.classList.add("answered");
      }
    }
    body.style.minHeight = `${Math.ceil(h)}px`;
    lower.classList.remove("answered");
    shown.answered = null;
    shown.clip = -1;                    // draw the current question again
    update();
  }

  function place(now) {
    const n = clips.length;
    const still = lessMotion.matches;
    const sway = still ? 0 : 0.04 * Math.sin(now / 1900) + 0.07 * pointer.x;
    const view = angle + sway;
    for (const c of clips) {
      let p = c.i - view;
      p -= n * Math.round(p / n);                       // from -n/2 to n/2, 0 is the front
      const a = (p * TAU) / n;
      const ca = Math.cos(a), s = scaleAt(a);
      // the clip at the front steps forward and grows to its full size
      const focus = Math.abs(p) < 1 ? (0.5 + 0.5 * Math.cos(Math.PI * p)) ** 2 : 0;
      const w = G.tile * s * (1 + (G.frontW / G.tile - 1) * focus);
      const x = G.R * Math.sin(a) * s;
      const y = (-G.lift * (1 - s)) / (1 - FAR);
      const yaw = YAW * Math.sin(2 * a) * (1 - focus);
      c.card.style.transform =
        `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) perspective(1200px) rotateY(${yaw.toFixed(2)}deg) scale(${(w / G.frontW).toFixed(4)})`;
      c.card.style.zIndex = String(Math.round(1000 + 900 * ca + 1500 * focus));
      const depth = (1 - s) / (1 - FAR);                // 0 at the front, 1 at the back
      c.shade.style.opacity = (Math.min(0.62, 0.16 + 0.5 * depth) * (1 - focus)).toFixed(3);
    }
  }

  // ---- the lower third ----

  // Text with people marked in it. A marked person gets the colour and the label of the video.
  function fill(node, segments, people) {
    node.textContent = "";
    for (const [pid, text] of segments) {
      const person = pid && people[pid];
      if (!person) { node.append(text); continue; }
      const span = el("span", { class: "pname" }, el("b", {}, person.label));
      if (text.trim().toUpperCase() !== person.label) span.append(text);
      span.style.setProperty("--c", person.color);
      node.append(span);
    }
  }

  // Where a clip is, as an index into its frames. While the bar is dragged it is where the bar is.
  const indexOf = (c) => {
    const idx = scrub && c.i === front ? scrub.idx : c.exact ? c.idx : Math.floor(c.video.currentTime * c.fps + 0.01);
    return Math.min(c.N - 1, Math.max(0, idx));
  };
  const frameOf = (c) => c.clip.frames[indexOf(c)];
  const along = (c, frame) => (c.N > 1 ? (frame - c.clip.frames[0]) / (c.clip.frames[c.N - 1] - c.clip.frames[0]) : 0);

  function showClip(c) {
    ui.clip.textContent = `Clip ${c.i + 1} of ${clips.length}`;
    if (ui.clip.tagName === "A") ui.clip.href = `#video-${c.i + 1}`;
    ui.track.setAttribute("aria-valuemin", String(c.clip.frames[0]));
    ui.track.setAttribute("aria-valuemax", String(c.clip.frames[c.N - 1]));
    ui.track.querySelectorAll(".tick").forEach((t) => t.remove());
    c.ticks = c.qs.map((t) => {
      const tick = el("i", { class: "tick" });
      tick.style.left = `${along(c, t.reveal) * 100}%`;
      ui.track.append(tick);
      return tick;
    });
    shown.clip = c.i;
    shown.q = -1;
    shown.frame = -1;
  }

  function showQuestion(c, k) {
    const t = c.qs[k];
    ui.type.textContent = t.title;
    fill(ui.q, t.q, c.people);
    // the frames the answer rests on. They light up on the track when the answer appears.
    ui.track.querySelectorAll(".ev").forEach((e) => e.remove());
    for (const e of t.evidence) {
      if (e.start == null) continue;
      const bar = el("i", { class: "ev" });
      const from = along(c, e.start), to = along(c, e.end);
      bar.style.left = `${from * 100}%`;
      bar.style.width = `${Math.max(0.6, (to - from) * 100)}%`;
      // a bar about one person gets that person's colour and lane
      const who = e.seg.map((s) => s[0]).filter((pid) => pid && c.people[pid]);
      const one = who.length === 1 ? who[0] : t.person_ids.length === 1 ? t.person_ids[0] : null;
      if (one && c.people[one]) {
        bar.style.setProperty("--c", c.people[one].color);
        bar.style.setProperty("--lane", String(c.clip.people.findIndex((p) => p.id === one)));
      }
      ui.track.append(bar);
    }
    shown.q = k;
    shown.answered = null;
    lower.classList.remove("swap");
    void lower.offsetWidth;             // restart the entrance of the new question
    lower.classList.add("swap");
  }

  function update() {
    const c = clips[front];
    if (shown.clip !== c.i) showClip(c);
    const frame = frameOf(c);
    if (frame !== shown.frame) {
      shown.frame = frame;
      ui.frame.textContent = `Frame ${frame} / ${c.N}`;
      ui.track.style.setProperty("--p", along(c, frame).toFixed(4));
      ui.track.setAttribute("aria-valuenow", String(frame));
      ui.track.setAttribute("aria-valuetext", `Frame ${frame} of ${c.N}`);
      c.ticks.forEach((tick, k) => tick.classList.toggle("on", frame >= c.qs[k].reveal));
    }
    if (!c.qs.length) {
      if (shown.q !== -2) { shown.q = -2; ui.type.textContent = ""; ui.q.textContent = ""; ui.a.textContent = ""; }
      return;
    }
    // an answered question stays for a moment, then the next one takes over
    let k = c.qs.findIndex((t) => frame < t.reveal + LINGER);
    if (k < 0) k = c.qs.length - 1;
    if (k !== shown.q) showQuestion(c, k);
    const t = c.qs[k];
    const answered = frame >= t.reveal;
    if (answered !== shown.answered) {
      const unlocked = answered && shown.answered === false;
      shown.answered = answered;
      shown.left = null;
      lower.classList.toggle("answered", answered);
      c.ticks.forEach((tick, j) => tick.classList.toggle("now", j === k));
      if (answered) fill(ui.a, t.a, c.people);
      else waiting(t);
      if (unlocked) {
        c.card.classList.remove("hit");
        void c.card.offsetWidth;        // restart the flash on the clip
        c.card.classList.add("hit");
      }
    }
    if (!answered) {
      // the countdown: frames to go, and a ring that fills since the question came up
      const left = t.reveal - frame;
      if (left !== shown.left) {
        shown.left = left;
        const from = k ? c.qs[k - 1].reveal : c.clip.frames[0];
        const done = t.reveal > from ? Math.max(0, Math.min(1, (frame - from) / (t.reveal - from))) : 1;
        ui.left.textContent = `${left} ${left === 1 ? "frame" : "frames"} to go`;
        ui.arc.style.strokeDashoffset = (ARC * (1 - done)).toFixed(2);
      }
    }
  }

  // The answer box while the answer is still locked.
  function waiting(t) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "wait-ring");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const cls of ["wait-rail", "wait-arc"]) {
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
    ui.left = el("b", { class: "wait-n" }, `${t.reveal} frames to go`);
    ui.a.textContent = "";
    ui.a.append(svg, el("span", {}, `The answer unlocks at frame ${t.reveal}`), " ", ui.left);
  }

  // ---- turning ----

  // The clip at the front is on its last frame: turn the ring after a pause.
  // The pause is shorter when the last answer has been on screen for a while already.
  function schedule() {
    clearTimeout(holdTimer);
    if (!running()) return;
    const c = clips[front];
    const lastReveal = Math.max(c.clip.frames[0], ...c.qs.map((t) => t.reveal));
    const seen = ((c.clip.frames[c.N - 1] - lastReveal) / c.fps) * 1000;
    holdTimer = setTimeout(() => { if (running() && !(drag && drag.moved)) goTo(target + 1); }, Math.max(900, HOLD - seen));
  }

  // A browser that refuses to start a muted video (a phone that saves power) gets the play button instead.
  function start(video) {
    video.play().catch((err) => {
      if (err && err.name === "NotAllowedError" && playing) setPlaying(false);
    });
  }
  const near = (c) => {
    let by = c.i - front;
    by -= clips.length * Math.round(by / clips.length);
    return Math.abs(by) <= G.reach;
  };

  // Moves a clip to one of its frames. Frames that were on their way before the jump must not count.
  function jump(c, idx) {
    c.idx = idx;
    c.seeking = true;
    clearTimeout(c.seekTimer);
    c.seekTimer = setTimeout(() => { c.seeking = false; }, 600);
    try { c.video.currentTime = idx ? (idx + 0.5) / c.fps : 0; } catch (e) { c.seeking = false; }
  }

  function setFront(i) {
    clearTimeout(holdTimer);
    const before = clips[front];
    front = i;
    const c = clips[i];
    clips.forEach((o) => { o.card.classList.toggle("is-front", o === c); o.video.loop = o !== c; });
    // the clip that leaves the front stands on its last frame: it starts again and loops
    if (before !== c && before.video.duration && before.video.currentTime > before.video.duration - 0.1) jump(before, 0);
    jump(c, 0);
    sync();
    update();
  }

  function goTo(t) {
    target = t;
    if (lessMotion.matches) { angle = t; vel = 0; }
    const i = mod(t, clips.length);
    if (i !== front) setFront(i);
    else if (clips[front].video.ended) schedule();
    wake();
  }

  // Videos play only while the teaser is on screen and not paused.
  function sync() {
    const run = running();
    for (const c of clips) {
      if (!run || !near(c)) c.video.pause();
      else if (c.video.paused && !(c.i === front && c.video.ended)) start(c.video);
    }
    if (run && clips[front].video.ended) schedule();
    if (!run) clearTimeout(holdTimer);
    wake();
  }

  function setPlaying(on) {
    playing = on;
    root.classList.toggle("paused", !on);
    ui.toggle.setAttribute("aria-label", on ? "Pause the clips" : "Play the clips");
    const c = clips[front];
    if (on && c.video.ended) { c.idx = 0; c.video.currentTime = 0; }
    sync();
  }

  function loop(now) {
    raf = 0;
    if (!onScreen || document.hidden) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    if (!(drag && drag.moved)) {
      // a spring pulls the ring to its target
      vel += ((target - angle) * 26 - vel * 9.6) * dt;
      angle += vel * dt;
      if (Math.abs(target - angle) < 0.0004 && Math.abs(vel) < 0.002) { angle = target; vel = 0; }
    }
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 4);
    applyScrub();
    place(now);
    update();
    if (++glowTick % 4 === 0) paintGlow();
    raf = requestAnimationFrame(loop);
  }

  // The video follows the bar at most once per drawn frame.
  function applyScrub() {
    if (!scrub || scrub.done === scrub.idx) return;
    scrub.done = scrub.idx;
    jump(clips[front], scrub.idx);
  }

  // Each new picture is laid over the last one thinly, so the light changes softly when the ring turns.
  function paintGlow() {
    const v = clips[front].video;
    if (v.readyState < 2) return;
    try {
      glowInk.globalAlpha = glow.dataset.lit ? 0.2 : 1;
      glowInk.drawImage(v, 0, 0, glow.width, glow.height);
      glow.dataset.lit = "1";
    } catch (e) { /* a browser that will not draw this video gets no glow */ }
  }
  function wake() { if (!raf && clips.length) { lastTime = performance.now(); raf = requestAnimationFrame(loop); } }

  // ---- input ----

  function touched() { root.classList.add("touched"); }

  function bind() {
    ring.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      drag = { id: e.pointerId, x0: e.clientX, a0: angle, moved: false, lastX: e.clientX, lastT: e.timeStamp, v: 0, card: e.target.closest(".card") };
    });
    ring.addEventListener("pointermove", (e) => {
      const box = ring.getBoundingClientRect();
      pointer.tx = e.pointerType === "mouse" ? Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width) * 2 - 1)) : 0;
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0;
      if (!drag.moved) {
        if (Math.abs(dx) < 6) return;
        drag.moved = true;
        drag.x0 = e.clientX;
        drag.a0 = angle;
        ring.setPointerCapture(e.pointerId);
        ring.classList.add("dragging");
        clearTimeout(holdTimer);
        touched();
        return;
      }
      angle = drag.a0 - dx / G.step;
      const dt = Math.max(1, e.timeStamp - drag.lastT) / 1000;
      drag.v = 0.6 * drag.v + 0.4 * (-(e.clientX - drag.lastX) / G.step / dt);
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
    });
    const release = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      ring.classList.remove("dragging");
      if (d.moved) {
        // a quick drag carries the ring further
        const stale = e.timeStamp - d.lastT > 90;
        const v = stale ? 0 : Math.max(-9, Math.min(9, d.v));
        vel = v;
        goTo(Math.round(angle + v * 0.16));
      } else if (d.card && e.type === "pointerup") {
        const i = clips.findIndex((c) => c.card === d.card);
        let by = i - mod(target, clips.length);
        by -= clips.length * Math.round(by / clips.length);
        if (by) { touched(); goTo(target + by); }
        else setPlaying(!playing);      // a click on the clip at the front pauses and plays
      }
    };
    ring.addEventListener("pointerup", release);
    ring.addEventListener("pointercancel", release);
    ring.addEventListener("pointerleave", () => { pointer.tx = 0; });
    ring.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { touched(); goTo(target - 1); }
      else if (e.key === "ArrowRight") { touched(); goTo(target + 1); }
      else if (e.key === " ") setPlaying(!playing);
      else return;
      e.preventDefault();
    });
    // the bar of the clip at the front can be dragged to any frame
    const scrubTo = (e) => {
      const box = ui.track.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
      scrub.idx = Math.round(p * (clips[front].N - 1));
    };
    ui.track.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      scrub = { id: e.pointerId, idx: 0, done: -1 };
      clearTimeout(holdTimer);
      clips[front].video.pause();
      ui.track.setPointerCapture(e.pointerId);
      root.classList.add("scrubbing");
      touched();
      scrubTo(e);
      wake();
    });
    ui.track.addEventListener("pointermove", (e) => { if (scrub && e.pointerId === scrub.id) scrubTo(e); });
    const endScrub = (e) => {
      if (!scrub || e.pointerId !== scrub.id) return;
      applyScrub();
      scrub = null;
      root.classList.remove("scrubbing");
      sync();
    };
    ui.track.addEventListener("pointerup", endScrub);
    ui.track.addEventListener("pointercancel", endScrub);
    ui.track.addEventListener("keydown", (e) => {
      const c = clips[front];
      const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
      let to;
      if (by) to = indexOf(c) + by;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = c.N - 1;
      else return;
      e.preventDefault();
      clearTimeout(holdTimer);
      touched();
      jump(c, Math.max(0, Math.min(c.N - 1, to)));
      wake();
    });

    $("[data-act=prev]").addEventListener("click", () => { touched(); goTo(target - 1); });
    $("[data-act=next]").addEventListener("click", () => { touched(); goTo(target + 1); });
    ui.toggle.addEventListener("click", () => setPlaying(!playing));

    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { measure(); sync(); }, 120);
    });
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }, { threshold: 0.1 }).observe(root);
    document.addEventListener("visibilitychange", sync);
  }

  async function main() {
    const data = window.W3GAZE_CLIPS || await (await fetch(DATA)).json();
    if (!data.clips || !data.clips.length) throw new Error("no clips");
    // a page without the section of the full clips: the clip label has nowhere to lead
    if (!document.getElementById("clips")) {
      const label = el("span", { class: "lower-clip" });
      ui.clip.replaceWith(label);
      ui.clip = label;
    }
    build(data);
    measure();
    bind();
    const loading = $(".ring-loading");
    if (loading) loading.remove();
    root.classList.toggle("paused", !playing);
    if (!playing) ui.toggle.setAttribute("aria-label", "Play the clips");
    // the ring swings in from the side
    if (!lessMotion.matches) angle = -0.85;
    setFront(0);
    place(performance.now());
    requestAnimationFrame(() => root.classList.add("ready"));
  }

  main().catch(() => {
    // without the clips there is no teaser: the page goes on with the figure below
    const section = root.closest(".teaser");
    if (section) section.hidden = true;
  });
})();
