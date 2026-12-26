/**
 * Tape deck: a small lofi player that drops from under the bar, opened by the
 * tape button in the nav (DECK_EVENT). The cassette itself is the interface
 * (press it to play, wind a reel to scrub) and whatever it holds plays through one
 * <audio> element: the site's own tapes or a SomaFM stream. It sits outside
 * the routes, so playback carries across page changes. `m` plays and pauses.
 * It is black with the page's ink by day and by night.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { DECK_EVENT, isTyping } from "@/theme/keymap";
import { readStored } from "@/theme/ink";
import Cassette from "./Cassette";
import { PLAYLIST_URL, STATIONS, type Playlist, type Station } from "./stations";

const STORE_KEY = "nca-deck";

interface Saved {
  volume: number;
  track: number;
  mode: "tapes" | "radio";
}

function loadSaved(): Saved {
  const fallback: Saved = { volume: 0.5, track: 0, mode: "tapes" };
  try {
    const raw = readStored(STORE_KEY);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

const clock = (s: number) =>
  Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "–:––";

// The label is one short line; past this many characters it's cut.
const labelOf = (s: string) => (s.length > 30 ? `${s.slice(0, 29)}…` : s);

/** The bar's tape button: every route mounts its own, so look it up each time. */
const navButton = () => document.querySelector<HTMLButtonElement>(".nav .tape");

export default function LofiPlayer() {
  const saved = useRef(loadSaved()).current;
  const audioRef = useRef<HTMLAudioElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Saved["mode"]>(saved.mode);
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(saved.track);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(NaN);
  const [volume, setVolume] = useState(saved.volume);
  // The station in the deck, or null when it holds a tape.
  const [station, setStation] = useState<Station | null>(null);

  const tracks = useMemo(() => playlist?.tracks ?? [], [playlist]);
  const track = tracks.length ? tracks[index % tracks.length] : null;

  // The playlist is fetched on first use, not on page load.
  const loadPlaylist = useCallback(async () => {
    if (playlist) return playlist;
    try {
      const res = await fetch(PLAYLIST_URL);
      if (!res.ok) throw new Error(String(res.status));
      const list = (await res.json()) as Playlist;
      setPlaylist(list);
      return list;
    } catch {
      setFailed(true);
      setPlaylist({ name: "", tracks: [] });
      return null;
    }
  }, [playlist]);

  useEffect(() => {
    if (open) void loadPlaylist();
  }, [open, loadPlaylist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({ volume, track: index, mode }));
    } catch {
      /* storage blocked: the deck just forgets */
    }
  }, [volume, index, mode]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const load = (src: string) => {
    const audio = audioRef.current!;
    audio.src = src;
    setTime(0);
    setDuration(NaN);
  };

  // A paused stream would keep buffering and come back minutes behind, so
  // pausing the radio hangs up; playing again redials and is live.
  const hangUp = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  };

  const playTape = useCallback(async () => {
    const list = await loadPlaylist();
    const audio = audioRef.current;
    if (!audio || !list?.tracks.length) return;
    if (station || !audio.getAttribute("src")) {
      setStation(null);
      load(list.tracks[index % list.tracks.length].src);
    }
    audio.play().catch(() => setPlaying(false));
  }, [loadPlaylist, index, station]);

  const tuneIn = useCallback((s: Station) => {
    const audio = audioRef.current;
    if (!audio) return;
    setStation(s);
    load(s.stream);
    audio.play().catch(() => setPlaying(false));
  }, []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      if (station) hangUp();
      else audio.pause();
    } else if (station) tuneIn(station);
    else void playTape();
  }, [station, tuneIn, playTape]);

  const go = useCallback(
    (step: number, andPlay = false) => {
      if (!tracks.length) return;
      const next = (index + step + tracks.length) % tracks.length;
      setIndex(next);
      const audio = audioRef.current;
      if (!audio) return;
      const resume = andPlay || station !== null || !audio.paused || audio.ended;
      setStation(null);
      load(tracks[next].src);
      if (resume) audio.play().catch(() => setPlaying(false));
    },
    [tracks, index, station],
  );

  // `m` plays / pauses whatever is in the deck, with the site's usual key guards.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      // Esc also closes from the volume slider, which counts as a field.
      if (isTyping(e.target) && !(e.key === "Escape" && panelRef.current?.contains(e.target as Node))) return;
      if (e.key === "m") {
        e.preventDefault();
        toggle();
      } else if (e.key === "Escape" && open) {
        setOpen(false);
        navButton()?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [toggle, open]);

  useEffect(() => {
    const onDeck = () => setOpen((o) => !o);
    window.addEventListener(DECK_EVENT, onDeck);
    return () => window.removeEventListener(DECK_EVENT, onDeck);
  }, []);

  useEffect(() => {
    navButton()?.setAttribute("aria-expanded", String(open));
  }, [open, pathname]);

  useEffect(() => {
    if (playing) document.documentElement.dataset.tape = "playing";
    else delete document.documentElement.dataset.tape;
  }, [playing]);

  // `inert` isn't in React 18's types; it keeps the closed panel out of the tab order.
  // The panel is far from the nav button in the document, so focus moves into it.
  useEffect(() => {
    panelRef.current?.toggleAttribute("inert", !open);
    if (open) panelRef.current?.focus({ preventScroll: true });
  }, [open]);

  // Clicking anywhere outside closes the panel; playback keeps going.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !navButton()?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const seekable = !station && duration > 0;
  const progress = station ? 0.5 : duration > 0 ? time / duration : 0;

  const seekBy = (dt: number) => {
    const audio = audioRef.current;
    if (audio && seekable) audio.currentTime = Math.min(duration, Math.max(0, audio.currentTime + dt));
  };

  const label = station
    ? `${station.name} · live`
    : track
      ? track.title
      : playlist
        ? "no tapes yet"
        : "loading…";

  return (
    <div className="deck" data-open={open || undefined} data-live={playing || undefined}>
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => go(1)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onError={() => setPlaying(false)}
      />

      <div ref={panelRef} className="deck__panel" role="dialog" aria-label="Music player" tabIndex={-1} data-lenis-prevent>
        <Cassette
          progress={progress}
          label={labelOf(label)}
          playing={playing}
          onToggle={toggle}
          onScrub={seekable ? seekBy : undefined}
        />

        <p className="deck__now" aria-live="polite">
          {station ? (
            <>
              <span className="deck__title">{station.name}</span>
              <span className="deck__meta">
                {station.by} ·{" "}
                <a href={station.home} target="_blank" rel="noreferrer">
                  somafm.com
                </a>
              </span>
            </>
          ) : track ? (
            <>
              <span className="deck__title">{track.title}</span>
              <span className="deck__meta">
                {track.artist}, {track.license}
                {track.source && (
                  <>
                    {" · "}
                    <a href={track.source} target="_blank" rel="noreferrer">
                      source
                    </a>
                  </>
                )}
              </span>
            </>
          ) : (
            <span className="deck__meta">
              {failed || playlist ? "No tapes on the shelf yet. Try the radio." : <>Loading tapes<span className="deck__dots" /></>}
            </span>
          )}
        </p>

        {/* The seek bar; the square is how far along you are. */}
        <div
          className="deck__road"
          data-live-stream={station ? "" : undefined}
          role="slider"
          tabIndex={seekable ? 0 : -1}
          aria-label="Seek"
          aria-disabled={!seekable}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration) || 0}
          aria-valuenow={Math.round(time)}
          aria-valuetext={station ? "live" : `${clock(time)} of ${clock(duration)}`}
          onPointerDown={(e) => {
            const audio = audioRef.current;
            if (!audio || !seekable) return;
            const r = e.currentTarget.getBoundingClientRect();
            audio.currentTime = ((e.clientX - r.left) / r.width) * duration;
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") seekBy(10);
            else if (e.key === "ArrowLeft") seekBy(-10);
            else return;
            e.preventDefault();
          }}
        >
          <span style={{ left: `${progress * 100}%` }} />
        </div>
        <div className="deck__clock">
          <span>{clock(time)}</span>
          <span>{station ? "on air" : tracks.length ? `${(index % tracks.length) + 1} / ${tracks.length}` : ""}</span>
          <span>{station ? "live" : clock(duration)}</span>
        </div>

        {/* Piano keys, centred under the cassette. */}
        <div className="deck__keys">
          <button type="button" onClick={() => go(-1)} disabled={!tracks.length} aria-label="Previous tape">
            rew
          </button>
          <button
            type="button"
            className="deck__key--play"
            aria-pressed={playing}
            onClick={toggle}
            aria-label={playing ? "Pause" : "Play"}
            aria-keyshortcuts="m"
          >
            {playing ? "pause" : "play"}
          </button>
          <button type="button" onClick={() => go(1)} disabled={!tracks.length} aria-label="Next tape">
            ff
          </button>
        </div>
        <label className="deck__vol">
          <span aria-hidden="true">vol</span>
          <span className="sr-only">Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
        </label>

        <div className="deck__source" role="tablist" aria-label="Shelf">
          {(["tapes", "radio"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}>
              {m === "tapes" ? "side a · tapes" : "side b · radio"}
            </button>
          ))}
        </div>

        {/* The shelf: what can go in the deck. */}
        <ol className="deck__choices">
          {mode === "tapes"
            ? tracks.map((t, i) => (
                <li key={t.src}>
                  <button
                    type="button"
                    aria-pressed={!station && i === index % tracks.length}
                    onClick={() => go(i - index, true)}
                  >
                    <span className="deck__choice-no">{i + 1}.</span>
                    <span>
                      {t.title}
                      <span className="deck__meta">{t.artist}</span>
                    </span>
                  </button>
                </li>
              ))
            : STATIONS.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-pressed={station?.id === s.id}
                    onClick={() => (station?.id === s.id && playing ? hangUp() : tuneIn(s))}
                  >
                    <span className="deck__choice-no">{i + 1}.</span>
                    <span>
                      {s.name}
                      <span className="deck__meta">{s.by}</span>
                    </span>
                  </button>
                </li>
              ))}
        </ol>
      </div>

    </div>
  );
}
