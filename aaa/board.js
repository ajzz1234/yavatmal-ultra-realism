// Getting on, getting in and getting out, step by step: the hero walks round to the right side, opens the door or pulls the rider off, swings a leg over the saddle
// or ducks into the seat, and does the same backwards. The game (src/roam.js) still chooses the vehicle; here is what happens between the button and the engine.
// Everything is told in the frame of the vehicle: x to its left, z ahead, metres.
import { pedals } from './mounts.js';
import { bikePaint, BIKE } from './bikes.js';
const { sin, cos, PI, hypot, abs, min, max, exp, sign } = Math, clamp = (x, a, b) => min(b, max(a, x)), wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2)), lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bump = (a, b, x) => (x <= a || x >= b ? 0 : sin((x - a) / (b - a) * PI)), mix = (a, b, w) => a.map((v, i) => v + ((b[i] ?? 0) - v) * w);
// a smooth way through points [when, ...where], at rest at both ends
function along(K, t) {
  if (t <= K[0][0]) return K[0].slice(1); const n = K.length - 1; if (t >= K[n][0]) return K[n].slice(1); let i = 0; while (t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u, out = [];
  for (let k = 1; k < a.length; k++) { const m = (j) => (j <= 0 || j >= n ? 0 : (K[j + 1][k] - K[j - 1][k]) / (K[j + 1][0] - K[j - 1][0])); out.push((2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * m(i + 1)); } return out;
}

export function createBoard({ roam, mounts, brk, actors, play, seatsOf, meshOf, keyOf, tone }) {
  let B = null, door = { v: null, a: 0, goal: 0 }; const TURN = 1.12, say = (n, gain, rate = 1) => B && play(n, { x: B.v.x, y: 0.8, z: B.v.z, gain, rate });
  const toWorld = (v, x, z) => [v.x + cos(v.th) * x + sin(v.th) * z, v.z - sin(v.th) * x + cos(v.th) * z], toLocal = (v, X, Z) => { const dx = X - v.x, dz = Z - v.z, c = cos(v.th), s = sin(v.th); return [dx * c - dz * s, dx * s + dz * c]; };
  const height = (v) => (v.hy || 0) + (v.fy ?? 0.02);

  // ---- what kind of thing it is: how wide, how long, where the seat is, how one gets to it
  function shape(v, two) {
    if (two) return { two, half: 0.30, hw: 0.78, hl: v.kind === 'pedicab' ? 1.62 : 1.42, T: 0.95, stand: 0.60 }; const key = (v.look && v.look.glbKey) || 'suv', S = seatsOf(key), f = meshOf(key); if (!f) return null;
    if (S && (S[0].kind === 'bars' || S[0].kind === 'wheel')) { const s = S[0]; return { open: true, seat: s, half: f.size[0] / 2, hw: 1.40, hl: 2.55, T: s.h > 1 ? 1.25 : 0.85, stand: max(1.27, f.size[0] / 2 + 0.36), step: s.h > 1 ? 0.45 : 0 }; }
    if (f.door) return { door: f.door, half: f.size[0] / 2, hw: 1.42, hl: 2.55, T: 0.98, stand: max(1.27, f.size[0] / 2 + 0.38) }; return null;
  }
  // at rest in the saddle or at the wheel: where everything ends up
  function ride(b) {
    const v = b.v, W = b.W; if (W.two) { const P = mounts.pose(); if (!P) return null; const F = (i, g) => (P.fing ? P.fing[i] : [g * 0.42, -0.55, 0.72]), T = (i, g) => (P.fing ? P.thumb[i] : [-g * 0.45, 0.35, 0.82]); return { hip: [P.shift || 0, P.seat, P.back], lean: P.lean, tilt: P.tilt || 0, hand: [P.hand[0], P.hand[1]], fing: [F(0, 1), F(1, -1)], thumb: [T(0, 1), T(1, -1)], foot: [0, 1].map((i) => (P.foot[i].length > 4 ? P.foot[i].slice() : [...P.foot[i], (i ? -1 : 1) * 0.1])), knee: P.knee ? P.knee : [[0.10, 0.75, 0.75], [-0.10, 0.75, 0.75]] }; }
    const f = [[-0.25, -0.35, 1], [0.25, -0.35, 1]], t = [[-1, 0.25, 0.1], [1, 0.25, 0.1]], k = [[0.28, 0.75, 0.75], [-0.28, 0.75, 0.75]]; if (W.open) { const s = W.seat; return { hip: [s.x, s.h, s.z], lean: 0.05, tilt: 0, hand: [1, -1].map((g) => [s.x + g * s.hands[0], s.hands[1], s.hands[2]]), fing: f, thumb: t, foot: [1, -1].map((g) => [s.x + g * s.feet[0], s.feet[1], s.feet[2] + 0.02, 0.12, g * 0.1]), knee: k }; }
    const r = wheelman(W.door, v.braquage || 0); return { hip: [-0.36, r.seat, r.back], lean: r.lean, tilt: 0, hand: r.hand.map((h) => [h[0] - 0.36, h[1], h[2]]), fing: r.fing, thumb: r.thumb, foot: r.foot.map((h) => [h[0] - 0.36, ...h.slice(1)]), knee: r.knee };
  }
  // the hero at the wheel of a closed car (in the frame of the seat, x to the left): both hands go round with it
  const WM = { seat: 0, back: 0, lean: -0.32, hand: [[], []], thumb: [[], []], fing: [[], []], foot: [[], []], knee: [[0.3, 0.8, 0.6], [-0.3, 0.8, 0.6]], hands: [0, 0, 0], feet: [0, 0, 0], look: 0 };
  function wheelman(D, steer = 0, gas = 0) {
    const [y, z] = D.wheel, a = clamp(steer, -1, 1) * 1.15; WM.seat = D.seat[1] + 0.055; WM.back = D.seat[0]; WM.look = clamp(steer, -1, 1) * 0.25; for (const [i, g] of [[0, 1], [1, -1]]) { const q = a + (g > 0 ? 0.35 : PI - 0.35), c = cos(q) * 0.182, s = sin(q) * 0.182; WM.hand[i] = [c, y + s * 0.82, z + s * 0.50]; WM.thumb[i] = [-sin(q) * g, cos(q) * g * 0.82, cos(q) * g * 0.50]; WM.fing[i] = [-g * 0.30, -0.55, 0.80]; WM.foot[i] = [g * 0.11 + (i ? 0.02 : 0), 0.375, z + 0.10 + (i ? gas * 0.02 : 0), i ? 0.15 + gas * 0.2 : 0.1, g * 0.12]; } return WM;
  }

  // ---- on the feet beside it
  const feetAt = (x, z, yaw, g) => [1, -1].map((s) => [x + cos(yaw) * s * 0.105 + sin(yaw) * 0.10, g, z - sin(yaw) * s * 0.105 + cos(yaw) * 0.10, 0, yaw + s * 0.14]), kneesAt = (yaw) => [1, -1].map((s) => [sin(yaw) + cos(yaw) * s * 0.22, 0.12, cos(yaw) - sin(yaw) * s * 0.22]);
  const upright = (x, z, yaw, g) => ({ up: 1, hip: [x, g, z], yaw, lean: 0, sp: 0, w: 0, roll: 0, duck: 0, look: 0, hands: [null, null], feet: feetAt(x, z, yaw, g), knee: kneesAt(yaw) });
  // from one way of standing to another, one foot after the other
  function shuffle(a, b, t, g) { const e = sm(0.05, 0.95, t), P = upright(lerp(a[0], b[0], e), lerp(a[1], b[1], e), a[2] + wrap(b[2] - a[2]) * e, g), A = feetAt(a[0], a[1], a[2], g), C = feetAt(b[0], b[1], a[2] + wrap(b[2] - a[2]), g), first = (b[0] - a[0]) * cos(a[2]) - (b[1] - a[1]) * sin(a[2]) + wrap(b[2] - a[2]) * 0.1 > 0 ? 0 : 1; for (const i of [0, 1]) { const u = i === first ? sm(0, 0.56, t) : sm(0.42, 0.98, t), f = mix(A[i], C[i], u); f[1] += 0.055 * sin(PI * u); f[3] = 0.35 * sin(PI * u); P.feet[i] = f; } return P; }
  const hold = (p, f, t, w) => [...p, w, ...f, ...t], grab = (R, i, w) => hold(R.hand[i], R.fing[i], R.thumb[i], w);
  // the side stand holds the machine a little to its left: a point of the machine as it stands in the street
  const tilted = ([x, y, z], p) => [x * cos(p) + y * sin(p), y * cos(p) - x * sin(p), z];

  // ---- u: 0 beside the machine, 1 in the saddle. The inner leg goes over the back, the hands hold the bar, the outer foot stays down until the weight is on the seat
  function straddle(b, u, R) {
    const { g } = b, s = b.side, S = b.S, [Hx, Hy, Hz] = R.hip, P = upright(S[0], S[1], S[2], g), wx = sm(0.26, 0.86, u), wy = sm(0.30, 0.95, u), i = s > 0 ? 1 : 0, o = 1 - i, G = [s * 0.44, S[1]], top = (b.v.kind === 'pedicab' ? 1.02 : Hy - 0.075) + 0.20;
    P.up = 1 - wy; const lx = lerp(S[0], G[0], sm(0, 0.22, u)); P.hip = [lerp(lx, Hx, wx), g * (1 - wy) + Hy * wy + 0.085 * bump(0.18, 0.88, u), lerp(S[1], Hz, sm(0.12, 0.80, u))]; P.yaw = S[2] * (1 - sm(0.05, 0.4, u)); P.w = sm(0.25, 0.95, u); P.sp = R.lean; P.lean = 0.62 * bump(0.02, 0.92, u); P.roll = -s * 0.20 * bump(0.12, 0.80, u) + R.tilt * P.w; P.look = -s * 0.35 * bump(0.0, 0.55, u);
    const A = feetAt(S[0], S[1], S[2], g), start = A[i], end = R.foot[i], out = [s * 0.40, g, S[1] + 0.13, 0, s * 0.10], back = Hz - 0.52 - (b.v.kind === 'pedicab' ? -0.12 : 0);
    // the leg that swings
    if (b.v.kind === 'pedicab') { P.feet[i] = along([[0.10, ...start], [0.42, s * 0.24, 0.62, Hz + 0.44, 0.5, 0], [0.56, -s * 0.05, 0.70, Hz + 0.40, 0.45, 0], [0.80, ...end]], u); P.knee[i] = mix(P.knee[i], R.knee[i], sm(0.4, 0.8, u)); P.knee[i][1] += 0.8 * bump(0.1, 0.75, u); } // (over the frame: behind the saddle there is the bench)
    else { P.feet[i] = along([[0.12, ...start], [0.30, s * 0.42, g + 0.42, back + 0.10, 0.75, -s * 0.2], [0.44, s * 0.16, top - 0.02, back, 0.95, -s * 0.5], [0.56, -s * 0.20, top, back + 0.12, 0.8, -s * 0.4], [0.70, -s * 0.36, lerp(top, end[1], 0.55), lerp(back, end[2], 0.55), 0.4, -s * 0.15], [0.86, ...end]], u); const k = bump(0.12, 0.80, u); P.knee[i] = mix(P.knee[i], R.knee[i], sm(0.55, 0.88, u)).map((q, n) => q + k * [-s * 0.9, 0.15, -0.55][n]); }
    // the leg that carries, and steps in under the seat before it goes up to its peg
    { const n = sm(0.02, 0.18, u), f = mix(A[o], out, n); f[1] += 0.04 * bump(0, 1, n); const q = sm(0.68, 0.97, u), e = mix(f, R.foot[o], q); e[1] += 0.05 * bump(0, 1, q); P.feet[o] = e; P.knee[o] = mix(P.knee[o], R.knee[o], sm(0.5, 0.95, u)); }
    // the near hand takes its grip first, the far one leans on the tank and then finds its own
    P.hands[o] = grab(R, o, sm(0.0, 0.20, u)); { const tank = [Hx - s * 0.02, Hy + 0.05, Hz + 0.44], q = sm(0.52, 0.86, u), p = mix(tank, R.hand[i], q); p[1] += 0.05 * bump(0, 1, q); P.hands[i] = [...p, sm(0.04, 0.24, u), ...mix([s * 0.5, -0.5, 0.75], R.fing[i], q), ...mix([s * 0.8, 0.3, -0.4], R.thumb[i], q)]; } return P;
  }
  // points on the driver's door while it stands open by a: d metres behind its hinge
  const leafPt = (D, a, d, y, out = 0) => [-(D.hx + d * sin(a) + out * cos(a)), y, D.zf - d * cos(a) + out * sin(a)];
  // ---- into a car or an open three-wheeler: a foot over the sill, the head down, the hips in, the other foot after them
  function duckIn(b, u, R) {
    const { g, W } = b, s = b.side, S = b.S, D = W.door, [Hx, Hy, Hz] = R.hip, P = upright(S[0], S[1], S[2], g), i = s < 0 ? 0 : 1, o = 1 - i, sill = D ? D.sill : R.foot[0][1] - 0.02, high = W.step || 0, gate = D ? Hz + 0.36 : lerp(S[1], Hz, 0.5) + 0.12;
    const way = D ? along([[0, S[0], S[1]], [0.34, s * (W.half + 0.16), gate - 0.06], [0.60, s * (W.half - 0.20), Hz + 0.17], [0.86, Hx, Hz]], u) : along([[0.05, S[0], S[1]], [0.45, s * (W.half + 0.02), lerp(S[1], Hz, 0.35)], [0.86, Hx, Hz]], u), wy = D ? sm(0.22, 0.74, u) : sm(0.25, 0.90, u);
    P.up = 1 - wy; P.hip = [way[0], g * (1 - wy) + Hy * wy + (high ? 0.32 * bump(0.1, 0.9, u) : 0.05 * bump(0.1, 0.7, u)), way[1]]; P.yaw = S[2] * (1 - sm(D ? 0.28 : 0.10, D ? 0.88 : 0.66, u)); P.w = sm(0.15, 0.9, u); P.sp = R.lean; P.lean = (D ? 0.95 : high ? 0.45 : 0.55) * bump(0.04, 0.97, u); P.duck = (D ? 0.9 : 0.4) * bump(0.10, 0.98, u); P.roll = (D ? s * 0.22 : 0) * bump(0.15, 0.85, u);
    const A = feetAt(S[0], S[1], S[2], g), over = sill + (high ? 0.16 : 0.13);
    P.feet[i] = along([[0.06, ...A[i]], [0.28, s * (W.half + 0.04), g + (over - g) * 1.0, gate + 0.04, 0.35, S[2] * 0.7], [0.44, s * (W.half - 0.30), over, lerp(gate, R.foot[i][2], 0.5), 0.25, S[2] * 0.4], [0.60, ...R.foot[i]]], u); P.feet[o] = along([[0.0, ...A[o]], [0.10, ...A[o]], [0.30, s * (W.half + 0.22), g, gate - 0.04, 0, S[2] * 0.8], [0.50, s * (W.half + 0.22), g, gate - 0.04, 0.35, S[2] * 0.6], [0.74, s * (W.half - 0.02), over + 0.02, gate + 0.10, 0.45, S[2] * 0.3], [0.94, ...R.foot[o]]], u);
    if (P.feet[o][1] < g + 0.001) P.feet[o][1] = g; else if (u > 0.10 && u < 0.30) P.feet[o][1] = g + 0.05 * bump(0.10, 0.30, u);
    for (const n of [i, o]) { const q = n === i ? sm(0.3, 0.7, u) : sm(0.55, 0.95, u); P.knee[n] = mix(P.knee[n], R.knee[n], q); P.knee[n][1] += 0.5 * bump(0.1, 0.9, u); }
    P.hands[i] = grab(R, i, sm(0.36, 0.76, u)); if (D) { const h = leafPt(D, door.a, 0.42, D.belt + 0.02, -0.03), q = 1 - sm(0.90, 1, u) * 0; P.hands[o] = [...h, sm(0.0, 0.16, u) * q, 0.2, -0.6, -0.5, 0.2, 0.7, 0.6]; } else { const post = [s * (W.half - 0.06), high ? 1.45 : 1.28, Hz + 0.42], q = sm(0.55, 0.90, u); P.hands[o] = [...mix(post, R.hand[o], q), sm(0.02, 0.22, u), ...mix([-s * 0.5, 0.3, 0.7], R.fing[o], q), ...mix([0, 1, -0.2], R.thumb[o], q)]; } return P;
  }
  const climb = (b, u, R) => (b.W.two ? straddle(b, u, R) : duckIn(b, u, R));

  // ---- the beginning: a side that is free, or none
  const free = (v, W, s) => { const [x, z] = toWorld(v, s * W.stand, spot(v, W, s)[1]), q = roam.obst.pousser(x, z, W.two ? 0.28 : 0.26, roam.j.y || 0, 0.18); return hypot(q.x - x, q.z - z) < 0.16; };
  function spot(v, W, s) { if (W.two) { const P = mounts.pose(), z = P ? P.back : -0.2; return [s * W.stand, z + (v.kind === 'pedicab' ? 0.30 : 0.14), 0]; } if (W.door) return [s * W.stand, W.door.zb - 0.20, -s * 1.15]; return [s * W.stand, W.seat.z + (W.step || 0) + 0.04, -s * (W.step ? 1.0 : 0.55)]; }
  // parked side by side: how far the next machine stands on the left (s 1) and on the right (s -1). One squeezes in on the wider side, close to the saddle, and the others do not stop one
  const TWO = /^(moto|bullet|moped|scooter|cycle)$/, beside = (v, s) => { let d = 9; for (const p of brk.near(v.x, v.z, 2.2)) { if (!TWO.test(p.kind) || p.gone || p === v.it) continue; const [x, z] = toLocal(v, p.x, p.z); if (x * s > 0.25 && abs(z) < 1.1) d = min(d, x * s); } return d; };
  function begin(v, two, out, more = {}) {
    const W = shape(v, two); if (!W || !mounts.bikes || !actors.people.man) return false; const L = toLocal(v, roam.j.x, roam.j.z), row = two && v.kind !== 'pedicab' ? [beside(v, 1), beside(v, -1)] : [9, 9]; let s = W.door ? -1 : out ? 1 : L[0] >= -0.05 ? 1 : -1; if (min(...row) < 1.35 && abs(row[0] - row[1]) > 0.25) s = row[0] > row[1] ? 1 : -1;
    const tight = (q) => { const g = row[q > 0 ? 0 : 1]; if (two) { W.stand = clamp(g / 2, 0.42, 0.60); W.hw = min(0.78, W.stand + (g < 1.35 ? 0.10 : 0.18)); } return true; }; W.tight = tight; roam.pass = two ? (it) => hypot(it.x - v.x, it.z - v.z) < 2.6 : null; tight(s); if (!free(v, W, s)) { if (W.door || (tight(-s) && !free(v, W, -s))) { roam.pass = null; return false; } s = -s; }
    B = { v, W, side: s, out, S: spot(v, W, s), phase: '', t: 0, u: out ? 1 : 0, g: 0, still: 0, age: 0, driver: null, ...more }; if (B.lying) B.S[1] += 0.05; roam.boarding = v; return true;
  }
  const next = (phase) => { B.phase = phase; B.t = 0; };
  function done() { B = null; roam.boarding = null; roam.pass = null; }
  { const apart = roam.ecarterDe.bind(roam); roam.ecarterDe = (o, v, l, w) => (B && B.W.two && v === B.v && o === roam.j ? false : apart(o, v, l, w)); }      // (the way round it is the walk's own business)

  // ---- the doors of the game: which vehicle it would be is still its own choice; what happens at once in there is kept until the moment comes
  const use = roam.monter.bind(roam), off = roam.descendre.bind(roam), foot = roam.pasPied.bind(roam), wheels = roam.pasVehicule.bind(roam), theft = roam.voler.bind(roam); let took = null; roam.voler = (h) => { took = h; theft(h); };
  roam.monter = () => {
    if (B) { B.only = false; return; }      // (asked while the fallen bike is being lifted: then get on it as well. Pressed again on the way to it: still wanted, that used to call it off, and who kept pressing never got on; the stick pulled the other way calls it off, see steer)
    if (roam.mode !== 'pied' || roam.message) return use();
    const kept = { fx: [], crime: 0, dire: [] }, was = { moto: { ...roam.moto }, auto: { ...roam.auto } }, m0 = roam.moto, own = { fx: roam.fx, crime: roam.crime, dire: roam.dire }, N = roam.pnj.length; took = null; roam.fx = (...a) => { kept.fx.push(a); return null; }; roam.crime = (q) => { kept.crime += q; }; roam.dire = (l) => { kept.dire.push(l); }; let who = null; roam.hush = true;
    try { use(); } finally { roam.hush = false; Object.assign(roam, own); if (roam.mode !== 'moto' && roam.mode !== 'auto') { for (const a of kept.fx) roam.fx(...a); if (kept.crime) roam.crime(kept.crime); for (const l of kept.dire) roam.dire(l); } } if (roam.mode !== 'moto' && roam.mode !== 'auto') return;
    if (roam.pnj.length > N) who = roam.pnj.pop(); const two = roam.mode === 'moto', v = two ? roam.moto : roam.auto, h = took, lying = !two ? 0 : h ? (h.p && h.p.lying ? -h.p.lying * 1.32 : 0) : was.moto.tombee && v.kind !== 'pedicab' ? was.moto.penche : 0; if (two && h && h.c && !h.p && !h.left) { const k = keyOf(h.c); v.skin = BIKE[k] || null; const q = tone(h.c); v.ink = bikePaint(BIKE[k] || 'moto', q.r * 7 + q.g * 11 + q.b * 5); v.stand = 0; v.steer = 0; }
    roam.mode = 'pied'; const c = h && h.c && !h.garee && !h.p ? h.c : null, alone = !c || c._thrown || !who;
    if (!begin(v, two, false, { kept, theft: !!h, lying, driver: alone ? null : { c, id: c._rid || (c._rid = 7e5 + Math.floor(Math.random() * 1e5)), key: keyOf(c), who }, back: c ? { c, moto: two ? was.moto : null, auto: two ? null : was.auto } : null })) { roam.mode = two ? 'moto' : 'auto'; if (who) roam.pnj.push(who); release(kept, two, h); return; }
    if (lying) { v.tombee = true; v.penche = lying; } else if (two && !pedals(v) && !B.driver) v.penche = max(v.penche || 0, 0.10); if (v.stand === undefined || (!B.driver && two)) v.stand = B.lying || B.driver ? 0 : 1; next('walk'); route(); roam.j.action = null; roam.assis = false; roam.annoncer();
  };
  // a fallen bike is set on its wheels again and left standing
  const fallen = () => { const j = roam.j, m = roam.moto; if (B || roam.mode !== 'pied' || roam.message || !j || j.y > 0.6) return null; if (m && m.tombee && !m.wrecked && hypot(m.x - j.x, m.z - j.z) < 3.2) return { m }; const n = mounts.near(); return n && n.p.lying && n.p.kind !== 'pedicab' ? { p: n.p } : null; };
  function raise() { const f = fallen(); if (!f) return false; if (f.p) { mounts.take(f.p, true); roam.mode = 'pied'; Object.assign(roam.moto, { tombee: true, penche: -f.p.lying * 1.32 }); } const v = roam.moto; if (!begin(v, true, false, { lying: v.penche, only: true })) { v.tombee = false; v.penche = pedals(v) ? 0 : 0.10; v.stand = 1; v.v = 0; say('click', 0.8, 0.5); return true; }      // (no room to stand on either side of it: it is set up all the same)
    next('walk'); route(); roam.j.action = null; roam.assis = false; return true; }
  function release(k, two, h) { for (const a of k.fx) if (a[0] !== 'demarrage' || !(roam.moto.kind && pedals(roam.moto))) roam.fx(...a); if (k.crime) roam.crime(k.crime); for (const l of k.dire) roam.dire(l); if (h && two) mounts.start(roam.moto); }
  // changed one's mind: a vehicle of the traffic drives on
  function cancel() {
    const b = B; if (!b) return; if (b.back && b.driver) { const c = b.back.c, p = roam.gun.proche(b.v.x, b.v.z, roam.indice); c.s = roam.recaler(p.s); c.d = p.d; c.cur = 0; roam.world.traffic.push(c); if (b.back.moto) { for (const k of ['skin', 'ink', 'x', 'z', 'th', 'v', 'tombee', 'penche', 'hp', 'wrecked', 'fy', 'fx', 'fz']) roam.moto[k] = b.back.moto[k]; } else if (b.back.auto) Object.assign(roam.auto, b.back.auto); } else if (b.W.two && !b.lying) b.v.v = 0; done(); }
  // the shortest way round, without walking through it
  function route() { const b = B, [x, z] = toLocal(b.v, roam.j.x, roam.j.z), s = b.side, W = b.W, len = (e) => hypot(z - e * W.hl, 0) + hypot(x - s * W.hw, 0) + abs(e * W.hl - b.S[1]); b.end = len(1) < len(-1) ? 1 : -1; if (W.door) b.end = len(1) + 0.5 < len(-1) ? 1 : -1; }
  function heading() {
    const b = B, W = b.W, s = b.side, [x, z] = toLocal(b.v, roam.j.x, roam.j.z), S = b.S; if (x * s >= W.stand - 0.18 || (abs(z) > W.hl - 0.12 && x * s > W.hw - 0.3)) return [S[0], S[1], hypot(S[0] - x, S[1] - z), 1];
    if (z * b.end > W.hl - 0.14) return [s * W.hw, b.end * W.hl, hypot(s * W.hw - x, b.end * W.hl - z) + abs(b.end * W.hl - S[1]), 0]; const q = (abs(x) > W.hw - 0.12 ? sign(x) : sign(x) || -s) * W.hw; return [q, b.end * W.hl, 3, 0];
  }
  // what the legs are told while the hero walks round (between the stick and gait.js)
  function steer(e) {
    if (!B) return e; if (B.phase === 'brake') return { av: 0, cote: 0, vite: false, nos: false, frein: true }; const push = hypot(e.av, e.cote); B.fast = push > 0.5 && B.age > 0.35 ? 1.5 : 1; if (B.phase !== 'walk') return { av: 0, cote: 0, vite: false, nos: false, frein: false };
    const [x, z, far] = heading(), v = B.v, [X, Z] = toWorld(v, x, z), j = roam.j, dx = X - j.x, dz = Z - j.z, d = hypot(dx, dz) || 1, y = roam.cam.yaw; if (push > 0.5 && B.age > 0.5) { const wx = sin(y) * e.av - cos(y) * e.cote, wz = cos(y) * e.av + sin(y) * e.cote; if ((wx * dx + wz * dz) / (push * d) < -0.5) { if ((B.away = (B.away || 0) + 1) > 14) { cancel(); return e; } } else B.away = 0; }
    const m = far > 2.4 || B.fast > 1 ? 1 : far > 0.9 ? 0.86 : 0.55, ux = dx / d * m, uz = dz / d * m; return { av: sin(y) * ux + cos(y) * uz, cote: -cos(y) * ux + sin(y) * uz, vite: false, nos: false, frein: false };
  }

  // ---- one step of the game
  roam.pasPied = (dt, e) => {
    if (!B || B.phase === 'brake') { foot(dt, e); return; } const j = roam.j, b = B, v = b.v; b.age += dt; if (roam.message || (j.action && j.action.type === 'chute')) { fall(); foot(dt, e); return; } if (!b.out) { v.ghostT = 0; if (abs(v.v) > 0.02) v.v *= exp(-dt * 2.6); if (abs(v.v) < 0.12) v.v = 0; }
    if (b.phase === 'walk') {
      foot(dt, e); const [x, z] = toLocal(v, j.x, j.z), [, , far, last] = heading(), slow = j.v < 0.3; b.still = slow ? b.still + dt : 0; if (last && far < 0.24 && abs(v.v) < 0.35 || last && b.still > 0.4 && far < 1.1 && abs(v.v) < 0.35) { b.S0 = [x, z, wrap(j.th - v.th)]; b.rest = 0.15 + 0.32 * min(1, far) + 0.13 * abs(wrap(b.S[2] - b.S0[2])); next('turn'); } else if (b.age > 5.5 || (b.still > 0.9 && abs(v.v) < 0.35)) quick(); return;
    }
    advance(dt * b.fast); if (B) stay(dt);
  };
  // the game's own hero stays with the body: the camera, the shadows and whoever looks for them ask there
  function stay(dt) { const j = roam.j, b = B, h = b.at || b.S, [X, Z] = toWorld(b.v, h[0], h[1]), k = 1 - exp(-dt * 14); j.x += (X - j.x) * k; j.z += (Z - j.z) * k; j.v = 0; j.vy = 0; j.th = wrap(b.v.th + (b.yaw ?? b.S[2])); j.anim = { mode: 'repos' }; if (roam.cam.libre <= 0 && !b.out && b.phase === 'climb') roam.cam.yaw += wrap(b.v.th - roam.cam.yaw) * (1 - exp(-dt * 2.2)); }
  function advance(dt) {
    const b = B, v = b.v, D = b.W.door; b.t += dt; const t = b.t;
    if (b.phase === 'turn') { if (t >= b.rest) { if (b.lying) next('lift'); else if (D) { door = { v, a: 0, goal: TURN, rate: 1 / 0.42 }; next('open'); say('click', 1.2, 0.7); } else next(b.driver ? 'pull' : 'climb'); if (b.kept && b.theft && !b.driver && !b.told) tell(); } }
    else if (b.phase === 'lift') { const k = sm(0.18, 1, t / 0.95); v.penche = lerp(b.lying, 0.08, k); if (t >= 0.95) { v.penche = 0.08; v.tombee = false; b.lying = 0; v.stand = b.only ? 1 : 0; if (b.only) { v.penche = pedals(v) ? 0 : 0.10; say('click', 0.8, 0.5); done(); } else next('climb'); } }
    else if (b.phase === 'open') { if (t > 0.10 && !b.creak) { b.creak = 1; say('door', 0.35, 1.35); } if (t >= 0.44) next(b.driver ? 'pull' : 'climb'); }
    else if (b.phase === 'pull') { if (t >= 0.30 && b.driver) drag(); if (t >= 0.78) next('climb'); }
    else if (b.phase === 'climb') {
      b.u = clamp(b.u + (b.out ? -1 : 1) * dt / (b.W.T * (b.out ? 0.92 : 1)), 0, 1); if (!b.out && b.W.two && b.u > 0.8 && !b.sat) { b.sat = 1; v.stand = v.kind && pedals(v) ? v.stand : v.stand; say('click', 0.8, 0.5); }
      if (!b.out && b.u >= 1) { if (D) { door.goal = 0; door.rate = 1 / 0.30; next('shut'); } else finish(); } else if (b.out && b.u <= 0) { if (D) { door.goal = 0; door.rate = 1 / 0.34; next('slam'); } else gone(); }
    } else if (b.phase === 'shut') { if (t >= 0.34) finish(); }
    else if (b.phase === 'unlatch') { if (t >= 0.36) next('climb'); }
    else if (b.phase === 'slam') { if (t >= 0.36 || (b.fast > 1 && t > 0.05)) gone(); }
  }
  function tell() { const k = B.kept; B.told = 1; for (const a of k.fx) if (a[0] !== 'demarrage' && !(B.driver === null && (a[0] === 'cri' || a[0] === 'chute'))) roam.fx(...a); if (k.crime) roam.crime(k.crime); for (const l of k.dire) roam.dire(l); }
  // the one at the wheel comes out, whoever sat with them runs
  function drag() {
    const b = B, d = b.driver, v = b.v, s = b.side; b.driver = null; const [x, z] = b.W.two ? toWorld(v, -s * 1.12, (b.S[1] || 0) - 0.12) : toWorld(v, s * (b.W.half + 1.05), b.S[1] - 0.62), n = d.who; Object.assign(n, { x, z, y: 0, th: v.th + (b.W.two ? -s : s) * PI / 2 + (b.W.two ? PI : 0), etat: 'touche', t: 0, cool: 3.4 }); const L = actors.givenUp(d.key, d.id, b.W.open ? b.W.seat && seatsOf(d.key) : null, n); roam.pnj.push(n);
    for (const p of L) { const a = v.th + (Math.random() < 0.5 ? 1 : -1) * PI / 2, r = b.W.two ? 0.9 : b.W.half + 0.5, f = { type: 'civil', x: v.x - sin(v.th) * 0.6 + sin(a) * r, z: v.z - cos(v.th) * 0.6 + cos(a) * r, y: 0, th: a, h: 1.65, pv: 60, etat: 'fuit', t: Math.random(), cool: 1, phase: 0, change: 2, look: p.look, tirage: p.seed, anim: { mode: 'course', phase: 0 }, bras: 0, agace: 0, provoque: true }; actors.same(f, p.key); roam.pnj.push(f); } B.kept && tell(); play('fall', { x, y: 0.5, z, gain: 0.5 });
  }
  // in the saddle: the engine starts and the vehicle belongs to the stick
  function finish() { const b = B, v = b.v, two = b.W.two; done(); roam.mode = two ? 'moto' : 'auto'; roam.j.action = null; roam.j.anim = { mode: 'moto', phase: 0 }; v.ghostT = 0; if (two) mounts.start(v); else play('start_car', { gain: 0.8, rate: b.W.open ? 1.25 : 1 }); roam.annoncer(); }
  // no way to stand beside it: as before, at once
  function quick() { const b = B, k = b.kept; if (b.only) { b.v.tombee = false; b.v.penche = pedals(b.v) ? 0 : 0.10; b.v.stand = 1; done(); return; } if (b.driver) drag(); else if (k && b.theft && !b.told) tell(); if (b.lying) { b.v.tombee = false; b.v.penche = 0; } finish(); }
  function fall() { const v = B.v; if (B.driver) { cancel(); return; } if (door.v === v) { door.goal = 0; door.rate = 3; } done(); }
  function gone() { const b = B, j = roam.j, [x, z] = toWorld(b.v, b.S[0], b.S[1]), q = roam.obst.pousser(x, z, 0.28, j.y, 0.18); j.x = q.x; j.z = q.z; j.th = wrap(b.v.th + b.S[2]); if (roam.gait) { roam.gait.g.h = j.th; roam.gait.g.v = 0; } done(); }

  // ---- getting off: first it has to stand
  roam.descendre = (force) => { if (B) { if (B.out && B.phase !== 'brake') return; if (!B.out) { off(force); return; } } const two = roam.mode === 'moto', v = two ? roam.moto : roam.auto; if (force || (!two && roam.mode !== 'auto') || v.tombee || v.wrecked || v.hy > 0 || roam.message) { if (B) done(); off(force); return; } if (B) { alight(); return; } if (!begin(v, two, true)) { off(force); return; } if (abs(v.v) > 0.5) next('brake'); else alight(); };
  function alight() { const b = B, v = b.v, j = roam.j; if (!free(v, b.W, b.side) && (b.W.door || !free(v, b.W, -b.side))) { done(); off(false); return; } if (!free(v, b.W, b.side)) { b.side = -b.side; b.W.tight(b.side); } b.S = spot(v, b.W, b.side); const m = b.W.two && !pedals(v) ? v.penche : 0, h = [v.x, v.z]; off(false); if (b.W.two && !pedals(v)) v.penche = m; j.x = h[0]; j.z = h[1]; b.at = [0, 0]; b.yaw = 0; roam.boarding = v; if (b.W.door) { door = { v, a: 0, goal: TURN, rate: 1 / 0.36 }; next('unlatch'); play('door', { x: v.x, y: 0.9, z: v.z, gain: 0.35, rate: 1.35 }); } else next('climb'); }
  roam.pasVehicule = (dt, e, v) => { wheels(dt, e, v); if (!B || B.phase !== 'brake' || B.v !== v) return; B.age += dt; if (roam.mode === 'pied') { done(); return; } if (abs(v.v) > 0.3) v.v -= sign(v.v) * min(abs(v.v), 5 * dt); if (abs(v.v) < 0.45 || B.age > 1.8) { v.v = 0; alight(); } };

  // ---- once a picture: how the body looks now
  function pose(dt) {
    const b = B; if (!b || !b.phase || b.phase === 'walk' || b.phase === 'brake') return null; const R = ride(b); if (!R) return null; const v = b.v, W = b.W, S = b.S, D = W.door, y = height(v), h = b.at || S, [X, Z] = toWorld(v, h[0], h[1]), G = actors.ground(X, Z) - y; b.g = b.born ? b.g + (G - b.g) * (1 - exp(-dt * 12)) : G; b.born = 1; const g = b.g, t = b.t; let P;
    if (b.phase === 'turn') P = shuffle(b.S0, S, t / b.rest, g);
    else if (b.phase === 'climb') P = climb(b, b.u, R);
    else if (b.phase === 'shut' || b.phase === 'unlatch') { P = duckIn(b, 1, R); const o = b.side < 0 ? 1 : 0, w = b.phase === 'shut' ? 1 - sm(0.24, 0.34, t) : sm(0, 0.12, t), p = leafPt(D, door.a, 0.46, D.belt - 0.13, -0.05), q = grab(R, o, 1); P.hands[o] = [...mix(q.slice(0, 3), p, w), 1, ...mix(q.slice(4, 7), [-0.7, -0.2, 0.6], w), ...mix(q.slice(7, 10), [0.1, 0.9, 0.3], w)]; P.lean = 0.25 * w; P.look = -0.7 * w; P.duck = 0.4 * w; }
    else {
      P = upright(S[0], S[1], S[2], g); const s = b.side, near = s < 0 ? 0 : 1; if (b.phase === 'open') { const w = sm(0, 0.10, t) * (1 - sm(0.30, 0.42, t)), p = leafPt(D, door.a, D.zf - D.zb - 0.13, D.belt - 0.17, 0.03); P.hands[near] = [...p, w, 0.75, -0.1, 0.35, 0.1, 1, 0.1]; P.lean = 0.22 * w; }
      else if (b.phase === 'slam') { const w = sm(0, 0.12, t) * (1 - sm(0.24, 0.36, t)), p = leafPt(D, door.a, 0.62, D.belt - 0.10, 0.05); P.hands[1 - near] = [...p, w, 0.8, 0.25, 0.4, -0.3, 0.8, 0]; P.lean = 0.12 * w; }
      else if (b.phase === 'pull') { const a = sm(0, 0.26, t), q = sm(0.28, 0.52, t), w = sm(0, 0.16, t) * (1 - sm(0.56, 0.78, t)), T = [R.hip[0], R.hip[1] + (D ? 0.24 : 0.36), R.hip[2] + 0.05], from = [s * (W.two ? 0.18 : W.half - 0.16), T[1], T[2] + (D ? 0.10 : 0)], to = W.two ? [-s * 0.34, T[1] + 0.02, T[2] - 0.05] : [s * (W.half + 0.42), T[1] + 0.10, S[1] - 0.42], yaw = W.two ? -s * 0.75 : S[2]; for (const i of [0, 1]) { const g_ = i ? -1 : 1, p = mix(from, to, q); P.hands[i] = [p[0] + cos(yaw) * g_ * 0.13, p[1] + (i ? 0.06 : 0), p[2] - sin(yaw) * g_ * 0.13, w, W.two ? -s * 0.8 : 0.9, 0.35, 0.3, -cos(yaw) * g_ * 0.8, 0.6, sin(yaw) * g_ * 0.8]; } const lunge = a * (1 - q); P.yaw = lerp(S[2], yaw, a * (1 - sm(0.55, 0.78, t))); P.lean = (D ? 0.95 : 0.45) * lunge - 0.22 * bump(0.28, 0.72, t); P.hip[0] += -s * 0.14 * lunge * (W.two ? 1 : 1.3) + (W.two ? -s * 0.10 : s * 0.16) * bump(0.28, 0.78, t); if (D) { P.hip[1] -= 0.10 * lunge; P.duck = 0.6 * lunge; P.hip[2] += 0.16 * lunge; } }
      else if (b.phase === 'lift') { const k = sm(0, 0.16, t) * (1 - sm(0.86, 0.95, t)), p = v.penche; for (const i of [0, 1]) { const q = i === (s > 0 ? 0 : 1) ? tilted(R.hand[i], p) : tilted([0, R.hip[1] - 0.10, R.hip[2] - 0.16], p); P.hands[i] = [...q, k, ...R.fing[i], ...R.thumb[i]]; } P.lean = 1.5 * k * sm(0.1, 1.3, abs(p)); P.hip[1] -= 0.34 * k * sm(0.1, 1.3, abs(p)); }
    } b.at = [P.hip[0], P.hip[2]]; b.yaw = P.yaw; P.x = v.x; P.y = y; P.z = v.z; P.th = v.th; P.tip = (v.penche || 0) * P.w; if (D) P.scale = lerp(1, 0.95, P.w); return P;
  }
  // the car's door follows by itself, also when nobody holds it any more
  function frame(dt) {
    if (door.v) { const a = door.a, k = dt * door.rate * TURN * (B ? B.fast || 1 : 1); door.a = door.goal > a ? min(door.goal, a + k) : max(door.goal, a - k); const f = meshOf((door.v.look && door.v.look.glbKey) || 'suv'); if (!door.goal && !door.a) { play('door', { x: door.v.x, y: 0.9, z: door.v.z, gain: 0.8 }); door.v = null; if (f && f.open) f.open(0); } }
    if (B && !B.out && roam.mode !== 'pied') done(); else if (B && B.out && B.phase !== 'brake' && roam.mode !== 'pied') done(); if (B && !B.phase) done(); if (B) { const I = roam.invite; if (I && I.dataset.t) { I.dataset.t = ''; I.innerHTML = ''; I.classList.remove('on'); } roam.cibleVol = null; }
  }
  // whoever still sits in it, drawn with the rest of the town
  function crew() {
    if (B && B.driver) { const d = B.driver, v = B.v; if (B.W.two) actors.riders(d.key, d.id, v.x, height(v), v.z, v.th, v.penche || 0); else if (B.W.open) actors.crew(seatsOf(d.key), d.id, v.x, height(v), v.z, v.th, 0, { all: true }); else if (B.W.door) { if (!d.set) { d.set = 1; d.who.look = 'civil4'; d.who.tirage = 0.036 + 0.1028 * (d.id % 4); } actors.atWheel(d.who, v, B.W.door); } }
  }
  // how far the door of this car stands open now (eased: the swing slows down at the stop)
  const ajar = (v) => (door.v === v ? TURN * sm(0, TURN, door.a) : 0);
  return { upright, steer, pose, frame, crew, ajar, fallen, raise, wheelman, get on() { return !!B; }, get busy() { return !!(B && B.phase && B.phase !== 'walk' && B.phase !== 'brake'); }, get state() { return B; }, get phase() { return B ? B.phase : ''; }, stolen: (v) => !!(B && B.driver && B.v === v), reset() { if (B) { if (B.driver) cancel(); else done(); } door = { v: null, a: 0, goal: 0 }; }, along };
}
