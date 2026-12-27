/** Sheet 05 · Field: a contour map that a touch distorts and reveals.
 *
 *  One smooth height field is drawn as anti-aliased isolines in a fragment
 *  shader. The scene is `clean` with a `soft` PS1 pass: with the filter on, the
 *  engine draws it at half resolution through a light quantize and dither;
 *  with it off, straight to the canvas. The ground is a single
 *  palette colour, the same in every pixel at every camera angle: no shading,
 *  no fade, no marks. Ground and ink both come from the shared accent
 *  uniforms, so a palette switch recolours both live.
 *
 *  - Heavy index lines over hairline intermediates, around a summit, a basin,
 *    a scatter of peaks and hollows, and mountain ranges that ring the sheet. Until it is touched the map
 *    is only a faint hint of itself.
 *  - Alive: the relief drifts slowly and every contour level breathes on its
 *    own phase (brightness and weight). Each line also vibrates like a string:
 *    a standing wave along its length at its own pitch, plucked harder where a
 *    ripple front passes or the cursor hovers.
 *  - The hover raises a soft swell under the cursor that bends the lines
 *    around it.
 *  - A press drops a ripple into the height field itself, and a drag lays a
 *    continuous wake of smaller ones: the isolines bunch, part and flow
 *    behind the pointer, then settle. Every ripple reveals the ground it
 *    crosses: full-strength lines and stepped height tints, held in a
 *    coverage map that fades back to the faint hint over three minutes.
 *  - Free camera (`freeCam`): the plain drag paints, so the engine moves the
 *    camera to Shift/Alt/right-drag (orbit, from straight down to a low
 *    oblique), middle-drag (pan), wheel and two fingers.
 *  - Reduced motion: nothing drifts or fades, and a touch raises a soft swell
 *    that eases back in place and reveals its disc at once. */
import * as THREE from "three";
import type { PsxKit, SceneDef } from "./psx";

/** Ripples alive at once: presses and the stamps of a drag share the pool. */
const MAXP = 12;
/** Contour interval in height units (1 unit reads as 100 m); every fifth line is an index line. */
const STEP = 0.5;
/** Summit and basin, on the ground plane (x, z). */
const SUMMIT: [number, number] = [8, -3], BASIN: [number, number] = [-15, 8];
/** Peaks (+) and hollows (−) on the ground plane: x, z, height, falloff. The summit and basin lead. */
const FEATURES: [number, number, number, number][] = [
  [SUMMIT[0], SUMMIT[1], 6.6, 0.0042],
  [BASIN[0], BASIN[1], -4.2, 0.011],
  [-30, -20, 4.0, 0.014],   // western peak
  [32, 18, 3.4, 0.018],     // eastern peak
  [24, -24, -2.8, 0.022],   // pit below the summit's shoulder
  [-6, 26, 2.4, 0.03],      // southern knoll
  [-42, 14, -2.2, 0.016],   // far western hollow
  [44, -6, 2.6, 0.012],     // far eastern rise
];
/** Mountain ranges: a crest from (x1, z1) to (x2, z2), its height, cross falloff, and how many
 *  peaks break the crest. Heights taper toward both ends so a range rises out of the ground. */
const RANGES: [number, number, number, number, number, number, number][] = [
  [-62, -44, 34, -54, 8.5, 0.010, 5.0],   // the great range across the north, behind the summit
  [52, -40, 60, 34, 7.0, 0.013, 4.0],     // eastern range
  [-64, 30, -14, 52, 6.0, 0.014, 3.5],    // south-western range
  [-58, -8, -40, 22, 4.5, 0.020, 2.5],    // western foothills
  [14, -10, 38, -40, 4.0, 0.030, 2.0],    // spur from the summit to the northern range
  [10, 40, 46, 46, 4.5, 0.018, 3.0],      // southern ridge
];
/** Camera at rest: elevation above the ground (rad) and distance from its target. */
const ELEV = 0.7, DIST = 64, MIN_ELEV = 0.32;
/** Vertical exaggeration of the raised sheet, so the default oblique view reads as terrain. */
const LIFT = 1.8;
/** Coverage map: RES² texels over a square of half-size COV_R world units about the origin. */
const RES = 256, COV_R = 120;
/** Seconds for fully revealed ground to fade back to the hint, and how strong the hint is. */
const HOLD = 180, HINT = 0.09;

const v2 = (p: [number, number]) => `vec2(${p[0].toFixed(1)}, ${p[1].toFixed(1)})`;

/* The relief, written once for the shaders and mirrored below in JS (the JS
   copy places the pointer, the spot heights and the readout). */
const RELIEF_GLSL = `
uniform float uTime;
/* A range: crest height falls off across the crest line, tapers at the ends, and rises and dips along it into peaks. */
float range(vec2 p, vec2 a, vec2 b, float hgt, float k, float peaks){
  vec2 ab = b - a;
  float u = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  vec2 d = p - a - ab * u;
  float crest = 0.55 + 0.45 * sin(u * peaks * 6.2832 + hgt);
  return hgt * exp(-dot(d, d) * k) * (0.3 + 0.7 * sin(3.14159 * u)) * crest;
}
float relief(vec2 p){
  vec2 q = p * 0.085;
  q += 0.55 * vec2(sin(q.y * 1.3 + uTime * 0.05 + 1.7), cos(q.x * 1.1 - uTime * 0.04));
  float h = 2.0 * sin(q.x + 0.3) * cos(q.y * 0.9)
          + 1.3 * sin((q.x + q.y) * 0.7 + 1.3 + uTime * 0.03)
          + 0.5 * sin(q.x * 2.3 - q.y * 1.9 + uTime * 0.06)
          // Sharp-crested ridges running across the sheet.
          + 1.1 * (1.0 - abs(sin(q.x * 0.9 + q.y * 0.45 + 0.5))) - 0.7;
  vec2 d;
${FEATURES.map(([x, z, a, k]) => `  d = p - ${v2([x, z])}; h += ${a.toFixed(2)} * exp(-dot(d, d) * ${k.toFixed(4)});`).join("\n")}
${RANGES.map(([x1, z1, x2, z2, a, k, n]) => `  h += range(p, ${v2([x1, z1])}, ${v2([x2, z2])}, ${a.toFixed(2)}, ${k.toFixed(4)}, ${n.toFixed(2)});`).join("\n")}
  return h;
}`;

const VERT = `
${RELIEF_GLSL}
varying vec2 vP; varying float vDist;
void main(){
  vP = position.xz;
  // The sheet is really raised, so a tilted camera sees the relief in parallax.
  vec4 mv = modelViewMatrix * vec4(position.x, relief(vP) * ${LIFT.toFixed(2)}, position.z, 1.0);
  vDist = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
${RELIEF_GLSL}
uniform sampler2D uCov;
uniform vec4 uPulse[${MAXP}];   // x, z, age, amplitude
uniform vec2 uPulseB[${MAXP}];  // lifetime, speed
uniform int uCount;              // live ripples, packed at the front
uniform vec3 uHover;
uniform float uCalm;
uniform vec3 uAccent; uniform vec3 uAccent2; uniform vec3 uFogColor; uniform vec3 uZen; uniform float uInk;
uniform float uPx; uniform vec2 uFade;
varying vec2 vP; varying float vDist;

/* x: height added by the ripples and the pointer, y: how much of a wave front is here (0..1),
   z: how freshly a ripple has passed over here (0..1). */
vec3 touch(vec2 p){
  float h = 0.0, e = 0.0, s = 0.0;
  for (int i = 0; i < ${MAXP}; i++) {
    if (i >= uCount) break;
    vec4 u = uPulse[i];
    vec2 b = uPulseB[i];
    float r = length(p - u.xy), life = clamp(u.z / b.x, 0.0, 1.0);
    if (uCalm > 0.5) {
      // A swell that rises and settles in place.
      if (r > 24.0) continue;
      h += u.w * 1.3 * sin(3.14159 * life) * exp(-r * r * 0.01);
    } else {
      float d = r - b.y * u.z;
      // Ground the front has already crossed is revealed; the coverage map holds it after the ripple dies.
      s += u.w * (1.0 - life) * (1.0 - life) * step(d, 0.0) * exp(d * 0.06);
      // Nothing of this ripple reaches here: ahead of its front, or behind it and clear of the centre.
      if (d > 19.0 || (d < -19.0 && r > 13.0)) continue;
      float env = exp(-d * d * 0.017) * (1.0 - life) * (1.0 - life) * smoothstep(0.0, 0.12, u.z);
      h += u.w * (env * cos(d * 0.56) / (1.0 + r * 0.014) - 1.5 * exp(-r * r * 0.035) * exp(-u.z * 1.6));
      e += env * u.w;
    }
  }
  vec2 hv = p - uHover.xy;
  h += uHover.z * exp(-dot(hv, hv) * 0.03);
  return vec3(h, min(e, 1.0), min(s, 1.0));
}
void main(){
  vec3 tc = touch(vP);
  float r = relief(vP);
  float h = r + tc.x;
  float f = h / ${STEP.toFixed(2)};
  // Level change per pixel, measured along the gradient (fwidth overstates it on diagonals).
  float df = max(length(vec2(dFdx(f), dFdy(f))), 1e-5);
  float lid = floor(f + 0.5);

  /* Every contour is a string. Each level carries a standing wave along its length with its own
     pitch and phase, a fundamental plus a faint overtone. The swing is set in world units and turned
     into level units through the local slope, so a line shivers by the same distance on gentle and
     steep ground. A passing wave front or the cursor plucks the strings near it. */
  // The world-space gradient comes from the screen-space derivatives of the relief and the ground
  // position (a 2x2 solve), so the relief is evaluated once per pixel instead of five times.
  vec2 jx = dFdx(vP), jy = dFdy(vP);
  float rx = dFdx(r), ry = dFdy(r);
  float det = jx.x * jy.y - jx.y * jy.x;
  det = abs(det) < 1e-8 ? 1e-8 : det;
  vec2 gH = vec2(rx * jy.y - ry * jx.y, ry * jx.x - rx * jy.x) / det;
  float slope = max(length(gH), 1e-3);
  // The wave shape is a smooth field of crossed standing waves, turned per level, so it reads as
  // nodes and antinodes along any line without kinks where the line curls.
  float seed = fract(lid * 0.6180339);
  float pitch = 2.6 + 3.2 * seed;
  float k = 0.9 + 0.5 * fract(seed * 7.13);
  float ang = seed * 6.283;
  vec2 q = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * vP * k;
  float shape = sin(q.x) * cos(q.y * 0.7 + seed * 4.0);
  float shape2 = sin(2.0 * q.x + 1.3) * cos(1.4 * q.y);
  float vib = shape * sin(uTime * pitch + seed * 11.0) + 0.35 * shape2 * sin(uTime * pitch * 2.03 + seed * 5.0);
  vec2 hv2 = vP - uHover.xy;
  float pluck = 1.0 + 4.0 * tc.y + 3.0 * abs(uHover.z) * exp(-dot(hv2, hv2) * 0.02);
  float swing = 0.18 * pluck * vib;                          // world units across the line
  float off = clamp(swing * slope / ${STEP.toFixed(2)}, -0.4, 0.4);
  float dist = abs(f + off - lid);
  float idx = 1.0 - step(0.5, mod(lid, 5.0));
  // Each level breathes on its own phase.
  float breath = 0.5 + 0.5 * sin(uTime * 0.55 + lid * 0.83);
  float hn = clamp(h / 18.0 + 0.35, 0.0, 1.0);
  // Half-width in device pixels: hairline intermediates under heavy index lines.
  float w = uPx * (mix(0.3, 0.95, idx) + 0.16 * breath + 0.2 * hn + 0.35 * tc.y);
  float line = clamp(w + 0.5 - dist / df, 0.0, 1.0);
  // No blobs on flat ground, but never clip a line narrower than its own drawn width.
  float hw = (w + 0.5) * df;
  line *= 1.0 - smoothstep(max(0.2, hw), max(0.34, hw + 0.14), dist);
  // Where lines crowd (steep slopes seen edge-on, behind the summit), each one eases into its
  // average coverage instead of breaking into dashes, so the band stays continuous without moire.
  float avg = min(1.0, 2.0 * hw) * 0.55;
  line = mix(line, avg, smoothstep(0.22, 0.55, df));
  float a = mix(0.4, 0.95, idx) * (0.64 + 0.36 * breath) * mix(0.62, 1.0, hn);
  a = min(1.0, a + 0.45 * tc.y);

  // Far lines thin out into the ground.
  float far = 1.0 - smoothstep(uFade.x, uFade.y, vDist);
  a *= far;

  // Revealed ground: what the coverage map holds, what a ripple has just crossed, and the wave fronts themselves.
  float cov = texture2D(uCov, vP * ${(0.5 / COV_R).toFixed(6)} + 0.5).r;
  float seen = clamp(max(max(cov, tc.z), tc.y), 0.0, 1.0);
  a *= mix(mix(${HINT.toFixed(2)}, 1.0, idx * uInk), 1.0, seen); // print has no faint: index lines show in full

  // Ground and ink both belong to the palette. Unrevealed ground is one flat colour, the same as the clear colour;
  // revealed ground takes stepped height tints, high ground lighter.
  vec3 ground = mix(uZen, uFogColor, 0.36) + uAccent2 * 0.08;
  float band = floor(hn * 9.0) / 9.0;
  vec3 tint = mix(ground, mix(uFogColor, uAccent2, 0.45), 0.08 + 0.5 * band * band);
  vec3 minor = mix(uFogColor, uAccent, 0.62);
  vec3 ink = mix(minor, uAccent, max(idx, tc.y));
  vec3 c = mix(ground, tint, seen * far * 0.9);
  c = mix(c, ink, line * a);

  gl_FragColor = vec4(c, 1.0);
}`;

export function buildField(k: PsxKit): SceneDef {
  const { U, view } = k;
  const scene = new THREE.Scene();
  const bg = new THREE.Color();
  scene.background = bg;
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 900);
  const reduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- the same relief in JS ---- */
  const relief = (x: number, z: number, t: number) => {
    let qx = x * 0.085, qz = z * 0.085;
    const wx = 0.55 * Math.sin(qz * 1.3 + t * 0.05 + 1.7), wz = 0.55 * Math.cos(qx * 1.1 - t * 0.04);
    qx += wx; qz += wz;
    let h = 2.0 * Math.sin(qx + 0.3) * Math.cos(qz * 0.9) + 1.3 * Math.sin((qx + qz) * 0.7 + 1.3 + t * 0.03) +
      0.5 * Math.sin(qx * 2.3 - qz * 1.9 + t * 0.06) +
      1.1 * (1 - Math.abs(Math.sin(qx * 0.9 + qz * 0.45 + 0.5))) - 0.7;
    for (const [fx, fz, a, k] of FEATURES) {
      const dx = x - fx, dz = z - fz;
      h += a * Math.exp(-(dx * dx + dz * dz) * k);
    }
    for (const [x1, z1, x2, z2, a, k, n] of RANGES) {
      const abx = x2 - x1, abz = z2 - z1;
      const u = Math.max(0, Math.min(1, ((x - x1) * abx + (z - z1) * abz) / (abx * abx + abz * abz)));
      const dx = x - x1 - abx * u, dz = z - z1 - abz * u;
      const crest = 0.55 + 0.45 * Math.sin(u * n * 6.2832 + a);
      h += a * Math.exp(-(dx * dx + dz * dz) * k) * (0.3 + 0.7 * Math.sin(Math.PI * u)) * crest;
    }
    return h;
  };
  /* ---- coverage map: what the ripples have revealed, fading over HOLD seconds ---- */
  const covF = new Float32Array(RES * RES);
  // Bytes are written as the float map changes, so nothing walks the whole map per frame. The shader reads red.
  const covB = new Uint8Array(RES * RES * 4);
  const covTex = new THREE.DataTexture(covB, RES, RES, THREE.RGBAFormat, THREE.UnsignedByteType);
  covTex.magFilter = THREE.LinearFilter;
  covTex.minFilter = THREE.LinearFilter;
  covTex.wrapS = covTex.wrapT = THREE.ClampToEdgeWrapping;
  covTex.needsUpdate = true;
  let covDirty = false, coverage = 0, fadeAcc = 0;
  const toTex = (w: number) => (w / (2 * COV_R) + 0.5) * RES - 0.5;
  /** Reveal a disc, strongest at the centre, soft at the rim. Texels inside `inner` are skipped. */
  const reveal = (x: number, z: number, r: number, val: number, inner = 0) => {
    const cx = toTex(x), cz = toTex(z), rt = (r / (2 * COV_R)) * RES, it = (inner / (2 * COV_R)) * RES;
    const j0 = Math.max(1, Math.floor(cz - rt)), j1 = Math.min(RES - 2, Math.ceil(cz + rt));
    const rt2 = rt * rt, in2 = it > 1 ? (it - 1) * (it - 1) : -1;
    for (let j = j0; j <= j1; j++) {
      const dz2 = (j - cz) * (j - cz);
      if (dz2 > rt2) continue;
      // Only the texels of this row that lie in the ring: the outer span minus the inner one.
      const span = Math.sqrt(rt2 - dz2), hole = dz2 < in2 ? Math.sqrt(in2 - dz2) : -1;
      const i0 = Math.max(1, Math.floor(cx - span)), i1 = Math.min(RES - 2, Math.ceil(cx + span));
      for (let i = i0; i <= i1; i++) {
        const dx = i - cx;
        if (hole > 0 && Math.abs(dx) < hole) { i = Math.max(i, Math.floor(cx + hole)); continue; }
        const d2 = dx * dx + dz2;
        if (d2 > rt2) continue;
        const u = Math.sqrt(d2) / rt;
        const v = val * (1 - 0.45 * u * u) * Math.min(1, (1 - u) * 6);
        const o = j * RES + i;
        if (v > covF[o]) { covF[o] = v; covB[o * 4] = Math.round(v * 255); covDirty = true; }
      }
    }
  };
  /** Fade everything a little, and measure how much of the central 120 × 96 area is revealed. */
  const fadeCov = (dt: number) => {
    const by = dt / HOLD;
    const b0 = Math.floor(toTex(-60)), b1 = Math.ceil(toTex(60)), c0 = Math.floor(toTex(-48)), c1 = Math.ceil(toTex(48));
    let sum = 0, n = 0;
    for (let j = 0; j < RES; j++) {
      for (let i = 0; i < RES; i++) {
        const o = j * RES + i;
        const v = covF[o] = Math.max(0, covF[o] - by);
        covB[o * 4] = Math.round(v * 255);
        if (i >= b0 && i <= b1 && j >= c0 && j <= c1) { sum += v > 0.25 ? 1 : 0; n++; }
      }
    }
    coverage = n ? sum / n : 0;
    covDirty = true;
  };
  const pushCov = () => {
    if (!covDirty) return;
    covTex.needsUpdate = true;
    covDirty = false;
  };

  const pulseU = Array.from({ length: MAXP }, () => new THREE.Vector4(0, 0, 0, 0));
  const pulseB = Array.from({ length: MAXP }, () => new THREE.Vector2(1, 1));
  const hoverU = new THREE.Vector3(0, 0, 0);
  const fadeU = new THREE.Vector2(75, 160);
  const pxU = { value: 1 }, countU = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: U.uTime, uCov: { value: covTex }, uAccent: U.uAccent, uAccent2: U.uAccent2, uFogColor: U.uFogColor, uZen: U.uZen, uInk: U.uInk,
      uPulse: { value: pulseU }, uPulseB: { value: pulseB }, uHover: { value: hoverU }, uCalm: { value: reduced ? 1 : 0 },
      uPx: pxU, uFade: { value: fadeU }, uCount: countU,
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  // Wide enough that the lines have thinned out before the edge at every camera setting.
  const geo = new THREE.PlaneGeometry(840, 840, 280, 280);
  geo.rotateX(-Math.PI / 2);
  const sheet = new THREE.Mesh(geo, mat);
  sheet.frustumCulled = false;
  scene.add(sheet);
  // Lines stay hairlines on dense screens: weight grows slower than the drawing buffer's pixel ratio.
  // Into the half-res PS1 target, a target pixel is already coarse, so the weight stays at 1.
  sheet.onBeforeRender = (renderer) => {
    pxU.value = renderer.getRenderTarget() ? 1 : 1 + (renderer.getPixelRatio() - 1) * 0.6;
  };
  /* ---- ripples: presses and drag stamps share one pool ---- */
  interface Pulse { x: number; z: number; age: number; amp: number; life: number; speed: number; reach: number }
  const pool: Pulse[] = Array.from({ length: MAXP }, () => ({ x: 0, z: 0, age: 0, amp: 0, life: 1, speed: 1, reach: 0 }));
  let live = 0;
  const spawn = (x: number, z: number, amp: number, life: number, speed: number) => {
    // A free slot, or else the ripple with the least left in it.
    let best = pool[0], least = Infinity;
    for (const p of pool) {
      const left = p.amp <= 0 ? -1 : p.amp * (1 - p.age / p.life) ** 2;
      if (left < least) { least = left; best = p; }
    }
    best.x = x; best.z = z; best.age = 0; best.amp = amp; best.life = life; best.speed = speed; best.reach = 0;
    // Without travelling rings, the disc is revealed at once.
    if (reduced) reveal(x, z, life * speed * 0.4, Math.min(1, amp));
  };
  const ripple = (x: number, z: number, amp = 1.25) => spawn(x, z, amp, 4.6, 13);

  /* ---- pointer state ---- */
  const cascade: { due: number; x: number; z: number }[] = [];
  let aimed = false, pressed = false, px = 0, pz = 0, hx = 0, hz = 0, lift = 0;
  let sx = 0, sz = 0, stampAt = 0; // last drag stamp
  let sceneT = 18, lastNow = performance.now(), opened = false;
  const hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  // Ray onto the raised sheet: a few plane intersections converge on it.
  const pick = (ray: THREE.Ray) => {
    let y = 0;
    for (let i = 0; i < 3; i++) {
      plane.constant = -y;
      if (!ray.intersectPlane(plane, hit)) return false;
      y = relief(hit.x, hit.z, sceneT) * LIFT;
    }
    return Math.abs(hit.x) < 300 && Math.abs(hit.z) < 300;
  };
  const busy = () =>
    cascade.length > 0 || pressed || live > 0 || Math.abs(lift) > 0.01 ||
    (aimed && Math.hypot(px - hx, pz - hz) > 0.05);

  const pivot = new THREE.Vector3();
  const summit = new THREE.Vector3(SUMMIT[0], 0, SUMMIT[1]);

  return {
    scene, cam, clean: true, soft: 0.5, idleFps: 30, freeCam: { pan: 60 }, fog: [75, 160], fov: [50, 66],
    // From straight overhead down to a low oblique, and from a wide sheet to a close study.
    limits: { pitch: [MIN_ELEV - ELEV, Math.PI / 2 - ELEV], zoom: [0.4, 3.2] },
    labels: [],
    eggs: [
      {
        // Unmarked: a tap on the summit answers with a ring of ripples around it.
        id: "field-benchmark", r: 30,
        at: (v) => { v.copy(summit); },
        fire: () => {
          const now = performance.now();
          [[0, 0, 0], [240, 10, 0], [480, 0, 10], [720, -10, 0], [960, 0, -10]].forEach(([d, dx, dz]) =>
            cascade.push({ due: now + d, x: summit.x + dx, z: summit.z + dz }));
        },
      },
    ],
    pointer: {
      aim(ray, moved) {
        const ok = ray ? pick(ray) : false;
        if (ok) {
          px = hit.x; pz = hit.z;
          // A drag lays a wake: one small ripple every few metres of travel.
          const now = performance.now(), run = Math.hypot(px - sx, pz - sz);
          if (pressed && moved && run > 3 && now - stampAt > 140) {
            const pace = Math.min(1, run / Math.max(0.1, (now - stampAt) / 1000) / 45);
            spawn(px, pz, 0.6 + 0.4 * pace, 2.2, 8);
            sx = px; sz = pz; stampAt = now;
          }
        }
        aimed = ok;
      },
      press() {
        pressed = true;
        if (!aimed) return;
        ripple(px, pz);
        sx = px; sz = pz; stampAt = performance.now();
      },
      release() { pressed = false; },
      busy,
    },
    update(t) {
      const now = performance.now();
      const dt = Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;
      sceneT = t;

      // Free camera about a target on the ground. `up` is the heading, so straight down is no special case.
      const yaw = Math.PI / 2 + view.yaw;
      const elev = Math.max(MIN_ELEV, Math.min(Math.PI / 2, ELEV + view.pitch));
      const d = DIST / view.zoom, flat = Math.cos(elev) * d;
      pivot.set(view.panX, 0, view.panZ);
      cam.position.set(pivot.x + Math.cos(yaw) * flat, Math.sin(elev) * d, pivot.z + Math.sin(yaw) * flat);
      cam.up.set(-Math.cos(yaw), 0, -Math.sin(yaw));
      cam.lookAt(pivot);
      // A low camera sees further across the sheet before the lines thin out.
      const low = 1 - Math.sin(elev), far = Math.min(d * (3.2 + 3.5 * low), 400);
      fadeU.set(Math.min(d * (1.5 + 1.2 * low), far * 0.55), far);
      // The clear colour is the shader's ground, so the sheet has no visible edge.
      const z = U.uZen.value, f = U.uFogColor.value, a2 = U.uAccent2.value;
      bg.setRGB(z.r + (f.r - z.r) * 0.36 + a2.r * 0.08, z.g + (f.g - z.g) * 0.36 + a2.g * 0.08, z.b + (f.b - z.b) * 0.36 + a2.b * 0.08);

      // Pointer: a faint swell follows the cursor and sinks into a hollow under a press.
      if (aimed) {
        if (Math.abs(lift) < 0.02) { hx = px; hz = pz; }
        const e = 1 - Math.pow(1 - 0.25, dt * 60);
        hx += (px - hx) * e; hz += (pz - hz) * e;
      }
      const liftT = pressed ? -0.9 : aimed ? 0.32 : 0;
      lift += (liftT - lift) * (1 - Math.pow(1 - (pressed ? 0.14 : 0.06), dt * 60));
      if (!aimed && !pressed && Math.abs(lift) < 0.01) lift = 0;
      hoverU.set(hx, hz, lift);

      // Open with one ripple from the summit, so the first view shows what a touch does.
      if (!opened) { opened = true; spawn(summit.x, summit.z, 0.9, 3.4, 9); }

      for (let i = cascade.length - 1; i >= 0; i--) {
        if (cascade[i].due > now) continue;
        ripple(cascade[i].x, cascade[i].z, 0.9);
        cascade.splice(i, 1);
      }
      // Age the pool and pack what is alive at the front of the uniforms, so the shader loops over that alone.
      live = 0;
      for (let i = 0; i < MAXP; i++) {
        const p = pool[i];
        if (p.amp <= 0) continue;
        p.age += dt;
        if (p.age > p.life) { p.amp = 0; continue; }
        // The front reveals what it crosses, strongly near the centre and faintly far out.
        const R = p.speed * p.age;
        if (!reduced && R > p.reach) {
          reveal(p.x, p.z, R, Math.min(1, p.amp) * (1 - 0.5 * p.age / p.life), p.reach * 0.8);
          p.reach = R;
        }
        pulseU[live].set(p.x, p.z, p.age, p.amp);
        pulseB[live].set(p.life, p.speed);
        live++;
      }
      countU.value = live;

      fadeAcc += reduced ? 0 : dt;
      if (fadeAcc > 0.5) { fadeCov(fadeAcc); fadeAcc = 0; }
      pushCov();
      summit.y = relief(summit.x, summit.z, t) * LIFT;
    },
    readout() {
      const e = relief(aimed ? px : pivot.x, aimed ? pz : pivot.z, sceneT);
      return [
        ["Scale", "1:25 000"],
        ["CI", "50 m · index 250 m"],
        ["Elev", `${e < 0 ? "\u2212" : ""}${Math.abs(Math.round(e * 100))} m`],
        ["Brg", `${k.pad(Math.round(k.bearing(cam)), 3)}°`],
        ["Ripples", String(live)],
        ["Mapped", `${Math.round(coverage * 100)}%`],
      ];
    },
  };
}
