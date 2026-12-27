import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { isTyping } from "@/theme/keymap";
import { pickHomeScene, sheetIndex, SHEETS, stillUrl } from "@/hero/sheets";
import { readStored, useHalftone, writeStored } from "@/theme/accent";
import { useHeroStage } from "@/hero/useHeroStage";
import { preloadScene } from "@/hero/preload";
import { PICKER, usePicker } from "@/hero/picker/usePicker";
import SceneIndex from "@/hero/picker/SceneIndex";
import SceneFilm from "@/hero/picker/SceneFilm";
import "@/hero/picker/picker.css";

/**
 * Home hero: a flat block of the theme colour and a live scene, parted by one
 * slanted cut, with the name set across both. The scene is the PS1 renderer
 * (see useHeroStage), or its print with the halftone filter on. Each page load
 * shows a random scene (never the previous visit's); the arrows in the strip
 * (or ← / → while it is on screen) step through them, and /?scene=<id> lands
 * on a given one. `s` opens the scene picker (src/hero/picker). The scene's still covers the stage until its first live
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
    setParams((p) => (p.delete("scene"), p), { replace: true });
  }, [asked, go, setParams]);

  /** The hero fills most of the window, so its keys apply. */
  const onScreen = useCallback(() => {
    const r = stageRef.current?.getBoundingClientRect();
    return Boolean(r && r.bottom >= window.innerHeight * 0.4 && r.top <= window.innerHeight * 0.6);
  }, [stageRef]);
  /** Scene just chosen in the picker: its still holds until the live one is drawn. */
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (i: number) => {
    if (i === sheet) return;
    setPicked(i);
    setDir(0);
    go(i);
  };
  const picker = usePicker({ sheet, pick, onScreen });
  const tried = picker.active ?? (picked === sheet && !live ? picked : null);
  const preview = tried !== null && (tried !== sheet || !live) ? SHEETS[tried] : null;
  covered.current = (stillUp || preview !== null) && !cipherOn;
  // Resting on a scene in the picker fetches the rest of it.
  const { active } = picker;
  useEffect(() => {
    if (active === null) return;
    const t = window.setTimeout(() => preloadScene(SHEETS[active].id, halftone), 160);
    return () => window.clearTimeout(t);
  }, [active, halftone]);
  const label = tried ?? sheet;

  // Reaching for an arrow starts fetching the scene behind it.
  const warm = (d: 1 | -1) => preloadScene(SHEETS[(sheet + d + SHEETS.length) % SHEETS.length].id, halftone);

  // ← / → step between scenes; Shift+arrows orbit, + / - dolly, 0 resets the
  // camera (while the stage is on screen).
  useEffect(() => {
    const STEP = 0.18;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isTyping(e.target)) return;
      const stage = stageRef.current;
      if (!stage || !onScreen()) return;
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
  }, [engineRef, stageRef, step, onScreen]);

  return (
    <div className={`hero${noGl ? " hero--no-gl" : ""}`}>
      <div className="hero__frame">
        <div className={`hero__field${PICKER === "index" && picker.open ? " is-index" : ""}`}>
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
            {preview && (
              <img
                key={preview.id}
                className="hero__still hero__preview"
                src={stillUrl(preview.id, halftone)}
                alt=""
                aria-hidden="true"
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
        {/* Last, so the whole frame's height is there for the names; the picture keeps its own presses. */}
        {PICKER === "index" && picker.open && <SceneIndex p={picker} sheet={sheet} />}
      </div>

      {/* The scene switcher on the left, the scroll cue on the right. */}
      <footer className={`hero__strip hero__strip--${PICKER}`}>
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
          <span key={SHEETS[label].id} className="hero__scene-now" data-dir={dir} aria-live="polite">
            <span className="hero__scene-no">
              {pad(label + 1)}/{pad(SHEETS.length)}
            </span>
            <span className="hero__scene-name">{SHEETS[label].name}</span>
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
          {PICKER === "index" && (
            <>
              <button
                type="button"
                className="hero__find"
                aria-expanded={picker.open}
                aria-label="Find a scene"
                onPointerDown={(e) => picker.open && e.stopPropagation()}
                onClick={picker.open ? picker.close : picker.show}
              >
                <Search size={12} aria-hidden="true" />
                <span>Find a scene</span>
                <kbd>S</kbd>
              </button>
              <span className="hero__scene-hint">{noGl ? "Still frame · WebGL unavailable" : (cur.hint ?? DEFAULT_HINT)}</span>
            </>
          )}
        </nav>
        {PICKER === "film" && <SceneFilm p={picker} sheet={sheet} halftone={halftone} />}
        <span className="hero__cue" aria-hidden="true">
          Scroll <i>&darr;</i>
        </span>
      </footer>
    </div>
  );
};

export default CartographicHero;
