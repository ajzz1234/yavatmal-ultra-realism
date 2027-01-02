// What moves by itself: every vehicle, person and animal says where it stands while it is drawn. From one picture to the next that gives the way each of them went, and clear.js can carry over
// what it saw of them, so that somebody who walks past comes out as sharp as the wall behind. A small grid over the screen says who may be where; the exact test is made on the place itself.
import { THREE } from './core.js';
import { textureLoad, ivec2, int, vec2, vec3, float, floor, If } from 'three/tsl';

const GW = 96, GH = 54, MOST = 120, REACH = 95, ids = new THREE.DataTexture(new Uint8Array(GW * GH * 4), GW, GH, THREE.RGBAFormat, THREE.UnsignedByteType), rows = new THREE.DataTexture(new Float32Array(MOST * 16), 4, MOST, THREE.RGBAFormat, THREE.FloatType);
for (const t of [ids, rows]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }
let now = new Map(), was = new Map(), serial = 0, full = false; const E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector4(), M = new THREE.Matrix4(), { hypot, sin, cos, floor: fl, min, max, abs } = Math;
export const moves = {
  ids, rows, on: false, count: 0,
  // id: the thing itself, or the name of its kind: then the nearest of that kind in the picture before is taken to be it. Place on the ground, turn, half width, height, half length
  at(id, x, y, z, th, hw, hh, hl) { if (!moves.on) return; const kind = typeof id === 'string' ? id : null; if (now.size < 600) now.set(kind ? kind + '#' + serial++ : id, { kind, x, y, z, th, hw, hh, hl, used: false }); },
  car(kind, p, q, size) { if (moves.on) moves.at(kind, p.x, p.y, p.z, E.setFromQuaternion(q, 'YXZ').y, size[0] / 2 + 0.12, size[1] + 0.25, size[2] / 2 + 0.15); },
  // before the picture is made: pv as it is now
  send(camera, pv) {
    const c = camera.position, L = [], G = ids.image.data, R = rows.image.data, old = new Map(); for (const o of was.values()) if (o.kind) { let a = old.get(o.kind); if (!a) old.set(o.kind, (a = [])); a.push(o); }
    for (const [id, o] of now) {
      o.d = hypot(o.x - c.x, o.y - c.y, o.z - c.z); if (o.d > REACH) continue; let b = o.kind ? null : was.get(id); if (o.kind) { let m = 2.4; for (const q of old.get(o.kind) || []) { if (q.used) continue; const r = hypot(q.x - o.x, q.z - o.z); if (r < m) { m = r; b = q; } } if (b) b.used = true; }
      if (!b) continue; const go = hypot(b.x - o.x, b.y - o.y, b.z - o.z), dt = abs(sin((b.th - o.th) / 2)); if ((go < 0.0008 && dt < 0.0004) || go > 3.5) continue; o.b = b; L.push(o);
    }
    L.sort((a, b) => b.d - a.d); if (L.length > MOST) L.splice(0, L.length - MOST); if (full || L.length) { G.fill(0); ids.needsUpdate = true; } full = L.length > 0; M.copy(pv);
    L.forEach((o, i) => {
      const b = o.b, k = i * 16, s = sin(o.th), t = cos(o.th); R.set([o.x, o.y, o.z, o.hh, b.x, b.y, b.z, o.hw, s, t, sin(b.th), cos(b.th), o.hl, 0, 0, 0], k); let x0 = 2, x1 = -2, y0 = 2, y1 = -2, near = false;
      for (let n = 0; n < 8; n++) { const u = (n & 1 ? 1 : -1) * o.hw, w = (n & 2 ? 1 : -1) * o.hl; V.set(o.x + u * t + w * s, o.y + (n & 4 ? o.hh : 0), o.z - u * s + w * t, 1).applyMatrix4(M); if (V.w < 0.1) { near = true; continue; } const X = V.x / V.w, Y = V.y / V.w; x0 = min(x0, X); x1 = max(x1, X); y0 = min(y0, Y); y1 = max(y1, Y); }
      if (near) { if (x0 > x1) return; x0 = y0 = -1; x1 = y1 = 1; } const a0 = max(0, fl((x0 * 0.5 + 0.5) * GW) - 1), a1 = min(GW - 1, fl((x1 * 0.5 + 0.5) * GW) + 1), b0 = max(0, fl((0.5 - y1 * 0.5) * GH) - 1), b1 = min(GH - 1, fl((0.5 - y0 * 0.5) * GH) + 1);
      for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) { const g = (y * GW + x) * 4; G[g + 3] = G[g + 2]; G[g + 2] = G[g + 1]; G[g + 1] = G[g]; G[g] = i + 1; }
    });
    if (L.length) rows.needsUpdate = true; moves.count = L.length; was = now; now = new Map(); serial = 0;
  },
  // in the shader: where the place P, seen at `at`, was a picture ago; the fourth number is 1 if it goes with something that moves
  before: (P, at) => {
    const id = floor(textureLoad(ids, ivec2(floor(at.clamp(0, 0.9999).mul(vec2(GW, GH))))).mul(255).add(0.5)).toVar(), to = vec3(P).toVar(), hit = float(0).toVar();
    If(id.x.greaterThan(0.5), () => { for (const k of ['x', 'y', 'z', 'w']) If(id[k].greaterThan(0.5).and(hit.lessThan(0.5)), () => {
      const r = int(id[k].sub(1)), A = textureLoad(rows, ivec2(int(0), r)).toVar(), B = textureLoad(rows, ivec2(int(1), r)).toVar(), C = textureLoad(rows, ivec2(int(2), r)).toVar(), hl = textureLoad(rows, ivec2(int(3), r)).x, d = P.sub(A.xyz).toVar(), u = d.x.mul(C.y).sub(d.z.mul(C.x)).toVar(), w = d.x.mul(C.x).add(d.z.mul(C.y)).toVar();
      If(u.abs().lessThan(B.w).and(w.abs().lessThan(hl)).and(d.y.greaterThan(0.045)).and(d.y.lessThan(A.w)), () => { hit.assign(1); to.assign(vec3(B.x.add(u.mul(C.w)).add(w.mul(C.z)), B.y.add(d.y), B.z.sub(u.mul(C.z)).add(w.mul(C.w)))); });
    }); });
    return { to, hit };
  },
};
