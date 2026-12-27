import { ReactNode } from "react";
import { NavigationType, useLocation, useNavigationType } from "react-router-dom";

interface PageTransitionProps {
  children: ReactNode;
}

/**
 * A short fade-in on each route. The old page is swapped out at once rather
 * than faded first, so a click never waits on the page it is leaving. The first
 * page of a visit, and any page returned to with Back, is simply there.
 */
export default function PageTransition({ children }: PageTransitionProps) {
  const { pathname } = useLocation();
  const arriving = useNavigationType() !== NavigationType.Pop;
  return (
    <div key={pathname} className={arriving ? "page-enter" : undefined}>
      {children}
    </div>
  );
}
