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

export type PageId = "software" | "writings" | "artifacts" | "cv";
const PLACES: Record<PageId, string> = { software: "yard", writings: "stacks", artifacts: "rotunda", cv: "ascent" };

/**
 * A page's own place (src/hero/places), printed for good into public/prints/pages.
 * `tall` prefers the upright picture; phones and page heads get the wide one.
 */
export const PagePrint = ({ page, tall = false }: { page: PageId; tall?: boolean }) => {
  const src = (frame: string) => `url(/prints/pages/${PLACES[page]}-${frame}.webp)`;
  return (
    <span
      className="print print--page"
      aria-hidden="true"
      style={{ "--wide": src("wide"), "--upright": src(tall ? "tall" : "wide"), "--at": tall ? "50% 0" : "50% 50%" } as CSSProperties}
    />
  );
};

export default Print;
