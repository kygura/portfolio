import { useEffect, useRef, useState } from "react";
import CodeWindow from "@/components/CodeWindow";
import type { ShowcaseRepo } from "@/lib/showcase";

// The frame lays the site out at a desktop width, then scales it down to
// the card, so a phone shows the same composition as a monitor.
const FRAME_WIDTH = 1280;
const FRAME_HEIGHT = 800;

type PreviewProps = { repo: ShowcaseRepo; lead?: boolean };

/** Previews drawn as proper prints (tools/ink.py on the design branch), by repo. */
const PRINTS: Record<string, string> = { meridian: "/ink/meridian.webp" };

/**
 * The repo's deployment, printed in the page's ink; hovering or focusing it
 * shows the true colours. Sites that allow framing load live once scrolled
 * near, but inert: the picture is a link that opens the deployment in a new
 * tab. The rest show their og:image or GitHub's card, or just the name when
 * there is no image at all (private repos have no card). The card also sits
 * under every frame until it finishes loading.
 */
const SiteWindow = ({ repo, lead }: PreviewProps) => {
  // Only code-only repos lack a live URL, and those take the code window.
  const liveUrl = repo.liveUrl ?? repo.url;
  const viewportRef = useRef<HTMLAnchorElement>(null);
  const [scale, setScale] = useState(0);
  const [near, setNear] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const frame = repo.preview.kind === "frame" ? repo.preview.src : null;
  const image = repo.preview.kind === "image" ? repo.preview.src : repo.card;
  const print = lead ? PRINTS[repo.name] : undefined;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !frame) return;

    const resize = new ResizeObserver(([entry]) => setScale(Math.max(entry.contentRect.width / FRAME_WIDTH, entry.contentRect.height / FRAME_HEIGHT)));
    resize.observe(el);

    const visible = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          visible.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    visible.observe(el);

    return () => {
      resize.disconnect();
      visible.disconnect();
    };
  }, [frame]);

  return (
    <a
      ref={viewportRef}
      href={liveUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="preview print"
      data-print={print ? "" : undefined}
      aria-label={`Open ${repo.name} live`}
    >
      {image && !imageFailed ? (
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          className="photo"
          hidden={Boolean(frame) && loaded}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span className="preview__name" aria-hidden="true">
          {repo.name}
        </span>
      )}
      {frame && near && scale > 0 && (
        <iframe
          src={frame}
          title={`${repo.name} live preview`}
          loading="lazy"
          tabIndex={-1}
          aria-hidden="true"
          sandbox="allow-scripts allow-same-origin allow-forms"
          referrerPolicy="no-referrer"
          className="photo"
          data-loaded={loaded}
          onLoad={() => setLoaded(true)}
          style={{ width: FRAME_WIDTH, height: FRAME_HEIGHT, transform: `translateX(-50%) scale(${scale})` }}
        />
      )}
      {print && <img src={print} alt="" decoding="async" className="preview__print" />}
    </a>
  );
};

/** The live site when there is one; otherwise a map of the source. */
const RepoPreview = ({ repo, lead }: PreviewProps) =>
  repo.preview.kind === "map" ? (
    <div className="preview preview--code">
      <CodeWindow repo={repo} map={repo.preview.map} />
    </div>
  ) : (
    <SiteWindow repo={repo} lead={lead} />
  );

export default RepoPreview;
