/* A project page. Shell: BORING.route.project (the slug), route.name, route.from (the piece just left: the page opens at that piece's screen).
   Standing alone: index.html?p=rovner-co&from=/rovner-co/logo. What it shows comes from projects.js. */
(() => {
  const B = window.BORING || null, route = (B && B.route) || {}, qs = new URLSearchParams(location.search), ALL = window.PROJECTS;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, PH = matchMedia('(max-width:720px)');
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], esc = s => s.replace(/&/g, '&amp;');
  const root = document.documentElement, main = $('#top'), slug = route.project || qs.get('p') || ALL[0].slug, P = ALL.find(p => p.slug === slug) || ALL[0];
  root.classList.add(P.look); document.title = P.name + ' — Boring';
  if (P.look === 'plain') { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://use.typekit.net/agk7yrf.css'; document.head.append(l); }

  // ---------- the openers
  const FL = [[65.7, 100], [49.1, 65.7], [29.1, 49.1], [5.1, 29.1], [0, 5.1]], WEB = '../rovnerweb/img/', AB = '../alphabet/img/';
  const OPEN = {
    woman: x => `<span class="her"><img src="${WEB}hero.webp" width="1000" height="1620" alt=""><span class="fl">${FL.map(([a, b], i) => `<i style="--i:${i};clip-path:inset(${a}% 0 ${100 - b}% 0);background:linear-gradient(to top,rgba(255,214,150,.66) ${100 - b}%,rgba(255,214,150,0) ${(100 - b + .85 * (b - a)).toFixed(1)}%)"></i>`).join('')}</span><img class="wk" src="${WEB}hero-wink.webp" width="1000" height="1620" alt="" decoding="async"></span>`,
    initials: x => `<span class="sp" aria-hidden="true">${[...x.name.toUpperCase()].map(c => `<div data-l="${c}"></div>`).join('')}</span>`,
    mark: () => {
      const W = 76.58, H = 8.29, g = .0444 * W, t = W / 180, ds = .0333 * W, dg = .0444 * W, y = H + g, half = ds * Math.SQRT1_2;
      return `<svg class="mk" viewBox="0 0 ${W} ${(y + half).toFixed(3)}" aria-hidden="true"><defs><clipPath id="ck"><rect x="-1" y="-.5" width="${W + 2}" height="${H + .6}"/></clipPath></defs><g clip-path="url(#ck)">${window.MARK.split('|').map((d, i) => d[0] === '*' ? `<path class="a gl" style="--i:${i}" d="${d.slice(1)}"/>` : `<path class="k gl" style="--i:${i}" d="${d}"/>`).join('')}</g><rect class="rl ll" x="0" y="${y - t / 2}" width="${W / 2 - dg}" height="${t}"/><rect class="rl lr" x="${W / 2 + dg}" y="${y - t / 2}" width="${W / 2 - dg}" height="${t}"/><g transform="rotate(45 ${W / 2} ${y})"><rect class="rl dm" x="${W / 2 - ds / 2}" y="${y - ds / 2}" width="${ds}" height="${ds}"/></g></svg>`;
    },
    logo: () => `<img class="lgo" src="img/${P.logo}" alt="">`
  };
  main.innerHTML = `<h1 class="vh">${esc(P.name)}</h1>` + P.pieces.map(x => { const k = OPEN[x.open] ? x.open : 'image';
    return `<a class="pc o-${k}" href="${x.path}">${OPEN[k] ? OPEN[k](x) : `<img src="${x.open}" alt="" loading="lazy">`}<h2 class="${k === 'initials' ? 'vh' : 'nm'}">${esc(x.name)}</h2><span class="go" aria-hidden="true"></span></a>`; }).join('');
  main.querySelector('h1').remove(); document.body.insertAdjacentHTML('afterbegin', `<h1 class="vh">${esc(P.name)}</h1>`);

  // ---------- the end: the next project, the way home, the address
  const N = ALL[(ALL.indexOf(P) + 1) % ALL.length];
  $('#end').innerHTML = (N !== P ? `<p>Next</p><a class="nx" href="/${N.slug}" aria-label="Next project: ${esc(N.name)}">${N.logo ? `<img src="img/${N.logo}" alt="">` : `<b>${esc(N.name)}</b>`}</a>` : '') + '<div class="rl" aria-hidden="true"><i></i><b></b><i></i></div><nav><a href="/">All work</a><a href="mailto:reallyboringwork@gmail.com">reallyboringwork@gmail.com</a></nav>';

  // ---------- links go through the shell when there is one
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="/"]'); if (!a || !B || !B.go || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); B.go(a.getAttribute('href')); });

  // ---------- the alphabet's letters: every red letter the same height, on one line, whatever its company is doing
  const cells = $$('.sp div').map((el, i) => ({ el, L: window.INITIALS[el.dataset.l], k: 0 })), used = {};
  cells.forEach(c => { const n = used[c.el.dataset.l] = (used[c.el.dataset.l] ?? -1) + 1; c.k = n; });
  const START = { A: ['testimonial-initial-A', 'dropcap-mobile-home'], L: ['initial-liquor'], P: ['initial-payment'], H: ['initial-health'], B: ['initial-boat'], E: ['initial-epli'], T: ['testimonial-initial-T'] };
  cells.forEach(c => { const f = START[c.el.dataset.l][c.k], j = c.L.findIndex(v => v[0] === f); c.k = j < 0 ? 0 : j; });
  function place(c, im) {
    const [, t, b, l, r, ar] = c.L[im.dataset.k], w = c.el.clientWidth, h = c.el.clientHeight; if (!w) return;
    // the letter's height: a little over half of the cell, less if the cell is narrow
    const cap = Math.min(h * .6, w * (PH.matches ? .78 : .74)), ih = cap / (b - t), iw = ih * ar, base = h * .885;
    im.style.height = ih + 'px'; im.style.width = iw + 'px'; im.style.top = (base - b * ih) + 'px'; im.style.left = (w / 2 - (l + r) / 2 * iw) + 'px';
  }
  function add(c, k) { const im = new Image(); im.alt = ''; im.decoding = 'async'; im.dataset.k = k; im.src = AB + c.L[k][0] + '.webp'; place(c, im); return im; }
  cells.forEach(c => { c.im = add(c, c.k); c.el.append(c.im); });
  addEventListener('resize', () => cells.forEach(c => $$('img', c.el).forEach(im => place(c, im))));
  let turn = 0, tm = 0;
  function change() {   // one letter at a time; never the same drawing twice on the screen
    const order = [1, 4, 6, 0, 2, 5, 3], c = cells[order[turn++ % order.length]]; if (!c) return;
    let k = c.k; for (let i = 0; i < c.L.length; i++) { k = (k + 1) % c.L.length; if (!cells.some(o => o !== c && o.L === c.L && o.k === k)) break; } if (k === c.k) return;
    const im = add(c, k), old = c.im; c.k = k; c.im = im; im.className = 'out';
    (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { c.el.append(im); void im.offsetWidth; im.classList.remove('out'); old.classList.add('out'); setTimeout(() => old.remove(), 320); });
  }

  // ---------- each screen is alive only while it is on screen
  const her = $('.her'); let ht = 0; const light = () => { if (!her || RM) return; her.classList.remove('lit'); void her.offsetWidth; her.classList.add('lit'); };
  const io = new IntersectionObserver(es => es.forEach(e => {
    const s = e.target, on = e.isIntersecting; s.classList.toggle('on', on);
    if (s.matches('.o-woman')) { clearInterval(ht); if (on) { setTimeout(light, 350); if (!RM) ht = setInterval(() => { her.classList.remove('lit'); setTimeout(light, 1100); }, 7600); } }
    if (s.matches('.o-initials')) { clearInterval(tm); if (on && !RM) tm = setInterval(change, 950); }
  }), { threshold: .3 });
  $$('.pc').forEach(s => io.observe(s));

  // the link home goes away while you read down, and comes back when you turn round
  const bar = $('#bar'); let ly = 0; addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - ly) < 6) return; bar.classList.toggle('off', y > ly && y > innerHeight * .4); ly = y; }, { passive: true });

  // ---------- start: at the piece just left, or at the top
  const from = route.from || qs.get('from'), at = from && $$('.pc').find(a => a.getAttribute('href') === from);
  if ('scrollRestoration' in history) try { history.scrollRestoration = 'manual'; } catch (_) {}
  const land = () => { if (at) scrollTo({ top: at.offsetTop, behavior: 'instant' }); }; land();
  const pic = $('img', at || main), ok = [document.fonts ? document.fonts.load('400 40px "GFS Didot"').catch(() => {}) : 0, pic && pic.decode ? pic.decode().catch(() => {}) : 0];
  Promise.race([Promise.all(ok), new Promise(r => setTimeout(r, 1500))]).then(() => { land(); if (B && B.ready) B.ready(); });
})();
