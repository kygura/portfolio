import type { CSSProperties } from "react";

/** A hero scene as a halftone print in the current palette (see .print in index.css). Decoration only. */
const Print = ({ name }: { name: "astral" | "drift" | "orb" }) => (
  <span className="print" aria-hidden="true" style={{ "--print": `url(/prints/${name}.webp)` } as CSSProperties} />
);

export default Print;
