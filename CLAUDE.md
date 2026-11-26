# PARARELL, Level 1 (Lucía): Web MVP

You are building the **Web MVP of Level 1** of PARARELL, a 2D narrative serious game in Spanish that sensitizes university students to autism. Camila (the designer, Multimedia Engineering student, Semillero Real + Media, Cúcuta) owns every design decision. The final goal is a Unity 2D game, so this web version is a playable demo that must be easy to port.

Read in this order before writing code: `docs/design_decisions.md` (the rules), `docs/PARARELL_Level1_Guion.md` (all Spanish text and the scene beats), then this file.

## Non-negotiable design rules
1. The weight is outside: bars react to the environment's response, never to Lucía's skill or "correct" choices. No right/wrong feedback anywhere.
2. No combat. The Noise is regulated with Silencio then Armonía, never destroyed.
3. Real color always. Stress = saturation/contrast/vignette, never grayscale.
4. The "gap" (inner line slow, then outer line) appears exactly three times: Momento A (join), Momento B (nod), Oportunidad Perdida 3 (professor). Never in the cafeteria.
5. Missed opportunities (3) have **no player input**. Movement freezes.
6. The empathy bar only goes up, never down, and has no text feedback.
7. Never hardcode Spanish in code: every string lives in `data/es.js` (`window.ES`). Image assets contain no text.
8. Do not add features that are not in the docs. If something is ambiguous, ask Camila.

## Stack and constraints
- Vanilla JavaScript, HTML5 Canvas, **no build step, no framework, no npm dependency for the game**. Classic `<script>` tags (not ES modules) so it also works from a plain static server. Target: current Chrome/Edge/Firefox desktop.
- Run with a static server (needed for audio file loading): `python3 -m http.server 8000` and open `http://localhost:8000`, or VS Code "Live Server".
- Content (text, bar rules, scene beats, hotspot coordinates) must live in data files, not in logic, so the Unity port is cheap. Express scene scripts using a small vocabulary only: `say`, `think`, `gap`, `choose`, `bump`, `addEmpathy`, `moveTo`, `wait`, `fade`, `card`, `goto`.
- Two canvases stacked in `#stage`: `#world` is 572×322 internal pixels, scaled by CSS with `image-rendering: pixelated` at an **integer scale**; `#ui` is a crisp overlay at device resolution for text and HUD. Pixel font: Pixelify Sans from Google Fonts, falling back to monospace.
- Keep a debug interface: `?scene=room|hall|w1|cafe|w2|noise|ret|sum` jumps to a scene, `?fast=1` speeds up text, `?reduce=1` turns on reduced effects, and `window.G` exposes the game state for tests.

## Files
```
index.html            script order: data/sprites.js, data/es.js, src/*.js
css/style.css
data/es.js            ALL Spanish text (window.ES). Done.
data/sprites.js       window.SPR: per-scene sprite sizes (w,h; sheet also fw,frames). Generated; do not edit by hand.
data/palette.json     96-color palette extracted from the approved art (documentation; assets are already snapped).
assets/scenes/        R01_room, H01_hallway, T01_workshop, C01_cafeteria  (966×322 each)
assets/sprites/<set>/ per-scene pre-scaled sprites, set = room | hall | work | cafe
assets/portraits/     portrait_neutral|soft|tense (56 px tall, dialogue box)
assets/audio/         (empty) generated music/sfx go here, see "Audio"
docs/                 design_decisions.md, Guion (Spanish text), Audio prompts, Asset list
starter/              UNTESTED draft modules (core, audio, ui, actors) written before this handoff. Reuse or rewrite; run and verify before trusting them.
src/                  your code goes here
```
Characters in `assets/sprites/<set>/`: `lucia_stand`, `lucia_walk_sheet` (4 frames, `fw` wide, 8 fps), `lucia_inner`, and the cast `n01_habla` (Valeria), `n01_asume` (Mateo), `n01_distraido` (Julián), `n01_calmo` (background), `n02_profesor` (Profesor Ríos), `n02_curiosa` (anonymous classmate who answers well, Momento A), `n02_taza` (cafeteria table companion), `n02_comun` (background). All sprites face right; flip for left. Anchor = bottom-center. Use the sprite set that matches the scene, because each set is pre-scaled so characters fit the scene's perspective: Lucía is 189 px tall in `room`, 127 in `hall`, 174 in `work`, 140 in `cafe` (the cafeteria and the Noise reuse their own set; the Noise uses `work`). Do not scale sprites at runtime. For extra background students, reuse `n01_calmo` / `n02_comun` with `ctx.filter = "hue-rotate(Ndeg)"`.

## Scene layout (world coordinates; world is 966×322, camera window 572 wide follows Lucía with smoothing, clamped to 0..394)
Floor line (feet y): room 306, hall 302, workshop 305, cafeteria 304. Lucía speed ≈ 60 px/s. These coordinates were measured from the images by hand, so verify them visually and adjust.

| Scene | Lucía starts | Hotspots / triggers (x) | NPCs (x) |
|---|---|---|---|
| room | 90 | window 160, phone 295, desk+poster 425, headphones 606, piano 670, door 903 | none |
| hall | 40 | group-blocks trigger when x>175; light strip x 545 to 700 (trigger at 520); music board 456; design wall/note 650; flyers 792; door 922 | three background students at 238, 268, 300 |
| w1 (morning) | 930, facing left | Momento A trigger when x<400; whiteboard (guide) 583; exit door 940 (enabled after Momento D) | Valeria 100, Mateo 172, Julián 246, anonymous classmate 470, Profesor 830 (facing left); background students around 330, 380, 560, 650, 720 |
| cafe | 40 | table 435, Lucía's seat 360 (auto-walk), exit 940 | table companion 525 (facing left) |
| w2 (afternoon) | 930 | OP3 triggers after about 14 s | same layout as w1 |
| noise | 480 | zones at x 90, 230, 360, 490, 620, 760, 890 | none |
| ret | 560 | none | same layout as w2 |

Characters stand next to the cafeteria table, because there are no sitting sprites yet.

## Systems
**State** (`State`): `g` general bar (Estado de Lucía), five specific bars (`sensorial, cognitiva, emocional, comunicativa, social`) and `raised[bar]` (cumulative increase, used by the summary), `empathy` (0..100, up only), `clues` (set of the six room clues), `worked` (environment responses that worked, max 3: anonymous classmate, the whiteboard guide, the cafeteria companion), `misses` (missed opportunities watched, max 3). `bump(bar, amt)` raises or relieves a bar, adds `amt*0.55` to `g`, and shows a toast for the bar when |amt| ≥ 4. While the headphones are on, positive sensorial increases are halved.

**Increments** (starting values; tune in playtest, keep them in a data file):
- Hallway: block (wait) sensorial +4, (pass) sensorial +8; light strip (fast) +7, (slow) +11; music board sensorial −6; flyers: none.
- Momento A: join comunicativa +12, sensorial +6, social +6; ask a classmate: none, `worked++`, general −2; wait and observe: none, but sets `flags.waited`.
- Momento B: ambiguous instruction cognitiva +10 (+6 more if the player did not ask in A); ask Mateo cognitiva +8, comunicativa +5; whiteboard guide: none, `worked++`; nod: cognitiva +12 later plus emocional +6, social +4 when Mateo asks about the palette.
- OP1 emocional +14; OP2 emocional +10, comunicativa +6; OP3 emocional +14.
- Cafeteria: companion `worked++`; each breathing cycle sensorial −14×accuracy, social −8×accuracy, general −10×accuracy.
- Workshop p2: sensorial rises about +0.9 per second up to +18, social about +0.5 per second up to +12; at the breaking point `g = 100`.
- Noise: `g` follows the fraction of unfixed zones, down to about 35.
- Empathy: each room clue +5; hallway note, flyers and music board +4 each; each missed opportunity watched +8; each `worked` response +10; observing in A +3; finishing the breathing +4.

**Pressure visuals** (`p = smoothed g/100`): world filter `saturate(1+0.5p) contrast(1+0.18p)`, vignette alpha `0.45p`, chromatic ghost (second copy offset 2 px, alpha ≤ 0.12) when `p > 0.8`, Lucía's hair glow when `p > 0.45`. Afternoon scenes add a warm tint and harder light shafts. Morning scenes have slow diagonal light shafts and drifting dust. Respect `Settings.reduce`: no filter, no ghost, no flicker, calmer particles.

**Dialogue UI**: bottom box with name tab; Lucía's portrait (`portrait_neutral`, or `portrait_tense` when `g > 65`, `portrait_soft` for inner lines); typewriter at about 52 characters per second (26 for inner lines, shown in a blue-tinted box with italic text); E/Enter/Space/click completes the text, then advances. Options: 1/2/3 keys, arrows plus E, or mouse. NPC chatter appears as floating bubbles above the NPC. Sound captions show at the top when `Settings.subs` is on.

**Controls**: A/D or arrows move, E interacts, H toggles the headphones (low-pass about 650 Hz on everything in the room, sensorial gains halved, HUD indicator), Esc pauses (Continuar / Opciones / Salir al menú with confirmation). Interaction prompt: an "E" bubble with the label above the nearest hotspot in range (|dx| < width/2 + 22). **Guard against the classic bug**: the E that closes the last line of a dialogue must not also trigger a hotspot in the same frame.

**Scene scripts** are async functions with a helper that locks player input while running. `G.busy` stops triggers from firing twice. Every scene has: background, sprite set, floor y, spawn, hotspots, triggers, music mood, tint.

**Breathing minigame** (cafeteria): circle grows 4 s (inhale, hold SPACE) then shrinks 6 s (exhale, release); 3 cycles; accuracy per cycle = average of the fraction of the inhale spent holding and the fraction of the exhale spent released (ignore the first 0.4 s of each phase); no hard failure, only less relief ("Otra vez. Sin prisa.").

**The Noise** (inner world, Lucía uses `lucia_inner`, floating): procedural background (dark navy gradient, drifting blue sparks), drifting rotated crops of `T01_workshop.png` as broken pieces (table, window, whiteboard, clock, shelf), and seven text-fragment zones made from the day's lines (`ES.w2.noise` plus "Oye, ¿todo bi—"). States per zone: `loud`, `quiet` (after Q, about 9 s, then regrows), `fixed` (after E on a quiet zone; its fragments dim and drift to the background). Reach ≈ 100 px in x. Loud zones raise the noise level (visual and audio). When all zones are fixed: resolve (music resolves, Lucía's two closing lines), fade to Return. The fragment "Oye, ¿todo bi—" can never be fixed and stays floating (optional detail).

**Return and summary**: `w2` scene as it was, Lucía back to normal with a faint blue aura only on her; Valeria repeats her interrupted line; fade to the summary screen: five bars with the caption chosen by `raised[bar]` (below 20 low, below 38 medium, otherwise high), then page 2 "Lo que notaste", the closing text and "Volver al inicio".

## Audio
Place generated files in `assets/audio/` as `M01_room_loop`, `M02a_hallway_calm`, `M02b_hallway_tension`, `M02c_music_board`, `M03a_workshop_calm`, `M03b_workshop_tension`, `M04_cafeteria_breathing`, `M05_workshop_afternoon`, `M06_the_noise`, `M07_armonia`, `M08_summary` (`.ogg`, `.mp3` or `.wav`). Load with `fetch` plus `decodeAudioData`; loop through `AudioBufferSourceNode`; crossfade the loop point by 2 s; tension layers fade in with `p`. **If a file is missing, fall back to a small WebAudio synth** (D major pad, Lucía's motif D F♯ A E left unresolved, resolving to D only in the Armonía ending; unintelligible voice noise in The Noise) so the game is always playable. Sound effects: synthesize them (see the SFX list in `docs/PARARELL_Level1_Audio_Prompts.md`) or load `S01…S14` files if present. The audio context must be created after the first user gesture.

## Accessibility (required)
Reduced-effects option (title screen warning + Options). No more than 3 flashes per second (WCAG 2.3.1). Sound captions. Text contrast ≥ 4.5:1. Never rely on color alone for bar identity. No sudden loud sounds.

## Known art limitations (not bugs in the code)
- `lucia_walk_sheet`: poses 1 and 3 are near-identical contact poses and the arms do not swing. Add a 1 px bob. A regenerated sheet may come later.
- No sitting sprites (cafeteria, workshop). Characters stand next to the furniture.
- The headphones came out slightly orange after palette snapping.
- Lucía has chibi proportions (kept on purpose).

## Build order (commit after each; verify in a real browser with Playwright or Chrome before moving on)
1. Skeleton: canvases, integer scaling, loader, input, game loop, fonts, title screen with Options and the content warning.
2. State, HUD (two always-visible bars), dialogue and choice UI, bubbles, fades, cards, pause menu.
3. **Room** scene with all six hotspots and the door. Acceptance: every clue gives empathy +5 once; the door leads to the hallway.
4. **Hallway**: the three situations, boards, headphones mechanic. Acceptance: waiting vs passing differ; the light strip cannot be avoided; the music board shows no text.
5. **Workshop p1**: Momento A, B, OP1, OP2, exit. Acceptance: the gap appears in A (join) and B (nod); OP1 and OP2 take no input.
6. **Cafeteria**: companion greeting, headphones prompt, breathing minigame.
7. **Workshop p2** including OP3 (gap) and the breaking point, then **The Noise**, **Return** and **Summary**.
8. Polish: parallax/light shafts, particles, pressure visuals, reduced-effects mode, audio (files or synth), captions.
9. Playtest pass (see below) and fix.

## Testing
Add a Playwright script (`tests/smoke.mjs`) that loads each `?scene=` and checks for console errors, then plays a scripted full run with `?fast=1` and takes screenshots of each scene and of the summary. Test the keyboard paths for every choice, the E-key double-trigger guard, Esc pause/resume, and the reduced-effects mode.

## Style
Small modules, no globals except `G`, `State`, `ES`, `SPR` and a few singletons. Comments only where the reason is not obvious. Do not commit generated files you did not create. Keep the bar increments and hotspot coordinates in data files so Camila can tune them.

## Open decisions (ask Camila before changing)
- Two always-visible bars (Estado de Lucía and Empatía) may overload the HUD (Nielsen). Keep both for the first playtest, then consider merging.
- OP2 and the unsigned note were written by Claude, not defined in the original design document.
- Final engine is Unity 2D. Nothing in this web build should make that port harder.
