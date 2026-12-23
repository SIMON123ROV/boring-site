/* The world outside the canopy: CRYO's ice moon in real time, taken from the arrival pre-vis (landA/landa.js) and
   re-shot from the navigator's seat. The globe, its plumes, the industry on the ice, the tether station and the survey
   hover are the pre-vis engine; new here are the camera (higher, pitched up so black sky sits over the limb), the one
   sky the bible fixes for this moon (sun low behind the upper-left limb, ringed giant low on the right), the fleet
   (dragonfly surveying, the blockade runner on station, the visor fighter on our wing, the crescent interceptor coming
   alongside) and the stage at the bottom of the file, which draws its instruments as light on the glass. */
import * as THREE from 'three';
import { sharedRenderer, getShip, getTexture } from './core.js';
import { makeScan } from './scan.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), seg = (t, a, b) => clamp((t - a) / (b - a)), out = t => 1 - Math.pow(1 - clamp(t), 3), io = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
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
  const camera = new THREE.PerspectiveCamera(cfg.fov || 40, 1, 0.005, 400); let KF = 2 * Math.tan((cfg.fov || 40) * Math.PI / 360);
  let PITCH = cfg.pitch || 0, tallV = false; const DRIFT = cfg.drift ?? 0.05, SWAY = cfg.sway ?? 0.12;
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
  const sunDir = new THREE.Vector3(), sunSeen = new THREE.Vector3();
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
    if (cfg.sunAt) { sunDir.copy(sBase); sunSeen.copy(sunVis); return; }
    if (cfg.sunBehind) { sunDir.copy(sBase).applyAxisAngle(c, (b - 0.2) * 0.6); sunSeen.copy(sunDir); return; }
    sunDir.copy(e).multiplyScalar(-Math.cos(b)).addScaledVector(c, Math.sin(b)).addScaledVector(up0, SUNUP).normalize(); sunSeen.copy(sunDir);
  };
  const sunVis = new THREE.Vector3();
  const aim = () => { if (cfg.sunAt) { placeSky(); skyDir(cfg.sunAt[0], cfg.sunAt[1] + (cfg.sunLift || 0), sBase); skyDir(cfg.sunAt[0], cfg.sunAt[1], sunVis); } else { if (cfg.sunBehind) aimSun(); if (cfg.giant) placeSky(); } };
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.2); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x8fa4c8, 0x000000, 0.035));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, bumpScale: 0.7, envMapIntensity: 0 });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 360, 180), mat); scene.add(planet);
  // a thin, bright limb of atmosphere on the day side
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.022, 96, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { sun: { value: sunDir }, seen: { value: sunSeen } },
    vertexShader: 'varying vec3 n,wp;void main(){n=normalize((modelMatrix*vec4(normal,0.)).xyz);vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec3 sun,seen;uniform float fs;varying vec3 n,wp;void main(){vec3 v=normalize(cameraPosition-wp);float f=pow(1.-max(dot(n,v),0.),4.5);float d=smoothstep(-.25,.35,dot(n,sun));float b=pow(max(dot(-v,seen),0.),3.)*fs;gl_FragColor=vec4(vec3(.55,.75,1.)*f*d*1.6+vec3(.75,.85,1.)*f*b*1.1,1.);}'
  })); atm.material.uniforms.fs = { value: cfg.sky ? 1 : 0 }; scene.add(atm);
  // the sky: a faint dust ring fed by the plumes, visible mostly toward the sun, and a little forward-scattered glow
  if (cfg.sky) {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { sun: { value: sunSeen }, ring: { value: ringN }, amt: { value: cfg.skyGlow ?? 1 } },
      vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 sun,ring;uniform float amt;varying vec3 v;float hg(float c){const float g=.72;return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)/((1.+g)/((1.-g)*(1.-g)));}' +
        'void main(){vec3 d=normalize(v);float cs=dot(d,sun),f=hg(cs),r=dot(d,ring);float band=exp(-r*r/.006)+.4*exp(-r*r/.05);' +
        'vec3 col=vec3(.6,.73,1.)*band*(.008+.55*f)*amt+vec3(1.,.93,.84)*.07*pow(max(cs,0.),6.)*amt+vec3(1.,.9,.76)*.5*pow(max(cs,0.),900.);gl_FragColor=vec4(col,1.);}'
    }));
    sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  }
  // stars
  { const R = rng(5), N = 1800, p = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const v = new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize().multiplyScalar(120); p.set([v.x, v.y, v.z], i * 3); const b = 0.35 + R() ** 3 * 0.65; col.set([b, b, b * (0.9 + R() * 0.2)], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, fog: false }))); }
  // the one sky this moon has: the sun low behind the upper-left limb, a ringed giant low on the right, partly behind the limb
  let giantTex = null; const sunSpr = new THREE.Group(), giant = new THREE.Group(), shineDir = new THREE.Vector3(0, 1, 0), cam0 = new THREE.Vector3(), limb = { f: new THREE.Vector3(), r: new THREE.Vector3(), nad: new THREE.Vector3(), th: 0 };
  function baseCam() {   // where the arrival camera sits, and the frame of its horizon: nadir, forward along the ground, right
    const tgt = pt(0.5, 0.52), N = tgt.clone(), upT = up0.clone().addScaledVector(N, -up0.dot(N)).normalize();
    const tilt = TILT * sstep(0.04, 0.5, ALT) + 0.05; cam0.copy(tgt).addScaledVector(N.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(upT, -Math.sin(tilt)), ALT);
    limb.nad.copy(cam0).normalize().negate(); limb.f.copy(upT).addScaledVector(limb.nad, -upT.dot(limb.nad)).normalize(); limb.r.crossVectors(limb.f, limb.nad).normalize().negate(); limb.th = Math.asin(1 / cam0.length()); limb.tgt = tgt; limb.up = upT;
  }
  // a direction from the arrival camera: az radians round the horizon from straight ahead (right is positive), el radians above the limb
  const skyDir = (az, el, o = new THREE.Vector3()) => { const th = limb.th + el; return o.copy(limb.nad).multiplyScalar(Math.cos(th)).addScaledVector(limb.f, Math.sin(th) * Math.cos(az)).addScaledVector(limb.r, Math.sin(th) * Math.sin(az)).normalize(); };
  if (cfg.giant) {
    const G = cfg.giant;
    // its cloud tops: NASA's Cassini map of a real gas giant, mirrored, its great spot taken out, thrown into this sky's slate palette
    giantTex = () => getTexture('img/giant.webp').then(t => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; const m = giant.userData.ball.material; m.map = t; m.color.set(0xffffff); m.emissiveMap = t; m.emissive.set(0x97948e); m.emissiveIntensity = cfg.giant.night ?? 0.15; m.needsUpdate = true;   /* its night side is never quite black: the rings throw light back on it */ }).catch(() => {});
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.MeshStandardMaterial({ color: 0x8494ac, roughness: 1, metalness: 0, emissive: 0x0a0f16, emissiveIntensity: 1 }));
    // the rings: thin bands with gaps, lit by the same sun, and the planet's shadow falling across them
    const [rc, rx] = cnv(512, 4); for (let i = 0; i < 512; i++) { const f = i / 511; let a = 0.55 + 0.4 * Math.sin(f * 37) * Math.sin(f * 11 + 1); if (f > 0.43 && f < 0.5) a *= 0.12; if (f > 0.8 && f < 0.83) a *= 0.2; a *= sstep(0, 0.04, f) * (1 - sstep(0.94, 1, f)); const v = 150 + 70 * Math.sin(f * 9 + 2); rx.fillStyle = `rgba(${v},${v * 0.96},${v * 0.88},${clamp(a)})`; rx.fillRect(i, 0, 1, 4); }
    const rt = new THREE.CanvasTexture(rc); rt.colorSpace = THREE.SRGBColorSpace;
    const rg = new THREE.RingGeometry(1.32, 2.35, 128, 1), uv = rg.attributes.uv, pp = rg.attributes.position; for (let i = 0; i < uv.count; i++) { const rr = Math.hypot(pp.getX(i), pp.getY(i)); uv.setXY(i, (rr - 1.32) / 1.03, 0.5); }
    const ring = new THREE.Mesh(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: rt }, sun: { value: sunDir }, ctr: { value: new THREE.Vector3() }, rad: { value: 1 } },
      vertexShader: 'varying vec2 u;varying vec3 wp;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform sampler2D map;uniform vec3 sun,ctr;uniform float rad;varying vec2 u;varying vec3 wp;void main(){vec4 c=texture2D(map,u);vec3 q=wp-ctr;float along=dot(q,sun);float perp=length(q-sun*along);float sh=along<0.?smoothstep(rad*.96,rad*1.05,perp):1.;gl_FragColor=vec4(c.rgb*(.12+.88*sh)*.9,c.a);}' }));
    ring.rotation.x = Math.PI / 2; const tiltG = new THREE.Group(); tiltG.add(ball, ring); tiltG.rotation.set(G.tilt?.[0] ?? 0.42, 0, G.tilt?.[1] ?? -0.3); giant.add(tiltG); giant.userData = { ball, ring }; scene.add(giant);
    if (G.shine) { const gl = new THREE.DirectionalLight(G.shineCol || 0x9db4d8, G.shine); giant.userData.shine = gl; scene.add(gl); }
  }
  if (cfg.sunDisc) {
    const mk = (r, stops) => new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(radial(r, stops)), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    const disc = mk(64, [[0, 'rgba(255,252,244,1)'], [0.09, 'rgba(255,246,228,1)'], [0.16, 'rgba(255,226,186,.5)'], [0.4, 'rgba(255,205,150,.12)'], [1, 'rgba(255,190,130,0)']]);
    sunSpr.add(disc); sunSpr.userData = { disc }; scene.add(sunSpr);
  }
  function placeSky() {
    baseCam();
    if (cfg.giant) { const G = tallV && cfg.giantTall ? { ...cfg.giant, ...cfg.giantTall } : cfg.giant, d = skyDir(G.az, G.el), D = 100; skyDir(G.az, G.el + (G.shineLift || 0), shineDir); if (giant.userData.shine) giant.userData.shine.position.copy(shineDir).multiplyScalar(10); giant.position.copy(cam0).addScaledVector(d, D); const r = Math.tan(G.size) * D; giant.scale.setScalar(r); giant.userData.ring.material.uniforms.ctr.value.copy(giant.position); giant.userData.ring.material.uniforms.rad.value = r; }
  }
  // optional weather: a cloud shell, its shadow on the ice, and auroral curtains on the night side
  let clouds = null, cshadow = null, aurora = null;
  if (cfg.clouds) {
    clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 160, 80), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, opacity: 0.9 }));
    cshadow = new THREE.Mesh(new THREE.SphereGeometry(1.0025, 160, 80), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity: 0.42 }));
    clouds.visible = cshadow.visible = false; scene.add(cshadow, clouds);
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
  aim(); setSun(0.2);
  let W = 1, H = 1, PR = 1, cx = 0.5, cy = 0.5, z = BASEZ, ready = false, xmat = null, T = 0;
  const camPos = new THREE.Vector3(), camFwd = new THREE.Vector3(), V = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Vector3(), PRB = { x: 0, y: 0, hid: false, bg: 1, lit: 1, sc: 0, ppr: 1 };
  function start() {
    if (ready) return loaded; ready = true;
    const a = getTexture(innerWidth < 700 ? 'img/ice-col-1k5.webp' : 'img/ice-col-2k.webp').then(t => { t.anisotropy = 8; mat.map = t; mat.needsUpdate = true; });
    const b = getTexture(innerWidth < 700 ? 'img/ice-bump-1k.webp' : 'img/ice-bump.webp', false).then(t => { mat.bumpMap = t; mat.displacementMap = t; mat.displacementScale = 0.006; mat.displacementBias = -0.003; mat.needsUpdate = true; });
    if (clouds) getTexture('img/clouds.webp').then(t => { clouds.material.map = t; clouds.material.needsUpdate = true; cshadow.material.map = t; cshadow.material.needsUpdate = true; clouds.visible = cshadow.visible = true; }).catch(() => {});
    return (loaded = Promise.all([a, b, giantTex && giantTex()]));
  }
  let loaded = null;
  const W_ = {
    kind: 'globe', el: cv, sites: cfg.sites || GLOBE_SITES, cv,
    resize(w, h) { W = w; H = h; PR = cfg.capPR || Math.min(devicePixelRatio || 1, W < 600 ? 1.25 : 1.5); const fv = (cfg.fovTall && H > W * 1.05) ? cfg.fovTall : (cfg.fov || 40); camera.fov = fv; KF = 2 * Math.tan(fv * Math.PI / 360); { const tv = H > W * 1.05; PITCH = (cfg.pitchTall != null && tv) ? cfg.pitchTall : (cfg.pitch || 0); if (tv !== tallV) { tallV = tv; aim(); setSun(0.2); if (W_.onLayout) W_.onLayout(tv); } } cv.width = Math.round(W * PR); cv.height = Math.round(H * PR); camera.aspect = W / H; camera.updateProjectionMatrix(); },
    clampC: (x, y) => [clamp(x, cfg.sites ? -0.3 : 0.06, 0.94), clamp(y, cfg.sites ? -0.6 : 0.08, 0.92)],
    view(x, y, zz, t, o) {
      cx = x; cy = y; z = zz; T = t;
      setSun(0.2 + 0.045 * Math.sin(t * 0.017));
      const tgt = pt(cx, cy), N = tgt.clone(), upT = up0.clone().addScaledVector(N, -up0.dot(N)).normalize();
      const alt = ALT * BASEZ / z, tilt = TILT * sstep(0.04, 0.5, alt) + 0.05;
      const dir = N.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(upT, -Math.sin(tilt));
      dir.applyAxisAngle(N, (RMQ.matches ? 0 : DRIFT * Math.sin(t * 0.045)) + (o.mx - 0.5) * SWAY);   // slow orbital drift + the pointer
      dir.applyAxisAngle(new THREE.Vector3().crossVectors(N, upT).normalize(), (o.my - 0.5) * SWAY * 0.42 + (o.scroll || 0) * 0.07);   // scrolling tips the camera
      camPos.copy(tgt).addScaledVector(dir, alt);
      camera.position.copy(camPos); camera.up.copy(upT); camera.lookAt(tgt); if (PITCH) camera.rotateX(PITCH + (o.pitch || 0)); if (o.roll) camera.rotateZ(o.roll);
      // a little shake moves the camera, not the picture
      if (o.shx || o.shy) camera.position.addScaledVector(e, o.shx * 0.0004 * alt).addScaledVector(upT, o.shy * 0.0004 * alt);
      camera.updateMatrixWorld(); camera.getWorldDirection(camFwd); sun.position.copy(sunDir).multiplyScalar(10);
      if (cfg.sunDisc) { sunSpr.position.copy(camPos).addScaledVector(cfg.sunAt ? sunVis : sunDir, 300); sunSpr.userData.disc.scale.setScalar(300 * (cfg.sunDisc.size || 0.2)); }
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
      PRB.hid = hid; PRB.bg = bg; PRB.lit = ps > 0 ? 1 : sstep(0.985, 1.04, perp); PRB.sc = hg(_d.dot(sunSeen)); PRB.ppr = H / (KF * dist); PRB.dist = dist;
      return PRB;
    },
    // how brightly a grain floating just in front of the lens, at this pixel, scatters sunlight toward us
    scatter(x, y) { _d.set(x / W * 2 - 1, 1 - y / H * 2, 0.5).unproject(camera).sub(camPos).normalize(); return hg(_d.dot(sunSeen)); },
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
    start, skyDir, cam0, giant, sunVis, shineDir, isTall: () => tallV, baseBasis() { const c0 = camera.clone(); c0.position.copy(cam0); c0.up.copy(limb.up); c0.lookAt(limb.tgt); if (PITCH) c0.rotateX(PITCH); c0.updateMatrixWorld(true); const rt = new THREE.Vector3(), up = new THREE.Vector3(), fw = new THREE.Vector3(); c0.matrixWorld.extractBasis(rt, up, fw); return { pos: cam0.clone(), rt, up, fw: fw.negate() }; }, probeSky(d) { return this.probeV(_p.copy(camPos).addScaledVector(d, 150)); }, setPatch: p => { setPatch(p); aim(); setSun(0.2); }
  };
  return W_;
}

// ---------- features ----------
// Each feature: { layer, draw(F) } where F = { T, dt, x: fx ctx, g: fg ctx, W, H, world, mx, my, sweep }.

function industry(C) {
  const R = rng(77), w = C.world, K = C.byK;
  const L = K('LOGO'), D = K('3D'), B = K('BRAND'), Wb = K('WEB');
  let rigImg = null; if (!C.cfg.noRigs) loadImg('img/rig.webp').then(i => (rigImg = i));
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
    for (const r of (C.cfg.noRigs ? [] : rigs)) {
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
      if (!C.cfg.depot3d) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { x.fillStyle = cols[(i * 3 + j) % 5]; x.globalAlpha = 0.65 + 0.35 * lt; x.fillRect(q.x - 22 * s + i * 7 * s, q.y - 9 * s + j * 6 * s, 5.5 * s, 4.2 * s); }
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
        const hx = q.x + Math.cos(ang) * l * 0.55, hy = q.y + Math.sin(ang) * l * 0.55, gs = (4 + 8 * (1 - lt)) * (C.cfg.haulGlow ?? 1);
        x.globalAlpha = (0.35 + 0.6 * (1 - lt)) * (C.cfg.haulGlow ? 0.7 : 1); x.drawImage(SPR.warm, hx - gs, hy - gs, gs * 2, gs * 2);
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
      const r = (3 + s * 3.5) * sc * (C.cfg.townScale ?? 1); x.globalAlpha = (0.75 + 0.25 * Math.sin(T * 0.7 + u * 300)) * nt; x.drawImage(SPR.warm, q.x - r, q.y - r, r * 2, r * 2);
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

// ---------- v7: the plumes as Cassini saw them ----------
// From above, over sunlit ice, a plume is nearly invisible: only a thin frost haze, slow glints where fresh frost settles,
// and a pale streak of fallen ice downwind. Seen at the limb against black, with the sun behind, the same grains
// scatter light forward and the fountain shows: faint, fanned and taller than the moon is wide.
function plumes(C) {
  const w = C.world, R = rng(41), vents = [], PS = C.cfg.plumeScale ?? 1, PG = C.cfg.plumeGain ?? 1;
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
          const f = (i + 0.5) / 12, hr = 1.7 * PS * v.size * f * f + 0.04, pr = w.probe(v.u, v.v, hr, hr * 0.12, 0);
          if (pr.hid || pr.x < -200 || pr.x > W + 200 || pr.y < -200 || pr.y > H + 200) continue;
          const a = 3.5 * PG * Math.exp(-hr / (0.6 * PS)) * pr.sc * pr.lit * pr.bg * pulse * kA; if (a < 0.002) continue;
          const r = (0.06 + hr * 0.5) * v.size * pr.ppr; y.globalAlpha = Math.min(0.5, a); y.drawImage(SPR.plume, pr.x - r, pr.y - r, r * 2, r * 2);
        }
        // the jets: narrow at the vent, fanning out, the grains flowing upward
        for (const j of v.jets) {
          const fl = (tt * 0.07 + j.ph) % 1, jw = j.w * (0.7 + 0.3 * Math.sin(tt * 0.5 + j.f));
          for (let i = 0; i < 22; i++) {
            const f = (i + fl) / 22, hr = 0.5 * PS * v.size * f * f + 0.006;
            const pr = w.probe(v.u, v.v, hr, hr * Math.tan(j.a), hr * Math.tan(j.b));
            if (pr.hid || pr.x < -60 || pr.x > W + 60 || pr.y < -60 || pr.y > H + 60) continue;
            const a = 10 * PG * Math.exp(-hr / (0.16 * PS)) * jw * pr.sc * pr.lit * pr.bg * pulse * sstep(0, 0.12, f) * kA; if (a < 0.002) continue;
            const r = Math.max(3.5, (0.0025 + hr * 0.075) * v.size * pr.ppr, PS * v.size * f / 22 * pr.ppr * 0.9); y.globalAlpha = Math.min(0.45, a * 14 / 22); y.drawImage(SPR.plume, pr.x - r, pr.y - r, r * 2, r * 2);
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
  let ns, nl, station = null, tether, lifts = [], ss, sl, gs1, gs2, depot = null, envDone = false, ready = false, scan = null, assignedK = null, diveT0 = -1;
  const TA = C.cfg.tetherAt || [0.72, 0.75, 0.1], A = new V3(), Sp = new V3(), HS = TA[2], ST_R = C.cfg.stationR || 0.028;
  // the landers: where they come from, where they survey (start, bend, end), where they land, and their loop
  // the dragonfly, the outfit's survey ship: it works a slow circuit over the sites and breaks off to whichever tag is pointed at
  const LANDERS = (C.cfg.landers || [{ k: 'dragonfly', loop: [0.5, 0.5, 0.22, 0.2], cyc: 64, off: 9, len: 0.05 }]).map(o => ({ ...o, g: null, trail: [], roll: 0, head: new V3(), dust: -9, Ta: 7, Tw: 7, Td: 9, Tl: 3.5 }));
  // ships that keep station on us rather than on the moon: the runner holding the lane, the visor fighter on our wing, the lander coming alongside
  const FLEET = { runner: { k: 'runner', g: null, len: 0.2, at: C.cfg.runnerAt || [0.62, 0.42, 1.25], atTall: C.cfg.runnerAtTall, yaw: 2.2, pitch: 0.12, roll: -0.18 },
    visor: { k: 'visor', g: null, len: 0.06, at: C.cfg.visorAt || [-0.164, -0.014, 0.4], atTall: C.cfg.visorAtTall, yaw: 0.16, pitch: 0.03, roll: 0.1 },
    lander: { k: 'lander', g: null, len: 0.075, at: C.cfg.landerAt || [0.5, -0.2, 0.36], atTall: C.cfg.landerAtTall, yaw: -0.75, pitch: 0.1, roll: -0.1 } };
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
    // the giant's light reaches the ships and the works on the ice too
    gs1 = new THREE.DirectionalLight(0x9db4d8, C.cfg.giant?.shine ? C.cfg.giant.shine * 0.9 : 0); gs2 = gs1.clone(); ns.add(gs1); ss.add(gs2);
  }
  // where the fleet keeps station depends on the window: a tall pane is narrow, so the ships close up
  function place(tall) { const { pos: cp, rt, up: upv, fw } = w.baseBasis(); for (const S of Object.values(FLEET)) { const a = tall && S.atTall ? S.atTall : S.at; S.p0 = cp.clone().addScaledVector(rt, a[0]).addScaledVector(upv, a[1]).addScaledVector(fw, a[2]); S.basis = [rt, upv, fw]; } }
  // fit a model: centred, nose +Z, given length; its own materials so each ship can fade on its own
  const fit = (gl, len, scene, fix) => {
    const m0 = gl.scene.clone(true), m = new THREE.Group(); m.add(m0); if (fix) m0.rotation.set(fix[0] || 0, fix[1] || 0, fix[2] || 0); m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), s = b.getSize(new V3()); const k = len / Math.max(s.x, s.y, s.z); const c = b.getCenter(new V3());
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
    getShip('gate').then(gl => { station = fit(gl, ST_R * 2, ns); station.position.copy(Sp); station.lookAt(Sp.clone().multiplyScalar(2)); station.visible = true; station.userData.born = -1; fade3(station, 0); }).catch(() => {});
    for (const L of LANDERS) {
      if (!L.loop) { L.D0 = w.pt(...L.from); L.Ds = w.pt(...L.s0); L.Dm = w.pt(...L.s1); L.Ds2 = w.pt(...L.s2); L.DL = w.pt(...L.land); } else L.DL = w.pt(L.loop[0], L.loop[1]);
      getShip(L.k).then(gl => { L.g = fit(gl, L.len || 0.028, ns, C.cfg.noseFix?.[L.k]); L.born = -1; }).catch(() => {});
    }
    // the fleet keeps station in the arrival camera's own frame (right, up, ahead, in moon radii), so it stays put on the glass
    { const { pos: cp, rt, up: upv, fw } = w.baseBasis();
      for (const S of Object.values(FLEET)) { S.p0 = cp.clone().addScaledVector(rt, S.at[0]).addScaledVector(upv, S.at[1]).addScaledVector(fw, S.at[2]); S.basis = [rt.clone(), upv.clone(), fw.clone()]; } }
    place(w.isTall()); w.onLayout = place;
    const bring = S => { if (S.asked) return; S.asked = 1; getShip(S.k).then(gl => { S.g = fit(gl, S.len, ss, C.cfg.noseFix?.[S.k]); S.born = -1; }).catch(() => {}); };
    bring(FLEET.runner); bring(FLEET.visor); C.loadLander = () => bring(FLEET.lander); if (C.wantLander) bring(FLEET.lander);
    scan = makeScan(C, w, ns);
    if (C.cfg.depot3d) buildDepot();
  }
  // the supply depot, after its painting: the round pad with the hauler down on its legs, the lattice crane, the stacked cells
  function buildDepot() {
    const B = C.byK('BRAND'); if (!B) return;
    const g = new THREE.Group(), M = (c, r = 0.8, m = 0.2, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, flatShading: true, ...(e ? { emissive: e, emissiveIntensity: 2 } : {}) });
    const hull = M(0x8d877a), dark = M(0x34383e), cellM = M(0xc2beb0, 0.6, 0.3), band = M(0x6c5a40), steel = M(0x9a8a62, 0.6, 0.5), pad = M(0x4f5a68, 0.95, 0), lamp = M(0xffe2a0, 0.4, 0, 0xffc060);
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    const Bx = THREE.BoxGeometry, Cy = THREE.CylinderGeometry;
    add(new Cy(1.55, 1.68, 0.1, 24), pad, -0.75, 0.05, 0); add(new Cy(1.2, 1.2, 0.012, 24), dark, -0.75, 0.106, 0);            // the pad, its landing ring
    // the hauler: a blunt hull on four legs, cab forward, engine pods aft
    add(new Bx(1.25, 0.46, 0.78), hull, -0.8, 0.62, 0); add(new Bx(0.5, 0.34, 0.6), hull, -1.6, 0.58, 0, 0, 0, 0.12); add(new Bx(0.3, 0.12, 0.5), dark, -1.72, 0.7, 0, 0, 0, 0.12);
    for (const z of [-0.5, 0.5]) { add(new Cy(0.2, 0.24, 0.7, 8), hull, -0.3, 0.66, z, 0, 0, Math.PI / 2); add(new Cy(0.15, 0.15, 0.06, 8), dark, 0.07, 0.66, z, 0, 0, Math.PI / 2); }
    for (const [x, z] of [[-1.25, -0.42], [-1.25, 0.42], [-0.4, -0.5], [-0.4, 0.5]]) { add(new Bx(0.07, 0.42, 0.07), dark, x, 0.3, z, z > 0 ? 0.35 : -0.35, 0, 0); add(new Bx(0.2, 0.04, 0.2), dark, x, 0.12, z * 1.25); }
    add(new Bx(0.5, 0.05, 0.5), dark, -0.05, 0.3, 0, 0, 0, -0.5);                                                               // its ramp, down
    // the crane: a lattice tower, a long jib and a short counter-jib, a cell on the hook
    const cx = 1.05; for (const [dx, dz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) add(new Bx(0.035, 1.5, 0.035), steel, cx + dx, 0.85, dz);
    for (let i = 0; i < 5; i++) { add(new Bx(0.2, 0.03, 0.03), steel, cx, 0.3 + i * 0.3, 0.09, 0, 0, i % 2 ? 0.7 : -0.7); add(new Bx(0.2, 0.03, 0.03), steel, cx, 0.3 + i * 0.3, -0.09, 0, 0, i % 2 ? -0.7 : 0.7); }
    add(new Bx(1.9, 0.07, 0.1), steel, cx + 0.45, 1.62, 0); add(new Bx(0.3, 0.2, 0.22), dark, cx - 0.55, 1.6, 0); add(new Bx(0.04, 0.3, 0.04), steel, cx, 1.8, 0);
    add(new Bx(1.3, 0.02, 0.02), steel, cx + 0.62, 1.78, 0, 0, 0, -0.23); add(new Bx(0.62, 0.02, 0.02), steel, cx - 0.3, 1.78, 0, 0, 0, 0.5);
    add(new Bx(0.015, 0.62, 0.015), dark, cx + 1.1, 1.28, 0); add(new Cy(0.16, 0.16, 0.5, 8), cellM, cx + 1.1, 0.9, 0, Math.PI / 2, 0, 0);
    // the stacked cells: drums on their sides, banded, three and two, and a second row behind
    const cell = (x, y, z) => { add(new Cy(0.17, 0.17, 0.52, 8), cellM, x, y, z, Math.PI / 2, 0, 0); for (const dz of [-0.17, 0.17]) add(new Cy(0.178, 0.178, 0.04, 8), band, x, y, z + dz, Math.PI / 2, 0, 0); };
    for (const z of [0.1, 0.72]) { for (let i = 0; i < 3; i++) cell(1.75 + i * 0.36, 0.17, z); for (let i = 0; i < 2; i++) cell(1.93 + i * 0.36, 0.47, z); }
    cell(1.5, 0.17, -0.55); cell(1.86, 0.17, -0.55);
    for (const [x, y, z] of [[cx, 1.98, 0], [-2.2, 0.14, 0.5], [0.7, 0.14, 0.9], [2.9, 0.14, 0.4], [-0.75, 0.14, -1.6]]) add(new THREE.SphereGeometry(0.05, 6, 4), lamp, x, y, z);
    const at = w.pt(B.fx + 0.03, B.fy + 0.01), n = at.clone().normalize(), bb = w.baseBasis(), rt = bb.rt.clone().addScaledVector(n, -bb.rt.dot(n)).normalize(), fwd = new V3().crossVectors(rt, n);
    g.matrixAutoUpdate = false; const k = (C.cfg.depotSize || 0.06) / 4.6; g.matrix.makeBasis(rt, n, fwd).scale(new V3(k, k, k)).setPosition(at.multiplyScalar(1.0012)); g.matrixWorldNeedsUpdate = true; ns.add(g); depot = g;
  }
  // where a lander is at local time t of its loop: position (radius = 1 + altitude) and which part of the job it is on
  const SURV_ALT = C.cfg.survAlt ?? 0.05;
  function lander(L, t, out) {
    const { Ta, Tw, Td, Tl } = L;
    if (L.loop) { const a = t / L.cyc * Math.PI * 2, [u0, v0, ru, rv] = L.loop; out.copy(w.pt(u0 + ru * Math.cos(a), v0 + rv * Math.sin(a))).multiplyScalar(1 + SURV_ALT); return ['survey', 0.5]; }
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
      nl.position.copy(w.sunDir).multiplyScalar(4); sl.position.copy(w.sunDir); if (w.shineDir) { gs1.position.copy(w.shineDir); gs2.position.copy(w.shineDir); }
      if (station) { station.rotateZ(rm ? 0 : dt * 0.04); const u = station.userData; if (u.born < 0) u.born = T; if (!u.in) { const k = clamp((T - u.born) / 0.9); fade3(station, k); u.in = k >= 1; } }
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
          if (best) { const side = bt.side; best.taskOn = true; best.taskK = ck; best.H = bt.ctr.clone().addScaledVector(bt.e1, side * bt.R * 1.2).addScaledVector(bt.e2, -bt.R * 0.3).normalize().multiplyScalar(1 + (C.cfg.hoverAlt ?? 0.03)); best.H0 = best.H.clone(); }
        }
        assignedK = ck;
      }
      const beams = [];
      // ---- the landers ----
      const fx = [];   // 2D effects to draw after the 3D pass
      x.save(); x.globalCompositeOperation = 'lighter';
      for (const L of LANDERS) {
        const sh = L.g; if (!sh) continue;
        const t = rm ? (L.loop ? L.cyc * 0.2 : L.Ta + L.Tw * 0.45) : (ST + L.off) % L.cyc, p = tmpA;
        let [ph, k] = lander(L, t, p);
        // engaged by a hover: it swings over to its site and holds there, then eases back into its loop
        L.eng = clamp((L.eng || 0) + (L.taskOn && !rm ? dt / 0.42 : -dt / 1.1), 0, 1);
        const E = L.eng, eE = E * E * (3 - 2 * E);
        L.gone = ph === 'gone';
        if (L.gone) { if (E < 0.005) { sh.visible = false; L.trail.length = 0; L.prevP = null; L.lastP = L.DL.clone().multiplyScalar(1.0016); continue; } p.copy(L.DL).multiplyScalar(1.0016); ph = 'landed'; k = 0; }
        L.lastP = p.clone();
        if (E > 0.0005 && L.H) {
          if (diveK && L.taskOn && diveT0 >= 0) { const bt = scan.beamTarget(L.taskK), q2 = sstep(0.1, 1.5, T - diveT0); if (!C.cfg.hoverAlt) L.H.copy(L.H0).lerp(bt.ctr.clone().multiplyScalar(1.004), q2); }
          const rad = lerp(p.length(), L.H.length(), eE); p.normalize().lerp(tmpE.copy(L.H).normalize(), eE).normalize().multiplyScalar(rad);
          if (E > 0.5) ph = 'scan';
        }
        const p2 = tmpB;
        if (E > 0.0005) { p2.copy(p).add(L.prevP ? tmpE.copy(p).sub(L.prevP) : tmpE.set(0, 0, 0)); if (p2.distanceToSquared(p) < 1e-14) p2.copy(p).add(L.head.lengthSq() ? tmpE.copy(L.head).multiplyScalar(1e-4) : tmpE.set(0, 0, 0)); }
        else lander(L, L.loop || rm ? t + 0.05 : Math.min(t + 0.05, L.Ta + L.Tw + L.Td - 0.001), p2);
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
        a = Math.max(a, E); if (L.born < 0) L.born = T; if (L.born != null) a *= clamp((T - L.born) / 0.9);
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
      const PR = C.cfg.capPR || Math.min(devicePixelRatio || 1, 1.5); r.setPixelRatio(PR); const sz = r.getSize(new THREE.Vector2()); if (sz.x !== W || sz.y !== H) r.setSize(W, H, false);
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
      // ---- the fleet on station: drawn last, nearest the glass ----
      { let any = false; F.fleet = F.fleet || {};
        for (const [name, S] of Object.entries(FLEET)) {
          const sh = S.g, st = F.ships?.[name] || { a: name === 'lander' ? 0 : 1, dx: 0, dy: 0, dz: 0 }; if (!sh) continue;
          sh.visible = st.a > 0.003; if (!sh.visible) { F.fleet[name] = null; continue; } any = true;
          const [rt, upv, fw] = S.basis, bob = rm ? 0 : 1, ph = name.length;
          const p = tmpA.copy(S.p0).addScaledVector(rt, (st.dx || 0) + bob * 0.004 * Math.sin(T * 0.31 + ph)).addScaledVector(upv, (st.dy || 0) + bob * 0.005 * Math.sin(T * 0.23 + ph * 2)).addScaledVector(fw, st.dz || 0);
          sh.position.copy(p); sh.up.copy(upv); sh.lookAt(tmpB.copy(p).addScaledVector(fw, Math.cos(S.yaw)).addScaledVector(rt, Math.sin(S.yaw)).addScaledVector(upv, S.pitch)); sh.rotateZ(S.roll + (st.roll || 0) + bob * 0.02 * Math.sin(T * 0.4 + ph));
          if (S.born < 0) S.born = T; fade3(sh, clamp(st.a) * clamp((T - S.born) / 0.9)); const q = w.probeV(p); F.fleet[name] = { x: q.x, y: q.y, r: S.len * q.ppr * 0.5, lit: sunlit(p) };
        }
        if (any) { sl.intensity = 2.6; r.render(ss, w.camera); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(r.domElement, 0, 0, g.canvas.width, g.canvas.height); g.restore();
          // the fighter's and the lander's engines idle; the runner shows nothing: lights off
          for (const name of ['visor', 'lander']) { const S = FLEET[name], sh = S.g, st = F.ships?.[name] || { a: name === 'lander' ? 0 : 1 }; if (!sh || !sh.visible) continue;
            const tq = w.probeV(sh.localToWorld(tmpE.set(0, 0, -sh.userData.len * 0.5))); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, SPR.warm, tq, 0.011 * tq.ppr, st.a * (0.55 + 0.2 * Math.sin(T * 19)) * (name === 'lander' ? 1 : 0.6)); glow(g, SPR.cyan, tq, 0.005 * tq.ppr, st.a * 0.35); g.restore(); } }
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

const FEATURES = { industry, plumes, depth };

// ---------- light on the glass ----------
// The sight is a lamp behind a reticle, thrown onto the inside of the canopy: hairlines of warm light, steady, with a faint
// second reflection from the back face of the pane. It is not a screen, so there are no scanlines and no phosphor trails.
class Glass {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.w = this.h = 1; this.d = 1; this.b = new Map(); this.gain = 1; }
  resize(w, h) { const d = Math.min(devicePixelRatio || 1, 2); this.w = w; this.h = h; this.d = d; this.cv.width = Math.max(1, Math.round(w * d)); this.cv.height = Math.max(1, Math.round(h * d)); this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px'; }
  begin(gain = 1) { this.gain = gain; this.b.clear(); const c = this.c; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); }
  _p(i) { const k = Math.round(clamp(i, 0, 1.6) * 10); let p = this.b.get(k); if (!p) { p = new Path2D(); this.b.set(k, p); } return p; }
  poly(pts, i = 1, closed = false) { if (i <= 0.03 || pts.length < 4) return; const p = this._p(i), d = this.d; p.moveTo(pts[0] * d, pts[1] * d); for (let k = 2; k < pts.length; k += 2) p.lineTo(pts[k] * d, pts[k + 1] * d); if (closed) p.closePath(); }
  line(x1, y1, x2, y2, i = 1) { this.poly([x1, y1, x2, y2], i); }
  circle(x, y, r, i = 1, n = 40, a0 = 0, a1 = Math.PI * 2) { const pts = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r); } this.poly(pts, i); }
  brackets(x, y, w, h, s, i = 1) { this.poly([x, y + s, x, y, x + s, y], i); this.poly([x + w - s, y, x + w, y, x + w, y + s], i); this.poly([x + w, y + h - s, x + w, y + h, x + w - s, y + h], i); this.poly([x + s, y + h, x, y + h, x, y + h - s], i); }
  width(str, h) { return HERSHEY.width(str, h); }
  // Hershey strokes; n = how many characters the beam has drawn so far
  text(str, x, y, h, i = 1, align = 'left', n = 1e9) { if (i <= 0.03) return 0; for (const p of HERSHEY.lines(str, x, y, h, align, n)) this.poly(p.length === 2 ? [p[0], p[1], p[0] + 0.01, p[1]] : p, i); return HERSHEY.width(str, h); }
  end() {
    const c = this.c, d = this.d, g = this.gain; if (g <= 0.01) return;
    c.lineCap = 'round'; c.lineJoin = 'round';
    // a breath of shadow under the light, so a hairline still reads over sunlit ice
    c.globalCompositeOperation = 'source-over';
    for (const [k, p] of this.b) { const I = k / 10 * g; c.strokeStyle = `rgba(4,8,14,${Math.min(0.3, 0.17 * I)})`; c.lineWidth = 7 * d; c.stroke(p); c.strokeStyle = `rgba(4,8,14,${Math.min(0.62, 0.46 * I)})`; c.lineWidth = 3.6 * d; c.stroke(p); }
    c.globalCompositeOperation = 'lighter';
    // the second reflection, a pane's thickness away
    c.save(); c.translate(1.7 * d, 1.3 * d); for (const [k, p] of this.b) { const I = k / 10 * g; c.strokeStyle = `rgba(255,190,120,${0.1 * I})`; c.lineWidth = 1.1 * d; c.stroke(p); } c.restore();
    for (const [k, p] of this.b) {
      const I = k / 10 * g;
      c.strokeStyle = `rgba(255,170,84,${0.1 * I})`; c.lineWidth = 7 * d; c.stroke(p);
      c.strokeStyle = `rgba(255,188,112,${0.36 * I})`; c.lineWidth = 2.8 * d; c.stroke(p);
    }
    // the hairline itself is laid over, not added: over sunlit ice an added line would burn out to nothing
    c.globalCompositeOperation = 'source-over';
    for (const [k, p] of this.b) { const I = k / 10 * g; c.strokeStyle = `rgba(255,${Math.round(206 + 26 * Math.min(1, I))},${Math.round(132 + 60 * Math.min(1, I))},${Math.min(1, 0.95 * I)})`; c.lineWidth = 1.2 * d; c.stroke(p); }
    c.globalCompositeOperation = 'source-over';
  }
}

// ---------- what stands at the sites: the approach beacon and the shield generator (the depot and the relay's ring are the pre-vis's) ----------
function structures(C) {
  const w = C.world, S = w.S || 0.85;
  return { layer: 45, draw(F) {
    const { x, T } = F, rm = RMQ.matches, tt = rm ? 1.3 : T;
    x.save(); x.lineCap = 'round';
    const L = C.byK('LOGO'), D = C.byK('3D');
    if (L) { const q = w.to(L.fx, L.fy), top = w.to(L.fx, L.fy, 0.024 / S); if (q.vis) {
      const k = Math.max(0.6, q.k / 800), nt = 1 - q.lit, hx = top.x, hy = top.y;
      // the tower: a lattice mast on a small pad, its shadow thrown away from the sun
      x.strokeStyle = `rgba(14,20,30,${0.55})`; x.lineWidth = 2.2 * k; x.beginPath(); x.moveTo(q.x - 3 * k, q.y); x.lineTo(hx, hy); x.lineTo(q.x + 3 * k, q.y); x.stroke();
      x.strokeStyle = `rgba(${Math.round(120 + 110 * q.lit)},${Math.round(124 + 100 * q.lit)},${Math.round(130 + 90 * q.lit)},.9)`; x.lineWidth = 1 * k; x.beginPath(); x.moveTo(q.x - 3 * k, q.y); x.lineTo(hx, hy); x.stroke();
      x.fillStyle = 'rgba(20,26,36,.5)'; x.beginPath(); x.ellipse(q.x, q.y + 1.5 * k, 9 * k, 3 * k, 0, 0, 7); x.fill();
      // the lamp turns: two beams sweep round, and it flares each time one crosses us
      x.globalCompositeOperation = 'lighter'; const a = tt * 1.15, fl = Math.pow(Math.abs(Math.cos(a)), 14), R = 46 * k;
      for (const o of [0, Math.PI]) { const c = Math.cos(a + o), sn = Math.sin(a + o), ex = hx + sn * R, ey = hy - c * R * 0.16, g = x.createLinearGradient(hx, hy, ex, ey), al = (0.1 + 0.25 * nt) * (0.5 + 0.5 * Math.abs(sn)); g.addColorStop(0, `rgba(255,236,200,${al})`); g.addColorStop(1, 'rgba(255,236,200,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(hx, hy); x.lineTo(ex - c * 5 * k, ey - 2.4 * k); x.lineTo(ex + c * 5 * k, ey + 2.4 * k); x.closePath(); x.fill(); }
      const r = (5 + 11 * fl) * k; x.globalAlpha = 0.75 + 0.25 * fl; x.drawImage(SPR.warm, hx - r, hy - r, r * 2, r * 2); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    } }
    if (D) { const q = w.to(D.fx, D.fy), top = w.to(D.fx, D.fy, 0.008 / S); if (q.vis) {
      const k = Math.max(0.6, q.k / 800), nt = 1 - q.lit, hh = Math.max(3, q.y - top.y), rw = 8.5 * k;
      // the generator: a low dome over the cell, ringed by pylons; the field it loads breathes over it
      x.fillStyle = 'rgba(16,22,32,.5)'; x.beginPath(); x.ellipse(q.x + 3 * k, q.y + 1.5 * k, rw * 1.5, rw * 0.42, 0, 0, 7); x.fill();
      const g = x.createLinearGradient(q.x - rw, 0, q.x + rw, 0); g.addColorStop(0, `rgba(${Math.round(150 + 90 * q.lit)},${Math.round(160 + 80 * q.lit)},${Math.round(172 + 70 * q.lit)},1)`); g.addColorStop(1, 'rgba(44,54,70,1)'); x.fillStyle = g; x.beginPath(); x.ellipse(q.x, q.y, rw, hh + 1.5 * k, 0, Math.PI, 0); x.closePath(); x.fill();
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283 + 0.4, px = q.x + Math.cos(an) * rw * 1.7, py = q.y + Math.sin(an) * rw * 0.5; x.globalAlpha = 0.5 + 0.4 * nt; x.drawImage(SPR.cyan, px - 2.5 * k, py - 2.5 * k, 5 * k, 5 * k); }
      for (let i = 0; i < 2; i++) { const f = ((tt * 0.22 + i / 2) % 1); x.globalAlpha = 1; x.strokeStyle = `rgba(150,215,255,${0.38 * (1 - f) * (0.5 + 0.5 * nt)})`; x.lineWidth = 1.1 * k; x.beginPath(); x.ellipse(q.x, q.y - hh * (0.2 + f * 1.6), rw * (1.1 + f * 1.3), rw * 0.3 * (1.1 + f * 1.3), 0, 0, 7); x.stroke(); }
      const r = 7 * k; x.globalAlpha = 0.55 + 0.25 * Math.sin(tt * 2.1); x.drawImage(SPR.cyan, q.x - r, q.y - hh - r, r * 2, r * 2); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    } }
    x.restore();
  } };
}

// ---------- the stage: drop-out, the dark second, the sight waking, the runner's sweep, the four tags ----------
// io: what the page lends the stage. frame() the cockpit plate on screen and where the sight may draw; glassAt(x, y) whether
// that point is clear glass; unit() the plate's scale; logged(k) whether a site is in the flight log; on(event, data).
export function mountCanopy(st, cfg, io) {
  const HAS = HAS_GL, rmq = RMQ;
  const mkc = cls => { const c = document.createElement('canvas'); c.className = 'layer ' + cls; return c; };
  const bg = mkc('bgc'); st.appendChild(bg); const bgx = bg.getContext('2d');   // the jump's last streaks, and the stars if there is no WebGL
  const world = HAS ? globeWorld(st, cfg) : null;
  const fxc = mkc('fxc'), fgc = mkc('fgc'), hudCv = mkc('hud'); st.append(fxc, fgc, hudCv);
  if (world) st.insertBefore(world.el, fxc);
  const fxx = fxc.getContext('2d'), fgx = fgc.getContext('2d');
  const flash = document.createElement('div'); flash.className = 'flash'; st.appendChild(flash);
  const P = new Glass(hudCv);
  const SITES = cfg.sites.map((s, i) => ({ ...s, i, tag: 0, ping: -9, hx: 0, hy: 0, lx: 0, ly: 0, dir: 1, up: -1, vis: false, hotT: -9 }));
  const byK = k => SITES.find(s => s.k === k);
  const C = { world, sites: SITES, byK, cfg };
  const feats = [];
  if (world) { for (const f of cfg.features || []) { const r = FEATURES[f](C); (Array.isArray(r) ? r : [r]).forEach(x => feats.push(x)); } feats.push(structures(C)); feats.sort((a, b) => a.layer - b.layer); }

  const T00 = 100;   // the scene's clock always starts here, so the first live frame is the frame the still was taken from
  let W = 1, H = 1, D = 1, T = T00, t0 = 0, held = !!cfg.freeze, heldN = 0, revealT = -1, phase = 'load', wakeT = -1, liveT = -1, leaveT = -1, picked = null, sweepT = -1, sweepDone = false;
  const cam = { cx: 0.5, cy: 0.52, z: BASEZ };
  let mx = 0.5, my = 0.5, smx = 0.5, smy = 0.5, ptr = { x: -99, y: -99, on: false }, hover = null, sel = null, onRunner = false, kbd = null;
  const ships = { runner: { a: 1 }, visor: { a: 1 }, lander: { a: 0, dx: 0, dy: 0, dz: 0, roll: 0 } };
  let fleet = {}, touchMode = false;
  const R0 = rng(11), streaks = Array.from({ length: 170 }, () => ({ a: R0() * Math.PI * 2, r: R0(), l: 0.25 + R0() * 0.75, s: 0.5 + R0() * 1.1, b: 0.4 + R0() * 0.6, c: R0() < 0.25 ? '255,236,214' : '196,218,255' }));
  const stars = Array.from({ length: 260 }, () => [R0(), R0(), 0.2 + R0() ** 3 * 0.7, 0.5 + R0() * 0.7]);
  const emit = (e, d) => { try { io.on && io.on(e, d); } catch (err) { console.error(err); } };

  function resize() {
    const r = st.getBoundingClientRect(); W = Math.max(2, Math.round(r.width)); H = Math.max(2, Math.round(r.height)); D = cfg.capPR || Math.min(devicePixelRatio || 1, W < 600 ? 1.25 : 1.5);
    if (world) world.resize(W, H); P.resize(W, H);
    for (const [c, x] of [[fxc, fxx], [fgc, fgx], [bg, bgx]]) { c.width = Math.round(W * D); c.height = Math.round(H * D); c.style.width = W + 'px'; c.style.height = H + 'px'; x.setTransform(D, 0, 0, D, 0, 0); }
  }
  new ResizeObserver(resize).observe(st); resize();

  // ----- the timeline -----
  const TL = { cut: 0.55, wake: 1.6, sweep: 1.95, sweepDur: 1.6 };
  function drop(opts = {}) {     // out of the jump
    if (phase !== 'load') return;
    if (opts.back || !world) { T = clock = T00; revealT = T; phase = 'orbit'; t0 = T - 9; wakeT = T - 3; liveT = T; sweepDone = true; SITES.forEach(s => { s.tag = T - 2; }); emit('cut', { back: true }); emit('wake', { back: true }); emit('live', { back: true }); return; }
    // straight here, no jump behind us: the still is already on the glass. Draw the same frame under it, then let it go.
    if (opts.direct) { phase = 'drop'; held = true; heldN = 0; T = clock = T00; t0 = T - TL.cut; drop.cut = 1; cam.z = BASEZ; return; }
    phase = 'drop'; t0 = T; emit('drop');
  }
  function skip() { if (phase !== 'drop' || held) return; const u = T - t0; if (u < TL.cut) { t0 = T - TL.cut; return; } t0 = T - 9; if (wakeT < 0) { wakeT = T - 1; emit('wake', { skip: true }); } SITES.forEach(s => { if (!s.tag) s.tag = T; }); sweepDone = true; phase = 'orbit'; liveT = T; emit('live', { skip: true }); }
  function pick(s) { if (phase !== 'orbit' || !s) return; needLander(); phase = 'leave'; leaveT = T; picked = s; hover = sel = null; emit('pick', s); }
  function resume() { if (phase !== 'leave') return; phase = 'orbit'; picked = null; leaveT = -1; ships.lander.a = 0; }

  // ----- tags: where each sits on the glass, and a label side that is clear of the ribs -----
  const U = () => (io.unit ? io.unit() : 1);
  function siteLayout(s) {
    const q = world.to(s.fx, s.fy); s.hx = q.x; s.hy = q.y; s.vis = q.vis; s.lit = q.lit;
    const u = U(), h = Math.max(10.5, 13 * u), b = 10 * u, L1 = 18 * u, w = P.width('\u201c' + s.k + '\u201d', h) + 8;
    const box = (d, up) => { const ex = s.hx + d * (b + L1), ey = s.hy + up * (b + L1); return [Math.min(ex, ex + d * w) - 4, ey - h - 9, Math.max(ex, ex + d * w) + 4, ey + 5]; };
    const hits = r => { for (const o of SITES) { if (o === s || !o.rect) continue; for (const q of [o.rect, [o.hx - o.b - 3, o.hy - o.b - 3, o.hx + o.b + 3, o.hy + o.b + 3]]) if (r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) return true; } return false; };
    const ok = (d, up) => { const ex = s.hx + d * (b + L1), ey = s.hy + up * (b + L1); for (const f of [0, 0.5, 1]) { const x = ex + d * w * f; if (!io.glassAt(x, ey - h - 5) || !io.glassAt(x, ey + 3)) return false; } return !hits(box(d, up)); };
    if (!s.side || !ok(s.dir, s.up)) { const pref = s.pref || [[1, -1], [-1, -1], [1, 1], [-1, 1]]; const c = pref.find(([d, up]) => ok(d, up)) || pref[0]; s.dir = c[0]; s.up = c[1]; s.side = 1; }
    s.rect = box(s.dir, s.up);
    const ex = s.hx + s.dir * (b + L1), ey = s.hy + s.up * (b + L1); s.lx = ex + s.dir * w; s.ly = ey; s.ex = ex; s.ey = ey; s.w = w; s.h = h; s.b = b;
  }
  const STEPS = [3.4, 2.4, 1.6, 1];   // brackets step in from the edges in four frames: it is a machine
  function drawSite(s, alpha) {
    if (!s.tag || alpha <= 0 || !s.vis) return;
    const rm = rmq.matches, age = T - s.tag, hot = s === hover || s === sel || s === picked, I = (hot ? 1.4 : 1) * alpha, x = s.hx, y = s.hy, u = U();
    const rv = rm ? 1 : clamp(age / 0.3), h = s.h * (hot ? 1.12 : 1);
    let b = s.b * (hot ? 1.25 : 1);
    if (hot && !rm) { const k = Math.min(3, Math.floor((T - s.hotT) / 0.05)); b *= STEPS[Math.max(0, k)]; }
    if (s === picked && !rm && Math.floor((T - leaveT) / 0.12) % 2 && T - leaveT < 0.9) return;   // the chosen tag blinks, stepped
    P.brackets(x - b, y - b, 2 * b, 2 * b, Math.max(3, b * 0.42), I); P.line(x - 2.2, y, x + 2.2, y, I); P.line(x, y - 2.2, x, y + 2.2, I);
    const d = s.dir, up = s.up, b0 = s.b * (hot ? 1.25 : 1), label = '\u201c' + s.k + '\u201d', n = rm ? 1e9 : Math.floor(Math.max(0, age - 0.08) * 60);
    P.poly([x + d * b0, y + up * b0, s.ex, s.ey, s.ex + d * s.w * rv, s.ey], I * 0.9);
    P.text(label, d > 0 ? s.ex + 4 : s.ex - 4, s.ey - h - 5, h, I, d > 0 ? 'left' : 'right', n);
    if (io.logged && io.logged(s.k) && rv >= 1) { const tx = d > 0 ? s.ex + s.w + 6 * u : s.ex - s.w - 16 * u, ty = s.ey - h * 0.5 - 5; P.poly([tx, ty, tx + 3.5 * u, ty + 4 * u, tx + 10 * u, ty - 5 * u], I * 0.85); }
    const pg = (T - s.ping) / 0.9; if (pg >= 0 && pg < 1 && !rm) P.circle(x, y, (12 + pg * 30) * u, (1 - pg) * 0.6 * alpha, 36);
  }
  // the sight's own furniture: catalogue block, heading tape, altitude ladder, corner ticks
  function drawSight(on, I0) {
    const fr = io.frame(), u = U(), A = fr.hud, rm = rmq.matches, age = T - wakeT;
    const n = k => (rm ? 1e9 : Math.floor(Math.max(0, age - k) * 70));
    // catalogue number and what the chart said about this world
    const [cx0, cy0] = A.cat, hb = Math.max(15, 20 * u), hs = Math.max(9.5, 11 * u);
    P.text(cfg.cat || 'CRY-001', cx0, cy0, hb, I0, 'left', n(0.05)); P.text(cfg.line || 'ICE MOON \u00b7 4 SITES', cx0, cy0 + hb + 8 * u, hs, I0 * 0.8, 'left', n(0.25));
    P.line(cx0, cy0 - 7 * u, cx0 + 26 * u * on, cy0 - 7 * u, I0 * 0.8);
    // heading tape under the hub: it creeps with the boat's drift
    const [tx, ty, tw] = A.tape, head = (smx - 0.5) * 30 + (rm ? 0 : 6 * Math.sin(T * 0.045)) + 212;
    for (let d = Math.ceil((head - tw / 8) / 2.5) * 2.5; d < head + tw / 8; d += 2.5) { const x = tx + (d - head) * 4 * u, big = Math.abs(d % 10) < 0.01; if (Math.abs(x - tx) > tw / 2 * on) continue; P.line(x, ty, x, ty + (big ? 8 : 4) * u, I0 * (big ? 0.75 : 0.5)); }
    P.poly([tx - 4 * u, ty + 15 * u, tx, ty + 10 * u, tx + 4 * u, ty + 15 * u], I0 * 0.9);
    // altitude ladder down the right of the pane
    const [ax, ay0, ay1] = A.alt, ah = ay1 - ay0, alt = world ? world.alt() : 410, am = (ay0 + ay1) / 2;
    for (let k = 0; k < 12; k++) { const y = ay0 + ((k * ah / 12 + alt * 3 + (rm ? 0 : T * 1.2)) % ah); if (Math.abs(y - am) > ah / 2 * on) continue; P.line(ax, y, ax - (k % 3 ? 4 : 9) * u, y, I0 * 0.5); }
    P.poly([ax - 17 * u, am - 4 * u, ax - 12 * u, am, ax - 17 * u, am + 4 * u], I0 * 0.9);
    P.text(String(Math.round(alt)), ax - 22 * u, am - hs / 2, hs, I0 * 0.85, 'right', n(0.3));
    P.text('KM', ax - 22 * u, am + hs * 0.9, hs * 0.72, I0 * 0.55, 'right', n(0.4));
    // the runner's mark: a small diamond, as on the chart
    const rn = fleet.runner;
    if (rn && io.glassAt(rn.x, rn.y)) { const r = Math.max(rn.r * 0.75, 16 * u), k = onRunner ? 1.25 : 0.6, x = rn.x, y = rn.y; const dx = x + r + 9 * u, dy = y - r * 0.55, s = 4.5 * u; P.poly([dx, dy - s, dx + s, dy, dx, dy + s, dx - s, dy, dx, dy - s], I0 * k); if (onRunner) P.brackets(x - r, y - r * 0.6, 2 * r, 1.2 * r, 5 * u, I0); }
  }

  // ----- the jump's last streaks: they run while the world is still arriving, then collapse to points -----
  function drawStreaks(u) {
    const fr = io.frame(), vx = fr.vp[0], vy = fr.vp[1], Dg = Math.hypot(Math.max(vx, W - vx), Math.max(vy, H - vy)), rm = rmq.matches, x = bgx;
    const col = phase === 'load' ? 1 : 1 - clamp(u / TL.cut), e = col * col;
    x.lineCap = 'round'; x.globalCompositeOperation = 'lighter';
    for (const s of streaks) {
      const f = rm ? s.r : (s.r + T * 0.9 * s.s) % 1, r = (0.04 + f * f * 1.02) * Dg, L = Math.max(1.2, s.l * (0.08 + f * 0.6) * Dg * e), c = Math.cos(s.a), sn = Math.sin(s.a);
      x.strokeStyle = `rgba(${s.c},${(0.16 + 0.6 * f) * s.b})`; x.lineWidth = 0.7 + 1.5 * f; x.beginPath(); x.moveTo(vx + c * r, vy + sn * r); x.lineTo(vx + c * (r + L), vy + sn * (r + L)); x.stroke();
    }
    const g = x.createRadialGradient(vx, vy, 0, vx, vy, Dg * 0.5); g.addColorStop(0, `rgba(210,228,255,${0.32 * (0.4 + 0.6 * e)})`); g.addColorStop(1, 'rgba(210,228,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
  }
  function drawStars() { const x = bgx; for (const [u, v, a, r] of stars) { x.globalAlpha = a; x.fillStyle = '#fff'; x.beginPath(); x.arc(u * W, v * H, r, 0, 6.3); x.fill(); } x.globalAlpha = 1; }

  // ----- the runner's scanner: one pass of pale light across the ice; each site answers as it is crossed -----
  function drawSweep(su) {
    const uL = lerp(cfg.sweep?.[0] ?? -0.35, cfg.sweep?.[1] ?? 1.3, su), x = fxx, pts = [];
    for (let i = 0; i <= 40; i++) { const q = world.to(uL, -0.9 + i * 0.06); if (q.vis) pts.push(q); }
    if (pts.length > 2) {
      x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round'; x.lineJoin = 'round';
      const a = sstep(0, 0.08, su) * (1 - sstep(0.9, 1, su)), rn = fleet.runner;
      for (const [lw, al] of [[22, 0.04], [7, 0.13], [1.6, 0.8]]) { x.strokeStyle = `rgba(255,238,222,${al * a})`; x.lineWidth = lw; x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y))); x.stroke(); }
      if (rn) { const g = x.createLinearGradient(rn.x, rn.y, pts[pts.length >> 1].x, pts[pts.length >> 1].y); g.addColorStop(0, `rgba(255,238,222,${0.3 * a})`); g.addColorStop(1, `rgba(255,238,222,${0.03 * a})`); x.fillStyle = g; x.beginPath(); x.moveTo(rn.x, rn.y); x.lineTo(pts[0].x, pts[0].y); x.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y); x.closePath(); x.fill(); }
      x.restore();
    }
    for (const s of SITES) if (!s.tag && s.fx <= uL) { s.tag = T; s.ping = T; emit('tag', s); }
  }

  function frame(now, dt) {
    T = now; smx += (mx - smx) * Math.min(1, dt * 2.5); smy += (my - smy) * Math.min(1, dt * 2.5);
    const u = T - t0, rm = rmq.matches;
    bgx.clearRect(0, 0, W, H);
    let worldOp = 0, blur = 0, fl = 0, shx = 0, shy = 0, pitch = 0, roll = 0;
    if (!world) { drawStars(); }
    if (phase === 'load') { if (world && !cfg.still) drawStreaks(0); }
    else if (phase === 'drop') {
      if (revealT >= 0 || held) {   // no jump: no flash, no jolt; the instruments wake and the runner sweeps
        worldOp = 1; cam.z = BASEZ;
        if (held && !cfg.freeze && ++heldN > 2) { held = false; revealT = T; emit('cut', { direct: true }); }
      } else if (u < TL.cut) { if (!rm) drawStreaks(u); fl = sstep(TL.cut - 0.16, TL.cut, u) * 0.95; }
      else {
        if (!drop.cut) { drop.cut = 1; emit('cut', {}); }
        const k = u - TL.cut; worldOp = 1; fl = 0.95 * (1 - out(k / 0.75));
        if (!rm) { cam.z = BASEZ + 0.55 * (1 - out(k / 1.5)); blur = 5 * (1 - out(k / 0.5));
          // the jolt: the boat pitches and rings, then settles
          const j = Math.exp(-k * 3.2); pitch = 0.05 * j * Math.cos(k * 15); roll = 0.018 * j * Math.sin(k * 11 + 1); shx = 60 * j * Math.sin(k * 41); shy = 60 * j * Math.cos(k * 33); }
      }
      if (!held && u >= TL.cut) {
        if (wakeT < 0 && u >= TL.wake) { wakeT = T; emit('wake', {}); }
        if (u >= TL.sweep && sweepT < 0) { sweepT = T; emit('sweep', {}); if (rm) { SITES.forEach(s => { if (!s.tag) { s.tag = T; emit('tag', s); } }); sweepDone = true; } }
        if (sweepDone || (sweepT > 0 && T - sweepT > TL.sweepDur + 0.1)) { sweepDone = true; SITES.forEach(s => { if (!s.tag) s.tag = T; }); phase = 'orbit'; liveT = T; cam.z = BASEZ; emit('live', {}); }
      }
    } else { worldOp = 1; cam.z += (BASEZ - cam.z) * Math.min(1, dt * 3); }

    if (world) {
      const live = phase === 'orbit';
      const VT = T - T00, sw = revealT >= 0 ? sstep(0.9, 3.2, T - revealT) : held ? 0 : 1, lv = live || revealT >= 0 || held ? 1 : 0.4;   // drift and the pointer ease in after the still has gone
      const dx = rm ? 0 : 0.004 * Math.sin(VT * 0.11) * lv, dy = rm ? 0 : 0.003 * (Math.sin(VT * 0.083 + 1) * lv - Math.sin(1) * (1 - sw));
      world.view(cam.cx + dx, cam.cy + dy, cam.z, VT, { op: worldOp, blur, shx, shy, mx: rm ? 0.5 : 0.5 + (smx - 0.5) * sw, my: rm ? 0.5 : 0.5 + (smy - 0.5) * sw, scroll: 0, pitch, roll });
      if (worldOp > 0.01) world.render();
    }
    flash.style.opacity = fl;

    // ----- the lander comes alongside once a site is picked -----
    if (phase === 'leave') { const k = T - leaveT, e = rm ? 1 : out(k / 1.5); ships.lander.a = clamp(k / 0.35); ships.lander.dy = -0.42 * (1 - e); ships.lander.dx = 0.22 * (1 - e); ships.lander.roll = 0.35 * (1 - e); if (k > (rm ? 1.1 : 2.3) && !frame.sent) { frame.sent = 1; emit('land', picked); } }
    else frame.sent = 0;

    // ----- the world's life -----
    fxx.clearRect(0, 0, W, H); fgx.clearRect(0, 0, W, H); fxc.style.opacity = fgc.style.opacity = worldOp;
    if (world && worldOp > 0.01) {
      const want = phase === 'orbit' ? (hover || sel || kbd) : null;
      const F = { T, dt, x: fxx, g: fgx, W, H, mx: smx, my: smy, sweep: null, phase: 'orbit', scroll: 0, stageT: T - t0, want: want ? want.k : null, diveK: phase === 'leave' && picked ? picked.k : null, ships, fleet };
      for (const f of feats) f.draw(F);
      fleet = F.fleet || fleet;
      if (sweepT > 0 && !sweepDone && !rm) drawSweep(clamp((T - sweepT) / TL.sweepDur));
    }

    // ----- light on the glass -----
    const wk = wakeT < 0 ? 0 : T - wakeT, FL = [0, 0.7, 0.12, 0.9, 0.4, 1], gain = wakeT < 0 ? 0 : rm || wk > 0.42 ? 0.96 + 0.04 * Math.sin(T * 7.3) * Math.sin(T * 1.9) : FL[Math.min(5, Math.floor(wk / 0.07))];
    P.begin(gain * (phase === 'leave' ? 1 - 0.5 * sstep(1.2, 2.2, T - leaveT) : 1));
    if (wakeT >= 0) {
      const on = rm ? 1 : out((wk - 0.1) / 0.7);
      if (io.frame().hud) drawSight(on, 0.8);
      if (world) { for (const s of SITES) siteLayout(s); const act = hover || sel || kbd || picked; for (const s of SITES) drawSite(s, act && s !== act ? 0.55 : 1); }
      // the pointer, while it is over glass: a hairline cross
      if (ptr.on && io.ownCursor && io.glassAt(ptr.x, ptr.y) && phase !== 'leave') { const x = ptr.x, y = ptr.y, k = hover || onRunner ? 1.2 : 0.85, a = 4, b = hover ? 9 : 12; P.line(x - b, y, x - a, y, k); P.line(x + a, y, x + b, y, k); P.line(x, y - b, x, y - a, k); P.line(x, y + a, x, y + b, k); }
    }
    P.end();
  }

  // ----- pointing and choosing -----
  function hit(x, y) { let best = null, bd = 1e9; for (const s of SITES) { if (!s.tag || !s.vis) continue; const lx0 = Math.min(s.ex, s.lx), lx1 = Math.max(s.ex, s.lx), dxl = Math.max(lx0 - x, 0, x - lx1), dyl = Math.max(s.ey - s.h - 8 - y, 0, y - s.ey - 4); const d = Math.min(Math.hypot(x - s.hx, y - s.hy) - 6, Math.hypot(dxl, dyl)); if (d < 24 && d < bd) { bd = d; best = s; } } return best; }
  const pos = e => { const r = st.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const needLander = () => { C.wantLander = 1; C.loadLander && C.loadLander(); };
  function setHover(h, src) { if (h === hover) return; if (h) needLander(); hover = h; if (h) h.hotT = T; st.dataset.hot = h ? h.k : ''; st.style.cursor = h && !io.ownCursor ? 'pointer' : ''; emit('hover', h ? { site: h, src } : null); }
  function move(e) {
    const [x, y] = pos(e); mx = e.clientX / innerWidth; my = e.clientY / innerHeight; ptr = { x, y, on: true };
    if (phase !== 'orbit' && !(phase === 'drop' && wakeT > 0)) { setHover(null); return; }
    const glass = io.glassAt(x, y), h = glass ? hit(x, y) : null; setHover(h, 'pointer');
    const rn = fleet.runner, nr = !h && glass && rn && Math.abs(x - rn.x) < Math.max(rn.r, 26) && Math.abs(y - rn.y) < Math.max(rn.r * 0.6, 20);
    if (nr !== onRunner) { onRunner = !!nr; emit('runner', onRunner); }
  }
  st.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') move(e); });
  st.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; ptr.on = false; mx = my = 0.5; setHover(null); if (onRunner) { onRunner = false; emit('runner', false); } });
  st.addEventListener('pointerup', e => {
    touchMode = e.pointerType !== 'mouse'; const [x, y] = pos(e);
    if (phase === 'drop') { skip(); return; }
    if (phase !== 'orbit' || !io.glassAt(x, y)) return;
    const h = hit(x, y);
    if (!touchMode) { if (h) pick(h); return; }
    // touch: one tap locks a tag (the dragonfly comes over), a second commits
    if (!h) { if (sel) { sel = null; emit('hover', null); } return; }
    if (sel === h) pick(h); else { sel = h; needLander(); h.hotT = T; emit('hover', { site: h, src: 'touch' }); }
  });
  let last = performance.now(), raf = 0, vis = true;
  let clock = T00; const SLOW = cfg.slow || 1;   // a slowed clock, for looking at the drop-out frame by frame
  const tick = now => { const real = Math.min(0.25, (now - last) / 1000) / SLOW, dt = held ? 0 : Math.min(0.05, real); last = now; if (!held) clock += real; if (vis) { try { frame(clock, dt); } catch (err) { if (!tick.err) { tick.err = 1; console.error(err); } } } raf = requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', () => { vis = !document.hidden; last = performance.now(); });
  raf = requestAnimationFrame(tick);
  // only the moon has to be here to drop out; the fleet's models are asked for at the cut and fade in on station
  const ready = world ? Promise.resolve(world.start()) : Promise.resolve();
  return { ready, gl: !!world, drop, skip, pick: k => pick(byK(k)), resume, phase: () => phase, world,
    // what is outside the glass right now, as one picture (how the stills are taken)
    snap() { const c = document.createElement('canvas'); c.width = world.cv.width; c.height = world.cv.height; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); for (const l of [world.cv, fxc, fgc]) x.drawImage(l, 0, 0, c.width, c.height); return c.toDataURL('image/png'); },
    focus(k) { kbd = k ? byK(k) : null; if (kbd) { kbd.hotT = T; emit('hover', { site: kbd, src: 'keys' }); } else emit('hover', null); },
    sites: () => SITES.map(s => ({ k: s.k, x: s.hx, y: s.hy, lx: (s.ex + s.lx) / 2, ly: s.ey - s.h / 2, vis: s.vis, tag: !!s.tag })), fleet: () => fleet };
}
