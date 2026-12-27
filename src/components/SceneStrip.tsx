import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Search } from "lucide-react";
import { isTyping } from "@/theme/keymap";
import { findScenes, SHEETS } from "@/hero/sheets";

interface Props {
  sheet: number;
  /** What the pointer does in this scene; shown until the find field takes its place. */
  hint: string;
  stageRef: RefObject<HTMLElement>;
  onPick: (i: number) => void;
  /** Start fetching a scene that will probably be picked. */
  onWarm: (i: number) => void;
}

/**
 * The scene picker in the hero strip: every scene as a slanted slice of its
 * still, and a field (`s`) that finds one by name or keyword. Matches stay lit
 * while the rest go dark; ← / → move between them, Enter lands on the open one,
 * and Enter on an empty field lands anywhere.
 */
export default function SceneStrip({ sheet, hint, stageRef, onPick, onWarm }: Props) {
  const [finding, setFinding] = useState(false);
  const [query, setQuery] = useState("");
  /** Which of the matches is open. */
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => findScenes(query), [query]);
  const best = hits.length ? hits[at % hits.length] : -1;

  const open = useCallback(() => {
    setQuery("");
    setAt(0);
    setFinding(true);
  }, []);
  const close = () => setFinding(false);

  useEffect(() => {
    if (finding) input.current?.focus();
  }, [finding]);

  // A short pause first, so typing through a word doesn't fetch a scene per letter.
  useEffect(() => {
    if (best < 0) return;
    const t = window.setTimeout(() => onWarm(best), 200);
    return () => window.clearTimeout(t);
  }, [best, onWarm]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "s" || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const r = stageRef.current?.getBoundingClientRect();
      if (!r || r.bottom < window.innerHeight * 0.4) return;
      e.preventDefault();
      // Focused before the next key arrives, or a quick typist's letters would run as page shortcuts.
      flushSync(open);
      input.current?.focus();
    };
    // On window, so it runs after the document's listeners: `g s` has claimed its `s` by then.
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, stageRef]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") close();
    else if (e.key === "Enter") {
      if (query.trim() && best < 0) return;
      // Nothing typed: anywhere but here.
      onPick(best >= 0 ? best : (sheet + 1 + Math.floor(Math.random() * (SHEETS.length - 1))) % SHEETS.length);
      close();
    } else if (hits.length > 1 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      setAt((n) => (n + (e.key === "ArrowRight" ? 1 : hits.length - 1)) % hits.length);
    } else return;
    e.preventDefault();
  };

  const got = !query.trim() ? "↵ surprise me" : best >= 0 ? `↵ ${SHEETS[best].name}` : "no such place";

  return (
    <div className="slats" data-finding={(finding && query.trim() !== "") || undefined} data-no-orbit>
      <ul className="slats__row" aria-label="All scenes">
        {SHEETS.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              className={[i === sheet && "is-cur", finding && hits.includes(i) && "is-hit", finding && i === best && "is-best"].filter(Boolean).join(" ")}
              aria-label={s.name}
              aria-current={i === sheet || undefined}
              title={s.name}
              onClick={() => onPick(i)}
              onPointerEnter={() => onWarm(i)}
              onFocus={() => onWarm(i)}
            >
              <img src={`/posters/thumbs/${s.id}.webp`} alt="" decoding="async" draggable={false} />
            </button>
          </li>
        ))}
      </ul>
      <div className="slats__find" role="search" aria-label="Scenes">
        <button
          type="button"
          className="slats__open"
          aria-label={finding ? "Close scene search" : "Find a scene"}
          aria-expanded={finding}
          title="Find a scene (s)"
          // Keeps the field from blurring shut just before the click reopens it.
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => (finding ? close() : open())}
        >
          <Search size={14} aria-hidden="true" />
        </button>
        {finding ? (
          <>
            <input
              ref={input}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setAt(0);
              }}
              onKeyDown={onKeyDown}
              onBlur={close}
              placeholder="train, moon, forest"
              aria-label="Find a scene by keyword"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="go"
            />
            <span className="slats__got" role="status">
              {got}
            </span>
          </>
        ) : (
          <span className="hero__scene-hint">{hint}</span>
        )}
      </div>
    </div>
  );
}
