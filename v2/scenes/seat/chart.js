/* The nav display: phosphor chart on a curved tube. Built from the war-room chart by slice/build (see repo README). */
/* Phosphor vector renderer shared by the three arrival mockups.
   Draws chunky glowing lines on a 2D canvas with afterimage trails,
   flicker and a slight hand-drawn wobble, plus a small stroke font
   so every on-screen letter is a vector, like a calligraphic display. */
(function () {
  // Stroke font on a 4 x 6 grid (y down). Each glyph is a list of polylines [x,y,x,y...].
  const O = [1,0,3,0,4,1,4,5,3,6,1,6,0,5,0,1,1,0];
  const P = [0,6,0,0,3,0,4,1,4,2,3,3,0,3];
  const F = {
    A:[[0,6,0,2,2,0,4,2,4,6],[0,3.6,4,3.6]], B:[[0,0,0,6,3,6,4,5,4,4,3,3,0,3],[0,0,3,0,4,1,4,2,3,3]],
    C:[[4,1,3,0,1,0,0,1,0,5,1,6,3,6,4,5]], D:[[0,0,0,6,3,6,4,5,4,1,3,0,0,0]],
    E:[[4,0,0,0,0,6,4,6],[0,3,3,3]], F:[[4,0,0,0,0,6],[0,3,3,3]],
    G:[[4,1,3,0,1,0,0,1,0,5,1,6,3,6,4,5,4,3,2,3]], H:[[0,0,0,6],[4,0,4,6],[0,3,4,3]],
    I:[[1,0,3,0],[2,0,2,6],[1,6,3,6]], J:[[4,0,4,5,3,6,1,6,0,5]], K:[[0,0,0,6],[4,0,0,4],[1.3,3,4,6]],
    L:[[0,0,0,6,4,6]], M:[[0,6,0,0,2,3,4,0,4,6]], N:[[0,6,0,0,4,6,4,0]], O:[O], P:[P],
    Q:[O,[2.4,4,4,6]], R:[P,[2,3,4,6]], S:[[4,1,3,0,1,0,0,1,0,2,1,3,3,3,4,4,4,5,3,6,1,6,0,5]],
    T:[[0,0,4,0],[2,0,2,6]], U:[[0,0,0,5,1,6,3,6,4,5,4,0]], V:[[0,0,2,6,4,0]], W:[[0,0,1,6,2,3,3,6,4,0]],
    X:[[0,0,4,6],[4,0,0,6]], Y:[[0,0,2,3,4,0],[2,3,2,6]], Z:[[0,0,4,0,0,6,4,6]],
    '0':[O,[4,1,0,5]], '1':[[1,1,2,0,2,6],[1,6,3,6]], '2':[[0,1,1,0,3,0,4,1,4,2,0,6,4,6]],
    '3':[[0,0,4,0,2,2,3,2,4,3,4,5,3,6,1,6,0,5]], '4':[[3,6,3,0,0,4,4,4]],
    '5':[[4,0,0,0,0,3,3,3,4,4,4,5,3,6,0,6]], '6':[[3,0,1,0,0,1,0,5,1,6,3,6,4,5,4,4,3,3,0,3]],
    '7':[[0,0,4,0,1,6]], '8':[[1,0,3,0,4,1,4,2,3,3,1,3,0,2,0,1,1,0],[1,3,0,4,0,5,1,6,3,6,4,5,4,4,3,3]],
    '9':[[4,3,1,3,0,2,0,1,1,0,3,0,4,1,4,5,3,6,1,6]],
    '.':[[1.6,6,2.4,6]], '-':[[1,3,3,3]], '/':[[0,6,4,0]], ':':[[2,1.6,2,2.2],[2,4.4,2,5]],
    '+':[[2,1,2,5],[0,3,4,3]], '>':[[1,1,3,3,1,5]], '<':[[3,1,1,3,3,5]], '·':[[1.7,3,2.3,3]],
    "'":[[2,0,2,1.6]], '&':[[4,6,1,2,1,1,2,0,3,1,3,2,0,4,0,5,1,6,2,6,4,4]], ',':[[2,5.4,1.5,6.6]], ' ':[]
  };

  const DPR = () => Math.min(window.devicePixelRatio || 1, 2);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  class Phos {
    constructor(canvas, opt = {}) {
      this.cv = canvas;
      this.cx = canvas.getContext('2d', opt.cpu ? { willReadFrequently: true } : undefined);
      this.persist = opt.persist ?? 0.8;   // afterimage: share of last frame kept
      this.rgb = opt.rgb || [255, 74, 30];
      this.wob = opt.wobble ?? 0.7;        // px of hand-drawn wobble
      this.opaque = !!opt.opaque;          // black screen of its own, vs. an overlay
      this.w = 1; this.h = 1; this.d = 1;
      this.batches = new Map();
      this.t = 0; this.flick = 1;
    }
    resize(w, h) {
      const d = DPR();
      this.w = w; this.h = h; this.d = d;
      this.cv.width = Math.max(1, Math.round(w * d));
      this.cv.height = Math.max(1, Math.round(h * d));
      this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
      this.clear();
    }
    clear() { const c = this.cx; c.setTransform(1,0,0,1,0,0); c.clearRect(0, 0, this.cv.width, this.cv.height); if (this.opaque) { c.fillStyle = '#000'; c.fillRect(0, 0, this.cv.width, this.cv.height); } }
    begin(t) {
      this.t = t;
      const c = this.cx, p = reduce.matches ? 0 : this.persist;
      c.setTransform(1,0,0,1,0,0);
      if (this.opaque) {
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = `rgba(0,0,0,${1 - p})`;
        c.fillRect(0, 0, this.cv.width, this.cv.height);
        // lift the floor a hair so faded trails reach true black instead of sticking as ghosts
        c.globalCompositeOperation = 'color-burn';
        c.fillStyle = 'rgb(249,249,249)';
        c.fillRect(0, 0, this.cv.width, this.cv.height);
      } else {
        c.globalCompositeOperation = 'destination-out';
        c.fillStyle = `rgba(0,0,0,${1 - p})`;
        c.fillRect(0, 0, this.cv.width, this.cv.height);
      }
      // flicker: a gentle shimmer plus the odd dip, like an aging tube
      const r = Math.random();
      this.flick = reduce.matches ? 1 : 0.93 + 0.07 * Math.sin(t * 61) * Math.sin(t * 7.3) + (r < 0.015 ? -0.25 : 0);
      this.gain = 1 - p;
      this.batches.clear();
    }
    _key(i, rgb) { return (rgb ? rgb.join(',') : '') + '|' + (Math.round(i * 10) / 10); }
    _path(i, rgb) {
      const k = this._key(i, rgb);
      let b = this.batches.get(k);
      if (!b) { b = { i: Math.round(i * 10) / 10, rgb: rgb || this.rgb, p: new Path2D() }; this.batches.set(k, b); }
      return b.p;
    }
    // wobble: slow, smooth drift so lines feel hand-steered, not noisy
    wx(x, y) { return x + this.wob * Math.sin(y * 0.031 + this.t * 2.1) + 0.35 * this.wob * Math.sin(y * 0.11 - this.t * 3.7); }
    wy(x, y) { return y + this.wob * Math.sin(x * 0.027 - this.t * 1.7) + 0.35 * this.wob * Math.sin(x * 0.09 + this.t * 3.1); }
    // pts: flat [x,y,x,y...] in CSS px
    poly(pts, i = 1, closed = false, rgb) {
      if (i <= 0.02 || pts.length < 4) return;
      const p = this._path(i, rgb), d = this.d;
      p.moveTo(this.wx(pts[0], pts[1]) * d, this.wy(pts[0], pts[1]) * d);
      for (let k = 2; k < pts.length; k += 2) p.lineTo(this.wx(pts[k], pts[k + 1]) * d, this.wy(pts[k], pts[k + 1]) * d);
      if (closed) p.closePath();
    }
    line(x1, y1, x2, y2, i = 1, rgb) { this.poly([x1, y1, x2, y2], i, false, rgb); }
    rect(x, y, w, h, i = 1) { this.poly([x, y, x + w, y, x + w, y + h, x, y + h], i, true); }
    circle(x, y, r, i = 1, seg = 40, a0 = 0, a1 = Math.PI * 2, sy = 1) {
      const pts = [];
      for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg; pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r * sy); }
      this.poly(pts, i);
    }
    brackets(x, y, w, h, s, i = 1) {
      this.poly([x, y + s, x, y, x + s, y], i); this.poly([x + w - s, y, x + w, y, x + w, y + s], i);
      this.poly([x + w, y + h - s, x + w, y + h, x + w - s, y + h], i); this.poly([x + s, y + h, x, y + h, x, y + h - s], i);
    }
    textWidth(str, h) { return str.length * h * 0.92 - h * 0.25; }
    text(str, x, y, h, i = 1, align = 'left', reveal = 1) {
      str = String(str).toUpperCase();
      const u = h / 6, adv = h * 0.92;
      const w = this.textWidth(str, h);
      let ox = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
      const n = Math.ceil(str.length * reveal);
      for (let c = 0; c < n; c++) {
        const g = F[str[c]] || [];
        for (const s of g) { const pts = []; for (let k = 0; k < s.length; k += 2) pts.push(ox + s[k] * u, y + s[k + 1] * u); this.poly(pts, i); }
        ox += adv;
      }
      return w;
    }
    // stroke everything gathered this frame: wide faint glow, mid bloom, hot core
    end() {
      const c = this.cx, d = this.d, g = this.gain, f = this.flick;
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (const b of this.batches.values()) {
        const [r, gg, bb] = b.rgb, I = Math.min(1.6, b.i) * f;
        c.strokeStyle = `rgba(${r},${gg},${bb},${0.13 * I * g})`; c.lineWidth = 11 * d; c.stroke(b.p);
        c.strokeStyle = `rgba(${r},${gg},${bb},${0.42 * I * g})`; c.lineWidth = 4.4 * d; c.stroke(b.p);
        c.strokeStyle = `rgba(255,${Math.min(255, gg + 120)},${Math.min(255, bb + 90)},${0.95 * I * g})`; c.lineWidth = 2 * d; c.stroke(b.p);
      }
      c.globalCompositeOperation = 'source-over';
    }
  }
  Phos.font = F;
  Phos.reduce = reduce;
  window.Phos = Phos;

  // Shared helpers
  window.ease = {
    out: t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3),
    in: t => Math.pow(Math.min(1, Math.max(0, t)), 3),
    io: t => { t = Math.min(1, Math.max(0, t)); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
    seg: (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)))
  };

  // Runs a stage loop only while it is on screen; calls onFirstView once.
  window.stageLoop = function (el, frame, onFirstView) {
    let on = false, raf = 0, seen = false, last = performance.now();
    const tick = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame(now / 1000, dt); if (on) raf = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(es => {
      for (const e of es) {
        const vis = e.isIntersecting && e.intersectionRatio > 0.15;
        if (vis && !seen && e.intersectionRatio > 0.45) { seen = true; onFirstView && onFirstView(); }
        if (vis && !on) { on = true; last = performance.now(); raf = requestAnimationFrame(tick); }
        if (!vis && on) { on = false; cancelAnimationFrame(raf); }
      }
    }, { threshold: [0, 0.15, 0.45, 0.6] });
    io.observe(el);
    return { get running() { return on; } };
  };
})();


// instrument lettering: Hershey Simplex instead of the 4x6 pre-vis font
Phos.prototype.textWidth = function (str, h) { return HERSHEY.width(str, h); };
Phos.prototype.text = function (str, x, y, h, i = 1, align = 'left', reveal = 1) {
  str = String(str); const n = Math.ceil(str.length * reveal);
  for (const p of HERSHEY.lines(str, x, y, h, align, n)) this.poly(p, i);
  return HERSHEY.width(str, h);
};

/* Shared wiring: kinds of work, fullscreen, replay, resize. */
{
  window.KINDS = {
    LOGO: { name: 'Brand identity', short: 'LOGO' },
    '3D': { name: '3D', short: '3D' },
    WEB: { name: 'Website design', short: 'WEB' },
    BRAND: { name: 'Brand assets', short: 'BRAND' }
  };
  window.phLabel = (k, n) => `CRYO · ${KINDS[k].name.toUpperCase()} · placeholder${n ? ' ' + n : ''}`;
  window.setPh = (el, text) => { const s = el.querySelector('span') || el; s.textContent = text; };

  window.wireStage = function (stage, { onReplay, onResize }) {
    const fsBtn = stage.querySelector('[data-fs]');
    const rpBtn = stage.querySelector('[data-replay]');
    const label = () => {
      const on = document.fullscreenElement === stage || stage.classList.contains('pfs');
      fsBtn.textContent = on ? 'Exit fullscreen' : 'Fullscreen';
    };
    fsBtn.addEventListener('click', async e => {
      e.stopPropagation();
      if (document.fullscreenElement === stage) { document.exitFullscreen().catch(() => {}); return; }
      if (stage.classList.contains('pfs')) { stage.classList.remove('pfs'); document.body.style.overflow = ''; label(); return; }
      try {
        if (!stage.requestFullscreen) throw 0;
        await stage.requestFullscreen();
      } catch (_) {
        stage.classList.add('pfs'); document.body.style.overflow = 'hidden';
      }
      label();
    });
    document.addEventListener('fullscreenchange', label);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && stage.classList.contains('pfs')) { stage.classList.remove('pfs'); document.body.style.overflow = ''; label(); }
    });
    rpBtn.addEventListener('click', e => { e.stopPropagation(); onReplay(); });
    stage._replay = onReplay;
    for (const b of stage.querySelectorAll('.ctl button')) b.addEventListener('pointerdown', e => e.stopPropagation());
    const ro = new ResizeObserver(() => onResize(stage.clientWidth, stage.clientHeight));
    ro.observe(stage);
    onResize(stage.clientWidth, stage.clientHeight);
  };

  // Hides the hint once someone has interacted with a stage.
  window.hideHint = stage => { const h = stage.querySelector('.hint'); if (h) h.style.opacity = 0; };
}


/* The war-room screen: a colour navigation chart with real planet images, shown on a curved CRT.
   The chart and planets are drawn on one canvas, the red-orange line work on a second (phosphor) canvas,
   and a WebGL pass puts both through the tube: barrel curve, colour fringe, bloom, scanlines, mask, flicker. */
{
  const st = document.getElementById('disp'), SEAT = window.SEAT;
  const screen = st, glc = screen.querySelector('canvas.gl'), endCard = { classList: { add() {}, remove() {} }, addEventListener() {} };
  const hideHint = () => {};
  const { out, io, seg, clamp } = window.ease;
  const reduce = Phos.reduce;

  const img = src => { const i = new Image(); let n = 0; i.onerror = () => { if (n++ < 4) setTimeout(() => { i.src = src + '?r=' + n; }, 700 * n); }; i.src = src; return i; };   // a busy CDN gets asked again
  const PLANETS = { home: img('img/planet-home.webp'), cryo: img('img/planet-cryo.webp'), rovner: img('img/planet-rovner.webp') };

  // Systems. Two layouts: a landscape sheet and a portrait sheet for phones.
  const SYS = [
    { id: 'home', name: 'QUARRY', sub: 'QRY-000', L: [0.17, 0.66], P: [0.26, 0.85] },
    { id: 'rovner', name: 'ROVNER & CO', sub: 'RVN-002', L: [0.45, 0.28], P: [0.70, 0.55] },
    { id: 'cryo', name: 'CRYO', sub: 'CRY-001', L: [0.75, 0.42], P: [0.36, 0.22] },
    { id: 'u1', name: '', L: [0.58, 0.75], P: [0.78, 0.80] },
    { id: 'u2', name: '', L: [0.88, 0.70], P: [0.75, 0.12] },
    { id: 'u3', name: '', L: [0.31, 0.47], P: [0.22, 0.52] }
  ];
  const byId = Object.fromEntries(SYS.map(s => [s.id, s]));
  const LANES = [['home', 'u3'], ['u3', 'rovner'], ['u3', 'cryo'], ['rovner', 'cryo'], ['home', 'u1'], ['u1', 'u2'], ['u1', 'cryo'], ['cryo', 'u2']];
  const ROUTES = { cryo: ['home', 'u3', 'cryo'], rovner: ['home', 'u3', 'rovner'] };
  const real = s => !!PLANETS[s.id];

  // ---------- the printed chart (colour) ----------
  const rng = seed => { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  function noise2(seed) {
    const R = rng(seed), P = new Float32Array(65536); for (let i = 0; i < P.length; i++) P[i] = R();
    const at = (x, y) => P[((y & 255) << 8) | (x & 255)], mix = (a, b, t) => a + (b - a) * t;
    const n = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return mix(mix(at(xi, yi), at(xi + 1, yi), u), mix(at(xi, yi + 1), at(xi + 1, yi + 1), u), v); };
    return (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * n(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };
  }
  const MONO = s => s;   // sheet lettering is stroked: 'font' is just the cap height
  const HT = (x, str, px, py) => { const h = x.font_h * 0.78; x.save(); x.strokeStyle = x.fillStyle; x.lineWidth = Math.max(1.1, h * 0.085); x.lineCap = 'round'; x.lineJoin = 'round'; HERSHEY.stroke(x, str, px, py - h, h, x.textAlign === 'center' ? 'center' : 'left'); x.restore(); };
  const INK = 'rgba(214,226,240,';
  const sheets = {};
  function printChart(port) {
    const BW = port ? 1400 : 2400, BH = port ? 2200 : 1350, key = port ? 'P' : 'L';
    const c = document.createElement('canvas'); c.width = BW; c.height = BH; const x = c.getContext('2d', { willReadFrequently: true });
    const R = rng(port ? 41 : 77), N = noise2(5), N2 = noise2(19), N3 = noise2(31);
    const band = (u, v) => port ? Math.exp(-Math.pow((u - 0.5 + (v - 0.5) * 0.4) * 3, 2)) : Math.exp(-Math.pow((v - 0.52 + (u - 0.5) * 0.35) * 3, 2));
    x.fillStyle = '#03050b'; x.fillRect(0, 0, BW, BH);
    // nebula and dust in colour
    const fw = port ? 175 : 300, fh = port ? 275 : 169, im = x.createImageData(fw, fh);
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const u = i / fw, v = j / fh, b = band(u, v), k = (j * fw + i) * 4;
      const n = N(u * 5, v * 3), n2 = N2(u * 9 + 3, v * 6), n3 = N3(u * 4 + 7, v * 4 + 2);
      const neb = clamp((n - 0.42) * 2.6, 0, 1) * (0.3 + b * 0.9), dust = clamp(n2 * b * 1.3 - 0.3, 0, 1), hue = n3;
      // teal-blue to magenta-rose nebulosity, with brown dust lanes
      im.data[k] = 4 + neb * (hue > 0.5 ? 120 : 30) + dust * 40;
      im.data[k + 1] = 6 + neb * (hue > 0.5 ? 34 : 70) + dust * 26;
      im.data[k + 2] = 14 + neb * (hue > 0.5 ? 96 : 120) + dust * 18;
      im.data[k + 3] = 255;
    }
    const fc = document.createElement('canvas'); fc.width = fw; fc.height = fh; fc.getContext('2d').putImageData(im, 0, 0);
    x.save(); x.imageSmoothingQuality = 'high'; x.filter = 'blur(6px)'; x.drawImage(fc, 0, 0, BW, BH); x.restore();
    // graticule
    x.strokeStyle = INK + '.07)'; x.lineWidth = 1.2;
    const gs = port ? 140 : 150;
    for (let gx = gs / 2; gx < BW; gx += gs) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx + (port ? 0 : 30), BH); x.stroke(); }
    for (let gy = gs / 2; gy < BH; gy += gs) { x.beginPath(); x.moveTo(0, gy); x.quadraticCurveTo(BW / 2, gy - 26, BW, gy); x.stroke(); }
    x.fillStyle = INK + '.35)'; x.font_h = MONO(15);
    for (let gx = gs / 2, k = 0; gx < BW - 60; gx += gs, k++) HT(x, `${String(k * 2).padStart(2, '0')}h`, gx + 4, BH - 30);
    for (let gy = gs / 2, k = 0; gy < BH - 60; gy += gs, k++) HT(x, `${30 - k * 8}°`, 30, gy - 6);
    // stars by magnitude and colour
    const stars = [];
    for (let i = 0; i < (port ? 2600 : 3600); i++) { const m = 1.3 + Math.pow(R(), 0.4) * 6.3, sx = R() * BW, sy = R() * BH; if (R() > 0.3 + band(sx / BW, sy / BH) * 0.7) continue; stars.push({ x: sx, y: sy, m, c: R() }); }
    stars.sort((a, b) => b.m - a.m).forEach(s => {
      const r = Math.max(0.6, (7.8 - s.m) * 0.8), col = s.c < 0.15 ? '170,200,255' : s.c > 0.9 ? '255,190,140' : s.c > 0.75 ? '255,236,200' : '240,242,250';
      if (s.m < 2.8) { const g = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 6); g.addColorStop(0, `rgba(${col},.45)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(s.x - r * 6, s.y - r * 6, r * 12, r * 12); }
      x.fillStyle = `rgba(${col},${clamp(1.3 - s.m * 0.13, 0.08, 1)})`; x.beginPath(); x.arc(s.x, s.y, r, 0, 7); x.fill();
      if (s.m < 2.6 && R() < 0.35) { x.fillStyle = INK + '.38)'; x.font_h = MONO(14); HT(x, `${'ABGDEZHT'[R() * 8 | 0]} ${100 + (R() * 900 | 0)}`, s.x + r + 5, s.y + 4); }
    });
    // clusters and galaxies, faint
    for (let i = 0; i < 8; i++) { const px = R() * BW, py = R() * BH; x.strokeStyle = INK + '.3)'; x.setLineDash([3, 5]); x.beginPath(); x.arc(px, py, 18 + R() * 18, 0, 7); x.stroke(); x.setLineDash([]); }
    for (let i = 0; i < 6; i++) { const px = R() * BW, py = R() * BH; x.save(); x.translate(px, py); x.rotate(R() * 3); const g = x.createRadialGradient(0, 0, 0, 0, 0, 18); g.addColorStop(0, 'rgba(230,220,255,.5)'); g.addColorStop(1, 'rgba(230,220,255,0)'); x.scale(1, 0.35); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 18, 0, 7); x.fill(); x.restore(); }
    // sectors
    const P = s => { const p = port ? s.P : s.L; return [p[0] * BW, p[1] * BH]; };
    x.strokeStyle = INK + '.16)'; x.lineWidth = 2; x.setLineDash([12, 10]);
    x.beginPath(); if (port) { x.moveTo(0, BH * 0.4); x.lineTo(BW * 0.55, BH * 0.36); x.lineTo(BW, BH * 0.3); } else { x.moveTo(BW * 0.6, 0); x.lineTo(BW * 0.58, BH * 0.35); x.lineTo(BW * 0.66, BH); } x.stroke(); x.setLineDash([]);
    x.fillStyle = INK + '.22)'; x.font_h = MONO(22);
    HT(x, 'H O M E   R E A C H', port ? 60 : 70, port ? BH * 0.62 : BH * 0.16);
    HT(x, 'O U T E R   D R I F T', port ? BW * 0.45 : BW * 0.66, port ? BH * 0.33 : BH * 0.16);
    // hyperlanes with ticks and distances
    LANES.forEach(([a, b]) => {
      const [ax, ay] = P(byId[a]), [bx, by] = P(byId[b]), L = Math.hypot(bx - ax, by - ay);
      x.strokeStyle = INK + '.2)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
      const nx = -(by - ay) / L, ny = (bx - ax) / L;
      for (let d = 40; d < L - 40; d += 44) { const px = ax + (bx - ax) * d / L, py = ay + (by - ay) * d / L; x.beginPath(); x.moveTo(px - nx * 4, py - ny * 4); x.lineTo(px + nx * 4, py + ny * 4); x.stroke(); }
      x.save(); x.translate((ax + bx) / 2, (ay + by) / 2); let ang = Math.atan2(by - ay, bx - ax); if (Math.abs(ang) > Math.PI / 2) ang += Math.PI; x.rotate(ang);
      x.fillStyle = INK + '.42)'; x.font_h = MONO(15); x.textAlign = 'center'; HT(x, `${(L / 2400 * 60).toFixed(1)} LY`, 0, -9); x.restore();
    });
    // catalogue numbers under each system
    SYS.forEach(s => { const [px, py] = P(s); x.fillStyle = INK + '.34)'; x.font_h = MONO(14); if (s.sub) HT(x, s.sub, px + 26, py + 34); });
    // border ticks
    x.strokeStyle = INK + '.3)'; x.lineWidth = 1.4; x.strokeRect(16, 16, BW - 32, BH - 32);
    for (let i = 0; i <= 120; i++) { const px = 16 + (BW - 32) * i / 120, l = i % 10 ? 6 : 14; x.beginPath(); x.moveTo(px, 16); x.lineTo(px, 16 + l); x.moveTo(px, BH - 16); x.lineTo(px, BH - 16 - l); x.stroke(); }
    for (let i = 0; i <= 80; i++) { const py = 16 + (BH - 32) * i / 80, l = i % 10 ? 6 : 14; x.beginPath(); x.moveTo(16, py); x.lineTo(16 + l, py); x.moveTo(BW - 16, py); x.lineTo(BW - 16 - l, py); x.stroke(); }
    // Imperial patrol lanes: grey, dashed, and where our courses bend
    const PAT = port ? [[[0.28, 0.60], [0.62, 0.70], [1.0, 0.74]], [[0.0, 0.36], [0.2, 0.30], [0.52, 0.04]]] : [[[0.40, 0.50], [0.46, 0.74], [0.50, 1.0]], [[0.60, 0.0], [0.80, 0.24], [1.0, 0.33]]];
    PAT.forEach((pl, k) => {
      x.strokeStyle = 'rgba(141,143,140,.5)'; x.lineWidth = 2.4; x.setLineDash([16, 11]); x.beginPath(); pl.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](q[0] * BW, q[1] * BH)); x.stroke(); x.setLineDash([]);
      const a0 = pl[0], a1 = pl[1]; x.save(); x.translate((a0[0] * 0.45 + a1[0] * 0.55) * BW, (a0[1] * 0.45 + a1[1] * 0.55) * BH); let an = Math.atan2((a1[1] - a0[1]) * BH, (a1[0] - a0[0]) * BW); if (Math.abs(an) > Math.PI / 2) an += Math.PI; x.rotate(an);
      x.fillStyle = 'rgba(141,143,140,.6)'; x.font_h = 15; x.textAlign = 'center'; HT(x, 'IMPERIAL PATROL', 0, -12); x.restore();
    });
    sheets[key] = { c, BW, BH, port };
    return sheets[key];
  }

  // ---------- canvases ----------
  const ccv = document.createElement('canvas'), cx = ccv.getContext('2d', { willReadFrequently: true });   // colour image
  const ocv = document.createElement('canvas');                             // phosphor overlay
  const P = new Phos(ocv, { persist: 0.84, wobble: 0.5, cpu: true });
  let SW = 1, SH = 1, D = 1, sheet = null, gl = null, prog = null, texC = null, texO = null, U = {};

  function initGL() {
    try { gl = glc.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false }); } catch (_) { gl = null; }
    if (!gl) { // fall back to the plain canvases with CSS scanlines
      glc.replaceWith(ccv); ccv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
      ocv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; screen.insertBefore(ocv, ccv.nextSibling);
      screen.classList.add('nogl'); return;
    }
    const vs = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
    const fs = `precision mediump float;
uniform sampler2D uC,uO;uniform vec2 uR;uniform float uT,uPow,uFlash,uK,uD;varying vec2 v;
vec2 warp(vec2 u,float k){vec2 c=u-.5;float r=dot(c,c);return c*(1.+k*r)*(1.-k*.22)+.5;}
float rnd(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  float sq=max(uPow,.004);
  vec2 u=vec2(v.x,(v.y-.5)/sq+.5);
  vec2 w=warp(u,uK);
  if(w.x<0.||w.x>1.||w.y<0.||w.y>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec3 col=vec3(texture2D(uC,warp(u,uK*1.04)).r,texture2D(uC,w).g,texture2D(uC,warp(u,uK*.96)).b);
  vec2 px=uD/uR;vec3 bl=vec3(0.);vec4 og=vec4(0.);
  for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 d=vec2(cos(a),sin(a));
    bl+=texture2D(uC,w+d*px*4.).rgb+texture2D(uC,w+d*px*10.).rgb;
    og+=texture2D(uO,w+d*px*3.)+texture2D(uO,w+d*px*8.);}
  bl/=16.;og/=16.;
  col+=max(bl-.32,0.)*.9;
  vec4 o=texture2D(uO,w);
  col=col*(1.-o.a*.55)+o.rgb*o.a*1.2+og.rgb*og.a*.9;
  float sl=.74+.26*sin(gl_FragCoord.y*3.14159/(1.5*uD));
  col*=sl;
  float m=mod(gl_FragCoord.x/uD,3.);
  col*=vec3(m<1.?1.08:.9,(m>=1.&&m<2.)?1.08:.9,m>=2.?1.08:.9);
  vec2 e=w*(1.-w);col*=pow(clamp(e.x*e.y*18.,0.,1.),.3);
  col*=.965+.035*sin(uT*113.)*sin(uT*7.);
  col+=(rnd(gl_FragCoord.xy+fract(uT)*91.)-.5)*.045;
  col+=vec3(.9,.95,1.)*(1.-uPow)*.8;
  col=mix(col,vec3(.92,.95,1.),uFlash);
  gl_FragColor=vec4(col,1.);
}`;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog); gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const mk = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    texC = mk(0); texO = mk(1);
    for (const n of ['uC', 'uO', 'uR', 'uT', 'uPow', 'uFlash', 'uK', 'uD']) U[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(U.uC, 0); gl.uniform1i(U.uO, 1);
  }
  const K = 0.16; // barrel strength, shared with the pointer mapping
  const warp = (u, v) => { const cx2 = u - 0.5, cy2 = v - 0.5, r = cx2 * cx2 + cy2 * cy2, f = (1 + K * r) * (1 - K * 0.22); return [cx2 * f + 0.5, cy2 * f + 0.5]; };

  function resize() {
    const r = screen.getBoundingClientRect();
    SW = Math.max(1, r.width); SH = Math.max(1, r.height);
    D = Math.min(devicePixelRatio || 1, 1.5, 2000 / SW);
    ccv.width = Math.round(SW * D); ccv.height = Math.round(SH * D); cx.setTransform(D, 0, 0, D, 0, 0);
    P.resize(SW, SH); P.d = D; ocv.width = Math.round(SW * D); ocv.height = Math.round(SH * D);
    if (gl) { glc.width = Math.round(SW * D); glc.height = Math.round(SH * D); gl.viewport(0, 0, glc.width, glc.height); }
    const port = SW / SH < 0.9;
    sheet = sheets[port ? 'P' : 'L'] || null;
    if (!sheet && fontsReady) sheet = printChart(port);
  }

  // ---------- state ----------
  let T = 0, t0 = 0, phase = 'wait', hot = null, tapHot = null, target = null, plotT = 0, jumpT = 0;
  let mx = 0.5, my = 0.5, smx = 0.5, smy = 0.5, mouse = null, fontsReady = false;
  const view = { z: 1.04, cx: 0.5, cy: 0.5 };
  const JS = Array.from({ length: 260 }, (_, i) => ({ a: Math.random() * 6.283, r: 0.04 + Math.random() * 0.9, m: Math.random() }));

  // chart fraction -> screen px, given the current view
  function viewParams() {
    const BW = sheet.BW, BH = sheet.BH, fit = Math.max(SW / BW, SH / BH) * view.z;
    const vw = SW / fit, vh = SH / fit;
    let x0 = view.cx * BW - vw / 2 + (smx - 0.5) * 14 / fit + Math.sin(T * 0.07) * 8 / fit;
    let y0 = view.cy * BH - vh / 2 + (smy - 0.5) * 10 / fit + Math.sin(T * 0.05) * 6 / fit;
    x0 = clamp(x0, 0, BW - vw); y0 = clamp(y0, 0, BH - vh);
    return { fit, x0, y0, vw, vh, BW, BH };
  }
  let VP = null, ticked = 0;
  SYS.filter(s => PLANETS[s.id]).forEach((s, n) => (s.n = n));
  function setHot(s) { if (s === hot) return; hot = s; if (s) s.hotT = T; SEAT.hover(s ? s.id : null); }
  const toS = s => { const p = sheet.port ? s.P : s.L; return [(p[0] * VP.BW - VP.x0) * VP.fit, (p[1] * VP.BH - VP.y0) * VP.fit]; };
  const pr = () => Math.max(10, Math.min(SW, SH) * 0.03);

  function start() {
    phase = 'boot'; T = t0 = performance.now() / 1000; hot = tapHot = target = null; SEAT.hover(null);
    view.z = 1.04; view.cx = view.cy = 0.5; endCard.classList.remove('on');
    P.clear(); ticked = 0;
  }
  function plot(s) {
    if (!ROUTES[s.id] || phase !== 'idle') return;
    target = s; phase = 'plot'; plotT = T; setHot(s); tapHot = null; SEAT.plot(s.id);
  }

  // ---------- drawing ----------
  function drawPlanet(s, x, y, r, a) {
    const im = PLANETS[s.id];
    if (!im || !im.complete || !im.naturalWidth) return;
    const size = r / 0.33; // the disc fills ~66% of each plate
    cx.save(); cx.globalAlpha = a; cx.globalCompositeOperation = 'screen';
    cx.drawImage(im, x - size / 2, y - size / 2, size, size);
    cx.restore();
  }
  function drawLiveView(s, k) {
    if (k <= 0.01) return;
    const [sx, sy] = toS(s), port = SW < 600 || sheet.port;
    const w = port ? Math.min(SW * 0.62, 260) : Math.min(SW * 0.3, 340), h = w * 0.94;
    let px = sx > SW * 0.5 ? sx - w - 70 : sx + 70, py = clamp(sy - h / 2, 40, SH - h - 40);
    if (port) { px = clamp(sx - w / 2, 24, SW - w - 24); py = sy > SH * 0.5 ? sy - h - 54 : sy + 54; py = clamp(py, 30, SH - h - 30); }
    s.lv = { px, py, w, h };
    cx.save(); cx.globalAlpha = k;
    cx.fillStyle = 'rgba(2,3,7,.9)'; cx.fillRect(px, py, w, h);
    // the world, larger and alive: slow drift and breathing scale
    const r = w * 0.36, ccx = px + w / 2 + Math.sin(T * 0.3) * 3, ccy = py + w * 0.46;
    const g = cx.createRadialGradient(ccx, ccy, r * 0.9, ccx, ccy, r * 1.35);
    g.addColorStop(0, s.id === 'cryo' ? 'rgba(150,190,255,.25)' : s.id === 'rovner' ? 'rgba(255,200,140,.22)' : 'rgba(255,140,90,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g; cx.fillRect(px, py, w, w);
    drawPlanet(s, ccx, ccy, r * (1 + 0.02 * Math.sin(T * 0.5)), 1);
    if (0) { // navseat: no placeholder plate on the ship's display
    const lh = h - w * 0.92 - 14, ly = py + w * 0.92;
    cx.fillStyle = '#7d7c77'; cx.fillRect(px + 12, ly, w - 24, lh);
    cx.strokeStyle = 'rgba(255,255,255,.08)'; cx.lineWidth = 2;
    for (let q = -lh; q < w; q += 12) { cx.beginPath(); cx.moveTo(px + 12 + q, ly + lh); cx.lineTo(px + 12 + q + lh, ly); cx.stroke(); }
    cx.fillStyle = '#1d1d1c'; cx.font = `500 ${Math.max(10, w * 0.038)}px Archivo, Arial, sans-serif`;
    cx.save(); cx.beginPath(); cx.rect(px + 12, ly, w - 24, lh); cx.clip(); cx.fillText(s.logo, px + 22, ly + lh - 10); cx.restore();
    }
    cx.restore();
  }

  function frame(now, dt) {
    T = now;
    if (phase === 'wait' || !sheet) { if (!sheet && fontsReady) resize(); return; }
    smx += (mx - smx) * Math.min(1, dt * 2); smy += (my - smy) * Math.min(1, dt * 2);
    const u = T - t0;
    let pow = 1, flash = 0;
    if (phase === 'boot') {
      pow = reduce.matches ? 1 : out(seg(u, 0.1, 0.75));
      if (u > 3.2) { phase = 'idle'; SEAT.booted(); }
    }
    let pp = 0, jp = 0;
    if (phase === 'plot') {
      pp = seg(T - plotT, 0, 1.9);
      const [tx, ty] = (target.P && sheet.port ? target.P : target.L);
      const zz = io(seg(T - plotT, 2.0, 2.7));
      view.z = 1.04 + 0.5 * zz; view.cx = 0.5 + (tx - 0.5) * zz; view.cy = 0.5 + (ty - 0.5) * zz;
      if (T - plotT > 2.75) { phase = 'jump'; jumpT = T; SEAT.jump(target.id); }
    }
    if (phase === 'jump') {
      jp = seg(T - jumpT, 0, 1.3);
      view.z = 1.54 + jp * 0.6;
      flash = seg(jp, 0.55, 0.8) * (1 - seg(jp, 0.85, 1));
      if (jp >= 1) { phase = 'end'; showEnd(); }
    }
    if (phase === 'end') flash = 0;
    VP = viewParams();
    // short afterimage while the view moves, long while it holds still
    P.persist = reduce.matches ? 0 : (phase === 'plot' && T - plotT > 1.95) || phase === 'jump' ? 0.45 : 0.84;

    // ---- colour image ----
    cx.fillStyle = '#02030a'; cx.fillRect(0, 0, SW, SH);
    const rev = phase === 'boot' ? out(seg(u, 0.5, 1.6)) : 1;
    cx.save(); cx.imageSmoothingQuality = 'high';
    cx.drawImage(sheet.c, VP.x0, VP.y0, VP.vw, VP.vh, 0, 0, SW, SH);
    cx.restore();
    if (rev < 1) { const yy = rev * SH; cx.fillStyle = '#02030a'; cx.fillRect(0, yy, SW, SH - yy); }
    const sysA = phase === 'boot' ? seg(u, 1.4, 2.2) : 1;
    const litA = s => (phase === 'boot' && real(s) ? (reduce.matches ? 1 : seg(u, 1.3 + s.n * 0.38, 1.42 + s.n * 0.38)) : sysA);
    if (phase === 'boot') { const k = SYS.filter(s => real(s) && litA(s) > 0).length; while (ticked < k) SEAT.tick(ticked++); }
    for (const s of SYS) {
      const [x, y] = toS(s);
      if (real(s)) {
        const big = s === hot ? 1.35 : 1;
        s.r = (s.r || pr()) + (pr() * big - (s.r || pr())) * Math.min(1, dt * 8);
        drawPlanet(s, x, y, s.r, litA(s));
      } else {
        cx.globalAlpha = sysA * 0.5; cx.fillStyle = '#8b94a3'; cx.beginPath(); cx.arc(x, y, 2.5, 0, 7); cx.fill(); cx.globalAlpha = 1;
      }
    }
    // live view of the hovered or selected world
    for (const s of SYS) {
      if (!real(s)) continue;
      const want = s === hot && phase === 'idle' ? 1 : 0;
      s.lk = (s.lk || 0) + (want - (s.lk || 0)) * Math.min(1, dt * 7);
      drawLiveView(s, s.lk);
    }
    // the jump: star streaks in the colour image
    if (phase === 'jump') {
      const len = seg(jp, 0, 0.6), R = Math.hypot(SW, SH) * 0.6;
      cx.fillStyle = `rgba(0,0,0,${len * 0.7})`; cx.fillRect(0, 0, SW, SH);
      cx.lineCap = 'round';
      for (const s of JS) {
        const r0 = s.r * R, r1 = r0 * (1 + len * (2 + s.m * 4));
        cx.strokeStyle = `rgba(${200 + s.m * 55 | 0},${222 + s.m * 30 | 0},255,${0.4 + s.m * 0.6})`; cx.lineWidth = 0.6 + s.m * 1.6 * len;
        cx.beginPath(); cx.moveTo(SW / 2 + Math.cos(s.a) * r0, SH / 2 + Math.sin(s.a) * r0); cx.lineTo(SW / 2 + Math.cos(s.a) * r1, SH / 2 + Math.sin(s.a) * r1); cx.stroke();
      }
    }

    // ---- phosphor overlay ----
    P.begin(T);
    const fa = phase === 'boot' ? out(seg(u, 1.6, 2.6)) : 1;
    if (phase !== 'jump' && phase !== 'end') {
      const m = SW < 600 ? 14 : 22, bk = (SW < 600 ? 18 : 30) * fa;
      if (fa > 0) {
        P.brackets(m, m, SW - 2 * m, SH - 2 * m, bk, 0.7);
        P.text('NAV · HOME REACH', m + 12, m + 12, SW < 600 ? 9 : 11, 0.8 * fa, 'left', fa);
        // scale bar: 10 LY at the current zoom
        const ly = 10 / 60 * 2400 * VP.fit * (sheet.port ? 1400 / 2400 : 1), bx = m + 14, by = SH - m - 16;
        P.line(bx, by, bx + ly, by, 0.9 * fa); for (let q = 0; q <= 10; q++) P.line(bx + ly * q / 10, by, bx + ly * q / 10, by - (q % 5 ? 4 : 8), 0.8 * fa);
        P.text('10 LY', bx + ly + 8, by - 8, SW < 600 ? 8 : 9, 0.8 * fa);
      }
      for (const s of SYS) {
        const [x, y] = toS(s), a = litA(s) * fa;
        if (a <= 0) continue;
        const isHot = s === hot, h = SW < 600 ? 9 : 11;
        const quiet = hot && hot !== s && hot.lk > 0.4 ? 0.35 : 1;
        if (real(s)) {
          const r = (s.r || pr()) + 6, a0 = T * 0.6 + s.L[0] * 9;
          for (let q = 0; q < 3; q++) P.circle(x, y, r, (isHot ? 1.2 : 0.7) * a * quiet, 10, a0 + q * 2.094, a0 + q * 2.094 + 1.2);
          const tw = P.textWidth(s.name, h), lx = x + r + 6 + tw > SW - 12 ? x - r - 6 - tw : x + r + 6;   // a name that would run off the glass sits on the other side
          P.text(s.name, lx, y - h - 2, h, (isHot ? 1.3 : 0.95) * a * quiet);
          // our blockade runner, on station beside each client world; a tick beside a world already logged
          if (s.id !== 'home') { const dx = x - r - 12, dy = y + r + 2; P.poly([dx, dy - 5, dx + 5, dy, dx, dy + 5, dx - 5, dy, dx, dy - 5], 0.85 * a * quiet); }
          if (SEAT.logged(s.id)) { const tx = lx + tw + 8, ty = y - h - 2; P.poly([tx, ty + h * 0.55, tx + h * 0.35, ty + h, tx + h, ty], 0.9 * a * quiet); }
          if (isHot) {
            // four corners step in from the edges in four frames: it is a machine
            const stp = reduce.matches ? 3 : Math.min(3, Math.floor((T - (s.hotT || 0)) * 24)), b = r + 10 + (3 - stp) * 16;
            P.brackets(x - b, y - b, 2 * b, 2 * b, 8, 1.2 * a);
            if (s.lv && s.lk > 0.3) {
              const { px, py, w, h: hh } = s.lv;
              P.brackets(px - 6, py - 6, w + 12, hh + 12, 16, s.lk);
              const ex = px + (px > x ? -6 : w + 6), ey = clamp(y, py, py + hh);
              P.poly([x + (ex > x ? b : -b), y, ex, ey], 0.8 * s.lk);
            }
          }
        } else {
          /* navseat: unnamed worlds are dim stars, no label */
        }
      }
      // course
      if (phase === 'plot' && target) {
        const pts = ROUTES[target.id].map(id => toS(byId[id]));
        let total = 0; const L = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); total += d; }
        let left = total * out(pp), poly = [...pts[0]], head = pts[0];
        for (let i = 1; i < pts.length && left > 0; i++) { const k2 = Math.min(1, left / L[i - 1]); head = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k2, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k2]; poly.push(...head); left -= L[i - 1]; }
        P.poly(poly, 1.4);
        P.circle(head[0], head[1], 5, 1.5, 12);
        const dist = (41.7 * (1 - out(pp))).toFixed(1);
        P.text(dist + ' LY', head[0] + 12, head[1] - 18, SW < 600 ? 9 : 11, 1.2);
        const [tx, ty] = toS(target), b = (target.r || pr()) + 16 + 10 * Math.sin(T * 6);
        P.brackets(tx - b, ty - b, 2 * b, 2 * b, 9, 1.3);
      }
      // cursor readout
      if (mouse && phase === 'idle') {
        const [ux, uy] = mouse;
        P.line(ux - 8, uy, ux - 3, uy, 0.6); P.line(ux + 3, uy, ux + 8, uy, 0.6); P.line(ux, uy - 8, ux, uy - 3, 0.6); P.line(ux, uy + 3, ux, uy + 8, 0.6);
        const cu = (VP.x0 + ux / VP.fit) / VP.BW, cv2 = (VP.y0 + uy / VP.fit) / VP.BH;
        P.text(`${(cu * 24).toFixed(1)}H ${(30 - cv2 * 60).toFixed(0)}`, ux + 12, uy + 10, 7, 0.5);
      }
    }
    P.end();

    // ---- through the tube ----
    if (gl) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texC); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ccv);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texO); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ocv);
      gl.uniform2f(U.uR, glc.width, glc.height); gl.uniform1f(U.uT, T % 1000); gl.uniform1f(U.uPow, pow); gl.uniform1f(U.uFlash, flash); gl.uniform1f(U.uK, K); gl.uniform1f(U.uD, D);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  function showEnd() {
    SEAT.end(target.id); return;
    if (window.BORING) { BORING.go(target.id === 'cryo' ? '/cryo' : '/rovner-co'); return; }
    const n = target.id === 'cryo' ? 'CRYO' : 'Rovner & Co';
    endCard.querySelector('h3').textContent = 'Arriving at ' + n;
    endCard.querySelector('p').textContent = target.id === 'cryo' ? 'Pick an arrival to see it play:' : 'The arrival mockups below use CRYO. Pick one to see it play:';
    endCard.classList.add('on');
  }
  endCard.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    if (b.dataset.back != null) { endCard.classList.remove('on'); phase = 'idle'; target = null; hot = null; view.z = 1.04; view.cx = view.cy = 0.5; return; }
    const id = b.dataset.go, sec = document.getElementById(id);
    const go = () => { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => { const s2 = sec.querySelector('.stage'); s2 && s2._replay && s2._replay(); }, 650); };
    if (document.fullscreenElement) document.exitFullscreen().then(go, go);
    else { st.classList.remove('pfs'); document.body.style.overflow = ''; go(); }
  });
  endCard.addEventListener('pointerup', e => e.stopPropagation());

  // ---------- input ----------
  function local(e) {
    const r = screen.getBoundingClientRect();
    const [wx, wy] = warp((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    return [wx * SW, wy * SH];
  }
  function hit(x, y) {
    if (!VP) return null;
    let best = null, bd = 1e9;
    for (const s of SYS) { const [sx, sy] = toS(s), d = Math.hypot(x - sx, y - sy); if (d < Math.max(30, (s.r || 0) + 14) && d < bd) { bd = d; best = s; } }
    // the open live view counts as part of its system
    if (!best && hot && hot.lv && hot.lk > 0.5) { const { px, py, w, h } = hot.lv; if (x > px && x < px + w && y > py && y < py + h) best = hot; }
    return best;
  }
  st.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = st.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height;
    if (!e.target.closest('.screen')) { mouse = null; return; }
    mouse = local(e);
    if (phase === 'idle') { setHot(hit(...mouse)); st.dataset.hot = hot ? hot.id : ''; }
  });
  st.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; mouse = null; if (phase === 'idle') setHot(null); mx = my = 0.5; });
  st.addEventListener('pointerup', e => {
    if (e.target.closest('button') || e.target.closest('.wend')) return;
    if (phase === 'boot') { t0 = T - 3.25; return; }
    if (phase !== 'idle' || !e.target.closest('.screen')) return;
    const h = hit(...local(e));
    if (e.pointerType === 'mouse') { if (h && ROUTES[h.id]) plot(h); else if (h) SEAT.refuse(h.id); return; }
    if (!h) { tapHot = null; setHot(null); return; }
    if (tapHot === h && ROUTES[h.id]) plot(h); else { tapHot = h; setHot(h); }
  });

  initGL();
  fontsReady = true;
  window.CHART = { sys: () => (VP ? SYS.map(s => { const [x, y] = toS(s); return { id: s.id, x, y }; }) : []), phase: () => phase, warp, start, frame, resize: () => resize(), plot: id => plot(byId[id]), hover: id => setHot(id ? byId[id] : null), idle: () => { phase = 'idle'; target = null; setHot(null); view.z = 1.04; view.cx = view.cy = 0.5; }, gl: () => !!gl };
  new ResizeObserver(() => resize()).observe(st);
}
