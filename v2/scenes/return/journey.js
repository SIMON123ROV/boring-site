/* On click: the journey. Rough animatics that share one stripped copy of Arrival A's moon:
   the same globe frame, sun, LOGO site, scan footprint and lander (the crescent interceptor), so the framing is honest.
   Everything else (haze, glows, war room) is grey-box pre-vis. */
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/loaders/GLTFLoader.js';
import * as PL from './plates.js';
import { MeshoptDecoder } from '../../vendor/three/libs/meshopt_decoder.module.js';

const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const PH = '255,74,30';      // the tag red-orange
const CREAM = '#efe9dc', INK = '#161618', HELV = '"Helvetica Neue",Helvetica,Arial,sans-serif', MONO = '"IBM Plex Mono",ui-monospace,monospace';

/* ---------- one shared renderer ---------- */
let R = null;
function rend() {
  if (R !== null) return R;
  try {
    const t = document.createElement('canvas'); if (!(t.getContext('webgl2') || t.getContext('webgl'))) throw 0;
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.2; R.outputColorSpace = THREE.SRGBColorSpace;
  } catch (_) { R = false; }
  return R;
}

/* ---------- the moon, framed exactly as Arrival A frames it ---------- */
const sph = (tu, tv) => { const p = tu * Math.PI * 2, t = tv * Math.PI; return new V3(-Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)); };
const S = 0.85, ALT = 0.62, TILT = 0.62, BASEZ = 1.08;
const c0 = sph(0.55, 0.82);
const up0 = new V3(0, -1, 0).addScaledVector(c0, c0.y).normalize();
const e0 = new V3().crossVectors(up0, c0).normalize();
const pt = (u, v, o = new V3()) => o.copy(c0).addScaledVector(e0, (u - 0.5) * S).addScaledVector(up0, (0.5 - v) * S * 0.5625).normalize();
const sunDir = new V3();
{ const [au, av, el] = [-0.12, -0.42, 0.2], tgt = pt(0.5, 0.52), N = tgt.clone(), upT = up0.clone().addScaledVector(N, -up0.dot(N)).normalize();
  const tilt = TILT * sstep(0.04, 0.5, ALT) + 0.05, cam0 = tgt.clone().addScaledVector(N.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(upT, -Math.sin(tilt)), ALT);
  const d = pt(au, av).multiplyScalar(1.15).sub(cam0).normalize(), n = pt(0.5, 0.42), m = d.clone().addScaledVector(n, -d.dot(n)).normalize();
  sunDir.copy(n).multiplyScalar(Math.sin(el)).addScaledVector(m, Math.cos(el)).normalize(); }
function orbitView(cx, cy, z = BASEZ) {
  const tgt = pt(cx, cy), N = tgt.clone(), upT = up0.clone().addScaledVector(N, -up0.dot(N)).normalize();
  const alt = ALT * BASEZ / z, tilt = TILT * sstep(0.04, 0.5, alt) + 0.05;
  const dir = N.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(upT, -Math.sin(tilt));
  return { pos: tgt.clone().addScaledVector(dir, alt), look: tgt, up: upT, fov: 40 };
}
// the LOGO site and its scan footprint (Arrival A: site fx .5 fy .42, footprint dv .095, radius .07)
const SITE = pt(0.5, 0.42), FR = 0.07, CTR = pt(0.5, 0.515);
const E1 = pt(0.51, 0.515).sub(CTR); E1.addScaledVector(CTR, -E1.dot(CTR)).normalize();
const E2 = pt(0.5, 0.525).sub(CTR); E2.addScaledVector(CTR, -E2.dot(CTR)).addScaledVector(E1, -E2.dot(E1)).normalize();
// a point x, y moon radii across the ice from the footprint centre, h radii up
const L = (x, y, h = 0) => CTR.clone().addScaledVector(E1, x).addScaledVector(E2, y).normalize().multiplyScalar(1 + h);
const nrm = p => p.clone().normalize();
const DECAL_H = 0.0028;

/* ---------- assets ---------- */
const tl = new THREE.TextureLoader();
const loadTex = src => new Promise(r => tl.load(src, r, undefined, () => r(null)));
let LOGO_ = null;   // { paths:[{p:Path2D,len}], w, h }
const logoP = fetch('img/cryo-logo.svg').then(r => r.text()).then(txt => {
  const doc = new DOMParser().parseFromString(txt, 'image/svg+xml'), vb = doc.documentElement.getAttribute('viewBox').split(/[\s,]+/).map(Number);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute'; document.body.appendChild(svg);
  const paths = [...doc.querySelectorAll('path')].map(p0 => { const d = p0.getAttribute('d'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p); const len = p.getTotalLength(), x = p.getBBox().x; return { p: new Path2D(d), len, x }; });
  svg.remove(); paths.sort((a, b) => a.x - b.x); LOGO_ = { paths, w: vb[2], h: vb[3] };
}).catch(() => {});
// the Boring wordmark, for the homepage: drawn on the war-room screen and on the homepage placeholder
const BMARK_D = ["M0,0h5.65c1.52,0,2.63.88,2.630,2.46,0,1.14-.18,1.9-1.34,2.31v.04c1.13.38,1.34,1.06,1.34,2.18,0,1.66-.98,2.6-2.63,2.6H0V0ZM4.89,3.55c0-.44-.37-.48-.72-.48h-.77v.95h.71c.3,0,.78-.07.78-.47ZM4.89,6.140c0-.4-.47-.47-.78-.47h-.71v.95h.82c.36,0,.67-.05.67-.48Z", "M8.82,7.35V2.49c0-1.31,1.04-2.49,2.39-2.49h3.21c1.49,0,2.59,1.01,2.590,2.52v4.86c0,1.42-1.69,2.22-2.93,2.22h-2.54c-1.38,0-2.72-.71-2.72-2.24ZM13.52,5.53v-1.27c0-.38-.01-1.06-.55-1.06s-.54.67-.54,1.06v1.4c0,.36.07.88.54.88.53,0,.55-.62.55-1.01Z", "M17.68,0h5.42c1.5,0,2.81.86,2.81,2.47v1.51c0,1.07-.79,2-1.8,2.28l.04.04h2.65V0h3.51v9.59h-6.61c-.67,0-1.1-.36-1.55-.83l-1-1.04v1.87h-3.48V0ZM22.65,3.79c0-.61-.54-.56-1.010-.56h-.49v1.25h.49c.56,0,1.01,0,1.01-.68Z", "M31.27,0h3.38l1.77,2.76V0h3.53v9.59h-3.51l-1.66-2.69v2.69h-3.51V0Z", "M40.74,7.39V2.53c0-1.28.84-2.53,2.22-2.53h4.25v3.41h-2.18c-.83,0-.89,1.04-.89,1.64,0,.94.16,1.28,1.09,1.28v-2.18h3.24v5.44h-4.91c-1.34,0-2.82-.67-2.82-2.21Z"];
let BORING = null;
function bmarkInit() { if (BORING) return; const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute'; document.body.appendChild(svg);
  const paths = BMARK_D.map(d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p); return { p: new Path2D(d), len: p.getTotalLength() }; }); svg.remove(); BORING = { paths, w: 48.46, h: 9.59 }; }
// the lander and the plates are only needed when a fly-down player is on the page
const NEED_RIDE = !!document.querySelector('.player[data-j^="ride"]');
const shipP = !NEED_RIDE ? Promise.resolve(null) : import('./ships/crescent.js').then(mod => {
  const bin = atob(mod.default), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder); return new Promise((res, rej) => ld.parse(buf.buffer, '', res, rej));
}).catch(e => { console.error(e); return null; });

// draw the CRYO logo centred at (x, y), w wide; mode 'fill' | 'stroke'; p = how much of it is drawn (stroke order)
function drawLogo(x, cx, cy, w, { mode = 'fill', col = INK, p = 1, lw = 2, glow = 0, mark = null } = {}) {
  const LOGO = mark || LOGO_; if (!LOGO) return;
  const k = w / LOGO.w; x.save(); x.translate(cx - w / 2, cy - LOGO.h * k / 2); x.scale(k, k);
  if (glow) { x.shadowColor = col; x.shadowBlur = glow / k; }
  if (mode === 'fill') { x.fillStyle = col; for (const q of LOGO.paths) x.fill(q.p); }
  else {
    x.strokeStyle = col; x.lineWidth = lw / k; x.lineJoin = 'round';
    const tot = LOGO.paths.reduce((s, q) => s + q.len, 0); let left = tot * p;
    for (const q of LOGO.paths) { if (left <= 0) break; const d = Math.min(q.len, left); x.setLineDash([d, q.len + 1]); x.stroke(q.p); left -= q.len; }
  }
  x.restore();
}
// the placeholder destination: the first frame of a viewer. logoFrac = logo width / frame width, so a shot can match it
// the homepage placeholder: where 'Back to the homepage' lands
export function drawHome(x, W, H, a = 1, markFrac = null) {
  if (a <= 0) return; bmarkInit(); x.save(); x.globalAlpha = a; x.fillStyle = '#0e0d0c'; x.fillRect(0, 0, W, H);
  const mf = markFrac ?? (W > H ? 0.34 : 0.66); drawLogo(x, W / 2, H * 0.5, W * mf, { mark: BORING, col: '#ece7dc' });
  const m = Math.max(12, W * 0.025), fs = Math.max(11, Math.min(15, W * 0.016));
  x.fillStyle = '#ece7dc'; x.font = `500 ${fs}px ${MONO}`; x.textBaseline = 'top'; x.fillText('BORING · HOME — homepage', m, m);
  x.fillStyle = 'rgba(236,231,220,.5)'; x.textBaseline = 'bottom'; x.fillText('placeholder: first frame', m, H - m);
  x.strokeStyle = 'rgba(236,231,220,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(m, m + fs * 1.6); x.lineTo(W - m, m + fs * 1.6); x.stroke();
  x.restore();
}
export function drawViewer(x, W, H, a = 1, logoFrac = null) {
  if (a <= 0) return; x.save(); x.globalAlpha = a;
  x.fillStyle = CREAM; x.fillRect(0, 0, W, H);
  const lf = logoFrac ?? (W > H ? 0.34 : 0.66); drawLogo(x, W / 2, H * 0.5, W * lf);
  const m = Math.max(12, W * 0.025), fs = Math.max(11, Math.min(15, W * 0.016));
  x.fillStyle = INK; x.font = `500 ${fs}px ${MONO}`; x.textBaseline = 'top'; x.fillText('CRYO · LOGO — viewer', m, m);
  x.fillStyle = 'rgba(22,22,24,.5)'; x.textBaseline = 'bottom'; x.fillText('placeholder: first frame', m, H - m);
  x.strokeStyle = 'rgba(22,22,24,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(m, m + fs * 1.6); x.lineTo(W - m, m + fs * 1.6); x.stroke();
  x.restore();
}

/* ---------- the globe scene ---------- */
const G = {};
function buildGlobe() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0);
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.2); sun.position.copy(sunDir).multiplyScalar(10); sc.add(sun);
  sc.add(new THREE.HemisphereLight(0x8fa4c8, 0x000000, 0.05));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, bumpScale: 0.7 });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 256, 128), mat); sc.add(planet);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.022, 96, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { sun: { value: sunDir } },
    vertexShader: 'varying vec3 n,wp;void main(){n=normalize((modelMatrix*vec4(normal,0.)).xyz);vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec3 sun;varying vec3 n,wp;void main(){vec3 v=normalize(cameraPosition-wp);float f=pow(1.-max(dot(n,v),0.),4.5);float d=smoothstep(-.25,.35,dot(n,sun));float b=pow(max(dot(-v,sun),0.),3.);gl_FragColor=vec4(vec3(.55,.75,1.)*f*d*1.6+vec3(.75,.85,1.)*f*b*1.1,1.);}'
  })); sc.add(atm);
  { const r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(5), N = 1600, p = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const v = new V3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(120); p.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    sc.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.3, sizeAttenuation: false, color: 0xb8bcc4 }))); }
  // the scan footprint: a patch of the sphere with a canvas on it
  const geo = new THREE.CircleGeometry(1, 96), pos = geo.attributes.position, q = new V3();
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); q.copy(CTR).addScaledVector(E1, x * FR).addScaledVector(E2, -y * FR).normalize().multiplyScalar(1 + DECAL_H); pos.setXYZ(i, q.x, q.y, q.z); }
  geo.computeVertexNormals();
  const dc = document.createElement('canvas'); dc.width = dc.height = 1024; const dtex = new THREE.CanvasTexture(dc); dtex.colorSpace = THREE.SRGBColorSpace; dtex.anisotropy = 8;
  const dmat = new THREE.MeshStandardMaterial({ map: dtex, emissiveMap: dtex, emissive: 0xffffff, emissiveIntensity: 0, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
  const decal = new THREE.Mesh(geo, dmat); decal.renderOrder = 3; sc.add(decal);
  // the survey beam: an open cone, apex at the ship's belly
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 48, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffeee0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.renderOrder = 4; sc.add(beam);
  // the up-link (option 3): a thin column of light from the ship toward the sky
  const link = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xfff2e6, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  link.visible = false; sc.add(link);
  const ship = new THREE.Group(); ship.visible = false; sc.add(ship);
  Object.assign(G, { sc, mat, planet, decal, dc, dx: dc.getContext('2d'), dtex, dmat, beam, link, ship, cam: new THREE.PerspectiveCamera(40, 1, 0.0004, 300), key: '' });
}
function fitShip(gl, len) {
  const m = gl.scene.clone(true), b = new THREE.Box3().setFromObject(m), s = b.getSize(new V3()), k = len / Math.max(s.x, s.y, s.z), c = b.getCenter(new V3());
  m.position.sub(c.multiplyScalar(k)); m.scale.setScalar(k); const g = new THREE.Group(), inner = new THREE.Group(); inner.add(m); g.add(inner); g.userData.len = s.z * k; return g;
}
// paint the footprint: k = 0 the hover preview traced on the ice, 1 = the viewer's cream frame. iris > 0 = option 4's pad hatch
function paintDecal(k, iris = 0, open = 0) {
  const key = `${k.toFixed(3)}|${iris.toFixed(3)}|${open.toFixed(3)}|${!!LOGO_}`; if (key === G.key) return; G.key = key;
  const x = G.dx, N = 1024, c = N / 2; x.clearRect(0, 0, N, N);
  x.save(); x.beginPath(); x.arc(c, c, c - 2, 0, 7); x.clip();
  // the beam's pale footprint, then the viewer's cream coming up under the logo
  const g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, `rgba(255,240,228,${0.16 * (1 - k)})`); g.addColorStop(1, `rgba(255,240,228,${0.05 * (1 - k)})`); x.fillStyle = g; x.fillRect(0, 0, N, N);
  if (k > 0) { x.globalAlpha = k; x.fillStyle = CREAM; x.fillRect(0, 0, N, N); x.globalAlpha = 1; }
  const lw = N * 0.3;
  if (iris > 0) {   // the logo fades to pad markings, then the iris opens on a lit shaft
    x.globalAlpha = 1 - iris; drawLogo(x, c, c, lw, { mode: 'stroke', col: 'rgba(30,30,34,.8)', lw: 3 }); x.globalAlpha = iris;
    x.fillStyle = 'rgba(70,72,78,.95)'; x.beginPath(); x.arc(c, c, N * 0.34, 0, 7); x.fill();
    x.strokeStyle = 'rgba(235,232,224,.85)'; x.lineWidth = 10; x.beginPath(); x.arc(c, c, N * 0.4, 0, 7); x.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; x.fillStyle = 'rgba(255,214,150,.9)'; x.beginPath(); x.arc(c + Math.cos(a) * N * 0.37, c + Math.sin(a) * N * 0.37, 7, 0, 7); x.fill(); }
    const hr = N * 0.33 * open;
    if (hr > 1) { const sg = x.createRadialGradient(c, c, 0, c, c, hr); sg.addColorStop(0, '#000'); sg.addColorStop(0.85, '#050505'); sg.addColorStop(1, 'rgba(255,200,140,.9)'); x.fillStyle = sg; x.beginPath(); x.arc(c, c, hr, 0, 7); x.fill(); }
    // eight blades, each swung back by the opening
    x.strokeStyle = 'rgba(20,20,22,.8)'; x.lineWidth = 4;
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + open * 0.9; x.beginPath(); x.moveTo(c + Math.cos(a) * hr, c + Math.sin(a) * hr); x.quadraticCurveTo(c + Math.cos(a + 0.5) * N * 0.24, c + Math.sin(a + 0.5) * N * 0.24, c + Math.cos(a + 1.1) * N * 0.34, c + Math.sin(a + 1.1) * N * 0.34); x.stroke(); }
    x.globalAlpha = 1;
  } else {
    // traced on the ice (stroke) settling into the solid mark
    drawLogo(x, c, c, lw, { mode: 'stroke', col: `rgba(26,26,30,${0.85 * (1 - k)})`, lw: 3 });
    if (k > 0) drawLogo(x, c, c, lw, { col: `rgba(22,22,24,${k})` });
  }
  x.restore();
  x.strokeStyle = `rgba(255,240,228,${0.55 * (1 - k)})`; x.lineWidth = 6; x.beginPath(); x.arc(c, c, c - 6, 0, 7); x.stroke();
  G.dtex.needsUpdate = true; G.dmat.emissiveIntensity = k * 0.95;
}

/* ---------- the war room (option 3): the real set (AI concepts, then Meshy, then Blender), lit cool; red-orange only on the screen ---------- */
const WR = {};
function buildWar() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x040404); sc.fog = new THREE.Fog(0x040404, 9, 22);
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 640; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;
  const glow = new THREE.PointLight(0xff4a1e, 3, 5, 2); glow.position.set(0, 2.5, -3.4); sc.add(glow);
  sc.add(new THREE.HemisphereLight(0xa8b6c8, 0x24221f, 1.1));
  const key = new THREE.SpotLight(0xd6e2f0, 40, 14, 0.75, 0.9, 1.2); key.position.set(0, 5.4, 0.2); key.target.position.set(0, 0.9, -2.2); sc.add(key, key.target);
  const rim = new THREE.SpotLight(0xb8c8dc, 30, 18, 0.9, 0.8, 1.3); rim.position.set(-3, 4.5, 4); rim.target.position.set(0, 2, -3.9); sc.add(rim, rim.target);
  Object.assign(WR, { sc, cv, x: cv.getContext('2d'), tex, cam: new THREE.PerspectiveCamera(50, 1, 0.05, 60), key: '' });
}
async function loadWar() {
  const mod = await import('./room/warroom.js'), bin = atob(mod.default), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
  const gl = await new Promise((res, rej) => ld.parse(buf.buffer, '', res, rej));
  gl.scene.traverse(o => { if (!o.isMesh) return;
    if (o.name === 'crt_screen' || (o.material && o.material.name === 'crt_screen')) o.material = new THREE.MeshBasicMaterial({ map: WR.tex, toneMapped: false });
    else if (o.material && o.material.emissive && o.material.name !== 'lamp_glass') o.material.emissiveIntensity = Math.min(o.material.emissiveIntensity ?? 1, 1); });
  WR.sc.add(gl.scene);
}
// the 1977 briefing-room colour: red-orange vectors on black, redrawing what the lander sent
function paintCRT(p, t) {
  const key = `${p.toFixed(3)}|${Math.floor(t * 12)}`; if (key === WR.key) return; WR.key = key;
  const x = WR.x, W = 1280, H = 640; x.fillStyle = '#060201'; x.fillRect(0, 0, W, H);
  x.save(); x.strokeStyle = `rgba(${PH},.22)`; x.lineWidth = 1.5; for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(i * W / 12, 0); x.lineTo(i * W / 12, H); x.stroke(); } for (let i = 1; i < 7; i++) { x.beginPath(); x.moveTo(0, i * H / 7); x.lineTo(W, i * H / 7); x.stroke(); } x.restore();
  bmarkInit(); drawLogo(x, W / 2, H * 0.5, W * 0.34, { mode: 'stroke', col: `rgb(${PH})`, lw: 3.2, p, glow: 14, mark: BORING });
  x.fillStyle = `rgb(${PH})`; x.font = `500 26px ${MONO}`; x.shadowColor = `rgb(${PH})`; x.shadowBlur = 10;
  x.fillText('BORING / HOME', 48, 64); x.textAlign = 'right'; x.fillText(p < 1 ? `LOADING ${Math.round(p * 100)}%` : 'HOME', W - 48, 64); x.textAlign = 'left'; x.shadowBlur = 0;
  const sy = (t * 0.6 % 1) * H; const g = x.createLinearGradient(0, sy - 60, 0, sy + 4); g.addColorStop(0, `rgba(${PH},0)`); g.addColorStop(1, `rgba(${PH},.25)`); x.fillStyle = g; x.fillRect(0, sy - 60, W, 64);
  x.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < H; y += 4) x.fillRect(0, y, W, 2);
  WR.tex.needsUpdate = true;
}

/* ---------- camera rig: keyframes with eased segments ---------- */
function rig(keys, t, cam) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], u = b ? sstep(a.t, b.t, t) : 0, B = b || a;
  cam.position.copy(a.pos).lerp(B.pos, u); cam.up.copy(a.up).lerp(B.up, u).normalize();
  cam.lookAt(new V3().copy(a.look).lerp(B.look, u)); cam.fov = lerp(a.fov ?? 40, B.fov ?? 40, u); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
const tangentTo = (from, to) => { const n = nrm(from), d = to.clone().sub(from); return d.addScaledVector(n, -d.dot(n)).normalize(); };
function poseShip(g, p, fwd, up, roll = 0, show = true) { g.visible = show; if (!show) return; g.position.copy(p); g.up.copy(up); g.lookAt(p.clone().add(fwd)); g.rotateZ(roll); }
function aimBeam(from, on) {
  G.beam.visible = on > 0.01; if (!G.beam.visible) return;
  const d = CTR.clone().multiplyScalar(1 + DECAL_H).sub(from), len = d.length();
  G.beam.position.copy(from); G.beam.quaternion.setFromUnitVectors(new V3(0, -1, 0), d.normalize()); G.beam.scale.set(FR * 0.95, len, FR * 0.95); G.beam.material.opacity = 0.12 * on;
}
const proj = (v, cam, W, H) => { const q = v.clone().project(cam); return { x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, z: q.z }; };
function glow(x, p, r, rgb, a) { if (a <= 0.01 || r < 1) return; const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.35, `rgba(${rgb},${a * 0.35})`); g.addColorStop(1, `rgba(${rgb},0)`); x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(p.x - r, p.y - r, r * 2, r * 2); x.restore(); }
// the red-orange tag, as Arrival A draws it
function tag(x, cam, W, H, a, clickK = -1) {
  if (a <= 0.01) return; const p = proj(SITE, cam, W, H); if (p.z > 1) return; const s = Math.max(0.7, W / 1100);
  x.save(); x.globalAlpha = a; x.strokeStyle = `rgb(${PH})`; x.fillStyle = `rgb(${PH})`; x.lineWidth = 1.6 * s; x.shadowColor = `rgb(${PH})`; x.shadowBlur = 6;
  const b = 11 * s; for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.beginPath(); x.moveTo(p.x + sx * b, p.y + sy * b * 0.4); x.lineTo(p.x + sx * b, p.y + sy * b); x.lineTo(p.x + sx * b * 0.4, p.y + sy * b); x.stroke(); }
  x.beginPath(); x.arc(p.x, p.y, 3 * s, 0, 7); x.stroke();
  x.beginPath(); x.moveTo(p.x + b, p.y - b); x.lineTo(p.x + 26 * s, p.y - 26 * s); x.lineTo(p.x + 86 * s, p.y - 26 * s); x.stroke();
  x.font = `500 ${Math.round(17 * s)}px ${MONO}`; x.fillText('LOGO', p.x + 30 * s, p.y - 32 * s);
  if (clickK >= 0 && clickK <= 1) { x.globalAlpha = a * (1 - clickK); x.beginPath(); x.arc(p.x, p.y, (8 + clickK * 40) * s, 0, 7); x.stroke(); }
  x.restore();
}
function frostHaze(x, W, H, a, T) {
  if (a <= 0.01) return; x.save();
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(214,226,238,${a * 0.85})`); g.addColorStop(1, `rgba(190,206,222,${a * 0.65})`); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'lighter'; x.strokeStyle = `rgba(255,255,255,${a * 0.35})`; x.lineWidth = 1;
  for (let i = 0; i < 40; i++) { const sx = ((i * 97.3 + T * 900 * (0.6 + (i % 5) * 0.2)) % (W * 1.4)) - W * 0.2, sy = (i * 53.1) % H; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - 40, sy + 120); x.stroke(); }
  x.restore();
}
function hud(x, W, H, a) {   // Arrival A's corner marks, so we know we start in the same frame
  if (a <= 0.01) return; x.save(); x.globalAlpha = a; x.strokeStyle = `rgb(${PH})`; x.lineWidth = 1.5; const m = 14, k = 22;
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const cx = sx ? W - m : m, cy = sy ? H - m : m; x.beginPath(); x.moveTo(cx + (sx ? -k : k), cy); x.lineTo(cx, cy); x.lineTo(cx, cy + (sy ? -k : k)); x.stroke(); }
  x.restore();
}

/* ---------- the four journeys ---------- */
const O = orbitView(0.5, 0.48);
const HOV = L(-0.084, -0.021, 0.03), HOVF = tangentTo(HOV, CTR);
const bob = t => (RM.matches ? 0 : Math.sin(t * 2.2) * 0.0012);
const endH = a => (FR * 0.97) / (Math.tan(20 * Math.PI / 180) * Math.sqrt(1 + a * a)) + DECAL_H;
const logoFracAt = (h, a) => (0.3 * 2 * FR) / (2 * (h - DECAL_H) * Math.tan(20 * Math.PI / 180) * a);
const startFrame = (F, t, clickAt = 0.25) => {   // shared opening: Arrival A's hover, then the click
  poseShip(G.ship, HOV.clone().multiplyScalar(1 + bob(F.T) / 1.03), HOVF, nrm(HOV)); aimBeam(HOV, 1); paintDecal(0);
  return sstep(clickAt, clickAt + 0.5, t);
};

/* ---------- option 1's last shot, shared with the return: top-down onto the footprint (plate 7) ---------- */
const TXP = Math.tan(22.5 * Math.PI / 180) * 16 / 9;
const seg01 = (a, b, t) => clamp((t - a) / (b - a), 0, 1);
const R7 = 2.0;
function settleGeom(F) { const pl = PL.PLATES[6], C = PL.surf(pl, 0.5, 0.5), d = C.length(), a = F.W / F.H, vf = a > 16 / 9 ? 2 * Math.atan(Math.tan(20 * Math.PI / 180) * (16 / 9) / a) : 40 * Math.PI / 180;
  const dEnd = R7 / (0.97 * Math.tan(vf / 2)); return { C, d, dEnd }; }
function settleFrac(F) { const { dEnd } = settleGeom(F); return PL.screenFrac(0.6 * R7, dEnd, F); }
// k: camera progress (by time t), alpha: blend over the frame beneath, cream: override of the cream fade
// one 2D logo carried between two plates' footprints during a dissolve, so we never see two
function logoCarry(x, A, B, k) {
  const L = (p, q) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)], c = L(A.c, B.c), ex = L(A.ex, B.ex), ey = L(A.ey, B.ey);
  x.save(); x.transform(ex[0] / 512, ex[1] / 512, -ey[0] / 512, -ey[1] / 512, c[0], c[1]); drawLogo(x, 0, 0, 1024 * 0.6, { col: 'rgba(30,32,38,.66)' }); x.restore();
}
function settle(F, t, alpha, cream, hide) {
  const { C, d, dEnd } = settleGeom(F), u = sstep(8.85, 9.6, t), z = -(d - dEnd) * u - 0.6 * (1 - sstep(8.6, 9.0, t));
  PL.plateFrame(F, { plate: 6, cam: { pos: [0, 0, z], look: [0, 0, z - 5], fov: 40 }, logo: { pos: C.toArray(), normal: [0, 0, 1], up: [0, 1, 0], r: R7, trace: 1, cream: cream ?? sstep(9.0, 9.6, t), hide: !!hide }, grains: 0.2, shake: 0.1 }, alpha);
}

/* ---------- option 1, the shooting script (flydown_script.md): eight shots, 12.5 s ---------- */
// a point in front of a camera at the origin looking down -Z: screen position sx, sy (0..1, top-left), distance d, vertical fov fv
const scr = (sx, sy, d, fv = 40) => { const ty = Math.tan(fv * Math.PI / 360), tx = ty * 16 / 9; return [(2 * sx - 1) * tx * d, (1 - 2 * sy) * ty * d, -d]; };
const path = (keys, u) => { let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++; const A = keys[i], B = keys[i + 1], k = sstep(A[0], B[0], u); return A.slice(1).map((v, j) => lerp(v, B[j + 1], k)); };
const pathLin = (keys, u) => { let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++; const A = keys[i], B = keys[i + 1], k = clamp((u - A[0]) / (B[0] - A[0]), 0, 1); return A.slice(1).map((v, j) => lerp(v, B[j + 1], k)); };
const vsub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const vnrm = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
const yawUp = (v, up, ang) => { const q = new V3(...v).applyAxisAngle(new V3(...up).normalize(), ang); return q.toArray(); };
const blipAt = (t, t0, n = 0.08) => (t >= t0 && t < t0 + n ? 1 : t >= t0 + n && t < t0 + n + 0.05 ? 1 - (t - t0 - n) / 0.05 : 0);
// shot 1, THE BREAK (0-1.5): Arrival A's frame; the beam switches off, the lander banks hard and peels away left to right, nose dipping
const RIGHT = (() => { const c = new THREE.PerspectiveCamera(40, 16 / 9, 0.001, 10); const o = orbitView(0.5, 0.48); c.position.copy(o.pos); c.up.copy(o.up); c.lookAt(o.look); c.updateMatrixWorld(); const r = new V3().setFromMatrixColumn(c.matrixWorld, 0), n = nrm(HOV); return r.addScaledVector(n, -r.dot(n)).normalize(); })();
function ride1(F, t) {
  const { x, W, H } = F, cam = G.cam; rig([{ t: 0, ...O }, { t: 1.5, ...O }], t, cam);
  const k = sstep(0.3, 1.5, t), e = k * k;
  const p = HOV.clone().multiplyScalar(1 + bob(F.T) / 1.03 * (1 - k)).addScaledVector(RIGHT, 0.07 * e).multiplyScalar(1 - 0.006 * e);
  const n = nrm(p), fwd = HOVF.clone().lerp(RIGHT, sstep(0.3, 0.8, t)).addScaledVector(n, -0.5 * sstep(0.6, 1.3, t)).normalize();
  poseShip(G.ship, p, fwd, n, -0.9 * sstep(0.35, 0.65, t) * (1 - 0.5 * sstep(0.9, 1.5, t)));
  aimBeam(HOV.clone().multiplyScalar(1 + bob(F.T) / 1.03), 1 - sstep(0.22, 0.3, t)); paintDecal(0);
  F.render(G.sc, cam); tag(x, cam, W, H, 1 - sstep(0.6, 1.2, t)); hud(x, W, H, 1);
  const sp = proj(p, cam, W, H); glow(x, sp, 26, '150,210,255', 0.8 * sstep(0.45, 0.8, t));
  if (window.__cap) window.__cap.push({ plate: 'globe', alpha: 1, ship: { scr: [sp.x / W, sp.y / H, sp.z], dist: cam.position.distanceTo(p) }, fx: { beam: 1 - sstep(0.22, 0.3, t), rcs: t > 0.52 && t < 0.68 ? 1 : 0 } });
  if (t > 0.52 && t < 0.68) glow(x, { x: sp.x - 8, y: sp.y - 6 }, 14, '255,255,255', 0.9);   // the one thruster puff on the bank
}
// shot 2, THE OVERHEAD PASS (1.5-3.5): low, looking up, the moon's curve along the top; the ship passes over the lens belly first and shrinks to an engine light
function shot2(F, t) {
  const u = (t - 1.5) / 2, d = Math.exp(pathLin([[0, Math.log(0.75)], [0.18, Math.log(1.05)], [0.45, Math.log(5)], [1, Math.log(46)]], u)[0]);
  const [sx, sy] = path([[0, 0.02, -0.45], [0.18, 0.42, 0.12], [0.45, 0.56, 0.24], [1, 0.64, 0.23]], u), pos = scr(sx, sy, d, 44);
  const ahead = scr(...path([[0, 0.02, -0.45], [0.18, 0.42, 0.12], [0.45, 0.56, 0.24], [1, 0.64, 0.23]], Math.min(1, u + 0.03)), Math.exp(pathLin([[0, Math.log(0.75)], [0.18, Math.log(1.05)], [0.45, Math.log(5)], [1, Math.log(46)]], Math.min(1, u + 0.03))[0]), 44);
  const fwd = vnrm(vsub(ahead, pos)), up = vnrm(pos);   // top away from the lens: we see the belly
  PL.plateFrame(F, { plate: 7, cam: { pos: [0, 0, 0], look: [0, 0, -5], fov: 44 }, ship: { pos, fwd, up, roll: 0.1 }, burn: 0.7, burnMin: 0.05, burnScale: 0.18 + 0.82 * sstep(0.3, 0.6, u), grains: 0.35, grainV: [0.2, 0.05], shake: u > 0.1 && u < 0.3 ? 4 : 0.4, phoneX: sx });
}
// shot 3, THE DEORBIT BURN (3.5-5.0): tracking alongside at matched speed; three bursts flip it tail-first, the engine lights, the frame shakes, it drops away
function shot3(F, t) {
  const u = (t - 3.5) / 1.5, cx = 0.9 * u - 0.45, up = PL.PLATES[0].up;
  const flip = sstep(3.62, 3.75, t) * (1 / 3) + sstep(3.82, 3.95, t) * (1 / 3) + sstep(4.02, 4.15, t) * (1 / 3);
  const burn = sstep(4.25, 4.3, t), fall = Math.max(0, t - 4.3);
  const pos = [cx + 0.15, -0.35 - 0.5 * fall * fall, -3.8 - 3.5 * fall * fall];   // drops away and falls behind into depth, never back across the frame
  const rcs = Math.max(blipAt(t, 3.62), blipAt(t, 3.82), blipAt(t, 4.02));
  PL.plateFrame(F, { plate: 0, cam: { pos: [cx, 0, 0], look: [cx, -0.2, -5], fov: 36 }, ship: { pos, fwd: yawUp([1, -0.05, -0.25], up, Math.PI * flip), roll: 0.05 * Math.sin(F.T) }, rcs, burn, heat: burn,
    grains: 0.5, grainV: [-0.6, 0.03], shake: burn > 0 ? 2 + 5 * (1 - sstep(4.3, 4.7, t)) : 0.4 });
}
// shot 4, THROUGH THE VEIL (5.0-6.8): from below and ahead, long lens; it flips nose-forward and dives toward camera through the frost haze, the backlit plume behind
function shot4(F, t) {
  const u = (t - 5.0) / 1.8, d = Math.exp(lerp(Math.log(13), Math.log(1.7), u * u));
  const [sx, sy] = path([[0, 0.3, 0.3], [0.5, 0.48, 0.4], [1, 0.72, 0.62]], u), pos = scr(sx, sy, d, 24), up = PL.PLATES[8].up;
  const toCam = vnrm(pos.map(c => -c)), across = [1, 0, 0], fwdN = vnrm(across.map((c, i) => c * 0.6 + toCam[i] * 0.8));
  const flip = sstep(5.1, 5.55, t), fwd = yawUp(fwdN, up, Math.PI * (1 - flip)), en = sstep(5.5, 6.0, t);
  PL.plateFrame(F, { plate: 8, cam: { pos: [0, 0, 0], look: [0, 0.1, -5], fov: 24 }, ship: { pos, fwd, roll: -0.25 }, rcs: Math.max(blipAt(t, 5.12), blipAt(t, 5.4)), burn: 0.35 * (1 - flip) + 0.2,
    entry: en, haze: 0.1 + 0.25 * en, vapour: en, plume: 1, burnMin: 0.02, grains: 0.9, grainV: [0.4, 0.5], shake: 0.8 + 2 * en, phoneX: sx });
}
// shot 5, LOW AND FAST (6.8-8.4): on the ice by a pressure ridge; a fast pan follows it left to right; the site's circle and convoy tracks lie ahead
function shot5(F, t) {
  const u = (t - 6.8) / 1.6, X = lerp(-6, 7, u), pos = [X, 0.12 + 0.06 * Math.sin(u * 3), -4.6];
  const yaw = lerp(-0.18, 0.2, sstep(0.05, 0.95, u)), look = [Math.sin(yaw) * 5, -0.15, -Math.cos(yaw) * 5];
  PL.plateFrame(F, { plate: 9, cam: { pos: [0, 0, 0], look, fov: 30 }, ship: { pos, fwd: [1, -0.03, 0.05], roll: 0.12 }, burn: 0.8, heat: 0.4,
    dust: 1, dustAt: [X - 0.9, -0.75, -4.6], grains: 0.6, grainV: [-1.2, 0.1], shake: 1.2 + 3 * Math.exp(-Math.pow((u - 0.45) / 0.12, 2)), phoneX: 0.5 });
}
// shot 6, THE HOVER (8.4-10.4): wide from the ground; it flares, burns retro to a hover over the circle, the gear comes down, a ring of dust blasts out
const LPu = [0.6, 0.58], FPu = [0.33, 0.53], GEAR_T0 = 9.0;   // gear starts down at 9.0 s; legs at +0, +0.08, +0.3, +0.38 s, 1.0 s each
const site = () => { const pl = PL.PLATES[5]; return { pl, LP: PL.surf(pl, ...LPu), FP: PL.surf(pl, ...FPu), up: pl.upV }; };
function hoverShip(t) {
  const { LP, up } = site(), gd = PL.P.gearDrop ?? 0.12;
  const arrive = sstep(8.4, 9.0, t), start = LP.clone().add(new V3(-4.5, 1.4, 0.6));
  let h = lerp(1.15, 0.55, sstep(9.0, 10.4, t)); if (t >= 10.4) h = lerp(0.55, gd, sstep(10.4, 10.56, t));
  const p = start.clone().lerp(LP.clone().addScaledVector(up, 1.15), 1 - (1 - arrive) * (1 - arrive)); if (t >= 9.0) p.copy(LP).addScaledVector(up, h);
  if (t >= 10.56) p.addScaledVector(up, -0.10 * (PL.P.shipK ?? 0.15) * sstep(10.56, 10.75, t));
  const wob = t > 9.0 && t < 10.5 ? 0.015 * Math.sin(F_T * 5.1) : 0; p.addScaledVector(up, wob);
  const pitch = 0.55 * sstep(8.45, 8.8, t) * (1 - sstep(8.9, 9.3, t));   // the flare
  const fwd = new V3(1, 0, -0.35).normalize().addScaledVector(up, pitch).normalize();
  const gear = t < 10.56 ? { clip: 'gear_deploy', t: t - GEAR_T0 } : { clip: 'touchdown', k: clamp((t - 10.56) / 0.6, 0, 1) };
  return { pos: p.toArray(), fwd: fwd.toArray(), roll: 0.08 * (1 - arrive), gear };
}
let F_T = 0;
function shot6(F, t) {
  F_T = F.T; const { LP } = site(), s = hoverShip(t), retro = sstep(8.45, 8.55, t) * (1 - sstep(8.95, 9.1, t)), hov = sstep(8.95, 9.1, t);
  PL.plateFrame(F, { plate: 5, cam: { pos: [0, 0, 0], look: [0, 0, -5], fov: 40 }, ship: { pos: s.pos, fwd: s.fwd, roll: s.roll }, gear: s.gear, burn: retro, hov, heat: 0.6, lamp: sstep(9.1, 9.4, t),
    dust: sstep(9.0, 9.6, t), dustAt: LP.toArray(), logo: { pos: site().FP.clone().addScaledVector(site().up, 0.02).toArray(), normal: site().up.toArray(), up: [0, 0, -1], r: 0.195 * 2 * TXP * site().FP.length() * 0.92, trace: 1 }, grains: 0.4, shake: 0.4 + 1.5 * retro });
}
// shot 7, TOUCHDOWN (10.4-11.2): close and low on one pad; the strut compresses, frost crunches, the dust settles
function padCam(t) {
  const s = hoverShip(Math.max(t, 10.4)), { up } = site(), s1 = hoverShip(10.75), tdG = { clip: 'touchdown', k: 1 };
  // the pad nearest the main camera, seen from outside the ship, low
  let best = 'leg_1_pad', bd = 1e9; for (const n of [1, 2, 3, 4]) { const q = PL.partAt(s1, 5, `leg_${n}_pad`, tdG); if (q.length() < bd) { bd = q.length(); best = `leg_${n}_pad`; } }
  const PADG = PL.partAt(s1, 5, best, tdG), ctr = new V3(...s1.pos), out = PADG.clone().sub(ctr); out.addScaledVector(up, -out.dot(up)).normalize();
  const pad = PL.partAt(s, 5, best, s.gear);
  return { pos: PADG.clone().addScaledVector(out, 0.8).addScaledVector(up, 0.3).add(new V3(0, 0, 0.35)).toArray(), look: PADG.clone().addScaledVector(up, 0.08).lerp(pad.clone().addScaledVector(up, 0.08), 0.5).toArray(), fov: 30, pad, name: best };
}
function shot7(F, t) {
  F_T = F.T; const { LP, FP, up } = site(), s = hoverShip(t), c = padCam(t), hov = 1 - sstep(10.56, 10.7, t);
  PL.plateFrame(F, { plate: 5, cam: { pos: c.pos, look: c.look, fov: c.fov }, ship: { pos: s.pos, fwd: s.fwd }, gear: s.gear, hov, lamp: 1 - sstep(10.9, 11.2, t),
    dust: 0.35 * (1 - sstep(10.6, 11.2, t)) + 0.3 * Math.exp(-Math.pow((t - 10.6) / 0.08, 2)), dustAt: c.pad.toArray(), dustSize: 0.08, heat: 0.3, grains: 0.25, shake: t > 10.55 && t < 10.7 ? 5 : 0.3,
    logo: { pos: FP.clone().addScaledVector(up, 0.02).toArray(), normal: up.toArray(), up: [0, 0, -1], r: 0.195 * 2 * TXP * FP.length() * 0.92, trace: 1 } });
}
// shot 8, THE CIRCLE (11.2-12.5): crane up from beside the landed ship and tilt straight down; the circle fills the frame and its logo becomes the viewer
function shot8(F, t, alpha = 1) {
  F_T = F.T; const { FP, up } = site(), s = hoverShip(11.2), c = padCam(11.2), k = sstep(11.2, 12.0, t);
  const endPos = FP.clone().addScaledVector(up, 3).multiplyScalar(0.35), endLook = new V3(0, 0, -5).lerp(FP, 0.6);
  const pos = new V3(...c.pos).lerp(endPos, k), look = new V3(...c.look).lerp(endLook, sstep(11.2, 11.9, t));
  const drift = new V3(-0.9 * clamp((t - 11.2) / 0.8, 0, 1) ** 2, 0, 0); pos.add(drift); look.add(drift);   // the crane keeps sliding left, so the landed ship only ever moves right and leaves frame right
  const sh = { plate: 5, cam: { pos: pos.toArray(), look: look.toArray(), fov: lerp(32, 40, k) }, ship: { pos: s.pos, fwd: s.fwd }, gear: { clip: 'touchdown', k: 1 }, grains: 0.25, phoneX: 0.4,
    logo: { pos: FP.clone().addScaledVector(up, 0.02).toArray(), normal: up.toArray(), up: [0, 0, -1], r: 0.195 * 2 * TXP * FP.length() * 0.92, trace: 1 } };
  const dis = t > 11.6 && t < 12.0; if (dis) sh.logo.hide = true;
  if (t < 12.0) PL.plateFrame(F, sh, alpha);
  const s6 = PL.P.logoScr, tt = t < 12.0 ? 8.6 + (t - 11.6) : 9.0 + (t - 12.0) * 2;
  if (t > 11.6) { settle(F, Math.min(tt, 9.6), t < 12.0 ? sstep(11.6, 11.85, t) * alpha : alpha, undefined, dis); if (dis && s6 && PL.P.logoScr) logoCarry(F.x, s6, PL.P.logoScr, sstep(11.6, 12.0, t)); }
  drawViewer(F.x, F.W, F.H, sstep(12.2, 12.45, t) * alpha, settleFrac(F));
}

export const JOURNEYS = {
  ride: {
    dur: 12.5,
    // the shooting script: shot, title, start, end (s), what the visitor does
    shots: [['1', 'The break', 0, 1.5, 'click'], ['2', 'The overhead pass', 1.5, 3.5, 'auto · Skip'], ['3', 'The deorbit burn', 3.5, 5.0, 'auto · Skip'], ['4', 'Through the veil', 5.0, 6.8, 'auto · Skip'],
      ['5', 'Low and fast', 6.8, 8.4, 'auto · Skip'], ['6', 'The hover', 8.4, 10.4, 'auto · Skip'], ['7', 'Touchdown', 10.4, 11.2, 'auto · Skip'], ['8', 'The circle', 11.2, 12.5, 'viewer']],
    frame(F, t) {
      const { x, W, H, a } = F;
      if (RM.matches) {   // reduced motion: shot 1 held, then a 0.4 s cross-fade to the last frame
        if (t < 1.9) ride1(F, 0.5); if (t > 1.5) { const k = sstep(1.5, 1.9, t); if (PL.P.ready) { shot8(F, 12.5, k); } drawViewer(x, W, H, k, settleFrac(F)); } return; }
      if (t < 1.5 || !PL.P.ready) return ride1(F, Math.min(t, 1.499));
      if (t < 3.5) return shot2(F, t);
      if (t < 5.0) return shot3(F, t);
      if (t < 6.8) return shot4(F, t);
      if (t < 8.4) return shot5(F, t);
      if (t < 10.4) return shot6(F, t);
      if (t < 11.2) return shot7(F, t);
      shot8(F, t, 1);
    }
  },
  rideup: {
    dur: 5.4,
    shots: [['R.1', 'The viewer closes onto the pad', 0, 1.2, 'click Back or Esc'], ['R.2', 'Lift-off', 1.2, 2.6, 'auto · Skip'], ['R.3', 'Pitch over and climb', 2.6, 3.8, 'auto · Skip'], ['R.4', 'Pull back to orbit', 3.8, 5.4, 'hover is live again']],
    frame(F, t) {
      const { x, W, H } = F; if (!PL.P.ready) return;
      const pls = PL.PLATES;
      if (t < 1.5) settle(F, 9.6 - 0.6 * sstep(0, 1.2, t), 1, 1 - sstep(0.1, 0.8, t));
      if (t >= 1.2 && t < 3.8) { const pl = pls[5], LP = PL.surf(pl, 0.66, 0.6), FP = PL.surf(pl, 0.33, 0.53), up = pl.upV, lift = sstep(1.5, 2.6, t), u = seg01(2.6, 3.8, t);
        const pos = LP.clone().addScaledVector(up, (PL.P.gearDrop ?? 0.12) + 1.8 * lift * lift + 3.2 * u * u).add(new V3(4.5 * u * u, 0, -3 * u * u));
        const fwd = new V3(-1, 0, -0.35).normalize().lerp(new V3(0.7, 0.45, -0.55), sstep(2.5, 3.2, t)).normalize();
        PL.plateFrame(F, { plate: 5, cam: { pos: [0, 0.2 * u, 0], look: [0.3 * u, 0.25 * u, -5], fov: 40 }, ship: { pos: pos.toArray(), fwd: fwd.toArray() }, gear: t < 2.3 ? { clip: 'gear_deploy', k: 1 } : { clip: 'gear_retract', k: sstep(2.3, 3.3, t) }, hov: sstep(1.3, 1.5, t) * (1 - sstep(2.8, 3.2, t)), burn: sstep(2.7, 2.9, t), lamp: 1 - sstep(3.0, 3.6, t),
          dust: sstep(1.4, 1.7, t) * (1 - sstep(2.6, 3.4, t)), dustAt: LP.toArray(), heat: 0.6, logo: { pos: FP.clone().addScaledVector(up, 0.02).toArray(), normal: up.toArray(), up: [0, 0, -1], r: 0.195 * 2 * TXP * FP.length() * 0.92, trace: 1 }, grains: 0.4 }, sstep(1.2, 1.5, t));
      }
      if (t >= 3.8) { const u = seg01(3.8, 5.4, t);
        PL.plateFrame(F, { plate: 2, cam: { pos: [0, 0, 1.2 * u], look: [0, -0.4, 1.2 * u - 5], fov: 40 }, ship: { pos: [lerp(0.8, 7.5, u * u), lerp(0.3, 4.2, u), -17], fwd: [1, 0.45, -0.1] }, burn: 1, grains: 0.25 }, sstep(3.8, 4.1, t));
        if (t > 4.7) { const k = sstep(4.7, 5.4, t); rig([{ t: 0, ...O }, { t: 1, ...O }], 1, G.cam); paintDecal(0); aimBeam(HOV, 0); G.ship.visible = false; F.render(G.sc, G.cam, false, k); tag(x, G.cam, W, H, k); hud(x, W, H, k); }
      }
      drawViewer(x, W, H, 1 - sstep(0, 0.4, t), settleFrac(F));
    }
  },
  war: {
    dur: 5.6,
    shots: [['H.1', 'In the project: click Home', 0, 0.6, 'click Home or Esc'], ['H.2', 'The viewer switches off', 0.6, 1.8, 'auto · skippable'], ['H.3', 'Cut: the war room', 1.8, 2.7, 'auto · skippable'], ['H.4', 'The screen redraws the homepage', 2.7, 3.6, 'auto · skippable'], ['H.5', 'Push in to the screen', 3.6, 4.6, 'auto · skippable'], ['H.6', 'The phosphor drops away: home', 4.6, 5.6, 'homepage']],
    frame(F, t) {
      const { x, W, H, a } = F;
      if (t < 1.8) {   // in the project: Home is clicked, and the viewer switches off like a tube
        x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
        const sq = sstep(0.62, 1.0, t), sh = sstep(1.0, 1.3, t), dot = 1 - sstep(1.3, 1.6, t);
        x.save(); x.translate(W / 2, H / 2); x.scale(Math.max(0.004, 1 - sh * 0.996), Math.max(0.006, 1 - sq * 0.994)); x.translate(-W / 2, -H / 2);
        if (sq > 0) x.filter = `brightness(${(1 + sq * 1.6).toFixed(2)})`; drawViewer(x, W, H, 1); x.filter = 'none'; x.restore();
        if (sh > 0.9) { const p = { x: W / 2, y: H / 2 }; glow(x, p, 24 + 30 * dot, '255,250,240', 0.9 * dot); }
        // the Home button, top left, pressed at 0.25 s
        const s = Math.max(0.8, W / 1100), bx = 18 * s, by = 44 * s, bw = 92 * s, bh = 30 * s, press = t > 0.22 && t < 0.42, vis = 1 - sstep(0.6, 0.75, t);
        if (vis > 0) { x.save(); x.globalAlpha = vis; x.fillStyle = press ? `rgba(${PH},.9)` : 'rgba(22,22,24,.86)'; x.fillRect(bx, by, bw, bh); x.fillStyle = press ? '#140602' : '#efe9dc'; x.font = `500 ${13 * s}px ${MONO}`; x.textBaseline = 'middle'; x.fillText('\u2190 Home', bx + 12 * s, by + bh / 2); x.restore(); }
        const up = sstep(0.8, 1.0, t);
        if (up > 0) { x.save(); x.globalAlpha = up; x.fillStyle = `rgb(${PH})`; x.shadowColor = `rgb(${PH})`; x.shadowBlur = 8; x.font = `500 ${Math.max(11, W * 0.013)}px ${MONO}`; x.fillText('RETURNING \u25b8 FORTRESS', W * 0.04, H * 0.92); x.restore(); }
        const fl = sstep(1.65, 1.8, t); if (fl > 0) { x.fillStyle = `rgba(255,120,80,${fl * 0.5})`; x.fillRect(0, 0, W, H); }
        return;
      }
      // the screen fills the frame when the camera is this far from it
      const tn = Math.tan(25 * Math.PI / 180), dFill = a < 1 ? (1.36 / 0.7) / (2 * tn * a) : Math.min(1 / tn, 2 / (tn * a)) * 0.97;   // the screen is 4 x 2 m   // on a tall frame the push stops when the work fits the width
      rig([{ t: 1.8, pos: new V3(0, 1.75, 4.4), look: new V3(0, 2.0, -3.9), up: new V3(0, 1, 0), fov: 50 }, { t: 3.6, pos: new V3(0, 1.95, 2.6), look: new V3(0, 2.3, -3.9), up: new V3(0, 1, 0), fov: 50 },
        { t: 4.6, pos: new V3(0, 2.5 + 0.06 * dFill, -3.9 + dFill), look: new V3(0, 2.5, -3.9), up: new V3(0, 1, 0), fov: 50 }, { t: 5.6, pos: new V3(0, 2.5 + 0.06 * dFill, -3.9 + dFill), look: new V3(0, 2.5, -3.9), up: new V3(0, 1, 0), fov: 50 }], t, WR.cam);
      paintCRT(sstep(2.0, 3.6, t), F.T);
      F.render(WR.sc, WR.cam);
      const cut = 1 - sstep(1.8, 1.95, t); if (cut > 0) { x.fillStyle = `rgba(255,120,80,${cut * 0.5})`; x.fillRect(0, 0, W, H); }
      // the red phosphor leaves and the true colours stay
      const v = sstep(4.6, 5.2, t); drawHome(x, W, H, v, Math.min(0.9, 1.36 / (2 * dFill * tn * a)));
      if (v > 0 && v < 1) { const sp = proj(new V3(-2, 3.5, -3.9), WR.cam, W, H), sq = proj(new V3(2, 1.5, -3.9), WR.cam, W, H); x.save(); x.beginPath(); x.rect(sp.x, sp.y, sq.x - sp.x, sq.y - sp.y); x.clip(); x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgba(255,74,30,${(1 - v) * 0.8})`; x.fillRect(0, 0, W, H); x.restore(); }   // the red leaves the screen only
    }
  }
};

/* ---------- sound: one pre-mixed master, frame-locked to the timeline; the scanner tone is synthesised live ----------
   Audio starts only on a click (the browser's required gesture). Picture follows the audio clock while it plays, so the two
   can't drift; scrubbing or pausing stops it; Skip fades it out over 0.3 s. Reduced motion: the scanner tone only. */
const SND = { ctx: null, buf: null, src: null, gain: null, t0: 0, off: 0, tone: null, loading: null,
  muted: (() => { try { return localStorage.getItem('flydown-muted') === '1'; } catch (_) { return false; } })() };
const SCAN_AT = 12.2, SCAN_AT_RM = 1.9;
function sndCtx() {
  if (SND.ctx) return SND.ctx;
  try { SND.ctx = new (window.AudioContext || window.webkitAudioContext)(); SND.gain = SND.ctx.createGain(); SND.gain.connect(SND.ctx.destination); SND.gain.gain.value = SND.muted ? 0 : 1; } catch (_) { SND.ctx = null; }
  return SND.ctx;
}
function sndLoad() {
  if (SND.loading) return SND.loading; const c = sndCtx(); if (!c) return Promise.resolve(null);
  const ogg = !!document.createElement('audio').canPlayType('audio/ogg; codecs=opus');
  SND.loading = fetch(ogg ? 'audio/flydown.ogg' : 'audio/flydown.mp3').then(r => r.arrayBuffer()).then(b => new Promise((res, rej) => c.decodeAudioData(b, res, rej))).then(b => (SND.buf = b)).catch(e => { console.warn('sound unavailable', e); return null; });
  return SND.loading;
}
function scannerTone(at) {   // two soft sines a fifth apart with a slow vibrato, a bell envelope: the viewer opening
  const c = SND.ctx; if (!c) return; const g = c.createGain(), o1 = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
  o1.frequency.value = 880; o2.frequency.value = 1320; lfo.frequency.value = 5; lg.gain.value = 1.8; lfo.connect(lg); lg.connect(o1.frequency);
  const v2 = c.createGain(); v2.gain.value = 0.4; o1.connect(g); o2.connect(v2); v2.connect(g); g.connect(SND.gain);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.22, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.7);
  [o1, o2, lfo].forEach(o => { o.start(at); o.stop(at + 0.75); }); SND.tone = [o1, o2, lfo];
}
function sndStop(fade = 0) {
  const c = SND.ctx; if (!c) return; const now = c.currentTime;
  const kill = (n) => { try { n.stop(now + fade + 0.02); } catch (_) {} };
  if (fade > 0 && SND.src) { const g = SND.srcGain; g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + fade); }
  if (SND.src) kill(SND.src); if (SND.tone) SND.tone.forEach(kill); SND.src = null; SND.tone = null;
}
async function sndPlay(p) {   // start at the player's current time
  const c = sndCtx(); if (!c) return; if (c.state === 'suspended') await c.resume().catch(() => {});
  sndStop(); const rm = RM.matches, now = c.currentTime + 0.03;
  SND.t0 = now; SND.off = p.t; SND.p = p;
  if (!rm) { const b = SND.buf || await sndLoad(); if (!b || !p.playing || SND.p !== p) return;
    const now2 = c.currentTime + 0.03; SND.t0 = now2; SND.off = p.t;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.connect(g); g.connect(SND.gain); s.start(now2, Math.min(p.t, b.duration - 0.01)); SND.src = s; SND.srcGain = g; }
  const at = rm ? SCAN_AT_RM : SCAN_AT; if (p.t <= at) scannerTone(SND.t0 + (at - p.t));
}
const sndClock = p => (SND.ctx && SND.p === p && (SND.src || RM.matches) ? SND.off + (SND.ctx.currentTime - SND.t0) : null);
function sndMute(m) { SND.muted = m; try { localStorage.setItem('flydown-muted', m ? '1' : '0'); } catch (_) {} if (SND.gain) SND.gain.gain.setTargetAtTime(m ? 0 : 1, SND.ctx.currentTime, 0.02);
  document.querySelectorAll('[data-mute]').forEach(b => { b.setAttribute('aria-pressed', m); b.textContent = m ? 'Sound off' : 'Sound on'; }); }

/* ---------- the players ---------- */
let ready = false, active = null;
const players = [];
const fmt = s => `${Math.floor(s)}.${Math.floor(s * 10) % 10}s`;
class Player {
  constructor(el) {
    this.el = el; this.j = JOURNEYS[el.dataset.j]; this.t = +el.dataset.poster || this.j.dur * 0.55; this.playing = false; this.phone = false; this.drawn = -1;
    this.cv = el.querySelector('canvas'); this.x = this.cv.getContext('2d'); this.box = el.querySelector('.screen');
    this.range = el.querySelector('input[type=range]'); this.range.max = this.j.dur; this.out = el.querySelector('output'); this.now = el.querySelector('.now');
    this.playB = el.querySelector('[data-play]'); this.chips = el.querySelector('.chips');
    this.chips.innerHTML = this.j.shots.map((s, i) => `<button type="button" data-i="${i}">${s[0]}</button>`).join('');
    this.playB.addEventListener('click', () => this.toggle());
    this.sound = !!el.dataset.sound;
    const sk = el.querySelector('[data-skip]'); if (sk) sk.addEventListener('click', () => { if (this.sound) sndStop(0.3); this.playing = false; this.playB.textContent = 'Play'; this.t = this.j.dur; this.draw(true); });
    if (this.sound) addEventListener('keydown', e => { if (e.key === 'Escape' && this.playing) sk && sk.click(); });
    const mu = el.querySelector('[data-mute]'); if (mu) { mu.addEventListener('click', () => sndMute(!SND.muted)); sndMute(SND.muted); }
    el.querySelector('[data-replay]').addEventListener('click', () => { this.t = 0; this.play(); });
    el.querySelector('[data-phone]').addEventListener('click', e => { this.phone = !this.phone; e.currentTarget.setAttribute('aria-pressed', this.phone); this.box.classList.toggle('phone', this.phone); this.resize(); this.draw(true); });
    this.range.addEventListener('input', () => { this.pause(); this.t = +this.range.value; this.draw(true); });
    this.chips.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.pause(); this.t = this.j.shots[+b.dataset.i][2] + 0.01; this.draw(true); });
    new ResizeObserver(() => { this.resize(); this.draw(true); }).observe(this.box);
    this.vis = false; new IntersectionObserver(es => { this.vis = es[0].isIntersecting; if (this.vis) this.draw(); }, { rootMargin: '200px' }).observe(this.box);
    this.resize();
  }
  resize() { const r = this.box.getBoundingClientRect(), pr = Math.min(devicePixelRatio || 1, 1.5); this.W = Math.max(2, Math.round(r.width)); this.H = Math.max(2, Math.round(r.height)); this.cv.width = Math.round(this.W * pr); this.cv.height = Math.round(this.H * pr); this.pr = pr; }
  toggle() { this.playing ? this.pause() : this.play(); }
  play() { if (RM.matches && this.t === 0) { /* reduced motion still plays when asked; it just never starts on its own */ }
    if (active && active !== this) active.pause(); active = this; if (this.t >= this.j.dur) this.t = 0; this.playing = true; this.playB.textContent = 'Pause'; this.last = 0; if (this.sound) sndPlay(this); requestAnimationFrame(tick); }
  pause() { const was = this.playing; this.playing = false; this.playB.textContent = 'Play'; if (active === this) active = null; if (this.sound && was) sndStop(0.04); }
  draw(force) {
    if (!ready || (!force && this.drawn === this.t)) return; this.drawn = this.t;
    const x = this.x, W = this.W, H = this.H, r = rend();
    x.setTransform(this.pr, 0, 0, this.pr, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    if (!r) { x.fillStyle = '#ddd'; x.font = `15px ${HELV}`; x.fillText('WebGL is off in this browser: the boards below show every shot.', 16, 28); return; }
    const dtF = Math.min(0.1, Math.abs(this.t - (this.prevT ?? this.t))); this.prevT = this.t;
    const F = { x, W, H, a: W / H, T: this.t, pr: this.pr, dt: dtF, blit: (alpha = 1) => { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = alpha; x.drawImage(r.domElement, 0, 0, this.cv.width, this.cv.height); x.restore(); }, render: (sc, cam, over = false, alpha = 1) => {
      cam.aspect = W / H; cam.updateProjectionMatrix(); r.setPixelRatio(this.pr); r.setSize(W, H, false);
      r.setClearColor(0x000000, over ? 0 : 1); r.render(sc, cam); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = alpha; x.drawImage(r.domElement, 0, 0, this.cv.width, this.cv.height); x.restore(); } };
    this.j.frame(F, this.t);
    this.range.value = this.t; this.out.textContent = `${fmt(this.t)} / ${fmt(this.j.dur)}`;
    let i = this.j.shots.length - 1; while (i > 0 && this.t < this.j.shots[i][2]) i--;
    const s = this.j.shots[i]; this.chips.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
    this.now.textContent = `Shot ${s[0]}: ${s[1]}. User: ${s[4]}.`;
  }
}
function tick(ts) {
  const p = active; if (!p || !p.playing) return;
  const dt = p.last ? Math.min(0.1, (ts - p.last) / 1000) : 0; p.last = ts; const ac = p.sound ? sndClock(p) : null; p.t = Math.min(p.j.dur, ac != null ? Math.max(ac, 0) : p.t + dt);
  p.draw(true); if (p.t >= p.j.dur) { p.playing = false; p.playB.textContent = 'Play'; if (active === p) active = null; return; } requestAnimationFrame(tick);
}

/* ---------- the three routes, one clock ---------- */
function waysInit() {
  const box = document.getElementById('ways'); if (!box) return;
  const p1 = players.find(p => box.contains(p.el)), rg = document.getElementById('ways-t'), out = document.getElementById('ways-o'), pb = document.getElementById('ways-play');
  let T = +rg.value, playing = false, last = 0;
  const vids = [...box.querySelectorAll('video')];
  const set = (t, fromVideo) => { T = Math.min(12.5, Math.max(0, t)); rg.value = T; out.textContent = `${T.toFixed(1)}s / 12.5s`; if (p1) { p1.t = T; p1.draw(true); }
    if (!fromVideo) vids.forEach(v => { if (v.readyState >= 1 && Math.abs(v.currentTime - T) > 0.05) v.currentTime = Math.min(T, v.duration || T); });
    window.dispatchEvent(new CustomEvent('ways-t', { detail: T })); };
  rg.addEventListener('input', () => { playing = false; pb.textContent = 'Play'; vids.forEach(v => v.pause()); set(+rg.value); });
  const tick = ts => { if (!playing) return; const v = vids[0]; if (v && !v.paused) set(v.currentTime, true); else { const dt = last ? (ts - last) / 1000 : 0; set(T + dt); } last = ts; if (T >= 12.5) { playing = false; pb.textContent = 'Play'; return; } requestAnimationFrame(tick); };
  pb.addEventListener('click', () => { playing = !playing; pb.textContent = playing ? 'Pause' : 'Play'; if (playing) { if (T >= 12.5) set(0); last = 0; vids.forEach(v => { v.currentTime = T; v.play().catch(() => {}); }); requestAnimationFrame(tick); } else vids.forEach(v => v.pause()); });
  window.__waysSet = set;
}
export async function boot() {
  for (const el of document.querySelectorAll('.player')) players.push(new Player(el));
  waysInit(); window.__snd = SND; window.__players = players;
  if (!rend()) { ready = true; players.forEach(p => p.draw(true)); return; }
  buildGlobe(); buildWar();
  const [col, bump, gl] = await Promise.all([loadTex('img/ice-col-2k.webp'), loadTex('img/ice-bump.webp'), shipP, logoP]);
  if (col) { col.colorSpace = THREE.SRGBColorSpace; col.anisotropy = 8; G.mat.map = col; }
  if (bump) G.mat.bumpMap = bump; G.mat.needsUpdate = true;
  if (gl && gl.animations && gl.animations.length) { const sh = fitShip(gl, 0.028), mx = new THREE.AnimationMixer(sh.children[0].children[0]), cl = gl.animations.find(c => c.name === 'gear_retract'); if (cl) { const ac = mx.clipAction(cl); ac.setLoop(THREE.LoopOnce); ac.clampWhenFinished = true; ac.play(); ac.paused = true; ac.time = cl.duration; mx.update(0); } G.ship.add(sh); }
  else if (gl) G.ship.add(fitShip(gl, 0.028));
  if (gl) { G.ship.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.emissive) { o.material.emissive.setHex(0x2a2622); o.material.emissiveIntensity = 1; } } }); }
  window.__drawLogo = drawLogo; await loadWar().catch(e => console.error(e)); if (NEED_RIDE) await PL.initPlates(rend(), gl).catch(e => console.error(e));
  G.key = ''; ready = true;
  for (const p of players) p.draw(true);
  document.documentElement.dataset.ready = '1';
}
