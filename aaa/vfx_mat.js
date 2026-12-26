// Fire and smoke of the Blender edition: billboards cut out of one tiling noise picture, each particle with its own age and seed. Fire covers what
// is behind it instead of only adding light, so a blast stays orange with dark edges and does not burn out to white.
import { THREE, U } from './core.js';
import { Fn, uv, vec2, vec3, vec4, float, uniform, texture, time, length, smoothstep, mix, clamp, max, abs, dot, pow, atan, sin, exp, normalView, positionViewDirection, positionLocal } from 'three/tsl';
let noise = null;
function noiseTex() {
  if (noise) return noise; const N = 128, d = new Uint8Array(N * N * 4), grid = [4, 8, 16, 32].map((g) => ({ g, v: [0, 1].map(() => Float32Array.from({ length: g * g }, Math.random)) })), s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 2; c++) { let a = 0, w = 0.52; for (const { g, v } of grid) { const fx = x / N * g, fy = y / N * g, i = Math.floor(fx), j = Math.floor(fy), u = s(fx - i), t = s(fy - j), q = (p, r) => v[c][(r % g) * g + p % g]; a += w * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - t) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * t); w *= 0.52; } d[(y * N + x) * 4 + c] = Math.min(255, a * 262); d[(y * N + x) * 4 + 3] = 255; }
  noise = new THREE.DataTexture(d, N, N); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.magFilter = THREE.LinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true; return noise;
}
const per = (k, d) => uniform(d).onObjectUpdate(({ object }) => object.userData[k] ?? d);
const over = (m) => { m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; m.fog = false; return m; };
// (a fragmentNode writes only one picture: where normals and roughness are drawn along, on High and Ultra, WebGL 2 then refuses the whole draw)
const seen = (m, o) => { m.colorNode = vec4(o.rgb, 1); m.opacityNode = o.a; };
export function makeSharedFireMat() {
  const m = over(new THREE.MeshBasicNodeMaterial()), k = per('k', 0), sd = per('s', 0);
  seen(m, Fn(() => { const q = uv().sub(0.5).mul(2), r = length(q), T = texture(noiseTex()), o = vec2(sd, sd.mul(1.7)), a = T.sample(q.mul(0.23).add(o).sub(vec2(0, time.mul(0.32)))).r, b = T.sample(q.mul(0.62).add(o.yx).sub(vec2(0.05, 0.62).mul(time))).g, n = a.mul(0.62).add(b.mul(0.38));
    const d = float(1).sub(r).add(n.sub(0.5).mul(1.5)).sub(k.mul(0.62)), body = smoothstep(0.08, 0.42, d).mul(smoothstep(1, 0.72, r)), h = clamp(d.mul(1.05).add(float(1).sub(k).mul(0.3)).sub(0.22), 0, 1), c = mix(mix(mix(vec3(0.03, 0.014, 0.01), vec3(0.62, 0.07, 0.01), smoothstep(0.08, 0.34, h)), vec3(1.7, 0.46, 0.05), smoothstep(0.3, 0.62, h)), vec3(3.4, 1.9, 0.62), smoothstep(0.62, 0.98, h)); const out = smoothstep(1, 0.6, k); return vec4(c.mul(body).mul(out), body.mul(0.8).mul(out)); })());
  return m;
}
export function makeSharedSmokeMat() {
  const m = over(new THREE.MeshBasicNodeMaterial()), k = per('k', 0), sd = per('s', 0);
  seen(m, Fn(() => { const q = uv().sub(0.5).mul(2), r = length(q), T = texture(noiseTex()), o = vec2(sd, sd.mul(1.7)), a = T.sample(q.mul(0.2).add(o).sub(vec2(0, time.mul(0.07)))).r, b = T.sample(q.mul(0.55).add(o.yx).sub(vec2(0.02, time.mul(0.13)))).g, n = a.mul(0.6).add(b.mul(0.4));
    const d = float(1).sub(r).add(n.sub(0.5).mul(1.35)).sub(k.mul(0.3)), body = smoothstep(0.05, 0.6, d).mul(smoothstep(1, 0.7, r)).mul(smoothstep(0, 0.12, k)).mul(smoothstep(1, 0.45, k)).mul(0.62), sh = clamp(q.y.mul(0.35).add(n.mul(0.9)).add(0.05), 0, 1), day = U.night.mul(-0.86).add(1); return vec4(mix(vec3(0.035, 0.033, 0.034), vec3(0.30, 0.27, 0.25), sh).mul(day).add(U.boomCol.mul(0.004)).mul(body), body); })());
  return m;
}
// ---- energy (the hero's blast): a ball and a beam of light with a white-hot heart, soft edges and crawling filaments
const glow = (m) => { m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending; m.fog = false; return m; };
export function energyMat(kind) {
  const m = glow(new THREE.MeshBasicNodeMaterial());
  m.colorNode = Fn(() => { const f = abs(dot(normalView, positionViewDirection)).clamp(0, 1), T = texture(noiseTex()), p = positionLocal, a = T.sample(vec2(p.x.add(p.z.mul(0.35)), p.y).mul(0.55).add(vec2(time.mul(0.35), time.mul(-0.9)))).r, b = T.sample(vec2(p.z.mul(0.3).sub(time.mul(3.1)), p.x.add(p.y).mul(0.8))).g, fil = pow(clamp(float(1).sub(abs(a.add(b).sub(1.0)).mul(4.5)), 0, 1), 3);
    const cyan = vec3(0.05, 0.42, 1.0); let c; if (kind === 'core') c = mix(cyan.mul(1.6), vec3(2.6, 3.0, 3.2), smoothstep(0.25, 0.9, f)).mul(pow(f, 1.8)); else if (kind === 'ring') c = vec3(0.25, 0.75, 1.3).mul(pow(f, 2)).mul(0.5); else c = cyan.mul(pow(f, 2.4).mul(0.16).add(fil.mul(smoothstep(0, 0.6, f)).mul(0.9))); return vec4(c, 1); })();
  return m;
}
// ---- the flash at a gun's muzzle: a hot star that lasts two frames
export function flashMat() {
  const m = glow(new THREE.MeshBasicNodeMaterial()); m.side = THREE.DoubleSide; const sd = per('s', 0);
  m.colorNode = Fn(() => { const q = uv().sub(0.5).mul(2), r = length(q), a = atan(q.y, q.x), ray = pow(abs(sin(a.mul(2.5).add(sd.mul(6.283)))), 6).mul(0.62).add(pow(abs(sin(a.mul(3.5).add(sd.mul(17)))), 9).mul(0.34)), s = exp(r.mul(-9)).mul(4).add(smoothstep(ray.add(0.08), 0, r).mul(1.6)).mul(smoothstep(1, 0.5, r)); return vec4(vec3(1, 0.62, 0.22).mul(s).add(vec3(1, 0.95, 0.8).mul(exp(r.mul(-14)).mul(5))), 1); })();
  return m;
}
export function tracerMat(col) { const m = glow(new THREE.MeshBasicNodeMaterial()), f = abs(dot(normalView, positionViewDirection)); m.colorNode = vec4(vec3(...col).mul(pow(f, 1.5)).mul(1.4), 1); return m; }
