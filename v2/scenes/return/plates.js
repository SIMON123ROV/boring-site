/* Option 1 as matte paintings + a model shot, done 2.5D.
   Each plate is an AI painting of the moon (FLORA, Nano Banana) with a depth map (Depth Anything V2), rebuilt as a
   displaced mesh in camera space so small camera moves give real parallax. The real lander GLB flies in front of it,
   lit per plate, with its shadow caught on the ground plates. The plates are kept alive with drifting haze, grains,
   a plume, glints, twinkling settlement lights and landing-light pools; one grade, grain and halation tie it together. */
import * as THREE from 'three';

const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const PF = 45 * Math.PI / 180, PA = 16 / 9, TY = Math.tan(PF / 2), TX = TY * PA;

// per plate: near and far distance for the depth map, where the sun is (camera space, toward the sun), the ambient,
// which way is up in the world (camera space), and its living details
const PLATES = [
  { n: 1, N: 6, F: 70, sun: [-0.6, 0.55, -0.6], sky: 0x2a3550, gnd: 0xb8c6d6, amb: 0.7, up: [0, 0.9, 0.42], glint: 1 },
  { n: 2, lift: 1.4, N: 18, F: 90, sun: [-0.45, 0.25, -1], sky: 0x0c1018, gnd: 0x8090a4, amb: 0.35, up: [0, 0.97, 0.22], glint: 0.6 },
  { n: 3, N: 30, F: 95, sun: [-0.7, 0.45, -0.4], sky: 0x141a28, gnd: 0x7c8a9c, amb: 0.4, up: [0, 0.95, 0.3], glint: 0.4, lights: [0.707, 0.727, 0.09] },
  { n: 4, lift: 1.5, N: 8, F: 70, sun: [-0.45, 0.3, -1], sky: 0x1c2436, gnd: 0xc4d0dc, amb: 0.65, up: [0, 0.93, 0.36], glint: 0.8, plume: [0.243, 0.34] },
  { n: 5, lift: 1.6, N: 2.6, F: 70, sun: [-0.75, 0.45, -0.7], sky: 0x141a26, gnd: 0xc0ccd8, amb: 0.6, up: [0, 1, 0.05], glint: 1.2, ground: 1 },
  { n: 6, N: 3, F: 34, sun: [-0.6, 0.5, -0.55], sky: 0x1c2434, gnd: 0xd0dae4, amb: 0.75, up: [0, 0.88, 0.47], glint: 1.2, ground: 1 },
  { n: 7, N: 10, F: 12.5, sun: [-0.6, 0.5, 0.3], sky: 0x303a4a, gnd: 0xd8e0ea, amb: 0.8, up: [0, 0, 1], glint: 0.8 },
  { n: 8, lift: 1.4, N: 14, F: 90, sun: [-0.5, 0.55, -1], sky: 0x0c1018, gnd: 0x8090a4, amb: 0.35, up: [0, -0.95, 0.3], glint: 0.6 },
  { n: 9, lift: 1.3, N: 9, F: 80, sun: [-0.35, 0.5, -1], sky: 0x1c2436, gnd: 0xc4d0dc, amb: 0.6, up: [0, 1, -0.15], glint: 0.6, plume: [0.215, 0.82] },
  { n: 10, lift: 1.5, N: 2.5, F: 60, sun: [-0.7, 0.45, -0.7], sky: 0x141a26, gnd: 0xc0ccd8, amb: 0.6, up: [0, 1, 0.05], glint: 1.2, ground: 1 }
];

/* ---------- shaders ---------- */
const NOISE = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
  'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}' +
  'float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p*=2.03;a*=.5;}return s;}';
const plateMat = (tex) => new THREE.ShaderMaterial({
  uniforms: { map: { value: tex }, t: { value: 0 }, glint: { value: 1 }, lights: { value: new THREE.Vector3(0, 0, 0) }, pool: { value: new THREE.Vector4(0, 0, 0, 0) }, fade: { value: 1 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D map;uniform float t,glint,fade;uniform vec3 lights;uniform vec4 pool;varying vec2 vUv;' + NOISE +
    'void main(){vec3 c=texture2D(map,vUv).rgb;float l=dot(c,vec3(.3,.59,.11));' +
    // glints: rare sparkles on bright ice that come and go
    'vec2 g=floor(vUv*vec2(900.,506.));float s=step(.9965,h21(g+floor(t*2.5+h21(g)*7.)));c+=vec3(1.,.98,.95)*s*smoothstep(.55,.85,l)*glint*1.6;' +
    // a slow specular shimmer across the ice
    'c*=1.+.05*glint*smoothstep(.5,.9,l)*(fbm(vUv*8.+vec2(t*.05,0.))-.5);' +
    // settlement lights twinkle
    'if(lights.z>0.){float d=distance(vec2(vUv.x,1.-vUv.y)*vec2(1.78,1.),lights.xy*vec2(1.78,1.));float w=smoothstep(lights.z,0.,d)*step(.05,c.r-c.b)*smoothstep(.04,.2,l);c*=1.+w*(1.6*vn(vUv*600.+t*4.)-.6);}' +
    // a landing-light pool on the ground
    'if(pool.w>0.){vec2 d=(vec2(vUv.x,1.-vUv.y)-pool.xy)/vec2(pool.z,pool.z*.45);c+=vec3(1.,.92,.8)*pool.w*exp(-dot(d,d)*2.)*(.6+l);}' +
    'gl_FragColor=vec4(c*fade,1.);}'
});
const hazeMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false,
  uniforms: { t: { value: 0 }, a: { value: 0 }, sc: { value: 3 }, col: { value: new THREE.Color(0xdce6f0) }, dir: { value: new THREE.Vector2(0.03, 0.01) } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform float t,a,sc;uniform vec3 col;uniform vec2 dir;varying vec2 vUv;' + NOISE +
    'void main(){vec2 p=vUv*vec2(sc*1.78,sc)+dir*t;float n=fbm(p+fbm(p*.6-t*.04)*1.5);float m=smoothstep(.35,.85,n)*a*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.6,vUv.y);gl_FragColor=vec4(col,m);}'
});
const postMat = () => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
  uniforms: { tS: { value: null }, t: { value: 0 }, px: { value: new THREE.Vector2(1, 1) }, heat: { value: new THREE.Vector3(0, 0, 0) }, fade: { value: 1 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: 'uniform sampler2D tS;uniform float t,fade;uniform vec2 px;uniform vec3 heat;varying vec2 vUv;' + NOISE +
    'vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}' +
    'void main(){vec2 uv=vUv;' +
    // heat shimmer under a burn
    'if(heat.z>0.){vec2 d=(uv-heat.xy)*vec2(px.y/px.x,1.);float k=heat.z*exp(-dot(d,d)*90.)*step(0.,heat.xy.y-uv.y+.03);uv+=k*.006*vec2(vn(uv*60.+t*9.)-.5,vn(uv*60.-t*11.+7.)-.5);}' +
    'vec3 c=texture2D(tS,uv).rgb;' +
    // halation: the brightest parts bleed a little warm light around them
    'vec3 h=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*.5236;vec2 o=vec2(cos(a),sin(a))*px*6.;vec3 s=texture2D(tS,uv+o).rgb+texture2D(tS,uv+o*2.4).rgb;h+=max(s-1.6,0.);}' +
    'c+=h*vec3(1.,.55,.35)*.035;' +
    // one grade: filmic curve, cool shadows, a touch of warmth in the highlights, vignette, grain
    'c=aces(c*1.05);c=pow(c,vec3(1./2.2));c=mix(c,c*vec3(.94,.98,1.06),1.-smoothstep(.1,.5,dot(c,vec3(.33))));c*=vec3(1.02,1.,.98);' +
    'float v=smoothstep(1.25,.45,length((vUv-.5)*vec2(1.,.8)));c*=.82+.18*v;' +
    'c+=(h21(vUv*px.yx*.97+fract(t*13.))-.5)*.045;' +
    'gl_FragColor=vec4(c*fade,1.);}'
});

/* ---------- sprites and particles ---------- */
const radial = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, s]) => g.addColorStop(o, s)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const TEX = {};
const sprite = (tex, col) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.visible = false; return s; };
class Particles {
  constructor(n, tex, size, blend = THREE.AdditiveBlending) {
    this.n = n; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    this.o = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, size, sizeAttenuation: true, vertexColors: true, transparent: true, blending: blend, depthWrite: false }));
    this.o.frustumCulled = false; this.o.visible = false; this.g = g; this.R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  }
  commit() { this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true; }
}

/* ---------- the plate world ---------- */
const P = { ready: false };
async function loadImg(src) { return new Promise(r => { const i = new Image(); i.decoding = 'async'; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }
function plateGeo(depthImg, pl) {
  const nx = 176, ny = 99, cv = document.createElement('canvas'); cv.width = 256; cv.height = 144; const x = cv.getContext('2d'); x.drawImage(depthImg, 0, 0, 256, 144);
  const D = x.getImageData(0, 0, 256, 144).data, at = (u, v) => { const X = clamp(Math.round(u * 255), 0, 255), Y = clamp(Math.round(v * 143), 0, 143); return D[(Y * 256 + X) * 4] / 255; };
  const a = 1 / pl.F, b = 1 / pl.N - 1 / pl.F, g = new THREE.PlaneGeometry(1, 1, nx, ny), pos = g.attributes.position, uv = g.attributes.uv;
  pl.z = (u, v) => { const d = at(u, v); return d < 0.04 ? pl.F * 1.6 : 1 / (a + b * d); };
  for (let i = 0; i < pos.count; i++) { const u = uv.getX(i), v = 1 - uv.getY(i), z = pl.z(u, v); pos.setXYZ(i, (2 * u - 1) * TX * z, (1 - 2 * v) * TY * z, -z); }
  g.computeVertexNormals(); return g;
}
// a point on the painted surface at screen position u, v of the plate (top-left origin)
const surf = (pl, u, v, lift = 0) => { const z = pl.z(u, v); return new V3((2 * u - 1) * TX * z, (1 - 2 * v) * TY * z, -z); };

export async function initPlates(r, shipGl) {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0);
  TEX.glow = radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]);
  TEX.soft = radial([[0, 'rgba(255,255,255,.55)'], [0.5, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']]);
  const sun = new THREE.DirectionalLight(0xfff1de, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 40 }); sc.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x2a3550, 0xb8c6d6, 0.7); sc.add(hemi);
  const fill = new THREE.DirectionalLight(0xdfe8f4, 0.7); fill.position.set(0.3, 0.4, 1); sc.add(fill); P.fill = fill;   // bounce off the ice, from the camera side
  const burnL = new THREE.PointLight(0xbfe0ff, 0, 6, 2); sc.add(burnL);
  const imgs = await Promise.all(PLATES.flatMap(p => [loadImg(`plates/p${p.n}.webp`), loadImg(`plates/d${p.n}.png`)]));   // ten plates
  PLATES.forEach((pl, i) => {
    const tex = new THREE.Texture(imgs[i * 2]); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
    const geo = plateGeo(imgs[i * 2 + 1], pl);
    pl.mesh = new THREE.Mesh(geo, plateMat(tex)); pl.mesh.visible = false; pl.mesh.renderOrder = 0; sc.add(pl.mesh);
    if (pl.ground) { pl.shadow = new THREE.Mesh(geo, new THREE.ShadowMaterial({ opacity: 0.55, depthWrite: false })); pl.shadow.receiveShadow = true; pl.shadow.visible = false; pl.shadow.renderOrder = 1; sc.add(pl.shadow); }
    pl.upV = new V3(...pl.up).normalize(); pl.sunV = new V3(...pl.sun).normalize();
  });
  // the lander: the same courier GLB as Arrival A, one unit long
  const ship = new THREE.Group(); let gear = null;
  if (shipGl) { const m = shipGl.scene, b = new THREE.Box3().setFromObject(m), s = b.getSize(new V3()), k = 1 / Math.max(s.x, s.y, s.z), c = b.getCenter(new V3());
    const box = new THREE.Group(); box.add(m); m.position.sub(c.multiplyScalar(k)); m.scale.multiplyScalar(k);
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); } }); ship.add(box);
    ship.userData.h = s.y * k; P.shipK = k; ship.userData.span = s.z * k;
    // retractable gear: the clips are posed by the timeline (scrub-safe), never left to run on their own
    if (shipGl.animations && shipGl.animations.length) { const mixer = new THREE.AnimationMixer(m), acts = {};
      for (const cl of shipGl.animations) { const a = mixer.clipAction(cl); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; acts[cl.name] = a; }
      // one action per leg (its doors and its leg), so the four legs can come down staggered, front pair first
      const legs = { gear_deploy: [], gear_retract: [] }, order = [1, 2, 3, 4].map(n => { const o = m.getObjectByName(`leg_${n}_mount`) || m.getObjectByName(`leg_${n}`); const q = new V3(); if (o) o.getWorldPosition(q); return { n, z: q.z, x: q.x }; }).sort((a, b) => b.z - a.z || a.x - b.x);
      for (const nm of Object.keys(legs)) { const cl = shipGl.animations.find(c => c.name === nm); if (!cl) continue;
        for (const { n } of order) { const sub = new THREE.AnimationClip(`${nm}_${n}`, cl.duration, cl.tracks.filter(tr => tr.name.startsWith(`door_${n}`) || tr.name.startsWith(`leg_${n}`) && !tr.name.startsWith(`leg_${n}_pad.`) || tr.name.startsWith(`leg_${n}_pad`)));
          const a = mixer.clipAction(sub); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; legs[nm].push(a); } }
      gear = { mixer, acts, legs, order: order.map(o => o.n) }; } }
  ship.renderOrder = 3; sc.add(ship);
  P.gear = gear; P.gearDrop = 0.12;
  if (gear) { setGear({ clip: 'gear_deploy', k: 1 }); ship.updateMatrixWorld(true); P.gearDrop = -new THREE.Box3().setFromObject(ship).min.y; setGear({ clip: 'gear_retract', k: 1 }); }
  // haze sheets at three depths
  const haze = [2.5, 6, 12].map((z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * TX * z * 1.2, 2 * TY * z * 1.2), hazeMat()); m.position.z = -z; m.renderOrder = 4 + i; m.material.uniforms.sc.value = 2 + i; m.visible = false; sc.add(m); return m; });
  // the scan footprint decal: the logo traced on the ice, then the viewer's cream coming up under it
  const dc = document.createElement('canvas'); dc.width = dc.height = 1024; const dtex = new THREE.CanvasTexture(dc); dtex.colorSpace = THREE.SRGBColorSpace;
  const decal = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.MeshBasicMaterial({ map: dtex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); decal.renderOrder = 2; decal.visible = false; sc.add(decal);
  const fx = { burn: sprite(TEX.glow, 0x9fd0ff), core: sprite(TEX.glow, 0xffffff), entry: sprite(TEX.soft, 0xffb27a), lamp: sprite(TEX.glow, 0xfff1dc), rcsA: sprite(TEX.glow, 0xffffff), rcsB: sprite(TEX.glow, 0xffffff), red: sprite(TEX.glow, 0xff3a28), grn: sprite(TEX.glow, 0x3cffaa), hov: sprite(TEX.soft, 0xb8dcff) };
  Object.values(fx).forEach(s => { s.renderOrder = 8; sc.add(s); });
  const grains = [1.6, 4, 9].map((z, i) => { const p = new Particles(70 - i * 15, TEX.glow, 0.012 * z * (1 + i * 0.3)); p.z = z; for (let k = 0; k < p.n; k++) { p.p[k * 3] = (p.R() * 2 - 1) * TX * z; p.p[k * 3 + 1] = (p.R() * 2 - 1) * TY * z; p.p[k * 3 + 2] = -z * (0.8 + p.R() * 0.4); p.life[k] = p.R(); } p.o.renderOrder = 9; sc.add(p.o); return p; });
  const plume = new Particles(260, TEX.soft, 0.9); plume.o.renderOrder = 7; sc.add(plume.o);
  const dust = new Particles(160, TEX.soft, 0.35, THREE.NormalBlending); dust.o.renderOrder = 7; sc.add(dust.o);
  const vap = new Particles(60, TEX.glow, 0.05); vap.o.renderOrder = 9; sc.add(vap.o);
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 400);
  const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat()), postSc = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); post.frustumCulled = false; postSc.add(post);
  Object.assign(P, { gear, r, sc, sun, hemi, burnL, ship, haze, decal, dc, dx: dc.getContext('2d'), dtex, fx, grains, plume, dust, vap, cam, rt, post, postSc, postCam, ready: true, dkey: '' });
}

/* ---------- gear: pose a clip at a fraction k of its length ---------- */
export const LEG_OFF = [0, 0.08, 0.3, 0.38];   // seconds: front pair, then rear pair
export const LEG_DUR = 1.0;                     // each leg's motion, seconds (the 1.6 s clip played in 1.0 s)
function setGear(g) {
  const G0 = P.gear; if (!G0) return;
  const all = [...Object.values(G0.acts), ...G0.legs.gear_deploy, ...G0.legs.gear_retract]; all.forEach(o => { o.stop(); o.enabled = false; });
  const pose = (a, k) => { a.enabled = true; a.reset(); a.play(); a.paused = true; a.time = clamp(k, 0, 1) * a.getClip().duration; };
  if ((g.clip === 'gear_deploy' || g.clip === 'gear_retract') && g.t != null && G0.legs[g.clip].length) G0.legs[g.clip].forEach((a, i) => pose(a, (g.t - LEG_OFF[i]) / LEG_DUR));
  else if (g.clip === 'touchdown') { G0.legs.gear_deploy.length ? G0.legs.gear_deploy.forEach(a => pose(a, 1)) : pose(G0.acts.gear_deploy, 1); pose(G0.acts.touchdown, g.k); }
  else { const a = G0.acts[g.clip] || G0.acts.gear_deploy; if (a) pose(a, g.k); }
  G0.mixer.update(0);
}
export const legOrder = () => (P.gear ? P.gear.order : []);
export const hasGear = () => !!P.gear;
// pose the ship as plateFrame would, and return where a named part is (e.g. leg_1_pad)
export function partAt(s, plate, part, gear) {
  const S = P.ship, pl = PLATES[plate], p = new V3(...s.pos), fw = new V3(...s.fwd).normalize(), up = s.up ? new V3(...s.up) : pl.upV.clone();
  S.position.copy(p); S.up.copy(up); S.lookAt(p.clone().add(fw)); S.rotateZ(s.roll || 0); S.scale.setScalar(s.scale ?? 1); setGear(gear || { clip: 'gear_deploy', k: 1 }); S.updateMatrixWorld(true);
  const o = S.getObjectByName(part); return o ? o.getWorldPosition(new V3()) : p;
}
/* ---------- one frame of one plate ---------- */
// sh: { plate index, cam: {pos, look, fov?}, ship: {pos, fwd, up?, roll, show}, burn, rcs, entry, lamp, hov, haze, plume, dust, dustAt, logo, cream, pool, heat }
function decal(k, trace = 1) {
  const key = `${k.toFixed(3)}|${trace.toFixed(3)}`; if (key === P.dkey) return; P.dkey = key;
  const x = P.dx, N = 1024, c = N / 2; x.clearRect(0, 0, N, N);
  const g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, `rgba(255,244,232,${0.28 * (1 - k)})`); g.addColorStop(0.85, `rgba(255,244,232,${0.12 * (1 - k)})`); g.addColorStop(1, 'rgba(255,244,232,0)'); x.fillStyle = g; x.fillRect(0, 0, N, N);
  if (k > 0) { x.save(); x.beginPath(); x.arc(c, c, c * 0.98, 0, 7); x.globalAlpha = k; x.fillStyle = '#efe9dc'; x.fill(); x.restore(); }
  if (window.__drawLogo) { if (trace >= 1) window.__drawLogo(x, c, c, N * 0.6, { col: `rgba(30,32,38,${0.72 * (1 - k)})` }); else window.__drawLogo(x, c, c, N * 0.6, { mode: 'stroke', col: `rgba(24,24,28,${0.85 * (1 - k)})`, lw: 6, p: trace }); if (k > 0) window.__drawLogo(x, c, c, N * 0.6, { col: `rgba(22,22,24,${k})` }); }
  x.strokeStyle = `rgba(255,244,232,${0.6 * (1 - k)})`; x.lineWidth = 5; x.beginPath(); x.arc(c, c, c - 8, 0, 7); x.stroke();
  P.dtex.needsUpdate = true;
}
export function plateFrame(F, sh, alpha = 1) {
  if (!P.ready) return;
  const { r, cam } = P, T = F.T, rm = RM.matches, pl = PLATES[sh.plate];
  PLATES.forEach(q => { q.mesh.visible = q === pl; if (q.shadow) q.shadow.visible = q === pl; });
  const u = pl.mesh.material.uniforms; u.t.value = rm ? 0 : T; u.glint.value = pl.glint; u.lights.value.set(...(pl.lights || [0, 0, 0])); u.pool.value.set(...(sh.pool || [0, 0, 0, 0])); u.fade.value = 1;
  // camera: the shot's move, plus breathing and a little long-lens shake
  const br = rm ? 0 : 1, fov = sh.cam.fov ?? 40, shake = (sh.shake ?? 0.3) * br;
  cam.position.set(...sh.cam.pos).add(new V3(Math.sin(T * 0.7) * 0.012 * br + Math.sin(T * 23.1) * 0.0025 * shake, Math.sin(T * 0.53 + 1) * 0.01 * br + Math.sin(T * 19.7) * 0.0025 * shake, 0));
  // on a tall frame the plate is cropped to its middle, so pan toward what matters (the ship, or a given spot)
  const look = new V3(...sh.cam.look);
  if (F.W / F.H < 1) { const zl = -(look.z - cam.position.z) || 5; let tx = null;
    if (sh.phoneX != null) tx = cam.position.x + (2 * sh.phoneX - 1) * TX * zl * 0.85;
    else if (sh.ship && sh.ship.show !== false) { const sp = new V3(...sh.ship.pos), k = zl / Math.max(0.5, -(sp.z - cam.position.z)); tx = cam.position.x + (sp.x - cam.position.x) * k; }
    if (tx != null) look.x = lerp(look.x, clamp(tx, cam.position.x - TX * zl * 0.45, cam.position.x + TX * zl * 0.45), 0.85); }
  cam.up.set(0, 1, 0); cam.lookAt(look);
  // keep the plate covering the frame at any aspect (cover-crop), with a little overscan for the moves
  const a = F.W / F.H; cam.fov = (a > PA ? 2 * Math.atan(Math.tan(fov * Math.PI / 360) * PA / a) : fov * Math.PI / 180) * 180 / Math.PI; cam.aspect = a; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // lights matched to the painting
  P.sun.position.copy(pl.sunV).multiplyScalar(20).add(sh.ship?.pos ? new V3(...sh.ship.pos) : new V3()); P.sun.target.position.set(...(sh.ship?.pos || [0, 0, -5])); P.sun.target.updateMatrixWorld();
  P.sun.castShadow = !!pl.ground; P.hemi.color.setHex(pl.sky); P.hemi.groundColor.setHex(pl.gnd); P.hemi.intensity = pl.amb * 2.8 * (pl.lift ?? 1); P.fill.intensity = 1.5 * (pl.lift ?? 1); r.shadowMap.enabled = true;
  // the ship
  const S = P.ship, s = sh.ship, f = P.fx; Object.values(f).forEach(o => (o.visible = false)); P.burnL.intensity = 0;
  if (s && s.show !== false) {
    const p = new V3(...s.pos), fw = new V3(...s.fwd).normalize(), up = s.up ? new V3(...s.up) : pl.upV.clone();
    S.visible = true; S.position.copy(p); S.up.copy(up); S.lookAt(p.clone().add(fw)); S.rotateZ(s.roll || 0); S.updateMatrixWorld(true);
    S.scale.setScalar(s.scale ?? 1); setGear(sh.gear || { clip: 'gear_retract', k: 1 }); S.updateMatrixWorld(true);
    const L = (x, y, z) => S.localToWorld(new V3(x, y, z)), sz = s.scale ?? 1;
    const put = (o, q, size, a = 1) => { o.visible = a > 0.01; o.position.copy(q); o.scale.setScalar(size); o.material.opacity = a; };
    if (sh.burn) { const fl = rm ? 1 : 0.85 + 0.15 * Math.sin(T * 41), dq = cam.position.distanceTo(S.position), bs = Math.max(0.5 * sz * fl, (sh.burnMin || 0) * dq) * (sh.burnScale ?? 1); put(f.burn, L(0, 0, -0.62), bs, 0.8 * sh.burn); put(f.core, L(0, 0, -0.56), 0.16 * sz * Math.min(1, 0.5 + (sh.burnScale ?? 1)), sh.burn); P.burnL.position.copy(L(0, 0, -0.7)); P.burnL.intensity = 6 * sh.burn; }
    if (sh.hov) { put(f.hov, L(0, -0.35, 0), 1.3 * sz, 0.55 * sh.hov); P.burnL.position.copy(L(0, -0.5, 0)); P.burnL.intensity = Math.max(P.burnL.intensity, 5 * sh.hov); }
    if (sh.rcs) { put(f.rcsA, L(0.32, 0, 0.42), 0.22 * sz, sh.rcs); put(f.rcsB, L(-0.32, 0, 0.42), 0.22 * sz, sh.rcs); }
    if (sh.entry) put(f.entry, L(0, -0.12, 0.25), 0.8 * sz, 0.4 * sh.entry);
    if (sh.lamp) put(f.lamp, L(0, -0.12, 0.3), 0.3 * sz, sh.lamp);
    const nav = 0.5 + 0.2 * Math.sin(T * 3); put(f.red, L(0.33, 0, -0.1), 0.12 * sz, nav); put(f.grn, L(-0.33, 0, -0.1), 0.12 * sz, nav);
  } else S.visible = false;
  // haze
  P.haze.forEach((m, i) => { const ha = (sh.haze || 0) * [0.55, 0.4, 0.3][i]; m.visible = ha > 0.01; m.material.uniforms.a.value = ha; m.material.uniforms.t.value = rm ? 0 : T * (1 + i * 0.4); m.position.x = cam.position.x * (0.5 - i * 0.2); m.position.y = cam.position.y * 0.5; });
  // ice grains drifting past the lens, three depths, brighter toward the sun
  const dt = F.dt ?? 0.016;
  P.grains.forEach((g, i) => {
    g.o.visible = true; const sp = sh.grainV || [-0.15, 0.05];
    for (let k = 0; k < g.n; k++) {
      if (!rm) { g.p[k * 3] += sp[0] * dt * (1 + i) * 0.6; g.p[k * 3 + 1] += sp[1] * dt * (1 + i) * 0.6; }
      const lim = TX * g.z * 1.1; if (g.p[k * 3] < -lim) g.p[k * 3] += 2 * lim; if (g.p[k * 3] > lim) g.p[k * 3] -= 2 * lim;
      const limy = TY * g.z * 1.1; if (g.p[k * 3 + 1] < -limy) g.p[k * 3 + 1] += 2 * limy; if (g.p[k * 3 + 1] > limy) g.p[k * 3 + 1] -= 2 * limy;
      const tw = rm ? 0.5 : 0.5 + 0.5 * Math.sin(T * 1.7 + k * 2.1), b = (sh.grains ?? 0.5) * (0.25 + 0.75 * Math.pow(tw, 3)) * (i === 2 ? 0.4 : 0.8);
      g.c[k * 3] = g.c[k * 3 + 1] = g.c[k * 3 + 2] = b;
    } g.commit();
  });
  // the plume: grains rising from the vent, catching the backlight
  if (pl.plume && sh.plume) {
    const pp = P.plume, base = surf(pl, pl.plume[0], pl.plume[1]), upv = pl.upV, H = base.length() * 0.35; pp.o.visible = true; pp.o.material.size = base.length() * 0.03;
    for (let k = 0; k < pp.n; k++) { const life = ((rm ? 0.5 : T * 0.18) + k / pp.n) % 1, sw = Math.sin(k * 12.9) * 0.08 * life + Math.sin(T * 0.4 + k) * 0.02;
      const q = base.clone().addScaledVector(upv, H * life).add(new V3(sw * H + life * life * H * 0.25, 0, Math.cos(k * 7.7) * 0.05 * H));
      pp.p.set([q.x, q.y, q.z], k * 3); const b = sh.plume * 0.22 * Math.sin(life * Math.PI) * (0.5 + 0.5 * Math.sin(k * 3.3)); pp.c.set([b, b * 1.02, b * 1.06], k * 3); }
    pp.commit();
  } else P.plume.o.visible = false;
  // ice dust kicked up by the hover burn
  if (sh.dust && sh.dustAt) {
    const d = P.dust, c0 = new V3(...sh.dustAt), upv = pl.upV, side = new V3(1, 0, 0), fwd = new V3().crossVectors(side, upv).normalize(); d.o.visible = true;
    for (let k = 0; k < d.n; k++) { const life = ((rm ? 0.5 : T * 0.6) + k / d.n) % 1, an = k * 2.399, r0 = 0.3 + life * 2.2;
      const q = c0.clone().addScaledVector(side, Math.cos(an) * r0).addScaledVector(fwd, Math.sin(an) * r0).addScaledVector(upv, 0.05 + life * 0.35 * (1 + Math.sin(k))); d.p.set([q.x, q.y, q.z], k * 3);
      const b = sh.dust * 0.5 * (1 - life); d.c.set([0.86 * b + 0.1, 0.9 * b + 0.1, 0.95 * b + 0.1], k * 3); }
    d.o.material.opacity = Math.min(1, sh.dust); d.o.material.size = sh.dustSize ?? 0.35; d.commit();
  } else P.dust.o.visible = false;
  // vapour streaks streaming back past the lens
  if (sh.vapour) { const v = P.vap; v.o.visible = true; for (let k = 0; k < v.n; k++) { const life = ((rm ? 0.5 : T * 1.4) + k / v.n) % 1, an = k * 2.39, rr = 0.2 + life * 2.4;
      v.p.set([Math.cos(an) * rr, Math.sin(an) * rr * 0.6, -6 + life * 5.8], k * 3); const b = sh.vapour * 0.6 * life; v.c.set([b, b, b * 1.05], k * 3); } v.o.material.size = 0.06; v.commit(); }
  else P.vap.o.visible = false;
  // the scan footprint
  P.logoScr = null;
  if (sh.logo) { const L0 = sh.logo, D = P.decal; D.visible = !L0.hide; D.position.set(...L0.pos); D.up.set(...(L0.up || [0, 1, 0])); D.lookAt(D.position.clone().add(new V3(...L0.normal))); D.rotateZ(L0.rot || 0); D.scale.set(L0.r, L0.r, 1); D.updateMatrixWorld(true);
    if (!L0.hide) decal(L0.cream || 0, L0.trace ?? 1);
    // where the footprint lands on screen: its centre and its two half-axes, so a 2D overlay can carry it across a dissolve
    const pj = v => { const q = D.localToWorld(v).project(cam); return [(q.x + 1) / 2 * F.W, (1 - q.y) / 2 * F.H]; }, c = pj(new V3(0, 0, 0)), ex = pj(new V3(1, 0, 0)), ey = pj(new V3(0, 1, 0));
    P.logoScr = { c, ex: [ex[0] - c[0], ex[1] - c[1]], ey: [ey[0] - c[0], ey[1] - c[1]] }; }
  else P.decal.visible = false;
  if (window.__cap) { const S2 = P.ship, q = (o) => [o.x, o.y, o.z], qq = o => [o.x, o.y, o.z, o.w];
    window.__cap.push({ plate: pl.n, alpha, cam: { pos: q(cam.position), quat: qq(cam.quaternion), fovV: cam.fov, aspect: cam.aspect },
      ship: S2.visible ? { pos: q(S2.position), quat: qq(S2.quaternion), scale: S2.scale.x, scr: (v => [(v.x + 1) / 2, (1 - v.y) / 2, v.z])(S2.position.clone().project(cam)), dist: cam.position.distanceTo(S2.position) } : null, gear: sh.gear || null,
      fx: { burn: sh.burn || 0, hov: sh.hov || 0, rcs: sh.rcs || 0, entry: sh.entry || 0, lamp: sh.lamp || 0, dust: sh.dust || 0, haze: sh.haze || 0, plume: sh.plume || 0, heat: sh.heat || 0 },
      logo: sh.logo ? { pos: sh.logo.pos, normal: sh.logo.normal, up: sh.logo.up, r: sh.logo.r, cream: sh.logo.cream || 0, hidden: !!sh.logo.hide } : null }); }
  // render: scene into a float target, then the grade
  const W = Math.round(F.W * F.pr), H2 = Math.round(F.H * F.pr); if (P.rt.width !== W || P.rt.height !== H2) P.rt.setSize(W, H2);
  r.setPixelRatio(F.pr); r.setSize(F.W, F.H, false); r.setRenderTarget(P.rt); r.setClearColor(0, 1); r.clear(); r.render(P.sc, cam); r.setRenderTarget(null);
  const pu = P.post.material.uniforms; pu.tS.value = P.rt.texture; pu.t.value = rm ? 0 : T; pu.px.value.set(1 / W, 1 / H2); pu.fade.value = 1;
  if (sh.heat && s) { const q = new V3(...s.pos).project(cam); pu.heat.value.set((q.x + 1) / 2, (q.y + 1) / 2 - 0.04, rm ? 0 : sh.heat); } else pu.heat.value.set(0, 0, 0);
  const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; r.render(P.postSc, P.postCam); r.toneMapping = tm;
  F.blit(alpha);
}
// where a decal of radius r at distance d lands on screen, as a fraction of the frame width
export function screenFrac(r, d, F) { const a = F.W / F.H, fov = P.cam.fov * Math.PI / 180, w = 2 * d * Math.tan(fov / 2) * a; return 2 * r / w; }
export { PLATES, surf, P };
export const PROJ = { fovV: 45, aspect: 16 / 9, note: 'each plate is projected from a camera at the origin looking down -Z, up +Y; depth d (0..1, white near) maps to distance z = 1 / (1/F + (1/N - 1/F) * d); sky (d < 0.04) is pushed to 1.6 F' };
