import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  buildEdges,
  buildSkeleton,
  labelsOf,
  labelWidth,
  layoutMap,
  linkingTopics,
  mapHeight,
  neighboursOf,
  toMapPosts,
} from "../../content/meaning-map";
import type { PostSummary } from "../../content/posts";
import type { Cluster } from "../hooks/useMarkdownPosts";
import { clusterInk } from "../theme/ink";

interface MeaningMapProps {
  posts: PostSummary[];
  clusters: Cluster[];
  /** Shown at the top of the side panel, above the clusters. */
  header?: ReactNode;
}

/** A node is half this many px wide: longer reads are bigger, hubs bigger still. */
const halfOf = (minutes: number) => (minutes >= 10 ? 13 : minutes >= 5 ? 10 : 7);
const HUB = 18;
const CENTRE = 21;

type Focus =
  | { kind: "post"; slug: string }
  | { kind: "topic"; name: string }
  | { kind: "cluster"; id: string }
  | null;

/**
 * The writings as a map: every essay is a point, and a line joins two essays
 * that share a topic. Clusters and topics in the side panel light up their
 * essays. Pointing at an essay shows what it is linked to, and why.
 */
const MeaningMap = ({ posts, clusters, header }: MeaningMapProps) => {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(880);
  const [frameHeight, setFrameHeight] = useState(0);
  const [hover, setHover] = useState<Focus>(null);
  const [pinned, setPinned] = useState<Focus>(null);
  const focus = hover ?? pinned;

  // The map is drawn at the real width, so its text never scales down.
  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const measure = () => {
      setWidth((current) => {
        const next = Math.max(280, Math.floor(node.clientWidth / 20) * 20);
        return next === current ? current : next;
      });
      setFrameHeight((current) => {
        const next = Math.floor(node.clientHeight / 20) * 20;
        return next === current ? current : next;
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const nodes = useMemo(() => toMapPosts(posts), [posts]);
  const edges = useMemo(() => buildEdges(nodes), [nodes]);
  const topics = useMemo(() => linkingTopics(nodes), [nodes]);
  // Fill the screen, and grow past it (scrolling) when the essays need more room.
  const height = useMemo(() => Math.max(mapHeight(nodes, width), frameHeight), [nodes, width, frameHeight]);
  // The skeleton is what is drawn at rest, and what shapes the layout.
  // Each cluster's index essay, chosen by the clustering, is the hub it is drawn around.
  const indexes = useMemo(
    () => new Map(clusters.flatMap((cluster) => (cluster.index ? [[cluster.id, cluster.index] as const] : []))),
    [clusters],
  );
  const skeleton = useMemo(() => buildSkeleton(nodes, edges, indexes), [nodes, edges, indexes]);
  const points = useMemo(() => layoutMap(nodes, skeleton.links, { width, height }), [nodes, skeleton, width, height]);
  const hubSlugs = useMemo(() => new Set(skeleton.hubs.values()), [skeleton]);
  const centreHub = skeleton.hubs.get(skeleton.centre);
  const maxBridge = Math.max(1, ...skeleton.links.filter((link) => link.kind === "bridge").map((link) => link.weight));
  const bySlug = useMemo(() => new Map(posts.map((post) => [post.slug, post])), [posts]);

  // Which essays the current focus lights up, and which of them is the source.
  const lit = useMemo(() => {
    if (!focus) return null;
    if (focus.kind === "topic") return new Set(posts.filter((post) => labelsOf(post).includes(focus.name)).map((post) => post.slug));
    if (focus.kind === "cluster") return new Set(posts.filter((post) => post.cluster === focus.id).map((post) => post.slug));
    return new Set([focus.slug, ...neighboursOf(focus.slug, edges).map((neighbour) => neighbour.slug)]);
  }, [focus, posts, edges]);

  const edgeLit = (edge: (typeof edges)[number]) => {
    if (!focus) return false;
    if (focus.kind === "post") return edge.a === focus.slug || edge.b === focus.slug;
    if (focus.kind === "topic") return edge.topics.includes(focus.name);
    return bySlug.get(edge.a)?.cluster === focus.id && bySlug.get(edge.b)?.cluster === focus.id;
  };

  // Each cluster owns an ink, by its place in the index.
  const inkOf = (id: string | undefined) => clusterInk(clusters.findIndex((cluster) => cluster.id === id));

  const toggle = (next: Exclude<Focus, null>) =>
    setPinned((current) => (JSON.stringify(current) === JSON.stringify(next) ? null : next));
  const isPinned = (candidate: Exclude<Focus, null>) => JSON.stringify(pinned) === JSON.stringify(candidate);

  return (
    <section className="mmap" aria-label="Map of the writings">
      <div className="mmap__rail">
        {header}
        <p className="mmap__rail-label" id="mmap-clusters">Clusters</p>
        <ul className="mmap__chips mmap__chips--clusters" aria-labelledby="mmap-clusters">
          {clusters.map((cluster) => {
            const self = { kind: "cluster", id: cluster.id } as const;
            return (
              <li key={cluster.id} data-ink={inkOf(cluster.id)}>
                <button
                  type="button"
                  className="mmap__chip mmap__chip--cluster"
                  aria-pressed={isPinned(self)}
                  onClick={() => toggle(self)}
                  onMouseEnter={() => setHover(self)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(self)}
                  onBlur={() => setHover(null)}
                >
                  <span className="mmap__chip-mark">{cluster.numeral}</span>
                  {cluster.name}
                </button>
              </li>
            );
          })}
        </ul>

        {topics.length > 0 && (
          <>
            <p className="mmap__rail-label" id="mmap-topics">Topics</p>
            <ul className="mmap__chips" aria-labelledby="mmap-topics">
              {topics.map((topic) => {
                const self = { kind: "topic", name: topic.name } as const;
                return (
                  <li key={topic.name}>
                    <button
                      type="button"
                      className="mmap__chip"
                      aria-pressed={isPinned(self)}
                      onClick={() => toggle(self)}
                      onMouseEnter={() => setHover(self)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(self)}
                      onBlur={() => setHover(null)}
                    >
                      {topic.name}
                      <span className="mmap__chip-count">{topic.slugs.length}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <div className="mmap__frame" ref={frame}>
        <svg
          className="mmap__svg"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          data-focused={focus ? "" : undefined}
          role="group"
          aria-label={`${posts.length} essays in ${skeleton.hubs.size} clusters`}
        >
          {/* At rest: one line per essay. Spokes to the hub of its cluster, bridges between hubs. */}
          <g className="mmap__skeleton" aria-hidden="true">
            {skeleton.links.map((link) => {
              const from = points.get(link.a);
              const to = points.get(link.b);
              if (!from || !to) return null;
              return (
                <line
                  key={`${link.a}|${link.b}`}
                  className={link.kind === "bridge" ? "mmap__bridge" : "mmap__spoke"}
                  strokeWidth={link.kind === "bridge" ? 2 + (link.weight / maxBridge) * 2 : 2}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                />
              );
            })}
          </g>

          {/* On focus: every topic link of what is focused, each half in the ink of the essay it reaches.
              All stay in the DOM: removing nodes on blur makes the dialog take focus back. */}
          <g className="mmap__edges" aria-hidden="true">
            {edges.map((edge) => {
              const from = points.get(edge.a);
              const to = points.get(edge.b);
              if (!from || !to) return null;
              const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
              return (
                <g
                  key={`${edge.a}|${edge.b}`}
                  className="mmap__edge"
                  data-lit={edgeLit(edge) ? "" : undefined}
                  strokeWidth={edge.topics.length > 1 ? 5 : 4}
                >
                  {([[from, edge.a], [to, edge.b]] as const).map(([end, slug]) => (
                    <line key={slug} data-ink={inkOf(bySlug.get(slug)?.cluster)} x1={end.x} y1={end.y} x2={mid.x} y2={mid.y} />
                  ))}
                </g>
              );
            })}
          </g>

          {posts.map((post) => {
            const point = points.get(post.slug);
            if (!point) return null;
            const self = { kind: "post", slug: post.slug } as const;
            const isHub = hubSlugs.has(post.slug);
            const isCentre = post.slug === centreHub;
            const half = isCentre ? CENTRE : isHub ? HUB : halfOf(post.readTime);
            // Room for the label: the layout's estimate, with slack for wide letters.
            const room = labelWidth(post.title) + 60;
            return (
              <Link
                key={post.slug}
                to={`/writings/${post.slug}`}
                className="mmap__node"
                data-ink={inkOf(post.cluster)}
                data-lit={lit?.has(post.slug) ? "" : undefined}
                data-source={focus?.kind === "post" && focus.slug === post.slug ? "" : undefined}
                data-hub={isHub ? "" : undefined}
                data-centre={isCentre ? "" : undefined}
                onMouseEnter={() => setHover(self)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(self)}
                onBlur={() => setHover(null)}
              >
                {/* The target covers the node and the label, so the whole entry is easy to hit. */}
                <rect
                  className="mmap__hit"
                  x={point.x - Math.max(44, labelWidth(post.title) / 2)}
                  y={point.y - 22}
                  width={Math.max(88, labelWidth(post.title))}
                  height={78}
                />
                <rect className="mmap__dot" x={point.x - half} y={point.y - half} width={half * 2} height={half * 2} />
                {isHub && (
                  <text className="mmap__numeral" x={point.x} y={point.y} textAnchor="middle" dominantBaseline="central" aria-hidden="true">
                    {clusters.find((cluster) => cluster.id === post.cluster)?.numeral}
                  </text>
                )}
                <foreignObject className="mmap__label" x={point.x - room / 2} y={point.y + half + 2} width={room} height={40}>
                  <span className="mmap__mark">{post.mark}</span>
                  <span className="mmap__title">{post.title}</span>
                </foreignObject>
                <rect className="mmap__ring" x={point.x - half - 4} y={point.y - half - 4} width={half * 2 + 8} height={half * 2 + 8} />
              </Link>
            );
          })}
        </svg>
      </div>
    </section>
  );
};

export default MeaningMap;
