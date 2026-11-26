// Numbers Camila can tune without touching the logic. Scene-specific increments are added per scene (steps 3 to 7).
window.TUNING = {
  state: {
    generalFactor: 0.55,          // every bump(bar, amt) also moves "Estado de Lucía" by amt * this
    toastMin: 4,                  // |amt| at or above this shows the specific bar for a moment
    headphonesSensorial: 0.5,     // positive sensorial increases are multiplied by this while the headphones are on
  },
  // Bar increments per situation (CLAUDE.md "Increments"). Positive raises, negative relieves.
  bars: {
    hallWait: { sensorial: 4 }, hallPass: { sensorial: 8 },
    lightFast: { sensorial: 7 }, lightSlow: { sensorial: 11 },
    musicBoard: { sensorial: -6 },
    aJoin: { comunicativa: 12, sensorial: 6, social: 6 },
    aAskRelief: 2,                                  // general bar relief when asking a classmate
    bBase: { cognitiva: 10 }, bBaseNoAsk: { cognitiva: 6 },   // the instruction itself; +6 more if she did not ask in A
    bAsk: { cognitiva: 8, comunicativa: 5 },
    nodLater: { cognitiva: 12, emocional: 6, social: 4 },
    op1: { emocional: 14 }, op2: { emocional: 10, comunicativa: 6 }, op3: { emocional: 14 },
    breath: { sensorial: -14, social: -8, general: 10 },      // per cycle, multiplied by accuracy
    w2Rise: { sensorial: { perSec: 0.9, max: 18 }, social: { perSec: 0.5, max: 12 } },
    noiseFloor: 35,                                 // "Estado de Lucía" with every zone fixed
  },
  empathy: {
    roomClue: 5, hallBoard: 4, miss: 8, worked: 10, observeA: 3, breathDone: 4,
  },
  timing: {
    walk: 120,                    // Lucía px/s (also the default speed of scripted walks)
    run: 190,                     // px/s while Shift is held
    walkFps: 12, runFps: 16,      // walk-cycle frames per second at each speed
    hallWaitSeconds: 2.5,         // "pasan varios segundos hasta que alguien la ve"
    musicBoardSeconds: 4,
    nodDelay: 4,                  // seconds between nodding and Mateo noticing the palette
    breathIn: 4, breathOut: 6, breathCycles: 3, breathIgnore: 0.4,
    silencioSeconds: 9,
  },
  ui: {
    toastSeconds: 1.8,            // specific bar visible time (design: 1 to 2 s)
    cps: 52,                      // typewriter characters per second
    thinkCps: 26,                 // inner lines
    gapInnerCps: 20,              // the gap: inner line appears slowly
    gapPause: 0.7,                // seconds between the inner line finishing and the outer line appearing
    fastCps: 1000,                // ?fast=1
    portraitTenseAbove: 65,       // Lucía's portrait turns tense when "Estado de Lucía" is above this
    bubbleSeconds: 2.6,           // NPC chatter bubble life
    cardFade: 0.6, cardHold: 1.6, // time-of-day cards
    empathyPulse: 0.9,
    autoBase: 1.4, autoCps: 16,   // missed opportunities: a line stays autoBase + length / autoCps seconds            // seconds the empathy bar pulses after rising
  },
};
