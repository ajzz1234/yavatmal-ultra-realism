// The pages of the menu that belong to the hero: one's own vehicles, the bag, the counter of a shop, and the photo mode. Also puts together what belongs to it:
// owner.js, shops.js, wanted.js, fest.js and pad.js.
import { THREE, asset, TOUCH, U, APP } from './core.js';
import { createOwner, WHEELS, SHIRTS, rupees } from './owner.js';
import { createShops, GOODS } from './shops.js';
import { createWanted } from './wanted.js';
import { createFest } from './fest.js';
import { createPad } from './pad.js';
import { createCheats } from './cheats.js';
import { createArsenal } from './arsenal.js';
import { createBanter } from './banter.js';
const $ = (id) => document.getElementById(id), body = document.body, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const GPIC = ['water', 'biscuits', 'samosa', 'sweets', 'fruit', 'medicine', 'petals', 'gulal', 'rocket', 'chai', 'gold', 'repair', 'tune', 'till', 'shirt', 'paint'];      // assets/img/goods.webp, four to a row

export async function createMore({ post = null, game, store, scene, camera, canvas, jobs, menu, setSky, skyNow, draw, act, sizeUp }) {
  const roam = game.roam, owner = createOwner({ game, store }), fest = createFest({ scene, game }), wanted = createWanted({ game }), t = game.street.tools, S = owner.S; let deal = null, shot = null, busyBed = false;
  const NEXT = () => (skyNow() === 'Golden hour' ? ['Sleep until night', 'Night'] : U.night.value > 0.5 ? ['Sleep until morning', 'Morning'] : ['Rest until evening', 'Golden hour']);
  async function sleep() { if (busyBed) return; busyBed = true; const f = $('fade'), [, to] = NEXT(); f.classList.add('on'); await wait(750); await setSky(to, false); const j = roam.j; j.pv = j.maxPv || 250; roam.nos = 100; owner.save(); await wait(350); f.classList.remove('on'); owner.note({ Morning: 'Good morning', Night: 'It is night over Yavatmal' }[to] || 'The sun is low', 'Rested, and healthy again'); busyBed = false; }
  const shops = await createShops({ game, owner, scene, sleep, bed: () => NEXT()[0], busy: () => !!jobs.active, openDeal: (f) => { deal = f; menu(true, 'deal'); } }); shops.fest = fest.use; shops.seen = wanted.seen; const pad = createPad({ game, act }), cheats = createCheats({ game, store, owner, act, menu, jobs, busy: () => !!(game.street && game.street.quiet) }), arsenal = createArsenal({ game, scene, camera, post }); roam.arsenal = game.actors3.arms = arsenal; const banter = createBanter({ game, people: game.actors3.people });

  // ---- cards: a picture, two lines, one button
  function card({ pic, at, cols, rows, swatch, name, text, side, label, price, off, on, fn }) {
    const c = el('div', 'card' + (on ? ' on' : '')), i = el('i', 'pic'); if (swatch !== undefined) i.append(el('i')), i.firstChild.style.background = '#' + swatch.toString(16).padStart(6, '0'); if (pic) { i.style.backgroundImage = `url(${asset(pic)})`; i.style.backgroundSize = `${cols * 100}% ${rows * 100}%`; i.style.backgroundPosition = `${(at % cols) / (cols - 1) * 100}% ${Math.floor(at / cols) / (rows - 1) * 100}%`; } c.append(i);
    const m = el('div', 'mid'); m.append(el('b', '', name)); if (side) m.lastChild.append(el('u', '', side)); if (text) m.append(el('span', '', text)); c.append(m); if (label) { const b = el('button', '', label); if (price) b.append(el('em', '', rupees(price))); b.disabled = !!off; b.onclick = fn; c.append(b); } return c;
  }
  const purse = () => { const e = $('purse'); if (e) e.textContent = rupees(roam.argent); }, veh = (id) => ({ pic: 'img/garage.webp', at: WHEELS.findIndex((w) => w.id === id), cols: 4, rows: 4 }), good = (id) => ({ pic: 'img/goods.webp', at: Math.max(0, GPIC.indexOf(id)), cols: 4, rows: 4 });
  const lead = (k, name) => { const s = k === 'home' ? shops.HOME : shops.find(k); if (!s) return; jobs.way = { x: s.x, z: s.z }; menu(false); owner.note(name, 'Follow the purple mark on the map'); };

  function vehicles() {
    const box = $('vehicles'); box.textContent = ''; purse(); const now = owner.idOf(owner.vehicle), lying = roam.mode === 'pied' && roam.board.fallen(); if (lying) box.append(card({ ...veh('rx'), name: 'Set upright', text: 'The bike on its side next to you', label: 'Lift it', fn: () => { menu(false); roam.board.raise(); } }));
    for (const w of WHEELS) { const mine = owner.has(w.id); box.append(card({ ...veh(w.id), name: w.name, side: `${w.top} km/h`, text: w.text, on: w.id === now, label: w.id === now ? 'You are on it' : mine ? 'Bring it here' : 'To a garage', price: mine ? 0 : w.price, off: w.id === now || game.mode === 'car', fn: () => { if (!mine) return lead(w.id === 'pedicab' ? 'cycles' : 'garage', 'Garage'); menu(false); owner.call(w.id); } })); }
  }
  function bag() {
    const box = $('bag'); box.textContent = ''; purse(); const L = Object.keys(GOODS).filter((id) => shops.bag[id] > 0); if (!L.length) box.append(el('p', 'none', 'The bag is empty. Stand still before a shop to go in: provisions, medicine, sweets, shirts, garages.')); for (const id of L) { const g = GOODS[id]; box.append(card({ ...good(id), name: g.name, side: '×' + shops.bag[id], text: g.text, label: g.throw ? (id === 'rocket' ? 'Light one' : 'Throw') : 'Use', fn: () => { menu(false); shops.use(id); } })); }
    const n = S.shirt; box.append(card({ ...good('shirt'), swatch: SHIRTS[n][1] ?? 0xa11116, name: `${SHIRTS[n][0]} shirt`, text: 'Change it in your room, buy others where cloth is sold', label: 'To your room', fn: () => lead('home', 'Your room') })); const way = el('div', 'ways'); way.append(el('h3', '', 'Show me the nearest')); const o = el('div', 'opts'); for (const [k, a] of [['kirana', 'Provisions'], ['medical', 'Medical store'], ['sweets', 'Sweets'], ['cloth', 'Shirts'], ['garage', 'Garage'], ['cycles', 'Cycle shop'], ['tea', 'Tea shop'], ['gold', 'Jeweller'], ['bank', 'Savings society']]) { const b = el('button', '', a); b.onclick = () => lead(k, a); o.append(b); } way.append(o); box.append(way);
  }
  function counter() {
    const box = $('deal'); if (!deal) return; purse(); const d = deal(), top = box.scrollTop; box.textContent = ''; const h = el('h3', 'board', d.title); h.lang = 'mr'; box.append(h, el('p', '', d.sub));
    const PIC = { 'Cutting chai': 'chai', 'Gold chain': 'gold', Repair: 'repair', 'Tune the engine': 'tune', 'Your tea shop': 'till', 'Buy this tea shop': 'till' }; if (!d.rows.length) box.append(el('p', 'none', 'Come with a vehicle, then there is something to do here.'));
    for (const r of d.rows) { const id = r.swatch !== undefined ? (/shirt$/.test(r.name) ? 'shirt' : 'paint') : (r.pic ? null : PIC[r.name] || GPIC.find((k) => GOODS[k] && GOODS[k].name === r.name)); box.append(card({ ...(r.pic ? veh(r.pic) : id ? good(id) : {}), swatch: r.swatch, name: r.name, side: r.have ? 'in the bag ×' + r.have : '', text: r.text, label: r.label, price: r.price, off: r.off || r.price > roam.argent, on: r.label === 'Worn', fn: () => { const k = r.fn(); if (k === 'close') { menu(false); return; } if (k) counter(); } })); } box.scrollTop = top;
  }

  // ---- photo mode: the world holds its breath, the camera walks round freely
  const pane = el('div'); pane.id = 'photo'; pane.innerHTML = '<div class="lens"><button data-p="out" aria-label="Wider">Wide</button><input type="range" min="12" max="80" value="45" aria-label="Lens"><button data-p="in" aria-label="Closer">Tele</button></div><div class="bar"><button data-p="save">Save photo</button><button data-p="sky">Light</button><button data-p="end">Done</button></div><p></p>'; body.append(pane); const lens = pane.querySelector('input'), word = pane.querySelector('p'), F = new Map(); let gap = 0, mid = null;
  function photo(on) {
    if (on) { if (game.mode === 'title' || shot) return; const v = owner.vehicle || (game.mode === 'heli' ? roam.gun.hel : roam.j), y = game.mode === 'heli' ? v.y || 0 : (v.y || v.hy || 0) + 1.15, car = game.mode === 'car', c = camera.position, q = car ? camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(6).add(c) : v, tx = q.x, tz = q.z; menu(false); shot = { x: tx, y, z: tz, d: clamp(Math.hypot(c.x - tx, c.y - y, c.z - tz), 1.4, 16), yaw: Math.atan2(c.x - tx, c.z - tz), pitch: Math.asin(clamp((c.y - y) / Math.max(0.5, Math.hypot(c.x - tx, c.y - y, c.z - tz)), -0.2, 0.95)), fov: 45, x0: tx, z0: tz, y0: y, t: 0 }; lens.value = 45; word.textContent = TOUCH ? 'One finger turns, two fingers move and zoom' : 'Drag turns, right button moves, wheel zooms, Esc ends'; body.classList.add('photo'); act.hold(true); }
    else if (shot) { shot = null; F.clear(); body.classList.remove('photo'); act.hold(false); }
  }
  pane.addEventListener('contextmenu', (e) => e.preventDefault()); pane.addEventListener('pointerdown', (e) => { if (e.target !== pane) return; e.preventDefault(); pane.setPointerCapture(e.pointerId); F.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); gap = 0; });
  pane.addEventListener('pointermove', (e) => {
    const p = F.get(e.pointerId); if (!p || !shot) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; const slide = (a, b) => { const k = shot.d * Math.tan(shot.fov * Math.PI / 360) * 2 / innerHeight; shot.x -= Math.cos(shot.yaw) * a * k; shot.z += Math.sin(shot.yaw) * a * k; shot.y = clamp(shot.y + b * k, 0.15, shot.y0 + 6); const r = Math.hypot(shot.x - shot.x0, shot.z - shot.z0); if (r > 9) { shot.x = shot.x0 + (shot.x - shot.x0) * 9 / r; shot.z = shot.z0 + (shot.z - shot.z0) * 9 / r; } };
    if (F.size > 1) { const [a, b] = [...F.values()], g = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (gap) { shot.d = clamp(shot.d * gap / g, 0.7, 26); slide(m.x - mid.x, m.y - mid.y); } gap = g; mid = m; } else if (p.b === 2) slide(dx, dy); else { shot.yaw -= dx * 0.0055; shot.pitch = clamp(shot.pitch + dy * 0.0042, -0.35, 1.45); }
  });
  for (const n of ['pointerup', 'pointercancel']) pane.addEventListener(n, (e) => { F.delete(e.pointerId); gap = 0; }); pane.addEventListener('wheel', (e) => { e.preventDefault(); if (shot) shot.d = clamp(shot.d * Math.exp(e.deltaY * 0.0012), 0.7, 26); }, { passive: false }); lens.addEventListener('input', () => { if (shot) shot.fov = 92 - lens.value; });
  pane.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b || !shot) return; const k = b.dataset.p; if (k === 'end') photo(false); else if (k === 'sky') act.sky(); else if (k === 'save') keep(); else { lens.value = +lens.value + (k === 'in' ? 6 : -6); shot.fov = 92 - lens.value; } });
  addEventListener('keydown', (e) => { if (!shot) return; if (e.key === 'Escape') photo(false); else if (e.key === 'Enter') keep(); e.stopImmediatePropagation(); if (e.key !== 'F5' && e.key !== 'F12') e.preventDefault(); }, true);
  // where the camera stands for this picture; walls are not walked through
  function aim(cam) { if (!shot) return; const s = shot, c = Math.cos(s.pitch); let d = s.d; for (let k = 0.6; k < s.d; k += 0.3) { const x = s.x + Math.sin(s.yaw) * c * k, z = s.z + Math.cos(s.yaw) * c * k, y = s.y + Math.sin(s.pitch) * k; if (roam.obst.pousser(x, z, 0.12, y, 0.05).choc) { d = Math.max(0.6, k - 0.3); break; } } cam.position.set(s.x + Math.sin(s.yaw) * c * d, Math.max(0.14, s.y + Math.sin(s.pitch) * d), s.z + Math.cos(s.yaw) * c * d); cam.lookAt(s.x, s.y, s.z); if (Math.abs(cam.fov - s.fov) > 0.01) { cam.fov = s.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); }
  let saving = false; async function keep() {
    if (saving) return; saving = true; word.textContent = 'One moment…'; const back = sizeUp(true); await wait(30); draw(0.016); draw(0.016); const blob = await new Promise((r) => { draw(0.016); canvas.toBlob(r, 'image/jpeg', 0.94); }); back(); owner.sound('click', { gain: 0.8 }); body.classList.add('flash'); setTimeout(() => body.classList.remove('flash'), 260);
    try { const file = new File([blob], `yavatmal-${Date.now().toString(36)}.jpg`, { type: 'image/jpeg' }); if (APP) { const d = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); if (!APP.save(file.name, String(d).split(',')[1])) throw new Error('no room'); } else if (TOUCH && navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] }); else { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } word.textContent = 'Saved'; } catch (e) { word.textContent = e && e.name === 'AbortError' ? 'Not saved' : 'This browser would not save it'; } saving = false; more.last = blob;
  }

  const TABS = { vehicles, bag, deal: counter, cheats: () => { purse(); cheats.page($('cheats')); } };
  const more = {
    owner, shops, wanted, fest, pad, cheats, arsenal, banter, photo, aim, sleep, last: null, get shooting() { return !!shot; }, get shot() { return shot; }, tab(n) { if (TABS[n]) TABS[n](); if (n !== 'deal') deal = null; body.classList.toggle('dealing', n === 'deal'); const rich = !!TABS[n]; $('purse').hidden = !rich; }, use: (id) => shops.use(id), again() { const id = shops.last || Object.keys(shops.bag).find((k) => GOODS[k] && GOODS[k].throw); if (id) shops.use(id); },
    step(dt) {
      const a = game.street.acts; if (roam.mode === 'pied' && !roam.message && !roam.board.on) { if (roam.board.fallen()) a.ask({ rank: 4, title: 'It lies on its side', opts: [{ key: 'E', label: 'Set upright', fn: () => roam.board.raise() }] }); } wanted.step(dt); cheats.step(); arsenal.step(dt); banter.step(dt); shops.step(dt); fest.step(dt); owner.step(dt);
    },
    stop() { photo(false); arsenal.reset(); banter.reset(); shops.stop(); fest.stop(); owner.save(); },
  }; return more;
}
