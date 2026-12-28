// Damage to vehicles that the crash module does not follow itself: a parked car hit with a bat, a passing auto shot at, the hero's own car and bike.
// Each keeps its own record (the same as a crash body's), and is drawn by wrecks.js as soon as it has a scratch.
const O = { halfL: 2.35, H: 1.40, halfW: 0.96 }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function createSmash({ crash, world, vfx, play = () => {}, sizeOf, keyOf, parkedKey = () => 'parked' }) {
  const cars = new WeakMap(), parked = new Map(), T = {}; let roam = null, moto = { hp: 100, b: null, body: {} }, pend = [];
  const isBike = (k) => k === 'moto' || k === 'scoot' || k === 'rx';
  const fresh = () => { const b = crash.mkHeroBody(); b.hp = 100; b.bike = { push: 0, twist: 0, rear: 0, dents: [], wheelOff: false }; b.hits = 0; return b; };
  const ofCar = (c, make) => { let b = cars.get(c); if (!b && make) cars.set(c, (b = fresh())); return b; }, pk = (k) => (k.id !== undefined ? 'p' + k.id : Math.round(k.s * 10)), ofParked = (k, make) => { let b = parked.get(pk(k)); if (!b && make) parked.set(pk(k), (b = fresh())); return b; };
  // everything with wheels near a point: { x, z, y, yaw, size, bike, body() }
  function* near(x, z, R) {
    if (roam) { const a = roam.auto, m = roam.moto; if (a && Math.hypot(a.x - x, a.z - z) < R + 3) yield { x: a.x, z: a.z, y: a.hy || 0, yaw: a.th, key: (a.look && a.look.glbKey) || 'suv', mine: a, body: () => a.crashBody }; if (m && Math.hypot(m.x - x, m.z - z) < R + 1.5) yield { x: m.x, z: m.z, y: m.hy || 0, yaw: m.th, key: 'rx', mine: m, body: () => moto.body }; }
    for (const b of crash.bodies || []) { world.road.at(b.s, T); const X = T.x + Math.cos(T.th) * b.d, Z = T.z - Math.sin(T.th) * b.d; if (Math.hypot(X - x, Z - z) < R + 4) yield { x: X, z: Z, y: 0, yaw: T.th + (b.yaw || 0), key: b.ref ? keyOf(b.ref) : 'parked', body: () => b, crashed: b }; }
    for (const c of world.traffic || []) { world.road.at(c.s, T); const X = T.x + Math.cos(T.th) * c.d, Z = T.z - Math.sin(T.th) * c.d; if (Math.hypot(X - x, Z - z) < R + 4 && !(crash.bodies || []).some((b) => b.ref === c)) yield { x: X, z: Z, y: 0, yaw: T.th + (c.dir < 0 ? Math.PI : 0), key: keyOf(c), car: c, body: () => ofCar(c, true) }; }
    if (roam) for (const k of roam.garees || []) { world.road.at(k.s, T); const X = k.X ?? T.x + Math.cos(T.th) * k.d, Z = k.Z ?? T.z - Math.sin(T.th) * k.d; if (Math.hypot(X - x, Z - z) < R + 4) yield { x: X, z: Z, y: 0, yaw: k.H ?? T.th + Math.PI, key: parkedKey(k), body: () => ofParked(k, true) }; }
  }
  // a blow at a point of the world. depth in metres, r how wide, power 0..1 (glass, parts coming off)
  function hit(x, y, z, ux, uz, depth, r, power, reach = 0.35) {
    let best = null, bd = 9; for (const v of near(x, z, 0)) { const s = sizeOf(v.key); if (!s) continue; const c = Math.cos(v.yaw), n = Math.sin(v.yaw), dx = x - v.x, dz = z - v.z, lx = dx * c - dz * n, lz = dx * n + dz * c, ex = Math.abs(lx) - s[0] / 2, ez = Math.abs(lz) - s[2] / 2, d = Math.hypot(Math.max(0, ex), Math.max(0, ez)); if (d < reach && y - v.y < s[1] + 0.3 && d + Math.max(ex, ez) * 0.01 < bd) { bd = d + Math.max(ex, ez) * 0.01; best = { v, s, lx, lz, ly: y - v.y }; } }
    if (!best) return null; const { v, s } = best, X = v.body(); if (!X) return null; let { lx, ly, lz } = best; const W = s[0] / 2, L = s[2] / 2;
    // onto the skin of the car, on the side the blow comes from
    { const c = Math.cos(v.yaw), n = Math.sin(v.yaw), vx = ux * c - uz * n, vz = ux * n + uz * c; if (Math.abs(vx) * L > Math.abs(vz) * W) { lx = -Math.sign(vx || 1) * W; lz = clamp(lz, -L * 0.92, L * 0.92); } else { lz = -Math.sign(vz || 1) * L; lx = clamp(lx, -W * 0.9, W * 0.9); } }
    if (isBike(v.key)) {
      const b = v.key === 'rx' ? moto.b || (moto.b = X.bike = X.bike || { push: 0, twist: 0, rear: 0, dents: [], wheelOff: false }) : X.bike || (X.bike = { push: 0, twist: 0, rear: 0, dents: [], wheelOff: false }); b.dents.push({ x: clamp(lx, -0.17, 0.17), y: clamp(ly, 0.35, s[1] * 0.75), z: clamp(lz, -L * 0.6, L * 0.5), w: depth * 0.7, r: 0.018 }); if (b.dents.length > 6) b.dents.shift();
      if (Math.abs(lz) > L * 0.4 || power > 0.5) { if (lz > 0) b.push = Math.min(1, b.push + power * 0.16); else b.rear = Math.min(1, b.rear + power * 0.16); b.twist = clamp(b.twist + (Math.random() - 0.5) * power * 0.5, -1, 1); }
      if (v.key === 'rx') { v.mine.hp = Math.max(0, (v.mine.hp ?? 100) - power * 9); moto.hp = v.mine.hp; if (power > 0.4 && roam.mode !== 'moto' && !v.mine.tombee) { v.mine.tombee = true; v.mine.penche = lx > 0 ? -1.32 : 1.32; play('crash_mid', 0.7); } }
    } else {
      const ox = lx / W * O.halfW, oy = clamp(ly / s[1] * O.H, 0.25, 1.32), oz = lz / L * O.halfL; crash.dent(X, clamp(ox, -0.95, 0.95), oy, clamp(oz, -2.3, 2.3), depth, r, Math.abs(ox) > 0.9 ? 0.2 : 0.3); X.dm.any = true; X.hits = (X.hits || 0) + power;
      if (oy > 0.88 && power > 0.25) { if (X.dm.glass < 1) { play('glass', 0.7); for (let i = 0; i < 10; i++) vfx.spawnSpark(x, y, z, (Math.random() - 0.5) * 3 - ux * 2, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 3 - uz * 2, 0.4); } X.dm.glass = Math.min(1, X.dm.glass + 0.35 + power * 0.4); }
      const P = X.dm.parts; if (oz > 1.2 && oy > 0.5) X.dm.hood = Math.min(1, X.dm.hood + power * 0.3); if (X.hits > 2.2 && power > 0.5) { const front = oz > 1.1, rear = oz < -1.2; if (front && !P.hood && Math.random() < 0.5) P.hood = 1; else if (front && X.dm.bumpF < 1.5) X.dm.bumpF = 2; else if (rear && !P.trunk && Math.random() < 0.5) P.trunk = 1; else if (rear && X.dm.bumpR < 1.5) X.dm.bumpR = 2; else if (!front && !rear) { const i = ox > 0 ? 1 : 0; if (!P.mirrors[i]) P.mirrors[i] = 1; else if (!P.doors[i]) P.doors[i] = 1; } X.hits = 0.6; }
    }
    return v;
  }
  // caught in a blast or run over by the tank: burnt out, both ends folded, the roof down, most panels gone
  function ruin(X, flat) {
    const dm = X.dm, u = Math.random, P = dm.parts; if (X.ruined) return; X.ruined = true; X.suie = 0.94; X.hits = 9; dm.any = true; dm.glass = 1; dm.lamps = 1; dm.front = Math.max(dm.front, 0.28 + u() * 0.34); dm.rear = Math.max(dm.rear, 0.16 + u() * 0.24); dm.fBias = (u() - 0.5) * 1.2; dm.rBias = (u() - 0.5) * 1.2; dm.roof = Math.max(dm.roof, flat ? 0.30 : 0.10 + u() * 0.10); dm.hood = 1; dm.trunk = 0.8;
    dm.bumpF = 2; if (u() < 0.6) dm.bumpR = 2; P.hood = 1; if (u() < 0.6) P.trunk = 1; P.doors[u() < 0.5 ? 0 : 1] = 1; P.mirrors[0] = P.mirrors[1] = 1; if (u() < 0.7) P.wheels[Math.floor(u() * 4)] = 1;
    for (const sd of [-0.95, 0.95]) crash.dent(X, sd, 0.7, (u() - 0.5) * 2.4, 0.16 + u() * 0.12, 0.5, 0.3);
    X.bike = { push: 0.8 + u() * 0.2, rear: 0.5 + u() * 0.4, twist: (u() < 0.5 ? -1 : 1) * (0.5 + u() * 0.4), wheelOff: u() < 0.7, dents: [{ x: 0.16, y: 0.72, z: 0.05, w: 0.1, r: 0.02 }, { x: -0.15, y: 0.6, z: -0.3, w: 0.07, r: 0.03 }] }; X.lean = (u() < 0.5 ? -1 : 1); X.skew = (u() - 0.5) * 0.7;
  }
  function melee(j, type, delay) { pend.push({ t: delay, j, type }); }
  const BLOW = { poing: [0.045, 0.06, 0.22, 1.0], pied: [0.09, 0.10, 0.5, 0.75], bat: [0.16, 0.10, 0.95, 1.0], knife: [0.035, 0.03, 0.3, 1.0] };
  function frame(r, dt) {
    roam = r; for (const p of pend) { p.t -= dt; if (p.t <= 0) { const j = p.j, B = BLOW[p.type]; if (B) { const ux = Math.sin(j.th), uz = Math.cos(j.th), R = p.type === 'bat' ? 1.45 : 1.05, v = hit(j.x + ux * R, (j.y || 0) + B[3], j.z + uz * R, ux, uz, B[0], B[1], B[2], 0.5); if (v) { play(p.type === 'bat' ? 'crash_mid' : 'crash_small', 0.8); for (let i = 0; i < (p.type === 'bat' ? 6 : 2); i++) vfx.spawnSpark(j.x + ux * R, (j.y || 0) + B[3], j.z + uz * R, (Math.random() - 0.5) * 4 - ux * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 4 - uz * 2, 0.25); } } } } pend = pend.filter((p) => p.t > 0);
    // the hero's own bike: every loss of strength bends it a little more, a new bike is straight again
    const m = r && r.moto; if (m) { const hp = m.hp ?? 100; if (hp > moto.hp + 0.5 || moto.of !== m) { moto = { hp, b: null, body: { id: 1 }, of: m }; } else if (hp < moto.hp - 0.5) { const k = (moto.hp - hp) / 100, b = moto.b || (moto.b = { push: 0, twist: (Math.random() < 0.5 ? -1 : 1) * 0.15, rear: 0, dents: [], wheelOff: false }); b.push = Math.min(1, b.push + k * 1.1); b.twist = clamp(b.twist + Math.sign(b.twist) * k * 0.9, -1, 1); b.rear = Math.min(1, b.rear + k * 0.35); if (k > 0.05) b.dents.push({ x: (Math.random() < 0.5 ? -1 : 1) * 0.16, y: 0.74, z: (Math.random() - 0.5) * 0.3, w: 0.05 + k * 0.15, r: 0.02 }); if (b.dents.length > 6) b.dents.shift(); moto.hp = hp; } if (m.wrecked && moto.b) { moto.b.wheelOff = true; moto.b.push = Math.max(moto.b.push, 0.85); } }
  }
  const any = (b) => !!b && b.dm && (b.dm.any || b.dm.glass > 0);
  return { hit, melee, ruin, frame, near, any, ofCar, ofParked, get moto() { return moto.b ? { body: moto.body, bike: moto.b } : null; }, clear() { parked.clear(); moto = { hp: 100, b: null, body: { id: 1 } }; pend.length = 0; } };
}
