import { score } from "@/theme/match";
import { SHEETS, type SheetMeta } from "@/hero/sheets";

/** What each scene answers to besides its name: what is in it, and how it feels. Best three first. */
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

/** Where the query first lands in a scene's words: "sun" is more Beach's sunset than Sea's two suns. */
const place = (i: number, q: string) => {
  const at = (SCENE_WORDS[SHEETS[i].id] ?? []).findIndex((w) => score(q, w) > 0);
  return at < 0 ? 99 : at;
};

/** Scenes that answer to `query`, best first; every scene in order when it is empty. */
export function findScenes(query: string): number[] {
  return SHEETS.map((s, i) => ({ i, n: score(query, s.name, SCENE_WORDS[s.id]) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || (query.trim() ? place(a.i, query) - place(b.i, query) : 0) || a.i - b.i)
    .map((x) => x.i);
}
