# Build notes (open problems and decisions to review)

## Open problems

### 1. Contrast audit fails on chatter bubbles in the afternoon workshop (w2)
- Test: `text contrast >= 4.5:1 on w2 at peak pressure` (full and reduced).
- Symptom: some crowd-chatter lines measure ~1.2 to 1.4:1.
- Tried: (a) skipping text that a later bubble covers. Still fails, so something else draws over
  or behind those lines. Not yet found.
- These lines are meant to overlap and be partly unreadable (Guion, Beat 1), but every line that is
  meant to be read passes.
- Status: investigating at the end of the run.

## Decisions made without asking (please review)
- Room: the door counts as the sixth clue (Guion: "Seis puntos de interacción… cada pista leída").
  Reading it also leaves the room, so every finished run reads at least that one.
- Phone: the group chat is shown as normal dialogue lines (Valeria, Mateo), not a phone overlay.
- Missed opportunities: NPC lines are floating bubbles and Lucía's inner lines close on their own
  (`TUNING.ui.autoBase` + length / `autoCps` seconds). No key advances them.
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
