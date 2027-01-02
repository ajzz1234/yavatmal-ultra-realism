// What to do, where to go and how: the panel with the task, the short briefing before it, the way there (a line on both maps and arrows on the ground, found by nav.js) and the mark over the
// place or the person, with the distance; when that is not in the picture, the mark waits at its edge and points. Nothing in here changes the game, it only reads it.
import { THREE, U, TOUCH } from './core.js';
import { attribute, abs as aabs, exp, float, mix, smoothstep, uv, vec3, vec4 } from 'three/tsl';
import { drawPlan } from './map.js';
import * as nav from './nav.js';

const { hypot, abs, min, max, round, floor, sin, cos, atan2 } = Math, body = document.body, clamp = (x, a, b) => min(b, max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; }, put = (e, s) => { if (e.textContent !== s) e.textContent = s; }, touchy = () => body.classList.contains('touch-ui');
export const far = (d) => (d < 995 ? `${max(1, round(d))} m` : `${(d / 1000).toFixed(1)} km`);
// what a button is called here: the key, or the round button under the thumb
export const by = (key, thumb) => (touchy() ? thumb : key);
const ICON = { task: 'M5 3h2v2h11l-3 4 3 4H7v8H5z', where: 'M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4.4A2.6 2.6 0 1 0 12 11.6 2.6 2.6 0 0 0 12 6.4z', how: 'M9 2.5a2 2 0 0 1 4 0V10l5.6 1.3A2.6 2.6 0 0 1 20.5 14l-.9 5.2A3.4 3.4 0 0 1 16.2 22h-4.4a3.4 3.4 0 0 1-2.8-1.5L4.2 13.8a1.7 1.7 0 0 1 2.6-2.1L9 14z' };

export function createGuide({ scene, camera, roam, world, canvas, ping = () => {} }) {
  // ------------------------------------------------------------------ the way there
  const WAY = { pts: null, i: 0, to: null, wheels: false, job: null, wait: 0, off: 0, col: '#ffb238', gap: 0, high: null }; nav.ready(roam.obst);
  function lose() { WAY.pts = WAY.to = WAY.job = WAY.high = null; WAY.off = 0; }
  function follow(dt, me, to, wheels, ms) {
    if (!to || !roam.obst) { if (WAY.to) lose(); return; } nav.use(roam.obst);
    const moved = WAY.to ? hypot(to.x - WAY.to.x, to.z - WAY.to.z) : 1e9, other = moved > 26 || wheels !== WAY.wheels; if (other) { lose(); WAY.wait = 0; }
    if (WAY.job && WAY.job.run(ms)) { const p = WAY.job.path; WAY.job = null; if (p) { WAY.pts = p; WAY.i = WAY.seen = WAY.look = 0; WAY.raw = p.length > 180; WAY.gap = p.gap; WAY.off = 0; WAY.high = new Float32Array(p.length / 2).fill(NaN); } }
    const P = WAY.pts; WAY.wait -= dt;
    if (P) {      // how far along it one has come; what lies behind is no longer shown
      const n = P.length / 2; let b = WAY.i, bd = 1e9; for (let i = max(0, WAY.i - 4), e = min(n, WAY.i + 45); i < e; i++) { const d = hypot(P[i * 2] - me.x, P[i * 2 + 1] - me.z); if (d < bd) { bd = d; b = i; } } WAY.i = b; WAY.off = bd > (wheels ? 13 : 8) ? WAY.off + dt : 0; if (WAY.raw && n - b < 90) { WAY.raw = false; const q = nav.hooked(P, me.x, me.z, to.x, to.z, 2); if (q !== P) { WAY.pts = q; WAY.seen = 0; WAY.gap = q.gap; WAY.high = new Float32Array(q.length / 2).fill(NaN); return; } }
      if ((WAY.look = (WAY.look || 0) - dt) < 0 && WAY.pts.length === n * 2) { WAY.look = 0.7; const from = max(WAY.i, WAY.seen || 0), to_ = min(n - 1, WAY.i + 60); if (to_ > from + 8 || to_ === n - 1 && to_ > from) { const q = nav.mend(P, from, to_, wheels); WAY.seen = to_; if (q !== P) { WAY.seen = max(0, to_ + q.length / 2 - n); WAY.pts = q; WAY.high = new Float32Array(q.length / 2).fill(NaN); return; } } }      // (the next 120 m, as far as the town stands round the player)
      if (moved > 0.5 && moved < 26 && !(WAY.gap > 3)) { P[n * 2 - 2] = to.x; P[n * 2 - 1] = to.z; }
    }
    if (!WAY.job && (!WAY.to || ((WAY.off > 0.5 || moved > 4) && WAY.wait < 0))) { WAY.job = nav.search(me.x, me.z, to.x, to.z, wheels); if (WAY.job) { WAY.to = { x: to.x, z: to.z }; WAY.wheels = wheels; WAY.wait = WAY.pts && WAY.pts.lost ? 5 : 1.2; } }
  }

  // ------------------------------------------------------------------ arrows on the ground, running ahead along the way
  const N = 26, geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2); const aFade = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); aFade.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aFade', aFade);
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); { const p = uv().mul(2).sub(1), d = p.y.add(aabs(p.x).mul(0.85)).sub(0.26), side = smoothstep(0.86, 0.80, aabs(p.x)), line = smoothstep(0.31, 0.26, aabs(d)).mul(side), edge = smoothstep(0.42, 0.34, aabs(d)).mul(smoothstep(0.95, 0.88, aabs(p.x))), glow = exp(aabs(d).mul(-3.2)).mul(smoothstep(1, 0.6, aabs(p.x))).mul(smoothstep(1, 0.75, aabs(p.y))).mul(0.34); mat.colorNode = vec4(mix(vec3(0.05, 0.03, 0.01), vec3(1.25, 0.46, 0.03), line.max(glow.mul(1.6)).clamp(0, 1)).mul(U.night.mul(-0.5).add(1)), line.mul(0.94).max(edge.mul(0.5)).max(glow).clamp(0, 1).mul(float(attribute('aFade', 'float')))); }
  const arrows = new THREE.InstancedMesh(geo, mat, N); arrows.name = 'way'; arrows.frustumCulled = false; arrows.renderOrder = 5; arrows.count = 0; arrows.visible = false; arrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(arrows); const O = new THREE.Object3D(); let flow = 0;
  const floorAt = (i) => { const H = WAY.high; if (!Number.isNaN(H[i])) return H[i]; const x = WAY.pts[i * 2], z = WAY.pts[i * 2 + 1], p = roam.gun.proche(x, z, -1), h = roam.obst.haut(x, z, 0.05, 0.45); return (H[i] = max(h, abs(p.d) < 10.92 ? world.sol(p.s, p.d) : 0)); };
  function lay(dt, on) {
    const P = WAY.pts; if (!on || !P) { arrows.visible = false; return; } const wheels = WAY.wheels, gap = wheels ? 5.6 : 2.9, reach = wheels ? 84 : 42, size = wheels ? 2.1 : 1.15, n = P.length / 2; flow = (flow + dt * (wheels ? 5 : 2.4)) % gap;
    let i = WAY.i, at = 0, k = 0, want = 2.2 + flow; let left = 0; for (let q = i; q < n - 1 && left < reach + 8; q++) left += hypot(P[q * 2 + 2] - P[q * 2], P[q * 2 + 3] - P[q * 2 + 1]);
    while (i < n - 1 && k < N && want < reach) {
      const x = P[i * 2], z = P[i * 2 + 1], dx = P[i * 2 + 2] - x, dz = P[i * 2 + 3] - z, l = hypot(dx, dz) || 1e-3; if (at + l < want) { at += l; i++; continue; }
      const u = (want - at) / l, a = max(0, i - 1), b = min(n - 1, i + 2), y = floorAt(i) + (floorAt(i + 1) - floorAt(i)) * u, px = x + dx * u, pz = z + dz * u; O.position.set(px, y + 0.045, pz); O.rotation.set(0, atan2(P[b * 2] - P[a * 2], P[b * 2 + 1] - P[a * 2 + 1]) + Math.PI, 0); O.scale.set(size, 1, size * 1.45); O.updateMatrix(); arrows.setMatrixAt(k, O.matrix);
      aFade.array[k] = sm(1.8, 4.2, want) * (1 - sm(reach * 0.55, reach, want)) * sm(0.8, 2.4, left - want); k++; want += gap;
    }
    arrows.count = k; arrows.visible = k > 0; arrows.instanceMatrix.needsUpdate = true; aFade.needsUpdate = true;
  }

  // ------------------------------------------------------------------ the marks over places and people: gold where to go, red whom to stop
  const layer = el('div'); layer.id = 'pins'; body.append(layer); const pins = Array.from({ length: 4 }, () => { const e = el('div', 'pin'), a = el('u'), d = el('i'), t = el('div'), n = el('b'), m = el('span'); t.append(n, m); e.append(a, d, t); layer.append(e); return { e, a, n, m, on: false }; }), V = new THREE.Vector3(), W = new THREE.Vector3();
  const speedo = document.getElementById('speedo'); let room = null, roomT = 0; function space() {      // where a mark at the edge of the picture is in nobody's way
    const w = innerWidth, h = innerHeight, g = panel.getBoundingClientRect(), low = g.height ? g.bottom : 60; if (!touchy()) { const s = speedo && speedo.getBoundingClientRect(), S = s && s.height && s.left < g.right ? s.bottom : low; return { l: 56, r: w - 56, t: max(120, low + 54), b: max(low + 200, h - 230), w, h, px: g.height ? g.right : 0, py: S }; } if (h > w) return { l: 44, r: w - 44, t: low + 80, b: max(low + 140, h - 452), w, h }; return { l: 226, r: w - 262, t: low + 80, b: max(low + 120, h - 118), w, h };
  }
  function show(pin, q, foe, close) {
    if (!q || close) { if (pin.on) { pin.on = false; pin.e.classList.remove('on'); } return; } const { l, r, t, b, w, h } = room; V.set(q.x, q.y, q.z); W.copy(V).applyMatrix4(camera.matrixWorldInverse); V.project(camera); const ahead = W.z < -0.2; let x = (V.x * 0.5 + 0.5) * w, y = (0.5 - V.y * 0.5) * h, out = !ahead || x < l || x > r || y > h - 40;
    if (out) { const cx = (l + r) / 2, cy = (t + b) / 2; let dx = ahead ? x - cx : W.x, dy = ahead ? y - cy : max(abs(W.x), abs(W.z)) * 0.45; if (!ahead && abs(dx) < 0.05) dx = 0.05; const k = min((dx > 0 ? r - cx : cx - l) / max(abs(dx), 1e-3), (dy > 0 ? b - cy : cy - t) / max(abs(dy), 1e-3)); if (ahead && k >= 1) out = false; else { x = cx + dx * k; y = cy + dy * k; pin.a.style.transform = `rotate(${atan2(dy, dx).toFixed(3)}rad)`; } }
    if (out && y > h * 0.5) { const side = min(130, (r - l) * 0.3); if (abs(x - w / 2) < side) x = w / 2 + (x < w / 2 ? -side : side); }      // (not on the hero's back)
    if (!touchy() && y > h - 250) x = max(x, 330); if (!out) y = max(touchy() ? t : t - 10, y); pin.e.classList.toggle('out', out); pin.e.classList.toggle('foe', !!foe); const d = q.d ?? 0; const by1 = foe || (d < 3.5 && !out); put(pin.n, by1 ? '' : q.name || ''); put(pin.m, by1 ? '' : far(d)); const k = out ? 1 : 1.04 - 0.16 * sm(20, 160, d), half = pin.e.classList.contains('foe') ? 14 : max(24, pin.n.offsetWidth / 2 + 6); if (room.px && y < room.py + 80) x = max(x, room.px + half + 8); x = clamp(x, half + 4, w - half - 4); pin.e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(3)})`; if (!pin.on) { pin.on = true; pin.e.classList.add('on'); }
  }

  // ------------------------------------------------------------------ the panel: the task in one line, a line on where or how, distance, clock, what is left
  const panel = el('div'); panel.id = 'goal'; panel.innerHTML = '<em></em><b></b><p></p><div><span></span><i></i></div><small></small><u><s></s></u><kbd></kbd>'; body.append(panel); const [capE, lineE, howE, sideE, barName, barE, keyE] = panel.children, [distE, clockE] = sideE.children; let high = -1, fresh = 0;
  panel.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (api.again) api.again(); }); panel.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  // t: { cap, line, how, dist, n, clock, bar, bars }
  function tell(t) {
    if (!t) { if (panel.classList.contains('on')) { panel.classList.remove('on'); body.classList.remove('guided'); high = -1; } return; }
    if (!panel.classList.contains('on')) { panel.classList.add('on'); body.classList.add('guided'); fresh = 0; } put(capE, t.cap || ''); if (lineE.textContent !== t.line) { lineE.textContent = t.line; if (!t.soft) { panel.classList.remove('new'); void panel.offsetWidth; panel.classList.add('new'); } } put(howE, t.how || ''); howE.hidden = !t.how; put(distE, [t.dist, t.n].filter(Boolean).join('  ·  ')); clockE.hidden = !t.clock; if (t.clock) put(clockE, `${floor(t.clock / 60)}:${String(floor(t.clock % 60)).padStart(2, '0')}`);
    panel.classList.toggle('hurry', !!t.clock && t.clock < 20); const g = t.bar !== undefined; barE.hidden = barName.hidden = !g; if (g) { put(barName, t.bars || ''); barE.firstChild.style.transform = `scaleX(${clamp(t.bar, 0, 1).toFixed(3)})`; barE.classList.toggle('low', t.bar < 0.35); } put(keyE, touchy() ? 'i' : 'Z  Details');
    const h = panel.offsetHeight; if (h !== high) { high = h; body.style.setProperty('--gh', h + 'px'); }
  }

  // ------------------------------------------------------------------ the briefing: a card with the way drawn on the map, what to do, where, how
  const sheet = el('div'); sheet.id = 'brief'; sheet.innerHTML = '<div class="card"><canvas></canvas><div class="txt"><em lang="mr"></em><h2></h2><ul></ul><button type="button"><span></span><kbd>E</kbd></button></div></div>'; body.append(sheet); const card = sheet.firstChild, plan = card.children[0], [mrE, nameE, listE, goE] = card.children[1].children; let C = null, T = 0;
  const li = (k, head, s) => { const e = el('li'), v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'), t = el('p'); v.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', ICON[k]); v.append(p); t.append(el('b', '', head), document.createTextNode(s)); e.append(v, t); return e; };
  const answer = (e) => { e.preventDefault(); e.stopPropagation(); if (T > 0.35) ok(); }; goE.addEventListener('pointerdown', answer); sheet.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); }); sheet.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  if (canvas) canvas.addEventListener('pointerdown', (e) => { if (C && document.pointerLockElement === canvas) { answer(e); e.stopImmediatePropagation(); } }, true);      // the mouse is caught by the game: any click will do
  addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (body.classList.contains('menu') || body.classList.contains('photo')) return; if (C) { if (e.key === 'Escape' || k === 'p' || /^f\d/.test(k)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && T > 0.35 && ['e', 'enter', ' ', 'f', 'z', 'j'].includes(k)) ok(); return; } if (k === 'z' && api.again && panel.classList.contains('on') && !e.repeat && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopImmediatePropagation(); api.again(); } }, true);
  function ok() { const c = C; if (!c) return; ping(1.3); shut(); if (c.done) c.done(); } function shut() { if (!C) return; C = null; body.classList.remove('briefing'); sheet.classList.remove('on'); }
  // o: { mr, name, task, where, how, go, spots: [{ x, z, name, k }] , done }
  function brief(o) { C = o; T = 0; put(mrE, o.mr || ''); put(nameE, o.name); listE.textContent = ''; listE.append(li('task', 'What to do', o.task)); if (o.where) listE.append(li('where', 'Where', o.where)); if (o.how) listE.append(li('how', 'How', o.how)); goE.firstChild.textContent = o.go || 'Start'; const m = !!(o.spots && o.spots.length); card.classList.toggle('plain', !m); body.classList.add('briefing'); sheet.classList.add('on'); card.scrollTop = 0; }

  const api = {
    way: WAY, nav, brief, ok, shut, pins, arrows, panel, again: null, lose, get card() { return C; }, get text() { return { cap: capE.textContent, line: lineE.textContent, how: howE.hidden ? '' : howE.textContent, side: distE.textContent, on: panel.classList.contains('on') }; },
    /* once a picture, after the camera has been set. a: null, or what the story (or a job) wants to be shown
       { to: { x, z, y, name }, foes: [{ x, y, z }], tell: { … }, arrows: true, pin: true, hide: near enough to do it } ; plain: { x, z, col } only a line on the maps */
    step(dt, me, a, plain) {
      if ((roomT -= dt) < 0 || !room) { room = space(); roomT = 0.25; } camera.updateMatrixWorld(); const wheels = a && a.wheels !== undefined ? a.wheels : me.wheels, to = a && a.to ? a.to : plain; const near = to ? hypot(to.x - me.x, to.z - me.z) : 0; WAY.col = plain && !(a && a.to) ? plain.col || '#ffb238' : '#ffb238'; follow(dt, me, to && near > 4 && !(a && a.route === false) ? to : null, wheels, C ? 9 : TOUCH ? 2.2 : 4); tell(a ? a.tell : null);
      const live = a && a.to && !a.quiet && !C; lay(dt, live && !me.air && near > (wheels ? 9 : 5)); show(pins[0], live && a.pin !== false ? { ...a.to, d: near } : null, false, a && a.hide); const f = (a && !C && a.foes) || []; for (let i = 1; i < pins.length; i++) show(pins[i], f[i - 1], true, false);
      if (C) { T += dt; if (C.spots && C.spots.length) { const r = plan.getBoundingClientRect(), d = min(2, devicePixelRatio || 1), w = round(r.width * d), h = round(r.height * d); if (w > 4 && (plan.width !== w || plan.height !== h)) { plan.width = w; plan.height = h; } if (w > 4) drawPlan(plan, d, { me, spots: C.spots, way: WAY, t: T }); } }
    },
    off() { tell(null); shut(); lose(); arrows.visible = false; for (const p of pins) show(p, null); },
  };
  return api;
}
