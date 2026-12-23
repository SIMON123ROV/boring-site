/* The hover: point at a kind of work and a survey ship comes over, drops a pale beam onto the ice and opens a scan
   footprint there. Inside it the real CRYO work appears, drawn on or rising from the surface, lit by the same sun:
   LOGO  the beam traces the CRYO logo onto the ice path by path, like a survey drawing, then fills it in
   3D    the CRYO shot rises out of the footprint as a real object, turning slowly, casting its shadow on the ice
   WEB   the drinkcryo.com recording plays in the footprint as a transmission (it rolls in, then settles)
   BRAND CRYO's colours and type painted on the ice as landing-pad markings, big enough to read from orbit
   Each preview is a decal on the globe's surface (a patch of the sphere, so perspective is real) in the depth scene. */
import * as THREE from 'three';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const HELV = '"HelveticaNeue","Helvetica Neue",Helvetica,Arial,sans-serif';
const BEAM = '255,238,222';   // pale warm white: the survey light, never the tag red

// where each preview sits: just below its tag (toward the camera) so the tag stays clear; radius in moon radii
const SPOT = { LOGO: { du: 0, dv: 0.095, R: 0.07, side: -1 }, BRAND: { du: 0, dv: 0.105, R: 0.06, side: -1 }, WEB: { du: -0.035, dv: 0.16, R: 0.06, side: 1 }, '3D': { du: 0.3, dv: 0.33, R: 0.045, side: 1.4 } };

// ---- the CRYO logo, as paths we can draw stroke by stroke ----
let LOGO = null;   // { paths: [{p: Path2D, len}], w, h }
fetch('img/cryo-logo.svg').then(r => r.text()).then(txt => {
  const doc = new DOMParser().parseFromString(txt, 'image/svg+xml'), vb = (doc.documentElement.getAttribute('viewBox') || '0 0 210.38 78.9').split(/[\s,]+/).map(Number);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute'; document.body.appendChild(svg);
  const paths = [...doc.querySelectorAll('path')].map(p0 => { const d = p0.getAttribute('d'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p); const b = p.getBBox(); return { p: new Path2D(d), len: p.getTotalLength(), x: b.x }; });
  svg.remove(); paths.sort((a, b) => a.x - b.x); LOGO = { paths, w: vb[2], h: vb[3] };
}).catch(() => {});
const logoImg = new Image(); logoImg.src = 'img/cryo-logo.svg';

// ---- the CRYO shot, built from the real product: a clear square 2 oz bottle, white ribbed cap, black label ----
function labelTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 680; const x = c.getContext('2d');
  const paint = () => {
    x.fillStyle = '#0c0c0d'; x.fillRect(0, 0, 512, 680);
    if (logoImg.complete && logoImg.naturalWidth) { const [lc, lx] = (() => { const k = document.createElement('canvas'); k.width = 300; k.height = 113; return [k, k.getContext('2d')]; })(); lx.drawImage(logoImg, 0, 0, 300, 113); lx.globalCompositeOperation = 'source-in'; lx.fillStyle = '#fff'; lx.fillRect(0, 0, 300, 113); x.drawImage(lc, 106, 52); }
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `700 62px ${HELV}`; x.fillText('CREATINE', 40, 260); x.fillText('SHOT', 40, 322);
    x.fillStyle = '#FFDD00'; x.fillRect(110, 372, 292, 56); x.fillStyle = '#0c0c0d'; x.textAlign = 'center'; x.font = `700 36px ${HELV}`; x.fillText('CITRUS', 256, 412);
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `700 62px ${HELV}`; x.fillText('5G OF', 40, 520); x.fillText('CREATINE', 40, 582);
    x.font = `700 26px ${HELV}`; x.textAlign = 'right'; x.fillText('2 FL OZ (60ML)', 476, 650);
    t.needsUpdate = true;
  };
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (logoImg.complete) paint(); else logoImg.addEventListener('load', paint); paint();
  return t;
}
export function makeShot() {
  const g = new THREE.Group(), lab = labelTex();
  const rr = (w, d, r) => { const s = new THREE.Shape(), x0 = -w / 2, y0 = -d / 2; s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); s.lineTo(x0 + w, y0 + d - r); s.quadraticCurveTo(x0 + w, y0 + d, x0 + w - r, y0 + d); s.lineTo(x0 + r, y0 + d); s.quadraticCurveTo(x0, y0 + d, x0, y0 + d - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
  const ext = (w, d, r, h) => new THREE.ExtrudeGeometry(rr(w, d, r), { depth: h, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2);
  const pet = new THREE.MeshStandardMaterial({ color: 0xe9f0f4, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false });
  const juice = new THREE.MeshStandardMaterial({ color: 0xf1eee4, roughness: 0.5, transparent: true, opacity: 0.86 });
  const body = new THREE.Mesh(ext(0.5, 0.5, 0.09, 0.74), pet); g.add(body);
  const liq = new THREE.Mesh(ext(0.47, 0.47, 0.08, 0.66), juice); liq.position.y = 0.015; g.add(liq);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.1, 28), pet); sh.position.y = 0.79; g.add(sh);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 28), pet); neck.position.y = 0.865; g.add(neck);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.17, 30), new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.55, flatShading: true })); cap.position.y = 0.975; g.add(cap);
  const lm = new THREE.MeshStandardMaterial({ map: lab, roughness: 0.6 }), blk = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.6 });
  for (const [ax, rot, m] of [[0, 0, lm], [0, Math.PI, lm], [1, Math.PI / 2, blk], [1, -Math.PI / 2, blk]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.53), m); p.position.y = 0.37; p.rotation.y = rot; p.translateZ(0.2525); g.add(p);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;   // 1.06 units tall, base at y = 0
}

// ---- the four previews ----
export function makeScan(C, w, scene) {
  const V3 = THREE.Vector3, P = {};
  const site = k => C.sites.find(s => s.k === k);
  for (const k of (C.cfg.noPreview ? [] : Object.keys(SPOT))) {
    const s = site(k); if (!s) continue;
    const o = SPOT[k], ctr = w.pt(s.fx + o.du, s.fy + o.dv), e1 = w.pt(s.fx + o.du + 0.01, s.fy + o.dv).sub(ctr), e2 = w.pt(s.fx + o.du, s.fy + o.dv + 0.01).sub(ctr);
    e1.addScaledVector(ctr, -e1.dot(ctr)).normalize(); e2.addScaledVector(ctr, -e2.dot(ctr)).addScaledVector(e1, -e2.dot(e1)).normalize();
    // a patch of the sphere: a disc of radius R laid on the ice, upright toward the far horizon
    const geo = new THREE.CircleGeometry(1, 72), pos = geo.attributes.position, q = new V3();
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); q.copy(ctr).addScaledVector(e1, x * o.R).addScaledVector(e2, -y * o.R).normalize().multiplyScalar(1.0028); pos.setXYZ(i, q.x, q.y, q.z); }
    geo.computeVertexNormals();
    const N = k === 'BRAND' ? 1024 : 768, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, transparent: true, depthWrite: false, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.visible = false; mesh.renderOrder = 3; scene.add(mesh);
    const lit = clamp(ctr.dot(w.sunDir) * 4 + 0.15, 0, 1);
    P[k] = { k, s, ctr, e1, e2, R: o.R, side: o.side, cv, x: cv.getContext('2d'), N, tex, mat, mesh, vis: 0, night: 1 - lit, drawn: -1 };
  }
  // the 3D preview: the shot itself
  const shot = makeShot(), SH = 0.07; shot.scale.setScalar(SH); shot.visible = false; scene.add(shot);
  // the WEB preview: the recording of drinkcryo.com
  const vid = document.createElement('video'); Object.assign(vid, { muted: true, loop: true, playsInline: true, preload: 'none' }); vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.src = 'img/cryo-site.webm';
  const vidPoster = new Image(); vidPoster.src = 'img/cryo-site.jpg';

  // ---------- painters: each draws its preview at time t (seconds since the beam landed) ----------
  function ring(p, t, a = 1) {   // the footprint: a pale survey circle with ticks, drawn round as the beam opens it
    const { x, N } = p, c = N / 2, r = N * 0.47, f = sstep(0, 0.35, t);
    x.save(); x.strokeStyle = `rgba(${BEAM},${0.75 * a})`; x.lineWidth = N * 0.006; x.beginPath(); x.arc(c, c, r, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); x.stroke();
    x.lineWidth = N * 0.003; for (let i = 0; i < 48 * f; i++) { const an = i / 48 * Math.PI * 2 - Math.PI / 2, l = i % 6 ? 0.015 : 0.04; x.beginPath(); x.moveTo(c + Math.cos(an) * r, c + Math.sin(an) * r); x.lineTo(c + Math.cos(an) * r * (1 - l), c + Math.sin(an) * r * (1 - l)); x.stroke(); }
    const g = x.createRadialGradient(c, c, r * 0.2, c, c, r); g.addColorStop(0, `rgba(${BEAM},${0.1 * a * f})`); g.addColorStop(1, `rgba(${BEAM},${0.02 * a * f})`); x.fillStyle = g; x.beginPath(); x.arc(c, c, r, 0, 7); x.fill();
    x.restore();
  }
  const paint = {
    LOGO(p, t) {
      const { x, N } = p; x.clearRect(0, 0, N, N); ring(p, t);
      if (!LOGO) return;
      const sc = N * 0.74 / LOGO.w, ox = N / 2 - LOGO.w * sc / 2, oy = N / 2 - LOGO.h * sc / 2, n = LOGO.paths.length;
      x.save(); x.translate(ox, oy); x.scale(sc, sc);
      // survey guides: the box and the baseline, drawn first and gone once the logo is filled
      const ga = sstep(0.05, 0.3, t) * (1 - sstep(1.2, 1.7, t));
      if (ga > 0) { x.strokeStyle = `rgba(${BEAM},${0.45 * ga})`; x.lineWidth = 0.6; x.setLineDash([3, 3]); x.strokeRect(-4, -4, LOGO.w + 8, LOGO.h + 8); x.beginPath(); x.moveTo(-10, LOGO.h * 0.8); x.lineTo(LOGO.w + 10, LOGO.h * 0.8); x.moveTo(LOGO.w / 2, -10); x.lineTo(LOGO.w / 2, LOGO.h + 10); x.stroke(); x.setLineDash([]); }
      // the beam traces each path in turn, left to right
      const fill = sstep(0.95, 1.45, t);
      if (fill > 0) { x.fillStyle = `rgba(10,10,11,${0.95 * fill})`; for (const q of LOGO.paths) x.fill(q.p); }
      x.lineWidth = 1.3; x.lineCap = 'round'; x.lineJoin = 'round';
      LOGO.paths.forEach((q, i) => {
        const s0 = 0.12 + i / n * 0.6, f = sstep(s0, s0 + 0.32, t); if (f <= 0) return;
        x.strokeStyle = `rgba(${BEAM},${0.95 - 0.8 * fill})`; x.setLineDash([q.len * f, q.len + 1]); x.stroke(q.p);
        if (f < 1) { x.setLineDash([]); }   // (the moving pen point is the beam itself)
      });
      x.setLineDash([]); x.restore();
    },
    '3D'(p, t) {
      const { x, N } = p; x.clearRect(0, 0, N, N); ring(p, t);
      const c = N / 2, f = sstep(0.1, 0.6, t);   // a ring of frost thrown up where the shot breaks the surface
      x.save(); x.strokeStyle = `rgba(240,246,255,${0.55 * f * (1 - sstep(1.2, 2.2, t))})`; x.lineWidth = N * 0.02; x.beginPath(); x.arc(c, c, N * 0.13 + f * N * 0.05, 0, 7); x.stroke(); x.restore();
    },
    WEB(p, t) {
      const { x, N } = p; x.clearRect(0, 0, N, N); ring(p, t);
      const c = N / 2, vw = N * 0.8, vh = vw * 10 / 16, x0 = c - vw / 2, y0 = c - vh / 2, on = sstep(0.15, 0.4, t), roll = 1 - sstep(0.25, 0.85, t);
      x.save(); x.beginPath(); x.arc(c, c, N * 0.465, 0, 7); x.clip();
      x.globalAlpha = on; x.fillStyle = '#050607'; x.fillRect(x0, y0, vw, vh);
      const src = vid.readyState >= 2 ? vid : (vidPoster.complete && vidPoster.naturalWidth ? vidPoster : null);
      if (src) {
        if (roll > 0.01) {   // the transmission rolls in, torn and banded, then locks
          const off = ((t * 2.6) % 1) * vh * roll;
          x.drawImage(src, x0, y0 + off, vw, vh); x.drawImage(src, x0, y0 + off - vh, vw, vh);
          x.fillStyle = `rgba(0,0,0,${0.35 * roll})`; for (let y = 0; y < vh; y += 6) x.fillRect(x0, y0 + y, vw, 3);
          x.fillStyle = `rgba(${BEAM},${0.25 * roll})`; x.fillRect(x0, y0 + ((t * 1.7) % 1) * vh, vw, vh * 0.05);
        } else x.drawImage(src, x0, y0, vw, vh);
      }
      x.globalAlpha = on * 0.9; x.strokeStyle = `rgba(${BEAM},0.6)`; x.lineWidth = N * 0.004; x.strokeRect(x0, y0, vw, vh);
      x.restore();
    },
    BRAND(p, t) {
      const { x, N } = p; x.clearRect(0, 0, N, N);
      const c = N / 2, R = N * 0.47, rev = sstep(0.05, 1.0, t);   // painted by the beam sweeping across, left to right
      x.save(); x.beginPath(); x.rect(0, 0, N * rev * 1.05, N); x.clip();
      // the pad: four colour bands round the rim, each with its hex code
      const cols = [['#FFDD00', '#0c0c0d'], ['#FD0000', '#fff'], ['#0c0c0d', '#fff'], ['#FFFFFF', '#0c0c0d']], names = ['#FFDD00', '#FD0000', '#000000', '#FFFFFF'];
      for (let i = 0; i < 4; i++) {
        const a0 = -Math.PI * 0.75 + i * Math.PI / 2, a1 = a0 + Math.PI / 2 - 0.05;
        x.strokeStyle = cols[i][0]; x.lineWidth = R * 0.2; x.beginPath(); x.arc(c, c, R * 0.88, a0, a1); x.stroke();
        { const am = (a0 + a1) / 2, low = Math.sin(am) > 0.2; x.save(); x.translate(c, c); x.rotate(am + (low ? -Math.PI / 2 : Math.PI / 2)); x.fillStyle = cols[i][1]; x.font = `700 ${R * 0.1}px ${HELV}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(names[i], 0, low ? R * 0.88 : -R * 0.88); x.restore(); }
      }
      // the centre: CRYO stencilled big on a yellow band, the type named under it
      x.fillStyle = '#FFDD00'; x.fillRect(c - R * 0.7, c - R * 0.26, R * 1.4, R * 0.44);
      x.fillStyle = '#0c0c0d'; x.font = `700 ${R * 0.4}px ${HELV}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CRYO', c, c - R * 0.03);
      x.globalCompositeOperation = 'destination-out';   // stencil bridges
      for (const fx of [-0.42, -0.14, 0.14, 0.42]) { x.fillRect(c + fx * R - R * 0.012, c - R * 0.2, R * 0.024, R * 0.06); x.fillRect(c + fx * R - R * 0.012, c + R * 0.07, R * 0.024, R * 0.06); }
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#FD0000'; x.fillRect(c - R * 0.7, c + R * 0.2, R * 1.4, R * 0.06);
      x.fillStyle = '#f4f4f2'; x.font = `700 ${R * 0.1}px ${HELV}`; x.fillText('HELVETICA NEUE', c, c + R * 0.4);
      x.font = `500 ${R * 0.065}px ${HELV}`; x.fillText('BOLD · MEDIUM · ROMAN', c, c + R * 0.52);
      // landing marks: chevrons in, a fine target cross
      x.strokeStyle = '#f4f4f2'; x.lineWidth = R * 0.03; for (const an of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { x.save(); x.translate(c, c); x.rotate(an); x.beginPath(); x.moveTo(-R * 0.06, -R * 0.66); x.lineTo(0, -R * 0.6); x.lineTo(R * 0.06, -R * 0.66); x.stroke(); x.restore(); }
      // weathering: the paint is on ice and has been flown over
      x.globalCompositeOperation = 'destination-out'; let s = 77; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${rn() * 0.5})`; const z = 1 + rn() * 4; x.fillRect(rn() * N, rn() * N, z, z * 0.6); }
      x.restore();
      ring(p, t, 0.5);
    }
  };

  const DONE = { LOGO: 1.8, '3D': 2.3, WEB: 99, BRAND: 1.1 };
  let cur = { k: null, st: -9, hold: -9 };
  const api = {
    P, shot,
    // want: the tag pointed at (or null); dive: the site being entered; landerAt(k): when its ship's beam lands
    update(F, want, diveK) {
      const T = F.T, rm = F.rm;
      const k = diveK || want;
      if (k && cur.k !== k) { cur = { k, st: T, hold: T + 2.3 }; for (const p of Object.values(P)) if (p.k === k && p.vis < 0.01) p.drawn = -1; }
      const shown = cur.k && (k === cur.k || T < cur.hold);
      const delay = rm ? 0 : 0.42;   // the ship swings over first
      for (const p of Object.values(P)) {
        const on = shown && p.k === cur.k, t = T - cur.st - delay;
        p.vis = on ? Math.max(p.vis, sstep(0, 0.22, t)) : Math.max(0, p.vis - F.dt / 0.55);
        if (rm && on) p.vis = sstep(0, 0.5, T - cur.st);
        p.mesh.visible = p.vis > 0.002;
        if (!p.mesh.visible) continue;
        const pt = rm ? 4 : (on ? t : Math.max(t, 2.5));
        // repaint only while the drawing is still changing (the recording changes every frame)
        const done = DONE[p.k], key = pt >= done ? 'done' : pt;
        if (p.k === 'WEB' || key !== p.drawn) { paint[p.k](p, Math.min(pt, done)); p.tex.needsUpdate = true; p.drawn = key; }
        // lit by the sun on the day side; on the night side the beam itself lights it
        p.mat.opacity = p.vis; p.mat.emissiveIntensity = p.vis * (0.1 + 0.95 * p.night);
      }
      // the shot rises out of its footprint and turns
      const s3 = P['3D'];
      if (s3) {
        const t = T - cur.st - delay, on = s3.vis > 0.002, up = cur.k === '3D' && shown ? (rm ? 1 : sstep(0.05, 0.95, t)) : s3.vis;
        shot.visible = on;
        if (on) {
          const n = s3.ctr.clone().normalize();
          shot.position.copy(n).multiplyScalar(1 - SH * 1.08 * (1 - up));
          shot.quaternion.setFromUnitVectors(new V3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), rm ? 0.6 : T * 0.45));
        }
      }
      // the recording only plays while it is showing
      const wv = P.WEB && P.WEB.vis > 0.002;
      if (wv && vid.paused) { if (vid.preload === 'none') vid.preload = 'auto'; vid.play().catch(() => {}); }
      if (!wv && !vid.paused) vid.pause();
      return cur;
    },
    current: () => cur,
    beamTarget(k) { const p = P[k]; return p ? { ctr: p.ctr, e1: p.e1, e2: p.e2, R: p.R, side: p.side, vis: p.vis } : null; }
  };
  return api;
}
