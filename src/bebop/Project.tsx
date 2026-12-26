import RepoPreview from "@/components/RepoPreview";
import { timeAgo, type ShowcaseRepo } from "@/lib/showcase";

/** One project: its window (the live site, or its source tree) over a short plain caption. */
const Project = ({ repo, brief }: { repo: ShowcaseRepo; brief?: boolean }) => (
  <article id={`repo-${repo.name}`} className="project">
    <RepoPreview repo={repo} />
    <h3>{repo.name}</h3>
    {repo.description && <p className="project__text">{repo.description}</p>}
    {!brief && (
      <p className="project__facts">
        {repo.language && <span>{repo.language}</span>}
        <span>pushed {timeAgo(repo.pushedAt)}</span>
        {repo.liveUrl && (
          <a href={repo.liveUrl} target="_blank" rel="noopener noreferrer">Visit site</a>
        )}
        {repo.private ? (
          <span>Private source</span>
        ) : (
          <a href={repo.url} target="_blank" rel="noopener noreferrer">Source</a>
        )}
      </p>
    )}
  </article>
);

export default Project;
