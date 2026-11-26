"use strict";
// UI: canvas setup, integer scaling, text helpers, fades, full screens (title / options).
// Dialogue, HUD, bubbles, cards and pause arrive in build step 2.

const FONT = '"Pixelify Sans","Courier New",monospace';
const COL = {
  ink: "#FBF1DE", cream: "#F3E0BF", blue: "#7DB8FF", paleBlue: "#CFE8FF", teal: "#A6C8CA", sand: "#E6C79B",
  night: "14,17,38", panel: "30,24,22", select: "38,88,196", border: "#CFA67A",
};

const UI = {
  S: 1,                 // device pixels per world pixel (integer whenever the window is big enough)
  fade: { a: 0, to: 0, speed: 1.6 },
  menu: 0,              // selected row on the current screen
  menuRects: [],        // hit boxes of the rows drawn this frame (world units), for the mouse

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
    this.cv.addEventListener("mousedown", (e) => { Input.mouse = pos(e); Input.click = pos(e); Input.gesture(); });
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

  fadeTo(a, speed = 1.6) { this.fade.to = a; this.fade.speed = speed; },
  fadeDone() { return Math.abs(this.fade.a - this.fade.to) < 0.001; },
  update(dt) {
    const f = this.fade; f.a += clamp(f.to - f.a, -f.speed * dt, f.speed * dt);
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
  // When UI.audit is an array, text() records its box and colour instead of drawing (contrast test in tests/smoke.mjs).
  audit: null,
  text(t, x, y, o = {}) {
    const u = this.u;
    if (this.audit) {
      const w = this.measure(t, o.size || 8, o), al = o.align || "left";
      this.audit.push({ t, x: al === "center" ? x - w / 2 : al === "right" ? x - w : x, y, w, h: (o.size || 8) * 1.15, color: o.color || COL.ink, alpha: o.alpha ?? 1 });
      return;
    } u.font = this.font(o.size || 8, o); u.fillStyle = o.color || COL.ink; u.textAlign = o.align || "left";
    u.globalAlpha = o.alpha ?? 1; u.fillText(t, x, y); u.globalAlpha = 1;
  },
  measure(t, size, o = {}) { this.u.font = this.font(size, o); return this.u.measureText(t).width; },
  panel(x, y, w, h, alpha = 0.82, r = 4) { this.u.fillStyle = `rgba(${COL.night},${alpha})`; this.rr(x, y, w, h, r); this.u.fill(); },
  drawFade() { if (this.fade.a > 0.005) { this.u.fillStyle = `rgba(8,10,24,${this.fade.a})`; this.u.fillRect(0, 0, VW, VH); } },

  // Rows the mouse can hover/click; returns the row index under the mouse or -1.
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

  // ---------- screens ----------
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
    rows.forEach((r, i) => this.drawRow(i, 110, 86 + i * 26, 352, 20, r[0], r[1]));
    this.text(E.optionsHint, VW / 2, VH - 26, { size: 7, align: "center", color: COL.teal });
  },
};
