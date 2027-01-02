// What one does with a vehicle besides driving it: letting the back wheel go (Skid), burning rubber on the spot, a wheelie, a stoppie, a kick or a blow from the
// saddle at whoever rides beside. All of it lies over the game's own step of a vehicle (roam.pasVehicule): that one steers and pushes as always, here is only what
// the tyre does when it has let go. th is where the nose points, v.lat how fast the machine slides to its left (m/s).
import { pedals, RIDE } from './mounts.js';
import { maidanAt } from './dust.js';
const { sin, cos, PI, hypot, abs, min, max, exp, atan2, sign } = Math, clamp = (x, a, b) => min(b, max(a, x)), wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function createTricks({ roam, mounts, crash, world, skids, brk, play, honk, throwRiders, isTwo, hud }) {
  const hold = { skid: false, wheelie: false }, keys = roam.keys, A = {}, tr = new WeakMap(), tyres = (v) => { let t = tr.get(v); if (!t) tr.set(v, (t = [{}, {}, {}, {}])); return t; };
  const mine = () => (roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : null), wants = (k, key) => hold[k] || keys.has(key) || !!(window.__roam && window.__roam[k]);
  let freeze = 0, shook = 0, flip = 1;

  // ---- the step of a vehicle
  const base = roam.pasVehicule.bind(roam);
  roam.pasVehicule = (dt, e, v) => {
    if (v !== mine() || v.wrecked || v.tombee) { v.lat = 0; v.loose = 0; v.slip = 0; v.slide = 0; if (v.rear) v.rear *= exp(-dt * 9); if (v !== mine() || v.tombee) for (const t of tyres(v)) t.on = false; base(dt, e, v); return; }
    const two = v === roam.moto, legs = pedals(v), three = legs && RIDE[v.kind].three, fly = v.hy > 0, want = !fly && !three && wants('skid', ' '), gas = !legs && (e.av > 0.1 || e.nos && roam.nos > 0.5), v0 = v.v, lat0 = v.lat || 0;
    // standing on the brake with the throttle open: the back wheel turns on the spot, the bars bring it round
    const burn = want && gas && hypot(v0, lat0) < 2.4; v.burn = (v.burn || 0) + ((burn ? 1 : 0) - (v.burn || 0)) * (1 - exp(-dt * 7));
    v.loose = clamp((v.loose || 0) + (want && (hypot(v0, lat0) > 2.4 || burn) ? 7 : -3.6) * dt, 0, 1); const th0 = v.th, loose = v.loose;
    if (burn) { v.v = v0 * exp(-dt * 5); base(dt, { ...e, av: 0, nos: false, frein: true }, v); v.v = clamp(v.v, -0.4, 0.8); }
    else base(dt, v.rear > 0.12 ? { ...e, cote: e.cote * 0.5 } : e, v);
    if (roam.mode === 'pied' || v.tombee) { v.lat = 0; v.loose = 0; v.slip = 0; v.slide = 0; v.rear = 0; return; }
    if (burn) { const g = v.braquage || 0, w = g * (two ? 2.3 : 1.7) * v.burn, f = two ? 0.62 : 1.2; const px = v.x + sin(v.th) * f, pz = v.z + cos(v.th) * f; v.th += w * dt; v.x = px - sin(v.th) * f; v.z = pz - cos(v.th) * f; v.spinR = (v.spinR || 0) + 46 * v.burn * dt; if (two) v.penche += (g * 0.24 - v.penche) * (1 - exp(-dt * 6)); }

    // the tyre has let go: the nose turns further than the way does, and what was speed ahead becomes speed sideways
    if (!burn && (loose > 0.01 || abs(lat0) > 0.04)) {
      const s = abs(v.v), dir = sign(v.braquage || 0), wide = two ? 0.72 : 0.95, slip = atan2(-lat0, max(s, 1)), room = clamp(1.15 - slip * dir / wide, 0, 1.6), extra = (v.braquage || 0) * loose * (legs ? 1.6 : two ? 1.75 : 1.45) * room * sm(2, 6, s) * (v.v < 0 ? -1 : 1);
      const over = abs(slip) - wide; v.th += extra * dt; if (over > 0) v.th -= sign(slip) * min(over, 7 * over * dt + 0.6 * dt); const a = wrap(v.th - th0), c = cos(a), q = sin(a); let f = v.v + (v.v * c + lat0 * q - v.v) * loose, l = lat0 + (lat0 * c - v.v * q - lat0) * loose; const l0 = l; l *= exp(-dt * (13 + ((two ? 2.3 : 1.7) - 13) * loose)); if (gas && f > 0) f += abs(l0 - l) * 0.45; f -= sign(f) * min(abs(f), (legs ? 2.6 : two ? 3.4 : 3.0) * (gas ? 0.25 : 1) * loose * dt);
      v.v = f; v.lat = abs(l) < 0.02 ? 0 : l; const lx = cos(v.th) * l * dt, lz = -sin(v.th) * l * dt; v.x += lx; v.z += lz;
      let bang = 0; const fx = sin(v.th), fz = cos(v.th); for (const [o, r] of two ? [[0.6, 0.28], [-0.65, 0.28]] : [[1.4, 0.88], [0, 0.88], [-1.4, 0.88]]) { const px = v.x + fx * o, pz = v.z + fz * o, k = roam.obst.pousser(px, pz, r); if (!k.choc) continue; v.x += k.x - px; v.z += k.z - pz; bang = max(bang, -(cos(v.th) * l * k.nx - sin(v.th) * l * k.nz)); }
      if (bang > 0.6) { v.lat *= -0.25; v.v *= 0.9; if (bang > 2) { play(bang > 6 ? 'crash_mid' : 'crash_small', { x: v.x, y: 0.6, z: v.z, gain: clamp(bang / 9, 0.3, 0.9) }); roam.bosse = max(roam.bosse || 0, min(0.8, bang * 0.09)); if (two && bang > 7.5) { roam.chuter(bang); return; } if (!two && v.crashBody && bang > 3) { crash.roamWallHit(v.crashBody, bang * 0.6, 1); if (v.crashBody.hp <= 0 && !v.wrecked) { roam.wreckVehicle(v, false); return; } } if (two && !legs) v.hp = max(4, (v.hp ?? 100) - bang * 2.2); } }
      if (two && !legs) v.penche = clamp(v.penche + ((v.braquage || 0) * 0.44 - v.penche) * loose * (1 - exp(-dt * 7)), -0.6, 0.6); Object.assign(roam.j, { x: v.x, z: v.z, th: v.th, v: hypot(v.v, v.lat) });
    } else if (!burn) v.lat = 0;
    const s = hypot(v.v, v.lat || 0), slip = s > 1.2 ? atan2(-(v.lat || 0), max(abs(v.v), 0.8)) : 0; v.slip = (v.slip || 0) + (slip - (v.slip || 0)) * (1 - exp(-dt * 12)); const foot = two && !three && s > 2 && s < 19 ? sm(0.10, 0.30, abs(v.slip)) * loose * sign(v.slip) : 0; v.slide = (v.slide || 0) + (foot - (v.slide || 0)) * (1 - exp(-dt * 10));

    // up on one wheel
    if (two && !legs) {
      const up = wants('wheelie', 'x') && !fly, slow = e.frein || e.av < -0.1; let to = 0; if (up && slow && v.v > 3.5) to = -0.40; else if (up && v.v > 0.8) to = 0.66 * sm(0.8, 4, v.v) * (1 - 0.35 * sm(20, 34, v.v)); else if (roam.nosActive && v.v < 19 && v.v > 2 && abs(v.braquage || 0) < 0.4) to = 0.13; else if (slow && !want && v.v > 9 && abs(v.braquage || 0) < 0.3) to = -0.06;
      const r0 = v.rear || 0; v.rearV = (v.rearV || 0) + ((to - r0) * (to ? 34 : 58) - (v.rearV || 0) * (to ? 8.6 : 6)) * dt; let r = r0 + v.rearV * dt; if (up && to > 0.3) r += sin(roam.temps * 5.1) * 0.012 * dt * 60 * 0.12; if ((to === 0 && r0 !== 0 && sign(r) !== sign(r0)) || (to > 0 && r < 0) || (to < 0 && r > 0)) { const hit = abs(v.rearV) * (r0 > 0 ? 1 : 0.7); r = 0; v.rearV = 0; if (hit > 1.1) { roam.bosse = max(roam.bosse || 0, 0.32); v.nodV = (v.nodV || 0) + 0.55; play('crash_small', { x: v.x, y: 0.2, z: v.z, gain: 0.22, rate: 0.7 }); if (r0 > 0) { const K = tyres(v)[1]; K.chirp = 0.13; } } }
      v.rear = to === 0 && abs(r) < 0.002 ? 0 : clamp(r, -0.55, 0.95); if (to < -0.3) v.v = max(0, v.v - 3 * dt);
    }
    // lines and smoke from every tyre that scrubs
    { const T = tyres(v), S = sin(v.th), C = cos(v.th), lock = !gas && want && s > 1 ? 1 : 0, hard = e.frein && v0 > 7 ? 0.55 : 0, L = two ? [[0, -0.66, 0.085], [0, 0.66, 0.075]] : [[0.72, -1.28, 0.17], [-0.72, -1.28, 0.17], [0.72, 1.28, 0.16], [-0.72, 1.28, 0.16]], vx = S * v.v + C * (v.lat || 0), vz = C * v.v - S * (v.lat || 0);
      for (let i = 0; i < L.length; i++) { const [a, b, w] = L[i], front = b > 0, t = T[i]; let k = abs(v.lat || 0) * (front ? 0.55 : 1) + s * max(front ? 0 : lock * loose, hard); if (!front && v.burn > 0.3) k = 9 * v.burn; if (t.chirp > 0) { t.chirp -= dt; k = max(k, 5); } if (fly || (two && !front && v.rear < -0.1) || (two && front && v.rear > 0.08) || legs && k < 2.5) k = 0; skids.tyre(t, v.x + C * a + S * b, v.z - S * a + C * b, k, w, dt, vx, vz); } }
    if (v.burn > 0.4) shook = max(shook, 0.5);
    // a car leans out of the bend and dips its nose when it slows down
    if (!two) { const w = wrap(v.th - th0) / max(dt, 1e-3), a = (v.v - v0) / max(dt, 1e-3), k = 1 - exp(-dt * 6); v.sway = (v.sway || 0) + (clamp(w * v.v * 0.0042, -0.032, 0.032) - (v.sway || 0)) * k; v.dive = (v.dive || 0) + (clamp(-a * 0.0016, -0.014, 0.022) - (v.dive || 0)) * k; }
  };
  // the camera looks where one is going, not where the nose points
  const look = roam.camera.bind(roam); roam.camera = (dt) => { const v = mine(), a = v && v.slip ? clamp(v.slip, -1, 1) * 0.30 : 0; if (!a) return look(dt); v.th -= a; try { return look(dt); } finally { v.th += a; } };

  // ---- a kick or a blow from the saddle
  const place = (c) => { world.road.at(c.s, A); return [A.x + cos(A.th) * c.d, A.z - sin(A.th) * c.d, A.th]; };
  // everybody within reach on this side: [how far, what, x, z, thing]
  function beside(v, side, far) {
    const S = sin(v.th), C = cos(v.th), out = [], put = (kind, x, z, half, o) => { const dx = x - v.x, dz = z - v.z, u = (dx * C - dz * S) * side, w = dx * S + dz * C; if (u < 0.15 || u - half > far || w < -1.2 || w > 1.9 + (kind === 'car' ? 1 : 0)) return; out.push([max(0, u - half) + abs(w - 0.3) * 0.5 + (kind === 'car' ? 0.6 : 0), kind, x, z, o]); };
    for (const c of roam.cibles()) put('man', c.x, c.z, 0.2, c); for (const c of world.traffic) { if (abs(c.s - roam.sCourant) > 14 || c.body || c._crushed || c._thrown || c._sturdy) continue; const [x, z] = place(c); put(isTwo(c) ? 'bike' : 'car', x, z, isTwo(c) ? 0.3 : 0.9, c); } return out.sort((a, b) => a[0] - b[0])[0];
  }
  function strike(type) {
    const v = roam.moto; if (!v || v.hit || v.tombee || v.wrecked || roam.message || (v.kind && RIDE[v.kind].three)) return false; if (pedals(v)) type = 'pied'; const far = type === 'pied' ? 1.7 : 1.35, l = beside(v, 1, far), r = beside(v, -1, far), e = roam.entrees(); let side = l && r ? (l[0] < r[0] ? 1 : -1) : l ? 1 : r ? -1 : abs(e.cote) > 0.35 ? -sign(e.cote) : (flip = -flip); flip = side;
    v.hit = { type, side, t: 0, dur: type === 'pied' ? 0.56 : 0.46, high: 0 }; play('swing', { x: v.x, y: 1, z: v.z, gain: 0.6, rate: type === 'pied' ? 0.85 : 1.1, late: 0.08 }); if (type === 'pied') roam.fx('grunt', { gain: 0.3, rate: 0.9, dans: 0.1 }); return true;
  }
  function land(v, h) {
    const g = h.side, kick = h.type === 'pied', S = sin(v.th), C = cos(v.th), ux = C * g, uz = -S * g, t = beside(v, g, kick ? 1.75 : 1.4); brk.strike(v.x + S * 0.3 - ux * 0.3, v.z + C * 0.3 - uz * 0.3, v.th + g * PI / 2, h.type, 0.001); if (!t) return; const [, kind, x, z, o] = t; freeze = kick ? 0.09 : 0.05; roam.bosse = max(roam.bosse || 0, kick ? 0.4 : 0.22);
    play(kind === 'car' ? 'crash_small' : 'punch', { x, y: 1, z, gain: kick ? 0.95 : 0.8, rate: kick ? 0.86 : 1 });
    if (kind === 'man') { if (o.passant) { const a = o.th, vx = ux * (kick ? 4.6 : 3) + S * v.v * 0.45, vz = uz * (kick ? 4.6 : 3) + C * v.v * 0.45; if (world.projeter(o.passant.k, vx * sin(a) + vz * cos(a), vx * cos(a) - vz * sin(a), kick ? 2.4 : 1.7)) { roam.crime(0.4); roam.gagner(40); } } else roam.blesser(o, kick ? 34 : 22, ux, uz, kick ? 0.8 : 0.45); hud.score(kick ? 'Kick' : 'Punch', 30); return; }
    if (kind === 'car') { honk(o); v.v *= 0.97; if (!v.lat) v.lat = 0; v.x -= ux * 0.05; v.z -= uz * 0.05; return; }
    // the bike beside goes over, and whoever sat on it with it
    const [, , th] = place(o), b = crash.bodyOf(o); b.feuZ = 0; b.feuT = 0; b.smoke = 0; b.casse = false; b._kicked = true; b.vd += (ux * cos(th) - uz * sin(th)) * (kick ? 3.4 : 2.0); b.vs += (ux * sin(th) + uz * cos(th)) * (kick ? 3.4 : 2.0); b.vy += 0.6; b.sleep = false; throwRiders(o); roam.crime(0.6); roam.gagner(120); roam.fx('cri', { gain: 0.6, rate: 1.05 }); hud.score(kick ? 'Kicked off' : 'Knocked off', 120);
  }
  // the line at the foot of the screen
  const line = roam.ecran.bind(roam); roam.ecran = (...a) => {
    line(...a); const I = roam.invite, t = I.dataset.t || '', two = roam.mode === 'moto'; if ((!two && roam.mode !== 'auto') || !t.includes('<kbd>Space / F</kbd>')) return; const legs = pedals(roam.moto) && two, s = t.replace('<kbd>Space / F</kbd>', (legs && RIDE[roam.moto.kind].three ? '' : '<kbd>Space</kbd> Skid · ' + (two && !legs ? '<kbd>X</kbd> Wheelie · <kbd>J / K</kbd> Punch, kick · ' : two ? '<kbd>K</kbd> Kick · ' : '')) + '<kbd>F</kbd>'); I.dataset.t = s; I.innerHTML = s;
  };
  const hitOut = roam.frapper.bind(roam); roam.frapper = (type) => { if (roam.mode === 'moto' && !(roam.board && roam.board.on)) { if (type === 'pied' || type === 'poing') strike(type); return; } hitOut(type); };
  // Space is the skid in a vehicle, H the horn: neither throws the hero out or lets them box
  const press = roam.touche.bind(roam); roam.touche = (e) => { const k = e.key.toLowerCase(); if ((roam.mode === 'moto' || roam.mode === 'auto') && (k === ' ' || k === 'h') && !(roam.weapons && roam.weapons.shopOpen)) return; press(e); };

  // ---- what it is worth: a slide, a wheel in the air, a jump over the divider, a car passed by a hand's breadth
  const run = { drift: 0, wheelie: 0, stoppie: 0, air: 0 }, NAME = { drift: 'Drift', wheelie: 'Wheelie', stoppie: 'Stoppie', air: 'Air time' }, RATE = { drift: 9, wheelie: 7, stoppie: 22, air: 60 }, LEAST = { drift: 6, wheelie: 6, stoppie: 1.5, air: 0.32 }, idle = { drift: 0, wheelie: 0, stoppie: 0, air: 0 }, near = new Map(); let clock = 0;
  function judge(dt, v) {
    clock += dt; const s = hypot(v.v, v.lat || 0), on = { drift: abs(v.slip || 0) > 0.2 && s > 4 && v.loose > 0.2 ? s * dt : 0, wheelie: v.rear > 0.25 && v.v > 2 ? v.v * dt : 0, stoppie: v.rear < -0.2 && v.v > 1 ? v.v * dt : 0, air: v.hy > 0.12 ? dt : 0 }; let show = null;
    for (const k in run) { if (on[k]) { run[k] += on[k]; idle[k] = 0; if (run[k] > LEAST[k] * 0.6) show = k; } else if (run[k]) { idle[k] += dt; if (idle[k] > (k === 'drift' ? 0.55 : 0.25)) { if (run[k] > LEAST[k]) hud.score(NAME[k], Math.round(run[k] * RATE[k] / 10) * 10 || 10, k === 'air' ? run[k].toFixed(1) + ' s' : Math.round(run[k]) + ' m'); run[k] = 0; } } }
    hud.live(show && NAME[show], show && (show === 'air' ? run[show].toFixed(1) + ' s' : Math.round(run[show]) + ' m'));
    if (s > 9) for (const c of world.traffic) { if (abs(c.s - roam.sCourant) > 6 || c.body || c._crushed) continue; const w0 = near.get(c); if (w0 > clock) continue; const [x, z] = place(c), dx = x - v.x, dz = z - v.z, w = dx * sin(v.th) + dz * cos(v.th), u = abs(dx * cos(v.th) - dz * sin(v.th)), gap = u - (isTwo(c) ? 0.35 : 0.9) - (v === roam.moto ? 0.4 : 0.9); if (abs(w) > 1.6 || gap < 0.02 || gap > 0.62) continue; near.set(c, clock + 6); if (near.size > 60) near.clear(); hud.score('Near miss', 20 + Math.round(s) * 2); if (Math.random() < 0.6) honk(c); }
  }

  // once a picture
  function frame(dt) {
    const v = mine(); if (v && v === roam.moto && v.hit) { const h = v.hit; h.t += dt / h.dur; if (h.t >= 0.42 && !h.done) { h.done = true; land(v, h); } if (h.t >= 1) v.hit = null; } if (roam.moto && roam.mode !== 'moto') { roam.moto.hit = null; }
    if (v && !v.wrecked) judge(dt, v); else { for (const k in run) run[k] = 0; hud.live(null); } skids.frame(dt); shook = max(0, shook - dt * 3);
  }
  // a blow that lands stops the clock for a blink
  const time = (dt) => { if (freeze <= 0) return dt; freeze -= dt; return dt * 0.06; };
  function reset() { hold.skid = hold.wheelie = false; freeze = 0; skids.clear(); near.clear(); }
  return { hold, frame, time, reset, strike, soft: (x, z) => maidanAt(x, z) > 0, get shake() { return shook * 0.02; } };
}
