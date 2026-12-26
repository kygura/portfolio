
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Minus, Terminal as TerminalIcon } from "lucide-react";
import { IconClose } from "./icons";
import "@/styles/terminal.css";

type HistoryItem = {
  type: "command" | "output";
  content: React.ReactNode;
};

/** The names `theme` accepts; terminal.css says what each one looks like. */
const THEMES = ["survey", "tokyo-night", "catppuccin", "minimal"] as const;
type TerminalTheme = (typeof THEMES)[number];

const isTheme = (name: string | null): name is TerminalTheme => THEMES.includes(name as TerminalTheme);

interface TerminalProps {
  /** Mount already open — the host lazily loads this chunk on first invocation. */
  defaultOpen?: boolean;
}

export const Terminal = ({ defaultOpen = false }: TerminalProps = {}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [input, setInput] = useState("");
  const [theme, setTheme] = useState<TerminalTheme>(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("terminal-theme");
    } catch {
      /* storage blocked */
    }
    return isTheme(saved) ? saved : "survey";
  });
  const [history, setHistory] = useState<HistoryItem[]>([
    {
      type: "output",
      content: (
        <span>
          Welcome to the <span className="term__hi">N.CA</span> terminal{" "}
          <span className="term__hi">v1.0.0</span>
        </span>
      ),
    },
    {
      type: "output",
      content: (
        <span>
          Type <span className="term__hi">help</span> for available
          commands.
        </span>
      ),
    },
  ]);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Toggle visibility with Ctrl+K or Backtick
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.key === "k") || e.key === "`") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Scroll to bottom on history update
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [history]);

  // Simple Levenshtein distance for fuzzy matching
  const getLevenshteinDistance = (str1: string, str2: string): number => {
    const matrix: number[][] = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  };

  const findClosestTheme = (input: string): TerminalTheme | null => {
        let minDistance = Infinity;
    let closestTheme: TerminalTheme | null = null;

    for (const themeName of THEMES) {
      const distance = getLevenshteinDistance(input.toLowerCase(), themeName);
      if (distance < minDistance) {
        minDistance = distance;
        closestTheme = themeName;
      }
    }

    // Only suggest if the distance is reasonable (<=3 for typos)
    return minDistance <= 3 ? closestTheme : null;
  };

  const handleCommand = (cmd: string) => {
    const parts = cmd.trim().split(" ");
    const command = parts[0].toLowerCase();
    const args = parts.slice(1);

    const newHistory: HistoryItem[] = [
      ...history,
      { type: "command", content: cmd },
    ];

    switch (command) {
      case "help":
        newHistory.push({
          type: "output",
          content: (
            <div className="term__col">
              <div className="term__hi">Available commands:</div>
              <div className="term__help">
                <span className="term__hi">help</span>
                <span>Show this help message</span>

                <span className="term__hi">ls</span>
                <span>List available pages</span>

                <span className="term__hi">cd</span>
                <span>Navigate to a page (usage: cd [page])</span>

                <span className="term__hi">theme</span>
                <span>Change terminal theme (usage: theme [name])</span>

                <span className="term__hi">whoami</span>
                <span>Display current user</span>

                <span className="term__hi">date</span>
                <span>Show current date/time</span>

                <span className="term__hi">clear</span>
                <span>Clear terminal history</span>

                <span className="term__hi">exit</span>
                <span>Close terminal</span>
              </div>
            </div>
          ),
        });
        break;
      case "ls":
        newHistory.push({
          type: "output",
          content: (
            <div className="term__row">
              <span className="term__hi">index</span>
              <span className="term__hi">writings</span>
              <span className="term__hi">projects</span>
              <span className="term__hi">artifacts</span>
              <span className="term__hi">scenes</span>
            </div>
          ),
        });
        break;
      case "cd":
      case "goto":
        if (args.length === 0) {
          newHistory.push({
            type: "output",
            content: (
              <span>
                Usage: <span className="term__hi">cd [page]</span>
              </span>
            ),
          });
        } else {
          const target = args[0].toLowerCase();
          const routes: Record<string, string> = {
            index: "/",
            home: "/",
            writings: "/writings",
            projects: "/projects",
            artifacts: "/artifacts",
            gallery: "/artifacts",
            scenes: "/",
          };

          if (routes[target]) {
            newHistory.push({
              type: "output",
              content: (
                <span>
                  Navigating to <span className="term__hi">{target}</span>
                  ...
                </span>
              ),
            });
            navigate(routes[target]);
            setIsOpen(false); // Optional: close on navigation
          } else {
            newHistory.push({
              type: "output",
              content: (
                <span className="term__error">
                  Directory not found: {target}
                </span>
              ),
            });
          }
        }
        break;
      case "whoami":
        newHistory.push({
          type: "output",
          content: (
            <span className="term__hi">Only you can ever truly know yourself.</span>
          ),
        });
        break;
      case "date":
        newHistory.push({
          type: "output",
          content: <span className="term__hi">{new Date().toLocaleString()}</span>,
        });
        break;
      case "theme":
        if (args.length === 0 || args[0] === "list") {
          newHistory.push({
            type: "output",
            content: (
              <div className="term__col">
                <div>Available themes:</div>
                <div className="term__row">
                  <span className="term__hi">survey</span>
                  <span className="term__hi">tokyo-night</span>
                  <span className="term__hi">catppuccin</span>
                  <span className="term__hi">minimal</span>
                </div>
                <div>Current: {theme}</div>
              </div>
            ),
          });
        } else {
          const newTheme = args[0].toLowerCase();
          if (isTheme(newTheme)) {
            setTheme(newTheme);
            try {
              localStorage.setItem("terminal-theme", newTheme);
            } catch {
              /* storage blocked */
            }
            newHistory.push({
              type: "output",
              content: (
                <span>
                  Theme changed to <span className="term__hi">{newTheme}</span>
                </span>
              ),
            });
          } else {
            const suggestion = findClosestTheme(args[0]);
            newHistory.push({
              type: "output",
              content: suggestion ? (
                <span className="term__error">
                  Unknown theme: {args[0]}. Did you mean "<span className="term__hi">{suggestion}</span>"?
                </span>
              ) : (
                <span className="term__error">
                  Unknown theme: {args[0]}. Use "theme list" to see available themes.
                </span>
              ),
            });
          }
        }
        break;
      case "clear":
        setHistory([]);
        return; // Return early to avoid setting history with 'clear' command
      case "exit":
        setIsOpen(false);
        break;
      case "":
        break;
      default:
        newHistory.push({
          type: "output",
          content: (
            <span>
              Command not found: <span className="term__error">{command}</span>
            </span>
          ),
        });
    }

    setHistory(newHistory);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleCommand(input);
      setInput("");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="term-back" onClick={() => setIsOpen(false)}>
      <div className="term" data-skin={theme} onClick={(e) => e.stopPropagation()}>
        <div className="term__bar">
          <div className="term__name">
            <TerminalIcon size={18} strokeWidth={3} />
            <span>guest@nca:~</span>
          </div>
          <div>
            <button onClick={() => setIsOpen(false)}>
              <Minus size={18} strokeWidth={5} />
            </button>
            <button onClick={() => setIsOpen(false)}>
              <IconClose />
            </button>
          </div>
        </div>

        <div className="term__body" data-lenis-prevent onClick={() => inputRef.current?.focus()}>
          {history.map((item, i) => (
            <div key={i} className="term__item">
              {item.type === "command" ? (
                <div className="term__line">
                  <span className="term__prompt">➜</span>
                  <span>~</span>
                  <b>{item.content}</b>
                </div>
              ) : (
                <div className="term__out">{item.content}</div>
              )}
            </div>
          ))}

          <div className="term__line">
            <span className="term__prompt">➜</span>
            <span>~</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
            />
          </div>
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
};
