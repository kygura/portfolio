import { useSyncExternalStore } from "react";
import { readStored, writeStored } from "@/theme/accent";

/** Set once the hidden route has been visited; never cleared by the site. */
export const FAMILIAR_KEY = "nca-familiar";
/** "1" while the visitor has Bit turned off. Separate, so the unlock, spot and touch count survive. */
export const OFF_KEY = "nca-familiar-off";
export const PETS_KEY = "nca-familiar-pets";

// Kept in memory as well, so both still work for this visit if storage is blocked.
let unlocked = readStored(FAMILIAR_KEY) === "1";
let off = readStored(OFF_KEY) === "1";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

// Another tab woke Bit or switched it.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === FAMILIAR_KEY && e.newValue === "1") unlocked = true;
    else if (e.key === OFF_KEY) off = e.newValue === "1";
    else return;
    emit();
  });
}

export const isUnlocked = () => unlocked;

export function unlock() {
  unlocked = true;
  writeStored(FAMILIAR_KEY, "1");
  emit();
}

export function setOff(next: boolean) {
  if (next === off) return;
  off = next;
  writeStored(OFF_KEY, next ? "1" : "0");
  emit();
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export type BitState = "locked" | "on" | "off";

export const bitState = (): BitState => (!unlocked ? "locked" : off ? "off" : "on");

/** Whether Bit is still secret, about, or turned off; re-renders the caller when it changes. */
export const useBit = () => useSyncExternalStore(subscribe, bitState, () => "locked" as const);

export function addPet(): number {
  const n = (Number.parseInt(readStored(PETS_KEY) ?? "0", 10) || 0) + 1;
  writeStored(PETS_KEY, String(n));
  return n;
}

/**
 * Where Bit was last set down, as fractions (0..1) of the room the viewport
 * leaves around it, so the spot survives a resize. Null means the default
 * corner.
 */
export const SPOT_KEY = "nca-familiar-spot";

export interface Spot {
  x: number;
  y: number;
}

const unit = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;

export function readSpot(): Spot | null {
  try {
    const v = JSON.parse(readStored(SPOT_KEY) ?? "null");
    return v && unit(v.x) && unit(v.y) ? { x: v.x, y: v.y } : null;
  } catch {
    return null;
  }
}

/** Null sends Bit back to its corner. */
export function writeSpot(spot: Spot | null) {
  writeStored(SPOT_KEY, JSON.stringify(spot));
}
