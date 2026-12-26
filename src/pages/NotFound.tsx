import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { usePageInk } from "@/theme/ink";
import { CHORDS } from "@/theme/keymap";

/**
 * 404 — the requested path and the known routes, with the one closest to
 * what was typed (edit distance on the first segment) marked "nearest".
 */

const distance = (a: string, b: string) => {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
};

const ROUTES = Object.entries(CHORDS).map(([key, { to, label }]) => ({ key, to, label }));

const nearest = (path: string) => {
  const head = "/" + (path.toLowerCase().split("/").filter(Boolean)[0] ?? "");
  return ROUTES.reduce((best, r) => (distance(head, r.to) < distance(head, best.to) ? r : best)).to;
};

const NotFound = () => {
  usePageInk("red");
  const { pathname } = useLocation();
  const near = nearest(pathname);

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", pathname);
  }, [pathname]);

  return (
    <section className="lost field wrap" aria-labelledby="lost-title">
      <h1 id="lost-title" className="t-tall">
        404
      </h1>
      <div>
        <p className="t-lede">
          Nothing at <code>{pathname}</code>. Try one of these.
        </p>
        <nav aria-label="Pages">
          <ul>
            {ROUTES.map((r) => (
              <li key={r.to}>
                <Link to={r.to} data-near={r.to === near || undefined}>
                  <span className="t-item">{r.label}</span>
                  {r.to === near && <span className="t-fact">nearest</span>}
                  <span className="t-fact">{r.to}</span>
                  <kbd>g {r.key}</kbd>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
};

export default NotFound;
