// Climbing, each thing in its own way: a ladder hand over hand with hands and feet on its real rungs, up and down and over the edge of the roof; a wall by its top edge,
// hang, pull up, one foot over, stand; a low wall or a crate with one foot on top and on, without stopping. The game (src/roam.js) knows only one movement for all of them.
// The body comes from recordings (motion library: ladder, ledge, vault); here is where it is in the world and what the hands and feet hold on to.
import { ECHELLES } from '../src/ville.js';
import { OEUF } from '../src/oeuf.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const RUNG = 0.42, FIRST = 0.37, STEP = RUNG * 2, STAND = 0.55;      // rungs of the city's ladders; a hand or a foot goes from rung to the next but one and holds for this part of the round
const LEDGE = { h: 2.22, z: 0.27, end: 3.19, dur: 2.5 }, VAULT = { h: 1.06, foot: 1.0, dur: 0.6 };      // the recordings: height of the edge, where it is, how high the hips end
// how high the hips are in the recording of the wall (seconds, metres), to begin where as much is left to climb as the wall is high
const HIP = [[0, 0.98], [0.13, 1.06], [0.27, 1.25], [0.4, 1.48], [0.53, 1.71], [0.67, 1.87], [0.8, 1.98], [0.93, 2.05], [1.07, 2.13], [1.2, 2.24], [1.33, 2.36], [1.47, 2.45], [1.6, 2.49], [1.73, 2.51], [1.87, 2.54], [2.0, 2.64], [2.13, 2.8], [2.27, 2.96], [2.4, 3.08], [2.5, 3.14]];
const HZ = [[0, 0], [0.8, -0.03], [1.07, 0.02], [1.33, 0.07], [1.6, 0.15], [1.87, 0.27], [2.13, 0.34], [2.5, 0.37]], VY = [[0, 0.89], [0.07, 1.06], [0.13, 1.24], [0.2, 1.35], [0.27, 1.46], [0.33, 1.59], [0.4, 1.73], [0.47, 1.87], [0.53, 1.95], [0.6, 1.93]], VZ = [[0, 0], [0.07, 0.1], [0.13, 0.25], [0.2, 0.4], [0.27, 0.57], [0.33, 0.74], [0.4, 0.91], [0.47, 1.1], [0.53, 1.32], [0.6, 1.56]];
const on = (T, t) => { if (t <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (t <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (t - a) / (b - a); } return T[T.length - 1][1]; };
const start = (h) => { for (let t = 0; t < 1.4; t += 0.02) if (LEDGE.end - on(HIP, t) <= h) return t; return 1.4; };

export function createClimb(roam, { sound = () => {} } = {}) {
  const foot = roam.pasPied.bind(roam), jump = roam.sauter.bind(roam), use = roam.monter.bind(roam), near = roam.echelleProche.bind(roam), pose = { kind: '', u: 0, y: 0, z: 0, hands: [null, null], feet: [null, null], hold: 1 };
  let C = null, beat = 0;
  for (const l of ECHELLES) l.d = Math.hypot(l.x - OEUF.x, l.z - OEUF.z) < 40 ? 0.5 : 0.45;      // how far in front of the rungs the game puts the climber
  const top = (x, z, r, y) => roam.obst.haut(x, z, r, y);
  /* what is in front of him: { h height, d where its face is, w how thick, over: ground behind } or null */
  function ahead(far = 1.15) {
    const j = roam.j, fx = Math.sin(j.th), fz = Math.cos(j.th); let d0 = -1, d1 = -1, h = 0;
    for (let d = 0.1; d <= far + 1.6; d += 0.05) { const t = top(j.x + fx * d, j.z + fz * d, 0.04, j.y + 4.2) - j.y; if (d0 < 0) { if (d > far) break; if (t > 0.4) { d0 = d; h = t; } } else if (d < d0 + 0.2 && t > h) h = t; else if (t < h - 0.25) { d1 = d; break; } }
    if (d0 < 0 || h > 2.75) return null; const w = d1 < 0 ? 2 : d1 - d0, b = (d) => top(j.x + fx * d, j.z + fz * d, 0.2, j.y + h + 1.9) - j.y; return { h, d: d0 + 0.04, w, fx, fz, over: b(d0 + 1.0), on: b(d0 + 0.3), mid: d0 + w / 2 };
  }
  const say = (a) => roam.dire && roam.dire(a);
  function wall(m, first = 0) {      // by the edge: hang, pull up, stand
    const j = roam.j, t0 = start(m.h); C = { kind: 'ledge', t: 0, c: t0, c0: t0, x0: j.x, z0: j.z, y0: j.y, h: m.h, d: m.d, fx: m.fx, fz: m.fz, end: m.w < 0.5 ? m.mid : m.d + 0.24, th0: j.th, up: Math.max(0, m.h - LEDGE.h), rate: first ? 1.35 : 1.6, roof: !!first, snd: 0 };
    roam.escalade = { t: 0, dur: (LEDGE.dur - t0) / C.rate, x0: j.x, z0: j.z, y0: j.y, top: j.y + m.h, fx: m.fx, fz: m.fz, avance: C.end, son: false }; j.v = 0; j.vy = 0; j.action = null; if (!first) roam.fx('grunt', { gain: 0.35, rate: 0.95 + Math.random() * 0.12 });
  }
  function vault(m) {
    const j = roam.j, v = roam.gait ? roam.gait.g.v : j.v; C = { kind: 'vault', t: 0, c: 0, x0: j.x, z0: j.z, y0: j.y, h: m.h, d: m.d, fx: m.fx, fz: m.fz, rate: clamp(VAULT.dur / clamp((m.d + 0.75) / Math.max(v, 2.6), 0.42, 0.72), 0.8, 1.45), v: clamp(v, 2.4, 6), snd: 0 };
    roam.escalade = { t: 0, dur: VAULT.dur / C.rate, x0: j.x, z0: j.z, y0: j.y, top: j.y + m.h, fx: m.fx, fz: m.fz, avance: 1, son: false }; j.vy = 0; j.action = null; roam.fx('swish', { gain: 0.2, rate: 1.1 });
  }
  roam.sauter = () => {
    if (roam.grimpe) { roam.grimpe = null; C = null; roam.j.vy = 0; return; }
    const j = roam.j; if (roam.mode !== 'pied' || roam.horsJeu() || roam.escalade || roam.assis || (roam.weapons && roam.weapons.kame) || (roam.jet && roam.jet.t > 0) || j.y > (roam.sup || 0) + 0.04) return jump();
    const v = roam.gait ? roam.gait.g.v : j.v, m = ahead(1.25 + clamp(v, 0, 7) * 0.08); if (!m || m.on > m.h + 0.2) return jump();      // (something higher right behind it: no room to stand)
    j.th = Math.atan2(m.fx, m.fz); if (m.h <= 1.12 && m.over < m.h + 0.3) vault(m); else if (m.h > 0.75) wall(m); else jump();
  };
  // ---- the ladder. Everything follows from how high he is: the same height, the same hold
  const roofEdge = (l) => { for (let d = 0.3; d < 1.6; d += 0.05) if (top(l.x - Math.sin(l.a) * d, l.z - Math.cos(l.a) * d, 0.04, l.top + 0.4) > l.top - 0.15) return d; return 0.8; };
  roam.echelleProche = () => { const j = roam.j, l = near(); if (l || roam.mode !== 'pied' || j.y < 3) return l; for (const e of ECHELLES) if (Math.abs(j.y - e.top) < 0.5 && Math.hypot(e.x - Math.sin(e.a) * 1.1 - j.x, e.z - Math.cos(e.a) * 1.1 - j.z) < 1.5) return e; return null; };
  roam.monter = () => { const was = roam.grimpe; use(); const g = roam.grimpe; if (g && g !== was) mount(g); };
  function mount(g) {
    const j = roam.j, l = g.l; g.edge = roofEdge(l); g.t = 0; g.x0 = j.x; g.z0 = j.z; g.y0 = j.y; g.th0 = j.th; g.auto = true; if (j.y > l.top - 0.6) { g.down = true; g.auto = false; C = { kind: 'back', t: 0, l, c: LEDGE.dur }; } else { C = null; g.y = Math.max(j.y, 0.05); }
  }
  function ladder(dt, e) {
    const g = roam.grimpe, l = g.l, j = roam.j, fx = -Math.sin(l.a), fz = -Math.cos(l.a), th = l.a + Math.PI; g.t += dt; j.v = 0; j.vy = 0; j.action = null;
    if (C && C.kind === 'back') {      // from the roof: turn round at the edge, kneel, one leg down after the other
      C.t += dt; const T = 0.38, a = sm(0, T, C.t), z1 = g.edge + 0.1; j.th = wrap(g.th0 + wrap(th - g.th0) * a); if (C.t < T) { j.x = g.x0 + (l.x + fx * z1 - g.x0) * a; j.z = g.z0 + (l.z + fz * z1 - g.z0) * a; j.y = l.top; C.walk = true; return; }
      C.walk = false; C.c = LEDGE.dur - (C.t - T) * 1.35; if (C.c <= 1.33) { C = null; g.y = l.top - (LEDGE.end - on(HIP, 1.33)); j.x = g.x0 = l.x; j.z = g.z0 = l.z; j.y = g.y; g.th0 = th; g.t = 0.04; return; }
      const q = on(HZ, C.c) - LEDGE.z + g.edge, k = sm(1.75, 1.35, C.c); j.y = l.top - (LEDGE.end - on(HIP, C.c)); j.x = l.x + fx * q * (1 - k); j.z = l.z + fz * q * (1 - k); return;
    }
    if (g.y === undefined) mount(g); const m = e.av, any = Math.abs(m) > 0.25; if (m < -0.25) g.auto = false; else if (g.auto && any) g.held = true; else if (g.held && !any) { g.auto = false; }      // takes hold and goes up by itself until told otherwise
    const want = any ? Math.sign(m) * (e.vite ? 2.0 : 1.35) * (m < 0 ? 1.15 : 1) : g.auto ? 1.35 : 0; g.v = (g.v || 0) + clamp(want - (g.v || 0), -dt * 7, dt * 7); if (g.t > 0.28) g.y += g.v * dt;
    const a = sm(0, 0.32, g.t); j.x = g.x0 === undefined || a >= 1 ? l.x : g.x0 + (l.x - g.x0) * a; j.z = a >= 1 ? l.z : g.z0 + (l.z - g.z0) * a; j.th = a >= 1 ? wrap(th) : wrap(g.th0 + wrap(th - g.th0) * a); j.y = g.y; j.phase += dt * Math.abs(g.v) * 3; j.anim = { mode: 'marche', phase: j.phase, allure: 0 };
    const b = Math.floor((g.y + 0.1) / RUNG); if (b !== beat) { beat = b; sound('rung'); }
    if (g.y <= 0.04 && g.v < 0) { roam.grimpe = null; j.y = 0; if (roam.gait) roam.gait.g.v = 0; return; }
    const left = LEDGE.end - on(HIP, 1.33); if (g.y >= l.top - left) { const y = j.y; roam.grimpe = null; roam.sup = y; wall({ h: l.top - y, d: g.edge + 0.04, w: 2, fx, fz }, 1); say(['Chhat pe aa gaya, bhau! Yavatmal ka nazara dekh!', 'Upar se poora Postal Ground dikhta hai, re!']); }
  }
  function climb(dt, e) {
    const j = roam.j, E = roam.escalade; if (!C || C.kind === 'back') { roam.escalade = null; return; } C.t += dt; E.t = C.t; j.vy = 0; j.v = 0; j.action = null; j.phase += dt * 5; j.anim = { mode: 'marche', phase: j.phase, allure: 0 };
    if (C.kind === 'ledge') {
      const leap = C.up > 0.03 ? 0.2 : C.roof ? 0 : 0.07, k = leap ? sm(0, leap, C.t) : 1; if (C.t > leap) C.c += dt * C.rate * (C.c > 1.9 ? 1.25 : 1); const c = Math.min(C.c, LEDGE.dur), al = C.roof ? sm(C.c0, 1.92, c) : sm(0, 0.2, C.t), a0 = C.d - LEDGE.z, p = (on(HZ, c) + a0) * al + (C.end - C.d - 0.1) * sm(0.95, 1.42, c);
      const rise = on(HIP, c) - on(HIP, C.c0); j.y = C.y0 + C.up * (leap ? Math.sin(k * Math.PI / 2) : 1) + rise * (C.h - C.up) / Math.max(0.2, LEDGE.end - 0.05 - on(HIP, C.c0)); j.x = C.x0 + C.fx * p; j.z = C.z0 + C.fz * p; if (!C.snd && c > 1.45) { C.snd = 1; roam.fx('pas', { gain: 0.4, rate: 0.85 }); }
      if (c >= LEDGE.dur - 0.02 || (c > 2.15 && Math.hypot(e.av, e.cote) > 0.3)) { j.y = C.y0 + C.h; done(C.roof ? 0.6 : 0.8); if (!C2.roof) say(['Deewar chadh gaya, bhau! Ab kon rokega?', 'Kampound ki deewar kya cheez hai, Yavatmalkar sab chadhte!']); }
    } else {
      C.c += dt * C.rate; const c = Math.min(C.c, VAULT.dur), z = on(VZ, c), k1 = (C.d + 0.2) / 0.98, p = z < 0.98 ? z * k1 : C.d + 0.2 + z - 0.98, f = clamp((on(VY, c) - 0.89) / 1.02, 0, 1); C.f = f; C.p = p; j.y = C.y0 + C.h * f; j.x = C.x0 + C.fx * p; j.z = C.z0 + C.fz * p; j.v = C.v; if (!C.snd && c > 0.17) { C.snd = 1; roam.fx('pas', { gain: 0.5, rate: 0.9 }); }
      if (c >= VAULT.dur) { j.y = C.y0 + C.h; done(C.v); }
    }
  }
  let C2 = {}; function done(v) { C2 = C; C = null; roam.escalade = null; roam.j.vy = 0; roam.j.v = v; if (roam.gait) { roam.gait.g.v = v; roam.gait.g.h = roam.j.th; roam.gait.g.w = 0; } }
  roam.pasPied = (dt, e) => { if (roam.escalade && C) return climb(dt, e); if (roam.grimpe) return ladder(dt, e); C = null; return foot(dt, e); };

  // ---- for the drawing: which recording, where in it, and in the person's own space (x left, y up, z ahead) what hands and feet hold
  const slot = [[0, 0, 0, 0], [0, 0, 0, 0]], step = [[0, 0, 0, 0], [0, 0, 0, 0]];
  function hold(a, i, g, y, z, w) { const q = a === 'h' ? slot[i] : step[i]; q[0] = g; q[1] = y; q[2] = z; q[3] = w; return q; }
  function state() {
    const j = roam.j, P = pose; P.hands[0] = P.hands[1] = P.feet[0] = P.feet[1] = null; P.y = P.z = 0;
    if (roam.grimpe && !(C && C.kind === 'back')) {
      const g = roam.grimpe, l = g.l, y = g.y ?? j.y, a = (y + 0.1) / STEP, in_ = sm(0.05, 0.34, g.t); P.kind = 'ladder'; P.u = ((a % 1) + 1) % 1; P.z = l.d - 0.29 + 0.02;
      for (let i = 0; i < 2; i++) {      // left limbs together, right ones half a round later, as in the recording
        const b = a + (i ? 0.5 : 0), n = Math.floor(b), f = b - n, go = sm(STAND, 0.97, f), out = Math.sin(clamp((f - STAND) / (1 - STAND), 0, 1) * Math.PI), at = (base) => FIRST + (n + go) * STEP - (i ? RUNG : 0) + base, fy = Math.max(at(0), 0.0), hy = Math.min(at(RUNG * 3), l.top + 0.9);
        P.feet[i] = hold('f', i, i ? -0.12 : 0.12, (fy < 0.3 ? fy * 0.1 : fy) + 0.02 - y, l.d - 0.02 - out * 0.17, in_); P.hands[i] = hold('h', i, i ? -0.2 : 0.2, hy - y, l.d - out * 0.13, in_);
      } return P;
    }
    if (!C) return null; if (C.kind === 'back') { if (C.walk) return null; P.kind = 'ledge'; P.u = C.c; P.y = -(on(HIP, C.c) - 0.97); return P; }
    if (C.kind === 'ledge') { P.kind = 'ledge'; P.u = Math.min(C.c, LEDGE.dur); P.y = -(on(HIP, P.u) - 0.97); P.z = -on(HZ, P.u); return P; }
    const c = Math.min(C.c, VAULT.dur), y = C.y0 + C.h - j.y; P.kind = 'vault'; P.u = c; P.y = -C.f * 1.02 + 0.03; P.z = -on(VZ, c); P.feet[1] = hold('f', 1, -0.09, y + 0.01, C.d + 0.2 - C.p, sm(0.03, 0.21, c) * sm(0.56, 0.5, c)); if (C.h > 0.62) P.hands[0] = hold('h', 0, 0.26, y + 0.02, C.d + 0.08 - C.p, sm(0.07, 0.14, c) * sm(0.37, 0.3, c) * sm(0.6, 0.8, C.h)); P.feet[0] = hold('f', 0, 0.1, Math.max(y + 0.06, 0), C.d + 0.1 - C.p, 0); return P;
  }
  return { state, ahead, get now() { return C; }, start: { wall, vault } };
}
