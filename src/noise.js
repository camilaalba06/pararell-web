"use strict";
// The Noise: Lucía's inner world. No combat. Silencio (Q) quiets a zone for a few seconds,
// Armonía (E) fixes a quiet zone for good. Resolves when every zone is fixed.

// Broken pieces of the real workshop (crops of T01_workshop.png), drifting at different depths.
const NOISE_PIECES = [
  { sx: 0, sy: 10, sw: 180, sh: 185, x: 70, y: 40, depth: 0.35, rot: -0.12 },    // window
  { sx: 425, sy: 65, sw: 318, sh: 130, x: 470, y: 30, depth: 0.5, rot: 0.06 },   // whiteboard
  { sx: 548, sy: 4, sw: 64, sh: 64, x: 300, y: 150, depth: 0.7, rot: 0.2 },      // clock
  { sx: 765, sy: 25, sw: 190, sh: 125, x: 820, y: 60, depth: 0.4, rot: -0.08 },  // shelf
  { sx: 20, sy: 212, sw: 320, sh: 34, x: 160, y: 250, depth: 0.85, rot: 0.05 },  // table edge
];

const Noise = {
  setup() {
    const def = Scene.def, frags = ES.w2.noise.filter((l) => l !== ES.noise.open);
    this.zones = def.zones.map((x, i) => ({ x, state: "loud", t: 0, frags: [] }));
    frags.forEach((text, i) => {
      const z = this.zones[i % this.zones.length];
      z.frags.push({ text, dx: rnd(-40, 40), dy: rnd(40, 200), ph: rnd(0, 6.28), size: rnd(8, 11) });
    });
    this.sparks = Array.from({ length: Settings.reduce ? 40 : 90 }, () => ({ x: rnd(0, WORLD_W), y: rnd(0, VH), vx: rnd(-10, 10), vy: rnd(-8, 8), ph: rnd(0, 6.28), d: rnd(0.3, 1) }));
    this.t = 0;
  },
  unfixed() { return this.zones.filter((z) => z.state !== "fixed").length; },
  loud() { return this.zones.filter((z) => z.state === "loud").length; },
  near() {
    let best = null, bd = Infinity;
    for (const z of this.zones) {
      if (z.state === "fixed") continue;
      const d = Math.abs(Scene.lucia.x - z.x);
      if (d < Scene.def.reach && d < bd) { best = z; bd = d; }
    }
    return best;
  },
};

SCRIPTS.noise = {
  forward() {
    if (!Scene.local.started || Scene.local.done || !Noise.zones) return { wait: true };
    const L = Scene.lucia.x, open = Noise.zones.filter((z) => z.state !== "fixed");
    if (!open.length) return { wait: true };
    const z = open.reduce((a, b) => (Math.abs(a.x - L) < Math.abs(b.x - L) ? a : b));
    return { x: z.x, key: z.state === "loud" ? "q" : "e", zone: true };
  },
  async enter(S) {
    Noise.setup();
    Scene.local.started = false;
    await S.fade(0, 1.4);
    await S.think(ES.noise.enter);
    Scene.local.started = true;
  },
  update(dt, free) {
    const loc = Scene.local, T = TUNING;
    Noise.t += dt;
    const speed = 0.6 + Noise.loud() / 7;
    for (const p of Noise.sparks) {
      p.x += p.vx * dt * speed; p.y += p.vy * dt * speed;
      if (p.x < 0) p.x += WORLD_W; if (p.x > WORLD_W) p.x -= WORLD_W; if (p.y < 0) p.y += VH; if (p.y > VH) p.y -= VH;
    }
    for (const z of Noise.zones) {
      if (z.state === "quiet") {
        z.t -= dt;
        if (z.t <= 0) {                                  // it grows back if it was only silenced
          z.state = "loud";
          if (!loc.tip) { loc.tip = true; Scene.run((S) => S.think(ES.noise.tip)); }
        }
      }
    }
    Sound.noiseLevel = Noise.loud() / 7;
    if (!loc.started) return;
    // "Estado de Lucía" follows the zones that are not yet in their place
    State.setGeneral(T.bars.noiseFloor + (100 - T.bars.noiseFloor) * Noise.unfixed() / 7);
    if (Noise.unfixed() === 0 && !loc.done) { loc.done = true; Scene.run(SCRIPTS.noise.resolve); return; }
    loc.zone = free ? Noise.near() : null;
    if (!loc.zone) return;
    const z = loc.zone;
    if (z.state === "loud" && Input.was("q")) {
      Input.consume(); z.state = "quiet"; z.t = T.timing.silencioSeconds; Sound.sfx("whoosh");
    } else if (z.state === "quiet" && Input.was("e")) {
      Input.consume(); z.state = "fixed"; Sound.sfx("chord");
      for (const f of z.frags) f.fixedAt = Noise.t;
    }
  },
  async resolve(S) {
    Sound.music("resolve");
    await S.think(ES.noise.openThink);
    await S.think(ES.noise.done);
    await S.wait(Settings.fast ? 0.1 : 1);
    await S.goto("ret");
  },

  drawBack(ctx, cam) {
    // dark navy gradient, never flat black
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, "#0B1030"); g.addColorStop(0.6, "#141B4A"); g.addColorStop(1, "#1C2457");
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    const bg = Assets.bg("work"), t = Noise.t, loud = Noise.loud() / 7;
    if (bg) {
      for (const p of NOISE_PIECES) {
        const drift = Settings.reduce ? 0 : Math.sin(t * 0.3 + p.x) * 6;
        const x = p.x - cam * p.depth, y = p.y + drift;
        ctx.save();
        ctx.translate(x + p.sw / 2, y + p.sh / 2);
        ctx.rotate(p.rot + (Settings.reduce ? 0 : Math.sin(t * 0.2 + p.y) * 0.03));
        ctx.globalAlpha = 0.55 + 0.25 * p.depth;
        if (!Settings.reduce) ctx.filter = `saturate(${1.4 + loud * 0.6}) contrast(1.1)`;
        ctx.drawImage(bg, p.sx, p.sy, p.sw, p.sh, -p.sw / 2, -p.sh / 2, p.sw, p.sh);
        ctx.restore();
      }
    }
    // electric-blue sparks
    for (const p of Noise.sparks) {
      const a = (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.3 + p.ph))) * p.d;
      ctx.fillStyle = `rgba(125,184,255,${a})`;
      const sx = ((p.x - cam * p.d) % WORLD_W + WORLD_W) % WORLD_W;
      if (sx < VW) ctx.fillRect(Math.round(sx), Math.round(p.y), p.d > 0.7 ? 2 : 1, p.d > 0.7 ? 2 : 1);
    }
    // a soft glow where each zone sits; brighter when loud
    for (const z of Noise.zones) {
      if (z.state === "fixed") continue;
      const x = z.x - cam, a = z.state === "loud" ? 0.28 : 0.1;
      const gr = ctx.createRadialGradient(x, 150, 4, x, 150, 70);
      gr.addColorStop(0, `rgba(90,150,255,${a})`); gr.addColorStop(1, "rgba(90,150,255,0)");
      ctx.fillStyle = gr; ctx.fillRect(x - 70, 80, 140, 140);
    }
  },

  // Text fragments go on the crisp UI layer.
  drawUI(ui, cam) {
    const t = Noise.t, u = ui.u;
    for (const z of Noise.zones) {
      for (const f of z.frags) {
        let x = z.x - cam + f.dx, y = f.dy, alpha = 1, size = f.size, color = COL.paleBlue;
        if (z.state === "loud" && !Settings.reduce) { x += Math.sin(t * 7 + f.ph) * 1.2; y += Math.cos(t * 5 + f.ph) * 1.2; }
        if (z.state === "quiet") { alpha = 0.45; color = COL.blue; }
        if (z.state === "fixed") {                         // dims and drifts to the background
          const k = clamp((t - f.fixedAt) / 2.5, 0, 1);
          alpha = lerp(1, 0.22, k); size = lerp(f.size, 7, k); y -= 18 * k;
        }
        if (x < -100 || x > VW + 100) continue;
        u.globalAlpha = alpha; ui.text(f.text, x, y, { size, align: "center", color, italic: z.state === "fixed", outline: "#0B1030" }); u.globalAlpha = 1;
      }
    }
    // "Oye, ¿todo bi—" floats unfinished, always
    const ox = 480 - cam * 0.6 + Math.sin(t * 0.4) * 20;
    u.globalAlpha = 0.8; ui.text(ES.noise.open, ox, 22 + Math.sin(t * 0.7) * 4, { size: 9, align: "center", color: COL.ink, outline: "#0B1030" }); u.globalAlpha = 1;
    // Silencio / Armonía prompt over the nearest zone, and the two tips at the bottom
    const z = Scene.local.zone;
    if (z && !UI.blocking()) ui.drawKeyPrompt(z.x - cam, 118, z.state === "loud" ? ES.ui.silencio : ES.ui.armonia);
    if (Scene.local.started && !UI.blocking()) {
      ui.panel(VW / 2 - 200, VH - 34, 400, 28, 0.85);
      ui.text(`${ES.ui.silencio}: ${ES.ui.silencioTip}`, VW / 2, VH - 31, { size: 7.5, align: "center", color: COL.paleBlue });
      ui.text(`${ES.ui.armonia}: ${ES.ui.armoniaTip}`, VW / 2, VH - 19, { size: 7.5, align: "center", color: COL.cream });
    }
  },
};
