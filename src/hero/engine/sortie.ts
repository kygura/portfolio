/** Sheet · Sortie: a single-seat fighter cruising through open space, seen from
 *  high on its quarter. An original ship: an overlong needle nose with a knife
 *  edge down each side, the pilot far back under a faceted canopy, thin cranked
 *  wings swept forward, one long gun slung off-centre to starboard and a single
 *  big engine on a neck behind.
 *
 *  Ship space: +x forward, +y up, +z starboard. */
import * as THREE from "three";
import type { PsxKit, SceneDef } from "./psx";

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

const SKY_V = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/* Open space: near-black, one long bank of dust across the frame, stars. */
const SKY_F = `
uniform vec3 uFogColor; uniform vec3 uAccent2; uniform vec3 uZen; varying vec3 vDir;
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return vn(p) * 0.5 + vn(p * 2.1 + 7.0) * 0.27 + vn(p * 4.3 + 3.0) * 0.15 + vn(p * 8.7) * 0.08; }
void main(){
  vec3 d = normalize(vDir);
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
  const cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.5, 500);
  const PIVOT = new THREE.Vector3(0, 0, 0);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 24),
    new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uFogColor: U.uFogColor, uAccent2: U.uAccent2, uZen: U.uZen }, vertexShader: SKY_V, fragmentShader: SKY_F }),
  );
  sky.renderOrder = -1;
  scene.add(sky);

  const starPos: number[] = [];
  for (let i = 0; i < 1400; i++) {
    const y = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * r * 280, y * 280, Math.sin(a) * r * 280);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: "#e9e4d8", size: 1 / Math.min(window.devicePixelRatio || 1, 2), sizeAttenuation: false, depthWrite: false }));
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

  /* Exhaust: two nested spikes with a hard-edged section, drawn additively. */
  const plume = (len: number, w: number, h: number, o: number, pale: number) => {
    const g = new THREE.ConeGeometry(1, len, 6, 1, true).rotateZ(Math.PI / 2).translate(-len / 2, 0, 0).scale(1, h, w);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uAccent: U.uAccent, uLen: { value: len }, uO: { value: o }, uPale: { value: pale } },
      vertexShader: `uniform float uLen; varying float vT; void main(){ vT = -position.x / uLen; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uAccent; uniform float uO; uniform float uPale; varying float vT; void main(){ gl_FragColor = vec4(mix(uAccent, vec3(1.0, 0.95, 0.86), uPale * (1.0 - vT)), uO * pow(1.0 - vT, 2.4)); }`,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(-8.5, -0.02, 0);
    ship.add(mesh);
  };
  plume(17, 0.62, 0.36, 0.42, 0.3);
  plume(7, 0.42, 0.24, 0.6, 1);

  /* Dust going by: streaks along the flight line, at every depth. */
  const dust: number[] = [];
  for (let i = 0; i < 90; i++) {
    const x = (rnd() - 0.5) * 90, y = -34 + rnd() * 30, z = (rnd() - 0.5) * 70, l = 0.8 + rnd() * 3;
    dust.push(x, y, z, x - l, y, z);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.Float32BufferAttribute(dust, 3));
  scene.add(new THREE.LineSegments(dustGeo, new THREE.LineBasicMaterial({ color: "#d8d1c2", transparent: true, opacity: 0.45, depthWrite: false })));

  // Early camera trial: window.__cam = "az,el,dist,bank,ox,oy,fov"
  const trial = import.meta.env.DEV ? ((window as unknown as { __cam?: string }).__cam ?? "").split(",").map(Number) : [];
  const [az, el, dist, bank, ox, oy, fov] = trial.length === 7 ? trial : [142, 52, 23, 18, 2.2, 2.6, 46];
  const D = Math.PI / 180;

  return {
    scene, cam, fog: [80, 300], fov: [fov, fov * 1.3], limits: { pitch: [-0.9, 0.7], zoom: [0.6, 1.8] },
    labels: [],
    update(t) {
      ship.rotation.set(bank * D, 0, 0);
      ship.position.y = Math.sin(t * 0.6) * 0.1;
      const a = az * D + view.yaw;
      cam.position.set(Math.cos(a) * Math.cos(el * D) * dist, Math.sin(el * D) * dist, Math.sin(a) * Math.cos(el * D) * dist);
      cam.lookAt(PIVOT);
      k.orbit(cam, PIVOT);
      // Portrait: the ship sits centred under the cut instead of right of it.
      cam.translateX(cam.aspect < 1 ? 0 : -ox);
      cam.translateY(cam.aspect < 1 ? -1 : -oy);
      sky.position.copy(cam.position);
      stars.position.copy(cam.position);
    },
    readout: () => [["", ""], ["", ""], ["", ""], ["", ""], ["", ""]],
  };
}
