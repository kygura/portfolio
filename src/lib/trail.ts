let here: string | null = null;
let before: string | null = null;

/** Called by SmoothScroll once a page is on screen. */
export function visit(pathname: string) {
  if (pathname === here) return;
  before = here;
  here = pathname;
}

/** The page seen before `pathname`. Right whether it is asked while that page renders or after. */
export const cameFrom = (pathname: string) => (here === pathname ? before : here);
