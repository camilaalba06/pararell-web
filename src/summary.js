"use strict";
// Summary: the five bars with one caption each (by how much each rose), then "Lo que notaste" and the closing.

const Summary = {
  page: 0, t: 0,
  open() {
    G.mode = "summary"; this.page = 0; this.t = 0;
    UI.reset(); Scene.epoch++; G.busy = false;
    Sound.music("end");
    UI.fadeTo(0, 1);
  },
  level(bar) { const r = State.raised[bar]; return r < 20 ? 0 : r < 38 ? 1 : 2; },
  update(dt) {
    this.t += dt; UI.update(dt);
    const go = Input.confirm() || Input.click != null;
    if (!go) return;
    if (this.page === 0 && this.t > 2) { Input.consume(); this.page = 1; this.t = 0; }
    else if (this.page === 1 && this.t > 3) {
      if (Input.click && UI.rowAt(Input.click) < 0) return;
      Input.consume(); quitToTitle();
    }
  },
  draw(ui) {
    const u = ui.u, S2 = ES.sum, fast = Settings.fast ? 6 : 1, t = this.t * fast;
    u.fillStyle = "rgb(14,17,38)"; u.fillRect(0, 0, VW, VH);
    u.fillStyle = "rgba(35,43,94,.55)"; u.fillRect(0, 0, VW, VH);
    if (this.page === 0) {
      ui.text(S2.title, VW / 2, 12, { size: 20, align: "center", bold: true });
      BARS.forEach((b, i) => {
        const y = 46 + i * 50, a = clamp((t - 0.4 - i * 0.7) / 0.8, 0, 1);
        if (a <= 0) return;
        const r = State.raised[b], fill = clamp(r / 70, 0.04, 1);
        u.globalAlpha = a;
        ui.icon(b, 34, y + 5, BAR_COLOR[b]);
        ui.text(ES.ui.bars[b], 44, y, { size: 10, bold: true, color: BAR_COLOR[b] });
        ui.meter(150, y + 3, 380, 7, fill * a, BAR_COLOR[b]);
        ui.wrap(S2.bars[b][this.level(b)], 500, 8.5).forEach((l, k) => ui.text(l, 44, y + 16 + k * 10.5, { size: 8.5, color: COL.cream }));
        u.globalAlpha = 1;
      });
      if (this.t > 2) { ui.panel(VW - 40, VH - 22, 32, 16, 0.9, 3); ui.text("E ▼", VW - 24, VH - 19, { size: 8, align: "center", color: COL.paleBlue }); }
    } else {
      ui.text(S2.noticed, VW / 2, 24, { size: 14, align: "center", bold: true, color: COL.blue });
      [S2.clues.replace("{n}", State.clues.size), S2.misses, S2.worked.replace("{x}", State.worked)].forEach((line, i) =>
        ui.text(line, VW / 2, 62 + i * 18, { size: 9.5, align: "center", alpha: clamp((t - 0.3 - i * 0.6) / 0.6, 0, 1) }));
      const a1 = clamp((t - 2.2) / 1, 0, 1), a2 = clamp((t - 3.6) / 1, 0, 1);
      ui.wrap(S2.close1, 440, 10).forEach((l, i) => ui.text(l, VW / 2, 140 + i * 14, { size: 10, align: "center", alpha: a1, color: COL.cream }));
      ui.wrap(S2.close2, 440, 10).forEach((l, i) => ui.text(l, VW / 2, 190 + i * 14, { size: 10, align: "center", alpha: a2, color: COL.paleBlue, italic: true }));
      if (this.t > 3) { UI.menu = 0; ui.drawRow(0, VW / 2 - 80, 262, 160, 20, S2.again); }
    }
  },
};
