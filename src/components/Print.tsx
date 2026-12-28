import { useEffect, useRef, useState, type CSSProperties } from "react";
import { stillUrl, type SheetMeta } from "@/hero/sheets";
import { ACCENTS, useAccent, useHalftone } from "@/theme/accent";

/** A still of a hero scene, for decoration: full colour, or dots with the halftone filter on (see .print in index.css). */
const Print = ({ scene, at = "50% 50%" }: { scene: SheetMeta["id"]; at?: string }) => {
  const still = stillUrl(scene, useHalftone(), ACCENTS[useAccent()].id);
  return <span className="print" aria-hidden="true" style={{ "--still": `url(${still})`, "--at": at } as CSSProperties} />;
};

export type PageId = "software" | "writings" | "artifacts" | "cv";
const PLACES: Record<PageId, string> = { software: "yard", writings: "stacks", artifacts: "rotunda", cv: "ascent" };
/** Where that thing stands in the wide picture. */
const FOCUS: Record<PageId, string> = { software: "48% 57%", writings: "50% 40%", artifacts: "47% 30%", cv: "46% 22%" };

/**
 * A page's own place (src/hero/places), photographed into public/prints/pages (dots) and
 * public/posters/pages (full colour).
 * `tall` prefers the upright picture; phones and page heads get the wide one.
 * `strip` is a page head's low, wide crop, held on the one bright thing in the scene.
 * `lazy` waits to fetch it until it is nearly on screen.
 */
export const PagePrint = ({ page, tall = false, strip = false, lazy = false }: { page: PageId; tall?: boolean; strip?: boolean; lazy?: boolean }) => {
  const dir = useHalftone() ? "prints" : "posters";
  const ref = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(!lazy);
  useEffect(() => {
    if (near || !ref.current) return;
    const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "300px 0px" });
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, [near]);
  const src = (frame: string) => `url(/${dir}/pages/${PLACES[page]}-${frame}.webp)`;
  return (
    <span
      ref={ref}
      className="print print--page"
      aria-hidden="true"
      style={{ ...(near && { "--wide": src("wide"), "--upright": src(tall ? "tall" : "wide") }), "--at": strip ? FOCUS[page] : tall ? "50% 0" : "50% 50%" } as CSSProperties}
    />
  );
};

export default Print;
