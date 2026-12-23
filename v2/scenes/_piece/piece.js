/* What every piece page shares: the bar at the top and the ending. A page includes, last in its body:
     <script src="../project/js/projects.js"></script>
     <script src="../_piece/piece.js" data-piece="/rovner-co/logo"></script>
   and gets the bar and the ending from the one list of projects. Nothing else is needed for a new piece.
   A page that already has a header with id "bar" keeps it: its a.bk is pointed at the project, the count is added to its right side (.r), and it hides and returns like the others.
   The ending goes at the end of the body, or inside an element with id "piece-end" if the page has one. */
(() => {
  const me = document.currentScript, path = me.dataset.piece, ALL = window.PROJECTS || [];
  const P = ALL.find(p => p.pieces.some(x => x.path === path)); if (!P) return;
  const i = P.pieces.findIndex(x => x.path === path), n = P.pieces.length, many = n > 1;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, esc = s => s.replace(/&/g, '&amp;');
  const up = many ? { href: '/' + P.slug, name: P.name } : { href: '/', name: 'All work' };   // a project with one piece has no page of its own yet
  const N = ALL[(ALL.indexOf(P) + 1) % ALL.length];
  const next = many ? { href: P.pieces[(i + 1) % n].path, name: P.pieces[(i + 1) % n].name, word: 'Next' } : N !== P ? { href: '/' + N.slug, name: N.name, word: 'Next project' } : null;

  // ---------- the bar
  let bar = document.getElementById('bar'); const own = !!bar;
  if (!bar) { bar = document.createElement('header'); bar.id = 'bar'; bar.className = 'pbar'; document.body.prepend(bar); }
  let bk = bar.querySelector('a.bk'); if (!bk) { bk = document.createElement('a'); bk.className = 'bk'; bar.prepend(bk); }
  bk.href = up.href; if (!own) bk.innerHTML = `<i class="pbk-a" aria-hidden="true"></i><span>${esc(up.name)}</span>`;
  else for (const t of bk.childNodes) if (t.nodeType === 3 && t.textContent.trim()) t.textContent = up.name;
  if (many) { const c = document.createElement('span'); c.className = 'pct'; c.textContent = `${i + 1} of ${n}`; c.setAttribute('aria-label', `Piece ${i + 1} of ${n}`); (bar.querySelector('.r') || bar).prepend(c); if (!own) bar.append(c); }

  // it leaves when you read down and returns when you turn back; never while something in it is open
  if (!RM) bar.style.transition = [getComputedStyle(bar).transition, 'transform .5s cubic-bezier(.16,1,.3,1)'].filter(t => t && !/^all 0s/.test(t)).join(',');
  let ly = scrollY;
  const hide = h => { bar.style.transform = h ? 'translateY(-102%)' : ''; };
  // a bar made here takes the colour of whatever is under it, so it never prints over the page
  const lum = c => { const m = c.match(/[\d.]+/g).map(Number); return (m[3] === undefined || m[3] > .9) ? (.2126 * m[0] + .7152 * m[1] + .0722 * m[2]) / 255 : -1; };
  function ground() {
    if (own) return; let el = document.elementsFromPoint(innerWidth / 2, bar.offsetHeight + 2).find(e => !bar.contains(e)), c = null;
    for (; el && el.nodeType === 1; el = el.parentElement) { const b = getComputedStyle(el).backgroundColor; if (lum(b) >= 0) { c = b; break; } }
    c = c || '#fff'; bar.style.backgroundColor = c; bar.style.color = (c === '#fff' ? 1 : lum(c)) > .45 ? 'var(--pc-dark)' : 'var(--pc-light)';
  }
  let raf = 0; const tick = () => { raf = 0; const y = scrollY; if (Math.abs(y - ly) > 5) { hide(y > ly && y > 120 && !bar.querySelector('[aria-expanded="true"]')); ly = y; } ground(); };
  const req = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); addEventListener('load', req); ground(); if (!own) setInterval(ground, 700);   // a page can change under a still bar (a door opening, a section turning dark)
  bar.addEventListener('focusin', () => hide(false));

  // ---------- the ending
  const end = document.createElement('footer'); end.className = 'pend';
  end.innerHTML = (next ? `<a class="pnx" href="${next.href}" aria-label="${next.word}: ${esc(next.name)}"><small>${next.word}<i aria-hidden="true"></i></small><b>${esc(next.name)}</b></a>` : '') +
    `<nav><a href="${up.href}">${esc(up.name)}</a><a href="mailto:reallyboringwork@gmail.com">reallyboringwork@gmail.com</a></nav>`;
  (document.getElementById('piece-end') || document.body).append(end);
  // the name is as large as the width allows
  const b = end.querySelector('.pnx b');
  function fit() { if (!b) return; b.style.fontSize = '100px'; const room = end.clientWidth - parseFloat(getComputedStyle(end).paddingLeft) * 2; b.style.fontSize = Math.min(innerWidth * .27, 340, room / b.offsetWidth * 100).toFixed(1) + 'px'; }
  fit(); addEventListener('resize', fit); if (document.fonts) document.fonts.ready.then(fit);

  // in the shell every link is the shell's; alone, the links are plain
  const B = window.BORING; if (B && B.go) for (const a of [bk, ...end.querySelectorAll('a[href^="/"]')]) a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); e.stopPropagation(); B.go(a.getAttribute('href')); });
})();
