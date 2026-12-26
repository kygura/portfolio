import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { isTyping } from "@/theme/keymap";
import { pickHomeScene, posterUrl, sheetIndex, SHEETS } from "@/hero/sheets";
import { readStored, writeStored } from "@/theme/accent";
import { useHeroStage } from "@/hero/useHeroStage";
import { preloadScene } from "@/hero/preload";

/**
 * Cartographic hero — stage, name, tagline, accent initials and hairline
 * strip sit in normal flow and scroll away with the page; the field behind
 * them is the PS1 renderer (see useHeroStage). Without WebGL the stage falls
 * back to a CSS contour sheet. Each page load shows a random scene (never
 * the previous visit's). The stage is a frame you can step through: the
 * arrows in the strip (or ← / → while it is on screen) move between scenes,
 * and /?scene=<id> lands on a given one. The scene's still covers the stage
 * until its first live frame is drawn.
 */

const NAME = "NICOLAS";
const HOME_SCENE_KEY = "nca-home-scene";

/** Picked once per page load, so in-app navigation back home keeps the same scene. */
let homeScene: number | null = null;
const homeSceneForVisit = () => {
  if (homeScene === null) {
    homeScene = pickHomeScene(readStored(HOME_SCENE_KEY));
    writeStored(HOME_SCENE_KEY, SHEETS[homeScene].id);
  }
  return homeScene;
};

const pad = (n: number) => String(n).padStart(2, "0");
const DEFAULT_HINT = "Drag to look";

const CartographicHero = () => {
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState(() => {
    const asked = sheetIndex(params.get("scene") ?? undefined);
    if (asked >= 0) homeScene = asked;
    return homeSceneForVisit();
  });
  const { canvasRef, cipherCanvasRef, stageRef, engineRef, noGl, egg, cipherOn, shown } = useHeroStage(sheet);
  const footerRef = useRef<HTMLElement>(null);
  const cur = SHEETS[sheet];
  // The still stays up until the live scene is on the canvas (or for good, without WebGL).
  const live = cipherOn || shown === sheet;
  /** Which way the last step went, for the label's slide and the still's wipe (0: arrived by link). */
  const [dir, setDir] = useState<1 | -1 | 0>(0);
  // The still only covers the stage when the scene is slow to arrive: a scene
  // the engine already has goes live within a frame or two and shows its own
  // dither dissolve instead.
  const [cover, setCover] = useState(true);
  const firstSheet = useRef(true);
  useEffect(() => {
    if (firstSheet.current) return void (firstSheet.current = false);
    setCover(false);
    const t = window.setTimeout(() => setCover(true), 140);
    return () => window.clearTimeout(t);
  }, [sheet]);
  const loading = !live && !noGl && cover;

  const go = useCallback((to: number) => {
    const next = (to + SHEETS.length) % SHEETS.length;
    homeScene = next;
    writeStored(HOME_SCENE_KEY, SHEETS[next].id);
    setSheet(next);
  }, []);
  const step = useCallback(
    (d: 1 | -1) => {
      setDir(d);
      go((homeScene ?? 0) + d);
    },
    [go],
  );

  // /?scene=<id> (the palette, old /scenes links): switch to it, then drop the query.
  const asked = params.get("scene");
  useEffect(() => {
    if (asked === null) return;
    const i = sheetIndex(asked);
    if (i >= 0) {
      setDir(0);
      go(i);
    }
    setParams({}, { replace: true });
  }, [asked, go, setParams]);

  // Warm the neighbours so stepping either way starts loading straight away.
  useEffect(() => {
    const t = window.setTimeout(() => {
      preloadScene(SHEETS[(sheet + 1) % SHEETS.length].id);
      preloadScene(SHEETS[(sheet + SHEETS.length - 1) % SHEETS.length].id);
    }, 2500);
    return () => window.clearTimeout(t);
  }, [sheet]);

  // The strip wraps to two rows on phones; keep the monogram clear of its hairline.
  useEffect(() => {
    const stage = stageRef.current, strip = footerRef.current;
    if (!stage || !strip) return;
    const sync = () => stage.style.setProperty("--strip-h", `${strip.offsetHeight}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(strip);
    return () => ro.disconnect();
  }, [stageRef]);

  // ← / → step between scenes; Shift+arrows orbit, + / - dolly, 0 resets the
  // camera (while the stage is on screen).
  useEffect(() => {
    const STEP = 0.18;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isTyping(e.target)) return;
      const stage = stageRef.current;
      const r = stage?.getBoundingClientRect();
      if (!stage || !r || r.bottom < window.innerHeight * 0.4 || r.top > window.innerHeight * 0.6) return;
      // Plain arrows belong to whatever has focus (nav, player, familiar) unless that is the page or the stage.
      const free = document.activeElement === document.body || stage.contains(document.activeElement);
      if (!e.shiftKey && free && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
        return;
      }
      const eng = engineRef.current;
      if (!eng) return;
      let used = true;
      if (e.shiftKey && e.key === "ArrowLeft") eng.nudge(-STEP, 0);
      else if (e.shiftKey && e.key === "ArrowRight") eng.nudge(STEP, 0);
      else if (e.shiftKey && e.key === "ArrowUp") eng.nudge(0, -STEP * 0.6);
      else if (e.shiftKey && e.key === "ArrowDown") eng.nudge(0, STEP * 0.6);
      else if (e.key === "+" || e.key === "=") eng.nudge(0, 0, 1.2);
      else if (e.key === "-" || e.key === "_") eng.nudge(0, 0, 1 / 1.2);
      else if (e.key === "0") eng.resetView();
      else used = false;
      if (used) e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [engineRef, stageRef, step]);

  return (
    <div className={`hero${noGl ? " hero--no-gl" : ""}`}>
      <div ref={stageRef} className="hero__stage">
        <canvas ref={canvasRef} className="hero__canvas" role="img" aria-label={cur.aria} />
        <canvas
          ref={cipherCanvasRef}
          className={`hero__cipher${cipherOn ? " is-on" : ""}`}
          data-no-orbit
          aria-hidden="true"
        />
        {!cipherOn && (
          <img
            key={cur.id}
            className={`hero__still${live || !cover ? " is-gone" : ""}`}
            data-dir={dir}
            src={posterUrl(cur.id)}
            alt=""
            aria-hidden="true"
            decoding="async"
          />
        )}
        <div className={`hero__loading${loading ? " is-on" : ""}`} aria-hidden="true" />
        <div className="hero__vignette" />

        <div className="hero__egg" role="status" aria-live="polite">
          {egg && (
            <p key={egg.key} className={egg.fresh ? "is-new" : undefined}>
              <small>
                {egg.fresh ? "FOUND" : "AGAIN"} {String(egg.n).padStart(2, "0")}/{String(egg.total).padStart(2, "0")}
              </small>
            </p>
          )}
        </div>

        {/* Display name + tagline share one column so their left edge and
            vertical gap hold at every width. */}
        <div className="hero__intro">
          <div className="hero__name">
            <h1 className="hero__name-text">
              {NAME.split("").map((ch, i) => (
                <span key={i} data-letter className="hero__letter">
                  {ch}
                </span>
              ))}
            </h1>
          </div>

          <p className="hero__tagline">
            Software ventures &amp; craft: agentic systems, markets and the open web.
          </p>
        </div>

        {/* Italic accent initials */}
        <div className="hero__mark">
          <div className="hero__mark-text">C.A</div>
        </div>

        {/* Hairline footer strip: the scene switcher on the left, the scroll
            cue on the right. */}
        <footer ref={footerRef} className="hero__strip">
          <span className={`hero__progress${loading ? " is-on" : ""}`} aria-hidden="true" />
          <nav className="hero__scene" aria-label="Scenes" data-no-orbit>
            <button
              type="button"
              className="hero__scene-btn"
              onClick={() => step(-1)}
              onPointerEnter={() => preloadScene(SHEETS[(sheet + SHEETS.length - 1) % SHEETS.length].id)}
              aria-label="Previous scene"
              title="Previous scene (←)"
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
            <span key={cur.id} className="hero__scene-now" data-dir={dir} aria-live="polite">
              <span className="hero__scene-no">
                {pad(sheet + 1)}/{pad(SHEETS.length)}
              </span>
              <span className="hero__scene-name">{cur.name}</span>
            </span>
            <button
              type="button"
              className="hero__scene-btn"
              onClick={() => step(1)}
              onPointerEnter={() => preloadScene(SHEETS[(sheet + 1) % SHEETS.length].id)}
              aria-label="Next scene"
              title="Next scene (→)"
            >
              <ChevronRight size={14} aria-hidden="true" />
            </button>
            <span className="hero__scene-hint">{noGl ? "Still frame · WebGL unavailable" : (cur.hint ?? DEFAULT_HINT)}</span>
          </nav>
          <span className="hero__cue" aria-hidden="true">
            Scroll <i>&darr;</i>
          </span>
        </footer>
      </div>

    </div>
  );
};

export default CartographicHero;
