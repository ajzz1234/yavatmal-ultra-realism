// A vehicle stays the vehicle it is. What belongs to it (the loudspeakers of the wedding lorry, the flowers on the bridegroom's car, the blue lamp of the convoy) goes wherever it goes:
// in the traffic, under the hero, parked again, in a crash. And the vehicle the hero gets out of for another one stays where it was left, just as it was, to be taken again.
import { THREE } from './core.js';
const OWN = { genre: 'car', glbKey: 'suv', nom: 'SUV', len: 0.9, own: 'suv' }, MOST = 6, FAR = 260, { hypot } = Math;

export function createKeep({ roam, world, mounts, hearing, size, busy }) {
  const left = [], Q = [], M = new THREE.Matrix4(), L = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = {}; let was = null, wasTwo = null, taken = null;
  const pose = (x, y, z, yaw, pitch = 0, roll = 0) => M.makeRotationFromEuler(E.set(pitch, yaw, roll)).setPosition(x, y, z);
  // the things on a vehicle: [name, x, y, z, turned by] in its own frame; drawn after the vehicles, with the rest of the street's things
  function on(deco, m4) { if (deco) for (const d of deco) Q.push([d[0], m4.clone().multiply(L.makeRotationY(d[4] || 0).setPosition(d[1], d[2], d[3]))]); }
  const draw = (kit) => { for (const [n, m] of Q) kit.put(n, m); Q.length = 0; };
  function traffic() { for (const c of world.traffic) if (c._deco && !c.body && !c._crushed) { world.road.at(c.s, P); on(c._deco, pose(P.x + Math.cos(P.th) * c.d, 0.035, P.z - Math.sin(P.th) * c.d, P.th + (c.dir < 0 ? Math.PI : 0))); } }

  // ---- the one that was left behind
  const same = (a, b) => hypot(a.x - b.x, a.z - b.z) < 0.9;
  function leave(o) { if (busy() || !o || left.some((q) => same(q, o)) || hypot(o.x - roam.j.x, o.z - roam.j.z) > FAR) return; left.push(o); while (left.length > MOST) { let k = 0, far = -1; left.forEach((q, i) => { const d = hypot(q.x - roam.j.x, q.z - roam.j.z); if (d > far) { far = d; k = i; } }); left.splice(k, 1); } }
  const carOf = (a) => { const cb = a.crashBody; const look = a.look || OWN; if (look.cart || a.wrecked || (cb && (cb.hp <= 0 || cb.explose))) return null; return { look, x: a.x, z: a.z, th: a.th, y: (a.fy ?? 0.02) + 0.01, body: cb, tuned: a.tuned, turned: a.turned || 0, tx: a.tx, tz: a.tz }; };
  const twoOf = (m) => (m.kind || m.wrecked || m.bent || m.tombee ? null : { two: true, kind: mounts.kindOf(m), skin: m.skin || null, ink: m.ink || null, paint: mounts.paintOf(m), x: m.x, z: m.z, th: m.th, y: m.fy ?? 0.034, tuned: m.tuned, own: !m.skin });
  // once a picture: has the game's one car become another? Then the one it was stands where it last stood (not before the hero really sits in the new one)
  function step() {
    const a = roam.auto, m = mounts.rx, mid = roam.board && roam.board.on; if (!a || !m) return;
    // the lorry with the loudspeakers still plays, the lamp car still howls
    if (a.look && a.look.deco && !a.wrecked) for (const d of a.look.deco) { if (d[0] === 'dj') hearing.ears.hold('dhol', 'amb_dhol', { x: a.x, y: 1.6, z: a.z, gain: 0.8, ref: 9, roll: 1.0, send: 0.35 }); else if (d[0] === 'beacon' && roam.mode === 'auto' && Math.abs(a.v) > 5) hearing.ears.hold('siren', 'amb_siren', { x: a.x, y: 1.8, z: a.z, gain: 0.4, ref: 12, roll: 1.05, send: 0.4 }); }
    if (!mid) {
      if (was && was.ref !== a.look && a.look) { if (taken && !taken.two) left.splice(left.indexOf(taken), 1); const o = was.o; if (o && !(o.look.own && a.look.own === o.look.own) && hypot(o.x - a.x, o.z - a.z) > 1.2) leave(o); if (taken && !taken.two) { a.tuned = taken.tuned; taken = null; } }
      was = { ref: a.look, o: carOf(a) };
      const id = (m.skin || 'rx') + (m.took || 0); if (wasTwo && wasTwo.id !== id) { if (taken && taken.two) { left.splice(left.indexOf(taken), 1); taken = null; } const o = wasTwo.o; if (o && !(o.own && !m.skin) && hypot(o.x - m.x, o.z - m.z) > 0.9) leave(o); }
      wasTwo = { id, o: twoOf(m) }; if (taken && !roam.message && roam.mode === 'pied') taken = null;
      for (let i = left.length - 1; i >= 0; i--) { const o = left[i], far = hypot(o.x - roam.j.x, o.z - roam.j.z); if (far > FAR || (o.own && !m.skin) || (o.look && o.look.own && a.look && a.look.own === o.look.own)) left.splice(i, 1); }
    }
  }
  // what stands there now: the left ones, and while the hero is still climbing into the next one, also the last one
  function* standing() { const mid = roam.board && roam.board.on; for (const o of left) if (!(mid && o === taken)) yield o; if (mid && was && was.o && was.ref !== roam.auto.look && roam.auto.look && !busy()) yield was.o; if (mid && wasTwo && wasTwo.o && mounts.rx && wasTwo.id !== (mounts.rx.skin || 'rx') + (mounts.rx.took || 0) && !busy()) yield wasTwo.o; }
  const near = () => { const j = roam.j; let best = null, bd = 9; for (const o of left) { const d = hypot(o.x - j.x, o.z - j.z); if (d < (o.two ? 3.0 : 4.2) && d < bd) { bd = d; best = o; } } return best && { left: best, c: {}, garee: { s: -1e6, d: 0 }, asp: best.two ? { genre: 'moto', glbKey: 'moto', nom: best.own ? 'RX100' : best.kind === 'bullet' ? 'Bullet' : best.kind === 'scooter' ? 'scooter' : 'motorcycle' } : best.look, x: best.x, z: best.z, th: best.th, d: bd }; };
  const find = roam.vehiculeProche.bind(roam), steal = roam.voler.bind(roam);
  roam.vehiculeProche = () => { const h = find(), n = roam.j && left.length ? near() : null; return n && (!h || n.d < h.d) ? n : h; };
  roam.voler = (h) => { steal(h); const o = h.left, m = mounts.rx; taken = o || null; if (h.asp.genre === 'moto' && !h.p && m) { m.took = (m.took || 0) + 1; if (o) { m.skin = o.skin; m.ink = o.ink; m.tuned = o.tuned; } } else if (o && roam.auto) { if (o.body) roam.auto.crashBody = o.body; Object.assign(roam.auto, { tx: o.tx, tz: o.tz, towN: o.look }); } };
  // solid to walk and drive against
  function* boxes() { for (const o of standing()) { const s = o.two ? [0.5, 1.1, 1.9] : size(o.look.glbKey); yield { x: o.x, z: o.z, th: o.th, hw: s[0] / 2, hl: s[2] / 2, top: Math.min(s[1], 2.6), two: !!o.two }; } }
  const reset = () => { left.length = 0; was = wasTwo = taken = null; };
  return { on, pose, draw, traffic, step, standing, boxes, reset, left, get queue() { return Q; } };
}
