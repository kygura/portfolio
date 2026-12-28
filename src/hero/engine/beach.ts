/** Sheet · Beach: a white-sand shore at sunset. Small waves roll in, wash up the slope and slide back,
 *  leaving the sand dark and wet behind them; the sun sinks into the sea far out, with a road of glitter
 *  across the water and streaks of cloud lit pink and gold. Leaning palms, driftwood, shells, gulls.
 *
 *  One shoreline model drives everything: the sand height `hs`, the runup that lifts the water up the
 *  slope (`eta`), the breaker rolling in ahead of it and the wet line the backwash leaves. It is written
 *  twice, in GLSL for the shaders and in JS for things riding the water, and the two must match.
 *
 *  The palette is fixed (the sunset's, not the site accent). Eggs: the sun, a gull, a bottle in the shallows. */
import * as THREE from "three";
import { pulse, type PsxKit, type SceneDef, type V3 } from "./psx";

const T = 7.5; // seconds per wave
// The sun sits nearly straight out to sea; the light comes from the same bearing.
const SUN_AZ = 0.09; // radians left of -z
const SUN = new THREE.Vector3(-420 * Math.sin(SUN_AZ), 5, -420 * Math.cos(SUN_AZ));
const LIGHT = new THREE.Vector3(-0.92 * Math.sin(SUN_AZ), 0.38, -0.92 * Math.cos(SUN_AZ)).normalize();
// Where the camera looks, radians left of -z (landscape, portrait): straight at the sun, so it sits mid-frame.
const VIEW_AZ = [SUN_AZ, SUN_AZ] as const;

/* ---- the shoreline model, JS side ---- */
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const fract = (x: number) => x - Math.floor(x);
const hs = (x: number, z: number) =>
  Math.max(-2.6, 0.075 * z + 0.05 * Math.sin(x * 0.21) + 0.04 * Math.sin(x * 0.07 + 1.3) + 0.55 * sstep(5, 24, z)) +
  0.18 * sstep(10, 18, z) * Math.sin(x * 0.09 + z * 0.15) * Math.sin(z * 0.23 + 1.1);
const phase = (x: number, t: number) => fract(t / T + 0.05 * Math.sin(x * 0.045) + 0.03 * Math.sin(x * 0.13 + 2));
const amp = (x: number) => 0.21 + 0.05 * Math.sin(x * 0.09 + 0.7) + 0.03 * Math.sin(x * 0.31);
const run = (p: number) => (p < 0.18 ? sstep(0, 0.18, p) : 1 - sstep(0.18, 0.8, p));
const swell = (x: number, z: number, t: number) =>
  (0.06 * Math.sin(x * 0.15 + z * 0.05 + t * 0.7) + 0.04 * Math.sin(z * 0.21 - x * 0.06 - t * 0.55)) * (1 - 0.8 * sstep(-10, -2, z));
const waterY = (x: number, z: number, t: number) => {
  const p = phase(x, t), s = Math.min(1, Math.max(0, (p - 0.3) / 0.7)), zb = -18 + 17.7 * s;
  const eta = Math.max(amp(x) * run(p), 0.5 * amp(x + 40) * run(fract(t / (T * 1.37) + 0.4)));
  return swell(x, z, t) + sstep(-9, -1, z) * eta + 0.11 * s * Math.exp(-(((z - zb) / 1.3) ** 2));
};

/* ---- the same model, GLSL side ---- */
const SHORE = `
uniform float uTime;
float sstep(float a, float b, float x){ return smoothstep(a, b, x); }
float hs(vec2 p){
  return max(-2.6, 0.075 * p.y + 0.05 * sin(p.x * 0.21) + 0.04 * sin(p.x * 0.07 + 1.3) + 0.55 * sstep(5.0, 24.0, p.y))
    + 0.18 * sstep(10.0, 18.0, p.y) * sin(p.x * 0.09 + p.y * 0.15) * sin(p.y * 0.23 + 1.1);
}
float phase(float x){ return fract(uTime / ${T.toFixed(2)} + 0.05 * sin(x * 0.045) + 0.03 * sin(x * 0.13 + 2.0)); }
float amp(float x){ return 0.21 + 0.05 * sin(x * 0.09 + 0.7) + 0.03 * sin(x * 0.31); }
float run(float p){ return p < 0.18 ? sstep(0.0, 0.18, p) : 1.0 - sstep(0.18, 0.8, p); }
float eta(float x){ return max(amp(x) * run(phase(x)), 0.5 * amp(x + 40.0) * run(fract(uTime / ${(T * 1.37).toFixed(3)} + 0.4))); }
// Highest the last wave reached, sinking slowly as the sand dries from the top down.
float wetLevel(float x){ return amp(x) * (1.0 - 0.55 * fract(phase(x) - 0.18)); }
float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
uniform vec3 uSunDir;
// The haze at the horizon: gold toward the sun, coral away from it. Fog fades into this.
vec3 horizon(vec3 d){
  vec2 a = d.xz / max(length(d.xz), 1e-4), b = normalize(uSunDir.xz);
  float sw = max(dot(a, b), 0.0);
  return mix(vec3(0.95, 0.6, 0.5), vec3(1.0, 0.8, 0.52), pow(sw, 3.0));
}
`;
const SNAP = `p.xy = floor(p.xy / p.w * uSnap + 0.5) / uSnap * p.w;`;

const SKY_V = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_F = `${SHORE}
uniform float uFlash; varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir); float h = max(d.y, 0.0);
  vec2 a = d.xz / max(length(d.xz), 1e-4);
  float sw = max(dot(a, normalize(uSunDir.xz)), 0.0);
  vec3 low = mix(vec3(0.9, 0.44, 0.46), vec3(0.98, 0.56, 0.34), pow(sw, 4.0));
  vec3 c = mix(horizon(d), low, sstep(0.0, 0.07, h));
  c = mix(c, vec3(0.6, 0.31, 0.5), sstep(0.06, 0.32, h));
  c = mix(c, vec3(0.15, 0.13, 0.33), sstep(0.28, 0.9, h));
  float s = max(dot(d, uSunDir), 0.0);
  c += vec3(1.0, 0.72, 0.42) * (pow(s, 6.0) * 0.32 + pow(s, 48.0) * 0.5) * (1.0 + uFlash);
  float star = step(0.9975, hash(floor(d * 140.0))) * sstep(0.45, 0.8, h);
  c += vec3(star) * 0.5;
  gl_FragColor = vec4(c, 1.0);
}`;

const SAND_V = `
uniform vec2 uSnap; uniform vec3 uLight; uniform vec3 uAmb; uniform vec3 uSunCol;
varying vec3 vAff; varying vec3 vAmb; varying vec3 vSun; varying float vDepth; varying vec3 vWP;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * normal);
  vWP = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vec4 p = projectionMatrix * mv;
  ${SNAP}
  gl_Position = p;
  vAmb = uAmb;
  vSun = uSunCol * max(dot(n, uLight), 0.0);
  vAff = vec3(uv * p.w, p.w);
  vDepth = -mv.z;
}`;
const SAND_F = `${SHORE}
uniform sampler2D uMap; uniform sampler2D uShadow; uniform vec4 uShadowBox; uniform float uFogNear; uniform float uFogFar;
varying vec3 vAff; varying vec3 vAmb; varying vec3 vSun; varying float vDepth; varying vec3 vWP;
void main(){
  // baked cast shadows: palms, driftwood and rocks, stretched long toward the camera by the low sun
  vec2 suv = (vWP.xz - uShadowBox.xy) / uShadowBox.zw;
  float sh = all(greaterThan(suv, vec2(0.0))) && all(lessThan(suv, vec2(1.0))) ? texture2D(uShadow, suv).r : 0.0;
  vec3 c = texture2D(uMap, vAff.xy / vAff.z).rgb * (vAmb + vSun * (1.0 - 0.88 * sh));
  float wl = wetLevel(vWP.x);
  float wet = sstep(wl + 0.004, wl - 0.025, vWP.y);
  vec3 v = normalize(vWP - cameraPosition);
  // wet sand goes dark and turns into a soft mirror: the sky, and a hot streak of sun where it lines up
  vec3 r = reflect(v, vec3(0.0, 1.0, 0.0));
  float spec = pow(max(dot(r, uSunDir), 0.0), 90.0) * 1.4 + pow(max(dot(r, uSunDir), 0.0), 12.0) * 0.25;
  c = mix(c, c * vec3(0.6, 0.56, 0.62) + horizon(r) * 0.22 + vec3(1.0, 0.8, 0.52) * spec * (1.0 - 0.8 * sh), wet);
  // a thin dark rim where the last wave stopped
  c *= 1.0 - 0.18 * sstep(0.012, 0.0, abs(vWP.y - wl)) * (1.0 - sstep(0.0, 0.02, eta(vWP.x) - vWP.y));
  gl_FragColor = vec4(mix(c, horizon(v), sstep(uFogNear, uFogFar, vDepth)), 1.0);
}`;

// Props: hemisphere ambient (violet sky above, warm sand bounce below), the sun from behind, light through
// thin leaves when they hang between the eye and the sun, and a bright rim on edges seen against it.
const PROP_V = `
uniform vec2 uSnap; uniform vec3 uLight; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uSunCol;
uniform float uTrans; uniform float uRim; uniform float uUv;
varying vec3 vAff; varying vec3 vLit; varying float vDepth; varying vec3 vWP;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * normal);
  vWP = wp.xyz;
  vec3 v = normalize(wp.xyz - cameraPosition);
  float dif = max(dot(n, uLight), 0.0);
  float tr = max(dot(-n, uLight), 0.0) * uTrans * max(dot(v, uLight), 0.0);
  float rim = pow(1.0 - abs(dot(n, v)), 3.0) * pow(max(dot(v, uLight), 0.0), 2.0) * uRim;
  vLit = mix(uGround, uSky, n.y * 0.5 + 0.5) + uSunCol * (dif + tr + rim);
  vec4 mv = viewMatrix * wp;
  vec4 p = projectionMatrix * mv;
  ${SNAP}
  gl_Position = p;
  vAff = vec3(uv * uUv * p.w, p.w);
  vDepth = -mv.z;
}`;
const PROP_F = `${SHORE}
uniform sampler2D uMap; uniform vec3 uTint; uniform float uFogNear; uniform float uFogFar; uniform float uFogAmt;
varying vec3 vAff; varying vec3 vLit; varying float vDepth; varying vec3 vWP;
void main(){
  vec3 c = texture2D(uMap, vAff.xy / vAff.z).rgb * uTint * vLit;
  vec3 v = normalize(vWP - cameraPosition);
  gl_FragColor = vec4(mix(c, horizon(v), sstep(uFogNear, uFogFar, vDepth) * uFogAmt), 1.0);
}`;

const WATER_V = `${SHORE}
uniform vec2 uSnap;
varying vec3 vWP; varying float vDepth; varying float vZb; varying float vS;
float swell(vec2 p){
  return (0.06 * sin(p.x * 0.15 + p.y * 0.05 + uTime * 0.7) + 0.04 * sin(p.y * 0.21 - p.x * 0.06 - uTime * 0.55)) * (1.0 - 0.8 * sstep(-10.0, -2.0, p.y));
}
void main(){
  vec3 w = position;
  float s = clamp((phase(w.x) - 0.3) / 0.7, 0.0, 1.0);
  vZb = -18.0 + 17.7 * s; vS = s;
  w.y = swell(w.xz) + sstep(-9.0, -1.0, w.z) * eta(w.x) + 0.11 * s * exp(-pow((w.z - vZb) / 1.3, 2.0));
  vec4 wp = modelMatrix * vec4(w, 1.0);
  vWP = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vec4 p = projectionMatrix * mv;
  ${SNAP}
  gl_Position = p;
  vDepth = -mv.z;
}`;
const WATER_F = `${SHORE}
uniform float uFogNear; uniform float uFogFar; uniform vec3 uSunPos; uniform float uFlash;
varying vec3 vWP; varying float vDepth; varying float vZb; varying float vS;
void main(){
  float depth = vWP.y - hs(vWP.xz);
  if (depth < 0.0) discard;
  vec3 v = normalize(vWP - cameraPosition);
  vec3 hz = horizon(v);
  // shallows: clear aqua over the sand, deepening to violet-blue
  vec3 c = mix(vec3(0.5, 0.8, 0.76), vec3(0.24, 0.3, 0.5), sstep(0.04, 1.6, depth));
  float graze = 1.0 - abs(v.y);
  c = mix(c, mix(vec3(0.82, 0.46, 0.55), hz, 0.6), sstep(0.8, 1.0, graze) * 0.8);
  float n = vnoise(vec3(vWP.x * 0.7, vWP.z * 2.2, uTime * 0.6));
  c *= 0.92 + 0.16 * n;
  // the road of light to the sun
  vec2 toSun = normalize(uSunPos.xz - cameraPosition.xz), rel = vWP.xz - cameraPosition.xz;
  float along = dot(rel, toSun), lat = abs(rel.x * toSun.y - rel.y * toSun.x);
  float road = along > 0.0 ? exp(-pow(lat / (0.8 + along * 0.075), 2.0)) : 0.0;
  float glit = step(0.78 - 0.12 * road, vnoise(vec3(floor(vWP.x * 1.4), floor(vWP.z * 3.0), floor(uTime * 5.0))));
  c = mix(c, vec3(1.0, 0.78, 0.45), road * (0.35 + 0.65 * glit) * (0.7 + 0.5 * uFlash));
  // foam: the lip of the swash, and the crest of the wave rolling in
  float lip = 1.0 - sstep(0.0, 0.03 + 0.03 * n, depth);
  float crest = sstep(0.45, 0.8, vS) * (1.0 - sstep(0.0, 0.5 + 0.4 * n, abs(vWP.z - vZb - 0.25)));
  float foam = max(lip, crest * step(0.35, n));
  c = mix(c, vec3(1.0, 0.95, 0.9), foam);
  float a = mix(0.45, 1.0, sstep(0.0, 0.5, depth));
  a = max(a, foam);
  float fg = sstep(uFogNear, uFogFar, vDepth);
  gl_FragColor = vec4(mix(c, hz, fg), mix(a, 1.0, fg));
}`;

/* Cast shadows, baked once (nothing that casts one moves): every caster triangle is pushed along the
   sunlight onto the sand, filled into a top-down mask, then softened. The sand samples it by world x/z.
   Filling a mask, not drawing dark geometry, keeps overlapping shadows from stacking darker. */
const SHADOW_BOX: [number, number, number, number] = [-48, -14, 96, 52]; // x0, z0, width, depth
function* bakeShadows(casters: THREE.BufferGeometry[]): Generator<void, THREE.Texture, void> {
  const W = 1024, H = 512, [x0, z0, bw, bd] = SHADOW_BOX;
  const make = () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    if (!g) throw new Error("2d canvas unavailable");
    return [c, g] as const;
  };
  const [sharp, g] = make();
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#fff";
  const dx = -LIGHT.x, dy = -LIGHT.y, dz = -LIGHT.z;
  const proj = (x: number, y: number, z: number): [number, number] => {
    let t = 0;
    for (let i = 0; i < 6; i++) t = Math.max(0, (y - hs(x + dx * t, z + dz * t)) / -dy);
    return [((x + dx * t - x0) / bw) * W, ((z + dz * t - z0) / bd) * H];
  };
  for (const geo of casters) {
    yield;
    const p = (geo.index ? geo.toNonIndexed() : geo).attributes.position;
    for (let i = 0; i + 2 < p.count; i += 3) {
      g.beginPath();
      for (let j = 0; j < 3; j++) {
        const [u, v] = proj(p.getX(i + j), p.getY(i + j), p.getZ(i + j));
        if (j) g.lineTo(u, v);
        else g.moveTo(u, v);
      }
      g.closePath();
      g.fill();
    }
  }
  yield;
  const [soft, g2] = make();
  g2.filter = "blur(2px)";
  g2.drawImage(sharp, 0, 0);
  const t = new THREE.CanvasTexture(soft);
  t.flipY = false;
  t.generateMipmaps = false;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  return t;
}

// Feathered-palm textures: frond green with paler leaflet midribs, grey-tan ringed bark. 32px, nearest.
function palmTex(kind: "leaf" | "bark") {
  const S = 32, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  if (!g) throw new Error("2d canvas unavailable");
  let seed = kind === "leaf" ? 23 : 31;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = 0.85 + r() * 0.2;
    if (kind === "leaf") g.fillStyle = x % 8 === 0 ? `rgb(${214 * k},${224 * k},${150 * k})` : `rgb(${136 * k},${174 * k},${92 * k})`;
    else g.fillStyle = y % 5 === 0 ? `rgb(${120 * k},${104 * k},${90 * k})` : `rgb(${176 * k},${156 * k},${132 * k})`;
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// White sand: near-white grains, a few darker and a few bright ones. 32px, nearest-filtered.
function sandTex() {
  const S = 32, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  if (!g) throw new Error("2d canvas unavailable");
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const f = r(), k = 0.9 + r() * 0.1;
    g.fillStyle = f > 0.95 ? "rgb(196,186,172)" : f > 0.9 ? "rgb(255,253,248)" : `rgb(${242 * k},${236 * k},${224 * k})`;
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A tuft of dune grass: seven thin blades fanning out from one root. */
function tuftGeo() {
  const pos: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, r = 0.16 + (i % 3) * 0.12, h = 0.75 + (i % 4) * 0.13, c = Math.cos(a), s = Math.sin(a);
    const b = [-s * 0.035, 0, c * 0.035, s * 0.035, 0, -c * 0.035], t = [c * r, h, s * r];
    pos.push(...b, ...t, b[3], b[4], b[5], b[0], b[1], b[2], ...t);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  return g;
}

export function* buildBeach(k: PsxKit): Generator<void, SceneDef, void> {
  const { rnd, facet, tex, view, U } = k;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 760);

  const sunDirU = { value: SUN.clone().normalize() };
  const flashU = { value: 0 };
  const shared = { uTime: U.uTime, uSunDir: sunDirU };

  /* ---- sky ---- */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(200, 32, 20),
    new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...shared, uFlash: flashU }, vertexShader: SKY_V, fragmentShader: SKY_F }),
  );
  sky.renderOrder = -1;
  scene.add(sky);

  /* ---- light: one low sun behind the scene, a violet sky above, warm bounce off the sand ---- */
  const lightU = { value: LIGHT };
  const SKY = new THREE.Color("#a890c0"), GROUND = new THREE.Color("#e0bc9c"), SUNC = new THREE.Color("#ffc888").multiplyScalar(1.35);
  const mat = (o: { map: THREE.Texture; tint: string; uv?: number; amb?: number; trans?: number; rim?: number; fogAmt?: number }) =>
    new THREE.ShaderMaterial({
      uniforms: {
        ...shared, uSnap: U.uSnap, uLight: lightU, uMap: { value: o.map }, uTint: { value: new THREE.Color(o.tint) }, uUv: { value: o.uv ?? 1 },
        uSky: { value: SKY.clone().multiplyScalar(o.amb ?? 1) }, uGround: { value: GROUND.clone().multiplyScalar(o.amb ?? 1) },
        uSunCol: { value: SUNC }, uTrans: { value: o.trans ?? 0 }, uRim: { value: o.rim ?? 0.5 },
        uFogNear: U.uFogNear, uFogFar: U.uFogFar, uFogAmt: { value: o.fogAmt ?? 1 },
      },
      vertexShader: PROP_V,
      fragmentShader: PROP_F,
    });
  const m = {
    trunk: mat({ map: tex.tBark, tint: "#ffe4c8", amb: 1.25, rim: 1.2 }),
    frond: mat({ map: tex.tPlain, tint: "#c4e894", trans: 0.75, rim: 0.8 }),
    frond2: mat({ map: tex.tPlain, tint: "#a6d484", trans: 0.75, rim: 0.8 }),
    drift: mat({ map: tex.tPlain, tint: "#ecdccc", rim: 1 }),
    rock: mat({ map: tex.tStone, tint: "#c4b0bc", uv: 1.5, amb: 0.85, rim: 0.8 }),
    shell: mat({ map: tex.tPlain, tint: "#ffd6c8", rim: 1.5 }),
    shell2: mat({ map: tex.tPlain, tint: "#f4e8dc", rim: 1.5 }),
    star: mat({ map: tex.tPlain, tint: "#ff8a5c", amb: 0.9 }),
    print: mat({ map: tex.tPlain, tint: "#b8a8a4", amb: 0.8, rim: 0 }),
    bottle: mat({ map: tex.tPlain, tint: "#7cc6a0", trans: 0.8, rim: 1.5 }),
    cork: mat({ map: tex.tBark, tint: "#e0aa78" }),
    head: mat({ map: tex.tStone, tint: "#7a5a84", amb: 0.55, rim: 0.3, fogAmt: 0.8 }),
    fTrunk: mat({ map: palmTex("bark"), tint: "#f4e2d0", amb: 1.15, rim: 1 }),
    fFrond: mat({ map: palmTex("leaf"), tint: "#eef6d8", trans: 0.8, rim: 0.6 }),
  };
  m.print.polygonOffset = true;
  m.print.polygonOffsetFactor = -2;
  m.print.polygonOffsetUnits = -2;

  /* ---- sand: one sheet from under the water up to the dune line ---- */
  const NX = 120, NZ = 110;
  const sg = new THREE.PlaneGeometry(1, 1, NX, NZ);
  sg.rotateX(-Math.PI / 2);
  const sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const u = sp.getX(i) * 2, v = sp.getZ(i) + 0.5;
    const x = Math.sign(u) * Math.abs(u) ** 1.4 * 150, z = -30 + v * 80;
    sp.setXYZ(i, x, hs(x, z), z);
  }
  yield;
  const sand = facet(sg, 0.02);
  yield;
  const spos = sand.attributes.position, suv = sand.attributes.uv;
  for (let i = 0; i < spos.count; i++) suv.setXY(i, spos.getX(i) / 3, spos.getZ(i) / 3);
  const sandMat = new THREE.ShaderMaterial({
    uniforms: {
      ...shared, uSnap: U.uSnap, uMap: { value: sandTex() }, uLight: lightU,
      uAmb: { value: new THREE.Color("#a898b8") }, uSunCol: { value: new THREE.Color("#ffc890").multiplyScalar(1.25) },
      uShadow: { value: null as THREE.Texture | null }, uShadowBox: { value: new THREE.Vector4(...SHADOW_BOX) },
      uFogNear: U.uFogNear, uFogFar: U.uFogFar,
    },
    vertexShader: SAND_V,
    fragmentShader: SAND_F,
  });
  const sandMesh = new THREE.Mesh(sand, sandMat);
  sandMesh.frustumCulled = false;
  scene.add(sandMesh);

  /* ---- sea: a grid fine across the surf zone, coarse out to the horizon; displaced on the GPU ---- */
  const WX = 110, WZ = 150;
  const wg = new THREE.PlaneGeometry(1, 1, WX, WZ);
  wg.rotateX(-Math.PI / 2);
  const wp = wg.attributes.position;
  for (let i = 0; i < wp.count; i++) {
    const u = wp.getX(i) * 2, v = wp.getZ(i) + 0.5;
    const z = v > 0.5 ? 9 - (1 - v) * 2 * 32 : -23 - ((0.5 - v) * 2) ** 2.2 * 640;
    wp.setXYZ(i, Math.sign(u) * Math.abs(u) ** 1.6 * 680, 0, z);
  }
  yield;
  const water = new THREE.Mesh(
    wg,
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { ...shared, uSnap: U.uSnap, uFogNear: U.uFogNear, uFogFar: U.uFogFar, uSunPos: { value: SUN }, uFlash: flashU },
      vertexShader: WATER_V,
      fragmentShader: WATER_F,
    }),
  );
  water.frustumCulled = false;
  scene.add(water);

  /* ---- the sun, half sunk, and clouds streaked across the glow ---- */
  const sun = k.sunDisc(scene, SUN.x, SUN.y, SUN.z, 17, "#fff0c8", "#ffa868");
  const clouds: { g: THREE.Mesh; x: number; sp: number; ph: number }[] = [];
  const cloudGeo = new THREE.CircleGeometry(1, 9);
  for (let i = 0; i < 16; i++) {
    const y = 14 + Math.pow(rnd(), 1.4) * 80, near = Math.max(0, 1 - y / 70);
    const col = new THREE.Color("#7e4f86").lerp(new THREE.Color("#ffb07a"), near * near).lerp(new THREE.Color("#ffd8a0"), rnd() * 0.15);
    const c = new THREE.Mesh(cloudGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55 + rnd() * 0.35, depthWrite: false }));
    const a = SUN_AZ + (rnd() - 0.5) * 1.6, r = 340 + rnd() * 90;
    const x = -r * Math.sin(a);
    c.position.set(x, y, -r * Math.cos(a));
    c.scale.set(30 + rnd() * 70, 1.2 + rnd() * 2.8, 1);
    c.renderOrder = 0;
    scene.add(c);
    clouds.push({ g: c, x, sp: 0.4 + rnd() * 0.6, ph: rnd() * 6.28 });
  }

  /* ---- props ---- */
  const { add, flush, flushing } = k.batcher();
  // Everything that casts a shadow on the sand goes through here as well, already placed in the world.
  const casters: THREE.BufferGeometry[] = [];
  const cm = new THREE.Matrix4(), cq = new THREE.Quaternion(), ce = new THREE.Euler(), cp = new THREE.Vector3(), cs = new THREE.Vector3();
  const addC = (geo: THREE.BufferGeometry, mt: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc = 1) => {
    cm.compose(cp.set(x, y, z), cq.setFromEuler(ce.set(rx, ry, rz)), cs.set(sc, sc, sc));
    casters.push(geo.clone().applyMatrix4(cm));
    add(geo, mt, x, y, z, rx, ry, rz, sc);
  };
  const up = new THREE.Vector3(0, 1, 0);
  const seg = (a: V3, b: V3, r0: number, r1: number, n = 5) => {
    const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b) * 1.08, n, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return facet(g, 0.03);
  };

  // palms leaning out toward the water
  /* A frond: a spine arching up and out then drooping, folded into a shallow V, with a saw-tooth edge
     for the leaflets. Both faces are built (flat-shaded apart) so light through the leaf reads from
     either side. Built along +x from the crown. */
  const frondGeo = (L: number, arch: number) => {
    const N = 22, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, x = L * u, y = L * (0.34 * u - arch * u * u);
      const w = 0.62 * Math.sin(Math.PI * Math.min(1, u * 1.08)) ** 0.7 * (1 - 0.35 * u) * (i % 2 ? 0.45 : 1);
      const dip = 0.22 * w + 0.12 * u;
      pos.push(x, y - dip, -w, x, y, 0, x, y - dip, w);
    }
    for (let i = 0; i < N; i++) {
      const b = i * 3;
      idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4);
      idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
    g.setIndex(idx);
    return facet(g, 0.015);
  };
  const fronds = [0, 1, 2, 3].map((i) => frondGeo(3.3 + i * 0.25, 0.75 + i * 0.18));
  const crownG = facet(new THREE.IcosahedronGeometry(0.3, 1), 0.04);
  const nut = facet(new THREE.IcosahedronGeometry(0.17, 1), 0.02);
  const palm = (x: number, z: number, s: number, ry: number, lean: number) => {
    const H = 5.5 + rnd() * 2, n = 12;
    const xf = new THREE.Matrix4().compose(new THREE.Vector3(x, hs(x, z) - 0.2, z), new THREE.Quaternion().setFromAxisAngle(up, ry), new THREE.Vector3(s, s, s));
    const P = (i: number) => new THREE.Vector3(lean * (i / n) ** 2, (H * i) / n, 0);
    // ringed trunk: each segment flares a little at its foot, like the scars of old fronds
    for (let i = 0; i < n; i++) {
      const r = 0.26 - 0.07 * (i / n);
      addC(seg(P(i), P(i + 1), r * 1.08, r * 0.94, 8).applyMatrix4(xf), m.trunk);
    }
    const top = P(n).applyMatrix4(xf);
    add(crownG, m.frond2, top.x, top.y, top.z, rnd() * 3, rnd() * 3, 0, s);
    // an upright inner ring and a drooping outer ring
    for (let f = 0; f < 12; f++) {
      const inner = f < 4, a = ry + (inner ? f / 4 + 0.12 : (f - 4) / 8) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
      const lift = inner ? 0.55 + rnd() * 0.25 : 0.05 + rnd() * 0.25;
      const g = fronds[inner ? Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 3)].clone().rotateX((rnd() - 0.5) * 0.5).rotateZ(lift).rotateY(a);
      addC(g, f % 2 ? m.frond2 : m.frond, top.x, top.y, top.z, 0, 0, 0, s * (inner ? 0.8 : 1));
    }
    for (let c = 0; c < 4; c++) {
      const a = c * 1.6 + rnd() * 0.4;
      add(nut, m.cork, top.x + Math.cos(a) * 0.24 * s, top.y - 0.22 * s, top.z + Math.sin(a) * 0.24 * s, 0, 0, 0, s);
    }
  };
  // the camera sees a narrow strip of shore, so the palms stand near its edges and lean in over the water
  palm(-5.8, 3.3, 0.9, 1.1, 4.2);
  palm(-9, 5, 0.85, 0.7, 2.4);
  palm(8.8, 3.8, 0.95, 2.05, 3.8);
  palm(12.5, 5.6, 0.8, 2.4, 2.2);
  yield;
  palm(-7.6, 1.8, 0.75, 0.95, 3.2);
  palm(6.4, 2.6, 0.7, 2.3, 2.6);
  yield;
  palm(-12, 6.2, 0.9, 0.5, 1.4);

  // driftwood: a bleached trunk with a broken limb, lying across the slope
  const dA = new THREE.Vector3(3.8, 0, 3.6), dB = new THREE.Vector3(7.6, 0, 4.4);
  dA.y = hs(dA.x, dA.z) + 0.12;
  dB.y = hs(dB.x, dB.z) + 0.1;
  addC(seg(dA, dB, 0.17, 0.11, 6), m.drift);
  const dC = dA.clone().lerp(dB, 0.35), dD = dC.clone().add(new THREE.Vector3(0.4, 0.75, -1.1));
  addC(seg(dC, dD, 0.1, 0.05, 5), m.drift);
  const stump = facet(new THREE.DodecahedronGeometry(0.34, 0), 0.08);
  add(stump, m.drift, dB.x + 0.15, dB.y, dB.z + 0.05, 0, 0, 0, 0.7);

  yield;
  // rocks at the water's edge, half buried
  const rock = facet(new THREE.DodecahedronGeometry(1, 0), 0.32);
  ([[-15, -0.6, 1.3], [-13.4, 0.4, 0.8], [-16.6, 0.9, 0.6], [16, -2.4, 0.9], [17.2, -1.5, 0.55]] as const).forEach(([x, z, s]) =>
    addC(rock, m.rock, x, hs(x, z) + s * 0.25, z, rnd() * 3, rnd() * 3, rnd() * 3, s),
  );

  // shells and starfish on the dry sand
  const shellG = facet(new THREE.ConeGeometry(0.11, 0.07, 6).scale(1, 1, 0.8), 0.01);
  const starArm = facet(new THREE.ConeGeometry(0.05, 0.2, 3).rotateX(Math.PI / 2).translate(0, 0, 0.1).scale(1, 0.4, 1));
  for (let i = 0; i < 26; i++) {
    const x = (rnd() - 0.5) * 26, z = 2.8 + rnd() * 5.5;
    addC(shellG, rnd() > 0.5 ? m.shell : m.shell2, x, hs(x, z) + 0.02, z, 0, rnd() * 6, 0, 0.8 + rnd() * 0.8);
  }
  for (let i = 0; i < 3; i++) {
    const x = -4 + i * 5.5 + rnd(), z = 3.2 + rnd() * 3, ry = rnd() * 6, y = hs(x, z) + 0.02;
    for (let a = 0; a < 5; a++) addC(starArm, m.star, x, y, z, 0, ry + (a / 5) * Math.PI * 2, 0, 1.4);
  }

  // footprints walking down to the water, gone below the wet line
  const printG = new THREE.CircleGeometry(0.11, 7).rotateX(-Math.PI / 2).scale(1, 1, 1.8);
  for (let i = 0; i < 16; i++) {
    const f = i / 15, side = i % 2 ? 1 : -1;
    const x = -7 + f * 5 + side * 0.17, z = 8.6 - f * 6;
    if (z < 3) break;
    add(printG, m.print, x, hs(x, z) + 0.02, z, -Math.atan(0.075), -0.53, 0);
  }

  // a headland far off to the right, dark against the haze, and a stack off its point
  const head = facet(new THREE.IcosahedronGeometry(1, 1), 0.18);
  ([[190, -300, 70, 26, 40], [130, -280, 36, 14, 22], [95, -265, 9, 13, 9], [-260, -340, 60, 9, 30]] as const).forEach(([x, z, sx, sy, sz]) => {
    const g = head.clone();
    g.scale(sx, sy, sz);
    add(g, m.head, x, -sy * 0.25, z, 0, rnd() * 3, 0);
  });

  /* ---- the second kind of palm, for the background: one smooth ringed tube of a trunk up a gentle S,
     and feathered fronds, a midrib arching out and drooping with paired leaflets folded down in a V ---- */
  const trunkGeo = (spine: V3[], r0: number, r1: number, sides = 9) => {
    const pos: number[] = [], idx: number[] = [], uvs: number[] = [];
    const tg = new THREE.Vector3(), nA = new THREE.Vector3(), nB = new THREE.Vector3(), ref = new THREE.Vector3(1, 0, 0);
    const N = spine.length;
    spine.forEach((c, i) => {
      tg.subVectors(spine[Math.min(N - 1, i + 1)], spine[Math.max(0, i - 1)]).normalize();
      nA.crossVectors(tg, ref).normalize();
      nB.crossVectors(tg, nA).normalize();
      const t = i / (N - 1);
      const r = (r0 + (r1 - r0) * t) * (1 + 0.55 * Math.exp(-t * 18)) * (i % 2 ? 0.94 : 1.04);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        pos.push(c.x + (nA.x * ca + nB.x * sa) * r, c.y + (nA.y * ca + nB.y * sa) * r, c.z + (nA.z * ca + nB.z * sa) * r);
        uvs.push(j / sides, t * 6);
      }
    });
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j, b = a + sides + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    return facet(g);
  };
  const featherGeo = (droop: number, len: number, K = 14) => {
    const pos: number[] = [], uvs: number[] = [];
    const rib = Array.from({ length: K + 1 }, (_, k) => {
      const t = k / K;
      return new THREE.Vector3(len * t * (1 - 0.12 * droop * t), len * (0.42 * Math.sin(t * Math.PI * 0.7) - droop * t * t), 0);
    });
    for (let k = 1; k < K; k++) {
      const t = k / K, w = 0.95 * Math.sin(Math.PI * Math.min(1, t * 1.08)) * (1 - 0.25 * t) + 0.08;
      const a = rib[k], b = rib[k + 1], dir = b.clone().sub(a).normalize();
      for (const side of [-1, 1]) {
        const tip = a.clone().addScaledVector(dir, w * 0.55).add(new THREE.Vector3(0, -0.24 * w - 0.05, side * w));
        // both faces, so the leaflet lights from either side
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z, tip.x, tip.y, tip.z, b.x, b.y, b.z, a.x, a.y, a.z, tip.x, tip.y, tip.z);
        uvs.push(0, 0, 1, 0, 0.5, 1, 1, 0, 0, 0, 0.5, 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  };
  const feathers = [0.15, 0.35, 0.6, 0.85].map((d) => featherGeo(d, 3.8));
  /* The horizon palms are a few pixels across: fronds with a third of the leaflets, a coarser
     trunk and no coconuts (under half a pixel there). Nothing here draws from rnd(), so every
     palm still stands, leans and turns as before. */
  const feathersFar = [0.15, 0.35, 0.6, 0.85].map((d) => featherGeo(d, 3.8, 5));
  const fNut = facet(new THREE.IcosahedronGeometry(0.17, 1), 0.02);
  const featherPalm = (base: V3, s: number, lean: number, ry: number, cast = false) => {
    const far = !cast, H = 6 + rnd() * 3, n = far ? 8 : 18, wob = rnd() * 6, put = cast ? addC : add;
    const xf = new THREE.Matrix4().compose(base.clone().setY(base.y - 0.25), new THREE.Quaternion().setFromAxisAngle(up, ry), new THREE.Vector3(s, s, s));
    const P = (i: number) => {
      const t = i / n;
      return new THREE.Vector3(lean * (t * t * 0.85 + 0.15 * Math.sin(t * Math.PI)), H * t, 0.25 * Math.sin(t * 3 + wob) * t);
    };
    put(trunkGeo(Array.from({ length: n + 1 }, (_, i) => P(i)), 0.26, 0.15, far ? 5 : 9).applyMatrix4(xf), m.fTrunk);
    const top = P(n).applyMatrix4(xf);
    const crown = 12 + Math.floor(rnd() * 3);
    for (let f = 0; f < crown; f++) {
      const a = (f / crown) * Math.PI * 2 + rnd() * 0.35;
      const lift = f % 3 === 0 ? -0.25 - rnd() * 0.2 : 0.05 + (rnd() - 0.5) * 0.3;
      const g = (far ? feathersFar : feathers)[Math.min(3, Math.floor(rnd() * 4))].clone().rotateZ(lift).rotateX((rnd() - 0.5) * 0.5).rotateY(a);
      put(g, m.fFrond, top.x, top.y, top.z, 0, 0, 0, s * (0.85 + rnd() * 0.3));
    }
    for (let c = 0; c < (far ? 0 : 5); c++) {
      const a = c * 1.31 + wob;
      add(fNut, m.cork, top.x + Math.cos(a) * 0.24 * s, top.y - (0.22 + (c % 2) * 0.12) * s, top.z + Math.sin(a) * 0.24 * s, 0, 0, 0, s);
    }
  };
  // On the beach, a line of them further along the sand on both sides, past the near palms. Each side
  // and the horizon is a batch of its own, so a turned view skips the ones behind it.
  for (const side of [-1, 1]) {
    yield* flushing(scene);
    for (let i = 0; i < 14; i++) {
      yield;
      const x = side * (16 + Math.pow(rnd(), 0.8) * 46), z = 5 + rnd() * 13;
      featherPalm(new THREE.Vector3(x, hs(x, z), z), 0.95 + rnd() * 0.4, 1 + rnd() * 2.4, (side < 0 ? 0.6 : 2.5) + (rnd() - 0.5) * 0.8, true);
    }
  }
  yield* flushing(scene);
  // and on the horizon either side of the sun: a stand along the headland on the right and its stack,
  // and on the low island to the left, drawn large enough to read at that distance.
  const onLump = function* ([x, z, sx, sy, sz]: readonly number[], count: number, s0: number) {
    for (let i = 0; i < count; i++) {
      yield;
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.7, dx = Math.cos(a) * r * sx, dz = Math.sin(a) * r * sz;
      const y = -sy * 0.25 + sy * Math.sqrt(Math.max(0, 1 - (dx / sx) ** 2 - (dz / sz) ** 2)) - 1.5;
      featherPalm(new THREE.Vector3(x + dx, y, z + dz), s0 * (0.8 + rnd() * 0.45), 1 + rnd() * 2.5, rnd() * 6.28);
    }
  };
  yield* onLump([190, -300, 70, 26, 40], 22, 2.6);
  yield* onLump([130, -280, 36, 14, 22], 10, 2.4);
  yield* onLump([-260, -340, 60, 9, 30], 18, 2.8);
  yield* flushing(scene);
  sandMat.uniforms.uShadow.value = yield* bakeShadows(casters);

  /* ---- the bottle, adrift in the shallows ---- */
  const bottle = new THREE.Group();
  scene.add(bottle);
  add(facet(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 6)), m.bottle);
  add(facet(new THREE.CylinderGeometry(0.06, 0.15, 0.24, 6)), m.bottle, 0, 0.42, 0);
  add(facet(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 5)), m.cork, 0, 0.58, 0);
  flush(bottle);
  const BX = 3.5, BZ = -4.2;

  /* ---- glitter on the swell along the line to the sun ---- */
  const CX = 1.5, CZ = 9.5;
  const NG = 200, gp = new Float32Array(NG * 3), gBase: number[] = [];
  {
    const dx = SUN.x - CX, dz = SUN.z - CZ, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    for (let i = 0; i < NG; i++) {
      const d = 22 + Math.pow(rnd(), 0.7) * 380, w = (rnd() - 0.5) * (1 + d * 0.11);
      gBase.push(CX + ux * d - uz * w, CZ + uz * d + ux * w);
    }
  }
  const glintGeo = new THREE.BufferGeometry();
  glintGeo.setAttribute("position", new THREE.BufferAttribute(gp, 3));
  const glints = new THREE.Points(glintGeo, new THREE.PointsMaterial({ color: "#fff0c0", size: 1, sizeAttenuation: false }));
  glints.frustumCulled = false;
  scene.add(glints);

  /* ---- gulls, dark against the glow ---- */
  const gullGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.7, 0.25, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.7, 0.25, 0),
  ]);
  const gullMat = new THREE.LineBasicMaterial({ color: "#3a2440" });
  const gulls = Array.from({ length: 6 }, (_, i) => {
    const l = new THREE.LineSegments(gullGeo, gullMat);
    scene.add(l);
    return { l, r: 10 + rnd() * 14, y: 12 + rnd() * 10, sp: (0.08 + rnd() * 0.08) * (i % 3 ? 1 : -1), ph: rnd() * 6.28, cz: -22 - rnd() * 12 };
  });

  /* ---- inland, behind the eye: a thatched hut at the top of the sand with a plank path down from it
     and a canoe drawn up beside it, grass along the dune, palms and scrub, and past them the green
     island climbing to a bare crag. The sun is ahead, so all this is lit from the front. Drawn only
     when the view turns that far. ---- */
  yield;
  const rear = new THREE.Group();
  scene.add(rear);
  const inland = {
    hill: mat({ map: tex.tLeaf, tint: "#a8c890", amb: 0.95, rim: 0 }),
    bush: mat({ map: tex.tLeaf, tint: "#b4d48c", amb: 1.1, rim: 0 }),
    bush2: mat({ map: tex.tLeaf, tint: "#8cb880", amb: 1, rim: 0 }),
    grass: mat({ map: tex.tPlain, tint: "#c8cc88", rim: 0 }),
    crag: mat({ map: tex.tStone, tint: "#a08c98", uv: 1.5, amb: 0.8, rim: 0 }),
    thatch: mat({ map: tex.tBark, tint: "#ffd89c", uv: 3, amb: 1.2, rim: 0 }),
    wood: mat({ map: tex.tBark, tint: "#e8c4a0", uv: 1.5, rim: 0 }),
    weave: mat({ map: tex.tPlain, tint: "#e4c490", rim: 0 }),
    dark: mat({ map: tex.tPlain, tint: "#4a3438", amb: 0.6, rim: 0 }),
    paint: mat({ map: tex.tPlain, tint: "#4fa8a4", rim: 0 }),
  };
  const lamp = new THREE.MeshBasicMaterial({ color: "#ffe0a0" });
  const TOP = 50; // where the sheet of sand ends and the land takes over
  const bump = (x: number, z: number, cx: number, cz: number, r: number, h: number) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  const landH = (x: number, z: number) => {
    const d = z - TOP;
    return hs(x, z) - 0.05 + sstep(0, 60, d) * (
      bump(x, z, -10, 205, 62, 62) + bump(x, z, -120, 190, 70, 34) + bump(x, z, 95, 215, 80, 40) + bump(x, z, 210, 170, 70, 24) + bump(x, z, -230, 150, 60, 18)
      + 2.2 * Math.sin(x * 0.06 + z * 0.04) + 1.4 * Math.sin(x * 0.15 - z * 0.09));
  };
  {
    const lg = new THREE.PlaneGeometry(620, 210, 62, 24);
    lg.rotateX(-Math.PI / 2);
    lg.translate(0, 0, TOP + 105);
    const p = lg.attributes.position, uv = lg.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, landH(x, z));
      uv.setXY(i, x / 9, z / 9);
    }
    k.mesh(facet(lg), inland.hill, rear);
    yield;

    // The crag: a sheer plug of rock with a broken top, and a shoulder leaning on it.
    const plug = (x: number, z: number, r: number, h: number, ry: number) => {
      const g = new THREE.CylinderGeometry(r * 0.42, r, h, 9, 5);
      const q = g.attributes.position;
      for (let i = 0; i < q.count; i++) if (q.getY(i) > h / 2 - 0.01) q.setY(i, h / 2 - (0.5 + 0.5 * Math.sin(q.getX(i) * 0.9 + 1)) * h * 0.2);
      add(k.wallUV(facet(g, r * 0.22), 1 / 9), inland.crag, x, landH(x, z) + h * 0.32, z, 0, ry, 0);
    };
    plug(-14, 208, 30, 62, 0.4);
    plug(16, 214, 21, 38, 1.5);
    yield;

    // The hut, facing the sea: a deck on posts, woven walls, a doorway, shutters, two tiers of thatch.
    const HX = -10, HZ = 31, HY = hs(HX, HZ) + 0.55;
    const b = (w: number, h: number, d: number, mt: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
      add(facet(new THREE.BoxGeometry(w, h, d)), mt, HX + x, HY + y, HZ + z, rx, ry, rz);
    b(7.4, 0.18, 6.6, inland.wood, 0, -0.1, 0);
    for (const x of [-3.4, 0, 3.4]) for (const z of [-3, 0, 3]) b(0.24, 1.6, 0.24, inland.wood, x, -0.85, z);
    b(5.4, 2.4, 4, inland.weave, 0, 1.2, 0.9);
    for (let i = -4; i <= 4; i++) b(0.07, 2.4, 0.07, inland.wood, i * 0.66, 1.2, -1.12);
    b(1.1, 2, 0.1, inland.dark, 0, 1, -1.12);
    b(0.26, 0.34, 0.26, lamp, 0.95, 1.95, -1.4);
    for (const s of [-1, 1]) {
      b(1.1, 0.9, 0.1, inland.dark, s * 1.75, 1.4, -1.12);
      b(1.2, 0.08, 0.8, inland.paint, s * 1.75, 1.98, -1.45, 0.5);
      b(0.16, 2.5, 0.16, inland.wood, s * 3.4, 1.2, -3);
      b(0.08, 0.08, 6, inland.wood, s * 3.6, 0.85, 0);
      b(2.2, 0.08, 0.08, inland.wood, s * 2.4, 0.85, -3.2);
    }
    const roof = (r: number, h: number, y: number) =>
      add(facet(new THREE.ConeGeometry(r, h, 4, 3).rotateY(Math.PI / 4), 0.12), inland.thatch, HX, HY + y, HZ + 0.1);
    roof(6.6, 2.2, 3.2);
    roof(4.2, 2.6, 4.7);
    for (let i = 0; i < 3; i++) b(1.5, 0.12, 0.42, inland.wood, 0, -0.32 - i * 0.2, -3.6 - i * 0.42);
    // The path: planks laid down the sand from the steps.
    for (let i = 0; i < 15; i++) {
      const f = i / 14, x = HX + f * f * 5.5, z = HZ - 5.2 - i * 0.86;
      add(facet(new THREE.BoxGeometry(1.5, 0.07, 0.6), 0.05), inland.wood, x, hs(x, z) + 0.05, z, -0.075, -f * 0.55 + (rnd() - 0.5) * 0.12, 0);
    }
    for (const [x, z] of [[-11.6, 24], [-7.7, 21], [-8.8, 16.5]]) {
      add(facet(new THREE.CylinderGeometry(0.05, 0.07, 1.5, 5)), inland.wood, x, hs(x, z) + 0.7, z);
      add(facet(new THREE.BoxGeometry(0.22, 0.28, 0.22)), lamp, x, hs(x, z) + 1.5, z);
    }

    // The canoe: a hull drawn to a point at both ends, an outrigger on two booms.
    const canoe = new THREE.BoxGeometry(6.4, 0.62, 0.86, 10, 1, 2), cv = canoe.attributes.position;
    for (let i = 0; i < cv.count; i++) {
      const u = Math.abs(cv.getX(i)) / 3.2, low = cv.getY(i) < 0;
      cv.setZ(i, cv.getZ(i) * Math.sqrt(Math.max(0.004, 1 - u * u)) * (low ? 0.5 : 1));
      cv.setY(i, cv.getY(i) + 0.4 * u ** 3);
    }
    const CNX = 9.5, CNZ = 18.5, cy = hs(CNX, CNZ), turn = 0.6, cd = Math.cos(turn), sd = Math.sin(turn);
    const c = (g: THREE.BufferGeometry, mt: THREE.Material, u: number, y: number, w: number) => add(g, mt, CNX + u * cd + w * sd, cy + y, CNZ - u * sd + w * cd, 0, turn);
    c(facet(canoe), inland.paint, 0, 0.42, 0);
    c(facet(new THREE.BoxGeometry(4.2, 0.05, 0.52)), inland.dark, 0, 0.745, 0);
    for (const u of [-1.2, 0, 1.2]) c(facet(new THREE.BoxGeometry(0.24, 0.07, 0.84)), inland.wood, u, 0.78, 0);
    for (const u of [-1.1, 1.1]) c(facet(new THREE.BoxGeometry(0.09, 0.09, 2.5)), inland.wood, u, 0.84, 1);
    c(facet(new THREE.CylinderGeometry(0.11, 0.11, 3.6, 6).rotateZ(Math.PI / 2)), inland.wood, 0, 0.3, 2.15);
    yield;

    // What grows here goes in as a west half and an east half, so a view to one side skips the other.
    const east: Array<() => void> = [];
    const grow = (x: number, put: () => void) => { if (x < 0) put(); else east.push(put); };
    // Grass along the dune, thin at the foot of it and thick at the top.
    const tuft = facet(tuftGeo());
    for (let i = 0; i < 420; i++) {
      const z = 20 + Math.pow(rnd(), 0.55) * 34, x = (rnd() - 0.5) * 150;
      if ((Math.abs(x - HX) < 4.6 && Math.abs(z - HZ) < 4.4) || Math.hypot(x - CNX, z - CNZ) < 4 || (z < HZ && Math.abs(x + 7.5) < 3.4)) continue;
      const ry = rnd() * 6.28, sc = 0.6 + rnd() * 0.9;
      grow(x, () => add(tuft, inland.grass, x, hs(x, z) - 0.04, z, 0, ry, 0, sc));
    }
    // Scrub at the edge of the trees, thinning up the slopes.
    const lump = facet(new THREE.IcosahedronGeometry(1, 1).scale(1.3, 0.85, 1.1), 0.28);
    for (let i = 0; i < 190; i++) {
      const d = Math.pow(rnd(), 1.7), z = 45 + d * 95, x = (rnd() - 0.5) * (190 + d * 260);
      if (Math.abs(x - HX) < 6 && z < 48) continue;
      const ry = rnd() * 6.28, sc = 1 + rnd() * 1.5 + d * 3.5;
      grow(x, () => add(lump, i % 3 ? inland.bush : inland.bush2, x, (z < TOP ? hs(x, z) : landH(x, z)) + 0.2, z, 0, ry, 0, sc));
    }
    // Palms: two beside the hut, then a grove along the edge of the scrub.
    featherPalm(new THREE.Vector3(-16.2, hs(-16.2, 29), 29), 1.05, 1.8, 2.7, true);
    featherPalm(new THREE.Vector3(-4.2, hs(-4.2, 34.5), 34.5), 1.2, 1.4, 1.1, true);
    featherPalm(new THREE.Vector3(14.5, hs(14.5, 24), 24), 1, 2.4, 2, true);
    for (let i = 0; i < 56; i++) {
      if (i % 6 === 0) yield;
      if (i === 28) {
        yield* flushing(rear);
        for (const put of east) put();
      }
      const x = ((i + rnd()) / 56 - 0.5) * 210, z = 40 + Math.pow(rnd(), 1.3) * 42;
      if (Math.abs(x - HX) < 6 && z < 42) continue;
      featherPalm(new THREE.Vector3(x, z < TOP ? hs(x, z) : landH(x, z), z), 1 + rnd() * 0.5, 0.8 + rnd() * 2.2, rnd() * 6.28);
    }
    yield* flushing(rear);
  }

  let tSun = -99, tGull = -99, tBottle = -99;
  const camY = hs(CX, CZ) + 1.7;

  return {
    scene, cam, fog: [70, 560], fov: [56, 70], limits: { pitch: [-0.4, 0.3], zoom: [0.8, 2.4] },
    standing: true,
    labels: [
      { name: "Sunset", sub: "going down, west", at: (v) => { v.copy(SUN).y += 30; } },
      { name: "Shoreline", sub: "the tide, turning", at: (v) => { v.set(0, 1.2, 0); } },
    ],
    eggs: [
      { id: "beach-sun", r: 46, at: (v) => { v.copy(SUN).y += 6; }, fire: (t) => { tSun = t; } },
      { id: "beach-gull", r: 32, at: (v) => { v.copy(gulls[0].l.position); }, fire: (t) => { tGull = t; } },
      { id: "beach-bottle", r: 30, at: (v) => { bottle.getWorldPosition(v); }, fire: (t) => { tBottle = t; } },
    ],
    update(t) {
      // sun: a tap swells it and floods the sky and the road on the water
      const es = t - tSun;
      sun.scale.setScalar(1 + 0.3 * pulse(es, 1.8));
      flashU.value = 1.2 * pulse(es, 1.8);
      sun.lookAt(cam.position);
      for (const c of clouds) {
        c.g.position.x = c.x + Math.sin(t * 0.004 * c.sp + c.ph) * 40;
        c.g.lookAt(cam.position);
      }

      // bottle: bobs on the swell; tapped, it rides a wave in toward the shore and drifts back out
      const eb = t - tBottle, ride = pulse(eb, 6) ** 0.7;
      const bz = BZ + ride * 3.6, bx = BX + ride * 0.8;
      bottle.position.set(bx, waterY(bx, bz, t) + 0.02, bz);
      bottle.rotation.set(Math.PI / 2 - 0.2 + Math.sin(t * 1.1) * 0.15, 0.8 + Math.sin(t * 0.3) * 0.3 + ride * 2, Math.sin(t * 0.9) * 0.2);

      for (let i = 0; i < NG; i++) {
        const x = gBase[i * 2], z = gBase[i * 2 + 1], on = Math.sin(t * 2.6 + i * 1.73) > 0.45;
        gp[i * 3] = x;
        gp[i * 3 + 1] = on ? swell(x, z, t) + 0.05 : -9;
        gp[i * 3 + 2] = z;
      }
      glintGeo.attributes.position.needsUpdate = true;

      for (const g of gulls) {
        const a = g.ph + t * g.sp;
        g.l.position.set(Math.cos(a) * g.r, g.y + Math.sin(t * 0.5 + g.ph) * 0.8, g.cz + Math.sin(a) * g.r * 0.6);
        g.l.rotation.y = -a + (g.sp > 0 ? 0 : Math.PI);
        g.l.scale.y = Math.sin(t * 5 + g.ph * 3);
      }
      const eg = Math.min(1, (t - tGull) / 1.3);
      gulls[0].l.rotation.z = eg > 0 && eg < 1 ? eg * eg * (3 - 2 * eg) * Math.PI * 2 : 0;

      // standing on the sand, a slow sway; looking out past the surf to the sun
      cam.position.set(CX + Math.sin(t * 0.05) * 0.3 + view.px * 0.6, camY + Math.sin(t * 0.5) * 0.02 - view.py * 0.3, CZ + Math.sin(t * 0.031) * 0.3);
      const va = VIEW_AZ[cam.aspect < 1 ? 1 : 0] + Math.sin(t * 0.04) * 0.01 - view.px * 0.03;
      cam.lookAt(cam.position.x - Math.sin(va) * 200, 2 - view.py * 4, cam.position.z - Math.cos(va) * 200);
      k.look(cam);
      const [lo, hi] = k.reach(cam);
      rear.visible = hi > 1.35;
      water.visible = lo < 1.65; // the whole sea lies ahead of the eye
      sky.position.copy(cam.position);
    },
    readout() {
      const p = cam.position;
      return [
        ["Lat", k.dms(-16.5004 - p.z * 0.00009, "N", "S", 2)],
        ["Lon", k.dms(-151.7415 + p.x * 0.00013, "E", "W", 3)],
        ["Elev", `${p.y.toFixed(1)} m`],
        ["Brg", `${k.pad(Math.round(k.bearing(cam)), 3)}°`],
        ["Grid", k.gridRef(p.x, p.z, 40)],
      ];
    },
  };
}
