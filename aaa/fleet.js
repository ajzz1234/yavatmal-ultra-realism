// Vehicle fleets of the Blender edition: the loader of showcase/vehicles.js, with real car paint (any colour per car, in clear lacquer)
// and the town's own light and shadows.
import { THREE, U, dress, lit, grounded } from './core.js';
import { makeFleetGLB as base } from '../showcase/vehicles.js';
import { positionLocal, normalLocal, cameraPosition, cameraViewMatrix, normalize, varying, uv, length, exp, attribute, materialColor, vec3, vec4, float, max, min, mix, smoothstep, dot, abs, select, Fn } from 'three/tsl';

// what a body panel looks like painted p: bright, colourless parts of the model's texture take the colour, everything else stays
export const repaint = (c, p) => { const hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = hi.sub(lo).div(max(hi, 0.001)), mask = smoothstep(0.10, 0.26, hi).mul(float(1).sub(smoothstep(0.16, 0.36, sat))); return mix(c, p.mul(hi.mul(1.05).clamp(0.30, 0.84)), mask.mul(p.r.add(p.g).add(p.b).greaterThan(0))); };
export const PAINTS = [0xe9e7e1, 0xe9e7e1, 0xdfe1e2, 0xb9bdc0, 0x9fa4a8, 0x5d6266, 0x1d2023, 0x7c1518, 0xa8231c, 0x1c3558, 0x33567a, 0x6b4a32, 0xcfc3a6, 0xe9e7e1, 0x24423a, 0xb87a1e].map((h) => new THREE.Color(h));
export const paintOf = (c) => c._tint || PAINTS[(((c.paint | 0) * 7 + (c.shape | 0) * 5 + 3) % PAINTS.length + PAINTS.length) % PAINTS.length];

function lacquer(src) {
  const m = new THREE.MeshPhysicalNodeMaterial(); for (const k of ['name', 'color', 'map', 'roughness', 'metalness', 'roughnessMap', 'metalnessMap', 'normalMap', 'emissive', 'emissiveMap', 'emissiveIntensity', 'side', 'envMapIntensity']) if (src[k] !== undefined) m[k] = src[k] && src[k].isColor ? src[k].clone() : src[k];
  m.clearcoat = 0.85; m.clearcoatRoughness = 0.06; m.roughness = 0.42; m.metalness = 0.12; m.colorNode = vec4(repaint(materialColor.rgb, attribute('paint', 'vec3')), 1); return lit(m, null, vec3(0, 1, 0), true);
}
// lamps after dark: a glow on each head and tail lamp that always faces the camera, and the pool of light on the road ahead
let LAMPS = null;
function lampMaterial() {
  if (LAMPS) return LAMPS; const m = LAMPS = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), q = attribute('lamp', 'vec4'), kind = q.z, vF = varying(float(0), 'vLampF'), vU = varying(vec3(0), 'vLampU');
  m.positionNode = Fn(() => { const c = positionLocal, d = cameraPosition.sub(c), l = length(d), e = d.div(l.max(0.01)), f = max(dot(normalize(normalLocal), e), 0), R = vec3(cameraViewMatrix.element(0).x, cameraViewMatrix.element(1).x, cameraViewMatrix.element(2).x), Up = vec3(cameraViewMatrix.element(0).y, cameraViewMatrix.element(1).y, cameraViewMatrix.element(2).y);
    vF.assign(select(kind.lessThan(1.5), f.mul(f), float(1)).mul(U.night)); vU.assign(vec3(q.xy, kind)); const s = q.w.mul(l.mul(0.012).add(1)).mul(select(U.night.greaterThan(0.25), float(1), float(0))); return select(kind.lessThan(1.5), c.add(R.mul(q.x).add(Up.mul(q.y)).mul(s)).add(e.mul(0.14)), c.mul(select(U.night.greaterThan(0.25), float(1), float(0)))); })();
  const r = length(vU.xy), glow = exp(r.mul(r).mul(-26)).mul(3.2).add(exp(r.mul(-5.2)).mul(0.34)).mul(smoothstep(1, 0.6, r)), pool = smoothstep(1, 0.1, abs(vU.x)).mul(smoothstep(0, 0.16, vU.y)).mul(smoothstep(1, 0.2, vU.y)).mul(0.17);
  m.colorNode = vec4(select(vU.z.lessThan(0.5), vec3(1, 0.9, 0.7).mul(glow), select(vU.z.lessThan(1.5), vec3(1, 0.05, 0.02).mul(glow).mul(0.8), vec3(1, 0.86, 0.62).mul(pool))).mul(vF), 1); return m;
}
export function lampMesh([w, h, l], count, single, at) {
  const p = [], n = [], q = [], ix = [], quad = (x, z, kind, size, y = Math.min(0.78, h * 0.42)) => { const b = p.length / 3; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); n.push(0, 0, kind ? -1 : 1); q.push(a, c, kind, size); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const s of single ? [0] : [-1, 1]) if (at) { quad(s * at[0][0], at[0][2], 0, 0.55, at[0][1]); quad(s * at[1][0], at[1][2], 1, 0.34, at[1][1]); } else { quad(s * w * 0.34, l / 2, 0, 0.55); quad(s * w * 0.36, -l / 2, 1, 0.34); }
  const b = p.length / 3, W = Math.max(1, w); for (const [x, t] of [[-0.6, 0], [0.6, 0], [1.9, 1], [-1.9, 1]]) { p.push(x * W, 0.055, l / 2 + 0.2 + t * 9); n.push(0, 1, 0); q.push(Math.sign(x), t, 2, 1); } ix.push(b, b + 2, b + 1, b, b + 3, b + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('lamp', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(ix); const im = new THREE.InstancedMesh(g, lampMaterial(), count); im.frustumCulled = false; im.castShadow = im.receiveShadow = false; im.renderOrder = 5; im.userData.lamps = true; return im;
}
export async function makeFleetGLB(scene, spec, count, palette) {
  const f = await base(scene, spec, count, palette), body = [];
  for (const im of f.meshes) {
    const ms = Array.isArray(im.material) ? im.material : [im.material]; if (ms[0].isMeshBasicNodeMaterial) continue;
    if (spec.lacquer) { const out = ms.map((m) => (/glass|window|wind|tire|tyre|rubber|wheel|lamp|light|chrome|black|dark|interior|seat/i.test(m.name || '') || m.transparent ? m : lacquer(m))); if (out.some((m, i) => m !== ms[i])) { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3); a.setUsage(THREE.DynamicDrawUsage); im.geometry.setAttribute('paint', a); body.push(a); } im.material = Array.isArray(im.material) ? out : out[0]; }
    dress(im); grounded(im.material);
  }
  if (spec.vehicle && !spec.parked) { const im = lampMesh(f.size, count, f.size[0] < 1.05); scene.add(im); f.meshes.push(im); }
  f.tint = (i, c) => { for (const a of body) { a.setXYZ(i, c.r, c.g, c.b); a.needsUpdate = true; } };
  f.paintable = body.length > 0; for (let i = 0; i < count; i++) f.tint(i, PAINTS[i % PAINTS.length]); return f;
}
