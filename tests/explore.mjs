// Soft-lock explorer. Plays a scene like a player who does not know where to go: answers every
// line and choice, sweeps the whole room both ways pressing E at every prompt, tries H / Q / Enter.
// A "full sweep" that produces no narrative progress (new text shown, state change, scene change) is a soft-lock.
// Usage: node explore.mjs [scene ...] [--seed N]      (exports explore() for smoke.mjs)
import { chromium } from "playwright-core";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json" };

export function serve() {
  const server = http.createServer((req, res) => {
    let p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
    if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" });
    res.end(fs.readFileSync(p));
  });
  return new Promise((r) => server.listen(0, () => r(server)));
}

// Narrative signature: walking around is not progress; new text, state, flags, unlocked hotspots are.
const SIG = () => JSON.stringify({
  id: Scene.id, mode: G.mode, texts: [...new Set(G.log.map((l) => l.text))].length,
  st: [State.g, State.empathy, State.misses, State.worked, State.clues.size, State.headphones].map((v) => typeof v === "number" ? Math.round(v) : v),
  bars: Object.values(State.raised).map(Math.round), flags: Object.keys(State.flags).sort(),
  hot: (Scene.hot || []).filter((h) => h.enabled).map((h) => h.id), local: Object.keys(Scene.local || {}).filter((k) => Scene.local[k] === true).sort(),
  breath: Breath.active, noise: window.Noise && Noise.zones ? Noise.zones.map((z) => z.state[0]).join("") : "",
});

export async function explore(browser, base, scene, { seed = 1, maxSweeps = 14, log = () => {}, fast = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`${base}?scene=${scene}${fast ? "&fast=1" : ""}`);
  await page.waitForFunction(() => window.G && G.mode !== "boot");
  let rnd = seed; const rand = (n) => { rnd = (rnd * 16807) % 2147483647; return rnd % n; };
  const ev = (f, a) => page.evaluate(f, a);
  const st = () => ev(() => ({ id: Scene.id, mode: G.mode, dlg: !!UI.dlg, auto: !!((UI.dlg && UI.dlg.auto) || (UI.gapB && UI.gapB.auto)), gap: !!UI.gapB,
    choice: UI.choice ? UI.choice.opts.length : 0, busy: G.busy, waiting: !!Scene.waiter, breath: Breath.active, phase: Breath.phase, prompt: Scene.prompt ? Scene.prompt.id : (Scene.local && Scene.local.zone ? "zone" + Scene.local.zone.x : null),
    promptKey: Scene.prompt ? "e" : (Scene.local && Scene.local.zone ? (Scene.local.zone.state === "loud" ? "q" : "e") : null), x: Scene.lucia ? Scene.lucia.x : 0, card: !!UI.cardB }));
  const press = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(50); };
  const left = (s) => s.mode === "summary" ? scene !== "sum" : s.id !== scene;

  // Handle whatever is on screen until the world is free again (or the scene is left).
  async function settle(limitMs = 20000) {
    const t0 = Date.now();
    while (Date.now() - t0 < limitMs) {
      const s = await st();
      if (left(s)) return s;
      if (s.breath) { if (s.phase === "in") await page.keyboard.down(" "); else await page.keyboard.up(" "); await page.waitForTimeout(40); continue; }
      await page.keyboard.up(" ");
      if (s.choice) { await press(String(1 + rand(s.choice))); continue; }
      if ((s.dlg || s.gap) && !s.auto) { await press("e"); continue; }
      // the game is waiting for the player with nothing to read (a hint like "E · Cerrar los ojos"): try every key
      if (s.waiting && !s.dlg && !s.gap && !s.card) { await press(["e", "h", "q", "Enter"][rand(4)]); continue; }
      if (s.dlg || s.gap || s.card || s.busy) { await page.waitForTimeout(80); continue; }
      return s;
    }
    return st();
  }
  // Walk to one end, pressing E once at each new prompt on the way.
  async function sweep(dir) {
    const k = dir < 0 ? "a" : "d", seen = new Set();
    for (let i = 0; i < 400; i++) {
      let s = await st();
      if (left(s)) return;
      if (s.busy || s.dlg || s.choice || s.gap || s.breath || s.card) { await page.keyboard.up(k); await settle(); continue; }
      // use whatever the on-screen prompt asks for (E on hotspots; Q then E on a Noise zone)
      if (s.prompt && !seen.has(s.prompt)) {
        await page.keyboard.up(k); seen.add(s.prompt); await press(s.promptKey || "e"); await settle();
        const s2 = await st(); if (s2.prompt === s.prompt && s2.promptKey && s2.promptKey !== s.promptKey) { await press(s2.promptKey); await settle(); }
        continue;
      }
      if ((dir < 0 && s.x <= 25) || (dir > 0 && s.x >= 941)) { await page.keyboard.up(k); return; }
      await page.keyboard.down(k); await page.waitForTimeout(60);
    }
    await page.keyboard.up(k);
  }

  let result = { scene, ok: false, reason: "", sweeps: 0, errors };
  page.on("crash", () => errors.push("renderer crashed"));
  try {
  let s = await settle(30000);
  for (let n = 0; n < maxSweeps; n++) {
    if (left(s)) { result.ok = true; break; }
    const before = await ev(SIG);
    for (const k of ["h", "Enter", "e", "q", "1"]) { await press(k); s = await settle(); if (left(s)) break; }
    if (!left(s)) await sweep(rand(2) ? -1 : 1);
    if (!left(s)) await sweep(n % 2 ? 1 : -1);
    s = await settle(30000);
    result.sweeps = n + 1;
    if (left(s)) { result.ok = true; break; }
    const after = await ev(SIG);
    log(`${scene} sweep ${n + 1}: ${before === after ? "no progress" : "progress"}`);
    if (before === after) {
      result.reason = "soft-lock: a full sweep (walk both ways, E at every prompt, H/Q/Enter/1) changed nothing";
      result.state = await ev(() => ({ x: Math.round(Scene.lucia.x), busy: G.busy, frozen: Scene.frozen, waiter: !!Scene.waiter, hint: UI.hint,
        hot: Scene.hot.map((h) => `${h.id}:${h.enabled ? "on" : "off"}`), local: Scene.local, last: G.log.slice(-3).map((l) => l.text) }));
      await page.screenshot({ path: path.join(ROOT, "tests", "screens", `softlock_${scene}.png`) });
      break;
    }
  }
  } catch (err) { result.ok = false; result.reason = "page failed: " + String(err.message).split(String.fromCharCode(10))[0]; }
  if (!result.ok && !result.reason) result.reason = `did not leave the scene in ${maxSweeps} sweeps`;
  await ctx.close().catch(() => {});
  return result;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2), seedAt = args.indexOf("--seed");
  const seed = seedAt >= 0 ? Number(args[seedAt + 1]) : 1;
  const scenes = args.filter((a, i) => !a.startsWith("--") && i !== seedAt + 1);
  const server = await serve();
  const browser = await chromium.launch({ channel: "msedge" });
  for (const sc of scenes.length ? scenes : ["room", "hall", "w1", "cafe", "w2", "noise", "ret"]) {
    const r = await explore(browser, `http://localhost:${server.address().port}/`, sc, { seed, log: console.log, fast: !args.includes("--slow") });
    console.log(r.ok ? `OK   ${sc} (${r.sweeps} sweeps)` : `FAIL ${sc}: ${r.reason}`, r.state ? JSON.stringify(r.state) : "", r.errors.length ? r.errors.join(" | ") : "");
  }
  await browser.close(); server.close();
}
