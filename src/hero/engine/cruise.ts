/** Sheet · Cruise: an old racing machine, still flown, low over the rings of a giant planet.
 *
 *  The ship is our own, put together from real aeroplanes: the barrel nose, stub wings,
 *  scalloped paint and cockpit pushed back against the fin of a 1932 Gee Bee racer, the
 *  canted tail of NASA's HL-10, the forward sweep of the X-29. One seat, one big engine,
 *  a borrowed tank and a patch of primer where somebody mended it.
 *
 *  The place is Cassini's Saturn: ring plane edge to edge under the ship, the planet
 *  standing in it with the rings' shadow across its face. The rings run the way the ship
 *  flies, so their grain and ice streaming past give the speed.
 *
 *  The paint and the planet keep their own colours. The palette tints the haze in the
 *  sky, the exhaust and the running lights.
 *  Tap the ship to roll it, the ore barge to have it signal, the moon to light it. */
import * as THREE from "three";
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
  return d * smoothstep(196.0, 214.0, r) * smoothstep(760.0, 640.0, r);
}`;

/** A one-seater's bodywork: lit by the sun, by the rings from below and by the planet from behind. */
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
  vec3 c = texture2D(uMap, vUv).rgb * uTint;
  float sun = max(dot(n, uSunDir), 0.0);
  vec3 lit = vec3(0.17, 0.19, 0.27)
    + vec3(1.0, 0.94, 0.82) * sun * 1.02
    + vec3(0.36, 0.29, 0.22) * max(-n.y, 0.0)
    + vec3(0.40, 0.25, 0.15) * max(dot(n, uPlanetDir), 0.0);
  vec3 o = c * lit;
  o += vec3(1.0, 0.93, 0.8) * pow(max(dot(reflect(-uSunDir, n), v), 0.0), 22.0) * uGloss;
  o += vec3(0.62, 0.44, 0.30) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.45 * smoothstep(-0.3, 0.6, n.y);
  o += uGlow * uHeat * smoothstep(0.7, 1.0, vUv.x);
  // In the halftone print the dark paint would sink into the sky, so the whole ship is lifted.
  o = mix(o, pow(max(o, 0.0), vec3(0.55)) * 1.1, uInk);
  gl_FragColor = vec4(o, mix(clamp(0.12 + dot(o, vec3(0.32)), 0.0, 1.0), 1.0, uSolid));
}`;

type Section = { x: number; y: number; h: number; w: number; pow?: number };

/** Skin over a row of rounded cross-sections, nose first. u runs nose to tail, v round the body from the keel, so 0.5 is the spine. */
function loft(sections: Section[], around = 20) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const x0 = sections[0].x, span = x0 - sections[sections.length - 1].x;
  for (const s of sections) {
    const e = 2 / (s.pow ?? 2);
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2, sn = Math.sin(a), cs = -Math.cos(a);
      pos.push(s.x, s.y + Math.sign(cs) * Math.abs(cs) ** e * s.h, Math.sign(sn) * Math.abs(sn) ** e * s.w);
      uv.push((x0 - s.x) / span, j / around);
    }
  }
  const row = around + 1;
  for (let i = 0; i < sections.length - 1; i++)
    for (let j = 0; j < around; j++) {
      const a = i * row + j, b = a + row;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  return finish(pos, uv, idx, row, sections.length);
}

/** Skin over a row of aerofoils, root first: `at` is the quarter chord. u runs leading to trailing edge over the top and back, v root to tip. */
type Rib = { x: number; y: number; z: number; chord: number; thick: number; up?: [number, number] };
const FOIL: [number, number][] = [[1, 0], [0.72, 0.045], [0.4, 0.09], [0.14, 0.075], [0.03, 0.04], [0, 0], [0.03, -0.028], [0.14, -0.045], [0.4, -0.05], [0.72, -0.028], [1, 0]];
function wing(ribs: Rib[]) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  ribs.forEach((r, i) => {
    const [uy, uz] = r.up ?? [1, 0];
    for (const [c, t] of FOIL) {
      const d = t * r.chord * r.thick;
      pos.push(r.x + (0.25 - c) * r.chord, r.y + d * uy, r.z + d * uz);
      uv.push(c, i / (ribs.length - 1));
    }
  });
  const row = FOIL.length;
  for (let i = 0; i < ribs.length - 1; i++)
    for (let j = 0; j < row - 1; j++) {
      const a = i * row + j, b = a + row;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  return finish(pos, uv, idx, 0, 0);
}

function finish(pos: number[], uv: number[], idx: number[], row: number, rows: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Close the shading over the keel seam, where the first and last column meet.
  const n = g.attributes.normal;
  for (let i = 0; i < rows; i++) {
    const a = i * row, b = a + row - 1;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

const BONE = "#dccfb2", PETROL = "#1d5a66", PETROL_DK = "#174650", STEEL = "#8d8b84", PRIMER = "#b4623a", SOOT = "#241f1d";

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

  const HW = 512, HH = 256;
  const hullMap = canvas(HW, HH, (g) => {
    g.fillStyle = BONE;
    g.fillRect(0, 0, HW, HH);
    // The scallop: dark round the cowl, thrown back along each flank to a point, with a hairline round it.
    const scallop = (grow: number, colour: string) => {
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(-9, -9);
      for (let j = 0; j <= 128; j++) {
        const v = j / 128, side = Math.min(Math.abs(v - 0.27), Math.abs(v - 0.73)) / 0.23;
        g.lineTo((0.21 + 0.5 * Math.max(0, 1 - side) ** 1.7) * HW + grow, v * HH);
      }
      g.lineTo(-9, HH + 9);
      g.fill();
    };
    scallop(13, PETROL_DK);
    scallop(8, BONE);
    scallop(0, PETROL);
    // Panel joints, and a run of rivets beside each.
    g.fillStyle = "rgba(20,18,16,.5)";
    for (const u of [0.125, 0.26, 0.41, 0.56, 0.71, 0.85]) g.fillRect(u * HW, 0, 1.5, HH);
    for (const v of [0.12, 0.36, 0.64, 0.88]) g.fillRect(0.125 * HW, v * HH, HW, 1.2);
    // A panel out of somebody else's yard, never painted.
    g.fillStyle = PRIMER;
    g.fillRect(0.565 * HW, 0.645 * HH, 0.14 * HW, 0.1 * HH);
    // Soot behind the exhaust stubs, both sides.
    for (const v of [0.35, 0.65]) {
      const s = g.createLinearGradient(0.38 * HW, 0, 0.72 * HW, 0);
      s.addColorStop(0, "rgba(22,16,14,.72)");
      s.addColorStop(1, "rgba(22,16,14,0)");
      g.fillStyle = s;
      g.fillRect(0.38 * HW, v * HH - 4, 0.34 * HW, 9);
    }
    // Race number in a roundel on each side of the cowl.
    for (const [v, up] of [[0.27, -1], [0.73, 1]] as const) {
      g.save();
      g.translate(0.27 * HW, v * HH);
      // The skin is unrolled: a metre along it is wider in pixels than a metre round it, and the port side reads upside down.
      g.scale(up, up);
      g.fillStyle = BONE;
      g.beginPath();
      g.ellipse(0, 0, 35, 25, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = PETROL_DK;
      g.scale(1.43, 1);
      g.font = "900 42px Arial, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("5", 0, 2);
      g.restore();
    }
    wear(g, HW, HH, 90, 46);
    // The cowl lip is worn back to bright metal.
    g.fillStyle = "#b9b4a6";
    g.fillRect(0, 0, 10, HH);
  });
  /** u across the chord, v root to tip. */
  const wingMap = canvas(128, 256, (g) => {
    g.fillStyle = BONE;
    g.fillRect(0, 0, 128, 256);
    g.fillStyle = PETROL_DK;
    g.fillRect(0, 168, 128, 5);
    g.fillStyle = PETROL;
    g.fillRect(0, 180, 128, 76);
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(38, 0); g.lineTo(9, 180); g.lineTo(0, 180);
    g.fill();
    g.fillStyle = "rgba(20,18,16,.55)";
    g.fillRect(92, 20, 2, 210);
    for (const y of [20, 88, 150, 230]) g.fillRect(0, y, 128, 1.5);
    wear(g, 128, 256, 40, 16);
    g.fillStyle = "#b9b4a6";
    for (let i = 0; i < 46; i++) g.fillRect(rnd() * 4, rnd() * 256, 2 + rnd() * 4, 2 + rnd() * 9);
  });
  const finMap = canvas(128, 128, (g) => {
    g.fillStyle = BONE;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = PETROL;
    g.fillRect(0, 92, 128, 36);
    g.fillStyle = PETROL_DK;
    g.fillRect(0, 84, 128, 3);
    g.fillStyle = "rgba(20,18,16,.55)";
    g.fillRect(82, 0, 2, 128);
    wear(g, 128, 128, 26, 14);
  });
  const metalMap = canvas(64, 64, (g) => {
    g.fillStyle = "#cfcac0";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(20,18,16,.45)";
    for (const x of [14, 32, 50]) g.fillRect(x, 0, 2, 64);
    wear(g, 64, 64, 14, 20);
  });

  const uPlanetDir = { value: PLANET.clone().setY(10).normalize() };
  const uGlow = { value: U.uAccent.value };
  const skin = (map: THREE.Texture, tint: string, gloss: number, heat = 0, side: THREE.Side = THREE.FrontSide) =>
    new THREE.ShaderMaterial({
      vertexShader: HULL_V, fragmentShader: HULL_F, side,
      uniforms: { uSnap: U.uSnap, uMap: { value: map }, uTint: { value: new THREE.Color(tint) }, uGloss: { value: gloss }, uHeat: { value: heat }, uSolid: { value: 1 }, uInk: U.uInk, uSunDir, uPlanetDir, uGlow },
    });
  const mHull = skin(hullMap, "#ffffff", 0.3);
  const mWing = skin(wingMap, "#ffffff", 0.22, 0, THREE.DoubleSide);
  const mFin = skin(finMap, "#ffffff", 0.22, 0, THREE.DoubleSide);
  const mSteel = skin(metalMap, STEEL, 0.5);
  const mDark = skin(metalMap, "#38332f", 0.15, 0, THREE.DoubleSide);
  const mSoot = skin(metalMap, SOOT, 0.05, 0, THREE.DoubleSide);
  const mBrass = skin(metalMap, "#c08a45", 0.6);
  const mPrimer = skin(metalMap, "#c9774a", 0.15);
  const mBone = skin(metalMap, BONE, 0.3);
  const mBell = skin(metalMap, "#5a5149", 0.35, 0.7, THREE.DoubleSide);
  const mGlass = skin(k.tex.tPlain, "#5b8d98", 1.5);
  mGlass.uniforms.uSolid.value = 0;
  mGlass.transparent = true;
  mGlass.depthWrite = false;
  const mSuit = skin(metalMap, "#d98a3c", 0.1);

  /* ---- the ship: nose along +x, about nine metres long ---- */
  const ship = new THREE.Group();
  scene.add(ship);
  const part = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => k.mesh(g, m, ship, x, y, z, rx, ry, rz);
  const HULL: Section[] = [
    { x: 4.92, y: 0, h: 0.72, w: 0.72 },
    { x: 5.0, y: 0, h: 0.8, w: 0.8 },
    { x: 4.75, y: 0, h: 0.93, w: 0.92 },
    { x: 4.0, y: 0, h: 1.07, w: 1.04 },
    { x: 3.0, y: 0, h: 1.14, w: 1.1 },
    { x: 1.8, y: 0, h: 1.12, w: 1.05 },
    { x: 0.4, y: 0.02, h: 1.02, w: 0.92 },
    { x: -1.2, y: 0.05, h: 0.87, w: 0.76 },
    { x: -2.8, y: 0.09, h: 0.7, w: 0.6 },
    { x: -4.2, y: 0.12, h: 0.57, w: 0.51 },
    { x: -5.1, y: 0.13, h: 0.5, w: 0.47 },
  ];
  part(loft(HULL, 24), mHull);

  // Air inlet: a dark throat round a long shock cone, bare metal at the point.
  part(new THREE.CylinderGeometry(0.74, 0.5, 1.1, 20, 1, true), mSoot, 4.42, 0, 0, 0, 0, -Math.PI / 2);
  part(new THREE.CircleGeometry(0.7, 18), mSoot, 4.0, 0, 0, 0, Math.PI / 2, 0);
  part(new THREE.ConeGeometry(0.46, 1.7, 14), mBone, 5.0, 0, 0, 0, 0, -Math.PI / 2);
  part(new THREE.ConeGeometry(0.17, 0.62, 10), mBrass, 5.58, 0, 0, 0, 0, -Math.PI / 2);
  // Exhaust stubs low behind the cowl, three a side.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
    part(new THREE.CylinderGeometry(0.06, 0.09, 0.4, 6), mSoot, 1.5 - i * 0.36, 0.52, s * 0.95, 0, 0, Math.PI / 2 - 0.3);

  // Cockpit: hard up against the fin, with the pilot in it.
  const canopy: Section[] = [
    { x: 0.15, y: 0.86, h: 0.04, w: 0.06 }, { x: -0.4, y: 0.84, h: 0.4, w: 0.33 }, { x: -1.1, y: 0.78, h: 0.7, w: 0.43 },
    { x: -1.8, y: 0.68, h: 0.72, w: 0.41 }, { x: -2.6, y: 0.58, h: 0.55, w: 0.29 }, { x: -3.3, y: 0.5, h: 0.32, w: 0.14 },
  ];
  const glass = part(loft(canopy, 14), mGlass);
  glass.renderOrder = 3;
  for (const i of [1, 2, 3]) {
    const s = canopy[i], bar = new THREE.TorusGeometry(1, 0.055, 4, 12, Math.PI);
    bar.scale(s.w * 1.03, s.h * 1.03, 1);
    part(bar, mBone, s.x, s.y, 0, 0, Math.PI / 2, 0);
  }
  part(new THREE.SphereGeometry(0.23, 10, 8), mSuit, -1.3, 1.16, 0);
  part(new THREE.BoxGeometry(0.1, 0.13, 0.3), mSoot, -1.1, 1.17, 0);
  part(new THREE.BoxGeometry(0.5, 0.5, 0.5), mSuit, -1.4, 0.8, 0);
  part(new THREE.BoxGeometry(0.16, 0.95, 0.42), mDark, -1.75, 0.95, 0, 0, 0, 0.2);

  // Wings: low, short, swept forward, bent up at the root and down at the tip.
  const wingR = (s: number): Rib[] => [
    { x: -0.55, y: -0.5, z: s * 0.6, chord: 3.3, thick: 0.85 },
    { x: -0.2, y: -0.12, z: s * 1.7, chord: 2.7, thick: 0.8 },
    { x: 0.35, y: -0.05, z: s * 3.1, chord: 2.0, thick: 0.75 },
    { x: 0.95, y: -0.3, z: s * 4.6, chord: 1.4, thick: 0.7 },
    { x: 1.2, y: -0.46, z: s * 5.25, chord: 1.05, thick: 0.7 },
  ];
  for (const s of [-1, 1]) {
    part(wing(wingR(s)), mWing);
    // A slim pod of attitude jets closes each tip; a gun sits in each leading edge.
    part(loft([
      { x: 1.3, y: 0, h: 0.02, w: 0.02 }, { x: 0.85, y: 0, h: 0.13, w: 0.13 }, { x: 0.2, y: 0, h: 0.18, w: 0.18 },
      { x: -0.8, y: 0, h: 0.16, w: 0.16 }, { x: -1.15, y: 0, h: 0.11, w: 0.11 },
    ], 8), mSteel, 1.15, -0.47, s * 5.32);
    part(new THREE.CylinderGeometry(0.055, 0.055, 1.6, 6), mSoot, 1.7, -0.1, s * 2.5, 0, 0, Math.PI / 2);
    part(new THREE.CylinderGeometry(0.1, 0.14, 0.7, 6), mSteel, 1.1, -0.1, s * 2.5, 0, 0, -Math.PI / 2);
  }
  // Drop tanks: one is the ship's own, the other came off something else.
  const tank = (l: number, r: number): Section[] => [
    { x: l * 0.5, y: 0, h: 0.02, w: 0.02 }, { x: l * 0.42, y: 0, h: r * 0.6, w: r * 0.6 }, { x: l * 0.25, y: 0, h: r, w: r },
    { x: -l * 0.15, y: 0, h: r, w: r }, { x: -l * 0.4, y: 0, h: r * 0.55, w: r * 0.55 }, { x: -l * 0.5, y: 0, h: 0.03, w: 0.03 },
  ];
  part(loft(tank(3.4, 0.29), 10), mPrimer, 0.1, -0.78, 1.9);
  part(loft(tank(2.9, 0.34), 10), mBone, 0.1, -0.8, -1.9);
  for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.8, 0.45, 0.07), mDark, 0, -0.42, s * 1.9);

  // Tail: a tall rounded fin rising out of the canopy, and two canted planes.
  const z = 0, up: [number, number] = [0, 1];
  part(wing([
    { x: -3.35, y: 0.4, z, chord: 2.9, thick: 0.6, up }, { x: -3.95, y: 1.25, z, chord: 2.0, thick: 0.6, up },
    { x: -4.6, y: 2.1, z, chord: 1.35, thick: 0.55, up }, { x: -4.95, y: 2.5, z, chord: 1.0, thick: 0.5, up },
  ]), mFin);
  for (const s of [-1, 1]) part(wing([
    { x: -4.0, y: 0.15, z: s * 0.35, chord: 1.9, thick: 0.6, up: [0.85, -s * 0.52] }, { x: -4.45, y: 0.72, z: s * 1.25, chord: 1.35, thick: 0.6, up: [0.85, -s * 0.52] },
    { x: -4.95, y: 1.25, z: s * 2.1, chord: 0.85, thick: 0.55, up: [0.85, -s * 0.52] },
  ]), mFin);

  // The engine bell, scorched to the lip.
  part(loft([{ x: -4.9, y: 0.13, h: 0.38, w: 0.38 }, { x: -5.2, y: 0.13, h: 0.4, w: 0.4 }, { x: -5.5, y: 0.13, h: 0.5, w: 0.5 }, { x: -5.85, y: 0.13, h: 0.58, w: 0.58 }], 16), mBell);

  /* ---- fire: a hot core and a longer sheath, stepped on the site's 80 ms beat ---- */
  const uBoost = { value: 0 };
  const plume = (len: number, r: number, gain: number) => {
    const g = new THREE.CylinderGeometry(r * 0.12, r, len, 12, 8, true);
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
    m.position.set(-5.6, 0.13, 0);
    ship.add(m);
  };
  plume(8.5, 0.52, 0.55);
  plume(3.6, 0.34, 1);

  const lamp = (x: number, y: number, z: number, r: number, colour: THREE.Color) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(r), new THREE.MeshBasicMaterial({ color: colour }));
    m.position.set(x, y, z);
    ship.add(m);
    return m;
  };
  const lamps = [lamp(1.2, -0.44, 5.55, 0.13, U.uAccent.value), lamp(1.2, -0.44, -5.55, 0.13, U.uAccent.value), lamp(-5.1, 2.6, 0, 0.12, U.uAccent.value)];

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
    uniforms: { uTime: U.uTime, uSunDir, uC: { value: PLANET } },
    vertexShader: `varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${NOISE}${RINGS}
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uC; varying vec3 vWP;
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
  const MOON = new THREE.Vector3(-385, 92, -470);
  const mMoon = k.psx({ map: k.tex.tPlain, tint: "#cfc2ae", amb: "#1c1d28", sun: "#fff0d6", fogAmt: 0, uv: 2 });
  mMoon.uniforms.uLightDir = uSunDir;
  const moon = k.mesh(k.facet(new THREE.IcosahedronGeometry(15, 3), 1.4), mMoon, scene, MOON.x, MOON.y, MOON.z);
  const flash = k.flare(scene, MOON.x, MOON.y, MOON.z + 14, 15);

  const barge = new THREE.Group();
  scene.add(barge);
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z = 0) => k.mesh(new THREE.BoxGeometry(w, h, d), m, barge, x, y, z);
  box(30, 0.8, 1.6, mDark, 0, 0);
  for (let i = 0; i < 6; i++) box(3.6, 2.6 + (i % 3) * 0.5, 3.4, [mPrimer, mSteel, mBone][(i * 2) % 3], -9 + i * 4.1, 1.4 + (i % 3) * 0.2);
  box(3.2, 4.6, 3.2, mBone, 16, 1.4);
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
      { id: "cruise-barge", r: 34, at: (v) => { v.copy(barge.position); }, fire: (t) => { tCall = t; } },
      { id: "cruise-moon", r: 30, at: (v) => { v.copy(MOON); }, fire: (t) => { tMoon = t; } },
    ],
    update(t) {
      // Flown by hand: it wanders, and banks into the way it is wandering.
      const e = Math.min(1, Math.max(0, (t - tRoll) / ROLL)), roll = e * e * (3 - 2 * e) * Math.PI * 2;
      const kick = pulse(t - tRoll, ROLL + 0.8);
      const bank = Math.sin(t * 0.37) * 0.13 + Math.sin(t * 0.91 + 1) * 0.035;
      ship.position.set(Math.sin(t * 0.21) * 0.5 + kick * 1.6, Math.sin(t * 0.43) * 0.28 + kick * 0.5, Math.sin(t * 0.37 - 1.2) * 0.45);
      ship.rotation.set(bank + roll, Math.sin(t * 0.29) * 0.035, Math.cos(t * 0.43) * 0.03 + kick * 0.06, "YZX");
      uBoost.value = kick;
      // Running lights: two short winks on the tips, the fin on the off beat.
      const beat = Math.floor(t * 12.5) % 20;
      lamps[0].visible = lamps[1].visible = beat < 2 || beat === 4 || beat === 5;
      lamps[2].visible = beat > 9 && beat < 13;

      barge.position.set(-92 - ((t * 0.45) % 190), 7, -230);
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
      const a = 0.44 + Math.sin(t * 0.05) * 0.2 + view.px * 0.12 - view.yaw;
      const dist = tall ? 24 : 22;
      eye.set(Math.sin(a) * dist, 4.2 - view.py * 0.8, Math.cos(a) * dist);
      cam.position.copy(eye);
      pivot.set(-0.6, 0.9, 0);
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
