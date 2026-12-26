// Step 1 of the Blender pipeline: runs the game's own world builder (src/ville.js, built from OpenStreetMap data) without a browser and
// writes every face it makes, tagged with what it belongs to, for the Blender scripts. Because the Blender city is made from the same
// faces as the game's collision boxes, what you see and what you bump into are the same thing.
//   node blender/export_world.mjs <out folder>
import fs from 'fs'; import path from 'path';
const out = process.argv[2] || 'blender/build'; fs.mkdirSync(out, { recursive: true });
const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : any()), apply: () => any(), set: () => true });
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 100 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : t[k] ?? (() => {})), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), fonts: null, getElementById: () => null, querySelectorAll: () => [], addEventListener() {} };
globalThis.window = globalThis; globalThis.location = { search: '' }; globalThis.addEventListener = () => {};
const gl = new Proxy({}, { get: (t, k) => (k === 'getShaderParameter' ? () => 1 : k === 'getProgramParameter' ? (p, q) => (q === 'n' ? 0 : 1) : k === 'getExtension' ? () => null : k === 'getActiveUniform' || k === 'getActiveAttrib' ? () => ({ name: 'u', type: 1, size: 1 }) : typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? (k === 'ACTIVE_UNIFORMS' ? 'n' : 1) : () => ({})) });
await import('../aaa/fix.js');      // the real outlines of the buildings (aaa/realmap.js) and the few other changes to the map
const V = await import('../src/ville.js'); const { MAP } = await import('../src/mapdata.js');
if (process.env.EMPTY) for (const k of ['buildings', 'shops', 'walls', 'trees']) MAP[k].length = 0;      // only the places built by hand: blender/realmap.py keeps the real outlines clear of them

const F = []; let frameNo = 0, tag = 'ground';
const B = V.Builder.prototype, face0 = B.face, frame0 = B.frame;
const TAGS = ['buildGround', 'buildHouse', 'buildEchelles', 'buildAcademie', 'buildKhauGalli', 'buildPremacha', 'buildWalls', 'buildMaidan', 'buildWest', 'buildShivtirth', 'buildTown', 'buildStreets'];
Error.stackTraceLimit = 14;
const FR = [], SRC = [], SRCK = {}; B.frame = function (x, z, a, y) { frameNo++; const q = (new Error().stack.split('\n').slice(2, 4).map((l) => (l.match(/at (\S+) .*ville\.js:(\d+)/) || l.match(/()ville\.js:(\d+)/) || []).slice(1, 3))); FR.push([frameNo, x, z, a || 0, y || 0, ...q[0], ...(q[1] || [])]); return frame0.call(this, x, z, a, y); };
B.face = function (P, N, col, mat, UV, w = 0, h = 0, seed = 0, tris = null) {
  const s = new Error().stack; let g = 0; for (let i = 0; i < TAGS.length; i++) if (s.includes(TAGS[i] + ' ') || s.includes(TAGS[i] + '(')) { g = i; if (i !== 0) break; }
  const at = s.split('\n').slice(2).map((l) => l.match(/at (?:Object\.)?(\S+) .*ville\.js:(\d+)/)).find((q) => q && !/^(Builder|Frame|frame|F|G|B)\b/.test(q[1]) && !/^(box|cyl|ball|tube|sign|poly|quad|face|pt|cone)$/.test(q[1])), key = at ? at[1] + ':' + at[2] : '?'; if (!(key in SRCK)) SRCK[key] = Object.keys(SRCK).length; SRC.push(SRCK[key]);
  F.push({ g, f: frameNo, P: P.map((p) => [...p]), N: Array.isArray(N[0]) ? N.map((n) => [...n]) : [...N], c: [...col], m: mat, UV: UV ? UV.map((u) => [...u]) : null, w, h, s: seed, t: tris ? [...tris] : null });
  return face0.call(this, P, N, col, mat, UV, w, h, seed, tris);
};
const t0 = Date.now(), ville = new V.Ville(gl, { shadowSize: 16 });
const r = (v) => Math.round(v * 1e4) / 1e4;
fs.writeFileSync(path.join(out, 'faces.json'), JSON.stringify({ tags: TAGS, faces: F.map((q) => [q.g, q.f, q.m, q.c.map(r), r(q.w), r(q.h), r(q.s), q.P.map((p) => p.map(r)), Array.isArray(q.N[0]) ? q.N.map((n) => n.map(r)) : q.N.map(r), q.UV ? q.UV.map((u) => u.map((v) => Math.round(v * 1e6) / 1e6)) : 0, q.t || 0]) }));
fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify(FR)); fs.writeFileSync(path.join(out, 'facesrc.json'), JSON.stringify({ keys: Object.keys(SRCK), src: SRC }));      // which line of the builder made what: blender/city.py swaps the blocky stalls, carts and figures for modelled ones
fs.writeFileSync(path.join(out, 'map.json'), JSON.stringify(MAP));
fs.writeFileSync(path.join(out, 'solids.json'), JSON.stringify(ville.solids.map((s) => s.map((v) => (typeof v === 'number' ? r(v) : v)))));
fs.writeFileSync(path.join(out, 'places.json'), JSON.stringify({ armoury: V.ARMOURY, pois: V.POIS, premacha: V.PREMACHA, galli: V.GALLI, echelles: V.ECHELLES, fusees: V.FUSEES, benches: V.BENCHES }));
const by = {}; for (const q of F) { const k = TAGS[q.g] + ':' + q.m; by[k] = (by[k] || 0) + 1; }
console.log(F.length, 'faces', Date.now() - t0, 'ms; solids', ville.solids.length); console.log(JSON.stringify(by));
{ const src = fs.readFileSync(new URL('../src/ville.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../src/boutiques.js', import.meta.url), 'utf8'), uv = {}, n0 = F.length, b = new V.Builder(), f = b.frame(0, 0, 0);      // where each painted board lies in the picture of the boards, for blender/landmarks.py
  for (const [, k] of src.matchAll(/^  (\w+): \['/gm)) { F.length = n0; f.sign(0, 0, 0, 1, 1, k); uv[k] = F[n0].UV; } F.length = n0; fs.writeFileSync(path.join(out, 'signuv.json'), JSON.stringify(uv)); }
