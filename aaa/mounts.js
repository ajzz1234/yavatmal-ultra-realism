// Every two-wheeler that stands about can be taken: motorcycles, mopeds, scooters, the roadster cycle and the cycle rickshaw. The game has one slot for a bike
// (roam.moto); whatever is ridden sits in it, and the hero's own RX100 waits where it was left. What one gets off is a parked thing again, wherever that is.
import { THREE } from './core.js';
import { createCycle } from './cycles.js';
const { sin, cos, PI, hypot, abs, min, max, exp } = Math, clamp = (x, a, b) => min(b, max(a, x)), wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2));
//             name, top speed (sprinting), push m/s2, metres for one turn of the pedals, how hard it turns, weight on the throw
export const RIDE = { moto: { say: 'motorcycle', top: 26 }, moped: { say: 'moped', top: 15 }, scooter: { say: 'scooter', top: 20 }, cycle: { say: 'cycle', legs: true, cruise: 6.6, sprint: 11.2, push: 2.1, gear: 5.3, turn: 0.78 }, pedicab: { say: 'cycle rickshaw', legs: true, cruise: 4.6, sprint: 7.2, push: 1.35, gear: 4.1, turn: 0.62, three: true } };
export const pedals = (v) => !!(v && v.kind && RIDE[v.kind].legs);

export function createMounts({ scene, roam, brk, solid, play = () => {} }) {
  const fleets = new Map(), O = new THREE.Object3D(); let rx = null, cyc = null, still = 0, moved = new Set(); createCycle(scene).then((c) => { cyc = c; }, (e) => console.warn('cycle', e.message));
  const cur = () => (roam.moto && roam.moto !== rx && roam.moto.it ? roam.moto : null), floor = (x, z) => { const p = roam.gun.proche(x, z, roam.indice); const y = abs(p.d) < 10.92 ? roam.world.sol(p.s, p.d) : 0; return y + 0.02 - y * 0.06; };      // (the asphalt lies 2 cm up, the pavement at 17)

  // ---- what stands within reach: its near side counts, not its middle
  function near() {
    const j = roam.j; let best = null, bd = 1.9; for (const p of brk.near(j.x, j.z, 3.6)) { if (!RIDE[p.kind] || !p.f || p.gone || abs((p.y || 0) - (j.y || 0)) > 1.1) continue; const dx = j.x - p.x, dz = j.z - p.z, c = cos(p.yaw), s = sin(p.yaw), cab = p.kind === 'pedicab', u = abs(dx * c - dz * s), w = dx * s + dz * c, d = hypot(max(0, u - (cab ? 0.5 : 0.25)), max(0, abs(w - (cab ? 0.1 : 0)) - (cab ? 1.4 : 0.9))); if (d < bd) { bd = d; best = p; } } return best && { p: best, d: bd };
  }
  function take(p) {
    const own = cur(); if (own) park(own); if (!moved.has(p)) { p.home0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, stored: p.stored.slice() }; moved.add(p); } const legs = RIDE[p.kind].legs;
    roam.moto = { kind: p.kind, it: p, x: p.x, z: p.z, th: p.yaw, v: 0, braquage: 0, tour: 0, penche: 0, hy: 0, hvy: 0, tangage: 0, y: 0, hp: p.hp ?? 100, tombee: false, wrecked: false, ghostT: 0, couleur: 'noir', crank: 0, stand: 1, wind: roam.nos ?? 100 };
    p.gone = true; p.hide(); roam.mode = 'moto'; roam.j.action = null; still = 0; play(legs ? 'click' : 'start_bike', { gain: legs ? 1.5 : 0.8, rate: legs ? 0.55 : p.kind === 'moped' ? 1.2 : 1 }); roam.annoncer();
  }
  // back among the things that stand about, here and now
  function park(m) {
    const p = m.it; Object.assign(p, { x: m.x, z: m.z, y: floor(m.x, m.z), yaw: wrap(m.th), gone: false, hp: m.hp, lying: m.tombee ? Math.sign(-(m.penche || 1)) : 0 }); if (p.q0) p.q0.setFromAxisAngle(O.up, p.yaw); p.stored = [p.x, p.y, p.z, p.yaw, m.tombee ? -m.penche : RIDE[p.kind].legs ? 0 : -0.08, p.sc || 1]; p.show(); brk.moved(p); solid().shift(p); if (roam.moto === m) roam.moto = rx;
  }
  // the town as it was
  function reset() { if (cur()) { cur().it.gone = false; roam.moto = rx; } for (const p of moved) { const h = p.home0; Object.assign(p, { x: h.x, y: h.y, z: h.z, yaw: h.yaw, stored: h.stored.slice(), gone: false, hp: 100, lying: 0 }); p.show(); } moved.clear(); if (cyc) cyc.draw(null); for (const f of fleets.values()) for (const m of f.meshes) m.visible = false; }

  // ---- into the game's own doors
  const enter = roam.entrer.bind(roam), find = roam.vehiculeProche.bind(roam), steal = roam.voler.bind(roam), drive = roam.pasVehicule.bind(roam), wreck = roam.wreckVehicle.bind(roam), throwOff = roam.chuter.bind(roam), getOff = roam.descendre.bind(roam), write = roam.ecran.bind(roam);
  roam.entrer = async (v = null, ...a) => { const m = cur(); if (m) { if (roam.mode === 'moto') getOff(true); park(m); } if (roam.moto && !rx) rx = roam.moto; const r = await enter(v, ...a); if (!cur()) rx = roam.moto; return r; };
  roam.vehiculeProche = () => { const h = find(), n = roam.j && near(); if (!n) return h; const D = roam.moto === rx && rx && !rx.wrecked ? hypot(rx.x - roam.j.x, rx.z - roam.j.z) - 0.7 : 9; if ((h && h.d - 1.2 < n.d) || D < n.d) return h; return { p: n.p, asp: { genre: 'moto', nom: RIDE[n.p.kind].say }, x: n.p.x, z: n.p.z, th: n.p.yaw, d: n.d }; };
  roam.voler = (h) => { if (h.p) take(h.p); else { const m = cur(); if (m && h.asp.genre === 'moto') park(m); steal(h); } };
  roam.wreckVehicle = (v, two) => { if (two && pedals(v)) { v.hp = 100; if (roam.mode === 'moto' && roam.moto === v && !v.tombee) throwOff(9); else { v.tombee = true; v.penche = v.penche || 1.36; } return; } wreck(v, two); };
  roam.chuter = (f) => { throwOff(f); const m = roam.moto; if (m.kind) { m.crank = m.crank || 0; if (RIDE[m.kind].three) { m.tombee = false; m.penche = 0; } } };
  // jumping off is for a vehicle that moves; at a crawl one simply gets off, as the line on the screen says
  const leap = roam.bailOut.bind(roam); roam.bailOut = () => { const v = roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : null; if (v && abs(v.v) <= 4) roam.descendre(); else leap(); };
  roam.descendre = (force) => { const m = roam.mode === 'moto' && cur(); getOff(force); if (m && !m.tombee) m.penche = pedals(m) ? 0 : 0.08; };
  // the game feels ahead and behind; the middle of the machine, and the rider's knees, are solid too
  const flank = (v) => { if (roam.mode !== 'moto' || v !== roam.moto) return; for (const o of [0.34, -0.2]) { const s = sin(v.th), c = cos(v.th), px = v.x + s * o, pz = v.z + c * o, q = roam.obst.pousser(px, pz, 0.26); if (!q.choc) continue; v.x += q.x - px; v.z += q.z - pz; const f = -(s * q.nx + c * q.nz) * v.v; if (f > 0.4) v.v *= 0.6; roam.j.x = v.x; roam.j.z = v.z; } };
  roam.pasVehicule = (dt, e, v) => { if (pedals(v)) pedal(dt, e, v); else drive(dt, e, v); if (v === roam.moto) flank(v); if (!v.kind || pedals(v)) return; const top = RIDE[v.kind].top * (roam.nosActive ? 1.35 : 1); if (v.v > top) v.v += (top - v.v) * min(1, dt * 5); };
  // the line at the foot of the screen, in words that fit
  roam.ecran = (...a) => {
    write(...a); const I = roam.invite, t = I.dataset.t || '', h = roam.cibleVol, m = roam.moto; let s = t; if (roam.mode === 'moto' && pedals(m)) s = `<kbd>Shift</kbd> Sprint ${Math.round(roam.nos)}% · <kbd>S</kbd> Brake · <kbd>Space / F</kbd> ` + (abs(m.v) > 4 ? 'Jump off' : 'Get off'); else if (h && t.includes('Pull the driver out')) { if (h.p) s = '<kbd>F</kbd> Ride the ' + h.asp.nom; else if (h.garee) s = '<kbd>F</kbd> Take the parked ' + h.asp.nom; } else if (roam.grimpe) s = '<kbd>W / S</kbd> Up, down · <kbd>Space</kbd> Let go'; else if (t.includes('Climb the ladder') && roam.j.y > 3) s = '<kbd>F</kbd> Climb down the ladder'; else if (cur() && t.includes('Ride the RX100')) s = '<kbd>F</kbd> Ride the ' + RIDE[m.kind].say;
    if (s !== t) { I.dataset.t = s; I.innerHTML = s; } const B = roam._btns; if (B && B.nos && roam.mode === 'moto' && pedals(m)) B.nos.textContent = 'SPRINT';
  };

  // ---- legs instead of an engine. The road, the walls, the kerb and the people met are the game's own; here is what the legs give and what the air takes
  function pedal(dt, e, v) {
    const K = RIDE[v.kind], tired = roam.nosLock, sprint = !!e.nos && !tired && !e.frein && roam.nos > 0.5, go = !e.frein && (e.av > 0.1 || sprint), av0 = v.v; let wind = roam.nos;
    wind = clamp(wind + (sprint && v.v > 0.5 ? -11 : go ? 5 : 13) * dt, 0, 100); let V = v.v; const top = sprint ? K.sprint : K.cruise, load = go ? max(0, 1 - (max(0, V) / top) ** 2) : 0;
    v.effort = (v.effort || 0) + ((go ? (sprint ? 1 : 0.45) * (0.35 + 0.65 * load) + (sprint ? 0.25 : 0) : 0) - (v.effort || 0)) * (1 - exp(-dt * 6)); v.up = (v.up || 0) + ((sprint && V < top * 0.97 && !K.three ? 1 : 0) - (v.up || 0)) * (1 - exp(-dt * 5));
    if (e.frein) V -= Math.sign(V) * min(abs(V), 6.2 * dt); else if (go) { V += (V < 0 ? 5 : K.push * (sprint ? 1.65 : 1) * load * max(sprint ? 1 : 0, min(1, e.av))) * dt; if (V > top) V -= min(V - top, (0.5 + (V - top) * 0.5) * dt); } else if (e.av < -0.1) V = V > 0.2 ? V - 5 * dt : max(-0.9, V - 1.6 * dt); else V -= Math.sign(V) * min(abs(V), (0.28 + V * V * 0.006) * dt);
    // the game's step takes a little off for rolling: given in advance
    const drag = 0.9 + V * V * 0.002; v.v = V + Math.sign(V) * drag * dt; const w0 = v.tour, before = V; v.hp = 100; drive(dt, { ...e, av: 0, nos: false, frein: false, cote: e.cote * K.turn }, v); v.hp = 100; roam.nos = wind; roam.nosActive = false; roam.nosLock = wind <= 0.5 ? true : wind >= 25 ? false : tired; roam.j.anim.allure = 0;
    if (abs(v.v) < 0.02 && !go) v.v = 0; v.tour = w0 + v.v / 0.352 * dt; v.penche = K.three ? 0 : clamp(v.penche, -0.4, 0.4); if (roam.mode !== 'moto') return;
    if (before > 5.4 && v.v < 0) { if (K.three) { play('crash_small', { gain: 0.8 }); roam.bosse = 0.5; } else { v.v = before; roam.chuter(max(7, before * 1.15)); return; } }
    // the cranks turn with the wheel while one pushes; let go, and they come round to level and stay there
    if (go && v.v > 0) { v.coast = 0; v.crank += max(v.v, 0.5) / K.gear * PI * 2 * dt; } else { v.coast = (v.coast || 0) + dt; if (v.coast > 0.12 && abs(v.v) > 0.6) v.crank += min((PI - (v.crank % PI)) % PI, dt * 3.4); }
    v.stand = max(0, v.stand - dt * 3); const a = abs(v.v), rate = min(a / 2, 1) * min(1.25, 9 / max(a, 3.4)), want = v.braquage * K.turn * min(0.55, 1.15 * rate / max(a, 0.4) + (a < 0.6 ? 0.4 : 0)); v.steer = (v.steer || 0) + (want + (a < 3 && a > 0.2 && !K.three ? sin(roam.temps * 6.3) * 0.05 * (1 - a / 3) : 0) - (v.steer || 0)) * (1 - exp(-dt * 12));
    v.sway = K.three ? 0 : sin(v.crank) * (0.012 + 0.10 * v.up) * clamp(a / 2, 0, 1) * (go ? 1 : 0.2);
  }

  // ---- how the rider sits: the hips over the saddle, or over the pedals in a sprint; toes down at the bottom of the turn
  const P = { hand: [[], []], foot: [[], []], seat: 0, back: 0, hands: [0, 0, 0], feet: [0, 0, 0], legs: true, tilt: 0, shift: 0 };
  function pose() {
    const m = roam.moto; if (!cyc || !pedals(m)) return null; const up = m.up || 0, c = m.crank || 0; cyc.touch(m, P); const [sy, sz] = P.seat; P.shift = sin(c) * (0.010 + 0.05 * up); P.tilt = -sin(c) * (0.035 + 0.05 * up); P.back = sz + 0.02 + up * 0.17; P.seat = sy + 0.075 + up * (0.075 + 0.02 * cos(2 * c)); m.pitchL = P.foot[0][3] = ankle(c); m.pitchR = P.foot[1][3] = ankle(c + PI); P.lean = 0.10 + 0.06 * clamp(abs(m.v) / 9, 0, 1) + up * 0.28 + 0.06 * (m.effort || 0); return P;
  }
  const ankle = (c) => 0.16 + 0.24 * sin(c - 0.55);      // left foot: crank 0 = forwards, a quarter turn on = at the bottom

  // ---- once a picture, after the game has moved everybody
  function frame(dt, off) {
    const m = roam.moto; if (!m) return; if (m === rx || !m.kind) { if (!m.kind) rx = m; } const k = cur(); for (const v of [rx, k, roam.auto]) if (v) level(v, dt);
    if (k && roam.mode !== 'moto') { still = abs(k.v) < 0.12 && !(k.hy > 0) ? still + dt : 0; if (pedals(k) && !k.tombee) { k.stand = min(1, k.stand + dt * 2.6); k.sway = 0; if (abs(k.v) > 0.3) { if (abs(k.v) < 1.6 && !RIDE[k.kind].three) { k.tombee = true; k.penche = 1.36; play('crash_small', { x: k.x, y: 0.4, z: k.z, gain: 0.7 }); } } } if (still > 0.45 && !off) { park(k); } }
    const n = cur(); for (const f of fleets.values()) for (const q of f.meshes) q.visible = false; if (cyc) cyc.draw(n && pedals(n) && !off ? { kind: n.kind, x: n.x, y: n.fy + (n.hy || 0), z: n.z, yaw: n.th, roll: -n.penche + (n.sway || 0), pitch: n.tangage ? n.tangage * 0.3 : 0, steer: n.tombee ? 0.5 : n.steer || 0, spin: n.tour, crank: n.crank, stand: n.stand, foot: [n.pitchL || 0, n.pitchR || 0] } : null);
    if (n && !pedals(n) && !off) { const f = fleet(n.it.f, n.kind); O.position.set(n.x, n.fy + (n.hy || 0), n.z); O.rotation.set(0, n.th, -n.penche, 'YXZ'); O.updateMatrix(); for (const q of f.meshes) { q.visible = !n.bent; q.setMatrixAt(0, O.matrix); q.instanceMatrix.needsUpdate = true; } }
  }
  // wheels follow the kerb softly instead of jumping up it
  const level = (m, dt) => { const y = floor(m.x, m.z); m.fy = m.fy === undefined || hypot(m.x - m.fx, m.z - m.fz) > 4 ? y : m.fy + (y - m.fy) * (1 - exp(-dt * 16)); m.fx = m.x; m.fz = m.z; };
  const fleet = (f, kind) => { let q = fleets.get(kind); if (!q) { q = { size: f.size, meshes: f.meshes.filter((m) => m.geometry && m.geometry.attributes.position).map((m) => { const im = new THREE.InstancedMesh(m.geometry, m.material, 1); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.visible = false; scene.add(im); return im; }) }; fleets.set(kind, q); } return q; };
  return { take, park, reset, frame, pose, near, get rx() { return rx; }, get riding() { return cur(); }, get legs() { return pedals(roam.moto); }, fleetOf: (m) => fleet(m.it.f, m.kind), get cycle() { return cyc; } };
}
