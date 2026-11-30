"""Render public/CV_NCA.pdf from scripts/cv/pdf/cv.json.

Drawn from the site's survey-sheet look (design/DESIGN.md): a slate header band,
bone paper, hairline rules, square corners, Literata with Fragment Mono labels,
and a ledger layout where each section label sits in a left margin column beside
its content, as on the /cv page. Colour comes from the site's accent families
(HUES), darkened for print: each section and each project carries one hue, and a
spectrum strip under the header shows them all.

Needs WeasyPrint (pip install weasyprint). Fonts are bundled in ./fonts (SIL OFL).

Usage:
  python3 scripts/cv/pdf/build_pdf.py                     # writes public/CV_NCA.pdf
  python3 scripts/cv/pdf/build_pdf.py out.pdf             # another output path
  python3 scripts/cv/pdf/build_pdf.py out.pdf other.json  # another content file
"""

import json
import sys
from html import escape
from pathlib import Path

from weasyprint import HTML

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]

# Site accents (Lichen, Azure, Amber, Rose, Iris, Jade), darkened to read on paper.
HUES = ["#5d6a22", "#2c5fb3", "#b4630e", "#b23c4a", "#5a4cb5", "#17805f"]

CSS = """
@font-face { font-family: Literata; font-weight: 300; src: url(fonts/literata-latin-300-normal.woff2); }
@font-face { font-family: Literata; font-weight: 400; src: url(fonts/literata-latin-400-normal.woff2); }
@font-face { font-family: Literata; font-weight: 400; font-style: italic; src: url(fonts/literata-latin-400-italic.woff2); }
@font-face { font-family: Literata; font-weight: 600; src: url(fonts/literata-latin-600-normal.woff2); }
@font-face { font-family: Frag; font-weight: 400; src: url(fonts/fragment-mono-latin-400-normal.woff2); }

:root { --paper: #f3f0e8; --ink: #182023; --ink-2: #4a5552; --ink-3: #7b847e;
        --rule: #cdd0c6; --rule-2: #a9aea3; --accent: #5d6a22;
        --slate: #161d1f; --bone: #e0d9c8; --bone-2: #aab1a7; --lichen: #bcc77c; }

@page { size: A4; margin: 12mm 14mm 13mm 14mm; background: var(--paper);
  @bottom-left { content: element(footl); }
  @bottom-right { content: element(footr); } }
.footl { position: running(footl); }
.footr { position: running(footr); }
.footl, .footr { font: 400 6pt Frag; letter-spacing: .16em; text-transform: uppercase; color: var(--ink-3); }

html { font: 400 8.2pt/1.42 Literata; color: var(--ink); }
body { margin: 0; }
b { font-weight: 600; }

.top { background: var(--slate); color: var(--bone); padding: 7pt 12pt 11pt; }
.bar { display: flex; justify-content: space-between; padding-bottom: 4pt; border-bottom: .5pt solid #3d4b4d;
  font: 400 6pt Frag; letter-spacing: .18em; text-transform: uppercase; color: var(--bone-2); }
.bar span:first-child { color: var(--lichen); }
header { display: flex; justify-content: space-between; align-items: flex-end; padding-top: 10pt; }
h1 { margin: 0; font: 300 27pt/1 Literata; letter-spacing: -.015em; color: var(--bone); }
h1 b { font-weight: 600; }
.headline { margin-top: 6pt; font: 400 6.6pt Frag; letter-spacing: .16em; text-transform: uppercase; color: var(--bone-2); }
.headline i { font-style: normal; color: var(--lichen); }
.contact { text-align: right; font: 400 6.8pt/1.8 Frag; color: var(--bone-2); white-space: nowrap; }
.contact div:first-child { color: var(--lichen); }
.spectrum { display: flex; height: 3pt; margin-bottom: 2pt; }
.spectrum span { flex: 1; }

.row { display: flex; border-bottom: .5pt solid var(--rule); padding: 6.5pt 0; }
.row:last-child { border-bottom: 0; }
.label { flex: 0 0 27mm; font: 400 6.4pt Frag; letter-spacing: .2em; text-transform: uppercase; color: var(--ink-2); padding-top: 2pt; }
.label i { display: block; font-style: normal; color: var(--hue); margin-bottom: 1pt; }
.label { border-left: 2pt solid var(--hue); padding-left: 5pt; }
.body { flex: 1; }

.summary { margin: 0; font-size: 8.8pt; line-height: 1.48; }
.summary b { font-weight: 600; }

.item + .item { margin-top: 4.5pt; }
.ihead { display: flex; align-items: baseline; }
.ihead h3 { margin: 0; font: 600 10pt/1.3 Literata; color: var(--hue); }
.meta { margin-left: auto; padding-left: 10pt; font: 400 6.2pt Frag; letter-spacing: .04em; color: var(--ink-3); white-space: nowrap; }
.tech { margin-left: auto; padding: .8pt 4pt; font: 400 6pt Frag; letter-spacing: .04em; white-space: nowrap;
  color: var(--hue); border: .5pt solid var(--hue); }
.sub { font: italic 400 8pt Literata; color: var(--ink-2); margin-left: 6pt; }
ul { margin: 2pt 0 0; padding: 0; list-style: none; }
li { position: relative; padding-left: 9pt; margin: 0 0 1.3pt; }
li::before { content: ""; position: absolute; left: 1pt; top: 4.2pt; width: 2.6pt; height: 2.6pt; background: var(--hue, var(--accent)); }

.sk { margin: 0 0 1.5pt; }
.sk h4 { display: inline-block; width: 22mm; margin: 0; font: 400 6pt Frag; letter-spacing: .16em; text-transform: uppercase; color: var(--hue); }
.sk p { display: inline; margin: 0; }

.split { display: flex; gap: 0; }
.split > .row { flex: 1; border-bottom: 0; }
.split > .row + .row { margin-left: 14pt; }
.split .label { flex-basis: 22mm; }
.split > .row:first-child .label { flex-basis: 27mm; }

.lang, .edu { display: flex; align-items: baseline; margin-bottom: 3pt; }
.lang span, .edu .meta { margin-left: auto; }
.lang span { font: 400 6.2pt Frag; color: var(--ink-3); }
.edu { flex-wrap: wrap; margin-bottom: 2.5pt; }
.edu h3 { margin: 0; flex: 1; font: 400 8.2pt Literata; }
.edu .inst i { color: var(--ink-3); }
.edu .meta, .lang span { color: var(--hue); }
.edu .inst { flex: 0 0 100%; font-size: 7.4pt; color: var(--ink-2); }
.lang { margin-bottom: 2pt; }
"""


def e(s: str) -> str:
    return escape(s, quote=True)


def hue(i: int) -> str:
    return HUES[i % len(HUES)]


def row(n: int, label: str, body: str) -> str:
    return (
        f'<section class="row" style="--hue: {hue(n)}"><div class="label"><i>{n:02d}</i>{e(label)}</div>'
        f'<div class="body">{body}</div></section>'
    )


def bullets(points: list[str]) -> str:
    return "<ul>" + "".join(f"<li>{e(p)}</li>" for p in points) + "</ul>"


def render(cv: dict) -> str:
    proj = "".join(
        f'<div class="item" style="--hue: {hue(i)}"><div class="ihead"><h3>{e(p["title"])}</h3>'
        f'<span class="tech">{e(p["tech"])}</span></div>{bullets(p["points"])}</div>'
        for i, p in enumerate(cv["projects"], start=1)
    )
    skills = "".join(
        f'<div class="sk" style="--hue: {hue(i)}"><h4>{e(k)}</h4><p>{" · ".join(e(s) for s in v)}</p></div>'
        for i, (k, v) in enumerate(cv["skills"].items())
    )
    exp = "".join(
        f'<div class="item"><div class="ihead"><h3>{e(x["role"])}</h3><span class="sub">{e(x["place"])}</span>'
        f'<span class="meta">{e(x["period"])}</span></div>{bullets(x["points"])}</div>'
        for x in cv["experience"]
    )
    langs = "".join(f'<div class="lang">{e(l["name"])}<span>{e(l["level"])}</span></div>' for l in cv["languages"])
    edu = "".join(
        f'<div class="edu"><h3>{e(d["degree"])}</h3><span class="meta">{e(d["period"])}</span>'
        + f'<span class="inst">{e(d["institution"])}'
        + (f' <i>· {e(d["note"])}</i>' if d["note"] else "")
        + "</span></div>"
        for d in cv["education"]
    )
    headline = " · ".join(
        f"<i>{e(part)}</i>" if i == 0 else e(part) for i, part in enumerate(cv["headline"].split(" · "))
    )
    contact = "".join(f"<div>{e(c.lstrip('↳ '))}</div>" for c in cv["contact"])
    spectrum = "".join(f'<span style="background: {h}"></span>' for h in HUES)
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><style>{CSS}</style></head><body>
<div class="footl">{e(cv["footer_left"])}</div><div class="footr">{e(cv["footer_right"])}</div>
<div class="top"><div class="bar"><span>Curriculum Vitae</span><span>{e(cv["footer_right"])}</span></div>
<header><div><h1>{e(cv["name_first"])} <b>{e(cv["name_last"])}</b></h1><div class="headline">{headline}</div></div>
<div class="contact">{contact}</div></header></div>
<div class="spectrum">{spectrum}</div>
{row(0, "Profile", f'<p class="summary">{cv["summary"]}</p>')}
{row(1, "Projects", proj)}
{row(2, "Skills", skills)}
{row(3, "Experience", exp)}
<div class="split">{row(4, "Languages", langs)}{row(5, "Education", edu)}</div>
</body></html>"""


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public" / "CV_NCA.pdf"
    src = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / "cv.json"
    cv = json.loads(src.read_text(encoding="utf-8"))
    HTML(string=render(cv), base_url=str(HERE) + "/").write_pdf(out)
    print(f"[cv] wrote {out}")


if __name__ == "__main__":
    main()
