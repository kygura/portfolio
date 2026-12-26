# nca.ink design system

One black, one paper, one flat color at a time. Replaces the current tokens, the twenty palettes and the pixel labels. Content, wording, routes and keys stay as they are. `ink.css` holds every value; the drawn pages (`home`, `writings`, `essay`, `software`, `artifacts`, `cv`) show them in use.

## Color
- Black `#0a0a0a`, paper `#fafaf7`. Five inks: red `#e8392b`, marigold `#f6b80c`, sky `#54a6ea`, rose `#f286ad`, sea `#1fa699`.
- A screen shows one ink at a time. Text on an ink is always black, at least 4.5:1. White text goes on black only, except the name over a scene and other lettering above 60px.
- Where each goes: home takes the ink of its scene; Software sky; Writings one ink per cluster (I red, II marigold, III sky, IV rose, V sea) and an essay takes its cluster's; Artifacts rose; CV none.
- Day: the ink fills the field and the type is black. Night: the field is black and the type takes the ink. Prints are the same in both. This is one attribute, `data-theme="night"`.

## Type
- Dela Gothic One: names, titles, headings, list titles. Sentence case as written; tight tracking (-.01em at 24px to -.05em on the name). Line height .92 to 1.1.
- League Gothic: numerals and C.A only, very large.
- Zen Kaku Gothic New 500, 700, 900: everything in the interface, the CV, short text. 15px is the smallest size.
- Source Serif 4: essays, 20px on 1.68, 35em wide at most; 18.5px on a phone.
- Fragment Mono: code and file trees only.
- An essay's title in the index is sized by its reading time: under 5 min 24px, under 10 min up to 42px, longer up to 64px.

## Print (how a picture becomes ink)
1. Blur off the pixel dither (median 5, then 2px).
2. Raise local contrast (radius 40px, 55%).
3. Below about 35% light: solid black. Above about 65%: bare color. Between: round dots on a 45 degree grid, 9px pitch at 1920 wide, bigger where darker.
4. Ink the edges with a thin black line.
5. Black goes on a transparent sheet over the page's ink, so one picture works in every color.
In the scene engine this is one post pass after the current render: luminance, two thresholds, dot screen, edge. Keep the scenes interactive. Tried on stills of ten scenes; Cipher still needs a try, and Rift and Ruins need lighter thresholds. Under reduced motion show the still.

## Edges and space
- One slant everywhere: `--cut`, clamp(28px, 5.5vw, 84px) of lean over the panel. Slanted edges part pictures and color fields. Text boxes, buttons and frames stay square.
- The white between panels is `--gap`, 8 to 14px. Rules and frames are 5px. Radius 0, no shadows, no gradients, no hairlines inside a field.
- Page gutter `--gutter`, 18 to 64px.

## Parts
- Bar: 64px, name left, links right, then tape deck, day and night, commands. The current page is a black block with its ink as text. On a phone the links take a second row, 44px high, and Home is the name.
- Buttons: solid black 50px high; second choice is a 4px outline. Hover swaps the colors at once. Focus is a 4px outline, 4px off.
- Tag: black block at the foot of a panel, name and one line.
- Row: 5px rule, title, minutes with a bar as long as the read. Hover turns the row black.
- Break in an essay (`hr`): a slanted black bar, 76 by 14px.
- Footer: always black, quote in the page's ink.
- Preview of a live project: printed in the page's ink, true colors on hover or focus. File trees on black.

## Motion
- A beat is 80ms. Things move in `steps()`, never on a curve: a panel wipes in over 5 steps, a word drops in over 4, neighbours start one beat apart.
- Hover changes color with no transition. Nothing fades, floats or follows the scroll. Changing scene wipes the new print across.
- `prefers-reduced-motion`: everything is in its final place.

## CV
No ink, no print, no slant. Black on paper, Zen Kaku Gothic New, 5px rules between sections. It prints without the bar and the footer.

## Still to draw
Codebase chat, writings map, command palette, terminal, help sheet, 404, and Bit in ink. They take the same tokens.
