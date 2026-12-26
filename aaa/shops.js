// The shops of the town are open: whoever stops before a door can go in. What there is depends on the board over it (blender/shops.py reads them): food, medicine, shirts,
// a garage for paint and engines, tea shops that can be bought and earn money, jewellers and savings banks that can be robbed. Also the bag and the hero's own room.
import { THREE, asset, json } from './core.js';
import { SHIRTS, PAINTS, WHEELS, rupees } from './owner.js';
import { FREE } from './places.js';
const { sin, cos, hypot, abs, min } = Math;
export const GOODS = {
  water: { name: 'Water', text: '+30 health', price: 20, heal: 30 }, biscuits: { name: 'Biscuits', text: '+25 health', price: 10, heal: 25 }, samosa: { name: 'Samosa', text: '+60 health', price: 20, heal: 60 }, sweets: { name: 'Pedha', text: '+45 health, nitro full', price: 40, heal: 45, nos: true }, fruit: { name: 'Oranges', text: '+40 health', price: 30, heal: 40 },
  medicine: { name: 'Medicine', text: 'Health full at once', price: 180, heal: 999 }, petals: { name: 'Marigold petals', text: 'Five handfuls to throw', price: 30, n: 5, throw: true }, gulal: { name: 'Colour smoke', text: 'Three clouds of gulal', price: 60, n: 3, throw: true }, rocket: { name: 'Diwali rocket', text: 'Three rockets. Best at night', price: 90, n: 3, throw: true },
};
const between = (k, a, b) => k >= a && k <= b, trade = (k) => (k < 8 ? 'kirana' : between(k, 8, 11) || k === 13 ? 'medical' : between(k, 16, 22) ? 'cloth' : k === 33 ? 'tea' : between(k, 32, 39) ? 'food' : k === 45 || k === 41 ? 'garage' : k === 46 ? 'cycles' : between(k, 48, 53) ? 'sweets' : k === 54 ? 'fruit' : k === 55 ? 'gold' : k === 62 ? 'bank' : null);
const SHELF = { kirana: ['water', 'biscuits', 'petals', 'gulal', 'rocket'], medical: ['medicine', 'water'], food: ['samosa', 'water'], tea: ['samosa', 'biscuits'], sweets: ['sweets', 'water'], fruit: ['fruit', 'petals'] }, WORD = { kirana: 'Provisions', medical: 'Medical store', cloth: 'Shirts', tea: 'Tea shop', food: 'Hot food', garage: 'Spares and garage', cycles: 'Cycle shop', sweets: 'Sweets', fruit: 'Fruit', gold: 'Jeweller', bank: 'Savings society' };
const TEA = 12000, HOUR = 90;      // what a tea shop costs, and what it brings in a minute

export async function createShops({ game, owner, scene, openDeal, sleep, bed, busy }) {
  const D = await json(asset('world/shops.json')), roam = game.roam, S = owner.S, street = game.street, t = street.tools, L = D.at.map(([k, x, z, a], i) => ({ i, k, x: x + sin(a) * 1.0, z: z + cos(a) * 1.0, a, trade: trade(k), name: D.names[k] })).filter((s) => s.trade), cell = new Map(), key = (x, z) => Math.floor(x / 24) + ',' + Math.floor(z / 24); for (const s of L) { const k = key(s.x, s.z); (cell.get(k) || cell.set(k, []).get(k)).push(s); }
  let time = 0, slow = 0, used = null, usedT = 0, rob = null, hot = 0, hotWas = 0; const shut = new Map();
  function nearest(x, z, R, only) { let b = null, bd = R; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of cell.get(key(x + i * 24, z + j * 24)) || []) { if (only && !only(s)) continue; const d = hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; }
  // the closest of a trade, for the map
  const find = (tr, x = street.my.x, z = street.my.z) => { let b = null, bd = 1e9; for (const s of L) if (s.trade === tr) { const d = hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; };

  // ---- the bag
  const give = (id, n = 1) => { S.bag[id] = (S.bag[id] || 0) + n * (GOODS[id].n || 1); owner.save(); };
  function use(id) {
    const g = GOODS[id], j = roam.j; if (!g || !(S.bag[id] > 0) || roam.message) return false; const foot = roam.mode === 'pied'; if (g.throw) { if (used === id && usedT < 0.45) return false; if (!foot && id === 'rocket') { owner.note('Get off first'); return false; } fest(id); } else { if (foot && (street.hero.eat || roam.board.on)) return false; if (foot) { street.hero.eat = { kind: 'snack:' + id, t: 0, fed: true }; j.act = {}; } setTimeout(() => { j.pv = min(j.maxPv || 250, j.pv + g.heal); if (g.nos) roam.nos = 100; }, foot ? 900 : 300); owner.note(g.name, g.text); t.play('chew', { gain: 0.22, bus: 'face' }); }
    S.bag[id]--; if (S.bag[id] <= 0) delete S.bag[id]; used = id; usedT = 0; owner.save(); return true;
  }
  let fest = () => {};

  // ---- what lies on the counter: rows for the panel (more.js draws it)
  const row = (name, text, price, label, fn, o = {}) => ({ name, text, price, label, fn, ...o }), buyRow = (id) => { const g = GOODS[id]; return row(g.name, g.text, g.price, 'Buy', () => { if (!owner.pay(g.price)) return false; give(id); return true; }, { have: S.bag[id] || 0 }); };
  function deal(s) {
    const v = owner.vehicle, R = []; if (SHELF[s.trade]) for (const id of SHELF[s.trade]) R.push(buyRow(id));
    if (s.trade === 'tea') { const T = S.tea[s.i]; R.unshift(row('Cutting chai', '+25 health', 10, 'Drink', () => { if (!owner.pay(10)) return false; roam.j.pv = min(roam.j.maxPv || 250, roam.j.pv + 25); return true; })); R.push(T ? row('Your tea shop', `Earns ${rupees(HOUR)} a minute. In the till: ${rupees(till(s))}`, 0, 'Collect', () => { const n = till(s); if (!n) return false; roam.argent += n; T.t = Date.now(); T.n = 0; owner.save(); t.play('ui_cash', { gain: 0.6 }); return true; }, { off: till(s) < 1 }) : row('Buy this tea shop', `It earns ${rupees(HOUR)} a minute, also while you are away`, TEA, 'Buy', () => { if (!owner.pay(TEA)) return false; S.tea[s.i] = { t: Date.now(), n: 0 }; owner.save(); return true; })); }
    if (s.trade === 'cloth') SHIRTS.forEach(([n, c], i) => { const mine = S.shirts.includes(i); R.push(row(`${n} shirt`, i === S.shirt ? 'You wear it' : 'The police look for the old one', mine ? 0 : 350, i === S.shirt ? 'Worn' : mine ? 'Wear' : 'Buy', () => { if (!mine && !owner.pay(350)) return false; if (!mine) S.shirts.push(i); S.shirt = i; owner.dress(); disguise('shirt'); owner.save(); return true; }, { off: i === S.shirt, swatch: c === null ? 0xa11116 : c })); });
    if (s.trade === 'garage' || s.trade === 'cycles') {
      if (v && s.trade === 'garage') { const id = owner.idOf(v), hp = Math.round(v === roam.auto ? (v.crashBody ? v.crashBody.hp ?? 100 : 100) : v.hp ?? 100); if (hp < 100) R.push(row('Repair', `Condition ${hp}%`, 150, 'Repair', () => { if (!owner.pay(150)) return false; mend(v); return true; })); if (id && !S.tune[id] && !owner.G(id).legs) R.push(row('Tune the engine', 'Pulls harder, runs faster. For good', 4000, 'Tune', () => { if (!owner.pay(4000)) return false; owner.tune(v); return true; })); if (owner.canPaint(v)) PAINTS.forEach(([n, c], i) => R.push(row(n, 'Fresh paint', 300, 'Paint', () => { if (!owner.pay(300)) return false; owner.paint(v, i); disguise('paint'); return true; }, { swatch: c }))); }
      for (const w of WHEELS) if (!owner.has(w.id) && (s.trade === 'cycles' ? w.two : true)) R.push(row(w.name, w.text, w.price, 'Buy', () => { if (!owner.buy(w.id)) return false; setTimeout(() => owner.call(w.id), 250); return 'close'; }, { pic: w.id }));
    }
    if (s.trade === 'gold') R.push(row('Gold chain', 'The whole chowk will notice. +300 name', 5000, 'Buy', () => { if (!owner.pay(5000)) return false; if (window.__style) window.__style.score('Gold chain', 300); return true; }));
    return { title: s.name, sub: WORD[s.trade], rows: R };
  }
  const till = (s) => { const T = S.tea[s.i]; return T ? Math.floor(min(HOUR * 60 * 8, (Date.now() - T.t) / 60000 * HOUR)) : 0; };      // (eight hours at most)
  function mend(v) { if (v === roam.auto) { v.crashBody = game.crash.mkHeroBody(); v.wrecked = false; } else { v.hp = 100; v.wrecked = false; } roam.nos = 100; }
  // they look for a red shirt on a maroon bike: whoever changes that out of their sight is nobody
  let seen = () => false; function disguise(what) { if (roam.recherche >= 0.5 && !seen()) { roam.recherche = 0; roam.delit = 99; owner.note(what === 'shirt' ? 'Nobody knows you in this shirt' : 'Nobody knows this colour', 'The police have lost you'); } }

  // ---- hands up
  const armed = () => roam.bat || ['knife', 'gun', 'rpg'].includes(roam.weapons.active);
  function holdUp(s) {
    if (rob || busy()) return; shut.set(s.i, time + 600); rob = { s, t: 0, sum: 0 }; roam.crime(3); t.play('whistle', { x: s.x, y: 2, z: s.z, gain: 0.7, ref: 9 }); t.play('cri', { x: s.x, y: 1.6, z: s.z, gain: 0.6 }); t.panic(s.x, s.z, 14); for (const n of roam.pnj) if (n.type === 'civil' && n.etat === 'flane' && hypot(n.x - s.x, n.z - s.z) < 13) { n.etat = 'fuit'; n.t = 0; }
  }
  function robbing(dt) {
    if (hot) { if (roam.message) { owner.note(`${rupees(hot)} lost`, 'They took the bag'); hot = 0; game.ui.task(null); } else if (roam.recherche < 0.5) { roam.argent += hot; game.ui.big('सुटलो!', `Got away with ${rupees(hot)}`, true); if (window.__style) window.__style.score('Clean getaway', 250); hot = 0; game.ui.task(null); owner.save(); } else if (!busy()) { hotWas += dt; game.ui.task('Lose the police', `${rupees(hot)} in the bag`, 0); } }
    if (!rob) return; const r = rob, j = roam.j, near = roam.mode === 'pied' && hypot(j.x - r.s.x, j.z - r.s.z) < 3.4 && !roam.message; roam.pointing = near && r.t < 8; if (roam.pointing) { if (!(roam.gait && roam.gait.moving)) j.th = r.s.a + Math.PI; r.t += dt; const was = r.sum; r.sum += (r.s.trade === 'gold' ? 1500 : 1100) * dt; if (Math.floor(was / 500) !== Math.floor(r.sum / 500)) t.play(r.s.trade === 'gold' ? 'glass' : 'ui_cash', { x: r.s.x, y: 1.2, z: r.s.z, gain: 0.45 }); game.ui.task('Fill the bag', rupees(r.sum), 8 - r.t); return; }
    rob = null; game.ui.task(null); if (roam.message || r.sum < 100) return; hot += Math.round(r.sum / 50) * 50; owner.note(`${rupees(hot)} in the bag`, 'It is yours once the police have lost you'); hotWas = 0;
  }

  // ---- one's own room, two steps from the maidan: a light over the footpath shows where
  const HOME = pickHome(); function pickHome() { let b = null, bd = 1e9; for (const f of FREE) { const o = {}; t.at(abs(f), 9.9 * Math.sign(f), o); const d = hypot(o.x + 45, o.z + 40) + (nearest(o.x, o.z, 4) ? 40 : 0); if (d < bd) { bd = d; b = { x: o.x, z: o.z }; } } return b; }
  const ring = new THREE.Group(); { const m = new THREE.MeshBasicNodeMaterial({ color: 0x8fe3ff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false }), a = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 48), m); a.rotation.x = -Math.PI / 2; a.position.y = 0.03; const sh = new THREE.Shape([[-0.24, -0.2], [-0.24, 0.06], [-0.34, 0.06], [0, 0.36], [0.34, 0.06], [0.24, 0.06], [0.24, -0.2], [0.07, -0.2], [0.07, 0.02], [-0.07, 0.02], [-0.07, -0.2]].map((p) => new THREE.Vector2(...p))), h = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), m); h.position.y = 2.35; ring.add(a, h); ring.position.set(HOME.x, 0.17, HOME.z); ring.visible = false; ring.name = 'home'; for (const o of [a, h]) { o.castShadow = o.receiveShadow = false; } scene.add(ring); ring.house = h; }

  return {
    L, find, deal, use, give, GOODS, HOME, get bag() { return S.bag; }, get last() { return used && S.bag[used] ? used : null; }, set fest(f) { fest = f; }, set seen(f) { seen = f; }, holdUp, get robbing() { return rob; }, get hot() { return hot; }, till, disguise,
    get marks() { return [{ x: HOME.x, z: HOME.z, k: 'home' }, ...['garage', 'cloth', 'medical', 'gold'].map((k) => { const s = find(k); return s && { x: s.x, z: s.z, k }; }), ...Object.keys(S.tea).map((i) => { const s = L.find((q) => q.i === +i); return s && { x: s.x, z: s.z, k: 'tea' }; })].filter(Boolean); },
    stop() { ring.visible = false; roam.pointing = false; rob = null; hot = 0; },
    step(dt) {
      time += dt; usedT += dt; robbing(dt); const j = roam.j, my = street.my, foot = roam.mode === 'pied', a = street.acts; ring.visible = hypot(HOME.x - my.x, HOME.z - my.z) < 90; if (ring.visible) { ring.house.rotation.y = time * 1.1; ring.house.position.y = 2.35 + sin(time * 2) * 0.05; } if (roam.message || !j) { slow = 0; return; }
      slow = abs(my.v) < 1.3 ? slow + dt : 0; if (roam.board.on) return; const last = used && S.bag[used] && GOODS[used].throw && usedT < 14 ? used : null; if (last) a.ask({ rank: 0.5, title: `${GOODS[last].name} ×${S.bag[last]}`, opts: [{ key: 'L', label: last === 'rocket' ? 'Light another' : 'Throw again', off: usedT < 0.5, fn: () => use(last) }] }); if (slow < 0.35) return;
      if (foot && (j.y || 0) < 1 && hypot(HOME.x - j.x, HOME.z - j.z) < 1.5) { const no = roam.recherche >= 1; a.ask({ rank: 6, title: 'Your room', sub: no ? 'Lose the police first' : '', opts: [{ key: 'E', label: bed(), off: no, fn: sleep }, { key: 'Y', label: 'Another shirt', off: S.shirts.length < 2, fn: () => { S.shirt = S.shirts[(S.shirts.indexOf(S.shirt) + 1) % S.shirts.length]; owner.dress(); disguise('shirt'); owner.save(); } }] }); return; }
      if (foot && (j.y || 0) < 1) { const s = nearest(j.x, j.z, 2.1); if (!s) return; const o = []; if (s.trade !== 'bank') o.push({ key: 'E', label: { tea: 'Tea', garage: 'Look in', gold: 'Look in' }[s.trade] || 'Shop', off: !!rob, fn: () => openDeal(() => deal(s)) }); if (s.trade === 'tea' && till(s) > 0) o.push({ key: 'Y', label: 'Collect', price: rupees(till(s)), fn: () => { const n = till(s); roam.argent += n; S.tea[s.i].t = Date.now(); owner.save(); t.play('ui_cash', { gain: 0.6 }); } }); if (s.trade === 'gold' || s.trade === 'bank') { const no = shut.get(s.i) > time, arm = armed(); o.push({ key: 'Y', label: no ? 'Shut after the robbery' : arm ? 'Hold up' : 'Hold up: needs a weapon', off: no || !arm || !!rob || !!hot, fn: () => holdUp(s) }); } if (o.length && !rob) a.ask({ rank: 2, title: s.name, sub: WORD[s.trade], opts: o }); return; }
      if ((roam.mode === 'moto' || roam.mode === 'auto') && slow > 0.5) { const s = nearest(my.x, my.z, 6.2, (q) => q.trade === 'garage'); if (s) a.ask({ rank: 3, title: s.name, sub: 'Repair, paint, tune', opts: [{ key: 'E', label: 'Drive in', fn: () => openDeal(() => deal(s)) }] }); }
    },
  };
}
