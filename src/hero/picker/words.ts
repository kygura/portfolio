import type { SheetMeta } from "@/hero/sheets";

/** What each scene answers to besides its name: what is in it, and how it feels. Searched by the command palette. */
export const SCENE_WORDS: Partial<Record<SheetMeta["id"], string[]>> = {
  cipher: ["words", "code", "black", "letters", "glyphs", "decode", "pulse", "text", "dark"],
  sea: ["skyline", "city", "two suns", "ocean", "water", "towers", "still", "calm", "islands"],
  astral: ["stars", "halo", "chrome moon", "night", "space", "eye", "ring", "purple", "sky"],
  ruins: ["forest", "crystal", "shrine", "stones", "mist", "moss", "runes", "wisps", "green"],
  drift: ["train", "mirror sea", "low sun", "dream", "rails", "water", "passengers", "islands"],
  rift: ["valley", "dusk", "broken glass", "forest", "mountains", "trees", "ash", "ember", "red"],
  field: ["contours", "map", "ripples", "lines", "terrain", "abstract", "topography", "summit"],
  beach: ["sunset", "palms", "gulls", "sand", "waves", "ocean", "water", "sea", "shells", "pink", "calm"],
  cliff: ["tower", "bridges", "titan", "mountains", "river", "colossus", "clouds", "mist", "drifter"],
  orb: ["chrome", "pyramid", "planet", "copper sea", "raytraced", "space", "gold", "magenta"],
  room: ["tapes", "sofa", "lighthouse", "music", "seventies", "70s", "lamp", "television", "tv", "balcony", "cassette", "home"],
  sortie: ["fighter", "space", "engine", "ship", "plane", "flight", "stars", "jet", "spaceship"],
};
