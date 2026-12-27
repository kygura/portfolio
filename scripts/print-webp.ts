import sharp from "sharp";

const TONES = 4;
/** Every level of ink, rounded to the nearest of four. */
const LEVELS = Uint8Array.from({ length: 256 }, (_, v) => Math.round((Math.round((v / 255) * (TONES - 1)) * 255) / (TONES - 1)));

/**
 * Saves a halftone print: black, with `ink` (a one-channel picture, 255 where it
 * is solid) as the transparency. Dots are flat, so four tones, which keep their
 * edges soft, look the same as 256 and compress losslessly to well under half.
 */
export async function savePrint(ink: Buffer, file: string) {
  const { data, info } = await sharp(ink).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < data.length; i++) rgba[i * 4 + 3] = LEVELS[data[i]];
  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ lossless: true, effort: 6 }).toFile(file);
}
