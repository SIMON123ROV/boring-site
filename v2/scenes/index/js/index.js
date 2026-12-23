/* Boring: the index, the first screen after the intro.
   To add a piece of work, add one entry to WORK. Numbering, sizing, the hover preview and the phone slot follow from it.
     client  shown in the same big type, quieter     piece  the work itself
     note    a few factual words                     path   the route (BORING.go, or a plain link without the shell)
     pv      a preview built below ('a' alphabet, 'r' Rovner logo, 'c' CRYO logo, 'b' brand, 'h' Rovner website), or an image path such as 'img/site.webp' */
const WORK = [
  { client: 'Rovner & Co', piece: 'Website', note: 'Desktop and phone', path: '/rovner-co/website', pv: 'h' },
  { client: 'Rovner & Co', piece: 'Alphabet', note: 'Illustrated initials', path: '/rovner-co/alphabet', pv: 'a' },
  { client: 'Rovner & Co', piece: 'Logo', note: 'Wordmark, rule, diamond', path: '/rovner-co/logo', pv: 'r' },
  { client: 'CRYO', piece: 'Logo', note: 'Wordmark', path: '/cryo/logo', pv: 'c' }
];
const SITE = 'https://boring-b399be.webflow.io';

/* In the shell (window.BORING): BORING.route.enter === 'jump' starts from black and sets the lines in, about a second; anything else, the list is simply there.
   BORING.route.hold: with 'jump', stay black until the shell calls INDEX_ENTER() on this window (for a frame opened ahead of the cut).
   BORING.route.from (a path such as '/cryo/logo'), or the last line opened in this tab, marks the line you came back from. */
(() => {
  const B = window.BORING || null, route = (B && B.route) || {};
  const qs = new URLSearchParams(location.search);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  document.documentElement.classList.toggle('touch', !FINE);
  const root = document.documentElement, list = $('#list'), esc = s => s.replace(/&/g, '&amp;'), known = k => k.length === 1;
  list.innerHTML = WORK.map((w, i) => `<a class="row" href="${SITE + w.path}" data-go="${w.path}" data-pv="${w.pv}"><span class="sm"><span class="no">${String(i + 1).padStart(2, '0')}</span><span>${esc(w.note)}</span><span class="go" aria-hidden="true">&rarr;</span></span><span class="t"><span class="m"><span><span class="cl">${esc(w.client)} </span><span class="pc">${esc(w.piece)}</span></span></span></span><span class="inl g-${known(w.pv) ? w.pv : 'img'}" aria-hidden="true"></span></a>`).join('');
  const links = $$('a.row', list);

  // ---------- type size: as large as the longest line allows, and on a desktop no taller than one screen
  function fit() {
    const phone = matchMedia('(max-width:720px)').matches, cs = getComputedStyle(list), room = list.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    root.style.setProperty('--fs', '100px');
    const em = Math.max(...links.map(a => phone ? Math.max($('.cl', a).firstChild ? textW($('.cl', a)) : 0, textW($('.pc', a))) : $('.t', a).offsetWidth + 11)) / 100;
    let fs = room / em; const set = () => root.style.setProperty('--fs', fs.toFixed(2) + 'px'); set();
    if (!phone && FINE) for (let i = 0; i < 60 && fs > 44 && document.body.scrollHeight > innerHeight; i++) { fs *= .975; set(); }
  }
  const textW = el => { const g = document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect().width; };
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
  const FREE = ['a', 'h'];   // previews that float on the page itself, without a card
  const timers = new WeakMap();
  function play(pv, on) {
    if (!pv) return;
    if (on) { pv.classList.remove('on'); void pv.offsetWidth; pv.classList.add('on'); } else pv.classList.remove('on');
    if (pv.classList.contains('pv-a')) { clearInterval(timers.get(pv)); if (on && !RM) { const im = $$('img', pv); let k = Math.max(0, im.findIndex(e => e.classList.contains('cur'))); timers.set(pv, setInterval(() => { im[k].classList.remove('cur'); k = (k + 1) % im.length; im[k].classList.add('cur'); }, 430)); } }
    if (pv.classList.contains('pv-b')) { const l = $('.lab', pv); if (l.offsetWidth) pv.style.setProperty('--pan', -(l.offsetWidth - pv.clientWidth * .94) + 'px'); }
  }
  function build(P) {
    const W = 76.58, H = 8.29, g = .0444 * W, t = W / 180, ds = .0333 * W, dg = .0444 * W, y = H + g, half = ds * Math.SQRT1_2;
    const PV = {
      // the site's own hero: the tower lights floor by floor, then she winks
      h: () => `<div class="pv pv-h"><span><img src="img/website.webp" alt=""><i class="li">${[[65.7, 100], [49.1, 65.7], [29.1, 49.1], [5.1, 29.1], [0, 5.1]].map(([t, b], i) => `<b style="--i:${i};clip-path:inset(${t}% 0 ${100 - b}% 0);background:linear-gradient(to top,rgba(255,214,150,.66) ${100 - b}%,rgba(255,214,150,0) ${(100 - b + .85 * (b - t)).toFixed(1)}%)"></b>`).join('')}</i><img class="wk" src="img/website-wink.webp" alt=""></span></div>`,
      a: () => `<div class="pv pv-a">${P.initials.map((u, i) => `<img src="${u}" alt="" decoding="async"${i ? '' : ' class="cur"'}>`).join('')}</div>`,
      r: () => `<div class="pv pv-r"><svg viewBox="0 0 ${W} ${(y + half).toFixed(3)}">${P.rovner.split('|').map((d, i) => d[0] === '*' ? `<path class="a gl" style="--i:${i}" d="${d.slice(1)}"/>` : `<path class="k gl" style="--i:${i}" d="${d}"/>`).join('')}<rect class="rl ll" x="0" y="${y - t / 2}" width="${W / 2 - dg}" height="${t}"/><rect class="rl lr" x="${W / 2 + dg}" y="${y - t / 2}" width="${W / 2 - dg}" height="${t}"/><g transform="rotate(45 ${W / 2} ${y})"><rect class="rl dm" x="${W / 2 - ds / 2}" y="${y - ds / 2}" width="${ds}" height="${ds}"/></g></svg></div>`,
      c: () => `<div class="pv pv-c"><img src="img/cryo-logo.svg" alt=""></div>`,
      b: () => `<div class="pv pv-b"><img class="lab" src="img/label.webp" alt="" decoding="async"><div class="ch">${['#000', '#fff', '#FFDD00', '#FD0000'].map((c, i) => `<i style="background:${c};--i:${i}"></i>`).join('')}</div></div>`
    };
    const make = k => PV[k] ? PV[k]() : `<div class="pv pv-img"><img src="${k}" alt="" decoding="async"></div>`;
    if (FINE) { const cards = links.filter(a => !FREE.includes(a.dataset.pv)), free = links.filter(a => FREE.includes(a.dataset.pv));
      $('#reel').innerHTML = cards.map((a, i) => make(a.dataset.pv).replace('class="pv ', `style="top:${i * 100}%" class="pv `)).join(''); $('#free').innerHTML = free.map(a => make(a.dataset.pv)).join(''); follow(cards, free); }
    else {
      links.forEach(a => { $('.inl', a).innerHTML = make(a.dataset.pv); });
      const io = new IntersectionObserver(es => es.forEach(e => { const pv = $('.pv', e.target); play(pv, e.isIntersecting); }), { threshold: .15 });
      $$('.inl', list).forEach(el => io.observe(el));
    }
  }

  // ---------- desktop: the preview follows the cursor
  let mx = -1, my = -1;
  if (FINE) addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
  function follow(cards, free) {
    const fl = $('#fl'), fr = $('#fr'), vw = $('#vw'), reel = $('#reel'), cs = $$('.pv', reel), fs = $$('.pv', fr);
    const slides = links.map(a => cs[cards.indexOf(a)] || fs[free.indexOf(a)]), box = [{ el: fl, gap: 56, x: 0, y: 0 }, { el: fr, gap: 30, x: 0, y: 0 }];
    let vx = 0, vy = 0, act = -1, raf = 0, first = true;
    const target = b => { const w = b.el.offsetWidth, h = b.el.offsetHeight; return [Math.min(Math.max(mx + b.gap, 12), innerWidth - w - 12), Math.min(Math.max(my - h * .56, 12), innerHeight - h - 12)]; };
    function loop() {
      const k = RM ? 1 : .12, kv = RM ? 1 : .24; let far = false;
      for (const b of box) { const [tx, ty] = target(b); b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; far = far || Math.abs(tx - b.x) > .5 || Math.abs(ty - b.y) > .5; b.el.style.transform = `translate3d(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px,0)`; }
      vx += (mx - vx) * kv; vy += (my - vy) * kv;
      vw.style.transform = `translate3d(${vx.toFixed(1)}px,${vy.toFixed(1)}px,0)`;
      raf = (act >= 0 || far) ? requestAnimationFrame(loop) : 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    function show(row) {
      const i = links.indexOf(row); if (first) { for (const b of box) [b.x, b.y] = target(b); vx = mx; vy = my; first = false; }
      if (act !== i) { if (act >= 0) play(slides[act], false); act = i; const c = cards.indexOf(row);
        if (c >= 0) { const fresh = !fl.classList.contains('show'); if (fresh) reel.style.transition = 'none'; reel.style.transform = `translateY(${-c * 100}%)`; if (fresh) { void reel.offsetWidth; reel.style.transition = ''; } }
        else fs.forEach(f => { f.hidden = f !== slides[i]; });
        fl.classList.toggle('show', c >= 0); fr.classList.toggle('show', c < 0); play(slides[i], true); }
      $$('.row', list).forEach(r => r.classList.toggle('act', r === row)); list.classList.add('hot'); vw.classList.add('show'); kick();
    }
    function hide() { if (act >= 0) play(slides[act], false); act = -1; list.classList.remove('hot'); $$('.row.act', list).forEach(r => r.classList.remove('act')); fl.classList.remove('show'); fr.classList.remove('show'); vw.classList.remove('show'); }
    const under = () => { if (mx < 0) return; const el = document.elementFromPoint(mx, my), r = el && el.closest && el.closest('a.row'); if (r) show(r); else if (act >= 0) hide(); };
    addEventListener('mousemove', kick, { passive: true });
    links.forEach(r => {
      r.addEventListener('mouseenter', () => show(r)); r.addEventListener('mouseleave', hide);
      r.addEventListener('focus', () => { if (!r.matches(':focus-visible')) return; const b = r.getBoundingClientRect(); mx = b.right - fl.offsetWidth - 80; my = b.top + b.height / 2; show(r); }); r.addEventListener('blur', hide);
    });
    addEventListener('scroll', under, { passive: true }); under();
  }

  // ---------- start: drawable once the type is in (or after a short wait), then tell the shell
  if (JUMP) root.classList.add('in');
  const fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('900 40px "neue-haas-grotesk-display"'), document.fonts.load('400 13px "news-gothic-std"')]).catch(() => {}) : Promise.resolve();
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
