#!/usr/bin/env python3
"""CRYO's case-tray and carton designs are not cleared to be shown: nothing on the site may show them. The shot LABEL
is cleared (Simon, 22 December 2026) and stays: the logo viewer, the brand viewer's label system and the code-built shot
all show it. This runs over the built scenes (build.py calls it last) and takes the tray and carton out, so a rebuild
cannot bring them back:
  - brand viewer: the tray, flat; its plan and elevation and their measurements; the tray's sizes and construction in
    the shape captions; the carton-label application
It then fails loudly if a known trace of either is still there.

  unreleased.py            strip the working folders, then check them
  unreleased.py --check D  only check the scenes under D (publish_cdn.sh does this to exactly what it is about to ship)"""
import os, re, sys
SC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scenes')
rd = lambda p: open(os.path.join(SC, p), encoding='utf-8').read()
def wr(p, s): open(os.path.join(SC, p), 'w', encoding='utf-8').write(s)

# what the brand viewer says instead of the tray's own sizes and construction
WORDS = [
    ('<p class="meta c2">Case tray<br>dieline, 1 : 1</p>', '<p class="meta c2">Unit footprint<br>1 : 1</p>'),
    ('<p class="meta c2">Labels, signage<br>cartons, floor, poster</p>', '<p class="meta c2">Labels, signage<br>floor, poster</p>'),
    ('<h2 data-decode>In use</h2><span class="cnt">(05)</span>', '<h2 data-decode>In use</h2><span class="cnt">(04)</span>'),
    ('<span class="src">Tray floor, 2 across, 7 deep.</span>', '<span class="src">2 across, 7 deep.</span>'),
    ('<span class="src">Side panel, back 85.8, front 43.0, top edge 10.4°.</span>', '<span class="src">Back 2, front 1.</span>'),
    ('<span class="src">Flap corners, 45°, 1.5 mm.</span>', '<span class="src">45°.</span>'),
    ('<span class="src">Lock tab and floor slot.</span>', ''),
    ('<span class="src">Dieline: cuts solid, creases dashed.</span>', ''),
    ('aria-label="Ramp: back 2, front 1, top edge 10.4 degrees"', 'aria-label="Ramp: back 2, front 1"'),
    ('<text x="150" y="80" font-size="14" font-weight="700" fill="#fff">10.4°</text>', ''),
    ("It leaves at the slope of the tray's top edge, tan 10.4°, and lands flat.", 'It leaves at the slope of the Ramp and lands flat.'),
    ('drinkcryo.com theme<br>Case-tray dieline<br>', 'drinkcryo.com theme<br>'),
]
def brand():
    p = 'brand/index.html'
    if not os.path.exists(os.path.join(SC, p)): return
    out = []
    for l in rd(p).split('\n'):
        if '<figure class="wide">' in l and 'dieline' in l: continue                         # the tray, flat
        if '<div class="g4 der">' in l and 'Plan and elevation of the tray' in l: continue   # plan and elevation
        if 'class="list facts c4 vfacts"' in l and 'Back wall' in l: continue                # its measurements (and the closing div of .der)
        if '<figure class="ap">' in l and 'aria-label="A carton label' in l: continue
        out.append(l)
    s = '\n'.join(out)
    for a, b in WORDS: s = s.replace(a, b)
    wr(p, s)

TRACES = ('case-tray dieline, flat', 'Plan and elevation of the tray', 'aria-label="A carton label', 'display tray. The mark',
          'Display tray, front wall', 'tray exterior', 'Case-tray dieline', 'Side panel, back 85.8', 'Flap corners, 45', 'Lock tab and floor slot',
          'tan 10.4', '10.4°')
# The tray's own sizes, only where they are written as sizes ("237.4 by 67.2 mm", "237.4 MM", "505.1 × 238.8 mm"). The bare
# digits are not a trace: cleared artwork is full of coordinates (the shot label has x="237.429682"), and it is never bent to pass.
SIZES = re.compile(r'(?<![\d.])(?:237\.4|505\.1)(?!\d)\s*(?:mm\b|by\b|[×x]\s*\d)|(?<![\d.])(?:67\.2|238\.8)(?!\d)\s*mm\b', re.I)
def check(top, building=()):
    bad = []
    for root, _, files in os.walk(top):
        for f in files:
            fp = os.path.join(root, f); rel = os.path.relpath(fp, top)
            if rel.split(os.sep)[0] in building: continue
            if f == 'tray-flat.webp': bad.append(rel)
            if f.endswith(('.html', '.js', '.svg', '.json')) and 'vendor' not in rel:
                t = open(fp, encoding='utf-8', errors='ignore').read()
                bad += [rel + ': ' + pat for pat in TRACES if pat in t]
                bad += [rel + ': ' + m.group(0) for m in SIZES.finditer(t)]
    if bad: sys.exit('tray or carton designs still present:\n  ' + '\n  '.join(bad))
    print('unreleased: clean')

if __name__ == '__main__':
    if '--check' in sys.argv: check(sys.argv[sys.argv.index('--check') + 1])
    else:
        brand()
        # folders another builder has open (no READY yet) are checked when they are published
        check(SC, [])
