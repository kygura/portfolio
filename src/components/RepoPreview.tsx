import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowUpRight } from "lucide-react";
import CodeWindow from "@/components/CodeWindow";
import { displayHost, type ShowcaseRepo } from "@/lib/showcase";

// The frame lays the site out at a desktop width, then scales it down to
// the card, so a phone shows the same composition as a monitor.
const FRAME_WIDTH = 1280;
const FRAME_HEIGHT = 800;

/**
 * Some sites focus their own search box on load, which takes the keyboard off
 * this page. Nobody can reach into these frames on purpose, so whenever one
 * has the focus it goes back to whatever just lost it. The hand-back waits a
 * tick: done during the blur, the frame's own focus change lands after it and
 * the browser keeps sending keys, Page Down included, to the frame.
 */
function useKeepFocus(frame: RefObject<HTMLIFrameElement>) {
  useEffect(() => {
    let lost: { el: HTMLElement; at: number } | null = null;
    let timer = 0;
    const onFocusOut = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) lost = { el: event.target, at: performance.now() };
    };
    const onBlur = () => {
      const back = lost && performance.now() - lost.at < 100 ? lost.el : null;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!frame.current || document.activeElement !== frame.current) return;
        frame.current.blur();
        window.focus();
        back?.focus({ preventScroll: true });
      }, 0);
    };
    document.addEventListener("focusout", onFocusOut);
    window.addEventListener("blur", onBlur);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("blur", onBlur);
    };
  }, [frame]);
}

/**
 * A browser window onto the repo's deployment. The still picture comes first;
 * sites that allow framing then load live once their window is on screen, but inert: the window is a link that opens the
 * deployment in a new tab. The rest show their og:image or GitHub's card, or a drawn tile
 * when there is no image at all (private repos have no card), and link out.
 * The card also sits under every frame until it finishes loading.
 */
const SiteWindow = ({ repo }: { repo: ShowcaseRepo }) => {
  // Only code-only repos lack a live URL, and those take the code window.
  const liveUrl = repo.liveUrl ?? repo.url;
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  useKeepFocus(frameRef);
  const [scale, setScale] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const [stillIn, setStillIn] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const frame = repo.preview.kind === "frame" ? repo.preview.src : null;
  const image = repo.preview.kind === "image" ? repo.preview.src : repo.card;
  const showTile = imageFailed || !image;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !frame) return;

    const resize = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / FRAME_WIDTH));
    resize.observe(el);

    const visible = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setOnScreen(true);
          visible.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    visible.observe(el);

    return () => {
      resize.disconnect();
      visible.disconnect();
    };
  }, [frame]);

  const backdrop = showTile ? (
    <div className="repo-window__fallback" aria-hidden="true">
      <span>{repo.name}</span>
    </div>
  ) : (
    <img
      src={image}
      alt=""
      loading="lazy"
      decoding="async"
      className="repo-window__image"
      data-hidden={Boolean(frame) && loaded}
      onLoad={() => setStillIn(true)}
      onError={() => setImageFailed(true)}
    />
  );

  return (
    <div className="repo-window">
      <div className="repo-window__bar">
        <span className="repo-window__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="repo-window__address">{displayHost(liveUrl)}</span>
        {frame && (
          <span className="repo-window__live" data-on={loaded} aria-hidden="true">
            live
          </span>
        )}
        <a
          href={liveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="repo-window__open"
          aria-label={`Open ${repo.name} in a new tab`}
        >
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>

      <div ref={viewportRef} className="repo-window__viewport">
        {frame ? (
          <>
            {backdrop}
            {onScreen && (stillIn || showTile) && scale > 0 && (
              <iframe
                ref={frameRef}
                src={frame}
                title={`${repo.name} live preview`}
                loading="lazy"
                tabIndex={-1}
                aria-hidden="true"
                sandbox="allow-scripts allow-same-origin allow-forms"
                referrerPolicy="no-referrer"
                className="repo-window__frame"
                data-loaded={loaded}
                onLoad={() => setLoaded(true)}
                style={{
                  width: FRAME_WIDTH,
                  height: FRAME_HEIGHT,
                  transform: `scale(${scale})`,
                }}
              />
            )}
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="repo-window__link"
              aria-label={`Open ${repo.name} live`}
            />
          </>
        ) : (
          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="repo-window__link"
            aria-label={`Open ${repo.name} live`}
          >
            {backdrop}
          </a>
        )}
      </div>
    </div>
  );
};

/** The live site when there is one; otherwise a map of the source. */
const RepoPreview = ({ repo }: { repo: ShowcaseRepo }) =>
  repo.preview.kind === "map" ? (
    <CodeWindow repo={repo} map={repo.preview.map} />
  ) : (
    <SiteWindow repo={repo} />
  );

export default RepoPreview;
