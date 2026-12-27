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

const root = join(import.meta.dirname, "..");

for (const dir of ["public/posters/scenes", "public/prints"]) {
  const out = join(root, dir, "thumbs");
  await mkdir(out, { recursive: true });
  await Promise.all(
    SHEETS.map(({ id }) =>
      sharp(join(root, dir, `${id}.webp`)).resize(224, 140, { fit: "cover" }).webp({ quality: 70 }).toFile(join(out, `${id}.webp`)),
    ),
  );
}
