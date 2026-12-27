/**
 * The duotone print: turns a rendered scene into black ink on one flat colour,
 * the theme's. In order: take the
 * brightness and smooth the texture grain off it (edge-keeping, so shapes stay
 * sharp), raise local contrast against a wide blur, then print. Below the low
 * threshold is solid black, above the high one bare colour, and between them
 * round dots on a 45 degree grid that grow with the dark. Edges get a thin line.
 * Noise on the brightness, per dot and in a fine grain, breaks the dots up like rough paper.
 *
 * Thresholds lean on the frame's own average, so a scene that goes dark (a
 * night in Room, the forest in Ruins) keeps its shapes instead of filling in.
 */
import * as THREE from "three";
import type { PrintTone } from "../sheets";
import { HASH } from "./ps1-pass";

const QUAD_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/* Brightness, smoothed by a small Kuwahara filter: of the four 3x3 blocks touching a
   pixel, take the mean of the most even one. Two passes, so no block is summed twice:
   first each block's mean (r) and spread (g), then the choice between four of them. */
const BLOCK_F = `
uniform sampler2D tMap; uniform vec2 uPx; varying vec2 vUv;
float lum(float x, float y){ return dot(texture2D(tMap, vUv + vec2(x, y) * uPx).rgb, vec3(0.299, 0.587, 0.114)); }
void main(){
  vec3 a = vec3(lum(-1.0, -1.0), lum(0.0, -1.0), lum(1.0, -1.0));
  vec3 b = vec3(lum(-1.0, 0.0), lum(0.0, 0.0), lum(1.0, 0.0));
  vec3 c = vec3(lum(-1.0, 1.0), lum(0.0, 1.0), lum(1.0, 1.0));
  float m = dot(a + b + c, vec3(1.0)) / 9.0;
  float v = (dot(a, a) + dot(b, b) + dot(c, c)) / 9.0 - m * m;
  gl_FragColor = vec4(m, sqrt(max(v, 0.0)) * 2.0, 0.0, 1.0);
}`;
const LUM_F = `
uniform sampler2D tMap; uniform vec2 uPx; varying vec2 vUv;
void main(){
  vec2 a = texture2D(tMap, vUv + vec2(-1.0, -1.0) * uPx).rg, b = texture2D(tMap, vUv + vec2(1.0, -1.0) * uPx).rg;
  vec2 c = texture2D(tMap, vUv + vec2(-1.0, 1.0) * uPx).rg, d = texture2D(tMap, vUv + uPx).rg;
  vec2 p = b.g < a.g ? b : a, q = d.g < c.g ? d : c;
  gl_FragColor = vec4(vec3(q.g < p.g ? q.r : p.r), 1.0);
}`;

const BLUR_F = `
uniform sampler2D tMap; uniform vec2 uStep; varying vec2 vUv;
void main(){
  float s = 0.0, w = 0.0;
  for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) / 10.0); s += texture2D(tMap, vUv + uStep * float(i)).r * k; w += k; }
  gl_FragColor = vec4(vec3(s / w), 1.0);
}`;

/* Everything the print needs that does not depend on the canvas, worked out at the
   scene's own size: r is brightness with its local contrast raised, g the edge strength.
   It keeps the full-size pass below to two reads a pixel, which is what phones need. */
const TONE_F = `
uniform sampler2D tLum; uniform sampler2D tWide; uniform vec2 uPx;
uniform float uSplit; uniform vec4 uToneA; uniform vec4 uToneB; uniform float uInvA; uniform float uInvB;
varying vec2 vUv;
float raw(float x, float y){ return texture2D(tLum, vUv + vec2(x, y) * uPx * 0.9).r; }
void main(){
  bool next = vUv.x < uSplit;
  float local = next ? uToneA.w : uToneB.w, inv = next ? uInvA : uInvB;
  float l = texture2D(tLum, vUv).r, w = texture2D(tWide, vUv).r;
  l = mix(l, 1.0 - l, inv); w = mix(w, 1.0 - w, inv);
  float a = raw(-1.0, 1.0), b = raw(0.0, 1.0), c = raw(1.0, 1.0), d = raw(-1.0, 0.0), f = raw(1.0, 0.0);
  float h = raw(-1.0, -1.0), i = raw(0.0, -1.0), j = raw(1.0, -1.0);
  float edge = length(vec2(c + 2.0 * f + j - a - 2.0 * d - h, a + 2.0 * b + c - h - 2.0 * i - j));
  gl_FragColor = vec4(clamp(l + (l - w) * local, 0.0, 1.0), min(edge, 1.0), 0.0, 1.0);
}`;

/* The frame's average is worked out once per corner, not per pixel. */
const INK_V = `
uniform sampler2D tWide; varying vec2 vUv; varying float vMean;
void main(){
  float s = 0.0;
  for (int y = 0; y < 5; y++) for (int x = 0; x < 5; x++) s += texture2D(tWide, vec2(float(x) + 0.5, float(y) + 0.5) / 5.0).r;
  vMean = s / 25.0; vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0);
}`;
const INK_F = `${HASH}
uniform sampler2D tTone; uniform vec3 uPaper; uniform vec2 uSize; uniform float uPitch; uniform float uNoiseA; uniform float uNoiseB;
uniform float uSplit; uniform vec4 uToneA; uniform vec4 uToneB; uniform float uInvA; uniform float uInvB;
varying vec2 vUv; varying float vMean;
void main(){
  bool next = vUv.x < uSplit;
  vec4 T = next ? uToneA : uToneB;
  float noise = next ? uNoiseA : uNoiseB;
  float mean = mix(vMean, 1.0 - vMean, next ? uInvA : uInvB);
  float k = mix(1.0, clamp(mean / 0.42, 0.18, 1.25), T.z);
  float lo = T.x * k, hi = T.y * k;

  vec2 te = texture2D(tTone, vUv).rg;
  float l = te.r;
  float aa = max(fwidth(l), 0.004);
  l += (hash(floor(vUv * uSize / 1.5)) - 0.5) * noise;
  float ink = 1.0 - smoothstep(lo - aa, lo + aa, l);

  // Dots: each reads the tone at its own centre, so it stays round.
  vec2 px = vUv * uSize;
  vec2 g = vec2(px.x + px.y, px.y - px.x) * 0.70710678 / uPitch;
  vec2 cell = floor(g) + 0.5;
  vec2 c = vec2(cell.x - cell.y, cell.x + cell.y) * 0.70710678 * uPitch / uSize;
  float d = clamp((hi - texture2D(tTone, c).r - (hash(cell + 91.0) - 0.5) * noise) / (hi - lo), 0.0, 1.0);
  float r = d < 0.06 ? 0.0 : sqrt(d) * 0.66;
  float soft = 0.75 / uPitch;
  float dot_ = r > 0.0 ? 1.0 - smoothstep(r - soft, r + soft, length(g - cell)) : 0.0;
  ink = max(ink, dot_ * (1.0 - smoothstep(hi - aa, hi + aa, l)));

  // Edge line.
  float et = 0.62 * max(k, 0.35);
  ink = max(ink, smoothstep(et, et * 1.35, te.g));

  gl_FragColor = vec4(mix(uPaper, vec3(0.0431), ink), 1.0);
}`;

const DEFAULT: Required<PrintTone> = { lo: 0.35, hi: 0.65, auto: 0.7, local: 0.55, noise: 0.2, invert: false };

export function createInkPass(renderer: THREE.WebGLRenderer) {
  const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false };
  const flat = { ...opt, depthBuffer: false };
  /** The scene is drawn here. */
  const target = new THREE.WebGLRenderTarget(2, 2, { ...opt, depthBuffer: true });
  const block = new THREE.WebGLRenderTarget(2, 2, flat);
  const lum = new THREE.WebGLRenderTarget(2, 2, flat);
  const wideA = new THREE.WebGLRenderTarget(2, 2, flat);
  const wideB = new THREE.WebGLRenderTarget(2, 2, flat);
  const tone = new THREE.WebGLRenderTarget(2, 2, flat);
  const mat = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, vertexShader = QUAD_V) =>
    new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader, fragmentShader, uniforms });
  const px = new THREE.Vector2(), size = new THREE.Vector2();
  const blockMat = mat(BLOCK_F, { tMap: { value: target.texture }, uPx: { value: px } });
  const lumMat = mat(LUM_F, { tMap: { value: block.texture }, uPx: { value: px } });
  const blurMat = mat(BLUR_F, { tMap: { value: null }, uStep: { value: new THREE.Vector2() } });
  // Shared by the tone and ink passes.
  const print = { uSplit: { value: 2 }, uToneA: { value: new THREE.Vector4() }, uToneB: { value: new THREE.Vector4() }, uInvA: { value: 0 }, uInvB: { value: 0 }, uNoiseA: { value: 0 }, uNoiseB: { value: 0 } };
  const toneMat = mat(TONE_F, { tLum: { value: lum.texture }, tWide: { value: wideA.texture }, uPx: { value: px }, ...print });
  const inkMat = mat(INK_F, { tTone: { value: tone.texture }, tWide: { value: wideA.texture }, uSize: { value: size }, uPitch: { value: 6 }, uPaper: { value: new THREE.Color() }, ...print }, INK_V);
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), inkMat as THREE.Material);
  quad.frustumCulled = false;
  scene.add(quad);
  const run = (m: THREE.Material, to: THREE.WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(to);
    renderer.render(scene, cam);
  };
  const setTone = (side: "A" | "B", p?: PrintTone) => {
    const t = { ...DEFAULT, ...p };
    print[`uTone${side}`].value.set(t.lo, t.hi, t.auto, t.local);
    print[`uInv${side}`].value = t.invert ? 1 : 0;
    print[`uNoise${side}`].value = t.noise;
  };
  return {
    target,
    setPaper(hex: string) {
      inkMat.uniforms.uPaper.value.set(hex);
    },
    /** `w`×`h`: the scene's own resolution. `cssW`×`cssH`: the stage, which the dot grid is measured on. */
    resize(w: number, h: number, cssW: number, cssH: number) {
      target.setSize(w, h);
      block.setSize(w, h);
      lum.setSize(w, h);
      tone.setSize(w, h);
      const ww = Math.max(16, Math.round(w / 8)), wh = Math.max(16, Math.round(h / 8));
      wideA.setSize(ww, wh);
      wideB.setSize(ww, wh);
      px.set(1 / w, 1 / h);
      size.set(cssW, cssH);
      inkMat.uniforms.uPitch.value = Math.max(4.6, Math.min(9, cssW * 0.0057));
    },
    /** Prints `target` to the canvas. Left of `split` (0 to 1) is `next`, right of it `prev`. */
    print(next: PrintTone | undefined, prev: PrintTone | undefined, split: number) {
      setTone("A", next);
      setTone("B", prev);
      print.uSplit.value = split >= 1 ? 2 : split;
      run(blockMat, block);
      run(lumMat, lum);
      blurMat.uniforms.tMap.value = lum.texture;
      blurMat.uniforms.uStep.value.set(1 / wideA.width, 0);
      run(blurMat, wideB);
      blurMat.uniforms.tMap.value = wideB.texture;
      blurMat.uniforms.uStep.value.set(0, 1 / wideA.height);
      run(blurMat, wideA);
      run(toneMat, tone);
      run(inkMat, null);
    },
    dispose() {
      [target, block, lum, wideA, wideB, tone].forEach((t) => t.dispose());
      [blockMat, lumMat, blurMat, toneMat, inkMat].forEach((m) => m.dispose());
      quad.geometry.dispose();
    },
  };
}
