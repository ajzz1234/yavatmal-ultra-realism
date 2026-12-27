// Postal Ground, the big open maidan in the middle of the town: bare trodden earth, and the wind on it. Dust runs low over the ground, hangs in the light, comes in
// gusts, and now and then stands up and turns. Everything is worked out by the graphics card from a clock; the program only moves the clock.
import { THREE, U, TOUCH } from './core.js';
import { MAP } from '../src/mapdata.js';
import { Fn, attribute, texture, uniform, uv, varying, vec2, vec3, vec4, float, fract, floor, mix, smoothstep, clamp, max, abs, dot, sin, cos, exp, pow, length, normalize, select, cameraPosition, positionWorld, cameraViewMatrix } from 'three/tsl';

// how far inside the maidan a place is (metres, negative outside): its real outline, kept in a small picture for the shaders
const P = MAP.ground, SIDE = 208, OX = -10 - SIDE / 2, OZ = -10 - SIDE / 2, N = 160;
export function maidanAt(x, z) { let d = 1e9, on = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const ax = P[j], az = P[j + 1], bx = P[i], bz = P[i + 1], ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t)); if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) on = !on; } return on ? d : -d; }
const plan = (() => { const d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = maidanAt(OX + (i + 0.5) / N * SIDE, OZ + (j + 0.5) / N * SIDE); d.fill(Math.round(Math.min(1, Math.max(0, v / 16 + 0.5)) * 255), (j * N + i) * 4, (j * N + i) * 4 + 4); } const t = new THREE.DataTexture(d, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return texture(t); })();
export const maidan = (p) => plan.sample(vec2(p.x.sub(OX), p.y.sub(OZ)).div(SIDE)).r.sub(0.5).mul(16);
// air: how much of the dust in the air is drawn (drifts, the whirl and the specks); the dust running over the ground itself is world.js
export const WIND = { t: uniform(0), gust: uniform(0.5), on: uniform(1), devil: uniform(new THREE.Vector4(0, 0, 0, 0)), air: uniform(0.7) }, BLOW = [0.86, 0.51];

// a soft tuft of dust: clouds within clouds, nothing at the rim
export function puff() {
  const n = 128, d = new Uint8Array(n * n * 4), h = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, s = (t) => t * t * (3 - 2 * t), no = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = s(x - i), b = s(y - j); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * 2 - 1, v = y / n * 2 - 1, r = Math.hypot(u, v), w = no(x / 26, y / 20) * 2.2; let f = 0, a = 0.5, q = 1 / 24; for (let k = 0; k < 5; k++) { f += a * no(x * q + w, y * q * 1.5 + w * 0.6); a *= 0.5; q *= 2.05; } const o = Math.max(0, 1 - r * r) ** 1.6 * Math.min(1, Math.max(0, (f - 0.28) * 2.5)); d.set([255, 255, 255, Math.round(o * 255)], (y * n + x) * 4); }
  const t = new THREE.DataTexture(d, n, n); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function buildDust(scene) {
  const PUFFS = TOUCH ? 26 : 40, WHIRL = TOUCH ? 14 : 20, SPECKS = TOUCH ? 150 : 260, all = PUFFS + WHIRL + SPECKS, seed = new Float32Array(all * 4), type = new Float32Array(all * 2); let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < all; i++) { seed.set([rnd(), rnd(), rnd(), rnd()], i * 4); type.set(i < PUFFS ? [0, i / PUFFS] : i < PUFFS + WHIRL ? [1, (i - PUFFS) / WHIRL] : [2, 0], i * 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.setAttribute('type', new THREE.InstancedBufferAttribute(type, 2)); g.instanceCount = all; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), s = attribute('seed', 'vec4'), k = attribute('type', 'vec2'), q = uv(), T = WIND.t, dv = WIND.devil, vA = varying(float(0), 'vDustA'), vQ = varying(vec2(0), 'vDustQ'), vK = varying(float(0), 'vDustK'), wind = vec2(...BLOW), across = vec2(-BLOW[1], BLOW[0]);
  m.positionNode = Fn(() => {
    const c = cameraPosition, isPuff = k.x.lessThan(0.5), isWhirl = k.x.greaterThan(0.5).and(k.x.lessThan(1.5)), corner = q.mul(2).sub(1);
    // carried by the wind through a box that stays round the camera
    const box = select(isPuff, float(46), float(13)), pace = select(isPuff, s.w.mul(1.6).add(1.9), s.w.mul(1.5).add(1.5)), at = s.xy.mul(box).add(wind.mul(T.mul(pace))).add(across.mul(sin(T.mul(s.z.mul(0.5).add(0.35)).add(s.w.mul(40))).mul(select(isPuff, float(1.6), float(0.45))))), flat = fract(at.sub(c.xz).div(box).add(0.5)).sub(0.5).mul(box).add(c.xz).toVar();
    const high = select(isPuff, float(0), s.z.mul(s.z).mul(2.7).add(0.06).add(sin(T.mul(1.3).add(s.x.mul(30))).mul(0.16))).toVar(), wide = select(isPuff, s.z.mul(3.6).add(2.4), float(0.0026).add(s.w.mul(0.0036))).toVar(), tall = select(isPuff, s.w.mul(s.w).mul(1.15).add(0.50), wide.mul(0.7)).toVar(), a = select(isPuff, float(0.70).mul(WIND.gust.mul(0.95).add(0.24)).mul(sin(T.mul(0.5).add(s.x.mul(50))).mul(0.3).add(0.7)), float(0.6).mul(WIND.gust.mul(0.6).add(0.4))).toVar();
    // the one that stands up and turns
    const f = k.y, turn = f.mul(23).add(T.mul(float(3.4).sub(f.mul(1.3)))), rad = f.mul(f).mul(1.5).add(0.22), whirl = vec2(cos(turn), sin(turn)).mul(rad).add(dv.xy).add(wind.mul(f.mul(0.9)));
    flat.assign(select(isWhirl, whirl, flat)); high.assign(select(isWhirl, f.mul(5.2), high)); wide.assign(select(isWhirl, rad.mul(0.95).add(0.75), wide)); tall.assign(select(isWhirl, f.mul(0.9).add(0.85), tall)); a.assign(select(isWhirl, dv.z.mul(0.62).mul(float(1).sub(f.mul(0.72))), a));
    // only over the maidan, never in the eye, and thin again far off
    const p0 = vec3(flat.x, high, flat.y), d = length(p0.sub(c)), near = select(k.x.greaterThan(1.5), smoothstep(0.5, 1.4, d).mul(smoothstep(6.5, 3.5, d)), smoothstep(1.2, 5.0, d).mul(smoothstep(select(isWhirl, float(90), float(24)), float(17), d)));
    vA.assign(a.mul(near).mul(smoothstep(-1.5, 5, maidan(flat))).mul(WIND.on).mul(WIND.air)); vK.assign(k.x); vQ.assign(vec2(select(s.x.greaterThan(0.5), q.x, q.x.oneMinus()), q.y));
    const right = vec3(cameraViewMatrix.element(0).x, 0, cameraViewMatrix.element(2).x).normalize(), up = vec3(0, 1, 0), lift = select(isPuff, corner.y.add(0.82), corner.y).mul(tall), show = select(vA.greaterThan(0.002), float(1), float(0));
    return p0.add(right.mul(corner.x.mul(wide)).add(up.mul(lift)).mul(show));
  })();
  const cloud = texture(puff(), vQ).a, dot_ = smoothstep(1, 0.2, length(q.mul(2).sub(1))), body = select(vK.greaterThan(1.5), dot_, cloud.mul(select(vK.lessThan(0.5), smoothstep(0.03, 0.34, q.y), float(1)))), lit = U.fogColor.mul(vec3(0.92, 0.68, 0.45)).add(U.sunColor.mul(vec3(1, 0.70, 0.42)).mul(U.sunDir.y.max(0).mul(0.6).add(0.4)).mul(float(1).sub(U.night)).mul(0.24)).add(U.fogSun.mul(pow(max(dot(normalize(positionWorld.sub(cameraPosition)), U.sunDir), 0), 5)).mul(float(1).sub(U.night)).mul(0.9));
  m.colorNode = vec4(mix(lit, lit.mul(1.25), smoothstep(1.4, 1.6, vK)), body.mul(vA)); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'dust'; mesh.visible = false; scene.add(mesh);
  let t = 0, wait = 9, life = 0; const D = { x: 0, z: 0 };
  return { mesh, step(dt, camera, wet = U.wet.value) {
    const c = camera.position, on = Math.min(1, Math.max(0, (maidanAt(c.x, c.z) + 26) / 26)) * Math.max(0, 1 - wet * 2.4) * Math.max(0, 1 - (c.y - 12) / 30); WIND.on.value = on; mesh.visible = on > 0.01;
    t += dt * (0.55 + WIND.gust.value * 0.75); WIND.t.value = t % 20000; const w = performance.now() / 1000; WIND.gust.value = Math.min(1, Math.max(0, 0.46 + 0.34 * Math.sin(w * 0.31) + 0.28 * Math.sin(w * 0.83 + 1.7) + 0.16 * Math.sin(w * 1.9)));
    if (!mesh.visible) return; if (life > 0) { life -= dt; D.x += BLOW[0] * dt * 1.7 + Math.sin(w * 0.9) * dt * 1.3; D.z += BLOW[1] * dt * 1.7 + Math.cos(w * 0.7) * dt * 1.3; if (maidanAt(D.x, D.z) < 7) life = Math.min(life, 1.5); WIND.devil.value.set(D.x, D.z, Math.min(1, life / 3, (15 - life) / 3), 0); }
    else if ((wait -= dt) < 0) { wait = 20 + Math.random() * 22; for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, d = 13 + Math.random() * 20; D.x = c.x + Math.cos(a) * d; D.z = c.z + Math.sin(a) * d; if (maidanAt(D.x, D.z) > 14) { life = 15; break; } } }
  } };
}
