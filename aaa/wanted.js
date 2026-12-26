// The police only know what they see. Out of their sight they run to where the hero was last seen, search there for a while and give up; whoever keeps out of
// view, or comes out of a side lane in another shirt, is free sooner. In sight nothing helps but speed.
const { sin, cos, hypot, atan2, min, max } = Math, wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
export function createWanted({ game }) {
  const roam = game.roam, W = { seen: true, blind: 0, x: 0, z: 0, r: 12, look: 0 }, force = (n) => n.type === 'police' || n.type === 'army', me = () => (roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : roam.mode === 'tank' && roam.forces ? roam.forces.tank : roam.j);
  // is there a wall between
  const open = (ax, az, bx, bz, y) => { const d = hypot(bx - ax, bz - az), n = Math.ceil(d / 1.5); for (let i = 1; i < n; i++) { const k = i / n; if (roam.obst.pousser(ax + (bx - ax) * k, az + (bz - az) * k, 0.10, y, 0.1).choc) return false; } return true; };
  function look() {
    const v = me(), y = 1.5; W.seen = roam.mode === 'heli' || (roam.gun && roam.gun.ennemi && roam.gun.ennemi.on) || false; for (const n of roam.pnj) { if (!force(n) || n.etat === 'ko') { continue; } const d = hypot(v.x - n.x, v.z - n.z), ahead = cos(wrap(atan2(v.x - n.x, v.z - n.z) - n.th)); n.sees = d < 6 || (d < 48 && (ahead > -0.2 || d < 14) && open(n.x, n.z, v.x, v.z, max(y, (v.y || 0) + 1))); if (n.sees) W.seen = true; } if (W.seen) { W.x = v.x; W.z = v.z; W.r = 12; W.blind = 0; }
  }
  // those who do not see the hero run to the last place they know; the game's own step is told that place instead of the hero
  const step = roam.pasPnj.bind(roam); let ghost = false; roam.pasPnj = (dt) => {
    if (roam.recherche < 1 || !W.on || W.blind < 2.2) { step(dt); return; } const all = roam.pnj, lost = all.filter((n) => force(n) && !n.sees && n.etat === 'poursuit'); if (!lost.length) { step(dt); return; }
    const rest = all.filter((n) => !lost.includes(n)); roam.pnj = rest; step(dt); const added = roam.pnj; for (const n of lost) { n.cool = max(n.cool, 0.6); if (n.goalT === undefined || (n.goalT -= dt) < 0 || hypot(n.gx - n.x, n.gz - n.z) < 1.6) { n.goalT = 4 + Math.random() * 4; const a = Math.random() * 6.283, r = Math.random() * W.r; n.gx = W.x + sin(a) * r; n.gz = W.z + cos(a) * r; } const a = atan2(n.gx - n.x, n.gz - n.z); n.t += dt; n.th += wrap(a - n.th) * min(1, dt * 5); const v = 3.4 * dt, q = roam.obst.pousser(n.x + sin(n.th) * v, n.z + cos(n.th) * v, 0.28); if (q.choc) n.goalT = 0; n.x = q.x; n.z = q.z; n.phase += dt * 7; n.anim = { mode: 'course', phase: n.phase }; } ghost = true;
    const v = me(); roam.pnj = added.concat(lost.filter((n) => hypot(n.x - v.x, n.z - v.z) < 90)); ghost = false;
  };
  const crime = roam.crime.bind(roam); roam.crime = (q) => { crime(q); if (roam.recherche >= 1) { const v = me(); W.x = v.x; W.z = v.z; W.r = 12; W.blind = 0; } };
  return {
    get on() { return W.on; }, get hidden() { return !!W.on && W.blind > 2.2; }, seen: () => !!W.on && W.seen, get zone() { return W.on && W.blind > 2.2 ? { x: W.x, z: W.z, r: W.r + 10 } : null; }, W, get ghost() { return ghost; },
    step(dt) {
      const was = W.on; W.on = roam.recherche >= 1 && roam.mode !== 'heli' && !roam.message; if (!W.on) { if (was && roam.hud) roam.hud.classList.remove('hidden'); W.blind = 0; return; } if (!was) { W.look = 0; W.blind = 0; const v = me(); W.x = v.x; W.z = v.z; } if ((W.look -= dt) < 0) { W.look = 0.22; look(); } if (!W.seen) { W.blind += dt; W.r = min(46, W.r + dt * 2.2); if (W.blind > 5) roam.recherche = max(0, roam.recherche - dt * (W.blind > 14 ? 0.30 : 0.16)); if (roam.recherche < 1 && roam.recherche > 0) roam.recherche = max(0, roam.recherche - dt * 0.8); }
      if (roam.hud) roam.hud.classList.toggle('hidden', W.blind > 2.2);
    },
  };
}
