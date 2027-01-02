// The town built in Blender (blender/city.py): 148 000 facade bays, roofs, walls, landmarks, signs, poles and wires, on the real map.
import { THREE, U, TOUCH, RICH, asset, bin, json, undelta, unpackMesh, tex2D, texRaw, texArray, pixels, lit, townAO, toView, ruinAt, ruins, sink, skyTex, sunTex, roadTex, coverTex, lampTex, mapUV, LM, light, METRO, WIN, farTex, outTex, beyond, gone, cut, shifted } from './core.js';
import { AK, AZ, PD, SC, WK } from './places.js';
import { maidan, WIND, BLOW } from './dust.js';
import { Fn, vec2, vec3, vec4, float, attribute, texture, uv, uniformArray, uniform, varying, mix, smoothstep, clamp, max, min, abs, dot, pow, sin, cos, exp, fract, floor, normalize, length, step, distance, mod, fwidth, select, round, time,
  positionLocal, normalLocal, positionWorld, normalWorld, modelWorldMatrix, cameraPosition, int, mx_noise_float } from 'three/tsl';

const K = 32767 / 200, PI = Math.PI;
let ARR, ARN, KA, KN, KM, MEAN, SIZE;
const layerMean = (l) => MEAN.element(int(l)), sRGB2 = (c) => c.mul(c).mul(c.mul(0.25).add(0.75)), vivid = (c, k) => max(mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, k), 0.002);      // close to the exact curve, cheaper
const PAINTS = ['#2f5f8f', '#2f8f8a', '#3f7a4a', '#7a2f2a', '#6a4a30', '#d8c9a4', '#8a8f92', '#6fa8c9', '#c08a32', '#e4e0d4', '#1f4a3a', '#9a5a3a'];

export async function loadTextures(progress = () => {}) {
  const LS = await json(asset('tex/layers.json')), n2 = (i) => String(i).padStart(2, '0'), S = RICH ? 1024 : 512, an = RICH ? 6 : 2;
  MEAN = uniformArray(LS.mean.concat([[1, 1, 1]]).map((m) => new THREE.Vector3(...m)), 'vec3'); SIZE = uniformArray(LS.size.concat([1]), 'float');
  const jobs = [
    texArray(LS.name.map((_, i) => asset(`tex/${n2(i)}_a.webp`)), S, { srgb: true, aniso: an, all: 'tex/layers_a' }), texArray(LS.name.map((_, i) => asset(`tex/${n2(i)}_n.webp`)), 512, { aniso: 2, all: 'tex/layers_n' }),
    texRaw(asset('tex/kit_a.webp'), { srgb: true, aniso: RICH ? 8 : 4 }), texRaw(asset('tex/kit_n.webp'), { aniso: 2, ...(RICH ? {} : { w: 2048, h: 1024 }) }), tex2D(asset('tex/kit_m.webp'), { cap: RICH ? 0 : 1024 }),
    METRO ? Promise.resolve(roadTex.value) : tex2D(asset('world/ground.webp'), { cap: RICH ? 0 : 2048, aniso: 4 }), METRO ? Promise.resolve(coverTex.value) : tex2D(asset('world/cover.webp'), { cap: RICH ? 0 : 1024 }),
    tex2D(asset('tex/signs_game.webp'), { srgb: true, aniso: 6, cap: RICH ? 0 : 1024 }), tex2D(asset('tex/signs_shop.webp'), { srgb: true, aniso: 6, cap: RICH ? 0 : 1024 }),
    METRO ? Promise.resolve(null) : pixels(asset('world/sky.webp'), 2048, 2048),
  ].map((p) => p.then((v) => (progress(1 / 10), v)));
  const [a, n, ka, kn, km, road, cover, sg, ss, sk] = await Promise.all(jobs); ARR = a; ARN = n; KA = ka; KN = kn; KM = km; roadTex.value = road; coverTex.value = cover;
  if (METRO) return { signs: [sg, ss] };      // (these four come with the squares: metro.js)
  // four heights of sky visibility, side by side in the file, into the four channels of one texture
  const N = 1024, d = new Uint8Array(N * N * 4), s = sk.data; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, at = (ox, oy) => s[((y + oy * N) * 2048 + x + ox * N) * 4]; d[o] = at(0, 0); d[o + 1] = at(1, 0); d[o + 2] = at(0, 1); d[o + 3] = at(1, 1); }
  const t = new THREE.DataTexture(d, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; skyTex.value = t;
  { const n = light.n, k = N / n, a = light.sky = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = d[((y * k + k / 2 | 0) * N + (x * k + k / 2 | 0)) * 4] / 255; }
  return { signs: [sg, ss] };
}

// ------------------------------------------------------------------ facades
function facadeMaterial(near, fine = true) {
  const m = new THREE.MeshStandardNodeMaterial({ shadowSide: THREE.DoubleSide }), a0 = attribute('a0', 'vec4'), a1 = attribute('a1', 'vec4'), a2 = attribute('a2', 'vec4');
  const yaw = a0.w.mul(PI), cy = cos(yaw), sy = sin(yaw), panel = round(a1.z.mul(255)), seed = a2.w, vRuin = varying(float(0), 'vRuin'), vDist = varying(float(0), 'vDist');
  m.positionNode = Fn(() => {
    const p = positionLocal.toVar(), n = normalLocal.toVar(), o = a0.xyz.mul(K); p.x.mulAssign(a1.x.mul(255 / 128)); p.y.mulAssign(a1.y.mul(255 / 128));
    const q = vec3(p.x.mul(cy).add(p.z.mul(sy)), p.y, p.z.mul(cy).sub(p.x.mul(sy))).add(o).toVar(), base = modelWorldMatrix.mul(vec4(o, 1)).xyz, wp = modelWorldMatrix.mul(vec4(q, 1)).xyz;
    normalLocal.assign(vec3(n.x.mul(cy).add(n.z.mul(sy)), n.y, n.z.mul(cy).sub(n.x.mul(sy))));
    const k = ruinAt(base); vRuin.assign(k); q.y.assign(sink(wp.y, k, wp).sub(wp.y).add(q.y)); q.x.addAssign(sin(wp.y.mul(3).add(wp.z)).mul(k).mul(1.4)); q.z.addAssign(sin(wp.y.mul(2.3).add(wp.x)).mul(k).mul(1.4));
    const d = distance(base.xz, U.lod.xz); vDist.assign(d); if (!near) q.mulAssign(step(U.lodR, d));      // close bays are drawn as modelled panels instead
    return q;
  })();
  const pl = positionLocal, uvA = near ? uv() : (() => { const x = attribute('uv', 'vec2'); return vec2(mod(panel, 8).add(x.x.mul(0.994).add(0.003)).div(8), floor(panel.div(8)).add(float(1).sub(x.y).mul(0.994).add(0.003)).div(4)); })();
  const A0 = texture(KA, uvA), N = texture(KN, uvA), M = texture(KM, uvA), wp = positionWorld, side = near ? smoothstep(0.8, 0.55, dot(normalWorld, vec3(sy, 0, cy))) : float(0), deep = wp.x.mul(sy).add(wp.z.mul(cy)).mul(side), along = wp.x.mul(cy).sub(wp.z.mul(sy)).add(deep), wuv = vec2(along, wp.y.add(near ? deep.mul(step(0.5, abs(normalWorld.y))) : 0)).div(3.1).add(seed.mul(7.3));
  const fresh = step(99.5, round(a1.w.mul(255)));      // (new buildings: 100 is added to the number of the paint)
  const A = near ? mix(A0, texture(KA, uvA).level(RICH ? 5 : 4), side.mul(0.85)) : A0, pick = float(3).sub(step(seed, 0.5).mul(3)).sub(step(0.8, seed).mul(2)).mul(fresh.oneMinus()).toVar(), P = texture(ARR, wuv).depth(int(pick)), Pn = texture(ARN, wuv).depth(int(pick));
  const st = texture(ARR, vec2(along.mul(0.19).add(seed.mul(3)), wp.y.mul(0.043))).depth(int(1)).r.div(0.52), mask = A.a;
  // lime wash, rain streaks from the top, splashed red dust at the foot
  const soil = vec3(0.30, 0.205, 0.13), foot = smoothstep(1.25, 0.05, wp.y.add(st.sub(1).mul(1.1))).mul(0.62);
  // one age per house: its colour tells the houses apart, so that stains run on from one bay to the next
  const age = varying(fract(sin(dot(floor(a2.xyz.mul(255).add(0.5)), vec3(12.9898, 78.233, 37.719))).mul(437.5853)).mul(fresh.oneMinus()).add(fresh.mul(0.05)), 'vAge'), tint = vivid(sRGB2(a2.xyz), 1.38), wash = tint.mul(mix(vec3(1), P.rgb.div(layerMean(pick)), age.mul(0.4).add(0.45))).mul(mix(float(1), clamp(st, 0.35, 1.15), age.mul(0.38).add(0.16))).mul(A.rgb.div(0.604)), aged = (() => {
    if (!fine) return wash;
    // old walls: black mould where the rain runs, plaster gone from the brick in places
    const big = texture(ARR, vec2(along, wp.y).div(13).add(age.mul(3.1))).depth(int(2)).r.div(0.59), mould = texture(ARR, wuv.mul(0.9)).depth(int(16)).rgb.div(0.45), bare = texture(ARR, vec2(along, wp.y).div(2.4)).depth(int(18)).rgb;
    const mk = smoothstep(1.02, 0.72, big.add(st.sub(1).mul(0.35))).mul(age.mul(0.75).add(0.2)), bk = smoothstep(0.62, 0.55, big.mul(st.mul(0.5).add(0.5)).add(age.sub(0.82).mul(-0.3)).add(0.05)).mul(step(0.82, age)).mul(0.72);
    return mix(wash.mul(mix(vec3(1), mould.mul(mould).mul(vec3(0.62, 0.64, 0.6)), mk)), bare.mul(vec3(1.35, 1.3, 1.3)), bk);
  })(), wall = mix(aged, soil.mul(P.r.div(0.5)), foot);
  const paint = PAINTS_U.element(int(round(a1.w.mul(255)).sub(fresh.mul(100)))), other = mix(A.rgb, A.rgb.mul(paint).mul(1.75), M.b).mul(mix(float(1), P.r.div(layerMean(pick).x).mul(0.6).add(0.3), side));
  const charred = vRuin.mul(0.86); m.colorNode = mix(mix(other, wall, mask), vec3(0.035, 0.031, 0.028), charred);
  m.roughnessNode = mix(mix(N.b, clamp(Pn.b.mul(1.05), 0.62, 1), mask).sub(U.wet.mul(0.18)), float(0.95), charred).clamp(0.05, 1); m.metalnessNode = float(0);
  const nd = N.rg.mul(2).sub(1).add(Pn.rg.mul(2).sub(1).mul(mask.mul(0.8))).mul(near ? 1 : 1.15), front = near ? smoothstep(0.55, 0.85, dot(normalWorld, vec3(sy, 0, cy))) : float(1);
  const nw = normalize(normalWorld.add(vec3(cy, 0, sy.negate()).mul(nd.x.mul(front))).add(vec3(0, 1, 0).mul(nd.y.mul(front)))); m.normalNode = toView(nw);
  const h = fract(seed.mul(91.7).add(panel.mul(0.37))), shop = step(17.5, panel).mul(step(panel, 26.5)), on = max(step(0.5, h), shop.mul(step(0.12, h))), warm = mix(vec3(1, 0.62, 0.28), vec3(0.86, 0.94, 1), step(0.72, fract(h.mul(7.1))));
  m.emissiveNode = A.rgb.mul(M.g).mul(on).mul(warm).mul(max(U.night, shop.mul(0.13))).mul(U.mains).mul(shop.mul(1.6).add(1.5)).mul(float(1).sub(vRuin));
  // near panels are open shops: only the modelled ones may show their back
  return lit(m, M.r.mul(0.93).add(0.07), vec3(sy, 0, cy));
}
let PAINTS_U;
function buildFacades(scene, b, man, kitB, kitM, skin) {
  PAINTS_U = uniformArray(PAINTS.map((c) => new THREE.Vector3(...new THREE.Color(c).toArray())), 'vec3');
  const B = man.bays, n = B.n, a0 = undelta(new Int16Array(b, B.a0, n * 4), 4), a1 = undelta(new Uint8Array(b, B.a1, n * 4), 4), a2 = undelta(new Uint8Array(b, B.a2, n * 4), 4), T = man.tile, group = new THREE.Group(); group.name = 'facades'; for (const [tx, tz, s, c] of B.tiles) for (let i = s * 4; i < (s + c) * 4; i += 4) { const q = shifted(a0[i] / 200 + (tx + 0.5) * T, a0[i + 2] / 200 + (tz + 0.5) * T); if (q) { a0[i] = (q[0] - (tx + 0.5) * T) * 200; a0[i + 2] = (q[1] - (tz + 0.5) * T) * 200; a0[i + 3] += q[2] / PI * 32767; } }
  if (METRO) for (const [tx, tz, s, c] of B.tiles) for (let i = s; i < s + c; i++) if (gone(a0[i * 4] / 200 + (tx + 0.5) * T, a0[i * 4 + 2] / 200 + (tz + 0.5) * T)) a0[i * 4 + 1] = -32768;
  let now = null; const far = skin((f) => facadeMaterial(false, f), (k) => { now = k; for (const t of tiles) t.m.material = k; }), quad = { p: new THREE.BufferAttribute(new Float32Array([-1.6, 0, 0, 1.6, 0, 0, 1.6, 3.2, 0, -1.6, 3.2, 0]), 3), n: new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3), u: new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2), i: new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1) };
  const lay = ([tx, tz, s, c, h], [a0, a1, a2], q = quad) => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', q.p); g.setAttribute('normal', q.n); g.setAttribute('uv', q.u); g.setIndex(q.i); g.instanceCount = c;
    g.setAttribute('a0', new THREE.InstancedBufferAttribute(a0.slice(s * 4, (s + c) * 4), 4, true)); g.setAttribute('a1', new THREE.InstancedBufferAttribute(a1.slice(s * 4, (s + c) * 4), 4, true)); g.setAttribute('a2', new THREE.InstancedBufferAttribute(a2.slice(s * 4, (s + c) * 4), 4, true));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h / 2, 0), Math.hypot(T / 2, T / 2) + h / 2 + 3); g.boundingBox = new THREE.Box3(new THREE.Vector3(-T / 2 - 4, 0, -T / 2 - 4), new THREE.Vector3(T / 2 + 4, h, T / 2 + 4));
    const m = new THREE.Mesh(g, now || far); m.position.set((tx + 0.5) * T, 0, (tz + 0.5) * T); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); return { tx, tz, s, c, m, x: m.position.x, z: m.position.z };
  }, tiles = B.tiles.map((t) => lay(t, [a0, a1, a2]));
  // (squares of the whole town, app only: they bring their own bays)
  const join = (t, A) => { const q = { p: quad.p.clone(), n: quad.n.clone(), u: quad.u.clone(), i: quad.i.clone() }, o = lay(t, A, q); o.A = A; tiles.push(o); lx = 1e9; return o; }, leave = (o) => { const i = tiles.indexOf(o); if (i >= 0) tiles.splice(i, 1); group.remove(o.m); o.m.geometry.dispose(); };
  // the modelled panels: one instanced mesh per kind, refilled with the bays around the camera
  const mat = skin((f) => { const k = facadeMaterial(true, f); k.side = THREE.DoubleSide; return k; }, (k) => { for (const q of kinds) q.m.material = k; }); const CAP = 700, nearG = new THREE.Group(); nearG.matrixAutoUpdate = false;
  const kinds = kitM.names.map((name) => {
    const src = unpackMesh(kitB, kitM.meshes[name]), g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); const cap = name === 'blank' ? CAP * 4 : CAP;
    const A = [new THREE.InstancedBufferAttribute(new Int16Array(cap * 4), 4, true), new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true), new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true)]; A.forEach((a, i) => { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a' + i, a); });
    g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 400); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; group.add(m); return { m, g, A, cap, n: 0 };
  });
  scene.add(group); let lx = 1e9, lz = 1e9, lr = 0; const own = [a0, a1, a2];
  function update(x, z, R) {
    if (Math.hypot(x - lx, z - lz) < 5 && R === lr) return; lx = x; lz = z; lr = R; const ox = Math.round(x / 32) * 32, oz = Math.round(z / 32) * 32; for (const k of kinds) k.n = 0; let full = false;
    for (const t of tiles) {
      if (Math.abs(t.x - x) > T / 2 + R || Math.abs(t.z - z) > T / 2 + R) continue; const dx = (t.x - ox) * 200, dz = (t.z - oz) * 200, [b0, b1, b2] = t.A || own;
      for (let i = t.s, e = t.s + t.c; i < e; i++) {
        const o = i * 4, px = b0[o] / 200 + t.x - x, pz = b0[o + 2] / 200 + t.z - z; if (px * px + pz * pz >= R * R) continue; const k = kinds[b1[o + 2]]; if (k.n >= k.cap) { full = true; continue; } const q = k.n++ * 4;
        k.A[0].array[q] = b0[o] + dx; k.A[0].array[q + 1] = b0[o + 1]; k.A[0].array[q + 2] = b0[o + 2] + dz; k.A[0].array[q + 3] = b0[o + 3]; for (let j = 0; j < 4; j++) { k.A[1].array[q + j] = b1[o + j]; k.A[2].array[q + j] = b2[o + j]; }
      }
    }
    for (const k of kinds) { k.g.instanceCount = k.n; k.m.visible = k.n > 0; k.m.position.set(ox, 0, oz); k.m.updateMatrix(); k.m.matrixWorldNeedsUpdate = true; if (k.n) for (const a of k.A) { a.clearUpdateRanges(); a.addUpdateRange(0, k.n * 4); a.needsUpdate = true; } }
    U.lod.value.set(x, 0, z); U.lodR.value = R; return full;
  }
  return { group, tiles, kinds, update, join, leave, data: { a0, a1, B, T, names: kitM.names } };
}

// ------------------------------------------------------------------ everything else that stands still
function cityMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }), mat = attribute('mat', 'vec4'), col = attribute('color', 'vec4'), L = round(mat.x.mul(255)), fx = round(mat.w.mul(255)), plain = step(15.5, L), lay = min(L, float(15)), wp = positionWorld, vRuin = varying(float(0), 'vR');
  m.positionNode = Fn(() => { const p = positionLocal.toVar(), w = modelWorldMatrix.mul(vec4(p, 1)).xyz, k = ruinAt(w); vRuin.assign(k); return p.add(vec3(0, sink(w.y, k, w).sub(w.y).div(K), 0)); })();
  const met = attribute('uv', 'vec2').mul(32767 / 256), u = met.div(SIZE.element(int(lay))), li = int(lay), A = texture(ARR, u).depth(li), N = texture(ARN, u).depth(li), n = normalWorld, up = smoothstep(0.75, 0.85, abs(n.y));
  const macro = texture(ARR, mix(vec2(wp.x.add(wp.z).mul(0.09), wp.y.mul(0.05)), wp.xz.mul(0.06), up)).depth(int(2)).r.div(0.57), tint = sRGB2(col.rgb);
  const own = step(3.5, lay).mul(step(lay, 4.5)).add(step(6.5, lay).mul(step(lay, 7.5))).add(step(8.5, lay)).clamp(0, 1), tex = A.rgb.div(mix(layerMean(lay), vec3(max(layerMean(lay).x, 0.2)), own));
  const surf = tint.mul(mix(tex, vec3(1), plain.mul(0.86))).mul(mix(float(1), clamp(macro, 0.45, 1.2), float(0.6).sub(plain.mul(0.35)))).mul(mix(float(1), float(0.6), step(7.5, lay).mul(step(lay, 8.5))));
  const stripes = step(0.5, fract(met.x.mul(0.5))), kerb = mix(mix(vec3(0.72, 0.42, 0.03), vec3(0.62, 0.6, 0.55), step(200.5, fx)), vec3(0.028), stripes).mul(mix(float(0.45), float(1), smoothstep(0.35, 1.1, macro.mul(A.r.add(0.55)))));
  const isKerb = step(199.5, fx).mul(step(fx, 201.5)), glass = step(209.5, fx).mul(step(fx, 210.5)), water = step(219.5, fx).mul(step(fx, 220.5)), glow = step(0.5, fx).mul(step(fx, 100.5)).mul(fx.div(100));
  const foot = smoothstep(0.9, 0.05, wp.y.add(macro.sub(1))).mul(float(1).sub(up)).mul(0.5).mul(float(1).sub(isKerb));
  const base = mix(mix(surf, vec3(0.30, 0.205, 0.13).mul(A.r.add(0.6)), foot), kerb, isKerb), wetFlat = U.wet.mul(up).mul(float(1).sub(glass));
  m.colorNode = mix(mix(base, vec3(0.02, 0.03, 0.035), max(glass, water.mul(0.7))), vec3(0.035, 0.03, 0.027), vRuin.mul(0.86)).mul(float(1).sub(wetFlat.mul(0.35)));
  m.roughnessNode = mix(mix(mix(N.b, mat.y, float(0.55).add(plain.mul(0.45))), float(0.18), wetFlat.mul(0.75)), float(0.05), max(glass, water)); m.metalnessNode = mat.z.mul(float(1).sub(vRuin));
  const nd = N.rg.mul(2).sub(1).mul(float(1).sub(max(plain, max(glass, water))).mul(0.9)), t = normalize(vec3(n.z.add(0.0001), 0, n.x.negate())), nw = normalize(n.add(mix(t.mul(nd.x).add(vec3(0, 1, 0).mul(nd.y)), vec3(nd.x, 0, nd.y), up))); m.normalNode = toView(nw);
  m.emissiveNode = tint.mul(glow).mul(U.night).mul(U.mains).mul(5).mul(float(1).sub(vRuin)); return lit(m);
}
const geoOf = (b, m) => {
  const g = new THREE.BufferGeometry(), n = m.n; g.setAttribute('position', m.q ? new THREE.BufferAttribute(undelta(new Int16Array(b, m.pos, n * 4), 4), 4, true) : new THREE.BufferAttribute(new Float32Array(b, m.pos, n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(undelta(new Int8Array(b, m.nrm, n * 4), 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(undelta(new Int16Array(b, m.uv, n * 2), 2), 2, true)); g.setAttribute('color', new THREE.BufferAttribute(undelta(new Uint8Array(b, m.col, n * 4), 4), 4, true)); g.setAttribute('mat', new THREE.BufferAttribute(undelta(new Uint8Array(b, m.mat, n * 4), 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(undelta(m.i32 ? new Uint32Array(b, m.idx, m.ni) : new Uint16Array(b, m.idx, m.ni), 1), 1)); return g;
};
function buildStatic(scene, b, man) {
  const mat = cityMaterial(), T = man.tile, tiles = [], group = new THREE.Group(); group.name = 'static';
  for (const m of man.static) {
    const g = geoOf(b, m), cx = (m.t[0] + 0.5) * T, cz = (m.t[1] + 0.5) * T, c = new THREE.Vector3((m.lo[0] + m.hi[0]) / 2 - cx, (m.lo[1] + m.hi[1]) / 2, (m.lo[2] + m.hi[2]) / 2 - cz), r = Math.hypot(m.hi[0] - m.lo[0], m.hi[1] - m.lo[1], m.hi[2] - m.lo[2]) / 2;
    g.boundingSphere = new THREE.Sphere(c.clone().divideScalar(K), r / K); const h = new THREE.Vector3(m.hi[0] - m.lo[0], m.hi[1] - m.lo[1], m.hi[2] - m.lo[2]).multiplyScalar(0.5 / K); g.boundingBox = new THREE.Box3(g.boundingSphere.center.clone().sub(h), g.boundingSphere.center.clone().add(h));
    if (METRO && (cut(cx, cz, T / 2) || gone(cx, cz) || gone(cx - T / 2, cz - T / 2) || gone(cx + T / 2, cz - T / 2) || gone(cx - T / 2, cz + T / 2) || gone(cx + T / 2, cz + T / 2) || T > 40)) { const p = g.attributes.position.array, k = K / 32767; for (let i = 0; i < p.length; i += 4) if (gone(p[i] * k + cx, p[i + 2] * k + cz)) p[i + 1] = -32767; }
    if (METRO && Math.hypot(cx - 237, cz - 41) > 80) { const q = g.attributes.mat, c = g.attributes.color, n = q.itemSize, k = c.itemSize; for (let i = 0; i < q.count; i++) if (q.array[i * n] === 13) { const v = 0.88 + (((c.array[i * k] * 7 + c.array[i * k + 1] * 3) % 32) / 32) * 0.24; c.array[i * k] = 88 * v; c.array[i * k + 1] = 100 * v; c.array[i * k + 2] = 134 * v; } }      // (the app: old country tiles, brown with age as the satellite sees them; the Collector's office keeps its red roof)
    if (Math.hypot(cx + 346, cz + 392) < T + 20) { const p = g.attributes.position.array, nr = g.attributes.normal.array, k = K / 32767; let any = false; for (let i = 0; i < p.length; i += 4) { const q = p[i + 1] * k > 0.03 && shifted(p[i] * k + cx, p[i + 2] * k + cz); if (!q) continue; any = true; p[i] = (q[0] - cx) / k; p[i + 2] = (q[1] - cz) / k; const c = Math.cos(q[2]), s = Math.sin(q[2]), a = nr[i], b2 = nr[i + 2]; nr[i] = a * c + b2 * s; nr[i + 2] = b2 * c - a * s; } if (any) { g.boundingSphere.radius += 12 / K; g.boundingBox.expandByScalar(12 / K); } }
    const o = new THREE.Mesh(g, mat); o.scale.setScalar(K); o.position.set(cx, 0, cz); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); group.add(o); tiles.push({ o, x: cx, z: cz, det: m.det });
  }
  // the few very large pieces and the lane paint, in plain metres
  const flat = cityMaterial(); flat.positionNode = null; const wg = geoOf(b, man.wide), wm = wg.attributes.mat.array, wi = wg.index.array, wp3 = wg.attributes.position.array, ps = wg.attributes.position.itemSize; let k = 0; for (let i = 0; i < wi.length; i += 3) if (wm[wi[i] * 4] !== 8 && !(METRO && (gone(wp3[wi[i] * ps], wp3[wi[i] * ps + 2]) || (wm[wi[i] * 4 + 3] === 220 && wp3[wi[i] * ps] < -700)))) { wi[k++] = wi[i]; wi[k++] = wi[i + 1]; wi[k++] = wi[i + 2]; } wg.setDrawRange(0, k);      // the maidan is beaten earth: the ground itself shows it
  const wide = new THREE.Mesh(wg, flat); wide.receiveShadow = wide.castShadow = true; group.add(wide);
  const pm = new THREE.MeshStandardNodeMaterial({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, transparent: true, depthWrite: false }), wear = texture(ARR, positionWorld.xz.mul(0.31)).depth(int(2)).r.mul(texture(ARR, positionWorld.xz.mul(0.043)).depth(int(1)).r); pm.colorNode = vec3(0.68, 0.66, 0.6); pm.opacityNode = smoothstep(0.13, 0.34, wear).mul(0.86); pm.roughness = 0.75; lit(pm, null, vec3(0, 1, 0)); const dec = new THREE.Mesh(geoOf(b, man.decal), pm); dec.receiveShadow = true; dec.renderOrder = 1; group.add(dec);
  // railings: thin bars drawn by the shader, so that they stay clean at any distance
  const rm = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, transparent: true, metalness: 0.5, roughness: 0.5 }), q = attribute('uv', 'vec2').mul(32767 / 256), fw = max(fwidth(q.x), 0.0005), bar = abs(fract(q.x.div(0.13)).sub(0.5)).mul(0.13), up = fwidth(q.y), hh = attribute('mat', 'vec4');
  const v = smoothstep(fw.add(0.011), float(0.011).sub(fw), bar), hz = (y) => smoothstep(up.add(0.018), float(0.018).sub(up), abs(q.y.sub(y))), far = smoothstep(0.03, 0.09, fw); rm.colorNode = sRGB2(attribute('color', 'vec4').rgb).mul(1.1); rm.opacityNode = max(mix(v, float(0.2), far), max(hz(0.07), hz(0.62))); lit(rm); const rails = new THREE.Mesh(geoOf(b, man.rails), rm); rails.receiveShadow = true; rails.castShadow = false; rails.renderOrder = 2; group.add(rails);
  scene.add(group); return { group, tiles, mat, flat, paint: pm, bars: rm };
}

// ------------------------------------------------------------------ the ground: one plane, surfaces mixed from the maps of roads and cover
// (fine: cracks in the tar, stones, dead leaves under the trees, weeds along the walls; left out on the lightest setting)
function groundMaterial(fine) {
  const m = new THREE.MeshStandardNodeMaterial({ polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 6 }), wp = positionWorld, p = wp.xz, turn = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8))), S = (l, s, q = p) => texture(ARR, q.div(s)).depth(int(l)), Nn = (l, s, q = p) => texture(ARN, q.div(s)).depth(int(l));
  const sd = roadTex.sample(mapUV(wp)).r.mul(255).sub(128).mul(6 / 127), cv = coverTex.sample(mapUV(wp)), big = S(2, 23).r.div(0.57), mid = S(1, 9.7).r.div(0.52), dirt = S(9, 4.2), stony = S(19, 3.2, turn), asph = S(11, 3.1), grass = S(15, 3.4);
  // roads run out into dust at their edges; tyres polish two tracks in every lane and oil drips between them
  const ragged = dirt.r.sub(0.42).mul(1.9).add(big.sub(1).mul(1.6)), road = smoothstep(-0.2, 0.35, sd.add(ragged.mul(0.55))), dusty = smoothstep(1.5, 0.05, sd.add(ragged)).mul(0.72), hump = (c, w) => { const d = sd.sub(c).div(w); return exp(d.mul(d).negate()); };
  const track = hump(1.55, 0.36).add(hump(3.05, 0.36)).add(hump(4.75, 0.36)), oil = hump(2.3, 0.42).add(hump(5.6, 0.45)).mul(smoothstep(0.7, 1.2, mid)), patch = smoothstep(0.62, 0.66, big.mul(mid).mul(0.72)).mul(0.8);
  const crack = fine ? S(23, 6.3, turn).r.div(0.086) : float(1), cr = fine ? clamp(crack, 0.12, 1.12).mul(smoothstep(0.75, 1.15, big)).add(float(1).sub(smoothstep(0.75, 1.15, big))) : float(1);
  const tar = asph.rgb.div(vec3(0.076, 0.061, 0.0475)).mul(mix(vec3(0.104, 0.100, 0.094), vec3(0.150, 0.140, 0.124), clamp(mid.sub(0.45), 0, 1))).mul(track.mul(0.16).add(1)).mul(float(1).sub(oil.mul(0.3))).mul(mix(float(1), float(0.66), patch)).mul(cr);
  const earth = dirt.rgb.mul(vec3(0.62, 0.74, 0.86)), stones = stony.rgb.mul(vec3(1.75, 1.95, 2.3)), away = METRO ? smoothstep(24, -4, min(min(p.x.add(980), float(720).sub(p.x)), min(p.y.add(1020), float(860).sub(p.y)))) : float(0), soil = mix(earth, stones, smoothstep(0.6, 1.1, mid)).mul(clamp(big, 0.7, 1.15)).mul(METRO ? vec3(0.62, 0.72, 0.70) : vec3(1)), shade = float(1).sub(skyTex.sample(mapUV(wp)).r).mul(float(1).sub(cv.b));
  const lushG = METRO ? smoothstep(0.32, 0.68, cv.r) : float(0), turf = mix(soil, METRO ? grass.rgb.mul(mix(vec3(0.40, 0.48, 0.26), vec3(0.155, 0.300, 0.110), lushG)).mul(clamp(mid, 0.65, 1.25)) : grass.rgb.mul(vec3(0.72, 0.86, 0.42)), smoothstep(0.3, 0.75, cv.r.add(mid.sub(1).mul(0.6)).add(big.sub(1).mul(0.7))).mul(METRO ? 0.96 : 0.24)), wild = smoothstep(1.12, 1.32, big.add(mid.sub(1).mul(0.35))).mul(float(1).sub(cv.b)).mul(0.16); let land = mix(turf, grass.rgb.mul(vec3(0.92, 0.88, 0.5)), wild);
  if (fine) { const lf = S(21, 1.7), lk = smoothstep(0.42, 0.75, shade.mul(1.5).add(mid.sub(1).mul(0.5)).add(lf.r.sub(0.15))).mul(METRO ? float(0.55).sub(lushG.mul(0.42)) : 0.85); land = mix(land, lf.rgb.mul(vec3(1.5, 1.7, 1.5)), lk); const wd = S(22, 2.6, turn), wk = smoothstep(0.25, 0.9, cv.b.mul(float(1).sub(cv.b)).mul(4)).mul(smoothstep(0.85, 1.2, mid)).mul(smoothstep(0.0, 0.05, wd.g.sub(wd.r))); land = mix(land, wd.rgb.mul(1.35), wk.mul(0.3)); }
  // Postal Ground: bare earth trodden hard and pale by feet and bats, darker where it lies loose towards the edge, small stones, and dust running over it with the wind
  const inside = maidan(p), bare = smoothstep(-1.2, 1.2, inside.add(mid.sub(1).mul(1.6))), hard = smoothstep(2, 22, inside.add(big.sub(1).mul(16))), pack = dirt.rgb.div(vec3(0.21, 0.155, 0.105)).clamp(0.45, 1.5); { const trod = mix(vec3(0.185, 0.130, 0.086), vec3(0.305, 0.232, 0.165), hard.mul(clamp(mid.mul(0.8), 0.45, 1))).mul(mix(pack, vec3(1), hard.mul(0.42).add(0.12))), grit = mix(trod, stones.mul(0.92), smoothstep(1.02, 1.35, mid.add(big.sub(1).mul(0.4))).mul(0.55)), a = p.sub(vec2(...BLOW).mul(WIND.t.mul(2.6))), veil = smoothstep(0.50, 0.86, S(1, 11, vec2(a.x.mul(BLOW[0]).add(a.y.mul(BLOW[1])).mul(0.34), a.y.mul(BLOW[0]).sub(a.x.mul(BLOW[1])))).r).mul(S(1, 3.1, a.mul(vec2(0.6, 1))).r.mul(1.4)).mul(WIND.gust).mul(WIND.on).mul(0.55); land = mix(land, mix(grit, vec3(0.43, 0.335, 0.235), fine ? veil : float(0)), bare); }
  const conc = S(5, 3.1).rgb.div(0.455).mul(vec3(0.42, 0.385, 0.33)).mul(clamp(big, 0.6, 1.15)).mul(clamp(mid, 0.55, 1.1)), paved = smoothstep(0.35, 0.75, cv.g.add(mid.sub(1).mul(0.35))), ground = mix(land, conc, paved.mul(0.9)), out = METRO ? cv.a : smoothstep(820, 1000, length(p.sub(vec2(-147, -146)))), field = mix(ground, mix(soil, grass.rgb.mul(vec3(0.95, 0.85, 0.5)), 0.4), out.mul(0.8));
  
  // the whole town (app only): fields take the colour the satellite saw, with their crop in rows; past the end of the window everything does
  let over = field, isRoad = road.mul(float(1).sub(out)), end = float(0); if (METRO) {
    const [a, b, c, d] = WIN.ext, u = vec2(p.x.sub(a).div(b - a), p.y.sub(c).div(d - c)), q = vec2(p.x.add(7168).div(16384), p.y.add(8192).div(16384)), inn = smoothstep(0, 0.004, min(min(u.x, u.y), min(float(1).sub(u.x), float(1).sub(u.y)))), seen = mix(outTex.sample(q).rgb, farTex.sample(u).rgb, inn), all = seen.mul(seen).mul(0.5).mul(vec3(0.80, 0.80, 0.62)); end = beyond(wp);
    const plot = floor(p.div(vec2(118, 84)).add(vec2(floor(p.y.div(84)).mul(0.37), 0))), h = fract(plot.x.mul(0.61803).add(plot.y.mul(0.75488)).add(0.013)), an = floor(h.mul(8)).mul(PI / 8), rowU = p.x.mul(cos(an)).add(p.y.mul(sin(an))).div(1.3), wide = fwidth(rowU), row = abs(fract(rowU).sub(0.5)).mul(2), lush = smoothstep(0.02, 0.10, all.g.sub(all.r.mul(0.82))), stalk = smoothstep(0.62, 0.86, row.add(dirt.r.sub(0.4).mul(0.9))).mul(smoothstep(0.6, 0.2, wide)).mul(lush.mul(0.6).add(0.3));
    const tilth = mix(all.mul(dirt.r.div(0.42).clamp(0.4, 1.5)).mul(row.mul(-0.16).add(1.08)), mix(vec3(0.20, 0.155, 0.075), vec3(0.062, 0.098, 0.030), lush).mul(mid.clamp(0.6, 1.2)), stalk); over = mix(ground, tilth, out.mul(0.92)); isRoad = road; over = mix(over, all, end);
  }
  // cement concrete, pale and dusty, where the satellite sees a bright road and in six of ten lanes (full paving under a road means that; the old centre keeps its tar)
  let deck = mix(METRO ? tar.mul(vec3(1.72, 1.62, 1.44)) : tar, soil.mul(0.86), dusty); if (METRO) { const slab = conc.mul(vec3(0.80, 0.72, 0.62)).mul(track.mul(-0.10).add(1)).mul(float(1).sub(oil.mul(0.22))).mul(cr.mul(0.5).add(0.5)); deck = mix(deck, mix(slab, soil.mul(0.95), dusty.mul(0.8)), smoothstep(0.78, 0.93, cv.g).mul(away)); }
  const col = mix(over, deck, METRO ? isRoad.mul(float(1).sub(end)) : isRoad), pud = smoothstep(0.86, 0.74, big.mul(0.55).add(mid.mul(0.35)).add(dirt.r.mul(0.25))).mul(U.wet), damp = U.wet.mul(0.42);
  m.colorNode = col.mul(float(1).sub(damp)).mul(float(1).sub(pud.mul(0.35))).mul(mix(float(1), float(0.72), cv.b.mul(cv.b)));
  const na = fine ? mix(Nn(11, 3.1), Nn(23, 6.3, turn), 0.45) : Nn(11, 3.1), nd = fine ? mix(Nn(9, 4.2), Nn(19, 3.2, turn), 0.55) : Nn(9, 4.2), nn = mix(nd.rg, na.rg, isRoad).mul(2).sub(1).mul(float(1).sub(pud)).mul(mix(float(1.25), float(0.8).sub(track.mul(0.3)), isRoad)); m.normalNode = toView(normalize(vec3(nn.x, 1, nn.y)));
  m.roughnessNode = mix(mix(mix(nd.b, na.b.mul(0.84).sub(track.mul(0.16)).sub(oil.mul(0.14)).add(dusty.mul(0.2)), isRoad), float(0.34), damp.mul(1.6).mul(isRoad.mul(0.6).add(0.4))), float(0.03), pud).clamp(0.03, 1); m.metalness = 0; lit(m, null, vec3(0, 1, 0), false, true); m.aoNode = m.aoNode.mul(mix(float(1), float(0.6), cv.b.mul(cv.b))); return m;
}
function buildGround(scene, skin) {
  if (METRO) return wideGround(scene, skin);
  // (in tiles of 25 m where one walks: on one sheet 5 km wide the depth is too coarse close to the camera, and the ground stood in front of tyres and shoes)
  const g = new THREE.PlaneGeometry(2, 2, 60, 60).rotateX(-PI / 2); { const P = g.attributes.position, far = (t) => { const a = Math.abs(t) * 30; return Math.sign(t) * (a <= 24 ? a * 25 : 600 + (a - 24) / 6 * (0.2 + 0.8 * ((a - 24) / 6) ** 2) * 2000); }; for (let i = 0; i < P.count; i++) P.setXYZ(i, far(P.getX(i)), 0, far(P.getZ(i))); g.computeBoundingSphere(); }
  g.translate(-147, 0.02, -146); const m = skin(groundMaterial, (k) => { o.material = k; });
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.name = 'ground'; o.renderOrder = 0; scene.add(o);
  // the low hills around Yavatmal
  const noise = (t) => Math.sin(t * 3.1) * 0.5 + Math.sin(t * 7.7 + 1.3) * 0.3 + Math.sin(t * 17.3 + 4.1) * 0.2, H = 220, pos = [], idx = [], cl = [];
  for (let ring = 0; ring < 2; ring++) { const o0 = pos.length / 3; for (let k = 0; k <= H; k++) { const a = k / H * 6.28319, r0 = 1250 + ring * 520 + noise(a * 2 + ring) * 120; for (let j = 0; j < 7; j++) { const t = j / 6, r = r0 + t * 420, h = (30 + ring * 46) * Math.max(0.16, 0.62 + noise(a * (1.6 + ring) + ring * 2) * 0.6) * Math.sin(t * Math.PI * 0.62) + noise(a * 40 + t * 9) * 2.2 * t; pos.push(-147 + Math.sin(a) * r, j ? h : -4, -146 + Math.cos(a) * r); const q = 0.5 + 0.5 * noise(a * 23 + t * 11 + ring); cl.push(0.11 + q * 0.07, 0.105 + q * 0.035, 0.045 + q * 0.012); if (k < H && j < 6) { const v = o0 + k * 7 + j; idx.push(v, v + 7, v + 1, v + 7, v + 8, v + 1); } } } }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); hg.setIndex(idx); hg.computeVertexNormals(); const hm = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); const hills = new THREE.Mesh(hg, hm); hills.frustumCulled = false; scene.add(hills);
  return o;
}

// ------------------------------------------------------------------ signs, poles and wires: they can be knocked down, so they are plain triangle soups (see showcase/breakables.js)
// one soup for the whole town, drawn in pieces: the pieces share its data (what is knocked down changes in all of them), and those out of sight cost nothing
// (the app: a sheet that travels with the player, in tiles of 25 m close by; the hills on the horizon are drawn by metro.js)
function wideGround(scene, skin) {
  const g = new THREE.PlaneGeometry(2, 2, 72, 72).rotateX(-PI / 2), P = g.attributes.position, far = (t) => { const a = Math.abs(t) * 36; return Math.sign(t) * (a <= 24 ? a * 25 : 600 + ((a - 24) / 12) ** 1.7 * 2900); }; for (let i = 0; i < P.count; i++) P.setXYZ(i, far(P.getX(i)), 0, far(P.getZ(i))); g.computeBoundingSphere(); g.translate(0, 0.02, 0); let o; const m = skin(groundMaterial, (k) => { o.material = k; });
  o = new THREE.Mesh(g, m); o.receiveShadow = true; o.name = 'ground'; o.renderOrder = 0; o.frustumCulled = false; scene.add(o); return o;
}
function pieces(scene, o, step) {
  const g = o.geometry, p = g.attributes.position.array, n = g.attributes.position.count; o.visible = false;
  for (let s = 0; s < n; s += step) {
    const e = Math.min(n, s + step), q = new THREE.BufferGeometry(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); for (let i = s; i < e; i++) for (let k = 0; k < 3; k++) { const v = p[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    q.setDrawRange(s, e - s); q.boundingSphere = new THREE.Sphere(new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 1);
    const m = new THREE.Mesh(q, o.material); m.castShadow = o.castShadow; m.receiveShadow = true; m.name = o.name; m.matrixAutoUpdate = false; scene.add(m);
  }
}
function buildBreakables(scene, b, man, signs) {
  const out = [];
  ['signs_game', 'signs_shop'].forEach((nm, w) => {
    const S = man[nm], n = S.n, c0 = new Float32Array(b, S.pos, n / 36 * 3), rel = undelta(new Int16Array(b, S.rel, n * 3), 3), N8 = undelta(new Int8Array(b, S.nrm, n * 4), 4), U16 = undelta(new Uint16Array(b, S.uv, n * 2), 2), p = new Float32Array(n * 3), nr = new Float32Array(n * 3), u = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const q = Math.floor(i / 36) * 3; for (let k = 0; k < 3; k++) { p[i * 3 + k] = c0[q + k] + rel[i * 3 + k] / 1000; nr[i * 3 + k] = N8[i * 4 + k] / 127; } u[i * 2] = U16[i * 2] === 65535 ? -1 : U16[i * 2] / 65000; u[i * 2 + 1] = U16[i * 2 + 1] / 65000; const q3 = shifted(p[i * 3], p[i * 3 + 2]); if (q3) { const c = Math.cos(q3[2]), s = Math.sin(q3[2]), a = nr[i * 3], d = nr[i * 3 + 2]; p[i * 3] = q3[0]; p[i * 3 + 2] = q3[1]; nr[i * 3] = a * c + d * s; nr[i * 3 + 2] = d * c - a * s; } if (METRO && gone(p[i * 3], p[i * 3 + 2])) p[i * 3 + 1] = -90; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-147, 0, -146), 1400);
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.66 }), face = step(-0.5, uv().x), T = texture(signs[w], uv()), dirt = texture(ARR, vec2(positionWorld.x.add(positionWorld.z), positionWorld.y).mul(0.21)).depth(int(1)).r.div(0.53), k = varying(float(0), 'vS'); m.positionNode = Fn(() => { const v = positionLocal.toVar(), r = ruinAt(v); k.assign(r); return vec3(v.x, sink(v.y, r, v), v.z); })();
    m.colorNode = mix(mix(vec3(0.045), T.rgb.mul(clamp(dirt, 0.62, 1.08)), face), vec3(0.03), k.mul(0.85)); m.emissiveNode = T.rgb.mul(face).mul(U.night).mul(U.mains).mul(1.35).mul(float(1).sub(k)); lit(m); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = false; o.name = nm; scene.add(o);
    (out.boards ||= []).push(m); for (const [x0, z0, y, y1, wd, s, e] of S.list) { const [x, z] = shifted(x0, z0) || [x0, z0]; if (METRO && gone(x, z)) continue; const tris = []; for (let t = s; t < e; t += 3) tris.push(t); out.push({ kind: 'sign', x, z, y, y1, w: wd, parts: [{ mesh: o, tris }] }); }
  });
  // poles from three modelled patterns, wires strung between them
  const S = man.poleT, n = S.n, P = new Float32Array(b, S.pos, n * 3), N8 = new Int8Array(b, S.nrm, n * 4), C = new Uint8Array(b, S.col, n * 4), Mt = new Uint8Array(b, S.mat, n * 4), len = man.poles.reduce((a, q) => a + S.r[q[4]][1] - S.r[q[4]][0], 0), W = [[-0.68, 7.92, 0.5], [0.68, 7.92, 0.58], [0.42, 7.33, 0.66], [-0.42, 7.33, 0.55], [0.05, 6.3, 0.9], [-0.1, 5.95, 1.05]], SEG = 7, per = SEG * 3 * 6, tot = len + man.spans.length * W.length * per;
  const p = new Float32Array(tot * 3), nr = new Float32Array(tot * 3), c = new Float32Array(tot * 3), u = new Float32Array(tot * 2); let v = 0; const lin = (x) => ((x / 255 + 0.055) / 1.055) ** 2.4, poles = [], add = (x, y, z, a, b2, d, r, gg, bb, e, wire = 0) => { p.set([x, y, z], v * 3); nr.set([a, b2, d], v * 3); c.set([r, gg, bb], v * 3); u[v * 2] = e; u[v * 2 + 1] = wire; v++; };
  for (const [x, z, side, th, k] of man.poles) { const s0 = v, a = th + (side < 0 ? PI : 0), cs = Math.cos(a), sn = Math.sin(a); for (let i = S.r[k][0]; i < S.r[k][1]; i++) { const X = P[i * 3], Y = P[i * 3 + 1], Z = P[i * 3 + 2], a2 = N8[i * 4] / 127, d = N8[i * 4 + 2] / 127; add(x + X * cs + Z * sn, Y, z - X * sn + Z * cs, a2 * cs + d * sn, N8[i * 4 + 1] / 127, d * cs - a2 * sn, lin(C[i * 4]), lin(C[i * 4 + 1]), lin(C[i * 4 + 2]), Mt[i * 4 + 3] > 0 ? -5 : 0); } poles.push([s0, v]); }
  const spans = man.spans.map(([ia, ib]) => { const s0 = v, A = man.poles[ia], B = man.poles[ib]; for (const [off, y, sag] of W) { const at = (t) => [(A[0] + Math.cos(A[3]) * off) * (1 - t) + (B[0] + Math.cos(B[3]) * off) * t, y - 2 * sag * t * (1 - t) * 1.6, (A[1] - Math.sin(A[3]) * off) * (1 - t) + (B[1] - Math.sin(B[3]) * off) * t], r = y > 6.5 ? 0.012 : 0.024; for (let k = 0; k < SEG; k++) { const a = at(k / SEG), q = at((k + 1) / SEG), dx = q[0] - a[0], dz = q[2] - a[2], L = Math.hypot(dx, dz) || 1, ux = -dz / L, uz = dx / L; for (let j = 0; j < 3; j++) { const f = (w2) => { const an = w2 / 3 * 6.283; return [ux * Math.cos(an), Math.sin(an), uz * Math.cos(an)]; }, n0 = f(j), n1 = f(j + 1), pt = (o, m2) => [o[0] + m2[0] * r, o[1] + m2[1] * r, o[2] + m2[2] * r, ...m2, 0.012, 0.011, 0.01, 0, 1]; for (const [o, m2] of [[a, n0], [q, n0], [q, n1], [a, n0], [q, n1], [a, n1]]) add(...pt(o, m2)); } } } return { a: ia, b: ib, s: s0, e: v }; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-147, 0, -146), 1400);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide }), vc = attribute('color', 'vec3'), lamp = step(uv().x, -1); m.positionNode = positionLocal.add(attribute('normal', 'vec3').mul(uv().y).mul(max(distance(positionLocal, cameraPosition).mul(0.0011).sub(0.012), 0))); if (METRO) m.castShadowPositionNode = positionLocal; m.colorNode = vc.mul(mix(float(0.72), float(1.05), texture(ARR, vec2(positionWorld.x.add(positionWorld.z).mul(0.8), positionWorld.y.mul(0.3))).depth(int(2)).r.div(0.6))); m.emissiveNode = vec3(1, 0.74, 0.42).mul(lamp).mul(U.night).mul(U.mains).mul(14); lit(m); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.name = 'poles'; scene.add(o); pieces(scene, o, 30000);
  out.poles = m; const T = ([s, e]) => { const a = []; for (let t = s; t < e; t += 3) a.push(t); return a; }; man.poles.forEach((q, i) => out.push({ kind: 'pole', x: q[0], z: q[1], y: 0, parts: [{ mesh: o, tris: T(poles[i]) }], wires: spans.map((s, k) => [s, k]).filter(([s]) => s.a === i || s.b === i).map(([s, k]) => ({ mesh: o, tris: T([s.s, s.e]), span: k })) }));
  return out;
}

// water tanks and dish aerials on the terraces, drawn only near enough to be seen
function buildRoofs(scene, man) {
  const prof = [[0, 0], [0.56, 0], [0.58, 0.06], [0.56, 0.34], [0.6, 0.38], [0.56, 0.42], [0.56, 0.72], [0.6, 0.76], [0.56, 0.8], [0.55, 1.04], [0.42, 1.2], [0.2, 1.27], [0.2, 1.36], [0, 1.37]].map(([r, y]) => new THREE.Vector2(r, y)), tank = new THREE.LatheGeometry(prof, 10), mat = lit(new THREE.MeshStandardNodeMaterial({ roughness: 0.5 })), cols = [0x17181a, 0xd9d6cc, 0x2a5f8f].map((c) => new THREE.Color(c));
  const dish = new THREE.LatheGeometry([[0, 0], [0.16, 0.02], [0.3, 0.075], [0.42, 0.15]].map(([r, y]) => new THREE.Vector2(r, y)), 12).rotateX(PI / 2 - 0.62).translate(0, 0.62, 0), dm = lit(new THREE.MeshStandardNodeMaterial({ color: 0x9b9a95, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide }));
  const CAP = 1400, A = new THREE.InstancedMesh(tank, mat, CAP), D = new THREE.InstancedMesh(dish, dm, 500), d = new THREE.Object3D(); for (const im of [A, D]) { im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; scene.add(im); } for (let i = 0; i < CAP; i++) A.setColorAt(i, cols[0]); let lx = 1e9, lz = 1e9, seen = 0;
  return (x, z, R) => { if (Math.hypot(x - lx, z - lz) < 20 && seen === ruins.n) return; lx = x; lz = z; seen = ruins.n; let n = 0; for (const t of man.tanks) { if (n >= CAP) break; if ((t[0] - x) ** 2 + (t[2] - z) ** 2 > R * R || ruins.at(t[0], t[2])) continue; d.position.set(t[0], t[1], t[2]); d.rotation.set(0, t[3], 0); d.scale.setScalar(t[4] * 0.92); d.updateMatrix(); A.setMatrixAt(n, d.matrix); A.setColorAt(n++, cols[t[5]]); } A.count = n; A.instanceMatrix.needsUpdate = A.instanceColor.needsUpdate = true; n = 0; for (const t of man.dishes) { if (n >= 500) break; if ((t[0] - x) ** 2 + (t[2] - z) ** 2 > R * R * 0.25 || ruins.at(t[0], t[2])) continue; d.position.set(t[0], t[1], t[2]); d.rotation.set(0, t[3], 0); d.scale.setScalar(t[4]); d.updateMatrix(); D.setMatrixAt(n++, d.matrix); } D.count = n; D.instanceMatrix.needsUpdate = true; };
}

// where light falls at night, seen from above: LED heads over the road, tube lights in front of open shops
function paintLamps(man, b) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), k = N / LM.size; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter';
  const spot = (x, z, r, col, a) => { const u = (x - LM.x0) * k, v = (z - LM.z0) * k, q = g.createRadialGradient(u, v, 0, u, v, r * k); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.35, `rgba(${col},${a * 0.62})`); q.addColorStop(0.7, `rgba(${col},${a * 0.2})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(u - r * k, v - r * k, 2 * r * k, 2 * r * k); };
  if (!METRO) for (const [x, z, side, th] of man.poles) { const a = th + (side < 0 ? PI : 0); spot(x - 1.65 * Math.cos(a), z + 1.65 * Math.sin(a), 21, '255,196,120', 0.85); }
  const B = man.bays, a0 = new Int16Array(b, B.a0, B.n * 4), a1 = new Uint8Array(b, B.a1, B.n * 4), T = man.tile;      // (deltas already undone by the facades)
  if (!METRO) for (const [tx, tz, s, n] of B.tiles) for (let i = s; i < s + n; i++) { const p = a1[i * 4 + 2]; if (p < 18 || p > 26) continue; const yaw = a0[i * 4 + 3] / 32767 * PI; spot(a0[i * 4] / 200 + (tx + 0.5) * T + Math.sin(yaw) * 1.6, a0[i * 4 + 2] / 200 + (tz + 0.5) * T + Math.cos(yaw) * 1.6, 6.5, i % 3 ? '255,206,150' : '215,232,255', 0.42); }
  // the lights of the festival, of the stalls and the masts on Azad Maidan, the akhada, the modeller's yard, the school gate
  const at = (f, x, z, r, col, q) => spot(...f.at(x, z), r, col, q), W1 = '255,190,112', W2 = '255,214,160', CO = '205,226,255';
  for (const [z, r, q] of [[-3, 8, 1], [0.5, 9, 1], [4.5, 8, 0.9], [9, 12, 0.7], [15, 11, 0.45]]) at(PD, 0, z, r, W1, q); at(PD, -4, 6.5, 7, '255,120,150', 0.5); at(PD, 4, 6.5, 7, '140,170,255', 0.5);
  at(AZ, 4, 31.5, 7, W2, 0.95); at(AZ, 4, 35, 9, W1, 0.85); at(AZ, -0.6, 33, 6, W1, 0.7); at(AZ, 0, 1, 14, W1, 0.75); for (const x of [-30, 30]) for (const z of [-23, 23]) at(AZ, x, z, 25, CO, 0.6); at(AK, 0, 0, 9, W2, 0.8); at(WK, 0, -0.5, 8, W2, 0.85); at(SC, 43, -1.5, 9, W2, 0.7); at(SC, 7, -7, 14, CO, 0.4);
  if (METRO) return c; const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; lampTex.value = t;
}

export async function buildWorld(scene, progress = () => {}, fine = true) {
  // the big surfaces come in two finishes; the light one is for phones that need the time
  const swaps = [], skin = (make, put) => { const k = {}, get = (f) => k[f] || (k[f] = make(f)); swaps.push((f) => put(get(f))); return get(fine); };
  const [{ signs }, b, man, kb, km] = await Promise.all([loadTextures((v) => progress(v * 0.5)), bin(asset('world/city.bin.gz')).then((v) => (progress(0.3), v)), json(asset('world/city.json')), bin(asset('models/kit.bin')), json(asset('models/kit.json'))]);
  const facades = buildFacades(scene, b, man, kb, km, skin), stat = buildStatic(scene, b, man), ground = buildGround(scene, skin), breakables = buildBreakables(scene, b, man, signs), roofs = buildRoofs(scene, man), lamps = paintLamps(man, b); progress(0.2);
  return { man, b, lamps, facades, stat, ground, breakables, bush: man.bush, finish(f) { if (f !== fine) { fine = f; for (const s of swaps) s(f); } },
    // once per frame: which bays are modelled panels, which far details are left out
    update(x, z, { R = 70, detail = 330, view = 1500 } = {}) { facades.update(x, z, R); roofs(x, z, Math.min(detail, 300)); for (const t of stat.tiles) t.o.visible = Math.hypot(t.x - x, t.z - z) < (t.det ? detail : view) + 90; for (const t of facades.tiles) t.m.visible = Math.hypot(t.x - x, t.z - z) < view + 90; } };
}
