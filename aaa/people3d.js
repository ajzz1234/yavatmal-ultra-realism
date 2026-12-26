// The people of Yavatmal: sixteen characters built in Blender (blender/people.py) moved by real motion recordings (blender/motion.py).
// Every person on screen is one row of a small texture that holds the 36 bones; the graphics card bends the skin, so a whole street costs a few draws.
// Steps follow the ground really covered (no sliding feet), hands reach what they hold, bodies lean into turns, flinch under blows, fall and get up.
import { THREE, U, TOUCH, RICH, asset, bin, json, tex2D, texRaw, lit, toView } from './core.js';
import { createMotion, TIMES } from './motion.js';
import { Fn, vec3, vec4, float, int, ivec2, attribute, uv, texture, textureLoad, varying, positionLocal, positionWorld, normalLocal, normalize, cross, dot, mix, max, dFdx, dFdy, inverseSqrt, faceDirection, smoothstep, pow, cameraPosition, positionGeometry, mx_noise_float } from 'three/tsl';

export const PB = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'head', ...['L', 'R'].flatMap((s) => ['clav', 'arm0', 'arm1', 'fore0', 'fore1', 'hand', 'fingA', 'fingB', 'thumb'].map((b) => b + s)), ...['L', 'R'].flatMap((s) => ['thigh0', 'thigh1', 'calf', 'foot', 'ball'].map((b) => b + s)), 'tail', 'tail2'];
const AB = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'head', ...['L', 'R'].flatMap((s) => ['clav', 'arm', 'fore', 'hand'].map((b) => b + s)), ...['L', 'R'].flatMap((s) => ['thigh', 'calf', 'foot', 'ball'].map((b) => b + s))];      // the 22 bones a recording moves
const NB = PB.length, NA = AB.length, ROWS = 160, A = Object.fromEntries(AB.map((b, i) => [b, i])), PI = Object.fromEntries(PB.map((b, i) => [b, i]));
const REST = AB.map((b) => PI[{ arm: 'arm0', fore: 'fore0', thigh: 'thigh0' }[b.slice(0, -1)] ? { arm: 'arm0', fore: 'fore0', thigh: 'thigh0' }[b.slice(0, -1)] + b.slice(-1) : b]);
const PAR = AB.map((b) => { const s = b.slice(-1), k = b.slice(0, -1); return { spine1: 0, spine2: 1, spine3: 2, neck: 3, head: 4 }[b] ?? { clav: 3, arm: A['clav' + s], fore: A['arm' + s], hand: A['fore' + s], thigh: 0, calf: A['thigh' + s], foot: A['calf' + s], ball: A['foot' + s] }[k] ?? -1; });
const UPPER = new Float32Array(NA).map((_, i) => (i === 1 ? 0.35 : i === 2 ? 0.7 : (i >= 3 && i <= 5) || (i >= 6 && i <= 13) ? 1 : 0));
const LOWER = UPPER.map((w) => 1 - w);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

// ---- small algebra on flat arrays (x y z w)
const qmul = (o, i, a, j, b, k) => { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const qrot = (o, i, q, j, x, y, z) => { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx; };
const qnlerp = (o, i, a, j, b, k, t) => { const d = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3], u = d < 0 ? -t : t, s = 1 - t; let x = a[j] * s + b[k] * u, y = a[j + 1] * s + b[k + 1] * u, z = a[j + 2] * s + b[k + 2] * u, w = a[j + 3] * s + b[k + 3] * u; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; };
const qaxis = (o, i, x, y, z, a) => { const s = Math.sin(a / 2); o[i] = x * s; o[i + 1] = y * s; o[i + 2] = z * s; o[i + 3] = Math.cos(a / 2); };
const qfrom = (o, i, a, b) => { const la = Math.hypot(a[0], a[1], a[2]) || 1, lb = Math.hypot(b[0], b[1], b[2]) || 1, x = (a[1] * b[2] - a[2] * b[1]) / (la * lb), y = (a[2] * b[0] - a[0] * b[2]) / (la * lb), z = (a[0] * b[1] - a[1] * b[0]) / (la * lb), w = 1 + (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb); if (w < 1e-5) { o[i] = 1; o[i + 1] = o[i + 2] = o[i + 3] = 0; return; } const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; };
const qbasis = (o, i, X, Y, Z) => { const t = X[0] + Y[1] + Z[2]; let x, y, z, w; if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (Y[2] - Z[1]) / s; y = (Z[0] - X[2]) / s; z = (X[1] - Y[0]) / s; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; w = (Y[2] - Z[1]) / s; x = s / 4; y = (Y[0] + X[1]) / s; z = (Z[0] + X[2]) / s; } else if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; w = (Z[0] - X[2]) / s; x = (Y[0] + X[1]) / s; y = s / 4; z = (Z[1] + Y[2]) / s; } else { const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; w = (X[1] - Y[0]) / s; x = (Z[0] + X[2]) / s; y = (Z[1] + Y[2]) / s; z = s / 4; } o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = w; };
// the turn from b to a as a vector (axis times angle, the short way round), and a turn by such a vector
const qlog = (o, i, a, j, b, k) => { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = -b[k], by = -b[k + 1], bz = -b[k + 2], bw = b[k + 3]; let x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz; if (w < 0) { x = -x; y = -y; z = -z; w = -w; } const n = Math.sqrt(x * x + y * y + z * z), f = n < 1e-6 ? 2 : 2 * Math.atan2(n, w) / n; o[i] = x * f; o[i + 1] = y * f; o[i + 2] = z * f; };
const qexp = (q, k, x, y, z) => { const a = Math.sqrt(x * x + y * y + z * z); if (a < 1e-6) return; const n = Math.sin(a / 2) / a, ax = x * n, ay = y * n, az = z * n, aw = Math.cos(a / 2), bx = q[k], by = q[k + 1], bz = q[k + 2], bw = q[k + 3]; q[k] = aw * bx + ax * bw + ay * bz - az * by; q[k + 1] = aw * by - ax * bz + ay * bw + az * bx; q[k + 2] = aw * bz + ax * by - ay * bx + az * bw; q[k + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, unit0 = unit, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crossv = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dotv = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ---- who moves how: the recordings each look uses
const GAIT = {
  heros: { walk: 'swagger', idle: ['idle'] }, dada: { walk: 'boss', idle: ['idle2', 'idle3'] }, police: { walk: 'walk2', idle: ['idle3', 'idle'] }, army: { walk: 'walk', idle: ['idle'] },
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
  let MM = null; Promise.all([json(asset('people/loco.json')), bin(asset('people/loco.bin'))]).then(([m, b]) => { MM = createMotion(b, m); }).catch((e) => console.warn('motion library', e));
  const ready = (async () => {
    const [m, c, b] = await Promise.all([json(asset('people/people.json')), json(asset('people/clips.json')), bin(asset('people/clips.bin'))]); man = m; clips = {}; const S = 3 + NA * 4;
    for (const [k, v] of Object.entries(c.clips)) { const s = new Int16Array(b, v.o, v.n * S), f = new Float32Array(s.length); for (let i = 0; i < v.n; i++) for (let j = 0; j < S; j++) f[i * S + j] = s[i * S + j] / (j < 3 ? 8192 : 32767); clips[k] = { ...v, k, f, fps: (v.loop ? v.n : v.n - 1) / v.dur }; }
    await load(first[0]); for (const n of first.slice(1)) load(n);
  })();
  // a look is fetched the first time someone wears it
  function load(n) {
    if (looks[n]) return looks[n].wait; if (!man || !man[n]) return null; const L = looks[n] = { n, ok: false, m: man[n] };
    return (L.wait = (async () => {
      const big = n === 'heros', cap = RICH ? 2048 : big ? 1024 : 512, capN = TOUCH && RICH && !big ? 512 : cap, [b, c, nm, mk] = await Promise.all([bin(asset(`people/${n}.bin`)), texRaw(asset(`people/${n}_c.webp`), { srgb: true, aniso: big ? 8 : 4, ...(RICH ? {} : { w: cap, h: cap }) }), tex2D(asset(`people/${n}_n.webp`), { cap: capN, aniso: 2 }), tex2D(asset(`people/${n}_m.webp`))]), m = L.m;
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
  const mixIn = (q, h, w, mask) => { for (let x = 0; x < NA; x++) { const t = mask ? w * mask[x] : w; if (t > 0) qnlerp(Q, x * 4, Q, x * 4, q, x * 4, t); } if (!mask || mask === LOWER) for (let x = 0; x < 3; x++) hip[x] += (h[x] - hip[x]) * w; };
  const hq0 = new Float32Array(4);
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
  const fresh = (seed) => ({ seed, ph: seed * 7 % 1, t: seed * 40, v: 0, x: null, z: 0, th: 0, w: 0, ax: 0, sx: 0, sz: 0, acx: 0, acz: 0, bank: 0, tip: 0, mode: '', q: new Float32Array(NA * 4), q0: new Float32Array(NA * 4), raw: new Float32Array(NA * 4), h: [0, 1, 0], h0: [0, 1, 0], rh: [0, 1, 0], ox: new Float32Array(NA * 3 + 3), ov: new Float32Array(NA * 3 + 3), qdt: 0, jmp: 0, hl: 0.1, live: 0, fix: false, m: { u: 0, m: false }, mt: 0, mo: { v: [0, 0], w: 0, c: [true, true] }, lib: false, rest: true, still: 0, rate: 1, warp: 1, wx: 0, wz: 0, ex: 0, ez: 0, con: [true, true], ft: [foot(), foot()], pd: 0, yo: 0, dip: 0, dv: 0, guard: 0, wg: 0, steps: 0, clip: null, ct: 0, sp: [0, 0, 0, 0], sv: [0, 0, 0, 0], hy: 0, hp: 0, aim: 0, curlL: 0.25, curlR: 0.25, seen: 0, side: 1, dyes: undefined });
  const foot = () => ({ on: false, x: 0, y: 0, z: 0, yaw: 0, g: 0, step: 0, dur: 0.25, ox: 0, oz: 0, vx: 0, vz: 0, or: 0, vr: 0 });
  const fightOr = (m) => m === 'garde' || m === 'poing' || m === 'pied' || m === 'touche' || m === 'bat' || m === 'knife';
  const dyes = {}; const dyeOf = (n, seed) => { const T = TINTS[n]; if (!T) return null; const D = dyes[n] || (dyes[n] = T.map((h) => (h ? new THREE.Color(h) : null))); return D[Math.floor(((seed * 9.73) % 1) * D.length)]; };
  const snap = (s, d) => { s.jmp = d; };      // the next pose starts a new movement; d: how fast the old one fades (half of it is gone after d seconds)

  // One movement flows into the next. Not a cross-fade with a frozen picture of the old pose: what differs, with the speed it had, dies away on top of the new movement, so nothing stops or jumps
  const LG = new Float32Array(3);
  function flow(s) {
    const X = s.ox, V = s.ov, H3 = NA * 3;
    if (s.jmp && s.qdt) {
      for (let b = 0; b < NA; b++) { qlog(X, b * 3, s.q, b * 4, Q, b * 4); qlog(LG, 0, s.q, b * 4, s.q0, b * 4); for (let i = 0; i < 3; i++) V[b * 3 + i] = clamp(LG[i] / s.qdt, -14, 14); }
      for (let i = 0; i < 3; i++) { X[H3 + i] = s.h[i] - hip[i]; V[H3 + i] = clamp((s.h[i] - s.h0[i]) / s.qdt, -2, 2); } s.hl = s.jmp; s.live = s.jmp * 8; s.fix = true; s.raw.set(Q); s.rh[0] = hip[0]; s.rh[1] = hip[1]; s.rh[2] = hip[2];
    } else if (s.fix) {      // now the speed of the new movement is known: only the difference has to die away
      s.fix = false; for (let b = 0; b < NA; b++) { qlog(LG, 0, Q, b * 4, s.raw, b * 4); for (let i = 0; i < 3; i++) V[b * 3 + i] -= clamp(LG[i] / dt, -14, 14); } for (let i = 0; i < 3; i++) V[H3 + i] -= clamp((hip[i] - s.rh[i]) / dt, -2, 2);
    }
    s.jmp = 0;
    if (s.live > 0) { s.live -= dt; const y = 1.3863 / s.hl, e = Math.exp(-y * dt); for (let i = 0; i < H3 + 3; i++) { const j = V[i] + X[i] * y; X[i] = e * (X[i] + j * dt); V[i] = e * (V[i] - j * y * dt); } for (let b = 0; b < NA; b++) qexp(Q, b * 4, X[b * 3], X[b * 3 + 1], X[b * 3 + 2]); for (let i = 0; i < 3; i++) hip[i] += X[H3 + i]; }
    s.q0.set(s.q); s.q.set(Q); for (let i = 0; i < 3; i++) { s.h0[i] = s.h[i]; s.h[i] = hip[i]; } s.qdt = dt;
  }

  // Feet that stand, stand: a planted foot keeps its place on the ground while the body travels over it, and the knee gives. Too far away, it is lifted and set down anew.
  const NEAR = TOUCH ? 15 : 26, SP = new Float32Array(3), FQ1 = [new Float32Array(8), new Float32Array(8)], TG = [[0, 0, 0], [0, 0, 0]];
  const lift = (s) => { for (const f of s.ft) { f.on = false; f.gone = true; f.step = 0; f.ox = f.oz = f.or = f.vx = f.vz = f.vr = 0; } };
  function plant(o, s, L, k, th, V) {
    const cs = Math.cos(th), sn = Math.sin(th), slow = V < 0.45, vl = Math.hypot(s.mvx || 0, s.mvz || 0), ew = 1 - Math.exp(-dt * 13), wt = vl > 0.3 ? s.warp - 1 : 0; s.wx += ((vl > 0.3 ? s.mvx / vl * wt : 0) - s.wx) * ew; s.wz += ((vl > 0.3 ? s.mvz / vl * wt : 0) - s.wz) * ew; const wn = Math.hypot(s.wx, s.wz), wp = wn > 0.004 ? wn * Math.sign(s.wz || 1) : 0, dx = wp ? s.wx / wp : 0, dz = wp ? s.wz / wp : 1, hx = O[0], hz = O[2]; let need = 0;
    for (let i = 0; i < 2; i++) {
      const q = i ? 'R' : 'L', f = s.ft[i], ft = A['foot' + q], ba = A['ball' + q], tb = A['thigh' + q], cb = A['calf' + q], Jb = L.J[ba], Jf = L.J[ft], c = s.con[i]; qrot(SP, 0, Sq, ba * 4, 0, -Jb[1], 0); let x = O[ba * 3] + SP[0], z = O[ba * 3 + 2] + SP[2]; const y = O[ba * 3 + 1] + SP[1], ax = O[ft * 3] - x, ay = O[ft * 3 + 1] - y, az = O[ft * 3 + 2] - z;
      if (wp) { const d = ((x - hx) * dx + (z - hz) * dz) * wp; x += d * dx; z += d * dz; }
      const X = o.x + (cs * x + sn * z) * k, Z = o.z + (-sn * x + cs * z) * k; qrot(tv, 0, Sq, ft * 4, 1, 0, 0); const yaw = th + Math.atan2(-tv[2], tv[0]);
      // an offset left over from the last stand dies away
      { const Y = 1.3863 / 0.055, e = Math.exp(-Y * dt); for (const [a, b] of [['ox', 'vx'], ['oz', 'vz'], ['or', 'vr']]) { const j = f[b] + f[a] * Y; f[a] = e * (f[a] + j * dt); f[b] = e * (f[b] - j * Y * dt); } }
      const rx = f.X === undefined || f.gone ? 0 : clamp((X - f.X) / dt, -9, 9), rz = f.X === undefined || f.gone ? 0 : clamp((Z - f.Z) / dt, -9, 9); f.X = X; f.Z = Z; f.gone = false; let px = X + f.ox, pz = Z + f.oz, ry = f.or, up = y; const free = () => { const jx = f.x + f.ox, jz = f.z + f.oz; f.on = false; f.step = 0; f.ox = jx - X; f.oz = jz - Z; f.or = wrap(f.yaw - yaw); f.vx -= rx * 0.8; f.vz -= rz * 0.8; f.vr = 0; px = jx; pz = jz; ry = f.or; };
      if (f.on && Math.hypot(f.x - X, f.z - Z) > 0.9) f.on = false, f.step = 0;
      if (f.step > 0) { f.step = Math.min(1, f.step + dt / f.dur); const u = sm(0, 1, f.step); px = f.x + (X - f.x) * u; pz = f.z + (Z - f.z) * u; ry = wrap(f.yaw - yaw) * (1 - u); up = Math.sin(Math.PI * f.step) * f.h + Math.max(0, y) * u * 0.3; if (f.step >= 1) { f.step = 0; f.x = X; f.z = Z; f.yaw = yaw; s.steps++; s.foot = i; } else if (!c && !slow) { f.x = px; f.z = pz; f.yaw = yaw + ry; f.ox = f.oz = f.vx = f.vz = 0; free(); } }
      else if (f.on) {
        const er = Math.hypot(f.x - X, f.z - Z), ey = Math.abs(wrap(f.yaw - yaw)), O2 = s.ft[1 - i]; px = f.x + f.ox; pz = f.z + f.oz; ry = wrap(f.yaw - yaw); up = 0;
        if (!c) free(); else if ((er > (slow ? 0.085 : 0.17 + V * 0.02) || ey > (slow ? 0.42 : 0.75)) && (!(O2.step > 0) || er > 0.3)) { f.x += f.ox; f.z += f.oz; f.ox = f.oz = f.vx = f.vz = 0; f.step = 0.001; f.dur = slow ? 0.24 + er * 0.25 : 0.16; f.h = 0.035 + Math.min(0.06, er * 0.18); }
      } else if (c && y < 0.10) { f.on = true; f.x = px; f.z = pz; f.yaw = yaw + ry; f.ox = f.oz = f.or = f.vr = 0; f.vx = clamp(rx + f.vx, -4, 4) * 0.8; f.vz = clamp(rz + f.vz, -4, 4) * 0.8; up = 0; s.steps++; s.foot = i; }
      const gt = o.ground ? clamp((o.ground(px, pz) - o.y) / k, -0.45, 0.45) : 0; f.g += (gt - f.g) * (1 - Math.exp(-dt * 20)); f.y += (Math.max(0, up) - f.y) * (1 - Math.exp(-dt * 45)); let ty = f.y + f.g;
      // the foot keeps its own tilt; heel and toes stay above the ground
      const E = FQ1[i]; ry = clamp(ry, -1.1, 1.1); qaxis(tq, 0, 0, 1, 0, ry); qmul(E, 0, tq, 0, Sq, ft * 4); qmul(E, 4, tq, 0, Sq, ba * 4); const cr = Math.cos(ry), sr = Math.sin(ry), bx = cr * ax + sr * az, bz = -sr * ax + cr * az; qrot(tv, 0, E, 0, 0, -Jf[1], -0.045); const heel = ay + tv[1], tip = L.tip[i ? 4 : 3]; qrot(SP, 0, E, 4, 0, -Jb[1], 0); qrot(tv, 0, E, 4, tip[0] - Jb[0], 0.004 - Jb[1], tip[2] - Jb[2]); const low = Math.min(0, heel, tv[1] - SP[1]); ty = Math.max(ty, f.g - low);
      const lx = (px - o.x) / k, lz = (pz - o.z) / k, T = TG[i], bX = cs * lx - sn * lz, bZ = sn * lx + cs * lz, hj = O[tb * 3], hy = O[tb * 3 + 1], hq = O[tb * 3 + 2];
      const l1 = Math.hypot(O[cb * 3] - hj, O[cb * 3 + 1] - hy, O[cb * 3 + 2] - hq), l2 = Math.hypot(O[ft * 3] - O[cb * 3], O[ft * 3 + 1] - O[cb * 3 + 1], O[ft * 3 + 2] - O[cb * 3 + 2]), lm = (l1 + l2) * 0.9975;
      // the leg behind that no longer reaches: the heel comes up over the toes, as in a real push-off, instead of the hips going down (that made him walk on bent knees)
      const hb = Math.hypot(bx, bz) || 1, ux = -bx / hb, uz = -bz / hb, put = (a) => { const e = hb * Math.cos(a) - ay * Math.sin(a), v = ay * Math.cos(a) + hb * Math.sin(a); T[0] = bX - ux * e; T[1] = ty + v; T[2] = bZ - uz * e; return hy - T[1] - Math.sqrt(Math.max(0.05, lm * lm - (T[0] - hj) ** 2 - (T[2] - hq) ** 2)); };
      let n = put(0), up1 = 0; if (f.on && n > 0.004) { const lim = 0.85 * sm(0.05, 0.24, -((bX - hj) * ux + (bZ - hq) * uz)); while (up1 < lim && put(up1) > 0.004) up1 += 0.06; up1 = Math.min(up1, lim); }
      f.heel = (f.heel || 0) + (up1 - (f.heel || 0)) * (1 - Math.exp(-dt * (up1 > (f.heel || 0) ? 26 : f.on ? 16 : 11))); if (f.heel > 0.004) { n = put(f.heel); qaxis(tq, 0, uz, 0, -ux, f.heel); qmul(E, 0, tq, 0, E, 0); } else put(0);
      if (n > need && (f.on || f.step > 0 || n < 0.08)) need = n;
    }
    // standing, the body settles over the feet instead of leaning towards where they should be
    { const [a, b] = s.ft, w = slow && a.on && b.on && !(a.step > 0) && !(b.step > 0), ex = w ? clamp(((a.x + b.x) / 2 - (a.X + b.X) / 2) / k, -0.12, 0.12) : 0, ez = w ? clamp(((a.z + b.z) / 2 - (a.Z + b.Z) / 2) / k, -0.12, 0.12) : 0, e = 1 - Math.exp(-dt * (w ? 7 : 5)); s.ex += (ex - s.ex) * e; s.ez += (ez - s.ez) * e; const x = cs * s.ex - sn * s.ez, z = sn * s.ex + cs * s.ez; if (Math.abs(x) + Math.abs(z) > 1e-4) for (let q = 0; q < NA; q++) { O[q * 3] += x; O[q * 3 + 2] += z; } }
    need = Math.min(0.3, need); s.pd += (need - s.pd) * (1 - Math.exp(-dt * (need > s.pd ? 38 : 15))); const d = s.pd + s.dip - s.yo / k; for (let b = 0; b < NA; b++) O[b * 3 + 1] -= d;
    qrot(tv, 0, Sq, 0, 0, 0, 1); const fx = tv[0], fz = tv[2];
    for (let i = 0; i < 2; i++) { const q = i ? 'R' : 'L', t = A['thigh' + q] * 3, c = A['calf' + q] * 3, T = TG[i], ux = T[0] - O[t], uy = T[1] - O[t + 1], uz = T[2] - O[t + 2], ul = Math.hypot(ux, uy, uz) || 1, kx = O[c] - O[t], ky = O[c + 1] - O[t + 1], kz = O[c + 2] - O[t + 2], a = O[A['foot' + q] * 3] - O[t], b = O[A['foot' + q] * 3 + 1] - O[t + 1], e = O[A['foot' + q] * 3 + 2] - O[t + 2], al = a * a + b * b + e * e || 1, p = (kx * a + ky * b + kz * e) / al; reach(L, A['thigh' + q], A['calf' + q], A['foot' + q], T, [kx - a * p + fx * 0.05, ky - b * p, kz - e * p + fz * 0.05], 1, FQ1[i]); Sq.set(FQ1[i].subarray(4, 8), A['ball' + q] * 4); rechain(L, 0, [A['ball' + q]]); }
  }

  /* one person. o: key (any object, remembers the person), look, x y z th, h (height), mode, t (0..1 of a blow), side (0 left 1 right), variant, speed, roll, joints P,
     ride {seat, back, hands [x,y,z], feet [x,y,z]}, climb, air, vy, weapon, pitch, lie (0..1 time to get up) */
  function person(o) {
    let L = looks[o.look]; if (!L) load(o.look); if (!L || !L.ok) { L = looks.heros && o.look !== 'heros' && !/^civil/.test(o.look) ? null : null; return -1; }
    const dx = o.x - cam.x, dy = o.y - cam.y, dz = o.z - cam.z, D = Math.sqrt(dx * dx + dy * dy + dz * dz); let s = state.get(o.key); if (!s || s.look !== o.look && !(s.look === 'heros')) { s = fresh(o.seed ?? Math.random()); s.look = o.look; state.set(o.key, s); }
    ball.center.set(o.x, o.y + 0.9, o.z); const shown = o.always || D < 14 || frustum.intersectsSphere(ball), k = o.scale ?? 1; if (!shown) { s.x = o.x; s.z = o.z; s.y = o.y; s.th = s.face = o.th; s.t += dt; s.qdt = 0; lift(s); return -1; }
    // real speed over the ground, turning and slowing down, as the eye would see them
    if (s.x === null || Math.hypot(o.x - s.x, o.z - s.z) > 3) { s.x = o.x; s.z = o.z; s.y = o.y; s.th = s.face = o.th; s.v = o.speed ?? 0; s.sx = s.sz = 0; lift(s); } const th = (s.face = o.always || o.fight || o.speed !== undefined ? o.th : s.face + clamp(wrap(o.th - s.face), -dt * (3 + 5 * Math.abs(wrap(o.th - s.face))), dt * (3 + 5 * Math.abs(wrap(o.th - s.face))))), vx = o.speed !== undefined ? Math.sin(o.th) * o.speed : (o.x - s.x) / dt, vz = o.speed !== undefined ? Math.cos(o.th) * o.speed : (o.z - s.z) / dt, v = o.speed ?? Math.hypot(vx, vz), fwd = vx * Math.sin(th) + vz * Math.cos(th), e = 1 - Math.exp(-dt * 10), ov = s.v; s.v += (Math.min(v, 13) - s.v) * e; s.w += (wrap(th - s.th) / dt - s.w) * (1 - Math.exp(-dt * 7)); s.ax += ((s.v - ov) / dt - s.ax) * (1 - Math.exp(-dt * 5)); { const e2 = 1 - Math.exp(-dt * 22); const gx = s.sx, gz = s.sz; s.sx += (vx - s.sx) * e2; s.sz += (vz - s.sz) * e2; const e3 = 1 - Math.exp(-dt * 11); s.acx += (clamp((s.sx - gx) / dt, -16, 16) - s.acx) * e3; s.acz += (clamp((s.sz - gz) / dt, -16, 16) - s.acz) * e3; } s.x = o.x; s.z = o.z; s.th = th; s.t += dt;
    const G = GAIT[o.look] || GAIT.civil2, phoning = o.weapon === 'phone', mode = o.mode || 'free', leg = L.leg * k;
    if (mode !== s.mode) { if (mode === 'chute') s.saddle = s.mode === 'moto' ? 0.28 : 0;      // thrown from a saddle: the fall is already under way
      const hit = mode === 'poing' || mode === 'pied' || mode === 'bat' || mode === 'knife'; if (s.mode) snap(s, mode === 'touche' ? 0.045 : hit ? 0.055 : mode === 'chute' ? 0.07 : mode === 'climb' ? 0.09 : s.mode === 'climb' ? 0.12 : mode === 'saut' ? 0.07 : mode === 'roll' ? 0.05 : s.mode === 'saut' ? 0.075 : s.mode === 'moto' || mode === 'moto' ? 0.13 : s.mode === 'chute' ? 0.15 : 0.1); if (s.mode === 'saut' && mode !== 'chute' && mode !== 'joints' && mode !== 'roll' && !o.jet) s.dv = Math.max(s.dv, clamp(-(s.lvy || 0) * 0.62, 0.6, 5)); if (hit) s.pu = s.v > 1.3; s.mode = mode; s.ct = 0; s.pick = Math.floor(Math.random() * 97); if (mode === 'touche') { const g = o.side ? 1 : -1; s.sv[0] -= 7.5 + Math.random() * 2; s.sv[1] += g * (4 + Math.random() * 3); s.sv[2] -= g * 3; s.sv[3] -= 1.6; } } else if (mode === 'poing' && o.t < s.lt - 0.3) { snap(s, 0.05); s.pick++; } s.lt = o.t || 0; s.ct += dt; if (mode === 'saut') s.lvy = o.vy || 0; const both = (a, b = a) => { s.con[0] = !!a; s.con[1] = !!b; }, stand = (n, u) => { const f = MM && MM.feet[n]; if (!f) return both(true); const c = f[clamp(Math.floor(u), 0, f.length - 1)]; both(c & 1, c & 2); }; both(true); s.warp = 1; s.mvx = s.mvz = 0;

    const rest = (I) => sample(I, s.t * I.fps, Q, hip);
    // The whole body tips about its feet: into a bend, forward to gather speed, back to lose it; the spine rights itself half way and the eyes stay level. x is to the left, z ahead
    const tipping = (V, most = 0.3) => {
      const al = Math.cos(th) * s.acx - Math.sin(th) * s.acz, af = Math.sin(th) * s.acx + Math.cos(th) * s.acz, w = sm(0.8, 2.6, V), e = 1 - Math.exp(-dt * 10); s.bank += (clamp(Math.atan(al / 9.81) * 0.62, -most, most) * w - s.bank) * e; s.tip += (clamp(Math.atan(af / 9.81) * 0.42, -0.2, 0.24) * sm(0.2, 1.6, V + Math.abs(af) * 0.1) - s.tip) * e;
      const b = s.bank, p = s.tip; if (Math.abs(b) + Math.abs(p) < 0.002) return; turn(0, 0, 0, 1, -b); turn(0, 1, 0, 0, p); hip[0] += Math.sin(b) * hip[1] * 0.92; hip[2] += Math.sin(p) * hip[1] * 0.8; hip[1] *= 1 - 0.5 * b * b - 0.12 * Math.max(0, -p); for (const i of [1, 2, 3]) turn(i, 0, 0, 1, b * 0.1); turn(A.neck, 0, 0, 1, b * 0.28); turn(A.head, 0, 0, 1, b * 0.34); if (p < 0) { turn(1, 1, 0, 0, -p * 0.5); turn(2, 1, 0, 0, -p * 0.4); }
    };
    // legs and body: standing, walking, running, chosen by the speed really covered
    const free = (V) => {
      const lib = !!MM && D < 45 && (o.always || o.fight || V > (s.lib ? 0.5 : 2.1)); if (lib !== s.lib) { s.lib = lib; snap(s, 0.1); if (lib) { s.rest = V < 0.2; s.m.u = MM.STAND; s.mt = 0; s.go = true; } }
      if (lib) return found(V);
      const W = clips[G.walk], Jg = clips.jog, Rn = clips.run, vw = W.stride * leg / W.dur, lo = vw * 1.25, r1 = sm(lo, Math.max(lo + 0.7, 2.5), V), r2 = sm(3.6, 5.4, V), st = (W.stride * (1 - r1) + (Jg.stride * (1 - r2) + Rn.stride * r2) * r1) * leg * (1 + 0.42 * sm(4, 10, V)) * (r1 < 1 ? clamp(0.62 + 0.38 * V / vw, 0.62, 1.12) : 1); s.ph = (s.ph + (fwd < -0.3 && o.speed === undefined ? -1 : 1) * V * dt / st + 1) % 1;
      const move = sm(0.08, vw * 0.5, V), I = clips[phoning ? 'idle' : G.idle[Math.floor(s.seed * 17) % G.idle.length]]; if (move < 1) rest(I); if (move > 0) { sample(W, s.ph * W.n, Q2, h2); if (move < 1) mixIn(Q2, h2, move); else { Q.set(Q2); hip[0] = h2[0]; hip[1] = h2[1]; hip[2] = h2[2]; } if (r1 > 0) { sample(Jg, s.ph * Jg.n, Q2, h2); mixIn(Q2, h2, r1 * (1 - r2 * 0.0)); if (r2 > 0) { sample(Rn, s.ph * Rn.n, Q2, h2); mixIn(Q2, h2, r2 * r1); } } }
      if (r1 > 0.5) stand(r2 > 0.5 ? 'run' : 'jog', s.ph * (r2 > 0.5 ? Rn : Jg).n); else if (move > 0.5) stand(G.walk, s.ph * W.n); if (move > 0.5) { s.mvx = 0; s.mvz = Math.max(0.31, V); }
      const big = 1 + 0.2 * sm(5, 10, V); if (big > 1) for (const b of [A.thighL, A.thighR, A.armL, A.armR]) { const c = Math.min(1, Math.abs(Q[b * 4 + 3])); if (b < 14) continue; const x = Q[b * 4] * big, y = Q[b * 4 + 1], z = Q[b * 4 + 2], l = 1 / Math.hypot(x, y, z, Q[b * 4 + 3]); Q[b * 4] = x * l; Q[b * 4 + 1] = y * l; Q[b * 4 + 2] = z * l; Q[b * 4 + 3] *= l; }
      tipping(V, 0.26); return move;
    };
    // getting about out of the library: the way ahead is known (the game tells it) or guessed from the last moments
    const found = (V) => {
      const cs = Math.cos(th), sn = Math.sin(th), lx = (X, Z) => cs * X - sn * Z, lz = (X, Z) => sn * X + cs * Z, way = s.way || (s.way = [0, 0, 0, 0, 0, 0, 0, 0, 0]), P = o.path;
      for (let i = 0; i < 3; i++) { const t = TIMES[i]; let X, Z, a; if (P) { X = P[i * 3]; Z = P[i * 3 + 1]; a = P[i * 3 + 2]; } else { const wa = clamp(s.w, -5, 5) * t * 0.8, c = Math.cos(wa / 2), q = Math.sin(wa / 2), f = V > 0.3 ? Math.max(0, 1 + clamp(s.ax, -9, 9) * t * 0.35 / V) : 1; X = (s.sx * c + s.sz * q) * t * f; Z = (-s.sx * q + s.sz * c) * t * f; a = wa; } way[i * 3] = lx(X, Z) / leg; way[i * 3 + 1] = lz(X, Z) / leg; way[i * 3 + 2] = a; }
      const want = Math.hypot(way[6], way[7]) * leg / 0.7, vel = [lx(s.sx, s.sz) / leg, lz(s.sx, s.sz) / leg], I = clips[phoning ? 'idle' : G.idle[Math.floor(s.seed * 17) % G.idle.length]];
      const ahead = Math.hypot(way[6] - way[3], way[7] - way[4]) * leg / (TIMES[2] - TIMES[1]), on = MM.fam(s.m), running = V > (on ? 1.75 : 2.05) && ahead > 1.8 && vel[1] * leg > V * 0.55;
      if (s.rest) { if (V > 0.3 || want > 0.45) { s.rest = false; s.tn = null; s.m.u = MM.STAND; s.m.m = s.ft[0].on && s.foot === 0; s.go = true; } }
      else if (V < 0.14 && want < 0.25) { s.still += dt; if ((s.still > 0.12 && Math.hypot(s.mo.v[0], s.mo.v[1]) < 0.22) || s.still > 0.55) { s.rest = true; s.still = 0; snap(s, 0.13); s.t = s.seed * 40; } } else s.still = 0;
      if (s.rest) {      // turning on the spot is done with steps: the recording goes as far round as the body does
        const wt = Math.abs(s.w), go = wt > 0.7; if (go && !s.tn) { s.tn = s.w > 0 ? 'turn_l' : 'turn_r'; s.tp = 0.08; snap(s, 0.11); } if (s.tn) { s.tp += Math.max(wt * dt / 1.5708, go ? 0 : dt / 0.8); if (s.tp >= 0.97) { if (go) s.tp = 0.08; else s.tn = null; snap(s, 0.12); } }
        if (s.tn) { const c = MM.clip[s.tn]; s.tm = s.tm || { u: 0, m: false }; s.tm.u = c.o + s.tp * (c.n - 1.01); MM.sample(s.tm, Q, hip, s.mo); both(s.mo.c[0], s.mo.c[1]); s.mo.v[0] = s.mo.v[1] = 0; } else rest(I); s.rate = 1; s.bank *= 1 - Math.min(1, dt * 8); s.tip *= 1 - Math.min(1, dt * 8); return 0;
      }
      if (on && running) { const g = MM.run(s.m, dt, V / leg); MM.sample(s.m, Q, hip, s.mo); s.warp = g.warp; s.rate = 1; s.mt = 0.05; s.mvx = 0; s.mvz = V; both(s.mo.c[0], s.mo.c[1]); tipping(V); return 1; }
      const going = MM.advance(s.m, dt * s.rate); s.mt -= dt; if (!going || s.mt <= 0 || s.go) { const F = running ? (c) => c.fam !== undefined || c.k === 'run_start' : (c) => c.fam === undefined || want > 1.7; if (MM.search(s.m, vel, way, !going || s.go || (on && !running), F)) snap(s, s.go ? 0.085 : on ? 0.12 : 0.1); s.go = false; s.mt = 0.1; }
      s.m.v = V / leg; MM.sample(s.m, Q, hip, s.mo); const cv = Math.hypot(s.mo.v[0], s.mo.v[1]) * leg, r = cv > 0.5 && V > 0.4 ? V / cv : 1, rt = clamp(Math.pow(r, 0.85), 0.8, 1.35); s.rate += (rt - s.rate) * (1 - Math.exp(-dt * 9)); s.warp = cv > 0.5 && V > 0.4 ? clamp(r / s.rate, 0.6, 1.5) : 1; s.mvx = s.mo.v[0] * leg; s.mvz = s.mo.v[1] * leg; both(s.mo.c[0], s.mo.c[1]);
      tipping(V); return sm(0.1, 1, V);
    };
    let limp = false, IKfoot = false, curl = 0.25;
    if (mode === 'joints') { fromJoints(L, o.P, true); limp = true; for (let i = 0; i < 3; i++) hip[i] /= L.leg; }
    else if (mode === 'moto' && o.ride.sit) { const r = o.ride, I = clips.sitC, sw = Math.sin(now * 2.3 + (s.seed ?? 0.5) * 40) * 0.012; sample(I, s.t * I.fps, Q, hip); hip[0] = 0; hip[1] = r.seat / k / L.leg; hip[2] = (r.back || 0) / k / L.leg; turn(1, 0, 0, 1, sw); turn(2, 0, 0, 1, sw); turn(A.head, 0, 0, 1, -sw * 1.5); }      // a passenger: sits, sways with the road
    else if (mode === 'moto') { const r = o.ride, I = clips.idle, sp = o.lean ?? 0.1; sample(I, s.t * I.fps * 0.6, Q, hip); hip[0] = (r.shift || 0) / k / L.leg; hip[1] = r.seat / k / L.leg; hip[2] = r.back / k / L.leg; qaxis(Q, 0, 1, 0, 0, sp * 0.3); for (const i of [1, 2, 3]) turn(i, 1, 0, 0, 0.05 + sp * 0.42); turn(A.neck, 1, 0, 0, -sp * 0.6); if (r.tilt) { turn(0, 0, 0, 1, r.tilt); for (const i of [1, 2, 3]) turn(i, 0, 0, 1, -r.tilt * 0.4); } turn(A.head, 1, 0, 0, -sp * (r.legs ? 0.5 : 0.75)); turn(A.head, 0, 0, 1, clamp((o.roll || 0) * -0.5, -0.3, 0.3)); curl = r.free ? 0.2 : 0.85; }
    else if (mode === 'kame_charge' || mode === 'kame_fire') { const g = clips.guard, f = mode === 'kame_fire'; sample(g, 0, Q, hip); hip[1] -= f ? 0.05 : 0.10; turn(1, 0, 1, 0, f ? 0.1 : -0.35); turn(2, 0, 1, 0, f ? 0.1 : -0.35); turn(3, 1, 0, 0, f ? 0.12 : 0.18); hip[0] += Math.sin(s.t * 60) * 0.004; curl = 0.12; }
    else if (mode === 'chute' || mode === 'releve') {
      const front = s.pick % 3 === 1, F = clips[front ? 'fallF' : 'fall'], Up = clips[front ? 'upF' : 'up'], up = o.up || 0; if (up > 0) { if (!s.wasUp) { snap(s, 0.16); s.wasUp = true; } sample(Up, up * (Up.n - 1), Q, hip); curl = 0.15; } else { s.wasUp = false; if (s.first === undefined || s.ct < dt * 1.5) s.first = 0; sample(F, (s.ct + (s.saddle || 0)) * F.fps * (front ? 1 : 1.25), Q, hip); } limp = up <= 0;
    }
    else if (mode === 'saut' && !o.jet && MM && MM.acts.leap && D < 45) {      // a leap out of the run off the foot that stood last, or a jump from both feet; the arc of the fall says how far it has come
      const vy = o.vy || 0; if (s.ct <= dt * 1.5) { s.leap = s.v > 1.9; s.vy0 = Math.max(2.4, vy); s.m.m = s.leap ? s.foot === 0 : s.seed > 0.5; s.u = vy > 0.5 ? 0 : 0.45; } const c = MM.acts[s.leap ? 'leap' : 'hop'], up = clamp((s.vy0 - vy) / (2 * s.vy0), 0, 1); s.u = Math.max(s.u, Math.min(s.u + dt * 3.2, up < 1 ? up * 0.92 : 0.92 + 0.02 * Math.sin(s.t * 7)));
      s.m.u = c.o + s.u * (c.n - 1.01); MM.sample(s.m, Q, hip, s.mo); hip[1] = 1.0 - 0.05 * sm(0.7, 1, s.u); hip[0] = 0; hip[2] = 0; if (up >= 1 && vy < -7) { const f = sm(-7, -14, vy); for (const [b, g] of [[A.armL, 1], [A.armR, -1]]) turn(b, 0, 0, 1, g * f * (0.7 + 0.2 * Math.sin(s.t * 11 + g))); } curl = 0.35; both(false);
    }
    else if (mode === 'climb' && MM && MM.acts[o.climb.kind]) {      // the recording of this way of climbing; the hips where the climber is (climb.js)
      const g = o.climb, c = MM.acts[g.kind]; if (s.held !== g.kind && s.ct > dt * 1.5) snap(s, 0.13); s.held = g.kind; s.m.m = false; s.m.v = 0; s.m.u = c.o + (g.kind === 'ladder' ? g.u * c.n : Math.min(g.u * MM.fps, c.n - 1.01)); MM.sample(s.m, Q, hip, s.mo); hip[1] += g.y / leg; hip[2] += g.z / leg; curl = g.kind === 'vault' ? 0.3 : g.kind === 'ledge' ? 0.55 * (1 - sm(1.4, 1.9, g.u)) + 0.25 : 0.95; both(false); s.rest = false; s.go = true;
    }
    else if (mode === 'roll' && MM && MM.acts.roll) { const c = MM.acts.roll; s.m.m = s.seed > 0.5; s.m.u = c.o + clamp(o.t, 0, 1) * (c.n - 1.01); MM.sample(s.m, Q, hip, s.mo); hip[0] = hip[2] = 0; curl = 0.4; both(false); }
    else if (mode === 'saut') { const J = clips.jump, u = o.jet ? 0.62 + 0.05 * Math.sin(s.t * 2.1) : clamp(0.62 - (o.vy || 0) * 0.055, 0.50, 0.86); sample(J, u * (J.n - 1), Q, hip); hip[1] = 1.0; hip[0] = hip[2] = 0; if (o.jet) { turn(0, 1, 0, 0, clamp(s.v * 0.035, 0, 0.75)); turn(0, 0, 0, 1, clamp(s.w * 0.12, -0.35, 0.35)); turn(A.thighL, 1, 0, 0, 0.35 + 0.08 * Math.sin(s.t * 1.7)); turn(A.thighR, 1, 0, 0, 0.5 + 0.08 * Math.sin(s.t * 1.7 + 1)); } curl = 0.35; }
    else if (mode === 'clip') { const c = clips[o.clip]; sample(c, (o.at01 !== undefined ? o.at01 * c.dur : s.t) * c.fps, Q, hip); curl = o.curl ?? 0.25; }
    else if (mode === 'assis') { sample(clips.sit, s.t * clips.sit.fps, Q, hip); if (o.chair) { hip[1] += 0.36 / (k * L.leg); hip[2] -= 0.04; } }
    else {
      const fight = ACT[mode], gun = o.weapon && !/bat|knife|lathi/.test(o.weapon), move = free(mode === 'garde' && s.v < 0.4 ? 0 : s.v); if (fight) s.guard = 2.4; else s.guard = Math.max(0, s.guard - dt);
      // fists up while there is something to fear, and for a moment after the last blow
      const wary = !fight && !gun && (mode === 'garde' || (mode === 'touche' && o.fight) || s.guard > 0) ? 1 : 0; s.wg += (wary - s.wg) * (1 - Math.exp(-dt * (wary ? 12 : 5))); if (fight) s.wg = 1;
      if (s.wg > 0.01 && !(fight && !s.pu)) { const g = clips[s.seed > 0.5 ? 'guard' : 'guard2'], still = 1 - sm(0.1, 0.45, move); sample(g, s.t * g.fps, Q2, h2); mixIn(Q2, h2, s.wg * (mode === 'garde' ? 0.88 : 0.74) * (1 - 0.75 * sm(2, 4, s.v)), UPPER); if (still > 0) mixIn(Q2, h2, s.wg * still, LOWER); if (still > 0.5) stand(s.seed > 0.5 ? 'guard' : 'guard2', (s.t * g.fps) % g.n); curl = 0.25 + 0.7 * s.wg; }
      if (fight) {
        const n = mode === 'pied' ? 'kick' + (1 + (o.variant ?? s.pick) % 3) : mode === 'bat' ? (s.pick % 2 ? 'bat' : 'bat2') : mode === 'knife' ? 'punchR3' : 'punch' + (o.side ? 'R' : 'L') + (1 + s.pick % 3), c = clips[n], h = c.hit * c.dur, t = o.t || 0, T = t < fight.tc ? h - fight.pre * (1 - t / fight.tc) : h + fight.post * (t - fight.tc) / (1 - fight.tc), legs = !fight.full && s.pu; sample(c, T * c.fps, Q2, h2); mixIn(Q2, h2, 1, legs ? UPPER : null); if (!legs) { stand(n, T * c.fps); s.warp = 1; s.mvx = s.mvz = 0; } curl = mode === 'pied' ? 0.8 : 1;
      }
    }
    // a second body language: springs that take blows, breath, eyes that follow the hero
    for (let i = 0; i < 4; i++) { s.sv[i] += (-s.sp[i] * 150 - s.sv[i] * 15) * dt; s.sp[i] += s.sv[i] * dt; } if (!limp && mode !== 'joints') {
      const [a, b, c, d] = s.sp; for (const i of [1, 2, 3]) { turn(i, 1, 0, 0, a * 0.42); turn(i, 0, 1, 0, b * 0.45); turn(i, 0, 0, 1, c * 0.4); } turn(A.neck, 1, 0, 0, a * 0.5); turn(A.head, 1, 0, 0, a * 0.6); turn(A.head, 0, 1, 0, b * 0.6); hip[1] += d * 0.12; if (s.dip > 0.002) { for (const i of [1, 2]) turn(i, 1, 0, 0, s.dip * 1.3); turn(A.neck, 1, 0, 0, -s.dip * 0.9); }
      const br = Math.sin(s.t * (1.7 + s.v * 0.25) + s.seed * 6) * (0.012 + 0.01 * sm(3, 8, s.v)); turn(3, 1, 0, 0, -br); turn(A.clavL, 0, 0, 1, br * 0.8); turn(A.clavR, 0, 0, 1, -br * 0.8);
      // the recordings were made with heads worn in all sorts of ways: whatever the body does, the eyes stay on the way ahead, and the neck takes up most of the bobbing
      if (D < 45 && (mode === 'free' || mode === 'assis' || mode === 'garde') && !s.wg) { hq0.set(Q.subarray(0, 4), 0); for (let i = 1; i <= A.head; i++) qmul(hq0, 0, hq0, 0, Q, i * 4); const g = Math.asin(clamp(2 * (hq0[1] * hq0[2] - hq0[3] * hq0[0]), -1, 1)) + 0.07; if (s.gz === undefined || dt > 0.09) s.gz = g; s.gz += (g - s.gz) * (1 - Math.exp(-dt * 3)); const c = clamp(s.gz * 0.92 + (g - s.gz) * 0.4, -0.5, 0.6); turn(A.neck, 1, 0, 0, c * 0.45); turn(A.head, 1, 0, 0, c * 0.55); } else s.gz = undefined;
      let ly = 0, lp = 0; if (o.lookAt && D < 40) { const ex = o.lookAt[0] - o.x, ez = o.lookAt[2] - o.z, r = Math.hypot(ex, ez), y = wrap(Math.atan2(ex, ez) - th); if (r > 0.4 && r < (o.lookFar || 6) && Math.abs(y) < 1.9) { ly = clamp(y, -1.15, 1.15); lp = clamp(-Math.atan2(o.lookAt[1] - o.y - 1.55, r), -0.5, 0.5); } } const am = clamp(o.aim || 0, -1.3, 1.3); if (o.aim !== undefined) { s.aim = (s.aim || 0) + (am - (s.aim || 0)) * (1 - Math.exp(-dt * 11)); if (Math.abs(s.aim) > 0.004) for (const [b, g] of [[1, 0.08], [2, 0.11], [3, 0.13]]) turn(b, 0, 1, 0, s.aim * g); if (!o.lookAt) ly = clamp(am * 0.85, -1.1, 1.1); } if (phoning) { ly = -0.12; lp = 0.62; } const f = 1 - Math.exp(-dt * (o.aim ? 11 : 5)); s.hy += (ly - s.hy) * f; s.hp += (lp - s.hp) * f; if (Math.abs(s.hy) + Math.abs(s.hp) > 0.002) { turn(3, 0, 1, 0, s.hy * 0.16); turn(A.neck, 0, 1, 0, s.hy * 0.36); turn(A.head, 0, 1, 0, s.hy * 0.42); turn(A.neck, 1, 0, 0, s.hp * 0.4); turn(A.head, 1, 0, 0, s.hp * 0.5); }
    }
    if (o.twist && !limp && mode !== 'joints') { for (const i of [1, 2, 3]) turn(i, 0, 1, 0, o.twist * 0.3); turn(A.neck, 0, 1, 0, o.twist * 0.1); }
    flow(s);
    { const Y = 1.3863 / 0.075, e = Math.exp(-Y * dt), j = s.dv + s.dip * Y; s.dip = e * (s.dip + j * dt); s.dv = e * (s.dv - j * Y * dt); s.dip = Math.min(0.3, s.dip); const dy = s.y === undefined ? 0 : o.y - s.y; s.yo = (mode === 'free' || fightOr(mode)) && Math.abs(dy) < 0.6 && Math.abs(dy) > 0.004 ? clamp(s.yo - dy, -0.4, 0.4) : s.yo; s.yo *= Math.exp(-dt * 11); s.y = o.y; }
    hip[0] *= L.leg; hip[1] *= L.leg; hip[2] *= L.leg; if (!(mode === 'joints')) { hip[0] += L.hip[0]; } chain(L);
    const E = (b) => at(A[b]);
    if (mode === 'moto' && o.ride) { const r = o.ride, i = 1 / k; for (const [q, g] of [['L', 1], ['R', -1]]) { const n = g > 0 ? 0 : 1, h = r.legs ? r.hand[n] : null, arm = !r.sit || (r.hold && g > 0), p = r.legs ? r.foot[n] : null, hq = h ? handTurn(L, q, unit([g * 0.42, -0.55, 0.72]), unit([-g * 0.45, 0.35, 0.82])) : r.free ? handTurn(L, q, unit([-g * 0.2, -0.45, 1]), unit([-g, 0.2, 0.2])) : handTurn(L, q, unit([-g * 0.25, -0.35, 1]), unit([-g, 0.25, 0.1])); if (arm) reach(L, A['arm' + q], A['fore' + q], A['hand' + q], wrist(L, q, hq, h ? [h[0] * i, h[1] * i, h[2] * i] : [g * r.hands[0] * i, r.hands[1] * i, r.hands[2] * i]), unit([g * 0.75, -0.6, -0.35]), 1, hq); const t = p ? p[3] : 0.12, C = Math.cos(t), N = Math.sin(t); qaxis(tq, 12, 1, 0, 0, t); reach(L, A['thigh' + q], A['calf' + q], A['foot' + q], p ? [p[0] * i, p[1] * i + 0.095 * C + 0.115 * N, p[2] * i - 0.115 * C + 0.095 * N] : [g * r.feet[0] * i, r.feet[1] * i + 0.085, r.feet[2] * i], p ? unit([g * 0.10, 0.75, 0.75]) : unit([g * 0.28, 0.75, 0.75]), 1, tq.slice(12, 16)); Sq.copyWithin(A['ball' + q] * 4, A['foot' + q] * 4, A['foot' + q] * 4 + 4); rechain(L, 0, [A['ball' + q]]); } }
    if (mode === 'kame_charge' || mode === 'kame_fire') { const f = mode === 'kame_fire', c = f ? [0, 1.30, 0.62] : [-0.24, 0.98, 0.12]; for (const [q, g] of [['L', 1], ['R', -1]]) { const hq = f ? handTurn(L, q, unit([g * 0.25, 0.9 * g, 0.45]), unit([-g * 0.9, 0.3, 0.3])) : handTurn(L, q, unit([-0.55, g * 0.75, 0.3]), unit([0.2, 0.3, 0.9])); reach(L, A['arm' + q], A['fore' + q], A['hand' + q], [c[0] + (f ? g * 0.05 : 0), c[1] + g * 0.085, c[2] - (f ? 0.08 : 0.02)], unit([g * 0.7, -0.7, -0.1]), 1, hq); } }
    if (mode === 'assis' && o.chair) for (const [q, g] of [['L', 1], ['R', -1]]) { const w = (s.seed ?? 0.5) * 0.12; reach(L, A['thigh' + q], A['calf' + q], A['foot' + q], [g * (0.11 + w), 0.085, 0.36 + (g > 0 ? w : -w) * 0.8], unit([g * 0.12, 0.7, 0.7]), 1, IDQ); Sq.copyWithin(A['ball' + q] * 4, A['foot' + q] * 4, A['foot' + q] * 4 + 4); rechain(L, 0, [A['ball' + q]]); }
    if (o.climb && mode === 'climb') {      // hands round the rung, balls of the feet on it; on a wall what the recording leaves open
      const g = o.climb, i1 = 1 / k, rung = g.kind === 'ladder'; for (const [q, i, sd] of [['L', 0, 1], ['R', 1, -1]]) {
        const h = g.hands[i], f = g.feet[i]; if (h && h[3] > 0.01) { const hq = rung ? handTurn(L, q, unit([-sd * 0.12, 0.62, 0.78]), unit([-sd, 0.1, 0])) : handTurn(L, q, unit([-sd * 0.3, -0.2, 0.93]), unit([-sd, 0.1, 0.1])); reach(L, A['arm' + q], A['fore' + q], A['hand' + q], wrist(L, q, hq, [h[0] * i1, h[1] * i1, h[2] * i1]), unit([sd * 0.55, -0.8, -0.25]), h[3], hq); }
        if (f && f[3] > 0.01) { const t = rung ? 0.16 : -0.05, C = Math.cos(t), N = Math.sin(t); qaxis(tq, 12, 1, 0, 0, t); reach(L, A['thigh' + q], A['calf' + q], A['foot' + q], [f[0] * i1, f[1] * i1 + 0.09 * C + 0.12 * N, f[2] * i1 - (rung ? 0.12 : 0.03) * C], unit([sd * 0.32, 0.35, 0.9]), f[3], tq.slice(12, 16)); if (f[3] > 0.5) { Sq.copyWithin(A['ball' + q] * 4, A['foot' + q] * 4, A['foot' + q] * 4 + 4); rechain(L, 0, [A['ball' + q]]); } }
      }
    }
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
    // soles on the ground: near by every foot is worked out, further off the whole person is set down
    if (mode === 'roll') { let low = 0; for (let b = 0; b < NA; b++) low = Math.min(low, O[b * 3 + 1] - (b === A.head ? 0.13 : b < 6 ? 0.12 : 0.06)); for (let b = 0; b < NA; b++) O[b * 3 + 1] -= low; }
    const near_ = MM && D < NEAR && !limp && mode !== 'moto' && mode !== 'roll' && mode !== 'saut' && !o.climb && mode !== 'assis' && mode !== 'joints' && mode !== 'releve' && mode !== 'chute' && !o.noik; if (near_) plant(o, s, L, k, th, s.v); else { lift(s); s.pd = 0; if (mode === 'saut') s.yo = 0; }
    if (!near_ && !limp && mode !== 'moto' && mode !== 'saut' && mode !== 'roll' && !o.climb && mode !== 'assis') { let low = 9; for (const q of 'LR') { for (const [b, t] of [['foot', [L.J[A['foot' + q]][0], 0, L.J[A['foot' + q]][2] - 0.05]], ['ball', [L.J[A['ball' + q]][0], 0, L.J[A['ball' + q]][2]]], ['ball', [L.tip[q === 'L' ? 3 : 4][0], 0.004, L.tip[q === 'L' ? 3 : 4][2]]]]) { const i = A[b + q], j = L.J[i]; qrot(tv, 0, Sq, i * 4, t[0] - j[0], t[1] - j[1], t[2] - j[2]); low = Math.min(low, O[i * 3 + 1] + tv[1]); } } if (mode !== 'releve' && mode !== 'chute' && low > -0.35 && low < 0.35 && (s.v < 2.6 || low < 0)) { const m = s.v < 2.2 || low < 0 ? 1 : 0; for (let b = 0; b < NA; b++) O[b * 3 + 1] -= low * m; } }
    const cq = 1 - Math.exp(-dt * 18); s.curlR += (curl - s.curlR) * cq; s.curlL += ((o.weapon === 'bat' || o.weapon === 'knife' || o.weapon === 'lathi') && mode !== 'bat' ? 0.4 - s.curlL : curl - s.curlL) * cq; s.O = s.O || new Float32Array(NA * 3); s.O.set(O); s.S = s.S || new Float32Array(NA * 4); s.S.set(Sq); s.at = [o.x, o.y, o.z, th, o.roll || 0, k]; s.L = L; if (s.dyes === undefined) s.dyes = dyeOf(o.look, s.seed);
    const lod = o.always ? 0 : D < near ? 0 : D < mid ? 1 : 2; return write(L, s, o.x, o.y, o.z, th, o.roll || 0, k, o.tint === undefined ? s.dyes : o.tint, lod);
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
  return { ready, load, begin, commit, person, socket, joint, looks, state, get man() { return man; }, get clips() { return clips; }, get motion() { return MM; }, get rows() { return rows; }, bones };
}
