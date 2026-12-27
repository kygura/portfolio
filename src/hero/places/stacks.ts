/** Writings · the Stacks: a library the height of a cathedral. Galleries of
 *  books climb both walls to the vault, the sun comes straight down the nave
 *  through the rose window, and one person sits writing in the light. */
import * as THREE from "three";
import type { PsxKit } from "../engine/psx";
import { amt, camera, glow, hue, paint, shadows, shaft, shapes, sun, type P3, type Place } from "./stage";

export function buildStacks(kit: PsxKit): Place {
  const { rnd, facet } = kit;
  const { block, strut, tube, person } = shapes(kit);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(hue("#0c0b0a", "#0a080d"));
  scene.fog = new THREE.Fog(hue("#f2ecdf", "#6e6150"), 24, 150);
  const HALF = 11, LEN = 112, LEVEL = 5.4, LEVELS = 7, BAY = 6.2, SPRING = LEVEL * LEVELS;
  const END = -LEN;
  scene.add(new THREE.HemisphereLight(hue("#c8c4ba", "#8d8896"), hue("#6a6355", "#4a3a30"), amt(0.8, 1.05)));
  const ROSE: P3 = [0, 31, END];
  sun(scene, [0, 80, END - 78], [0, 0, -34], amt(5.2, 3.4), 90, hue("#ffffff", "#ffe6c2"));
  // Bounce off the floor, so the near shelves are not lost.
  const fill = new THREE.PointLight(hue("#ffffff", "#e2c19a"), amt(210, 170), 80, 1.5);
  fill.position.set(0, 13, -24);
  scene.add(fill);

  const wood = paint(hue("#6b6358", "#40352e")), pale = paint(hue("#aaa292", "#746859")), dark = paint(hue("#1d1a17", "#16100f")), page = paint(hue("#f6f1e4", "#e6d8b8")), stone = paint(hue("#b9b2a3", "#5e5860"));
  const spines = [hue("#3a352f", "#4a2226"), hue("#57504a", "#26383c"), hue("#7a7266", "#6e4430"), hue("#9b9282", "#36463a"), hue("#c4bba8", "#86693c"), hue("#e2d9c6", "#a39880")].map((c) => paint(c));
  // Tracery stands against the light, so the haze does not wash it out.
  const lead = paint("#171411", { fog: false });
  const b = kit.batcher();

  /* ---- the two walls ---- */
  for (const s of [-1, 1]) {
    const x = s * HALF;
    b.add(block(1, SPRING + 30, LEN + 30), dark, x + s * 2.1, (SPRING + 30) / 2, -LEN / 2 + 10);
    for (let l = 0; l < LEVELS; l++) {
      const y = l * LEVEL;
      // Gallery floor and rail.
      if (l) {
        b.add(block(2, 0.45, LEN + 24), pale, x - s * 0.5, y, -LEN / 2 + 10);
        b.add(block(0.14, 0.16, LEN + 24), pale, x - s * 1.4, y + 1.3, -LEN / 2 + 10);
        for (let z = 20; z > END; z -= 1.05) b.add(block(0.09, 1.2, 0.09), pale, x - s * 1.4, y + 0.7, z);
      }
      for (let k = 0; k * BAY < LEN + 20; k++) {
        const z0 = 20 - k * BAY;
        // Four shelves a level, books of every size, a few gone or leaning.
        for (let h = 0; h < 4; h++) {
          const sy = y + 0.45 + h * 1.18;
          b.add(block(1.3, 0.12, BAY), wood, x + s * 0.95, sy, z0 - BAY / 2);
          if (z0 < -70 && h % 2) continue;
          for (let z = z0 - 0.4; z > z0 - BAY + 0.5; ) {
            const w = (z0 < -45 ? 0.5 : 0.2) + rnd() * 0.24, t = 0.66 + rnd() * 0.4;
            if (rnd() > 0.07) b.add(block(0.8, t, w * 0.92), spines[Math.floor(rnd() * 6)], x + s * (0.75 + rnd() * 0.12), sy + 0.06 + t / 2, z - w / 2, rnd() > 0.95 ? 0.22 : 0);
            else z -= rnd() * 0.5;
            z -= w;
          }
        }
        b.add(block(1.2, LEVEL, 0.5), wood, x + s * 0.55, y + LEVEL / 2, z0);
      }
    }
    // Piers, running up into the ribs.
    for (let z = 14; z >= END; z -= BAY * 2) {
      b.add(block(1.5, SPRING, 1.3), stone, x - s * 0.2, SPRING / 2, z);
      b.add(block(2.1, 1.2, 1.9), stone, x - s * 0.3, SPRING, z);
      b.add(block(2.1, 1.4, 1.9), stone, x - s * 0.3, 0.7, z);
    }
    b.add(block(1.8, 0.9, LEN + 24), stone, x, SPRING, -LEN / 2 + 10);
  }

  /* ---- vault: pointed ribs over dark plaster ---- */
  const arc = (r: number, rise: number, n = 12): P3[] =>
    Array.from({ length: n * 2 + 1 }, (_, i) => {
      const u = i / n - 1; // -1 to 1
      return [u * r, SPRING + rise * Math.pow(1 - Math.abs(u) ** 1.75, 0.72), 0];
    });
  const rib = arc(HALF, 13);
  for (let z = 14; z >= END; z -= BAY * 2) for (let i = 0; i < rib.length - 1; i++) {
    const [p, q] = [rib[i], rib[i + 1]];
    b.add(strut([p[0], p[1], z], [q[0], q[1], z], 0.95), stone);
  }
  const shell = arc(HALF + 0.6, 13.6);
  for (let i = 0; i < shell.length - 1; i++) {
    const [p, q] = [shell[i], shell[i + 1]];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    b.add(block(len * 1.02, 0.3, LEN + 24), wood, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, -LEN / 2 + 10, 0, 0, Math.atan2(q[1] - p[1], q[0] - p[0]));
  }
  b.add(block(0.8, 0.8, LEN + 24), stone, 0, SPRING + 13, -LEN / 2 + 10);

  /* ---- far wall: the rose ---- */
  const lit = glow(hue("#ffffff", "#fff0b8"));
  const lamp = glow(hue("#ffffff", "#c08c4c"));
  const R = 9.2;
  const wall = new THREE.Shape([[-14, 0], [14, 0], [14, 60], [-14, 60]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = new THREE.Path();
  hole.absarc(0, ROSE[1], R, 0, Math.PI * 2, true);
  wall.holes.push(hole);
  b.add(facet(new THREE.ExtrudeGeometry(wall, { depth: 1.6, bevelEnabled: false, curveSegments: 40 })), wood, 0, 0, END - 0.8);
  scene.add(kit.mesh(new THREE.PlaneGeometry(60, 90), lit, scene, 0, 30, END - 3));
  const ring = (r: number, t: number) => b.add(facet(new THREE.TorusGeometry(r, t, 5, 48)), lead, 0, ROSE[1], END + 0.8);
  ring(R, 0.6); ring(R * 0.62, 0.24); ring(R * 0.24, 0.3);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    b.add(strut([c * R * 0.24, ROSE[1] + s * R * 0.24, END + 0.8], [c * R, ROSE[1] + s * R, END + 0.8], 0.34), lead);
    const m = a + Math.PI / 12;
    b.add(facet(new THREE.TorusGeometry(R * 0.17, 0.22, 4, 16)), lead, Math.cos(m) * R * 0.8, ROSE[1] + Math.sin(m) * R * 0.8, END + 0.8);
  }

  /* ---- the floor, in slabs, and a runner of light down it ---- */
  for (let z = 22, k = 0; z > END; z -= 3.1, k++) for (let i = -4; i < 4; i++)
    b.add(block(2.68, 0.3, 3.02), (i + k) % 2 ? stone : pale, (i + 0.5) * 2.75, -0.15, z);

  /* ---- the writer ---- */
  const D: P3 = [0, 0, -26];
  b.add(block(5.6, 0.28, 2.6), wood, D[0], 1.9, D[2]);
  for (const x of [-2.3, 2.3]) b.add(block(0.5, 1.8, 2.2), wood, x, 0.9, D[2]);
  person(b, dark, 0, 0.2, D[2] - 1.7, 1.55, 0.16);
  b.add(block(0.9, 2.6, 0.18), dark, 0, 1.5, D[2] - 2.5);
  b.add(block(1.1, 0.06, 0.8), page, 0, 2.08, D[2] + 0.2, 0, 0.1, 0);
  for (const [x, n] of [[-2.1, 6], [1.8, 4], [2.4, 8]] as const) for (let i = 0; i < n; i++)
    b.add(block(0.95, 0.17, 0.7), spines[(i * 2 + n) % 6], x, 2.13 + i * 0.18, D[2] + 0.2, 0, rnd() * 0.5, 0);
  // Towers of books waiting on the floor, and ladders.
  for (const [x, z, n] of [[-6.6, -9, 15], [-5, -11.5, 9], [7, -13, 18], [5.6, -10.6, 6], [-7.2, -31, 14], [6.8, -36, 12], [-4.6, -44, 9], [7.4, -52, 13]] as const)
    for (let i = 0; i < n; i++) b.add(block(1.5, 0.26, 1.1), spines[Math.floor(rnd() * 6)], x + (rnd() - 0.5) * 0.24, 0.14 + i * 0.27, z, 0, rnd() * 0.8, 0);
  for (const [s, z] of [[-1, -19], [1, -29], [-1, -55], [1, -64]] as const) {
    const foot = s * 6.7, head = s * 9.6;
    for (const dz of [-0.6, 0.6]) b.add(strut([foot, 0, z + dz], [head, 12.4, z + dz], 0.18), pale);
    for (let i = 1; i < 17; i++) b.add(block(0.12, 0.12, 1.2), pale, foot + ((head - foot) * i) / 17, (12.4 * i) / 17, z);
  }
  // Loose pages, lifting toward the window.
  for (let i = 0; i < 20; i++) {
    const t = Math.pow(i / 20, 0.8), a = i * 1.7;
    b.add(block(0.8, 0.03, 1.1), lead, Math.sin(a) * (1 + t * 5.6), 3.4 + t * 25 + rnd() * 2, D[2] - 1 - t * 44, rnd() * 3, rnd() * 3, rnd() * 3, 1 + t * 0.4);
  }
  // Lamps along the galleries.
  for (const s of [-1, 1]) for (let l = 1; l < LEVELS; l += 2) for (let z = 8; z > END; z -= BAY * 2) {
    b.add(facet(new THREE.IcosahedronGeometry(0.3, 1)), lamp, s * (HALF - 1.6), l * LEVEL + 2.2, z);
    b.add(tube(0.05, 0.05, 1), dark, s * (HALF - 1.6), l * LEVEL + 1.6, z);
  }
  b.flush(scene);
  shadows(scene);

  /* ---- light down the nave ---- */
  const beam = (cx: number, cy: number, r: number, p: number) => {
    const n = 10, from: P3[] = [], to: P3[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      from.push([x, y, END + 2]);
      to.push([x * 1.12, y - 40, END + 92]);
    }
    shaft(scene, from, to, p);
  };
  beam(0, ROSE[1], R * 0.95, amt(0.075, 0.1));
  return {
    scene,
    cams: { tall: camera(60, [0, 4.6, 5], [0, 17.5, -40]), wide: camera(41, [0, 6.2, 4], [0, 14.2, -40]) },
    tone: { lo: 0.2, hi: 0.62, auto: 0, local: 0.55 },
  };
}
