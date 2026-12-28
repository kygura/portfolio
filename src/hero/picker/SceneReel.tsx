import { useEffect, useRef } from "react";
import { SHEETS, thumbUrl } from "@/hero/sheets";
import { tryOn, type PickerProps } from "./tryOn";

/** The filmstrip: a slanted still per scene, in the theme's colours, with its name below, the one in hand opened out. */
const SceneReel = ({ halftone, accent, ...p }: PickerProps & { halftone: boolean; accent: string }) => {
  const reel = useRef<HTMLDivElement>(null);
  // Where the reel scrolls (phones), keep the live scene in the middle.
  useEffect(() => {
    const el = reel.current;
    const now = el?.children[p.sheet];
    if (!el || !(now instanceof HTMLElement) || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: now.offsetLeft - (el.clientWidth - now.offsetWidth) / 2 });
  }, [p.sheet]);

  return (
    <div
      ref={reel}
      className="sreel"
      role="group"
      aria-label="All scenes"
      data-no-orbit
      onPointerLeave={() => p.onTry(null)}
    >
      {SHEETS.map((s, i) => (
        <button
          key={s.id}
          type="button"
          className={`sreel__frame${i === p.sheet ? " is-now" : ""}${i === (p.active ?? p.sheet) ? " is-on" : ""}`}
          aria-current={i === p.sheet || undefined}
          {...tryOn(i, p)}
        >
          <span className="sreel__still">
            <img src={thumbUrl(s.id, halftone, accent)} alt="" decoding="async" draggable={false} />
          </span>
          <span className="sreel__name">{s.name}</span>
        </button>
      ))}
    </div>
  );
};

export default SceneReel;
