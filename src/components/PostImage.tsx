type PostImageProps = React.ImgHTMLAttributes<HTMLImageElement>;

const PostImage = ({ alt, title, ...props }: PostImageProps) => (
  <figure>
    <img alt={alt} loading="lazy" decoding="async" {...props} />
    {(title || alt) && <figcaption>{title || alt}</figcaption>}
  </figure>
);

export default PostImage;
