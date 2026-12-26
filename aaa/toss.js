// What the hero's arms do with things from the bag: petals fly up out of both hands, colour is thrown overarm with the shoulder behind it, a rocket is lit
// bending down. Places are in the person's own space (x to the left, y up, z ahead); what is thrown leaves at the moment the hand lets go.
const { min, max } = Math, sm = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
//  when (0…1), hand x y z, how far the arm follows, fingers, thumb
const UP = [[0, -0.17, 1.00, 0.20, 0, 0, 0.1, 1], [0.14, -0.10, 0.98, 0.26, 1, 0.1, 0.1, 1], [0.36, -0.11, 0.80, 0.20, 1, 0.1, -0.1, 1], [0.54, -0.16, 1.48, 0.50, 1, 0, 0.75, 0.65], [0.70, -0.33, 1.84, 0.30, 1, -0.25, 0.95, 0.1], [0.82, -0.40, 1.60, 0.28, 0.8, -0.3, 0.9, 0.3], [1, -0.32, 1.05, 0.18, 0, -0.1, 0.1, 1]];
const OVER = [[0, -0.24, 0.98, 0.14, 0, 0, 0.2, 1], [0.30, -0.44, 1.42, -0.22, 1, 0, 0.95, -0.3], [0.38, -0.42, 1.58, -0.12, 1, 0, 1, -0.1], [0.54, -0.20, 1.58, 0.50, 1, 0, 0.6, 0.8], [0.72, 0.04, 1.12, 0.46, 1, 0.3, -0.5, 0.8], [1, -0.16, 0.95, 0.20, 0, 0, -0.6, 0.8]];
const at = (L, u) => { let i = 0; while (i < L.length - 2 && u > L[i + 1][0]) i++; const a = L[i], b = L[i + 1], k = sm(a[0], b[0], u); return a.map((q, n) => q + (b[n] - q) * k); };
export function createToss({ roam }) {
  let T = null; const hold = [null, null];
  return {
    start(kind, fire) { T = { kind, t: 0, dur: kind === 'light' ? 1.25 : kind === 'up' ? 0.82 : 0.70, go: kind === 'light' ? 0.52 : 0.52, fire }; roam.toss = this; },
    step(dt) { if (!T) return; T.t += dt / T.dur; if (T.t >= T.go && T.fire) { const f = T.fire; T.fire = null; f(); } if (T.t >= 1 || roam.message || roam.mode !== 'pied') { if (T.fire && !roam.message) T.fire(); T = null; } },
    stop() { T = null; }, get on() { return !!T; },
    // into the picture: hands for a throw, the whole body for bending down
    pose(o, upright) {
      if (!T) return false; const u = T.t; if (T.kind === 'light') { const k = sm(0, 0.34, u) * (1 - sm(0.68, 1, u)), P = upright(0, 0, 0, 0); P.lean = 1.28 * k; P.hip[1] -= 0.33 * k; P.hip[2] -= 0.10 * k; P.duck = -0.35 * k; P.hands = [[0.24, 0.60, 0.26, 0.9 * k, -0.2, -0.45, 0.85, -0.9, 0.1, 0.3], [-0.06, 0.35 + 0.012 * Math.sin(u * 60) * k, 0.76, k, 0.1, -0.35, 0.9, 0.7, 0.6, 0.1]]; o.board = P; o.roll = 0; o.noik = true; return true; }
      const [, x, y, z, w, fx, fy, fz] = at(T.kind === 'up' ? UP : OVER, u), h = (g) => [x * -g, y, z, w, fx * -g, fy, fz, T.kind === 'up' ? g : -g, 0.15, 0]; hold[0] = T.kind === 'up' ? h(1) : null; hold[1] = h(-1); o.hands = { L: hold[0], R: hold[1] }; o.lookAt = null; if (T.kind !== 'up') o.twist = -0.42 * sm(0, 0.30, u) + 0.80 * sm(0.36, 0.60, u) - 0.38 * sm(0.70, 1, u); return false;
    },
  };
}
