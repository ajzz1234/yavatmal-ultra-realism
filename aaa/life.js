// Animals on the move (cattle ambling along the road edge, a herd of goats, street dogs), birds over the roofs, and customers on the
// chairs of the tea stalls. The animals are the still models of the props; their legs are swung in the vertex shader.
import { moves } from './moves.js';
import { THREE, U, asset, dress, lit, grounded } from './core.js';
import { makeFleetGLB } from './fleet.js';
import { PATH, along, nearestS, PROP_LIST } from './props.js';
import { Fn, vec3, float, attribute, positionLocal, positionGeometry, sin, cos, max, abs, smoothstep, step, mix, select, varying, int, instanceIndex, texture, uv, dot, pow, time, mx_noise_float } from 'three/tsl';

const P = 'assets/props/', TAU = Math.PI * 2, wrapS = (d) => d - PATH.L * Math.round(d / PATH.L);
//              file         size             how many, pace m/s, stride m, hip (share of the height), leg swing, trot
const KIND = { cow: ['cow.glb', { length: 2.0 }, 3, 0.62, 1.25, 0.52, 0.34], buffalo: ['buffalo.glb', { length: 2.1 }, 2, 0.55, 1.3, 0.5, 0.32], goat: ['goat.glb', { length: 0.95 }, 5, 0.75, 0.62, 0.52, 0.42], dog: ['dog.glb', { length: 0.75 }, 4, 1.5, 0.72, 0.52, 0.55, 1] };
function walkMaterial(m, H, hip, trot, L, tail) {
  const g = attribute('gait', 'vec4'), p = positionGeometry, ph = g.x, yaw = g.z, top = hip * H, rear = tail ? smoothstep(-0.40 * L, -0.43 * L, p.z).mul(step(abs(p.x), tail)) : float(0), w = smoothstep(top, top * 0.7, p.y).mul(float(1).sub(rear)), front = step(0, p.z), left = step(0, p.x);
  // which leg moves when: a walk puts the four feet down one after the other, a trot moves the diagonal pairs together
  const q = trot ? abs(front.sub(left)).mul(Math.PI) : mix(left.mul(Math.PI), left.mul(Math.PI).add(Math.PI / 2), front), a = sin(ph.add(q)).mul(g.y), up = max(cos(ph.add(q)), 0).mul(g.y).mul(0.3), leg = float(top).sub(p.y).max(0), dz = sin(a).mul(leg).mul(w), dy = float(1).sub(cos(a)).mul(leg).mul(w).add(up.mul(leg).mul(w)).add(sin(ph.mul(2)).mul(g.y).mul(0.035 * H)).add(smoothstep(0.25 * H, 0.55 * H, p.z).mul(sin(ph).mul(0.05).mul(g.y).sub(g.w.mul(0.3)).mul(H)));
  // the tail hangs free of the legs and flicks at the flies
  const hang = smoothstep(0.86 * H, 0.2 * H, p.y).mul(rear), tt = time.add(varying(float(instanceIndex)).mul(2.7)), dx = sin(tt.mul(1.9)).mul(0.35).add(pow(max(sin(tt.mul(0.63)), 0), 6).mul(sin(tt.mul(6.5)))).mul(hang).mul(0.13 * H);
  m.positionNode = positionLocal.add(vec3(sin(yaw).mul(dz).add(cos(yaw).mul(dx)), dy, cos(yaw).mul(dz).sub(sin(yaw).mul(dx))));
}
// no two animals of a herd have the same coat: the models come in one plain colour, so each gets a hide of its own, patches, darker hump and
// quarters, hair that catches the light unevenly, dust on the legs and belly.   [hide, patches, how much of them]
const COATS = {
  cow: [[[0.70, 0.66, 0.58], [0.36, 0.33, 0.30], 0.42], [[0.40, 0.22, 0.115], [0.66, 0.55, 0.42], 0.34], [[0.50, 0.47, 0.43], [0.22, 0.20, 0.19], 0.5]],
  buffalo: [[[0.62, 0.55, 0.50], [0.36, 0.32, 0.30], 0.5], [[0.85, 0.74, 0.66], [0.50, 0.42, 0.37], 0.5]],
  goat: [[[0.09, 0.075, 0.065], [0.60, 0.52, 0.42], 0.3], [[0.42, 0.25, 0.13], [0.12, 0.08, 0.06], 0.4], [[0.66, 0.58, 0.47], [0.30, 0.19, 0.11], 0.45], [[0.24, 0.15, 0.09], [0.62, 0.54, 0.43], 0.35], [[0.55, 0.44, 0.31], [0.55, 0.44, 0.31], 0]],
  dog: [[[0.92, 0.88, 0.80], [0.62, 0.52, 0.42], 0.4], [[0.60, 0.50, 0.40], [0.95, 0.9, 0.82], 0.35]] };
export function coat(m, name, H = 1.3) {
  const L = COATS[name]; if (!L || !m.isMeshStandardMaterial && !m.isNodeMaterial) return; const n = L.length, who = int(instanceIndex).mod(n), of = (k) => L.slice(1).reduce((v, c, i) => select(who.equal(i + 1), vec3(...c[k]), v), vec3(...L[0][k])), much = L.slice(1).reduce((v, c, i) => select(who.equal(i + 1), float(c[2]), v), float(L[0][2]));
  const hide = varying(of(0), 'vHide'), patch = varying(of(1), 'vPatch'), mu = varying(much, 'vMuch'), p = positionGeometry, raw = m.map ? texture(m.map, uv()).rgb : vec3(m.color.r, m.color.g, m.color.b), base = name === 'dog' ? mix(vec3(dot(raw, vec3(0.3, 0.6, 0.1))), raw, 0.5) : raw, h = p.y.div(H);
  const big = mx_noise_float(p.mul(vec3(2.3, 2.0, 1.9)).div(H).mul(1.4).add(mu.mul(31))), hair = mx_noise_float(p.mul(vec3(90, 34, 34)).div(H)), mott = mx_noise_float(p.mul(11).div(H)), spots = smoothstep(0.02, 0.2, big.add(mu.sub(0.5)).add(mott.mul(0.12))), dust = smoothstep(0.5, 0.02, h.add(mott.mul(0.13))).mul(0.55);
  const c = base.mul(mix(hide, patch, spots.mul(name === 'cow' || name === 'buffalo' ? smoothstep(0.35, 0.85, h).mul(0.6).add(0.3) : 1))).mul(hair.mul(0.16).add(mott.mul(0.12)).add(0.97)); m.colorNode = mix(c, vec3(0.33, 0.24, 0.16).mul(dot(base, vec3(0.33)).mul(0.5).add(0.35)), dust); m.roughnessNode = float(0.86).add(hair.mul(0.1)); m.metalness = 0;
}
export async function buildLife(scene, low = false) {
  const herds = []; let sd = 77; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
  await Promise.all(Object.entries(KIND).map(async ([name, [file, size, n0, pace, stride, hip, swing, trot]]) => {
    const n = low ? Math.ceil(n0 * 0.6) : n0, f = await makeFleetGLB(scene, { file: P + file, ...size }, n), box = new THREE.Box3(), at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); at.setUsage(THREE.DynamicDrawUsage);
    for (const im of f.meshes) { im.geometry.computeBoundingBox(); box.union(im.geometry.boundingBox); } const H = box.max.y;
    for (const im of f.meshes) { im.geometry.setAttribute('gait', at); im.castShadow = true; im.frustumCulled = false; const ms = [].concat(im.material).map((m) => { const c = m.clone(); walkMaterial(c, H, hip, trot, box.max.z - box.min.z, name === 'cow' || name === 'buffalo' ? 0.105 : 0); coat(c, name, H); return c; }); im.material = Array.isArray(im.material) ? ms : ms[0]; dress(im); grounded(im.material); }
    herds.push({ name, f, at, n, pace, stride, swing, trot, list: Array.from({ length: n }, (_, i) => ({ s: null, i, e: 1, dir: 1, d: 0, off: 0, v: 0, ph: rnd() * 6, wait: 0, go: 4 + rnd() * 9, head: 0, yaw: 0, scare: 0 })) });
  }));
  // birds: two wings and a body each, wheeling over the street
  const B = low ? 10 : 22, bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0.05, 0, -0.05, -0.05, 0, -0.05, 0, 0, -0.2, 0.04, 0, 0.07, 0.3, 0, 0.04, 0.42, 0, -0.08, 0.05, 0, -0.07, -0.04, 0, 0.07, -0.3, 0, 0.04, -0.42, 0, -0.08, -0.05, 0, -0.07], 3)); bg.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 7, 5, 6, 7, 8, 11, 9, 9, 11, 10]); bg.computeVertexNormals();
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(B), 1); flap.setUsage(THREE.DynamicDrawUsage); bg.setAttribute('flap', flap); const bm = new THREE.MeshStandardNodeMaterial({ color: 0x1b1a1d, roughness: 0.8, side: THREE.DoubleSide }); bm.positionNode = positionLocal.add(vec3(0, abs(positionGeometry.x).mul(sin(attribute('flap', 'float'))).mul(0.75), 0)); const birds = new THREE.InstancedMesh(bg, bm, B); birds.frustumCulled = false; birds.count = B; scene.add(birds);
  const fl = Array.from({ length: B }, (_, i) => ({ r: 9 + rnd() * 26, a: rnd() * TAU, h: 11 + rnd() * 15, w: (0.16 + rnd() * 0.14) * (i % 7 ? 1 : -1), f: rnd() * 6, g: 0 })), hub = { x: 1e9, z: 0 }, M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), A = {};
  return { herds, update(dt, x, z, me) {
    const s0 = nearestS(x, z);
    for (const h of herds) { let near = 1e9;
      const lead = h.list[0]; for (const o of h.list) {
        if (o.s === null || Math.abs(wrapS(o.s - s0)) > 105) { if (h.name === 'goat' && o !== lead) { o.s = lead.s - o.i * 1.1 * lead.dir; o.e = lead.e; o.dir = lead.dir; o.d = lead.d + (o.i % 2) * 0.8 - 0.4; } else { const first = o.s === null, a = first ? (rnd() - 0.5) * 150 : (rnd() < 0.5 ? -1 : 1) * (72 + rnd() * 25); o.s = s0 + a; o.e = rnd() < 0.5 ? -1 : 1; o.dir = rnd() < 0.5 ? -1 : 1; o.d = h.name === 'dog' ? 8.3 + rnd() : 6.75 + rnd() * 0.4; } o.off = 0; o.yaw = NaN; o.wait = 0; }
        // walk a while, stand a while; whatever comes close too fast makes them step aside
        const q = along(o.s, 0, 1, A), close = Math.hypot(q.x - x, q.z - z); o.scare = Math.max(0, o.scare - dt); if (me && close < 13 && me.v > 4.5) { along(o.s, o.d * o.e, 1, A); if (Math.hypot(A.x - me.x, A.z - me.z) < 3.5 + me.v * 0.55) o.scare = 1.6; }
        if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) o.go = 5 + rnd() * 14; } else if ((o.go -= dt) < 0) { o.wait = 2 + rnd() * 8; if (rnd() < 0.2 && h.name !== 'goat') o.dir *= -1; }
        const want = o.scare > 0 ? h.pace * (h.trot ? 2.6 : 3.2) : o.wait > 0 ? 0 : h.pace * (0.85 + 0.3 * ((o.i * 0.37) % 1)); o.v += (want - o.v) * Math.min(1, dt * (o.scare > 0 ? 5 : 1.8)); if (o.dodge > 0) o.dodge -= dt; const side = o.scare > 0 ? 2.4 : o.dodge > 0 ? 1.7 : 0, was = o.off; o.off += (side - o.off) * Math.min(1, dt * 1.7); o.s += o.v * o.dir * dt; o.ph = (o.ph + (o.v + Math.abs(o.off - was) / Math.max(dt, 0.004) * 0.7) * dt / h.stride * TAU) % (TAU * 64); o.head += ((o.wait > 0 && o.i % 2 === 0 && h.name !== 'dog' ? 1 : 0) - o.head) * Math.min(1, dt * 1.2);
        const d = o.d + o.off; along(o.s, d * o.e, o.dir, A); let ty = A.yaw; if (o.off > was + 0.002 && (o.scare > 0 || o.dodge > 0)) ty += (o.e * o.dir > 0 ? -1 : 1) * 0.8; if (!(o.yaw === o.yaw)) o.yaw = ty; let dy = ty - o.yaw; dy -= TAU * Math.round(dy / TAU); o.yaw += dy * Math.min(1, dt * 3.2);
        near = Math.min(near, Math.hypot(A.x - x, A.z - z)); h.f.set(o.i, A.x, d > 7.65 && d < 10.8 ? 0.17 : 0.035, A.z, o.yaw, 0); const k = o.i * 4, a = h.at.array; a[k] = o.ph; a[k + 1] = h.swing * Math.min(1.35, o.v / h.pace + 0.0); a[k + 2] = o.yaw; a[k + 3] = o.head; if (o.ctl) { const c = o.ctl; along(c.s, -c.d, 1, A); const ty = A.yaw + c.yaw; let dy = ty - o.yaw; dy -= TAU * Math.round(dy / TAU); o.yaw += dy * Math.min(1, dt * 5); o.ph += (c.v - o.v) * dt / h.stride * TAU; h.f.set(o.i, A.x, Math.abs(c.d) > 7.65 && Math.abs(c.d) < 10.8 ? 0.17 : 0.035, A.z, o.yaw, 0); a[k] = o.ph; a[k + 1] = h.swing * Math.min(1.35, c.v / h.pace); a[k + 2] = o.yaw; a[k + 3] = c.head || 0; } moves.at(o, A.x, 0.035, A.z, o.yaw, h.name === 'dog' ? 0.25 : 0.5, h.name === 'dog' ? 0.8 : h.name === 'goat' ? 1.1 : 1.9, h.name === 'dog' ? 0.6 : h.name === 'goat' ? 0.8 : 1.5);      // led by a street scene (street.js): d as the game counts it
      }
      h.at.needsUpdate = true; for (const im of h.f.meshes) { im.instanceMatrix.needsUpdate = true; im.castShadow = near < (low ? 40 : 65); im.visible = near < 130; }
    }
    if (Math.hypot(hub.x - x, hub.z - z) > 90) { hub.x = x; hub.z = z; } hub.x += (x - hub.x) * dt * 0.06; hub.z += (z - hub.z) * dt * 0.06; birds.visible = U.night.value < 0.6 && U.rain.value < 0.5; if (!birds.visible) return;
    fl.forEach((b, i) => { b.a += b.w * dt; const glide = Math.sin(b.f * 0.11 + i) > 0.35; b.f += dt * (glide ? 1.2 : 13); b.g += ((glide ? 0.12 : 1) - b.g) * Math.min(1, dt * 4); flap.array[i] = glide ? 0.35 : Math.sin(b.f) * 0.95 * b.g; const h = b.h + Math.sin(b.a * 1.7 + i) * 2.2; V.set(hub.x + Math.cos(b.a) * b.r, h, hub.z + Math.sin(b.a) * b.r); E.set(0, -b.a + (b.w > 0 ? 0 : Math.PI), b.w > 0 ? 0.38 : -0.38, 'YXZ'); birds.setMatrixAt(i, M.compose(V, Q.setFromEuler(E), one)); }); birds.instanceMatrix.needsUpdate = true; flap.needsUpdate = true;
  } };
}

// people who are where they are for a reason: customers on the chairs of the tea stalls, the crowd at the eateries, sellers behind their
// goods. Far off they are only drawn; close by they are ordinary passers-by of the game, so they are startled, hit, or run like everybody else
export function createCrowd(roam, items, folk = []) {
  let spots = null, extra = [], t = 0, alarm = 0, near = [], ran = []; const h = (x, z, k) => Math.abs(Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453) % 1, mk = (x, y, z, th, sit, p) => { const s = h(x, z, 1); return { x, y, z, th: th + (sit ? 0 : (h(x, z, 2) - 0.5) * 0.5), sit, p, look: 'civil' + Math.floor(h(x, z, 3) * 8), tirage: s, who: null, left: 0, d: 0 }; };
  const crowd = { max: 24, R: 60,
  // (a square of the whole town brings its sellers and customers, and takes them away again; app only)
  join(list) { const L = list.map(([sit, x, y, z, th]) => mk(x, y, z, th, sit, null)); extra = extra.concat(L); return L; }, leave(L) { const s = new Set(L), P = roam.pnj; for (const c of L) if (c.who) { const i = P.indexOf(c.who); if (i >= 0 && c.who.spot === c) P.splice(i, 1); c.who = null; } extra = extra.filter((c) => !s.has(c)); near = near.filter((c) => !s.has(c)); },
  still: () => near.filter((c) => !c.who && !(c.left > 0) && !(c.p && c.p.gone)),
  // a vehicle bears down on them: they get up and run
  startle(x, z, r) { if (alarm <= 0 && near.some((c) => Math.hypot(c.x - x, c.z - z) < r)) { alarm = 2.5; t = 0; } }, step(dt) {
    if (!spots) { const chairs = PROP_LIST.filter((p) => p.name === 'chair'); if (!chairs.length && !crowd.ready) return; spots = chairs.map((c) => mk(c.x, c.y, c.z, c.yaw, 1, items().find((q) => q.kind === 'chair' && q.x === c.x && q.z === c.z))).filter((c) => c.p && h(c.x, c.z, 5) < 0.6).concat(folk.filter((f) => f[0] >= 0).map(([sit, x, y, z, th]) => mk(x, y, z, th, sit, null))); }
    const j = roam.j, P = roam.pnj; let n = 0; alarm = Math.max(0, alarm - dt);
    for (const c of near) { const w = c.who; if (!w) continue; if (!P.includes(w) || w.etat !== 'flane' || (c.p && c.p.gone)) { if (P.includes(w)) { if (w.etat === 'fuit') alarm = 2.5; ran.push(w); } w.spot = null; c.who = null; c.left = 40; continue; } if (c.d > 24 && !alarm) { P.splice(P.indexOf(w), 1); c.who = null; continue; } n++; w.x = c.x; w.z = c.z; w.th = c.th; w.y = c.y; w.v = 0; w.anim = { mode: c.sit ? 'assis' : 'repos' }; }
    if ((t -= dt) > 0) return; t = 0.3;
    // those who ran are gone for good once they are far enough away; only so many run at a time
    ran = ran.filter((w) => { const i = P.indexOf(w); if (i < 0) return false; if (w.etat !== 'ko' && Math.hypot(w.x - j.x, w.z - j.z) > 45) { P.splice(i, 1); return false; } return true; }); n += ran.length; const lim = alarm ? Math.min(20, Math.max(10, Math.round(crowd.max * 0.6))) : 7; const R = crowd.R; near = []; for (const c of extra.length ? spots.concat(extra) : spots) { if (c.left > 0) c.left -= 0.3; c.d = Math.hypot(c.x - j.x, c.z - j.z); if (c.d < R || c.who) near.push(c); } near.sort((a, b) => a.d - b.d);
    for (const c of near) { if (n >= lim || c.d > (alarm ? 30 : 13)) break; if (c.who || c.left > 0 || (c.p && c.p.gone)) continue; const k = P.length; roam.naitre('civil'); if (P.length === k) continue; const w = P[P.length - 1]; Object.assign(w, { etat: alarm ? 'fuit' : 'flane', look: c.look, tirage: c.tirage, x: c.x, z: c.z, y: c.y, th: c.th, spot: c, t: 0 }); if (crowd.same) crowd.same(w, c); if (alarm) { w.spot = null; c.left = 40; ran.push(w); } else c.who = w; n++; }
  },
  draw(put) { let n = 0; for (const c of near) { if (n >= crowd.max) break; if (c.who || c.left > 0 || (c.p && c.p.gone)) continue; put(c); n++; } } };
  return crowd;
}
