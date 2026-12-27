/** Software · the Yard: a tower going up at first light. Its lower floors are
 *  finished and lit; above them it is bare frame, and tower cranes stand round
 *  it swinging the next piece in. More of the same, further off, in the haze. */
import * as THREE from "three";
import type { PsxKit } from "../engine/psx";
import { amt, camera, glow, hue, paint, shadows, shapes, sky, sun, type P3, type Place } from "./stage";

export function buildYard(kit: PsxKit): Place {
  const { rnd } = kit;
  const { block, strut, person, tube } = shapes(kit);
  const scene = new THREE.Scene();
  const SUN: P3 = [-215, 300, -900];
  scene.fog = new THREE.Fog(hue("#b9b4a9", "#6b5452"), 90, 720);
  sky(scene, hue("#b4afa3", "#a87260"), hue("#8f8a81", "#1b2033"), amt(0.8, 0.62), SUN, amt(0, 0.22));
  scene.add(new THREE.HemisphereLight(hue("#cfd2d6", "#7c869c"), hue("#3a3834", "#2a2226"), amt(1.1, 0.6)));
  sun(scene, [-190, 210, -60], [0, 40, -120], amt(3.4, 1.7), 340, hue("#ffffff", "#ffdcc0"));

  const steel = paint(hue("#2a2927", "#6b3226")), wall = paint(hue("#7d7a73", "#343a4a")), slab = paint(hue("#a5a198", "#6e625c")), dark = paint(hue("#171615", "#12131c")), far = paint(hue("#4b4945", "#2c3040"));
  const lit = glow(hue("#ffffff", "#b98848"));
  const b = kit.batcher();

  // A lattice boom along +x from the origin of `at`, turned by `yaw`.
  const crane = (x: number, z: number, h: number, yaw: number, reach: number, m: THREE.Material, hook = 0.6, drop = 40, load = 0) => {
    const w = 3.4, bar = 0.42;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (u: number, y: number, v: number): P3 => [x + u * c - v * s, y, z + u * s + v * c];
    const line = (p: P3, q: P3, t = bar) => b.add(strut(p, q, t), m);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) line(at((u * w) / 2, 0, (v * w) / 2), at((u * w) / 2, h, (v * w) / 2), bar * 1.35);
    for (let y = 0, k = 0; y < h - 1; y += w, k++) {
      const t = Math.min(h, y + w), e = k % 2 ? 1 : -1, q = w / 2;
      line(at(-q * e, y, -q), at(q * e, t, -q));
      line(at(-q * e, y, q), at(q * e, t, q));
      line(at(-q, y, -q * e), at(-q, t, q * e));
      line(at(q, y, -q * e), at(q, t, q * e));
    }
    // Slew ring, cab, tower head.
    b.add(block(w * 1.3, 1.6, w * 1.3), m, x, h + 0.8, z, 0, -yaw, 0);
    const [cx, , cz] = at(w, 0, w * 0.7);
    b.add(block(2.6, 2.8, 2.2), m, cx, h + 1.4, cz, 0, -yaw, 0);
    const top = h + 13;
    line(at(-w / 2, h, 0), at(0, top, 0), bar * 1.6);
    line(at(w / 2, h, 0), at(0, top, 0), bar * 1.6);
    // Jib: two chords below, one above, laced.
    const back = -reach * 0.32, y0 = h + 2, y1 = h + 5;
    for (const v of [-1.2, 1.2]) line(at(back, y0, v), at(reach, y0, v), bar * 1.2);
    line(at(0, y1, 0), at(reach, y0 + 0.6, 0), bar * 1.2);
    for (let u = 0, k = 0; u < reach - 3; u += 3.4, k++) {
      const up = y1 - ((y1 - y0 - 0.6) * u) / reach;
      line(at(u, y0, -1.2), at(u + 1.7, up, 0), bar * 0.8);
      line(at(u + 1.7, up, 0), at(u + 3.4, y0, -1.2), bar * 0.8);
      line(at(u + 1.7, up, 0), at(u + 3.4, y0, 1.2), bar * 0.8);
    }
    line(at(0, top, 0), at(reach * 0.72, y0 + 1.4, 0), 0.26);
    line(at(0, top, 0), at(reach * 0.36, y0 + 2.2, 0), 0.26);
    line(at(0, top, 0), at(back, y0, 0), 0.3);
    const [wx, , wz] = at(back + 3, 0, 0);
    b.add(block(5, 5.5, 3.4), m, wx, y0 - 2.4, wz, 0, -yaw, 0);
    // Hook, and what it carries.
    const hu = reach * hook, hy = y0 - drop;
    line(at(hu - 0.5, y0, 0), at(hu - 0.5, hy, 0), 0.2);
    line(at(hu + 0.5, y0, 0), at(hu + 0.5, hy, 0), 0.2);
    const [hx, , hz] = at(hu, 0, 0);
    b.add(block(1.8, 2, 1.2), m, hx, hy, hz, 0, -yaw, 0);
    if (load) {
      const hw = load / 2, y = hy - load * 0.62;
      for (const u of [-hw, hw]) for (const v of [-hw * 0.5, hw * 0.5]) line(at(hu, hy, 0), at(hu + u, y, v), 0.18);
      for (const yy of [y, y - load * 0.5]) {
        for (const v of [-hw * 0.5, hw * 0.5]) line(at(hu - hw, yy, v), at(hu + hw, yy, v), 0.75);
        for (const u of [-hw, 0, hw]) line(at(hu + u, yy, -hw * 0.5), at(hu + u, yy, hw * 0.5), 0.75);
      }
      for (const u of [-hw, 0, hw]) for (const v of [-hw * 0.5, hw * 0.5]) line(at(hu + u, y, v), at(hu + u, y - load * 0.5, v), 0.75);
    }
  };

  /* ---- the tower ---- */
  const T = { x: 6, z: -130, w: 46, d: 38, floor: 5.2, done: 9, frame: 13 };
  const bays = 6, deep = 4;
  for (let f = 0; f < T.done; f++) {
    const y = f * T.floor;
    b.add(block(T.w, T.floor - 0.9, T.d), wall, T.x, y + T.floor / 2, T.z);
    b.add(block(T.w + 1.6, 0.9, T.d + 1.6), slab, T.x, y + T.floor, T.z);
    for (let i = 0; i < bays * 2; i++) {
      const wx = T.x - T.w / 2 + ((i + 0.5) * T.w) / (bays * 2);
      b.add(block(2.5, 2.9, 0.3), rnd() > 0.42 ? lit : dark, wx, y + T.floor / 2, T.z + T.d / 2 + 0.1);
    }
  }
  for (let f = 0; f < T.frame; f++) {
    const y = (T.done + f) * T.floor;
    // Each floor is a little less finished than the one under it.
    const miss = f / T.frame;
    for (let i = 0; i <= bays; i++) for (let j = 0; j <= deep; j++) {
      if (rnd() < miss * miss * 0.75) continue;
      const x = T.x - T.w / 2 + (i * T.w) / bays, z = T.z - T.d / 2 + (j * T.d) / deep;
      const h = T.floor * (f === T.frame - 1 ? 0.4 + rnd() * 1.5 : 1);
      b.add(block(0.95, h, 0.95), steel, x, y + h / 2, z);
      if (f === T.frame - 1) continue;
      if (i < bays && rnd() > miss * 0.5) b.add(block(T.w / bays, 0.8, 0.7), steel, x + T.w / bays / 2, y + T.floor, z);
      if (j < deep && rnd() > miss * 0.5) b.add(block(0.7, 0.8, T.d / deep), steel, x, y + T.floor, z + T.d / deep / 2);
      if (i < bays && j < deep && rnd() > 0.8 + miss * 0.2) b.add(block(T.w / bays, 0.45, T.d / deep), slab, x + T.w / bays / 2, y + T.floor + 0.3, z + T.d / deep / 2);
      if (i < bays && j === deep && rnd() > 0.8) b.add(strut([x, y, z], [x + T.w / bays, y + T.floor, z], 0.5), steel);
    }
  }
  // Hoist up the side.
  for (const dx of [0, 4]) b.add(block(0.5, 122, 0.5), steel, T.x + T.w / 2 + 3 + dx, 61, T.z + 8);
  for (let y = 0; y < 122; y += 4) b.add(strut([T.x + T.w / 2 + 3, y, T.z + 8], [T.x + T.w / 2 + 7, y + 4, T.z + 8], 0.35), steel);
  b.add(block(5, 5, 4), dark, T.x + T.w / 2 + 5, 74, T.z + 9);

  crane(-38, -118, 142, 0.12, 78, steel, 0.56, 24, 13);
  crane(58, -160, 112, 2.75, 66, steel, 0.5, 30);
  crane(96, -290, 150, 2.2, 90, far, 0.7, 50);
  crane(-128, -330, 128, 0.5, 86, far, 0.6, 60, 14);
  crane(-215, -470, 170, -0.4, 100, far, 0.6, 60);
  crane(190, -520, 160, 2.9, 110, far, 0.6, 60);

  // The next ones along, in the haze, some still only frame.
  for (let i = 0; i < 26; i++) {
    const x = (rnd() - 0.5) * 760, z = -260 - rnd() * 330, w = 24 + rnd() * 34, h = 24 + rnd() * 86;
    if (Math.abs(x - 6) < 44 && z > -420) continue;
    b.add(block(w, h, w * 0.8), far, x, h / 2, z);
    if (rnd() > 0.45) for (let k = 0; k < 4; k++) for (let y = 0; y < 3; y++) {
      b.add(block(1.2, 7, 1.2), far, x - w / 2 + (k * w) / 3, h + y * 7 + 3.5, z);
      if (rnd() > 0.3) b.add(block(w, 1, 1), far, x, h + y * 7 + 7, z);
    }
  }

  /* ---- the ground, and the deck we stand on ---- */
  b.add(block(1600, 1, 1400), paint(hue("#8b877e", "#383238")), 0, -0.6, -500);
  for (let i = 0; i < 70; i++) {
    const x = (rnd() - 0.5) * 210, z = -20 - rnd() * 76, s = 1.5 + rnd() * 4;
    const k = rnd();
    if (k < 0.45) b.add(block(s * 2.4, s, s), rnd() > 0.5 ? wall : dark, x, s / 2, z, 0, rnd() * 3, 0);
    else if (k < 0.75) for (let j = 0; j < 4; j++) b.add(block(14, 0.6, 0.6), steel, x, 0.4 + j * 0.62, z + (j % 2), 0, 0.2 + s, 0);
    else for (let j = 0; j < 3; j++) b.add(tube(1, 1, 11, 9).rotateZ(Math.PI / 2), slab, x, 1, z + j * 2.1);
  }
  const deck = 17;
  b.add(block(90, 1.2, 9), dark, 0, deck - 0.6, 27);
  for (let x = -44; x <= 44; x += 3.2) b.add(block(0.16, 1.25, 0.16), dark, x, deck + 0.6, 23);
  for (const y of [0.65, 1.25]) b.add(block(90, 0.14, 0.14), dark, 0, deck + y, 23);
  person(b, dark, -4.2, deck, 24.4, 1.15);
  person(b, dark, -2.7, deck, 24.9, 1.08);

  b.flush(scene);
  shadows(scene);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(170, 64), glow(hue("#ffffff", "#ffe6b8")));
  disc.position.set(...SUN);
  scene.add(disc);
  return {
    scene,
    cams: { tall: camera(50, [-7, 20.5, 41], [-1, 66, -120]), wide: camera(46, [-12, 20, 44], [-16, 78, -130]) },
    tone: { lo: 0.27, hi: 0.72, auto: 0, local: 0.3 },
  };
}
