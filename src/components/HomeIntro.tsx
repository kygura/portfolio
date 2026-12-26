import { Link } from "react-router-dom";
import type { SheetMeta } from "@/hero/sheets";
import Print from "./Print";

/**
 * Home intro: the first thing under the hero. One plain line on what the
 * site holds (stack and credentials live on /cv), then the three routes, each
 * a slanted panel onto one of the scenes.
 */

const ROUTES: { to: string; label: string; note: string; scene: SheetMeta["id"]; at: string }[] = [
  { to: "/projects", label: "Software", note: "projects", scene: "sea", at: "50% 50%" },
  { to: "/writings", label: "Writings", note: "essays", scene: "room", at: "58% 50%" },
  { to: "/cv", label: "CV", note: "the formal version", scene: "drift", at: "66% 50%" },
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
          <Print scene={r.scene} at={r.at} />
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
