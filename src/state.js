"use strict";
// Game state: Lucía's bars, the player's empathy, and what the summary needs.

const BARS = ["sensorial", "cognitiva", "emocional", "comunicativa", "social"];

const State = {
  reset() {
    this.g = 0;                         // "Estado de Lucía" (always visible)
    this.bars = {}; this.raised = {};   // raised = cumulative increase per bar, read by the summary
    for (const b of BARS) { this.bars[b] = 0; this.raised[b] = 0; }
    this.empathy = 0;                   // 0..100, only goes up (design rule 6)
    this.clues = new Set();             // room clues read (max 6)
    this.worked = 0;                    // environment responses that worked (max 3)
    this.misses = 0;                    // missed opportunities watched (max 3)
    this.flags = {};
    this.headphones = false;
    this.toasts = [];                   // specific bars shown for a moment: { bar, dir, t }
    this.empPulse = 0;
  },

  bump(bar, amt) {
    const T = TUNING.state;
    if (!BARS.includes(bar)) throw new Error("unknown bar " + bar);
    if (bar === "sensorial" && amt > 0 && this.headphones) amt *= T.headphonesSensorial;
    this.bars[bar] = clamp(this.bars[bar] + amt, 0, 100);
    if (amt > 0) this.raised[bar] += amt;
    this.g = clamp(this.g + amt * T.generalFactor, 0, 100);
    if (Math.abs(amt) >= T.toastMin) {
      this.toasts = this.toasts.filter((t) => t.bar !== bar);   // the same bar again restarts its toast
      this.toasts.push({ bar, dir: Math.sign(amt), t: 0 });
    }
  },
  relieve(n) { this.g = clamp(this.g - n, 0, 100); },   // general bar only (e.g. Momento A, asking a classmate)
  setGeneral(v) { this.g = clamp(v, 0, 100); },         // breaking point, The Noise

  addEmpathy(n) {
    if (!(n > 0)) return;              // never goes down
    const before = this.empathy;
    this.empathy = clamp(this.empathy + n, 0, 100);
    if (this.empathy > before) { this.empPulse = TUNING.ui.empathyPulse; Sound.sfx("chime"); }
  },

  update(dt) {
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter((t) => t.t < TUNING.ui.toastSeconds);
    this.empPulse = Math.max(0, this.empPulse - dt);
  },
};
State.reset();
