import type { CSSProperties } from "react";
import { stillUrl, type SheetMeta } from "@/hero/sheets";
import { ACCENTS, useAccent } from "@/theme/accent";

/** A still of a hero scene, for decoration, printed the way the theme prints pictures (see .print in index.css). */
const Print = ({ scene, at = "50% 50%" }: { scene: SheetMeta["id"]; at?: string }) => {
  const theme = ACCENTS[useAccent()];
  return (
    <span
      className="print"
      aria-hidden="true"
      style={{ "--still": `url(${stillUrl(scene, theme)})`, "--at": at } as CSSProperties}
    />
  );
};

export default Print;
