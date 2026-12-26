import { Link } from "react-router-dom";
import type { Ink } from "@/theme/ink";

/**
 * Home intro: the first thing under the hero. One plain line on what the
 * site holds (stack and credentials live on /cv), then the three routes, each
 * a printed panel in the ink of the page it opens.
 */

const ROUTES: { to: string; label: string; note: string; ink: Ink; art: string; at: string }[] = [
  { to: "/projects", label: "Software", note: "projects", ink: "sky", art: "sea", at: "62% 50%" },
  { to: "/writings", label: "Writings", note: "essays", ink: "marigold", art: "room", at: "58% 50%" },
  { to: "/cv", label: "CV", note: "the formal version", ink: "paper", art: "drift", at: "66% 50%" },
];

const HomeIntro = () => (
  <>
    <section className="wrap intro" aria-labelledby="intro-title">
      <h2 id="intro-title" className="t-card">
        Things I build and things I think about.
      </h2>
      <p className="t-lede">
        I'm Nicolás. I build software, trade markets and write essays, in Spanish, German and English.
        Start with whichever you came for.
      </p>
    </section>
    <nav className="routes panels" aria-label="Start here">
      {ROUTES.map((r) => (
        <Link key={r.to} to={r.to} className="panel" data-ink={r.ink}>
          <img src={`/ink/${r.art}.webp`} alt="" width={1920} height={1200} loading="lazy" decoding="async" style={{ objectPosition: r.at }} />
          <span className="tag">
            <b>{r.label}</b>
            <small>{r.note}</small>
          </span>
        </Link>
      ))}
    </nav>
  </>
);

export default HomeIntro;
