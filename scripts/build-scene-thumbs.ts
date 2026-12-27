/**
 * Cuts the hero strip's scene thumbnails out of the full stills:
 * public/posters/scenes/<id>.webp -> public/posters/thumbs/<id>.webp.
 * Run after capture-scene-posters.ts:
 *   node --experimental-strip-types scripts/build-scene-thumbs.ts
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { SHEETS } from "../src/hero/sheets.ts";

const from = path.resolve("public/posters/scenes"), to = path.resolve("public/posters/thumbs");
await mkdir(to, { recursive: true });
for (const { id } of SHEETS) {
  // Twice the largest size a slat opens to (128x40).
  await sharp(path.join(from, `${id}.webp`)).resize(256, 80, { fit: "cover" }).webp({ quality: 70, effort: 6 }).toFile(path.join(to, `${id}.webp`));
}
