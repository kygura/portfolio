import { createRoot } from "react-dom/client";
import App from "./App";
import "./bebop.css";
import "./windows.css";
import "./toc.css";

/**
 * The bebop edition, served at /bebop from its own HTML page (bebop.html). It
 * shares the main site's content and a few components, but none of its
 * stylesheet, so neither look can leak into the other.
 */
createRoot(document.getElementById("root")!).render(<App />);
