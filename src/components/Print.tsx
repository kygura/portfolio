import { useEffect, useRef, useState, type CSSProperties } from "react";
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
 * `lazy` waits to fetch it until it is nearly on screen.
 */
export const PagePrint = ({ page, tall = false, lazy = false }: { page: PageId; tall?: boolean; lazy?: boolean }) => {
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
      style={{ ...(near && { "--wide": src("wide"), "--upright": src(tall ? "tall" : "wide") }), "--at": tall ? "50% 0" : "50% 50%" } as CSSProperties}
    />
  );
};

export default Print;
