/* Boring — the site shell.
   Every Webflow page loads this one file. It takes over the window, reads the URL and plays the right scene. Each scene
   is a self-contained piece (the opening, the war room, an arrival, a monument, a viewer) served from this repo through
   jsDelivr and shown in a full-bleed same-origin frame, so every piece keeps its own fonts, styling and interactions.
   Moving between scenes never reloads the page: the shell swaps frames with the piece's own transition and updates the
   URL (history API), so the back button works and every URL is also a real Webflow page for direct links. */
(() => {
  if (window.__BORING_SHELL) return; window.__BORING_SHELL = 1;
  const me = document.currentScript;
  const BASE = ((me && me.dataset.base) || window.BORING_BASE || '').replace(/\/?$/, '/');
  // jsDelivr serves a GitHub commit only while the whole tree stays under 50 MB, so the scenes ship in two pinned
  // bundles: the arrival (its ship models are big) in one, everything else in the other
  const BASE_B = ((me && me.dataset.baseB) || BASE).replace(/\/?$/, '/');
  const BASE_C = ((me && me.dataset.baseC) || BASE).replace(/\/?$/, '/');
  const baseOf = s => (s === 'arrival' ? BASE_B : s === 'canopy' || s === 'landing' ? BASE_C : BASE);
  // scenes still being finished are switched on here one at a time as they are published
  const LIVE = Object.assign({ home: true, canopy: true, landing: true }, window.BORING_LIVE || {});
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- the routes ---------- */
  const PROJ = {
    cryo: { slug: 'cryo', name: 'CRYO', arrival: 'cryo', kinds: { logo: 'LOGO', '3d': '3D', web: 'WEB', brand: 'BRAND' } },
    'rovner-co': { slug: 'rovner-co', name: 'Rovner & Co', arrival: 'rovner', kinds: { website: 'WEBSITE', 'design-system': 'DESIGN SYSTEM', logo: 'LOGO', illustration: 'ILLUSTRATION', alphabet: 'ALPHABET' } }
  };
  // the viewers that exist; everything else shows the "viewer coming" placeholder
  // scenes that behave like the brand viewer (light pages, Home at the bottom right, no Back of their own)
  const LIKE_BRAND = ['brand', 'cryologo'];
  // the work, shown inside the thin slate frame; and the full-bleed scenes that only get the instruments
  const SLATE = ['brand', 'cryologo', 'alphabet', 'logo', 'soon'], FLOAT = ['arrival', 'monument', 'warroom', 'intro'];
  const VIEWERS = { 'cryo/brand': 'brand', 'cryo/logo': 'cryologo', 'rovner-co/alphabet': 'alphabet', 'rovner-co/logo': 'logo' };
  const TITLES = { LOGO: 'Logo', '3D': '3D', WEB: 'Website design', BRAND: 'Brand system', WEBSITE: 'Website', 'DESIGN SYSTEM': 'Design system', ILLUSTRATION: 'Illustration', ALPHABET: 'Alphabet' };
  const slugOf = k => String(k).toLowerCase().replace(/\s+/g, '-');
  const OLD = { opening: 'intro', warroom: 'warroom' };
  function resolve(path) {
    const [pp, qs] = String(path || '/').split('?');
    const p = pp.replace(/\/+$/, '') || '/';
    if (p === '/') { const o = OLD[new URLSearchParams(qs || '').get('old')]; if (o) return { path: '/', url: '/?old=' + new URLSearchParams(qs).get('old'), scene: o, old: true, title: 'Boring' };
      let seen = false; try { seen = localStorage.getItem('boring-seen') === '1'; } catch (_) {}
      const again = new URLSearchParams(qs || '').has('intro');
      return seen && !again ? { path: '/', scene: 'seat', route: { direct: true }, title: 'Boring' } : { path: '/', scene: 'title', title: 'Boring' }; }
    if (p === '/about' && LIVE.home) return { path: '/about', scene: 'home', route: { enter: 'about', chart: '/' }, title: 'About — Boring' };
    if (p === '/site-index' || p === '/index') return { path: '/site-index', scene: null, index: true, title: 'Index — Boring' };
    const [, a, b] = p.split('/'), pr = PROJ[a];
    if (!pr) return null;   // not a page of this site (the old About, Contact and episode pages keep their own behaviour)
    if (!b && pr.slug === 'cryo' && LIVE.canopy) return { path: p, scene: 'canopy', route: { base: '/cryo', project: 'cryo', projectName: pr.name }, title: pr.name + ' — Boring' };
    if (!b) return { path: p, scene: 'arrival', route: { project: pr.arrival, base: '/' + pr.slug, projectName: pr.name }, title: pr.name + ' — Boring' };
    const K = pr.kinds[b]; if (!K) return resolve('/' + pr.slug); if (0) return { path: '/' + pr.slug, scene: 'arrival', route: { project: pr.arrival, base: '/' + pr.slug, projectName: pr.name }, title: pr.name + ' — Boring' };
    const viewer = VIEWERS[pr.slug + '/' + b] || 'soon';
    const no = Object.keys(pr.kinds).indexOf(b) + 1;
    const vr = { project: pr.arrival, projectName: pr.name, cat: K, label: K, title: TITLES[K], no, home: true };
    const t = pr.name + ' · ' + TITLES[K] + ' — Boring';
    // CRYO's kinds of work each have a monument first; Rovner & Co cuts straight to the viewer for now
    if (pr.slug === 'cryo' && LIVE.landing) return { path: p, scene: viewer, route: vr, title: t, site: b };
    if (pr.slug === 'cryo') return { path: p, scene: 'monument', route: { ...vr, monument: true }, then: { scene: viewer, route: vr }, title: t };
    return { path: p, scene: viewer, route: vr, title: t };
  }

  /* ---------- the page: Webflow's body is kept, hidden; the shell draws everything ---------- */
  const css = `
html,body{margin:0!important;height:100%!important;overflow:hidden!important;background:#000!important}
body>*:not(.bz-root){display:none!important}
.bz-root{position:fixed;inset:0;z-index:2147483000;background:#000;color:#ecebe6;font:500 12px/1.4 "IBM Plex Mono",ui-monospace,Menlo,monospace;letter-spacing:.08em}
.bz-root *{box-sizing:border-box}
.bz-frame{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#000;opacity:0;transition:opacity var(--bz-fade,.6s) ease;transform-origin:50% 50%}
.bz-frame.on{opacity:1}
.bz-veil{position:absolute;inset:0;pointer-events:none;opacity:0;background:#000;transition:opacity .45s ease}
.bz-veil.white{background:#e9f1ff}.bz-veil.red{background:rgba(255,120,80,.55)}
.bz-chrome{display:none!important}
/* ---- the work frame: a hairline slate round the work; the work itself is never treated ---- */
.bz-root{--st:30px;--sb:40px;--sx:8px;--ph:#ff5a26}
.bz-frame.in{left:var(--sx);top:var(--st);width:calc(100% - 2*var(--sx));height:calc(100% - var(--st) - var(--sb));outline:1px solid rgba(255,90,38,.42);outline-offset:0}
.bz-ui{position:absolute;inset:0;z-index:5;pointer-events:none}
.bz-ui>*{position:absolute;pointer-events:auto}
.bz-ui svg.bz-hz{display:block;overflow:visible;max-width:none!important;flex:none}.bz-ui .bz-lb{flex:none;display:block}.bz-ui *{box-sizing:border-box}.bz-ui svg.bz-hz path{fill:none;stroke:var(--ph);stroke-width:1.15;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 2px rgba(255,90,38,.55))}
.bz-cat,.bz-reel{pointer-events:none!important;opacity:.9}
.bz-cat{left:calc(var(--sx) + 4px);top:calc((var(--st) - 10px)/2)}
.bz-reel{left:50%;bottom:calc((var(--sb) - 10px)/2);transform:translateX(-50%)}
/* instruments: small worn console parts, never web buttons */
.bz-ins{appearance:none;-webkit-appearance:none;border:0;padding:0;margin:0;background:none;color:inherit;font:inherit;cursor:pointer;display:flex;align-items:center;gap:7px;height:30px;outline:0}
.bz-ins:focus-visible{box-shadow:0 0 0 1px var(--ph),0 0 10px rgba(255,90,38,.6)}
.bz-ins[hidden]{display:none}
.bz-plate{position:relative;display:block;height:24px;border-radius:3px;background:linear-gradient(#3b3c38,#23241f);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),inset 0 -1px 0 rgba(0,0,0,.6),0 1px 2px rgba(0,0,0,.7);border:1px solid #14140f}
.bz-plate::before,.bz-plate::after{content:"";position:absolute;top:50%;width:3px;height:3px;margin-top:-1.5px;border-radius:50%;background:#15150f;box-shadow:0 1px 0 rgba(255,255,255,.12)}
.bz-plate::before{left:3px}.bz-plate::after{right:3px}
/* recall: a red switch under a wire guard; hover lifts the guard in three steps, click throws it */
.bz-recall .bz-plate{width:46px}
.bz-recall .bz-lv{position:absolute;left:50%;top:50%;width:9px;height:14px;margin:-7px 0 0 -4.5px;border-radius:2px;background:linear-gradient(#e5483a,#8c1d14);box-shadow:0 1px 1px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.3);transform-origin:50% 100%;transform:rotate(-14deg);transition:transform .08s steps(2)}
.bz-recall .bz-gd{position:absolute;left:50%;top:2px;width:22px;height:18px;margin-left:-11px;border:2px solid #b9b3a2;border-bottom:0;border-radius:6px 6px 0 0;box-shadow:0 1px 0 rgba(0,0,0,.6);transform-origin:50% 0;transition:transform .18s steps(3),opacity .18s steps(3)}
.bz-recall:hover .bz-gd,.bz-recall:focus-visible .bz-gd,.bz-recall.up .bz-gd{transform:perspective(60px) rotateX(74deg);opacity:.75}
.bz-recall.thrown .bz-lv{transform:rotate(16deg)}
/* sound selector: three detents, ALL / RADIO / SILENCE */
.bz-sel .bz-plate{width:30px}
.bz-sel .bz-kn{position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#6b6c66,#2b2c27 70%);box-shadow:0 1px 2px rgba(0,0,0,.8);transition:transform .1s steps(2)}
.bz-sel .bz-kn::after{content:"";position:absolute;left:50%;top:1px;width:2px;height:7px;margin-left:-1px;background:#e9e2d3;border-radius:1px}
.bz-sel[data-p="0"] .bz-kn{transform:rotate(-52deg)}.bz-sel[data-p="2"] .bz-kn{transform:rotate(52deg)}
.bz-ins:hover .bz-plate{filter:brightness(1.25)}
/* the radio: a slot in the frame that the Spotify player sits in; it opens when touched */
.bz-radio{width:126px;height:38px;border-radius:4px;background:linear-gradient(#34352f,#1c1d19);border:1px solid #101010;box-shadow:inset 0 1px 0 rgba(255,255,255,.13),0 1px 3px rgba(0,0,0,.8);transition:width .22s steps(4),height .22s steps(4)}
.bz-radio .bz-slot{position:absolute;left:4px;top:3px;right:4px;bottom:3px;border-radius:3px;background:#050505;box-shadow:inset 0 2px 4px #000,inset 0 0 0 1px #000;overflow:hidden}
.bz-radio .bz-sp{position:absolute;left:0;top:0;width:300px;height:80px;border-radius:12px;overflow:hidden;transform-origin:0 0;transform:scale(.3934);filter:saturate(.55) brightness(.8);transition:transform .22s steps(4),filter .2s}
.bz-radio .bz-tap{position:absolute;inset:0;border:0;padding:0;background:none;cursor:pointer;appearance:none;-webkit-appearance:none}
.bz-radio.open{width:308px;height:86px}.bz-radio.open .bz-sp{transform:none;filter:none}.bz-radio.open .bz-tap{display:none}
/* where things sit, by kind of scene */
.bz-root[data-ui=slate] .bz-recall{left:calc(var(--sx) + 2px);bottom:calc((var(--sb) - 30px)/2)}
.bz-root[data-ui=slate] .bz-orbit{left:calc(var(--sx) + 118px);bottom:calc((var(--sb) - 30px)/2)}
.bz-root[data-ui=slate] .bz-sel{right:calc(var(--sx) + 2px);top:calc((var(--st) - 30px)/2)}
.bz-root[data-ui=slate] .bz-radio{right:var(--sx);bottom:1px}
.bz-root[data-ui=float] .bz-recall{left:12px;top:10px}.bz-root[data-ui=float] .bz-sel{left:140px;top:10px}.bz-root[data-ui=float] .bz-orbit{left:250px;top:10px}
.bz-root[data-ui=float] .bz-radio,.bz-root[data-ui=seat] .bz-radio{right:10px;bottom:10px}
.bz-root[data-ui=float] .bz-cat,.bz-root[data-ui=float] .bz-reel,.bz-root[data-ui=seat] .bz-cat,.bz-root[data-ui=seat] .bz-reel,.bz-root[data-ui=seat] .bz-recall,.bz-root[data-ui=seat] .bz-sel,.bz-root[data-ui=seat] .bz-orbit{display:none}
.bz-root[data-ui=none] .bz-ui>*{display:none}
/* opened straight on a still: no lone instrument on black, they come in with the picture */
.bz-ui{transition:opacity .3s linear}.bz-root.cold .bz-ui{opacity:0;transition:none}
.bz-skip{right:14px;bottom:12px;padding:0 6px}
.bz-root[data-ui=float] .bz-skip{right:auto;left:12px;bottom:10px}
/* a landing shot: nothing on screen but the way past it */
.bz-root[data-ui=shot] .bz-ui>*:not(.bz-skip){display:none}
/* the title film keeps its player exactly where its maker put it: no housing */
.bz-root[data-ui=title] .bz-ui>*:not(.bz-radio){display:none}
.bz-root[data-ui=title] .bz-radio{left:max(12px,2vw);bottom:max(10px,2vh);width:300px;height:80px;background:none;border:0;box-shadow:none;opacity:0;transition:opacity 1.2s;pointer-events:none}
.bz-root[data-ui=title] .bz-radio.on{opacity:.8;pointer-events:auto}.bz-root[data-ui=title] .bz-radio.on:hover{opacity:1}
.bz-root[data-ui=title] .bz-radio .bz-slot{inset:0;background:none;box-shadow:none;border-radius:12px}.bz-root[data-ui=title] .bz-radio .bz-sp{transform:none;filter:none}.bz-root[data-ui=title] .bz-radio .bz-tap{display:none}
@media(max-width:600px){
  .bz-root{--st:30px;--sb:46px;--sx:0px}
  .bz-ins{height:40px}
  .bz-root[data-ui=slate] .bz-recall{left:6px}.bz-root[data-ui=slate] .bz-orbit{left:70px}.bz-root[data-ui=slate] .bz-recall .bz-hz,.bz-root[data-ui=float] .bz-recall .bz-hz{display:none}
  .bz-root[data-ui=slate] .bz-sel{right:6px;top:-5px}
  .bz-root[data-ui=slate] .bz-radio{right:4px;bottom:4px}
  .bz-reel{left:auto;right:138px;transform:none}
  .bz-root[data-ui=float] .bz-sel{left:72px}.bz-root[data-ui=float] .bz-sel .bz-hz{display:none}.bz-root[data-ui=float] .bz-orbit{left:116px}
  .bz-root[data-ui=seat] .bz-radio{right:auto;left:6px;bottom:auto;top:6px}
  .bz-root[data-ui=title] .bz-radio{width:220px}.bz-root[data-ui=title] .bz-radio .bz-sp{width:220px}
  .bz-radio.open{width:308px}
}
.bz-load{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:14px;pointer-events:none;opacity:0;transition:opacity .3s;text-transform:uppercase;color:rgba(236,235,230,.6)}
.bz-load.on{opacity:1}
.bz-load i{display:block;width:140px;height:1px;background:rgba(255,74,30,.25);position:relative;overflow:hidden}
.bz-load i::after{content:"";position:absolute;inset:0;width:40%;background:#ff4a1e;box-shadow:0 0 8px #ff4a1e;animation:bz-run 1.1s ease-in-out infinite}
@keyframes bz-run{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
.bz-chrome{position:absolute;left:clamp(10px,1.6vw,18px);bottom:clamp(10px,1.8vh,18px);display:flex;gap:6px;z-index:5;transition:opacity .4s}
.bz-chrome.top{bottom:auto;top:clamp(10px,1.6vw,18px)}
.bz-chrome.right{left:auto;right:clamp(10px,1.6vw,18px)}
.bz-chrome.hide{opacity:0;pointer-events:none}
.bz-btn{min-height:40px;padding:0 13px;background:rgba(10,10,11,.66);border:1px solid rgba(255,255,255,.22);border-radius:3px;color:#ecebe6;font:inherit;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:inline-flex;align-items:center;gap:7px}
.bz-btn:hover{border-color:rgba(255,255,255,.55)}
.bz-btn:focus-visible{outline:2px solid #ff8a5c;outline-offset:2px}
.bz-btn[hidden]{display:none}
.bz-btn .dot{width:6px;height:6px;border-radius:50%;background:#ff4a1e;box-shadow:0 0 6px #ff4a1e}
.bz-btn[aria-pressed=true] .dot{background:#555;box-shadow:none}
.bz-ret{position:absolute;left:4vw;bottom:8vh;color:#ff4a1e;text-shadow:0 0 8px #ff4a1e;font-size:max(11px,1.3vw);opacity:0;transition:opacity .2s;pointer-events:none;z-index:6}
.bz-dot{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#fffaf0;box-shadow:0 0 30px 14px rgba(255,250,240,.8);opacity:0;pointer-events:none;z-index:6}
.bz-index{position:absolute;inset:0;overflow:auto;background:#0a0a0b;padding:clamp(20px,4vw,56px);font:15px/1.55 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:0}
.bz-index h1{font:700 clamp(28px,4vw,44px)/1.05 Archivo,"Helvetica Neue",Helvetica,Arial,sans-serif;margin:0 0 6px}
.bz-index h2{font-size:13px;color:#ff8a5c;text-transform:uppercase;letter-spacing:.1em;margin:36px 0 10px;font-weight:500}
.bz-index p{color:#a19f97;max-width:72ch;margin:0 0 10px}
.bz-index ul{list-style:none;margin:0;padding:0;display:grid;gap:2px;max-width:920px}
.bz-index li{display:grid;grid-template-columns:minmax(0,260px) minmax(0,1fr);gap:14px;padding:9px 0;border-top:1px solid #26252a}
.bz-index a{color:#ecebe6;text-decoration:none;border-bottom:1px solid rgba(255,74,30,.6);overflow-wrap:anywhere}
.bz-index a:hover{color:#ff8a5c}
.bz-index small{color:#8a8880;font-size:13px}
.bz-index .tag{display:inline-block;font-size:11px;text-transform:uppercase;letter-spacing:.08em;padding:1px 6px;border:1px solid #57524a;margin-left:6px;color:#d9d3c6}
.bz-index .tag.real{border-color:#ff4a1e;color:#ff8a5c}
@media(max-width:600px){.bz-index li{grid-template-columns:minmax(0,1fr);gap:2px}.bz-btn{min-height:40px;min-width:40px;padding:0 11px;justify-content:center}.bz-btn .lbl{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}
/* the cursor: a hairline crosshair and one word for what a click does; over empty space in a project it becomes the
   project's moon in miniature, with "Back to orbit" passing through a bracketed window one word at a time */
html.bz-nocur,html.bz-nocur *{cursor:none!important}
.bz-cur{position:fixed;left:0;top:0;z-index:20;pointer-events:none;opacity:0;transition:opacity .25s;--ink:#ECE6D8;--ease:cubic-bezier(.625,.05,0,1);font:500 11px/1 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--ink)}
.bz-cur.show{opacity:1}
.bz-cur.light{--ink:#161618}
.bz-cur:not(.light) i,.bz-cur:not(.light) .cl,.bz-cur:not(.light) .mqw{filter:drop-shadow(0 0 2px rgba(0,0,0,.55))}
.bz-cur i{position:absolute;left:0;top:0;width:13px;height:13px;translate:-50% -50%;transition:rotate .45s var(--ease),scale .45s var(--ease),opacity .25s}
.bz-cur i::before,.bz-cur i::after{content:"";position:absolute;background:var(--ink)}
.bz-cur i::before{left:0;right:0;top:50%;height:1px;margin-top:-.5px}
.bz-cur i::after{top:0;bottom:0;left:50%;width:1px;margin-left:-.5px}
.bz-cur.btn i{rotate:45deg;scale:.8}
.bz-cur.home i{scale:0;opacity:0}
.bz-cur .cl{position:absolute;left:12px;top:9px;white-space:nowrap;transition:opacity .2s,translate .3s var(--ease)}
.bz-cur .cl.out{opacity:0;translate:0 -4px}
.bz-cur.home .cl{opacity:0}
.bz-cur .pp{position:absolute;left:0;top:0;width:68px;height:68px;translate:-50% -50%;scale:.2;opacity:0;transition:scale .6s var(--ease),opacity .3s}
.bz-cur .pp canvas{display:block;width:100%;height:100%}
.bz-cur.rv .pp canvas{filter:sepia(.55) saturate(1.5) hue-rotate(-12deg) brightness(.92)}
.bz-cur.home .pp{scale:1;opacity:1}
.bz-cur .mqw{position:absolute;left:32px;top:-.65em;height:1.3em;line-height:1.3em;display:flex;align-items:center;font-style:normal;opacity:0;translate:-8px 0;transition:opacity .3s,translate .5s var(--ease)}
.bz-cur .mqw::before{content:"["}.bz-cur .mqw::after{content:"]"}
.bz-cur.home .mqw{opacity:1;translate:0 0}
.bz-cur .mq{position:relative;display:block;height:1.3em;overflow:hidden;font-style:normal}
.bz-cur .mq s{position:absolute;left:0;top:0;height:100%;text-decoration:none;will-change:transform}
.bz-cur .mq s b{position:absolute;top:0;font-weight:inherit;white-space:nowrap}
.bz-cur .mq.still{overflow:visible;padding:0 .35em}.bz-cur .mq.still s{position:static;transform:none!important}.bz-cur .mq.still s b{position:static}
.bz-root.pull .bz-frame.on{transition:transform .75s cubic-bezier(.7,0,.84,0),opacity .75s ease-in,filter .75s;filter:blur(2px) brightness(.6)}
@media (prefers-reduced-motion:reduce){.bz-frame{transition:none}.bz-load i::after{animation:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  if (!document.querySelector('link[href*="IBM+Plex+Mono"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Archivo:wght@700&family=IBM+Plex+Mono:wght@500&display=swap'; document.head.appendChild(l); }

  const root = document.createElement('div'); root.className = 'bz-root';
  root.innerHTML = `<div class="bz-veil"></div><div class="bz-load"><i></i><span>Loading</span></div>
<div class="bz-ui"><span class="bz-cat" aria-hidden="true"></span><span class="bz-reel" aria-hidden="true"></span>
<button class="bz-ins bz-recall" type="button" aria-label="Recall: come home" data-word="Home"><span class="bz-plate"><i class="bz-lv"></i><i class="bz-gd"></i></span><span class="bz-lb" data-hz="RECALL"></span></button>
<button class="bz-ins bz-orbit" type="button" aria-label="Back to orbit" data-word="Orbit" hidden><span class="bz-lb" data-hz="▸ ORBIT"></span></button>
 <button class="bz-ins bz-skip" type="button" aria-label="Skip this shot" data-word="Skip" hidden><span class="bz-lb" data-hz="▸ SKIP"></span></button>
<button class="bz-ins bz-sel" type="button" aria-label="Sound selector" data-word="Sound" data-p="0"><span class="bz-lb"></span><span class="bz-plate"><i class="bz-kn"></i></span></button>
<div class="bz-radio" aria-label="Radio: the 1977 soundtrack album, on Spotify"><div class="bz-slot"><div class="bz-sp"><div></div></div></div><button class="bz-tap" type="button" aria-label="Open the radio" data-word="Radio"></button></div></div>
<div class="bz-ret">RETURNING \u25b8 FORTRESS</div><div class="bz-dot"></div>
<div class="bz-cur" aria-hidden="true"><i></i><span class="cl"></span><b class="pp"><canvas></canvas></b><em class="mqw"><em class="mq"><s></s></em></em></div>
<div class="bz-chrome hide"><button class="bz-btn" type="button" data-home aria-label="Home" hidden>\u2190<span class="lbl">Home</span></button><button class="bz-btn" type="button" data-orbit hidden>Back to orbit</button><button class="bz-btn" type="button" data-mute aria-pressed="false"><span class="dot"></span><span class="lbl">Sound on</span></button></div>`;
  const mount = () => { if (!root.isConnected) document.body.appendChild(root); };
  const veil = root.querySelector('.bz-veil'), loader = root.querySelector('.bz-load'), chrome = root.querySelector('.bz-chrome');
  const bOrbit = chrome.querySelector('[data-orbit]'), bHome = chrome.querySelector('[data-home]'), bMute = chrome.querySelector('[data-mute]'), ret = root.querySelector('.bz-ret'), dot = root.querySelector('.bz-dot');

  /* ---------- sound: one switch for the whole site. Pieces make their AudioContext through the shell, which can
     start it (the click that led here counts) and silence it. ---------- */
  let muted = false; try { muted = localStorage.getItem('boring-muted') === '1'; } catch (_) {}
  const ctxs = new Set(), muteFns = new Set();
  function setMuted(m) {
    muted = m; try { localStorage.setItem('boring-muted', m ? '1' : '0'); } catch (_) {}
    bMute.setAttribute('aria-pressed', String(m)); bMute.querySelector('.lbl').textContent = m ? 'Sound off' : 'Sound on'; bMute.setAttribute('aria-label', m ? 'Sound off' : 'Sound on');
    for (const c of ctxs) { try { m ? c.suspend() : c._resume(); } catch (_) {} }
    for (const f of muteFns) { try { f(m); } catch (_) {} }
  }
  bMute.addEventListener('click', () => { setMuted(!muted); if (muted) MUSIC.pause(); else MUSIC.play(); }); setMuted(muted);
  const AC = window.AudioContext || window.webkitAudioContext;

  /* ---------- music: the one Spotify embed, owned by the shell so it plays on across every scene. It is the album
     the title film's track opens, so it runs on from track to track. Nothing here hosts or replaces the music. ---------- */
  const MUSIC = (() => {
    const URI = 'spotify:album:55gMu4AvAKCbCaGv3GIXgy', box = root.querySelector('.bz-sp');
    let ctrl = null, asked = false, early = false, want = true, started = false, playing = false, first = true, okR; const ready = new Promise(r => (okR = r)), subs = new Set();
    try { want = localStorage.getItem('boring-music') !== '0'; } catch (_) {}
    window.onSpotifyIframeApiReady = API => { API.createController(box.firstElementChild, { uri: URI, width: '100%', height: 80 }, c => { ctrl = c;
      c.addListener('playback_update', e => { const d = (e && e.data) || {}; playing = !d.isPaused; if (playing && d.position > 0) started = true;
        if (d.playingURI && !/3ZSf1TJZyRb0rnWYuUtdX4/.test(d.playingURI)) first = false;
        box.closest('.bz-radio').classList.toggle('on', started); for (const f of subs) { try { f(e); } catch (_) {} } });
      c.addListener('ready', () => { if (early) { early = false; api.kick(); } });
      okR(c); }); };
    const safe = fn => { try { ctrl && fn(ctrl); } catch (_) {} };
    const api = {
      boot() { if (api.up) return; api.up = true; const sc = document.createElement('script'); sc.src = 'https://open.spotify.com/embed/iframe-api/v1'; sc.async = true; document.head.appendChild(sc); },
      ready, sub: f => { subs.add(f); return () => subs.delete(f); },
      get started() { return started; }, get playing() { return playing; }, get want() { return want; },
      // start if it has never started, otherwise pick up where it was; only when the visitor wants music and the site is not muted
      play() { if (!want || muted) return; if (ctrl) asked = true; safe(c => (started ? c.resume() : c.play())); },
      pause() { if (asked || started || playing) safe(c => c.pause()); },
      // the title film asks for the top of its track: the album from the start
      top() { if (!want || muted) return; asked = true; safe(c => { if (first) { c.seek(0); c.play(); } else { first = true; c.loadUri(URI); setTimeout(() => safe(k => k.play()), 700); } }); },
      set(on) { want = !!on; try { localStorage.setItem('boring-music', want ? '1' : '0'); } catch (_) {} if (want) api.play(); else api.pause(); clearTimeout(api._t); api._t = setTimeout(() => { if (!started) return; if (want && !muted && !playing) api.play(); else if (!want && playing) api.pause(); }, 1200); },   // quick turns of the selector can outrun the player: check once it has settled
      place() {},
      // what the title film gets instead of its own controller: the same calls, but Skip no longer stops the music
      proxy(S) { return { play: () => api.top(), seek: () => {}, pause: () => {}, resume: () => api.play(), togglePlay: () => {}, destroy: () => {}, loadUri: () => {},
        addListener: (ev, fn) => { if (ev === 'playback_update') { const off = api.sub(fn); S.offs.push(off); } } }; }
    };
    // browsers only let music start after a click or key: the first one anywhere starts it (the title film starts its own)
    api.kick = () => { if (started || !want || !curRes || curRes.scene === 'title') return; if (!ctrl) early = true; api.play(); };
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => api.kick(), true);
    window.BORING_MUSIC = api; return api;
  })();

  /* ---------- the frame and its instruments: catalogue slate, reel counter, recall switch, sound selector, radio ---------- */
  const UI = (() => {
    const ui = root.querySelector('.bz-ui'), skp = ui.querySelector('.bz-skip'), cat = ui.querySelector('.bz-cat'), reel = ui.querySelector('.bz-reel'), rec = ui.querySelector('.bz-recall'), orb = ui.querySelector('.bz-orbit'), sel = ui.querySelector('.bz-sel'), radio = ui.querySelector('.bz-radio');
    const NAMES = ['ALL', 'RADIO', 'SILENCE'], KEYS = ['all', 'radio', 'silence'];
    // machine lettering: Hershey strokes, the same data the seat's screens use
    const hz = (el, text, h = 10) => { el._t = text; el._h = h; if (!window.HERSHEY) return; if (!text) { el.innerHTML = ''; return; } const w = Math.ceil(HERSHEY.width(text, h) + 2); el.innerHTML = `<svg class="bz-hz" width="${w}" height="${h + 2}" viewBox="0 0 ${w} ${h + 2}" aria-hidden="true"><path d="${HERSHEY.d(text, 1, 1, h)}"/></svg>`; };
    const all = () => { for (const e of ui.querySelectorAll('[data-hz]')) hz(e, e.dataset.hz, 9); for (const e of [cat, reel, sel.querySelector('.bz-lb')]) if (e._t) hz(e, e._t, e._h); };
    const boot = () => { const sc = document.createElement('script'); sc.src = BASE + 'scenes/seat/hershey.js'; sc.onload = all; document.head.appendChild(sc); };
    const mode = () => { let i = 0; try { i = Math.max(0, KEYS.indexOf(localStorage.getItem('boring-sound') || 'all')); } catch (_) {} return muted ? 2 : i; };
    const showMode = () => { const i = mode(); sel.dataset.p = i; sel.setAttribute('aria-label', 'Sound selector: ' + NAMES[i].toLowerCase()); hz(sel.querySelector('.bz-lb'), NAMES[i], 9); };
    sel.addEventListener('click', () => { const i = (mode() + 1) % 3; try { localStorage.setItem('boring-sound', KEYS[i]); } catch (_) {} setMuted(i === 2); MUSIC.set(i === 0); showMode(); });
    rec.addEventListener('click', () => { if (rec.classList.contains('thrown')) return; rec.classList.add('thrown', 'up'); setTimeout(() => { home(); setTimeout(() => rec.classList.remove('thrown', 'up'), 900); }, RM ? 0 : 220); });
    orb.addEventListener('click', () => orbit());
    // skip: the shot's own way out, pressed for the visitor (its own web button is hidden by the shell)
    skp.addEventListener('click', () => { try { const b = cur && cur.contentDocument.querySelector('.ld-skip, #skip'); if (b) b.click(); else next(cur && cur._bz); } catch (_) { next(cur && cur._bz); } });
    // the radio opens when touched and shuts when you leave it
    let shut = 0; const open = on => { clearTimeout(shut); radio.classList.toggle('open', on); };
    radio.querySelector('.bz-tap').addEventListener('click', e => { e.stopPropagation(); open(true); });
    radio.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && root.dataset.ui !== 'title') open(true); });
    radio.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') shut = setTimeout(() => open(false), 500); });
    addEventListener('pointerdown', e => { if (!radio.contains(e.target)) open(false); }, true);
    const CATS = { cryo: 'CRY-001', rovner: 'RVN-002' };
    function set(res) {
      const sc = res && res.scene, kind = !res || res.index || sc === 'return' ? 'none' : sc === 'title' ? 'title' : sc === 'landing' ? 'shot' : sc === 'seat' || sc === 'home' || sc === 'canopy' ? 'seat' : SLATE.includes(sc) ? 'slate' : 'float';
      root.dataset.ui = kind; open(false); showMode();
      for (const e of ui.querySelectorAll('[data-hz]')) if (!e.firstChild) hz(e, e.dataset.hz, 9);
      rec.hidden = sc === 'intro' || sc === 'warroom';
      skp.hidden = !(sc === 'landing' || sc === 'monument');
      orb.hidden = !(res && PAST.includes(sc) && !FINE);
      if (kind === 'slate') { const r = res.route || {}, pr = Object.values(PROJ).find(p => p.arrival === r.project), n = pr ? Object.keys(pr.kinds).length : 0;
        hz(cat, [CATS[r.project] || '', r.label ? '\u201c' + r.label + '\u201d' : '', r.no && n ? r.no + ' OF ' + n : ''].filter(Boolean).join(' \u00b7 '), 10); hz(reel, '', 10); secs = null; }
    }
    // the reel counter: which chapter of the work is on screen, and how much has run
    let secs = null, secsOf = null, last = '';
    setInterval(() => {
      if (root.dataset.ui !== 'slate' || !cur) return;
      try { const w = cur.contentWindow, d = w.document; if (!d.body) return;
        if (secsOf !== cur || !secs) { secsOf = cur; secs = [...d.querySelectorAll('main section[id], section.sec[id]')]; }
        const y = w.scrollY || 0; let k = 0; secs.forEach((x, i) => { if (x.getBoundingClientRect().top <= w.innerHeight * 0.45) k = i + 1; });
        const ft = String(Math.round(y / 12)).padStart(4, '0'), ch = String(k).padStart(2, '0') + ' OF ' + String(secs.length).padStart(2, '0');
        const t = innerWidth <= 600 ? (secs.length ? ch : ft + ' FT') : (secs.length ? 'REEL ' + ch + ' \u00b7 ' : '') + ft + ' FT';   // a phone has room for the chapter only
        if (t !== last) { last = t; hz(reel, t, 10); }
      } catch (_) {}
    }, 160);
    return { set, boot, showMode, shutRadio: () => open(false) };
  })();

  /* ---------- scenes in frames ---------- */
  const html = {};
  const fetchRetry = async (u, n = 4) => { for (let i = 0; ; i++) { const r = await fetch(u); if (r.ok || i >= n || (r.status !== 429 && r.status < 500)) return r; await wait(600 * (i + 1)); } };
  const getHTML = s => (html[s] ||= fetchRetry(baseOf(s) + 'scenes/' + s + '/index.html').then(r => { if (!r.ok) { delete html[s]; throw new Error(s + ' ' + r.status); } return r.text(); }));
  function prep(src, scene) {
    const base = baseOf(scene) + 'scenes/' + scene + '/';
    src = src.replace(/<(img|video)\b(?![^>]*\bcrossorigin)/gi, '<$1 crossorigin="anonymous"');
    const inj = `<base href="${base}"><script>parent.BORING_INSTALL&&parent.BORING_INSTALL(window)<\/script>`;
    return /<head[^>]*>/i.test(src) ? src.replace(/<head[^>]*>/i, m => m + inj) : inj + src;
  }
  // what every scene gets: window.BORING, and the few fixes a page needs to live in a frame on another origin
  window.BORING_INSTALL = win => {
    const f = [...root.querySelectorAll('iframe')].find(x => x.contentWindow === win); if (!f) return;
    const S = f._bz;
    // images and video from the CDN must be CORS-clean, or the pieces that draw them into WebGL/canvas fail
    const CDN = /^https:\/\/cdn\.jsdelivr\.net\//;
    for (const P of [win.HTMLImageElement.prototype, win.HTMLMediaElement.prototype]) {
      const d = Object.getOwnPropertyDescriptor(P, 'src'); if (!d || !d.set) continue;
      Object.defineProperty(P, 'src', { configurable: true, enumerable: d.enumerable, get() { return d.get.call(this); }, set(v) {
        try { if (!this.hasAttribute('crossorigin') && CDN.test(new URL(v, win.document.baseURI).href)) this.crossOrigin = 'anonymous'; } catch (_) {}
        d.set.call(this, v); } });
    }
    // a frame's URL can't change; pieces that write #section into the address bar just skip it
    for (const k of ['pushState', 'replaceState']) { const o = win.history[k].bind(win.history); win.history[k] = (...a) => { try { return o(...a); } catch (_) {} }; }
    // the viewers' own Back (top left) leaves the work the same way Home does
    win.addEventListener('click', e => { const bk = e.target.closest && e.target.closest('#bar a.bk'); if (bk) { e.preventDefault(); e.stopPropagation(); home(); } }, true);
    if (S.scene === 'landing' || S.scene === 'monument') { const st = win.document.createElement('style'); st.textContent = '.ld-skip,#skip.skip{opacity:0!important;pointer-events:none!important}'; (win.document.head || win.document.documentElement).appendChild(st); }
    CUR.attach(win, S);
    for (const ev of ['pointerdown', 'keydown']) win.addEventListener(ev, () => { MUSIC.kick(); if (ev === 'pointerdown') UI.shutRadio(); }, true);
    if (S.scene === 'title') {   // the film's own Spotify call is answered with the shell's embed
      Object.defineProperty(win, 'onSpotifyIframeApiReady', { configurable: true, get: () => () => {}, set: fn => { MUSIC.ready.then(() => { try { fn({ createController: (el, o, cb) => cb(MUSIC.proxy(S)) }); } catch (e) { console.warn(e); } }); } });
    }
    // in-page links (#section) scroll inside the piece instead of loading the CDN file; outside links open a tab
    win.addEventListener('click', e => {
      if (e.defaultPrevented) return; const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      const h = a.getAttribute('href');
      if (h.startsWith('#')) { e.preventDefault(); const el = h.length > 1 && win.document.getElementById(decodeURIComponent(h.slice(1))); if (el) el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); else if (h === '#' || h === '#top') win.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); return; }
      if (/^https?:/i.test(h) && !a.target) { e.preventDefault(); window.open(h, '_blank', 'noopener'); }
    });
    if (AC) {
      const Ctx = function (o) { const c = new AC(o); c._resume = c.resume.bind(c); c.resume = () => (muted ? Promise.resolve() : c._resume()); if (muted) c.suspend(); else c._resume().catch(() => {}); ctxs.add(c); S.ctxs.add(c); return c; };
      win.AudioContext = Ctx; win.webkitAudioContext = Ctx;
    }
    win.BORING = {
      route: S.route || {}, slug: slugOf,
      get muted() { return muted; }, onMute(fn) { muteFns.add(fn); S.muteFns.add(fn); },
      go: (p, o) => go(p, o), land: m => land(m), recall: () => home(), at: p => { try { history.replaceState({ bz: 1 }, '', p); if (curRes) curRes = { ...curRes, path: p }; } catch (_) {} }, next: () => next(S), home: () => home(), ready: () => S.ready(),
      word: w => CUR.say(w), cut: () => {}, mute: m => { setMuted(!!m); let k = 'all'; try { k = localStorage.getItem('boring-sound') || 'all'; } catch (_) {} const on = !m && k === 'all'; if (on !== MUSIC.want) MUSIC.set(on); UI.showMode(); }, music: on => MUSIC.set(on), get musicOn() { return MUSIC.want; },
      dive: k => go(((S.route && S.route.base) || '') + '/' + slugOf(k), { from: 'dive' })
    };
  };
  let cur = null, navId = 0, curRes = null;
  function closeFrame(f) {
    if (!f) return; const S = f._bz;
    if (S) { for (const o of S.offs) { try { o(); } catch (_) {} } for (const c of S.ctxs) { ctxs.delete(c); try { c.close(); } catch (_) {} } for (const fn of S.muteFns) muteFns.delete(fn); }
    f.remove();
  }
  async function openScene(scene, route, id, quiet, now) {
    const src = await getHTML(scene); if (id !== navId) return null;
    const f = document.createElement('iframe'); f.className = 'bz-frame'; f.title = scene; f.setAttribute('allow', 'autoplay; fullscreen');
    let ok; const ready = new Promise(r => (ok = r));
    f._bz = { scene, route, ctxs: new Set(), muteFns: new Set(), offs: [], ready: () => ok() }; f._wait = true;
    f.addEventListener('load', () => setTimeout(ok, 120), { once: true });
    if (SLATE.includes(scene)) f.classList.add('in');
    if (now) { f.style.setProperty('--bz-fade', '0ms'); f.classList.add('on'); }   // its still paints the moment it is in: no fade, nothing over it
    f.srcdoc = prep(src, scene); root.prepend(f);
    const slow = quiet ? 0 : setTimeout(() => loader.classList.add('on'), now ? 2500 : 450);
    await Promise.race([ready, wait(20000)]); clearTimeout(slow); loader.classList.remove('on');
    if (id !== navId) { closeFrame(f); return null; }
    return f;
  }
  // put a new frame on screen: a dissolve by default
  async function swap(f, how = {}) {
    const old = cur; cur = f; f._wait = false;
    const ms = RM ? 0 : (how.ms ?? 600); f.style.setProperty('--bz-fade', ms + 'ms');
    if (how.veil) { veil.className = 'bz-veil ' + how.veil; veil.style.transition = 'none'; veil.style.opacity = how.veilFrom ?? 1; }
    f.style.zIndex = 1; if (old) old.style.zIndex = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('on')));
    try { f.contentWindow.focus(); } catch (_) {}
    if (how.veil) { await wait(30); veil.style.transition = `opacity ${RM ? 0 : how.veilMs || 900}ms ease`; veil.style.opacity = 0; }
    await wait(ms + 50); if (old && old !== cur) closeFrame(old);
    for (const x of root.querySelectorAll('iframe.bz-frame')) if (x !== cur && !x._wait) closeFrame(x);   // sweep: a frame that slipped past an interrupted change
  }
  function setChrome(res) {
    UI.set(res);
    // the Rovner & Co viewers have their own Back (top left), which plays the same return
    const home = !!(res && res.scene && !['intro', 'warroom', 'return', 'alphabet', 'logo'].includes(res.scene));
    const film = !!res && ['title', 'seat', 'home', 'canopy', 'landing'].includes(res.scene);   // no web controls here: the seat has its own instruments
    bHome.hidden = !home;
    bOrbit.hidden = !(res && PAST.includes(res.scene) && !FINE);
    chrome.classList.toggle('hide', !res || res.index || res.scene === 'return' || film);
    // these pieces keep their own captions and controls at the bottom left
    chrome.classList.toggle('top', !!res && ['arrival', 'intro', 'monument', 'warroom'].includes(res.scene));
    chrome.classList.toggle('right', !!res && LIKE_BRAND.includes(res.scene));
  }
  let preSeat = null;
  const dropPre = () => { const p = preSeat; preSeat = null; if (p) p.p.then(f => f && f !== cur && closeFrame(f)); };
  async function show(res, how = {}) {
    dropPre(); const id = ++navId; curRes = res; document.title = res.title || 'Boring';
    if (res.index) { renderIndex(); setChrome(res); return; }
    removeIndex(); setChrome(res); MUSIC.place(res.scene);
    let f; try { f = await openScene(res.scene, res.route, id, false, how.now); } catch (e) { console.warn(e); if (id === navId) { loader.querySelector('span').textContent = 'Signal lost \u00b7 tap to retry'; loader.classList.add('on'); loader.style.pointerEvents = 'auto'; loader.onclick = () => { loader.onclick = null; loader.style.pointerEvents = ''; loader.querySelector('span').textContent = 'Loading'; show(res, how); }; } return; }
    if (!f) return;
    f._res = res; await swap(f, how);
    prefetch(res);
  }
  function next(S) {
    const res = curRes; if (!res) return;
    if (S && S.scene !== (cur && cur._bz.scene)) return;
    if (res.scene === 'title') return tilt(res);
    if (res.scene === 'intro') return show({ ...res, scene: 'warroom' }, { veil: 'white', veilFrom: 0.95, veilMs: 1100, ms: 0 });
    if (res.then) return show({ ...res, scene: res.then.scene, route: res.then.route, then: null }, { ms: res.scene === 'landing' ? 300 : 900 });
  }
  async function tilt(res) {
    const pre = preSeat; preSeat = null; let f = null;
    if (pre && pre.id === navId) f = await pre.p;     // opened quietly while the film played
    if (pre && pre.id !== navId) return;
    const id = ++navId, old = cur; curRes = { ...res, scene: 'seat' }; setChrome(curRes); MUSIC.place('seat');
    if (!f) { try { f = await openScene('seat', {}, id); } catch (e) { console.warn(e); return show({ ...res, scene: 'seat', route: { direct: true } }); } }
    if (!f) return;
    f._res = curRes; cur = f; f._wait = false; f.style.transition = 'none'; f.classList.add('on'); f.style.zIndex = 1;
    const T = RM ? 0 : 3400, ease = 'cubic-bezier(.45,0,.2,1)';
    if (old && T) {
      f.style.transform = 'translateY(100%)'; old.style.zIndex = 0; void f.offsetWidth;
      f.style.transition = old.style.transition = `transform ${T}ms ${ease}`; f.style.transform = 'translateY(0)'; old.style.transform = 'translateY(-100%)';
      try { old.contentWindow.document.body.style.pointerEvents = 'none'; } catch (_) {}
    }
    try { f.contentWindow.focus(); } catch (_) {}
    await wait(T + 30);
    if (old) closeFrame(old);
    try { localStorage.setItem('boring-seen', '1'); } catch (_) {}
    if (!MUSIC.started) MUSIC.play();   // the film was skipped before its music began
    f.style.transition = ''; f.style.transform = '';
    try { f.contentWindow.postMessage({ bz: 'arrived' }, '*'); } catch (_) {}
    prefetch(curRes);
  }
  const WORK = s => SLATE.includes(s) || s === 'monument' || s === 'landing';
  function land(msg) {
    const res = msg && resolve(msg.path); if (!res || !res.scene) return;
    history.pushState({ bz: 1 }, '', res.path);
    // the first time down to a site the lander's approach plays; after that, and with reduced motion handled by the player itself, straight to the work
    // each site has its own landing shot: it plays the first time down to that site (the canopy's own "first" is per world)
    let seen = {}; try { seen = JSON.parse(localStorage.getItem('boring-landed') || '{}'); } catch (_) {}
    const firstHere = !seen[res.path]; if (firstHere) { seen[res.path] = 1; try { localStorage.setItem('boring-landed', JSON.stringify(seen)); } catch (_) {} }
    if (LIVE.landing && firstHere && !msg.direct && PROJ.cryo.kinds[msg.site]) return show({ path: res.path, scene: 'landing', route: { cat: msg.site, site: msg.site }, then: { scene: res.scene, route: res.route }, title: res.title }, { ms: 0 });
    return show(res, { ms: 260 });
  }
  function go(path, opt = {}) {
    let res = resolve(path); if (!res) { location.href = path; return; }
    if (opt.from === 'base' && res.path === '/') res = { path: '/', scene: 'seat', route: { direct: true }, title: 'Boring' };   // from the base, the chart: never the title film again
    const url = res.url || res.path;
    if ((location.pathname.replace(/\/+$/, '') || '/') + (res.url ? location.search : '') !== url.replace(/\/+$/, '') || opt.replace || (!res.url && location.search && res.path === '/')) history[opt.replace ? 'replaceState' : 'pushState']({ bz: 1 }, '', url);
    if (res.scene === 'canopy') { res.route = { ...res.route }; if (curRes && curRes.scene === 'seat') res.route.tail = false; if (opt.back) res.route.back = true; }
    const how = opt.from === 'dive' ? { ms: 350 } : res.scene === 'canopy' ? { ms: 0 } : res.scene === 'arrival' ? { veil: 'black', veilMs: 500, ms: 0 } : {};
    return show(res, how);
  }
  // Home, the recall: from anywhere, the short jump back to Quarry and the briefing room (the home scene plays it)
  async function home() {
    if (curRes && curRes.scene === 'home') return;
    history.pushState({ bz: 1 }, '', '/');
    if (!LIVE.home) return show({ path: '/', scene: 'seat', route: { direct: true }, title: 'Boring' }, { ms: 400 });
    return show({ path: '/', scene: 'home', route: { enter: 'home', chart: '/' }, title: 'Boring' }, { ms: RM ? 0 : 260 });
  }
  bHome.addEventListener('click', () => home());
  addEventListener('keydown', e => { if (e.key === 'Escape' && !bHome.hidden && ['slate', 'float'].includes(root.dataset.ui) && curRes && curRes.scene !== 'monument' && curRes.scene !== 'intro' && curRes.scene !== 'warroom') home(); });
  addEventListener('message', e => { if (e.data === 'boring:home') home(); });
  addEventListener('popstate', () => { const r = resolve(location.pathname + location.search); if (!r) return location.reload(); if (r.scene === 'canopy') { r.route = { ...r.route, back: !!(curRes && WORK(curRes.scene)) }; return show(r, { ms: 0 }); } show(r, { ms: 400 }); });

  // the canopy picks its painted plate, its still and its ice maps by the window: the same rules, so what is fetched
  // early is what it asks for (scenes/canopy: layout(), pickStill(), world.start())
  function canopyFiles() {
    const W = innerWidth, H = innerHeight, tall = H > W, vh = tall ? H - Math.round(W * 0.4) : H, wide = W / vh, port = vh > W * 1.05;
    return {
      plate: tall ? 'img/plate-tall.webp' : W * Math.min(devicePixelRatio || 1, 2) < 1500 ? 'img/plate-s.webp' : 'img/plate.webp',
      still: port ? (wide <= 0.955 ? 'img/still-tall.webp' : '') : wide <= 2.4 ? 'img/still.webp' : '',
      maps: W < 700 ? ['img/ice-col-1k5.webp', 'img/ice-bump-1k.webp'] : ['img/ice-col-2k.webp', 'img/ice-bump.webp']
    };
  }
  // opened straight on a scene that has a still of itself: fetch that picture alongside the page, not after it
  function firstPicture(res) {
    let u = null;
    if (res.scene === 'canopy' && !(res.route && res.route.back)) { const c = canopyFiles(); if (c.still) u = [c.still, c.plate].map(x => baseOf('canopy') + 'scenes/canopy/' + x); }
    else if (res.scene === 'home' && res.route && res.route.enter === 'about') u = [baseOf('home') + 'scenes/home/img/' + (innerHeight > innerWidth * 1.15 ? 'room_still_tall' : 'room_still') + '.webp'];
    if (!u) return false;
    if (res.scene === 'home') { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://use.typekit.net/agk7yrf.css'; document.head.appendChild(l); }   // home waits for this before it paints; the canopy asks for it itself, after its first picture
    u.forEach(warm); return true;
  }
  // warm the cache for where a visitor is likely to go next
  const warmed = new Set();
  function warm(u) { if (warmed.has(u)) return; warmed.add(u); fetch(u).catch(() => {}); }
  function prefetch(res) {
    const later = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 1500));   // a scene that draws every frame may never be idle: do it within 2.5 s anyway
    later(() => {
      if (res.scene === 'title' && curRes === res && !preSeat) { const id = navId; preSeat = { id, p: openScene('seat', {}, id, true).catch(() => null) }; }
      if (res.scene === 'title') { getHTML('seat').catch(() => {}); for (const u of ['img/pov.webp', 'img/est.webp', 'img/quarry.webp', 'img/boat.webp', 'chart.js', 'hershey.js']) warm(BASE + 'scenes/seat/' + u); }
      if (res.scene === 'seat') { if (LIVE.home) getHTML('home').catch(() => {});
        if (LIVE.canopy) { getHTML('canopy').catch(() => {}); const c = canopyFiles(); for (const u of ['world.js', 'core.js', 'scan.js', c.plate, ...c.maps, 'img/giant.webp', c.still]) if (u) warm(BASE_C + 'scenes/canopy/' + u); warm(BASE_C + 'vendor/three/three.module.min.js'); } else getHTML('arrival'); }
      if (res.scene === 'canopy' && LIVE.landing) getHTML('landing').catch(() => {});
      if (res.scene === 'intro') { getHTML('warroom'); warm(BASE + 'scenes/warroom/w.js'); }
      if (res.scene === 'warroom') getHTML('arrival');
      if (res.scene === 'arrival') { getHTML('monument'); }
      if (res.scene === 'monument') getHTML((res.then && res.then.scene) || 'soon');
      if (['brand', 'cryologo', 'alphabet', 'logo', 'soon', 'arrival', 'monument'].includes(res.scene)) { if (LIVE.home) getHTML('home').catch(() => {}); warm(BASE + 'vendor/three/three.module.min.js'); }
    });
  }

  /* ---------- /index: a plain debug index of every route and every mock-up made so far ---------- */
  let idx = null;
  function removeIndex() { if (idx) { idx.remove(); idx = null; } }
  function renderIndex() {
    removeIndex(); const old = cur; cur = null; if (old) closeFrame(old);
    const A = id => 'https://claude.ai/artifact/' + id;
    const r = (path, what, tags, note) => `<li><a href="${path}" data-route>${path}</a><span>${what} ${tags.map(t => `<span class="tag${t === 'real' ? ' real' : ''}">${t}</span>`).join('')}${note ? `<br><small>${note}</small>` : ''}</span></li>`;
    const x = (id, what, note) => `<li><a href="${A(id)}" target="_blank" rel="noopener">${what}</a><span><small>${note}</small></span></li>`;
    idx = document.createElement('div'); idx.className = 'bz-index';
    idx.innerHTML = `<h1>Boring — index</h1><p>Every route on this staging site (this page is /site-index: Webflow reserves the slug index) and every stand-alone mock-up made so far. Debug page: not part of the experience. Mock-up links open in Claude and only work for Simon.</p>
<h2>Routes</h2><ul>
${r('/', 'The title film, the tilt down to Brass Two over Quarry, the cut inside, then the navigator\u2019s seat with the star chart', ['real'], 'The main path. A return visitor lands straight in the seat; the flight log replays the title film. Clicking CRYO jumps to the canopy; Rovner \u0026 Co still goes to its old arrival.')}
${r('/?old=opening', 'OLD opening: canyon launch, climb to orbit, lightspeed, then the old war room', ['old', 'scroll'], 'Kept for reference. Replaced by the title film and the navigator\u2019s seat.')}
${r('/?old=warroom', 'OLD war room: the star chart on the war-room screen', ['old'], 'Kept for reference. Replaced by the navigator\u2019s seat.')}
${r('/cryo', 'Through the canopy: the drop-out over CRYO\u2019s ice moon from the navigator\u2019s seat, four sites tagged on the ice', ['real'], 'Pick a site to go down. The first time down to each site its landing shot plays, then the work; after that, straight to the work.')}
${r('/cryo/logo', 'CRYO logo: the logo viewer, inside the work frame', ['real'], 'Reached from the canopy by the approach-beacon landing shot.')}
${r('/cryo/3d', 'CRYO 3D: the shield-generator landing shot, then the viewer', ['landing real', 'viewer coming'], '')}
${r('/cryo/web', 'CRYO web: the relay-bunker landing shot, then the viewer', ['landing real', 'viewer coming'], '')}
${r('/cryo/brand', 'CRYO brand: the supply-depot landing shot, then the brand system viewer, inside the work frame', ['real'], '')}
${r('/rovner-co', 'OLD (still in use) Rovner \u0026 Co arrival: the same moon, turned and toned', ['old'], 'Plain tags (WEBSITE, DESIGN SYSTEM, LOGO, ILLUSTRATION, ALPHABET). A tag cuts straight to its viewer in the work frame. Not yet replaced by a canopy of its own.')}
${r('/rovner-co/alphabet', 'Rovner & Co alphabet viewer', ['real'], '')}
${r('/rovner-co/logo', 'Rovner & Co logo viewer', ['real'], '')}
${r('/rovner-co/website', 'Rovner & Co website', ['viewer coming'], '')}
${r('/rovner-co/design-system', 'Rovner & Co design system', ['viewer coming'], '')}
${r('/rovner-co/illustration', 'Rovner & Co illustration', ['viewer coming'], '')}
${r('/about', 'Home: the briefing room at Quarry, reached by the recall switch from anywhere (the short jump home plays first) or directly', ['real'], 'The chart control goes back to the seat at the chart. The old About page content and the old war-room return are retired.')}
</ul>
<p style="margin-top:14px">Every viewer sits in the work frame: catalogue line, reel counter, recall switch, sound selector and the radio slot. The recall switch (or Esc in a viewer) plays the jump home to the briefing room. The old opening, old war room and old monuments are kept only for reference.</p>
<h2>Parked and stand-ins</h2><ul>
<li><span>Canyon launch</span><span><small>Parked; the opening uses its preview render as a stand-in.</small></span></li>
<li><span>CRYO brand monument composite</span><span><small>Rejected; the depot plays without it until a new composite is made.</small></span></li>
<li><span>Viewers for CRYO logo, 3D, web; Rovner & Co website, design system, illustration</span><span><small>Not designed yet; each shows a named placeholder.</small></span></li>
<li><span>Planetarium, contact, about</span><span><small>Parked; not on this site.</small></span></li>
</ul>
<h2>Stand-alone mock-ups</h2><ul>
${x('SS7u13WJfcjUxDKrJkiiT5', 'Pre-vis board: the rest of the site', 'The board for the whole site')}
${x('DcJmbkmvibamHg6Ubu8iom', 'Boring first screen (scroll player)', 'Earlier scroll player: hangar, launch, climb frames')}
${x('QCPKcH31k6kYg7EatUvt4C', 'From the war room to a project', 'The war-room CRT screen mock-up')}
${x('C2DYbhr4Kv6E5ysWHs6iHp', 'Arrival A: the landscape', 'The arrival as a mock-up page')}
${x('SMv74fP1L6sQoXUCVPnMvQ', 'On click: five ways in (monuments)', 'Includes the four monument paintings and option 2, the monument')}
${x('YFD8d5i5AVp34nMayEJRVV', 'On click: the journey (war-room return)', 'The journey pre-vis and the back-to-the-homepage animatic')}
${x('Bw6wpcGtdkCVstTJYMc1jm', 'CRYO brand system', 'The brand viewer, stand-alone')}
${x('Cq59Wu6oqT1Lu9sfuVUVUD', 'Rovner alphabet viewer', 'Stand-alone')}
${x('ArT47YJrfxjLtPtXR6acNU', 'Rovner & Co logo viewer', 'Stand-alone')}
${x('2Rpy5rUs5q3jLERdYiaJUe', 'The rebel fleet, as acquired', 'Ships sheet')}
${x('MHzNs8KbNCSUUbW63Ykrhm', 'The canyon fortress', '')}
${x('T2AS5uJ3qKzZ2RQ9eaowab', 'The fortress door', '')}
${x('3rSGiE3cx2bMwbjG5nwos1', 'Shot 2–3, the door', '')}
${x('CoUQ3GQfnfEr5BwfUa4SyN', 'First screen storyboard', '')}
${x('2xP25NSLhqn13gkr9aNqF7', 'Racing boat, final finish', '')}
${x('FXUTUzrgsihZ4qBroEcsyH', 'Courier and blockade runner', '')}
${x('KPh6kRgNvyJ8VVeNe7BxGh', 'The strike ship', '')}
${x('E8DrTvtMaqBKzjqMnAttrc', 'The blockade gate', '')}
${x('3i7unNaW7Z9MkF9beUtWzf', 'CRYO brand system: three concepts', 'Earlier brand pre-vis')}
</ul>
<p style="margin-top:24px"><small>Landing-gear sheet: not found in the artifact list from here, so it is not linked.</small></p>`;
    idx.addEventListener('click', e => { const a = e.target.closest('a[data-route]'); if (!a) return; e.preventDefault(); go(a.getAttribute('href')); });
    root.appendChild(idx);
  }

  /* ---------- back to orbit: from inside a project's work, pull back to its arrival ---------- */
  const PAST = ['monument', 'brand', 'cryologo', 'alphabet', 'logo', 'soon'];
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const projOf = res => (res && res.route && res.route.project) || null;   // 'cryo' | 'rovner'
  let orbiting = false;
  async function orbit(px, py) {
    const pr = projOf(curRes); if (!pr || orbiting) return; orbiting = true;
    const path = pr === 'cryo' ? '/cryo' : '/rovner-co', old = cur;
    if (old && !RM) {   // the view pulls back into the little moon under the pointer
      const x = px ?? innerWidth / 2, y = py ?? innerHeight / 2;
      old.style.transformOrigin = `${x}px ${y}px`; root.classList.add('pull');
      requestAnimationFrame(() => { old.style.transform = 'scale(.04)'; old.style.opacity = '0'; });
    }
    const res = resolve(path); if (res.scene === 'canopy') res.route = { ...res.route, back: true }; history.pushState({ bz: 1 }, '', res.path); getHTML(res.scene).catch(() => {});
    await wait(RM ? 0 : 720);
    const p = show(res, { ms: 0 }); await p; root.classList.remove('pull'); orbiting = false;
  }
  bOrbit.addEventListener('click', () => orbit());

  const CUR = (() => {
    const el = root.querySelector('.bz-cur'), lab = el.querySelector('.cl'), cv = el.querySelector('.pp canvas');
    const api = { attach() {}, say() {}, home: false };
    if (!FINE) return api;
    document.documentElement.classList.add('bz-nocur');
    let tx = -99, ty = -99, cx = -99, cy = -99, word = '', btn = false, home = false, frameScene = null;
    // what is under the pointer inside a scene: a control, the work, or empty space
    const CTL = 'a,button,input,select,textarea,label,summary,[role=button],[role=tab],[data-mag]';
    function kind(win, t, x, y) {
      if (!t || !t.closest) return { k: 'empty' };
      const c = t.closest(CTL); if (c) return { k: 'ctl', el: c };
      const hot = t.closest('[style*="cursor: pointer"]'); if (hot) return { k: 'hot' };
      if (frameScene === 'seat' || frameScene === 'canopy') { const d = t.closest('[data-hot]'); return { k: d && d.dataset.hot && d.dataset.hot !== 'home' ? 'hot' : 'empty' }; }
      if (frameScene === 'monument') { const w = win.innerWidth, h = win.innerHeight; return (x > w * .24 && x < w * .76 && y > h * .16 && y < h * .84) ? { k: 'work' } : { k: 'empty' }; }
      if (/^(img|video|canvas|svg|picture|iframe|path|rect|circle|text|g|polygon|line)$/i.test(t.tagName) || (t.closest && t.closest('svg'))) return { k: 'work' };
      const d = win.document;
      for (const n of t.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { const r = d.createRange(); r.selectNodeContents(n); for (const q of r.getClientRects()) if (x >= q.left - 4 && x <= q.right + 4 && y >= q.top - 4 && y <= q.bottom + 4) return { k: 'work' }; }
      const cs = win.getComputedStyle(t);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && !/gradient/.test(cs.backgroundImage)) return { k: 'work' };
      const bg = cs.backgroundColor, body = win.getComputedStyle(d.body).backgroundColor, b = t.getBoundingClientRect();
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' && bg !== body && b.width * b.height < win.innerWidth * win.innerHeight * .45) return { k: 'work' };
      return { k: 'empty' };
    }
    // how light the page is under the pointer: the nearest painted background up the tree
    function lum(win, t) {
      if (!LIKE_BRAND.includes(frameScene) && frameScene !== 'alphabet' && frameScene !== 'logo') return 0;
      for (let n = t; n && n.nodeType === 1; n = n.parentElement) {
        const m = win.getComputedStyle(n).backgroundColor.match(/[\d.]+/g); if (!m) continue;
        if (m.length > 3 && +m[3] < .5) continue; return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
      }
      const m = win.getComputedStyle(win.document.body).backgroundColor.match(/[\d.]+/g); return m ? (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 : 0;
    }
    function decide(win, t, x, y) {
      const res = curRes || {}, sc = res.scene, q = kind(win, t, x, y);
      btn = q.k === 'ctl'; home = PAST.includes(sc) && q.k === 'empty' && !orbiting;
      word = '';
      if (home) word = '';
      else if (q.k === 'ctl') word = q.el && q.el.matches('#bar a.bk') ? 'Home' : (q.el && q.el.dataset.bzWord) || ((sc === 'seat' || sc === 'canopy' || sc === 'home') && q.el.tagName !== 'A' ? '' : 'Open');
      else if (q.k === 'hot') word = sc === 'warroom' ? 'Jump' : sc === 'seat' ? 'Plot' : sc === 'canopy' ? 'Land' : 'Open';
      else if (sc === 'intro') word = 'Scroll';
      else if (sc === 'warroom' || sc === 'arrival') word = '';
      el.classList.toggle('rv', projOf(res) === 'rovner');
      el.classList.toggle('light', lum(win, t) > .6);
    }
    api.say = w => { word = w || ''; };
    api.attach = (win, S) => {
      const st = win.document.createElement('style'); st.textContent = 'html,html *{cursor:none!important}';
      (win.document.head || win.document.documentElement).appendChild(st);
      win.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; frameScene = S.scene; tx = e.clientX; ty = e.clientY; el.classList.add('show'); decide(win, e.target, e.clientX, e.clientY); }, { passive: true });
      win.document.addEventListener('pointerleave', () => el.classList.remove('show'));
      // a click on empty space in a project's work goes back to its orbit (Home still goes to the war room)
      win.addEventListener('click', e => { if (!api.home || e.button !== 0) return; const sc = curRes && curRes.scene; if (!PAST.includes(sc)) return; e.preventDefault(); e.stopPropagation(); api.home = home = false; orbit(e.clientX, e.clientY); }, true);
    };
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; el.classList.add('show'); const c = e.target.closest && e.target.closest('button,a'); btn = !!c; home = false; word = c ? (c.dataset.word != null ? c.dataset.word : c.matches('[data-home]') ? 'Home' : c.matches('[data-mute]') ? '' : 'Open') : ''; }, { passive: true });
    document.addEventListener('pointerleave', () => el.classList.remove('show'));
    let shown = '';
    function roll(w) { if (w === shown) return; shown = w; lab.classList.add('out'); setTimeout(() => { if (shown === w) { lab.textContent = w; lab.classList.remove('out'); } }, w ? 120 : 0); }
    // the little moon: the arrival's ice globe, lit the same way, rendered only while it shows
    let THREE = null, R = null, sc3, cam, moon, vis = 0, loading = false;
    async function build() {
      loading = true;
      try {
        THREE = await import(BASE + 'vendor/three/three.module.min.js');
        R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setClearColor(0, 0); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(68, 68, false);
        R.toneMapping = THREE.ACESFilmicToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
        sc3 = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, .1, 20); cam.position.set(0, .35, 4.3); cam.lookAt(0, 0, 0);
        const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.position.set(-3, 2, 2.5); sc3.add(sun); sc3.add(new THREE.HemisphereLight(0x8fa4c8, 0, .12));
        const tl = new THREE.TextureLoader(); tl.setCrossOrigin('anonymous');
        const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, metalness: 0, bumpScale: 1.2 });
        tl.load(BASE + 'shell/img/ice-col-2k.webp', t => { t.colorSpace = THREE.SRGBColorSpace; mat.map = t; mat.needsUpdate = true; });
        tl.load(BASE + 'shell/img/ice-bump.webp', t => { mat.bumpMap = t; mat.needsUpdate = true; });
        moon = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), mat); moon.rotation.z = .35; sc3.add(moon);
        const atm = new THREE.Mesh(new THREE.SphereGeometry(1.06, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: 'varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
          fragmentShader: 'varying vec3 n,v;void main(){float f=pow(1.-max(dot(n,v),0.),3.);gl_FragColor=vec4(vec3(.55,.75,1.)*f*1.4,f);}' }));
        sc3.add(atm);
      } catch (e) { console.warn('cursor moon', e); R = null; }
    }
    function moonFrame(on, t) {
      vis += ((on ? 1 : 0) - vis) * .2; if (vis < .01) return;
      if (!R) { if (!loading) build(); return; }
      moon.rotation.y = RM ? .8 : t * .12; R.render(sc3, cam);
    }
    // "Back to orbit", one word at a time through a window as wide as the longest word (static words for reduced motion)
    const box = el.querySelector('.mq'), strip = box.querySelector('s'), WORDS = ['Back', 'to', 'orbit'], SPEED = 1.25;
    let ctr = [], win = 0, t0 = 0, was = false;
    if (RM) { box.classList.add('still'); strip.innerHTML = '<b>Back to orbit</b>'; }
    else strip.innerHTML = [...WORDS, WORDS[0]].map(w => `<b>${w}</b>`).join('');
    const els = [...strip.children];
    function lay() {
      if (RM) return;
      const ws = els.map(e => e.offsetWidth), pad = parseFloat(getComputedStyle(box).fontSize) * .7; win = Math.max(...ws) + pad * 2;
      let x = 0; ctr = ws.map((w, i) => { els[i].style.left = x + 'px'; const c = x + w / 2; x += w + win; return c; });
      box.style.width = win + 'px';
      box.style.webkitMaskImage = box.style.maskImage = `linear-gradient(90deg,transparent 0,#000 ${pad}px,#000 calc(100% - ${pad}px),transparent 100%)`;
    }
    const mqFrame = (on, now) => { if (RM) return; if (on && !was) { if (!win) lay(); t0 = now; } was = on; if (!on || !win) return; const loop = ctr[3] - ctr[0], c = ctr[0] + ((now - t0) / 1000 * SPEED * win) % loop; strip.style.transform = `translate3d(${(win / 2 - c).toFixed(2)}px,0,0)`; };
    document.fonts && document.fonts.ready.then(() => { win = 0; });
    (function loop() {
      cx += (tx - cx) * .35; cy += (ty - cy) * .35; el.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      const on = home && el.classList.contains('show'); api.home = on;
      el.classList.toggle('home', on); el.classList.toggle('btn', btn && !on); roll(on ? '' : word);
      const now = performance.now(); moonFrame(on, now / 1000); mqFrame(on, now);
      requestAnimationFrame(loop);
    })();
    return api;
  })();

  /* ---------- start ---------- */
  const start = () => { const res = resolve(location.pathname + location.search); if (!res) { st.remove(); return; } mount(); const now = firstPicture(res); root.classList.toggle('cold', now); UI.boot(); if (res.path !== location.pathname.replace(/\/+$/, '') && !(res.path === '/' && location.pathname === '/')) history.replaceState({ bz: 1 }, '', res.path); const shown = show(res, now ? { ms: 0, now: true } : { ms: 400 });
    if (now) { const up = () => { root.classList.remove('cold'); MUSIC.boot(); }; shown.then(up, up); setTimeout(up, 4000); } else MUSIC.boot(); };   // the player's own downloads wait for the first picture
  if (!BASE || BASE === '/') { console.error('Boring shell: no data-base'); return; }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
