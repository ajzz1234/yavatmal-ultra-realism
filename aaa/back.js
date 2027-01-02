// When the phone closes the game in the middle of playing (too little memory, as a rule), the next start goes on where it stopped: same place, same light, same step of the mission.
// Every two seconds a line of text remembers where that is. A start after a proper goodbye, or hours later, begins at the title as always.
import { CLOSED, APP, BUILD } from './core.js';

const KEEP = 20 * 60e3;
export function createBack({ store, roam, story, sky, town }) {
  let t = 0, last = null; try { last = JSON.parse(store.get('here', 'null')); } catch { /* an old or broken line */ } const fresh = !!(CLOSED && last && last.b === BUILD && Date.now() - last.t < KEEP && Number.isFinite(last.x + last.z + last.th) && !(Date.now() - +store.get('again', '0') < 90e3));      // (closed again within a minute and a half of going on: then the title, so that nobody is caught in a circle)
 
  return {
    get due() { return fresh; },
    step(dt, on) { if ((t += dt) < 2) return; t = 0; const j = roam.j; if (!on || !j || !(j.pv > 0)) return; const S = story && story.S, R = story && story.run; store.set('here', JSON.stringify({ t: Date.now(), b: BUILD, x: +j.x.toFixed(1), z: +j.z.toFixed(1), th: +j.th.toFixed(2), sky: sky(), id: R && !R.m.loose ? R.m.id : null, part: R && S && S.part ? S.part[1] : 0 })); },
    // after the start: to the old place, or into the mission at its last step
    async go(setSky) { store.set('again', String(Date.now())); if (last.sky) await setSky(last.sky, false); if (last.id && story) { if (last.part) story.S.part = [last.id, last.part]; return last.id; } const j = roam.j, far = Math.hypot(last.x - j.x, last.z - j.z); if (town && far > 120) await town.go(last.x, last.z, 300); const q = roam.obst.pousser(last.x, last.z, 0.45, 0, 0.35); j.x = q.x; j.z = q.z; j.th = last.th; roam.cam.yaw = last.th; return null; },
    // why it was closed, as the system tells it (Android app)
    why() { try { return APP && APP.past ? APP.past() : ''; } catch { return ''; } },
  };
}
