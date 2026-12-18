// Stop-motion production-painting scenes for the open state.
// A painted plate + a cut-out ship + painted light layers, shot "on twos" at 12 fps like a stop-motion stage:
// the ship holds each pose for two frames, the paint boils between hand-warped copies, the engines flicker,
// the searchlight creeps, dust drifts past in held steps and the camera gate weaves a hair.
(() => {
  const S = window.SCENES || {}, FPS = 12;
  const $ = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = null, timer = 0, f = 0, imgs = {}, cv, cx, dpr = 1;
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;   // deterministic per-frame noise
  const hash = n => {let x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x)};
  function load(k) {
    if (imgs[k]) return imgs[k];
    const a = S[k], mk = src => {const i = new Image(); i.decoding = 'async'; i.src = src; return i};
    const o = {bg: a.bg.map(mk), ship: a.ship.map(mk), beam: a.beam.map(mk), exh: a.exh.map(mk), m: a.meta};
    o.ready = Promise.all([...o.bg, ...o.ship, ...o.beam, ...o.exh].map(i => i.decode ? i.decode().catch(() => {}) : 0));
    const r = rng(7); o.dust = Array.from({length: 46}, () => ({x: r() * 1920, y: r() * 1080, s: .6 + r() * 2.2, a: .08 + r() * .32, z: .4 + r() * 1.6}));
    return imgs[k] = o;
  }
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    if (cur) draw();
  }
  function draw() {
    const o = imgs[cur], m = o.m, W = cv.width, H = cv.height, p = Math.floor(f / 2), cyc = 36;
    // cover-fit with a focus point so phones keep the ship in view
    const fx = m.focus ? m.focus[0] : .45, fy = m.focus ? m.focus[1] : .5, portrait = W / H < .9;
    let sc, ox, oy;
    if (portrait) {  // phones: frame the whole ship in the top half, above the panel
      sc = Math.max(W / 1350, H * .44 / m.H); const pv0 = m.pivot || [760, 560];
      ox = Math.min(0, Math.max(W - m.W * sc, W / 2 - pv0[0] * sc)); oy = 46 * dpr;
    } else {sc = Math.max(W / m.W, H / m.H) * 1.012; ox = (W - m.W * sc) * fx; oy = (H - m.H * sc) * fy}
    const weave = reduce ? 0 : 1; ox += (hash(f) - .5) * 1.1 * dpr * weave; oy += (hash(f + 99) - .5) * .9 * dpr * weave;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    cx.fillStyle = '#05070b'; cx.fillRect(0, 0, W, H);
    cx.setTransform(sc, 0, 0, sc, ox, oy);
    cx.drawImage(o.bg[Math.floor(f / 3) % o.bg.length], 0, 0, m.W, m.H);
    // dust behind the ship, streaming past in held steps
    const dustAt = (front) => {for (const d of o.dust) {if ((d.z > 1.3) !== front) continue;
      const k = p * d.z * 2.2; let x = (d.x + k * .92) % (m.W + 40) - 20, y = (d.y + k * .38) % (m.H + 40) - 20;
      cx.globalAlpha = d.a * (front ? .7 : 1); cx.fillStyle = '#cfd8e6'; cx.beginPath(); cx.arc(x, y, d.s * (front ? 1.6 : 1), 0, 6.283); cx.fill()}
      cx.globalAlpha = 1};
    dustAt(false);
    // ship pose, held on twos: a slow figure-eight along its heading, a hint of roll
    const t = 2 * Math.PI * (p % cyc) / cyc, hx = -.93, hy = -.37;
    const along = reduce ? 0 : 7 * Math.sin(t), across = reduce ? 0 : 3.2 * Math.sin(2 * t), rot = reduce ? 0 : .0055 * Math.sin(t + 1);
    const pv = m.pivot || [760, 560];
    cx.save(); cx.translate(pv[0] + hx * along - hy * across, pv[1] + hy * along + hx * across); cx.rotate(rot); cx.translate(-pv[0], -pv[1]);
    // searchlight: creeps across the rock, flickers like a real lamp
    const bi = o.beam[0], ex = o.exh[0], mu = m.muzzle, nz = m.nozzle;
    cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = reduce ? 1 : .82 + .18 * hash(p * 3.1);
    cx.translate(mu[0], mu[1]); cx.rotate(reduce ? 0 : .045 * Math.sin(2 * Math.PI * (p % 48) / 48)); cx.translate(-mu[0], -mu[1]);
    cx.drawImage(bi, m.beam[0], m.beam[1]); cx.restore();
    cx.drawImage(o.ship[Math.floor(f / 2) % o.ship.length], m.ship[0], m.ship[1]);
    // engines flicker on ones, the plume breathes
    cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = reduce ? 1 : .7 + .38 * hash(f * 1.7);
    const sx = reduce ? 1 : .93 + .14 * hash(f * 2.3);
    cx.translate(nz[0], nz[1]); cx.scale(sx, 1); cx.translate(-nz[0], -nz[1]); cx.drawImage(ex, m.exh[0], m.exh[1]); cx.restore();
    cx.restore();
    dustAt(true);
    f++;
  }
  function loop() {if (!cur) return; draw()}
  window.__scene = {
    has: k => !!S[k],
    show(k) {
      if (!S[k]) return false;
      cv = cv || $('scene-c'); cx = cx || cv.getContext('2d'); const el = $('scene'), o = load(k);
      cur = k; f = 0; el.hidden = false; el.dataset.k = k;
      $('sc-cap').textContent = S[k].meta.caption || '';
      el.classList.add('on'); size(); o.ready.then(() => {if (cur !== k) return; draw();
        clearInterval(timer); if (!reduce) timer = setInterval(loop, 1000 / FPS)});
      return true;
    },
    hide() {cur = null; clearInterval(timer); const el = $('scene'); el.classList.remove('on'); setTimeout(() => {if (!cur) el.hidden = true}, 260)},
    frame(n) {if (!cur) return; f = n; draw()},
  };
  addEventListener('resize', () => cv && size());
})();
