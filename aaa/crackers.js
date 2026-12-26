// Fireworks: every star is a streak of light whose whole flight is worked out on the graphics card from where it began, so hundreds cost next to nothing.
import { THREE, TOUCH, U } from './core.js';
import { Fn, attribute, uv, uniform, varying, vec3, vec4, float, mix, max, exp, length, normalize, cross, smoothstep, select, fract, sin, floor, cameraPosition } from 'three/tsl';
const { random: rnd, PI } = Math;

export function createCrackers(scene) {
  const N = TOUCH ? 1000 : 2200, now = uniform(0), A = ['from', 'fly', 'dye', 'way'].map(() => new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)); let head = 0, clock = 0, last = -9;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); ['from', 'fly', 'dye', 'way'].forEach((k, i) => { g.setAttribute(k, A[i]); }); g.instanceCount = N; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); A[0].array.fill(-99);
  // from: place, birth · fly: speed, life · dye: colour, width · way: drag, weight, length of the streak in seconds, kind (0 star, 1 glitters out)
  const from = attribute('from', 'vec4'), fly = attribute('fly', 'vec4'), dye = attribute('dye', 'vec4'), way = attribute('way', 'vec4'), age = now.sub(from.w), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const at = (t) => { const f = float(1).sub(exp(way.x.mul(t).negate())).div(way.x); return from.xyz.add(fly.xyz.mul(f)).sub(vec3(0, 1, 0).mul(way.y.mul(t.sub(f)).div(way.x))); };
  m.positionNode = Fn(() => { const t = age.toVar(), a = at(max(t.sub(way.z), 0)).toVar(), b = at(max(t, 0)).toVar(), c = cameraPosition.sub(b), d = length(c), w = max(dye.w, d.mul(0.0029)).mul(smoothstep(1.02, 0.7, t.div(fly.w)).mul(0.6).add(0.4)), l = normalize(b.sub(a).add(vec3(0, 1e-4, 0))), s = normalize(cross(l, c)), p = mix(a, b.add(l.mul(w)), uv().y).add(s.mul(uv().x.sub(0.5).mul(2).mul(w))); return select(t.lessThan(0).or(t.greaterThan(fly.w)), vec3(0, -500, 0), p); })();
  const k = varying(age.div(fly.w), 'vStarAge'), tint = varying(dye.xyz, 'vStarDye'), kind = varying(way.w.add(fract(from.x.mul(7.3).add(fly.y.mul(3.1))).mul(0.5)), 'vStarKind'), T = varying(age, 'vStarT');
  m.colorNode = Fn(() => { const q = uv(), x = q.x.sub(0.5).mul(2), body = exp(x.mul(x).mul(-7)).mul(q.y.pow(1.7)).mul(smoothstep(1, 0.93, q.y)), spark = fract(sin(floor(T.mul(26)).add(kind.mul(311))).mul(43758.5)), wink = select(kind.greaterThan(1), mix(float(1), spark.mul(spark).mul(2.6), smoothstep(0.42, 0.62, k)), float(1)); return vec4(mix(vec3(3.4, 3.2, 2.8), tint.mul(8.5), smoothstep(0.02, 0.13, k)).mul(body).mul(smoothstep(1, 0.5, k)).mul(wink), 1); })();
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.name = 'fireworks'; mesh.visible = false; scene.add(mesh);
  function star(x, y, z, vx, vy, vz, life, col, w = 0.05, drag = 1.6, weight = 3.6, streak = 0.10, kind = 0, late = 0) {
    const i = head * 4; A[0].array.set([x, y, z, clock + late], i); A[1].array.set([vx, vy, vz, life], i); A[2].array.set([col[0], col[1], col[2], w], i); A[3].array.set([drag, weight, streak, kind], i); for (const a of A) { a.addUpdateRange(i, 4); a.needsUpdate = true; } head = (head + 1) % N; last = Math.max(last, clock + late + life);
  }
  const ball = (n, f) => { for (let i = 0; i < n; i++) { const c = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - c * c), a = i * 2.39996 + rnd() * 0.3; f(Math.cos(a) * s, c, Math.sin(a) * s, i); } };
  const RED = [1, 0.10, 0.06], GREEN = [0.12, 1, 0.22], GOLD = [1, 0.56, 0.14], BLUE = [0.16, 0.36, 1], PINK = [1, 0.16, 0.62], WHITE = [0.95, 0.92, 0.85], LOOKS = [[RED, GOLD], [GREEN, WHITE], [PINK, GOLD], [BLUE, WHITE], [GOLD, RED], [RED, GREEN]], k0 = TOUCH ? 0.62 : 1;
  // a shell opens in the sky. Returns its colour, for the light it throws on the town
  function shell(x, y, z, size = 1) {
    const [a, b] = LOOKS[Math.floor(rnd() * LOOKS.length)], kind = rnd(), S = 19 * size;
    if (kind < 0.42) { ball(Math.round(150 * k0), (u, v, w) => { const s = S * (0.92 + rnd() * 0.12); star(x, y, z, u * s, v * s, w * s, 1.35 + rnd() * 0.5, a, 0.085, 1.75, 3.4, 0.11, rnd() < 0.35 ? 1 : 0); }); ball(Math.round(56 * k0), (u, v, w) => star(x, y, z, u * S * 0.5, v * S * 0.5, w * S * 0.5, 1.2 + rnd() * 0.4, b, 0.08, 1.75, 3.4, 0.10, 1)); return a; }      // a peony with a heart of another colour
    if (kind < 0.76) { ball(Math.round(120 * k0), (u, v, w) => { const s = S * (0.78 + rnd() * 0.18); star(x, y, z, u * s, v * s + 2, w * s, 2.3 + rnd() * 0.9, GOLD, 0.075, 1.45, 5.2, 0.30, 1); }); return GOLD; }      // a willow: gold that hangs down
    const e = rnd() * PI, t = 0.5 + rnd() * 0.5, n = Math.round(64 * k0); for (let i = 0; i < n; i++) { const c = i / n * 2 * PI, u = Math.cos(c), v = Math.sin(c); star(x, y, z, (u * Math.cos(e) - v * Math.sin(t) * Math.sin(e)) * S, v * Math.cos(t) * S, (u * Math.sin(e) + v * Math.sin(t) * Math.cos(e)) * S, 1.5 + rnd() * 0.25, a, 0.09, 1.75, 3, 0.10); } ball(Math.round(70 * k0), (u, v, w) => star(x, y, z, u * S * 0.55, v * S * 0.55, w * S * 0.55, 1.4 + rnd() * 0.5, b, 0.08, 1.7, 3.4, 0.12, 1)); return a;      // a ring round a ball
  }
  // a string of crackers on the ground
  function pop(x, y, z) { ball(TOUCH ? 14 : 24, (u, v, w) => { const s = 2.5 + rnd() * 4; star(x, y + 0.05, z, u * s, Math.abs(v) * s + 1, w * s, 0.22 + rnd() * 0.3, WHITE, 0.018, 2.4, 9, 0.035, 1, rnd() * 0.12); }); }
  function step(dt) { clock += dt; now.value = clock; mesh.visible = clock < last; if (!mesh.visible && clock > 600) { clock = 0; last = -9; for (let i = 0; i < N; i++) A[0].array[i * 4 + 3] = -99; A[0].clearUpdateRanges(); A[0].needsUpdate = true; } }
  return { star, shell, pop, step, mesh, GOLD, clear() { last = -9; mesh.visible = false; }, night: U.night };
}
