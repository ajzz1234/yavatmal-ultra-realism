// The town's two-wheelers (blender/twowheelers.py): commuter motorcycle, the hero's own RX 100, the big Bullet, scooter and moped. Those that stand about and those in the traffic are drawn many at a time in two
// levels of detail; the hero's in parts: the handlebar turns, the wheels roll, the fork dives, the side stand folds. Any paint, lacquered.
import { moves } from './moves.js';
import { THREE, RICH, TOUCH, asset, bin, json, unpackMesh, lit, grounded } from './core.js';
import { lampMesh } from './fleet.js';
import { attribute, uniform, vec3, vec4, float, normalWorld, select, varying, smoothstep, uv, length, max } from 'three/tsl';
import { mirrored } from './cars.js';
const { hypot, sin, cos } = Math, NEAR = RICH ? 20 : TOUCH ? 8.5 : 14;
export const BIKE = { rx: 'rx', moto: 'moto', bullet: 'bullet', scoot: 'scooter', scooter: 'scooter', moped: 'moped' };
const inks = (...L) => L.map((h) => new THREE.Color(h)), PAINT = { rx: inks(0x86090f), bullet: inks(0x0a0a0c, 0x0a0a0c, 0x4a0a10, 0x0a0a0c, 0x14281c, 0x0a0a0c, 0x23262b), moto: inks(0x7d0f12, 0x0d0e10, 0x12295c, 0x0d0e10, 0x8f1114, 0x15391f, 0x2c2f33), scooter: inks(0xdcdcd6, 0x8c1a20, 0x2a5f8c, 0x9a9ea2, 0xdcdcd6, 0x15171a, 0xb9822a, 0x2f6b66), moped: inks(0x14306e, 0x8a1216, 0x0e4a34, 0x15171a, 0x14306e) };
export const bikePaint = (kind, n) => { const L = PAINT[kind]; return L[Math.abs(Math.floor(n * 7.31 + 1)) % L.length]; };

let pack = null, SHADE = null; export const loadBikes = () => pack || (pack = (async () => {
  const [b, m] = await Promise.all([bin(asset('models/twowheelers.bin.gz')), json(asset('models/twowheelers.json'))]), own = {}, geo = (n) => own[n] || (own[n] = unpackMesh(b, m.meshes[n]));
  // paint: what the painted parts are painted with (layer 200 and more), a colour of the machine
  const make = (paint) => {
    const t = attribute('tcol', 'vec4'), on = varying(smoothstep(150, 151, attribute('layer', 'float')), 'vBikeOn'), metal = varying(attribute('layer', 'float').div(100), 'vBikeMetal'), mat = new THREE.MeshPhysicalNodeMaterial(); mat.name = 'TwoWheeler';
    const base = t.rgb.mul(t.rgb), g = mirrored(normalWorld, 0.8), m_ = metal.sub(on.mul(2)); mat.colorNode = vec4(select(on.greaterThan(0.5), paint.mul(base), base), 1); mat.roughnessNode = t.a; mat.metalnessNode = m_.clamp(0, 1); mat.clearcoat = 1; mat.clearcoatRoughness = 0.05; mat.clearcoatNode = on.mul(g.w.mul(0.75).oneMinus()); mat.emissiveNode = g.rgb.mul(max(on, m_.mul(on.oneMinus()).mul(2.2))).mul(1.2); return grounded(lit(mat, null, normalWorld));
  };
  return { info: m.info, geo, many: make(attribute('paint', 'vec3')), solo(c) { const u = uniform(new THREE.Color().copy(c)), k = make(u); k.userData.paint = u; return k; }, whole: (kind) => own['=' + kind] || (own['=' + kind] = join([[geo(kind + '_near'), 0, 0, 0], [geo(kind + '_near_f'), 0, m.info[kind].front[1], m.info[kind].front[0]], [geo(kind + '_near_r'), 0, m.info[kind].back[1], m.info[kind].back[0]], [geo(kind + '_stand'), ...m.info[kind].stand]])) };
})().catch((e) => { pack = null; throw e; }));
function join(L) {
  let n = 0, m = 0; for (const [g] of L) { n += g.attributes.position.count; m += g.index.count; } const out = new THREE.BufferGeometry(), idx = new Uint32Array(m), A = {}; for (const [k, a] of Object.entries(L[0][0].attributes)) A[k] = [new Float32Array(n * a.itemSize), a.itemSize]; let v = 0, i = 0;
  for (const [g, x, y, z] of L) { const c = g.attributes.position.count; for (const k in A) { const a = g.attributes[k], [T, w] = A[k]; for (let q = 0; q < c; q++) for (let j = 0; j < w; j++) T[(v + q) * w + j] = a.getComponent(q, j); } const P = A.position[0]; for (let q = v; q < v + c; q++) { P[q * 3] += x; P[q * 3 + 1] += y; P[q * 3 + 2] += z; } const I = g.index.array; for (let q = 0; q < I.length; q++) idx[i++] = I[q] + v; v += c; }
  for (const k in A) out.setAttribute(k, new THREE.BufferAttribute(...A[k])); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
export const shade = () => { if (!SHADE) { SHADE = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); const d = length(uv().mul(2).sub(1)); SHADE.colorNode = vec4(0, 0, 0, smoothstep(1, 0.15, d).mul(0.6)); } return SHADE; };
// the shade a two-wheeler stands in: soft under the machine, deep where each tyre meets the road. [width, length, z, x] of every patch
export const patches = (L) => { const p = [], u = [], x = []; L.forEach(([w, l, z, m = 0], i) => { const y = 0.012 + (i ? 0.002 : 0); for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { p.push(m + a * w / 2, y, z - b * l / 2); u.push(a * 0.5 + 0.5, b * 0.5 + 0.5); } const o = i * 4; x.push(o, o + 2, o + 1, o + 2, o + 3, o + 1); }); const g = new THREE.BufferGeometry(); g.type = 'PlaneGeometry'; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(x); return g; };
const under = (s, I) => patches([[s[0] * 0.95, s[2] * 1.08, 0], [0.34, 0.80, I.front[0]], [0.34, 0.80, I.back[0]]]);

// many at a time, behind the same doors as a fleet of showcase/vehicles.js. moving: in the traffic, set anew for each picture; otherwise they stand where they were put
export async function bikeFleet(scene, kind, count, { moving = false } = {}) {
  const C = await loadBikes(), I = C.info[kind], dyn = (a) => { a.setUsage(THREE.DynamicDrawUsage); return a; };
  const mk = (src, mat, shadow = true, order = 0) => { const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); const im = new THREE.InstancedMesh(g, mat, count); if (mat === C.many) g.setAttribute('paint', dyn(new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3))); dyn(im.instanceMatrix); im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = order; im.count = 0; im.visible = false; scene.add(im); return im; };
  const near = moving ? ['_near', '_near_f', '_near_r'].map((n) => mk(C.geo(kind + n), C.many)) : [mk(C.whole(kind), C.many)], far = mk(C.geo(kind + '_far'), C.many); far.userData.far = 1;
  C.geo(kind + '_far').computeBoundingBox(); const size = C.geo(kind + '_far').boundingBox.getSize(new THREE.Vector3()).toArray(), dark = mk(under(size, I), shade(), false, 1), lamps = moving ? lampMesh(size, count, true, I.lamps) : null; dark.userData.far = 1; if (lamps) { lamps.visible = false; lamps.userData.far = 1; scene.add(lamps); }
  const O = new THREE.Object3D(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), S = Array.from({ length: count }, (_, i) => ({ x: 0, y: -50, z: 0, yaw: 0, lean: 0, sc: 1, turn: 0, c: bikePaint(kind, i) })), eye = { x: 0, z: 0 };
  const put = (im, k, m, c) => { im.setMatrixAt(k, m); const p = im.geometry.attributes.paint; if (p) p.setXYZ(k, c.r, c.g, c.b); }, send = (im, n) => { im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; const p = im.geometry.attributes.paint; if (p) p.needsUpdate = true; } };
  const pose = (s) => { O.position.set(s.x, s.y, s.z); O.rotation.set(0, s.yaw, s.lean, 'YXZ'); O.scale.setScalar(s.sc || 1); O.updateMatrix(); return O.matrix; };
  function show(list) {
    let a = 0, b = 0, c = 0; for (const s of list) {
      const m = pose(s), d = hypot(s.x - eye.x, s.z - eye.z); if (moving && d < 95) moves.at(kind, s.x, s.y, s.z, s.yaw, 0.5, 1.9, size[2] / 2 + 0.1); if (d < NEAR) { put(near[0], a, m, s.c); if (moving) for (const [q, e, r] of [[1, I.front, I.rf], [2, I.back, I.rr]]) put(near[q], a, M.multiplyMatrices(m, T.makeRotationX((s.turn / r) % 6.283185).setPosition(0, e[1], e[0])), s.c); a++; } else put(far, b++, m, s.c);
      if (lamps) lamps.setMatrixAt(c, m); O.rotation.set(0, s.yaw, 0); O.updateMatrix(); dark.setMatrixAt(c, O.matrix); c++;
    } for (const im of near) send(im, a); send(far, b); send(dark, c); if (lamps) send(lamps, c); f.shown = [a, b];
  }
  const f = {
    two: kind, info: I, count, size, meshes: [...near, far, dark, ...(lamps ? [lamps] : [])], glb: true, paintable: true, stored: [], colour: (i) => S[i].c, dye(i, c) { S[i].c = c; },
    // (moving: the seventh number is how far it has rolled, in metres; standing: the size)
    set(i, x, y, z, yaw, lean = 0, n = moving ? 0 : 1) { const s = S[i]; s.x = x; s.y = y; s.z = z; s.yaw = yaw; s.lean = lean; if (moving) s.turn = n; else { s.sc = n; this.stored[i] = [x, y, z, yaw, lean, n]; } },
    tint(i, c) { if (moving) S[i].c = bikePaint(kind, c.r * 7 + c.g * 11 + c.b * 5); }, hide() {}, commit() {}, eye(c) { eye.x = c.position.x; eye.z = c.position.z; }, draw(n) { show(S.slice(0, n)); },
    cull(cx, cz, R) { eye.x = cx; eye.z = cz; const L = []; for (let i = 0; i < this.stored.length; i++) { const q = this.stored[i]; if (!q || hypot(q[0] - cx, q[2] - cz) > R) continue; const s = S[i]; [s.x, s.y, s.z, s.yaw, s.lean] = q; s.sc = q[5]; L.push(s); } show(L); },
    // one of them as plain meshes, to be knocked over or bent
    partsOf: (i, m) => [{ geo: C.whole(kind), mat: C.solo(S[i].c), m }], plain: () => ({ geo: C.whole(kind), mat: C.solo(PAINT[kind][0]) }),
  }; return f;
}

// ---- those that the hero has to do with, in parts
export async function createBike(scene, max_ = 3) {
  const C = await loadBikes(), sets = {}, B = new THREE.Matrix4(), P = new THREE.Matrix4(), F = new THREE.Matrix4(), W = new THREE.Matrix4(), T = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), ax = new THREE.Vector3(), PARTS = ['body', 'front', 'wheel_f', 'wheel_r', 'stand'];
  function parts(kind) {
    if (sets[kind]) return sets[kind]; const L = {}; for (const n of PARTS) { const src = C.geo(kind + '_' + n), g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.setAttribute('paint', new THREE.InstancedBufferAttribute(new Float32Array(max_ * 3), 3)); const im = L[n] = new THREE.InstancedMesh(g, C.many, max_); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.visible = false; scene.add(im); }
    const s = C.geo(kind + '_far'); s.computeBoundingBox(); const l = L.lamps = lampMesh(s.boundingBox.getSize(V).toArray(), max_, true, C.info[kind].lamps); l.count = 0; l.visible = false; scene.add(l);
    const z = s.boundingBox.getSize(V), I = C.info[kind]; for (const [n, q] of [['dark', [z.x * 0.95, z.z * 1.08, 0]], ['pad_f', [0.34, 0.80, I.front[0]]], ['pad_r', [0.34, 0.80, I.back[0]]]]) { const im = L[n] = new THREE.InstancedMesh(patches([q]), shade(), max_); im.renderOrder = 1; im.frustumCulled = false; im.count = 0; im.visible = false; scene.add(im); } return (sets[kind] = L);
  }
  const put = (L, n, m, c) => { const im = L[n], k = im.count++; im.setMatrixAt(k, m); if (c) im.geometry.attributes.paint.setXYZ(k, c.r, c.g, c.b); }, at = (x, y, z, rx = 0) => T.makeRotationX(rx).setPosition(x, y, z);
  // the machine tipped about its back wheel (rear > 0: the front in the air) or its front one; nod: the springs, front down
  const tip = (I, rear, nod, out) => { out.identity(); if (nod) { out.makeRotationX(nod).setPosition(0, 0.3 - 0.3 * cos(nod), -0.3 * sin(nod)); } if (rear) { const z = rear > 0 ? I.back[0] : I.front[0], r = rear > 0 ? I.rr : I.rf; F.makeRotationX(-rear); V.set(0, r, z).applyMatrix4(F); F.setPosition(0, r - V.y, z - V.z); out.premultiply(F); } return out; };
  const D = new THREE.Matrix4(), turnFront = (I, a, out) => { ax.set(0, I.steer[3], I.steer[2]); out.makeRotationAxis(ax, a); V.set(0, I.steer[1], I.steer[0]).applyMatrix4(out); out.setPosition(-V.x, I.steer[1] - V.y, I.steer[0] - V.z); return out; };
  return {
    info: C.info, begin() { for (const k in sets) for (const n in sets[k]) sets[k][n].count = 0; },
    // s: { kind, x, y, z, yaw, roll, rear, nod, steer, turn (metres rolled), spinR (more turns of the back wheel), stand (0 up, 1 down), paint }
    add(s) {
      const I = C.info[s.kind], L = parts(s.kind); if (L.body.count >= max_) return; moves.at('own' + s.kind, s.x, s.y, s.z, s.yaw, 0.6, 1.9, 1.15); const c = s.paint || PAINT[s.kind][0]; B.compose(V.set(s.x, s.y, s.z), Q.setFromEuler(E.set(0, s.yaw, s.roll || 0)), one); tip(I, s.rear || 0, s.nod || 0, P); P.premultiply(B); put(L, 'body', P, c); if (L.lamps) { L.lamps.setMatrixAt(L.lamps.count++, P); }
      turnFront(I, s.steer || 0, D); W.multiplyMatrices(P, D); put(L, 'front', W, c); tip(I, s.rear || 0, 0, P); P.premultiply(B); F.copy(D); W.multiplyMatrices(P, F); put(L, 'wheel_f', W.multiply(at(0, I.front[1], I.front[0], ((s.turn || 0) / I.rf) % 6.283185)), c); put(L, 'wheel_r', W.multiplyMatrices(P, at(0, I.back[1], I.back[0], ((s.turn || 0) / I.rr + (s.spinR || 0)) % 6.283185)), c);
      if (!(s.air > 0.25)) { B.compose(V.set(s.x, s.y - (s.air || 0), s.z), Q.setFromEuler(E.set(0, s.yaw, 0)), one); put(L, 'dark', B); if (!s.air && Math.abs(s.roll || 0) < 0.95) { if (!(s.rear > 0.04)) put(L, 'pad_f', B); if (!(s.rear < -0.04)) put(L, 'pad_r', B); } B.compose(V.set(s.x, s.y, s.z), Q.setFromEuler(E.set(0, s.yaw, s.roll || 0)), one); }
      tip(I, s.rear || 0, s.nod || 0, P); P.premultiply(B); put(L, 'stand', W.multiplyMatrices(P, at(...I.stand, 1.42 * (1 - (s.stand || 0)))), c);
    },
    // the frame of the machine itself, for whatever is tied on to it: it leans, dips and rears with it
    body(s, out) { tip(C.info[s.kind], s.rear || 0, s.nod || 0, P); return out.compose(V.set(s.x, s.y, s.z), Q.setFromEuler(E.set(0, s.yaw, s.roll || 0)), one).multiply(P); },
    end() { for (const k in sets) for (const n in sets[k]) { const im = sets[k][n]; im.visible = im.count > 0; if (im.count) { im.instanceMatrix.needsUpdate = true; const p = im.geometry.attributes.paint; if (p) p.needsUpdate = true; } } },
    // where the rider touches it, in its own frame: grips (with the way the bar runs), pegs, seat, for this turn of the handlebar and this tilt
    touch(s, out) {
      const I = C.info[s.kind], a = s.steer || 0; tip(I, s.rear || 0, s.nod || 0, P); turnFront(I, a, D); D.premultiply(P); for (const [i, g] of [[0, 1], [1, -1]]) { V.set(g * I.grip[0], I.grip[1], I.grip[2]).applyMatrix4(D); out.hand[i] = [V.x, V.y, V.z]; V.set(-g * I.bar[0], -I.bar[1], -I.bar[2]).transformDirection(D); out.thumb[i] = [V.x, V.y, V.z]; V.set(g * I.peg[0], I.peg[1], I.peg[2]).applyMatrix4(P); out.foot[i] = [V.x, V.y, V.z, 0.08 - (s.rear || 0)]; }
      V.set(0, I.seat[0], I.seat[1]).applyMatrix4(P); out.seat = [V.y, V.z]; return out;
    },
  };
}
export const RIDER = {}; loadBikes().then((C) => { for (const [k, I] of Object.entries(C.info)) RIDER[k] = { seat: I.seat[0] + 0.095, back: I.seat[1], hands: I.grip, feet: [I.peg[0], I.peg[1], I.peg[2]] }, RIDER[k + '_2'] = { seat: I.pillion[0] + 0.095, back: I.pillion[1], hands: [0.13, I.pillion[0] + 0.12, I.pillion[1] + 0.27], feet: I.peg2, free: true }; }, () => {});
