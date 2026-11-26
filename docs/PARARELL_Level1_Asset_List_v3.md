**PARARELL**

Level 1 asset list

Version 3 · Ten images for ChatGPT, in two rounds

# 1. Approach

Each place is one complete image with its furniture and boards already inside it, and the game adds parallax layers, light, particles, hotspots and every moving effect in code. Characters are Lucía plus two cast lineups. The prompts stay in English because image generators follow English more reliably, and no image contains text, so the game's Spanish is added entirely in code.

**Style.** A cozy, warm pixel-art university world in the spirit of Celeste: soft gradients built from dithering and visible color bands, warm natural light, and electric blue reserved for Lucía. The game raises saturation, contrast and light hardness as pressure builds, so every place is drawn once in calm morning light.

**Master palette.** Cream: \#FBF1DE, \#F3E0BF, \#E6C79B, \#CFA67A. Wood: \#A87A58, \#805A44, \#5A3E34, \#3A2926. Sage: \#B5C4A5, \#8BA58A, \#61806F, \#3F5C57. Dusty teal: \#A6C8CA, \#74A0AB, \#4B7686, \#2F4B60. Rose: \#F0B7A4, \#DE8D79, \#B8625A, \#8A4249. Night: \#0E1126, \#171C3D, \#232B5E. Electric blue, Lucía only: \#1F4FD8, \#3F86FF, \#7DB8FF, \#CFE8FF. A script snaps every image to this palette after generation, so ChatGPT does not need exact hex values.

# 2. Master block

Paste this at the start of every prompt, then add the asset line.

> Pixel art with large, clearly visible square pixels and hard pixel edges. Soft gradients are built only from dithering and three or four visible color bands, with no blur and no anti-aliasing. Warm, cozy, natural morning light and a limited palette: cream, warm wood brown, sage green, dusty teal and soft rose, with deep navy for the darkest shadows and never pure black. Electric blue only where the asset line says so. Perspective: strictly a flat side view for a 2D side-scrolling game, like a stage set, with no top-down, no 3D, no isometric and no deep perspective. Characters have a thin dark-brown outline. No text, no border, no watermark. Use the widest landscape format available. Unless the asset line says it fills the whole image, the background is solid pure magenta with no ground shadow.

# 3. Rules

1.  Attach two or three of your inspiration images to your first prompt and add: Use the attached images only for mood, color feeling and level of detail.

2.  Generate A01 first and approve it. Attach it to every other Lucía prompt.

3.  When the style drifts, regenerate from the master block instead of asking for small edits.

4.  Save the original PNG with the asset ID as the file name, for example A01_lucia_standing.png, and send me the originals, not screenshots.

5.  Scenes fill the whole image and are composed so the important objects sit in the middle 70% of the height, because the game crops them to a wide format.

# 4. Round 1: the intro and the hallway

**A01 Lucía standing**

> A small young woman of about nineteen, full body, facing right, standing with a quiet, closed posture. Short wavy black hair with clear blue highlights, large dark slightly almond-shaped eyes, a deep observant gaze, a serious neutral expression, pale skin. Simple youthful clothes: an oversized cardigan, plain trousers, sneakers. Over-ear headphones rest around her neck. The hair highlights are the only blue.

**A02 Lucía walking (attach A01)**

> The same woman facing right, shown in four different walking poses side by side in one image, evenly spaced, same size and style in every pose, feet on the same level.

**A06 Lucía portraits (attach A01)**

> Three chest-up portraits of the same woman side by side in one image, facing the viewer and slightly turned, same style: one neutral and closed, the face other people see; one soft, with a small genuine smile and warm eyes, the face she feels inside; one tense, with a slightly furrowed brow and tired eyes. This is the one prompt where the side-view rule does not apply.

**R01 Her room (fills the whole image)**

> A cozy bedroom seen as a flat side cutaway like a stage set, with everything in the image: a large window on the left with soft morning light and a view of rooftops and a tree; a single bed with a sage-green blanket; a bedside table with a smartphone whose screen shows notifications; a wooden drawing desk with a half-finished typographic poster pinned above it, pencils and a small lamp; an electronic piano on a stand with sheet music; a wall shelf with books, a plant and over-ear headphones hanging from a hook; a door on the far right with a jacket and a backpack hanging beside it. Warm cream wall and wooden floor, no people. Fill the whole image, no magenta.

**H01 The hallway (fills the whole image)**

> A university hallway seen as a flat side view like a stage set, with everything in the image: tall windows on the left showing a sunny campus; a row of lockers and two classroom doors; a cork music bulletin board with concert flyers; a gallery wall of student posters with one bold poster in cream and electric blue and a small yellow sticky note beside it; a noisy bulletin board with many overlapping flyers in clashing colors; two wooden benches and potted plants. Warm cream walls with wooden trim and a light wooden floor, no people, no readable text. Fill the whole image, no magenta.

# 5. Round 2: the rest of the level

**T01 The workshop (fills the whole image)**

> A university design-workshop classroom seen as a flat side view like a stage set, with everything in the image: large windows, a big blank whiteboard, a wall clock, shelves of materials, and two clusters of work tables with chairs holding laptops, paper and markers. Warm cream tones, no people, no readable text. Fill the whole image, no magenta.

**C01 The cafeteria (fills the whole image)**

> A university cafeteria seen as a flat side view like a stage set, with everything in the image: a service counter with a coffee machine, a menu board with no readable text, large windows, and two round tables with chairs, trays and cups. Warm tones, no people. Fill the whole image, no magenta.

**N01 Cast lineup 1**

> Four different people standing in a row, evenly spaced and not overlapping, all facing right, same style and size, in one image: a talkative student with a lively expression and bright casual clothes; a confident student in smart casual clothes standing relaxed; a distracted student looking down at a phone; a calm, friendly student in ordinary clothes with an open, attentive expression.

**N02 Cast lineup 2**

> Four different people standing in a row, evenly spaced and not overlapping, all facing right, same style and size, in one image: a professor in a sweater and glasses holding a marker; a curious, friendly student holding a notebook; a student with a small warm smile holding a mug; an ordinary student in plain clothes.

**I01 Lucía in her inner world (attach A01)**

> The same woman transformed: longer electric-blue hair, eyes with tiny sparks of light, an asymmetric short dress of light fabric that flows like sound waves, tall boots, long sleeves, and a folded-paper origami headpiece. Upright, calm posture, facing right. Navy and electric blue with cream details.

# 6. Made in code

- Parallax layers, light rays, dust, glow and the morning and afternoon lighting, built from the scene images.

- Hotspots in the room and the hallway, the phone buzz, and the highlights on interactive objects.

- Walking, breathing and bobbing for all characters, the group that blocks the hallway made from the cast lineups, and the headphones effect.

- Lucía's hair highlights brightening as pressure rises, so her silhouette shows her state.

- The Noise: floating letters, voice ribbons, broken pieces of the workshop and the dark gradient with blue particles. Silencio and Armonía as light effects.

- All interface: the bars, the empathy bar, dialogue boxes, the inner-line layer and the closing summary, plus the pixel font and every piece of Spanish text.

- All audio. Music is requested separately.
