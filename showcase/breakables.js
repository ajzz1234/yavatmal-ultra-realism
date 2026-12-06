// Breakable street furniture for the new game: the Yavatmal street props placed by main.js (crates, barrels, drums, cement sacks,
// clay pots, gas cylinders, bicycles, cycle rickshaws, plastic chairs and tables, stools, bins, cones, barricades, parasols, food
// carts, market stalls and chai kiosks) can be knocked over by the player's car, the RX100, a punch, a kick, a bat or a blast.
// It plays the part of the original game's casse.js (whose objects were Marine Drive beach furniture drawn by the old WebGL renderer):
// - a prop that is hit leaves its instanced batch for good and becomes a real tumbling object, which comes to rest lying on a side;
// - clay pots shatter; everything throws chips of its own material and a puff of dust;
// - heavy things (cart, stall, kiosk) need a vehicle at speed and slow it down; light ones fly;
// - each break reports its points (same scale as the original: crate 60 … kiosk 800).
import * as THREE from 'three/webgpu';

// m: kg; vMin: slowest vehicle (m/s) that knocks it over; pts: points; perte: share of the vehicle's speed it takes; mat: chips & sound
const SPEC = {
  crate:     { nom: 'Crate',          m: 15,  vMin: 1.0, pts: 60,  perte: 0.010, mat: 'bois' },
  pcrate:    { nom: 'Crate',          m: 3,   vMin: 0.8, pts: 40,  perte: 0.004, mat: 'plastique' },
  barrel:    { nom: 'Barrel',         m: 60,  vMin: 1.5, pts: 120, perte: 0.020, mat: 'metal' },
  drum:      { nom: 'Water drum',     m: 20,  vMin: 1.0, pts: 80,  perte: 0.010, mat: 'plastique' },
  sack:      { nom: 'Cement sack',    m: 50,  vMin: 1.5, pts: 60,  perte: 0.020, mat: 'toile' },
  pot:       { nom: 'Matka',          m: 6,   vMin: 0.5, pts: 80,  perte: 0.002, mat: 'terre', casse: 1 },
  gas:       { nom: 'Gas cylinder',   m: 30,  vMin: 1.5, pts: 150, perte: 0.010, mat: 'metal' },
  cycle:     { nom: 'Bicycle',        m: 14,  vMin: 1.0, pts: 120, perte: 0.010, mat: 'metal' },
  pedicab:   { nom: 'Cycle rickshaw', m: 80,  vMin: 2.0, pts: 300, perte: 0.040, mat: 'metal' },
  chair:     { nom: 'Chair',          m: 3,   vMin: 0.8, pts: 40,  perte: 0.003, mat: 'plastique' },
  table:     { nom: 'Table',          m: 6,   vMin: 0.8, pts: 80,  perte: 0.005, mat: 'plastique' },
  stool:     { nom: 'Stool',          m: 4,   vMin: 0.8, pts: 40,  perte: 0.003, mat: 'bois' },
  bin:       { nom: 'Wheelie bin',    m: 25,  vMin: 1.0, pts: 80,  perte: 0.010, mat: 'plastique' },
  sbin:      { nom: 'Trash bin',      m: 30,  vMin: 1.0, pts: 80,  perte: 0.010, mat: 'metal' },
  cone:      { nom: 'Traffic cone',   m: 2,   vMin: 0.5, pts: 30,  perte: 0.001, mat: 'plastique' },
  barricade: { nom: 'Barricade',      m: 25,  vMin: 1.0, pts: 150, perte: 0.020, mat: 'metal' },
  parasol:   { nom: 'Parasol',        m: 8,   vMin: 0.8, pts: 100, perte: 0.005, mat: 'toile' },
  cart:      { nom: 'Food cart',      m: 150, vMin: 3.5, pts: 500, perte: 0.080, mat: 'bois' },
  stall:     { nom: 'Market stall',   m: 200, vMin: 3.5, pts: 600, perte: 0.100, mat: 'bois' },
  kiosk:     { nom: 'Chai kiosk',     m: 300, vMin: 4.0, pts: 800, perte: 0.140, mat: 'metal' },
};
// chip colours per material (linear-ish sRGB hex)
const CHIPS = {
  bois: [0x8a5a32, 0xa8743f, 0x6b4426], plastique: [0x2f6fd0, 0xd23a2a, 0xe8e4da, 0x2e9b4a], metal: [0x6f747a, 0x9aa0a6, 0x4b4f55],
  toile: [0xc9b79a, 0xd9cdb6, 0x9c8c74], terre: [0xa4532c, 0xb8653a, 0x7f3f22],
};
const SOUND = { bois: ['choc_leger_2', 0.85], plastique: ['choc_leger_1', 1.25], metal: ['choc_moyen_1', 1.0], toile: ['choc_leger_1', 0.7], terre: ['debris', 1.3] };
const G = 9.81, MAX_BODIES = 90, MAX_CHIPS = 320, CELL = 6;
const rnd = Math.random;

export function createBreakables(scene, { onBreak = () => {}, play = () => {}, dust = () => {} } = {}) {
  let props = [];                   // { name, spec, f, i, x, y, z, yaw, r, hh, gone }
  const grid = new Map();           // "cx,cz" -> props
  const bodies = [];                // tumbling / lying props
  const pending = [];               // punches and kicks that land a moment after the key press
  const key = (cx, cz) => cx + ',' + cz;

  // ---- chips: one instanced mesh of small boxes, coloured per instance
  const chipMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0.05 }), MAX_CHIPS);
  chipMesh.castShadow = true; chipMesh.receiveShadow = true; chipMesh.frustumCulled = false; chipMesh.count = 0;
  const chipCol = new THREE.Color();
  for (let i = 0; i < MAX_CHIPS; i++) chipMesh.setColorAt(i, chipCol.set(0xffffff));
  scene.add(chipMesh);
  const chips = [];                 // { p, v, q, w, s, t, col, rest }
  const dummy = new THREE.Object3D(), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), tv2 = new THREE.Vector3();

  function setProps(list) {
    props = []; grid.clear();
    for (const p of list || []) {
      const spec = SPEC[p.name]; if (!spec || !p.f) continue;
      const sz = p.f.size || [1, 1, 1];
      const it = { ...p, spec, r: Math.min(1.6, Math.max(0.22, 0.5 * Math.max(sz[0], sz[2]))), hh: Math.max(0.1, sz[1] * 0.5), gone: false };
      props.push(it);
      const k = key(Math.floor(it.x / CELL), Math.floor(it.z / CELL));
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(it);
    }
  }
  function near(x, z, R, out = []) {
    out.length = 0;
    const c0 = Math.floor((x - R) / CELL), c1 = Math.floor((x + R) / CELL), r0 = Math.floor((z - R) / CELL), r1 = Math.floor((z + R) / CELL);
    for (let cx = c0; cx <= c1; cx++) for (let cz = r0; cz <= r1; cz++) { const L = grid.get(key(cx, cz)); if (L) for (const p of L) if (!p.gone) out.push(p); }
    return out;
  }

  // ---- a prop leaves its batch and becomes a body: (vx, vy, vz) launch velocity, (wx, wy, wz) spin
  function knock(p, vx, vy, vz, wx, wy, wz, by) {
    if (p.gone) return false;
    p.gone = true;
    if (p.f.stored) p.f.stored[p.i] = null;      // cull() skips it from now on (it rebuilds the batch from stored every frame)
    p.f.hide(p.i); p.f.commit();
    const S = p.spec, sp = Math.hypot(vx, vy, vz);
    // chips and dust
    const nChips = S.casse ? 22 : Math.round(4 + Math.min(10, S.m / 12));
    for (let k = 0; k < nChips; k++) chip(p.x, p.y + p.hh * (0.4 + rnd()), p.z, vx * 0.5 + (rnd() - 0.5) * 4, 1.5 + rnd() * 3.5 + vy * 0.3, vz * 0.5 + (rnd() - 0.5) * 4, S.mat, S.casse ? 0.05 + rnd() * 0.07 : 0.025 + rnd() * 0.05, p.y);
    dust(p.x, p.y + 0.3, p.z, Math.min(2.2, 0.6 + S.m / 120));
    const [snd, rate] = SOUND[S.mat] || SOUND.bois;
    play(snd, Math.min(0.9, 0.35 + sp * 0.04 + S.m / 500), rate * (0.9 + rnd() * 0.2));
    if (S.m >= 40) play('debris', 0.25 + Math.min(0.4, S.m / 600), 0.85 + rnd() * 0.3);
    onBreak(S, p, by);
    if (S.casse) return true;                        // the matka shatters: nothing left but its pieces
    // the body: the fleet's parts as plain meshes, turning about the prop's centre
    const outer = new THREE.Group(), inner = new THREE.Group();
    for (const im of p.f.meshes) {
      if (!im.isInstancedMesh || !im.geometry || im.count === undefined) continue;
      const m = new THREE.Mesh(im.geometry, im.material); m.castShadow = true; m.receiveShadow = true; inner.add(m);
    }
    inner.position.y = -p.hh; outer.add(inner);
    outer.position.set(p.x, p.y + p.hh, p.z); outer.rotation.set(0, p.yaw, 0);
    scene.add(outer);
    const sz = p.f.size || [1, 1, 1];
    bodies.push({ o: outer, p, v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3(wx, wy, wz), ground: p.y, half: [sz[0] / 2, sz[1] / 2, sz[2] / 2], rest: 0, settle: null, t: 0 });
    if (bodies.length > MAX_BODIES) { const b = bodies.shift(); scene.remove(b.o); }
    return true;
  }
  function chip(x, y, z, vx, vy, vz, mat, s, ground) {
    const cols = CHIPS[mat] || CHIPS.bois;
    if (chips.length >= MAX_CHIPS) chips.shift();
    chips.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(vx, vy, vz), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)),
      w: new THREE.Vector3((rnd() - 0.5) * 20, (rnd() - 0.5) * 20, (rnd() - 0.5) * 20), s: [s * (0.6 + rnd()), s * (0.3 + rnd() * 0.5), s * (0.6 + rnd())], t: 0, col: cols[Math.floor(rnd() * cols.length)], g: ground });      // they land on the ground the prop stood on
  }

  // ---- hits
  // A vehicle: centre (x, z), heading yaw (forward = sin, cos), velocity (vx, vz), half length / width. Returns the share of speed lost.
  const _n = [];
  function vehicle(x, z, yaw, vx, vz, hl, hw, by = 'car') {
    const speed = Math.hypot(vx, vz);
    if (speed < 0.5) return 0;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let loss = 0;
    for (const p of near(x, z, hl + 2, _n)) {
      const dx = p.x - x, dz = p.z - z, lz = dx * fx + dz * fz, lx = dx * rx + dz * rz;
      if (Math.abs(lz) > hl + p.r * 0.8 || Math.abs(lx) > hw + p.r * 0.8) continue;
      const S = p.spec;
      if (speed < S.vMin) continue;
      const light = 1 / (1 + S.m / 60), side = Math.sign(lx || rnd() - 0.5), spread = (0.4 + rnd() * 0.6) * speed * 0.35 * light;
      const kf = (0.9 + rnd() * 0.25) * (0.45 + 0.75 * light);
      const lvx = vx * kf + rx * side * spread, lvz = vz * kf + rz * side * spread;
      const vy = Math.min(9, (1.2 + speed * 0.22) * (0.35 + 0.8 * light));
      const spin = (2 + speed * 0.5) * (0.4 + light);
      if (knock(p, lvx, vy, lvz, -fz * spin * (0.6 + rnd()), (rnd() - 0.5) * spin, fx * spin * (0.6 + rnd()), by)) loss += S.perte;
    }
    return Math.min(0.5, loss);
  }
  // A punch / kick / bat at (x, z) facing th; it lands a moment after the key press, when the blow does.
  function strike(x, z, th, type) {
    pending.push({ t: type === 'pied' ? 0.26 : 0.18, x, z, th, type });
  }
  function doStrike({ x, z, th, type }) {
    const fx = Math.sin(th), fz = Math.cos(th), reach = type === 'bat' ? 1.5 : 1.15, hx = x + fx * reach, hz = z + fz * reach;
    const power = type === 'bat' ? 9 : type === 'pied' ? 7 : 4.5, maxM = type === 'bat' ? 90 : type === 'pied' ? 70 : 35;
    let hit = false;
    for (const p of near(hx, hz, 1.6, _n)) {
      if (p.spec.m > maxM) continue;
      const d = Math.hypot(p.x - hx, p.z - hz); if (d > 0.75 + p.r) continue;
      const light = 1 / (1 + p.spec.m / 25), sp = power * (0.5 + light);
      knock(p, fx * sp, 1.2 + light * 3.2, fz * sp, -fz * sp * 1.4, (rnd() - 0.5) * 4, fx * sp * 1.4, 'strike'); hit = true;
    }
    return hit;
  }
  // A blast (RPG, tank, Kamehameha, car explosion): everything within r goes, flung away from the centre.
  function blast(x, z, r, by = 'blast') {
    for (const p of near(x, z, r, _n)) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > r) continue;
      const k = 1 - d / r, light = 1 / (1 + p.spec.m / 80), sp = (4 + 16 * k) * (0.4 + light), ux = dx / (d || 1), uz = dz / (d || 1);
      knock(p, ux * sp, (3 + 9 * k) * (0.4 + light), uz * sp, -uz * sp, (rnd() - 0.5) * 6, ux * sp, by);
    }
  }

  // ---- simulation
  const corner = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), ax = new THREE.Vector3();
  function lowestCorner(b) {
    let low = Infinity; const h = b.half;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]).applyQuaternion(b.o.quaternion);
      if (corner.y < low) low = corner.y;
    }
    return low;
  }
  function step(dt) {
    if (!dt) return;
    dt = Math.min(dt, 1 / 30);
    for (let k = pending.length - 1; k >= 0; k--) { const s = pending[k]; s.t -= dt; if (s.t <= 0) { doStrike(s); pending.splice(k, 1); } }
    for (const b of bodies) {
      if (b.rest > 1.2) continue;          // asleep: lying where it landed
      b.t += dt;
      const o = b.o;
      if (b.settle) {                      // easing onto its flattest side
        b.settle.k = Math.min(1, b.settle.k + dt * 4);
        o.quaternion.slerpQuaternions(b.settle.from, b.settle.to, b.settle.k * b.settle.k * (3 - 2 * b.settle.k));
        o.position.y = b.ground - lowestCorner(b);
        if (b.settle.k >= 1) b.rest = 2;
        continue;
      }
      b.v.y -= G * dt;
      o.position.addScaledVector(b.v, dt);
      const wl = b.w.length();
      if (wl > 1e-4) { tq.setFromAxisAngle(ax.copy(b.w).divideScalar(wl), wl * dt); o.quaternion.premultiply(tq); }
      const low = o.position.y + lowestCorner(b);
      if (low < b.ground) {                // on the ground: bounce, slide, lose spin
        o.position.y += b.ground - low;
        if (b.v.y < 0) b.v.y = -b.v.y * (b.v.y < -3 ? 0.28 : 0);
        const fr = Math.exp(-dt * 5.5); b.v.x *= fr; b.v.z *= fr; b.w.multiplyScalar(Math.exp(-dt * 3.2));
        // ground contact turns sliding into rolling: a little spin from the slide
        b.w.x += b.v.z * dt * 1.8; b.w.z -= b.v.x * dt * 1.8;
        const e = Math.hypot(b.v.x, b.v.y, b.v.z) + b.w.length() * 0.4;
        if (e < 0.9 || b.t > 6) {          // slow enough: lie down on the side nearest the ground
          let best = null, bd = -2;
          for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            tv.set(x, y, z).applyQuaternion(o.quaternion); const d = -tv.y;      // the face pointing down
            if (d > bd) { bd = d; best = tv2.copy(tv); }
          }
          const fix = new THREE.Quaternion().setFromUnitVectors(best.normalize(), up.clone().negate());
          b.settle = { from: o.quaternion.clone(), to: fix.multiply(o.quaternion.clone()), k: 0 };
          b.v.set(0, 0, 0); b.w.set(0, 0, 0);
        }
      }
    }
    // chips
    let n = 0;
    for (let k = chips.length - 1; k >= 0; k--) {
      const c = chips[k]; c.t += dt;
      if (c.t > 9) { chips.splice(k, 1); continue; }
      if (c.p.y > c.g + c.s[1] * 0.5 || c.v.y > 0) {
        c.v.y -= G * dt; c.p.addScaledVector(c.v, dt);
        const wl = c.w.length(); if (wl > 1e-4) { tq.setFromAxisAngle(ax.copy(c.w).divideScalar(wl), wl * dt); c.q.premultiply(tq); }
        if (c.p.y < c.g + c.s[1] * 0.5) { c.p.y = c.g + c.s[1] * 0.5; c.v.y = -c.v.y * 0.25; c.v.x *= 0.5; c.v.z *= 0.5; c.w.multiplyScalar(0.4); if (Math.abs(c.v.y) < 0.6) c.v.y = 0; }
      }
    }
    for (const c of chips) {
      dummy.position.copy(c.p); dummy.quaternion.copy(c.q);
      const fade = c.t > 7 ? Math.max(0.001, 1 - (c.t - 7) / 2) : 1;
      dummy.scale.set(c.s[0] * fade, c.s[1] * fade, c.s[2] * fade); dummy.updateMatrix();
      chipMesh.setMatrixAt(n, dummy.matrix); chipMesh.setColorAt(n, chipCol.set(c.col)); n++;
    }
    chipMesh.count = n; chipMesh.instanceMatrix.needsUpdate = true; if (chipMesh.instanceColor) chipMesh.instanceColor.needsUpdate = true;
  }
  // back to the showcase: everything stands where it was
  function reset() {
    for (const b of bodies) scene.remove(b.o);
    bodies.length = 0; chips.length = 0; pending.length = 0; chipMesh.count = 0;
    const touched = new Set();
    for (const p of props) if (p.gone) {
      p.gone = false; if (p.f.stored) p.f.stored[p.i] = [p.x, p.y, p.z, p.yaw, 0, 1];
      p.f.set(p.i, p.x, p.y, p.z, p.yaw); touched.add(p.f);
    }
    for (const f of touched) f.commit();
  }
  return { setProps, vehicle, strike, blast, step, reset, get broken() { return props.filter((p) => p.gone).length; }, get count() { return props.length; }, get bodies() { return bodies; } };
}
