/* CRYO logo viewer.
   Motion: RAMP cubic-bezier(.5,.092,.1,1) glide; SNAP cubic-bezier(.85,0,.15,1) lock. Durations 200 / 300 / 450 / 675 / 1010 ms.
   Five moving ideas, the same family as the brand viewer: decode text, the mark drawn along its own paths,
   the build tied to scroll, mosaic, smooth scroll.
   Every line in the diagrams is placed from window.CRYO, which tools/gen.py writes from the measured file. */
(() => {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const M = window.CRYO, B = M.box, W = M.W, H = M.H;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const NS = 'http://www.w3.org/2000/svg';
const NAMES = ['C', 'r', 'y', 'o', 'T', 'M'];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = t => ((ax * t + bx) * t + cx) * t, sy = t => ((ay * t + by) * t + cy) * t;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 30; i++) { const v = sx(t); if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; } return sy(t); };
}
const RAMP = bezier(.5, .092, .1, 1);
const el = (tag, at = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; };
const n2 = v => (+v).toFixed(2);

/* ---------------- the mark: the file's six paths, unchanged, wherever a mark is shown */
$$('svg[data-mark]').forEach(sv => M.paths.forEach(d => el('path', { d }, sv)));

/* ---------------- smooth scroll */
let lenis = null;
if (!RM && window.Lenis) {
  try { lenis = new window.Lenis({ lerp: .09, smoothWheel: true }); const f = t => { lenis.raf(t); requestAnimationFrame(f); }; requestAnimationFrame(f); } catch (e) { lenis = null; }
}
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href').slice(1), t = id === 'top' ? document.body : document.getElementById(id);
  if (!t) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(id === 'top' ? 0 : t, { offset: id === 'top' ? 0 : -72, duration: 1.2, easing: RAMP });
  else if (id === 'top') scrollTo(0, 0); else t.scrollIntoView();
  try { history.replaceState(null, '', '#' + id); } catch (_) {}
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
function decode(node, text, dur = 600) {
  if (RM) { node.textContent = text; return Promise.resolve(); }
  return new Promise(res => {
    const t0 = performance.now(), n = text.length;
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur), fixed = Math.floor(RAMP(p) * n);
      let s = '';
      for (let i = 0; i < n; i++) s += i < fixed || text[i] === ' ' ? text[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      node.textContent = s;
      if (p < 1) requestAnimationFrame(tick); else { node.textContent = text; res(); }
    };
    requestAnimationFrame(tick);
  });
}

/* ---------------- hero: the mark drawn along its own outlines, then filled */
const hm = $('#hm');
$$('path', hm).forEach((p, i) => { p.style.setProperty('--l', Math.ceil(p.getTotalLength()) + 1); p.style.setProperty('--d', (i * 90) + 'ms'); });
const heroGo = () => requestAnimationFrame(() => requestAnimationFrame(() => hm.classList.add('go')));

/* ---------------- loader */
(async () => {
  const ld = $('#loader');
  if (RM || !ld) { document.documentElement.classList.add('no-loader'); heroGo(); return; }
  try {
    for (const b of $$('.lb', ld)) { for (const p of $$('p', b)) await decode(p, p.dataset.l, 260); await new Promise(r => setTimeout(r, 120)); }
    await new Promise(r => setTimeout(r, 260));
  } catch (_) {}
  ld.style.transition = 'opacity 300ms'; ld.style.opacity = '0';
  setTimeout(() => { ld.remove(); }, 320);
  heroGo();
})();

/* ---------------- headings decode as they arrive */
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); decode(e.target, e.target.dataset.t, 675); } }), { threshold: .4 });
  $$('[data-decode]').forEach(h => { h.dataset.t = h.textContent; io.observe(h); });
}

/* ---------------- measured lines */
const line = (g, x1, y1, x2, y2) => el('line', { x1, y1, x2, y2, class: 'rl' }, g);
const dimV = (g, x, y0, y1, t = 1.6) => { line(g, x, y0, x, y1); line(g, x - t, y0, x + t, y0); line(g, x - t, y1, x + t, y1); };
const dimH = (g, y, x0, x1, t = 1.6) => { line(g, x0, y, x1, y); line(g, x0, y - t, x0, y + t); line(g, x1, y - t, x1, y + t); };

/* ---------------- the build */
(() => {
  const wrap = $('#bw'), sv = $('#bsvg'), items = $$('#bl li'), bn = $('#bn');
  if (!wrap || !sv) return;
  const V0 = [-24, -18, W + 48, H + 36], V1 = [-18, -10, W + 36, H + 20], VZ = [B.o.x0 - 6, -9, W - B.o.x0 + 14, 46];
  const OFF = { C: [-10, -3], r: [-5, 6], y: [1, -6], o: [8, 5], T: [14, -9], M: [21, -4] };
  const gl = el('g', {}, sv);
  const letters = M.paths.map((d, i) => { const g = el('g', {}, gl); el('path', { d, class: 'lt' }, g); return g; });
  const G = []; for (let i = 1; i <= 8; i++) G[i] = el('g', { class: 'gd' }, sv);
  const base = M.base, xtop = M.xtop;
  // 01 baseline
  line(G[1], -8, base, W + 8, base); line(G[1], B.C.x0, B.C.y1, B.C.x1, B.C.y1); line(G[1], B.o.x0, B.o.y1, B.o.x1, B.o.y1);
  // 02 x-height
  line(G[2], -8, xtop, W + 8, xtop); line(G[2], -8, base, W + 8, base); line(G[2], B.o.x0, B.o.y0, B.o.x1, B.o.y0); line(G[2], B.r.x0, B.r.y0, B.r.x1, B.r.y0); dimV(G[2], B.y.x1 + 1.8, xtop, base);
  // 03 capital
  line(G[3], -9, B.C.y0, B.C.x1 + 3, B.C.y0); line(G[3], -9, B.C.y1, B.C.x1 + 3, B.C.y1); dimV(G[3], -6, B.C.y0, B.C.y1);
  line(G[3], B.o.x0 - 3, B.o.y0, B.o.x1 + 9, B.o.y0); line(G[3], B.o.x0 - 3, B.o.y1, B.o.x1 + 9, B.o.y1); dimV(G[3], B.o.x1 + 6, B.o.y0, B.o.y1);
  // 04 descender
  line(G[4], -8, base, W + 8, base); line(G[4], -8, H, W + 8, H); dimV(G[4], B.y.x1 + 1.8, base, H);
  // 05 gaps
  [[B.C.x1, B.r.x0], [B.r.x1, B.y.x0], [B.y.x1, B.o.x0]].forEach(([a, b]) => { line(G[5], a, 10, a, 72); line(G[5], b, 10, b, 72); });
  // 06 stems: the cuts tools/measure.py makes
  for (const k in M.cut) M.cut[k].runs.forEach(([a, b]) => { const y = M.cut[k].y, s = k === 'T' || k === 'M' ? 1.4 : 3; line(G[6], a - s, y, b + s, y); line(G[6], a, y - s, a, y + s); line(G[6], b, y - s, b, y + s); });
  // 07 the sign
  el('rect', { x: B.T.x0, y: B.T.y0, width: B.M.x1 - B.T.x0, height: B.M.y1 - B.T.y0, class: 'rl' }, G[7]);
  line(G[7], B.o.x0 - 6, B.o.y0, W + 4, B.o.y0); line(G[7], B.o.x0 - 6, B.C.y0, W + 4, B.C.y0); line(G[7], B.o.x1, B.M.y1 - 8, B.o.x1, B.o.y0 + 12);
  // 08 the mark
  el('rect', { x: 0, y: 0, width: W, height: H, class: 'rl' }, G[8]); line(G[8], B.o.x1, 0, B.o.x1, H);

  // the numbers, set beside the lines they belong to: [x, y, text, above|below, left|centre|right]
  const C = M.cut, mid = r => (r[0] + r[1]) / 2, cx = b => (b.x0 + b.x1) / 2;
  const L = [[],
    [[W + 8, base, 'Baseline ' + n2(base), 'a', 'r'], [cx(B.C), B.C.y1, n2(B.C.y1 - base), 'b', 'c'], [cx(B.o), B.o.y1, n2(B.o.y1 - base), 'b', 'c']],
    [[W + 8, xtop, 'x-height ' + n2(base - xtop), 'b', 'r'], [cx(B.o), B.o.y0, n2(xtop - B.o.y0), 'a', 'c'], [cx(B.r), B.r.y0, n2(xtop - B.r.y0), 'a', 'c']],
    [[-6, B.C.y0, n2(B.C.h), 'a', 'l'], [B.o.x1 + 6, B.o.y1, n2(B.o.h), 'b', 'c']],
    [[-8, H, 'Descender ' + n2(M.desc), 'a', 'l']],
    [[B.C.x1, B.r.x0], [B.r.x1, B.y.x0], [B.y.x1, B.o.x0]].map(g => [mid(g), 10, n2(g[1] - g[0]), 'a', 'c']),
    [[C.C.runs[0][0] - 4, C.C.y, n2(C.C.w[0]), 'm', 'r'], [C.r.runs[0][0] - 4, C.r.y, n2(C.r.w[0]), 'm', 'r'], [C.o.runs[0][1] + 1.2, C.o.y, n2(C.o.w[0]), 'a', 'l'], [C.o.runs[1][0] - 1.2, C.o.y, n2(C.o.w[1]), 'b', 'r'],
     [C.T.runs[0][1], B.T.y1 + 1, n2(C.T.w[0]), 'b', 'r'], [C.M.runs[0][0], B.M.y1 + 1, n2(C.M.w[0]), 'b', 'l'], [C.M.runs[1][1], B.M.y1 + 1, n2(C.M.w[1]), 'b', 'r']],
    [[B.T.x0, B.T.y0, 'Sign ' + n2(B.M.y1 - B.T.y0), 'a', 'l'], [B.o.x0 - 6, B.C.y0, 'Top of C, ' + n2(B.C.y0 - B.T.y0) + ' lower', 'b', 'l'], [W + 4, B.o.y0, 'Gap ' + n2(B.o.y0 - B.M.y1), 'b', 'r'], [B.o.x1 + 1.2, B.o.y0 + 12, 'Overlap ' + n2(B.o.x1 - B.T.x0), 'a', 'l']],
    [[0, 0, n2(W) + ' × ' + n2(H), 'a', 'l'], [B.o.x1, H, n2(B.o.x1), 'b', 'r'], [(B.o.x1 + W) / 2, H, n2(W - B.o.x1), 'b', 'c']]];
  const stage = sv.parentNode, pt = sv.createSVGPoint();
  const LE = L.map(a => a.map(([x, y, t, v, h]) => { const s = document.createElement('span'); s.className = 'ml ' + v + ' ' + h; s.textContent = t; s._p = [x, y]; stage.appendChild(s); return s; }));
  function place() {
    const m = sv.getScreenCTM(), o = stage.getBoundingClientRect(); if (!m) return;
    (LE[idx] || []).forEach(s => { pt.x = s._p[0]; pt.y = s._p[1]; const q = pt.matrixTransform(m); s.style.left = (q.x - o.left).toFixed(1) + 'px'; s.style.top = (q.y - o.top).toFixed(1) + 'px'; });
  }
  let cur = V0.slice(), tgt = V0.slice(), idx = -1, tA = -1, live = false, raf = 0;
  const setVB = v => sv.setAttribute('viewBox', v.map(x => x.toFixed(2)).join(' '));
  function state() {
    const r = wrap.getBoundingClientRect(), vh = innerHeight, span = Math.max(1, r.height - vh);
    const f = clamp(-r.top / span) * 9, i = Math.min(8, Math.floor(f));
    const a = RAMP(clamp((f - .28) / .72));           // assembly, inside step 00
    if (a !== tA) {
      tA = a;
      letters.forEach((g, k) => { const o = OFF[NAMES[k]]; g.setAttribute('transform', `translate(${(o[0] * (1 - a)).toFixed(3)} ${(o[1] * (1 - a)).toFixed(3)})`); });
      const fo = clamp((a - .55) / .45);
      gl.style.fillOpacity = fo; gl.style.strokeOpacity = 1 - fo;
    }
    tgt = i === 7 ? VZ : V1.map((v, k) => V0[k] + (v - V0[k]) * a);
    if (i !== idx) {
      idx = i;
      items.forEach((li, k) => li.classList.toggle('on', k === i));
      for (let k = 1; k <= 8; k++) G[k].classList.toggle('on', k === i);
      bn.textContent = String(i).padStart(2, '0');
      LE.forEach((a, k) => a.forEach(s => s.classList.toggle('on', k === i)));
    }
    if (RM) { cur = tgt.slice(); setVB(cur); place(); }
  }
  function loop() {
    raf = 0; if (!live) return;
    state();
    let moving = false;
    for (let k = 0; k < 4; k++) { const d = tgt[k] - cur[k]; if (Math.abs(d) > .02) { cur[k] += d * .12; moving = true; } else cur[k] = tgt[k]; }
    setVB(cur); place();
    raf = requestAnimationFrame(loop);
  }
  state(); cur = tgt.slice(); setVB(cur); place();
  if (RM) { addEventListener('scroll', state, { passive: true }); addEventListener('resize', state); return; }
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { live = es[0].isIntersecting; if (live && !raf) raf = requestAnimationFrame(loop); }).observe(wrap);
  else { live = true; loop(); }
})();

/* ---------------- clear space: one descender on every side */
(() => {
  const sv = $('#spsvg'); if (!sv) return;
  const d = M.desc;
  sv.setAttribute('viewBox', [-d - 1, -d - 1, W + 2 * d + 2, H + 2 * d + 2].join(' '));
  M.paths.forEach(p => el('path', { d: p }, sv));
  el('rect', { x: -d, y: -d, width: W + 2 * d, height: H + 2 * d, class: 'rl' }, sv);
  el('rect', { x: 0, y: 0, width: W, height: H, class: 'kl', 'stroke-opacity': .3 }, sv);
  // where the unit comes from: baseline to the foot of the y
  line(sv, B.y.x0 - 4, M.base, B.y.x1 + 8, M.base); dimV(sv, B.y.x1 + 5, M.base, H);
  // the same unit on each side
  dimV(sv, B.C.x1 / 2, -d, 0); dimV(sv, B.C.x1 / 2, H, H + d); dimH(sv, H / 2, -d, 0); dimH(sv, H / 2, W, W + d);
})();

/* ---------------- placement on the label, as a line diagram */
(() => {
  const a = $('#plab'), P = M.lab;
  if (a) {
    const x0 = P.cx - P.panel / 2, hh = 12;
    a.setAttribute('viewBox', [x0 - .2, -.2, P.panel + .4, hh + .4].join(' '));
    el('path', { d: `M${x0} ${hh}V0H${x0 + P.panel}V${hh}`, class: 'kl' }, a);
    const g = el('g', { transform: `translate(${P.tx} ${P.ty}) scale(${P.sc})` }, a); M.paths.forEach(d => el('path', { d }, g));
    line(a, x0, P.stripe, x0 + P.panel, P.stripe); line(a, P.cx, 0, P.cx, hh);
    dimV(a, P.tx - 1.2, 0, P.ty, .35); dimH(a, P.ty + H * P.sc + 1, P.tx, P.tx + W * P.sc, .35);
  }
})();

/* ---------------- the sign and the o, enlarged */
(() => {
  const sv = $('#zsvg'); if (!sv) return;
  M.paths.forEach(p => el('path', { d: p, fill: '#fff' }, sv));
  line(sv, 140, B.o.y0, 220, B.o.y0); line(sv, 140, B.M.y1, 220, B.M.y1);
  line(sv, B.T.x0, 0, B.T.x0, 40); line(sv, B.o.x1, 0, B.o.x1, 40);
})();

/* ---------------- size ladder: only rows that fit are shown at their stated width */
(() => {
  const ul = $('#ladder'); if (!ul) return;
  const fit = () => {
    const fw = $('li.fw svg', ul), cw = fw.getBoundingClientRect().width;
    $$('li[data-w]', ul).forEach(li => li.classList.toggle('off', +li.dataset.w > cw - 1));
    $('#fwpx').textContent = Math.round(cw) + ' px';
    $('#fwst').textContent = 'Full width. M stem ' + n2(M.thin * cw / W) + ' px';
  };
  fit(); addEventListener('resize', fit);
})();

/* ---------------- mosaic: the work resolves through a module, 7 columns, then 14, 28, 56, 112 */
function srcOf(box) {
  const im = box.querySelector(':scope > img');
  if (im) return im.complete && im.naturalWidth ? Promise.resolve(im) : new Promise(r => { im.loading = 'eager'; im.onload = () => r(im); im.onerror = () => r(null); });
  const sv = box.querySelector(':scope > svg');
  if (!sv) return Promise.resolve(null);
  const vb = sv.viewBox.baseVal, k = 1600 / vb.width;
  const x = sv.outerHTML.replace(/<svg([^>]*)>/, `<svg$1 width="${Math.round(vb.width * k)}" height="${Math.round(vb.height * k)}">`);
  const img = new Image();
  return new Promise(r => { img.onload = () => r(img); img.onerror = () => r(null); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(x); });
}
function mosaic(box) {
  if (box._run) return;
  const done = () => { box.classList.remove('wait'); const c = box.querySelector('canvas'); if (c) c.remove(); };
  box._run = srcOf(box).then(img => {
    if (!img) return done();
    const r = box.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height), dpr = Math.min(2, devicePixelRatio || 1);
    const c = document.createElement('canvas'); box.appendChild(c);
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    const ground = box.dataset.g === 'w' ? '#fff' : '#000';
    const off = document.createElement('canvas'), ox = off.getContext('2d');
    const levels = [7, 14, 28, 56, 112];
    let i = 0;
    const step = () => {
      if (i < levels.length) {
        const cols = levels[i], cell = w / cols, rows = Math.ceil(h / cell);
        off.width = cols; off.height = rows;
        ox.imageSmoothingEnabled = true; ox.fillStyle = ground; ox.fillRect(0, 0, cols, rows);
        ox.drawImage(img, 0, 0, cols, h / cell);
        x.fillStyle = ground; x.fillRect(0, 0, w, h);
        x.imageSmoothingEnabled = false; x.drawImage(off, 0, 0, cols, rows, 0, 0, cols * cell, rows * cell);
        if (i < 2) {
          // the first two passes read as modules: rounded cells cut out of the ground
          const g = Math.max(1, cell * .04), rr = (cell - g) * .158;
          x.beginPath(); x.rect(0, 0, w, h);
          for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < cols; xx++) x.roundRect(xx * cell + g / 2, yy * cell + g / 2, cell - g, cell - g, rr);
          x.fill('evenodd');
        }
        i++; setTimeout(step, 675 / 6);
      } else {
        x.imageSmoothingEnabled = true; x.fillStyle = ground; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
        box.classList.remove('wait');
        c.style.transition = 'opacity 300ms'; c.style.opacity = '0';
        setTimeout(done, 320);
      }
    };
    step();
  }).catch(done);
}
if (!RM && 'IntersectionObserver' in window && CanvasRenderingContext2D.prototype.roundRect) {
  const boxes = $$('.mz');
  boxes.forEach(b => b.classList.add('wait'));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); mosaic(e.target); } }), { threshold: .18 });
  boxes.forEach(b => io.observe(b));
  // never leave the work hidden: if a reveal has not started after a while in view, show it plainly
  setTimeout(() => boxes.forEach(b => { const r = b.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0 && !b._run) mosaic(b); }), 2500);
}
})();
