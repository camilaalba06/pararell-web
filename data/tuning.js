// Numbers Camila can tune without touching the logic. Scene-specific increments are added per scene (steps 3 to 7).
window.TUNING = {
  state: {
    generalFactor: 0.55,          // every bump(bar, amt) also moves "Estado de Lucía" by amt * this
    toastMin: 4,                  // |amt| at or above this shows the specific bar for a moment
    headphonesSensorial: 0.5,     // positive sensorial increases are multiplied by this while the headphones are on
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
    empathyPulse: 0.9,            // seconds the empathy bar pulses after rising
  },
};
