// The stalls and the festival pandals of the whole town (Android app only): what the story made known in the middle of the town is found in every quarter. The stalls and gates themselves
// are part of the squares (blender/metro_big.py: snack, pandal); here stand the sellers, the customers, the goddess with her priest and visitors. Asleep until the hero comes near (famous.js).
import { U } from './core.js';
import { frame } from './places.js';

const { sin: sn, cos: cs, PI, max, min } = Math, rnd = Math.random, pick = (a) => a[Math.floor(rnd() * a.length)], wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2));
// what each kind of stall sells: [name, seller, what he says, for sale: [key, label, price, what it does]]
export const TRADE = [
  { n: 'Budhicha Chiwda', by: 'civil5', say: ['The same recipe as on Azad Maidan, bala.', 'Aaji’s masala, sent fresh every morning.', 'Hot, sour, crisp. Take two.'], sell: [['A hot cone', 20, 'hot'], ['Kachha, with onion and chilli', 15, 'raw']], eats: true },
  { n: 'Special chai', by: 'civil0', say: ['Ginger, cardamom, full milk.', 'Cutting or full?', 'The kettle never cools here.'], sell: [['A cutting chai', 10, 'chai'], ['Chai and biscuits', 20, 'chai2']] },
  { n: 'Rasvanti', by: 'civil4', say: ['Fresh cane, ginger and lemon!', 'No ice, bhau? As you like.', 'Pressed before your eyes.'], sell: [['A glass of cane juice', 20, 'juice']] },
  { n: 'Paan Mandir', by: 'civil6', say: ['Sweet, plain, or with gulkand?', 'Kharra, rubbed fresh.', 'Not on my wall, please!'], sell: [['A paan', 20, 'paan'], ['A pouch of kharra', 30, 'kharra']] },
  { n: 'Misal pav', by: 'civil2', say: ['Extra tarri is free!', 'How hot? Very, or real?', 'One more pav on that plate.'], sell: [['Misal pav', 50, 'misal'], ['Two samosas', 30, 'samosa']], eats: true },
  { n: 'Bhel and pani puri', by: 'civil7', say: ['Six for twenty!', 'Teekha or meetha?', 'Open your mouth, quick!'], sell: [['Bhel in a cone', 30, 'raw'], ['A plate of pani puri', 20, 'puri']], eats: true },
];
const GIVES = { chai: [25, 'Cutting chai. +25 health', 'Ginger to the tip of the nose'], chai2: [40, 'Chai and biscuits. +40 health', 'Dip, count to two, eat'], juice: [35, 'Cane juice. Nitro full', 'Sweet, cold, a little ginger'], misal: [80, 'Misal pav. +80 health', 'Your ears are warm now'], samosa: [50, 'Two samosas. +50 health', 'Burnt tongue, happy man'], puri: [30, 'Six pani puri. +30 health', 'All of them in one go'] };

export function liven(F, list) {
  const { roam, street, T, vfx, bodies: people, inF, own, away, say, near, fix, still, ZONES, cone, NAMASTE } = F, stalls = [], pandals = [];
  const zone = (k, f, x, z, r, far, set, run) => { const p = f.at(x, z); still[k] = still[k] || []; ZONES.push({ k, f, x, z, r, far, set, run, X: p[0], Z: p[1], on: false, d: 1e9 }); };

  // ------------------------------------------------------------------ a stall
  list.filter((q) => q[0] === 'snack').forEach(([, X, Z, a, v], n) => {
    const kind = TRADE[v % 6], f = frame(a, X, Z), s = { f, v: v % 6, kind, own: [], give: 0, seller: null, puff: 0, n }; stalls.push(s);
    const set = (on) => {
      if (!on) { away(s.own); s.seller = null; return; } s.seller = inF(f, kind.by, -0.35, 0.03, -0.52, 0, {}, { tirage: (0.11 + n * 0.23) % 1, next: 2 + rnd() * 5, shop: s }); s.own.push(s.seller); const C = ['civil1', 'civil4', 'civil3', 'civil2', 'civil0', 'civil7', 'civil5', 'civil6'], who = (i) => C[(n * 3 + i) % 8];
      for (const [i, x, z, th, sit] of [[0, 0.5, 1.45, PI, 0], [1, -0.75, 1.6, PI - 0.4, 0], [2, 2.65, 1.62, PI - 0.5, 1], [3, -2.2, 1.62, PI + 0.4, 1]]) { if (i > 1 && F.small()) break; const e = inF(f, who(i), x, sit ? 0.03 : 0.03, z, th, sit ? { mode: 'assis', chair: true } : {}, { tirage: rnd(), idle: i * 1.3, eats: kind.eats && !sit ? i * 5 : undefined, t9: i * 4 }); s.own.push(e); }
    };
    const run = (dt) => {
      const A = s.seller, w = F.time * 2.4 + n; if (!A) return; for (const e of s.own) e.far = near(e.x, e.z);
      if (!A.busy) { if (s.give > 0) { s.give -= dt; A.pose.clip = 'give'; A.pose.at01 = 1 - s.give / 2; A.pose.hands = null; A.pose.has = s.give > 0.9 && /hot|raw/.test(s.what) ? [['cone', 'R', 0]] : null; F.faces(A, roam.j.x, roam.j.z, dt, 5); } else { A.pose.clip = null; A.pose.has = null; A.nod = 0.3; A.pose.hands = { R: [-0.02 + sn(w) * 0.10, 1.19 + max(0, cs(w)) * 0.07, 0.50 + cs(w) * 0.05, 1, 0.2, -0.8, 0.6, 0.4, 0.5, 0.5], L: [0.24, 1.12, 0.44, 1, -0.3, -0.3, 0.9, -0.2, 0.9, 0.3] }; A.th += wrap(a - A.th) * min(1, dt * 5); } if (roam.mode === 'pied' && A.far < 5 && (A.next -= dt) < 0) { A.next = 14 + rnd() * 10; say(A, kind.say); } }
      for (const e of s.own) { if (e === A) continue; const p = e.pose; if (e.eats !== undefined) { e.t9 += dt; if (e.t9 < 12) { if (cone(e, e.t9, p)) { e.t9 = 13; p.hands = p.has = null; p.bite = 0; if (e.face3) e.face3[0] = 0; } continue; } p.hands = p.has = null; if (e.t9 > 22) { e.t9 = 0; continue; } } e.idle -= dt; if (e.idle < 0) { e.idle = 3 + rnd() * 4; if (!p.chair) p.clip = pick(['talk', 'listen', 'talk2', null, 'look']); else e.nod = rnd() * 0.3; } }
      if (/0|1|4|5/.test(s.v) && A.far < 45 && (s.puff -= dt) < 0) { s.puff = 0.22; const [x, z] = f.at(0.9 + (rnd() - 0.5) * 0.2, 0.42); F.smoke(x, 1.35, z, 0.08, 0.45, 0.04, 0.12, 0.5, 1.6, [0.92, 0.90, 0.86, 0.10]); } if (A.far < 18 && /0|4/.test(s.v)) F.hold('tawa' + n, 'fire', { x: A.x, y: 0.9, z: A.z, gain: 0.22, ref: 2, rate: 1.25 });
      const [cx, cz] = f.at(0, 1.45), d = near(cx, cz); if (d < 2.4 && roam.mode === 'pied' && !F.hero.eat && !(street.hero && street.hero.eat) && !(s.give > 0) && !s.mute) street.acts.ask({ rank: 2, title: kind.n, sub: s.sub || pick0(s), opts: kind.sell.map(([label, price, what], i) => ({ key: i ? 'Y' : 'E', label, price: `₹${price}`, off: roam.argent < price, fn: () => buy(s, price, what) })) });
    };
    zone('snack' + n, f, 0, 0, 55, 0, set, run);
  });
  const pick0 = (s) => (s.sub = ['Roasted poha, dal, peanuts, moth beans', 'From the big brass kettle', 'Cane, ginger, lemon', 'Green leaves, white lime, red mouth', 'Sprouts, farsan and a lot of fire', 'Tamarind, mint and chilli'][s.v]);
  function buy(s, price, what) {
    if (roam.argent < price) return; roam.argent -= price; F.play('ui_cash', roam.j.x, 1.2, roam.j.z, { gain: 0.6 }); s.give = 2; s.what = what; if (s.seller) setTimeout(() => s.seller && say(s.seller, s.kind.say), 400);
    if (what === 'hot' || what === 'raw') { F.hero.eat = { t: -1.7, kind: what }; return; } if (what === 'paan' || what === 'kharra') { street.hero.eat = { kind: what, t: -0.15 }; return; }
    const j = roam.j, g = GIVES[what]; let t = 0; meal = (dt) => { t += dt; if (roam.mode !== 'pied' || roam.message) { j.act = null; return true; } const a = j.act || (j.act = {}); if (t < 1.4) { a.clip = 'take'; a.at01 = t / 1.4; a.hands = null; return false; } a.clip = null; const u = (t - 1.4) % 1.5, k = max(0, sn(min(1, u / 1.2) * PI)); a.hands = { R: [-0.10 + k * 0.06, 1.08 + k * 0.40, 0.34 - k * 0.16, 1, 0.4, 0.2, 0.7, 0.2, 0.9, 0.3], L: null }; a.bite = k > 0.8 ? 0.6 : 0; if (t < 5.4) return false; j.act = null; j.pv = min(j.maxPv || 250, j.pv + g[0]); if (what === 'juice') roam.nos = 100; T.hint(g[1], g[2]); return true; };
  }
  let meal = null;

  // ------------------------------------------------------------------ a pandal
  list.filter((q) => q[0] === 'pandal').forEach(([, X, Z, a, v, name], n) => {
    const g0 = frame(a, X, Z), o = g0.at(0, -1.0), f = frame(a, o[0], o[1]), k = 'utsav' + n, s = { f, name, own: [], list: [], priest: null, lit: true, n }; pandals.push(s); still[k] = [];
    fix(k, f, 'pandal', 0, 0, 0); fix(k, f, 'plinth', 0, 0.62, -2.95); fix(k, f, 'idol', 0, 1.04, -3.05); fix(k, f, 'lion', 1.75, 0.62, -2.55, -0.55); for (const e of [-1, 1]) fix(k, f, 'horn', e * 4.75, 4.6, 4.45, e * 0.35);
    const set = (on) => {
      if (!on) { away(s.own); T.dismiss(s.list); s.priest = null; return; } s.priest = inF(f, 'civil0', -1.55, 0.62, -1.75, PI - 0.6, {}, { tirage: (0.3 + n * 0.17) % 1, next: 3 }); s.own.push(s.priest); const m = F.small() ? 4 : 8;
      for (let i = 0; i < m; i++) { const p = f.at((i % 4 - 1.5) * 1.1 + (i > 3 ? 0.5 : 0), 1.5 + Math.floor(i / 4) * 1.25), e = T.mk(['civil1', 'civil3', 'civil5', 'civil2', 'civil0', 'civil7', 'civil3', 'civil4'][(i + n) % 8], p[0], 0.035, p[1], PI + a, {}, { role: 'prays', i }); s.list.push(e); }
    };
    const run = (dt) => {
      const eve = U.night.value > 0.35, p = s.priest; if (p) { p.far = near(p.x, p.z); const u = F.time * (eve ? 2.6 : 1.1) + n; if (!p.busy) { p.pose.hands = { R: [-0.12 + sn(u) * 0.14, 1.34 + cs(u) * 0.14, 0.48, 1, 0.1, 0.1, 1, 0, 1, 0], L: [0.16, 1.1, 0.34, 1, -0.3, 0.1, 0.9, 0, 1, 0] }; p.pose.has = [['aartithali', 'R', 0, 0, 0.03, 0.06]]; if (p.far < 30 && (F.time + n) % 5 < dt) F.play('temple', p.x, 1.6, p.z, { gain: 0.5, ref: 7 }); if ((s.fl = (s.fl || 0) - dt) < 0 && p.far < 40 && people.joint(p, 'handR', V)) { s.fl = 0.10; vfx.spawnFire(V.x, V.y + 0.10, V.z, 0, 0.35, 0, 0.09, 0.30); } if (p.far < 7 && roam.mode === 'pied' && (p.next -= dt) < 0) { p.next = 20; say(p, F.LINES.pandal); } }
        const [sx, sz] = f.at(0, 4); if (eve && U.mains.value > 0.4 && p.far < 95) F.hold('utsav' + n, 'amb_dhol', { x: sx, y: 3, z: sz, gain: 0.55, ref: 13, roll: 1.2 }); }
      for (const e of s.list) if (e.sc) { e.idle = (e.idle ?? e.i) - dt; if (e.idle < 0) { e.idle = 4 + rnd() * 5; e.m8 = rnd(); } const q = e.pose; if (eve && e.m8 > 0.45) { q.hands = null; q.clip = 'clap'; } else { q.clip = null; q.hands = NAMASTE; e.nod = 0.2; } }
      const [cx, cz] = f.at(0, 0.2); if (near(cx, cz) < 2.1 && roam.mode === 'pied' && !s.mute && !(s.took > F.time)) street.acts.ask({ rank: 2, title: `Navdurga Utsav, ${name}`, sub: 'The arti is going on', opts: [{ key: 'E', label: 'Fold your hands and take prasad', fn: () => { s.took = F.time + 60; let t = 0; const j = roam.j; meal = (d) => { t += d; if (roam.mode !== 'pied' || roam.message) { j.act = null; return true; } const h = j.act || (j.act = {}); h.clip = null; h.hands = NAMASTE; h.nod = 0.3; if (t < 2.6) return false; j.act = null; j.pv = min(j.maxPv || 250, j.pv + 30); T.hint('Prasad. +30 health', 'Coconut and sugar, straight into the palm'); return true; }; } }] });
    };
    zone(k, f, 0, 0, 75, 260, set, run);
  });
  const V = new F.V3(); F.extras.add(() => {}); const steps = (dt) => { if (meal && meal(dt)) meal = null; };
  return { stalls, pandals, step: steps, get busy() { return !!meal; }, near(kind) { const j = roam.j; return (kind === 'pandal' ? pandals : stalls).reduce((b, s) => (Math.hypot(s.f.X - j.x, s.f.Z - j.z) < Math.hypot(b.f.X - j.x, b.f.Z - j.z) ? s : b)); } };
}
