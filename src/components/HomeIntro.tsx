import { Link } from "react-router-dom";
import PageDrawing, { type DrawingId } from "./PageDrawing";

/**
 * Home intro: the first thing under the hero. One plain line on what the
 * site holds (stack and credentials live on /cv), then the three routes, each
 * a slanted panel with that page's own drawing.
 */

const ROUTES: { to: string; label: string; note: string; drawing: DrawingId }[] = [
  { to: "/projects", label: "Software", note: "projects", drawing: "software" },
  { to: "/writings", label: "Writings", note: "essays", drawing: "writings" },
  { to: "/cv", label: "CV", note: "the formal version", drawing: "cv" },
];

const HomeIntro = () => (
  <>
    <section className="intro" aria-labelledby="intro-title">
      <h2 id="intro-title" className="intro__lead">
        Things I build and things I think about.
      </h2>
      <p className="intro__text">
        I'm Nicolás. I build software, trade markets and write essays, in Spanish, German and English.
        Start with whichever you came for.
      </p>
    </section>
    <nav className="routes" aria-label="Start here">
      {ROUTES.map((r) => (
        <Link key={r.to} to={r.to} className="route">
          <PageDrawing page={r.drawing} place="home" />
          <span className="route__tag">
            <b>{r.label}</b>
            <small>{r.note}</small>
          </span>
        </Link>
      ))}
    </nav>
  </>
);

export default HomeIntro;
