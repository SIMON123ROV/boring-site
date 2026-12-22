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
