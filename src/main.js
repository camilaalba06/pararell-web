"use strict";
// Boot, game loop and top-level screen flow (title, options, play, pause).

const G = {
  mode: "boot",          // boot | title | options | starting | play | pause
  optionsFrom: "title",  // where Options returns to: "title" or "pause"
  controlsFrom: "options", // where Controles returns to: "options" or "pause"
  menuRoot: "title",     // which top screen the menus were opened from (decides what is drawn behind them)
  pauseConfirm: false,   // pause menu is showing "¿Salir al menú?"
  busy: false,           // a scripted sequence owns the player (no movement, no triggers)
  t: 0,                  // real seconds since boot (title animation)
  camX: 0,
  fontsOk: false,
  sceneId: null,
};
window.G = G;
Object.defineProperty(G, "log", { get: () => UI.log });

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
      [E.music, pct(Settings.vol.music)], [E.sfx, pct(Settings.vol.sfx)], [E.controlsTitle, "›"], [E.back]];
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
    if (UI.menu === 5) closeOptions();
    else if (UI.menu === 4) openControls("options");
    else this.change(UI.menu, 1);
  },
};
function openOptions(from) { G.optionsFrom = from; G.menuRoot = from; G.mode = "options"; UI.menu = 0; }
function closeOptions() { G.mode = G.optionsFrom; UI.menu = 1; }   // Options is row 1 on both title and pause

const Controls = {
  update() {
    navMenu(1);
    if (Input.was("escape") || activated()) { Input.consume(); this.close(); }
  },
  close() {
    if (G.controlsFrom === "pause") { G.mode = "pause"; UI.menu = 2; } else { G.mode = "options"; UI.menu = 4; }
  },
};
function openControls(from) { G.controlsFrom = from; if (from === "pause") G.menuRoot = "pause"; G.mode = "controls"; UI.menu = 0; }

const Pause = {
  open() { G.mode = "pause"; G.pauseConfirm = false; UI.menu = 0; Sound.pause(true); },
  resume() { G.mode = "play"; Sound.pause(false); },
  update() {
    if (G.pauseConfirm) {
      navMenu(2);
      if (Input.was("escape")) { Input.consume(); G.pauseConfirm = false; UI.menu = 3; return; }
      if (!activated()) return;
      Input.consume();
      if (UI.menu === 0) quitToTitle(); else { G.pauseConfirm = false; UI.menu = 3; }
      return;
    }
    navMenu(4);
    if (Input.was("escape")) { Input.consume(); this.resume(); return; }
    if (!activated()) return;
    Input.consume();
    if (UI.menu === 0) this.resume();
    else if (UI.menu === 1) openOptions("pause");
    else if (UI.menu === 2) openControls("pause");
    else { G.pauseConfirm = true; UI.menu = 1; }   // default to "Seguir jugando"
  },
};

// ---------- flow ----------
const SCENE_IDS = ["room", "hall", "w1", "cafe", "w2", "noise", "ret", "sum"];
function startGame() { G.mode = "starting"; UI.fadeTo(1, 2.5); }

// Starts a new day at a scene (the title starts at the room; ?scene= jumps anywhere for checking).
function beginPlay(id = "room") {
  State.reset(); Clock.reset(); UI.reset(); Scene.runs = {};
  G.pauseConfirm = false;
  UI.fade.a = 1; UI.fade.to = 1;
  if (id === "sum") { Summary.open(); return; }
  G.mode = "play";
  Scene.load(id);
}

function quitToTitle() {
  State.reset(); Clock.reset(); UI.reset(); Breath.stop(); Sound.pause(false);
  Scene.epoch++; Scene.id = null;
  if (State.headphones) setHeadphones(false);
  Sound.setMuffle(false); Sound.music("room");
  G.busy = false; G.pauseConfirm = false;
  G.mode = "title"; UI.menu = 0; UI.fadeTo(0, 2.5);
}

// ---------- loop ----------
function update(dt) {
  G.t += dt;
  UI.camX = G.camX;
  switch (G.mode) {
    case "title": UI.update(dt); Title.update(); break;
    case "options": Options.update(); break;
    case "controls": Controls.update(); break;
    case "pause": Pause.update(); break;
    case "starting": UI.update(dt); if (UI.fadeDone()) beginPlay("room"); break;
    case "summary": Clock.update(dt); Summary.update(dt); break;
    case "play":
      if (Input.was("escape")) { Input.consume(); Pause.open(); break; }
      Clock.update(dt);
      State.update(dt);
      UI.update(dt);        // dialogue / choices run first and consume their keys...
      Scene.update(dt);     // ...so the world (hotspots, triggers) never sees them
      FX.update(dt);
      break;
  }
  Sound.update();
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
  const inGame = G.mode === "play" || G.mode === "pause" || ((G.mode === "options" || G.mode === "controls") && G.menuRoot === "pause");
  if (G.mode === "summary") { Summary.draw(UI); UI.drawFade(); return; }
  if (inGame && Scene.def) {
    Scene.draw(ctx);
    UI.draw(Math.round(G.camX));
    if (Scene.hooks.drawUI) Scene.hooks.drawUI(UI, Math.round(G.camX));
    UI.drawFade();
    if (UI.cardB) UI.drawCard();        // cards sit above the fade (they play on black between scenes)
    if (G.mode === "pause") UI.drawPause(G.pauseConfirm);
    else if (G.mode === "options") UI.drawOptions(Options.rows());
    else if (G.mode === "controls") UI.drawControls();
  } else {
    drawTitleBackground(ctx);
    if (G.mode === "options") UI.drawOptions(Options.rows());
    else if (G.mode === "controls") UI.drawControls();
    else UI.drawTitle(Title.items());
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
  const jump = Q.get("scene");
  if (jump && SCENE_IDS.includes(jump)) beginPlay(jump);
  else { if (jump) console.warn("unknown ?scene=" + jump); G.mode = "title"; Sound.music("room"); }
  requestAnimationFrame(frame);
}
boot();
