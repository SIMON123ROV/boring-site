/* The one beat between the film and the work: Simon's own lightspeed jump, its shaders, timings and sound. The film's last
   stars slide out along their own lines of sight into streaks, a white snap, the soft mottled blue-white tunnel; then the
   tunnel collapses, the streaks shrink back onto stars, and those go out to black, where the index begins.
   create(): mount(parent, list) takes the film's own star list ([x, y, r, alpha] in CSS px), so the swap from film to
   jump is invisible. One full-screen WebGL canvas, thrown away when the jump is over. */
import * as THREE from '../vendor/three/three.module.min.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (a, b, x) => clamp((x - a) / (b - a)), sm = (a, b, x) => { const t = lin(a, b, x); return t * t * (3 - 2 * t); };
const eIn = x => x * x * x, eOut = x => 1 - Math.pow(1 - x, 3);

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
const GLOW_FS = `varying vec2 vP; uniform vec2 uRes,uA; uniform float uSig,uI; uniform vec3 uCol;
void main(){
  vec2 p=vec2(vP.x*.5+.5,.5-vP.y*.5)*uRes; float d=length(p-uA);
  float I=uI*(exp(-d*d/(uSig*uSig))+.3*exp(-d/(uSig*4.)));
  gl_FragColor=vec4(uCol*I,clamp(I,0.,1.));
}`;
// the tunnel: soft blotches of blue and white on the inside of a long cylinder, rushing past and turning slowly
const TUN_FS = `varying vec2 vP; uniform vec2 uRes,uOff; uniform float uT,uSw;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.07+vec3(1.7,9.2,3.1);a*=.5;}return s;}
void main(){
  vec2 p=(vP-uOff)*uRes/min(uRes.x,uRes.y); float r=length(p), a=atan(p.y,p.x);
  float z=.5/(r+.06)-uT;                        // depth along the tunnel: rushes toward you
  vec3 c=vec3(cos(a+uSw),sin(a+uSw),0.), c2=vec3(cos(a-uSw*.6),sin(a-uSw*.6),0.);
  float n=fbm(vec3(c.xy*2.4,z*1.05));           // big soft blotches
  float m=fbm(vec3(c2.xy*4.8,z*1.9+7.));        // finer mottling, turning the other way: the current
  float v=n*.8+m*.45-.05;
  vec3 col=mix(vec3(.1,.2,.46),vec3(.36,.55,.92),smoothstep(.25,.6,v));
  col=mix(col,vec3(.8,.89,1.),smoothstep(.52,.82,v));
  col=mix(col,vec3(.97,.99,1.),smoothstep(.75,.95,v)*.8);
  float far=exp(-r*r*14.);                      // the far end: a soft pale glow hides where it all converges
  col=mix(col,vec3(.78,.87,1.),far);
  col*=mix(.8,1.06,smoothstep(.05,.5,r));
  gl_FragColor=vec4(col,1.);
}`;
const COMP_FS = `varying vec2 vP; uniform sampler2D uTex; uniform vec2 uRes,uOff; uniform float uA,uRad;
void main(){vec3 c=texture2D(uTex,vP*.5+.5).rgb; float r=length((vP-uOff)*uRes/min(uRes.x,uRes.y));
  float A=uA*(1.-smoothstep(uRad*.55,uRad,r)); gl_FragColor=vec4(c*A,A);}`;

// seconds: the stars stretch for IN, snap; the tunnel is ridden for as long as the caller likes; OUT is the drop-out
export const T = { in: 0.75, tun: 0.09, ride: 0.45, out: 0.36, dark: 0.3 };

export function create() {
  const J = { ok: false, T, stars: null };
  const cv = document.createElement('canvas'); cv.className = 'bz-jump'; cv.setAttribute('aria-hidden', 'true');
  const R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); R.setClearColor(0, 0); R.autoClear = true;
  const PRE = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
  const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
  const U = v => ({ value: v }), res = new THREE.Vector2(2, 2), C = new THREE.Vector2(), off = new THREE.Vector2();
  const mat = (fs, u, bl, vs = FULL_VS) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, transparent: true, ...bl });
  const quadG = new THREE.PlaneGeometry(2, 2), ocam = new THREE.Camera();
  const quad = (m, o) => { const q = new THREE.Mesh(quadG, m); q.frustumCulled = false; q.renderOrder = o; return q; };
  const sg = new THREE.InstancedBufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]);
  const SU = { uRes: U(res), uC: U(C), uDpr: U(1), uS: U(0), uSt: U(0), uMode: U(0), uL: U(0), uBoost: U(0), uAlpha: U(1), uExtra: U(0), uTint: U(0), uGrow: U(0), uFlip: U(1), uDens: U(1) };
  const starM = mat(STAR_FS, SU, ADD, STAR_VS); starM.side = THREE.DoubleSide; const stars = new THREE.Mesh(sg, starM); stars.frustumCulled = false; stars.renderOrder = 3;
  const lightM = mat(GLOW_FS, { uRes: U(res), uA: U(C), uSig: U(10), uI: U(0), uCol: U(new THREE.Color(0.6, 0.74, 1)) }, ADD);
  const tunM = new THREE.ShaderMaterial({ vertexShader: FULL_VS, fragmentShader: TUN_FS, uniforms: { uRes: U(new THREE.Vector2(2, 2)), uOff: U(off), uT: U(0), uSw: U(0) }, depthTest: false, depthWrite: false });
  const tunScene = new THREE.Scene(); tunScene.add(quad(tunM, 0));
  const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const compM = mat(COMP_FS, { uTex: U(rt.texture), uRes: U(res), uOff: U(off), uA: U(0), uRad: U(9) }, PRE), comp = quad(compM, 5);
  const scene = new THREE.Scene(); scene.add(stars, comp, quad(lightM, 8));

  let sw = 0, sh = 0, dead = false, tun = 0, last = 0, fx = 0.5, fy = 0.5;
  function build(w, h) {   // the film's stars, plus the faint extras that only show as streaks
    if (w === sw && h === sh) return; sw = w; sh = h;
    let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, list = (J.stars || []).slice();
    if (!list.length) for (let i = 0; i < w * h / 2500; i++) { const q = rnd(), a = q < 0.7 ? 0.2 + rnd() * 0.15 : q < 0.95 ? 0.35 + rnd() * 0.2 : 0.6 + rnd() * 0.3; list.push([rnd() * w, rnd() * h, 0.45 + rnd() * 0.65, a]); }
    const mpx = w * h / 1e6, dens = list.length / mpx, extra = Math.round(Math.max(mpx * 520 - list.length, mpx * 60)), n = list.length + extra;
    SU.uDens.value = clamp(Math.sqrt(380 / dens), 0.3, 1); const D = new Float32Array(n * 2), P = new Float32Array(n * 4), X = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const real = i < list.length, s = real ? list[i] : [rnd() * w, rnd() * h, 0.4 + rnd() * 0.5, 0.12 + rnd() * 0.2];
      D[i * 2] = s[0] - w / 2; D[i * 2 + 1] = s[1] - h / 2; P[i * 4] = s[2]; P[i * 4 + 1] = s[3]; P[i * 4 + 2] = 1.08 + rnd() * 2.4; P[i * 4 + 3] = 0.55 + rnd() * 0.45; X[i] = real ? 1 : 0;
    }
    sg.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 2)); sg.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); sg.setAttribute('aX', new THREE.InstancedBufferAttribute(X, 1)); sg.instanceCount = n; sg._maxInstanceCount = undefined;   // three keeps the count of the first sky it drew (the tiny warm-up one)
  }
  function size() {
    const r = cv.getBoundingClientRect(), w = Math.max(2, Math.round(cv.offsetWidth || r.width)), h = Math.max(2, Math.round(cv.offsetHeight || r.height)), pr = Math.min(devicePixelRatio || 1, 2);
    if (R.getPixelRatio() !== pr) R.setPixelRatio(pr); if (res.x !== w || res.y !== h) { R.setSize(w, h, false); res.set(w, h); }
    build(w, h); C.set(w * fx, h * fy); off.set(fx * 2 - 1, 1 - fy * 2); SU.uDpr.value = pr;
    const tw = Math.max(2, Math.ceil(w * pr / 4)), th = Math.max(2, Math.ceil(h * pr / 4)); if (rt.width !== tw || rt.height !== th) rt.setSize(tw, th); tunM.uniforms.uRes.value.set(tw, th);
  }
  J.mount = (parent, stars) => { if (dead) return; J.stars = stars; sw = sh = 0; parent.appendChild(cv); size(); };
  const set = o => { for (const k in o) SU[k].value = o[k]; };
  // phase 'pre': the sky, still. 'in': t seconds into the stretch and snap. 'ride': in the tunnel. 'out': t seconds after dropping out.
  const paint = (phase, t) => {
    if (dead) return; size(); const now = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    let tunA = 0, rad = 9, light = 0; comp.renderOrder = 5;
    if (phase === 'pre') set({ uMode: 0, uS: 0, uSt: 0, uBoost: 0, uTint: 0, uExtra: 0, uGrow: 0, uFlip: 1, uAlpha: 1 });
    else if (phase === 'in') {
      const st = lin(0, T.in, t), sn = Math.max(0, t - T.in);
      set({ uMode: 0, uS: t < T.in ? 0.92 * Math.pow(st, 2.8) : 0.92 + sn * 9, uSt: t < T.in ? 0 : Math.min(1.05, sn * 7), uBoost: 2.6 * st, uTint: st, uExtra: sm(0.08, T.in, t), uGrow: 0.7 * st, uFlip: 1, uAlpha: 1 - sm(T.in + 0.01, T.in + T.tun, t) });
      light = 0.5 * Math.pow(sm(0.12, T.in, t), 2) * (1 - sm(T.in, T.in + T.tun, t));
      if (t > T.in) { tun = 2.6 * sn + 1.2 * (1 - Math.exp(-sn * 7)); tunA = sm(T.in, T.in + T.tun, t); }
    } else if (phase === 'ride') { tun += dt * 2.6; tunA = 1; set({ uAlpha: 0 }); }
    else {
      const L = 0.85 * (1 - eOut(lin(0, T.out - 0.04, t))), pop = Math.exp(-Math.max(0, t - T.out) / 0.06) * (t > T.out - 0.02 ? 1 : 0);
      tun += dt * 2.2; tunA = 1 - sm(0.08, 0.3, t); rad = 3.2 * (1 - eIn(lin(0, 0.3, t))); comp.renderOrder = 1;
      set({ uMode: 1, uL: L, uS: 0, uSt: 0, uBoost: 1.1 * L + 0.8 * pop, uTint: L, uExtra: L * L, uGrow: 0.5 * L, uFlip: -1, uAlpha: 1 - sm(T.out + 0.02, T.out + T.dark, t) });
    }
    lightM.uniforms.uSig.value = Math.max(res.x, res.y) * 0.5; lightM.uniforms.uI.value = light;
    comp.visible = tunA > 0.001;
    if (comp.visible) { tunM.uniforms.uT.value = tun; tunM.uniforms.uSw.value = tun * 0.3; R.setRenderTarget(rt); R.render(tunScene, ocam); R.setRenderTarget(null); compM.uniforms.uA.value = tunA; compM.uniforms.uRad.value = Math.max(0.001, rad); }
    R.render(scene, ocam);
  };
  let used = false; J.draw = (phase, t) => { used = true; paint(phase, t); };
  // every program built and drawn with once, on a two-pixel canvas nobody sees, before the switch is thrown: the first draw is
  // where a graphics driver really compiles, and it must not happen while the stars are moving
  J.warmed = (async () => {
    if (R.extensions.has('KHR_parallel_shader_compile')) {
      const main = R.compileAsync(scene, ocam); R.setRenderTarget(rt); const tn = R.compileAsync(tunScene, ocam); R.setRenderTarget(null);   // the tunnel is drawn into a small picture, which makes it a different program
      await Promise.race([Promise.all([main, tn]).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
    }
    if (dead || used) return; paint('pre', 0); paint('in', T.in + 0.05); paint('ride', 0); paint('out', 0.1); R.getContext().flush(); tun = last = 0;
  })();
  // how white the snap is at t seconds into 'in', and how pale the drop-out flash at t seconds into 'out' (the page lays these over the glass)
  J.white = t => 0.62 * sm(T.in - 0.03, T.in + 0.015, t) * (1 - sm(T.in + 0.015, T.in + 0.085, t));
  J.pale = t => 0.3 * Math.exp(-Math.pow((t - 0.05) / 0.04, 2));
  J.dispose = () => { if (dead) return; dead = true; J.ok = false; try { cv.remove(); rt.dispose(); sg.dispose(); R.dispose(); R.forceContextLoss(); } catch (_) {} };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) { dead = true; J.ok = false; cv.remove(); } });
  J.ok = true; return J;
}

/* The jump's own sound, made here with Web Audio: the rush as the stars stretch, the snap, the hum of the tunnel, the rush
   out. The original's voices and levels; its engines are left out (there is no ship). Starts with the stretch. */
export function sound() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; let ac; try { ac = new AC(); } catch (_) { return null; }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const n = ac.sampleRate * 2 | 0, nb = ac.createBuffer(1, n, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const bus = ac.createGain(); bus.gain.value = 0.15; bus.connect(ac.destination);
  const t = ac.currentTime + 0.02, S = 0.88 - T.in, at = x => Math.max(t, t + x - S);   // the original snaps at 0.88 s; this one at T.in
  const env = (p, pts, exp) => { p.setValueAtTime(pts[0][1], at(pts[0][0])); for (const [x, v] of pts.slice(1)) exp ? p.exponentialRampToValueAtTime(v, at(x)) : p.linearRampToValueAtTime(v, at(x)); };
  const voice = (type, freq, gain, end, filt) => {
    const g = ac.createGain(); env(g.gain, gain); let src;
    if (type === 'noise') { src = ac.createBufferSource(); src.buffer = nb; src.loop = true; } else { src = ac.createOscillator(); src.type = type; env(src.frequency, freq, true); }
    let node = src; if (filt) { const f = ac.createBiquadFilter(); f.type = filt[0]; f.Q.value = filt[1]; env(f.frequency, filt[2], true); node.connect(f); node = f; }
    node.connect(g); g.connect(bus); src.start(t); src.stop(at(end));
  };
  voice('noise', 0, [[S, 0], [0.86, 0.5], [0.93, 0.16], [1.35, 0.1], [1.48, 0.42], [1.85, 0]], 1.95, ['bandpass', 0.9, [[S, 220], [0.88, 2600], [1.0, 420], [1.42, 520], [1.56, 1900], [1.85, 260]]]);
  voice('sine', [[0.86, 140], [1.12, 36]], [[0.86, 0], [0.89, 0.8], [1.15, 0]], 1.2);
  for (const [f, a] of [[55, 0.32], [55.6, 0.32], [82.4, 0.14]]) voice('sawtooth', [[0.9, f], [1.5, f * 1.01]], [[0.9, 0], [1.02, a], [1.4, a], [1.7, 0]], 1.75, ['lowpass', 0.7, [[0.9, 160], [1.6, 220]]]);
  voice('noise', 0, [[0.92, 0], [1.05, 0.1], [1.4, 0.08], [1.6, 0]], 1.65, ['lowpass', 0.5, [[0.92, 300], [1.4, 700]]]);
  setTimeout(() => ac.close().catch(() => {}), 2600);
  return () => { try { bus.gain.setTargetAtTime(0, ac.currentTime, 0.03); } catch (_) {} };
}
