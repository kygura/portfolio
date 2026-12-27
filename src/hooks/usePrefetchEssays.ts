import { useEffect } from "react";
import { prefetchPost } from "./useMarkdownPosts";

/** Fetches an essay as soon as any link to it is pointed at, focused or touched. */
export function usePrefetchEssays() {
  useEffect(() => {
    const onReach = (event: Event) => {
      const href = (event.target as Element | null)?.closest?.('a[href^="/writings/"]')?.getAttribute("href");
      if (href) prefetchPost(href.slice("/writings/".length).split(/[?#]/)[0]);
    };
    const events = ["pointerover", "focusin", "touchstart"] as const;
    events.forEach((name) => document.addEventListener(name, onReach, { passive: true }));
    return () => events.forEach((name) => document.removeEventListener(name, onReach));
  }, []);
}
