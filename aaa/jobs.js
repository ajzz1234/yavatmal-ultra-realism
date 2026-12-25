// Jobs: five short missions played on top of the free roam. Each one only reads the running game (where the player is, what they drive,
// how wanted they are, how much they broke) and pays in rupees.
import { THREE, U } from './core.js';
import { along, nearestS, PATH } from './props.js';
import { attribute, vec3, vec4, float, uv, sin, time, smoothstep, pow } from 'three/tsl';

const LM = { chai: [-20, 70], post: 953, sbi: 1264, police: 2251, bus: 2825 };
export const JOBS = [
  { id: 'chai', name: 'Chai run', mr: 'चहा पोहोचवा', text: 'Five shops, one flask. Deliver before it goes cold.', pay: 1500, time: 170, stops: [890, 1010, 1130, 1250, 1370], r: 6, say: 'Deliver the chai' },
  { id: 'race', name: 'Loop race', mr: 'चौक रेस', text: 'One lap of the town. Take anything with wheels.', pay: 4000, time: 215, stops: [900, 1180, 1480, 1780, 2080, 2380, 2680, 2950, 280, 560, 800], r: 13, wheels: true, say: 'Reach the next gate' },
  { id: 'heat', name: 'Lose the police', mr: 'पोलीस मागे', text: 'Three stars on you. Get clean and stay alive.', pay: 3000, time: 240, heat: 3, say: 'Lose the police' },
  { id: 'smash', name: 'Demolition', mr: 'तोडफोड', text: 'Break ₹20,000 worth of street before the clock runs out.', pay: 2500, time: 90, smash: 20000, say: 'Break things' },
  { id: 'heli', name: 'Rooftop to rooftop', mr: 'उडान', text: 'Take the Natraj gunship and fly the four towers.', pay: 5000, time: 240, fly: true, air: [[232, 44, 34], [-116, -8, 30], [-358, -452, 32], [218, -352, 30]], r: 20, say: 'Fly to the tower' },
];
export function buildJobs(scene, game, ui) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); g.translate(0, 0.5, 0); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), h = float(1).sub(uv().y);
  m.colorNode = vec4(vec3(1, 0.62, 0.12).mul(pow(h, 2.2).mul(0.85).add(smoothstep(0.93, 1, h).mul(0.9))).mul(sin(time.mul(3)).mul(0.12).add(0.9)).mul(U.night.mul(-0.55).add(1)), 1); const ring = new THREE.Mesh(g, m); ring.visible = false; ring.frustumCulled = false; ring.renderOrder = 6; scene.add(ring);
  let J = null, i = 0, t = 0, s0 = 0, way = null, wasOn = false; const pos = { x: 0, z: 0, y: 0 };
  const goal = () => { if (!J) return null; if (J.stops) { const p = along(J.stops[i], J.r > 8 ? 0 : -9.2); return { x: p.x, z: p.z, y: 0 }; } if (J.air) return { x: J.air[i][0], z: J.air[i][1], y: J.air[i][2] }; return null; };
  const end = (ok, why = '') => { const j = J; J = null; ring.visible = false; if (ok) { game.roam.argent += j.pay; ui.big('मिशन फत्ते!', `${j.name} · ₹${j.pay.toLocaleString('en-IN')}`, true); try { const d = JSON.parse(localStorage.getItem('ytl.jobs') || '{}'); d[j.id] = 1; localStorage.setItem('ytl.jobs', JSON.stringify(d)); } catch (e) { /* private window */ } } else ui.big('नापास', `${j.name} · ${why}`, false); ui.task(null); };
  return {
    get active() { return J; }, get goals() { const q = goal(), o = []; if (q) o.push({ ...q, k: 'job' }); if (way) o.push({ ...way, k: 'way' }); return o; }, set way(p) { way = p; }, get way() { return way; }, get done() { try { return JSON.parse(localStorage.getItem('ytl.jobs') || '{}'); } catch (e) { return {}; } },
    start(id) { J = JOBS.find((j) => j.id === id); i = 0; t = J.time; s0 = game.smash; wasOn = false; if (J.heat) { game.roam.recherche = J.heat; game.roam.delit = 0; } ui.big(J.mr, J.name, null); }, stop() { if (J) { J = null; ring.visible = false; ui.task(null); } }, cancel() { if (J) end(false, 'called off'); },
    step(dt, rep) {
      if (way && Math.hypot(way.x - rep.x, way.z - rep.z) < 9) way = null; if (!J) return; const r = game.roam, j = J; t -= dt; if (r.message) return end(false, 'you went down'); if (t <= 0) return end(false, 'out of time');
      let line = j.say, prog = ''; const q = goal(), mode = game.mode;
      if (q) {
        const d = Math.hypot(q.x - rep.x, q.z - rep.z), up = Math.abs((rep.y || 0) - q.y); let ok = d < j.r; if (j.wheels && !['moto', 'auto', 'car', 'tank'].includes(mode)) { ok = false; line = 'Get on wheels'; } if (j.air) { if (mode !== 'heli') { ok = false; line = 'Board the gunship on the Natraj roof'; } else ok = ok && up < 26; }
        ring.visible = true; ring.position.set(q.x, j.air ? q.y - 14 : 0.02, q.z); ring.scale.set(j.air ? 9 : j.r * 0.45, j.air ? 28 : 5, j.air ? 9 : j.r * 0.45); prog = `${i + 1}/${(j.stops || j.air).length} · ${Math.round(d)} m`; if (ok) { i++; ui.ping(); if (i >= (j.stops || j.air).length) return end(true); }
      } else if (j.heat) { const n = Math.ceil(r.recherche - 0.001); prog = `${n} star${n === 1 ? '' : 's'}`; if (r.recherche <= 0) return end(true); } else if (j.smash) { const got = game.smash - s0; prog = `₹${Math.max(0, got).toLocaleString('en-IN')} / ${j.smash.toLocaleString('en-IN')}`; if (got >= j.smash) return end(true); }
      ui.task(line, prog, t);
    },
  };
}
