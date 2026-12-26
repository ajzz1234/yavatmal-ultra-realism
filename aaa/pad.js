// A game controller, if one is connected: sticks and triggers go straight into the game, the buttons press the keys that do the same. Left stick moves and steers,
// right stick looks, the triggers are throttle and brake; A jumps or skids, B hits (R trigger on foot too), X kicks, Y gets on and off.
import { pad as car } from './touch.js';
const dead = (v) => { const a = Math.abs(v); return a < 0.16 ? 0 : Math.sign(v) * Math.pow((a - 0.16) / 0.84, 1.3); };
export function createPad({ game, act }) {
  const S = { x: 0, y: 0, gas: 0, brake: 0, run: false, on: false, name: '' }, was = [], down = (key) => dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })), up = (key) => dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true })); let quiet = 0;
  const on = () => game.isActive() && !document.body.classList.contains('menu') && !document.body.classList.contains('photo');
  //            0 A    1 B    2 X    3 Y    4 LB       5 RB   8 back  10 L3     11 R3  12 up  13 down 14 left 15 right
  const KEY = { 0: ' ', 1: 'j', 2: 'k', 3: 'f', 5: 'x', 11: 'v', 12: 'e', 13: 'y', 14: 'r', 15: 'u' };
  return {
    S, frame(dt) {
      let g = null; for (const q of navigator.getGamepads ? navigator.getGamepads() : []) if (q && q.connected && q.mapping === 'standard') { g = q; break; } if (!g) { if (S.on) { S.on = false; S.x = S.y = S.gas = S.brake = 0; } return; }
      const B = (i) => (g.buttons[i] ? g.buttons[i].value || (g.buttons[i].pressed ? 1 : 0) : 0), live = on(); if (!S.on && (Math.abs(dead(g.axes[0])) + Math.abs(dead(g.axes[1])) > 0.2 || g.buttons.some((b) => b.pressed))) { S.on = true; S.name = g.id; document.body.classList.remove('touch-ui'); } if (!S.on) return;
      S.x = dead(g.axes[0]); S.y = -dead(g.axes[1]); S.gas = B(7); S.brake = B(6); const r = game.roam, m = game.mode, wheels = ['moto', 'auto', 'tank'].includes(m);
      if (live) { const lx = dead(g.axes[2]), ly = dead(g.axes[3]); if (lx || ly) { const c = r.cam; c.yaw -= lx * 2.9 * dt; c.pitch = Math.min(1.25, Math.max(-0.62, c.pitch + ly * 1.9 * dt)); c.libre = 1.8; } if (m === 'car') { car.steer = S.x; car.gas = S.gas > 0.1 ? S.gas : S.y > 0.5 ? 1 : 0; car.brake = S.brake > 0.1 ? 1 : 0; car.nos = !!B(4); car.used = !!(S.x || S.gas > 0.1 || S.brake > 0.1 || S.y > 0.5); } }
      for (let i = 0; i < g.buttons.length; i++) { const p = B(i) > 0.5; if (p === !!was[i]) continue; was[i] = p; if (i === 9) { if (p && performance.now() > quiet) { quiet = performance.now() + 250; if (document.body.classList.contains('menu')) act.resume(); else if (game.isActive()) act.pause(); } continue; } if (!live) { if (!p && KEY[i]) up(KEY[i]); continue; } if (i === 8) { if (p) act.vehicles(); continue; } if (i === 7 && !wheels && m !== 'car') { if (m === 'heli') (p ? down : up)('j'); else if (p) down('j'), up('j'); continue; } const k = i === 1 && wheels ? 'h' : KEY[i]; if (k) (p ? down : up)(k); }
      S.run = !!(B(4) > 0.5 || (!wheels && B(10) > 0.5));
    },
    // into the game's own reading of the controls
    mix(e) { if (!S.on || !on()) return e; const wheels = ['moto', 'auto', 'tank'].includes(game.mode); if (S.x) e.cote = Math.max(-1, Math.min(1, e.cote + S.x)); if (S.y && !(wheels && Math.abs(S.y) < 0.6)) e.av = Math.max(-1, Math.min(1, e.av + S.y)); if (wheels) { if (S.gas > 0.08) e.av = Math.max(e.av, S.gas); if (S.brake > 0.08) { if ((game.roam[game.mode] || {}).v > 1) e.frein = true; else e.av = -S.brake; } } if (S.run) { e.vite = true; e.nos = true; } return e; },
  };
}
