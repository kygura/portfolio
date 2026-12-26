import { useState } from "react";
import { Link } from "react-router-dom";
import { useMarkdownPosts } from "@/hooks/useMarkdownPosts";
import { useShowcase } from "@/lib/showcase";
import PostList from "./PostList";
import Project from "./Project";
import { useTitle } from "./useTitle";

/** The main site's scenes printed in black: each still is a clear sheet laid over one flat colour. */
const PRINTS = [
  { id: "orb", name: "Orb", ink: "var(--marigold)" },
  { id: "drift", name: "Drift", ink: "var(--sky)" },
  { id: "beach", name: "Beach", ink: "var(--red)" },
  { id: "astral", name: "Astral", ink: "var(--rose)" },
  { id: "sea", name: "Sea", ink: "var(--sea)" },
];

const Cover = () => {
  useTitle("Nicolas Cerrato Anton");
  const [at, setAt] = useState(0);
  const [under, setUnder] = useState(0);
  const { posts, clusters } = useMarkdownPosts();
  const { data, isPending, error } = useShowcase();
  // The essay that stands for each cluster.
  const leads = clusters.flatMap((c) => posts.find((p) => p.slug === (c.index ?? c.slugs[0])) ?? []);

  const print = (i: number, cutIn: boolean) => (
    <div
      key={`${cutIn}${i}`}
      className={cutIn ? "cover__print cover__print--in" : "cover__print"}
      style={{ background: PRINTS[i].ink }}
    >
      <img src={`/bebop/${PRINTS[i].id}.webp`} alt="" width={1920} height={1200} />
    </div>
  );

  return (
    <>
      <section className="cover" aria-label="Cover">
        {/* The last print stays underneath while the next one is cut in over it. */}
        {print(under, false)}
        {at !== under && print(at, true)}
        <div className="cover__card">
          <h1>Nicolás Cerrato Antón</h1>
          <p>Software engineer and writer</p>
        </div>
        <div className="cover__picks" role="group" aria-label="Cover art">
          {PRINTS.map((p, i) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={i === at}
              aria-label={p.name}
              title={p.name}
              onClick={() => {
                if (i === at) return;
                setUnder(at);
                setAt(i);
              }}
            >
              <i style={{ background: p.ink }} />
            </button>
          ))}
        </div>
      </section>

      <div className="page">
        <p className="lede">
          I'm Nicolás. I build software, trade markets and write essays, in Spanish, German and English.
        </p>

        <section aria-labelledby="cover-work">
          <header className="sec">
            <h2 id="cover-work">Work</h2>
            <Link to="/bebop/work">All projects</Link>
          </header>
          {isPending && <p className="note">Loading projects…</p>}
          {error && <p className="note">Couldn't reach GitHub ({error.message}).</p>}
          <div className="work work--three">
            {data?.repos.slice(0, 3).map((repo) => <Project key={repo.fullName} repo={repo} brief />)}
          </div>
        </section>

        <section aria-labelledby="cover-writings">
          <header className="sec">
            <h2 id="cover-writings">Writings</h2>
            <Link to="/bebop/writings">All essays</Link>
          </header>
          <PostList posts={leads} />
        </section>
      </div>
    </>
  );
};

export default Cover;
