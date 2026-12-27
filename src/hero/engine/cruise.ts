/** Sheet · Cruise: a worn single-seat fighter, low over the rings of a giant planet.
 *
 *  The ship is our own: a faceted dart cut from flat panels with a hard edge between every
 *  two. A needle nose with canards, blade wings swept forward past the cockpit like the X-29's,
 *  raked intakes on the shoulders feeding two engines too big for it, canted fins, guns and
 *  missiles. It has been flown hard: soot, rubbed edges, one canard off another ship.
 *
 *  The place is Cassini's Saturn: ring plane edge to edge under the ship, the planet
 *  standing in it with the rings' shadow across its face. The rings run the way the ship
 *  flies, so their grain and ice streaming past give the speed.
 *
 *  The hull and the planet keep their own colours. The palette paints the flashes on the
 *  hull and tints the haze in the sky, the exhaust and the running lights.
 *  Tap the ship to roll it, the ore barge to have it signal, the moon to light it. */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pulse, type PsxKit, type SceneDef } from "./psx";

/** Metres of ring going by each second. */
const SPEED = 34;
const RING_Y = -26;
const PLANET = new THREE.Vector3(-105, RING_Y, -430);
const PLANET_R = 158;
const SUN = new THREE.Vector3(0.62, 0.55, 0.56).normalize();

const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;

/** How much ice there is at a distance from the planet's centre: broad belts, fine grooves, two clean gaps. */
const RINGS = `
float belts(float r, float px){
  // px: how much of r one pixel covers. Grooves finer than that melt into their average instead of shimmering.
  float a = mix(0.5, vn(vec2(r * 0.045, 3.0)), smoothstep(30.0, 12.0, px));
  float b = mix(0.5, vn(vec2(r * 0.15, 9.0)), smoothstep(9.0, 3.0, px));
  float c = mix(0.5, vn(vec2(r * 0.42, 27.0)), smoothstep(3.0, 1.0, px));
  float d = smoothstep(0.30, 0.72, a * 0.46 + b * 0.36 + c * 0.18);
  d *= 1.0 - 0.95 * smoothstep(6.0, 4.5, abs(r - 296.0)) * smoothstep(12.0, 6.0, px);
  return d * smoothstep(196.0, 214.0, r) * smoothstep(690.0, 560.0, r);
}`;

/** Hull panels, lit by the sun, by the rings from below and by the planet from behind.
 *  Magenta in the paint is a mask: it comes out in the palette's accent. */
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
uniform sampler2D uMap; uniform vec3 uTint; uniform float uGloss; uniform vec3 uSunDir; uniform vec3 uPlanetDir; uniform vec3 uGlow; uniform float uHeat; uniform float uSolid; uniform float uInk;
varying vec2 vUv; varying vec3 vN; varying vec3 vWP;
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vWP);
  if (!gl_FrontFacing) n = -n;
  vec3 c = texture2D(uMap, vUv).rgb;
  float flash = clamp(min(c.r, c.b) - c.g, 0.0, 1.0);
  c = (c - vec3(flash, 0.0, flash) + uGlow * 0.92 * flash) * uTint;
  float sun = max(dot(n, uSunDir), 0.0);
  vec3 lit = vec3(0.15, 0.17, 0.25)
    + vec3(1.0, 0.95, 0.86) * sun * 1.15
    + vec3(0.36, 0.29, 0.22) * max(-n.y, 0.0)
    + vec3(0.40, 0.25, 0.15) * max(dot(n, uPlanetDir), 0.0);
  vec3 o = c * lit;
  o += vec3(1.0, 0.93, 0.8) * pow(max(dot(reflect(-uSunDir, n), v), 0.0), 22.0) * uGloss;
  o += vec3(0.62, 0.44, 0.30) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.45 * smoothstep(-0.3, 0.6, n.y);
  o += uGlow * uHeat * smoothstep(0.7, 1.0, vUv.x);
  // The halftone print has two tones, so there the light alone draws the ship: panels that face the
  // sun come out bare, the rest in dots, and only the darkest parts stay black.
  float tone = dot(lit, vec3(0.33)) * mix(0.45, 1.0, smoothstep(0.02, 0.3, dot(texture2D(uMap, vUv).rgb * uTint, vec3(0.33))));
  o = mix(o, vec3(smoothstep(0.08, 0.62, tone)), uInk);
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

const PALE = "#c9ccd0", MID = "#8f959c", DARK = "#33383f", INK = "#15171b", FLASH = "#ff00ff";

export function buildCruise(k: PsxKit): SceneDef {
  const { U, rnd, view, tex } = k;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(38, 16 / 9, 0.3, 1400);
  const uSunDir = { value: SUN };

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
  /** Years of use: faint blotches, bare metal along the edges given, dark streaks blown aft. */
  const wear = (g: CanvasRenderingContext2D, w: number, h: number, chips: number, streaks: number) => {
    for (let i = 0; i < 260; i++) {
      g.fillStyle = rnd() > 0.5 ? "rgba(60,44,30,.07)" : "rgba(255,246,222,.07)";
      g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 40, 2 + rnd() * 7);
    }
    for (let i = 0; i < streaks; i++) {
      const x = rnd() * w * 0.8, y = rnd() * h, l = 24 + rnd() * 90;
      const s = g.createLinearGradient(x, 0, x + l, 0);
      s.addColorStop(0, "rgba(40,28,20,.42)");
      s.addColorStop(1, "rgba(40,28,20,0)");
      g.fillStyle = s;
      g.fillRect(x, y, l, 1 + rnd() * 3);
    }
    g.fillStyle = "#a9a59a";
    for (let i = 0; i < chips; i++) g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1 + rnd() * 2);
  };

  /** Light caught along the edge between two panels, broken where the paint has gone. */
  const edges = (g: CanvasRenderingContext2D, w: number, h: number, n: number) => {
    for (let j = 0; j <= n; j++) for (let x = 0; x < w; x += 6) {
      g.fillStyle = rnd() > 0.25 ? "#eef0f0" : "#70757a";
      g.fillRect(x, (j * h) / n - 1.5, 6, 3);
    }
  };
  const poly = (g: CanvasRenderingContext2D, colour: string, pts: [number, number][]) => {
    g.fillStyle = colour;
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x, y));
    g.fill();
  };
  // Six strips, one a panel: upper and lower starboard, belly, lower and upper port, spine.
  const W = 512, S = 40;
  const hullMap = canvas(W, S * 6, (g) => {
    [PALE, MID, DARK, MID, PALE, PALE].forEach((c, j) => { g.fillStyle = c; g.fillRect(0, j * S, W, S); });
    // A dark tip, and an anti-glare panel ahead of the glass.
    g.fillStyle = DARK;
    g.fillRect(0, 0, 26, 5 * S);
    g.fillStyle = INK;
    g.fillRect(0, 5 * S, 190, S);
    // Two raked flashes behind the cockpit.
    for (const j of [0, 1, 3, 4]) for (const [x, w] of [[122, 30], [162, 10]]) {
      const lean = j === 0 || j === 3 ? 34 : -34, x1 = j === 0 || j === 3 ? x : x + 34;
      poly(g, FLASH, [[x1, j * S], [x1 + w, j * S], [x1 + w + lean, (j + 1) * S], [x1 + lean, (j + 1) * S]]);
    }
    g.fillStyle = "rgba(12,13,16,.6)";
    for (const x of [214, 268, 330, 402, 460]) g.fillRect(x, 0, 2, S * 6);
    wear(g, W, S * 6, 60, 50);
    edges(g, W, S * 6, 6);
  });
  const podMap = canvas(256, 192, (g) => {
    g.fillStyle = PALE;
    g.fillRect(0, 0, 256, 192);
    [0, 1, 2, 3, 4, 5].forEach((j) => { if (j === 2 || j === 3) { g.fillStyle = j === 3 ? DARK : MID; g.fillRect(0, j * 32, 256, 32); } });
    g.fillStyle = DARK;
    g.fillRect(150, 0, 106, 192);
    g.fillStyle = FLASH;
    g.fillRect(138, 0, 7, 192);
    g.fillStyle = "rgba(12,13,16,.6)";
    for (const x of [44, 96, 188, 222]) g.fillRect(x, 0, 2, 192);
    wear(g, 256, 192, 40, 40);
    edges(g, 256, 192, 6);
  });
  /** u leading to trailing edge, v root to tip. */
  const wingMap = canvas(128, 256, (g) => {
    g.fillStyle = PALE;
    g.fillRect(0, 0, 128, 256);
    poly(g, DARK, [[40, 0], [128, 0], [128, 120], [40, 70]]);
    poly(g, FLASH, [[0, 158], [128, 120], [128, 146], [0, 184]]);
    poly(g, DARK, [[0, 196], [128, 158], [128, 256], [0, 256]]);
    g.fillStyle = "rgba(12,13,16,.6)";
    g.fillRect(96, 10, 2, 220);
    for (const y of [44, 100, 210]) g.fillRect(0, y, 128, 2);
    wear(g, 128, 256, 34, 16);
    g.fillStyle = "#eef0f0";
    g.fillRect(0, 0, 4, 256);
    g.fillRect(39, 0, 2, 256);
  });
  const finMap = canvas(64, 128, (g) => {
    g.fillStyle = PALE;
    g.fillRect(0, 0, 64, 128);
    g.fillStyle = DARK;
    g.fillRect(0, 0, 64, 30);
    poly(g, FLASH, [[0, 70], [64, 52], [64, 98], [0, 116]]);
    g.fillStyle = "rgba(12,13,16,.6)";
    g.fillRect(44, 0, 2, 128);
    wear(g, 64, 128, 16, 10);
    g.fillStyle = "#eef0f0";
    g.fillRect(0, 0, 3, 128);
  });
  const metalMap = canvas(64, 64, (g) => {
    g.fillStyle = "#cfd0d0";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(20,18,16,.45)";
    for (const x of [14, 32, 50]) g.fillRect(x, 0, 2, 64);
    wear(g, 64, 64, 14, 20);
  });

  const uPlanetDir = { value: PLANET.clone().setY(10).normalize() };
  const uGlow = U.uAccent;
  const skin = (map: THREE.Texture, tint: string, gloss: number, heat = 0, side: THREE.Side = THREE.FrontSide) =>
    new THREE.ShaderMaterial({
      vertexShader: HULL_V, fragmentShader: HULL_F, side,
      uniforms: { uSnap: U.uSnap, uMap: { value: map }, uTint: { value: new THREE.Color(tint) }, uGloss: { value: gloss }, uHeat: { value: heat }, uSolid: { value: 1 }, uInk: U.uInk, uSunDir, uPlanetDir, uGlow },
    });
  const mHull = skin(hullMap, "#ffffff", 0.35);
  const mPod = skin(podMap, "#ffffff", 0.35);
  const mWing = skin(wingMap, "#ffffff", 0.3);
  const mFin = skin(finMap, "#ffffff", 0.3);
  const mSteel = skin(metalMap, "#7d8289", 0.5);
  const mPale = skin(metalMap, PALE, 0.3);
  const mBare = skin(metalMap, "#8f8980", 0.5);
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
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const part = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const f = g.index ? g.toNonIndexed() : g;
    f.translate(x, y, z);
    parts.set(m, [...(parts.get(m) ?? []), f]);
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
  ]), mDark);

  // Cockpit: a cut-glass wedge with the pilot under it.
  part(new THREE.SphereGeometry(0.21, 8, 6), mSuit, 2.35, 0.86, 0);
  part(new THREE.BoxGeometry(0.1, 0.12, 0.28), mSoot, 2.54, 0.88, 0);
  part(new THREE.BoxGeometry(0.5, 0.4, 0.5), mDark, 2.2, 0.55, 0);
  part(new THREE.BoxGeometry(0.16, 0.8, 0.4), mDark, 1.86, 0.78, 0);
  const pane = (x: number, top: number, t: number, base: number, w: number): Cut => ({ x, at: [[top, t], [base, w], [base, -w], [top, -t]] });
  const glass = new THREE.Mesh(panels([pane(4.5, 0.34, 0.04, 0.3, 0.12), pane(3.1, 0.98, 0.16, 0.4, 0.38), pane(2.0, 1.24, 0.17, 0.5, 0.44), pane(0.9, 1.2, 0.06, 0.6, 0.36)]), mGlass);
  glass.renderOrder = 3;
  ship.add(glass);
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

    // Wing: a blade swept forward past the intakes, drooping to a point.
    part(blade([
      { lead: 0.1, trail: -4.6, y: -0.02, z: s * 1.8, thick: 0.17 },
      { lead: 0.5, trail: -2.9, y: -0.2, z: s * 3.6, thick: 0.11 },
      { lead: 2.0, trail: 0.0, y: -0.58, z: s * 5.9, thick: 0.06 },
      { lead: 3.7, trail: 3.3, y: -0.92, z: s * 7.5, thick: 0.015 },
    ]), mWing);
    // Canards; the port one is a paler spare.
    part(blade([{ lead: 5.0, trail: 3.5, y: -0.06, z: s * 0.55, thick: 0.05 }, { lead: 3.7, trail: 3.05, y: 0.12, z: s * 2.25, thick: 0.015 }]), m ? mPale : mSteel);
    // Fins canted out, and a pair of strakes under the engines.
    part(blade([{ lead: -2.3, trail: -5.3, y: 0.55, z: s * 1.55, thick: 0.09 }, { lead: -4.3, trail: -6.0, y: 1.9, z: s * 2.15, thick: 0.06 }, { lead: -5.7, trail: -6.5, y: 2.95, z: s * 2.6, thick: 0.02 }], [-s * 0.41 * s, s * 0.91]), mFin);
    part(blade([{ lead: -3.0, trail: -5.2, y: -0.6, z: s * 1.7, thick: 0.05 }, { lead: -4.6, trail: -5.6, y: -1.4, z: s * 2.2, thick: 0.015 }], [0.5, s * 0.86]), mDark);

    // A long gun under each shoulder, and two missiles on each wing.
    const bar = (x: number, h: number, w: number): Cut => ({ x, at: [[h, w], [-h, w], [-h, -w], [h, -w]] });
    part(panels([bar(1.5, 0.05, 0.05), bar(1.3, 0.17, 0.14), bar(-1.4, 0.2, 0.17), bar(-1.9, 0.05, 0.08)]), mDark, 1.2, -0.78, s * 1.32);
    part(panels([bar(1.5, 0.055, 0.055), bar(0, 0.055, 0.055)]), mSteel, 4.1, -0.78, s * 1.32);
    part(panels([bar(0.2, 0.1, 0.1), bar(-0.25, 0.1, 0.1)]), mSoot, 5.5, -0.78, s * 1.32);
    for (const [x, y, z] of [[0.1, -0.52, 3.3], [1.1, -0.74, 4.7]]) {
      part(panels([bar(1.75, 0.01, 0.01), bar(1.2, 0.12, 0.12), bar(-1.1, 0.12, 0.12), bar(-1.3, 0.06, 0.06)]), mPod, x, y, s * z);
      part(blade([{ lead: -0.6, trail: -1.25, y: 0, z: -0.42, thick: 0.02 }, { lead: -0.5, trail: -1.25, y: 0, z: 0.42, thick: 0.02 }]), mDark, x, y, s * z);
      part(new THREE.BoxGeometry(0.9, 0.3, 0.06), mDark, x - 0.2, y + 0.2, s * z);
    }
  }
  /* One mesh a material. In the halftone print a black shell stands round the whole ship, so its
     outline holds against the rings, which print in the same two tones. */
  const solid: THREE.BufferGeometry[] = [];
  for (const [m, list] of parts) {
    ship.add(new THREE.Mesh(mergeGeometries(list)!, m));
    for (const g of list) {
      const bare = new THREE.BufferGeometry().setAttribute("position", g.attributes.position);
      const welded = mergeVertices(bare, 1e-3);
      welded.computeVertexNormals();
      solid.push(welded);
    }
  }
  const shell = new THREE.Mesh(mergeGeometries(solid)!, new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * 0.2, 1.0); }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }`,
  }));
  ship.add(shell);

  /* ---- fire: a hot core and a longer sheath, stepped on the site's 80 ms beat ---- */
  const uBoost = { value: 0 };
  const plume = (len: number, r: number, gain: number, z: number) => {
    const g = new THREE.CylinderGeometry(r * 0.12, r, len, 6, 8, true);
    g.rotateZ(Math.PI / 2);
    g.translate(-len / 2, 0, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: U.uTime, uAccent: U.uAccent, uBoost, uGain: { value: gain }, uLen: { value: len } },
      vertexShader: `uniform float uTime; uniform float uBoost; uniform float uLen; varying float vA;
        void main(){ float beat = floor(uTime * 12.5); float f = fract(sin(beat * 12.98) * 437.5);
          vA = -position.x / uLen; vec3 p = position; p.x *= 0.82 + 0.2 * f + uBoost * 0.9;
          p.yz *= 1.0 + 0.16 * sin(vA * 26.0) * (1.0 - vA);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform vec3 uAccent; uniform float uGain; varying float vA;
        void main(){ float a = pow(1.0 - vA, 1.6) * uGain * (0.8 + 0.35 * sin(vA * 26.0));
          gl_FragColor = vec4(mix(uAccent, vec3(1.0, 0.95, 0.86), 0.25 + 0.6 * pow(1.0 - vA, 3.0)) * a, 1.0); }`,
    }));
    m.position.set(-6.45, -0.02, z);
    ship.add(m);
  };
  for (const z of [-1.31, 1.31]) {
    plume(9.5, 0.62, 0.5, z);
    plume(4.2, 0.42, 1, z);
  }

  const lamp = (x: number, y: number, z: number, r: number, colour: THREE.Color) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(r), new THREE.MeshBasicMaterial({ color: colour }));
    m.position.set(x, y, z);
    ship.add(m);
    return m;
  };
  const lamps = [lamp(3.4, -0.9, 7.45, 0.15, U.uAccent.value), lamp(3.4, -0.9, -7.45, 0.15, U.uAccent.value), lamp(-6.1, 2.95, 2.6, 0.13, U.uAccent.value)];

  /* ---- sky: warm dust along one band, the palette in the haze ---- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uAccent2: U.uAccent2, uZen: U.uZen },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${NOISE}
      uniform vec3 uAccent2; uniform vec3 uZen; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = mix(vec3(0.020, 0.024, 0.052), uZen * 0.5, 0.35);
        float band = dot(d, normalize(vec3(0.42, 0.86, 0.28)));
        vec2 q = vec2(atan(d.z, d.x) * 2.2, d.y * 3.4);
        float n = fbm(q * 1.7 + 4.0), m = fbm(q * 3.9 + 21.0);
        float w = exp(-pow((band - 0.42 + (n - 0.5) * 0.5) * 3.4, 2.0));
        c += (uAccent2 * 0.65 + vec3(0.10, 0.07, 0.09)) * w * smoothstep(0.18, 0.7, n);
        c += vec3(0.36, 0.22, 0.17) * w * w * smoothstep(0.45, 0.8, m) * 0.75;
        c *= 1.0 - 0.6 * w * smoothstep(0.52, 0.72, fbm(q * 2.6 + 50.0));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  sky.renderOrder = -3;
  scene.add(sky);
  // Two sizes of star, points of one and two low-res pixels, riding with the camera like the sky.
  const stars = [[1500, 1.0, "#8f93a8"], [170, 2.0, "#f4ecd8"]].map(([n, size, colour]) => {
    const p: number[] = [];
    for (let i = 0; i < (n as number); i++) {
      const y = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y) * 1100;
      p.push(Math.cos(a) * r, y * 1100, Math.sin(a) * r);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    const s = new THREE.Points(g, new THREE.PointsMaterial({ size: size as number, sizeAttenuation: false, color: colour as string, depthWrite: false }));
    s.renderOrder = -2;
    scene.add(s);
    return s;
  });

  /* ---- the planet, banded, with the rings' shadow lying across it ---- */
  const planet = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R, 64, 40), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uSunDir, uC: { value: PLANET } },
    vertexShader: `varying vec3 vN; varying vec3 vWP; void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${NOISE}${RINGS}
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uC; varying vec3 vN; varying vec3 vWP;
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vWP);
        float lat = n.y, lon = atan(n.z, n.x);
        float warp = (fbm(vec2(lon * 5.0 + uTime * 0.01, lat * 16.0)) - 0.5) * 0.075;
        float b = vn(vec2((lat + warp) * 11.0, 2.0)) * 0.65 + vn(vec2((lat + warp) * 31.0, 5.0)) * 0.35;
        vec3 c = mix(vec3(0.60, 0.31, 0.20), vec3(0.93, 0.72, 0.47), smoothstep(0.22, 0.62, b));
        c = mix(c, vec3(0.98, 0.88, 0.70), smoothstep(0.62, 0.85, b));
        c = mix(c, vec3(0.44, 0.27, 0.27), smoothstep(0.45, 0.95, abs(lat)) * 0.7);
        vec2 s = vec2(lon + 1.15, (lat - 0.33) * 2.4);
        float eye = length(s) + warp;
        c = mix(c, vec3(0.99, 0.86, 0.68), smoothstep(0.24, 0.19, eye));
        c = mix(c, vec3(0.62, 0.26, 0.16), smoothstep(0.16, 0.12, eye));
        float lit = smoothstep(-0.10, 0.85, dot(n, uSunDir));
        // Follow the light back to the ring plane: where it crossed ice, this spot is in shade.
        vec3 rel = vWP - uC; float t = -rel.y / uSunDir.y;
        if (t > 0.0) lit *= 1.0 - 0.72 * smoothstep(0.1, 0.6, belts(length((rel + uSunDir * t).xz), 2.0));
        c *= lit * 0.98;
        c += vec3(0.95, 0.56, 0.32) * pow(1.0 - max(dot(n, v), 0.0), 4.0) * smoothstep(-0.15, 0.5, dot(n, uSunDir)) * 0.7;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  planet.position.copy(PLANET);
  scene.add(planet);

  /* ---- the rings: belts far off, streaming grain close by ---- */
  const ringGeo = new THREE.RingGeometry(190, 780, 160, 1);
  ringGeo.rotateX(-Math.PI / 2);
  const rings = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { uTime: U.uTime, uInk: U.uInk, uSunDir, uC: { value: PLANET } },
    vertexShader: `varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${NOISE}${RINGS}
      uniform float uTime; uniform float uInk; uniform vec3 uSunDir; uniform vec3 uC; varying vec3 vWP;
      void main(){
        vec3 rel = vWP - uC; float r = length(rel.xz), eye = distance(cameraPosition, vWP);
        float d = belts(r, fwidth(r));
        // Along the orbit, moving with the ice; the grain is long and thin, and gone by the time it would shimmer.
        float along = atan(rel.x, rel.z) * 430.0 + uTime * ${SPEED.toFixed(1)};
        float near = smoothstep(230.0, 40.0, eye);
        float grain = vn(vec2(along * 0.10, r * 1.5)) * 0.6 + vn(vec2(along * 0.32, r * 4.0)) * 0.4;
        d *= mix(1.0, 0.55 + 0.9 * grain, near);
        vec3 c = mix(vec3(0.24, 0.24, 0.34), vec3(0.90, 0.82, 0.74), smoothstep(0.1, 0.9, d));
        // The planet's own shadow falls back across them.
        vec3 toSun = uSunDir; float q = dot(rel, toSun);
        float off = length(rel - toSun * q);
        float shade = q < 0.0 ? smoothstep(${(PLANET_R - 5).toFixed(1)}, ${(PLANET_R + 5).toFixed(1)}, off) : 1.0;
        c *= 0.10 + 0.82 * shade;
        // Dimmer and thinner underfoot: it is a sheet of ice with space below it, not a floor.
        float under = smoothstep(150.0, 30.0, eye);
        c *= 1.0 - 0.45 * under;
        // In print the rings behind the ship go down to their brightest lines, to leave it clear.
        c *= 1.0 - 0.62 * uInk * smoothstep(330.0, 180.0, eye);
        gl_FragColor = vec4(c, clamp(d * 1.1 - 0.04 - 0.1 * under, 0.0, 0.92));
      }`,
  }));
  rings.position.copy(PLANET);
  rings.renderOrder = 1;
  scene.add(rings);

  /* ---- ice: a few hundred lumps in and above the plane, carried past in the vertex shader ---- */
  const LANE = 300;
  const iceMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uSnap: U.uSnap, uSunDir },
    vertexShader: `uniform float uTime; uniform vec2 uSnap; attribute vec4 aAt; attribute vec4 aSpin; varying vec3 vN; varying vec3 vWP; varying float vFade;
      void main(){
        float a = aSpin.w + uTime * aSpin.x; vec3 ax = normalize(aSpin.xyz + 0.01);
        vec3 p = position * aAt.w, n = normal; float cs = cos(a), sn = sin(a);
        p = p * cs + cross(ax, p) * sn + ax * dot(ax, p) * (1.0 - cs);
        n = n * cs + cross(ax, n) * sn + ax * dot(ax, n) * (1.0 - cs);
        float x = mod(aAt.x - uTime * ${SPEED.toFixed(1)}, ${LANE.toFixed(1)}) - ${(LANE / 2).toFixed(1)};
        vec3 w = p + vec3(x, aAt.y, aAt.z);
        // Lumps grow in and shrink out at the two ends of the lane, so none of them pops.
        float end = smoothstep(${(LANE / 2).toFixed(1)}, ${(LANE / 2 - 30).toFixed(1)}, abs(x));
        w = mix(vec3(x, aAt.y, aAt.z), w, end);
        vN = n; vWP = w; vFade = end;
        vec4 q = projectionMatrix * viewMatrix * vec4(w, 1.0);
        q.xy = floor(q.xy / q.w * uSnap + 0.5) / uSnap * q.w; gl_Position = q; }`,
    fragmentShader: `uniform vec3 uSunDir; varying vec3 vN; varying vec3 vWP; varying float vFade;
      void main(){ vec3 n = normalize(vN); float s = max(dot(n, uSunDir), 0.0);
        vec3 c = vec3(0.62, 0.58, 0.58) * (vec3(0.13, 0.13, 0.19) + vec3(1.05, 0.96, 0.8) * s + vec3(0.2, 0.13, 0.09) * max(-n.z, 0.0));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const lump = k.facet(new THREE.IcosahedronGeometry(1, 1), 0.42);
  const ice = new THREE.InstancedBufferGeometry();
  ice.setAttribute("position", lump.attributes.position);
  ice.setAttribute("normal", lump.attributes.normal);
  const N = 420, at: number[] = [], spin: number[] = [];
  for (let i = 0; i < N; i++) {
    const big = i < 30;
    // Most of it lies in the plane; a little drifts up beside the ship, never in the lane it flies.
    const z = -150 + rnd() * 170, lift = big ? rnd() * 2 : rnd() ** 4 * 22;
    at.push(rnd() * LANE, RING_Y + lift, z, big ? 1.3 + rnd() * 2.4 : 0.12 + rnd() ** 3 * 0.9);
    spin.push(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() * 6.28);
  }
  ice.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  ice.setAttribute("aSpin", new THREE.InstancedBufferAttribute(new Float32Array(spin), 4));
  ice.instanceCount = N;
  const iceMesh = new THREE.Mesh(ice, iceMat);
  iceMesh.frustumCulled = false;
  scene.add(iceMesh);

  /* ---- company: a shepherd moon, and an ore barge going the same way ---- */
  const MOON = new THREE.Vector3(-430, 34, -470);
  const mMoon = k.psx({ map: k.tex.tPlain, tint: "#cfc2ae", amb: "#1c1d28", sun: "#fff0d6", fogAmt: 0, uv: 2 });
  mMoon.uniforms.uLightDir = uSunDir;
  const moon = k.mesh(k.facet(new THREE.IcosahedronGeometry(15, 3), 1.4), mMoon, scene, MOON.x, MOON.y, MOON.z);
  const flash = k.flare(scene, MOON.x, MOON.y, MOON.z + 14, 15);

  const barge = new THREE.Group();
  scene.add(barge);
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z = 0) => k.mesh(new THREE.BoxGeometry(w, h, d), m, barge, x, y, z);
  box(30, 0.8, 1.6, mDark, 0, 0);
  for (let i = 0; i < 6; i++) box(3.6, 2.6 + (i % 3) * 0.5, 3.4, [mBare, mSteel, mPale][(i * 2) % 3], -9 + i * 4.1, 1.4 + (i % 3) * 0.2);
  box(3.2, 4.6, 3.2, mPale, 16, 1.4);
  box(1.4, 1.2, 1.4, mDark, 16.4, 4.2);
  box(4, 3.2, 3.6, mSteel, -15.5, 0.6);
  const bargeLamps = [[17.6, 2.4], [16.4, 5.1], [-9, 4], [3.4, 4.2], [-17.6, 0.6]].map(([x, y]) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: "#ffe2a8" }));
    m.position.set(x, y, 1.9);
    barge.add(m);
    return m;
  });

  let tRoll = -99, tCall = -99, tMoon = -99;
  const ROLL = 2.6;
  const pivot = new THREE.Vector3();
  const eye = new THREE.Vector3();

  return {
    scene,
    cam,
    fog: [400, 1400],
    fov: [38, 54],
    limits: { pitch: [-0.55, 0.42], zoom: [0.6, 2.2] },
    labels: [],
    eggs: [
      { id: "cruise-roll", r: 70, at: (v) => { v.copy(ship.position); }, fire: (t) => { if (t - tRoll > ROLL) tRoll = t; } },
      { id: "cruise-barge", r: 38, at: (v) => { v.copy(barge.position); }, fire: (t) => { tCall = t; } },
      { id: "cruise-moon", r: 30, at: (v) => { v.copy(MOON); }, fire: (t) => { tMoon = t; } },
    ],
    update(t) {
      shell.visible = U.uInk.value > 0;
      // Flown by hand: it wanders, and banks into the way it is wandering.
      const e = Math.min(1, Math.max(0, (t - tRoll) / ROLL)), roll = e * e * (3 - 2 * e) * Math.PI * 2;
      const kick = pulse(t - tRoll, ROLL + 0.8);
      const bank = Math.sin(t * 0.37) * 0.13 + Math.sin(t * 0.91 + 1) * 0.035;
      ship.position.set(Math.sin(t * 0.21) * 0.5 + kick * 1.6, Math.sin(t * 0.43) * 0.28 + kick * 0.5, Math.sin(t * 0.37 - 1.2) * 0.45);
      ship.rotation.set(0.2 + bank + roll, Math.sin(t * 0.29) * 0.035, Math.cos(t * 0.43) * 0.03 + kick * 0.06, "YZX");
      uBoost.value = kick;
      // Running lights: two short winks on the tips, the fin on the off beat.
      const beat = Math.floor(t * 12.5) % 20;
      lamps[0].visible = lamps[1].visible = beat < 2 || beat === 4 || beat === 5;
      lamps[2].visible = beat > 9 && beat < 13;

      barge.position.set(-92 - ((t * 0.45) % 190), -11, -230);
      const call = t - tCall < 3.2;
      bargeLamps.forEach((m, i) => {
        const b = Math.floor(t * 12.5);
        m.visible = call ? (b >> 1) % 5 === i || b % 6 < 2 : (b + i * 9) % 30 < 22;
        m.scale.setScalar(call ? 2.2 : 1);
      });
      moon.rotation.y = t * 0.02;
      const em = pulse(t - tMoon, 1.8);
      flash.g.visible = em > 0;
      flash.mat.opacity = em * 0.7;

      // Alongside and a little ahead, looking back across the nose, swinging slowly.
      const tall = cam.aspect < 1;
      const a = 0.62 + Math.sin(t * 0.05) * 0.18 + view.px * 0.12 - view.yaw;
      const dist = tall ? 26.5 : 24.5;
      eye.set(Math.sin(a) * dist, 6 - view.py * 0.8, Math.cos(a) * dist);
      cam.position.copy(eye);
      pivot.set(tall ? 0.4 : -0.5, 0.2, 0);
      cam.up.set(0.1, 1, 0).normalize();
      cam.lookAt(pivot);
      k.orbit(cam, pivot);
      if (cam.position.y < RING_Y + 2) cam.position.y = RING_Y + 2;
      flash.g.quaternion.copy(cam.quaternion);
      sky.position.copy(cam.position);
      for (const s of stars) s.position.copy(cam.position);
    },
    readout() {
      return [
        ["Lat", k.dms(0.0021 + ship.position.y * 0.001, "N", "S", 2)],
        ["Lon", k.dms((U.uTime.value * 0.02) % 180, "E", "W", 3)],
        ["Elev", `${(ship.position.y - RING_Y).toFixed(1)} m`],
        ["Brg", `${k.pad(Math.round(k.bearing(cam)), 3)}°`],
        ["Grid", k.gridRef(cam.position.x, cam.position.z, 40)],
      ];
    },
  };
}
