"use strict";
// Audio: plays real files from assets/audio/ if present (see AUDIO_FILES), otherwise a small synthesized score.
// Needs a local server for the file route (fetch). Without files the synth fallback is used.
const N = { D3: 146.83, Eb3: 155.56, Fs3: 185.0, Gs3: 207.65, A3: 220.0, Cs4: 277.18, D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440.0, D5: 587.33 };
const AUDIO_FILES = {
  room: ["M01_room_loop"], hall: ["M02a_hallway_calm", "M02b_hallway_tension"], workshop: ["M03a_workshop_calm", "M03b_workshop_tension"],
  cafe: ["M04_cafeteria_breathing"], pm: ["M05_workshop_afternoon"], noise: ["M06_the_noise"], resolve: ["M07_armonia"], end: ["M08_summary"], board: ["M02c_music_board"],
};
const SFX_CAPTION = {
  buzz: "[vibra el teléfono]", step: "", headOn: "[audífonos puestos]", headOff: "[audífonos fuera]", whoosh: "[Silencio]", chord: "[Armonía]",
  chime: "", blip: "", breathIn: "[inhala]", breathOut: "[exhala]", swell: "[cierra los ojos]", paper: "[papel]", hum: "[zumbido de luz]",
};

const Audio2 = {
  ctx: null, vol: { music: 0.7, sfx: 0.8 }, muffled: false, tension: 0, noiseLevel: 0,
  files: {}, mood: null, cur: null, t: 0, ready: false,

  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const c = this.ctx = new C();
      this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
      this.lp = c.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 20000; this.lp.connect(this.master);
      this.env = c.createGain(); this.env.connect(this.lp);                       // everything "in the room"
      this.musicBus = c.createGain(); this.musicBus.gain.value = this.vol.music; this.musicBus.connect(this.env);
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = this.vol.sfx; this.sfxBus.connect(this.env);
      this.uiBus = c.createGain(); this.uiBus.gain.value = this.vol.sfx; this.uiBus.connect(this.master);
      const len = c.sampleRate * 2, nb = c.createBuffer(1, len, c.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;
      this.ready = true; this.loadFiles();
      if (this.wantMood) this.play(this.wantMood);
    } catch (e) { console.warn("audio unavailable", e); }
  },
  setVol(kind, v) {
    this.vol[kind] = clamp(v, 0, 1);
    if (!this.ctx) return;
    if (kind === "music") this.musicBus.gain.value = this.vol.music; else { this.sfxBus.gain.value = this.vol.sfx; this.uiBus.gain.value = this.vol.sfx; }
  },
  setMuffle(on) {
    this.muffled = on;
    if (this.ctx) { this.lp.frequency.setTargetAtTime(on ? 650 : 20000, this.ctx.currentTime, 0.08); this.env.gain.setTargetAtTime(on ? 0.7 : 1, this.ctx.currentTime, 0.1); }
  },
  async loadFiles() {
    const names = [...new Set(Object.values(AUDIO_FILES).flat())];
    await Promise.all(names.map(async (n) => {
      for (const ext of ["ogg", "mp3", "wav"]) {
        try {
          const r = await fetch(`assets/audio/${n}.${ext}`); if (!r.ok) continue;
          this.files[n] = await this.ctx.decodeAudioData(await r.arrayBuffer()); return;
        } catch (e) { /* try next */ }
      }
    }));
  },
  pause(on) { if (!this.ctx) return; on ? this.ctx.suspend() : this.ctx.resume(); },

  // ---------- music ----------
  play(mood) {
    this.wantMood = mood;
    if (!this.ready) return;
    if (this.mood === mood) return;
    this.stopCur(); this.mood = mood; this.t = 0; this.motifT = 2; this.arpT = 0; this.tickT = 0; this.voiceT = 0; this.breathT = 0;
    const c = this.ctx, files = AUDIO_FILES[mood] || [];
    const nodes = []; const cur = { nodes, tensionGain: null, fileMode: false };
    if (files.length && files.every((f, i) => this.files[f] || i > 0) && this.files[files[0]]) {
      cur.fileMode = true;
      files.forEach((f, i) => {
        if (!this.files[f]) return;
        const s = c.createBufferSource(); s.buffer = this.files[f]; s.loop = true;
        const g = c.createGain(); g.gain.value = i === 0 ? 1 : 0; s.connect(g); g.connect(this.musicBus); s.start();
        nodes.push(s); if (i === 1) cur.tensionGain = g;
      });
      if (mood === "board") nodes.forEach((s) => (s.loop = false));
    } else {
      const chords = {
        room: [N.D3, N.Fs3, N.A3], hall: [N.D3, N.Fs3, N.A3, N.D4], workshop: [N.D3, N.A3, N.Fs4 / 2], cafe: [N.D3, N.A3, N.Fs3],
        pm: [N.D3, N.Fs3, N.A3, N.Cs4], noise: [N.D3, N.Eb3, N.Fs3, N.Gs3], resolve: [N.D3, N.Eb3, N.Fs3, N.Gs3], end: [], title: [N.D3, N.A3], board: [],
      }[mood] || [N.D3, N.A3];
      const lvl = { room: 0.05, hall: 0.05, workshop: 0.045, cafe: 0.06, pm: 0.055, noise: 0.05, resolve: 0.05, end: 0, title: 0.045, board: 0 }[mood] ?? 0.05;
      const cut = { pm: 1100, noise: 1500 }[mood] || 800;
      chords.forEach((f) => {
        [-5, 5].forEach((cents) => {
          const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = f; o.detune.value = cents;
          const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(lvl, c.currentTime, 1.2);
          const f1 = c.createBiquadFilter(); f1.type = "lowpass"; f1.frequency.value = cut;
          o.connect(f1); f1.connect(g); g.connect(this.musicBus); o.start(); nodes.push(o); nodes.push(g);
          if (mood === "cafe") cur.breathGain = cur.breathGain || []; if (mood === "cafe") cur.breathGain.push(g);
        });
      });
      if (["hall", "workshop", "pm", "noise"].includes(mood)) {
        const tg = c.createGain(); tg.gain.value = 0; tg.connect(this.musicBus); cur.tensionGain = tg;
        [N.Cs4, N.D4, N.Cs4 * 2].forEach((f, i) => {
          const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; const lf = c.createBiquadFilter(); lf.type = "lowpass"; lf.frequency.value = 900;
          o.connect(lf); lf.connect(tg); o.start(); nodes.push(o);
        });
      }
    }
    this.cur = cur;
  },
  stopCur() {
    if (!this.cur || !this.ctx) { this.cur = null; return; }
    const c = this.ctx, old = this.cur, t = c.currentTime;
    old.nodes.forEach((n) => { try { if (n.gain) n.gain.setTargetAtTime(0, t, 0.35); if (n.stop) n.stop(t + 1.4); } catch (e) {} });
    this.cur = null;
  },
  setTension(v) { this.tension = clamp(v, 0, 1); },

  tick(dt) {
    if (!this.ready || !this.cur) return;
    const c = this.ctx, t0 = c.currentTime, m = this.mood; this.t += dt;
    if (this.cur.tensionGain) this.cur.tensionGain.gain.setTargetAtTime(this.cur.fileMode ? this.tension : this.tension * (m === "noise" ? 0.16 : 0.08), t0, 0.4);
    if (this.cur.fileMode) return;
    // Lucía's motif: D F# A E (left unresolved). Resolves to D only at the end of "resolve".
    const motifEvery = { room: 13, hall: 16, workshop: 22, cafe: 99, pm: 26, title: 12, noise: 99, resolve: 99, end: 99, board: 99 }[m] || 20;
    this.motifT -= dt;
    if (this.motifT <= 0 && m !== "cafe") { this.motifT = motifEvery; this.motif(t0, m === "end" ? 1.4 : 0.9); }
    if (m === "end" && this.t < 0.2) this.motif(t0, 1.6);
    if (m === "board" && this.t < 0.2) this.boardPiece(t0);
    if (m === "hall" || m === "workshop" || m === "pm") {
      this.arpT -= dt; const step = m === "hall" ? 0.8 : m === "pm" ? 0.38 : 0.55;
      if (this.arpT <= 0) { this.arpT = step; const seq = [N.D4, N.A4, N.Fs4, N.A4]; this.pluck(seq[Math.floor(this.t / step) % 4], t0, m === "pm" ? 0.035 : 0.025); }
    }
    if (m === "pm") { this.tickT -= dt; if (this.tickT <= 0) { this.tickT = 1; this.click(t0, 0.03); } }
    if (m === "cafe") {                         // 6 breaths per minute: swell 4 s, release 6 s
      this.breathT -= dt;
      if (this.breathT <= 0) {
        this.breathT = 10; (this.cur.breathGain || []).forEach((g) => { g.gain.cancelScheduledValues(t0); g.gain.setTargetAtTime(0.09, t0, 1.3); g.gain.setTargetAtTime(0.025, t0 + 4, 1.8); });
        this.bell(N.A4, t0 + 4.2, 0.05);
      }
    }
    if (m === "noise" || m === "resolve") {
      const L = m === "noise" ? this.noiseLevel : 0.25; this.voiceT -= dt;
      if (this.voiceT <= 0 && L > 0.02) { this.voiceT = lerp(1.1, 0.12, L); this.voice(t0, 0.03 + 0.06 * L); }
    }
  },
  motif(t, speed = 1) {
    const seq = [N.D4, N.Fs4, N.A4, N.E4]; seq.forEach((f, i) => this.note(f, t + i * 0.8 * speed, 2.6, 0.14));
  },
  resolveD() { this.note(N.D4, this.ctx.currentTime + 0.2, 4, 0.16); this.note(N.D3, this.ctx.currentTime + 0.2, 5, 0.08); },
  boardPiece(t) { [[N.D4, 0], [N.Fs4, 0.7], [N.A4, 1.4], [N.D5, 2.2], [N.A4, 3.2], [N.Fs4, 4.0], [N.D4, 5.2]].forEach(([f, d]) => this.note(f, t + d, 2.2, 0.1)); },
  note(f, t, dur = 2.2, level = 0.12) {
    const c = this.ctx, g = c.createGain(), g2 = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = "triangle"; o2.type = "sine"; o1.frequency.value = f; o2.frequency.value = f * 2; g2.gain.value = 0.3;
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.musicBus); o1.start(t); o2.start(t); o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
  },
  pluck(f, t, level) { this.note(f, t, 0.6, level); },
  bell(f, t, level) { this.note(f * 2, t, 2.4, level); },
  click(t, level) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = "square"; o.frequency.value = 1800; g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03); o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.05); },
  voice(t, level) {                                     // unintelligible "voices": band-passed noise bursts with a formant sweep
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const bp = c.createBiquadFilter(); bp.type = "bandpass"; const f0 = rnd(300, 1400); bp.frequency.setValueAtTime(f0, t); bp.frequency.linearRampToValueAtTime(f0 * rnd(0.6, 1.6), t + 0.35); bp.Q.value = 5;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.06); g.gain.linearRampToValueAtTime(0, t + rnd(0.25, 0.6));
    const p = c.createStereoPanner ? c.createStereoPanner() : null; if (p) p.pan.value = rnd(-0.9, 0.9);
    s.connect(bp); bp.connect(g); if (p) { g.connect(p); p.connect(this.musicBus); } else g.connect(this.musicBus); s.start(t); s.stop(t + 0.7);
  },

  // ---------- sfx ----------
  sfx(name, vol = 1) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime, bus = name === "chime" || name === "blip" ? this.uiBus : this.sfxBus;
    const tone = (type, f, dur, lvl, f2) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(lvl * vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05); };
    const noise = (dur, lvl, f0, f1, q = 1, type = "bandpass") => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; const bp = c.createBiquadFilter(); bp.type = type; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur); bp.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl * vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(0, t + dur); s.connect(bp); bp.connect(g); g.connect(bus); s.start(t); s.stop(t + dur + 0.05); };
    switch (name) {
      case "blip": tone("triangle", 660, 0.08, 0.06); break;
      case "chime": tone("sine", 1318, 0.5, 0.05); tone("sine", 1976, 0.35, 0.02); break;
      case "step": noise(0.06, 0.05, 400, 200, 1, "lowpass"); break;
      case "buzz": for (let i = 0; i < 3; i++) setTimeout(() => this.sfx("buzzOne", vol), i * 330); break;
      case "buzzOne": tone("square", 90, 0.22, 0.05); break;
      case "headOn": noise(0.18, 0.12, 300, 120, 1, "lowpass"); break;
      case "headOff": noise(0.15, 0.1, 200, 600, 1, "lowpass"); break;
      case "whoosh": noise(0.9, 0.16, 2400, 300, 0.7); break;
      case "chord": [N.D4, N.Fs4, N.A4, N.D5].forEach((f, i) => setTimeout(() => this.note(f, c.currentTime, 2.2, 0.07), i * 90)); break;
      case "breathIn": noise(1.2, 0.05, 400, 1200, 0.6); break;
      case "breathOut": noise(1.6, 0.05, 1200, 300, 0.6); break;
      case "swell": noise(1.6, 0.12, 200, 2500, 0.8); setTimeout(() => this.note(N.D4, c.currentTime, 2.5, 0.07), 1400); break;
      case "paper": noise(0.3, 0.08, 3000, 1500, 1); break;
      case "hum": tone("sawtooth", 120, 1.5, 0.03, 180); break;
      case "door": noise(0.25, 0.14, 250, 100, 1, "lowpass"); break;
    }
    if (Settings.subs && SFX_CAPTION[name] && window.UI) UI.caption(SFX_CAPTION[name]);
  },
};
window.Audio2 = Audio2;
