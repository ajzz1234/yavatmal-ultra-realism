// The phone itself as a control, for both games: turning it looks round and aims, holding it like a steering wheel steers. Off until the player switches it on.
// The angles the phone reports are turned into one attitude, and only the change of attitude from frame to frame is used for looking, so no way of holding the phone is the right or the wrong one.
const get = (k, d) => { try { return localStorage.getItem('ytl.' + k) ?? d; } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem('ytl.' + k, v); } catch (e) { /* private window */ } };
const { sin, cos, abs, min, max, sign, asin, PI } = Math, DEG = PI / 180, FORCE = { Low: 0.6, Medium: 1, High: 1.7 };
export const LOOKS = ['Off', 'When aiming', 'Always'], FORCES = Object.keys(FORCE);
export function createGyro() {
  const S = { look: get('gyro', 'Off'), steer: get('tilt', 'Off'), force: get('gyro.force', 'Medium'), state: '', on: false }; if (!LOOKS.includes(S.look)) S.look = 'Off'; if (!FORCE[S.force]) S.force = 'Medium';
  let q = null, last = null, seen = 0, timer = 0, asked = false, wheel = 0; const tell = new Set(), say = (t) => { if (S.state !== t) { S.state = t; for (const f of tell) f(t); } };
  const angle = () => ((screen.orientation && Number.isFinite(screen.orientation.angle) ? screen.orientation.angle : window.orientation || 0) + 360) % 360;
  // attitude of the phone (device to ground) from its three angles: about the vertical, then its short side, then its long side
  function hear(e) {
    if (e.beta === null || e.beta === undefined) return; const a = (e.alpha || 0) * DEG / 2, b = e.beta * DEG / 2, g = (e.gamma || 0) * DEG / 2, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cg = cos(g), sg = sin(g);
    q = [ca * sb * cg - sa * cb * sg, ca * cb * sg + sa * sb * cg, sa * cb * cg + ca * sb * sg, ca * cb * cg - sa * sb * sg]; seen = performance.now(); say('');
  }
  function listen(refused = false) { if (S.on) return;      /* some browsers answer no and report the movement all the same */ S.on = true; addEventListener('deviceorientation', hear); clearTimeout(timer); timer = setTimeout(() => { if (S.on && !seen) say(refused ? 'Movement is not allowed for this page' : 'This device reports no movement'); }, 2500); hold(true); }
  function stop() { S.on = false; q = last = null; wheel = 0; removeEventListener('deviceorientation', hear); clearTimeout(timer); say(''); hold(false); }
  // a phone that is turned must not turn the picture: the app keeps its side, a browser does so where it may
  function hold(on) { try { if (window.YtlApp && window.YtlApp.steady) window.YtlApp.steady(on); else if (screen.orientation && screen.orientation.lock) { if (on) screen.orientation.lock(screen.orientation.type).catch(() => {}); else screen.orientation.unlock(); } } catch (e) { /* not offered */ } }
  // iPhones ask the player first, and only right after a touch
  function ask() { const D = window.DeviceOrientationEvent; if (!D) { say('This device reports no movement'); return; } if (typeof D.requestPermission !== 'function') { listen(); return; } asked = true; D.requestPermission().then((r) => listen(r !== 'granted')).catch(() => { asked = false; listen(true); }); }
  function apply() { const want = S.look !== 'Off' || S.steer === 'On'; if (want && !S.on) ask(); else if (!want && S.on) stop(); }
  addEventListener('pointerup', () => { if (!seen && !asked && (S.look !== 'Off' || S.steer === 'On')) ask(); }, true); if (window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission !== 'function') apply();
  addEventListener('blur', () => { last = null; }); document.addEventListener('visibilitychange', () => { last = null; });
  // once a frame: how far the view turns (to the right, upwards, in radians) and where the wheel stands (-1 left to 1 right)
  const out = { yaw: 0, pitch: 0, wheel: 0 };
  function frame() {
    out.yaw = out.pitch = out.wheel = 0; if (!S.on || !q || performance.now() - seen > 900) { last = null; wheel = 0; return out; } const [x, y, z, w] = q, t = angle() * DEG, rx = cos(t), ry = -sin(t);
    if (last) {
      const [lx, ly, lz, lw] = last; let dw = w * lw + x * lx + y * ly + z * lz; const s = dw < 0 ? -2 : 2; dw = abs(dw);
      if (dw > 0.9) {      // (a jump is the sensor's, not the hand's)
        const gz = s * (-w * lz - x * ly + y * lx + z * lw);      // turn about the vertical, seen from the ground
        const dx = s * (lw * x - lx * w - ly * z + lz * y), dy = s * (lw * y - ly * w - lz * x + lx * z);
        const k = FORCE[S.force] * 1.5, p = dx * rx + dy * ry; if (abs(gz) + abs(p) > 0.0005) { out.yaw = -gz * k; out.pitch = p * k; last = q; }      // (less than that is noise; a slow turn adds up until it counts)
      } else last = q;
    } else last = q;
    const up = 2 * (x * z - w * y) * rx + 2 * (y * z + w * x) * ry, roll = asin(max(-1, min(1, up))) / (26 * DEG / FORCE[S.force] ** 0.5), m = max(0, abs(roll) - 0.1) / 0.9; wheel += (-sign(roll) * min(1, m ** 1.15) - wheel) * 0.45; out.wheel = S.steer === 'On' ? wheel : 0; return out;
  }
  return { S, LOOKS, FORCES, frame, heard: (f) => tell.add(f), set(k, v) { S[k] = v; set({ look: 'gyro', steer: 'tilt', force: 'gyro.force' }[k], v); asked = false; apply(); }, get live() { return S.on && seen > 0 && performance.now() - seen < 900; } };
}
