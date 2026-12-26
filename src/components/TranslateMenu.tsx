import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { LANGUAGES, findLanguage } from "../lib/languages";

type TranslateMenuProps = {
  /** Current language (code or name), or null for the original. */
  value: string | null;
  onChange: (lang: string | null) => void;
};

/** Language picker for a post: a list of common languages plus free text. */
const TranslateMenu = ({ value, onChange }: TranslateMenuProps) => {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const current = value ? findLanguage(value) : null;
  const label = value ? current?.native ?? value : "Translate";

  const pick = (lang: string | null) => {
    onChange(lang);
    setOpen(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = custom.trim();
    if (name) {
      pick(findLanguage(name)?.code ?? name);
      setCustom("");
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="go" aria-label={value ? `Translate this post (now ${label})` : "Translate this post"}>
        {label}
      </PopoverTrigger>
      <PopoverContent align="start" className="langs">
        <button type="button" className="langs__item" onClick={() => pick(null)}>
          <span>English</span>
          <span className="langs__hint">original</span>
          {!value && <Check size={18} strokeWidth={4} aria-hidden="true" />}
        </button>
        <div className="langs__list" role="list">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              role="listitem"
              className="langs__item"
              onClick={() => pick(lang.code)}
            >
              <span lang={lang.code}>{lang.native}</span>
              <span className="langs__hint">{lang.name}</span>
              {current?.code === lang.code && <Check size={18} strokeWidth={4} aria-hidden="true" />}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="langs__form">
          <input
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder="Any other language…"
            maxLength={40}
            aria-label="Translate into another language"
          />
        </form>
      </PopoverContent>
    </Popover>
  );
};

export default TranslateMenu;
