import { ArrowUpRight } from "lucide-react";
import PageHead from "../components/PageHead";
import { usePageTitle } from "../hooks/usePageTitle";

interface Artifact {
  title: string;
  /** A static folder under public/ (keep the trailing slash: the page's own paths are relative), or a full URL. */
  href: string;
  cover: string;
  meta: string[];
  description: string;
}

const ARTIFACTS: Artifact[] = [
  {
    title: "Earth's beautiful places",
    href: "/artifacts/earths-beautiful-places/",
    cover: "/artifacts/earths-beautiful-places/cover.webp",
    meta: ["Atlas", "36 places", "Proof of concept"],
    description:
      "Thirty wild places and six cities, each with its own printed poster. Move around a relief map of the world and turn the dial to see what is in season.",
  },
  {
    title: "nothing yet",
    href: "https://nothing-yet-tawny.vercel.app",
    cover: "/artifacts/nothing-yet/cover.webp",
    meta: ["Slice sampler", "WAV and MP3", "Runs in the browser"],
    description:
      "Cut a sample by hand, play the slices from your keyboard, add stretch, filter, saturation, reverb or grain to each one, and render to WAV.",
  },
];

// A plain link, not a router one: each artifact is a page of its own, outside the app.
const ArtifactCard = ({ artifact, index }: { artifact: Artifact; index: number }) => (
  <article className="repo-card repo-card--featured repo-card--rise" style={{ animationDelay: `${index * 80}ms` }}>
    <div className="repo-card__preview">
      <div className="repo-window repo-window--cover">
        <div className="repo-window__viewport">
          <img src={artifact.cover} alt="" width={1280} height={800} decoding="async" className="repo-window__image" />
          <a href={artifact.href} tabIndex={-1} aria-hidden="true" className="repo-window__link" />
        </div>
      </div>
    </div>

    <div className="repo-card__body">
      <p className="repo-card__index">{String(index + 1).padStart(2, "0")}</p>
      <h2 className="repo-card__title">{artifact.title}</h2>
      <p className="repo-card__meta">
        {artifact.meta.map((fact) => (
          <span key={fact}>{fact}</span>
        ))}
      </p>
      <p className="repo-card__description">{artifact.description}</p>
      <div className="repo-card__links">
        <a href={artifact.href} className="repo-card__link repo-card__link--live">
          Open
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </a>
      </div>
    </div>
  </article>
);

const Artifacts = () => {
  usePageTitle("Artifacts");
  return (
    <div className="page-shell artifacts animate-fade-in">
      <PageHead em={5.55} title="Artifacts" lede="A collection of digital objects and experiments." page="artifacts" />

      <div className="repo-grid">
        {ARTIFACTS.map((artifact, i) => (
          <ArtifactCard key={artifact.href} artifact={artifact} index={i} />
        ))}
      </div>
    </div>
  );
};

export default Artifacts;
