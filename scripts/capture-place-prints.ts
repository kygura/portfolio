/**
 * Prints the pages' places (src/hero/places) into public/prints/pages/, black
 * ink on transparent, or with --colour photographs them in full colour, low-res
 * and dithered like the live scenes, into public/posters/pages/: <place>-tall.webp for the home panels, <place>-wide.webp
 * for page heads and phones.
 *
 * Run against the dev server after changing a place:
 *   npx vite --port 5199 &
 *   node --experimental-strip-types scripts/capture-place-prints.ts http://127.0.0.1:5199 [--colour] [place …]
 *
 * Needs Playwright with Chromium installed; it is not a project dependency.
 */
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import sharp from "sharp";
import { PS1_PIXEL } from "../src/hero/engine/ps1-pass.ts";

const require = createRequire(import.meta.url);
// Loaded at run time and loosely typed: Playwright is installed where the script runs, not here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { chromium } = require("playwright") as { chromium: any };

const colour = process.argv.includes("--colour");
const [url = "http://127.0.0.1:5199", ...only] = process.argv.slice(2).filter((a) => a !== "--colour");
const out = path.resolve(colour ? "public/posters/pages" : "public/prints/pages");
/** Artifacts has no home panel, so the rotunda is only shot wide. */
const SHOTS: [place: string, frame: "tall" | "wide"][] = [
  ["yard", "tall"], ["yard", "wide"],
  ["stacks", "tall"], ["stacks", "wide"],
  ["rotunda", "wide"],
  ["ascent", "tall"], ["ascent", "wide"],
];
const SIZE = { tall: [560, 640], wide: [760, 400] } as const;
const SCALE = 2;

async function main() {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [place, frame] of SHOTS) {
    if (only.length && !only.includes(place)) continue;
    const [width, height] = colour ? SIZE[frame].map((n) => Math.round(n / PS1_PIXEL)) : SIZE[frame];
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: colour ? 1 : SCALE });
    await page.goto(`${url.replace(/\/$/, "")}/scripts/places.html?place=${place}&frame=${frame}${colour ? "&colour" : ""}`);
    await page.waitForSelector("body[data-done]", { timeout: 60_000 });
    const shot = await page.screenshot({ type: "png" });
    const file = path.join(out, `${place}-${frame}.webp`);
    if (colour) {
      await sharp(shot).webp({ lossless: true, effort: 6 }).toFile(file);
      console.log(path.relative(process.cwd(), file));
      await page.close();
      continue;
    }
    // The paper is full red and the ink nearly none, so the red channel, inverted, is the
    // alpha; the ink's last trace of red (11 of 255) is scaled out so black prints solid.
    const ink = await sharp(shot).extractChannel("red").negate().linear(255 / 244, 0).png().toBuffer();
    await sharp({ create: { width: width * SCALE, height: height * SCALE, channels: 3, background: "#000" } })
      .joinChannel(ink)
      .webp({ quality: 60, alphaQuality: 60, effort: 6 })
      .toFile(file);
    console.log(path.relative(process.cwd(), file));
    await page.close();
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
