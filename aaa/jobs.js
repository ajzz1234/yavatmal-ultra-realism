// Jobs: five short missions played on top of the free roam. Each one only reads the running game (where the player is, what they drive,
// how wanted they are, how much they broke) and pays in rupees.
import { THREE, U } from './core.js';
import { MAP } from '../src/mapdata.js';
import { along, nearestS, PATH } from './props.js';
import { attribute, vec3, vec4, float, uv, sin, time, smoothstep, pow } from 'three/tsl';

const LM = { chai: [-20, 70], post: 953, sbi: 1264, police: 2251, bus: 2825 };
export const JOBS = [
  { id: 'chai', name: 'Chai run', mr: 'चहा पोहोचवा', text: 'Five shops, one flask. Deliver before it goes cold.', pay: 1500, time: 170, stops: [890, 1010, 1130, 1250, 1370], r: 6, say: 'Deliver the chai' },
  { id: 'race', name: 'Loop race', mr: 'चौक रेस', text: 'One lap of the town. Take anything with wheels.', pay: 4000, time: 215, stops: [900, 1180, 1480, 1780, 2080, 2380, 2680, 2950, 280, 560, 800], r: 13, wheels: true, say: 'Reach the next gate' },
  { id: 'tiffin', name: 'Tiffin run', mr: 'डबा पोहोचवा', text: 'Hot dabbas for five doors. Brake hard or bend too sharp and the dal runs out.', pay: 3000, time: 280, stops: [980, 1190, 1420, 1690, 1960], r: 7, wheels: true, spill: true, say: 'Keep it level' },
  { id: 'riders', name: 'Three riders', mr: 'गाडी काढ!', text: 'They wait at the first gate on their bikes. First to the last gate takes the money.', pay: 6000, time: 240, stops: [1480, 1760, 2040, 2320, 2600], r: 13, wheels: true, rivals: 3, say: 'Beat the three' },
  { id: 'heat', name: 'Lose the police', mr: 'पोलीस मागे', text: 'Three stars on you. Get clean and stay alive.', pay: 3000, time: 240, heat: 3, say: 'Lose the police' },
  { id: 'smash', name: 'Demolition', mr: 'तोडफोड', text: 'Break ₹20,000 worth of street before the clock runs out.', pay: 2500, time: 90, smash: 20000, say: 'Break things' },
  { id: 'heli', name: 'Rooftop to rooftop', mr: 'उडान', text: 'Take the Natraj gunship and fly the four towers.', pay: 5000, time: 240, fly: true, air: [[232, 44, 34], [-116, -8, 30], [-358, -452, 32], [218, -352, 30]], r: 20, say: 'Fly to the tower' },
];
// a steel tiffin carrier: three tins on each other, the bow over them. It rides on the back of the bike
export function dabba() {
  const P = []; let y = 0; for (let k = 0; k < 3; k++) { P.push([0.070, y], [0.0755, y + 0.004], [0.0755, y + 0.052], [0.079, y + 0.054], [0.079, y + 0.061], [0.0745, y + 0.063]); y += 0.064; } P.push([0.060, y + 0.010], [0.018, y + 0.015], [0, y + 0.016]);
  const steel = new THREE.MeshStandardNodeMaterial({ color: 0xd2d4d6, metalness: 1, roughness: 0.24 }), g = new THREE.Group(), pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], ...P].map(([a, b]) => new THREE.Vector2(a, b)), 40), steel), bow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.084, 0.02], [-0.085, 0.13], [-0.082, 0.225], [-0.04, 0.262], [0.04, 0.262], [0.082, 0.225], [0.085, 0.13], [0.084, 0.02]].map(([a, b]) => new THREE.Vector3(a, b, 0))), 40, 0.0042, 8), steel), grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.05, 4, 10), new THREE.MeshStandardNodeMaterial({ color: 0x3a1c10, roughness: 0.6 }));
  grip.rotation.z = Math.PI / 2; grip.position.y = 0.262; const crate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.30), new THREE.MeshStandardNodeMaterial({ color: 0x8c1a14, roughness: 0.55 })); crate.position.y = 0.05; for (const [x, z] of [[-0.082, 0], [0.082, 0]]) { const o = new THREE.Group(); o.add(pot.clone(), bow.clone(), grip.clone()); o.position.set(x, 0.055, z); o.rotation.y = 1.2 + x * 4; g.add(o); } g.add(crate); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.visible = false; g.name = 'dabba'; return g;
}
// the light that stands where one is wanted
export function beam(scene) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); g.translate(0, 0.5, 0); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), h = float(1).sub(uv().y);
  m.colorNode = vec4(vec3(1, 0.62, 0.12).mul(pow(h, 2.2).mul(0.85).add(smoothstep(0.93, 1, h).mul(0.9))).mul(sin(time.mul(3)).mul(0.12).add(0.9)).mul(U.night.mul(-0.55).add(1)), 1); const ring = new THREE.Mesh(g, m); ring.visible = false; ring.frustumCulled = false; ring.renderOrder = 6; scene.add(ring); return ring;
}
export function buildJobs(scene, game, ui) {
  const box = dabba(); scene.add(box);
  const ring = beam(scene);
  let J = null, i = 0, t = 0, s0 = 0, way = null, full = 100, warn = 0, race = null; const M = { v: null, sp: 0, th: 0, a: 0, l: 0 };
  const goal = () => { if (!J) return null; if (J.stops) { const p = along(J.stops[i], J.r > 8 ? 0 : -9.2); return { x: p.x, z: p.z, y: 0 }; } if (J.air) return { x: J.air[i][0], z: J.air[i][1], y: J.air[i][2] }; return null; };
  const clean = () => { J = null; ring.visible = false; box.visible = false; if (race) { for (const q of race.L) { q.c._ev = false; } race = null; } };
  const end = (ok, why = '') => { const j = J, pay = j.spill ? Math.round(j.pay * (0.4 + full * 0.006) / 50) * 50 : j.pay; clean(); if (ok) { game.roam.argent += pay; ui.big('मिशन फत्ते!', `${j.name}${j.spill ? `, ${Math.round(full)}% still in the tins` : ''} · ₹${pay.toLocaleString('en-IN')}`, true); try { const d = JSON.parse(localStorage.getItem('ytl.jobs') || '{}'); d[j.id] = 1; localStorage.setItem('ytl.jobs', JSON.stringify(d)); } catch (e) { /* private window */ } } else ui.big('नापास', `${j.name} · ${why}`, false); ui.task(null); };
  // ---- the dal in the tins: what the bike does to them. True when they are empty
  function carry(dt) {
    const r = game.roam, v = r.mode === 'moto' ? r.moto : r.mode === 'auto' ? r.auto : null; warn -= dt; box.visible = !!v && r.mode === 'moto'; if (!v || v !== M.v) { M.v = v; M.sp = v ? v.v : 0; M.th = v ? v.th : 0; M.a = M.l = 0; return false; } const d = Math.max(dt, 0.004), a = Math.abs(v.v - M.sp) / d, w = v.th - M.th, l = Math.abs(v.v * (w - Math.PI * 2 * Math.round(w / Math.PI / 2))) / d, hit = v.tombee || a > 95 && Math.abs(M.sp) > 4; M.sp = v.v; M.th = v.th; M.a += (Math.min(a, 30) - M.a) * Math.min(1, dt * 6); M.l += (Math.min(l, 30) - M.l) * Math.min(1, dt * 6);
    const say = (s) => { M.word = s; warn = 1.3; }; if (hit) { if (!(M.hurt > 0)) { full -= 22; M.hurt = 1.2; say('That went over the edge'); game.hearing.play('tin', { gain: 0.6 }); } } M.hurt = (M.hurt || 0) - dt; if (M.a > 9) { full -= (M.a - 8) * 1.5 * dt; say('Braking too hard'); } else if (M.l > 9.5) { full -= (M.l - 8.5) * 1.5 * dt; say('Turning too sharp'); }
    if (box.visible) r.mounts.rack(v, box.matrix).decompose(box.position, box.quaternion, box.scale); full = Math.max(0, full); return full <= 0;
  }
  // ---- three riders at the first gate. They run beside the traffic (their own lanes), slow down for the bends and keep near the hero
  const L0 = PATH.L || PATH.cum[PATH.cum.length - 1], wrapS = (s) => s - L0 * Math.round(s / L0); function line() { const T = game.street.tools, g = J.stops[0]; race = { go: -99, L: [], n: 0 }; const W = game.world; if (!W._riders) { const run = W.stepTraffic.bind(W); W._riders = () => {}; W.stepTraffic = (dt) => { run(dt); W._riders(dt); }; } for (let k = 0; k < J.rivals; k++) { const e = [3, 3, 9][k], s = game.roam.recaler(g + e), d = [1.4, 4.9, 3.1][k], c = T.car('moto', s, d, 40 + k, 0, 1); race.L.push({ c, s: g + e, d, v: 0, want: d, pep: [1.0, 0.94, 1.07][k], out: false }); } W._riders = move; }
  const mine = () => { const v = game.roam[game.mode] && game.roam[game.mode].x !== undefined ? game.roam[game.mode] : game.roam.j; return game.roam.gun.proche(v.x, v.z, game.roam.indice).s; }, ahead = (q) => wrapS(q.s - J.stops[0]) - wrapS(mine() - J.stops[0]), place = () => 1 + race.L.filter((q) => !q.out && ahead(q) > 0).length;
  function move(dt) {
    if (!race || !J) return; const W = game.world, C = {}; for (const q of race.L) { const c = q.c; if (q.out) continue; if (c.body || c._crushed) { q.out = true; c._ev = false; continue; } if (!W.traffic.includes(c)) W.traffic.push(c); let top = 0; if (race.go >= 0) { const lead = ahead(q), k = Math.abs(W.road.at(q.s + q.v * 0.9, C).k); top = Math.min(q.pep * clampN(21 - lead * 0.09, 13.5, 27), Math.sqrt(8.5 / Math.max(k, 1e-4))); const free = (d) => { let m = 60; for (const o of W.traffic) { if (o === c || Math.abs(o.d - d) > 1.5) continue; const g = wrapS(o.s - q.s); if (g > -2.5 && g < m) m = Math.max(0, g); } return m; }; if ((q.t = (q.t || 0) - dt) < 0) { q.t = 0.35; let b = q.want, bs = free(q.want) + 7; for (const d of [1.35, 2.7, 3.7, 4.8, 6.1]) { const g = free(d) - Math.abs(d - q.d) * 2.2; if (g > bs) { bs = g; b = d; } } q.want = b; } top = Math.min(top, 3.5 + free(q.d) * 0.95); }
      q.v += clampN(top - q.v, -11 * dt, 6.2 * dt); q.d += clampN(q.want - q.d, -2.6 * dt, 2.6 * dt) * Math.min(1, q.v / 6); q.s += q.v * dt; c.s = game.roam.recaler(q.s); c.d = q.d; c.v = c.cur = q.v; c.wheel = (c.wheel || 0) + q.v / 0.32 * dt; }
  }
  const clampN = (x, a, b) => Math.min(b, Math.max(a, x)); function ride(dt) { if (race.go > -3 && race.go < 0) { const n = Math.ceil(-race.go); race.go = Math.min(0, race.go + dt); if (Math.ceil(-race.go) !== n) ui.ping(race.go >= 0 ? 1.6 : 1.1); if (race.go >= 0) ui.big('चला!', 'Go', null); } const last = J.stops[J.stops.length - 1]; return race.L.some((q) => !q.out && wrapS(q.s - last) > 0 && Math.abs(wrapS(q.s - last)) < 200); }
  return {
    get race() { return race; }, get full() { return full; },
    get active() { return J; }, get goals() { const q = goal(), o = []; if (q) o.push({ ...q, k: 'job' }); if (way) o.push({ ...way, k: 'way' }); return o; }, set way(p) { way = p; }, get way() { return way; }, get done() { try { return JSON.parse(localStorage.getItem('ytl.jobs') || '{}'); } catch (e) { return {}; } },
    start(id) { J = JOBS.find((j) => j.id === id); i = 0; t = J.time; s0 = game.smash; full = 100; M.v = null; { const g = goal(), v = game.roam[game.mode], h = v && v.x !== undefined ? v : game.roam.j; if (g && h) t += Math.max(0, Math.hypot(g.x - h.x, g.z - h.z) - 900) / 8; } if (J.rivals && !MAP.away) line(); if (J.heat) { game.roam.recherche = J.heat; game.roam.delit = 0; } ui.big(J.mr, J.name, null); }, stop() { if (J) { clean(); ui.task(null); } }, cancel() { if (J) end(false, 'called off'); },
    step(dt, rep) {
      if (way && Math.hypot(way.x - rep.x, way.z - rep.z) < 9) way = null; if (!J) return; const r = game.roam, j = J; t -= dt; if (r.message) return end(false, 'you went down'); if (t <= 0) return end(false, 'out of time'); if (j.spill && carry(dt)) return end(false, 'nothing left in the tins'); if (j.rivals && !!race === !!MAP.away) { if (!race) line(); else if (race.go >= 0) return end(false, 'you left the course'); else { const q = J, k = t; clean(); J = q; t = k; race = null; } } if (race && ride(dt)) return end(false, 'they were faster');
      let line = j.say, prog = ''; const q = goal(), mode = game.mode;
      if (q) {
        const d = Math.hypot(q.x - rep.x, q.z - rep.z), up = Math.abs((rep.y || 0) - q.y); let ok = d < j.r; if (j.wheels && !['moto', 'auto', 'car', 'tank'].includes(mode)) { ok = false; line = 'Get on wheels'; } if (warn > 0 && j.spill) line = M.word; if (race && race.go < 0 && race.go > -3) line = `Ready… ${Math.ceil(-race.go)}`; if (j.air) { if (mode !== 'heli') { ok = false; line = 'Board the gunship on the Natraj roof'; } else ok = ok && up < 26; }
        ring.visible = true; ring.position.set(q.x, j.air ? q.y - 14 : 0.02, q.z); ring.scale.set(j.air ? 9 : j.r * 0.45, j.air ? 28 : 5, j.air ? 9 : j.r * 0.45); prog = `${i + 1}/${(j.stops || j.air).length} · ${Math.round(d)} m`; if (race && race.go < 0) { if (ok && race.go <= -3) race.go = -2.99; else if (race.go > -3 && d > j.r + 5) { race.go = -99; ui.big('थांबा!', 'False start. Back to the line', false); } ok = false; } else if (race) prog = `${place()} of ${race.L.length + 1} · ${prog}`; if (ok) { i++; ui.ping(); if (i >= (j.stops || j.air).length) return end(true); }
      } else if (j.heat) { const n = Math.ceil(r.recherche - 0.001); prog = `${n} star${n === 1 ? '' : 's'}`; if (r.recherche <= 0) return end(true); } else if (j.smash) { const got = game.smash - s0; prog = `₹${Math.max(0, got).toLocaleString('en-IN')} / ${j.smash.toLocaleString('en-IN')}`; if (got >= j.smash) return end(true); }
      ui.task(line, prog, t, j.spill ? full / 100 : undefined);
    },
  };
}
