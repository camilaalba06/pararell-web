// Browser smoke test. Run from tests/:  npm i  &&  node smoke.mjs
// Serves the game folder itself and drives the installed Edge (or Chrome with BROWSER=chrome).
import { chromium } from "playwright-core";
import { explore } from "./explore.mjs";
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
const ONLY = process.argv.slice(2);   // optional: node smoke.mjs softlock room ...  runs only those sections
const want = (tag) => !ONLY.length || ONLY.includes(tag) || (tag === "softlock" && ONLY.includes("guided"));

const browser = await chromium.launch({ channel: process.env.BROWSER === "chrome" ? "chrome" : "msedge", headless: true });
let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) failures++; };

async function open(query = "", viewport = { width: 1280, height: 720 }, deviceScaleFactor = 1) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor });
  const page = await ctx.newPage();
  const errors = [];
  // Failed loads are judged by URL: the Google Fonts servers are external and the game falls back to monospace
  // when they cannot be reached, so a network hiccup there is not a game error.
  const external = (u) => /fonts.(googleapis|gstatic).com/.test(u);
  page.on("console", (m) => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on("requestfailed", (r) => { if (!external(r.url())) errors.push("request failed: " + r.url()); });
  page.on("response", (r) => { if (r.status() >= 400 && !external(r.url())) errors.push(r.status() + " " + r.url()); });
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
        if (b.bg) { const B = lum(...hex(b.bg)); const r = (Math.max(L, B) + 0.05) / (Math.min(L, B) + 0.05); worst[b.t] = Math.min(worst[b.t] ?? Infinity, r); continue; }   // outlined text: glyph vs its halo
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

// ---------- scenes: helpers ----------
const UIState = (page) => page.evaluate(() => ({
  busy: G.busy, mode: G.mode, id: Scene.id,
  dlg: !!UI.dlg, auto: !!((UI.dlg && UI.dlg.auto) || (UI.gapB && UI.gapB.auto)), gap: !!UI.gapB,
  choice: !!UI.choice, card: !!UI.cardB, hint: UI.hint, breath: Breath.active, frozen: Scene.frozen,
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
// hold a key until a condition holds (or timeout)
async function holdUntil(page, k, cond, label, timeout = 20000) {
  await page.keyboard.down(k);
  const t0 = Date.now();
  try {
    while (Date.now() - t0 < timeout) { if (await page.evaluate(cond)) return true; await wait(page, 50); }
  } finally { await page.keyboard.up(k); }
  check(false, `timed out: ${label}`); return false;
}
const shown = (page, scene, kind) => page.evaluate(([scene, kind]) => G.log.filter((l) => l.scene === scene && l.kind === kind).map((l) => l.text), [scene, kind]);

if (want("step1")) {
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
  check(x1 - x0 > 100 && x1 - x0 < 140, `D moves Lucía at ~120 px/s (moved ${Math.round(x1 - x0)} px)`);
  await page.keyboard.down("Shift"); await page.keyboard.down("a"); await wait(page, 700); await page.keyboard.up("a"); await page.keyboard.up("Shift");
  const x2 = await page.evaluate(() => Scene.lucia.x);
  check((x1 - x2) / 0.7 > 165 && (x1 - x2) / 0.7 < 215, `Shift + A runs at ~190 px/s (${Math.round((x1 - x2) / 0.7)} px/s)`);
  await page.screenshot({ path: path.join(OUT, "03_play.png") });
  await key(page, "Escape");
  check(await mode(page) === "pause", "Esc in play opens the pause menu");
  await key(page, "Escape");
  check(await mode(page) === "play", "Esc in the pause menu resumes");
  check(errors.length === 0, `no console errors (${errors.join(" | ") || "none"})`);
  await ctx.close();
}

}
if (want("step2")) {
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


}
if (want("softlock")) {
// ---------- soft-lock: every scene can always be finished ----------
// 1) Explorer: a player who does not know where to go (random choices, sweeps the room, E at every prompt).
//    Fails if a full sweep changes nothing (no input can progress).
if (!ONLY.includes("guided")) for (const sc of ["room", "hall", "w1", "cafe", "w2", "noise", "ret"]) {
  const r = await explore(browser, BASE, sc, { seed: 11 + sc.length });
  check(r.ok && r.errors.length === 0, `explorer finishes ${sc} with no soft-lock (${r.ok ? r.sweeps + " sweeps" : r.reason + " " + JSON.stringify(r.state || {})}${r.errors.length ? " errors: " + r.errors.join(" | ") : ""})`);
}
// 2) Guided player: only follows Scene.forward() (the same target the objective arrow shows).
//    Whenever the player is free to act, forward() must name a way on.
for (const sc of ["room", "hall", "w1", "cafe", "w2", "noise", "ret"]) {
  const { page, ctx, errors } = await open(`?scene=${sc}&fast=1`);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  let missing = 0, done = false;
  const t0 = Date.now();
  let lastState = null;
  while (Date.now() - t0 < 150000) {
    const s = await UIState(page);
    lastState = s;
    if (sc === "ret" ? s.mode === "summary" : s.id !== sc) { done = true; break; }
    if (s.breath) { const ph = await ev(() => Breath.phase); if (ph === "in") await page.keyboard.down(" "); else await page.keyboard.up(" "); await wait(page, 40); continue; }
    await page.keyboard.up(" ");
    if (s.choice) { await key(page, "1"); continue; }
    if ((s.dlg || s.gap) && !s.auto) { await key(page, "e"); continue; }
    const f = await ev(() => Scene.forward());
    if (freeNow(s) && !f) { missing++; if (missing === 1) await page.screenshot({ path: path.join(OUT, `softlock_guided_${sc}.png`) }); }
    if (!f || f.wait) { await wait(page, 100); continue; }
    if (f.x != null) {
      const x = await ev(() => Scene.lucia.x);
      if (Math.abs(x - f.x) > 8 && freeNow(s)) { const k = f.x < x ? "a" : "d"; await page.keyboard.down(k); await wait(page, Math.min(400, Math.abs(x - f.x) * 4)); await page.keyboard.up(k); continue; }
    }
    if (!freeNow(s) && !f.key) { await wait(page, 80); continue; }
    await key(page, f.key || "e");
  }
  check(done && missing === 0, `guided by forward() alone, ${sc} reaches the next scene and always shows a way on (${done ? "done" : "stuck at " + JSON.stringify(lastState)}, ${missing} free moments without one)`);
  check(errors.length === 0, `no console errors (guided ${sc}) (${errors.join(" | ") || "none"})`);
  await ctx.close();
}
// 3) A locked exit answers instead of doing nothing
{
  const { page, ctx } = await open("?scene=w1&fast=1");
  const ev = (fn, arg) => page.evaluate(fn, arg);
  await advance(page, freeNow, "professor");
  await teleport(page, 940); await wait(page, 120);
  check(await ev(() => Scene.prompt && Scene.prompt.id) === "exit", "the locked workshop exit still shows its prompt");
  await key(page, "e"); await wait(page, 100);
  check(await ev(() => UI.noticeB && UI.noticeB.text === ES.locked.w1Exit), "E on the locked exit says what is missing");
  await page.screenshot({ path: path.join(OUT, "90_locked_exit.png") });
  checkContrast(await auditContrast(page), "locked-exit message");
  // a crashed script must not strand the player
  await ev(() => Scene.run(async () => { throw new Error("test crash"); }));
  await wait(page, 150);
  check(await ev(() => !G.busy && !Scene.hotspot("exit").locked), "if a script breaks, the player gets control back and the exit opens");
  await ctx.close();
}

}
if (want("room")) {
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

}
if (want("scenes")) {
// ---------- every ?scene= loads ----------
for (const sc of ["room", "hall", "w1", "cafe", "w2", "noise", "ret", "sum"]) {
  const { page, ctx, errors } = await open(`?scene=${sc}`);
  await wait(page, 3500);
  await page.screenshot({ path: path.join(OUT, `30_scene_${sc}.png`) });
  const st = await page.evaluate(() => ({ mode: G.mode, id: Scene.id }));
  check((sc === "sum" ? st.mode === "summary" : st.id === sc) && errors.length === 0, `?scene=${sc} loads with no console errors (${errors.join(" | ") || "ok"})`);
  await ctx.close();
}


}
if (want("hall")) {
// ---------- step 4: hallway acceptance ----------
async function hallRun(choice) {
  const { page, ctx, errors } = await open("?scene=hall&fast=1");
  const ev = (fn, arg) => page.evaluate(fn, arg);
  await advance(page, freeNow, "hall intro");
  await holdUntil(page, "d", () => !!UI.choice, "group blocks the way");
  const before = await ev(() => State.bars.sensorial);
  await key(page, choice === "wait" ? "1" : "2");
  await advance(page, freeNow, "block resolution");
  const r = { d: (await ev(() => State.bars.sensorial)) - before, says: await shown(page, "hall", "say"), errors, page, ctx, ev };
  return r;
}
{
  const W = await hallRun("wait");
  const P = await hallRun("pass");
  const wl = await W.ev(() => ES.hall.waitLine), pl = await W.ev(() => ES.hall.passLine);
  check(W.d === 4 && P.d === 8, `waiting vs passing differ in sensorial (+${W.d} vs +${P.d})`);
  check(W.says.includes(wl) && !W.says.includes(pl) && P.says.includes(pl) && !P.says.includes(wl), "waiting and passing play different lines");
  await P.ctx.close();
  const { page, ev, errors } = W;
  // the light strip cannot be avoided: walking right always stops at the trigger with a choice
  await holdUntil(page, "d", () => !!UI.choice || (Scene.local.light && !!UI.dlg), "light strip");
  const lx = await ev(() => Scene.lucia.x), strip = await ev(() => SCENES.hall.strip);
  check(lx < strip.from, `the light strip stops her before it (x ${Math.round(lx)} < ${strip.from})`);
  await advance(page, (s) => s.choice, "light choice");
  await page.screenshot({ path: path.join(OUT, "40_hall_light_choice.png") });
  const s0 = await ev(() => State.bars.sensorial);
  await key(page, "2");
  await advance(page, freeNow, "cross slowly");
  check(await ev(() => State.bars.sensorial) - s0 === 11 && await ev(() => Scene.lucia.x) > strip.to, "crossing slowly: +11 sensorial and she ends past the strip");
  // the music board shows no text
  await teleport(page, 456); await wait(page, 120);
  const logLen = await ev(() => G.log.length), sb = await ev(() => State.bars.sensorial), eb = await ev(() => State.empathy);
  await key(page, "e");
  await wait(page, 600);
  await page.screenshot({ path: path.join(OUT, "41_hall_music_board.png") });
  await advance(page, freeNow, "music board");
  check(await ev(() => G.log.length) === logLen, "the music board shows no text");
  check(await ev(() => State.bars.sensorial) === sb - 6 && await ev(() => State.empathy) === eb + 4, "music board: sensorial -6, empathy +4");
  check(errors.length === 0, `no console errors in the hallway (${errors.join(" | ") || "none"})`);
  await W.ctx.close();
}

}
if (want("w1")) {
// ---------- step 5: workshop morning acceptance (join + nod: the gap twice; OP1 and OP2 take no input) ----------
{
  const { page, ctx, errors } = await open("?scene=w1&fast=1");
  const ev = (fn, arg) => page.evaluate(fn, arg);
  await advance(page, freeNow, "professor");
  await holdUntil(page, "a", () => !!UI.choice, "Momento A");
  await page.screenshot({ path: path.join(OUT, "50_w1_momentA.png") });
  await key(page, "1");                                     // join
  await advance(page, (s) => s.gap, "gap in A");
  await page.screenshot({ path: path.join(OUT, "51_w1_gapA.png") });
  await advance(page, (s) => s.choice, "Momento B");
  await key(page, "3");                                     // nod
  await advance(page, (s) => s.gap, "gap in B");
  const t0 = Date.now(); let frozen = false;
  while (Date.now() - t0 < 30000) {
    const s = await UIState(page);
    if (await ev(() => Scene.frozen)) { frozen = true; break; }
    if ((s.dlg || s.gap) && !s.auto) await key(page, "e"); else await wait(page, 60);
  }
  check(frozen, "OP1 starts: movement and input frozen");
  const x0 = await ev(() => Scene.lucia.x), hp0 = await ev(() => State.headphones);
  await page.keyboard.down("a"); await wait(page, 300); await page.keyboard.up("a"); await key(page, "h");
  check(await ev(() => Scene.lucia.x) === x0 && await ev(() => State.headphones) === hp0, "during a missed opportunity, A and H do nothing");
  await page.screenshot({ path: path.join(OUT, "52_w1_op1.png") });
  await page.waitForFunction(() => State.misses === 2 && !G.busy, null, { timeout: 40000 }).catch(() => {});
  check(await ev(() => State.misses) === 2, "OP1 and OP2 play to the end on their own (misses 2)");
  const gaps = await shown(page, "w1", "gap"), W = await ev(() => ES.w1);
  check(gaps.length === 2 && gaps[0] === W.aJoinInner && gaps[1] === W.nodInner, `the gap appears exactly in A (join) and B (nod) (${gaps.length})`);
  check(await ev(() => !Scene.hotspot("exit").locked), "the exit opens after Momento D");
  check(errors.length === 0, `no console errors in workshop p1 (${errors.join(" | ") || "none"})`);
  await ctx.close();
}

}
if (want("run")) {
// ---------- full path from the title (fast text): room -> hall -> w1 -> cafe -> w2 -> noise -> ret -> summary ----------
{
  const { page, ctx, errors } = await open("?fast=1");
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const at = async (id) => { await advance(page, (s) => s.id === id && freeNow(s), `reach ${id}`, 40000); };
  await key(page, "Enter");
  await at("room");
  await teleport(page, 160); await wait(page, 80); await key(page, "e"); await advance(page, freeNow, "window");
  await teleport(page, 295); await wait(page, 80); await key(page, "e"); await advance(page, freeNow, "phone");
  await page.screenshot({ path: path.join(OUT, "60_run_room.png") });
  await teleport(page, 885); await wait(page, 80); await key(page, "e");
  await at("hall");
  await holdUntil(page, "d", () => !!UI.choice, "block"); await key(page, "1"); await advance(page, freeNow, "block");
  await holdUntil(page, "d", () => !!UI.choice || !!UI.dlg, "light"); await advance(page, (s) => s.choice, "light choice"); await key(page, "1"); await advance(page, freeNow, "light");
  await teleport(page, 640); await wait(page, 80); await key(page, "e"); await advance(page, freeNow, "note");
  await page.screenshot({ path: path.join(OUT, "61_run_hall.png") });
  await teleport(page, 922); await wait(page, 80); await key(page, "e");
  await advance(page, (s) => s.id === "w1", "to w1");
  await advance(page, freeNow, "prof");
  await holdUntil(page, "a", () => !!UI.choice, "A"); await key(page, "2");        // ask a classmate
  await advance(page, (s) => s.choice, "B"); await key(page, "2");                 // whiteboard guide
  await page.waitForFunction(() => !(Scene.hotspot("exit") || { locked: true }).locked && !G.busy, null, { timeout: 60000 }).catch(() => {});
  await advance(page, freeNow, "after OP2");
  await page.screenshot({ path: path.join(OUT, "62_run_w1.png") });
  await teleport(page, 940); await wait(page, 80); await key(page, "e");
  await advance(page, (s) => s.id === "cafe", "to cafe");
  await advance(page, (s) => !!s.hint || s.breath, "headphones prompt");
  await page.screenshot({ path: path.join(OUT, "63_run_cafe_prompt.png") });
  checkContrast(await auditContrast(page), "cafeteria headphones hint");
  await key(page, "h");
  // breathe: hold Space while inhaling, release while exhaling
  let shot = false;
  for (let i = 0; i < 600; i++) {
    const b = await ev(() => ({ a: Breath.active, ph: Breath.phase, t: Breath.t }));
    if (!b.a) break;
    if (b.ph === "in") await page.keyboard.down(" "); else await page.keyboard.up(" ");
    if (!shot && b.ph === "out") { await page.screenshot({ path: path.join(OUT, "64_run_breathing.png") }); checkContrast(await auditContrast(page), "breathing minigame"); shot = true; }
    await wait(page, 40);
  }
  await page.keyboard.up(" ");
  const acc = await ev(() => Breath.accs || []);
  check(acc.length === 3 && acc.every((a) => a > 0.7), `three breathing cycles, in rhythm (${acc.map((a) => a.toFixed(2)).join(", ")})`);
  await page.waitForFunction(() => !Scene.hotspot("exit").locked && !G.busy, null, { timeout: 30000 }).catch(() => {});
  await advance(page, freeNow, "after breathing");
  await teleport(page, 940); await wait(page, 80); await key(page, "e");
  await advance(page, (s) => s.id === "w2", "to w2");
  await advance(page, (s) => s.gap, "OP3 gap", 40000);
  await page.screenshot({ path: path.join(OUT, "65_run_w2_op3.png") });
  await advance(page, (s) => !!s.hint, "close your eyes", 40000);
  check(await ev(() => State.g) === 100, "breaking point: Estado de Lucía at 100");
  await page.screenshot({ path: path.join(OUT, "66_run_w2_break.png") });
  checkContrast(await auditContrast(page), "close-your-eyes hint at peak pressure");
  await key(page, "e");
  await advance(page, (s) => s.id === "noise" && freeNow(s) && true, "to noise", 20000);
  await page.waitForFunction(() => Scene.local.started && !G.busy, null, { timeout: 20000 }).catch(() => {});
  await advance(page, freeNow, "noise intro");
  await page.screenshot({ path: path.join(OUT, "67_run_noise.png") });
  checkContrast(await auditContrast(page), "The Noise tips");
  const zones = await ev(() => SCENES.noise.zones);
  for (const x of zones) {
    await advance(page, freeNow, "noise free");
    await teleport(page, x); await wait(page, 100);
    await key(page, "q"); await key(page, "e");
  }
  check(await ev(() => Noise.unfixed()) === 0 || await ev(() => Scene.id) !== "noise", "every zone fixed with Silencio then Armonía");
  await page.screenshot({ path: path.join(OUT, "68_run_noise_fixed.png") });
  await advance(page, (s) => s.id === "ret", "to return", 30000);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "69_run_return.png") });
  await advance(page, (s) => s.mode === "summary", "to summary", 30000);
  await wait(page, 2600);
  await page.screenshot({ path: path.join(OUT, "70_summary_1.png") });
  checkContrast(await auditContrast(page), "summary page 1");
  await key(page, "e"); await wait(page, 3400);
  await page.screenshot({ path: path.join(OUT, "71_summary_2.png") });
  checkContrast(await auditContrast(page), "summary page 2");
  const st = await ev(() => ({ clues: State.clues.size, misses: State.misses, worked: State.worked, gaps: G.log.filter((l) => l.kind === "gap").map((l) => l.scene) }));
  check(st.clues === 3 && st.misses === 3 && st.worked === 3, `summary data: clues ${st.clues}/6, misses ${st.misses}/3, worked ${st.worked}/3`);
  check(st.gaps.length === 1 && st.gaps[0] === "w2", `with ask + board, the only gap is OP3 (${st.gaps.join(",")})`);
  check(!(await shown(page, "cafe", "gap")).length, "no gap in the cafeteria");
  await key(page, "e");
  check(await mode(page) === "title", "Volver al inicio returns to the title");
  check(errors.length === 0, `no console errors in the full run (${errors.join(" | ") || "none"})`);
  await ctx.close();
}

}
if (want("pressure")) {
// ---------- step 8: pressure visuals, reduced effects, synth audio ----------
for (const reduce of [false, true]) {
  const { page, ctx, errors } = await open(`?scene=w2&fast=1${reduce ? "&reduce=1" : ""}`);
  await wait(page, 1500);
  await page.evaluate(() => State.setGeneral(100));
  await page.waitForFunction(() => FX.p > 0.85, null, { timeout: 10000 }).catch(() => {});
  const f = await page.evaluate(() => ({ filter: FX.filter(), p: FX.p, dust: FX.parts.filter((q) => q.kind === "dust").length, glow: FX.hairGlow() }));
  await page.screenshot({ path: path.join(OUT, `80_pressure_${reduce ? "reduced" : "full"}.png`) });
  if (reduce) check(f.filter === "" && f.dust <= 14, `reduced effects: no world filter at peak pressure, calmer particles (${f.dust} motes)`);
  else check(/saturate\(1\.4/.test(f.filter) && /contrast/.test(f.filter) && !/grayscale/.test(f.filter), `peak pressure raises saturation and contrast, never grayscale (${f.filter})`);
  check(f.glow > 0.6, `Lucía's hair glows at high pressure (${f.glow.toFixed(2)})`);
  checkContrast(await auditContrast(page), `w2 at peak pressure${reduce ? " (reduced)" : ""}`);
  check(errors.length === 0, `no console errors (pressure${reduce ? ", reduced" : ""})`);
  await ctx.close();
}
{
  const { page, ctx, errors } = await open("?fast=1");
  check(await page.evaluate(() => Sound.ctx === null), "no audio context before the first gesture");
  await key(page, "Enter");
  await page.waitForFunction(() => Scene.id === "room", null, { timeout: 8000 });
  await wait(page, 500);
  const a = await page.evaluate(() => ({ ok: !!Sound.ctx, state: Sound.ctx && Sound.ctx.state, mood: Sound.cur && Sound.cur.mood }));
  check(a.ok && a.mood === "room", `synth audio starts after the first key and plays the room mood (${a.state}, ${a.mood})`);
  await page.evaluate(() => setHeadphones(true));
  check(await page.evaluate(() => Sound.lp.frequency.value < 20000 || Sound.muffled), "headphones engage the low-pass");
  await page.evaluate(() => { Sound.sfx("chime"); Sound.sfx("whoosh"); Sound.sfx("chord"); Sound.music("noise"); Sound.music("resolve"); });
  await wait(page, 600);
  check(errors.length === 0, `no console errors from the synth (${errors.join(" | ") || "none"})`);
  await ctx.close();
}

}
if (want("play")) {
// ---------- step 9: playtest paths ----------
// Momento A "Esperar y observar" + Momento B "Preguntar directamente"; E guard on the whiteboard and exit
{
  const { page, ctx, errors } = await open("?scene=w1&fast=1");
  const ev = (fn, arg) => page.evaluate(fn, arg);
  await advance(page, freeNow, "professor");
  // the whiteboard guide can be read before Momento A (it is there for everyone)
  await teleport(page, 583); await wait(page, 100);
  await key(page, "e"); await advance(page, freeNow, "board");
  check(await ev(() => Scene.runs.board === 1 && State.worked === 1), "whiteboard read: worked +1, E guard held (runs 1)");
  await holdUntil(page, "a", () => !!UI.choice, "Momento A");
  const e0 = await ev(() => State.empathy);
  await key(page, "3");
  await advance(page, (s) => s.choice, "Momento B");
  check(await ev(() => State.flags.waited) && await ev(() => State.empathy) === e0 + 3, "observing in A: flag set, empathy +3, no bar raised");
  await key(page, "1");
  await advance(page, (s) => s.frozen, "until OP1 starts");
  check(await ev(() => State.raised.cognitiva) === 24, `asking Mateo after not asking in A: cognitiva 10 + 6 + 8 (${await ev(() => State.raised.cognitiva)})`);
  check((await shown(page, "w1", "gap")).length === 0, "no gap when she observes and asks");
  await page.waitForFunction(() => State.misses === 2 && !G.busy, null, { timeout: 40000 }).catch(() => {});
  await teleport(page, 940); await wait(page, 100);
  await key(page, "e");
  await advance(page, (s) => s.id === "cafe", "exit to cafeteria");
  check(await ev(() => Scene.id === "cafe"), "workshop exit leads to the cafeteria");
  check(errors.length === 0, `no console errors (observe/ask path) (${errors.join(" | ") || "none"})`);
  await ctx.close();
}
// Breathing without following the rhythm: no failure, less relief, "Otra vez. Sin prisa."
{
  const { page, ctx, errors } = await open("?scene=cafe&fast=1");
  const ev = (fn, arg) => page.evaluate(fn, arg);
  await page.evaluate(() => { State.bump("sensorial", 30); State.bump("social", 20); });
  await advance(page, (s) => !!s.hint, "headphones prompt");
  await key(page, "h");
  const msgs = new Set();
  for (let i = 0; i < 400; i++) { const b = await ev(() => ({ a: Breath.active, m: Breath.msgT > 0 ? Breath.msg : null })); if (b.m) msgs.add(b.m); if (!b.a) break; await wait(page, 40); }
  const r = await ev(() => ({ accs: Breath.accs, s: State.bars.sensorial, retry: ES.ui.breathRetry }));
  check(r.accs.length === 3 && r.accs.every((a) => a <= 0.55) && msgs.has(r.retry), `never holding Space: three cycles, low accuracy, "${r.retry}" shown`);
  check(r.s > 0 && r.s < 30, `still some relief, no failure (sensorial ${r.s.toFixed(1)} from 30)`);
  await advance(page, (s) => freeNow(s), "after breathing");
  check(await ev(() => !Scene.hotspot("exit").locked) && (await shown(page, "cafe", "gap")).length === 0, "cafeteria continues, no gap");
  check(errors.length === 0, `no console errors (breathing) (${errors.join(" | ") || "none"})`);
  await ctx.close();
}
// Hallway hotspots: E guard and empathy once
{
  const { page, ctx, errors } = await open("?scene=hall&fast=1");
  const ev = (fn, arg) => page.evaluate(fn, arg);
  await advance(page, freeNow, "hall intro");
  await holdUntil(page, "d", () => !!UI.choice, "block"); await key(page, "1"); await advance(page, freeNow, "block");
  await holdUntil(page, "d", () => !!UI.choice || !!UI.dlg, "light"); await advance(page, (s) => s.choice, "light choice"); await key(page, "1"); await advance(page, freeNow, "light");
  for (const [id, x] of [["design", 640], ["flyers", 792]]) {
    const e0 = await ev(() => State.empathy);
    await teleport(page, x); await wait(page, 100); await key(page, "e"); await advance(page, freeNow, id);
    await key(page, "e"); await advance(page, freeNow, id + " again");
    const r = await ev((id) => ({ runs: Scene.runs[id], emp: State.empathy }), id);
    check(r.runs === 2 && r.emp === e0 + 4, `${id}: E guard holds, empathy +4 once (${e0} -> ${r.emp})`);
  }
  check(errors.length === 0, `no console errors (hall hotspots) (${errors.join(" | ") || "none"})`);
  await ctx.close();
}
// Quit in the middle of a scene and start a new day
{
  const { page, ctx, errors } = await open("?scene=w1&fast=1");
  const ev = (fn, arg) => page.evaluate(fn, arg);
  await advance(page, freeNow, "professor");
  await holdUntil(page, "a", () => !!UI.choice, "Momento A");
  await key(page, "Escape"); await key(page, "ArrowDown"); await key(page, "ArrowDown"); await key(page, "ArrowDown"); await key(page, "Enter");
  check(await ev(() => G.pauseConfirm), "pause during a choice, Salir al menú asks to confirm");
  await key(page, "ArrowUp"); await key(page, "Enter");
  check(await mode(page) === "title", "quit mid-scene returns to the title");
  await key(page, "Enter");
  await advance(page, (s) => s.id === "room" && freeNow(s), "new day", 15000);
  const st = await ev(() => ({ g: State.g, e: State.empathy, misses: State.misses, choice: !!UI.choice, x: Scene.lucia.x }));
  check(st.g === 0 && st.e === 0 && st.misses === 0 && !st.choice && st.x === 90, "a new day starts clean in the room (old script stopped)");
  await wait(page, 1500);
  check(await ev(() => Scene.id === "room" && !UI.choice), "nothing from the old workshop script leaks into the new day");
  check(errors.length === 0, `no console errors (quit and restart) (${errors.join(" | ") || "none"})`);
  await ctx.close();
}

}
if (want("step1")) {
// Windows 125 % display: world pixels must stay an integer number of device pixels
{
  const { page, ctx, errors } = await open("?reduce=1", { width: 1280, height: 720 }, 1.25);
  const s = await page.evaluate(() => ({ S: UI.S, reduce: Settings.reduce, cw: document.getElementById("ui").width }));
  check(Number.isInteger(s.S) && s.cw === 572 * s.S, `integer device scale at 125 % (S=${s.S})`);
  check(s.reduce, "?reduce=1 turns on reduced effects");
  check(errors.length === 0, "no console errors at 125 %");
  await ctx.close();
}

}
await browser.close();
server.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
