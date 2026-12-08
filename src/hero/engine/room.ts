/** Sheet · Room: a lived-in living room with a big window on the back wall. Outside, a day runs in two
 *  minutes: the sun climbs over the skyline, sets in orange, the city windows come on and the moon
 *  crosses a starry sky. The light in the room follows it, and an arc lamp over the couch comes on at
 *  dusk. A big round sectional with a coffee table in the middle takes up the floor, a CRT television
 *  in the corner plays its psychedelic loops, a beige computer sits on the floor with a cushion in
 *  front of it, and a boombox cassette deck stands on a low cabinet by the window. Fourteen cassettes
 *  lie about the room.
 *
 *  Tapes can be picked up. Press one and drag: it lifts, turns to face you and follows the pointer on
 *  a plane through the deck. Let go over the deck's door and it flies in and plays one of the synth
 *  loops in room-audio/. Drag the loaded tape out and let go elsewhere to eject it; a tap on a tape
 *  loads it, a tap on the deck pauses or resumes. The reels turn and the level lights follow the music.
 *
 *  The room has its own material: the PS1 vertex snap and affine textures of the shared one, but with
 *  the lamp, the two screens and the window lit per pixel, so a pool of light can fall on a plain wall.
 *  Eggs: the lamp (it flickers out and back), the console (the television flashes) and the sun or
 *  moon in the window (half a day goes by in a few seconds). */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pulse, type PsxKit, type SceneDef, type V3 } from "./psx";
import { createAudio, TAPE_SOUNDS } from "./room-audio";

/* ---- tapes: the title and label colours come from the synth's own list ---- */
const INFO: Record<string, { title: string; paper: string; ink: string }> = {
  "plaza-after-hours": { title: "Plaza After Hours", paper: "#d9cfe0", ink: "#7c2d63" },
  "ecco-lobby": { title: "Ecco Lobby", paper: "#52cfc0", ink: "#0b080d" },
  "floral-mall-mix": { title: "Floral Mall Mix", paper: "#e8a9c9", ink: "#2b1440" },
  "night-drive-82": { title: "Night Drive 82", paper: "#e2d48c", ink: "#e0243f" },
  "marble-trap": { title: "Marble Trap", paper: "#9a8fa3", ink: "#0b080d" },
  "grey-block": { title: "Grey Block", paper: "#c9c4bd", ink: "#e0243f" },
  "hard-reset-plaza": { title: "Hard Reset Plaza", paper: "#0b080d", ink: "#b4f03c" },
  "slush-fountain": { title: "Slush Fountain", paper: "#bfe3f0", ink: "#3a5a8c" },
  "room-service": { title: "Room Service", paper: "#d6b38a", ink: "#3b2316" },
  "penthouse-1am": { title: "Penthouse 1AM", paper: "#1d1a3a", ink: "#e2a85c" },
  "local-forecast": { title: "Local Forecast", paper: "#4fa3d9", ink: "#f2e34c" },
  "channel-31": { title: "Channel 31", paper: "#c9d3d6", ink: "#3b4a8c" },
  "aero-garden": { title: "Aero Garden", paper: "#e6f6ff", ink: "#2bb3a3" },
  "glass-atrium": { title: "Glass Atrium", paper: "#e6f4f1", ink: "#2f7fd0" },
};
const SHELLS = ["#2b2930", "#3b3741", "#8d9099", "#1d1b20"];

/* ---- room size and the main landmarks ---- */
const HX = 7.2; // half width
const BACK = -5.5; // back wall
const FRONT = 5.5;
const H = 5.8; // ceiling
const CB = 1.3; // cabinet top
const TW = 0.9, TH = 0.58, TD = 0.09; // a cassette
/** Seconds for one whole day outside the window. */
const DAY = 120;
/** Where in the day the scene opens: 0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset. */
const DAY0 = 0.64;

/* ---- the room's material: PS1 snap and affine UVs, per-pixel point lights ---- */
const V = `
uniform vec2 uSnap; uniform vec2 uUv; uniform float uPlanar;
attribute vec3 aCol;
varying vec3 vAff; varying vec3 vWP; varying vec3 vN; varying vec3 vCol;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vWP = wp.xyz; vCol = aCol;
  vec4 mv = viewMatrix * wp;
  vec4 p = projectionMatrix * mv;
  p.xy = floor(p.xy / p.w * uSnap + 0.5) / uSnap * p.w;
  gl_Position = p;
  vec2 q = uv;
  if (uPlanar > 0.0) {
    vec3 a = abs(normal);
    q = (a.y > 0.7 ? position.xz : (a.x > a.z ? position.zy : position.xy)) * uPlanar;
  }
  vAff = vec3(q * uUv * p.w, p.w);
}`;
const F = `
uniform sampler2D uMap; uniform vec3 uTint; uniform vec3 uEmit; uniform float uUnlit; uniform float uGain; uniform float uAlpha; uniform float uCrt;
uniform vec3 uAmb; uniform vec3 uMoonDir; uniform vec3 uMoonCol;
uniform vec3 uL0; uniform vec3 uC0; uniform vec3 uL1; uniform vec3 uC1; uniform vec3 uL2; uniform vec3 uC2; uniform vec3 uR;
varying vec3 vAff; varying vec3 vWP; varying vec3 vN; varying vec3 vCol;
vec3 pt(vec3 P, vec3 N, vec3 L, vec3 C, float r){
  vec3 d = L - P; float dd = dot(d, d); float dist = sqrt(dd);
  float w = clamp(dot(N, d / max(dist, 1e-3)) * 0.75 + 0.25, 0.0, 1.0);
  return C * w / (1.0 + dd / (r * r));
}
void main(){
  vec2 uv = vAff.xy / vAff.z;
  vec3 t = texture2D(uMap, uv).rgb * uTint * vCol;
  vec3 c;
  if (uUnlit > 0.5) {
    c = t * uGain;
    if (uCrt > 0.5) { vec2 q = uv - 0.5; c *= 1.0 - 1.2 * dot(q, q); }
  } else {
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    float low = mix(0.55, 1.0, smoothstep(0.0, 1.5, vWP.y));
    float amb = (0.78 + 0.22 * N.y) * mix(1.0, low, 1.0 - abs(N.y));
    vec3 l = uAmb * amb + uMoonCol * max(dot(N, -uMoonDir), 0.0);
    // The shade throws light down more than sideways.
    vec3 ld = vWP - uL0; float lh = abs(ld.y) / max(length(ld), 1e-3);
    vec3 lamp = pt(vWP, N, uL0, uC0, uR.x) * mix(0.5, 1.0, smoothstep(0.1, 0.75, lh));
    vec3 pl = lamp + pt(vWP, N, uL1, uC1, uR.y) + pt(vWP, N, uL2, uC2, uR.z);
    pl = floor(pl * 16.0 + 0.5) / 16.0;
    c = t * (l + pl) * uGain;
  }
  c += uEmit;
  gl_FragColor = vec4(c, uAlpha);
}`;
/* The view out of the window, worked out per (big, blocky) pixel from the time of day:
   sky colour, stars, drifting clouds, sun, moon and the skyline with its lit windows. */
const F_SKY = `
uniform sampler2D uCity; uniform float uP; uniform float uTime; uniform vec2 uAsp; uniform vec2 uGrid;
varying vec3 vAff; varying vec3 vWP; varying vec3 vN; varying vec3 vCol;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  vec2 cell = floor(vAff.xy / vAff.z * uGrid);
  vec2 uv = (cell + 0.5) / uGrid;
  float A = 6.2831853 * (uP - 0.25);
  float e = sin(A);
  float day = smoothstep(-0.18, 0.28, e);
  float tw = exp(-e * e / 0.035);
  float y = uv.y;
  vec3 nightC = mix(vec3(0.16, 0.17, 0.38), vec3(0.02, 0.03, 0.10), smoothstep(0.15, 1.0, y));
  vec3 dayC = mix(vec3(0.78, 0.90, 0.98), vec3(0.24, 0.54, 0.92), smoothstep(0.1, 1.0, y));
  vec3 duskC = mix(vec3(1.0, 0.56, 0.30), vec3(0.34, 0.20, 0.50), smoothstep(0.1, 0.85, y));
  vec3 c = mix(nightC, dayC, day);
  c = mix(c, duskC, tw * 0.8);
  float s = h21(cell);
  c += vec3(step(0.986, s) * (1.0 - day) * (1.0 - tw * 0.7) * (0.55 + 0.45 * sin(uTime * 3.0 + s * 90.0))) * smoothstep(0.25, 0.4, y);
  vec2 sunP = vec2(0.5 - 0.42 * cos(A), 0.2 + 0.7 * e);
  vec2 moonP = vec2(0.5 + 0.42 * cos(A), 0.2 - 0.7 * e);
  float sd = length((uv - sunP) * uAsp);
  vec3 sunC = mix(vec3(1.0, 0.5, 0.22), vec3(1.0, 0.97, 0.84), smoothstep(0.0, 0.4, e));
  c += sunC * (smoothstep(0.056, 0.046, sd) * 1.2 + 0.3 * exp(-sd * 8.0));
  vec2 dm = (uv - moonP) * uAsp; float md = length(dm);
  float crater = step(0.62, vn(dm * 70.0 + 3.0));
  c = mix(c, mix(vec3(0.97, 0.95, 0.86), vec3(0.78, 0.76, 0.66), crater), smoothstep(0.042, 0.034, md) * (1.0 - day * 0.55));
  c += vec3(0.6, 0.7, 1.0) * 0.16 * exp(-md * 10.0) * (1.0 - day);
  vec2 cp = vec2(uv.x * uAsp.x * 2.6 + uTime * 0.025, uv.y * 5.0);
  float cl = vn(cp) * 0.6 + vn(cp * 2.1 + 7.0) * 0.4;
  cl = smoothstep(0.56, 0.74, cl) * smoothstep(0.32, 0.55, y) * (1.0 - smoothstep(0.86, 1.0, y));
  vec3 cloudC = mix(vec3(0.14, 0.16, 0.28), vec3(1.0), day);
  cloudC = mix(cloudC, vec3(1.0, 0.6, 0.55), tw * 0.7);
  c = mix(c, cloudC, cl * 0.85);
  vec4 city = texture2D(uCity, uv);
  vec3 bld = mix(vec3(0.04, 0.05, 0.12), vec3(0.45, 0.53, 0.64), day);
  bld = mix(bld, vec3(0.24, 0.14, 0.26), tw * 0.6);
  bld *= 0.85 + 0.3 * city.b;
  float on = step(0.3, h21(cell + floor(uTime * 0.15 + s * 4.0))) * smoothstep(0.35, 0.0, day + tw * 0.2);
  c = mix(c, bld + vec3(1.0, 0.8, 0.45) * city.g * on, city.r);
  gl_FragColor = vec4(c, 1.0);
}`;

interface MOpt {
  map: THREE.Texture;
  tint?: string;
  planar?: number;
  unlit?: boolean;
  gain?: number;
  crt?: boolean;
  add?: boolean;
  alpha?: number;
  side?: THREE.Side;
}

type TapeState = "home" | "lift" | "fly" | "loaded";
interface Tape {
  i: number;
  g: THREE.Group;
  label: THREE.ShaderMaterial;
  reels: THREE.Object3D[];
  hp: THREE.Vector3;
  hq: THREE.Quaternion;
  state: TapeState;
  to: "home" | "loaded";
  fp: THREE.Vector3;
  fq: THREE.Quaternion;
  fs: number;
  tp: THREE.Vector3;
  tq: THREE.Quaternion;
  ts: number;
  k: number;
  target: THREE.Vector3;
}
/** A place a tape can be put down on: the height of its top, whether a point lies on it, and the
 *  nearest point on it where a tape fits. */
interface Surface {
  y: number;
  on: (x: number, z: number) => boolean;
  fit: (x: number, z: number) => [number, number];
}

export function buildRoom(kit: PsxKit): SceneDef {
  const { U, rnd, view } = kit;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 80);
  const audio = createAudio();
  const root = new THREE.Group();
  scene.add(root);

  /* ---- textures: small, nearest-filtered, painted here ---- */
  const textures: THREE.Texture[] = [];
  const keep = <X extends THREE.Texture>(t: X) => {
    textures.push(t);
    return t;
  };
  const crisp = (t: THREE.Texture) => {
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return keep(t);
  };
  const paint = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    if (!g) throw new Error("2d canvas unavailable");
    draw(g, w, h);
    return { c, g, tex: crisp(new THREE.CanvasTexture(c)) };
  };
  const pix = (s: number, f: (x: number, y: number) => [number, number, number]) =>
    paint(s, s, (g) => {
      const img = g.createImageData(s, s);
      for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
          const [r, gg, b] = f(x, y), i = (y * s + x) * 4;
          img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
        }
      g.putImageData(img, 0, 0);
    }).tex;

  const tPlain = pix(16, () => { const k = 0.9 + rnd() * 0.12; return [236 * k, 236 * k, 230 * k]; });
  const tPlank = pix(32, (x, y) => {
    const row = y >> 3, base = [0.9, 1.04, 0.95, 1.0][row];
    let k = base * (0.86 + rnd() * 0.2 + 0.07 * Math.sin(x * 0.45 + row * 3));
    if ((y & 7) === 0 || x === (row * 13 + 7) % 32) k *= 0.5;
    return [160 * k, 112 * k, 76 * k];
  });
  const tWall = pix(32, (x) => {
    let k = 0.96 + rnd() * 0.06;
    if (x % 16 < 3) k *= 0.93;
    return [214 * k, 208 * k, 200 * k];
  });
  const tWood = pix(32, (x, y) => {
    const k = 0.84 + 0.14 * Math.sin((y + 3 * Math.sin(x * 0.35)) * 0.9) + (rnd() - 0.5) * 0.1;
    return [186 * k, 132 * k, 88 * k];
  });
  const tFabric = pix(16, (x, y) => { const k = (((x + y) & 1) ? 0.93 : 1) * (0.93 + rnd() * 0.08); return [232 * k, 230 * k, 226 * k]; });
  // A round rug in rings: CircleGeometry maps its disc onto the square, so the rings are centred.
  const tRug = pix(64, (x, y) => {
    const k = 0.92 + rnd() * 0.12;
    const d = Math.hypot(x - 31.5, y - 31.5), a = Math.atan2(y - 31.5, x - 31.5);
    if (d > 30) return [64 * k, 40 * k, 34 * k];
    if (d > 27.5) return [222 * k, 196 * k, 150 * k];
    if (d > 25.5) return [44 * k, 104 * k, 108 * k];
    if (d > 19) return (Math.floor(a * 6 / Math.PI + d * 0.15) & 1) ? [206 * k, 108 * k, 64 * k] : [226 * k, 172 * k, 96 * k];
    if (d > 17) return [44 * k, 104 * k, 108 * k];
    if (d > 7) return (Math.floor(d / 2.5) & 1) ? [234 * k, 214 * k, 176 * k] : [210 * k, 186 * k, 150 * k];
    return [190 * k, 84 * k, 60 * k];
  });
  const tShade = paint(4, 16, (g, w, h) => {
    for (let y = 0; y < h; y++) {
      const k = 1 - Math.abs((y + 0.5) / h * 2 - 1);
      g.fillStyle = `rgb(${Math.round(222 + 33 * k)},${Math.round(150 + 85 * k)},${Math.round(70 + 100 * k)})`;
      g.fillRect(0, y, w, 1);
    }
    g.fillStyle = "rgba(120,60,20,0.25)";
    g.fillRect(0, 0, 1, h);
  }).tex;
  // Skyline for the window: red is a building, green a window that can light up, blue a little shade.
  const SKY_W = 168, SKY_H = 98;
  const tCity = paint(SKY_W, SKY_H, (g, w, h) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    const row = (base: number, lo: number, hi: number, shade: number, lit: boolean) => {
      let x = -((rnd() * 6) | 0);
      while (x < w) {
        const bw = 6 + ((rnd() * 12) | 0), bh = lo + ((rnd() * (hi - lo)) | 0);
        g.fillStyle = `rgb(255,0,${shade})`;
        g.fillRect(x, h - base - bh, bw, bh + base);
        if (rnd() > 0.7) g.fillRect(x + (bw >> 1), h - base - bh - 4, 1, 4);
        if (lit) {
          g.fillStyle = `rgb(255,255,${shade})`;
          for (let wy = h - base - bh + 2; wy < h - 2; wy += 3) for (let wx = x + 1; wx < x + bw - 1; wx += 2) if (rnd() > 0.55) g.fillRect(wx, wy, 1, 1);
        }
        x += bw + ((rnd() * 3) | 0);
      }
    };
    row(0, 10, 24, 0, true);
    row(0, 4, 14, 160, true);
  }).tex;
  const tPoster = paint(32, 44, (g, w) => {
    const gr = g.createLinearGradient(0, 0, 0, 28);
    gr.addColorStop(0, "#2a0a52");
    gr.addColorStop(0.6, "#b0306c");
    gr.addColorStop(1, "#ff8a50");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, 28);
    g.fillStyle = "#ffd95a";
    g.beginPath();
    g.arc(16, 22, 9, Math.PI, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ff8a50";
    for (let y = 18; y < 28; y += 3) g.fillRect(6, y, 20, 1);
    g.fillStyle = "#170a2e";
    g.fillRect(0, 28, w, 16);
    g.strokeStyle = "#ff4fa3";
    g.lineWidth = 1;
    g.fillStyle = "#ff4fa3";
    for (let y = 29; y < 44; y += 3) g.fillRect(0, y, w, 1);
    for (let x = -24; x < 56; x += 8) {
      g.beginPath();
      g.moveTo(16 + x * 0.12, 28);
      g.lineTo(16 + x, 44);
      g.stroke();
    }
    g.fillStyle = "#e8d6ff";
    g.fillRect(6, 37, 20, 2);
    g.fillRect(10, 40, 12, 1);
  }).tex;
  const tArt = paint(32, 24, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#2d8f9c");
    gr.addColorStop(1, "#f2c780");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#274a6e";
    g.beginPath();
    g.moveTo(0, 24); g.lineTo(9, 9); g.lineTo(18, 24);
    g.fill();
    g.fillStyle = "#1b3556";
    g.beginPath();
    g.moveTo(12, 24); g.lineTo(23, 6); g.lineTo(32, 24);
    g.fill();
    g.fillStyle = "#fff1c8";
    g.beginPath();
    g.arc(24, 5, 2.5, 0, Math.PI * 2);
    g.fill();
  }).tex;
  const tGlow = keep(
    (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d")!;
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.35, "rgba(255,255,255,0.45)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      return t;
    })(),
  );
  // The window's six panes as they fall on the floor.
  const tPatch = paint(66, 44, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 66, 44);
    g.fillStyle = "#fff";
    for (const x of [1, 23, 45]) for (const [y, hh] of [[1, 15], [18, 25]]) g.fillRect(x, y, 20, hh);
  }).tex;
  tPatch.wrapS = tPatch.wrapT = THREE.ClampToEdgeWrapping;
  const mon = paint(64, 48, () => {});
  const tv = paint(64, 48, () => {});

  /* ---- lights and materials ---- */
  const LU = {
    uSnap: U.uSnap,
    uAmb: { value: new THREE.Color(0.27, 0.31, 0.47) },
    uMoonDir: { value: new THREE.Vector3(0.15, -0.55, 0.8).normalize() },
    uMoonCol: { value: new THREE.Color(0.12, 0.17, 0.34) },
    uL0: { value: new THREE.Vector3() }, uC0: { value: new THREE.Color(0, 0, 0) },
    uL1: { value: new THREE.Vector3() }, uC1: { value: new THREE.Color(0, 0, 0) },
    uL2: { value: new THREE.Vector3() }, uC2: { value: new THREE.Color(0, 0, 0) },
    uR: { value: new THREE.Vector3(3.6, 1.8, 2.8) },
  };
  const mk = (o: MOpt) =>
    new THREE.ShaderMaterial({
      vertexShader: V,
      fragmentShader: F,
      side: o.side ?? THREE.FrontSide,
      transparent: Boolean(o.add),
      blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: !o.add,
      uniforms: {
        ...LU,
        uMap: { value: o.map },
        uTint: { value: new THREE.Color(o.tint ?? "#ffffff") },
        uEmit: { value: new THREE.Color(0, 0, 0) },
        uUnlit: { value: o.unlit ? 1 : 0 },
        uGain: { value: o.gain ?? 1 },
        uAlpha: { value: o.alpha ?? 1 },
        uCrt: { value: o.crt ? 1 : 0 },
        uPlanar: { value: o.planar ?? 0 },
        uUv: { value: new THREE.Vector2(1, 1) },
      },
    });
  const mFloor = mk({ map: tPlank, tint: "#c0916a", planar: 0.5 });
  const mWall = mk({ map: tWall, tint: "#e6c9a8", planar: 0.3 });
  const mWood = mk({ map: tWood, tint: "#c2915f", planar: 0.6 });
  const mDark = mk({ map: tWood, tint: "#6f4c36", planar: 0.6 });
  const mPlain = mk({ map: tPlain });
  const mFab = mk({ map: tFabric, planar: 1.6 });
  const mCouch = mk({ map: tFabric, planar: 1.6, side: THREE.DoubleSide });
  const mRug = mk({ map: tRug });
  const mPoster = mk({ map: tPoster, gain: 1.35 });
  const mArt = mk({ map: tArt, gain: 1.35 });
  const WW = 7.0, WB = 0.95, WT = 5.0, WH = WT - WB, WY = (WB + WT) / 2, WX = 0;
  const mSky = new THREE.ShaderMaterial({
    vertexShader: V,
    fragmentShader: F_SKY,
    uniforms: {
      uSnap: U.uSnap,
      uUv: { value: new THREE.Vector2(1, 1) },
      uPlanar: { value: 0 },
      uCity: { value: tCity },
      uP: { value: DAY0 },
      uTime: { value: 0 },
      uAsp: { value: new THREE.Vector2(WW / WH, 1) },
      uGrid: { value: new THREE.Vector2(SKY_W, SKY_H) },
    },
  });
  const mDouble = mk({ map: tPlain, side: THREE.DoubleSide });
  const mBulbs = mk({ map: tPlain, unlit: true, gain: 1.2 });
  const mShade = mk({ map: tShade, unlit: true, side: THREE.DoubleSide, tint: "#ffffff", gain: 1.15 });
  const mMon = mk({ map: mon.tex, unlit: true, crt: true, gain: 1.15 });
  const mTv = mk({ map: tv.tex, unlit: true, crt: true, gain: 1.1 });
  const led = (hex: string) => mk({ map: tPlain, unlit: true, tint: hex, gain: 1.3 });
  const mLedG = led("#5dff8a");
  const mLedA = led("#ffb43a");
  const mLedR = led("#ff4a3a");
  const mLedBoom = led("#ff4a3a");
  const mGlass = mk({ map: tPlain, unlit: true, tint: "#9fd7ff", add: true, alpha: 0.07 });
  const glow = (hex: string, alpha: number) => mk({ map: tGlow, unlit: true, tint: hex, add: true, alpha });
  const mHaloLamp = glow("#ff9a48", 0.34);
  const mPoolLamp = glow("#ffa957", 0.4);
  const mHaloSky = glow("#9db6ff", 0.3);
  const mHaloMon = glow("#7dffb0", 0.05);
  const mHaloTv = glow("#8fb0ff", 0.14);
  const mPatch = mk({ map: tPatch, unlit: true, tint: "#6f8fd8", add: true, alpha: 0.2 });

  /* ---- geometry helpers ---- */
  const col = new THREE.Color();
  const prep = (geo: THREE.BufferGeometry, color = "#ffffff", flat = false) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (flat) g.computeVertexNormals();
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    col.set(color);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute("aCol", new THREE.BufferAttribute(a, 3));
    return g;
  };
  /** Builders that place static parts with one batcher: in the room, or in a turned group. */
  const tools = (bat: ReturnType<PsxKit["batcher"]>) => ({
    bat,
    /** A box sitting on `y` (its base), centred on x and z. */
    bx: (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, c = "#ffffff", ry = 0, rx = 0, rz = 0) =>
      bat.add(prep(new THREE.BoxGeometry(w, h, d), c), m, x, y + h / 2, z, rx, ry, rz),
    /** A cylinder, axis up, base on `y`. `axisZ` turns it to point at the viewer, centred on `y`. */
    cy: (m: THREE.Material, x: number, y: number, z: number, rt: number, rb: number, h: number, seg: number, c = "#ffffff", axisZ = false) => {
      const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
      if (axisZ) geo.rotateX(Math.PI / 2);
      bat.add(prep(geo, c), m, x, axisZ ? y : y + h / 2, z);
    },
    lathe: (m: THREE.Material, x: number, y: number, z: number, pts: [number, number][], seg: number, c = "#ffffff", p0 = 0, pl = Math.PI * 2) =>
      bat.add(prep(new THREE.LatheGeometry(pts.map(([r, yy]) => new THREE.Vector2(r, yy)), seg, p0, pl), c), m, x, y, z),
    plane: (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, rx = 0, ry = 0, sx = 1, sy = 1, c = "#ffffff") =>
      bat.add(prep(new THREE.PlaneGeometry(w, h, sx, sy), c), m, x, y, z, rx, ry, 0),
  });
  const R = tools(kit.batcher());
  const { bx, cy, lathe, plane } = R;
  const dyn = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0, c = "#ffffff") => {
    const m = new THREE.Mesh(prep(geo, c), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  /** A group stood on the floor at (x, z), its front (+z) turned by `yaw`. */
  const turned = (x: number, z: number, yaw: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    root.add(g);
    g.updateMatrixWorld(true);
    return g;
  };
  const flushInto = (t: ReturnType<typeof tools>, g: THREE.Object3D) => t.bat.flush(g).forEach((m) => { m.frustumCulled = false; });

  /* ---- shell: floor, walls with the window opening, ceiling, skirting ---- */
  plane(mFloor, 0, 0, 0, HX * 2, FRONT - BACK, -Math.PI / 2, 0, 14, 11);
  // back wall in four pieces around the window
  const sideW = HX - WW / 2;
  plane(mWall, -HX + sideW / 2, H / 2, BACK, sideW, H, 0, 0, 4, 5);
  plane(mWall, HX - sideW / 2, H / 2, BACK, sideW, H, 0, 0, 4, 5);
  plane(mWall, WX, WB / 2, BACK, WW, WB, 0, 0, 4, 1);
  plane(mWall, WX, (WT + H) / 2, BACK, WW, H - WT, 0, 0, 4, 1);
  plane(mWall, -HX, H / 2, 0, FRONT - BACK, H, 0, Math.PI / 2, 10, 5);
  plane(mWall, HX, H / 2, 0, FRONT - BACK, H, 0, -Math.PI / 2, 10, 5);
  plane(mWall, 0, H / 2, FRONT, HX * 2, H, 0, Math.PI, 12, 5);
  plane(mPlain, 0, H, 0, HX * 2, FRONT - BACK, Math.PI / 2, 0, 1, 1, "#6a6078");
  bx(mDark, -HX + sideW / 2, 0, BACK + 0.05, sideW, 0.34, 0.1);
  bx(mDark, HX - sideW / 2, 0, BACK + 0.05, sideW, 0.34, 0.1);
  bx(mDark, -HX + 0.05, 0, 0, 0.1, 0.34, FRONT - BACK);
  bx(mDark, HX - 0.05, 0, 0, 0.1, 0.34, FRONT - BACK);
  bx(mDark, 0, H - 0.18, BACK + 0.04, HX * 2, 0.18, 0.08, "#8c8296");

  /* ---- the big window: sky, frame, mullions, a deep sill, sheer curtains ---- */
  plane(mSky, WX, WY, BACK - 0.02, WW, WH);
  const frameC = "#ece2d0";
  bx(mWood, WX, WT, BACK + 0.06, WW + 0.32, 0.16, 0.16, frameC);
  bx(mWood, WX - WW / 2 - 0.08, WB, BACK + 0.06, 0.16, WH, 0.16, frameC);
  bx(mWood, WX + WW / 2 + 0.08, WB, BACK + 0.06, 0.16, WH, 0.16, frameC);
  for (const s of [-1, 1]) bx(mWood, WX + (s * WW) / 6, WB, BACK + 0.05, 0.09, WH, 0.12, frameC);
  const WM = WB + WH * 0.62;
  bx(mWood, WX, WM - 0.045, BACK + 0.05, WW, 0.09, 0.12, frameC);
  const SILL = WB;
  bx(mWood, WX, SILL - 0.12, BACK + 0.2, WW + 0.6, 0.12, 0.42, frameC);
  bx(mPlain, WX, 5.38, BACK + 0.26, WW + 1.4, 0.05, 0.05, "#b9a46a");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      bx(mFab, WX + s * (WW / 2 - 0.05 - i * 0.2), 0.05, BACK + 0.48 + (i % 2) * 0.05, 0.22, 5.3, 0.08, ["#efe6d2", "#e4d9c2", "#f4ecdc"][i]);
  }
  // potted succulents on the sill
  for (const [x, c] of [[-1.9, "#c0623f"], [-1.55, "#e8dcc4"], [2.9, "#3d6a8a"]] as [number, string][]) {
    lathe(mPlain, x, SILL, BACK + 0.22, [[0, 0], [0.1, 0], [0.13, 0.2], [0, 0.2]], 8, c);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3;
      bx(mPlain, x + Math.cos(a) * 0.05, SILL + 0.18, BACK + 0.22 + Math.sin(a) * 0.05, 0.06, 0.14, 0.06, ["#5aa060", "#7ab868", "#3f8f4f"][i % 3], a, 0.3 * Math.sin(a), 0.3 * Math.cos(a));
    }
  }

  /* ---- the round sectional, its rug and the coffee table ---- */
  const CCX = 0.2, CCZ = -0.95, RI = 1.45, RO = 2.75, SEAT = 0.72;
  const TVP = { x: -5.25, z: -3.95 };
  const PH_TV = Math.atan2(TVP.x - CCX, TVP.z - CCZ); // the couch opens toward the television
  const OPEN = 1.75;
  const A0 = PH_TV + OPEN / 2, AL = Math.PI * 2 - OPEN;
  const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const inOpening = (x: number, z: number) => Math.abs(wrapA(Math.atan2(x - CCX, z - CCZ) - PH_TV)) < OPEN / 2;
  R.bat.add(prep(new THREE.CircleGeometry(3.5, 32).rotateX(-Math.PI / 2)), mRug, CCX, 0.025, CCZ);
  const COUCH = "#b8643a", CUSH = "#cf7c48", PIPE = "#8f4a2a";
  lathe(mDark, CCX, 0, CCZ, [[RI + 0.12, 0], [RI + 0.12, 0.14], [RO - 0.12, 0.14], [RO - 0.12, 0]], 40, "#4a3326", A0, AL);
  lathe(mCouch, CCX, 0, CCZ, [[RI, 0.14], [RI, 0.48], [RO - 0.42, 0.48], [RO - 0.42, 1.42], [RO - 0.32, 1.56], [RO - 0.1, 1.56], [RO, 1.44], [RO, 0.14], [RI, 0.14]], 40, COUCH, A0, AL);
  const NC = 7, gap = 0.03;
  for (let i = 0; i < NC; i++) {
    const p0 = A0 + (AL * i) / NC + gap / 2, pl = AL / NC - gap;
    lathe(mCouch, CCX, 0, CCZ, [[RI - 0.03, 0.46], [RI - 0.03, 0.64], [RI + 0.04, SEAT], [RO - 0.46, SEAT], [RO - 0.44, 0.48]], 6, CUSH, p0, pl);
    lathe(mCouch, CCX, 0, CCZ, [[RO - 0.44, SEAT], [RO - 0.72, 0.8], [RO - 0.7, 1.3], [RO - 0.6, 1.42], [RO - 0.42, 1.42]], 6, CUSH, p0, pl);
    // piping along the front edge of each seat
    lathe(mCouch, CCX, 0, CCZ, [[RI - 0.035, 0.62], [RI - 0.035, 0.66]], 6, PIPE, p0, pl);
  }
  const RM = (RI + RO) / 2;
  for (const [ph, sgn] of [[A0, 1], [A0 + AL, -1]] as [number, number][]) {
    const pa = ph + (sgn * 0.15) / RM;
    bx(mCouch, CCX + Math.sin(pa) * (RM - 0.2), 0.14, CCZ + Math.cos(pa) * (RM - 0.2), RO - RI - 0.4, 0.82, 0.3, COUCH, pa - Math.PI / 2);
    const pb = ph + (sgn * 0.15) / (RO - 0.2);
    bx(mCouch, CCX + Math.sin(pb) * (RO - 0.21), 0.14, CCZ + Math.cos(pb) * (RO - 0.21), 0.42, 1.42, 0.3, COUCH, pb - Math.PI / 2);
  }
  // pillows leaning on the back, and a throw over it
  const pillow = (ph: number, c: string, w = 0.55) =>
    bx(mFab, CCX + Math.sin(ph) * (RO - 0.84), SEAT, CCZ + Math.cos(ph) * (RO - 0.84), w, 0.5, 0.16, c, ph);
  pillow(A0 + 0.35, "#2f7f7a");
  pillow(A0 + 0.75, "#e9dcc0", 0.45);
  pillow(A0 + AL * 0.47, "#d9a63a");
  pillow(A0 + AL * 0.53, "#2f7f7a", 0.45);
  pillow(A0 + AL - 0.45, "#e9dcc0");
  pillow(A0 + AL - 0.85, "#7a3f6a", 0.42);
  lathe(mCouch, CCX, 0, CCZ, [[RO - 0.46, 1.3], [RO - 0.34, 1.6], [RO - 0.08, 1.6], [RO + 0.03, 1.44], [RO + 0.03, 0.62]], 5, "#3b5f8f", A0 + AL * 0.66, 0.5);
  lathe(mCouch, CCX, 0, CCZ, [[RO + 0.035, 0.64], [RO + 0.035, 0.72]], 5, "#e9dcc0", A0 + AL * 0.66, 0.5);
  // coffee table
  const CT = 0.55;
  cy(mWood, CCX, CT - 0.08, CCZ, 0.95, 0.95, 0.08, 18, "#d2a373");
  cy(mDark, CCX, 0.06, CCZ, 0.28, 0.36, CT - 0.14, 10);
  cy(mDark, CCX, 0.025, CCZ, 0.55, 0.6, 0.06, 12);
  cy(mPlain, CCX + 0.42, CT, CCZ + 0.38, 0.13, 0.12, 0.24, 10, "#e8e2d4");
  cy(mPlain, CCX + 0.42, CT + 0.23, CCZ + 0.38, 0.11, 0.11, 0.012, 10, "#3a2316");
  lathe(mPlain, CCX - 0.38, CT, CCZ + 0.25, [[0, 0], [0.12, 0], [0.24, 0.12], [0.25, 0.14], [0, 0.04]], 10, "#2f7f7a");
  for (const [dx, dz, c] of [[-0.42, 0.22, "#e0a03a"], [-0.32, 0.3, "#d8484a"], [-0.36, 0.18, "#e0a03a"]] as [number, number, string][]) cy(mPlain, CCX + dx, CT + 0.07, CCZ + dz, 0.07, 0.07, 0.11, 6, c);
  bx(mPlain, CCX - 0.15, CT, CCZ - 0.5, 0.55, 0.025, 0.7, "#e8dcc4", 0.4);
  bx(mPlain, CCX - 0.12, CT + 0.025, CCZ - 0.48, 0.55, 0.025, 0.7, "#4fa3d9", 0.15);

  /* ---- arc floor lamp over the couch ---- */
  const LB = new THREE.Vector3(3.3, 0.12, -3.85);
  const LH = new THREE.Vector3(CCX + 0.25, 3.25, CCZ - 0.1);
  cy(mPlain, LB.x, 0, LB.z, 0.36, 0.4, 0.12, 12, "#e8e2d4");
  const arc = new THREE.QuadraticBezierCurve3(LB, new THREE.Vector3(2.5, 5.7, -2.9), LH);
  R.bat.add(prep(new THREE.TubeGeometry(arc, 24, 0.045, 5)), mPlain, 0, 0, 0);
  cy(mPlain, LH.x, LH.y - 0.25, LH.z, 0.03, 0.03, 0.27, 5, "#cfaa52");
  const LAMP_Y = LH.y - 0.62;
  const lampShade = dyn(new THREE.LatheGeometry([[0.62, 0], [0.55, 0.16], [0.36, 0.34], [0.1, 0.4], [0, 0.4]].map(([r, y]) => new THREE.Vector2(r, y)), 14), mShade, root, LH.x, LAMP_Y, LH.z);
  LU.uL0.value.set(LH.x, LAMP_Y - 0.05, LH.z);

  /* ---- cabinet with the deck, wall shelf above it ---- */
  const CBX = 5.5;
  bx(mWood, CBX, CB - 0.1, -4.78, 3.1, 0.1, 1.5);
  bx(mWood, CBX, 0.14, -4.8, 3.0, CB - 0.24, 1.4);
  bx(mDark, CBX, 0, -4.8, 2.9, 0.14, 1.3);
  for (const x of [CBX - 0.75, CBX + 0.75]) {
    bx(mWood, x, 0.28, -4.08, 1.38, 0.8, 0.05, "#d2a373");
    bx(mPlain, x + (x < CBX ? 0.5 : -0.5), 0.6, -4.03, 0.07, 0.22, 0.05, "#c8a24a");
  }
  const SA = 3.95, SAT = SA + 0.12, SX = 5.55;
  bx(mDark, SX, SA, -5.1, 3.0, 0.12, 0.8);
  bx(mDark, SX - 1.2, SA - 0.3, -5.38, 0.08, 0.3, 0.12);
  bx(mDark, SX + 1.2, SA - 0.3, -5.38, 0.08, 0.3, 0.12);
  const bookCols = ["#a8352f", "#2e5f8f", "#d4a63a", "#3e7a4b", "#6a3f8f", "#d8d0bd", "#c9602e", "#2a2f44", "#8f3a5a", "#4a8f8a"];
  let bxp = SX - 1.35;
  for (let i = 0; i < 9; i++) {
    const w = 0.12 + rnd() * 0.09, h = 0.55 + rnd() * 0.4, c = bookCols[(i * 3 + 1) % bookCols.length];
    bx(mPlain, bxp + w / 2, SAT, -5.08, w, h, 0.5, c);
    bx(mPlain, bxp + w / 2, SAT + h * 0.55, -4.82, w * 0.98, 0.05, 0.01, "#e8dfbf");
    bxp += w + 0.01;
  }
  bx(mPlain, bxp + 0.28, SAT + 0.02, -5.08, 0.12, 0.8, 0.5, "#c9602e", 0, 0, -0.3);
  lathe(mPlain, SX + 0.95, SAT, -5.1, [[0, 0], [0.2, 0], [0.27, 0.05], [0.3, 0.3], [0.33, 0.34], [0.33, 0.4], [0.22, 0.4], [0, 0.38]], 10, "#c0623f");
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.2, tilt = 0.25 + (i % 3) * 0.18;
    bx(mPlain, SX + 0.95 + Math.cos(a) * 0.13, SAT + 0.35, -5.1 + Math.sin(a) * 0.13, 0.08, 0.7, 0.08, ["#3f8f4f", "#2f7a45", "#58a95b"][i % 3], 0, Math.sin(a) * tilt, -Math.cos(a) * tilt);
  }

  /* ---- big floor plant by the window ---- */
  const PX = -4.25, PZ = -4.85;
  lathe(mPlain, PX, 0, PZ, [[0, 0], [0.32, 0], [0.42, 0.7], [0.45, 0.74], [0, 0.72]], 10, "#e8dcc4");
  cy(mDark, PX, 0.7, PZ, 0.05, 0.06, 1.0, 5);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, hgt = 1.1 + (i % 5) * 0.32, reach = 0.35 + (i % 3) * 0.18;
    const geo = new THREE.SphereGeometry(0.3, 5, 3).scale(1.3, 0.25, 0.7);
    R.bat.add(prep(geo, ["#3f8f4f", "#2f7a45", "#58a95b", "#4a9a55"][i % 4], true), mPlain, PX + Math.cos(a) * reach, hgt, PZ + Math.sin(a) * reach * 0.8, 0, -a, 0.35);
  }

  /* ---- walls: posters, art, the door, fairy lights ---- */
  plane(mPoster, -5.45, 4.35, BACK + 0.02, 1.1, 1.5, 0, 0);
  for (const [x, y, w, h] of [[-5.45, 5.12, 1.22, 0.08], [-5.45, 3.58, 1.22, 0.08], [-6.04, 4.35, 0.08, 1.5], [-4.86, 4.35, 0.08, 1.5]]) bx(mDark, x, y - h / 2, BACK + 0.04, w, h, 0.06);
  plane(mArt, HX - 0.02, 3.4, -1.0, 1.5, 1.12, 0, -Math.PI / 2);
  bx(mDark, HX - 0.04, 3.4 + 0.56, -1.0, 0.06, 0.08, 1.62);
  bx(mDark, HX - 0.04, 3.4 - 0.64, -1.0, 0.06, 0.08, 1.62);
  bx(mDark, HX - 0.04, 3.4 - 0.6, -1.78, 0.06, 1.2, 0.08);
  bx(mDark, HX - 0.04, 3.4 - 0.6, -0.22, 0.06, 1.2, 0.08);
  bx(mWood, -HX + 0.05, 0, 1.6, 0.1, 4.2, 2.0, "#8a6a4e");
  cy(mPlain, -HX + 0.14, 2.0, 0.95, 0.07, 0.07, 0.07, 8, "#c8a24a");
  plane(mPoster, -HX + 0.02, 3.4, -1.6, 1.0, 1.36, 0, Math.PI / 2);
  const lightCols = ["#ffd27a", "#ff9ac8", "#ffd27a", "#9fe6ff"];
  {
    const n = 34, x0 = -6.9, x1 = 6.9;
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = x0 + (x1 - x0) * u;
      R.bat.add(prep(new THREE.BoxGeometry(0.1, 0.1, 0.1), lightCols[i % 4]), mBulbs, x, 5.62 - Math.abs(Math.sin(u * Math.PI * 3)) * 0.22, BACK + 0.14);
    }
  }

  /* ---- boombox on the cabinet ---- */
  const deck = new THREE.Group();
  deck.position.set(CBX, CB + 0.65, -4.85);
  root.add(deck);
  const dbat = kit.batcher();
  const dbx = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, c: string, rz = 0) =>
    dbat.add(prep(new THREE.BoxGeometry(w, h, d), c), m, x, y, z, 0, 0, rz);
  const dcy = (m: THREE.Material, x: number, y: number, z: number, r: number, h: number, seg: number, c: string) =>
    dbat.add(prep(new THREE.CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2), c), m, x, y, z);
  dbx(mPlain, 0, 0, 0, 2.6, 1.3, 0.9, "#a3a9b1");
  dbx(mPlain, -0.8, 0.75, 0, 0.1, 0.2, 0.12, "#2a2c31");
  dbx(mPlain, 0.8, 0.75, 0, 0.1, 0.2, 0.12, "#2a2c31");
  dbx(mPlain, 0, 0.9, 0, 1.7, 0.1, 0.12, "#2a2c31");
  for (const sx of [-1, 1]) {
    dbx(mPlain, sx * 0.925, 0, 0.48, 0.77, 1.18, 0.06, "#17191d");
    dcy(mPlain, sx * 0.925, -0.12, 0.52, 0.32, 0.03, 14, "#a9adb3");
    dcy(mPlain, sx * 0.925, 0.43, 0.51, 0.13, 0.03, 10, "#a9adb3");
    dcy(mPlain, sx * 0.925, 0.43, 0.525, 0.09, 0.03, 10, "#0e0f12");
  }
  // centre column: panel around the cassette well
  dbx(mPlain, 0, 0.47, 0.475, 1.1, 0.36, 0.05, "#2b2e34");
  dbx(mPlain, 0, -0.52, 0.475, 1.1, 0.26, 0.05, "#2b2e34");
  dbx(mPlain, -0.54, -0.05, 0.475, 0.06, 0.68, 0.05, "#2b2e34");
  dbx(mPlain, 0.54, -0.05, 0.475, 0.06, 0.68, 0.05, "#2b2e34");
  dbx(mPlain, 0, -0.05, 0.4, 1.02, 0.7, 0.04, "#08090b");
  dbx(mPlain, 0, 0.3, 0.5, 1.04, 0.03, 0.02, "#a9adb3");
  dbx(mPlain, 0, -0.4, 0.5, 1.04, 0.03, 0.02, "#a9adb3");
  dbx(mPlain, 0, 0.47, 0.502, 0.96, 0.2, 0.01, "#07120b");
  dbx(mPlain, 0.98, 0.65, -0.3, 0.04, 1.0, 0.04, "#b9bcc2", 0.55);
  dbat.flush(deck);
  const meters: THREE.Mesh[] = [];
  const meterMats: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    const m = led("#1d2a1f");
    meterMats.push(m);
    meters.push(dyn(new THREE.BoxGeometry(0.095, 0.1, 0.01), m, deck, -0.42 + i * 0.12, 0.47, 0.51));
  }
  dyn(new THREE.BoxGeometry(0.07, 0.07, 0.01), mLedBoom, deck, -0.45, -0.52 + 0.17, 0.505);
  const keyDefs: [number, string][] = [[-0.4, "#7a2a2a"], [-0.2, "#9a9da3"], [0, "#c3c6cb"], [0.2, "#9a9da3"], [0.4, "#9a9da3"]];
  const keys = keyDefs.map(([x, c]) => {
    const k = dyn(new THREE.BoxGeometry(0.15, 0.12, 0.07), mPlain, deck, x, -0.55, 0.52, c);
    k.userData.rest = k.position.z;
    return k;
  });
  const cones = [-1, 1].map((sx) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.925, -0.12, 0.52);
    deck.add(g);
    dyn(new THREE.CylinderGeometry(0.27, 0.1, 0.1, 12, 1, true).rotateX(Math.PI / 2), mDouble, g, 0, 0, 0.0, "#34373e");
    dyn(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 8).rotateX(Math.PI / 2), mPlain, g, 0, 0, 0.02, "#555a63");
    return g;
  });
  const glass = dyn(new THREE.PlaneGeometry(1.02, 0.7), mGlass, deck, 0, -0.05, 0.512);
  glass.renderOrder = 3;
  deck.updateMatrixWorld(true);
  const wellW = deck.localToWorld(new THREE.Vector3(0, -0.05, 0.455));

  /* ---- television on a low stand in the corner, turned to the couch; console on the floor ---- */
  const tvG = turned(TVP.x, TVP.z, Math.atan2(CCX - TVP.x, CCZ - TVP.z));
  const TVt = tools(kit.batcher());
  {
    const { bx: b, cy: c } = TVt;
    const ST = 0.72, CH = "#34363b";
    b(mWood, 0, ST - 0.1, 0, 2.7, 0.1, 1.1);
    b(mWood, -1.29, 0.1, 0, 0.12, ST - 0.2, 1.1);
    b(mWood, 1.29, 0.1, 0, 0.12, ST - 0.2, 1.1);
    b(mWood, 0, 0.1, 0, 2.6, 0.06, 1.1);
    b(mDark, 0, 0.1, -0.52, 2.6, ST - 0.2, 0.05);
    for (const x of [-1.15, 1.15]) for (const z of [-0.45, 0.45]) b(mDark, x, 0, z, 0.08, 0.1, 0.08);
    // a few game boxes and a VCR on the shelf
    b(mPlain, 0.55, 0.16, 0.05, 1.0, 0.16, 0.7, "#2b2d31");
    b(mLedA, 0.3, 0.22, 0.401, 0.16, 0.05, 0.01);
    for (let i = 0; i < 5; i++) b(mPlain, -1.0 + i * 0.1, 0.16, 0.0, 0.08, 0.38, 0.55, ["#d8484a", "#2e5f8f", "#e0c84a", "#3e7a4b", "#e8e2d4"][i]);
    // the set itself, front face at z 0.25
    const X0 = 0.15;
    b(mPlain, X0, ST + 1.55, 0, 2.2, 0.25, 0.5, CH);
    b(mPlain, X0, ST, 0, 2.2, 0.25, 0.5, CH);
    b(mPlain, X0 - 1.04, ST + 0.25, 0, 0.12, 1.3, 0.5, CH);
    b(mPlain, X0 + 0.84, ST + 0.25, 0, 0.53, 1.3, 0.5, "#3b3d43");
    b(mPlain, X0 - 0.2, ST + 0.25, -0.12, 1.55, 1.3, 0.1, "#08090a");
    b(mPlain, X0, ST + 0.15, -0.45, 1.9, 1.5, 0.4, CH);
    b(mPlain, X0, ST + 0.4, -0.78, 1.3, 1.0, 0.25, "#2b2d31");
    c(mPlain, X0 + 0.85, ST + 1.35, 0.26, 0.09, 0.09, 0.05, 10, "#8f9299", true);
    c(mPlain, X0 + 0.85, ST + 1.0, 0.26, 0.09, 0.09, 0.05, 10, "#8f9299", true);
    for (let i = 0; i < 6; i++) b(mPlain, X0 + 0.85, ST + 0.28 + i * 0.09, 0.255, 0.34, 0.03, 0.01, "#15161a");
    b(mLedR, X0 + 0.65, ST + 0.06, 0.255, 0.05, 0.05, 0.01);
    c(mPlain, X0 - 0.05, ST + 1.8, -0.4, 0.2, 0.22, 0.1, 10, "#2b2d31");
    for (const s of [-1, 1]) {
      const geo = new THREE.CylinderGeometry(0.022, 0.022, 0.95, 5).translate(0, 0.475, 0);
      TVt.bat.add(prep(geo, "#c3c6cb"), mPlain, X0 - 0.05 + s * 0.05, ST + 1.88, -0.4, 0, 0, -s * 0.65);
    }
  }
  const TV_ST = 0.72;
  const tvScreen = dyn(new THREE.PlaneGeometry(1.55, 1.3), mTv, tvG, 0.15 - 0.2, TV_ST + 0.9, -0.07);
  // console and controller on the floor in front of the stand
  const CNL = new THREE.Vector3(-0.3, 0, 1.15);
  {
    const { bx: b, cy: c } = TVt;
    const x = CNL.x, z = CNL.z;
    b(mPlain, x, 0, z, 0.9, 0.17, 0.75, "#454952");
    b(mPlain, x, 0.17, z, 0.84, 0.03, 0.69, "#646a76");
    c(mPlain, x, 0.2, z - 0.03, 0.22, 0.22, 0.02, 12, "#2b2e35");
    c(mPlain, x, 0.22, z - 0.03, 0.05, 0.05, 0.02, 8, "#9a9ea8");
    for (let i = 0; i < 3; i++) b(mPlain, x + 0.3, 0.2, z - 0.25 + i * 0.07, 0.2, 0.004, 0.03, "#15161a");
    for (const dx of [-0.3, -0.16]) b(mPlain, x + dx, 0.05, z + 0.375, 0.1, 0.08, 0.02, "#0c0d10");
    b(mPlain, x + 0.16, 0.1, z + 0.375, 0.09, 0.05, 0.03, "#aab0bc");
    b(mPlain, x + 0.29, 0.1, z + 0.375, 0.09, 0.05, 0.03, "#aab0bc");
    const CTX = 0.55, CTZ = 1.95;
    b(mPlain, CTX, 0.03, CTZ, 0.4, 0.08, 0.26, "#b4b7bd");
    for (const s of [-1, 1]) b(mPlain, CTX + s * 0.24, 0.03, CTZ + 0.02, 0.17, 0.08, 0.32, "#b4b7bd", s * 0.2);
    b(mPlain, CTX - 0.24, 0.11, CTZ, 0.12, 0.02, 0.035, "#33353b");
    b(mPlain, CTX - 0.24, 0.11, CTZ, 0.035, 0.02, 0.12, "#33353b");
    [["#d8484a", 0.0, -0.055], ["#4a8fd8", -0.055, 0.0], ["#e0c84a", 0.0, 0.055], ["#5ac06a", 0.055, 0.0]].forEach(([cc, dx, dz]) =>
      b(mPlain, CTX + 0.25 + (dx as number), 0.11, CTZ + (dz as number), 0.05, 0.02, 0.05, cc as string));
    const cable: [number, number][] = [[CTX, CTZ - 0.13], [CTX - 0.05, CTZ - 0.4], [x + 0.1, z + 0.75], [x - 0.23, z + 0.4]];
    for (let i = 0; i < cable.length - 1; i++) {
      const [ax, az] = cable[i], [cx2, cz] = cable[i + 1];
      b(mPlain, (ax + cx2) / 2, 0.03, (az + cz) / 2, Math.hypot(cx2 - ax, cz - az) + 0.03, 0.03, 0.03, "#1c1c22", -Math.atan2(cz - az, cx2 - ax));
    }
  }
  flushInto(TVt, tvG);
  const ledConsole = dyn(new THREE.BoxGeometry(0.06, 0.05, 0.01), mLedA, tvG, CNL.x - 0.04, 0.1, CNL.z + 0.385);
  const tvLight = tvG.localToWorld(new THREE.Vector3(0, TV_ST + 0.9, 0.7));
  const consoleW = tvG.localToWorld(CNL.clone().setY(0.25));
  LU.uL2.value.copy(tvLight);

  /* ---- the computer, on the floor: case flat, monitor on top, keyboard and a cushion in front ---- */
  const pcG = turned(4.35, -1.45, -0.45);
  const PC = tools(kit.batcher());
  const BEIGE = "#d8caa6", BEIGE2 = "#b8aa88";
  const MY = 0.45, MH = 1.25, MZ = 0.5;
  {
    const { bx: b, cy: c } = PC;
    b(mPlain, 0, 0, 0, 2.0, 0.42, 1.5, BEIGE);
    b(mPlain, 0, 0.42, 0, 2.0, 0.03, 1.5, BEIGE2);
    b(mPlain, -0.45, 0.2, 0.75, 0.68, 0.12, 0.02, "#a79e8a");
    b(mPlain, -0.45, 0.23, 0.76, 0.5, 0.045, 0.02, "#15130f");
    b(mPlain, 0.25, 0.2, 0.75, 0.82, 0.14, 0.02, BEIGE2);
    b(mPlain, 0.25, 0.26, 0.76, 0.62, 0.03, 0.02, "#2a2722");
    for (let i = 0; i < 6; i++) b(mPlain, 0.58 + i * 0.07, 0.06, 0.755, 0.03, 0.12, 0.01, "#8c8370");
    c(mPlain, 0.8, 0.07, 0.75, 0.055, 0.055, 0.03, 10, "#e8dfc6", true);
    // monitor: stand, tube, bezel, screen recess
    c(mPlain, 0, MY, 0.05, 0.5, 0.55, 0.06, 12, BEIGE2);
    b(mPlain, 0, MY + 0.06, -0.13, 1.3, 1.0, 0.4, BEIGE);
    b(mPlain, 0, MY + 0.2, -0.5, 0.9, 0.7, 0.35, BEIGE2);
    b(mPlain, 0, MY + MH - 0.13, MZ - 0.25, 1.75, 0.13, 0.5, BEIGE);
    b(mPlain, 0, MY + 0.06, MZ - 0.25, 1.75, 0.22, 0.5, BEIGE);
    b(mPlain, -0.775, MY + 0.28, MZ - 0.25, 0.2, MH - 0.41, 0.5, BEIGE);
    b(mPlain, 0.775, MY + 0.28, MZ - 0.25, 0.2, MH - 0.41, 0.5, BEIGE);
    b(mPlain, 0, MY + 0.28, MZ - 0.42, 1.35, MH - 0.41, 0.1, "#0b0d0c");
    b(mPlain, 0, MY + MH - 0.15, MZ - 0.04, 1.4, 0.03, 0.08, "#8f8670");
    b(mPlain, 0, MY + 0.26, MZ - 0.04, 1.4, 0.03, 0.08, "#8f8670");
    b(mPlain, -0.69, MY + 0.28, MZ - 0.04, 0.03, MH - 0.41, 0.08, "#8f8670");
    b(mPlain, 0.69, MY + 0.28, MZ - 0.04, 0.03, MH - 0.41, 0.08, "#8f8670");
    b(mPlain, 0.35, MY + 0.07, MZ + 0.005, 0.22, 0.07, 0.03, "#9d937c");
    c(mPlain, 0.1, MY + 0.1, MZ + 0.01, 0.035, 0.035, 0.03, 8, "#8f8670", true);
    c(mPlain, -0.05, MY + 0.1, MZ + 0.01, 0.035, 0.035, 0.03, 8, "#8f8670", true);
    b(mPlain, -0.65, MY + MH - 0.35, MZ, 0.2, 0.2, 0.01, "#f2e34c", 0, 0, 0.12);
    // keyboard on the floor
    const KX = 0.1, KZ = 1.55;
    b(mPlain, KX, 0.03, KZ, 1.7, 0.06, 0.56, BEIGE, 0.06);
    const rows: [number, number][] = [[14, 0.0], [14, 0.0], [13, 0.055], [12, 0.11]];
    rows.forEach(([n, off], r) => {
      for (let k = 0; k < n; k++) {
        const wide = (r === 1 && k === 13) || (r === 2 && k === 0) || (r === 3 && (k === 0 || k === 11));
        const lx = -0.78 + off + k * 0.113 + (wide ? 0.03 : 0), lz = -0.19 + r * 0.105;
        b(mPlain, KX + lx * Math.cos(0.06) + lz * Math.sin(0.06), 0.09, KZ - lx * Math.sin(0.06) + lz * Math.cos(0.06), wide ? 0.15 : 0.092, 0.04, 0.092, k === 0 || wide ? BEIGE2 : "#ece3cb", 0.06);
      }
    });
    // mouse pad and mouse, cables back to the case
    b(mFab, 1.35, 0.03, 1.55, 0.78, 0.02, 0.66, "#33376a", -0.1);
    b(mPlain, 1.35, 0.05, 1.53, 0.2, 0.08, 0.32, BEIGE, -0.1);
    b(mPlain, 1.3, 0.03, 1.05, 0.025, 0.025, 0.7, "#9d937c", 0.3);
    b(mPlain, 0.1, 0.03, 1.05, 0.025, 0.025, 0.45, "#9d937c");
    // floor cushion, a can, floppies
    b(mFab, 0.15, 0.03, 2.75, 1.25, 0.2, 1.15, "#2f7f7a", 0.12);
    b(mFab, 0.15, 0.23, 2.75, 1.05, 0.04, 0.95, "#3a8f88", 0.12);
    c(mPlain, -1.05, 0.03, 1.6, 0.08, 0.08, 0.26, 8, "#d8484a");
    for (let i = 0; i < 3; i++) b(mPlain, -1.2 + i * 0.05, 0.03 + i * 0.02, 0.95 + i * 0.03, 0.3, 0.02, 0.3, ["#2a2f44", "#e8e2d4", "#d8484a"][i], i * 0.4);
  }
  flushInto(PC, pcG);
  const monScreen = dyn(new THREE.PlaneGeometry(1.35, MH - 0.41), mMon, pcG, 0, MY + 0.28 + (MH - 0.41) / 2, MZ - 0.36);
  dyn(new THREE.BoxGeometry(0.05, 0.05, 0.01), mLedG, pcG, 0.55, MY + 0.08, MZ + 0.005);
  const ledHdd = dyn(new THREE.BoxGeometry(0.05, 0.05, 0.01), mLedA, pcG, 0.65, MY + 0.08, MZ + 0.005);
  dyn(new THREE.BoxGeometry(0.05, 0.04, 0.01), mLedG, pcG, -0.1, 0.32, 0.76);
  LU.uL1.value.copy(pcG.localToWorld(new THREE.Vector3(0, MY + 0.7, MZ + 0.5)));
  void monScreen;
  void tvScreen;

  /* ---- light through the window, and soft glows (billboards) ---- */
  const patch = dyn(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mPatch, root, 0, 0.04, 0);
  const billboards: THREE.Mesh[] = [];
  const halo = (m: THREE.Material, p: THREE.Vector3, r: number) => {
    const h = dyn(new THREE.PlaneGeometry(r * 2, r * 2), m, root, p.x, p.y, p.z);
    billboards.push(h);
    return h;
  };
  halo(mHaloLamp, new THREE.Vector3(LH.x, LAMP_Y + 0.1, LH.z), 1.15);
  const skyHalo = halo(mHaloSky, new THREE.Vector3(0, WY, BACK + 0.1), 0.55);
  skyHalo.renderOrder = 2;
  halo(mHaloMon, LU.uL1.value.clone(), 1.4);
  halo(mHaloTv, tvLight.clone(), 2.0);
  dyn(new THREE.CircleGeometry(1.0, 16).rotateX(-Math.PI / 2), mPoolLamp, root, CCX, CT + 0.012, CCZ);

  const statics = R.bat.flush(root);
  statics.forEach((m) => { m.frustumCulled = false; });
  void lampShade;

  const monDraw = (t: number) => {
    const g = mon.g;
    g.fillStyle = "#04120a";
    g.fillRect(0, 0, 64, 48);
    g.fillStyle = "#103a24";
    g.fillRect(0, 0, 64, 4);
    g.fillStyle = "#58f08a";
    g.fillRect(2, 1, 9, 2);
    g.fillRect(14, 1, 5, 2);
    const base = Math.floor(t * 1.6);
    for (let r = 0; r < 10; r++) {
      const s = base + r;
      const h1 = Math.abs(Math.sin(s * 12.9898) * 43758.5453) % 1;
      let x = 3 + (h1 > 0.7 ? 6 : h1 > 0.45 ? 3 : 0);
      const y = 6 + r * 4;
      let k = 0;
      while (x < 58) {
        const h2 = Math.abs(Math.sin((s * 7 + k) * 78.233) * 12345.678) % 1;
        const w = 2 + Math.floor(h2 * 6);
        g.fillStyle = h2 > 0.86 ? "#ffc24a" : h2 > 0.7 ? "#6fd8ff" : h2 < 0.2 ? "#2d8f55" : "#58f08a";
        if (h2 > 0.12) g.fillRect(x, y, Math.min(w, 59 - x), 2);
        x += w + 2;
        k++;
      }
    }
    // prompt, typing, cursor
    const typed = Math.floor((t * 5) % 22);
    g.fillStyle = "#58f08a";
    g.fillRect(3, 46 - 4, 2, 2);
    g.fillRect(7, 46 - 4, Math.min(typed, 20), 2);
    if (Math.floor(t * 2.5) % 2 === 0) g.fillRect(9 + Math.min(typed, 20), 46 - 5, 3, 4);
    mon.tex.needsUpdate = true;
  };
  const tvImg = tv.g.createImageData(64, 48);
  let tvAvg: [number, number, number] = [0.5, 0.6, 1];
  const BARS = [[0.82, 0.82, 0.82], [0.82, 0.82, 0.08], [0.08, 0.82, 0.82], [0.08, 0.82, 0.08], [0.82, 0.08, 0.82], [0.82, 0.08, 0.08], [0.08, 0.08, 0.82]];
  const tvDraw = (t: number, mode: number) => {
    const d = tvImg.data;
    let ar = 0, ag = 0, ab = 0;
    for (let y = 0; y < 48; y++) {
      const jit = mode === 1 ? Math.round(Math.sin(y * 0.7 + t * 40) * 2) : 0;
      for (let x = 0; x < 64; x++) {
        let r: number, g: number, b: number;
        if (mode === 0) {
          const v = Math.sin(x * 0.2 + t * 0.9) + Math.sin(y * 0.28 - t * 1.2) + Math.sin((x + y) * 0.13 + t * 0.6) + Math.sin(Math.hypot(x - 32, y - 24) * 0.26 - t * 1.5);
          const k = Math.floor(((v + 4) / 8) * 7) / 7;
          r = 0.5 + 0.5 * Math.cos(6.283 * (k * 0.9 + 0.55));
          g = 0.5 + 0.5 * Math.cos(6.283 * (k * 0.9 + 0.78));
          b = 0.5 + 0.5 * Math.cos(6.283 * (k * 0.9 + 0.05));
          const chk = ((x >> 3) + (y >> 3) + Math.floor(t * 1.5)) & 1;
          if (y > 40) { r = g = b = chk ? 0.12 : 0.85; }
        } else {
          const xi = ((x + jit) % 64 + 64) % 64;
          if (y < 32) [r, g, b] = BARS[Math.min(6, Math.floor(xi / 9.2))];
          else if (y < 40) [r, g, b] = [0.08 + 0.7 * (xi / 64), 0.08, 0.08 + 0.7 * (1 - xi / 64)];
          else { r = g = b = Math.random() * 0.9; }
          const roll = (t * 18) % 60;
          if (Math.abs(y - roll) < 3) { r = g = b = Math.min(1, r + 0.4); }
        }
        const i = (y * 64 + x) * 4;
        d[i] = r * 255; d[i + 1] = g * 255; d[i + 2] = b * 255; d[i + 3] = 255;
        ar += r; ag += g; ab += b;
      }
    }
    tvAvg = [ar / 3072, ag / 3072, ab / 3072];
    tv.g.putImageData(tvImg, 0, 0);
    tv.tex.needsUpdate = true;
  };
  monDraw(0);
  tvDraw(0, 0);

  /* ---- cassettes ---- */
  const tapeBody = prep(new THREE.BoxGeometry(TW, TH, TD), "#ffffff");
  const tapeFace = prep(new THREE.PlaneGeometry(TW * 0.998, TH * 0.998));
  const hubGeo = (() => {
    const z = (g: THREE.BufferGeometry, zz: number, c: string) => prep(g.translate(0, 0, zz), c);
    const parts = [
      z(new THREE.CylinderGeometry(0.15, 0.15, 0.01, 10).rotateX(Math.PI / 2), 0.0, "#4a2f22"),
      z(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 10).rotateX(Math.PI / 2), 0.01, "#e8e4da"),
      z(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 6).rotateX(Math.PI / 2), 0.02, "#1c1a20"),
    ];
    for (let i = 0; i < 3; i++) parts.push(prep(new THREE.BoxGeometry(0.17, 0.028, 0.01).rotateZ((i * Math.PI) / 3).translate(0, 0, 0.018), "#2a2630"));
    return mergeGeometries(parts)!;
  })();
  const mHub = mk({ map: tPlain, gain: 1.2 });
  const labelTex = (i: number, paper: string, ink: string, shell: string) =>
    paint(64, 40, (g) => {
      g.fillStyle = shell;
      g.fillRect(0, 0, 64, 40);
      g.fillStyle = paper;
      g.fillRect(3, 3, 58, 31);
      g.fillStyle = ink;
      g.fillRect(3, 5, 58, 5);
      g.fillRect(6, 33 - 2, 12 + (i % 4) * 4, 1);
      g.fillStyle = shell === "#8d9099" ? "#4a4d56" : "#0d0c10";
      g.fillRect(10, 12, 44, 19);
      g.fillStyle = ink;
      g.fillRect(52, 6, 7, 3);
      g.fillStyle = shell;
      g.fillRect(8, 34, 48, 6);
      g.fillStyle = "#0a090c";
      g.fillRect(20, 35, 3, 3);
      g.fillRect(41, 35, 3, 3);
      g.fillStyle = "#aeb0b8";
      for (const [x, y] of [[1, 1], [62, 1], [1, 38], [62, 38]]) g.fillRect(x, y, 1, 1);
    }).tex;

  const Qx = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
  const Qy = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
  const flat = (yaw: number) => Qy(yaw).multiply(Qx(-Math.PI / 2));
  const seat = (ph: number, r = RI + 0.5): [number, number] => [CCX + Math.sin(ph) * r, CCZ + Math.cos(ph) * r];
  const FL = 0.025 + TD / 2;
  // x, y (centre), z, yaw
  const HOMES: [number, number, number, number][] = [
    [CCX + 0.35, CT + TD / 2, CCZ - 0.15, 0.4], [CCX - 0.05, CT + TD / 2, CCZ + 0.45, -0.7], [CCX + 0.05, CT + TD * 1.5, CCZ + 0.5, -0.4],
    [-2.5, FL, 3.2, 0.15], [2.2, FL, 3.5, -0.5], [3.2, FL, 2.1, 1.0],
    [seat(A0 + AL * 0.3)[0], SEAT + TD / 2, seat(A0 + AL * 0.3)[1], 0.3],
    [seat(A0 + AL * 0.8)[0], SEAT + TD / 2, seat(A0 + AL * 0.8)[1], -0.8],
    [SX + 0.25, SAT + 0.045, -5.0, 0.1], [SX + 0.3, SAT + 0.135, -5.0, -0.12], [SX + 0.23, SAT + 0.225, -5.02, 0.2], [SX + 0.27, SAT + 0.315, -5.0, -0.05],
    [-2.7, SILL + TD / 2, BACK + 0.26, 0.25], [1.4, SILL + TD / 2, BACK + 0.26, -0.15],
  ];
  const tapes: Tape[] = TAPE_SOUNDS.map((snd, i) => {
    const info = INFO[snd.id] ?? { title: snd.id, paper: "#d9cfe0", ink: "#7c2d63" };
    const shell = SHELLS[i % SHELLS.length];
    const g = new THREE.Group();
    const body = new THREE.Mesh(tapeBody, mk({ map: tPlain, tint: shell, gain: 1.1 }));
    const label = mk({ map: labelTex(i, info.paper, info.ink, shell), gain: 1.3 });
    const face = new THREE.Mesh(tapeFace, label);
    face.position.z = TD / 2 + 0.002;
    g.add(body, face);
    const reels = [-1, 1].map((s) => {
      const r = new THREE.Mesh(hubGeo, mHub);
      r.position.set(s * 0.2, -0.0, TD / 2 + 0.006);
      g.add(r);
      return r;
    });
    const [x, y, z, yaw] = HOMES[i] ?? HOMES[0];
    const hp = new THREE.Vector3(x, y, z), hq = flat(yaw);
    g.position.copy(hp);
    g.quaternion.copy(hq);
    root.add(g);
    return {
      i, g, label, reels, hp, hq, state: "home", to: "home",
      fp: new THREE.Vector3(), fq: new THREE.Quaternion(), fs: 1, tp: new THREE.Vector3(), tq: new THREE.Quaternion(), ts: 1, k: 1,
      target: hp.clone(),
    };
  });

  /* ---- the deck: loading, playing, ejecting ---- */
  const DECK_Q = new THREE.Quaternion();
  let loadedIdx = -1;
  let spinning = false;
  let level = 0;
  let lastWall = performance.now();
  let watch: ReturnType<typeof setInterval> | undefined;
  const stopWatch = () => {
    if (watch) clearInterval(watch);
    watch = undefined;
  };
  // update() stops being called when the scene is hidden or off screen: take the tape out of the music then.
  const startWatch = () => {
    if (watch) return;
    watch = setInterval(() => {
      if (performance.now() - lastWall > 2000) {
        audio.pause();
        spinning = false;
        stopWatch();
      }
    }, 1000);
  };
  const flyTo = (t: Tape, to: "home" | "loaded") => {
    t.fp.copy(t.g.position);
    t.fq.copy(t.g.quaternion);
    t.fs = t.g.scale.x;
    if (to === "home") {
      t.tp.copy(t.hp);
      t.tq.copy(t.hq);
      t.ts = 1;
    } else {
      t.tp.copy(wellW);
      t.tq.copy(DECK_Q);
      t.ts = 1;
    }
    t.to = to;
    t.k = 0;
    t.state = "fly";
  };
  const sendHome = (t: Tape) => flyTo(t, "home");

  /* Surfaces a tape can be put down on. A drop lands on the nearest one under the pointer, and that
     spot becomes the tape's new home. */
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const rect = (x0: number, x1: number, z0: number, z1: number, y: number): Surface => ({
    y,
    on: (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
    fit: (x, z) => [clamp(x, x0 + 0.3, x1 - 0.3), clamp(z, z0 + 0.2, z1 - 0.2)],
  });
  const rOf = (x: number, z: number) => Math.hypot(x - CCX, z - CCZ);
  const underCouch = (x: number, z: number) => { const r = rOf(x, z); return r > RI - 0.1 && r < RO + 0.25 && !inOpening(x, z); };
  const floor = rect(-HX + 0.5, HX - 0.5, BACK + 0.6, FRONT - 0.5, 0.025);
  const SURFACES: Surface[] = [
    {
      y: 0.025,
      on: (x, z) => floor.on(x, z) && !underCouch(x, z),
      fit: (x, z) => {
        [x, z] = floor.fit(x, z);
        if (!underCouch(x, z)) return [x, z];
        const r = rOf(x, z), a = Math.atan2(x - CCX, z - CCZ), to = r < (RI + RO) / 2 ? RI - 0.4 : RO + 0.5;
        return [CCX + Math.sin(a) * to, CCZ + Math.cos(a) * to];
      },
    },
    {
      y: CT,
      on: (x, z) => rOf(x, z) < 0.95,
      fit: (x, z) => { const r = rOf(x, z), k = r > 0.55 ? 0.55 / r : 1; return [CCX + (x - CCX) * k, CCZ + (z - CCZ) * k]; },
    },
    {
      y: SEAT,
      on: (x, z) => { const r = rOf(x, z); return r > RI && r < RO - 0.45 && !inOpening(x, z); },
      fit: (x, z) => {
        let a = Math.atan2(x - CCX, z - CCZ);
        const d = wrapA(a - PH_TV), lim = OPEN / 2 + 0.25;
        if (Math.abs(d) < lim) a = PH_TV + Math.sign(d || 1) * lim;
        const r = clamp(rOf(x, z), RI + 0.35, RO - 0.85);
        return [CCX + Math.sin(a) * r, CCZ + Math.cos(a) * r];
      },
    },
    rect(-WW / 2 - 0.2, WW / 2 + 0.2, BACK + 0.02, BACK + 0.42, SILL),
    rect(CBX - 1.55, CBX + 1.55, -5.45, -4.1, CB),
    rect(SX - 1.45, SX + 1.45, -5.45, -4.75, SAT),
  ];
  const camDir = new THREE.Vector3();
  /** Where a tape let go of away from the deck comes to rest, and which way it lies. */
  const putDown = (t: Tape) => {
    let best: Surface | null = null, bt = Infinity, px = 0, pz = 0;
    if (ray.direction.y < -1e-4) {
      for (const r of SURFACES) {
        const k = (r.y - ray.origin.y) / ray.direction.y;
        if (k <= 0 || k >= bt) continue;
        const x = ray.origin.x + ray.direction.x * k, z = ray.origin.z + ray.direction.z * k;
        if (r.on(x, z)) { best = r; bt = k; px = x; pz = z; }
      }
    }
    if (!best) {
      // Pointer on a wall or the ceiling: drop straight down from where the tape was carried.
      px = t.target.x;
      pz = t.target.z;
      for (const r of SURFACES) if (r.on(px, pz) && r.y <= t.target.y && (!best || r.y > best.y)) best = r;
      best ??= SURFACES[0];
    }
    [px, pz] = best.fit(px, pz);
    // On top of any tape already lying there.
    let y = best.y + TD / 2;
    for (const o of [...tapes].sort((a, b) => a.hp.y - b.hp.y)) {
      if (o === t || o.state === "loaded" || (o.state === "fly" && o.to === "loaded")) continue;
      if (Math.hypot(o.hp.x - px, o.hp.z - pz) < 0.6 && o.hp.y >= y - 0.01 && o.hp.y < y + 0.5) y = o.hp.y + TD;
    }
    cam.getWorldDirection(camDir);
    t.hp.set(px, y, pz);
    t.hq.copy(flat(Math.atan2(-camDir.x, -camDir.z) + (Math.random() - 0.5) * 0.5));
    sendHome(t);
  };
  const eject = () => {
    audio.eject();
    loadedIdx = -1;
    spinning = false;
    stopWatch();
  };
  const startPlay = () => {
    spinning = true;
    startWatch();
    audio.play().catch(() => {});
  };
  const loadTape = (i: number) => {
    if (loadedIdx >= 0 && loadedIdx !== i) sendHome(tapes[loadedIdx]);
    loadedIdx = i;
    flyTo(tapes[i], "loaded");
    audio.load(i);
    startPlay();
  };
  const togglePlay = () => {
    if (loadedIdx < 0) return;
    if (spinning) {
      audio.pause();
      spinning = false;
    } else startPlay();
  };

  /* ---- pointer: aim, grab, drag, drop ---- */
  const ray = new THREE.Ray();
  let rayOn = false;
  const inv = new THREE.Matrix4(), lr = new THREE.Ray(), bb = new THREE.Box3(), hit = new THREE.Vector3(), tmp = new THREE.Vector3();
  const hitBox = (o: THREE.Object3D, hx: number, hy: number, hz: number) => {
    o.updateWorldMatrix(true, false);
    inv.copy(o.matrixWorld).invert();
    lr.copy(ray).applyMatrix4(inv);
    bb.min.set(-hx, -hy, -hz);
    bb.max.set(hx, hy, hz);
    return lr.intersectBox(bb, hit) ? lr.origin.distanceTo(hit) : Infinity;
  };
  const pickTape = () => {
    let best = -1, bd = Infinity;
    for (const t of tapes) {
      if (t.state !== "home" && t.state !== "loaded") continue;
      const d = hitBox(t.g, TW * 0.6, TH * 0.65, 0.16);
      if (d < bd) { bd = d; best = t.i; }
    }
    return best;
  };
  const overDeck = () => hitBox(deck, 1.3, 0.65, 0.45) < Infinity;
  let grab: { i: number; sx: number; sy: number; lifted: boolean } | null = null;
  let hoverTape = -1, hoverDeck = false, deckPressed = false, dropOn = false;
  const plane3 = new THREE.Plane(), nrm = new THREE.Vector3();
  const ndc = new THREE.Vector3();
  const LIFT_NDC = 0.016;

  const aim = (r: THREE.Ray | null) => {
    rayOn = Boolean(r);
    if (r) ray.copy(r);
    if (!rayOn) { hoverTape = -1; hoverDeck = false; return; }
    if (grab) {
      ray.at(10, ndc).project(cam);
      if (!grab.lifted && Math.hypot(ndc.x - grab.sx, ndc.y - grab.sy) > LIFT_NDC) {
        grab.lifted = true;
        const t = tapes[grab.i];
        t.state = "lift";
      }
      if (grab.lifted) {
        const t = tapes[grab.i];
        cam.getWorldDirection(nrm).negate();
        plane3.setFromNormalAndCoplanarPoint(nrm, wellW);
        if (ray.intersectPlane(plane3, tmp)) {
          t.target.set(Math.max(-HX + 0.6, Math.min(HX - 0.6, tmp.x)), Math.max(0.4, Math.min(H - 0.8, tmp.y)), Math.max(BACK + 0.4, Math.min(FRONT - 0.5, tmp.z)));
          dropOn = t.target.distanceTo(wellW) < 0.95;
        }
      }
      return;
    }
    hoverTape = pickTape();
    hoverDeck = hoverTape < 0 && overDeck();
  };

  /* ---- the day outside ---- */
  const sky = { p: DAY0, e: 0, sun: new THREE.Vector2(), moon: new THREE.Vector2(), body: new THREE.Vector3() };
  /** Phase 0..1 of the day: the clock, plus half a day for each time the sky egg was fired. */
  let skip = 0, tSkip = -99, t0 = -1;
  const SKIP_T = 3.5;
  const dayAt = (t: number) => {
    if (t0 < 0) t0 = t;
    t -= t0;
    const u = clamp((t - tSkip) / SKIP_T, 0, 1);
    const ease = u * u * (3 - 2 * u);
    if (u >= 1 && tSkip > -99) { skip += 0.5; tSkip = -99; return DAY0 + t / DAY + skip; }
    return DAY0 + t / DAY + skip + (tSkip > -99 ? 0.5 * ease : 0);
  };
  const toWindow = (v: THREE.Vector2, out: THREE.Vector3) => out.set(WX + (v.x - 0.5) * WW, WB + v.y * WH, BACK + 0.1);
  const amb = new THREE.Color(), cTmp = new THREE.Color();
  const N_AMB = new THREE.Color(0.2, 0.24, 0.42), D_AMB = new THREE.Color(0.74, 0.73, 0.7), T_AMB = new THREE.Color(0.6, 0.42, 0.42);
  const ldir = new THREE.Vector3();
  const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  /* ---- eggs ---- */
  let tLamp = -99, tConsole = -99;
  const lampFlicker = (t: number) => {
    const e = t - tLamp;
    let k = 1;
    if (e > 0 && e < 2.5) {
      if (e < 0.9) k = Math.sin(e * 47) > 0.1 ? 1 : 0.2;
      else if (e < 1.8) k = 0.06;
      else k = Math.sin(e * 55) > -0.2 ? 1 : 0.3;
    }
    return k * (0.975 + 0.025 * Math.sin(t * 2.3));
  };

  /* ---- frame loop ---- */
  const LAMP = new THREE.Color(1.0, 0.6, 0.28);
  const lastKey = { mon: -1, tv: -1 };
  let lastT = -1, still = 0, lampOn = 1, dayK = 0;
  const qFace = new THREE.Quaternion(), qTilt = Qx(-0.3);
  const vuOn = ["#6bff8c", "#6bff8c", "#6bff8c", "#6bff8c", "#b7ff5a", "#ffc23a", "#ffc23a", "#ff4a3a"];
  const vuOff = "#1d2a1f";
  const vuState: boolean[] = new Array(8).fill(false);
  const CAM = new THREE.Vector3(0.4, 4.9, 5.25);
  let sx = 0, sy = 0;

  return {
    scene,
    cam,
    fog: [60, 140],
    fov: [52, 86],
    limits: { pitch: [-0.22, 0.3], zoom: [0.8, 1.8], yaw: 0.6 },
    labels: [],
    pointer: {
      aim: (r) => aim(r),
      press: () => {
        deckPressed = hoverDeck;
      },
      grab: () => {
        if (hoverTape < 0) return false;
        ray.at(10, ndc).project(cam);
        grab = { i: hoverTape, sx: ndc.x, sy: ndc.y, lifted: false };
        return true;
      },
      release: (tap) => {
        if (grab) {
          const g = grab, t = tapes[g.i];
          grab = null;
          const over = dropOn;
          dropOn = false;
          if (!g.lifted) {
            if (tap) {
              if (g.i === loadedIdx) togglePlay();
              else loadTape(g.i);
            }
            return;
          }
          if (over) {
            if (g.i !== loadedIdx) loadTape(g.i);
            else flyTo(t, "loaded");
          } else {
            if (g.i === loadedIdx) eject();
            putDown(t);
          }
          return;
        }
        if (tap && deckPressed) togglePlay();
        deckPressed = false;
      },
      busy: () => grab !== null || spinning || tapes.some((t) => t.state === "fly" || t.state === "lift"),
    },
    cursor: () => (grab ? "" : hoverTape >= 0 ? "grab" : hoverDeck ? "pointer" : ""),
    eggs: [
      { id: "room-lamp", r: 38, at: (v: V3) => { v.set(LH.x, LAMP_Y + 0.2, LH.z); }, fire: (t) => { tLamp = t; } },
      { id: "room-console", r: 30, at: (v: V3) => { v.copy(consoleW); }, fire: (t) => { tConsole = t; } },
      { id: "room-moon", r: 30, at: (v: V3) => { v.copy(sky.body); }, fire: (t) => { if (tSkip <= -99) tSkip = t - Math.max(0, t0); } },
    ],
    update(t) {
      const now = performance.now();
      const rdt = Math.min(0.05, (now - lastWall) / 1000);
      lastWall = now;
      const sdt = lastT < 0 ? 0 : t - lastT;
      lastT = t;
      // Scene time stands still under reduced motion: then tapes snap instead of flying.
      still = sdt <= 0 ? still + 1 : 0;
      const snap = still >= 2;
      const dt = Math.max(0, Math.min(0.1, sdt));

      // camera: standing in the room, a slow drift with the pointer
      const f = 1 - Math.exp(-rdt * 0.9);
      sx += (view.px - sx) * f;
      sy += (view.py - sy) * f;
      // A tall frame stands lower and looks at the couch and the deck; a wide one takes in the whole back wall.
      const tall = cam.aspect < 1;
      cam.position.set(CAM.x + Math.sin(t * 0.07) * 0.05 + sx * 0.5, (tall ? 4.4 : CAM.y) - sy * 0.15, CAM.z);
      cam.lookAt((tall ? 1.9 : 0.2) + sx * 0.8, (tall ? -1.2 : 1.45) - sy * 0.6, BACK);
      kit.look(cam);

      // the sky: where the sun and moon are, and how much day there is
      const p = dayAt(t);
      sky.p = ((p % 1) + 1) % 1;
      const A = Math.PI * 2 * (sky.p - 0.25);
      const e = Math.sin(A);
      sky.e = e;
      sky.sun.set(0.5 - 0.42 * Math.cos(A), 0.2 + 0.7 * e);
      sky.moon.set(0.5 + 0.42 * Math.cos(A), 0.2 - 0.7 * e);
      mSky.uniforms.uP.value = sky.p;
      mSky.uniforms.uTime.value = t;
      const day = smooth(-0.18, 0.28, e), tw = Math.exp((-e * e) / 0.035);
      dayK = day;
      const up = e > 0 ? sky.sun : sky.moon, elev = Math.abs(e);
      toWindow(up, sky.body);
      skyHalo.position.copy(sky.body);
      const vis = smooth(0.12, 0.3, up.y) * (1 - smooth(0.92, 1.02, up.y));
      mHaloSky.uniforms.uTint.value.set(e > 0 ? "#ffcf8a" : "#9db6ff");
      mHaloSky.uniforms.uAlpha.value = vis * (e > 0 ? 0.22 + 0.25 * tw : 0.3) * (1 + 0.6 * pulse(t - t0 - tSkip, SKIP_T));

      // room light follows the window
      amb.copy(N_AMB).lerp(D_AMB, day).lerp(T_AMB, tw * 0.45);
      LU.uAmb.value.copy(amb);
      ldir.set(-(up.x - 0.5) * 1.4, -(0.25 + elev * 1.3), 1).normalize();
      LU.uMoonDir.value.copy(ldir);
      const sunK = e > 0 ? smooth(0.0, 0.35, e) : 0, moonK = e < 0 ? smooth(0.0, 0.3, -e) : 0;
      cTmp.setRGB(0.62, 0.56, 0.44).multiplyScalar(sunK).add(new THREE.Color(0.55, 0.26, 0.1).multiplyScalar(tw * vis));
      cTmp.add(new THREE.Color(0.12, 0.17, 0.34).multiplyScalar(moonK));
      LU.uMoonCol.value.copy(cTmp);
      // the panes of light on the floor
      const kf = WY / Math.max(0.2, -ldir.y);
      const cz = clamp(BACK + ldir.z * kf, BACK + 1.0, 2.2), cxp = WX + ldir.x * kf;
      const depth = clamp(WH * (ldir.z / Math.max(0.2, -ldir.y)), 1.5, 6.5);
      patch.position.set(cxp, 0.04, cz);
      patch.scale.set(WW, 1, depth);
      patch.rotation.y = Math.atan2(ldir.x, ldir.z);
      mPatch.uniforms.uTint.value.set(e > 0 ? "#ffd59a" : "#6f8fd8");
      if (tw > 0.5 && e > 0) mPatch.uniforms.uTint.value.set("#ff9a58");
      mPatch.uniforms.uAlpha.value = vis * (e > 0 ? 0.22 + 0.1 * sunK : 0.16 * moonK);

      // the lamp comes on as the light goes
      const want = 1 - 0.92 * smooth(-0.02, 0.22, e);
      lampOn += (want - lampOn) * (1 - Math.exp(-rdt * 1.5));
      const k = lampOn * lampFlicker(t);
      LU.uC0.value.copy(LAMP).multiplyScalar(2.3 * k);
      const mm = 0.9 + 0.1 * Math.sin(t * 7.3);
      LU.uC1.value.set(0.35, 1.0, 0.6).multiplyScalar(0.6 * mm * (1 - 0.5 * day));
      LU.uC2.value.set(tvAvg[0], tvAvg[1], tvAvg[2]).multiplyScalar(1.6 * (1 - 0.45 * day));
      mShade.uniforms.uGain.value = 0.6 + 0.65 * k;
      mHaloLamp.uniforms.uAlpha.value = 0.26 * k;
      mPoolLamp.uniforms.uAlpha.value = 0.28 * k;
      mHaloMon.uniforms.uAlpha.value = 0.05 * (1 - day * 0.7);
      mBulbs.uniforms.uGain.value = 1.25 - 0.4 * day;
      for (const b of billboards) b.quaternion.copy(cam.quaternion);

      // screens, 10 fps
      const km = Math.floor(t * 10);
      if (km !== lastKey.mon) { lastKey.mon = km; monDraw(t); }
      const et = t - tConsole;
      const mode = et > 0 && et < 3.2 ? 1 : 0;
      if (km !== lastKey.tv) { lastKey.tv = km; tvDraw(t, mode); }
      mHaloTv.uniforms.uAlpha.value = (0.12 + 0.12 * (mode === 1 ? 1 : 0)) * (1 - 0.6 * day);
      ledConsole.visible = mode === 1 ? Math.floor(t * 8) % 2 === 0 : true;
      ledHdd.visible = Math.sin(t * 13) * Math.sin(t * 5.1) > 0.55;

      // tapes
      const loadedTape = loadedIdx >= 0 ? tapes[loadedIdx] : null;
      for (const tp of tapes) {
        const g = tp.g;
        if (tp.state === "lift") {
          const over = dropOn && grab?.i === tp.i;
          if (snap) g.position.copy(tp.target);
          else g.position.lerp(tp.target, 1 - Math.exp(-rdt * 16));
          if (over) qFace.copy(DECK_Q);
          else qFace.copy(cam.quaternion).multiply(qTilt);
          g.quaternion.slerp(qFace, snap ? 1 : 1 - Math.exp(-rdt * 10));
          g.scale.setScalar(g.scale.x + (1.12 - g.scale.x) * (snap ? 1 : 1 - Math.exp(-rdt * 10)));
        } else if (tp.state === "fly") {
          tp.k = snap ? 1 : Math.min(1, tp.k + rdt / 0.42);
          const e2 = 1 - Math.pow(1 - tp.k, 3);
          g.position.lerpVectors(tp.fp, tp.tp, e2);
          g.position.y += Math.sin(e2 * Math.PI) * 0.6;
          g.quaternion.copy(tp.fq).slerp(tp.tq, e2);
          g.scale.setScalar(tp.fs + (tp.ts - tp.fs) * e2);
          if (tp.k >= 1) tp.state = tp.to;
        }
        const hot = tp.i === hoverTape && !grab;
        tp.label.uniforms.uEmit.value.setScalar(hot ? 0.2 : 0);
      }
      if (loadedTape && loadedTape.state === "loaded" && spinning) for (let r = 0; r < 2; r++) loadedTape.reels[r].rotation.z -= dt * (3.6 + r * 0.5);

      // deck: level lights, cones, keys, glass
      const raw = spinning ? audio.level() : 0;
      level += (raw - level) * (raw > level ? 0.7 : 0.15);
      cones.forEach((c) => { c.position.z = 0.52 + level * 0.05; c.scale.setScalar(1 + level * 0.06); });
      for (let i = 0; i < 8; i++) {
        const on = level * 9.5 > i + 0.3;
        if (on !== vuState[i]) {
          vuState[i] = on;
          meterMats[i].uniforms.uTint.value.set(on ? vuOn[i] : vuOff);
          meters[i].scale.z = on ? 1.6 : 1;
        }
      }
      const loadedNow = loadedTape !== null;
      mLedBoom.uniforms.uTint.value.set(spinning ? "#ff5a3a" : loadedNow ? "#6a2a22" : "#3a1a18");
      keys[2].position.z = (keys[2].userData.rest as number) - (spinning ? 0.05 : 0);
      keys[3].position.z = (keys[3].userData.rest as number) - (!spinning && loadedNow ? 0.05 : 0);
      const gl = dropOn ? 0.3 : hoverDeck && grab === null ? 0.14 : 0.07;
      mGlass.uniforms.uAlpha.value += (gl - mGlass.uniforms.uAlpha.value) * 0.3;
    },
    readout() {
      const tape = loadedIdx >= 0 ? (INFO[TAPE_SOUNDS[loadedIdx].id]?.title ?? "") : "none";
      const mins = Math.floor(sky.p * 24 * 60);
      const clock = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
      return [
        ["Tape", tape],
        ["Deck", spinning ? "playing" : loadedIdx >= 0 ? "paused" : "empty"],
        ["Level", `${Math.round(level * 100)}%`],
        ["Time", clock],
        ["Sky", dayK > 0.6 ? "day" : dayK < 0.05 ? "night" : sky.p < 0.5 ? "dawn" : "dusk"],
      ];
    },
    dispose() {
      stopWatch();
      audio.dispose();
      textures.forEach((x) => x.dispose());
    },
  };
}
