// What is drawn is solid. The game's own collision (src/roam.js) knows the original city: its walls, trunks and poles. Everything that was added since, or is drawn
// thicker than it was, is measured on the real meshes (blender/solids.mjs -> solid.json) and joined to it here: hawkers' stalls, heaps, meter boxes and coolers on the
// walls, bushes and hedges; carts, kiosks, cattle, parked scooters, chairs; and what moves about: herds, people, the helicopter, the tank, what has been knocked over.
//   a solid is [x, z, turn (null: round), half width, half depth, top, base, tag]; tag: v = a vehicle slower than this is stopped (Infinity: always), cam = the camera too,
//   it = the breakable it belongs to (gone: it is no longer there), beast = never climbed on
import { MAP } from '../src/mapdata.js';
import { gone } from './core.js';
const ROW = [6.9, 10.75], CASE = 6, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const place = (e, x, y, z, yaw, sc = 1, sy = 1, tag) => { const c = Math.cos(yaw), s = Math.sin(yaw), [u, v, w, d, top, base] = e; return [x + (u * c + v * s) * sc, z + (v * c - u * s) * sc, yaw, w * sc, d * sc, y + top * sy * sc, base ? y + base * sy * sc : -1, tag]; };
export const shapes = () => fetch(new URL('./solid.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error('solid.json ' + r.status); return r.json(); });

// everything that stands still for good: hard = for everybody, soft = bushes: one goes through them, a little slower. has(x, z) = the city is solid there already
export function standing(D, { CL, F, W }, has = () => false) {
  const hard = [], soft = [];
  if (CL) for (const q of CL.heaps.concat(CL.fixed)) for (const e of D.clutter[q[0]] || []) hard.push(place(e, q[1], q[2], q[3], q[4], q[5], q[6]));
  if (W) { const f = W.facades.data; for (const [tx, tz, s, c] of f.B.tiles) for (let i = s; i < s + c; i++) { const o = i * 4, L = D.wall[f.names[f.a1[o + 2]]]; if (!L || f.a0[o + 1] > 60 || f.a0[o + 1] < -9000) continue; const x = f.a0[o] / 200 + (tx + 0.5) * f.T, z = f.a0[o + 2] / 200 + (tz + 0.5) * f.T, yaw = f.a0[o + 3] / 32767 * Math.PI; for (const e of L) { const v = e[1] + e[3] - 0.06; if (!has(x + e[0] * Math.cos(yaw) + v * Math.sin(yaw), z + v * Math.cos(yaw) - e[0] * Math.sin(yaw))) hard.push(place(e, x, f.a0[o + 1] / 200, z, yaw)); } } }
  if (F) for (const t of F.trees) { if (t.sp === 4) { const h = D.tall * t.s * t.hs; if (h > 0.55) soft.push([t.x, t.z, null, t.s > 1.1 ? D.bush * t.s * 1.08 : clamp(D.bush * t.s, 0.2, 0.75), 0, t.y + h * 0.82, -1]); } else { const r = D.trunk[t.sp] * t.s; if (!t.solid || r > 0.34 * t.s) hard.push([t.x, t.z, null, r, 0, 4, -1]); } }
  for (const e of D.extra || []) if (!gone(e[0], e[1])) hard.push([e[0], e[1], e[2], e[3], e[4], e[5], e[6] || -1]);      // whatever else was drawn and not solid (blender/gaps.json)
  return { hard, soft };
}

export function createSolid(roam, D, { brk, world, crowd = () => null, life = () => null, say = () => {} }) {
  const O = roam.obst, g = O.g, dyn = []; for (const [k, l] of g) if (l.some((s) => gone(s[0], s[1]))) g.set(k, l.filter((s) => !gone(s[0], s[1])));
  const put = (s) => { const r = s[2] === null ? s[3] : Math.hypot(s[3], s[4]); for (let i = Math.floor((s[0] - r) / CASE); i <= Math.floor((s[0] + r) / CASE); i++) for (let j = Math.floor((s[1] - r) / CASE); j <= Math.floor((s[1] + r) / CASE); j++) { const k = i * 4096 + j, l = g.get(k); if (!l) g.set(k, [s]); else l.push(s); } }, out = (s) => { const r = s[2] === null ? s[3] : Math.hypot(s[3], s[4]); for (let i = Math.floor((s[0] - r) / CASE); i <= Math.floor((s[0] + r) / CASE); i++) for (let j = Math.floor((s[1] - r) / CASE); j <= Math.floor((s[1] + r) / CASE); j++) { const l = g.get(i * 4096 + j), n = l ? l.indexOf(s) : -1; if (n >= 0) l.splice(n, 1); } };
  const BEAST = /cow|buffalo|goat|dog/, HEAVY = /cow|buffalo/, TWO = /^(moto|bullet|moped|scooter|cycle)$/, own = new Map(), hops = new Map(); let hold = null;
  let W0 = null; function build(parts) {
    if (parts.W) W0 = parts.W.facades;
    const { hard, soft } = standing(D, parts, (x, z) => O.pousser(x, z, 0.02, 0, 0.35).choc); for (const s of hard) put(s); const leaf = { v: 0, leaf: 1 }; for (const s of soft) { s[7] = leaf; put(s); }
  }
  // a square of the whole town (metro.js, app only): walls, trunks, poles, what hangs on the walls; handed back when the square goes
  function join(c, items) {
    const L = [], m = c.man, b = c.buf; if (m.solid) { const a = new Float32Array(b, m.base + m.solid.at, m.solid.n * 7); for (let i = 0; i < a.length; i += 7) L.push([a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], a[i + 6]]); }
    if (m.bays) { const f = W0.data, a0 = new Int16Array(b, m.base + m.bays.a0, m.bays.n * 4), a1 = new Uint8Array(b, m.base + m.bays.a1, m.bays.n * 4); for (const [tx, tz, s, n] of m.bays.tiles) for (let i = s; i < s + n; i++) { const o = i * 4, q = D.wall[f.names[a1[o + 2]]]; if (!q || a0[o + 1] > 60) continue; const x = a0[o] / 200 + (tx + 0.5) * f.T, z = a0[o + 2] / 200 + (tz + 0.5) * f.T, yaw = a0[o + 3] / 32767 * Math.PI; for (const e of q) L.push(place(e, x, a0[o + 1] / 200, z, yaw)); } }
    for (const it of items) { const t = it.src && it.src.t; if (it.kind === 'tree') L.push([it.x, it.z, null, D.trunk[t ? t.sp : 0] * (t ? t.s : 1), 0, 4, -1, { it, v: it.spec.vMin, m: 2500 }]); else if (it.kind === 'pole') L.push([it.x, it.z, null, 0.17, 0, 7.5, -1, { it, v: it.spec.vMin, m: 400 }]); }
    c.solid = L; for (const s of L) put(s);
  }
  // its heaps and stalls come nearer to the player than its walls do
  const heap = (c, L) => { c.solid2 = []; for (const q of L.heaps.concat(L.fixed)) for (const e of D.clutter[q[0]] || []) { const s = place(e, q[1], q[2], q[3], q[4], q[5], q[6]); s[6] = s[6] || -1; c.solid2.push(s); put(s); } }, unheap = (c) => { if (c.solid2) for (const s of c.solid2) out(s); c.solid2 = null; };
  const leave = (c) => { if (c.solid) for (const s of c.solid) out(s); c.solid = null; };
  // street furniture: each piece with its own boxes. Something too heavy for a slow car stops it; faster, and it is knocked over (breakables.js)
  function furnish(items, more = false) { if (!more) { for (const S of own.values()) for (const s of S) out(s); own.clear(); hops.clear(); } for (const it of items) { const L = D.kinds[it.kind]; if (!L || !it.f || own.has(it)) continue; const beast = BEAST.test(it.kind), tag = { it, beast, v: HEAVY.test(it.kind) ? Infinity : beast ? 0 : it.spec.m >= 40 ? it.spec.vMin : 0, cam: /kiosk|stall|cart|paan|chowki/.test(it.kind), m: it.spec.m, two: TWO.test(it.kind) }, S = L.map((e) => place(e, it.x, it.y, it.z, it.yaw, 1, 1, tag)); own.set(it, S); S.forEach(put); } }
  const strip = (items) => { for (const it of items) { const S = own.get(it); if (S) { for (const s of S) out(s); own.delete(it); hops.delete(it); } } };
  function shift(it) { if (!own.has(it)) return; for (const s of own.get(it)) out(s); const L = it.lying ? [[it.lying * (it.f.size[1] / 2 - 0.05), 0, it.f.size[1] / 2 - 0.1, it.f.size[2] * 0.42, 0.42, 0]] : D.kinds[it.kind], tag = own.get(it)[0][7], S = L.map((e) => place(e, it.x, it.y, it.z, it.yaw, 1, 1, tag)); own.set(it, S); S.forEach(put); }
  // who is asking is told by the size of the disc: people 0.27 to 0.56, the car 0.88, a two-wheeler 0.26, the camera 0.18, a ball 0.11
  const stops = (t, r) => { if (t.it && t.it.gone) return false; if (t.leaf) return r === 0.3; if (r > 0.265 && r < 0.6) return true; if (r === 0.88 || r === 0.26) return hold !== null ? hold < t.v : Math.abs((r === 0.88 ? roam.auto : roam.moto).v) < t.v; if (r === 0.18) return !!t.cam; if (r > 1 && r < 2) return t.v === Infinity && !t.tank;      // (the size of the tank: it does not stand in its own way)
    return r < 0.13 && !t.who && !t.leaf; };
  const solve = (s, x, z, r) => {      // how far a disc has to go to be clear of a solid
    const dx = x - s[0], dz = z - s[1]; if (s[2] === null) { const d = Math.hypot(dx, dz), m = r + s[3]; if (d >= m) return null; return d < 1e-4 ? [m, 0] : [dx / d * (m - d), dz / d * (m - d)]; }
    const c = Math.cos(s[2]), n = Math.sin(s[2]), u = dx * c - dz * n, v = dx * n + dz * c, eu = u - clamp(u, -s[3], s[3]), ev = v - clamp(v, -s[4], s[4]), d = Math.hypot(eu, ev); let a, b; if (d > 1e-4) { if (d >= r) return null; a = eu / d * (r - d); b = ev / d * (r - d); } else { const p = s[3] + r - Math.abs(u), q = s[4] + r - Math.abs(v); if (p < q) { a = p * Math.sign(u || 1); b = 0; } else { a = 0; b = q * Math.sign(v || 1); } } return [a * c + b * n, b * c - a * n];
  };
  const inside = (s, x, z, r) => { const dx = x - s[0], dz = z - s[1]; if (s[2] === null) return Math.hypot(dx, dz) < s[3] + r; const c = Math.cos(s[2]), n = Math.sin(s[2]); return Math.abs(dx * c - dz * n) < s[3] + r && Math.abs(dx * n + dz * c) < s[4] + r; };
  let me = null, hitBy = null, skip = null;      // the last tagged thing the hero himself ran into, and what the vehicle hit
  function pushed(x, z, r, y = 0, pas = 0.35, only = false) {
    let nx = 0, nz = 0, choc = false; const one = (s) => { const t = s[7]; if (only && !t) return false; if (s[5] < y + pas || (s[6] || 0) > y + 2.0 || (t && !stops(t, r))) return false; if (t && t === skip) return false; let w = r; if (t && t.two && r > 0.265 && r < 0.6) { if (roam.pass && roam.pass(t.it || t.at)) return false; if (s[3] > 0.28 && s[4] < 0.4) return false; w = 0.2; }      // (between parked bikes one goes sideways, the arms over the handlebars)
      const p = solve(s, x, z, w); if (!p) return false; x += p[0]; z += p[1]; nx += p[0]; nz += p[1]; choc = true; if (t) { if (r === 0.28 && Math.hypot(x - roam.j.x, z - roam.j.z) < 0.5) me = t; else if (r === 0.88 || r === 0.26) hitBy = t; } return true; };
    for (let turn = 0; turn < 3; turn++) { let moved = false; for (let i = Math.floor((x - r) / CASE), i1 = Math.floor((x + r) / CASE); i <= i1; i++) for (let j = Math.floor((z - r) / CASE), j1 = Math.floor((z + r) / CASE); j <= j1; j++) { const l = g.get(i * 4096 + j); if (l) for (let k = 0; k < l.length; k++) if (one(l[k])) moved = true; } for (let k = 0; k < dyn.length; k++) if (one(dyn[k])) moved = true; if (!moved) break; }
    const [BX0, BX1, BZ0, BZ1] = MAP.bounds; x = clamp(x, BX0 + 2, BX1 - 2); z = clamp(z, BZ0 + 2, BZ1 - 2); const l = Math.hypot(nx, nz) || 1; return { x, z, nx: nx / l, nz: nz / l, choc };
  }
  O.pousser = (x, z, r, y, pas) => pushed(x, z, r, y, pas);
  // underfoot: one stands on whatever one has jumped or climbed onto; nobody walks up a crate as if it were a stair, and nobody stands on a cow
  O.haut = (x, z, r, ymax = 99, solo = false) => {
    let h = 0; if (!solo && O.tops) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) { const e = O.tops.get(i * 8192 + j); if (e === undefined) continue; if (typeof e === 'number') { if (e <= ymax && e > h) h = e; } else for (let q = 0; q < e.length; q++) if (e[q] <= ymax && e[q] > h) h = e[q]; }
    const one = (s) => { const t = s[7]; if (s[5] > ymax || s[5] <= h || (t && (t.beast || t.who || t.leaf || (t.it && t.it.gone) || (!t.stairs && s[5] > ymax - 0.3)))) return; if (inside(s, x, z, r)) h = s[5]; };
    for (let i = Math.floor((x - r) / CASE); i <= Math.floor((x + r) / CASE); i++) for (let j = Math.floor((z - r) / CASE); j <= Math.floor((z + r) / CASE); j++) { const l = g.get(i * 4096 + j); if (l) for (let k = 0; k < l.length; k++) one(l[k]); } for (let k = 0; k < dyn.length; k++) one(dyn[k]); return h;
  };

  // ---- what moves: gathered afresh for every picture, only round the hero
  const A = {}, T_WHO = { v: 0, who: 1 }, T_METAL = { v: Infinity, cam: false }, T_OWN = { v: Infinity, cam: false, two: true, at: null }, T_TANK = { v: Infinity, tank: 1 }, T_LOG = { v: 6, m: 900 }, beasts = new Map(), tagOf = (h, o) => { let t = beasts.get(o); if (!t) beasts.set(o, (t = { beast: 1, herd: h, o, v: HEAVY.test(h.name) ? Infinity : 0, m: 300 })); return t; }; let cry = 0;
  const car = () => (roam.mode === 'auto' ? roam.auto : roam.mode === 'moto' ? roam.moto : roam.mode === 'tank' && roam.forces ? roam.forces.tank : null);
  function gather(X, Z, smashing) {
    dyn.length = 0; const L = life(); if (L) for (const h of L.herds) for (const o of h.list) { const p = h.f.stored[o.i]; if (!p || Math.hypot(p[0] - X, p[2] - Z) > 22) continue; const t = tagOf(h, o); for (const e of D.kinds[h.name] || []) dyn.push(place(e, p[0], p[1], p[2], p[3], 1, 1, t)); }
    if (smashing) return; const C = crowd(); if (C && C.still) for (const c of C.still()) if (Math.hypot(c.x - X, c.z - Z) < 12) dyn.push([c.x, c.z, null, 0.24, 0, c.y + (c.sit ? 1.2 : 1.7), -1, T_WHO]);
    if (roam.mode === 'pied' && world) { const time = (world._tGen || 0) + (world.tTrafic || 0); for (const e of world.pietons) { if (e.plat) continue; const s = e.s + e.vel * (time - e.t0); if (Math.abs(s - roam.sCourant) > 14) continue; world.road.at(s, A); const d = e.lat ? e.d0 + e.lat * (time - e.t0) : e.d, x = A.x + Math.cos(A.th) * d, z = A.z - Math.sin(A.th) * d; if (Math.hypot(x - X, z - Z) < 12) dyn.push([x, z, null, 0.24, 0, 1.7, -1, T_WHO]); } }
    const h = roam.gun && roam.gun.hel; if (h && roam.mode !== 'heli' && Math.hypot(h.x - X, h.z - Z) < 20) { const y = h.y - 0.4; for (const e of [[0, 0.2, 1.05, 2.5, 2.4, 0], [0, -4.6, 0.28, 2.6, 2.3, 0.9]]) dyn.push(place(e, h.x, y, h.z, h.th, 1, 1, T_METAL)); }
    const b = roam.mounts && roam.mounts.rx; if (b && b !== roam.moto && Math.hypot(b.x - X, b.z - Z) < 20) { T_OWN.at = b; dyn.push(place([0, 0, 0.22, 1.0, 1.0, 0], b.x, b.hy || 0, b.z, b.th, 1, 1, T_OWN)); }      // one's own bike, while another is ridden
    if (roam.keep) for (const o of roam.keep.boxes()) if (Math.hypot(o.x - X, o.z - Z) < 22) dyn.push(place([0, 0, o.hw, o.hl, o.top, 0], o.x, 0, o.z, o.th, 1, 1, T_METAL));
    const k = roam.forces && roam.forces.tank; if (k && roam.mode !== 'tank' && Math.hypot(k.x - X, k.z - Z) < 20) dyn.push(place([0, 0, 1.65, 3.2, 2.1, 0], k.x, 0, k.z, k.th, 1, 1, T_TANK));
    // what has been knocked over is still there: a felled tree, a pole, an overturned cart
    for (const b of brk.bodies) { if (b.rest < 1.2) continue; if (!b.box) b.box = lying(b); const s = b.box; if (s && Math.hypot(s[0] - X, s[1] - Z) < 24) dyn.push(s); }
  }
  function lying(b) {
    const m = b.p.spec.m; if (m < 40) return 0; const o = b.o.position; if (b.type === 'topple') { const l = b.L * (b.p.spec.elec ? 0.96 : 0.62), dx = -b.axis.z, dz = b.axis.x, r = b.p.spec.elec ? 0.16 : Math.max(0.22, (b.p.r || 0.4) * 0.8), up = Math.sin(Math.PI / 2 - b.lie) * l; return [o.x + dx * l / 2, o.z + dz * l / 2, Math.atan2(dx, dz), r, l / 2, b.p.y + r * 2 + up * 0.5, -1, { ...T_LOG, v: b.p.spec.elec ? 0 : 9 }]; }
    const q = b.o.quaternion, h = b.half, R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => { const ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z; return [ix * q.w - iw * q.x - iy * q.z + iz * q.y, iy * q.w - iw * q.y - iz * q.x + ix * q.z, iz * q.w - iw * q.z - ix * q.y + iy * q.x]; });
    const up = R.map((v, i) => [Math.abs(v[1]), i]).sort((a, c) => c[0] - a[0])[0][1], [i, j] = [0, 1, 2].filter((k) => k !== up), v = R[j]; return [o.x, o.z, Math.atan2(v[0], v[2]), h[i] * 0.86, h[j] * 0.86, b.ground + h[up] * 1.8, -1, { v: Math.min(4, b.p.spec.vMin), m, body: b }];
  }
  // a herd walks round what stands in its way, or turns back
  let look = 0; function ahead(dt) { const L = life(); if (!L || (look -= dt) > 0) return; look = 0.25; for (const h of L.herds) for (const o of h.list) { const p = h.f.stored[o.i]; if (!p || Math.hypot(p[0] - roam.j.x, p[2] - roam.j.z) > 60 || o.v < 0.1) continue; skip = tagOf(h, o); const c = Math.sin(p[3]), s = Math.cos(p[3]), far = HEAVY.test(h.name) ? 1.7 : 1, q = pushed(p[0] + c * far, p[2] + s * far, 0.3, 0, 0.35); skip = null; if (q.choc) { o.block = (o.block || 0) + 1; o.dodge = 3; if (o.block > 9) { o.block = 0; o.dir *= -1; o.dodge = 0; } } else o.block = 0; } }
  // the people of the road walk round it too: they are asked where they mean to go and shifted across the footpath
  let turn = 0; const shifted = new Map(); function strollers(dt) { if (!world) return; for (const e of world.pietons) if (e.d00 === undefined && !e.plat && !e.lat) { e.d00 = e.d; const m = shifted.get(e.k); if (m) { e.d += m[0]; e.way = m[1]; } } if (shifted.size > 400) shifted.clear(); turn = (turn + 1) % 3; const time = (world._tGen || 0) + (world.tTrafic || 0), P = world.pietons, B = {}; for (let i = turn; i < P.length; i += 3) { const e = P[i]; if (e.plat || e.lat || !e.vel || (e.y || 0) > 0.3) continue; const s = e.s + e.vel * (time - e.t0); if (Math.abs(((s - roam.sCourant) % MAP.L + MAP.L * 1.5) % MAP.L - MAP.L / 2) > 45) continue; if (e.d00 === undefined) continue; const go = Math.sign(e.vel), at = (o, d) => { world.road.at(s + go * o, B); const c = Math.cos(B.th), n = Math.sin(B.th), x = B.x + c * d, z = B.z - n * d, q = pushed(x, z, 0.3, 0, 0.35); return q.choc ? { lat: (q.x - x) * c - (q.z - z) * n } : null; };
      const q = at(0.2, e.d) || at(0.9, e.d) || at(1.6, e.d), st = dt * 3; if (q) { if (!e.way || Math.abs(q.lat) > 0.06) e.way = Math.abs(q.lat) > 0.06 ? Math.sign(q.lat) : e.seed > 0.5 ? 1 : -1; const w = e.d + e.way * 1.3 * st, a = Math.abs(w), [lo, hi] = MAP.band ? MAP.band(s, w) : ROW; if (a < lo || a > hi) e.way = -e.way; else e.d = w; } else if (Math.abs(e.d - e.d00) > 0.02) { const w = e.d + clamp(e.d00 - e.d, -0.9 * st, 0.9 * st); if (!at(0.2, w) && !at(0.9, w)) e.d = w; } else e.way = 0; if (e.d !== e.d00) shifted.set(e.k, [e.d - e.d00, e.way]); else shifted.delete(e.k); } }
  // a beast that is nudged goes; one that is hit by a car complains (it always wins)
  function startle(t, X, Z, loud) { const o = t.o || t.it; if (t.herd) { o.scare = 1.8; o.wait = 0; } if (cry <= 0) { cry = 1.4; say(t.herd ? t.herd.name : t.it.kind, o, loud); } }
  function shove(t, dx, dz) {      // goats and dogs are small: whatever comes pushes them aside, unhurt
    if (t.herd) { const p = t.herd.f.stored[t.o.i], o = t.o; const c = Math.cos(p[3]), s = Math.sin(p[3]), along = dx * s + dz * c, side = dx * c - dz * s; o.s += clamp(along, -0.5, 0.5) * o.dir; o.off += clamp(side * (o.e * o.dir > 0 ? -1 : 1), -0.4, 0.4); o.scare = 1.6; } else { const it = t.it; it.x += clamp(dx, -0.6, 0.6); it.z += clamp(dz, -0.6, 0.6); const q = O.pousser(it.x, it.z, 0.2, it.y); it.x = q.x; it.z = q.z; it.hop = 0.35; it.stored[0] = it.x; it.stored[2] = it.z; it.show(); shift(it); }
  }
  /* after the game has moved everybody. mode as in roam; in Smash the car is { x, z, th, v } and gets back how far it has to move */
  function step(dt) {
    ahead(dt); strollers(dt); cry -= dt; const j = roam.j, v = car(), X = v ? v.x : j.x, Z = v ? v.z : j.z; gather(X, Z, false);
    for (const [s, k] of hops) { k.t += dt * 3.2; const it = k.it; if (k.t >= 1 || it.gone) { hops.delete(s); it.stored[1] = it.y; if (!it.gone) it.show(); continue; } it.stored[1] = it.y + Math.sin(k.t * Math.PI) * 0.22; it.show(); }
    if (roam.mode === 'pied') {      // the hero: out of whatever has walked into him; light things go flying when he runs into them
      if (!roam.assis && !roam.grimpe && !roam.escalade) { const q = pushed(j.x, j.z, 0.28, j.y, 0.18, true); j.x = q.x; j.z = q.z; }
      if (me) { const t = me, run = j.v; if (t.it && !t.it.gone && t.m <= 14 && run > 4.2) brk.nudge(t.it, Math.sin(j.th), Math.cos(j.th), run); else if (t.body && t.m < 90 && run > 4.2) brk.wake(t.body, Math.sin(j.th) * run * 0.5, Math.cos(j.th) * run * 0.5); else if (t.beast && run > 0.6) { if (t.herd && !HEAVY.test(t.herd.name)) t.o.scare = 1.2; if (run > 2.5) startle(t, X, Z, 0); } }
    } else if (v) { const sp = Math.abs(v.v); if (sp > 0.5) run(v.x, v.z, v.th, sp, roam.mode === 'tank' ? 3.2 : roam.mode === 'moto' ? 1 : 2.2, roam.mode === 'tank' ? 1.7 : roam.mode === 'moto' ? 0.35 : 0.9); if (hitBy && hitBy.beast) startle(hitBy, X, Z, 1); const C = crowd(); if (sp > 4 && C && C.startle) C.startle(X, Z, 7 + sp * 0.35); }
    me = hitBy = null;
  }
  function run(x, z, th, sp, hl, hw) {      // the vehicle's own box against the small ones, and what lies about
    const c = Math.cos(th), s = Math.sin(th), test = (X, Z, r) => { const dx = X - x, dz = Z - z, u = dx * c - dz * s, w = dx * s + dz * c; if (Math.abs(w) > hl + r || Math.abs(u) > hw + r) return null; const pu = hw + r - Math.abs(u), pw = hl + r - Math.abs(w); return pu < pw ? [pu * Math.sign(u || 1) * c, -pu * Math.sign(u || 1) * s] : [pw * Math.sign(w || 1) * s, pw * Math.sign(w || 1) * c]; };
    const L = life(); if (L) for (const h of L.herds) if (!HEAVY.test(h.name)) for (const o of h.list) { const p = h.f.stored[o.i], q = p && test(p[0], p[2], 0.3); if (q) { shove(tagOf(h, o), q[0], q[1]); startle(tagOf(h, o), x, z, 0); } }
    for (const [it, S] of own) if (S[0][7].beast && !S[0][7].v && Math.abs(it.x - x) < 5 && Math.abs(it.z - z) < 5) { const q = test(it.x, it.z, 0.3); if (q) { shove(S[0][7], q[0], q[1]); hops.set(it, { it, t: 0 }); startle(S[0][7], x, z, 0); } }
    for (const b of brk.bodies) if (b.type === 'tumble' && b.t > 0.5) { const o = b.o.position; if (o.y > 2 || !test(o.x, o.z, Math.min(0.9, Math.max(b.half[0], b.half[2]) * 0.7))) continue; const heavy = b.p.spec.m >= 40 && sp < Math.min(4, b.p.spec.vMin); if (!heavy) brk.wake(b, s * sp, c * sp); }
  }
  // Smash: the car runs on the road's own rails; only what the game there does not know about is asked: cattle, and heavy things met at a crawl
  function smash(x, z, th, v, dt) {
    ahead(dt); strollers(dt); cry -= dt; gather(x, z, true); hold = Math.abs(v); let X = x, Z = z, hit = 0; for (const o of [1.45, 0, -1.45]) { const px = X + Math.sin(th) * o, pz = Z + Math.cos(th) * o, q = pushed(px, pz, 0.88, 0, 0.35, true); if (q.choc) { X += q.x - px; Z += q.z - pz; hit = Math.max(hit, Math.abs(Math.sin(th) * q.nx + Math.cos(th) * q.nz)); } } hold = null; if (Math.abs(v) > 0.5) run(X, Z, th, Math.abs(v), 2.2, 0.9); const t = hitBy; me = hitBy = null; if (t && t.beast) startle(t, x, z, 1); return X === x && Z === z ? null : { dx: X - x, dz: Z - z, head: hit, beast: t && t.beast };
  }
  // how deep somebody stands in a bush or the hedge on the divider: 0 beside it, 1 in the middle of it
  function leaves(x, z, y = 0) { let k = 0; const l = g.get(Math.floor(x / CASE) * 4096 + Math.floor(z / CASE)); if (l) for (const s of l) if (s[7] && s[7].leaf && s[5] > y + 0.3) k = Math.max(k, 1 - Math.hypot(x - s[0], z - s[1]) / (s[3] + 0.32)); return Math.min(1, k * 1.8); }
  const fix = (boxes, x, y, z, yaw, tag) => { for (const e of boxes) put(place(e, x, y, z, yaw, 1, 1, tag)); };      // something built for good (the petrol pump); with a tag it can be taken away again
  return { fix, build, join, leave, heap, unheap, furnish, strip, shift, step, smash, gather, dyn, own, pushed, leaves };
}
