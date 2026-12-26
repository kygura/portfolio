import { Link, NavLink } from "react-router-dom";
import { CHORD_FOR, FLYOUT_FOR_PATH, openCommands, toggleDeck } from "@/theme/keymap";
import { toggleTheme, useTheme } from "@/theme/ink";
import { NavFlyout } from "@/components/NavFlyout";
import { IconCommands, IconDay, IconTape } from "@/components/icons";

const NAV_ITEMS: { path: string; label: string }[] = [
  { path: "/", label: "Home" },
  { path: "/writings", label: "Writings" },
  { path: "/projects", label: "Software" },
  { path: "/artifacts", label: "Artifacts" },
  { path: "/cv", label: "CV" },
];

function NavItem({ path, label }: { path: string; label: string }) {
  const chord = CHORD_FOR[path] ? `g ${CHORD_FOR[path]}` : undefined;
  const link = (extra?: object) => (
    <NavLink to={path} end={path === "/"} title={chord} aria-keyshortcuts={chord} {...extra}>
      {label}
    </NavLink>
  );
  const flyout = FLYOUT_FOR_PATH[path];
  // On phones the name leads home and the Home link gives its room to the others.
  return (
    <li className={path === "/" ? "home" : undefined}>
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

/** Left/Right/Home/End move focus along the links, like a toolbar. */
function arrowNav(e: React.KeyboardEvent<HTMLUListElement>) {
  const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
  const links = Array.from(e.currentTarget.querySelectorAll<HTMLAnchorElement>("a")).filter((a) => a.offsetParent !== null);
  const i = links.indexOf(document.activeElement as HTMLAnchorElement);
  if (i < 0) return;
  e.preventDefault();
  const n = e.key === "Home" ? 0 : e.key === "End" ? links.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + links.length) % links.length;
  links[n].focus();
}

const Navigation = () => {
  const theme = useTheme();
  return (
    <nav className="nav" aria-label="Main">
      <b>
        <Link to="/" aria-label="nca.ink, home">
          NCA.ink
        </Link>
      </b>
      <ul onKeyDown={arrowNav}>
        {NAV_ITEMS.map((item) => (
          <NavItem key={item.path} {...item} />
        ))}
      </ul>
      <button type="button" className="tape" onClick={toggleDeck} aria-label="Music player" aria-haspopup="dialog" title="Music player (m plays)">
        <IconTape />
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Night"
        aria-pressed={theme === "night"}
        aria-keyshortcuts="t"
        title={`${theme === "night" ? "Day" : "Night"} (t)`}
      >
        <IconDay />
      </button>
      {/* Touch screens have no `/` or ⌘K; this is their way in. */}
      <button
        type="button"
        onClick={openCommands}
        aria-label="Commands"
        aria-haspopup="dialog"
        aria-keyshortcuts="/ : Meta+K"
        title="Jump to (/ or ⌘K)"
      >
        <IconCommands />
      </button>
    </nav>
  );
};

export default Navigation;
