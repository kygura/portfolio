import type { CSSProperties, ReactNode } from "react";
import type { SheetMeta } from "@/hero/sheets";
import Print from "./Print";

/**
 * The head every index page shares. Home is cut on the slant; these are square:
 * the title set wall to wall on a slab of the theme colour, over a row of
 * three ruled cells with the page's number, its text and a scene.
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
  /** How many ems wide the title sets in the slab's type, so it can fill the line. */
  em: number;
  /** The same for its longest word, when phones should break it over two lines. */
  emNarrow?: number;
}

const PageHead = ({ no, label, title, lede, children, scene, at, em, emNarrow }: PageHeadProps) => (
  <header className="page-head">
    <h1 className="slab" data-narrow={emNarrow ? "" : undefined} style={{ "--em": em, "--em-narrow": emNarrow } as CSSProperties}>
      {title}
    </h1>
    <span className="page-head__no" aria-hidden="true">{no}</span>
    <div className="page-head__text">
      <p className="page-head__eyebrow" aria-hidden="true">
        ( {no} — {label} )
      </p>
      {lede && <p className="page-head__lede">{lede}</p>}
      {children}
    </div>
    <Print scene={scene} at={at} />
  </header>
);

export default PageHead;
