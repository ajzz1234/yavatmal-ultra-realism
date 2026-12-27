// What can be done here and now (a row of buttons with their keys; on a phone they are simply tapped), and what people say (words over their heads).
import { THREE, TOUCH } from './core.js';
const mk = (id, cls = '') => { const d = document.createElement('div'); d.id = id; if (cls) d.className = cls; document.body.append(d); return d; };

export function createActs() {
  const box = mk('acts'), title = document.createElement('b'), row = document.createElement('div'), sub = document.createElement('span'); box.append(title, row, sub); let now = null, sig = '', keys = {}, asked = null, quiet = 0; const touchy = () => document.body.classList.contains('touch-ui');
  function paint(a) {
    title.textContent = a.title; sub.textContent = a.sub || ''; sub.hidden = !a.sub; row.textContent = ''; keys = {};
    for (const o of a.opts) { const b = document.createElement('button'), k = document.createElement('kbd'), t = document.createElement('em'); k.textContent = o.key; t.textContent = o.label; if (o.main) b.className = 'main'; b.append(k, t); if (o.price) { const p = document.createElement('i'); p.textContent = o.price; b.append(p); } b.disabled = !!o.off; keys[o.key.toLowerCase()] = o; b._o = o; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); run(b._o); }); b.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); row.append(b); }
  }
  function run(o) { if (o.off || performance.now() < quiet) return; quiet = performance.now() + 350; o.fn(); }
  addEventListener('keydown', (e) => { if (!now || e.repeat || e.ctrlKey || e.metaKey || document.body.classList.contains('menu')) return; const o = keys[e.key.toLowerCase()]; if (!o) return; e.preventDefault(); e.stopImmediatePropagation(); run(o); }, true);
  return {
    // every picture: the most important offer wins
    ask(a) { if (a && (!asked || (a.rank || 0) > (asked.rank || 0))) asked = a; },
    show(on) { const a = on ? asked : null; asked = null; const s = a ? a.title + '|' + (a.sub || '') + '|' + a.opts.map((o) => o.key + o.label + (o.price || '') + (o.off ? 1 : 0)).join('|') : ''; now = a; if (s !== sig) { sig = s; if (a) paint(a); box.classList.toggle('on', !!a); document.body.classList.toggle('acting', !!a); } else if (a) a.opts.forEach((o) => { keys[o.key.toLowerCase()] = o; }); if (a) for (const [i, o] of a.opts.entries()) { const b = row.children[i]; if (b) b._o = o; } },
    gold() { const o = now && now.opts.find((q) => q.main && !q.off); if (!o) return false; run(o); return true; },
    get on() { return !!now; }, get touchy() { return touchy(); },
  };
}

export function createSay(camera) {
  const N = TOUCH ? 3 : 4, V = new THREE.Vector3(), pool = Array.from({ length: N }, () => { const e = document.createElement('div'); e.className = 'say'; const s = document.createElement('span'); e.append(s); document.body.append(e); return { e, s, who: null, t: 0, d: 0 }; }), last = new Map(); let T = 0;
  return {
    // where(V) puts the place of the mouth into V, or gives false when that person is gone
    say(who, text, where, dur = 0) { if (last.get(text) > T - 25) return false; let p = pool.find((q) => q.who === who) || pool.find((q) => !q.who); if (!p) { p = pool.reduce((a, b) => (a.t < b.t ? a : b)); if (p.t > 1.2) return false; } last.set(text, T); if (last.size > 160) last.clear(); Object.assign(p, { who, where, t: dur || 1.7 + text.length * 0.05, d: 0, off: false }); p.s.textContent = text; return true; },
    busy(who) { return pool.some((p) => p.who === who); }, get free() { return pool.some((p) => !p.who); },
    frame(dt, on) {
      T += dt; const w = innerWidth, h = innerHeight; for (const p of pool) {
        if (!p.who) continue; p.t -= dt; let show = on && p.t > 0 && p.where(V) !== false; if (p.t <= 0 || (!show && p.t < -0.3)) { p.who = null; p.e.classList.remove('on'); continue; }
        if (show) { const d = V.distanceTo(camera.position); V.y += 0.34; V.project(camera); show = V.z < 1 && Math.abs(V.x) < 1.05 && V.y < 1.1 && V.y > -1 && d < 32; if (show) { const k = Math.min(1, Math.max(0.72, 7 / (d + 1))), W = Math.min(p.s.offsetWidth * k / 2 + 8, w / 2); p.X = Math.min(w - W, Math.max(W, (V.x * 0.5 + 0.5) * w)); p.Y = Math.max(46, (0.5 - V.y * 0.5) * h); p.W = W; p.k = k; p.H = p.s.offsetHeight * k + 12; } }
        p.up = show; p.e.classList.toggle('on', !!show);
      }
      // two that would cover each other: the later one goes above
      const L = pool.filter((p) => p.who && p.up); for (let i = 1; i < L.length; i++) for (let n = 0; n < 3; n++) for (let j = 0; j < i; j++) if (Math.abs(L[i].X - L[j].X) < L[i].W + L[j].W && Math.abs(L[i].Y - L[j].Y) < Math.max(L[i].H, L[j].H)) L[i].Y = L[j].Y - L[j].H;
      for (const p of L) { if (p.Y < 128) { p.X = Math.min(p.X, w - 150 - p.W); if (document.body.classList.contains('touch-ui')) p.X = Math.max(p.X, 186 + p.W); } }      // money and weapon stay readable
      for (const p of L) p.e.style.transform = `translate(${p.X.toFixed(1)}px, ${p.Y.toFixed(1)}px) scale(${p.k.toFixed(3)})`;
    },
    clear() { for (const p of pool) { p.who = null; p.e.classList.remove('on'); } },
  };
}
