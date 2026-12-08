import { ReactNode } from "react";
import { useLocation } from "react-router-dom";

interface PageTransitionProps {
  children: ReactNode;
}

/**
 * A short fade-in on each route. The old page is swapped out at once rather
 * than faded first, so a click never waits on the page it is leaving.
 */
export default function PageTransition({ children }: PageTransitionProps) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
