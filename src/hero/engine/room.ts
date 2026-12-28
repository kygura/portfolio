/** Sheet · Room: a 1970s living room high above a beach. The back wall is all sliding glass onto a
 *  balcony with an iron railing and a striped awning; past it the sea runs to the horizon, waves roll
 *  onto the sand under beach umbrellas, a headland with a lighthouse closes the bay on the left and a
 *  sailboat drifts by. A day goes by in a couple of minutes, most of it in sun: the light pours in
 *  across the parquet, the sun sets into the sea, then the moon, the stars and the lighthouse beam.
 *
 *  Inside: a low orange sofa facing the view on a shag rug, a teak coffee table, a swivel lounge chair,
 *  a mushroom lamp that comes on at dusk, a wood console television playing its psychedelic loops with
 *  a lava lamp on top, a teak credenza carrying a silver cassette deck, two floor speakers, a sunburst
 *  mirror and a macramé hanger. Fourteen cassettes lie about the room.
 *
 *  Tapes can be picked up. Press one and drag: it lifts, turns to face you and follows the pointer on
 *  a plane through the deck. Let go over the deck's door and it flies in and plays one of the synth
 *  loops in room-audio/. Drag the loaded tape out and let go elsewhere to eject it; a tap on a tape
 *  loads it, a tap on the deck pauses or resumes. The reels turn, the level lights and the speaker
 *  cones follow the music.
 *
 *  Eggs: the lamp (it flickers out and back), the television (it loses the signal) and the sun or moon
 *  (half a day goes by in a few seconds). */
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
const BACK = -5.5; // back wall: the glass
const FRONT = 5.5;
const H = 5.8; // ceiling
const GX = 4.4; // half width of the glass
const GT = 5.3; // top of the glass
const BZ = -8.3; // outer edge of the balcony
const TW = 0.9, TH = 0.58, TD = 0.09; // a cassette
/** Seconds for one whole day. */
const DAY = 150;
/** Share of the day the sun is up. */
const SUNUP = 0.68;
/** Where in the day the scene opens, on that same clock: early afternoon. */
const DAY0 = 0.4;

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
uniform vec3 uAmb; uniform vec3 uSunDir; uniform vec3 uSunCol;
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
    float low = mix(0.6, 1.0, smoothstep(0.0, 1.5, vWP.y));
    float amb = (0.78 + 0.22 * N.y) * mix(1.0, low, 1.0 - abs(N.y));
    // Daylight comes in through the glass: the room gets darker toward the front wall.
    float deep = mix(1.0, 0.72, smoothstep(-5.5, 5.5, vWP.z));
    vec3 l = uAmb * amb * deep + uSunCol * max(dot(N, -uSunDir), 0.0);
    vec3 ld = vWP - uL0; float lh = abs(ld.y) / max(length(ld), 1e-3);
    vec3 lamp = pt(vWP, N, uL0, uC0, uR.x) * mix(0.5, 1.0, smoothstep(0.1, 0.75, lh));
    vec3 pl = lamp + pt(vWP, N, uL1, uC1, uR.y) + pt(vWP, N, uL2, uC2, uR.z);
    pl = floor(pl * 16.0 + 0.5) / 16.0;
    c = t * (l + pl) * uGain;
  }
  c += uEmit;
  gl_FragColor = vec4(c, uAlpha);
}`;
/* The view from the balcony, drawn on one far plane in world units (blocky cells of 0.2): sky,
   clouds, sun, moon and stars over the sea; waves, glints, foam and the beach below; the headland
   and its lighthouse on the left, a far shore on the right and a sailboat crossing the bay. */
const F_VIEW = `
uniform float uP; uniform float uTime;
varying vec3 vAff; varying vec3 vWP; varying vec3 vN; varying vec3 vCol;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 shade(vec3 c, float day, float tw){
  c = mix(c * vec3(0.2, 0.22, 0.38), c, day);
  return mix(c, c * vec3(1.12, 0.76, 0.6), tw * 0.6);
}
void umbrella(inout vec3 c, vec2 w, vec2 at, vec3 a, vec3 b, float day, float tw){
  vec2 d = w - at;
  if (abs(d.x) < 0.12 && d.y < 0.0 && d.y > -0.9) c = shade(vec3(0.85, 0.83, 0.78), day, tw);
  if (length(d * vec2(1.0, 1.7)) < 0.95 && d.y >= 0.0) c = shade(mod(floor(d.x / 0.32), 2.0) < 1.0 ? a : b, day, tw);
  if (d.y < -0.6 && d.y > -1.0 && d.x > 0.3 && d.x < 1.5) c = shade(b * 0.9 + 0.1, day, tw);
}
void main(){
  const float PX = 0.2, YH = 3.2;
  vec2 cell = floor(vWP.xy / PX);
  vec2 w = (cell + 0.5) * PX;
  float x = w.x, y = w.y, T = uTime;
  float A = 6.2831853 * (uP - 0.25);
  float e = sin(A);
  float day = smoothstep(-0.18, 0.28, e);
  float tw = exp(-e * e / 0.035);
  float night = 1.0 - day;
  float s = h21(cell);

  /* sky */
  float sy = clamp((y - YH) / 7.0, 0.0, 1.0);
  vec3 c = mix(mix(vec3(0.14, 0.16, 0.36), vec3(0.03, 0.04, 0.12), sy), mix(vec3(0.86, 0.93, 0.97), vec3(0.28, 0.58, 0.92), sy), day);
  c = mix(c, mix(vec3(1.0, 0.58, 0.3), vec3(0.42, 0.24, 0.5), sy), tw * 0.85);
  vec3 haze = mix(mix(vec3(0.14, 0.16, 0.36), vec3(0.86, 0.93, 0.97), day), vec3(1.0, 0.62, 0.34), tw * 0.85);
  c += vec3(step(0.988, s) * night * (1.0 - tw * 0.7) * (0.55 + 0.45 * sin(T * 3.0 + s * 90.0))) * smoothstep(YH + 0.6, YH + 1.6, y);
  vec2 sunP = vec2(-12.0 * cos(A), YH + 5.2 * e);
  vec2 moonP = vec2(12.0 * cos(A), YH - 5.2 * e);
  vec3 sunC = mix(vec3(1.0, 0.48, 0.2), vec3(1.0, 0.97, 0.86), smoothstep(0.0, 0.4, e));
  float sd = length(w - sunP);
  c += sunC * (smoothstep(0.75, 0.6, sd) * 1.2 + 0.35 * exp(-sd * 0.9));
  float md = length(w - moonP);
  float cr = step(0.62, vn((w - moonP) * 3.0 + 3.0));
  c = mix(c, mix(vec3(0.97, 0.95, 0.86), vec3(0.78, 0.76, 0.66), cr), smoothstep(0.6, 0.48, md) * (1.0 - day * 0.55));
  c += vec3(0.6, 0.7, 1.0) * 0.15 * exp(-md * 1.2) * night;
  vec2 cp = vec2(x * 0.09 + T * 0.03, y * 0.5);
  float cl = vn(cp) * 0.6 + vn(cp * 2.1 + 7.0) * 0.4;
  cl = smoothstep(0.58, 0.76, cl) * smoothstep(YH + 1.2, YH + 3.0, y);
  vec3 cloudC = mix(mix(vec3(0.16, 0.18, 0.3), vec3(1.0), day), vec3(1.0, 0.64, 0.55), tw * 0.7);
  c = mix(c, cloudC, cl * 0.85);

  /* sea and beach */
  float shore = -1.4 + 0.45 * sin(x * 0.13) + 0.25 * sin(x * 0.37 + 1.0) + 0.3 * sin(T * 0.7 + x * 0.04);
  if (y < YH) {
    float k = clamp((YH - y) / (YH - shore), 0.0, 1.0);
    vec3 deep = mix(vec3(0.03, 0.06, 0.16), vec3(0.08, 0.36, 0.62), day);
    vec3 near = mix(vec3(0.05, 0.12, 0.2), vec3(0.2, 0.74, 0.74), day);
    vec3 sea = mix(deep, near, k * k);
    sea = mix(sea, sea * vec3(1.3, 0.75, 0.6) + vec3(0.15, 0.05, 0.0), tw * 0.6);
    sea = mix(haze, sea, smoothstep(0.0, 0.07, k));
    float f = 1.0 / (YH - y + 0.5);
    float band = sin(f * 26.0 - T * 1.3 + sin(x * 0.25 + f * 3.0) * 1.2);
    sea += vec3(0.85, 0.95, 1.0) * step(0.95, band) * step(0.45, h21(floor(cell * 0.5))) * (0.15 + 0.5 * k) * mix(0.3, 1.0, day);
    float gw = 0.4 + 2.4 * k;
    sea += sunC * step(abs(x - sunP.x), gw) * step(0.72, h21(cell + floor(T * 5.0))) * 0.7 * smoothstep(-0.05, 0.2, e);
    sea += vec3(0.75, 0.8, 0.95) * step(abs(x - moonP.x), gw * 0.6) * step(0.82, h21(cell + floor(T * 3.0))) * 0.5 * smoothstep(0.0, 0.2, -e);
    c = sea;
    if (y < shore + 0.55 && step(0.35, vn(vec2(x * 1.5 + T, y * 4.0))) > 0.5) c = vec3(0.95, 0.97, 0.98) * mix(0.35, 1.0, day);
    if (y < shore) {
      vec3 sand = mix(vec3(0.86, 0.74, 0.52), vec3(0.96, 0.87, 0.67), smoothstep(shore - 1.5, shore - 5.0, y));
      sand = mix(sand, vec3(0.64, 0.53, 0.38), smoothstep(shore - 1.1, shore, y) * 0.7);
      sand *= 0.92 + 0.12 * h21(cell * 1.7);
      c = shade(sand, day, tw);
      umbrella(c, w, vec2(-5.2, -2.4), vec3(0.95, 0.45, 0.15), vec3(0.97, 0.94, 0.86), day, tw);
      umbrella(c, w, vec2(0.8, -2.7), vec3(0.1, 0.6, 0.6), vec3(0.97, 0.94, 0.86), day, tw);
      umbrella(c, w, vec2(6.4, -2.3), vec3(0.95, 0.8, 0.2), vec3(0.85, 0.25, 0.2), day, tw);
    }
  }

  /* a sailboat crossing the bay */
  float bx = mod(T * 0.18, 36.0) - 18.0;
  vec2 bd = w - vec2(bx, YH - 0.75);
  if (abs(bd.x) < 0.5 && bd.y > -0.2 && bd.y < 0.0) c = shade(vec3(0.9, 0.88, 0.84), day, tw);
  if (bd.y >= 0.0 && bd.y < 1.3 && bd.x > -0.05 && bd.x < 0.5 * (1.0 - bd.y / 1.3)) c = shade(vec3(0.98, 0.96, 0.9), day, tw);
  if (bd.y >= 0.0 && bd.y < 1.0 && bd.x < -0.05 && bd.x > -0.35 * (1.0 - bd.y / 1.0)) c = shade(vec3(0.9, 0.35, 0.2), day, tw);

  /* the far shore on the right */
  float fc = YH + 0.7 * smoothstep(7.0, 16.0, x) * (0.7 + 0.3 * vn(vec2(x * 0.4, 5.0)));
  if (x > 7.0 && y < fc && y > YH - 0.15) c = mix(mix(vec3(0.2, 0.25, 0.4), vec3(0.55, 0.66, 0.72), day), haze, 0.45);

  /* the headland on the left and its lighthouse */
  float hl = YH - 0.1 + clamp(-x - 6.0, 0.0, 9.0) * 0.45 + (vn(vec2(x * 0.5, 2.0)) - 0.5) * 0.6 * step(x, -6.0);
  if (x < -5.6 && y < hl && y > YH - 0.6) {
    float k = hl - y;
    vec3 hc = mix(vec3(0.36, 0.52, 0.24), vec3(0.74, 0.57, 0.38), max(smoothstep(0.25, 0.7, k) * step(0.4, vn(vec2(x * 1.3, y * 2.0))), smoothstep(1.0, 1.6, k) * 0.6));
    c = mix(shade(hc, day, tw), haze, 0.22);
    if (y < YH - 0.3) c = mix(c, vec3(0.95) * mix(0.35, 1.0, day), step(0.5, vn(vec2(x * 2.0 + T * 0.5, 3.0))));
  }
  vec2 L = vec2(-11.0, YH + 2.35 + 1.7);
  vec2 ld = w - L;
  if (abs(ld.x) < 0.3 && ld.y < -0.1 && ld.y > -1.9) c = shade(mod(floor(ld.y / 0.45), 2.0) < 1.0 ? vec3(0.95, 0.93, 0.9) : vec3(0.82, 0.22, 0.18), day, tw);
  if (abs(ld.x) < 0.25 && abs(ld.y) < 0.15) c = mix(vec3(0.3, 0.3, 0.32), vec3(1.0, 0.92, 0.6), night * (0.6 + 0.4 * sin(T * 4.0)));
  float la = atan(ld.y, ld.x) - T * 0.9;
  la = atan(sin(la), cos(la));
  float lr = length(ld);
  c += vec3(1.0, 0.94, 0.7) * night * 0.35 * step(abs(la), 0.07) * step(0.3, lr) * max(0.0, 1.0 - lr / 16.0);
  c += vec3(1.0, 0.9, 0.6) * night * 0.4 * exp(-lr * 1.5);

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
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 120);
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
    return [170 * k, 116 * k, 72 * k];
  });
  // Wood panelling: vertical boards with dark grooves.
  const tPanel = pix(32, (x, y) => {
    const xb = x % 8;
    let k = 0.84 + 0.12 * Math.sin((y * 0.35 + 2.5 * Math.sin(x * 0.9 + (x >> 3) * 2)) * 1.1) + (rnd() - 0.5) * 0.08;
    if (xb === 0) k *= 0.45;
    return [150 * k, 98 * k, 58 * k];
  });
  const tWood = pix(32, (x, y) => {
    const k = 0.84 + 0.14 * Math.sin((y + 3 * Math.sin(x * 0.35)) * 0.9) + (rnd() - 0.5) * 0.1;
    return [186 * k, 132 * k, 88 * k];
  });
  const tTile = pix(16, (x, y) => {
    const k = 0.9 + rnd() * 0.14;
    if ((x & 7) === 0 || (y & 7) === 0) return [196, 176, 150];
    return [196 * k, 108 * k, 70 * k];
  });
  const tFabric = pix(16, (x, y) => { const k = (((x + y) & 1) ? 0.93 : 1) * (0.93 + rnd() * 0.08); return [232 * k, 230 * k, 226 * k]; });
  // Corduroy: soft vertical ribs.
  const tCord = pix(16, (x) => { const k = (x & 1 ? 0.84 : 1) * (0.94 + rnd() * 0.08); return [236 * k, 232 * k, 226 * k]; });
  const tShag = pix(32, () => {
    const r = rnd(), k = 0.75 + rnd() * 0.35;
    if (r > 0.86) return [120 * k, 62 * k, 30 * k];
    if (r > 0.66) return [226 * k, 150 * k, 60 * k];
    return [204 * k, 110 * k, 44 * k];
  });
  const tShade = paint(4, 16, (g, w, h) => {
    for (let y = 0; y < h; y++) {
      const k = 1 - Math.abs((y + 0.5) / h * 2 - 1);
      g.fillStyle = `rgb(${Math.round(222 + 33 * k)},${Math.round(150 + 85 * k)},${Math.round(70 + 100 * k)})`;
      g.fillRect(0, y, w, 1);
    }
  }).tex;
  const tPoster = paint(32, 44, (g, w) => {
    const gr = g.createLinearGradient(0, 0, 0, 28);
    gr.addColorStop(0, "#f2d6a0");
    gr.addColorStop(1, "#f2a65a");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, 44);
    // Stacked rainbow arcs, the decade's favourite print.
    const cols = ["#7a3b1e", "#c9602e", "#e0a03a", "#9a9a3a"];
    cols.forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(16, 32, 14 - i * 3, Math.PI, Math.PI * 2);
      g.fill();
    });
    g.fillStyle = "#f2d6a0";
    g.beginPath();
    g.arc(16, 32, 2, Math.PI, Math.PI * 2);
    g.fill();
    g.fillStyle = "#7a3b1e";
    g.fillRect(4, 36, 24, 2);
    g.fillRect(8, 40, 16, 1);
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
  // The four glass doors as they fall on the floor.
  const tPatch = paint(64, 32, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 64, 32);
    g.fillStyle = "#fff";
    for (const x of [1, 17, 33, 49]) g.fillRect(x, 1, 14, 30);
  }).tex;
  tPatch.wrapS = tPatch.wrapT = THREE.ClampToEdgeWrapping;
  const tv = paint(64, 48, () => {});

  /* ---- lights and materials ---- */
  const LU = {
    uSnap: U.uSnap,
    uAmb: { value: new THREE.Color(0.7, 0.68, 0.62) },
    uSunDir: { value: new THREE.Vector3(0, -0.5, 1).normalize() },
    uSunCol: { value: new THREE.Color(0.5, 0.45, 0.35) },
    uL0: { value: new THREE.Vector3() }, uC0: { value: new THREE.Color(0, 0, 0) },
    uL1: { value: new THREE.Vector3() }, uC1: { value: new THREE.Color(0, 0, 0) },
    uL2: { value: new THREE.Vector3() }, uC2: { value: new THREE.Color(0, 0, 0) },
    uR: { value: new THREE.Vector3(3.4, 1.3, 2.8) },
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
  const mFloor = mk({ map: tPlank, tint: "#d7a274", planar: 0.5 });
  const mPanel = mk({ map: tPanel, tint: "#ecc49c", planar: 0.35 });
  const mWood = mk({ map: tWood, tint: "#c2915f", planar: 0.6 });
  const mTeak = mk({ map: tWood, tint: "#a8693c", planar: 0.8 });
  const mDark = mk({ map: tWood, tint: "#6f4c36", planar: 0.6 });
  const mPlain = mk({ map: tPlain });
  const mOut = mk({ map: tPlain, gain: 1.15 });
  const mTile = mk({ map: tTile, planar: 0.9, gain: 1.15 });
  const mFab = mk({ map: tFabric, planar: 1.6 });
  const mCord = mk({ map: tCord, planar: 2.2 });
  const mShag = mk({ map: tShag, planar: 1.4 });
  const mPoster = mk({ map: tPoster, gain: 1.25 });
  const mView = new THREE.ShaderMaterial({
    vertexShader: V,
    fragmentShader: F_VIEW,
    uniforms: { uSnap: U.uSnap, uUv: { value: new THREE.Vector2(1, 1) }, uPlanar: { value: 0 }, uP: { value: 0.5 }, uTime: { value: 0 } },
  });
  const mDouble = mk({ map: tPlain, side: THREE.DoubleSide });
  const mShade = mk({ map: tShade, unlit: true, side: THREE.DoubleSide, tint: "#ffb070", gain: 1.1 });
  const mTv = mk({ map: tv.tex, unlit: true, crt: true, gain: 1.1 });
  const led = (hex: string) => mk({ map: tPlain, unlit: true, tint: hex, gain: 1.3 });
  const mLedBoom = led("#ff4a3a");
  const mDial = led("#ffb050");
  const mLava = led("#ff5a2a");
  const mBlob = led("#ffd23a");
  const mGlass = mk({ map: tPlain, unlit: true, tint: "#9fd7ff", add: true, alpha: 0.07 });
  const mPane = mk({ map: tPlain, unlit: true, tint: "#cfe8ff", add: true, alpha: 0.05, side: THREE.DoubleSide });
  const glow = (hex: string, alpha: number) => mk({ map: tGlow, unlit: true, tint: hex, add: true, alpha });
  const mHaloLamp = glow("#ff9a48", 0.3);
  const mPoolLamp = glow("#ffa957", 0.35);
  const mHaloSky = glow("#ffd59a", 0.3);
  const mHaloLava = glow("#ff6a3a", 0.12);
  const mHaloTv = glow("#8fb0ff", 0.14);
  const mPatch = mk({ map: tPatch, unlit: true, tint: "#ffd59a", add: true, alpha: 0.25 });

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
    lathe: (m: THREE.Material, x: number, y: number, z: number, pts: [number, number][], seg: number, c = "#ffffff") =>
      bat.add(prep(new THREE.LatheGeometry(pts.map(([r, yy]) => new THREE.Vector2(r, yy)), seg), c), m, x, y, z),
    plane: (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, rx = 0, ry = 0, sx = 1, sy = 1, c = "#ffffff") =>
      bat.add(prep(new THREE.PlaneGeometry(w, h, sx, sy), c), m, x, y, z, rx, ry, 0),
  });
  type Tools = ReturnType<typeof tools>;
  const R = tools(kit.batcher());
  const { bx, cy, lathe, plane } = R;
  const dyn = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0, c = "#ffffff") => {
    const m = new THREE.Mesh(prep(geo, c), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  /** A group stood on the floor at (x, z), its front (+z) turned by `yaw`, built with its own batcher. */
  const turned = (x: number, z: number, yaw: number, build: (t: Tools, g: THREE.Group) => void) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    root.add(g);
    g.updateMatrixWorld(true);
    const t = tools(kit.batcher());
    build(t, g);
    t.bat.flush(g).forEach((m) => { m.frustumCulled = false; });
    return g;
  };
  /** Yaw that turns a group at (x, z) to face the point (tx, tz). */
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

  /* ---- the view: one far plane ---- */
  const viewPlane = dyn(new THREE.PlaneGeometry(90, 40), mView, root, 0, 3, -34);
  viewPlane.frustumCulled = false;

  /* ---- shell: parquet, panelled walls, beamed ceiling ---- */
  const sideW = HX - GX - 0.15;
  plane(mFloor, 0, 0, 0, HX * 2, FRONT - BACK, -Math.PI / 2, 0, 14, 11);
  plane(mPanel, -HX + sideW / 2, H / 2, BACK, sideW, H, 0, 0, 3, 5);
  plane(mPanel, HX - sideW / 2, H / 2, BACK, sideW, H, 0, 0, 3, 5);
  plane(mPanel, 0, (GT + H) / 2, BACK, (GX + 0.15) * 2, H - GT, 0, 0, 6, 1);
  plane(mPanel, -HX, H / 2, 0, FRONT - BACK, H, 0, Math.PI / 2, 10, 5);
  plane(mPanel, HX, H / 2, 0, FRONT - BACK, H, 0, -Math.PI / 2, 10, 5);
  plane(mPanel, 0, H / 2, FRONT, HX * 2, H, 0, Math.PI, 12, 5);
  plane(mPlain, 0, H, 0, HX * 2, FRONT - BACK, Math.PI / 2, 0, 1, 1, "#f0e6d4");
  for (const x of [-5.6, -2.8, 0, 2.8, 5.6]) bx(mDark, x, H - 0.26, 0, 0.3, 0.26, FRONT - BACK);
  bx(mDark, -HX + sideW / 2, 0, BACK + 0.05, sideW, 0.28, 0.1);
  bx(mDark, HX - sideW / 2, 0, BACK + 0.05, sideW, 0.28, 0.1);
  bx(mDark, -HX + 0.05, 0, 0, 0.1, 0.28, FRONT - BACK);
  bx(mDark, HX - 0.05, 0, 0, 0.1, 0.28, FRONT - BACK);

  /* ---- sliding glass doors: bronze frames, one door slid open ---- */
  const BRZ = "#4a3a2c";
  bx(mPlain, 0, GT, BACK, GX * 2 + 0.3, 0.16, 0.2, BRZ);
  bx(mPlain, 0, 0, BACK, GX * 2 + 0.3, 0.08, 0.3, BRZ);
  for (const x of [-GX, -GX / 2, 0, GX]) bx(mPlain, x, 0, BACK + (x === 0 ? 0.05 : 0), 0.1, GT, 0.12, BRZ);
  bx(mPlain, GX / 2 - 0.05, 0, BACK - 0.08, 0.1, GT, 0.12, BRZ);
  bx(mPlain, GX / 2 + 0.05, 0, BACK + 0.08, 0.1, GT, 0.12, BRZ);
  for (const [x, z] of [[-GX * 0.75, BACK], [-GX * 0.25, BACK], [GX * 0.25, BACK - 0.06]]) {
    plane(mPane, x, GT / 2, z, GX / 2 - 0.1, GT - 0.1);
    bx(mPlain, x + GX / 4 - 0.14, 2.2, z + 0.08, 0.05, 0.5, 0.05, "#c8b07a");
  }
  // drapes gathered at each side
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      bx(mFab, s * (GX + 0.25 + i * 0.22), 0.08, BACK + 0.4 + (i % 2) * 0.06, 0.24, GT - 0.05, 0.1, ["#b8562a", "#c9682e", "#a84a24", "#c06030"][i]);
  bx(mPlain, 0, GT + 0.12, BACK + 0.45, GX * 2 + 2.6, 0.06, 0.06, "#c8a24a");

  /* ---- the balcony: tiles, parapets, iron railing, an awning, a deck chair and a palm ---- */
  plane(mTile, 0, 0, (BACK + BZ) / 2, GX * 2 + 0.6, BACK - BZ, -Math.PI / 2, 0, 6, 2);
  bx(mOut, 0, -0.35, (BACK + BZ) / 2, GX * 2 + 0.8, 0.35, BACK - BZ + 0.1, "#efe8da");
  for (const s of [-1, 1]) bx(mOut, s * (GX + 0.35), 0, (BACK + BZ) / 2, 0.15, 1.1, BACK - BZ, "#efe8da");
  const IRON = "#24242a";
  bx(mOut, 0, 1.05, BZ + 0.05, GX * 2 + 0.7, 0.07, 0.1, IRON);
  bx(mOut, 0, 0.12, BZ + 0.05, GX * 2 + 0.7, 0.05, 0.06, IRON);
  for (let x = -GX; x <= GX + 0.01; x += 0.36) {
    bx(mOut, x, 0.15, BZ + 0.05, 0.035, 0.9, 0.035, IRON);
    if (Math.round(x / 0.36) % 3 === 0) bx(mOut, x, 0.55, BZ + 0.05, 0.18, 0.18, 0.025, IRON, 0, 0, Math.PI / 4);
  }
  bx(mOut, 0, H, (BACK + BZ) / 2, GX * 2 + 1.0, 0.3, BACK - BZ + 0.3, "#efe8da");
  for (let i = 0; i < 24; i++) {
    const x = -GX - 0.3 + (i + 0.5) * ((GX * 2 + 0.6) / 24);
    bx(mOut, x, H - 0.48 - (i % 2) * 0.08, BZ - 0.05, (GX * 2 + 0.6) / 24, 0.5 + (i % 2) * 0.08, 0.04, i % 2 ? "#f2e8d2" : "#e0702e");
  }
  // deck chair: striped canvas on a wood frame
  {
    const x = 2.4, z = -7.2;
    for (const s of [-1, 1]) {
      bx(mOut, x + s * 0.35, 0, z + 0.2, 0.05, 0.9, 0.05, "#c2915f", 0, -0.5);
      bx(mOut, x + s * 0.35, 0, z - 0.3, 0.05, 0.7, 0.05, "#c2915f", 0, 0.6);
    }
    bx(mOut, x, 0.3, z - 0.05, 0.66, 0.04, 1.1, "#e0702e", 0, -0.75);
    for (let i = 0; i < 3; i++) bx(mOut, x - 0.22 + i * 0.22, 0.31, z - 0.05, 0.1, 0.045, 1.1, "#f2e8d2", 0, -0.75);
    cy(mOut, x - 1.0, 0, z, 0.22, 0.22, 0.5, 8, "#efe8da");
    cy(mOut, x - 1.0, 0.5, z, 0.06, 0.05, 0.18, 6, "#ffb43a");
  }
  // potted palm
  {
    const x = -3.4, z = -7.3;
    lathe(mOut, x, 0, z, [[0, 0], [0.32, 0], [0.42, 0.62], [0.46, 0.66], [0, 0.64]], 10, "#c0623f");
    cy(mOut, x, 0.6, z, 0.07, 0.09, 1.4, 5, "#8a6a4e");
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      bx(mOut, x + Math.cos(a) * 0.45, 1.95 - (i % 3) * 0.08, z + Math.sin(a) * 0.45, 0.95, 0.03, 0.26, ["#3f8f4f", "#2f7a45", "#58a95b"][i % 3], -a, 0, -0.45 * (i % 2 ? 1 : 0.6));
    }
  }

  /* ---- shag rug, the sofa, the coffee table ---- */
  plane(mShag, -0.4, 0.02, -1.1, 6.4, 4.6, -Math.PI / 2, 0, 6, 4);
  const SX0 = -0.6, SZ0 = 0.55, SEAT = 0.67;
  const SOFA = "#c65a24", CUSH = "#d26a2c";
  bx(mDark, SX0, 0, SZ0, 4.0, 0.12, 1.2);
  bx(mCord, SX0, 0.12, SZ0, 4.3, 0.3, 1.35, SOFA);
  for (let i = 0; i < 3; i++) {
    const x = SX0 - 1.3 + i * 1.3;
    bx(mCord, x, 0.42, SZ0 - 0.12, 1.27, 0.25, 1.05, CUSH);
    bx(mCord, x, 0.48, SZ0 + 0.47, 1.27, 0.72, 0.32, CUSH, 0, 0.15);
  }
  bx(mCord, SX0, 0.12, SZ0 + 0.62, 4.3, 0.98, 0.14, SOFA);
  for (const s of [-1, 1]) bx(mCord, SX0 + s * 2.05, 0.12, SZ0, 0.3, 0.62, 1.35, SOFA);
  bx(mFab, SX0 - 1.65, SEAT, SZ0 + 0.18, 0.5, 0.45, 0.16, "#7a8a2e", 0, -0.2, 0.15);
  bx(mFab, SX0 + 1.6, SEAT, SZ0 + 0.2, 0.48, 0.45, 0.16, "#e9dcc0", 0, -0.2, -0.2);
  bx(mFab, SX0 + 1.15, SEAT, SZ0 + 0.22, 0.42, 0.4, 0.16, "#7a3b1e", 0, -0.2, 0.1);
  // a crochet throw over the back
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++)
    bx(mFab, SX0 + 1.0 + i * 0.22, 0.86 - j * 0.24, SZ0 + 0.7 + j * 0.03, 0.21, 0.23, 0.04, ["#e0a03a", "#7a8a2e", "#c9602e", "#e9dcc0", "#7a3b1e"][(i + j * 2) % 5]);
  // coffee table
  const CTX = -0.6, CTZ = -1.55, CT = 0.46;
  bx(mTeak, CTX, CT - 0.1, CTZ, 2.3, 0.1, 1.15);
  bx(mTeak, CTX, 0.12, CTZ, 2.0, 0.04, 0.9);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(mTeak, CTX + sx * 1.0, 0, CTZ + sz * 0.45, 0.08, CT - 0.1, 0.08, "#ffffff", 0, sz * 0.08, -sx * 0.08);
  lathe(mPlain, CTX + 0.55, CT, CTZ + 0.1, [[0, 0], [0.12, 0], [0.26, 0.12], [0.27, 0.14], [0, 0.05]], 10, "#d88a2a");
  for (const [dx, dz] of [[0.5, 0.05], [0.62, 0.15], [0.55, 0.2]]) cy(mPlain, CTX + dx, CT + 0.07, CTZ + dz, 0.07, 0.07, 0.1, 6, "#e07a20");
  bx(mPlain, CTX + 0.2, 0.16, CTZ, 0.6, 0.04, 0.8, "#e8dcc4", 0.2);
  bx(mPlain, CTX + 0.25, 0.2, CTZ + 0.02, 0.6, 0.03, 0.8, "#4fa3d9", -0.1);
  cy(mPlain, CTX - 0.85, CT, CTZ + 0.25, 0.16, 0.13, 0.05, 10, "#b0d0c8");

  /* ---- mushroom lamp by the sofa ---- */
  const LP = new THREE.Vector3(-3.3, 0, 0.75);
  cy(mPlain, LP.x, 0, LP.z, 0.32, 0.36, 0.08, 12, "#d8d4cc");
  cy(mPlain, LP.x, 0.08, LP.z, 0.04, 0.04, 1.45, 6, "#d8d4cc");
  const LAMP_Y = 1.45;
  dyn(new THREE.LatheGeometry([[0.48, 0], [0.46, 0.1], [0.35, 0.26], [0.15, 0.36], [0, 0.38]].map(([r, y]) => new THREE.Vector2(r, y)), 14), mShade, root, LP.x, LAMP_Y, LP.z);
  LU.uL0.value.set(LP.x, LAMP_Y - 0.05, LP.z);

  /* ---- swivel lounge chair and ottoman ---- */
  const CHX = 3.2, CHZ = -0.4;
  const chairG = turned(CHX, CHZ, face(CHX, CHZ, -1.4, -4.5), ({ bx: b, cy: c }) => {
    const MU = "#c99a2e";
    c(mPlain, 0, 0, 0, 0.5, 0.55, 0.06, 12, "#2a2a2e");
    c(mPlain, 0, 0.06, 0, 0.06, 0.06, 0.3, 6, "#9a9ea8");
    b(mTeak, 0, 0.36, 0.05, 1.05, 0.1, 1.0);
    b(mCord, 0, 0.46, 0.08, 0.95, 0.18, 0.9, MU);
    b(mTeak, 0, 0.42, -0.5, 1.05, 1.1, 0.1, "#ffffff", 0, -0.32);
    b(mCord, 0, 0.5, -0.4, 0.95, 0.95, 0.16, MU, 0, -0.32);
    for (const s of [-1, 1]) b(mTeak, s * 0.55, 0.5, 0.0, 0.08, 0.35, 0.9);
    c(mPlain, 0, 0, 1.15, 0.28, 0.32, 0.06, 10, "#2a2a2e");
    c(mPlain, 0, 0.06, 1.15, 0.05, 0.05, 0.2, 6, "#9a9ea8");
    b(mTeak, 0, 0.26, 1.15, 0.75, 0.08, 0.6);
    b(mCord, 0, 0.34, 1.15, 0.68, 0.14, 0.54, MU);
  });
  const ottomanTop = chairG.localToWorld(new THREE.Vector3(0, 0.48, 1.15));

  /* ---- floor pouf ---- */
  const PF = new THREE.Vector3(-3.3, 0.5, 2.5);
  cy(mFab, PF.x, 0, PF.z, 0.48, 0.5, PF.y, 12, "#7a8a2e");
  cy(mFab, PF.x, PF.y - 0.02, PF.z, 0.42, 0.48, 0.04, 12, "#8a9a3a");

  /* ---- teak credenza, the deck, a wall shelf, a crate of records ---- */
  const CRX = 5.85, CRZ = -4.95, CRT = 1.05;
  bx(mTeak, CRX, 0.3, CRZ, 2.45, CRT - 0.3, 0.95);
  bx(mDark, CRX, CRT - 0.04, CRZ, 2.5, 0.05, 1.0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(mTeak, CRX + sx * 1.1, 0, CRZ + sz * 0.38, 0.07, 0.3, 0.07);
  for (const x of [CRX - 0.6, CRX + 0.6]) {
    bx(mWood, x, 0.36, CRZ + 0.48, 1.14, 0.62, 0.03, "#d8a878");
    for (let i = 0; i < 5; i++) bx(mWood, x, 0.4 + i * 0.12, CRZ + 0.5, 1.0, 0.02, 0.01, "#9a6a40");
    bx(mPlain, x + (x < CRX ? 0.45 : -0.45), 0.55, CRZ + 0.51, 0.04, 0.22, 0.03, "#c8a24a");
  }
  const SHY = 3.05;
  bx(mTeak, 5.85, SHY - 0.08, -5.25, 2.5, 0.08, 0.5);
  for (const x of [4.9, 6.8]) bx(mDark, x, SHY - 0.35, -5.4, 0.06, 0.28, 0.2);
  const bookCols = ["#a8352f", "#e0a03a", "#7a8a2e", "#c9602e", "#7a3b1e", "#d8d0bd", "#4a8f8a"];
  for (let i = 0; i < 7; i++) bx(mPlain, 4.75 + i * 0.15, SHY, -5.25, 0.13, 0.5 + (i % 3) * 0.1, 0.4, bookCols[i]);
  lathe(mPlain, 5.75, SHY, -5.25, [[0, 0], [0.15, 0], [0.18, 0.22], [0, 0.22]], 8, "#c0623f");
  for (let i = 0; i < 3; i++) cy(mPlain, 5.7 + i * 0.05, SHY + 0.2, -5.25, 0.06, 0.06, 0.3 + i * 0.08, 6, "#4a8f55");
  // records in a crate
  bx(mWood, 4.85, 0, -3.45, 0.85, 0.55, 0.6, "#b88a58");
  for (let i = 0; i < 9; i++) bx(mPlain, 4.5 + i * 0.085, 0.05, -3.45, 0.04, 0.62, 0.55, ["#e0a03a", "#2e5f8f", "#c9602e", "#1d1b20", "#e9dcc0", "#a8352f", "#7a8a2e", "#4fa3d9", "#7a3b1e"][i]);

  /* ---- walls: sunburst mirror, poster, macramé ---- */
  turned(HX - 0.02, -0.6, -Math.PI / 2, ({ bx: b, cy: c }) => {
    const Y = 3.3;
    c(mPlain, 0, Y, 0.05, 0.38, 0.38, 0.04, 14, "#c8a24a", true);
    c(mOut, 0, Y, 0.08, 0.3, 0.3, 0.02, 14, "#cfe0e8", true);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2, r = i % 2 ? 0.68 : 0.82;
      b(mPlain, Math.cos(a) * (0.38 + r / 2 - 0.02), Y - 0.02 + Math.sin(a) * (0.38 + r / 2 - 0.02), 0.04, r, 0.04, 0.03, "#c8a24a", 0, 0, a);
    }
  });
  plane(mPoster, -HX + 0.02, 3.4, -2.2, 1.0, 1.36, 0, Math.PI / 2);
  for (const [z, y, d, h] of [[-2.2, 4.08, 1.1, 0.06], [-2.2, 2.66, 1.1, 0.06], [-2.75, 2.7, 0.06, 1.42], [-1.65, 2.7, 0.06, 1.42]]) bx(mDark, -HX + 0.04, y, z, 0.05, h, d);
  {
    const x = -3.95, z = -4.6, top = H - 0.26, pot = 3.3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4, ox = Math.cos(a) * 0.2, oz = Math.sin(a) * 0.2;
      const len = top - pot - 0.3;
      bx(mPlain, x + ox / 2, pot + 0.3, z + oz / 2, 0.025, len, 0.025, "#e8dcc4", 0, -oz * 0.5, ox * 0.5);
    }
    cy(mPlain, x, top - 0.1, z, 0.05, 0.05, 0.1, 6, "#c8a24a");
    lathe(mPlain, x, pot, z, [[0, 0], [0.14, 0.02], [0.24, 0.24], [0.25, 0.3], [0, 0.28]], 8, "#e8dcc4");
    for (let i = 0; i < 10; i++) {
      const a = i * 2.2, r = 0.22 + (i % 3) * 0.04;
      bx(mPlain, x + Math.cos(a) * r, pot - 0.25 - (i % 4) * 0.3, z + Math.sin(a) * r, 0.1, 0.55 + (i % 3) * 0.2, 0.05, ["#3f8f4f", "#58a95b"][i % 2], a);
    }
  }
  // a tall plant in the corner by the poster
  {
    const x = -6.5, z = -0.6;
    lathe(mPlain, x, 0, z, [[0, 0], [0.3, 0], [0.38, 0.6], [0.4, 0.64], [0, 0.62]], 10, "#e8dcc4");
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4, hgt = 1.0 + (i % 5) * 0.3, reach = 0.3 + (i % 3) * 0.16;
      R.bat.add(prep(new THREE.SphereGeometry(0.3, 5, 3).scale(1.3, 0.25, 0.7), ["#3f8f4f", "#2f7a45", "#58a95b", "#4a9a55"][i % 4], true), mPlain, x + Math.cos(a) * reach, hgt, z + Math.sin(a) * reach * 0.8, 0, -a, 0.35);
    }
  }

  /* ---- the front wall, behind the opening view: the way in, a wall of shelves, a sideboard with the
     telephone; an electric organ on the left wall and three prints over a radiator on the right ---- */
  const SBX = -5.35, SBZ = 5.12, SBT = 1.12;
  // The camera stands against this wall, in among the shelves, so it is drawn only once that has walked clear.
  const frontWall = new THREE.Group();
  root.add(frontWall);
  {
    const { bx, cy, lathe, bat } = tools(kit.batcher());
    bx(mDark, 0, 0, FRONT - 0.05, HX * 2, 0.28, 0.1);
    // door: frame, panelled leaf with an amber glass light, handle, mat, coats on pegs beside it
    const DX = 4.9, DH = 3.7, DW = 1.75, DZ = FRONT - 0.06;
    for (const s of [-1, 1]) bx(mDark, DX + s * (DW / 2 + 0.09), 0, DZ, 0.18, DH + 0.16, 0.16);
    bx(mDark, DX, DH, DZ, DW, 0.16, 0.16);
    bx(mTeak, DX, 0.02, DZ, DW, DH - 0.02, 0.08, "#ffe2c0");
    bx(mWood, DX, 0.35, DZ - 0.05, 1.25, 1.1, 0.04, "#d8a878");
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) bx(mShade, DX - 0.42 + i * 0.42, 1.85 + j * 0.42, DZ - 0.05, 0.36, 0.36, 0.03);
    cy(mPlain, DX + 0.7, 1.62, DZ - 0.1, 0.07, 0.07, 0.1, 8, "#c8a24a", true);
    bx(mShag, DX, 0, 4.75, 1.7, 0.05, 0.9, "#7a5a34");
    bx(mTeak, 3.05, 2.72, DZ, 1.3, 0.16, 0.06);
    ([[2.6, "#7a3b1e", 1.55], [3.05, "#2e5f8f", 1.3], [3.5, "#e0a03a", 1.1]] as const).forEach(([x, c, h]) => {
      bx(mPlain, x, 2.7, DZ - 0.1, 0.05, 0.05, 0.16, "#c8a24a");
      bx(mFab, x, 2.72 - h, DZ - 0.14, 0.38, h, 0.16, c);
      bx(mFab, x, 2.72 - h * 0.75, DZ - 0.13, 0.52, h * 0.62, 0.12, c);
    });
    bx(mPlain, 3.75, 1.75, DZ + 0.03, 0.14, 0.2, 0.04, "#f0e6d4");

    // the shelves: uprights, five boards, a cupboard along the foot; books, records, a radio, a globe
    const S0 = -3.3, S1 = 1.7, SZ = 5.24, SD = 0.46, BOARDS = [0.95, 1.75, 2.55, 3.35, 4.15];
    const mid = (S0 + S1) / 2, wide = S1 - S0;
    for (let i = 0; i < 4; i++) bx(mTeak, S0 + (i * wide) / 3, 0, SZ, 0.08, 4.7, SD);
    for (const y of [...BOARDS, 4.7]) bx(mTeak, mid, y - 0.06, SZ, wide, 0.06, SD);
    bx(mTeak, mid, 0.12, SZ, wide, 0.8, SD - 0.04);
    for (let i = 0; i < 6; i++) {
      bx(mWood, S0 + (i + 0.5) * (wide / 6), 0.17, SZ - SD / 2, wide / 6 - 0.07, 0.68, 0.03, "#d8a878");
      cy(mPlain, S0 + (i + (i % 2 ? 0.16 : 0.84)) * (wide / 6), 0.5, SZ - SD / 2 - 0.03, 0.035, 0.035, 0.04, 6, "#c8a24a", true);
    }
    const spines = [...bookCols, "#2e5f8f", "#e9dcc0", "#5a6a34"];
    /** A run of books from x0 to x1, standing on `y`. */
    const books = (x0: number, x1: number, y: number, tall: number, seed: number) => {
      let x = x0;
      for (let i = seed; x < x1 - 0.1; i++) {
        const w = 0.07 + ((i * 7) % 5) * 0.018, h = tall * (0.78 + ((i * 11) % 7) * 0.035);
        bx(mPlain, x + w / 2, y, SZ + 0.03, w - 0.008, h, 0.3 + ((i * 5) % 3) * 0.02, spines[(i * 3 + (i >> 2)) % spines.length]);
        x += w;
      }
    };
    const bay = (i: number) => S0 + (i * wide) / 3 + 0.08;
    books(bay(0), bay(0) + 1.1, 0.95, 0.62, 1);
    books(bay(2), bay(2) + 1.5, 0.95, 0.6, 9);
    books(bay(0) + 0.45, bay(0) + 1.5, 1.75, 0.6, 17);
    books(bay(1), bay(1) + 0.95, 1.75, 0.64, 4);
    books(bay(1) + 0.6, bay(1) + 1.52, 2.55, 0.58, 23);
    books(bay(2), bay(2) + 0.8, 2.55, 0.62, 30);
    books(bay(0), bay(0) + 1.5, 3.35, 0.6, 12);
    books(bay(2) + 0.5, bay(2) + 1.5, 3.35, 0.56, 6);
    // record sleeves, some face out
    for (let i = 0; i < 26; i++) bx(mPlain, bay(1) + 0.03 + i * 0.056, 0.95, SZ, 0.045, 0.66, 0.4, spines[(i * 7 + 2) % spines.length]);
    ([[bay(2) + 1.15, 1.75, "#e0702e", "#f2e8d2"], [bay(0) + 0.35, 2.55, "#2e5f8f", "#e0a03a"], [bay(0) + 1.1, 2.55, "#e9dcc0", "#a8352f"]] as const).forEach(([x, y, a, c]) => {
      bx(mPlain, x, y, SZ - 0.1, 0.64, 0.64, 0.02, a, 0, -0.12);
      cy(mPlain, x, y + 0.33, SZ - 0.13, 0.2, 0.2, 0.02, 12, c, true);
    });
    // radio, globe, vases, a trailing plant, a clock
    bx(mTeak, bay(2) + 0.42, 1.75, SZ - 0.04, 0.72, 0.44, 0.3);
    bx(mFab, bay(2) + 0.32, 1.8, SZ - 0.2, 0.42, 0.34, 0.02, "#d8c49a");
    bx(mDial, bay(2) + 0.65, 2.0, SZ - 0.2, 0.14, 0.1, 0.02);
    cy(mPlain, bay(1) + 1.25, 1.75, SZ, 0.13, 0.17, 0.08, 8, "#6f4c36");
    bat.add(prep(new THREE.SphereGeometry(0.24, 10, 8), "#4f9fb0"), mPlain, bay(1) + 1.25, 2.1, SZ);
    bat.add(prep(new THREE.TorusGeometry(0.27, 0.018, 4, 14).rotateY(0.5), "#c8a24a"), mPlain, bay(1) + 1.25, 2.1, SZ);
    lathe(mPlain, bay(1) + 0.3, 2.55, SZ, [[0, 0], [0.12, 0], [0.19, 0.16], [0.07, 0.38], [0.1, 0.48]], 8, "#d88a2a");
    lathe(mPlain, bay(2) + 1.2, 2.55, SZ, [[0, 0], [0.16, 0], [0.18, 0.2], [0.13, 0.3]], 8, "#4a8f8a");
    cy(mPlain, bay(1) + 0.78, 3.76, SZ - 0.16, 0.3, 0.3, 0.06, 14, "#e0702e", true);
    cy(mPlain, bay(1) + 0.78, 3.76, SZ - 0.2, 0.23, 0.23, 0.03, 14, "#f2e8d2", true);
    bx(mPlain, bay(1) + 0.78, 3.76, SZ - 0.22, 0.025, 0.17, 0.02, "#24242a");
    bx(mPlain, bay(1) + 0.84, 3.75, SZ - 0.22, 0.13, 0.025, 0.02, "#24242a");
    lathe(mPlain, bay(2) + 0.25, 3.35, SZ - 0.04, [[0, 0], [0.13, 0], [0.18, 0.24], [0, 0.22]], 8, "#e8dcc4");
    for (let i = 0; i < 9; i++) bx(mPlain, bay(2) + 0.25 + Math.cos(i * 2.2) * 0.17, 3.2 - (i % 4) * 0.14, SZ - 0.24, 0.12, 0.42, 0.05, ["#3f8f4f", "#58a95b"][i % 2], i * 2.2);
    for (let i = 0; i < 4; i++) bx(mWood, bay(0) + 0.45 + i * 0.02, 4.15 + i * 0.13, SZ, 0.8 - i * 0.05, 0.12, 0.34, spines[(i * 4 + 1) % spines.length], (i % 2) * 0.1);
    bx(mTeak, bay(2) + 0.8, 4.15, SZ, 0.8, 0.4, 0.36, "#d8a878");

    // the sideboard: telephone, a bowl, a table lamp, a picture over it
    bx(mTeak, SBX, 0.28, SBZ, 2.7, SBT - 0.28, 0.66);
    bx(mDark, SBX, SBT - 0.04, SBZ, 2.76, 0.04, 0.7);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(mTeak, SBX + sx * 1.2, 0, SBZ + sz * 0.24, 0.07, 0.28, 0.07);
    for (let i = 0; i < 3; i++) {
      bx(mWood, SBX - 0.88 + i * 0.88, 0.34, SBZ - 0.33, 0.82, 0.64, 0.03, "#d8a878");
      bx(mPlain, SBX - 0.88 + i * 0.88, 0.82, SBZ - 0.36, 0.26, 0.04, 0.03, "#c8a24a");
    }
    bx(mPlain, SBX + 0.95, SBT, SBZ - 0.05, 0.42, 0.14, 0.34, "#c9402e", 0.3);
    bx(mPlain, SBX + 0.95, SBT + 0.18, SBZ - 0.03, 0.52, 0.09, 0.12, "#c9402e", 0.3);
    cy(mPlain, SBX + 0.93, SBT + 0.14, SBZ - 0.13, 0.1, 0.1, 0.02, 10, "#f0e6d4");
    lathe(mPlain, SBX - 0.95, SBT, SBZ, [[0, 0], [0.17, 0], [0.24, 0.2], [0.08, 0.46], [0.05, 0.6]], 10, "#4a8f8a");
    bat.add(prep(new THREE.CylinderGeometry(0.2, 0.36, 0.44, 12, 1, true)), mShade, SBX - 0.95, SBT + 0.78, SBZ);
    const PY = 3.2;
    bx(mDark, SBX, PY - 0.66, FRONT - 0.04, 1.9, 1.32, 0.06);
    bx(mPlain, SBX, PY - 0.58, FRONT - 0.08, 1.74, 1.16, 0.02, "#f0d8a8");
    ([["#e0a03a", 0.5], ["#e0702e", 0.38], ["#a8352f", 0.26], ["#5a2a2a", 0.14]] as const).forEach(([c, r], i) => cy(mPlain, SBX - 0.25, PY + 0.02, FRONT - 0.1 - i * 0.012, r, r, 0.012, 18, c, true));
    bx(mPlain, SBX, PY - 0.58, FRONT - 0.16, 1.74, 0.42, 0.02, "#7a3b1e");
    bat.flush(frontWall);
  }
  // the organ: two manuals, stops, a music stand, a stool
  turned(-HX + 0.55, 3.0, Math.PI / 2, ({ bx: b, cy: c }) => {
    b(mTeak, 0, 0, -0.12, 2.3, 1.05, 0.5);
    for (const s of [-1, 1]) b(mTeak, s * 1.12, 0, 0.12, 0.08, 1.35, 0.95);
    b(mTeak, 0, 1.0, 0.12, 2.2, 0.1, 0.92);
    b(mTeak, 0, 1.1, -0.2, 2.2, 0.52, 0.34);
    b(mDark, 0, 1.62, -0.2, 2.3, 0.05, 0.42);
    b(mDark, 0, 1.67, -0.12, 0.95, 0.5, 0.04, "#ffffff", 0, -0.25);
    b(mPlain, -0.18, 1.69, -0.08, 0.34, 0.42, 0.02, "#f4eee0", 0, -0.25);
    b(mPlain, 0.18, 1.69, -0.08, 0.34, 0.42, 0.02, "#e8e0cc", 0, -0.25);
    for (const [y, z] of [[1.1, 0.42], [1.24, 0.16]]) {
      b(mPlain, 0, y, z, 1.76, 0.05, 0.24, "#f4eee0");
      for (let i = 0; i < 25; i++) if (![2, 6].includes(i % 7)) b(mPlain, -0.82 + i * 0.07, y + 0.05, z - 0.05, 0.035, 0.03, 0.13, "#1d1b20");
      for (let i = 1; i < 25; i++) b(mPlain, -0.88 + i * 0.07, y + 0.005, z + 0.115, 0.008, 0.047, 0.012, "#8d8678");
    }
    for (let i = 0; i < 12; i++) b(mPlain, -0.82 + i * 0.15, 1.42, -0.01, 0.09, 0.12, 0.04, ["#e0702e", "#f0e6d4", "#e0a03a", "#a8352f"][i >> 2 & 3]);
    for (let i = 0; i < 9; i++) b(mDark, -0.6 + i * 0.15, 0.06, 0.4, 0.09, 0.05, 0.62);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(mTeak, sx * 0.5, 0, 1.2 + sz * 0.16, 0.07, 0.62, 0.07);
    b(mCord, 0, 0.62, 1.2, 1.2, 0.14, 0.46, "#a8352f");
    c(mPlain, 0.95, 1.67, -0.2, 0.09, 0.07, 0.16, 8, "#e0a03a");
  });
  // the radiator, with three prints above it
  turned(HX - 0.16, 2.9, -Math.PI / 2, ({ bx: b }) => {
    for (let i = 0; i < 15; i++) b(mPlain, -1.05 + i * 0.15, 0.22, 0, 0.11, 1.0, 0.2, "#f0e6d4");
    b(mPlain, 0, 0.3, 0, 2.2, 0.08, 0.1, "#e0d6c4");
    b(mTeak, 0, 1.34, 0.04, 2.5, 0.07, 0.4);
    ([["#e0a03a", "#7a3b1e"], ["#4a8f8a", "#f2e8d2"], ["#c9402e", "#e0a03a"]] as const).forEach(([a, c], i) => {
      const x = -1.05 + i * 1.05;
      b(mDark, x, 2.35, -0.1, 0.9, 1.2, 0.05);
      b(mPlain, x, 2.42, -0.07, 0.76, 1.06, 0.02, "#f2e8d2");
      for (let j = 0; j < 3; j++) b(mPlain, x - 0.16 + j * 0.16, 2.6 + ((i + j) % 3) * 0.1, -0.05 + j * 0.004, 0.26, 0.42, 0.02, j % 2 ? c : a, 0, 0, (i - 1) * 0.3);
    });
  });

  /* ---- floor speakers, one each side, turned to the sofa ---- */
  const cones: THREE.Object3D[] = [];
  for (const [x, z] of [[-6.55, -3.1], [6.55, -2.7]]) {
    turned(x, z, face(x, z, SX0, SZ0 - 1), ({ bx: b, cy: c }, g) => {
      b(mTeak, 0, 0, 0, 0.95, 0.12, 0.7, "#6f4c36");
      b(mTeak, 0, 0.12, 0, 0.9, 1.6, 0.68);
      b(mPlain, 0, 0.18, 0.345, 0.8, 1.48, 0.02, "#2a211a");
      c(mPlain, 0, 1.4, 0.36, 0.1, 0.1, 0.03, 10, "#c8c4bc", true);
      c(mPlain, 0, 1.4, 0.375, 0.05, 0.05, 0.02, 8, "#1c1c22", true);
      c(mPlain, -0.2, 1.4, 0.36, 0.06, 0.06, 0.02, 8, "#8f8a80", true);
      const w = new THREE.Group();
      w.position.set(0, 0.75, 0.36);
      w.userData.rest = 0.36;
      g.add(w);
      dyn(new THREE.CylinderGeometry(0.33, 0.12, 0.1, 14, 1, true).rotateX(Math.PI / 2), mDouble, w, 0, 0, 0, "#3a3430");
      dyn(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 8).rotateX(Math.PI / 2), mPlain, w, 0, 0, 0.02, "#5a5248");
      cones.push(w);
    });
  }

  /* ---- the cassette deck on the credenza ---- */
  const deck = new THREE.Group();
  deck.position.set(CRX, CRT + 0.65, CRZ + 0.05);
  root.add(deck);
  const dbat = kit.batcher();
  const dbx = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
    dbat.add(prep(new THREE.BoxGeometry(w, h, d), c), m, x, y, z);
  const dcy = (m: THREE.Material, x: number, y: number, z: number, r: number, h: number, seg: number, c: string) =>
    dbat.add(prep(new THREE.CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2), c), m, x, y, z);
  const SIL = "#c3c6cb";
  dbx(mPlain, 0, 0, 0, 2.3, 1.3, 0.85, SIL);
  dbx(mTeak, -1.18, 0, 0, 0.08, 1.34, 0.88, "#ffffff");
  dbx(mTeak, 1.18, 0, 0, 0.08, 1.34, 0.88, "#ffffff");
  dbx(mPlain, 0, 0.66, 0, 2.3, 0.02, 0.85, "#9a9da3");
  // left: tuner window and dial; right: two knobs
  dbx(mPlain, -0.85, 0.3, 0.43, 0.5, 0.22, 0.02, "#0b0a08");
  dbx(mDial, -0.85, 0.3, 0.442, 0.44, 0.15, 0.005, "#ffffff");
  dcy(mPlain, -0.85, -0.2, 0.46, 0.17, 0.08, 14, "#9a9da3");
  dcy(mPlain, -0.85, -0.2, 0.5, 0.12, 0.02, 10, "#d8dadf");
  for (const y of [0.25, -0.2]) {
    dcy(mPlain, 0.85, y, 0.46, 0.14, 0.08, 12, "#9a9da3");
    dcy(mPlain, 0.85, y, 0.5, 0.1, 0.02, 10, "#d8dadf");
  }
  // centre column: panel around the cassette well
  dbx(mPlain, 0, 0.47, 0.425, 1.1, 0.36, 0.05, "#2b2e34");
  dbx(mPlain, 0, -0.52, 0.425, 1.1, 0.26, 0.05, "#2b2e34");
  dbx(mPlain, -0.54, -0.05, 0.425, 0.06, 0.68, 0.05, "#2b2e34");
  dbx(mPlain, 0.54, -0.05, 0.425, 0.06, 0.68, 0.05, "#2b2e34");
  dbx(mPlain, 0, -0.05, 0.35, 1.02, 0.7, 0.04, "#08090b");
  dbx(mPlain, 0, 0.47, 0.452, 0.96, 0.2, 0.01, "#07120b");
  dbat.flush(deck);
  const meters: THREE.Mesh[] = [];
  const meterMats: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    const m = led("#1d2a1f");
    meterMats.push(m);
    meters.push(dyn(new THREE.BoxGeometry(0.095, 0.1, 0.01), m, deck, -0.42 + i * 0.12, 0.47, 0.46));
  }
  dyn(new THREE.BoxGeometry(0.07, 0.07, 0.01), mLedBoom, deck, -0.45, -0.35, 0.455);
  const keyDefs: [number, string][] = [[-0.4, "#7a2a2a"], [-0.2, "#9a9da3"], [0, "#d8dadf"], [0.2, "#9a9da3"], [0.4, "#9a9da3"]];
  const keys = keyDefs.map(([x, c]) => {
    const k = dyn(new THREE.BoxGeometry(0.15, 0.12, 0.07), mPlain, deck, x, -0.55, 0.47, c);
    k.userData.rest = k.position.z;
    return k;
  });
  const glass = dyn(new THREE.PlaneGeometry(1.02, 0.7), mGlass, deck, 0, -0.05, 0.462);
  glass.renderOrder = 3;
  deck.updateMatrixWorld(true);
  const wellW = deck.localToWorld(new THREE.Vector3(0, -0.05, 0.405));

  /* ---- console television in the corner, lava lamp on top ---- */
  const TVX = -5.55, TVZ = -4.35;
  const TV_TOP = 1.5;
  const lava: THREE.Mesh[] = [];
  const tvG = turned(TVX, TVZ, face(TVX, TVZ, SX0, SZ0), ({ bx: b, cy: c, lathe: lt }, g) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(mTeak, sx * 1.05, 0, sz * 0.35, 0.08, 0.36, 0.08, "#ffffff", 0, sz * 0.1, -sx * 0.1);
    b(mTeak, 0, 0.35, 0, 2.5, TV_TOP - 0.35, 0.95);
    b(mDark, 0, TV_TOP - 0.03, 0, 2.56, 0.05, 1.0);
    b(mPlain, -0.35, 0.45, 0.46, 1.5, 0.95, 0.05, "#2a2420");
    b(mPlain, -0.35, 0.5, 0.48, 1.38, 0.85, 0.02, "#101012");
    b(mFab, 0.8, 0.45, 0.47, 0.65, 0.95, 0.03, "#5a4630");
    for (let i = 0; i < 8; i++) b(mPlain, 0.8, 0.5 + i * 0.11, 0.49, 0.6, 0.02, 0.01, "#3a2c1e");
    c(mPlain, 0.62, 1.28, 0.5, 0.06, 0.06, 0.04, 8, "#c8a24a", true);
    c(mPlain, 0.98, 1.28, 0.5, 0.06, 0.06, 0.04, 8, "#c8a24a", true);
    // lava lamp
    lt(mPlain, 0.85, TV_TOP, 0.05, [[0, 0], [0.14, 0], [0.08, 0.18], [0, 0.18]], 8, "#c8a24a");
    lt(mPlain, 0.85, TV_TOP + 0.62, 0.05, [[0, 0], [0.07, 0], [0.04, 0.14], [0, 0.14]], 8, "#c8a24a");
    dyn(new THREE.LatheGeometry([[0.07, 0], [0.11, 0.22], [0.07, 0.44], [0, 0.44]].map(([r, y]) => new THREE.Vector2(r, y)), 10), mLava, g, 0.85, TV_TOP + 0.18, 0.05);
    for (let i = 0; i < 2; i++) lava.push(dyn(new THREE.SphereGeometry(0.045 + i * 0.015, 6, 4), mBlob, g, 0.85, TV_TOP + 0.3, 0.05));
    // a spider plant
    lt(mPlain, -0.75, TV_TOP, 0.1, [[0, 0], [0.16, 0], [0.19, 0.22], [0, 0.22]], 8, "#e8dcc4");
    for (let i = 0; i < 8; i++) {
      const a = i * 0.8;
      b(mPlain, -0.75 + Math.cos(a) * 0.15, TV_TOP + 0.2, 0.1 + Math.sin(a) * 0.15, 0.03, 0.5, 0.06, i % 2 ? "#9ad07a" : "#5aa060", -a, Math.sin(a) * 0.6, -Math.cos(a) * 0.6);
    }
  });
  dyn(new THREE.PlaneGeometry(1.3, 0.8), mTv, tvG, -0.35, 0.92, 0.495);
  const tvLight = tvG.localToWorld(new THREE.Vector3(-0.35, 0.95, 1.1));
  const tvFace = tvG.localToWorld(new THREE.Vector3(-0.35, 0.92, 0.5));
  const tvTop = tvG.localToWorld(new THREE.Vector3(0.05, TV_TOP + TD / 2, 0.05));
  const lavaW = tvG.localToWorld(new THREE.Vector3(0.85, TV_TOP + 0.4, 0.3));
  LU.uL1.value.copy(lavaW);
  LU.uL2.value.copy(tvLight);

  /* ---- light through the glass, and soft glows (billboards) ---- */
  const patch = dyn(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mPatch, root, 0, 0.035, 0);
  const billboards: THREE.Mesh[] = [];
  const halo = (m: THREE.Material, p: THREE.Vector3, r: number) => {
    const h = dyn(new THREE.PlaneGeometry(r * 2, r * 2), m, root, p.x, p.y, p.z);
    billboards.push(h);
    return h;
  };
  halo(mHaloLamp, new THREE.Vector3(LP.x, LAMP_Y + 0.15, LP.z), 1.1);
  const skyHalo = halo(mHaloSky, new THREE.Vector3(0, 6, -33.5), 2.2);
  skyHalo.renderOrder = 2;
  halo(mHaloLava, lavaW, 0.6);
  halo(mHaloTv, tvLight.clone(), 1.6);
  dyn(new THREE.CircleGeometry(1.4, 16).rotateX(-Math.PI / 2), mPoolLamp, root, LP.x + 0.3, 0.04, LP.z + 0.2);

  const statics = R.bat.flush(root);
  statics.forEach((m) => { m.frustumCulled = false; });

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
  const FL = 0.025 + TD / 2;
  const tvYaw = tvG.rotation.y;
  // x, y (centre), z, yaw
  const HOMES: [number, number, number, number][] = [
    [CTX - 0.5, CT + TD / 2, CTZ - 0.15, 0.4], [CTX + 0.15, CT + TD / 2, CTZ - 0.25, -0.6], [CTX + 0.2, CT + TD * 1.5, CTZ - 0.2, -0.3],
    [-2.6, FL, -3.0, 0.2], [1.7, FL, -0.6, -0.5],
    [SX0 - 1.3, SEAT + TD / 2, SZ0 - 0.2, 0.3], [SX0 + 0.5, SEAT + TD / 2, SZ0 - 0.25, -0.8],
    [6.3, SHY + 0.045, -5.2, 0.1], [6.35, SHY + 0.135, -5.2, -0.12], [6.28, SHY + 0.225, -5.22, 0.2], [6.32, SHY + 0.315, -5.2, -0.05],
    [tvTop.x, tvTop.y, tvTop.z, tvYaw + 0.2],
    [PF.x, PF.y + TD / 2, PF.z, 0.5],
    [ottomanTop.x, ottomanTop.y + TD / 2, ottomanTop.z, chairG.rotation.y - 0.3],
  ];
  const tapes: Tape[] = TAPE_SOUNDS.map((snd, i) => {
    const info = INFO[snd.id] ?? { title: snd.id, paper: "#d9cfe0", ink: "#7c2d63" };
    const shell = SHELLS[i % SHELLS.length];
    const g = new THREE.Group();
    const body = new THREE.Mesh(tapeBody, mk({ map: tPlain, tint: shell, gain: 1.1 }));
    const label = mk({ map: labelTex(i, info.paper, info.ink, shell), gain: 1.3 });
    const faceM = new THREE.Mesh(tapeFace, label);
    faceM.position.z = TD / 2 + 0.002;
    g.add(body, faceM);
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
    } else {
      t.tp.copy(wellW);
      t.tq.copy(DECK_Q);
    }
    t.ts = 1;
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
  /** A rectangle turned by `yaw` about its centre. */
  const turnedRect = (cx: number, cz: number, yaw: number, hw: number, hd: number, y: number): Surface => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const loc = (x: number, z: number): [number, number] => { const dx = x - cx, dz = z - cz; return [dx * c - dz * s, dx * s + dz * c]; };
    return {
      y,
      on: (x, z) => { const [u, v] = loc(x, z); return Math.abs(u) <= hw && Math.abs(v) <= hd; },
      fit: (x, z) => {
        let [u, v] = loc(x, z);
        u = clamp(u, -Math.max(0, hw - 0.3), Math.max(0, hw - 0.3));
        v = clamp(v, -Math.max(0, hd - 0.2), Math.max(0, hd - 0.2));
        return [cx + u * c + v * s, cz - u * s + v * c];
      },
    };
  };
  const SOFA_R = { x0: SX0 - 2.25, x1: SX0 + 2.25, z0: SZ0 - 0.72, z1: SZ0 + 0.72 };
  const inSofa = (x: number, z: number) => x > SOFA_R.x0 && x < SOFA_R.x1 && z > SOFA_R.z0 && z < SOFA_R.z1;
  const floor = rect(-HX + 0.5, HX - 0.5, BACK + 0.5, FRONT - 0.5, 0.025);
  const SURFACES: Surface[] = [
    {
      y: 0.025,
      on: (x, z) => floor.on(x, z) && !inSofa(x, z),
      fit: (x, z) => {
        [x, z] = floor.fit(x, z);
        if (!inSofa(x, z)) return [x, z];
        return z < SZ0 ? [x, SOFA_R.z0 - 0.35] : [x, SOFA_R.z1 + 0.35];
      },
    },
    rect(CTX - 1.15, CTX + 1.15, CTZ - 0.57, CTZ + 0.57, CT),
    rect(SX0 - 1.95, SX0 + 1.95, SZ0 - 0.65, SZ0 + 0.25, SEAT),
    rect(4.65, 7.05, -5.5, -5.0, SHY),
    rect(SBX - 1.35, SBX + 1.35, SBZ - 0.33, SBZ + 0.33, SBT),
    turnedRect(TVX, TVZ, tvYaw, 1.28, 0.5, TV_TOP),
    { y: PF.y, on: (x, z) => Math.hypot(x - PF.x, z - PF.z) < 0.48, fit: () => [PF.x, PF.z] },
    turnedRect(ottomanTop.x, ottomanTop.z, chairG.rotation.y, 0.38, 0.3, ottomanTop.y),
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
      // Pointer on a wall, the glass or the ceiling: drop straight down from where the tape was carried.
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
  const overDeck = () => hitBox(deck, 1.2, 0.65, 0.45) < Infinity;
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
        tapes[grab.i].state = "lift";
      }
      if (grab.lifted) {
        const t = tapes[grab.i];
        cam.getWorldDirection(nrm).negate();
        // Carried across a plane through the deck; turned away from it, one a few steps ahead.
        if (tmp.subVectors(cam.position, wellW).dot(nrm) > 1.5) tmp.copy(wellW);
        else tmp.copy(cam.position).addScaledVector(nrm, -4);
        plane3.setFromNormalAndCoplanarPoint(nrm, tmp);
        if (ray.intersectPlane(plane3, tmp)) {
          t.target.set(clamp(tmp.x, -HX + 0.6, HX - 0.6), clamp(tmp.y, 0.4, H - 0.8), clamp(tmp.z, BACK + 0.4, FRONT - 0.5));
          dropOn = t.target.distanceTo(wellW) < 0.95;
        }
      }
      return;
    }
    hoverTape = pickTape();
    hoverDeck = hoverTape < 0 && overDeck();
  };

  /* ---- the day outside ---- */
  const VIEW_Z = -33.9, YH = 3.2;
  const sky = { p: 0.5, e: 0, body: new THREE.Vector3(0, 6, VIEW_Z) };
  /** Sun position in the day (0 midnight, 0.25 sunrise, 0.75 sunset) for a point `u` on the clock,
   *  where the sun is up for SUNUP of it. */
  const sunPhase = (u: number) => {
    u = ((u % 1) + 1) % 1;
    return u < SUNUP ? 0.25 + (0.5 * u) / SUNUP : 0.75 + (0.5 * (u - SUNUP)) / (1 - SUNUP);
  };
  /** Clock position: the scene's own time since it opened, plus half a day for each time the sky egg was fired. */
  let skip = 0, tSkip = -99, t0 = -1;
  const SKIP_T = 3.5;
  const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const clockAt = (t: number) => {
    if (t0 < 0) t0 = t;
    const s = t - t0;
    if (tSkip > -99 && s - tSkip >= SKIP_T) { skip += 0.5; tSkip = -99; }
    return DAY0 + s / DAY + skip + (tSkip > -99 ? 0.5 * smooth(0, 1, (s - tSkip) / SKIP_T) : 0);
  };
  const N_AMB = new THREE.Color(0.2, 0.22, 0.38), D_AMB = new THREE.Color(0.86, 0.8, 0.7), T_AMB = new THREE.Color(0.72, 0.48, 0.4);
  const SUN_C = new THREE.Color(0.7, 0.62, 0.48), SET_C = new THREE.Color(0.65, 0.3, 0.12), MOON_C = new THREE.Color(0.1, 0.14, 0.3);
  const ldir = new THREE.Vector3(), tmpC = new THREE.Color();

  /* ---- eggs ---- */
  let tLamp = -99, tTv = -99;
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
  let lastTv = -1;
  let lastT = -1, still = 0, lampOn = 0, dayK = 1;
  const qFace = new THREE.Quaternion(), qTilt = Qx(-0.3);
  const vuOn = ["#6bff8c", "#6bff8c", "#6bff8c", "#6bff8c", "#b7ff5a", "#ffc23a", "#ffc23a", "#ff4a3a"];
  const vuOff = "#1d2a1f";
  const vuState: boolean[] = new Array(8).fill(false);
  const CAM = new THREE.Vector3(0.3, 3.7, 5.25);
  const WALK = 8.6; // how far it goes when turned right round
  let sx = 0, sy = 0;

  return {
    scene,
    cam,
    fog: [80, 160],
    fov: [52, 86],
    limits: { pitch: [-0.22, 0.3], zoom: [0.8, 1.8] },
    standing: true,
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
      { id: "room-lamp", r: 38, at: (v: V3) => { v.set(LP.x, LAMP_Y + 0.2, LP.z); }, fire: (t) => { tLamp = t; } },
      { id: "room-console", r: 30, at: (v: V3) => { v.copy(tvFace); }, fire: (t) => { tTv = t; } },
      { id: "room-moon", r: 30, at: (v: V3) => { v.copy(sky.body); }, fire: (t) => { if (tSkip <= -99 && t0 >= 0) tSkip = t - t0; } },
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

      // camera: standing behind the sofa, a slow drift with the pointer
      const f = 1 - Math.exp(-rdt * 0.9);
      sx += (view.px - sx) * f;
      sy += (view.py - sy) * f;
      // A tall frame looks at the sofa and the deck; a wide one takes in the whole glass wall.
      const tall = cam.aspect < 1;
      cam.position.set(CAM.x + Math.sin(t * 0.07) * 0.05 + sx * 0.5, CAM.y - sy * 0.15, CAM.z);
      cam.lookAt((tall ? 1.6 : 0.2) + sx * 0.8, (tall ? -0.9 : 1.55) - sy * 0.6, BACK);
      kit.look(cam);
      // It stands against the front wall, so as it turns it walks down the room and looks back across it.
      const walked = (1 - Math.cos(view.yaw)) * 0.5 * WALK;
      cam.position.z -= walked;
      frontWall.visible = walked > 0.5;

      // the sky: where the sun and moon are, and how much day there is
      const clock = clockAt(t);
      sky.p = sunPhase(clock);
      const A = Math.PI * 2 * (sky.p - 0.25);
      const e = Math.sin(A);
      sky.e = e;
      mView.uniforms.uP.value = sky.p;
      mView.uniforms.uTime.value = t;
      const day = smooth(-0.18, 0.28, e), tw = Math.exp((-e * e) / 0.035);
      dayK = day;
      const up = e > 0 ? 1 : -1;
      const bx0 = -12 * Math.cos(A) * up, by0 = YH + 5.2 * Math.abs(e);
      sky.body.set(bx0, by0, VIEW_Z);
      skyHalo.position.copy(sky.body);
      const vis = smooth(YH - 0.3, YH + 0.6, by0);
      mHaloSky.uniforms.uTint.value.set(e > 0 ? (tw > 0.4 ? "#ff9a58" : "#ffe0a8") : "#9db6ff");
      mHaloSky.uniforms.uAlpha.value = vis * (e > 0 ? 0.28 + 0.3 * tw : 0.18) * (1 + 0.6 * pulse(t - t0 - tSkip, SKIP_T));

      // room light follows the sky
      LU.uAmb.value.copy(N_AMB).lerp(D_AMB, day).lerp(T_AMB, tw * 0.45);
      ldir.set(-bx0 / 20, -(0.18 + Math.abs(e) * 1.1), 1).normalize();
      LU.uSunDir.value.copy(ldir);
      const sunK = e > 0 ? smooth(-0.02, 0.3, e) : 0, moonK = e < 0 ? smooth(0, 0.3, -e) : 0;
      LU.uSunCol.value.copy(SUN_C).multiplyScalar(sunK).lerp(SET_C, tw * (e > 0 ? 0.8 : 0)).add(tmpC.copy(MOON_C).multiplyScalar(moonK));
      // the doors' panes of light on the floor
      const run = clamp((GT * ldir.z) / Math.max(0.15, -ldir.y), 1.5, 9.5);
      const skew = (GT * ldir.x) / Math.max(0.15, -ldir.y);
      patch.position.set(skew / 2, 0.035, BACK + run / 2);
      patch.scale.set(GX * 2, 1, run);
      patch.rotation.y = Math.atan2(ldir.x, ldir.z) * 0.6;
      mPatch.uniforms.uTint.value.set(e > 0 ? (tw > 0.45 ? "#ff9a58" : "#ffe2b0") : "#6f8fd8");
      mPatch.uniforms.uAlpha.value = vis * (e > 0 ? 0.2 + 0.12 * sunK : 0.14 * moonK);

      // the lamp comes on as the light goes
      const want = 1 - smooth(-0.02, 0.22, e);
      lampOn += (want - lampOn) * (1 - Math.exp(-rdt * 1.5));
      const k = Math.max(0.04, lampOn) * lampFlicker(t);
      LU.uC0.value.copy(LAMP).multiplyScalar(2.2 * k);
      mShade.uniforms.uGain.value = 0.55 + 0.7 * k;
      mHaloLamp.uniforms.uAlpha.value = 0.3 * k;
      mPoolLamp.uniforms.uAlpha.value = 0.3 * k;
      LU.uC1.value.setRGB(1.0, 0.4, 0.15).multiplyScalar(0.7 * (1 - 0.6 * day));
      mHaloLava.uniforms.uAlpha.value = 0.12 * (1 - 0.6 * day);
      LU.uC2.value.set(tvAvg[0], tvAvg[1], tvAvg[2]).multiplyScalar(1.5 * (1 - 0.5 * day));
      for (const b of billboards) b.quaternion.copy(cam.quaternion);
      lava.forEach((m, i) => { m.position.y = TV_TOP + 0.3 + Math.sin(t * (0.6 + i * 0.27) + i * 2) * 0.13; });

      // the television, 10 fps
      const km = Math.floor(t * 10);
      const et = t - tTv;
      const mode = et > 0 && et < 3.2 ? 1 : 0;
      if (km !== lastTv) { lastTv = km; tvDraw(t, mode); }
      mHaloTv.uniforms.uAlpha.value = (0.12 + 0.12 * mode) * (1 - 0.6 * day);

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

      // deck and speakers: level lights, cones, keys, glass
      const raw = spinning ? audio.level() : 0;
      level += (raw - level) * (raw > level ? 0.7 : 0.15);
      cones.forEach((c) => { c.position.z = (c.userData.rest as number) + level * 0.05; c.scale.setScalar(1 + level * 0.06); });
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
      mDial.uniforms.uGain.value = spinning ? 1.4 : 0.9;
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
