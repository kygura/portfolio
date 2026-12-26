/**
 * Captures the still the home stage shows while each scene loads: opens
 * every scene (/?scene=<id>) in headless Chromium, waits for the
 * live frame, screenshots the canvas alone and writes a WebP to
 * public/posters/scenes/<theme>/<id>.webp, for one full-colour theme at a
 * time. With --print it shoots the duotone version instead, as black halftone
 * on transparent, into public/prints/; every duotone theme shares those.
 *
 * Run against a served build after changing a scene's look:
 *   npm run build && npx vite preview --port 4173 &
 *   node --experimental-strip-types scripts/capture-scene-posters.ts http://127.0.0.1:4173 <lichen|azure|--print> [id …]
 *
 * Needs Playwright with Chromium installed; it is not a project dependency.
 */
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import sharp from "sharp";
import { SHEETS } from "../src/hero/sheets.ts";

const require = createRequire(import.meta.url);
// Loaded at run time and loosely typed: Playwright is installed where the script runs, not here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { chromium } = require("playwright") as { chromium: any };

const print = process.argv[3] === "--print";
const [url = "http://127.0.0.1:4173", theme = "lichen", ...only] = process.argv.slice(2);
const base = url.replace(/\/$/, "");
const out = path.resolve(print ? "public/prints" : `public/posters/scenes/${theme}`);
const [W, H] = print ? [1100, 800] : [960, 600];

// Every element but the two canvases is hidden; visibility can be turned back on in a child.
const CANVAS_ONLY = `
  body * { visibility: hidden !important; transition: none !important; }
  .hero__pic { clip-path: none !important; }
  .hero__frame { overflow: visible !important; }
  .hero__stage { inset: 0 auto auto 0 !important; width: ${W}px !important; height: ${H}px !important; }
  .hero__canvas, .hero__cipher.is-on { visibility: visible !important; }
`;

/** How much ink each pixel holds. Vermilion's paper is full red and the ink has none, so the red channel, inverted, is the alpha. */
const inkOf = (shot: Buffer) => sharp(shot).resize(W, H, { fit: "cover" }).extractChannel("red").negate().png().toBuffer();

async function main() {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: W, height: H + 200 }, deviceScaleFactor: 1 });
  await page.addInitScript((id: string) => localStorage.setItem("nca-accent-v2", id), print ? "vermilion" : theme);
  for (const { id } of SHEETS) {
    if (only.length && !only.includes(id)) continue;
    await page.goto(`${base}/?scene=${id}`);
    await page.addStyleTag({ content: CANVAS_ONLY });
    if (id === "cipher") await page.waitForTimeout(3000);
    else {
      await page.waitForSelector(".hero__still.is-gone", { state: "attached", timeout: 60_000 });
      await page.waitForTimeout(1500);
    }
    // Field rests as a faint hint of contours; a few taps reveal the map the window should show.
    if (id === "field") {
      const b = (await page.locator(".hero__stage").boundingBox())!;
      for (const [fx, fy] of [[0.5, 0.55], [0.3, 0.4], [0.72, 0.68]]) await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
      await page.waitForTimeout(1600);
    }
    // The stage itself is hidden, so clip a page shot to its box instead of shooting the element.
    const box = await page.locator(".hero__stage").boundingBox();
    if (!box) throw new Error(`no stage for ${id}`);
    const shot = await page.screenshot({ type: "png", clip: box });
    const file = path.join(out, `${id}.webp`);
    await (print
      ? sharp({ create: { width: W, height: H, channels: 3, background: "#000" } })
          .joinChannel(await inkOf(shot))
          .webp({ quality: 60, alphaQuality: 70, effort: 6 })
      : sharp(shot).resize(W, H, { fit: "cover", kernel: "nearest" }).webp({ quality: 78, effort: 6 })
    ).toFile(file);
    console.log(`${id} -> ${path.relative(process.cwd(), file)}`);
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
