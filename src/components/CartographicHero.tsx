import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isTyping } from "@/theme/keymap";
import { pickHomeScene, posterUrl, sheetIndex, SHEETS } from "@/hero/sheets";
import { readStored, usePageInk, writeStored } from "@/theme/ink";
import { IconNext, IconPrev } from "@/components/icons";
import { useHeroStage } from "@/hero/useHeroStage";
import { preloadScene } from "@/hero/preload";

/**
 * Home hero: a colour field and a scene, parted by one slanted cut, with the
 * name set across both. The scene is rendered live and printed in black over
 * the page's ink (see useHeroStage). Each page load shows a random scene
 * (never the previous visit's); the arrows (or ← / → while it is on screen)
 * step through them and the page takes each scene's ink. /?scene=<id> lands on
 * a given one. The scene's still covers the stage until its first live frame
 * is drawn, and stays for good without WebGL.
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
  const cur = SHEETS[sheet];
  usePageInk(cur.ink);
  // The still stays up until the live scene is on the canvas (or for good, without WebGL).
  const live = cipherOn || shown === sheet;
  /** Which way the last step went, for the still's wipe (0: arrived by link). */
  const [dir, setDir] = useState<1 | -1 | 0>(0);
  // The still only covers the stage when the scene is slow to arrive: a scene
  // the engine already has goes live within a frame or two and wipes itself in.
  const [cover, setCover] = useState(true);
  const firstSheet = useRef(true);
  useEffect(() => {
    if (firstSheet.current) return void (firstSheet.current = false);
    setCover(false);
    const t = window.setTimeout(() => setCover(true), 140);
    return () => window.clearTimeout(t);
  }, [sheet]);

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

  const hint = noGl ? "Still frame · WebGL unavailable" : (cur.hint ?? DEFAULT_HINT);
  return (
    <header className={`hero${noGl ? " hero--no-gl" : ""}`}>
      <div className="side field">
        <p className="name" aria-hidden="true">
          {NAME}
        </p>
      </div>
      <div className="slit" />
      <div className="pic print">
        <div ref={stageRef} className="stage" title={hint}>
          <canvas ref={canvasRef} className="stage__gl" role="img" aria-label={cur.aria} />
          <canvas ref={cipherCanvasRef} className="stage__cipher" hidden={!cipherOn} data-no-orbit aria-hidden="true" />
          {!cipherOn && !live && cover && (
            <img key={cur.id} className="wipe" data-dir={dir} src={posterUrl(cur.id)} alt="" decoding="async" />
          )}
        </div>
        <p className="ca" aria-hidden="true">
          C.A
        </p>
        <p className="name" aria-hidden="true">
          <span className="slam">{NAME}</span>
        </p>
        <div className="hero__egg" role="status" aria-live="polite">
          {egg && (
            <p key={egg.key} className={egg.fresh ? "is-new" : undefined}>
              {egg.fresh ? "Found" : "Again"} {pad(egg.n)}/{pad(egg.total)}
            </p>
          )}
        </div>
      </div>

      <h1 className="sr-only">{NAME}</h1>
      <p className="say t-lede">Software ventures &amp; craft: agentic systems, markets and the open web.</p>
      <nav className="scene" aria-label="Scenes">
        <button
          type="button"
          className="sq"
          onClick={() => step(-1)}
          onPointerEnter={() => preloadScene(SHEETS[(sheet + SHEETS.length - 1) % SHEETS.length].id)}
          aria-label="Previous scene"
          title="Previous scene (←)"
        >
          <IconPrev />
        </button>
        <button
          type="button"
          className="sq"
          onClick={() => step(1)}
          onPointerEnter={() => preloadScene(SHEETS[(sheet + 1) % SHEETS.length].id)}
          aria-label="Next scene"
          title="Next scene (→)"
        >
          <IconNext />
        </button>
        <p aria-live="polite" title={hint}>
          <small>
            {pad(sheet + 1)}/{pad(SHEETS.length)}
          </small>
          {cur.name}
        </p>
      </nav>
    </header>
  );
};

export default CartographicHero;
