// Yavatmal, Blender edition: loads the town built by blender/, runs the game of src/ and showcase/ in it, and draws the menus.
import './fix.js';
import { buildFit, firstLoad, firstTier, mixed, pixels, sharpness } from './fit.js';
import { THREE, U, Q, TOUCH, RICH, dress, addRuin, clearRuins, trouble, guard, startLean, up, BUILD, METRO, HD, PLAIN } from './core.js';
import { MAP } from '../src/mapdata.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildWorld } from './world.js';
import { buildFlora } from './flora.js';
import { buildCrops } from './crops.js';
import { buildClutter } from './clutter.js';
import { buildDust } from './dust.js';
import { buildLife } from './life.js';
import { buildSky, WEATHER } from './sky.js';
import { buildPost } from './post.js';
import { buildProps, PROP_LIST, nearestS } from './props.js';
import { reserved } from './places.js';
import { createGameBridge } from './bridge.js';
import { buildJobs, JOBS } from './jobs.js';
import { createStyle } from './style.js';
import { createMore } from './more.js';
import { createGyro } from './gyro.js';
import { pad } from './touch.js';
import { createStory } from './story.js';
import { createGuide } from './guide.js';
import { drawMini, bigMap, town } from './map.js';
import { ARMOURY } from '../src/ville.js';
import { hollowVille } from './hollow.js';
import { createBack } from './back.js';

const $ = (id) => document.getElementById(id), body = document.body, store = { get: (k, d) => { try { return localStorage.getItem('ytl.' + k) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('ytl.' + k, v); } catch (e) { /* private window */ } } };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let state = 'load', paused = false, lastInput = 0;

// ---- how much is drawn. lvl: post-processing (post.js); R: modelled facades; r0, r1: full and light trees; sh: shadow map reach; props, detail, view: metres
const TIERS = sharpness({
  Low:    { lvl: 0, folk: 12, folkR: 40, grass: 17, heap: 28, dens: 0.5, dpr: 0.9, R: 34, r0: 13, r1: 48, sh: 42, props: 60, detail: 150, view: 620, leaf: false, every: 3 },
  Medium: { lvl: 1, folk: 22, folkR: 52, grass: 27, heap: 44, dens: 0.75, dpr: 1.0, R: 50, r0: 24, r1: 72, sh: 52, props: 85, detail: 230, view: 950, leaf: false, every: 2 },
  High:   { lvl: 2, folk: 40, folkR: 75, grass: 44, heap: 70, dens: 1, dpr: 1.5, R: 70, r0: 34, r1: 100, sh: 62, props: 120, detail: 330, view: 1500, leaf: true, every: 1 },
  Ultra:  { lvl: 3, folk: 60, folkR: 95, grass: 58, heap: 90, dens: 1, dpr: 1.75, R: 85, r0: 42, r1: 125, sh: 70, props: 150, detail: 420, view: 1700, leaf: true, every: 1 },
});
const ORDER = Object.keys(TIERS); const crowdSize = { max: 24, R: 60 }; let TOWN = null, CROP = null, CL = null, DUST = null, life = null, lifeX = 0, lifeZ = 0; let auto = true, tier = TIERS[Q.get('gfx')] ? Q.get('gfx') : store.get('gfx', 'Auto'); if (TIERS[tier]) auto = false; else tier = firstTier('ytl.fit'); let T = TIERS[tier]; crowdSize.max = T.folk; crowdSize.R = T.folkR;

// ---- renderer. WebGL2 by default: the path every phone and computer has, and the one that is tested; ?webgpu=1 tries WebGPU
const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: Q.get('webgpu') !== '1', powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.15, 3600); { const add = scene.add; scene.add = function (...o) { for (const x of o) if (x && x.traverse && (x.isMesh || x.isGroup)) dress(x); return add.apply(this, o); }; }
const canvas = renderer.domElement; guard(canvas); canvas.id = 'view'; canvas.tabIndex = -1; body.prepend(canvas); const controls = new OrbitControls(camera, canvas); controls.enabled = false; controls.enableDamping = true; controls.dampingFactor = 0.07; controls.maxPolarAngle = 1.53; controls.maxDistance = 420; canvas.addEventListener('contextmenu', (e) => e.preventDefault());

let W, F, S, P, props, game, jobs, ville, gl, more = null, story = null, guide = null; const prog = { v: 0, add(x) { this.v = Math.min(1, this.v + x); $('load').querySelector('.bar i').style.transform = `scaleX(${this.v})`; } };
const DYN = { hold: 0, k: 1, acc: 0, n: 0, wait: 2, bad: 9, ...firstLoad('ytl.fit') }, LEAN = { folk: 5, folkR: 26, grass: 8, heap: 15, dens: 0.3, R: 28, r0: 9, r1: 36, sh: 34, props: 46, detail: 120 };      // lean: the lightest setting at the lowest resolution is still too slow, so fewer things stand around
if (!auto) DYN.less = null; T = mixed(TIERS, tier, DYN, LEAN); if (startLean) DYN.k = 0.8; crowdSize.max = T.folk; crowdSize.R = T.folkR;
let sized = '';
function size() { const w = innerWidth, h = innerHeight, o = pixels(Math.min(devicePixelRatio || 1, T.dpr), tier, DYN.k), d = o.canvas, id = w + 'x' + h + '@' + d.toFixed(3) + '/' + o.part.toFixed(3); if (id === sized) return; if (P) P.share(o.part); sized = id; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(d); renderer.setSize(w, h); }
addEventListener('resize', size);
function sizeUp() { const d = Math.max(renderer.getPixelRatio(), Math.min(2, devicePixelRatio || 1)); sized = ''; P.share(1); renderer.setPixelRatio(d); renderer.setSize(innerWidth, innerHeight); return () => { sized = ''; size(); }; }      // a photo is taken as sharp as the screen is
function setTier(name) { tier = name; T = mixed(TIERS, name, DYN, LEAN); crowdSize.max = T.folk; crowdSize.R = T.folkR; P.rebuild(T.lvl); W.finish(T.lvl > 0); F.shadows(T.leaf); F.refresh(); S.sun.shadow.autoUpdate = T.every === 1; size(); mark(); }
const fit = buildFit('ytl.fit', { renderer, DYN, ORDER, get tier() { return tier; }, get auto() { return auto; }, set: setTier, size, draw: () => draw(0.016), compile: (all) => P.compile(all) }), adapt = fit.adapt;

// ---- compile without freezing the page: the shaders are linked in the background while the loading screen is up
const compile = (all) => P.compile(all);

// ---- weather
const SKIES = Object.keys(WEATHER); let sky = WEATHER[Q.get('sky')] ? Q.get('sky') : store.get('sky', 'Golden hour'); if (!WEATHER[sky]) sky = 'Golden hour';
async function setSky(name, keep = true) { sky = name; if (keep) store.set('sky', name); mark(); await S.set(name); rainSound(); }
function rainSound() { const w = WEATHER[sky], h = game && game.hearing; if (h) h.air = { rain: w.rain || 0, night: w.night || 0 }; }      // what the weather sounds like: hearing.js
function thunder() { const h = game && game.hearing; if (h && !paused) h.thunder(state === 'game' ? 1 : 0.5); }

// ---- the town filmed for the title screen, and the fixed views of "Look around": [from, to, look at, field of view]
const REEL = [
  [[-45.5, 2.0, -62], [-41.2, 2.1, -78], [-34, 3.2, -116], 44], [[36, 24, 128], [70, 27, 112], [-8, 3, 30], 40], [[-1.5, 2.3, -106], [-9, 2.2, -111], [-34, 3.6, -124], 42], [[104, 1.7, -684], [100, 1.8, -668], [94, 3, -636], 44], [[-20, 1.5, 100], [-16, 3.2, 92], [-15, 3.4, 58], 46], [[150, 62, -170], [112, 56, -196], [0, 0, -20], 36],
];
const VIEWS = { 'B. C. Mor Marg': [[-43, 2.05, -71], [-34.5, 3.1, -112]], 'Tiranga Chowk': [[-30, 3.6, -98], [-28, 3.4, -130]], 'Maidan gate': [[-22.5, 2.5, 76], [-17.4, 3.3, 58]], 'Bus Stand Road': [[104, 1.7, -684], [94, 3, -636]], 'Over the maidan': [[125, 88, -195], [0, 0, -10]], Rooftops: [[68, 34, 138], [-20, 6, 40]] };
let reel = 0, rt = 0; const vA = new THREE.Vector3(), vB = new THREE.Vector3(), LEN = 9;
function film(dt) {
  rt += dt; const [a, b, l, fov] = REEL[reel], k = clamp(rt / LEN, 0, 1), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65; camera.position.lerpVectors(vA.set(...a), vB.set(...b), e); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.lookAt(...l); camera.updateMatrixWorld();
  $('fade').classList.toggle('on', rt > LEN - 0.55); if (rt > LEN) { reel = (reel + 1) % REEL.length; rt = 0; } if (game && game.ready) game.attract(dt, nearestS(l[0], l[2]));
}
let fly = null; function goView(name) { const v = VIEWS[name]; fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...v[0]), t1: new THREE.Vector3(...v[1]), k: 0 }; for (const b of $('shots').children) b.classList.toggle('on', b.textContent === name); }
canvas.addEventListener('pointerdown', () => { fly = null; });
for (const e of ['pointerup', 'keydown']) addEventListener(e, () => { if (game && game.ready && state === 'title') game.unlock(); }, { passive: true });      // the first touch on the title screen starts its music

// ---- states
function go(next) { body.classList.remove('loading', 'title', 'tour', 'menu', 'game'); state = next; body.classList.add(next); if (next !== 'title') $('fade').classList.remove('on'); }
const toTitle = () => { paused = false; if (guide) guide.off(); if (more) more.stop(); if (game && game.isActive()) game.stop(); go('title'); controls.enabled = false; rt = 0; rainSound(); };
async function play(smash, tale) {
  if (!game || !game.ready) return; $('fade').classList.add('on'); game.unlock(); await new Promise((r) => setTimeout(r, 420)); go('game'); await game.start(); if (smash) await game.enterSmashMode(); F.refresh(); rainSound(); lastInput = performance.now(); const open = () => $('fade').classList.remove('on'), told = tale && story; if (!told) setTimeout(open, 160);      // the story opens the curtain itself, when its first picture stands
  coach(smash); if (told) { $('hint').classList.remove('on'); try { await story.go(); } finally { if (!body.classList.contains('film')) open(); } }
}
// the phone had closed the game in the middle of it: on with it, without the title
let back = null; async function comeBack() { $('fade').classList.add('on'); await play(false, false); const id = await back.go(setSky); ui.big('पुन्हा सुरू', id ? 'The phone closed the game. On with the mission' : 'The phone closed the game. You are back where you were', null); if (id) { $('fade').classList.add('on'); try { await story.go(id); } finally { if (!body.classList.contains('film')) $('fade').classList.remove('on'); } } }
let coached = 0; function coach(smash) {
  $('hint').innerHTML = TOUCH ? (smash ? (body.classList.contains('arrowed') ? '<b>Arrows steer</b>GAS and BRAKE are on the right. EXIT gets you out.' : '<b>Left thumb steers</b>Up is gas, down is brake. EXIT gets you out.') : '<b>Left thumb walks</b>Drag the right side to look round. USE is for vehicles, ladders and the shop.') : smash ? '<kbd>W A S D</kbd>Drive<kbd>Shift</kbd>Nitro<kbd>G</kbd>Get out<kbd>Esc</kbd>Menu' : '<kbd>W A S D</kbd>Move<kbd>F</kbd>Vehicles<kbd>V</kbd>Camera<kbd>T</kbd>Weather<kbd>Esc</kbd>Menu, map and jobs';
  $('hint').classList.add('on'); clearTimeout(coached); coached = setTimeout(() => $('hint').classList.remove('on'), 9000);
}
// under the map of the pause menu (the whole town, Android app only): how much of the town round the player stands, and what went wrong if anything did. One screenshot of it tells all
function report() { if (!TOWN || !$('town')) return; const s = TOWN.state(); $('town').textContent = `App ${s.v} · ${tier}${auto ? ' (Auto)' : ''}${DYN.lean ? ' lean' : ''} · ${Math.round(1 / Math.max(took, 0.004))} pictures a second · ${HD.on ? `HD set ${HD.n} (${Math.round(HD.mb)} MB)` : 'HD set: not installed'} · town round here: ${s.up} of ${s.all} squares${s.wait ? `, ${s.wait} on their way` : ''}${s.fails ? ` · ${s.fails} problems, last ${s.last}` : ''}${back && back.why() ? ` · last stop: ${back.why()}` : ''}`; }
HD.ready.then(() => { if (!METRO || HD.on || !$('fine')) return; $('fine').textContent = RICH ? 'Ordinary pictures. For the HD set, install the file Yavatmal-HD as well.' : 'Ordinary pictures, because this phone is short of memory at the moment.'; $('fine').hidden = false; });
function menu(on, tab) {
  if (more && more.shooting) return;
  if (on) { if (document.pointerLockElement) document.exitPointerLock(); body.classList.add('menu'); paused = state === 'game'; if (paused) { game.keys.clear(); if (game.sound) game.sound.suspend(); } $('mode-btn').textContent = game && game.mode === 'car' ? 'Back on foot' : 'Smash run'; if (TOWN && !$('town')) { const p = document.createElement('p'); p.id = 'town'; $('bigmap').parentNode.append(p); } $('plain').hidden = !PLAIN.on; if (PLAIN.on) $('plain').textContent = `Colour protection on: ${PLAIN.n} pictures kept safe from this browser's dark mode.`; report(); showTab(tab || (state === 'game' ? 'map' : 'settings')); mark(); }
  else { body.classList.remove('menu'); if (paused && game.sound) game.sound.resume(); paused = false; }
}
function showTab(t) { for (const e of document.querySelectorAll('.tab')) e.classList.toggle('on', e.dataset.for === t); for (const b of document.querySelectorAll('#menu nav button')) b.classList.toggle('on', b.dataset.tab === t); if (t === 'map' && big) { const m = me(); big.centre(m.x, m.z); } if (t === 'jobs') listJobs(); if (t === 'story' && story) story.list($('story')); if (more) more.tab(t); }
const ACT = {
  title: toTitle, resume: () => menu(false), pause: () => menu(true), vehicles: () => menu(true, 'vehicles'), map: () => { if (state === 'game' && TOUCH) menu(true, 'map'); }, cheats: () => { if (state === 'game') menu(true, 'cheats'); }, photo: () => more && more.photo(true), hold: (on) => { paused = on; if (game.sound) game.sound[on ? 'suspend' : 'resume'](); if (on) game.keys.clear(); }, settings: () => menu(true, 'settings'), quit: () => { menu(false); jobs.stop(); toTitle(); }, smash: () => play(true), story: () => play(false, true), cam: () => game.cycleCam(), radio: () => game.nextRadio(), sky: () => setSky(SKIES[(SKIES.indexOf(sky) + 1) % SKIES.length]),
  mode: async () => { menu(false); if (game.mode === 'car') await game.exitCarMode(null); else { await game.enterSmashMode(); if (TOUCH) coach(true); } F.refresh(); },
  tour: () => { go('tour'); controls.enabled = true; goView('B. C. Mor Marg'); fly.k = 1; fly.p0 = fly.p1; fly.t0 = fly.t1; camera.fov = 50; camera.updateProjectionMatrix(); },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do],[data-tab]'); if (!b || b.disabled) return; if (b.dataset.tab) showTab(b.dataset.tab); else ACT[b.dataset.do](); if (document.activeElement && document.activeElement !== body) document.activeElement.blur(); }); $('go').onclick = () => play(false);
addEventListener('keydown', (e) => {
  lastInput = performance.now(); if (body.classList.contains('menu')) { if (['Escape', 'p', 'P'].includes(e.key)) { e.stopImmediatePropagation(); menu(false); } else if (state === 'game') e.stopImmediatePropagation(); return; } if (e.repeat || (game && game.roam && game.roam.weapons.shopOpen)) return;
  if (e.key === 't' || e.key === 'T') ACT.sky(); if (state === 'game') { const k = e.key.toLowerCase(); if (k === 'm') menu(true, 'map'); else if (k === 'i') menu(true, 'bag'); else if (k === '`' || e.code === 'Backquote') menu(true, 'cheats'); else if (k === 'tab') { e.preventDefault(); menu(true, 'vehicles'); } else if (k === 'l' && more && !document.body.classList.contains('acting')) more.again(); else if (k === '0' && more) more.photo(true); } if (state === 'title' && e.key === 'Enter' && document.activeElement === body) play(false); if (state === 'tour' && e.key === 'Escape') toTitle();
}, true);
// mouse look: click the picture to catch the pointer, as in any PC game; Esc lets it go and opens the menu
window.__back = () => { if (state === 'title' && !body.classList.contains('menu')) return 'no'; document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); return 'yes'; };      // the back button of the Android app
let locked = false; canvas.addEventListener('pointerdown', (e) => { if (state === 'game' && !TOUCH && !paused && e.pointerType === 'mouse' && !locked && game.camera !== 'Explore' && !(game.roam.weapons.shopOpen)) { const p = canvas.requestPointerLock && canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } });
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && state === 'game' && !paused && !game.roam.weapons.shopOpen && game.camera !== 'Explore') menu(true); });
addEventListener('mousemove', (e) => { if (!locked || state !== 'game' || paused || game.mode === 'car') return; const c = game.roam.cam; c.yaw -= clamp(e.movementX, -160, 160) * 0.0024; c.pitch = clamp(c.pitch + clamp(e.movementY, -160, 160) * 0.0019, -0.62, 1.25); c.libre = 1.8; });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'game' && !paused) menu(true); });

// ---- settings
function opts(id, list, now, pick) { const o = $(id); if (!o.children.length) for (const n of list) { const b = document.createElement('button'); b.textContent = n; b.dataset.v = n; b.onclick = () => pick(n); o.append(b); } for (const b of o.children) b.classList.toggle('on', b.dataset.v === now()); }
const LOUD = { Off: 0, Low: 0.35, Medium: 0.65, High: 1 }; function loud() { const h = game && game.hearing, v = (k) => LOUD[store.get('ytl.' + k, 'High')] ?? 1; if (h) h.ears.volume(v('fx'), v('music')); }
let touchUi = null; const ARMED = /^(gun|rpg|katta|shot)$/, GY = TOUCH ? createGyro() : null; if (GY) { body.classList.add('phone'); GY.heard(() => { if (paused) mark(); }); }
// turning the phone turns the view (always, or with a gun up), tilting it turns the wheel
function tiltPhone() { const o = GY.frame(), m = game.mode, r = game.roam, wheels = m === 'car' || ['moto', 'auto', 'tank'].includes(m); pad.tilt = wheels ? o.wheel : 0; if (m === 'car' || paused || state !== 'game' || body.classList.contains('film') || body.classList.contains('finish')) return; const gun = r.weapons && ARMED.test(r.weapons.active) && m === 'pied'; if (GY.S.look === 'Off' || GY.S.look !== 'Always' && !gun || ['moto', 'auto'].includes(m) && GY.S.steer === 'On') return; if (!o.yaw && !o.pitch) return; const c = r.cam, k = gun ? 0.7 : 1; c.yaw -= o.yaw * k; c.pitch = clamp(c.pitch - o.pitch * k, -0.62, 1.25); if (Math.abs(o.yaw) + Math.abs(o.pitch) > 0.0015) c.libre = 1.8; }
window.__gyro = GY; window.__tilt = tiltPhone; function mark() { opts('sky-menu', SKIES, () => sky, setSky); opts('film-menu', ['Natural', 'Cinematic'], () => store.get('ytl.look', 'Natural'), (n) => { store.set('ytl.look', n); mark(); }); if (P) P.film.value = store.get('ytl.look', 'Natural') === 'Cinematic' ? 1 : 0; opts('gfx', ['Auto', ...ORDER], () => (auto ? 'Auto' : tier), (n) => { store.set('gfx', n); auto = n === 'Auto'; DYN.k = 1; DYN.bad = 9; fit.reset(); setTier(auto ? firstTier('ytl.fit', true) : n); mark(); }); for (const [id, k] of [['vol-music', 'music'], ['vol-fx', 'fx']]) opts(id, Object.keys(LOUD), () => store.get('ytl.' + k, 'High'), (n) => { store.set('ytl.' + k, n); loud(); mark(); }); if (GY) { opts('wheel-menu', ['Arrows', 'Stick'], () => (touchUi ? touchUi.wheelStyle() : 'Arrows'), (n) => { if (touchUi) touchUi.wheelStyle(n); mark(); }); opts('gyro-menu', GY.LOOKS, () => GY.S.look, (n) => { GY.set('look', n); mark(); }); opts('tilt-menu', ['Off', 'On'], () => GY.S.steer, (n) => { GY.set('steer', n); mark(); }); opts('force-menu', GY.FORCES, () => GY.S.force, (n) => { GY.set('force', n); mark(); }); $('gyro-say').textContent = GY.S.state; } $('touch-btn').textContent = body.classList.contains('touch-ui') ? 'Hide' : 'Show'; $('touch-btn').classList.toggle('on', body.classList.contains('touch-ui')); }
$('touch-btn').onclick = () => { body.classList.toggle('touch-ui'); mark(); };
const KEYS = [['W A S D', 'Walk, drive, fly'], ['Mouse', 'Look around. Click to hit or shoot'], ['Shift', 'Run. Nitro in a vehicle'], ['Space', 'Jump, climb a wall. Skid in a vehicle; with the throttle open it burns rubber'], ['F / G', 'Ride, drive, steal, climb a ladder, board; get off'], ['J / K', 'Punch, shoot / heavy attack, rocket; also from the saddle'], ['K held', 'Gathers strength: the heavy attack hits harder and further'], ['J J K', 'Two quick blows, then the long finish of your style'], ['N', 'Attack style: Smash, Storm, Pierce, Riser, Grip'], ['E', 'Shakti Armoury, at the shop'], ['1–5, U', 'Switch weapon'], ['C', 'Sit down or stand up'], ['E / Y', 'What the buttons on the screen offer: paan, kharra, fares, petrol'], ['O', 'Spit, while you chew'], ['X', 'Wheelie; with the brake a stoppie. On foot: drop the bat or the jetpack'], ['B', 'Your own bike, once “Bike button” is on in the cheats'], ['`', 'Cheats; the button in the upper left corner too'], ['V', 'Camera, nine of them, first person too'], ['T', 'Weather'], ['R', 'Radio'], ['Tab', 'Your vehicles'], ['I / L', 'Bag; the same thing from it again'], ['0', 'Photo mode'], ['M', 'Map'], ['Controller', 'Left stick moves, right stick looks, triggers drive, A jumps or skids, X kicks, Y rides'], ['Esc', 'Menu']]; const THUMBS = [['Left thumb', 'Walk and fly: put it down anywhere on the left. In a vehicle the two arrows steer'], ['Gyroscope', 'Settings: turn the phone to look and aim, tilt it to steer'], ['Right side', 'Drag to look round, two fingers zoom'], ['PUNCH', 'With a weapon in hand it shoots or strikes. Keep the finger down and drag to aim'], ['The button beside it', 'The heavy attack of your style. Hold it for more strength; after two quick blows it is a long finish'], ['STYLE', 'Smash, Storm, Pierce, Riser, Grip: five ways to attack'], ['USE', 'Ride, drive, steal, climb a ladder, open the shop'], ['RUN', 'On and off'], ['JUMP', 'Also climbs a wall'], ['Upper left corner', 'Cheats: the bike button, iron body, any vehicle and more'], ['SKID', 'Hold it in a bend and the back slides; with GAS at a standstill it burns rubber'], ['WHEELIE', 'Hold to ride on the back wheel; with BRAKE on the front one'], ['KICK, PUNCH', 'From the saddle at whoever rides or walks beside'], ['ARMS, DROP', 'Next weapon, put the bat or jetpack down'], ['SIT', 'On steps and benches'], ['Buttons in the middle', 'Shops, paan, kharra, spit, meals, petrol, challan, your room, set upright'], ['Menu', 'Vehicles you can call, the bag, jobs, photo mode'], ['Small map', 'Tap it for the whole town'], ['GAS, BRAKE', 'Or push the stick up and down'], ['NOS, EXIT', 'Nitro, get out'], ['Top right', 'Camera, weather, menu']];
$('keys').innerHTML = (TOUCH ? THUMBS : KEYS).map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('');
for (const n of Object.keys(VIEWS)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => goView(n); $('shots').append(b); }
function listJobs() { const d = jobs.done, a = jobs.active; $('jobs').innerHTML = ''; for (const j of JOBS) { const b = document.createElement('button'), on = a && a.id === j.id; b.className = d[j.id] ? 'done' : ''; b.innerHTML = `<b>${j.name}</b><em>₹${j.pay.toLocaleString('en-IN')}</em><span>${on ? 'Running now. Tap to call it off.' : j.text}</span>`; b.onclick = async () => { menu(false); if (on) return jobs.cancel(); if (game.mode === 'car') await game.exitCarMode(null); jobs.start(j.id); }; $('jobs').append(b); } }

// ---- what the player reads
let bigT = 0; const ui = {
  job: () => jobs && jobs.active, note(a, b) { const e = $('note'); if (!a) { e.classList.remove('on'); return; } if (e._a !== a + b) { e._a = a + b; e.children[0].textContent = a; e.children[1].textContent = b; } e.classList.add('on'); },
  big(a, b, ok) { const e = $('big'); e.children[0].textContent = a; e.children[1].textContent = b; e.classList.toggle('bad', ok === false); e.classList.add('on'); clearTimeout(bigT); bigT = setTimeout(() => e.classList.remove('on'), 3400); if (ok !== null && game.hearing) game.hearing.win(ok); },
  ping(r = 1.25) { const s = game.sound; if (s && s.pret) s.play('carillon', { gain: 0.35, rate: r }); },
  task(line, p, t, full) { const e = $('task'); if (!line) { e.classList.remove('on'); return; } e.classList.add('on'); const [a, b, c] = e.children; c.hidden = !t; const x = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; if (a.textContent !== line) a.textContent = line; if (b.textContent !== p) b.textContent = p; if (c.textContent !== x) c.textContent = x; e.classList.toggle('hurry', t < 15); e.classList.toggle('gauge', full !== undefined); if (full !== undefined) { const g = e.lastElementChild; g.firstChild.style.transform = `scaleX(${clamp(full, 0, 1).toFixed(3)})`; g.classList.toggle('low', full < 0.4); } },
};
let street = '', streetT = 0, last = { x: 0, z: 0, th: 0 }, big = null; const me = () => (state === 'game' ? { x: last.x, z: last.z, face: last.face } : { x: 0, z: 0, face: 0 });
function minimap(cv, g, rep, car) {
  last = { x: rep.x, z: rep.z, face: car ? rep.th : rep.th + (rep.cap || 0) }; const r = game.roam, v = r && !car ? r[game.mode] : null, sp = Math.abs(car ? game.world.p.v : v && v.v || 0), h = r && r.gun && r.gun.hel;
  drawMini(cv, g, rep, { zoom: 2.35 - clamp(sp / 34, 0, 1) * 1.05, goals: (jobs ? jobs.goals : []).concat(game.street && !car ? game.street.goals : [], more && !car && Math.hypot(more.shops.HOME.x - rep.x, more.shops.HOME.z - rep.z) < 80 ? { ...more.shops.HOME, k: 'home' } : []), zone: more && !car ? more.wanted.zone : null, wanted: !car && r ? Math.ceil(r.recherche - 0.001) : 0, heli: h && !h.detruit && game.mode !== 'heli' ? h : null, t: performance.now() / 1000, way: guide && !car ? guide.way : null });
  const n = $('street-name').textContent; if (n !== street) { street = n; streetT = 4.5; } $('street-name').classList.toggle('on', streetT > 0); return true;
}
function hud(dt) {
  streetT -= dt; const r = game.roam, m = game.mode, drive = ['moto', 'auto', 'tank'].includes(m); body.classList.toggle('drive', drive); if (drive) { const v = m === 'tank' ? r.forces && r.forces.tank : r[m], k = String(Math.round(Math.abs(v && v.v || 0) * 3.6)); if ($('sp-kmh').textContent !== k) $('sp-kmh').textContent = k; }
  $('nos').firstElementChild.style.width = Math.round(m === 'car' ? game.world.p.nos ?? 100 : r.nos ?? 100) + '%'; const j = r.j, low = m !== 'car' && j ? clamp(1 - j.pv / (j.maxPv || 250) * 2.6, 0, 1) : 0; P.hurt.value += (Math.max(low * 0.8, j && m !== 'car' && j.sansCoup < 0.35 ? 0.9 : 0) - P.hurt.value) * Math.min(1, dt * 8);
  if (jobs) jobs.step(dt, { x: last.x, z: last.z, y: m === 'heli' ? r.gun.hel.y : j ? j.y : 0 }); lead(dt);
}
// what to do and the way there: the story first, then a point set on the map, then a job or a fare
function lead(dt) {
  if (!guide) return; const m = game.mode, car = m === 'car', a = car ? null : story ? story.aim : null, w = !car && !(a && a.to) ? jobs.way || jobs.goals.find((q) => q.k === 'job') || (game.street ? game.street.goals.find((q) => q.k === 'job' || q.k === 'fare' && Math.hypot(q.x - last.x, q.z - last.z) < 60) : null) : null;
  guide.step(dt, { x: last.x, z: last.z, face: last.face, wheels: m !== 'pied', air: m === 'heli' || (game.roam.j && game.roam.j.y > 6) }, a, w ? { x: w.x, z: w.z, col: w === jobs.way ? '#d56bff' : '#ffd23d' } : null);
}

// ---- one frame
const clock = new THREE.Timer(), focus = new THREE.Vector3(); let n = 0, fpsN = 0, fpsT = 0, took = 0.033;
function frame() {
  const dt = Math.min((clock.update(), clock.getDelta()), 0.1); n++; if (state === 'load' || performance.now() < DYN.hold) return; if (more) more.pad.frame(dt); if (GY && game) tiltPhone(); if (touchUi) touchUi.turnWheel(); if (back) back.step(dt, state === 'game' && !paused && game.mode !== 'car'); if (more && more.shooting) { game.step(1e-4); draw(dt); return; } if (paused) { if (n % 30 === 0) report(); if (n % 6) return; } else { adapt(dt); took += (dt - took) * 0.03; }
  if (state === 'title') film(dt); else if (state === 'tour') { if (fly && fly.k < 1) { fly.k = Math.min(1, fly.k + dt * 0.55); const e = fly.k * fly.k * (3 - 2 * fly.k); camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); } controls.update(); if (camera.position.y < 0.5) camera.position.y = 0.5; if (game.ready) game.attract(dt, nearestS(controls.target.x, controls.target.z)); }
  else if (state === 'game' && !paused) { if (guide && guide.card && guide.card.freeze) lead(dt); else { if (more) more.arsenal.real(dt); game.step(more ? dt * more.cheats.pace * more.arsenal.pace : dt); hud(dt); } }
  P.speed.value += ((state === 'game' ? game.getSpeedBlur() : 0) - P.speed.value) * Math.min(1, dt * 8); draw(dt);
  if (Q.has('fps')) { fpsN++; const t = performance.now(); if (t - fpsT > 500) { $('fps').textContent = `${Math.round(fpsN * 1000 / (t - fpsT))} fps · ${tier}${DYN.less ? '/' + DYN.less : ''}${DYN.lean ? ' lean' : ''} · ×${DYN.k.toFixed(2)} · ${renderer.info.render.drawCalls} draws · ${BUILD} · ${(renderer.info.render.triangles / 1e6).toFixed(2)} M · ${fit.facts()}`; fpsN = 0; fpsT = t; } }
}
// where the camera looks, for leaving out the trees behind it (the whole town only); null when it looks so steeply up or down that all round is in the picture
const LOOK = { x: 0, z: 1, cos: 0, keep: 60 }, AIM = new THREE.Vector3();
function ahead() {
  camera.getWorldDirection(AIM); const l = Math.hypot(AIM.x, AIM.z); if (l < 0.8) return null;
  const tv = Math.tan(camera.fov * Math.PI / 360), half = Math.atan(tv * camera.aspect / Math.max(0.3, l - Math.abs(AIM.y) * tv)) + 0.3; LOOK.x = AIM.x / l; LOOK.z = AIM.z / l; LOOK.cos = Math.cos(Math.min(half, 3)); LOOK.keep = T.sh + 8; return LOOK;
}
function draw(dt) {
  { const m = state === 'game' ? game.mode : '', j = m && game.roam.j; if (m && m !== 'heli' && game.camera !== 'Explore') U.eye.value.set(last.x, m === 'car' ? 1 : (j ? j.y : 0) + 1.2, last.z, 1), U.eyeR.value = m === 'pied' ? 1.25 : m === 'tank' ? 4.4 : m === 'moto' ? 1.7 : 3; else U.eye.value.w = 0; }
  camera.updateMatrixWorld(); const c = camera.position, high = clamp((c.y - 9) / 40, 0, 1), up = 1 + high * 2.4; focus.copy(c); W.update(c.x, c.z, { R: T.R * (1 - high * 0.5), detail: T.detail * (1 + high), view: T.view * (1 + high * 0.8) }); if (TOWN) TOWN.update(c.x, c.z, { view: T.view * (1 + high * 0.8), detail: T.detail * (1 + high) }); DUST.step(dt, camera); if (CL) CL.update(c.x, c.z, { grass: T.grass * (1 - high * 0.4), heap: T.heap, dens: T.dens }); if (CROP) CROP.update(c.x, c.z, Math.min(T.grass * 0.85, 38), [70, 95, 130, 160][T.lvl] ?? 95); F.update(c.x, c.z, T.r0, T.r1 * (1 + high * 0.5), TOWN ? 760 : 1e9, TOWN ? ahead() : null); if (props) props.cull(c.x, c.z, T.props * (1 + high * 0.6));
  if (life) { const on = state === 'game' && game.mode !== 'heli'; life.update(Math.min(dt, 0.05), c.x, c.z, on ? { x: last.x, z: last.z, v: Math.hypot(last.x - lifeX, last.z - lifeZ) / Math.max(dt, 0.004) } : null); lifeX = last.x; lifeZ = last.z; }
  if (T.every > 1) S.sun.shadow.needsUpdate = n % T.every === 0; if (T.every === 1 || n % T.every === 0) S.update(T.every * dt, camera, focus, T.sh * up); else { S.rain.position.copy(c); } renderer.info.autoReset = false; renderer.info.reset(); P.render();
}

// ---- go
async function main() {
  prog.add(0.04); await renderer.init(); if (Q.has('fps')) { const f = document.createElement('div'); f.id = 'fps'; body.append(f); }
  { const c = document.createElement('canvas'); c.width = c.height = 16; gl = c.getContext('webgl2', { antialias: false }); if (!gl) throw new Error('This browser has no WebGL 2, which the game needs. Try an up-to-date Chrome, Edge, Safari or Firefox.'); }
  const pv = new Promise((r) => setTimeout(() => { ville = hollowVille(gl); prog.add(0.12); r(); }, 30));
  [W, S] = await Promise.all([buildWorld(scene, (v) => prog.add(v * 0.36), T.lvl > 0), buildSky(scene, renderer), pv]); F = await buildFlora(scene, W.bush, (v) => prog.add(v * 0.2)); DUST = buildDust(scene); buildClutter(scene, W).then((v) => { CL = v; if (METRO) CROP = buildCrops(scene, F, v); if (TOWN) TOWN.furnish(null, v); }, (e) => console.warn('clutter', e.message)); P = buildPost(renderer, scene, camera); P.rebuild(T.lvl); F.shadows(T.leaf); S.sun.shadow.autoUpdate = T.every === 1; S.onBolt(thunder); if (METRO) { TOWN = await (await import('./metro.js')).buildMetro({ scene, renderer, camera, W, F, sky: () => WEATHER[sky] }); MAP.bounds = TOWN.index.ext; } await S.set(sky); if (TOWN) await TOWN.go(0, 0, 300); prog.add(0.12); size(); town();
  game = createGameBridge(scene, camera, controls, canvas, {
    getSharedVille: () => ({ ville, gl, ville3d: { applyDestroyZone: (x, z, r) => addRuin(x, z, r), breakables: W.breakables } }), getProps: () => PROP_LIST, getFolk: () => W.man.folk || [], getSolid: () => ({ CL, F, W }), getLife: () => life, crowdSize, ui, getWorldBreakables: () => ({ trees: F.items, palms: null, ville: W.breakables }), minimap, onPause: () => menu(true), dressAll: () => dress(scene),
    onToggle: (on) => { if (!on) { clearRuins(); body.classList.remove('drive', 'heli'); F.refresh(); if (props) props.dirty(); P.hurt.value = 0; } },
  });
  jobs = buildJobs(scene, game, ui); big = bigMap($('bigmap'), () => ({ me: state === 'game' ? me() : null, way: guide && state === 'game' ? guide.way : null, goals: (more ? more.shops.marks : []).concat(jobs.goals, state === 'game' && game.street ? game.street.goals : []), pick: (x, z) => { const w = jobs.way; jobs.way = w && Math.hypot(w.x - x, w.z - z) < 14 ? null : { x, z }; } }));
  film(0); draw(0.016); prog.add(0.05); await compile(false); draw(0.016); await fit.settle(); draw(0.016); prog.add(1); mark(); go(Q.get('state') === 'tour' ? 'tour' : 'title'); renderer.setAnimationLoop(frame); requestAnimationFrame(() => requestAnimationFrame(() => $('load').classList.add('done')));
  window.__t = { shown: performance.now() };
  // the people, vehicles, street scenes and sounds arrive behind the title
  props = await buildProps(scene, RICH ? 1 : 0.7, W.man.spots, reserved, TOWN && { moped: 720, scooter: 440, moto: 440, bullet: 200, cycle: 300, pedicab: 24, cart: 60, cart2: 50, stall: 40, kiosk: 60, parasol: 30, table: 30, chair: 100, gas: 50, stool: 130, crate: 130, pcrate: 60, sack: 100, barrel: 30, drum: 40, pot: 80, sbin: 40, cow: 60, buffalo: 20, goat: 45, dog: 70 }).catch((e) => { console.warn('props', e); return null; }); if (TOWN) TOWN.furnish(props, CL); buildLife(scene, TOUCH).then((v) => { life = v; }, (e) => console.warn('life', e.message)); window.__t.props = performance.now(); game.hud = window.__style = createStyle({ store, big: ui.big, ping: ui.ping, pay: (n) => { if (game.roam) game.roam.gagner(n); } }); await game.prepare(); more = game.extra = await createMore({ post: P, game, store, scene, camera, canvas, jobs, menu, setSky, skyNow: () => sky, draw, act: ACT, sizeUp }); loud(); rainSound(); window.__touch = touchUi = game.useTouch(ACT); window.__t.game = performance.now(); const famous = await game.famous; guide = window.__guide = createGuide({ scene, camera, roam: game.roam, world: game.world, canvas, ping: ui.ping }); if (famous) { story = window.__story = createStory({ game, more, jobs, ui, store, guide, setSky, skyNow: () => sky, scene, famous, menu, letGo: () => window.__touch && window.__touch.release() }); game.street.plugs.push(story); } await compile(true); window.__t.ready = performance.now();
  for (const b of document.querySelectorAll('#title button')) b.disabled = false; window.__ready = true; up(); back = createBack({ store, roam: game.roam, story, sky: () => sky, town: TOWN }); if (back.due && !Q.has('fix')) comeBack(); if (Q.get('play') === '1') play(false); if (Q.get('play') === 'smash') play(true);
}
Object.assign(window, { __a: { THREE, scene, camera, renderer, U, TIERS, DYN, setTier, setSky, play, menu, showTab, toTitle, addRuin, get W() { return W; }, get F() { return F; }, get CL() { return CL; }, get CROP() { return CROP; }, get life() { return life; }, get S() { return S; }, get P() { return P; }, get props() { return props; }, get game() { return game; }, get jobs() { return jobs; }, get more() { return more; }, get story() { return story; }, get state() { return state; }, get tier() { return tier; }, controls, goView, ACT, draw, frame, lead } });
main().catch((e) => { console.error(e); renderer.setAnimationLoop(null); trouble(e); });
