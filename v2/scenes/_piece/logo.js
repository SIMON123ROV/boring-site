/* The logo page's behaviour, shared by every logo page. The page's own HTML says what is there; this only moves it.
   <template id="mark"> holds the mark (parts .pt; optional .ll .lr lines and .dm diamond). Every [data-mark] gets a copy. */
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back = t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
  const B = window.BORING, root = document.documentElement, tpl = $('#mark');
  $$('[data-mark]').forEach(el => el.append(tpl.content.cloneNode(true)));
  const seen = (el, fn, th = .35) => { const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { o.disconnect(); fn(); } }), { threshold: th }); o.observe(el); };

  // ---------- 2. assembling: scattered, then together, with the scroll; once it has locked it stays
  const as = $('.asm');
  if (as) {
    const svg = $('svg', as), pt = $$('.pt', svg), ll = $('.ll', svg), lr = $('.lr', svg), dm = $('.dm', svg), n = pt.length, S = +as.dataset.spread, R = +as.dataset.rise, D = +as.dataset.turn;
    let done = RM, raf = 0;
    const draw = () => {
      raf = 0; const r = as.getBoundingClientRect(), p = done ? 1 : clamp(-r.top / Math.max(1, as.offsetHeight - innerHeight)), e = 1 - eio(clamp(p / .7));
      pt.forEach((g, i) => { const z = i - (n - 1) / 2; g.style.transform = e ? `translate(${(z * S * e).toFixed(2)}px,${((-Math.abs(z) * R - R * 2) * e * (i % 2 ? 1 : -.6)).toFixed(2)}px) rotate(${(z * D * e).toFixed(2)}deg)` : ''; g.style.opacity = clamp(1.25 - e * .9); });
      if (ll) { const s = eio(clamp((p - .5) / .3)); ll.style.transform = lr.style.transform = `scaleX(${s.toFixed(4)})`; }
      if (dm) { const s = clamp((p - .7) / .12); dm.style.transform = `scale(${s ? back(s).toFixed(3) : 0})`; }
      if (p >= .86) done = true;
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(draw); };
    addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); draw();
  }

  // ---------- 3. a stage that plays the client's own entrance, once, when it comes into view (Rovner & Co's door)
  $$('[data-stage="door"]').forEach(el => { if (typeof introStage !== 'function') return; const st = introStage(el, {}); seen(el, () => st.play()); let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => st.build(), 150); }); });
  // something wide starts on the part that matters
  $$('.wide[data-at]').forEach(el => { const go = () => { el.scrollLeft = (el.scrollWidth * +el.dataset.at) - el.clientWidth / 2; }; const im = $('img', el); if (im.complete) go(); else im.addEventListener('load', go); });

  // ---------- 4a. tilt
  $$('.tilt').forEach(pl => {
    if (RM) return; const set = (rx, ry, gx) => { pl.style.setProperty('--rx', rx + 'deg'); pl.style.setProperty('--ry', ry + 'deg'); pl.style.setProperty('--gx', gx + '%'); }; let tap = false;
    pl.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = pl.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5; set((-dy * 20).toFixed(1), (dx * 24).toFixed(1), (60 - dx * 120).toFixed(0)); });
    pl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') set(0, 0, 120); });
    pl.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') return; tap = !tap; tap ? set(9, -17, 20) : set(0, 0, 120); });
    seen(pl, () => { set(7, -14, 30); setTimeout(() => { if (!tap) set(0, 0, 120); }, 1100); }, .6);   // it shows what it does, once
  });

  // ---------- 4b. grounds: the mark goes where the pointer goes, and takes each ground's ink as it crosses
  $$('.grounds').forEach(g => {
    const cols = [...g.children]; let x = 0, y = 0, tx = 0, ty = 0, on = false, vis = false, idle = 0, raf = 0, t0 = 0;
    const size = () => { cols.forEach(c => c.style.setProperty('--o', c.offsetLeft)); if (!on) { tx = x = g.clientWidth / 2; ty = y = g.clientHeight / 2; } put(); };
    const put = () => { g.style.setProperty('--x', x.toFixed(1)); g.style.setProperty('--y', y.toFixed(1)); };
    const loop = now => {
      raf = 0; if (!vis) return;
      if (!on && now > idle && !RM) { t0 += 16; tx = g.clientWidth * (.5 + .34 * Math.sin(t0 / 2300)); ty = g.clientHeight * (.5 + .1 * Math.sin(t0 / 1700)); }   // left alone, it drifts
      x += (tx - x) * .12; y += (ty - y) * .12; put(); raf = requestAnimationFrame(loop);
    };
    const at = e => { const r = g.getBoundingClientRect(); tx = e.clientX - r.left; if (e.pointerType === 'mouse') ty = e.clientY - r.top; if (RM) { x = tx; y = ty; put(); } };
    g.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || on) { on = true; at(e); idle = performance.now() + 2500; } });
    g.addEventListener('pointerdown', e => { on = true; at(e); idle = performance.now() + 2500; });
    for (const k of ['pointerleave', 'pointerup', 'pointercancel']) g.addEventListener(k, e => { if (k === 'pointerleave' || e.pointerType !== 'mouse') on = false; });
    new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !raf && !RM) raf = requestAnimationFrame(loop); }).observe(g);
    addEventListener('resize', size); size();
  });

  // ---------- arrival
  const ok = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([ok, new Promise(r => setTimeout(r, 1200))]).then(() => { requestAnimationFrame(() => root.classList.add('in')); if (B && B.ready) B.ready(); });
})();
