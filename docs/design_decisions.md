# PARARELL, Level 1: closed design decisions

Source: `PARARELL_Nivel1_Diseno_v2.docx` (project docs), updated by decisions made with Camila on 2026-11-26. Where this file and v2 disagree, **this file wins**. The changes are listed at the end.

## What the game is
A 2D narrative serious game in Spanish that sensitizes university students (neurotypical players) to the barriers an autistic student faces in a normal day. The player is an observer who ends up feeling complicit. Emotional arc: neutrality, curiosity, wonder, discomfort, guilt ("I have overlooked moments exactly like these"). Nobody in the game is a villain.

## Principles (any design that contradicts one is rejected)
1. **The weight is outside, not inside.** Bars react to how the environment responds to Lucía, never to Lucía's choices or skill.
2. **Two kinds of stimuli.** Social stimuli react to Lucía (collective responsibility). Physical stimuli (light, noise, movement) simply exist (design responsibility).
3. **No correct or incorrect choices for Lucía.** Some environments respond better than others. Approaching/asking is still generally the best strategy, even though it costs her effort. Avoiding is never the safe option: its cost is charged later. Never show "right/wrong" feedback.
4. **The inner world is introspection and agency, not collapse.** Lucía chooses to enter. Transition: the outer world blurs softly, she closes her eyes, the inner world appears.
5. **Full regulation only inside.** Outside: partial (headphones, breathing, leaving). Inside: complete (Silencio, Armonía).
6. **The system is bidirectional.** Environment affects Lucía and Lucía affects the environment. Neither has full control.

## Lucía
19 years old, Graphic Design student, short wavy black hair with blue highlights, large dark slightly almond eyes, pale skin, headphones, oversized green cardigan. Quiet, creative, smart, shy. Music and art are where she is herself. Her social battery drains. She can come across as rude because what she means and what comes out differ (the "gap"). Fears overstimulation and social-emotional situations. Abilities (inner world only): **Silencio** quiets a zone of noise for a few seconds; **Armonía** fixes a quieted zone permanently. Inner form: electric-blue long hair, asymmetric flowing dress, tall boots, long sleeves, origami paper headpiece.

## Day structure
| Time | Scene | Function |
|---|---|---|
| Intro | Room | Six hotspots show who she is. Then the door. |
| Morning | 00 Hallway | Onboarding without instructions. Group blocking the path, light strip, music board, design wall with an unsigned note, noisy flyer board. |
| Morning | 01 Workshop p1 | Momento A (3 options), Momento B (3 options), Oportunidad Perdida 1, Oportunidad Perdida 2. |
| Noon | 02 Cafeteria | Real self-regulation: headphones plus a breathing minigame. No gap, no missed opportunity. |
| Afternoon | 03 Workshop p2 | Automatic accumulation: noise escalates, Oportunidad Perdida 3 (professor), breaking point. |
| Inner | 04 The Noise | No combat. Silencio quiets, Armonía fixes. Resolves when every zone is fixed (2 to 3 minutes). |
| Close | 05 Return | The workshop is exactly as it was. Nobody noticed. Then the five-bar summary (last screen). |

## The gap (the signature narrative device)
Used exactly **three** times: Momento A (join the group), Momento B (nod without understanding), Oportunidad Perdida 3 (professor). The inner line appears slowly in a blue-tinted bubble, then the outer line appears in a normal bubble. Never in the cafeteria.

## Missed opportunities (no player input; movement freezes; the helplessness is the design)
- OP1: Julián starts "Oye, ¿todo bi—", Valeria interrupts, he leaves. Raises emotional.
- OP2: Lucía has the idea, Valeria says it first and gets the credit. (Proposed by Claude on 2026-11-26; v2 mentions OP2 without defining it.)
- OP3: the professor asks about the project, not about her.

## Bars
Five specific bars map to the five autism barriers. One general bar (Estado de Lucía) and one empathy bar (Empatía) are always visible.
| Barrier | Rises with | Falls with |
|---|---|---|
| Sensorial | noise, light, movement | headphones, quiet spaces |
| Cognitiva | ambiguous instructions, changes, multitasking | clarity, structure, direct information |
| Emocional | misunderstandings, social tension, being overlooked | genuine connection |
| Comunicativa | implicit language, irony, interruptions | direct, clear communication |
| Social | prolonged interaction, exclusion, group pressure | chosen isolation, genuine connection |

Visibility: level 1 general bars always visible; level 2 the relevant specific bar appears 1 to 2 seconds with an icon and then disappears; level 3 the full five-bar summary only at the end of the level.

**Empathy bar rules (added 2026-11-26).** It measures the player's attention, not Lucía's decisions (Principle 1). It only goes up, never down. It pulses and plays a soft chime, with no text. It rises when the player reads an environmental clue, stays through a missed opportunity, or finds an environmental response that works. It is NOT the research measure (the pre/post Likert scale is). Its breakdown ("Lo que notaste") is shown only in the closing mirror.

## Visual system
- Pixel art with Celeste-style richness: parallax, particles, glow, colored light and screen effects. Cozy, warm, never grayscale.
- Real color from the start. Stress is expressed by raising saturation and contrast, harder shadows, vignette, and a slight chromatic ghost at peaks. Afternoon: warmer, more saturated light on the same assets.
- Lucía's blue hair highlights glow brighter as pressure rises (the only blue in the outer world).
- The Noise: dark gradient background (not flat black, not white); loose letters and text fragments floating at different depths (no complete speech bubbles); electric-blue spark particles; loose broken pieces of the real workshop (table edge, window frame, whiteboard piece, clock) floating, saturated and slightly distorted. No impossible architecture.
- Ending: the outer world does not change color. Lucía's sprite returns to normal but keeps a faint permanent blue strand or aura, visible only to the player.

## Movement
Hybrid. Free horizontal movement in each scene (A/D or arrows, E to interact) with fixed interaction points. At a decision point (Momento A and B) free movement pauses and options appear anchored to that point. In missed opportunities the player has no input.

## Out of scope for the MVP
The 90-second intro cinematic (MVP: fade from black for 2 seconds, then the player has control). Levels 2 and 3. Combat of any kind. The Likert/Wilcoxon validation instrument.

## Differences from `PARARELL_Nivel1_Diseno_v2.docx`
- Lucía is 19 (v2 says 20) and studies Graphic Design.
- Art direction is pixel art (v2 says vector with texture), and the engine for the demo is the Web (v2 says Unity 2D). Unity is still the final goal, so keep content in data files.
- A visible empathy bar was added to the always-visible general bar.
- The room intro scene and the hallway boards (design wall, flyer board) were added.
- OP2 was defined.
