import { useEffect, useLayoutEffect, useRef, ReactNode } from "react";
import { NavigationType, useLocation, useNavigationType } from "react-router-dom";
import Lenis from "lenis";
import { visit } from "@/lib/trail";

interface SmoothScrollProps {
  children: ReactNode;
}

export default function SmoothScroll({ children }: SmoothScrollProps) {
  const lenisRef = useRef<Lenis | null>(null);
  const location = useLocation();
  const back = useNavigationType() === NavigationType.Pop;
  /** How far down each visited page was left, by history entry. */
  const places = useRef(new Map<string, number>());
  const entry = useRef(location.key);

  useEffect(() => {
    // Lenis only smooths wheel input. On touch devices it contributes an
    // rAF loop every frame and nothing else, while competing with native
    // momentum scrolling — so it is not started there, nor when the
    // visitor has asked for reduced motion.
    const hasMM = typeof window.matchMedia === "function";
    const skip =
      hasMM &&
      (window.matchMedia("(pointer: coarse)").matches ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (skip) return;

    const lenis = new Lenis({
      // Short glide: long enough to smooth a wheel notch, short enough not to feel floaty.
      duration: 0.6,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    // The rAF chain has to be cancellable, or a destroyed Lenis keeps
    // being ticked for the life of the page.
    let raf = 0;
    const tick = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => places.current.set(entry.current, window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Back and Forward return to where the page was left; any other link opens at the top.
  // A layout effect, so a view transition snapshots the new page already at the top.
  // A navigation can ask to keep its place (state.keepScroll): the page then scrolls itself.
  const keepScroll = Boolean((location.state as { keepScroll?: boolean } | null)?.keepScroll);
  useLayoutEffect(() => {
    entry.current = location.key;
    visit(location.pathname);
    if (keepScroll) return;
    const top = back ? (places.current.get(location.key) ?? 0) : 0;
    const lenis = lenisRef.current;
    if (lenis) {
      // Lenis clamps to the page height it last measured, which was the other page's.
      lenis.resize();
      lenis.scrollTo(top, { immediate: true });
    } else window.scrollTo(0, top);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  return <>{children}</>;
}
