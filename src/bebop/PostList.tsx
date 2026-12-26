import { Link } from "react-router-dom";
import type { PostSummary } from "../../content/posts";

const PostList = ({ posts }: { posts: PostSummary[] }) => (
  <ul className="index">
    {posts.map((post) => (
      <li key={post.slug}>
        <Link to={`/bebop/writings/${post.slug}`}>
          <h3>{post.title}</h3>
          <span>{post.readTime} min</span>
        </Link>
      </li>
    ))}
  </ul>
);

export default PostList;
