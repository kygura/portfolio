/** Sheet · Sortie: a single-seat fighter cruising through open space, seen from
 *  high on its quarter. Drag to come down beside it, or round it.
 *
 *  An original ship: an overlong needle nose with a knife edge down each side,
 *  small canards, the pilot far back under a faceted canopy, blade wings that curve
 *  forward and droop to a point, and a single big engine on a neck behind. Hard-edged
 *  paint: every fold catches the light, with dark roots and spine and pale stripes.
 *
 *  Tap the cockpit for a roll, the engine for the afterburner.
 *
 *  Ship space: +x forward, +y up, +z starboard. */
import * as THREE from "three";
import { burst, type PsxKit, type SceneDef } from "./psx";

type P3 = [number, number, number];
/** Paint slots, resolved to palette colours in the hull shader. */
const HULL = 0, PALE = 1, DARK = 2, GLASS = 3, GLOW = 4;
/** Which part a triangle belongs to, so the shader knows what markings to draw on it. */
const PLAIN = 0, NOSE = 1, FLANK = 2, WING = 3, FIN = 4, CANOPY = 5, SPINE = 6, CHEEK = 7, ENGINE = 8;

/** Flat-shaded triangles with one paint slot each, gathered into a single mesh. */
function shell() {
  const pos: number[] = [], nor: number[] = [], paint: number[] = [], rim: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  /** `edge`: for each corner, how far it is from the two long edges of its panel. */
  const tri = (p: P3, q: P3, r: P3, slot: number, part = PLAIN, edge = [9, 9, 9, 9, 9, 9]) => {
    n.crossVectors(b.set(...q).sub(a.set(...p)), c.set(...r).sub(a));
    if (n.lengthSq() < 1e-10) return;
    n.normalize();
    for (const v of [p, q, r]) {
      pos.push(...v);
      nor.push(n.x, n.y, n.z);
      paint.push(slot, part);
    }
    rim.push(...edge);
  };
  const quad = (p: P3, q: P3, r: P3, s: P3, slot: number, part = PLAIN, e?: [number, number]) => {
    const [a0, b0] = e ?? [9, 9];
    // Corners run p, q across the back of the panel and r, s across the front.
    tri(p, q, r, slot, part, e ? [0, a0, a0, 0, b0, 0] : undefined);
    tri(p, r, s, slot, part, e ? [0, a0, b0, 0, 0, b0] : undefined);
  };
  const gap = (p: P3, q: P3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  /** Skin over rings of equal length, closed at both ends. Rings run front to back, each clockwise seen from the front. */
  const loft = (rings: P3[][], slot: (seg: number, side: number) => number, capSlot = DARK, part: (seg: number, side: number) => number = () => PLAIN) => {
    const m = rings[0].length;
    for (let i = 0; i < rings.length - 1; i++)
      for (let j = 0; j < m; j++) {
        const k = (j + 1) % m;
        quad(rings[i + 1][j], rings[i + 1][k], rings[i][k], rings[i][j], slot(i, j), part(i, j), [gap(rings[i + 1][j], rings[i + 1][k]), gap(rings[i][j], rings[i][k])]);
      }
    const first = rings[0], last = rings[rings.length - 1];
    for (let j = 1; j < m - 1; j++) {
      tri(first[0], first[j], first[j + 1], capSlot);
      tri(last[0], last[j + 1], last[j], capSlot);
    }
  };
  /** A thin blade between two chords, each [leading edge, trailing edge]: sharp edges, a ridge between them. */
  const blade = (root: [P3, P3], tip: [P3, P3], thick: [number, number], up: P3, part = PLAIN, ridge = 0.42) => {
    const mid = (c2: [P3, P3], t: number, s: number): P3 =>
      [0, 1, 2].map((i) => c2[0][i] + (c2[1][i] - c2[0][i]) * ridge + up[i] * t * s) as P3;
    for (const s of [1, -1]) {
      const r = mid(root, thick[0], s), t = mid(tip, thick[1], s);
      const front: [P3, P3, P3, P3] = [root[0], tip[0], t, r], back: [P3, P3, P3, P3] = [r, t, tip[1], root[1]];
      for (const f of [front, back]) {
        // Wind each face to look along its own side of the blade.
        n.crossVectors(b.set(...f[1]).sub(a.set(...f[0])), c.set(...f[2]).sub(a));
        if (n.x * up[0] + n.y * up[1] + n.z * up[2] > 0 === s > 0) quad(...f, HULL, part);
        else quad(f[3], f[2], f[1], f[0], HULL, part);
      }
    }
  };
  const geometry = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("paint", new THREE.Float32BufferAttribute(paint, 2));
    g.setAttribute("rim", new THREE.Float32BufferAttribute(rim, 2));
    return g;
  };
  return { loft, blade, geometry };
}

function buildShip() {
  const S = shell();

  /* Eight-sided hull section: ridge, shoulders, a sharp chine at the widest point, flat belly. */
  const ring = (x: number, w: number, top: number, bot: number, y = 0): P3[] => [
    [x, y + top, 0], [x, y + top * 0.72, w * 0.5], [x, y, w], [x, y - bot * 0.8, w * 0.55],
    [x, y - bot, 0], [x, y - bot * 0.8, -w * 0.55], [x, y, -w], [x, y + top * 0.72, -w * 0.5],
  ];
  S.loft(
    [
      ring(9.4, 0.05, 0.03, 0.03, -0.16),
      ring(6.2, 0.34, 0.2, 0.14, -0.12),
      ring(5.6, 0.39, 0.23, 0.16, -0.11),
      ring(1.4, 0.76, 0.42, 0.3, -0.03),
      ring(-1.2, 1.02, 0.56, 0.42),
      ring(-3.6, 1.18, 0.66, 0.46),
      ring(-5.2, 0.72, 0.5, 0.36),
    ],
    (_, j) => (j >= 3 && j <= 4 ? DARK : HULL), DARK,
    (_, j) => (j === 0 || j === 7 ? NOSE : FLANK),
  );

  /* Canopy: a faceted wedge, far back, running into a spine. */
  const hood = (x: number, w: number, base: number, top: number): P3[] => [
    [x, top, w * 0.34], [x, base, w], [x, base - 0.2, 0], [x, base, -w], [x, top, -w * 0.34],
  ];
  S.loft(
    [hood(0.9, 0.12, 0.38, 0.42), hood(-0.55, 0.56, 0.44, 1.12), hood(-1.95, 0.62, 0.5, 1.34), hood(-2.25, 0.62, 0.5, 1.34), hood(-3.5, 0.48, 0.5, 1.08), hood(-5.3, 0.18, 0.42, 0.62)],
    (i, j) => (i < 2 ? GLASS : i === 2 ? PALE : j === 4 ? DARK : HULL), DARK,
    (i) => (i < 2 ? CANOPY : i === 2 ? PLAIN : SPINE),
  );

  for (const s of [1, -1]) {
    /* Intake cheeks: a raked wedge each side of the cockpit, open and dark in front. */
    const cheek = (x: number, z0: number, z1: number, y0: number, y1: number): P3[] => {
      const r: P3[] = [[x, y1, s * z0], [x - 0.35, y1 - 0.08, s * z1], [x - 0.5, y0, s * z1], [x - 0.15, y0, s * z0]];
      return s > 0 ? r : r.reverse();
    };
    S.loft([cheek(-0.7, 0.62, 1.3, 0, 0.5), cheek(-3.4, 0.55, 1.42, -0.05, 0.62), cheek(-5, 0.4, 0.8, 0, 0.42)], () => HULL, DARK, () => CHEEK);

    /* Wing: one blade growing out of the hull, its leading edge curving forward as it droops to a point. */
    const up: P3 = [0, 1, 0];
    const rib = (lead: number, trail: number, y: number, z: number): [P3, P3] => [[lead, y, s * z], [trail, y, s * z]];
    const root = rib(-1.6, -5.1, 0.08, 0.9), inner = rib(-1.25, -3.75, -0.12, 3.2), outer = rib(0.2, -1.15, -0.5, 5.4), tip = rib(3.0, 2.85, -0.95, 7.7);
    S.blade(root, inner, [0.18, 0.12], up, WING, 0.32);
    S.blade(inner, outer, [0.12, 0.07], up, WING, 0.32);
    S.blade(outer, tip, [0.07, 0.015], up, WING, 0.32);

    /* Canards: small swept blades on the needle. */
    S.blade([[4.9, -0.06, s * 0.35], [3.5, -0.06, s * 0.5]], [[3.6, 0.1, s * 2.0], [3.1, 0.1, s * 2.0]], [0.05, 0.015], up);

    /* Tail fins, canted out on the engine block. */
    S.blade([[-6.1, 0.35, s * 0.8], [-7.9, 0.35, s * 0.85]], [[-9.2, 2.0, s * 2.0], [-9.5, 2.0, s * 2.02]], [0.1, 0.015], [0, 0.85, -0.5 * s], FIN);
  }

  /* Engine: a dark neck, then a six-sided block wider than the hull, with a raked mouth. */
  const hex = (x: number, w: number, h: number, rake = 0): P3[] => [
    [x + rake, h, w * 0.55], [x, 0, w], [x + rake * 0.4, -h * 0.8, w * 0.55],
    [x + rake * 0.4, -h * 0.8, -w * 0.55], [x, 0, -w], [x + rake, h, -w * 0.55],
  ];
  S.loft([hex(-4.9, 0.55, 0.38), hex(-5.8, 0.6, 0.4)], () => DARK);
  S.loft([hex(-5.45, 0.66, 0.42, 0.2), hex(-6.0, 1.0, 0.62, 0.1), hex(-7.6, 1.06, 0.62), hex(-8.4, 0.8, 0.48, -0.35)], (i) => (i === 0 ? DARK : i === 2 ? DARK : HULL), DARK, () => ENGINE);
  S.loft([hex(-8.35, 0.66, 0.38, -0.35), hex(-8.5, 0.6, 0.34, -0.35)], () => GLOW, GLOW);
  return S.geometry();
}

const HULL_V = `
uniform vec2 uSnap; attribute vec2 paint; attribute vec2 rim; varying vec3 vN; varying vec3 vWP; varying vec3 vP; varying vec2 vPaint; varying vec2 vRim;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal); vWP = wp.xyz; vP = position; vPaint = paint; vRim = rim;
  vec4 p = projectionMatrix * viewMatrix * wp;
  p.xy = floor(p.xy / p.w * uSnap + 0.5) / uSnap * p.w;
  gl_Position = p;
}`;
/* One hard key, a weak fill in the palette's deep colour from the other side, a tight glint. */
const HULL_F = `
uniform vec3 uAccent; uniform vec3 uAccent2; uniform vec3 uFogColor; uniform vec3 uZen; uniform vec3 uKey; uniform vec3 uFill; uniform float uLow; uniform float uInk;
varying vec3 vN; varying vec3 vWP; varying vec3 vP; varying vec2 vPaint; varying vec2 vRim;
// Paint slots past the modelled ones: two darker tones of the accent, black line, light along an edge.
// Large dark areas take the deep tone, not grey: against open space grey reads as a hole in the ship.
const float MID = 5.0, INK = 6.0, TRIM = 7.0, LOW = 8.0;
bool band(float x, float a, float b){ return x > a && x < b; }
/** Markings, worked out from the place on the ship. All hard steps, none thinner than a pixel of the scene. */
float mark(float slot, float part){
  float x = vP.x, z = abs(vP.z), rim = min(vRim.x, vRim.y);
  if (part < 0.5) return slot;
  if (part < 2.5) {
    if (slot > 0.5) return slot;
    if (x > 8.0) return 1.0;
    bool top = part < 1.5;
    // Two raked flashes on the needle, an anti-glare panel ahead of the glass.
    if (top && band(x, 0.6, 3.6) && z < 0.12) return 2.0;
    float k = x + z * 1.5;
    if (band(k, 5.0, 5.75) || band(k, 4.4, 4.68)) return 1.0;
    if (rim < 0.075) return TRIM;
    if (band(x, 1.9, 2.07) || band(x, -0.4, -0.23) || band(x, -2.9, -2.73)) return INK;
    return top ? 0.0 : MID;
  }
  if (part < 3.5) {
    // Leading and trailing edge at this point of the span, as the ribs have them.
    float lead = z < 3.2 ? mix(-1.6, -1.25, (z - 0.9) / 2.3) : z < 5.4 ? mix(-1.25, 0.2, (z - 3.2) / 2.2) : mix(0.2, 3.0, (z - 5.4) / 2.3);
    float trail = z < 3.2 ? mix(-5.1, -3.75, (z - 0.9) / 2.3) : z < 5.4 ? mix(-3.75, -1.15, (z - 3.2) / 2.2) : mix(-1.15, 2.85, (z - 5.4) / 2.3);
    float c = (lead - x) / (lead - trail), out_ = z + 1.0 * c;
    if (out_ > 6.35) return 1.0;
    if (lead - x < 0.17) return TRIM;
    if (band(out_, 5.3, 5.95)) return 1.0;
    if (abs(c - 0.32) * (lead - trail) < 0.08) return TRIM;
    if (c > 0.32 && z < 1.9 + 1.0 * c) return LOW;
    if (c > 0.32 && band(z - 1.0 * c, 1.9, 2.07)) return INK;
    if (c > 0.32 && band(z, 3.85, 4.02)) return INK;
    if (c < 0.32 && band(z, 2.6, 2.77)) return INK;
    if (band(c, 0.74, 0.8) && z < 3.9) return INK;
    return c > 0.32 ? MID : 0.0;
  }
  if (part < 4.5) {
    float h = (vP.y - 0.35) / 1.65, lead = mix(-6.1, -9.2, h);
    if (band(h + (lead - x) * 0.12, 0.5, 0.74)) return 1.0;
    if (lead - x < 0.2) return TRIM;
    return h < 0.16 ? LOW : 0.0;
  }
  // Canopy: dark frames round each pane.
  if (part < 5.5) return rim < 0.07 || band(x, -0.63, -0.47) || band(x, -1.35, -1.2) ? INK : slot;
  if (part < 6.5) {
    if (slot > 0.5) return slot;
    return rim < 0.09 ? TRIM : 0.0;
  }
  if (part < 7.5) {
    // A pale lip on the intake, a band further back.
    if (x > -1.12 || band(x, -3.75, -3.55)) return 1.0;
    if (band(x, -2.4, -2.23)) return INK;
    return rim < 0.075 ? TRIM : 0.0;
  }
  if (slot > 0.5) return slot;
  if (band(x, -6.5, -6.25)) return 1.0;
  if (band(x, -7.05, -6.88)) return INK;
  return rim < 0.09 ? TRIM : 0.0;
}
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vWP);
  float key = max(dot(n, uKey), 0.0), fill = max(dot(n, uFill), 0.0);
  vec3 r = reflect(-v, n);
  float glint = pow(max(dot(r, uKey), 0.0), 18.0);
  float paint = mark(floor(vPaint.x + 0.5), floor(vPaint.y + 0.5));
  vec3 base = uAccent; float gloss = 0.25;
  if (paint > 7.5) { base = uAccent * mix(0.36, 0.72, uInk); }
  else if (paint > 6.5) { base = mix(uAccent, vec3(1.0, 0.95, 0.88), 0.62); }
  else if (paint > 5.5) { base = vec3(0.035); gloss = 0.0; }
  else if (paint > 4.5) { base = uAccent * 0.6; }
  else if (paint > 3.5) { gl_FragColor = vec4(mix(uAccent, vec3(1.0, 0.97, 0.9), 0.75), 1.0); return; }
  else if (paint > 2.5) { base = mix(uZen, vec3(0.75, 0.85, 0.9), 0.34 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 2.0)); gloss = 1.2; }
  else if (paint > 1.5) { base = mix(uFogColor, vec3(0.2), 0.5) * 0.75; gloss = 0.2;
    // In the print the dark parts stay a field of dots, or the neck would vanish and leave the engine adrift.
    base = mix(base, vec3(0.55), uInk); }
  else if (paint > 0.5) { base = vec3(0.9, 0.87, 0.8); }
  // Brought down beside the ship, the camera carries a light, or the flanks would sit in the dark.
  vec3 c = base * (0.24 + 0.92 * key + uLow * (0.1 + 0.5 * max(dot(n, v), 0.0))) + mix(base, uAccent2, 0.6) * fill * 0.35 + vec3(1.0, 0.95, 0.86) * glint * gloss;
  gl_FragColor = vec4(c, 1.0);
}`;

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
attribute vec4 line; attribute float from; varying float vS; varying float vSeed;
vec3 path(float s, float len){ return vec3(-from - s * len, line.xy * (1.0 + 7.0 * s * s)); }
void main(){
  // position: how far along the line, which side of it, and its seed. line: offset, length, width. from: where it starts.
  float s = position.x, seed = position.z, beat = floor(uTime * 12.5);
  float len = line.z * (0.86 + 0.28 * fract(sin(beat * 12.98 + seed * 78.2) * 437.5)) * (1.0 + uBurn * 0.7);
  mat4 m = projectionMatrix * modelViewMatrix;
  vec4 p = m * vec4(path(s, len), 1.0), q = m * vec4(path(s + 0.03, len), 1.0);
  vec2 d = normalize((q.xy / q.w - p.xy / p.w) * uPort + 1e-5);
  float w = line.w * (1.0 + uBurn * 0.6) * pow(1.0 - s, 1.2) * smoothstep(-0.05, 0.04, s);
  float px = max(w * projectionMatrix[1][1] / p.w * uPort.y, uInk > 0.5 ? 2.6 : 1.0);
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

  /** 0 from above, 1 once dragged down level with the ship. */
  const low = { value: 0 };
  const hull = new THREE.ShaderMaterial({
    vertexShader: HULL_V, fragmentShader: HULL_F,
    uniforms: {
      uSnap: U.uSnap, uAccent: U.uAccent, uAccent2: U.uAccent2, uFogColor: U.uFogColor, uZen: U.uZen,
      uKey: { value: new THREE.Vector3(0.25, 0.72, -0.65).normalize() },
      uFill: { value: new THREE.Vector3(-0.5, 0.25, 0.85).normalize() },
      uLow: low, uInk: U.uInk,
    },
  });
  const ship = new THREE.Group();
  ship.add(new THREE.Mesh(buildShip(), hull));
  scene.add(ship);

  /* Exhaust: a sheaf of drawn lines behind the engine, mirrored left and right. Each line is [height, side, length, width, start]. */
  const burn = { value: 0 }, port = { value: new THREE.Vector2(320, 180) };
  const LINES = [
    [0, 0, 30, 0.09, 0], [0.2, 0.22, 26, 0.055, 0], [-0.21, 0.42, 21, 0.055, 0], [0.4, 0.62, 16, 0.05, 0], [-0.42, -0.22, 18, 0.05, 0.5],
  ];
  const tPos: number[] = [], tLine: number[] = [], tFrom: number[] = [], tIdx: number[] = [];
  const STEPS = 20;
  for (const e of [-1, 1]) LINES.forEach(([y, z, len, w, from], i) => {
    if (e < 0 && z === 0) return;
    const n = tPos.length / 3, seed = (i * 0.37 + (e > 0 ? 0.19 : 0)) % 1;
    for (let k = 0; k <= STEPS; k++) for (const side of [-1, 1]) {
      tPos.push(k / STEPS, side, seed);
      tLine.push(y, z * e, len, w);
      tFrom.push(from);
      if (k < STEPS && side < 0) tIdx.push(n + k * 2, n + k * 2 + 1, n + k * 2 + 2, n + k * 2 + 1, n + k * 2 + 3, n + k * 2 + 2);
    }
  });
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.Float32BufferAttribute(tPos, 3));
  trailGeo.setAttribute("line", new THREE.Float32BufferAttribute(tLine, 4));
  trailGeo.setAttribute("from", new THREE.Float32BufferAttribute(tFrom, 1));
  trailGeo.setIndex(tIdx);
  const trail = new THREE.Mesh(trailGeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uAccent: U.uAccent, uTime: U.uTime, uBurn: burn, uInk: U.uInk, uPort: port },
    vertexShader: TRAIL_V, fragmentShader: TRAIL_F,
  }));
  trail.position.set(-8.6, -0.02, 0);
  trail.frustumCulled = false;
  ship.add(trail);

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
    labels: [{ name: "Sortie", sub: "single seat", at: (v) => { v.set(-1.5, 2, 0); ship.localToWorld(v); } }],
    eggs: [
      { id: "sortie-roll", r: 46, at: (v) => { v.set(-1, 0.8, 0); ship.localToWorld(v); }, fire: (t) => { if (t - tRoll > 1.7) tRoll = t; } },
      { id: "sortie-burn", r: 40, at: (v) => { v.set(-8, 0, 0); ship.localToWorld(v); }, fire: (t) => { flown += surge(t - tBurn); tBurn = t; } },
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
      const el = (52 + 4 * Math.sin(c * 0.057) - view.py * 6) * D, r = 23 + 1.2 * Math.sin(c * 0.071);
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
