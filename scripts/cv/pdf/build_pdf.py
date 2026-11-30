"""Render public/CV_NCA.pdf from scripts/cv/pdf/cv.json.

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

CSS = """
@font-face { font-family: Fraunces; font-weight: 300; src: url(fonts/fraunces-latin-300-normal.woff2); }
@font-face { font-family: Fraunces; font-weight: 300; font-style: italic; src: url(fonts/fraunces-latin-300-italic.woff2); }
@font-face { font-family: Fraunces; font-weight: 600; src: url(fonts/fraunces-latin-600-normal.woff2); }
@font-face { font-family: Fraunces; font-weight: 800; src: url(fonts/fraunces-latin-800-normal.woff2); }
@font-face { font-family: Inter; font-weight: 400; src: url(fonts/inter-latin-400-normal.woff2); }
@font-face { font-family: Inter; font-weight: 400; font-style: italic; src: url(fonts/inter-latin-400-italic.woff2); }
@font-face { font-family: Inter; font-weight: 600; src: url(fonts/inter-latin-600-normal.woff2); }
@font-face { font-family: JBMono; font-weight: 400; src: url(fonts/jetbrains-mono-latin-400-normal.woff2); }
@font-face { font-family: JBMono; font-weight: 500; src: url(fonts/jetbrains-mono-latin-500-normal.woff2); }

:root { --ink: #1d1d1b; --muted: #5f5f5e; --soft: #989897; --accent: #c2622d;
        --chip: #f2f1ee; --chip-line: #d9d6cf; --rule: #d1d1d1; }

@page { size: A4; margin: 13mm 15mm 14mm 15mm;
  @bottom-left { content: element(footl); }
  @bottom-right { content: element(footr); } }
.footl { position: running(footl); }
.footr { position: running(footr); }
.footl, .footr { font: 400 6.4pt JBMono; letter-spacing: .14em; text-transform: uppercase; color: var(--soft); }

html { font: 400 8.3pt/1.42 Inter; color: var(--ink); }
body { margin: 0; }
b { font-weight: 600; }

header { display: flex; justify-content: space-between; align-items: flex-end;
  padding-bottom: 7pt; border-bottom: 1.1pt solid var(--ink); }
h1 { margin: 0; font: 300 23pt/1.05 Fraunces; letter-spacing: -.01em; }
h1 b { font-weight: 800; }
.headline { margin-top: 5pt; font: 500 6.6pt JBMono; letter-spacing: .2em; text-transform: uppercase; color: var(--accent); white-space: nowrap; }
.contact { text-align: right; white-space: nowrap; font: 400 6.9pt/1.75 Mono; color: var(--ink); }
.contact div:first-child { color: var(--muted); }

.summary { margin: 8pt 0 0; font-size: 8.6pt; line-height: 1.45; }

.sec { display: flex; align-items: center; margin: 10pt 0 6pt; }
.sec .n { font: 500 6.8pt JBMono; letter-spacing: .2em; color: var(--accent); margin-right: 9pt; }
.sec .t { font: 500 6.8pt JBMono; letter-spacing: .34em; text-transform: uppercase; margin-right: 9pt; }
.sec .r { flex: 1; border-top: .6pt solid var(--rule); }

.block { border-left: 1.2pt solid var(--accent); padding-left: 10pt; }
.item + .item { margin-top: 5pt; }
.ihead { display: flex; align-items: baseline; }
.ihead h3 { margin: 0; font: 600 10.4pt/1.3 Fraunces; }
.tag { margin-left: 7pt; padding: 1pt 4pt; background: var(--chip); border-radius: 2pt;
  font: 400 6.1pt JBMono; color: var(--ink); }
.period { margin-left: auto; font: 400 6.6pt JBMono; color: var(--muted); }
ul { margin: 2pt 0 0; padding: 0; list-style: none; }
li { padding-left: 10pt; text-indent: -10pt; margin: 0 0 1.2pt; }
li::before { content: "◇"; display: inline-block; width: 10pt; text-indent: 0; font-family: "DejaVu Sans"; color: var(--accent); font-size: 7pt; }

.cols { display: flex; gap: 20pt; }
.cols > div { flex: 1; }
.edu { margin-bottom: 5pt; }
.edu .top { display: flex; align-items: baseline; }
.edu h3 { margin: 0; font: 600 10pt/1.3 Fraunces; }
.edu h3 i { font: italic 300 8.6pt Fraunces; color: var(--muted); }
.edu .row { display: flex; align-items: baseline; color: var(--muted); }
.edu .row .period { margin-left: auto; }
.edu .desc { font-style: italic; color: var(--muted); }

.lang { display: flex; align-items: baseline; padding: 4pt 0 4pt; border-bottom: .6pt solid var(--rule); }
.lang h3 { margin: 0; font: 600 10pt Fraunces; }
.lang span { margin-left: auto; font: 400 6.6pt JBMono; color: var(--muted); }

.skrow { display: flex; align-items: baseline; margin-bottom: 3pt; }
.skrow h4 { flex: 0 0 62pt; }
.skrow .chips { flex: 1; display: block; }
.skrow .chip { display: inline-block; margin: 0 3pt 3pt 0; }
.sk h4 { margin: 0; font: 500 6.2pt JBMono; letter-spacing: .24em; text-transform: uppercase; color: var(--accent); }
.chips { display: flex; flex-wrap: wrap; gap: 3pt; }
.chip { padding: 1.6pt 4.5pt; background: var(--chip); border: .5pt solid var(--chip-line); border-radius: 2pt;
  font: 400 6.4pt JBMono; }
"""


def e(s: str) -> str:
    return escape(s, quote=True)


def section(n: int, title: str) -> str:
    return f'<div class="sec"><span class="n">{n:02d}</span><span class="t">{e(title)}</span><span class="r"></span></div>'


def bullets(points: list[str]) -> str:
    return "<ul>" + "".join(f"<li>{e(p)}</li>" for p in points) + "</ul>"


def render(cv: dict) -> str:
    exp = "".join(
        f'<div class="item"><div class="ihead"><h3>{e(x["role"])}</h3><span class="tag">{e(x["place"])}</span>'
        f'<span class="period">{e(x["period"])}</span></div>{bullets(x["points"])}</div>'
        for x in cv["experience"]
    )
    proj = "".join(
        f'<div class="item"><div class="ihead"><h3>{e(p["title"])}</h3><span class="tag">{e(p["tech"])}</span></div>'
        f'{bullets(p["points"])}</div>'
        for p in cv["projects"]
    )
    edu = "".join(
        f'<div class="edu"><div class="top"><h3>{e(d["degree"])}'
        + (f' <i>({e(d["note"])})</i>' if d["note"] else "")
        + f'</h3></div><div class="row"><span>{e(d["institution"])}</span><span class="period">{e(d["period"])}</span></div>'
        + (f'<div class="desc">{e(d["description"])}</div>' if d["description"] else "")
        + "</div>"
        for d in cv["education"]
    )
    langs = "".join(f'<div class="lang"><h3>{e(l["name"])}</h3><span>{e(l["level"])}</span></div>' for l in cv["languages"])
    skill_rows = [
        f'<div class="skrow"><h4>{e(k)}</h4><div class="chips">'
        + "".join(f'<span class="chip">{e(s)}</span>' for s in v)
        + "</div></div>"
        for k, v in cv["skills"].items()
    ]
    half = (len(skill_rows) + 1) // 2
    skills = f'<div>{"".join(skill_rows[:half])}</div><div>{"".join(skill_rows[half:])}</div>'

    contact = "".join(f"<div>{e(c)}</div>" for c in cv["contact"])
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><style>{CSS}</style></head><body>
<div class="footl">{e(cv["footer_left"])}</div><div class="footr">{e(cv["footer_right"])}</div>
<header><div><h1>{e(cv["name_first"])} <b>{e(cv["name_last"])}</b></h1><div class="headline">{e(cv["headline"])}</div></div>
<div class="contact">{contact}</div></header>
<p class="summary">{cv["summary"]}</p>
{section(1, "Technical Projects")}<div class="block">{proj}</div>
<div class="sk">{section(2, "Technical Skills")}<div class="cols">{skills}</div></div>
{section(3, "Experience")}<div class="block">{exp}</div>
<div class="cols"><div>{section(4, "Languages")}{langs}</div>
<div>{section(5, "Education")}{edu}</div></div>
</body></html>"""


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public" / "CV_NCA.pdf"
    src = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / "cv.json"
    cv = json.loads(src.read_text(encoding="utf-8"))
    HTML(string=render(cv), base_url=str(HERE) + "/").write_pdf(out)
    print(f"[cv] wrote {out}")


if __name__ == "__main__":
    main()
