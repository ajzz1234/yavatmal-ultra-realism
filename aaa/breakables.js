// Started as a copy of showcase/breakables.js; the two are separate files now, a change to one does not reach the other.
// Breakable street furniture for the new game. It plays the part of the original game's casse.js (whose objects were Marine Drive
// beach furniture drawn by the old WebGL renderer) for what Yavatmal actually has:
// - the street props placed by main.js (crates, barrels, drums, cement sacks, matkas, gas cylinders, bicycles, cycle rickshaws, plastic
//   chairs and tables, stools, bins, cones, barricades, parasols, food carts, market stalls, chai kiosks): they tumble and come to rest
//   lying on a side; matkas shatter;
// - the trees (neem, peepal, banyan, gulmohar) and the coconut palms, and the electric poles along the footpaths (the town's street
//   lights hang from them): they topple from the base; a pole brings its wires down in a shower of sparks;
// - the shop signs and hoardings of the original city: they come down when the car slams into the shop front below them, or in a blast.
// Hit by the player's car, the RX100, the roam car, a punch, a kick, the bat or an explosion. Each break throws chips of its own material,
// a puff of dust, a sound, and reports its points (same scale as the original: crate 60 … kiosk 800, palm 400).
import * as THREE from 'three/webgpu';

// m: kg; vMin: slowest vehicle (m/s) that knocks it over (below it, a heavy one stops the car); pts: points; perte: share of the vehicle's
// speed it takes; mat: chips & sound; topple: falls from its base; accroche: hangs on a facade (car can't reach it, facade hits drop it)
import { SPECS } from './places.js';
const SPEC = {
  ...SPECS,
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
  moped:     { nom: 'Scooter',        m: 105, vMin: 2.0, pts: 260, perte: 0.045, mat: 'metal' },
  scooter:   { nom: 'Chetak',         m: 110, vMin: 2.0, pts: 280, perte: 0.045, mat: 'metal' },
  moto:      { nom: 'Motorcycle',     m: 150, vMin: 2.5, pts: 320, perte: 0.060, mat: 'metal' },
  bullet:    { nom: 'Bullet',         m: 185, vMin: 2.8, pts: 380, perte: 0.075, mat: 'metal' },
  tree:      { nom: 'Tree',           m: 2500, vMin: 21.0, pts: 600, perte: 0.40, mat: 'bois', topple: 1, feuilles: 1, heavy: 1 },
  palm:      { nom: 'Palm tree',      m: 900, vMin: 16.0, pts: 400, perte: 0.14, mat: 'bois', topple: 1, feuilles: 1, heavy: 1 },
  pole:      { nom: 'Electric pole',  m: 400, vMin: 5.0, pts: 350, perte: 0.12, mat: 'beton', topple: 1, elec: 1, heavy: 1 },
  // animals are never knocked over: a cow stops a car, goats and dogs jump aside (solid.js)
  cow:       { nom: 'Cow',     m: 400, vMin: 999, beast: 1 }, buffalo: { nom: 'Buffalo', m: 600, vMin: 999, beast: 1 }, goat: { nom: 'Goat', m: 30, vMin: 999, beast: 1 }, dog: { nom: 'Dog', m: 18, vMin: 999, beast: 1 },
  sign:      { nom: 'Shop sign',      m: 20,  vMin: 0,   pts: 200, perte: 0,    mat: 'verre', accroche: 1 },
};
// chip colours per material
const CHIPS = {
  bois: [0x8a5a32, 0xa8743f, 0x6b4426], plastique: [0x2f6fd0, 0xd23a2a, 0xe8e4da, 0x2e9b4a], metal: [0x6f747a, 0x9aa0a6, 0x4b4f55],
  toile: [0xc9b79a, 0xd9cdb6, 0x9c8c74], terre: [0xa4532c, 0xb8653a, 0x7f3f22], beton: [0x9a9890, 0xb5b2a8, 0x7d7b74],
  verre: [0xe8e2d4, 0xd8463a, 0x2a6cc8, 0xf2c230], feuilles: [0x3d6b22, 0x527f2c, 0x2f5418, 0x6b8f34],
};
const SOUND = { bois: ['wood', 1], plastique: ['plastic', 1], metal: ['tin', 1], toile: ['fall', 1.25], terre: ['pot', 1], beton: ['crash_mid', 0.75], verre: ['glass', 1] }, HEAVY = { bois: ['wood', 0.78], metal: ['crash_mid', 1] };      // names of blender/sounds.py; from 90 kg on it is a crash
const G = 9.81, MAX_BODIES = 110, MAX_CHIPS = 420, CELL = 6;
const rnd = Math.random;

export function createBreakables(scene, { onBreak = () => {}, play = () => {}, dust = () => {}, spark = () => {}, onTumble = () => {}, wall = null } = {}) {
  let beasts = [], items = [];                   // every breakable thing: { kind, spec, x, y, z, r, gone, hide(), show(), make() }
  const grid = new Map();
  const bodies = [];                // falling / lying things
  const pending = [];               // punches and kicks that land a moment after the key press
  const bumped = new Map();         // heavy things the car ran into too slowly: cooldown, so the thud plays once
  const key = (cx, cz) => cx + ',' + cz;
  const dummy = new THREE.Object3D(), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), tv2 = new THREE.Vector3(), tm = new THREE.Matrix4();

  // ---- chips: one instanced mesh of small boxes, coloured per instance
  const chipMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0.05 }), MAX_CHIPS);
  chipMesh.castShadow = true; chipMesh.receiveShadow = true; chipMesh.frustumCulled = false; chipMesh.count = 0;
  const chipCol = new THREE.Color();
  for (let i = 0; i < MAX_CHIPS; i++) chipMesh.setColorAt(i, chipCol.set(0xffffff));
  scene.add(chipMesh);
  const chips = [];

  // ---------------------------------------------------------------- registering
  function add(it) {
    items.push(it);
    const k = key(Math.floor(it.x / CELL), Math.floor(it.z / CELL));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(it);
  }
  // somebody has put it down elsewhere
  function moved(it) { for (const [k, L] of grid) { const i = L.indexOf(it); if (i >= 0) { L.splice(i, 1); if (!L.length) grid.delete(k); break; } } const k = key(Math.floor(it.x / CELL), Math.floor(it.z / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(it); }
  function clear() { items = []; beasts = []; grid.clear(); }
  // street props: a slot in a static fleet (makeFleetGLB), drawn near the camera from fleet.stored
  function fleetItem(kind, spec, f, i, x, y, z, yaw, sc = 1) {
    const sz = f.size || [1, 1, 1];
    return {
      kind, spec, x, y, z, yaw, q0: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), f, i, r: Math.min(1.6, Math.max(0.22, 0.5 * Math.max(sz[0], sz[2]) * sc)), hh: Math.max(0.1, sz[1] * 0.5 * sc), h: sz[1] * sc, sc, gone: false,
      stored: f.stored && f.stored[i] ? f.stored[i].slice() : [x, y, z, yaw, 0, sc],
      hide() { if (f.stored) f.stored[i] = null; f.hide(i); f.commit(); },       // cull() skips it from now on
      show() { if (f.stored) f.stored[i] = this.stored.slice(); const s = this.stored; f.set(i, s[0], s[1], s[2], s[3], s[4], s[5]); f.commit(); },
      // the fleet's parts as plain meshes, placed as the instance was, relative to (x, y, z)
      parts() {
        const s = this.stored; if (f.partsOf) { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, s[4], 'YXZ'); dummy.scale.setScalar(s[5]); dummy.updateMatrix(); return f.partsOf(i, dummy.matrix.clone()); } dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, s[4], 'YXZ'); dummy.scale.setScalar(s[5]); dummy.updateMatrix();      // (the yaw goes on the body: q0)
        return f.meshes.filter((im) => im.isInstancedMesh && im.geometry && !im.userData.far).map((im) => ({ geo: im.geometry, mat: im.material, m: dummy.matrix.clone() }));
      },
    };
  }
  function setProps(list) {
    const n0 = items.length, m0 = beasts.length;
    for (const p of list || []) { const spec = SPEC[p.name]; if (!spec || !p.f) continue; const it = fleetItem(p.name, spec, p.f, p.i, p.x, p.y, p.z, p.yaw); if (spec.beast) { it.home = [p.x, p.z]; beasts.push(it); } else add(it); }
    return items.slice(n0).concat(beasts.slice(m0));
  }
  // trees (trees.js: wood + leaves instance slots), palms (a fleet), and the original city's poles and signs (triangles of merged meshes)
  function setWorld({ trees = [], palms = null, ville = [] } = {}) {
    const n0 = items.length; for (const t of trees) {
      add({
        kind: 'tree', spec: SPEC.tree, x: t.x, y: 0, z: t.z, r: Math.max(0.25, t.trunkR * 1.1), h: t.h, crown: t.crown, gone: false, src: t,
        hide() { for (const p of t.parts) { p.im.setMatrixAt(p.i, tm.makeScale(0, 0, 0)); p.im.instanceMatrix.needsUpdate = true; } },
        show() { for (const p of t.parts) { p.im.setMatrixAt(p.i, p.m); p.im.instanceMatrix.needsUpdate = true; } },
        parts() { return t.parts.map((p) => ({ geo: p.im.geometry, mat: p.im.material, m: tm.makeTranslation(-t.x, 0, -t.z).multiply(p.m).clone() })); },
      });
    }
    if (palms && palms.stored) palms.stored.forEach((s, i) => {
      if (!s) return;
      const it = fleetItem('palm', SPEC.palm, palms, i, s[0], s[1], s[2], s[3], s[5]);
      it.r = 0.32 * s[5]; it.h = 11 * s[5]; it.crown = 3.5 * s[5];
      add(it);
    });
    for (const b of ville) {
      const spec = SPEC[b.kind]; if (!spec) continue;
      add(mergedItem(b, spec));
    }
    return items.slice(n0);
  }
  // a square of the whole town goes (app only): what lies about of it goes too
  function drop(list) {
    const s = new Set(list); let n = 0; for (const p of items) if (!s.has(p)) items[n++] = p; items.length = n; n = 0; for (const p of beasts) if (!s.has(p)) beasts[n++] = p; beasts.length = n; for (const p of list) { const k = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL)), L = grid.get(k), i = L ? L.indexOf(p) : -1; if (i >= 0) { L.splice(i, 1); if (!L.length) grid.delete(k); } }
    for (let i = bodies.length - 1; i >= 0; i--) if (s.has(bodies[i].p)) { scene.remove(bodies[i].o); disposeBody(bodies[i]); bodies.splice(i, 1); }
  }
  // part of a merged city mesh: its triangles are collapsed to hide it, and copied out to make the falling body
  function mergedItem(b, spec) {
    const all = b.parts.concat(b.wires || []);
    const saved = all.map(({ mesh, tris }) => { const a = mesh.geometry.attributes.position.array, out = new Float32Array(tris.length * 9); tris.forEach((t, k) => out.set(a.subarray(t * 3, t * 3 + 9), k * 9)); return out; });
    const write = (j, collapse) => {
      const { mesh, tris } = all[j], attr = mesh.geometry.attributes.position, a = attr.array, src = saved[j];
      let lo = Infinity, hi = -Infinity;
      tris.forEach((t, k) => {
        const o = t * 3;
        if (collapse) for (let c = 0; c < 9; c++) a[o + c] = src[k * 9 + (c % 3)]; else a.set(src.subarray(k * 9, k * 9 + 9), o);
        lo = Math.min(lo, o); hi = Math.max(hi, o + 9);
      });
      if (attr.clearUpdateRanges) { attr.clearUpdateRanges(); attr.addUpdateRange(lo, hi - lo); }
      attr.needsUpdate = true;
    };
    let h = 0;
    for (const s of saved.slice(0, b.parts.length)) for (let k = 1; k < s.length; k += 3) h = Math.max(h, s[k]);
    return {
      kind: b.kind, spec, x: b.x, y: b.y || 0, z: b.z, r: b.kind === 'pole' ? 0.2 : Math.max(0.5, (b.w || 1) / 2), h: b.kind === 'pole' ? h : (b.y1 || h) - (b.y || 0),
      y1: b.y1, w: b.w, gone: false, wires: b.wires || [],
      hide() { for (let j = 0; j < all.length; j++) write(j, true); },
      show() { for (let j = 0; j < all.length; j++) write(j, false); },
      // only the item's own parts fall (the wires just snap); positions relative to (x, y, z)
      // A sign is turned into its own frame (local z = the way it faces), so its box is its real width × height × thickness
      parts() {
        let cy = 1, sy = 0;
        if (b.kind === 'sign') {
          const N = b.parts[0].mesh.geometry.attributes.normal, t0 = b.parts[0].tris[0];
          const yaw = N ? Math.atan2(N.array[t0 * 3], N.array[t0 * 3 + 2]) : 0;
          cy = Math.cos(yaw); sy = Math.sin(yaw); this.q0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
        }
        const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        const out = b.parts.map(({ mesh, tris }, j) => {
          const g = mesh.geometry, src = saved[j], n = tris.length * 3, P = new Float32Array(n * 3);
          for (let k = 0; k < n; k++) {
            const wx = src[k * 3] - this.x, wy = src[k * 3 + 1] - this.y, wz = src[k * 3 + 2] - this.z;
            P[k * 3] = wx * cy - wz * sy; P[k * 3 + 1] = wy; P[k * 3 + 2] = wx * sy + wz * cy;
            for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], P[k * 3 + c]); hi[c] = Math.max(hi[c], P[k * 3 + c]); }
          }
          const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
          for (const [name, size] of [['normal', 3], ['color', 3], ['uv', 2]]) {
            const A = g.attributes[name]; if (!A) continue;
            const o = new Float32Array(n * size); tris.forEach((t, k) => o.set(A.array.subarray(t * size, t * size + 3 * size), k * 3 * size));
            if (name === 'normal') for (let k = 0; k < n; k++) { const x = o[k * 3], z = o[k * 3 + 2]; o[k * 3] = x * cy - z * sy; o[k * 3 + 2] = x * sy + z * cy; }
            geo.setAttribute(name, new THREE.BufferAttribute(o, size));
          }
          return { geo, mat: mesh.material, m: new THREE.Matrix4(), own: true };
        });
        this.half = [0, 1, 2].map((c) => Math.max(0.04, (hi[c] - lo[c]) / 2));
        return out;
      },
    };
  }
  function near(x, z, R, out = []) {
    out.length = 0;
    const c0 = Math.floor((x - R) / CELL), c1 = Math.floor((x + R) / CELL), r0 = Math.floor((z - R) / CELL), r1 = Math.floor((z + R) / CELL);
    for (let cx = c0; cx <= c1; cx++) for (let cz = r0; cz <= r1; cz++) { const L = grid.get(key(cx, cz)); if (L) for (const p of L) if (!p.gone) out.push(p); }
    return out;
  }

  // ---------------------------------------------------------------- breaking
  // (vx, vy, vz) launch velocity, (wx, wy, wz) spin; toppling things only use the horizontal push
  function knock(p, vx, vy, vz, wx, wy, wz, by) {
    if (p.gone) return false;
    p.gone = true;
    p.hide();
    const S = p.spec, sp = Math.hypot(vx, vy, vz);
    const [snd, rate] = (S.m >= 90 && HEAVY[S.mat]) || SOUND[S.mat] || SOUND.bois;
    play(snd, Math.min(0.95, 0.35 + sp * 0.04 + S.m / 600), rate * (0.9 + rnd() * 0.2), p, S, sp);
    if (S.m >= 40) play('debris', 0.25 + Math.min(0.45, S.m / 900), 0.85 + rnd() * 0.3, p);
    if (S.topple) {
      const len = Math.hypot(vx, vz) || 1, dx = vx / len, dz = vz / len;
      for (let k = 0; k < 10; k++) chip(p.x, p.y + 0.2 + rnd() * 0.8, p.z, dx * 2 + (rnd() - 0.5) * 3, 1 + rnd() * 3, dz * 2 + (rnd() - 0.5) * 3, S.mat, 0.03 + rnd() * 0.06, p.y);
      dust(p.x, p.y + 0.4, p.z, 1.4);
      if (S.elec) for (const w of p.wires) electrocute(w);
      topple(p, dx, dz, sp);
    } else {
      const nChips = S.casse ? 22 : Math.round(4 + Math.min(10, S.m / 12));
      const gy = p.kind === 'sign' ? 0.17 : p.y;
      for (let k = 0; k < nChips; k++) chip(p.x, p.y + (p.hh || 0.3) * (0.4 + rnd()), p.z, vx * 0.5 + (rnd() - 0.5) * 4, 1.5 + rnd() * 3.5 + vy * 0.3, vz * 0.5 + (rnd() - 0.5) * 4, S.mat, S.casse ? 0.05 + rnd() * 0.07 : 0.025 + rnd() * 0.05, gy);
      dust(p.x, gy + 0.3, p.z, Math.min(2.2, 0.6 + S.m / 120));
      if (!S.casse) tumble(p, vx, vy, vz, wx, wy, wz);
    }
    onBreak(S, p, by);
    return true;
  }
  function chip(x, y, z, vx, vy, vz, mat, s, ground) {
    const cols = CHIPS[mat] || CHIPS.bois;
    if (chips.length >= MAX_CHIPS) chips.shift();
    chips.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(vx, vy, vz), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)),
      w: new THREE.Vector3((rnd() - 0.5) * 20, (rnd() - 0.5) * 20, (rnd() - 0.5) * 20), s: [s * (0.6 + rnd()), s * (0.3 + rnd() * 0.5), s * (0.6 + rnd())], t: 0, col: cols[Math.floor(rnd() * cols.length)], g: ground });
  }
  // wires snap: sparks all along the span, then they are gone
  function electrocute(w) {
    const a = w.mesh.geometry.attributes.position.array;
    for (let k = 0; k < w.tris.length; k += Math.max(1, Math.floor(w.tris.length / 14))) {
      const o = w.tris[k] * 3;
      for (let n = 0; n < 3; n++) spark(a[o], a[o + 1], a[o + 2], (rnd() - 0.5) * 5, 1 + rnd() * 4, (rnd() - 0.5) * 5);
    }
    const m = w.tris[w.tris.length >> 1] * 3; if (m >= 0) play('glass', 0.6, 1, { x: a[m], y: a[m + 1], z: a[m + 2] });
  }
  function bodyGroup(p, pivotY) {
    const outer = new THREE.Group(), inner = new THREE.Group();
    for (const part of p.parts()) {
      const m = new THREE.Mesh(part.geo, part.mat); m.matrixAutoUpdate = false; m.matrix.copy(part.m); m.castShadow = true; m.receiveShadow = true;
      m.userData.own = !!part.own; inner.add(m);
    }
    inner.position.y = -pivotY; outer.add(inner);
    return outer;
  }
  // free body: tumbles about its centre, lies down on its flattest side
  function tumble(p, vx, vy, vz, wx, wy, wz) {
    let half;
    if (p.kind === 'sign') { const w = (p.w || 1) / 2, hh = ((p.y1 || p.y + 1) - p.y) / 2; p.hh = hh; half = [Math.max(0.05, Math.abs(Math.cos(0)) * w), hh, Math.max(0.05, w * 0.15)]; }
    else { const sz = p.f && p.f.size ? p.f.size : [1, 1, 1], s = p.sc || 1; half = [sz[0] / 2 * s, sz[1] / 2 * s, sz[2] / 2 * s]; }
    const outer = bodyGroup(p, p.hh || 0.3);
    outer.position.set(p.x, p.y + (p.hh || 0.3), p.z);
    if (p.q0) outer.quaternion.copy(p.q0);
    if (p.half) half = p.half;      // a sign: its box in its own frame (set by parts())
    scene.add(outer); onTumble(p, outer, Math.hypot(vx, vy, vz));
    push({ type: 'tumble', o: outer, p, v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3(wx, wy, wz), ground: p.kind === 'sign' ? 0.17 : p.y, half, rest: 0, settle: null, t: 0 });
  }
  // toppling: turns about its foot towards (dx, dz) under gravity until it lies on the ground (a tree on its crown)
  function topple(p, dx, dz, sp) {
    const outer = bodyGroup(p, 0);
    outer.position.set(p.x, p.y, p.z);
    scene.add(outer);
    const L = Math.max(2, p.h || 6), crown = p.crown || 0;
    // the angle at which it rests: flat for a pole, propped up by its crown for a tree
    // (the crown, about 0.6 × its spread in radius, rests on the ground: its centre, L up the trunk, ends that high when it lies at acos(R / L))
    const lie = crown ? Math.acos(Math.min(0.9, crown * 0.6 / L)) : Math.PI / 2 - Math.atan2(0.15, L);
    if (p.q0) outer.quaternion.copy(p.q0);
    push({ type: 'topple', o: outer, p, q0: p.q0 || null, axis: new THREE.Vector3(dz, 0, -dx).normalize(), th: 0.02, w: 0.25 + Math.min(1.6, sp * 0.07), L, lie, slide: new THREE.Vector3(dx, 0, dz).multiplyScalar(Math.min(3, sp * 0.15)), rest: 0, bounced: 0, t: 0 });
  }
  function push(b) {
    bodies.push(b);
    if (bodies.length > MAX_BODIES) { const old = bodies.shift(); scene.remove(old.o); disposeBody(old); }
  }
  function disposeBody(b) { b.o.traverse((m) => { if (m.isMesh && m.userData.own) m.geometry.dispose(); }); }

  // ---------------------------------------------------------------- hits
  // A vehicle: centre (x, z), heading yaw (forward = sin, cos), velocity (vx, vz), half length / width.
  // Returns the share of speed it loses (close to 1 when it runs into a tree or a pole too slowly to bring it down).
  const _n = [];
  function vehicle(x, z, yaw, vx, vz, hl, hw, by = 'car') {
    const speed = Math.hypot(vx, vz);
    if (speed < 0.5) return 0;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let loss = 0;
    for (const p of near(x, z, hl + 2, _n)) {
      const S = p.spec; if (S.accroche) continue;
      const dx = p.x - x, dz = p.z - z, lz = dx * fx + dz * fz, lx = dx * rx + dz * rz;
      if (Math.abs(lz) > hl + p.r * 0.8 || Math.abs(lx) > hw + p.r * 0.8) continue;
      if (speed < S.vMin) {
        if (S.heavy) {      // a trunk or a pole the car can't bring down: it stops the car
          const t = bumped.get(p) || 0, now = performance.now();
          if (now - t > 700 && speed > 1.5) { bumped.set(p, now); play(S.mat === 'bois' ? 'wood' : 'crash_mid', Math.min(1, 0.4 + speed * 0.05), 0.8, p); for (let k = 0; k < 6; k++) chip(p.x - fx * p.r, 0.6 + rnd() * 0.6, p.z - fz * p.r, -fx * 2 + (rnd() - 0.5) * 2, 1 + rnd() * 2, -fz * 2 + (rnd() - 0.5) * 2, S.mat, 0.03, p.y); }
          loss = Math.max(loss, 0.9);
        }
        continue;
      }
      const light = 1 / (1 + S.m / 60), side = Math.sign(lx || rnd() - 0.5), spread = (0.4 + rnd() * 0.6) * speed * 0.35 * light;
      const kf = (0.9 + rnd() * 0.25) * (0.45 + 0.75 * light);
      const lvx = vx * kf + rx * side * spread, lvz = vz * kf + rz * side * spread;
      const vy = Math.min(9, (1.2 + speed * 0.22) * (0.35 + 0.8 * light));
      const spin = (2 + speed * 0.5) * (0.4 + light);
      if (S.topple) { if (knock(p, vx, 0, vz, 0, 0, 0, by)) loss += S.perte; }
      else if (knock(p, lvx, vy, lvz, -fz * spin * (0.6 + rnd()), (rnd() - 0.5) * spin, fx * spin * (0.6 + rnd()), by)) loss += S.perte;
    }
    return Math.min(0.9, loss);
  }
  // what lies on the ground is struck again: it slides and rolls off
  function wake(b, vx, vz, by = 'car') {
    if (b.type !== 'tumble') return; const sp = Math.hypot(vx, vz), light = 1 / (1 + b.p.spec.m / 60), k = 0.5 + 0.6 * light, ux = vx / (sp || 1), uz = vz / (sp || 1); if (sp < 0.4 || b.hit > b.t - 0.25) return;
    b.hit = b.t; b.rest = 0; b.settle = null; b.box = null; b.v.set(vx * k + uz * (rnd() - 0.5) * sp * 0.4, Math.min(5, 0.5 + sp * 0.16) * (0.3 + light), vz * k - ux * (rnd() - 0.5) * sp * 0.4); b.w.set(uz * sp * 0.5 * light, (rnd() - 0.5) * 3, -ux * sp * 0.5 * light); const [snd, rate] = (b.p.spec.m >= 90 && HEAVY[b.p.spec.mat]) || SOUND[b.p.spec.mat] || SOUND.bois; play(snd, Math.min(0.8, 0.2 + sp * 0.04), rate * (0.85 + rnd() * 0.25), b.o.position);
  }
  // somebody runs into a chair, a crate, a cone
  function nudge(p, dx, dz, sp) { const l = 1 / (1 + p.spec.m / 14); return knock(p, dx * sp * 0.55 * (0.5 + l), 0.7 + l * 1.3, dz * sp * 0.55 * (0.5 + l), dz * sp * 0.6, (rnd() - 0.5) * 3, -dx * sp * 0.6, 'walk'); }
  // The car slams into a shop front at (x, z) with speed v (towards the facade): the signs above it come down.
  function facade(x, z, v, nx = 0, nz = 0) {
    if (v < 2.5) return 0;
    let n = 0;
    for (const p of near(x, z, 4.5, _n)) {
      if (p.kind !== 'sign' || p.y > 6.5) continue;
      if (Math.hypot(p.x - x, p.z - z) > 2.2 + (p.w || 1) / 2) continue;
      knock(p, -nx * (1 + rnd() * 2), 0.5 + rnd(), -nz * (1 + rnd() * 2), (rnd() - 0.5) * 3, (rnd() - 0.5) * 2, (rnd() - 0.5) * 3, 'car'); n++;
    }
    return n;
  }
  // A punch / kick / bat at (x, z) facing th; it lands a moment after the key press, when the blow does.
  function strike(x, z, th, type, t = type === 'pied' ? 0.26 : 0.18) { pending.push({ t, x, z, th, type }); }
  function doStrike({ x, z, th, type }) {
    const fx = Math.sin(th), fz = Math.cos(th), reach = type === 'bat' ? 1.5 : 1.15, hx = x + fx * reach, hz = z + fz * reach;
    const power = type === 'bat' ? 9 : type === 'pied' ? 7 : 4.5, maxM = type === 'bat' ? 90 : type === 'pied' ? 70 : 35;
    for (const p of near(hx, hz, 1.6, _n)) {
      if (p.spec.m > maxM || p.spec.accroche || p.spec.topple) continue;
      const d = Math.hypot(p.x - hx, p.z - hz); if (d > 0.75 + p.r) continue;
      const light = 1 / (1 + p.spec.m / 25), sp = power * (0.5 + light);
      knock(p, fx * sp, 1.2 + light * 3.2, fz * sp, -fz * sp * 1.4, (rnd() - 0.5) * 4, fx * sp * 1.4, 'strike');
    }
  }
  // A blast (RPG, tank, Kamehameha, car explosion): everything within r goes, flung (or felled) away from the centre.
  function blast(x, z, r, by = 'blast') {
    for (const p of near(x, z, r, _n)) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > r) continue;
      const k = 1 - d / r, ux = dx / (d || 1), uz = dz / (d || 1);
      // trees only fall to a heavy blast, close to its centre; poles go more easily
      if (p.spec.topple) { if (p.kind === 'pole' ? k > 0.25 : (k > 0.6 && r >= 6)) knock(p, ux * (6 + 12 * k), 0, uz * (6 + 12 * k), 0, 0, 0, by); continue; }
      const light = 1 / (1 + p.spec.m / 80), sp = (4 + 16 * k) * (0.4 + light);
      knock(p, ux * sp, (3 + 9 * k) * (0.4 + light), uz * sp, -uz * sp, (rnd() - 0.5) * 6, ux * sp, by);
    }
  }

  // ---------------------------------------------------------------- simulation
  const corner = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), ax = new THREE.Vector3();
  function lowestCorner(b) {
    let low = Infinity; const h = b.half;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]).applyQuaternion(b.o.quaternion);
      if (corner.y < low) low = corner.y;
    }
    return low;
  }
  function stepTumble(b, dt) {
    const o = b.o;
    if (b.settle) {                      // easing onto its flattest side
      b.settle.k = Math.min(1, b.settle.k + dt * 4);
      o.quaternion.slerpQuaternions(b.settle.from, b.settle.to, b.settle.k * b.settle.k * (3 - 2 * b.settle.k));
      o.position.y = b.ground - lowestCorner(b);
      if (b.settle.k >= 1) b.rest = 2;
      return;
    }
    b.v.y -= G * dt;
    o.position.addScaledVector(b.v, dt);
    if (wall && b.p.kind !== 'sign') { const r = Math.min(1.7, Math.max(b.half[0], b.half[2]) * 0.75), sp = Math.hypot(b.v.x, b.v.z), q = sp > 0.3 ? wall(o.position.x, o.position.z, r, Math.max(0, o.position.y - b.half[1])) : null; if (q && q.choc) { o.position.x = q.x; o.position.z = q.z; const vn = b.v.x * q.nx + b.v.z * q.nz; if (vn < 0) { b.v.x -= q.nx * vn * 1.35; b.v.z -= q.nz * vn * 1.35; b.w.multiplyScalar(0.7); if (vn < -3) { const [snd, rate] = (b.p.spec.m >= 90 && HEAVY[b.p.spec.mat]) || SOUND[b.p.spec.mat] || SOUND.bois; play(snd, Math.min(0.8, -vn * 0.06), rate * 0.9, o.position); } } } }
    const wl = b.w.length();
    if (wl > 1e-4) { tq.setFromAxisAngle(ax.copy(b.w).divideScalar(wl), wl * dt); o.quaternion.premultiply(tq); }
    const low = o.position.y + lowestCorner(b);
    if (low < b.ground) {
      o.position.y += b.ground - low;
      if (b.v.y < 0) b.v.y = -b.v.y * (b.v.y < -3 ? 0.28 : 0);
      const fr = Math.exp(-dt * 5.5); b.v.x *= fr; b.v.z *= fr; b.w.multiplyScalar(Math.exp(-dt * 3.2));
      b.w.x += b.v.z * dt * 1.8; b.w.z -= b.v.x * dt * 1.8;
      const e = Math.hypot(b.v.x, b.v.y, b.v.z) + b.w.length() * 0.4;
      if (e < 0.9 || b.t > 6) {
        let best = null, bd = -2;
        for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          tv.set(x, y, z).applyQuaternion(o.quaternion); const d = -tv.y;
          if (d > bd) { bd = d; best = tv2.copy(tv); }
        }
        const fix = new THREE.Quaternion().setFromUnitVectors(best.normalize(), up.clone().negate());
        b.settle = { from: o.quaternion.clone(), to: fix.multiply(o.quaternion.clone()), k: 0 };
        b.v.set(0, 0, 0); b.w.set(0, 0, 0);
      }
    }
  }
  function stepTopple(b, dt) {
    const o = b.o;
    b.w += 1.5 * G / b.L * Math.sin(b.th) * dt;       // a rod falling about its end
    b.th += b.w * dt;
    o.position.addScaledVector(b.slide, dt); b.slide.multiplyScalar(Math.exp(-dt * 3));
    if (b.th >= b.lie) {                                // it hits the ground
      b.th = b.lie;
      if (!b.bounced) {
        b.bounced = 1;
        const S = b.p.spec, fx = -b.axis.z, fz = b.axis.x;      // direction of the fall
        play(S.mat === 'bois' ? 'wood' : 'crash_big', 1, S.mat === 'bois' ? 0.55 : 0.9, o.position);
        play('debris', 0.9, 0.75, o.position);
        for (let k = 0; k < 4; k++) { const t = (k + 1) / 5 * b.L; dust(o.position.x + fx * t, b.p.y + 0.3, o.position.z + fz * t, 1.6); }
        const n = S.feuilles ? 26 : 12;
        for (let k = 0; k < n; k++) { const t = (0.35 + rnd() * 0.65) * b.L; chip(o.position.x + fx * t + (rnd() - 0.5) * 2, b.p.y + 0.5 + rnd(), o.position.z + fz * t + (rnd() - 0.5) * 2, (rnd() - 0.5) * 4, 1.5 + rnd() * 3, (rnd() - 0.5) * 4, S.feuilles && rnd() < 0.7 ? 'feuilles' : S.mat, 0.04 + rnd() * 0.06, b.p.y); }
        b.w = -b.w * 0.22;
      } else b.w = 0;
      if (Math.abs(b.w) < 0.05) b.rest = 2;
    }
    o.quaternion.setFromAxisAngle(b.axis, b.th);
    if (b.q0) o.quaternion.multiply(b.q0);
  }
  function step(dt) {
    if (!dt) return;
    dt = Math.min(dt, 1 / 30);
    for (let k = pending.length - 1; k >= 0; k--) { const s = pending[k]; s.t -= dt; if (s.t <= 0) { doStrike(s); pending.splice(k, 1); } }
    for (const b of bodies) {
      if (b.rest > 1.2) continue;
      b.t += dt;
      if (b.type === 'topple') stepTopple(b, dt); else stepTumble(b, dt);
    }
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
    dummy.quaternion.identity();
    chipMesh.count = n; chipMesh.instanceMatrix.needsUpdate = true; if (chipMesh.instanceColor) chipMesh.instanceColor.needsUpdate = true;
  }
  // back to the showcase: everything stands where it was
  function reset() {
    for (const b of bodies) { scene.remove(b.o); disposeBody(b); }
    bodies.length = 0; chips.length = 0; pending.length = 0; chipMesh.count = 0; bumped.clear();
    for (const p of items) if (p.gone) { p.gone = false; p.show(); }
    for (const p of beasts) if (p.home && (p.x !== p.home[0] || p.z !== p.home[1])) { [p.x, p.z] = p.home; p.stored[0] = p.x; p.stored[1] = p.y; p.stored[2] = p.z; p.show(); }
  }
  return {
    near, moved, setProps, setWorld, drop, clear, vehicle, facade, strike, blast, step, reset, wake, nudge, beasts: () => beasts,
    get broken() { return items.filter((p) => p.gone).length; }, get count() { return items.length; }, get bodies() { return bodies; },
    countOf(kind) { return items.filter((p) => p.kind === kind).length; }, items: () => items,
  };
}
