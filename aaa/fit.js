// How good the picture can be on this device. Computers start on High and adapt while playing. Phones used to start on Low for good; now they start on High and are measured behind the loading
// screen: a few real frames, each waited for until the graphics chip is done, so the screen's own rhythm does not hide what is left. Only what a phone cannot hold is taken away: where the
// graphics chip is slow, sharpness first, then the setting; where the processor is slow the picture stays as good as it was and fewer far things are drawn (DYN.less). It is kept for the day.
import { Q, TOUCH, RICH, BUILD, startLean } from './core.js';
// The screen gets more pixels than are drawn: clear.js makes up the rest out of the pictures before. SHARE: how much of the width is really drawn, on phones and on computers
export const CLEAR = Q.get('clear') === '1'; const SHARE = TOUCH ? { Low: 0.66, Medium: 0.64, High: 0.66, Ultra: 0.78 } : { Low: 0.67, Medium: 0.77, High: 1, Ultra: 1 };
export function pixels(dpr, tier, k) { if (!CLEAR) return { canvas: dpr * k, part: 1 }; const c = Math.min(1, Math.max(0.6, k * 1.25)), s = +Q.get('share') || SHARE[tier] || 1; return { canvas: dpr * c, part: Math.min(1, Math.max(0.3, s * k / c)) }; }
const DPR = CLEAR ? { Low: 1.5, Medium: 1.9, High: 2.25, Ultra: 2.6 } : { Low: 1.3, Medium: 1.6, High: 2, Ultra: 2.6 }, LEAST = { Low: 0.5, Medium: 0.66, High: 0.82, Ultra: 0.88 }, GOOD = 16, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), day = () => Math.floor(Date.now() / 864e5), nap = () => new Promise((r) => requestAnimationFrame(r));
// (LEAST: how far the sharpness may go down before a setting is left for a lighter one; Low and Medium are there to be smooth, High and Ultra to look good: whoever picks those gets them sharp)
// phones: drawn pixels per page pixel (their screens have 2.6 to 3.5)
export function sharpness(TIERS) { const px = +Q.get('px'); for (const n in TIERS) if (px) TIERS[n].dpr = px; else if (TOUCH) TIERS[n].dpr = DPR[n]; return TIERS; }
const read = (key) => { try { const v = JSON.parse(localStorage.getItem(key)); return TOUCH && v && v.b === BUILD && v.d === day() && v.r === RICH ? v : null; } catch { return null; } };
export function firstLoad(key) { const v = read(key); return { less: v ? v.less : null, lean: startLean || !!(v && v.lean) }; }
// what is drawn on a setting: its picture, with the number of things of a lower one where the processor needs it
export function mixed(TIERS, tier, DYN, LEAN) { const n = DYN.less || tier, T = { ...TIERS[n], ...(n === 'Low' && DYN.lean ? LEAN : {}) }; T.lvl = TIERS[tier].lvl; T.dpr = TIERS[tier].dpr; return T; }
export function firstTier(key, fresh) { if (!TOUCH) return 'High'; if (startLean) return 'Low'; const v = !fresh && read(key); return v ? v.t : RICH ? 'High' : 'Medium'; }

// g: { renderer, DYN, ORDER, tier (get), auto (get), set(name), size(), draw(), compile() }
export function buildFit(key, g) {
  const { DYN, ORDER } = g, low = () => (TOUCH ? LEAST[g.tier] : 0.62), was = read(key); let from = null, bound = false, tries = 0, savedAt = 0; if (was && g.auto && was.t === g.tier) DYN.k = clamp(was.k, 0.42, 1);
  const keep = () => { savedAt = performance.now(); if (TOUCH && g.auto) try { localStorage.setItem(key, JSON.stringify({ b: BUILD, d: day(), r: RICH, t: g.tier, k: +DYN.k.toFixed(2), less: DYN.less, lean: DYN.lean })); } catch { /* private window */ } };
  const row = new Uint8Array(4);
  // milliseconds between two frames when the processor and the graphics chip work side by side, as they do in the game (the game's own thinking comes on top of the processor's share); and whether there is a picture at all (some phones' drivers accept a setting and draw nothing with it)
  async function time() {
    const gl = g.renderer.backend.gl, L = []; g.draw(); const T = performance.now(); for (let i = 0; i < 14 && (i < 3 || performance.now() - T < 2500); i++) { await nap(); const t = performance.now(); g.draw(); const c = performance.now() - t; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, row); if (i > 1) L.push([c * 1.35, performance.now() - t - c * 0.6]); }
    g.draw(); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * 4); let sum = 0, lo = 255, hi = 0, n = 0; for (const y of [0.2, 0.4, 0.6, 0.8]) { gl.readPixels(0, Math.floor(h * y), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let i = 0; i < px.length; i += 28) { const v = px[i + 1]; sum += v; n++; if (v < lo) lo = v; if (v > hi) hi = v; } }
    const mid = (j) => L.map((v) => v[j]).sort((a, b) => a - b)[Math.floor(L.length * 0.35)]; return { cpu: mid(0), gpu: mid(1), seen: sum / n > 4 && hi - lo > 12 };
  }
  const lower = (name) => { if (DYN.less && ORDER.indexOf(DYN.less) >= ORDER.indexOf(name)) DYN.less = null; g.set(name); }, thin = () => { const k = DYN.k; g.set(g.tier); DYN.k = k; g.size(); DYN.wait = 1.5; keep(); };
  async function settle() {
    const gl = g.renderer.backend && g.renderer.backend.gl; if (!TOUCH || !gl || !g.auto || startLean || was || (Q.has('fix') && !Q.has('fit'))) return; const log = DYN.log = [];
    for (let round = 0; round < 12; round++) {
      DYN.k = 1; g.size(); const a = await time(), i = ORDER.indexOf(g.tier), n = ORDER.indexOf(DYN.less || g.tier), lo = low(); log.push(`${g.tier}${DYN.less ? '/' + DYN.less : ''} ${a.seen ? a.cpu.toFixed(0) + '+' + a.gpu.toFixed(0) + ' ms' : 'no picture'}`);
      if (a.seen && a.cpu > GOOD && n > 0) { DYN.less = ORDER[n - 1]; g.set(g.tier); continue; }
      if (a.seen && a.gpu <= GOOD) break;
      if (a.seen && (a.gpu < GOOD * 4 || i <= 0)) { DYN.k = lo; g.size(); const b = await time(), per = Math.max((a.gpu - b.gpu) / (1 - lo * lo), 0.01); log.push(`×${lo} ${b.gpu.toFixed(0)} ms`); if (b.gpu <= GOOD || i <= 0) { DYN.k = clamp(Math.sqrt(Math.max(0, (GOOD - (a.gpu - per)) / per)), lo, 1); g.size(); break; } }
      if (i <= 0) break; lower(ORDER[i - 1]); await g.compile(false);
    }
    keep();
  }
  // a lighter setting while playing: its shaders are made in the background, and the last picture stays up meanwhile
  function down(name) { const k = bound ? DYN.k : 0.85; lower(name); DYN.k = k; DYN.bad = 9; DYN.wait = 1.5; from = null; bound = false; tries = 0; g.size(); keep(); DYN.hold = performance.now() + 4000; Promise.resolve(g.compile(true)).catch(() => {}).then(() => { DYN.hold = 0; DYN.wait = 1.5; }); }
  // the frame time decides: first the resolution goes down in steps, then the tier; the resolution comes back when there is room. Where fewer pixels bring nothing (the processor is what is
  // slow), the picture gets its sharpness back and fewer far things are drawn instead.
  function adapt(dt) {
    if (Q.has('fix') || !dt || document.hidden || DYN.hold) return; DYN.wait -= dt; if (DYN.wait > 0) return; DYN.acc += dt; if (++DYN.n < 40) return; const ms = DYN.acc / DYN.n * 1000, i = ORDER.indexOf(g.tier), lo = low(); DYN.acc = DYN.n = 0; DYN.ms = ms;
    if (from && ms < from.ms * 0.93) { from = null; tries = 0; } else if (from && ms > 21.5 && tries >= 2) { DYN.k = from.k; DYN.bad = 9; from = null; tries = 0; bound = true; g.size(); }
    if (ms > 21.5) {
      const n = ORDER.indexOf(DYN.less || g.tier), blur = () => { DYN.bad = DYN.k; DYN.k = Math.max(lo - 0.02, DYN.k * (ms > 34 ? 0.72 : 0.86)); DYN.wait = 0.8; g.size(); };
      if (!bound && DYN.k > lo) { from ||= { k: DYN.k, ms }; tries++; blur(); }
      else if (bound && g.auto && n > 0) { DYN.less = ORDER[n - 1]; thin(); }
      else if ((bound || i === 0) && g.auto && !DYN.lean) { DYN.lean = true; thin(); }
      else if (g.auto && i > 0 && ms > 23) down(ORDER[i - 1]);
      else if (DYN.k > lo) blur();
    } else if (ms < 17.4 && (bound = false, DYN.k < 1)) { const n = Math.min(1, DYN.k * 1.1); if (n < DYN.bad - 0.01) { DYN.k = n; DYN.wait = 2.5; g.size(); } else { DYN.bad += 0.02; DYN.wait = 6; } }
    if (performance.now() - savedAt > 15000) keep();
  }
  // for the ?fps=1 line: which graphics chip, what is held in its memory, what was measured
  const chip = () => { try { const gl = g.renderer.backend.gl, x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).replace(/^ANGLE \(|, OpenGL.*$|\)$/g, '').slice(0, 40); } catch { return ''; } };
  const facts = () => { const gl = g.renderer.backend.gl; return `${gl ? gl.drawingBufferWidth + '×' + gl.drawingBufferHeight : ''} · ${chip()} · ${Math.round((g.renderer.info.memory.texturesSize || 0) / 1e6)} MB${RICH ? '' : ' light'}${DYN.log ? ' · ' + DYN.log.join(', ') : was ? ' · kept' : ''}`; };
  return { settle, adapt, facts, reset() { from = null; bound = false; tries = 0; DYN.less = null; } };
}
