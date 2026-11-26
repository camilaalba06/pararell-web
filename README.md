# PARARELL Level 1 (Lucía): Web MVP starter

Starter package for building the Level 1 web demo with Claude Code in VS Code.

## What is here
- `CLAUDE.md`: instructions Claude Code reads automatically (design rules, stack, scene layout, systems, build order).
- `data/es.js`: all Spanish text. `data/sprites.js`: sprite manifest. `assets/`: processed scenes, sprites and portraits.
- `docs/`: design decisions, script, audio prompts, asset list.
- `starter/`: untested draft modules. `src/`: empty, the game code goes here.
- `index.html` already references `src/scenes.js` and `src/main.js`, which do not exist yet.

## How to start
1. Unzip, open the folder in VS Code, open the Claude Code panel in that folder.
2. First message to Claude Code: "Read CLAUDE.md and docs/design_decisions.md, then do build-order step 1. Stop and show me before step 2."
3. In the folder run `node tools/serve.mjs` and open http://localhost:8000 (or right-click `index.html` → "Open with Live Server" in VS Code). `python -m http.server 8000` also works if Python is installed.
4. Work one build-order step at a time and test each in the browser before moving on.

## Audio
Put generated files in `assets/audio/` using the names in `CLAUDE.md`. Without files, the game uses a synthesized fallback.

## Run, jump, test
- Play: `node tools/serve.mjs`, then http://localhost:8000
- Jump to a scene: `?scene=room|hall|w1|cafe|w2|noise|ret|sum`; faster text: `&fast=1`; reduced effects: `&reduce=1`
  (example: http://localhost:8000/?scene=w2&fast=1)
- Tests (Playwright driving the installed Edge): `cd tests`, `npm install` once, then `node smoke.mjs`. Screenshots land in `tests/screens/`.
- Open problems and decisions to review: `NOTES.md`. Numbers to tune: `data/tuning.js`. Positions: `data/scenes.js`.
