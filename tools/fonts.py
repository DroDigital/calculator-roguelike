"""Cuts the typefaces down to the characters the game uses.

The results are committed in src/ui/fonts, so you only need this to add a typeface or a character:

    mkdir /tmp/fonts && cd /tmp/fonts && npm i @fontsource/<name> ...
    pip install fonttools brotli
    python3 tools/fonts.py /tmp/fonts/node_modules

Names are dropped from the subsets; who made what goes in src/ui/fonts/LICENSES.md, with the licences beside it.
"""

import glob
import io
import os
import re
import sys

from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'ui', 'fonts')

LATIN = ''.join(map(chr, range(0x20, 0x7F))) + '\u00a0¢°²³·½×÷éöôñàüπ∞≈≠≤≥√∫–—‘’“”…−±'
SYMBOLS = '⇋→←↑↓Σ★✓△'
DIGITS = '0123456789,x'

# family in the stylesheet, package, file, characters, (weight range or None)
UI = [
    ('Jost', '@fontsource-variable/jost', 'jost-{}-wght-normal', LATIN, (400, 800)),
    ('Besley', '@fontsource-variable/besley', 'besley-{}-wght-normal', LATIN, (400, 700)),
    ('Besley Italic', '@fontsource-variable/besley', 'besley-{}-wght-italic', LATIN, (500, 500)),
    ('Dots', '@fontsource/vt323', 'vt323-{}-400-normal', LATIN, None),
    ('Pen', '@fontsource/caveat-brush', 'caveat-brush-{}-400-normal', LATIN, None),
    ('Symbols', '@fontsource/noto-sans-math', 'noto-sans-math-{}-400-normal', SYMBOLS, None),
    ('Symbols', '@fontsource/noto-sans', 'noto-sans-{}-600-normal', 'ⁿʸ', None),
    ('Symbols', '@fontsource/noto-sans-jp', 'noto-sans-jp-{}-400-normal', '〃', None),
]

# One typeface per personality. Digits, a comma and an x are all a number needs.
FACES = """
abril-fatface alfa-slab-one bagel-fat-one black-ops-one bowlby-one bungee butcherman chango climate-crisis creepster
ewert fascinate faster-one frijole gravitas-one limelight lobster londrina-shadow modak monoton orbitron
permanent-marker pirata-one playfair-display press-start-2p rammetto-one righteous rubik-mono-one rubik-wet-paint rye
shrikhand sniglet special-elite ultra unifrakturcook
""".split()


def cut(path: str, chars: str, out: str, weight=None) -> str:
    """Writes a subset and returns the characters it holds. The same input always gives the same file."""
    font = TTFont(path, recalcTimestamp=False)
    have = set(font.getBestCmap())
    keep = [c for c in chars if ord(c) in have]
    if not keep:
        return ''
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.name_IDs = []
    opts.notdef_outline = False
    opts.hinting = False
    opts.layout_features = ['kern', 'liga', 'tnum', 'lnum'] if len(chars) > 20 else ['lnum', 'tnum']
    s = subset.Subsetter(opts)
    s.populate(text=''.join(keep))
    s.subset(font)
    if weight and 'fvar' in font:
        buf = io.BytesIO()
        font.flavor = None
        font.save(buf)
        lo, hi = weight
        font = instancer.instantiateVariableFont(TTFont(buf, recalcTimestamp=False), {'wght': lo if lo == hi else (lo, hi)})
    subset.save_font(font, out, opts)
    return ''.join(keep)


def ranges(chars: str) -> str:
    codes = sorted(map(ord, chars))
    runs: list[list[int]] = []
    for c in codes:
        if runs and c == runs[-1][1] + 1:
            runs[-1][1] = c
        else:
            runs.append([c, c])
    return ', '.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in runs)


def metrics(path: str) -> tuple[float, float, float]:
    """Widest digit, height of the tallest digit and width of the comma, in ems."""
    font = TTFont(path)
    cmap, hmtx, glyphs, em = font.getBestCmap(), font['hmtx'], font.getGlyphSet(), font['head'].unitsPerEm
    top = 0
    for c in '0123456789':
        pen = BoundsPen(glyphs)
        glyphs[cmap[ord(c)]].draw(pen)
        top = max(top, pen.bounds[3])
    return max(hmtx[cmap[ord(c)]][0] for c in '0123456789') / em, top / em, hmtx[cmap[ord(',')]][0] / em


def credit(pkg: str) -> tuple[str, str]:
    """Whose it is, in their words, and which licence it comes under."""
    text = open(os.path.join(SRC, pkg, 'LICENSE'), encoding='utf-8').read()
    if 'Apache License' in text:
        font = TTFont(sorted(glob.glob(os.path.join(SRC, pkg, 'files', '*-latin-*-normal.woff2')))[0])
        return ' '.join((font['name'].getDebugName(0) or '').split()), 'Apache-2.0'
    notice = re.split(r'\s*This Font Software is licensed under', text)[0]
    return ' '.join(notice.split()), 'OFL-1.1'


css = ['/* Written by tools/fonts.py */']
for family, pkg, pattern, chars, weight in UI:
    left = chars
    for part in sorted(glob.glob(os.path.join(SRC, pkg, 'files', pattern.format('*') + '.woff2')), key=lambda p: 'latin-' not in p or 'ext' in p):
        name = f"{family.lower().replace(' ', '-')}-{os.path.basename(part).split('.')[0].replace(pattern.split('{}')[0], '').rsplit('-', 2)[0]}.woff2"
        got = cut(part, left, os.path.join(OUT, name), weight)
        if not got:
            continue
        left = ''.join(c for c in left if c not in got)
        w = f'{weight[0]} {weight[1]}' if weight and weight[0] != weight[1] else '400'
        css.append(f"@font-face {{ font-family: '{family}'; src: url('./{name}') format('woff2'); font-weight: {w}; font-display: block; unicode-range: {ranges(got)}; }}")
        if not left:
            break
    if left:
        print(family, 'has no', left)
faces = ['// Written by tools/fonts.py: widest digit, tallest digit and comma, in ems.', 'export const FACE = {']
for face in FACES:
    files = glob.glob(os.path.join(SRC, '@fontsource', face, 'files', f'{face}-latin-[0-9]*-normal.woff2'))
    best = max(files, key=lambda p: int(p.split('-')[-2]))
    if len(cut(best, DIGITS, os.path.join(OUT, f'{face}.woff2'))) != len(DIGITS):
        sys.exit(f'{face} has digits missing')
    w, h, comma = metrics(best)
    faces.append(f"  '{face}': {{ w: {w:.3f}, h: {h:.3f}, comma: {comma:.3f} }},")
    css.append(f"@font-face {{ font-family: '{face}'; src: url('./{face}.woff2') format('woff2'); font-display: block; }}")
open(os.path.join(OUT, 'fonts.css'), 'w').write('\n'.join(css) + '\n')
faces += ['} as const;', 'export type Face = keyof typeof FACE;']
open(os.path.join(OUT, 'faces.ts'), 'w').write('\n'.join(faces) + '\n')

rows = []
for pkg in sorted({u[1] for u in UI} | {f'@fontsource/{f}' for f in FACES}, key=lambda p: p.split('/')[1]):
    whose, licence = credit(pkg)
    rows.append(f"| {pkg.split('/')[1]} | {whose.replace('|', ' / ')} | {licence} |")
    keep = os.path.join(OUT, f'{licence}.txt')
    if not os.path.exists(keep):
        text = open(os.path.join(SRC, pkg, 'LICENSE'), encoding='utf-8').read()
        open(keep, 'w', encoding='utf-8').write(text if licence != 'OFL-1.1' else text[text.index('This Font Software is licensed under'):])
open(os.path.join(OUT, 'LICENSES.md'), 'w', encoding='utf-8').write(f"""# Typefaces

Every typeface in the game is free to use and share. The files here are subsets: only the characters the game needs,
with the internal names removed. Written by `tools/fonts.py` from the licence that came with each one.

The licences are the SIL Open Font License 1.1 (OFL-1.1.txt, https://openfontlicense.org) and the Apache License 2.0
(Apache-2.0.txt, https://www.apache.org/licenses/LICENSE-2.0).

| Typeface | Whose it is | Licence |
|---|---|---|
{chr(10).join(rows)}
""")
