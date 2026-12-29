import type { ShowcaseRepo } from "@/lib/showcase";

/** A project written by hand, for work with no public repo to read from GitHub. */
export interface HandEntry {
  id: string;
  title: string;
  meta: string[];
  description: string;
  topics: string[];
  /** Shown beside the name in the nav menu and the palette, where a repo shows its language. */
  stack: string;
  href: string;
  /** Under public/, landscape 16:10. */
  picture: string;
}

const LAND_COVER: HandEntry = {
  id: "land-cover-reader",
  title: "Land cover reader",
  meta: ["2026", "94.4% test accuracy", "Built with Claude Code"],
  description:
    "Sorts Sentinel-2 satellite photos, each 640 m across, into ten land types in the browser. It got 5,100 of 5,400 test photos right, all from a region outside the training data.",
  topics: ["MobileNetV3-Small", "PyTorch", "ONNX", "EuroSAT"],
  stack: "PyTorch",
  href: "https://land-cover-reader.vercel.app",
  picture: "/projects/land-cover-reader.webp",
};

export type SoftwareItem =
  | { kind: "repo"; id: string; name: string; stack: string | null; topics: string[]; repo: ShowcaseRepo }
  | { kind: "hand"; id: string; name: string; stack: string; topics: string[]; entry: HandEntry };

/** Everything on the software page, in order: the GitHub showcase with the hand-written entry second. */
export function softwareItems(repos: ShowcaseRepo[]): SoftwareItem[] {
  const items: SoftwareItem[] = repos.map((repo) => ({
    kind: "repo",
    id: repo.name,
    name: repo.name,
    stack: repo.language,
    topics: repo.topics,
    repo,
  }));
  const { id, title, stack, topics } = LAND_COVER;
  items.splice(1, 0, { kind: "hand", id, name: title, stack, topics, entry: LAND_COVER });
  return items;
}
