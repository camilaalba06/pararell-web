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
  await page.waitForFunction(() => window.G && G.mode === "title", null, { timeout: 15000 });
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
  await key(page, "Escape");
  check(await mode(page) === "title" && await page.evaluate(() => UI.menu) === 1, "Esc returns to title");

  // Start with the mouse, fade in, walk right with D, Esc back to title
  const r = await page.evaluate(() => { const b = document.getElementById("ui").getBoundingClientRect(), m = UI.menuRects[0]; return { x: b.left + (m.x + m.w / 2) / 572 * b.width, y: b.top + (m.y + m.h / 2) / 322 * b.height }; });
  await page.mouse.move(r.x, r.y); await page.mouse.down(); await page.mouse.up();
  await page.waitForFunction(() => G.mode === "play", null, { timeout: 5000 });
  check(true, "mouse click on Empezar starts the game");
  await wait(page, 2200);
  const x0 = await page.evaluate(() => G.sandbox.x);
  await page.keyboard.down("d"); await wait(page, 1000); await page.keyboard.up("d");
  const x1 = await page.evaluate(() => G.sandbox.x);
  check(x1 - x0 > 45 && x1 - x0 < 75, `D moves Lucía at ~60 px/s (moved ${Math.round(x1 - x0)} px)`);
  await page.screenshot({ path: path.join(OUT, "03_play.png") });
  await key(page, "Escape");
  check(await mode(page) === "title", "Esc leaves the sandbox");
  check(errors.length === 0, `no console errors (${errors.join(" | ") || "none"})`);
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
