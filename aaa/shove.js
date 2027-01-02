// A wreck that has come to rest on the road was as hard as a wall to whoever drove up to it slowly: the hero stood before a fallen motorbike, throttle open, and did not move. Now the one who
// keeps on the throttle shoves it along and out of the way, a car faster than a motorbike. What hits it at speed crashes into it as before.
const { abs, sin, cos, hypot } = Math, TWO = /moto|velo|scooter|bike|cycle/i;
export function shove(crash) {
  const hit = crash.roamHit.bind(crash);
  crash.roamHit = (o, moto) => {
    if (o.v > 0.04 && o.v < 5) {
      const yaw = o.th - o.rth, fs = cos(yaw), fd = sin(yaw);
      for (const b of crash.bodies) {
        const ds = b.s - o.s, dd = b.d - o.d, along = ds * fs + dd * fd, across = dd * fs - ds * fd; if (along < 0.2 || along > 5.4 || abs(across) > 2.4 || hypot(b.vs, b.vd) > 3) continue;
        const light = TWO.test((b.ref && (b.ref._g || b.ref.g)) || b.kindWas || ''), v = (moto ? 1.3 : 2.6) * (light ? 1.25 : 0.8), side = abs(across) > 0.15 ? Math.sign(across) : b.d < 0 ? -1 : 1, a = 0.55, c = 0.85 * side;
        b.sleep = false; b.gele = false; b.still = 0; b.vs = v * (fs * a - fd * c); b.vd = v * (fd * a + fs * c);
      }
    }
    return hit(o, moto);
  };
}
