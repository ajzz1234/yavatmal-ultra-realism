// The first question of the story: Don or police? Both stand on the maidan at night, each with their own machine behind them; the camera leans to whoever one points at and goes up to
// whoever is chosen. Nothing is painted: it is the town itself, filmed.
import { THREE } from './core.js';

const { sin, min, max, exp } = Math, el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };
export function createSides({ roam, street, F, people, lock, curtain, until, put, wheels, jeep, setSky, skyNow, play, note }) {
  const body = document.body, box = el('div'); box.id = 'sides'; const half = (k, mr, name, text) => { const b = el('button', k), m = el('em', '', mr); m.lang = 'mr'; b.type = 'button'; b.dataset.side = k; b.append(m, el('b', '', name), el('span', '', text)); return b; };
  const head = el('h2'), q = el('i', '', 'कोण व्हायचंय तुला?'); q.lang = 'mr'; head.append(q, el('span', '', 'Who do you want to become?')); const B = { don: half('don', 'डॉन', 'The Don', 'Rise from the lanes to number one, then hold the town'), police: half('police', 'पोलीस', 'The Police', 'Clean up lane by lane, then bring the Don down') }, old = el('button', 'taste'), back = el('button', 'back', 'Back'); old.type = back.type = 'button'; box.append(B.don, B.police, head, old, back); body.append(box);
  let lean = 0, want = 0, near = 0, goal = 0, t = 0, pick = null; const P = new THREE.Vector3(), L = new THREE.Vector3(), O = { x: 2, z: -6 };
  const at = (k) => { want = k === 'don' ? -1 : k === 'police' ? 1 : 0; box.dataset.at = k || ''; }, choose = (k) => { if (pick) return; pick = k; if (k === 'don' || k === 'police') { at(k); goal = 1; box.classList.add('done'); play(k === 'don' ? 'start_thump' : 'whistle', { gain: 0.8 }); } };
  for (const k of ['don', 'police']) { B[k].addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') at(k); }); B[k].addEventListener('focus', () => at(k)); B[k].addEventListener('pointerdown', (e) => { e.stopPropagation(); at(k); }); B[k].onclick = () => choose(k); } old.onclick = () => choose('taste'); back.onclick = () => choose('back');
  addEventListener('keydown', (e) => { if (!body.classList.contains('sides') || body.classList.contains('menu')) return; const k = e.key.toLowerCase(); if (['arrowleft', 'a'].includes(k)) at('don'); else if (['arrowright', 'd'].includes(k)) at('police'); else if (['enter', ' ', 'e'].includes(k)) { if (want) choose(want < 0 ? 'don' : 'police'); } else if (k === 'escape') choose('back'); else return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  function cam(camera, controls, setFov) {
    const tall = innerWidth < innerHeight, a = tall ? 0.86 : 1.5, d = (tall ? 5.9 : 5.0) - near * (tall ? 2.9 : 2.3), x = O.x + lean * (tall ? 0.30 : 0.5) + near * lean * (a - (tall ? 0.30 : 0.5)) + sin(t * 0.35) * 0.05; P.set(x - lean * 0.35, 1.42 + sin(t * 0.5) * 0.015 - near * 0.02, O.z + d); L.set(x + lean * 0.05, (tall ? 0.92 : 1.16) + near * (tall ? 0.42 : 0.26), O.z); camera.position.copy(P); camera.up.set(0, 1, 0); camera.lookAt(L); controls.target.copy(L); setFov(tall ? 52 : 40);
  }
  // resolves to don, police, taste or back. have: what the older story says about itself
  async function ask(have) {
    old.textContent = have; pick = null; lean = want = near = goal = 0; t = 0; box.classList.remove('done', 'on'); at(null); const sky0 = skyNow(), cast = [], tall = innerWidth < innerHeight, a = tall ? 0.86 : 1.5; lock(true); street.quiet = true; const shirt = roam.shirt, was = { suit: roam.suit, boss: roam.boss };
    for (const n of ['police', 'dada', 'civil6']) people.load(n); let go = null; const T0 = performance.now(), sky = setSky('Golden hour', false);
    await curtain(() => {
      roam.suit = null; roam.boss = true; roam.shirt = new THREE.Color(0x141518); put(O.x - a, O.z, 0.16); const cop = F.own('police', O.x + a, 0.03, O.z, -0.16, { clip: null }, { tirage: 0.35, star: true }); cast.push(cop); wheels('bullet', O.x - a - 0.85, O.z - 1.55, 0.62); jeep(O.x + a + (tall ? 0.5 : 1.25), O.z - 3.4, -0.5);
      street.film = cam; people.veil = (o) => o.key !== cop && o.z < O.z + 9 && o.z > O.z - 9 && Math.abs(o.x - O.x) < 5; body.classList.add('film', 'sides'); go = cop;
    }, ['police']); box.classList.add('on'); await Promise.race([sky, new Promise((r) => setTimeout(r, 6000))]); note(performance.now() - T0);
    await until((dt) => { t += dt; lean += (want - lean) * (1 - exp(-dt * 4)); near += (goal - near) * (1 - exp(-dt * 2.6)); const j = roam.j; j.invul = 1; j.act = { clip: want < 0 && goal ? 'point' : 'idle3', loose: true }; go.pose.clip = want > 0 && goal ? 'traffic' : 'idle3'; const e = [P.x, P.y, P.z]; go.pose.look = e; return pick && (goal ? near > 0.93 : true); });
    const r = pick; await curtain(() => { street.film = null; people.veil = null; body.classList.remove('film', 'sides'); for (const e of cast) F.folk.delete(e); roam.j.act = null; roam.suit = was.suit; roam.boss = was.boss; roam.shirt = shirt; setSky(sky0, false); }); lock(false); street.quiet = false; return r;
  }
  return { ask, at, choose, get on() { return body.classList.contains('sides'); }, get state() { return { lean: max(-1, min(1, lean)), near, pick }; } };
}
