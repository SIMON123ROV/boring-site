/* Shared player for the five "on click" pre-vis options.
   Every option draws into one 2D canvas per player: the real Arrival A start frame, its own picture (2D or a frame
   rendered by the one shared three.js renderer), the red scanner HUD, and the viewer card it lands on.
   Sound is Web Audio: a few short cuts of public-domain recordings plus live synthesis, scheduled only after Play. */
import * as THREE from 'three';

export const KINDS = ['LOGO', '3D', 'WEB', 'BRAND'];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const sstep = (a, b, t) => { const x = seg(t, a, b); return x * x * (3 - 2 * x); };
export const eio = x => (x = clamp(x), x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const eout = x => 1 - Math.pow(1 - clamp(x), 3);
export const ein = x => Math.pow(clamp(x), 3);
export const HELV = '"Helvetica Neue",Helvetica,Arial,sans-serif';
export const MONO = '"IBM Plex Mono",ui-monospace,monospace';
export const RED = '#ff4a1e', RED2 = '255,74,30';
export const CREAM = '#efe9dc';
export const RMQ = matchMedia('(prefers-reduced-motion: reduce)');

// where the clicked tag sits in each start frame (fractions of the frame), measured from the captures
export const TAG = {
  d: { LOGO: [0.4954, 0.4224], '3D': [0.1618, 0.2486], WEB: [0.7957, 0.4104], BRAND: [0.4244, 0.7106] },
  m: { LOGO: [0.505, 0.497], '3D': [0.51, 0.5], WEB: [0.5, 0.5], BRAND: [0.485, 0.492] }
};

/* ---------- assets ---------- */
const imgs = {};
export function img(src) {
  if (!imgs[src]) imgs[src] = new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + src)); i.src = src; });
  return imgs[src];
}
export async function startFrames() {
  const out = {};
  await Promise.all(['d', 'm'].flatMap(f => KINDS.map(async k => { out[f + k] = await img(`img/start-${f}-${k}.webp`); })));
  return out;
}
// the logo as a flat image in any colour
const logoCache = {};
export async function logo(col = '#111') {
  if (!logoCache[col]) logoCache[col] = (async () => {
    const im = await img('img/cryo-logo.svg'), c = document.createElement('canvas'); c.width = 1052; c.height = 395;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c;
  })();
  return logoCache[col];
}
// the site recording, one element shared by every option that shows it
let vid = null;
export function siteVideo() {
  if (!vid) { vid = document.createElement('video'); vid.src = 'img/cryo-site.webm'; vid.muted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'auto'; vid.crossOrigin = 'anonymous'; vid.load(); vid.play().catch(() => {}); }
  return vid;
}
export function videoAt(t) {   // keep the recording on the animatic's clock (scrubbing shows the right frame)
  const v = siteVideo(), d = v.duration || 6, want = ((t % d) + d) % d;
  if (v.readyState >= 2 && Math.abs(v.currentTime - want) > 0.25) { try { v.currentTime = want; } catch (e) {} }
  return v;
}

/* ---------- the CRYO shot, as built for Arrival A's hover (clear square 2 oz bottle, ribbed white cap, black label) ---------- */
function labelTex(logoC) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 680; const x = c.getContext('2d');
  x.fillStyle = '#0c0c0d'; x.fillRect(0, 0, 512, 680);
  if (logoC) { const k = document.createElement('canvas'); k.width = 300; k.height = 113; const kx = k.getContext('2d'); kx.drawImage(logoC, 0, 0, 300, 113); x.drawImage(k, 106, 52); }
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `700 62px ${HELV}`; x.fillText('CREATINE', 40, 260); x.fillText('SHOT', 40, 322);
  x.fillStyle = '#FFDD00'; x.fillRect(110, 372, 292, 56); x.fillStyle = '#0c0c0d'; x.textAlign = 'center'; x.font = `700 36px ${HELV}`; x.fillText('CITRUS', 256, 412);
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `700 62px ${HELV}`; x.fillText('5G OF', 40, 520); x.fillText('CREATINE', 40, 582);
  x.font = `700 26px ${HELV}`; x.textAlign = 'right'; x.fillText('2 FL OZ (60ML)', 476, 650);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export async function makeShot(opts = {}) {
  const g = new THREE.Group(), lab = labelTex(await logo('#fff'));
  const rr = (w, d, r) => { const s = new THREE.Shape(), x0 = -w / 2, y0 = -d / 2; s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); s.lineTo(x0 + w, y0 + d - r); s.quadraticCurveTo(x0 + w, y0 + d, x0 + w - r, y0 + d); s.lineTo(x0 + r, y0 + d); s.quadraticCurveTo(x0, y0 + d, x0, y0 + d - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
  const ext = (w, d, r, h) => new THREE.ExtrudeGeometry(rr(w, d, r), { depth: h, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2);
  const pet = new THREE.MeshPhysicalMaterial({ color: 0xe9f0f4, roughness: 0.06, metalness: 0, transparent: !opts.opaque, opacity: opts.opaque ? 1 : opts.solid ? 0.55 : 0.38, depthWrite: !!opts.opaque, clearcoat: 1, clearcoatRoughness: 0.05 });
  const juice = new THREE.MeshStandardMaterial({ color: 0xf1eee4, roughness: 0.45, transparent: true, opacity: 0.9 });
  const body = new THREE.Mesh(ext(0.5, 0.5, 0.09, 0.74), pet); g.add(body);
  const liq = new THREE.Mesh(ext(0.47, 0.47, 0.08, 0.66), juice); liq.position.y = 0.015; g.add(liq);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.1, 32), pet); sh.position.y = 0.79; g.add(sh);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 32), pet); neck.position.y = 0.865; g.add(neck);
  // ribbed cap
  const capG = new THREE.CylinderGeometry(0.235, 0.235, 0.17, 96, 1), cp = capG.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z); if (r > 0.2) { const k = 1 + 0.025 * (Math.cos(a * 48) > 0 ? 1 : 0); cp.setX(i, x * k); cp.setZ(i, z * k); } }
  capG.computeVertexNormals();
  const cap = new THREE.Mesh(capG, new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 })); cap.position.y = 0.975; g.add(cap);
  const lm = new THREE.MeshStandardMaterial({ map: lab, roughness: 0.55 }), blk = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.6 });
  for (const [rot, m] of [[0, lm], [Math.PI, lm], [Math.PI / 2, blk], [-Math.PI / 2, blk]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.53), m); p.position.y = 0.37; p.rotation.y = rot; p.translateZ(0.2525); g.add(p);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;   // 1.06 units tall, base at y = 0
}

/* ---------- the BRAND card: CRYO's colours and type, as painted on the landing pad in Arrival A ---------- */
export function paintBrandPad(x, c, cy, R, opts = {}) {
  const cols = [['#FFDD00', '#0c0c0d'], ['#FD0000', '#fff'], ['#0c0c0d', '#fff'], ['#FFFFFF', '#0c0c0d']], names = ['#FFDD00', '#FD0000', '#000000', '#FFFFFF'];
  x.save();
  if (opts.base) { x.fillStyle = opts.base; x.beginPath(); x.arc(c, cy, R, 0, 7); x.fill(); }
  for (let i = 0; i < 4; i++) {
    const a0 = -Math.PI * 0.75 + i * Math.PI / 2, a1 = a0 + Math.PI / 2 - 0.05;
    x.strokeStyle = cols[i][0]; x.lineWidth = R * 0.2; x.beginPath(); x.arc(c, cy, R * 0.88, a0, a1); x.stroke();
    const am = (a0 + a1) / 2, low = Math.sin(am) > 0.2; x.save(); x.translate(c, cy); x.rotate(am + (low ? -Math.PI / 2 : Math.PI / 2)); x.fillStyle = cols[i][1]; x.font = `700 ${R * 0.1}px ${HELV}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(names[i], 0, low ? R * 0.88 : -R * 0.88); x.restore();
  }
  x.fillStyle = '#FFDD00'; x.fillRect(c - R * 0.7, cy - R * 0.26, R * 1.4, R * 0.44);
  x.fillStyle = '#0c0c0d'; x.font = `700 ${R * 0.4}px ${HELV}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CRYO', c, cy - R * 0.03);
  x.fillStyle = '#FD0000'; x.fillRect(c - R * 0.7, cy + R * 0.2, R * 1.4, R * 0.06);
  x.fillStyle = opts.ink || '#f4f4f2'; x.font = `700 ${R * 0.1}px ${HELV}`; x.fillText('HELVETICA NEUE', c, cy + R * 0.4);
  x.font = `500 ${R * 0.065}px ${HELV}`; x.fillText('BOLD · MEDIUM · ROMAN', c, cy + R * 0.52);
  x.strokeStyle = opts.ink || '#f4f4f2'; x.lineWidth = R * 0.03;
  for (const an of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { x.save(); x.translate(c, cy); x.rotate(an); x.beginPath(); x.moveTo(-R * 0.06, -R * 0.66); x.lineTo(0, -R * 0.6); x.lineTo(R * 0.06, -R * 0.66); x.stroke(); x.restore(); }
  x.restore();
}

/* ---------- a still render of the shot, for 2D options and the 3D viewer card ---------- */
let shotSprite = null;
export function shotImage() {
  if (!shotSprite) shotSprite = (async () => {
    const r = gl(), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 0.62, 0.1, 50);
    const g = await makeShot({ solid: true }); sc.add(g); g.rotation.y = -0.5;
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.3));
    const k = new THREE.DirectionalLight(0xffffff, 2.4); k.position.set(-2, 3, 3); sc.add(k);
    const f = new THREE.DirectionalLight(0xdfe8ff, 0.9); f.position.set(3, 1, -2); sc.add(f);
    cam.position.set(0, 0.85, 3.2); cam.lookAt(0, 0.52, 0);
    const W = 620, H = 1000; r.setSize(W, H, false); r.setClearColor(0x000000, 0); r.render(sc, cam);
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(r.domElement, 0, 0); r.setClearColor(0x000000, 1);
    return c;
  })();
  return shotSprite;
}

/* ---------- one shared WebGL renderer: options render into it and copy the frame into their own 2D canvas ---------- */
let R = null;
export function gl() {
  if (!R) {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.setPixelRatio(1);
  }
  return R;
}
export function glSize(w, h) { const r = gl(), c = r.domElement; if (c.width !== w || c.height !== h) r.setSize(w, h, false); return r; }

/* ---------- drawing helpers ---------- */
// cover-fit an image of size iw x ih into W x H, with optional zoom k around a focus point (fractions of the image)
export function cover(iw, ih, W, H, k = 1, fx = 0.5, fy = 0.5) {
  const s = Math.max(W / iw, H / ih) * k, dw = iw * s, dh = ih * s;
  let ox = W / 2 - fx * dw, oy = H / 2 - fy * dh;
  ox = Math.min(0, Math.max(W - dw, ox)); oy = Math.min(0, Math.max(H - dh, oy));
  return { s, ox, oy, dw, dh, at: (u, v) => [ox + u * dw, oy + v * dh] };
}
// zoomed cover that does NOT clamp (for scope jumps that look at a point)
export function look(iw, ih, W, H, k, fx, fy) {
  const s = Math.max(W / iw, H / ih) * k, dw = iw * s, dh = ih * s, ox = W / 2 - fx * dw, oy = H / 2 - fy * dh;
  return { s, ox, oy, dw, dh, at: (u, v) => [ox + u * dw, oy + v * dh] };
}
export function grain(x, W, H, t, a = 0.06) {
  if (!grain.c) { const c = grain.c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); grain.p = null; }
  x.save(); x.globalAlpha = a; x.globalCompositeOperation = 'overlay';
  const ox = (Math.floor(t * 24) * 97) % 256, oy = (Math.floor(t * 24) * 61) % 256;
  x.translate(-ox, -oy); if (!grain.p) grain.p = x.createPattern(grain.c, 'repeat'); x.fillStyle = grain.p; x.fillRect(0, 0, W + 256, H + 256); x.restore();
}
export function vignette(x, W, H, a = 0.5, inner = 0.55) {
  const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * inner * 0.6, W / 2, H / 2, Math.hypot(W, H) / 2);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); x.fillStyle = g; x.fillRect(0, 0, W, H);
}
// red HUD text with phosphor glow
export function hudText(x, s, px, py, size, align = 'left', a = 1, col = RED) {
  x.save(); x.globalAlpha = a; x.font = `500 ${size}px ${MONO}`; x.textAlign = align; x.textBaseline = 'middle';
  x.shadowColor = `rgba(${RED2},0.8)`; x.shadowBlur = size * 0.6; x.fillStyle = col; x.fillText(s, px, py); x.restore();
}
export function hudStroke(x, a = 1, w = 1.5) { x.globalAlpha = a; x.strokeStyle = RED; x.lineWidth = w; x.shadowColor = `rgba(${RED2},0.85)`; x.shadowBlur = 6; }
// corner brackets around a point
export function brackets(x, cx, cy, r, len, a = 1, w = 2) {
  x.save(); hudStroke(x, a, w);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.beginPath(); x.moveTo(cx + sx * r, cy + sy * (r - len)); x.lineTo(cx + sx * r, cy + sy * r); x.lineTo(cx + sx * (r - len), cy + sy * r); x.stroke(); }
  x.restore();
}

/* ---------- the start frame: Arrival A, the tag just clicked; the scanner confirms the lock ---------- */
export function drawStart(x, W, H, S, cat, phone, t, opts = {}) {
  const im = S[(phone ? 'm' : 'd') + cat], cv = cover(im.width, im.height, W, H, opts.zoom || 1, opts.fx ?? 0.5, opts.fy ?? 0.5);
  x.drawImage(im, cv.ox, cv.oy, cv.dw, cv.dh);
  const [u, v] = TAG[phone ? 'm' : 'd'][cat], [px, py] = cv.at(u, v), u0 = Math.min(W, H) / 720;
  // click confirm: brackets snap in from wide, then hold; one blink
  const p = eout(seg(t, 0, 0.22)), r = lerp(90, 26, p) * u0 * (opts.zoom || 1) ** 0.5, bl = t > 0.26 && t < 0.34 ? 0.25 : 1;
  if (opts.lock !== false && t >= 0) {
    brackets(x, px, py, r, r * 0.45, bl * (opts.lockA ?? 1), 2.2 * Math.max(1, u0));
    if (t > 0.12) hudText(x, 'LOCK ' + cat, px + r + 8 * u0, py - r - 2 * u0, 13 * Math.max(0.9, u0), 'left', bl * (opts.lockA ?? 1));
  }
  return { px, py, cv };
}

/* ---------- the viewer card (placeholder for the viewer's first frame) ---------- */
let assetsV = null;
export async function viewerAssets() { if (!assetsV) assetsV = (async () => ({ logo: await logo('#141414'), shot: await shotImage() }))(); return assetsV; }
// draws the card filling a W x H frame; ox, oy, k transform it (k=1: full frame)
export function drawViewer(x, W, H, cat, A, t, a = 1) {
  if (!A) return;
  x.save(); x.globalAlpha = a; x.fillStyle = CREAM; x.fillRect(0, 0, W, H);
  const m = Math.min(W, H * 1.6), cx = W / 2, cy = H / 2 + (W < H ? -H * 0.02 : 0);
  if (cat === 'LOGO') { const w = m * 0.42, h = w * A.logo.height / A.logo.width; x.drawImage(A.logo, cx - w / 2, cy - h / 2, w, h); }
  else if (cat === '3D') { const h = Math.min(H * 0.74, m * 0.62), w = h * A.shot.width / A.shot.height; x.drawImage(A.shot, cx - w / 2, cy - h / 2, w, h); x.fillStyle = 'rgba(0,0,0,.12)'; x.beginPath(); x.ellipse(cx, cy + h * 0.47, w * 0.32, h * 0.025, 0, 0, 7); x.fill(); }
  else if (cat === 'WEB') {
    const w = Math.min(W * 0.84, m * 0.78), h = w * 9 / 16, l = cx - w / 2, tp = cy - h / 2, bar = Math.max(10, w * 0.03);
    x.fillStyle = '#141414'; x.fillRect(l - 2, tp - bar - 2, w + 4, h + bar + 4);
    for (let i = 0; i < 3; i++) { x.fillStyle = ['#FD0000', '#FFDD00', '#f4f4f2'][i]; x.beginPath(); x.arc(l + bar * (0.7 + i * 0.75), tp - bar / 2 - 1, bar * 0.22, 0, 7); x.fill(); }
    const v = videoAt(t); if (v.readyState >= 2) x.drawImage(v, l, tp, w, h); else { x.fillStyle = '#2a2a2a'; x.fillRect(l, tp, w, h); }
  } else {
    const R = Math.min(H * 0.4, m * 0.3); paintBrandPad(x, cx, cy, R, { base: '#141414' });
  }
  const fs = Math.max(11, Math.min(15, W / 60));
  x.fillStyle = '#161618'; x.font = `500 ${fs}px ${MONO}`; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(`CRYO · ${cat} — viewer`, fs * 1.1, fs * 0.9);
  x.restore();
}
// the viewer growing out of a rectangle on screen (the object it came from) to the full frame; p 0..1
export function drawViewerFrom(x, W, H, cat, A, t, rect, p, opts = {}) {
  const e = eio(p), l = lerp(rect[0], 0, e), tp = lerp(rect[1], 0, e), w = lerp(rect[2], W, e), h = lerp(rect[3], H, e), r = lerp(opts.round ?? 0, 0, e);
  x.save(); x.beginPath(); if (opts.circle) { x.arc(l + w / 2, tp + h / 2, Math.max(w, h) / 2 * (e > 0.999 ? 2 : 1), 0, 7); } else if (x.roundRect) x.roundRect(l, tp, w, h, r); else x.rect(l, tp, w, h); x.clip();
  // the card's content scales with the opening, so it grows out of the object rather than being uncovered
  const k = opts.scaleWith === false ? 1 : lerp(opts.k0 ?? Math.max(rect[2] / W, rect[3] / H), 1, e);
  x.translate(l + w / 2, tp + h / 2); x.scale(k, k); x.translate(-W / 2, -H / 2);
  drawViewer(x, W, H, cat, A, t, opts.a ?? 1);
  x.restore();
}

/* ---------- sound ---------- */
const SND = ['clack_a', 'clack_b', 'clack_c', 'latch', 'clunk', 'thunk', 'thud', 'hiss', 'puff', 'tick_a', 'tick_b', 'motor', 'wind', 'tone'];
let MUTED = false; try { MUTED = localStorage.getItem('fw-muted') === '1'; } catch (e) {}
export const audio = {
  ctx: null, master: null, buf: {}, loading: null, listeners: new Set(),
  get muted() { return MUTED; },
  setMuted(m) { MUTED = m; try { localStorage.setItem('fw-muted', m ? '1' : '0'); } catch (e) {} if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03); this.listeners.forEach(f => f(m)); },
  async ensure() {   // only ever called from a click
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = MUTED ? 0 : 0.9;
      const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; this.master.connect(comp); comp.connect(this.ctx.destination);
      const ext = new Audio().canPlayType('audio/ogg; codecs=opus') ? 'ogg' : 'mp3';
      this.loading = Promise.all(SND.map(async n => { try { const r = await fetch(`audio/${n}.${ext}`); this.buf[n] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) {} }));
    }
    if (this.ctx.state === 'suspended') { try { await this.ctx.resume(); } catch (e) {} }
    await this.loading; return this.ctx;
  },
  bus() { const g = this.ctx.createGain(); g.connect(this.master); return g; },
  // a recorded cut
  s(bus, name, when, gain = 1, rate = 1, pan = 0) {
    const b = this.buf[name]; if (!b) return; const c = this.ctx, src = c.createBufferSource(), g = c.createGain();
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = gain; src.connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus); } else g.connect(bus);
    src.start(Math.max(when, c.currentTime));
  },
  // a short sine/square beep, the scanner's voice
  beep(bus, when, f = 1200, d = 0.07, gain = 0.12, type = 'sine') {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain, when + 0.005); g.gain.setValueAtTime(gain, when + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, when + d);
    if (type !== 'sine') { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; o.connect(lp); lp.connect(g); } else o.connect(g);
    g.connect(bus); o.start(when); o.stop(when + d + 0.02);
  },
  noise(len = 1) { const c = this.ctx, n = Math.ceil(c.sampleRate * len); if (!this._nb || this._nb.length < n) { this._nb = c.createBuffer(1, Math.ceil(c.sampleRate * 6), c.sampleRate); const d = this._nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return this._nb; },
  // a relay / shutter click: a very short filtered noise burst
  click(bus, when, gain = 0.3, f = 2500, q = 2) {
    const c = this.ctx, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise();
    bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.035);
    s.connect(bp); bp.connect(g); g.connect(bus); s.start(when, Math.random() * 3, 0.05);
  },
  // air: filtered noise swept between two frequencies, with a swell
  whoosh(bus, when, d = 1, f0 = 300, f1 = 2000, gain = 0.2, q = 0.8) {
    const c = this.ctx, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise();
    bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, when); bp.frequency.exponentialRampToValueAtTime(f1, when + d);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(gain, when + d * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, when + d);
    s.connect(bp); bp.connect(g); g.connect(bus); s.start(when, Math.random() * 2, d + 0.05);
  },
  // a servo or motor: a buzzy tone that glides
  whirr(bus, when, d = 0.3, f0 = 140, f1 = 260, gain = 0.08) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.setValueAtTime(f0, when); o.frequency.linearRampToValueAtTime(f1, when + d); o2.frequency.setValueAtTime(f0 * 2.01, when); o2.frequency.linearRampToValueAtTime(f1 * 2.01, when + d);
    lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 3;
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(gain, when + 0.03); g.gain.setValueAtTime(gain, when + d - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, when + d);
    const g2 = c.createGain(); g2.gain.value = 0.35; o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(bus); o.start(when); o2.start(when); o.stop(when + d + 0.05); o2.stop(when + d + 0.05);
  },
  // a low sustained hum (room tone, fluorescent tube, ship) with harmonics
  hum(bus, when, d = 3, f = 60, gain = 0.05, harm = [1, 0.5, 0.25, 0.12], bright = 900) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bright;
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(gain, when + Math.min(0.4, d / 3)); g.gain.setValueAtTime(gain, when + d - Math.min(0.5, d / 3)); g.gain.exponentialRampToValueAtTime(0.0001, when + d);
    harm.forEach((a, i) => { const o = c.createOscillator(), og = c.createGain(); o.frequency.value = f * (i + 1) * (1 + (Math.random() - 0.5) * 0.002); og.gain.value = a; o.connect(og); og.connect(lp); o.start(when); o.stop(when + d + 0.05); });
    lp.connect(g); g.connect(bus);
  },
  // a low hit for weight
  sub(bus, when, gain = 0.4, f0 = 90, f1 = 38, d = 0.6) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(f1, when + d * 0.7);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(gain, when + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, when + d); o.connect(g); g.connect(bus); o.start(when); o.stop(when + d + 0.05);
  },
  // the viewer opening: two soft sines a fifth apart
  open(bus, when, gain = 0.07) { this.beep(bus, when, 660, 0.9, gain); this.beep(bus, when + 0.06, 990, 0.8, gain * 0.6); }
};

/* ---------- the player ---------- */
const players = [];
export function mountPlayer(el, opt) {
  const scr = el.querySelector('.screen'), cv = scr.querySelector('canvas'), x = cv.getContext('2d');
  const bPlay = el.querySelector('[data-play]'), bRe = el.querySelector('[data-replay]'), bSkip = el.querySelector('[data-skip]'), rng = el.querySelector('input[type=range]'), out = el.querySelector('output');
  const bPh = el.querySelector('[data-phone]'), bRm = el.querySelector('[data-rm]'), chips = el.querySelector('.chips'), now = el.querySelector('.now'), load = scr.querySelector('.load');
  const S = { t: opt.poster ?? 0, playing: false, cat: 'LOGO', phone: innerWidth < 640, rm: RMQ.matches, ready: false, W: 0, H: 0, t0: 0, p0: 0, bus: null, need: true, fresh: true };
  const dur = () => opt.dur(S.cat, S.rm);
  if (chips) chips.innerHTML = KINDS.map(k => `<button type="button" data-k="${k}" aria-pressed="${k === 'LOGO'}"${opt.kinds && !opt.kinds.includes(k) ? ' disabled' : ''}>${k}</button>`).join('');
  const setUI = () => {
    const d = dur(); rng.max = d.toFixed(2); rng.value = Math.min(S.t, d).toFixed(2); out.textContent = `${Math.min(S.t, d).toFixed(1)}s / ${d.toFixed(1)}s`;
    bPlay.textContent = S.playing ? 'Pause' : 'Play';
    scr.classList.toggle('phone', S.phone); if (bPh) bPh.setAttribute('aria-pressed', String(S.phone)); if (bRm) bRm.setAttribute('aria-pressed', String(S.rm));
    if (chips) chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.cat)));
    if (now && opt.caption) now.textContent = opt.caption(S.t, S.cat, S.rm);
  };
  const size = () => {
    const r = scr.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), cap = opt.maxPx || 1700;
    let w = Math.round(r.width * d), h = Math.round(r.height * d); const k = Math.min(1, cap / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    if (w !== cv.width || h !== cv.height) { cv.width = w; cv.height = h; S.need = true; }
    S.W = w; S.H = h;
  };
  const draw = () => {
    if (!S.ready) return; size();
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.shadowBlur = 0;
    try { opt.frame(x, S.W, S.H, Math.min(S.t, dur()), { cat: S.cat, rm: S.rm, phone: S.phone, playing: S.playing, u: Math.min(S.W, S.H) / 720 }); } catch (e) { console.error(e); }
    S.need = false;
  };
  const stopSound = (fade = 0.3) => { if (S.bus && audio.ctx) { const b = S.bus, c = audio.ctx; b.gain.cancelScheduledValues(c.currentTime); b.gain.setValueAtTime(b.gain.value, c.currentTime); b.gain.linearRampToValueAtTime(0, c.currentTime + fade); setTimeout(() => b.disconnect(), fade * 1000 + 100); } S.bus = null; };
  const tick = () => {
    if (!S.playing) return;
    S.t = S.p0 + (performance.now() / 1000 - S.t0);
    if (S.t >= dur()) { S.t = dur(); S.playing = false; }
    draw(); setUI(); if (S.playing) requestAnimationFrame(tick);
  };
  async function play(from) {
    for (const p of players) if (p !== api && p.playing()) p.pause();
    if (S.fresh) { S.t = 0; S.fresh = false; } if (from != null) S.t = from; if (S.t >= dur() - 0.001) S.t = 0;
    S.playing = true; S.p0 = S.t; S.t0 = performance.now() / 1000; setUI(); requestAnimationFrame(tick);
    const c = await audio.ensure();
    if (c && S.playing) {   // schedule this run's cues on the audio clock, from where the picture is now
      stopSound(0.05); S.bus = audio.bus(); const tNow = S.p0 + (performance.now() / 1000 - S.t0), base = c.currentTime + 0.02 - tNow;
      for (const [ct, fn] of opt.cues(S.cat, S.rm)) if (ct >= tNow - 0.02) { try { fn(audio, base + ct, S.bus); } catch (e) {} }
    }
  }
  function pause() { S.playing = false; stopSound(0.15); setUI(); }
  const api = { playing: () => S.playing, pause, el, S, draw };
  players.push(api);
  bPlay.addEventListener('click', () => (S.playing ? pause() : play()));
  bRe && bRe.addEventListener('click', () => play(0));
  bSkip && bSkip.addEventListener('click', () => { S.fresh = false; S.playing = false; stopSound(0.3); S.t = dur(); draw(); setUI(); });
  rng.addEventListener('input', () => { S.fresh = false; if (S.playing) pause(); S.t = +rng.value; draw(); setUI(); });
  bPh && bPh.addEventListener('click', () => { S.phone = !S.phone; setUI(); requestAnimationFrame(() => { draw(); }); });
  bRm && bRm.addEventListener('click', () => { pause(); S.rm = !S.rm; S.t = Math.min(S.t, dur()); setUI(); draw(); });
  chips && chips.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b || b.disabled) return; const was = S.playing; pause(); S.cat = b.dataset.k; S.t = Math.min(S.t, dur()); setUI(); draw(); if (was) play(0); });
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && S.playing) { e.preventDefault(); bSkip && bSkip.click(); } });
  new ResizeObserver(() => { if (S.ready && !S.playing) draw(); }).observe(scr);
  RMQ.addEventListener?.('change', () => { S.rm = RMQ.matches; setUI(); draw(); });
  // load when near the viewport
  const io = new IntersectionObserver(async ents => {
    if (!ents.some(e => e.isIntersecting) || S.ready || S.loading) return; S.loading = true;
    try { await opt.init(); S.ready = true; if (load) load.remove(); setUI(); draw(); } catch (e) { console.error(e); if (load) load.textContent = 'Could not load this mock-up.'; }
  }, { rootMargin: '400px' });
  io.observe(el);
  setUI();
  return api;
}
export function wireMute(btns) {
  const set = m => btns.forEach(b => { b.setAttribute('aria-pressed', String(!m)); b.textContent = m ? 'Sound off' : 'Sound on'; });
  set(audio.muted); audio.listeners.add(set);
  btns.forEach(b => b.addEventListener('click', () => audio.setMuted(!audio.muted)));
}
export function renderAt(api, t, cat, phone, rm) { Object.assign(api.S, { t, cat: cat ?? api.S.cat, phone: phone ?? api.S.phone, rm: rm ?? api.S.rm }); api.draw(); }
