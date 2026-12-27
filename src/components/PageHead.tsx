import type { CSSProperties, ReactNode } from "react";
import { PagePrint, type PageId } from "./Print";

/**
 * The head every index page shares. Home is cut on the slant; these are square:
 * the title set wall to wall on a slab of the theme colour, over one low strip
 * with the page's text and its own place.
 */
interface PageHeadProps {
  title: string;
  lede?: ReactNode;
  children?: ReactNode;
  page: PageId;
  /** How many ems wide the title sets in the slab's type, so it can fill the line. */
  em: number;
  /** The same for its longest word, when phones should break it over two lines. */
  emNarrow?: number;
}

const PageHead = ({ title, lede, children, page, em, emNarrow }: PageHeadProps) => (
  <header className="page-head">
    <h1 className="slab" data-narrow={emNarrow ? "" : undefined} style={{ "--em": em, "--em-narrow": emNarrow } as CSSProperties}>
      {title}
    </h1>
    <div className="page-head__text">
      {lede && <p className="page-head__lede">{lede}</p>}
      {children}
    </div>
    <PagePrint page={page} strip />
  </header>
);

export default PageHead;
