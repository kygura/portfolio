import { prefetch } from "@/lib/prefetch";
import { stillUrl, type SheetMeta } from "./sheets";

/**
 * Warm the network cache for a scene: its still, the engine chunk (three.js)
 * and the scene's own builder. Nothing is built or drawn, so it is safe to call on
 * hover or focus. Errors are left for the viewer to report.
 */
export function preloadScene(id: SheetMeta["id"], halftone: boolean, accent: string) {
  if (id !== "cipher") {
    new Image().src = stillUrl(id, halftone, accent);
    prefetch(() => import("./engine/hero-engine"));
  }
  prefetch(() => import("./engine/registry").then((r) => r.loadBuilder(id)));
}
