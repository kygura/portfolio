/**
 * The palettes, the halftone filter, and the switches that apply them. CSS
 * tokens live in index.css under `:root[data-accent=…]` (an inline script in
 * index.html applies the saved palette and filter before first paint); the hero
 * reads `hex`/`deep`/`fog`/`zen` for its shader uniforms, so one switch
 * recolours both the page and the scene.
 *
 * Twenty palettes in four families of five. A family shares the character of
 * its ground (warm, green, cold, plain black); inside a family the palettes run
 * in order of accent hue. Keys 1–4 pick a family and pressing the same key
 * again steps through it; `t` walks every palette in order.
 *
 * The filter is separate from the palette: on, scenes and pictures print as
 * black dots over the accent; off, they show in full colour. Key `f`.
 */
import { useSyncExternalStore } from "react";
import { playAccentSfx } from "./sfx";

export type FamilyId = "hearth" | "grove" | "tide" | "signal";

export interface Accent {
  id:
    | "madder" | "manuscript" | "sunset" | "torch" | "saffron"
    | "lichen" | "willow" | "moss" | "sage" | "jade"
    | "astral" | "azure" | "iris" | "orchid" | "mauve"
    | "mono" | "vermilion" | "sodium" | "phosphor" | "ultramarine";
  name: string;
  family: FamilyId;
  /** Accent colour. */
  hex: string;
  deep: string;
  /** Hero horizon fog and zenith. */
  fog: string;
  zen: string;
  /** Page ground, for the browser's own bars (the page reads the CSS tokens). */
  bg: string;
}

export interface Family {
  id: FamilyId;
  name: string;
  /** One line on what the family has in common. */
  mood: string;
  /** Where its accents sit on the colour wheel, first to last. */
  range: string;
}

export const FAMILIES: Family[] = [
  { id: "hearth", name: "Hearth", mood: "Warm, lamp-lit", range: "Rose to gold" },
  { id: "grove", name: "Grove", mood: "Living green", range: "Olive to jade" },
  { id: "tide", name: "Tide", mood: "Cold, after dark", range: "Cyan to mauve" },
  { id: "signal", name: "Signal", mood: "Stark, one colour", range: "Grey, then red to blue" },
];

/** Grouped by family, in FAMILIES order; inside a family, by accent hue. Every one swaps the whole sheet (see index.css). */
export const ACCENTS: Accent[] = [
  // Hearth: warm grounds, accents from rose (356°) to gold (45°).
  { id: "madder", name: "Rose", family: "hearth", hex: "#e5787f", deep: "#7e2638", fog: "#4d343c", zen: "#150b10", bg: "#1a0f14" },
  { id: "manuscript", name: "Manuscript", family: "hearth", hex: "#e08a62", deep: "#9a4524", fog: "#4a4038", zen: "#14110e", bg: "#1b1a17" },
  { id: "sunset", name: "Sunset", family: "hearth", hex: "#f4945c", deep: "#b02a6a", fog: "#4a2a3c", zen: "#14060f", bg: "#1a0c18" },
  { id: "torch", name: "Amber", family: "hearth", hex: "#eaa24c", deep: "#a24e1c", fog: "#4d4046", zen: "#130f16", bg: "#17121a" },
  { id: "saffron", name: "Saffron", family: "hearth", hex: "#f0c14b", deep: "#9c6a14", fog: "#493527", zen: "#110c09", bg: "#1b130e" },
  // Grove: green grounds, accents from olive (69°) to jade (160°).
  { id: "lichen", name: "Lichen", family: "grove", hex: "#b9d64a", deep: "#5d7a3a", fog: "#3b4c4b", zen: "#0f171b", bg: "#111617" },
  { id: "willow", name: "Willow", family: "grove", hex: "#a6d65e", deep: "#5a8a22", fog: "#3b432d", zen: "#0d0f0a", bg: "#151810" },
  { id: "moss", name: "Moss", family: "grove", hex: "#7fcf8a", deep: "#2f7a45", fog: "#2e4637", zen: "#07110b", bg: "#0e1611" },
  { id: "sage", name: "Sage", family: "grove", hex: "#9cc5ad", deep: "#4c7a62", fog: "#323e38", zen: "#0c0e0d", bg: "#131614" },
  { id: "jade", name: "Jade", family: "grove", hex: "#5ad6ad", deep: "#1d7a63", fog: "#2b4844", zen: "#061110", bg: "#0b1615" },
  // Tide: cold grounds, accents from cyan (186°) to mauve (320°).
  { id: "astral", name: "Sky", family: "tide", hex: "#86d3dc", deep: "#2f6f9a", fog: "#2f4562", zen: "#08101e", bg: "#0b1424" },
  { id: "azure", name: "Azure", family: "tide", hex: "#5b9dff", deep: "#2a55b8", fog: "#1d3353", zen: "#070c13", bg: "#0b121e" },
  { id: "iris", name: "Iris", family: "tide", hex: "#a99cf5", deep: "#5543b0", fog: "#38335c", zen: "#0b0a1c", bg: "#111024" },
  { id: "orchid", name: "Orchid", family: "tide", hex: "#cd92f2", deep: "#7a3aa8", fog: "#40254b", zen: "#0e0811", bg: "#170d1b" },
  { id: "mauve", name: "Mauve", family: "tide", hex: "#ee8fcf", deep: "#9a2f7a", fog: "#492744", zen: "#110910", bg: "#1b0e19" },
  // Signal: neutral black grounds, one pure colour; grey first, then red (9°) to blue (230°).
  { id: "mono", name: "Graphite", family: "signal", hex: "#d9d5cb", deep: "#6b6b6b", fog: "#3f3f3f", zen: "#0e0e0e", bg: "#0b0b0b" },
  { id: "vermilion", name: "Vermilion", family: "signal", hex: "#ff4b2e", deep: "#a8261a", fog: "#3a2a26", zen: "#0a0707", bg: "#0b0b0b" },
  { id: "sodium", name: "Sodium", family: "signal", hex: "#ffc21a", deep: "#a87400", fog: "#3e3a32", zen: "#070606", bg: "#0b0b0b" },
  { id: "phosphor", name: "Phosphor", family: "signal", hex: "#5cf08a", deep: "#1f8a43", fog: "#1f3a26", zen: "#040805", bg: "#080c09" },
  { id: "ultramarine", name: "Ultramarine", family: "signal", hex: "#6680ff", deep: "#2a3ec2", fog: "#32353e", zen: "#060607", bg: "#0d0d0f" },
];

/** Palettes of one family, with their index in ACCENTS. */
export const familyAccents = (f: FamilyId) =>
  ACCENTS.map((a, i) => ({ a, i })).filter((x) => x.a.family === f);

/** Key 1–4: the family's first palette, or the next one if a palette of that family is already on. */
export function familyStep(familyIndex: number, current: number): number {
  const fam = FAMILIES[familyIndex];
  if (!fam) return current;
  const members = familyAccents(fam.id).map((x) => x.i);
  const at = members.indexOf(current);
  return at < 0 ? members[0] : members[(at + 1) % members.length];
}

/** Stores the accent id. The pre-spectrum key stored an index into the old order, mapped below. */
export const ACCENT_KEY = "nca-accent-v2";
const LEGACY_ACCENT_KEY = "nca-accent";
const LEGACY_ACCENT_ORDER = ["lichen", "torch", "astral", "madder", "mono", "manuscript"];
const DEFAULT_ACCENT = ACCENTS.findIndex((a) => a.id === "vermilion");
/** "on" or "off". Unset, the filter follows DEFAULT_HALFTONE; index.html repeats that default. */
const HALFTONE_KEY = "nca-halftone";
const DEFAULT_HALFTONE = false;
export const SHEET_KEY = "nca-sheet-v2";
/** Pre-reorder key: its index counted Cipher last, so it maps to the new order by shifting. */
const LEGACY_SHEET_KEY = "nca-sheet";
export const EGGS_KEY = "nca-eggs";

export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the preference just won't persist */
  }
}

export function storedIndex(key: string, length: number): number {
  const n = Number.parseInt(readStored(key) ?? "", 10);
  return Number.isInteger(n) && n >= 0 && n < length ? n : 0;
}

/** Last active scene. A visitor still on the old key keeps their scene across the reorder. */
export function storedSheet(length: number): number {
  if (readStored(SHEET_KEY) === null) {
    const old = Number.parseInt(readStored(LEGACY_SHEET_KEY) ?? "", 10);
    if (Number.isInteger(old) && old >= 0 && old < length) return (old + 1) % length;
  }
  return storedIndex(SHEET_KEY, length);
}

function storedAccent(): number {
  const id =
    readStored(ACCENT_KEY) ??
    LEGACY_ACCENT_ORDER[Number.parseInt(readStored(LEGACY_ACCENT_KEY) ?? "", 10)];
  // Glacier was replaced by Sunset.
  const i = ACCENTS.findIndex((a) => a.id === (id === "glacier" ? "sunset" : id));
  return i >= 0 ? i : DEFAULT_ACCENT;
}

let current = typeof window === "undefined" ? DEFAULT_ACCENT : storedAccent();
let halftone = typeof window === "undefined" ? DEFAULT_HALFTONE : (readStored(HALFTONE_KEY) ?? (DEFAULT_HALFTONE ? "on" : "off")) === "on";
const listeners = new Set<() => void>();

/** Puts the current theme and filter on <html>. index.html does the same before first paint. */
function paint() {
  const root = document.documentElement;
  root.setAttribute("data-accent", ACCENTS[current].id);
  root.toggleAttribute("data-duotone", halftone);
  // Mobile browser chrome follows the ground.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", ACCENTS[current].bg);
}
if (typeof document !== "undefined") paint();

type Point = { x: number; y: number };

/**
 * Runs a page-wide colour change. The new look opens as a circle over the old
 * one (vtReveal in index.css), from the control that was clicked or the middle
 * of the screen. One composited snapshot, so it costs no more than the swap
 * itself. Without view transitions, or under reduced motion, it swaps at once.
 */
function reveal(apply: () => void, from?: Point) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (doc.startViewTransition && !still) {
    const root = document.documentElement.style;
    root.setProperty("--vt-x", from ? `${Math.round(from.x)}px` : "50%");
    root.setProperty("--vt-y", from ? `${Math.round(from.y)}px` : "50%");
    doc.startViewTransition(apply);
  } else apply();
}

/** Middle of a control, for `from`. */
export const centreOf = (el: Element): Point => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

const update = () => {
  paint();
  listeners.forEach((l) => l());
};

export function setAccent(i: number, from?: Point) {
  const n = ((i % ACCENTS.length) + ACCENTS.length) % ACCENTS.length;
  if (n === current) return;
  current = n;
  const a = ACCENTS[n];
  writeStored(ACCENT_KEY, a.id);
  reveal(update, from);
  playAccentSfx(a.id);
}

export function setHalftone(on: boolean, from?: Point) {
  if (on === halftone) return;
  halftone = on;
  writeStored(HALFTONE_KEY, on ? "on" : "off");
  reveal(update, from);
}
export const toggleHalftone = (from?: Point) => setHalftone(!halftone, from);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Index of the active accent; re-renders the caller when it changes. */
export function useAccent(): number {
  return useSyncExternalStore(subscribe, () => current, () => DEFAULT_ACCENT);
}

/** Whether scenes and pictures print as dots; re-renders the caller when it changes. */
export function useHalftone(): boolean {
  return useSyncExternalStore(subscribe, () => halftone, () => DEFAULT_HALFTONE);
}
