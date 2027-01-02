// Every two-wheeler that stands about can be taken: motorcycles, mopeds, scooters, the roadster cycle and the cycle rickshaw. The game has one slot for a bike
// (roam.moto); whatever is ridden sits in it, and the hero's own RX100 waits where it was left. What one gets off is a parked thing again, wherever that is.
import { THREE } from './core.js';
import { createCycle } from './cycles.js';
import { createBike, BIKE, bikePaint } from './bikes.js';
const { sin, cos, PI, hypot, abs, min, max, exp } = Math, clamp = (x, a, b) => min(b, max(a, x)), wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2));
//             name, top speed (sprinting), push m/s2, metres for one turn of the pedals, how hard it turns, weight on the throw
export const RIDE = { moto: { say: 'motorcycle', top: 26 }, bullet: { say: 'Bullet', top: 31 }, moped: { say: 'moped', top: 15 }, scooter: { say: 'scooter', top: 20 }, cycle: { say: 'cycle', legs: true, cruise: 6.6, sprint: 11.2, push: 2.1, gear: 5.3, turn: 0.78 }, pedicab: { say: 'cycle rickshaw', legs: true, cruise: 4.6, sprint: 7.2, push: 1.35, gear: 4.1, turn: 0.62, three: true } };
export const pedals = (v) => !!(v && v.kind && RIDE[v.kind].legs);

export function createMounts({ scene, roam, brk, solid, play = () => {} }) {
  const O = new THREE.Object3D(), OWN = new THREE.Color(0x7d0f12); let bikes = null, rx = null, cyc = null, still = 0, moved = new Set(); createCycle(scene).then((c) => { cyc = c; }, (e) => console.warn('cycle', e.message)); createBike(scene).then((b) => { bikes = b; }, (e) => console.warn('bike', e.message));
  const cur = () => (roam.moto && roam.moto !== rx && roam.moto.it ? roam.moto : null), floor = (x, z) => { const p = roam.gun.proche(x, z, roam.indice); const y = abs(p.d) < 10.92 ? roam.world.sol(p.s, p.d) : 0; return y + 0.034 - y * 0.14; };      // (the ground lies 2 to 3 cm up, the pavement at 17)

  // ---- what stands within reach: its near side counts, not its middle
  function near() {
    const j = roam.j; let best = null, bd = 9, far = 9; for (const p of brk.near(j.x, j.z, 3.6)) { if (!RIDE[p.kind] || !p.f || p.gone || abs((p.y || 0) - (j.y || 0)) > 1.1) continue; const dx = j.x - p.x, dz = j.z - p.z, c = cos(p.yaw), s = sin(p.yaw), cab = p.kind === 'pedicab', u = abs(dx * c - dz * s), w = dx * s + dz * c, d = hypot(max(0, u - (cab ? 0.5 : 0.25)), max(0, abs(w - (cab ? 0.1 : 0)) - (cab ? 1.4 : 0.9))); const f = d - 0.4 * (-dx * sin(j.th) - dz * cos(j.th)) / (hypot(dx, dz) || 1); if (d < 1.9 && f < bd) { bd = f; far = d; best = p; } } return best && { p: best, d: far };      // (of several within reach, the one that is looked at)
  }
  function take(p, quiet) {
    const own = cur(); if (own) park(own); if (!moved.has(p)) { p.home0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, stored: p.stored.slice() }; moved.add(p); } const legs = RIDE[p.kind].legs;
    roam.moto = { kind: p.kind, it: p, x: p.x, z: p.z, th: p.yaw, v: 0, braquage: 0, tour: 0, penche: 0, hy: 0, hvy: 0, tangage: 0, y: 0, hp: p.hp ?? 100, tombee: false, wrecked: false, ghostT: 0, couleur: 'noir', crank: 0, stand: 1, wind: roam.nos ?? 100 };
    p.gone = true; p.hide(); roam.mode = 'moto'; roam.j.action = null; still = 0; if (!quiet) start(roam.moto); roam.annoncer();
  }
  // back among the things that stand about, here and now
  function park(m) {
    const p = m.it; Object.assign(p, { x: m.x, z: m.z, y: floor(m.x, m.z), yaw: wrap(m.th), gone: false, hp: m.hp, lying: m.tombee ? Math.sign(-(m.penche || 1)) : 0 }); if (p.q0) p.q0.setFromAxisAngle(O.up, p.yaw); p.stored = [p.x, p.y, p.z, p.yaw, m.tombee ? -m.penche : RIDE[p.kind].legs ? 0 : -0.08, p.sc || 1]; p.show(); brk.moved(p); solid().shift(p); if (roam.moto === m) roam.moto = rx;
  }
  // one of the town's machines stands here from now on (the hero's own, brought by the mechanic)
  function bring(p, x, z, yaw) { const m = cur(); if (m && m.it === p) park(m); if (!moved.has(p)) { p.home0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, stored: p.stored.slice() }; moved.add(p); } const y = floor(x, z); Object.assign(p, { x, z, y, yaw: wrap(yaw), gone: false, hp: 100, lying: 0 }); if (p.q0) p.q0.setFromAxisAngle(O.up, p.yaw); p.stored = [x, y, z, p.yaw, RIDE[p.kind].legs ? 0 : -0.08, p.sc || 1]; p.show(); brk.moved(p); solid().shift(p); }
  // the town as it was
  function reset() { if (cur()) { cur().it.gone = false; roam.moto = rx; } for (const p of moved) { const h = p.home0; Object.assign(p, { x: h.x, y: h.y, z: h.z, yaw: h.yaw, stored: h.stored.slice(), gone: false, hp: 100, lying: 0 }); p.show(); } moved.clear(); if (cyc) cyc.draw(null); if (bikes) { bikes.begin(); bikes.end(); } }

  // ---- into the game's own doors
  const enter = roam.entrer.bind(roam), find = roam.vehiculeProche.bind(roam), steal = roam.voler.bind(roam), drive = roam.pasVehicule.bind(roam), wreck = roam.wreckVehicle.bind(roam), throwOff = roam.chuter.bind(roam), getOff = roam.descendre.bind(roam), write = roam.ecran.bind(roam);
  roam.entrer = async (v = null, ...a) => { const m = cur(); if (m) { if (roam.mode === 'moto') getOff(true); park(m); } if (roam.moto && !rx) rx = roam.moto; const r = await enter(v, ...a); if (!cur()) rx = roam.moto; return r; };
  roam.vehiculeProche = () => { const h = find(), n = roam.j && near(); if (!n) return h; const D = roam.moto === rx && rx && !rx.wrecked ? hypot(rx.x - roam.j.x, rx.z - roam.j.z) - 0.7 : 9; if ((h && h.d - 1.2 < n.d) || D < n.d) return h; return { p: n.p, asp: { genre: 'moto', nom: RIDE[n.p.kind].say }, x: n.p.x, z: n.p.z, th: n.p.yaw, d: n.d }; };
  roam.voler = (h) => { if (h.p) take(h.p, roam.hush); else { const m = cur(); if (m && h.asp.genre === 'moto') park(m); steal(h); } };
  roam.wreckVehicle = (v, two) => { if (two && pedals(v)) { v.hp = 100; if (roam.mode === 'moto' && roam.moto === v && !v.tombee) throwOff(9); else { v.tombee = true; v.penche = v.penche || 1.36; } return; } wreck(v, two); };
  roam.chuter = (f) => { throwOff(f); const m = roam.moto; if (m.kind) { m.crank = m.crank || 0; if (RIDE[m.kind].three) { m.tombee = false; m.penche = 0; } } };
  // jumping off is for a vehicle that moves; at a crawl one simply gets off, as the line on the screen says
  const leap = roam.bailOut.bind(roam); roam.bailOut = () => { const v = roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : null; if (v && abs(v.v) <= 4) roam.descendre(); else leap(); };
  roam.descendre = (force) => { const m = roam.mode === 'moto' && cur(); getOff(force); if (m && !m.tombee) m.penche = pedals(m) ? 0 : 0.08; };
  // the game feels ahead and behind; the middle of the machine, and the rider's knees, are solid too
  const flank = (v) => { if (roam.mode !== 'moto' || v !== roam.moto) return; for (const o of [0.34, -0.2]) { const s = sin(v.th), c = cos(v.th), px = v.x + s * o, pz = v.z + c * o, q = roam.obst.pousser(px, pz, 0.26); if (!q.choc) continue; v.x += q.x - px; v.z += q.z - pz; const f = -(s * q.nx + c * q.nz) * v.v; if (f > 0.4) v.v *= 0.6; roam.j.x = v.x; roam.j.z = v.z; } };
  roam.pasVehicule = (dt, e, v) => { if (pedals(v)) pedal(dt, e, v); else drive(dt, e, v); if (v === roam.moto) flank(v); const q = v.kind || (v.skin === 'scooter' && 'scooter'); if (!q || pedals(v)) return; const top = RIDE[q].top * (roam.nosActive ? 1.35 : 1) * (v.tuned ? 1.15 : 1); if (v.v > top) v.v += (top - v.v) * min(1, dt * 5); };
  // the line at the foot of the screen, in words that fit
  roam.ecran = (...a) => {
    write(...a); const I = roam.invite, t = I.dataset.t || '', h = roam.cibleVol, m = roam.moto; let s = t; if (roam.mode === 'moto' && pedals(m)) s = `<kbd>Shift</kbd> Sprint ${Math.round(roam.nos)}% · <kbd>S</kbd> Brake · <kbd>Space / F</kbd> ` + (abs(m.v) > 4 ? 'Jump off' : 'Get off'); else if (h && t.includes('Pull the driver out')) { if (h.p) s = '<kbd>F</kbd> Ride the ' + h.asp.nom; else if (h.garee) s = '<kbd>F</kbd> Take the parked ' + h.asp.nom; } else if (roam.grimpe) s = '<kbd>W / S</kbd> Up, down · <kbd>Space</kbd> Let go'; else if (t.includes('Climb the ladder') && roam.j.y > 3) s = '<kbd>F</kbd> Climb down the ladder'; else if ((cur() || m.skin) && t.includes('Ride the RX100')) s = '<kbd>F</kbd> Ride the ' + (m.skin ? RIDE[m.skin].say : RIDE[m.kind].say); else if (t.includes('Padmini')) s = t.replace('Padmini', (roam.auto.look && roam.auto.look.nom) || 'car');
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
  const P = { hand: [[], []], foot: [[], []], seat: 0, back: 0, hands: [0, 0, 0], feet: [0, 0, 0], legs: true, tilt: 0, shift: 0 }, E = { hand: [[], []], thumb: [[], []], fing: [[], []], foot: [[], []], knee: [[], []], seat: 0, back: 0, hands: [0, 0, 0], feet: [0, 0, 0], tilt: 0, shift: 0, rear: 0, look: 0, lean: 0.1 };
  const mix3 = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bump = (a, b, x) => (x <= a || x >= b ? 0 : sin((x - a) / (b - a) * PI));
  // a point of the street, told in the frame of the machine that leans by p
  const street = (x, y, z, p, t = 0.05, a = 0) => [x * cos(p) - y * sin(p), x * sin(p) + y * cos(p), z, t, a];
  // standing still a foot is on the road, and backwards one walks the machine with both
  function legs(m, F, back, wide, ground) {
    const d = m.down || 0, w = m.walk || 0, p = m.penche || 0, q0 = abs(m.slide || 0); if (q0 > 0.004) { const i = m.slide > 0 ? 0 : 1, g = i ? -1 : 1, peg = F[i].length > 4 ? F[i] : [...F[i], 0]; F[i] = mix3(peg, street(g * (wide + 0.13), ground + 0.035, back + 0.62, p, -0.30, g * 0.35), sm(0, 1, q0)); } if (d < 0.004 && w < 0.004) return; for (const i of w > 0.004 ? [0, 1] : [0]) {
      const g = i ? -1 : 1, on = max(i ? 0 : d, w), peg = F[i].length > 4 ? F[i] : [...F[i], 0]; let G = [g * wide, ground, back + 0.13, 0.08, g * 0.16]; if (w > 0.004) { const q = ((m.pace || 0) + (i ? 0.5 : 0)) % 1, s = q < 0.58 ? q / 0.58 : 1 - sm(0, 1, (q - 0.58) / 0.42), a = q < 0.58 ? 0 : sin((q - 0.58) / 0.42 * PI); G = mix3(G, [g * wide, ground + 0.13 * a, back - 0.17 + 0.44 * s, 0.05 + 0.45 * a, g * 0.1], w); }
      const f = mix3(peg, street(...G.slice(0, 3), p, G[3], G[4]), sm(0, 1, on)); f[1] += 0.05 * bump(0, 1, on); f[0] += g * 0.09 * bump(0, 1, on); F[i] = f;
    }
  }
  // a kick or a blow to the side, out of the saddle. m.hit: { type, side (1 left, -1 right), t 0…1 }
  function lash(m, R) {
    const h = m.hit; if (!h || (h.type !== 'pied' && !R.fing)) return; const g = h.side, i = g > 0 ? 0 : 1, t = h.t, out = sm(0.10, 0.40, t) * (1 - sm(0.52, 0.95, t)), cock = bump(0, 0.36, t); R.look = g * 0.9 * sm(0, 0.2, t) * (1 - sm(0.7, 1, t));
    if (h.type === 'pied') { const f = R.foot[i].length > 4 ? R.foot[i] : [...R.foot[i], 0]; R.foot[i] = mix3(mix3(f, [g * 0.26, 0.62, R.back + 0.34, -0.1, 0], cock), [g * 0.98, 0.80 + (h.high || 0), R.back + 0.40, -0.55, g * 1.15], out); R.knee[i] = [g * 0.5, 0.9, 0.35]; R.shift = (R.shift || 0) - g * 0.05 * out; R.tilt = (R.tilt || 0) + g * 0.20 * out; }
    else { const a = R.hand[i], c = [g * 0.36, R.seat + 0.42, R.back + 0.10], b = [g * 0.84, R.seat + 0.50, R.back + 0.34], w = sm(0, 0.18, t) * (1 - sm(0.72, 1, t)); R.hand[i] = mix3(a, mix3(c, b, sm(0.18, 0.42, t) * (1 - sm(0.52, 0.74, t))), w); R.fing[i] = mix3(R.fing[i], [g * 0.92, 0, 0.4], w); R.thumb[i] = mix3(R.thumb[i], [-g * 0.3, 0.9, 0.2], w); R.tilt = (R.tilt || 0) - g * 0.10 * out; }
  }
  const grips = (R, a) => { for (const i of [0, 1]) R.fing[i] = [sin(a), -0.34, cos(a)]; };
  function pose() {
    const m = roam.moto; if (!m) return null; if (!pedals(m)) {
      if (!bikes) return null; const kind = kindOf(m), a = clamp(abs(m.v) / 26, 0, 1.6), rush = roam.nosActive ? 1 : 0; bikes.touch({ kind, steer: m.steer || 0, rear: m.rear || 0, nod: m.nod || 0 }, E); grips(E, m.steer || 0); const [sy, sz] = E.seat; E.tilt = 0; E.shift = 0; E.look = 0; E.rear = m.rear || 0; E.seat = sy + 0.095 + (m.up || 0) * 0.10; E.back = sz + (m.up || 0) * 0.08; for (const i of [0, 1]) { const g = i ? -1 : 1; E.foot[i][4] = g * 0.10; E.knee[i] = [g * 0.30, 0.75, 0.75]; }
      E.lean = 0.10 + 0.30 * sm(0.45, 1.1, a) + 0.14 * rush + clamp((m.push || 0) * 0.010, -0.06, 0.08) + (m.up || 0) * 0.2; legs(m, E.foot, E.back, 0.33, -(m.hy || 0)); E.shift += 0.035 * (m.down || 0); lash(m, E); return E;
    }
    if (!cyc) return null; const up = m.up || 0, c = m.crank || 0; cyc.touch(m, P); const [sy, sz] = P.seat; P.shift = sin(c) * (0.010 + 0.05 * up) + 0.05 * (m.down || 0); P.tilt = -sin(c) * (0.035 + 0.05 * up); P.back = sz + 0.02 + up * 0.17; P.seat = sy + 0.075 + up * (0.075 + 0.02 * cos(2 * c)) - 0.02 * (m.down || 0); m.pitchL = P.foot[0][3] = ankle(c); m.pitchR = P.foot[1][3] = ankle(c + PI); P.lean = 0.10 + 0.06 * clamp(abs(m.v) / 9, 0, 1) + up * 0.28 + 0.06 * (m.effort || 0); P.look = 0; if (!RIDE[m.kind].three) legs(m, P.foot, P.back, 0.24, -(m.hy || 0)); P.knee = m.hit || m.slide ? [[0.3, 0.75, 0.75], [-0.3, 0.75, 0.75]] : undefined; lash(m, P); return P;
  }
  const ankle = (c) => 0.16 + 0.24 * sin(c - 0.55);      // left foot: crank 0 = forwards, a quarter turn on = at the bottom

  // ---- what the machine does under its rider: the bars turn as far as the bend asks, the springs give, a foot goes down, the stand folds
  function work(m, dt, on) {
    const v = m.v || 0, a = abs(v), th0 = m.thWas ?? m.th, w = clamp(wrap(m.th - th0) / dt, -4, 4); m.thWas = m.th; const push = clamp((v - (m.vWas2 ?? v)) / dt, -16, 16); m.vWas2 = v; m.push = (m.push || 0) + (push - (m.push || 0)) * (1 - exp(-dt * 9));
    if (!pedals(m)) { const want = m.tombee ? 0.5 : on ? clamp(Math.atan(1.26 * w / max(a, 1.3)) * (v < 0 ? -1 : 1), -0.5, 0.5) + (m.braquage || 0) * 0.42 * (1 - sm(0.2, 2.4, a)) - (m.slip || 0) * 0.55 : m.stand > 0.5 ? 0.42 : 0; m.steer = (m.steer || 0) + (want - (m.steer || 0)) * (1 - exp(-dt * (on ? 13 : 5))); m.stand = m.stand === undefined ? (on ? 0 : 1) : clamp(m.stand + (on ? (a > 0.4 || m.gas ? -3.4 : 0) : a < 0.3 && !m.tombee ? 3 : 0) * dt, 0, 1); }
    { const k = clamp(-(m.push || 0) * 0.0042, -0.026, 0.046) + ((m.hy || 0) > 0 ? -0.02 : 0); m.nodV = (m.nodV || 0) + ((k - (m.nod || 0)) * 190 - (m.nodV || 0) * 15) * dt; m.nod = clamp((m.nod || 0) + m.nodV * dt, -0.05, 0.075); }
    const rest = on && a < 1.4 && !m.gas && !m.hit && !(m.hy > 0) && !m.tombee ? 1 : 0, back = on && v < -0.15 && !m.tombee ? 1 : 0; m.down = (m.down || 0) + (rest - (m.down || 0)) * (1 - exp(-dt * 8)); m.walk = (m.walk || 0) + (back - (m.walk || 0)) * (1 - exp(-dt * 8)); if (v < 0) m.pace = ((m.pace || 0) + a * dt / 0.80) % 1;
    if (on && !m.tombee && a < 1.2 && !(RIDE[m.kind] && RIDE[m.kind].three)) m.penche += ((m.down > 0.3 ? 0.055 : 0) - m.penche) * (1 - exp(-dt * 5)); else if (!on && !m.tombee && a < 0.3 && !roam.boarding && !pedals(m)) m.penche += (0.10 - m.penche) * (1 - exp(-dt * 6));
  }

  // ---- once a picture, after the game has moved everybody
  function frame(dt, off) {
    const m = roam.moto; if (!m) return; if (m === rx || !m.kind) { if (!m.kind) rx = m; } const k = cur(); for (const v of [rx, k, roam.auto]) if (v) level(v, dt); for (const v of new Set([rx, k])) if (v) work(v, max(dt, 1e-3), roam.mode === 'moto' && v === roam.moto || roam.boarding === v && !(roam.board && roam.board.state && roam.board.state.out));
    if (k && roam.mode !== 'moto' && roam.boarding !== k) { still = abs(k.v) < 0.12 && !(k.hy > 0) ? still + dt : 0; if (pedals(k) && !k.tombee) { k.stand = min(1, k.stand + dt * 2.6); k.sway = 0; if (abs(k.v) > 0.3) { if (abs(k.v) < 1.6 && !RIDE[k.kind].three) { k.tombee = true; k.penche = 1.36; play('crash_small', { x: k.x, y: 0.4, z: k.z, gain: 0.7 }); } } } if (still > 0.45 && !off) { park(k); } }
    const n = cur(); if (bikes) { bikes.begin(); if (!off) for (const v of new Set([rx, n])) if (v && !pedals(v) && !v.bent) bikes.add({ kind: kindOf(v), x: v.x, y: v.fy + (v.hy || 0), air: v.hy || 0, z: v.z, yaw: v.th + (v.drift || 0), roll: -v.penche, rear: v.rear || 0, nod: v.nod || 0, steer: v.steer || 0, turn: (v.tour || 0) * 0.3, spinR: v.spinR || 0, stand: v.stand, paint: paintOf(v) }); if (!off && roam.keep) for (const o of roam.keep.standing()) if (o.two) bikes.add({ kind: o.kind, x: o.x, y: o.y, z: o.z, yaw: o.th, roll: -0.10, stand: 1, steer: 0.35, paint: o.paint }); bikes.end(); } if (cyc) cyc.draw(n && pedals(n) && !off ? { kind: n.kind, x: n.x, y: n.fy + (n.hy || 0), z: n.z, yaw: n.th, roll: -n.penche + (n.sway || 0), pitch: n.tangage ? n.tangage * 0.3 : 0, steer: n.tombee ? 0.5 : n.steer || 0, spin: n.tour, crank: n.crank, stand: n.stand, foot: [n.pitchL || 0, n.pitchR || 0] } : null);
  }
  // wheels follow the kerb softly instead of jumping up it
  const level = (m, dt) => { const y = floor(m.x, m.z); m.fy = m.fy === undefined || hypot(m.x - m.fx, m.z - m.fz) > 4 ? y : m.fy + (y - m.fy) * (1 - exp(-dt * 16)); m.fx = m.x; m.fz = m.z; };
  const kindOf = (v) => v.skin || BIKE[v.kind || 'rx'];
  // what it says when it comes to life: a click of the pedal, a kick and a two-stroke, or the big single
  function start(v) { const k = v.kind || v.skin; if (pedals(v)) play('click', { gain: 1.5, rate: 0.55 }); else if (k === 'bullet') play('start_thump', { gain: 0.95 }); else play('start_bike', { gain: 0.8, rate: k === 'moped' || k === 'scooter' ? 0.86 : 1 }); }
  const paintOf = (v) => v.ink || (v.it && v.it.f.colour ? v.it.f.colour(v.it.i) : v === rx || !v.kind ? OWN : bikePaint(BIKE[v.kind], 0));
  // the place behind the rider, where a load is tied on
  const info = (v) => { const I = bikes && !pedals(v) && bikes.info[kindOf(v)]; return I && I.pillion ? [0, I.pillion[0] - 0.02, I.pillion[1] - 0.05] : [0, 0.80, -0.62]; };
  // the same place in the world as it is now: a matrix that turns, leans, dips and rears with the machine, so that a load stays tied to it in every bend and slide
  const rackE = new THREE.Euler(0, 0, 0, 'YXZ'), rackM = new THREE.Matrix4(), body = (v, out) => { const y = (v.fy ?? 0.034) + (v.hy || 0), kind = kindOf(v); if (bikes && !pedals(v) && bikes.info[kind]) bikes.body({ kind, x: v.x, y, z: v.z, yaw: v.th + (v.drift || 0), roll: -(v.penche || 0), rear: v.rear || 0, nod: v.nod || 0 }, out); else out.makeRotationFromEuler(rackE.set(-(v.rear || 0), v.th + (v.drift || 0), -(v.penche || 0) + (v.sway || 0))).setPosition(v.x, y, v.z); return out; }, rack = (v, out, up = 0) => { const I = info(v); return body(v, out).multiply(rackM.makeTranslation(I[0], I[1] + up, I[2])); };
  return { take, park, bring, info, body, rack, start, reset, floor, frame, pose, near, get rx() { return rx; }, get riding() { return cur(); }, get legs() { return pedals(roam.moto); }, fleetOf: (m) => m.it.f, paintOf, kindOf, get bikes() { return bikes; }, get cycles() { return cyc; }, bump, sm, mix3, street, passes: { steal, getOff, find }, get cycle() { return cyc; } };
}
