// Fingers. src/roam.js and src/gunship.js bring their own thumb stick and buttons (free roam, gunship); this file adds what a phone still needs:
// the pedals and steering of the Smash run, the pedals in every other vehicle, calling the bike, letting go of a ladder, taps that count while the other
// thumb is busy, and the promise that a control never stays pressed after its finger has gone.
export const pad = { steer: 0, gas: 0, brake: 0, nos: false, used: false, tilt: 0 };      // read by bridge.js at every step
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), $ = (id) => document.getElementById(id), body = document.body, finger = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';
const mk = (id, html, parent = body) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; parent.append(d); return d; };

export function createTouch({ canvas, game, act }) {
  const roam = game.roam, manche = roam.manche, zone = $('roam-zone'), heli = $('heli-btns'), quick = $('quick'), invite = roam.invite, sliding = () => body.classList.contains('carmode');
  const claim = (el) => el.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });      // no double-tap zoom, no magnifier, no late mouse click

  // ---- the car's own stick and pedals (Smash run)
  const wheel = mk('drive-zone', ''), stick = mk('drive-stick', '<i></i>'), knob = stick.firstChild, pedals = mk('drive-btns', '<button data-d="gas">GAS</button><button data-d="brake">BRAKE</button><button data-d="nos">NOS</button><button data-d="exit">EXIT</button><button data-d="horn">HORN</button>');
  // ---- two arrows for the left thumb in everything with wheels, unless the player wants the stick; the thumb can slide from one to the other
  const arrows = mk('arrows', '<button data-w="-1" aria-label="Left"><svg viewBox="0 0 24 24"><path d="M15.5 4.5 7.5 12l8 7.5"/></svg></button><button data-w="1" aria-label="Right"><svg viewBox="0 0 24 24"><path d="m8.5 4.5 8 7.5-8 7.5"/></svg></button>'), way = { id: null, to: 0, now: 0, t: 0 }; let style = 'Arrows'; try { style = localStorage.getItem('ytl.wheel') || style; } catch (e) { /* private window */ }
  const point = (e) => { const r = arrows.getBoundingClientRect(); way.to = e.clientX < r.left + r.width / 2 ? -1 : 1; for (const b of arrows.children) b.classList.toggle('on', +b.dataset.w === way.to); }, straight = () => { way.id = null; way.to = 0; for (const b of arrows.children) b.classList.remove('on'); };
  arrows.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (way.id !== null) return; way.id = e.pointerId; point(e); });
  function wheelStyle(n) { if (n) { style = n; try { localStorage.setItem('ytl.wheel', n); } catch (e) { /* private window */ } straight(); } body.classList.toggle('arrowed', style === 'Arrows'); return style; } wheelStyle();
  // an arrow is a switch, a wheel is not: it turns in over a fifth of a second and comes back faster
  function wheelNow() { const t = performance.now(), d = Math.min(0.1, (t - way.t) / 1000); way.t = t; if (way.to !== way.now) { const back = !way.to || way.to * way.now < 0, s = (back ? 9 : 5) * d; way.now = Math.abs(way.to - way.now) <= s ? way.to : way.now + Math.sign(way.to - way.now) * s; } return way.now; }

  const held = new Map(), swipe = new Map(); let thumb = null;      // held: finger → pedal, swipe: fingers driving on the picture itself, as in the original
  const sum = () => {
    const on = (n) => [...held.values()].some((b) => b.dataset.d === n || b.dataset.a === n), S = [...swipe.values()], car = sliding(); let steer = 0, gas = on('gas') ? 1 : 0, brake = on('brake') ? 1 : 0;
    if (car && thumb) { const x = thumb.x; steer = Math.sign(x) * Math.pow(clamp((Math.abs(x) - .06) / .94, 0, 1), 1.25); if (thumb.y > .3) gas = 1; if (thumb.y < -.55) brake = 1; }
    else if (car && style === 'Arrows') steer = way.now; else if (car && S.length) steer = clamp((S[0].x - S[0].x0) / clamp(innerWidth * .13, 60, 80), -1, 1);
    if (style !== 'Arrows') { if (car && S.length === 1 && !brake) gas = 1; if (car && S.length > 1) brake = 1; } if (brake) gas = 0;
    pad.steer = steer; pad.gas = gas; pad.brake = brake; pad.nos = on('nos'); pad.used = car && (thumb || held.size || S.length || way.to || way.now) ? true : false; if (roam.tricks) { roam.tricks.hold.skid = on('skid'); roam.tricks.hold.wheelie = on('wheelie'); }
  };
  const rest = () => { thumb = null; stick.classList.remove('actif'); stick.style.left = stick.style.top = stick.style.bottom = knob.style.transform = ''; };
  const steerTo = (e) => { const R = 56; thumb.x = clamp((e.clientX - thumb.ox) / R, -1, 1); thumb.y = -clamp((e.clientY - thumb.oy) / R, -1, 1); knob.style.transform = `translate(${thumb.x * 38}px, ${-thumb.y * 38}px)`; };
  wheel.addEventListener('pointerdown', (e) => { if (thumb) return; e.preventDefault(); thumb = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }; stick.classList.add('actif'); stick.style.left = e.clientX - 56 + 'px'; stick.style.top = e.clientY - 56 + 'px'; stick.style.bottom = 'auto'; sum(); });
  const pedal = (b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (b.dataset.d === 'exit') { act.mode(); return; } if (b.dataset.d === 'horn' || b.dataset.a === 'horn') { game.hearing.honk(); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 160); return; } held.set(e.pointerId, b); b.classList.add('on'); sum(); });
  for (const b of pedals.children) pedal(b);

  // ---- two more buttons beside the original ones: the throttle of any vehicle, and the bike that comes when it is called
  const extra = (a, t) => { const b = document.createElement('button'); b.dataset.a = a; b.textContent = t; manche.querySelector('.btns').append(b); return b; }, gas = extra('gas', 'GAS'), bike = extra('bike', 'BIKE'), horn = extra('horn', 'HORN'), skid = extra('skid', 'SKID'), rear = extra('wheelie', 'WHEELIE'), fury = extra('rage', 'RAGE'), way_ = extra('style', 'STYLE'); roam.holds = () => [...down.values()].includes(roam._btns.pied); way_.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (roam.arsenal) roam.arsenal.cycle(); });  fury.style.display = 'none'; fury.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (roam.arsenal) roam.arsenal.unleash(); }); for (const b of [gas, horn, skid, rear]) pedal(b); bike.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!bike.hidden) game.exitCarMode('moto'); });

  // ---- the picture: drive on it in the car, look round everywhere else; a second finger zooms
  const eyes = new Map(); let gap = 0, drag = null; const spread = () => { const [a, b] = [...eyes.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isTrusted || !finger(e) || !game.isActive()) return; if (sliding()) { swipe.set(e.pointerId, { x: e.clientX, x0: e.clientX }); sum(); return; } if (game.camera === 'Explore') return;
    eyes.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (eyes.size > 1) { gap = spread(); e.stopImmediatePropagation(); }      // the first finger keeps the view
  }, true);

  // ---- every finger that lands on an original control is remembered, so that it can be let go of whatever happens to the control meanwhile
  const down = new Map(); addEventListener('pointerdown', (e) => {
    if (!e.isTrusted || !finger(e)) return; const t = e.target, b = t.closest && t.closest('#roam-zone, #roam-manche button, #heli-btns button'); if (!b) return; down.set(e.pointerId, b);
    if (b !== zone && b !== gas && ['pied', 'heli', 'tank'].includes(roam.mode)) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
  }, true);
  addEventListener('pointermove', (e) => {
    if (e.pointerId === way.id) { point(e); return; }
    if (thumb && e.pointerId === thumb.id) { steerTo(e); sum(); return; } const s = swipe.get(e.pointerId); if (s) { s.x = e.clientX; sum(); return; }
    const y = eyes.get(e.pointerId); if (y) { y.x = e.clientX; y.y = e.clientY; if (eyes.size === 2) { const n = spread(); roam.zoom = clamp(roam.zoom * gap / n, .55, 3.2); gap = n; } return; }
    if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; if ((drag.far += Math.hypot(dx, dy)) < 14) return; const c = roam.cam; c.yaw -= dx * .0065; c.pitch = clamp(c.pitch + dy * .0042, -.62, 1.25); c.libre = 1.8; }      // a finger that hits can go on to aim
  });
  const cancel = (el, id) => el.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, pointerType: 'touch' }));
  const lift = (e) => {
    if (!e.isTrusted) return; const id = e.pointerId; if (id === way.id) straight(); const el = down.get(id); if (el) { down.delete(id); if (!e.composedPath().includes(el)) cancel(el, id); } if (drag && drag.id === id) drag = null;
    if (eyes.delete(id) && eyes.size === 1) { const [k, p] = [...eyes][0]; canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: k, pointerType: 'touch', clientX: p.x, clientY: p.y, button: 0 })); }      // the finger that stays takes over the view
    const b = held.get(id); if (b) { held.delete(id); if (![...held.values()].includes(b)) b.classList.remove('on'); } if (thumb && thumb.id === id) rest(); swipe.delete(id); sum();
  };
  addEventListener('pointerup', lift, true); addEventListener('pointercancel', lift, true);
  function release() { for (const [id, el] of down) cancel(el, id); down.clear(); for (const b of held.values()) b.classList.remove('on'); held.clear(); swipe.clear(); eyes.clear(); drag = null; straight(); rest(); sum(); }
  addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); }); document.addEventListener('contextmenu', (e) => { if (body.classList.contains('game')) e.preventDefault(); });

  // ---- camera, weather, menu: a click is only sent for a lone finger, a tap here counts beside a busy thumb too
  let tap = null; quick.addEventListener('pointerdown', (e) => { const b = finger(e) && e.target.closest('[data-do]'); if (b) tap = { id: e.pointerId, b, x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', (e) => { if (!tap || e.pointerId !== tap.id) return; const { b, x, y } = tap; tap = null; if (Math.hypot(e.clientX - x, e.clientY - y) < 24) act[b.dataset.do](); }); addEventListener('pointercancel', (e) => { if (tap && e.pointerId === tap.id) tap = null; });
  for (const el of [canvas, zone, manche, heli, quick, invite, wheel, pedals, arrows]) claim(el);

  // ---- the armoury sells at the first touch, which on a phone is also how one scrolls: there, only a real tap buys
  const shop = $('armoury-modal'); if (shop) { shop.addEventListener('pointerdown', (e) => { if (e.isTrusted && finger(e)) e.stopImmediatePropagation(); }, true); shop.addEventListener('click', (e) => { if (!body.classList.contains('touch-ui') || e.pointerType === 'mouse') return; const b = e.target.closest('.arm-item button, .arm-x') || (e.target === shop ? shop : null); if (b && !b.disabled) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' })); }); }

  // ---- after roam.ecran() has written its line and shown its buttons: words that make sense without a keyboard
  const B = roam._btns, jetty = () => roam.jet && roam.jet.t > 0; let mode = '';
  B.monter.textContent = 'USE'; B.rage = fury;
  function frame() {
    const m = roam.mode, foot = m === 'pied'; if (m !== mode) { mode = m; if (m !== 'pied' && roam.courir) { roam.courir = false; B.courir.classList.remove('on'); } for (const k of ['nos', 'frein']) if (![...down.values()].includes(B[k])) B[k].classList.remove('on'); }
    if (!body.classList.contains('touch-ui')) return;
    const wheels = m === 'moto' || m === 'auto' || m === 'tank'; if (way.id !== null && !wheels && !sliding()) straight(); gas.style.display = wheels ? '' : 'none'; horn.style.display = wheels && m !== 'tank' ? '' : 'none'; const legs = m === 'moto' && roam.mounts && roam.mounts.legs, cab = legs && roam.moto.kind === 'pedicab', two = m === 'moto' && !cab; skid.style.display = wheels && m !== 'tank' && !cab ? '' : 'none'; rear.style.display = two && !legs ? '' : 'none'; if (body.classList.contains('bike') !== two) body.classList.toggle('bike', two); if (two) { B.pied.style.display = ''; B.pied.textContent = 'KICK'; B.pied.classList.remove('on'); if (!legs) { B.poing.style.display = ''; B.poing.textContent = 'PUNCH'; B.poing.classList.remove('on'); } } const w = legs ? 'PEDAL' : 'GAS'; if (gas.textContent !== w) { gas.textContent = w; horn.textContent = legs ? 'BELL' : 'HORN'; } B.monter.style.display = foot ? '' : 'none'; const a = roam.j, far = foot && a && !jetty() && !roam.grimpe && !roam.escalade && !roam.assis && !roam.message && (roam.moto.wrecked || Math.hypot(roam.moto.x - a.x, roam.moto.z - a.z) > 7); bike.style.display = far ? '' : 'none';
    if (foot && roam.arsenal) { const l = roam.arsenal.label(), h = roam.arsenal.heavy(); if (l && B.poing.textContent !== l) B.poing.textContent = l; if (h) { if (B.pied.textContent !== h) B.pied.textContent = h; B.pied.style.display = ''; } else if (roam.arsenal.STYLES.some((s) => s.name.toUpperCase() === B.pied.textContent)) B.pied.textContent = 'KICK'; way_.style.display = h ? '' : 'none'; } else way_.style.display = 'none';
    let t = invite.dataset.t || '', say = t, free = true; const n = (t.match(/<kbd>/g) || []).length;
    if (m === 'heli') say = ''; else if (m === 'tank') { const tk = roam.forces.tank; say = `${/LOCKED/.test(t) ? 'Locked on the chopper' : tk && tk.fireCd > 0 ? 'Loading' : 'Cannon ready'}, armour ${Math.round(tk ? tk.hp : 0)}`; free = false; } else if (wheels) { const q = /HP (\d+)%/.exec(t); say = q ? `Condition ${q[1]}%` : ''; free = false; }
    else if (foot && jetty() && t.includes('Drop')) { say = `Jetpack ${Math.ceil(roam.jet.t)} s`; free = false; } else if (roam.grimpe) { say = 'Stick up or down. JUMP lets go'; free = false; } else if (n > 1) say = '';
    if (!say || !free) roam.inviteAction = null; const plain = say === t; if (!plain && say && invite.textContent !== say) invite.textContent = say; if (!plain && !say) invite.classList.remove('on'); B.monter.classList.toggle('on', foot && plain && !!t && n === 1 && t.startsWith('<kbd>F') || foot && t.includes('Armoury'));
  }
  // what the arrows, the pedal and the tilt of the phone add to the vehicle under the hero; BRAKE held at a standstill drives back
  function mix(e) { const w = wheelNow(); if (!['moto', 'auto', 'tank'].includes(roam.mode)) return; const s = w + pad.tilt; if (s) e.cote = clamp(e.cote + s, -1, 1); if (style === 'Arrows' && roam.freinBtn && !pad.gas) { const v = roam.mode === 'tank' ? roam.forces.tank : roam[roam.mode]; if (v && (v.v || 0) < 0.8) { e.frein = false; e.av = -1; } } }
  return { frame, mix, wheelStyle, turnWheel: () => { wheelNow(); if (sliding()) sum(); }, release, get busy() { return down.size + held.size + swipe.size + (thumb ? 1 : 0); } };
}
