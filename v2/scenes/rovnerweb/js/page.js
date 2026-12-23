/* Rovner & Co website. Shell: BORING.ready() when drawable, BORING.go('/rovner-co') for the way back; plain links without it. */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches,B=window.BORING||null,root=document.documentElement;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),io2=t=>t*t*(3-2*t);
const seen=(el,fn,o={})=>{const i=new IntersectionObserver(es=>es.forEach(e=>fn(e.isIntersecting,e)),o);i.observe(el);return i};

// ---------- the way back
$$('#bar .bk,#end .aw').forEach(a=>a.addEventListener('click',e=>{if(B&&B.go&&!e.metaKey&&!e.ctrlKey){e.preventDefault();e.stopPropagation();B.go('/rovner-co')}}));

const bar=$('#bar');let ly=0;addEventListener('scroll',()=>{const y=scrollY;if(Math.abs(y-ly)<6)return;bar.classList.toggle('up',y>ly&&y>innerHeight*.5&&y+innerHeight<root.scrollHeight-60);ly=y},{passive:true});

// ---------- smooth scroll
let lenis=null;
function smooth(){if(RM||!window.Lenis||matchMedia('(hover:none)').matches)return;lenis=new Lenis({lerp:.11});const f=t=>{lenis.raf(t);requestAnimationFrame(f)};requestAnimationFrame(f)}

// ---------- I. the door: the site's own entrance. A click opens it; so does trying to scroll past it
const door=$('#door');let stage=null,st=0;
function open(){if(st!==1)return;st=2;
 const done=()=>{const a=RM?null:door.animate([{opacity:1},{opacity:0}],{duration:380,easing:'ease',fill:'forwards'});const end=()=>{root.classList.remove('shut');door.remove();smooth();$('#top').focus&&0;hello()};a?a.finished.then(end,end):end()};
 stage.exit(done);setTimeout(()=>{if(door.isConnected)done()},3200)}
if(B&&B.route&&B.route.open){root.classList.remove('shut');door.remove();smooth()}
else{
 stage=introStage(door,{real:true,hint:true});stage.play();st=1;
 door.addEventListener('click',open);
 let go=0;addEventListener('wheel',e=>{if(st===1&&Math.abs(e.deltaY)>4&&performance.now()>900)open()},{passive:true});
 door.addEventListener('touchstart',e=>{go=e.touches[0].clientY},{passive:true});door.addEventListener('touchmove',e=>{if(Math.abs(e.touches[0].clientY-go)>24)open()},{passive:true});
 addEventListener('keydown',e=>{if(st===1&&['ArrowDown','PageDown','End'].includes(e.key))open()});
 let rt;addEventListener('resize',()=>{if(st===1){clearTimeout(rt);rt=setTimeout(()=>stage.build(),120)}});
}

// ---------- II. the tower lights, floor by floor, and she winks
const her=$('#her'),FL=[[65.7,100],[49.1,65.7],[29.1,49.1],[5.1,29.1],[0,5.1]];
$('.fl',her).innerHTML=FL.map(([a,b],i)=>`<b style="--i:${i};clip-path:inset(${a}% 0 ${100-b}% 0);background:linear-gradient(to top,rgba(255,214,150,.66) ${100-b}%,rgba(255,214,150,0) ${(100-b+.85*(b-a)).toFixed(1)}%)"></b>`).join('');
let ht;const light=()=>{clearTimeout(ht);her.classList.remove('lit');void her.offsetWidth;her.classList.add('lit')};
function hello(){setTimeout(light,250);if(matchMedia('(hover:none)').matches)ht=setTimeout(()=>her.classList.remove('lit'),5200)}
if(matchMedia('(hover:hover)').matches){her.addEventListener('mouseenter',light);her.addEventListener('mouseleave',()=>her.classList.remove('lit'))}
her.addEventListener('click',light);

// ---------- films: nothing loads until it is near, nothing plays unless it is on screen
const PH=matchMedia('(max-width:720px)').matches;
$$('.film').forEach(f=>{const n='film/'+(PH?'m-':'')+f.dataset.film;let v=null,near=false,on=false;
 const load=()=>{const p=new Image();p.alt='';p.decoding='async';p.src=n+'.webp';f.append(p);if(RM)return;
  v=document.createElement('video');v.muted=v.defaultMuted=v.playsInline=v.loop=true;v.setAttribute('muted','');v.setAttribute('playsinline','');v.preload='auto';v.disablePictureInPicture=true;v.tabIndex=-1;
  v.innerHTML=`<source src="${n}.mp4" type="video/mp4"><source src="${n}.webm" type="video/webm">`;v.addEventListener('playing',()=>f.classList.add('on'),{once:true});f.append(v);if(on)v.play().catch(()=>{})};
 seen(f,i=>{if(i&&!near){near=true;load()}},{rootMargin:'90% 0px'});
 seen(f,i=>{on=i;if(v){i?v.play().catch(()=>{}):v.pause()}},{threshold:.2})});

// ---------- III. the headers: start on the title, lose the wash, travel to the joke
const shots=$$('.shot').map(s=>{const im=$('img',s),n=k=>s.dataset[k].split(',').map(Number);seen(s,i=>{if(i&&!im.src)im.src=im.dataset.src},{rootMargin:'150% 0px'});return{s,im,w:$('.wash',s),a:n('from'),b:n(PH?'toph':'to'),fr:$('.fr',s),hv:false}});
// pointing at a title lifts the wash after half a second, as on the site
shots.forEach(o=>{let t;o.fr.addEventListener('mousemove',e=>{if(!o.hv&&(e.movementX||e.movementY)&&!t)t=setTimeout(()=>{t=0;o.hv=true;req()},500)});o.fr.addEventListener('mouseleave',()=>{clearTimeout(t);t=0;o.hv=false;req()})});
function shot(o){const r=o.s.getBoundingClientRect(),vh=innerHeight;if(r.bottom<0||r.top>vh)return;const W=o.fr.clientWidth,H=o.fr.clientHeight,p=RM?0:clamp(-r.top/Math.max(1,o.s.offsetHeight-H));
 const m=io2(clamp((p-.05)/.72)),z=o.a[2]+(o.b[2]-o.a[2])*m,s=Math.max(W/2400,H/1029)*z,iw=2400*s,ih=1029*s;
 const fx=o.a[0]+(o.b[0]-o.a[0])*m,fy=o.a[1]+(o.b[1]-o.a[1])*m;
 const x=clamp(W/2-fx*iw,W-iw,0),y=ih<H?H-ih:clamp(H/2-fy*ih,H-ih,0);if(PH){const f=clamp((H-ih)/60);o.im.style.webkitMaskImage=o.im.style.maskImage=f?`linear-gradient(rgba(0,0,0,${1-f}),#000 5%)`:'none'}o.im.style.transform=`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
 o.w.style.opacity=RM?0:o.hv&&p<.04?0:(1-clamp((p-.02)/.13)).toFixed(3)}

// ---------- the rest of the headers, passing in rows
const WL=[['about','biz-ll','fo','biz-cyber','careers'],['biz-bonds','billing','cc','biz-hub','biz-cr'],['refer','biz-do','reviews','biz-mm','team']];
const wall=$('#wall'),rows=$$('.wr',wall);
seen(wall,i=>{if(i&&!rows[0].firstChild)rows.forEach((r,k)=>{r.innerHTML=[...WL[k],...WL[k].slice(0,2)].map(n=>`<img src="img/w-${n}.webp" height="560" alt="" decoding="async">`).join('')})},{rootMargin:'120% 0px'});
function pass(){const r=wall.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;const p=clamp((innerHeight-r.top)/(innerHeight+r.height));rows.forEach((w,k)=>{const span=Math.min(w.scrollWidth-innerWidth,innerWidth*(PH?1.7:.9));const d=+w.dataset.d;w.style.transform=`translate3d(${(-(d<0?p:1-p)*span-innerWidth*.08).toFixed(1)}px,0,0)`})}

let raf=0;const req=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;shots.forEach(shot);if(!RM)pass()})};
addEventListener('scroll',req,{passive:true});addEventListener('resize',req);shots.forEach(o=>o.im.addEventListener('load',req));req();

// ---------- IV. the board: pick a state
const br=$$('.br'),tiles=$$('.ti'),AB='ABCDEFGHIJKLMNOPRSTUVWY';br.forEach(r=>r.innerHTML='<i></i>'.repeat(14));
function flap(r,s){s=s.toUpperCase();[...r.children].forEach((c,i)=>{const t=s[i]||'';let n=RM?0:2+(i%4)+Math.floor(Math.random()*3);clearInterval(c._t);if(!n){c.textContent=t;return}
 c._t=setInterval(()=>{c.classList.remove('f');void c.offsetWidth;c.classList.add('f');if(n--<=0){c.textContent=t;clearInterval(c._t)}else c.textContent=AB[Math.floor(Math.random()*AB.length)]},65)})}
let cur=null;function pick(t){if(t===cur)return;cur=t;tiles.forEach(x=>x.classList.toggle('pk',x===t));const on=t.classList.contains('on');flap(br[0],t.dataset.n);flap(br[1],on?'Licensed':'Not yet');br[1].classList.toggle('no',!on);$('#bdv').textContent=t.dataset.n+(on?', licensed':', not yet')}
const map=$('.map'),fla=tiles.find(t=>t.dataset.n==='Florida');let hv;
map.addEventListener('click',e=>{const t=e.target.closest('.ti');if(t)pick(t)});
if(matchMedia('(hover:hover)').matches)map.addEventListener('mouseover',e=>{const t=e.target.closest('.ti');clearTimeout(hv);if(t)hv=setTimeout(()=>pick(t),90)});
let bo=false;seen($('#bd'),i=>{if(!i||bo)return;bo=true;pick(fla);if(RM)return;const g=t=>{const s=getComputedStyle(t);return[+s.gridColumnStart,+s.gridRowStart]},f=g(fla);
 tiles.filter(t=>t.classList.contains('on')).forEach(t=>{const p=g(t),d=Math.hypot(p[0]-f[0],p[1]-f[1]);setTimeout(()=>{t.classList.add('fl');setTimeout(()=>t.classList.remove('fl'),240)},300+d*95)})},{threshold:.6});

// ---------- V. the skyline: it drifts, you can drag it, the windows light, the palms write home
const sk=$('#st'),tag=$('#tag'),sky=$('#sky');let held=false,vis=false,dir=1,rest=0,sx=0;
seen(sk,i=>{vis=i;if(i&&!RM)requestAnimationFrame(drift)},{threshold:.1});
let lt=0;function drift(t){if(!vis)return;const dt=Math.min(50,t-lt);lt=t;if(!held&&t>rest){if(Math.abs(sx-sk.scrollLeft)>2)sx=sk.scrollLeft;sx+=dir*dt*.045;const M=sk.scrollWidth-sk.clientWidth;if(sx>=M){sx=M;dir=-1}if(sx<=0){sx=0;dir=1}sk.scrollLeft=sx}requestAnimationFrame(drift)}
const pause=(ms=2500)=>{rest=performance.now()+ms};
let dn=null,moved=0;sk.addEventListener('pointerdown',e=>{pause(4000);if(e.pointerType!=='mouse')return;dn={x:e.clientX,l:sk.scrollLeft};moved=0;held=true});
addEventListener('pointermove',e=>{if(!dn)return;const d=e.clientX-dn.x;moved=Math.max(moved,Math.abs(d));if(moved>4)sk.classList.add('dr');sk.scrollLeft=dn.l-d;tag.classList.remove('on')});
addEventListener('pointerup',()=>{if(!dn)return;dn=null;held=false;sk.classList.remove('dr');sx=sk.scrollLeft;pause()});
sk.addEventListener('touchstart',()=>pause(5000),{passive:true});sk.addEventListener('dragstart',e=>e.preventDefault());
let lit=null;function name(el){if(lit)lit.classList.remove('lit');lit=el;if(!el){tag.classList.remove('on');return}el.classList.add('lit');const n=el.dataset.n||$('#pcn')&&PALM[el.dataset.palm][0],c=el.dataset.c||PALM[el.dataset.palm][1];tag.innerHTML=`${n}<i>${c}</i>`;
 const b=el.getBoundingClientRect(),s=sky.getBoundingClientRect(),w=tag.offsetWidth;tag.style.transform=`translate(${clamp(b.left+b.width/2-w/2,10,innerWidth-w-10)}px,${b.top-s.top-tag.offsetHeight-12}px)`;tag.classList.add('on')}
const PALM={royal:['Royal palm','Roystonea regia','Cuba’s national tree, and native to South Florida. Its smooth grey trunk swells in the middle like a column, and it can grow taller than 80 feet.'],sabal:['Sabal palm','Sabal palmetto','Florida’s state tree since 1953. In 1970 the legislature ordered the coconut palm on the state seal swapped for a sabal.'],canary:['Canary Island date palm','Phoenix canariensis','By law the natural symbol of the Canary Islands, alongside the canary. The “pineapple” at the top of its trunk is made of the stubs left when old fronds are trimmed.'],areca:['Areca palm','Dypsis lutescens','Also called the butterfly palm, for the way its fronds arch up and out. Native to Madagascar, it is now a staple of South Florida hedges.']};
sk.addEventListener('mouseover',e=>{const t=e.target.closest('.bl,.pl');if(t&&!dn){pause(3500);name(t)}});sk.addEventListener('mousemove',()=>{if(!dn)pause(1800)},{passive:true});sk.addEventListener('mouseleave',()=>name(null));
sk.addEventListener('click',e=>{if(moved>6){moved=0;return}const p=e.target.closest('.pl'),b=e.target.closest('.bl');if(p)card(p);else if(b)name(b)});
sk.addEventListener('scroll',()=>{if(lit&&matchMedia('(hover:none)').matches)name(null)},{passive:true});

const pco=$('#pco');let back=null;
function card(p){const k=p.dataset.palm,d=PALM[k];back=p;name(null);$('#pcn').textContent=d[0];$('#pcp').textContent=d[2];$('#pcc').textContent=d[1];const im=$('#pci');im.src=`img/palm-${k}.webp`;im.alt=d[0];$('#pcs').innerHTML=$('svg',p).outerHTML;pco.hidden=false;void pco.offsetWidth;pco.classList.add('on');if(lenis)lenis.stop();$('.pcx').focus({preventScroll:true})}
function shut(){pco.classList.remove('on');if(lenis)lenis.start();setTimeout(()=>{pco.hidden=true},RM?0:300);if(back)back.focus({preventScroll:true});back=null}
pco.addEventListener('click',e=>{if(e.target===pco||e.target.closest('.pcx'))shut()});addEventListener('keydown',e=>{if(pco.hidden)return;if(e.key==='Escape')shut();if(e.key==='Tab'){e.preventDefault();$('.pcx').focus()}});

if(B&&B.ready)B.ready();
