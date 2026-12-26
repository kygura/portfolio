/** Shared key tables and helpers for the keyboard layer (see Keys.tsx). */

export const CHORDS: Record<string, { to: string; label: string }> = {
  h: { to: "/", label: "Home" },
  w: { to: "/writings", label: "Writings" },
  s: { to: "/projects", label: "Software" },
  a: { to: "/artifacts", label: "Artifacts" },
  c: { to: "/cv", label: "CV" },
};

/** Pages in nav order, for `n` / `p`. */
export const PAGES = Object.values(CHORDS).map((c) => c.to);

/** Nav path → chord letter, for printing hints next to nav links. */
export const CHORD_FOR: Record<string, string> = Object.fromEntries(
  Object.entries(CHORDS).map(([k, v]) => [v.to, k]),
);

export const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");

/** Event the command palette host listens for; lets a control open it. */
export const COMMANDS_EVENT = "nca:commands";

/** Opens the palette from a control (the nav button) rather than a key. */
export const openCommands = () => window.dispatchEvent(new Event(COMMANDS_EVENT));

/** Event the tape deck listens for, sent by its button in the nav. */
export const DECK_EVENT = "nca:deck";
export const toggleDeck = () => window.dispatchEvent(new Event(DECK_EVENT));

/** Last few paths visited, newest first, for the palette's Recent group. */
const RECENT_KEY = "nca:recent";
const RECENT_MAX = 6;

export function readRecent(): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

export function pushRecent(path: string) {
  try {
    const next = [path, ...readRecent().filter((p) => p !== path)].slice(0, RECENT_MAX);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: the palette just shows no Recent group */
  }
}

/** Nav routes that open a hover menu of their pages (NavFlyout). */
export type FlyoutId = "writings" | "software";
export const FLYOUT_FOR_PATH: Record<string, FlyoutId> = {
  "/writings": "writings",
  "/projects": "software",
};

/** Wait for a lazily rendered element, then bring it into view. */
export function scrollToId(id: string, tries = 90) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ block: "start" });
  else if (tries > 0) requestAnimationFrame(() => scrollToId(id, tries - 1));
}
