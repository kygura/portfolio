/** Artifacts · the Rotunda: a round hall under a glass dome. A globe hangs in
 *  the daylight inside its rings; niches with one find each climb the
 *  wall, and the larger pieces stand about on plinths. */
import * as THREE from "three";
import type { PsxKit } from "../engine/psx";
import { amt, camera, glow, hue, paint, shadows, shapes, sun, type P3, type Place } from "./stage";

export function buildRotunda(kit: PsxKit): Place {
  const { facet } = kit;
  const { block, tube, strut, person } = shapes(kit);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(hue("#ffffff", "#465a68"));
  const R = 30, TIER = 9.5, TIERS = 3, WALL = TIER * TIERS + 2, EYE = 7;
  const stone = paint(hue("#b4ad9e", "#6c6054")), pale = paint(hue("#d8d1c0", "#8a7d6a")), dark = paint(hue("#24211e", "#12161c")), recess = paint(hue("#4a453e", "#232e33")), bronze = paint(hue("#4b463f", "#7a5434")), find = paint(hue("#4f4a42", "#3c5650"));
  scene.add(new THREE.HemisphereLight(hue("#e2ded4", "#8494a4"), hue("#a89f8e", "#5c4c42"), amt(2, 1.7)));
  // Afternoon sun, through the glass over our left shoulder.
  sun(scene, [-46, 88, 52], [2, 12, -4], amt(4.6, 2.9), 96, hue("#ffffff", "#ffe2c0"));
  const b = kit.batcher();
  const ringAt = (a: number, r: number): [number, number] => [Math.sin(a) * r, -Math.cos(a) * r];

  /* ---- finds: one of a dozen shapes, about 3 tall, standing on y = 0 ---- */
  const lathe = (pts: [number, number][]) => facet(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 14));
  const FINDS: (() => THREE.BufferGeometry[])[] = [
    () => [lathe([[0, 0], [0.6, 0], [0.45, 0.25], [1.15, 1.5], [1, 2.2], [0.4, 2.7], [0.42, 3], [0.65, 3.2]])],
    () => [facet(new THREE.IcosahedronGeometry(1.35, 0)).translate(0, 1.35, 0)],
    () => [facet(new THREE.TorusGeometry(1.15, 0.34, 6, 18)).translate(0, 1.5, 0)],
    () => [facet(new THREE.ConeGeometry(0.8, 3.4, 4)).translate(0, 1.7, 0)],
    () => Array.from({ length: 22 }, (_, i) => {
      const t = i * 0.5, r = 0.14 * Math.exp(t * 0.2);
      return facet(new THREE.IcosahedronGeometry(r * 0.62, 0)).translate(Math.cos(t) * r * 1.25, 1.45 + Math.sin(t) * r * 1.25, 0);
    }),
    // A head: brow, nose, jaw.
    () => [block(1.5, 1.7, 1.5).translate(0, 2.1, 0), block(1.62, 0.3, 1.7).translate(0, 2.35, 0.1), block(0.34, 0.75, 0.5).translate(0, 1.9, 0.9), block(1.1, 0.7, 1.2).translate(0, 1.05, 0.1), block(0.8, 0.8, 0.8).translate(0, 0.4, 0)],
    () => [facet(new THREE.OctahedronGeometry(1.3, 0)).scale(0.75, 1.3, 0.75).translate(0, 1.7, 0)],
    () => [0, 1, 2, 3].map((i) => block(2.2 - i * 0.5, 0.6, 2.2 - i * 0.5).translate(0, 0.3 + i * 0.6, 0)),
    () => [tube(0.1, 0.1, 3).translate(0, 1.5, 0), facet(new THREE.TorusGeometry(0.9, 0.09, 4, 20)).translate(0, 2.1, 0), facet(new THREE.TorusGeometry(0.9, 0.09, 4, 20)).rotateY(1.1).translate(0, 2.1, 0), facet(new THREE.IcosahedronGeometry(0.4, 1)).translate(0, 2.1, 0), tube(0.5, 0.7, 0.3).translate(0, 0.15, 0)],
  ];
  const put = (k: number, x: number, y: number, z: number, ry: number, s: number, m: THREE.Material) => {
    for (const g of FINDS[k % FINDS.length]()) b.add(g, m, x, y, z, 0, ry, 0, s);
  };

  /* ---- the wall ---- */
  const N = 22, step = (Math.PI * 2) / N;
  for (let i = 0; i < N; i++) {
    const a = i * step;
    if (Math.cos(a) < -0.72) continue; // behind the camera
    const wide = R * step;
    for (let t = 0; t < TIERS; t++) {
      const y = t * TIER + 1;
      const [nx, nz] = ringAt(a, R + 2.4), [px, pz] = ringAt(a + step / 2, R);
      b.add(block(wide + 1, TIER, 0.6), recess, nx, y + TIER / 2, nz, 0, -a, 0);
      b.add(block(1.9, TIER, 4), stone, px, y + TIER / 2, pz, 0, -a - step / 2, 0);
      b.add(tube(0.55, 0.65, TIER - 1.6, 10), pale, ...((): P3 => { const [x, z] = ringAt(a + step / 2, R - 2.3); return [x, y + TIER / 2 - 0.2, z]; })());
      // Round head to each niche.
      const [ax, az] = ringAt(a, R - 0.2);
      const head = new THREE.Shape([[-wide / 2, 0], [-wide / 2, 3.6], [wide / 2, 3.6], [wide / 2, 0]].map(([x, yy]) => new THREE.Vector2(x, yy)));
      const span = wide / 2 - 1;
      head.setFromPoints([new THREE.Vector2(-wide / 2, 0), new THREE.Vector2(-wide / 2, 4), new THREE.Vector2(wide / 2, 4), new THREE.Vector2(wide / 2, 0),
        ...Array.from({ length: 13 }, (_, k) => new THREE.Vector2(Math.cos((k / 12) * Math.PI) * span, Math.sin((k / 12) * Math.PI) * span * 0.98))]);
      b.add(facet(new THREE.ExtrudeGeometry(head, { depth: 0.8, bevelEnabled: false })), stone, ax, y + TIER - 4, az, 0, -a, 0);
      const [fx, fz] = ringAt(a, R + 0.2);
      b.add(block(2.6, 1.5, 2.2), stone, fx, y + 0.75, fz, 0, -a, 0);
      put(i * 2 + t * 5, fx, y + 1.5, fz, -a + 0.3, 1.15, find);
      // A lamp hidden in the head of the niche: a pool of light on the back wall.
      const [lx, lz] = ringAt(a, R + 2.05);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(span * 0.93, 20), glow(hue("#c9c2b2", "#7c5836")));
      pool.position.set(lx, y + TIER - 4.4, lz);
      pool.rotation.y = -a;
      scene.add(pool);
      const low = new THREE.Mesh(new THREE.PlaneGeometry(span * 1.86, TIER - 4.6), glow(hue("#aaa395", "#4c3626")));
      low.position.set(lx, y + (TIER - 4.4) / 2, lz);
      low.rotation.y = -a;
      scene.add(low);
    }
    for (let t = 0; t <= TIERS; t++) {
      const [x, z] = ringAt(a, R - 1.1);
      b.add(block(wide + 1.1, t ? 1.1 : 1.6, 5.4), pale, x, t * TIER + 0.9, z, 0, -a, 0);
    }
  }

  /* ---- the dome: iron and glass, open at the top ---- */
  const ROWS = 6, H = 21;
  const dome = (u: number): [number, number] => {
    const lim = Math.acos(EYE / (R + 1)), p = u * lim;
    return [Math.cos(p) * (R + 1), WALL + (Math.sin(p) / Math.sin(lim)) * H];
  };
  for (let i = 0; i < N; i++) {
    const a = i * step;
    for (let r = 0; r < ROWS; r++) {
      const [r0, y0] = dome(r / ROWS), [r1, y1] = dome((r + 1) / ROWS);
      const at = (ang: number, rr: number, y: number): P3 => { const [x, z] = ringAt(ang, rr); return [x, y, z]; };
      const q = [at(a, r0, y0), at(a + step, r0, y0), at(a + step, r1, y1), at(a, r1, y1)];
      b.add(strut(q[0], q[3], 0.8), stone);
      b.add(strut(q[0], q[1], 0.6), stone);
    }
    const [e, ey] = dome(1);
    b.add(strut([...ringAt(a, e)].reduce<number[]>((o, k, j) => (j ? [o[0], ey, k] : [k]), []) as P3, (() => { const [x, z] = ringAt(a + step, e); return [x, ey, z] as P3; })(), 1.8), pale);
  }

  /* ---- floor: rings of slabs, two steps up to the middle ---- */
  b.add(tube(R + 4, R + 4, 1, 44), paint(hue("#8f897c", "#40332e")), 0, -0.5, 0);
  for (const [r, y, m] of [[21, 0.05, pale], [19.6, 0.1, paint(hue("#777166", "#232e33"))], [13, 0.5, pale], [11.4, 1.0, stone]] as const) b.add(tube(r, r, y * 2, 44), m, 0, 0, 0);
  for (let i = 0; i < 22; i++) { const [x, z] = ringAt(i * step, 16.4); b.add(block(0.5, 0.06, 6), dark, x, 0.24, z, 0, -i * step, 0); }

  /* ---- the globe and its rings ---- */
  const G: P3 = [0, 17.5, 0], GR = 7.2;
  // In colour the globe has a lamp of its own.
  const lamp = new THREE.SpotLight("#ffe8c8", amt(0, 2000), 60, 0.36, 0.5, 2);
  lamp.position.set(-10, 34, 24);
  lamp.target.position.set(...G);
  if (lamp.intensity) scene.add(lamp, lamp.target);
  const land = paint(hue("#fbf5e6", "#e6c988")), sea = paint(hue("#6b655b", "#3a6480"));
  const ico = new THREE.IcosahedronGeometry(GR, 14).toNonIndexed();
  const p = ico.attributes.position;
  const faces: [number[], number[]] = [[], []];
  const c = new THREE.Vector3(), v3 = new THREE.Vector3();
  const height = (n: THREE.Vector3) =>
    Math.sin(n.x * 2.7 + 1.3) * Math.cos(n.y * 2.3 - n.z * 1.7) + 0.55 * Math.sin(n.y * 5.1 + n.x * 3.3 + 0.8) * Math.cos(n.z * 4.7) + 0.28 * Math.sin(n.z * 11 + n.y * 7) * Math.cos(n.x * 9.5);
  for (let i = 0; i < p.count; i += 3) {
    c.set(0, 0, 0);
    for (let k = 0; k < 3; k++) c.add(v3.fromBufferAttribute(p, i + k));
    const h = height(c.normalize());
    const on = h > 0.16;
    for (let k = 0; k < 3; k++) { v3.fromBufferAttribute(p, i + k).multiplyScalar(on ? 1.028 : 1); faces[on ? 0 : 1].push(v3.x, v3.y, v3.z); }
  }
  faces.forEach((f, i) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(f, 3));
    g.computeVertexNormals();
    kit.mesh(g, i ? sea : land, scene, ...G, 0.2, 2.2, 0.41);
  });
  const hoop = (r: number, t: number, m: THREE.Material, rx: number, ry: number, rz: number) => b.add(facet(new THREE.TorusGeometry(r, t, 6, 72)), m, ...G, rx, ry, rz);
  hoop(9.4, 0.34, bronze, 0, 0.5, 0);
  hoop(10.8, 0.3, bronze, Math.PI / 2 + 0.41, 0, 0.1);
  hoop(12.4, 0.42, pale, Math.PI / 2 - 0.2, 0.28, 0);
  b.add(strut([0, G[1] + 9.4, 0], [0, WALL + H, 0], 0.34), dark);
  for (const [x, z] of [[EYE, 0], [0, EYE]]) b.add(strut([-x, WALL + H, -z], [x, WALL + H, z], 0.5), dark);
  for (const [x, z] of [[-6, 0], [6, 0]]) b.add(strut([x, G[1] + 7.3, z], [0, 40, 0], 0.18), dark);

  /* ---- plinths, and a few visitors ---- */
  for (const [x, z, k, s] of [[-17.5, -3, 1, 1.35], [18, -2, 2, 1.4], [-10, -13.5, 3, 1.4], [10.5, -13.5, 6, 1.4], [0, -17.5, 8, 1.4]] as const) {
    b.add(block(3.5, 2.7, 3.5), stone, x, 1.35, z, 0, 0.3 * k, 0);
    b.add(block(4, 0.4, 4), pale, x, 2.8, z, 0, 0.3 * k, 0);
    put(k, x, 3, z, 0.4, s, find);
  }
  person(b, dark, 3.6, 0, 14.6, 1.25);
  person(b, dark, -6.4, 0, 12.4, 1.2);
  person(b, dark, -7.7, 0, 12.1, 0.85);
  person(b, dark, 12, 0, -5, 1.2);
  b.flush(scene);
  shadows(scene);

  return {
    scene,
    cams: { tall: camera(70, [0, 5, 27], [0, 22, 0]), wide: camera(48, [1, 7, 31], [0.4, 14.6, 0]) },
    tone: { lo: 0.24, hi: 0.62, auto: 0, local: 0.45 },
  };
}
