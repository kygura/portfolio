import { useEffect } from "react";

const NAME = "Nicolas Cerrato Anton";
/** The home page's title, the same as in index.html. */
const HOME_TITLE = `${NAME} | Software Engineer`;

/** Names the browser tab after the page; with no title, after the site. */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${NAME}` : HOME_TITLE;
  }, [title]);
}
