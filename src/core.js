"use strict";
// Core: constants, helpers, settings, asset loader, input.

const VW = 572, VH = 322;          // visible world window (internal pixels)
const WORLD_W = 966;               // every scene background is 966 x 322
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const Q = new URLSearchParams(location.search);

// ---------- settings ----------
const Settings = {
  reduce: Q.get("reduce") === "1",
  subs: true,
  fast: Q.get("fast") === "1",
  vol: { music: 0.7, sfx: 0.8 },
};

// ---------- assets ----------
const SPRITE_SETS = ["room", "hall", "work", "cafe"];
const SCENE_IMAGES = { room: "R01_room", hall: "H01_hallway", work: "T01_workshop", cafe: "C01_cafeteria" };
const PORTRAITS = ["portrait_neutral", "portrait_soft", "portrait_tense"];

const Assets = {
  img: {}, total: 0, done: 0,
  manifest() {
    const m = {};
    for (const [k, f] of Object.entries(SCENE_IMAGES)) m["bg/" + k] = `assets/scenes/${f}.png`;
    for (const set of SPRITE_SETS) for (const name of Object.keys(SPR[set])) m[set + "/" + name] = `assets/sprites/${set}/${name}.png`;
    for (const p of PORTRAITS) m[p] = `assets/portraits/${p}.png`;
    return m;
  },
  load(map, onProgress) {
    const entries = Object.entries(map);
    this.total = entries.length; this.done = 0;
    return Promise.all(entries.map(([k, url]) => new Promise((res) => {
      const im = new Image();
      const finish = () => { this.done++; if (onProgress) onProgress(this.done / this.total); res(); };
      im.onload = () => { this.img[k] = im; finish(); };
      im.onerror = () => { console.warn("missing asset", url); finish(); };
      im.src = url;
    })));
  },
  bg(scene) { return this.img["bg/" + scene]; },
  spr(set, name) { return this.img[set + "/" + name]; },
};

// Pixelify Sans comes from Google Fonts; canvas text needs it loaded before drawing. Falls back to monospace offline.
function loadFonts(timeoutMs = 3000) {
  if (!document.fonts || !document.fonts.load) return Promise.resolve(false);
  const want = Promise.all(['400 16px "Pixelify Sans"', '600 16px "Pixelify Sans"'].map((f) => document.fonts.load(f)))
    .then((r) => r.every((x) => x.length > 0)).catch(() => false);
  const timeout = new Promise((res) => setTimeout(() => res(false), timeoutMs));
  return Promise.race([want, timeout]);
}

// ---------- input ----------
// `just` holds keys pressed since the last frame and is cleared at the end of every frame.
// Whoever reacts to a press calls Input.consume() so nothing else sees it in the same frame
// (this is the guard against the E that closes a dialogue also triggering a hotspot).
const Input = {
  down: new Set(), just: new Set(), click: null, mouse: { x: -1, y: -1 }, mouseMoved: false, mouseDown: false,
  isDown(...ks) { return ks.some((k) => this.down.has(k)); },
  was(...ks) { return ks.some((k) => this.just.has(k)); },
  confirm() { return this.was("e", "enter", " "); },
  consume() { this.just.clear(); this.click = null; },
  endFrame() { this.just.clear(); this.click = null; this.mouseMoved = false; },
  onGesture: [],     // callbacks for the first user gesture (audio context unlock in step 8)
  gesture() { for (const f of this.onGesture) f(); },
};
const normKey = (e) => { const k = e.key.toLowerCase(); return k === "esc" ? "escape" : k === "spacebar" ? " " : k; };
addEventListener("keydown", (e) => {
  const k = normKey(e);
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k)) e.preventDefault();
  if (!e.repeat) Input.just.add(k);
  Input.down.add(k);
  Input.gesture();
});
addEventListener("keyup", (e) => { Input.down.delete(normKey(e)); });
addEventListener("blur", () => { Input.down.clear(); Input.mouseDown = false; });

// ---------- game clock ----------
// Advances only while the game is running (not paused), so scripted waits freeze with the pause menu.
const Clock = {
  t: 0, timers: [],
  wait(sec) { return new Promise((res) => this.timers.push({ at: this.t + sec, res })); },
  update(dt) {
    this.t += dt;
    const due = this.timers.filter((w) => w.at <= this.t);
    if (due.length) { this.timers = this.timers.filter((w) => w.at > this.t); due.forEach((w) => w.res()); }
  },
  reset() { this.t = 0; this.timers = []; },
};
