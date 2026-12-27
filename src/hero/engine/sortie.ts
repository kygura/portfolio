/** Sheet · Sortie: a single-seat fighter cruising through open space, seen from
 *  high on its quarter. An original ship: an overlong needle nose with a knife
 *  edge down each side, the pilot far back under a faceted canopy, thin cranked
 *  wings swept forward, one long gun slung off-centre to starboard and a single
 *  big engine on a neck behind.
 *
 *  Tap the cockpit for a roll, the engine for the afterburner.
 *
 *  Ship space: +x forward, +y up, +z starboard. */
import * as THREE from "three";
import { burst, type PsxKit, type SceneDef } from "./psx";

type P3 = [number, number, number];
/** Paint slots, resolved to palette colours in the hull shader. */
const HULL = 0, PALE = 1, DARK = 2, GLASS = 3, GLOW = 4, DEEP = 5;

/** Flat-shaded triangles with one paint slot each, gathered into a single mesh. */
function shell() {
  const pos: number[] = [], nor: number[] = [], paint: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = (p: P3, q: P3, r: P3, slot: number) => {
    n.crossVectors(b.set(...q).sub(a.set(...p)), c.set(...r).sub(a));
    if (n.lengthSq() < 1e-10) return;
    n.normalize();
    for (const v of [p, q, r]) {
      pos.push(...v);
      nor.push(n.x, n.y, n.z);
      paint.push(slot);
    }
  };
  const quad = (p: P3, q: P3, r: P3, s: P3, slot: number) => {
    tri(p, q, r, slot);
    tri(p, r, s, slot);
  };
  /** Skin over rings of equal length, closed at both ends. Rings run front to back, each clockwise seen from the front. */
  const loft = (rings: P3[][], slot: (seg: number, side: number) => number, capSlot = DARK) => {
    const m = rings[0].length;
    for (let i = 0; i < rings.length - 1; i++)
      for (let j = 0; j < m; j++) {
        const k = (j + 1) % m;
        quad(rings[i + 1][j], rings[i + 1][k], rings[i][k], rings[i][j], slot(i, j));
      }
    const first = rings[0], last = rings[rings.length - 1];
    for (let j = 1; j < m - 1; j++) {
      tri(first[0], first[j], first[j + 1], capSlot);
      tri(last[0], last[j + 1], last[j], capSlot);
    }
  };
  /** A thin blade between two chords, each [leading edge, trailing edge]: sharp edges, a ridge between them. */
  const blade = (root: [P3, P3], tip: [P3, P3], thick: [number, number], up: P3, slots: [number, number], ridge = 0.42) => {
    const mid = (c2: [P3, P3], t: number, s: number): P3 =>
      [0, 1, 2].map((i) => c2[0][i] + (c2[1][i] - c2[0][i]) * ridge + up[i] * t * s) as P3;
    for (const s of [1, -1]) {
      const r = mid(root, thick[0], s), t = mid(tip, thick[1], s);
      const front: [P3, P3, P3, P3] = [root[0], tip[0], t, r], back: [P3, P3, P3, P3] = [r, t, tip[1], root[1]];
      for (const [f, slot] of [[front, slots[0]], [back, slots[1]]] as const) {
        // Wind each face to look along its own side of the blade.
        n.crossVectors(b.set(...f[1]).sub(a.set(...f[0])), c.set(...f[2]).sub(a));
        if (n.x * up[0] + n.y * up[1] + n.z * up[2] > 0 === s > 0) quad(...f, slot);
        else quad(f[3], f[2], f[1], f[0], slot);
      }
    }
  };
  const geometry = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("paint", new THREE.Float32BufferAttribute(paint, 1));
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
    // A pale band round the needle, a dark belly.
    (i, j) => (i === 1 ? PALE : j >= 3 && j <= 4 ? DARK : HULL),
  );

  /* Canopy: a faceted wedge, far back, running into a spine. */
  const hood = (x: number, w: number, base: number, top: number): P3[] => [
    [x, top, w * 0.34], [x, base, w], [x, base - 0.2, 0], [x, base, -w], [x, top, -w * 0.34],
  ];
  S.loft(
    [hood(0.9, 0.12, 0.38, 0.42), hood(-0.55, 0.56, 0.44, 1.12), hood(-1.95, 0.62, 0.5, 1.34), hood(-2.25, 0.62, 0.5, 1.34), hood(-3.5, 0.48, 0.5, 1.08), hood(-5.3, 0.18, 0.42, 0.62)],
    (i) => (i < 2 ? GLASS : i === 2 ? PALE : HULL),
  );

  for (const s of [1, -1]) {
    /* Intake cheeks: a raked wedge each side of the cockpit, open and dark in front. */
    const cheek = (x: number, z0: number, z1: number, y0: number, y1: number): P3[] => {
      const r: P3[] = [[x, y1, s * z0], [x - 0.35, y1 - 0.08, s * z1], [x - 0.5, y0, s * z1], [x - 0.15, y0, s * z0]];
      return s > 0 ? r : r.reverse();
    };
    S.loft([cheek(-0.7, 0.62, 1.3, 0, 0.5), cheek(-3.4, 0.55, 1.42, -0.05, 0.62), cheek(-5, 0.4, 0.8, 0, 0.42)], () => HULL);

    /* Wing: forward-swept and cranked. The inner panel climbs, the outer one drops to a sharp tip. */
    const up: P3 = [0, 1, 0];
    const root: [P3, P3] = [[-1.7, 0.08, s * 1.0], [-5.1, 0.08, s * 0.9]];
    const kink: [P3, P3] = [[-1.0, 0.42, s * 2.9], [-3.35, 0.42, s * 2.9]];
    const mid: [P3, P3] = [[0.35, 0.05, s * 5.4], [-1.05, 0.05, s * 5.4]];
    const tip: [P3, P3] = [[1.65, -0.24, s * 7.3], [0.95, -0.24, s * 7.3]];
    S.blade(root, kink, [0.17, 0.12], up, [HULL, HULL]);
    S.blade(kink, mid, [0.12, 0.08], up, [HULL, DEEP]);
    S.blade(mid, tip, [0.08, 0.04], up, [PALE, PALE]);

    /* Tail fins, canted out on the engine block. */
    S.blade([[-6.1, 0.35, s * 0.8], [-7.9, 0.35, s * 0.85]], [[-8.7, 1.45, s * 1.75], [-9.4, 1.45, s * 1.78]], [0.1, 0.03], [0, 0.85, -0.5 * s], [HULL, DEEP]);
  }

  /* Gun: a slab housing under the starboard root and a long barrel, alone on that side. */
  const box = (x: number, z: number, y: number, w: number, h: number): P3[] => [
    [x, y + h, z - w], [x, y + h, z + w], [x, y - h, z + w], [x, y - h, z - w],
  ];
  S.loft([box(1.5, 1.55, -0.2, 0.12, 0.1), box(0.6, 1.55, -0.18, 0.27, 0.24), box(-3.2, 1.5, -0.18, 0.3, 0.27), box(-4.2, 1.3, -0.1, 0.1, 0.1)], (i) => (i === 1 ? PALE : HULL));
  S.loft([box(6.3, 1.55, -0.2, 0.1, 0.1), box(0.9, 1.55, -0.2, 0.13, 0.12)], () => PALE);
  S.loft([box(6.8, 1.55, -0.2, 0.16, 0.14), box(5.9, 1.55, -0.2, 0.17, 0.15)], () => HULL);

  /* Engine: a dark neck, then a six-sided block wider than the hull, with a raked mouth. */
  const hex = (x: number, w: number, h: number, rake = 0): P3[] => [
    [x + rake, h, w * 0.55], [x, 0, w], [x + rake * 0.4, -h * 0.8, w * 0.55],
    [x + rake * 0.4, -h * 0.8, -w * 0.55], [x, 0, -w], [x + rake, h, -w * 0.55],
  ];
  S.loft([hex(-4.9, 0.55, 0.38), hex(-5.8, 0.6, 0.4)], () => DARK);
  S.loft([hex(-5.45, 0.66, 0.42, 0.2), hex(-6.0, 1.0, 0.62, 0.1), hex(-7.6, 1.06, 0.62), hex(-8.4, 0.8, 0.48, -0.35)], (i) => (i === 0 ? DARK : i === 2 ? DARK : HULL));
  S.loft([hex(-8.35, 0.66, 0.38, -0.35), hex(-8.5, 0.6, 0.34, -0.35)], () => GLOW, GLOW);
  return S.geometry();
}

const HULL_V = `
uniform vec2 uSnap; attribute float paint; varying vec3 vN; varying vec3 vWP; varying float vPaint;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal); vWP = wp.xyz; vPaint = paint;
  vec4 p = projectionMatrix * viewMatrix * wp;
  p.xy = floor(p.xy / p.w * uSnap + 0.5) / uSnap * p.w;
  gl_Position = p;
}`;
/* One hard key, a weak fill in the palette's deep colour from the other side, a tight glint. */
const HULL_F = `
uniform vec3 uAccent; uniform vec3 uAccent2; uniform vec3 uFogColor; uniform vec3 uZen; uniform vec3 uKey; uniform vec3 uFill;
varying vec3 vN; varying vec3 vWP; varying float vPaint;
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vWP);
  float key = max(dot(n, uKey), 0.0), fill = max(dot(n, uFill), 0.0);
  vec3 r = reflect(-v, n);
  float glint = pow(max(dot(r, uKey), 0.0), 18.0);
  vec3 base = uAccent; float gloss = 0.25;
  if (vPaint > 4.5) { base = mix(uAccent2, uAccent, 0.25); }
  else if (vPaint > 3.5) { gl_FragColor = vec4(mix(uAccent, vec3(1.0, 0.97, 0.9), 0.75), 1.0); return; }
  else if (vPaint > 2.5) { base = mix(uZen, vec3(0.75, 0.85, 0.9), 0.22 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 2.0)); gloss = 1.2; }
  else if (vPaint > 1.5) { base = mix(uFogColor, vec3(0.2), 0.5) * 0.75; gloss = 0.2; }
  else if (vPaint > 0.5) { base = vec3(0.9, 0.87, 0.8); }
  vec3 c = base * (0.24 + 0.92 * key) + mix(base, uAccent2, 0.6) * fill * 0.35 + vec3(1.0, 0.95, 0.86) * glint * gloss;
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

const FLAME_V = `
uniform float uTime; uniform float uBurn; varying float vT;
void main(){
  vT = -position.x / 10.0;
  vec3 p = position;
  p.x *= 1.0 + 0.06 * sin(uTime * 31.0) + 0.04 * sin(uTime * 47.0) + uBurn * 0.7;
  p.yz *= 1.0 + uBurn * 0.35;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FLAME_F = `
uniform vec3 uAccent; uniform float uBurn; uniform float uInk; varying float vT;
// In the print the flame stays a field of dots, so the diamonds stand out of it.
void main(){ gl_FragColor = vec4(mix(uAccent, vec3(1.0, 0.93, 0.82), 0.35 * (1.0 - vT)), (0.7 + 0.3 * uBurn) * pow(1.0 - vT, 1.5) * mix(1.0, 0.42, uInk)); }`;
const SHOCK_V = `
uniform float uTime; uniform float uBurn; attribute float idx; varying float vK;
void main(){
  vec3 p = position;
  float c = -0.35 - idx * 1.18, s = 1.0 + 0.12 * sin(uTime * 38.0 + idx * 2.1) + uBurn * 0.45;
  p = vec3(c * (1.0 + uBurn * 0.55) + (p.x - c) * s, p.yz * s);
  vK = idx / 5.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const SHOCK_F = `
uniform vec3 uAccent; varying float vK;
void main(){ gl_FragColor = vec4(mix(vec3(1.0, 0.97, 0.9), uAccent, vK * 0.75), 1.0); }`;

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

  const hull = new THREE.ShaderMaterial({
    vertexShader: HULL_V, fragmentShader: HULL_F,
    uniforms: {
      uSnap: U.uSnap, uAccent: U.uAccent, uAccent2: U.uAccent2, uFogColor: U.uFogColor, uZen: U.uZen,
      uKey: { value: new THREE.Vector3(0.25, 0.72, -0.65).normalize() },
      uFill: { value: new THREE.Vector3(-0.5, 0.25, 0.85).normalize() },
    },
  });
  const ship = new THREE.Group();
  ship.add(new THREE.Mesh(buildShip(), hull));
  scene.add(ship);

  /* Exhaust: a tapering flame with a chain of hard shock diamonds burning down the middle of it. */
  const burn = { value: 0 };
  const flameU = { uAccent: U.uAccent, uTime: U.uTime, uBurn: burn, uInk: U.uInk };
  const flame = new THREE.LatheGeometry([[0.5, 0], [0.56, 0.6], [0.34, 2.4], [0.14, 5.4], [0, 10]].map(([r, l]) => new THREE.Vector2(r, l)), 6)
    .rotateZ(Math.PI / 2).scale(1, 0.6, 1);
  const flameMesh = new THREE.Mesh(flame, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: flameU, vertexShader: FLAME_V, fragmentShader: FLAME_F,
  }));
  const shocks = new THREE.BufferGeometry();
  const shockPos: number[] = [], shockI: number[] = [];
  for (let i = 0; i < 6; i++) {
    const oct = new THREE.OctahedronGeometry(1, 0).scale(0.62 - i * 0.05, 0.27 - i * 0.034, 0.42 - i * 0.055).translate(-0.35 - i * 1.18, 0, 0);
    shockPos.push(...oct.attributes.position.array);
    for (let v = 0; v < oct.attributes.position.count; v++) shockI.push(i);
    oct.dispose();
  }
  shocks.setAttribute("position", new THREE.Float32BufferAttribute(shockPos, 3));
  shocks.setAttribute("idx", new THREE.Float32BufferAttribute(shockI, 1));
  const shockMesh = new THREE.Mesh(shocks, new THREE.ShaderMaterial({ uniforms: flameU, vertexShader: SHOCK_V, fragmentShader: SHOCK_F }));
  for (const m of [flameMesh, shockMesh]) {
    m.position.set(-8.55, -0.02, 0);
    m.frustumCulled = false;
    ship.add(m);
  }

  /* Dust going by in three layers. All of it moves at one speed, so depth alone sets how fast each
     layer crosses the frame. The near layer passes between the ship and the lens, clear of the hull. */
  const travel = { value: 0 }, port = { value: new THREE.Vector2(320, 180) };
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
  dust.onBeforeRender = (r) => {
    r.getCurrentViewport(vp);
    port.value.set(vp.z, vp.w);
    dust.material.uniformsNeedUpdate = true;
  };
  scene.add(dust);

  const D = Math.PI / 180;
  let tRoll = -99, tBurn = -99;
  /** Extra distance flown on earlier burns, so a second one carries on from where the dust is. */
  let flown = 0;
  const surge = (e: number) => burst(e, 42, 3.2);

  return {
    scene, cam, fog: [80, 300], fov: [46, 60], limits: { pitch: [-0.9, 0.5], zoom: [0.6, 1.8] },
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
      cam.translateX(tall ? 0 : -2.2);
      cam.translateY(tall ? -1 : -2.6);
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
