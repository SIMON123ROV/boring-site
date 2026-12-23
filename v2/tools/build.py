#!/usr/bin/env python3
"""Assembles the brand, alphabet and Rovner logo pages in v2/scenes from their working folders, with the small patches each piece needs to live inside
the site shell (v2/shell/boring.js). Run from anywhere: python3 v2/tools/build.py
Sources (cloud workspace): /home/claude/{cryobrand/v3,rv/site,lg/site}.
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
if __name__ == '__main__':
    import json
    refs = json.load(open(os.path.join(V2, 'tools', 'brand_refs.json'))) if os.path.exists(os.path.join(V2, 'tools', 'brand_refs.json')) else {}
    # scenes/alphabet and scenes/logo are edited in place now (they sit on scenes/_piece): never rebuilt from the working folders
    if refs: brand(refs)
    else: print('brand: skipped (no tools/brand_refs.json yet)')
    print('built', sorted(os.listdir(SC)))
    import subprocess, sys as _s; subprocess.check_call([_s.executable, os.path.join(V2, 'tools', 'unreleased.py')])   # nothing unreleased ships
