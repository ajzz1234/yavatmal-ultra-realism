// Paan and kharra, as they are eaten in Yavatmal: bought at the thela, folded into the cheek, chewed for a while, and spat out red on the road and the walls.
// For the hero and for everybody else who chews (cast.js knows who does).
import { THREE, TOUCH, lit } from './core.js';
import { Fn, vec2, vec3, vec4, float, attribute, uv, smoothstep, mix, max, abs, length, step, fract, sin, floor, mx_noise_float, normalWorld } from 'three/tsl';
import { SITES, spot } from './places.js';

const down = (hi, lo, x) => float(1).sub(smoothstep(lo, hi, x));      // 1 below lo, 0 above hi
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, rnd = Math.random;
// one helping, second by second: what the body does with it. kind: paan (into the mouth in one go) or kharra (rubbed in the palm first, a pinch goes into the cheek)
const SNACK = { water: 'paani', biscuits: 'biscuit', samosa: 'samosa', sweets: 'pedha', fruit: 'narangi', medicine: 'goli' };      // (blender/events.py)
export function eating(kind, t, out = {}) {
  const k = kind === 'kharra', thing = k ? 'pudi' : 'leaf', rub = k ? 3.4 : 0, a = 2.0 + rub; out.has = null; out.clip = null; out.at01 = undefined; out.bite = 0; out.in = false; out.done = t > a + 1.5;
  if (kind.startsWith('snack')) { const u = t % 1.45; out.has = [[SNACK[kind.slice(6)] || 'pudi', 'R', 0]]; out.bite = sm(0.1, 0.5, u) * (1 - sm(0.85, 1.3, u)); out.in = t > 0.5; out.done = t > 2.9; return out; }      // out of the bag: two bites of it
  if (t < 1.9) { out.clip = 'take'; out.at01 = t / 1.9; if (t > 1.0) out.has = [[thing, 'R', 0]]; }
  else if (t < 1.9 + rub) { out.clip = 'warm'; out.has = [['pudi', 'L', 0]]; }
  else { out.bite = sm(a, a + 0.45, t) * (1 - sm(a + 0.85, a + 1.4, t)); out.in = t > a + 0.7; if (!out.in) out.has = [[thing, 'R', -0.5]]; }
  return out;
}

// ---- drops that fly and the stains they leave
export function createSpit(scene, { roam, world, hearing }) {
  const DROPS = TOUCH ? 110 : 170, STAINS = TOUCH ? 110 : 220, OLD = TOUCH ? 90 : 170, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Zp = new THREE.Vector3(0, 0, 1), D = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
  const dm = new THREE.MeshStandardNodeMaterial({ color: 0x6e0a06, roughness: 0.12, metalness: 0 }); lit(dm); const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), dm, DROPS); drops.count = 0; drops.frustumCulled = false; drops.castShadow = false; scene.add(drops);
  // a splash: a body with fingers, drops thrown round it, and on a wall the runs downwards. info: seed, 0 ground 1 wall, age (0 wet and red … 1 old and brown)
  const g = new THREE.PlaneGeometry(1, 1), info = new THREE.InstancedBufferAttribute(new Float32Array((STAINS + OLD) * 3), 3); g.setAttribute('info', info); const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), I = attribute('info', 'vec3');
  const ink = Fn(() => {
    const p = uv().sub(0.5).mul(2), sd = I.x.mul(37.1), wall = I.y, c = vec2(p.x, p.y.sub(wall.mul(0.42))), r = length(c), an = c.div(max(r, 0.001));
    const n1 = mx_noise_float(vec3(an.mul(2.1), sd)), n2 = mx_noise_float(vec3(an.mul(6.5), sd.add(9))), edge = mix(float(0.40), float(0.27), wall).add(n1.mul(0.17)).add(n2.mul(0.10)), body = down(edge, edge.sub(0.07), r);
    const cell = c.mul(7).add(sd), id = floor(cell), h = fract(sin(id.x.mul(127.1).add(id.y.mul(311.7)).add(sd)).mul(43758.5)), h2 = fract(h.mul(57.3)), o = fract(cell).sub(0.5).sub(vec2(h.sub(0.5), h2.sub(0.5)).mul(0.5)), sat = down(h2.mul(0.24).add(0.05), h2.mul(0.24).sub(0.03).max(0), length(o)).mul(step(0.60, h)).mul(down(0.95, 0.4, r));
    const col = floor(p.x.mul(9).add(sd)), hc = fract(sin(col.mul(91.7).add(sd)).mul(9631.7)), fx = fract(p.x.mul(9).add(sd)).sub(0.5), top = c.y.negate(), len = hc.mul(1.15).add(0.05), run = down(0.30, 0.16, abs(fx).add(top.mul(0.10))).mul(step(0, top)).mul(down(len, len.sub(0.05), top)).mul(step(0.42, hc)).mul(down(0.30, 0.20, abs(p.x))).mul(wall);
    const a = max(max(body, sat), run); return vec2(a, body.mul(0.5).add(down(edge, edge.sub(0.22), r).mul(0.5)));
  })().toVar();
  const fresh = vec3(0.225, 0.012, 0.006), old = vec3(0.115, 0.022, 0.012); m.colorNode = vec4(mix(fresh, old, I.z).mul(mix(float(1.35), float(0.8), ink.y)), 1); m.opacityNode = ink.x.mul(mix(float(0.94), float(0.74), I.z)); m.roughnessNode = mix(float(0.16), float(0.72), I.z); lit(m, null, normalWorld);
  const stains = new THREE.InstancedMesh(g, m, STAINS + OLD); stains.count = 0; stains.frustumCulled = false; stains.castShadow = false; stains.receiveShadow = true; stains.renderOrder = 2; scene.add(stains);
  const fly = [], marks = [], olds = []; let dirty = true, ox = 1e9, oz = 0, laid = false;
  const floorAt = (x, z, y = 0.6) => { const p = roam.gun.proche(x, z), h = roam.obst.haut(x, z, 0.04, y); return h > 0.05 ? h : Math.abs(p.d) < 10.92 ? world.sol(p.s, p.d) : 0; };
  // nx ny nz: which way the surface looks
  function mark(x, y, z, nx, ny, nz, size, age = 0, list = marks) { const s = { x: x + nx * 0.006, y: y + ny * 0.008, z: z + nz * 0.006, nx, ny, nz, size, seed: rnd(), wall: ny < 0.5 ? 1 : 0, age, turn: rnd() * 6.283 }; list.push(s); if (list === marks && marks.length > STAINS) marks.shift(); dirty = true; return s; }
  // out of a mouth: ux uy uz the way it looks, v how hard
  function spit(x, y, z, ux, uy, uz, v = 4.2, big = 1, vx = 0, vz = 0) {
    const n = Math.round(9 * big) + 4; for (let i = 0; i < n && fly.length < DROPS; i++) { const k = 1 - i / n * 0.45, a = 0.09 + 0.10 * (i / n); fly.push({ x, y, z, vx: ux * v * k + (rnd() - 0.5) * a * v + vx, vy: uy * v * k + (rnd() - 0.5) * a * v + 0.5, vz: uz * v * k + (rnd() - 0.5) * a * v + vz, r: (i < 3 ? 0.013 : 0.004 + rnd() * 0.006) * (0.8 + 0.3 * big), t: -i * 0.011, main: i === 1, big }); }
    hearing.play('spit', { x, y, z, gain: 0.8, ref: 3, roll: 1.4, send: 0.15 });
  }
  // the town has been chewing for a long time: old stains round the stalls and at the foot of walls
  function lay() {
    if (laid) return; laid = true; let sd = 91; const r = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; }, T = {}, at = (s, d) => { world.road.at(s, T); return [T.x + Math.cos(T.th) * d, T.z - Math.sin(T.th) * d]; };
    const wall = (s, e, h, size) => { for (let d = 9.6; d < 14.5; d += 0.12) { const [x, z] = at(s, d * e), q = roam.obst.pousser(x, z, 0.06, h, 0.1); if (q.choc) { const l = Math.hypot(q.nx || 0, q.nz || 0); if (l > 0.9) { mark(q.x - q.nx * 0.06, h, q.z - q.nz * 0.06, q.nx, 0, q.nz, size, 0.35 + r() * 0.65, olds); return true; } return false; } } return false; };
    for (const p of SITES) if (p.k === 'paan') { for (let i = 0; i < 15; i++) { const a = (i % 2 ? 1 : -1) * (1.15 + r() * 1.7), o = spot(p, i < 5 ? a * 0.5 : a, i < 5 ? 1.0 + r() * 1.1 : r() * 1.8 - 0.5); mark(o.x, floorAt(o.x, o.z), o.z, 0, 1, 0, 0.13 + r() * 0.26, 0.2 + r() * 0.8, olds); } for (let i = 0; i < 7; i++) wall(p.s - 3 + i, p.e, 0.35 + r() * 0.75, 0.4 + r() * 0.35); }
    for (let s = 14; s < 2960; s += 21) { const e = r() < 0.5 ? 1 : -1, n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) if (!wall(s + r() * 1.6, e, 0.25 + r() * 0.8, 0.28 + r() * 0.42)) { const [x, z] = at(s + r() * 3, e * (7.9 + r() * 2.4)); mark(x, floorAt(x, z), z, 0, 1, 0, 0.12 + r() * 0.22, 0.3 + r() * 0.7, olds); } }
  }
  const N = new THREE.Vector3();
  function draw(cam) {
    if (Math.hypot(cam.x - ox, cam.z - oz) > 5) { ox = cam.x; oz = cam.z; dirty = true; } if (!dirty) return; dirty = false; const near = [...marks, ...olds].map((s) => [Math.hypot(s.x - ox, s.z - oz), s]).filter((e) => e[0] < 46).sort((a, b) => a[0] - b[0]).slice(0, STAINS + OLD); let n = 0;
    for (const [, s] of near) { N.set(s.nx, s.ny, s.nz); if (s.wall) { Y.set(0, 1, 0); X.crossVectors(Y, N).normalize(); Y.crossVectors(N, X); } else { X.set(Math.cos(s.turn), 0, Math.sin(s.turn)); Y.crossVectors(N, X); } M.makeBasis(X, Y, N); M.scale(S.set(s.size, s.size * (s.wall ? 1.35 : s.long || 1), 1)); M.setPosition(s.x, s.y, s.z); stains.setMatrixAt(n, M); info.array.set([s.seed, s.wall, s.age], n * 3); n++; }
    stains.count = n; stains.visible = n > 0; stains.instanceMatrix.needsUpdate = info.needsUpdate = true;
  }
  const api = {
    blood: null, spit, mark, lay, marks, olds, fly, floor: floorAt, stale() { dirty = true; }, step(dt, cam) {
      for (let i = fly.length - 1; i >= 0; i--) {
        const d = fly[i]; d.t += dt; if (d.t < 0) continue; const px = d.x, pz = d.z; d.vy -= 9.81 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const q = d.y < 3.2 ? roam.obst.pousser(d.x, d.z, 0.05, d.y, 0.1) : null;
        if (q && q.choc && Math.hypot(q.nx || 0, q.nz || 0) > 0.9) { if (d.blood) { if (d.main || rnd() < 0.3) api.blood.add(d.main ? 'splash' : 'drips', q.x - q.nx * 0.05, d.y, q.z - q.nz * 0.05, d.main ? 0.5 * d.big : 0.3, { nx: q.nx, ny: 0, nz: q.nz }); } else if (d.main) mark(q.x - q.nx * 0.05, d.y, q.z - q.nz * 0.05, q.nx, 0, q.nz, (0.34 + rnd() * 0.18) * d.big); else if (rnd() < 0.4) mark(q.x - q.nx * 0.05, d.y, q.z - q.nz * 0.05, q.nx, 0, q.nz, 0.10 + rnd() * 0.08); fly.splice(i, 1); continue; }
        const y = floorAt(d.x, d.z, d.y + 0.3); if (d.y <= y || d.t > 3) { if (d.t <= 3) { if (d.blood) { if (d.main || rnd() < 0.45) api.blood.land(d.x, y, d.z, d.vx, d.vy, d.vz, d.main ? (0.42 + rnd() * 0.25) * d.big : 0.16 + rnd() * 0.16, d.main); } else if (d.main) { const s = mark(d.x, y, d.z, 0, 1, 0, (0.30 + rnd() * 0.16) * d.big); s.turn = Math.atan2(d.vx, d.vz) + Math.PI; s.long = 1.35; } else if (rnd() < 0.35) mark(px, y, pz, 0, 1, 0, 0.07 + rnd() * 0.07); } fly.splice(i, 1); }
      }
      for (const s of marks) if (s.age < 1) { const a = Math.floor(s.age * 12); s.age = Math.min(1, s.age + dt / 90); if (Math.floor(s.age * 12) !== a) dirty = true; }
      let n = 0; for (const d of fly) if (d.t > 0) { D.set(d.vx, d.vy, d.vz); const v = D.length(); Q.setFromUnitVectors(Zp, D.divideScalar(v || 1)); drops.setMatrixAt(n++, M.compose(P.set(d.x, d.y, d.z), Q, S.set(d.r, d.r, d.r * (1.2 + v * 0.35)))); } drops.count = n; drops.visible = n > 0; if (n) drops.instanceMatrix.needsUpdate = true; draw(cam);
    },
    hide() { drops.visible = stains.visible = false; stains.count = drops.count = 0; dirty = true; fly.length = 0; },
  }; return api;
}
