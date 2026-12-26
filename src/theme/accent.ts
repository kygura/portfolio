/**
 * One black ground, one paper-coloured ink, and one strong colour at a time.
 * CSS tokens live in index.css under `:root[data-accent=…]` (an inline script
 * in index.html applies the saved one before first paint); the hero reads
 * `hex`/`deep`/`fog`/`zen` for its shader uniforms, so one switch recolours
 * both the page and the scene. Keys 1–5 pick a colour, `t` steps through them.
 *
 * A theme is also a way of printing pictures: a duotone one shows every scene
 * and picture as black over its colour, the others in full colour, lit by it.
 */
import { useSyncExternalStore } from "react";
import { playAccentSfx } from "./sfx";

export interface Accent {
  id: "vermilion" | "sodium" | "lichen" | "azure" | "mono";
  name: string;
  /** Accent colour. */
  hex: string;
  deep: string;
  /** Hero horizon fog and zenith. */
  fog: string;
  zen: string;
  /** Pictures print as black over `hex`; otherwise in full colour. */
  duotone: boolean;
}

/** In key order, 1 to 5. */
export const ACCENTS: Accent[] = [
  { id: "vermilion", name: "Vermilion", hex: "#ff4b2e", deep: "#a8261a", fog: "#3a2a26", zen: "#0a0707", duotone: true },
  { id: "sodium", name: "Sodium", hex: "#ffc21a", deep: "#a87400", fog: "#3e3a32", zen: "#070606", duotone: true },
  { id: "lichen", name: "Lichen", hex: "#b9d64a", deep: "#5d7a3a", fog: "#3b4c4b", zen: "#0f171b", duotone: false },
  { id: "azure", name: "Azure", hex: "#5b9dff", deep: "#2a55b8", fog: "#1d3353", zen: "#070c13", duotone: false },
  { id: "mono", name: "Graphite", hex: "#d9d5cb", deep: "#6b6b6b", fog: "#3f3f3f", zen: "#0e0e0e", duotone: true },
];

/** There used to be twenty palettes. A saved one opens on the nearest of the five. Kept in step with index.html. */
const FOLDED: Record<string, Accent["id"]> = {
  madder: "vermilion", manuscript: "vermilion", sunset: "vermilion", glacier: "vermilion", mauve: "vermilion",
  torch: "sodium", saffron: "sodium",
  willow: "lichen", moss: "lichen", sage: "lichen", jade: "lichen", phosphor: "lichen",
  astral: "azure", iris: "azure", orchid: "azure", ultramarine: "azure",
};

/** Stores the accent id. The pre-spectrum key stored an index into the old order, mapped below. */
export const ACCENT_KEY = "nca-accent-v2";
const LEGACY_ACCENT_KEY = "nca-accent";
const LEGACY_ACCENT_ORDER = ["lichen", "torch", "astral", "madder", "mono", "manuscript"];
const DEFAULT_ACCENT = 0;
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
  const i = ACCENTS.findIndex((a) => a.id === (FOLDED[id ?? ""] ?? id));
  return i >= 0 ? i : DEFAULT_ACCENT;
}

let current = typeof window === "undefined" ? DEFAULT_ACCENT : storedAccent();
const listeners = new Set<() => void>();

/** Puts the current theme on <html>. index.html does the same before first paint. */
function paint() {
  const root = document.documentElement;
  root.setAttribute("data-accent", ACCENTS[current].id);
  root.toggleAttribute("data-duotone", ACCENTS[current].duotone);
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

export function setAccent(i: number, from?: Point) {
  const n = ((i % ACCENTS.length) + ACCENTS.length) % ACCENTS.length;
  if (n === current) return;
  current = n;
  const a = ACCENTS[n];
  writeStored(ACCENT_KEY, a.id);
  reveal(() => {
    paint();
    listeners.forEach((l) => l());
  }, from);
  playAccentSfx(a.id);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Index of the active accent; re-renders the caller when it changes. */
export function useAccent(): number {
  return useSyncExternalStore(subscribe, () => current, () => DEFAULT_ACCENT);
}

/** Whether the active theme prints its pictures in two colours. */
export function useDuotone(): boolean {
  return ACCENTS[useAccent()].duotone;
}
