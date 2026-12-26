/**
 * Synthesised sound effects (no audio files): a short rising motif for day, a
 * falling one for night. Browsers only allow audio after a gesture, and
 * switches always come from one, so the context is created lazily on first use.
 */
import type { Theme } from "./ink";

interface Voice {
  /** Note frequencies in Hz, played as a quick arpeggio. */
  notes: number[];
  wave: OscillatorType;
  /** Seconds between notes. */
  step: number;
  /** Seconds each note rings. */
  decay: number;
}

const VOICES: Record<Theme, Voice> = {
  day: { notes: [349, 440, 523], wave: "sine", step: 0.055, decay: 0.38 },
  night: { notes: [294, 196], wave: "triangle", step: 0.07, decay: 0.45 },
};

const LEVEL = 0.06;

let ctx: AudioContext | null = null;

/** The shared audio context, created on first use (other synthesised voices reuse it). */
export function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    ctx ??= new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function playThemeSfx(theme: Theme) {
  const ac = context();
  if (!ac) return;
  const v = VOICES[theme];
  const t0 = ac.currentTime;
  v.notes.forEach((freq, i) => {
    const t = t0 + i * v.step;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = v.wave;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(LEVEL, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + v.decay);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + v.decay + 0.02);
  });
}
