// The things of the street scenes (blender/events.py): one sheet, one material, every piece an instanced mesh. Each picture they are put where they are wanted.
import { THREE, U, asset, bin, json, tex2D, unpackMesh, lit } from './core.js';
import { attribute, float, vec4, normalWorld, texture, uv, step, instanceIndex, varying, positionGeometry, sin, smoothstep, mix, time } from 'three/tsl';

const MOST1 = { paan: 6, tent_maha: 1, tent_vivah: 1, degh: 1, tv: 1, chowki: 1, pump: 1, booth: 5, barrier: 4, bump: 8, bumpsign: 8, dhol: 6, lamp: 10, dj: 1, flowers: 1, beacon: 4, tripod: 2, leaf: 12, pudi: 12, umbrella: 40, tray: 3, broom: 2, pad: 4, scrap: 2, santra: 25, plane: 1 };
const FAR1 = { leaf: 30, pudi: 30, tray: 45, pad: 25, broom: 60, umbrella: 90, santra: 130, bump: 160, bumpsign: 160, lamp: 200, dhol: 120, beacon: 200, tripod: 90, paan: 200, tv: 150, plane: 1e9 };
// the second pack (blender/story.py): the school, the chiwda stall, the akhada, the idol maker's yard, the festival
const MOST2 = { desk: 24, books: 40, chair: 4, globe: 1, tiranga: 1, cone: 10, jhara: 2, sitbench: 6, hightable: 5, sack: 26, basket: 6, chilli: 4, gchilli: 4, tin: 7, crate: 8, ramp: 1, banner: 3, bunting: 12, horn: 3, gada: 3, jodi: 6, naal: 3, idol: 2, idolclay: 3, lion: 1, lionclay: 2, plinth: 3, strawman: 3, cotton: 14, cottonheap: 4, fuse: 3, lever: 3, bundle: 6, gongstand: 1, gong: 1 };
const FAR2 = { cone: 30, books: 32, desk: 48, chair: 42, globe: 30, almirah: 45, s_black: 48, s_motto: 60, s_mural: 60, s_class: 40, s_notice: 60, s_office: 60, s_water: 60, s_gate: 260, s_gable: 260, trays: 60, jhara: 40, basket: 60, chilli: 60, gchilli: 60, bonion: 45, blemon: 45, bchilli: 45, tin: 60, mallet: 30, naal: 60, jodi: 60, gada: 70, paints: 45, wsign: 90, csign: 120, aartithali: 45, lever: 60, tiranga: 260, gkadhai: 260, gheap: 200, banner: 220, bunting: 160, pandal: 260, idol: 160, akboard: 140 };
export async function buildKit(scene, name = 'events', sheet = 'event_a') {
  const two = name !== 'events', MOST = two ? MOST2 : MOST1, FAR = two ? FAR2 : FAR1, [b, m, T] = await Promise.all([bin(asset(`models/${name}.bin.gz`)), json(asset(`models/${name}.json`)), tex2D(asset(`tex/${sheet}.webp`), { srgb: true, aniso: 8 })]);
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }); mat.colorTex = T; const c = attribute('tcol', 'vec4'), l = attribute('layer', 'float'), t = texture(T, uv()).rgb, col = c.rgb.mul(c.rgb).mul(t), night = step(105, l).mul(step(l, 115)), always = step(115, l), cloth = step(101.5, l).mul(step(l, 104.5)), chase = varying(mix(float(1), smoothstep(-0.55, 0.35, sin(positionGeometry.y.mul(5.2).add(positionGeometry.x.mul(3.4)).sub(time.mul(5.5)))).mul(1.5).add(0.12), step(111, l).mul(step(l, 113.5))));
  mat.colorNode = vec4(col, 1); mat.roughnessNode = c.a; mat.metalnessNode = l.min(100).div(100).mul(float(1).sub(step(100.5, l))); mat.emissiveNode = col.mul(night.mul(chase).mul(3.2).add(cloth.mul(0.24)).mul(U.night).mul(U.mains).add(always.mul(1.5))); lit(mat, null, normalWorld);
  const im = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), eye = new THREE.Vector3();
  for (const [n, q] of Object.entries(m.meshes)) { const g = unpackMesh(b, q), o = new THREE.InstancedMesh(g, mat, MOST[n] || 2); g.computeBoundingBox(); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = !/leaf|pudi|pad|plane|bump$|^s_|cone|books|naal|aartithali/.test(n); o.receiveShadow = true; o.name = 'kit-' + n; scene.add(o); im[n] = o; }
  // kites: four patterns on the sheet, each a square on its corner, bellied by the wind, with a tail
  const kites = (two ? [] : [0, 1, 2, 3]).map((k) => { const p = [], u = [], n = 6; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = i / n - 0.5, w = j / n - 0.5; p.push((a - w) * 0.62, (a + w) * 0.62, 0.16 * (a * a + w * w) * 2 - 0.05); u.push((k * 128 + 3 + (i / n) * 122) / 1024, (736 + 3 + (1 - j / n) * 122) / 1280); } const x = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = i * (n + 1) + j; x.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(x); g.computeVertexNormals(); const km = kites_ || (kites_ = kiteMat(T)), o = new THREE.InstancedMesh(g, km, 3); o.count = 0; o.frustumCulled = false; o.visible = false; scene.add(o); return o; });
  const used = {};
  return {
    im, kites, size(n) { const q = im[n].geometry.boundingBox; return [q.max.x - q.min.x, q.max.y - Math.min(0, q.min.y), q.max.z - q.min.z]; },
    begin(camera) { for (const n in im) used[n] = 0; for (const k of kites) k.count = 0; eye.setFromMatrixPosition(camera.matrixWorld); },
    put(n, m4) { const o = im[n], k = used[n]; if (!o || k >= (MOST[n] || 2)) return; const e = m4.elements; if (Math.hypot(e[12] - eye.x, e[14] - eye.z) > (FAR[n] || (two ? 130 : 230))) return; o.setMatrixAt(k, m4); used[n] = k + 1; },
    // the same with its own width, height and depth
    at3(n, x, y, z, yaw, a, b, c, pitch = 0, roll = 0) { this.put(n, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')), S.set(a, b, c))); },
    at(n, x, y, z, yaw = 0, pitch = 0, roll = 0, k = 1) { this.put(n, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')), S.setScalar(k))); },
    kite(k, x, y, z, yaw, pitch, roll, sc) { const o = kites[k % 4]; if (o.count < 3) o.setMatrixAt(o.count++, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')), S.setScalar(sc))); },
    end() { for (const n in im) { const o = im[n]; o.count = used[n]; o.visible = used[n] > 0; if (used[n]) o.instanceMatrix.needsUpdate = true; } for (const o of kites) { o.visible = o.count > 0; if (o.count) o.instanceMatrix.needsUpdate = true; } },
    hide() { for (const n in im) { im[n].count = 0; im[n].visible = false; } for (const o of kites) { o.count = 0; o.visible = false; } },
  };
}
let kites_ = null; function kiteMat(T) { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), t = texture(T, uv()); m.colorNode = vec4(t.rgb, 1); m.emissiveNode = t.rgb.mul(0.25); return m; }      // thin paper: the light comes through
