/* Daylight through the rock door, as light in dusty air: one small canvas laid over the painting with a screen blend.
   Every beam has a source. The sun stands low behind us and reaches the deck only through the doorway, so what is lit is
   whatever the doorway lets past: its header truss, its hanging cables, the edge of the slab as it rolls shut, and our own
   boat, which stands in the light too. The paintings' depth maps (Depth Anything V2, fitted to the painted floor, which
   comes out as a true plane) say how far each brushstroke is, so a beam stops at what it lands on and passes behind what
   stands in front of it. The lamps have a cone each and nothing else glows.
   One pass, 512 x 288 at most, and a one-read resolve. If frames run slow it is dropped, and the painting stands on its own. */
(() => {
  const NONE = { ok: false, warmed: Promise.resolve(), draw() {}, mount() {}, init: () => Promise.resolve(false), dispose() {} };
  window.SHAFT = NONE;
  const VS = 'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;varying vec2 u;
uniform sampler2D tD,tA,tG,tN,tL;
uniform float uT,uEdge,uSun,uLamp,uIn,uNear,uOpen,uSet;       // time; where the slab's edge is (m); sun; lamps; 0 on the deck, 1 outside looking in; how much nearer we are to the door
const float F=1.2,AS=1.7778;                      // the paintings' lens
const vec3 S=vec3(.2,-.2,1.);                     // the sun's way through the deck: over our left shoulder, down and across
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 q=(i.xy+vec2(37.,17.)*i.z)+f.xy;vec2 r=texture2D(tN,(q+.5)/64.).yx;return mix(r.x,r.y,f.z);}
float VH(){return mix(.63,.7,uIn);}
float D(vec2 q){float d=texture2D(tD,q).r;d*=d;float f=(q.y-.63)/.382;return uIn<.5&&f>.02&&abs(d-f)<.03?f:d;}   // the painted floor is a true plane: read it as one
float Z(vec2 q){float d=D(q);return mix(6.28/max(d,.045),1./(.0055+d*.0572)/uNear,uIn);}
vec3 ray(vec2 q){return vec3((q.x-.5)*AS/F,(VH()-q.y)/F,1.);}
vec2 scr(vec3 p){return vec2(p.x/p.z*F/AS+.5,VH()-p.y/p.z*F);}
// what of the sun comes through the doorway to a point p; e is how far past the door it is
float door(vec3 p,float e,float soft){
  vec2 q=p.xy-S.xy*e;q.x=mix(q.x,(q.x+9.)*.75-9.,uIn);                  // seen from outside the opening is painted a little wider
  float w=.06+.011*max(e,0.),jag=(texture2D(tN,vec2(.31,q.y*.05)).r-.5)*.9;
  float slab=smoothstep(uEdge+jag-w,uEdge+jag+w,q.x);
  vec2 g=vec2((q.x+10.)/20.,1.-(q.y+2.5)/14.);
  float blow=smoothstep(.40,.62,n3(vec3(q*vec2(.42,.12)+vec2(uT*.06,uT*.01),uT*.03)));   // dust blowing past the doorway outside breaks the light into shafts
  // with the door wide open that is still enough haze to grey the whole deck. So in the air (never on what the light lands on) the
  // half of the doorway the slab crosses first is held to a few narrow shafts with clear dark between them; the other half only a little
  float half1=1.-smoothstep(-5.2,-4.2,q.x);
  blow*=1.-soft*(1.-uIn)*max(half1,uOpen)*(1.-1.25*smoothstep(.47,.63,n3(vec3(q*vec2(1.05,.2)+vec2(uT*.05,uSet),7.+uT*.03))));
  vec2 o=texture2D(tG,g).rg;return slab*mix(mix(.5,0.,soft),1.,blow)*mix(o.r,o.g,soft)*step(0.,g.x)*step(g.x,1.);
}
// a lamp's cone, taken where the line of sight crosses the lamp's own distance
float cone(vec3 rd,float zs,float Lz,float Ly){
  vec3 p=rd*Lz;float dn=Ly-p.y;if(dn<0.)return 0.;
  float r=abs(p.x)/(.22+dn*.62),c=exp(-r*r*2.6)/(1.+dn*.55);
  return c*smoothstep(0.,.35,dn)*smoothstep(Lz-1.2,Lz+1.2,zs)*(.7+.6*n3(vec3(p.x*.5+uT*.05,p.y*.5+uT*.03,Lz+uT*.04)));
}
void main(){
  float zs=Z(u),jit=mod(gl_FragCoord.x,2.)*.5+mod(gl_FragCoord.x+gl_FragCoord.y,2.)*.25;
  vec3 rd=ray(u),out3=vec3(0.);
  float Zd=mix(-8.,32./uNear,uIn),z0=max(.4,Zd),z1=min(zs,mix(62.,z0+60.,uIn));
  float gust=.95+.1*n3(vec3(uT*.35,2.,5.));       // dust blowing past the doorway outside, never a pulse
  if(uSun>.003&&z1>z0){
    float acc=0.,pz=z0;
    for(int i=0;i<18;i++){
      float k=(float(i)+jit)/18.,z=z0+(z1-z0)*k*sqrt(k);vec3 p=rd*z;
      float v=door(p,z-Zd,1.);
      if(uIn<.5){
        if(z>14.6){vec3 t=p-S*(z-14.4);vec2 q=scr(t);v*=1.-smoothstep(.36,.41,D(q))*step(q.y,.255)*step(.17,q.x)*step(q.x,.83);}   // the first roof truss throws its lattice
        float b=length(p.xy-S.xy*z-vec2(0.,-.25));v*=mix(.25,1.,smoothstep(.75,1.7,b));                                                      // our own boat
      }
      float dust=.45+1.1*n3(p*.55+vec3(uT*.12,uT*.04,-uT*.07));
      acc+=v*dust*(z-pz)*exp(-(z-z0)*.05);pz=z;
    }
    float haze=1.-exp(-acc*mix(.07,.055,uIn));out3+=vec3(1.,.71,.45)*mix(haze*smoothstep(.04,.55,haze)*1.25,haze*smoothstep(.0,.42,haze)*1.15,uIn)*uSun*gust;   // thin air stays clear, the shafts stand out of it
    // and where it lands: how each surface faces the door, and what stands in its way, is worked out beforehand (deck_l)
    if(uIn<.5){
      vec3 P=rd*zs;vec2 b=P.xy-S.xy*zs-vec2(0.,-.25);
      float lit=door(P,zs-Zd,0.)*texture2D(tL,u).r*1.15*mix(.35,1.,smoothstep(.8,1.7,length(b)));
      vec3 al=texture2D(tA,u).rgb;out3+=(al*1.5+al*al*.8)*vec3(1.25,.95,.64)*lit*1.4*uSun*gust;
    }
  }
  if(uIn<.5&&uLamp>.003){
    float c=cone(rd,zs,16.4,4.62)*1.+cone(rd,zs,27.5,4.7)*.8+cone(rd,zs,38.,4.75)*.6+cone(rd,zs,50.,4.8)*.5;
    out3+=vec3(1.,.8,.5)*c*uLamp;
  }
  gl_FragColor=vec4(out3,1.);
}`;

  // four neighbouring pixels each take the march at a different phase; reading between them averages the four
  const RS = 'precision mediump float;varying vec2 u;uniform sampler2D t;uniform vec2 o;void main(){gl_FragColor=vec4(texture2D(t,vec2(u.x,1.-u.y)+o).rgb,1.);}';

  let cv, gl, pr, rs, fb, ft, U = {}, tx = {}, ok = false, slow = 0, last = 0, forced = false;
  const get = (src, w, h) => new Promise((res, rej) => { const i = new Image(); let n = 0; i.crossOrigin = 'anonymous';
    i.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(i, 0, 0, w, h); res(c); };
    i.onerror = () => { if (n++ < 3) setTimeout(() => { i.src = src + '?r=' + n; }, 600 * n); else rej(new Error(src)); }; i.src = src; });
  // a picture decoded off the main thread, already at the size it is used at
  async function pic(src, w, h) {
    if (window.createImageBitmap) for (let n = 0; n < 3; n++) {
      try { const r = await fetch(src + (n ? '?r=' + n : '')); if (!r.ok) throw 0; return await createImageBitmap(await r.blob(), { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); }
      catch (e) { if (e) break; await new Promise(r => setTimeout(r, 600 * (n + 1))); }   // e: this browser will not make one that way
    }
    return get(src, w, h);
  }
  const next = () => new Promise(r => { let d = 0; const g = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(g); setTimeout(g, 120); });
  function tex(src, rep) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; }
  // the doorway as the sun sees it, 20 m x 14 m: open air, with the ironwork the door painting shows hung across it
  function gate() {
    const K = 25.6, HH = 358, c = document.createElement('canvas'); c.width = 512; c.height = HH; const x = c.getContext('2d'), X = m => (m + 10) * K, Y = m => HH - (m + 2.5) * K;
    x.fillStyle = '#000'; x.fillRect(0, 0, 512, HH); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(X(-9), HH); for (let i = 0; i <= 14; i++) x.lineTo(X(Math.min(4.5, i - 9)), Y(10.4 + 0.5 * Math.sin(i * 2.1) + 0.3 * Math.sin(i * 5.3))); x.lineTo(X(4.5), HH); x.fill();   // a rough rock head
    x.strokeStyle = x.fillStyle = '#000'; const L = (a, b, d, e, w) => { x.lineWidth = w * K; x.beginPath(); x.moveTo(X(a), Y(b)); x.lineTo(X(d), Y(e)); x.stroke(); };
    L(-9, 8.9, 9, 8.9, 0.5); L(-9, 7.1, 9, 7.1, 0.45); for (let i = -9; i < 9; i += 2.4) { L(i, 7.1, i + 1.2, 8.9, 0.32); L(i + 1.2, 8.9, i + 2.4, 7.1, 0.32); }      // the header truss
    for (const a of [-7.2, -4.4, 1.5]) { x.fillRect(X(a), Y(11), 0.95 * K, (11 - 3.4 - a * 0.12) * K); }                                                               // the slab's hoisting cables, in bundles
    x.fillRect(X(3.9), Y(11), 0.22 * K, 14 * K);                                                                                                                       // the counterweight's guide
    const b = document.createElement('canvas'); b.width = 512; b.height = HH; const y = b.getContext('2d'); // red: as it lands on things; green: softer, for the air
    const pass = (f, col) => { const t = document.createElement('canvas'); t.width = 512; t.height = HH; const z = t.getContext('2d'); z.filter = f; z.drawImage(c, 0, 0); z.filter = 'none'; z.globalCompositeOperation = 'multiply'; z.fillStyle = col; z.fillRect(0, 0, 512, HH); y.drawImage(t, 0, 0); };
    y.globalCompositeOperation = 'lighter'; pass('blur(1.6px)', '#f00'); pass('blur(5px)', '#0f0'); return b;
  }
  function grain() { const n = 64, d = new Uint8Array(n * n * 4); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, v = new Uint8Array(n * n).map(() => r() * 256);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = v[y * n + x]; d[i + 1] = v[((y + 63 * 17 + 0) % n) * n + ((x + 63 * 37) % n)]; d[i + 3] = 255; }
    return new ImageData(new Uint8ClampedArray(d.buffer), n, n); }

  // Two halves. First the program: built and drawn with once, on blank textures, before anything on screen is moving, because the
  // first draw is where a graphics driver really compiles. Then the pictures, one to a frame, whenever they arrive.
  let begun = null, isWarm; const warmed = new Promise(r => { isWarm = r; });
  const init = (o = {}) => (begun = begun || make(o));
  async function make(o) {
    forced = !!o.force;
    try {
      const small = Math.min(innerWidth, innerHeight) < 600; const w = small ? 384 : 512, h = small ? 216 : 288;
      const im = [pic('img/deck_d.webp', 640, 360), pic('img/deck.webp', 512, 288), pic('img/door_d.webp', 640, 360), pic('img/deck_l.webp', 640, 360)]; im.forEach(p => p.catch(() => {}));
      cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.className = 'shaft'; cv.setAttribute('aria-hidden', 'true');
      gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !forced }); if (!gl) { isWarm(); return false; }
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
      pr = gl.createProgram(); const a = sh(gl.VERTEX_SHADER, VS), b = sh(gl.FRAGMENT_SHADER, FS); gl.attachShader(pr, a); gl.attachShader(pr, b); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
      rs = gl.createProgram(); gl.attachShader(rs, a); gl.attachShader(rs, sh(gl.FRAGMENT_SHADER, RS)); gl.bindAttribLocation(rs, 0, 'a'); gl.linkProgram(rs);
      // let the driver compile on its own time where it can, so nothing on screen waits for it
      const par = gl.getExtension('KHR_parallel_shader_compile'); if (par) for (let i = 0; i < 100 && gl && !(gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR) && gl.getProgramParameter(rs, par.COMPLETION_STATUS_KHR)); i++) await new Promise(r => setTimeout(r, 16));
      if (!gl) return false;
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(b) || gl.getProgramInfoLog(pr));
      ft = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ft); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ft, 0);
      gl.useProgram(rs); gl.uniform1i(gl.getUniformLocation(rs, 't'), 5); gl.uniform2f(gl.getUniformLocation(rs, 'o'), 0.5 / w, 0.5 / h);
      gl.useProgram(pr); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      for (const n of ['tD', 'tA', 'tG', 'tN', 'tL', 'uT', 'uEdge', 'uSun', 'uLamp', 'uIn', 'uNear', 'uOpen', 'uSet']) U[n] = gl.getUniformLocation(pr, n);
      ['tD', 'tA', 'tG', 'tN', 'tL'].forEach((n, i) => gl.uniform1i(U[n], i));
      const blank = tex(new ImageData(1, 1)), bind = () => [tx.art, tx.gate, tx.n, tx.lit, ft].forEach((t, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      tx = { deck: blank, art: blank, door: blank, gate: tex(gate()), n: tex(grain(), true), lit: blank }; bind();
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); drop(); });
      paint({ sun: 1, lamp: 0.2 }); paint({ sun: 1, inside: 1 }); gl.flush(); isWarm();
      for (const [k, p] of [['deck', im[0]], ['art', im[1]], ['door', im[2]], ['lit', im[3]]]) { const src = await p; await next(); if (!gl) return false; gl.activeTexture(gl.TEXTURE0); tx[k] = tex(src); if (src.close) src.close(); }
      bind(); paint({ t: 0, sun: 0, lamp: 0 }); gl.flush(); ok = SHAFT.ok = true; return true;
    } catch (e) { console.warn('light', e); isWarm(); return false; }
  }
  function drop() { ok = SHAFT.ok = false; if (cv) { cv.style.transition = 'opacity .4s'; cv.style.opacity = 0; const c = cv; setTimeout(() => c.remove(), 450); } }
  // put it into a shot, over the painting it lights
  function mount(parent, before) { if (cv) { parent.insertBefore(cv, before || null); last = 0; slow = 0; } }
  // clear thins the haze of the open door; it lets go as the slab nears half-way, unless hold keeps it to exactly what is asked
  function paint({ t = 0, edge = -9.6, sun = 1, lamp = 0.1, inside = 0, near = 1, clear = 0, set = 3, hold = 0 }) {
    gl.useProgram(pr); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, cv.width, cv.height); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, inside ? tx.door : tx.deck);
    gl.uniform1f(U.uT, t); gl.uniform1f(U.uEdge, edge); gl.uniform1f(U.uSun, sun); gl.uniform1f(U.uLamp, lamp); gl.uniform1f(U.uIn, inside); gl.uniform1f(U.uNear, near); gl.uniform1f(U.uSet, set); const k = hold ? 1 : Math.min(1, Math.max(0, (-4.1 - edge) / 3)); gl.uniform1f(U.uOpen, inside ? 0 : clear * k * k * (3 - 2 * k)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(rs); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function draw(a) {
    if (!ok) return; paint(a);
    // the guard: a dozen slow frames running and the effect goes, quietly
    const now = performance.now(); if (last) { const dt = now - last; if (dt > 27 && dt < 400) slow++; else slow = Math.max(0, slow - 2); if (slow > 12 && !forced) drop(); } last = now;
  }
  function dispose() { isWarm(); if (!gl) return; ok = SHAFT.ok = false; try { cv.remove(); const e = gl.getExtension('WEBGL_lose_context'); e && e.loseContext(); } catch (_) {} gl = null; }
  window.SHAFT = { ok: false, warmed, init, mount, draw, dispose, get el() { return cv; } };
})();
