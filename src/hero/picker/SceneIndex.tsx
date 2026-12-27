import { SHEETS } from "@/hero/sheets";
import PickerField from "./PickerField";
import type { Picker } from "./usePicker";

/**
 * Picker one: every scene's name set large in the colour block, the lines
 * running up to the slanted cut. Pointing at a name tries it on in the picture.
 */
const SceneIndex = ({ p, sheet }: { p: Picker; sheet: number }) => (
  <div ref={p.rootRef} className="sindex" data-no-orbit data-lenis-prevent>
    <div className="sindex__head">
      <PickerField p={p} className="sindex__field" placeholder="sunset, train, tapes" />
      <p className="sindex__note" role="status">{p.note}</p>
    </div>
    <span className="sindex__cut" aria-hidden="true" />
    <div id={p.listId} className="sindex__names" role="listbox" aria-label="Scenes" onPointerLeave={p.rest}>
      {SHEETS.map((s, i) => (
        <span key={s.id}>
          <span
            id={`${p.listId}-${i}`}
            role="option"
            aria-selected={i === p.active}
            className={`sindex__name${i === sheet ? " is-now" : ""}${p.found.includes(i) ? "" : " is-out"}`}
            onPointerMove={(e) => e.pointerType === "mouse" && p.active !== i && p.setActive(i)}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => p.choose(i)}
          >
            {s.name}
          </span>{" "}
        </span>
      ))}
    </div>
  </div>
);

export default SceneIndex;
