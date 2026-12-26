import { centreOf, toggleDuotone, useDuotone } from "@/theme/accent";

/** Switches the two-colour filter: every scene and picture as black over the theme colour. */
const DuotoneToggle = ({ label = false }: { label?: boolean }) => {
  const on = useDuotone();
  return (
    <button
      type="button"
      className="duo"
      aria-pressed={on}
      aria-label="Duotone filter"
      aria-keyshortcuts="i"
      title={`Duotone filter: ${on ? "on" : "off"} (i)`}
      onClick={(e) => toggleDuotone(centreOf(e.currentTarget))}
    >
      <i aria-hidden="true" />
      {label && <span>Duotone {on ? "on" : "off"}</span>}
    </button>
  );
};

export default DuotoneToggle;
