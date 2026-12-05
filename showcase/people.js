// The game's eight scanned townsfolk (persos/*.bin, from Low Sun by Lovis Odin, used with his permission in this project), dressed in
// kurtas, saris and topis by src/habits.js. Each file carries 16 baked poses of a walk cycle plus a standing pose: here they become
// three.js morph targets, and a walker blends the two poses around its phase. Their textures get the same Indian recolouring the game
// applies in its shader (brown skin tones, saffron / rani pink / turquoise / maroon / mustard clothes, white kurtas).
import * as THREE from 'three/webgpu';
import { habiller } from '../src/habits.js';

export const NOMS = ['lin', 'robe', 'coureur', 'blouse', 'chemise', 'sport', 'casquette', 'veste'];

async function lire(nom) {
  const r = await fetch('../persos/' + nom + '.bin');
  if (!r.ok) throw new Error('persos/' + nom + '.bin');
  const buf = await r.arrayBuffer(), dv = new DataView(buf);
  const nV = dv.getUint32(4, true), nT = dv.getUint32(8, true), nP = dv.getUint32(12, true);
  const lo = new Float32Array(buf.slice(20, 32)), hi = new Float32Array(buf.slice(32, 44));
  let o = 44;
  const pos = new Uint16Array(buf.slice(o, o + (nP + 1) * nV * 6)); o += (nP + 1) * nV * 6;
  const nrm = new Int8Array(buf.slice(o, o + nV * 3)); o += nV * 3 + ((4 - (nV * 3) % 4) % 4);
  const uv = new Uint16Array(buf.slice(o, o + nV * 4)); o += nV * 4;
  const idx = new Uint16Array(buf.slice(o, o + nT * 6));
  o += nT * 6 + ((4 - (nT * 6) % 4) % 4);
  let sq = null, osV = null, poidsV = null;
  if (dv.getUint32(16, true) === 16 && o + 8 <= buf.byteLength) {
    const nA = dv.getUint32(o, true), nR = dv.getUint32(o + 4, true); o += 8;
    const poses = new Float32Array(buf.slice(o, o + (nP + 1) * nA * 12)); o += (nP + 1) * nA * 12;
    const R = new Float32Array(buf.slice(o, o + nR * 4)); o += nR * 4;
    osV = new Uint8Array(buf.slice(o, o + nV * 4)); o += nV * 4;
    poidsV = new Uint8Array(buf.slice(o, o + nV * 4));
    if (nA === 16 && nR >= 18) sq = { J: poses.slice(nP * 48, nP * 48 + 48), R, poses, nP };
  }
  const img = new Image();
  await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = '../persos/' + nom + '.jpg'; });
  let D = { nV, nT, nP, lo, hi, pos, nrm, uv, idx, sq, osV, poidsV, canvas: img, scan: true };
  try { D = habiller(nom, D); } catch (e) { console.warn('habits', nom, e); }
  return D;
}

// the game's recolouring (PERSO_FS in src/pietons3d.js), done once on the texture's pixels
const PAL = [[0.07, 0.92, 1.0], [0.93, 0.78, 0.95], [0.48, 0.75, 0.85], [0.98, 0.82, 0.62], [0.12, 0.85, 0.95], [0.27, 0.70, 0.80], [0.56, 0.78, 0.80], [0.95, 0.70, 1.0], [0.0, 0.88, 0.85], [0.78, 0.60, 0.75], [0.10, 0.90, 1.0], [0.66, 0.65, 0.60]];
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rgb2hsv(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d > 1e-10) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h /= 6; if (h < 0) h += 1; } return [h, mx > 0 ? d / mx : 0, mx]; }
function hsv2rgb(h, s, v) { const f = (n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; }
function indianise(src, type, va) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  const P = PAL[(type * 3 + Math.floor(va * 4) * 5) % 12], kurta = (type === 0 || type === 4 || type === 6) && va >= 0.55, peauV = 0.46 + (0.66 - 0.46) * ((va * 7.3) % 1);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, [h, s, v] = rgb2hsv(r, gg, b);
    const wh = Math.max(sm(0, 0.015, h) * (1 - sm(0.10, 0.13, h)), sm(0.95, 0.985, h));
    const skin = wh * sm(0.12, 0.20, s) * (1 - sm(0.55, 0.68, s)) * sm(0.30, 0.42, v);
    const tissu = sm(0.22, 0.35, s) * (1 - skin) * sm(0.15, 0.25, v);
    const t = hsv2rgb(P[0], Math.max(s, P[1] * 0.9), Math.min(1, v * P[2] * 1.08));
    let o = [r + (t[0] - r) * tissu, gg + (t[1] - gg) * tissu, b + (t[2] - b) * tissu];
    if (kurta) { const k = (1 - skin) * sm(0.18, 0.30, v), w = 0.62 + 0.38 * v; o = [o[0] + (0.90 * w - o[0]) * k, o[1] + (0.88 * w - o[1]) * k, o[2] + (0.82 * w - o[2]) * k]; }
    const pe = hsv2rgb(0.065, Math.min(0.62, Math.max(0.35, s * 1.2)), v * peauV);
    o = [o[0] + (pe[0] - o[0]) * skin, o[1] + (pe[1] - o[1]) * skin, o[2] + (pe[2] - o[2]) * skin];
    d[i] = o[0] * 255; d[i + 1] = o[1] * 255; d[i + 2] = o[2] * 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return t;
}

// one character: a geometry whose base is the standing pose and whose 16 morph targets are the walk
function geometry(D) {
  const { nV, nP, lo, hi, pos, nrm, uv, idx } = D;
  const pose = (p) => { const a = new Float32Array(nV * 3); for (let v = 0; v < nV; v++) for (let k = 0; k < 3; k++) a[v * 3 + k] = lo[k] + pos[(p * nV + v) * 3 + k] / 65535 * (hi[k] - lo[k]); return a; };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pose(nP), 3));
  const n = new Float32Array(nV * 3); for (let i = 0; i < nV * 3; i++) n[i] = nrm[i] / 127; g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  const u = new Float32Array(nV * 2); for (let i = 0; i < nV * 2; i++) u[i] = uv[i] / 65535; g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.morphAttributes.position = []; for (let p = 0; p < nP; p++) g.morphAttributes.position.push(new THREE.BufferAttribute(pose(p), 3));
  g.morphTargetsRelative = false;
  g.computeBoundingSphere(); g.boundingSphere.radius += 1;
  return g;
}

export async function loadPeople() {
  const types = [];
  for (let i = 0; i < NOMS.length; i++) {
    try {
      const D = await lire(NOMS[i]), geo = geometry(D);
      const mats = [0.25, 0.75].map((va) => new THREE.MeshStandardNodeMaterial({ map: indianise(D.canvas, i, va), roughness: 0.85, side: THREE.DoubleSide }));
      types.push({ nom: NOMS[i], geo, mats, nP: D.nP });
    } catch (e) { console.warn('person', NOMS[i], e); }
  }
  return types;
}

// a person in the scene: walking (phase advances with the distance walked) or standing
export function makePerson(types, k, scale = 1) {
  const T = types[k % types.length], m = new THREE.Mesh(T.geo, T.mats[Math.floor(k / types.length) % 2]);
  m.morphTargetInfluences = new Array(T.nP).fill(0);
  m.castShadow = true; m.receiveShadow = true; m.scale.setScalar(scale); m.frustumCulled = true;
  m.userData.nP = T.nP;
  return m;
}
export function setWalk(m, phase) {
  const n = m.userData.nP, inf = m.morphTargetInfluences;
  inf.fill(0);
  if (phase < 0) return;                       // standing
  const f = ((phase % 1) + 1) % 1 * n, a = Math.floor(f), t = f - a;
  inf[a] = 1 - t; inf[(a + 1) % n] = t;
}
