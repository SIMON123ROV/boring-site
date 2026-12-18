// The fleet: after "Enter", the intro's starfield stays and four original ships hold station in it.
// Each ship is built from its project's own brand and opens that project.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {createJump} from './lightspeed.js'; // [lightspeed]

const A = window.FLEET_ASSETS || {rov: [], bor: []};
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const easeOut = x => 1 - Math.pow(1 - x, 3), easeIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

/* ---------- textures, all drawn here: no image files ---------- */
const cv = (w, h) => {const c = document.createElement('canvas'); c.width = w; c.height = h; return c};
function panels(base = 232, lines = .34) {
  const s = 1024, c = cv(s, s), g = c.getContext('2d'), rects = [];
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, s, s);
  (function split(x, y, w, h, d) {
    if (d < 6 && (d < 2 || rnd() < .8) && w > 40 && h > 40) {
      if (w > h * rr(.8, 1.25)) {const k = Math.round(w * rr(.3, .7) / 8) * 8; split(x, y, k, h, d + 1); split(x + k, y, w - k, h, d + 1)}
      else {const k = Math.round(h * rr(.3, .7) / 8) * 8; split(x, y, w, k, d + 1); split(x, y + k, w, h - k, d + 1)}
    } else rects.push([x, y, w, h]);
  })(0, 0, s, s, 0);
  for (const [x, y, w, h] of rects) {
    const v = base + rr(-14, 8); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, w, h);
    if (rnd() < .16) {g.fillStyle = 'rgba(0,0,0,.16)'; for (let i = y + 8; i < y + h - 8; i += 7) g.fillRect(x + 8, i, w - 16, 2)}
    g.strokeStyle = `rgba(0,0,0,${lines})`; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    if (rnd() < .3) {g.fillStyle = 'rgba(0,0,0,.3)'; for (let i = x + 6; i < x + w - 5; i += 11) {g.fillRect(i, y + 5, 2, 2); g.fillRect(i, y + h - 7, 2, 2)}}
  }
  for (let i = 0; i < 160; i++) {const x = rnd() * s, y = rnd() * s, l = rr(20, 180), gr = g.createLinearGradient(x, y, x, y + l);
    gr.addColorStop(0, `rgba(0,0,0,${rr(.03, .1)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, y, rr(2, 12), l)}
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const bump = map.clone(); bump.colorSpace = THREE.NoColorSpace; bump.needsUpdate = true;
  return {map, bump};
}
function foil() {
  const s = 512, c = cv(s, s), g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) {const x = rnd() * s, y = rnd() * s, r = rr(6, 40), v = Math.round(rr(70, 200));
    g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) g.lineTo(x + rr(-r, r), y + rr(-r, r)); g.fill()}
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function glowTex() {
  const s = 128, c = cv(s, s), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(255,255,255,.55)'); gr.addColorStop(.45, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a logo (from its own vector paths) as a decal texture
function decal(paths, vb, px, colors, worn) {
  const s = px / vb[0], c = cv(Math.ceil(vb[0] * s) + 16, Math.ceil(vb[1] * s) + 16), g = c.getContext('2d');
  g.translate(8, 8); g.scale(s, s);
  for (const p of paths) {g.fillStyle = colors[p.c] || colors[0]; g.fill(new Path2D(p.d))}
  if (worn) {g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) {g.fillStyle = `rgba(0,0,0,${rr(.2, .9)})`; g.fillRect(rnd() * c.width, rnd() * c.height, rr(1, 4), rr(1, 3))}
    for (let i = 0; i < 40; i++) {g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(rnd() * c.width, rnd() * c.height, rr(10, 60), rr(1, 3))}}
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return {t, aspect: c.width / c.height};
}

/* ---------- geometry kit: parts are merged per material, so each ship is a handful of draw calls ---------- */
const RB = (w, h, d, r = .06) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) / 2.2));
const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// cylinder along x: rBack at -x, rFront at +x
const CX = (rBack, rFront, len, seg = 32) => {const g = new THREE.CylinderGeometry(rFront, rBack, len, seg); g.rotateZ(-PI / 2); return g};
const SQ = (rBack, rFront, len) => {const g = CX(rBack * Math.SQRT2, rFront * Math.SQRT2, len, 4); g.rotateX(PI / 4); return g};
const CY = (rBot, rTop, len, seg = 24) => new THREE.CylinderGeometry(rTop, rBot, len, seg);
const DISC = r => {const g = new THREE.CircleGeometry(r, 40); g.rotateY(-PI / 2); return g}; // faces -x (engine exhaust)
function worldUV(g, s) { // box-project UVs by real size so panel lines keep one scale everywhere
  const p = g.attributes.position, uv = g.attributes.uv, a = V(), b = V(), c = V(), n = V(), e = V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(b, a).cross(e.subVectors(c, a)); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    [a, b, c].forEach((q, j) => {let u, v; if (ax >= ay && ax >= az) {u = q.z; v = q.y} else if (ay >= az) {u = q.x; v = q.z} else {u = q.x; v = q.y}
      uv.setXY(i + j, u * s, v * s)});
  }
  uv.needsUpdate = true;
}
class Kit {
  constructor() {this.p = new Map()}
  add(m, geo, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
    const mx = new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...scl));
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(mx);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!this.p.has(m)) this.p.set(m, []); this.p.get(m).push(g); return this;
  }
  build() {
    const grp = new THREE.Group();
    for (const [m, list] of this.p) {const g = mergeGeometries(list); if (m.userData.panel) worldUV(g, m.userData.panel); grp.add(new THREE.Mesh(g, m))}
    return grp;
  }
}
function greeble(k, m, x0, x1, y, z0, z1, n, top = 1) {
  for (let i = 0; i < n; i++) {const w = rr(.12, .5), h = rr(.04, .16), d = rr(.1, .4);
    k.add(m, BX(w, h, d), [rr(x0, x1), y + top * h / 2, rr(z0, z1)])}
}

const GLOW = glowTex();
function glow(parent, pos, size, color, op = .9) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: GLOW, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}));
  s.position.set(...pos); s.scale.setScalar(size); s.userData = {base: size, op}; parent.add(s); return s;
}

/* ---------- the ships: modelled in Blender, baked and loaded as glTF ---------- */
const V3=(x,y,z)=>V(x,z,-y); // Blender (z up) -> three (y up)
const SHIPS={
  about:{file:'carrier',size:46,glows:[],blink:[[[-24,2.5,7.6],2.2,[1,.25,.15],.7]]},
  cryo:{file:'needle',size:21,glows:[[[-18.5,1.15,.7],4.2,[.75,.88,1]],[[-18.5,-1.15,.7],4.2,[.75,.88,1]]],blink:[[[15.1,0,-.18],1.1,[1,.87,0],.9]]},
  rovner:{file:'skimmer',size:17,glows:[],blink:[[[0,0,8.4],1.6,[1,.25,.15],1.1]]},
  contact:{file:'courier',size:5.2,glows:[[[-7.2,0,0],5.5,[1,.82,.6]]],blink:[[[1.4,0,2.64],1.6,[1,.7,.3],1.2]]},
};
{const bot=[[22,0],[14,12.5],[-24,12.5],[-24,-12.5],[14,-12.5]];
 for(let i=0;i<bot.length;i++){const a=bot[i],b=bot[(i+1)%bot.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.floor(L/5.5));
  for(let j=0;j<n;j++){const t=(j+.5)/n;SHIPS.about.glows.push([[(a[0]+(b[0]-a[0])*t)*.88,(a[1]+(b[1]-a[1])*t)*.88,-7.6],3.4,[1,.6,.28]])}}}
function b64buf(b64){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer}
const loaded={};
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
const loading=Promise.all(Object.entries(SHIPS).map(([k,c])=>new Promise(res=>{
  const src=(window.SHIP_DATA||{})[c.file];
  const done=g=>{loaded[k]=g.scene;res()},fail=e=>{console.warn('ship',k,e);res()};
  if(src) loader.parse(b64buf(src),'',done,fail); else loader.load('ships/'+c.file+'.glb',done,undefined,fail);
})));
function shipFromModel(key){
  const c=SHIPS[key],model=loaded[key];const g=new THREE.Group();if(!model)return {g,glows:[],blink:[]};
  const box=new THREE.Box3().setFromObject(model),size=box.getSize(V()),ctr=box.getCenter(V());
  const s=c.size/Math.max(size.x,size.y,size.z);const holder=new THREE.Group();holder.scale.setScalar(s);
  model.position.sub(ctr);holder.add(model);g.add(holder);
  model.traverse(o=>{if(o.isMesh){const m=o.material;
    if(m.transparent){m.depthWrite=false;o.renderOrder=2}
    if(key!=='about'&&!m.transparent){o.castShadow=true;o.receiveShadow=true}}});
  const glows=c.glows.map(([p,sz,col])=>glow(model,V3(...p).toArray(),sz,new THREE.Color(...col),.85));
  const blink=c.blink.map(([p,sz,col,rate],i)=>({s:glow(model,V3(...p).toArray(),sz,new THREE.Color(...col),.95),rate,phase:i*.37,hard:key==='contact'}));
  return {g,glows,blink};
}

/* ---------- what each ship opens ---------- */
const DATA = {
  cryo: {kicker: 'Episode I', name: 'CRYO', line: 'Creatine was a tub of powder. Now it is one shot.',
    body: 'A 2oz ready-to-drink shot with 5g of creatine monohydrate, and a brand built to be noticed on a shelf of tubs.',
    did: [['The problem', 'Creatine meant a scoop, a shaker and a mess, sold in tubs that all look the same.'], ['What changed', 'One bottle, one strict black, white and yellow identity, a box and tray that open like a product, and a store to sell it.']], link: ['Visit drinkcryo.com', 'https://drinkcryo.com']},
  rovner: {kicker: 'Episode II', name: 'Rovner & Co', line: 'A firm from 2002 that finally looks its age, in the good way.',
    body: 'An independent insurance brokerage with more than two decades behind it, and a website that said none of that.',
    did: [['The problem', 'Insurance sites look alike: stock photos, blue gradients, nothing to remember.'], ['What changed', 'An Art Deco world of its own: drawn illustrations, a classic type system, and a new site with every old address carried over.']], link: ['Visit rovnerco.com', 'https://www.rovnerco.com']},
  about: {kicker: 'About', name: 'Boring', line: 'The studio. A plain grey block, on purpose.',
    body: 'Boring is a design studio. We take ordinary things and treat them as the most important object in the universe.',
    did: ['Brand', 'Packaging', 'Websites', '3D and motion']},
  contact: {kicker: 'Episode III', name: 'Yours', line: 'Uncharted. The next one is yours.',
    body: 'This world has no pictures yet. Bring a product that deserves better and we will fill the ring.', did: [['The problem', 'You tell us.'], ['What changes', 'Everything people see first.']], link: ['hello@reallyboringwork.com', 'mailto:hello@reallyboringwork.com']},
};
// stations: [x, y, z, heading] for a wide window and for a tall one; heading 0 flies right
const STATION = {
  about: {w: [-19, 15, -170, .3], t: [-1, 52, -210, .3], s: 1, wander: .5, delay: 0, dur: 6.5},
  cryo: {w: [-9.5, -5.8, -44, -.5], t: [-1, 4.6, -62, -.62], s: 1, wander: .7, delay: .7, dur: 3.4},
  rovner: {w: [10.5, -4.2, -42, 1.25], t: [1, -7.5, -50, 1.4], s: 1, wander: .7, delay: 1.2, dur: 3.4},
  contact: {w: [7.5, 7.2, -36, -.35], t: [1.5, -12.5, -42, -.4], s: 1, wander: 1.6, delay: 2, dur: 2.8},
};

// film mode (the Webflow site): one letterboxed shot of the fleet flying together toward a low sun,
// no menu or labels; pointing at a ship banks it toward the camera and its logo comes up like an end credit
const FILM = !!window.BORING_FILM;
const STATION_FILM = {
  about: {w: [24, 9, -235, .64], t: [4, 30, -270, .64], s: 1, wander: .35, delay: 1.6, dur: 7},
  cryo: {w: [-.5, 1.6, -66, .6], t: [-1, 6, -84, .6], s: 1, wander: .5, delay: .9, dur: 5},
  rovner: {w: [-11, -2.6, -40, .52], t: [-1.5, -8, -58, .52], s: 1, wander: .5, delay: .2, dur: 5.2},
  contact: {w: [7, -4.2, -50, .56], t: [2, -1.5, -78, .56], s: 1, wander: .9, delay: 2.4, dur: 4.6},
};
if (FILM) Object.assign(STATION, STATION_FILM);
const CREDIT = {cryo: 'Episode I \u00b7 the hunter', rovner: 'Episode II \u00b7 the skimmer', about: 'About \u00b7 the carrier', contact: 'Contact \u00b7 the courier'};
function filmCredit(k) {
  const el = $('film-credit'); if (!el) return; if (el.dataset.k === (k || '')) return; el.dataset.k = k || '';
  if (!k) {el.classList.remove('on'); return}
  const L = window.BORING_LOGOS || {}, mark = L[k];
  el.querySelector('.fc-logo').innerHTML = mark ? `<img src="${mark}" alt="" class="${k === 'cryo' ? '' : 'wide'}">` : '<span class="fc-slot">Your logo here</span>';
  el.querySelector('.fc-r').textContent = CREDIT[k]; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
function filmScenery() {
  // a huge dim planet below the formation and a low sun ahead of it, as in the fleet painting
  const sunDir = V(.4, .055, -.92).normalize();
  const pm = new THREE.ShaderMaterial({uniforms: {uSun: {value: sunDir}}, vertexShader: `varying vec3 vN; varying vec3 vV; void main(){vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 uSun; varying vec3 vN; varying vec3 vV; void main(){float l=max(dot(vN,uSun),0.);float rim=pow(1.-max(dot(vN,vV),0.),3.);vec3 base=vec3(.02,.022,.03)+vec3(.16,.12,.085)*pow(l,2.);vec3 col=base+mix(vec3(.16,.19,.27),vec3(.55,.42,.28),l)*rim*(.15+l*1.4);gl_FragColor=vec4(col,1.);}`});
  const planet = new THREE.Mesh(new THREE.SphereGeometry(520, 96, 64), pm); planet.position.set(40, -640, -820); planet.renderOrder = -2; scene.add(planet);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({map: GLOW, color: 0xffe2b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .95}));
  sun.position.copy(sunDir).multiplyScalar(900); sun.scale.setScalar(70); sun.renderOrder = -1; scene.add(sun);
  const halo = sun.clone(); halo.material = sun.material.clone(); halo.material.opacity = .28; halo.scale.setScalar(260); scene.add(halo);
}

/* ---------- the scene ---------- */
let J = null; // [lightspeed] the jump to lightspeed (lightspeed.js)
let R, scene, cam, ships = [], running = false, t0 = 0, frozen = null, hover = null, sticky = null, opened = null, openT = 0, ptr = null, ray = new THREE.Raycaster(), last = 0;
const camPos = V(0, 0, 0), camLook = V(0, 0, -50), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const mouse = {x: 0, y: 0, sx: 0, sy: 0};
// orbit: when a ship is open it can be turned (drag / arrows) and zoomed (wheel / pinch / +-)
const orb = {q: new THREE.Quaternion(), vx: 0, vy: 0, zoom: 1, zs: 1, drag: null, pts: new Map(), pinch: 0, moved: 0, lastTap: 0, used: false};
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qI = new THREE.Quaternion(), aX = V(), aY = V();
function orbTurn(dx, dy) { // dx, dy in radians, applied in camera space
  aY.set(0, 1, 0); aX.setFromMatrixColumn(cam.matrixWorld, 0).normalize();
  qA.setFromAxisAngle(aY, dx); qB.setFromAxisAngle(aX, dy); orb.q.premultiply(qB).premultiply(qA).normalize();
}
function orbZoom(f) {orb.zoom = clamp(orb.zoom * f, .32, 1.7)}
function orbUsed() {if (!orb.used) {orb.used = true; $('fleet').classList.add('orb-used')}}

function init() {
  const canvas = $('fleet-gl');
  try {R = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'})} catch (e) {document.body.classList.add('no-gl'); return false}
  window.__fleetGL = {THREE, R, GLTFLoader, MeshoptDecoder, RoomEnvironment}; // shared with statue.js
  R.setClearColor(0x000000, 0); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .92; R.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(35, 1, .1, 1000);
  const pm = new THREE.PMREMGenerator(R), env = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environment = env; scene.environmentIntensity = .5;
  // one star-like key light from upper left, a cool rim from behind, almost no fill: space is dark
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const key = new THREE.DirectionalLight(0xfff0d8, 3.6), kt = new THREE.Object3D(); kt.position.set(0, -1, -38); scene.add(kt); key.target = kt;
  key.position.set(-2 * 9, 7 * 9, 5 * 9).add(kt.position); if (FILM) key.position.set(46, 14, -60).add(kt.position); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -30, right: 30, top: 22, bottom: -22, near: 1, far: 200}); key.shadow.bias = -.0004; key.shadow.normalBias = .03; scene.add(key);
  const rim = new THREE.DirectionalLight(0x9cc2ff, 2.6); rim.position.set(9, 3, -8); scene.add(rim);
  const rim2 = new THREE.DirectionalLight(0xffc9a0, 1.1); rim2.position.set(-9, 1, -6); scene.add(rim2);
  const under = new THREE.DirectionalLight(0x5a5070, .3); under.position.set(0, -6, 2); scene.add(under);
  scene.add(new THREE.AmbientLight(0x1b1f27, .12));
  if (FILM) {filmScenery(); if (!$('film-credit')) {const c = document.createElement('div'); c.id = 'film-credit'; c.setAttribute('aria-live', 'polite'); c.innerHTML = '<span class="fc-logo"></span><span class="fc-r"></span>'; $('fleet').appendChild(c)}}
  for (const key of ['about', 'cryo', 'rovner', 'contact']) {
    const built = shipFromModel(key), outer = new THREE.Group(), inner = built.g; outer.add(inner); scene.add(outer);
    const box = new THREE.Box3().setFromObject(inner), size = box.getSize(V()), ctr = box.getCenter(V());
    const hit = new THREE.Mesh(new THREE.BoxGeometry(size.x * 1.08 + .4, size.y * 1.15 + .4, size.z * 1.15 + .4), new THREE.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false, colorWrite: false}));
    hit.position.copy(ctr); hit.userData.key = key; outer.add(hit);
    inner.updateMatrixWorld(true); const pts = []; inner.traverse(o => {if (!o.isMesh || o.material.transparent) return; const a = o.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 260)); for (let i = 0; i < a.count; i += st) pts.push(V().fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld))});
    ships.push({key, outer, inner, hit, box, pts, radius: size.length() / 2, glows: built.glows, blink: built.blink, hov: 0, away: 0, yawExtra: 0, pos: V(), seed: rnd() * 10});
  }
  addEventListener('resize', size); size();
  canvas.addEventListener('pointermove', e => {ptr = e; if (e.pointerType === 'mouse' && !opened) {const k = pick(e); if (!sticky) hover = k; $('fleet').classList.toggle('hov', !!k)} mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1});
  canvas.addEventListener('pointerleave', () => {ptr = null; if (!sticky) hover = null});
  canvas.addEventListener('pointermove', e => {
    if (!opened || !orb.pts.has(e.pointerId)) return;
    const p = orb.pts.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (orb.pts.size >= 2) {const [a, b] = [...orb.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (orb.pinch) orbZoom(orb.pinch / d); orb.pinch = d; orbUsed(); return}
    orb.moved += Math.abs(dx) + Math.abs(dy); if (orb.moved < 5) return;
    const sp = 5.2 / Math.max(420, Math.min(innerWidth, innerHeight * 1.4));
    orbTurn(dx * sp, dy * sp); orb.vx = dx * sp; orb.vy = dy * sp; orbUsed();
  });
  const orbEnd = e => {
    if (!orb.pts.has(e.pointerId)) return; orb.pts.delete(e.pointerId);
    if (orb.pts.size === 1) {const [p] = orb.pts.values(); orb.drag = null; orb.pinch = 0; return}
    if (orb.pts.size) return;
    $('fleet').classList.remove('grabbing'); orb.pinch = 0;
    const d = orb.drag; orb.drag = null; if (!d || orb.moved >= 5 || e.type === 'pointercancel') return;
    const now = performance.now(); // a tap: double tap resets the view, a tap on empty space closes
    if (now - orb.lastTap < 320) {orbReset(); orb.lastTap = 0; return}
    orb.lastTap = now; if (!d.k) setTimeout(() => {if (orb.lastTap === now && opened) leave()}, 330); // [lightspeed] leave
  };
  canvas.addEventListener('pointerup', orbEnd); canvas.addEventListener('pointercancel', orbEnd);
  canvas.addEventListener('wheel', e => {if (!opened) return; e.preventDefault(); orbZoom(Math.exp((e.deltaMode ? e.deltaY * 16 : e.deltaY) * (e.ctrlKey ? .01 : .0016))); orbUsed()}, {passive: false});
  canvas.addEventListener('dblclick', e => {if (opened) orbReset()});
  canvas.addEventListener('pointerdown', e => {
    if (J && J.active) return; // [lightspeed] ignore taps mid-jump
    if (opened) {
      orb.pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); canvas.setPointerCapture?.(e.pointerId);
      if (orb.pts.size === 1) {orb.drag = {x: e.clientX, y: e.clientY, k: pick(e), t: performance.now()}; orb.moved = 0; orb.vx = orb.vy = 0}
      else {orb.drag = null; const [a, b] = [...orb.pts.values()]; orb.pinch = Math.hypot(a.x - b.x, a.y - b.y); orb.moved = 99}
      $('fleet').classList.add('grabbing'); return
    }
    const k = pick(e);
    if (e.pointerType !== 'mouse') {if (k && sticky === k) go(k); else {sticky = k; hover = k} return} // [lightspeed] go
    if (k) go(k); // [lightspeed] go
  });
  document.addEventListener('visibilitychange', () => {if (!document.hidden && running) requestAnimationFrame(tick)});
  J = createJump({R, scene, cam, ships, reduce, open, close, opened: () => opened}); // [lightspeed]
  J.hook({stop() {running = false}, render() {render(last + 1 / 60)}, go() {if (!running) {running = true; requestAnimationFrame(tick)}}}); // [lightspeed]
  return true;
}
function size() {
  const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(w, h, false);
  cam.aspect = w / h; cam.fov = w / h < .8 ? 50 : 35; cam.updateProjectionMatrix();
}
function pick(e) {
  const v = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(v, cam);
  const h = ray.intersectObjects(ships.map(s => s.hit), false); return h.length ? h[0].object.userData.key : null;
}
const tmp = V(), tmp2 = V(), fwd = V();
function station(key, aspect) {
  const S = STATION[key], f = clamp((aspect - .7) / (1.25 - .7)), a = S.t, b = S.w;
  return [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f), mix(a[3], b[3], f)];
}
function render(t) {
  const dt = clamp(t - last, 0, .05); last = t; const aspect = cam.aspect, lt = t - t0;
  mouse.sx += (mouse.x - mouse.sx) * .04; mouse.sy += (mouse.y - mouse.sy) * .04;
  for (const s of ships) {
    const S = STATION[s.key], [x, y, z, yaw] = station(s.key, aspect), q = s.seed;
    const a = reduce ? 1 : easeOut(clamp((lt - S.delay) / S.dur)), w = reduce ? 0 : S.wander, live = reduce ? 0 : 1;
    fwd.set(Math.cos(yaw), 0, -Math.sin(yaw));
    tmp.set(x + Math.sin(t * .19 + q) * .8 * w, y + Math.sin(t * .31 + q * 2) * .45 * w, z + Math.sin(t * .15 + q) * 1.2 * w);
    tmp2.copy(tmp).addScaledVector(fwd, -90 * S.s * (key2scale(s.key))).add(V(0, 0, -70));
    s.outer.position.lerpVectors(tmp2, tmp, a);
    const away = opened && opened !== s.key ? 1 : 0; s.away += (away - s.away) * (reduce ? 1 : .025);
    if (s.away > .001) {const o = ships.find(o => o.key === opened) || s; const d = V().subVectors(s.outer.position, o.outer.position); d.y *= .6; d.normalize();
      s.outer.position.addScaledVector(d, easeIO(clamp(s.away)) * 26 * Math.max(1, -s.outer.position.z / 40)).add(V(0, 0, -30 * easeIO(clamp(s.away))))}
    const want = (hover === s.key && !opened ? 1 : 0); s.hov += (want - s.hov) * .08;
    const face = s.key === 'rovner' ? -.28 : .28;
    s.outer.rotation.set(Math.sin(t * .23 + q) * .02 * live, yaw + Math.sin(t * .11 + q) * .05 * live + s.hov * face * (s.key === 'about' ? .3 : 1), Math.sin(t * .37 + q) * .045 * live + (1 - a) * .25 * Math.sign(-yaw || 1), 'YXZ');
    s.outer.scale.setScalar(1 + s.hov * .03);
    if (FILM) {const h = easeIO(clamp(s.hov)); s.outer.position.add(V(-2.2 * h, .8 * h, 7 * h)); s.outer.rotation.z += -.22 * h}
    const boost = 1 + (1 - a) * 1.8, flick = 1 + Math.sin(t * 37 + q * 9) * .04 + Math.sin(t * 23 + q) * .03;
    for (const g of s.glows) g.scale.setScalar(g.userData.base * boost * flick);
    for (const b of s.blink) {const p = ((t * b.rate + b.phase) % 1); const v = b.hard ? (p < .08 ? 1 : 0) : Math.pow(Math.max(0, Math.sin(p * PI * 2)), 6);
      b.s.material.opacity = b.s.userData.op * v; b.s.scale.setScalar(b.s.userData.base * (.6 + .4 * v))}
  }
  // camera: gentle parallax; when a ship is open it flies in and frames it beside the panel
  const goal = V(mouse.sx * 1.4, -mouse.sy * .8, 0), look = V(mouse.sx * .6, -mouse.sy * .4, -50);
  if (opened) {
    const s = ships.find(s => s.key === opened); s.outer.updateMatrixWorld(); const c = s.box.getCenter(V()).applyMatrix4(s.inner.matrixWorld);
    const vf = Math.tan(cam.fov * PI / 360), narrow = aspect < .8, r = s.radius;
    const dist = r / (vf * Math.min(narrow ? .44 : .92, (narrow ? .86 : .6) * aspect)) * orb.zs;
    const dir = V(0, 0, 0).sub(c).normalize().add(V(narrow ? 0 : .12, .16, 0)).normalize();
    goal.copy(c).addScaledVector(dir, dist);
    const right = V().crossVectors(V().subVectors(c, goal).normalize(), V(0, 1, 0)).normalize(), up = V(0, 1, 0);
    look.copy(c);
    const off = narrow ? 1 : clamp((orb.zs - .32) / .68); // zooming in drifts the ship to the middle of its space
    if (narrow) look.addScaledVector(up, -.46 * dist * vf * off); else look.addScaledVector(right, .32 * dist * vf * aspect * off);
  }
  // orbit: momentum, zoom easing, and turning the open ship (returns home once it is closed)
  if (opened && !orb.drag && (Math.abs(orb.vx) + Math.abs(orb.vy)) > 1e-5 && !reduce) {orbTurn(orb.vx, orb.vy); orb.vx *= .92; orb.vy *= .92}
  if (!opened) {orb.zoom = 1; orb.q.slerp(qI, reduce ? 1 : .06); orb.vx = orb.vy = 0}
  orb.zs += (orb.zoom - orb.zs) * (reduce ? 1 : .14);
  $('fleet').classList.toggle('zoomed', !!opened && orb.zs < .82);
  for (const s of ships) {
    const live = s.key === opened || !opened ? 1 : 0;
    if (live && orb.q.w < .999999) {s.outer.updateMatrixWorld(); qA.copy(s.outer.quaternion).invert(); s.inner.quaternion.copy(qA).multiply(orb.q).multiply(s.outer.quaternion)}
    else if (s.inner.quaternion.w < .999999) s.inner.quaternion.slerp(qI, .1);
  }
  const k = reduce ? 1 : (opened ? (orb.used ? .09 : .045) : .03);
  const snap = J && J.snap(); // [lightspeed] land with the camera already in place
  camPos.lerp(goal, snap ? 1 : k); camLook.lerp(look, snap ? 1 : k); cam.position.copy(camPos); cam.lookAt(camLook);
  if (J && J.active) J.draw(); else R.render(scene, cam); // [lightspeed]
  hud(lt); if (FILM) filmCredit(!opened && !(J && J.active) ? hover : null);
}
const key2scale = () => 1;
function hud(lt) {
  const el = $('hud'), k = opened ? null : hover, s = k && ships.find(s => s.key === k);
  if (!s || lt < STATION[k].delay + STATION[k].dur * .7) {el.classList.remove('on'); return}
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const b = s.box;
  for (const q of s.pts) {tmp.copy(q).applyMatrix4(s.inner.matrixWorld).project(cam);
    const px = (tmp.x + 1) / 2 * innerWidth, py = (1 - tmp.y) / 2 * innerHeight; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py)}
  const pad = 14; x0 = Math.max(8, x0 - pad); y0 = Math.max(70, y0 - pad); x1 = Math.min(innerWidth - 8, x1 + pad); y1 = Math.min(innerHeight - 8, y1 + pad);
  const br = $('hud-box'); br.style.transform = `translate(${x0}px,${y0}px)`; br.style.width = (x1 - x0) + 'px'; br.style.height = (y1 - y0) + 'px';
  const lab = $('hud-lab'), lw = lab.offsetWidth, lh = lab.offsetHeight;
  let lx = clamp(x0, 12, innerWidth - lw - 12), ly = y1 + 12; if (ly + lh > innerHeight - 64) ly = y0 - lh - 12; ly = Math.max(70, ly);
  lab.style.transform = `translate(${lx}px,${ly}px)`;
  if (el.dataset.k !== k) {el.dataset.k = k; const d = DATA[k]; $('hud-k').textContent = d.kicker; $('hud-n').textContent = d.name; $('hud-l').textContent = d.line;
    el.classList.remove('on'); void el.offsetWidth}
  $('hud-c').textContent = matchMedia('(hover: hover)').matches ? 'Click to open' : 'Tap again to open';
  el.classList.add('on');
}
let paused = false;
function tick(now) {if (!running || document.hidden) return; if (!paused || (J && J.active)) render(frozen ?? now / 1000); requestAnimationFrame(tick)} // [lightspeed] keep drawing mid-jump
function open(k) {
  // on Webflow each project is its own page: the jump ends by going there
  if (window.BORING_ROUTES && window.BORING_ROUTES[k]) {try {sessionStorage.setItem('boring-jump', String(Date.now()))} catch (e) {} location.assign(window.BORING_ROUTES[k]); return}
  if (opened !== k) {orb.q.identity(); for (const s of ships) s.inner.quaternion.identity()} orb.zoom = 1; orb.vx = orb.vy = 0;
  opened = k; sticky = null; hover = k; const d = DATA[k], p = $('panel');
  $('pn-k').textContent = d.kicker; $('pn-t').textContent = d.name; $('pn-b').textContent = d.body;
  $('pn-d').innerHTML = ''; for (const x of d.did) {const li = document.createElement('li'); if (Array.isArray(x)) {const b = document.createElement('b'); b.textContent = x[0]; const sp = document.createElement('span'); sp.textContent = x[1]; li.append(b, sp)} else li.textContent = x; $('pn-d').appendChild(li)}
  const a = $('pn-a'); if (d.link) {a.hidden = false; a.textContent = d.link[0]; a.href = d.link[1]; a.target = d.link[1].startsWith('http') ? '_blank' : ''} else a.hidden = true;
  p.hidden = false; requestAnimationFrame(() => p.classList.add('on')); $('fleet').classList.add('is-open');
  const sc = window.__scene && window.__scene.has(k); $('fleet').classList.toggle('has-scene', !!sc);
  if (sc) {window.__scene.show(k); setTimeout(() => {if (opened === k) paused = true}, 200)} else {window.__scene && window.__scene.hide(); paused = false}
  document.querySelectorAll('#fl-nav button').forEach(b => b.setAttribute('aria-current', b.dataset.k === k ? 'true' : 'false'));
  setTimeout(() => $('pn-x').focus({preventScroll: true}), 50);
}
// [lightspeed] clicks and taps jump to the project; closing drops back out at the fleet
function go(k) {if (J && J.active) return; if (opened === k) return; if (J) J.start(k); else open(k)}
function leave() {if (J) J.leave(); else close()}
function orbReset() {orb.zoom = 1; orb.vx = orb.vy = 0; const q0 = orb.q.clone(), t = performance.now();
  (function step() {const f = clamp((performance.now() - t) / 500); orb.q.slerpQuaternions(q0, qI, easeIO(f)); if (f < 1 && opened) requestAnimationFrame(step)})()}
function close() {
  const k = opened; opened = null; hover = null; const p = $('panel'); p.classList.remove('on'); $('fleet').classList.remove('is-open', 'has-scene');
  window.__scene && window.__scene.hide(); paused = false;
  document.querySelectorAll('#fl-nav button').forEach(b => b.setAttribute('aria-current', 'false'));
  setTimeout(() => {if (!opened) p.hidden = true}, 600);
  const nb = document.querySelector(`#fl-nav button[data-k="${k}"]`); nb && nb.focus({preventScroll: true});
}

window.__fleet = {
  start() {
    loading.then(() => this._start());
  },
  _start() {
    if (!R && !init()) return;
    $('fleet').classList.add('on'); $('fleet').removeAttribute('aria-hidden');
    t0 = performance.now() / 1000; last = t0; running = true; requestAnimationFrame(tick);
  },
  stop() {running = false; J && J.home(); opened && close(); /* [lightspeed] J.home() */ $('fleet').classList.remove('on'); $('fleet').setAttribute('aria-hidden', 'true')},
  open, close, jump: k => go(k), leave: () => leave(), // [lightspeed] jump: with the effect; leave: close with the arrival
  hover(k) {hover = k; sticky = k},
  // for checking: draw one exact moment (seconds since start) with the loop stopped
  orbit(dx = 0, dy = 0, zoom = 1) {orbTurn(dx, dy); orb.zoom = orb.zs = clamp(zoom, .32, 1.7); orbUsed()},
  still(sec, mx = 0, my = 0, n = 120) {running = false; $('fleet').classList.add('still'); mouse.x = mouse.sx = mx; mouse.y = mouse.sy = my; for (let i = 0; i < n; i++) render(t0 + sec - (n - 1 - i) / 60)},
};
document.addEventListener('keydown', e => {
  if (J && J.active) {if (e.key === 'Escape') J.abort(); return} // [lightspeed] Esc mid-jump lands back at the fleet
  if (!opened) return; if (e.key === 'Escape') return leave(); // [lightspeed] leave
  if (e.target.closest && e.target.closest('input,textarea')) return;
  const a = .26, m = {ArrowLeft: [-a, 0], ArrowRight: [a, 0], ArrowUp: [0, -a], ArrowDown: [0, a]}[e.key];
  if (m) {e.preventDefault(); orb.vx = m[0] * .08; orb.vy = m[1] * .08; orbTurn(m[0] * .6, m[1] * .6); orbUsed()}
  else if (e.key === '+' || e.key === '=') {orbZoom(.8); orbUsed()} else if (e.key === '-' || e.key === '_') {orbZoom(1.25); orbUsed()} else if (e.key === '0') orbReset();
});
document.querySelectorAll('#fl-nav button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('mouseenter', () => {if (!opened) hover = k}); b.addEventListener('mouseleave', () => {if (!opened && !sticky) hover = null});
  b.addEventListener('focus', () => {if (!opened && b.matches(':focus-visible')) hover = k}); b.addEventListener('blur', () => {if (!opened && !sticky) hover = null});
  b.addEventListener('click', () => go(k)); // [lightspeed] go
});
$('pn-x').addEventListener('click', () => leave()); // [lightspeed] leave
$('hud-lab').addEventListener('click', () => {const k = $('hud').dataset.k; if (k) go(k)}); // [lightspeed] go
