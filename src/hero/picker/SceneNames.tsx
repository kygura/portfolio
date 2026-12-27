import { SHEETS } from "@/hero/sheets";
import { tryOn, type PickerProps } from "./tryOn";

/** Every scene's name in the colour block, under the intro, the lines running up to the slanted cut. */
const SceneNames = (p: PickerProps) => (
  <nav className="snames" aria-label="All scenes" data-no-orbit>
    <span className="snames__cut" aria-hidden="true" />
    <p className="snames__set" onPointerLeave={() => p.onTry(null)}>
      {SHEETS.map((s, i) => (
        <span key={s.id}>
          <button
            type="button"
            className={`snames__name${i === (p.active ?? p.sheet) ? " is-on" : ""}`}
            aria-current={i === p.sheet || undefined}
            {...tryOn(i, p)}
          >
            {s.name}
          </button>{" "}
        </span>
      ))}
    </p>
  </nav>
);

export default SceneNames;
