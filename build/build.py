# Builds the single-file prototype into dist/index.html. Run from the repo root:
#   cd src && npm install && npx esbuild fleet.js --bundle --minify --format=iife --outfile=../dist/fleet.min.js && cd .. && python3 build/build.py
import os; os.makedirs('dist',exist_ok=True)
HOT=open('build/hot_source.html').read();HOT=HOT[HOT.index('<script type="module">'):];HOT=HOT[:HOT.index('</script>')+9]
P=''.join(f'<path d="{d}"/>' for d in open('assets/logos/boring_paths.txt').read().split('\n'))
s=open('build/index.src.html').read().replace('__PATHS__',P).replace('__HOT__',HOT)
import json,re as _re
rs=open('assets/logos/rovner-logo.svg').read()
rov=[{'c':1 if c=='1' else 0,'d':d} for c,d in _re.findall(r'<path class="cls-(\d)" d="([^"]+)"',rs)]
bor=[{'c':0,'d':d} for d in open('assets/logos/boring_paths.txt').read().split('\n') if d.strip()]
F=open('dist/fleet.min.js').read().replace('</script','<\\/script')
import base64
SD={k:base64.b64encode(open(f'assets/ships/{k}.glb','rb').read()).decode() for k in ('carrier','needle','skimmer','courier')}
s=s.replace('__FLEET__','<script>window.SHIP_DATA='+json.dumps(SD)+'</script>\n<script>window.FLEET_ASSETS='+json.dumps({'rov':rov,'rovVB':[76.58,8.29],'bor':bor,'borVB':[48.46,9.59]})+'</script>\n<script>'+F+'</script>')
SC=json.load(open('assets/scenes.json')); SJ=open('src/scene.js').read()
s=s.replace('__HOTSCENE__','')
i=s.rindex('</body>') if '</body>' in s else len(s)
STD=base64.b64encode(open('assets/statue/statue_c.glb','rb').read()).decode(); STM=open('assets/statue/yawn_morph.json').read(); STA=base64.b64encode(open('assets/statue/insc_alpha.png','rb').read()).decode(); ID='assets/statue/'; SIN=json.dumps({'ao':base64.b64encode(open(ID+'insc_ao.webp','rb').read()).decode(),'n':base64.b64encode(open(ID+'insc_normal.webp','rb').read()).decode(),'order':base64.b64encode(open(ID+'insc_order.png','rb').read()).decode(),'chars':sum(len(l.replace(' ','')) for l in json.load(open(ID+'lines.json')))}); SY=base64.b64encode(open('assets/audio/yawn_final.mp3','rb').read()).decode(); STJ=open('src/statue.js').read(); PLD=open('assets/planet/planet_data.json').read(); PLJ=open('src/planet.js').read(); SND=open('src/sound.js').read(); JS_=base64.b64encode(open('assets/audio/jump_final.mp3','rb').read()).decode(); HS_=base64.b64encode(open('assets/audio/hum_final.mp3','rb').read()).decode()
s=s[:i]+'<script>window.SCENES='+json.dumps(SC)+'</script>\n<script>'+SJ+'</script>\n<script>window.STATUE_DATA="'+STD+'";window.STATUE_MORPH='+STM+';window.STATUE_ALPHA="'+STA+'";window.STATUE_INSC='+SIN+';window.STATUE_YAWN="'+SY+'"</script>\n<script>'+STJ+'</script>\n'+'<script>window.PLANET_DATA='+PLD+'</script>\n<script>'+PLJ+'</script>\n'+'<script>window.JUMP_SOUND="'+JS_+'";window.HUM_SOUND="'+HS_+'"</script>\n<script>'+SND+'</script>\n'+s[i:]
open('dist/index.html','w').write(s)
import re;open('/tmp/intro.js','w').write(re.findall(r'<script>\n(.*?)</script>',s,re.S)[0]);print('ok')
