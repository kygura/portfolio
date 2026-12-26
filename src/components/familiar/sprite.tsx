/**
 * Bit, an old stone automaton, drawn on an 18×18 grid. Each frame is a list
 * of rows; a character is one cell:
 *   o outline / cracks   s stone   l lit stone   k shaded stone
 *   m loose stones (ears, hands)   v hollow (eye socket)   g moss
 *   r rune glow   w glow core   . empty
 * Stone is paper, shade, glow and moss are the page's ink, and a black outline
 * with a paper one round it keeps Bit readable on any ground.
 */

const BASE = [
  "..........r.......",
  "..................",
  "....gggooooo......",
  "...ogllsssssso....",
  "...olsssssssskko..",
  ".m.olsvvvvvvsko.m.",
  ".m.olsvrwwrvsko.m.",
  ".m.olsvvrrvvsko.m.",
  "...olssosssskko...",
  "....ooooggoooo....",
  ".......kkkk.......",
  ".....oooooooo.....",
  ".....olssssko.....",
  ".mm..olsrrsko..mm.",
  ".mm..olrssrko..mm.",
  ".....ogsrrsko.....",
  "......oooooo......",
  "..................",
];

const withRows = (rows: Record<number, string>) => BASE.map((r, i) => rows[i] ?? r);

const DARK_EYE = {
  0: "..................",
  6: ".m.olsvvvvvvsko.m.",
  7: ".m.olsvvvvvvsko.m.",
};

export const FRAMES = {
  idle: BASE,
  blink: withRows({ 6: ".m.olsvvrrvvsko.m.", 7: ".m.olsvvvvvvsko.m." }),
  step: withRows({ 0: "........r........." }),
  sleep: withRows(DARK_EYE),
  off: withRows({
    ...DARK_EYE,
    13: ".mm..olskksko..mm.",
    14: ".mm..olksskko..mm.",
    15: ".....ogskksko.....",
  }),
  happy: withRows({
    0: "..........w.......",
    6: ".m.olsvwwwwvsko.m.",
    7: ".m.olsvrrrrvsko.m.",
    13: ".mm..olswwsko..mm.",
  }),
} as const;

export type FrameName = keyof typeof FRAMES;

const FILL: Record<string, string> = {
  o: "var(--black)",
  s: "var(--white)",
  l: "var(--white)",
  k: "var(--spot)",
  m: "var(--spot)",
  v: "var(--black)",
  g: "var(--spot)",
  r: "var(--spot)",
  w: "var(--white)",
};

export const SPRITE_W = 18;
export const SPRITE_H = 18;
/** Cells of outline round the drawing: black, then paper. */
const RING = 2;

export function Sprite({ frame, scale = 3 }: { frame: FrameName; scale?: number }) {
  const rows = FRAMES[frame];
  const filled = (x: number, y: number) => (rows[y]?.[x] ?? ".") !== ".";
  const near = (x: number, y: number, d: number) => {
    for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (filled(x + dx, y + dy)) return true;
    return false;
  };
  const w = SPRITE_W + 2 * RING;
  const h = SPRITE_H + 2 * RING;
  return (
    <svg
      width={w * scale}
      height={h * scale}
      viewBox={`${-RING} ${-RING} ${w} ${h}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {Array.from({ length: w * h }, (_, i) => {
        const x = (i % w) - RING;
        const y = Math.floor(i / w) - RING;
        const fill = filled(x, y)
          ? FILL[rows[y][x]]
          : near(x, y, 1)
            ? "var(--black)"
            : near(x, y, 2)
              ? "var(--bit-halo)"
              : null;
        // `style`, so the halo's custom property resolves as it changes.
        return fill && <rect key={i} x={x} y={y} width={1} height={1} style={{ fill }} />;
      })}
    </svg>
  );
}
