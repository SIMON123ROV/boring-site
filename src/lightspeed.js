// Jump to lightspeed, as in the original films. Clicking a ship: its engines brighten and it shoots off into the
// distance. Cut to the view ahead: the stars stretch into white lines. Cut to the tunnel: grey-blue, with large black
// areas, rushing past without turning. Then the drop-out: the lines come out of the tunnel and shorten back into stars.
// Closing a project drops out at the fleet and the ship arrives out of the distance. No sound.
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const lin = (a, b, x) => clamp((x - a) / (b - a)), sm = (a, b, x) => {const t = lin(a, b, x); return t * t * (3 - 2 * t)};
const eIn = x => x * x * x, eOut = x => 1 - Math.pow(1 - x, 3), eOut5 = x => 1 - Math.pow(1 - x, 5);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// beat sheet, seconds from the click
const T = {flare: .22, gone: .56, cut: .62, still: .62, str: .66, tun: 1.5, open: 1.5, out: 2.04, land: 2.5, end: 2.6};
const TA = {lines: .14, land: .56, stop: .74, end: .8};   // arriving back at the fleet when a project is closed
const TF = {open: .16, end: .36};   // reduced motion: a plain fade

/* ---------- shaders ---------- */
const FULL_VS = `varying vec2 vP; void main(){vP=position.xy;gl_Position=vec4(position.xy,0.,1.);}`;
const STAR_VS = `attribute vec2 aD; attribute vec4 aP; attribute float aX;
uniform vec2 uRes,uC; uniform float uDpr,uS,uSt,uMode,uL,uBoost,uAlpha,uExtra,uTint,uGrow,uFlip,uDens;
varying vec2 vQ; varying float vHl,vRad,vI,vTint;
void main(){
  float z=aP.z; vec2 d=aD*uFlip, head, tail;
  if(uMode<.5){vec2 D=d*z; head=D/max(z-uS,.02); tail=D/max(z-uSt,.02);}   // flying in: each star slides out along its own line of sight
  else {head=d; tail=d*(1.-uL*aP.w);}                                        // dropping out: streaks shrink back onto the stars
  head*=uDpr; tail*=uDpr;
  vec2 dv=head-tail; float len=length(dv); vec2 n=len>1e-3?dv/len:vec2(1.,0.), pp=vec2(-n.y,n.x);
  float rad=max(aP.x*uDpr*(1.+uGrow),.5), hw=rad+1.5, hl=len*.5;
  vec2 q=vec2(position.x*(hl+hw),position.y*hw), px=uC*uDpr+(head+tail)*.5+n*q.x+pp*q.y;
  vec2 ndc=px/(uRes*uDpr)*2.-1.; gl_Position=vec4(ndc.x,-ndc.y,0.,1.);
  vQ=q; vHl=hl; vRad=rad; vTint=uTint;
  float k=hl/(hl+14.*uDpr);   // 0 for a point, toward 1 for a long streak
  vI=aP.y*mix(uExtra,1.,aX)*uAlpha*(1.+uBoost*k)*mix(1.,uDens,k);
}`;
const STAR_FS = `varying vec2 vQ; varying float vHl,vRad,vI,vTint;
void main(){
  float d=length(vec2(max(abs(vQ.x)-vHl,0.),vQ.y)), cov=clamp(vRad+.5-d,0.,1.);
  float al=vHl>.01?clamp(vQ.x/vHl*.5+.5,0.,1.):1.;
  float A=clamp(vI*cov*mix(.4,1.,al),0.,1.);
  gl_FragColor=vec4(mix(vec3(1.),vec3(.7,.83,1.),vTint*(1.-.75*al))*A,A);
}`;
// a soft glow around a point, a line (A to B) or a ring, added on top
const GLOW_FS = `varying vec2 vP; uniform vec2 uRes,uA,uB; uniform float uSig,uRing,uI; uniform vec3 uCol;
void main(){
  vec2 p=vec2(vP.x*.5+.5,.5-vP.y*.5)*uRes, ab=uB-uA; float l=dot(ab,ab);
  float d=length(p-uA-ab*(l>0.?clamp(dot(p-uA,ab)/l,0.,1.):0.)); if(uRing>0.)d=abs(length(p-uA)-uRing);
  float I=uI*(exp(-d*d/(uSig*uSig))+.3*exp(-d/(uSig*4.)));
  gl_FragColor=vec4(uCol*I,clamp(I,0.,1.));
}`;
const VEIL_FS = `uniform float uA; void main(){gl_FragColor=vec4(0.,0.,0.,uA);}`;
// the tunnel, as in the first film: grey-blue light broken into angular cells, with large black areas,
// rushing toward you along a straight tube and never turning
const TUN_FS = `varying vec2 vP; uniform vec2 uRes; uniform float uT,uSw;
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
// cells: distance to nearest and second-nearest point, and the nearest cell's own random value
vec3 cell(vec2 p){vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.,v=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g),r=g+o-f;float d=max(abs(r.x),abs(r.y))*.6+length(r)*.4;
    if(d<d1){d2=d1;d1=d;v=h2(i+g+17.).x;}else if(d<d2)d2=d;}
  return vec3(d1,d2,v);}
float fbm(vec3 p){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n3(p);p=p*2.03+vec3(5.1,1.7,9.3);w*=.5;}return s;}
void main(){
  vec2 p=vP*uRes/min(uRes.x,uRes.y); float r=length(p), an=atan(p.y,p.x), a=an/6.2831853+.5;
  float z=.3/(r+.03)-uT;                                    // depth along the tube: everything rushes toward you
  vec2 ca=vec2(cos(an),sin(an));
  // large amorphous masses of light with wide black gaps between them
  float m=fbm(vec3(ca*1.7,z*.42));
  float lit=smoothstep(.44,.6,m);
  // inside them, angular cells drawn out along the direction of travel
  vec3 c=cell(vec2(a*26.,z*1.1)), c2=cell(vec2(a*54.,z*2.3)+9.);
  float edge=smoothstep(.0,.09,c.y-c.x);
  float v=lit*(.5+.5*c.z)*mix(.78,1.,edge) + .12*lit*c2.z*(1.-smoothstep(.0,.05,c2.y-c2.x));
  v*=.75+.5*fbm(vec3(ca*5.,z*1.3+4.));
  vec3 col=mix(vec3(0.),vec3(.26,.32,.42),smoothstep(.06,.4,v));
  col=mix(col,vec3(.58,.66,.8),smoothstep(.4,.75,v));
  col=mix(col,vec3(.9,.93,.98),smoothstep(.78,1.05,v));
  col*=smoothstep(.02,.3,r);                                        // the far end of the tube is dark
  gl_FragColor=vec4(col,1.);
}`;
const COMP_FS = `varying vec2 vP; uniform sampler2D uTex; uniform vec2 uRes; uniform float uA,uRad;
void main(){vec3 c=texture2D(uTex,vP*.5+.5).rgb; float r=length(vP*uRes/min(uRes.x,uRes.y));
  float A=uA*(1.-smoothstep(uRad*.55,uRad,r)); gl_FragColor=vec4(c*A,A);}`;

export function createJump(api) {
  const {R, scene, cam, ships, reduce} = api;
  const $ = id => document.getElementById(id), fl = $('fleet'), panel = $('panel'), starsEl = $('stars');
  const PRE = {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor};
  const ADD = {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor};
  const mat = (fs, u, bl, vs = FULL_VS) => new THREE.ShaderMaterial({vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, transparent: true, ...bl});
  const quadG = new THREE.PlaneGeometry(2, 2), ocam = new THREE.Camera();
  const quad = (m, o) => {const q = new THREE.Mesh(quadG, m); q.frustumCulled = false; q.renderOrder = o; return q};
  const res = new THREE.Vector2(), U = v => ({value: v});

  // stars: one quad per star, stretched in the vertex shader
  const sg = new THREE.InstancedBufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]);
  const starU = () => ({uRes: U(res), uC: U(new THREE.Vector2()), uDpr: U(1), uS: U(0), uSt: U(0), uMode: U(0), uL: U(0), uBoost: U(0), uAlpha: U(1), uExtra: U(0), uTint: U(0), uGrow: U(0), uFlip: U(1), uDens: U(1)});
  const starA = mat(STAR_FS, starU(), ADD, STAR_VS), starB = mat(STAR_FS, starU(), ADD, STAR_VS); starA.side = starB.side = THREE.DoubleSide;
  const sA = new THREE.Mesh(sg, starA), sB = new THREE.Mesh(sg, starB); sA.frustumCulled = sB.frustumCulled = false; sA.renderOrder = 2; sB.renderOrder = 3;
  const glowM = () => mat(GLOW_FS, {uRes: U(res), uA: U(new THREE.Vector2()), uB: U(new THREE.Vector2()), uSig: U(10), uRing: U(0), uI: U(0), uCol: U(new THREE.Color(1, 1, 1))}, ADD);
  const G = {flare: glowM(), trail: glowM(), burst: glowM(), ring: glowM(), ghost: glowM(), light: glowM(), white: glowM()};
  const veilM = mat(VEIL_FS, {uA: U(0)}, PRE);
  const tunM = new THREE.ShaderMaterial({vertexShader: FULL_VS, fragmentShader: TUN_FS, uniforms: {uRes: U(new THREE.Vector2()), uT: U(0), uSw: U(0)}, depthTest: false, depthWrite: false});
  const tunScene = new THREE.Scene(); tunScene.add(quad(tunM, 0));
  let rt = new THREE.WebGLRenderTarget(4, 4, {depthBuffer: false});
  const compM = mat(COMP_FS, {uTex: U(rt.texture), uRes: U(res), uA: U(0), uRad: U(9)}, PRE);
  // under: drawn before the ships; overS: after them
  const under = new THREE.Scene(), overS = new THREE.Scene(), tunUnder = quad(compM, 1), tunOver = quad(compM, 5), veilQ = quad(veilM, 1), GQ = {};
  under.add(tunUnder, sA); overS.add(veilQ, sB, tunOver);
  ['flare', 'trail', 'ghost', 'ring', 'burst', 'light', 'white'].forEach((k, i) => overS.add(GQ[k] = quad(G[k], 10 + i)));

  /* ---------- the star list: the same stars the intro drew, so the swap is invisible ---------- */
  let sw = 0, sh = 0, nReal = 0;
  function buildStars() {
    const w = innerWidth, h = innerHeight; if (w === sw && h === sh && nReal) return; sw = w; sh = h;
    let list = window.__starList; let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (!list || !list.length) {list = []; for (let i = 0; i < w * h / 2500; i++) list.push([rnd() * w, rnd() * h, .45 + rnd() * .6, .2 + rnd() * .3])}
    // a phone's sky is much denser than a laptop's: top up thin skies with faint stars, and dim streaks in dense ones
    const mpx = w * h / 1e6, dens = list.length / mpx, extra = Math.round(Math.max(mpx * 520 - list.length, mpx * 60)), n = list.length + extra;
    starA.uniforms.uDens.value = starB.uniforms.uDens.value = clamp(Math.sqrt(380 / dens), .3, 1); D = new Float32Array(n * 2), P = new Float32Array(n * 4), X = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const real = i < list.length, s = real ? list[i] : [rnd() * w, rnd() * h, .4 + rnd() * .5, .12 + rnd() * .2];
      D[i * 2] = s[0] - w / 2; D[i * 2 + 1] = s[1] - h / 2;
      P[i * 4] = s[2]; P[i * 4 + 1] = s[3]; P[i * 4 + 2] = 1.08 + rnd() * 2.4; P[i * 4 + 3] = .55 + rnd() * .45; X[i] = real ? 1 : 0;
    }
    sg.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 2)); sg.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
    sg.setAttribute('aX', new THREE.InstancedBufferAttribute(X, 1)); sg.instanceCount = n; nReal = list.length;
  }
  let flip = 1; // 1: the fleet's sky; -1: the same sky turned over, i.e. somewhere else
  const showStars = (on, f = flip) => {starsEl.style.visibility = on ? '' : 'hidden'; starsEl.style.transform = f < 0 ? 'rotate(180deg)' : ''};

  const hush = () => {};

  /* ---------- state ---------- */
  let j = null, snapCam = false, fin = null, F = null;
  const now = () => performance.now() / 1000, time = () => j.manual != null ? j.manual : now() - j.t0;
  const narrow = () => matchMedia('(max-width:700px),(max-aspect-ratio:4/5)').matches;
  const shipOf = k => ships.find(s => s.key === k);

  function begin(mode, k, manual) {
    const s = shipOf(k); if (!s) return false;
    j = {mode, k, s, t0: now(), manual: manual ? 0 : null, did: false, from: 1, to: 1, fromOpen: false, starsHidden: false};
    buildStars();
    return true;
  }
  function start(k, manual) {
    if (j || !shipOf(k)) return false;
    const wasOpen = api.opened();
    if (wasOpen) api.close();
    begin(reduce ? 'fade' : 'in', k, manual);
    fl.classList.add('jumping');
    if (!reduce && !manual && window.__jumpSound) window.__jumpSound(wasOpen ? .62 : 0);
    for (const e of uis()) e.style.opacity = '0';
    if (wasOpen && !reduce) {j.fromOpen = true; j.t0 -= T.still; if (j.manual != null) j.manual = T.still}
    return true;
  }
  function leave(manual) {
    if (j) return abort();
    const k = api.opened(); if (!k) return;
    api.close();
    if (reduce) {flip = 1; showStars(true); return}
    begin('arrive', k, manual); fl.classList.add('arriving');
    for (const o of ships) o.away = 0; snapCam = true;
  }
  function restoreShip(s) {
    if (!s) return; s.outer.visible = true;
    for (const g of s.glows) g.material.opacity = g.userData.op;
  }
  function finish() {
    const was = j; j = null; restoreShip(was.s);
    flip = was.mode === 'fade' ? flip : was.to; showStars(true);
    fl.classList.remove('jumping', 'arriving'); uiReset();
  }
  function abort() {
    if (!j) return; const was = j; j = null; restoreShip(was.s); hush();
    fl.classList.remove('jumping', 'arriving'); uiReset();
    if (api.opened()) {api.close(); requestAnimationFrame(() => {if (!api.opened()) panel.classList.remove('on')})} // open() adds .on a frame late
    for (const o of ships) o.away = 0; flip = 1; showStars(true); snapCam = true;
  }

  /* ---------- helpers for the outside view ---------- */
  const tv = V(), fwd = V(), q2 = new THREE.Vector2();
  function scr(p, out = new THREE.Vector2()) {tv.copy(p).project(cam); if (tv.z > 1) return out.set(-1e4, -1e4); return out.set((tv.x + 1) / 2 * innerWidth, (1 - tv.y) / 2 * innerHeight)}
  const local = (s, x) => {const c = s.box.getCenter(V()); return s.outer.localToWorld(V(x, c.y, c.z))};
  // stretch a ship along its heading: anchor 1 keeps the tail in place (leaving), -1 keeps the nose (arriving)
  function smear(s, k, shift, anchor) {
    const L = s.box.max.x - s.box.min.x; fwd.set(1, 0, 0).applyQuaternion(s.outer.quaternion);
    s.outer.scale.x *= k; s.outer.position.addScaledVector(fwd, anchor * L * .5 * (k - 1) + shift);
  }
  // how far a ship may smear along dir: up to maxL ship lengths, keeping the end on screen and well clear of the camera
  function reach(s, dir, maxL) {
    const L = s.box.max.x - s.box.min.x, p0 = local(s, dir > 0 ? s.box.max.x : s.box.min.x); fwd.set(dir, 0, 0).applyQuaternion(s.outer.quaternion);
    const m = 30, p = V(), q = new THREE.Vector2();
    for (const f of [1, .75, .55, .4, .28, .18]) {
      p.copy(p0).addScaledVector(fwd, maxL * L * f); scr(p, q);
      const near = V().subVectors(p, cam.position).length() < .55 * V().subVectors(p0, cam.position).length();
      if (!near && q.x > m && q.x < innerWidth - m && q.y > m && q.y < innerHeight - m) return maxL * L * f;
    }
    return .12 * maxL * L;
  }
  const shipPx = s => {const a = scr(local(s, s.box.min.x)), b = scr(local(s, s.box.max.x)); return Math.max(24, a.distanceTo(b))};
  function glow(g, a, b, sig, I, col, ring = 0) {const u = g.uniforms; u.uA.value.copy(a); u.uB.value.copy(b || a); u.uSig.value = sig; u.uI.value = I; u.uRing.value = ring; u.uCol.value.setRGB(...col)}
  const C = () => new THREE.Vector2(innerWidth / 2, innerHeight / 2);

  function setStars(m, o) {for (const mm of [starA, starB]) {const u = mm.uniforms; u.uC.value.copy(C()); u.uDpr.value = R.getPixelRatio(); for (const k in o) u[k].value = o[k]} m && (m.uniforms.uAlpha.value = o.uAlpha)}
  function tunnel(t, alpha, rad, over) {
    const pr = R.getPixelRatio(), w = Math.max(2, Math.ceil(innerWidth * pr / 4)), h = Math.max(2, Math.ceil(innerHeight * pr / 4));
    if (rt.width !== w || rt.height !== h) {rt.setSize(w, h); compM.uniforms.uTex.value = rt.texture}
    tunM.uniforms.uRes.value.set(w, h); tunM.uniforms.uT.value = t; tunM.uniforms.uSw.value = t * .3;
    R.setRenderTarget(rt); R.render(tunScene, ocam); R.setRenderTarget(null);
    compM.uniforms.uA.value = alpha; compM.uniforms.uRad.value = rad; tunUnder.visible = !over; tunOver.visible = over;
  }
  function reset() {
    for (const k in G) G[k].uniforms.uI.value = 0; veilM.uniforms.uA.value = 0; compM.uniforms.uA.value = 0;
    starA.uniforms.uAlpha.value = starB.uniforms.uAlpha.value = 0; tunUnder.visible = tunOver.visible = false;
  }
  const uis = () => [panel, $('st-ui')].filter(Boolean);
  function panelIn(p) {
    panel.style.transform = p >= 1 ? '' : narrow() ? `translateY(${28 * (1 - eOut(p))}px)` : `translateX(${28 * (1 - eOut(p))}px)`;
    for (const e of uis()) e.style.opacity = String(p);
  }
  const uiReset = () => {for (const e of uis()) e.style.opacity = e.style.transform = ''};

  /* ---------- one frame ---------- */
  // A project view that draws on this same canvas (the About statue) calls over() after each of its frames;
  // while it does, the fleet's frame leaves the canvas to it and the jump is painted on top from over().
  let extAt = -9;
  const external = () => j && j.did && now() - extAt < .25;
  function draw() {const r = step(); if (r && !external()) paint(true, r)}
  function over() {if (!j) return; extAt = now(); const r = step(); if (r) {r.drawFleet = false; paint(false, r)}}
  function step() {
    res.set(innerWidth, innerHeight); buildStars(); reset();
    const t = time(), s = j.s, hasScene = !!(window.__scene && window.__scene.has(j.k));
    let drawFleet = true, dolly = 0;
    if (j.mode === 'fade') {
      if (t >= TF.open && !j.did) {j.did = true; api.open(j.k); snapCam = true; F && F.render(); return null}
      if (t >= TF.end) return finishFrame();
      veilM.uniforms.uA.value = t < TF.open ? sm(0, TF.open, t) : 1 - sm(TF.open, TF.end, t);
      panelIn(lin(TF.open, TF.end, t)); drawFleet = !(hasScene && j.did);
    } else if (j.mode === 'in') {
      if (t >= T.open && !j.did) {j.did = true; api.open(j.k); for (const o of ships) if (o !== s) o.away = 1; snapCam = true; F && F.render(); return null} // redraw with the camera in place
      if (t >= T.end) return finishFrame();
      if (!j.starsHidden) {j.starsHidden = true; showStars(false)}
      const veil = j.fromOpen ? 1 : sm(T.still - .02, T.str + .2, t);
      if (t < T.out) {
        // outside: the engines brighten and the ship shoots off into the distance; a brief point of light where it went
        if (!j.fromOpen && t < T.cut) {
          const fl0 = sm(0, T.flare, t), px = shipPx(s);
          for (const g of s.glows) {g.scale.multiplyScalar(1 + 1.6 * fl0); g.material.opacity = Math.min(1, g.userData.op * (1 + 1.5 * fl0))}
          if (!j.dir) {
            fwd.set(1, 0, 0).applyQuaternion(s.outer.quaternion);
            const awayV = V().subVectors(s.outer.position, cam.position).normalize();
            j.dir = fwd.clone().add(awayV.multiplyScalar(fwd.dot(awayV) < .35 ? 1.4 : .3)).normalize();
            j.L = s.box.max.x - s.box.min.x;
          }
          const gp = lin(T.flare - .04, T.gone, t), d = j.L * 90 * (Math.exp(5.2 * gp * gp) - 1) / (Math.exp(5.2) - 1);
          s.outer.position.addScaledVector(j.dir, d); s.outer.visible = t < T.gone; s.outer.updateMatrixWorld(true);
          const rear = scr(local(s, s.box.min.x));
          glow(G.flare, rear, null, Math.max(3, shipPx(s) * .05), 1.3 * fl0 * (1 - lin(T.gone - .1, T.gone, t)), [1, .93, .86]);
          if (j.vanish == null && t >= T.gone - .02) j.vanish = scr(s.outer.localToWorld(s.box.getCenter(V())));
          const ft = t - T.gone; if (j.vanish && ft >= 0) glow(G.burst, j.vanish, null, 2.2, 1.6 * Math.exp(-ft / .025), [1, 1, 1]);
        } else s.outer.visible = false;
        // cut: the view ahead. The stars stretch into white lines, each line growing out from its star
        const cut = j.fromOpen || t >= T.cut, st = lin(T.str, T.tun, t);
        const S = .97 * Math.pow(st, 2.2);
        setStars(null, {uMode: 0, uS: S, uSt: 0, uBoost: 1.4 * st, uTint: 0, uExtra: sm(T.str, T.tun, t) * .6, uGrow: .25 * st, uFlip: 1, uAlpha: 1});
        starB.uniforms.uAlpha.value = cut && t < T.tun ? 1 : 0; starA.uniforms.uAlpha.value = 0;
        veilM.uniforms.uA.value = cut ? 1 : 0;
        // cut: the tunnel
        if (t >= T.tun) tunnel(1.6 * (t - T.tun), 1, 9, true);
        drawFleet = !cut;
      } else {
        // dropping out: the lines come out of the tunnel and shorten into stars, without turning
        const ot = t - T.out, L = .9 * (1 - eOut(lin(T.out + .04, T.land, t)));
        tunnel(1.6 * (T.out - T.tun) + 1.6 * ot, 1 - lin(T.out, T.out + .09, t), 9, false);
        const fadeOut = hasScene ? 1 - sm(T.land - .02, T.end, t) : 1;
        setStars(null, {uMode: 1, uL: L, uS: 0, uSt: 0, uBoost: 1.1 * L, uTint: 0, uExtra: L * L * .6, uGrow: .25 * L, uFlip: 1, uAlpha: fadeOut});
        starA.uniforms.uAlpha.value = t < T.land || hasScene ? fadeOut : 0; starB.uniforms.uAlpha.value = 0;
        if (t >= T.land && !hasScene && !j.starsShown) {j.starsShown = true; showStars(true, 1)}
        s.outer.visible = !hasScene;
        drawFleet = !hasScene;
        panelIn(sm(T.land - .1, T.end + .3, t));
      }
    } else if (j.mode === 'arrive') {
      // dropping out at the fleet: a moment of tunnel, the lines shorten into stars, then the ship arrives out of the
      // distance and pulls up in its place
      if (t >= TA.end) return finishFrame();
      if (!j.starsHidden) {j.starsHidden = true; showStars(false)}
      const L = .9 * (1 - eOut(lin(TA.lines, TA.land, t))), inTun = t < TA.lines;
      if (t < TA.lines + .09) tunnel(1.6 * t, 1 - lin(TA.lines, TA.lines + .09, t), 9, true);
      setStars(null, {uMode: 1, uL: L, uS: 0, uSt: 0, uBoost: 1.1 * L, uTint: 0, uExtra: L * L * .6, uGrow: .25 * L, uFlip: 1, uAlpha: 1});
      starB.uniforms.uAlpha.value = t < TA.land ? 1 : 0; starA.uniforms.uAlpha.value = 0;
      veilM.uniforms.uA.value = t < TA.land ? 1 : 0;
      if (t >= TA.land && !j.starsShown) {j.starsShown = true; showStars(true, 1)}
      const ap = lin(TA.land, TA.stop, t); s.outer.visible = t >= TA.land;
      if (t >= TA.land) {
        if (!j.dir) {fwd.set(1, 0, 0).applyQuaternion(s.outer.quaternion); const awayV = V().subVectors(s.outer.position, cam.position).normalize();
          j.dir = fwd.clone().negate().add(awayV.multiplyScalar(.9)).normalize(); j.L = s.box.max.x - s.box.min.x}
        const d = j.L * 90 * Math.pow(1 - eOut5(ap), 2.2); s.outer.position.addScaledVector(j.dir, d); s.outer.updateMatrixWorld(true);
      }
      drawFleet = t >= TA.land;
    }
    return {drawFleet, dolly};
  }
  // composite: stars and tunnel (behind), the fleet, then veil, stars, tunnel and light (in front)
  function paint(clear, {drawFleet, dolly}) {
    for (const k in G) GQ[k].visible = G[k].uniforms.uI.value > .002;   // full-screen passes that add nothing are skipped
    veilQ.visible = veilM.uniforms.uA.value > 0; sA.visible = starA.uniforms.uAlpha.value > 0; sB.visible = starB.uniforms.uAlpha.value > 0;
    if (!(compM.uniforms.uA.value > 0)) tunUnder.visible = tunOver.visible = false;
    R.autoClear = false; R.setRenderTarget(null); if (clear) R.clear();
    R.render(under, ocam);
    if (drawFleet) {
      if (dolly) {const d = V(); cam.getWorldDirection(d); cam.position.addScaledVector(d, dolly); cam.updateMatrixWorld()}
      R.render(scene, cam);
    }
    R.render(overS, ocam);
    R.autoClear = true;
  }
  function finishFrame() {
    const ext = external(), was = j; finish();
    // last frame: the project's own view. A painted scene covers the canvas (clear it); a view that draws here keeps its frame
    if (was.mode !== 'arrive' && window.__scene && window.__scene.has(was.k)) {if (!ext) {R.setRenderTarget(null); R.clear()}} else R.render(scene, cam);
    return null;
  }

  return {
    get active() {return !!j},
    busy: () => !!j,
    snap() {const s = snapCam; snapCam = false; return s},
    start, leave, abort, draw, over,
    home() {abort(); flip = 1; showStars(true)},
    hook(f) {
      F = f;
      window.__jump = {
        T, TA,
        // draw one exact moment of a jump into ship k (t in seconds from the click); call with rising t
        frame(k, t) {
          f.stop(); if (fin && fin.k === k && t >= fin.t) {fin.t = t; return f.render()} fin = null;
          if (!j || j.k !== k || j.mode === 'arrive' || t < j.manual) {abort(); start(k, true)}
          if (j) {j.manual = t; f.render(); if (!j) fin = {k, t}}
        },
        // the same for closing the open project and arriving back at the fleet
        back(t) {
          f.stop(); if (j && j.mode !== 'arrive') {j.manual = 99; f.render()}   // let a jump still in flight land first
          if (!j || t < j.manual) {abort(); leave(true)} if (j) j.manual = t; f.render()
        },
        live() {if (j && j.manual != null) {j.t0 = now() - j.manual; j.manual = null} f.go()},
        state: () => j ? {k: j.k, mode: j.mode, t: time(), opened: api.opened()} : {k: null, opened: api.opened(), flip},
        over,   // for a project view that draws on the fleet canvas: call after each of its frames
        where(k) {const s = shipOf(k); if (!s) return null; s.outer.updateMatrixWorld(true); const q = scr(s.outer.localToWorld(s.box.getCenter(V()))); return [q.x, q.y]},
      };
    },
  };
}
