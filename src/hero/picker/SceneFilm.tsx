import { SHEETS } from "@/hero/sheets";
import PickerField from "./PickerField";
import type { Picker } from "./usePicker";

/**
 * Picker two: a strip of slanted stills between the arrows and the scroll cue.
 * The scene in hand opens out; typing folds the ones that don't match.
 */
const SceneFilm = ({ p, sheet, halftone }: { p: Picker; sheet: number; halftone: boolean }) => (
  <div ref={p.rootRef} className="sfilm" data-no-orbit>
    <div id={p.listId} className="sfilm__reel" role="listbox" aria-label="Scenes" onPointerLeave={p.rest}>
      {SHEETS.map((s, i) => (
        <span
          key={s.id}
          id={`${p.listId}-${i}`}
          role="option"
          aria-selected={i === p.active}
          aria-label={s.name}
          title={s.name}
          className={`sfilm__frame${i === sheet ? " is-now" : ""}${i === (p.active ?? sheet) ? " is-on" : ""}${p.found.includes(i) ? "" : " is-out"}`}
          onPointerMove={(e) => e.pointerType === "mouse" && p.active !== i && p.setActive(i)}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => p.choose(i)}
        >
          <img src={`${halftone ? "/prints" : "/posters/scenes"}/thumbs/${s.id}.webp`} alt="" decoding="async" draggable={false} />
        </span>
      ))}
    </div>
    <PickerField p={p} className="sfilm__field" placeholder="Find" />
    <span className="sr-only" role="status">{p.open ? p.note : ""}</span>
  </div>
);

export default SceneFilm;
