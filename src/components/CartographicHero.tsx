import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { isTyping } from "@/theme/keymap";
import { pickHomeScene, sheetIndex, SHEETS, stillUrl } from "@/hero/sheets";
import { readStored, useHalftone, writeStored } from "@/theme/accent";
import { useHeroStage } from "@/hero/useHeroStage";
import { preloadScene } from "@/hero/preload";
import SceneStrip from "./SceneStrip";

/**
 * Home hero: a flat block of the theme colour and a live scene, parted by one
 * slanted cut, with the name set across both. The scene is the PS1 renderer
 * (see useHeroStage), or its print with the halftone filter on. Each page load
 * shows a random scene (never the previous visit's); the arrows in the strip
 * (or ← / → while it is on screen) step through them, the slats beside them
 * jump, `s` finds one by keyword (see SceneStrip), and /?scene=<id> lands
 * on a given one. The scene's still covers the stage until its first live
 * frame is drawn, and stays for good without WebGL.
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
  /** Whether the still hides the canvas, so the engine can skip its dissolve behind it. */
  const covered = useRef(false);
  const { canvasRef, cipherCanvasRef, stageRef, engineRef, noGl, egg, cipherOn, shown } = useHeroStage(sheet, covered);
  const halftone = useHalftone();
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
  // Until its picture is in, a new still would be a blank sheet of the theme
  // colour, so the old scene stays. The first one has no old scene to keep.
  const stillKey = `${cur.id}${halftone}`;
  const firstStill = useRef(stillKey);
  const [stillIn, setStillIn] = useState("");
  const stillUp = !live && cover && (stillIn === stillKey || firstStill.current === stillKey);
  covered.current = stillUp && !cipherOn;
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

  const pick = useCallback(
    (i: number) => {
      if (i === homeScene) return;
      setDir(i > (homeScene ?? 0) ? 1 : -1);
      go(i);
    },
    [go],
  );

  // Reaching for an arrow starts fetching the scene behind it.
  const warmAt = useCallback((i: number) => preloadScene(SHEETS[i].id, halftone), [halftone]);
  const warm = (d: 1 | -1) => warmAt((sheet + d + SHEETS.length) % SHEETS.length);

  // ← / → step between scenes; Shift+arrows orbit, + / - dolly, 0 resets the
  // camera (while the stage is on screen).
  useEffect(() => {
    const STEP = 0.18;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isTyping(e.target)) return;
      const stage = stageRef.current;
      const r = stage?.getBoundingClientRect();
      if (!stage || !r || r.bottom < window.innerHeight * 0.4 || r.top > window.innerHeight * 0.6) return;
      // Plain arrows belong to whatever has focus (nav, player, familiar) unless that is the page, the stage or its strip.
      const free = document.activeElement === document.body || stage.contains(document.activeElement) || Boolean(document.activeElement?.closest(".hero__strip"));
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
      <div className="hero__frame">
        <div className="hero__field">
          <h1 className="hero__name">{NAME}</h1>
          <p className="hero__tagline">
            Software ventures &amp; craft: agentic systems, markets and the open web.
          </p>
        </div>

        <div className="hero__slit" />

        <div className="hero__pic">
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
                key={stillKey}
                className={`hero__still${stillUp ? "" : " is-gone"}`}
                data-dir={dir}
                src={stillUrl(cur.id, halftone)}
                onLoad={() => setStillIn(stillKey)}
                alt=""
                aria-hidden="true"
                decoding="async"
              />
            )}
            <div className={`hero__loading${loading ? " is-on" : ""}`} aria-hidden="true" />
          </div>
          {/* The name again, in paper, where it crosses the picture. */}
          <p className="hero__name" aria-hidden="true">{NAME}</p>
          <p className="hero__mark" aria-hidden="true">C.A</p>
          <div className="hero__egg" role="status" aria-live="polite">
            {egg && (
              <p key={egg.key} className={egg.fresh ? "is-new" : undefined}>
                <small>
                  {egg.fresh ? "FOUND" : "AGAIN"} {String(egg.n).padStart(2, "0")}/{String(egg.total).padStart(2, "0")}
                </small>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* The scene switcher on the left, the scroll cue on the right. */}
      <footer className="hero__strip">
        <span className={`hero__progress${loading ? " is-on" : ""}`} aria-hidden="true" />
        <nav className="hero__scene" aria-label="Scenes" data-no-orbit>
          <button
            type="button"
            className="hero__scene-btn"
            onClick={() => step(-1)}
            onPointerEnter={() => warm(-1)}
            onFocus={() => warm(-1)}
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
            onPointerEnter={() => warm(1)}
            onFocus={() => warm(1)}
            aria-label="Next scene"
            title="Next scene (→)"
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </nav>
        <SceneStrip
          sheet={sheet}
          hint={noGl ? "Still frame · WebGL unavailable" : (cur.hint ?? DEFAULT_HINT)}
          stageRef={stageRef}
          onPick={pick}
          onWarm={warmAt}
        />
        <span className="hero__cue" aria-hidden="true">
          Scroll <i>&darr;</i>
        </span>
      </footer>
    </div>
  );
};

export default CartographicHero;
