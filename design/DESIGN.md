# Manga ink (current look)

This section replaces everything below about colour, palettes, type, the dither pass and page layout. The older notes stay for the scenes and their behaviour.

- **Colour:** black, paper and five inks (red, marigold, sky, rose, sea). One ink per screen, set with `usePageInk` (`src/theme/ink.ts`): home takes its scene's ink (`src/hero/sheets.ts`), Software sky, Artifacts rose, each cluster and its essays their own, the CV none. Text on an ink is always black.
- **Day and night:** day is an ink field with black type, night a black field with ink type. One attribute, `data-theme="night"`, stored as `nca-theme`; keys `t`, `1`, `2`.
- **Type:** Dela Gothic One for names and headings, League Gothic for numerals, Zen Kaku Gothic New for UI (15px at least), Source Serif 4 for essays, Fragment Mono for code only.
- **Shape:** one slant (`--cut`), one gap (`--gap`), 5px rules. No radius, shadow or gradient.
- **Motion:** hard `steps()` on an 80ms beat. Reduced motion shows the final state.
- **Scenes:** drawn at a modest size, then printed as black ink on a clear canvas (`src/hero/engine/ink-pass.ts`); the page's ink is the paper. A scene can tune its own `print` tones. After changing one, run `npm run posters`.
- **CSS:** tokens and shared parts in `src/index.css`, everything else in `src/styles/`.

---

# NCA Ventures · design brief

Source of truth for the look: `design/mock/ruins-mock.html` (approved). This file records what was carried into the site and what was left out, so later changes can be checked against it.

## World and tokens

One dark world, no light theme. A survey sheet: slate ground with a green-blue bias, bone-coloured ink, hairline rules, square corners everywhere, a faint 48px grid behind content.

| Token | Value | Use |
| --- | --- | --- |
| `--bg` / `--bg-2` / `--sheet` / `--code` | `#111617` / `#161d1f` / `#1a2224` / `#0c1112` | ground, bars, selected rows, code and status line |
| `--ink` / `--ink-2` / `--ink-3` | `#e0d9c8` / `#aab1a7` / `#75817b` | text, secondary text, labels |
| `--rule` / `--rule-2` | `#2b3739` / `#3d4b4d` | hairlines |
| `--accent` / `--accent-deep` / `--on-accent` | per variant | links, keys, selection, fills |

The only fills are the accent and the sheet. Corners are square and shadows flat everywhere: `--radius: 0`, and `tailwind.config.ts` overrides every `rounded-*`/`shadow-*` step to 0/none. Tokens live in `src/index.css`. The names the existing components already read (`--bg-primary`, `--text-primary`, `--accent-amber`, `--border-muted`, …) are aliases onto the palette, and the shadcn HSL tokens are remapped too (the kit's accent is `--ui-accent`, fed by `--accent-h`, so `bg-accent/50` style modifiers follow the accent switch). `next-themes` is forced to dark; there is no light theme. Accent state: `src/theme/accent.ts`.

### Accent variants

Twenty palettes in four families of five. A family is defined by the character of its ground: warm, green, cold, or neutral black. Inside a family the palettes run in order of accent hue, so each row of the picker is one slice of the colour wheel and the four rows together cover it. Every palette swaps the whole sheet (ground, ink, rules, danger, shadcn kit tokens, surface texture), not only the highlight, and all of them sit on the same lightness ladder: ground about 8% (Signal about 5.5%), card 10%, sheet 13.5%, rules 17.5% and 25%, ink 88%. Accent on ground is at least 5.6:1 and the faintest ink at least 4:1.

From 1024px the picker is a strip at the right of the nav bar with one bar per family, a hairline between them. Each bar is a button drawn as its five accents side by side, so the strip reads as one spectrum, with the active palette's segment outlined. Clicking a bar opens a dropdown of fixed width under it with the family's five palettes as squares and a tag naming the one under the pointer; it stays open while you pick, and a click anywhere outside, focus leaving the strip, or Escape closes it. Nothing in the strip moves or resizes when a family opens or a palette changes, so the bar under the pointer never changes (checked across all twenty picks at 1024px and 1440px). Under 1024px (tablets and phones alike) it folds into one swatch (the palette's ground split with its accent) that opens a panel with all twenty palettes in spectrum order, grouped by family in hue order with the family names under their groups; the head names the current palette. On tablets it is one row (swatches about 26px wide); on phones it wraps into two rows of two families, so each swatch is about 30 by 44px. The panel stays open on a pick so palettes can be compared against the live page, and a tap anywhere outside it closes it. Keys `1`–`4` pick a family; pressing the same key again steps through it. `t` cycles all twenty. The command palette lists them under `Theme · <family>`.

Stored in `localStorage["nca-accent-v2"]` as the variant id (the older `nca-accent` index key is still read once and mapped). Guarded with try/catch; an inline script in `index.html` applies it, and the matching `theme-color`, before first paint. One switch rewrites the CSS tokens and the hero's shader uniforms (accent, deep accent, fog, zenith). Where the browser supports view transitions, the new palette opens as a circle from the clicked chip (`vtReveal`); under reduced motion it swaps at once. It also plays a short synthesised motif (`src/theme/sfx.ts`, Web Audio, no files), pitched by family.

Palette data lives in `src/theme/accent.ts` (`FAMILIES`, `ACCENTS`); tokens in `src/index.css` under `:root[data-accent="…"]`.

**Hearth** (warm, lamp-lit; rose to gold)
- Rose `#e5787f` (`madder`): oxblood wine ground, blush ink.
- Manuscript `#e08a62` (`manuscript`): warm brown ground, paper ink, clay accent.
- Sunset `#f4945c` (`sunset`): plum ground, cream ink, an apricot accent over a magenta wash.
- Amber `#eaa24c` (`torch`): plum-black dusk with a lamp-glow falling from the top edge.
- Saffron `#f0c14b` (`saffron`): tobacco-brown ledger with faint ruled lines, cream ink, gold-leaf accent.

**Grove** (living green; olive to jade)
- Lichen `#bcc77c` (default, `:root`): slate ground with a green-blue bias, bone ink.
- Willow `#a6d65e` (`willow`): olive-black ground, straw ink, leaf-green accent, a glow from above.
- Moss `#7fcf8a` (`moss`): green-black forest floor, a fern accent, a faint glow rising from the bottom.
- Sage `#9cc5ad` (`sage`): grey-green stone, linen ink, the most muted accent in the set.
- Jade `#5ad6ad` (`jade`): teal-black, celadon ink, mint accent.

**Tide** (cold, after dark; cyan to mauve)
- Sky `#86d3dc` (`astral`): navy blueprint with a drafting grid.
- Azure `#6fa8ff` (`azure`): cobalt-black deep water, ice ink, clear blue accent.
- Iris `#a99cf5` (`iris`): indigo night, lavender ink, periwinkle accent.
- Orchid `#cd92f2` (`orchid`): aubergine ground, lilac ink, orchid accent.
- Mauve `#ee8fcf` (`mauve`): mulberry ground, pink-grey ink, mauve accent over a magenta wash.

**Signal** (stark, one colour; grey, then red to blue)
- Graphite `#d4d4d4` (`mono`): pure grays, no hue anywhere; errors read as the brightest ink.
- Vermilion `#ff5a3c` (`vermilion`): soot-black ground, bone ink, one hot red like a seal stamp.
- Sodium `#ffc21a` (`sodium`): warm black like asphalt under a streetlamp, one hazard yellow.
- Phosphor `#5cf08a` (`phosphor`): green-screen terminal, near-black ground with faint scanlines.
- Ultramarine `#6680ff` (`ultramarine`): blue-black carbon, cool bone ink, one pure blue.

The surface texture is two tokens, `--tex` and `--tex-size`, which `body` reads; a variant that sets both changes the page's texture. Fonts and layout stay as they are in every variant.

## Type

- **Literata** (opsz 7–72, 400/600, italic 400): body and every heading that used Instrument Serif or Newsreader (Tailwind `font-display`/`font-serif`/`font-body`/`font-sans` all map to it). Post body 19px / 1.68 with a 66ch cap; 17px under 560px.
- **Fragment Mono**: code, data, nav links, buttons, terminal, labels (`font-mono`).
- **Silkscreen** (`font-pixel`): page eyebrows `( 0x — … )`, the hero strip and runway marker, help-sheet headings, and the "NCA" of the wordmark. Nowhere else.

Wordmark (nav, where master printed "N.CA"): "NCA" in Silkscreen + "Ventures" in Literata italic in the accent. Under 800px the bar keeps only "NCA" (and from 640px to 1023px drops "©2026" and tightens link tracking) so the links fit unscrolled at every width. The space between links grows with the bar (from about 12px on a phone to 48px on a wide screen), sized per range from the room left once all four fit. The theme picker is one swatch (named from 1024px) that opens the grouped palette panel; under 1024px a `:` button beside it opens the command palette for touch screens.

## Layout

Layout: unchanged from master. Same routes, component tree, section order, nav/footer/hero placement, grids, gutters, content and interactions (custom cursor, Lenis smooth scroll, page transitions, scroll progress, terminal on `` ` ``/Ctrl+K, footer quote carousel on A/D). Only colour, type, shape and the hero's background changed. Before/after captures at 1360px: `design/qa/before-*.png`, `design/qa/after-*.png` (element x/width identical; heights move only where Literata sets wider than the old faces and lines rewrap).

Per-project accent hues on `/projects` were dropped for the site accent (they sat outside the palette).

## Hero

Master's `CartographicHero` keeps its sticky stage, scroll runway, name, tagline, "C.A" accent initials, hairline strip and scroll parallax. Only the field behind them changed: the canvas-2D contour field is replaced by the PS1 five-scene renderer in `src/hero/` (`sheets.ts` metadata, `engine/` three.js r160: `psx.ts` shared materials and helpers, `ocean.ts`, `astral.ts`, `ruins.ts`, `drift.ts`, `dunes.ts`, `rift.ts`, `frost.ts`, `wasteland.ts`, `field.ts`, `hero-engine.ts` loop + post). The engine is a dynamic import, fetched the first time a WebGL scene is shown, so the Cipher-only home hero and every other route skip three.js. Scenes are built on first use, the rest one per idle slot.

- **01 Ocean** (archived: `enabled: false`, files kept) (replaced the mock's Ruins sheet): endless swell, palm islands, the King of Red Lions, the lion-headed sailboat from The Wind Waker, moored at a pier, twin suns with glitter on the water, gulls.
- **02 Astral**: halo with glyphs, cored polyhedra, the watcher, moon with satellite.
- **03 Ruins**: misty forest ruins: an outer ring of mixed pieces (capped and broken fluted columns, a leaning column, monoliths, an obelisk, a fallen column) and a small inner ring of free-standing low columns around the shrine (no lintels or beams across the centre); the camera drifts between the two rings so nothing crosses the centrepiece. Floating ward crystal with a rune ring, collapsed arch, an old tree gripping a fallen column, glowing mushrooms, drifting mist layers, light shafts, wisps.
- **04 Drift**: a dream, seen side-on. Far out on a still sea (the line runs 174 m from the eye), an eight-car train (cab leading right, lit windows, shadow passengers) crosses the horizon on rails a hand's breadth under the surface, wrapping out of sight at both ends. The sea is a mirror: everything above the waterline is drawn again flipped through y = 0 (static geometry is cut at the waterline so nothing pokes back up), under a thin murk with ripple streaks, sun glitter, the train's foam and V wake and the headlamp's pool. In front of the line and beyond it, the wasteland: shard towers, splayed clusters, slant-cut blades, broken stacks and obelisks with accent seams, half-sunk slabs, beams, rings, door frames and stairs to nowhere, stone hanging in the air, upside-down islands under a low sun. Standing camera (drag turns the head, zoom is the lens). Fixed lilac and peach palette; only the seams and motes take the accent. Eggs: the cab (horn), a middle car (lights out, empty seats), the tail lamp (swings), the sun (flares).
- **Wasteland** (`wasteland.ts`): the shared vocabulary of the dream scenes. `createWaste(kit, { debris, rust, seam })` gives the shapes (shard, blade, broken, obelisk, island, cloud), placement (`spire` picks a tower kind with optional lean and a shards-only `sharp` mode; `cluster`; `junk` for debris), a merging `batch(floor)` that can press geometry up onto a waterline, and `hanging` for turning, bobbing stone. Ocean and Sea use it too: Ocean is ringed by mossed spires on the horizon with wreckage in the swell and islands overhead; in Sea, towers stand in the shallows off the line of sight so they frame the city, with wreckage, hanging stone and islands above the skyline.
- **Dunes**: the wasteland in a desert. Bleached dunes to a white heat-haze horizon, towers half buried at hard leans, a toppled giant shard across a crest, a ring the size of a building standing out of the sand, a central monument of leaning blades with lit seams, hanging stone, upside-down islands, sand streaming downwind. Orbit camera. Eggs: the monument (seams wake), the ring (turns), the sun.
- **Rift**: the wasteland in a forested mountain valley at dusk. Conifers (merged per material) fill the floor between steep walls and climb them to a treeline, with dead snags among them; spires crown the ridges and rise out of the canopy, blades as tall as the walls jut out of them and lean in over the trees, a colossal shard lies wedged wall to wall, a river of broken glass runs down a clearing; mist lies in the trees, ash falls, stone hangs, islands float against an ember sky with the sun in the far notch. Standing camera above the canopy. Eggs: the wedge, the glass river, the sun.
- **Frost**: the wasteland frozen over. A sea locked in cracked ice under polar twilight; ice spires in pressure ridges and clusters, wreckage caught in the freeze, a crown of ice shards round a dark blade with lit seams; snow, hanging stone, islands, a low moon and a folding aurora. Orbit camera. Eggs: the crown, the aurora (surges), the moon.
- **Beach** (`beach.ts`): a white-sand shore at sunset, looking straight out to sea with the sun half sunk dead ahead and a road of glitter to it, cloud streaks lit pink and gold. Small waves roll in, wash up the slope and slide back, leaving a dark wet band that dries from the top down and mirrors the sky. Near palms with stacked, flared trunk rings and saw-tooth ribbon fronds arch in from both sides to frame the sun; feathered palms with smooth ringed trunks (midrib plus V-folded leaflets) are the background, in stands on the low island to the left and the headland to the right, and lining the beach on both sides past the near palms. Driftwood, rocks, shells, starfish, footprints, gulls. Lighting: one low sun ahead, sky-over-sand hemisphere ambient, light through backlit fronds, a rim on edges against the sun; cast shadows baked once into a top-down mask the sand samples. One shoreline model (sand height, runup, breaker, wet line) is written in GLSL and mirrored in JS. Standing camera facing the sun. Fixed palette. Eggs: the sun (flares), a gull (rolls), a bottle in the shallows (rides a wave in).
- **05 Field**: the interactive sheet and the one scene without the PS1 treatment (`SceneDef.clean`: drawn straight to the canvas at full resolution, no low-res target, dither or dissolve). Nothing but contour lines on a flat ground: one smooth height field as anti-aliased isolines in a fragment shader, heavy index lines over hairline intermediates around a single summit, and no other marks. The ground is one palette colour in every pixel at every camera angle (no shading, fade or tint; only the lines thin out with distance). Ground and ink both derive from the accent uniforms (`zen`/`fog`/`deep` for the ground, `hex` for the ink), so every palette gives a different ground as well as a different line colour, live. The easter egg stays on the unmarked summit. The relief drifts slowly and each contour level breathes on its own phase. A press drops a ripple into the height field and a drag lays a wake of smaller ones (a shared pool of 12; the shader loops over the live ones only), so the isolines themselves bunch, part and flow behind the pointer; the cursor lifts a faint swell. Under reduced motion nothing drifts and touches raise swells that ease back in place. It is also the one `SceneDef.freeCam` scene: because the plain drag paints, the camera moves to Shift/Alt+drag or right-drag (orbit, from straight overhead to a low oblique), middle-drag (pan), wheel (plain on /scenes, Ctrl/⌘ elsewhere) and two fingers (pan, twist, pinch; three fingers orbit); `0` or double-click resets. Other scenes keep plain-drag orbit. To stay cheap, a clean scene's drawing buffer is capped at 1.5x and steps down (1.25x, 1x) while frames run long, and Field draws at 30 fps (`SceneDef.idleFps`) while only its ambient motion is showing.
- **Room** (`room.ts`, with the tape synth in `room-audio/`): a small bedroom at night, lit mainly by one warm lamp on a nightstand. A wooden desk carries a beige CRT computer (an animated green terminal on a small canvas texture), a keyboard, mouse on a pad, a mug and papers; a boombox cassette deck stands on a low cabinet; a wall shelf holds books, a plant and a stack of tapes; a CRT television (animated colour pattern) stands on a low stand with a console and controller on the floor in front; a window shows the moon over a skyline, with a rug, a bed corner, posters and fairy lights. It uses its own material rather than `psx()`: the same vertex snap and affine UVs, but the lamp, the monitor and the television are per-pixel point lights, so the lamp throws a banded pool on the wall and the nightstand. Static geometry is merged per material with a vertex-colour attribute. Fourteen cassettes lie about, one for each loop in the synth (the label colours are vape.wave's). **Interaction**: this is the first scene that takes a plain drag for something other than orbit. `SceneDef.pointer.grab` is asked on a plain press; the room answers yes over a tape, and the drag is then the scene's own. After a few pixels the tape lifts, turns to face the camera and follows the pointer across a plane through the deck; over the deck's door it tilts level and the glass lights. Letting go there flies it in and plays it (reels turn, level lights and speaker cones follow the music, the play key goes down). Letting go anywhere else puts the tape down there: it lands on the nearest surface under the pointer (floor, rug, desk, the computer case, nightstand, cabinet, shelf, television stand, the top of the television, the console or the bed), on top of any tape already lying there, turned to face the camera, and that spot becomes its new home. If the pointer is on a wall, the tape drops straight down. Dragging the loaded tape out ejects it the same way. A tap on a tape loads it, a tap on the loaded tape or on the deck pauses and resumes. Anything else drags to look. The mouse shows a grab or pointer cursor through `SceneDef.cursor`. The AudioContext is created in `play()`, inside the pointer-up gesture, and closed through `SceneDef.dispose`; audio also pauses when the scene stops updating (hidden or off screen). Eggs: the lamp (flickers out and back), the console (the television flashes test bars), the moon (a shooting star).

The home hero shows one random scene per page load. Its bottom strip names it (`08/10 BEACH · ALL SCENES →`, a link to that scene on `/scenes`) opposite a scroll cue; under 640px the cue and the words "all scenes" drop and an arrow stands in. This link is how phones reach Scenes, since the nav only lists it from 1024px. No pinned labels float in the stage; the mock's readouts, map key and compass are not shown (master's hero has no slot for them).

Easter eggs: every scene hides one to four tap targets (`SceneDef.eggs` in `psx.ts`: a world position, a screen-pixel radius and a `fire` that starts a one-shot reaction and returns a caption). A tap (under 8px of travel) on or near one fires the nearest; drags, orbit and the Field's pulse are untouched, and a hit on the Field's benchmark suppresses that tap's pulse. The caption shows as a hairline readout above the strip (`FOUND 03/15` the first time, `AGAIN` after). Found ids persist in `localStorage["nca-eggs"]`. Nothing marks the targets.

Below the hero sits a new Manifesto (`src/components/Manifesto.tsx`): a `( 00 — NOTES )` eyebrow, an italic opening line that resolves word by word out of a slight blur, six numbered theses along a hairline survey rail that fills with scroll (each numeral takes the accent as its thesis enters), and a closing line with an idle accent caret and links to /writings and /projects. Under reduced motion it renders still. The old "02 — On software craft" marker stays gone. The name, tagline and C.A are back to master's big type on the bare scene (no panels, no typing), about 25% smaller: name and tagline in the top-left corner, C.A in the bottom-right. Pointer: a 20px square ring and 6px dot; over links and buttons the ring grows to 38px and takes the accent; a press squeezes it and a click leaves an expanding accent square.

PS1 pipeline: render to ~¼ width target, vertex snap, affine UVs, Gouraud light, fog, 15-bit quantize with 4×4 Bayer dither, vignette, nearest upscale. Switching scenes dissolves through the dither matrix (hard cut under reduced motion). Last scene stored in `localStorage["nca-sheet"]`. The mock's scrims (top and lower half) keep the type legible over every scene.

Colour: three's colour management is off and output is linear, matching the r128 mock. The render loop runs only while needed (stops offscreen and in hidden tabs). Reduced motion starts paused on a still frame. Everything is disposed on unmount. Without WebGL the stage shows a CSS contour sheet.

## Scenes viewer

`/scenes/:id` (`src/pages/Scenes.tsx`) is a stage over a console, together exactly one viewport tall under the nav. The console is a solid bar on the `--code` ground, not an overlay, so its type reads the same over a pink beach or a black void. Top row: previous / next steppers around a Silkscreen counter (`10/12`), the scene name in Literata italic, the input hint (from 1200px), and two tools: `0` Reset (camera) and `F` Hide. Bottom row: a rail of every scene, numbered, the current one marked by an accent bar on the rail's top hairline; under 720px the rail scrolls and its right end fades out. `F` folds the console away so the stage fills the window, leaving one dimmed "Show panel" handle; `F` or `Esc` brings it back. On touch screens the key caps are hidden.

## Page heads

Every index page opens with the same head (`src/components/PageHead.tsx`): a Silkscreen eyebrow numbered in nav order (`( 01 — WRITINGS )`, `( 02 — SOFTWARE )`, `( 04 — CV )`), the uppercase Literata title, a lede in `--ink-2`, an optional mono row of facts, and a hairline. All of them sit on the wide shell so their left edges line up from page to page. Loading, empty and error states share one `.notice` box (dashed hairline, mono).

A post's head is quieter: a back link, a mono line of entry number, date and read time, the title in sentence case as written, and its tags. At the foot of a post an Older / Newer pair links the neighbouring entries.

The CV is a ledger on the same shell: each section has its label in an 11rem margin column and its content beside it (stacked under 900px). Skills are plain lines of text per category, not chips. The PDF button is a real download link.

The footer ends in a colophon line under the quote: site, place and year on the left, the quote's number in the middle, GitHub / Email / CV on the right.

## Keyboard

Additive to master's keys (terminal `` ` ``/Ctrl+K, quotes A/D). Ignored while typing in a field or with a modifier held. Code: `src/theme/Keys.tsx`, tables in `src/theme/keymap.ts`. Nav links carry their chord in `title`/`aria-keyshortcuts`; no visible hints were added to the bar (no room without changing it), and there is no status line.

| Keys | Action |
| --- | --- |
| `g h` / `g w` / `g s` / `g c` | Home / Writings / Software / CV |
| `g g` | Top of page (a hint strip lists the second keys while `g` is pending) |
| `1`–`4` / `t` | Theme family (again to step) / cycle every theme |
| `:` / `⌘K` | Command palette (Ctrl+K stays with the terminal) |
| `n` / `p` | Next / previous page (nav order, wraps) |
| `j` / `k` / `G` | Scroll down / up / bottom |
| `←` `→` `Home` `End` | Move along the nav links when one is focused |
| `[` `]` | Previous / next scene (`/scenes`) |
| `0` / `F` | Reset the camera / fold the console (`/scenes`) |
| `m` | Play / pause the tape deck |
| `?` | Help sheet (focus held on its close button) |
| `Esc` | Close help, leave a field |

## Command palette

`:` (vim's command line) or `⌘K` opens a filterable list of every route, writing, theme and page action (`src/components/CommandPalette.tsx`, lazy-loaded by `CommandHost.tsx` like the terminal). Same panel as the help sheet: `--bg-2` ground, accent hairline, Fragment Mono, Silkscreen group headings in the accent, a `:` prompt. The selected row takes the sheet fill and an accent left rule; each row shows its own shortcut. Actions that belong to other components (help sheet, terminal, hero scenes) are run by pressing their key. Under 1024px a `:` button in the nav opens it (`openCommands` in `src/theme/keymap.ts`), for touch screens that can't press `:`.

## Tape deck

A minimal tape recorder fixed to the bottom-right corner (`src/components/player/`), mounted beside the routes so playback carries across pages. Drawn after Kentucky Route Zero: a near-black box of plain Fragment Mono, flat hairline shapes, lots of dark, and one lit thing. Collapsed it is a cassette outline; while anything plays its window lights in the accent and its reels turn. Open, `tapes` / `radio` switch like dialogue choices (`>` marks the current one). Tapes shows the cassette (`Cassette.tsx`) as hairlines with its window glowing in the accent while playing, the reels trading tape with progress and turning; then the title and credit, the seek line drawn as a road with an accent square travelling along it, the clock, and `rew play ff` as plain words. Radio lists the stations as numbered choices. Everything reads the theme tokens, so it follows the theme switch; reduced motion stops the reels. The hero strip pads its right end so the scroll cue clears it.

- **Tapes**: files the site serves from `public/lofi/`, listed in `public/lofi/playlist.json` and fetched on first open. `bun scripts/fetch-lofi.ts` fills it with Holizna's CC0 collections from OpenGameArt, re-encoded to 112k MP3. Only CC0 or CC-BY music belongs here, since serving a file is redistributing it (Pixabay's licence rules its tracks out).
- **Radio**: curated official Spotify and YouTube (`youtube-nocookie.com`) embeds in `stations.ts`. The platform streams and licenses the audio; the iframe loads only after a click, and stays mounted when the panel closes so it keeps playing. Spotify plays 30-second previews to visitors not signed in to Spotify.

## Also fixed

Post markdown: fenced code is detected from its `<pre>` (react-markdown no longer passes `inline`, so every inline code span rendered as a block); a markdown `h1` renders as `h2` under the page title; the hast `node` prop is no longer forwarded to the DOM. Code blocks use a token-driven Prism theme (comments ink-3, keywords accent, literals ink-2). Footer quote keys ignore typing and claimed chord keys.

## 404

`src/pages/NotFound.tsx`, inside the usual Layout: a big "404", the requested path, and the four nav routes with their `g` chords. The route closest to the requested path (edit distance on the first segment) is marked "nearest", so `/writngs/…` points to `/writings`.
