// The radio: stations that play on whether one listens or not, as in a real town. A song is streamed when it is heard, never loaded with the game.
import { asset, APP, tune as tune0 } from './core.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), store = { get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } } };
const OFF = 'Radio off', RAGA = 'Yavatmal FM', LOUD = { title: 0.62, pied: 0.5, auto: 0.95, moto: 0.8, tank: 0.7, heli: 0.6, car: 0.95 };

export function createRadio(ears, sound, toast) {
  let S = [], songs = {}, now = -1, cue = null, started = false, mode = 'title', gain = null, tone = null, back = false, muted = false, wish = store.get('ytl.radio', ''), cut = new Map(), shown = '', told = 0, elT = 0; const A = [0, 1].map(() => { const a = new Audio(); a.preload = 'auto'; a.playsInline = true; return { a, g: null, song: null }; }); let on = 0;
  const list = fetch(asset('music/list.json')).then((r) => r.json()).then((j) => { songs = j.songs; S = j.stations.map((s, i) => ({ ...s, skew: (Date.now() / 1000 + i * 977 + Math.random() * 600) | 0 })).concat([{ name: RAGA, raga: true, songs: [] }]); if (tellMenu) tellMenu(); if (started) scene(mode, true); }, () => { S = [{ name: RAGA, raga: true, songs: [] }]; });
  let tellMenu = null; const T = () => ears.ctx.currentTime, to = (p, v, k = 0.12) => p.setTargetAtTime(v, T(), k);

  function begin() {      // inside the first touch: afterwards the players may start by themselves
    const c = ears.ctx, go = () => { gain = c.createGain(); gain.gain.value = 0; tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 20000; tone.Q.value = 0.3; tone.connect(gain); gain.connect(ears.out.music); for (const p of A) { const s = c.createMediaElementSource(p.a); p.g = c.createGain(); p.g.gain.value = 0; s.connect(p.g); p.g.connect(tone); } if (sound.radioG) { sound.radioG.disconnect(); sound.radioG.connect(tone); sound.radioLP.frequency.value = 9000; } if (sound.radioInd) sound.radioInd.arreter(); };
    go(); const quiet = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; for (const p of A) { p.a.src = quiet; const q = p.a.play(); if (q) q.catch(() => {}); } started = true; if (S.length) scene(mode, true);
  }
  // what a station plays at this moment: [song, seconds into it]
  function air(s) { const L = s.songs, total = L.reduce((n, k) => n + songs[k].s, 0); let t = ((Date.now() / 1000 + s.skew) % total + total) % total; for (const k of L) { if (t < songs[k].s) return [k, t]; t -= songs[k].s; } return [L[0], 0]; }
  function run(key, at) { const p = A[on = 1 - on], q = A[1 - on], e = songs[key]; to(q.g.gain, 0, 0.12); const old = q.a; setTimeout(() => { if (A[on].a !== old) old.pause(); }, 700); p.song = key; p.failed = p.blocked = false; p.a.onloadedmetadata = () => { if (at > 1.5 && at < e.s - 4) try { p.a.currentTime = at; } catch (x) { /* from the beginning, then */ } }; p.a.onended = () => { if (A[on] === p) ended(); }; p.a.onerror = () => { if (A[on] === p) p.failed = true; }; const go = (u) => { if (p.song !== key) { if (/^blob:/.test(u)) URL.revokeObjectURL(u); return; } if (/^blob:/.test(p.a.src)) URL.revokeObjectURL(p.a.src); p.a.src = u; const r = p.a.play(); if (r) r.catch(() => { p.blocked = true; }); }, u = asset('music/' + key + '.mp3'); if (APP) tune0(u).then(go, () => { p.failed = true; }); else go(u); to(p.g.gain, 1, 0.25); }
  function ended() { if (cue) { if (cue.loop) return run(cue.key, 0); cue = null; return tune(now, false); } if (S[now] && !S[now].raga) { const [k, t] = air(S[now]); run(k, t); tell(); } }
  function stopSongs() { for (const p of A) { if (p.g) to(p.g.gain, 0, 0.1); setTimeout(() => { if (!playing()) p.a.pause(); }, 500); p.song = null; } }
  const playing = () => (cue ? cue.key : S[now] && !S[now].raga ? A[on].song : null);
  function tell() { const p = A[on].song, e = songs[p]; if (cue || !toast) return; const s = S[now]; if (!s) toast(OFF, ''); else if (s.raga) toast(s.name, sound.radioInd && sound.radioInd.m ? sound.radioInd.m.titre : ''); else if (e) toast(s.name, e.title + ' · ' + e.by); }
  function tune(i, loud = true) {      // -1 is off
    if (!S.length) { list.then(() => tune(i, loud)); return; } now = i; cue = null; if (!started) return; if (loud) ears.play('tune', { bus: 'face', gain: 1 }); const s = S[i]; if (sound.radioInd) { sound.radioInd.arreter(); sound.radioG.gain.setTargetAtTime(s && s.raga ? 0.8 : 0, T(), 0.1); } if (!s || s.raga) { stopSongs(); if (s) sound.radioInd.jouer(sound.radioI = (sound.radioI + 1) % 5); } else { const [k, t] = air(s); run(k, t); } if (loud) tell(); if (tellMenu) tellMenu();
  }
  // chosen by the player: remembered, and heard everywhere until something else is chosen
  function pick(i) { wish = S[i] ? S[i].name : OFF; store.set('ytl.radio', wish); chosen = true; tune(i); }
  let chosen = false; const next = () => { const n = S.length + 1, i = (now + 1 + n) % n; pick(i >= S.length ? -1 : i); };
  function skip() { const s = S[now]; if (cue) { cue = null; return tune(now); } if (!s) return next(); if (s.raga) return tune(now); const [k, t] = air(s); s.skew += songs[k].s - t + 0.2; tune(now); }
  // the title and the Smash run have a tune of their own, until the player turns the knob
  function scene(m, fresh = false) {
    const was = mode; mode = m; if (!started || !S.length) return; const want = wish === OFF ? -1 : Math.max(0, S.findIndex((s) => s.name === wish)); if (wish === OFF) { if (now !== -1 || cue || fresh) tune(-1, false); return; }
    const own = m === 'title' ? 'main_theme' : m === 'car' && !chosen ? 'smash_run' : null; if (own && songs[own]) { if (cue && cue.key === own) return; cue = { key: own, loop: true }; if (sound.radioInd) { sound.radioInd.arreter(); sound.radioG.gain.setTargetAtTime(0, T(), 0.1); } now = want; run(own, 0); return; }
    if (cue || fresh || now < 0) { cue = null; if (!wish) { wish = ''; now = -2; tune(Math.floor(Math.random() * Math.max(1, S.length - 1)), false); } else tune(want, false); shown = ''; told = 1.2; } void was;
  }
  function frame(dt, m) {
    if (!started || !gain) return; if (m && m !== mode) scene(m); if (told > 0 && (told -= dt) <= 0) tell(); elT -= dt; if (elT > 0) return; elT = 0.2; const talk = sound.voixFin && T() < sound.voixFin, k = (LOUD[mode] ?? 0.6) * (talk ? 0.35 : 1) * (back ? 0.55 : 1); to(gain.gain, k, 0.25); to(tone.frequency, back ? 1100 : (sound.slow ?? 1) < 0.9 && mode === 'car' ? 1600 : 20000, 0.2); const p = A[on]; if (p.song && p.a.paused && !document.hidden && playing() && !muted && ears.ctx.state === 'running' && !p.a.ended && !p.failed) { const r = p.a.play(); if (r) r.catch(() => {}); }
  }
  // a phone that did not let the players begin by themselves lets them at the next touch
  function wake() { if (!started || muted) return; for (const p of A) if (!p.woke) { const other = p !== A[on] || !playing(); const r = p.a.paused && p.a.src ? p.a.play() : Promise.resolve(); p.woke = true; if (r) r.then(() => { if (other && !playing()) p.a.pause(); }, () => { p.woke = false; }); } }
  sound.radioJoue = () => {}; sound.radioSuivant = () => next();
  return {
    begin, frame, scene, wake, next, skip, pick, get stations() { return S.map((s) => s.name); }, get now() { return cue ? null : S[now] ? S[now].name : OFF; }, get song() { return playing(); }, get el() { return A[on].a; }, set changed(f) { tellMenu = f; if (S.length) f(); }, behind(b) { back = b; elT = 0; if (gain && b) { to(gain.gain, (LOUD[mode] ?? 0.6) * 0.55, 0.1); to(tone.frequency, 1100, 0.1); } },
    sleep(b) { for (const p of A) { if (b) p.a.pause(); } if (!b) elT = 0; }, mute(m) { muted = m; for (const p of A) p.a.muted = m; }, theme(key, loop = true) { if (!started || !songs[key] || wish === OFF) return; cue = { key, loop }; run(key, 0); }, quiet() { cue = null; now = -1; stopSongs(); }, vol(v) { if (gain) to(gain.gain, v, 0.4); },
  };
}
