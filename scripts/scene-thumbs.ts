/**
 * Small copies of the scene stills for the scene picker's filmstrip: colour
 * from public/posters/scenes, halftone from public/prints.
 *
 * Usage: node --experimental-strip-types scripts/scene-thumbs.ts
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { SHEETS } from "../src/hero/sheets.ts";

/** Stills too dark or too sparse to read at this size: a closer crop (of the 960x600 still), lifted to full range. */
const CLOSER: Partial<Record<string, { left: number; top: number; width: number; height: number }>> = {
  cipher: { left: 376, top: 368, width: 192, height: 120 },
  field: { left: 160, top: 100, width: 640, height: 400 },
  sortie: { left: 200, top: 100, width: 640, height: 400 },
};

const root = join(import.meta.dirname, "..");

for (const dir of ["public/posters/scenes", "public/prints"]) {
  const out = join(root, dir, "thumbs");
  await mkdir(out, { recursive: true });
  await Promise.all(
    SHEETS.map(({ id }) => {
      let still = sharp(join(root, dir, `${id}.webp`));
      const crop = CLOSER[id];
      // The halftone prints are already black on bare colour, so only the colour stills are lifted.
      if (crop && dir !== "public/prints") still = sharp(join(root, dir, `${id}.webp`)).extract(crop).normalise().linear(id === "cipher" ? 2.2 : 1.2, 0);
      return still.resize(224, 140, { fit: "cover" }).webp({ quality: 70 }).toFile(join(out, `${id}.webp`));
    }),
  );
}
