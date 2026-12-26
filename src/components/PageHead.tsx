import type { ReactNode } from "react";
import type { SheetMeta } from "@/hero/sheets";
import Print from "./Print";

/**
 * The head every index page shares, cut like the home hero: a flat block of
 * the theme colour and a scene, parted by one slanted edge, with the title set
 * across both. The title is drawn twice, black on the colour and paper on the
 * picture; the second copy is hidden from assistive tech.
 */
interface PageHeadProps {
  no: string;
  label: string;
  title: string;
  lede?: ReactNode;
  children?: ReactNode;
  scene: SheetMeta["id"];
  /** Which part of the scene to keep in view (CSS background-position). */
  at?: string;
}

const PageHead = ({ no, label, title, lede, children, scene, at }: PageHeadProps) => (
  <header className="page-head">
    <h1 className="page-head__title">{title}</h1>
    <div className="page-head__text">
      <p className="page-head__eyebrow" aria-hidden="true">
        ( {no} — {label} )
      </p>
      {lede && <p className="page-head__lede">{lede}</p>}
      {children}
    </div>
    <div className="page-head__pic" aria-hidden="true">
      <Print scene={scene} at={at} />
      <p className="page-head__title">{title}</p>
    </div>
  </header>
);

export default PageHead;
