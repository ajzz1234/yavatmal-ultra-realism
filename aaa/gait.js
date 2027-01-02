// How the hero gets moving on foot: with weight. A person leans into the first step, reaches a jog in about half a second and a sprint in one and a half,
// takes a bend instead of snapping round, and needs a step or two to stop. The game (src/roam.js) still does walls, stairs and jumps: it is only told, step by step,
// the direction and speed a body with weight would have.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const WALK = 1.5, JOG = 3.5, SPRINT = 7;
// half a stick walks, a full one jogs, RUN sprints
export const pace = (m, run) => (m < 0.12 ? 0 : run && m > 0.5 ? SPRINT : m < 0.6 ? 0.7 + (WALK - 0.7) * sm(0.12, 0.45, m) + (JOG - WALK) * 0.25 * sm(0.5, 0.6, m) : WALK + (JOG - WALK) * (0.25 + 0.75 * sm(0.6, 0.92, m)));
/* one step of a body g { v speed, h heading, w turning }: hd the wanted heading, vt the wanted speed */
export function drive(g, hd, vt, dt, loose = 1) {
  const d = vt > 0 ? wrap(hd - g.h) : 0, a = Math.abs(d), hard = sm(1.1, 2.4, a); let t = vt; if (a > 0.7) t *= 1 - 0.45 * sm(0.7, 1.7, a); if (hard > 0) t = t * (1 - hard) + Math.min(t, g.v > 1.6 ? 0.2 : 0.75) * hard;      // a sharp turn: brake, plant the foot, go
  const top = 7.6 - 3.4 * sm(0.5, 3.2, g.v) - 1.3 * sm(3.4, 7, g.v), wt = clamp(d * 7.5, -top, top); g.w += (wt - g.w) * (1 - Math.exp(-dt * 15));      // (a jogger needs four tenths of a second for a corner, a sprinter takes a wider bend)
  const s = g.w * dt; g.h = wrap(g.h + (a > 0.001 && Math.abs(s) > a && s * d > 0 ? d : s));
  const up = t > g.v, k = up ? 5.2 : t < 0.1 ? 5.6 : 6, lim = (up ? 9.5 : 14) * dt * loose; g.v = Math.max(0, g.v + clamp((t - g.v) * (1 - Math.exp(-dt * k * loose)), -lim, lim)); if (t === 0 && g.v < 0.12) g.v = 0; return g;
}
export function createGait(roam) {
  const g = { v: 0, h: 0, w: 0 }, path = new Float32Array(9), out = { av: 0, cote: 0, vite: false, nos: false, frein: false }; let fell = 0, roll = null, dt = 1 / 60, on = false, tick = -1, hd = 0, vt = 0, hit = null, brush = 0;
  // the way ahead, as the body will really take it if the player goes on like this
  function look() { const q = { v: g.v, h: g.h, w: g.w }, st = 0.05; let x = 0, z = 0, n = 0; for (let i = 1; i <= 14; i++) { drive(q, hd, vt, st); x += Math.sin(q.h) * q.v * st; z += Math.cos(q.h) * q.v * st; if (i === 4 || i === 8 || i === 14) { path[n++] = x; path[n++] = z; path[n++] = wrap(q.h - g.h); } } }
  /* between the player and the game */
  function filter(e) {
    const j = roam.j, a = j.action, fly = roam.jet && roam.jet.t > 0 && j.y > (roam.sup || 0) + 0.3; on = roam.mode === 'pied' && !roam.grimpe && !roam.escalade && !roam.message && !fly && !(a && (a.type === 'chute' || a.type === 'releve')) && !(roam.weapons && roam.weapons.kame);
    if (!on) { g.v = Math.min(j.v || 0, 3); g.h = j.th; g.w = 0; return e; } if (tick === roam.temps) return out; tick = roam.temps;
    const m = Math.min(1, Math.hypot(e.av, e.cote)), blow = a && (a.type === 'poing' || a.type === 'pied' || a.type === 'bat' || a.type === 'knife') && !a.air, air = j.y > (roam.sup || 0) + 0.12, y = roam.cam.yaw; if (a !== hit) { hit = a; if (a) { g.h = j.th; g.w = 0; } }
    if (roam.assis && m < 0.12) { g.v = 0; g.h = j.th; return e; }
    if (roll && a) roll = null; vt = pace(m, e.vite); if (g.far && e.vite && m > 0.5) vt = g.far; if (vt > 0) hd = Math.atan2(Math.sin(y) * e.av - Math.cos(y) * e.cote, Math.cos(y) * e.av + Math.sin(y) * e.cote);
    // a blow is thrown with a step into it, towards whoever stands there; otherwise the feet stay under the body
    if (blow) { const p = a.t / a.dur, f = foe(j); vt = p < 0.45 && f && f.d > 0.95 && f.d < 2.4 ? Math.min(3, (f.d - 0.85) * 5) : p < 0.45 ? Math.min(vt, 1.3) : Math.min(vt, 0.7); if (f && f.d < 2.4 && p < 0.45) g.h = wrap(g.h + clamp(wrap(f.a - g.h), -9 * dt, 9 * dt)); hd = g.h; }
    if (a && a.type === 'blow') { vt = 0; hd = g.h = j.th; }
    if (roll) { roll.t += dt / 1.05 * (roll.k || 1); if (roll.t >= 1) roll = null; else { hd = g.h; vt = (4.6 - 2.2 * roll.t) * (roll.k ? 1.35 : 1); } }      // over the shoulder: no steering until the feet are down again
    if (!air && brush > 0) vt = Math.min(vt, 7 - 4.1 * brush);      // through a hedge: no sprint, the legs have to be lifted
    drive(g, hd, vt, dt, air ? 0.3 : 1); look();
    const v = blow ? g.v / 0.45 : a && !a.air ? g.v / 0.45 : g.v, run = v > 2.95, k = run ? Math.min(1, v / 10.5) : v / 3, X = Math.sin(g.h) * k, Z = Math.cos(g.h) * k; out.av = Math.sin(y) * X + Math.cos(y) * Z; out.cote = -Math.cos(y) * X + Math.sin(y) * Z; out.vite = run; out.nos = e.nos; out.frein = e.frein; if (g.v < 0.02) out.av = out.cote = 0; return out;
  }
  function foe(j) { let b = null; const see = (x, z) => { const dx = x - j.x, dz = z - j.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); if (d < 2.6 && Math.abs(wrap(a - j.th)) < 1.25 && (!b || d < b.d)) b = { d, a }; }; for (const n of roam.pnj) if (n.etat !== 'ko') see(n.x, n.z); return b; }
  return { g, path, filter, set leaves(k) { brush = k; }, get leaves() { return brush; }, get aim() { return on && vt > 0 ? wrap(hd - g.h) : 0; }, get moving() { return on && (vt > 0 || g.v > 0.4); }, before(d) { dt = d; }, get on() { return on; }, get roll() { return on ? roll : null; },
    dodge(h) { if (!on || roll) return false; g.h = h; roam.j.th = h; g.v = Math.max(g.v, 5); roll = { t: 0, k: 1.55 }; return true; },
    // the body faces where it goes; what a wall took away from the speed is gone
    after(d, x, z) { const down = roam.j.y <= (roam.sup || 0) + 0.02; if (on && down && fell < -8.2 && g.v > 2 && !roam.j.action) roll = { t: 0 }; fell = down ? 0 : Math.min(fell, roam.j.vy); if (!on) { roll = null; return; } const j = roam.j; if (!(j.action && !j.action.air) || g.v > 0.1) j.th = g.h; const r = Math.hypot(j.x - x, j.z - z) / Math.max(d, 1e-3); if (r < g.v * 0.7) g.v += (Math.max(r, 0) - g.v) * (1 - Math.exp(-d * 9)); } };
}
