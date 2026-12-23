#!/usr/bin/env python3
"""CRYO's shot label and tray designs are unreleased: nothing on the site may show them. This runs over the built
scenes (build.py calls it last) and takes out every picture of them, so a rebuild cannot bring them back:
  - brand viewer: the tray dieline and its plan and elevation; the label-system and carton-label applications
  - arrival and monument: the code-built shot carries the mark on plain black, not a label
It then fails loudly if a known trace is still there."""
import os, re, sys
SC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scenes')
rd = lambda p: open(os.path.join(SC, p), encoding='utf-8').read()
def wr(p, s): open(os.path.join(SC, p), 'w', encoding='utf-8').write(s)

def brand():
    p = 'brand/index.html'
    if not os.path.exists(os.path.join(SC, p)): return
    L = rd(p).split('\n'); out = []
    for l in L:
        if '<figure class="wide">' in l and 'dieline' in l: continue                      # the tray, flat
        if '<div class="g4 der">' in l and 'Plan and elevation of the tray' in l: continue   # plan and elevation
        if 'class="list facts c4 vfacts"' in l and 'Back wall' in l: continue                # its measurements (and the closing div of .der)
        if '<figure class="ap">' in l and ('aria-label="Label system' in l or 'aria-label="A carton label' in l): continue
        out.append(l)
    s = '\n'.join(out)
    s = s.replace('<p class="meta c2">Case tray<br>dieline, 1 : 1</p>', '<p class="meta c2">Unit footprint<br>1 : 1</p>')
    s = s.replace('<p class="meta c2">Labels, signage<br>cartons, floor, poster</p>', '<p class="meta c2">Signage, floor<br>poster</p>')
    s = s.replace('<h2 data-decode>In use</h2><span class="cnt">(05)</span>', '<h2 data-decode>In use</h2><span class="cnt">(03)</span>')
    # the chapter preview for "In use" drew three labels: it becomes the 14-cell field with one cell lit
    m = re.search(r'<svg viewBox="0 0 400 240" role="img" aria-label="in-use preview"[^>]*>.*?</svg>', s, re.S)
    if m and 'CREATINE' in m.group(0):
        cells = ''.join(f'<rect x="{40 + c * 46}" y="{74 + r * 46}" width="40" height="40" rx="6" fill="{"#FFDD00" if (r, c) == (1, 5) else "none"}" stroke="#fff" stroke-width="2"/>' for r in range(2) for c in range(7))
        s = s.replace(m.group(0), '<svg viewBox="0 0 400 240" role="img" aria-label="in-use preview" class="pv" preserveAspectRatio="xMidYMid slice"><rect width="400" height="240" fill="#000"/>' + cells + '</svg>')
    wr(p, s)

LAB = re.compile(r"\n[^\n]*x\.fillText\('CREATINE', 40, 260\);[^\n]*\n[^\n]*x\.fillText\('CITRUS', 256, 412\);[^\n]*\n[^\n]*x\.fillText\('5G OF', 40, 520\);[^\n]*\n[^\n]*x\.fillText\('2 FL OZ \(60ML\)', 476, 650\);")
def shots():
    for p in ('monument/fw.js', 'arrival/scan.js', 'canopy/scan.js'):
        if os.path.exists(os.path.join(SC, p)):
            wr(p, LAB.sub('\n    // plain unit: the mark on black, nothing else (the real label is not shown)', rd(p)))

def check():
    bad = []
    for root, _, files in os.walk(SC):
        for f in files:
            fp = os.path.join(root, f); rel = os.path.relpath(fp, SC)
            if rel.split(os.sep)[0] in ('landing', 'home') and not os.path.exists(os.path.join(SC, rel.split(os.sep)[0], 'READY')): continue   # still being built; checked once marked READY
            if f in ('label.svg', 'tray-flat.webp'): bad.append(rel)
            if f.endswith(('.html', '.js', '.svg', '.json')) and 'vendor' not in rel:
                t = open(fp, encoding='utf-8', errors='ignore').read()
                for pat in ("fillText('CITRUS'", 'aria-label="Label system', 'aria-label="A carton label', 'case-tray dieline, flat', 'Plan and elevation of the tray', 'shot label, flat', 'display tray. The mark'):
                    if pat in t: bad.append(rel + ': ' + pat)
    if bad: sys.exit('unreleased work still present:\n  ' + '\n  '.join(bad))
    print('unreleased: clean')

if __name__ == '__main__':
    brand(); shots(); check()
