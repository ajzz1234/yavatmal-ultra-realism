// The town map: drawn once from the OpenStreetMap data, then used turning in the corner of the screen and full size in the menu.
import { MAP } from '../src/mapdata.js';
import { MARKS } from './places.js';
const [X0, X1, Z0, Z1] = MAP.bounds, K = 1.25, CW = Math.round((X1 - X0) * K), CH = Math.round((Z1 - Z0) * K);
export const toMap = (x, z) => [(X1 - x) * K, (Z1 - z) * K], fromMap = (px, py) => [X1 - px / K, Z1 - py / K];
let base = null;
export function town() {
  if (base) return base; const c = base = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); g.fillStyle = '#1b1d20'; g.fillRect(0, 0, CW, CH); g.lineJoin = g.lineCap = 'round';
  const path = (pts, close) => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) { const [x, y] = toMap(pts[i], pts[i + 1]); i ? g.lineTo(x, y) : g.moveTo(x, y); } if (close) g.closePath(); }, GREEN = { 1: '#3d4a2c', 2: '#33402a', 3: '#2c3a28', 4: '#2f4a52' };
  for (const [t, f] of MAP.areas) { g.fillStyle = GREEN[t] || '#222529'; path(f, true); g.fill(); }
  g.fillStyle = '#5b4833'; path(MAP.ground, true); g.fill();      // Postal Ground is bare earth
  g.fillStyle = '#2b2e33'; for (const [x, z, a, w, d] of MAP.buildings) { const [px, py] = toMap(x, z); g.save(); g.translate(px, py); g.rotate(a); g.fillRect(-w * K / 2, -d * K / 2, w * K, d * K); g.restore(); }
  for (const [w, , pts] of MAP.roads) { g.strokeStyle = '#6d7076'; g.lineWidth = Math.max(3, w * 0.9) * K; path(pts); g.stroke(); }
  const R = []; for (let i = 0; i < MAP.n; i += 2) R.push(MAP.route[i * 3], MAP.route[i * 3 + 1]); g.strokeStyle = '#a9a69c'; g.lineWidth = 14 * K; path(R, true); g.stroke(); return c;
}
export const PLACES = [['Samata Maidan', 0, 0, 'green'], ['Shakti Armoury', -88.2, 376.4, 'gun'], ['City Police', ...MAP.lm.police, 'cop'], ['District Hospital', ...MAP.lm.hospital, 'med'], ['Collector Office', ...MAP.lm.collector, 'gov'], ['ST Bus Stand', ...MAP.lm.busstand, 'bus'], ['Jama Masjid', ...MAP.lm.masjid, 'dot'], ['Balaji Mandir', ...MAP.lm.balaji, 'dot'], ['Shivtirth', ...MAP.lm.shivaji, 'dot'], ['Head Post Office', ...MAP.lm.postoffice, 'gov']].map(([n, x, z, a, b]) => ({ n, x, z, k: b ?? a })).concat(MARKS.map(([n, x, z, k]) => ({ n, x, z, k })));
const COL = { gun: '#ffb238', cop: '#5aa9ff', med: '#ff6b61', gov: '#d9d4c6', bus: '#d9d4c6', dot: '#b7b2a5', green: '#dcbd8c', paan: '#6fd08a', oil: '#ff8a4a', meal: '#ffd98a', fare: '#8fe08a', job: '#ffd23d', way: '#d56bff', home: '#8fe3ff', garage: '#ff9d5c', cloth: '#f29ad0', medical: '#ff6b61', gold: '#ffd23d', tea: '#dcb27a', chiwda: '#ffc24a', school: '#8fd0ff', akhada: '#ff9d6b', clay: '#d9a27c', durga: '#ff7d9c', story: '#ffd23d' };
// one mark: a letter or a shape on a dark disc
const GLYPH = { gun: 'S', cop: 'P', med: 'H', bus: 'B', gov: '•', dot: '•', green: '', paan: 'K', oil: 'F', meal: 'M', fare: '₹', job: '★', way: '◆', home: '⌂', garage: 'G', cloth: 'T', medical: '+', gold: '◇', tea: 'C', chiwda: 'च', school: 'श', akhada: 'आ', clay: 'म', durga: 'द', story: '!' };
function mark(g, x, y, k, s) { g.fillStyle = 'rgba(12,12,14,.86)'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.fillStyle = COL[k]; g.font = `600 ${s * 1.7}px Teko, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(GLYPH[k] || '•', x, y + s * 0.14); }

export function drawMini(cv, g, rep, { zoom = 2.1, goals = [], zone = null, wanted = 0, heli = null, t = 0 }) {
  const W = cv.width, H = cv.height, cx = W / 2, cy = H * 0.62, th = rep.th, c = Math.cos(th), s = Math.sin(th), [px, py] = toMap(rep.x, rep.z), k = zoom / K; town();
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1b1d20'; g.fillRect(0, 0, W, H); g.translate(cx, cy); g.rotate(th); g.scale(k, k); g.imageSmoothingQuality = 'high'; g.drawImage(base, -px, -py); g.setTransform(1, 0, 0, 1, 0, 0);
  const at = (x, z, edge) => { const dx = (rep.x - x) * zoom, dy = (rep.z - z) * zoom; let X = dx * c - dy * s, Y = dx * s + dy * c; if (edge) { const m = 15, q = Math.max(X > 0 ? X / (W - cx - m) : -X / (cx - m), Y > 0 ? Y / (H - cy - m) : -Y / (cy - m), 1); X /= q; Y /= q; } return [cx + X, cy + Y]; }, inside = ([x, y]) => x > -12 && y > -12 && x < W + 12 && y < H + 12;
  if (zone) { const q = at(zone.x, zone.z), r = zone.r * zoom, k = 0.5 + 0.5 * Math.sin(t * 4); g.fillStyle = `rgba(255,70,60,${0.16 + 0.10 * k})`; g.strokeStyle = 'rgba(255,90,80,.85)'; g.lineWidth = 3; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.stroke(); }
  for (const p of PLACES) { if (p.k === 'green') continue; const q = at(p.x, p.z); if (inside(q)) mark(g, q[0], q[1], p.k, 11); }
  const dot = (o, col, r, edge) => { if (!o) return; const q = at(o.x, o.z, edge); if (!inside(q)) return; g.fillStyle = '#0c0c0e'; g.beginPath(); g.arc(q[0], q[1], r + 2.5, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); };
  dot(rep.moto, '#ff8a3d', 6, false); dot(rep.auto, '#f4efe6', 6, false); dot(rep.tank, '#8bbf5a', 8, true); if (heli) dot(heli, '#7be8ff', 7, false); const fl = (t * 5 | 0) % 2; for (const p of rep.police || []) dot(p, fl ? '#ff4b4b' : '#4b9dff', 6, true); if (rep.eHeli) dot(rep.eHeli, fl ? '#ff4b4b' : '#4b9dff', 8, true);
  for (const q of goals) { const p = at(q.x, q.z, true); mark(g, p[0], p[1], q.k || 'job', 14); }
  { const n = at(rep.x, rep.z + 1e4, true); g.fillStyle = '#0c0c0e'; g.beginPath(); g.arc(n[0], n[1], 11, 0, 7); g.fill(); g.fillStyle = '#f4efe6'; g.font = '600 19px Teko, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', n[0], n[1] + 2); }
  g.save(); g.translate(cx, cy); g.rotate(-(rep.cap || 0)); g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 5.5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#f4efe6'; g.strokeStyle = '#0c0c0e'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore();
  if (wanted) { g.strokeStyle = fl ? 'rgba(255,60,60,.85)' : 'rgba(60,130,255,.85)'; g.lineWidth = 7; g.strokeRect(0, 0, W, H); }
}
// the full map of the pause menu: drag to move, wheel or pinch to zoom, tap to set a waypoint
export function bigMap(cv, state) {
  const g = cv.getContext('2d'); let z = 0.9, ox = 0, oy = 0, P = new Map(), moved = 0, pinch = 0; const dpr = () => Math.min(2, devicePixelRatio || 1);
  const size = () => { const r = cv.getBoundingClientRect(), d = dpr(); if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); } return r; };
  const clampO = () => { ox = Math.max(0, Math.min(CW, ox)); oy = Math.max(0, Math.min(CH, oy)); };
  function draw() {
    size(); const d = dpr(), W = cv.width, H = cv.height, k = z * d; town(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1b1d20'; g.fillRect(0, 0, W, H); g.setTransform(k, 0, 0, k, W / 2 - ox * k, H / 2 - oy * k); g.imageSmoothingQuality = 'high'; g.drawImage(base, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    const at = (x, zz) => { const [a, b] = toMap(x, zz); return [W / 2 + (a - ox) * k, H / 2 + (b - oy) * k]; }; for (const p of PLACES) { const q = at(p.x, p.z); if (p.k !== 'green') mark(g, q[0], q[1], p.k, 10 * d); g.font = `500 ${17 * d}px Teko, sans-serif`; g.textAlign = 'center'; g.lineWidth = 4 * d; g.strokeStyle = 'rgba(15,15,18,.9)'; g.fillStyle = '#f4efe6'; const y = q[1] + (p.k === 'green' ? 0 : 21 * d); g.strokeText(p.n, q[0], y); g.fillText(p.n, q[0], y); }
    const s = state(); for (const q of s.goals) { const p = at(q.x, q.z); mark(g, p[0], p[1], q.k || 'job', 12 * d); } if (s.me) { const p = at(s.me.x, s.me.z); g.save(); g.translate(p[0], p[1]); g.rotate(-s.me.face); g.scale(d, d); g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fillStyle = '#ffb238'; g.strokeStyle = '#0c0c0e'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); }
  }
  const spread = () => { const [a, b] = [...P.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) moved = 0; else pinch = spread(); });
  cv.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (P.size > 1) { const n = spread(); z = Math.max(0.3, Math.min(3, z * n / Math.max(1, pinch))); pinch = n; moved = 99; } else { ox -= dx / z; oy -= dy / z; } clampO(); draw(); });
  const up = (e) => { if (P.delete(e.pointerId) && e.type === 'pointerup' && moved < 8) { const r = size(), [x, zz] = fromMap(ox + (e.clientX - r.left - r.width / 2) / z, oy + (e.clientY - r.top - r.height / 2) / z); state().pick(x, zz); draw(); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); z = Math.max(0.3, Math.min(3, z * Math.exp(-e.deltaY * 0.0014))); draw(); }, { passive: false });
  return { draw, centre(x, zz) { [ox, oy] = toMap(x, zz); draw(); } };
}
