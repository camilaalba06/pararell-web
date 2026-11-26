// Browser smoke test. Run from tests/:  npm i  &&  node smoke.mjs
// Serves the game folder itself and drives the installed Edge (or Chrome with BROWSER=chrome).
import { chromium } from "playwright-core";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "tests", "screens");
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".wav": "audio/wav" };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    const idx = path.join(p, "index.html");
    if (fs.existsSync(idx)) { res.writeHead(200, { "content-type": "text/html" }); return res.end(fs.readFileSync(idx)); }
    res.writeHead(404); return res.end();
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" });
  res.end(fs.readFileSync(p));
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch({ channel: process.env.BROWSER === "chrome" ? "chrome" : "msedge", headless: true });
let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) failures++; };

async function open(query = "", viewport = { width: 1280, height: 720 }, deviceScaleFactor = 1) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE + query);
  await page.waitForFunction(() => window.G && G.mode !== "boot", null, { timeout: 15000 });
  return { page, ctx, errors };
}
const mode = (page) => page.evaluate(() => G.mode);
const wait = (page, ms) => page.waitForTimeout(ms);
// one key per game frame, then let a frame run so the state can be read
const key = async (page, k) => { await page.keyboard.press(k); await wait(page, 60); };

// WCAG contrast of every text drawn on the current screen, against the real pixels under it.
// Redraws the frame with text suppressed (UI.audit), composites both canvases and, for each text box,
// takes the worst ratio between the text colour and any background pixel in that box.
// `times` lets moving backgrounds (the title pan) be checked at several moments.
async function auditContrast(page, times = [null]) {
  return page.evaluate((times) => {
    const lum = (r, g, b) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const worst = {};
    const savedT = G.t;
    for (const t of times) {
      if (t !== null) G.t = t;
      UI.audit = []; draw(); const boxes = UI.audit; UI.audit = null;
      const ui = document.getElementById("ui"), c = document.createElement("canvas"); c.width = ui.width; c.height = ui.height;
      const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
      x.drawImage(document.getElementById("world"), 0, 0, c.width, c.height); x.drawImage(ui, 0, 0);
      for (const b of boxes) {
        if (!/^#[0-9a-f]{6}$/i.test(b.color) || b.alpha < 1) continue;
        const L = lum(...hex(b.color)), S = UI.S;
        const d = x.getImageData(Math.floor(b.x * S), Math.floor(b.y * S), Math.max(1, Math.ceil(b.w * S)), Math.max(1, Math.ceil(b.h * S))).data;
        let min = Infinity;
        for (let i = 0; i < d.length; i += 4) { const l = lum(d[i], d[i + 1], d[i + 2]); const r = (Math.max(L, l) + 0.05) / (Math.min(L, l) + 0.05); if (r < min) min = r; }
        worst[b.t] = Math.min(worst[b.t] ?? Infinity, min);
      }
    }
    G.t = savedT;
    return Object.entries(worst).map(([t, r]) => ({ t, r: Math.round(r * 100) / 100 }));
  }, times);
}
function checkContrast(list, where) {
  const bad = list.filter((e) => e.r < 4.5);
  check(bad.length === 0, `text contrast >= 4.5:1 on ${where} (worst ${Math.min(...list.map((e) => e.r))}${bad.length ? "; failing: " + bad.map((e) => `"${e.t}" ${e.r}`).join(", ") : ""})`);
}
// the title pan position is span/2 + sin(0.05 t) * span/2; these t values sweep it end to end
const PAN_TIMES = [-31.4, -10.5, 0, 10.5, 31.4];

// ---------- step 1: skeleton ----------
{
  const { page, ctx, errors } = await open();
  check(await page.evaluate(() => G.fontsOk), "Pixelify Sans loaded");
  const sc = await page.evaluate(() => ({ S: UI.S, w: document.getElementById("stage").style.width, imgs: Object.keys(Assets.img).length, total: Assets.total }));
  check(sc.S === 2 && sc.w === "1144px", `integer scale at 1280x720 (S=${sc.S}, stage ${sc.w})`);
  check(sc.imgs === sc.total, `all images loaded (${sc.imgs}/${sc.total})`);
  await wait(page, 300);
  await page.screenshot({ path: path.join(OUT, "01_title.png") });
  checkContrast(await auditContrast(page, PAN_TIMES), "title screen");

  // Options via keyboard: down, Enter; toggle reduce; Esc back to title with Options still selected
  await key(page, "ArrowDown"); await key(page, "Enter");
  check(await mode(page) === "options", "keyboard opens Options");
  await key(page, "Enter");
  check(await page.evaluate(() => Settings.reduce) === true, "Enter toggles reduced effects");
  await key(page, "ArrowDown"); await key(page, "ArrowDown"); await key(page, "ArrowLeft");
  check(await page.evaluate(() => Settings.vol.music) === 0.6, "ArrowLeft lowers music volume");
  await page.screenshot({ path: path.join(OUT, "02_options.png") });
  checkContrast(await auditContrast(page, PAN_TIMES), "options screen");
  // Controles from Opciones: row 4
  await key(page, "ArrowDown"); await key(page, "ArrowDown"); await key(page, "Enter");
  check(await mode(page) === "controls", "Controles opens from Opciones");
  const hasH = await page.evaluate(() => ES.ui.controlsList.some(([a, k]) => k === "H"));
  check(hasH, "Controles lists H for the headphones");
  await page.screenshot({ path: path.join(OUT, "02b_controls.png") });
  checkContrast(await auditContrast(page, PAN_TIMES), "controls panel (from title)");
  await key(page, "Escape");
  check(await mode(page) === "options" && await page.evaluate(() => UI.menu) === 4, "Esc in Controles returns to Opciones");
  await key(page, "Escape");
  check(await mode(page) === "title" && await page.evaluate(() => UI.menu) === 1, "Esc returns to title");

  // Start with the mouse, fade in, walk right with D, Esc back to title
  const r = await page.evaluate(() => { const b = document.getElementById("ui").getBoundingClientRect(), m = UI.menuRects[0]; return { x: b.left + (m.x + m.w / 2) / 572 * b.width, y: b.top + (m.y + m.h / 2) / 322 * b.height }; });
  await page.mouse.move(r.x, r.y); await page.mouse.down(); await page.mouse.up();
  await page.waitForFunction(() => G.mode === "play", null, { timeout: 5000 });
  check(true, "mouse click on Empezar starts the game");
  await wait(page, 2200);
  const x0 = await page.evaluate(() => Scene.lucia.x);
  await page.keyboard.down("d"); await wait(page, 1000); await page.keyboard.up("d");
  const x1 = await page.evaluate(() => Scene.lucia.x);
  check(x1 - x0 > 45 && x1 - x0 < 75, `D moves Lucía at ~60 px/s (moved ${Math.round(x1 - x0)} px)`);
  await page.screenshot({ path: path.join(OUT, "03_play.png") });
  await key(page, "Escape");
  check(await mode(page) === "pause", "Esc in play opens the pause menu");
  await key(page, "Escape");
  check(await mode(page) === "play", "Esc in the pause menu resumes");
  check(errors.length === 0, `no console errors (${errors.join(" | ") || "none"})`);
  await ctx.close();
}

// ---------- step 2: state, HUD, dialogue, choices, gap, bubbles, cards, fades, pause ----------
{
  const { page, ctx, errors } = await open();
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const uiPoint = (r) => ev((r) => { const b = document.getElementById("ui").getBoundingClientRect(); return { x: b.left + r.x / 572 * b.width, y: b.top + r.y / 322 * b.height }; }, r);
  // start a promise-returning UI call without waiting for it; G.__r records how it resolved
  const start = (expr) => ev((expr) => { G.__r = undefined; Promise.resolve(eval(expr)).then((v) => { G.__r = v === undefined ? "done" : v; }); }, expr);
  const resolved = () => ev(() => G.__r);

  await key(page, "Enter");
  await page.waitForFunction(() => G.mode === "play" && !G.busy, null, { timeout: 6000 });
  check(await ev(() => UI.hud && State.empathy === 0 && State.g === 0), "play starts with HUD on and empty bars");

  // --- State rules
  const st = await ev(() => {
    const r = {};
    State.bump("sensorial", 8); r.s = State.bars.sensorial; r.g = State.g; r.toast = State.toasts.length;
    State.bump("cognitiva", 2); r.toastSmall = State.toasts.length;
    State.bump("sensorial", -6); r.raised = State.raised.sensorial; r.s2 = State.bars.sensorial;
    State.headphones = true; State.bump("sensorial", 10); r.half = State.bars.sensorial; State.headphones = false;
    State.bump("emocional", 14); State.bump("comunicativa", 6);
    State.addEmpathy(-5); r.empNeg = State.empathy;
    State.addEmpathy(5); r.emp = State.empathy; r.pulse = State.empPulse > 0;
    return r;
  });
  check(st.s === 8 && Math.abs(st.g - 4.4) < 1e-9 && st.toast === 1, `bump raises the bar and g by 0.55 x amt, toast at |amt|>=4 (g=${st.g})`);
  check(st.toastSmall === 1, "no toast for |amt| < 4");
  check(st.raised === 8 && st.s2 === 2, "relief lowers the bar but not raised[]");
  check(st.half === 7, `headphones halve positive sensorial increases (${st.half})`);
  check(st.empNeg === 0 && st.emp === 5 && st.pulse, "empathy never goes down; rising pulses it");
  await wait(page, 300);
  await page.screenshot({ path: path.join(OUT, "04_hud_toasts.png") });
  checkContrast(await auditContrast(page), "HUD and toasts");
  await wait(page, 2000);
  check(await ev(() => State.toasts.length) === 0, "specific bars disappear after ~2 s");

  // --- Dialogue + E-key double-trigger guard
  await start(`UI.say("valeria", ES.hall.waitLine)`);
  await wait(page, 120);
  const xBefore = await ev(() => Scene.lucia.x);
  await page.keyboard.down("d"); await wait(page, 400); await page.keyboard.up("d");
  check(await ev(() => Scene.lucia.x) === xBefore, "movement is frozen while a dialogue is open");
  await key(page, "e");
  check(await ev(() => UI.dlg && UI.dlg.done) && await ev(() => (Scene.runs.window || 0)) === 0, "first E completes the typewriter, nothing reaches the world");
  await page.screenshot({ path: path.join(OUT, "05_dialogue.png") });
  checkContrast(await auditContrast(page), "dialogue box");
  await key(page, "e");
  check(await ev(() => UI.dlg) === null && await resolved() === "done", "second E closes the dialogue");
  check(await ev(() => (Scene.runs.window || 0)) === 0, "E-key guard: the E that closed the last line did not trigger an interaction");
  await key(page, "e");
  check(await ev(() => (Scene.runs.window || 0)) === 1, "the next E press does reach the world");
  await key(page, "e"); await key(page, "e");   // finish and close the window's inner line
  check(await ev(() => UI.dlg === null && !G.busy), "the hotspot's line closes and the player is free again");

  // inner line with portrait_soft; click advances too
  await start(`UI.think(ES.room.headphones)`);
  await wait(page, 300);
  check(await ev(() => UI.portraitFor(UI.dlg) === Assets.img.portrait_soft), "inner lines use portrait_soft");
  await page.screenshot({ path: path.join(OUT, "06_think.png") });
  checkContrast(await auditContrast(page), "inner-line box");
  const mid = await uiPoint({ x: 286, y: 200 });
  await page.mouse.click(mid.x, mid.y); await wait(page, 60); await page.mouse.click(mid.x, mid.y); await wait(page, 60);
  check(await resolved() === "done" && await ev(() => (Scene.runs.window || 0)) === 1, "mouse clicks complete and close a line, no interaction");
  check(await ev(() => { State.g = 70; const t = UI.portraitFor({ who: "lucia", kind: "say" }) === Assets.img.portrait_tense; State.g = 0; return t; }), "portrait_tense when g > 65");

  // --- Choices: number key, arrows + E, mouse; E choosing must not reach the world
  await start(`UI.choose(ES.w1.aChoice)`);
  await key(page, "2");
  check(await resolved() === 1, "key 2 picks the second option");
  await start(`UI.choose(ES.w1.bChoice, Scene.luciaHead())`);
  await wait(page, 100);
  await page.screenshot({ path: path.join(OUT, "07_choice_anchored.png") });
  checkContrast(await auditContrast(page), "choice options");
  await key(page, "ArrowDown"); await key(page, "ArrowDown"); await key(page, "e");
  check(await resolved() === 2, "arrows + E pick the third option");
  check(await ev(() => (Scene.runs.window || 0)) === 1, "the E that picked an option did not reach the world");
  await start(`UI.choose(ES.hall.blockChoice)`);
  await wait(page, 60);
  const cr = await ev(() => UI.choiceRects()[1]);
  const cp = await uiPoint({ x: cr.x + cr.w / 2, y: cr.y + cr.h / 2 });
  await page.mouse.click(cp.x, cp.y); await wait(page, 60);
  check(await resolved() === 1, "mouse click picks an option");

  // --- The gap: inner slowly, then outer, then E closes
  await start(`UI.gap(ES.w1.nodInner, ES.w1.nodOuter, Scene.luciaHead())`);
  await wait(page, 800);
  const g1 = await ev(() => ({ phase: UI.gapB.phase, out: UI.gapB.outChars }));
  check(g1.phase === "inner" && g1.out === 0, "gap: inner line is still typing slowly, outer not shown yet");
  await page.screenshot({ path: path.join(OUT, "08_gap_inner.png") });
  await page.waitForFunction(() => UI.gapB && UI.gapB.phase === "done", null, { timeout: 8000 });
  await page.screenshot({ path: path.join(OUT, "09_gap_done.png") });
  checkContrast(await auditContrast(page), "gap bubbles");
  await key(page, "e");
  check(await resolved() === "done" && await ev(() => (Scene.runs.window || 0)) === 1, "gap closes on E without reaching the world");

  // --- Bubbles, cards, fades
  await ev(() => { UI.bubble(300, 150, ES.hall.chatter[0]); });
  await wait(page, 200);
  await page.screenshot({ path: path.join(OUT, "10_bubble.png") });
  checkContrast(await auditContrast(page), "chatter bubble");
  await page.waitForFunction(() => UI.bubbles.length === 0, null, { timeout: 4000 });
  check(true, "chatter bubble expires by itself");
  await start(`UI.card(ES.cards.morning)`);
  await wait(page, 1200);
  check(await ev(() => UI.blocking()), "a card blocks the world while it shows");
  await page.screenshot({ path: path.join(OUT, "11_card.png") });
  checkContrast(await auditContrast(page), "time-of-day card");
  await page.waitForFunction(() => G.__r === "done", null, { timeout: 5000 });
  check(true, "card resolves after fade in, hold, fade out");
  await start(`UI.fadeOut(0.3)`);
  await page.waitForFunction(() => G.__r === "done", null, { timeout: 2000 });
  check(await ev(() => UI.fade.a) > 0.99, "fadeOut resolves at black");
  await start(`UI.fadeIn(0.3)`);
  await page.waitForFunction(() => G.__r === "done", null, { timeout: 2000 });
  check(await ev(() => UI.fade.a) < 0.01, "fadeIn resolves clear");

  // --- Pause freezes game time and dialogue; E on "Continuar" must not advance the line
  await start(`UI.say("mateo", ES.w1.bLine)`);
  await wait(page, 100);
  await key(page, "Escape");
  const p0 = await ev(() => ({ t: Clock.t, chars: UI.dlg.chars }));
  await wait(page, 400);
  const p1 = await ev(() => ({ t: Clock.t, chars: UI.dlg.chars, mode: G.mode }));
  check(p1.mode === "pause" && p1.t === p0.t && p1.chars === p0.chars, "pause freezes the clock and the typewriter");
  await page.screenshot({ path: path.join(OUT, "12_pause.png") });
  checkContrast(await auditContrast(page), "pause menu");
  await key(page, "e");
  check(await mode(page) === "play" && await ev(() => !UI.dlg.done), "E on Continuar resumes without advancing the line");
  await key(page, "e"); await key(page, "e");
  check(await resolved() === "done", "dialogue continues normally after the pause");

  // Pause -> Opciones -> Esc back to pause -> Salir al menú -> confirm defaults to Seguir jugando
  await key(page, "Escape"); await key(page, "ArrowDown"); await key(page, "Enter");
  check(await mode(page) === "options" && await ev(() => G.optionsFrom) === "pause", "Opciones opens from pause");
  await page.screenshot({ path: path.join(OUT, "13_options_from_pause.png") });
  await key(page, "Escape");
  check(await mode(page) === "pause", "Esc in Options returns to pause");
  await key(page, "ArrowDown"); await key(page, "Enter");
  check(await mode(page) === "controls" && await ev(() => G.controlsFrom) === "pause", "Controles opens from pause");
  await page.screenshot({ path: path.join(OUT, "13b_controls_from_pause.png") });
  checkContrast(await auditContrast(page), "controls panel (from pause)");
  await key(page, "Enter");
  check(await mode(page) === "pause" && await ev(() => UI.menu) === 2, "Volver in Controles returns to pause");
  await key(page, "ArrowDown"); await key(page, "Enter");
  check(await ev(() => G.pauseConfirm && UI.menu === 1), "Salir al menú asks for confirmation, Seguir jugando selected");
  await page.screenshot({ path: path.join(OUT, "14_confirm_quit.png") });
  checkContrast(await auditContrast(page), "quit confirmation");
  await key(page, "Enter");
  check(await mode(page) === "pause" && await ev(() => !G.pauseConfirm), "Seguir jugando goes back to the pause menu");
  await key(page, "Enter"); await key(page, "ArrowUp"); await key(page, "Enter");
  check(await mode(page) === "title" && await ev(() => State.empathy === 0 && State.g === 0 && !UI.hud), "Salir quits to the title and resets the day");

  check(errors.length === 0, `no console errors in step 2 (${errors.join(" | ") || "none"})`);
  await ctx.close();
}

// ---------- scenes: helpers ----------
const UIState = (page) => page.evaluate(() => ({
  busy: G.busy, mode: G.mode, id: Scene.id,
  dlg: !!UI.dlg, auto: !!((UI.dlg && UI.dlg.auto) || (UI.gapB && UI.gapB.auto)), gap: !!UI.gapB,
  choice: !!UI.choice, card: !!UI.cardB, hint: UI.hint, breath: Breath.active,
}));
// Presses E through manual lines until `stop(state)` is true; waits through auto lines, cards and walks.
async function advance(page, stop, label, timeout = 40000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await UIState(page);
    if (stop(s)) return s;
    if ((s.dlg || s.gap) && !s.auto) await key(page, "e"); else await wait(page, 80);
  }
  check(false, `timed out: ${label}`);
  return UIState(page);
}
const freeNow = (s) => !s.busy && !s.dlg && !s.gap && !s.choice && !s.card && s.mode === "play";
const teleport = (page, x) => page.evaluate((x) => { Scene.lucia.x = x; G.camX = Scene.camTarget(); }, x);

// ---------- step 3: room acceptance ----------
{
  const { page, ctx, errors } = await open("?scene=room");
  const ev = (fn, arg) => page.evaluate(fn, arg);
  await advance(page, freeNow, "room intro");
  const ids = await ev(() => SCENES.room.hotspots.map((h) => ({ id: h.id, x: h.x })));
  check(ids.length === 6, "the room has six hotspots");
  for (const h of ids.filter((h) => h.id !== "door")) {
    await teleport(page, h.x); await wait(page, 120);
    check(await ev(() => Scene.prompt && Scene.prompt.id) === h.id, `${h.id}: prompt shows at its hotspot`);
    if (h.id === "phone") { await page.screenshot({ path: path.join(OUT, "20_room_prompt.png") }); checkContrast(await auditContrast(page), "hotspot prompt"); }
    const emp0 = await ev(() => State.empathy);
    await key(page, "e");
    check(await ev(() => G.busy && !!UI.dlg), `${h.id}: E opens its line`);
    await advance(page, freeNow, `${h.id} lines`);
    const r = await ev((id) => ({ runs: Scene.runs[id], emp: State.empathy, clue: State.clues.has(id), dlg: !!UI.dlg }), h.id);
    check(r.runs === 1 && !r.dlg, `${h.id}: E-key guard, the E that closed the last line did not re-open it`);
    check(r.emp === emp0 + 5 && r.clue, `${h.id}: clue gives empathy +5 (${emp0} -> ${r.emp})`);
    await key(page, "e"); await advance(page, freeNow, `${h.id} re-read`);
    const r2 = await ev((id) => ({ runs: Scene.runs[id], emp: State.empathy }), h.id);
    check(r2.runs === 2 && r2.emp === r.emp, `${h.id}: reading again gives no more empathy`);
  }
  // headphones in the room
  await key(page, "h");
  check(await ev(() => State.headphones && Sound.muffled), "H puts the headphones on (muffle on)");
  await page.screenshot({ path: path.join(OUT, "21_room_headphones.png") });
  checkContrast(await auditContrast(page), "HUD with headphones indicator");
  const half = await ev(() => { const b = State.bars.sensorial; State.bump("sensorial", 8); const d = State.bars.sensorial - b; State.bump("sensorial", -d); return d; });
  check(half === 4, "with headphones, sensorial increases are halved in the room");
  await key(page, "h");
  check(await ev(() => !State.headphones && !Sound.muffled), "H takes them off");
  // the door: sixth clue, then the hallway
  await teleport(page, 885); await wait(page, 120);
  await key(page, "e");
  await advance(page, (s) => s.id === "hall", "door to hallway", 15000);
  const d = await ev(() => ({ clues: State.clues.size, emp: State.empathy, id: Scene.id, runs: Scene.runs.door }));
  check(d.id === "hall" && d.clues === 6 && d.emp === 30 && d.runs === 1, `door: sixth clue (+5) and leads to the hallway (clues ${d.clues}, empathy ${d.emp})`);
  check(errors.length === 0, `no console errors in the room (${errors.join(" | ") || "none"})`);
  await ctx.close();
}

// ---------- every ?scene= loads ----------
for (const sc of ["room", "hall", "w1", "cafe", "w2", "noise", "ret", "sum"]) {
  const { page, ctx, errors } = await open(`?scene=${sc}`);
  await wait(page, 3500);
  await page.screenshot({ path: path.join(OUT, `30_scene_${sc}.png`) });
  const st = await page.evaluate(() => ({ mode: G.mode, id: Scene.id }));
  check((sc === "sum" ? st.mode === "summary" : st.id === sc) && errors.length === 0, `?scene=${sc} loads with no console errors (${errors.join(" | ") || "ok"})`);
  await ctx.close();
}

// Windows 125 % display: world pixels must stay an integer number of device pixels
{
  const { page, ctx, errors } = await open("?reduce=1", { width: 1280, height: 720 }, 1.25);
  const s = await page.evaluate(() => ({ S: UI.S, reduce: Settings.reduce, cw: document.getElementById("ui").width }));
  check(Number.isInteger(s.S) && s.cw === 572 * s.S, `integer device scale at 125 % (S=${s.S})`);
  check(s.reduce, "?reduce=1 turns on reduced effects");
  check(errors.length === 0, "no console errors at 125 %");
  await ctx.close();
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
