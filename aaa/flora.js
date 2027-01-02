// Trees and bushes from scanned foliage (blender/trees.py): leaf sprays near, lighter meshes further off, 24-view impostors beyond.
import { THREE, U, TOUCH, RICH, asset, bin, json, unpackMesh, texRaw, tex2D, texArray, big, pixels, lit, toView, bakedSun, townAO, ruinAt, METRO, felled } from './core.js';
import { Fn, vec2, vec3, vec4, float, attribute, texture, uv, varying, mix, smoothstep, clamp, max, min, abs, dot, pow, sin, cos, fract, floor, normalize, length, step, mod, atan, asin, cross, round, time, int,
  positionLocal, normalLocal, positionWorld, normalWorld, cameraPosition, uniformArray, faceDirection, fwidth, distance, screenCoordinate, specularF90 } from 'three/tsl';
import { MAP } from '../src/mapdata.js';

const SP = ['neem', 'rain', 'peepal', 'banyan', 'bush', 'palm'], PI = Math.PI;
export async function buildFlora(scene, bush, progress = () => {}) {
  const [b, man, LA, LN, IA, IN, bark] = await Promise.all([bin(asset('models/trees.bin')), json(asset('models/trees.json')), texRaw(asset('tex/leaf_a.webp'), { srgb: true, aniso: 4 }), texRaw(asset('tex/leaf_n.webp'), { aniso: 1, ...(RICH ? {} : { w: 768, h: 1152 }) }), texRaw(asset('tex/imp_a.webp'), { srgb: true, aniso: 2, ...(RICH ? {} : { w: 640, h: 1440 }) }), texRaw(asset('tex/imp_n.webp'), { aniso: 1, ...(RICH ? {} : { w: 640, h: 1440 }) }),
    big('tex/bark').then((hd) => (hd ? (hd.wrapS = hd.wrapT = THREE.RepeatWrapping, hd.anisotropy = 4, hd) : pixels(asset('tex/bark.webp'), 512, 512 * 12).then((d) => { const t = new THREE.DataArrayTexture(new Uint8Array(d.data.buffer), 512, 512, 12); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; })))]); progress(0.7);
  // ---- where they stand: every tree of the map, with the scan that suits its kind
  let sd = 4711; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; }, trees = [];
  const ROAD = new Set(METRO ? [788,815,823,833,1153,1266,1374,1393,1454,1534,1610,1653,1751,1863,1907,1975,1998,2033,2049,2087,2104,2147,2192,2195,2206,2312,2338,2342,2352,2421,2424,2447,2461,2479,2509,2515,2543,2652,2666,2685,2737,2775,2863,2907,3080,3230] : []); let nr = -1;      // (in the app the side streets are driven on: these trees stood in the middle of one)
  for (const [x, z, t, sc] of MAP.trees) {
    const r = rnd(), sp = t === 0 ? (r < 0.78 ? 0 : 2) : t === 1 ? 2 : t === 2 ? (r < 0.75 ? 3 : 2) : t === 3 ? 5 : (r < 0.7 ? 4 : 0), s = sc * (sp === 4 ? 1.1 + rnd() * 0.7 : sp === 0 && t === 4 ? 0.42 + rnd() * 0.15 : 0.86 + rnd() * 0.26);
    trees.push({ x, y: 0, z, sp, s, hs: 0.92 + rnd() * 0.18, yaw: rnd() * 6.283, seed: rnd(), t, hidden: false, solid: t !== 4 }); if (ROAD.has(++nr) || felled(x, z)) trees.pop();
  }
  // the hedge on the divider is clipped: waist-high and no wider than its kerb, one plant after the other along the road
  const onRoad = (x, z) => { const R = MAP.route; let b = 1e9, th = 0; for (let i = 0; i < MAP.n; i++) { const q = (x - R[i * 3]) ** 2 + (z - R[i * 3 + 1]) ** 2; if (q < b) { b = q; th = R[i * 3 + 2]; } } return b < 9 ? th : null; };
  const I = man.info; for (const [x, y, z, w, h] of bush) { const th = onRoad(x, z);
    if (th !== null) { const n = Math.max(1, Math.round(w / 0.95)); for (let k = 0; k < n; k++) { const o = ((k + 0.5) / n - 0.5) * w + (rnd() - 0.5) * 0.2, s = 0.62 + rnd() * 0.16; trees.push({ x: x + Math.sin(th) * o + (rnd() - 0.5) * 0.12, y: y - 0.05, z: z + Math.cos(th) * o + (rnd() - 0.5) * 0.12, sp: 4, s, hs: (0.86 + rnd() * 0.24) / (2.2 * s), yaw: rnd() * 6.283, seed: rnd(), t: 5, hidden: false, solid: false }); } continue; }
    const s = Math.max(0.35, w / 1.7), n = Math.max(1, Math.round(w / 2.4)); for (let k = 0; k < Math.min(n, 4); k++) trees.push({ x: x + (n > 1 ? (rnd() - 0.5) * w * 0.7 : 0), y: y - 0.05, z: z + (n > 1 ? (rnd() - 0.5) * w * 0.7 : 0), sp: 4, s: Math.min(s, 1.5) / Math.sqrt(Math.min(n, 4)) * 1.2, hs: Math.max(0.5, Math.min(1.6, h / 2.0 / Math.max(0.35, Math.min(s, 1.5)))), yaw: rnd() * 6.283, seed: rnd(), t: 5, hidden: false, solid: false }); }

  // ---- materials (solo: for a felled tree, drawn as a plain mesh)
  const t0 = attribute('t0', 'vec4'), t1 = attribute('t1', 'vec4');
  const place = (sway, flutter, solo) => Fn(() => {
    const p = positionLocal.toVar(), n = normalLocal.toVar(); if (solo) return p.add(vec3(sin(time.mul(2).add(p.y)).mul(sway).mul(0.02), 0, 0));
    p.y.mulAssign(t1.z); const c = cos(t1.x), s = sin(t1.x), q = vec3(p.x.mul(c).add(p.z.mul(s)), p.y, p.z.mul(c).sub(p.x.mul(s))).mul(t0.w).toVar(); normalLocal.assign(vec3(n.x.mul(c).add(n.z.mul(s)), n.y, n.z.mul(c).sub(n.x.mul(s))));
    const gust = sin(time.mul(0.7).add(t0.x.mul(0.05)).add(t0.z.mul(0.04))).mul(0.5).add(0.6).mul(U.rain.mul(1.6).add(1)), a = sin(time.mul(1.35).add(t1.y.mul(20)).add(q.y.mul(0.25))).mul(gust).mul(sway).mul(0.13), f = sin(time.mul(4.6).add(q.x.mul(2.1)).add(q.z.mul(1.7)).add(t1.y.mul(40))).mul(flutter).mul(gust).mul(0.035);
    // branches give way to whoever walks through, and spring back behind them
    const w = q.add(vec3(a.add(f), f.mul(0.8), a.mul(0.55).sub(f))).add(t0.xyz).toVar(); for (const P of [U.brush, U.wake]) { const d = w.xz.sub(P.xz), r = length(d), k = smoothstep(P.w.mul(0.62).add(0.34), 0.05, r).mul(smoothstep(0.02, 0.5, w.y.sub(P.y))).mul(smoothstep(2.3, 1.5, w.y.sub(P.y))).mul(min(P.w, 1)); w.addAssign(vec3(d.x.div(r.max(0.06)), -0.35, d.y.div(r.max(0.06))).mul(k.mul(0.42))); }
    return w;
  })();
  // the standard surface turns into a mirror at a flat angle; a crown of small leaves that shade each other never does: against the sun whole trees burnt out to white
  const dull = (m) => {
    const spec = m.setupSpecular, model = m.setupLightingModel; m.setupSpecular = function () { spec.call(this); specularF90.assign(0.12); };
    m.setupLightingModel = function (b) { const L = model.call(this, b), direct = L.direct; L.direct = function (i, b_) { direct.call(this, i, b_); i.reflectedLight.directSpecular.mulAssign(0.14); }; return L; };
  };
  const leafMat = (solo) => {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, alphaTest: 0.36, roughness: 0.8 }), c = attribute('tcol', 'vec4'), T = texture(LA, uv()).bias(-0.7), N = texture(LN, uv()).bias(-0.7); m.positionNode = place(c.y, c.y, solo);
    const seed = solo ? float(0.4) : t1.y, tint = mix(vec3(0.60, 0.80, 0.62), vec3(0.95, 0.92, 0.72), fract(c.z.mul(1.7).add(seed.mul(5)))), alb = T.rgb.mul(tint).mul(mix(float(0.26), float(1.12), c.x.mul(c.x))); m.colorNode = alb;
    m.opacityNode = clamp(T.a.sub(0.36).div(max(fwidth(T.a), 0.08)).add(0.5), 0, 1).mul(step(0.1, T.a)); m.alphaTest = 0.5;
    // foliage right in front of the lens, or between it and the player, dissolves (not in the shadow pass, whose camera is far away)
    { const C = cameraPosition, E = U.eye.xyz.sub(C), L = length(E), k = clamp(dot(positionWorld.sub(C), E).div(max(L.mul(L), 0.01)), 0, 0.94), off = distance(positionWorld, C.add(E.mul(k))), on = U.eye.w.mul(step(L, 40)), f = varying(min(smoothstep(1.0, 3.4, distance(positionWorld, C)), mix(float(1), smoothstep(0.55, 1.5, off), on)), 'vNear'), h = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189)); m.opacityNode = m.opacityNode.mul(step(h, f.mul(1.02))); }
    const nn = N.rgb.mul(2).sub(1), nw = normalize(normalWorld.mul(faceDirection).add(vec3(nn.x.mul(0.8), nn.y.mul(0.65), nn.x.mul(-0.55)))); m.normalNode = toView(nw);
    // leaves let the sun through: they glow when it stands behind them
    const v = normalize(positionWorld.sub(cameraPosition)), back = pow(max(dot(v, U.sunDir), 0), 3).mul(0.95).add(max(dot(nw, U.sunDir).negate(), 0).mul(0.3)); m.emissiveNode = T.rgb.mul(vec3(1.25, 1.25, 0.5)).mul(U.sunColor).mul(back).mul(c.x.mul(c.x)).mul(bakedSun(positionWorld.add(U.sunDir.mul(3)))).mul(0.55);
    dull(m);
    return lit(m, c.x.mul(0.8).add(0.2), vec3(0, 1, 0), true);
  };
  const woodMat = (solo) => { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 }), c = attribute('tcol', 'vec4'); m.positionNode = place(c.y, float(0), solo); m.colorNode = texture(bark, uv()).depth(int(round(attribute('layer', 'float')))).rgb.mul(mix(float(0.5), float(1.15), c.x)); return lit(m, c.x, vec3(0, 1, 0), true); };
  const impMat = (cot) => {
    const m = new THREE.MeshStandardNodeMaterial({ alphaTest: 0.4, roughness: 0.8, side: THREE.DoubleSide }), sp = t1.w, fr = FR.element(int(round(sp))), pl = attribute('position', 'vec3'), vu = varying(vec2(0), 'vu'), vR = varying(vec3(0), 'vRt'), vU = varying(vec3(0), 'vUp'), vD = varying(vec3(0), 'vDr'), vH = varying(float(0), 'vHt'), vU2 = varying(vec2(0), 'vPl'), vCot = varying(float(0), 'vCo');
    m.positionNode = Fn(() => {
      const c = t0.xyz.add(vec3(0, fr.y.mul(0.5).mul(t0.w).mul(METRO ? t1.z : 1), 0)), d = normalize(cameraPosition.sub(c)).toVar(), r = normalize(cross(vec3(0, 1, 0), d)).toVar(), u = cross(d, r).toVar(), cs = cos(t1.x), sn = sin(t1.x), lx = d.x.mul(cs).sub(d.z.mul(sn)), lz = d.x.mul(sn).add(d.z.mul(cs)), a = atan(lz.negate(), lx), ai = mod(round(a.div(2 * PI).mul(8)).add(8), 8), ei = step(0.34, d.y).add(step(0.82, d.y));
      vu.assign(vec2(ai.add(0.5).add(pl.x.mul(0.985)).div(8), sp.mul(3).add(ei).add(0.5).sub(pl.y.mul(0.985)).div(18))); vR.assign(r); vU.assign(u); vD.assign(d); vH.assign(pl.y.add(0.5)); if (cot) { vU2.assign(pl.xy); vCot.assign(step(100, t1.x)); } return c.add(r.mul(pl.x).add(u.mul(pl.y).mul(METRO ? mix(t1.z, float(1), abs(d.y)) : 1)).mul(fr.x.mul(t0.w))).add(vec3(0, 0, 0));
    })();
    const T = texture(IA, vu).bias(-0.6), N = texture(IN, vu).rgb.mul(2).sub(1), nw = normalize(vR.mul(N.x).add(vU.mul(N.y)).add(vD.mul(N.z.mul(0.8))).add(vec3(0, 0.55, 0))); m.normalNode = toView(nw); const tint = mix(vec3(0.60, 0.80, 0.62), vec3(0.95, 0.92, 0.72), fract(t1.y.mul(5).add(0.3)));
    m.colorNode = T.rgb.mul(tint).mul(mix(float(0.55), float(1.05), vH));
    if (cot) { const g = vU2.mul(19).add(t1.y.mul(17)), c = floor(g), f = fract(g).sub(0.5), hh = fract(sin(dot(c, vec2(12.9898, 78.233))).mul(4375.85)), ball = step(0.84, hh).mul(smoothstep(0.40, 0.26, length(f))).mul(smoothstep(0.30, 0.5, vH)).mul(vCot); m.colorNode = mix(m.colorNode, vec3(0.80, 0.77, 0.70), ball); } m.opacityNode = clamp(T.a.mul(1.25), 0, 1); m.emissiveNode = T.rgb.mul(vec3(1.2, 1.2, 0.5)).mul(U.sunColor).mul(pow(max(dot(vD.negate(), U.sunDir), 0), 3)).mul(bakedSun(positionWorld.add(vec3(0, 2, 0)))).mul(0.4); dull(m); lit(m, null, vec3(0, 1, 0), true); return m;
  };
  const LM_ = leafMat(false), WM = woodMat(false), LS = leafMat(true), WS = woodMat(true);

  // ---- near and mid meshes per species
  const mk = (sp, part, lod, mat, cap) => {
    const g0 = unpackMesh(b, man.meshes[`${SP[sp]}_${part}${lod}`]), g = new THREE.InstancedBufferGeometry(), u = g0.attributes.uv.array;
    if (part === 'leaf') for (let i = 0; i < u.length; i += 2) u[i + 1] = (sp + 1 - u[i + 1]) / 6; else for (let i = 0; i < g0.attributes.layer.count; i++) g0.attributes.layer.array[i] += sp * 2;
    for (const k of Object.keys(g0.attributes)) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const A = [0, 1].map((i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('t' + i, a); return a; });
    g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); return { m, g, A, cap, n: 0, solo: g0 };
  };
  const B = SP.map((_, sp) => [0, 1].map((lod) => ({ leaf: mk(sp, 'leaf', lod, LM_, lod ? 260 : 60), wood: mk(sp, 'wood', lod, WM, lod ? 260 : 60) })));
  const fill = (q, t) => { if (q.n >= q.cap) return false; const i = q.n++ * 4, a = q.A[0].array, c = q.A[1].array; a[i] = t.x; a[i + 1] = t.y; a[i + 2] = t.z; a[i + 3] = t.s; c[i] = t.yaw; c[i + 1] = t.seed; c[i + 2] = t.hs; c[i + 3] = t.sp; return true; };
  const flush = (q) => { q.g.instanceCount = q.n; q.m.visible = q.n > 0; if (q.n) for (const a of q.A) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * 4); a.needsUpdate = true; } };
  // ---- impostors: one draw for all the others
  const FR = uniformArray(SP.map((s) => new THREE.Vector4(I[s].frame, I[s].h, 0, 0)), 'vec4'), ig = new THREE.InstancedBufferGeometry(); ig.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); ig.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); ig.setIndex([0, 1, 2, 0, 2, 3]);
  const imp = { g: ig, cap: METRO ? 42000 : trees.length, n: 0, A: [0, 1].map((i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array((METRO ? 42000 : trees.length) * 4), 4); a.setUsage(THREE.DynamicDrawUsage); ig.setAttribute('t' + i, a); return a; }) }; ig.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  { const m = impMat(false); imp.m = new THREE.Mesh(ig, m); imp.m.frustumCulled = false; imp.m.receiveShadow = true; imp.m.castShadow = false; scene.add(imp.m); }

  // whole town (app only): the trees lie in squares; whole squares out of reach or behind the camera are passed over, and single trees behind it are not drawn (look = { x, z, cos, keep }: where it looks, how wide, and the ring that always stays because its shadows reach into the picture)
  let lx = 1e9, lz = 1e9, la = 9, dirty = true; const base = METRO ? trees.slice() : trees, squares = new Set(), one = [base];
  function update(x, z, r0 = 34, r1 = 100, end = 1e9, look = null) {
    const A = look ? Math.atan2(look.x, look.z) : 9, turn = Math.abs(A - la); if (!dirty && Math.hypot(x - lx, z - lz) < 3 && Math.min(turn, Math.abs(turn - Math.PI * 2)) < 0.12) return; lx = x; lz = z; la = A; dirty = false; for (const s of B) for (const l of s) { l.leaf.n = l.wood.n = 0; } imp.n = 0; const near = [];
    if (METRO) { one.length = 1; for (const q of squares) { const a = q.cx - x, b = q.cz - z, d = Math.hypot(a, b); if (d > end + 185 || (look && d > 185 + look.keep && a * look.x + b * look.z < -185)) continue; one.push(q); } }
    for (const list of one) for (const t of list) { if (t.hidden) continue; const d = Math.hypot(t.x - x, t.z - z); if (look && d > look.keep && (t.x - x) * look.x + (t.z - z) * look.z < d * look.cos - 9) continue; const k = t.sp === 4 ? 0.5 : 1; if (d > end || (METRO && t.sp === 4 && d > 330)) continue; if (d < r1 * k) { near.push([d / k, t]); continue; } fill(imp, t); }
    near.sort((a, c) => a[0] - c[0]); for (const [d, t] of near) { const l = B[t.sp][d < r0 && B[t.sp][0].leaf.n < B[t.sp][0].leaf.cap ? 0 : 1]; if (fill(l.leaf, t)) fill(l.wood, t); else fill(imp, t); }
    for (const s of B) for (const l of s) { flush(l.leaf); flush(l.wood); } ig.instanceCount = imp.n; for (const a of imp.A) { if (METRO) { a.clearUpdateRanges(); a.addUpdateRange(0, imp.n * 4); } a.needsUpdate = true; }
  }
  // ---- for breakables.js: a tree is two parts that can be hidden, shown and copied out as plain meshes
  const item = (t) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.yaw), new THREE.Vector3(t.s, t.s * t.hs, t.s)), set = (i, mm) => { t.hidden = mm.elements[0] === 0; dirty = true; }, S = B[t.sp][0], ifo = I[SP[t.sp]];
    return { t, x: t.x, z: t.z, trunkR: t.sp === 5 ? 0.24 * t.s : 0.36 * t.s, h: ifo.crown[1] * t.s, crown: Math.max(ifo.half[0], ifo.half[2]) * t.s, parts: [{ im: { setMatrixAt: set, instanceMatrix: {}, geometry: S.leaf.solo, material: LS }, i: 0, m }, { im: { setMatrixAt() {}, instanceMatrix: {}, geometry: S.wood.solo, material: WS }, i: 0, m }] };
  }, items = trees.filter((t) => t.solid).map(item);
  // the trees of a square of the whole town (app only): [x, z, kind, size]
  const join = (list) => list.map(([x, z, sp, sc]) => { const t = { x, y: 0, z, sp, s: sc * (sp === 4 ? 1.2 : 1), hs: sp === 4 ? 0.92 + rnd() * 0.18 : 0.76 + rnd() * 0.12, yaw: rnd() * 6.283, seed: rnd(), t: sp === 4 ? 4 : 0, hidden: false, solid: sp !== 4 }; trees.push(t); dirty = true; return t; }), enter = (list) => { const L = join(list); let a = 0, b = 0; for (const t of L) { a += t.x; b += t.z; } L.cx = L.length ? (Math.floor(a / L.length / 256) + 0.5) * 256 : 0; L.cz = L.length ? (Math.floor(b / L.length / 256) + 0.5) * 256 : 0; squares.add(L); return L; }, leave = (list) => { squares.delete(list); const s = new Set(list); let n = 0; for (const t of trees) if (!s.has(t)) trees[n++] = t; trees.length = n; dirty = true; };
  // what a field needs of a plant (crops.js, app only)
  const forCrops = () => { const plant = mk(4, 'leaf', 1, LM_, 9000), g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, ig.attributes[k]); g.setIndex(ig.index); const A = [0, 1].map((i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(18000 * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('t' + i, a); return a; }); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); g.instanceCount = 0; const m = new THREE.Mesh(g, impMat(true)); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; scene.add(m); return { plant, cards: { g, m, A, cap: 18000, n: 0 }, place, flush }; };
  progress(0.3); return { forCrops, update, items, item, join: enter, leave, trees, B, imp, shadows(on) { for (const s of B) for (const l of s) l.leaf.m.castShadow = on; }, refresh() { dirty = true; } };
}
