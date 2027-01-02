// What the free roam and the Smash run sound like: the game's old calls for a noise are answered with the new recordings at the right place, engines follow the
// throttle, tyres the grip, and the street lives: horns, crows, crickets, the temple, cattle, rain on the roofs.
import { createEars } from './ears.js';
import { createRadio } from './radio.js';
import { TOUCH } from './core.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = Math.random, near = (o, x, z) => Math.hypot(o.x - x, o.z - z);
// firings a second at idle and at full revs, and the speeds where the next gear comes (m/s)
const BOX = { car: { lo: 28, hi: 190, up: [0, 6, 12, 19, 27, 38, 60] }, jeep: { lo: 26, hi: 140, up: [0, 5, 10, 16, 24, 34, 50] }, truck: { lo: 22, hi: 88, up: [0, 4, 8, 13, 19, 26, 36] }, rx: { lo: 23, hi: 142, up: [0, 6, 11, 17, 24, 34] }, thump: { lo: 7.5, hi: 44, up: [0, 6, 11, 18, 26, 38] }, auto: { lo: 17, hi: 76, up: [0, 4, 8, 13, 20] }, tank: { lo: 30, hi: 78, up: [0, 5, 11, 20] } };
const MAKE = { auto: 'auto', erick: 'erick', tempo: 'auto', tractor: 'truck', lorry: 'truck', mini: 'car', moto: 'rx', bullet: 'thump', scoot: 'auto', bus: 'truck', truck: 'truck', jeep: 'jeep', bolero: 'jeep', suv: 'jeep' }, HORN = { auto: 'horn_auto', erick: 'horn_auto', tempo: 'horn_auto', tractor: 'horn_auto', lorry: 'horn_truck', moto: 'horn_bike', bullet: 'horn_bike', scoot: 'horn_bike', bus: 'horn_truck', truck: 'horn_truck' };

export function createHearing({ sound, vfx, kindOf, life = () => null, toast }) {
  const ears = createEars(), P = ears.play, radio = createRadio(ears, sound, toast), A = {}, old = new Map(); let roam = null, world = null, crash = null, at = null, boomT = -9, paused = false, air = { rain: 0, night: 0 }, T = 0;
  const now = () => (ears.ctx ? ears.ctx.currentTime : 0);

  // ---- voices and the RX100's own starter are kept from the original recordings
  const KEEP = { cri: 6, grunt: 6, demarrage: 0 }; function fetchOld() { for (const f in KEEP) for (let i = KEEP[f] ? 1 : 0; i <= KEEP[f]; i++) { const n = i ? f + '_' + i : f; fetch(new URL('../sons/' + (f === 'demarrage' ? 'moto/' : 'fx/') + n + '.mp3', import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ears.ctx.decodeAudioData(b)).then((b) => old.set(n, b)).catch(() => {}); } }
  function voice(f, o) { const n = KEEP[f] ? f + '_' + (1 + Math.floor(rnd() * KEEP[f])) : f, b = old.get(n), c = ears.ctx; if (!b || !c || c.state !== 'running' || ears.muted) return null; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = o.rate || 1; g.gain.value = (o.gain ?? 1) * 0.8; s.connect(g); g.connect(ears.out.sfx); const w = c.createGain(); w.gain.value = 0.25; g.connect(w); w.connect(ears.out.wet); s.start(c.currentTime + (o.dans || 0)); return s; }

  // ---- the names the original game calls, and what is heard for them now. at: where it comes from, while that is known
  function legacy(nom, o = {}) {
    if (!ears.ready) return null; const g = o.gain ?? 1, r = o.rate ?? 1, f = String(nom).replace(/_\d+$/, ''), film = o.sortie === 'film', q = { ...(at || {}), late: o.dans || 0, pan: at ? undefined : o.pan };
    switch (f) {
      case 'choc_leger': if (film && r >= 1.35 && Math.abs(g - 0.25) < 0.001) return ears.shot(r > 1.6 ? 'rifle' : 'pistol', { ...q, gain: 0.9 }); if (film && g === 0.45 && r === 1.5) return ears.shot('mg', { ...q, gain: 0.85 }); if (film && g === 0.3 && r === 1.6) return P('hit_metal', { ...q, gain: 0.9 }); if (film && r >= 1.35) return P(rnd() < 0.3 ? 'ricochet' : 'hit_wall', { ...q, gain: 0.6, ref: 14 }); return ears.crash(clamp(g * 0.34, 0.05, 0.27), q);
      case 'choc_moyen': return ears.crash(clamp(0.28 + g * 0.26, 0.29, 0.58), q);
      case 'choc_fort': if (g === 0.75 && r >= 1) return P(r > 1.2 ? 'stab' : 'bat', { ...q, gain: 1.1 }); if (r >= 1.3) return P('bat', { ...q, gain: 0.9, rate: 1.15 }); return ears.crash(clamp(0.55 + g * 0.4, 0.6, 1), q);
      case 'explosion': if (g === 0.75 && r === 0.92) return cannon(roam && roam.forces && roam.forces.tank); if (g === 0.6 && r === 0.85) return cannon(roam && roam.forces && roam.forces.tank); if (now() - boomT < 0.3) return null; boomT = now(); return ears.boom({ ...q, gain: clamp(g, 0.5, 1.1) });
      case 'verre': return P('glass', { ...q, gain: g }); case 'debris': return P('debris', { ...q, gain: g, rate: clamp(r, 0.7, 1.2) }); case 'tonneau': return ears.crash(0.3 + 0.3 * g, q);
      case 'klaxon': return P('horn_car', { ...q, gain: g }); case 'passage': return P('swing', { ...q, gain: g, rate: 0.5 }); case 'petarade': return P('gun_pistol', { ...q, gain: 0.12, rate: 0.6, cut: 1800 });
      case 'pas': case 'pas_terre': if (r > 0.85 && film) return null; ears.step(f === 'pas' ? 'road' : 'dirt', { ...q, gain: 1 + g }); return P('fall', { ...q, gain: g * 0.5, rate: 1.3 });      // (single steps are told by the feet: see step())
      case 'swish': if (g === 0.45 && r < 0.75) return null; return P('swing', { ...q, gain: g * 1.7, rate: clamp(r, 0.6, 1.4) });
      case 'poing': P('punch', { ...q, gain: g * 1.1, rate: clamp(r, 0.8, 1.25) }); return null; case 'pied': return P('punch', { ...q, gain: g * 1.2, rate: 0.82 }); case 'corps': return P('fall', { ...q, gain: g * 0.6, rate: 1.25 }); case 'chute': return P('fall', { ...q, gain: g }); 
      case 'bequille': return r < 0.9 ? P('ui_no', { bus: 'face' }) : P('click', { ...q, gain: 1.6, rate: 0.55 });
      case 'demarrage': if (g < 0.5) { P('swing', { gain: 0.7 }); return P('wood', { gain: 0.3, rate: 1.3 }); } if (roam && roam.mode === 'pied' && r === 1) { P('reload', { gain: 0.9 }); return P('rocket', { gain: 0.3, rate: 1.7, late: 0.3 }); } if (r > 1.1) { P('pump', { gain: 1, late: 0.12 }); return P('ui_cash', { bus: 'face' }); } if (r < 0.7) return P('start_truck', { ...q, gain: 1, rate: 0.85 }); if (roam && roam.mode === 'moto') return voice('demarrage', { gain: g * 0.5 }); if (roam && roam.mode === 'auto') { P('door', { gain: 0.8 }); return P('start_car', { gain: 0.9, late: 0.45 }); } P('door', { gain: 0.8, rate: 0.9 }); return P('click', { gain: 1.4, rate: 0.6, late: 0.4 });
      case 'carillon': return P(r < 0.8 ? 'ui_no' : 'ui_ok', { bus: 'face', late: o.dans || 0 }); case 'cri': case 'grunt': return voice(f, o);
      default: return ears.get(nom) && P(nom, { ...q, gain: g, rate: r });
    }
  }
  const cannon = (t) => { const q = t ? { x: t.x, y: 2, z: t.z } : {}; ears.duck(0.2, 0.5); return P('cannon', { ...q, ref: 30, send: 0.7 }); };
  // damage told by the crash simulation: k from 0 to 1
  function event(kind, k = 0.5, pan = 0) { if (kind === 'explosion') { if (now() - boomT > 0.3) { boomT = now(); ears.boom({ gain: 0.8 + 0.3 * k }); } } else if (kind === 'frotte') P('hit_metal', { gain: 0.3 + 0.4 * k, rate: 0.7, pan }); else if (kind === 'tonneau') ears.crash(0.35 + 0.35 * k, { pan }); else ears.crash(clamp(k, 0.05, 1), { pan }); }

  // ---- the old sound object keeps its doors; behind them are the new sounds
  const start0 = sound.start.bind(sound); sound.charger = async function () { const c = this.ctx; this.buf = {}; this.familles = {}; this.fxPret = true; this.pret = true; this.tPret = c.currentTime; this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, c.currentTime, 0.3); voices(); };
  function voices() { import('../src/ajzz.js').then(({ AJZZ }) => { for (const cat of Object.keys(AJZZ)) sound.voix[cat] = AJZZ[cat]; return fetch(new URL('../sons/ajzz/liste.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)).then((L) => { if (L) for (const cat of Object.keys(AJZZ)) AJZZ[cat].forEach((l, i) => { const f = cat + '_' + (i + 1) + '.mp3'; if (l.b || !L.includes(f)) return; fetch(new URL('../sons/ajzz/' + f, import.meta.url)).then((r) => r.arrayBuffer()).then((a) => sound.ctx.decodeAudioData(a)).then((b) => { l.b = b; }).catch(() => {}); }); }); }).catch(() => {}); }
  sound.start = () => { if (sound.ctx) { if (sound.ctx.state !== 'running') sound.ctx.resume(); return; } start0(); if (!sound.ctx) return; clearInterval(sound.radioTour); ears.attach(sound.ctx).catch((e) => console.warn('sounds', e.message)); fetchOld(); radio.begin(); };
  sound.play = legacy; sound.joue = (f, o) => legacy(f, { sortie: 'film', ...o }); sound.event = event; sound.update = () => {}; sound.setMuted = (m) => { sound.muted = m; ears.mute(m); if (sound.master) sound.master.gain.value = m ? 0 : 0.7; radio.mute(m); };
  // the pause menu: the street falls silent, the radio goes on softly behind it
  sound.suspend = () => pause(true); sound.resume = () => pause(false); function pause(on) { paused = on; if (window.speechSynthesis) speechSynthesis.cancel(); if (!ears.ctx) return; const o = ears.out; if (o.sfx) for (const n of [o.sfx, o.bed]) n.gain.setTargetAtTime(on ? 0 : ears.level.fx, ears.ctx.currentTime, 0.08); if (on) ears.hush(); radio.behind(on); }
  const sleep = (on) => { const c = ears.ctx; if (!c) return; if (on) { radio.sleep(true); c.suspend(); } else { c.resume(); radio.sleep(false); } }; document.addEventListener('visibilitychange', () => sleep(document.hidden)); 
  // some phones only let sound begin, or go on after a call, at a touch
  for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => { const c = ears.ctx; if (c && c.state !== 'running' && !document.hidden) c.resume(); if (c) radio.wake(); }, { passive: true });
  // every button answers
  addEventListener('click', (e) => { const b = e.target && e.target.closest && e.target.closest('button'); if (b && ears.ready) P('ui_tick', { bus: 'face', gain: b.classList.contains('main') ? 1.5 : 1 }); }, true);

  // every explosion one sees is heard where it is
  const blast = vfx.spawnExplosion; vfx.spawnExplosion = (x, y, z, k = 1.2, ...rest) => { if (now() - boomT > 0.07) { boomT = now(); ears.boom({ x, y, z, gain: clamp(0.5 + k * 0.35, 0.6, 1.15) }); } return blast(x, y, z, k, ...rest); };

  // ---- hooks into the free roam: who shoots, whose helicopter, which gun
  function join(r, w, c) {
    roam = r; world = w; crash = c; const F = r.forces, W = r.weapons, G = r.gun; r.bruit = { regler() {} };
    if (F) { for (const n of ['fireNpcShot']) { const f = F[n].bind(F); F[n] = (npc, ...a) => { at = { x: npc.x, y: (npc.y || 0) + 1.4, z: npc.z }; try { return f(npc, ...a); } finally { at = null; } }; } }
    if (W) { const s0 = W._synth.bind(W); W._synth = (kind, ro) => { if (kind === 'gun') ears.shot('pistol', { gain: 1 }); else if (kind === 'rpg') { P('rocket', { gain: 1, send: 0.6 }); ears.duck(0.4, 0.3); } else { s0(kind, ro); if (kind === 'kame_fire') { P('thunder', { gain: 0.9, rate: 1.2 }); ears.duck(0.25, 1.4); } } }; }
    if (G) { G.son = { pret: true, init: () => true, regler: (on, om, v, vol = 1) => { heli.on = on; heli.om = om; heli.v = v; heli.vol = vol; }, rafale: () => ears.shot('heavy', { gain: 0.8 }), depart: () => { P('rocket', { gain: 1 }); } }; const hit = G.coup.bind(G); G.coup = (p, d) => { at = { x: p.x, y: p.y, z: p.z }; try { return hit(p, d); } finally { at = null; } }; }
    const paid = r.gagner.bind(r); let paidT = -9; r.gagner = (v) => { paid(v); if (v >= 200 && now() - paidT > 1.2) { paidT = now(); P('ui_cash', { bus: 'face', gain: 0.8 }); } };
  }
  const heli = { on: false, om: 0, v: 0, vol: 1 };

  // ---- one vehicle's engine: revs climb through the gears, drop at each change, and fall when the throttle is let go
  const gears = new Map();
  function motor(key, make, v, push, dt, o) {
    const B = BOX[make] || BOX.car; let m = gears.get(key); if (!m) gears.set(key, (m = { f: B.lo, g: 0, v, load: 0, a: 0, cut: 0 })); m.seen = T; const a = Math.abs(v); m.a += ((a - m.v) / Math.max(dt, 0.004) - m.a) * Math.min(1, dt * 6); m.v = a; let g = m.g; while (g < B.up.length - 2 && a > B.up[g + 1] * 1.04) g++; while (g > 0 && a < B.up[g] * 0.82) g--; if (g !== m.g) { if (g > m.g && push > 0.2) m.cut = 0.16; m.g = g; }
    m.cut -= dt; const lo = B.up[g], hi = B.up[g + 1], k = clamp((a - lo * 0.45) / (hi * 1.02 - lo * 0.45), 0, 1), idle = a < 0.7, f = idle ? B.lo * (1 + push * 1.5) : Math.max(B.lo * 1.12, B.lo + (B.hi - B.lo) * (0.13 + 0.87 * k) * (0.86 + 0.14 * push)); m.f += (f - m.f) * Math.min(1, dt * (f > m.f ? 7 : m.cut > 0 ? 13 : 5)); const load = m.cut > 0 ? 0.05 : idle ? push * 0.7 : clamp(Math.max(push, m.a / 4), 0, 1); m.load += (load - m.load) * Math.min(1, dt * 14);
    ears.engine(key, make, m.f, m.load, o); return m;
  }

  // ---- the vehicles of the street: the nearest few run, with the pitch of coming and going; the drivers use their horns, as everywhere here
  let hornT = 1, near4 = [], pickT = 0; const LANES = TOUCH ? 3 : 5;
  function street(dt, x, z, k = 1) {
    if (!world || !world.traffic) return; pickT -= dt; if (pickT <= 0) { pickT = 0.25; near4 = []; for (const c of world.traffic) { if (c.body || c.explose) continue; world.road.at(c.s, A); const cx = A.x + Math.cos(A.th) * c.d, cz = A.z - Math.sin(A.th) * c.d, d = Math.hypot(cx - x, cz - z); if (d < 62) near4.push([d, c]); } near4.sort((a, b) => a[0] - b[0]); near4.length = Math.min(near4.length, LANES); }
    for (const [, c] of near4) { world.road.at(c.s, A); const cx = A.x + Math.cos(A.th) * c.d, cz = A.z - Math.sin(A.th) * c.d, v = Math.abs(c.cur ?? c.v ?? 0), s = (c.cur ?? 0) * (c.dir || 1), kind = kindOf(c), make = MAKE[kind] || 'car', dx = cx - ears.ear.x, dz = cz - ears.ear.z, d = Math.hypot(dx, dz) || 1, vr = ((Math.sin(A.th) * s - ears.ear.vx) * dx + (Math.cos(A.th) * s - ears.ear.vz) * dz) / d, B = BOX[make] || BOX.auto; if (!c._ear) c._ear = 't' + Math.floor(rnd() * 1e9).toString(36);
      const pos = { x: cx, y: 0.7, z: cz, ref: make === 'truck' ? 6 : 4, roll: 1.2, one: true, gain: (make === 'erick' ? 0.12 : 0.62) * k, send: 0.08 }; if (!c._gear) c._gear = {}; const g = B.up, i = g.findIndex((u) => v < u), hi = i < 1 ? g[1] : g[i], f = (v < 0.6 ? B.lo : B.lo + (B.hi - B.lo) * 0.52 * clamp(v / hi, 0.25, 1)) * (343 / (343 + clamp(vr, -60, 60))); ears.engine(c._ear, make === 'erick' ? 'auto' : make, f, clamp(v / 14, 0.15, 0.6), pos);
      if (d < 40 && v > 6) ears.hold(c._ear + 'r', 'road', { x: cx, y: 0.2, z: cz, ref: 3, roll: 1.3, gain: clamp(v / 26, 0, 0.7) * k, rate: 0.8 + v / 50 }); }
    hornT -= dt; if (hornT < 0 && near4.length) { hornT = 1.6 + rnd() * 5.5; const [, c] = near4[Math.floor(rnd() * near4.length)]; honk(c, 0.55 * k); if (rnd() < 0.3) { const q = near4[Math.floor(rnd() * near4.length)][1]; honk(q, 0.45 * k, 0.4 + rnd() * 0.5); } }
  }
  function honk(c, gain = 0.6, late = 0) { world.road.at(c.s, A); P(HORN[kindOf(c)] || 'horn_car', { x: A.x + Math.cos(A.th) * c.d, y: 1, z: A.z - Math.sin(A.th) * c.d, ref: 7, roll: 1.1, gain, late, send: 0.4, wild: 0.06 }); }

  // ---- the air of the town, by the hour, the weather, the height and how near the road is
  const next = { crow: 3, dog: 6, bell: 18, cow: 4, cycle: 9 }; let roadD = 0;
  function town(dt, x, y, z, k = 1) {
    if (roam && roam.ou && roam.ou.d !== undefined && T % 0.4 < dt) roadD = Math.abs(roam.ou.d); const high = clamp((y - 6) / 40, 0, 1), day = 1 - air.night, st = clamp(1 - (roadD - 8) / 90, 0.35, 1), rain = air.rain || 0;
    ears.hold('city', 'amb_city', { bus: 'bed', gain: 1.9 * k * st * (0.35 + 0.65 * day) * (1 - 0.55 * high) * (1 - 0.35 * Math.min(1, rain)), ease: 0.6, cut: 20000 - 13000 * high }); if (air.night > 0.5 && !rain) ears.hold('night', 'amb_night', { bus: 'bed', gain: 0.85 * k * (1 - 0.7 * high), ease: 0.8 });
    ears.hold('breeze', 'amb_wind', { bus: 'bed', gain: k * (0.24 + 0.3 * clamp((roadD - 20) / 60, 0, 1) + 0.6 * high) * (1 + rain * 0.6), ease: 0.6 }); if (rain) ears.hold('rain', 'amb_rain', { bus: 'bed', gain: 0.8 * Math.min(1.3, rain) * k, ease: 0.8 });
    const spot = (n, o, r0, r1, h, e) => { const a = rnd() * 6.283, d = r0 + rnd() * (r1 - r0); P(n, { x: x + Math.cos(a) * d, y: h, z: z + Math.sin(a) * d, ref: 14, roll: 1, send: 0.45, ...o }); return e[0] + rnd() * (e[1] - e[0]); };
    if ((next.crow -= dt) < 0) next.crow = day > 0.5 && !rain ? (rnd() < 0.5 && spot('crow', { gain: 0.5, late: 0.5 }, 18, 50, 9, [0, 0]), spot('crow', { gain: 0.7 }, 15, 50, 9, [5, 16])) : 8; if ((next.dog -= dt) < 0) next.dog = (rnd() < 0.7 && spot('dog', { gain: 0.5, late: 0.35 }, 45, 80, 1, [0, 0]), spot('dog', { gain: 0.6 }, 40, 80, 1, day > 0.5 ? [25, 60] : [7, 20])); if ((next.cycle -= dt) < 0) next.cycle = roadD < 40 && day > 0.4 ? spot('bell_cycle', { gain: 0.55 }, 12, 32, 1, [12, 34]) : 12;
    if ((next.bell -= dt) < 0) { next.bell = 70 + rnd() * 90; if (day > 0.4) P('temple', { x: x + 60, y: 6, z: z - 80, ref: 40, roll: 0.8, gain: 0.8, send: 0.5 }); }
    if ((next.cow -= dt) < 0) { next.cow = 7 + rnd() * 12; const L = life(); let b = null, bd = 34; if (L) for (const h of L.herds) for (const o of h.list) { const p = h.f.stored[o.i]; if (!p) continue; const d = Math.hypot(p[0] - x, p[2] - z); if (d < bd && rnd() < 0.6) { bd = d; b = [h.name, p[0], p[1], p[2]]; } } if (b) beast(b[0], { x: b[1], z: b[3] }, 0); }
  }
  function beast(kind, o, loud = 0) { P(/cow|buffalo/.test(kind) ? 'cow' : /goat/.test(kind) ? 'goat' : 'dog', { x: o.x, y: 1, z: o.z, ref: 6, gain: loud ? 1.1 : 0.7, rate: /buffalo/.test(kind) ? 0.8 : 1, send: 0.3 }); }

  // ---- the hero's own feet: st, how hard this step lands
  let stepT = -9; function step(st) { if (now() - stepT < 0.13) return; stepT = now(); const j = roam.j, wet = (air.rain || 0) > 0 && (j.y || 0) < 3; ears.step((j.y || 0) > 0.5 && (roam.sup || 0) > 0.5 && roam.sup < 2.4 ? 'metal' : wet ? 'wet' : Math.abs((roam.ou || { d: 0 }).d) < 12.5 || (roam.sup || 0) > 2.4 ? 'road' : 'dirt', { gain: st < 0.9 ? 0.2 : clamp(0.32 + st * 0.11, 0.3, 1.05), rate: 1 }); }

  // ---- once a picture. s: { mode, dt, input: { gas, brake, steer, nos } }
  let mode = '', skidWas = 0, jetWas = 0, heart = 0, pv = 0, said = 0, vMax = 0; const last = { x: 0, z: 0, vx: 0, vz: 0 };
  function frame(camera, s) {
    const dt = Math.min(0.1, s.dt); T += dt; radio.frame(dt, s.mode); if (!ears.ctx || !ears.ready || paused || ears.ctx.state !== 'running') return; ears.listen(camera, dt); ears.pace(s.mode === 'car' ? sound.slow ?? 1 : 1); const e = ears.ear;
    if (s.mode === 'title') { town(dt, e.x, e.y, e.z, 0.55); street(dt, e.x, e.z, 0.7); ears.sweep(dt); return; } if (!roam) return; if (s.mode !== mode) { change(mode, s.mode); mode = s.mode; }
    const I = s.input, car = mode === 'car', V = car ? world.p : mode === 'auto' ? roam.auto : mode === 'moto' ? roam.moto : mode === 'tank' ? roam.forces && roam.forces.tank : null, v = V ? Math.abs(V.v || 0) : 0; if (car) roadD = Math.abs(world.p.d);
    town(dt, e.x, e.y, e.z, V ? 0.62 : 1); street(dt, e.x, e.z, V ? 0.8 : 1); ears.echo(roadD < 10 ? 0.55 : roadD < 26 ? 0.7 : 0.15);
    if (V && !(car && crash && crash.playerDyn && crash.pb && crash.pb.explose)) {
      const legs = mode === 'moto' && (V.kind === 'cycle' || V.kind === 'pedicab'), ride = V.kind || V.skin, make = mode === 'moto' ? (ride === 'moped' || ride === 'scooter' ? 'auto' : ride === 'bullet' ? 'thump' : 'rx') : mode === 'tank' ? 'tank' : car ? 'jeep' : V.kind ? MAKE[V.kind] || 'car' : 'car', gas = clamp(I.gas, 0, 1), dead = V.wrecked || (car && crash && crash.playerDyn); if (legs) wheels('me', V, v, gas, dt); else if (!dead) motor('me', make, v, Math.max(gas, I.nos ? 1 : 0), dt, { gain: mode === 'moto' ? 0.62 : 0.68, cut: 1.1, send: 0.10 });
      const off = !car && roadD > 12, k = v / 40; if (v > 1.5) { ears.hold('tyres', 'road', { gain: Math.pow(clamp(k, 0, 1), 0.9) * 0.75 * (off ? 0.5 : 1), rate: 0.7 + k * 0.8 }); if (off) ears.hold('gravel', 'skid_dirt', { gain: clamp(v / 22, 0, 0.5), rate: 0.8 }); } if (v > 14) ears.hold('rush', 'wind', { gain: Math.pow(clamp((v - 12) / 40, 0, 1), 1.3) * (mode === 'moto' ? 0.95 : 0.6), rate: 0.8 + k * 0.4 }); if ((air.rain || 0) && v > 3) ears.hold('spray', 'amb_rain', { gain: clamp(v / 30, 0, 0.5), rate: 1.2 });
      // grip: how far the wheels point or slide away from where the car goes, and how hard it brakes
      let slip = 0; if (mode !== 'tank') { const X = car ? 0 : V.x, Z = car ? 0 : V.z; if (!car) { const vx = (X - last.x) / dt, vz = (Z - last.z) / dt, sp = Math.hypot(vx, vz); if (sp > 5 && sp < 90) slip = Math.abs(vx * Math.cos(V.th) - vz * Math.sin(V.th)) / 6; last.x = X; last.z = Z; const turn = Math.abs(V.braquage || I.steer || 0) * v * v; slip = Math.max(slip, clamp((turn - 170) / 420, 0, 0.7)); } else slip = Math.max(sound.skid || 0, clamp((Math.abs(world.p.steer || 0) * v - 17) / 26, 0, 0.6)); if (I.brake && v > 7) slip = Math.max(slip, clamp((v - 5) / 20, 0.2, 0.9)); }
      skidWas += (clamp(slip, 0, 1) - skidWas) * Math.min(1, dt * 10); if (skidWas > 0.08) ears.hold('skid', off ? 'skid_dirt' : skidWas > 0.62 ? 'skid_hard' : 'skid', { gain: (off ? 0.9 : 0.75) * Math.pow(skidWas, 0.8) * ((air.rain || 0) ? 0.45 : 1) * (mode === 'moto' ? 0.7 : 1), rate: (mode === 'moto' ? 1.12 : 0.92) + 0.14 * k, send: 0.25 }); if (I.nos) ears.hold('nitro', 'rocket_fly', { gain: 0.5, rate: 1.25 });
      if (mode === 'tank' && v > 0.3) ears.hold('tracks', 'tracks', { gain: clamp(v / 8, 0.2, 1), rate: clamp(v / 6, 0.4, 1.6) }); if (I.horn) honkMe();
    }
    if (car || mode === 'auto' || mode === 'moto') { const g = clamp(sound.grind || 0, 0, 1); if (g > 0.05) ears.hold('grind', 'scrape', { gain: g * 0.9, send: 0.2 }); } if ((sound.fire || 0) > 0.03) ears.hold('fire', 'fire', { gain: clamp(sound.fire, 0, 1) * 0.9 }); if ((sound.steam || 0) > 0.05) ears.hold('steam', 'wind', { gain: 0.35 * clamp(sound.steam, 0, 1), rate: 2.2 });
    // the helicopter, one's own or the one that hunts; the jetpack; the wind of a fall
    const h = roam.gun && roam.gun.hel; if (h && !h.detruit && h.om > 0.03) { const own = mode === 'heli'; ears.hold('rotor', 'rotor', { ...(own ? {} : { x: h.x, y: h.y, z: h.z, ref: 14 }), gain: 0.95 * Math.min(1, h.om * 1.4), rate: 0.35 + 0.65 * h.om + (own ? clamp(h.v || 0, 0, 40) * 0.003 : 0), send: 0.2 }); } const E = roam.forces && roam.forces.heli; if (E) ears.hold('rotor2', near(E, e.x, e.z) > 90 ? 'rotor_far' : 'rotor', { x: E.x, y: E.y, z: E.z, ref: 20, roll: 0.9, gain: 0.9, rate: 0.96, send: 0.35 });
    const j = roam.j; if (!car && mode === 'pied') { const fly = roam.jet && roam.jet.t > 0 && j.y > (roam.sup || 0) + 0.4; if (fly) ears.hold('jet', 'rocket_fly', { gain: 0.6, rate: 1.05 + clamp(j.vy || 0, -4, 8) * 0.02 }); else if (jetWas) P('swing', { gain: 0.8, rate: 0.5 }); jetWas = fly; if ((j.vy || 0) < -9) ears.hold('rush', 'wind', { gain: clamp((-j.vy - 8) / 22, 0, 0.9), rate: 1.1 }); }
    { const t = roam.forces && roam.forces.tank; if (t && mode !== 'tank' && near(t, e.x, e.z) < 110) { ears.engine('tank2', 'tank', 42 + Math.abs(t.v || 0) * 5, 0.5, { x: t.x, y: 1.2, z: t.z, ref: 9, gain: 0.95, send: 0.25 }); if (Math.abs(t.v || 0) > 0.4) ears.hold('tracks2', 'tracks', { x: t.x, y: 0.4, z: t.z, ref: 7, gain: 0.8, rate: clamp(Math.abs(t.v) / 6, 0.4, 1.4) }); } }
    for (const r of (roam.weapons && roam.weapons.rockets) || []) ears.hold('rk' + (r._e || (r._e = rnd())), 'rocket_fly', { x: r.x, y: r.y, z: r.z, ref: 9, gain: 0.9 });
    // hurt: the blow is felt low in the body, and the heart is heard when little is left
    if (!car && j) { if (pv && j.pv < pv - 1.5) P('fall', { gain: clamp((pv - j.pv) / 40, 0.25, 0.8), rate: 1.15 }); pv = j.pv; const low = j.pv / (j.maxPv || 250); if (low < 0.3 && j.pv > 0 && (heart -= dt) < 0) { heart = 0.62 + low * 1.4; P('heart', { bus: 'face', gain: 1.1 - low * 2 }); } }
    // what the car says, as in the original; never on foot
    sound.aPied = !car && mode !== 'auto'; if ((car || mode === 'auto') && sound.voixOn && T - said > 1) { said = T; if (!sound.aParle) sound.aParle = sound.say('debut', true) || sound.aParle; else { if (v > 45 && vMax <= 45) sound.say('vitesse'); if (v < 1.5 && vMax > 24 && I.brake) sound.say('frein'); if (v > 8 && T - (sound.talkT || 0) > 34) { sound.talkT = T; sound.say(rnd() < 0.35 ? 'swad' : 'calme'); } } vMax = v; }
    for (const [k, m] of gears) if (T - m.seen > 2) gears.delete(k); ears.sweep(dt);
  }
  // a cycle: the chain in its case and the mudguards while one pushes, the pawls of the freewheel as soon as one stops, a breath now and then in a sprint
  let puff = 0; function wheels(id, V, v, gas, dt) { const free = V.coast > 0.05 || !gas; if (v > 0.5) ears.hold(id + 'c', 'chain', { gain: clamp(v / 8, 0.12, 0.8) * (free ? 0.35 : 0.8), rate: clamp(0.55 + v / 9, 0.6, 1.7) }); if (free && v > 0.7) ears.hold(id + 'f', 'freewheel', { gain: 0.55, rate: clamp(v / 5, 0.3, 2.2) }); if ((V.effort || 0) > 0.75 && (puff -= dt) < 0) { puff = 0.62; P('breath', { gain: 0.35 * V.effort }); } }
  let hornMe = -9; function honkMe() { if (now() - hornMe < 0.45) return; hornMe = now(); P(mode === 'moto' ? (roam.mounts && roam.mounts.legs ? 'bell_cycle' : 'horn_bike') : mode === 'tank' ? 'horn_truck' : (mode === 'auto' && roam.auto && roam.auto.look && HORN[roam.auto.look.glbKey]) || 'horn_car_2', { gain: 0.9, send: 0.5, wild: 0 }); }
  function change(a, b) { if (a && a !== 'title' && b === 'pied' && a !== 'moto' && !(roam && roam.boarding)) P('door', { gain: 0.6 }); gears.delete('me'); last.x = last.z = 0; radio.scene(b); }

  return { ears, radio, play: P, frame, join, step, beast, honk: honkMe, honkOf: honk, set air(v) { air = v; }, get air() { return air; }, thunder: (k = 1) => P('thunder', { gain: 0.75 * k + 0.25, late: 0.25 + rnd() * 1.6, send: 0.3, bus: 'bed', wild: 0.1 }), hit: (n, g, r, p) => P(n, { x: p.x, y: p.y ?? 0.8, z: p.z, gain: g, rate: r, ref: 7, send: 0.25 }), win: (ok) => P(ok ? 'ui_win' : 'ui_lose', { bus: 'face' }) };
}
