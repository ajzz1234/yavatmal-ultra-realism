// The things of the street scenes (blender/events.py): one sheet, one material, every piece an instanced mesh. Each picture they are put where they are wanted.
import { THREE, U, asset, bin, json, tex2D, unpackMesh, lit } from './core.js';
import { attribute, float, vec4, normalWorld, texture, uv, step, instanceIndex, varying } from 'three/tsl';

const MOST = { paan: 6, tent_maha: 1, tent_vivah: 1, degh: 1, tv: 1, chowki: 1, pump: 1, booth: 5, barrier: 4, bump: 8, bumpsign: 8, dhol: 6, lamp: 10, dj: 1, flowers: 1, beacon: 4, tripod: 2, leaf: 12, pudi: 12, umbrella: 40, tray: 3, broom: 2, pad: 4, scrap: 2, santra: 25, plane: 1 };
const FAR = { leaf: 30, pudi: 30, tray: 45, pad: 25, broom: 60, umbrella: 90, santra: 130, bump: 160, bumpsign: 160, lamp: 200, dhol: 120, beacon: 200, tripod: 90, paan: 200, tv: 150, plane: 1e9 };
export async function buildKit(scene) {
  const [b, m, T] = await Promise.all([bin(asset('models/events.bin.gz')), json(asset('models/events.json')), tex2D(asset('tex/event_a.webp'), { srgb: true, aniso: 8 })]);
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), c = attribute('tcol', 'vec4'), l = attribute('layer', 'float'), t = texture(T, uv()).rgb, col = c.rgb.mul(c.rgb).mul(t), night = step(105, l).mul(step(l, 115)), always = step(115, l);
  mat.colorNode = vec4(col, 1); mat.roughnessNode = c.a; mat.metalnessNode = l.min(100).div(100).mul(float(1).sub(step(100.5, l))); mat.emissiveNode = col.mul(night.mul(U.night).mul(U.mains).mul(3.2).add(always.mul(1.5))); lit(mat, null, normalWorld);
  const im = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), eye = new THREE.Vector3();
  for (const [n, q] of Object.entries(m.meshes)) { const g = unpackMesh(b, q), o = new THREE.InstancedMesh(g, mat, MOST[n] || 2); g.computeBoundingBox(); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = !/leaf|pudi|pad|plane|bump$/.test(n); o.receiveShadow = true; o.name = 'kit-' + n; scene.add(o); im[n] = o; }
  // kites: four patterns on the sheet, each a square on its corner, bellied by the wind, with a tail
  const kites = [0, 1, 2, 3].map((k) => { const p = [], u = [], n = 6; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = i / n - 0.5, w = j / n - 0.5; p.push((a - w) * 0.62, (a + w) * 0.62, 0.16 * (a * a + w * w) * 2 - 0.05); u.push((k * 128 + 3 + (i / n) * 122) / 1024, (736 + 3 + (1 - j / n) * 122) / 1280); } const x = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = i * (n + 1) + j; x.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(x); g.computeVertexNormals(); const km = kites_ || (kites_ = kiteMat(T)), o = new THREE.InstancedMesh(g, km, 3); o.count = 0; o.frustumCulled = false; o.visible = false; scene.add(o); return o; });
  const used = {};
  return {
    im, kites, size(n) { const q = im[n].geometry.boundingBox; return [q.max.x - q.min.x, q.max.y - Math.min(0, q.min.y), q.max.z - q.min.z]; },
    begin(camera) { for (const n in im) used[n] = 0; for (const k of kites) k.count = 0; eye.setFromMatrixPosition(camera.matrixWorld); },
    put(n, m4) { const o = im[n], k = used[n]; if (!o || k >= (MOST[n] || 2)) return; const e = m4.elements; if (Math.hypot(e[12] - eye.x, e[14] - eye.z) > (FAR[n] || 230)) return; o.setMatrixAt(k, m4); used[n] = k + 1; },
    at(n, x, y, z, yaw = 0, pitch = 0, roll = 0, k = 1) { this.put(n, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')), S.setScalar(k))); },
    kite(k, x, y, z, yaw, pitch, roll, sc) { const o = kites[k % 4]; if (o.count < 3) o.setMatrixAt(o.count++, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')), S.setScalar(sc))); },
    end() { for (const n in im) { const o = im[n]; o.count = used[n]; o.visible = used[n] > 0; if (used[n]) o.instanceMatrix.needsUpdate = true; } for (const o of kites) { o.visible = o.count > 0; if (o.count) o.instanceMatrix.needsUpdate = true; } },
    hide() { for (const n in im) { im[n].count = 0; im[n].visible = false; } for (const o of kites) { o.count = 0; o.visible = false; } },
  };
}
let kites_ = null; function kiteMat(T) { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), t = texture(T, uv()); m.colorNode = vec4(t.rgb, 1); m.emissiveNode = t.rgb.mul(0.25); return m; }      // thin paper: the light comes through
