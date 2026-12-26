import * as Dialog from "@radix-ui/react-dialog";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { IconClose } from "../components/icons";
import MeaningMap from "../components/MeaningMap";
import { useMarkdownPosts } from "../hooks/useMarkdownPosts";
import { useIsMobile } from "../hooks/use-mobile";
import { clusterInk, usePageInk } from "../theme/ink";

// The map opens over the page at /writings#map, so Back closes it and the link can be shared.
const MAP_HASH = "#map";

/** A title is set by how long its essay takes to read. */
const sizeOf = (minutes: number) => (minutes >= 10 ? "long" : minutes >= 5 ? "medium" : undefined);

const Writings = () => {
  usePageInk("marigold");
  const { posts, clusters, loading, error } = useMarkdownPosts();
  const bySlug = new Map(posts.map((post) => [post.slug, post]));
  const totalMinutes = posts.reduce((sum, post) => sum + post.readTime, 0);

  const location = useLocation();
  const navigate = useNavigate();
  const mapOpen = location.hash === MAP_HASH;
  const openMap = () => navigate({ hash: MAP_HASH });
  const closeMap = () => {
    // Opened from this page: step back. Arrived on the link: drop the hash.
    if (location.key !== "default") navigate(-1);
    else navigate({ hash: "" }, { replace: true });
  };
  // Phones get the list only: the map needs more room than a phone has.
  const isMobile = useIsMobile();
  const linked = !isMobile && posts.some((post) => post.topics.length > 0 || post.tags.length > 0);

  return (
    <div className="writings">
      <header className="wrap page-top">
        <h1 className="t-title">Writings</h1>
        <p className="t-lede">Thoughts on the arts, engineering, the esoteric and the existential.</p>
        {posts.length > 0 && (
          <p className="facts t-fact">
            <span>{posts.length} entries</span>
            {clusters.length > 0 && <span>{clusters.length} clusters</span>}
            <span>{totalMinutes} min of reading</span>
          </p>
        )}
      </header>

      {loading && (
        <div className="notice">
          Loading writings...
        </div>
      )}

      {error && !loading && (
        <div className="notice" role="alert">
          {error}
        </div>
      )}

      {clusters.length > 0 && (
        <div className="wrap note">
          <p>
            Clusters and topics are assigned by a language model. Keywords set on an essay in Notion count as topics too. The essays are written by the author.
          </p>
          {linked && (
            <button type="button" className="btn" aria-haspopup="dialog" onClick={openMap}>
              Open map
            </button>
          )}
        </div>
      )}

      {linked && (
        <Dialog.Root open={mapOpen} onOpenChange={(open) => (open ? openMap() : closeMap())}>
          <Dialog.Portal>
            <Dialog.Content
              className="mmap-dialog"
              aria-describedby={undefined}
              // Focus the dialog itself, not the close button, so nothing is ringed on open.
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                (event.currentTarget as HTMLElement).focus();
              }}
            >
              <MeaningMap
                posts={posts}
                clusters={clusters}
                header={
                  <div className="mmap__head">
                    <Dialog.Title className="mmap__heading">Map of the writings</Dialog.Title>
                    <Dialog.Close className="mmap__close" aria-label="Close the map">
                      <IconClose />
                      <kbd>Esc</kbd>
                    </Dialog.Close>
                  </div>
                }
              />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      {clusters.map((cluster, i) => {
        const entries = cluster.slugs.flatMap((slug) => bySlug.get(slug) ?? []);
        const minutes = entries.reduce((sum, post) => sum + post.readTime, 0);
        return (
          <section key={cluster.id} className="cluster field" data-ink={clusterInk(i)} aria-labelledby={`cluster-${cluster.id}`}>
            <header>
              <span className="num t-tall" aria-hidden="true">
                {cluster.numeral}
              </span>
              <h2 id={`cluster-${cluster.id}`} className="t-head">
                {cluster.name}
              </h2>
              <p className="t-fact">
                {entries.length} {entries.length === 1 ? "essay" : "essays"}, {minutes} min
              </p>
              {cluster.thesis && <p className="thesis">{cluster.thesis}</p>}
            </header>
            <ol>
              {entries.map((post) => (
                <li key={post.slug}>
                  <Link to={`/writings/${post.slug}`} data-size={sizeOf(post.readTime)}>
                    <h3>{post.title}</h3>
                    <span className="minutes">
                      <i style={{ width: post.readTime * 5 }} aria-hidden="true" />
                      {post.readTime} min
                    </span>
                    {(post.excerpt || post.slug === cluster.index) && (
                      <p>
                        {post.slug === cluster.index && <b>Index of the cluster. </b>}
                        {post.excerpt}
                      </p>
                    )}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        );
      })}

      {!loading && !error && posts.length === 0 && <div className="notice">No writings found.</div>}
    </div>
  );
};

export default Writings;
