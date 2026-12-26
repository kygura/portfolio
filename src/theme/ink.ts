/**
 * One black, one paper, one flat colour at a time. The five inks and the
 * day/night switch: `<html data-ink>` says which ink the screen shows, and
 * `<html data-theme="night">` moves that ink from the field into the type.
 * The tokens live in index.css; an inline script in index.html applies the
 * saved theme before first paint.
 */
import { useLayoutEffect, useSyncExternalStore } from "react";
import { playThemeSfx } from "./sfx";

export type Ink = "red" | "marigold" | "sky" | "rose" | "sea" | "paper";
/** The tokens in index.css, for drawing outside CSS. */
export const INK_HEX: Record<Ink, string> = {
  red: "#e8392b", marigold: "#f6b80c", sky: "#54a6ea", rose: "#f286ad", sea: "#1fa699", paper: "#fafaf7",
};

export type Theme = "day" | "night";

/** Ink of each writings cluster, by its place in the index (I to V, then round again). */
const CLUSTER_INKS: Ink[] = ["red", "marigold", "sky", "rose", "sea"];
export const clusterInk = (index: number): Ink => CLUSTER_INKS[Math.max(0, index) % CLUSTER_INKS.length];

/** Shows `ink` for as long as the calling page is up. */
export function usePageInk(ink: Ink) {
  useLayoutEffect(() => {
    document.documentElement.dataset.ink = ink;
  }, [ink]);
}

export const EGGS_KEY = "nca-eggs";
const THEME_KEY = "nca-theme";
const GROUND: Record<Theme, string> = { day: "#fafaf7", night: "#0a0a0a" };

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

let current: Theme = typeof window !== "undefined" && readStored(THEME_KEY) === "night" ? "night" : "day";
const listeners = new Set<() => void>();

export function setTheme(next: Theme) {
  if (next === current) return;
  current = next;
  writeStored(THEME_KEY, next);
  if (next === "night") document.documentElement.dataset.theme = "night";
  else delete document.documentElement.dataset.theme;
  // Mobile browser chrome follows the ground.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", GROUND[next]);
  listeners.forEach((l) => l());
  playThemeSfx(next);
}

export const toggleTheme = () => setTheme(current === "night" ? "day" : "night");

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The theme in use; re-renders the caller when it changes. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => current, () => "day");
}
