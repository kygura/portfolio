/** Sheet · Sortie: a single-seat fighter cruising through open space, seen from
 *  high on its quarter. Drag to come down beside it, or round it.
 *
 *  An original ship: a faceted dart cut from flat panels with a hard edge between
 *  every two. A needle nose with canards, broad wings blended into the body, swept forward to the cockpit
 *  and drooping to a point, raked shoulder intakes feeding two engines too big for it,
 *  canted fins, guns and missiles.
 *
 *  Tap the cockpit for a roll, the engines for the afterburner.
 *
 *  Ship space: +x forward, +y up, +z starboard. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { burst, type PsxKit, type SceneDef } from "./psx";

/** Hull panels under one hard key, and a weak fill in the palette's deep colour from the other side.
 *  Magenta in the paint is a mask: it comes out in the palette's accent, darker where the mask is. */
const HULL_V = `
uniform vec2 uSnap; varying vec2 vUv; varying vec3 vN; varying vec3 vWP;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vUv = uv; vWP = wp.xyz; vN = mat3(modelMatrix) * normal;
  vec4 p = projectionMatrix * viewMatrix * wp;
  p.xy = floor(p.xy / p.w * uSnap + 0.5) / uSnap * p.w;
  gl_Position = p;
}`;
const HULL_F = `
uniform sampler2D uMap; uniform vec3 uTint; uniform float uGloss; uniform vec3 uKey; uniform vec3 uFill; uniform vec3 uAccent; uniform vec3 uAccent2; uniform float uLow; uniform float uHeat; uniform float uSolid; uniform float uInk;
varying vec2 vUv; varying vec3 vN; varying vec3 vWP;
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vWP);
  if (!gl_FrontFacing) n = -n;
  vec3 c = texture2D(uMap, vUv, -2.0).rgb;
  float flash = clamp(min(c.r, c.b) - c.g, 0.0, 1.0);
  c = (c - vec3(flash, 0.0, flash) + uAccent * flash) * uTint;
  float key = max(dot(n, uKey), 0.0), fill = max(dot(n, uFill), 0.0);
  // Brought down beside the ship, the camera carries a light, or the flanks would sit in the dark.
  float lit = 0.3 + 0.92 * key + 0.2 * fill + uLow * (0.1 + 0.5 * max(dot(n, v), 0.0));
  vec3 o = c * lit + uAccent2 * fill * 0.15;
  o += vec3(1.0, 0.95, 0.86) * pow(max(dot(reflect(-uKey, n), v), 0.0), 20.0) * uGloss;
  o += uAccent * uHeat * smoothstep(0.7, 1.0, vUv.x);
  // The halftone print has two tones, so each face there is one of two things: bare where it meets
  // the light, dots where it turns away. Only painted lines go black, so nothing cuts the ship apart.
  float face = smoothstep(0.66 + 0.36 * uLow, 0.84 + 0.4 * uLow, lit + 0.2 * fill);
  float tone = mix(0.43, 0.85, face) * smoothstep(0.05, 0.17, dot(texture2D(uMap, vUv, -2.0).rgb * uTint, vec3(0.33)));
  o = mix(o, vec3(tone), uInk);
  gl_FragColor = vec4(o, mix(clamp(0.12 + dot(o, vec3(0.32)), 0.0, 1.0), 1.0, uSolid));
}`;

/** A corner of a cross-section: height, distance out, and how far it is raked ahead of the rest. */
type Corner = [y: number, z: number, dx?: number];
interface Cut { x: number; at: Corner[] }

/** Flat panels between a row of cross-sections, nose first, closed at both ends. Each side of the
 *  section gets its own strip of the paint: u runs nose to tail, v is (strip + across) / sides. */
function panels(cuts: Cut[], mirror = false) {
  const n = cuts[0].at.length, x0 = cuts[0].x, span = x0 - cuts[cuts.length - 1].x;
  const pt = (c: Cut, j: number) => { const [y, z, dx = 0] = c.at[j % n]; return new THREE.Vector3(c.x + dx, y, mirror ? -z : z); };
  const tri: [THREE.Vector3, number, number][] = [];
  const u = (c: Cut) => (x0 - c.x) / span;
  for (let i = 0; i < cuts.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = cuts[i], b = cuts[i + 1], v0 = (j + 0.02) / n, v1 = (j + 0.98) / n;
    tri.push([pt(a, j), u(a), v0], [pt(b, j), u(b), v0], [pt(a, j + 1), u(a), v1], [pt(b, j), u(b), v0], [pt(b, j + 1), u(b), v1], [pt(a, j + 1), u(a), v1]);
  }
  for (const c of [cuts[0], cuts[cuts.length - 1]]) for (let j = 1; j < n - 1; j++) for (const q of [0, j, j + 1]) tri.push([pt(c, q), u(c), 0.5 / n]);
  return faceted(tri);
}

/** A blade: a thin diamond section from root to tip. u runs leading to trailing edge, v root to tip. */
interface Rib { lead: number; trail: number; y: number; z: number; thick: number }
function blade(ribs: Rib[], up: [number, number] = [1, 0]) {
  const tri: [THREE.Vector3, number, number][] = [];
  const row = (r: Rib) => [[0, 0], [0.32, 1], [1, 0], [0.32, -1], [0, 0]].map(([c, t]) =>
    [new THREE.Vector3(r.lead + (r.trail - r.lead) * c, r.y + t * r.thick * up[0], r.z + t * r.thick * up[1]), c] as const);
  ribs.slice(1).forEach((r, i) => {
    const a = row(ribs[i]), b = row(r), va = i / (ribs.length - 1), vb = (i + 1) / (ribs.length - 1);
    for (let j = 0; j < 4; j++) for (const [q, v] of [[a[j], va], [b[j], vb], [a[j + 1], va], [b[j], vb], [b[j + 1], vb], [a[j + 1], va]] as const) tri.push([q[0], q[1], v]);
  });
  return faceted(tri);
}

/** Flat-shaded triangles, each turned to face away from the middle of its piece. */
function faceted(tri: [THREE.Vector3, number, number][]) {
  const mid = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), c = new THREE.Vector3();
  tri.forEach(([p]) => mid.add(p));
  mid.divideScalar(tri.length);
  const pos: number[] = [], uv: number[] = [];
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i];
    let b = tri[i + 1], d = tri[i + 2];
    const n = e1.subVectors(b[0], a[0]).cross(e2.subVectors(d[0], a[0]));
    if (n.lengthSq() < 1e-10) continue;
    // Long pieces: measure from the middle at this triangle's own station, not from the far centre.
    c.copy(a[0]).add(b[0]).add(d[0]).divideScalar(3).sub(mid);
    c.x *= 0.15;
    if (n.dot(c) < 0) [b, d] = [d, b];
    for (const [p, u, v] of [a, b, d]) { pos.push(p.x, p.y, p.z); uv.push(u, v); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** How much of its width the body keeps, engines and all, and how far the needle is drawn out. */
const LEAN = 0.84, NEEDLE = 1.3;
const BODY = 2.2, SPAN = 8.4;
/** Narrow a piece across: the body draws in and the wings stretch to meet it, so the span and the whole side view stay. */
function lean(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.abs(z);
    p.setZ(i, Math.sign(z) * (a < BODY ? a * LEAN : BODY * LEAN + ((a - BODY) * (SPAN - BODY * LEAN)) / (SPAN - BODY)));
    if (x > 5) p.setX(i, 5 + (x - 5) * NEEDLE);
  }
  g.computeVertexNormals();
  return g;
}

/** Paint. HULL and SHADE are the accent, full and darkened, and TRIM a light edge of it; MARK is the pale of the markings. */
const HULL = "#ff00ff", SHADE = "#980098", TRIM = "#ff60ff", MARK = "#ddd8cc", DARK = "#33383f", INK = "#15171b";

const STAR_V = `
uniform float uTime; uniform float uInk; attribute float lum; varying float vL;
void main(){
  vL = (0.35 + 0.65 * lum) * (0.85 + 0.15 * sin(uTime * 1.6 + lum * 90.0));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uInk > 0.5 ? (lum > 0.72 ? 3.6 + 7.0 * (lum - 0.72) : 0.0) : (lum > 0.95 ? 2.0 : 1.0);
  if (uInk > 0.5) { vL = 1.0; if (lum <= 0.72) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
}`;
const STAR_F = `varying float vL; void main(){ gl_FragColor = vec4(vec3(0.95, 0.92, 0.86) * vL, 1.0); }`;

/* Streaks are ribbons widened on screen, never thinner than a pixel (about four, in the print). */
const DUST_V = `
uniform float uTravel; uniform vec2 uPort; uniform float uInk; uniform float uBurn; attribute vec3 end; varying float vL;
void main(){
  float x = fract(position.x - uTravel / 150.0) * 150.0 - 75.0;
  float fade = smoothstep(75.0, 55.0, abs(x));
  vec4 a = projectionMatrix * viewMatrix * vec4(x, position.yz, 1.0);
  vec4 b = projectionMatrix * viewMatrix * vec4(x + max(end.x, 0.0) * (1.0 + uBurn * 2.5) + 1e-3, position.yz, 1.0);
  vec4 h = projectionMatrix * viewMatrix * vec4(x + 1.0, position.yz, 1.0);
  vL = end.z * fade;
  if (a.w < 1.0 || b.w < 1.0 || h.w < 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 d = normalize((h.xy / h.w - a.xy / a.w) * uPort + 1e-5);
  vec4 p = end.x > 0.0 ? b : a;
  float px = max(abs(end.y) * projectionMatrix[1][1] / p.w * uPort.y, uInk > 0.5 ? 3.8 : 1.0) * mix(1.0, fade, uInk);
  p.xy += vec2(-d.y, d.x) * sign(end.y) * px / uPort * p.w;
  gl_Position = p;
}`;
const DUST_F = `
uniform vec3 uAccent; uniform float uInk; varying float vL;
void main(){
  vec3 c = mix(uAccent, vec3(0.95, 0.91, 0.83), 0.7);
  gl_FragColor = vec4(c, uInk > 0.5 ? smoothstep(0.1, 0.36, vL) : vL);
}`;

/* Exhaust drawn like speed lines in ink: hard-edged ribbons, thick at the nozzle and tapering a long
   way back, widened on screen so none is ever thinner than a pixel. They redraw on the site's 80 ms beat. */
const TRAIL_V = `
uniform float uTime; uniform float uBurn; uniform float uInk; uniform vec2 uPort;
attribute vec4 line; attribute vec2 lane; varying float vS; varying float vSeed;
vec3 path(float s, float len){ return vec3(-lane.y - s * len, line.xy * (1.0 + 7.0 * s * s)); }
void main(){
  // position: how far along the line, which side of it, and its seed. line: offset, length, width. lane: engine, start.
  float s = position.x, seed = position.z, beat = floor(uTime * 12.5);
  float len = line.z * (0.86 + 0.28 * fract(sin(beat * 12.98 + seed * 78.2) * 437.5)) * (1.0 + uBurn * 0.7);
  mat4 m = projectionMatrix * modelViewMatrix;
  vec3 at = vec3(0.0, 0.0, lane.x);
  vec4 p = m * vec4(path(s, len) + at, 1.0), q = m * vec4(path(s + 0.03, len) + at, 1.0);
  vec2 d = normalize((q.xy / q.w - p.xy / p.w) * uPort + 1e-5);
  float w = line.w * (1.0 + uBurn * 0.6) * pow(1.0 - s, 1.2) * smoothstep(-0.05, 0.04, s);
  float px = max(w * projectionMatrix[1][1] / p.w * uPort.y, uInk > 0.5 ? 3.4 : 1.0);
  p.xy += vec2(-d.y, d.x) * position.y * px / uPort * p.w;
  vS = s; vSeed = seed;
  gl_Position = p;
}`;
const TRAIL_F = `
uniform vec3 uAccent; uniform float uTime; varying float vS; varying float vSeed;
void main(){
  // The far end breaks into dashes that run back along the line.
  float run = fract(vS * 7.0 - floor(uTime * 12.5) * 0.16 + vSeed * 5.0);
  if (vS > 0.5 && run < (vS - 0.5) * 1.3) discard;
  vec3 hot = vec3(1.0, 0.97, 0.9);
  gl_FragColor = vec4(vS < 0.16 ? hot : vS < 0.34 ? mix(uAccent, hot, 0.3) : uAccent, 1.0);
}`;

const SKY_V = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/* Open space: near-black, one long bank of dust across the frame, stars. */
const SKY_F = `
uniform vec3 uFogColor; uniform vec3 uAccent2; uniform vec3 uZen; uniform float uTime; varying vec3 vDir;
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return vn(p) * 0.5 + vn(p * 2.1 + 7.0) * 0.27 + vn(p * 4.3 + 3.0) * 0.15 + vn(p * 8.7) * 0.08; }
void main(){
  vec3 d = normalize(vDir);
  d.x += (uTime - 18.0) * 0.004;
  float f = fbm(d * 3.2 + fbm(d * 2.4) * 1.3);
  float bank = smoothstep(0.42, 0.78, f);
  vec3 c = uZen * 0.55;
  c = mix(c, uFogColor * 0.75, bank * 0.75);
  c += uAccent2 * smoothstep(0.62, 0.86, f) * 0.3;
  gl_FragColor = vec4(c, 1.0);
}`;

export function buildSortie(k: PsxKit): SceneDef {
  const { U, rnd, view } = k;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 500);
  const PIVOT = new THREE.Vector3(0, 0, 0);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 24),
    new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uFogColor: U.uFogColor, uAccent2: U.uAccent2, uZen: U.uZen, uTime: U.uTime }, vertexShader: SKY_V, fragmentShader: SKY_F }),
  );
  sky.renderOrder = -1;
  scene.add(sky);

  /* Stars: hard square points sized in pixels of whatever target is being drawn. The print smooths
     anything under about three pixels away, so there the brightest ones are drawn larger. */
  const starPos: number[] = [], starLum: number[] = [];
  for (let i = 0; i < 1400; i++) {
    const y = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * r * 280, y * 280, Math.sin(a) * r * 280);
    starLum.push(rnd());
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  starGeo.setAttribute("lum", new THREE.Float32BufferAttribute(starLum, 1));
  const stars = new THREE.Points(starGeo, new THREE.ShaderMaterial({
    depthWrite: false, uniforms: { uTime: U.uTime, uInk: U.uInk }, vertexShader: STAR_V, fragmentShader: STAR_F,
  }));
  stars.frustumCulled = false;
  scene.add(stars);

  /* ---- paint ---- */
  const canvas = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    paint(g);
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    return t;
  };
  /** Light caught along the edge between two panels. */
  const edges = (g: CanvasRenderingContext2D, w: number, h: number, n: number) => {
    g.fillStyle = TRIM;
    for (let j = 0; j <= n; j++) g.fillRect(0, (j * h) / n - 1.5, w, 3);
  };
  const poly = (g: CanvasRenderingContext2D, colour: string, pts: [number, number][]) => {
    g.fillStyle = colour;
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x, y));
    g.fill();
  };
  /** Hard one-tone marks, each [colour, x, y, width, height]. */
  const marks = (g: CanvasRenderingContext2D, list: [string, number, number, number, number][]) => {
    for (const [c, x, y, w, h] of list) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  };
  // Six strips, one a panel: upper and lower starboard, belly, lower and upper port, spine.
  const W = 512, S = 40;
  const hullMap = canvas(W, S * 6, (g) => {
    [HULL, SHADE, DARK, SHADE, HULL, HULL].forEach((c, j) => marks(g, [[c, 0, j * S, W, S]]));
    edges(g, W, S * 6, 6);
    // A pale tip and band on the needle, an anti-glare panel ahead of the glass, two raked flashes behind it.
    marks(g, [[MARK, 0, 0, 20, S * 6], [MARK, 84, 0, 18, S * 6], [INK, 102, 5 * S, 88, S]]);
    for (const j of [0, 1, 3, 4]) for (const [x, w] of [[132, 22], [164, 10]]) {
      const d = j === 0 || j === 3 ? 26 : -26, x1 = j === 0 || j === 3 ? x : x + 26;
      poly(g, MARK, [[x1, j * S], [x1 + w, j * S], [x1 + w + d, (j + 1) * S], [x1 + d, (j + 1) * S]]);
    }
    for (const x of [220, 300, 396]) marks(g, [[INK, x, 0, 5, S * 6]]);
  });
  const podMap = canvas(256, 192, (g) => {
    [HULL, HULL, SHADE, DARK, SHADE, HULL].forEach((c, j) => marks(g, [[c, 0, j * 32, 256, 32]]));
    edges(g, 256, 192, 6);
    // A pale lip on the intake, panel lines, louvres on top, and a dark collar behind a pale band.
    marks(g, [[MARK, 0, 0, 9, 192], [INK, 62, 0, 4, 192], [INK, 124, 0, 4, 192], [MARK, 172, 0, 9, 192], [DARK, 184, 0, 72, 192]]);
    for (const x of [82, 94, 106]) marks(g, [[INK, x, 164, 5, 24]]);
  });
  /** u leading to trailing edge, v root to tip. The ridge runs down u = 41. */
  const wingMap = canvas(128, 256, (g) => {
    marks(g, [[HULL, 0, 0, 41, 256], [SHADE, 41, 0, 87, 256]]);
    poly(g, MARK, [[0, 160], [128, 128], [128, 146], [0, 178]]);
    poly(g, MARK, [[0, 192], [128, 160], [128, 256], [0, 256]]);
    // Panel lines, the flap, a pale leading edge and a small square mark.
    marks(g, [[INK, 84, 70, 44, 6], [INK, 84, 70, 6, 66], [INK, 0, 108, 84, 5], [MARK, 0, 0, 7, 256], [MARK, 56, 76, 20, 12]]);
  });
  /** The deck over the shoulders, strip by strip: beside the spine, over the engine, down to the wing, then the unseen underside. */
  const deckMap = canvas(256, 160, (g) => {
    [HULL, HULL, HULL, SHADE, SHADE].forEach((c, j) => marks(g, [[c, 0, j * 32, 256, 32]]));
    marks(g, [[TRIM, 0, 31, 256, 2], [INK, 146, 0, 7, 64], [MARK, 226, 0, 10, 64]]);
    for (const x of [72, 90, 108]) marks(g, [[INK, x, 8, 8, 18]]);
  });
  const finMap = canvas(64, 128, (g) => {
    marks(g, [[HULL, 0, 0, 21, 128], [SHADE, 21, 0, 43, 128]]);
    poly(g, MARK, [[0, 72], [64, 56], [64, 96], [0, 112]]);
    marks(g, [[INK, 44, 0, 4, 56], [MARK, 0, 0, 4, 128]]);
  });
  const metalMap = canvas(64, 64, (g) => {
    g.fillStyle = "#cfd0d0";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(20,18,16,.45)";
    for (const x of [14, 32, 50]) g.fillRect(x, 0, 2, 64);
  });

  const accentMap = canvas(4, 4, (g) => { g.fillStyle = HULL; g.fillRect(0, 0, 4, 4); });

  const uKey = { value: new THREE.Vector3(0.25, 0.72, -0.65).normalize() };
  const uFill = { value: new THREE.Vector3(-0.5, 0.25, 0.85).normalize() };
  /** 0 from above, 1 once dragged down level with the ship. */
  const low = { value: 0 };
  const skin = (map: THREE.Texture, tint: string, gloss: number, heat = 0, side: THREE.Side = THREE.FrontSide) =>
    new THREE.ShaderMaterial({
      vertexShader: HULL_V, fragmentShader: HULL_F, side,
      uniforms: { uSnap: U.uSnap, uMap: { value: map }, uTint: { value: new THREE.Color(tint) }, uGloss: { value: gloss }, uHeat: { value: heat }, uSolid: { value: 1 }, uInk: U.uInk, uKey, uFill, uLow: low, uAccent: U.uAccent, uAccent2: U.uAccent2 },
    });
  const mHull = skin(hullMap, "#ffffff", 0.35);
  const mPod = skin(podMap, "#ffffff", 0.35);
  const mWing = skin(wingMap, "#ffffff", 0.3);
  const mDeck = skin(deckMap, "#ffffff", 0.3, 0, THREE.DoubleSide);
  const mFin = skin(finMap, "#ffffff", 0.3);
  const mSteel = skin(metalMap, "#7d8289", 0.5);
  const mPale = skin(accentMap, "#ffffff", 0.3);
  const mDark = skin(metalMap, "#2f333a", 0.25);
  const mSoot = skin(metalMap, "#0d0e11", 0);
  const mBell = skin(metalMap, "#4a4b50", 0.4, 0.8, THREE.DoubleSide);
  const mHot = new THREE.MeshBasicMaterial({ color: "#fff1dc" });
  const mGlass = skin(k.tex.tPlain, "#4c7f96", 1.8);
  mGlass.uniforms.uSolid.value = 0;
  mGlass.transparent = true;
  mGlass.depthWrite = false;
  const mSuit = skin(metalMap, "#e0a04a", 0.1);

  /* ---- the ship: nose along +x, fifteen metres long ---- */
  const ship = new THREE.Group();
  scene.add(ship);
  const body = new THREE.Group();
  body.position.x = -1.4;
  ship.add(body);
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const part = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const f = g.index ? g.toNonIndexed() : g;
    f.translate(x, y, z);
    parts.set(m, [...(parts.get(m) ?? []), lean(f)]);
  };
  /** A six-sided section: flat top `t` wide at `top`, widest `w` at `chine`, flat belly `b` wide at `low`. */
  const hex = (x: number, top: number, t: number, chine: number, w: number, low: number, b: number): Cut =>
    ({ x, at: [[top, t], [chine, w], [low, b], [low, -b], [chine, -w], [top, -t]] });

  part(panels([
    hex(8.6, -0.16, 0.01, -0.17, 0.02, -0.18, 0.01),
    hex(6.4, 0.1, 0.07, -0.14, 0.36, -0.28, 0.12),
    hex(4.3, 0.34, 0.2, -0.1, 0.68, -0.46, 0.26),
    hex(1.8, 0.6, 0.34, -0.04, 1.0, -0.6, 0.44),
    hex(-1.4, 0.72, 0.42, 0, 1.12, -0.66, 0.55),
    hex(-4.9, 0.5, 0.4, 0, 0.95, -0.5, 0.5),
  ]), mHull);
  // Spine: a ridge from the back of the cockpit down between the engines.
  part(panels([
    { x: 1.0, at: [[1.22, 0], [0.5, 0.34], [0.5, -0.34]] },
    { x: -1.6, at: [[1.16, 0], [0.6, 0.36], [0.6, -0.36]] },
    { x: -5.2, at: [[0.62, 0], [0.4, 0.2], [0.4, -0.2]] },
  ]), mPale);

  // Cockpit: a cut-glass wedge with the pilot under it.
  part(new THREE.SphereGeometry(0.21, 8, 6), mSuit, 2.35, 0.86, 0);
  part(new THREE.BoxGeometry(0.1, 0.12, 0.28), mSoot, 2.54, 0.88, 0);
  part(new THREE.BoxGeometry(0.5, 0.4, 0.5), mDark, 2.2, 0.55, 0);
  part(new THREE.BoxGeometry(0.16, 0.8, 0.4), mDark, 1.86, 0.78, 0);
  const pane = (x: number, top: number, t: number, base: number, w: number): Cut => ({ x, at: [[top, t], [base, w], [base, -w], [top, -t]] });
  const glass = new THREE.Mesh(lean(panels([pane(4.5, 0.34, 0.04, 0.3, 0.12), pane(3.1, 0.98, 0.16, 0.4, 0.38), pane(2.0, 1.24, 0.17, 0.5, 0.44), pane(0.9, 1.2, 0.06, 0.6, 0.36)])), mGlass);
  glass.renderOrder = 3;
  body.add(glass);
  for (const [x, top, t, base, w] of [[3.1, 0.98, 0.16, 0.4, 0.38], [2.0, 1.24, 0.17, 0.5, 0.44]])
    part(panels([pane(x + 0.05, top + 0.03, t + 0.02, base, w + 0.03), pane(x - 0.05, top + 0.03, t + 0.02, base, w + 0.03)]), mDark);

  for (const m of [false, true]) {
    const s = m ? -1 : 1;
    // Shoulder: a raked intake running back into an engine bigger round than the fuselage.
    const pod = (x: number, top: number, low: number, inn: number, out: number, rake = 0): Cut => {
      const mid = (top + low) / 2, c = 0.26 * (out - inn);
      return { x, at: [[top, out - c, rake], [mid + 0.06, out, rake * 0.4], [low, out - c * 1.3, -rake], [low, inn + c, -rake], [mid, inn, rake * 0.2], [top, inn + c * 0.6, rake]] };
    };
    part(panels([pod(1.5, 0.46, -0.56, 0.84, 1.92, 0.5), pod(-0.6, 0.62, -0.74, 0.7, 2.14), pod(-3.2, 0.74, -0.8, 0.5, 2.2), pod(-5.1, 0.6, -0.64, 0.62, 2.0)], m), mPod);
    part(panels([pod(1.56, 0.36, -0.46, 0.94, 1.8, 0.45), pod(1.2, 0.36, -0.46, 0.94, 1.8, 0.45)], m), mSoot);
    // Six-sided bell, scorched to the lip.
    const bell = (x: number, q: number): Cut => ({ x, at: [0, 1, 2, 3, 4, 5].map((i): Corner => [-0.02 + Math.cos((i / 6) * Math.PI * 2) * q, 1.31 + Math.sin((i / 6) * Math.PI * 2) * q]) });
    part(panels([bell(-5.0, 0.56), bell(-5.5, 0.52), bell(-6.5, 0.76)], m), mBell);
    part(panels([bell(-6.51, 0.6), bell(-6.53, 0.6)], m), mHot);

    // Deck: one skin from the spine over the engine and down onto the wing, so body and wings read as a single piece.
    const deck = (x: number, top: number, crown: number, wing: number, z: number, dx: number): Cut =>
      ({ x, at: [[top, 0.2], [top + 0.02, crown], [wing + 0.42, 2.3, dx * 0.4], [wing, z, dx], [wing - 0.12, 0.2]] });
    part(panels([deck(0.75, 0.62, 1.3, 0.0, 3.3, 0.1), deck(-0.9, 0.82, 1.35, 0.02, 3.7, 0.1), deck(-3.2, 0.84, 1.35, 0.0, 3.3, 0.5), deck(-4.9, 0.68, 1.3, 0.05, 2.3, 0.5)], m), mDeck);

    // Wing: a broad blade swept forward to draw level with the cockpit, drooping to a point.
    part(blade([
      { lead: 1.3, trail: -4.7, y: -0.02, z: s * 1.8, thick: 0.17 },
      { lead: 1.2, trail: -3.1, y: -0.2, z: s * 3.7, thick: 0.11 },
      { lead: 2.7, trail: 0.0, y: -0.58, z: s * 6.3, thick: 0.06 },
      { lead: 4.9, trail: 4.4, y: -0.92, z: s * 8.4, thick: 0.015 },
    ]), mWing);
    // Canards; the port one in the hull colour, the other bare metal.
    part(blade([{ lead: 5.0, trail: 3.5, y: -0.06, z: s * 0.55, thick: 0.05 }, { lead: 3.7, trail: 3.05, y: 0.12, z: s * 2.25, thick: 0.015 }]), m ? mPale : mSteel);
    // Fins canted out, and a pair of strakes under the engines.
    part(blade([{ lead: -2.3, trail: -5.3, y: 0.55, z: s * 1.55, thick: 0.09 }, { lead: -4.3, trail: -6.0, y: 1.9, z: s * 2.15, thick: 0.06 }, { lead: -5.7, trail: -6.5, y: 2.95, z: s * 2.6, thick: 0.02 }], [-s * 0.41 * s, s * 0.91]), mFin);
    part(blade([{ lead: -3.0, trail: -5.2, y: -0.6, z: s * 1.7, thick: 0.05 }, { lead: -4.6, trail: -5.6, y: -1.4, z: s * 2.2, thick: 0.015 }], [0.5, s * 0.86]), mDark);

    // A long gun under each shoulder, and two missiles on each wing.
    const bar = (x: number, h: number, w: number): Cut => ({ x, at: [[h, w], [-h, w], [-h, -w], [h, -w]] });
    part(panels([bar(1.5, 0.05, 0.05), bar(1.3, 0.17, 0.14), bar(-1.4, 0.2, 0.17), bar(-1.9, 0.05, 0.08)]), mDark, 1.2, -0.78, s * 1.32);
    part(panels([bar(1.5, 0.055, 0.055), bar(0, 0.055, 0.055)]), mSteel, 4.1, -0.78, s * 1.32);
    part(panels([bar(0.2, 0.1, 0.1), bar(-0.25, 0.1, 0.1)]), mSoot, 5.5, -0.78, s * 1.32);
    for (const [x, y, z] of [[0.95, -0.52, 3.6], [1.75, -0.74, 5.1]]) {
      part(panels([bar(1.75, 0.01, 0.01), bar(1.2, 0.12, 0.12), bar(-1.1, 0.12, 0.12), bar(-1.3, 0.06, 0.06)]), mPod, x, y, s * z);
      part(blade([{ lead: -0.6, trail: -1.25, y: 0, z: -0.42, thick: 0.02 }, { lead: -0.5, trail: -1.25, y: 0, z: 0.42, thick: 0.02 }]), mDark, x, y, s * z);
      part(new THREE.BoxGeometry(0.9, 0.3, 0.06), mDark, x - 0.2, y + 0.2, s * z);
    }
  }
  for (const [m, list] of parts) body.add(new THREE.Mesh(mergeGeometries(list)!, m));

  /* Exhaust: a sheaf of drawn lines behind each engine. Each line is [height, side, length, width, start]. */
  const burn = { value: 0 }, port = { value: new THREE.Vector2(320, 180) };
  const LINES = [
    [0, 0, 30, 0.09, 0], [0.2, 0.22, 26, 0.055, 0], [-0.21, 0.42, 21, 0.055, 0], [0.4, 0.62, 16, 0.05, 0], [-0.42, -0.22, 18, 0.05, 0.5],
  ];
  const tPos: number[] = [], tLine: number[] = [], tLane: number[] = [], tIdx: number[] = [];
  const STEPS = 20;
  for (const e of [-1, 1]) LINES.forEach(([y, z, len, w, from], i) => {
    const n = tPos.length / 3, seed = (i * 0.37 + (e > 0 ? 0.19 : 0)) % 1;
    for (let k = 0; k <= STEPS; k++) for (const side of [-1, 1]) {
      tPos.push(k / STEPS, side, seed);
      tLine.push(y, z * e, len, w);
      tLane.push(e * 1.31 * LEAN, from);
      if (k < STEPS && side < 0) tIdx.push(n + k * 2, n + k * 2 + 1, n + k * 2 + 2, n + k * 2 + 1, n + k * 2 + 3, n + k * 2 + 2);
    }
  });
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.Float32BufferAttribute(tPos, 3));
  trailGeo.setAttribute("line", new THREE.Float32BufferAttribute(tLine, 4));
  trailGeo.setAttribute("lane", new THREE.Float32BufferAttribute(tLane, 2));
  trailGeo.setIndex(tIdx);
  const trail = new THREE.Mesh(trailGeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uAccent: U.uAccent, uTime: U.uTime, uBurn: burn, uInk: U.uInk, uPort: port },
    vertexShader: TRAIL_V, fragmentShader: TRAIL_F,
  }));
  trail.position.set(-6.5, -0.02, 0);
  trail.frustumCulled = false;
  body.add(trail);

  /* Dust going by in three layers. All of it moves at one speed, so depth alone sets how fast each
     layer crosses the frame. The near layer passes between the ship and the lens, clear of the hull. */
  const travel = { value: 0 };
  const dBase: number[] = [], dEnd: number[] = [], dIdx: number[] = [];
  const streak = (y: number, z: number, len: number, w: number, lum: number) => {
    const x = rnd(), n = dBase.length / 3;
    for (const [e, side] of [[0, -1], [0, 1], [1, 1], [1, -1]]) {
      dBase.push(x, y, z);
      dEnd.push(e * len, side * w, lum);
    }
    dIdx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (let i = 0; i < 110; i++) streak(-70 + rnd() * 38, (rnd() - 0.5) * 130, 1.5 + rnd() * 3, 0.05, 0.28 + rnd() * 0.25);
  for (let i = 0; i < 70; i++) streak(-28 + rnd() * 22, (rnd() - 0.5) * 80, 1.4 + rnd() * 2.6, 0.045, 0.5 + rnd() * 0.35);
  for (let i = 0; i < 9; i++) streak(7 + rnd() * 5, i % 2 ? 9 + rnd() * 6 : -3 - rnd() * 10, 1.6 + rnd() * 1.4, 0.03, 0.9);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.Float32BufferAttribute(dBase, 3));
  dustGeo.setAttribute("end", new THREE.Float32BufferAttribute(dEnd, 3));
  dustGeo.setIndex(dIdx);
  const dust = new THREE.Mesh(dustGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTravel: travel, uPort: port, uInk: U.uInk, uAccent: U.uAccent, uBurn: burn }, vertexShader: DUST_V, fragmentShader: DUST_F,
  }));
  dust.frustumCulled = false;
  const vp = new THREE.Vector4();
  for (const m of [dust, trail]) m.onBeforeRender = (r) => {
    r.getCurrentViewport(vp);
    port.value.set(vp.z, vp.w);
    m.material.uniformsNeedUpdate = true;
  };
  scene.add(dust);

  const D = Math.PI / 180;
  let tRoll = -99, tBurn = -99;
  /** Extra distance flown on earlier burns, so a second one carries on from where the dust is. */
  let flown = 0;
  const surge = (e: number) => burst(e, 42, 3.2);

  return {
    scene, cam, fog: [80, 300], fov: [46, 60], limits: { pitch: [-1.2, 0.55], zoom: [0.6, 2.6] },
    labels: [{ name: "Sortie", sub: "single seat", at: (v) => { v.set(-1.5, 2, 0); body.localToWorld(v); } }],
    eggs: [
      { id: "sortie-roll", r: 46, at: (v) => { v.set(2.4, 0.9, 0); body.localToWorld(v); }, fire: (t) => { if (t - tRoll > 1.7) tRoll = t; } },
      { id: "sortie-burn", r: 66, at: (v) => { v.set(-6.4, 0, 0); body.localToWorld(v); }, fire: (t) => { flown += surge(t - tBurn); tBurn = t; } },
    ],
    update(t) {
      // The clock starts at 18 and stands there under reduced motion, so that instant is the composed frame.
      const c = t - 18, sway = Math.sin(c * 0.33);
      const er = Math.min(1, Math.max(0, (t - tRoll) / 1.7)), roll = er * er * (3 - 2 * er) * Math.PI * 2;
      const eb = t - tBurn;
      burn.value = eb > 0 && eb < 3.2 ? Math.min(1, eb * 5) * (1 - THREE.MathUtils.smoothstep(eb, 1.6, 3.2)) : 0;
      travel.value = (c * 11 + flown + surge(eb)) % 150;

      // Cruise: a slow bank from side to side, the nose following it round a little.
      ship.rotation.set((18 + 10 * sway) * D + roll, -0.07 * Math.sin(c * 0.33 - 0.5) - 0.034, 0.035 * Math.sin(c * 0.47));
      ship.position.set(0.5 * Math.sin(c * 0.21) + burn.value * 1.6, 0.35 * Math.sin(c * 0.6), 0.5 * sway);

      // Camera: high on the port quarter, drifting round it a few degrees either way.
      const az = (142 + 7 * Math.sin(c * 0.08) + view.px * 9) * D + view.yaw;
      const el = (52 + 4 * Math.sin(c * 0.057) - view.py * 6) * D, r = 24.4 + 1.2 * Math.sin(c * 0.071);
      cam.position.set(Math.cos(az) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(az) * Math.cos(el) * r);
      cam.lookAt(PIVOT);
      k.orbit(cam, PIVOT);
      // Off-centre, clear of the slanted cut and the name; in portrait it sits centred under the cut.
      const tall = cam.aspect < 1;
      low.value = THREE.MathUtils.smoothstep(-view.pitch, 0.1, 0.9);
      // Closer in, the shift shrinks with the distance; lower down, the ship comes to mid-frame.
      cam.translateX((tall ? 0 : -2.2) / view.zoom);
      cam.translateY((tall ? -1 : -2.6 + low.value * 1.4) / view.zoom);
      sky.position.copy(cam.position);
      stars.position.copy(cam.position);
    },
    readout: () => [
      ["Hdg", `${k.pad(Math.round(k.bearing(cam)), 3)}°`],
      ["Bank", `${Math.round((ship.rotation.x / D) % 360)}°`],
      ["Burn", burn.value > 0 ? "max" : "cruise"],
      ["Crew", "1"],
      ["Sector", "open"],
    ],
  };
}
