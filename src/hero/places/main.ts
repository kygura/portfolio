/**
 * The darkroom: renders one place and prints it, for scripts/capture-place-prints.ts.
 * Served by the dev server only (scripts/places.html?place=yard&frame=tall); add
 * &raw to see the scene before it is printed, or &colour for the full-colour picture.
 */
import * as THREE from "three";
import { createInkPass } from "../engine/ink-pass";
import { createKit, type PsxKit } from "../engine/psx";
import { buildAscent } from "./ascent";
import { buildRotunda } from "./rotunda";
import { buildStacks } from "./stacks";
import { inColour, type Frame, type Place } from "./stage";
import { buildYard } from "./yard";

const PLACES: Record<string, (kit: PsxKit) => Place> = { yard: buildYard, stacks: buildStacks, rotunda: buildRotunda, ascent: buildAscent };

const q = new URLSearchParams(location.search);
const name = q.get("place") ?? "yard", frame = (q.get("frame") ?? "tall") as Frame;
const w = innerWidth, h = innerHeight;

const canvas = document.querySelector("canvas")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(w, h);

const kit = createKit({ hex: "#bcc77c", deep: "#5d7a3a", fog: "#3b4c4b", zen: "#0f171b" } as Parameters<typeof createKit>[0]);
kit.reseed(name);
inColour(q.has("colour"));
const place = PLACES[name](kit);
const cam = place.cams[frame];
cam.aspect = w / h;
cam.updateProjectionMatrix();
if (q.has("raw") || q.has("colour")) renderer.render(place.scene, cam);
else {
  const ink = createInkPass(renderer);
  ink.resize(Math.round(w * 1.5), Math.round(h * 1.5), w, h);
  ink.setPaper("#ff0000");
  renderer.setRenderTarget(ink.target);
  renderer.render(place.scene, cam);
  ink.print(place.tone, place.tone, 1);
}
document.body.dataset.done = "";
