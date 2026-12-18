// Arriving at a project: a planet, and around it a ring made of the project's own pictures and film.
// The ring turns slowly; drag or scroll to spin it, click a picture to see it full size.
// Draws on the fleet's canvas (window.__fleetGL) while a project is open, like the About statue.
(function () {
  const D = window.PLANET_DATA; if (!D) return;
  const $ = id => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = x => 1 - Math.pow(1 - x, 3);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // each world: surface colours and the light around it
  const LOOK = {
    cryo: {kind: 0, a: [.80, .88, .95], b: [.42, .58, .74], c: [.10, .17, .27], atm: [.55, .78, 1.0], tilt: .2, roll: .24, spin: .035},
    contact: {kind: 2, a: [.34, .35, .38], b: [.17, .18, .2], c: [.05, .05, .06], atm: [.75, .72, .6], tilt: .19, roll: .12, spin: .03},
    rovner: {kind: 1, a: [.96, .93, .87], b: [.72, .55, .27], c: [.41, .02, .12], atm: [1.0, .78, .55], tilt: .17, roll: -.2, spin: -.03},
  };
  const SUN = [-.62, .42, .66];
  const RING_R = 2.25, CARD_H = .6, DUST = [1.32, 2.0];

  /* ---------- shaders ---------- */
  const NOISE = `
  float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.02+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;
  // ring shadow: does the ray from p toward the sun pass through the band of pictures or the dust disc?
  const RINGSH = `
  uniform mat4 uRingInv; uniform float uRingR,uCardH; uniform vec2 uDust;
  float ringShadow(vec3 pw,vec3 s){
    vec3 p=(uRingInv*vec4(pw,1.)).xyz, d=normalize((uRingInv*vec4(s,0.)).xyz); float sh=1.;
    // the dust disc lies in the ring's plane (y=0)
    if(abs(d.y)>1e-4){float t=-p.y/d.y; if(t>0.){vec2 q=p.xz+d.xz*t; float r=length(q);
      float band=smoothstep(uDust.x,uDust.x+.08,r)*(1.-smoothstep(uDust.y-.1,uDust.y,r));
      sh*=1.-.5*band*(.6+.4*sin(r*61.)*sin(r*23.));}}
    // the band of pictures: a short cylinder around the ring's axis
    float A=dot(d.xz,d.xz),B=2.*dot(p.xz,d.xz),C=dot(p.xz,p.xz)-uRingR*uRingR,dis=B*B-4.*A*C;
    if(dis>0.&&A>1e-5){float t=(-B+sqrt(dis))/(2.*A); if(t>0.){float y=p.y+d.y*t; sh*=1.-.72*(1.-smoothstep(uCardH*.42,uCardH*.52,abs(y)));}}
    return sh;}`;

  const PLANET_VS = `varying vec3 vN,vW,vO; void main(){vO=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`;
  const PLANET_FS = `varying vec3 vN,vW,vO; uniform vec3 uSun,uA,uB,uC,uAtm,uCam; uniform float uKind,uT;` + NOISE + RINGSH + `
  void main(){
    vec3 n=normalize(vN), s=normalize(uSun), v=normalize(uCam-vW), o=normalize(vO);
    vec3 col;
    if(uKind<.5){
      // an ice world: pale plains, long blue fractures, a bright cap
      float w=fbm(o*2.6+vec3(0.,uT*.002,0.));
      float cr=abs(fbm(o*5.5+w*1.6)-.5); float crack=1.-smoothstep(.0,.035,cr);
      float lat=abs(o.y);
      col=mix(uB,uA,smoothstep(.3,.7,w));
      col=mix(col,uC,crack*.75);
      col=mix(col,vec3(.97,.99,1.),smoothstep(.72,.86,lat+.08*w));
      col*=.92+.16*fbm(o*22.);
    } else if(uKind>1.5){
      // uncharted: bare grey rock, with only a survey grid drawn over it
      float w=fbm(o*3.1); col=mix(uC,uB,smoothstep(.25,.7,w)); col=mix(col,uA,smoothstep(.62,.9,fbm(o*7.+3.)));
      float cr=length(o.xz-vec2(.35,.2)); col*=.75+.25*smoothstep(.0,.2,abs(fbm(o*14.)-.5)*4.);
      float lon=atan(o.z,o.x), la=asin(clamp(o.y,-1.,1.));
      float g=min(abs(fract(lon*3.8197+.5)-.5)/3.8197*cos(la), abs(fract(la*3.8197+.5)-.5)/3.8197);
      col+=vec3(1.,.81,.25)*(1.-smoothstep(.0,.006,g))*.45;
    } else {
      // a banded giant: cream, gold and wine belts, combed by the winds
      float lat=o.y; float warp=fbm(vec3(o.xz*1.8,lat*3.)+vec3(uT*.004,0.,0.));
      float b=lat*7.+warp*2.3+sin(lat*23.+warp*4.)*.25;
      float k=.5+.5*sin(b*3.1416);
      col=mix(uC,uB,smoothstep(.15,.55,k)); col=mix(col,uA,smoothstep(.55,.92,k));
      float storm=1.-smoothstep(.0,.16,length(vec2(atan(o.z,o.x)-.9,(lat+.28)*3.2)));
      col=mix(col,uC*.8+vec3(.2,.02,.02),storm*.8);
      col*=.9+.2*fbm(vec3(o.xz*9.,lat*40.));
    }
    float d=dot(n,s), lit=smoothstep(-.06,.25,d)*(.12+.88*max(d,0.));
    lit*=ringShadow(vW,s);
    vec3 c=col*lit*1.15;
    // a thin bright edge on the lit limb, and a faint glow where the night side meets space
    float fr=pow(1.-max(dot(n,v),0.),3.);
    c+=uAtm*fr*smoothstep(-.25,.35,d)*.9;
    c+=uAtm*.025*(1.-smoothstep(-.4,0.,d));
    // ice glints
    if(uKind<.5) c+=vec3(1.)*pow(max(dot(reflect(-s,n),v),0.),60.)*.35*step(0.,d);
    gl_FragColor=vec4(c,1.);
  }`;
  const ATM_FS = `varying vec3 vN,vW,vO; uniform vec3 uSun,uAtm,uCam;
  void main(){vec3 n=normalize(vN),v=normalize(uCam-vW),s=normalize(uSun);
    float fr=pow(1.-abs(dot(n,v)),2.6), d=dot(n,s);
    float a=fr*smoothstep(-.35,.4,d)*.9; gl_FragColor=vec4(uAtm*a,a);}`;
  const DUST_VS = `varying vec3 vW; varying vec2 vP; void main(){vP=position.xy; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`;
  const DUST_FS = `varying vec3 vW; varying vec2 vP; uniform vec3 uSun,uCol; uniform vec2 uDust;
  float h(float x){return fract(sin(x*127.1)*43758.5);}
  void main(){
    float r=length(vP); if(r<uDust.x||r>uDust.y) discard;
    float band=smoothstep(uDust.x,uDust.x+.08,r)*(1.-smoothstep(uDust.y-.1,uDust.y,r));
    float rings=.55+.45*sin(r*61.)*sin(r*23.)+.25*(h(floor(r*180.))-.5);
    // the planet's shadow falls across the disc on its night side
    vec3 s=normalize(uSun); float t=-dot(vW,s); vec3 q=vW+s*max(t,0.); float sh=t>0.?smoothstep(.96,1.04,length(q)):1.;
    float a=band*rings*.13; vec3 c=uCol*(.25+.75*sh);
    gl_FragColor=vec4(c*a,a);
  }`;
  const CARD_VS = `varying vec2 vUv; varying vec3 vN,vW; void main(){vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`;
  const CARD_FS = `varying vec2 vUv; varying vec3 vN,vW; uniform sampler2D uMap; uniform vec3 uSun,uCam; uniform float uHov,uFade,uT,uSeed;
  void main(){
    vec3 n=normalize(vN), v=normalize(uCam-vW), s=normalize(uSun);
    bool front=dot(n,v)>0.;
    vec2 uv=front?vUv:vec2(1.-vUv.x,vUv.y);
    vec3 tex=texture2D(uMap,uv).rgb;
    // the planet's shadow: is the sun hidden behind it from here?
    float t=-dot(vW,s); vec3 q=vW+s*max(t,0.); float sh=t>0.?smoothstep(.97,1.06,length(q)):1.;
    float lam=max(dot(front?n:-n,s),0.);
    float lit=front?(.62+.38*lam)*mix(.35,1.,sh):.16*mix(.4,1.,sh);
    // these are worn display panels, not clean pictures: scan lines, a slow roll, flicker, scuffed glass
    float sl=.93+.07*sin(uv.y*520.), roll=1.-.1*smoothstep(.0,.05,fract(uv.y*.7-uT*.11+uSeed))*(1.-smoothstep(.05,.1,fract(uv.y*.7-uT*.11+uSeed)));
    float fl=1.-.07*step(.965,fract(sin(floor(uT*14.)*12.9898+uSeed*78.233)*43758.5453));
    float sc=fract(sin(dot(floor(uv*vec2(260.,7.)+uSeed*31.),vec2(12.9898,78.233)))*43758.5453);
    float scuff=step(.992,sc)*.18+ .1*smoothstep(.55,.9,fract(sin(dot(floor(uv*5.+uSeed*9.),vec2(41.3,17.7)))*9173.3))*fract(sin(dot(uv*311.,vec2(12.9,78.2)))*43758.5);
    vec2 vg=uv-.5; float vig=1.-.9*dot(vg,vg);
    tex=tex*sl*roll*fl*vig+vec3(.55,.6,.66)*scuff;
    vec3 c=tex*lit*(1.+.18*uHov);
    // a hairline edge, brighter on hover
    float e=min(min(vUv.x,1.-vUv.x)*3.,min(vUv.y,1.-vUv.y)*2.);
    c=mix(vec3(.9,.86,.75)*(front?.9:.25),c,smoothstep(.0,.012,e)*(1.-.0));
    c+=vec3(1.,.95,.8)*uHov*.25*(1.-smoothstep(.0,.03,e));
    gl_FragColor=vec4(c*uFade,uFade);
  }`;

  let L, THREE, R, scene, cam, on = false, raf = 0, key = null, worlds = {}, W = null, t0 = 0, last = 0;
  let ang = 0, vel = 0, drag = null, hov = -1, pressAt = null;
  const ray = () => new THREE.Raycaster();
  const U = v => ({value: v});

  function texFrom(b64, mime) {
    const im = new Image(), tx = new THREE.Texture(im); im.onload = () => {tx.needsUpdate = true}; im.src = 'data:' + mime + ';base64,' + b64;
    tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; tx.minFilter = THREE.LinearMipmapLinearFilter; return tx;
  }

  function build() {
    L = window.__fleetGL; if (!L) return false;
    THREE = L.THREE; R = L.R;
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(32, 1, .1, 100);
    return true;
  }

  function world(k) {
    if (worlds[k]) return worlds[k];
    const lk = LOOK[k], g = new THREE.Group(); g.visible = false; scene.add(g);
    const sun = new THREE.Vector3(...SUN).normalize();
    const ringG = new THREE.Group(); ringG.rotation.set(lk.tilt, 0, lk.roll); g.add(ringG); ringG.updateMatrixWorld(true);
    const ringInv = new THREE.Matrix4().copy(ringG.matrixWorld).invert();
    const common = {uSun: U(sun), uCam: U(new THREE.Vector3())}, tU = U(0);
    // planet
    const pm = new THREE.ShaderMaterial({vertexShader: PLANET_VS, fragmentShader: PLANET_FS, uniforms: {...common,
      uA: U(new THREE.Vector3(...lk.a)), uB: U(new THREE.Vector3(...lk.b)), uC: U(new THREE.Vector3(...lk.c)), uAtm: U(new THREE.Vector3(...lk.atm)),
      uKind: U(lk.kind), uT: U(0), uRingInv: U(ringInv), uRingR: U(RING_R), uCardH: U(CARD_H), uDust: U(new THREE.Vector2(...DUST))}});
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), pm); planet.rotation.z = lk.roll * .9; g.add(planet);
    const am = new THREE.ShaderMaterial({vertexShader: PLANET_VS, fragmentShader: ATM_FS, uniforms: {...common, uAtm: U(new THREE.Vector3(...lk.atm))},
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending});
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 64), am));
    // dust disc in the ring plane
    const dm = new THREE.ShaderMaterial({vertexShader: DUST_VS, fragmentShader: DUST_FS, uniforms: {...common, uCol: U(new THREE.Vector3(...lk.a)), uDust: U(new THREE.Vector2(...DUST))},
      transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor});
    const disc = new THREE.Mesh(new THREE.RingGeometry(DUST[0], DUST[1], 256, 1), dm); disc.rotation.x = -Math.PI / 2; ringG.add(disc);
    // the band of pictures
    const spin = new THREE.Group(); ringG.add(spin);
    const items = D[k].items, widths = items.map(it => CARD_H * it.w / it.h), gap = .14;
    const total = widths.reduce((a, b) => a + b, 0) + gap * items.length, scale = Math.min(1, (2 * Math.PI * RING_R * .94) / total);
    let a0 = 0; const cards = [];
    items.forEach((it, i) => {
      const w = widths[i] * scale, h = CARD_H * scale, th = w / RING_R;
      const geo = new THREE.CylinderGeometry(RING_R, RING_R, h, Math.max(8, Math.ceil(th * 40)), 1, true, 0, th);
      const frames = it.anim ? it.anim.map(f => texFrom(f, 'image/webp')) : null;
      const map = frames ? frames[0] : texFrom(it.d, 'image/webp');
      const m = new THREE.ShaderMaterial({vertexShader: CARD_VS, fragmentShader: CARD_FS, side: THREE.DoubleSide, transparent: true,
        uniforms: {...common, uMap: U(map), uHov: U(0), uFade: U(1), uT: tU, uSeed: U(i * .37 + .11)}});
      const mesh = new THREE.Mesh(geo, m); mesh.rotation.y = a0; mesh.userData = {i, it, frames, hov: 0}; spin.add(mesh); cards.push(mesh);
      a0 += th + gap * scale / RING_R;
    });
    worlds[k] = {g, planet, pm, am, dm, ringG, spin, cards, lk, sun, tU};
    return worlds[k];
  }

  /* ---------- camera and layout ---------- */
  function frame(w, t) {
    const aspect = innerWidth / innerHeight, narrow = aspect < .8;
    cam.aspect = aspect; cam.fov = narrow ? 44 : 32;
    const settle = reduce ? 1 : ease(clamp(t / 3.2));
    const fit = narrow ? 12.2 / Math.min(1, aspect / .56) : 8.3;
    const dist = fit * (1.16 - .16 * settle);
    const el = .2 + .05 * (1 - settle), az = .5 + .18 * (1 - settle);
    cam.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    cam.lookAt(0, 0, 0);
    // leave room for the project's text: on a wide screen the planet sits left of centre, on a phone above it
    const panelOpen = true;   // every planet has its project's text beside it
    if (narrow) cam.setViewOffset(innerWidth, innerHeight, 0, panelOpen ? innerHeight * .2 : 0, innerWidth, innerHeight);
    else cam.setViewOffset(innerWidth, innerHeight, panelOpen ? innerWidth * .17 : 0, 0, innerWidth, innerHeight);
    cam.updateProjectionMatrix();
    for (const m of [w.pm, w.am, w.dm, ...w.cards.map(c => c.material)]) m.uniforms.uCam.value.copy(cam.position);
  }

  function draw(now) {
    const t = now / 1000 - t0, dt = Math.min(.05, Math.max(0, now / 1000 - last)); last = now / 1000;
    const w = W; if (!w) return;
    if (!drag) {vel += ((reduce ? 0 : w.lk.spin) - vel) * Math.min(1, dt * 1.6); ang += vel * dt}
    w.spin.rotation.y = ang;
    w.planet.rotation.y = t * .02;
    w.pm.uniforms.uT.value = t; w.tU.value = reduce ? 0 : t;
    for (const c of w.cards) {
      const target = c.userData.i === hov ? 1 : 0; c.userData.hov += (target - c.userData.hov) * Math.min(1, dt * 10);
      c.material.uniforms.uHov.value = c.userData.hov;
      if (c.userData.frames && !reduce) c.material.uniforms.uMap.value = c.userData.frames[Math.floor(t * (c.userData.it.fps / 2)) % c.userData.frames.length];
      c.scale.setScalar(1);
    }
    frame(w, t);
    R.setRenderTarget(null); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam);
    window.__jump && window.__jump.over && window.__jump.over();
  }
  function loop(now) {if (!on) return; raf = requestAnimationFrame(loop); draw(now)}

  /* ---------- input ---------- */
  const canvas = () => R.domElement;
  function pick(x, y) {
    if (!W) return -1; const r = ray(), p = new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
    r.setFromCamera(p, cam); const hit = r.intersectObjects([W.planet, ...W.cards], false)[0];
    if (!hit || hit.object === W.planet) return -1;
    // only the side of a picture that faces you
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); if (n.dot(r.ray.direction) > 0) return -1;
    return hit.object.userData.i;
  }
  function onDown(e) {if (!on || lbOpen()) return; drag = {x: e.clientX, a: ang, t: performance.now(), v: 0}; pressAt = {x: e.clientX, y: e.clientY}}
  function onMove(e) {
    if (!on) return;
    if (drag) {const da = (e.clientX - drag.x) / Math.max(innerWidth, 600) * 3.2, nt = performance.now(); drag.v = (drag.a + da - ang) / Math.max(.001, (nt - drag.t) / 1000); drag.t = nt; ang = drag.a + da; return}
    hov = pick(e.clientX, e.clientY); canvas().style.cursor = hov >= 0 ? 'pointer' : '';
  }
  function onUp(e) {
    if (!on || !drag) return; const moved = pressAt && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 6;
    vel = clamp(drag.v, -3, 3); drag = null;
    if (!moved) {const i = pick(e.clientX, e.clientY); if (i >= 0) {openLB(i); e.stopPropagation()}}
  }
  function onWheel(e) {if (!on || lbOpen()) return; vel = clamp(vel + e.deltaY * .0016 + e.deltaX * .0016, -3, 3)}

  /* ---------- full-size view ---------- */
  const lbOpen = () => $('pl-lb') && !$('pl-lb').hidden;
  let lbTimer = 0;
  function openLB(i) {
    const it = D[key].items[i], lb = $('pl-lb'), img = $('pl-lb-img');
    clearInterval(lbTimer);
    if (it.anim) {let f = 0; img.src = 'data:image/webp;base64,' + it.anim[0]; if (!reduce) lbTimer = setInterval(() => {f = (f + 1) % it.anim.length; img.src = 'data:image/webp;base64,' + it.anim[f]}, 1000 / (it.fps / 2))}
    else img.src = 'data:image/webp;base64,' + it.d;
    $('pl-lb-cap').textContent = it.cap || ''; $('pl-lb-n').textContent = String(i + 1).padStart(2, '0') + ' / ' + String(D[key].items.length).padStart(2, '0');
    lb.hidden = false; requestAnimationFrame(() => lb.classList.add('on')); $('pl-lb-x').focus();
  }
  function closeLB() {const lb = $('pl-lb'); if (!lb || lb.hidden) return; clearInterval(lbTimer); lb.classList.remove('on'); setTimeout(() => {if (!lb.classList.contains('on')) lb.hidden = true}, 260)}

  /* ---------- show / hide ---------- */
  const S = {
    has: k => !!D[k],
    show(k) {
      if (!scene && !build()) return; key = k; for (const kk in worlds) worlds[kk].g.visible = false;
      W = world(k); W.g.visible = true; t0 = performance.now() / 1000; last = t0; ang = -.6; vel = 0; hov = -1;
      on = true; $('pl-ui') && ($('pl-ui').hidden = false); if (!raf) raf = requestAnimationFrame(loop);
    },
    hide() {on = false; if (raf) cancelAnimationFrame(raf); raf = 0; closeLB(); W && (W.g.visible = false); W = null; key = null; if (R) canvas().style.cursor = ''; $('pl-ui') && ($('pl-ui').hidden = true)},
    // tests: draw one exact moment, t seconds after arriving
    at(t) {if (!W) return; on = false; if (raf) cancelAnimationFrame(raf); raf = 0; t0 = 0; last = t; ang = -.6 + (reduce ? 0 : W.lk.spin) * t; draw(t * 1000)},
    resume() {if (W && !on) {on = true; t0 = performance.now() / 1000; raf = requestAnimationFrame(loop)}},
    open: openLB, close: closeLB, pick,
  };
  const prev = window.__scene;
  window.__scene = {
    has: k => S.has(k) || (prev ? prev.has(k) : false),
    show: k => {if (S.has(k)) {prev && prev.hide(); S.show(k)} else {S.hide(); prev && prev.show(k)}},
    hide: () => {S.hide(); prev && prev.hide()},
    frame: (...a) => prev && prev.frame(...a),
  };
  window.__planet = S;
  // while a planet is up, the fleet underneath must not see clicks, drags or scrolls on the canvas
  const mine = e => on && R && e.target === canvas();
  addEventListener('pointerdown', e => {if (mine(e)) {onDown(e); e.stopImmediatePropagation()}}, true);
  addEventListener('click', e => {if (mine(e)) e.stopImmediatePropagation()}, true);
  addEventListener('pointermove', onMove, true);
  addEventListener('pointerup', onUp, true);
  addEventListener('wheel', e => {if (mine(e)) {onWheel(e); e.stopImmediatePropagation()}}, {passive: true, capture: true});
  addEventListener('keydown', e => {if (lbOpen() && e.key === 'Escape') {closeLB(); e.stopImmediatePropagation(); e.preventDefault()}}, true);
  document.addEventListener('click', e => {if (lbOpen() && (e.target.id === 'pl-lb' || e.target.id === 'pl-lb-x')) closeLB()});
})();
