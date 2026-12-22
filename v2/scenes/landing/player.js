/* Boring — the landing shot. Plays one site's landing full screen, holds on its sharp last frame, then says "landed".
   Site comes from the shell's route (BORING.route.cat: LOGO, 3D, WEB, BRAND), or ?site=logo for a direct preview.
   Media per site in ./<site>/: landing.mp4 (the clip), poster.jpg (first frame), last.jpg (the held frame), plate.jpg.
   When it is over it does three things, in this order:
     1. window "landed" CustomEvent, detail { site, skipped }
     2. parent.postMessage({ bz: 'landed', site, skipped }, '*')      (same shape as the shell's own { bz: 'arrived' })
     3. BORING.next()   unless the route says { hold: true } or the URL has ?hold
   To swap the stepped clip for a finished video take, replace <site>/landing.mp4 (and poster/last if the frames change). */
(() => {
  const SITES = {
    logo:  { name: 'the approach beacon',   focus: 33 },   // focus: where the ship sits across the frame (%), kept in view on a phone
    '3d':  { name: 'the shield generator',  focus: 40 },
    web:   { name: 'the relay bunker',      focus: 32 },
    brand: { name: 'the supply depot',      focus: 33 }
  };
  const B = window.BORING, R = (B && B.route) || {}, Q = new URLSearchParams(location.search);
  const slug = s => String(s || '').toLowerCase().replace(/\s+/g, '-');
  let site = slug(window.LANDING_SITE || Q.get('site') || R.site || R.cat || 'logo'); if (!SITES[site]) site = 'logo';
  const S = SITES[site];
  const root = new URL(window.LANDING_ROOT || './', document.baseURI).href + site + '/';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hold = !!R.hold || Q.has('hold');
  const HOLD_MS = 500;          // on the last frame before handing off
  const STILL_MS = 1400;        // reduced motion or a clip that will not play: the last frame, held

  const css = document.createElement('style');
  css.textContent = `html,body{margin:0;height:100%;background:#000;overflow:hidden}
.ld{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;object-position:${S.focus}% 50%;display:block;background:#000}
.ld-last{opacity:0;transition:opacity .25s linear}.ld-last.on{opacity:1}
.ld-skip{position:fixed;right:clamp(12px,2vw,24px);bottom:clamp(14px,3vh,28px);min-height:44px;padding:0 16px;background:rgba(14,13,12,.6);border:1px solid #57524a;color:#ece7dc;font:700 14px "Courier Prime",ui-monospace,Menlo,monospace;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.ld-skip:hover{border-color:#ece7dc}.ld-skip:focus-visible{outline:3px solid #e9c46a;outline-offset:2px}`;
  document.head.appendChild(css);

  const v = document.createElement('video'); v.className = 'ld'; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.poster = root + 'poster.jpg'; v.setAttribute('aria-label', 'The lander settles onto the ice beside ' + S.name);
  const last = new Image(); last.className = 'ld ld-last'; last.alt = ''; last.crossOrigin = 'anonymous'; last.src = root + 'last.jpg';
  const skip = document.createElement('button'); skip.className = 'ld-skip'; skip.type = 'button'; skip.textContent = 'Skip';
  document.body.append(v, last, skip);

  let done = false, timer = 0;
  function landed(skipped) {
    if (done) return; done = true; clearTimeout(timer); skip.remove();
    const d = { site, skipped: !!skipped };
    try { window.dispatchEvent(new CustomEvent('landed', { detail: d })); } catch (_) {}
    try { if (parent && parent !== window) parent.postMessage({ bz: 'landed', ...d }, '*'); } catch (_) {}
    if (B && !hold) B.next();
  }
  function still(ms) { last.classList.add('on'); try { v.pause(); } catch (_) {} timer = setTimeout(() => landed(false), ms); }
  function finish() { last.classList.add('on'); timer = setTimeout(() => landed(false), HOLD_MS); }
  skip.addEventListener('click', () => { last.classList.add('on'); try { v.pause(); } catch (_) {} landed(true); });
  addEventListener('keydown', e => { if (e.key === 'Escape') skip.click(); });
  window.LANDING = { site, replay() { done = false; last.classList.remove('on'); v.currentTime = 0; v.play().catch(() => still(STILL_MS)); } };

  const ready = () => { if (B) B.ready(); };
  if (RM) { last.decode ? last.decode().then(ready, ready) : ready(); still(STILL_MS); return; }
  v.addEventListener('ended', finish, { once: false });
  v.addEventListener('error', () => { ready(); still(STILL_MS); }, { once: true });
  v.addEventListener('loadeddata', ready, { once: true });
  setTimeout(ready, 2500);                                         // never keep the shell's loader up for a slow clip
  v.src = root + 'landing.mp4';
  const p = v.play(); if (p && p.catch) p.catch(() => still(STILL_MS));
  // a stalled clip must never trap the visitor on this shot
  timer = setTimeout(() => { if (!done && (v.paused || v.readyState < 2)) still(600); }, 9000);
})();
