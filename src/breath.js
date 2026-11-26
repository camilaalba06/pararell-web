"use strict";
// Breathing minigame (cafeteria): the circle grows while inhaling (hold SPACE or the mouse button),
// shrinks while exhaling (release). No failure, only less relief.

const Breath = {
  active: false, res: null,
  run() {
    return new Promise((res) => {
      Object.assign(this, { active: true, res, cycle: 0, phase: "in", t: 0, held: 0, rel: 0, inAcc: 0, msg: null, msgT: 0, accs: [], ending: 0 });
      Sound.sfx("breathIn");
    });
  },
  stop() { this.active = false; this.res = null; },
  holding() { return Input.isDown(" ") || Input.mouseDown; },
  update(dt) {
    if (!this.active) return;
    const T = TUNING.timing;
    if (Settings.fast) dt *= 6;
    this.msgT -= dt;
    if (this.ending > 0) { this.ending -= dt; if (this.ending <= 0) { const r = this.res; this.stop(); r(); } return; }
    this.t += dt;
    if (this.t > T.breathIgnore) {
      if (this.phase === "in" && this.holding()) this.held += dt;
      if (this.phase === "out" && !this.holding()) this.rel += dt;
    }
    if (this.phase === "in" && this.t >= T.breathIn) {
      this.inAcc = clamp(this.held / (T.breathIn - T.breathIgnore), 0, 1);
      this.phase = "out"; this.t = 0; Sound.sfx("breathOut");
    } else if (this.phase === "out" && this.t >= T.breathOut) {
      const acc = (this.inAcc + clamp(this.rel / (T.breathOut - T.breathIgnore), 0, 1)) / 2;
      this.accs.push(acc);
      S.bump(TUNING.bars.breath, acc);
      this.msg = acc >= 0.6 ? ES.ui.breathGood : ES.ui.breathRetry; this.msgT = 2.4;
      this.cycle++; this.phase = "in"; this.t = 0; this.held = 0; this.rel = 0;
      if (this.cycle >= T.breathCycles) this.ending = 1.6; else Sound.sfx("breathIn");
    }
  },
  radius() {
    const T = TUNING.timing, k = this.phase === "in" ? clamp(this.t / T.breathIn, 0, 1) : 1 - clamp(this.t / T.breathOut, 0, 1);
    const ease = 0.5 - 0.5 * Math.cos(k * Math.PI);
    return lerp(14, 48, this.ending > 0 ? 0 : ease);
  },
  draw(ui) {
    if (!this.active) return;
    const u = ui.u, cx = VW / 2, cy = 118, r = this.radius(), T = TUNING.timing;
    ui.panel(cx - 130, 46, 260, 170, 0.78, 8);
    u.strokeStyle = "rgba(207,232,255,.35)"; u.lineWidth = 1; u.beginPath(); u.arc(cx, cy, 48, 0, 6.29); u.stroke();
    const g = u.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, "rgba(166,200,202,.95)"); g.addColorStop(1, "rgba(125,184,255,.55)");
    u.fillStyle = g; u.beginPath(); u.arc(cx, cy, r, 0, 6.29); u.fill();
    if (this.ending <= 0) ui.text(this.phase === "in" ? ES.ui.inhale : ES.ui.exhale, cx, 172, { size: 11, align: "center", bold: true });
    for (let i = 0; i < T.breathCycles; i++) {
      u.fillStyle = i < this.cycle ? COL.paleBlue : "rgba(207,232,255,.25)";
      u.beginPath(); u.arc(cx - 12 + i * 12, 192, 3, 0, 6.29); u.fill();
    }
    ui.text(ES.ui.breathHint, cx, 202, { size: 7, align: "center", color: COL.teal });
    if (this.msg && this.msgT > 0) ui.text(this.msg, cx, 54, { size: 8.5, align: "center", color: COL.cream });
  },
};
