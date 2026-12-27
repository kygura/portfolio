/** CV · the Ascent: a stair up the spine of a mountain, through one gate after
 *  another, to a door standing open at the top with the sun behind it. One
 *  person is on the way up, case in hand. */
import * as THREE from "three";
import type { PsxKit } from "../engine/psx";
import { createWaste } from "../engine/wasteland";
import { amt, camera, glow, hue, paint, shadows, shapes, sky, sun, type P3, type Place } from "./stage";

export function buildAscent(kit: PsxKit): Place {
  const { rnd, facet } = kit;
  const { block, strut, person } = shapes(kit);
  const scene = new THREE.Scene();
  const STEPS = 190, RISE = 0.46, RUN = 0.98, HALF = 4.6;
  const TOP = STEPS * RISE, FAR = -STEPS * RUN;
  const DOOR: P3 = [0, TOP, FAR - 12];
  const SUN: P3 = [0, TOP + 385, -900];
  scene.fog = new THREE.Fog(hue("#b3aea2", "#57495c"), 70, 800);
  sky(scene, hue("#b6b1a5", "#a07674"), hue("#8c877e", "#1c1a30"), amt(0.95, 0.75), SUN, amt(0, 0.25));
  scene.add(new THREE.HemisphereLight(hue("#d5d3cc", "#8c86a0"), hue("#4d4840", "#282434"), amt(1.35, 0.7)));
  // Low light from the left, raking the treads: every riser and pier throws a shadow.
  sun(scene, [-150, TOP + 60, 40], [0, TOP * 0.45, FAR * 0.45], amt(3.6, 1.8), 280, hue("#ffffff", "#ffdcc4"));

  const stone = paint(hue("#bdb6a6", "#6c6266")), pale = paint(hue("#e2dac8", "#948678")), rock = paint(hue("#56514a", "#2e2a3a")), dark = paint(hue("#1b1917", "#100f1a")), far = paint(hue("#6a655d", "#3a344c"));
  const W = createWaste(kit, { debris: rock, rust: rock, seam: rock });
  const b = kit.batcher();

  /* ---- the mountain, falling away on both sides of the stair ---- */
  const line = (z: number) => Math.max(-6, Math.min(TOP, (-z / RUN) * RISE)); // height of the stair at z
  const n1 = (x: number, z: number) => Math.sin(x * 0.11 + z * 0.07) + 0.6 * Math.sin(x * 0.27 - z * 0.19 + 2) + 0.35 * Math.sin(x * 0.61 + z * 0.53);
  const groundH = (x: number, z: number) => {
    const d = Math.max(0, Math.abs(x) - HALF - 1.4);
    const past = Math.max(0, FAR - 34 - z);
    return line(z) - 0.9 - Math.pow(d, 1.12) * 0.86 - past * 1.1 + n1(x, z) * Math.min(5, d * 0.32);
  };
  const geo = new THREE.PlaneGeometry(260, 330, 120, 150).rotateX(-Math.PI / 2).translate(0, 0, -115);
  const gp = geo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, groundH(gp.getX(i), gp.getZ(i)));
  kit.mesh(facet(geo, 1.1), rock, scene);

  /* ---- the stair ---- */
  for (let i = -8; i < STEPS; i++) {
    const landing = i > 0 && i % 38 < 3;
    b.add(block(HALF * 2, 1.4, RUN * 1.06), landing ? pale : stone, 0, i * RISE - 0.7, -i * RUN - RUN / 2);
    // A lit nose on each tread.
    b.add(block(HALF * 2, 0.09, 0.16), pale, 0, i * RISE + 0.03, -i * RUN - 0.06);
  }
  for (const s of [-1, 1]) {
    b.add(strut([s * (HALF + 0.6), -4.4, 8], [s * (HALF + 0.6), TOP - 0.2, FAR], 1.25), stone);
    for (let i = 4; i < STEPS; i += 9.5) b.add(block(1.5, 2.1, 1.5), pale, s * (HALF + 0.6), i * RISE + 1, -i * RUN);
  }

  /* ---- gates: pairs of leaning needles, open to the sky ---- */
  const gate = (i: number, h: number) => {
    for (const s of [-1, 1]) {
      const x = s * (HALF + 2.6), y = i * RISE, z = -i * RUN;
      b.add(block(4.2, 3.4, 4.2), stone, x, y - 0.6, z);
      b.add(block(3.3, 0.6, 3.3), pale, x, y + 1.3, z);
      b.add(W.obelisk(3, h), dark, x, y + 1.4, z, 0, 0, s * -0.045);
    }
  };
  gate(24, 19); gate(58, 19); gate(92, 19); gate(126, 19); gate(160, 19);

  /* ---- the door ---- */
  const DH = 50, DW = 7.4;
  b.add(block(46, 2, 30), pale, 0, TOP - 1, DOOR[2] - 1);
  for (const s of [-1, 1]) {
    b.add(W.blade(13, DH + 14, 6, s * -11), dark, s * (DW + 6.5), TOP, DOOR[2], 0, 0, s * -0.03);
    b.add(block(2, DH - 6, 7), stone, s * (DW + 0.6), TOP + DH / 2 - 3, DOOR[2]);
    // The leaves, swung open toward us.
    b.add(block(DW * 0.92, DH - 8, 0.8), rock, s * (DW - 0.5), TOP + DH / 2 - 4, DOOR[2] + 6.4, 0, s * 1.25, 0);
    b.add(W.shard(3.4, 40), rock, s * 25, TOP - 6, DOOR[2] - 4, 0, 0, s * -0.12);
    b.add(W.shard(2.6, 27), rock, s * 32, TOP - 12, DOOR[2] + 4, 0, 0, s * -0.24);
  }
  b.add(block(DW * 2 + 5, 7, 7), dark, 0, TOP + DH - 3, DOOR[2]);

  // Crags off the slopes.
  for (let i = 0; i < 60; i++) {
    const s = rnd() > 0.5 ? 1 : -1, z = 4 - rnd() * 200, x = s * (13 + rnd() * 62), h = 5 + rnd() * 17;
    b.add(W.shard(h * 0.24, h, 4), rock, x, groundH(x, z) - 2, z, (rnd() - 0.5) * 0.3, 0, -s * rnd() * 0.35);
  }

  /* ---- ranges behind, sinking into the haze, and the cloud between them ---- */
  for (let i = 0; i < 64; i++) {
    const s = i % 2 ? 1 : -1, d = 230 + rnd() * 470, x = s * (70 + rnd() * 460), h = 90 + rnd() * 130;
    b.add(facet(new THREE.ConeGeometry(h * 0.72, h * 1.5, 6, 4), h * 0.1), far, x, h * 0.36 - 60, -d, 0, rnd() * 3, 0);
  }
  const mist = glow(hue("#fffaf0", "#6e6070"), true);
  for (let i = 0; i < 46; i++) {
    const s = i % 2 ? 1 : -1, z = -330 - rnd() * 260, x = s * (58 + rnd() * 300);
    b.add(W.cloud(24 + rnd() * 46), mist, x, -26 + rnd() * 34 + (-z / 500) * 46, z);
  }

  /* ---- on the way up ---- */
  const at = 15;
  person(b, dark, -0.9, at * RISE, -at * RUN - 0.4, 1.5, -0.1);
  b.add(block(0.34, 0.75, 1.05), dark, -0.05, at * RISE + 0.8, -at * RUN - 0.4);
  b.add(strut([-0.4, at * RISE + 1.8, -at * RUN - 0.4], [-0.05, at * RISE + 1.15, -at * RUN - 0.4], 0.17), dark);
  b.flush(scene);
  shadows(scene);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(185, 72), glow(hue("#ffffff", "#ffe4b8")));
  disc.position.set(...SUN);
  scene.add(disc);
  // Birds round the door.
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, r = 24 + (i % 5) * 7, x = Math.cos(a) * r, y = TOP + 40 + Math.sin(a * 1.3) * 17, z = DOOR[2] + 20;
    for (const s of [-1, 1]) scene.add(new THREE.Mesh(strut([x, y, z], [x + s * 1.5, y + 0.7, z], 0.3), dark));
  }
  return {
    scene,
    cams: { tall: camera(58, [1.6, 5.4, 11], [0.2, 36, -84]), wide: camera(43, [2.6, 7.2, 9], [0.6, 39, -100]) },
    tone: { lo: 0.27, hi: 0.72, auto: 0, local: 0.35 },
  };
}
