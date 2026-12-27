import type { CSSProperties } from "react";
import { stillUrl, type SheetMeta } from "@/hero/sheets";
import { useHalftone } from "@/theme/accent";

/** A still of a hero scene, for decoration: full colour, or dots with the halftone filter on (see .print in index.css). */
const Print = ({ scene, at = "50% 50%" }: { scene: SheetMeta["id"]; at?: string }) => {
  const still = stillUrl(scene, useHalftone());
  return <span className="print" aria-hidden="true" style={{ "--still": `url(${still})`, "--at": at } as CSSProperties} />;
};

export type PageId = "software" | "writings" | "artifacts" | "cv";
const PLACES: Record<PageId, string> = { software: "yard", writings: "stacks", artifacts: "rotunda", cv: "ascent" };

/**
 * A page's own place (src/hero/places), photographed into public/prints/pages (dots) and
 * public/posters/pages (full colour).
 * `tall` prefers the upright picture; phones and page heads get the wide one.
 */
export const PagePrint = ({ page, tall = false }: { page: PageId; tall?: boolean }) => {
  const dir = useHalftone() ? "prints" : "posters";
  const src = (frame: string) => `url(/${dir}/pages/${PLACES[page]}-${frame}.webp)`;
  return (
    <span
      className="print print--page"
      aria-hidden="true"
      style={{ "--wide": src("wide"), "--upright": src(tall ? "tall" : "wide"), "--at": tall ? "50% 0" : "50% 50%" } as CSSProperties}
    />
  );
};

export default Print;
