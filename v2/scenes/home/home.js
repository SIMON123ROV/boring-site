/* Coming home (scene 17, then 18 seen from the seat) and the hand-over to the briefing room (18b, room.js).
   Shots, radio, sound and loading follow the navigator's seat (../seat): paintings with the glass cut out over live layers,
   Hershey strokes for every machine, recordings plus a little synthesis for sound. */
(() => {
  const B = window.BORING || null, ROUTE = (B && B.route) || {};
  const Q = new URLSearchParams(location.search);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.has('rm');
  const $ = id => document.getElementById(id), film = $('film');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = t => t * t * (3 - 2 * t), seg = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, t) => a + (b - a) * t;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const tall = () => innerHeight > innerWidth * 1.15;
  const layout = () => { document.documentElement.classList.toggle('tall', tall()); (tall() ? $('plate2') : $('plate1')).appendChild($('ctl')); };
  layout(); addEventListener('resize', layout);
  if (RM) document.documentElement.classList.add('rm');

  // how we were sent here: 'home' plays the whole way in from the recall switch; 'about' is a direct link to the room
  const ENTER = ROUTE.enter || Q.get('enter') || 'home', ABOUT = ENTER === 'about' || Q.get('t') === 'room';
  let SEEN = false; try { SEEN = localStorage.getItem('boring-home') === '1'; } catch (_) {}
  if (Q.has('first')) SEEN = false;
  const CFG = Object.assign({ chart: '/', contact: null }, window.HOME_CFG || {}, ROUTE.chart ? { chart: ROUTE.chart } : {}, ROUTE.contact ? { contact: ROUTE.contact } : {});

  /* ----- the briefing: one text, two voices. `scr` is what the screen draws (a machine, so Hershey capitals);
     `read` is the same thing on the paper sheet, as a person wrote it. ----- */
  const CARDS = [
    { title: 'THE OUTFIT', scr: 'A small rebel outfit. Eleven ships, none bought new. One base, behind a rock door.', art: 'mark',
      read: 'Boring is a small design studio. So far it has made two worlds its business: CRYO and Rovner & Co.' },
    { title: 'THE EMPIRE', scr: 'It rules by making everything the same. Regulation products. Regulation websites. Its inspectors open every crate.', art: 'grid',
      read: 'The Empire rules by making everything the same: regulation products behind regulation websites, and an inspector at every dock to open the crates.' },
    { title: 'THE COVER NAME', scr: 'Every crate leaves stamped \u201cBORING\u201d. Inspectors open what looks interesting. Nobody opens this one.', art: 'crate',
      read: 'The name is the cover. The inspectors are thorough about anything that looks interesting. Nobody opens a crate marked boring.' },
    { title: 'THE WORK', scr: 'We take an ordinary object and make it unmistakable. Marks. Systems. Sites. Form. Anything is art from the right angle.', art: 'angle',
      read: 'The work is whatever makes an ordinary product unmistakable: the mark, the brand system, the website, the 3D, the illustration and, once, a whole alphabet. The belief behind it is an old one: anything becomes art when it is seen from the right angle.' },
    { title: 'THE CREW', scr: 'One designer: Simon. The rest of the crew are machines. You have the navigator\u2019s seat.', art: 'crew',
      read: 'One honest line: Simon is the only designer here. The rest of the crew are machines.' }
  ];
  $('sheetp').innerHTML = CARDS.map(c => `<p>${c.read.replace(/&/g, '&amp;')}</p>`).join('');
  { const s = 'QRY-000 \u00b7 BRIEFING SHEET', k = $('sheetk'); k.setAttribute('viewBox', `0 0 ${Math.ceil(HERSHEY.width(s, 10) + 2)} 11`); k.setAttribute('height', '11'); k.innerHTML = `<path d="${HERSHEY.d(s, 1, 0.5, 10)}"/>`; }

  /* ----- sound: recordings and a little synthesis, through one selector: ALL, RADIO, SILENCE (as the seat) ----- */
  const SND = (() => {
    const MODES = ['all', 'radio', 'silence']; let mode = 0; try { mode = Math.max(0, MODES.indexOf(localStorage.getItem('boring-sound') || 'all')); } catch (_) {} if (B && B.muted) mode = 2; else if (mode === 2 && B && B.mute) B.mute(true);
    let ctx = null, master = null, amb = null, buf = {}, loops = {}, ready = null;
    const AC = window.AudioContext || window.webkitAudioContext;
    const ext = (() => { try { return new Audio().canPlayType('audio/ogg; codecs=vorbis') ? 'ogg' : 'mp3'; } catch (_) { return 'mp3'; } })();
    const FILES = ['idle', 'cabin', 'jump', 'wind', 'door', 'room', 'lock', 'tick_a', 'tick_b', 'clack_a', 'clunk', 'latch', 'thunk'];
    function init() {
      if (ready || !AC) return ready;
      try { ctx = new AC(); } catch (_) { return (ready = Promise.resolve()); }
      master = ctx.createGain(); master.gain.value = mode === 2 ? 0 : 1; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; master.connect(comp); comp.connect(ctx.destination); amb = ctx.createGain(); amb.gain.value = mode === 0 ? 1 : 0; amb.connect(master);
      noise(); ready = Promise.all(FILES.map(async n => { for (let k = 0; k < 3 && !buf[n]; k++) { try { const r = await fetch('audio/' + n + '.' + ext); if (!r.ok) throw 0; buf[n] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (_) { await wait(800 * (k + 1)); } } }));
      document.addEventListener('visibilitychange', () => { if (master) master.gain.setTargetAtTime(document.hidden || mode === 2 ? 0 : 1, ctx.currentTime, 0.25); });
      return ready;
    }
    const wake = () => { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); };
    function play(n, { gain = 1, rate = 1, when = 0, pan = 0, bed = false } = {}) {
      if (!ctx || !buf[n]) return; wake(); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[n]; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g);
      const out = bed ? amb : master;
      if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
      s.start(ctx.currentTime + when); return s;
    }
    function loop(n, gain, fade = 1.2, rate = 1) {
      if (!ctx || !buf[n]) return; wake(); if (loops[n]) return setLoop(n, gain, fade);
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[n]; s.loop = true; s.playbackRate.value = rate; g.gain.value = 0; g.gain.linearRampToValueAtTime(gain, ctx.currentTime + fade); s.connect(g); g.connect(amb); s.start(); loops[n] = { s, g };
    }
    function setLoop(n, gain, fade = 0.6) { const l = loops[n]; if (!l) return; l.g.gain.cancelScheduledValues(ctx.currentTime); l.g.gain.setTargetAtTime(gain, ctx.currentTime, fade / 3); }
    function stopLoop(n, fade = 0.5) { const l = loops[n]; if (!l) return; delete loops[n]; l.g.gain.cancelScheduledValues(ctx.currentTime); l.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); try { l.s.stop(ctx.currentTime + fade + 0.2); } catch (_) {} }
    const noise = (() => { let nb = null; return () => { if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return nb; }; })();
    // radio squelch: a clipped burst of band-limited noise and a click, the cheap speaker opening
    function squelch(gain = 0.5) {
      if (!ctx) return; wake(); const t = ctx.currentTime, s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(); bp.type = 'bandpass'; bp.frequency.value = 2100; bp.Q.value = 1.1;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11 * gain, t + 0.008); g.gain.setValueAtTime(0.11 * gain, t + 0.075); g.gain.exponentialRampToValueAtTime(0.0004, t + 0.13);
      s.connect(bp); bp.connect(g); g.connect(master); s.start(t, Math.random(), 0.2); play('tick_a', { gain: 0.16 * gain, rate: 1.5 });
    }
    function paper() { if (!ctx) return; wake(); const t = ctx.currentTime, s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(); bp.type = 'bandpass'; bp.Q.value = 0.7; bp.frequency.setValueAtTime(1400, t); bp.frequency.exponentialRampToValueAtTime(5200, t + 0.26); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.3); s.connect(bp); bp.connect(g); g.connect(master); s.start(t, Math.random(), 0.35); }
    // the big tube: mains hum and a faint line whine, only while the room is on
    function tube(on) {
      if (!ctx) return; wake(); const t = ctx.currentTime;
      if (!on) { const l = loops.tube; if (l) { delete loops.tube; l.g.gain.setTargetAtTime(0, t, 0.1); l.hg.gain.setTargetAtTime(0, t, 0.1); try { l.s.stop(t + 0.6); l.h.stop(t + 0.6); } catch (_) {} } return; }
      if (loops.tube) return; const o = ctx.createOscillator(), g = ctx.createGain(), h = ctx.createOscillator(), hg = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 7870; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.0022, t + 1.2);
      h.type = 'triangle'; h.frequency.value = 100; hg.gain.setValueAtTime(0, t); hg.gain.linearRampToValueAtTime(0.022, t + 1.5);
      o.connect(g); g.connect(amb); h.connect(hg); hg.connect(amb); o.start(t); h.start(t); loops.tube = { s: o, g, h, hg };
    }
    // the jump's rush, heard through the hull while we are in it; cut off by the drop-out
    function rush(on) {
      if (!ctx) return; wake(); const t = ctx.currentTime;
      if (on && !loops.rush) { const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(); s.loop = true; lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.8; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.25); s.connect(lp); lp.connect(g); g.connect(amb); s.start(t); loops.rush = { s, g, lp }; }
      else if (!on && loops.rush) { const l = loops.rush; delete loops.rush; l.lp.frequency.setTargetAtTime(120, t, 0.05); l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(0, t, 0.05); try { l.s.stop(t + 0.5); } catch (_) {} }
    }
    // dropping out: the hull takes the load at once, air and dust shaken loose
    function thump() {
      if (!ctx) return; wake(); const t = ctx.currentTime; play('thunk', { gain: 0.95, rate: 0.52 }); play('clunk', { gain: 0.8, rate: 0.6, when: 0.03 }); play('clack_a', { gain: 0.35, rate: 0.7, when: 0.11 }); play('tick_b', { gain: 0.3, rate: 0.8, when: 0.26 });
      const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(90, t + 0.9); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0006, t + 1.1); s.connect(lp); lp.connect(g); g.connect(master); s.start(t, Math.random(), 1.2);
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.5); og.gain.setValueAtTime(0.45, t); og.gain.exponentialRampToValueAtTime(0.0006, t + 0.7); o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.8);
    }
    function setMode(m) { mode = m; try { localStorage.setItem('boring-sound', MODES[m]); } catch (_) {} if (master) { master.gain.setTargetAtTime(m === 2 ? 0 : 1, ctx.currentTime, 0.05); amb.gain.setTargetAtTime(m === 0 ? 1 : 0, ctx.currentTime, 0.12); } if (B && B.mute) B.mute(m === 2); }
    function fadeAll(d = 0.6) { if (master) master.gain.setTargetAtTime(0, ctx.currentTime, d / 3); }
    return { init, play, loop, setLoop, stopLoop, squelch, paper, tube, rush, thump, setMode, fadeAll, get mode() { return mode; }, MODES, NAMES: ['ALL', 'RADIO', 'SILENCE'] };
  })();

  /* ----- the radio: the only place guidance lives, and only as dialogue. One voice, three readouts: the strip under the
     display (in the seat), the top of the tube (through the canopy), the bottom band of the big screen (in the room). ----- */
  const RADIO = (() => {
    let cur = null, q = [], hold = null, t0 = 0, th = 0, timer = 0;
    function next() {
      clearTimeout(timer); cur = q.shift() || null; t0 = performance.now();
      if (cur) { cur.until = t0 + cur.ms; SND.squelch(cur.who === 'QUARRY' ? 0.9 : 0.6); $('say').textContent = cur.who + ': ' + cur.text; timer = setTimeout(() => { if (q.length) next(); else timer = setTimeout(() => { cur = null; }, 320); }, cur.ms); }
    }
    // say(who, text): queued dialogue. show(text): a readout (what a control is called), replaced at once, stays while hovered
    function say(who, text, ms = 2600) { q.push({ who: who.toUpperCase(), text, ms }); if (!cur || performance.now() > cur.until) next(); }
    function show(text) { hold = text ? { text } : null; th = performance.now(); if (hold) { q = []; clearTimeout(timer); cur = null; } }
    function clear() { q = []; cur = null; hold = null; clearTimeout(timer); }
    function cut() { q = []; cur = null; clearTimeout(timer); }
    function now(t) {
      const L = cur && t <= cur.until + 300 ? cur : hold; if (!L) return null;
      const el = (t - (L === hold ? th : t0)) / 1000;
      return { who: L.who || '', text: L.text, n: RM ? 1e9 : Math.floor(el * 900), a: L === cur && t > cur.until ? clamp(1 - (t - cur.until) / 300) : 1 };
    }
    return { say, show, clear, cut, now, busy: () => !!(cur && performance.now() < cur.until) || q.length > 0 };
  })();
  const fit = (str, hmax, wmax) => { let h = hmax; const w = HERSHEY.width(str, h); if (w > wmax) h *= wmax / w; return h; };
  function glow(c, str, x, y, h, a, n, align = 'left') {
    c.lineCap = 'round'; c.lineJoin = 'round'; c.globalCompositeOperation = 'lighter';
    for (const [lw, al, col] of [[h * 0.5, 0.10, '255,90,38'], [h * 0.2, 0.42, '255,90,38'], [Math.max(1, h * 0.085), 0.95, '255,196,150']]) { c.strokeStyle = `rgba(${col},${al * a})`; c.lineWidth = lw; HERSHEY.stroke(c, str, x, y, h, align, n); }
    c.globalCompositeOperation = 'source-over';
  }
  // a small readout: who on top, the line under it (the seat's strip, and the tube through the canopy)
  function readout(cv, padK = 0.2, two = false) {
    const c = cv.getContext('2d'); let W = 2, H = 2;
    const size = () => { const r = cv.getBoundingClientRect(), D = Math.min(devicePixelRatio || 1, 2); W = Math.max(2, Math.round((cv.offsetWidth || r.width) * D)); H = Math.max(2, Math.round((cv.offsetHeight || r.height) * D)); cv.width = W; cv.height = H; };
    new ResizeObserver(size).observe(cv); size();
    const split = s => { const m = s.length / 2; let best = -1; for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - m) < Math.abs(best - m))) best = i; return best < 0 ? [s] : [s.slice(0, best), s.slice(best + 1)]; };
    return (t, flick) => {
      c.fillStyle = '#050302'; c.fillRect(0, 0, W, H);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,90,38,.05)'); g.addColorStop(1, 'rgba(255,90,38,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      const L = RADIO.now(t); if (!L) return; const pad = H * padK, a = L.a * flick;
      if (two) {   // the tube through the canopy: who, small; the line under it, on two rows if that makes it bigger
        if (L.who) glow(c, L.who, pad, H * 0.13, H * 0.11, 0.6 * a, 1e9);
        const one = fit(L.text, H * 0.28, W - 2 * pad), rows = split(L.text), h2 = rows.length > 1 ? Math.min(fit(rows[0], H * 0.215, W - 2 * pad), fit(rows[1], H * 0.215, W - 2 * pad)) : 0;
        if (h2 > one * 1.15) { glow(c, rows[0], pad, H * 0.36, h2, a, L.n); glow(c, rows[1], pad, H * 0.36 + h2 * 1.42, h2, a, L.n - rows[0].length - 1); }
        else glow(c, L.text, pad, H * 0.45, one, a, L.n);
      }
      else if (L.who) { const hs = H * 0.2; glow(c, L.who, pad, H * 0.14, hs, 0.6 * a, 1e9); const h = fit(L.text, H * 0.36, W - 2 * pad); glow(c, L.text, pad, H * 0.47, h, a, L.n); }
      else { const h = fit(L.text, H * 0.4, W - 2 * pad); glow(c, L.text, pad, (H - h) / 2, h, a, L.n); }
    };
  }
  const drawStrip = readout($('strip')), drawTube = readout($('tube'), 0.16, true);

  /* ----- stars: lifted void, still (no twinkle in space) ----- */
  function stars(cv, seed, n = 520) {
    const d = Math.min(devicePixelRatio || 1, 2), r = cv.getBoundingClientRect(); if (r.width < 2) return; const w = cv.width = Math.round(r.width * d), h = cv.height = Math.round(r.height * d), x = cv.getContext('2d');
    let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    x.clearRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const q = rnd(), a = q < 0.7 ? 0.2 + rnd() * 0.15 : q < 0.95 ? 0.35 + rnd() * 0.2 : 0.6 + rnd() * 0.3, t = rnd(); x.globalAlpha = a; x.fillStyle = t < 0.12 ? '#bcd0ff' : t > 0.9 ? '#ffd9b8' : '#fff'; x.beginPath(); x.arc(rnd() * w, rnd() * h, (0.45 + rnd() * 0.65) * d, 0, 6.3); x.fill(); }
  }
  const JOK = () => !!(window.JUMP && JUMP.ok);
  const wipe = cv => { const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); };
  const drawSkies = () => { if (JOK()) { wipe($('sky1')); wipe($('sky2')); } else { stars($('sky1'), 7); stars($('sky2'), 38); } };
  const jumpReady = new Promise(r => { if (window.JUMP) r(); else addEventListener('jump-ready', r, { once: true }); });
  addEventListener('resize', drawSkies);
  // the jump, seen through the glass: every star pulled out into a line from the point we are flying at
  function streaks(cv, k, seed, cy = 0.42) {
    const r = cv.getBoundingClientRect(); if (r.width < 2) return; const d = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const x = cv.getContext('2d'); x.clearRect(0, 0, w, h); if (k <= 0.001) return;
    let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, cx = w * 0.5, cyy = h * cy, R = Math.hypot(w, h) * 0.62;
    x.lineCap = 'round'; x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 300; i++) {
      const th = rnd() * 6.2832, r0 = (0.04 + rnd() * 0.96) * R, len = r0 * (k * k * (1.6 + rnd() * 2.2)), t = rnd(), a = (0.25 + rnd() * 0.6) * Math.min(1, k * 3);
      const g = x.createLinearGradient(cx + Math.cos(th) * r0, cyy + Math.sin(th) * r0, cx + Math.cos(th) * (r0 + len), cyy + Math.sin(th) * (r0 + len));
      const col = t < 0.3 ? '170,200,255' : t > 0.9 ? '255,225,200' : '235,242,255'; g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.25, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},${a * 0.9})`);
      x.strokeStyle = g; x.lineWidth = (0.6 + rnd() * 1.3 + k * 1.2) * d; x.beginPath(); x.moveTo(cx + Math.cos(th) * r0, cyy + Math.sin(th) * r0); x.lineTo(cx + Math.cos(th) * (r0 + len + 0.5), cyy + Math.sin(th) * (r0 + len + 0.5)); x.stroke();
    }
    x.globalCompositeOperation = 'source-over';
  }

  /* ----- the display in the seat: the recall plots the one course it knows, straight home ----- */
  const nav = $('nav'), nx = nav.getContext('2d');
  function drawNav(t, k) {   // t seconds since the switch, k the jump (0..1)
    const r = nav.getBoundingClientRect(), D = Math.min(devicePixelRatio || 1, 2), W = Math.max(2, Math.round(r.width * D)), H = Math.max(2, Math.round(r.height * D)); if (nav.width !== W || nav.height !== H) { nav.width = W; nav.height = H; }
    const c = nx, u = W / 100, fl = 0.94 + 0.06 * Math.sin(t * 21) * Math.sin(t * 4.7);
    c.fillStyle = '#060201'; c.fillRect(0, 0, W, H);
    c.lineCap = 'round'; c.lineJoin = 'round'; c.globalCompositeOperation = 'lighter';
    c.strokeStyle = 'rgba(255,90,38,.13)'; c.lineWidth = Math.max(1, u * 0.12);
    for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(i * W / 10, 0); c.lineTo(i * W / 10, H); c.stroke(); } for (let i = 1; i < 7; i++) { c.beginPath(); c.moveTo(0, i * H / 7); c.lineTo(W, i * H / 7); c.stroke(); }
    const hx = W * 0.2, hy = H * 0.76, bx = W * 0.8, by = H * 0.26, p = RM ? 1 : ss(seg(t, 0.25, 1.15));
    const line = (x0, y0, x1, y1, a, lw) => { for (const [w, al, col] of [[lw * 5, 0.1, '255,90,38'], [lw * 2.2, 0.4, '255,90,38'], [lw, 0.95, '255,196,150']]) { c.strokeStyle = `rgba(${col},${al * a * fl})`; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } };
    // home: a diamond in a ring
    const d = u * 2.6; for (const [a0, b0, a1, b1] of [[0, -1, 1, 0], [1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1]]) line(hx + a0 * d, hy + b0 * d, hx + a1 * d, hy + b1 * d, 1, u * 0.28);
    for (const [w, al] of [[u * 1.2, 0.12], [u * 0.3, 0.8]]) { c.strokeStyle = `rgba(255,120,60,${al * fl})`; c.lineWidth = w; c.beginPath(); c.arc(hx, hy, u * (5.5 + (RM ? 0 : Math.sin(t * 5) * 0.35)), 0, 6.3); c.stroke(); }
    // the boat, and the course drawing on
    line(bx - u * 1.6, by + u * 0.2, bx + u * 1.2, by - u * 1.4, 1, u * 0.28); line(bx + u * 1.2, by - u * 1.4, bx + u * 0.6, by + u * 1.6, 1, u * 0.28); line(bx + u * 0.6, by + u * 1.6, bx - u * 1.6, by + u * 0.2, 1, u * 0.28);
    if (p > 0) { const ex = lerp(bx, hx + (bx - hx) * 0.1, p), ey = lerp(by, hy + (by - hy) * 0.1, p); c.setLineDash([u * 1.6, u * 1.1]); line(bx - u * 2.4, by + u * 2.2, ex, ey, 1, u * 0.22); c.setLineDash([]); }
    glow(c, 'RECALL', W * 0.07, H * 0.09, u * 3.6, 0.9 * fl, Math.floor(t * 40));
    glow(c, 'QRY-000 \u00b7 HOME', hx + u * 8, hy - u * 1.6, u * 3.2, fl, Math.floor((t - 0.5) * 40));
    if (k > 0) { c.fillStyle = `rgba(255,150,100,${0.35 * k * k})`; c.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { const y = ((i * 97.3) % 100) / 100 * H; c.strokeStyle = `rgba(255,190,150,${0.5 * k})`; c.lineWidth = u * 0.25; c.beginPath(); c.moveTo(W * 0.5 - W * k * 0.6 * ((i * 37 % 10) / 10), y); c.lineTo(W * 0.5 + W * k * 0.6 * ((i * 53 % 10) / 10), y); c.stroke(); } }
    c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1.6);
  }

  /* ----- film: grain and a breath of gate weave ----- */
  let shake = 0;
  { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); for (let k = 0; k < d.data.length; k += 4) { const v = Math.random() * 255; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255; } g.putImageData(d, 0, 0); $('grain').style.backgroundImage = `url(${c.toDataURL()})`;
    if (!RM) setInterval(() => { $('grain').style.transform = `translate(${(Math.random() * 120 - 60) | 0}px,${(Math.random() * 120 - 60) | 0}px)`; const s = 0.66 + shake * 9; film.style.transform = `translate(${(Math.random() - 0.5) * s}px,${(Math.random() - 0.5) * s * 0.8}px)`; shake *= 0.7; }, 83); }

  /* ----- loading: pictures first (asked for again if the CDN was too busy), the needle climbing as they land ----- */
  const needle = $('needle'); let got = 0, need = 0, roomP = 0;
  const setNeedle = () => { const f = need ? (got + roomP * 6) / (need + 6) : 0; needle.style.transform = `rotate(${-128 + 256 * clamp(0.1 + 0.9 * f)}deg)`; };
  const load = im => new Promise(res => { let n = 0; const src = im.dataset.src || im.getAttribute('src'); need++;
    const ok = () => { got++; setNeedle(); (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(res); };
    const bad = () => { if (n++ < 4) setTimeout(() => { im.src = src + '?r=' + n; }, 700 * n); else { got++; setNeedle(); res(); } };
    im.addEventListener('load', ok); im.addEventListener('error', bad);
    if (im.dataset.src) im.src = src; else if (im.complete) (im.naturalWidth ? ok() : bad()); });
  for (const f of ['guard2', 'guard3']) { const i = new Image(); i.src = '../seat/img/' + f + '.webp'; }
  // a direct landing in the room never sees the boat, so it never fetches it
  const povReady = ABOUT ? Promise.resolve() : Promise.all([...document.querySelectorAll('#pov img')].map(load));
  // then the way in, the glass first: it is what the first cut lands on
  let flyOK = false, glassUp; const glassReady = new Promise(r => { glassUp = r; });
  const flyReady = povReady.then(() => {
    if (ABOUT) return []; const first = ['canopy', 'scr8'].map($).concat([...document.querySelectorAll('#orb img')]), rest = [...document.querySelectorAll('#fly img')].filter(i => !first.includes(i));
    const a = first.map(load), b = rest.map(load); Promise.all(a).then(glassUp); return Promise.all([...a, ...b]);
  }).then(() => { flyOK = true; if (!ABOUT) new Image().src = 'img/' + (tall() ? 'room_still_tall' : 'room_still') + '.webp'; });   // and the still, should anyone skip ahead of the live room

  /* ----- shots ----- */
  const bg = $('bg'), canopy = $('cock'), cImg = $('canopy'), orb = $('orb'), gate = orb.querySelector('.gate'), flyS = $('fly');
  const cyL = [...$('cy').children], drL = [...$('dr').children], dkI = $('dk').firstElementChild, day = $('day');
  const VP = { cy: [58, 44], dr: [51, 49], dk: [50, 63] }, AIM = [50, 50];
  for (const i of cyL) i.style.transformOrigin = `${VP.cy[0]}% ${VP.cy[1]}%`; for (const i of drL) i.style.transformOrigin = `${VP.dr[0]}% ${VP.dr[1]}%`; dkI.style.transformOrigin = `${VP.dk[0]}% ${VP.dk[1]}%`;
  const SMAX = 2.2;
  const LIT = () => !!(window.SHAFT && SHAFT.ok);
  const put = (el, vp, s, dy = 0, pass = false) => { el.style.transform = `translate(${AIM[0] - vp[0]}%,${AIM[1] - vp[1] + dy}%) scale(${Math.min(s, SMAX).toFixed(4)})`; if (pass) el.style.opacity = 1 - seg(s, 1.72, SMAX); };
  let shot = 'pov', step = null, stepT0 = 0, started = false, done = false, skipped = false;
  let mx = 0.5, my = 0.5, smx = 0.5, smy = 0.5;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth; my = e.clientY / innerHeight; } }, { passive: true });
  const setShot = n => { shot = n; flyS.style.visibility = flyS.style.opacity = ''; for (const s of document.querySelectorAll('.shot')) s.classList.toggle('on', s.id === n); requestAnimationFrame(drawSkies); };
  const cls = c => { flyS.classList.remove('sp', 'sun', 'in', 'tun'); if (c) flyS.classList.add(c); };
  const op = (el, v) => { el.style.opacity = v; };

  /* ----- nothing is seen for the first time on a cut. A painting is decoded and put on the graphics card the first time it is
     drawn, so each one is drawn beforehand at an opacity nobody can see (under one level in 255), one at a time. ----- */
  const FAINT = 0.003, HID = RM ? [] : ['cy', 'dr', 'dk'].map($); for (const l of HID) for (const c of l.children) c.style.visibility = 'hidden';
  const bare = l => { for (const c of l.children) c.style.visibility = ''; };
  const primers = { cy: () => cyL.map((c, i) => () => { put(c, VP.cy, 1.2); c.style.visibility = ''; }),
    dr: () => [...drL.map(c => () => { put(c, VP.dr, 1.06); c.style.visibility = ''; }), () => { if (LIT()) { hang('dr'); SHAFT.draw({ t: 90, inside: 1, edge: -9, sun: 0, lamp: 0 }); } }],
    dk: () => [() => { put(dkI, VP.dk, 1.2, -7); dkI.style.filter = 'brightness(0.7)'; bare($('dk')); }] };
  const queue = []; let primeT = 0;
  const prime = n => { if (RM) return; primers[n]().forEach((f, i) => queue.push(() => { if (!i) op($(n), FAINT); f(); })); };
  let freeAt = 0;   // when the last job done behind the picture has had its time (see calm)
  const primeStep = now => { if (queue.length && now - primeT > 130 && now >= freeAt) { primeT = now; freeAt = now + 60; queue.shift()(); } };
  // the light pass is hung over whichever painting it is lighting
  function hang(n) { const el = SHAFT.el, over = n === 'dr' ? drL[0] : dkI; if (el.parentNode !== $(n)) { SHAFT.mount($(n), n === 'dr' ? drL[1] : day); el.style.transformOrigin = over.style.transformOrigin; } el.style.transform = over.style.transform; }

  /* ----- how much may go on behind the picture just now: 0 nothing; 1 a little, one small thing at a time; 2 anything, because
     nothing on the screen is moving, or the dust covers it. The briefing room gets itself ready by this: while we hang over Quarry
     and on the way down into the dust, and if it came too late for that, once the door has shut. Never in the canyon. ----- */
  function pace() {
    if (roomOn || (ABOUT && !started)) return 2; if (!step) return 0; if (RM) return 2;
    const t = (performance.now() - stepT0) / 1000, u = t / step.d;
    switch (step.n) {
      case 'orbit': return t > 0.7 ? 1 : 0;
      case 'descent': return u > 0.78 ? 2 : 1;
      case 'door': return FAST && u < 0.1 ? 2 : 0;
      case 'deck': return t > step.thud + 0.6 ? 2 : 0;
    }
    return 0;
  }
  const tick = f => { let d = 0; const g = () => { if (!d) { d = 1; f(); } }; requestAnimationFrame(g); setTimeout(g, 120); };
  // wait for such a moment. `rest` is how long (ms) the job then has to itself, so the graphics card is never handed two in a row;
  // half that on a second visit, which is shorter, and whose driver has seen it all before
  const quiet = () => roomOn || RM || (ABOUT && !started) || (step && step.n === 'deck');
  const calm = (lvl, rest = 45) => new Promise(r => { const go = () => { const n = performance.now(); if (pace() >= lvl && (n >= freeAt || quiet())) { freeAt = n + (FAST ? rest * 0.5 : rest); r(); } else tick(go); }; tick(go); });

  // every beat of the way in. `d` seconds each; `f(u,t)` runs every frame with u = 0..1
  const FAST = SEEN && !RM;   // a second visit gets the good parts: the jump, Quarry, the door, the dark
  // an upright window sees only the middle of the deck, where the haze would swell as the slab let go of the thinning. There it is
  // held to these amounts instead (seconds into the shot, thinning), measured so that the air only ever gets darker
  const THINS = [[0, 0.677], [0.4, 0.739], [0.8, 0.812], [1.2, 0.894], [1.4, 0.936], [1.5, 0.937], [1.6, 0.859], [1.7, 0.772], [1.8, 0.747], [1.9, 0.713], [2, 0.677], [2.2, 0.5], [2.4, 0.25], [2.7, 0]];
  const THIN = t => { let i = 1; while (i < THINS.length - 1 && THINS[i][0] < t) i++; const [a, x] = THINS[i - 1], [b, y] = THINS[i]; return lerp(x, y, seg(t, a, b)); };
  const mkSteps = () => [
    { n: 'throw', shot: 'pov', d: RM ? 1.6 : FAST ? 1.0 : 1.5, in() {
        $('guard').style.backgroundImage = 'url(../seat/img/guard3.webp)'; SND.play('clack_a', { gain: 0.8, rate: 0.9 }); SND.play('latch', { gain: 0.4, when: 0.05 });
        RADIO.say('Brass Two', 'Coming home, Quarry.', 2300);
      }, f(u, t) { drawNav(t, 0); if (JOK()) JUMP.draw('pre', 0); } },
    // the stars stretch and snap (Simon's jump); held in the tunnel if the pictures for the far side are still coming
    { n: 'jump', shot: 'pov', d: RM ? 0.01 : JOK() ? JUMP.T.in + JUMP.T.tun : 1.25, in() { if (!RM) { SND.play('jump', { gain: 0.8, rate: JOK() ? 2 : 1, bed: true }); SND.play('clunk', { gain: 0.6, rate: 0.8 }); } }, wait: () => flyReady,
      f(u, t) {
        if (JOK()) { JUMP.draw('in', t); $('flash').style.opacity = JUMP.white(t); drawNav(1.5 + t, Math.pow(seg(t, 0, JUMP.T.in), 2)); if (t > JUMP.T.in && !this.r) { this.r = 1; SND.rush(true); } }
        else { const k = RM ? 0 : u * u; streaks($('streak1'), k, 11, 0.2); drawNav(1.5 + t, k); $('flash').style.opacity = RM || !flyOK ? 0 : seg(u, 0.86, 1) * 0.9; }
      } },
    // the ride: the tunnel through the glass, the ribs and the chip in the pane sharp in front of it
    { n: 'tunnel', shot: 'fly', d: FAST ? 0.9 : 1.3, skip: RM || !JOK(), in() {
        cls('tun'); op($('cy'), 0); op($('dr'), 0); op($('dk'), 0); op($('haze'), 0); op($('dark'), 0); orb.style.opacity = 0; $('flash').style.opacity = 0;
        JUMP.mount(bg, 0.5, 0.45, orb); SND.rush(true); SND.loop('cabin', 0.45, 0.2); SND.setLoop('idle', 0.34, 0.3);
      }, f() { JUMP.draw('ride', 0); } },
    { n: 'orbit', shot: 'fly', d: RM ? 2.2 : FAST ? 2.4 : 3.8, in() {
        cls('sp'); op($('cy'), 0); op($('dr'), 0); op($('dk'), 0); op($('haze'), 0); op($('dark'), 0); orb.style.opacity = JOK() ? 0 : 1; $('flash').style.opacity = 0;
        queue.length = 0; if (!FAST) prime('cy'); prime('dr'); prime('dk');   // the canyon while we hang here, the door and the deck after it
        SND.rush(false); SND.loop('cabin', 0.45, 0.2); SND.loop('idle', 0.2, 0.4); if (RM) SND.play('thunk', { gain: 0.5, rate: 0.7 }); else { SND.thump(); shake = 0.6; } RADIO.say('Quarry', 'Door\u2019s open.', 2200);
      }, f(u, t, now) {
        if (t > 0.9) primeStep(now); if (JOK()) { JUMP.draw('out', t); op($('pale'), JUMP.pale(t)); orb.style.opacity = seg(t, 0.06, 0.34); } else streaks($('streak2'), RM ? 0 : 1 - ss(seg(t, 0, 0.45)), 29, 0.45);
        const dr = RM ? 1 : ss(seg(t, 0.05, 1.7)), e = RM ? 0 : u;
        orb.style.transform = `translateY(${(1 - dr) * 16 - e * 3}%) scale(${1 + e * 0.06})`;
        gate.style.transform = `translate(${-e * 6}%,${e * 10}%) rotate(${-2 + e * 1.5}deg)`;
      } },
    { n: 'descent', shot: 'fly', d: RM ? 0.01 : FAST ? 0.9 : 1.5, in() { SND.loop('wind', 0.12, 1.2); SND.setLoop('idle', 0.3, 1); },
      f(u, t, now) { if (RM) return; if (u < 0.7) primeStep(now); if (JOK()) JUMP.draw('out', 9); const e = u * u; orb.style.transform = `translateY(${-3 - e * 30}%) scale(${1.06 + e * 1.5})`; gate.style.opacity = 1 - seg(u, 0.2, 0.6); op($('haze'), ss(seg(u, 0.25, 0.95))); } },
    { n: 'canyon', shot: 'fly', d: RM ? 2.2 : 5.2, skip: FAST, in() {
        if (window.JUMP && JUMP.hide) JUMP.hide(); queue.length = 0;
        cls('sun'); orb.style.opacity = 0; bare($('cy')); op($('cy'), 1); op($('haze'), RM ? 0 : 1); SND.loop('wind', 0.5, 1.5); setTimeout(() => { if (step && step.n === 'canyon') RADIO.say('Quarry', 'Mind the wind.', 2200); }, RM ? 100 : 1100);
      }, f(u) {
        const e = RM ? 0.25 : Math.pow(u, 1.7);
        // dust: thick as we come down into it, thin in the canyon, one gust across the glass before the door
        op($('haze'), RM ? 0 : Math.max((1 - ss(seg(u, 0, 0.3))) * 0.95, 0.05, ss(seg(u, 0.84, 1)) * 0.5));
        const sw = RM ? 0 : Math.sin(u * 7) * 0.5 * (1 - u);   // the wind leaning on us
        put(cyL[0], VP.cy, lerp(1.2, 1.8, e), sw * 0.4); put(cyL[1], VP.cy, lerp(1.2, 2.25, e), sw * 0.7, true); put(cyL[2], VP.cy, lerp(1.2, 3.6, e), sw, true);
        bg.style.rotate = sw * 0.35 + 'deg';
      } },
    { n: 'door', shot: 'fly', d: RM ? 2.2 : FAST ? 2.6 : 2.9, in() {
        if (window.JUMP && JUMP.hide) JUMP.hide();
        queue.length = 0; cls('sun'); orb.style.opacity = 0; bare($('dr')); op($('dr'), 1); bg.style.rotate = '0deg'; SND.loop('wind', FAST ? 0.4 : 0.55, 0.5);
        if (FAST) { op($('haze'), 1); }
      }, f(u, t) {
        const e = RM ? 0.1 : Math.pow(u, 1.9); op($('cy'), RM ? 0 : 1 - seg(u, 0, 0.16)); if (FAST) op($('haze'), 1 - ss(seg(u, 0, 0.28))); else op($('haze'), RM ? 0 : 0.5 * (1 - ss(seg(u, 0, 0.22))));
        put(drL[0], VP.dr, lerp(1.06, 1.5, e)); put(drL[1], VP.dr, lerp(1.06, 2.35, e), 0, true);
        // the sun goes in past the edge of the slab, over our heads, and dies away in the dust inside
        if (LIT()) { hang('dr'); SHAFT.draw({ t: (RM ? 1 : t) + 90, inside: 1, edge: -9, near: lerp(1.06, 2.35, e) / lerp(1.06, 1.5, e), sun: 1.08 * (1 - seg(u, 0.8, 1)), lamp: 0 }); }
        op($('dark'), RM ? 0 : seg(u, 0.8, 1) * 0.55); if (!RM && u > 0.82) cls('in');
      } },
    { n: 'deck', shot: 'fly', d: RM ? 4.2 : FAST ? 4.7 : 5.3, in() {
        calm(2).then(() => { if (!roomOn && window.JUMP && JUMP.dispose) JUMP.dispose(); });   // its graphics context is closed when the door has shut, not on a cut
        cls('in'); bare($('dk')); op($('dk'), 1); op($('cy'), 0); orb.style.opacity = 0; op($('haze'), 0); SND.setLoop('wind', 0.16, 0.6); SND.setLoop('idle', 0.16, 1.5);
        const at = RM ? 0.2 : 0.5; setTimeout(() => SND.play('door', { gain: 0.95, bed: true }), at * 1000);
        this.thud = at + 2.9; this.hit = false; this.lm = LIT() ? 1 : 0; this.t = 0;
      }, f(u, t) {
        const e = RM ? 1 : 1 - Math.pow(1 - u, 2.2); put(dkI, VP.dk, lerp(1.2, 1.4, e), -7);
        op($('dr'), RM ? 0 : 1 - seg(u, 0, 0.1)); op($('dark'), RM ? 0 : 0.55 * (1 - seg(u, 0, 0.14)));
        // the slab rolls across behind us: the daylight narrows, swings over the rails and goes out with it, and the lamps are what is left
        const c = RM ? 1 : seg(t, 0.5, this.thud), cc = c * c * (3 - 2 * c), cl = c * (0.55 + 0.45 * c), lit = LIT();   // cl: the slab itself, slow to start, and still rolling when it seats
        this.lm += ((lit ? 1 : 0) - this.lm) * clamp((t - this.t) * 5); this.t = t; const lm = this.lm;   // if the light pass is dropped halfway the exposure eases over, it does not jump
        if (lit) { hang('dk'); const up = tall();
          SHAFT.draw({ t: (RM ? 1 : t) + 157, edge: lerp(-9.8, 5, cl), sun: 1 - seg(c, 0.985, 1), lamp: lerp(0.1, 0.3, cc), clear: up ? THIN(RM ? 2.7 : t) : 0.6, hold: up ? 1 : 0, set: 28.5 }); }
        { const w = 46 * (1 - cc); day.style.opacity = RM ? 0 : 0.85 * (1 - seg(c, 0.9, 1)) * (1 - lm);
          day.style.background = `linear-gradient(90deg,transparent ${50 - w + 12 * cc - 6}%,rgba(255,206,160,.2) ${50 - w + 12 * cc}%,rgba(255,214,176,.24) ${50 + w + 12 * cc}%,transparent ${50 + w + 12 * cc + 6}%)`; }
        dkI.style.filter = `brightness(${(RM ? 0.66 : lerp(lerp(1.12, 0.7, lm), 0.66, cc)).toFixed(3)})`;
        // (the eye is set for the sun while it is in here, so what it does not touch stays down)
        // the same sun is on our own ribs and dash until the door cuts it off
        cImg.style.transition = 'none'; cImg.style.filter = `brightness(${(RM ? 0.5 : lerp(0.9, 0.5, cc)).toFixed(3)}) saturate(${lerp(1.05, 0.8, cc).toFixed(3)})`;
        if (!this.hit && t >= this.thud) { this.hit = true; shake = 1; SND.stopLoop('wind', 0.4); RADIO.say('Quarry', 'Door\u2019s shut. Briefing room\u2019s lit.', 2400); }
      }, wait: () => roomReady }
  ].filter(s => !s.skip);
  let STEPS = [];

  let roomIn = false; const roomReady = new Promise(r => { if (window.ROOM && window.ROOM.settled) r(); else window.addEventListener('room-ready', r, { once: true }); }).then(() => { roomIn = true; });
  let stepI = -1, holding = false;
  async function nextStep() {
    if (done || holding) return; const s = STEPS[stepI];
    if (s && s.wait) { holding = true; let ok = false; const p = s.wait().then(() => { ok = true; }); await Promise.race([p, wait(60)]); if (!ok) { if (s.n === 'deck') RADIO.show('BRIEFING ROOM \u00b7 STAND BY'); await p; RADIO.show(null); } holding = false; if (done) return; }
    stepI++; if (stepI >= STEPS.length) return goRoom(false);
    step = STEPS[stepI]; stepT0 = performance.now(); if (step.shot !== shot) setShot(step.shot); step.in && step.in();
  }
  function frame(now) {
    smx += (mx - smx) * 0.06; smy += (my - smy) * 0.06; const flick = 0.94 + 0.06 * Math.sin(now * 0.021) * Math.sin(now * 0.0047);
    if (step && !done) {
      const t = held != null ? held : (now - stepT0) / 1000, u = clamp(t / step.d); step.f && step.f(u, t, now);
      if (shot === 'pov') { drawStrip(now, flick); if (!tall()) $('plate1').style.transform = `translate(-50%,-50%) scale(1.012) translate(${(0.5 - smx) * 0.5}%,${(0.5 - smy) * 0.4}%)`; }
      else if (shot === 'fly') { drawTube(now, flick); if (!RM) { bg.style.transform = `translate(${(0.5 - smx) * 1.1}%,${(0.5 - smy) * 0.9}%)`; canopy.style.transform = `scale(1.07) translate(${(smx - 0.5) * 0.5}%,${(smy - 0.5) * 0.4}%)`; } }
      if (u >= 1 && !holding && held == null) nextStep();
    }
    if (!done) requestAnimationFrame(frame);
  }

  /* ----- the cut to the room ----- */
  let roomOn = false;
  // the finished room as a picture, taken from the live room's own camera: what a direct landing sees first
  const STILL = document.querySelector('#room .still'), stillSrc = () => 'img/' + (tall() ? 'room_still_tall' : 'room_still') + '.webp';
  const putStill = () => { const s = stillSrc(); if (STILL.getAttribute('src') !== s) STILL.src = s; };
  async function goRoom(cut) {
    if (roomOn) return; roomOn = true; done = true; step = null; RADIO.clear();
    for (const l of ['wind', 'idle', 'cabin']) SND.stopLoop(l, 0.4); SND.rush(false); if (window.SHAFT) setTimeout(() => SHAFT.dispose(), 1600); if (window.JUMP && JUMP.dispose) { JUMP.hide(); setTimeout(() => JUMP.dispose(), 1900); }
    try { localStorage.setItem('boring-home', '1'); } catch (_) {}
    // the live room may still be on its way: then the still stands in for it, at once, and is dissolved off when it comes
    const still = ABOUT || (cut && !roomIn), blk = $('cutblk'), room = $('room'); blk.style.transition = 'none'; blk.style.opacity = still ? 0 : 1;
    if (still) { putStill(); room.classList.add('stand'); addEventListener('resize', putStill); setShot('room'); B && B.at && B.at('/about'); }
    await Promise.race([roomReady, wait(still ? 25000 : 15000)]);
    if (!still) { setShot('room'); B && B.at && B.at('/about'); } B && B.word && B.word('');
    const R = window.ROOM;
    if (R && R.ok) {
      const push = Q.has('push'); R.start({ fromStill: still && !push, instant: !push && (RM || cut) }); room.classList.add('live');
      if (still) { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))); STILL.style.transition = RM ? 'none' : 'opacity .8s ease'; STILL.style.opacity = 0; setTimeout(() => { room.classList.remove('stand'); removeEventListener('resize', putStill); }, RM ? 30 : 900); }
    } else noGL();
    requestAnimationFrame(() => { blk.style.transition = RM ? 'none' : 'opacity .5s ease'; blk.style.opacity = 0; });
    SND.loop('room', 0.7, 1.5); SND.tube(true);
  }
  // instruments down: the room as a still, the briefing on paper, the ways out as lines on the sheet
  function noGL() {
    document.documentElement.classList.add('nogl'); putStill(); addEventListener('resize', putStill);
    $('sheet').setAttribute('aria-hidden', 'false'); RADIO.say('Quarry', 'Screen\u2019s down. Read it on paper.', 4000);
  }

  // any click or key on the way in cuts straight to the room
  const skip = () => { if (roomOn || !started) return; skipped = true; SND.init(); goRoom(true); };
  film.addEventListener('click', () => { if (!roomOn) skip(); });
  addEventListener('keydown', e => { if (!roomOn && !e.metaKey && !e.ctrlKey && e.key !== 'Tab') skip(); });

  /* ----- leaving: back to the boat and the chart, or down to the transmitter ----- */
  let leaving = false;
  async function leave(kind) {
    if (leaving) return;
    if (kind === 'send' && !CFG.contact) { SND.play('tick_a', { gain: 0.3, rate: 0.7 }); RADIO.cut(); RADIO.say('Quarry', 'Lift\u2019s not running yet.', 2600); return; }
    leaving = true; B && B.word && B.word(''); SND.play('clunk', { gain: 0.7, rate: 0.8 });
    RADIO.clear(); if (kind === 'chart') { RADIO.say('Brass Two', 'Back to the boat.', 1100); RADIO.say('Quarry', 'Chart\u2019s warm.', 1400); } else RADIO.say('Quarry', 'Lift\u2019s waiting. Going down.', 1600);
    await wait(RM ? 700 : 1300); SND.fadeAll(0.7); const blk = $('cutblk'); blk.style.transition = RM ? 'none' : 'opacity .6s ease-in'; blk.style.opacity = 1; await wait(RM ? 50 : 650);
    const p = kind === 'chart' ? CFG.chart : CFG.contact;
    if (B) B.go(p, { from: 'base' }); else location.href = p;
  }

  let held = null;   // for looking at one moment: HOME.hold('deck', 1.9)
  window.HOME = { B, RM, hold(n, t) { const i = STEPS.findIndex(s => s.n === n); if (i < 0) return false; if (stepI !== i) { stepI = i; step = STEPS[i]; if (step.shot !== shot) setShot(step.shot); step.in && step.in(); } held = t; return true; }, CFG, CARDS, SND, RADIO, calm, tall, clamp, ss, seg, lerp, wait, glow, fit, leave, ENTER,
    progress(f) { roomP = f; setNeedle(); }, get roomOn() { return roomOn; }, state: () => ({ shot, step: step && step.n, i: stepI, done, roomOn }) };

  /* ----- start ----- */
  async function arrive() {
    if (started) return; started = true;
    const sr = SND.init();
    if (ABOUT) {   // one second of slate over the picture, top left, where a piece of work carries its own
      const sl = $('slate'), s = 'QRY-000 \u00b7 \u201cBRIEFING\u201d', w = HERSHEY.width(s, 16); sl.setAttribute('viewBox', `0 0 ${Math.ceil(w + 4)} 20`); sl.firstElementChild.setAttribute('d', HERSHEY.d(s, 2, 2, 16)); $('slatebox').classList.add('on');
      setTimeout(() => $('slatebox').classList.remove('on'), 1000); return goRoom(true);
    }
    // the seat is a still picture until the switch is thrown: whatever has a first time gets it over with here
    const glass = glassReady.then(() => { if (!step && !RM) { flyS.style.opacity = FAINT; flyS.style.visibility = 'visible'; return wait(180); } });
    await Promise.race([Promise.all([sr, glass, jumpReady.then(() => window.JUMP && JUMP.warmed), window.SHAFT && SHAFT.warmed]), wait(1000)]);
    await Promise.race([jumpReady, wait(2500)]); if (JOK()) JUMP.mount($('plate1'), 0.5, 0.2, $('plate1').querySelector('img.pl')); drawSkies(); STEPS = mkSteps();
    SND.loop('cabin', 0.45, 0.3); SND.loop('idle', 0.2, 0.5);
    requestAnimationFrame(frame); nextStep();
  }
  addEventListener('message', e => { if (e.data && e.data.bz === 'arrived') arrive(); });
  if (!ABOUT && window.SHAFT) SHAFT.init({ force: Q.has('fx') });
  drawSkies(); drawNav(0, 0);
  if (ABOUT) { putStill(); (STILL.decode ? STILL.decode().catch(() => {}) : Promise.resolve()).then(() => { B && B.ready(); arrive(); }); }
  else povReady.then(() => { B && B.ready(); arrive(); });
})();
