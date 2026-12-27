import { useEffect, useState } from "react";
import { buildPostFromMarkdown } from "../../content/markdown";
import type { Post, PostSummary } from "../../content/posts";
import { prefetch } from "../lib/prefetch";

// Both globs resolve at build time against content/writings/, which
// scripts/build-writings.ts fills from Notion before `vite build`. The manifest
// is tiny and bundled eagerly; each post body becomes its own lazily-loaded
// chunk. A missing manifest (script not run yet) yields an empty list.
const manifestModules = import.meta.glob<PostSummary[]>("../../content/writings/manifest.json", {
  eager: true,
  import: "default",
});
const postLoaders = import.meta.glob<string>("../../content/writings/*.md", {
  query: "?raw",
  import: "default",
});

const clusterModules = import.meta.glob<{ clusters: Cluster[] }>("../../content/writings/clusters.json", {
  eager: true,
  import: "default",
});

/** A thematic cluster of essays, re-formed by Haiku whenever the corpus changes. */
export interface Cluster {
  id: string;
  numeral: string;
  name: string;
  thesis: string;
  slugs: string[];
  /** The essay that represents the cluster, chosen by the clustering. */
  index?: string;
}

// The manifest is already in clustering order: cluster by cluster, each a reading path.
const summaries: PostSummary[] = Object.values(manifestModules)[0] ?? [];
const clusters: Cluster[] = (Object.values(clusterModules)[0]?.clusters ?? []).filter((cluster) =>
  cluster.slugs.some((slug) => summaries.some((post) => post.slug === slug)),
);

interface UsePostsResult {
  posts: PostSummary[];
  clusters: Cluster[];
  loading: boolean;
  error: string | null;
}

interface UsePostResult {
  post: Post | null;
  loading: boolean;
  error: string | null;
}

export const useMarkdownPosts = (): UsePostsResult => ({
  posts: summaries,
  clusters,
  loading: false,
  error: null,
});

/** Essays already read in this visit, and the ones on their way. */
const loaded = new Map<string, Post | null>();
const pending = new Map<string, Promise<Post | null>>();

function loadPost(slug: string, loader: () => Promise<string>): Promise<Post | null> {
  let request = pending.get(slug);
  if (!request) {
    request = loader()
      .then((raw) => {
        const parsed = buildPostFromMarkdown(raw, slug);
        const post = parsed ? { ...parsed.summary, content: parsed.content } : null;
        loaded.set(slug, post);
        return post;
      })
      .finally(() => pending.delete(slug));
    pending.set(slug, request);
  }
  return request;
}

const loaderFor = (slug: string | undefined) => (slug ? postLoaders[`../../content/writings/${slug}.md`] : undefined);

/** Fetches the essay page and one essay ahead of a click. */
export function prefetchPost(slug: string) {
  const loader = loaderFor(slug);
  if (!loader || loaded.has(slug) || pending.has(slug)) return;
  prefetch(() => Promise.all([import("../pages/Post"), loadPost(slug, loader)]));
}

export const useMarkdownPost = (slug: string | undefined): UsePostResult => {
  const loader = loaderFor(slug);
  const [failed, setFailed] = useState<{ slug: string; message: string } | null>(null);
  const [, setArrived] = useState<string | null>(null);

  useEffect(() => {
    if (!slug || !loader || loaded.has(slug)) return;
    let cancelled = false;
    loadPost(slug, loader)
      // This may have joined a prefetch that failed; ask once more for real.
      .catch(() => new Promise((resolve) => setTimeout(resolve)).then(() => loadPost(slug, loader)))
      .then(() => {
        if (!cancelled) setArrived(slug);
      })
      .catch((caughtError: unknown) => {
        if (!cancelled) setFailed({ slug, message: caughtError instanceof Error ? caughtError.message : "Failed to load post" });
      });
    return () => {
      cancelled = true;
    };
  }, [slug, loader]);

  // An essay already fetched is there on the first render, with no loading state in between.
  if (!slug || !loader) return { post: null, loading: false, error: null };
  if (loaded.has(slug)) return { post: loaded.get(slug) ?? null, loading: false, error: null };
  if (failed?.slug === slug) return { post: null, loading: false, error: failed.message };
  return { post: null, loading: true, error: null };
};
