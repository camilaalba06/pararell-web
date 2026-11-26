"use strict";
const SPEAKER_COLOR = { "Lucía": "#FBF1DE", Valeria: "#F0B7A4", Mateo: "#A6C8CA", "Julián": "#B5C4A5", "Profesor Ríos": "#E6C79B", Compañera: "#C9D6B8", "Compañera de mesa": "#C9D6B8", Nota: "#F3E0BF", Tablero: "#F3E0BF" };
const BAR_COLOR = { sensorial: "#E6C79B", cognitiva: "#A6C8CA", emocional: "#F0B7A4", comunicativa: "#B5C4A5", social: "#CFA67A" };
const FONT = '"Pixelify Sans","Courier New",monospace';

const UI = {
  S: 1, dpr: 1, fade: { a: 0, to: 0, speed: 1.6 }, dlg: null, choice: null, bubbles: [], caps: [], prompt: null,
  cardText: "", cardA: 0, cardTo: 0, hud: false, hint: null, screen: null, menu: 0, confirm: false, sumPage: 0, sumT: 0, shake: 0,

  init() {
    this.world = document.getElementById("world"); this.cv = document.getElementById("ui");
    this.wctx = this.world.getContext("2d"); this.u = this.cv.getContext("2d");
    this.world.width = VW; this.world.height = VH; this.wctx.imageSmoothingEnabled = false;
    this.stage = document.getElementById("stage");
    addEventListener("resize", () => this.resize()); this.resize();
    const pos = (e) => { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / this.S, y: (e.clientY - r.top) / this.S }; };
    this.cv.addEventListener("mousemove", (e) => { Input.mouse = pos(e); });
    this.cv.addEventListener("mousedown", (e) => { Input.mouse = pos(e); Input.click = pos(e); if (window.Audio2) Audio2.unlock(); });
  },
  resize() {
    const raw = Math.min(innerWidth / VW, innerHeight / VH);
    this.S = raw >= 1 ? Math.floor(raw) : Math.max(0.5, raw);
    this.dpr = window.devicePixelRatio || 1;
    this.stage.style.width = VW * this.S + "px"; this.stage.style.height = VH * this.S + "px";
    this.cv.width = Math.round(VW * this.S * this.dpr); this.cv.height = Math.round(VH * this.S * this.dpr);
  },

  // ---------- dialogue API (promises) ----------
  say(who, text, kind = "say") {
    return new Promise((res) => {
      const portrait = who === "Lucía" ? (kind === "think" ? (State.g > 65 ? "portrait_tense" : "portrait_soft") : (State.g > 65 ? "portrait_tense" : "portrait_neutral")) : null;
      this.dlg = { who, text, kind, chars: 0, done: false, res, portrait, cps: Q.get("fast") ? 900 : kind === "think" ? 26 : 52, blink: 0 };
    });
  },
  choose(opts) {
    return new Promise((res) => { this.choice = { opts, i: 0, res, t: 0 }; });
  },
  bubble(x, y, text, life = 2.6, color = "#FBF1DE", w = 96) { this.bubbles.push({ x, y, text, life, t: 0, color, w }); },
  caption(text) { if (!text) return; this.caps.push({ text, t: 0 }); if (this.caps.length > 2) this.caps.shift(); },
  card(text) { this.cardText = text; this.cardTo = 1; },
  cardOff() { this.cardTo = 0; },
  fadeTo(a, speed = 1.6) { this.fade.to = a; this.fade.speed = speed; },

  // ---------- update ----------
  update(dt) {
    this.fade.a += clamp(this.fade.to - this.fade.a, -this.fade.speed * dt, this.fade.speed * dt);
    this.cardA += clamp(this.cardTo - this.cardA, -2 * dt, 2 * dt);
    if (State.empPulse > 0) State.empPulse = Math.max(0, State.empPulse - dt * 1.4);
    State.toasts.forEach((t) => (t.t += dt)); State.toasts = State.toasts.filter((t) => t.t < 2.4);
    this.bubbles.forEach((b) => (b.t += dt)); this.bubbles = this.bubbles.filter((b) => b.t < b.life);
    this.caps.forEach((c) => (c.t += dt)); this.caps = this.caps.filter((c) => c.t < 2);
    this.sumT += dt;
    const confirmKeys = Input.was("e", "enter", " ") || (Input.click != null);
    if (this.dlg) {
      const d = this.dlg; d.blink += dt;
      if (!d.done) { d.chars += d.cps * dt; if (d.chars >= d.text.length) { d.chars = d.text.length; d.done = true; } }
      if (confirmKeys) {
        if (!d.done) { d.chars = d.text.length; d.done = true; }
        else { this.dlg = null; d.res(); Audio2.sfx("blip", 0.5); }
      }
    } else if (this.choice) {
      const c = this.choice; c.t += dt; const n = c.opts.length;
      if (Input.was("arrowup", "w")) c.i = (c.i + n - 1) % n;
      if (Input.was("arrowdown", "s")) c.i = (c.i + 1) % n;
      for (let k = 0; k < n; k++) if (Input.was(String(k + 1))) { c.i = k; this.pickChoice(); return; }
      if (Input.click) { const k = this.choiceAt(Input.click); if (k >= 0) { c.i = k; this.pickChoice(); return; } }
      if (Input.was("e", "enter", " ")) this.pickChoice();
    }
  },
  pickChoice() { const c = this.choice; this.choice = null; Audio2.sfx("blip"); c.res(c.i); },
  choiceAt(p) { const c = this.choice; if (!c) return -1; const r = this.choiceRects(); for (let i = 0; i < r.length; i++) if (p.x >= r[i].x && p.x <= r[i].x + r[i].w && p.y >= r[i].y && p.y <= r[i].y + r[i].h) return i; return -1; },
  choiceRects() {
    const n = this.choice.opts.length, w = 230, h = 17, x = (VW - w) / 2, y0 = VH - 20 - n * (h + 3);
    return this.choice.opts.map((_, i) => ({ x, y: y0 + i * (h + 3), w, h }));
  },

  // ---------- drawing helpers ----------
  begin() { const u = this.u; u.setTransform(this.S * this.dpr, 0, 0, this.S * this.dpr, 0, 0); u.clearRect(0, 0, VW, VH); u.textBaseline = "top"; u.imageSmoothingEnabled = false; },
  rr(x, y, w, h, r = 3) { const u = this.u; u.beginPath(); u.moveTo(x + r, y); u.arcTo(x + w, y, x + w, y + h, r); u.arcTo(x + w, y + h, x, y + h, r); u.arcTo(x, y + h, x, y, r); u.arcTo(x, y, x + w, y, r); u.closePath(); },
  text(t, x, y, o = {}) { const u = this.u; u.font = `${o.italic ? "italic " : ""}${o.bold ? "600 " : ""}${o.size || 8}px ${FONT}`; u.fillStyle = o.color || "#FBF1DE"; u.textAlign = o.align || "left"; u.globalAlpha = o.alpha ?? 1; u.fillText(t, x, y); u.globalAlpha = 1; },
  wrap(t, maxW, size, o = {}) {
    const u = this.u; u.font = `${o.italic ? "italic " : ""}${size}px ${FONT}`;
    const words = t.split(" "), lines = []; let cur = "";
    for (const w of words) { const test = cur ? cur + " " + w : w; if (u.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
    if (cur) lines.push(cur); return lines;
  },
  wtext(t, wx, wy, camX, o = {}) { this.text(t, wx - camX, wy, o); },

  draw(sceneInfo) {
    this.begin(); const u = this.u;
    if (this.screen) { this.drawScreen(); this.drawFade(); return; }
    if (this.hud) this.drawHUD();
    this.drawBubbles(sceneInfo.camX);
    if (this.prompt && !this.dlg && !this.choice) this.drawPrompt(sceneInfo.camX);
    if (this.hint && !this.dlg && !this.choice) this.drawHint();
    this.drawCaps();
    if (this.choice) this.drawChoice();
    if (this.dlg) this.drawDialogue();
    this.drawFade();
    if (this.cardA > 0.01) { u.fillStyle = `rgba(14,17,38,${this.cardA})`; u.fillRect(0, 0, VW, VH); this.text(this.cardText, VW / 2, VH / 2 - 8, { size: 22, align: "center", alpha: this.cardA, color: "#FBF1DE" }); }
  },
  drawFade() { if (this.fade.a > 0.005) { this.u.fillStyle = `rgba(8,10,24,${this.fade.a})`; this.u.fillRect(0, 0, VW, VH); } },
  drawHUD() {
    const u = this.u, x = 8, w = 92;
    this.text(ES.ui.empathy, x, 6, { size: 7, color: "#CFE8FF" });
    u.fillStyle = "rgba(14,17,38,.7)"; this.rr(x, 15, w, 5, 2); u.fill();
    u.fillStyle = "#7DB8FF"; if (State.empathy > 0) { this.rr(x, 15, Math.max(3, w * State.empathy / 100), 5, 2); u.fill(); }
    if (State.empPulse > 0) { u.strokeStyle = `rgba(207,232,255,${State.empPulse})`; u.lineWidth = 1.5; this.rr(x - 1, 14, w + 2, 7, 3); u.stroke(); }
    this.text(ES.ui.lucia, x, 25, { size: 7, color: "#F3E0BF" });
    const g = State.g / 100, col = g < 0.5 ? mix("#8BA58A", "#E6C79B", g * 2) : mix("#E6C79B", "#B8625A", (g - 0.5) * 2);
    u.fillStyle = "rgba(14,17,38,.7)"; this.rr(x, 34, w, 5, 2); u.fill();
    u.fillStyle = col; if (State.g > 0.5) { this.rr(x, 34, Math.max(3, w * g), 5, 2); u.fill(); }
    if (Audio2.muffled) this.text("♪ " + ES.ui.headphones, x, 43, { size: 6.5, color: "#A6C8CA" });
    // specific bars appear for a moment, only when relevant
    State.toasts.slice(-2).forEach((t, i) => {
      const a = t.t < 0.2 ? t.t / 0.2 : t.t > 1.9 ? Math.max(0, (2.4 - t.t) / 0.5) : 1; const y = 6 + i * 13;
      u.globalAlpha = a; u.fillStyle = "rgba(14,17,38,.78)"; this.rr(108, y, 104, 11, 3); u.fill();
      u.fillStyle = BAR_COLOR[t.bar]; u.beginPath(); u.arc(115, y + 5.5, 3, 0, 6.28); u.fill();
      this.text(ES.ui.bars[t.bar] + (t.dir > 0 ? "  ▲" : "  ▼"), 122, y + 1.5, { size: 7 }); u.globalAlpha = 1;
    });
  },
  drawBubbles(camX) {
    const u = this.u;
    for (const b of this.bubbles) {
      const lines = this.wrap(b.text, b.w, 7.5), h = lines.length * 9 + 6, w = Math.min(b.w, Math.max(...lines.map((l) => { u.font = `7.5px ${FONT}`; return u.measureText(l).width; }))) + 10;
      const a = b.t < 0.15 ? b.t / 0.15 : b.t > b.life - 0.3 ? Math.max(0, (b.life - b.t) / 0.3) : 1;
      let bx = clamp(b.x - camX - w / 2, 4, VW - w - 4), by = clamp(b.y - h - 6, 4, VH - 90);
      u.globalAlpha = a; u.fillStyle = "rgba(251,241,222,.95)"; this.rr(bx, by, w, h, 3); u.fill();
      u.beginPath(); const tx = clamp(b.x - camX, bx + 6, bx + w - 6); u.moveTo(tx - 3, by + h); u.lineTo(tx, by + h + 4); u.lineTo(tx + 3, by + h); u.fill();
      lines.forEach((l, i) => this.text(l, bx + 5, by + 3 + i * 9, { size: 7.5, color: "#3A2926" })); u.globalAlpha = 1;
    }
  },
  drawPrompt(camX) {
    const p = this.prompt, x = p.x - camX, y = p.y, u = this.u, bob = Math.sin(performance.now() / 260) * 1.5;
    u.fillStyle = "rgba(14,17,38,.85)"; this.rr(x - 6, y + bob - 6, 12, 12, 3); u.fill(); u.strokeStyle = "#CFE8FF"; u.lineWidth = 0.8; u.stroke();
    this.text(p.key || "E", x, y + bob - 4, { size: 8, align: "center", bold: true });
    if (p.label) { const w = (p.label.length * 4.4) + 8; u.fillStyle = "rgba(14,17,38,.8)"; this.rr(x - w / 2, y + bob - 20, w, 11, 3); u.fill(); this.text(p.label, x, y + bob - 19, { size: 7, align: "center" }); }
  },
  drawHint() { const t = this.hint; const w = t.length * 4.4 + 14; const u = this.u; u.fillStyle = "rgba(14,17,38,.8)"; this.rr((VW - w) / 2, VH - 24, w, 15, 4); u.fill(); this.text(t, VW / 2, VH - 21, { size: 8, align: "center" }); },
  drawCaps() { this.caps.forEach((c, i) => { const w = c.text.length * 4.2 + 12, a = Math.min(1, (2 - c.t) * 2); this.u.globalAlpha = a; this.u.fillStyle = "rgba(14,17,38,.75)"; this.rr((VW - w) / 2, 8 + i * 13, w, 11, 3); this.u.fill(); this.text(c.text, VW / 2, 9.5 + i * 13, { size: 7, align: "center", color: "#A6C8CA" }); this.u.globalAlpha = 1; }); },
  drawChoice() {
    const rs = this.choiceRects(), c = this.choice, u = this.u;
    rs.forEach((r, i) => {
      const sel = i === c.i; u.fillStyle = sel ? "rgba(63,134,255,.92)" : "rgba(30,24,22,.88)"; this.rr(r.x, r.y, r.w, r.h, 3); u.fill();
      u.strokeStyle = sel ? "#CFE8FF" : "#CFA67A"; u.lineWidth = 0.8; u.stroke();
      this.text(`${i + 1}  ${c.opts[i]}`, r.x + 8, r.y + 4, { size: 8.5, bold: sel });
    });
  },
  drawDialogue() {
    const d = this.dlg, u = this.u, think = d.kind === "think", x = 8, y = VH - 76, w = VW - 16, h = 68;
    u.fillStyle = think ? "rgba(14,17,38,.9)" : "rgba(30,24,22,.9)"; this.rr(x, y, w, h, 4); u.fill();
    u.strokeStyle = think ? "#3F86FF" : "#CFA67A"; u.lineWidth = 1; this.rr(x, y, w, h, 4); u.stroke();
    const who = think ? "Lucía (interior)" : d.who; const nm = SPEAKER_COLOR[d.who] || "#FBF1DE";
    const nw = who.length * 4.6 + 14; u.fillStyle = think ? "#232B5E" : "#5A3E34"; this.rr(x + 8, y - 8, nw, 12, 3); u.fill();
    this.text(who, x + 15, y - 6.5, { size: 7.5, color: think ? "#7DB8FF" : nm, bold: true });
    let tx = x + 10;
    if (d.portrait && Assets.img[d.portrait]) { const im = Assets.img[d.portrait]; u.drawImage(im, x + 8, y + 8, im.width, im.height); tx = x + 8 + im.width + 8; }
    const lines = this.wrap(d.text, w - (tx - x) - 12, 9, { italic: think }), shown = d.text.slice(0, Math.floor(d.chars));
    let used = 0;
    lines.forEach((l, i) => { const seg = shown.slice(used, used + l.length + 1).trimEnd(); used += l.length + 1; this.text(seg, tx, y + 10 + i * 12, { size: 9, italic: think, color: think ? "#CFE8FF" : "#FBF1DE" }); });
    if (d.done && Math.floor(d.blink * 2.5) % 2 === 0) this.text("▼", x + w - 14, y + h - 13, { size: 8, color: think ? "#7DB8FF" : "#CFA67A" });
  },

  // ---------- full screens (title / options / pause / summary) ----------
  drawScreen() {
    const u = this.u, s = this.screen, E = ES.ui;
    if (s === "title" || s === "options") {
      u.fillStyle = "rgba(14,17,38,.55)"; u.fillRect(0, 0, VW, VH);
      if (s === "title") {
        this.text(E.title, VW / 2, 54, { size: 40, align: "center", bold: true, color: "#FBF1DE" });
        this.text(E.subtitle, VW / 2, 98, { size: 15, align: "center", color: "#7DB8FF" });
        this.text(E.tagline, VW / 2, 122, { size: 8.5, align: "center", color: "#F3E0BF" });
        this.drawMenu([E.start, E.options], 158);
        this.text(E.warning, VW / 2, VH - 38, { size: 7.5, align: "center", color: "#E6C79B" });
        this.text(E.controls, VW / 2, VH - 24, { size: 7, align: "center", color: "#A6C8CA" });
      } else {
        this.text(E.options, VW / 2, 40, { size: 20, align: "center", bold: true });
        const rows = [[E.reduce, Settings.reduce ? E.on : E.off], [E.subs, Settings.subs ? E.on : E.off], [E.music, Math.round(Audio2.vol.music * 100) + " %"], [E.sfx, Math.round(Audio2.vol.sfx * 100) + " %"], [E.back, ""]];
        rows.forEach((r, i) => { const y = 86 + i * 26, sel = i === this.menu; u.fillStyle = sel ? "rgba(63,134,255,.9)" : "rgba(30,24,22,.8)"; this.rr(110, y, 352, 20, 4); u.fill(); this.text(r[0], 122, y + 5, { size: 9 }); this.text(r[1], 450, y + 5, { size: 9, align: "right", color: "#CFE8FF" }); });
        this.text("← → cambiar · ↑ ↓ elegir · E aceptar", VW / 2, VH - 24, { size: 7, align: "center", color: "#A6C8CA" });
      }
    } else if (s === "pause") {
      u.fillStyle = "rgba(14,17,38,.78)"; u.fillRect(0, 0, VW, VH);
      if (this.confirm) { this.text(E.confirmQuit, VW / 2, 110, { size: 10, align: "center" }); this.drawMenu([E.quit, E.keep], 150); }
      else { this.text(E.pause, VW / 2, 60, { size: 24, align: "center", bold: true }); this.drawMenu([E.resume, E.options, E.toMenu], 110); }
    } else if (s === "summary") this.drawSummary();
  },
  drawMenu(items, y0) { items.forEach((t, i) => { const y = y0 + i * 26, sel = i === this.menu; this.u.fillStyle = sel ? "rgba(63,134,255,.9)" : "rgba(30,24,22,.8)"; this.rr(VW / 2 - 90, y, 180, 20, 4); this.u.fill(); this.text(t, VW / 2, y + 5, { size: 10, align: "center", bold: sel }); }); },
  drawSummary() {
    const u = this.u, S = ES.sum; u.fillStyle = "rgb(14,17,38)"; u.fillRect(0, 0, VW, VH);
    u.fillStyle = "rgba(35,43,94,.55)"; u.fillRect(0, 0, VW, VH);
    if (this.sumPage === 0) {
      this.text(S.title, VW / 2, 12, { size: 20, align: "center", bold: true });
      Object.keys(ES.ui.bars).forEach((b, i) => {
        const y = 46 + i * 50, appear = clamp((this.sumT - 0.6 - i * 0.9) / 0.8, 0, 1); if (appear <= 0) return;
        const r = State.raised[b], lvl = r < 20 ? 0 : r < 38 ? 1 : 2, fill = clamp(r / 70, 0.06, 1);
        u.globalAlpha = appear; this.text(ES.ui.bars[b], 40, y, { size: 10, bold: true, color: BAR_COLOR[b] });
        u.fillStyle = "rgba(251,241,222,.12)"; this.rr(140, y + 3, 392, 7, 3); u.fill(); u.fillStyle = BAR_COLOR[b]; this.rr(140, y + 3, Math.max(4, 392 * fill * appear), 7, 3); u.fill();
        const lines = this.wrap(S.bars[b][lvl], 492, 8.5); lines.forEach((l, k) => this.text(l, 40, y + 16 + k * 10.5, { size: 8.5, color: "#F3E0BF" })); u.globalAlpha = 1;
      });
      if (this.sumT > 6) this.text("E ▼", VW - 20, VH - 16, { size: 8, align: "right", color: "#7DB8FF" });
    } else {
      this.text(S.noticed, VW / 2, 24, { size: 14, align: "center", bold: true, color: "#7DB8FF" });
      [S.clues.replace("{n}", State.clues.size), S.misses, S.worked.replace("{x}", State.worked)].forEach((t, i) => this.text(t, VW / 2, 62 + i * 18, { size: 9.5, align: "center", alpha: clamp((this.sumT - 0.4 - i * 0.7) / 0.7, 0, 1) }));
      const a = clamp((this.sumT - 3.2) / 1.2, 0, 1);
      this.wrap(S.close1, 440, 10).forEach((l, i) => this.text(l, VW / 2, 140 + i * 14, { size: 10, align: "center", alpha: a, color: "#F3E0BF" }));
      this.wrap(S.close2, 440, 10).forEach((l, i) => this.text(l, VW / 2, 190 + i * 14, { size: 10, align: "center", alpha: clamp((this.sumT - 5.2) / 1.2, 0, 1), color: "#CFE8FF", italic: true }));
      if (this.sumT > 7) { u.fillStyle = "rgba(63,134,255,.9)"; this.rr(VW / 2 - 80, 262, 160, 20, 4); u.fill(); this.text(S.again, VW / 2, 267, { size: 10, align: "center", bold: true }); }
    }
  },
};
function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b);
  return "#" + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, "0")).join("");
}
