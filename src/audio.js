"use strict";
// Sound: WebAudio synth score and effects (the fallback; files in assets/audio/ can replace it later).
// One key (D major), 72 BPM, Lucía's motif D F# A E left unresolved; it resolves to D only in the Armonía ending.
// The context is created on the first user gesture.

const HZ = (n) => 440 * Math.pow(2, (n - 69) / 12);       // MIDI note to Hz
const M = { D2: 38, A2: 45, B2: 47, D3: 50, E3: 52, Fs3: 54, G3: 55, A3: 57, B3: 59, Cs4: 61, D4: 62, E4: 64, Fs4: 66, G4: 67, A4: 69, B4: 71, D5: 74, Fs5: 78, A5: 81 };
const CHORDS = [[M.D3, M.Fs3, M.A3], [M.B2, M.D3, M.Fs3], [M.G3 - 12, M.B2, M.D3], [M.A2, M.Cs4 - 12, M.E3]];
const MOTIF = [M.D4, M.Fs4, M.A4, M.E4];
const MOODS = {
  room: { bpm: 72, pad: 0.5, motifEvery: 4, bell: true },
  hall: { bpm: 72, pad: 0.4, arp: 0.18, tension: true, murmur: 0.05 },
  board: { bpm: 72, pad: 0.35, arp: 0.3, motifEvery: 2 },
  workshop: { bpm: 72, pad: 0.35, ostinato: 0.22, tension: true, murmur: 0.04 },
  cafe: { bpm: 60, pad: 0.55, motifEvery: 8 },
  afternoon: { bpm: 72, pad: 0.35, ostinato: 0.28, tension: true, murmur: 0.08 },
  noise: { bpm: 72, drone: 0.4, voices: true },
  resolve: { bpm: 72, pad: 0.45, resolve: true },
  end: { bpm: 72, pad: 0.45 },
};

const Sound = {
  ctx: null, want: null, cur: null, muffled: false, noiseLevel: 0,

  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended" && G.mode !== "pause") this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      const c = this.ctx = new C();
      this.master = c.createGain(); this.master.gain.value = 0.8;
      this.soft = c.createBiquadFilter(); this.soft.type = "lowpass"; this.soft.frequency.value = 20000;   // reduced effects: no sharp highs
      this.master.connect(this.soft); this.soft.connect(c.destination);
      this.lp = c.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 20000; this.lp.connect(this.master);   // headphones
      this.room = c.createGain(); this.room.connect(this.lp);          // everything "in the room"
      this.musicBus = c.createGain(); this.musicBus.connect(this.room);
      this.sfxBus = c.createGain(); this.sfxBus.connect(this.room);
      this.uiBus = c.createGain(); this.uiBus.connect(this.master);    // Lucía's own sounds skip the headphones
      const len = c.sampleRate * 2, nb = c.createBuffer(1, len, c.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;
      this.applyVol(); this.setMuffle(this.muffled);
      this.timer = setInterval(() => this.tick(), 100);
      if (this.want) { const w = this.want; this.want = null; this.music(w); }
    } catch (e) { console.warn("audio unavailable", e); this.ctx = null; }
  },
  applyVol() {
    if (!this.ctx) return;
    this.musicBus.gain.value = Settings.vol.music * 0.55;
    this.sfxBus.gain.value = Settings.vol.sfx; this.uiBus.gain.value = Settings.vol.sfx * 0.7;
    this.soft.frequency.value = Settings.reduce ? 6000 : 20000;
  },
  setMuffle(on) {
    this.muffled = on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.lp.frequency.setTargetAtTime(on ? 650 : 20000, t, 0.08);
    this.room.gain.setTargetAtTime(on ? 0.7 : 1, t, 0.1);
  },
  pause(on) { if (!this.ctx) return; on ? this.ctx.suspend() : this.ctx.resume(); },

  // ---------- music ----------
  music(mood) {
    if (!this.ctx) { this.want = mood; return; }
    if (this.cur && this.cur.mood === mood) return;
    const c = this.ctx, t = c.currentTime;
    if (this.cur) {                                       // 2 s crossfade
      const old = this.cur; old.bus.gain.setTargetAtTime(0, t, 0.6); old.dead = true;
      setTimeout(() => old.bus.disconnect(), 4000);
      if (old.hold) old.hold.forEach((n) => { try { n.stop(t + 3); } catch (e) {} });
    }
    const bus = c.createGain(); bus.gain.value = 0; bus.gain.setTargetAtTime(1, t, 0.6); bus.connect(this.musicBus);
    const def = MOODS[mood] || MOODS.room;
    this.cur = { mood, def, bus, step: 0, next: t + 0.1, hold: [] };
    if (def.tension) this.cur.tension = this.drone([M.A3, M.E4 + 0.15, M.A4 - 0.1], "sawtooth", 900, bus);
    if (def.drone) this.drone([M.D2, M.A2], "triangle", 400, bus).gain.gain.value = def.drone;
    if (def.murmur || def.voices) this.cur.murmur = this.murmur(bus);
    const cap = ES.captions.music[mood]; if (cap) this.caption(cap);
  },
  drone(notes, type, cutoff, bus) {
    const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = cutoff; g.gain.value = 0; f.connect(g); g.connect(bus);
    for (const n of notes) { const o = c.createOscillator(); o.type = type; o.frequency.value = HZ(n); o.connect(f); o.start(); this.cur.hold.push(o); }
    return { gain: g };
  },
  // unintelligible voices: band-passed noise whose band and level wander like speech
  murmur(bus) {
    const c = this.ctx, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noiseBuf; src.loop = true; bp.type = "bandpass"; bp.frequency.value = 600; bp.Q.value = 6; g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(bus); src.start(); this.cur.hold.push(src);
    return { gain: g, bp };
  },
  tick() {
    const cur = this.cur; if (!cur || !this.ctx || this.ctx.state !== "running") return;
    const c = this.ctx, d = cur.def, beat = 60 / d.bpm;
    while (cur.next < c.currentTime + 0.35) {
      const t = cur.next, s = cur.step, bar = Math.floor(s / 4), b = s % 4;
      if (d.pad && b === 0) CHORDS[bar % 4].forEach((n) => this.tone(HZ(n), t, beat * 4.2, { type: "sine", gain: 0.05 * d.pad, attack: 0.9, release: 1.2, bus: cur.bus }));
      if (d.arp) [0, 1, 2, 1].forEach((k, i) => this.tone(HZ(CHORDS[bar % 4][k] + 12), t + i * beat / 2 + (b % 2) * beat * 2, beat * 0.45, { type: "triangle", gain: 0.03 * d.arp * 3, attack: 0.01, release: 0.3, bus: cur.bus }));
      if (d.ostinato) this.tone(HZ([M.D4, M.A3, M.Fs4, M.A3][b]), t, beat * 0.35, { type: "sine", gain: 0.06 * d.ostinato * 3, attack: 0.005, release: 0.25, bus: cur.bus });
      if (d.motifEvery && b === 0 && bar % d.motifEvery === 0) MOTIF.forEach((n, i) => this.piano(HZ(n), t + i * beat, cur.bus));
      if (d.bell && s % 64 === 0) this.tone(HZ(M.A5), t + beat * 2, 2.5, { type: "sine", gain: 0.03, attack: 0.005, release: 2.4, bus: cur.bus });
      if (d.resolve && s === 0) { MOTIF.forEach((n, i) => this.piano(HZ(n), t + i * beat, cur.bus)); this.piano(HZ(M.D4), t + 4.5 * beat, cur.bus, 0.09); this.piano(HZ(M.D5), t + 4.5 * beat, cur.bus, 0.05); }
      cur.step++; cur.next += beat;
    }
  },
  tone(f, t, dur, o) {
    const c = this.ctx, osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || "sine"; osc.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.attack || 0.01));
    g.gain.setTargetAtTime(0, t + Math.max(o.attack || 0.01, dur - (o.release || 0.2)), (o.release || 0.2) / 3);
    osc.connect(g); g.connect(o.bus || this.sfxBus); osc.start(t); osc.stop(t + dur + (o.release || 0.2) * 2);
  },
  piano(f, t, bus, gain = 0.07) {
    this.tone(f, t, 1.6, { type: "triangle", gain, attack: 0.005, release: 1.4, bus });
    this.tone(f * 2, t, 0.8, { type: "sine", gain: gain * 0.3, attack: 0.005, release: 0.7, bus });
  },
  // per frame: tension layers follow pressure, The Noise voices follow the loud zones
  update() {
    if (!this.ctx || !this.cur) return;
    const t = this.ctx.currentTime, cur = this.cur;
    this.applyVol();
    if (cur.tension) cur.tension.gain.gain.setTargetAtTime(0.035 * clamp((FX.p - 0.2) / 0.8, 0, 1), t, 0.5);
    if (cur.murmur) {
      const lvl = cur.def.voices ? 0.05 + 0.22 * this.noiseLevel : cur.def.murmur;
      cur.murmur.gain.gain.setTargetAtTime(lvl * (0.6 + 0.4 * Math.random()), t, 0.08);
      cur.murmur.bp.frequency.setTargetAtTime(rnd(350, 1400), t, 0.06);
    }
  },

  // ---------- effects ----------
  sfx(name) {
    const cap = ES.captions.sfx[name]; if (cap) this.caption(cap);
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, bus = this.sfxBus, ui = this.uiBus;
    const noise = (dur, type, f0, f1, gain, out = bus) => {
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.4); g.gain.linearRampToValueAtTime(0, t + dur);
      s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.05);
    };
    switch (name) {
      case "chime": this.tone(HZ(M.A5), t, 0.6, { gain: 0.05, attack: 0.005, release: 0.55, bus: ui }); break;
      case "blip": this.tone(HZ(M.D5), t, 0.05, { type: "triangle", gain: 0.02, attack: 0.002, release: 0.04, bus: ui }); break;
      case "buzz": for (let i = 0; i < 2; i++) this.tone(110, t + i * 0.32, 0.22, { type: "sawtooth", gain: 0.025, attack: 0.01, release: 0.05 }); break;
      case "headOn": case "headOff": noise(0.35, "lowpass", 900, 200, 0.12, ui); this.tone(70, t, 0.12, { gain: 0.1, release: 0.1, bus: ui }); break;
      case "whoosh": noise(1.2, "bandpass", 2000, 200, 0.12, ui); break;
      case "chord": [M.D4, M.Fs4, M.A4, M.D5].forEach((n, i) => this.tone(HZ(n), t + i * 0.06, 1.8, { gain: 0.035, attack: 0.02, release: 1.5, bus: ui })); break;
      case "breathIn": noise(TUNING.timing.breathIn, "lowpass", 300, 1200, 0.05, ui); break;
      case "breathOut": noise(TUNING.timing.breathOut, "lowpass", 1200, 250, 0.05, ui); break;
      case "hum": this.tone(120, t, 3.5, { type: "sawtooth", gain: 0.015, attack: 1.5, release: 1.5 }); this.tone(2400, t, 3.5, { gain: 0.006, attack: 1.8, release: 1.2 }); break;
      case "swell": noise(2.5, "lowpass", 200, 1600, 0.1, ui); this.tone(HZ(M.D3), t + 1.2, 2.5, { gain: 0.05, attack: 1, release: 1.2, bus: ui }); break;
      case "paper": noise(0.25, "highpass", 3000, 5000, 0.05); break;
      case "door": this.tone(80, t, 0.25, { gain: 0.12, release: 0.2 }); noise(0.4, "lowpass", 600, 200, 0.05); break;
    }
  },
  caption(text) { if (Settings.subs) UI.caption(text); },
};
Input.onGesture.push(() => Sound.unlock());
