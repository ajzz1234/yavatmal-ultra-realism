// The army's tank (blender/tank.py): steel in three-colour camouflage, dust from the road on everything low.
import { THREE, U, bin, json, asset, unpackMesh, lit, grounded } from './core.js';
import { attribute, vec3, vec4, float, mix, smoothstep, distance, positionLocal, positionWorld, normalWorld, mx_noise_float, max } from 'three/tsl';
export async function buildTank(hull, turret) {
  const [b, m] = await Promise.all([bin(asset('models/tank.bin')), json(asset('models/tank.json'))]);
  const make = (lift, z) => {
    const mat = new THREE.MeshStandardNodeMaterial(), c = attribute('tcol', 'vec4'), rgb = c.rgb.mul(c.rgb), p = positionLocal.add(vec3(0, lift, z)), OL = new THREE.Color('#59603c'), O2 = new THREE.Color('#4e5535'), painted = float(1).sub(smoothstep(0.012, 0.03, distance(rgb, vec3(OL.r, OL.g, OL.b)).min(distance(rgb, vec3(O2.r, O2.g, O2.b)))));
    const n1 = mx_noise_float(p.mul(vec3(0.95, 1.5, 0.75))), n2 = mx_noise_float(p.mul(vec3(0.8, 1.3, 0.7)).add(17)), fine = mx_noise_float(p.mul(9)).mul(0.5).add(0.5), grit = mx_noise_float(p.mul(38)).mul(0.5).add(0.5);
    const camo = mix(mix(vec3(0.098, 0.112, 0.048), vec3(0.205, 0.148, 0.078), smoothstep(0.04, 0.07, n1)), vec3(0.030, 0.036, 0.022), smoothstep(0.20, 0.23, n2)), dust = max(smoothstep(1.15, 0.25, p.y).mul(fine.mul(0.8).add(0.25)), smoothstep(0.75, 1, normalWorld.y).mul(fine).mul(0.42)).mul(0.85).mul(grit.mul(0.4).add(0.6)).clamp(0, 1);
    const lampM = smoothstep(0.75, 0.9, rgb.r).mul(smoothstep(0.55, 0.7, rgb.g));
    mat.colorNode = vec4(mix(mix(rgb, camo.mul(fine.mul(0.35).add(0.80)), painted), vec3(0.235, 0.165, 0.105), dust.mul(0.62)), 1); mat.roughnessNode = mix(c.a, float(0.96), dust.mul(0.8)); mat.metalnessNode = attribute('layer', 'float').div(100).mul(float(1).sub(dust.mul(0.8))); mat.emissiveNode = vec3(1, 0.9, 0.7).mul(lampM).mul(U.night.mul(6).add(0.25)); return grounded(lit(mat, null, normalWorld));
  };
  for (const [n, g, lift, z] of [['hull', hull, 0, 0], ['turret', turret, 1.78, -0.15]]) { const o = new THREE.Mesh(unpackMesh(b, m.meshes[n]), make(lift, z)); o.castShadow = o.receiveShadow = true; g.add(o); }
}
