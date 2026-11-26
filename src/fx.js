"use strict";
// World effects. Stress is shown with saturation, contrast, vignette and a slight chromatic ghost at peaks.
// Never grayscale. Settings.reduce: no filter, no ghost, no flicker, calmer particles.

const FX = {
  p: 0,                 // smoothed pressure (State.g / 100)
  def: null, parts: [], blur: 0, blurTo: 0, buf: null,

  enterScene(def) {
    this.def = def; this.parts = []; this.blur = 0; this.blurTo = 0;
    if (def.light === "morning" || def.light === "noon") this.spawn("dust", Settings.reduce ? 14 : 36);
  },
  spawn(kind, n, x0 = 0, x1 = WORLD_W, y0 = 20, y1 = 290) {
    for (let i = 0; i < n; i++) {
      const p = { kind, x: rnd(x0, x1), y: rnd(y0, y1), t: rnd(0, 6), ph: rnd(0, 6.28), life: rnd(2.5, 4) };
      const k = Settings.reduce ? 0.4 : 1;
      if (kind === "dust") { p.vx = rnd(-3, 3) * k; p.vy = rnd(-1.5, 2) * k; p.s = rnd(1, 2); }
      if (kind === "note") { p.vx = rnd(-5, 5) * k; p.vy = rnd(-16, -9) * k; p.t = 0; }
      this.parts.push(p);
    }
  },
  notes(x, y) { this.spawn("note", Settings.reduce ? 6 : 14, x - 50, x + 50, y - 10, y + 40); },
  closeEyes() { this.blurTo = Settings.reduce ? 0 : 5; },

  update(dt) {
    this.p = lerp(this.p, State.g / 100, 1 - Math.exp(-dt * 1.5));
    this.blur += clamp(this.blurTo - this.blur, -dt * 4, dt * 4);
    for (const p of this.parts) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === "dust") { if (p.x < 0) p.x = WORLD_W; if (p.x > WORLD_W) p.x = 0; if (p.y < 20) p.y = 290; if (p.y > 290) p.y = 20; }
    }
    this.parts = this.parts.filter((p) => !(p.kind === "note" && p.t > p.life));
  },

  // The filter string applied to everything drawn in the world (actors add their own on top of it).
  filter() {
    const f = [];
    if (!Settings.reduce && this.p > 0.02 && !(this.def && this.def.inner)) f.push(`saturate(${(1 + 0.5 * this.p).toFixed(3)}) contrast(${(1 + 0.18 * this.p).toFixed(3)})`);
    if (this.blur > 0.05) f.push(`blur(${this.blur.toFixed(2)}px)`);
    return f.join(" ");
  },
  beginWorld(ctx) { ctx.filter = this.filter() || "none"; },
  hairGlow() { return this.def && this.def.inner ? 0 : clamp((this.p - 0.45) / 0.55, 0, 1); },

  // Morning: slow diagonal light shafts. Afternoon: warmer and harder.
  drawLight(ctx, cam) {
    const L = this.def && this.def.light;
    if (L !== "morning" && L !== "afternoon" && L !== "noon") return;
    const warm = L === "afternoon", t = performance.now() / 1000;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const base = 80 + i * 190 - cam * 0.85, sway = Settings.reduce ? 0 : Math.sin(t * 0.15 + i) * 8;
      const a = (warm ? 0.085 : 0.05) * (Settings.reduce ? 0.7 : 1);
      ctx.fillStyle = warm ? `rgba(255,170,90,${a})` : `rgba(255,236,200,${a})`;
      ctx.beginPath();
      ctx.moveTo(base + sway, 0); ctx.lineTo(base + (warm ? 46 : 70) + sway, 0);
      ctx.lineTo(base + (warm ? 156 : 190) + sway, 300); ctx.lineTo(base + 110 + sway, 300);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  },
  // Hallway: the strip of direct light on the floor. It just exists (a physical stimulus).
  drawStrip(ctx, cam, st, floor) {
    const t = performance.now() / 1000, a = Settings.reduce ? 0.32 : 0.34 + Math.sin(t * 0.8) * 0.04;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, "rgba(255,246,220,0)"); g.addColorStop(0.55, `rgba(255,246,220,${a * 0.35})`); g.addColorStop(1, `rgba(255,250,235,${a})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(st.from - cam - 40, 0); ctx.lineTo(st.to - cam - 60, 0);
    ctx.lineTo(st.to - cam, floor + 16); ctx.lineTo(st.from - cam, floor + 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,252,240,${a * 0.9})`; ctx.fillRect(st.from - cam, floor - 6, st.to - st.from, 22);
    ctx.restore();
  },

  endWorld(ctx, cam) {
    ctx.filter = "none";
    const def = this.def, p = this.p;
    if (def && def.light === "afternoon") {             // warm tint on the same assets
      ctx.save(); ctx.globalCompositeOperation = "soft-light"; ctx.fillStyle = "rgba(255,150,70,.35)"; ctx.fillRect(0, 0, VW, VH); ctx.restore();
    }
    for (const q of this.parts) {
      const sx = Math.round(q.x - cam), sy = Math.round(q.y);
      if (sx < -4 || sx > VW + 4) continue;
      if (q.kind === "dust") {
        const tw = Settings.reduce ? 0.6 : 0.5 + 0.5 * Math.sin(q.t * 1.7 + q.ph);
        ctx.fillStyle = `rgba(255,244,210,${0.12 + 0.3 * tw})`; ctx.fillRect(sx, sy, q.s, q.s);
      } else if (q.kind === "note") {
        const a = clamp(1 - q.t / q.life, 0, 1);
        ctx.fillStyle = `rgba(80,110,200,${a})`;
        ctx.fillRect(sx, sy, 3, 3); ctx.fillRect(sx + 3, sy - 6, 1, 7); ctx.fillRect(sx + 3, sy - 6, 3, 1);
      }
    }
    // chromatic ghost at peaks: a faint copy offset 2 px
    if (!Settings.reduce && p > 0.8 && !(def && def.inner)) {
      if (!this.buf) { this.buf = document.createElement("canvas"); this.buf.width = VW; this.buf.height = VH; }
      const b = this.buf.getContext("2d"); b.clearRect(0, 0, VW, VH); b.drawImage(ctx.canvas, 0, 0);
      ctx.save(); ctx.globalAlpha = Math.min(0.12, (p - 0.8) * 0.6); ctx.globalCompositeOperation = "screen";
      ctx.drawImage(this.buf, 2, 0); ctx.restore();
    }
    if (p > 0.01 || (def && def.inner)) {
      const va = def && def.inner ? 0.35 : 0.45 * p;
      const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VW * 0.62);
      g.addColorStop(0, "rgba(10,8,20,0)"); g.addColorStop(1, `rgba(10,8,20,${va})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
  },
};
