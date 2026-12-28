/**
 * Small copies of the scene stills for the scene picker's filmstrip: colour
 * from public/posters/scenes (and its folder per theme), halftone from
 * public/prints. Cipher aside, they keep the still's own colours and framing,
 * so each one looks like the scene it opens.
 *
 * Usage: node --experimental-strip-types scripts/scene-thumbs.ts
 */
import { mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { SHEETS } from "../src/hero/sheets.ts";

/** Cipher's glyphs vanish at this size, so it gets a closer crop (of the 960x600 still), brightened. */
const CIPHER = { left: 376, top: 368, width: 192, height: 120 };

const pub = join(import.meta.dirname, "..", "public");
const colour = join(pub, "posters/scenes");
const themes = (await readdir(colour, { withFileTypes: true })).filter((d) => d.isDirectory() && d.name !== "thumbs").map((d) => d.name);

async function thumbs(dir: string, ids: string[]) {
  await mkdir(join(dir, "thumbs"), { recursive: true });
  await Promise.all(
    ids.map((id) => {
      const still = sharp(join(dir, `${id}.webp`));
      if (id === "cipher" && dir === colour) still.extract(CIPHER).normalise().linear(2.2, 0);
      return still.resize(224, 140, { fit: "cover" }).webp({ quality: 70 }).toFile(join(dir, "thumbs", `${id}.webp`));
    }),
  );
}

const ids = (themed: boolean) => SHEETS.filter((s) => Boolean(s.themed) === themed).map((s) => s.id);
await thumbs(join(pub, "prints"), SHEETS.map((s) => s.id));
await thumbs(colour, ids(false));
for (const theme of themes) await thumbs(join(colour, theme), ids(true));
