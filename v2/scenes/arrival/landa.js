/* Arrival A, landscape study. One engine (the drop-out, the red scan, the four tags, the hovers),
   seven worlds under it. A world maps surface coordinates (u, v in 0..1, plus height h) to the screen;
   features draw on top of it through that mapping, so the same geysers, rigs or clouds work on the
   flat painted plate and on the real-time 3D globe. */
import * as THREE from 'three';
import { sharedRenderer, getShip } from './core.js';
import { makeScan } from './scan.js';

const { out, io, seg, clamp } = window.ease;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const IW = 1600, IH = 900, BASEZ = 1.08;
const rng = seed => { let s = (seed >>> 0) || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const loadImg = src => new Promise(r => { const i = new Image(); i.decoding = 'async'; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const HAS_GL = (() => {
  try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); if (g) { const e = g.getExtension('WEBGL_lose_context'); e && e.loseContext(); } return !!g; }
  catch (_) { return false; }
})();

// ---------- sprites ----------
function radial(r, stops, ox = r, oy = r) { const [c, x] = cnv(2 * r, 2 * r); const g = x.createRadialGradient(ox, oy, 0, r, r, r); for (const [o, col] of stops) g.addColorStop(o, col); x.fillStyle = g; x.fillRect(0, 0, 2 * r, 2 * r); return c; }
const SPR = {
  puff: radial(32, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(236,243,252,.72)'], [0.7, 'rgba(192,210,232,.26)'], [1, 'rgba(160,185,215,0)']], 24, 26),
  shadow: radial(32, [[0, 'rgba(8,18,36,.6)'], [1, 'rgba(8,18,36,0)']]),
  glow: radial(16, [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]),
  warm: radial(16, [[0, 'rgba(255,238,205,1)'], [0.2, 'rgba(255,190,120,.72)'], [1, 'rgba(255,150,70,0)']]),
  red: radial(16, [[0, 'rgba(255,225,215,1)'], [0.2, 'rgba(255,60,40,.75)'], [1, 'rgba(255,40,20,0)']]),
  cyan: radial(32, [[0, 'rgba(225,250,255,1)'], [0.25, 'rgba(100,205,255,.5)'], [1, 'rgba(40,150,255,0)']]),
  heat: radial(64, [[0, 'rgba(255,244,210,1)'], [0.14, 'rgba(255,170,70,.85)'], [0.45, 'rgba(255,90,25,.28)'], [1, 'rgba(255,60,10,0)']]),
  plume: radial(32, [[0, 'rgba(226,238,255,1)'], [0.45, 'rgba(205,222,250,.45)'], [1, 'rgba(190,210,245,0)']]),
  bokeh: radial(32, [[0, 'rgba(225,236,255,.55)'], [0.72, 'rgba(225,236,255,.7)'], [0.86, 'rgba(240,246,255,1)'], [1, 'rgba(240,246,255,0)']])
};
// Henyey-Greenstein forward scattering for small ice grains, 1 when looking straight into the sun. c = cos(scattering angle)
const HG_G = 0.72, HG_N = (1 + HG_G) / ((1 - HG_G) ** 2);
const hg = c => (1 - HG_G * HG_G) / Math.pow(1 + HG_G * HG_G - 2 * HG_G * c, 1.5) / HG_N;
const RMQ = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- the painted plate (as in A) ----------
const PLATE_SITES = [{ k: 'LOGO', fx: 0.565, fy: 0.40 }, { k: 'BRAND', fx: 0.53, fy: 0.74 }, { k: '3D', fx: 0.215, fy: 0.57 }, { k: 'WEB', fx: 0.86, fy: 0.29 }];
function plateWorld(st, cfg) {
  const el = document.createElement('div'); el.className = 'layer world';
  el.innerHTML = '<img src="img/world.webp" alt="" draggable="false" decoding="async">';
  st.prepend(el);
  let W = 1, H = 1, s0 = 1, cx = 0.5, cy = 0.5, z = BASEZ;
  const night = cfg.night ? [0.56, 0.9] : null;
  return {
    kind: 'plate', el, sites: PLATE_SITES, night,
    lit: u => (night ? sstep(night[1], night[0], u) : 1),
    resize(w, h) { W = w; H = h; s0 = Math.max(W / IW, H / IH); },
    clampC(x, y, zz) { const hx = W / (2 * IW * s0 * zz), hy = H / (2 * IH * s0 * zz); return [clamp(x, hx, 1 - hx), clamp(y, hy, 1 - hy)]; },
    view(x, y, zz, T, o) {
      cx = x; cy = y; z = zz; const s = s0 * z;
      el.style.transform = `translate3d(${W / 2 - cx * IW * s + o.shx}px,${H / 2 - cy * IH * s + o.shy}px,0) scale(${s})`;
      el.style.opacity = o.op;
      el.style.filter = o.blur > 0.2 ? `brightness(.6) contrast(1.18) saturate(.75) blur(${(o.blur / s).toFixed(2)}px)` : '';
    },
    to(u, v, h = 0) { const k = IW * s0 * z; return { x: W / 2 + (u - cx) * k, y: H / 2 + (v - cy) * IH * s0 * z - h * k * 0.9, k, vis: true, lit: this.lit(u) }; },
    rect(u, v, du, dv) { const s = s0 * z; return [W / 2 + (u - cx) * IW * s, H / 2 + (v - cy) * IH * s, du * IW * s, dv * IH * s]; },
    alt: () => 90 / z,
    render() {}, start() {}
  };
}

// ---------- the real-time globe, textured from NASA/USGS mosaics ----------
// Patch: the region under the boat, a tangent-plane grid laid on the sphere.
const GLOBE_SITES = [{ k: 'LOGO', fx: 0.5, fy: 0.42 }, { k: 'BRAND', fx: 0.44, fy: 0.74 }, { k: '3D', fx: 0.2, fy: 0.56 }, { k: 'WEB', fx: 0.84, fy: 0.3 }];
const sph = (tu, tv) => { const p = tu * Math.PI * 2, t = tv * Math.PI; return new THREE.Vector3(-Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)); };
function duskEnv(r) {
  const es = new THREE.Scene(), sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 v;void main(){float h=v.y;vec3 top=vec3(.10,.12,.18),hor=vec3(.55,.6,.7),low=vec3(.75,.82,.9);vec3 c=h>0.?mix(hor,top,pow(h,.6)):mix(hor,low,pow(-h,.5));c+=vec3(1.,.9,.75)*pow(max(0.,dot(v,normalize(vec3(-.9,.3,.2)))),10.)*2.;gl_FragColor=vec4(c,1.);}' }));
  es.add(sky); const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(es, 0.02).texture; pm.dispose(); return t;
}
function globeWorld(st, cfg) {
  const cv = document.createElement('canvas'); cv.className = 'layer gw'; st.prepend(cv); const gx = cv.getContext('2d');
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.005, 300);
  const P0 = cfg.patch || { tu: 0.55, tv: 0.82, south: true }, S = cfg.span || 0.85, ALT = cfg.alt || 0.62, TILT = cfg.tilt ?? 0.62;
  // patch frame: centre c, up toward the south pole (the view looks across it to the horizon), right e
  let c, up0, e; const ringN = cfg.sky ? new THREE.Vector3() : null;
  function setPatch(p) {
    c = sph(p.tu, p.tv);
    const toPole = new THREE.Vector3(0, p.south ? -1 : 1, 0); up0 = toPole.sub(c.clone().multiplyScalar(toPole.dot(c))).normalize();
    up0.applyAxisAngle(c, p.rot || 0); e = new THREE.Vector3().crossVectors(up0, c).normalize();
    // the plane of the dust ring the plumes feed: a band across the upper-left sky in the usual view
    if (ringN) { const f = c.clone().multiplyScalar(-0.78).addScaledVector(up0, 0.626), u = c.clone().multiplyScalar(0.626).addScaledVector(up0, 0.78);
      const d1 = f.clone().addScaledVector(u, 0.5).addScaledVector(e, 0.45), d2 = f.clone().addScaledVector(e, -0.8).addScaledVector(u, -0.02); ringN.crossVectors(d1, d2).normalize(); }
  }
  setPatch(P0);
  const pt = (u, v, out3 = new THREE.Vector3()) => out3.copy(c).addScaledVector(e, (u - 0.5) * S).addScaledVector(up0, (0.5 - v) * S * 0.5625).normalize();
  // the sun: from the left, low enough that the terminator crosses the right of the view
  const sunDir = new THREE.Vector3();
  const SUNUP = cfg.sunUp ?? 0.18;
  // cfg.sunBehind: put the sun low behind a limb vent, as seen from the arrival view, so its plume is backlit
  // (sunlight forward-scattered by the ice grains), while the middle of the view stays lit at a grazing angle
  const sBase = new THREE.Vector3();
  function aimSun() {
    const [au, av, el] = cfg.sunBehind, tgt = pt(0.5, 0.52), N = tgt.clone(), upT = up0.clone().addScaledVector(N, -up0.dot(N)).normalize();
    const alt = ALT, tilt = TILT * sstep(0.04, 0.5, alt) + 0.05, cam0 = tgt.clone().addScaledVector(N.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(upT, -Math.sin(tilt)), alt);
    const d = pt(au, av).multiplyScalar(1.15).sub(cam0).normalize(), n = pt(0.5, 0.42), m = d.clone().addScaledVector(n, -d.dot(n)).normalize();
    sBase.copy(n).multiplyScalar(Math.sin(el)).addScaledVector(m, Math.cos(el)).normalize();
  }
  const setSun = b => {
    if (cfg.sunBehind) { sunDir.copy(sBase).applyAxisAngle(c, (b - 0.2) * 0.6); return; }
    sunDir.copy(e).multiplyScalar(-Math.cos(b)).addScaledVector(c, Math.sin(b)).addScaledVector(up0, SUNUP).normalize();
  };
  if (cfg.sunBehind) aimSun();
  setSun(0.2);
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.2); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x8fa4c8, 0x000000, 0.035));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, bumpScale: 0.7, envMapIntensity: 0 });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 360, 180), mat); scene.add(planet);
  // a thin, bright limb of atmosphere on the day side
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.022, 96, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { sun: { value: sunDir } },
    vertexShader: 'varying vec3 n,wp;void main(){n=normalize((modelMatrix*vec4(normal,0.)).xyz);vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec3 sun;uniform float fs;varying vec3 n,wp;void main(){vec3 v=normalize(cameraPosition-wp);float f=pow(1.-max(dot(n,v),0.),4.5);float d=smoothstep(-.25,.35,dot(n,sun));float b=pow(max(dot(-v,sun),0.),3.)*fs;gl_FragColor=vec4(vec3(.55,.75,1.)*f*d*1.6+vec3(.75,.85,1.)*f*b*1.1,1.);}'
  })); atm.material.uniforms.fs = { value: cfg.sky ? 1 : 0 }; scene.add(atm);
  // the sky: a faint dust ring fed by the plumes, visible mostly toward the sun, and a little forward-scattered glow
  if (cfg.sky) {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { sun: { value: sunDir }, ring: { value: ringN } },
      vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 sun,ring;varying vec3 v;float hg(float c){const float g=.72;return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)/((1.+g)/((1.-g)*(1.-g)));}' +
        'void main(){vec3 d=normalize(v);float cs=dot(d,sun),f=hg(cs),r=dot(d,ring);float band=exp(-r*r/.006)+.4*exp(-r*r/.05);' +
        'vec3 col=vec3(.6,.73,1.)*band*(.008+.55*f)+vec3(1.,.93,.84)*.07*pow(max(cs,0.),6.);gl_FragColor=vec4(col,1.);}'
    }));
    sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  }
  // stars
  { const R = rng(5), N = 1800, p = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const v = new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize().multiplyScalar(120); p.set([v.x, v.y, v.z], i * 3); const b = 0.35 + R() ** 3 * 0.65; col.set([b, b, b * (0.9 + R() * 0.2)], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, fog: false }))); }
  // optional weather: a cloud shell, its shadow on the ice, and auroral curtains on the night side
  let clouds = null, cshadow = null, aurora = null;
  if (cfg.clouds) {
    clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 160, 80), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, opacity: 0.9 }));
    cshadow = new THREE.Mesh(new THREE.SphereGeometry(1.0025, 160, 80), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity: 0.42 }));
    scene.add(cshadow, clouds);
  }
  if (cfg.aurora) {
    const N = 360, pos = [], ah = [], idx = [];
    const pole = new THREE.Vector3(0, -1, 0), a0 = new THREE.Vector3().crossVectors(pole, new THREE.Vector3(1, 0, 0)).normalize(), b0 = new THREE.Vector3().crossVectors(pole, a0);
    for (let i = 0; i <= N; i++) {
      const t = i / N * Math.PI * 2, lat = 0.42 + 0.05 * Math.sin(t * 3) + 0.03 * Math.sin(t * 7 + 1);
      const d = pole.clone().multiplyScalar(Math.cos(lat)).addScaledVector(a0, Math.sin(lat) * Math.cos(t)).addScaledVector(b0, Math.sin(lat) * Math.sin(t)).normalize();
      for (const h of [0, 1]) { const q = d.clone().multiplyScalar(1.006 + h * 0.07); pos.push(q.x, q.y, q.z); ah.push(t, h); }
      if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ah', new THREE.Float32BufferAttribute(ah, 2)); g.setIndex(idx);
    aurora = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, sun: { value: sunDir } },
      vertexShader: 'attribute vec2 ah;varying vec2 v;varying float nt;uniform vec3 sun;void main(){v=ah;vec3 n=normalize(position);nt=smoothstep(.05,-.3,dot(n,sun));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t;varying vec2 v;varying float nt;void main(){float a=v.x,h=v.y;float s=.5+.5*sin(a*90.+t*.9+sin(a*13.+t*.4)*4.);s=pow(s,3.)*.8+.2*(.5+.5*sin(a*31.-t*1.3));float f=s*pow(1.-h,1.6)*smoothstep(0.,.12,h);vec3 c=mix(vec3(.25,1.,.55),vec3(.65,.3,1.),smoothstep(.25,.9,h));gl_FragColor=vec4(c*f*nt*.9,1.);}'
    }));
    scene.add(aurora);
  }
  let W = 1, H = 1, PR = 1, cx = 0.5, cy = 0.5, z = BASEZ, ready = false, xmat = null, T = 0;
  const camPos = new THREE.Vector3(), camFwd = new THREE.Vector3(), V = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Vector3(), PRB = { x: 0, y: 0, hid: false, bg: 1, lit: 1, sc: 0, ppr: 1 };
  function start() {
    if (ready) return; ready = true;
    const tl = new THREE.TextureLoader(), big = Math.max(screen.width, screen.height) * (devicePixelRatio || 1) >= 1000;
    tl.load(big ? 'img/ice-col.webp' : 'img/ice-col-2k.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mat.map = t; mat.needsUpdate = true; });
    tl.load('img/ice-bump.webp', t => { mat.bumpMap = t; mat.displacementMap = t; mat.displacementScale = 0.006; mat.displacementBias = -0.003; mat.needsUpdate = true; });
    if (clouds) tl.load('img/clouds.webp', t => { t.colorSpace = THREE.SRGBColorSpace; clouds.material.map = t; clouds.material.needsUpdate = true; cshadow.material.map = t; cshadow.material.needsUpdate = true; });
    if (cfg.xray) tl.load('img/xray-globe.webp', t => { t.colorSpace = THREE.SRGBColorSpace; xmat = new THREE.MeshBasicMaterial({ map: t }); });
  }
  const W_ = {
    kind: 'globe', el: cv, sites: cfg.sites || GLOBE_SITES, cv,
    resize(w, h) { W = w; H = h; PR = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(W * PR); cv.height = Math.round(H * PR); camera.aspect = W / H; camera.updateProjectionMatrix(); },
    clampC: (x, y) => [clamp(x, cfg.sites ? -0.3 : 0.06, 0.94), clamp(y, cfg.sites ? -0.6 : 0.08, 0.92)],
    view(x, y, zz, t, o) {
      cx = x; cy = y; z = zz; T = t;
      setSun(0.2 + 0.045 * Math.sin(t * 0.017));
      const tgt = pt(cx, cy), N = tgt.clone(), upT = up0.clone().addScaledVector(N, -up0.dot(N)).normalize();
      const alt = ALT * BASEZ / z, tilt = TILT * sstep(0.04, 0.5, alt) + 0.05;
      const dir = N.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(upT, -Math.sin(tilt));
      dir.applyAxisAngle(N, (RMQ.matches ? 0 : 0.05 * Math.sin(t * 0.045)) + (o.mx - 0.5) * 0.12);   // slow orbital drift + the pointer
      dir.applyAxisAngle(new THREE.Vector3().crossVectors(N, upT).normalize(), (o.my - 0.5) * 0.05 + (o.scroll || 0) * 0.07);   // scrolling tips the camera
      camPos.copy(tgt).addScaledVector(dir, alt);
      camera.position.copy(camPos); camera.up.copy(upT); camera.lookAt(tgt);
      // a little shake moves the camera, not the picture
      if (o.shx || o.shy) camera.position.addScaledVector(e, o.shx * 0.0004 * alt).addScaledVector(upT, o.shy * 0.0004 * alt);
      camera.updateMatrixWorld(); camera.getWorldDirection(camFwd); sun.position.copy(sunDir).multiplyScalar(10);
      if (clouds) { clouds.rotation.y = t * 0.0035; cshadow.rotation.y = t * 0.0035 + 0.006; }
      if (aurora) aurora.material.uniforms.t.value = t;
      cv.style.opacity = o.op; cv.style.filter = o.blur > 0.2 ? `blur(${o.blur.toFixed(1)}px)` : '';
    },
    to(u, v, h = 0) {
      const p = pt(u, v, tmp), n = tmp2.copy(p); p.multiplyScalar(1 + h * S);
      V.copy(p).project(camera);
      const x = (V.x + 1) / 2 * W, y = (1 - V.y) / 2 * H, pz = V.z;
      const facing = n.dot(V.copy(camPos).sub(p)) > 0 || h > 0.02;
      const p2 = pt(u + 0.01, v); p2.multiplyScalar(1 + h * S).project(camera);
      const k = Math.hypot((p2.x + 1) / 2 * W - x, (1 - p2.y) / 2 * H - y) / 0.01;
      return { x, y, k, vis: facing && pz < 1, lit: clamp(n.dot(sunDir) * 4 + 0.15, 0, 1) };
    },
    lit(u, v = 0.5) { return clamp(pt(u, v).dot(sunDir) * 4 + 0.15, 0, 1); },
    alt: () => Math.round(ALT * BASEZ / z * 410),
    scene, camera, sunDir, camPos, pt: (u, v) => pt(u, v, new THREE.Vector3()), S,
    // a point above the ice, hr radii up and offset lu/lv radii across: where it lands on screen, whether the moon hides it,
    // what lies behind it, whether the sun reaches it, how strongly ice grains there scatter sunlight toward the camera
    probe(u, v, hr, lu = 0, lv = 0) {
      pt(u, v, _p).addScaledVector(e, lu).addScaledVector(up0, lv).normalize().multiplyScalar(1 + hr);
      return this.probeV(_p);
    },
    probeV(pw) {
      if (pw !== _p) _p.copy(pw);
      _q.copy(_p).project(camera); PRB.x = (_q.x + 1) / 2 * W; PRB.y = (1 - _q.y) / 2 * H;
      _d.copy(_p).sub(camPos); const dist = _d.length(); _d.divideScalar(dist);
      let hid = _d.dot(camFwd) < 0.05, bg = 1;
      const b = camPos.dot(_d), disc = b * b - (camPos.lengthSq() - 1);
      if (disc > 0 && !hid) { const t1 = -b - Math.sqrt(disc); if (t1 > 0 && t1 < dist - 1e-4) hid = true; else if (t1 > 0) { _q.copy(camPos).addScaledVector(_d, t1); bg = 1 - 0.92 * clamp(_q.dot(sunDir) * 3 + 0.1, 0, 1); } }
      const ps = _p.dot(sunDir), perp = Math.sqrt(Math.max(0, _p.lengthSq() - ps * ps));
      PRB.hid = hid; PRB.bg = bg; PRB.lit = ps > 0 ? 1 : sstep(0.985, 1.04, perp); PRB.sc = hg(_d.dot(sunDir)); PRB.ppr = H / (0.728 * dist); PRB.dist = dist;
      return PRB;
    },
    // how brightly a grain floating just in front of the lens, at this pixel, scatters sunlight toward us
    scatter(x, y) { _d.set(x / W * 2 - 1, 1 - y / H * 2, 0.5).unproject(camera).sub(camPos).normalize(); return hg(_d.dot(sunDir)); },
    render() {
      const r = sharedRenderer(); if (!r) return;
      r.setPixelRatio(PR); const sz = r.getSize(tmp); if (sz.x !== W || sz.y !== H) r.setSize(W, H, false);
      const ex = r.toneMappingExposure; r.toneMappingExposure = 1.2;
      r.render(scene, camera); r.toneMappingExposure = ex;
      gx.drawImage(r.domElement, 0, 0, cv.width, cv.height);
    },
    // the x-ray pass: the same globe drawn with the sea-under-the-ice map
    renderXray(dst) {
      const r = sharedRenderer(); if (!r || !xmat) return false;
      const m = planet.material; planet.material = xmat; atm.visible = false; if (clouds) clouds.visible = cshadow.visible = false; if (aurora) aurora.visible = false;
      r.render(scene, camera);
      planet.material = m; atm.visible = true; if (clouds) clouds.visible = cshadow.visible = true; if (aurora) aurora.visible = true;
      const x = dst.getContext('2d'); x.clearRect(0, 0, dst.width, dst.height); x.drawImage(r.domElement, 0, 0, dst.width, dst.height); return true;
    },
    start, setPatch: p => { setPatch(p); if (cfg.sunBehind) aimSun(); setSun(0.2); }
  };
  return W_;
}

// ---------- features ----------
// Each feature: { layer, draw(F) } where F = { T, dt, x: fx ctx, g: fg ctx, W, H, world, mx, my, sweep }.

function nightFeature(C) {
  return { layer: 30, draw(F) {
    const n = C.world.night; if (!n) return;
    const a = C.world.to(n[0], 0.5).x, b = C.world.to(n[1], 0.5).x, x = F.x;
    const g = x.createLinearGradient(a, 0, b, 0);
    g.addColorStop(0, 'rgba(3,7,18,0)'); g.addColorStop(0.22, 'rgba(60,30,30,.08)'); g.addColorStop(0.5, 'rgba(3,7,18,.42)'); g.addColorStop(0.75, 'rgba(3,7,18,.7)'); g.addColorStop(1, 'rgba(2,5,14,.85)');
    x.fillStyle = g; x.fillRect(Math.min(a, b) - 2, 0, F.W - Math.min(a, b) + 4, F.H);
  } };
}

function industry(C) {
  const R = rng(77), w = C.world, K = k => C.byK(k) || C.sites[{ LOGO: 0, '3D': 1, BRAND: 2, WEB: 3 }[k] % C.sites.length];
  const L = K('LOGO'), D = K('3D'), B = K('BRAND'), Wb = K('WEB');
  let rigImg = null; loadImg('img/rig.webp').then(i => (rigImg = i));
  const rigs = [{ s: L, ang: -0.25, sc: 0.1, spd: 0.00012, tr: 0.22 }, { s: D, ang: 3.0, sc: 0.08, spd: 0.0001, tr: 0.16 }];
  for (const r of rigs) { r.dx = Math.cos(r.ang); r.dy = Math.sin(r.ang); r.dust = []; }
  const mkPath = (a, b, bend) => {
    const pts = [], len = [0];
    for (let i = 0; i <= 140; i++) { const t = i / 140, s = Math.sin(t * Math.PI); pts.push([lerp(a[0], b[0], t) + s * bend[0] + Math.sin(t * 9) * 0.004, lerp(a[1], b[1], t) + s * bend[1]]); }
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], (pts[i][1] - pts[i - 1][1]) * 0.5625));
    return { pts, len, L: len[len.length - 1] };
  };
  const at = (P, d) => { d = clamp(d, 0, P.L); let i = 1; while (i < P.len.length - 1 && P.len[i] < d) i++; const t = (d - P.len[i - 1]) / (P.len[i] - P.len[i - 1] || 1); const a = P.pts[i - 1], b = P.pts[i]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.atan2((b[1] - a[1]) * 0.5625, b[0] - a[0])]; };
  const depot = [B.fx + 0.03, B.fy + 0.01];
  const convoys = [
    { P: mkPath(depot, [L.fx - 0.02, L.fy + 0.05], [0.05, 0.05]), n: 7, spd: 0.0034, off: 0 },
    { P: mkPath(depot, [D.fx + 0.05, D.fy + 0.03], [-0.02, 0.1]), n: 5, spd: 0.0027, off: 0.4 },
    { P: mkPath(depot, [Wb.fx - 0.07, Wb.fy + 0.11], [0.06, 0.02]), n: 6, spd: 0.003, off: 0.8 }
  ];
  const towns = [];
  for (const [ox, oy, n] of [[0.03, 0.05, 26], [-0.07, 0.11, 18], [0.08, -0.06, 14], [0.11, 0.16, 20], [-0.02, -0.09, 10]]) {
    const c = [Wb.fx + ox, Wb.fy + oy], lights = [];
    for (let i = 0; i < n; i++) { const r1 = R(), r2 = R(); const g = Math.sqrt(-2 * Math.log(r1 + 1e-6)) * 0.011; lights.push([c[0] + g * Math.cos(6.283 * r2), c[1] + g * Math.sin(6.283 * r2) * 1.6, 0.6 + R() * 0.8, R() < 0.08]); }
    towns.push({ c, lights });
  }
  const roads = towns.map(t => { const pts = []; const n = 18; for (let i = 0; i <= n; i++) pts.push([lerp(Wb.fx, t.c[0], i / n), lerp(Wb.fy, t.c[1], i / n) + Math.sin(i / n * Math.PI) * 0.01]); return pts; });
  const capsule = (x, cx, cy, ang, l, wd, col) => { x.save(); x.translate(cx, cy); x.rotate(ang); x.fillStyle = col; x.beginPath(); x.roundRect(-l / 2, -wd / 2, l, wd, wd / 2); x.fill(); x.restore(); };
  return { layer: 40, draw(F) {
    const { x, T, dt } = F, sc = F.W < 600 ? 0.75 : 1;
    x.save();
    // convoy roads: packed snow with ruts, the fresh stretch behind each convoy brighter
    for (const cv of convoys) {
      x.lineCap = 'round'; x.lineJoin = 'round';
      const path = cv.P.pts.map(([u, v]) => w.to(u, v));
      const k0 = path[0].k;
      x.beginPath(); { let on = false; for (const q of path) { if (!q.vis) { on = false; continue; } on ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); on = true; } }
      x.strokeStyle = 'rgba(226,236,248,.16)'; x.lineWidth = Math.max(2, 0.004 * k0); x.stroke();
      x.strokeStyle = 'rgba(40,62,95,.18)'; x.lineWidth = Math.max(0.8, 0.0012 * k0); x.stroke();
      cv.lead = ((T * cv.spd + cv.off * cv.P.L) % (cv.P.L + 0.12));
    }
    // the rigs: cutting a trench, throwing ice dust downwind
    for (const r of rigs) {
      const d = (T % 600) * r.spd, u = r.s.fx + r.dx * d, v = r.s.fy + r.dy * d, q = w.to(u, v); if (!q.vis) continue;
      const qa = w.to(u + r.dx * 0.01, v + r.dy * 0.01), ang = Math.atan2(qa.y - q.y, qa.x - q.x);
      // the trench: a cut that fades back to the ice behind the rig, drawn in short segments so it follows the curve
      const trl = r.tr * (w.kind === 'globe' ? 0.3 : 1), N = 10;
      x.lineCap = 'round';
      for (let i = 0; i < N; i++) {
        const a0 = trl * i / N, a1 = trl * (i + 1) / N, f = 1 - i / N;
        const p0 = w.to(u - r.dx * a0, v - r.dy * a0), p1 = w.to(u - r.dx * a1, v - r.dy * a1);
        if (!p0.vis || !p1.vis) break;
        x.strokeStyle = `rgba(28,44,70,${0.5 * f})`; x.lineWidth = Math.max(2, 0.006 * q.k * sc * (0.6 + 0.4 * f));
        x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke();
        const lo = Math.max(1.5, 0.003 * q.k);
        x.strokeStyle = `rgba(235,244,255,${0.25 * f * q.lit})`; x.lineWidth = Math.max(0.8, 0.0012 * q.k);
        x.beginPath(); x.moveTo(p0.x, p0.y - lo); x.lineTo(p1.x, p1.y - lo); x.stroke();
      }
      const wd = r.sc * q.k * sc, ht = wd * 300 / 385;
      if (rigImg) { x.save(); x.translate(q.x, q.y); x.rotate(ang); x.globalAlpha = 0.95; x.drawImage(rigImg, -wd * 0.55, -ht * 0.42, wd, ht); x.restore(); }
      // dust from the cutter head
      if (Math.random() < dt * 30) r.dust.push({ u: u + r.dx * r.sc * 0.4, v: v + r.dy * r.sc * 0.4, h: 0.002, a: 0 });
      for (let i = r.dust.length - 1; i >= 0; i--) {
        const p = r.dust[i]; p.a += dt; p.u += 0.004 * dt; p.v += 0.0015 * dt; p.h += 0.002 * dt;
        if (p.a > 4) { r.dust.splice(i, 1); continue; }
        const qq = w.to(p.u, p.v, p.h), rr = (0.002 + p.a * 0.003) * qq.k;
        x.globalAlpha = 0.16 * (1 - p.a / 4) * qq.lit; x.drawImage(SPR.puff, qq.x - rr, qq.y - rr, rr * 2, rr * 2);
      }
      x.globalAlpha = 1;
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const b = Math.sin(T * 3 + i * 1.7) > 0.6; if (!b) continue; const lx = q.x + Math.cos(ang) * wd * (i * 0.25 - 0.4), ly = q.y + Math.sin(ang) * wd * (i * 0.25 - 0.4); x.globalAlpha = 0.6; x.drawImage(i % 2 ? SPR.red : SPR.warm, lx - 5, ly - 5, 10, 10); }
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    }
    // the depot on the sea ice: stacks, a landing ring, perimeter lights
    { const q = w.to(depot[0], depot[1]); if (q.vis) {
      const s = q.k * 0.001 * sc, lt = q.lit;
      x.strokeStyle = `rgba(230,236,245,${0.35 * lt + 0.1})`; x.lineWidth = Math.max(1, s * 1.5); x.beginPath(); x.ellipse(q.x + 24 * s, q.y - 4 * s, 12 * s, 6 * s, 0, 0, 7); x.stroke();
      const cols = ['#5a5148', '#6d4b36', '#8a7a52', '#4a4f55', '#6b6259'];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { x.fillStyle = cols[(i * 3 + j) % 5]; x.globalAlpha = 0.65 + 0.35 * lt; x.fillRect(q.x - 22 * s + i * 7 * s, q.y - 9 * s + j * 6 * s, 5.5 * s, 4.2 * s); }
      x.globalAlpha = 1; x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, on = Math.sin(T * 2 - i * 0.6) > 0.2; if (!on) continue; x.globalAlpha = 0.4 + 0.5 * (1 - lt); x.drawImage(SPR.warm, q.x + Math.cos(a) * 30 * s - 3, q.y + Math.sin(a) * 15 * s - 3, 6, 6); }
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    } }
    // the haulers
    for (const cv of convoys) {
      for (let i = 0; i < cv.n; i++) {
        const d = cv.lead - i * 0.011; if (d < 0 || d > cv.P.L) continue;
        const [u, v] = at(cv.P, d), q = w.to(u, v); if (!q.vis) continue;
        const qa = w.to(...at(cv.P, d + 0.003).slice(0, 2)), ang = Math.atan2(qa.y - q.y, qa.x - q.x);
        const l = Math.max(8, 0.0135 * q.k * sc), wd = l * 0.42, lt = q.lit;
        capsule(x, q.x + 1.5, q.y + 1.5, ang, l, wd, `rgba(10,18,32,${0.35 * lt})`);
        capsule(x, q.x, q.y, ang, l, wd, `rgb(${Math.round(40 + 40 * lt)},${Math.round(36 + 34 * lt)},${Math.round(34 + 26 * lt)})`);
        capsule(x, q.x, q.y, ang, l * 0.45, wd * 0.55, `rgba(${Math.round(120 + 80 * lt)},${Math.round(90 + 60 * lt)},${Math.round(50 + 30 * lt)},.8)`);
        x.globalCompositeOperation = 'lighter';
        const hx = q.x + Math.cos(ang) * l * 0.55, hy = q.y + Math.sin(ang) * l * 0.55, gs = 4 + 8 * (1 - lt);
        x.globalAlpha = 0.35 + 0.6 * (1 - lt); x.drawImage(SPR.warm, hx - gs, hy - gs, gs * 2, gs * 2);
        x.globalAlpha = 0.5; x.drawImage(SPR.red, q.x - Math.cos(ang) * l * 0.55 - 2.5, q.y - Math.sin(ang) * l * 0.55 - 2.5, 5, 5);
        x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
        if (i === cv.n - 1 && lt > 0.3) { const r = l * 0.7; x.globalAlpha = 0.25 * lt; x.drawImage(SPR.puff, q.x - Math.cos(ang) * l - r, q.y - Math.sin(ang) * l - r, r * 2, r * 2); x.globalAlpha = 1; }
      }
    }
    // the night side: towns, roads of lights, beacons
    x.globalCompositeOperation = 'lighter';
    for (const rd of roads) for (let i = 1; i < rd.length; i++) { const q = w.to(rd[i][0], rd[i][1]); if (!q.vis || q.lit > 0.6) continue; x.globalAlpha = 0.6 * (1 - q.lit); x.drawImage(SPR.warm, q.x - 3, q.y - 3, 6, 6); }
    for (const t of towns) for (const [u, v, s, beacon] of t.lights) {
      const q = w.to(u, v); if (!q.vis) continue; const nt = 1 - q.lit; if (nt < 0.1) continue;
      if (beacon) { if (Math.sin(T * 4 + u * 99) > 0.4) { x.globalAlpha = 0.9 * nt; x.drawImage(SPR.red, q.x - 4, q.y - 4, 8, 8); } continue; }
      const r = (3 + s * 3.5) * sc; x.globalAlpha = (0.75 + 0.25 * Math.sin(T * 0.7 + u * 300)) * nt; x.drawImage(SPR.warm, q.x - r, q.y - r, r * 2, r * 2);
    }
    for (const t of towns) { const q = w.to(t.c[0], t.c[1]); if (!q.vis) continue; const nt = 1 - q.lit, r = 0.03 * q.k; x.globalAlpha = 0.18 * nt; x.drawImage(SPR.warm, q.x - r, q.y - r * 0.7, r * 2, r * 1.4); }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    // the tether: from the base station straight up to orbit, lit by the sun once it clears the planet's shadow
    { const b = w.to(Wb.fx, Wb.fy); if (b.vis) {
      const s = b.k * 0.001 * sc;
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; x.globalAlpha = 0.6 + 0.3 * Math.sin(T * 3 + i); x.drawImage(SPR.warm, b.x + Math.cos(a) * 16 * s - 3, b.y + Math.sin(a) * 8 * s - 3, 6, 6); }
      x.globalAlpha = 0.5 + 0.5 * Math.max(0, Math.sin(T * 5)); x.drawImage(SPR.red, b.x - 7, b.y - 7, 14, 14);
      x.globalCompositeOperation = 'source-over';
      if (!C.cfg.tether3d || w.kind !== 'globe') {
      let prev = b;
      for (let i = 1; i <= 60; i++) {
        const h = Math.pow(i / 60, 1.6) * 3, q = w.to(Wb.fx, Wb.fy, h);
        const sunlit = clamp(b.lit + h * 18, 0, 1);
        x.strokeStyle = `rgba(${Math.round(70 + 170 * sunlit)},${Math.round(75 + 165 * sunlit)},${Math.round(90 + 160 * sunlit)},${0.55 + 0.35 * sunlit})`;
        x.lineWidth = 1.6 + h * 2.4; x.beginPath(); x.moveTo(prev.x, prev.y); x.lineTo(q.x, q.y); x.stroke();
        prev = q; if (q.y < -40) break;
      }
      for (let i = 0; i < 2; i++) {
        const h = ((T * 0.018 + i * 0.37) % 0.75), q = w.to(Wb.fx, Wb.fy, h), sz = 3 + h * 14, sunlit = clamp(b.lit + h * 18, 0, 1);
        x.fillStyle = `rgb(${Math.round(60 + 160 * sunlit)},${Math.round(58 + 150 * sunlit)},${Math.round(56 + 130 * sunlit)})`;
        x.fillRect(q.x - sz * 0.35, q.y - sz * 0.5, sz * 0.7, sz);
        if (Math.sin(T * 6 + i) > 0.3) { x.globalCompositeOperation = 'lighter'; x.drawImage(SPR.red, q.x - sz * 0.6, q.y - sz * 0.9, sz * 1.2, sz * 1.2); x.globalCompositeOperation = 'source-over'; }
      }
      }
    } }
    x.restore();
  } };
}

function xray(C) {
  const w = C.world; let img = null; if (w.kind === 'plate') loadImg('img/xray-plate.webp').then(i => (img = i));
  const [mem, mx] = cnv(4, 4); let [xc, xx] = cnv(4, 4); let had = 0;
  const seen = new Map();
  return { layer: 20, toggle: C.cfg.xrayToggle, on: !C.cfg.xrayToggle, draw(F) {
    if (!this.on) return;
    const { x, T, dt, W, H } = F, sw = 1 / 3;
    if (mem.width !== Math.round(W * sw)) { mem.width = Math.round(W * sw); mem.height = Math.round(H * sw); xc.width = Math.round(W * 0.75); xc.height = Math.round(H * 0.75); }
    // fade the memory of the scan, then paint the band under the sweep
    mx.globalCompositeOperation = 'destination-out'; mx.fillStyle = `rgba(0,0,0,${1 - Math.pow(0.04, dt / 7)})`; mx.fillRect(0, 0, mem.width, mem.height);
    mx.globalCompositeOperation = 'source-over';
    if (F.sweep) { const sx = F.sweep.x * sw, bw = 170 * sw, g = mx.createLinearGradient(sx - bw, 0, sx + bw * 0.25, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); mx.fillStyle = g; mx.fillRect(sx - bw, 0, bw * 1.25, mem.height); had = T; }
    if (T - had > 9 && !F.sweep) { /* nothing revealed: skip the work */ }
    else {
      // the sea under the ice, in screen space
      xx.globalCompositeOperation = 'source-over'; xx.clearRect(0, 0, xc.width, xc.height);
      let ok = false;
      if (w.kind === 'plate' && img) { const [rx, ry, rw, rh] = w.rect(0, 0, 1, 1); xx.drawImage(img, rx * 0.75, ry * 0.75, rw * 0.75, rh * 0.75); ok = true; }
      else if (w.kind === 'globe') ok = w.renderXray(xc);
      if (ok) {
        xx.globalCompositeOperation = 'destination-in'; xx.drawImage(mem, 0, 0, xc.width, xc.height);
        x.save(); x.globalAlpha = 0.92; x.drawImage(xc, 0, 0, W, H);
        if (F.sweep) { x.globalCompositeOperation = 'lighter'; const g = x.createLinearGradient(F.sweep.x - 30, 0, F.sweep.x + 4, 0); g.addColorStop(0, 'rgba(60,190,255,0)'); g.addColorStop(1, 'rgba(120,220,255,.35)'); x.fillStyle = g; x.fillRect(F.sweep.x - 30, 0, 34, H); }
        x.restore();
      }
    }
    // warm vents under the four sites: found by the scan, they keep glowing through the ice
    x.save(); x.globalCompositeOperation = 'lighter';
    for (const s of C.sites) {
      const q = w.to(s.fx, s.fy); if (!q.vis) continue;
      if (F.sweep && Math.abs(F.sweep.x - q.x) < 20) seen.set(s.k, T);
      const t0 = seen.get(s.k); if (t0 == null) continue;
      const fresh = Math.exp(-(T - t0) * 0.6), r = (0.035 + 0.02 * fresh) * q.k * (0.9 + 0.1 * Math.sin(T * 2.2 + s.fx * 9));
      x.globalAlpha = 0.35 + 0.5 * fresh; x.drawImage(SPR.heat, q.x - r, q.y - r * 0.6, r * 2, r * 1.2);
      for (let k = 0; k < 3; k++) { const f = ((T * 0.35 + k / 3) % 1); x.strokeStyle = `rgba(255,150,70,${0.35 * (1 - f) * (0.4 + fresh)})`; x.lineWidth = 1.2; x.beginPath(); x.ellipse(q.x, q.y, r * (0.4 + f * 1.4), r * (0.24 + f * 0.84), 0, 0, 7); x.stroke(); }
    }
    x.restore();
  } };
}

// ---------- v7: the plumes as Cassini saw them ----------
// From above, over sunlit ice, a plume is nearly invisible: only a thin frost haze, slow glints where fresh frost settles,
// and a pale streak of fallen ice downwind. Seen at the limb against black, with the sun behind, the same grains
// scatter light forward and the fountain shows: faint, fanned and taller than the moon is wide.
function plumes(C) {
  const w = C.world, R = rng(41), vents = [];
  const mk = (u, v, size, site) => {
    const jets = Array.from({ length: 9 }, (_, i) => ({ a: (i / 8 - 0.5) * 0.9 + (R() - 0.5) * 0.12, b: (R() - 0.5) * 0.5, ph: R(), w: 0.55 + R() * 0.45, f: R() * 6 }));
    const glints = Array.from({ length: 5 }, () => ({ du: (R() - 0.5) * 0.03, dv: (R() - 0.5) * 0.02, ph: R() * 6, sp: 0.25 + R() * 0.35, s: R() }));
    return { u, v, size, site, jets, glints, ph: R() * 6 };
  };
  for (const s of C.sites) vents.push(mk(s.fx, s.fy, 1, s));
  if (C.world.kind === 'globe') for (const [u, v, sz] of C.cfg.limbVents || []) vents.push(mk(u, v, sz));
  const [buf, bx] = cnv(4, 4);
  return { layer: 50, vents, draw(F) {
    const { x } = F, tt = RMQ.matches ? 12 : F.T;
    x.save(); x.globalCompositeOperation = 'lighter';
    // from above: frost haze, a pale downwind streak, slow glints
    for (const v of vents) {
      const q = w.to(v.u, v.v); if (!q.vis) continue;
      const lt = q.lit, k = q.k;
      for (let i = 0; i < 7; i++) { const f = i / 6, qq = w.to(v.u + 0.01 + f * 0.085 * v.size, v.v + f * 0.014); if (!qq.vis) continue; const r = (0.012 + f * 0.022) * qq.k * v.size; x.globalAlpha = 0.045 * (1 - f * 0.75) * (0.25 + 0.75 * lt); x.drawImage(SPR.puff, qq.x - r, qq.y - r * 0.42, r * 2, r * 0.84); }
      const r = 0.03 * k * v.size; x.globalAlpha = 0.06 * (0.35 + 0.65 * lt); x.drawImage(SPR.plume, q.x - r, q.y - r * 0.6, r * 2, r * 1.2);
      for (const g of v.glints) { const tw = Math.pow(0.5 + 0.5 * Math.sin(tt * g.sp + g.ph), 12); if (tw < 0.02 || lt < 0.1) continue; const qq = w.to(v.u + g.du, v.v + g.dv); const sz = 2.5 + g.s * 3; x.globalAlpha = tw * 0.65 * lt; x.drawImage(SPR.glow, qq.x - sz, qq.y - sz, sz * 2, sz * 2); }
    }
    // the fountains, lit only where the sun is behind them; drawn small into a buffer, so the grains merge into a soft veil
    if (w.probe) {
      const W = F.W, H = F.H, kA = W < 600 ? 1.25 : 1, q3 = 1 / 3;
      if (buf.width !== Math.round(W * q3) || buf.height !== Math.round(H * q3)) { buf.width = Math.round(W * q3); buf.height = Math.round(H * q3); }
      const y = bx; y.setTransform(q3, 0, 0, q3, 0, 0); y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, W, H); y.globalCompositeOperation = 'lighter';
      for (const v of vents) {
        const pulse = 0.75 + 0.25 * Math.sin(tt * 0.31 + v.ph);
        // the outer veil: very faint, wide, reaching well past the limb
        for (let i = 0; i < 12; i++) {
          const f = (i + 0.5) / 12, hr = 1.7 * v.size * f * f + 0.04, pr = w.probe(v.u, v.v, hr, hr * 0.12, 0);
          if (pr.hid || pr.x < -200 || pr.x > W + 200 || pr.y < -200 || pr.y > H + 200) continue;
          const a = 3.5 * Math.exp(-hr / 0.6) * pr.sc * pr.lit * pr.bg * pulse * kA; if (a < 0.002) continue;
          const r = (0.06 + hr * 0.5) * v.size * pr.ppr; y.globalAlpha = Math.min(0.5, a); y.drawImage(SPR.plume, pr.x - r, pr.y - r, r * 2, r * 2);
        }
        // the jets: narrow at the vent, fanning out, the grains flowing upward
        for (const j of v.jets) {
          const fl = (tt * 0.07 + j.ph) % 1, jw = j.w * (0.7 + 0.3 * Math.sin(tt * 0.5 + j.f));
          for (let i = 0; i < 22; i++) {
            const f = (i + fl) / 22, hr = 0.5 * v.size * f * f + 0.006;
            const pr = w.probe(v.u, v.v, hr, hr * Math.tan(j.a), hr * Math.tan(j.b));
            if (pr.hid || pr.x < -60 || pr.x > W + 60 || pr.y < -60 || pr.y > H + 60) continue;
            const a = 10 * Math.exp(-hr / 0.16) * jw * pr.sc * pr.lit * pr.bg * pulse * sstep(0, 0.12, f) * kA; if (a < 0.002) continue;
            const r = Math.max(3.5, (0.0025 + hr * 0.075) * v.size * pr.ppr); y.globalAlpha = Math.min(0.45, a * 14 / 22); y.drawImage(SPR.plume, pr.x - r, pr.y - r, r * 2, r * 2);
          }
        }
      }
      x.globalAlpha = 1; x.drawImage(buf, 0, 0, W, H);
    }
    x.restore();
  } };
}

// ---------- v7: depth between the lens and the ice ----------
// Ships that obey the globe: they come round the planet on low orbital tracks, slow over a region and survey it, then
// turn nose-down, burn, fall through the frost haze and land at a work site or a settlement. One more passes high and near
// the camera on an orbit that carries on round the moon. Plus the tether station over the night side, and ice grains by the lens.
// Everything 3D is drawn with the globe's own camera, lit by the same sun, and shadowed by the moon itself (a shadow map),
// so a ship on the night side goes dark and shows only its running lights.
const slerpV = (a, b, t, out) => { const d = clamp(a.dot(b), -1, 1), om = Math.acos(d); if (om < 1e-5) return out.copy(a); const s = Math.sin(om); return out.copy(a).multiplyScalar(Math.sin((1 - t) * om) / s).addScaledVector(b, Math.sin(t * om) / s); };
function depth(C) {
  const w = C.world, R = rng(23), glob = w.kind === 'globe' && !!w.scene;
  const LAY = [{ n: 40, z: 0.3, s: [0.8, 2.2], a: 0.8 }, { n: 14, z: 0.65, s: [3.5, 8], a: 0.3 }, { n: 6, z: 1, s: [24, 56], a: 0.08 }];
  const flakes = []; for (const L of LAY) for (let i = 0; i < L.n; i++) flakes.push({ L, x: R(), y: R(), s: lerp(L.s[0], L.s[1], R()), ph: R() * 6, vx: -(0.003 + R() * 0.006) * L.z, vy: (R() - 0.35) * 0.004 * L.z });
  const tagFade = (x, y, pad) => { let d = 1e9; for (const s of C.sites) { if (!s.tag) continue; d = Math.min(d, Math.hypot(x - s.hx, y - s.hy), Math.hypot(x - (s.hx + s.lx) / 2, y - (s.hy + s.ly) / 2) - 10, Math.hypot(x - s.lx, y - s.ly)); } return sstep(pad * 0.35, pad, d); };
  const V3 = THREE.Vector3;
  let ns, nl, station = null, tether, lifts = [], ss, sl, envDone = false, ready = false, scan = null, assignedK = null, diveT0 = -1;
  const TA = C.cfg.tetherAt || [0.72, 0.75, 0.1], A = new V3(), Sp = new V3(), HS = TA[2], ST_R = 0.028;
  // the landers: where they come from, where they survey (start, bend, end), where they land, and their loop
  const LANDERS = C.cfg.landers || [
    { k: 'courier', from: [1.4, 0.3], s0: [0.61, 0.55], s1: [0.57, 0.65], s2: [0.5, 0.6], land: [0.5, 0.82], cyc: 40, off: 2 },
    { k: 'boat', from: [0.95, -0.95], s0: [0.8, 0.44], s1: [0.88, 0.52], s2: [0.92, 0.44], land: [0.89, 0.37], cyc: 44, off: 17 },
    { k: 'clipper', from: [-0.75, 0.25], s0: [-0.1, -0.2], s1: [0.02, -0.28], s2: [0.14, -0.12], land: [0.3, 0.3], cyc: 48, off: 31 }
  ].map(o => ({ ...o, g: null, trail: [], roll: 0, head: new V3(), dust: -9, Ta: 7, Tw: 7, Td: 9, Tl: 3.5 }));
  const NEAR = { k: 'runner', cyc: 41, off: 22, D: 16, g: null };
  if (glob) {
    ns = new THREE.Scene(); nl = new THREE.DirectionalLight(0xfff0dc, 3); ns.add(nl, nl.target); ns.add(new THREE.HemisphereLight(0x8fa4c8, 0x0a0d14, 0.12));
    nl.castShadow = true; nl.shadow.mapSize.set(1024, 1024); Object.assign(nl.shadow.camera, { left: -1.35, right: 1.35, top: 1.35, bottom: -1.35, near: 1, far: 7 }); nl.shadow.bias = -0.0008;
    const occ = new THREE.Mesh(new THREE.SphereGeometry(0.999, 96, 48), new THREE.MeshBasicMaterial({ colorWrite: false })); occ.castShadow = true; ns.add(occ);
    tether = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 1, 6, 40, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ uniforms: { sun: { value: w.sunDir } },
      vertexShader: 'varying vec3 wp,n;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;n=normalize((modelMatrix*vec4(normal,0.)).xyz);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: 'uniform vec3 sun;varying vec3 wp,n;void main(){float ps=dot(wp,sun);float perp=length(wp-sun*ps);float lit=ps>0.?1.:smoothstep(.985,1.04,perp);float d=.35+.65*max(dot(n,sun),0.);vec3 c=mix(vec3(.05,.06,.08),vec3(.85,.86,.88)*d,lit);gl_FragColor=vec4(c,1.);}' }));
    ns.add(tether);
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.006), new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.6, metalness: 0.3 })); m.receiveShadow = true; ns.add(m); lifts.push(m); }
    ss = new THREE.Scene(); sl = new THREE.DirectionalLight(0xfff0dc, 2.6); ss.add(sl); ss.add(new THREE.HemisphereLight(0x9fb2d6, 0x10141c, 0.3));
  }
  // fit a model: centred, nose +Z, given length; its own materials so each ship can fade on its own
  const fit = (gl, len, scene) => {
    const m = gl.scene.clone(true), b = new THREE.Box3().setFromObject(m), s = b.getSize(new V3()); const k = len / Math.max(s.x, s.y, s.z); const c = b.getCenter(new V3());
    m.position.sub(c.multiplyScalar(k)); m.scale.setScalar(k);
    const mats = []; m.traverse(o => { if (!o.isMesh) return; o.receiveShadow = true; o.castShadow = false; o.material = Array.isArray(o.material) ? o.material.map(x => x.clone()) : o.material.clone(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(x => { x.transparent = true; mats.push(x); }); });
    const g = new THREE.Group(); g.add(m); g.userData = { len: s.z * k, wid: s.x * k, mats }; g.visible = false; scene.add(g); return g;
  };
  const fade3 = (g, a) => { for (const m of g.userData.mats) m.opacity = a; };
  const sunlit = p => { const sd = w.sunDir, ps = p.dot(sd); return ps > 0 ? 1 : sstep(0.985, 1.04, Math.sqrt(Math.max(0, p.lengthSq() - ps * ps))); };
  const foot = (p, out) => { const sd = w.sunDir, b = p.dot(sd), disc = b * b - (p.lengthSq() - 1); if (disc < 0) return null; const t = b - Math.sqrt(disc); if (t < 0) return null; return out.copy(p).addScaledVector(sd, -t); };
  const tmpA = new V3(), tmpB = new V3(), tmpC = new V3(), tmpD = new V3(), tmpE = new V3();
  function drawShadow(x, fp, rad, alpha) {
    const pr = w.probeV(fp); if (pr.hid) return; const px = pr.x, py = pr.y, ppr = pr.ppr;
    const n = fp.clone().normalize(), sd = w.sunDir, cn = Math.max(0.2, n.dot(sd)), tg = sd.clone().addScaledVector(n, -n.dot(sd)).normalize();
    const p2 = w.probeV(tmpC.copy(fp).addScaledVector(tg, 0.02)); const ang = Math.atan2(p2.y - py, p2.x - px);
    const r = rad * ppr; if (r < 1) return;
    x.save(); x.translate(px, py); x.rotate(ang); x.scale(1 / cn, 0.62); x.globalAlpha = alpha; x.drawImage(SPR.shadow, -r * 1.25, -r * 1.25, r * 2.5, r * 2.5); x.globalAlpha = alpha * 0.8; x.drawImage(SPR.shadow, -r * 0.8, -r * 0.8, r * 1.6, r * 1.6); x.restore();
  }
  function setup(r, F) {
    ready = true; r.shadowMap.enabled = true;
    A.copy(w.pt(TA[0], TA[1])); Sp.copy(A).multiplyScalar(1 + HS);
    tether.position.copy(A); tether.scale.set(1, HS, 1); tether.quaternion.setFromUnitVectors(new V3(0, 1, 0), A.clone().normalize());
    getShip('gate').then(gl => { station = fit(gl, ST_R * 2, ns); station.position.copy(Sp); station.lookAt(Sp.clone().multiplyScalar(2)); station.visible = true; }).catch(() => {});
    for (const L of LANDERS) {
      L.D0 = w.pt(...L.from); L.Ds = w.pt(...L.s0); L.Dm = w.pt(...L.s1); L.Ds2 = w.pt(...L.s2); L.DL = w.pt(...L.land);
      getShip(L.k).then(gl => (L.g = fit(gl, 0.028, ns))).catch(() => {});
    }
    // the high pass: an orbit plane through a point just below the lens and a point on the far horizon, so the ship
    // sweeps by close, then climbs away over the curve of the moon between the tags
    const RN = 1.1, at = (sx, sy) => { const d = new V3(sx / F.W * 2 - 1, 1 - sy / F.H * 2, 0.5).unproject(w.camera).sub(w.camPos).normalize(), c = w.camPos, bb = c.dot(d), disc = bb * bb - (c.lengthSq() - RN * RN); return c.clone().addScaledVector(d, -bb - Math.sqrt(Math.max(0, disc))); };
    const ph = F.W < 600, a = at(F.W * (ph ? 0.1 : 0.1), F.H * 1.12), b = at(F.W * (ph ? 0.6 : 0.36), F.H * (ph ? 0.2 : 0.16));
    NEAR.r0 = NEAR.r1 = RN; a.normalize(); b.normalize();
    NEAR.n = new V3().crossVectors(a, b).normalize(); NEAR.a1 = a; NEAR.a2 = new V3().crossVectors(NEAR.n, a).normalize(); NEAR.th = Math.atan2(b.dot(NEAR.a2), b.dot(NEAR.a1));
    getShip(NEAR.k).then(gl => (NEAR.g = fit(gl, 0.06, ss))).catch(() => {});
    scan = makeScan(C, w, ns);
  }
  // where a lander is at local time t of its loop: position (radius = 1 + altitude) and which part of the job it is on
  const SURV_ALT = 0.05;
  function lander(L, t, out) {
    const { Ta, Tw, Td, Tl } = L;
    if (t < Ta) { const k = t / Ta, s = 0.15 * k + 0.85 * (1 - (1 - k) ** 2); slerpV(L.D0, L.Ds, s, out).multiplyScalar(1 + lerp(0.075, SURV_ALT, k)); return ['approach', k]; }
    t -= Ta;
    if (t < Tw) { const k = t / Tw; slerpV(slerpV(L.Ds, L.Dm, k, tmpD), slerpV(L.Dm, L.Ds2, k, tmpE), k, out).multiplyScalar(1 + SURV_ALT); return ['survey', k]; }
    t -= Tw;
    if (t < Td) { const k = t / Td, e = 1 - (1 - k) ** 2.2; slerpV(L.Ds2, L.DL, e, out).multiplyScalar(1 + SURV_ALT * (1 - sstep(0.04, 0.94, k)) + 0.0016); return ['descend', k]; }
    t -= Td;
    out.copy(L.DL).multiplyScalar(1.0016); return t < Tl ? ['landed', t / Tl] : ['gone', 1];
  }
  const glow = (g, spr, q, r, a) => { if (a < 0.004 || r < 0.5) return; g.globalAlpha = Math.min(1, a); g.drawImage(spr, q.x - r, q.y - r, r * 2, r * 2); };
  const fg = { layer: 90, fg: true, draw(F) {
    const { g, x, T, W, H, dt } = F, rm = RMQ.matches, ST = F.stageT ?? T;   // ship loops run on stage time, so the arrival always opens on a survey
    const r = glob ? sharedRenderer() : null;
    if (r && !ready && F.phase === 'orbit') setup(r, F);
    if (r && ready) {
      if (!envDone) { envDone = true; ns.environment = duskEnv(r); ss.environment = ns.environment; }
      nl.position.copy(w.sunDir).multiplyScalar(4); sl.position.copy(w.sunDir);
      if (station) station.rotateZ(rm ? 0 : dt * 0.04);
      for (let i = 0; i < lifts.length; i++) { const f = rm ? (i + 0.5) / 3 : ((T * 0.012 + i / 3) % 1); lifts[i].position.copy(A).lerp(Sp, 0.04 + f * 0.9); lifts[i].quaternion.copy(tether.quaternion); }
      // ---- the hover: which site is being shown, and which lander does the showing ----
      const want = F.want || null, diveK = F.diveK || null;
      if (diveK && diveT0 < 0) diveT0 = T; if (!diveK) diveT0 = -1;
      const cur = scan.update({ T, dt, rm }, want, diveK);
      const ck = cur.k && (want === cur.k || diveK === cur.k || T < cur.hold) ? cur.k : null;
      if (ck !== assignedK) {
        for (const L of LANDERS) L.taskOn = false;
        const bt = ck && scan.beamTarget(ck);
        if (bt) {   // the nearest ship breaks off its loop (one already working there is nearest anyway)
          let best = null, bd = 1e9; for (const L of LANDERS) { if (!L.g || !L.lastP) continue; const d = L.lastP.clone().normalize().distanceTo(bt.ctr) + (L.gone ? 0.35 : 0); if (d < bd) { bd = d; best = L; } }
          if (best) { const side = bt.side; best.taskOn = true; best.taskK = ck; best.H = bt.ctr.clone().addScaledVector(bt.e1, side * bt.R * 1.2).addScaledVector(bt.e2, -bt.R * 0.3).normalize().multiplyScalar(1.03); best.H0 = best.H.clone(); }
        }
        assignedK = ck;
      }
      const beams = [];
      // ---- the landers ----
      const fx = [];   // 2D effects to draw after the 3D pass
      x.save(); x.globalCompositeOperation = 'lighter';
      for (const L of LANDERS) {
        const sh = L.g; if (!sh) continue;
        const t = rm ? L.Ta + L.Tw * 0.45 : (ST + L.off) % L.cyc, p = tmpA;
        let [ph, k] = lander(L, t, p);
        // engaged by a hover: it swings over to its site and holds there, then eases back into its loop
        L.eng = clamp((L.eng || 0) + (L.taskOn && !rm ? dt / 0.42 : -dt / 1.1), 0, 1);
        const E = L.eng, eE = E * E * (3 - 2 * E);
        L.gone = ph === 'gone';
        if (L.gone) { if (E < 0.005) { sh.visible = false; L.trail.length = 0; L.prevP = null; L.lastP = L.DL.clone().multiplyScalar(1.0016); continue; } p.copy(L.DL).multiplyScalar(1.0016); ph = 'landed'; k = 0; }
        L.lastP = p.clone();
        if (E > 0.0005 && L.H) {
          if (diveK && L.taskOn && diveT0 >= 0) { const bt = scan.beamTarget(L.taskK), q2 = sstep(0.1, 1.5, T - diveT0); L.H.copy(L.H0).lerp(bt.ctr.clone().multiplyScalar(1.004), q2); }
          const rad = lerp(p.length(), L.H.length(), eE); p.normalize().lerp(tmpE.copy(L.H).normalize(), eE).normalize().multiplyScalar(rad);
          if (E > 0.5) ph = 'scan';
        }
        const p2 = tmpB;
        if (E > 0.0005) { p2.copy(p).add(L.prevP ? tmpE.copy(p).sub(L.prevP) : tmpE.set(0, 0, 0)); if (p2.distanceToSquared(p) < 1e-14) p2.copy(p).add(L.head.lengthSq() ? tmpE.copy(L.head).multiplyScalar(1e-4) : tmpE.set(0, 0, 0)); }
        else lander(L, rm ? t + 0.05 : Math.min(t + 0.05, L.Ta + L.Tw + L.Td - 0.001), p2);
        L.prevP = p.clone();
        const n = tmpC.copy(p).normalize(), vel = p2.sub(p), hz = vel.clone().addScaledVector(n, -vel.dot(n));
        if (hz.lengthSq() > 1e-12) { const hn = hz.normalize(); // bank into turns
          if (L.head.lengthSq() > 0) { const turn = new V3().crossVectors(L.head, hn).dot(n) / Math.max(dt, 1e-3); L.roll = lerp(L.roll, clamp(-turn * 2.2, -0.55, 0.55), Math.min(1, dt * 2)); }
          if (ph !== 'landed') L.head.copy(hn); }
        let fwd = L.head.clone();
        if (ph === 'descend') { const pd = sstep(0, 0.14, k) * (1 - sstep(0.62, 0.86, k)); fwd.multiplyScalar(1 - 0.75 * pd).addScaledVector(n, -0.95 * pd).normalize(); }
        sh.position.copy(p); sh.up.copy(n); sh.lookAt(tmpD.copy(p).add(fwd)); sh.rotateZ(ph === 'survey' || ph === 'approach' ? L.roll : 0); sh.visible = true;
        const q = w.probeV(p), qx = q.x, qy = q.y, ppr = q.ppr, hid = q.hid, lit = sunlit(p);
        let a = (ph === 'approach' ? sstep(0, 0.12, k) : 1) * (ph === 'landed' ? 1 - sstep(0.55, 1, k) : 1);
        if (L.gone) a = E;
        a = Math.max(a, E);
        a *= lerp((0.3 + 0.7 * tagFade(qx, qy, 0.02 * ppr + 60)) * (want && !L.taskOn ? 0.45 : 1), 1, E); fade3(sh, a);
        if (E > 0.55 && L.taskK) beams.push({ L, p: p.clone(), n: n.clone(), a: (E - 0.55) / 0.45 });
        if (hid) continue;
        // the survey: a faint sweep falls from the belly onto the ice, a bar moving back and forth across its footprint
        const surv = ph === 'survey' ? sstep(0, 0.15, k) * (1 - sstep(0.85, 1, k)) : ph === 'approach' ? sstep(0.75, 1, k) * 0.6 : 0;
        if (surv > 0.01) {
          const nad = tmpD.copy(n), side = new V3().crossVectors(n, L.head).normalize(), R0 = 0.024, sw = Math.sin((rm ? 1 : T) * 1.3 + L.off);
          const ring = []; for (let i = 0; i <= 24; i++) { const an = i / 24 * 6.283; ring.push(w.probeV(tmpE.copy(nad).addScaledVector(L.head, Math.cos(an) * R0).addScaledVector(side, Math.sin(an) * R0).normalize())); ring[i] = { x: ring[i].x, y: ring[i].y, hid: ring[i].hid }; }
          const bar = [-1, 1].map(sg => { const o = w.probeV(tmpE.copy(nad).addScaledVector(L.head, sw * R0 * 0.9).addScaledVector(side, sg * R0 * Math.sqrt(1 - 0.81 * sw * sw)).normalize()); return { x: o.x, y: o.y }; });
          const ta = surv * 0.22 * (F.want ? 0.4 : 1) * tagFade((bar[0].x + bar[1].x) / 2, (bar[0].y + bar[1].y) / 2, 70);
          x.globalAlpha = 1; x.strokeStyle = `rgba(255,196,176,${ta * 0.55})`; x.lineWidth = 1; x.beginPath(); ring.forEach((o, i) => (i ? x.lineTo(o.x, o.y) : x.moveTo(o.x, o.y))); x.stroke();
          const cg = x.createLinearGradient(qx, qy, (bar[0].x + bar[1].x) / 2, (bar[0].y + bar[1].y) / 2); cg.addColorStop(0, `rgba(255,200,180,${ta * 0.5})`); cg.addColorStop(1, `rgba(255,200,180,${ta * 0.12})`);
          x.fillStyle = cg; x.beginPath(); x.moveTo(qx, qy); x.lineTo(bar[0].x, bar[0].y); x.lineTo(bar[1].x, bar[1].y); x.closePath(); x.fill();
          x.strokeStyle = `rgba(255,205,185,${ta * 1.4})`; x.lineWidth = 1.4; x.beginPath(); x.moveTo(bar[0].x, bar[0].y); x.lineTo(bar[1].x, bar[1].y); x.stroke();
        }
        // a ship flying through a backlit plume veil: the grains around it catch the light
        if (ph !== 'landed') { const sc = q.sc * q.bg * lit, near = C.sites.concat([]).reduce((m, s) => Math.min(m, Math.acos(clamp(n.dot(w.pt(s.fx, s.fy)), -1, 1))), 9);
          if (sc > 0.03 && near < 0.12) fx.push(['grains', qx, qy, ppr, Math.min(1, sc * 6) * (1 - near / 0.12) * a]); }
        // the descent: nose down and a burn, then a faint entry glow and a frost-vapour trail, a landing flare, a dust puff
        if (ph === 'descend') {
          if (!rm && (!L.trail.length || T - L.trail[L.trail.length - 1].t > 0.07)) L.trail.push({ p: p.clone(), t: T });
          const burn = sstep(0.02, 0.08, k) * (1 - sstep(0.2, 0.3, k)), entry = sstep(0.18, 0.35, k) * (1 - sstep(0.62, 0.8, k)), flare = sstep(0.78, 0.9, k);
          const tail = sh.localToWorld(tmpE.set(0, 0, -sh.userData.len * 0.55)), qt = w.probeV(tail); fx.push(['burn', qt.x, qt.y, ppr, burn * a]);
          const nose = sh.localToWorld(tmpE.set(0, 0, sh.userData.len * 0.6)), qn = w.probeV(nose); fx.push(['entry', qn.x, qn.y, ppr, entry * a]);
          const gp = w.probeV(tmpE.copy(n)); fx.push(['flare', gp.x, gp.y, gp.ppr, flare * a, 1 - lit]);
          if (k > 0.97 && T - L.dust > 3) L.dust = T;
        }
        if (ph === 'landed') { const gp = w.probeV(tmpE.copy(L.DL)); fx.push(['lights', gp.x, gp.y, gp.ppr, a, 1 - lit]); }
        if (T - L.dust < 2.5) { const gp = w.probeV(tmpE.copy(L.DL)); fx.push(['dust', gp.x, gp.y, gp.ppr, (T - L.dust) / 2.5, lit]); }
        for (let i = L.trail.length - 1; i >= 0; i--) if (T - L.trail[i].t > 3.5) L.trail.splice(i, 1);
        if (L.trail.length) fx.push(['trail', L.trail, a]);
        // running lights: port red, starboard green, a white strobe; they carry the ship on the night side
        const rl = 0.3 + 0.7 * (1 - lit), wd = sh.userData.len * 0.32;
        for (const [ox, oz, spr, on] of [[wd, -0.1, SPR.red, 1], [-wd, -0.1, SPR.cyan, 1], [0, -0.5, SPR.glow, Math.sin(T * 5 + L.off) > 0.8 ? 1 : 0]]) {
          if (!on) continue; const lq = w.probeV(sh.localToWorld(tmpE.set(ox, 0, oz * sh.userData.len))); if (!lq.hid) fx.push(['light', lq.x, lq.y, spr, rl * a]);
        }
      }
      x.restore();
      // station shadow (when the sun is high enough for it to land), then the near scene into the foreground
      x.save(); if (station) { const fp = foot(Sp, tmpB); if (fp) drawShadow(x, fp, ST_R * 0.9, 0.5); } x.restore();
      // the survey beam of a hovering ship: a pale cone from its belly to the edges of the footprint
      for (const b of beams) {
        const bt = scan.beamTarget(b.L.taskK); if (!bt || bt.vis <= 0.01) continue;
        const sq = w.probeV(tmpD.copy(b.p).addScaledVector(b.n, -0.004)); if (sq.hid) continue; const sx = sq.x, sy = sq.y;
        const pts = []; for (let i = 0; i < 32; i++) { const an = i / 32 * 6.283, o = w.probeV(tmpE.copy(bt.ctr).addScaledVector(bt.e1, Math.cos(an) * bt.R).addScaledVector(bt.e2, Math.sin(an) * bt.R).normalize()); pts.push([o.x, o.y]); }
        const cxs = pts.reduce((m, q) => m + q[0], 0) / 32, cys = pts.reduce((m, q) => m + q[1], 0) / 32, a0 = Math.atan2(cys - sy, cxs - sx);
        let lo = null, hi = null, alo = 9, ahi = -9; for (const q of pts) { let d = Math.atan2(q[1] - sy, q[0] - sx) - a0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d < alo) { alo = d; lo = q; } if (d > ahi) { ahi = d; hi = q; } }
        const ba = b.a * bt.vis;
        g.save(); g.globalCompositeOperation = 'lighter';
        const gr = g.createLinearGradient(sx, sy, cxs, cys); gr.addColorStop(0, `rgba(255,238,222,${0.22 * ba})`); gr.addColorStop(1, `rgba(255,238,222,${0.07 * ba})`);
        g.fillStyle = gr; g.beginPath(); g.moveTo(sx, sy); g.lineTo(lo[0], lo[1]); g.lineTo(cxs, cys); g.lineTo(hi[0], hi[1]); g.closePath(); g.fill();
        g.strokeStyle = `rgba(255,238,222,${0.35 * ba})`; g.lineWidth = 1; g.beginPath(); g.moveTo(sx, sy); g.lineTo(lo[0], lo[1]); g.moveTo(sx, sy); g.lineTo(hi[0], hi[1]); g.stroke();
        g.restore();
      }
      const PR = Math.min(devicePixelRatio || 1, 1.5); r.setPixelRatio(PR); const sz = r.getSize(new THREE.Vector2()); if (sz.x !== W || sz.y !== H) r.setSize(W, H, false);
      r.render(ns, w.camera);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(r.domElement, 0, 0, g.canvas.width, g.canvas.height); g.restore();
      // the 2D light of it all
      g.save();
      for (const e of fx) {
        if (e[0] === 'trail') { g.globalCompositeOperation = 'source-over'; for (const tp of e[1]) { const age = T - tp.t, o = w.probeV(tp.p); if (o.hid) continue; const rr = (0.004 + age * 0.006) * o.ppr; g.globalAlpha = 0.22 * (1 - age / 3.5) * e[2] * (0.4 + 0.6 * o.lit); g.drawImage(SPR.puff, o.x - rr, o.y - rr, rr * 2, rr * 2); } continue; }
        g.globalCompositeOperation = 'lighter';
        const [kd, ex, ey, pp, a2, dark] = e, q2 = { x: ex, y: ey };
        if (kd === 'light') glow(g, pp, q2, 4, a2);
        else if (kd === 'burn') { glow(g, SPR.cyan, q2, 0.012 * pp, a2 * 0.9); glow(g, SPR.warm, q2, 0.007 * pp, a2); }
        else if (kd === 'entry') { glow(g, SPR.warm, q2, 0.016 * pp, a2 * 0.55); glow(g, SPR.heat, q2, 0.01 * pp, a2 * 0.35); }
        else if (kd === 'flare') { glow(g, SPR.warm, q2, 0.02 * pp, a2 * 0.8); glow(g, SPR.glow, q2, 0.008 * pp, a2); if (dark > 0.3) glow(g, SPR.warm, q2, 0.035 * pp, a2 * 0.35 * dark); }
        else if (kd === 'lights') { const bl = 0.6 + 0.4 * Math.sin(T * 3); glow(g, SPR.warm, q2, 0.014 * pp, a2 * (0.25 + 0.6 * dark) * bl); }
        else if (kd === 'dust') { g.globalCompositeOperation = 'source-over'; const rr = (0.01 + a2 * 0.03) * pp; g.globalAlpha = 0.35 * (1 - a2) * (0.3 + 0.7 * dark); g.save(); g.translate(ex, ey); g.scale(1, 0.45); g.drawImage(SPR.puff, -rr, -rr, rr * 2, rr * 2); g.restore(); }
        else if (kd === 'grains') { for (let i = 0; i < 7; i++) { const an = i * 2.4 + T * 0.7, rr = 0.02 * pp * (0.5 + 0.5 * Math.sin(i * 7.1 + T * 0.4)); glow(g, SPR.glow, { x: ex + Math.cos(an) * rr, y: ey + Math.sin(an) * rr * 0.6 }, 2.5, a2 * Math.pow(0.5 + 0.5 * Math.sin(T * 6 + i * 3), 3)); } }
      }
      g.restore();
      // ---- the high pass: one ship on an orbit near the camera, carrying on round the moon ----
      const sh = NEAR.g;
      if (sh) {
        const t = (ST + NEAR.off) % NEAR.cyc;
        sh.visible = !rm && t < NEAR.D;
        if (sh.visible) {
          const kk = t / NEAR.D * 1.85 - 0.25, th = kk * NEAR.th, at = (th2, k2) => tmpB.copy(NEAR.a1).multiplyScalar(Math.cos(th2)).addScaledVector(NEAR.a2, Math.sin(th2)).multiplyScalar(lerp(NEAR.r0, NEAR.r1, clamp(k2, -0.3, 1.3)));
          const p = at(th, kk).clone(), p2 = at(th + 0.01 * NEAR.th, kk + 0.01).clone();
          sh.position.copy(p); sh.up.copy(p).normalize(); sh.lookAt(p2);
          sl.intensity = 0.25 + 2.5 * sunlit(p);
          const q = w.probeV(p), dist = q.dist, qx = q.x, qy = q.y, ppr = q.ppr;
          const a = (q.hid ? 0 : 1) * (F.want ? 0.35 : 1) * (0.35 + 0.65 * tagFade(qx, qy, 0.02 * ppr + 60));
          fade3(sh, 1);
          r.render(ss, w.camera);
          const blur = clamp((0.75 - dist) * 6, 0, 2.5) * (H / 800);
          g.save(); g.setTransform(1, 0, 0, 1, 0, 0); if (blur > 0.2) g.filter = `blur(${(blur * PR).toFixed(1)}px)`; g.globalAlpha = a; g.drawImage(r.domElement, 0, 0, g.canvas.width, g.canvas.height); g.restore();
          const tq = w.probeV(sh.localToWorld(tmpE.set(0, 0, -sh.userData.len * 0.52)));
          if (!tq.hid) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, SPR.warm, tq, 0.012 * tq.ppr, a * (0.75 + 0.25 * Math.sin(T * 23))); glow(g, SPR.cyan, tq, 0.006 * tq.ppr, a * 0.5); g.restore(); }
        }
      }
    }
    // ice grains drifting past the lens: three depths, sparse, bright only toward the sun
    const orb = rm ? 0 : 0.05 * Math.sin(T * 0.045), sc = F.scroll || 0;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const p of flakes) {
      const L = p.L;
      if (!rm) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < -0.1) p.x += 1.2; if (p.y < -0.1) p.y += 1.2; if (p.y > 1.1) p.y -= 1.2; }
      const px = (p.x - (orb + (F.mx - 0.5) * 0.12) * L.z * 1.4) * W, py = (p.y - sc * L.z * 0.45 + (F.my - 0.5) * 0.05 * L.z) * H;
      const xx = ((px % (W * 1.2)) + W * 1.2) % (W * 1.2) - W * 0.1;
      const s = p.s * (W < 600 ? 0.75 : 1), back = w.scatter ? Math.min(1, w.scatter(xx, py) * 7) : 0.25;
      let a = L.a * (0.15 + 0.85 * back) * tagFade(xx, py, L.z > 0.9 ? 120 : 60);
      if (L.z < 0.5) a *= 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin((rm ? 0 : T) * 1.7 + p.ph), 4);
      if (a < 0.004) continue;
      g.globalAlpha = a; g.drawImage(L.z > 0.9 ? SPR.bokeh : SPR.glow, xx - s, py - s, s * 2, s * 2);
    }
    g.restore();
  } };
  return [fg];
}

const FEATURES = { industry, xray, plumes, depth };

// ---------- the stage: A's drop-out, scanner, tags, dive and hovers over any world ----------
export function mountA(st, cfg) {
  const world = cfg.globe && HAS_GL ? globeWorld(st, cfg) : plateWorld(st, cfg);
  if (cfg.globe && !HAS_GL) st.classList.add('nogl');
  const surf = st.querySelector('.surf'), hudCv = st.querySelector('.hud');
  const black = st.querySelector('.black'), flash = st.querySelector('.flash');
  const siteEl = st.querySelector('.asite'), row = siteEl.querySelector('.row'), backBtn = siteEl.querySelector('.back');
  const mkc = (cls) => { const c = document.createElement('canvas'); c.className = 'layer ' + cls; return c; };
  const fxc = mkc('fxc'), fgc = mkc('fgc'); world.el.after(fxc); st.querySelector('.haze').after(fgc);
  const fxx = fxc.getContext('2d'), fgx = fgc.getContext('2d');
  let cloudCv = null;
  if (world.kind === 'plate') {
    cloudCv = mkc('clouds'); fxc.after(cloudCv);
    const x = cloudCv.getContext('2d'); cloudCv.width = 900; cloudCv.height = 520; x.filter = 'blur(10px)';
    for (let k = 0; k < 70; k++) { const px = Math.random() * 900, py = Math.random() * 520, r = 30 + Math.random() * 110, g = x.createRadialGradient(px, py, 0, px, py, r), a = 0.05 + Math.random() * 0.13; g.addColorStop(0, `rgba(235,242,250,${a})`); g.addColorStop(1, 'rgba(235,242,250,0)'); x.save(); x.translate(px, py); x.scale(1.9, 0.55); x.translate(-px, -py); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.restore(); }
  }
  const P = new Phos(hudCv, { persist: 0.8, wobble: 0.6 });
  const SITES = world.sites.map((s, i) => ({ ...s, i, tag: 0, ping: -9, hx: 0, hy: 0, off: false, lx: 0, ly: 0, dir: 1, up: -1 }));
  const byK = k => SITES.find(s => s.k === k);
  const C = { world, sites: SITES, byK, cfg };
  const feats = [];
  if (world.night) feats.push(nightFeature(C));
  for (const f of cfg.features || []) { const r = FEATURES[f](C); (Array.isArray(r) ? r : [r]).forEach(x => feats.push(x)); }
  feats.sort((a, b) => a.layer - b.layer);
  const xr = feats.find(f => f.toggle !== undefined && f.toggle);
  if (xr) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'X-ray scan: off'; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', e => { e.stopPropagation(); xr.on = !xr.on; b.textContent = 'X-ray scan: ' + (xr.on ? 'on' : 'off'); b.setAttribute('aria-pressed', String(xr.on)); if (xr.on) lastSweep = T - 11; });
    st.querySelector('.ctl').prepend(b);
  }

  let W = 1, H = 1, T = 0, t0 = 0, phase = 'wait', D = 1;
  const cam = { cx: 0.5, cy: 0.52, z: BASEZ }, tgt = { cx: 0.5, cy: 0.52, z: BASEZ };
  let mx = 0.5, my = 0.5, smx = 0.5, smy = 0.5, ecx = 0.5, ecy = 0.5;
  let hover = null, sel = null, dive = null, lastSweep = 0;
  const shk = { x: 0, y: 0 };
  const sxy = s => { const q = world.to(s.fx, s.fy); return [q.x, q.y]; };
  let touchMode = false;
  const streaks = Array.from({ length: 150 }, () => ({ a: Math.random() * Math.PI * 2, r: 0.08 + Math.random() * 0.95, l: 0.25 + Math.random() * 0.6 }));

  function resize(w, h) {
    W = w; H = h; D = Math.min(devicePixelRatio || 1, 1.5);
    world.resize(W, H); P.resize(W, H);
    for (const [c, x] of [[fxc, fxx], [fgc, fgx]]) { c.width = Math.round(W * D); c.height = Math.round(H * D); c.style.width = W + 'px'; c.style.height = H + 'px'; x.setTransform(D, 0, 0, D, 0, 0); }
  }
  function start() {
    phase = 'intro'; T = t0 = performance.now() / 1000; world.start();
    SITES.forEach(s => { s.tag = 0; s.ping = -9; });
    hover = sel = null; dive = null;
    Object.assign(cam, { cx: 0.5, cy: 0.52, z: 2.4 }); Object.assign(tgt, { cx: 0.5, cy: 0.52, z: BASEZ });
    siteEl.classList.remove('on'); black.style.opacity = 0; surf.style.opacity = 0; if (cloudCv) cloudCv.style.opacity = 0;
    st.querySelector('.hint').style.opacity = 0; P.clear();
  }
  function startDive(s) { hideHint(st); phase = 'dive'; sel = hover = null; dive = { site: s, t: T, c0x: ecx, c0y: ecy, z0: cam.z }; row.innerHTML = [1, 2, 3].map(n => `<div class="ph"><span>${phLabel(s.k, n)}</span></div>`).join(''); }
  function climb() { if (phase !== 'site') return; phase = 'climb'; dive.t = T; siteEl.classList.remove('on'); }
  backBtn.addEventListener('click', e => { e.stopPropagation(); climb(); });

  function drawFrame(rv, i = 0.8) {
    if (rv <= 0) return;
    const m = W < 600 ? 12 : 18, k = (W < 600 ? 18 : 28) * rv;
    P.brackets(m, m, W - 2 * m, H - 2 * m, k, i);
    if (rv < 0.6) return;
    const tw = Math.min(380, W * 0.52), tx = W / 2 - tw / 2, ty = W < 600 ? 74 : 40, head = ecx * 240 + T * 0.4;
    for (let d = Math.ceil((head - tw / 8) / 2.5) * 2.5; d < head + tw / 8; d += 2.5) { const x = tx + tw / 2 + (d - head) * 4; P.line(x, ty, x, ty + (Math.abs(d % 10) < 0.01 ? 9 : 4), 0.55); }
    P.poly([W / 2 - 5, ty + 15, W / 2, ty + 10, W / 2 + 5, ty + 15], 0.9);
    const ax = W - (W < 600 ? 22 : 34), ah = Math.min(260, H * 0.34), ay = H / 2 - ah / 2, alt = world.alt();
    for (let k2 = 0; k2 < 14; k2++) { const y = ay + ((k2 * 20 + alt * 6) % ah); P.line(ax, y, ax - (k2 % 3 ? 4 : 9), y, 0.45); }
    P.poly([ax - 16, H / 2 - 4, ax - 11, H / 2, ax - 16, H / 2 + 4], 0.9);
    P.text(String(Math.round(alt)).padStart(2, '0'), ax - 20, H / 2 - 4, 8, 0.7, 'right');
    P.text(C.cfg.name || 'CRYO', m + 14, H - m - 30, W < 600 ? 13 : 16, 1);
  }
  function siteLayout(s) {
    const q = world.to(s.fx, s.fy), x = q.x, y = q.y, m = 30;
    s.off = !q.vis || x < m || x > W - m || y < m + 40 || y > H - m - 30;
    if (s.off) { const dx = x - W / 2, dy = y - H / 2, kx = dx ? (W / 2 - m - 6) / Math.abs(dx) : 1e9, ky = dy ? (H / 2 - m - 40) / Math.abs(dy) : 1e9, k = Math.min(kx, ky); s.hx = W / 2 + dx * k; s.hy = H / 2 + dy * k; s.ang = Math.atan2(dy, dx); }
    else { s.hx = x; s.hy = y; }
    s.dir = s.hx > W * 0.62 ? -1 : 1; s.up = s.hy < 150 ? 1 : -1;
  }
  function drawSite(s, alpha) {
    if (!s.tag || alpha <= 0) return;
    const rv = out((T - s.tag) / 0.55), hot = s === hover || s === sel, I = (hot ? 1.35 : 0.85) * alpha, x = s.hx, y = s.hy, h = (W < 600 ? 11 : 14) * (hot ? 1.15 : 1);
    if (s.off) {
      const a = s.ang, c = Math.cos(a), sn = Math.sin(a), L = 10;
      P.poly([x - c * L - sn * L * 0.8, y - sn * L + c * L * 0.8, x, y, x - c * L + sn * L * 0.8, y - sn * L - c * L * 0.8], I * rv);
      P.poly([x - c * 2 * L - sn * L * 0.8, y - sn * 2 * L + c * L * 0.8, x - c * L, y - sn * L, x - c * 2 * L + sn * L * 0.8, y - sn * 2 * L - c * L * 0.8], I * rv * 0.5);
      const tx = x - c * 34, ty = y - sn * 34 - h / 2; P.text(s.k, tx, ty, h, I, c > 0.3 ? 'right' : c < -0.3 ? 'left' : 'center', rv); s.lx = tx; s.ly = ty; return;
    }
    const b = (hot ? 13 : 9) * rv;
    P.brackets(x - b, y - b, 2 * b, 2 * b, Math.max(3, b * 0.55), I); P.line(x - 2, y, x + 2, y, I); P.line(x, y - 2, x, y + 2, I);
    if (hot) { const r = 22, a0 = T * 1.8; for (let q = 0; q < 4; q++) P.circle(x, y, r, 0.9 * alpha, 8, a0 + q * Math.PI / 2, a0 + q * Math.PI / 2 + 0.8); }
    const d = s.dir, u = s.up, L1 = 20 * rv, w = P.textWidth(s.k, h) + 10, ex = x + d * (b + L1), ey = y + u * (b + L1);
    P.poly([x + d * b, y + u * b, ex, ey, ex + d * w * rv, ey], I); P.text(s.k, d > 0 ? ex + 4 : ex - 4, ey - h - 5, h, I, d > 0 ? 'left' : 'right', rv);
    s.lx = ex + d * w; s.ly = ey;
    if (s === sel && touchMode) P.text('TAP AGAIN TO ENTER', d > 0 ? ex + 4 : ex - 4, ey + 5, h * 0.62, I * 0.85, d > 0 ? 'left' : 'right', rv);
    const pg = (T - s.ping) / 0.9; if (pg >= 0 && pg < 1) P.circle(x, y, 12 + pg * 30, (1 - pg) * 0.5 * alpha, 36);
  }
  let sweepX = null;
  function drawSweep(u, I) {
    if (u < 0 || u > 1) return;
    const x = -20 + u * (W + 40); sweepX = x;
    P.line(x, 0, x, H, 1.2 * I); for (let y = 30; y < H; y += 26) P.line(x - 6, y, x, y, 0.6 * I);
    for (const s of SITES) if (!s.off && Math.abs(world.to(s.fx, s.fy).x - x) < 14) { if (!s.tag) s.tag = T; if (T - s.ping > 1.2) s.ping = T; }
  }
  function drawStreaks(u) {
    const e = Math.pow(Math.min(1, u / 0.95), 2.2), Dg = Math.hypot(W, H) / 2;
    for (const s of streaks) { const r = s.r * Dg * (0.35 + 0.65 * (1 - e * 0.5)), L = s.l * Dg * (1 - e), c = Math.cos(s.a), sn = Math.sin(s.a); P.line(W / 2 + c * r, H / 2 + sn * r, W / 2 + c * (r + L + 2), H / 2 + sn * (r + L + 2), 0.9, [190, 215, 255]); }
  }
  function drawDiveVectors(p, s) {
    const [x, y] = sxy(s);
    for (let k = 0; k < 6; k++) { const f = (p * 1.8 + k / 6) % 1, r = 14 * Math.pow(40, f), a = f * 0.5, c = Math.cos(a), sn = Math.sin(a), pts = []; for (const [qx, qy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(x + (qx * c - qy * sn) * r * 1.4, y + (qx * sn + qy * c) * r); P.poly(pts, (1 - f) * 1.5, true); }
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, r1 = 40 + ((p * 900 + k * 37) % 400), r2 = r1 + 60; P.line(x + Math.cos(a) * r1, y + Math.sin(a) * r1, x + Math.cos(a) * r2, y + Math.sin(a) * r2, 1.1); }
  }
  const every = cfg.sweepEvery || 11, sweepDur = cfg.sweepDur || 2.2;

  function frame(now, dt) {
    T = now; sweepX = null;
    smx += (mx - smx) * Math.min(1, dt * 2.5); smy += (my - smy) * Math.min(1, dt * 2.5);
    const u = T - t0;
    let worldOp = 1, surfOp = 0, blur = 0, fl = 0, cloudOp = 0.32;
    if (phase === 'wait') return;
    if (phase === 'intro') {
      cam.z = 2.4 + (BASEZ - 2.4) * out(seg(u, 1.0, 3.4));
      worldOp = seg(u, 0.95, 1.05); blur = 10 * (1 - out(seg(u, 1.0, 2.3)));
      fl = u < 1.0 ? seg(u, 0.8, 1.0) * 0.95 : 0.95 * (1 - out(seg(u, 1.0, 1.7)));
      cloudOp = 0.32 * seg(u, 1.0, 1.6);
      if (u > 5.2) { phase = 'orbit'; lastSweep = T; if (!st.dataset.hinted) { st.querySelector('.hint').style.opacity = 1; st.dataset.hinted = 1; } }
    } else if (phase === 'orbit') {
      const k = 1 - Math.exp(-dt * 3); cam.cx += (tgt.cx - cam.cx) * k; cam.cy += (tgt.cy - cam.cy) * k; cam.z += (tgt.z - cam.z) * k;
    } else {
      const s = dive.site;
      if (phase === 'dive') {
        const p = (T - dive.t) / 1.7, pc = io(seg(p, 0, 0.4));
        cam.cx = dive.c0x + (s.fx - dive.c0x) * pc; cam.cy = dive.c0y + (s.fy - dive.c0y) * pc;
        cam.z = dive.z0 * Math.pow(7, Math.pow(seg(p, 0.12, 1), 2.2));
        worldOp = 1 - seg(p, 0.72, 0.98); surfOp = seg(p, 0.7, 0.98); fl = Math.max(0, 0.35 - Math.abs(p - 0.8) * 2.2); cloudOp = 0.32 * (1 - seg(p, 0.3, 0.7));
        if (p >= 1) { phase = 'site'; dive.st = T; if (window.BORING) BORING.dive(s.k); else siteEl.classList.add('on'); }
      } else if (phase === 'site') { worldOp = 0; surfOp = 1; cloudOp = 0; }
      else {
        const p = (T - dive.t) / 1.5, e = out(p);
        cam.z = BASEZ * Math.pow(7, 1 - e); cam.cx = s.fx + (tgt.cx - s.fx) * e; cam.cy = s.fy + (tgt.cy - s.fy) * e;
        worldOp = seg(p, 0, 0.25); surfOp = 1 - seg(p, 0, 0.25); cloudOp = 0.32 * seg(p, 0.5, 1);
        if (p >= 1) { phase = 'orbit'; dive = null; lastSweep = T - 6; }
      }
    }
    const live = phase === 'orbit' || phase === 'intro';
    const dx = (0.007 * Math.sin(T * 0.11) + (smx - 0.5) * 0.03) * (live ? 1 : 0.3), dy = (0.005 * Math.sin(T * 0.083 + 1) + (smy - 0.5) * 0.022) * (live ? 1 : 0.3);
    [ecx, ecy] = world.clampC(cam.cx + dx, cam.cy + dy, cam.z);
    const br = st.getBoundingClientRect(), scroll = RMQ.matches ? 0 : clamp(br.top / Math.max(1, br.height), -1, 1);
    world.view(ecx, ecy, cam.z, T, { op: worldOp, blur, shx: shk.x, shy: shk.y, mx: smx, my: smy, scroll });
    if (worldOp > 0.01) world.render();
    if (surfOp > 0 && dive) {
      const sp = phase === 'site' ? 1 : phase === 'dive' ? seg((T - dive.t) / 1.7, 0.7, 1) : 1, s0 = Math.max(W / IW, H / IH);
      const zs = s0 * (1.12 + 0.9 * (1 - out(sp)) + (phase === 'site' ? 0.04 * Math.sin(T * 0.2) : 0)), scx = 0.5 + (smx - 0.5) * 0.03, scy = 0.5 + (smy - 0.5) * 0.03;
      surf.style.transform = `translate3d(${W / 2 - scx * IW * zs}px,${H / 2 - scy * IH * zs}px,0) scale(${zs})`;
    }
    surf.style.opacity = surfOp; flash.style.opacity = fl;
    if (cloudCv) { cloudCv.style.opacity = cloudOp; const cz = 1 + (cam.z - BASEZ) * 1.6; cloudCv.style.transform = `translate3d(${30 * Math.sin(T * 0.05) - (smx - 0.5) * 90}px,${16 * Math.sin(T * 0.04) - (smy - 0.5) * 50}px,0) scale(${cz})`; }

    // ---------- HUD (works out the sweep first; the features read it) ----------
    P.begin(T);
    if (phase === 'intro') {
      if (u < 1.05) drawStreaks(u);
      drawFrame(out(seg(u, 2.3, 3.3)));
      if (u > 2.9) { for (const x of SITES) siteLayout(x); drawSweep(seg(u, 3.0, 5.0), 1); for (const x of SITES) drawSite(x, 1); }
    } else if (phase === 'orbit') {
      drawFrame(1);
      for (const x of SITES) { siteLayout(x); if (!x.tag) x.tag = T - 1; }
      const su = (T - lastSweep) / sweepDur; if (su > 0 && su <= 1) drawSweep(su, cfg.sweepI || 0.5);
      if (T - lastSweep > every) lastSweep = T;
      const act = hover || sel; for (const x of SITES) drawSite(x, act && x !== act ? 0.6 : 1);
    } else if (phase === 'dive') { const p = (T - dive.t) / 1.7; drawFrame(1, 0.8 * (1 - seg(p, 0.5, 0.8)) + 0.3); drawDiveVectors(p, dive.site); }
    else if (phase === 'site') {
      drawFrame(1);
      const m = W < 600 ? 30 : 40, h = W < 600 ? 15 : 20, y0 = W < 600 ? 104 : 64, rv = out((T - dive.st) / 0.8);
      P.text('SITE', m, y0, h * 0.55, 0.7, 'left', rv); P.text(KINDS[dive.site.k].name, m, y0 + h * 0.9, h, 1.1, 'left', rv);
      const cx = W / 2, cy = H * 0.34, r = Math.min(W, H) * 0.08; P.brackets(cx - r, cy - r, 2 * r, 2 * r, r * 0.3, 0.45); P.circle(cx, cy, r * 0.35, 0.35, 32, T, T + 4.5);
    } else if (phase === 'climb') { drawFrame(1, 0.6); drawDiveVectors(1 - (T - dive.t) / 1.5, dive.site); }

    // ---------- the world's life ----------
    fxx.clearRect(0, 0, W, H); fgx.clearRect(0, 0, W, H);
    fxc.style.opacity = fgc.style.opacity = worldOp;
    if (worldOp > 0.01) {
      const F = { T, dt, x: fxx, g: fgx, W, H, mx: smx, my: smy, sweep: sweepX != null ? { x: sweepX } : null, phase, scroll, stageT: T - t0,
        want: phase === 'orbit' ? (hover || sel)?.k || null : null, diveK: (phase === 'dive' || phase === 'site') && dive ? dive.site.k : null };
      for (const f of feats) f.draw(F);
    }
    P.end();
  }

  function hit(x, y) { let best = null, bd = 1e9; for (const s of SITES) { if (!s.tag) continue; const d = Math.min(Math.hypot(x - s.hx, y - s.hy), Math.hypot(x - s.lx, y - s.ly) + 6); if (d < 34 && d < bd) { bd = d; best = s; } } return best; }
  const pos = e => { const r = st.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const panTo = s => { [tgt.cx, tgt.cy] = world.clampC(s.fx, s.fy, tgt.z); };
  st.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const [x, y] = pos(e); mx = x / W; my = y / H; hover = phase === 'orbit' ? hit(x, y) : null; st.style.cursor = hover ? 'pointer' : ''; });
  st.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; hover = null; mx = my = 0.5; });
  st.addEventListener('pointerup', e => {
    if (e.target.closest('button')) return;
    touchMode = e.pointerType !== 'mouse';
    const [x, y] = pos(e);
    if (phase === 'intro') { t0 = T - 5.25; SITES.forEach(s => (s.tag = s.tag || T)); return; }
    if (phase !== 'orbit') return;
    const h = hit(x, y);
    if (e.pointerType === 'mouse') { if (!h) return; hideHint(st); if (h.off) panTo(h); else startDive(h); return; }
    if (!h) { sel = null; return; }
    hideHint(st); if (sel === h && !h.off) startDive(h); else { sel = h; panTo(h); }
  });
  const api = { phase: () => phase, sites: () => SITES.map(s => ({ k: s.k, x: s.hx, y: s.hy, off: s.off })), world, xray: xr };
  wireStage(st, { onReplay: start, onResize: resize });
  stageLoop(st, frame, start);
  return api;
}
