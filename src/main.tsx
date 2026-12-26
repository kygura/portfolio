import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./styles/pages.css";
import "./styles/overlays.css";
import "./styles/code.css";
import "./styles/map.css";
import "./styles/toc.css";
import "./styles/deck.css";
import "./styles/bit.css";

// Every Notion edit redeploys the site, which renames the hashed chunks. A
// tab opened before the deploy then asks for chunks that no longer exist, and
// the lazy route or post body fails to load until a manual refresh. Do that
// refresh for the visitor; the router has already moved to the new URL. The
// timestamp stops a chunk that is really broken from reloading forever.
const RELOAD_KEY = "stale-chunk-reload";
window.addEventListener("vite:preloadError", (event) => {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY));
    if (Date.now() - last < 10_000) return;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(<App />);
