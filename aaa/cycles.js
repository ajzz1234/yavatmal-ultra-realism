// The Indian roadster and the cycle rickshaw (blender/bicycles.py): the ones that stand about, in one piece each, and the one being ridden, in parts that turn.
import { shade, patches } from './bikes.js';
import { moves } from './moves.js';
import { THREE, asset, bin, json, unpackMesh, lit, grounded } from './core.js';
import { attribute, vec4, normalWorld } from 'three/tsl';
const { sin, cos, PI } = Math, NEAR = 22;
let pack = null; export const loadCycles = () => pack || (pack = (async () => {
  const [b, m] = await Promise.all([bin(asset('models/cycles.bin')), json(asset('models/cycles.json'))]), c = attribute('tcol', 'vec4'), mat = new THREE.MeshStandardNodeMaterial(); mat.colorNode = vec4(c.rgb.mul(c.rgb), 1); mat.roughnessNode = c.a; mat.metalnessNode = attribute('layer', 'float').div(100); grounded(lit(mat, null, normalWorld));
  const own = {}, geo = (n) => own[n] || (own[n] = unpackMesh(b, m.meshes[n])), I = m.info; return { mat, geo, I, whole: (kind) => own['=' + kind] || (own['=' + kind] = join(assembly(kind, I).map(([n, x, y, z]) => [geo(n), x, y, z]))) };
})().catch((e) => { pack = null; throw e; }));
// what goes where when it stands: [part, x, y, z]
function assembly(kind, I) { const cab = kind === 'pedicab', d = cab ? I.cab.shift : 0, [Z, Y] = I.crank; return [[cab ? 'cab' : 'frame', 0, 0, 0], ['front', 0, 0, d], ['wheel', 0, I.front[1], I.front[0] + d], ...(cab ? [['wheel', I.cab.track, I.wheel, I.cab.axle], ['wheel', -I.cab.track, I.wheel, I.cab.axle]] : [['wheel', 0, I.back[1], I.back[0]], ['stand', 0, I.back[1], I.back[0]]]), ['crank', 0, Y, Z + d], ['pedal', I.pedal, Y, Z + d + I.arm], ['pedal', -I.pedal, Y, Z + d - I.arm]]; }
function join(L) {
  let n = 0, m = 0; for (const [g] of L) { n += g.attributes.position.count; m += g.index.count; } const out = new THREE.BufferGeometry(), idx = new Uint32Array(m), A = {}; for (const [k, a] of Object.entries(L[0][0].attributes)) A[k] = [new Float32Array(n * a.itemSize), a.itemSize]; let v = 0, i = 0;
  for (const [g, x, y, z] of L) { for (const k in A) A[k][0].set(g.attributes[k].array, v * A[k][1]); const P = A.position[0], c = g.attributes.position.count; for (let q = v; q < v + c; q++) { P[q * 3] += x; P[q * 3 + 1] += y; P[q * 3 + 2] += z; } const I = g.index.array; for (let q = 0; q < I.length; q++) idx[i++] = I[q] + v; v += c; }
  for (const k in A) out.setAttribute(k, new THREE.BufferAttribute(...A[k])); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}

const under = (cab, I) => patches(cab ? [[1.0, 2.3, -0.1], [0.25, 0.64, I.front[0] + I.cab.shift], [0.25, 0.64, I.cab.axle, I.cab.track], [0.25, 0.64, I.cab.axle, -I.cab.track]] : [[0.5, 1.7, 0], [0.25, 0.64, I.front[0]], [0.25, 0.64, I.back[0]]]);
// the ones that are parked: the same doors as a fleet of showcase/vehicles.js; near by in full, further off with fewer faces
export async function cycleFleet(scene, kind, count) {
  const C = await loadCycles(), ims = [C.whole(kind), C.geo(kind === 'pedicab' ? 'cab_far' : 'cycle_far')].map((g, i) => { const im = new THREE.InstancedMesh(g, C.mat, count); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.far = i; scene.add(im); return im; }), O = new THREE.Object3D();
  const dark = new THREE.InstancedMesh(under(kind === 'pedicab', C.I), shade(), count); dark.renderOrder = 1; dark.frustumCulled = false; dark.userData.far = 1; scene.add(dark); let nd = 0;
  ims[0].geometry.computeBoundingBox(); const s = ims[0].geometry.boundingBox.getSize(new THREE.Vector3()), pose = (it) => { O.position.set(it[0], it[1], it[2]); O.rotation.set(0, it[3], it[4], 'YXZ'); O.scale.setScalar(it[5]); O.updateMatrix(); return O.matrix; };
  return {
    count, meshes: [...ims, dark], glb: true, size: [s.x, s.y, s.z], stored: [], hide() {}, commit() {}, set(i, x, y, z, yaw, lean = 0, sc = 1) { this.stored[i] = [x, y, z, yaw, lean, sc]; },
    cull(cx, cz, R) { const n = [0, 0]; nd = 0; for (const it of this.stored) { if (!it) continue; const d = Math.hypot(it[0] - cx, it[2] - cz); if (d > R) continue; const k = d < NEAR ? 0 : 1; ims[k].setMatrixAt(n[k]++, pose(it)); O.rotation.set(0, it[3], 0); O.updateMatrix(); dark.setMatrixAt(nd++, O.matrix); } dark.count = nd; dark.instanceMatrix.needsUpdate = true; ims.forEach((im, k) => { im.count = n[k]; im.instanceMatrix.needsUpdate = true; }); },
  };
}

// the one under the hero. s: { kind, x, y, z, yaw, roll, pitch, steer, spin, crank, stand (0 up, 1 down), foot: [left, right] pitch of the pedals }
export async function createCycle(scene) {
  const C = await loadCycles(), I = C.I, M = {}, B = new THREE.Matrix4(), F = new THREE.Matrix4(), W = new THREE.Matrix4(), T = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), axis = new THREE.Vector3(0, I.steer[3], I.steer[2]);
  for (const [n, k] of [['frame', 1], ['cab', 1], ['front', 1], ['wheel', 3], ['crank', 1], ['pedal', 2], ['stand', 1]]) { const im = M[n] = new THREE.InstancedMesh(C.geo(n), C.mat, k); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.visible = false; im.count = 0; scene.add(im); }
  for (const [n, cab] of [['dark', false], ['dark_cab', true]]) { const im = M[n] = new THREE.InstancedMesh(under(cab, I), shade(), 1); im.renderOrder = 1; im.frustumCulled = false; im.visible = false; im.count = 0; scene.add(im); }
  const at = (x, y, z, rx = 0) => T.makeRotationX(rx).setPosition(x, y, z), put = (n, m) => { const im = M[n]; im.setMatrixAt(im.count++, m); };
  function draw(s) {
    for (const n in M) M[n].count = 0;
    if (s) {
      moves.at('owncycle', s.x, s.y, s.z, s.yaw, s.kind === 'pedicab' ? 0.65 : 0.5, 1.9, s.kind === 'pedicab' ? 1.5 : 1.0); const cab = s.kind === 'pedicab', d = cab ? I.cab.shift : 0, [cz, cy] = I.crank; if (Math.abs(s.pitch || 0) < 0.5) { B.compose(V.set(s.x, s.y, s.z), Q.setFromEuler(E.set(s.pitch || 0, s.yaw, 0)), one); put(cab ? 'dark_cab' : 'dark', B); } B.compose(V.set(s.x, s.y, s.z), Q.setFromEuler(E.set(s.pitch || 0, s.yaw, s.roll || 0)), one);
      put(cab ? 'cab' : 'frame', B); F.makeRotationAxis(axis, s.steer || 0); V.set(0, I.steer[1], I.steer[0]).applyMatrix4(F); F.setPosition(-V.x, I.steer[1] - V.y, I.steer[0] - V.z + d); F.premultiply(B); put('front', F);
      put('wheel', W.multiplyMatrices(F, at(0, I.front[1], I.front[0], s.spin))); if (cab) for (const g of [1, -1]) put('wheel', W.multiplyMatrices(B, at(g * I.cab.track, I.wheel, I.cab.axle, s.spin))); else { put('wheel', W.multiplyMatrices(B, at(0, I.back[1], I.back[0], s.spin))); put('stand', W.multiplyMatrices(B, at(0, I.back[1], I.back[0], 1.5 * (1 - s.stand)))); }
      put('crank', W.multiplyMatrices(B, at(0, cy, cz + d, s.crank))); for (const [i, g] of [[0, 1], [1, -1]]) put('pedal', W.multiplyMatrices(B, at(g * I.pedal, cy - g * sin(s.crank) * I.arm, cz + d + g * cos(s.crank) * I.arm, s.foot ? s.foot[i] : 0)));
    }
    for (const n in M) { const im = M[n]; im.visible = im.count > 0; if (im.count) im.instanceMatrix.needsUpdate = true; }
  }
  // where the rider touches it, in its own frame: grips and pedals, for this turn of the handlebar and of the crank
  const G = new THREE.Vector3(); function touch(s, out) {
    const cab = s.kind === 'pedicab', d = cab ? I.cab.shift : 0; for (const [i, g] of [[0, 1], [1, -1]]) { G.set(g * I.grip[0], I.grip[1] - I.steer[1], I.grip[2] - I.steer[0]).applyAxisAngle(axis, s.steer || 0); out.hand[i] = [G.x, G.y + I.steer[1], G.z + I.steer[0] + d]; out.foot[i] = [g * I.pedal, I.crank[1] - g * sin(s.crank) * I.arm, I.crank[0] + d + g * cos(s.crank) * I.arm, 0]; } out.seat = [I.seat[0], I.seat[1] + d]; return out;
  }
  return { draw, touch, I };
}
