/**
 * Mounts Bit on every page once it has booted. Until then, and while the
 * visitor has it turned off, this renders nothing and the pet's code is never
 * fetched.
 */
import { lazy, Suspense } from "react";
import { useBit } from "./store";

const Familiar = lazy(() => import("./Familiar"));

export default function FamiliarHost() {
  if (useBit() !== "on") return null;
  return (
    <Suspense fallback={null}>
      <Familiar />
    </Suspense>
  );
}
