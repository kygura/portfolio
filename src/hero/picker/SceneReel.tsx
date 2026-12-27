import { useEffect, useRef } from "react";
import { SHEETS } from "@/hero/sheets";
import { tryOn, type PickerProps } from "./tryOn";

/**
 * The filmstrip: a slanted still per scene, the one in hand opened out. With
 * `named` each carries its name; without, the names are elsewhere (SceneNames)
 * and the strip is their picture, left out of the tab order.
 */
const SceneReel = ({ named, halftone, ...p }: PickerProps & { named: boolean; halftone: boolean }) => {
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
      className={`sreel${named ? " sreel--named" : ""}`}
      role="group"
      aria-label="All scenes"
      aria-hidden={!named || undefined}
      data-no-orbit
      onPointerLeave={() => p.onTry(null)}
    >
      {SHEETS.map((s, i) => (
        <button
          key={s.id}
          type="button"
          tabIndex={named ? undefined : -1}
          className={`sreel__frame${i === p.sheet ? " is-now" : ""}${i === (p.active ?? p.sheet) ? " is-on" : ""}`}
          aria-current={i === p.sheet || undefined}
          title={named ? undefined : s.name}
          {...tryOn(i, p)}
        >
          <span className="sreel__still">
            <img src={`${halftone ? "/prints" : "/posters/scenes"}/thumbs/${s.id}.webp`} alt="" decoding="async" draggable={false} />
          </span>
          {named && <span className="sreel__name">{s.name}</span>}
        </button>
      ))}
    </div>
  );
};

export default SceneReel;
