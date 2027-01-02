// The way from here to there: a net of points 1.5 m apart over the middle of the town. Which steps between them are free of walls, fences and trees was tried out once with the solids of
// the running game (blender/nav.mjs writes assets/nav.bin.gz); without that file every step is tried when it is needed. On foot the way keeps to the pavement and the open ground, on wheels to the
// left half of the road. (The app's middle of the town has other houses than the browser's: a file of its own, metro/nav.bin.gz.) The search is cut into small pieces, so that no picture waits for it.
import { MAP } from '../src/mapdata.js';
import { asset, bin, METRO } from './core.js';

const { hypot, abs, min, max, floor, round, sin, cos } = Math;
export const C = 1.5, X0 = -720, Z0 = -684, W = 708, H = 806, SIZE = W * H;      // the net: x -720 to 342, z -684 to 525
const DX = [1, 0, 1, -1, -1, 0, -1, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1], LEN = DX.map((x, i) => hypot(x, DZ[i]) * C);      // the first four are kept in the file, the other four are the same steps backwards
const xOf = (i) => X0 + (i % W) * C, zOf = (i) => Z0 + floor(i / W) * C;
export const cell = (x, z) => { const u = round((x - X0) / C), v = round((z - Z0) / C); return min(W - 1, max(0, u)) + min(H - 1, max(0, v)) * W; };
const L = MAP.L, N = MAP.n, DS = L / N, R = MAP.route.slice(), J0 = MAP.junctions.map((j) => j.slice()), wrapS = (s) => s - L * round(s / L);

// ---- what the ground is. 0 open, 1 side road, 2 the loop: road, 3 its pavement, 4 the divider, 5 where the divider is open
let kind = null, near = null;
function ground() {
  if (kind) return; kind = new Uint8Array(SIZE); near = new Int16Array(SIZE).fill(-1); const set = (x, z, k, i) => { const u = round((x - X0) / C), v = round((z - Z0) / C); if (u < 0 || v < 0 || u >= W || v >= H) return; const c = u + v * W; kind[c] = k; if (i !== undefined) near[c] = i; };
  for (const [w, , p] of MAP.roads) for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], l = hypot(dx, dz) || 1, r = max(0.9, w * 0.5); for (let t = 0; t <= l; t += 0.8) for (let q = -r; q <= r; q += 0.8) set(p[i - 2] + dx * t / l + dz * q / l, p[i - 1] + dz * t / l - dx * q / l, 1); }
  const gap = (s) => J0.some((j) => abs(wrapS(s - j[0])) < 15);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const x = R[i * 3], z = R[i * 3 + 1], th = R[i * 3 + 2], c = cos(th), s = sin(th); for (let f = 0; f < 2; f++) for (let d = -10.5; d <= 10.5; d += 0.75) { const a = abs(d), side = a > 7.6; if (side !== !pass) continue; set(x + c * d + s * f, z - s * d + c * f, side ? 3 : a < 0.8 ? (gap(i * DS) ? 5 : 4) : 2, i); } }
}
// what a metre of it costs. On wheels: the right half of the road, or the wrong one (o: how far the step goes with the traffic)
function price(c, d, wheels) {
  const k = kind[c]; if (!wheels) return k === 2 ? 1.22 : k === 4 ? 2.4 : k === 0 ? 1.06 : 1;
  if (k === 0) return 1.9; if (k === 1) return 1.12; if (k === 3) return 2.3; if (k === 4) return 9; if (k === 5) return 1.3;
  const i = near[c] * 3, th = R[i + 2], s = sin(th), q = cos(th), x = xOf(c) - R[i], z = zOf(c) - R[i + 1], off = x * q - z * s, o = (DX[d] * s + DZ[d] * q) * C / LEN[d]; return (off > 0 ? o : -o) > 0.25 ? (abs(off) > 2 && abs(off) < 5.4 ? 1 : 1.12) : (off > 0 ? o : -o) < -0.25 ? 2.6 : 1.35;
}

// ---- which steps are free: four bits for people, four for wheels, 255 with a mark of its own is "not tried yet"
let free = null, tried = null, solid = null;
const WALK = 0.32, WHEEL = 0.88;
function node(x, z, r) { const q = solid.pousser(x, z, r, 0, 0.35); return q.choc && hypot(q.x - x, q.z - z) > 0.7 ? null : q; }
// pushed out of one wall straight into another: that is a joint between two houses, not a way through
function wedged(q, r) { if (!q.choc) return false; const { x, z } = q, p = solid.pousser(x, z, r, 0, 0.35); return p.choc && hypot(p.x - x, p.z - z) > 0.06; }
function step(a, b, r) { const A = node(xOf(a), zOf(a), r); if (!A) return false; const B = node(xOf(b), zOf(b), r); if (!B) return false; let x = A.x, z = A.z; const n = Math.ceil(hypot(B.x - x, B.z - z) / 0.3) + 3; for (let i = 0; i < n; i++) { const dx = B.x - x, dz = B.z - z, d = hypot(dx, dz); if (d < 0.3) return true; const q = solid.pousser(x + dx / d * 0.3, z + dz / d * 0.3, r, 0, 0.35); x = q.x; z = q.z; if (wedged(q, r)) return false; } return hypot(B.x - x, B.z - z) < 0.42; }
export function test(i) {
  const u = i % W, v = floor(i / W); let m = 0; if (!solid.clear || !solid.clear(xOf(i), zOf(i), 3.6)) { for (let d = 0; d < 4; d++) { const a = u + DX[d], b = v + DZ[d]; if (a < 0 || b < 0 || a >= W || b >= H) continue; const k = a + b * W; if (step(i, k, WALK)) m |= 1 << d; if (step(i, k, WHEEL)) m |= 16 << d; } } else for (let d = 0; d < 4; d++) { const a = u + DX[d], b = v + DZ[d]; if (a >= 0 && b >= 0 && a < W && b < H) m |= 17 << d; }
  free[i] = m; if (tried) tried[i] = 1; return m;
}
const open = (i, d, wheels) => { let c = i, e = d; if (d > 3) { c = i + DX[d] + DZ[d] * W; e = d - 4; } const m = tried && !tried[c] ? test(c) : free[c]; return (m >> (wheels ? e + 4 : e)) & 1; };
export async function ready(obst) {
  if (free) return; solid = obst; ground(); const f = new Uint8Array(SIZE); try { const b = new Uint8Array(await bin(METRO ? new URL('./assets/metro/nav.bin.gz', import.meta.url).href : asset('nav.bin.gz'))); if (b.length !== SIZE) throw new Error(b.length + ' bytes'); f.set(b); } catch (e) { console.warn('nav', e.message); tried = new Uint8Array(SIZE); } free = f;
}
export const use = (obst) => { if (obst) solid = obst; };      // the solids of the town as they are now (they are built when the game starts)
export const blank = (obst) => { solid = obst; ground(); free = new Uint8Array(SIZE); tried = null; return free; };      // for the script that tries them all

// ---- the search: cheapest way first, straight-line distance as the guess. One at a time; run() does a piece of it and says when it is done
let G = null, from = null, shut = null, hk = new Float32Array(4096), hv = new Int32Array(4096), hn = 0;
function push(k, v) { if (hn === hk.length) { const a = new Float32Array(hn * 2), b = new Int32Array(hn * 2); a.set(hk); b.set(hv); hk = a; hv = b; } let i = hn++; while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; }
function pop() { const v = hv[0], k = hk[--hn], w = hv[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = w; return v; }
// the track of somebody of radius r who walks from a to b and slides along what stands in between; null when the wall wins
function trail(a, b, r, slack = 0.42) {
  let [x, z] = a; const T = [], n = Math.ceil(hypot(b[0] - x, b[1] - z) / 0.25) * 2 + 4; for (let i = 0; i < n; i++) { const dx = b[0] - x, dz = b[1] - z, d = hypot(dx, dz); if (d < slack) { T.push(b); return T; } const l = min(0.25, d), q = solid.pousser(x + dx / d * l, z + dz / d * l, r, 0, 0.35); if (hypot(q.x - x, q.z - z) < 0.02) return null; x = q.x; z = q.z; if (wedged(q, r)) return null; if (i & 1) T.push([x, z]); } return null;
}
function gate(x, z, wheels, reach, end) {      // the nearest point of the net that is on this side of the wall
  const c = cell(x, z), u = c % W, v = floor(c / W), L = []; for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) { const m = u + a, n = v + b; if (m < 0 || n < 0 || m >= W || n >= H) continue; const k = m + n * W; L.push([hypot(xOf(k) - x, zOf(k) - z), k]); } L.sort((a, b) => a[0] - b[0]);
  for (const [, k] of L) { let ok = false; for (let d = 0; d < 8 && !ok; d++) { const m = k % W + DX[d], n = floor(k / W) + DZ[d]; ok = m >= 0 && n >= 0 && m < W && n < H && !!open(k, d, wheels); } if (!ok) continue; const q = [xOf(k), zOf(k)], T = end ? trail(q, [x, z], WALK, 1.3) : trail([x, z], q, WALK, 0.6); if (T) return k; } return -1;
}
function door(c, wheels, reach) {      // the nearest point of the net one can step off from
  const u = c % W, v = floor(c / W); for (let r = 0; r <= reach; r++) { let best = -1, bd = 1e9; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (max(abs(a), abs(b)) !== r || u + a < 0 || v + b < 0 || u + a >= W || v + b >= H) continue; const k = c + a + b * W, q = a * a + b * b; if (q < bd) for (let d = 0; d < 8; d++) { const X = k % W + DX[d], Z = floor(k / W) + DZ[d]; if (X >= 0 && Z >= 0 && X < W && Z < H && open(k, d, wheels)) { best = k; bd = q; break; } } } if (best >= 0) return best; } return c;
}
export const roads = { way: null };      // the streets of the whole town (ways.js, Android app): used where the net does not reach
const onNet = (x, z) => x > X0 + 6 && x < X0 + W * C - 6 && z > Z0 + 6 && z < Z0 + H * C - 6;
export function search(ax, az, bx, bz, wheels, most = 260000) {
  if (roads.way && !(onNet(ax, az) && onNet(bx, bz))) { const T = { path: null, done: false, live: true, run() { if (!T.done) { T.path = hooked(roads.way(ax, az, bx, bz, wheels), ax, az, bx, bz, 3); T.gap = T.path ? T.path.gap : 0; T.done = true; } return true; } }; return T; }
  if (!free) return null; if (!G) { G = new Float32Array(SIZE); from = new Uint8Array(SIZE); shut = new Uint8Array(SIZE); } G.fill(1e9); shut.fill(0); hn = 0;
  let a = gate(ax, az, wheels, 3, false), b = gate(bx, bz, wheels, 2, true); if (a < 0) a = door(cell(ax, az), wheels, 3); if (b < 0) b = door(cell(bx, bz), wheels, wheels ? 14 : 4); const bu = b % W, bv = floor(b / W), guess = (i) => hypot(i % W - bu, floor(i / W) - bv) * C; let best = a, bh = guess(a), n = 0, over = false, line = null; G[a] = 0; from[a] = 255; push(bh, a); const T = { ax, az, bx, bz, wheels, path: null, done: false, n: 0, live: true }; now = T;
  T.run = (ms) => {
    if (T.done) return true; if (now !== T) { T.live = false; T.done = true; return true; } const t0 = performance.now();
    while (hn && !over) {
      const i = pop(); if (shut[i]) continue; shut[i] = 1; const h = guess(i); if (h < bh) { bh = h; best = i; } if (i === b || ++n > most) { over = true; break; } const u = i % W, v = floor(i / W), g = G[i];
      for (let d = 0; d < 8; d++) { const x = u + DX[d], z = v + DZ[d]; if (x < 0 || z < 0 || x >= W || z >= H) continue; const k = x + z * W; if (shut[k] || !open(i, d, wheels)) continue; const c = g + LEN[d] * price(k, d, wheels); if (c < G[k] - 1e-4) { G[k] = c; from[k] = d; push(c + guess(k), k); } }
      if ((n & 255) === 0 && performance.now() - t0 > ms) return false;
    }
    if (!line) line = finish(T, best); while (!line.next().done) if (performance.now() - t0 > ms) return false;
    T.n = n; T.gap = bh; T.done = true; now = null; return true;
  }; return T;
}
let now = null;

// Between the door and the street the line of the town's streets (ways.js) is only a straight one, and that may run through a house. Here both ends are led round whatever stands there, as far as
// the town is loaded: to the first point of the street one can see, or else by the shortest way over a net of 1 m. part: 1 the beginning, 2 the end, 3 both
function link(O, P, cap = 90, rad = WALK) {      // P: the line, nearest point first. Gives the points from O to some P[k], and k
  const n = P.length; let run = 0; for (let k = 0; k < n && run < 46; k++) { if (k) run += hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); if (hypot(P[k][0] - O[0], P[k][1] - O[1]) > 60) break; if (clear(O, P[k], rad) === 1) return [[], k]; }
  let off = 1e9; run = 0; for (let k = 0; k < n && run < cap; k++) { if (k) run += hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); off = min(off, max(abs(P[k][0] - O[0]), abs(P[k][1] - O[1]))); } if (off > 190) return null; const g = off < 40 ? 1 : 2, H_ = g < 2 ? 44 : round(min(200, off + 60) / 2), M = H_ * 2 + 1,      // (a big yard, where the street is far away: a wider and coarser net)
    from = new Int32Array(M * M).fill(-2), goal = new Map(), mid = H_ * M + H_; run = 0; for (let k = 0; k < n && run < cap; k++) { if (k) run += hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); const u = round((P[k][0] - O[0]) / g) + H_, v = round((P[k][1] - O[1]) / g) + H_; if (u >= 0 && v >= 0 && u < M && v < M && !goal.has(v * M + u)) goal.set(v * M + u, k); }
  if (!goal.size) return null; const at = (c) => [O[0] + (c % M - H_) * g, O[1] + (floor(c / M) - H_) * g], Q = [mid]; from[mid] = -1; let end = -1;
  for (let i = 0; i < Q.length; i++) { const c = Q[i]; if (goal.has(c)) { end = c; break; } const u = c % M, v = floor(c / M), p = at(c); for (let d = 0; d < 8; d++) { const x = u + DX[d], z = v + DZ[d]; if (x < 0 || z < 0 || x >= M || z >= M) continue; const k = z * M + x; if (from[k] !== -2) continue; if (c === mid ? !trail(p, at(k), rad) : clear(p, at(k), rad) < 1 || solid.pousser(...at(k), rad, 0, 0.35).choc) continue; from[k] = c; Q.push(k); } }
  if (end < 0) return null; const L = []; for (let c = end; c !== mid; c = from[c]) L.push(at(c)); L.reverse(); const R_ = []; let a = O; if (L.length && clear(O, L[0], rad) < 1) { R_.push(...(trail(O, L[0], rad) || [])); a = L.shift(); }      // (out of a tight corner the way one slides, not through what stands there)
  for (let i = 0; i < L.length;) { let j = L.length - 1; while (j > i && clear(a, L[j], rad) < 1) j--; const d = hypot(L[j][0] - a[0], L[j][1] - a[1]), m = max(1, round(d / 2)); for (let q = 1; q <= m; q++) R_.push([a[0] + (L[j][0] - a[0]) * q / m, a[1] + (L[j][1] - a[1]) * q / m]); a = L[j]; i = j + 1; }
  return [R_, goal.get(end)];
}
export function hooked(F, ax, az, bx, bz, part) {
  if (!F || !solid || F.length < 6) return F; let P = []; for (let i = 0; i < F.length; i += 2) P.push([F[i], F[i + 1]]); let gap = F.gap, same = true, lost = false;
  const bits = (a, b) => { const d = hypot(b[0] - a[0], b[1] - a[1]), m = max(1, round(d / 2)), L = []; for (let q = 1; q < m; q++) L.push([a[0] + (b[0] - a[0]) * q / m, a[1] + (b[1] - a[1]) * q / m]); return L; };
  if (part & 1) { const O = [ax, az], r = P.slice(1), q = link(O, r); if (q && (q[1] || q[0].length)) { P = [O, ...q[0], ...r.slice(q[1])]; if (!q[0].length) P.splice(1, 0, ...bits(O, P[1])); same = false; } else if (!q && P.length > 2) { P.shift(); same = false; lost = true; } }
  if (part & 2 && !gap) { const E = [bx, bz], r = P.slice(0, -1).reverse(), q = link(E, r); if (!q) { P.pop(); gap = hypot(P[P.length - 1][0] - bx, P[P.length - 1][1] - bz); same = false; } else if (q[1] || q[0].length) { P = [E, ...q[0], ...r.slice(q[1])]; if (!q[0].length) P.splice(1, 0, ...bits(E, P[1])); P.reverse(); same = false; } }
  if (same || P.length < 2) return F; const G_ = new Float32Array(P.length * 2); let len = 0; P.forEach((p, i) => { G_[i * 2] = p[0]; G_[i * 2 + 1] = p[1]; if (i) len += hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); }); G_.len = len; G_.gap = gap; G_.lost = lost; return G_;
}

// the next stretch of the line, from point i0 to i1, against what stands there now: where it meets a wall, a kiosk or a parked lorry it is led round. Gives the line itself when all of it is free
export function mend(F, i0, i1, wheels = false) {      // (a car wants its own width; where there is less room than that, at least nobody is led into a wall)
  if (!F || !solid) return F; const n = F.length / 2, P = (i) => [F[i * 2], F[i * 2 + 1]]; i1 = min(i1, n - 1); const rad = wheels ? WHEEL : WALK, shut = (i, r) => clear(P(i), P(i + 1), r) < 1 || solid.pousser(...P(i + 1), r, 0, 0.35).choc; let out = null, last = 0, k = i0;
  while (k < i1) {
    if (!shut(k, rad)) { k++; continue; } const a = max(k > 0 ? k - 1 : 0, last); let b = k + 1; while (b < n - 1 && b < k + 30 && (solid.pousser(...P(b), rad, 0, 0.35).choc || shut(b, rad))) b++;
    if (b >= n - 1 || b >= k + 30) { k = b; continue; } const rest = []; for (let i = b; i < min(n, b + 24); i++) rest.push(P(i)); let q = link(P(a), rest, 30, rad); if (wheels && (!q || q[0].length > b - a + 8)) { let bad = false; for (let i = a; i < b && !bad; i++) bad = shut(i, WALK); q = bad ? link(P(a), rest, 30) : null; } if (!q) { k = b; continue; }
    out ||= []; for (let i = last; i <= a; i++) out.push(P(i)); if (q[0].length) out.push(...q[0]); else { const e = rest[q[1]], o = P(a), d = hypot(e[0] - o[0], e[1] - o[1]), m = max(1, round(d / 2)); for (let s = 1; s < m; s++) out.push([o[0] + (e[0] - o[0]) * s / m, o[1] + (e[1] - o[1]) * s / m]); } last = k = b + q[1];
  }
  if (!out) return F; for (let i = last; i < n; i++) out.push(P(i)); const G_ = new Float32Array(out.length * 2); let len = 0; out.forEach((p, i) => { G_[i * 2] = p[0]; G_[i * 2 + 1] = p[1]; if (i) len += hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); }); G_.len = len; G_.gap = F.gap; return G_;
}

// ---- from points of the net to a line one would really take
function sight(a, b, wheels) {      // may the corner be cut: every step of the straight line is free, and it stays on the same kind of ground
  let u = a % W, v = floor(a / W); const eu = b % W, ev = floor(b / W), n = max(abs(eu - u), abs(ev - v)), k0 = kind[a]; let pu = u, pv = v; for (let i = 1; i <= n; i++) { const x = round(u + (eu - u) * i / n), z = round(v + (ev - v) * i / n), dx = x - pu, dz = z - pv, d = DX.findIndex((q, e) => q === dx && DZ[e] === dz), c = pu + pv * W; if (d < 0 || !open(c, d, wheels)) return false; if (wheels ? kind[x + z * W] !== k0 : kind[x + z * W] === 2 && k0 !== 2) return false; pu = x; pv = z; } return true;
}
// the net allows a step that slides past the corner of a table or a stove; the line shown must not run through it. This gives how far of the way from a to b is free, 0 to 1
function clear(a, b, r) { const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.ceil(hypot(dx, dz) / 0.36); for (let i = 1; i < n; i++) if (solid.pousser(a[0] + dx * i / n, a[1] + dz * i / n, r, 0, 0.35).choc) return i / n; return 1; }
function* finish(T, end) {
  const S = [end]; for (let i = end; from[i] !== 255 && S.length < 9000;) { const d = from[i]; i -= DX[d] + DZ[d] * W; S.push(i); } S.reverse(); const P = [], { wheels } = T, rad = wheels ? 0.95 : 0.42, seat = (c) => { const x = xOf(c), z = zOf(c), q = solid.pousser(x, z, rad + 0.05, 0, 0.35); return q.choc && hypot(q.x - x, q.z - z) < 1 ? [q.x, q.z] : [x, z]; };
  for (let i = 0; i < S.length;) {
    const c = S[i], k = kind[c];
    if (wheels && k === 2 || !wheels && k === 3) {      // along the loop: the middle of the lane, or of the pavement, not the staircase of the net
      const e = near[c] * 3, th = R[e + 2], x = xOf(c) - R[e], z = zOf(c) - R[e + 1], off = x * cos(th) - z * sin(th), t = x * sin(th) + z * cos(th), a = abs(off), d = (off < 0 ? -1 : 1) * (wheels ? 3.6 : abs(a - 9.1) < 1.1 ? 9.1 : a); P.push([R[e] + sin(th) * t + cos(th) * d, R[e + 1] + cos(th) * t - sin(th) * d]); i++; continue;
    }
    yield; const A = seat(c); P.push(A); let j = min(S.length - 1, i + 60); while (j > i + 1 && !(kind[S[j]] === k || !wheels && kind[S[j]] !== 3 && kind[S[j]] !== 2)) j--; while (j > i + 1) { if (!sight(c, S[j], wheels)) { j--; continue; } const f = clear(A, seat(S[j]), rad); if (f === 1) break; j = max(i + 1, min(j - 1, i + Math.ceil((j - i) * f))); } if (j === i + 1 && j < S.length) { const B = seat(S[j]); if (clear(A, B, rad) < 1) P.push(...(trail(A, B, rad) || trail(A, B, WALK) || []).slice(0, -1)); } i = max(i + 1, j);
  }
  // from the hero to the first point, and from the last one to the thing itself, as far as one gets
  const far = hypot(xOf(end) - T.bx, zOf(end) - T.bz), O = [T.ax, T.az], E = [T.bx, T.bz]; let m = 0; while (m < min(3, P.length - 1) && clear(O, P[m + 1], rad) === 1) m++; P.splice(0, m); if (clear(O, P[0], rad) < 1) P.unshift(...(trail(O, P[0], WALK, 0.6) || []).slice(0, -1)); P.unshift(O);
  if (far < 6 || wheels) { while (P.length > 2 && far < 3 && clear(P[P.length - 2], E, WALK) === 1 && hypot(P[P.length - 1][0] - P[P.length - 2][0], P[P.length - 1][1] - P[P.length - 2][1]) < 3) P.pop(); const Z = P[P.length - 1]; if (clear(Z, E, WALK) === 1) P.push(E); else P.push(...(trail(Z, E, WALK, 1.3) || []).slice(0, -1)); } if (P.length < 2) P.push(E);
  // evenly spaced; what stands in the lane is passed at its side; then the corners are rounded, as long as the line stays clear of everything
  const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(l / 2)); if (l < 0.05) continue; for (let k = 1; k <= n; k++) Q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  for (let i = 1; i < Q.length - 1; i++) { if ((i & 31) === 0) yield; const p = Q[i], q = solid.pousser(p[0], p[1], rad, 0, 0.35); if (q.choc && hypot(q.x - p[0], q.z - p[1]) < 1.6 && clear(Q[i - 1], [q.x, q.z], WALK) === 1) { p[0] = q.x; p[1] = q.z; } }
  for (let i = 1; i < Q.length; i++) { if ((i & 31) === 0) yield; if (clear(Q[i - 1], Q[i], WALK) === 1) continue; for (let k = 0; k < 4 && i + k < Q.length; k++) { const t = trail(Q[i - 1], Q[i + k], rad) || trail(Q[i - 1], Q[i + k], WALK); if (!t) continue; Q.splice(i, k, ...t.slice(0, -1)); i += t.length - 1; break; } }      // a kiosk on the pavement: round it
  for (let t = 0; t < (wheels ? 6 : 4); t++) for (let i = 1; i < Q.length - 1; i++) { if ((i & 15) === 0) yield; const a = Q[i - 1], p = Q[i], b = Q[i + 1], c = [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4], d = hypot(c[0] - p[0], c[1] - p[1]); if (d < 0.004) continue; if (d < 0.03 || (clear(a, c, rad) === 1 && clear(c, b, rad) === 1) || (clear(a, p, WALK) < 1 && clear(a, c, WALK) >= clear(a, p, WALK))) Q[i] = c; }
  const F = new Float32Array(Q.length * 2); let len = 0; Q.forEach((p, i) => { F[i * 2] = p[0]; F[i * 2 + 1] = p[1]; if (i) len += hypot(p[0] - Q[i - 1][0], p[1] - Q[i - 1][1]); }); F.len = len; F.gap = far; T.path = F;
}
