// After the last mission of either side the town does not stand still. The Don: again and again somebody new wants one of the quarters; who does not turn up in time loses it, who has lost
// them all is no longer number one. The police: again and again a new gunda squeezes the shops of a quarter. Every one that was beaten makes the next one a little stronger.
import { RIVALS, challenge, quarters } from './tales.js';

const { max, min, round, floor, hypot } = Math, rnd = Math.random, $n = (v) => '₹' + round(v).toLocaleString('en-IN');
const RANK = { don: [['एक नंबर', 'Number One Don'], ['दादा', 'Dada'], ['गेलेला डॉन', 'A don without a town']], police: [['उपनिरीक्षक', 'Sub-Inspector'], ['सहायक निरीक्षक', 'Assistant Inspector'], ['निरीक्षक', 'Inspector'], ['उपअधीक्षक', 'Deputy Superintendent'], ['अधीक्षक', 'Superintendent of Police']] };

export function createThrone({ S, save, live, ui, roam, far, play, calm }) {
  const Q = quarters(live), all = (S.seat = S.seat || {}), now = {}, cop = (side) => side === 'police';
  const seat = (side) => (all[side] = Object.assign({ lost: {}, n: 0, met: 0, gone: 0 }, all[side])), lost = (side) => Object.keys(seat(side).lost).filter((id) => Q.some((q) => q.id === id)).length, held = (side) => Q.length - lost(side);
  let wait = 45, pay = 60, earned = 0;
  function rank(side) { const T = seat(side); if (cop(side)) return RANK.police[min(4, floor(T.met / 4))]; const h = held(side); return RANK.don[h === Q.length ? 0 : h > 0 ? 1 : 2]; }
  // somebody rises: in a quarter that is held, rather one not too far away
  function rise(side, soon = false) {
    const T = seat(side), L = Q.filter((q) => !T.lost[q.id] && q.id !== T.last).sort((a, b) => far(a.f.X, a.f.Z) - far(b.f.X, b.f.Z)); if (!L.length) return null; const q = L[floor(rnd() * min(L.length, 4))], who = RIVALS[(T.n * 5 + 3) % RIVALS.length], d = far(q.f.X, q.f.Z); T.last = q.id;
    Object.assign(now, { side, q, who, left: round(150 + d * 0.16), m: challenge(side, q, who, T.n) }); T.n++; save(); play('whistle', { gain: 0.35 }); ui.big(cop(side) ? 'कंट्रोल रूम' : q.mr, cop(side) ? `${who[0]} is squeezing ${q.name}` : `${who[0]} wants ${q.name}`, null); if (soon) now.left += 60; return now.m;
  }
  const clear = () => { now.q = now.m = null; };
  const api = {
    Q, now, seat, held, rank, clear, rise, get mark() { const q = now.q, p = q && q.f.at(0, 3); return q ? { x: p[0], z: p[1] } : null; },
    won(m) { const side = m.side, T = seat(side), id = m.id.slice(2), back = !!T.lost[id]; delete T.lost[id]; T.met++; clear(); wait = 150 + rnd() * 90; save(); const r = rank(side); return back ? `${Q.find((q) => q.id === id).name} is yours again · ${r[1]}` : cop(side) ? `${T.met} arrested · ${r[1]}` : `${held(side)} of ${Q.length} quarters · ${r[1]}`; },
    // every step of free play. True while somebody has to be stopped
    step(dt, side, begin) {
      if (now.q && now.side !== side) clear(); if (!calm()) return !!now.q; const T = seat(side);
      if (!cop(side) && (pay -= dt) < 0) { pay = 60; const n = held(side) * 40; roam.argent += n; earned += n; if (earned >= 1000) { ui.note($n(earned), 'What the quarters bring in'); earned = 0; setTimeout(() => ui.note(null), 3800); play('ui_cash', { gain: 0.3 }); } }
      if (!now.q) { if ((wait -= dt) < 0) { wait = 120; rise(side); } return !!now.q; }
      now.left -= dt; if (now.left <= 0) { const { q, who } = now; T.lost[q.id] = who[0]; T.gone++; clear(); wait = 80; save(); play('ui_no', { gain: 0.6 }); ui.big(cop(side) ? 'उशीर झाला' : 'गेला!', held(side) ? `${q.name} is in the hands of ${who[0]}` : cop(side) ? 'Every quarter has a gunda of its own' : 'You are no longer number one', false); return false; }
      const p = api.mark; if (hypot(p.x - roam.j.x, p.z - roam.j.z) < 15 && roam.mode === 'pied') begin(now.m); return true;
    },
    aim(d, walk) { const s = now.side, p = api.mark; return { to: { ...p, y: 2.2, name: now.q.name }, tell: { cap: cop(s) ? 'Control room' : 'Your town', line: cop(s) ? `Stop ${now.who[0]} in ${now.q.name}` : `Stop ${now.who[0]} before ${now.q.name} is lost`, how: d < 40 ? 'Get off and walk up to them' : walk && d > 150 ? 'Menu, Vehicles brings your bike' : 'Follow the gold line', dist: '', clock: max(1, now.left) } }; },
    // the page in the menu: who holds what
    list(box, side, el, go) {
      const T = seat(side), r = rank(side), h = el('div', 'seat'); const a = el('b', '', r[1]), i = el('i', '', r[0]); i.lang = 'mr'; h.append(a, i, el('span', '', cop(side) ? `${T.met} ${T.met === 1 ? 'gunda' : 'gundas'} arrested. ${held(side)} of ${Q.length} quarters are quiet.` : `${held(side)} of ${Q.length} quarters are yours. ${T.met} ${T.met === 1 ? 'rival' : 'rivals'} sent home.`)); box.append(h); const g = el('div', 'quarters'); box.append(g);
      for (const q of Q) { const bad = T.lost[q.id], hot = now.q === q && now.side === side, b = el('button', bad ? 'lost' : hot ? 'hot' : ''); b.type = 'button'; const m = el('i', '', q.mr); m.lang = 'mr'; b.append(el('b', '', q.name), m, el('span', '', hot ? `${now.who[0]} is there right now. ${floor(now.left / 60)}:${String(floor(now.left % 60)).padStart(2, '0')} left` : bad ? `In the hands of ${bad}. Win it back` : cop(side) ? 'Quiet' : 'Yours')); b.disabled = !bad && !hot; b.onclick = () => { if (hot) return go(now.m); const w = RIVALS.find((x) => x[0] === bad) || RIVALS[0]; go(challenge(side, q, w, T.n)); }; g.append(b); }
      if (!now.q) { const b = el('button', 'now'); b.type = 'button'; b.append(el('b', '', cop(side) ? 'Ask the control room' : 'Who is next?'), el('span', '', cop(side) ? 'Somebody always needs the police' : 'Do not wait until they come. Go and look for them'), el('em', '', 'Go')); b.onclick = () => go(rise(side, true)); if (held(side)) box.append(b); }
    },
  };
  return api;
}
