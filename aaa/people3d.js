// The people of Yavatmal: sixteen characters built in Blender (blender/people.py) moved by real motion recordings (blender/motion.py).
// Every person on screen is one row of a small texture that holds the 36 bones; the graphics card bends the skin, so a whole street costs a few draws.
// Steps follow the ground really covered (no sliding feet), hands reach what they hold, bodies lean into turns, flinch under blows, fall and get up.
import { THREE, U, TOUCH, asset, bin, json, tex2D, texRaw, lit, toView } from './core.js';
import { Fn, vec3, vec4, float, int, ivec2, attribute, uv, texture, textureLoad, varying, positionLocal, positionWorld, normalLocal, normalize, cross, dot, mix, max, dFdx, dFdy, inverseSqrt, faceDirection, smoothstep, pow, cameraPosition, positionGeometry, mx_noise_float } from 'three/tsl';

export const PB = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'head', ...['L', 'R'].flatMap((s) => ['clav', 'arm0', 'arm1', 'fore0', 'fore1', 'hand', 'fingA', 'fingB', 'thumb'].map((b) => b + s)), ...['L', 'R'].flatMap((s) => ['thigh0', 'thigh1', 'calf', 'foot', 'ball'].map((b) => b + s)), 'tail', 'tail2'];
const AB = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'head', ...['L', 'R'].flatMap((s) => ['clav', 'arm', 'fore', 'hand'].map((b) => b + s)), ...['L', 'R'].flatMap((s) => ['thigh', 'calf', 'foot', 'ball'].map((b) => b + s))];      // the 22 bones a recording moves
const NB = PB.length, NA = AB.length, ROWS = 160, A = Object.fromEntries(AB.map((b, i) => [b, i])), PI = Object.fromEntries(PB.map((b, i) => [b, i]));
const REST = AB.map((b) => PI[{ arm: 'arm0', fore: 'fore0', thigh: 'thigh0' }[b.slice(0, -1)] ? { arm: 'arm0', fore: 'fore0', thigh: 'thigh0' }[b.slice(0, -1)] + b.slice(-1) : b]);
const PAR = AB.map((b) => { const s = b.slice(-1), k = b.slice(0, -1); return { spine1: 0, spine2: 1, spine3: 2, neck: 3, head: 4 }[b] ?? { clav: 3, arm: A['clav' + s], fore: A['arm' + s], hand: A['fore' + s], thigh: 0, calf: A['thigh' + s], foot: A['calf' + s], ball: A['foot' + s] }[k] ?? -1; });
const UPPER = new Float32Array(NA).map((_, i) => (i === 1 ? 0.35 : i === 2 ? 0.7 : (i >= 3 && i <= 5) || (i >= 6 && i <= 13) ? 1 : 0));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

// ---- small algebra on flat arrays (x y z w)
const qmul = (o, i, a, j, b, k) => { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const qrot = (o, i, q, j, x, y, z) => { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx; };
const qnlerp = (o, i, a, j, b, k, t) => { const d = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3], u = d < 0 ? -t : t, s = 1 - t; let x = a[j] * s + b[k] * u, y = a[j + 1] * s + b[k + 1] * u, z = a[j + 2] * s + b[k + 2] * u, w = a[j + 3] * s + b[k + 3] * u; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; };
const qaxis = (o, i, x, y, z, a) => { const s = Math.sin(a / 2); o[i] = x * s; o[i + 1] = y * s; o[i + 2] = z * s; o[i + 3] = Math.cos(a / 2); };
const qfrom = (o, i, a, b) => { const la = Math.hypot(a[0], a[1], a[2]) || 1, lb = Math.hypot(b[0], b[1], b[2]) || 1, x = (a[1] * b[2] - a[2] * b[1]) / (la * lb), y = (a[2] * b[0] - a[0] * b[2]) / (la * lb), z = (a[0] * b[1] - a[1] * b[0]) / (la * lb), w = 1 + (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb); if (w < 1e-5) { o[i] = 1; o[i + 1] = o[i + 2] = o[i + 3] = 0; return; } const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; };
const qbasis = (o, i, X, Y, Z) => { const t = X[0] + Y[1] + Z[2]; let x, y, z, w; if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (Y[2] - Z[1]) / s; y = (Z[0] - X[2]) / s; z = (X[1] - Y[0]) / s; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; w = (Y[2] - Z[1]) / s; x = s / 4; y = (Y[0] + X[1]) / s; z = (Z[0] + X[2]) / s; } else if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; w = (Z[0] - X[2]) / s; x = (Y[0] + X[1]) / s; y = s / 4; z = (Z[1] + Y[2]) / s; } else { const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; w = (X[1] - Y[0]) / s; x = (Z[0] + X[2]) / s; y = (Z[1] + Y[2]) / s; z = s / 4; } o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = w; };
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, unit0 = unit, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crossv = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dotv = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ---- who moves how: the recordings each look uses
const GAIT = {
  heros: { walk: 'swagger', idle: ['idle3'] }, dada: { walk: 'boss', idle: ['idle2', 'idle3'] }, police: { walk: 'walk2', idle: ['idle3', 'idle'] }, army: { walk: 'walk', idle: ['idle'] },
  civil0: { walk: 'old', idle: ['idle', 'talk'], slow: 1 }, civil1: { walk: 'walkW', idle: ['idle2', 'talk'] }, civil2: { walk: 'walk', idle: ['idle3', 'talk', 'idle'] }, civil3: { walk: 'walkShy', idle: ['idle2', 'idle'] },
  civil4: { walk: 'heavy', idle: ['talk', 'idle4'] }, civil5: { walk: 'old', idle: ['idle', 'talk'], slow: 1 }, civil6: { walk: 'walk2', idle: ['idle4', 'idle'] }, civil7: { walk: 'walk', idle: ['idle3', 'idle'] },
  footA: { walk: 'walk', idle: ['idle3'] }, footB: { walk: 'walk2', idle: ['idle3'] }, cricket: { walk: 'walk', idle: ['idle4'] },
};
const TINTS = { civil0: [0xf0ece0, 0xdfe6e2, 0xe8dcc0], civil1: [0, 0x7c1a3c, 0x16397a, 0xb4481a, 0x5a1d6b, 0xb8860f], civil2: [0, 0x9a3a30, 0x4f7a52, 0x6b5a8c, 0xb09a5c], civil3: [0, 0x1f7a78, 0xb2375a, 0x4a3c8c, 0x3c7a34, 0xc45a22], civil4: [0, 0xc9d6e2, 0xd9cfae, 0xb7c9b0], civil5: [0, 0x1f5a3c, 0x223c7a, 0x6e4a16, 0x8a2a1a], civil6: [0, 0x7a2f3a, 0x3c6b3a, 0x6b4a8c], civil7: [0, 0x1f3f6e, 0x2c2c30, 0x3c7a4a, 0xc9a227], dada: [0, 0, 0xe9dcc4] };
const ACT = { poing: { pre: 0.24, post: 0.32, tc: 0.45, full: 0 }, pied: { pre: 0.46, post: 0.5, tc: 0.5, full: 1 }, bat: { pre: 0.34, post: 0.42, tc: 0.44, full: 0 }, knife: { pre: 0.2, post: 0.28, tc: 0.42, full: 0 } };

export function createPeople(scene, first = ['heros', ...Array.from({ length: 8 }, (_, i) => 'civil' + i)]) {
  const data = new Float32Array(NB * 3 * ROWS * 4), bones = new THREE.DataTexture(data, NB * 3, ROWS, THREE.RGBAFormat, THREE.FloatType); bones.minFilter = bones.magFilter = THREE.NearestFilter; bones.generateMipmaps = false; bones.needsUpdate = true;
  const looks = {}, state = new WeakMap(), cam = new THREE.Vector3(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.6); let man = null, clips = null, rows = 0, now = 0, dt = 0.016, camera = null, gaze = null;
  const near = TOUCH ? 6 : 9, mid = TOUCH ? 22 : 34;

  // ---- files
  const ready = (async () => {
    const [m, c, b] = await Promise.all([json(asset('people/people.json')), json(asset('people/clips.json')), bin(asset('people/clips.bin'))]); man = m; clips = {}; const S = 3 + NA * 4;
    for (const [k, v] of Object.entries(c.clips)) { const s = new Int16Array(b, v.o, v.n * S), f = new Float32Array(s.length); for (let i = 0; i < v.n; i++) for (let j = 0; j < S; j++) f[i * S + j] = s[i * S + j] / (j < 3 ? 8192 : 32767); clips[k] = { ...v, f, fps: (v.loop ? v.n : v.n - 1) / v.dur }; }
    await load(first[0]); for (const n of first.slice(1)) load(n);
  })();
  // a look is fetched the first time someone wears it
  function load(n) {
    if (looks[n]) return looks[n].wait; if (!man || !man[n]) return null; const L = looks[n] = { n, ok: false, m: man[n] };
    return (L.wait = (async () => {
      const big = n === 'heros', cap = TOUCH ? (big ? 1024 : 512) : 2048, [b, c, nm, mk] = await Promise.all([bin(asset(`people/${n}.bin`)), texRaw(asset(`people/${n}_c.webp`), { srgb: true, aniso: big ? 8 : 4, ...(TOUCH ? { w: cap, h: cap } : {}) }), tex2D(asset(`people/${n}_n.webp`), { cap, aniso: 2 }), tex2D(asset(`people/${n}_m.webp`))]), m = L.m;
      L.rest = Array.from({ length: NB }, (_, i) => m.rest.slice(i * 3, i * 3 + 3)); L.J = REST.map((i) => L.rest[i]); L.leg = L.rest[PI.thigh0L][1]; L.hip = [0, L.leg, (L.rest[PI.thigh0L][2] + L.rest[PI.thigh0R][2]) / 2]; L.tip = Array.from({ length: 5 }, (_, i) => m.tips.slice(i * 3, i * 3 + 3));
      L.hand = {}; for (const [s, t] of [['L', 1], ['R', 2]]) { const h = L.rest[PI['hand' + s]], f = unit(sub(L.rest[PI['fingA' + s]], h)), th0 = sub(L.rest[PI['thumb' + s]], h), k = dotv(th0, f), th = unit([th0[0] - f[0] * k, th0[1] - f[1] * k, th0[2] - f[2] * k]); let p = crossv(f, th); if (p[1] > 0) p = p.map((x) => -x); const g = [0, 1, 2].map((i) => h[i] + (L.rest[PI['fingA' + s]][i] - h[i]) * 0.86 + p[i] * 0.028), ax = crossv(f, p); L.hand[s] = { f, th, p, g, ax }; }
      L.mat = material(c, nm, mk, m); L.lod = m.lods.map((g) => mesh(b, g, m, L.mat)); L.ok = true;
    })().catch((e) => { console.warn('person', n, e); }));
  }
  function mesh(b, g, m, mat) {
    const n = g.n, P = new Int16Array(b, g.pos, n * 4), N = new Int8Array(b, g.nrm, n * 4), T = new Uint16Array(b, g.uv, n * 2), p = new Float32Array(n * 3), q = new Float32Array(n * 3), t = new Float32Array(n * 2), geo = new THREE.InstancedBufferGeometry();
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[i * 4 + k] / 32767 * m.s[k] + m.c[k]; q[i * 3 + k] = N[i * 4 + k] / 127; } t[i * 2] = T[i * 2] / 65535; t[i * 2 + 1] = 1 - T[i * 2 + 1] / 65535; }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(q, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(t, 2)); geo.setAttribute('boneI', new THREE.BufferAttribute(new Float32Array(new Uint8Array(b, g.bi, n * 4)), 4)); geo.setAttribute('boneW', new THREE.BufferAttribute(new Float32Array(new Uint8Array(b, g.bw, n * 4)).map((x) => x / 255), 4)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(b, g.idx, g.ni), 1));
    const who = new THREE.InstancedBufferAttribute(new Float32Array(ROWS * 4), 4); who.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('who', who); geo.instanceCount = 0; const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.visible = false; scene.add(o); return { o, who, n: 0 };
  }
  function material(c, nm, mk, m) {
    const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, metalness: 0 }), who = attribute('who', 'vec4'), vN = varying(vec3(0, 1, 0), 'vManN'), vT = varying(vec3(0), 'vManT');
    mat.positionNode = Fn(() => {
      const I = attribute('boneI', 'vec4'), W = attribute('boneW', 'vec4'), r = int(who.x.add(0.5)), row = (k) => { const g = (c) => textureLoad(bones, ivec2(int(I[c].add(0.5)).mul(3).add(k), r)).mul(W[c]); return g('x').add(g('y')).add(g('z')).add(g('w')).toVar(); };
      const a = row(0), b = row(1), d = row(2), p = vec4(positionLocal, 1), n = normalLocal, q = normalize(vec3(dot(a.xyz, n), dot(b.xyz, n), dot(d.xyz, n))).toVar(); normalLocal.assign(q); vN.assign(q); vT.assign(who.yzw); return vec3(dot(a, p), dot(b, p), dot(d, p));
    })();
    const T = texture(c, uv()), M = texture(mk, uv()), nd = texture(nm, uv()).xyz.mul(2).sub(1), N = normalize(vN).mul(faceDirection), P = positionWorld, d1 = dFdx(P), d2 = dFdy(P), u1 = dFdx(uv()), u2 = dFdy(uv()), p2 = cross(d2, N), p1 = cross(N, d1), Tn = p2.mul(u1.x).add(p1.mul(u2.x)), Bn = p2.mul(u1.y).add(p1.mul(u2.y)), inv = inverseSqrt(max(max(dot(Tn, Tn), dot(Bn, Bn)), 1e-12));
    const n = normalize(Tn.mul(inv).mul(nd.x).sub(Bn.mul(inv).mul(nd.y)).add(N.mul(nd.z))).toVar(), lum = dot(T.rgb, vec3(0.2126, 0.7152, 0.0722)), dye = vT.mul(lum.div(Math.max(m.tl, 0.02))).clamp(0, 0.95), on = smoothstep(0.003, 0.004, vT.x.add(vT.y).add(vT.z)).mul(M.b);
    const hair = float(1).sub(smoothstep(0.006, 0.022, lum)), strand = mx_noise_float(vec3(positionGeometry.x.mul(150), positionGeometry.y.mul(24), positionGeometry.z.mul(150))).mul(0.5).add(0.5), col = mix(T.rgb, dye, on).add(vec3(0.020, 0.014, 0.010).mul(hair).mul(strand.mul(1.7).add(0.15))).toVar(); mat.colorNode = vec4(col.mul(float(1).sub(dot(col, vec3(0.3)).mul(0.36))), T.a); mat.alphaTest = 0.42; mat.normalNode = toView(n); mat.roughnessNode = mix(M.g, strand.mul(0.25).add(0.62), hair).sub(U.wet.mul(0.22)).clamp(0.12, 1);
    // light that passes through ears, noses and thin cloth at the edge of the body, against the sun
    const V = normalize(cameraPosition.sub(P)), rim = pow(float(1).sub(max(dot(V, n), 0)), 3.5).mul(max(dot(V.negate(), U.sunDir), 0)).mul(0.5); mat.emissiveNode = T.rgb.mul(U.sunColor).mul(rim);
    return lit(mat, M.r, n);
  }

  // ---- one frame
  function begin(d, cameraNow, look) { dt = clamp(d || 0.016, 0.001, 0.05); now += dt; rows = 0; camera = cameraNow || camera; gaze = look || null; for (const L of Object.values(looks)) if (L.lod) for (const g of L.lod) g.n = 0; if (camera) { camera.updateMatrixWorld(); cam.setFromMatrixPosition(camera.matrixWorld); pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv); } }
  function commit() { if (rows) bones.needsUpdate = true; for (const L of Object.values(looks)) if (L.lod) for (const g of L.lod) { g.o.geometry.instanceCount = g.n; g.o.visible = g.n > 0; if (g.n) g.who.needsUpdate = true; } }

  // ---- the pose being built: turns of the 22 bones in the person's own space, and joint places
  const Q = new Float32Array(NA * 4), Sq = new Float32Array(NA * 4), O = new Float32Array(NA * 3), hip = [0, 0, 0], tq = new Float32Array(16), tv = new Float32Array(9), Q2 = new Float32Array(NA * 4), h2 = [0, 0, 0], IDQ = new Float32Array([0, 0, 0, 1]);
  function sample(c, u, q, h) {      // u in frames
    const S = 3 + NA * 4, n = c.n, f = c.loop ? ((u % n) + n) % n : clamp(u, 0, n - 1), i = Math.min(Math.floor(f), n - 1), k = f - i, j = c.loop ? (i + 1) % n : Math.min(n - 1, i + 1), F = c.f, a = i * S, b = j * S; for (let x = 0; x < 3; x++) h[x] = F[a + x] * (1 - k) + F[b + x] * k; for (let x = 0; x < NA; x++) qnlerp(q, x * 4, F, a + 3 + x * 4, F, b + 3 + x * 4, k);
  }
  const mixIn = (q, h, w, mask) => { for (let x = 0; x < NA; x++) { const t = mask ? w * mask[x] : w; if (t > 0) qnlerp(Q, x * 4, Q, x * 4, q, x * 4, t); } if (!mask) for (let x = 0; x < 3; x++) hip[x] += (h[x] - hip[x]) * w; };
  const turn = (b, x, y, z, a) => { if (!a) return; qaxis(tq, 0, x, y, z, a); qmul(tq, 4, tq, 0, Q, b * 4); Q.set(tq.subarray(4, 8), b * 4); };      // in the parent's space
  function chain(L) {      // local -> world
    const J = L.J; Sq.set(Q.subarray(0, 4), 0); qrot(O, 0, Sq, 0, J[0][0] - L.hip[0], J[0][1] - L.hip[1], J[0][2] - L.hip[2]); O[0] += hip[0]; O[1] += hip[1]; O[2] += hip[2];
    for (let b = 1; b < NA; b++) { const p = PAR[b]; qmul(Sq, b * 4, Sq, p * 4, Q, b * 4); qrot(O, b * 3, Sq, p * 4, J[b][0] - J[p][0], J[b][1] - J[p][1], J[b][2] - J[p][2]); O[b * 3] += O[p * 3]; O[b * 3 + 1] += O[p * 3 + 1]; O[b * 3 + 2] += O[p * 3 + 2]; }
  }
  const rechain = (L, from, list) => { for (const b of list) { const p = PAR[b]; qrot(O, b * 3, Sq, p * 4, L.J[b][0] - L.J[p][0], L.J[b][1] - L.J[p][1], L.J[b][2] - L.J[p][2]); O[b * 3] += O[p * 3]; O[b * 3 + 1] += O[p * 3 + 1]; O[b * 3 + 2] += O[p * 3 + 2]; } };
  const at = (b) => [O[b * 3], O[b * 3 + 1], O[b * 3 + 2]];
  // two bones reach for a point; the elbow or knee bends towards `pole`; the end keeps the turn it is given (or follows)
  function reach(L, a, b, c, T, pole, w = 1, endQ = null) {
    const P0 = at(a), P1 = at(b), P2 = at(c), l1 = Math.hypot(...sub(P1, P0)), l2 = Math.hypot(...sub(P2, P1)), G = [P2[0] + (T[0] - P2[0]) * w, P2[1] + (T[1] - P2[1]) * w, P2[2] + (T[2] - P2[2]) * w], d = sub(G, P0), len = clamp(Math.hypot(...d), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998), u = unit(d), pd = pole ? pole : unit(sub(P1, P0)), k = dotv(pd, u); let v = [pd[0] - u[0] * k, pd[1] - u[1] * k, pd[2] - u[2] * k]; v = unit(v);
    const x = (l1 * l1 + len * len - l2 * l2) / (2 * len), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), E = [P0[0] + u[0] * x + v[0] * y, P0[1] + u[1] * x + v[1] * y, P0[2] + u[2] * x + v[2] * y], F = [P0[0] + u[0] * len, P0[1] + u[1] * len, P0[2] + u[2] * len];
    qfrom(tq, 0, sub(P1, P0), sub(E, P0)); qmul(tq, 4, tq, 0, Sq, a * 4); Sq.set(tq.subarray(4, 8), a * 4); qfrom(tq, 0, sub(P2, P1), sub(F, E)); qmul(tq, 4, tq, 0, Sq, b * 4); const before = Sq.slice(b * 4, b * 4 + 4); Sq.set(tq.subarray(4, 8), b * 4); O.set(E, b * 3); O.set(F, c * 3);
    if (endQ) qnlerp(Sq, c * 4, Sq, c * 4, endQ, 0, w); else { qmul(tq, 4, tq, 0, Sq, c * 4); Sq.set(tq.subarray(4, 8), c * 4); }
  }
  // a turn of the hand from where the fingers point and where the thumb points
  function handTurn(L, s, f, th) { const h = L.hand[s], k = dotv(th, f), t = unit([th[0] - f[0] * k, th[1] - f[1] * k, th[2] - f[2] * k]), F = unit(f), c = crossv(F, t), C = crossv(h.f, h.th), a = new Float32Array(4), b = new Float32Array(4), o = new Float32Array(4); qbasis(a, 0, F, t, c); qbasis(b, 0, h.f, h.th, C); b[0] *= -1; b[1] *= -1; b[2] *= -1; qmul(o, 0, a, 0, b, 0); return o; }
  // puts the palm's grip point (not the wrist) on a target
  const wrist = (L, s, q, T) => { const h = L.hand[s], r = L.rest[PI['hand' + s]], g = sub(h.g, r), o = [0, 0, 0]; qrot(o, 0, q, 0, g[0], g[1], g[2]); return [T[0] - o[0], T[1] - o[1], T[2] - o[2]]; };

  // ---- from fourteen joints (the game's own poses and its ragdolls) to the skeleton; P in the person's space
  function fromJoints(L, P, limp) {
    const j = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], h0 = j(0), h1 = j(1), s0 = j(3), s1 = j(4), H = m(h0, h1), Sh = m(s0, s1), base = (x, y) => { const X = unit(x), k = dotv(X, y), Y = unit([y[0] - X[0] * k, y[1] - X[1] * k, y[2] - X[2] * k]); return [X, Y, crossv(X, Y)]; }, J = L.J;
    const pv_ = base(sub(h1, h0), sub(j(2), H)), ch = base(sub(s1, s0), sub(Sh, j(2))); hip[0] = H[0]; hip[1] = H[1]; hip[2] = H[2]; qbasis(Sq, 0, ...pv_); qbasis(Sq, 12, ...ch); qnlerp(Sq, 4, Sq, 0, Sq, 12, 0.35); qnlerp(Sq, 8, Sq, 0, Sq, 12, 0.7);
    qfrom(tq, 0, ch[1], sub(j(5), Sh)); qmul(tq, 4, tq, 0, Sq, 12); qnlerp(Sq, 16, Sq, 12, tq, 4, 0.5); Sq.set(tq.subarray(4, 8), 20); qrot(O, 0, Sq, 0, J[0][0] - L.hip[0], J[0][1] - L.hip[1], J[0][2] - L.hip[2]); for (let x = 0; x < 3; x++) O[x] += hip[x]; rechain(L, 0, [1, 2, 3, 4, 5]);
    for (const [s, c] of [['R', 0], ['L', 1]]) {
      const cl = A['clav' + s], ar = A['arm' + s], fo = A['fore' + s], ha = A['hand' + s], th = A['thigh' + s], ca = A['calf' + s], ft = A['foot' + s], ba = A['ball' + s], aim = (b, p, rd, d) => { qrot(tv, 0, Sq, p * 4, rd[0], rd[1], rd[2]); qfrom(tq, 0, [tv[0], tv[1], tv[2]], d); qmul(tq, 4, tq, 0, Sq, p * 4); Sq.set(tq.subarray(4, 8), b * 4); };
      Sq.copyWithin(cl * 4, 12, 16); aim(ar, cl, sub(J[fo], J[ar]), sub(j(6 + c * 2), j(3 + c))); aim(fo, ar, sub(J[ha], J[fo]), sub(j(7 + c * 2), j(6 + c * 2))); Sq.copyWithin(ha * 4, fo * 4, fo * 4 + 4);
      aim(th, 0, sub(J[ca], J[th]), sub(j(10 + c * 2), j(c))); aim(ca, th, sub(J[ft], J[ca]), sub(j(11 + c * 2), j(10 + c * 2))); Sq.copyWithin(ft * 4, ca * 4, ca * 4 + 4); if (limp) { qaxis(tq, 0, 1, 0, 0, 0.5); qmul(tq, 4, Sq, ft * 4, tq, 0); Sq.set(tq.subarray(4, 8), ft * 4); } else { qrot(tv, 0, Sq, 0, 0, 0, 1); qaxis(Sq, ft * 4, 0, 1, 0, Math.atan2(tv[0], tv[2])); } Sq.copyWithin(ba * 4, ft * 4, ft * 4 + 4);
    }
    rechain(L, 0, AB.map((_, i) => i).slice(6));
    for (let b = 0; b < NA; b++) { const p = PAR[b]; if (p < 0) { Q.set(Sq.subarray(0, 4), 0); continue; } tq[0] = -Sq[p * 4]; tq[1] = -Sq[p * 4 + 1]; tq[2] = -Sq[p * 4 + 2]; tq[3] = Sq[p * 4 + 3]; qmul(Q, b * 4, tq, 0, Sq, b * 4); }
  }

  // ---- write the 36 bones of a person into the texture
  const M9 = (q, i) => { const x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3]; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; };
  const halfTwist = (o, i, parent, child, axis, k) => {      // the parent's turn plus the swing and k of the twist of the child
    tq[8] = -Sq[parent * 4]; tq[9] = -Sq[parent * 4 + 1]; tq[10] = -Sq[parent * 4 + 2]; tq[11] = Sq[parent * 4 + 3]; qmul(tq, 0, tq, 8, Sq, child * 4); let d = tq[0] * axis[0] + tq[1] * axis[1] + tq[2] * axis[2], w = tq[3]; if (w < 0) { d = -d; w = -w; } const a = -2 * Math.atan2(d, w) * (1 - k); qaxis(tq, 4, axis[0], axis[1], axis[2], a); qmul(o, i, Sq, child * 4, tq, 4);
  };
  const FQ = new Float32Array(NB * 4), FO = new Float32Array(NB * 3);
  function write(L, s, x, y, z, th, roll, k, tint, lod) {
    if (rows >= ROWS) return -1; const R = L.rest, put = (b, q, i, o, j) => { FQ[b * 4] = q[i]; FQ[b * 4 + 1] = q[i + 1]; FQ[b * 4 + 2] = q[i + 2]; FQ[b * 4 + 3] = q[i + 3]; FO[b * 3] = o[j]; FO[b * 3 + 1] = o[j + 1]; FO[b * 3 + 2] = o[j + 2]; };
    for (let b = 0; b < 6; b++) put(b, Sq, b * 4, O, b * 3); put(PI.tail, Sq, 12, O, 9); put(PI.tail2, Sq, 12, O, 9);
    for (const q of 'LR') {
      const a = (b) => A[b + q], p = (b) => PI[b + q], ax = (u, v) => unit(sub(R[p(v)], R[p(u)])); put(p('clav'), Sq, a('clav') * 4, O, a('clav') * 3); put(p('arm1'), Sq, a('arm') * 4, O, a('arm') * 3); put(p('fore0'), Sq, a('fore') * 4, O, a('fore') * 3); put(p('hand'), Sq, a('hand') * 4, O, a('hand') * 3); put(p('thigh1'), Sq, a('thigh') * 4, O, a('thigh') * 3); put(p('calf'), Sq, a('calf') * 4, O, a('calf') * 3); put(p('foot'), Sq, a('foot') * 4, O, a('foot') * 3); put(p('ball'), Sq, a('ball') * 4, O, a('ball') * 3);
      put(p('arm0'), Sq, a('arm') * 4, O, a('arm') * 3); halfTwist(FQ, p('arm0') * 4, a('clav'), a('arm'), ax('arm0', 'fore0'), 0.4); put(p('thigh0'), Sq, a('thigh') * 4, O, a('thigh') * 3); halfTwist(FQ, p('thigh0') * 4, 0, a('thigh'), ax('thigh0', 'calf'), 0.4);
      put(p('fore1'), Sq, a('fore') * 4, O, a('fore') * 3); { tq[8] = -Sq[a('fore') * 4]; tq[9] = -Sq[a('fore') * 4 + 1]; tq[10] = -Sq[a('fore') * 4 + 2]; tq[11] = Sq[a('fore') * 4 + 3]; qmul(tq, 0, tq, 8, Sq, a('hand') * 4); const u = ax('fore0', 'hand'); let d = tq[0] * u[0] + tq[1] * u[1] + tq[2] * u[2], w = tq[3]; if (w < 0) { d = -d; w = -w; } qaxis(tq, 4, u[0], u[1], u[2], Math.atan2(d, w) * 1.1); qmul(FQ, p('fore1') * 4, Sq, a('fore') * 4, tq, 4); }
      // fingers: relaxed, or closed on something
      const c = s['curl' + q] ?? 0.25, h = L.hand[q], hb = p('hand') * 4, ho = p('hand') * 3, jnt = (b, from, fq, fo) => { qrot(tv, 0, FQ, fq, R[p(b)][0] - R[p(from)][0], R[p(b)][1] - R[p(from)][1], R[p(b)][2] - R[p(from)][2]); FO[p(b) * 3] = FO[fo] + tv[0]; FO[p(b) * 3 + 1] = FO[fo + 1] + tv[1]; FO[p(b) * 3 + 2] = FO[fo + 2] + tv[2]; };
      jnt('fingA', 'hand', hb, ho); qaxis(tq, 0, h.ax[0], h.ax[1], h.ax[2], c * 1.45); qmul(FQ, p('fingA') * 4, FQ, hb, tq, 0); jnt('fingB', 'fingA', p('fingA') * 4, p('fingA') * 3); qaxis(tq, 0, h.ax[0], h.ax[1], h.ax[2], c * 1.75); qmul(FQ, p('fingB') * 4, FQ, p('fingA') * 4, tq, 0); jnt('thumb', 'hand', hb, ho); qaxis(tq, 0, h.f[0], h.f[1], h.f[2], (q === 'L' ? 1 : -1) * c * 0.55); qmul(FQ, p('thumb') * 4, FQ, hb, tq, 0);
    }
    const cs = Math.cos(th), sn = Math.sin(th), cr = Math.cos(roll), sr = Math.sin(roll), row = rows++, base = row * NB * 12;      // person -> town: lean about the ground line, then face th
    for (let b = 0; b < NB; b++) {
      const m = M9(FQ, b * 4), r = R[b], ox = FO[b * 3], oy = FO[b * 3 + 1], oz = FO[b * 3 + 2], tx = ox - (m[0] * r[0] + m[1] * r[1] + m[2] * r[2]), ty = oy - (m[3] * r[0] + m[4] * r[1] + m[5] * r[2]), tz = oz - (m[6] * r[0] + m[7] * r[1] + m[8] * r[2]), o = base + b * 12;
      for (let c = 0; c < 4; c++) { const X = c < 3 ? m[c] : tx, Y = c < 3 ? m[3 + c] : ty, Z = c < 3 ? m[6 + c] : tz, xx = X * cr + Y * sr, yy = -X * sr + Y * cr; data[o + c] = (cs * xx + sn * Z) * k; data[o + 4 + c] = yy * k; data[o + 8 + c] = (-sn * xx + cs * Z) * k; if (c === 3) { data[o + 3] += x; data[o + 7] += y; data[o + 11] += z; } }
    }
    const g = L.lod[Math.min(lod, L.lod.length - 1)], i = g.n++, w = g.who.array; w[i * 4] = row; w[i * 4 + 1] = tint ? tint.r : 0; w[i * 4 + 2] = tint ? tint.g : 0; w[i * 4 + 3] = tint ? tint.b : 0; s.row = row; s.k = k; return row;
  }

  // ---- memory of a person between frames
  const fresh = (seed) => ({ seed, ph: seed * 7 % 1, t: seed * 40, v: 0, x: null, z: 0, th: 0, w: 0, ax: 0, mode: '', q: new Float32Array(NA * 4), h: [0, 1, 0], sq: new Float32Array(NA * 4), sh: [0, 1, 0], bt: 1, bd: 0.18, clip: null, ct: 0, sp: [0, 0, 0, 0], sv: [0, 0, 0, 0], hy: 0, hp: 0, aim: 0, curlL: 0.25, curlR: 0.25, seen: 0, side: 1, dyes: undefined });
  const dyes = {}; const dyeOf = (n, seed) => { const T = TINTS[n]; if (!T) return null; const D = dyes[n] || (dyes[n] = T.map((h) => (h ? new THREE.Color(h) : null))); return D[Math.floor(((seed * 9.73) % 1) * D.length)]; };
  const snap = (s, d) => { s.sq.set(s.q); s.sh[0] = s.h[0]; s.sh[1] = s.h[1]; s.sh[2] = s.h[2]; s.bt = 0; s.bd = d; };

  /* one person. o: key (any object, remembers the person), look, x y z th, h (height), mode, t (0..1 of a blow), side (0 left 1 right), variant, speed, roll, joints P,
     ride {seat, back, hands [x,y,z], feet [x,y,z]}, climb, air, vy, weapon, pitch, lie (0..1 time to get up) */
  function person(o) {
    let L = looks[o.look]; if (!L) load(o.look); if (!L || !L.ok) { L = looks.heros && o.look !== 'heros' && !/^civil/.test(o.look) ? null : null; return -1; }
    const dx = o.x - cam.x, dy = o.y - cam.y, dz = o.z - cam.z, D = Math.sqrt(dx * dx + dy * dy + dz * dz); let s = state.get(o.key); if (!s || s.look !== o.look && !(s.look === 'heros')) { s = fresh(o.seed ?? Math.random()); s.look = o.look; state.set(o.key, s); }
    ball.center.set(o.x, o.y + 0.9, o.z); const shown = o.always || D < 14 || frustum.intersectsSphere(ball), k = o.scale ?? 1; if (!shown) { s.x = o.x; s.z = o.z; s.t += dt; return -1; }
    // real speed over the ground, turning and slowing down, as the eye would see them
    if (s.x === null || Math.hypot(o.x - s.x, o.z - s.z) > 3) { s.x = o.x; s.z = o.z; s.th = o.th; s.v = o.speed ?? 0; } const vx = (o.x - s.x) / dt, vz = (o.z - s.z) / dt, v = o.speed ?? Math.hypot(vx, vz), fwd = vx * Math.sin(o.th) + vz * Math.cos(o.th), e = 1 - Math.exp(-dt * 10), ov = s.v; s.v += (Math.min(v, 13) - s.v) * e; s.w += (wrap(o.th - s.th) / dt - s.w) * (1 - Math.exp(-dt * 7)); s.ax += ((s.v - ov) / dt - s.ax) * (1 - Math.exp(-dt * 5)); s.x = o.x; s.z = o.z; s.th = o.th; s.t += dt;
    const G = GAIT[o.look] || GAIT.civil2, phoning = o.weapon === 'phone', mode = o.mode || 'free', leg = L.leg * k;
    if (mode !== s.mode) { const hit = mode === 'poing' || mode === 'pied' || mode === 'bat' || mode === 'knife'; if (s.mode) snap(s, mode === 'touche' ? 0.06 : hit ? 0.09 : mode === 'chute' ? 0.12 : s.mode === 'saut' ? 0.14 : s.mode === 'moto' || mode === 'moto' ? 0.3 : s.mode === 'chute' ? 0.3 : 0.2); s.mode = mode; s.ct = 0; s.pick = Math.floor(Math.random() * 97); if (mode === 'touche') { const g = o.side ? 1 : -1; s.sv[0] -= 7.5 + Math.random() * 2; s.sv[1] += g * (4 + Math.random() * 3); s.sv[2] -= g * 3; s.sv[3] -= 1.6; } } else if (mode === 'poing' && o.t < s.lt - 0.3) { snap(s, 0.08); s.pick++; } s.lt = o.t || 0; s.ct += dt;

    // legs and body: standing, walking, running, chosen by the speed really covered
    const free = (V) => {
      const W = clips[G.walk], Jg = clips.jog, Rn = clips.run, vw = W.stride * leg / W.dur, lo = vw * 1.25, r1 = sm(lo, Math.max(lo + 0.7, 2.5), V), r2 = sm(3.6, 5.4, V), st = (W.stride * (1 - r1) + (Jg.stride * (1 - r2) + Rn.stride * r2) * r1) * leg * (1 + 0.42 * sm(4, 10, V)) * (r1 < 1 ? clamp(0.62 + 0.38 * V / vw, 0.62, 1.12) : 1); s.ph = (s.ph + (fwd < -0.3 && o.speed === undefined ? -1 : 1) * V * dt / st + 1) % 1;
      const move = sm(0.08, vw * 0.5, V), I = clips[phoning ? 'idle' : G.idle[Math.floor(s.seed * 17) % G.idle.length]]; if (move < 1) sample(I, s.t * I.fps, Q, hip); if (move > 0) { sample(W, s.ph * W.n, Q2, h2); if (move < 1) mixIn(Q2, h2, move); else { Q.set(Q2); hip[0] = h2[0]; hip[1] = h2[1]; hip[2] = h2[2]; } if (r1 > 0) { sample(Jg, s.ph * Jg.n, Q2, h2); mixIn(Q2, h2, r1 * (1 - r2 * 0.0)); if (r2 > 0) { sample(Rn, s.ph * Rn.n, Q2, h2); mixIn(Q2, h2, r2 * r1); } } }
      const big = 1 + 0.2 * sm(5, 10, V); if (big > 1) for (const b of [A.thighL, A.thighR, A.armL, A.armR]) { const c = Math.min(1, Math.abs(Q[b * 4 + 3])); if (b < 14) continue; const x = Q[b * 4] * big, y = Q[b * 4 + 1], z = Q[b * 4 + 2], l = 1 / Math.hypot(x, y, z, Q[b * 4 + 3]); Q[b * 4] = x * l; Q[b * 4 + 1] = y * l; Q[b * 4 + 2] = z * l; Q[b * 4 + 3] *= l; }
      turn(0, 1, 0, 0, clamp(s.ax * 0.018, -0.22, 0.2) * move + 0.10 * r2); turn(0, 0, 0, 1, clamp(s.w * V * 0.022, -0.32, 0.32)); return move;
    };
    let limp = false, IKfoot = false, curl = 0.25;
    if (mode === 'joints') { fromJoints(L, o.P, true); limp = true; for (let i = 0; i < 3; i++) hip[i] /= L.leg; }
    else if (mode === 'moto') { const r = o.ride, I = clips.idle, sp = o.lean ?? 0.1; sample(I, s.t * I.fps * 0.6, Q, hip); hip[0] = 0; hip[1] = r.seat / k / L.leg; hip[2] = r.back / k / L.leg; qaxis(Q, 0, 1, 0, 0, sp * 0.3); for (const i of [1, 2, 3]) turn(i, 1, 0, 0, 0.05 + sp * 0.42); turn(A.neck, 1, 0, 0, -sp * 0.6); turn(A.head, 0, 0, 1, clamp((o.roll || 0) * -0.5, -0.3, 0.3)); curl = r.free ? 0.2 : 0.85; }
    else if (mode === 'kame_charge' || mode === 'kame_fire') { const g = clips.guard, f = mode === 'kame_fire'; sample(g, 0, Q, hip); hip[1] -= f ? 0.05 : 0.10; turn(1, 0, 1, 0, f ? 0.1 : -0.35); turn(2, 0, 1, 0, f ? 0.1 : -0.35); turn(3, 1, 0, 0, f ? 0.12 : 0.18); hip[0] += Math.sin(s.t * 60) * 0.004; curl = 0.12; }
    else if (mode === 'chute' || mode === 'releve') {
      const front = s.pick % 3 === 1, F = clips[front ? 'fallF' : 'fall'], Up = clips[front ? 'upF' : 'up'], up = o.up || 0; if (up > 0) { if (!s.wasUp) { snap(s, 0.35); s.wasUp = true; } sample(Up, up * (Up.n - 1), Q, hip); curl = 0.15; } else { s.wasUp = false; if (s.first === undefined || s.ct < dt * 1.5) s.first = 0; sample(F, s.ct * F.fps * (front ? 1 : 1.25), Q, hip); } limp = up <= 0;
    }
    else if (mode === 'saut') { const J = clips.jump, u = o.jet ? 0.62 + 0.05 * Math.sin(s.t * 2.1) : clamp(0.62 - (o.vy || 0) * 0.055, 0.50, 0.86); sample(J, u * (J.n - 1), Q, hip); hip[1] = 1.0; hip[0] = hip[2] = 0; if (o.jet) { turn(0, 1, 0, 0, clamp(s.v * 0.035, 0, 0.75)); turn(0, 0, 0, 1, clamp(s.w * 0.12, -0.35, 0.35)); turn(A.thighL, 1, 0, 0, 0.35 + 0.08 * Math.sin(s.t * 1.7)); turn(A.thighR, 1, 0, 0, 0.5 + 0.08 * Math.sin(s.t * 1.7 + 1)); } curl = 0.35; }
    else if (mode === 'clip') { const c = clips[o.clip]; sample(c, (o.at01 !== undefined ? o.at01 * c.dur : s.t) * c.fps, Q, hip); curl = o.curl ?? 0.25; }
    else if (mode === 'assis') { sample(clips.sit, s.t * clips.sit.fps, Q, hip); }
    else {
      const fight = ACT[mode], move = free(mode === 'garde' && s.v < 0.4 ? 0 : s.v);
      if (mode === 'garde' || (mode === 'touche' && o.fight)) { const g = clips[s.seed > 0.5 ? 'guard' : 'guard2']; sample(g, s.t * g.fps, Q2, h2); if (move < 0.3) mixIn(Q2, h2, 1); else mixIn(Q2, h2, 1, UPPER); curl = 0.95; }
      if (fight) {
        const n = mode === 'pied' ? 'kick' + (1 + (o.variant ?? s.pick) % 3) : mode === 'bat' ? (s.pick % 2 ? 'bat' : 'bat2') : mode === 'knife' ? 'punchR3' : 'punch' + (o.side ? 'R' : 'L') + (1 + s.pick % 3), c = clips[n], h = c.hit * c.dur, t = o.t || 0, T = t < fight.tc ? h - fight.pre * (1 - t / fight.tc) : h + fight.post * (t - fight.tc) / (1 - fight.tc); sample(c, T * c.fps, Q2, h2); mixIn(Q2, h2, 1, !fight.full && move > 0.45 ? UPPER : null); curl = mode === 'pied' ? 0.8 : 1; s.guard = 0.7;
      }
    }
    // a second body language: springs that take blows, breath, eyes that follow the hero
    for (let i = 0; i < 4; i++) { s.sv[i] += (-s.sp[i] * 150 - s.sv[i] * 15) * dt; s.sp[i] += s.sv[i] * dt; } if (!limp && mode !== 'joints') {
      const [a, b, c, d] = s.sp; for (const i of [1, 2, 3]) { turn(i, 1, 0, 0, a * 0.42); turn(i, 0, 1, 0, b * 0.45); turn(i, 0, 0, 1, c * 0.4); } turn(A.neck, 1, 0, 0, a * 0.5); turn(A.head, 1, 0, 0, a * 0.6); turn(A.head, 0, 1, 0, b * 0.6); hip[1] += d * 0.12;
      const br = Math.sin(s.t * (1.7 + s.v * 0.25) + s.seed * 6) * (0.012 + 0.01 * sm(3, 8, s.v)); turn(3, 1, 0, 0, -br); turn(A.clavL, 0, 0, 1, br * 0.8); turn(A.clavR, 0, 0, 1, -br * 0.8);
      let ly = 0, lp = 0; if (o.lookAt && D < 40) { const ex = o.lookAt[0] - o.x, ez = o.lookAt[2] - o.z, r = Math.hypot(ex, ez), y = wrap(Math.atan2(ex, ez) - o.th); if (r > 0.4 && r < (o.lookFar || 6) && Math.abs(y) < 1.9) { ly = clamp(y, -1.15, 1.15); lp = clamp(-Math.atan2(o.lookAt[1] - o.y - 1.55, r), -0.5, 0.5); } } if (phoning) { ly = -0.12; lp = 0.62; } const f = 1 - Math.exp(-dt * 5); s.hy += (ly - s.hy) * f; s.hp += (lp - s.hp) * f; if (Math.abs(s.hy) + Math.abs(s.hp) > 0.002) { turn(3, 0, 1, 0, s.hy * 0.16); turn(A.neck, 0, 1, 0, s.hy * 0.36); turn(A.head, 0, 1, 0, s.hy * 0.42); turn(A.neck, 1, 0, 0, s.hp * 0.4); turn(A.head, 1, 0, 0, s.hp * 0.5); }
    }
    if (o.twist && !limp && mode !== 'joints') { for (const i of [1, 2, 3]) turn(i, 0, 1, 0, o.twist * 0.3); turn(A.neck, 0, 1, 0, o.twist * 0.1); }
    // one movement flows into the next
    if (s.bt < 1) { s.bt = Math.min(1, s.bt + dt / s.bd); const w = 1 - s.bt * s.bt * (3 - 2 * s.bt); for (let b = 0; b < NA; b++) qnlerp(Q, b * 4, Q, b * 4, s.sq, b * 4, w); for (let i = 0; i < 3; i++) hip[i] += (s.sh[i] - hip[i]) * w; } s.q.set(Q); s.h[0] = hip[0]; s.h[1] = hip[1]; s.h[2] = hip[2];
    hip[0] *= L.leg; hip[1] *= L.leg; hip[2] *= L.leg; if (!(mode === 'joints')) { hip[0] += L.hip[0]; } chain(L);
    const E = (b) => at(A[b]);
    if (mode === 'moto' && o.ride) { const r = o.ride, i = 1 / k; for (const [q, g] of [['L', 1], ['R', -1]]) { const hq = r.free ? handTurn(L, q, unit([-g * 0.2, -0.45, 1]), unit([-g, 0.2, 0.2])) : handTurn(L, q, unit([-g * 0.25, -0.35, 1]), unit([-g, 0.25, 0.1])); reach(L, A['arm' + q], A['fore' + q], A['hand' + q], wrist(L, q, hq, [g * r.hands[0] * i, r.hands[1] * i, r.hands[2] * i]), unit([g * 0.75, -0.6, -0.35]), 1, hq); qaxis(tq, 12, 1, 0, 0, 0.12); reach(L, A['thigh' + q], A['calf' + q], A['foot' + q], [g * r.feet[0] * i, r.feet[1] * i + 0.085, r.feet[2] * i], unit([g * 0.28, 0.75, 0.75]), 1, tq.slice(12, 16)); Sq.copyWithin(A['ball' + q] * 4, A['foot' + q] * 4, A['foot' + q] * 4 + 4); rechain(L, 0, [A['ball' + q]]); } }
    if (mode === 'kame_charge' || mode === 'kame_fire') { const f = mode === 'kame_fire', c = f ? [0, 1.30, 0.62] : [-0.24, 0.98, 0.12]; for (const [q, g] of [['L', 1], ['R', -1]]) { const hq = f ? handTurn(L, q, unit([g * 0.25, 0.9 * g, 0.45]), unit([-g * 0.9, 0.3, 0.3])) : handTurn(L, q, unit([-0.55, g * 0.75, 0.3]), unit([0.2, 0.3, 0.9])); reach(L, A['arm' + q], A['fore' + q], A['hand' + q], [c[0] + (f ? g * 0.05 : 0), c[1] + g * 0.085, c[2] - (f ? 0.08 : 0.02)], unit([g * 0.7, -0.7, -0.1]), 1, hq); } }
    if (o.climb) { const u = s.t * 5.2; for (const [q, g, p] of [['L', 1, 0], ['R', -1, Math.PI]]) { const c = Math.sin(u + p), hq = handTurn(L, q, [0, 0.55, 0.83], [-g, 0, 0]); reach(L, A['arm' + q], A['fore' + q], A['hand' + q], wrist(L, q, hq, [g * 0.17, 1.55 + c * 0.24, 0.42 - Math.max(0, Math.cos(u + p)) * 0.1]), [g * 0.8, -0.6, -0.2], 1, hq); reach(L, A['thigh' + q], A['calf' + q], A['foot' + q], [g * 0.13, 0.32 - c * 0.22, 0.34 - Math.max(0, -Math.cos(u + p)) * 0.12], [g * 0.35, 0.3, 1], 1, IDQ); Sq.copyWithin(A['ball' + q] * 4, A['foot' + q] * 4, A['foot' + q] * 4 + 4); rechain(L, 0, [A['ball' + q]]); } curl = 0.9; }
    // weapons are held up by both hands: the arms aim, the legs go on walking
    const long = o.weapon === 'rifle' || o.weapon === 'shotgun', armed = long || o.weapon === 'gun' || o.weapon === 'rpg' || o.weapon === 'phone', want = armed && !o.climb && mode !== 'chute' && mode !== 'releve' && mode !== 'moto' && mode !== 'assis' ? (o.aiming || long || o.weapon === 'phone' ? 1 : 0.0) : 0; s.low = (s.low ?? 1) + ((o.aiming ? 0 : 1) - (s.low ?? 1)) * (1 - Math.exp(-dt * 12)); s.aim += (want - s.aim) * (1 - Math.exp(-dt * (want > s.aim ? 22 : 7))); if (armed && s.aim < 0.02 && !limp) curl = Math.max(curl, 0.3);
    if (s.aim > 0.02 && o.weapon) {
      const tw = o.twist || 0, tc = Math.cos(tw), ts = Math.sin(tw), T = tw ? (v) => [v[0] * tc + v[2] * ts, v[1], v[2] * tc - v[0] * ts] : (v) => v, T0 = tw ? (v) => [v[0] * tc - v[2] * ts, v[1], v[2] * tc + v[0] * ts] : (v) => v, unit = (v) => unit0(T(v)), w0 = s.low, p = (o.pitch || 0) * (1 - (long ? w0 : 0)) - (long ? w0 * 0.55 : 0), kick = o.kick || 0, sh = [(O[A.armL * 3] + O[A.armR * 3]) / 2, (O[A.armL * 3 + 1] + O[A.armR * 3 + 1]) / 2, (O[A.armL * 3 + 2] + O[A.armR * 3 + 2]) / 2], d = [0, Math.sin(p), Math.cos(p)], up = [0, Math.cos(p), -Math.sin(p)], w = s.aim, pt = (x, y, z) => { const v = T([x, d[1] * z + up[1] * y, d[2] * z + up[2] * y]); return [sh[0] + v[0], sh[1] + v[1], sh[2] + v[2]]; };
      if (o.weapon === 'gun') { const f = unit([d[0], d[1] + kick * 0.35, d[2]]), qR = handTurn(L, 'R', f, T(up)), qL = handTurn(L, 'L', unit([-0.45, d[1] - 0.12, 0.9]), unit([-0.1, 0.9, 0.35])); reach(L, A.armR, A.foreR, A.handR, wrist(L, 'R', qR, pt(-0.03, 0.05 + kick * 0.05, 0.50 - kick * 0.05)), unit([-0.55, -0.8, -0.1]), w, qR); reach(L, A.armL, A.foreL, A.handL, wrist(L, 'L', qL, pt(0.012, 0.015 + kick * 0.05, 0.49 - kick * 0.05)), unit([0.6, -0.8, 0]), w, qL); }
      else if (o.weapon === 'phone') { turn(A.head, 1, 0, 0, 0); const hq = handTurn(L, 'R', unit([0.35, 0.6, 0.7]), unit([-0.85, 0.25, 0])); reach(L, A.armR, A.foreR, A.handR, [sh[0] - 0.06, sh[1] - 0.17, sh[2] + 0.30], unit([-0.6, -0.8, -0.1]), w, hq); }
      else if (long) { const yaw = 0.75 * w0, X = (v) => [v[0] * Math.cos(yaw) + v[2] * Math.sin(yaw), v[1], v[2] * Math.cos(yaw) - v[0] * Math.sin(yaw)], f = unit(X([0, d[1] + kick * 0.12, d[2]])), U_ = unit(X([-0.05, up[1], up[2]])), qR = handTurn(L, 'R', f, U_), g = pt(-0.115, -0.085 - 0.10 * w0, 0.225 - kick * 0.045), h = [0, 1, 2].map((i) => g[i] + f[i] * (o.weapon === 'rifle' ? 0.31 : 0.33) + U_[i] * 0.028), F = T0(f), qL = handTurn(L, 'L', unit([F[0] - 0.75, F[1] + 0.25, F[2] * 0.6]), unit([F[0] * 0.8 + 0.1, 0.25, F[2]])); reach(L, A.armR, A.foreR, A.handR, wrist(L, 'R', qR, g), unit([-0.75, -0.6, -0.2]), w, qR); reach(L, A.armL, A.foreL, A.handL, wrist(L, 'L', qL, h), unit([0.55, -0.85, 0]), w, qL); turn(A.head, 0, 0, 1, 0); }
      else { const qR = handTurn(L, 'R', unit([0.1, d[1] + 0.35, d[2]]), unit([0.35, 0.8, -0.3])), qL = handTurn(L, 'L', unit([-0.75, d[1] + 0.35, 0.6]), unit([-0.1, 0.35, -0.9])); reach(L, A.armR, A.foreR, A.handR, wrist(L, 'R', qR, pt(-0.21, -0.02, 0.26 - kick * 0.07)), unit([-0.7, -0.75, 0]), w, qR); reach(L, A.armL, A.foreL, A.handL, wrist(L, 'L', qL, pt(-0.16, 0.0, 0.46 - kick * 0.07)), unit([0.4, -0.9, 0]), w, qL); }
      curl += (0.9 - curl) * w;
    }
    if (o.weapon === 'bat' || o.weapon === 'knife' || o.weapon === 'lathi') curl = 1;
    if (mode === 'joints') { let low = 9; for (let b = 0; b < NA; b++) low = Math.min(low, O[b * 3 + 1] - (b === A.head ? 0.10 : b < 6 ? 0.11 : 0.05)); low += o.floor || 0; if (low < 0) for (let b = 0; b < NA; b++) O[b * 3 + 1] -= low; }
    // soles on the ground
    if (!limp && mode !== 'moto' && mode !== 'saut' && !o.climb && mode !== 'assis') { let low = 9; for (const q of 'LR') { for (const [b, t] of [['foot', [L.J[A['foot' + q]][0], 0, L.J[A['foot' + q]][2] - 0.05]], ['ball', [L.J[A['ball' + q]][0], 0, L.J[A['ball' + q]][2]]], ['ball', [L.tip[q === 'L' ? 3 : 4][0], 0.004, L.tip[q === 'L' ? 3 : 4][2]]]]) { const i = A[b + q], j = L.J[i]; qrot(tv, 0, Sq, i * 4, t[0] - j[0], t[1] - j[1], t[2] - j[2]); low = Math.min(low, O[i * 3 + 1] + tv[1]); } } if (mode !== 'releve' && mode !== 'chute' && low > -0.35 && low < 0.35 && (s.v < 2.6 || low < 0)) { const m = s.v < 2.2 || low < 0 ? 1 : 0; for (let b = 0; b < NA; b++) O[b * 3 + 1] -= low * m; } }
    const cq = 1 - Math.exp(-dt * 18); s.curlR += (curl - s.curlR) * cq; s.curlL += ((o.weapon === 'bat' || o.weapon === 'knife' || o.weapon === 'lathi') && mode !== 'bat' ? 0.4 - s.curlL : curl - s.curlL) * cq; s.O = s.O || new Float32Array(NA * 3); s.O.set(O); s.S = s.S || new Float32Array(NA * 4); s.S.set(Sq); s.at = [o.x, o.y, o.z, o.th, o.roll || 0, k]; s.L = L; if (s.dyes === undefined) s.dyes = dyeOf(o.look, s.seed);
    const lod = o.always ? 0 : D < near ? 0 : D < mid ? 1 : 2; return write(L, s, o.x, o.y - (0), o.z, o.th, o.roll || 0, k, o.tint === undefined ? s.dyes : o.tint, lod);
  }

  // ---- where a hand (or the back) of a person is, for the things it carries
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mC = new THREE.Matrix4(), v0 = new THREE.Vector3(), q0 = new THREE.Quaternion();
  function socket(key, what, out) {
    const s = state.get(key); if (!s || !s.O || !s.L) return false; const L = s.L, [x, y, z, th, roll, k] = s.at, b = what === 'back' ? A.spine3 : A['hand' + what], j = L.J[b]; mA.makeRotationY(th); mB.makeRotationZ(-roll); mA.multiply(mB); mA.scale(v0.set(k, k, k)); mA.setPosition(x, y, z);
    q0.set(s.S[b * 4], s.S[b * 4 + 1], s.S[b * 4 + 2], s.S[b * 4 + 3]); mB.makeRotationFromQuaternion(q0); mB.setPosition(s.O[b * 3], s.O[b * 3 + 1], s.O[b * 3 + 2]); mA.multiply(mB);
    if (what === 'back') { mC.makeTranslation(0, L.rest[PI.arm0L][1] - j[1] - 0.16, L.rest[PI.spine3][2] - j[2] - 0.12); return out.copy(mA.multiply(mC)); }
    const h = L.hand[what], X = crossv(h.th, h.f); mC.makeBasis(new THREE.Vector3(...X), new THREE.Vector3(...h.th), new THREE.Vector3(...h.f)); mC.setPosition(h.g[0] - j[0], h.g[1] - j[1], h.g[2] - j[2]); return out.copy(mA.multiply(mC));      // z out of the fist, y along the thumb
  }
  const joint = (key, bone, out) => { const s = state.get(key); if (!s || !s.O) return false; const [x, y, z, th, roll, k] = s.at, i = A[bone] * 3, X = s.O[i] * k, Y = s.O[i + 1] * k, Z = s.O[i + 2] * k, xx = X * Math.cos(roll) + Y * Math.sin(roll), yy = -X * Math.sin(roll) + Y * Math.cos(roll); return out.set(x + Math.cos(th) * xx + Math.sin(th) * Z, y + yy, z - Math.sin(th) * xx + Math.cos(th) * Z); };
  return { ready, load, begin, commit, person, socket, joint, looks, state, get man() { return man; }, get clips() { return clips; }, get rows() { return rows; }, bones };
}
