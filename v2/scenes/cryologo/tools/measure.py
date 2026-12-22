#!/usr/bin/env python3
"""Measures src/cryo-logo.svg in headless Chrome and writes src/measured.json.
Boxes are getBBox() of each path. Stems are horizontal cuts (isPointInFill, step 0.005) at the y given below.
All values are in the file's own units (viewBox 0 0 210.38 78.9). Nothing here is estimated by eye."""
import asyncio, json, os, re
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, '..', 'src')
svg = open(os.path.join(SRC, 'cryo-logo.svg')).read()
ds = re.findall(r' d="([^"]+)"', svg)
vb = re.search(r'viewBox="([^"]+)"', svg).group(1)
html = f'<svg id="s" xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="2104">' + ''.join(f'<path d="{d}"/>' for d in ds) + '</svg>'
JS = '''()=>{const ps=[...document.querySelectorAll('path')],svg=document.getElementById('s'),pt=svg.createSVGPoint(),N=['C','r','y','o','T','M'],o={box:{},cut:{}};
ps.forEach((p,i)=>{const b=p.getBBox();o.box[N[i]]={x0:b.x,y0:b.y,x1:b.x+b.width,y1:b.y+b.height,w:b.width,h:b.height,contours:(p.getAttribute('d').match(/[Mm]/g)||[]).length}});
function hr(p,y,x0,x1){const r=[];let on=false,s=0;for(let x=x0;x<=x1;x+=0.005){pt.x=x;pt.y=y;const h=p.isPointInFill(pt);if(h&&!on){on=true;s=x}else if(!h&&on){on=false;r.push([s,x])}}return r}
const cuts=[['C',0,31,-1,20],['r',1,41.5,58,80],['o',3,41.5,128,170],['T',4,10,160,180],['M',5,10,179,211]];
for(const [n,i,y,a,b] of cuts){let r=hr(ps[i],y,a,b);if(n==='M')r=[r[0],r[r.length-1]];o.cut[n]={y,runs:r}}
return o}'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(); await pg.set_content(html)
        r = await pg.evaluate(JS); await b.close()
    r2 = lambda v: round(v + 1e-9, 2)
    for k, v in r['box'].items(): r['box'][k] = {a: (r2(x) if a != 'contours' else x) for a, x in v.items()}
    for k, v in r['cut'].items(): v['runs'] = [[r2(a), r2(b)] for a, b in v['runs']]; v['w'] = [r2(b - a) for a, b in v['runs']]
    r['viewBox'] = [float(x) for x in vb.split()]; r['bytes'] = os.path.getsize(os.path.join(SRC, 'cryo-logo.svg')); r['paths'] = ds
    json.dump(r, open(os.path.join(SRC, 'measured.json'), 'w'), indent=1)
    print(json.dumps({k: r[k] for k in ['box', 'cut', 'viewBox', 'bytes']}, indent=None))
asyncio.run(main())
