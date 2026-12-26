// Everything one hears, in both games. The recordings come in one file (assets/snd/bank.bin, made by blender/sounds.py). A sound has a place in the town: it is
// softer, duller and later the further away it is, comes from its side, and the housefronts answer it. Engines run through their revs and gears.
import { asset, TOUCH } from './core.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, rnd = Math.random, MAX = TOUCH ? 30 : 52;

export function createEars() {
  let ctx = null, B = null, raw = null, room = null, sfx, low, bed, music, face, wet, limit, all, muted = false, slow = 1, level = { fx: 1, music: 1 }, duckT = 0, ready = false, waiting = [];
  const buf = new Map(), many = new Map(), last = new Map(), voices = [], loops = new Map(), ear = { x: 0, y: 2, z: 0, rx: 1, rz: 0, vx: 0, vz: 0 };
  const node = (kind, v) => { const n = ctx['create' + kind](); if (v !== undefined && n.gain) n.gain.value = v; return n; }, to = (p, v, t = 0.06, at = 0) => { if (Number.isFinite(v)) p.setTargetAtTime(v, ctx.currentTime + at, t); };      // a bad number must never stop the picture
 

  // ---- the desk: effects, the air of the town, music and the interface; a limiter so that a big bang stays big without tearing
  function attach(c, out) {
    ctx = c; all = node('Gain', muted ? 0 : 1); limit = ctx.createDynamicsCompressor(); limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 14; limit.attack.value = 0.002; limit.release.value = 0.16; all.connect(limit); limit.connect(out || ctx.destination);
    sfx = node('Gain', level.fx); low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 20000; low.Q.value = 0.4; sfx.connect(low); low.connect(all); bed = node('Gain', level.fx); bed.connect(all); face = node('Gain', level.fx); face.connect(all); music = node('Gain', level.music); music.connect(all);
    wet = node('Gain', 1); room = node('Gain', 0.5); room.connect(sfx); return load();
  }
  async function load() {
    const [j, b] = await Promise.all([fetch(asset('snd/bank.json')).then((r) => r.json()), fetch(asset('snd/bank.bin')).then((r) => { if (!r.ok) throw new Error('sounds ' + r.status); return r.arrayBuffer(); })]); B = j.sounds; raw = b;
    for (const n in B) { const f = n.replace(/_\d+$/, ''); if (f !== n) { if (!many.has(f)) many.set(f, []); many.get(f).push(n); } }
    get('ir_street').then((a) => { if (a) { const v = ctx.createConvolver(); v.buffer = a.b; wet.connect(v); v.connect(room); } }); ready = true; for (const f of waiting) f(); waiting = [];
    // the rest is unpacked bit by bit, what is needed first comes first
    const order = Object.keys(B).sort((a, b) => first(a) - first(b)); for (let i = 0; i < 2; i++) (async () => { while (order.length) { await get(order.shift()); await new Promise((r) => setTimeout(r, 12)); } })();
  }
  const WANT = /^(step_road|step_dirt|swing|punch|fall|ui_|crash_|eng_car|eng_rx|gun_|boom|skid)/, first = (n) => (WANT.test(n) ? 0 : n.startsWith('amb') ? 2 : 1);
  function get(n) {
    const h = buf.get(n); if (h) return h.then ? h : Promise.resolve(h); const e = B && B[n]; if (!e) return Promise.resolve(null);
    const p = new Promise((ok) => { const done = (b) => { const d = b.getChannelData(0); let k = 0; while (k < d.length && Math.abs(d[k]) < 0.0012) k++; const s = k / b.sampleRate, a = { b, at: e.loop ? s + 0.03 : Math.max(0, s - 0.001), len: e.s, loop: !!e.loop, f: e.f || 0 }; buf.set(n, a); ok(a); }, no = () => { buf.set(n, { b: null }); ok(null); }; try { const q = ctx.decodeAudioData(raw.slice(e.o, e.o + e.n), done, no); if (q && q.catch) q.catch(() => {}); } catch (x) { no(); } }); buf.set(n, p); return p;
  }
  const has = (n) => { const a = buf.get(n); return a && a.b ? a : (a || get(n), null); };
  // a different take each time
  function take(n) { const L = many.get(n); if (!L || (B && B[n])) return n; let k = Math.floor(rnd() * L.length); if (L.length > 1 && k === last.get(n)) k = (k + 1) % L.length; last.set(n, k); return L[k]; }

  const place = (x, y, z, ref, roll) => { const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, y - ear.y, dz), l = Math.hypot(dx, dz) || 1; return { d, g: ref / (ref + roll * Math.max(0, d - ref)), pan: clamp((dx * ear.rx + dz * ear.rz) / l * (1 - Math.exp(-d / 2.5)), -1, 1) * 0.82, cut: 21000 * Math.exp(-d / 75) + 420 }; };
  // o: x, y, z (or none: right here), gain, rate, ref (how far it is at full loudness), roll (how fast it fades), late, send (to the echo), bus, wild (spread of pitch)
  function play(name, o = {}) {
    if (!ctx || muted || ctx.state !== 'running' || !ready) return null; const n = take(name), a = has(n); if (!a) return null; const { gain = 1, rate = 1, ref = 7, roll = 1, late = 0, send = 0.22, wild = 0.05, cut = 0 } = o;
    let g = gain, pan = -(o.pan || 0), wait = late, lp = cut || 20000, echo = send; if (o.x !== undefined) { const p = place(o.x, o.y ?? 1, o.z, ref, roll); g *= p.g; pan = p.pan; lp = Math.min(lp, p.cut); if (p.d > 12) wait += p.d / 343; echo *= 1 + Math.min(1.6, p.d / 45); }
    if (g < 0.006) return null; if (voices.length >= MAX) { let w = 0; for (let i = 1; i < voices.length; i++) if (voices[i].g < voices[w].g) w = i; if (voices[w].g >= g) return null; const v = voices.splice(w, 1)[0]; try { to(v.n.gain, 0, 0.012); v.s.stop(ctx.currentTime + 0.05); } catch (e) { /* over already */ } }
    const s = ctx.createBufferSource(), G = node('Gain', g), t = ctx.currentTime + wait; s.buffer = a.b; const r = rate * (1 + (rnd() - 0.5) * 2 * wild); s.playbackRate.value = r * (o.bus === 'face' ? 1 : pace()); let end = s; if (lp < 15000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.3; end.connect(f); end = f; } end.connect(G); end = G; if (Math.abs(pan) > 0.02 && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; end.connect(p); end = p; }
    end.connect(o.bus === 'face' ? face : o.bus === 'bed' ? bed : sfx); if (echo > 0.01 && o.bus !== 'face') { const w = node('Gain', echo); G.connect(w); w.connect(wet); } s.start(t, a.at, a.len + 0.04); const v = { s, n: G, g, r, name: n }; voices.push(v); s.onended = () => { const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); }; return v;
  }
  const pace = () => 0.42 + 0.58 * slow;

  // ---- what goes on sounding: set again and again, silent ones are put away
  // key: whose sound it is; o: gain, rate, cut, x y z, ref, roll, bus, send
  function hold(key, name, o) {
    if (!ctx || !ready) return; let l = loops.get(key); let g = o.gain, pan = -(o.pan || 0), cut = o.cut || 20000; if (o.x !== undefined) { const p = place(o.x, o.y ?? 1, o.z, o.ref ?? 6, o.roll ?? 1); g *= p.g; pan = p.pan; cut = Math.min(cut, p.cut); }
    if (!l || l.name !== name) { if (g < 0.004) return; const a = has(name); if (!a) return; if (l) drop(key, l, 0.05); const s = ctx.createBufferSource(); s.buffer = a.b; s.loop = true; s.loopStart = a.at; s.loopEnd = a.at + a.len; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = cut; const G = node('Gain', 0), p = ctx.createStereoPanner ? ctx.createStereoPanner() : node('Gain', 1); s.connect(f); f.connect(G); G.connect(p); p.connect(o.bus === 'bed' ? bed : sfx); if (o.send) { const w = node('Gain', o.send); G.connect(w); w.connect(wet); } s.start(ctx.currentTime, a.at + rnd() * a.len); if (p.pan) p.pan.value = pan; l = { name, s, f, G, p, idle: 0 }; loops.set(key, l); }
    const k = o.ease ?? 0.06; to(l.G.gain, g, k); to(l.s.playbackRate, clamp((o.rate ?? 1) * (o.bus === 'bed' ? 1 : pace()), 0.05, 4), Math.min(k, 0.05)); to(l.f.frequency, clamp(cut, 60, 20000), 0.06); if (l.p.pan) to(l.p.pan, pan, 0.06); l.seen = true; l.g = g;
  }
  function drop(key, l, k = 0.12) { loops.delete(key); to(l.G.gain, 0, k); try { l.s.stop(ctx.currentTime + k * 6); } catch (e) { /* over */ } }
  function sweep(dt) { for (const [key, l] of loops) { if (!l.seen) { drop(key, l); continue; } l.seen = false; l.idle = l.g < 0.004 ? l.idle + dt : 0; if (l.idle > 1.2) drop(key, l); } }
  // an engine at f firings a second. load 0 (rolling) to 1 (full throttle): brighter and louder
  function engine(key, kind, f, load, o) {
    const L = many.get('eng_' + kind); if (!L) return; let i = 0; while (i < L.length - 1 && B[L[i + 1]].f <= f) i++; const f0 = B[L[i]].f, f1 = i < L.length - 1 ? B[L[i + 1]].f : 0, k = f1 ? clamp(Math.log(f / f0) / Math.log(f1 / f0), 0, 1) : 0, cut = (o.cut || 1) * (700 + f * 26 * (0.35 + 0.65 * load) + 2600 * load), g = o.gain * (0.5 + 0.5 * load), w = k < 0.12 ? 0 : k > 0.88 ? 1 : k;
    if (o.one) { const n = w > 0.5 ? i + 1 : i; hold(key, L[n], { ...o, gain: g, rate: f / B[L[n]].f, cut }); return; }
    if (w < 1) hold(key + (i % 2), L[i], { ...o, gain: g * Math.cos(w * 1.571), rate: f / f0, cut }); if (w > 0) hold(key + ((i + 1) % 2), L[i + 1], { ...o, gain: g * Math.sin(w * 1.571), rate: f / f1, cut });
  }
  // a very loud thing: for a moment everything soft steps back
  function duck(k = 0.35, s = 0.5) { if (!ctx) return; const t = ctx.currentTime; if (t < duckT) return; duckT = t + 0.12; for (const [n, v] of [[bed, level.fx], [music, level.music]]) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(v * k, t, 0.02); n.gain.setTargetAtTime(v, t + s, 0.35); } }
  // how much the walls answer: 0 the open ground, 1 a narrow lane
  let closed = 0.4; const echo = (k) => { closed += (k - closed) * 0.08; if (room) to(room.gain, 0.16 + 0.62 * closed, 0.3); };

  // ---- the loud things, put together from their parts
  const GUN = { pistol: ['gun_pistol', 0.8, 1], katta: ['gun_katta', 1, 1], rifle: ['gun_rifle', 0.8, 1], shotgun: ['gun_shotgun', 1, 1], heavy: ['gun_heavy', 0.95, 1], mg: ['gun_heavy', 0.7, 1.12] };
  function shot(kind, o = {}) {      // near: the shot itself; far away only the dull crack that rolls along the street is left
    const [n, g, r] = GUN[kind] || GUN.pistol, d = o.x === undefined ? 0 : Math.hypot(o.x - ear.x, o.z - ear.z), far = clamp((d - 28) / 60, 0, 1), k = o.gain ?? 1; if (far < 1) play(n, { ref: 16, roll: 1.1, send: 0.5, ...o, gain: g * k * (1 - far * 0.8), rate: r * (o.rate || 1) }); if (far > 0) play('gun_far', { ref: 40, roll: 1, send: 0.7, ...o, gain: k * far });
    if (!o.quiet && kind !== 'heavy' && kind !== 'mg' && d < 6) play('shell', { ...o, y: (o.y || 1) - 1, gain: 0.5, late: 0.42 + rnd() * 0.15, ref: 2, send: 0.05 }); if (d < 9) duck(0.55, 0.12);
  }
  function boom(o = {}) { const k = o.gain ?? 1, d = o.x === undefined ? 0 : Math.hypot(o.x - ear.x, o.z - ear.z); if (d < 110) { play('boom', { ref: 24, roll: 1, send: 0.75, wild: 0.08, ...o, gain: k }); if (d < 60) play('debris', { ref: 10, ...o, gain: 0.7 * k, late: 0.35, send: 0.2 }); } if (d > 45) play('boom_far', { ref: 90, roll: 0.8, send: 0.3, ...o, gain: 0.9 * k }); if (d < 40) duck(0.18, 0.7); }
  // sev 0 a scrape of the bumper .. 1 a wreck
  let crashT = 0; function crash(sev, o = {}) { const t = ctx ? ctx.currentTime : 0, big = sev > 0.6; if (t - crashT < (big ? 0.12 : 0.07)) return; crashT = t; play(big ? 'crash_big' : sev > 0.28 ? 'crash_mid' : 'crash_small', { ref: 9, send: 0.3, ...o, gain: 0.45 + 0.65 * sev, wild: 0.09 }); if (sev > 0.45) { play('glass', { ref: 7, ...o, gain: 0.35 + 0.5 * sev, late: 0.05 + rnd() * 0.06 }); play('debris', { ref: 8, ...o, gain: 0.5 * sev, late: 0.3 }); } if (big) duck(0.3, 0.4); }
  let trod = 0; function step(ground, o = {}) { const g = (o.gain ?? 1) * (trod++ % 2 ? 0.94 : 1.04); play('step_' + ground, { ref: 3, send: 0.10, wild: 0.07, ...o, gain: g }); if (ground !== 'dirt' && g > 0.9) play('step_grit', { ref: 3, send: 0, wild: 0.1, ...o, gain: g * 0.35 }); }
  function siren() {}      // (none: nobody in this town uses one)

  return {
    attach, play, hold, engine, sweep, shot, boom, crash, step, duck, echo, siren, get, has, ear, voices, loops, after: (f) => (ready ? f() : waiting.push(f)), get ctx() { return ctx; }, get ready() { return ready; }, get out() { return { sfx, bed, music, face, all, limit, wet }; }, get names() { return B ? Object.keys(B) : []; }, freq: (n) => (B && B[n] ? B[n].f : 0),
    listen(c, dt) { const e = c.matrixWorld.elements, k = dt > 0 ? 1 / dt : 0, x = e[12], z = e[14]; const vx = (x - ear.x) * k, vz = (z - ear.z) * k; if (Math.hypot(vx, vz) < 90) { ear.vx = mix(ear.vx, vx, 0.2); ear.vz = mix(ear.vz, vz, 0.2); } ear.x = x; ear.y = e[13]; ear.z = z; const l = Math.hypot(e[0], e[2]) || 1; ear.rx = e[0] / l; ear.rz = e[2] / l; },
    pace(k) { if (k === slow || !ctx) return; const was = slow; slow = k; if (k < 0.6 && was >= 0.6) play('swing', { rate: 0.22, gain: 1.6, bus: 'face' }); to(low.frequency, k < 0.98 ? 700 + 9000 * k * k : 20000, 0.08); for (const v of voices) if (v.s.playbackRate) to(v.s.playbackRate, v.r * pace(), 0.05); },
    volume(fx, mu) { if (fx !== undefined) level.fx = fx; if (mu !== undefined) level.music = mu; if (!ctx) return; for (const n of [sfx, bed, face]) to(n.gain, level.fx, 0.1); to(music.gain, level.music, 0.1); }, get level() { return level; },
    mute(m) { muted = m; if (all) to(all.gain, m ? 0 : 1, 0.08); }, hush() { for (const [k, l] of [...loops]) drop(k, l, 0.08); }, get muted() { return muted; },
  };
}
