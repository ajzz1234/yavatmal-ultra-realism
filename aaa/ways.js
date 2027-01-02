// Traffic, people, police and crashes on every street of the town (Android app only). The game knows one road, MAP.route, and everything that lives on it counts in metres along it. Out in the
// town that road is laid anew under way: a piece of about 2.8 km along the real streets, 2 km ahead of the player and 800 m behind, which grows in front and is taken away at the back far out of
// sight. At the Postal Ground the loop itself lies there again. Streets: blender/metro_ways.py.
import { MAP } from '../src/mapdata.js';
import { setUpright } from '../src/crash_phys.js';
import { bin, hood } from './core.js';

const { hypot, abs, min, max, floor, round, sin, cos, atan2, sqrt, PI } = Math, N = MAP.n, L = MAP.L, DS = L / N, R = MAP.route, mod = (a, n) => ((a % n) + n) % n, wrap = (a) => a - 2 * PI * round(a / (2 * PI)), clamp = (x, a, b) => min(b, max(a, x));
const AHEAD = 1000, BACK = 380, FAR = 1e5, hash = (n) => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
// ---- the loop round the Postal Ground, kept to be laid back
export const CORE = { route: MAP.route.slice(), open: MAP.open, free: MAP.free, turn: MAP.turn, junctions: MAP.junctions.map((j) => j.slice()), streets: MAP.streets, bounds: MAP.bounds.slice() }, G40 = new Map();
for (let i = 0; i < N; i++) { const k = floor(CORE.route[i * 3] / 40) * 4096 + floor(CORE.route[i * 3 + 1] / 40), l = G40.get(k); l ? l.push(i) : G40.set(k, [i]); }
export function loopAt(x, z) { let b = 1e9, bi = -1; const u = floor(x / 40), v = floor(z / 40); for (let i = u - 3; i <= u + 3; i++) for (let j = v - 3; j <= v + 3; j++) for (const k of G40.get(i * 4096 + j) || []) { const d = hypot(CORE.route[k * 3] - x, CORE.route[k * 3 + 1] - z); if (d < b) { b = d; bi = k; } } return [b, bi]; }

// ---- the streets
export async function loadStreets(url) {
  const raw = JSON.parse(new TextDecoder().decode(await bin(url))), S = [], at = [], grid = new Map();
  raw.forEach(([r, h, one, name, d, kind, js, gap, fp, fm], k) => { const n = d.length / 2, X = new Float32Array(n), Z = new Float32Array(n); let x = 0, z = 0; for (let i = 0; i < n; i++) { x += d[i * 2]; z += d[i * 2 + 1]; X[i] = x / 5; Z[i] = z / 5; const c = floor(X[i] / 32) * 4096 + floor(Z[i] / 32), l = grid.get(c); l ? l.push(k, i) : grid.set(c, [k, i]); }
    const node = new Int32Array(n).fill(-1); for (let q = 0; q < js.length; q += 2) { node[js[q]] = js[q + 1]; (at[js[q + 1]] ||= []).push(k, js[q]); } S.push({ k, r, h: h / 10, one, name, kind, n, X, Z, node, g: gap || null, fp, fm }); });
  // the street next to a place: its nearest point, measured from its edge
  function near(x, z, reach = 40, least = 0, ok = null) {
    let best = null, bd = reach; const u = floor(x / 32), v = floor(z / 32), w = Math.ceil(reach / 32); for (let i = u - w; i <= u + w; i++) for (let j = v - w; j <= v + w; j++) { const l = grid.get(i * 4096 + j); if (l) for (let q = 0; q < l.length; q += 2) { const s = S[l[q]], e = l[q + 1]; if (s.r < least || s.kind === 1) continue; for (const f of [e - 1, e]) { if (f < 0 || f + 1 >= s.n || (ok && !(ok[s.k][f] && ok[s.k][f + 1]))) continue; const ax = s.X[f], az = s.Z[f], bx = s.X[f + 1] - ax, bz = s.Z[f + 1] - az, l2 = bx * bx + bz * bz || 1, t = clamp(((x - ax) * bx + (z - az) * bz) / l2, 0, 1), px = ax + bx * t, pz = az + bz * t, wide = s.h + (s.g ? s.g[f] / 4 : 0), d = max(0, hypot(px - x, pz - z) - wide) + (s.kind ? 3 : 0) + hypot(px - x, pz - z) * 0.05; if (d < bd) { bd = d; best = { s, i: f, t, x: px, z: pz, th: atan2(bx, bz), off: hypot(px - x, pz - z), d }; } } } }
    return best;
  }
  // where nobody gets through a way is never laid: less than 2.2 m from wall to wall for a car, 1.1 m on foot. Of what is left only the one great net counts that hangs together; a lane
  // closed at both ends leads nowhere, and a goal in one is reached from the nearest street of the net
  const opens = [null, null], openFor = (wheels) => opens[wheels ? 1 : 0] ||= (() => {
    const least = wheels ? 9 : 4.5, at0 = new Int32Array(S.length + 1); S.forEach((s, k) => { at0[k + 1] = at0[k] + s.n; }); const up = new Int32Array(at0[S.length]).fill(-1), root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
    S.forEach((s, k) => { if (wheels && s.kind === 1) return; for (let i = 0; i < s.n; i++) if (!s.fp || s.fp[i] + s.fm[i] >= least) { const c = at0[k] + i; up[c] = i && up[c - 1] >= 0 ? root(c - 1) : c; } });
    for (const l of at) { let first = -1; if (l) for (let q = 0; q < l.length; q += 2) { const c = at0[l[q]] + l[q + 1]; if (up[c] < 0) continue; if (first < 0) first = c; else up[root(c)] = root(first); } }
    const size = new Int32Array(up.length); let big = 0; for (let i = 0; i < up.length; i++) if (up[i] >= 0) { const c = root(i); if (++size[c] > size[big]) big = c; } return S.map((s, k) => { const m = new Uint8Array(s.n); for (let i = 0; i < s.n; i++) m[i] = up[at0[k] + i] >= 0 && root(at0[k] + i) === big ? 1 : 0; return m; });
  })();
  // the shortest way along the streets, rather on the big ones (A*). What comes back is a line with a point every two metres, on the left where one drives, at the edge where one walks
  function way(ax, az, bx, bz, wheels) {
    const ok = openFor(wheels), a = near(ax, az, 400, 0, ok), b = near(bx, bz, 400, 0, ok); if (!a || !b) return null; const COST = wheels ? [1.5, 1.2, 1.05, 0.95, 0.88, 0.85] : [1.05, 1, 1, 1, 1, 1], cost = (s) => (s.kind ? 1.9 : COST[s.r]), G = new Map(), from = new Map(), shut = new Set(), hk = [], hv = []; const id = (k, i) => k * 65536 + i;
    const push = (f, v) => { let i = hk.length; hk.push(f); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hk[p] <= f) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = f; hv[i] = v; }, pop = () => { const v = hv[0], f = hk.pop(), w = hv.pop(), n = hk.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= f) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = f; hv[i] = w; } return v; };
    const see = (k, i, g, p) => { const v = id(k, i); if (!ok[k][i] || shut.has(v) || g >= (G.get(v) ?? 1e12)) return; G.set(v, g); from.set(v, p); push(g + hypot(S[k].X[i] - b.x, S[k].Z[i] - b.z) * 0.85, v); }; const start = (i) => see(a.s.k, i, hypot(a.s.X[i] - a.x, a.s.Z[i] - a.z) * cost(a.s), -1); start(a.i); start(a.i + 1); const goal = new Set([id(b.s.k, b.i), id(b.s.k, b.i + 1)]); let end = -1;
    while (hk.length) { const v = pop(); if (shut.has(v)) continue; shut.add(v); if (goal.has(v)) { end = v; break; } const k = floor(v / 65536), i = v % 65536, s = S[k], g = G.get(v), c = cost(s); for (const e of [i - 1, i + 1]) if (e >= 0 && e < s.n) see(k, e, g + hypot(s.X[e] - s.X[i], s.Z[e] - s.Z[i]) * c * (wheels && s.one && e < i ? 3 : 1) * (wheels && s.fp && s.fp[e] + s.fm[e] < 11 ? 3 : 1), v); const nd = s.node[i]; if (nd >= 0) { const l = at[nd]; for (let q = 0; q < l.length; q += 2) if (l[q] !== k || l[q + 1] !== i) if (S[l[q]].kind !== 1 || !wheels) see(l[q], l[q + 1], g + (wheels ? 6 : 1), v); } }
    let P = []; if (a.s === b.s && a.i === b.i) P = [[a.x, a.z, a.s.h, a.s.g ? a.s.g[a.i] / 4 : 0], [b.x, b.z, b.s.h, 0]]; else { if (end < 0) return null; for (let v = end; v >= 0; v = from.get(v)) { const s = S[floor(v / 65536)], i = v % 65536; P.push([s.X[i], s.Z[i], s.h, s.g ? s.g[i] / 4 : 0]); } P.push([a.x, a.z, a.s.h, 0]); P.reverse(); P.push([b.x, b.z, b.s.h, 0]); }
    const Q = [P[0]]; let left = 2; for (let i = 1; i < P.length; i++) { const u = P[i - 1], v = P[i], l = hypot(v[0] - u[0], v[1] - u[1]); while (left < l) { const f = left / l; Q.push(u.map((x, q) => x + (v[q] - x) * f)); left += 2; } left -= l; } Q.push(P[P.length - 1]); for (const e of [0, 1]) { const a0 = Q[0]; let j = 0; for (let i = 1; i < min(Q.length - 1, 30); i++) if (hypot(Q[i][0] - a0[0], Q[i][1] - a0[1]) < 9) j = i; Q.splice(1, j); Q.reverse(); if (e) break; } const n = Q.length, O = [];      // (no knots at a junction where one stands)
    for (let i = 0; i < n; i++) { let x = 0, z = 0, h = 0, g = 0, w = 0; for (let o = -4; o <= 4; o++) { const q = Q[min(n - 1, max(0, i + o))], e = 5 - abs(o); x += q[0] * e; z += q[1] * e; h += q[2] * e; g += q[3] * e; w += e; } O.push([x / w, z / w, h / w, g / w]); }
    const F = []; F.push(ax, az); for (let i = 0; i < n; i++) { const p = O[max(0, i - 1)], q = O[min(n - 1, i + 1)], o = O[i], l = hypot(q[0] - p[0], q[1] - p[1]) || 1, k = min(1, min(i, n - 1 - i) / 6), d = (wheels ? o[3] + (o[3] > 1.5 ? 0 : o[2] * 0.46) : o[3] + o[2] + 0.4) * k; F.push(o[0] + (q[1] - p[1]) / l * d, o[1] - (q[0] - p[0]) / l * d); }
    // (the loop has its own width and lanes, narrower than the big map says: there the line runs in the left lane, clear of the cars that stand at the kerb)
    if (wheels) { const m = F.length / 2, sh = new Float32Array(m), nx = new Float32Array(m), nz = new Float32Array(m); for (let i = 1; i < m - 1; i++) { const x = F[i * 2], z = F[i * 2 + 1], [e, k] = loopAt(x, z); if (e > 11) continue; const t = CORE.route[k * 3 + 2], u = F[i * 2 + 2] - F[i * 2 - 2], v = F[i * 2 + 3] - F[i * 2 - 1], c = (u * sin(t) + v * cos(t)) / (hypot(u, v) || 1); if (abs(c) < 0.8) continue; nx[i] = cos(t); nz[i] = -sin(t); sh[i] = (c > 0 ? 3.7 : -3.7) - ((x - CORE.route[k * 3]) * nx[i] + (z - CORE.route[k * 3 + 1]) * nz[i]); }
      for (let i = 1; i < m - 1; i++) { let d = 0, w = 0; for (let o = -4; o <= 4; o++) { const j = i + o; if (j < 0 || j >= m) continue; const q = 5 - abs(o); d += sh[j] * q; w += q; } if (nx[i] || nz[i]) { F[i * 2] += nx[i] * d / w; F[i * 2 + 1] += nz[i] * d / w; } } }

    // (where a house stands close, the line keeps clear of its wall; between two walls it runs in the middle)
    for (let i = 1; i < F.length / 2 - 1; i++) { const x = F[i * 2], z = F[i * 2 + 1], q = near(x, z, 12, 0, ok), e = wheels ? 0.9 : 0.5; if (!q || !q.s.fp) continue; const c = cos(q.th), n = sin(q.th), d = (x - q.x) * c - (z - q.z) * n, r = max(q.s.fp[q.i], q.s.fp[q.i + 1]) / 4 - e, l = e - max(q.s.fm[q.i], q.s.fm[q.i + 1]) / 4, t = l > r ? (l + r) / 2 : clamp(d, l, r); if (t !== d) { F[i * 2] += c * (t - d); F[i * 2 + 1] -= n * (t - d); } }
       const e_ = F.length, gap = hypot(b.x - bx, b.z - bz); if (gap < 90) F.push(bx, bz);
    const R_ = new Float32Array(F); let len = 0; for (let i = 2; i < F.length; i += 2) len += hypot(F[i] - F[i - 2], F[i + 1] - F[i - 1]); R_.len = len; R_.gap = gap < 90 ? 0 : gap; return R_;
  }
  S.cells = grid; return { S, at, near, way };
}

export function createWays({ S, at, near }, { roam, world, crash, street, camera }) {
  const away = { on: false, lo: 0, hi: 0 }, X = new Float32Array(N), Z = new Float32Array(N), H = new Float32Array(N), GG = new Float32Array(N), FP = new Float32Array(N), FM = new Float32Array(N), Q = new Int32Array(N), HS = new Float32Array(N), GS = new Float32Array(N), PS = new Float32Array(N), MS = new Float32Array(N), BUSY = new Float32Array(N), free2 = new Float32Array(N * 2).fill(16), open3 = Array(N).fill('3');
  // ---- where a street goes on: straight ahead by preference, and rather along the bigger one; never into a dead end while there is another way
  const shut = (k, j) => { const s = S[k]; return !!s.fp && s.fp[j] + s.fm[j] < 9; };      // (no traffic between walls less than 2.2 m apart)
  const deadC = new Map(); function dead(k, i, dir, deep = 0) { const key = k * 4096 * 2 + i * 2 + (dir > 0 ? 1 : 0); let v = deadC.get(key); if (v !== undefined) return v; const s = S[k]; v = true; for (let j = i + dir; j >= 0 && j < s.n; j += dir) { if (shut(k, j)) break; const n = s.node[j]; if (n < 0) continue; const l = at[n]; for (let q = 0; q < l.length && v; q += 2) if (l[q] !== k && !S[l[q]].kind) v = deep < 2 ? out(l[q], l[q + 1], deep + 1) : false; if (!v) break; } deadC.set(key, v); return v; }
  const out = (k, i, deep) => dead(k, i, 1, deep) && dead(k, i, -1, deep);
  function step(w) {      // the next corner on the way
    let s = S[w.k], j = w.i + w.dir; const here = s.node[w.i], ends = j < 0 || j >= s.n || (shut(w.k, j) && !shut(w.k, w.i)), stuck = !ends && here >= 0 && dead(w.k, w.i, w.dir); if (here >= 0 && (ends || stuck) || ends) {
      const a = w.th; let best = null, bc = stuck ? 3 : 1e9; const l = here >= 0 ? at[here] : []; for (let q = 0; q < l.length; q += 2) for (const sg of [1, -1]) { const k = l[q], i = l[q + 1], t = S[k], e = i + sg; if ((k === w.k && (stuck || i === w.i)) || e < 0 || e >= t.n || t.kind === 1 || shut(k, e)) continue; const b = atan2(t.X[e] - t.X[i], t.Z[e] - t.Z[i]), turn = abs(wrap(b - a)); if (turn > 2.35) continue; const c = turn + max(0, s.r - t.r) * 0.35 + (t.kind ? 1.4 : 0) + (w.seen.includes(k) ? 1.8 : 0) + (dead(k, i, sg) ? 2.2 : 0) + (t.one && sg < 0 ? 0.25 : 0); if (c < bc) { bc = c; best = [k, i, sg]; } }
      if (best) { w.seen.push(w.k); if (w.seen.length > 14) w.seen.shift(); [w.k, w.i, w.dir] = best; s = S[w.k]; j = w.i + w.dir; } else if (ends) return null; }
    const px = s.X[w.i], pz = s.Z[w.i]; w.i = j; w.th = atan2(s.X[j] - px, s.Z[j] - pz); return corner(w);
  }
  function corner(w) { const s = S[w.k], i = w.i, d = w.dir > 0; return { x: s.X[i], z: s.Z[i], h: s.h, g: s.g ? s.g[i] / 2 : 0, fp: (d ? s.fp : s.fm)[i] / 4, fm: (d ? s.fm : s.fp)[i] / 4, k: w.k }; }
  // ---- points two metres apart, handed out one after the other
  const tape = (a, w) => ({ a, b: step(w), w, t: 0 });
  function next(T) { T.t += DS; while (T.b) { const l = hypot(T.b.x - T.a.x, T.b.z - T.a.z); if (T.t <= l) { const f = T.t / l, a = T.a, b = T.b; return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, h: a.h + (b.h - a.h) * f, g: a.g + (b.g - a.g) * f, fp: min(a.fp, b.fp), fm: min(a.fm, b.fm), k: b.k }; } T.t -= l; T.a = T.b; T.b = step(T.w); } return null; }
  let F = null, B = null; const flip = (p) => { if (p) { const t = p.fp; p.fp = p.fm; p.fm = t; } return p; };      // (the way back is walked against the road: its two sides are the other way round)
  const put = (k, q) => { const a = mod(k, N); if (!q) { X[a] = Z[a] = FAR; H[a] = 2.5; GG[a] = FP[a] = FM[a] = 0; Q[a] = -1; return; } X[a] = q.x; Z[a] = q.z; H[a] = q.h; GG[a] = q.g; FP[a] = q.fp; FM[a] = q.fm; Q[a] = q.k; };
  // corners rounded off, widths flowing into each other, then written into the road the game knows
  function lay(k, from) {
    const a = mod(k, N); if (X[a] > FAR / 2) { R[a * 3] = FAR; R[a * 3 + 1] = FAR; R[a * 3 + 2] = R[mod(from, N) * 3 + 2]; HS[a] = 2.5; GS[a] = PS[a] = MS[a] = BUSY[a] = 0; return; }
    let x = 0, z = 0, h = 0, g = 0, w = 0, fp = 99, fm = 99, r = 0; for (let o = -5; o <= 5; o++) { const q = mod(k + o, N); if (X[q] > FAR / 2) continue; const e = 6 - abs(o); x += X[q] * e; z += Z[q] * e; h += H[q] * e; g += GG[q] * e; w += e; if (abs(o) < 3) { fp = min(fp, FP[q]); fm = min(fm, FM[q]); } r = max(r, S[Q[q]].r); }
    R[a * 3] = x / w; R[a * 3 + 1] = z / w; HS[a] = h / w; GS[a] = g / w; PS[a] = fp; MS[a] = fm; const built = (fp < 15.5) + (fm < 15.5); BUSY[a] = r >= 2 ? 0.16 + 0.32 * built : 0.08 + 0.20 * built; free2[a * 2] = max(fm, 3); free2[a * 2 + 1] = max(fp, 3);
  }
  function aim(k, from) { const a = mod(k, N), p = mod(k - 1, N), q = mod(k + 1, N); let dx = R[q * 3] - R[p * 3], dz = R[q * 3 + 1] - R[p * 3 + 1]; const f = R[mod(from, N) * 3 + 2]; if (abs(dx) > 50 || abs(dz) > 50 || hypot(dx, dz) < 0.05) { R[a * 3 + 2] = f; return; } R[a * 3 + 2] = f + wrap(atan2(dx, dz) - f); }
  // the end of the laid piece has moved: go on from the street that lies there
  function again(k, dir) { const a = mod(k, N), none = { a: null, b: null, w: null, t: 0 }; if (Q[a] < 0) return none; const th = R[mod(k - dir * 8, N) * 3 + 2] + (dir > 0 ? 0 : PI), q = near(X[a], Z[a], 24); if (!q) return none; const fwd = abs(wrap(q.th - th)) < PI / 2, w = { k: q.s.k, i: fwd ? q.i : q.i + 1, dir: fwd ? 1 : -1, th, seen: [] }; return tape({ ...corner(w), x: X[a], z: Z[a] }, w); }
  // [lo, hi) raw points; lo + 5 .. hi - 6 rounded; one less at either end turned. k: the player's own point
  function fit(k) {
    let n = 0; const to = k + AHEAD, back = k - BACK; if (!F) F = again(away.hi - 1, 1); if (!B) B = again(away.lo, -1);
    while (away.hi < to && n++ < 90) { put(away.hi++, next(F)); if (away.hi - away.lo > N - 6) { away.lo = away.hi - N + 6; B = null; } lay(away.hi - 6, away.hi - 7); aim(away.hi - 7, away.hi - 8); }
    if (B) while (away.lo > back && n++ < 90) { put(--away.lo, flip(next(B))); if (away.hi - away.lo > N - 6) { away.hi = away.lo + N - 6; F = null; } lay(away.lo + 5, away.lo + 6); aim(away.lo + 6, away.lo + 7); }
  }

  // ---- where on the road: lanes and footpaths as wide as the street is there
  const idx = (s) => mod(floor(s / DS), N);
  function lane(c) { const a = idx(c.s), h = HS[a], g = GS[a]; if (g > 3) return c.dir > 0 ? g / 2 + h * (c.lane === 1 ? 0.45 : -0.42) : -g / 2 - h * 0.05; if (h >= 5) return c.dir > 0 ? (c.lane === 1 ? h * 0.72 : h * 0.3) : -h * 0.4; return c.dir > 0 ? h * 0.47 : -h * 0.47; }
  function band(s, side) { const a = idx(s), e = GS[a] / 2 + HS[a], f = side > 0 ? PS[a] : MS[a], hi = min(f - 0.5, e + 3), lo = min(e + 0.35, hi - 0.5); return hi < e + 0.5 ? [max(0.4, min(e, f) - 1.25), max(0.6, min(e + 0.5, f - 0.5))] : [lo, hi]; }
  const walk = (s, side, lat) => { const [a, b] = band(s, side); return side * (a + (b - a) * lat); };

  // ---- the world's own rules, off the loop
  const was = { genPeople: world.genPeople, genStreet: world.genStreet, parkedNear: world.parkedNear, stepTraffic: world.stepTraffic }; let quietT = 0, hide = new Set();
  world.genStreet = function () { if (!away.on) return was.genStreet.call(this); }; 
  // cars stand at the edge of every street, each in its own place in the town: 10 to 30 m apart where shops and houses are. (s, d) are worked out from the road that is laid at the moment; k.X, k.Z, k.H are the place itself
  const lots = new Map(); let ids = 0; function lot(k) {
    let l = lots.get(k); if (l) return l; lots.set(k, (l = [])); const s = S[k]; if (s.kind) return l; let left = 9 + hash(k * 3.3) * 14; for (let i = 1; i < s.n; i++) { const dx = s.X[i] - s.X[i - 1], dz = s.Z[i] - s.Z[i - 1], n = hypot(dx, dz) || 1; while (left < n) {
      const u = left / n, x = s.X[i - 1] + dx * u, z = s.Z[i - 1] + dz * u, th = atan2(dx, dz), q = hash(k * 7.7 + i * 3.1 + left), sd = q < 0.5 ? 1 : -1; left += 7 + hash(k * 1.9 + i + left * 5) * (s.r >= 3 ? 24 : s.r === 2 ? 30 : s.r === 1 ? 50 : 110); if (inside(x, z)) continue; const w = min(sd < 0 ? s.fp[i] : s.fm[i], sd < 0 ? s.fp[i - 1] : s.fm[i - 1]) / 4, e = s.h + (s.g ? min(s.g[i], s.g[i - 1]) / 4 : 0); if (w > 15.4 && hash(k + i * 9.1) > 0.14) continue; const d = w > e + 2.5 ? e + 1.15 : s.h >= 4 && w > e + 0.4 ? e - 0.95 : 0; if (!d) continue;
      let busy = false; for (let j = 0; j < s.n; j++) if (s.node[j] >= 0 && hypot(s.X[j] - x, s.Z[j] - z) < 13) busy = true; if (busy) continue; const X = x - cos(th) * d * sd, Z = z + sin(th) * d * sd; if (roam.obst.pousser(X, Z, 0.9, 0, 0.35).choc) continue; l.push({ id: ++ids, X, Z, H: sd < 0 ? th : th + PI, paint: floor(q * 97) % 8, shape: floor(q * 53) % 4, s: 0, d: 0 }); } left -= n; } return l;
  }
  // (on the loop nobody parks across the mouth of a side street: the way through the town leads there)
  let mouthsL = null; const mouths = () => { if (mouthsL) return mouthsL; mouthsL = new Set(); for (const s of S) if (!s.kind) for (let i = 1; i < s.n; i++) { const n = Math.ceil(hypot(s.X[i] - s.X[i - 1], s.Z[i] - s.Z[i - 1]) / 2) || 1; for (let q = 0; q < n; q++) { const x = s.X[i - 1] + (s.X[i] - s.X[i - 1]) * q / n, z = s.Z[i - 1] + (s.Z[i] - s.Z[i - 1]) * q / n; if (!inside(x, z)) continue; const [e, k] = loopAt(x, z); if (e > 5 && e < 10.5 && (CORE.route[k * 3] - x) * cos(CORE.route[k * 3 + 2]) - (CORE.route[k * 3 + 1] - z) * sin(CORE.route[k * 3 + 2]) > 0) for (let m = -2; m <= 2; m++) mouthsL.add(floor(mod(k * DS + m * 3, L) / 3)); } } return mouthsL; };
  world.parkedNear = function (o) {
    if (!away.on) { was.parkedNear.call(this, o); let n = 0; for (const c of o) if (!mouths().has(floor(mod(c.s, L) / 3))) o[n++] = c; o.length = n; return o; } o.length = 0; const j = roam.mode === 'auto' ? roam.auto : roam.mode === 'moto' ? roam.moto : roam.j, near_ = new Set(); for (let u = floor((j.x - 190) / 32); u <= (j.x + 190) / 32; u++) for (let v = floor((j.z - 190) / 32); v <= (j.z + 190) / 32; v++) { const l = S.cells.get(u * 4096 + v); if (l) for (let q = 0; q < l.length; q += 2) near_.add(l[q]); }
    for (const k of near_) for (const c of lot(k)) { if (c.gone || abs(c.X - j.x) > 190 || abs(c.Z - j.z) > 190) continue; const q = roam.gun.proche(c.X, c.Z, roam.indice); c.s = 1e9 + c.id * 50; c.d = q.d; const a = mod(q.i, N); if (hypot(R[a * 3] - c.X, R[a * 3 + 1] - c.Z) < 16 && Q[a] >= 0) { const s = roam.recaler(q.s); if (abs(s - this.p.s) < 400) { if (this.crash && this.crash.parkedGone.has(round((s - 3.3) / 6.6))) { c.gone = true; continue; } c.s = s; } } c.flip = abs(wrap(c.H - q.th)) < PI / 2; o.push(c); } return o;
  };
  if (crash) { const kin = crash.kinOfParked, body = crash.bodyOfParked; crash.kinOfParked = function (p) { const k = kin.call(this, p); if (p.flip) { k.yaw = 0; k.R[0] = k.R[8] = 1; } return k; }; crash.bodyOfParked = function (p) { const b = body.call(this, p); if (p.id) { p.gone = true; b.tint_ = p.id; if (p.flip) setUpright(b, 0); } return b; }; }

  const seen = (x, z, r) => { const c = camera.position, e = camera.matrixWorld.elements, dx = x - c.x, dz = z - c.z, d = hypot(dx, dz); return d < r && (-e[8] * dx - e[10] * dz) > d * 0.35; }, A = {}, pos = (s, d) => { world.road.at(s, A); return [A.x + cos(A.th) * d, A.z - sin(A.th) * d, A.th]; };
  world.genPeople = function (time) {
    if (!away.on) return was.genPeople.call(this, time); this.pietons.length = 0; this._tGen = time; this.tTrafic = 0; const s0 = this.p.s - 118, s1 = this.p.s + 180, first = quietT > 0, keep = first ? null : hide;
    for (let i = 0; i < 760; i++) { const sp = (0.8 + hash(i * 3.1) * 0.6) * (hash(i * 5.7) < 0.5 ? 1 : -1) * (hash(i * 7.3) < 0.05 ? 2.4 : 1), u = mod(hash(i * 1.7) * L + sp * time, L), g = floor((s0 - u) / L) + 1, s = u + g * L; if (s > s1) continue; const b = BUSY[idx(s)]; if (hash(i * 9.1) > b * 1.25) continue; const side = hash(i * 11.3) < 0.5 ? -1 : 1, lat = hash(i * 13.7), seed = hash(i * 17.9), k = 4e5 + (mod(g, 64) * 1024 + i) * 4, d = walk(s, side, lat); if (first) { const [x, z] = pos(s, d); if (seen(x, z, 48)) hide.add(k); } else if (keep.has(k)) { const [x, z] = pos(s, d); if (seen(x, z, 60)) continue; keep.delete(k); } if (hide.has(k)) continue;
      const add = (o, d2, h2, se) => { const n = this.pietons.length; this.addPieton(k + o, s + o * 0.28, d2, 0.02, h2, se, sp); const e = this.pietons[n]; if (e && e.k === k + o) { e.side = side; e.lt = o === 1 ? clamp(lat + 0.4, 0, 1) : lat; } }; add(0, d, 1.52 + hash(i * 19.3) * 0.34, seed); if (seed > 0.66) add(1, walk(s, side, clamp(lat + 0.4, 0, 1)), 1.5 + seed * 0.3, seed * 0.77 + 0.11); if (seed > 0.9) add(2, d, 1.15 + seed * 0.2, seed * 0.53 + 0.2); }
    // now and then somebody crosses
    for (let m = Math.ceil(s0 / 90); m * 90 <= s1; m++) { const sm = m * 90 + (hash(m * 7) - 0.5) * 40, a = idx(sm); if (hash(m * 13) > BUSY[a] * 1.1) continue; const w = GS[a] / 2 + HS[a] + 1.2, n = 1 + floor(hash(m * 3) * 2.4); if (w > min(PS[a], MS[a])) continue; for (let i = 0; i < n; i++) { const sens = hash(m * 5) < 0.5 ? 1 : -1, sd = hash(m * 17 + i), T = 40 + hash(m * 11) * 30, u = mod(time * 1.15 + sd * 2.5 + hash(m) * T, T) - w - 1.5; if (abs(u) > w) continue; const k = 95e4 + mod(m, 3000) * 8 + i, n0 = this.pietons.length, [x, z] = pos(sm + i * 0.9, sens * u); if (first && seen(x, z, 48)) continue; this.addPieton(k, sm + i * 0.9, sens * u, 0.02, 1.52 + sd * 0.32, sd, 0); const e = this.pietons[n0]; if (e && e.k === k) { e.lat = 1.15 * sens; e.d0 = sens * u; } } }
  };
  // Vehicles come in at the two ends of what can be seen, as many as such a street has; the world drives them. (Two marks, a million metres to the side, tell it that there are enough of them)
  const SMALL = ['moto', 'auto', 'moto', 'moto', 'nano', 'moto', 'auto', 'maruti'], BIG = ['moto', 'auto', 'moto', 'nano', 'moto', 'moderne', 'maruti', 'moto', 'auto', 'bus', 'moto', 'moderne', 'auto', 'moto', 'tracteur', 'ambassador', 'moto', 'maruti'], marks = [1, -1].map((dir) => ({ s: 0, d: 1e6, lane: 9, v: 0, cur: 0, dir, paint: 0, shape: 0, wheel: 0, _g: 'moto', mark: 1 })), due = [0.3, 0.6], rnd = Math.random;
  const space = (a) => { if (Q[a] < 0) return 1e9; const r = S[Q[a]].r, town = 0.62 + BUSY[a] * 0.8; return (r >= 3 ? 40 : r === 2 ? 58 : r === 1 ? 115 : 260) / town; }, pace = (a) => { const r = Q[a] < 0 ? 0 : S[Q[a]].r; return r >= 3 ? 9.5 : r === 2 ? 8 : r === 1 ? 6.6 : 4.8; };
  function enter(s, dir, blind = 0) {
    const a = idx(s); if (Q[a] < 0) return; const r = S[Q[a]].r, wide = GS[a] > 3 || HS[a] >= 5; for (const c of world.traffic) if (c.dir === dir && abs(c.s - s) < 11) return; const [x, z] = pos(s, 0); if (blind && seen(x, z, blind)) return; const v = pace(a) * (0.8 + rnd() * 0.45), lane_ = dir < 0 ? -1 : wide && rnd() < 0.45 ? 1 : 0, L_ = r >= 3 ? BIG : SMALL;
    const c = { s, d: 0, lane: lane_, v, cur: v, dir, paint: floor(rnd() * 8), shape: floor(rnd() * 4), wheel: 0, _g: L_[floor(rnd() * L_.length)] }; c.d = lane(c); world.traffic.push(c);
  }
  const fill = (p, blind) => { for (const dir of [1, -1]) for (let s = p - (dir > 0 ? 130 : 50), a; s < p + 420; s += (a = space(idx(s)) * (0.45 + rnd() * 1.1)) > 400 ? 40 : a) if (space(idx(s)) < 400 || rnd() < 0.2) enter(s, dir, blind); };
  world.stepTraffic = function (dt) {
    if (!away.on) return was.stepTraffic.call(this, dt); const T = this.traffic, p = this.p, vp = clamp((p.s - (away.ps ?? p.s)) / max(dt, 1e-3), -45, 45); away.ps = p.s; marks.forEach((m) => { m.s = p.s + 1445; m.cur = 0; if (!T.includes(m)) T.push(m); }); was.stepTraffic.call(this, dt);
    { const e = idx(p.s + 420), b = idx(p.s - 145), v = pace(e), w = pace(b); if ((due[0] -= max(0, v + vp) * dt / space(e)) < 0) { due[0] = 0.4 + rnd() * 1.2; enter(p.s + 420, -1); } if ((due[1] -= (w > vp ? (w - vp) / space(b) : (vp - v) / space(e)) * dt) < 0) { due[1] = 0.4 + rnd() * 1.2; enter(w > vp ? p.s - 140 : p.s + 420, 1, 100); } }
    for (let i = T.length - 1; i >= 0; i--) { const c = T[i]; if (c._ev || c.mark || c.body) continue; if (c.s > p.s + 520 || Q[idx(c.s)] < 0) { T.splice(i, 1); continue; } const a = idx(c.s), narrow = GS[a] <= 3 && HS[a] < 5; if (narrow && c.lane === 1) c.lane = 0; const top = pace(a) * 1.35; if (c.v > top) c.v = top; const d = lane(c); { const w = (1.6 + c.cur * 0.4) * dt; c.d += clamp(d - c.d, -w, w); } }
  };

  // ---- between the loop and the town
  let jumped = false;
  let kp = 0; const carry = () => { const l = []; if (roam.actif) for (const c of world.traffic) if (!c.body && !c._ev) { const [x, z, th] = pos(c.s, c.d); if (hypot(x - roam.j.x, z - roam.j.z) < 130) l.push([c, x, z, th + (c.dir < 0 ? PI : 0)]); } return l; };
  function settle(list, me) {
    world.traffic.length = 0; if (crash) { crash.bodies.length = 0; if (crash.parkedGone) crash.parkedGone.clear(); } world.ragdolls.length = 0; world.pietons.length = 0; hide = new Set(); quietT = jumped ? 0 : 0.6; const q = roam.gun.proche(me.x, me.z, roam.indice); roam.indice = q.i; roam.sCourant = q.s + L * 4; roam.ou = q; world.p.s = roam.sCourant; world.builtS = -1e9; world.builtT = -1e9;
    for (const [c, x, z, th] of list) { const p = roam.gun.proche(x, z, roam.indice), s = roam.recaler(p.s), o = wrap(th - p.th); if (abs(p.d) > 9 || hypot(R[p.i * 3] - x, R[p.i * 3 + 1] - z) > 12) continue; if (abs(o) > 0.7 && abs(o) < 2.4) continue; c.s = s; c.d = p.d; c.dir = abs(o) < 1 ? 1 : -1; c.lane = c.dir > 0 ? (c.lane < 0 ? 0 : c.lane) : -1; world.traffic.push(c); }
    away.ps = roam.sCourant; if (away.on) fill(roam.sCourant, jumped ? 0 : 130);
    roam.garees = world.parkedNear(roam.garees || []); if (crash) crash.parkS = -1e9; if (street && street.leave) street.leave(away.on);
  }
  function home(me) { const list = carry(); for (let i = 0; i < R.length; i++) R[i] = CORE.route[i]; MAP.open = CORE.open; MAP.free = CORE.free; MAP.turn = CORE.turn; CORE.junctions.forEach((j, i) => { for (let q = 0; q < 3; q++) MAP.junctions[i][q] = j[q]; }); MAP.streets = CORE.streets; MAP.away = away.on = false; MAP.band = null; world.traffic.length = 0; roam.indice = loopAt(me.x, me.z)[1]; settle(list, me); }
  function lead(me, q) {
    const list = carry(), fwd = abs(wrap(q.th - me.th)) < PI / 2, w = { k: q.s.k, i: fwd ? q.i : q.i + 1, dir: fwd ? 1 : -1, th: q.th + (fwd ? 0 : PI), seen: [] }, v = { k: q.s.k, i: fwd ? q.i + 1 : q.i, dir: -w.dir, th: w.th + PI, seen: [] }, c = { ...corner(w), x: q.x, z: q.z }, kp = 100;
    F = tape(c, w); B = tape(flip({ ...c }), v); MAP.open = open3; MAP.free = free2; MAP.turn = 0; MAP.away = away.on = true; MAP.band = band; MAP.junctions.forEach((J, i) => { J[0] = (i + 0.5) * 1e-3; J[1] = J[2] = 0; }); MAP.streets = [[1e9, '', q.s.name]];
    put(kp, c); for (let k = kp + 1; k < kp + AHEAD; k++) put(k, next(F)); for (let k = kp - 1; k >= kp - BACK; k--) put(k, flip(next(B))); away.hi = kp + AHEAD; away.lo = kp - BACK; R[mod(kp - 1, N) * 3 + 2] = w.th;
    for (let k = away.lo + 5; k < away.hi - 5; k++) lay(k, k - 1); for (let k = kp; k < away.hi - 6; k++) aim(k, k - 1); for (let k = kp - 1; k >= away.lo + 6; k--) aim(k, k + 1); roam.indice = mod(kp, N); settle(list, me);
  }
  const inside = (x, z) => x > CORE.bounds[0] + 8 && x < CORE.bounds[1] - 8 && z > CORE.bounds[2] + 8 && z < CORE.bounds[3] - 8 && !hood(x, z); let last = null, T = 0, wait = 0;
  // who goes down wakes up at the nearest hospital, who is taken along gets out at the nearest police station: the places of the town map
  const H0 = MAP.lm.hospital.slice(), P0 = MAP.lm.police.slice(), door = (n, x, z) => { const q = near(x, z, 90, 1) || near(x, z, 90); if (!q) return null; const a = atan2(x - q.x, z - q.z), w = q.s.h + (q.s.g ? q.s.g[q.i] / 4 : 0) + 0.9, X = q.x + sin(a) * w, Z = q.z + cos(a) * w; return { n, x: X, z: Z, lm: [X - sin(a + PI) * 13, Z - cos(a + PI) * 13, a + PI] }; }; let beds = null, cells = null;
  function care(me) {
    const P = window.__metro && window.__metro.index.places; if (!P) return; if (!beds) { beds = [{ n: 'District Hospital', x: H0[0], z: H0[1], lm: H0 }]; cells = [{ n: 'City Police', x: P0[0], z: P0[1], lm: P0 }]; for (const [n, g, x, z] of P) { if (hypot(x, z) < 900 && loopAt(x, z)[0] < 160) continue; if (g === 'hospital' && /hospital|critical|critic/i.test(n) && !/eye|child|\bbal\b|\bent\b|foot|insur|lab|matern|gyn|diabet|deadd/i.test(n)) { const d = door(n, x, z); if (d) beds.push(d); } if (/police/i.test(n) && !/mitra|ground|motor/i.test(n)) { const d = door(n, x, z); if (d) cells.push(d); } } }
    const pick = (L) => L.reduce((a, b) => (hypot(b.x - me.x, b.z - me.z) < hypot(a.x - me.x, a.z - me.z) ? b : a)); M.bed = pick(beds); M.cell = pick(cells); for (const [k, v] of [['hospital', M.bed.lm], ['police', M.cell.lm]]) for (let i = 0; i < 3; i++) MAP.lm[k][i] = v[i];
    // (the words on the screen name the place one really wakes up at)
    const g = roam.message && roam.gros && roam.gros.querySelector('span'); if (g && away.on && !roam.message.named) { roam.message.named = true; g.textContent = roam.message.type === 'busted' ? `BUSTED · ${M.cell.n}` : `WASTED · ${M.bed.n}`; }
  }
  let back = 0; const M = {
    away, near, S, at, lane, band, CORE, here: '', where: null, home, idx, HS, GS, Q, stats: () => ({ lo: away.lo, hi: away.hi, on: away.on, s: round(roam.sCourant), d: roam.ou && +roam.ou.d.toFixed(1), cars: world.traffic.length, people: world.pietons.length, street: Q[idx(roam.sCourant)], name: M.here }),
    step(dt, force = false) {
      quietT -= dt; if (!roam.actif || !roam.j) return; const v = roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : roam.mode === 'tank' && roam.forces && roam.forces.tank ? roam.forces.tank : roam.j, me = { x: v.x, z: v.z, th: v.th }, jump = !last || hypot(me.x - last.x, me.z - last.z) > 40; last = me; jumped = jump;
      if (away.on) { fit(round(roam.sCourant / DS) - 4 * N); const now = (world._tGen || 0) + (world.tTrafic || 0); for (const e of world.pietons) if (e.side && e.d00 !== undefined) e.d00 = walk(e.s + e.vel * (now - e.t0), e.side, e.lt); }
      wait -= dt; if ((T -= dt) > 0 && !jump && !force) return; T = 0.35; const [dl] = loopAt(me.x, me.z), q = near(me.x, me.z, 60), eL = max(0, dl - 7.6), eS = q ? q.d : 1e9, core = inside(me.x, me.z), ground = hypot(me.x, me.z) < 85; M.where = q; care(me); if (q) { M.here = q.s.name; if (away.on) MAP.streets[0][2] = q.s.name; }
      const loop = core && (eL <= 3 || ground || (away.on ? eL + 6 < eS : !(eS + 6 < eL && eL > 8))); if (loop && !away.on && !jump) return;
      if (!jump && !force && (wait > 0 || (crash && crash.bodies.some((b) => abs(b.s - roam.sCourant) < 55)) || world.ragdolls.some((r) => abs(r.s - roam.sCourant) < 40))) return;
      if (loop) { if (away.on) { wait = 1.5; home(me); } return; } if (!q) return; if (!away.on) { wait = 1.5; lead(me, q); return; }
      // on another street than the one that was laid, or driving back along it: lay it anew
      const o = roam.ou, a = mod(o.i, N), dist = hypot(R[a * 3] - me.x, R[a * 3 + 1] - me.z), w = GS[a] / 2 + HS[a]; back = roam.mode !== 'pied' && abs(v.v || 0) > 4 && abs(wrap(me.th + (v.v < 0 ? PI : 0) - o.th)) > 2.3 && dist < w + 3 ? back + 0.35 : 0;
      if (jump || back > 2 || (dist > w + 6 && q.off < dist - 5)) { wait = 1.2; back = 0; lead(me, q); }
    },
  };
  return M;
}

// ---- who waves a rickshaw down somewhere in the town, and where they want to go: a chowk, a neighbourhood, a known place, always at the edge of a street
export function fares(st, W, names) {
  let list = null; const all = () => { const n = names(); if (!n) return []; if (!list) { list = []; const put = (t, x, z, big) => { const q = st.near(x, z, 90, 1); if (q && !list.some((o) => hypot(o.x - q.x, o.z - q.z) < 120)) list.push({ n: t, x: q.x, z: q.z, big }); }; for (const [t, x, z] of n.names.chowks) put(t, x, z, 1); for (const p of n.places) if (['hospital', 'school', 'temple', 'rail', 'hall', 'gov'].includes(p[1]) && p[0].length < 30) put(p[0], p[2], p[3], 0); for (const [t, x, z] of n.names.areas) put(t, x, z, 1); } return list; };
  return { get list() { return all(); },
    curb(s, dir) { for (let k = 0; k < 12; k++) { const q = s + dir * (45 + Math.random() * 90), side = Math.random() < 0.5 ? 1 : -1; if (W.Q[W.idx(q)] < 0) continue; const [a, b] = W.band(q, side); if (b - a > 0.5) return [q, side, a + 0.35]; } return null; },
    goal(me, cab) { const lo = cab ? 380 : 240, hi = cab ? 2200 : 1400, L_ = []; for (const p of all()) { const d = hypot(p.x - me.x, p.z - me.z); if (d > lo && d < hi) L_.push([p, d]); } if (!L_.length) return null; const [p, d] = L_[floor(Math.random() * L_.length)]; return { ...p, d }; } };
}
