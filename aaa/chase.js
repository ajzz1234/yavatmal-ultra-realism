// The camera behind the hero on foot (Chase, Far chase). The original one was nailed to him: he never left the exact middle of the picture, and it swung round
// at full speed the moment the stick moved, so that he ran in small rings, seen from the side. A camera operator follows instead: the hero gets a little ahead
// when he sets off and the camera catches up; it comes round behind him gently, slower at a walk than at a sprint, eases in and eases out, waits after the player
// has looked around, and stays put when he runs towards it.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// a spring without overshoot; s: [value, speed]
const ease = (s, to, half, dt) => { const y = 1.3863 / half, j0 = s[0] - to, j1 = s[1] + j0 * y, e = Math.exp(-y * dt); s[0] = e * (j0 + j1 * dt) + to; s[1] = e * (s[1] - j1 * y * dt); return s[0]; };
// what is long, or pulls something, is seen from further back and higher, so that the load does not stand before the road: [how far, how steep]
const LONG = { bus: [1.7, 0.21], lorry: [1.45, 0.2], truck: [1.45, 0.2], tractor: [1.6, 0.25] }, CART = [1.9, 0.33];
export function createChase(roam) {
  const stock = roam.camera.bind(roam), haul = [1, 0]; const own = (dt) => {
    const L = roam.mode === 'auto' && roam.auto && roam.auto.look, H = L ? (L.cart ? CART : LONG[L.glbKey]) : null; if (!H) { haul[0] = 1; haul[1] = 0; return stock(dt); }
    if (H[0] > 1.15 && roam.mode !== roam.modeCam && roam.mode === 'auto') { haul[0] = H[0]; haul[1] = 0; roam.camL = Math.max(roam.camL || 0, 7.2 * roam.zoom * H[0] * 0.85); } ease(haul, H[0], 0.3, dt); const c = roam.cam, z = roam.zoom, k = 1 - Math.exp(-dt * ((roam.centrer || 0) - dt > 0 ? 5 : 1.4)); if (c.libre <= 0 || (roam.centrer || 0) - dt > 0) c.pitch += (H[1] - 0.17) * k / (1 - k); roam.zoom = z * haul[0]; try { return stock(dt); } finally { roam.zoom = z; }
  }, lx = [0, 0], lz = [0, 0], up = [0, 0], turn = [0, 0], far = [1, 0]; let on = false, px = 0, pz = 0, long = 0;
  // whatever is driven stays in the middle and is seen from behind: in a tight turn the camera hurries after it instead of showing its side, and the tank, whose gun looks where the camera
  // looks, is followed as well as soon as the player has stopped aiming (the original left the camera where it was, and a turning tank was soon seen from the front)
  let held = 0; const follow = (dt) => {
    const c = roam.cam, tank = roam.mode === 'tank' && roam.forces && roam.forces.tank, v = tank || (roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : null); if (!v) return;
    if (tank) { held = c.libre > 0 || tank.fireCd > 0 ? 1.1 : Math.max(0, held - dt); if (held > 0 || Math.abs(tank.v || 0) < 0.4 && Math.abs(wrap(tank.th - was)) < 1e-4) { was = tank.th; return; } was = tank.th; } else if (c.libre > 0) return;
    const e = wrap(v.th + (!tank && v.v < -2 ? Math.PI : 0) - c.yaw), a = Math.abs(e); if (!tank && v.v < 0) return; c.yaw += e * (1 - Math.exp(-dt * ((tank ? 2.2 : 0) + 5 * sm(0.2, 0.75, a) * (a < 2 ? 1 : 0.5))));
  }; let was = 0;
  roam.camera = (dt) => {
    const j = roam.j, c = roam.cam; if (roam.mode !== 'pied' || roam.grimpe) { on = false; follow(dt); return own(dt); }
    roam.modeCam = 'pied'; roam.centrer = Math.max(0, (roam.centrer || 0) - dt); const w = roam.ou, sol = w && Math.abs(w.d) < 10.92 ? roam.world.sol(w.s, w.d) : 0, hj = j.y || 0, y = sol + (hj < 1 ? hj * 0.6 : 0.6 + (hj - 1)), h = Math.max(dt, 1e-3);
    if (!on || Math.hypot(j.x - px, j.z - pz) > 3) { on = true; lx.fill(0); lz.fill(0); turn.fill(0); far[1] = 0; up[0] = y; up[1] = 0; px = j.x; pz = j.z; if (!long) long = 4.2 * roam.zoom; }
    let vx = (j.x - px) / h, vz = (j.z - pz) / h; px = j.x; pz = j.z; const v = Math.hypot(vx, vz), air = roam.jet && roam.jet.t > 0 && hj > 1;
    // he gets ahead, the camera catches up
    const lag = v > 0.05 ? -Math.min(0.13 * v, 0.62) / v : 0; ease(lx, vx * lag, 0.16, dt); ease(lz, vz * lag, 0.16, dt); ease(up, y, air ? 0.06 : 0.075, dt); ease(far, 1 + 0.10 * sm(3.4, 7, v), 0.35, dt);
    // round behind him: how fast depends on how far he looks away and how fast he goes
    const rel = wrap(j.th - c.yaw), a = Math.abs(rel), shape = a < 1.5708 ? Math.sin(a) : 1 - sm(1.5708, 2.5, a), want = c.libre <= 0 && v > 0.5 ? Math.sign(rel) * shape * (0.26 + 0.16 * Math.min(v, 7)) : 0;
    ease(turn, want, c.libre > 0 ? 0.05 : 0.24, dt); c.yaw += turn[0] * dt;
    const D = 4.2 * roam.zoom * far[0] * (roam.weapons ? roam.weapons.kameZoom : 1), tx = j.x + lx[0], ty = up[0] + 1.45, tz = j.z + lz[0], cp = Math.cos(c.pitch), dx = -Math.sin(c.yaw) * cp, dy = Math.sin(c.pitch), dz = -Math.cos(c.yaw) * cp;
    // never through a wall: in quickly, out again slowly
    let l = D; for (let k = 1; k <= 14; k++) { const t = D * k / 14; if (roam.obst.pousser(tx + dx * t, tz + dz * t, 0.18, ty + dy * t - 0.35).choc) { l = Math.max(1.2, t - D / 14); break; } }
    roam.camL = roam.camL === undefined ? l : roam.camL + (l - roam.camL) * (1 - Math.exp(-dt * (l < roam.camL ? 16 : 3.2))); roam.solY = sol; roam.bosse = Math.max(0, (roam.bosse || 0) - dt * 2.4); const jolt = roam.bosse > 0 ? Math.sin(roam.temps * 41) * 0.025 * roam.bosse : 0, L = roam.camL;
    c.pos = [tx + dx * L, Math.max(0.35, ty + dy * L + 0.15 + jolt), tz + dz * L]; const f = [tx - c.pos[0], ty - c.pos[1] - 0.1, tz - c.pos[2]], m = Math.hypot(f[0], f[1], f[2]) || 1; c.f = [f[0] / m, f[1] / m, f[2] / m]; return c;
  };
}
