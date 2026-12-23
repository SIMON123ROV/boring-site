/* CRYO brand system, Locomotive model.
   Motion: RAMP cubic-bezier(.5,.092,.1,1) glide; SNAP cubic-bezier(.85,0,.15,1) lock; STEP steps(14) count.
   Durations 200 / 300 / 450 / 675 / 1010 ms. Only four moving ideas: decode text, tray-module mosaic, hover split, smooth scroll. */
(() => {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = window.gsap;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const D = { d1: .2, d2: .3, d3: .45, d4: .675, d5: 1.01 };
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = t => ((ax * t + bx) * t + cx) * t, sy = t => ((ay * t + by) * t + cy) * t;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 30; i++) { const v = sx(t); if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; } return sy(t); };
}
const RAMP = bezier(.5, .092, .1, 1), SNAP = bezier(.85, 0, .15, 1);
const STEP = n => (x => Math.min(1, Math.floor(x * n) / n));

/* ---------------- smooth scroll */
let lenis = null;
if (!RM && window.Lenis) {
  try {
    lenis = new window.Lenis({ lerp: .09, smoothWheel: true });
    if (G) { G.ticker.add(t => lenis.raf(t * 1000)); G.ticker.lagSmoothing(0); }
    else { const f = t => { lenis.raf(t); requestAnimationFrame(f); }; requestAnimationFrame(f); }
  } catch (e) { lenis = null; }
}
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href').slice(1), el = id === 'top' ? document.body : document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(id === 'top' ? 0 : el, { offset: id === 'top' ? 0 : -72, duration: 1.2, easing: RAMP });
  else el.scrollIntoView();
  history.replaceState(null, '', '#' + id);
}));

/* ---------------- the header: as designed at the top of the page; gone while you read down; back on the way up, on solid ground */
(() => {
  const bar = $('.bar'), parts = $$('main > section, .foot'); let from = scrollY, last = scrollY, dir = 0, away = scrollY > 4, raf = 0;
  const dark = () => { const e = parts.find(x => { const r = x.getBoundingClientRect(); return r.top <= 28 && r.bottom > 28; });
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor.match(/[\d.]+/g); if (c && (c.length < 4 || +c[3] > .5)) return +c[0] + +c[1] + +c[2] < 380; } return false; };
  const set = () => {
    raf = 0; const y = Math.max(0, scrollY), d = Math.sign(y - last);
    if (d && d !== dir) { dir = d; from = last; }              // turned round: measure from here
    if (y <= 4) away = false; else if (dir > 0) away = true; else if (dir < 0 && from - y > 12) away = false;
    last = y; bar.classList.toggle('away', away); bar.classList.toggle('gnd', y > 4); bar.classList.toggle('dk', dark());
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(set); };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  bar.addEventListener('focusin', () => { if (bar.querySelector(':focus-visible')) { away = false; bar.classList.remove('away'); } });
  set();
})();

/* ---------------- decode */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/';
function decode(el, text, dur = 600) {
  if (RM) { el.textContent = text; return Promise.resolve(); }
  return new Promise(res => {
    const t0 = performance.now(), n = text.length;
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur), fixed = Math.floor(RAMP(p) * n);
      let s = '';
      for (let i = 0; i < n; i++) s += i < fixed || text[i] === ' ' ? text[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = s;
      if (p < 1) requestAnimationFrame(tick); else { el.textContent = text; res(); }
    };
    requestAnimationFrame(tick);
  });
}

/* ---------------- mosaic: images resolve through the tray module, 7 columns, then 14, 28, 56, 112 */
function srcOf(box) {
  const im = box.querySelector(':scope > img');
  if (im) return Promise.resolve(im.complete && im.naturalWidth ? im : new Promise(r => { im.onload = () => r(im); im.onerror = () => r(null); }));
  const sv = box.querySelector(':scope > svg');
  if (!sv) return Promise.resolve(null);
  const vb = sv.viewBox.baseVal;
  let x = sv.outerHTML;
  if (!/xmlns=/.test(x.slice(0, 200))) x = x.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  x = x.replace(/<svg([^>]*)>/, `<svg$1 width="${vb.width}" height="${vb.height}"><style>text{font-family:"Helvetica Neue",Helvetica,Arial,sans-serif}</style>`);
  const img = new Image();
  return new Promise(r => { img.onload = () => r(img); img.onerror = () => r(null); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(x); });
}
function cover(iw, ih, w, h, fx = .5) {
  const s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
  return [(w - dw) * fx, (h - dh) / 2, dw, dh];
}
function mosaic(box, opts = {}) {
  if (box._run) return box._run;
  box.classList.add('wait');
  const done = () => { box.classList.remove('wait'); const c = box.querySelector('canvas'); if (c) c.remove(); box._run = null; };
  if (RM) { done(); return Promise.resolve(); }
  box._run = srcOf(box).then(img => new Promise(res => {
    if (!img) { done(); return res(); }
    const r = box.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height), dpr = Math.min(2, devicePixelRatio || 1);
    let c = box.querySelector('canvas');
    if (!c) { c = document.createElement('canvas'); box.appendChild(c); }
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    const ground = box.dataset.g === 'w' ? '#fff' : '#000';
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, cv = cover(iw, ih, w, h, opts.fx || .5);
    const off = document.createElement('canvas'), ox = off.getContext('2d');
    const levels = [7, 14, 28, 56, 112];
    let i = 0;
    const step = () => {
      if (i < levels.length) {
        const cols = levels[i], cell = w / cols, rows = Math.ceil(h / cell);
        off.width = cols; off.height = rows;
        ox.imageSmoothingEnabled = true; ox.clearRect(0, 0, cols, rows);
        ox.drawImage(img, cv[0] / cell, cv[1] / cell, cv[2] / cell, cv[3] / cell);
        x.fillStyle = ground; x.fillRect(0, 0, w, h);
        x.imageSmoothingEnabled = false; x.drawImage(off, 0, 0, cols, rows, 0, 0, cols * cell, rows * cell);
        if (i < 2) {
          // the first two passes read as tray modules: rounded cells, corner 0.158, cut out of the ground
          const g = Math.max(1, cell * .04), rr = (cell - g) * .158;
          x.beginPath(); x.rect(0, 0, w, h);
          for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < cols; xx++) x.roundRect(xx * cell + g / 2, yy * cell + g / 2, cell - g, cell - g, rr);
          x.fill('evenodd');
        }
        i++; setTimeout(step, 675 / 6);
      } else {
        x.imageSmoothingEnabled = true; x.fillStyle = ground; x.fillRect(0, 0, w, h); x.drawImage(img, cv[0], cv[1], cv[2], cv[3]);
        box.classList.remove('wait');
        if (opts.keep) { box._run = null; return res(); }
        c.style.transition = 'opacity 300ms'; c.style.opacity = '0';
        setTimeout(() => { done(); res(); }, 320);
      }
    };
    step();
  }));
  return box._run;
}
function illTimeline(sv) {
  const k = sv.dataset.ill, tl = G.timeline({ repeat: -1, repeatDelay: .5, paused: true });
  const q = s => $(s, sv), qq = s => $$(s, sv);
  if (k === 'format') {
    const olds = qq('.old'), nu = q('.newu'), ar = q('.farw');
    tl.set(nu, { opacity: 0, scale: .4, transformOrigin: '50% 100%' }).set(olds, { opacity: 1, x: 0 })
      .fromTo(ar, { x: -12, opacity: 0 }, { x: 0, opacity: 1, duration: D.d3, ease: RAMP })
      .to(olds, { x: 40, opacity: 0, duration: D.d4, ease: RAMP, stagger: D.d4 / 14 * 3 })
      .to(nu, { opacity: 1, scale: 1, duration: D.d3, ease: SNAP }, '-=.2')
      .to({}, { duration: 1.4 })
      .to(nu, { opacity: 0, duration: D.d2 }).to(olds, { x: 0, opacity: 1, duration: D.d3, ease: RAMP, stagger: D.d3 / 14 * 3 });
  } else if (k === 'precharged') {
    tl.set(q('.pu'), { y: -150, opacity: 0 }).set(q('.noadd'), { opacity: 0 })
      .to(q('.flapL'), { rotation: -40, svgOrigin: '40 110', duration: D.d3, ease: SNAP })
      .to(q('.flapR'), { rotation: 40, svgOrigin: '160 110', duration: D.d3, ease: SNAP }, '<')
      .to(q('.pu'), { y: 0, opacity: 1, duration: D.d4, ease: RAMP })
      .to(q('.noadd'), { opacity: 1, duration: D.d2, ease: SNAP }, '+=.3')
      .to({}, { duration: 1.4 })
      .to([q('.flapL'), q('.flapR')], { rotation: 0, duration: D.d3, ease: SNAP })
      .to([q('.pu'), q('.noadd')], { opacity: 0, duration: D.d2 }, '<');
  } else if (k === 'steps') {
    const a = qq('.s0'), b = qq('.s1');
    tl.set([...a, ...b], { opacity: .15 })
      .to(a, { opacity: 1, duration: .01, stagger: D.d4 })
      .to(b, { opacity: 1, duration: D.d2, ease: SNAP }, 0)
      .to({}, { duration: 1.6 });
  } else if (k === 'contents') {
    const f = qq('.cf');
    tl.set(f, { scaleY: 0, transformOrigin: '50% 100%' })
      .to(f, { scaleY: 1, duration: D.d5, ease: RAMP, stagger: D.d5 / 14 * 4 })
      .to({}, { duration: 1.4 })
      .to(f, { scaleY: 0, duration: D.d4, ease: STEP(14), stagger: D.d4 / 14 * 2 });
  } else if (k === 'system') {
    const sc = qq('.sc');
    tl.set(sc, { opacity: 0 })
      .to(sc, { opacity: 1, duration: .01, stagger: D.d5 / 14 })
      .to({}, { duration: 1.6 })
      .to(sc, { opacity: 0, duration: .01, stagger: { each: D.d3 / 14, from: 'end' } });
  } else if (k === 'ready') {
    tl.set(qq('.rs'), { opacity: .3 })
      .to(q('.rs0'), { opacity: 1, duration: D.d1 }).to(q('.rb .cap'), { y: -20, duration: D.d2, ease: SNAP }, '<')
      .to(q('.rs0'), { opacity: .3, duration: D.d1 }, '+=.3').to(q('.rs1'), { opacity: 1, duration: D.d1 }, '<')
      .to(q('.rb'), { rotation: -45, svgOrigin: '120,168', duration: D.d4, ease: RAMP }, '<')
      .to(q('.rliq'), { scaleY: 0, transformOrigin: '50% 100%', duration: D.d5, ease: RAMP })
      .to(q('.rs1'), { opacity: .3, duration: D.d1 }).to(q('.rs2'), { opacity: 1, duration: D.d1 }, '<')
      .to(q('.rb'), { rotation: 0, svgOrigin: '120,168', duration: D.d4, ease: RAMP }, '<')
      .to({}, { duration: .9 })
      .to(q('.rb .cap'), { y: 0, duration: D.d2, ease: SNAP }).to(q('.rliq'), { scaleY: 1, duration: D.d3, ease: STEP(14) }).to(q('.rs2'), { opacity: .3, duration: D.d1 }, '<');
  } else if (k === 'three') {
    tl.set(q('.tcap'), { attr: { fill: 'none' } }).set(q('.tpc'), { opacity: 0 })
      .to({}, { duration: .8 })
      .set(q('.tcap'), { attr: { fill: '#FFDD00' } })
      .fromTo(q('.tcap'), { y: -16 }, { y: 0, duration: D.d2, ease: SNAP })
      .to(q('.tpc'), { opacity: 1, duration: D.d2, ease: SNAP })
      .to({}, { duration: 1.6 });
  }
  return tl;
}
/* ---------------- loader: decode format language, then cut */
const loader = $('#loader');
const startHero = () => { const hb = $('.hmz .mz'); if (hb) mosaic(hb, { fx: 1 }).then(() => { const svg = $('.hmz svg'); if (svg) svg.style.visibility = 'visible'; }); };
async function runLoader() {
  if (RM || !loader) { document.documentElement.classList.add('no-loader'); startHero(); return; }
  if (lenis) lenis.stop();
  let skip = false; loader.addEventListener('click', () => { skip = true; });
  const ps = b => $$(`.${b} p`, loader);
  for (const p of ps('lb1')) { if (skip) break; await decode(p, p.dataset.l, 420); }
  for (const p of ps('lb2')) { if (skip) break; await decode(p, p.dataset.l, 480); }
  if (!skip) await new Promise(r => setTimeout(r, 350));
  $$('.lb1 p, .lb2 p', loader).forEach(p => p.textContent = '');
  if (!skip) { const p = ps('lb3')[0]; await decode(p, p.dataset.l, 450); await new Promise(r => setTimeout(r, 300)); }
  loader.remove();
  if (lenis) lenis.start();
  startHero();
}
$$('.hmz .mz').forEach(b => b.classList.add('wait'));
runLoader();

/* ---------------- on enter: decode headings, resolve figures, play loops */
const io = new IntersectionObserver(es => es.forEach(e => {
  const el = e.target;
  if (e.isIntersecting) {
    if (el.dataset.decode !== undefined && !el._dec) { el._dec = 1; decode(el, el.textContent, 650); }
    if (el.classList.contains('mz') && !el._seen) { el._seen = 1; mosaic(el).then(() => { if (el._tl) el._tl.play(); }); }
    else if (el._tl && el._seen) el._tl.play();
    if (el.classList.contains('pbar') && !el._seen) { el._seen = 1; if (G && !RM) G.from($$('i', el), { scaleX: 0, duration: D.d5, ease: RAMP, stagger: D.d4 / 14 * 2 }); }
    if (el._lane) el._lane.play();
  } else {
    if (el._tl) el._tl.pause();
    if (el._lane) el._lane.pause();
  }
}), { rootMargin: '0px 0px -10% 0px' });
$$('[data-decode]').forEach(el => io.observe(el));
$$('.mz').forEach(el => { if (!el.closest('.hmz') && !el.closest('.gap')) { el.classList.add('wait'); io.observe(el); } });
$$('.pbar').forEach(el => io.observe(el));
// illustration loops, once the drawing has resolved
if (G && !RM) $$('.fg .mz').forEach(box => { const sv = box.querySelector('svg[data-ill]'); if (sv) box._tl = illTimeline(sv); });
// dieline draws itself
const die = $('.wide svg');
if (die && G && !RM) {
  const cuts = $$('.cut', die); cuts.forEach(p => { p.setAttribute('stroke-dasharray', '1 1'); p.setAttribute('stroke-dashoffset', '1'); });
  const tl = G.timeline({ paused: true }).to(cuts, { attr: { 'stroke-dashoffset': 0 }, duration: D.d5 * 2, ease: RAMP, stagger: D.d4 / 14 });
  const o = new IntersectionObserver(es => { if (es[0].isIntersecting) { tl.play(); o.disconnect(); } }, { threshold: .3 }); o.observe(die);
}
// easing lanes
if (G && !RM) $$('.lane i').forEach(d => {
  const lane = d.parentElement, e = d.dataset.ease, ease = e === 'ramp' ? RAMP : e === 'snap' ? SNAP : STEP(14);
  lane._lane = G.fromTo(d, { x: 0 }, { x: () => lane.clientWidth - 24, duration: D.d5, ease, repeat: -1, yoyo: true, repeatDelay: .6, paused: true });
  io.observe(lane);
});
// hover split: the gap opens and its preview resolves through the mosaic
$$('.row').forEach(row => {
  const box = $('.gap .mz', row); if (!box) return;
  box.classList.add('wait');
  row.addEventListener('mouseenter', () => { box.classList.add('wait'); setTimeout(() => mosaic(box), 120); });
  row.addEventListener('focus', () => mosaic(box));
});
})();
