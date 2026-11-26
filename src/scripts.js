"use strict";
// Scene beats (docs/PARARELL_Level1_Guion.md), written with the script vocabulary only.
// Text comes from ES, numbers from TUNING, positions from SCENES. The Noise lives in src/noise.js.

const TB = () => TUNING.bars, TE = () => TUNING.empathy, TT = () => TUNING.timing;

// Missed opportunities: no input, lines stay up on their own.
async function missedLine(S, who, text) {
  if (who === "think") return S.think(text, { auto: S.auto(text) });
  S.bubble(who, text, S.auto(text) + 0.4);
  await S.wait(S.auto(text));
}
function countMiss(S, bars) { S.bump(bars); State.misses = Math.min(3, State.misses + 1); S.addEmpathy(TE().miss); }
function countWorked(S, flag) {
  if (State.flags[flag]) return;
  State.flags[flag] = true; State.worked = Math.min(3, State.worked + 1); S.addEmpathy(TE().worked);
}

// The whiteboard guide: available to everyone, any time (also Momento B option 2).
async function readBoard(S) {
  await S.say(ES.w1.boardTitle, ES.w1.board);
  await S.think(ES.w1.boardThink);
  countWorked(S, "workedBoard");
}

const SCRIPTS = {
  // ---------------- Room ----------------
  room: {
    async enter(S) {
      Sound.sfx("buzz");
      await S.fade(0, 2);              // MVP intro: fade from black for 2 s, then control
    },
    hot: {
      window: (S) => S.think(ES.room.window),
      async phone(S) {
        Sound.sfx("buzz");
        for (const [who, line] of ES.room.phoneChat) await S.say(who, line);
        await S.think(ES.room.phone);
      },
      desk: (S) => S.think(ES.room.desk),
      headphones: (S) => S.think(ES.room.headphones),
      piano: (S) => S.think(ES.room.piano),
      async door(S, h) {
        await S.think(ES.room.door);
        Scene.award(h);                 // the door is the sixth clue; count it before leaving
        Sound.sfx("door");
        await S.goto("hall");
      },
    },
  },

  // ---------------- Hallway ----------------
  hall: {
    forward() {
      const d = Scene.def, loc = Scene.local;
      if (!loc.block) return { x: d.blockAt + 12 };
      if (!loc.light) return { x: d.strip.triggerAt + 8 };
      return null;                                    // then the door (an unlocked exit)
    },
    async enter(S) {
      await S.card(ES.cards.morning);
      await S.fade(0, 0.8);
    },
    update(dt, free) {
      const L = Scene.lucia, d = Scene.def, loc = Scene.local;
      if (UI.cardB || UI.fade.a > 0.5) return;           // nothing starts while the time card is up
      // three students talk at once; their bubbles overlap and never read complete
      if (!loc.blockDone) {
        loc.chat = (loc.chat || 0) - dt;
        if (loc.chat <= 0) {
          const i = Math.floor(rnd(0, 3));
          S.bubble(["s1", "s2", "s3"][i], ES.hall.chatter[i], 1.8);
          loc.chat = rnd(0.5, 0.9);
        }
      }
      if (!free) return;
      if (!loc.block && L.x > d.blockAt) { loc.block = true; Scene.run(SCRIPTS.hall.block); }
      else if (!loc.light && L.x > d.strip.triggerAt) { loc.light = true; Scene.run(SCRIPTS.hall.lightStrip); }
    },
    async block(S) {
      const c = await S.choose(ES.hall.blockChoice);
      if (c === 0) {
        await S.wait(TT().hallWaitSeconds);
        await S.say("student2", ES.hall.waitLine);
        Scene.npcs.s1.moveTo(214); Scene.npcs.s3.moveTo(326);
        await S.think(ES.hall.waitThink);
        S.bump(TB().hallWait);
      } else {
        S.bump(TB().hallPass);
        Scene.npcs.s3.moveTo(322, 40);
        await S.say("student3", ES.hall.passLine);
        await S.think(ES.hall.passThink);
      }
      Scene.local.blockDone = true;
      await S.moveTo("lucia", 350);
    },
    async lightStrip(S) {
      const st = Scene.def.strip;
      await S.think(ES.hall.light);
      const c = await S.choose(ES.hall.lightChoice);
      Sound.sfx("hum");
      if (c === 0) { S.bump(TB().lightFast); await S.moveTo("lucia", st.to + 14, 120); await S.think(ES.hall.lightFast); }
      else { S.bump(TB().lightSlow); await S.moveTo("lucia", st.to + 14, 30); await S.think(ES.hall.lightSlow); }
    },
    hot: {
      // No text, by design: she stops, notes drift up, the music changes, the noise comes down.
      async music(S, h) {
        Sound.music("board");
        FX.notes(h.x, 120);
        S.bump(TB().musicBoard);
        await S.wait(TT().musicBoardSeconds);
        Sound.music("hall");
      },
      async design(S) { Sound.sfx("paper"); await S.say("note", ES.hall.note); await S.think(ES.hall.noteThink); },
      flyers: (S) => S.think(ES.hall.flyers),
      async door(S) { await S.think(ES.hall.door); Sound.sfx("door"); await S.goto("w1"); },
    },
    drawMid(ctx, cam) { FX.drawStrip(ctx, cam, Scene.def.strip, Scene.def.floor); },
  },

  // ---------------- Workshop, morning ----------------
  w1: {
    forward() {
      if (!Scene.local.a) return { x: Scene.def.momentAAt - 12 };   // the group, on the left
      if (Scene.hotspot("exit").locked) return { wait: true };
      return null;
    },
    async enter(S) {
      await S.fade(0, 0.8);
      await S.say("prof", ES.w1.prof);
    },
    update(dt, free) {
      if (free && !Scene.local.a && Scene.lucia.x < Scene.def.momentAAt) { Scene.local.a = true; Scene.run(SCRIPTS.w1.momentsAtoD); }
    },
    async momentsAtoD(S) {
      const W = ES.w1, F = State.flags;
      // Momento A
      const a = await S.choose(W.aChoice);
      if (a === 0) {
        await S.moveTo("lucia", Scene.def.groupSpot); Scene.lucia.face = -1;
        for (const line of W.aJoin) await S.say("valeria", line);
        await S.gap(W.aJoinInner, W.aJoinOuter);
        await S.say("valeria", W.aJoinAfter);
        S.bump(TB().aJoin);
      } else if (a === 1) {
        await S.moveTo("lucia", Scene.def.askSpot); Scene.lucia.face = -1;
        await S.say("lucia", W.aAsk);
        await S.say("curiosa", W.aAnswer);
        await S.say("lucia", W.aThanks);
        await S.say("curiosa", W.aWelcome);
        F.asked = true;
        S.bump({ general: TB().aAskRelief });
        countWorked(S, "workedClassmate");
      } else {
        await S.think(W.aWatch);
        F.waited = true;
        S.addEmpathy(TE().observeA);
      }
      // Momento B: the instruction itself raises cognitiva whatever she chooses
      await S.moveTo("lucia", Scene.def.groupSpot); Scene.lucia.face = -1;
      await S.say("mateo", W.bLine);
      S.bump(TB().bBase); if (!F.asked) S.bump(TB().bBaseNoAsk);
      const b = await S.choose(W.bChoice);
      if (b === 0) {
        await S.say("lucia", W.bAsk);
        await S.say("mateo", W.bAnswer);
        await S.think(W.bAskThink);
        S.bump(TB().bAsk);
      } else if (b === 1) {
        await S.moveTo("lucia", Scene.hotspot("board").x); Scene.lucia.face = 1;
        await readBoard(S);
        await S.moveTo("lucia", Scene.def.groupSpot); Scene.lucia.face = -1;
      } else {
        await S.gap(W.nodInner, W.nodOuter);
        F.nodded = true;
        await S.wait(Settings.fast ? 0.2 : TT().nodDelay);
        await S.say("mateo", W.nodLater);
        await S.think(W.nodThink);
        S.bump(TB().nodLater);
      }
      // Momento C, Oportunidad Perdida 1: no input
      S.freeze(true);
      Scene.npcs.julian.face = 1;
      await S.moveTo("julian", Scene.lucia.x - 46, 50); Scene.npcs.julian.face = 1;
      await missedLine(S, "julian", W.c1);
      await missedLine(S, "valeria", W.c2);
      S.bubble("julian", W.c3, 1.6);
      await S.moveTo("julian", 40, 70);
      await missedLine(S, "think", W.cThink);
      countMiss(S, TB().op1);
      // Momento D, Oportunidad Perdida 2: no input
      await missedLine(S, "think", W.dThink);
      Scene.lucia.lift = 2;                       // she barely raises her hand
      await missedLine(S, "valeria", W.d1);
      Scene.lucia.lift = 0;
      await missedLine(S, "mateo", W.d2);
      await missedLine(S, "valeria", W.d3);
      await missedLine(S, "think", W.dThink2);
      countMiss(S, TB().op2);
      S.freeze(false);
      Scene.hotspot("exit").locked = false;
    },
    hot: {
      board: (S) => readBoard(S),
      async exit(S) { await S.think(ES.w1.exitThink); await S.goto("cafe"); },
    },
  },

  // ---------------- Cafeteria ----------------
  cafe: {
    forward() {
      if (Scene.waiter && !State.headphones) return { key: "h" };
      if (Scene.hotspot("exit").locked) return { wait: true };
      return null;
    },
    async enter(S) {
      await S.card(ES.cards.noon);
      await S.fade(0, 0.8);
      await S.moveTo("lucia", Scene.def.seat); Scene.lucia.face = 1;
      const taza = Scene.npcs.taza;
      taza.lift = 1; await S.wait(0.3); taza.lift = 0;   // looks up and nods
      await S.say("taza", ES.cafe.hello);
      countWorked(S, "workedCompanion");
      await S.think(ES.cafe.think1);
      if (!State.headphones) await S.until(() => State.headphones, ES.ui.pressH);
      await S.breathe();
      S.addEmpathy(TE().breathDone);
      await S.think(ES.cafe.think2);
      Scene.hotspot("exit").locked = false;
    },
    hot: { async exit(S) { await S.goto("w2"); } },
  },

  // ---------------- Workshop, afternoon ----------------
  w2: {
    forward() { return Scene.waiter ? { key: "e" } : { wait: true }; },
    async enter(S) {
      await S.card(ES.cards.afternoon);
      await S.fade(0, 0.8);
    },
    update(dt, free) {
      const loc = Scene.local, R = TB().w2Rise;
      if (loc.op3 || UI.cardB || UI.fade.a > 0.5) return;   // the afternoon starts once the card is gone
      loc.t = (loc.t || 0) + dt;
      // Beat 1: automatic accumulation, the room gets louder by itself
      loc.rs = loc.rs || 0; loc.rso = loc.rso || 0;
      const ds = Math.min(R.sensorial.perSec * dt, R.sensorial.max - loc.rs), dso = Math.min(R.social.perSec * dt, R.social.max - loc.rso);
      if (ds > 0) { State.bump("sensorial", ds); loc.rs += ds; }
      if (dso > 0) { State.bump("social", dso); loc.rso += dso; }
      loc.chat = (loc.chat || 0) - dt;
      if (loc.chat <= 0) {
        const ids = ["valeria", "mateo", "julian", "bg1", "bg2", "bg3", "bg4"];
        const lines = ES.w2.noise.filter((l) => l !== ES.noise.open);
        S.bubble(ids[Math.floor(rnd(0, ids.length))], lines[Math.floor(rnd(0, lines.length))], 2.2);
        loc.chat = Math.max(0.35, 1.2 - Scene.t * 0.06);
      }
      if (free && loc.t > Scene.def.op3After) { loc.op3 = true; Scene.run(SCRIPTS.w2.op3); }
    },
    async op3(S) {
      const W = ES.w2, L = Scene.lucia;
      // Oportunidad Perdida 3: the professor asks about the project, not about her. No input.
      S.freeze(true);
      const side = L.x > 820 ? -60 : 60;
      await S.moveTo("prof", L.x + side, 50); Scene.npcs.prof.face = -Math.sign(side); L.face = Math.sign(side);
      await S.say("prof", W.profAsk, { auto: S.auto(W.profAsk) });
      await S.gap(W.profInner, W.profOuter, { auto: S.auto(W.profInner) });
      await S.say("prof", W.profBye, { auto: S.auto(W.profBye) });
      countMiss(S, TB().op3);
      await S.moveTo("prof", 830, 50); Scene.npcs.prof.face = -1;
      S.freeze(false);
      // Beat 3: breaking point. Closing her eyes is her choice (agency, not collapse).
      State.setGeneral(100);
      await S.think(W.breakThink);
      await S.key("e", ES.ui.closeEyes);
      Sound.sfx("swell");
      FX.closeEyes();
      await S.wait(Settings.fast ? 0.2 : 1.6);
      await S.goto("noise");
    },
  },

  // ---------------- Return ----------------
  ret: {
    forward() { return { wait: true }; },
    async enter(S) {
      Scene.lucia.aura = 1;           // faint blue, only on her, only the player sees it
      Scene.lucia.face = -1;
      await S.fade(0, 1.2);
      await S.say("valeria", ES.ret.valeria);
      await S.think(ES.ret.think);
      await S.wait(Settings.fast ? 0.1 : 1.2);
      await S.goto("sum");
    },
  },
};
