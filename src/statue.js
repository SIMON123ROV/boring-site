// About: a marble woman who yawns, then looks down while the studio's text is carved into her forearm.
// Live three.js scene, drawn with the fleet's renderer (window.__fleetGL). Poses step at 12 fps.
(function () {
  const MORPH = window.STATUE_MORPH || {};
  const $ = id => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const sstep = t => t * t * (3 - 2 * t);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // timeline (seconds from open)
  const T_HOLD = 1.5, T_YAWN = 8, T_TURN = 2.2, T_ENGRAVE = 6.5;
  const tYawn = T_HOLD, tTurn = tYawn + T_YAWN, tEngr = tTurn + T_TURN * .7, tDone = tEngr + T_ENGRAVE;
  let L, THREE, R, scene, cam, root, mixer, yawnA, readA, body, bodyMat, ready = null, on = false, raf = 0;
  let t0 = 0, skip = 0, view = 0, viewOverride = null, yaw = 0, yawV = 0, drag = null, pinch = 0, pts = new Map(), lastLetter = -1;
  const U = {prog: {value: 0}, order: {value: null}};
  let audio = null, actx = null;
  const NCHARS = (window.STATUE_INSC && window.STATUE_INSC.chars) || 53;

  function mval(tab, f) {
    if (!tab) return 0;
    for (let i = 0; i < tab.length - 1; i++) {const [a, x] = tab[i], [b, y] = tab[i + 1]; if (f >= a && f <= b) {const t = sstep((f - a) / (b - a)); return x + (y - x) * t}}
    return tab[tab.length - 1][1];
  }
  const tex = (b64, mime, srgb, filt) => {const im = new Image(), tx = new THREE.Texture(im); im.onload = () => {tx.needsUpdate = true}; im.src = 'data:' + mime + ';base64,' + b64; tx.flipY = false; tx.anisotropy = 8; tx.channel = 1; if (srgb) tx.colorSpace = THREE.SRGBColorSpace; if (filt) {tx.minFilter = tx.magFilter = THREE.NearestFilter; tx.generateMipmaps = false} return tx};

  function build() {
    L = window.__fleetGL; if (!L) return Promise.reject('no gl');
    THREE = L.THREE; R = L.R;
    scene = new THREE.Scene(); scene.background = null;   // the stars show through: she stands on a moon
    cam = new THREE.PerspectiveCamera(30, 1, .05, 50);
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new L.RoomEnvironment(), .04).texture; scene.environmentIntensity = .035;
    const key = new THREE.SpotLight(0xfff6ea, 150, 0, Math.PI / 6, .35, 1.4); key.position.set(-5.2, 2.9, 3.4); key.target.position.set(0, 1.05, 0);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.00025; key.shadow.normalBias = .022; key.shadow.camera.near = 2; key.shadow.camera.far = 14;
    scene.add(key, key.target);
    // a softer second key from her left, so the bowed face and the forearm both read
    const k2 = new THREE.SpotLight(0xfff4e6, 1.2, 0, Math.PI / 9, .7, 1.4); k2.position.set(1.8, 2.9, 2.4); k2.target.position.set(.08, 1.3, .15); scene.add(k2, k2.target);
    const rim = new THREE.DirectionalLight(0xbfd4ff, .7); rim.position.set(2.5, 2.6, -3); scene.add(rim);
    const rim2 = new THREE.DirectionalLight(0xffd8b8, .12); rim2.position.set(-3, 1, -2); scene.add(rim2);
    window.__stRims = [rim, rim2];
    scene.add(new THREE.HemisphereLight(0x23252b, 0x0a0908, .05));
    const hsh = (x, y) => {const t = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return t - Math.floor(t)};
    const vn = (x, y) => {const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      return (hsh(xi, yi) * (1 - u) + hsh(xi + 1, yi) * u) * (1 - v) + (hsh(xi, yi + 1) * (1 - u) + hsh(xi + 1, yi + 1) * u) * v};
    const gh = (x, z) => {const r = Math.hypot(x, z), far = Math.min(1, Math.max(0, (r - .7) / 5));
      let h = (vn(x * .35, z * .35) - .5) * 1.1 * far + (vn(x * 1.7, z * 1.7) - .5) * .09 * Math.min(1, r / .8) + (vn(x * 7, z * 7) - .5) * .012;
      for (const [cx, cz, cr] of [[1.6, -1.2, .55], [-2.3, -2.6, .9], [2.9, 1.4, .4]]) {const d = Math.hypot(x - cx, z - cz) / cr; if (d < 1.5) h += (d < 1 ? -.1 * (1 - d * d) : 0) * cr + .035 * cr * Math.exp(-Math.pow((d - 1) / .18, 2))}
      return h};
    const gg = new THREE.PlaneGeometry(60, 60, 220, 220); gg.rotateX(-Math.PI / 2);
    {const p = gg.attributes.position; for (let i = 0; i < p.count; i++) {let x = p.getX(i), z = p.getZ(i); const k = Math.pow(Math.hypot(x, z) / 42, 1.6) + .12; x *= k; z *= k; p.setXYZ(i, x, gh(x, z), z)} gg.computeVertexNormals()}
    const groundMat = new THREE.MeshStandardMaterial({color: 0x77736c, roughness: 1, metalness: 0});
    groundMat.onBeforeCompile = sh => {sh.vertexShader = 'varying vec3 vGP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGP = position;');
      sh.fragmentShader = 'varying vec3 vGP;\nfloat gh1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat gn(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(gh1(i),gh1(i+vec2(1,0)),f.x),mix(gh1(i+vec2(0,1)),gh1(i+vec2(1,1)),f.x),f.y);}\n' +
        sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= .72 + .3 * gn(vGP.xz * 2.3) + .16 * gn(vGP.xz * 19.) + .1 * gn(vGP.xz * 140.);')};
    const ground = new THREE.Mesh(gg, groundMat); ground.position.y = -.045; ground.receiveShadow = true; scene.add(ground);
    {const rg = new THREE.IcosahedronGeometry(1, 4), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) {const k = .7 + .45 * vn(rp.getX(i) * 1.9 + 7 + rp.getZ(i) * 1.3, rp.getY(i) * 2.1 + rp.getZ(i) * .8) + .08 * vn(rp.getX(i) * 9, rp.getY(i) * 9 + rp.getZ(i) * 7); rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k * .7, rp.getZ(i) * k)} rg.computeVertexNormals();
      for (const [x, z, sc] of [[-.62, .34, .07], [.74, .1, .045], [.5, .55, .03], [-1.5, -.9, .16], [1.9, -.3, .11], [-.2, .75, .025], [1.1, -1.9, .22], [-2.8, .6, .2]]) {
        const m = new THREE.Mesh(rg, groundMat); m.position.set(x, gh(x, z) - .045 + sc * .25, z); m.scale.setScalar(sc); m.rotation.set(x * 3, z * 5, x + z); m.castShadow = m.receiveShadow = true; scene.add(m)}}

    const loader = new L.GLTFLoader(); loader.setMeshoptDecoder(L.MeshoptDecoder);
    const bin = Uint8Array.from(atob(window.STATUE_DATA), c => c.charCodeAt(0)).buffer;
    return new Promise((res, rej) => loader.parse(bin, '', g => {
      root = g.scene; scene.add(root);
      const marble = new THREE.MeshStandardMaterial({color: 0xe4ddd0, roughness: .44, metalness: 0, envMapIntensity: .5});
      // Marble, as it behaves: faint grey veins and cloudy inclusions running through the stone, a warm grime
      // settled in the hollows (baked occlusion, red channel), light passing through where the stone is thin
      // (baked thickness, green channel), and a polish that varies across the surface.
      const MARBLE_GLSL = `varying vec3 vOP; uniform vec3 uRimA,uRimB,uRimAc,uRimBc; uniform float uSSS; float gThk=1.;
      float mh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float mn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float mf(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*mn(p);p=p*2.03+vec3(3.1,1.7,5.3);a*=.5;}return s;}
      vec3 marbleTone(vec3 p){
        vec3 q=p*vec3(3.2,1.6,3.2); float w=mf(q*1.3);
        float v=abs(sin((q.x*.6+q.y*1.1+q.z*.4)*3.+w*7.));           // long veins, bent by the warp
        float vein=(1.-smoothstep(.0,.07,v))*smoothstep(.45,.7,mf(q*.7+4.));
        float cloud=mf(p*7.)-.5;                                       // soft cloudy inclusions
        float grain=mn(p*260.)-.5;                                     // crystalline grain, barely there
        vec3 c=vec3(1.)+cloud*vec3(.05,.045,.04)+grain*.025;
        c*=mix(vec3(1.),vec3(.74,.73,.72),vein*.55);
        // centuries outside: pitting, streaks run down from where dust gathers, a grey film overall
        float pit=smoothstep(.62,.74,mn(p*70.))*smoothstep(.45,.65,mf(p*5.+2.));
        float streak=smoothstep(.5,.8,mf(vec3(p.x*26.,p.y*2.2,p.z*26.)))*smoothstep(.35,.7,mf(p*3.+9.));
        float blot=smoothstep(.52,.75,mf(p*4.3+17.));
        c*=1.-.28*pit; c*=mix(vec3(1.),vec3(.62,.6,.55),streak*.6); c*=mix(vec3(1.),vec3(.78,.76,.7),blot*.5);
        return c*vec3(.9,.89,.86);
      }`;
      const marbleVS = s => {s.vertexShader = 'varying vec3 vOP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position;')};
      const marbleU = {uRimA: {value: new THREE.Vector3()}, uRimB: {value: new THREE.Vector3()}, uRimAc: {value: new THREE.Color(.75, .8, .9)}, uRimBc: {value: new THREE.Color(.55, .45, .36)}, uSSS: {value: .1}};
      window.__statueMarbleU = marbleU;
      const aoFix = s => {
        Object.assign(s.uniforms, marbleU); marbleVS(s);
        return MARBLE_GLSL + '\n' + s.fragmentShader
          .replace('#include <color_fragment>', `
  #ifdef USE_COLOR
   float mAO = vColor.r; gThk = vColor.g;
   diffuseColor.rgb *= mix(vec3(.47,.44,.4), vec3(1.), pow(mAO, .75));   // grime in the hollows
  #endif
   diffuseColor.rgb *= marbleTone(vOP);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (1.45 + .5 * mf(vOP * 11.)), 0., 1.);')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
   {  // worn and chipped: the surface is no longer smooth
     float hB = mf(vOP * 60.) * .0007 - smoothstep(.62, .74, mn(vOP * 70.)) * smoothstep(.45, .65, mf(vOP * 5. + 2.)) * .0007 - smoothstep(.66, .8, mf(vOP * 6. + 31.)) * .0012;
     vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition); float hX = dFdx(hB), hY = dFdy(hB);
     vec3 r1 = cross(sY, normal), r2 = cross(normal, sX); float dt = dot(sX, r1);
     normal = normalize(abs(dt) * normal - sign(dt) * (hX * r1 + hY * r2));
   }`)
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
   {  // light through the stone: thin places glow, and lights from behind bleed round the edges
     vec3 Vw = normalize(-vViewPosition); vec3 Nn = normalize(normal); float thin = 1. - smoothstep(.05, .8, gThk);
     float ta = pow(clamp(dot(Vw, -normalize(uRimA + Nn * .35)), 0., 1.), 3.), tb = pow(clamp(dot(Vw, -normalize(uRimB + Nn * .35)), 0., 1.), 3.);
     reflectedLight.directDiffuse += diffuseColor.rgb * (uRimAc * ta + uRimBc * tb) * (.25 + 1.4 * thin);
     reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .9, .78) * uSSS * thin;
   }`);
      };
      const marbleAO = marble.clone(); marbleAO.vertexColors = true; marbleAO.onBeforeCompile = s => {s.fragmentShader = aoFix(s)};
      marble.onBeforeCompile = s => {s.fragmentShader = aoFix(s)};
      // her body carries the inscription on its second UV set: letters are cut in order as uProg runs 0 -> 1
      bodyMat = marble.clone(); bodyMat.vertexColors = true;
      const I = window.STATUE_INSC || {};
      if (I.ao) {bodyMat.map = tex(I.ao, 'image/webp', true); bodyMat.normalMap = tex(I.n, 'image/webp', false); bodyMat.normalScale.set(1.5, 1.5); U.order.value = tex(I.order, 'image/png', false, true)}
      bodyMat.onBeforeCompile = s => {
        s.uniforms.uProg = U.prog; s.uniforms.uOrder = U.order;
        let f = aoFix(s);
        f = 'uniform float uProg; uniform sampler2D uOrder;\nfloat insO(vec2 uv){return texture2D(uOrder,uv).r;}\nfloat insCut(vec2 uv){float o=insO(uv); return smoothstep(o-.004,o+.006,uProg)*step(o,.95);}\nfloat insFresh(vec2 uv){float o=insO(uv); float d=uProg-o; return step(o,.95)*smoothstep(-.002,.004,d)*(1.-smoothstep(.004,.05,d));}\n' + f;
        f = f.replace('#include <map_fragment>', `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  float cut = insCut(vMapUv);
  diffuseColor.rgb *= mix(vec3(1.), sampledDiffuseColor.rgb, cut);
  diffuseColor.rgb += insFresh(vMapUv) * vec3(.22,.2,.17);
#endif`);
        f = f.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * insCut(vNormalMapUv);'));
        s.fragmentShader = f;
      };
      root.traverse(o => {
        if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        const mn = (o.material && o.material.name) || '';
        if (mn === 'MouthDark') o.material = new THREE.MeshBasicMaterial({color: 0x0b0908});
        else if (o.morphTargetDictionary && 'jawOpen' in o.morphTargetDictionary) {body = o; o.material = bodyMat}
        else o.material = o.geometry.attributes.color ? marbleAO : marble;
      });
      mixer = new THREE.AnimationMixer(root);
      const yc = g.animations.find(a => a.name === 'yawn'), rc = g.animations.find(a => a.name === 'read');
      if (yc) {yawnA = mixer.clipAction(yc); yawnA.play(); yawnA.paused = true}
      if (rc) {readA = mixer.clipAction(rc); readA.play(); readA.paused = true; readA.setEffectiveWeight(0)}
      pose(0, 0); res();
    }, rej));
  }

  // y: yawn frame (0-96), r: read frame (0-24). Stop-motion: whole frames only.
  function pose(y, r) {
    if (!mixer) return;
    y = Math.floor(y); r = Math.floor(r);
    if (yawnA) {yawnA.time = Math.min(y, 96) / 12; yawnA.setEffectiveWeight(r > 0 ? 0 : 1)}
    if (readA) {readA.time = Math.min(r, 24) / 12; readA.setEffectiveWeight(r > 0 ? 1 : 0)}
    mixer.update(0);
    if (body) {const d = body.morphTargetDictionary, w = body.morphTargetInfluences; for (const k in MORPH) if (k in d) w[d[k]] = r > 0 ? 0 : mval(MORPH[k], y)}
  }

  // camera: 0 = whole figure, 1 = close on her bowed face and her forearm
  function shot(s, out, look) {
    const aspect = innerWidth / innerHeight, portrait = aspect < .8;
    const fov = portrait ? 46 : 30; cam.fov = fov;
    const h = 1.95, fit = (h / 2) / Math.tan(fov * Math.PI / 360) * (portrait ? 1.08 / Math.min(1, aspect / .62) : 1.0);
    const fullLook = new THREE.Vector3(-.1, .86, 0), fullPos = new THREE.Vector3(fit * -.28, .98, fit * .96);
    const RS = window.STATUE_READSHOT || {look: [.10, 1.37, .19], dir: [.48, .22, 1.09], dist: .98, pdist: .66};
    const rLook = new THREE.Vector3(...RS.look);
    const rPos = rLook.clone().add(new THREE.Vector3(...RS.dir).normalize().multiplyScalar(portrait ? RS.pdist / Math.min(1, aspect / .5) : RS.dist));
    const e = ease(clamp(s));
    out.lerpVectors(fullPos, rPos, e); look.lerpVectors(fullLook, rLook, e);
    out.y += Math.sin(e * Math.PI) * .08;
  }

  function sound(name) {
    if (window.__boringSound && window.__boringSound.muted) return;
    try {
      if (name === 'yawn' && window.STATUE_YAWN) {
        if (!audio) {audio = new Audio('data:audio/mpeg;base64,' + window.STATUE_YAWN); audio.volume = .9}
        audio.currentTime = 0; audio.play().catch(() => {});
      } else if (name === 'tap') {
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
        if (actx.state === 'suspended') actx.resume();
        const n = Math.floor(actx.sampleRate * .06), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6);
        const src = actx.createBufferSource(), bp = actx.createBiquadFilter(), g = actx.createGain();
        src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 2600 + Math.random() * 900; bp.Q.value = 2.2; g.gain.value = .1;
        src.connect(bp).connect(g).connect(actx.destination); src.start();
      }
    } catch (e) {}
  }

  function state(t) {
    if (reduce) return {y: 0, r: 24, v: 1, p: 1};
    let y = 0, r = 0, v = 0, p = 0;
    if (t >= tYawn) y = Math.min(96, (t - tYawn) * 12);
    if (t >= tTurn) {r = Math.min(24, (t - tTurn) * 12); v = ease(clamp((t - tTurn) / (T_TURN + .4)))}
    if (t >= tEngr) p = Math.floor(clamp((t - tEngr) / T_ENGRAVE) * 12 * T_ENGRAVE) / (12 * T_ENGRAVE);
    return {y, r, v, p};
  }
  let progOverride = null;
  const progU = p => p <= 0 ? -.01 : p * (230 / 255) * 1.01 + .002;
  const P = {pos: null, look: null};
  let yawnSounded = false;
  function draw(st) {
    pose(st.y, st.r); U.prog.value = progOverride !== null ? progOverride : progU(st.p);
    view = viewOverride !== null ? viewOverride : st.v;
    if (root) root.rotation.y = yaw;
    if (!P.pos) {P.pos = new THREE.Vector3(); P.look = new THREE.Vector3()}
    shot(view, P.pos, P.look); cam.position.copy(P.pos); cam.lookAt(P.look);
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    const MU = window.__statueMarbleU, RM = window.__stRims;
    if (MU && RM) {cam.updateMatrixWorld(); MU.uRimA.value.copy(RM[0].position).normalize().transformDirection(cam.matrixWorldInverse); MU.uRimB.value.copy(RM[1].position).normalize().transformDirection(cam.matrixWorldInverse)}
    R.render(scene, cam);
    window.__jump && window.__jump.over(); // [lightspeed] a jump landing here paints its drop-out over this frame
  }
  function render(now) {
    raf = requestAnimationFrame(render);
    if (!on) return;
    const t = now / 1000 - t0 + skip, st = state(t);
    if (!yawnSounded && st.y > 0 && st.r === 0) {yawnSounded = true; sound('yawn')}
    const letter = Math.floor(st.p * NCHARS); if (st.p > 0 && st.p < 1 && letter !== lastLetter) {lastLetter = letter; sound('tap')}
    if (!drag) {yaw += yawV; yawV *= .92} yaw = clamp(yaw, -.6, .6);
    draw(st);
    const ui = $('st-ui'); ui.classList.toggle('reading', st.r > 0); ui.classList.toggle('done', t >= tDone);
  }

  function guard(e) {if (!on) return; const c = $('fleet-gl'); if (e.target !== c) return; e.stopImmediatePropagation();
    if (e.type === 'pointerdown') {pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); c.setPointerCapture?.(e.pointerId); drag = pts.size === 1 ? {x: e.clientX} : null; if (pts.size === 2) {const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y)}}
    else if (e.type === 'pointermove' && pts.has(e.pointerId)) {
      const p = pts.get(e.pointerId); const dx = e.clientX - p.x; p.x = e.clientX; p.y = e.clientY;
      if (pts.size >= 2) {const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) nudge((d - pinch) * .004); pinch = d; return}
      if (drag) {yawV = dx * .006; yaw += yawV}
    } else if (e.type === 'pointerup' || e.type === 'pointercancel') {pts.delete(e.pointerId); if (!pts.size) {drag = null; pinch = 0}}
    else if (e.type === 'wheel') {e.preventDefault(); nudge(-(e.deltaMode ? e.deltaY * 16 : e.deltaY) * .0012)}
  }
  function nudge(d) {viewOverride = clamp((viewOverride !== null ? viewOverride : view) + d)}
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(t, guard, true);
  addEventListener('wheel', guard, {capture: true, passive: false});
  addEventListener('keydown', e => {if (!on) return; if (e.key === 'ArrowLeft') yaw -= .12; else if (e.key === 'ArrowRight') yaw += .12; else if (e.key === 'ArrowUp' || e.key === '+') nudge(.15); else if (e.key === 'ArrowDown' || e.key === '-') nudge(-.15); else return; e.stopImmediatePropagation(); e.preventDefault()}, true);

  function restart(at = 0) {t0 = performance.now() / 1000; skip = at; viewOverride = null; yaw = 0; yawV = 0; lastLetter = -1; yawnSounded = at > tYawn}
  const S = {
    has: k => k === 'about',
    show() {
      if (!ready) ready = build();
      $('fleet').classList.add('has-statue'); $('st-ui').hidden = false;
      ready.then(() => {
        on = true; restart(0);
        if (!raf) raf = requestAnimationFrame(render);
        requestAnimationFrame(() => $('st-ui').classList.add('on'));
      }).catch(() => {});
    },
    hide() {on = false; if (raf) {cancelAnimationFrame(raf); raf = 0} if (audio) audio.pause(); $('fleet').classList.remove('has-statue'); const u = $('st-ui'); u.classList.remove('on', 'reading', 'done'); u.hidden = true},
    // checking: draw the moment t (seconds from open) with the loop stopped
    at(t) {if (!root) return false; on = true; if (raf) {cancelAnimationFrame(raf); raf = 0} draw(state(t)); return true},
    times: {tYawn, tTurn, tEngr, tDone},
    prog: v => {progOverride = v},
    dbg: () => ({bodyMat, U, THREE, body, R}),
    ready: () => ready || (ready = build()),
  };
  const prev = window.__scene;
  window.__scene = {
    has: k => S.has(k) || (prev ? prev.has(k) : false),
    show: k => {if (S.has(k)) {prev && prev.hide(); S.show()} else {S.hide(); prev && prev.show(k)}},
    hide: () => {S.hide(); prev && prev.hide()},
    frame: (...a) => prev && prev.frame(...a),
  };
  window.__statue = S;
  $('st-back')?.addEventListener('click', () => window.__fleet && (window.__fleet.leave || window.__fleet.close)()); // [lightspeed] back with the arrival
  $('st-read')?.addEventListener('click', () => {if ($('st-ui').classList.contains('done')) restart(0); else restart(tTurn)});
})();
