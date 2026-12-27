import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { playVolumeSfx } from "@/theme/sfx";

/** Volume steps, one bar each. */
const BARS = 10;
/** Wheel travel (px) that moves one bar. */
const WHEEL_STEP = 40;

interface Props {
  /** 0 to 1. */
  value: number;
  onChange: (v: number) => void;
}

/**
 * Volume as ten rising bars. Press or drag anywhere along the row, roll the
 * wheel over it, or use the arrow keys; `vol` mutes and brings the level back.
 * Every bar crossed sounds its own note, climbing on the way up.
 */
export default function VolumeBars({ value, onChange }: Props) {
  const level = Math.round(value * BARS);
  const root = useRef<HTMLDivElement>(null);
  /** The level as of the last input, ahead of React during a fast drag. */
  const now = useRef(level);
  now.current = level;
  /** What unmuting goes back to. */
  const before = useRef(level || BARS / 2);

  const set = (to: number) => {
    const next = Math.min(BARS, Math.max(0, to));
    if (next === now.current) return;
    playVolumeSfx(now.current, next, BARS);
    if (next > 0) before.current = next;
    now.current = next;
    onChange(next / BARS);
  };
  const setRef = useRef(set);
  setRef.current = set;

  // React's wheel listener is passive, and the panel must not scroll under the bars.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let travel = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      travel -= e.deltaMode === 1 ? e.deltaY * WHEEL_STEP : e.deltaY;
      const steps = Math.trunc(travel / WHEEL_STEP);
      if (!steps) return;
      travel -= steps * WHEEL_STEP;
      // One notch of a mouse wheel is one bar, however far the browser says it went.
      setRef.current(now.current + Math.sign(steps));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // The bar under the pointer; past the left end is silence.
  const setAt = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    set(Math.ceil(((e.clientX - r.left) / r.width) * BARS));
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") set(level + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") set(level - 1);
    else if (e.key === "Home") set(0);
    else if (e.key === "End") set(BARS);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className="deck__vol" data-muted={level === 0 || undefined}>
      <button
        type="button"
        className="deck__mute"
        aria-label="Mute"
        aria-pressed={level === 0}
        title={level ? "Mute" : "Unmute"}
        onClick={() => set(level ? 0 : before.current)}
      >
        vol
      </button>
      <div
        className="deck__bars"
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        aria-valuemin={0}
        aria-valuemax={BARS}
        aria-valuenow={level}
        aria-valuetext={level ? `${level * (100 / BARS)}%` : "muted"}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setAt(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) setAt(e);
        }}
      >
        {Array.from({ length: BARS }, (_, i) => (
          <i key={i} data-on={i < level || undefined} style={{ "--h": (i + 1) / BARS } as CSSProperties} />
        ))}
      </div>
      <span className="deck__level" aria-hidden="true">
        {String(level).padStart(2, "0")}
      </span>
    </div>
  );
}
