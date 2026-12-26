import { useMarkdownPosts } from "@/hooks/useMarkdownPosts";
import PostList from "./PostList";
import { useTitle } from "./useTitle";

const Writings = () => {
  useTitle("Writings");
  const { posts, clusters } = useMarkdownPosts();
  return (
    <div className="page">
      <header className="head" data-ink="rose">
        <h1>Writings</h1>
        <p>Thoughts on the arts, engineering, the esoteric and the existential.</p>
      </header>
      {clusters.map((cluster) => (
        <section key={cluster.id} className="cluster" aria-labelledby={`cluster-${cluster.id}`}>
          <header>
            <h2 id={`cluster-${cluster.id}`}>{cluster.name}</h2>
            {cluster.thesis && <p>{cluster.thesis}</p>}
          </header>
          <PostList posts={cluster.slugs.flatMap((slug) => posts.find((p) => p.slug === slug) ?? [])} />
        </section>
      ))}
      <p className="note">Clusters are assigned by a language model. The essays are written by the author.</p>
    </div>
  );
};

export default Writings;
