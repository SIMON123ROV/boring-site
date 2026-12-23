#!/usr/bin/env python3
"""Builds ../index.html from src/template.html, src/measured.json (tools/measure.py) and src/label.svg (the shot label
artwork). Every number on the page is derived here from the measured boxes and the placement read from the artwork; nothing is typed in by hand. Run: python3 tools/measure.py && python3 tools/gen.py"""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..'); SRC = os.path.join(ROOT, 'src')
M = json.load(open(os.path.join(SRC, 'measured.json')))
B, CUT = M['box'], M['cut']; W, H = M['viewBox'][2], M['viewBox'][3]
f2 = lambda v: f'{v:.2f}'
pct = lambda v: f'{round(v * 100)}%'

# --- the mark, in file units
base = B['r']['y1']; xtop = B['y']['y0']; desc = H - base
n = dict(W=f2(W), H=f2(H), base=f2(base), c_under=f2(B['C']['y1'] - base), o_under=f2(B['o']['y1'] - base),
         xtop=f2(xtop), xh=f2(base - xtop), o_over=f2(xtop - B['o']['y0']), r_over=f2(xtop - B['r']['y0']),
         c_h=f2(B['C']['h']), o_h=f2(B['o']['h']), o_pct=pct(B['o']['h'] / B['C']['h']),
         desc=f2(desc), desc_pct=f'{desc / H * 100:.1f}%',
         g1=f2(B['r']['x0'] - B['C']['x1']), g2=f2(B['y']['x0'] - B['r']['x1']), g3=f2(B['o']['x0'] - B['y']['x1']),
         s_c=f2(CUT['C']['w'][0]), s_r=f2(CUT['r']['w'][0]), s_o1=f2(CUT['o']['w'][0]), s_o2=f2(CUT['o']['w'][1]),
         s_t=f2(CUT['T']['w'][0]), s_m1=f2(CUT['M']['w'][0]), s_m2=f2(CUT['M']['w'][1]),
         tm_h=f2(B['M']['y1'] - B['T']['y0']), tm_pct=pct((B['M']['y1'] - B['T']['y0']) / B['C']['h']),
         tm_over=f2(B['C']['y0'] - B['T']['y0']), tm_gap=f2(B['o']['y0'] - B['M']['y1']), tm_lap=f2(B['o']['x1'] - B['T']['x0']),
         word_w=f2(B['o']['x1']), tm_add=f2(W - B['o']['x1']),
         sp_w=f2(W + 2 * desc), sp_h=f2(H + 2 * desc), bytes=f"{M['bytes']:,}")
assert abs(W / H - 8 / 3) < 0.001, 'ratio is no longer 8:3'
assert len({n['g1'], n['g2'], n['g3']}) == 3
thin = min(CUT['M']['w'] + CUT['T']['w'])
assert thin == CUT['M']['w'][0]

# --- the shot label: placement read from the artwork file
lab = open(os.path.join(SRC, 'label.svg'), encoding='utf-8').read()
lw, lh = [float(x) for x in re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', lab).groups()]
tx, ty, sc = [float(x) for x in re.search(r'id="logo" transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)"', lab).groups()]
stripe = float(re.search(r'<rect x="0" y="0.000" width="[\d.]+" height="([\d.]+)" fill="#000000"/>', lab).group(1))
front_cx = float(re.search(r'<text x="([\d.]+)" y="[\d.]+"[^>]*>&quot;FRONT&quot;</text>', lab).group(1))
assert abs((tx + W * sc / 2) - front_cx) < 0.01, 'the mark is no longer centred on the front panel'
assert lab.count('id="logo"') == 1
left_cx = float(re.search(r'<text x="([\d.]+)" y="[\d.]+"[^>]*>&quot;LEFT&quot;</text>', lab).group(1)); panel = front_cx - left_cx
assert abs(panel * 4 - lw) < 0.01, 'the label is no longer four equal panels'
n.update(lab_W=f2(lw), lab_H=f2(lh), lab_w=f2(W * sc), lab_h=f2(H * sc), lab_top=f2(ty), lab_cx=f2(front_cx),
         lab_wpct=f'{W * sc / lw * 100:.1f}%', lab_panel=f2(panel), lab_kept=f2(ty - stripe), lab_need=f2(desc * sc),
         lab_px=str(round(W * sc / 25.4 * 96)), px_lab=f2(thin * (W * sc / 25.4 * 96) / W), mm_lab=f2(thin * sc))
# the page shows the label as it is; only what a framed page cannot resolve is removed (the clip reference)
lab = re.sub(r'<svg[^>]*>', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lw} {lh}" role="img" aria-label="The CRYO creatine shot label, flat. The mark sits at the top of the front panel.">', lab, count=1)
lab = re.sub(r'<defs>.*?</defs>', '', lab, flags=re.S).replace(' clip-path="url(#hzclip)"', '')
assert 'url(#' not in lab

# --- the site header: read from drinkcryo.com on 2026-12-22 (rendered box of svg.header-logo__image)
SW, SH_, SL = 101.3125, 38, 10
n.update(site_w=str(round(SW)), site_h=str(SH_), site_kept=str(SL), site_need=f2(desc * SW / W), px_site=f2(thin * SW / W))
for k in (202, 404, 808): n[f'px_{k}'] = f2(thin * k / W)
for kept, need in (('lab_kept', 'lab_need'), ('site_kept', 'site_need')):
    assert float(n[kept]) >= float(n[need]), f'clear space not kept: {kept}'

data = dict(W=W, H=H, paths=M['paths'], box=B, cut=CUT, base=base, xtop=xtop, desc=desc, thin=thin,
            lab=dict(tx=tx, ty=ty, sc=sc, stripe=stripe, cx=front_cx, panel=panel))
t = open(os.path.join(SRC, 'template.html'), encoding='utf-8').read()
t = t.replace('{{LABEL}}', lab).replace('{{DATA}}', json.dumps(data, separators=(',', ':')))
def rep(m):
    k = m.group(1)
    if k not in n: sys.exit('unknown token ' + k)
    return n[k]
t = re.sub(r'\{\{(\w+)\}\}', rep, t)
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(t)
print('index.html', len(t), 'bytes'); print({k: n[k] for k in sorted(n)})
