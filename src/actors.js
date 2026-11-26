"use strict";
// Actors: Lucía and the cast. Sprites face right (flip for left), anchor bottom-centre, never scaled at runtime.

class Actor {
  constructor(o) {
    this.id = o.id || "lucia"; this.key = o.key || "lucia_stand"; this.x = o.x; this.face = o.face || 1;
    this.hue = o.hue || 0; this.isLucia = !!o.lucia;
    this.form = "outer";          // Lucía: outer | inner (The Noise)
    this.aura = 0;                // faint blue aura after The Noise (only on her)
    this.target = null; this.speed = 60; this.res = null;
    this.moving = false; this.walkT = 0; this.t = rnd(0, 6); this.visible = true; this.lift = 0;
  }
  moveTo(x, speed = TUNING.timing.walk) {
    if (this.res) { const r = this.res; this.res = null; r(); }
    return new Promise((res) => {
      if (Math.abs(x - this.x) < 0.5) { res(); return; }
      this.target = x; this.speed = speed; this.res = res;
    });
  }
  // Player-driven step (dir = -1, 0, 1); run = Shift held
  step(dir, dt, min, max, run = false) {
    const T = TUNING.timing;
    if (dir) { this.face = dir; this.x = clamp(this.x + dir * (run ? T.run : T.walk) * dt, min, max); }
    this.moving = dir !== 0; this.running = run && dir !== 0;
  }
  update(dt) {
    this.t += dt;
    if (this.target != null) {
      const d = this.target - this.x, s = this.speed * dt;
      if (Math.abs(d) <= s) {
        this.x = this.target; this.target = null; this.moving = false; this.running = false;
        const r = this.res; this.res = null; if (r) r();
      } else { this.x += Math.sign(d) * s; this.face = Math.sign(d); this.moving = true; }
    }
    this.walkT = this.moving ? this.walkT + dt : 0;
  }
  meta(set) {
    if (this.isLucia) return SPR[set][this.form === "inner" ? "lucia_inner" : this.moving ? "lucia_walk_sheet" : "lucia_stand"];
    return SPR[set][this.key];
  }
  height(set) { return SPR[set][this.isLucia ? (this.form === "inner" ? "lucia_inner" : "lucia_stand") : this.key].h; }
  head(set, floor) { return { x: this.x, y: floor - this.height(set) - 4 - this.lift }; }

  draw(ctx, set, floor, camX, glow = 0) {
    if (!this.visible) return;
    let name, w, h, sx = 0, bob = 0;
    const m = SPR[set];
    if (this.isLucia && this.form === "inner") {
      name = "lucia_inner"; w = m[name].w; h = m[name].h;
      bob = Math.round(Math.sin(this.t * 1.6) * 3) + 10;       // floating
    } else if (this.isLucia && this.moving) {
      name = "lucia_walk_sheet"; w = m[name].fw; h = m[name].h;
      const fps = this.running || (this.target != null && this.speed > 150) ? TUNING.timing.runFps : TUNING.timing.walkFps;
      const f = Math.floor(this.walkT * fps) % m[name].frames; sx = f * w; bob = f % 2;   // 1 px bob (art limitation)
    } else {
      name = this.isLucia ? "lucia_stand" : this.key; w = m[name].w; h = m[name].h;
    }
    const img = Assets.spr(set, name); if (!img) return;
    const x = Math.round(this.x - camX), y = Math.round(floor - bob - this.lift);
    ctx.save();
    ctx.translate(x, y);
    if (this.face < 0) ctx.scale(-1, 1);
    const filters = [FX.filter()].filter(Boolean);
    if (this.hue) filters.push(`hue-rotate(${this.hue}deg)`);
    if (this.aura > 0) filters.push(`drop-shadow(0 0 3px rgba(125,184,255,${0.75 * this.aura}))`);
    ctx.filter = filters.join(" ") || "none";
    ctx.drawImage(img, sx, 0, w, h, -Math.floor(w / 2), -h, w, h);
    ctx.filter = FX.filter() || "none";
    // Lucía's blue highlights glow brighter as pressure rises (the only blue in the outer world)
    if (glow > 0) {
      const hy = -h * 0.86, r = h * 0.16;
      const gr = ctx.createRadialGradient(0, hy, 1, 0, hy, r);
      gr.addColorStop(0, `rgba(90,150,255,${0.55 * glow})`); gr.addColorStop(1, "rgba(90,150,255,0)");
      ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = gr; ctx.fillRect(-r, hy - r, r * 2, r * 2);
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.restore();
  }
}
