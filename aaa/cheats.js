// Cheat mode: the button in the upper left corner. Switches that stay on until they are turned off, and things that happen at once.
// The bike that comes whenever one calls for it lives here too: turned on, its button stands among the others on the screen.
import { THREE } from './core.js';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const { sin, cos, min, max, hypot } = Math;
//  id, name, one line about it
const SWITCH = [
  ['bike', 'Bike button', 'Your own bike, whenever you call'],
  ['god', 'Iron body', 'Nothing hurts you'],
  ['tough', 'Unbreakable vehicles', 'They dent, but they never give up or burn'],
  ['clean', 'Police look away', 'No stars, whatever you do'],
  ['punch', 'Knockout fists', 'One blow is enough'],
  ['run', 'Long legs', 'Nobody in town runs faster'],
  ['jump', 'Spring heels', 'Jump onto a balcony'],
  ['nitro', 'Endless nitro', 'The bottle never runs dry'],
  ['slow', 'Slow motion', 'The whole town at a third of its pace'],
  ['empty', 'Empty roads', 'No traffic at all'],
];
const RIDES = [
  ['dj', 'Band lorry', 'mini', [['dj', 0, 0, 0]], 0xe8dfc8], ['groom', 'Bridegroom’s car', 'sedan', [['flowers', 0, 0, 0]], 0xeeece6], ['vip', 'Lamp car', 'suv', [['beacon', 0, 1.735, 0]], 0xeeece6], ['bus', 'ST bus', 'bus'], ['truck', 'Water tanker', 'truck'], ['lorry', 'Painted lorry', 'lorry'],
  ['tractor', 'Tractor', 'tractor'], ['tempo', 'Shared tempo', 'tempo'], ['auto', 'Auto-rickshaw', 'auto'], ['taxi', 'Taxi', 'taxi', null, 0xd8a21a], ['sedan', 'Sedan', 'sedan', null, 0x101114], ['car', 'Hatchback', 'car', null, 0x7d0f12],
];

export function createCheats({ game, store, owner, act, menu, jobs, busy }) {
  const roam = game.roam, body = document.body, on = {}; on.bike = store.get('ytl.bike', '0') === '1'; const forces = roam.forces, gun = roam.gun, say = (a, b = '') => owner.note(a, b), walk = () => { if (roam.mode !== 'pied' && roam.mode !== 'heli' && roam.mode !== 'tank') roam.mounts.passes.getOff(true); return roam.mode === 'pied' && !roam.message && !roam.board.on; };
  const show = () => body.classList.toggle('bikecheat', !!on.bike), set = (k, v) => { on[k] = v; if (k === 'bike') { store.set('ytl.bike', v ? '1' : '0'); show(); } if (k === 'run' && roam.gait) roam.gait.g.far = v ? 10.4 : 0; }; show();

  // ---- what the switches change in the game's own rules
  { const hurt = roam.meBlesser.bind(roam), end = roam.fin.bind(roam), crime = roam.crime.bind(roam), wreck = roam.wreckVehicle.bind(roam);
    roam.meBlesser = (...a) => { if (!on.god) hurt(...a); }; roam.fin = (...a) => { if (on.god && !busy()) { roam.j.pv = roam.j.maxPv || 250; return; } end(...a); }; roam.crime = (q) => { if (!on.clean) crime(q); }; roam.wreckVehicle = (v, two) => { if (on.tough) { v.hp = 100; return; } wreck(v, two); }; }
  let vy = 0; const AFAR = (c) => !c._ev && !c.mark && !c.body;
  function step() {
    const j = roam.j; if (!j || !roam.actif) return; if (on.god) { j.pv = j.maxPv || 250; } if (on.clean) { roam.recherche = 0; roam.delit = 99; } if (on.nitro) { roam.nos = 100; roam.nosLock = false; }
    if (on.jump && roam.mode === 'pied' && !(roam.jet && roam.jet.t > 0) && vy < 1 && j.vy > 2.4) { j.vy *= 2.05; if (!(j.pv <= 0)) j.invul = max(j.invul || 0, 2.2); } vy = j.vy;
    if (on.tough) { for (const v of [roam.moto, roam.auto]) if (v && !v.wrecked) { v.hp = 100; const b = v.crashBody; if (b) { b.hp = max(b.hp, 100); b.feu = 0; } } if (roam.mode === 'tank' && forces.tank) forces.tank.hp = 220; if (gun && gun.hel && gun.hel.pilote) gun.hel.pv = max(gun.hel.pv, 100); }
    if (on.punch) for (const n of roam.pnj) if (n.etat !== 'ko' && hypot(n.x - j.x, n.z - j.z) < 4) n.pv = min(n.pv, 1);
    if (on.empty) { const T = game.world.traffic; for (let i = T.length - 1; i >= 0; i--) if (AFAR(T[i])) T.splice(i, 1); }
  }

  // ---- at once
  const ground = (r) => { const j = roam.j, y = roam.cam.yaw; for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const x = j.x + sin(y + a) * r, z = j.z + cos(y + a) * r; if (!roam.obst.pousser(x, z, 1.9, 0, 0.35).choc) return { x, z, th: y + a + Math.PI / 2 }; } return null; };
  function ride([id, name, kind, deco, tint]) { if (!walk()) return say('Get down first'); const q = owner.beside({ bus: 5.2, truck: 4, lorry: 4 }[kind] || 2.5); if (!q) return say('No room here', 'Try a few steps away'); const L = roam.aspectDe({ _kind: kind, _g: 'moderne', paint: 1 + Math.floor(Math.random() * 7), shape: 0, s: 0, d: 0, _deco: deco || undefined, _tint: tint === undefined ? undefined : new THREE.Color(tint) }); if (L) { owner.stand(q, { ...L, cheat: id }); say(name, 'It stands beside you'); } }
  function tank() { if (!walk()) return say('Get down first'); const q = ground(7.5); if (!q) return say('No room here', 'Find an open place'); forces.tank = { x: q.x, z: q.z, th: q.th, turretYaw: q.th, cannonPitch: 0.04, v: 0, hy: 0, hvy: 0, hp: 220, hasDriver: false, stolen: true, fireCd: 2.2, mgCd: 0, smokeT: 0, aiT: 0 }; say('Tank', 'Its hatch is open'); }
  function heli() { if (!walk()) return say('Get down first'); const q = ground(8.5); if (!q || !gun) return say('No room here', 'Find an open place'); if (!gun.hel || gun.hel.detruit) gun.reparer(); if (!gun.hel) gun.parquer(); Object.assign(gun.hel, { x: q.x, y: 0.1, z: q.z, th: q.th, vx: 0, vy: 0, vz: 0, v: 0, wy: 0, tang: 0, roul: 0, sup: 0, pilote: false }); say('Helicopter', 'It stands beside you'); }
  function mend() { const v = owner.vehicle; roam.j.pv = roam.j.maxPv || 250; if (v) { v.hp = 100; v.wrecked = false; v.tombee = false; if (v === roam.auto) v.crashBody = game.crash.mkHeroBody(); else if (v.bent) v.bent = false; } say('As good as new'); }
  function there() { const w = jobs.way; if (!w) return say('Set a mark on the map first', 'Tap the map in the menu'); if (busy()) return say('Not during a mission'); if (!walk()) return say('Get down first'); const q = roam.obst.pousser(w.x, w.z, 0.5, 0, 0.35), j = roam.j; Object.assign(j, { x: q.x, z: q.z, y: 0, vy: 0, v: 0, invul: 3, action: null }); roam.indice = -1; say('There you are'); }
  const scene = (n, a) => { if (busy()) return say('Not during a mission'); if (game.street.force(n)) say(a, 'Coming up ahead'); };
  const NOW = [
    ['Health and armour', () => { const j = roam.j; j.pv = j.maxPv || 250; j.shield = j.maxShield || 250; say('Full health, full armour'); }],
    ['Every weapon', () => { for (const id of ['knife', 'gun', 'rpg', 'kame', 'talwar', 'chain', 'saw', 'katta', 'lathi', 'shield', 'shot']) roam.weapons.owned.add(id); say('Every weapon is yours', 'Change them with ' + (body.classList.contains('touch-ui') ? 'ARMS' : 'U')); }],
    ['₹1,00,000', () => { roam.argent += 100000; owner.sound('ui_cash', { gain: 0.6 }); }],
    ['Mend it all', mend], ['One more star', () => { on.clean = false; roam.recherche = min(5, Math.floor(roam.recherche) + 1); roam.delit = 0; }], ['No stars', () => { roam.recherche = 0; roam.delit = 99; }],
    ['Jetpack', () => { if (!walk()) return say('Get down first'); roam.jetCool = 0; roam.jet = { t: 600 }; say('Jetpack', 'Hold JUMP or Space to climb'); }], ['Helicopter', heli], ['Tank', tank],
    ['Go to the mark', there], ['Change the weather', () => act.sky()], ['A wedding', () => scene('wedding', 'A baraat')], ['A minister', () => scene('convoy', 'The convoy')], ['Lights out', () => scene('power', 'Power cut')],
  ];
  function page(box) {
    box.textContent = ''; const grid = (title, cls) => { box.append(el('h3', '', title)); const d = el('div', cls); box.append(d); return d; }, A = grid('Switches', 'flips');
    for (const [k, name, text] of SWITCH) { const b = el('button', on[k] ? 'on' : ''); b.type = 'button'; b.dataset.cheat = k; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(!!on[k])); const t = el('span'); t.append(el('b', '', name), el('small', '', text)); b.append(t, el('i')); b.onclick = () => { set(k, !on[k]); b.classList.toggle('on', on[k]); b.setAttribute('aria-checked', String(on[k])); owner.sound('click', { gain: 0.5 }); }; A.append(b); }
    const C = grid('Right now', 'now'), B = grid('Put it beside me', 'now'); for (const [name, fn] of NOW) { const b = el('button', '', name); b.onclick = () => { menu(false); if (game.mode === 'car') return; fn(); }; C.append(b); } for (const r of RIDES) { const b = el('button', '', r[1]); b.onclick = () => { menu(false); if (game.mode === 'car') return; ride(r); }; B.append(b); }
  }
  return { on, set, step, page, ride: (id) => ride(RIDES.find((r) => r[0] === id)), run: (name) => NOW.find((n) => n[0] === name)[1](), names: NOW.map((n) => n[0]), RIDES, get pace() { return on.slow ? 0.34 : 1; } };
}
