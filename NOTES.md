# Build notes (open problems and decisions to review)

## Open problems

None open. All 167 checks in `tests/smoke.mjs` pass.

### Fixed during the run

- Contrast audit failed on afternoon chatter (failed twice, parked here, then fixed): the chatter
  and the rising bars started underneath the "Tarde" time card. Now the afternoon (and the
  hallway crowd) only start once the card is gone, and OP3's 14 s count from that moment.

## Playtest round 1 (2026-11-26)

- "Stuck in the first workshop scene": no code-level soft-lock was found. `tests/explore.mjs` (a player
  that answers everything at random and sweeps the room pressing E everywhere) finishes every scene,
  at normal and fast speed, with several seeds. The likely cause was perceptual: Lucía arrives next to
  the exit, which stayed silent and invisible until after Momento D, and Momento A only starts left of
  x 400, with nothing pointing there. Fixed with: exits that are locked still show their prompt and say
  what is missing; an objective line per scene; an arrow on the next target (`Scene.forward()`); and a
  safety net that unlocks exits if a scene script ever throws.
- Objective lines (`ES.obj`) and locked-exit messages (`ES.locked`) were written by Claude; review the wording.

## Decisions made without asking (please review)

- Room: the door counts as the sixth clue (Guion: "Seis puntos de interacción… cada pista leída").
  Reading it also leaves the room, so every finished run reads at least that one.
- Phone: the group chat is shown as normal dialogue lines (Valeria, Mateo), not a phone overlay.
- Missed opportunities: NPC lines are floating bubbles and Lucía's inner lines close on their own
  (`TUNING.ui.autoBase` + length / `autoCps` seconds). No key advances them.
- The headphones indicator is hidden in The Noise (headphones do not apply inside).
- Headphones (H) work whenever no dialogue or choice is on screen, except during the missed
  opportunities and in The Noise. They stay on across scenes until taken off.
- Workshop layout changed from the CLAUDE.md table so nobody stands on Lucía: background students at
  400, 612, 676, 742 (one fewer), `askSpot` 535 (Lucía stands right of the classmate to ask).
- Background students use flips and small hue shifts (≤ 14°); larger `hue-rotate` turned skin blue/green.
- The Noise: the seven zones share the 13 day fragments (about two each); "Oye, ¿todo bi—" floats apart.
  The "Si solo lo callo, vuelve…" line plays the first time a silenced zone grows back.
- Controles panel lists two contextual rows beyond the Guion's list: breathing (Espacio) and Silencio/Armonía (Q/E).
- Captions text (`ES.captions`) was written by Claude; review the wording.

## Known rough edges

- Pixelify Sans draws "5" like "S" at these sizes ("Dura unos 15 minutos" reads "1S"). The "fl"/"fi"
  ligature bug ("Aechas") is fixed in code. Options: keep, or use another pixel font for digits.
- No parallax: each scene is a single painted image. Light shafts and dust move at a different rate
  than the background, which is the only depth cue.
- Hallway light strip is a simple procedural shape on the floor.
- Lucía's "raised hand" in Momento D is a 2 px lift (there is no sprite for it).
- Audio is the synth fallback only (no files in assets/audio/).
