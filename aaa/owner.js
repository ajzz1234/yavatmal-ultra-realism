// What belongs to the hero: money, vehicles, colours, shirts. Kept on the device between visits. A call, and the mechanic brings one's own cycle, RX100, Bullet, car
// or rickshaw to where one stands. Everything of the game that has wheels can be bought, painted and tuned.
import { THREE } from './core.js';
const { sin, cos, PI, hypot, abs, sign } = Math, wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2));
//  id: name, one line about it, price (0: has always been the hero's), kind of two-wheeler or model of the car
export const WHEELS = [
  { id: 'rx', name: 'RX100', text: 'Two-stroke, light, quick off the line', price: 0, two: true, top: 90 }, { id: 'bullet', name: 'Bullet', text: 'Heavy single, thumps past everything', price: 0, two: true, kind: 'bullet', top: 112 }, { id: 'cycle', name: 'Roadster cycle', text: 'Needs no petrol', price: 0, two: true, kind: 'cycle', top: 40, legs: true },
  { id: 'suv', name: 'SUV', text: 'Big, white, seven seats', price: 0, key: 'suv', top: 130 }, { id: 'erick', name: 'E-rickshaw', text: 'Slow and silent. Carries passengers', price: 0, key: 'erick', top: 32 },
  { id: 'scooter', name: 'Scooter', text: 'Easy in the traffic', price: 6000, two: true, kind: 'scooter', top: 72 }, { id: 'moped', name: 'Moped', text: 'Pedals, tank and carrier', price: 3500, two: true, kind: 'moped', top: 54 }, { id: 'pedicab', name: 'Cycle rickshaw', text: 'Three wheels and strong legs', price: 4000, two: true, kind: 'pedicab', top: 26, legs: true },
  { id: 'auto', name: 'Auto-rickshaw', text: 'Earns fares all day', price: 15000, key: 'auto', top: 61 }, { id: 'car', name: 'Hatchback', text: 'Small and handy', price: 24000, key: 'car', top: 130 }, { id: 'taxi', name: 'Taxi', text: 'Better fares than the auto', price: 28000, key: 'taxi', top: 130 }, { id: 'sedan', name: 'Sedan', text: 'Long, low and fast', price: 38000, key: 'sedan', top: 140 },
  { id: 'tractor', name: 'Tractor', text: 'Goes through anything, slowly', price: 30000, key: 'tractor', top: 34 }, { id: 'lorry', name: 'Painted lorry', text: 'Horn OK please', price: 65000, key: 'lorry', top: 76 },
];
export const PAINTS = [['Maroon', 0x7d0f12], ['Black', 0x101114], ['Blue', 0x123f8f], ['Green', 0x0f5130], ['Silver', 0xa3a8ad], ['Orange', 0xcf5310], ['White', 0xeeece6], ['Yellow', 0xdda214]], SHIRTS = [['Red', null], ['Blue', 0x14509e], ['Green', 0x12703a], ['Black', 0x17181b], ['Orange', 0xd9630f], ['Purple', 0x5a2387], ['Teal', 0x0c7a80], ['Mustard', 0xc9930e]];
export const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

export function createOwner({ game, store }) {
  const roam = game.roam, world = game.world, mounts = roam.mounts, crash = game.crash, brk = game.brk, st = () => game.street, tools = () => st() && st().tools, T = {}, mine = {}, G = (id) => WHEELS.find((w) => w.id === id);
  const S = Object.assign({ cash: 0, have: [], paint: {}, tune: {}, bike: 'rx', shirt: 0, shirts: [0], bag: {}, tea: {}, arms: [] }, (() => { try { return JSON.parse(store.get('own', '{}')) || {}; } catch (e) { return {}; } })()), has = (id) => { const w = G(id); return !!w && (!w.price || S.have.includes(id)); };
  let kept = '', keptT = 0; const save = () => { S.cash = Math.round(roam.argent); S.arms = [...roam.weapons.owned].filter((a) => a !== 'fist'); const s = JSON.stringify(S); if (s !== kept) { kept = s; store.set('own', s); } };
  const hue = (i) => new THREE.Color(PAINTS[i % PAINTS.length][1]), note = (a, b = '') => tools() && tools().hint(a, b, 4), sound = (n, o) => game.hearing.play(n, o), pay = (n) => { if (roam.argent < n) { sound('ui_no', { gain: 0.6 }); return false; } if (n) { roam.argent -= n; sound('ui_cash', { gain: 0.6 }); } return true; };
  const dress = () => { const c = roam.boss && !S.shirt ? 0x17181b : SHIRTS[S.shirt] && SHIRTS[S.shirt][1]; roam.shirt = c === null || c === undefined ? null : new THREE.Color(c); };

  // ---- a free place near the hero: the edge of the road first, else round about on the open ground
  const at = (s, d) => { world.road.at(s, T); return [T.x + cos(T.th) * d, T.z - sin(T.th) * d, T.th]; };
  function clear(x, z, th, len, r) {
    for (let k = -1; k <= 1; k += len > 2 ? 0.5 : 1) if (roam.obst.pousser(x + sin(th) * len * k, z + cos(th) * len * k, r, 0, 0.35).choc) return false; const R = len + 1.3, near = (o, q = R) => hypot(o.x - x, o.z - z) < q; if (near(roam.j, len > 2 ? 2.5 : 1.35)) return false; if (brk.near(x, z, R).some((p) => p.kind !== 'bump' && !p.gone && near(p, (p.r || 0.5) + (len > 2 ? 1.5 : 0.7)))) return false; if (roam.pnj.some((p) => near(p, len > 2 ? 1.7 : 0.8))) return false;
    for (const v of [mounts.rx, roam.moto]) if (v && near(v, len > 2 ? 2.4 : 1.3)) return false; const p = roam.gun.proche(x, z, roam.indice), s = roam.recaler(p.s); return !(roam.garees || []).some((k) => !k._crushed && abs(k.s - s) < len + 2.6 && abs(k.d - p.d) < 2.1) && !world.traffic.some((c) => abs(c.s - s) < len + 5 + (c.cur || 0) && abs(c.d - p.d) < 2.3);
  }
  // right beside the hero, its side towards them, so near that one step leads to the door
  function beside(len) { const j = roam.j, yaw = roam.cam.yaw; for (const R of [2.95, 3.25]) for (const a of [1.35, -1.35, 1.75, -1.75]) { const x = j.x + sin(yaw + a) * R, z = j.z + cos(yaw + a) * R; if (clear(x, z, yaw, len, 1.05)) return { x, z, th: wrap(yaw) }; } return place(false); }
  function place(two) {
    const j = roam.j, q = roam.gun.proche(j.x, j.z, roam.indice), s0 = roam.recaler(q.s), len = two ? 1.0 : 2.3, r = two ? 0.42 : 0.98, yaw = roam.cam.yaw; if (abs(q.d) < 14.5) {
      const e = q.d >= 0 ? 1 : -1, f = cos(wrap(yaw - at(s0, 0)[2])) >= 0 ? 1 : -1; for (const ds of two ? [2.6, 3.6, 4.8, 6.2, -3, -4.5, 8, -6.5, 10, 13] : [5, 6.5, 8.5, -5.5, 11, -8, 14, -11, 18, 22]) for (const d of two ? [6.75, 5.6, 4.2] : [5.5, 4.4, 2.6]) { const [x, z, th] = at(s0 + ds * f, d * e), h = e > 0 ? th : th + PI; if (clear(x, z, h, len, r)) return { x, z, th: wrap(h) }; }
    }
    for (const R of two ? [2.4, 3.2, 4.4] : [4.2, 5.4, 7.2, 9]) for (const a of [0.45, -0.45, 0.9, -0.9, 1.5, -1.5, 2.2, -2.2, PI]) { const x = j.x + sin(yaw + a) * R, z = j.z + cos(yaw + a) * R; for (const h of [yaw + 0.5, yaw - 0.9, yaw + PI / 2]) if (clear(x, z, h, len, r)) return { x, z, th: wrap(h) }; }
    return null;
  }
  // which of the town's parked machines is the hero's: one from far away, and always the same one
  function own(w) { let p = mine[w.id]; if (p && (!p.gone || (roam.moto && roam.moto.it === p))) return p; const j = roam.j, L = brk.items().filter((q) => q.kind === w.kind && q.f && !q.gone && !q.lying && !Object.values(mine).includes(q)); p = L.sort((a, b) => hypot(b.x - j.x, b.z - j.z) - hypot(a.x - j.x, a.z - j.z))[0]; if (p) mine[w.id] = p; return p; }
  const lookOf = (w) => { const L = roam.aspectDe({ _kind: w.key, _g: 'moderne', paint: 1, shape: 0, s: 0, d: 0 }) || {}; return { ...L, glbKey: w.key, own: w.id, paint: hue(S.paint[w.id] ?? (w.key === 'suv' ? 6 : 4)), max: L.max ? L.max * (S.tune[w.id] ? 1.18 : 1) : undefined }; };
  function put(w, q) {
    if (w.id === 'rx') { const m = mounts.rx; if (!m) return null; Object.assign(m, { x: q.x, z: q.z, th: q.th, v: 0, hy: 0, hvy: 0, tombee: false, wrecked: false, hp: 100, penche: 0.10, stand: 1, steer: 0.4, lat: 0, rear: 0, skin: null, ink: S.paint.rx === undefined ? null : hue(S.paint.rx), fy: undefined, tuned: !!S.tune.rx }); return m; }
    if (w.two) { const p = own(w); if (!p) return null; if (S.paint[w.id] !== undefined && p.f.dye) p.f.dye(p.i, hue(S.paint[w.id])); mounts.bring(p, q.x, q.z, q.th); return p; }
    Object.assign(roam.auto, { x: q.x, z: q.z, th: q.th, v: 0, hy: 0, hvy: 0, lat: 0, braquage: 0, wrecked: false, fares: false, look: lookOf(w), crashBody: crash.mkHeroBody(), fy: undefined, tuned: !!S.tune[w.id] }); return roam.auto;
  }
  const stand = (q, look) => { Object.assign(roam.auto, { x: q.x, z: q.z, th: q.th, v: 0, hy: 0, hvy: 0, lat: 0, braquage: 0, wrecked: false, fares: false, look, crashBody: crash.mkHeroBody(), fy: undefined, tuned: false }); return roam.auto; };      // any vehicle at all (the cheats)
  let calls = 0; function call(id) {
    const w = G(id), j = roam.j; if (!w || !has(id) || roam.message) return false; if (['heli', 'tank'].includes(roam.mode) || (roam.mode === 'pied' && (j.y || 0) > 1.3)) { note('Come down to the street first'); return false; } if (roam.board.on) return false;
    if (roam.mode !== 'pied') { const v = roam.mode === 'moto' ? roam.moto : roam.auto; if (abs(v.v) > 2.5) { note('Stop first, then call'); return false; } if (idOf(v) === id) { note(`You are on it`); return false; } mounts.passes.getOff(true); }
    const q = place(w.two); if (!q) { note('No room here', 'Try a few steps away'); return false; } const was = w.two && w.id !== 'rx' ? own(w) : null; if (was && roam.moto.it === was && roam.mode === 'moto') return false; if (!put(w, q)) { note('None to be had today'); return false; } if (w.two && !w.legs) S.bike = id; save(); arrive(w, q); return true;
  }
  // it did not fall from the sky: somebody stands there with the key, says so and walks off
  function arrive(w, q) {
    sound(w.legs ? 'click' : w.id === 'bullet' ? 'start_thump' : w.two ? 'start_bike' : 'start_car', { x: q.x, y: 0.7, z: q.z, gain: w.legs ? 1.4 : 0.9, ref: 7 }); for (let i = 0; i < 7; i++) game.skids.smoke(q.x + (Math.random() - 0.5) * 1.4, 0.15, q.z + (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.6, 0.4, (Math.random() - 0.5) * 1.6, 0.35, 2.6, 1.3, [0.80, 0.68, 0.54, 0.34]);
    const t = tools(), n = ++calls; if (!t) return; const j = roam.j, e = wrap(Math.atan2(j.x - q.x, j.z - q.z) - q.th), side = sin(e) >= 0 ? 1 : -1, R = w.two ? 0.95 : 1.65, px = q.x + cos(q.th) * R * -side, pz = q.z - sin(q.th) * R * -side, k = roam.obst.pousser(px, pz, 0.3, 0, 0.35), who = t.mk(['civil4', 'civil2', 'civil6'][n % 3], k.x, mounts.floor(k.x, k.z), k.z, Math.atan2(j.x - k.x, j.z - k.z), { clip: 'wave' }); t.tell(who, w.two ? ['Gaadi ready, bhau!', 'Tank full, bhau.', 'Chain tight, brakes checked.'][n % 3] : ['Here are the keys, bhau!', 'Washed and fuelled.', 'She starts at once now.'][n % 3], 3);
    setTimeout(() => { if (who.sc && !who.gone) { t.release(who, false); who.th = wrap(q.th + (side > 0 ? 1 : -1) * 2.0); } }, 3600); note(w.name, 'Brought to you');
  }
  // whose is it, whatever the hero sits in
  function idOf(v) { if (!v) return null; if (v === roam.auto) return v.look ? v.look.own || null : 'suv'; if (v.it) { for (const k in mine) if (mine[k] === v.it) return k; return null; } return v.skin ? null : 'rx'; }
  function buy(id) { const w = G(id); if (!w || has(id) || !pay(w.price)) return false; S.have.push(id); save(); return true; }
  // colour and engine of the vehicle the hero is in or stands beside
  function paint(v, i) { const id = idOf(v), c = hue(i); if (id) S.paint[id] = i; if (v === roam.auto) { if (!v.look) v.look = lookOf(G('suv')); v.look.paint = c; } else { v.ink = c; if (v.it && v.it.f.dye) v.it.f.dye(v.it.i, c); } save(); }
  const canPaint = (v) => (v === roam.auto ? /^(suv|car|sedan|taxi)$/.test((v.look && v.look.glbKey) || 'suv') : !!v && !(v.kind && G(v.kind) && G(v.kind).legs));
  function tune(v) { const id = idOf(v); if (!id || S.tune[id]) return false; S.tune[id] = 1; v.tuned = true; if (v === roam.auto && v.look && v.look.max) v.look.max *= 1.18; save(); return true; }

  // ---- the original's own ways to a vehicle, told whose it is
  const enter = roam.entrer.bind(roam); let first = true; roam.entrer = async (v = null, ...a) => {
    if (v === 'moto' && S.bike !== 'rx' && has(S.bike) && roam.actif && roam.mode !== 'moto') { const w = G(S.bike), j = roam.j; await enter(null, ...a); if (roam.mode !== 'pied') mounts.passes.getOff(true); const p = own(w); if (p && roam.mode === 'pied') { put(w, { x: j.x, z: j.z, th: roam.cam.yaw }); mounts.take(p); return; } }
    if (v === 'moto' && mounts.rx) { mounts.rx.skin = null; mounts.rx.ink = S.paint.rx === undefined ? null : hue(S.paint.rx); }
    const r = await enter(v, ...a); if (first && roam.j) { first = false; roam.argent = Math.max(roam.argent, S.cash); for (const id of S.arms) roam.weapons.owned.add(id); dress(); if (S.paint.rx !== undefined && roam.moto) roam.moto.ink = hue(S.paint.rx); if (S.paint.suv !== undefined) roam.auto.look = lookOf(G('suv')); } return r;
  };
  { const steal = roam.voler.bind(roam); roam.voler = (h) => { const m = roam.moto; steal(h); if (h.p && roam.moto !== m) { const id = idOf(roam.moto); roam.moto.tuned = !!(id && S.tune[id]); } else if (!h.p && h.asp && h.asp.genre !== 'moto') roam.auto.tuned = false; }; }
  { const run = roam.pasVehicule.bind(roam); roam.pasVehicule = (dt, e, v) => { const v0 = v.v; run(dt, e, v); if (v.tuned && e.av > 0.1 && v.v > v0 && v0 > 0) v.v += (v.v - v0) * 0.4; }; }
  dress(); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  return { S, has, call, buy, paint, canPaint, tune, idOf, pay, save, note, sound, dress, put, stand, place, beside, G, hue, get mine() { return mine; }, step(dt) { if ((keptT += dt) > 6) { keptT = 0; if (roam.j) save(); } }, get vehicle() { return roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : null; } };
}
