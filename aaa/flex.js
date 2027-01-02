// The flex banners of the Natraj Music Academy, here and there in the whole town (app only): tied to a pole every few streets, printed large on some of the hoardings.
// The prints are drawn by blender/flex_art.mjs (assets/metro/flex.webp). A banner bellies and flutters in the wind; it belongs to its pole and comes down with it.
import { THREE, METRO, lit, grounded, tex2D } from './core.js';
import { attribute, texture, uv, vec3, float, positionLocal, positionWorld, normalLocal, transformNormalToView, sin, cos, varying, time, normalWorld } from 'three/tsl';

const { sin: sn, cos: cs, floor: fl, max: mx, PI } = Math, PRINT = [[0, 0, 512, 1024], [512, 0, 512, 1024], [1024, 0, 1024, 640], [1024, 640, 1024, 256]], BACK = [1040, 912, 470, 96], STEEL = [1560, 912, 220, 96], ROPE = [1800, 912, 220, 96];
//            print, width, height, bottom above the ground, how far out over the road
const KIND = [[0, 1.0, 2.0, 2.55, 0], [1, 1.0, 2.0, 2.55, 0], [0, 0.8, 1.6, 2.5, 0.12], [2, 1.9, 1.1875, 3.0, 0.3], [1, 0.8, 1.6, 2.6, 0.12], [3, 2.3, 0.575, 3.4, 0.35]];
const hash = (a, b) => { const v = sn(a * 12.9898 + b * 78.233) * 43758.5453; return v - fl(v); };

export async function createFlex(home) {
  const tex = await tex2D(home + 'flex.webp', { srgb: true, aniso: 8 }), m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.46, metalness: 0 });
  // colour.r of a corner: how freely the cloth hangs there (0 on the frame); g, b: which way is sideways
  const c = attribute('color', 'vec3'), side = vec3(c.g.mul(2).sub(1), 0, c.b.mul(2).sub(1)), out = normalLocal, s = positionLocal.dot(side), p = s.mul(5.2).add(positionLocal.y.mul(2.6)).sub(time.mul(3.4)), q = positionLocal.y.mul(4.4).sub(s.mul(2.1)).add(time.mul(5.1)), gust = sin(time.mul(0.63).add(positionLocal.x.mul(0.02))).mul(0.5).add(0.75);
  const lift = c.r.mul(gust).mul(sin(p).mul(0.045).add(sin(q).mul(0.018)).add(0.05)), slope = varying(c.r.mul(gust).mul(cos(p).mul(0.234).sub(cos(q).mul(0.038)))), n0 = varying(out), s0 = varying(side);
  m.positionNode = positionLocal.add(out.mul(lift)); m.normalNode = transformNormalToView(n0.sub(s0.mul(slope)).normalize());
  // months in the sun and the dust: a little paler above, a brown breath along the lower edge
  const t = texture(tex, uv()).rgb, dust = sin(positionWorld.x.mul(1.7)).mul(sin(positionWorld.z.mul(1.3))).mul(0.5).add(0.5); m.colorNode = t.mul(0.9).add(vec3(0.045, 0.034, 0.024).mul(dust.mul(0.6).add(0.4))); m.roughnessNode = float(0.42).add(dust.mul(0.16)); lit(m, null, normalWorld); grounded(m); m.name = 'flex';

  // one banner: V.push of corners; x z: its middle, a: where it looks, both: a print on either side
  const put = (V, [k, w, h, y0], x, z, a, both, thick, free) => {
    const [px, py, pw, ph] = PRINT[k], S = sn(a), C = cs(a), NX = mx(4, Math.round(w / 0.22)), NY = mx(4, Math.round(h / 0.22));
    const quad = (P, n, U, A, sd) => { for (const i of [0, 1, 2, 0, 2, 3]) { V.p.push(...P[i]); V.n.push(...n); V.c.push(A[i], sd[0] * 0.5 + 0.5, sd[1] * 0.5 + 0.5); V.u.push(U[i][0] / 2048, 1 - U[i][1] / 1024); } };
    const at = (u, y, d) => [x + u * C + d * S, y, z - u * S + d * C];
    for (const f of both ? [1, -1] : [1]) for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      const L = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], P = L.map(([e, g]) => at((e / NX - 0.5) * w * f, y0 + g / NY * h, f * thick)); quad(P, [S * f, 0, C * f], L.map(([e, g]) => [px + 1 + e / NX * (pw - 2), py + 1 + (1 - g / NY) * (ph - 2)]), L.map(([e, g]) => free * 4 * Math.sqrt(e / NX * (1 - e / NX) * g / NY * (1 - g / NY))), [C * f, -S * f]);
    }
    const bar = (u0, u1, v0, v1, d0, d1, T = STEEL) => {      // a square bar of the frame
      const U = [[T[0] + 4, T[1] + 90], [T[0] + 200, T[1] + 90], [T[0] + 200, T[1] + 6], [T[0] + 4, T[1] + 6]], o = [0, 0, 0, 0], e = [C, -S];
      quad([at(u0, v0, d1), at(u1, v0, d1), at(u1, v1, d1), at(u0, v1, d1)], [S, 0, C], U, o, e); quad([at(u1, v0, d0), at(u0, v0, d0), at(u0, v1, d0), at(u1, v1, d0)], [-S, 0, -C], U, o, e); quad([at(u0, v0, d0), at(u0, v0, d1), at(u0, v1, d1), at(u0, v1, d0)], [-C, 0, S], U, o, e); quad([at(u1, v0, d1), at(u1, v0, d0), at(u1, v1, d0), at(u1, v1, d1)], [C, 0, -S], U, o, e); quad([at(u0, v1, d1), at(u1, v1, d1), at(u1, v1, d0), at(u0, v1, d0)], [0, 1, 0], U, o, e); quad([at(u0, v0, d0), at(u1, v0, d0), at(u1, v0, d1), at(u0, v0, d1)], [0, -1, 0], U, o, e);
    };
    if (both) { const b = 0.022, d = thick - 0.006, y1 = y0 + h; for (const f of [-1, 1]) { const u = f * (w / 2 - b); bar(u - b, u + b, y0, y1, -d, d); } for (const y of [y0, y1 - 2 * b, y0 + h * 0.5 - b]) bar(-w / 2 + 2 * b, w / 2 - 2 * b, y, y + 2 * b, -d, d); for (const y of [y0 + h * 0.2, y0 + h * 0.8]) bar(-0.17, 0.17, y - 0.02, y + 0.02, -0.17, 0.17, ROPE); }
  };
  const build = (V) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(V.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(V.c), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(V.u), 2)); g.computeBoundingSphere(); return g; };
  // the poles that carry one: at most one in a square of 128 m, in two squares of five; never round the maidan of the game
  function choose(poles, luck = 0.42) {
    const best = new Map(); poles.forEach(([x, z, , , k], i) => { if (k === 2 || (METRO && Math.hypot(x, z) < 150)) return; const a = fl(x / 128), b = fl(z / 128), h = hash(x, z), key = a * 1000 + b; if (hash(a + 0.37, b - 0.61) > luck) return; if (!best.has(key) || best.get(key)[0] > h) best.set(key, [h, i]); }); return [...best.values()].map((q) => q[1]);
  }
  // poles [x, z, side, turn along the road, pattern], items: what breakables.js knows of them (same order), boards [x, y, z, a, w, h]
  function dress(poles, items, boards = [], luck) {
    const V = { p: [], n: [], c: [], u: [] }, own = [], o = new THREE.Mesh(undefined, m);
    for (const i of choose(poles, luck)) { const [x, z, sd, th] = poles[i], a = th + (sd < 0 ? PI : 0), K = KIND[fl(hash(z, x) * KIND.length)], s0 = V.p.length / 3; put(V, K, x + cs(a) * K[4], z - sn(a) * K[4], a, true, 0.16, 1); const e = V.p.length / 3, T = []; for (let t = s0; t < e; t += 3) T.push(t); own.push([x, z]); if (items && items[i]) items[i].parts.push({ mesh: o, tris: T }); }
    for (const [x, y, z, a, w, h] of boards) put(V, [2, w, h, y], x, z, a, false, 0.02, 0.35);
    if (!V.p.length) return null; o.geometry = build(V); o.matrixAutoUpdate = false; o.receiveShadow = o.castShadow = true; o.name = 'flex'; o.userData.at = own; return o;
  }
  return { mat: m, dress };
}
