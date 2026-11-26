// Scene layout: backgrounds, floors, spawns, hotspots and NPC positions (world coordinates, world 966 x 322).
// x / w: hotspot centre and width (in range when |lucia.x - x| < w / 2 + 22). py: where the "E" prompt floats.
// label: key in ES (dot path). emp: empathy key in TUNING.empathy, given once per hotspot. clue: counts as a room clue.
// exit: leads to the next scene. locked + lockedMsg (ES path): the prompt still shows and E explains what is missing.
// Coordinates were measured on the backgrounds by hand; adjust freely.
// hue: small hue-rotate for repeated background students (large values turn skin blue or green, so keep it under ~20).
(function () {
  const workshopCast = [
    { id: "valeria", key: "n01_habla", x: 100 },
    { id: "mateo", key: "n01_asume", x: 172 },
    { id: "julian", key: "n01_distraido", x: 246 },
    { id: "curiosa", key: "n02_curiosa", x: 470 },                  // apart from the group, facing right
    { id: "prof", key: "n02_profesor", x: 830, face: -1 },
    // background students, spaced so nobody stands on top of Lucía at her spots (groupSpot 318, askSpot 535, spawn 930)
    { id: "bg1", key: "n01_calmo", x: 400, face: -1 },
    { id: "bg2", key: "n02_comun", x: 612 },
    { id: "bg3", key: "n01_calmo", x: 676, hue: 14, face: -1 },
    { id: "bg4", key: "n02_comun", x: 742, hue: -14 },
  ];
  window.SCENES = {
    room: {
      bg: "room", set: "room", floor: 306, spawn: 90, face: 1, music: "room", light: "morning",
      hotspots: [
        { id: "window", x: 160, w: 200, py: 96, label: "room.labels.window", emp: "roomClue", clue: true },
        { id: "phone", x: 295, w: 34, py: 172, label: "room.labels.phone", emp: "roomClue", clue: true },
        { id: "desk", x: 425, w: 150, py: 150, label: "room.labels.desk", emp: "roomClue", clue: true },
        { id: "headphones", x: 606, w: 44, py: 82, label: "room.labels.headphones", emp: "roomClue", clue: true },
        { id: "piano", x: 650, w: 150, py: 156, label: "room.labels.piano", emp: "roomClue", clue: true },
        { id: "door", x: 885, w: 130, py: 112, label: "room.labels.door", emp: "roomClue", clue: true, exit: true },
      ],
    },
    hall: {
      bg: "hall", set: "hall", floor: 302, spawn: 40, face: 1, music: "hall", light: "morning",
      blockAt: 175,                       // the group blocks the way when Lucía passes this x
      strip: { from: 545, to: 700, triggerAt: 520 },
      hotspots: [
        { id: "music", x: 456, w: 120, py: 70, label: "hall.labels.music", emp: "hallBoard" },
        { id: "design", x: 640, w: 110, py: 62, label: "hall.labels.design", emp: "hallBoard" },
        { id: "flyers", x: 792, w: 150, py: 66, label: "hall.labels.flyers", emp: "hallBoard" },
        { id: "door", x: 922, w: 50, py: 104, label: "hall.labels.door", exit: true },
      ],
      npcs: [
        { id: "s1", key: "n01_calmo", x: 238 },
        { id: "s2", key: "n02_comun", x: 268, hue: 0, face: -1 },
        { id: "s3", key: "n01_calmo", x: 300, hue: 14, face: -1 },
      ],
    },
    w1: {
      bg: "work", set: "work", floor: 305, spawn: 930, face: -1, music: "workshop", light: "morning",
      momentAAt: 400, groupSpot: 318, askSpot: 535,
      hotspots: [
        { id: "board", x: 583, w: 200, py: 92, label: "w1.boardTitle" },
        { id: "exit", x: 940, w: 40, py: 150, label: "w1.exit", exit: true, locked: true, lockedMsg: "locked.w1Exit" },
      ],
      npcs: workshopCast,
    },
    cafe: {
      bg: "cafe", set: "cafe", floor: 304, spawn: 40, face: 1, music: "cafe", light: "noon",
      seat: 360,
      hotspots: [{ id: "exit", x: 940, w: 40, py: 150, label: "w1.exit", exit: true, locked: true, lockedMsg: "locked.cafeExit" }],
      npcs: [{ id: "taza", key: "n02_taza", x: 525, face: -1 }],
    },
    w2: {
      bg: "work", set: "work", floor: 305, spawn: 930, face: -1, music: "afternoon", light: "afternoon",
      op3After: 14, groupSpot: 318,
      hotspots: [],
      npcs: workshopCast,
    },
    noise: {
      bg: null, set: "work", floor: 290, spawn: 480, face: 1, music: "noise", light: "inner", inner: true,
      zones: [90, 230, 360, 490, 620, 760, 890], reach: 100,
      hotspots: [],
    },
    ret: {
      bg: "work", set: "work", floor: 305, spawn: 318, face: 1, music: "afternoon", light: "afternoon",
      hotspots: [],
      npcs: workshopCast,
    },
  };
})();
