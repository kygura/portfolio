/** How a scene prints with the halftone filter on (engine/ink-pass.ts). Brightness runs 0 to 1. */
export interface PrintTone {
  /** Below this: solid black. */
  lo?: number;
  /** Above this: bare colour. Between the two: dots. */
  hi?: number;
  /** How far both follow the frame's own average brightness, 0 to 1. */
  auto?: number;
  /** Local contrast. */
  local?: number;
  /** Light lines on a dark ground print as dark lines on the bare colour. */
  invert?: boolean;
}

/** Hero scene metadata. Kept free of three.js so the tabs can render
 *  before (or without) the lazily loaded engine. */
export interface SheetMeta {
  id: "ocean" | "sea" | "astral" | "ruins" | "drift" | "dunes" | "rift" | "frost" | "field" | "matrix" | "beach" | "cliff" | "orb" | "cipher" | "room" | "sortie";
  name: string;
  aria: string;
  /** Words the scene answers to in the hero strip's find field, besides its name. */
  tags: string[];
  print?: PrintTone;
  /** Print resolution as a multiple of the usual one, for a scene made of fine lines. */
  res?: number;
  /** Overrides the default drag/zoom hint under the tabs. */
  hint?: string;
  /** Set false to switch a scene off without deleting it. Disabled scenes are neither listed nor built. */
  enabled?: boolean;
  /** Hidden eggs in the scene. Listed here so the found/total count needs no scene built;
   *  the engine warns in development if a scene's own list disagrees. */
  eggs?: number;
}

const ALL_SHEETS: SheetMeta[] = [
  {
    id: "cipher",
    name: "Cipher",
    tags: ["letters", "glyphs", "type", "code", "text", "words", "black", "decode", "abstract"],
    aria: "Interactive black field of random characters: the cursor lights and pushes the glyphs aside and rolls them like slot reels until they stop on words, and a click sends a pulse in the accent colour rippling out from where it landed.",
    hint: "HOVER TO DECODE \u00b7 CLICK TO PULSE",
  },
  {
    id: "ocean",
    enabled: false,
    eggs: 3,
    name: "Ocean",
    tags: ["water", "boat", "ship", "island", "palm", "wind", "waker", "sunset"],
    aria: "Animated low-poly scene: an endless ocean with palm islands and the King of Red Lions, the lion-headed sailboat from The Wind Waker, moored at a pier, under two setting suns, with a ring of sharp mossed spires on the horizon, wreckage in the swell and upside-down islands overhead.",
  },
  {
    id: "sea",
    eggs: 2,
    name: "Sea",
    tags: ["water", "city", "skyline", "towers", "suns", "ruins"],
    aria: "Animated low-poly scene: an endless still sea with a city skyline of towers standing in it on the horizon, framed by sharp shard towers and wreckage standing in the shallows, stone hanging over the water and upside-down islands above the skyline, under two suns.",
  },
  {
    id: "astral",
    eggs: 5,
    name: "Astral",
    tags: ["space", "stars", "moon", "night", "eye", "halo", "ring", "chrome", "planet"],
    aria: "Animated night scene: a tilted halo ring with orbiting chrome glyphs and a chrome core in gimbal rings, chrome and wireframe polyhedra, a star tetrahedron, a great watching eye and a chrome moon with a satellite, hanging over a mirror sea under an indigo sky sprinkled with stars and fading to lilac haze.",
  },
  {
    id: "ruins",
    eggs: 3,
    name: "Ruins",
    tags: ["forest", "temple", "shrine", "crystal", "mist", "fog", "trees", "moss", "stone"],
    aria: "Animated low-poly scene: misty forest ruins, a mossy stone circle around a shrine with a floating glowing crystal, rune lights and drifting wisps.",
  },
  {
    id: "drift",
    eggs: 4,
    name: "Drift",
    tags: ["train", "rails", "water", "dream", "islands", "mirror", "passengers", "lilac"],
    aria: "Animated low-poly dream scene, seen side-on: far out on a still, mirror-like sea, a long train with lit windows and shadowy passengers crosses the horizon on rails just under the surface, past sharp shard towers, slant-cut blades and broken stacks standing in the water, half-sunk debris, rings and doorways to nowhere, stones hanging in the air and upside-down islands floating under a low sun.",
  },
  {
    id: "dunes",
    eggs: 3,
    name: "Dunes",
    enabled: false,
    tags: ["desert", "sand", "heat", "ring", "wasteland"],
    aria: "Animated low-poly desert wasteland: bleached dunes running to a white horizon, sharp towers half buried at hard leans, a toppled giant shard, a ring the size of a building standing out of the sand, a monument of leaning blades with glowing seams, stone hanging in the heat, upside-down islands overhead and sand streaming in the wind.",
  },
  {
    id: "rift",
    eggs: 3,
    name: "Rift",
    tags: ["valley", "mountains", "forest", "river", "trees", "dusk", "ember", "canyon"],
    aria: "Animated low-poly forested mountain valley wasteland at dusk: conifers and dead snags filling the floor and climbing the walls to a treeline, spires crowning the ridges and rising out of the canopy, blades as tall as the walls jutting out of them and leaning over the trees, a colossal shard wedged from wall to wall with glowing seams, a river of broken glass down a clearing, mist in the trees, falling ash, hanging stone and upside-down islands against an ember sky, the sun low in the notch at the far end.",
  },
  {
    id: "frost",
    eggs: 3,
    name: "Frost",
    enabled: false,
    tags: ["ice", "snow", "winter", "aurora", "cold", "moon"],
    aria: "Animated low-poly frozen wasteland: a sea locked in cracked ice under polar twilight, ice spires pushed up in pressure ridges and splayed clusters, wreckage caught in the freeze, a crown of ice shards round a dark blade with glowing seams, falling snow, hanging stone, upside-down islands, a low moon and an aurora folding across the sky.",
  },
  {
    id: "field",
    print: { invert: true, auto: 0, lo: 0.45, hi: 0.6 },
    res: 1.6,
    eggs: 1,
    name: "Field",
    tags: ["map", "contour", "lines", "topography", "ripple", "abstract", "terrain"],
    aria: "Interactive abstract contour map seen from above, on one flat ground colour: at first only a faint hint of contour lines around a tall summit, a deep basin, smaller peaks and hollows, sharp ridges and mountain ranges with jagged crests ringing the map, each line gently brightening and fading on its own rhythm. The cursor raises a soft swell that bends the lines around it. A click or tap drops a ripple into the terrain that travels outward, bunching and bending the contour lines, and reveals the ground it crosses in full: heavy index lines over hairline contours and stepped height tints in the colours of the current palette, which slowly fade back to the hint. Dragging lays a wake of ripples that the lines flow around behind the pointer, revealing a trail. The camera can be orbited from straight overhead down to a low oblique view, panned and zoomed.",
    hint: "CLICK OR DRAG TO REVEAL \u00b7 SHIFT/RIGHT-DRAG TO ORBIT \u00b7 MIDDLE-DRAG TO PAN \u00b7 WHEEL TO ZOOM",
  },
  {
    id: "matrix",
    enabled: false,
    eggs: 3,
    name: "Matrix",
    tags: ["tesseract", "rain", "code", "glyphs", "black"],
    aria: "Animated black void: streams of random glyphs rain down in the dark around a slowly turning wireframe tesseract above a ticked ring and survey grid.",
  },
  {
    id: "beach",
    eggs: 3,
    name: "Beach",
    tags: ["sand", "sunset", "palms", "waves", "gulls", "shore", "summer", "sun", "water"],
    aria: "Animated low-poly scene: a quiet white-sand beach at sunset, small waves rolling in and washing up the shore and sliding back over the wet sand, the sun sinking into the sea on the far horizon with a road of glitter across the water, streaks of pink and gold cloud, leaning palms, driftwood and shells, and gulls overhead.",
  },
  {
    id: "cliff",
    eggs: 3,
    name: "Cliffs",
    tags: ["mountains", "tower", "bridge", "clouds", "mist", "valley", "colossus", "titan", "birds"],
    aria: "Animated low-poly mountain valley after Shadow of the Colossus and Hyper Light Drifter: layers of mist over a river, a pale stone tower on a mesa that climbs through the cloud ceiling with a magenta light at its crown, long arched bridges reaching it from the cliffs at different heights, one of them fallen in, a dead titan half-sunk in the valley floor, four seal pillars sending cyan beams into the clouds, birds circling the tower, a small red-cloaked drifter on the near bridge, and clear sky on the distant horizon.",
  },
  {
    id: "orb",
    print: { lo: 0.22, hi: 0.5 },
    eggs: 2,
    name: "Orb",
    tags: ["pyramid", "triangle", "sphere", "ball", "planet", "chrome", "desert", "sunset"],
    aria: "Animated low-poly scene in the style of an early raytraced render: a swirled chrome planet hangs over a lone pyramid standing on a glittering copper mirror sea, a long shadow on the water and both of them doubled in the reflection, small pyramids far out in the gold haze of the horizon, under a sky that runs from magenta overhead to orange and pale gold at the horizon.",
  },
  {
    id: "room",
    eggs: 3,
    name: "Room",
    tags: ["tapes", "music", "sofa", "lamp", "cassette", "television", "tv", "house", "window", "seventies", "lighthouse", "balcony"],
    aria: "Interactive low-poly scene: a 1970s living room with wood-panelled walls and a wall of sliding glass doors onto a sunny balcony with an iron railing and a striped awning. Beyond it the sea runs to the horizon, waves roll onto a beach dotted with umbrellas, a headland with a lighthouse closes the bay and a sailboat drifts by. A day passes in a couple of minutes, mostly in sunshine: the light falls across the parquet, the sun sets into the sea, then come the moon, the stars and the lighthouse beam. Inside are a low orange corduroy sofa on a shag rug facing the view, a teak coffee table, a mustard swivel chair, a mushroom lamp that switches on at dusk, a wood console television playing psychedelic animations with a lava lamp on top, a teak credenza with a silver cassette deck, two floor speakers, a sunburst mirror and a macram\u00e9 plant hanger. Cassette tapes lie about. Drag a tape onto the deck and it loads, the reels turn and the deck plays an original loop. Drag the loaded tape out to eject it, or tap a tape to play it.",
    hint: "DRAG A TAPE ONTO THE DECK \u00b7 DRAG TO LOOK",
  },
  {
    id: "sortie",
    print: { auto: 0, lo: 0.2, hi: 0.5 },
    eggs: 2,
    name: "Sortie",
    tags: ["ship", "fighter", "jet", "plane", "space", "spaceship", "stars", "flight"],
    aria: "Animated low-poly scene: a small sharp-edged fighter with a long needle nose, forward-swept wings and one long gun slung to its right side cruises through open space, seen from above on a diagonal, banking slowly with its engine lit while dust streams past below it.",
  },
];

export const SHEETS: SheetMeta[] = ALL_SHEETS.filter((s) => s.enabled !== false);

/** Eggs across every listed scene. */
export const EGG_TOTAL = SHEETS.reduce((n, s) => n + (s.eggs ?? 0), 0);

/** Still frame of a scene: shown on the home stage while the live scene loads,
 *  and on the 404. With the halftone filter on it is black dots on transparent,
 *  else full colour; every palette shares both. Made by scripts/capture-scene-posters.ts. */
export const stillUrl = (id: SheetMeta["id"], halftone: boolean) =>
  halftone ? `/prints/${id}.webp` : `/posters/scenes/${id}.webp`;

/** Position of a scene by its id (the /?scene=<id> value), or -1. */
export const sheetIndex = (id: string | undefined) => SHEETS.findIndex((s) => s.id === id);

/**
 * Index of a random scene for the home hero, never the same as `last` (the
 * previous visit's pick) when there is a choice.
 */
export function pickHomeScene(last: string | null, rand: () => number = Math.random): number {
  const pool = SHEETS.map((_, i) => i).filter((i) => SHEETS[i].id !== last);
  const from = pool.length ? pool : SHEETS.map((_, i) => i);
  return from[Math.floor(rand() * from.length)] ?? 0;
}

/**
 * Scenes answering to a query, best first: every word typed must begin a word of the
 * scene's name or tags, and a name counts for more than a tag. Empty for a blank query.
 */
export function findScenes(query: string): number[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (s: SheetMeta) => {
    let sum = 0;
    for (const w of words) {
      const name = s.name.toLowerCase();
      const best = name.startsWith(w) ? 4 : s.tags.includes(w) ? 2 : s.tags.some((t) => t.startsWith(w)) ? 1 : 0;
      if (!best) return 0;
      sum += best;
    }
    return sum;
  };
  return SHEETS.map((s, i) => ({ i, n: score(s) }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((r) => r.i);
}
