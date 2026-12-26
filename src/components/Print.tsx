import type { CSSProperties } from "react";
import { posterUrl, printUrl, type SheetMeta } from "@/hero/sheets";

/** A still of a hero scene, for decoration: in colour, or as a black halftone over the accent with the duotone filter on (see .print in index.css). */
const Print = ({ scene, at = "50% 50%" }: { scene: SheetMeta["id"]; at?: string }) => (
  <span
    className="print"
    aria-hidden="true"
    style={{ "--still": `url(${posterUrl(scene)})`, "--halftone": `url(${printUrl(scene)})`, "--at": at } as CSSProperties}
  />
);

export default Print;
