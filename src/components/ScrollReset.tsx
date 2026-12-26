import { useLayoutEffect, ReactNode } from "react";
import { useLocation } from "react-router-dom";

/** Starts every page at its top. */
export default function ScrollReset({ children }: { children: ReactNode }) {
  const location = useLocation();
  // A layout effect, so the new page is never painted at the old one's place.
  // A navigation can ask to keep its place (state.keepScroll): the page then scrolls itself.
  const keepScroll = Boolean((location.state as { keepScroll?: boolean } | null)?.keepScroll);
  useLayoutEffect(() => {
    if (!keepScroll) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  return <>{children}</>;
}
