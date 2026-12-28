/**
 * Captures the still the home stage shows while each scene loads: opens
 * every scene (/?scene=<id>) in headless Chromium, waits for the
 * live frame, screenshots the canvas alone and writes a WebP to
 * public/posters/scenes/<id>.webp, in full colour. With --print it shoots the
 * scene through the halftone filter instead, as black dots on transparent, into
 * public/prints/, one set for every theme.
 *
 * A scene whose colours follow the theme (`themed` in sheets.ts) gets a colour still per
 * theme, in public/posters/scenes/<theme>/. Those are saved at the scene's own low
 * resolution, which the page scales up as it does the live canvas, and are all shot on the
 * same frozen frame: the one the live scene starts from.
 *
 * Run against a served build after changing a scene's look:
 *   npm run build && npx vite preview --port 4173 &
 *   node --experimental-strip-types scripts/capture-scene-posters.ts http://127.0.0.1:4173 [--print] [id …]
 *   node --experimental-strip-types scripts/scene-thumbs.ts
 *
 * Needs Playwright with Chromium installed; it is not a project dependency.
 */
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import sharp from "sharp";
import { savePrint } from "./print-webp.ts";
import { PS1_PIXEL } from "../src/hero/engine/ps1-pass.ts";
import { SHEETS, stillUrl } from "../src/hero/sheets.ts";

const require = createRequire(import.meta.url);
// Loaded at run time and loosely typed: Playwright is installed where the script runs, not here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { chromium } = require("playwright") as { chromium: any };

const print = process.argv.includes("--print");
const [url = "http://127.0.0.1:4173", ...only] = process.argv.slice(2).filter((a) => a !== "--print");
const base = url.replace(/\/$/, "");
const out = path.resolve(print ? "public/prints" : "public/posters/scenes");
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

/** Theme ids, read from the source: accent.ts pulls in the app, which Node can't load. */
const themes = async () => [...(await readFile("src/theme/accent.ts", "utf8")).matchAll(/\{ id: "(\w+)", name: "[^"]+", family:/g)].map((m) => m[1]);

// Field rests as a faint hint of contours; a few taps reveal the map the window should show.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function reveal(page: any) {
  const b = (await page.locator(".hero__stage").boundingBox())!;
  for (const [fx, fy] of [[0.5, 0.55], [0.3, 0.4], [0.72, 0.68]]) await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
  await page.waitForTimeout(1600);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function captureThemed(browser: any, ids: string[]) {
  const jobs = (await themes()).flatMap((theme) => ids.map((id) => ({ theme, id })));
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { theme, id } = job;
      const page = await browser.newPage({ viewport: { width: W, height: H + 200 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
      await page.addInitScript((t: string) => {
        localStorage.setItem("nca-halftone", "off");
        localStorage.setItem("nca-accent-v2", t);
      }, theme);
      await page.goto(`${base}/?scene=${id}`);
      await page.addStyleTag({ content: CANVAS_ONLY });
      await page.waitForSelector(".hero__still.is-gone", { state: "attached", timeout: 60_000 });
      await page.waitForTimeout(300);
      if (id === "field") await reveal(page);
      const shot = await page.screenshot({ type: "png", clip: await page.locator(".hero__stage").boundingBox() });
      const file = path.join("public", stillUrl(id as (typeof SHEETS)[number]["id"], false, theme));
      await mkdir(path.dirname(file), { recursive: true });
      // One pixel of the file to each pixel of the scene; Field draws at half size.
      const width = Math.round(W / (id === "field" ? 2 : PS1_PIXEL));
      await sharp(shot).resize(width, Math.round((width * H) / W), { fit: "fill", kernel: "nearest" }).webp({ quality: 82, effort: 6 }).toFile(file);
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  console.log(`${ids.join(", ")} -> every theme`);
}

async function main() {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const themed = SHEETS.filter((s) => !print && s.themed && (!only.length || only.includes(s.id))).map((s) => s.id);
  if (themed.length) await captureThemed(browser, themed);
  const page = await browser.newPage({ viewport: { width: W, height: H + 200 }, deviceScaleFactor: 1 });
  await page.addInitScript((filter: string) => localStorage.setItem("nca-halftone", filter), print ? "on" : "off");
  for (const { id } of SHEETS) {
    if ((only.length && !only.includes(id)) || (themed as string[]).includes(id)) continue;
    await page.goto(`${base}/?scene=${id}`);
    await page.addStyleTag({ content: CANVAS_ONLY });
    if (id === "cipher") await page.waitForTimeout(3000);
    else {
      await page.waitForSelector(".hero__still.is-gone", { state: "attached", timeout: 60_000 });
      await page.waitForTimeout(1500);
    }
    if (id === "field") await reveal(page);
    // The stage itself is hidden, so clip a page shot to its box instead of shooting the element.
    const box = await page.locator(".hero__stage").boundingBox();
    if (!box) throw new Error(`no stage for ${id}`);
    const shot = await page.screenshot({ type: "png", clip: box });
    const file = path.join(out, `${id}.webp`);
    if (print) await savePrint(await inkOf(shot), file);
    else await sharp(shot).resize(W, H, { fit: "cover", kernel: "nearest" }).webp({ quality: 78, effort: 6 }).toFile(file);
    console.log(`${id} -> ${path.relative(process.cwd(), file)}`);
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
