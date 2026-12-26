import { useShowcase } from "@/lib/showcase";
import Project from "./Project";
import { useTitle } from "./useTitle";

const Work = () => {
  useTitle("Work");
  const { data, isPending, error } = useShowcase();
  return (
    <div className="page">
      <header className="head" data-ink="sky">
        <h1>Work</h1>
        <p>Things I've built, live from GitHub.</p>
      </header>
      {isPending && <p className="note">Loading projects…</p>}
      {error && (
        <p className="note">
          Couldn't reach GitHub ({error.message}). <a href="https://github.com/kygura">Browse the repositories there</a>.
        </p>
      )}
      <div className="work">
        {data?.repos.map((repo) => <Project key={repo.fullName} repo={repo} />)}
      </div>
    </div>
  );
};

export default Work;
