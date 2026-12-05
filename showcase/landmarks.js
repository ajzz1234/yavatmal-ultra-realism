// The hand-built Yavatmal landmarks of the game (src/ville.js), brought into the realism showcase as they are:
// the Postal Ground's stepped gallery, cream arch, gate, floodlights and flag mast; the Head Post Office and Collector Office;
// the Shivaji statue at Shivtirth; the City Police Station, State Bank, Kedareshwar Mahadev temple and Jama Masjid; the Natraj
// Academy street; Khau Galli; Premacha Chaha. The game's builders write every face with a material number; here each number gets
// a physically based material, and textured ones get their UVs scaled to metres.
import * as THREE from 'three/webgpu';
import { Builder, LANDMARKS as L } from '../src/ville.js';

const TEXTURED = new Set(['plain', 'house', 'shop', 'gov', 'roof', 'stone', 'pavers', 'yard', 'tile', 'road', 'soil', 'field', 'track']);
export function landmarkGeometry() {
  const B = new Builder(), rnd = L.rng32(29);
  for (const f of ['buildWest', 'buildShivtirth', 'buildTown', 'buildAcademie', 'buildKhauGalli', 'buildPremacha']) {
    try { L[f](B, rnd); } catch (e) { console.warn('landmark', f, e); }
  }
  const names = Object.fromEntries(Object.entries(L.MATS).map(([k, v]) => [v, k]));
  const by = {};
  for (const c of B.chunks.values()) {
    const v = c.v, I = c.i;
    for (let t = 0; t < I.length; t += 3) {
      const name = names[v[I[t] * 15 + 11]] || 'plain', g = by[name] || (by[name] = { p: [], n: [], c: [], uv: [] }), k = TEXTURED.has(name) ? 0.4 : 1;
      for (let q = 0; q < 3; q++) {
        const o = I[t + q] * 15;
        if (!Number.isFinite(v[o]) || !Number.isFinite(v[o + 1]) || !Number.isFinite(v[o + 2])) { g.p.length -= q * 3; g.n.length -= q * 3; g.c.length -= q * 3; g.uv.length -= q * 2; break; }
        g.p.push(v[o], v[o + 1], v[o + 2]); g.n.push(v[o + 3], v[o + 4], v[o + 5]); g.c.push(v[o + 6], v[o + 7], v[o + 8]); g.uv.push(v[o + 9] * k, v[o + 10] * k);
      }
    }
  }
  const geos = {};
  for (const [name, g] of Object.entries(by)) {
    if (!g.p.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
    geo.computeBoundingSphere(); geos[name] = geo;
  }
  return { geos, solids: B.solids };
}
export function signAtlas() {
  const t = new THREE.CanvasTexture(L.drawSigns()); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true;
  return t;
}
