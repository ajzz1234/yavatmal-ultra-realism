// The ground the match is played on: walls and blocks of the real streets round Samata Maidan (blender/arena.mjs), the cover built for the match
// (blender/cover.py), parked vehicles, where things may lie, and how a shot or a walking person meets all of it.
import { THREE, asset, bin, json, unpackMesh, lit } from '../aaa/core.js';
import { attribute, vec4, float, normalWorld, positionWorld, mx_noise_float, mix, smoothstep } from 'three/tsl';
import { makeFleetGLB } from '../aaa/fleet.js';
import { makeCars } from '../aaa/cars.js';

export const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const CELL = 6, KEY = (i, j) => i * 4096 + j, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const VEHICLES = [['auto', 'assets/models/auto.glb', 2.7], ['suv', 'suv'], ['taxi', 'taxi'], ['truck', 'assets/models/truck_flatbed.glb', 7.6], ['bus', 'assets/../../aaa/assets/models/st_bus.glb', 10.4], ['car', 'hatch']];

export async function buildArena(scene, progress = () => {}) {
  const [data, cb, cm] = await Promise.all([json(new URL('./arena.json', import.meta.url).href), bin(asset('models/cover.bin')), json(asset('models/cover.json'))]), RAD = data.r, N = RAD * 2, bits = Uint8Array.from(atob(data.free), (c) => c.charCodeAt(0)), open = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) open[i] = bits[i >> 3] >> (i & 7) & 1;
  const grid = new Map(), put = (s) => { const r = s[2] === null ? s[3] : Math.hypot(s[3], s[4]); for (let i = Math.floor((s[0] - r) / CELL); i <= Math.floor((s[0] + r) / CELL); i++) for (let j = Math.floor((s[1] - r) / CELL); j <= Math.floor((s[1] + r) / CELL); j++) { const k = KEY(i, j); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(s); } }; data.solids.forEach(put); (data.added || []).forEach(put);      // (added, soft: stalls, heaps, wall boxes, thick trunks, bushes: blender/solids.mjs)
  for (const q of data.soft || []) { q[7] = 1; put(q); }      // bushes stop nothing: people walk through them, and nobody stands on them
  const idx = (x, z) => { const i = Math.floor(x + RAD), j = Math.floor(z + RAD); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; }, isFree = (x, z) => { const k = idx(x, z); return k >= 0 && open[k] === 1; };
  const roomy = (x, z, r) => { for (let a = 0; a < 8; a++) if (!isFree(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r)) return false; return isFree(x, z); };
  // ---- cover: set down once by blender/arena.mjs, the same in every match, so that people get to know the place
  const items = data.cover.map(([kind, x, z, a]) => ({ kind, x, z, a })), spots = data.cars.map(([k, x, z, a]) => ({ k, x, z, a }));
  const mat = new THREE.MeshStandardNodeMaterial(), c = attribute('tcol', 'vec4'), p = positionWorld, dirt = mx_noise_float(p.mul(2.3)).mul(.5).add(.5), weave = mx_noise_float(p.mul(46)).mul(.5).add(.5), low = smoothstep(.55, 0, p.y).mul(dirt.mul(.5).add(.35)); mat.colorNode = vec4(mix(c.rgb.mul(c.rgb).mul(dirt.mul(.34).add(.72)).mul(weave.mul(.3).add(.85)), vec4(.20, .125, .075, 1).rgb, low.mul(.62)), 1); mat.roughnessNode = c.a.add(dirt.sub(.5).mul(.24)).clamp(.15, 1); mat.metalnessNode = attribute('layer', 'float').div(100).mul(float(1).sub(low)); lit(mat, null, normalWorld);
  const M = new THREE.Matrix4(); for (const kind of Object.keys(cm.meshes)) { const L = items.filter((o) => o.kind === kind); if (!L.length) continue; const im = new THREE.InstancedMesh(unpackMesh(cb, cm.meshes[kind]), mat, L.length); L.forEach((o, i) => im.setMatrixAt(i, M.makeRotationY(o.a).setPosition(o.x, .02, o.z))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); } progress(.4);

  // ---- vehicles left at the kerb
  const cars = [];
  await Promise.all(VEHICLES.map(async ([n, file, length], k) => { const L = spots.filter((q) => q.k === k); if (!L.length) return; try { const f = length ? await makeFleetGLB(scene, { file, length, yaw: 0, vehicle: true, parked: true }, L.length) : await makeCars(scene, file, L.length, { parked: true, dirt: 0.9 }), [w, h, l] = f.size; L.forEach((q, i) => { f.set(i, q.x, .035, q.z, q.a, 0); const s = [q.x, q.z, q.a, w / 2 * .92, l / 2 * .97, h * (n === 'suv' || n === 'taxi' || n === 'car' ? .62 : .96), 0]; put(s); if (h < 2 && n !== 'auto') put([q.x, q.z, q.a, w / 2 * .72, l / 2 * .5, h * .97, h * .5]); }); f.commit(); if (f.car) cars.push(f); else for (const im of f.meshes) { im.frustumCulled = false; im.castShadow = true; } } catch (e) { console.warn('vehicle', n, e.message); } })); progress(.6);

  // ---- walking: the highest thing underfoot, and being pushed out of what stands in the way
  const local = (s, x, z) => { const c = Math.cos(s[2]), n = Math.sin(s[2]), dx = x - s[0], dz = z - s[1]; return [dx * c - dz * n, dx * n + dz * c, c, n]; };
  function floor(x, z, r, top) { let h = 0; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const s of grid.get(KEY(i, j)) || []) { if (s[7] || s[5] > top || s[5] <= h) continue; if (s[2] === null ? Math.hypot(x - s[0], z - s[1]) < s[3] + r : (() => { const [u, v] = local(s, x, z); return Math.abs(u) < s[3] + r && Math.abs(v) < s[4] + r; })()) h = s[5]; } return h; }
  function push(x, z, r, y, step = .4) {
    let hit = false; for (let n = 0; n < 3; n++) { let moved = false; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const s of grid.get(KEY(i, j)) || []) {
      if (s[7] || s[5] < y + step || s[6] > y + 1.75) continue; if (s[2] === null) { const dx = x - s[0], dz = z - s[1], d = Math.hypot(dx, dz), m = r + s[3]; if (d >= m) continue; if (d < 1e-4) x += m; else { x += dx / d * (m - d); z += dz / d * (m - d); } hit = moved = true; continue; }
      const [u, v, c, q] = local(s, x, z), eu = u - clamp(u, -s[3], s[3]), ev = v - clamp(v, -s[4], s[4]), d = Math.hypot(eu, ev); let a = 0, b = 0; if (d > 1e-4) { if (d >= r) continue; a = eu / d * (r - d); b = ev / d * (r - d); } else { const p = s[3] + r - Math.abs(u), o = s[4] + r - Math.abs(v); if (p < o) a = p * Math.sign(u || 1); else b = o * Math.sign(v || 1); } x += a * c + b * q; z += -a * q + b * c; hit = moved = true; } if (!moved) break; }
    const d = Math.hypot(x, z), m = RAD - 6; if (d > m) { x *= m / d; z *= m / d; } return { x, z, hit };
  }
  // ---- shots: the exact point where a line meets the first wall, block or the ground
  const slab = (o, d, a, b, T) => { if (Math.abs(d) < 1e-9) return o >= a && o <= b; let p = (a - o) / d, q = (b - o) / d; if (p > q) [p, q] = [q, p]; if (p > T[0]) T[0] = p; if (q < T[1]) T[1] = q; return T[0] <= T[1]; };
  function ray(ox, oy, oz, dx, dy, dz, max = 200) {
    let best = max, at = null; if (dy < -1e-6) { const t = (.03 - oy) / dy; if (t < best) { best = t; at = 'ground'; } }
    let i = Math.floor(ox / CELL), j = Math.floor(oz / CELL); const si = Math.sign(dx) || 1, sj = Math.sign(dz) || 1, ti = Math.abs(CELL / (dx || 1e-9)), tj = Math.abs(CELL / (dz || 1e-9)); let ni = ((si > 0 ? i + 1 : i) * CELL - ox) / (dx || 1e-9), nj = ((sj > 0 ? j + 1 : j) * CELL - oz) / (dz || 1e-9), t0 = 0;
    for (let g = 0; g < 90 && t0 < best; g++) { for (const s of grid.get(KEY(i, j)) || []) { if (s[7]) continue; const T = [0, best]; if (!slab(oy, dy, s[6], s[5], T)) continue; if (s[2] === null) { const x = ox - s[0], z = oz - s[1], a = dx * dx + dz * dz, b = x * dx + z * dz, e = b * b - a * (x * x + z * z - s[3] * s[3]); if (e < 0 || a < 1e-9) continue; const q = Math.sqrt(e); T[0] = Math.max(T[0], (-b - q) / a); T[1] = Math.min(T[1], (-b + q) / a); if (T[0] > T[1]) continue; } else { const [u, v, c, n] = local(s, ox, oz); if (!slab(u, dx * c - dz * n, -s[3], s[3], T) || !slab(v, dx * n + dz * c, -s[4], s[4], T)) continue; } if (T[0] < best) { best = T[0]; at = s; } }
      if (ni < nj) { t0 = ni; ni += ti; i += si; } else { t0 = nj; nj += tj; j += sj; } }
    return { t: best, at };
  }
  const clear = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1; return ray(a.x, a.y, a.z, dx / d, dy / d, dz / d, d).t >= d - .05; };

  // ---- the way to somewhere: steps spread out from the goal over the walkable metres; whoever walks goes downhill
  function flow(gx, gz) { let g = idx(gx, gz); if (g < 0) return null; if (!open[g]) { let b = 1e9, f = -1; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const k = idx(gx + i, gz + j), d = i * i + j * j; if (k >= 0 && open[k] && d < b) { b = d; f = k; } } if (f < 0) return null; g = f; } const D = new Uint16Array(N * N).fill(65535), Qe = new Int32Array(N * N); let h = 0, t = 0; Qe[t++] = g; D[g] = 0; while (h < t) { const k = Qe[h++], d = D[k] + 1; for (const n of [k + 1, k - 1, k + N, k - N]) if (n >= 0 && n < N * N && open[n] && D[n] > d) { D[n] = d; Qe[t++] = n; } } return D; }
// Follows the steps a few metres ahead and heads for the furthest one that can be reached in a straight line, so corners are walked round and not into.
  const wide = (x, z, X, Z) => { const l = Math.hypot(X - x, Z - z), n = Math.ceil(l / .3), u = (X - x) / l, v = (Z - z) / l; for (let q = 1; q <= n; q++) for (const w of [-.3, .3]) { const k = idx(x + u * l * q / n - v * w, z + v * l * q / n + u * w); if (k < 0 || !open[k]) return false; } return true; };
  function downhill(D, x, z) {
    let i = Math.floor(x + RAD), j = Math.floor(z + RAD), b = 65535, X = 0, Z = 0; const ok = (a, c) => a >= 0 && c >= 0 && a < N && c < N && D[c * N + a] !== 65535, away = () => { const l = Math.hypot(X - x, Z - z) || 1; return [(X - x) / l, (Z - z) / l, b]; };
    if (!ok(i, j)) { let near = 99; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) if (ok(i + a, j + c)) { const d = Math.hypot(i + a + .5 - RAD - x, j + c + .5 - RAD - z); if (d < near) { near = d; b = D[(j + c) * N + i + a]; X = i + a + .5 - RAD; Z = j + c + .5 - RAD; } } return near < 99 ? away() : null; }
    const d0 = D[j * N + i]; let seen = false; for (let s = 0; s < 9; s++) { let v = D[j * N + i], A = 0, B = 0; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (ok(i + a, j + c) && D[(j + c) * N + i + a] < v && (!a || !c || (ok(i + a, j) && ok(i, j + c)))) { v = D[(j + c) * N + i + a]; A = a; B = c; } if (!A && !B) break; i += A; j += B; const px = i + .5 - RAD, pz = j + .5 - RAD, w = wide(x, z, px, pz); if (w || !s) { X = px; Z = pz; seen = true; } if (!w && s) break; }
    b = d0; if (!seen) { X = x; Z = z + 1; b = 0; } return away();
  }

  // ---- what lies where: decided by the match's seed, so every player has the same town
  const TABLE = [['pistol', 7], ['katta', 5], ['shotgun', 6], ['rifle', 6], ['rpg', 1], ['knife', 3], ['bat', 4], ['grenade', 7], ['medkit', 9], ['vest', 6], ['ammo', 9]];
  function plan(seed, seats) {
    const r = rng(seed), out = [], spawns = [], free = (x, z, d) => out.every((o) => Math.hypot(o.x - x, o.z - z) > d), put = (kind, x, z) => out.push({ id: 'L' + out.length, kind, x, z, y: .03, a: r() * 6.283 }), a0 = r() * 6.283;
    seats.forEach((s, n) => { for (let g = 0; ; g++) { const a = a0 + n * 6.283 / seats.length + (r() - .5) * .5, d = 104 - g * .7 + (r() - .5) * 12, x = Math.cos(a) * d - 6, z = Math.sin(a) * d - 4; if (g > 90 || roomy(x, z, 1.6)) { spawns.push({ seat: s, x, z, yaw: Math.atan2(-x, -z) }); break; } } });
    for (const s of spawns) for (const kind of [r() < .6 ? 'pistol' : 'katta', r() < .5 ? 'medkit' : 'vest']) for (let g = 0; g < 200; g++) { const a = r() * 6.283, d = 6 + r() * 7, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (roomy(x, z, .9) && free(x, z, 2) && clear({ x: s.x, y: 1, z: s.z }, { x, y: .6, z })) { put(kind, x, z); break; } }
    for (const [kind, n] of TABLE) for (let k = 0, g = 0; k < n && g < 900; g++) { let x, z; if (r() < .45) { const o = items[Math.floor(r() * items.length)], a = r() * 6.283; x = o.x + Math.cos(a) * 2.6; z = o.z + Math.sin(a) * 2.6; } else { const a = r() * 6.283, d = Math.sqrt(r()) * (kind === 'rpg' ? 60 : 138); x = Math.cos(a) * d; z = Math.sin(a) * d; } if (!roomy(x, z, .9) || !free(x, z, 7)) continue; put(kind, x, z); k++; }
    // the safe ring: where it stands still, and how it closes. [from second, to second, radius at the end, centre at the end, harm per second outside]
    const ring = []; let x = 0, z = 0, rad = 152, t = 0; for (const [hold, move, to, hurt] of [[38, 26, 88, 2], [24, 22, 50, 4], [20, 20, 26, 7], [16, 18, 11, 11], [12, 18, 0, 16]]) { let nx = x, nz = z; for (let g = 0; g < 60; g++) { const a = r() * 6.283, d = Math.sqrt(r()) * Math.min(rad - to, 60) * (to ? .9 : 0); if (isFree(x + Math.cos(a) * d, z + Math.sin(a) * d)) { nx = x + Math.cos(a) * d; nz = z + Math.sin(a) * d; break; } } ring.push({ t0: t + hold, t1: t + hold + move, x0: x, z0: z, r0: rad, x1: nx, z1: nz, r1: to, hurt }); t += hold + move; x = nx; z = nz; rad = to; }
    return { loot: out, spawns, ring };
  }
  const zoneAt = (ring, t) => { for (const p of ring) { if (t < p.t0) return { x: p.x0, z: p.z0, r: p.r0, next: p, wait: p.t0 - t, hurt: p.hurt }; if (t < p.t1) { const k = (t - p.t0) / (p.t1 - p.t0); return { x: p.x0 + (p.x1 - p.x0) * k, z: p.z0 + (p.z1 - p.z0) * k, r: p.r0 + (p.r1 - p.r0) * k, next: p, left: p.t1 - t, hurt: p.hurt }; } } const p = ring[ring.length - 1]; return { x: p.x1, z: p.z1, r: 0, next: null, hurt: p.hurt }; };
  progress(1); return { items, spots, cars, floor, push, ray, clear, flow, downhill, plan, zoneAt, isFree, roomy, RAD };
}
