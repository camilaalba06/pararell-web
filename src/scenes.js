"use strict";
// Scene runner and the script vocabulary. Layout lives in data/scenes.js, beats in src/scripts.js.

const CANCEL = { cancelled: true };            // thrown inside a script whose scene has been left
const esText = (path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), ES);

const Scene = {
  id: null, def: null, lucia: null, npcs: {}, hot: [], hooks: {},
  epoch: 0,             // increases on every load; scripts from an older epoch stop at their next await
  t: 0,                 // seconds in this scene (game time)
  prompt: null,         // nearest hotspot in range, shown as the "E" bubble
  frozen: false,        // missed opportunities: no input at all, not even the headphones
  waiter: null,         // { test, res }: a script waiting for the player to do something
  runs: {},             // hotspot activations, for tests

  load(id) {
    const def = SCENES[id];
    if (!def) throw new Error("unknown scene " + id);
    this.epoch++; G.busy = false; this.frozen = false; this.waiter = null;
    UI.reset(); UI.hud = true; Breath.stop();
    this.id = id; this.def = def; this.t = 0; this.local = {}; this.prompt = null;
    this.lucia = new Actor({ lucia: true, x: def.spawn, face: def.face });
    if (def.inner) this.lucia.form = "inner";
    this.npcs = {};
    for (const n of def.npcs || []) this.npcs[n.id] = new Actor(n);
    this.hot = (def.hotspots || []).map((h) => ({ ...h, enabled: h.enabled !== false }));
    G.camX = this.camTarget();
    G.sceneId = id;
    Sound.music(def.music);
    FX.enterScene(def);
    this.hooks = SCRIPTS[id] || {};
    this.run(async (S) => {
      if (this.hooks.enter) await this.hooks.enter(S);
      else await S.fade(0, 0.6);
    });
  },

  // Runs an async script with the player locked. G.busy stops triggers from firing twice.
  run(fn) {
    const e = this.epoch; G.busy = true;
    return (async () => {
      try { await fn(S); }
      catch (err) { if (err !== CANCEL) { console.error(err); if (e === this.epoch) this.recover(); } }
      finally { if (e === this.epoch) G.busy = false; }
    })();
  },
  // Safety net: if a script ever breaks, give the player their movement back and open the exits,
  // so the day can always continue.
  recover() {
    this.frozen = false; this.waiter = null; UI.hint = null; Breath.stop();
    UI.dlg = UI.choice = UI.gapB = null;
    for (const h of this.hot) if (h.exit) h.locked = false;
  },
  // Where the day continues from here: { x } to walk to (and press E if a hotspot is there),
  // { key } to press, or { wait: true } when a beat is playing by itself. Used by the objective arrow and the tests.
  forward() {
    const f = this.hooks.forward ? this.hooks.forward() : null;
    if (f) return f;
    const ex = this.hot.find((h) => h.exit && !h.locked);
    return ex ? { x: ex.x, hot: ex.id } : null;
  },

  camTarget() { return clamp(this.lucia.x - VW / 2, 0, WORLD_W - VW); },
  actor(id) { return id === "lucia" ? this.lucia : this.npcs[id]; },
  luciaHead() { return this.lucia.head(this.def.set, this.def.floor); },
  hotspot(id) { return this.hot.find((h) => h.id === id); },

  nearest() {
    let best = null, bd = Infinity;
    for (const h of this.hot) {
      if (!h.enabled) continue;
      const d = Math.abs(this.lucia.x - h.x);
      if (d < h.w / 2 + 22 && d < bd) { best = h; bd = d; }
    }
    return best;
  },

  interact(h) {
    if (h.locked) { UI.notice(esText(h.lockedMsg)); return; }
    const fn = this.hooks.hot && this.hooks.hot[h.id];
    if (!fn) return;
    this.runs[h.id] = (this.runs[h.id] || 0) + 1;
    if (h.x !== this.lucia.x) this.lucia.face = Math.sign(h.x - this.lucia.x);
    this.run(async (S) => { await fn(S, h); this.award(h); });
  },
  // Empathy for reading something in the environment: once per hotspot, never again.
  award(h) {
    const k = `read:${this.id}:${h.id}`;
    if (!h.emp || State.flags[k]) return;
    State.flags[k] = true;
    if (h.clue) State.clues.add(h.id);
    State.addEmpathy(TUNING.empathy[h.emp]);
  },

  update(dt) {
    this.t += dt;
    const L = this.lucia, def = this.def;
    const free = !G.busy && !UI.blocking();
    // Headphones: any time the player has input and nothing is waiting on screen (not in The Noise).
    if (!def.inner && !this.frozen && !UI.blocking() && !Breath.active && Input.was("h")) {
      Input.consume(); setHeadphones(!State.headphones);
    }
    const dir = free ? (Input.isDown("d", "arrowright") ? 1 : 0) - (Input.isDown("a", "arrowleft") ? 1 : 0) : 0;
    if (L.target == null) L.step(dir, dt, 24, WORLD_W - 24, Input.isDown("shift"));
    L.update(dt);
    for (const n of Object.values(this.npcs)) n.update(dt);
    if (this.waiter && !UI.blocking() && this.waiter.test()) { const w = this.waiter; this.waiter = null; UI.hint = null; w.res(); }
    this.prompt = free ? this.nearest() : null;
    if (this.prompt && Input.was("e")) { Input.consume(); this.interact(this.prompt); }
    if (this.hooks.update) this.hooks.update(dt, free);
    Breath.update(dt);
    G.camX = lerp(G.camX, this.camTarget(), 1 - Math.exp(-dt * 4));
  },

  draw(ctx) {
    const def = this.def, cam = Math.round(G.camX), set = def.set, floor = def.floor;
    FX.beginWorld(ctx);
    if (this.hooks.drawBack) this.hooks.drawBack(ctx, cam);
    else { const bg = Assets.bg(def.bg); if (bg) ctx.drawImage(bg, -cam, 0); }
    FX.drawLight(ctx, cam);
    if (this.hooks.drawMid) this.hooks.drawMid(ctx, cam);
    for (const n of Object.values(this.npcs)) n.draw(ctx, set, floor, cam);
    this.lucia.draw(ctx, set, floor, cam, FX.hairGlow());
    if (this.hooks.drawFront) this.hooks.drawFront(ctx, cam);
    FX.endWorld(ctx, cam);
  },
};

function setHeadphones(on) {
  State.headphones = on;
  Sound.setMuffle(on);
  Sound.sfx(on ? "headOn" : "headOff");
}

// ---------- the script vocabulary ----------
// Every awaited step re-checks the epoch, so a script whose scene was left (goto, quit) stops cleanly.
const S = {
  async _(p) { const e = Scene.epoch; const r = await p; if (e !== Scene.epoch) throw CANCEL; return r; },
  say(who, text, o) { return S._(UI.say(who, text, o)); },
  think(text, o) { return S._(UI.think(text, o)); },
  gap(inner, outer, o) { return S._(UI.gap(inner, outer, Scene.luciaHead(), o)); },
  choose(opts) { return S._(UI.choose(opts, Scene.luciaHead())); },
  // bump("sensorial", 8) or bump({ sensorial: 8, social: 6 }); scale multiplies every amount.
  // The key "general" relieves (positive) "Estado de Lucía" directly.
  bump(a, b, scale = 1) {
    const set = typeof a === "string" ? { [a]: b } : a;
    if (typeof a !== "string" && typeof b === "number") scale = b;
    for (const [bar, amt] of Object.entries(set)) {
      if (bar === "general") State.relieve(amt * scale); else State.bump(bar, amt * scale);
    }
  },
  addEmpathy(n) { State.addEmpathy(n); },
  moveTo(who, x, speed) { return S._(Scene.actor(who).moveTo(x, speed)); },
  wait(sec) { return S._(Clock.wait(sec)); },
  fade(to, sec = 0.6) { return S._(UI.fadeOver(to, sec)); },
  card(text) { return S._(UI.card(text)); },
  async goto(id) {
    await S.fade(1, 0.6);
    if (id === "sum") Summary.open(); else Scene.load(id);
    throw CANCEL;
  },
  // Non-blocking chatter above an actor.
  bubble(who, text, life) { const a = Scene.actor(who); const h = a.head(Scene.def.set, Scene.def.floor); UI.bubble(h.x, h.y, text, life); },
  // Wait until the player does something (shows an optional hint at the bottom).
  until(test, hint = null) {
    UI.hint = hint;
    return S._(new Promise((res) => { Scene.waiter = { test, res }; }));
  },
  key(k, hint) { return S.until(() => { if (!Input.was(k)) return false; Input.consume(); return true; }, hint); },
  freeze(on) { Scene.frozen = on; },
  breathe() { return S._(Breath.run()); },
  // Seconds a missed-opportunity line stays up on its own (no input allowed there).
  auto(text) { return Settings.fast ? 0.15 : TUNING.ui.autoBase + text.length / TUNING.ui.autoCps; },
};
