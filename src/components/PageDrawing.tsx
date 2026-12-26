import type { ReactNode } from "react";

/**
 * One drawing per page, about what the page holds: a keyboard for Software, a
 * nib mid-line for Writings, a cabinet of specimens for Artifacts, a suit and
 * tie for the CV. Used on the page's home panel and in its page head.
 *
 * Two flat colours, `K` (black) and `A` (the theme's), so every theme works.
 * The viewBox is the part that must always show; the art is drawn well past it
 * on every side and bleeds out to fill whatever shape the frame has.
 */
export type DrawingId = "software" | "writings" | "artifacts" | "cv";

const K = "var(--on-accent)";
const A = "var(--accent)";

type Pt = readonly [number, number];
const n = (v: number) => Math.round(v * 10) / 10;
const pts = (list: readonly Pt[]) => list.map(([x, y]) => `${n(x)},${n(y)}`).join(" ");
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

/* ── Software: a keyboard running out of frame, one key held down ── */

const COS = Math.cos(Math.PI / 6);
/** Keyboard plane (u right-down, v left-down) and height to the page. */
const iso = (u: number, v: number, h = 0): Pt => [(u - v) * COS, (u + v) / 2 - h];

const PITCH = 150;
const GLYPHS: Record<string, string> = {
  "-1,0": "M-16 -24 Q-32 -24 -28 -8 Q-26 0 -38 0 Q-26 0 -28 8 Q-32 24 -16 24 M16 -24 Q32 -24 28 -8 Q26 0 38 0 Q26 0 28 8 Q32 24 16 24",
  "0,-1": "M14 -28 L-14 28",
  "1,0": "M-10 -26 L-16 26 M16 -26 L10 26 M-28 -10 H28 M-28 10 H28",
  "0,1": "M0 -26 V26 M-26 0 H26",
  "-1,-1": "M-26 -8 H26 M-26 10 H26",
  "1,1": "M26 -22 V8 H-24 M-10 -8 L-26 8 L-10 24",
  "-1,1": "M20 -26 L-18 0 L20 26",
  "1,-1": "M-20 -26 L18 0 L-20 26",
  "2,0": "M-24 0 H24",
  "-2,0": "M0 -26 V26 M-23 -13 L23 13 M-23 13 L23 -13",
};

const Key = ({ i, j }: { i: number; j: number }) => {
  const down = i === 0 && j === 0;
  const h = down ? 12 : 46;
  const [u, v] = [i * PITCH, j * PITCH];
  const base = 66;
  const top = 50;
  const T = ([[-top, -top], [top, -top], [top, top], [-top, top]] as const).map(([a, b]) => iso(u + a, v + b, h));
  const B = ([[base, -base], [base, base], [-base, base]] as const).map(([a, b]) => iso(u + a, v + b));
  const glyph = down ? "M-30 -20 L-8 0 L-30 20 M4 22 H32" : GLYPHS[`${i},${j}`];
  const [cx, cy] = iso(u, v, h);
  // The right-hand side is cut with strokes, the left one is left solid black.
  const cuts = range(1, 7).map((k) => {
    const t = k / 7;
    const from: Pt = [T[1][0] + (T[2][0] - T[1][0]) * t, T[1][1] + (T[2][1] - T[1][1]) * t];
    const to: Pt = [B[0][0] + (B[1][0] - B[0][0]) * t, B[0][1] + (B[1][1] - B[0][1]) * t];
    const end: Pt = [from[0] + (to[0] - from[0]) * 0.86, from[1] + (to[1] - from[1]) * 0.86];
    return pts([[from[0] - 3.4, from[1] + 1.7], [from[0] + 3.4, from[1] - 1.7], end]);
  });
  return (
    <g>
      <polygon points={pts([T[0], T[1], B[0], B[1], B[2], T[3]])} fill={K} stroke={K} strokeWidth={8} strokeLinejoin="round" />
      {!down && cuts.map((c) => <polygon key={c} points={c} fill={A} />)}
      <polygon points={pts(T)} fill={down ? K : A} stroke={down ? A : K} strokeWidth={down ? 6 : 5} strokeLinejoin="round" />
      {glyph && (
        <path
          d={glyph}
          transform={`matrix(${n(COS * 100) / 100} 0.5 ${-n(COS * 100) / 100} 0.5 ${n(cx)} ${n(cy)}) rotate(-90)`}
          fill="none"
          stroke={down ? A : K}
          strokeWidth={9}
        />
      )}
    </g>
  );
};

const KEYS = range(-9, 10)
  .flatMap((i) => range(-9, 10).map((j) => [i, j] as const))
  .filter(([i, j]) => Math.abs(i - j) <= 9 && Math.abs(i + j) <= 9)
  .sort((a, b) => a[0] + a[1] - (b[0] + b[1]));

const Software = () => (
  <>
    <rect x={-1600} y={-1000} width={3200} height={2000} fill={K} />
    {KEYS.map(([i, j]) => <Key key={`${i},${j}`} i={i} j={j} />)}
  </>
);

/* ── Writings: a nib part-way through a line ── */

/** One written line, ending exactly at `end`: leaning loops of varying height, broken into words. */
const script = (end: number, y: number, seed: number) => {
  let x = end;
  let d = "";
  for (let k = 0, word = 0; x > -1300; k++, word++) {
    const r = Math.abs(Math.sin((k + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1;
    if (word > 3 && r > 0.72) {
      x -= 40;
      word = -1;
      continue;
    }
    const w = 21 + r * 9;
    const tall = r > 0.8 ? 74 : r < 0.12 ? -46 : 25 + r * 10;
    // One loop, right to left: a circle drawn while the hand moves on.
    for (let s = word ? 1 : 0; s <= 12; s++) {
      const t = s / 12;
      const up = (tall * (1 - Math.cos(t * 2 * Math.PI))) / 2;
      d += `${word || s ? "L" : "M"}${n(x - w * t - Math.sin(t * 2 * Math.PI) * 9 + up * 0.32)} ${n(y - up)}`;
    }
    x -= w;
  }
  return d;
};

const LINE = 112;

const Writings = () => (
  <>
    <rect x={-1600} y={-1200} width={3200} height={2400} fill={A} />
    {range(-10, 11).map((k) => <rect key={k} x={-1600} y={k * LINE + 13} width={3200} height={3} fill={K} />)}
    {range(-10, 0).map((k) => (
      <path key={k} d={script(1500, k * LINE, k + 20)} fill="none" stroke={K} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
    ))}
    <path d={script(0, 0, 4)} fill="none" stroke={K} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
    {/* Drawn upright with its point at the origin, then leant over the page. */}
    <g transform="rotate(38)">
      <path d="M0 0 C-26 -96 -112 -176 -112 -300 C-112 -372 -92 -420 -84 -470 L-84 -1700 H84 L84 -470 C92 -420 112 -372 112 -300 C112 -176 26 -96 0 0Z" fill={K} stroke={A} strokeWidth={16} paintOrder="stroke" />
      <path d="M0 -14 V-262" stroke={A} strokeWidth={6} />
      <circle cy={-284} r={23} fill={A} />
      {/* Light along the right shoulder, cut as wedges. */}
      {range(0, 13).map((k) => {
        const y = -170 - k * 21;
        const edge = 100 - Math.max(0, 5 - k) * 11;
        return <polygon key={k} points={pts([[edge, y - 5], [edge, y + 5], [edge - 52 + Math.abs(k - 6) * 4, y + 2]])} fill={A} />;
      })}
      <rect x={-84} y={-496} width={168} height={12} fill={A} />
      <rect x={-84} y={-524} width={168} height={6} fill={A} />
      <polygon points="42,-560 58,-560 58,-1700 42,-1700" fill={A} />
      <polygon points="26,-600 31,-600 31,-1700 26,-1700" fill={A} />
    </g>
  </>
);

/* ── Artifacts: a cabinet, one odd thing to a box ── */

const BOX = 300;

const Globe = () => (
  <>
    <path d="M-60 118 H60 L40 98 H-40Z M-7 70 H7 V100 H-7Z" fill={K} />
    <path d="M-62 -78 A100 100 0 1 0 74 68" fill="none" stroke={K} strokeWidth={9} />
    <circle cy={-6} r={80} fill={K} />
    <g fill="none" stroke={A} strokeWidth={4} transform="rotate(22 0 -6)">
      <ellipse cy={-6} rx={28} ry={80} />
      <ellipse cy={-6} rx={58} ry={80} />
      <path d="M-80 -6 H80 M-69 -46 H69 M-69 34 H69" />
    </g>
  </>
);

const Solid = () => {
  const hex = range(0, 6).map((k): Pt => [Math.sin((k * Math.PI) / 3) * 104, -Math.cos((k * Math.PI) / 3) * 104 + 12]);
  const tri = [0, 2, 4].map((k): Pt => [Math.sin((k * Math.PI) / 3) * 58, -Math.cos((k * Math.PI) / 3) * 58 + 12]);
  const [a, b, c] = tri;
  return (
    <g stroke={K} strokeWidth={6} strokeLinejoin="round">
      <polygon points={pts(hex)} fill={K} />
      <polygon points={pts([hex[0], hex[1], a])} fill={A} />
      <polygon points={pts([hex[1], a, b])} fill={A} />
      <polygon points={pts([hex[0], hex[5], a])} fill={A} />
      <polygon points={pts(tri)} fill={A} />
      {range(1, 7).map((k) => {
        const t = k / 7;
        return <line key={k} x1={c[0] + (a[0] - c[0]) * t} y1={c[1] + (a[1] - c[1]) * t} x2={c[0] + (b[0] - c[0]) * t} y2={c[1] + (b[1] - c[1]) * t} />;
      })}
      <path d={`M${pts([hex[5], c])} M${pts([hex[4], c])} M${pts([hex[3], c])} M${pts([hex[3], b])} M${pts([hex[2], b])}`} stroke={A} fill="none" />
    </g>
  );
};

/** An ammonite: a growing spiral, ribbed. */
const Shell = () => {
  const at = (t: number, k = 1): Pt => {
    const r = 9 * Math.exp(0.155 * t) * k;
    return [Math.cos(t) * r - 8, Math.sin(t) * r + 14];
  };
  const turn = Math.PI * 2;
  const end = turn * 2.5;
  const steps = range(0, 101).map((k) => (end * k) / 100);
  return (
    <>
      <polygon points={pts([...steps.map((t) => at(t)), ...steps.slice().reverse().map((t) => at(t, 0.36))])} fill={K} stroke={K} strokeWidth={5} />
      <polyline points={pts(steps.map((t) => at(t, 0.4)))} fill="none" stroke={A} strokeWidth={5} />
      {range(0, 40).map((k) => {
        const t = turn * 0.7 + k * 0.29;
        return t < end - 0.1 && <polygon key={k} points={pts([at(t - 0.045, 0.95), at(t + 0.045, 0.95), at(t - 0.12, 0.56)])} fill={A} />;
      })}
    </>
  );
};

const Jar = () => (
  <>
    <path d="M-34 -108 H34 V-92 H22 V-62 C74 -44 86 0 66 44 C52 78 34 92 32 106 H46 V118 H-46 V106 H-32 C-34 92 -52 78 -66 44 C-86 0 -74 -44 -22 -62 V-92 H-34Z" fill={K} />
    <path d="M-22 -84 C-86 -92 -92 -26 -70 -14 M22 -84 C86 -92 92 -26 70 -14" fill="none" stroke={K} strokeWidth={11} />
    <path d="M-68 -14 H68 M-68 34 H68" stroke={A} strokeWidth={5} />
    <path d="M-62 24 L-46 -4 L-30 24 L-14 -4 L2 24 L18 -4 L34 24 L50 -4 L62 18" fill="none" stroke={A} strokeWidth={6} />
  </>
);

/** A mountain kept under glass. */
const Peak = () => (
  <>
    <path d="M-84 92 V-20 A84 84 0 0 1 84 -20 V92" fill="none" stroke={K} strokeWidth={7} />
    <circle cy={-112} r={9} fill={K} />
    <polygon points="-74,92 -30,8 -14,28 14,-46 44,24 54,14 76,92" fill={K} />
    <polygon points="14,-46 -2,-6 10,-14 16,0 24,-10 33,-2" fill={A} />
    {range(0, 5).map((k) => <polygon key={k} points={pts([[22 + k * 9, 14 + k * 8], [27 + k * 9, 14 + k * 8], [30 + k * 8, 78]])} fill={A} />)}
    <path d="M-100 92 H100 V118 H-100Z" fill={K} />
  </>
);

const Dial = () => (
  <>
    <circle cy={8} r={102} fill={K} />
    <circle cy={8} r={82} fill={A} />
    {range(0, 24).map((k) => (
      <rect key={k} x={-2.5} y={-68} width={5} height={k % 6 ? 11 : 24} transform={`translate(0 8) rotate(${k * 15})`} fill={K} />
    ))}
    <g transform="translate(0 8) rotate(38)">
      <polygon points="0,-60 15,0 -15,0" fill={K} />
      <polygon points="0,60 15,0 -15,0" fill={A} stroke={K} strokeWidth={5} />
      <circle r={6} fill={A} />
    </g>
    <path d="M-16 -112 H16 V-92 H-16Z" fill={K} />
  </>
);

const SPECIMENS = [Globe, Shell, Solid, Jar, Peak, Dial];

const Artifacts = () => (
  <>
    <rect x={-1650} y={-1050} width={3300} height={2100} fill={K} />
    {range(-5, 5).flatMap((i) =>
      range(-3, 3).map((j) => {
        const Thing = SPECIMENS[(((i + j * 2) % 6) + 6) % 6];
        return (
          <g key={`${i},${j}`} transform={`translate(${(i + 0.5) * BOX} ${(j + 0.5) * BOX})`}>
            <rect x={-138} y={-138} width={276} height={276} fill={A} />
            {/* The box is deep: shade falls from its left wall and lid. */}
            {range(0, 11).map((k) => (
              <polygon key={k} points={pts([[-138, -138 + k * 25], [-138, -128 + k * 25], [-104 + (k % 2) * -10, -122 + k * 25]])} fill={K} />
            ))}
            <rect x={-138} y={-138} width={276} height={12} fill={K} />
            <g transform="translate(6 14) scale(0.96)"><Thing /></g>
          </g>
        );
      }),
    )}
  </>
);

/* ── CV: the formal version ── */

const TIE = "M-30 -118 H30 L20 -52 L62 330 L0 408 L-62 330 L-20 -52Z";

const Suit = () => (
  <>
    <rect x={-1600} y={-1200} width={3200} height={2600} fill={A} />
    {range(-40, 24).map((k) => <rect key={k} x={-1600} y={k * 26} width={3200} height={4 + Math.max(0, k + 16) * 0.7} fill={K} />)}
    <defs>
      <clipPath id="cv-tie"><path d={TIE} /></clipPath>
      <clipPath id="cv-coat"><path d="M-112 -190 C-190 -120 -420 -90 -560 -10 C-680 60 -720 300 -740 1400 H740 C720 300 680 60 560 -10 C420 -90 190 -120 112 -190Z" /></clipPath>
    </defs>
    {/* Coat, pinstriped. */}
    <g clipPath="url(#cv-coat)">
      <rect x={-800} y={-300} width={1600} height={1700} fill={K} />
      {range(-13, 14).map((k) => <rect key={k} x={k * 56 - 1.5} y={-300} width={3} height={1700} fill={A} />)}
    </g>
    {/* Shirt, and the dark inside of the collar where a neck would be. */}
    <polygon points="-112,-190 112,-190 150,-60 0,520 -150,-60" fill={A} />
    <path d="M-104 -206 Q0 -250 104 -206 L40 -112 H-40Z" fill={K} stroke={A} strokeWidth={7} />
    <path d="M-66 -196 Q0 -218 66 -196" fill="none" stroke={A} strokeWidth={5} />
    <path d="M-112 60 L-70 230 M112 60 L70 230 M-84 20 L-52 160 M84 20 L52 160" stroke={K} strokeWidth={5} />
    {/* Tie. */}
    <path d={TIE} fill={K} stroke={A} strokeWidth={12} paintOrder="stroke" />
    <g clipPath="url(#cv-tie)">
      {range(0, 8).map((k) => <polygon key={k} points={pts([[-90, 40 + k * 62], [90, -40 + k * 62], [90, -22 + k * 62], [-90, 58 + k * 62]])} fill={A} />)}
      <path d="M-40 -50 H40" stroke={A} strokeWidth={7} />
    </g>
    {/* Collar wings. */}
    <g fill={A} stroke={K} strokeWidth={9} strokeLinejoin="round">
      <polygon points="-108,-212 -26,-112 -92,14 -158,-138" />
      <polygon points="108,-212 26,-112 92,14 158,-138" />
    </g>
    {/* Lapels, notched. */}
    <g fill={K} stroke={A} strokeWidth={7} strokeLinejoin="round">
      <path d="M-132 -188 L-236 -92 L-196 -40 L-290 -26 L-222 250 L0 560 L-128 60 L-164 -110Z" />
      <path d="M132 -188 L236 -92 L196 -40 L290 -26 L222 250 L0 560 L128 60 L164 -110Z" />
    </g>
    {range(0, 9).map((k) => (
      <g key={k} fill={A}>
        <polygon points={pts([[-268 + k * 9, 12 + k * 28], [-266 + k * 9, 20 + k * 28], [-206 + k * 10, 30 + k * 30]])} />
        <polygon points={pts([[268 - k * 9, 12 + k * 28], [266 - k * 9, 20 + k * 28], [206 - k * 10, 30 + k * 30]])} />
      </g>
    ))}
    {/* Pocket square. */}
    <polygon points="318,150 344,84 372,128 404,72 428,150" fill={A} stroke={K} strokeWidth={6} strokeLinejoin="round" />
    <polygon points="304,150 446,138 448,168 306,180" fill={K} stroke={A} strokeWidth={6} />
    <circle cy={600} r={17} fill={A} />
  </>
);

/** `home` and `head` are the part of the drawing each place must show: x, y, width, height. */
const DRAWINGS: Record<DrawingId, { art: () => ReactNode; home: string; head: string }> = {
  software: { art: Software, home: "-250 -235 500 470", head: "-330 -180 660 330" },
  writings: { art: Writings, home: "-190 -400 500 500", head: "-300 -300 640 360" },
  artifacts: { art: Artifacts, home: "-300 -300 600 600", head: "-450 -160 900 330" },
  cv: { art: Suit, home: "-250 -270 500 640", head: "-330 -240 660 420" },
};

const PageDrawing = ({ page, place }: { page: DrawingId; place: "home" | "head" }) => {
  const { art: Art, [place]: viewBox } = DRAWINGS[page];
  return (
    <span className="drawing" aria-hidden="true">
      <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet" focusable="false">
        <Art />
      </svg>
    </span>
  );
};

export default PageDrawing;
