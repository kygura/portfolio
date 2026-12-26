import { Children, useRef, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import PostToc from "@/components/PostToc";
import ScrollProgress from "@/components/ScrollProgress";
import { useMarkdownPost, useMarkdownPosts } from "@/hooks/useMarkdownPosts";
import { useTitle } from "./useTitle";

// Sections are numbered on the rail, so an author's own leading numeral is dropped, as on the main site.
const stripNumeral = (children: ReactNode) => {
  const parts = Children.toArray(children);
  if (typeof parts[0] === "string") parts[0] = parts[0].replace(/^[IVXLCDM]+[.:)]\s+/, "");
  return parts;
};

const Essay = () => {
  const { slug } = useParams();
  const { post, loading, error } = useMarkdownPost(slug);
  const { posts, clusters } = useMarkdownPosts();
  const articleRef = useRef<HTMLElement>(null);
  useTitle(post?.title ?? "Writings");

  if (loading) return <div className="blank" />;
  if (error) return <div className="page"><p className="note">{error}</p></div>;
  if (!post) return <Navigate to="/bebop/writings" replace />;

  const at = posts.findIndex((p) => p.slug === post.slug);
  const cluster = clusters.find((c) => c.id === posts[at]?.cluster);
  const next = at >= 0 ? posts[at + 1] : undefined;

  return (
    <div className="essay">
      <div className="essay__progress"><ScrollProgress /></div>
      <header className="essay__head">
        <p>
          <Link to="/bebop/writings">{cluster?.name ?? "Writings"}</Link>
          <span>{post.readTime} min read</span>
        </p>
        <h1>{post.title}</h1>
      </header>
      <PostToc articleRef={articleRef} contentKey={post.content} />
      <article ref={articleRef} className="read">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            // The page title owns the only <h1>.
            h1: ({ children }) => <h2>{stripNumeral(children)}</h2>,
            h2: ({ children }) => <h2>{stripNumeral(children)}</h2>,
          }}
        >
          {post.content}
        </ReactMarkdown>
      </article>
      {next && (
        <p className="essay__next">
          Next essay
          <Link to={`/bebop/writings/${next.slug}`}>{next.title}</Link>
        </p>
      )}
    </div>
  );
};

export default Essay;
