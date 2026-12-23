/* The briefing room (scene 18b, About). The war-room set, real geometry, with its light baked in Blender (Cycles) into one
   texture per object, so it costs a phone nothing: the room's own lamps in one pass, the big screen's spill in a second
   pass that follows the live screen. Red-orange phosphor comes only from the screen. Controls are things on the desks. */
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/three/libs/meshopt_decoder.module.js';

const H = window.HOME, { RM, SND, RADIO, CARDS, calm, wait, clamp, ss, seg, lerp, glow, fit } = H;
const $ = id => document.getElementById(id);
const cv = document.querySelector('#room canvas.gl');
const ROOM = (window.ROOM = { ok: false, start() {} });
const ready = () => { ROOM.settled = true; window.dispatchEvent(new Event('room-ready')); };

const NAMES = ['shell_rock', 'shell_steel', 'plinth', 'display', 'console_L', 'console_R', 'chair_1', 'chair_2', 'chair_3', 'props'];
const PH = [1.0, 0.36, 0.15];                          // phosphor, as light on rock and steel

let renderer = null;
// ask a spare canvas first, so a machine without WebGL goes quietly to paper
const can = (() => { try { const t = document.createElement('canvas'); return !!(t.getContext('webgl2') || t.getContext('webgl')); } catch (_) { return false; } })();
if (can) { try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; } }

if (!renderer) ready();
else init().catch(e => { console.warn('room', e); ROOM.ok = false; ready(); });

async function init() {
  renderer.setClearColor(0x0d0807, 1); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.05, 60);
  const U = { uGlow: { value: 0 }, uFade: { value: 0 }, uTint: { value: new THREE.Vector3(...PH) } };

  /* ----- load: geometry, then a baked picture of the light for every object ----- */
  let got = 0; const total = NAMES.length * 2 + 2; const tick = () => H.progress(++got / total);
  const tl = new THREE.TextureLoader();
  const dress = (t, u) => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (/console|steel|plinth|rock|props/.test(u)) t.anisotropy = 4; else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t; };
  // decoded off the main thread and handed over as pixels, so putting one on the graphics card is only a copy
  const RAW = { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  const tex = async u => {
    if (window.createImageBitmap) for (let n = 0; n < 3; n++) {
      try { const r = await fetch(u + (n ? '?r=' + n : ''), { priority: 'low' }); if (!r.ok) throw 0; const bm = await createImageBitmap(await r.blob(), RAW), t = dress(new THREE.Texture(bm), u); t.needsUpdate = true; tick(); return t; }
      catch (e) { if (e) break; await wait(700 * (n + 1)); }   // e: this browser will not make one that way; the old road still works
    }
    return new Promise(res => { let n = 0; const go = () => tl.load(u, t => { dress(t, u); tick(); res(t); }, undefined, () => { if (n++ < 3) setTimeout(go, 700 * n); else { tick(); res(null); } }); go(); });
  };
  const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
  const glP = (async () => {
    let buf = null; for (let n = 0; !buf; n++) { try { const r = await fetch('room/room.glb' + (n ? '?r=' + n : ''), { priority: 'low' }); if (!r.ok) throw new Error('room.glb ' + r.status); buf = await r.arrayBuffer(); } catch (e) { if (n > 2) throw e; await wait(800 * (n + 1)); } }
    tick(); await calm(1); return new Promise((res, rej) => ld.parse(buf, 'room/', res, rej));   // unpacked when the picture can spare the time
  })();
  const T = {}; const jobs = [];
  for (const n of NAMES) { jobs.push(tex(`room/t/${n}.webp`).then(t => { T[n] = t; })); jobs.push(tex(`room/t/${n}_g.webp`).then(t => { T[n + '_g'] = t; })); }
  jobs.push(tex('room/t/shell_rock_a.webp').then(t => { T.rock_a = t; }));
  const [gl] = await Promise.all([glP, ...jobs]); await calm(1);
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  const grey = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); grey.needsUpdate = true;
  const mat = n => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tBase: { value: T[n] || black }, tGlow: { value: T[n + '_g'] || black }, ...U },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tBase,tGlow;uniform float uGlow,uFade;uniform vec3 uTint;varying vec2 vUv;void main(){vec3 b=texture2D(tBase,vUv).rgb*uFade;vec3 g=texture2D(tGlow,vUv).rgb*uTint*uGlow;gl_FragColor=vec4(1.-(1.-b)*(1.-g),1.);}' });
  // the rock: its light lives on its own six flat charts (floor, ceiling, four walls), so it filters cleanly at any distance;
  // the rock's own colour map only adds grain on top
  const rockMat = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tBase: { value: T.shell_rock || black }, tGlow: { value: T.shell_rock_g || black }, tDet: { value: T.rock_a || grey }, ...U },
    vertexShader: 'attribute vec2 aLm;varying vec2 vLm;varying vec3 vW;void main(){vLm=aLm;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    // hewn stone: one painted rock texture laid on from three sides (so it never stretches), the baked light multiplied over it.
    // The painting's own darks are deepened into crevices, and its chisel planes catch a little of the light as if raked.
    fragmentShader: `uniform sampler2D tBase,tGlow,tDet;uniform float uGlow,uFade;uniform vec3 uTint;varying vec2 vLm;varying vec3 vW;
vec3 tri(vec3 p,vec3 w){return texture2D(tDet,p.zy).rgb*w.x+texture2D(tDet,p.xz).rgb*w.y+texture2D(tDet,p.xy).rgb*w.z;}
void main(){
  vec3 n=normalize(cross(dFdx(vW),dFdy(vW))),w=pow(abs(n),vec3(3.));w/=(w.x+w.y+w.z);
  vec3 p=vW*.36,d=tri(p,w);float l=dot(d,vec3(.3,.59,.11));
  float up=dot(tri(p+vec3(.004,.006,.004),w),vec3(.3,.59,.11));          // the same stone a finger's width along: which way a facet leans
  float rake=clamp(1.+(l-up)*2.2,.72,1.28),crev=smoothstep(.1,.42,l);
  float fl=w.y*(1.-smoothstep(.12,.4,vW.y));                              // the floor is swept and walked on: flatter, quieter, the same red dust trodden in
  vec3 alb=mix(d*2.5*mix(.3,1.,crev)*rake,mix(vec3(.66,.545,.47),d*2.5,.4)*mix(.6,1.,crev)*.6,fl);
  // light that has bounced round a red room: just enough that no corner is a hole
  vec3 lm=texture2D(tBase,vLm).rgb,bounce=vec3(.115,.098,.086);
  vec3 q=vW-vec3(0.,2.3,-2.6);float fall=1./(1.+dot(q*q,vec3(.030,.055,.018)))*(1.-.5*smoothstep(4.6,5.6,vW.y));   // the lamps hang in the middle: the stone goes down into brown away from them
  vec3 b=min((lm*mix(.45,1.,fall)+bounce*mix(.6,1.,fall))*alb,1.)*uFade;vec3 g=texture2D(tGlow,vLm).rgb*alb*uTint*uGlow;
  gl_FragColor=vec4(1.-(1.-b)*(1.-g),1.);}` });
  // the two work lamps over the desks: each hangs in the dust it has always hung in, and that is all you see of it, a very faint cone
  const cones = [], coneMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uFade: U.uFade, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN,vV,vP;varying float vY;void main(){vY=uv.y;vP=(modelMatrix*vec4(position,1.)).xyz;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform float uFade,uT;varying vec3 vN,vV,vP;varying float vY;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){float e=pow(abs(dot(normalize(vN),normalize(vV))),2.4),d=1.-vY;   // 0 at the lamp, 1 where the desks are
  float a=e*(.25+.75*exp(-d*3.2))*smoothstep(1.,.45,d)*smoothstep(0.,.04,d)*(.65+.7*n3(vP*1.5+vec3(uT*.05,uT*.03,-uT*.04)));
  gl_FragColor=vec4(vec3(1.,.82,.56)*a*.2*uFade,1.);}` });
  const shadeG = new THREE.CylinderGeometry(0.07, 0.36, 0.24, 28, 1, true), shadeO = new THREE.MeshBasicMaterial({ color: 0x1c211c }), shadeI = new THREE.MeshBasicMaterial({ color: 0xc79a5c, side: THREE.BackSide });
  for (const X of [-1.6, 1.6]) {
    const L = 3.5, r0 = 0.3, g = new THREE.CylinderGeometry(r0, r0 + L * 0.42, L, 48, 1, true); g.translate(0, -L / 2, 0); const c = new THREE.Mesh(g, coneMat); c.position.set(X, 4.38, -0.6); c.rotation.x = 0.1; c.renderOrder = 3;
    const o = new THREE.Mesh(shadeG, shadeO), i = new THREE.Mesh(shadeG, shadeI); for (const m of [o, i]) { m.position.set(X, 4.52, -0.6); scene.add(m); }   // an enamel shade, as the lamps on the deck have
    scene.add(c); cones.push(c);
  }
  let crt = null;
  gl.scene.traverse(o => { if (!o.isMesh) return; const n = NAMES.includes(o.name) || o.name === 'crt_screen' ? o.name : (o.parent && o.parent.name) || o.name;
    if (n === 'crt_screen') { crt = o; return; }
    if (n === 'shell_rock') { const g = o.geometry, lm = g.attributes.uv1 || g.attributes.uv2; if (lm) { g.setAttribute('aLm', lm); o.material = rockMat(); } else o.material = mat(n); }
    else if (NAMES.includes(n)) o.material = mat(n); else o.visible = false; });
  scene.add(gl.scene); scene.updateMatrixWorld(true);
  if (!crt) throw new Error('no screen');

  /* ----- the big screen: a vector display. Everything on it is drawn with a beam: Hershey letters, line diagrams. ----- */
  const small = () => innerWidth < 700;
  const CW = small() ? 1536 : 2048, CH = CW / 2, sc = document.createElement('canvas'); sc.width = CW; sc.height = CH; const x = sc.getContext('2d');
  const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace; stex.flipY = false; stex.anisotropy = 8;
  crt.material = new THREE.MeshBasicMaterial({ map: stex, toneMapped: false });
  const u = CW / 100;
  const MARK = ['M0,0h5.65c1.52,0,2.63.88,2.63,2.46,0,1.14-.18,1.9-1.34,2.31v.04c1.13.38,1.34,1.06,1.34,2.18,0,1.66-.98,2.6-2.63,2.6H0V0ZM4.89,3.55c0-.44-.37-.48-.72-.48h-.77v.95h.71c.3,0,.78-.07.78-.47ZM4.89,6.14c0-.4-.47-.47-.78-.47h-.71v.95h.82c.36,0,.67-.05.67-.48Z', 'M8.82,7.35V2.49c0-1.31,1.04-2.49,2.39-2.49h3.21c1.49,0,2.59,1.01,2.59,2.52v4.86c0,1.42-1.69,2.22-2.93,2.22h-2.54c-1.38,0-2.72-.71-2.72-2.24ZM13.52,5.53v-1.27c0-.38-.01-1.06-.55-1.06s-.54.67-.54,1.06v1.4c0,.36.07.88.54.88.53,0,.55-.62.55-1.01Z', 'M17.68,0h5.42c1.5,0,2.81.86,2.81,2.47v1.51c0,1.07-.79,2-1.8,2.28l.04.04h2.65V0h3.51v9.59h-6.61c-.67,0-1.1-.36-1.55-.83l-1-1.04v1.87h-3.48V0ZM22.65,3.79c0-.61-.54-.56-1.01-.56h-.49v1.25h.49c.56,0,1.01,0,1.01-.68Z', 'M31.27,0h3.38l1.77,2.76V0h3.53v9.59h-3.51l-1.66-2.69v2.69h-3.51V0Z', 'M40.74,7.39V2.53c0-1.28.84-2.53,2.22-2.53h4.25v3.41h-2.18c-.83,0-.89,1.04-.89,1.64,0,.94.16,1.28,1.09,1.28v-2.18h3.24v5.44h-4.91c-1.34,0-2.82-.67-2.82-2.21Z'].map(d => new Path2D(d));
  const PASS = [[5, 0.10, '255,90,38'], [2.2, 0.42, '255,90,38'], [1, 0.95, '255,196,150']];
  // a polyline (or closed shape) in beam strokes
  function line(pts, a = 1, lw = 0.2, close = false) {
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const [k, al, col] of PASS) { x.strokeStyle = `rgba(${col},${al * a})`; x.lineWidth = lw * u * k; x.beginPath(); x.moveTo(pts[0] * u, pts[1] * u); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i] * u, pts[i + 1] * u); if (close) x.closePath(); x.stroke(); }
  }
  // Simon's own mark, as an outline the beam traces; w = its width in screen units
  function mark(cx, cy, w, a = 1) {
    const s = w * u / 48.46;
    for (const [k, al, col] of PASS) { x.save(); x.translate(cx * u - w * u / 2, cy * u - 9.59 * s / 2); x.scale(s, s); x.strokeStyle = `rgba(${col},${al * a})`; x.lineWidth = 0.16 * u * k / s; x.lineJoin = 'round'; for (const p of MARK) x.stroke(p); x.restore(); }
  }
  const txt = (s, X, Y, h, a = 1, n = 1e9, al = 'left') => glow(x, s, X * u, Y * u, h * u, a, n, al);
  function wrap(s, h, w) { const out = []; let ln = ''; for (const wd of s.split(' ')) { const t = ln ? ln + ' ' + wd : wd; if (HERSHEY.width(t, h) > w && ln) { out.push(ln); ln = wd; } else ln = t; } if (ln) out.push(ln); return out; }
  // the diagrams: each draws inside a box (bx,by,bw,bh) and comes on in steps as p goes 0..1
  const ART = {
    mark(bx, by, bw, bh, p) { const cx = bx + bw / 2, cy = by + bh * 0.42, w = bw * 0.72; if (p > 0.1) mark(cx, cy, w); if (p > 0.4) { txt('\u201c', cx - w / 2 - 3.6, cy - 4.6, 4.2); txt('\u201d', cx + w / 2 + 0.6, cy - 4.6, 4.2); } if (p > 0.7) { line([bx + 2, by + bh * 0.72, bx + bw - 2, by + bh * 0.72], 0.5, 0.1); txt('QRY-000 \u00b7 RED ROCK \u00b7 HOME', cx, by + bh * 0.78, 1.25, 0.8, 1e9, 'center'); } },
    grid(bx, by, bw, bh, p) { const c = 5, r = 4, g = bw / (c * 1.45), ox = bx + (bw - (c * 1.45 - 0.45) * g) / 2, oy = by + 1; let i = 0;
      for (let j = 0; j < r; j++) for (let k = 0; k < c; k++, i++) { if (i / (c * r) > p * 1.3) return; const X = ox + k * g * 1.45, Y = oy + j * g * 1.45; if (j === 2 && k === 3) { const m = g / 2; line([X + m, Y - m * 0.25, X + g + m * 0.25, Y + m, X + m, Y + g + m * 0.25, X - m * 0.25, Y + m], 1, 0.26, true); } else line([X, Y, X + g, Y, X + g, Y + g, X, Y + g], 0.42, 0.13, true); } },
    crate(bx, by, bw, bh, p) { const cx = bx + bw / 2, w = bw * 0.33, d = bw * 0.18, hh = bh * 0.52, y0 = by + bh * 0.2, yb = y0 + hh, sk = d * 0.55;
      const A = [cx - w, y0 + sk], Bp = [cx + w * 0.55, y0 + sk], C = [cx + w * 0.55 + d, y0], D = [cx - w + d, y0];
      line([...A, ...Bp, Bp[0], yb + sk, A[0], yb + sk], 1, 0.2, true); if (p > 0.25) { line([...A, ...D, ...C, ...Bp], 1, 0.2); line([...C, C[0], yb, Bp[0], yb + sk], 1, 0.2); }
      if (p > 0.5) for (const f of [0.18, 0.82]) line([A[0], y0 + sk + hh * f, Bp[0], y0 + sk + hh * f], 0.5, 0.11);
      if (p > 0.7) { const mw = (Bp[0] - A[0]) * 0.62, mx = (A[0] + Bp[0]) / 2, my = y0 + sk + hh * 0.5; mark(mx, my, mw); txt('\u201c', mx - mw / 2 - 2.3, my - 2.6, 2.4); txt('\u201d', mx + mw / 2 + 0.5, my - 2.6, 2.4); } },
    angle(bx, by, bw, bh, p) { const cx = bx + bw * 0.6, cy = by + bh * 0.4, s = bw * 0.16, o = s * 0.5;
      line([cx - s, cy - s + o, cx + s, cy - s + o, cx + s, cy + s + o, cx - s, cy + s + o], 1, 0.2, true); if (p > 0.2) { line([cx - s + o, cy - s, cx + s + o, cy - s, cx + s + o, cy + s, cx + s, cy + s + o], 1, 0.2); line([cx - s, cy - s + o, cx - s + o, cy - s], 1, 0.2); line([cx + s, cy - s + o, cx + s + o, cy - s], 1, 0.2); }
      const ex = bx + bw * 0.06, ey = by + bh * 0.66; if (p > 0.45) { x.setLineDash([u * 0.8, u * 0.6]); line([ex, ey, cx - s, cy - s + o], 0.7, 0.11); line([ex, ey, cx + s, cy + s + o], 0.7, 0.11); x.setLineDash([]); line([ex - 1, ey - 1, ex + 1, ey, ex - 1, ey + 1], 1, 0.2); }
      if (p > 0.7) txt('MARKS \u00b7 SYSTEMS \u00b7 SITES \u00b7 FORM', bx + bw / 2, by + bh * 0.8, 1.15, 0.85, 1e9, 'center'); },
    crew(bx, by, bw, bh, p) { const rows = [['SIMON', 'DESIGNER'], ['MACHINES', 'THE REST'], ['YOU', 'NAVIGATOR']]; rows.forEach((r, i) => { if (p < 0.15 + i * 0.25) return; const Y = by + 1.5 + i * bh * 0.24; txt(r[0], bx + 1, Y, 1.9, 1); txt(r[1], bx + bw - 1, Y + 0.3, 1.3, 0.7, 1e9, 'right'); line([bx + 1, Y + 3.6, bx + bw - 1, Y + 3.6], 0.45, 0.1); }); }
  };
  let card = 0, cardT = -1, crtKey = '', whole = false;   // whole: the first card is already on the screen, because it was in the still
  function paint(now) {
    const tallL = H.tall(), c = CARDS[card], t = cardT < 0 ? -1 : (now - cardT) / 1000, R = RADIO.now(now);
    const n = t < 0 ? 0 : RM || whole ? 1e9 : Math.floor(t * 110), p = t < 0 ? 0 : RM || whole ? 1 : clamp((t - 0.25) / 1.1);
    const key = [card, Math.min(n, 400), p.toFixed(2), tallL, R ? R.who + R.text + Math.min(R.n, 80) + R.a.toFixed(1) : ''].join('|'); if (key === crtKey) return; crtKey = key;
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#070302'; x.fillRect(0, 0, CW, CH);
    const g = x.createRadialGradient(CW / 2, CH / 2, CH * 0.1, CW / 2, CH / 2, CW * 0.6); g.addColorStop(0, 'rgba(255,90,38,.05)'); g.addColorStop(1, 'rgba(255,90,38,0)'); x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = 'rgba(255,90,38,.07)'; x.lineWidth = Math.max(1, u * 0.06); for (let i = 1; i < 16; i++) { x.beginPath(); x.moveTo(i * CW / 16, 0); x.lineTo(i * CW / 16, CH); x.stroke(); } for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(0, i * CH / 8); x.lineTo(CW, i * CH / 8); x.stroke(); }
    const L = 7, Rr = 93;
    if (t >= 0) {
      txt('QUARRY \u00b7 BRIEFING', L, 4.6, tallL ? 1.9 : 1.25, 0.75); txt(`CARD ${card + 1} OF ${CARDS.length}`, Rr, 4.6, tallL ? 1.9 : 1.25, 0.75, 1e9, 'right');
      line([L, tallL ? 8.2 : 7.2, Rr, tallL ? 8.2 : 7.2], 0.5, 0.09);
      // the title cuts on whole, like a main title; the text is drawn on; the diagram comes on in steps
      const th = tallL ? 5.2 : 4.2, ty = tallL ? 10.6 : 9.6; txt(c.title, L, ty, fit(c.title, th * u, (Rr - L) * u) / u, 1);
      const bh = tallL ? 3.0 : 2.3, bw = tallL ? Rr - L : 50, lines = wrap(c.scr, bh * u, bw * u); let k = n, y = ty + th + (tallL ? 2.4 : 3.4);
      for (const ln of lines) { if (k <= 0) break; txt(ln, L, y, bh, 1, k); k -= ln.length + 1; y += bh * (tallL ? 1.7 : 1.78); }
      if (!tallL) (ART[c.art] || ART.mark)(61, 13.5, 32, 27, p);
      // progress pips, bottom right of the text area
      if (!tallL) for (let i = 0; i < CARDS.length; i++) { const X = 61 + i * 2.6, Y = 41.4; line([X, Y, X + 1.6, Y], i === card ? 1 : 0.3, i === card ? 0.3 : 0.14); }
    }
    // the radio: the bottom band of the screen
    line([L, 43.2, Rr, 43.2], 0.4, 0.08);
    if (R) { const hh = tallL ? 2.4 : 1.7; if (R.who) { txt(R.who, L, 44.5, hh * 0.55, 0.6 * R.a); const s = fit(R.text, hh * u, (Rr - L - 14) * u) / u; txt(R.text, L + (tallL ? 16 : 13), 44.4, s, R.a, R.n); } else txt(R.text, L, 44.4, fit(R.text, hh * u, (Rr - L) * u) / u, R.a, R.n); }
    x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(0,0,0,.26)'; for (let yy = 0; yy < CH; yy += 4) x.fillRect(0, yy, CW, 1.6);
    const v = x.createRadialGradient(CW / 2, CH / 2, CH * 0.45, CW / 2, CH / 2, CW * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = v; x.fillRect(0, 0, CW, CH);
    stex.needsUpdate = true;
  }
  let dip = 0, touched = false, lastAct = performance.now(), said = { more: false, end: false };
  function setCard(i, by) {
    if (i < 0 || i >= CARDS.length) { if (i >= CARDS.length && !said.end && !RADIO.busy()) { said.end = true; RADIO.say('Quarry', 'That\u2019s the briefing.', 1700); RADIO.say('Quarry', 'Boat\u2019s fuelled when you are.', 2600); hint = performance.now(); } else SND.play('tick_a', { gain: 0.25, rate: 0.7 }); return; }
    card = i; cardT = performance.now(); dip = 1; whole = false; SND.play('tick_b', { gain: 0.5, rate: 0.8 }); SND.play('tick_a', { gain: 0.25, rate: 1.3, when: 0.06 });
    $('scr').setAttribute('aria-label', `Briefing screen, card ${i + 1} of ${CARDS.length}: ${CARDS[i].title}. ${CARDS[i].scr} Press for the next card.`);
    if (by) $('say').textContent = `Card ${i + 1} of ${CARDS.length}. ${CARDS[i].title}. ${CARDS[i].scr}`;
  }
  let hint = 0;

  /* ----- things on the desks: a lamp for each way out, a selector, the briefing sheet ----- */
  // the desk tops are flat, at one height (measured on the model once: finding it by ray through 48,000 triangles held up a frame)
  const DESK = 1.1287, drop = (X, Z) => ({ p: new THREE.Vector3(X, DESK, Z), n: new THREE.Vector3(0, 1, 0) });
  const gtex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,224,160,1)'); r.addColorStop(0.25, 'rgba(255,200,110,.55)'); r.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const HOTS = {};
  for (const c of cones) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 })); s.scale.setScalar(0.95); s.position.set(c.position.x, 4.4, -0.45); s.renderOrder = 4; scene.add(s); }
  function lampAt(id, X, Z) {
    const { p, n } = drop(X, Z), g = new THREE.Group(); g.position.copy(p).addScaledVector(n, 0.012);
    const bez = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.016, 18), new THREE.MeshBasicMaterial({ color: 0x23201c })); bez.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd58a })); jewel.position.copy(n).multiplyScalar(0.008); jewel.scale.y = 0.7;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(0.3); halo.position.copy(n).multiplyScalar(0.04);
    g.add(bez, jewel, halo); scene.add(g); const h = HOTS[id] = { el: $('h-' + id), g, jewel, halo, lvl: 0.5, want: 0.5, at: g.position.clone().addScaledVector(n, 0.03) };
    h.move = x => { const d = drop(x, Z); g.position.copy(d.p).addScaledVector(d.n, 0.012); h.at.copy(g.position).addScaledVector(d.n, 0.03); };
  }
  lampAt('chart', -1.5, -1.99); lampAt('send', 1.5, -1.99);
  { // sound: a rotary selector on a raked plate, three detents (ALL, RADIO, SILENCE). It turns in steps, as the one in the boat does.
    const { p } = drop(0.46, -2.03), kg = new THREE.Group(); kg.position.copy(p); kg.position.y += 0.085; kg.rotation.x = -0.6; scene.add(kg);
    const B = c => new THREE.MeshBasicMaterial({ color: c });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.12), B(0x1d1b18)); body.position.z = -0.062; const face = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), B(0x2b2823)); kg.add(body, face);
    const A = [0.96, 0, -0.96], dots = A.map(a => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.013, 12), B(0x4a3d28)); d.position.set(-Math.sin(a) * 0.092, Math.cos(a) * 0.092 - 0.02, 0.002); kg.add(d); return d; });
    const kn = new THREE.Group(); kn.position.set(0, -0.02, 0); kg.add(kn);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.045, 24), B(0x4f4132)); side.rotation.x = Math.PI / 2; side.position.z = 0.0225;
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), B(0x7b684f)); cap.position.z = 0.0455;
    const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.062, 0.012), B(0xe9e2d3)); ptr.position.set(0, 0.026, 0.05); kn.add(side, cap, ptr);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); halo.scale.setScalar(0.16); kg.add(halo);
    let ang = A[SND.mode], timer = 0; kn.rotation.z = ang;
    const turn = to => { clearInterval(timer); const goal = A[to], n = Math.max(1, Math.round(Math.abs(goal - ang) / 0.24)), stepA = (goal - ang) / n; let i = 0;
      if (RM) { ang = goal; kn.rotation.z = ang; return; }
      timer = setInterval(() => { ang += stepA; kn.rotation.z = ang; SND.play('tick_a', { gain: 0.22, rate: 0.5 + 0.05 * i }); if (++i >= n) { clearInterval(timer); ang = goal; kn.rotation.z = ang; SND.play('tick_b', { gain: 0.7, rate: 0.62 }); } }, 55); };
    HOTS.sound = { el: $('h-sound'), lvl: 0.5, want: 0.5, at: kg.position.clone(), turn,
      upd(l) { dots.forEach((d, i) => { const on = i === SND.mode; d.material.color.setRGB(on ? 0.45 + 0.55 * l : 0.2 + 0.16 * l, on ? 0.36 + 0.48 * l : 0.16 + 0.12 * l, on ? 0.18 + 0.36 * l : 0.1 + 0.06 * l); halo.position.copy(dots[SND.mode].position); halo.position.z = 0.02; }); halo.material.opacity = 0.25 + 0.5 * (l - 0.4); cap.material.color.setScalar(1).multiply(new THREE.Color(0x7b684f)).multiplyScalar(0.8 + 0.4 * l); } };
  }
  // the sheet: paper on a board, pinned up beside the screen (above it on a phone, where the wall beside is out of frame)
  let placeSheet;
  {
    const c = document.createElement('canvas'); c.width = 128; c.height = 176; const g = c.getContext('2d'); g.fillStyle = '#8f8876'; g.fillRect(0, 0, 128, 176); g.fillStyle = 'rgba(27,26,23,.6)'; g.fillRect(14, 20, 46, 9); g.fillStyle = 'rgba(27,26,23,.36)'; for (let i = 0; i < 9; i++) g.fillRect(14, 44 + i * 13, i % 4 === 3 ? 62 : 100, 3); g.fillStyle = '#3d3a35'; g.fillRect(48, 0, 32, 9);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.58), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.66), new THREE.MeshBasicMaterial({ color: 0x14120f })); m.rotation.z = back.rotation.z = -0.035; scene.add(m, back);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); halo.scale.setScalar(0.9); scene.add(halo);
    HOTS.sheet = { el: $('h-sheet'), jewel: m, halo, lvl: 0.5, want: 0.5, at: new THREE.Vector3(), paper: true };
    placeSheet = tl => { const X = tl ? -1.45 : -3.2, Y = tl ? 4.05 : 2.3, z = tl ? -3.83 : -3.798;   // just proud of the rock there
      m.position.set(X, Y, z); back.position.set(X, Y + 0.02, z - 0.012); halo.position.set(X, Y, z + 0.05); HOTS.sheet.at.copy(m.position); };
    placeSheet(false);
  }
  const LABEL = { chart: 'BRASS TWO \u00b7 THE CHART', send: 'TRANSMITTER \u00b7 CANYON FLOOR', sheet: 'BRIEFING SHEET \u00b7 ON PAPER', sound: () => 'SOUND \u00b7 ' + SND.NAMES[SND.mode] };
  const PITCH = { chart: 0.62, send: 0.84, sheet: 1.0, sound: 1.12 };
  const label = id => (typeof LABEL[id] === 'function' ? LABEL[id]() : LABEL[id]);
  const sheet = $('sheet');
  const openSheet = () => { sheet.classList.add('on', 'was'); sheet.setAttribute('aria-hidden', 'false'); HOTS.sheet.el.setAttribute('aria-expanded', 'true'); SND.paper(); const a = sheet.querySelector('a'); a && a.focus({ preventScroll: true }); };
  const closeSheet = () => { if (!sheet.classList.contains('on')) return; sheet.classList.remove('on'); sheet.setAttribute('aria-hidden', 'true'); HOTS.sheet.el.setAttribute('aria-expanded', 'false'); SND.paper(); };
  const setSound = () => { const b = HOTS.sound.el; b.setAttribute('aria-label', 'Sound selector: ' + SND.NAMES[SND.mode].toLowerCase()); };
  setSound();
  const act = id => {
    touched = true; lastAct = performance.now(); SND.init();
    if (id === 'sheet') return sheet.classList.contains('on') ? closeSheet() : openSheet();
    if (id === 'sound') { SND.setMode((SND.mode + 1) % 3); HOTS.sound.turn(SND.mode); setSound(); RADIO.show(label('sound')); clearTimeout(act.t); act.t = setTimeout(() => { if (!HOTS.sound.el.matches(':hover')) RADIO.show(null); }, 1600); return; }
    H.leave(id);
  };
  let armed = null, armT = 0, lastPT = 'mouse'; addEventListener('pointerdown', e => { lastPT = e.pointerType || 'mouse'; }, true);
  for (const id of Object.keys(HOTS)) {
    const h = HOTS[id], b = h.el;
    const on = () => { h.want = 1; RADIO.show(label(id)); SND.play('lock', { gain: 0.26, rate: PITCH[id] }); }, off = () => { h.want = 0.5; RADIO.show(null); };
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') on(); }); b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') off(); });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) on(); }); b.addEventListener('blur', off);
    b.addEventListener('click', e => {
      e.stopPropagation();
      // a finger has no hover: the first tap names the thing and lights it, the second commits (ways out only)
      if (lastPT === 'touch' && (id === 'chart' || id === 'send') && !(armed === id && performance.now() - armT < 4000)) { armed = id; armT = performance.now(); on(); setTimeout(() => { if (armed === id && performance.now() - armT >= 3900) { armed = null; off(); } }, 4000); return; }
      armed = null; act(id);
    });
  }
  const scr = $('scr');
  scr.addEventListener('click', e => { e.stopPropagation(); touched = true; lastAct = performance.now(); SND.init(); closeSheet(); setCard(card + 1, true); });
  addEventListener('keydown', e => {
    if (!H.roomOn || !running) return; if (e.key === 'Escape') return closeSheet();
    if (e.target.closest && e.target.closest('#sheet')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { touched = true; lastAct = performance.now(); setCard(card + 1, true); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { touched = true; lastAct = performance.now(); setCard(card - 1, true); }
  });
  $('room').addEventListener('pointerdown', e => { if (!e.target.closest('#sheet') && !e.target.closest('#h-sheet')) closeSheet(); });
  sheet.addEventListener('click', e => { const a = e.target.closest('a[data-act]'); if (!a) return; e.preventDefault(); e.stopPropagation(); H.leave(a.dataset.act); });

  /* ----- camera: hold wide, one slow push to the reading position, then only a breath ----- */
  const SCR = new THREE.Vector3(0, 2.5, -3.85), P = new THREE.Vector3(), LK = new THREE.Vector3();
  let W = 2, Hh = 2, pose = null, spose = null;
  // where the camera stands for a window of shape a (width / height): a the wide hold, b the reading position
  function poseFor(a) {
    const tl = a < 0.87;
    // a phone stands close with a wide lens, so the desks fill the foot of the frame
    const fov = Math.min(tl ? 96 : 80, 2 * Math.atan(Math.tan(25 * Math.PI / 180) * Math.max(1, 1.45 / a)) * 180 / Math.PI);
    const th = Math.tan(fov * Math.PI / 360) * a, dist = F => 4.7 / (F * 2 * th);
    const zw = Math.min(5.2, SCR.z + dist(tl ? 0.66 : 0.345)), zr = Math.min(zw, SCR.z + dist(tl ? 0.96 : 0.6));
    return tl ? { fov, a: [0, 2.7, zw, 0, 2.5, SCR.z], b: [0, 2.42, zr, 0, 2.5, SCR.z] } : { fov, a: [0, 1.75, zw, 0, 2.42, SCR.z], b: [0, 2.02, zr, 0, 2.06, SCR.z] };
  }
  let sized = '';
  function fitCam() {
    const r = cv.getBoundingClientRect(); W = Math.max(2, r.width); Hh = Math.max(2, r.height); const a = W / Hh, tl = a < 0.87;
    const pr = Math.min(devicePixelRatio || 1, 2), k = [W, Hh, pr].join(); if (k !== sized) { sized = k; renderer.setPixelRatio(pr); renderer.setSize(W, Hh, false); }   // only when it has changed: it throws the picture away
    pose = poseFor(a); cam.aspect = a; cam.fov = pose.fov; cam.updateProjectionMatrix();
    // the still's camera, cropped to this window the way object-fit: cover crops the still
    const sa = tl ? 390 / 844 : 16 / 9; spose = poseFor(sa); if (a > sa) spose.fov = 2 * Math.atan(Math.tan(spose.fov * Math.PI / 360) * sa / a) * 180 / Math.PI;
    crtKey = ''; placeSheet(tl); HOTS.chart.move(tl ? -1.0 : -1.5); HOTS.send.move(tl ? 1.02 : 1.5);   // on a phone the lamps come in from the ends of the desks
  }
  new ResizeObserver(fitCam).observe(cv); fitCam();
  let mx = 0.5, my = 0.5, smx = 0.5, smy = 0.5; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth; my = e.clientY / innerHeight; lastAct = performance.now(); } }, { passive: true });

  let T0 = 0, running = false, instant = false, fromStill = false, greeted = false; const HOLD = 1.3, PUSH = 7.5; const v = new THREE.Vector3();
  function frame(now) {
    if (!running) return; requestAnimationFrame(frame);
    const ev = ROOM.dbg.ev != null ? ROOM.dbg.ev : fromStill ? ss(clamp((now - T0 - 900) / 2600)) : 1;   // 0 while the still is dissolving into us: nothing may move
    const t = (now - T0) / 1000, k = ROOM.dbg.k != null ? ROOM.dbg.k : instant ? 1 : ss(clamp((t - HOLD) / PUSH)); smx += (mx - smx) * 0.05; smy += (my - smy) * 0.05;
    const a = pose.a, b = pose.b, br = RM ? 0 : ev;
    P.set(lerp(a[0], b[0], k) + ((smx - 0.5) * 0.16 + Math.sin(now * 0.00021) * 0.012) * br, lerp(a[1], b[1], k) + ((0.5 - smy) * 0.07 + Math.sin(now * 0.00017) * 0.008) * br, lerp(a[2], b[2], k));
    LK.set(lerp(a[3], b[3], k), lerp(a[4], b[4], k), lerp(a[5], b[5], k)); if (fromStill && ev < 1) { const c = spose.b; P.set(lerp(c[0], P.x, ev), lerp(c[1], P.y, ev), lerp(c[2], P.z, ev)); LK.set(lerp(c[3], LK.x, ev), lerp(c[4], LK.y, ev), lerp(c[5], LK.z, ev)); }
    if (fromStill) { const f = lerp(spose.fov, pose.fov, ev); if (Math.abs(f - cam.fov) > 1e-4) { cam.fov = f; cam.updateProjectionMatrix(); } }
    cam.position.copy(P); cam.lookAt(LK);
    // the tube takes power, then the first card
    const on = fromStill ? 1 : instant ? clamp(t / 0.5) : seg(t, 0.5, 1.5);
    if (cardT < 0 && on >= 1) { if (fromStill) { cardT = now; whole = true; } else setCard(0); lastAct = now; }
    if (!greeted && cardT >= 0 && (!fromStill || t > 1.4)) { greeted = true; RADIO.say('Quarry', 'Sit anywhere. This is who we are.', 3000); lastAct = now; }
    coneMat.uniforms.uT.value = RM ? 3 : fromStill ? 3 + t : now / 1000;
    dip *= 0.82; const fl = RM ? 1 : lerp(1, 0.955 + 0.045 * Math.sin(now * 0.021) * Math.sin(now * 0.0047), ev);
    U.uFade.value = fromStill ? 1 : instant ? clamp(t / 0.4) : clamp(t / 0.7); U.uGlow.value = on * (0.25 - dip * 0.1) * fl; crt.material.color.setScalar(on * fl * (1 - dip * 0.3));
    paint(now);
    // untouched: Quarry says there is more, then the cards turn themselves
    if (cardT > 0 && !sheet.classList.contains('on')) { const idle = (now - Math.max(lastAct, cardT)) / 1000;
      if (!touched && !said.more && idle > 7 && card === 0 && !RADIO.busy()) { said.more = true; RADIO.say('Quarry', 'Five cards. Touch the screen.', 3000); }
      if (!touched && idle > 11 && card < CARDS.length - 1) setCard(card + 1); else if (!touched && idle > 11 && !said.end) setCard(card + 1); }
    // lamps: a slow breath; brighter for a while after the last card; stepped up under the pointer
    const nudge = hint && now - hint < 9000 ? 0.25 + 0.25 * Math.sin(now * 0.008) : 0;
    for (const id in HOTS) { const h = HOTS[id]; h.lvl += Math.sign(h.want - h.lvl) * Math.min(Math.abs(h.want - h.lvl), 0.25); const l = h.lvl + (h.want < 1 && (id === 'chart' || id === 'send') ? nudge : 0) + (RM ? 0 : Math.sin(now * 0.0016 + id.length) * 0.04 * ev);
      if (h.upd) h.upd(Math.min(1.1, l)); else if (h.paper) { h.halo.material.opacity = Math.max(0, (l - 0.5) * 0.5); h.jewel.material.color.setScalar(0.45 + 0.55 * Math.min(1, l)); }
      else { const m = id === 'sound' && SND.mode === 2 ? 0.45 : 1; h.jewel.material.color.setRGB(1.0 * l * m + 0.1, 0.84 * l * m + 0.04, 0.54 * l * m); h.halo.material.opacity = (0.25 + 0.75 * (l - 0.4) / 0.6) * m; h.halo.scale.setScalar(0.2 + 0.22 * l); }
      v.copy(h.at).project(cam); const ok = v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02; h.el.hidden = !ok; if (ok) h.el.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * Hh).toFixed(1)}px)`; }
    // the screen itself is one big button
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [sx, sy] of [[-1.9, 1.56], [1.9, 1.56], [-1.9, 3.44], [1.9, 3.44]]) { v.set(sx, sy, SCR.z).project(cam); const px = (v.x + 1) / 2 * W, py = (1 - v.y) / 2 * Hh; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    scr.style.transform = `translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px)`; scr.style.width = (x1 - x0).toFixed(1) + 'px'; scr.style.height = (y1 - y0).toFixed(1) + 'px';
    renderer.render(scene, cam);
  }
  ROOM.start = (o = {}) => { if (running) return; running = true; fromStill = !!o.fromStill; instant = !!o.instant || fromStill; T0 = performance.now(); fitCam(); requestAnimationFrame(frame); };
  ROOM.dbg = { k: null, ev: null, cam, scene, drop, HOTS, setCard, get card() { return card; }, renderer };

  /* ----- getting ready, out of sight. The first time a graphics driver sees a program, a texture or a shape it stops to think, and
     all of it on one cut is a dropped fifth of a second. So everything is built, sent and drawn once beforehand, one piece at a
     time with a rest after each, in moments the way in leaves free (HOME.calm). Only then is the room called ready. ----- */
  await calm(1); if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([renderer.compileAsync(scene, cam).catch(() => {}), wait(4000)]);   // where a driver cannot do that on the side, they are built below, one at a time
  // the screen, with a full card on it: drawn first, so that it is sent only once
  await calm(1); card = 0; cardT = performance.now() - 1e5; whole = true; paint(performance.now()); cardT = -1; whole = false;
  const pics = new Set(), kinds = new Map(), flush = () => renderer.getContext().flush();
  scene.traverse(o => {
    const m = o.material, g = o.geometry; if (!m || !g) return;
    for (const t of [m.map, ...Object.values(m.uniforms || {}).map(q => q.value)]) if (t && t.isTexture) pics.add(t);
    const k = [m.type, (m.fragmentShader || '').length, m.side, !!m.map, m.transparent, m.blending, m.depthWrite, ...Object.entries(g.attributes).map(([n, q]) => n + q.itemSize + q.array.constructor.name + q.normalized)].join(); (kinds.get(k) || kinds.set(k, []).get(k)).push(o);
  });
  // the pictures, smallest first. A big one is given its room on the card empty, then sent in strips of half a million pixels at most
  const area = t => (t.image ? t.image.width * t.image.height : 0), STRIP = 524288;
  for (const t of [...pics].sort((a, b) => area(a) - area(b))) {
    await calm(1); const im = t.image, bm = !!(im && im.close);
    if (bm && area(t) > STRIP) {
      const rows = Math.floor(STRIP / im.width), mips = t.generateMipmaps; t.source.dataReady = false; renderer.initTexture(t); flush();
      for (let y = 0; y < im.height; y += rows) {
        await calm(1); const y1 = Math.min(im.height, y + rows); t.generateMipmaps = mips && y1 === im.height;   // its smaller copies are made once, from the whole
        renderer.copyTextureToTexture(t, t, new THREE.Box2(new THREE.Vector2(0, y), new THREE.Vector2(im.width, y1)), new THREE.Vector2(0, y)); flush();
      }
      t.generateMipmaps = mips; t.source.dataReady = true;
    } else { renderer.initTexture(t); flush(); }
    if (bm) im.close();
  }
  const eye = cam.clone(), seen = new Set(); eye.layers.set(1);
  const once = list => { const f = list.map(o => o.frustumCulled); for (const o of list) { seen.add(o); o.layers.enable(1); o.frustumCulled = false; } renderer.render(scene, eye); list.forEach((o, i) => { o.layers.disable(1); o.frustumCulled = f[i]; }); flush(); };
  for (const l of kinds.values()) { await calm(1, 100); once([l[0]]); }                                // one of each kind: one new program at a time
  for (const l of kinds.values()) for (const o of l) if (!seen.has(o) && o.geometry.attributes.position.count > 900) { await calm(1, 60); once([o]); }   // then the big shapes
  await calm(1, 60); once([...kinds.values()].flat().filter(o => !seen.has(o)));                       // and the small ones together
  await calm(2, 100); renderer.render(scene, cam); flush(); crtKey = '';                               // last, the whole room, once, as it will be seen: under the dust
  ROOM.ok = true; ready();
}
