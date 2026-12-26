import { IconOut } from "@/components/icons";
import { usePageInk } from "@/theme/ink";

interface Artifact {
  title: string;
  /** Static folder under public/. Keep the trailing slash: the page's own paths are relative. */
  href: string;
  /** Strips of the cover, left to right. */
  cover: string[];
  meta: string[];
  description: string;
}

const ARTIFACTS: Artifact[] = [
  {
    title: "Earth's beautiful places",
    href: "/artifacts/earths-beautiful-places/",
    cover: Array.from({ length: 7 }, (_, i) => `/ink/wall/${i}.webp`),
    meta: ["Atlas", "36 places", "Proof of concept"],
    description:
      "Thirty wild places and six cities, each with its own printed poster. Move around a relief map of the world and turn the dial to see what is in season.",
  },
];

// Plain links, not router ones: each artifact is a page of its own, outside the app.
const ArtifactEntry = ({ artifact }: { artifact: Artifact }) => (
  <article>
    <a className="wall" href={artifact.href} aria-label={`Open ${artifact.title}`}>
      {artifact.cover.map((src, i) => (
        <i key={src} className={`wipe b${Math.min(i, 4)}`} style={{ backgroundImage: `url(${src})` }} />
      ))}
    </a>
    <div className="wrap about">
      <h2 className="t-card">{artifact.title}</h2>
      <div>
        <p className="facts t-fact">
          {artifact.meta.map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
        </p>
        <p>{artifact.description}</p>
        <a href={artifact.href} className="btn">
          Open <IconOut />
        </a>
      </div>
    </div>
  </article>
);

const Artifacts = () => {
  usePageInk("rose");
  return (
    <div className="artifacts">
      <header className="field wrap page-top">
        <h1 className="t-title">Artifacts</h1>
        <p className="t-lede">A collection of digital objects and experiments.</p>
      </header>
      {ARTIFACTS.map((artifact) => (
        <ArtifactEntry key={artifact.href} artifact={artifact} />
      ))}
    </div>
  );
};

export default Artifacts;
