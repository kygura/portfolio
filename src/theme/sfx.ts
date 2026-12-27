/**
 * Synthesised sound effects (no audio files). One short motif per palette,
 * pitched by family: Hearth low and warm, Grove in the middle, Tide bright and
 * high, Signal dry clicks and blips. Browsers only allow audio after a gesture,
 * and switches always come from one, so the context is created lazily on first
 * use.
 */
import type { Accent } from "./accent";

interface Voice {
  /** Note frequencies in Hz, played as a quick arpeggio. */
  notes: number[];
  wave: OscillatorType;
  /** Seconds between notes. */
  step: number;
  /** Seconds each note rings. */
  decay: number;
}

const VOICES: Record<Accent["id"], Voice> = {
  manuscript: { notes: [247, 311, 370], wave: "triangle", step: 0.06, decay: 0.4 },
  torch: { notes: [294, 370, 440], wave: "sine", step: 0.06, decay: 0.4 },
  madder: { notes: [196, 294], wave: "triangle", step: 0.07, decay: 0.45 },
  sunset: { notes: [262, 330, 392, 523], wave: "triangle", step: 0.07, decay: 0.48 },
  saffron: { notes: [311, 392, 466], wave: "triangle", step: 0.06, decay: 0.44 },
  lichen: { notes: [349, 440, 523], wave: "sine", step: 0.055, decay: 0.38 },
  willow: { notes: [370, 466, 554], wave: "sine", step: 0.055, decay: 0.4 },
  moss: { notes: [330, 392, 494], wave: "triangle", step: 0.06, decay: 0.42 },
  sage: { notes: [330, 415, 494], wave: "sine", step: 0.065, decay: 0.46 },
  jade: { notes: [392, 494, 587], wave: "sine", step: 0.05, decay: 0.38 },
  astral: { notes: [523, 659, 784, 1047], wave: "sine", step: 0.05, decay: 0.36 },
  azure: { notes: [494, 622, 740, 988], wave: "sine", step: 0.05, decay: 0.36 },
  iris: { notes: [466, 587, 698, 932], wave: "sine", step: 0.055, decay: 0.4 },
  orchid: { notes: [440, 554, 659, 880], wave: "sine", step: 0.06, decay: 0.42 },
  mauve: { notes: [415, 523, 622, 831], wave: "triangle", step: 0.065, decay: 0.44 },
  mono: { notes: [180], wave: "square", step: 0, decay: 0.06 },
  phosphor: { notes: [1320, 1760], wave: "square", step: 0.04, decay: 0.05 },
  vermilion: { notes: [140, 110], wave: "sawtooth", step: 0.05, decay: 0.08 },
  sodium: { notes: [880, 880], wave: "square", step: 0.09, decay: 0.05 },
  ultramarine: { notes: [520, 780], wave: "square", step: 0.045, decay: 0.06 },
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

export function playAccentSfx(id: Accent["id"]) {
  const ac = context();
  if (!ac) return;
  const v = VOICES[id];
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

/** Semitones above A3 for each volume bar: a pentatonic climb. */
const VOLUME_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

/**
 * The volume moving between two levels: a note for each bar crossed, rising or
 * falling, as loud as the level it stands for. Reaching silence is a low thud.
 */
export function playVolumeSfx(from: number, to: number, steps: number) {
  const ac = context();
  if (!ac || from === to) return;
  const up = to > from;
  const t0 = ac.currentTime;
  for (let n = 0; n < Math.abs(to - from); n++) {
    // Going up a bar sounds that bar; coming down sounds the one now on top.
    const level = up ? from + 1 + n : from - 1 - n;
    const t = t0 + n * 0.022;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const peak = level ? LEVEL * (0.3 + (0.7 * level) / steps) : LEVEL;
    const decay = level ? 0.09 : 0.14;
    osc.type = up ? "triangle" : "sine";
    if (level) osc.frequency.value = 220 * 2 ** ((VOLUME_SCALE[level - 1] ?? 21) / 12);
    else {
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + decay);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + decay + 0.02);
  }
}
