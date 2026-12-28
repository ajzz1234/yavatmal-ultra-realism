// Street life that stands still: the little scenes along the footpaths (tea stalls, carts, crates, cattle, rows of parked scooters). Same
// placing as showcase/main.js. Everything here can be knocked over (breakables.js).
import { cycleFleet } from './cycles.js';
import { bikeFleet, BIKE } from './bikes.js';
import { THREE, dress, asset } from './core.js';
import { makeFleetGLB } from './fleet.js';
import { MAP } from '../src/mapdata.js';
import { coat } from './life.js';

let seed = 12345; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const PATH = (() => { const R = MAP.route, n = MAP.n, pts = []; for (let i = 0; i <= n; i++) pts.push([R[(i % n) * 3], R[(i % n) * 3 + 1]]); const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, L: cum[cum.length - 1] }; })();
export function along(s, d = 0, dir = 1, out = {}) {
  const { pts, cum, L } = PATH; s = ((s % L) + L) % L; let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const [ax, az] = pts[lo], [bx, bz] = pts[hi], l = (cum[hi] - cum[lo]) || 1, t = (s - cum[lo]) / l, tx = (bx - ax) / l, tz = (bz - az) / l; out.x = ax + (bx - ax) * t - tz * d; out.z = az + (bz - az) * t + tx * d; out.yaw = dir > 0 ? Math.atan2(tx, tz) : Math.atan2(-tx, -tz); return out;
}
export const nearestS = (x, z) => { let b = 1e9, s = 0; PATH.pts.forEach(([a, c], i) => { const d = (a - x) ** 2 + (c - z) ** 2; if (d < b) { b = d; s = PATH.cum[i]; } }); return s; };
const openAt = (s) => (MAP.open[Math.floor(((s % PATH.L) + PATH.L) % PATH.L / (MAP.L / MAP.n)) % MAP.n] || '0') !== '0', pickS = () => rnd() * PATH.L;

const P = 'assets/props/', KA = { keepAxis: true };
const PROPS = {
  cow: ['cow.glb', { length: 2.0 }], buffalo: ['buffalo.glb', { length: 2.1 }], goat: ['goat.glb', { length: 0.95 }], dog: ['dog.glb', { length: 0.75 }], cart: [asset('models/cart_fruit.glb'), { height: 2.22, ...KA }], cart2: [asset('models/cart_veg.glb'), { height: 2.22, ...KA }], stall: [asset('models/stall_veg.glb'), { height: 2.5, ...KA }], kiosk: [asset('models/kiosk_tea.glb'), { height: 2.45, ...KA }],
  chair: ['plastic_monobloc_chair_01/plastic_monobloc_chair_01_1k.gltf', { height: 0.84, ...KA }], table: ['plastic_table.glb', { height: 0.72, ...KA }], stool: ['wooden_stool.glb', { height: 0.45 }], crate: ['wooden_crate.glb', { height: 0.45 }], pcrate: ['plastic_crate_02/plastic_crate_02_1k.gltf', { length: 0.5 }], barrel: ['barrel_03/barrel_03_1k.gltf', { height: 0.93, ...KA }],
  drum: ['plastic_barrel.glb', { height: 0.9, ...KA }], bin: ['wheeled_bin.glb', { height: 1.05 }], sbin: ['street_bin.glb', { height: 0.9, ...KA }], cone: ['traffic_cone.glb', { height: 0.72, ...KA }], barricade: ['road_barricade.glb', { length: 1.8 }], parasol: ['parasol.glb', { height: 2.4, ...KA }],
  gas: ['gas_cylinder.glb', { height: 0.9, ...KA }], cycle: ['bicycle.glb', { length: 1.75 }], pedicab: ['cycle_rickshaw.glb', { length: 2.5 }], pot: ['clay_pot.glb', { height: 0.38, ...KA }], sack: ['cement_sack.glb', { length: 0.75 }],
  moped: ['../models/moped.glb', { length: 1.8 }], scooter: ['../models/scooter_retro.glb', { length: 1.75 }], moto: ['../models/moto_classic.glb', { length: 2.05 }], bullet: ['../models/moto_classic.glb', { length: 2.15 }],
};
const BIG = new Set(['cow', 'buffalo', 'cart', 'cart2', 'stall', 'kiosk', 'parasol', 'pedicab', 'moped', 'scooter', 'moto', 'bullet']), HALF = Math.PI / 2;
export const PROP_LIST = [];
// spare: places kept free in every fleet for the squares of the whole town (Android app)
export async function buildProps(scene, dens = 1, spots = [], taken = () => false, spare = null) {      // taken(x, z): places that belong to somebody else (places.js)
  const want = {}, put = [], A = {}, add = (name, x, y, z, yaw, lean = 0) => { put.push([name, x, y, z, yaw, lean]); want[name] = (want[name] || 0) + 1; };
  const at = (name, s, d, yawOff = 0, dir = 1, lean = 0) => { along(s, d, dir, A); add(name, A.x, Math.abs(d) > 7.6 && Math.abs(d) < 10.8 ? 0.17 : Math.abs(d) <= 7.6 ? 0.035 : 0, A.z, A.yaw + yawOff, lean); }, R = (n) => Math.floor(rnd() * n), turn = () => rnd() * 6.28, kerb = () => { const a = rnd(), b = a * 2 % 1; return (a < 0.5 ? 0 : Math.PI) + (b - 0.5) * 0.9; };      // (cattle stand along the kerb, not with their heads in the traffic)
  const scenes = {
    chai: (s, e) => { at('kiosk', s, 10.1 * e, e > 0 ? -HALF : HALF); at('parasol', s + 2.6, 9 * e); at('table', s + 2.6, 9 * e); for (let k = 0; k < 4; k++) at('chair', s + 2.6 + Math.cos(k * 1.57) * 0.9, 9 * e + Math.sin(k * 1.57) * 0.9, k * 1.57 + Math.PI); at('gas', s - 1.2, 10.4 * e); at('stool', s + 4.5, 9.6 * e, turn()); },
    cart: (s, e) => { at(rnd() < 0.5 ? 'cart' : 'cart2', s, 9.2 * e, e > 0 ? -HALF : HALF); at('stool', s + 1.4, 9.6 * e, turn()); at('crate', s - 1.3, 10.2 * e, rnd()); },
    stall: (s, e) => { at('stall', s, 9.7 * e, e > 0 ? -HALF : HALF); for (let k = 0; k < 3; k++) at(rnd() < 0.5 ? 'crate' : 'pcrate', s - 1.6 + k * 0.55, 8.6 * e, rnd()); at('sack', s + 1.8, 9 * e, turn()); at('sack', s + 2.2, 9.3 * e, turn()); },
    shop: (s, e) => { const it = ['crate', 'pcrate', 'pcrate', 'barrel', 'drum', 'sack', 'sack', 'pot', 'pot', 'gas', 'cycle']; for (let k = 0; k < 4; k++) at(it[R(it.length)], s + k * 1.1, 10.45 * e, turn()); },
    cattle: (s, e) => { at(rnd() < 0.75 ? 'cow' : 'buffalo', s, 7.15 * e, kerb()); if (rnd() < 0.5) at('cow', s + 3, 7.1 * e, kerb()); if (rnd() < 0.4) at('goat', s - 2, 9 * e, turn()); }, dogs: (s, e) => { at('dog', s, 9.4 * e, turn()); if (rnd() < 0.5) at('dog', s + 1.1, 9 * e, turn()); }, bins: (s, e) => at(rnd() < 0.5 ? 'bin' : 'sbin', s, 10 * e, turn()),
    cycles: (s, e) => { for (let k = 0; k < 3; k++) at('cycle', s + k * 0.7, 9.9 * e, e * (HALF - 0.3)); if (rnd() < 0.5) at('pedicab', s + 3.5, 7.2 * e, 0, e > 0 ? -1 : 1); }, roadwork: (s, e) => { at('barricade', s, 7.2 * e, 0); at('barricade', s + 2.1, 7.2 * e, 0); for (let k = 0; k < 4; k++) at('cone', s - 3 + k * 2.6, 6.75 * e); },
    bikes: (s, e) => { const n = 3 + R(6); for (let k = 0; k < n; k++) { const q = rnd(); at(q < 0.45 ? 'moped' : q < 0.68 ? 'scooter' : q < 0.84 ? 'moto' : 'bullet', s + k * 0.95, 9.6 * e, e * (HALF - 0.25) + (rnd() - 0.5) * 0.15, 1, -0.08); } },
  };
  for (const [k, x, y, z, yaw] of spots) if (k === 'cart_a' || k === 'cart_b') add(k === 'cart_a' ? 'cart' : 'cart2', x, y, z, yaw);
  for (const [e, n] of [[-33, 73.5], [-25, 74.4], [-15, 74.6], [38, 69], [46, 67], [-61, -47], [-57, -55]]) {      // the stalls round the Postal Ground
    const x = -e, z = n, o = Math.sign(n); add('parasol', x + 2.4, 0.02, z - o * 1.2, 0); add('table', x + 2.4, 0.02, z - o * 1.2, 0.3); for (let q = 0; q < 3; q++) add('chair', x + 2.4 + Math.cos(q * 2.1) * 0.95, 0.02, z - o * 1.2 + Math.sin(q * 2.1) * 0.95, q * 2.1 + Math.PI); add('crate', x - 1.6, 0.02, z - o * 1.1, 0.4);
  }
  const used = [];
  for (const [name, n, len] of [['chai', 9, 7], ['cart', 11, 4], ['stall', 7, 5], ['shop', 30, 5], ['cattle', 9, 6], ['dogs', 9, 4], ['bins', 16, 3], ['cycles', 7, 6], ['roadwork', 5, 6], ['bikes', 46, 8]]) for (let made = 0, guard = 0; made < n * dens && guard < 500; guard++) {
    const s = pickS(), e = rnd() < 0.5 ? 1 : -1; if (openAt(s) || openAt(s + len) || openAt(s - 4) || used.some(([u, q, l]) => q === e && s < u + l + 2.5 && u < s + len + 2.5)) continue; used.push([s, e, len]); const n0 = put.length; scenes[name](s, e); made++; if (put.slice(n0).some((q) => taken(q[1], q[3]))) for (const q of put.splice(n0)) want[q[0]]--;
  }
  const own = { ...want }; if (spare) for (const n in spare) want[n] = (want[n] || 0) + spare[n];
  const fleets = {}; await Promise.all(Object.keys(want).filter((n) => want[n] > 0).map(async (name) => { try { const [file, spec] = PROPS[name], bike = !!BIKE[name], legs = bike || name === 'cycle' || name === 'pedicab', f = bike ? await bikeFleet(scene, name, want[name]) : legs ? await cycleFleet(scene, name, want[name]) : await makeFleetGLB(scene, { file: file.startsWith('http') ? file : P + file, ...spec }, want[name]); f.used = 0; if (!legs) for (const im of f.meshes) { im.castShadow = BIG.has(name); for (const m of [].concat(im.material)) coat(m, name); dress(im); } fleets[name] = f; } catch (e) { console.warn('prop', name, e.message); } }));
  for (const [name, x, y, z, yaw, lean] of put) { const f = fleets[name]; if (!f) continue; const i = f.used++; f.set(i, x, y, z, yaw, lean); PROP_LIST.push({ name: name === 'cart2' ? 'cart' : name, f, i, x, y, z, yaw }); } const L = Object.values(fleets); for (const f of L) f.commit();
  for (const f of L) f.hide = f.commit = () => { cx = 1e9; };      // breakables.js takes one away or puts it back: drawn again at the next cull
  const idle = {}; if (spare) for (const n in fleets) { idle[n] = []; for (let i = want[n] - 1; i >= (own[n] || 0); i--) { fleets[n].set(i, 0, -60, 0, 0, 0); fleets[n].stored[i] = null; idle[n].push(i); } }
  // what stands about in a square comes and goes with it
  const join = (list) => { const out = []; for (const [n, x, y, z, yaw] of list) { const f = fleets[n], i = f && idle[n].pop(); if (i === undefined) continue; f.set(i, x, y || 0.02, z, yaw, BIKE[n] ? -0.08 : 0); out.push({ name: n === 'cart2' ? 'cart' : n, n, f, i, x, y: y || 0.02, z, yaw }); } cx = 1e9; return out; }, leave = (list) => { for (const p of list) { p.f.stored[p.i] = null; idle[p.n].push(p.i); } cx = 1e9; };
  let cx = 1e9, cz = 1e9, cR = 0; return { fleets, join, leave, cull(x, z, R) { if (Math.hypot(x - cx, z - cz) < 6 && cR === R) return; cx = x; cz = z; cR = R; for (const f of L) { f.cull(x, z, R); for (const im of f.meshes) im.visible = im.count > 0; } }, dirty() { cx = 1e9; } };
}
