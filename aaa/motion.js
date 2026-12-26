// Getting about, looked up instead of blended: a library of recorded starts, stops, turns, walks, jogs, sprints and steps back (blender/locomotion.py).
// About eight times a second the moment is searched that best continues what the feet and hips do now and goes where the person is about to go.
// Running is not looked up: jog, run and sprint are one stride each, cut to the same foot, and the speed mixes them (one style from the first step to the full sprint).
// Everything is measured in leg lengths, in the frame of the person: x to the left, z ahead. Each recording also exists mirrored.
const NQ = 22, S = 101, H = 0, Q = 3, V = 91, W = 93, F = 94, C = 100, NF = 27, T = [0.2, 0.4, 0.7], SWAP = Array.from({ length: NQ }, (_, i) => (i < 6 ? i : i < 10 ? i + 4 : i < 14 ? i - 4 : i < 18 ? i + 4 : i - 4));
export const TIMES = T;
export function createMotion(buf, meta) {
  const N = meta.frames, D = new Int16Array(buf), A = new Float32Array(N * S), K = meta.clips, fps = meta.fps, scale = (j) => (j < Q ? 8192 : j < V ? meta.q || 32767 : j < F ? 2048 : j < C ? 8192 : 1);
  for (let j = 0; j < S; j++) { const k = 1 / scale(j); for (const c of K) { let a = 0; for (let i = c.o; i < c.o + c.n; i++) { a = (a + D[j * N + i]) << 16 >> 16; A[i * S + j] = a * k; } } }
  for (let i = 0; i < N; i++) for (let b = 0; b < NQ; b++) { const o = i * S + Q + b * 4, l = 1 / Math.hypot(A[o], A[o + 1], A[o + 2], A[o + 3]); for (let x = 0; x < 4; x++) A[o + x] *= l; }
  const clipOf = new Uint16Array(N); K.forEach((c, i) => clipOf.fill(i, c.o, c.o + c.n));
  // ---- what is compared: where the feet are and how they move, how the hips move, the way ahead
  const X = new Float32Array(N * 2 * NF), ok = new Uint8Array(N), lean = new Float32Array(N).fill(1), mean = new Float32Array(NF), inv = new Float32Array(NF);
  const next = (c, i, k) => (c.loop ? c.o + (((i - c.o + k) % c.n) + c.n) % c.n : Math.min(c.o + c.n - 1, Math.max(c.o, i + k)));
  for (const c of K) for (let i = c.o; i < c.o + c.n; i++) {
    const p = i * NF, a = i * S, i0 = next(c, i, -1), i1 = next(c, i, 1), span = c.loop ? 2 : i1 - i0, vx = A[a + V], vz = A[a + V + 1], w = A[a + W];
    for (let f = 0; f < 2; f++) { const o = a + F + f * 3, d = (x) => (A[i1 * S + F + f * 3 + x] - A[i0 * S + F + f * 3 + x]) * fps / span; for (let x = 0; x < 3; x++) X[p + f * 3 + x] = A[o + x]; X[p + 6 + f * 3] = d(0) + vx + w * A[o + 2]; X[p + 7 + f * 3] = d(1); X[p + 8 + f * 3] = d(2) + vz - w * A[o]; }
    X[p + 12] = vx; X[p + 13] = (A[i1 * S + 1] - A[i0 * S + 1]) * fps / span; X[p + 14] = vz;
    let x = 0, z = 0, y = 0, j = i, k = 0; for (let t = 0; t < T.length; t++) { for (const e = Math.round(T[t] * fps); k < e; k++) { const o = j * S, last = !c.loop && j >= c.o + c.n - 1, cs = Math.cos(y), sn = Math.sin(y); x += (cs * A[o + V] + sn * A[o + V + 1]) / fps; z += (-sn * A[o + V] + cs * A[o + V + 1]) / fps; if (!last) y += A[o + W] / fps; j = next(c, j, 1); } X[p + 15 + t * 2] = x; X[p + 16 + t * 2] = z; X[p + 21 + t * 2] = Math.sin(y); X[p + 22 + t * 2] = Math.cos(y); }
    if (c.loop) lean[i] = 0.72; ok[i] = c.act ? 0 : c.loop || i < c.o + c.n - Math.round(0.36 * fps) ? 1 : 0;
  }
  // the mirror image: left and right change places
  for (let i = 0; i < N; i++) { const a = i * NF, b = (N + i) * NF; for (const [f, g] of [[0, 3], [3, 0], [6, 9], [9, 6]]) { X[b + f] = -X[a + g]; X[b + f + 1] = X[a + g + 1]; X[b + f + 2] = X[a + g + 2]; } for (let x = 12; x < NF; x++) X[b + x] = X[a + x]; for (const x of [12, 15, 17, 19, 21, 23, 25]) X[b + x] *= -1; }
  { const groups = [[0, 3, .8], [3, 6, .8], [6, 9, 1], [9, 12, 1], [12, 15, 1.5], [15, 21, 1.5], [21, 27, 1.35]]; for (const [a, b, g] of groups) { let s = 0; for (let x = a; x < b; x++) { let m = 0, q = 0, c = 0; for (let i = 0; i < 2 * N; i++) if (ok[i % N]) { m += X[i * NF + x]; c++; } m /= c; for (let i = 0; i < 2 * N; i++) if (ok[i % N]) q += (X[i * NF + x] - m) ** 2; mean[x] = m; s += Math.sqrt(q / c); } s /= b - a; for (let x = a; x < b; x++) inv[x] = g / s; } for (let i = 0; i < 2 * N; i++) for (let x = 0; x < NF; x++) X[i * NF + x] = (X[i * NF + x] - mean[x]) * inv[x]; }
  const q = new Float32Array(NF);
  function cost(i, best) { const o = i * NF; let e = 0; for (let x = 12; x < NF; x++) { const d = X[o + x] - q[x]; e += d * d; } if (e >= best) return e; for (let x = 0; x < 12; x++) { const d = X[o + x] - q[x]; e += d * d; } return e; }
  const STAND = K.find((c) => c.k === 'run_start').o, FAM = ['jog', 'run', 'sprint'].map((k) => K.find((c) => c.k === k)), M0 = FAM[0].n, wide = FAM.map((c) => A[c.o * S + V + 1] * c.dur), pace = FAM.map((c) => A[c.o * S + V + 1]); FAM.forEach((c, i) => { c.fam = i; });
  const G = { a: 0, b: 0, k: 0, fps: 0, warp: 1 };
  // how a person runs at speed v (leg lengths a second): which two strides are mixed, how many frames pass in a second, how much longer or shorter than recorded the step is
  function stride(v) { const i = v < pace[1] ? 0 : 1, k = Math.min(1, Math.max(0, (v - pace[i]) / (pace[i + 1] - pace[i]))), l = wide[i] * (1 - k) + wide[i + 1] * k, w = v < pace[0] ? Math.max(0.72, 0.5 + 0.5 * v / pace[0]) : v > pace[2] ? Math.min(1.25, 1 + 0.6 * (v / pace[2] - 1)) : 1; G.a = i; G.b = i + 1; G.k = k; G.warp = w; G.fps = M0 * v / (l * w); return G; }
  const fam = (m) => K[clipOf[Math.min(N - 1, Math.floor(m.u))]].fam !== undefined, TMP = new Float32Array(NQ * 4), TH = [0, 0, 0];
  function run(m, dt, v) { const c = K[clipOf[Math.min(N - 1, Math.floor(m.u))]], g = stride(v); m.u = c.o + (((m.u - c.o + dt * g.fps) % c.n) + c.n) % c.n; m.v = v; return g; }
  /* m: the person's place in the library { u (frame, with fraction), m (mirrored) }. vel: [x, z] now. way: for each time ahead x, z, turn (radians) */
  function search(m, vel, way, force, only) {
    const cur = Math.min(N - 1, Math.floor(m.u)) + (m.m ? N : 0), o = cur * NF; for (let x = 0; x < 12; x++) q[x] = X[o + x]; q[13] = X[o + 13]; const put = (x, v) => { q[x] = (v - mean[x]) * inv[x]; }; put(12, vel[0]); put(14, vel[1]); for (let t = 0; t < T.length; t++) { put(15 + t * 2, way[t * 3]); put(16 + t * 2, way[t * 3 + 1]); put(21 + t * 2, Math.sin(way[t * 3 + 2])); put(22 + t * 2, Math.cos(way[t * 3 + 2])); }
    let best = 1e9, at = -1; const here = force ? 1e9 : cost(cur, 1e9) * lean[cur % N]; for (let k = 0; k < 2; k++) for (let i = 0, j = k * N; i < N; i++, j++) { if (!ok[i] || (only && !only(K[clipOf[i]]))) continue; const e = cost(j, best / lean[i]) * lean[i]; if (e < best) { best = e; at = j; } }
    m.cost = here; if (at < 0 || best > here * 0.86 - 0.12) return false; const i = at % N, mi = at >= N, c = clipOf[i]; if (!force && mi === !!m.m && c === clipOf[cur % N] && Math.abs(i - m.u) < 4) return false; m.u = i; m.m = mi; m.cost = best; return true;
  }
  const nl = (o, i, a, b, k) => { const d = A[a] * A[b] + A[a + 1] * A[b + 1] + A[a + 2] * A[b + 2] + A[a + 3] * A[b + 3], u = d < 0 ? -k : k, s = 1 - k, x = A[a] * s + A[b] * u, y = A[a + 1] * s + A[b + 1] * u, z = A[a + 2] * s + A[b + 2] * u, w = A[a + 3] * s + A[b + 3] * u, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; };
  // the pose at the person's place; out: { v: [x, z], w, c: [left stands, right stands] }
  function sample(m, oq, oh, out) {
    const c = K[clipOf[Math.min(N - 1, Math.floor(m.u))]]; if (c.fam === undefined || !m.v) return one(m, m.u, oq, oh, out);
    const g = stride(m.v), p = m.u - c.o, near = g.k < 0.5; one(m, FAM[near ? g.b : g.a].o + p, TMP, TH, out); one(m, FAM[near ? g.a : g.b].o + p, oq, oh, out); const w = near ? g.k : 1 - g.k;
    if (w > 0.004) { for (let o = 0; o < NQ * 4; o += 4) { const d = oq[o] * TMP[o] + oq[o + 1] * TMP[o + 1] + oq[o + 2] * TMP[o + 2] + oq[o + 3] * TMP[o + 3], u = d < 0 ? -w : w; let l = 0; for (let x = 0; x < 4; x++) { oq[o + x] = oq[o + x] * (1 - w) + TMP[o + x] * u; l += oq[o + x] ** 2; } l = 1 / Math.sqrt(l || 1); for (let x = 0; x < 4; x++) oq[o + x] *= l; } for (let x = 0; x < 3; x++) oh[x] += (TH[x] - oh[x]) * w; }
  }
  function one(m, at, oq, oh, out) {
    const i = Math.min(N - 1, Math.floor(at)), c = K[clipOf[i]], k = at - i, j = next(c, i, 1), a = i * S, b = j * S, L = (x) => A[a + x] * (1 - k) + A[b + x] * k, s = m.m ? -1 : 1; oh[0] = L(0) * s; oh[1] = L(1); oh[2] = L(2);
    for (let n = 0; n < NQ; n++) { const t = (m.m ? SWAP[n] : n) * 4; nl(oq, t, a + Q + n * 4, b + Q + n * 4, k); if (m.m) { oq[t + 1] *= -1; oq[t + 2] *= -1; } } out.v[0] = L(V) * s; out.v[1] = L(V + 1); out.w = L(W) * s; const f = A[(k < 0.5 ? a : b) + C]; out.c[0] = m.m ? f >= 2 : f % 2 === 1; out.c[1] = m.m ? f % 2 === 1 : f >= 2;
  }
  // moves on; false when the recording is over
  function advance(m, dt) { const i = Math.min(N - 1, Math.floor(m.u)), c = K[clipOf[i]]; m.u += dt * fps; if (c.loop) { while (m.u >= c.o + c.n) m.u -= c.n; return true; } if (m.u > c.o + c.n - 2) { m.u = c.o + c.n - 2; return false; } return true; }
  const acts = {}; for (const c of K) if (c.act) acts[c.k] = c;
  const feet = {}; for (const [k, t] of Object.entries(meta.feet)) feet[k] = Uint8Array.from(t, Number);
  const clip = {}; for (const c of K) clip[c.k] = c;
  return { search, sample, advance, run, fam, clip, feet, acts, fps, STAND, N, name: (m) => K[clipOf[Math.min(N - 1, Math.floor(m.u))]].k + (m.m ? '*' : ''), clips: K };
}
