import type { FocusEvent, PointerEvent } from "react";

export interface PickerProps {
  sheet: number;
  /** Scene being tried on, or null. */
  active: number | null;
  onTry: (i: number | null) => void;
  onPick: (i: number) => void;
}

/** Handlers for one scene's button: a mouse or the keyboard tries it on, a press goes there. */
export const tryOn = (i: number, { active, onTry, onPick }: PickerProps) => ({
  // Move, not enter: a list opening under a still pointer shouldn't change the picture.
  onPointerMove: (e: PointerEvent) => {
    if (e.pointerType === "mouse" && active !== i) onTry(i);
  },
  onFocus: (e: FocusEvent) => {
    if (e.target.matches(":focus-visible")) onTry(i);
  },
  onBlur: () => onTry(null),
  onClick: () => onPick(i),
});
