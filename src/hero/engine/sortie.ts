/** Sheet · Sortie: a single-seat fighter cruising through open space, seen from
 *  high on its quarter. Drag to come down beside it, or round it.
 *
 *  An original ship, cut from flat panels: a long needle nose running into one slim
 *  body, a cut-glass cockpit well forward, thin blade wings curving forward and up
 *  to a point, two engines tucked in close, and small raked fins.
 *
 *  Tap the cockpit for a roll, the engines for the afterburner.
 *
 *  Ship space: +x forward, +y up, +z starboard. */
import * as THREE from "three";
import { burst, type PsxKit, type SceneDef } from "./psx";

/** Paint slots, resolved to palette colours in the hull shader. */
const HULL = 0, PALE = 1, DARK = 2, GLASS = 3, GLOW = 4, DEEP = 5;

/** How far each engine sits off the centre line. */
const EZ = 0.98;

/** A corner of a cross-section: height, distance out, and how far it is raked ahead of the rest. */
type Corner = [y: number, z: number, dx?: number];
interface Cut { x: number; at: Corner[] }
/** One station of a blade, root to tip. */
interface Rib { lead: number; trail: number; y: number; z: number; thick: number }

/** Flat-shaded pieces with one paint slot a panel, gathered into a single mesh. */
function shell() {
  const pos: number[] = [], nor: number[] = [], paint: number[] = [];
  const mid = new THREE.Vector3(), e = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3();
  type Tri = [THREE.Vector3, THREE.Vector3, THREE.Vector3, number];
  /** Add a piece, each triangle turned to face away from the middle of it. */
  const add = (tris: Tri[]) => {
    mid.set(0, 0, 0);
    for (const [p, q, r] of tris) mid.add(p).add(q).add(r);
    mid.divideScalar(tris.length * 3);
    for (const [p, q, r, slot] of tris) {
      n.subVectors(q, p).cross(e.subVectors(r, p));
      if (n.lengthSq() < 1e-10) continue;
      n.normalize();
      // Long pieces: measure from the middle at this triangle's own station, not from the far centre.
      c.copy(p).add(q).add(r).divideScalar(3).sub(mid);
      c.x *= 0.15;
      const out = n.dot(c) >= 0;
      if (!out) n.negate();
      for (const v of out ? [p, q, r] : [p, r, q]) {
        pos.push(v.x, v.y, v.z);
        nor.push(n.x, n.y, n.z);
        paint.push(slot);
      }
    }
  };
  /** Flat panels between a row of cross-sections, nose first, closed at both ends. */
  const panels = (cuts: Cut[], slot: (seg: number, side: number) => number, s = 1, cap = DARK) => {
    const m = cuts[0].at.length, tris: Tri[] = [];
    const pt = (k: Cut, j: number) => { const [y, z, dx = 0] = k.at[j % m]; return new THREE.Vector3(k.x + dx, y, z * s); };
    for (let i = 0; i < cuts.length - 1; i++) for (let j = 0; j < m; j++) {
      const a = cuts[i], b = cuts[i + 1], q = slot(i, j);
      tris.push([pt(a, j), pt(b, j), pt(a, j + 1), q], [pt(b, j), pt(b, j + 1), pt(a, j + 1), q]);
    }
    for (const k of [cuts[0], cuts[cuts.length - 1]]) for (let j = 1; j < m - 1; j++) tris.push([pt(k, 0), pt(k, j), pt(k, j + 1), cap]);
    add(tris);
  };
  /** A blade: a thin diamond section through its ribs, one tone ahead of the ridge and one behind it. */
  const blade = (ribs: Rib[], slot: (seg: number, aft: boolean) => number, up: [number, number] = [1, 0]) => {
    const row = (k: Rib) => [[0, 0], [0.32, 1], [1, 0], [0.32, -1], [0, 0]].map(([d, t]) =>
      new THREE.Vector3(k.lead + (k.trail - k.lead) * d, k.y + t * k.thick * up[0], k.z + t * k.thick * up[1]));
    // Rib by rib, so a curved blade is judged from its own middle all the way along.
    for (let i = 0; i < ribs.length - 1; i++) {
      const a = row(ribs[i]), b = row(ribs[i + 1]), tris: Tri[] = [];
      for (let j = 0; j < 4; j++) {
        const q = slot(i, j === 1 || j === 2);
        tris.push([a[j], b[j], a[j + 1], q], [b[j], b[j + 1], a[j + 1], q]);
      }
      add(tris);
    }
  };
  const geometry = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("paint", new THREE.Float32BufferAttribute(paint, 1));
    return g;
  };
  return { panels, blade, geometry };
}

function buildShip() {
  const S = shell();
  const all = (slot: number) => () => slot;
  /** A six-sided section: flat top `t` wide at `top`, widest `w` at `chine`, flat belly `b` wide at `low`. */
  const hex = (x: number, top: number, t: number, chine: number, w: number, low: number, b: number): Cut =>
    ({ x, at: [[top, t], [chine, w], [low, b], [low, -b], [chine, -w], [top, -t]] });

  /* One slim body behind a long needle, a pale band round it, a dark belly. */
  S.panels([
    hex(12.2, -0.17, 0.02, -0.21, 0.04, -0.25, 0.02),
    hex(8.9, 0.0, 0.05, -0.16, 0.24, -0.28, 0.09),
    hex(8.2, 0.06, 0.07, -0.15, 0.3, -0.32, 0.11),
    hex(5.2, 0.32, 0.17, -0.1, 0.56, -0.46, 0.22),
    hex(2.0, 0.58, 0.28, -0.04, 0.8, -0.58, 0.36),
    hex(-1.6, 0.68, 0.32, 0, 0.86, -0.62, 0.42),
    hex(-5.0, 0.46, 0.26, 0, 0.62, -0.46, 0.34),
  ], (i, j) => (i === 1 ? PALE : j === 2 ? DARK : HULL));

  /* Cockpit: a cut-glass wedge well forward, a pale hoop, then a dark spine down between the engines. */
  const pane = (x: number, top: number, t: number, base: number, w: number): Cut => ({ x, at: [[top, t], [base, w], [base, -w], [top, -t]] });
  S.panels([pane(5.9, 0.3, 0.04, 0.2, 0.12), pane(4.4, 0.92, 0.14, 0.3, 0.36), pane(3.2, 1.16, 0.15, 0.42, 0.42)], all(GLASS));
  S.panels([pane(3.2, 1.2, 0.17, 0.42, 0.45), pane(2.9, 1.2, 0.17, 0.44, 0.45)], all(PALE));
  S.panels([pane(2.9, 1.14, 0.1, 0.46, 0.38), pane(-1.4, 1.02, 0.05, 0.56, 0.32), pane(-5.2, 0.56, 0.02, 0.36, 0.16)], all(DARK));

  for (const s of [1, -1]) {
    /* Shoulder: a raked intake, dark in front, running back into an engine tucked against the body. */
    const pod = (x: number, top: number, low: number, inn: number, out: number, rake = 0): Cut => {
      const m = (top + low) / 2, c = 0.26 * (out - inn);
      return { x, at: [[top, out - c, rake], [m + 0.06, out, rake * 0.4], [low, out - c * 1.3, -rake], [low, inn + c, -rake], [m, inn, rake * 0.2], [top, inn + c * 0.6, rake]] };
    };
    S.panels([pod(0.9, 0.34, -0.5, 0.5, 1.34, 0.8), pod(-1.3, 0.5, -0.62, 0.4, 1.54), pod(-3.7, 0.56, -0.66, 0.36, 1.6), pod(-4.1, 0.54, -0.64, 0.38, 1.57), pod(-5.4, 0.42, -0.5, 0.46, 1.42)],
      (i, j) => (i === 2 ? PALE : i === 3 || j === 2 ? DARK : HULL), s);
    /* Six-sided bell with the fire in it. */
    const bell = (x: number, q: number): Cut => ({ x, at: [0, 1, 2, 3, 4, 5].map((i): Corner => [-0.02 + Math.cos((i / 3) * Math.PI) * q, EZ + Math.sin((i / 3) * Math.PI) * q]) });
    S.panels([bell(-5.3, 0.42), bell(-5.7, 0.38), bell(-6.6, 0.56)], all(DARK), s);
    S.panels([bell(-6.56, 0.44), bell(-6.66, 0.42)], all(GLOW), s, GLOW);

    /* Wing: a thin blade curving forward past the intakes, tilted up all the way to a pale point. */
    S.blade([
      { lead: -0.4, trail: -3.7, y: 0.0, z: s * 1.35, thick: 0.14 },
      { lead: 0.0, trail: -2.4, y: 0.42, z: s * 3.0, thick: 0.1 },
      { lead: 0.8, trail: -1.0, y: 0.84, z: s * 4.4, thick: 0.08 },
      { lead: 2.1, trail: 0.8, y: 1.28, z: s * 5.8, thick: 0.07 },
      { lead: 4.1, trail: 3.65, y: 1.8, z: s * 7.3, thick: 0.05 },
    ], (i, aft) => (i === 3 ? PALE : aft && i > 0 ? DEEP : HULL));
    /* Canards raked back; small fins canted out and raked over the engines; a strake under each. */
    S.blade([{ lead: 6.7, trail: 5.4, y: -0.06, z: s * 0.36, thick: 0.05 }, { lead: 5.1, trail: 4.65, y: 0.14, z: s * 2.0, thick: 0.03 }], (_, aft) => (aft ? DEEP : HULL));
    S.blade([{ lead: -2.6, trail: -5.0, y: 0.4, z: s * 1.15, thick: 0.08 }, { lead: -4.6, trail: -5.9, y: 1.6, z: s * 1.7, thick: 0.05 }, { lead: -6.1, trail: -6.8, y: 2.6, z: s * 2.15, thick: 0.04 }],
      (_, aft) => (aft ? DEEP : HULL), [-0.41, s * 0.91]);
    S.blade([{ lead: -3.0, trail: -5.0, y: -0.5, z: s * 1.2, thick: 0.05 }, { lead: -4.6, trail: -5.5, y: -1.25, z: s * 1.7, thick: 0.015 }], all(DEEP), [0.5, s * 0.86]);

    /* A long gun under each shoulder. */
    const bar = (x: number, h: number, w: number): Cut => ({ x, at: [[h - 0.7, 0.95 + w], [-h - 0.7, 0.95 + w], [-h - 0.7, 0.95 - w], [h - 0.7, 0.95 - w]] });
    S.panels([bar(2.4, 0.05, 0.05), bar(2.1, 0.13, 0.11), bar(-0.8, 0.16, 0.13), bar(-1.4, 0.05, 0.06)], all(HULL), s);
    S.panels([bar(4.8, 0.08, 0.08), bar(2.3, 0.08, 0.08)], all(PALE), s);
  }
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
uniform vec3 uAccent; uniform vec3 uAccent2; uniform vec3 uFogColor; uniform vec3 uZen; uniform vec3 uKey; uniform vec3 uFill; uniform float uLow;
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
  // Brought down beside the ship, the camera carries a light, or the flanks would sit in the dark.
  c += base * uLow * (0.12 + 0.55 * max(dot(n, v), 0.0));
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

  /** 0 from above, 1 once dragged down level with the ship. */
  const low = { value: 0 };
  const hull = new THREE.ShaderMaterial({
    vertexShader: HULL_V, fragmentShader: HULL_F,
    uniforms: {
      uSnap: U.uSnap, uAccent: U.uAccent, uAccent2: U.uAccent2, uFogColor: U.uFogColor, uZen: U.uZen, uLow: low,
      uKey: { value: new THREE.Vector3(0.25, 0.72, -0.65).normalize() },
      uFill: { value: new THREE.Vector3(-0.5, 0.25, 0.85).normalize() },
    },
  });
  const ship = new THREE.Group();
  // Set back a little, so the forward wingtips stay in the frame.
  const body = new THREE.Group();
  body.scale.setScalar(0.96);
  body.position.x = -2.7;
  body.add(new THREE.Mesh(buildShip(), hull));
  ship.add(body);
  scene.add(ship);

  /* Exhaust: behind each engine a tapering flame with a chain of hard shock diamonds burning down the middle of it. */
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
  for (const z of [-EZ, EZ]) for (const m of [flameMesh.clone(), shockMesh.clone()]) {
    m.position.set(-6.7, -0.02, z);
    m.scale.set(0.85, 0.85, 0.62);
    m.frustumCulled = false;
    body.add(m);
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
    scene, cam, fog: [80, 300], fov: [46, 60], limits: { pitch: [-1.2, 0.55], zoom: [0.6, 2.6] },
    labels: [{ name: "Sortie", sub: "single seat", at: (v) => { v.set(-1.5, 2, 0); body.localToWorld(v); } }],
    eggs: [
      { id: "sortie-roll", r: 46, at: (v) => { v.set(3.6, 0.9, 0); body.localToWorld(v); }, fire: (t) => { if (t - tRoll > 1.7) tRoll = t; } },
      { id: "sortie-burn", r: 66, at: (v) => { v.set(-6.5, 0, 0); body.localToWorld(v); }, fire: (t) => { flown += surge(t - tBurn); tBurn = t; } },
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
