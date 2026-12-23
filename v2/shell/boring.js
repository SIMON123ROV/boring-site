/* Boring: the site shell.
   Every Webflow page loads this one file. It takes over the window, reads the URL and shows the right piece: the title film,
   the index of the work, or one of the works. Each piece is self-contained, served from this repo through jsDelivr and
   shown in a full-bleed same-origin frame, so it keeps its own fonts, styling and interactions exactly as designed.
   The path: the film, one beat of the lightspeed jump, the list of projects, a project, its pieces. A returning visitor
   starts at the list. Moving about never reloads the page. Projects and pieces are real addresses; every other address goes
   to the list.

   What a page gets: window.BORING = { route, go(path), home(), replay(), next(), ready(), musicOn }.
     go('/')  the list, always (never the film); go('/rovner-co') the project; go('/rovner-co/logo') a piece.
     index    route.enter: 'jump' straight out of the jump (it starts from black; with route.hold it stays black until the shell
              calls its INDEX_ENTER() at the cut), otherwise absent. route.from: the project just left ('/rovner-co', '/cryo'),
              whether from its page or one of its pieces. replay() plays the film again; the logo (.lg) is wired to it here
              unless the index already makes it a link or a button.
     project  route.project: 'rovner-co'; route.name; route.from: the piece just left ('/rovner-co/logo'), or absent.
     a piece  route.project. Its link back is its own if #bar a.bk has a real address, otherwise the shell points it at the project.
     Everywhere route.page is the exact address just left. A page calls ready() when it can be drawn. */
(() => {
  if (window.__BORING_SHELL) return; window.__BORING_SHELL = 1;
  const me = document.currentScript;
  const BASE = ((me && me.dataset.base) || window.BORING_BASE || '').replace(/\/?$/, '/');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- the routes: the film, the list of projects, a project, its pieces; the list for everything else ---------- */
  // a project with `scene` has a page of its own; one without goes straight to its only piece (`to`)
  const PROJECT = {
    '/rovner-co': { scene: 'project', name: 'Rovner & Co' },
    '/cryo': { to: '/cryo/logo', name: 'CRYO' }
  };
  const WORK = {
    '/rovner-co/website': { scene: 'rovnerweb', title: 'Rovner & Co · Website — Boring' },
    '/rovner-co/alphabet': { scene: 'alphabet', title: 'Rovner & Co · Alphabet — Boring' },
    '/rovner-co/logo': { scene: 'logo', title: 'Rovner & Co · Logo — Boring' },
    '/cryo/logo': { scene: 'cryologo', title: 'CRYO · Logo — Boring' }
  };
  const INDEX = route => ({ path: '/', scene: 'index', route: route || {}, title: 'Boring' });
  const above = p => '/' + p.split('/')[1];                                     // '/rovner-co/logo' -> '/rovner-co'
  const parent = p => (PROJECT[above(p)] && PROJECT[above(p)].scene ? above(p) : '/');   // where a piece leads back to
  const seen = () => { try { return localStorage.getItem('boring-seen') === '1'; } catch (_) { return false; } };
  function resolve(path) {
    const [pp, qs] = String(path || '/').split('?'), p = pp.replace(/\/+$/, '').toLowerCase() || '/', pr = PROJECT[p];
    if (pr && pr.scene) return { path: p, scene: pr.scene, route: { project: p.slice(1), name: pr.name }, title: pr.name + ' — Boring' };
    if (pr) return resolve(pr.to);
    if (WORK[p]) return { path: p, route: { project: above(p).slice(1) }, ...WORK[p] };
    if (p === '/' && (new URLSearchParams(qs || '').has('intro') || !seen())) return { path: '/', scene: 'title', route: {}, title: 'Boring' };
    return INDEX();
  }

  /* ---------- the page: Webflow's body is kept, hidden; the shell draws everything ---------- */
  const css = `
html,body{margin:0!important;height:100%!important;overflow:hidden!important;background:#000!important}
body>*:not(.bz-root){display:none!important}
.bz-root{position:fixed;inset:0;z-index:2147483000;background:#000}
.bz-frame{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#000;opacity:0;transition:opacity var(--bz-fade,.4s) ease}
.bz-frame.on{opacity:1}
.bz-frame:not(.on){pointer-events:none}
.bz-jump{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:4;background:#000}
.bz-flash{position:absolute;inset:0;z-index:5;background:#fff;opacity:0;pointer-events:none}
.bz-load{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:6;margin:0;padding:12px;border:0;background:none;font:400 13px/1.2 "Helvetica Neue",Helvetica,Arial,sans-serif;color:#8a8a8a;opacity:0;pointer-events:none;transition:opacity .3s}
.bz-load.on{opacity:1}.bz-load.err{pointer-events:auto;cursor:pointer;color:#fff}
/* the film's player sits exactly where its maker put it, and goes at the jump */
.bz-score{position:absolute;z-index:3;left:max(12px,2vw);bottom:max(10px,2vh);width:300px;height:80px;border-radius:12px;overflow:hidden;opacity:0;transition:opacity 1.2s;pointer-events:none}
.bz-score.on{opacity:.8;pointer-events:auto}.bz-score.on:hover{opacity:1}
@media(max-width:600px){.bz-score{width:220px}}
@media(prefers-reduced-motion:reduce){.bz-frame{transition:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const root = document.createElement('div'); root.className = 'bz-root';
  root.innerHTML = '<div class="bz-flash"></div><button class="bz-load" type="button" tabindex="-1">Loading</button>';
  const loader = root.querySelector('.bz-load'), flash = root.querySelector('.bz-flash');
  const loading = on => { loader.classList.remove('err'); loader.textContent = 'Loading'; loader.tabIndex = -1; loader.onclick = null; loader.classList.toggle('on', on); };

  /* ---------- the score: Spotify's player, for the title film only. It is made when the film opens, stopped as the jump
     begins (or by Skip) and taken off the page there and then, so nothing is left that could start again. No other page
     has it, asks for it or loads it. Nothing here hosts or replaces the music. ---------- */
  const SCORE = (() => {
    const TRACK = 'spotify:track:3ZSf1TJZyRb0rnWYuUtdX4';
    let API = null, asking = false, run = null;   // run: this showing of the film
    function make(r) {
      if (r !== run || r.box) return; r.box = document.createElement('div'); r.box.className = 'bz-score'; r.box.setAttribute('aria-label', 'Music: Main Title, on Spotify'); r.box.appendChild(document.createElement('div')); root.appendChild(r.box);
      API.createController(r.box.firstElementChild, { uri: TRACK, width: '100%', height: 80 }, c => {
        if (r !== run) { try { c.destroy(); } catch (_) {} return; }   // the film was over before the player came
        r.c = c; c.addListener('playback_update', e => { if (r !== run) return; const d = (e && e.data) || {}; r.playing = !d.isPaused; if (r.playing && d.position > 0) r.box.classList.add('on'); for (const f of r.subs) { try { f(e); } catch (_) {} } });
        r.ok(c); });
    }
    const api = {
      open() {
        api.stop(); if (RM) return; const r = run = { subs: new Set(), asked: false }; r.ready = new Promise(ok => (r.ok = ok));
        if (API) return make(r); if (asking) return; asking = true;
        window.onSpotifyIframeApiReady = A => { API = A; if (run) make(run); };
        const sc = document.createElement('script'); sc.src = 'https://open.spotify.com/embed/iframe-api/v1'; sc.async = true; sc.onerror = () => { asking = false; sc.remove(); }; document.head.appendChild(sc);
      },
      play() { const r = run; if (!r || !r.c || r.asked) return; r.asked = true; try { r.c.seek(0); r.c.play(); } catch (_) {} },
      stop() { const r = run; if (!r) return; run = null; try { r.c && r.c.pause(); } catch (_) {} try { r.c && r.c.destroy(); } catch (_) {} r.box && r.box.remove(); },
      // what the film gets for a controller: play is the top of the track; pause is what its Skip calls, and ends the music for good
      film(S, fn) { const r = run; if (r) r.ready.then(() => { if (r !== run) return; try { fn({ createController: (el, o, cb) => cb({ play: api.play, pause: api.stop, seek() {}, resume() {}, togglePlay() {}, destroy() {}, loadUri() {},
        addListener: (ev, f) => { if (ev === 'playback_update') { r.subs.add(f); S.offs.push(() => r.subs.delete(f)); } } }) }); } catch (e) { console.warn(e); } }); },
      get playing() { return !!(run && run.playing); }, get here() { return !!run; }
    };
    window.BORING_MUSIC = api; return api;
  })();

  /* ---------- the pieces, in frames ---------- */
  const html = {};
  const fetchRetry = async (u, n = 4) => { for (let i = 0; ; i++) { const r = await fetch(u); if (r.ok || i >= n || (r.status !== 429 && r.status < 500)) return r; await wait(600 * (i + 1)); } };
  const getHTML = s => (html[s] ||= fetchRetry(BASE + 'scenes/' + s + '/index.html').then(r => { if (!r.ok) throw new Error(s + ' ' + r.status); return r.text(); }).catch(e => { delete html[s]; throw e; }));
  function prep(src, scene) {
    src = src.replace(/<(img|video)\b(?![^>]*\bcrossorigin)/gi, '<$1 crossorigin="anonymous"');
    const inj = `<base href="${BASE}scenes/${scene}/"><script>parent.BORING_INSTALL&&parent.BORING_INSTALL(window)<\/script>`;
    return /<head[^>]*>/i.test(src) ? src.replace(/<head[^>]*>/i, m => m + inj) : inj + src;
  }
  // the way back, in the page's own ink. A page that already has its own link back (a real address on #bar a.bk) keeps it, words
  // and all; an empty one is pointed at the project; the CRYO logo page, which has none, gets one as the second line of its header.
  function wayBack(win, path) {
    const d = win.document, bk = d.querySelector('#bar a.bk'), bar = d.querySelector('header.bar'), up = parent(path), word = up === '/' ? 'All work' : PROJECT[up].name;
    if (bk) { if (!/^#/.test(bk.getAttribute('href') || '#')) return null; bk.setAttribute('href', up); for (const n of bk.childNodes) if (n.nodeType === 3 && n.textContent.trim()) n.textContent = word; return bk; }
    if (!bar) return null; const a = d.createElement('a'); a.href = up; a.textContent = '\u2190 ' + word; a.className = 'b-ix';
    const c = d.createElement('style'); c.textContent = '.b-ix{position:absolute;left:var(--m);top:28px;background:linear-gradient(currentColor,currentColor) 0 100%/0 1px no-repeat;transition:background-size .3s}.b-ix::after{content:"";position:absolute;inset:-2px -14px -14px -14px}.b-ix:hover,.b-ix:focus-visible{background-size:100% 1px}'; d.head.appendChild(c); bar.appendChild(a); return a;
  }
  // what every piece gets: window.BORING, and the few fixes a page needs to live in a frame on another origin
  window.BORING_INSTALL = win => {
    const f = [...root.querySelectorAll('iframe')].find(x => x.contentWindow === win); if (!f) return;
    const S = f._bz, d = win.document;
    // images and video from the CDN must be CORS-clean, or the pieces that draw them into WebGL/canvas fail
    const CDN = /^https:\/\/cdn\.jsdelivr\.net\//;
    for (const P of [win.HTMLImageElement.prototype, win.HTMLMediaElement.prototype]) {
      const o = Object.getOwnPropertyDescriptor(P, 'src'); if (!o || !o.set) continue;
      Object.defineProperty(P, 'src', { configurable: true, enumerable: o.enumerable, get() { return o.get.call(this); }, set(v) {
        try { if (!this.hasAttribute('crossorigin') && CDN.test(new URL(v, d.baseURI).href)) this.crossOrigin = 'anonymous'; } catch (_) {}
        o.set.call(this, v); } });
    }
    // a frame's URL can't change; pieces that write #section into the address bar just skip it
    for (const k of ['pushState', 'replaceState']) { const o = win.history[k].bind(win.history); win.history[k] = (...a) => { try { return o(...a); } catch (_) {} }; }
    if (S.scene === 'title') {   // the film's own Spotify call is answered with the shell's embed; its Skip goes past the jump too
      Object.defineProperty(win, 'onSpotifyIframeApiReady', { configurable: true, get: () => () => {}, set: fn => SCORE.film(S, fn) });
      win.addEventListener('click', e => { if (e.target.closest && e.target.closest('#skipb')) { S.skipped = true; SCORE.stop(); } }, true);
      win.addEventListener('keydown', e => { if (e.key === 'Escape' && !d.getElementById('start')) { S.skipped = true; SCORE.stop(); } }, true);
    }
    if (S.scene === 'index') {
      d.addEventListener('DOMContentLoaded', () => {
        const lg = d.querySelector('.lg'); if (!lg || lg.closest('a,button') || lg.querySelector('a,button')) return;
        lg.setAttribute('role', 'button'); lg.tabIndex = 0; lg.setAttribute('aria-label', 'Boring. Play the intro again'); lg.style.cursor = 'pointer';
        lg.addEventListener('click', () => replay()); lg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); replay(); } });
      });
    }
    if (S.work) d.addEventListener('DOMContentLoaded', () => { const a = wayBack(win, S.path); if (a) a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); e.stopPropagation(); go(parent(S.path)); }, true); });
    // in-page links (#section) scroll inside the piece instead of loading the CDN file; outside links open a tab
    win.addEventListener('click', e => {
      if (e.defaultPrevented) return; const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      const h = a.getAttribute('href');
      if (h.startsWith('#')) { e.preventDefault(); const el = h.length > 1 && d.getElementById(decodeURIComponent(h.slice(1))); if (el) el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); else if (h === '#' || h === '#top') win.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); return; }
      if (/^https?:/i.test(h) && !a.target) { e.preventDefault(); window.open(h, '_blank', 'noopener'); }
      else if (h[0] === '/') { e.preventDefault(); if (e.metaKey || e.ctrlKey || e.shiftKey) window.open(h, '_blank'); else go(h); }
    });
    win.BORING = { route: S.route || {}, go, home, replay, next: () => next(S), ready: () => S.ready(), musicOn: !RM };
  };
  let cur = null, navId = 0, curRes = null;
  function closeFrame(f) { if (!f) return; for (const o of (f._bz && f._bz.offs) || []) { try { o(); } catch (_) {} } f.remove(); }
  async function openScene(res, id, behind) {   // behind: made out of sight, during the jump
    const slow = behind ? 0 : setTimeout(() => { if (id === navId) loading(true); }, 600);
    try {
      const src = await getHTML(res.scene); if (id !== navId) return null;
      const f = document.createElement('iframe'); f.className = 'bz-frame'; f.title = res.scene; f.setAttribute('allow', 'autoplay; fullscreen; encrypted-media');
      let ok; const ready = new Promise(r => (ok = r));
      f._bz = { scene: res.scene, route: res.route, work: !!WORK[res.path], path: res.path, offs: [], ready: () => ok() }; f._wait = true;
      if (!behind) f.addEventListener('load', () => setTimeout(ok, 120), { once: true });
      f.srcdoc = prep(src, res.scene); root.prepend(f);
      await Promise.race([ready, wait(20000)]);
      if (id !== navId) { closeFrame(f); return null; }
      return f;
    } finally { clearTimeout(slow); if (id === navId) loading(false); }
  }
  // put a new frame on screen, by a short dissolve
  async function swap(f, ms) {
    const old = cur; cur = f; f._wait = false; if (RM) ms = 0; f.style.setProperty('--bz-fade', ms + 'ms');
    f.style.zIndex = 1; if (old) old.style.zIndex = 0; void f.offsetWidth; f.classList.add('on');
    try { f.contentWindow.focus(); } catch (_) {}
    await wait(ms + 50); if (old && old !== cur) closeFrame(old);
    for (const x of root.querySelectorAll('iframe.bz-frame')) if (x !== cur && !x._wait) closeFrame(x);   // a frame that slipped past an interrupted change
  }
  async function show(res, ms = 400) {
    endJump(); if (res.scene === 'title') { SCORE.open(); readyJump(); } else SCORE.stop();
    const id = ++navId; curRes = res; document.title = res.title;
    let f; try { f = await openScene(res, id); } catch (e) {
      console.warn(e); if (id !== navId) return; loader.textContent = 'This did not load. Try again'; loader.classList.add('on', 'err'); loader.tabIndex = 0; loader.onclick = () => { loading(false); show(res, ms); }; return; }
    if (!f) return; await swap(f, ms); prefetch(res);
  }

  /* ---------- the end of the film: the jump, then the index ---------- */
  let J = null, jumpIn = null, hush = null, jumpMod = null;
  function readyJump() {   // loaded and compiled while the film's start screen is up
    if (RM || J || jumpIn) return; jumpIn = import(BASE + 'shell/jump.js').then(m => { jumpMod = m; J = m.create(); return J.warmed; }).catch(e => { console.warn('jump', e); J = null; }).finally(() => { jumpIn = null; });
  }
  function endJump() { flash.style.opacity = 0; if (hush) { hush(); hush = null; } if (J && J.on) { J.dispose(); J = null; } }
  function next(S) {
    if (!cur || !S || S !== cur._bz || S.scene !== 'title' || S.over) return; S.over = true; SCORE.stop();
    try { localStorage.setItem('boring-seen', '1'); } catch (_) {} history.replaceState({ bz: 1, index: 1 }, '', '/');
    if (S.skipped || RM || !J || !J.ok) return show(INDEX(), 500);
    jump();
  }
  async function jump() {
    const id = ++navId, j = J, T = j.T, film = cur, res = INDEX({ enter: 'jump', hold: true }); curRes = res; document.title = res.title;
    let stars = null; try { stars = film.contentWindow.__starList; } catch (_) {}
    j.on = true; j.mount(root, stars); j.draw('pre', 0);
    try { hush = jumpMod.sound(); } catch (_) {}
    let page = null, up = false, out = 0; const t0 = performance.now(), snap = T.in + T.tun;
    await new Promise(end => {
      (function step(now) {
        if (id !== navId || !j.ok) return end();
        const t = Math.max(0, (now - t0) / 1000);
        if (!page && t >= T.in + 0.04) {   // the index is made in the white of the snap, where nobody can see a frame go missing
          page = openScene(res, id, true).catch(e => { console.warn(e); return null; }); page.then(() => { up = true; }); }
        if (!out && t >= snap + T.ride && (up || t > 6)) out = now;
        if (out) { const o = (now - out) / 1000; j.draw('out', o); flash.style.opacity = j.pale(o); if (o > T.out + T.dark) return end(); }
        else { j.draw(t < snap ? 'in' : 'ride', t); flash.style.opacity = j.white(t); }
        requestAnimationFrame(step);
      })(t0);
    });
    const f = page && await page; if (id !== navId) return; hush = null;   // black now; its sound has run its course
    if (!f) return show(INDEX(), 300);   // no graphics card after all, or the index did not come: it is simply opened
    swap(f, 0); endJump(); const w = f.contentWindow; if (w.INDEX_ENTER) w.INDEX_ENTER(); prefetch(res);
  }

  /* ---------- moving about ---------- */
  // route.from, for the page being opened: on the list, the project just left; on a project, the piece just left. route.page is always the exact address
  const came = to => { const p = curRes && (WORK[curRes.path] || PROJECT[curRes.path]) ? curRes.path : undefined; return p ? { from: to.scene === 'index' ? above(p) : p, page: p } : {}; };
  const arrive = res => { if (res.scene !== 'title') res.route = { ...res.route, ...came(res) }; return res; };
  function go(path) {
    const p = String(path || '/'); if (/^\/?$/.test(p)) return home();          // '/' from inside the site is the list, never the film
    const res = resolve(p); if (res.scene === 'title') return replay(); if (res.scene === 'index') return home();
    if (curRes && curRes.path === res.path) return; arrive(res); history.pushState({ bz: 1 }, '', res.path); return show(res);
  }
  function home() { if (curRes && curRes.scene === 'index') return; const r = arrive(INDEX()); history.pushState({ bz: 1, index: 1 }, '', '/'); return show(r); }
  function replay() { history.pushState({ bz: 1 }, '', '/?intro=1'); return show(resolve('/?intro=1')); }
  addEventListener('popstate', e => { const r = e.state && e.state.index ? INDEX() : resolve(location.pathname + location.search); show(arrive(r)); });

  // fetch early what a visitor is likely to open next
  const warmed = new Set(), warm = u => { if (warmed.has(u)) return; warmed.add(u); fetch(u).catch(() => {}); };
  function prefetch(res) {
    const later = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 1500));
    later(() => {
      if (res.scene === 'title') getHTML('index').then(t => { for (const m of t.matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g)) warm(BASE + 'scenes/index/' + m[1]); }).catch(() => {});
      else if (res.scene === 'index') for (const w of [...Object.values(PROJECT).filter(x => x.scene), ...Object.values(WORK)]) getHTML(w.scene).catch(() => {});
      else getHTML('index').catch(() => {});
    });
  }

  /* ---------- start ---------- */
  const start = () => {
    if (!root.isConnected) document.body.appendChild(root); const res = resolve(location.pathname + location.search);
    if (res.scene === 'index') history.replaceState({ bz: 1, index: 1 }, '', '/'); else if (res.scene !== 'title' && res.path !== location.pathname.replace(/\/+$/, '')) history.replaceState({ bz: 1 }, '', res.path); else if (!history.state) history.replaceState({ bz: 1 }, '');
    show(res, 300);
  };
  if (!BASE || BASE === '/') { console.error('Boring shell: no data-base'); return; }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
