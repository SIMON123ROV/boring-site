/* (From the arrival pre-vis, landA/scan.js; the only change is that a scene may move the footprints: cfg.spots.)
   The hover: point at a kind of work and a survey ship comes over, drops a pale beam onto the ice and opens a scan
   footprint there. Inside it the real CRYO work appears, drawn on or rising from the surface, lit by the same sun:
   LOGO  the beam traces the CRYO logo onto the ice path by path, like a survey drawing, then fills it in
   3D    the shield generator's power cell rises out of the footprint on its cradle, turning slowly, its charge pulsing
   WEB   the drinkcryo.com recording plays in the footprint as a transmission (it rolls in, then settles)
   BRAND the system painted on the ice: colour proportions, a type specimen, the 45 degree cut (never the logo)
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

// ---- what the 3D site keeps: the shield generator's power cell, on its loading cradle. Plain geometry, nothing of ours on it. ----
export function makeCell() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.5, metalness: 0.65 }), dark = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.7, metalness: 0.4 });
  const core = new THREE.MeshStandardMaterial({ color: 0x9fdcff, emissive: 0x58c8ff, emissiveIntensity: 1.6, roughness: 0.3 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.45, metalness: 0.7 });
  const add = (geo, mat, y, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.rotation.x = rx; g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.3, 0.34, 0.08, 8), dark, 0.04);                      // foot
  add(new THREE.CylinderGeometry(0.17, 0.17, 0.78, 10), core, 0.5);                      // the charge itself, seen through the cage
  for (const y of [0.14, 0.38, 0.62, 0.86]) add(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 8), steel, y);   // collars
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.39, m = add(new THREE.BoxGeometry(0.05, 0.8, 0.05), steel, 0.5); m.position.x = Math.cos(a) * 0.235; m.position.z = Math.sin(a) * 0.235; }
  add(new THREE.CylinderGeometry(0.2, 0.26, 0.1, 8), dark, 0.95);                         // cap
  add(new THREE.TorusGeometry(0.11, 0.025, 6, 12), brass, 1.06);                          // lifting eye
  g.userData.core = core;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;   // about 1.1 units tall, base at y = 0
}

// ---- the four previews ----
export function makeScan(C, w, scene) {
  const V3 = THREE.Vector3, P = {};
  const site = k => C.sites.find(s => s.k === k);
  for (const k of Object.keys(SPOT)) {
    const s = site(k); if (!s) continue;
    const o = (C.cfg.spots && C.cfg.spots[k]) || SPOT[k], ctr = w.pt(s.fx + o.du, s.fy + o.dv), e1 = w.pt(s.fx + o.du + 0.01, s.fy + o.dv).sub(ctr), e2 = w.pt(s.fx + o.du, s.fy + o.dv + 0.01).sub(ctr);
    if (C.cfg.faceSeat && w.baseBasis) { const bb = w.baseBasis(); e1.copy(bb.rt); e2.copy(bb.up).negate(); }   // square to the seat's view, so a preview reads upright through the glass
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
  // the 3D preview: the generator's power cell, raised on its cradle for loading
  const shot = makeCell(), SH = C.cfg.cellSize || 0.07; shot.scale.setScalar(SH); shot.visible = false; scene.add(shot);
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
      const c = N / 2, f = sstep(0.1, 0.6, t);   // a ring of frost thrown up where the cell breaks the surface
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
      // the system, never the logo: the colour proportions, a type specimen, the 45 degree cut
      const { x, N } = p; x.clearRect(0, 0, N, N);
      const c = N / 2, R = N * 0.47, rev = sstep(0.05, 1.0, t);   // painted by the beam sweeping across, left to right
      x.save(); x.beginPath(); x.rect(0, 0, N * rev * 1.05, N); x.clip();
      x.save(); x.beginPath(); x.arc(c, c, R * 0.97, 0, 7); x.clip();
      // black and white in proportion, divided by the cut
      x.fillStyle = '#f4f4f2'; x.fillRect(c - R, c - R, 2 * R, 2 * R);
      x.fillStyle = '#0c0c0d'; x.beginPath(); x.moveTo(c - R, c - R); x.lineTo(c + R * 0.42, c - R); x.lineTo(c - R * 0.42, c + R); x.lineTo(c - R, c + R); x.closePath(); x.fill();
      // the ramp: the same cut as a shape, stepping up on the white side
      x.fillStyle = '#0c0c0d'; x.beginPath(); x.moveTo(c + R * 0.2, c + R * 0.62); x.lineTo(c + R * 0.62, c + R * 0.2); x.lineTo(c + R * 0.86, c + R * 0.2); x.lineTo(c + R * 0.86, c + R * 0.62); x.closePath(); x.fill();
      // yellow, once and small; red, a hairline
      x.fillStyle = '#FFDD00'; x.fillRect(c + R * 0.44, c - R * 0.6, R * 0.2, R * 0.2);
      x.strokeStyle = '#FD0000'; x.lineWidth = R * 0.014; x.beginPath(); x.moveTo(c - R, c + R * 0.3); x.lineTo(c + R, c + R * 0.3); x.stroke();
      // the specimen
      x.fillStyle = '#f4f4f2'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = `700 ${R * 0.62}px ${HELV}`; x.fillText('Aa', c - R * 0.78, c + R * 0.16);
      x.font = `700 ${R * 0.115}px ${HELV}`; x.fillText('0123456789', c - R * 0.66, c + R * 0.5);
      x.restore();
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
          shot.userData.core.emissiveIntensity = rm ? 1.6 : 1.2 + 0.9 * Math.sin(T * 2.4) * up;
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
