"use strict";
// Boot, game loop and top-level screen flow (title, options, play, pause).

const G = {
  mode: "boot",          // boot | title | options | starting | play | pause
  optionsFrom: "title",  // where Options returns to: "title" or "pause"
  pauseConfirm: false,   // pause menu is showing "¿Salir al menú?"
  busy: false,           // a scripted sequence owns the player (no movement, no triggers)
  t: 0,                  // real seconds since boot (title animation)
  camX: 0,
  fontsOk: false,
  // Temporary walk-around until the room scene exists (step 3). `interacts` counts E presses that
  // reached the world; the E-key guard test checks that the E closing a dialogue never lands here.
  sandbox: { x: 90, face: 1, walkT: 0, moving: false, interacts: 0 },
};
window.G = G;

// ---------- menus ----------
// Up/down keys and mouse hover move the selection.
function navMenu(n) {
  if (Input.was("arrowup", "w")) UI.menu = (UI.menu + n - 1) % n;
  if (Input.was("arrowdown", "s")) UI.menu = (UI.menu + 1) % n;
  if (Input.mouseMoved) { const k = UI.rowAt(Input.mouse); if (k >= 0) UI.menu = k; }
}
// Keyboard confirm, or a click on a row (which also selects it).
function activated() {
  if (Input.click) { const k = UI.rowAt(Input.click); if (k < 0) return false; UI.menu = k; return true; }
  return Input.confirm();
}

const Title = {
  items() { return [ES.ui.start, ES.ui.options]; },
  update() {
    navMenu(this.items().length);
    if (!activated()) return;
    Input.consume();
    if (UI.menu === 0) startGame(); else openOptions("title");
  },
};

const Options = {
  rows() {
    const E = ES.ui, pct = (v) => Math.round(v * 100) + " %";
    return [[E.reduce, Settings.reduce ? E.on : E.off], [E.subs, Settings.subs ? E.on : E.off],
      [E.music, pct(Settings.vol.music)], [E.sfx, pct(Settings.vol.sfx)], [E.back]];
  },
  change(i, dir) {
    const step = (v) => clamp(Math.round((v + dir * 0.1) * 10) / 10, 0, 1);
    if (i === 0) Settings.reduce = !Settings.reduce;
    else if (i === 1) Settings.subs = !Settings.subs;
    else if (i === 2) Settings.vol.music = step(Settings.vol.music);
    else if (i === 3) Settings.vol.sfx = step(Settings.vol.sfx);
  },
  update() {
    navMenu(this.rows().length);
    if (Input.was("escape")) { Input.consume(); closeOptions(); return; }
    const left = Input.was("arrowleft", "a"), right = Input.was("arrowright", "d");
    if ((left || right) && UI.menu < 4) { this.change(UI.menu, right ? 1 : -1); Input.consume(); return; }
    if (!activated()) return;
    Input.consume();
    if (UI.menu === 4) closeOptions(); else this.change(UI.menu, 1);
  },
};
function openOptions(from) { G.optionsFrom = from; G.mode = "options"; UI.menu = 0; }
function closeOptions() { G.mode = G.optionsFrom; UI.menu = 1; }   // Options is row 1 on both title and pause

const Pause = {
  open() { G.mode = "pause"; G.pauseConfirm = false; UI.menu = 0; Sound.pause(true); },
  resume() { G.mode = "play"; Sound.pause(false); },
  update() {
    if (G.pauseConfirm) {
      navMenu(2);
      if (Input.was("escape")) { Input.consume(); G.pauseConfirm = false; UI.menu = 2; return; }
      if (!activated()) return;
      Input.consume();
      if (UI.menu === 0) quitToTitle(); else { G.pauseConfirm = false; UI.menu = 2; }
      return;
    }
    navMenu(3);
    if (Input.was("escape")) { Input.consume(); this.resume(); return; }
    if (!activated()) return;
    Input.consume();
    if (UI.menu === 0) this.resume();
    else if (UI.menu === 1) openOptions("pause");
    else { G.pauseConfirm = true; UI.menu = 1; }   // default to "Seguir jugando"
  },
};

// ---------- flow ----------
function startGame() { G.mode = "starting"; UI.fadeTo(1, 2.5); }

async function beginPlay() {
  State.reset(); Clock.reset(); UI.reset();
  G.sandbox = { x: 90, face: 1, walkT: 0, moving: false, interacts: 0 };
  G.camX = 0; G.mode = "play"; UI.hud = true;
  G.busy = true;
  await UI.fadeIn(2);   // MVP intro: fade from black for 2 s, then the player has control
  G.busy = false;
}

function quitToTitle() {
  State.reset(); Clock.reset(); UI.reset(); Sound.pause(false);
  G.busy = false; G.pauseConfirm = false;
  G.mode = "title"; UI.menu = 0; UI.fadeTo(0, 2.5);
}

// ---------- sandbox (temporary, replaced by scenes in step 3) ----------
const FLOOR_ROOM = 306, SPEED = 60;
function updateSandbox(dt) {
  const s = G.sandbox, free = !G.busy && !UI.blocking();
  const dir = free ? (Input.isDown("d", "arrowright") ? 1 : 0) - (Input.isDown("a", "arrowleft") ? 1 : 0) : 0;
  s.moving = dir !== 0;
  if (s.moving) { s.face = dir; s.x = clamp(s.x + dir * SPEED * dt, 30, WORLD_W - 30); s.walkT += dt; } else s.walkT = 0;
  if (free && Input.was("e")) { Input.consume(); s.interacts++; }
  const target = clamp(s.x - VW / 2, 0, WORLD_W - VW);
  G.camX = lerp(G.camX, target, 1 - Math.exp(-dt * 4));
}
function drawSandbox(ctx) {
  const s = G.sandbox, cam = Math.round(G.camX);
  const bg = Assets.bg("room"); if (bg) ctx.drawImage(bg, -cam, 0);
  const meta = SPR.room, sx = Math.round(s.x - cam);
  let img, w, h, srcX = 0, bob = 0;
  if (s.moving) {
    img = Assets.spr("room", "lucia_walk_sheet"); w = meta.lucia_walk_sheet.fw; h = meta.lucia_walk_sheet.h;
    const f = Math.floor(s.walkT * 8) % meta.lucia_walk_sheet.frames; srcX = f * w; bob = f % 2;   // 1 px bob (art limitation)
  } else { img = Assets.spr("room", "lucia_stand"); w = meta.lucia_stand.w; h = meta.lucia_stand.h; }
  if (!img) return;
  ctx.save();
  ctx.translate(sx, FLOOR_ROOM - bob);
  if (s.face < 0) ctx.scale(-1, 1);
  ctx.drawImage(img, srcX, 0, w, h, -Math.floor(w / 2), -h, w, h);
  ctx.restore();
}
// World point just above Lucía's head (for the gap and anchored choices).
function luciaHead() { return { x: G.sandbox.x, y: FLOOR_ROOM - SPR.room.lucia_stand.h - 4 }; }

// ---------- loop ----------
function update(dt) {
  G.t += dt;
  UI.camX = G.camX;
  switch (G.mode) {
    case "title": UI.update(dt); Title.update(); break;
    case "options": Options.update(); break;
    case "pause": Pause.update(); break;
    case "starting": UI.update(dt); if (UI.fadeDone()) beginPlay(); break;
    case "play":
      if (Input.was("escape")) { Input.consume(); Pause.open(); break; }
      Clock.update(dt);
      State.update(dt);
      UI.update(dt);        // dialogue / choices run first and consume their keys...
      updateSandbox(dt);    // ...so the world never sees them
      break;
  }
  Input.endFrame();
}

function drawTitleBackground(ctx) {
  // slow pan across the room; static when effects are reduced
  const bg = Assets.bg("room"); if (!bg) return;
  const span = WORLD_W - VW;
  const x = Settings.reduce ? span / 2 : span / 2 + Math.sin(G.t * 0.05) * span / 2;
  ctx.drawImage(bg, -Math.round(x), 0);
}

function draw() {
  const ctx = UI.wctx;
  ctx.fillStyle = "#0E1126"; ctx.fillRect(0, 0, VW, VH);
  UI.begin();
  const inGame = G.mode === "play" || G.mode === "pause" || (G.mode === "options" && G.optionsFrom === "pause");
  if (inGame) {
    drawSandbox(ctx);
    UI.draw(G.camX);
    UI.drawFade();
    if (G.mode === "pause") UI.drawPause(G.pauseConfirm);
    else if (G.mode === "options") UI.drawOptions(Options.rows());
  } else {
    drawTitleBackground(ctx);
    if (G.mode === "options") UI.drawOptions(Options.rows()); else UI.drawTitle(Title.items());
    UI.drawFade();
  }
}

let last = 0;
function frame(now) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;   // clamp so a background tab does not jump the game
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

async function boot() {
  const bootEl = document.getElementById("boot");
  bootEl.textContent = ES.ui.loading;
  UI.init();
  const [fontsOk] = await Promise.all([
    loadFonts(),
    Assets.load(Assets.manifest(), (p) => { bootEl.textContent = `${ES.ui.loading} ${Math.round(p * 100)} %`; }),
  ]);
  G.fontsOk = fontsOk;
  if (!fontsOk) console.warn("Pixelify Sans not available, using fallback font");
  bootEl.remove();
  G.mode = "title";
  requestAnimationFrame(frame);
}
boot();
