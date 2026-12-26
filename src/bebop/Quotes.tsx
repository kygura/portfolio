import { useState } from "react";
import { QUOTES_ARRAY } from "@/lib/consts";
import { cv } from "../../content/cv";

const LAST = QUOTES_ARRAY.length - 1;
const LONGEST = QUOTES_ARRAY.reduce((a, b) => (b.length > a.length ? b : a));

const Lines = ({ quote }: { quote: string }) => (
  <p>
    {quote.split("<br>").map((line, i) => (
      <span key={i}>{line}</span>
    ))}
  </p>
);

/** The main site's footer deck: one quote at a time, sliding in from the side you step towards. */
const Quotes = () => {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * QUOTES_ARRAY.length));
  const [dir, setDir] = useState<-1 | 1>(1);
  const step = (by: -1 | 1) => {
    setDir(by);
    setIndex((i) => Math.min(LAST, Math.max(0, i + by)));
  };

  return (
    <footer className="foot">
      <div className="foot__deck">
        <button type="button" onClick={() => step(-1)} disabled={index === 0} aria-label="Previous quote">←</button>
        <div className="foot__quote">
          {/* The longest quote, unseen, holds the height so the page never jumps. */}
          <div className="foot__sizer" aria-hidden="true"><Lines quote={LONGEST} /></div>
          <div key={index} className="foot__line" data-dir={dir}><Lines quote={QUOTES_ARRAY[index]} /></div>
        </div>
        <button type="button" onClick={() => step(1)} disabled={index === LAST} aria-label="Next quote">→</button>
      </div>
      <p className="foot__links">
        <a href={`https://${cv.contact.github}`} target="_blank" rel="noopener noreferrer">GitHub</a>
        <a href={`mailto:${cv.contact.email}`}>Email</a>
        <a href="/cv">CV</a>
        <a href="/">Main site</a>
      </p>
    </footer>
  );
};

export default Quotes;
