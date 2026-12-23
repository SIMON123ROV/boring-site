/* The jump home, seen through the glass. These are the shaders and the timings of Simon's own lightspeed jump
   (/home/claude/lightspeed/lightspeed.js): every star slides out along its own line of sight into a streak, the streaks
   brighten, a white snap, the soft mottled blue-white tunnel, then the tunnel collapses, the streaks shrink back onto
   new stars and the sky is somewhere else. Only the staging is ours: it is drawn behind the painted ball, so the ribs
   and the chip in the pane stay sharp in front of it. One small WebGL canvas, thrown away when the jump is over. */
import * as THREE from 'three';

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
  // the grade through the ball's glass: the effect is untouched, only its colour is brought toward the warm cockpit
  float l=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(l),.42)*vec3(1.04,.99,.93);
  c=mix(c,vec3(1.,.95,.86)*max(l,.82),exp(-r*r*5.)*.85);                 // a warm-white core where it all converges
  float A=uA*(1.-smoothstep(uRad*.55,uRad,r)); gl_FragColor=vec4(c*A,A);}`;

// seconds: the stars stretch for IN, snap; the tunnel is ridden for as long as the caller likes; OUT is the drop-out
export const T = { in: 0.75, tun: 0.09, out: 0.36 };
const J = (window.JUMP = { ok: false, T });
const done = () => window.dispatchEvent(new Event('jump-ready'));

try {
  const RM = (window.HOME && window.HOME.RM) || document.documentElement.classList.contains('about');   // no jump to draw on a direct landing
  const test = document.createElement('canvas'); if (RM || !(test.getContext('webgl2') || test.getContext('webgl'))) throw 0;
  const cv = document.createElement('canvas'); cv.className = 'jumpgl'; cv.setAttribute('aria-hidden', 'true');
  const R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' }); R.setClearColor(0, 0); R.autoClear = true;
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
  function build(w, h) {   // a sky as dense as the seat's, plus the faint extras that only show as streaks
    if (w === sw && h === sh) return; sw = w; sh = h;
    let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, list = [];
    for (let i = 0; i < 520; i++) { const q = rnd(), a = q < 0.7 ? 0.2 + rnd() * 0.15 : q < 0.95 ? 0.35 + rnd() * 0.2 : 0.6 + rnd() * 0.3; list.push([rnd() * w, rnd() * h, 0.45 + rnd() * 0.65, a]); }
    const mpx = w * h / 1e6, dens = list.length / mpx, extra = Math.round(Math.max(mpx * 520 - list.length, mpx * 60)), n = list.length + extra;
    SU.uDens.value = clamp(Math.sqrt(380 / dens), 0.3, 1); const D = new Float32Array(n * 2), P = new Float32Array(n * 4), X = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const real = i < list.length, s = real ? list[i] : [rnd() * w, rnd() * h, 0.4 + rnd() * 0.5, 0.12 + rnd() * 0.2];
      D[i * 2] = s[0] - w / 2; D[i * 2 + 1] = s[1] - h / 2; P[i * 4] = s[2]; P[i * 4 + 1] = s[3]; P[i * 4 + 2] = 1.08 + rnd() * 2.4; P[i * 4 + 3] = 0.55 + rnd() * 0.45; X[i] = real ? 1 : 0;
    }
    sg.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 2)); sg.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); sg.setAttribute('aX', new THREE.InstancedBufferAttribute(X, 1)); sg.instanceCount = n;
  }
  function size() {
    const r = cv.getBoundingClientRect(), w = Math.max(2, Math.round(cv.offsetWidth || r.width)), h = Math.max(2, Math.round(cv.offsetHeight || r.height)), pr = Math.min(devicePixelRatio || 1, 1.5);
    if (R.getPixelRatio() !== pr) R.setPixelRatio(pr); if (res.x !== w || res.y !== h) { R.setSize(w, h, false); res.set(w, h); }
    build(w, h); C.set(w * fx, h * fy); off.set(fx * 2 - 1, 1 - fy * 2); SU.uDpr.value = pr;
    const tw = Math.max(2, Math.ceil(w * pr / 4)), th = Math.max(2, Math.ceil(h * pr / 4)); if (rt.width !== tw || rt.height !== th) rt.setSize(tw, th); tunM.uniforms.uRes.value.set(tw, th);
  }
  // put the canvas behind a painting: parent element, and where in it (0..1) we are flying at
  J.mount = (parent, x, y, before) => { if (dead) return; fx = x; fy = y; parent.insertBefore(cv, before || null); size(); };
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
      set({ uMode: 1, uL: L, uS: 0, uSt: 0, uBoost: 1.1 * L + 0.8 * pop, uTint: L, uExtra: L * L, uGrow: 0.5 * L, uFlip: -1, uAlpha: 1 });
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
  J.hide = () => { cv.style.visibility = 'hidden'; };
  J.dispose = () => { if (dead) return; dead = true; J.ok = false; try { cv.remove(); rt.dispose(); sg.dispose(); R.dispose(); R.forceContextLoss(); } catch (_) {} };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) { dead = true; J.ok = false; cv.remove(); document.documentElement.classList.remove('jgl'); } });
  J.ok = true; document.documentElement.classList.add('jgl');
} catch (e) { if (e) console.warn('jump', e); J.ok = false; }
done();
