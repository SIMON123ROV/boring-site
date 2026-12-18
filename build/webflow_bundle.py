# Turns the single-file prototype (dist/index.html) into dist/boring.js, which the Webflow home page loads.
# It adds the page's styles and markup to the Webflow page, then runs the page's scripts in order.
import re,json
s=open('dist/index.html').read()
head=s[:s.index('<body')]; body=s[s.index('>',s.index('<body'))+1:s.rindex('</body>')]
css=''.join(re.findall(r'<style>(.*?)</style>',head,re.S))+open('webflow/film.css').read()
links=re.findall(r'<link[^>]+fonts\.googleapis\.com/css2[^>]+>',head)
scripts=[]
SKIP=('window.SCENES','// Stop-motion','window.STATUE_DATA','// About: a marble','window.PLANET_DATA','// Arriving at a project')
def keep(m):
    attrs,code=m.group(1),m.group(2)
    if 'type="module"' in attrs: return ''   # hot-reload helper for the artifact preview only
    # on Webflow the projects and About are their own pages, so the planet, statue and painted scenes stay out
    if code.lstrip().startswith(SKIP): return ''
    scripts.append(code); return ''
markup=re.sub(r'<script([^>]*)>(.*?)</script>',keep,body,flags=re.S).strip()
out=['(function(){if(window.__boringLoaded)return;window.__boringLoaded=1;window.BORING_FILM=1;window.BORING_LOGOS={cryo:\"https://cdn.prod.website-files.com/6b254a9756360c82a6639b8d/6b254c8be90acbb9c7a2f105_logo-cryo.svg\",rovner:\"https://cdn.prod.website-files.com/6b254a9756360c82a6639b8d/6b254c8ce90acbb9c7a2f11a_logo-rovner.svg\",about:\"https://cdn.prod.website-files.com/6b254a9756360c82a6639b8d/6b254c8bbd3601197057688b_boring-mark.svg\"};window.BORING_ROUTES=window.BORING_ROUTES||{cryo:"/episodes/cryo",rovner:"/episodes/rovner-co",about:"/about",contact:"/contact"};']
out.append('var st=document.createElement("style");st.id="boring-3d-css";st.textContent='+json.dumps(css)+';document.head.appendChild(st);')
for l in links:
    href=re.search(r'href="([^"]+)"',l).group(1)
    out.append('var ln=document.createElement("link");ln.rel="stylesheet";ln.href='+json.dumps(href.replace('&amp;','&'))+';document.head.appendChild(ln);')
out.append('var host=document.getElementById("boring-stage")||document.body;var w=document.createElement("div");w.id="boring-3d";w.innerHTML='+json.dumps(markup)+';host.appendChild(w);')
out.append('var S='+json.dumps(scripts)+';')
out.append('S.forEach(function(c){var e=document.createElement("script");e.textContent=c;document.body.appendChild(e)});')
out.append('document.documentElement.classList.add("boring-3d-on")})();')
open('dist/boring.js','w').write(''.join(out))
print(len(''.join(out)), 'chars,', len(scripts),'scripts')
