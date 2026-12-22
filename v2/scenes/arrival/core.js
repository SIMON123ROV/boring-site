/* The two things this page needs from the old hover engine: one shared WebGL renderer, and the ship models
   (GLBs stored as base64 modules, parsed once). */
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/loaders/GLTFLoader.js';

const GLB = window.__SHIPS_GLB || {};
const loader = new GLTFLoader();
const shipCache = {};
export function getShip(kind) {
  if (!GLB[kind]) return Promise.reject(new Error('no model'));
  return (shipCache[kind] ||= import(GLB[kind]).then(mod => {
    const bin = atob(mod.default), buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return new Promise((res, rej) => loader.parse(buf.buffer, '', res, rej));
  }));
}

// a page has few WebGL contexts to spare: every stage and every effect draws through this one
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
