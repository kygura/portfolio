import { QUOTES_ARRAY } from "../lib/consts";
import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { isTyping } from "@/theme/keymap";
import { cv } from "../../content/cv";
import { IconNext, IconPrev } from "./icons";

function initQuote(list: string[]) {
  const r = Math.floor(Math.random() * list.length);
  return { index: r, content: list[r] };
}

const Footer = () => {
  const [currentQuote, setCurrentQuote] = useState(() => initQuote(QUOTES_ARRAY));

  const handlePrev = useCallback(() => {
    setCurrentQuote((prev) => {
      if (prev.index <= 0) return prev;
      const i = prev.index - 1;
      return { index: i, content: QUOTES_ARRAY[i] };
    });
  }, []);

  const handleNext = useCallback(() => {
    setCurrentQuote((prev) => {
      if (prev.index >= QUOTES_ARRAY.length - 1) return prev;
      const i = prev.index + 1;
      return { index: i, content: QUOTES_ARRAY[i] };
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A key already claimed (the second half of a g-chord) or typed into
      // a field is not a quote key.
      if (e.defaultPrevented || isTyping(e.target)) return;
      if (e.key === "a" || e.key === "A") handlePrev();
      else if (e.key === "d" || e.key === "D") handleNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handlePrev, handleNext]);

  const [line, translation] = currentQuote.content.split("<br>");
  const hasPrev = currentQuote.index > 0;
  const hasNext = currentQuote.index < QUOTES_ARRAY.length - 1;

  return (
    <footer className="foot">
      <div className="wrap q">
        <button type="button" className="sq" onClick={handlePrev} disabled={!hasPrev} aria-label="Previous quote" title="Previous quote (a)">
          <IconPrev />
        </button>
        <p aria-live="polite">
          {line}
          {translation && <span>{translation}</span>}
        </p>
        <button type="button" className="sq" onClick={handleNext} disabled={!hasNext} aria-label="Next quote" title="Next quote (d)">
          <IconNext />
        </button>
      </div>
      <div className="wrap c">
        <p>NCA.ink, Europe, {new Date().getFullYear()}</p>
        <p aria-label={`Quote ${currentQuote.index + 1} of ${QUOTES_ARRAY.length}`}>
          {String(currentQuote.index + 1).padStart(2, "0")}/{QUOTES_ARRAY.length}
        </p>
        <p>
          <a href={`https://${cv.contact.github}`} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a href={`mailto:${cv.contact.email}`}>Email</a>
          <Link to="/cv">CV</Link>
        </p>
      </div>
    </footer>
  );
};

export default Footer;
