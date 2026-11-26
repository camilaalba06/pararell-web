"use strict";
// UI: canvas setup, integer scaling, text helpers, HUD, dialogue, choices, the gap, bubbles,
// cards, fades and the full screens (title / options / pause). Everything is drawn on the #ui canvas
// in world units (572 x 322) scaled by UI.S, so text stays crisp.

const FONT = '"Pixelify Sans","Courier New",monospace';
// Pixelify Sans turns "fl" / "fi" into a ligature that reads as an "A" ("flechas" -> "Aechas").
// A zero-width non-joiner between the letters keeps them apart; applied only when drawing/measuring.
const noLig = (t) => t.replace(/f(?=[fil])/g, "f‌");
const COL = {
  ink: "#FBF1DE", cream: "#F3E0BF", blue: "#7DB8FF", paleBlue: "#CFE8FF", teal: "#A6C8CA", sand: "#E6C79B",
  night: "14,17,38", panel: "30,24,22", select: "38,88,196", border: "#CFA67A",
  innerBg: "22,29,68", innerBorder: "#3F86FF", bubbleBg: "251,241,222", bubbleInk: "#3A2926",
};
const SPEAKER_COLOR = { lucia: "#FBF1DE", valeria: "#F0B7A4", mateo: "#A6C8CA", julian: "#B5C4A5", prof: "#E6C79B", curiosa: "#C9D6B8", taza: "#C9D6B8", note: "#F3E0BF" };
const BAR_COLOR = { sensorial: "#E6C79B", cognitiva: "#A6C8CA", emocional: "#F0B7A4", comunicativa: "#B5C4A5", social: "#CFA67A" };

const UI = {
  S: 1,                 // device pixels per world pixel (integer whenever the window is big enough)
  fade: { a: 0, to: 0, speed: 1.6, res: null },
  menu: 0,              // selected row on the current full screen
  menuRects: [],        // hit boxes of the rows drawn this frame (world units), for the mouse
  hud: false,
  dlg: null, choice: null, gapB: null, cardB: null, bubbles: [], caps: [], hint: null,
  audit: null,          // when an array, text() records boxes instead of drawing (contrast test)
  log: [],              // what was shown, in order ({ kind, scene, text }); read by the tests through window.G
  note(kind, text) { this.log.push({ kind, scene: Scene.id, text }); if (this.log.length > 400) this.log.shift(); },

  init() {
    this.stage = document.getElementById("stage");
    this.world = document.getElementById("world"); this.cv = document.getElementById("ui");
    this.wctx = this.world.getContext("2d"); this.u = this.cv.getContext("2d");
    this.world.width = VW; this.world.height = VH;
    this.wctx.imageSmoothingEnabled = false;
    addEventListener("resize", () => this.resize());
    this.resize();
    const pos = (e) => { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; };
    this.cv.addEventListener("mousemove", (e) => { Input.mouse = pos(e); Input.mouseMoved = true; });
    this.cv.addEventListener("mousedown", (e) => { Input.mouse = pos(e); Input.click = pos(e); Input.mouseDown = true; Input.gesture(); });
    addEventListener("mouseup", () => { Input.mouseDown = false; });
  },

  // Scale is computed in device pixels so world pixels stay square on 125 % / 150 % Windows displays too.
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const raw = Math.min(innerWidth * dpr / VW, innerHeight * dpr / VH);
    this.S = raw >= 1 ? Math.floor(raw) : raw;
    const cssW = VW * this.S / dpr, cssH = VH * this.S / dpr;
    Object.assign(this.stage.style, {
      width: cssW + "px", height: cssH + "px",
      left: Math.round((innerWidth - cssW) / 2) + "px", top: Math.round((innerHeight - cssH) / 2) + "px",
    });
    this.cv.width = Math.round(VW * this.S); this.cv.height = Math.round(VH * this.S);
  },

  reset() {
    this.dlg = this.choice = this.gapB = this.cardB = null; this.bubbles = []; this.hint = null; this.noticeB = null;
    this.hud = false;
  },
  // True while something on screen is waiting for the player or playing; the world must not take input.
  blocking() { return !!(this.dlg || this.choice || this.gapB || this.cardB); },

  // ---------- script API (all return promises) ----------
  cps(kind) {
    if (Settings.fast) return TUNING.ui.fastCps;
    return kind === "think" ? TUNING.ui.thinkCps : TUNING.ui.cps;
  },
  // o.auto = seconds: the line closes by itself after it finishes typing and ignores input (missed opportunities)
  say(who, text, o = {}) { return this.openDialogue(who, text, "say", o); },
  think(text, o = {}) { return this.openDialogue("lucia", text, "think", o); },
  openDialogue(who, text, kind, o) {
    this.note(kind, text);
    return new Promise((res) => { this.dlg = { who, text, kind, chars: 0, done: false, t: 0, auto: o.auto || 0, held: 0, res }; });
  },
  // Accepts a key of ES.names ("valeria") or a display name ("Valeria", from ES.room.phoneChat)
  speakerKey(who) { return ES.names[who] ? who : Object.keys(ES.names).find((k) => ES.names[k] === who) || who; },
  notice(text) { this.noticeB = { text, t: 0 }; },
  caption(text) { this.caps = this.caps.filter((c) => c.text !== text); this.caps.push({ text, t: 0 }); if (this.caps.length > 2) this.caps.shift(); },
  // opts: array of labels; anchor: optional {x, y} world point the options appear above (decision points)
  choose(opts, anchor = null) {
    this.note("choose", opts.join(" | "));
    return new Promise((res) => { this.choice = { opts, i: 0, res, anchor }; });
  },
  // The gap: the inner line appears slowly in a blue-tinted bubble, then the outer line in a normal bubble.
  // anchor = {x, y}: world point above Lucía's head.
  gap(inner, outer, anchor, o = {}) {
    this.note("gap", inner);
    return new Promise((res) => {
      this.gapB = { inner, outer, anchor, phase: "inner", chars: 0, outChars: 0, t: 0, auto: o.auto || 0, res };
    });
  },
  // NPC chatter: floating bubble above a world point, does not block.
  bubble(x, y, text, life = TUNING.ui.bubbleSeconds) { this.bubbles.push({ x, y, text, life, t: 0 }); },
  card(text) { return new Promise((res) => { this.cardB = { text, t: 0, res }; }); },
  fadeTo(a, speed = 1.6) { this.fade.to = a; this.fade.speed = speed; },
  // Fade the screen to `to` (0 clear, 1 black) over `sec` seconds of game time.
  fadeOut(sec = 0.6) { return this.fadeOver(1, sec); },
  fadeIn(sec = 0.6) { return this.fadeOver(0, sec); },
  fadeOver(to, sec) {
    const f = this.fade; if (f.res) f.res();
    f.to = to; f.speed = Math.max(Math.abs(to - f.a), 0.001) / Math.max(sec, 0.001);
    return new Promise((res) => { f.res = res; });
  },
  fadeDone() { return Math.abs(this.fade.a - this.fade.to) < 0.001; },

  // ---------- update (only while the game runs; pause freezes all of this) ----------
  update(dt) {
    const f = this.fade; f.a += clamp(f.to - f.a, -f.speed * dt, f.speed * dt);
    if (f.res && this.fadeDone()) { const r = f.res; f.res = null; r(); }
    this.bubbles.forEach((b) => (b.t += dt)); this.bubbles = this.bubbles.filter((b) => b.t < b.life);
    this.caps.forEach((c) => (c.t += dt)); this.caps = this.caps.filter((c) => c.t < 2.6);
    if (this.noticeB) { this.noticeB.t += dt; if (this.noticeB.t > 2.6) this.noticeB = null; }
    this.updateCard(dt);
    // Whatever consumes a confirm here calls Input.consume(), so the same E never reaches the world
    // (the E that closes the last line of a dialogue must not also trigger a hotspot).
    if (this.cardB) return;
    if (this.gapB) this.updateGap(dt);
    else if (this.choice) this.updateChoice();
    else if (this.dlg) this.updateDialogue(dt);
  },
  confirmPressed() { return Input.confirm() || Input.click != null; },
  updateDialogue(dt) {
    const d = this.dlg; d.t += dt;
    if (!d.done) { d.chars += this.cps(d.kind) * dt; if (d.chars >= d.text.length) { d.chars = d.text.length; d.done = true; } }
    if (d.auto) {
      if (d.done) d.held += dt;
      if (d.held >= d.auto) { this.dlg = null; d.res(); }
      return;
    }
    if (!this.confirmPressed()) return;
    Input.consume();
    if (!d.done) { d.chars = d.text.length; d.done = true; return; }
    this.dlg = null; Sound.sfx("blip"); d.res();
  },
  updateChoice() {
    const c = this.choice, n = c.opts.length;
    if (Input.was("arrowup", "w")) c.i = (c.i + n - 1) % n;
    if (Input.was("arrowdown", "s")) c.i = (c.i + 1) % n;
    if (Input.mouseMoved) { const k = this.choiceAt(Input.mouse); if (k >= 0) c.i = k; }
    let pick = -1;
    for (let k = 0; k < n; k++) if (Input.was(String(k + 1))) pick = k;
    if (Input.click) { const k = this.choiceAt(Input.click); if (k >= 0) pick = k; }
    else if (Input.confirm()) pick = c.i;
    Input.consume();   // a choice on screen owns all input, including stray clicks
    if (pick < 0) return;
    this.choice = null; Sound.sfx("blip"); c.res(pick);
  },
  updateGap(dt) {
    const g = this.gapB, cps = Settings.fast ? TUNING.ui.fastCps : TUNING.ui.gapInnerCps;
    g.t += dt;
    if (g.phase === "inner") {
      g.chars += cps * dt;
      if (g.chars >= g.inner.length) { g.chars = g.inner.length; g.phase = "pause"; g.t = 0; }
    } else if (g.phase === "pause") {
      if (g.t >= (Settings.fast ? 0.05 : TUNING.ui.gapPause)) { g.phase = "outer"; g.t = 0; }
    } else if (g.phase === "outer") {
      g.outChars = Math.min(g.outer.length, g.outChars + this.cps("say") * dt);
      if (g.outChars >= g.outer.length) { g.phase = "done"; g.t = 0; }
    }
    if (g.auto) {
      if (g.phase === "done" && g.t >= g.auto) { this.gapB = null; g.res(); }
      return;
    }
    if (!this.confirmPressed()) return;
    Input.consume();
    if (g.phase === "inner") { g.chars = g.inner.length; g.phase = "pause"; g.t = 0; }
    else if (g.phase === "pause" || g.phase === "outer") { g.phase = "done"; g.outChars = g.outer.length; }
    else { this.gapB = null; Sound.sfx("blip"); g.res(); }
  },
  updateCard(dt) {
    const c = this.cardB; if (!c) return;
    c.t += dt;
    const T = TUNING.ui, total = T.cardFade * 2 + T.cardHold;
    if (c.t >= total) { this.cardB = null; c.res(); }
  },

  // ---------- drawing helpers (UI canvas, world units) ----------
  begin() {
    const u = this.u; u.setTransform(this.S, 0, 0, this.S, 0, 0); u.clearRect(0, 0, VW, VH);
    u.textBaseline = "top"; this.menuRects = [];
  },
  rr(x, y, w, h, r = 3) {
    const u = this.u; u.beginPath(); u.moveTo(x + r, y); u.arcTo(x + w, y, x + w, y + h, r); u.arcTo(x + w, y + h, x, y + h, r);
    u.arcTo(x, y + h, x, y, r); u.arcTo(x, y, x + w, y, r); u.closePath();
  },
  font(size, o = {}) { return `${o.italic ? "italic " : ""}${o.bold ? "600 " : "400 "}${size}px ${FONT}`; },
  text(t, x, y, o = {}) {
    const u = this.u;
    if (this.audit) {
      if (o.occluded) return;
      const w = this.measure(t, o.size || 8, o), al = o.align || "left";
      this.audit.push({ t, x: al === "center" ? x - w / 2 : al === "right" ? x - w : x, y, w, h: (o.size || 8) * 1.15, color: o.color || COL.ink, alpha: (o.alpha ?? 1) * u.globalAlpha, bg: o.outline || null });
      return;
    }
    const ga = u.globalAlpha;
    u.font = this.font(o.size || 8, o); u.fillStyle = o.color || COL.ink; u.textAlign = o.align || "left";
    u.globalAlpha = ga * (o.alpha ?? 1);
    // o.outline: a dark halo so text floating over busy art keeps its contrast (The Noise)
    if (o.outline) { u.strokeStyle = o.outline; u.lineWidth = o.outlineW || 2.2; u.lineJoin = "round"; u.strokeText(noLig(t), x, y); }
    u.fillText(noLig(t), x, y); u.globalAlpha = ga;
  },
  measure(t, size, o = {}) { this.u.font = this.font(size, o); return this.u.measureText(noLig(t)).width; },
  wrap(t, maxW, size, o = {}) {
    const words = t.split(" "), lines = []; let cur = "";
    for (const w of words) {
      const test = cur ? cur + " " + w : w;
      if (this.measure(test, size, o) > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  },
  // Draws the first `shown` characters of a wrapped text, line by line (typewriter).
  typeLines(lines, shown, x, y, lh, o) {
    let used = 0;
    lines.forEach((l, i) => {
      const n = clamp(shown - used, 0, l.length);
      if (n > 0) this.text(l.slice(0, n), x, y + i * lh, o);
      used += l.length + 1;
    });
  },
  panel(x, y, w, h, alpha = 0.82, r = 4) { this.u.fillStyle = `rgba(${COL.night},${alpha})`; this.rr(x, y, w, h, r); this.u.fill(); },
  drawFade() { if (this.fade.a > 0.005) { this.u.fillStyle = `rgba(8,10,24,${this.fade.a})`; this.u.fillRect(0, 0, VW, VH); } },

  rowAt(p) {
    for (let i = 0; i < this.menuRects.length; i++) { const r = this.menuRects[i]; if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return i; }
    return -1;
  },
  drawRow(i, x, y, w, h, label, value) {
    const sel = i === this.menu, u = this.u;
    u.fillStyle = sel ? `rgba(${COL.select},.96)` : `rgba(${COL.panel},.85)`; this.rr(x, y, w, h, 4); u.fill();
    u.strokeStyle = sel ? COL.paleBlue : COL.border; u.lineWidth = 0.8; u.stroke();
    if (value === undefined) this.text(label, x + w / 2, y + 5, { size: 10, align: "center", bold: sel });
    else { this.text(label, x + 12, y + 5, { size: 9, bold: sel }); this.text(value, x + w - 12, y + 5, { size: 9, align: "right", color: COL.paleBlue }); }
    this.menuRects[i] = { x, y, w, h };
  },

  // ---------- in-game layer ----------
  draw(camX) {
    if (this.hud) { this.drawHUD(); this.drawToasts(); }
    this.drawBubbles(camX);
    if (this.gapB) this.drawGap(camX);
    if (this.choice) this.drawChoice(camX);
    if (this.dlg) this.drawDialogue();
    const P = Scene.prompt;
    if (P && !G.busy && !this.blocking()) this.drawPrompt(P.x - camX, P.py, esText(P.label));
    if (this.hint && !this.blocking()) this.drawHint(this.hint);
    Breath.draw(this);
    this.drawCaps();
    if (this.noticeB) {
      const n = this.noticeB, a = Math.min(1, (2.6 - n.t) * 2), w = this.measure(n.text, 8.5) + 22;
      this.u.globalAlpha = a; this.panel((VW - w) / 2, VH - 106, w, 18, 0.92, 4);
      this.u.strokeStyle = COL.border; this.u.lineWidth = 0.8; this.rr((VW - w) / 2, VH - 106, w, 18, 4); this.u.stroke();
      this.text(n.text, VW / 2, VH - 101.5, { size: 8.5, align: "center", color: COL.cream }); this.u.globalAlpha = 1;
    }
  },
  // Hotspot prompt: an "E" key bubble with the hotspot's name above it.
  drawPrompt(x, y, label) {
    const u = this.u, bob = Settings.reduce ? 0 : Math.round(Math.sin(performance.now() / 300) * 1.5);
    y += bob;
    this.panel(x - 7, y - 7, 14, 14, 0.9, 3); u.strokeStyle = COL.paleBlue; u.lineWidth = 0.8; this.rr(x - 7, y - 7, 14, 14, 3); u.stroke();
    this.text(ES.ui.interact, x, y - 4.5, { size: 8.5, align: "center", bold: true });
    if (label) { const w = this.measure(label, 7.5) + 12; this.panel(x - w / 2, y - 23, w, 13, 0.9, 3); this.text(label, x, y - 21, { size: 7.5, align: "center", color: COL.cream }); }
  },
  drawKeyPrompt(x, y, label) {
    const w = this.measure(label, 8, { bold: true }) + 14;
    this.panel(x - w / 2, y - 7, w, 15, 0.9, 3);
    this.u.strokeStyle = COL.paleBlue; this.u.lineWidth = 0.8; this.rr(x - w / 2, y - 7, w, 15, 3); this.u.stroke();
    this.text(label, x, y - 4, { size: 8, align: "center", bold: true });
  },
  drawHint(t) {
    const w = this.measure(t, 8.5, { bold: true }) + 20;
    this.panel((VW - w) / 2, VH - 28, w, 17, 0.9, 4);
    this.text(t, VW / 2, VH - 24, { size: 8.5, align: "center", bold: true, color: COL.paleBlue });
  },
  drawCaps() {
    if (!Settings.subs) return;
    this.caps.forEach((c, i) => {
      const a = Math.min(1, (2.6 - c.t) * 2), w = this.measure(c.text, 7.5) + 14, y = 8 + i * 15;
      this.u.globalAlpha = a; this.panel((VW - w) / 2, y, w, 13, 0.88, 3);
      this.text(c.text, VW / 2, y + 2.5, { size: 7.5, align: "center", color: COL.teal }); this.u.globalAlpha = 1;
    });
  },

  drawHUD() {
    const u = this.u, x = 6, y = 6, w = 104, bw = 92, E = ES.ui;
    this.panel(x, y, w, State.headphones && !(Scene.def && Scene.def.inner) ? 54 : 44, 0.8);
    // Empatía: only goes up, pulses with no text (design rule 6)
    this.text(E.empathy, x + 6, y + 3, { size: 7, color: COL.paleBlue });
    this.meter(x + 6, y + 14, bw, 5, State.empathy / 100, COL.blue);
    if (State.empPulse > 0) {
      const a = State.empPulse / TUNING.ui.empathyPulse;
      u.strokeStyle = `rgba(207,232,255,${0.9 * a})`; u.lineWidth = 1.2; this.rr(x + 4.5, y + 12.5, bw + 3, 8, 3); u.stroke();
    }
    this.text(E.lucia, x + 6, y + 24, { size: 7, color: COL.cream });
    const g = State.g / 100, col = g < 0.5 ? mix("#8BA58A", "#E6C79B", g * 2) : mix("#E6C79B", "#C46A5E", (g - 0.5) * 2);
    this.meter(x + 6, y + 35, bw, 5, g, col);
    if (State.headphones && !(Scene.def && Scene.def.inner)) this.text("♪ " + E.headphones, x + 6, y + 44, { size: 7, color: COL.teal });
  },
  meter(x, y, w, h, frac, color) {
    const u = this.u;
    u.fillStyle = "rgba(251,241,222,.16)"; this.rr(x, y, w, h, 2); u.fill();
    if (frac > 0.005) { u.fillStyle = color; this.rr(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, 2); u.fill(); }
  },
  // Specific bars appear for a moment with icon, name, level and direction (never colour alone).
  drawToasts() {
    const u = this.u, dur = TUNING.ui.toastSeconds;
    State.toasts.slice(-3).forEach((t, i) => {
      const a = t.t < 0.2 ? t.t / 0.2 : t.t > dur - 0.4 ? Math.max(0, (dur - t.t) / 0.4) : 1;
      const x = 116, y = 6 + i * 16, w = 138;
      u.globalAlpha = a;
      this.panel(x, y, w, 14, 0.85, 3);
      this.icon(t.bar, x + 8, y + 7, BAR_COLOR[t.bar]);
      this.text(ES.ui.bars[t.bar], x + 16, y + 3, { size: 7, color: COL.ink });
      this.meter(x + 76, y + 5, 40, 4, State.bars[t.bar] / 100, BAR_COLOR[t.bar]);
      this.text(t.dir > 0 ? "▲" : "▼", x + w - 8, y + 3, { size: 7, align: "center", color: COL.ink });
      u.globalAlpha = 1;
    });
  },
  // Small pixel icons, centred on (cx, cy), about 8 px.
  icon(bar, cx, cy, color) {
    const u = this.u; u.fillStyle = color; u.strokeStyle = color; u.lineWidth = 1;
    if (bar === "sensorial") {          // sound waves
      u.fillRect(cx - 3, cy - 1, 2, 2);
      u.beginPath(); u.arc(cx - 2, cy, 3, -0.9, 0.9); u.stroke();
      u.beginPath(); u.arc(cx - 2, cy, 5.5, -0.8, 0.8); u.stroke();
    } else if (bar === "cognitiva") {   // list of instructions
      for (let k = 0; k < 3; k++) { u.fillRect(cx - 4, cy - 3.5 + k * 3, 1.5, 1.5); u.fillRect(cx - 1.5, cy - 3.5 + k * 3, 5.5, 1.5); }
    } else if (bar === "emocional") {   // heart
      u.beginPath(); u.arc(cx - 1.8, cy - 1, 2, Math.PI, 0); u.arc(cx + 1.8, cy - 1, 2, Math.PI, 0);
      u.lineTo(cx, cy + 3.5); u.closePath(); u.fill();
    } else if (bar === "comunicativa") { // speech bubble
      this.rr(cx - 4, cy - 3.5, 8, 5.5, 1.5); u.fill();
      u.beginPath(); u.moveTo(cx - 2, cy + 1.5); u.lineTo(cx - 3, cy + 4); u.lineTo(cx, cy + 1.5); u.fill();
    } else if (bar === "social") {      // two people
      for (const dx of [-2.2, 2.2]) { u.beginPath(); u.arc(cx + dx, cy - 2, 1.6, 0, 6.29); u.fill(); u.fillRect(cx + dx - 2, cy + 0.5, 4, 3); }
    }
  },

  drawBubbles(camX) {
    // Crowd chatter overlaps on purpose ("se superponen y no se leen completos"). A bubble covered by a
    // later one is marked as occluded so the contrast audit only judges text that is actually visible.
    const rects = this.bubbles.map((b) => this.bubbleRect(b.x - camX, b.y, b.text, 110, false));
    const hit = (p, q) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
    this.bubbles.forEach((b, i) => {
      const a = b.t < 0.15 ? b.t / 0.15 : b.t > b.life - 0.3 ? Math.max(0, (b.life - b.t) / 0.3) : 1;
      const covered = rects.slice(i + 1).some((r) => hit(rects[i], r));
      this.u.globalAlpha = a;
      this.speechBubble(b.x - camX, b.y, b.text, b.text.length, 110, false, undefined, covered);
      this.u.globalAlpha = 1;
    });
  },
  bubbleRect(sx, sy, text, maxW, inner, bottomOverride) {
    const size = 7.5, lh = 9, o = { italic: inner };
    const lines = this.wrap(text, maxW, size, o);
    const w = Math.max(...lines.map((l) => this.measure(l, size, o))) + 12, h = lines.length * lh + 7;
    const bottom = bottomOverride ?? sy - 6;
    return { x: clamp(sx - w / 2, 4, VW - w - 4), y: clamp(bottom - h, 4, VH - h - 4), w, h, lines };
  },
  // Bubble with its tail pointing at (sx, sy) in screen space; returns its top y.
  speechBubble(sx, sy, text, shown, maxW, inner, bottomOverride, covered = false) {
    const u = this.u, size = 7.5, lh = 9;
    const { x: bx, y: by, w, h, lines } = this.bubbleRect(sx, sy, text, maxW, inner, bottomOverride);
    u.fillStyle = inner ? `rgba(${COL.innerBg},.95)` : `rgba(${COL.bubbleBg},.97)`;
    this.rr(bx, by, w, h, 4); u.fill();
    if (inner) { u.strokeStyle = COL.innerBorder; u.lineWidth = 0.8; u.stroke(); }
    const tx = clamp(sx, bx + 7, bx + w - 7);
    if (inner) { // thought dots instead of a pointed tail
      u.fillStyle = `rgba(${COL.innerBg},.95)`;
      u.beginPath(); u.arc(tx, by + h + 3, 2, 0, 6.29); u.fill(); u.beginPath(); u.arc(tx + 2, by + h + 7, 1.2, 0, 6.29); u.fill();
    } else if (bottomOverride === undefined) {
      u.beginPath(); u.moveTo(tx - 3, by + h); u.lineTo(tx, by + h + 4); u.lineTo(tx + 3, by + h); u.fill();
    }
    this.typeLines(lines, shown, bx + 6, by + 4, lh, { size, italic: inner, color: inner ? COL.paleBlue : COL.bubbleInk, occluded: covered });
    return by;
  },
  drawGap(camX) {
    const g = this.gapB, sx = g.anchor.x - camX, sy = g.anchor.y;
    // outer bubble sits right above Lucía; the inner one stacks above the space reserved for it
    const outerLines = this.wrap(g.outer, 150, 7.5), outerH = outerLines.length * 9 + 7;
    const outerTop = sy - 6 - outerH;
    if (g.phase === "outer" || g.phase === "done") this.speechBubble(sx, sy, g.outer, Math.floor(g.outChars), 150, false);
    this.speechBubble(sx, sy, g.inner, Math.floor(g.chars), 170, true, outerTop - 10);
    if (g.phase === "done" && !g.auto) { this.panel(VW - 24, VH - 19, 16, 14, 0.85, 3); this.advanceMark(VW - 19, VH - 16, false, true); }
  },
  // Blinks at 1.25 Hz (well under the 3 flashes/s limit); steady when it sits on its own tile or effects are reduced.
  advanceMark(x, y, inner, steady = false) {
    const on = steady || Settings.reduce || this.audit || Math.floor(performance.now() / 400) % 2 === 0;
    if (on) this.text("▼", x, y, { size: 8, color: inner ? COL.blue : COL.border });
  },

  choiceRects() {
    const c = this.choice, n = c.opts.length, h = 17, gap = 3;
    const w = Math.max(200, ...c.opts.map((t, i) => this.measure(`${i + 1}  ${t}`, 8.5, { bold: true }) + 24));
    let x = (VW - w) / 2, y0 = VH - 14 - n * (h + gap);
    if (c.anchor) {
      x = clamp(c.anchor.x - this.camX - w / 2, 6, VW - w - 6);
      y0 = clamp(c.anchor.y - 10 - n * (h + gap), 52, VH - 14 - n * (h + gap));
    }
    return c.opts.map((_, i) => ({ x, y: y0 + i * (h + gap), w, h }));
  },
  choiceAt(p) {
    const r = this.choiceRects();
    for (let i = 0; i < r.length; i++) if (p.x >= r[i].x && p.x <= r[i].x + r[i].w && p.y >= r[i].y && p.y <= r[i].y + r[i].h) return i;
    return -1;
  },
  drawChoice() {
    const u = this.u, c = this.choice;
    this.choiceRects().forEach((r, i) => {
      const sel = i === c.i;
      u.fillStyle = sel ? `rgba(${COL.select},.96)` : `rgba(${COL.panel},.92)`; this.rr(r.x, r.y, r.w, r.h, 3); u.fill();
      u.strokeStyle = sel ? COL.paleBlue : COL.border; u.lineWidth = 0.8; u.stroke();
      this.text(`${i + 1}  ${c.opts[i]}`, r.x + 8, r.y + 4, { size: 8.5, bold: sel });
    });
  },

  drawDialogue() {
    const d = this.dlg, u = this.u, think = d.kind === "think", x = 8, y = VH - 74, w = VW - 16, h = 66;
    u.fillStyle = think ? `rgba(${COL.innerBg},.95)` : `rgba(${COL.panel},.93)`; this.rr(x, y, w, h, 4); u.fill();
    u.strokeStyle = think ? COL.innerBorder : COL.border; u.lineWidth = 1; u.stroke();
    const name = think ? ES.names.luciaInner : (ES.names[this.speakerKey(d.who)] || d.who);
    const nw = this.measure(name, 7.5, { bold: true }) + 14;
    u.fillStyle = think ? "#232B5E" : "#4A3229"; this.rr(x + 8, y - 8, nw, 12, 3); u.fill();
    this.text(name, x + 15, y - 6.5, { size: 7.5, bold: true, color: think ? COL.blue : (SPEAKER_COLOR[this.speakerKey(d.who)] || COL.ink) });
    let tx = x + 12;
    const portrait = this.portraitFor(d);
    if (portrait) { u.drawImage(portrait, x + 8, y + 6); tx = x + 8 + portrait.width + 10; }
    const o = { size: 9, italic: think, color: think ? COL.paleBlue : COL.ink };
    this.typeLines(this.wrap(d.text, x + w - tx - 14, 9, o), Math.floor(d.chars), tx, y + 11, 12, o);
    if (d.done && !d.auto) this.advanceMark(x + w - 14, y + h - 13, think);
  },
  portraitFor(d) {
    if (this.speakerKey(d.who) !== "lucia") return null;
    const key = d.kind === "think" ? "portrait_soft" : State.g > TUNING.ui.portraitTenseAbove ? "portrait_tense" : "portrait_neutral";
    return Assets.img[key] || null;
  },

  drawCard() {
    const c = this.cardB, T = TUNING.ui, u = this.u;
    const a = c.t < T.cardFade ? c.t / T.cardFade : c.t > T.cardFade + T.cardHold ? Math.max(0, (T.cardFade * 2 + T.cardHold - c.t) / T.cardFade) : 1;
    u.fillStyle = `rgba(${COL.night},${a})`; u.fillRect(0, 0, VW, VH);
    if (c.text) { u.globalAlpha = a; this.text(c.text, VW / 2, VH / 2 - 11, { size: 22, align: "center", color: COL.ink }); u.globalAlpha = 1; }
  },

  // ---------- full screens ----------
  drawTitle(items) {
    const u = this.u, E = ES.ui;
    u.fillStyle = `rgba(${COL.night},.58)`; u.fillRect(0, 0, VW, VH);
    // darker panel behind the title block keeps the blue subtitle and the tagline above 4.5:1 over the bright wall
    const tw = this.measure(E.tagline, 8.5) + 40;
    this.panel((VW - tw) / 2, 42, tw, 94, 0.55, 6);
    this.text(E.title, VW / 2, 50, { size: 40, align: "center", bold: true });
    this.text(E.subtitle, VW / 2, 96, { size: 15, align: "center", color: COL.blue });
    this.text(E.tagline, VW / 2, 121, { size: 8.5, align: "center", color: COL.cream });
    items.forEach((t, i) => this.drawRow(i, VW / 2 - 90, 152 + i * 26, 180, 20, t));
    // content warning and controls sit on a solid panel so they stay readable over any background
    const ww = Math.max(this.measure(E.warning, 7.5), this.measure(E.controls, 7)) + 24;
    this.panel((VW - ww) / 2, VH - 46, ww, 34, 0.9);
    this.text(E.warning, VW / 2, VH - 41, { size: 7.5, align: "center", color: COL.sand });
    this.text(E.controls, VW / 2, VH - 26, { size: 7, align: "center", color: COL.teal });
  },
  drawOptions(rows) {
    const u = this.u, E = ES.ui;
    u.fillStyle = `rgba(${COL.night},.82)`; u.fillRect(0, 0, VW, VH);
    this.text(E.options, VW / 2, 40, { size: 20, align: "center", bold: true });
    rows.forEach((r, i) => this.drawRow(i, 110, 74 + i * 26, 352, 20, r[0], r[1]));
    this.text(E.optionsHint, VW / 2, VH - 26, { size: 7, align: "center", color: COL.teal });
  },
  drawControls() {
    const u = this.u, E = ES.ui, list = E.controlsList, x = 96, w = VW - 192, rh = 19;
    u.fillStyle = `rgba(${COL.night},.86)`; u.fillRect(0, 0, VW, VH);
    this.text(E.controlsTitle, VW / 2, 26, { size: 20, align: "center", bold: true });
    this.panel(x, 58, w, list.length * rh + 10, 0.9, 5);
    list.forEach(([action, keys], i) => {
      const y = 64 + i * rh;
      if (i > 0) { u.fillStyle = "rgba(251,241,222,.12)"; u.fillRect(x + 10, y - 2, w - 20, 1); }
      this.text(action, x + 14, y + 3, { size: 9, color: COL.cream });
      this.text(keys, x + w - 14, y + 3, { size: 9, align: "right", color: COL.paleBlue, bold: true });
    });
    this.drawRow(0, VW / 2 - 90, VH - 34, 180, 20, E.back);
  },
  drawPause(confirm) {
    const u = this.u, E = ES.ui;
    u.fillStyle = `rgba(${COL.night},.8)`; u.fillRect(0, 0, VW, VH);
    if (confirm) {
      this.text(E.confirmQuit, VW / 2, 110, { size: 10, align: "center" });
      [E.quit, E.keep].forEach((t, i) => this.drawRow(i, VW / 2 - 90, 146 + i * 26, 180, 20, t));
    } else {
      this.text(E.pause, VW / 2, 60, { size: 24, align: "center", bold: true });
      [E.resume, E.options, E.controlsTitle, E.toMenu].forEach((t, i) => this.drawRow(i, VW / 2 - 90, 104 + i * 26, 180, 20, t));
    }
  },
};

function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b);
  return "#" + A.map((v, i) => Math.round(lerp(v, B[i], clamp(t, 0, 1))).toString(16).padStart(2, "0")).join("");
}
