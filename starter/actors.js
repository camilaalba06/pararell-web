"use strict";
class Actor {
  constructor(name, key, x, o = {}) {
    this.name = name; this.key = key; this.x = x; this.face = o.face || 1; this.filter = o.filter || null;
    this.t = rnd(0, 6); this.moving = false; this.target = null; this.speed = 60; this.resolve = null; this.vis = true;
    this.isLucia = !!o.lucia; this.mode = "outer"; this.aura = 0; this.lift = 0; this.sitY = 0;
  }
  info(sc, key = this.key) { return SPR[sc][key]; }
  heightOf(sc) { return (this.mode === "inner" && this.isLucia ? this.info(sc, "lucia_inner") : this.info(sc, this.key)).h; }
  moveTo(x, speed = 60) {
    return new Promise((res) => { this.target = x; this.speed = speed; this.moving = true; if (this.resolve) this.resolve(); this.resolve = res; });
  }
  update(dt) {
    this.t += dt;
    if (this.target != null) {
      const d = this.target - this.x, step = this.speed * dt;
      if (Math.abs(d) <= step) { this.x = this.target; this.target = null; this.moving = false; const r = this.resolve; this.resolve = null; if (r) r(); }
      else { this.x += Math.sign(d) * step; this.face = Math.sign(d); this.moving = true; }
    }
  }
  glow(ctx, sx, headY, p) {
    const g = ctx.createRadialGradient(sx, headY, 2, sx, headY, 34); g.addColorStop(0, `rgba(63,134,255,${p})`); g.addColorStop(1, "rgba(63,134,255,0)");
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = g; ctx.fillRect(sx - 36, headY - 36, 72, 72); ctx.restore();
  }
  draw(ctx, camX, sc, floorY, pressure = 0) {
    if (!this.vis) return;
    let key = this.key, fw = null, frame = 0;
    if (this.isLucia) {
      if (this.mode === "inner") key = "lucia_inner";
      else if (this.moving) { key = "lucia_walk_sheet"; }
      else key = "lucia_stand";
    }
    const im = Assets.spr(sc, key), inf = SPR[sc][key]; if (!im) return;
    let w = inf.w, h = inf.h, bob = 0;
    if (key === "lucia_walk_sheet") { fw = inf.fw; w = fw; frame = Math.floor(this.t * 8) % 4; bob = [0, -1, 0, -1][frame]; }
    else if (this.moving) bob = Math.floor(this.t * 9) % 2 ? -1 : 0;
    else bob = Math.floor((Math.sin(this.t * 1.8 + this.x) + 1) * 0.9) * -1 + 0;
    if (this.mode === "inner") bob += Math.round(Math.sin(this.t * 1.6) * 3) - 8 + this.lift;
    const sx = Math.round(this.x - camX), top = Math.round(floorY - h + bob + this.sitY);
    // soft shadow
    if (this.mode !== "inner") { ctx.fillStyle = "rgba(47,75,96,.22)"; ctx.beginPath(); ctx.ellipse(sx, floorY + 1, w * 0.36, 2.4, 0, 0, 6.28); ctx.fill(); }
    if (this.isLucia) {
      const gp = this.mode === "inner" ? 0.3 : Math.max(this.aura, pressure > 0.45 ? (pressure - 0.45) * 0.55 : 0);
      if (gp > 0.01 && !Settings.reduce || this.aura > 0) this.glow(ctx, sx, top + h * 0.17, Math.max(gp, this.aura));
    }
    ctx.save();
    if (this.filter && !Settings.reduce) ctx.filter = this.filter;
    if (this.face < 0) { ctx.translate(sx, 0); ctx.scale(-1, 1); ctx.drawImage(im, frame * (fw || 0), 0, w, h, -Math.round(w / 2), top, w, h); }
    else ctx.drawImage(im, frame * (fw || 0), 0, w, h, sx - Math.round(w / 2), top, w, h);
    ctx.restore();
  }
  headY(sc, floorY) { return floorY - this.heightOf(sc) - 4 + (this.mode === "inner" ? -8 : 0); }
}
