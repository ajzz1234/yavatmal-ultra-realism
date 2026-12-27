// What one hears in the match: the recordings of the big game (../aaa/ears.js) at the place where they happen, so that a player can tell by ear who shoots,
// walks or reloads where; the air of the town; and one piece of music that stays behind the match and comes forward at its end.
import { createEars } from '../aaa/ears.js';
import { asset, tune, APP, TOUCH } from '../aaa/core.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = Math.random, KEEP = 'ytl.', LOUD = { Off: 0, Low: 0.35, Medium: 0.65, High: 1 }, get = (k) => { try { return LOUD[localStorage.getItem(KEEP + k)] ?? 1; } catch (e) { return 1; } };

export function createSound() {
  const ears = createEars(), P = ears.play, song = new Audio(); let gain = null, tone = null, muted = false, mood = 'lobby', heart = 0, crow = 4, dog = 12, wet = 0, near = 0; song.loop = true; song.preload = 'none'; song.playsInline = true;
  const T = () => ears.ctx.currentTime, on = () => ears.ctx && !muted;
  function start() {      // inside a touch
    if (ears.ctx) { if (ears.ctx.state !== 'running') ears.ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = new AC({ latencyHint: 'interactive' }); ears.attach(c).catch((e) => console.warn('sounds', e.message)); levels();
    gain = c.createGain(); gain.gain.value = 0; tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 20000; tone.Q.value = 0.3; c.createMediaElementSource(song).connect(tone); tone.connect(gain); gain.connect(ears.out.music); const u = asset('music/last_standing.mp3'), go = (s) => { song.src = s; if (get('music') && !muted) song.play().catch(() => {}); }; if (APP) tune(u).then(go, () => {}); else go(u);
  }
  const levels = () => { ears.volume(get('fx'), get('music')); if (!get('music')) song.pause(); };
  for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, () => { if (!ears.ctx || document.hidden) return; if (ears.ctx.state !== 'running') ears.ctx.resume(); if (song.paused && get('music') && !muted) song.play().catch(() => {}); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!ears.ctx) return; if (document.hidden) { song.pause(); ears.ctx.suspend(); } else { ears.ctx.resume(); if (get('music') && !muted) song.play().catch(() => {}); } });
  // how far forward the music stands: the lobby, the match, the last two, the end
  const LEVEL = { lobby: [0.6, 20000], match: [0.16, 900], last: [0.34, 5000], end: [0.75, 20000] };
  function air(dt, x, y, z) {
    ears.hold('city', 'amb_city', { bus: 'bed', gain: wet ? 0.8 : 1.35, ease: 0.6 }); ears.hold('breeze', 'amb_wind', { bus: 'bed', gain: 0.4, ease: 0.6 }); if (wet) ears.hold('rain', 'amb_rain', { bus: 'bed', gain: 0.62, ease: 0.6 });
    const far = (n, g, r0, r1) => { const a = rnd() * 6.283, d = r0 + rnd() * (r1 - r0); P(n, { x: x + Math.cos(a) * d, y: 8, z: z + Math.sin(a) * d, ref: 14, gain: g, send: 0.45 }); }; if (!wet && (crow -= dt) < 0) { crow = 7 + rnd() * 16; far('crow', 0.5, 25, 60); } if ((dog -= dt) < 0) { dog = 25 + rnd() * 40; far('dog', 0.45, 50, 90); if (rnd() < 0.5) far('horn_auto', 0.4, 70, 110); }
  }
  return {
    ears, start, levels, get muted() { return muted; }, mute(v) { muted = v; ears.mute(v); song.muted = v; }, weather(rain) { wet = rain || 0; },
    // once a picture; s: { state, me, alive, over }
    frame(camera, dt, s) {
      if (!ears.ctx || !ears.ready || ears.ctx.state !== 'running') return; ears.listen(camera, dt); const e = ears.ear, me = s.me; ears.echo(0.55); air(Math.min(dt, 0.1), e.x, e.y, e.z); mood = s.state !== 'match' ? 'lobby' : s.over ? 'end' : s.alive <= 2 ? 'last' : 'match'; const [g, cut] = LEVEL[mood]; gain.gain.setTargetAtTime(g, T(), 0.6); tone.frequency.setTargetAtTime(cut, T(), 0.5);
      if (me && me.alive && s.state === 'match' && !s.over && me.hp < 35 && (heart -= dt) < 0) { heart = 0.6 + me.hp / 60; P('heart', { bus: 'face', gain: 1.15 - me.hp / 60 }); } ears.sweep(dt);
    },
    shot(w, x, y, z) { if (!on()) return; if (w === 'rpg') { P('rocket', { x, y, z, ref: 18, send: 0.6 }); return; } ears.shot(w, { x, y, z, ref: 20, roll: 0.9 }); },
    // a bullet that passes close by is heard passing
    whiz(m, far) { if (!on() || T() - near < 0.05) return; const e = ears.ear; for (const [a, b, c] of far) { const dx = a - m.x, dy = b - m.y, dz = c - m.z, l = dx * dx + dy * dy + dz * dz || 1, k = clamp(((e.x - m.x) * dx + (e.y - m.y) * dy + (e.z - m.z) * dz) / l, 0, 1); if (k < 0.04) continue; const x = m.x + dx * k, y = m.y + dy * k, z = m.z + dz * k, d = Math.hypot(e.x - x, e.y - y, e.z - z); if (d < 2.6) { near = T(); P(rnd() < 0.3 ? 'ricochet' : 'swing', { x, y, z, ref: 1.6, gain: 1.2, rate: 1.7 + rnd() * 0.5, late: Math.sqrt(l) * k / 700 }); return; } } },
    boom(x, y, z) { if (on()) ears.boom({ x, y, z, gain: 1.05 }); },
    step(x, y, z, hard, me, v = 4) { if (!on()) return; ears.step(wet && y < 1 ? 'wet' : hard || y > 0.4 ? 'road' : 'dirt', me ? { gain: clamp(0.2 + v * 0.055, 0.22, 0.6) } : { x, y, z, ref: 5, roll: 0.9, gain: clamp(0.35 + v * 0.16, 0.4, 1.35), send: 0.25 }); },
    swish(x, y, z) { if (on()) P('swing', { x, y, z, ref: 5, gain: 1 }); }, thud(x, y, z, big) { if (!on()) return; if (big) P('fall', { x, y, z, ref: 8, gain: 1.1 }); P('punch', { x, y, z, ref: 7, gain: big ? 0.6 : 0.9, rate: big ? 0.8 : 1.05 }); },
    ping(x, y, z) { if (on()) P(rnd() < 0.22 ? 'ricochet' : rnd() < 0.3 ? 'hit_metal' : 'hit_wall', { x, y, z, ref: 7, gain: 0.8 }); }, clink(x, y, z) { if (on()) P('hit_metal', { x, y, z, ref: 4, gain: 0.35, rate: 1.7 }); },
    draw(w) { if (!on()) return; P('swing', { gain: 0.35, rate: 0.8 }); if (w !== 'fist' && w !== 'bat' && w !== 'knife') P(w === 'shotgun' ? 'pump' : 'click', { gain: 0.8, late: 0.1 }); }, load(w, s) { if (!on()) return; P('reload', { gain: 0.9, late: 0.08 }); if (w === 'shotgun') P('pump', { gain: 0.9, late: Math.max(0.2, s - 0.5) }); else P('click', { gain: 1, late: Math.max(0.2, s - 0.16) }); }, dry() { if (on()) P('click', { gain: 1, rate: 1.3 }); },
    mark(head) { if (on()) P(head ? 'mark_head' : 'mark', { bus: 'face', gain: 0.9 }); }, got() { if (!on()) return; P('ui_ok', { bus: 'face', gain: 0.8 }); P('reload', { gain: 0.35, rate: 1.4 }); }, beep(hi) { if (on()) P(hi ? 'go' : 'tick', { bus: 'face' }); }, bell() { if (on()) { P('ui_win', { bus: 'face', gain: 1.1 }); ears.duck(0.4, 0.8); } }, lost() { if (on()) P('ui_lose', { bus: 'face' }); }, tick() { if (on()) P('ui_tick', { bus: 'face' }); },
  };
}
