import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { SHEETS } from "@/hero/sheets";
import { isTyping } from "@/theme/keymap";
import { findScenes, SCENE_WORDS } from "./words";

/** Two pickers to choose between: /?picker=index (default) and /?picker=film. */
export type PickerKind = "index" | "film";
export const PICKER: PickerKind =
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("picker") === "film" ? "film" : "index";

/**
 * State both pickers share: the query, the scenes it leaves, and the one being
 * tried on. That one shows as a still over the picture until it is chosen
 * (Enter, click) or dropped (Esc, pointer away).
 */
export function usePicker({ sheet, pick, onScreen }: { sheet: number; pick: (i: number) => void; onScreen: () => boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const found = useMemo(() => findScenes(query), [query]);

  const show = useCallback(() => {
    setOpen(true);
    // The index mounts its field on open; the film's is already there.
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(null);
    inputRef.current?.blur();
  }, []);

  const type = (q: string) => {
    setQuery(q);
    setActive(q.trim() ? (findScenes(q)[0] ?? null) : null);
  };
  /** Pointer left the list: back to the best match, or to the live scene. */
  const rest = () => setActive(query.trim() ? (found[0] ?? null) : null);
  const choose = (i: number) => {
    pick(i);
    close();
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (e.nativeEvent.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (d && found.length) {
      e.preventDefault();
      const at = found.indexOf(active ?? sheet);
      setActive(found[at < 0 ? 0 : (at + d + found.length) % found.length]);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (active !== null) choose(active);
      else if (!query.trim()) close();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  // `s` opens it while the hero is on screen (`g s` stays Software: Keys claims that press).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "s" || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isTyping(e.target) || !onScreen()) return;
      e.preventDefault();
      show();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [show, onScreen]);

  // A press anywhere else puts it away.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, close]);

  const said = active ?? sheet;
  const note = !found.length
    ? "No scene answers to that. Try train, crystal or tapes."
    : `${SHEETS[said].name}: ${(SCENE_WORDS[SHEETS[said].id] ?? []).slice(0, 3).join(", ")}`;

  return { open, query, active, found, listId, note, inputRef, rootRef, show, close, type, rest, choose, setActive, setOpen, onKeyDown };
}

export type Picker = ReturnType<typeof usePicker>;
