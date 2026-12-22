/* 2 · THE MONUMENT. The click dissolves from orbit to one still, low, wide painting on the ice: a working base
   installation that does the category's job, its work painted into it. A slow push-in (4.4 s, the only camera move)
   ends INTO the work, which becomes the viewer with no cut.
   LOGO  the approach beacon: the CRYO mark on its identification panel; the lamp sweeps, the approach lights run in
   3D    the shield generator: the CRYO shot is the power cell being lowered into its bay; the shield arcs over the sky
   WEB   the relay bunker: drinkcryo.com plays on the screen wall behind the ops-cab window; the signal pulses to orbit
   BRAND the supply depot: CRYO's colours, type and hex codes painted on the pad and the cargo pods
   The four paintings are AI (FLORA, Nano Banana 3); everything on them that moves or carries the work is drawn here,
   in the paintings' own coordinates (2720 x 1530), warped to the surface, weathered, and toned with the paint under it.
   2.5D: the painted foreground rise (cut by its Depth Anything map) moves a little faster than the rest. */
import * as THREE from 'three';
import { img, startFrames, drawStart, cover, viewerAssets, drawViewer, drawViewerFrom, logo, makeShot, paintBrandPad, videoAt, grain, gl, seg, sstep, eio, eout, lerp, clamp, HELV, MONO } from './fw.js';

let S, A, LG, SHOT, POSTER;
const P = {};   // plates and their foregrounds
const PW = 2720, PH = 1530, FY0 = 918;
const T_IN = 0.35, T_SET = 1.35, T_PUSH = 1.5, T_END = 5.9, DUR = 6.6, DUR_RM = 2.6;

/* ---------- where things are on each painting (plate px) ---------- */
const M = {
  LOGO: {
    plate: 'mon-logo',
    panel: [[1519, 368], [1629, 363], [1603, 624], [1480, 611]],
    lamp: [1600, 188], beamTo: [880, 10],
    lights: [[827, 1421], [928, 1370], [1017, 1323], [1027, 1466], [1093, 1283], [1100, 1413], [1158, 1244], [1165, 1365], [1217, 1214], [1222, 1318], [1270, 1185], [1276, 1280], [1315, 1161], [1322, 1246], [1355, 1140], [1364, 1214], [1389, 1121], [1401, 1186], [1434, 1162], [1463, 1142], [1783, 1130], [1814, 1151], [1841, 1119], [1846, 1174], [1917, 1158], [1879, 1201], [1963, 1183], [2011, 1290], [2017, 1211], [1919, 1226], [1965, 1256], [2219, 1313], [2146, 1275]],
    base: [1610, 1110]
  },
  '3D': {
    plate: 'mon-3d',
    can: { cx: 1668, top: 752, bot: 942, w: 124 },
    pulley: [1665, 690],
    vents: [[640, 800], [1965, 770], [2015, 800], [560, 820]],
    column: [930, 1740, 610]
  },
  WEB: {
    plate: 'mon-web',
    win: [[1316, 922], [1641, 910], [1624, 1012], [1334, 1022]],
    signal: [704, 186],
    walk: [[1520, 1150], [1672, 1136]]
  },
  BRAND: {
    plate: 'mon-brand',
    pad: [[376, 746], [1528, 746], [1552, 946], [352, 946]],
    podA: [[1578, 893], [1667, 893], [1667, 972], [1578, 972]],
    podB: [[1613, 815], [1706, 815], [1706, 888], [1613, 888]],
    hang: { box: [1752, 718, 92, 78], pivot: [1795, 682] },
    lights: [[378, 848], [493, 917], [735, 945], [919, 950], [1335, 931], [636, 785], [856, 775], [1613, 816]]
  }
};

export const o2 = {
  dur: (c, rm) => (rm ? DUR_RM : DUR),
  async init() {
    S = await startFrames(); A = await viewerAssets(); LG = await logo('#17181b'); POSTER = await img('img/cryo-site.jpg');
    await Promise.all(Object.entries(M).map(async ([k, m]) => { P[k] = await img(`img/${m.plate}.webp`); P[k + 'f'] = await img(`img/${m.plate}-fore.webp`); }));
    try { await document.fonts.load('700 60px "Helvetica Neue"'); await document.fonts.load('700 60px "Stardos Stencil"'); } catch (e) {}
    SHOT = await shotForCanister();
    buildPanel(); buildPad(); buildPods();
  },
  frame(x, W, H, t, o) {
    const { cat, rm, phone } = o;
    if (rm) {
      drawStart(x, W, H, S, cat, phone, Math.min(t, 0.4));
      if (t > 0.45) { x.globalAlpha = sstep(0.45, 0.85, t); shot(x, W, H, cat, 2.4, 0, true); x.globalAlpha = 1; }
      if (t > 1.95) drawViewer(x, W, H, cat, A, t, sstep(1.95, 2.4, t));
      return;
    }
    if (t < T_IN) { drawStart(x, W, H, S, cat, phone, t); return; }
    const p = seg(t, T_PUSH, T_END);
    if (t < T_SET) {   // a slow dissolve: orbit gives way to the painting
      const d = sstep(T_IN, T_SET, t);
      drawStart(x, W, H, S, cat, phone, t, { lockA: 1 - d });
      x.globalAlpha = d; shot(x, W, H, cat, t, 0, false); x.globalAlpha = 1; return;
    }
    const r = shot(x, W, H, cat, t, p, false);
    if (t > T_END - 0.05) { if (cat === 'LOGO') logoReveal(x, W, H, t, r.rect, seg(t, T_END - 0.05, DUR - 0.05)); else drawViewerFrom(x, W, H, cat, A, t, r.rect, seg(t, T_END - 0.05, DUR - 0.05), { k0: r.k0, a: sstep(0, 0.3, seg(t, T_END - 0.05, DUR)) }); }
  },
  caption(t, cat, rm) {
    const what = { LOGO: 'the approach beacon: the CRYO mark on its identification panel, the lamp sweeping, the approach lights running in', '3D': 'the shield generator: the CRYO shot is the power cell being lowered into its bay; the shield arcs over the sky', WEB: 'the relay bunker: drinkcryo.com on the screen wall behind the ops-cab window, the signal pulsing to orbit', BRAND: 'the supply depot: CRYO\'s colours, type and hex codes painted on the pad and the cargo pods' }[cat];
    if (rm) return t < 0.45 ? 'Reduced motion: the lock holds.' : t < 1.95 ? `Cross-fade to the painting, held still: ${what}.` : 'Cross-fade to the viewer.';
    if (t < T_IN) return '0.0 s · The click. The scanner locks on the tag.';
    if (t < T_SET) return '0.35 s · A slow one-second dissolve from orbit to the ice.';
    if (t < T_END - 1.6) return `1.35 s · One still, low, wide painting: ${what}. A slow push begins.`;
    if (t < T_END) return '4.3 s · The push closes in on the work; the painting falls away around it.';
    return '5.9 s · The work fills the frame and becomes the viewer. No cut.';
  },
  cues(cat, rm) {
    const q = [[0, (a, w, b) => { a.click(b, w, 0.35, 3000); a.beep(b, w + 0.01, 1400, 0.05, 0.1, 'square'); }], [0.13, (a, w, b) => a.beep(b, w, 1870, 0.08, 0.09, 'square')]];
    if (rm) return q.concat([[0.5, (a, w, b) => a.s(b, 'wind', w, 0.25)], [2.0, (a, w, b) => a.open(b, w)]]);
    q.push([T_IN, (a, w, b) => { a.s(b, 'wind', w, 0.55); a.whoosh(b, w, 1.1, 200, 900, 0.05, 0.6); }]);
    q.push([T_IN + 0.5, (a, w, b) => a.hum(b, w, T_END - T_IN, 36.7, 0.1, [1, 0.5, 0.33, 0.2], 260)]);   // the scale of it: a low held drone
    q.push([T_SET - 0.05, (a, w, b) => { a.sub(b, w, 0.3, 70, 32, 1.4); a.s(b, 'clack_b', w + 0.02, 0.2, 0.45); }]);   // something heavy, far off
    q.push([T_SET + 2.2, (a, w, b) => a.s(b, 'wind', w, 0.35, 0.92)]);
    if (cat === 'LOGO') for (let i = 0; i < 4; i++) q.push([T_SET + 0.6 + i * 1.1, (a, w, b) => a.beep(b, w, 392, 0.5, 0.025)]);   // the beacon's slow tone
    if (cat === '3D') { q.push([T_SET, (a, w, b) => { a.hum(b, w, T_END - T_SET, 55, 0.04, [1, 0.8, 0.5, 0.4, 0.3], 900); a.whirr(b, w + 0.4, 2.4, 70, 62, 0.03); }]); q.push([T_SET + 1.0, (a, w, b) => a.s(b, 'hiss', w, 0.2, 0.7)]); q.push([T_SET + 2.6, (a, w, b) => a.s(b, 'hiss', w, 0.16, 0.6, 0.3)]); }
    if (cat === 'WEB') for (let i = 0; i < 5; i++) q.push([T_SET + 0.4 + i * 0.9, (a, w, b) => { a.beep(b, w, 1180, 0.06, 0.03); a.beep(b, w + 0.09, 1580, 0.05, 0.02); }]);
    if (cat === 'BRAND') { q.push([T_SET + 0.8, (a, w, b) => a.whirr(b, w, 1.8, 95, 120, 0.03)]); q.push([T_SET + 2.7, (a, w, b) => a.s(b, 'clack_c', w, 0.14, 0.6, 0.4)]); }
    q.push([T_END - 0.9, (a, w, b) => a.whoosh(b, w, 1.1, 300, 1600, 0.06)]);
    q.push([T_END + 0.3, (a, w, b) => a.open(b, w)]);
    return q;
  }
};

/* ---------- geometry helpers ---------- */
const bil = (q, u, v) => { const [a, b, c, d] = q; return [lerp(lerp(a[0], b[0], u), lerp(d[0], c[0], u), v), lerp(lerp(a[1], b[1], u), lerp(d[1], c[1], u), v)]; };
const bbox = q => { const xs = q.map(p => p[0]), ys = q.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; };
// draw a source image onto a quad (TL, TR, BR, BL) with an n x n grid of affine triangles (a projective-looking warp)
function drawQuad(x, src, sw, sh, q, n = 8) {
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n, v0 = j / n, v1 = (j + 1) / n;
    const p00 = bil(q, u0, v0), p10 = bil(q, u1, v0), p01 = bil(q, u0, v1), p11 = bil(q, u1, v1);
    tri(x, src, [u0 * sw, v0 * sh], [u1 * sw, v0 * sh], [u0 * sw, v1 * sh], p00, p10, p01);
    tri(x, src, [u1 * sw, v1 * sh], [u0 * sw, v1 * sh], [u1 * sw, v0 * sh], p11, p01, p10);
  }
}
function tri(x, src, s0, s1, s2, d0, d1, d2) {
  const cx = (d0[0] + d1[0] + d2[0]) / 3, cy = (d0[1] + d1[1] + d2[1]) / 3, ex = (p, k = 0.35) => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * k, p[1] + dy / l * k]; };
  x.save(); x.beginPath(); const a = ex(d0), b = ex(d1), c = ex(d2); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(c[0], c[1]); x.closePath(); x.clip();
  const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
  const m11 = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den, m12 = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den;
  const m21 = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den, m22 = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
  x.transform(m11, m12, m21, m22, d0[0] - m11 * s0[0] - m21 * s0[1], d0[1] - m12 * s0[0] - m22 * s0[1]);
  x.drawImage(src, 0, 0); x.restore();
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// paint wear: chips knocked out, rain and grime streaks, a dry-brush grain
function weather(x, w, h, k = 1, s0 = 7) {
  seed = s0;
  x.save(); x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260 * k; i++) { x.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.7})`; const r = (1 + rnd() * 5) * w / 1000; x.beginPath(); x.ellipse(rnd() * w, rnd() * h, r * (1 + rnd() * 2), r, rnd() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 70 * k; i++) { x.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.25})`; const px = rnd() * w, ln = h * (0.1 + rnd() * 0.5); x.fillRect(px, rnd() * h * 0.6, (0.6 + rnd() * 2.2) * w / 1000, ln); }
  for (let i = 0; i < 1600 * k; i++) { x.fillStyle = `rgba(0,0,0,${rnd() * 0.22})`; x.fillRect(rnd() * w, rnd() * h, (2 + rnd() * 12) * w / 1000, (0.6 + rnd()) * w / 1000); }
  x.restore();
}

/* ---------- the work, prepared as painted textures ---------- */
let PANEL, PAD, PODS;
function buildPanel() {   // the CRYO mark painted on the beacon's identification panel (portrait, 0.47 : 1)
  const w = 940, h = 2000, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  // set vertically, reading upward, like the marking on a tower: it fills the tall panel
  const ll = h * 0.8, lt = ll * LG.height / LG.width; x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 2); x.drawImage(LG, -ll / 2, -lt / 2, ll, lt); x.restore();
  weather(x, w, h, 1, 11); PANEL = { c, ll: 0.8 };
}
function buildPad() {   // CRYO's colours, type and hex codes as landing-pad markings, stretched front-to-back to read from the rise
  const N = 2400, c = document.createElement('canvas'); c.width = N; c.height = N; const x = c.getContext('2d');
  // the identity block in the clear left-centre of the pad: CRYO on yellow over red, the type named under it,
  // and a row of the four colours with their hex codes, like a calibration strip
  x.save(); x.translate(N * 0.285, N * 0.6); x.scale(1, 2.2);
  const bw = N * 0.34, bh = N * 0.075;
  x.fillStyle = '#FFDD00'; x.fillRect(-bw / 2, -bh / 2, bw, bh);
  x.fillStyle = '#FD0000'; x.fillRect(-bw / 2, bh / 2 + bh * 0.06, bw, bh * 0.16);
  x.fillStyle = '#141414'; x.font = `700 ${bh * 0.92}px ${HELV}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CRYO', 0, bh * 0.04);
  x.globalCompositeOperation = 'destination-out'; for (const fx of [-0.33, -0.11, 0.11, 0.33]) { x.fillRect(fx * bw - bw * 0.006, -bh * 0.3, bw * 0.012, bh * 0.12); x.fillRect(fx * bw - bw * 0.006, bh * 0.2, bw * 0.012, bh * 0.12); }
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = '#f4f4f2'; x.font = `700 ${bh * 0.26}px ${HELV}`; x.fillText('HELVETICA NEUE', 0, bh * 1.0);
  x.font = `500 ${bh * 0.17}px ${HELV}`; x.fillText('BOLD · MEDIUM · ROMAN', 0, bh * 1.27);
  const sw4 = bw / 4, sy = bh * 1.55, shh = bh * 0.62;
  [['#FFDD00', '#141414', '#FFDD00'], ['#FD0000', '#f4f4f2', '#FD0000'], ['#141414', '#f4f4f2', '#000000'], ['#F4F4F2', '#141414', '#FFFFFF']].forEach(([col, ink, hex], i) => {
    x.fillStyle = col; x.fillRect(-bw / 2 + i * sw4 + sw4 * 0.04, sy, sw4 * 0.92, shh);
    x.fillStyle = ink; x.font = `700 ${shh * 0.34}px "Stardos Stencil", ${HELV}`; x.fillText(hex, -bw / 2 + i * sw4 + sw4 / 2, sy + shh * 0.55);
  });
  x.restore();
  // approach chevrons toward the lifter
  x.strokeStyle = '#f4f4f2'; x.lineWidth = N * 0.008; for (const [px, py] of [[0.52, 0.8], [0.6, 0.8], [0.68, 0.8]]) { x.save(); x.translate(N * px, N * py); x.scale(1, 2); x.beginPath(); x.moveTo(-N * 0.02, -N * 0.015); x.lineTo(0, 0); x.lineTo(N * 0.02, -N * 0.015); x.stroke(); x.restore(); }
  // tyre and skid scuffs, then wear
  x.globalCompositeOperation = 'source-atop'; seed = 31;
  for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(30,28,26,${0.1 + rnd() * 0.25})`; x.lineWidth = N * (0.004 + rnd() * 0.012); const y0 = N * (0.35 + rnd() * 0.55), x0 = N * rnd() * 0.7; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(x0 + N * 0.15, y0 - N * (0.02 + rnd() * 0.05), x0 + N * (0.25 + rnd() * 0.25), y0 + N * (rnd() - 0.5) * 0.06); x.stroke(); }
  x.globalCompositeOperation = 'source-over';
  weather(x, N, N, 1.2, 23); PAD = { c, block: [0.285 - 0.17, 0.6 - 0.083, 0.34, 0.36] };
}
function buildPods() {   // colour bands and small stencils on two pod end faces
  const mk = (band, hex, ink) => { const w = 400, h = 340, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = band; x.fillRect(0, h * 0.38, w, h * 0.2); x.fillStyle = '#141414'; x.fillRect(0, h * 0.58, w, h * 0.04);
    x.fillStyle = ink; x.font = `700 ${h * 0.11}px "Stardos Stencil", ${HELV}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(hex, w / 2, h * 0.48);
    x.fillStyle = '#ddd8cc'; x.font = `700 ${h * 0.09}px ${HELV}`; x.fillText('CRYO', w / 2, h * 0.76);
    weather(x, w, h, 0.6, band.length * 13); return c; };
  PODS = [mk('#FFDD00', '#FFDD00', '#141414'), mk('#FD0000', '#FD0000', '#f4f4f2')];
}
// the CRYO shot, rendered to stand in for the painted canister: seen a touch from above, cool daylight from the left,
// warm bay light from behind
async function shotForCanister() {
  const r = gl(), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(18, 0.62, 0.1, 50);
  const g = await makeShot({ solid: true, opaque: true }); g.rotation.y = -0.32; sc.add(g);
  sc.add(new THREE.HemisphereLight(0xc8d6e8, 0x4a3c30, 0.9));
  const k = new THREE.DirectionalLight(0xe6eefa, 2.1); k.position.set(-3, 2.2, 2.2); sc.add(k);
  const w = new THREE.DirectionalLight(0xffc488, 1.6); w.position.set(1.5, 0.6, -2.5); sc.add(w);
  cam.position.set(0, 1.25, 3.6); cam.lookAt(0, 0.53, 0);
  const W = 620, H = 1000; r.setSize(W, H, false); r.setClearColor(0x000000, 0); r.setRenderTarget(null); r.render(sc, cam);
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(r.domElement, 0, 0); r.setClearColor(0x000000, 1);
  // find the bottle's bounds in the render
  const d = c.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (d[(y * W + xx) * 4 + 3] > 30) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { c, x0, x1, y0, y1 };
}

/* ---------- one frame ---------- */
function shot(x, W, H, cat, t, p, still) {
  const m = M[cat], pl = P[cat], fg = P[cat + 'f'];
  // what the push ends on, and how far it has to go
  const tgt = target(cat), fit = Math.min(W * 0.94 / tgt[2], H * 0.9 / tgt[3]), base = Math.max(W / PW, H / PH), kEnd = fit / base;
  const e = still ? 0 : (1 - Math.cos(Math.PI * p)) / 2, k = Math.exp(Math.log(kEnd) * e);
  const cx0 = W < H ? tgt[0] + tgt[2] / 2 : PW / 2, cy0 = PH * 0.5;
  const fx = lerp(cx0, tgt[0] + tgt[2] / 2, sstep(0, 0.6, e)) / PW, fy = lerp(cy0, tgt[1] + tgt[3] / 2, sstep(0, 0.6, e)) / PH;
  const cv = cover(PW, PH, W, H, k, fx, fy), s = cv.s;
  x.drawImage(pl, cv.ox, cv.oy, cv.dw, cv.dh);
  // the painted work and life, in the painting's coordinates
  x.save(); x.translate(cv.ox, cv.oy); x.scale(s, s);
  const tt = still ? 2.4 : t;
  if (cat === 'LOGO') logoLayer(x, m, tt, pl);
  else if (cat === '3D') genLayer(x, m, tt, still ? 0.5 : seg(t, T_SET, T_END), pl);
  else if (cat === 'WEB') webLayer(x, m, tt, pl);
  else brandLayer(x, m, tt, pl);
  x.restore();
  // 2.5D: the foreground rise comes toward us a little faster than the rest
  const par = 1 + 0.07 * e, fs = s * par, fox = W / 2 - (W / 2 - cv.ox) * par, foy = H / 2 - (H / 2 - cv.oy) * par;
  x.drawImage(fg, fox, foy + FY0 * fs, PW * fs, (PH - FY0) * fs);
  dust(x, W, H, tt, e);
  grain(x, W, H, t, 0.05);
  // where the work sits on screen now, and how big the card's content must start to match it
  const rect = [cv.ox + tgt[0] * s, cv.oy + tgt[1] * s, tgt[2] * s, tgt[3] * s];
  return { rect, k0: startScale(cat, rect, W, H) };
}
function target(cat) {
  const m = M[cat];
  if (cat === 'LOGO') return bbox(m.panel);
  if (cat === '3D') { const c = m.can; return [c.cx - c.w * 0.62, c.top - 14, c.w * 1.24, c.bot - c.top + 26]; }
  if (cat === 'WEB') return bbox(m.win);
  const b = PAD.block, a = bil(m.pad, b[0], b[1]), z = bil(m.pad, b[0] + b[2], b[1] + b[3]); return [a[0], a[1], z[0] - a[0], z[1] - a[1]];
}
// the card's content is drawn at this scale when it starts growing out of the work, so sizes match
function startScale(cat, rect, W, H) {
  const mm = Math.min(W, H * 1.6);
  if (cat === 'LOGO') return clamp(rect[3] * PANEL.ll / (mm * 0.42), 0.05, 1);
  if (cat === '3D') { const h = Math.min(H * 0.74, mm * 0.62); return clamp(rect[3] * 0.92 / h, 0.05, 1); }
  if (cat === 'WEB') return clamp(rect[2] * 0.9 / Math.min(W * 0.84, mm * 0.78), 0.05, 1);
  return clamp(rect[2] / (Math.min(H * 0.4, mm * 0.3) * 1.4), 0.05, 1);
}

/* LOGO: the mark on the panel; the lamp beam sweeps; the approach lights run in toward us */
function logoLayer(x, m, t, pl) {
  // the mark, warped to the panel, then the panel's own paint laid back over it so it sits in the gouache
  x.save(); x.globalAlpha = 0.9; drawQuad(x, PANEL.c, PANEL.c.width, PANEL.c.height, m.panel); x.restore();
  toneWith(x, pl, m.panel, 0.32);
  // the beam: the painted one is held dark, a live one sweeps slowly round the lamp
  const [lx, ly] = m.lamp, a0 = Math.atan2(m.beamTo[1] - ly, m.beamTo[0] - lx), a = a0 + Math.sin(t * 0.55) * 0.16;
  x.save(); x.globalCompositeOperation = 'multiply'; wedge(x, lx, ly, a0, 0.11, 900, 'rgba(40,46,58,0.9)', 'rgba(70,78,92,0)'); x.restore();
  x.save(); x.globalCompositeOperation = 'screen'; wedge(x, lx, ly, a, 0.085, 1100, 'rgba(255,246,222,0.55)', 'rgba(255,246,222,0)'); wedge(x, lx, ly, a, 0.03, 900, 'rgba(255,250,236,0.45)', 'rgba(255,250,236,0)'); x.restore();
  glow(x, lx - 6, ly + 2, 42 + 6 * Math.sin(t * 3), 'rgba(255,246,222,0.6)');
  // approach lights: a pulse runs out from the pylon toward the camera, lane by lane
  for (const [px, py] of m.lights) {
    const d = Math.hypot(px - m.base[0], (py - m.base[1]) * 2.2) / 900, ph = ((t * 0.9 - d) % 1 + 1) % 1, b = Math.max(0, 1 - ph * 5);
    glow(x, px, py, 10 + 22 * b, `rgba(255,214,150,${0.15 + 0.75 * b})`);
  }
}
/* 3D: the shot is the power cell going into the bay; cable sway, steam, the column shimmers, the shield arcs over the sky */
function genLayer(x, m, t, p, pl) {
  shieldArc(x, t);
  // the shield column: a slow upward shimmer
  const [c0, c1, cb] = m.column; x.save(); x.globalCompositeOperation = 'screen';
  for (let i = 0; i < 26; i++) { const px = c0 + (c1 - c0) * ((i * 0.618) % 1), ph = (t * (0.08 + (i % 5) * 0.02) + i * 0.37) % 1, y = cb - ph * cb * 1.2; const g = x.createLinearGradient(0, y - 160, 0, y + 160); g.addColorStop(0, 'rgba(200,225,255,0)'); g.addColorStop(0.5, 'rgba(200,225,255,0.10)'); g.addColorStop(1, 'rgba(200,225,255,0)'); x.fillStyle = g; x.fillRect(px - 3, y - 160, 6 + (i % 3) * 4, 320); }
  x.restore();
  // the cell: lowered a few centimetres more as we watch, swaying on its cable
  const c = m.can, drop = 10 * eio(p), sway = Math.sin(t * 1.1) * 1.4, sp = SHOT, sh = sp.y1 - sp.y0, sw = c.w + 6, kk = sw / (sp.x1 - sp.x0), h = sh * kk;
  // the painted canister is wider than the real bottle: the bay's lit interior shows round it, warm and dim
  const bx = c.cx + sway - sw / 2, by = c.bot + 2 - h + drop;
  // a soft shadow it throws on the bay behind
  x.save(); x.fillStyle = 'rgba(30,24,20,0.35)'; x.filter = 'blur(6px)'; x.fillRect(bx + 10, by + 14, sw, h - 10); x.restore();
  x.save(); x.filter = 'brightness(0.74) saturate(0.7) contrast(0.92)'; x.drawImage(sp.c, sp.x0, sp.y0, sp.x1 - sp.x0, sh, bx, by, sw, h); x.filter = 'none'; x.restore();
  // paint it in: the bay's warm light on its right edge, the cold day on its left, the painting's brush over it
  x.save(); x.beginPath(); x.rect(bx, by, sw, h); x.clip(); x.globalCompositeOperation = 'soft-light';
  const lg = x.createLinearGradient(bx, 0, bx + sw, 0); lg.addColorStop(0, 'rgba(170,200,240,0.7)'); lg.addColorStop(0.55, 'rgba(128,128,128,0)'); lg.addColorStop(1, 'rgba(255,170,90,0.4)'); x.fillStyle = lg; x.fillRect(bx, by, sw, h); x.restore();
  toneWith(x, pl, [[bx, by + h * 0.3], [bx + sw, by + h * 0.3], [bx + sw, by + h], [bx, by + h]], 0.22, 'soft-light');
  // the cable and hook in front
  const [px, py] = m.pulley, capX = c.cx + sway, capY = by + h * 0.03;
  x.strokeStyle = 'rgba(28,26,24,0.95)'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(px - 4, py + 8); x.lineTo(capX - 9, capY); x.moveTo(px + 4, py + 8); x.lineTo(capX + 9, capY); x.stroke();
  x.lineWidth = 3.2; x.beginPath(); x.moveTo(capX - 13, capY + 1); x.quadraticCurveTo(capX, capY - 10, capX + 13, capY + 1); x.stroke();
  x.fillStyle = 'rgba(40,36,32,0.95)'; x.beginPath(); x.arc(px, py + 6, 6, 0, 7); x.fill();
  // steam from the vents
  for (const [vx, vy] of m.vents) for (let i = 0; i < 7; i++) { const ph = (t * 0.22 + i / 7 + vx * 0.001) % 1, r = 18 + ph * 70; x.fillStyle = `rgba(236,240,246,${0.18 * (1 - ph)})`; x.beginPath(); x.arc(vx + ph * 60 + Math.sin(t + i) * 6, vy - ph * 140, r, 0, 7); x.fill(); }
}
function shieldArc(x, t) {   // the shield's edge: a faint curtain arcing from the column over the sky to the horizon, lit by the sun on the left
  const cx = 1335, cy = 540, rx = 1750, ry = 760;
  x.save(); x.globalCompositeOperation = 'screen';
  for (let i = 0; i < 140; i++) {
    const u = i / 139, a = Math.PI + u * Math.PI, px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
    if (py > 520) continue;
    const sun = Math.max(0, 1 - u * 1.4) * 0.6 + 0.4, sh = 0.5 + 0.5 * Math.sin(t * 0.9 + i * 0.7), al = (0.07 + 0.05 * sh) * sun;
    const len = 120 + (i % 7) * 30, g = x.createLinearGradient(px, py - len, px, py + len * 0.4);
    g.addColorStop(0, 'rgba(190,215,250,0)'); g.addColorStop(0.7, `rgba(205,225,255,${al})`); g.addColorStop(1, 'rgba(190,215,250,0)');
    x.fillStyle = g; x.fillRect(px - 9, py - len, 18, len * 1.4);
  }
  x.strokeStyle = 'rgba(215,232,255,0.2)'; x.lineWidth = 6; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2); x.stroke();
  x.strokeStyle = 'rgba(255,236,200,0.10)'; x.lineWidth = 14; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, Math.PI * 1.02, Math.PI * 1.32); x.stroke();
  x.restore();
}
/* WEB: one clean screen wall behind the glass playing the site; the signal pulses to orbit; someone walks past */
function webLayer(x, m, t, pl) {
  const q = m.win, v = videoAt(t);
  x.save(); x.beginPath(); x.moveTo(q[0][0], q[0][1]); for (const pt of q.slice(1)) x.lineTo(pt[0], pt[1]); x.closePath(); x.clip();
  // the cab interior, dim and warm, then the screen wall inset a little behind the glass
  x.fillStyle = '#2a211a'; x.fillRect(q[3][0] - 20, q[1][1] - 20, 360, 140);
  const ins = [bil(q, 0.035, 0.1), bil(q, 0.965, 0.1), bil(q, 0.965, 0.9), bil(q, 0.035, 0.9)];
  if (v.readyState >= 2) drawQuad(x, v, v.videoWidth, v.videoHeight, ins, 4); else drawQuad(x, POSTER, POSTER.width, POSTER.height, ins, 4);
  // warm cast, glass reflections of the cold sky, a thin mullion, a little condensation at the bottom
  x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(255,214,170,0.55)'; x.fillRect(1300, 890, 360, 150);
  x.globalCompositeOperation = 'screen'; const rg = x.createLinearGradient(1316, 910, 1500, 1030); rg.addColorStop(0, 'rgba(170,190,220,0.34)'); rg.addColorStop(0.3, 'rgba(170,190,220,0.06)'); rg.addColorStop(0.5, 'rgba(225,235,250,0.22)'); rg.addColorStop(0.56, 'rgba(225,235,250,0.05)'); rg.addColorStop(0.62, 'rgba(225,235,250,0.14)'); rg.addColorStop(0.68, 'rgba(170,190,220,0)'); x.fillStyle = rg; x.fillRect(1300, 890, 360, 150);
  x.globalCompositeOperation = 'source-over';
  for (const u of [0.335, 0.665]) { const a = bil(q, u, 0), b = bil(q, u, 1); x.strokeStyle = 'rgba(30,30,32,0.9)'; x.lineWidth = 3; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
  const cg = x.createLinearGradient(0, 990, 0, 1024); cg.addColorStop(0, 'rgba(230,236,244,0)'); cg.addColorStop(1, 'rgba(230,236,244,0.35)'); x.fillStyle = cg; x.fillRect(1300, 990, 360, 40);
  x.restore();
  // the frame's own paint edge back over the glass rim
  x.save(); x.strokeStyle = 'rgba(40,42,46,0.85)'; x.lineWidth = 4; x.beginPath(); x.moveTo(q[0][0], q[0][1]); for (const pt of q.slice(1)) x.lineTo(pt[0], pt[1]); x.closePath(); x.stroke(); x.restore();
  glow(x, (q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2 + 30, 220, 'rgba(255,196,130,0.12)');
  // the signal to orbit: pulses running up the painted line
  const [sx, sy] = m.signal; x.save(); x.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) { const ph = (t * 0.6 + i / 3) % 1, y = sy - ph * (sy + 40); const g = x.createLinearGradient(0, y - 70, 0, y + 30); g.addColorStop(0, 'rgba(210,230,255,0)'); g.addColorStop(0.7, `rgba(225,238,255,${0.6 * (1 - ph * 0.6)})`); g.addColorStop(1, 'rgba(210,230,255,0)'); x.fillStyle = g; x.fillRect(sx - 4, y - 70, 8, 100); }
  x.restore();
  // a figure crosses in front of the bunker
  const wp = ((t * 0.07) % 1), [a, b] = m.walk, fx = lerp(a[0], b[0], wp), fy = lerp(a[1], b[1], wp), step = Math.sin(t * 7) * 2;
  x.fillStyle = 'rgba(40,52,72,0.35)'; x.beginPath(); x.ellipse(fx + 22, fy + 2, 26, 4, -0.1, 0, 7); x.fill();
  x.save(); x.filter = 'blur(0.6px)'; x.fillStyle = '#3a4250'; x.strokeStyle = '#3a4250'; x.lineCap = 'round';
  x.lineWidth = 8; x.beginPath(); x.moveTo(fx, fy - 26); x.lineTo(fx, fy - 14); x.stroke();
  x.lineWidth = 3.6; x.beginPath(); x.moveTo(fx - 1, fy - 14); x.lineTo(fx - 1 + step, fy); x.moveTo(fx + 1, fy - 14); x.lineTo(fx + 1 - step, fy); x.stroke();
  x.beginPath(); x.arc(fx, fy - 31, 4.2, 0, 7); x.fill(); x.fillStyle = 'rgba(205,214,226,0.8)'; x.beginPath(); x.arc(fx - 1.4, fy - 32, 1.8, 0, 7); x.fill();
  x.fillStyle = '#5b4636'; x.fillRect(fx + 3, fy - 25, 4, 9); x.restore();
}
/* BRAND: the pad markings and the pod stencils; a pod swings on the gantry; pad lights blink */
function brandLayer(x, m, t, pl) {
  if (window.__NO_BRAND_COMP) { m.lights.forEach(([px, py], i) => { const on = (Math.floor(t * 1.6 + i * 0.37) % 2) === 0; glow(x, px, py, on ? 26 : 10, `rgba(255,226,160,${on ? 0.75 : 0.18})`); }); return; }
  x.save(); x.globalAlpha = 0.88; drawQuad(x, PAD.c, PAD.c.width, PAD.c.height, m.pad, 10); x.restore();
  toneWith(x, pl, m.pad, 0.38);
  // put the lifter's legs, its shadow and the people back in front of the paint
  x.save(); x.beginPath(); x.rect(950, 690, 630, 260); x.clip(); x.globalAlpha = 1; x.drawImage(pl, 950, 690, 630, 260, 950, 690, 630, 260); x.restore();
  [[PODS[0], m.podA], [PODS[1], m.podB]].forEach(([c, q]) => { x.save(); x.globalAlpha = 0.86; drawQuad(x, c, c.width, c.height, q, 3); x.restore(); toneWith(x, pl, q, 0.35); });
  // the hanging pod swings a little on the gantry
  const hb = m.hang.box, [pvx, pvy] = m.hang.pivot, an = Math.sin(t * 0.9) * 0.018;
  x.save(); x.translate(pvx, pvy); x.rotate(an); x.translate(-pvx, -pvy); x.drawImage(pl, hb[0], hb[1], hb[2], hb[3], hb[0], hb[1], hb[2], hb[3]); x.restore();
  m.lights.forEach(([px, py], i) => { const on = (Math.floor(t * 1.6 + i * 0.37) % 2) === 0; glow(x, px, py, on ? 26 : 10, `rgba(255,226,160,${on ? 0.75 : 0.18})`); });
}

/* ---------- painterly helpers ---------- */
// lay the painting's own brush and light back over a composite, clipped to its quad
function toneWith(x, pl, q, a, op = 'overlay') {
  x.save(); x.beginPath(); x.moveTo(q[0][0], q[0][1]); for (const pt of q.slice(1)) x.lineTo(pt[0], pt[1]); x.closePath(); x.clip();
  const b = bbox(q); x.globalCompositeOperation = op; x.globalAlpha = a; x.drawImage(pl, b[0], b[1], b[2], b[3], b[0], b[1], b[2], b[3]);
  x.globalCompositeOperation = 'multiply'; x.globalAlpha = a * 0.6; x.drawImage(pl, b[0], b[1], b[2], b[3], b[0], b[1], b[2], b[3]); x.restore();
}
function wedge(x, ox, oy, a, half, len, c0, c1) {
  const g = x.createRadialGradient(ox, oy, 0, ox, oy, len); g.addColorStop(0, c0); g.addColorStop(1, c1);
  x.fillStyle = g; x.beginPath(); x.moveTo(ox, oy); x.arc(ox, oy, len, a - half, a + half); x.closePath(); x.fill();
}
function glow(x, px, py, r, col) { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.save(); x.globalCompositeOperation = 'screen'; x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); x.restore(); }

// drifting ice dust in three depths (screen space; the nearest drift faster as we push), glints on the snow
const DUST = Array.from({ length: 160 }, (_, i) => { const r = n => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); }; return { x: r(1), y: r(2), z: r(3), s: r(4), p: r(5) }; });
function dust(x, W, H, t, e) {
  x.save(); const u = Math.min(W, H) / 720;
  for (const d of DUST) {
    const depth = d.z < 0.7 ? 0 : d.z < 0.93 ? 1 : 2, sp = [0.012, 0.03, 0.09][depth], sz = [1.2, 2.2, 5][depth] * u * (1 + e * depth * 0.6);
    const px = ((d.x + t * sp * (0.6 + d.s)) % 1.1 - 0.05) * W, py = (0.3 + d.y * 0.65) * H + Math.sin(t * 1.3 + d.p * 6) * 4;
    const a = (depth === 2 ? 0.16 : 0.3) * (0.4 + 0.6 * Math.sin(t * 2 + d.p * 9) ** 2);
    if (depth === 2) { const r = sz * 2.2, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(240,244,250,${a * 0.5})`); g.addColorStop(1, 'rgba(240,244,250,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
    else { x.fillStyle = `rgba(240,244,250,${a})`; x.beginPath(); x.ellipse(px, py, sz * 1.4, sz * 0.7, 0, 0, 7); x.fill(); }
  }
  for (let i = 0; i < 22; i++) {
    const d = DUST[i], gx = (0.06 + d.x * 0.5) * W, gy = (0.48 + d.y * 0.3) * H, ph = (t * 0.9 + d.p) % 1, a = Math.max(0, 1 - Math.abs(ph - 0.5) * 9);
    if (a <= 0) continue; const s = (2 + d.s * 4) * u;
    x.strokeStyle = `rgba(255,250,236,${a})`; x.lineWidth = 1; x.beginPath(); x.moveTo(gx - s * 2, gy); x.lineTo(gx + s * 2, gy); x.moveTo(gx, gy - s); x.lineTo(gx, gy + s); x.stroke();
  }
  x.restore();
}

// LOGO's own hand-off: the cream comes up through the panel and the mark turns from the tower's vertical to level
function logoReveal(x, W, H, t, rect, p) {
  const e = eio(p), mm = Math.min(W, H * 1.6), cardW = mm * 0.42, cardH = cardW * A.logo.height / A.logo.width;
  const l = lerp(rect[0], 0, e), tp = lerp(rect[1], 0, e), w = lerp(rect[2], W, e), h = lerp(rect[3], H, e);
  x.save(); x.globalAlpha = sstep(0, 0.3, p); x.fillStyle = '#efe9dc'; x.fillRect(l, tp, w, h); x.restore();
  const len = lerp(rect[3] * PANEL.ll, cardW, e), th = len * A.logo.height / A.logo.width, cx = lerp(rect[0] + rect[2] / 2, W / 2, e), cy = lerp(rect[1] + rect[3] / 2, H / 2 + (W < H ? -H * 0.02 : 0), e);
  x.save(); x.translate(cx, cy); x.rotate(-Math.PI / 2 * (1 - e)); x.globalAlpha = sstep(0, 0.25, p); x.drawImage(A.logo, -len / 2, -th / 2, len, th); x.restore();
  if (p > 0.98) drawViewer(x, W, H, 'LOGO', A, t, 1);
  else { const fs = Math.max(11, Math.min(15, W / 60)); x.save(); x.globalAlpha = sstep(0.6, 1, p); x.fillStyle = '#161618'; x.font = `500 ${fs}px ${MONO}`; x.textBaseline = 'top'; x.fillText('CRYO · LOGO — viewer', fs * 1.1, fs * 0.9); x.restore(); }
}
