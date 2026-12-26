import { Link } from "react-router-dom";
import { IconOut } from "@/components/icons";
import RepoPreview from "@/components/RepoPreview";
import { timeAgo, useShowcase, type ShowcaseRepo } from "@/lib/showcase";
import { usePageInk } from "@/theme/ink";

const RepoFacts = ({ repo }: { repo: ShowcaseRepo }) => (
  <p className="facts t-fact">
    <span>
      {repo.stars} {repo.stars === 1 ? "star" : "stars"}
    </span>
    {repo.language && <span>{repo.language}</span>}
    <span>pushed {timeAgo(repo.pushedAt)}</span>
    {repo.archived && <span>archived</span>}
  </p>
);

const RepoTopics = ({ topics }: { topics: string[] }) =>
  topics.length > 0 && (
    <ul className="facts topics t-fact" aria-label="Topics">
      {topics.map((topic) => (
        <li key={topic}>{topic}</li>
      ))}
    </ul>
  );

const RepoLinks = ({ repo }: { repo: ShowcaseRepo }) => (
  <p className="links">
    {repo.preview.kind === "map" && !repo.private && (
      <Link to={`/projects/${repo.name}`} className="btn">
        Talk to the codebase
      </Link>
    )}
    {repo.liveUrl && (
      <a href={repo.liveUrl} target="_blank" rel="noopener noreferrer" className="btn">
        Visit site <IconOut />
      </a>
    )}
    {repo.private ? (
      <span className="t-fact">Private source</span>
    ) : (
      <a href={repo.url} target="_blank" rel="noopener noreferrer" className="btn line">
        Source
      </a>
    )}
  </p>
);

/** The first repo: its preview as a full-width print, its name across the lower edge. */
const LeadRepo = ({ repo }: { repo: ShowcaseRepo }) => (
  <article id={`repo-${repo.name}`} className="lead field">
    <RepoPreview repo={repo} lead />
    <h2 className="t-title" data-length={repo.name.length > 9 ? "long" : undefined}>
      {repo.name}
    </h2>
    <div className="about wrap">
      <div>
        {repo.description && <p className="d">{repo.description}</p>}
        <RepoTopics topics={repo.topics.slice(0, 8)} />
      </div>
      <div>
        <RepoFacts repo={repo} />
        <RepoLinks repo={repo} />
      </div>
    </div>
  </article>
);

const Repo = ({ repo }: { repo: ShowcaseRepo }) => (
  <article id={`repo-${repo.name}`} className="repo">
    <RepoPreview repo={repo} />
    <div className="about">
      <h2>{repo.name}</h2>
      <RepoFacts repo={repo} />
      {repo.description && <p className="d">{repo.description}</p>}
      <RepoTopics topics={repo.topics.slice(0, 4)} />
      <RepoLinks repo={repo} />
    </div>
  </article>
);

const Projects = () => {
  usePageInk("sky");
  const { data, isPending, error } = useShowcase();
  const [lead, ...rest] = data?.repos ?? [];

  return (
    <div className="software">
      <header className="field wrap page-top">
        <h1 className="t-title">Software</h1>
        <p className="t-lede">Things I've built, live from GitHub.</p>
        {data && (
          <p className="facts t-fact">
            <a href={`https://github.com/${data.user}`} target="_blank" rel="noopener noreferrer">
              github.com/{data.user}
            </a>
            <span>synced {timeAgo(data.generatedAt)}</span>
          </p>
        )}
      </header>

      {isPending && <div className="lead lead--loading field" aria-busy="true" aria-label="Loading repositories" />}

      {error && (
        <div className="notice" role="alert">
          Couldn't reach GitHub ({error.message}). <a href="https://github.com/kygura">Browse the repositories there</a>.
        </div>
      )}

      {lead && <LeadRepo repo={lead} />}
      {rest.map((repo) => (
        <Repo key={repo.fullName} repo={repo} />
      ))}
    </div>
  );
};

export default Projects;
