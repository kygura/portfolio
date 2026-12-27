/**
 * The PS1 look: a low-res frame in hard pixels, cut to 15-bit colour with a
 * fine Bayer dither. The live scenes go through it in full colour, and so do
 * the pages' places when they are photographed, so both sets match.
 */
export const POST_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** A steady random 0 to 1 for a pixel. */
export const HASH = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;
export const POST_F = `${HASH}
uniform sampler2D tA; uniform sampler2D tB; uniform float uMix; uniform vec2 uLow; uniform float uLevels;
uniform float uDither; uniform float uNoise; uniform float uVig; varying vec2 vUv;
float b2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float b4(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a); }
void main(){
  vec2 px = floor(vUv * uLow);
  vec2 uv = (px + 0.5) / uLow;
  vec3 c = texture2D(tA, uv).rgb;
  if (uMix < 1.0) {
    vec2 blk = floor(px / 3.0);
    float n = fract(sin(dot(blk, vec2(12.9898, 78.233))) * 43758.5453);
    float th = mix(b4(blk), n, 0.55);
    c = mix(texture2D(tB, uv).rgb, c, step(th, uMix * 1.02 - 0.01));
  }
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * uVig;
  c = floor(c * uLevels + 0.5 + (b4(px) - 0.5) * uDither + (hash(px) - 0.5) * uNoise) / uLevels;
  gl_FragColor = vec4(c, 1.0);
}`;

/** CSS px to each pixel of the low-res frame. */
export const PS1_PIXEL = 3.6;
/** What a full PS1 scene passes in; a `soft` one goes easier. `dither` and `noise` are in colour steps:
 *  the even Bayer pattern, and a film grain over it. */
export const PS1_LOOK = { levels: 31, dither: 1, noise: 2, vignette: 0.55 };
