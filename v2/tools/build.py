#!/usr/bin/env python3
"""Assembles v2/scenes from the working pre-vis folders, with the small patches each piece needs to live inside
the site shell (v2/shell/boring.js). Run from anywhere: python3 v2/tools/build.py
Sources (cloud workspace): /home/claude/{arrival,landA,fiveways,journey,cryobrand/v3,rv/site,lg/site}.
Every patch is a literal string replacement that must match exactly once, so a changed source fails loudly."""
import os, re, shutil, sys

SRC = '/home/claude'
V2 = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SC = os.path.join(V2, 'scenes')
VEND = '../../vendor/three/'


def rd(p):
    with open(p, encoding='utf-8') as f: return f.read()


def wr(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f: f.write(s)


def sub1(s, a, b, what):
    n = s.count(a)
    if n != 1: sys.exit(f'patch "{what}": expected 1 match, found {n}')
    return s.replace(a, b)


def copy(src, dst, files=None):
    os.makedirs(dst, exist_ok=True)
    for f in files if files is not None else os.listdir(src):
        a, b = os.path.join(src, f), os.path.join(dst, f)
        if os.path.isdir(a): shutil.copytree(a, b, dirs_exist_ok=True)
        else: shutil.copy2(a, b)


def vendorize(s):
    return s.replace('./vendor/', VEND)


def fresh(name):
    d = os.path.join(SC, name)
    keep = {'intro', 'soon', 'title', 'seat', 'cryologo', 'canopy', 'landing', 'home'}
    if name not in keep and os.path.isdir(d): shutil.rmtree(d)
    os.makedirs(d, exist_ok=True)
    return d


HEAD_FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;700&family=IBM+Plex+Mono:wght@500&family=Stardos+Stencil:wght@700&family=Allerta+Stencil&family=Special+Elite&display=swap" rel="stylesheet">'

# the stage, full-bleed: no page around it, no fullscreen/replay buttons (the site is already full screen)
FULL = '.stage{height:100vh!important;height:100svh!important;max-height:none!important;min-height:0!important}\n.ctl [data-fs],.ctl [data-replay]{display:none!important}\nhtml,body{height:100%;overflow:hidden}'


# ---------- the war room: the CRT star chart ----------
def warroom():
    d = fresh('warroom'); a = os.path.join(SRC, 'arrival')
    copy(os.path.join(a, 'img'), os.path.join(d, 'img'), ['planet-home.webp', 'planet-cryo.webp', 'planet-rovner.webp'])
    copy(a, d, ['phos.js', 'common.js'])
    h = rd(os.path.join(a, 'index.html'))
    root = re.search(r'<style>\n:root.*?</style>', h, re.S).group(0)
    shared = re.search(r'<style>\n\.mock\{.*?</style>', h, re.S).group(0)
    sec = re.search(r'<section class="mock" id="mock-w">(.*?)</section>', h, re.S).group(1)
    sec = re.sub(r'<div class="wrap bar">.*?</div>', '', sec, count=1, flags=re.S)
    sec = re.sub(r'<div class="judge">.*?</ul>\s*</div>', '', sec, count=1, flags=re.S)
    page = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>The war room — Boring</title>
{HEAD_FONTS}
{root}
{shared}
<style>{FULL}</style>
</head><body>
{sec}
__INLINE__
</body></html>'''
    wr(os.path.join(d, 'index.html'), page)
    w = rd(os.path.join(a, 'w.js'))
    # a picked system jumps straight to its project (the end card was the pre-vis chooser)
    w = sub1(w, "  function showEnd() {\n", "  function showEnd() {\n    if (window.BORING) { BORING.go(target.id === 'cryo' ? '/cryo' : '/rovner-co'); return; }\n", 'w showEnd')
    wr(os.path.join(d, 'w.js'), w)
    # one document, no extra requests: the three scripts go inline (fewer chances for a CDN hiccup)
    inl = ''.join('<script>\n' + rd(os.path.join(d, f)).replace('</script', '<\\/script') + '\n</script>\n' for f in ['phos.js', 'common.js', 'w.js'])
    h2 = rd(os.path.join(d, 'index.html')).replace('__INLINE__', inl)
    wr(os.path.join(d, 'index.html'), h2)


# ---------- the arrival: drop-out and scan over a project's world ----------
def arrival():
    d = fresh('arrival'); a = os.path.join(SRC, 'landA')
    copy(os.path.join(a, 'img'), os.path.join(d, 'img'))
    copy(os.path.join(a, 'ships'), os.path.join(d, 'ships'), ['boat.js', 'courier.js', 'clipper.js', 'runner.js', 'gate.js'])
    copy(a, d, ['phos.js'])
    c = rd(os.path.join(a, 'common.js'))
    c = sub1(c, "    BRAND: { name: 'Brand assets', short: 'BRAND' }\n",
             "    BRAND: { name: 'Brand assets', short: 'BRAND' },\n    WEBSITE: { name: 'Website', short: 'WEBSITE' },\n    'DESIGN SYSTEM': { name: 'Design system', short: 'DESIGN SYSTEM' },\n    ILLUSTRATION: { name: 'Illustration', short: 'ILLUSTRATION' },\n    ALPHABET: { name: 'Alphabet', short: 'ALPHABET' }\n", 'KINDS')
    wr(os.path.join(d, 'common.js'), c)
    for f in ['core.js', 'scan.js', 'landa.js']:
        s = vendorize(rd(os.path.join(a, f)))
        if f == 'scan.js':
            s = sub1(s, '  for (const k of Object.keys(SPOT)) {', '  for (const k of (C.cfg.noPreview ? [] : Object.keys(SPOT))) {', 'scan noPreview')
        if f == 'landa.js':
            s = sub1(s, "  const R = rng(77), w = C.world, K = C.byK;", "  const R = rng(77), w = C.world, K = k => C.byK(k) || C.sites[{ LOGO: 0, '3D': 1, BRAND: 2, WEB: 3 }[k] % C.sites.length];", 'industry fallback')
            s = sub1(s, "P.text('CRYO', m + 14,", "P.text(C.cfg.name || 'CRYO', m + 14,", 'name plate')
            s = sub1(s, "if (p >= 1) { phase = 'site'; dive.st = T; siteEl.classList.add('on'); }",
                     "if (p >= 1) { phase = 'site'; dive.st = T; if (window.BORING) BORING.dive(s.k); else siteEl.classList.add('on'); }", 'dive hook')
        wr(os.path.join(d, f), s)
    h = rd(os.path.join(a, 'index.html'))
    styles = ''.join(re.findall(r'<style>.*?</style>', h, re.S))
    styles = re.sub(r'<style>\n\.top\{.*?</style>', '', styles, count=1, flags=re.S)
    stage = re.search(r'(<div class="stage astage".*?)\n  <div class="judge">', h, re.S).group(1)
    stage = stage.replace('id="v7" data-cfg="combo"', 'id="v7"')
    ships = re.search(r'<script>window.__SHIPS_GLB.*?</script>', h).group(0)
    cfg = re.search(r"const CFG = \{\n  v7: (\{.*?\})\n\};", h, re.S).group(1)
    page = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Arrival — Boring</title>
{ships}
<script type="importmap">{{"imports":{{"three":"{VEND}three.module.min.js"}}}}</script>
{HEAD_FONTS}
{styles}
<style>{FULL}
.astage.rv .gw{{filter:sepia(.55) saturate(1.5) hue-rotate(-12deg) brightness(.92)}}
.ctl:empty{{display:none}}
.astage .hint{{top:72px!important}}</style>
</head><body>
{stage}
<script src="phos.js"></script>
<script src="common.js"></script>
<script type="module">
import {{ mountA }} from './landa.js';
const CRYO = {cfg};
// Rovner & Co: the same world, turned and toned, with its own five kinds of work; plain tags for now (no hover previews)
const ROVNER = {{ ...CRYO, name: 'ROVNER & CO', noPreview: true, xrayToggle: false,
  sites: [{{ k: 'WEBSITE', fx: 0.5, fy: 0.42 }}, {{ k: 'DESIGN SYSTEM', fx: 0.84, fy: 0.3 }}, {{ k: 'LOGO', fx: 0.44, fy: 0.74 }}, {{ k: 'ILLUSTRATION', fx: -0.12, fy: -0.42 }}, {{ k: 'ALPHABET', fx: 0.66, fy: 0.62 }}] }};
const proj = (window.BORING && BORING.route && BORING.route.project) || 'cryo';
const st = document.getElementById('v7');
if (proj !== 'cryo') {{ st.classList.add('rv'); st.querySelector('.scap .m').textContent = 'Point at a kind of work to tag it. Click to go down.'; st.querySelector('.scap .t').textContent = 'Tap a kind of work to tag it, tap again to go down.'; }}
window.__L = {{ v7: mountA(st, proj === 'cryo' ? CRYO : ROVNER) }};
</script>
</body></html>'''
    wr(os.path.join(d, 'index.html'), page)


# ---------- the monument: a painted base structure per CRYO kind of work, one slow push into the work ----------
def monument():
    d = fresh('monument'); a = os.path.join(SRC, 'fiveways')
    need = ['cryo-logo.svg', 'cryo-site.jpg', 'cryo-site.webm'] + [f'mon-{k}{f}.webp' for k in ['logo', '3d', 'web', 'brand'] for f in ['', '-fore']] + [f'start-{v}-{k}.webp' for v in 'dm' for k in ['LOGO', '3D', 'WEB', 'BRAND']]
    copy(os.path.join(a, 'img'), os.path.join(d, 'img'), need)
    copy(os.path.join(a, 'audio'), os.path.join(d, 'audio'))
    fw = vendorize(rd(os.path.join(a, 'fw.js')))
    wr(os.path.join(d, 'fw.js'), fw)
    o2 = vendorize(rd(os.path.join(a, 'o2.js')))
    # BRAND: the depot painting only; its composite (pad markings, pod stencils) is rejected for now
    o2 = sub1(o2, "function brandLayer(x, m, t, pl) {\n", "function brandLayer(x, m, t, pl) {\n  if (window.__NO_BRAND_COMP) { m.lights.forEach(([px, py], i) => { const on = (Math.floor(t * 1.6 + i * 0.37) % 2) === 0; glow(x, px, py, on ? 26 : 10, `rgba(255,226,160,${on ? 0.75 : 0.18})`); }); return; }\n", 'brand no composite')
    wr(os.path.join(d, 'o2.js'), o2)
    shutil.copy2(os.path.join(V2, 'tools', 'monument.html'), os.path.join(d, 'index.html'))


# ---------- the CRYO brand system viewer ----------
def brand(ref_urls):
    d = fresh('brand'); a = os.path.join(SRC, 'cryobrand', 'v3')
    copy(a, d, ['css', 'js', 'vendor'])
    h = rd(os.path.join(a, 'index.html'))
    for name, url in ref_urls.items():
        h = h.replace('refs/' + name, url)
    left = re.findall(r'refs/[\w.-]+', h)
    if left: sys.exit('brand refs not rewritten: %s' % left[:3])
    wr(os.path.join(d, 'index.html'), h)


# ---------- Rovner & Co viewers: the alphabet and the logo ----------
def alphabet():
    d = fresh('alphabet'); copy(os.path.join(SRC, 'rv', 'site'), d)


def logo():
    d = fresh('logo'); copy(os.path.join(SRC, 'lg', 'site'), d)


# ---------- back to the homepage: the war-room animatic (real AI-built set) ----------
def ret():
    d = fresh('return'); a = os.path.join(SRC, 'journey')
    copy(os.path.join(a, 'room'), os.path.join(d, 'room'))
    copy(os.path.join(a, 'img'), os.path.join(d, 'img'), ['cryo-logo.svg', 'ice-bump.webp', 'ice-col-2k.webp'])
    for f in ['journey.js', 'plates.js']:
        wr(os.path.join(d, f), vendorize(rd(os.path.join(a, f))))
    page = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Returning — Boring</title>
<script type="importmap">{{"imports":{{"three":"{VEND}three.module.min.js"}}}}</script>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&display=swap" rel="stylesheet">
<style>html,body{{margin:0;height:100%;background:#000;overflow:hidden}}
.player{{position:fixed;inset:0}}.screen{{position:absolute;inset:0}}.screen canvas{{position:absolute;inset:0;width:100%;height:100%;display:block}}
.screen .scan{{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(to bottom,rgba(0,0,0,.14) 0 1px,transparent 1px 3px)}}
.pctl,.chips,.now{{display:none}}</style>
</head><body>
<div class="player" data-j="war" data-poster="1.8">
  <div class="screen"><canvas aria-label="Returning to the war room"></canvas><div class="scan"></div></div>
  <div class="pctl"><button type="button" data-play>Play</button><button type="button" data-replay>Replay</button><input type="range" min="0" step="0.01"><output></output><button type="button" data-phone aria-pressed="false">Phone</button></div>
  <div class="chips"></div><p class="now"></p>
</div>
<script type="module">
import {{ boot }} from './journey.js';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
boot().then(() => {{
  const p = window.__players[0]; p.t = RM ? 4.55 : 1.8; p.draw(true);
  window.BORING && BORING.ready();
  const go = () => {{ p.play(); const end = RM ? 4.6 : 4.62, chk = () => {{ if (p.t >= end) {{ window.BORING && BORING.next(); return; }} requestAnimationFrame(chk); }}; chk(); }};
  setTimeout(go, RM ? 300 : 60);
}}).catch(e => {{ console.error(e); window.BORING && BORING.next(); }});
</script>
</body></html>'''
    wr(os.path.join(d, 'index.html'), page)


if __name__ == '__main__':
    import json
    refs = json.load(open(os.path.join(V2, 'tools', 'brand_refs.json'))) if os.path.exists(os.path.join(V2, 'tools', 'brand_refs.json')) else {}
    warroom(); arrival(); monument(); alphabet(); logo(); ret()
    if refs: brand(refs)
    else: print('brand: skipped (no tools/brand_refs.json yet)')
    print('built', sorted(os.listdir(SC)))
    import subprocess, sys as _s; subprocess.check_call([_s.executable, os.path.join(V2, 'tools', 'unreleased.py')])   # nothing unreleased ships
