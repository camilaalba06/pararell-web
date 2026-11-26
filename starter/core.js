"use strict";
// ---------- constants & helpers ----------
const VW = 572, VH = 322;                       // visible world window (internal pixels)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const Q = new URLSearchParams(location.search);

// ---------- assets ----------
const Assets = {
  img: {},
  load(map) {
    return Promise.all(Object.entries(map).map(([k, u]) => new Promise((res) => {
      const i = new Image();
      i.onload = () => { this.img[k] = i; res(); };
      i.onerror = () => { console.warn("missing asset", u); res(); };
      i.src = u;
    })));
  },
  spr(sc, name) { return this.img[sc + "/" + name]; },
};

// ---------- input ----------
const Input = {
  down: new Set(), just: new Set(), click: null, mouse: { x: 0, y: 0 },
  isDown(...ks) { return ks.some((k) => this.down.has(k)); },
  was(...ks) { return ks.some((k) => this.just.has(k)); },
};
addEventListener("keydown", (e) => {
  let k = e.key.toLowerCase();
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k)) e.preventDefault();
  if (k === "esc") k = "escape";
  if (!e.repeat) Input.just.add(k);
  Input.down.add(k);
  if (window.Audio2) Audio2.unlock();
});
addEventListener("keyup", (e) => { Input.down.delete(e.key.toLowerCase()); });
addEventListener("blur", () => Input.down.clear());

// ---------- game state ----------
const BARS = ["sensorial", "cognitiva", "emocional", "comunicativa", "social"];
const State = {
  reset() {
    this.g = 0;                                           // general bar: Lucía's state (always visible)
    this.bars = {}; this.raised = {};
    BARS.forEach((b) => { this.bars[b] = 0; this.raised[b] = 0; });
    this.empathy = 0;                                     // visible, only goes up, never punishes
    this.empPulse = 0;
    this.clues = new Set(); this.misses = 0; this.worked = 0; this.flags = {};
    this.toasts = [];
    this.nodded = false;
  },
  bump(bar, amt) {
    if (bar === "sensorial" && amt > 0 && window.Audio2 && Audio2.muffled) amt *= 0.5;   // headphones help
    this.bars[bar] = clamp(this.bars[bar] + amt, 0, 100);
    if (amt > 0) this.raised[bar] += amt;
    this.g = clamp(this.g + amt * 0.55, 0, 100);
    if (Math.abs(amt) >= 4) this.toasts.push({ bar, dir: amt > 0 ? 1 : -1, t: 0 });
  },
  relieveGeneral(n) { this.g = clamp(this.g - n, 0, 100); },
  addEmpathy(n) {
    const before = this.empathy;
    this.empathy = clamp(this.empathy + n, 0, 100);
    if (this.empathy > before) { this.empPulse = 1; if (window.Audio2) Audio2.sfx("chime"); }
  },
};
State.reset();

// ---------- settings ----------
const Settings = {
  reduce: Q.get("reduce") === "1",
  subs: true,
};

// ---------- particles ----------
const FX = {
  parts: [],
  clear() { this.parts.length = 0; },
  spawn(kind, n, x0, x1, y0, y1) {
    for (let i = 0; i < n; i++) {
      const p = { kind, x: rnd(x0, x1), y: rnd(y0, y1), t: rnd(0, 6), life: rnd(5, 10), ph: rnd(0, 6.28) };
      if (kind === "dust") { p.vx = rnd(-3, 3); p.vy = rnd(-1.5, 2); p.s = rnd(1, 2); }
      if (kind === "spark") { p.vx = rnd(-14, 14); p.vy = rnd(-14, 14); p.s = rnd(1, 2); p.life = rnd(2, 5); }
      if (kind === "note") { p.vx = rnd(-4, 4); p.vy = rnd(-14, -8); p.s = 2; p.life = rnd(2.5, 4); p.t = 0; }
      this.parts.push(p);
    }
  },
  update(dt, wrapX0, wrapX1, wrapY0, wrapY1) {
    for (const p of this.parts) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === "dust" || p.kind === "spark") {
        if (p.x < wrapX0) p.x = wrapX1; if (p.x > wrapX1) p.x = wrapX0;
        if (p.y < wrapY0) p.y = wrapY1; if (p.y > wrapY1) p.y = wrapY0;
      }
    }
    this.parts = this.parts.filter((p) => !(p.kind === "note" && p.t > p.life));
  },
  draw(ctx, camX) {
    for (const p of this.parts) {
      const tw = 0.5 + 0.5 * Math.sin(p.t * 1.7 + p.ph);
      const sx = Math.round(p.x - camX), sy = Math.round(p.y);
      if (p.kind === "dust") { ctx.fillStyle = `rgba(255,244,210,${0.15 + 0.35 * tw})`; ctx.fillRect(sx, sy, p.s, p.s); }
      else if (p.kind === "spark") { ctx.fillStyle = `rgba(125,184,255,${0.25 + 0.6 * tw})`; ctx.fillRect(sx, sy, p.s, p.s); }
      else if (p.kind === "note") {
        const a = 1 - p.t / p.life; ctx.fillStyle = `rgba(207,232,255,${a})`;
        ctx.fillRect(sx, sy, 3, 3); ctx.fillRect(sx + 3, sy - 6, 1, 7); ctx.fillRect(sx + 3, sy - 6, 3, 1);
      }
    }
  },
};
