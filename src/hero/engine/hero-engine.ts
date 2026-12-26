/**
 * Hero engine: builds each sheet the first time it is shown, renders only the active one
 * (plus the outgoing one during a dither dissolve) into a quarter-resolution
 * target, then blits through a 15-bit quantize + Bayer dither pass. A scene
 * marked `clean` (Field) skips all of that and is drawn straight to the canvas,
 * or, if it is also `soft`, through a half-res target and a lighter version of the same pass.
 * With the duotone filter on, every scene is instead drawn into one mid-size target and printed as
 * black halftone over the accent (ink-pass.ts).
 *
 * Loaded with a dynamic import from useHeroStage (home hero, /scenes), so three.js stays out of every
 * other route's bundle. Each scene's builder is its own chunk (registry.ts). A switch to a scene
 * that is not built yet keeps drawing the current one while the next is fetched, built and its
 * shaders compiled, then dissolves across. The render loop only runs while there is something
 * to draw: it stops when the hero is offscreen, the tab is hidden, or motion
 * is paused and nothing is dirty.
 */
import * as THREE from "three";
import type { Accent } from "@/theme/accent";
import { createKit, type SceneDef } from "./psx";
import { EGG_TOTAL, SHEETS } from "../sheets";
import type { SceneBuilder } from "./registry";
import { createInkPass } from "./ink-pass";

const POST_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_F = `
uniform sampler2D tA; uniform sampler2D tB; uniform float uMix; uniform vec2 uLow; uniform float uLevels;
uniform float uDither; uniform float uVig; varying vec2 vUv;
float b2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float b4(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a); }
void main(){
  vec2 px = floor(vUv * uLow);
  vec2 uv = (px + 0.5) / uLow;
  vec3 c = texture2D(tA, uv).rgb;
  if (uMix < 1.0) {
    vec2 blk = floor(px / 3.0);
    float n = fract(sin(dot(blk, vec2(12.9898, 78.233))) * 43758.5453);
    float th = mix(b4(blk), n, 0.55);
    c = mix(texture2D(tB, uv).rgb, c, step(th, uMix * 1.02 - 0.01));
  }
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * uVig;
  c = floor(c * uLevels + 0.5 + (b4(px) - 0.5) * uDither) / uLevels;
  gl_FragColor = vec4(c, 1.0);
}`;

/** Scenes are always lit the same way before they are printed, so a print looks alike in every colour. */
const PRINT_LIGHT = { hex: "#bcc77c", deep: "#5d7a3a", fog: "#3b4c4b", zen: "#0f171b" };
/** A new print wipes across in hard steps. */
const WIPE_STEPS = 5;

export interface HeroEngineOptions {
  canvas: HTMLCanvasElement;
  host: HTMLElement;
  /** Optional: landmark labels are skipped when omitted. */
  labelLayer?: HTMLElement | null;
  readKeys: HTMLElement[];
  readVals: HTMLElement[];
  compass: SVGGElement | null;
  accent: Accent;
  sheet: number;
  /** Builder for `sheet`, already loaded, so the first frame needs no wait. */
  initial: SceneBuilder;
  /** Fetches the builder of any other sheet. */
  load: (id: (typeof SHEETS)[number]["id"]) => Promise<SceneBuilder>;
  /** A sheet's first frame has been drawn (after a switch, or on start). */
  onShown?: (sheet: number) => void;
  motion: boolean;
  psx: boolean;
  duotone: boolean;
  reducedMotion: boolean;
  onContextLost: () => void;
  /** A tap landed on a hidden egg. `total` counts the eggs across every scene. */
  onEgg?: (egg: { id: string; total: number }) => void;
}

export interface HeroEngine {
  setAccent: (a: Accent) => void;
  setSheet: (i: number) => void;
  setPsx: (on: boolean) => void;
  setDuotone: (on: boolean) => void;
  setMotion: (on: boolean) => void;
  /** Step the camera: yaw/pitch in radians, zoom as a multiplier (>1 = closer). */
  nudge: (yaw: number, pitch: number, zoom?: number) => void;
  /** Ease the camera back to the scene's own path. */
  resetView: () => void;
  dispose: () => void;
}

export function createHeroEngine(o: HeroEngineOptions): HeroEngine {
  const { canvas, host } = o;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "low-power" });
  // Match r128 behaviour: no output conversion (built-in materials like the motes' PointsMaterial).
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

  const kit = createKit(o.accent);
  const { U } = kit;
  /* A scene is built the first time it is shown and kept. Nothing is built in the
     background: the heavy builders (Rift, Beach) hold the main thread for a few
     hundred ms, which read as a freeze when it landed mid-view. */
  const built: (SceneDef | undefined)[] = new Array(SHEETS.length);
  let accent = o.accent;
  let duo = o.duotone;
  const light = () => (duo ? PRINT_LIGHT : accent);
  let dead = false;
  const fitCam = (s: SceneDef) => {
    s.cam.aspect = cssW / cssH;
    s.cam.fov = s.cam.aspect < 1 ? s.fov[1] : s.fov[0];
    s.cam.updateProjectionMatrix();
  };
  const make = (i: number, build: SceneBuilder) => {
    kit.reseed(SHEETS[i].id);
    const s = build(kit);
    s.moteMat?.color.set(light().hex);
    built[i] = s;
    fitCam(s);
    if (import.meta.env.DEV && (s.eggs?.length ?? 0) !== (SHEETS[i].eggs ?? 0))
      console.warn(`sheets.ts lists ${SHEETS[i].eggs ?? 0} eggs for ${SHEETS[i].id}; the scene has ${s.eggs?.length ?? 0}`);
    return s;
  };
  /** Only ever called for a built sheet: `cur` and `prev` are always built. */
  const scene = (i: number): SceneDef => built[i]!;
  const builtScenes = () => built.filter((s): s is SceneDef => Boolean(s));
  /* Fetch, build, then compile the shaders off the draw path (parallel where the
     driver allows), so the first frame of the new scene does not stall. The wait
     before the build lets the page paint whatever it shows meanwhile. */
  const preparing = new Map<number, Promise<void>>();
  const afterPaint = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const prepare = (i: number): Promise<void> => {
    if (built[i]) return Promise.resolve();
    let p = preparing.get(i);
    if (!p) {
      p = (async () => {
        const build = await o.load(SHEETS[i].id);
        if (dead || built[i]) return;
        await afterPaint();
        if (dead || built[i]) return;
        const s = make(i, build);
        try {
          await renderer.compileAsync(s.scene, s.cam);
        } catch {
          /* compiled on first draw instead */
        }
      })();
      p.finally(() => preparing.delete(i)).catch(() => {});
      preparing.set(i, p);
    }
    return p;
  };

  /* ---- post: two low-res targets, dissolve + dither/quantize blit ---- */
  const rtOpt = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false };
  const rtA = new THREE.WebGLRenderTarget(320, 180, rtOpt);
  const rtB = new THREE.WebGLRenderTarget(320, 180, rtOpt);
  const postMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tA: { value: rtA.texture }, tB: { value: rtB.texture }, uMix: { value: 1 },
      uLow: { value: new THREE.Vector2(320, 180) }, uLevels: { value: 31.0 }, uDither: { value: 1 }, uVig: { value: 0.55 },
    },
    vertexShader: POST_V,
    fragmentShader: POST_F,
  });
  /* A soft scene's pass: half-res target, twice the colour levels, half the dither, a faint vignette. */
  const rtS = new THREE.WebGLRenderTarget(2, 2, rtOpt);
  const softMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tA: { value: rtS.texture }, tB: { value: rtS.texture }, uMix: { value: 1 },
      uLow: { value: new THREE.Vector2(2, 2) }, uLevels: { value: 63.0 }, uDither: { value: 0.5 }, uVig: { value: 0.2 },
    },
    vertexShader: POST_V,
    fragmentShader: POST_F,
  });
  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
  quad.frustumCulled = false;
  postScene.add(quad);

  /** Built the first time the filter is switched on. */
  let ink: ReturnType<typeof createInkPass> | null = null;

  /* ---- state ---- */
  let motion = o.motion;
  let psxOn = o.psx;
  let cur = Math.max(0, Math.min(SHEETS.length - 1, o.sheet));
  let prev = cur;
  /** Sheet asked for most recently; differs from `cur` while it is being prepared. */
  let want = cur;
  /** Sheet whose first frame is still to be reported. */
  let announce = cur;
  let mixT = 1;
  let t = 18;
  let last = performance.now();
  let dirty = true;
  let visible = true;
  let frameN = 0;
  let raf = 0;
  let tpx = 0, tpy = 0;
  // Manual camera: targets are set by input, kit.view eases toward them.
  const view = kit.view;
  let yawT = 0, pitchT = 0, zoomT = 1, panXT = 0, panZT = 0;
  let yawV = 0, pitchV = 0;
  let drag: { id: number; x: number; y: number; sx: number; sy: number; own: boolean; pan: boolean } | null = null;
  // Fingers down on the stage; two of them make a pinch (spread zooms, the midpoint orbits).
  const touches = new Map<number, { x: number; y: number }>();
  let pinch: { d: number; mx: number; my: number; a: number; n: number } | null = null;
  // After a pinch, the finger left behind does nothing until it lifts, so the view doesn't jump.
  let pinchHold = false;
  const clampView = () => {
    const lim = scene(cur).limits;
    if (lim.yaw !== undefined) yawT = Math.max(-lim.yaw, Math.min(lim.yaw, yawT));
    pitchT = Math.max(lim.pitch[0], Math.min(lim.pitch[1], pitchT));
    zoomT = Math.max(lim.zoom[0], Math.min(lim.zoom[1], zoomT));
    const reach = scene(cur).freeCam?.pan ?? 0, off = Math.hypot(panXT, panZT);
    if (off > reach) { panXT *= reach / (off || 1); panZT *= reach / (off || 1); }
  };
  /** Slide a free camera's target so the ground follows a drag of (dx, dy) CSS px. */
  const panBy = (dx: number, dy: number) => {
    const c = scene(cur).cam, m = c.matrixWorld.elements;
    const rl = Math.hypot(m[0], m[2]) || 1, rx = m[0] / rl, rz = m[2] / rl;
    const dist = Math.hypot(c.position.x - view.panX, c.position.y, c.position.z - view.panZ);
    const wpp = (2 * dist * Math.tan((c.fov * Math.PI) / 360)) / cssH;
    // A low camera stretches a pixel along the ground: m[9] is the sine of its elevation.
    const fy = (dy * wpp) / Math.max(0.3, m[9]);
    panXT += -dx * wpp * rx + fy * rz;
    panZT += -dx * wpp * rz - fy * rx;
  };
  const viewSettled = () =>
    !drag && !pinch && Math.abs(yawV) < 1e-4 && Math.abs(pitchV) < 1e-4 &&
    Math.abs(yawT - view.yaw) < 5e-4 && Math.abs(pitchT - view.pitch) < 5e-4 && Math.abs(zoomT - view.zoom) < 5e-4 &&
    Math.abs(panXT - view.panX) < 5e-3 && Math.abs(panZT - view.panZ) < 5e-3;
  let cssW = 1, cssH = 1, lw = 320, lh = 180;
  const tmp = new THREE.Vector3();
  // Pointer → world ray for scenes that take input; the scene turns it into a point on its own relief.
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ptr = { x: 0, y: 0, in: false, moved: false };
  const setPtr = (e: PointerEvent, moved: boolean) => {
    const r = host.getBoundingClientRect();
    ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    ptr.in = true;
    if (moved) ptr.moved = true;
  };
  const aimScene = (sc: SceneDef) => {
    if (!sc.pointer) return;
    if (ptr.in) {
      ndc.set(ptr.x, ptr.y);
      sc.cam.updateMatrixWorld();
      raycaster.setFromCamera(ndc, sc.cam);
    }
    sc.pointer.aim(ptr.in ? raycaster.ray : null, ptr.moved);
    ptr.moved = false;
  };

  /* ---- easter eggs: the nearest hidden target to a tap, within its screen radius ---- */
  const tryEgg = (e: PointerEvent) => {
    const sc = scene(cur);
    if (!sc.eggs?.length) return false;
    const r = host.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    sc.cam.updateMatrixWorld();
    let best: (typeof sc.eggs)[number] | null = null, bd = Infinity;
    for (const g of sc.eggs) {
      g.at(tmp);
      tmp.project(sc.cam);
      if (tmp.z > 1) continue;
      const d = Math.hypot(((tmp.x + 1) / 2) * r.width - mx, ((1 - tmp.y) / 2) * r.height - my);
      if (d <= (g.r ?? 30) && d < bd) { best = g; bd = d; }
    }
    if (!best) return false;
    best.fire(t);
    o.onEgg?.({ id: best.id, total: EGG_TOTAL });
    dirty = true;
    kick();
    return true;
  };

  /* ---- pinned labels ---- */
  let activeLabels: { l: SceneDef["labels"][number]; el: HTMLDivElement; em: HTMLElement }[] = [];
  const buildLabels = (sc: SceneDef) => {
    if (!o.labelLayer) return;
    const layer = o.labelLayer;
    layer.replaceChildren();
    activeLabels = sc.labels.map((l) => {
      const el = document.createElement("div");
      el.className = "lbl";
      const span = document.createElement("span");
      span.append(`${l.name} `);
      const em = document.createElement("em");
      em.textContent = l.sub;
      span.append(em);
      el.append(span);
      layer.append(el);
      return { l, el, em };
    });
  };
  const placeLabels = (sc: SceneDef) => {
    for (const L of activeLabels) {
      L.l.at(tmp);
      tmp.project(sc.cam);
      const vis = tmp.z < 1 && tmp.x > -0.95 && tmp.x < 0.8 && tmp.y > -0.25 && tmp.y < 0.85;
      L.el.style.opacity = vis ? "1" : "0";
      if (vis) L.el.style.transform = `translate(${Math.round(((tmp.x + 1) / 2) * cssW)}px,${Math.round(((1 - tmp.y) / 2) * cssH)}px)`;
      if (L.l.sub2 && (frameN % 10 === 0 || !L.em.textContent)) L.em.textContent = L.l.sub2();
    }
  };
  const readouts = (sc: SceneDef) => {
    const r = sc.readout();
    for (let i = 0; i < 5; i++) {
      if (o.readKeys[i]) o.readKeys[i].textContent = r[i][0];
      if (o.readVals[i]) o.readVals[i].textContent = r[i][1];
    }
    o.compass?.setAttribute("transform", `rotate(${(-kit.bearing(sc.cam)).toFixed(1)})`);
  };

  /* ---- sizing ---- */
  const setSnap = () => {
    // A print holds its line work still, so vertices are not snapped.
    if (psxOn && !duo) U.uSnap.value.set(lw * 0.5, lh * 0.5);
    else U.uSnap.value.set(1e5, 1e5);
  };
  /* A clean scene shades every pixel of the drawing buffer itself, so its buffer is capped
     lower than the 2x the low-res scenes blit at, and drops a step while frames run long. */
  const CLEAN_RATIO = [1.5, 1.25, 1];
  let ratioStep = 0, slow = 0, lastLoop = 0, lastDraw = 0;
  const softOn = (sc: SceneDef) => psxOn && Boolean(sc.clean && sc.soft);
  const wantRatio = () => {
    const dpr = window.devicePixelRatio || 1, sc = scene(cur);
    if (duo) return Math.min(dpr, 2);
    // The soft frame is already coarse: blit it at 1x and let the pixelated canvas scale it up.
    if (softOn(sc)) return 1;
    return sc.clean ? Math.min(dpr, CLEAN_RATIO[ratioStep]) : Math.min(dpr, 2);
  };
  const sizeSoft = () => {
    const f = scene(cur).soft ?? 0.5;
    const w = Math.max(1, Math.round(cssW * f)), h = Math.max(1, Math.round(cssH * f));
    rtS.setSize(w, h);
    softMat.uniforms.uLow.value.set(w, h);
  };
  let iw = 320, ih = 180;
  /* A print is drawn at about 0.6 of the stage: it smooths and thresholds the frame anyway. */
  const sizeInk = () => {
    if (!duo) return;
    ink ??= createInkPass(renderer);
    iw = Math.round(Math.max(Math.min(cssW, 340), Math.min(820, cssW * 0.6)) * (SHEETS[cur].res ?? 1));
    ih = Math.max(120, Math.round((iw * cssH) / cssW));
    ink.resize(iw, ih, cssW, cssH);
    ink.setPaper(accent.hex);
  };
  const resize = () => {
    cssW = Math.max(1, host.clientWidth);
    cssH = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(wantRatio());
    renderer.setSize(cssW, cssH, false);
    builtScenes().forEach(fitCam);
    lw = Math.max(200, Math.min(360, Math.round(cssW / 3.6)));
    lh = Math.max(120, Math.round((lw * cssH) / cssW));
    rtA.setSize(lw, lh);
    rtB.setSize(lw, lh);
    postMat.uniforms.uLow.value.set(lw, lh);
    sizeSoft();
    sizeInk();
    setSnap();
    dirty = true;
    kick();
  };

  /* ---- render loop ---- */
  const apply = (sc: SceneDef) => {
    U.uFogNear.value = sc.fog[0];
    U.uFogFar.value = sc.fog[1];
  };
  /** Draws sheet `i` into the print's target, between `x0` and `x1` of its width. */
  const drawForPrint = (i: number, x0: number, x1: number) => {
    if (!ink) return;
    apply(scene(i));
    ink.target.scissorTest = x0 > 0 || x1 < 1;
    const a = Math.round(x0 * iw), b = Math.round(x1 * iw);
    ink.target.scissor.set(a, 0, b - a, ih);
    renderer.setRenderTarget(ink.target);
    renderer.render(scene(i).scene, scene(i).cam);
  };
  const render = () => {
    const sc = scene(cur);
    if (duo && ink) {
      const split = mixT >= 1 ? 1 : (Math.floor(mixT * WIPE_STEPS) + 1) / (WIPE_STEPS + 1);
      if (split < 1) drawForPrint(prev, split, 1);
      drawForPrint(cur, 0, split);
      ink.print(SHEETS[cur].print, SHEETS[prev].print, split);
    } else if (psxOn && !sc.clean) {
      if (mixT < 1) {
        const ps = scene(prev);
        apply(ps);
        renderer.setRenderTarget(rtB);
        renderer.render(ps.scene, ps.cam);
      }
      apply(sc);
      renderer.setRenderTarget(rtA);
      renderer.render(sc.scene, sc.cam);
      postMat.uniforms.uMix.value = mixT;
      quad.material = postMat;
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
    } else if (softOn(sc)) {
      apply(sc);
      renderer.setRenderTarget(rtS);
      renderer.render(sc.scene, sc.cam);
      quad.material = softMat;
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
    } else {
      apply(sc);
      renderer.setRenderTarget(null);
      renderer.render(sc.scene, sc.cam);
    }
  };
  const wants = () => visible && !document.hidden && (motion || dirty || mixT < 1 || !viewSettled() || Boolean(scene(cur).pointer?.busy()));
  function loop(now: number) {
    raf = 0;
    const sc0 = scene(cur), gap = now - lastLoop;
    lastLoop = now;
    // With only ambient motion to show, a scene may ask for a lower frame rate.
    if (sc0.idleFps && motion && !dirty && mixT >= 1 && viewSettled() && !sc0.pointer?.busy() && now - lastDraw < 1000 / sc0.idleFps - 3) {
      raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    // Frames arriving under ~40 a second for a while: a clean scene gives up some resolution.
    if (!duo && sc0.clean && !softOn(sc0) && ratioStep < CLEAN_RATIO.length - 1 && gap < 250) {
      slow = gap > 25 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 30 && wantRatio() > CLEAN_RATIO[ratioStep + 1]) {
        ratioStep++;
        slow = 0;
        renderer.setPixelRatio(wantRatio());
        renderer.setSize(cssW, cssH, false);
      }
    }
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    if (motion) t += dt;
    if (mixT < 1) mixT = Math.min(1, mixT + dt / 0.7);
    kit.view.px += (tpx - kit.view.px) * 0.05;
    kit.view.py += (tpy - kit.view.py) * 0.05;
    if (!drag && !pinch && (yawV || pitchV)) {
      // Release inertia, frame-rate independent.
      yawT += yawV;
      pitchT += pitchV;
      const decay = Math.pow(0.9, dt * 60);
      yawV = Math.abs(yawV * decay) < 1e-4 ? 0 : yawV * decay;
      pitchV = Math.abs(pitchV * decay) < 1e-4 ? 0 : pitchV * decay;
    }
    clampView();
    const ease = 1 - Math.pow(1 - 0.16, dt * 60);
    view.yaw += (yawT - view.yaw) * ease;
    view.pitch += (pitchT - view.pitch) * ease;
    view.zoom += (zoomT - view.zoom) * ease;
    view.panX += (panXT - view.panX) * ease;
    view.panZ += (panZT - view.panZ) * ease;
    U.uTime.value = t;
    aimScene(scene(cur));
    scene(cur).update(t);
    if (mixT < 1) scene(prev).update(t);
    render();
    if (announce === cur) {
      announce = -1;
      o.onShown?.(cur);
    }
    placeLabels(scene(cur));
    if (frameN++ % 6 === 0 || dirty) readouts(scene(cur));
    dirty = false;
    if (wants()) raf = requestAnimationFrame(loop);
  }
  function kick() {
    if (raf || !wants()) return;
    last = lastLoop = performance.now();
    raf = requestAnimationFrame(loop);
  }

  /* ---- observers ---- */
  const onPointer = (e: PointerEvent) => {
    if (scene(cur).pointer) {
      // Touch only reports while a finger is down on the stage; the mouse hovers.
      if (e.pointerType === "touch" ? drag?.own : !interactive(e.target)) setPtr(e, true);
      else ptr.in = false;
      // A scene that names a hover cursor gets it from the ray as it is now, unless a drag is under way.
      const sc = scene(cur);
      if (sc.cursor && !drag && e.pointerType !== "touch") {
        aimScene(sc);
        host.style.cursor = ptr.in ? sc.cursor() : "";
      }
      dirty = true;
      kick();
    }
    if (!motion || drag || pinch) return;
    const r = host.getBoundingClientRect();
    tpx = (e.clientX - r.left) / r.width - 0.5;
    tpy = (e.clientY - r.top) / r.height - 0.5;
  };
  /* Drag to orbit. Vertical pans stay with the page on touch (touch-action:
     pan-y), so a sideways swipe turns the scene and an up/down swipe scrolls. */
  const RAD_PER_PX = 0.0065;
  const interactive = (el: EventTarget | null) => el instanceof Element && el.closest("button, a, input, kbd, [data-no-orbit]");
  const pinchSpan = () => {
    const all = [...touches.values()], [a, b] = all, n = all.length;
    // Span and twist come from the first two fingers; the centre is of every finger down.
    return {
      d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x), n,
      mx: all.reduce((q, t) => q + t.x, 0) / n, my: all.reduce((q, t) => q + t.y, 0) / n,
    };
  };
  const startPinch = () => {
    // A second finger turns whatever the first was doing into a pinch.
    if (drag?.own) scene(cur).pointer?.release(false);
    if (drag?.own) ptr.in = false;
    drag = null;
    yawV = pitchV = 0;
    pinch = pinchSpan();
    host.classList.add("is-dragging");
    dirty = true;
    kick();
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === "touch") {
      if (interactive(e.target)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size > 1) {
        host.setPointerCapture(e.pointerId);
        if (touches.size === 2) startPinch();
        else if (pinch) pinch = pinchSpan();
        return;
      }
      if (pinchHold) return;
    }
    // Plain drags orbit in every scene. A scene with a pointer bridge gets Shift+drag
    // (the drag is its own) and taps; right-drag orbits there too.
    // A free-camera scene turns that round: the plain drag is its own, Shift/Alt+drag and
    // right-drag orbit, and the middle button pans.
    const sc = scene(cur), free = Boolean(sc.freeCam);
    const rc = e.button === 2 && Boolean(sc.pointer);
    const pan = free && e.button === 1;
    if ((e.button !== 0 && !rc && !pan) || !e.isPrimary || interactive(e.target)) return;
    const mod = e.shiftKey || e.altKey;
    let own = Boolean(sc.pointer) && !rc && !pan && (free ? !mod : e.shiftKey);
    // A plain press may also pick something up: the scene's `grab` is asked once the ray is aimed,
    // and a yes makes the drag its own, so the camera stays put.
    if (!own && sc.pointer?.grab && !rc && !pan && !free && e.button === 0) {
      setPtr(e, false);
      aimScene(sc);
      own = sc.pointer.grab();
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, own, pan };
    yawV = pitchV = 0;
    tpx = tpy = 0;
    if (own) {
      setPtr(e, false);
      aimScene(sc);
      sc.pointer!.press();
      if (sc.cursor) host.style.cursor = "";
    }
    host.setPointerCapture(e.pointerId);
    host.classList.add("is-dragging");
    kick();
  };
  const onDragMove = (e: PointerEvent) => {
    const tp = e.pointerType === "touch" ? touches.get(e.pointerId) : undefined;
    if (tp) { tp.x = e.clientX; tp.y = e.clientY; }
    if (pinch) {
      if (!tp) return;
      const n = pinchSpan();
      const k = RAD_PER_PX / Math.sqrt(zoomT);
      if (n.n !== pinch.n) {
        // A finger joined or left: start again from here.
      } else if (scene(cur).freeCam && n.n === 2) {
        // Free camera: two fingers pan, twist and pinch.
        zoomT *= n.d / pinch.d;
        let da = n.a - pinch.a;
        if (da > Math.PI) da -= Math.PI * 2;
        else if (da < -Math.PI) da += Math.PI * 2;
        yawT -= da;
        panBy(n.mx - pinch.mx, n.my - pinch.my);
      } else {
        if (n.n === 2) zoomT *= n.d / pinch.d;
        // Fingers moving together orbit, so a touch screen can tilt as well as turn.
        yawT += (n.mx - pinch.mx) * k;
        pitchT += (n.my - pinch.my) * k;
      }
      pinch = n;
      clampView();
      dirty = true;
      kick();
      return;
    }
    if (!drag || e.pointerId !== drag.id || drag.own) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.pan) {
      panBy(dx, dy);
      clampView();
      dirty = true;
      kick();
      return;
    }
    // Closer in = finer steering.
    const k = RAD_PER_PX / Math.sqrt(zoomT);
    yawT += dx * k;
    pitchT += dy * k;
    yawV = dx * k * 0.6;
    pitchV = dy * k * 0.6;
    clampView();
    dirty = true;
    kick();
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerType === "touch" && touches.delete(e.pointerId)) {
      if (pinch || pinchHold) {
        if (touches.size < 2) pinch = null;
        if (touches.size >= 2) pinch = pinchSpan();
        pinchHold = touches.size > 0;
        if (!pinch) host.classList.remove("is-dragging");
        if (host.hasPointerCapture(e.pointerId)) host.releasePointerCapture(e.pointerId);
        kick();
        return;
      }
    }
    if (!drag || e.pointerId !== drag.id) return;
    const tap = e.type === "pointerup" && e.button === 0 && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8;
    const egg = tap && tryEgg(e);
    if (tap && !egg && !drag.own && scene(cur).pointer) {
      // An orbiting scene still takes a tap as a press at the pointer.
      const sc = scene(cur);
      setPtr(e, false);
      aimScene(sc);
      sc.pointer!.press();
      sc.pointer!.release(true);
      if (e.pointerType === "touch") ptr.in = false;
      dirty = true;
    }
    if (drag.own) {
      const sc = scene(cur), up = e.type === "pointerup";
      if (up) { setPtr(e, false); aimScene(sc); }
      sc.pointer?.release(up && !egg && tap);
      if (e.pointerType === "touch") ptr.in = false;
      dirty = true;
    }
    drag = null;
    host.classList.remove("is-dragging");
    if (host.hasPointerCapture(e.pointerId)) host.releasePointerCapture(e.pointerId);
    kick();
  };
  /* touch-action: pan-y hands vertical swipes to the page, and Safari can still start a
     page zoom or scroll on a two-finger gesture. Cancelling touches while two or more
     fingers are down keeps the pinch on the stage; one finger still scrolls, unless it carries a grabbed object. */
  const onTouch = (e: TouchEvent) => {
    // A finger carrying something the scene grabbed stays on the stage as well.
    const carrying = Boolean(drag?.own && scene(cur).pointer?.grab);
    if ((e.touches.length > 1 || carrying) && e.cancelable && !interactive(e.target)) e.preventDefault();
  };
  const onGesture = (e: Event) => e.preventDefault();
  // The middle button pans a free camera, so it must not start the browser's autoscroll.
  const onMouseDown = (e: MouseEvent) => {
    if (e.button === 1 && scene(cur).freeCam && !interactive(e.target)) e.preventDefault();
  };
  // Ctrl/⌘ + wheel (also what a trackpad pinch sends) zooms; a plain wheel scrolls the page.
  const onWheel = (e: WheelEvent) => {
    // A free-camera scene also zooms on a plain wheel where the page gives it every gesture (/scenes).
    const plain = Boolean(scene(cur).freeCam) && getComputedStyle(host).touchAction === "none";
    if (!(e.ctrlKey || e.metaKey || plain) || interactive(e.target)) return;
    e.preventDefault();
    // Lenis smooth-scrolls from a window wheel listener that ignores defaultPrevented.
    e.stopPropagation();
    zoomT *= Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.04 : 0.0022));
    clampView();
    dirty = true;
    kick();
  };
  const onDouble = (e: MouseEvent) => {
    if (interactive(e.target)) return;
    api.resetView();
  };
  const onVisibility = () => {
    if (!document.hidden) { dirty = true; kick(); }
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    visible = false;
    o.onContextLost();
  };
  host.addEventListener("pointermove", onPointer);
  const onLeave = () => {
    ptr.in = false;
    if (scene(cur).cursor && !drag) host.style.cursor = "";
    dirty = true;
    kick();
  };
  host.addEventListener("pointerleave", onLeave);
  const onContext = (e: MouseEvent) => {
    if (scene(cur).pointer && !interactive(e.target)) e.preventDefault();
  };
  host.addEventListener("contextmenu", onContext);
  host.addEventListener("pointerdown", onDown);
  host.addEventListener("mousedown", onMouseDown);
  host.addEventListener("pointermove", onDragMove);
  host.addEventListener("pointerup", onUp);
  host.addEventListener("pointercancel", onUp);
  host.addEventListener("wheel", onWheel, { passive: false });
  host.addEventListener("touchstart", onTouch, { passive: false });
  host.addEventListener("touchmove", onTouch, { passive: false });
  host.addEventListener("gesturestart", onGesture);
  host.addEventListener("dblclick", onDouble);
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost);
  const io = new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    if (visible) { dirty = true; kick(); }
  });
  io.observe(host);
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // The stylesheet upscales the canvas with nearest-neighbour; a clean scene wants it smooth.
  make(cur, o.initial);

  function setCrisp() {
    canvas.style.imageRendering = duo || (scene(cur).clean && !softOn(scene(cur))) ? "auto" : "";
    // A free-camera scene draws with the plain drag, so the grab hand would mislead.
    host.style.cursor = scene(cur).freeCam ? "crosshair" : "";
  }
  setCrisp();
  buildLabels(scene(cur));
  resize();

  /** Points the shared uniforms at the light in use: the theme's, or the print's fixed one. */
  const relight = () => {
    const l = light();
    U.uAccent.value.set(l.hex);
    U.uAccent2.value.set(l.deep);
    U.uFogColor.value.set(l.fog);
    U.uZen.value.set(l.zen);
    U.uInk.value = duo ? 1 : 0;
    for (const s of builtScenes()) s.moteMat?.color.set(l.hex);
    ink?.setPaper(accent.hex);
    dirty = true;
    kick();
  };
  if (duo) relight();

  const api: HeroEngine = {
    setAccent(a) {
      accent = a;
      relight();
    },
    setDuotone(on) {
      if (on === duo) return;
      duo = on;
      mixT = 1;
      relight();
      setCrisp();
      resize();
    },
    setSheet(i) {
      i = ((i % SHEETS.length) + SHEETS.length) % SHEETS.length;
      want = i;
      if (i === cur) return;
      if (!built[i]) {
        prepare(i).then(
          () => { if (!dead && want === i && built[i]) api.setSheet(i); },
          () => { if (!dead && want === i) o.onContextLost(); },
        );
        return;
      }
      scene(cur).pointer?.release(false);
      prev = cur;
      cur = i;
      ptr.moved = false;
      yawT = pitchT = yawV = pitchV = panXT = panZT = 0;
      view.panX = view.panZ = 0;
      zoomT = 1;
      // A clean scene has no low-res frame to dissolve, so it cuts in and out.
      mixT = !o.reducedMotion && (duo || (psxOn && !scene(prev).clean && !scene(cur).clean)) ? 0 : 1;
      setCrisp();
      ratioStep = slow = 0;
      sizeSoft();
      sizeInk();
      if (renderer.getPixelRatio() !== wantRatio()) resize();
      buildLabels(scene(cur));
      announce = cur;
      dirty = true;
      kick();
    },
    setPsx(on) {
      psxOn = on;
      setSnap();
      setCrisp();
      if (renderer.getPixelRatio() !== wantRatio()) resize();
      dirty = true;
      kick();
    },
    setMotion(on) {
      motion = on;
      dirty = true;
      kick();
    },
    nudge(yaw, pitch, zoom = 1) {
      yawT += yaw;
      pitchT += pitch;
      zoomT *= zoom;
      clampView();
      dirty = true;
      kick();
    },
    resetView() {
      yawT = pitchT = yawV = pitchV = panXT = panZT = 0;
      zoomT = 1;
      dirty = true;
      kick();
    },
    dispose() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      io.disconnect();
      ro.disconnect();
      host.removeEventListener("pointermove", onPointer);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("contextmenu", onContext);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("mousedown", onMouseDown);
      host.removeEventListener("pointermove", onDragMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      host.removeEventListener("wheel", onWheel);
      host.removeEventListener("touchstart", onTouch);
      host.removeEventListener("touchmove", onTouch);
      host.removeEventListener("gesturestart", onGesture);
      host.removeEventListener("dblclick", onDouble);
      host.classList.remove("is-dragging");
      canvas.style.imageRendering = "";
      host.style.cursor = "";
      for (const s of builtScenes()) s.dispose?.();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      for (const s of [...builtScenes().map((x) => x.scene), postScene]) {
        s.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.geometry) geos.add(m.geometry);
          if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => mats.add(x));
        });
      }
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      Object.values(kit.tex).forEach((tx) => tx.dispose());
      rtA.dispose();
      rtB.dispose();
      rtS.dispose();
      ink?.dispose();
      softMat.dispose();
      renderer.dispose();
      o.labelLayer?.replaceChildren();
    },
  };
  return api;
}
