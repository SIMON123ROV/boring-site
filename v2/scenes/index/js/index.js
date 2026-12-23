/* Boring: the homepage, the first screen after the intro. One line per project.
   The projects are listed once, in ../project/js/projects.js: add an entry there and the line, its number, its size, the hover preview and the phone slot follow. */
const SITE = 'https://boring-b399be.webflow.io';

/* In the shell (window.BORING): BORING.route.enter === 'jump' starts from black and sets the lines in, about a second; anything else, the list is simply there.
   BORING.route.hold: with 'jump', stay black until the shell calls INDEX_ENTER() on this window (for a frame opened ahead of the cut).
   BORING.route.from ('/rovner-co' or '/cryo'), or the last line opened in this tab, marks the line you came back from. */
(() => {
  const B = window.BORING || null, route = (B && B.route) || {};
  const qs = new URLSearchParams(location.search);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  document.documentElement.classList.toggle('touch', !FINE);
  const root = document.documentElement, list = $('#list'), esc = s => s.replace(/&/g, '&amp;'), WORK = window.PROJECTS;
  const made = p => p.pieces.map((x, i) => i ? x.name.toLowerCase() : x.name).join(', ');
  list.innerHTML = WORK.map((w, i) => `<a class="row" href="${SITE}/${w.slug}" data-go="/${w.slug}"><span class="sm"><span class="no">${String(i + 1).padStart(2, '0')}</span><span>${esc(made(w))}</span><span class="go" aria-hidden="true">&rarr;</span></span><span class="t"><span class="m"><span>${esc(w.name)}</span></span></span><span class="inl g-${w.pv[0].length === 1 ? w.pv[0] : 'img'}" aria-hidden="true"></span></a>`).join('');
  const links = $$('a.row', list);

  // ---------- type size: every name as wide as the window; on a desktop they share the height, so the list is one screen.
  // With few projects the short names grow into the spare height; with more, all of them settle to one size.
  function fit() {
    const cs = getComputedStyle(list), room = list.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (FINE ? 16 : 0), T = links.map(a => $('.t', a));
    T.forEach(t => t.style.setProperty('--fs', '100px'));
    const g = document.createRange(), wide = T.map(t => { g.selectNodeContents($('.m>span', t)); return room / (g.getBoundingClientRect().width / 100 + .03); });
    let M = Infinity;
    if (FINE) {
      const box = T.reduce((h, t) => h + t.offsetHeight, 0) / T.length / 100, px = (e, k) => parseFloat(getComputedStyle(e)[k]);
      const rest = $('.top').offsetHeight + $('footer').offsetHeight + parseFloat(cs.paddingTop) + links.reduce((h, a) => h + $('.sm', a).offsetHeight + px(a, 'paddingTop') + px(a, 'paddingBottom') + 8 + px($('.t', a), 'marginTop'), 0);
      let lo = 34, hi = Math.max(...wide); for (let i = 0; i < 24; i++) { M = (lo + hi) / 2; if (wide.reduce((h, w) => h + Math.min(w, M) * box, 0) > innerHeight - rest) hi = M; else lo = M; } M = lo;
    }
    T.forEach((t, i) => t.style.setProperty('--fs', Math.min(wide[i], M).toFixed(2) + 'px'));
  }
  addEventListener('resize', fit);
  const JUMP = (route.enter || qs.get('enter')) === 'jump' && !RM;
  const KEY = 'boring-index-last';
  const store = { get() { try { return sessionStorage.getItem(KEY); } catch (_) { return null; } }, set(v) { try { sessionStorage.setItem(KEY, v); } catch (_) {} } };

  // ---------- the lines
  links.forEach(a => a.addEventListener('click', e => {
    store.set(a.dataset.go);
    if (B && B.go && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); B.go(a.dataset.go); }
  }));

  // ---------- the entrance: the shell cuts from the jump to black; the lines set in, then stillness
  function enter() {
    const lines = $$('.row .m>span'), step = Math.min(70, 280 / lines.length);
    lines.forEach((l, i) => { l.style.transitionDelay = (i * step) + 'ms'; });
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('set')));
    setTimeout(() => { root.classList.remove('in', 'set'); lines.forEach(l => { l.style.transitionDelay = ''; }); }, 1150);
    setTimeout(loadPreviews, 700);
  }

  // ---------- previews: built after the list is in, from the work pages' own material
  let previews = null;
  function loadPreviews() {
    if (previews) return previews;
    return previews = new Promise(ok => { const s = document.createElement('script'); s.src = 'js/previews.js'; s.onload = () => { build(window.INDEX_PREVIEWS); ok(); }; s.onerror = ok; document.head.appendChild(s); });
  }
  // a project's preview is its best pieces in turn, floating on the page itself
  const HOLD = { h: 2700, i: 800, r: 2900, c: 0, img: 1800 }, runs = new WeakMap(); let turn = 0;
  function play(pv, on) {
    if (!pv) return;
    clearTimeout(runs.get(pv)); const st = $$('.step', pv), row = FINE && links[$$('.pv', $('#fr')).indexOf(pv)]; if (row) row.classList.remove('low'); if (!on) return;
    const L = window.INDEX_PREVIEWS.initials; for (const im of $$('.s-i img', pv)) im.src = L[turn++ % L.length];
    let k = 0; (function step() {
      st.forEach((x, i) => { x.classList.remove('cur'); if (i === k) { void x.offsetWidth; x.classList.add('cur'); } });
      if (row) row.classList.toggle('low', 'rc'.includes(st[k].dataset.k));
      if (!RM && st.length > 1) runs.set(pv, setTimeout(() => { k = (k + 1) % st.length; step(); }, HOLD[st[k].dataset.k]));
    })();
  }
  function build(P) {
    const W = 76.58, H = 8.29, g = .0444 * W, t = W / 180, ds = .0333 * W, dg = .0444 * W, y = H + g, half = ds * Math.SQRT1_2;
    const wrap = (k, html) => `<div class="step s-${k}" data-k="${k}">${html}</div>`;
    const PV = {
      // the site's own hero: the tower lights floor by floor, then she winks
      h: () => wrap('h', `<span><img src="img/website.webp" alt=""><i class="li">${[[65.7, 100], [49.1, 65.7], [29.1, 49.1], [5.1, 29.1], [0, 5.1]].map(([t, b], i) => `<b style="--i:${i};clip-path:inset(${t}% 0 ${100 - b}% 0);background:linear-gradient(to top,rgba(255,214,150,.66) ${100 - b}%,rgba(255,214,150,0) ${(100 - b + .85 * (b - t)).toFixed(1)}%)"></b>`).join('')}</i><img class="wk" src="img/website-wink.webp" alt=""></span>`),
      // three initials, the next three each time
      i: () => [0, 1, 2].map(i => wrap('i', `<img src="${P.initials[i]}" alt="" decoding="async">`)).join(''),
      // the mark, in its reverse colours
      r: () => wrap('r', `<svg viewBox="0 0 ${W} ${(y + half).toFixed(3)}">${P.rovner.split('|').map((d, i) => d[0] === '*' ? `<path class="a gl" style="--i:${i}" d="${d.slice(1)}"/>` : `<path class="k gl" style="--i:${i}" d="${d}"/>`).join('')}<rect class="rl ll" x="0" y="${y - t / 2}" width="${W / 2 - dg}" height="${t}"/><rect class="rl lr" x="${W / 2 + dg}" y="${y - t / 2}" width="${W / 2 - dg}" height="${t}"/><g transform="rotate(45 ${W / 2} ${y})"><rect class="rl dm" x="${W / 2 - ds / 2}" y="${y - ds / 2}" width="${ds}" height="${ds}"/></g></svg>`),
      c: () => wrap('c', '<img src="img/cryo-logo-white.svg" alt="">')
    };
    const make = w => `<div class="pv">${w.pv.map(k => PV[k] ? PV[k]() : wrap('img', `<img src="${k}" alt="" decoding="async">`)).join('')}</div>`;
    if (FINE) { $('#free').innerHTML = WORK.map(make).join(''); follow(); }
    else {
      links.forEach((a, i) => { const s = $('.inl', a); s.innerHTML = make(WORK[i]); $('.step', s).classList.add('cur'); });
      const io = new IntersectionObserver(es => es.forEach(e => play($('.pv', e.target), e.isIntersecting)), { threshold: .3 });
      $$('.inl', list).forEach(el => io.observe(el));
    }
  }

  // ---------- desktop: the preview follows the cursor
  let mx = -1, my = -1;
  if (FINE) addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
  function follow() {
    const fr = $('#fr'), vw = $('#vw'), pvs = $$('.pv', fr);
    let x = 0, y = 0, vx = 0, vy = 0, act = -1, raf = 0, first = true;
    const target = () => { const w = fr.offsetWidth, h = fr.offsetHeight; return [Math.min(Math.max(mx + 30, 12), innerWidth - w - 12), Math.min(Math.max(my - h * .56, 12), innerHeight - h - 12)]; };
    function loop() {
      const k = RM ? 1 : .12, kv = RM ? 1 : .24, [tx, ty] = target(); x += (tx - x) * k; y += (ty - y) * k; vx += (mx - vx) * kv; vy += (my - vy) * kv;
      fr.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; vw.style.transform = `translate3d(${vx.toFixed(1)}px,${vy.toFixed(1)}px,0)`;
      raf = (act >= 0 || Math.abs(tx - x) > .5 || Math.abs(ty - y) > .5) ? requestAnimationFrame(loop) : 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    function show(row) {
      const i = links.indexOf(row); if (first) { [x, y] = target(); vx = mx; vy = my; first = false; }
      if (act !== i) { if (act >= 0) play(pvs[act], false); act = i; pvs.forEach((p, n) => { p.hidden = n !== i; }); fr.classList.add('show'); play(pvs[i], true); }
      $$('.row', list).forEach(r => r.classList.toggle('act', r === row)); list.classList.add('hot'); vw.classList.add('show'); kick();
    }
    function hide() { if (act >= 0) play(pvs[act], false); act = -1; list.classList.remove('hot'); $$('.row.act', list).forEach(r => r.classList.remove('act')); fr.classList.remove('show'); vw.classList.remove('show'); }
    const under = () => { if (mx < 0) return; const el = document.elementFromPoint(mx, my), r = el && el.closest && el.closest('a.row'); if (r) show(r); else if (act >= 0) hide(); };
    addEventListener('mousemove', kick, { passive: true });
    links.forEach(r => {
      r.addEventListener('mouseenter', () => show(r)); r.addEventListener('mouseleave', hide);
      r.addEventListener('focus', () => { if (!r.matches(':focus-visible')) return; const b = r.getBoundingClientRect(); mx = b.right - fr.offsetWidth - 80; my = b.top + b.height / 2; show(r); }); r.addEventListener('blur', hide);
    });
    addEventListener('scroll', under, { passive: true }); under();
  }

  // ---------- start: drawable once the type is in (or after a short wait), then tell the shell
  if (JUMP) root.classList.add('in');
  const fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('40px "Dark College"'), document.fonts.load('20px "Helvetica Punk"')]).catch(() => {}) : Promise.resolve();
  Promise.race([fonts, new Promise(r => setTimeout(r, 1500))]).then(() => {
    fit(); if (document.fonts) document.fonts.ready.then(fit);
    if (!JUMP) {
      const from = route.from || qs.get('from') || store.get(), was = from && links.find(a => a.dataset.go === from);
      if (was) { was.classList.add('was'); const b = was.getBoundingClientRect(); if (b.bottom > innerHeight || b.top < 0) scrollTo(0, scrollY + b.top - innerHeight * .4); }
    }
    if (B && B.ready) B.ready();
    if (JUMP) { if (route.hold) window.INDEX_ENTER = enter; else enter(); } else setTimeout(loadPreviews, 200);
  });
})();
