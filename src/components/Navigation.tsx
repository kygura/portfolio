import { useEffect, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Link } from "react-router-dom";
import { NavLink } from "@/components/NavLink";
import { ACCENTS, centreOf, setAccent, useAccent, type Accent } from "@/theme/accent";
import { CHORD_FOR, FLYOUT_FOR_PATH, openCommands } from "@/theme/keymap";
import { NavFlyout } from "@/components/NavFlyout";

const CLOCK_FORMAT = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Europe/Madrid",
});

const NAV_ITEMS: { path: string; label: string; wide?: boolean }[] = [
  { path: "/", label: "Home" },
  { path: "/writings", label: "Writings" },
  { path: "/projects", label: "Software" },
  { path: "/artifacts", label: "Artifacts" },
  { path: "/cv", label: "CV" },
];

function NavItem({ path, label, end, wide }: { path: string; label: string; end?: boolean; wide?: boolean }) {
  const chord = CHORD_FOR[path] ? `g ${CHORD_FOR[path]}` : undefined;
  const link = (extra?: object) => (
    <NavLink
      to={path}
      end={end}
      className="nav-link uppercase whitespace-nowrap font-mono tracking-[0.08em] sm:tracking-[0.16em]"
      activeClassName="nav-link--active"
      title={chord}
      aria-keyshortcuts={chord}
      {...extra}
    >
      <span className="nav-br" aria-hidden="true">[</span>
      <span className="nav-cur" aria-hidden="true">&gt;</span>
      <span className="nav-label">{label}</span>
      <span className="nav-br" aria-hidden="true">]</span>
    </NavLink>
  );
  const flyout = FLYOUT_FOR_PATH[path];
  return (
    <li className={wide ? "nav-item--wide" : path === "/" ? "nav-item--home" : undefined}>
      {flyout ? (
        <NavFlyout id={flyout} label={label}>
          {(handlers) => link(handlers)}
        </NavFlyout>
      ) : (
        link()
      )}
    </li>
  );
}

const printOf = (a: Accent) => (a.duotone ? "duotone" : "full colour");
/** A theme's square: flat colour, or split with its dots for a duotone one (.sw in index.css). */
const square = (a: Accent) => ({ "data-duo": a.duotone || undefined, style: { "--c": a.hex } as React.CSSProperties });

/** The five themes, one square each. */
function Swatches({ className }: { className: string }) {
  const accent = useAccent();
  return (
    <div className={className} role="group" aria-label="Theme">
      {ACCENTS.map((a, i) => (
        <button
          key={a.id}
          className="sw"
          {...square(a)}
          type="button"
          onClick={(e) => setAccent(i, centreOf(e.currentTarget))}
          aria-pressed={i === accent}
          aria-label={`${a.name}, ${printOf(a)}`}
          aria-keyshortcuts={String(i + 1)}
          title={`${a.name}, ${printOf(a)} (${i + 1})`}
        />
      ))}
    </div>
  );
}

/** Under 1024px: one swatch in the nav that opens the five themes. It stays open on a pick, so they can be compared against the page. */
function ThemePicker() {
  const current = ACCENTS[useAccent()];
  return (
    <Popover.Root>
      <Popover.Trigger className="theme-trigger sw" {...square(current)} aria-label={`Theme: ${current.name}`} title={`Theme: ${current.name} (1–5, t)`} />
      <Popover.Portal>
        <Popover.Content className="theme-panel" align="end" sideOffset={10} collisionPadding={12} aria-label="Theme">
          <Swatches className="theme-panel__row" />
          <p className="theme-panel__now" aria-hidden="true">
            {current.name} <span>{printOf(current)}</span>
          </p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Left/Right/Home/End move focus along the links, like a toolbar. */
function arrowNav(e: React.KeyboardEvent<HTMLUListElement>) {
  const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
  const links = Array.from(e.currentTarget.querySelectorAll<HTMLAnchorElement>("a"));
  const i = links.indexOf(document.activeElement as HTMLAnchorElement);
  if (i < 0) return;
  e.preventDefault();
  const n = e.key === "Home" ? 0 : e.key === "End" ? links.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + links.length) % links.length;
  links[n].focus();
}

const Navigation = () => {
  const [clock, setClock] = useState("--:--");
  useEffect(() => {
    const tick = () => {
      try {
        setClock(CLOCK_FORMAT.format(new Date()));
      } catch {
        setClock("--:--");
      }
    };
    tick();
    const interval = setInterval(tick, 20000);
    return () => clearInterval(interval);
  }, []);

  return (
    <nav className="nav-bar sticky top-0 z-50">
      <div className="flex h-full justify-between items-center gap-2 sm:gap-6">
        <div className="nav-micro flex items-baseline gap-1.5 sm:gap-2.5 font-mono tracking-[0.16em] font-medium whitespace-nowrap">
          {/* The way home on phones, where the Home link gives its room to the others. */}
          <Link to="/" className="wordmark text-foreground" aria-label="nca.ink, home">
            <b>nca.ink</b>
          </Link>
        </div>

        <ul onKeyDown={arrowNav} className="nav-items flex flex-nowrap min-w-0 gap-0 sm:gap-4 md:gap-7 items-center">
          {NAV_ITEMS.map((item) => (
            <NavItem
              key={item.path}
              path={item.path}
              label={item.label}
              end={item.path === "/"}
              wide={item.wide}
            />
          ))}
        </ul>

        <div className="flex items-center gap-2 md:gap-5 flex-shrink-0">
          <span className="nav-micro hidden xl:inline font-mono tracking-[0.16em] text-[var(--text-secondary)] whitespace-nowrap">
            {clock}
          </span>
          <Swatches className="swatch-strip" />
          <ThemePicker />
          {/* Touch screens have no `/` or ⌘K; this is their way in (shown under 1024px). */}
          <button
            type="button"
            className="cmd-open"
            onClick={openCommands}
            aria-label="Commands"
            aria-haspopup="dialog"
            aria-keyshortcuts="/ : Meta+K"
            title="Jump to (/ or ⌘K)"
          >
            :
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
