/** Turning Bit off, with a toast that offers it back. */
import { createElement } from "react";
import { dismiss, notify } from "@/lib/toast";
import { bitState, setOff, subscribe } from "./store";

const TOAST_MS = 8000;
/** Longer from the keyboard, where Undo holds the focus. */
const TOAST_KEYBOARD_MS = 20_000;

let shown = 0;

/**
 * `keyboard`: Bit had the focus and is about to vanish with it, so the focus
 * moves to Undo rather than falling back to the page.
 */
export function turnOff({ keyboard = false } = {}) {
  if (bitState() !== "on") return;
  setOff(true);

  const id = `bit-off-${++shown}`;
  notify("message", "Bit is off", {
    id,
    className: "bit-toast",
    description: "The : menu brings it back.",
    duration: keyboard ? TOAST_KEYBOARD_MS : TOAST_MS,
    action: {
      label: keyboard
        ? createElement("span", { ref: (el: HTMLElement | null) => el?.closest("button")?.focus() }, "Undo")
        : "Undo",
      onClick: () => setOff(false),
    },
  });

  // Back on by any route (the menu, another tab): the toast no longer holds.
  const stop = subscribe(() => {
    if (bitState() !== "on") return;
    stop();
    dismiss(id);
  });
}
