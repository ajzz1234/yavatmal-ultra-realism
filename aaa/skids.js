// What tyres leave behind: dark lines on the road, white smoke, brown dust off the road. The lines are a ring of little strips lying on the ground (the oldest
// goes when a new one comes); the smoke is one batch of pictures that turn to the camera. The coloured smoke of the festivals comes out of the same batch.
import { THREE, U, TOUCH } from './core.js';
import { puff } from './dust.js';
import { Fn, attribute, texture, uv, varying, vec2, vec3, vec4, float, mix, smoothstep, abs, cos, length, cameraPosition, cameraViewMatrix, positionWorld, select } from 'three/tsl';

export function createSkids(scene, { floor, soft = () => false }) {
  const TEX = texture(puff());
  // ---- lines, spills and soot on the ground
  const N = TOUCH ? 460 : 900, pos = new THREE.BufferAttribute(new Float32Array(N * 12), 3), ink = new THREE.BufferAttribute(new Float32Array(N * 16), 4), idx = new Uint16Array(N * 6); for (let i = 0; i < N; i++) idx.set([0, 1, 2, 2, 1, 3].map((k) => k + i * 4), i * 6); pos.array.fill(-60);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('ink', ink); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const I = varying(attribute('ink', 'vec4'), 'vInk'), far = smoothstep(120, 45, length(positionWorld.sub(cameraPosition))), u = abs(I.x);      // x −1…1 across, y how black, z along (metres), w kind: 0 rubber, 1 a spill, 2 soot
  m.colorNode = Fn(() => { const grain = TEX.sample(positionWorld.xz.mul(0.9)).a.mul(0.35).add(TEX.sample(positionWorld.xz.mul(3.7)).a.mul(0.4)).add(0.42), tread = smoothstep(1, 0.72, u).mul(cos(u.mul(15)).mul(0.13).add(0.87)), r = length(vec2(I.x, I.z)), spot = smoothstep(1, 0.25, r.add(grain.sub(0.7).mul(0.7))), a = select(I.w.lessThan(0.5), tread.mul(grain.min(1)), spot.mul(select(I.w.lessThan(1.5), float(0.75), grain.min(1)))); return vec4(select(I.w.lessThan(0.5).or(I.w.greaterThan(1.5)), vec3(0.010, 0.0095, 0.009), vec3(0.018, 0.013, 0.009)), a.mul(I.y).mul(far)); })();
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'skids'; mesh.visible = false; scene.add(mesh); let head = 0, used = 0, dirty = false;
  function strip(x0, z0, x1, z1, w, a0, a1, kind = 0, along = 0) {
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz); if (d < 1e-3 || d > 9) return; const nx = dz / d * w / 2, nz = -dx / d * w / 2, i = head * 4, y0 = floor(x0, z0) + 0.006, y1 = floor(x1, z1) + 0.006, P = pos.array, K = ink.array, v0 = kind ? -1 : along, v1 = kind ? 1 : along + d;
    P.set([x0 - nx, y0, z0 - nz, x0 + nx, y0, z0 + nz, x1 - nx, y1, z1 - nz, x1 + nx, y1, z1 + nz], i * 3); K.set([-1, a0, v0, kind, 1, a0, v0, kind, -1, a1, v1, kind, 1, a1, v1, kind], i * 4); head = (head + 1) % N; used = Math.min(N, used + 1); dirty = true;
  }

  // ---- smoke and dust
  const M = TOUCH ? 60 : 120, at = new THREE.InstancedBufferAttribute(new Float32Array(M * 4), 4), dye = new THREE.InstancedBufferAttribute(new Float32Array(M * 4), 4), way = new THREE.InstancedBufferAttribute(new Float32Array(M * 2), 2), L = []; for (const b of [at, dye, way]) b.setUsage(THREE.DynamicDrawUsage);
  const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('at', at); q.setAttribute('dye', dye); q.setAttribute('way', way); q.instanceCount = 0; q.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const s = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), D = varying(attribute('dye', 'vec4'), 'vDye'), A = attribute('at', 'vec4'), W = attribute('way', 'vec2'), vN = varying(float(0), 'vPuffNear'), vS = varying(vec3(0), 'vPuffSun'), vY = varying(float(1), 'vPuffHigh'), c = uv();
  s.positionNode = Fn(() => { const e = c.mul(2).sub(1), k = vec2(e.x.mul(W.x).sub(e.y.mul(W.y)), e.x.mul(W.y).add(e.y.mul(W.x))), R = vec3(cameraViewMatrix.element(0).x, cameraViewMatrix.element(1).x, cameraViewMatrix.element(2).x), T = vec3(cameraViewMatrix.element(0).y, cameraViewMatrix.element(1).y, cameraViewMatrix.element(2).y); vN.assign(smoothstep(0.5, 2.6, length(A.xyz.sub(cameraPosition)))); const a = U.sunDir.dot(R), b = U.sunDir.dot(T), p = A.xyz.add(R.mul(k.x.mul(A.w))).add(T.mul(k.y.mul(A.w))); vS.assign(vec3(a.mul(W.x).add(b.mul(W.y)), b.mul(W.x).sub(a.mul(W.y)), U.sunDir.dot(cameraPosition.sub(A.xyz).normalize()))); vY.assign(p.y); return p; })();
  const day = float(1).sub(U.night), t = TEX.sample(c).a, e = c.mul(2).sub(1), h = 0.035, dn = vec2(TEX.sample(c.add(vec2(h, 0))).a.sub(TEX.sample(c.sub(vec2(h, 0))).a), TEX.sample(c.add(vec2(0, h))).a.sub(TEX.sample(c.sub(vec2(0, h))).a));
  const nP = vec3(e.mul(0.75).sub(dn.mul(1.5)), float(1).sub(e.dot(e).mul(0.6)).max(0.12).sqrt()).normalize(), lamp = nP.dot(vS).mul(0.62).add(0.38).clamp(0, 1), thick = mix(float(1), float(0.70), t.mul(D.a)), air = U.fogColor.mul(mix(float(0.62), float(0.98), lamp)).add(U.sunColor.mul(U.sunDir.y.max(0).mul(0.6).add(0.4)).mul(day).mul(lamp.mul(lamp)).mul(0.62)).add(U.boomCol.mul(0.012));      // round puffs: the side towards the sun is bright, the far side keeps the deeper colour
  s.colorNode = vec4(D.rgb.pow(mix(vec3(1.35), vec3(0.95), lamp)).mul(air).mul(thick), t.mul(D.a).mul(vN).mul(smoothstep(-0.02, 0.34, vY)));
  const cloud = new THREE.Mesh(q, s); cloud.frustumCulled = false; cloud.renderOrder = 7; cloud.name = 'tyre-smoke'; cloud.visible = false; scene.add(cloud);
  // grow: how much wider it is at the end; col: [r, g, b, how dense]
  function smoke(x, y, z, vx, vy, vz, size, grow, life, col) { if (L.length >= M) L.shift(); const a = Math.random() * 6.283; L.push({ x, y, z, vx, vy, vz, size, grow, life, t: 0, r: col[0], g: col[1], b: col[2], a: col[3], sx: Math.cos(a), sy: Math.sin(a), spin: (Math.random() - 0.5) * 0.7, th: a }); }
  const WHITE = [0.86, 0.86, 0.88, 0.42], EARTH = [0.98, 0.72, 0.47, 0.74];

  function frame(dt) {
    if (dirty) { pos.needsUpdate = true; ink.needsUpdate = true; dirty = false; } mesh.visible = used > 0; let n = 0;
    for (let i = 0; i < L.length; i++) { const p = L[i]; p.t += dt; if (p.t >= p.life) continue; const k = p.t / p.life, slow = Math.exp(-dt * 1.7); p.vx = p.vx * slow + 0.35 * dt; p.vz = p.vz * slow + 0.2 * dt; p.vy *= Math.exp(-dt * 0.9); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.th += p.spin * dt; L[n] = p; const w = p.size * (1 + p.grow * Math.sqrt(k)); at.setXYZW(n, p.x, Math.max(p.y, w * 0.35), p.z, w); dye.setXYZW(n, p.r, p.g, p.b, p.a * Math.min(1, p.t / 0.06) * (1 - k) * (1 - k * 0.4)); way.setXY(n, Math.cos(p.th), Math.sin(p.th)); n++; }
    L.length = n; q.instanceCount = n; cloud.visible = n > 0; if (n) for (const b of [at, dye, way]) b.needsUpdate = true;
  }
  function clear() { L.length = 0; used = 0; head = 0; pos.array.fill(-60); dirty = true; }

  // ---- one tyre: called every step with where it touches the ground and how fast it scrubs over it (m/s); lift: the line ends
  function tyre(T, x, z, scrub, w, dt, vx = 0, vz = 0) {
    const on = scrub > 1.1, black = Math.min(0.78, 0.16 + scrub * 0.055), dirt = soft(x, z); if (!on) { T.on = false; T.ink = 0; return; }
    if (!T.on) { T.on = true; T.x = x; T.z = z; T.ink = 0; T.far = Math.random() * 9; T.puff = 0; } const d = Math.hypot(x - T.x, z - T.z); if (d > 6) { T.x = x; T.z = z; T.ink = 0; }
    else if (d > 0.24) { strip(T.x, T.z, x, z, dirt ? w * 1.5 : w, dirt ? T.ink * 0.34 : T.ink, dirt ? black * 0.34 : black, 0, T.far);      // (on bare earth only a scraped track)
      T.far += d; T.x = x; T.z = z; T.ink = black; }
    T.puff -= dt * Math.min(1.6, 0.3 + scrub / 9) * (TOUCH ? 15 : 24) * (dirt ? 1.35 : 1); while (T.puff < 0) { T.puff += 1; const R = Math.random, wet = U.wet.value > 0.3; if (dirt) smoke(x + (R() - 0.5) * 0.3, 0.16, z + (R() - 0.5) * 0.3, vx * 0.22 + (R() - 0.5), 0.7 + R() * 1.1, vz * 0.22 + (R() - 0.5), 0.34 + w * 0.8, 4.4, 1.3 + R() * 1.1, EARTH); else if (scrub > 2.2) smoke(x + (R() - 0.5) * 0.2, 0.12, z + (R() - 0.5) * 0.2, vx * 0.16 + (R() - 0.5) * 0.8, 0.45 + R() * 0.7, vz * 0.16 + (R() - 0.5) * 0.8, 0.16 + w * 0.6, 3.4, 0.8 + R() * 0.8, [WHITE[0], WHITE[1], WHITE[2], WHITE[3] * Math.min(1, scrub / 9) * (wet ? 0.4 : 1)]); }
  }
  return { strip, smoke, tyre, frame, clear, mesh, cloud };
}
