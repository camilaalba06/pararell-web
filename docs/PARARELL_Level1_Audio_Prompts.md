**PARARELL**

Level 1 music and sound prompts

Version 1 · Eleven music prompts and fourteen sounds, tool-agnostic, in English

# 1. Approach

The music is built so the game can raise the tension without switching tracks. Every music prompt shares one key (D major), one tempo (72 BPM, except the cafeteria) and one four-note motif for Lucía, so a calm layer and a tension layer can be mixed live and the pressure bar drives their volume. The motif is D, F sharp, A and then E, left unresolved. It resolves to D only once, in the last seconds of the Armonía track.

The prompts work in Suno, Udio, Stable Audio and similar tools, and the sound effects work in ElevenLabs or any text-to-sound tool. The generators vary, so treat each prompt as a starting point and listen to two or three results. Prompts are in English and the sound has no words, except the murmur of unintelligible Spanish voices in the hallway and The Noise.

# 2. Master block

Paste this at the start of every music prompt, then add the track line.

> Instrumental only, no vocals and no lyrics. Warm, intimate indie-game score in the spirit of Celeste: felt or upright piano, soft analog synth pads, gentle arpeggios, light glassy bells, subtle tape warmth. Key of D major, 72 BPM, 4/4 time. Lucía's motif is four piano notes, D, F sharp, A and then E, left unresolved. Seamless loop of about 60 seconds, with no fade-in and no fade-out, and no drum kit unless stated. Mastered quiet and soft, with no sudden loud moments and no sharp high frequencies.

# 3. Rules

1.  Generate each track two or three times and keep the one that loops cleanly. Generators rarely loop perfectly, so the game crossfades the last two seconds into the first two.

2.  Layer tracks (M02, M03) must come out at the same tempo and key. If the tension layer drifts, generate it again with the base track attached as a reference.

3.  Export WAV, and name files by ID, for example M01_room_loop.wav. Send me the originals.

4.  Check the licence of the tool you used. If the game is part of research, state in the paper that the audio is AI-generated.

5.  Keep every sound soft. The game offers a reduced-effects option, and sudden loud sounds would defeat the purpose of a game about overstimulation.

# 4. Music

**M01 Her room, morning**

> Morning in a small bedroom. A solo felt piano plays Lucía's motif very slowly, with long pauses between phrases. A faint warm pad sits underneath. Every sixteen bars a single soft glass bell rings, like distant light. Very sparse, private and safe.

**M02a Hallway, calm layer**

> Walking through a sunny university hallway. Soft plucked synth, a gentle piano arpeggio and a light brush shaker. A little more movement than a bedroom, but still calm, with plenty of space in the mix.

**M02b Hallway, tension layer (attach M02a)**

> Only the tension layer, to be played on top of the calm layer, at the same tempo and key. A low sustained pad, slowly rising shimmering strings, a faint ticking pulse, and a small dissonance between C sharp and D. No melody, nothing aggressive.

**M02c The music board**

> A tiny complete piece of 20 seconds for piano and cello in D major, intimate and warm, as if heard through a door. It has a clear beginning and a gentle ending.

**M03a Workshop morning, base layer**

> A quiet focused classroom in the morning. A steady soft marimba ostinato, a light pad and a little forward motion. Mid-low energy, friendly and concentrated.

**M03b Workshop morning, tension layer (attach M03a)**

> Only the tension layer, same tempo and key. Extra rhythmic patterns in different subdivisions (three against four), a brighter higher register, denser harmony, and a faint high sine tone. Busy, not frightening.

**M04 Cafeteria breathing**

> An ambient pad that breathes at exactly six breaths per minute: it swells for four seconds and releases for six, in D major at 60 BPM. A soft glass bell sounds on each exhale. The motif appears quietly only in the last ten seconds.

**M05 Workshop afternoon**

> The same workshop as the morning but warmer and denser, in late afternoon light. A low continuous drone, a clock-like tick, a marimba ostinato that is slightly too fast, and sustained strings that keep rising. Anxious but never horror and never aggressive.

**M06 The Noise**

> An abstract dense texture. Dozens of overlapping whispered and spoken Spanish voices that are never intelligible, granular chopped speech, reversed piano fragments, dissonant clusters (D, E flat, F sharp, G sharp) and shimmering glass tones. Slow swells, no steady beat and no melody. Overwhelming but not frightening, moving between left and right.

**M07 Armonía resolution (attach M06)**

> Starts from the same dissonant texture. Over 90 seconds the voices align into soft sustained vowel pads, with no words, harmonizing in D major. The dissonant cluster resolves into a clean D major chord, and at the very end the piano motif finally lands on D. Warm and relieved.

**M08 Summary screen**

> A single felt piano, very quiet, plays Lucía's motif slowly and ends on E, unresolved. A long reverb tail and nothing else. About 40 seconds.

# 5. Sound effects

Each line is a text-to-sound prompt. Request two or three variations of the short ones.

**S01 Footsteps**

> Four soft footsteps of sneakers on a wooden floor, with a quiet room tone. Two seconds.

**S02 Door**

> A wooden door opens and closes gently in a quiet room. Two seconds.

**S03 Phone buzz**

> A smartphone vibrates three times on a wooden table, with a short pause between each. Two seconds.

**S04 Headphones on**

> Over-ear headphones being put on: a soft leather creak and a thump, then the surrounding room sound becomes muffled. One and a half seconds.

**S05 Headphones off**

> Over-ear headphones being taken off: a soft creak, then the room sound returns. One and a half seconds.

**S06 Pencil on paper**

> A pencil sketching lines on paper. Three seconds.

**S07 Paper note**

> A sticky note being peeled off a wall. One second.

**S08 Hallway murmur**

> A crowd murmur in a university hallway, many overlapping Spanish-speaking voices, never intelligible, with soft laughter. A loop of ten seconds.

**S09 Light strip**

> A faint rising electrical hum with a high shimmer, swelling slowly and then falling. Four seconds.

**S10 Empathy pulse**

> A soft warm chime, a single glass-bell note, very gentle. Six tenths of a second.

**S11 Silencio**

> A soft inhaling whoosh of filtered air that absorbs sound and ends in a short silence. One and a half seconds.

**S12 Armonía**

> A gentle shimmer of a glass harmonica chord, warm, resolving into a clean major chord. Two seconds.

**S13 Breathing guide**

> A slow pad swell for four seconds, then a release for six seconds, soft and warm. Ten seconds.

**S14 Closing her eyes**

> A reverse swell with a muffled whoosh that settles into a calm sustained tone. Three seconds.

# 6. Made in code

- The tension layers (M02b, M03b) fade in and out with the pressure bar, and the track crossfades at its loop point.

- The headphones effect: a low-pass filter and a drop in volume applied to everything except Lucía's own sounds, with no extra asset.

- The position of each voice in The Noise on the stereo field, and its volume dropping when Armonía fixes it.

- The subtitles for sounds, taken from the Spanish script, and the reduced-effects mode that lowers high frequencies and removes the sharpest sounds.
