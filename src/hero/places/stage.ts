/**
 * What the four places share. A place is a full three.js scene, one per page
 * (Software, Writings, Artifacts, CV), built from the hero's kit but lit with
 * real lights and shadows: it is only ever photographed
 * (scripts/capture-place-prints.ts), as a print and in full colour, never run on the site, so it can afford them.
 */
import * as THREE from "three";
import type { PrintTone } from "../sheets";
import type { PsxKit } from "../engine/psx";

export type Frame = "tall" | "wide";
export interface Place {
  scene: THREE.Scene;
  /** One camera for the home panel, one for the page head and phones. */
  cams: Record<Frame, THREE.PerspectiveCamera>;
  tone?: PrintTone;
}

export type P3 = [number, number, number];
type Batch = ReturnType<PsxKit["batcher"]>;

let colour = false;
/** Builds the next place in full colour instead of the greys its print is made from. */
export const inColour = (on: boolean) => void (colour = on);
/** A shade for the print, and what the thing looks like in colour. */
export const hue = (print: string, full: string) => (colour ? full : print);
/** How strong a light or a haze is, for the print and in colour. In colour the places are dark, with one bright thing each. */
export const amt = (print: number, full: number) => (colour ? full : print);

export const paint = (color: string, o: Partial<THREE.MeshLambertMaterialParameters> = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
/** Gives off its own light and takes none: windows, lamps, the sun. */
export const glow = (color: string, fog = false) => new THREE.MeshBasicMaterial({ color, fog });

export const camera = (fov: number, from: P3, to: P3) => {
  const c = new THREE.PerspectiveCamera(fov, 1, 0.1, 4000);
  c.position.set(...from);
  c.lookAt(...to);
  return c;
};

/** A directional light with a shadow map fitted to a box `span` wide. */
export const sun = (scene: THREE.Scene, from: P3, to: P3, power: number, span: number, color = "#ffffff") => {
  const l = new THREE.DirectionalLight(color, power);
  l.position.set(...from);
  l.target.position.set(...to);
  l.castShadow = true;
  l.shadow.mapSize.set(4096, 4096);
  const c = l.shadow.camera;
  c.left = c.bottom = -span / 2;
  c.right = c.top = span / 2;
  c.near = 1;
  c.far = l.position.distanceTo(l.target.position) * 2.5;
  l.shadow.normalBias = span / 1500;
  scene.add(l, l.target);
  return l;
};

export const shadows = (scene: THREE.Scene) =>
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !(m.material instanceof THREE.MeshLambertMaterial)) return;
    m.castShadow = m.receiveShadow = true;
  });

export function shapes(kit: PsxKit) {
  const { facet } = kit;
  const block = (w: number, h: number, d: number) => facet(new THREE.BoxGeometry(w, h, d));
  const tube = (r0: number, r1: number, h: number, n = 8) => facet(new THREE.CylinderGeometry(r0, r1, h, n));
  const a = new THREE.Vector3(), z = new THREE.Vector3(), mid = new THREE.Vector3(), m4 = new THREE.Matrix4();
  /** A square bar from p to q. */
  const strut = (p: P3, q: P3, w: number) => {
    a.set(...p);
    z.set(...q);
    const g = block(w, w, a.distanceTo(z));
    m4.lookAt(a, z, Math.abs(z.y - a.y) > a.distanceTo(z) * 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
    mid.addVectors(a, z).multiplyScalar(0.5);
    return g.applyMatrix4(m4).translate(mid.x, mid.y, mid.z);
  };
  /** Someone in a long coat, about 1.8 tall, for scale. */
  const person = (b: Batch, m: THREE.Material, x: number, y: number, z0: number, s = 1, lean = 0) => {
    b.add(facet(new THREE.ConeGeometry(0.42, 1.35, 7).translate(0, 0.72, 0)), m, x, y, z0, lean, 0, 0, s);
    b.add(facet(new THREE.CylinderGeometry(0.17, 0.27, 0.4, 7).translate(0, 1.25, 0)), m, x, y, z0, lean, 0, 0, s);
    b.add(facet(new THREE.IcosahedronGeometry(0.17, 1).translate(0, 1.62, 0)), m, x, y, z0, lean, 0, 0, s);
  };
  return { block, tube, strut, person };
}

const SKY_V = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_F = `uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uSunDir; uniform float uReach; uniform float uHalo; varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 c = mix(uLow, uTop, smoothstep(0.0, uReach, d.y));
  c += vec3(pow(max(dot(d, normalize(uSunDir)), 0.0), 26.0)) * uHalo;
  gl_FragColor = vec4(c, 1.0);
}`;
/** Bright at the horizon, dark overhead, with a halo toward the sun. */
export const sky = (scene: THREE.Scene, low: string, top: string, reach: number, toSun: P3, halo: number) => {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(2500, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, vertexShader: SKY_V, fragmentShader: SKY_F,
      uniforms: { uTop: { value: new THREE.Color(top) }, uLow: { value: new THREE.Color(low) }, uSunDir: { value: new THREE.Vector3(...toSun) }, uReach: { value: reach }, uHalo: { value: halo } },
    }),
  );
  m.renderOrder = -1;
  scene.add(m);
};

/** Light made visible: an open prism of haze from one ring of points to another, fading along its length. */
export const shaft = (scene: THREE.Scene, from: P3[], to: P3[], power: number) => {
  const pos: number[] = [], fade: number[] = [];
  from.forEach((p, i) => {
    const j = (i + 1) % from.length;
    pos.push(...p, ...to[i], ...to[j], ...p, ...to[j], ...from[j]);
    fade.push(1, 0, 0, 1, 0, 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("fade", new THREE.Float32BufferAttribute(fade, 1));
  scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: power } },
    vertexShader: `attribute float fade; varying float vF; void main(){ vF = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uPower; varying float vF; void main(){ gl_FragColor = vec4(vec3(uPower * (0.25 + 0.75 * vF)), 1.0); }`,
  })));
};
