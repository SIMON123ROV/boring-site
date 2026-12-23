/* What the world needs from the page: one shared WebGL renderer, and the fleet's models (meshopt-packed GLBs),
   fetched through the page's loader so the gauge needle on the console can climb with the bytes that arrive. */
import * as THREE from 'three';

// the model loader is only fetched when the first ship is asked for, after the drop-out
let loaderP = null;
const getLoader = () => (loaderP ||= Promise.all([import('../../vendor/three/loaders/GLTFLoader.js'), import('../../vendor/three/libs/meshopt_decoder.module.js')]).then(([a, b]) => { const l = new a.GLTFLoader(); l.setMeshoptDecoder(b.MeshoptDecoder); return l; }));
const FILES = { visor: 'visor-fighter', dragonfly: 'dragonfly', runner: 'blockade-runner', lander: 'crescent-interceptor', gate: 'blockade-gate' };
const get = url => (window.CANOPY_LOAD ? window.CANOPY_LOAD.get(url) : fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); }));
const shipCache = {};
export function getShip(kind) {
  if (!FILES[kind]) return Promise.reject(new Error('no model'));
  return (shipCache[kind] ||= Promise.all([getLoader(), get('ships/' + FILES[kind] + '.glb')]).then(([loader, buf]) => new Promise((res, rej) => loader.parse(buf, '', res, rej))));
}
// a picture as a texture, through the same loader
export function getTexture(url, srgb = true) {
  return get(url).then(buf => new Promise((res, rej) => {
    const u = URL.createObjectURL(new Blob([buf], { type: /\.webp$/.test(url) ? 'image/webp' : /\.png$/.test(url) ? 'image/png' : 'image/jpeg' }));
    new THREE.TextureLoader().load(u, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; URL.revokeObjectURL(u); res(t); }, undefined, e => { URL.revokeObjectURL(u); rej(e); });
  }));
}

// a page has few WebGL contexts to spare: everything draws through this one
let R = null, Rtried = false;
export function sharedRenderer() {
  if (!Rtried) {
    Rtried = true;
    let ok = false;
    try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); ok = !!g; if (g) { const e = g.getExtension('WEBGL_lose_context'); e && e.loseContext(); } } catch (_) {}
    if (ok) try { R = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; } catch (_) { R = null; }
  }
  return R;
}
