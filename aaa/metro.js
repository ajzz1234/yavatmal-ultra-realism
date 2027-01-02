// The whole of Yavatmal, only inside the Android app: 40 x 38 squares of 256 m built by blender/metro_*.py from the real map. They come and go with the player. Their light
// (road edges, ground cover, shade, sky, bounced light, lamps) lies in a window of 8 x 8 squares that travels: every square has its fixed place in it, eight side by side and round again.
import { THREE, U, RICH, WIN, METRO, metro, light, skyTex, sunTex, roadTex, coverTex, lampTex, giM, farTex, outTex, lit, tex2D, bin, json, LM, TOUCH, hood } from './core.js';
import { CORE } from './ways.js';
import { createFlex } from './flex.js';
import { attribute, texture, uv, vec2, vec3, vec4, float, int, positionLocal, positionWorld, positionGeometry, modelWorldMatrix, cameraPosition, mix, smoothstep, step, max, min, abs, floor, fract, sin, cos, dot, varying, uniform, normalize, normalWorld, length, Fn, mod, time } from 'three/tsl';

export const CELL = 256, HOME = new URL('./assets/metro/', import.meta.url).href;
const { floor: fl, round, hypot, min: mn, max: mx, PI } = Math, K = 32767 / 200, key = (i, j) => i + '_' + j, SHADE = { clear: 0, sunset: 1, night: 2 }, GIK = { clear: 0, sunset: 1, dull: 2 };

// ---------------------------------------------------------------- the hand that unpacks: a worker, so that no picture waits for it
const crew = () => {
  const undo = (a, n) => { for (let i = n; i < a.length; i++) a[i] += a[i - n]; return a; };
  const half = (s, n, c) => { const m = n >> 1, d = new Uint8Array(m * m * c); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) for (let k = 0; k < c; k++) { const o = ((y * 2) * n + x * 2) * c + k; d[(y * m + x) * c + k] = (s[o] + s[o + c] + s[o + n * c] + s[o + n * c + c] + 2) >> 2; } return d; };
  const steps = (s, n, c) => { const L = [s]; while (n > 1) { s = half(s, n, c); n >>= 1; L.push(s); } return L; };
  const lay = (b, at, n, planes, c) => { const o = new Uint8Array(n * n * c); if (c === 4 && planes === 3) for (let i = 3; i < o.length; i += 4) o[i] = 255; for (let k = 0; k < planes; k++) for (let y = 0; y < n; y++) { let v = 0, p = at + (k * n + y) * n, q = y * n * c + k; for (let x = 0; x < n; x++, p++, q += c) { v = (v + b[p]) & 255; o[q] = v; } } return o; };      // rows of differences, plane after plane -> pixels
  const twice = (s, n) => { const m = n * 2, d = new Uint8Array(m * m * 4); for (let y = 0; y < m; y++) { const v = Math.min(n - 1, Math.max(0, (y - 0.5) / 2)), j = v | 0, g = v - j, j1 = Math.min(n - 1, j + 1); for (let x = 0; x < m; x++) { const u = Math.min(n - 1, Math.max(0, (x - 0.5) / 2)), i = u | 0, f = u - i, i1 = Math.min(n - 1, i + 1); for (let k = 0; k < 4; k++) d[(y * m + x) * 4 + k] = (s[(j * n + i) * 4 + k] * (1 - f) + s[(j * n + i1) * 4 + k] * f) * (1 - g) + (s[(j1 * n + i) * 4 + k] * (1 - f) + s[(j1 * n + i1) * 4 + k] * f) * g + 0.5; } } return d; };
  function lightOf(b, { shade, gi, small }) {
    const g = b[0], N = 65536; let at = 4; let road = lay(b, at, 512, 1, 1); at += 512 * 512; let cover = lay(b, at, 256, 4, 4); at += 4 * N; const sun = lay(b, at + shade * N, 256, 1, 1); at += 3 * N; const sky = lay(b, at, 128, 4, 4); at += 65536; const G = [], q = 3 * g * g; for (let k = 0; k < 4; k++) { let t = lay(b, at + (gi * 4 + k) * q, g, 3, 4); if (g < 128) t = twice(t, g); G.push(t); } at += 12 * q; const lamp = lay(b, at, 128, 3, 4);
    if (small) { road = half(road, 512, 1); cover = half(cover, 256, 4); } const ps = new Uint8Array(1024), pu = new Uint8Array(1024); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { ps[y * 32 + x] = sky[((y * 4 + 2) * 128 + x * 4 + 2) * 4]; pu[y * 32 + x] = sun[(y * 8 + 4) * 256 + x * 8 + 4]; }
    return { road: steps(road, small ? 256 : 512, 1), cover: steps(cover, small ? 128 : 256, 4), sun, sky, gi: G, lamp, ps, pu };
  }
  function cellOf(b) {
    const u = new Uint32Array(b, 0, 2), man = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, u[1]))), O = 8 + u[1]; man.base = O;
    const pk = (m) => { if (!m) return; const n = m.n; undo(new Int16Array(b, O + m.pos, n * 4), 4); undo(new Int8Array(b, O + m.nrm, n * 4), 4); undo(new Int16Array(b, O + m.uv, n * 2), 2); undo(new Uint8Array(b, O + m.col, n * 4), 4); undo(new Uint8Array(b, O + m.mat, n * 4), 4); undo(m.i32 ? new Uint32Array(b, O + m.idx, m.ni) : new Uint16Array(b, O + m.idx, m.ni), 1); };
    if (man.bays) { const n = man.bays.n; undo(new Int16Array(b, O + man.bays.a0, n * 4), 4); undo(new Uint8Array(b, O + man.bays.a1, n * 4), 4); undo(new Uint8Array(b, O + man.bays.a2, n * 4), 4); } (man.static || []).forEach(pk); pk(man.paint); pk(man.rails); pk(man.more); for (const k of ['shop', 'name']) if (man[k]) undo(new Int16Array(b, O + man[k].pos, man[k].n * 12), 3); return { man, buf: b };
  }
  return { lightOf, cellOf };
};
const inWorker = (f) => { const { lightOf, cellOf } = f(); self.onmessage = async ({ data: { id, kind, buf, o } }) => { try { const h = new Uint8Array(buf, 0, 2); if (h[0] === 31 && h[1] === 139) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); if (kind === 'l') { const r = lightOf(new Uint8Array(buf), o); self.postMessage({ id, r }, [...r.road, ...r.cover, r.sun, r.sky, ...r.gi, r.lamp, r.ps, r.pu].map((a) => a.buffer)); } else { const r = cellOf(buf); self.postMessage({ id, r }, [r.buf]); } } catch (e) { self.postMessage({ id, bad: String(e && e.message || e) }); } }; };
function hands(n) {
  const wait = new Map(); let id = 0, turn = 0, W = null; try { if (typeof DecompressionStream !== 'undefined') { const u = URL.createObjectURL(new Blob([`(${inWorker})(${crew})`], { type: 'text/javascript' })); W = Array.from({ length: n }, () => { const w = new Worker(u); w.onmessage = ({ data }) => { const q = wait.get(data.id); if (!q) return; wait.delete(data.id); clearTimeout(q[2]); data.bad ? q[1](new Error(data.bad)) : q[0](data.r); }; w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); quit('worker ' + (e.message || 'failed')); }; return w; }); } } catch (e) { W = null; }
  // a worker that breaks, or does not answer for a long time, is not waited for: from then on the squares are unpacked here
  let late = 0; function quit(why) { console.warn(why); if (W) for (const w of W) w.terminate(); W = null; ask.own = why; for (const q of [...wait.values()]) { clearTimeout(q[2]); q[1](new Error(why)); } wait.clear(); }
  let own = null; const here = () => own || (own = crew()), ask = async (kind, url, o) => { if (!W) { const b = await bin(url); return kind === 'l' ? here().lightOf(new Uint8Array(b), o) : here().cellOf(b); } const r = await fetch(url); if (!r.ok) throw new Error(`${url.slice(-18)} ${r.status}`); const buf = await r.arrayBuffer(); if (!W) return ask(kind, url, o); return new Promise((ok, no) => { const me = ++id; wait.set(me, [ok, no, setTimeout(() => { wait.delete(me); no(new Error('worker is slow')); if (++late > 2 && W) quit('worker does not answer'); }, 25000)]); W[turn++ % W.length].postMessage({ id: me, kind, buf, o }, [buf]); }); }; return ask;
}

// ---------------------------------------------------------------- the travelling window of light
function buildWindow(renderer, lamps) {
  const gl = renderer.backend.gl, small = !RICH, k = small ? 2 : 1, mk = (n, c, mips, aniso = 1) => { const t = new THREE.DataTexture(new Uint8Array(n * n * c), n, n, c === 1 ? THREE.RedFormat : THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; t.anisotropy = aniso; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; return t; };
  const road = mk(4096 / k, 1, true, 4), cover = mk(2048 / k, 4, true, 2), sun = mk(2048, 1, false), sky = mk(1024, 4, false), lamp = mk(1024, 4, false); const gi = new THREE.DataArrayTexture(new Uint8Array(1024 * 1024 * 16).fill(128), 1024, 1024, 4); gi.wrapS = gi.wrapT = THREE.RepeatWrapping; gi.magFilter = gi.minFilter = THREE.LinearFilter; gi.needsUpdate = true; renderer.initTexture(gi); gi.image.data = null;
  for (const [n, t] of [[roadTex, road], [coverTex, cover], [sunTex, sun], [skyTex, sky], [lampTex, lamp], [giM, gi]]) n.value = t; light.sky = new Uint8Array(65536).fill(255); light.sun = new Uint8Array(65536); light.near = new Array(64).fill(null);
  const on = (t, target = gl.TEXTURE_2D) => { renderer.backend.state.bindTexture(target, renderer.backend.get(t).textureGPU); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); };
  for (const [t, top] of [[road, small ? 8 : 9], [cover, small ? 7 : 8]]) { on(t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, top); }
  const put = (t, u, v, n, c, levels) => { on(t); levels.forEach((d, l) => { const m = n >> l; gl.texSubImage2D(gl.TEXTURE_2D, l, u * m, v * m, m, m, c === 1 ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, d); }); };
  // the lights of the festival, of the stalls and the school in the middle of the town (world.js, paintLamps) are laid over what the squares bring
  const own = lamps ? lamps.getContext('2d').getImageData(0, 0, lamps.width, lamps.height) : null; function add(d, i, j) { if (!own) return; const x0 = i * CELL, z0 = j * CELL; if (x0 > LM.x0 + LM.size || x0 + CELL < LM.x0 || z0 > LM.z0 + LM.size || z0 + CELL < LM.z0) return; const n = own.width, s = own.data; for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const u = fl((x0 + x * 2 + 1 - LM.x0) / LM.size * n), v = fl((z0 + y * 2 + 1 - LM.z0) / LM.size * n); if (u < 0 || v < 0 || u >= n || v >= n) continue; const a = (v * n + u) * 4, o = (y * 128 + x) * 4; for (let c = 0; c < 3; c++) d[o + c] = mn(255, d[o + c] + s[a + c]); } }
  return { set(i, j, r, only) {
    const u = i & 7, v = j & 7; if (!only) { put(road, u, v, 512 / k, 1, r.road); put(cover, u, v, 256 / k, 4, r.cover); put(sky, u, v, 128, 4, [r.sky]); add(r.lamp, i, j); put(lamp, u, v, 128, 4, [r.lamp]); }
    if (!only) { light.near[v * 8 + u] = { i, j, road: r.road[small ? 0 : 1], cover: r.cover[small ? 0 : 1] }; }
    put(sun, u, v, 256, 1, [r.sun]); on(gi, gl.TEXTURE_2D_ARRAY); r.gi.forEach((d, l) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, u * 128, v * 128, l, 128, 128, 1, gl.RGBA, gl.UNSIGNED_BYTE, d)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); renderer.backend.state.unbindTexture();
    for (let y = 0; y < 32; y++) { const o = ((v * 32 + y) * 256) + u * 32; light.sky.set(r.ps.subarray(y * 32, y * 32 + 32), o); light.sun.set(r.pu.subarray(y * 32, y * 32 + 32), o); }
  } };
}

// ---------------------------------------------------------------- the town
export async function buildMetro({ scene, renderer, camera, W, F, sky, progress = () => {} }) {
  const index = await json(HOME + 'index.json'), have = new Set(index.cells.map(([i, j]) => key(i, j))), [X0, X1, Z0, Z1] = index.ext, I0 = X0 / CELL, I1 = X1 / CELL, J0 = Z0 / CELL, J1 = Z1 / CELL, ask = hands((navigator.hardwareConcurrency || 4) >= 6 || !TOUCH ? 3 : 2), win = buildWindow(renderer, W.lamps), man = W.man, core = { tanks: man.tanks, dishes: man.dishes };
  { const c = document.getElementById('credits'); if (c) c.append(' The whole town: places and shops by Overture Maps Foundation (CDLA Permissive 2.0, Apache 2.0); canopy heights by Meta and WRI (CC BY 4.0); ESA WorldCover 2021 (CC BY 4.0); contains modified Copernicus Sentinel data; Copernicus DEM © DLR and Airbus, provided under COPERNICUS by the EU and ESA. All adapted.'); }
  { const [a, b] = await Promise.all([tex2D(HOME + 'far.webp', { srgb: false, aniso: 4 }), tex2D(HOME + 'out.webp', { srgb: false })]); farTex.value = a; outTex.value = b; } progress(0.2);
  let now = sky(), want = { shade: SHADE[now.shade] ?? 0, gi: GIK[now.gi] ?? 0, small: !RICH }, stamp = 0;
  const cells = new Map(), slots = new Array(64).fill(null), jobs = [], hooks = { open: [], shut: [], put: [], take: [], mine: null }, bad = new Map(); let vx = 0, vz = 0, px = 0, pz = 0, seenT = 0; let ci = 1e9, cj = 1e9, busy = 0, wx = 0, wz = 0, reach = 900;
  const inTown = (i, j) => i >= I0 && i < I1 && j >= J0 && j < J1, dist = (c, x = wx, z = wz) => hypot(mx(0, abs1((c.i + 0.5) * CELL - x) - 128), mx(0, abs1((c.j + 0.5) * CELL - z) - 128)), abs1 = Math.abs;

  // ---- pieces of a square, laid one after the other, a few milliseconds of them in every picture
  const geo = (b, O, m) => { const g = new THREE.BufferGeometry(), n = m.n; g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(b, O + m.pos, n * 4), 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, O + m.nrm, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Int16Array(b, O + m.uv, n * 2), 2, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b, O + m.col, n * 4), 4, true)); g.setAttribute('mat', new THREE.BufferAttribute(new Uint8Array(b, O + m.mat, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(m.i32 ? new Uint32Array(b, O + m.idx, m.ni) : new Uint16Array(b, O + m.idx, m.ni), 1));
    const c = new THREE.Vector3(), h = new THREE.Vector3(); g.boundingBox = new THREE.Box3(new THREE.Vector3(...m.lo), new THREE.Vector3(...m.hi)); return g; };
  const box = (g, cx, cz) => { const b = g.boundingBox, o = new THREE.Vector3(cx, 0, cz); b.min.sub(o).divideScalar(K); b.max.sub(o).divideScalar(K); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); return g; };
  const mesh = (c, g, mat, x, z, sc = K) => { const o = new THREE.Mesh(g, mat); o.scale.setScalar(sc); o.position.set(x, 0, z); o.matrixAutoUpdate = false; o.updateMatrix(); o.updateMatrixWorld(true); o.receiveShadow = true; scene.add(o); c.meshes.push(o); return o; };
  const names = buildNames(renderer), boards = W.breakables.boards, nameMat = names.material;
  function sign(c, S, mat, uvOf) {
    const n = S.n * 4, O = c.man.base, P = new Int16Array(c.buf, O + S.pos, n * 3), N = new Int8Array(c.buf, O + S.nrm, n * 3), V = new Uint16Array(c.buf, O + S.uv, n * 2), p = new Float32Array(n * 3), q = new Float32Array(n * 3), t = new Float32Array(n * 2), ix = new Uint16Array(S.n * 6), cx = (c.i + 0.5) * CELL, cz = (c.j + 0.5) * CELL;
    for (let i = 0; i < n; i++) { p[i * 3] = P[i * 3] / 100 + cx; p[i * 3 + 1] = P[i * 3 + 1] / 100; p[i * 3 + 2] = P[i * 3 + 2] / 100 + cz; for (let k = 0; k < 3; k++) q[i * 3 + k] = N[i * 3 + k] / 127; uvOf(V, i, t); } for (let i = 0; i < S.n; i++) ix.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); const o = mesh(c, g, mat, 0, 0, 1); c.near.push([o, 300]); return o;
  }
  // the banners of the music academy: on some of the poles, on some of the hoardings (flex.js)
  const flex = await createFlex(HOME), prints = new Map(), hang = (c, o) => { if (!o) return; o.updateMatrix(); o.updateMatrixWorld(true); scene.add(o); c.meshes.push(o); c.near.push([o, 300]); };
  for (const q of index.flex || []) { const k = key(fl(q[0] / CELL), fl(q[2] / CELL)); prints.set(k, [...(prints.get(k) || []), q]); } { const L = W.breakables.filter((q) => q.kind === 'pole'), o = flex.dress(man.poles, L, [], 0.3); if (o) { o.updateMatrix(); o.updateMatrixWorld(true); scene.add(o); } }
  function lines(c) {      // poles from the modelled patterns, wires between them (as in world.js)
    const S = man.poleT, b = W.b, n = S.n, P = new Float32Array(b, S.pos, n * 3), N8 = new Int8Array(b, S.nrm, n * 4), C = new Uint8Array(b, S.col, n * 4), Mt = new Uint8Array(b, S.mat, n * 4), WR = [[-0.68, 7.92, 0.5], [0.68, 7.92, 0.58], [0.42, 7.33, 0.66], [-0.42, 7.33, 0.55], [0.05, 6.3, 0.9]], SEG = 6, cx = 0, cz = 0, tot = c.man.pole.reduce((a, q) => a + S.r[q[4]][1] - S.r[q[4]][0], 0) + c.man.span.length * WR.length * SEG * 18; if (!tot) return hang(c, flex.dress([], null, prints.get(c.k)));
    const p = new Float32Array(tot * 3), nr = new Float32Array(tot * 3), cl = new Float32Array(tot * 3), u = new Float32Array(tot * 2); let v = 0; const lin = (x) => ((x / 255 + 0.055) / 1.055) ** 2.4, set = (x, y, z, a, b2, d, r, g, bb, e, w) => { const o = v * 3; p[o] = x - cx; p[o + 1] = y; p[o + 2] = z - cz; nr[o] = a; nr[o + 1] = b2; nr[o + 2] = d; cl[o] = r; cl[o + 1] = g; cl[o + 2] = bb; u[v * 2] = e; u[v * 2 + 1] = w; v++; }; c.poles = [];
    for (const [x, z, side, th, k] of c.man.pole) { const s0 = v, a = th + (side < 0 ? PI : 0), cs = Math.cos(a), sn = Math.sin(a); for (let i = S.r[k][0]; i < S.r[k][1]; i++) { const X = P[i * 3], Z = P[i * 3 + 2], a2 = N8[i * 4] / 127, d = N8[i * 4 + 2] / 127; set(x + X * cs + Z * sn, P[i * 3 + 1], z - X * sn + Z * cs, a2 * cs + d * sn, N8[i * 4 + 1] / 127, d * cs - a2 * sn, lin(C[i * 4]), lin(C[i * 4 + 1]), lin(C[i * 4 + 2]), Mt[i * 4 + 3] > 0 ? -5 : 0, 0); } c.poles.push([x, z, s0, v]); }
    c.spans = [];
    for (const [ax, az, at, bx, bz, bt] of c.man.span) { c.spans.push([ax, az, bx, bz, v, v + WR.length * SEG * 18]); for (const [off, y, sag] of WR) { const at_ = (t) => [(ax + Math.cos(at) * off) * (1 - t) + (bx + Math.cos(bt) * off) * t, y - 2 * sag * t * (1 - t) * 1.6, (az - Math.sin(at) * off) * (1 - t) + (bz - Math.sin(bt) * off) * t], r = y > 6.5 ? 0.012 : 0.024; for (let k = 0; k < SEG; k++) { const a = at_(k / SEG), q = at_((k + 1) / SEG), dx = q[0] - a[0], dz = q[2] - a[2], L = hypot(dx, dz) || 1, ux = -dz / L, uz = dx / L; for (let j = 0; j < 3; j++) { const A = j / 3 * 6.283, B = (j + 1) / 3 * 6.283, m0 = [ux * Math.cos(A), Math.sin(A), uz * Math.cos(A)], m1 = [ux * Math.cos(B), Math.sin(B), uz * Math.cos(B)]; for (const [o, m] of [[a, m0], [q, m0], [q, m1], [a, m0], [q, m1], [a, m1]]) set(o[0] + m[0] * r, o[1] + m[1] * r, o[2] + m[2] * r, m[0], m[1], m[2], 0.012, 0.011, 0.01, 0, 1); } } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.computeBoundingSphere(); const o = mesh(c, g, W.breakables.poles, cx, cz, 1); o.castShadow = true; o.name = 'poles'; c.near.push([o, 420]);
    const T = (a, e) => { const q = []; for (let t = a; t < e; t += 3) q.push(t); return q; }; c.ville = c.poles.map(([x, z, a, e]) => ({ kind: 'pole', x, z, y: 0, parts: [{ mesh: o, tris: T(a, e) }], wires: c.spans.filter(([ax, az, bx, bz]) => (ax === x && az === z) || (bx === x && bz === z)).map(([, , , , q, w]) => ({ mesh: o, tris: T(q, w) })) }));
    hang(c, flex.dress(c.man.pole, c.ville, prints.get(c.k)));
  }
  function lay(c) {
    const m = c.man, b = c.buf, O = m.base, T = man.tile, L = [], cx = (c.i + 0.5) * CELL, cz = (c.j + 0.5) * CELL;
    if (m.bays) { const n = m.bays.n, A = [new Int16Array(b, O + m.bays.a0, n * 4), new Uint8Array(b, O + m.bays.a1, n * 4), new Uint8Array(b, O + m.bays.a2, n * 4)]; for (const t of m.bays.tiles) L.push(() => c.bays.push(W.facades.join(t, A))); }
    for (const s of m.static || []) L.push(() => { const x = (s.t[0] + 0.5) * T, z = (s.t[1] + 0.5) * T, o = mesh(c, box(geo(b, O, s), x, z), W.stat.mat, x, z); o.castShadow = true; const t = { o, x, z, det: s.det }; W.stat.tiles.push(t); c.stat.push(t); });
    if (m.paint) L.push(() => { const o = mesh(c, box(geo(b, O, m.paint), cx, cz), W.stat.paint, cx, cz); o.renderOrder = 1; c.near.push([o, 420]); }); if (m.rails) L.push(() => { const o = mesh(c, box(geo(b, O, m.rails), cx, cz), W.stat.bars, cx, cz); o.renderOrder = 2; c.near.push([o, 260]); });
    if (m.shop) L.push(() => sign(c, m.shop, boards[1], (V, i, t) => { t[i * 2] = V[i * 2] / 65535; t[i * 2 + 1] = V[i * 2 + 1] / 65535; }));
    L.push(() => lines(c), () => { c.F = F; if (m.trees.length) c.trees = F.join(m.trees); if (m.tank.length || m.dish.length) roofs(); for (const f of hooks.open) f(c); }); c.todo = L;
  }
  function roofs() { const a = core.tanks.filter((t) => !hood(t[0], t[2])), d = core.dishes.filter((t) => !hood(t[0], t[2])); for (const c of cells.values()) if (c.man) { for (const t of c.man.tank) a.push(t); for (const t of c.man.dish) d.push(t); } man.tanks = a; man.dishes = d; }
  // the boards with names: only those near enough to be read hold a place in the picture (155 of them round the busiest corner), and a wall shows its boards once they are all painted
  let nameT = 0; function signs(most = 1) {
    if (!(++nameT % 3) || most > 1) names.tidy(); for (const c of cells.values()) { if (!c.man || !c.man.name || !c.laid) continue; const d = hypot((c.i + 0.5) * CELL - wx, (c.j + 0.5) * CELL - wz);
      if (c.names) { if (d > 520) { const o = c.nameO; scene.remove(o); o.geometry.dispose(); c.meshes.splice(c.meshes.indexOf(o), 1); c.near = c.near.filter((q) => q[0] !== o); names.give(c.names); c.names = c.nameO = null; } else if (!c.nameO.shown && names.done(c.names)) c.nameO.shown = true; } }
    for (const c of cells.values()) { if (most < 1) return; if (!c.man || !c.man.name || !c.laid || c.names || hypot((c.i + 0.5) * CELL - wx, (c.j + 0.5) * CELL - wz) > 495) continue; const L = c.man.names || []; if (!names.room(L)) continue; most--; c.names = names.take(L); c.nameO = sign(c, c.man.name, nameMat, (V, i, t) => names.uv(V, i, t)); c.nameO.shown = false; c.nameO.visible = false; }
  }
  const signed = () => { for (const c of cells.values()) if (c.man && c.man.name && c.laid && hypot((c.i + 0.5) * CELL - wx, (c.j + 0.5) * CELL - wz) < 495 && !(c.nameO && c.nameO.shown) && (c.names || names.room(c.man.names || []))) return false; return true; };
  // what stands about in the streets is set out only round the player: so there are always enough bikes, stalls and heaps for the streets he is in
  const NEAR = 250, AWAY = 390; let P = null, CL = null; function furnish(props, heaps) { if (props) P = props; if (heaps) CL = heaps; for (const c of cells.values()) if (c.out) { clear(c); } }
  function setOut(c) { c.out = true; if (P) c.props = P.join(c.man.spot || []); if (CL) c.heap = CL.join(c); for (const f of hooks.put) f(c); }
  function clear(c) { if (!c.out) return; for (const f of hooks.take) f(c); if (c.props) P.leave(c.props); if (c.heap) CL.leave(c.heap); c.props = c.heap = null; c.out = false; }
  function streets(most = 1) { let best = null, bd = NEAR; for (const c of cells.values()) { if (!c.laid || !c.man) continue; const d = dist(c); if (c.out) { if (d > AWAY && !(hooks.mine && hooks.mine(c))) { clear(c); return true; } } else if (d < bd) { bd = d; best = c; } } if (!best || !P) return false; setOut(best); return --most > 0 ? streets(most) : true; }
  function drop(c) {
    cells.delete(c.k); c.gone = true; if (!c.man) return; clear(c); if (c.laid) for (const f of hooks.shut) f(c); for (const t of c.bays) W.facades.leave(t); for (const t of c.stat) { const i = W.stat.tiles.indexOf(t); if (i >= 0) W.stat.tiles.splice(i, 1); } for (const o of c.meshes) { scene.remove(o); o.geometry.dispose(); } if (c.trees) F.leave(c.trees); if (c.names) names.give(c.names); c.man = c.buf = null; roofs();
  }

  // ---- what is wanted where
  function look() {
    const need = []; for (let i = ci - 4; i < ci + 4; i++) for (let j = cj - 4; j < cj + 4; j++) { const s = (j & 7) * 8 + (i & 7), S = slots[s], d = mn(hypot((i + 0.5) * CELL - wx, (j + 0.5) * CELL - wz), hypot((i + 0.5) * CELL - px, (j + 0.5) * CELL - pz)); if (!S || S.i !== i || S.j !== j || S.stamp !== stamp) need.push([d, i, j, s]); }
    need.sort((a, b) => a[0] - b[0]); return need;
  }
  const flat = { road: null };      // (outside the town: nothing but fields)
  async function shine(i, j, s) {
    const g = stamp, was = slots[s], only = was && was.i === i && was.j === j && was.lit; slots[s] = { i, j, stamp: g, lit: only }; busy++;
    try { const [a, b] = [mn(I1 - 1, mx(I0, i)), mn(J1 - 1, mx(J0, j))], r = await ask('l', `${HOME}l_${a}_${b}.bin.gz`, want); if (slots[s].i !== i || slots[s].j !== j || slots[s].stamp !== g) return; jobs.push({ d: 0, f: () => { if (slots[s].i !== i || slots[s].j !== j) return; win.set(i, j, r, only); slots[s].lit = true; } }); } catch (e) { slots[s] = null; oops('l' + i + '_' + j, e); await new Promise((k) => setTimeout(k, 400)); } finally { busy--; }
  }
  const oops = (k, e) => { bad.set(k, (bad.get(k) || 0) + 1); stat.fails++; stat.last = `${k}: ${String(e && e.message || e).slice(0, 80)}`; console.warn('square', stat.last); };
  async function raise(i, j) {
    const c = { i, j, k: key(i, j), meshes: [], bays: [], stat: [], near: [], todo: null }; cells.set(c.k, c); busy++;
    try { const r = await ask('c', `${HOME}c_${i}_${j}.bin.gz`); if (c.gone) return; c.man = r.man; c.buf = r.buf; lay(c); jobs.push({ d: 1, c, f: () => { const t = c.todo; if (c.gone || !t) return; t.shift()(); if (t.length) return true; c.todo = null; c.laid = true; } }); } catch (e) { cells.delete(c.k); oops(c.k, e); await new Promise((k) => setTimeout(k, 400)); } finally { busy--; }
  }
  const litAt = (i, j) => { const S = slots[(j & 7) * 8 + (i & 7)]; return S && S.i === i && S.j === j && S.lit; };
  function wanted() { const L = []; for (let i = ci - 4; i < ci + 4; i++) for (let j = cj - 4; j < cj + 4; j++) { const k = key(i, j); if (!have.has(k) || cells.has(k)) continue; const q = { i, j }, d = dist(q); if (d < reach && !(bad.get(k) > 3)) L.push([mn(d, dist(q, px, pz)), i, j]); } return L.sort((a, b) => a[0] - b[0]); }
  // the nearest things first: the light of a square, then its houses, before the light of squares far away
  function plan(most) { if (busy >= most) return; const A = look(), B = wanted().filter(([, i, j]) => litAt(i, j)); let a = 0, b = 0; while (busy < most && (a < A.length || b < B.length)) { if (b < B.length && (a >= A.length || B[b][0] + 60 < A[a][0])) { const [, i, j] = B[b++]; raise(i, j); } else { const [, i, j, s] = A[a++]; shine(i, j, s); } } }
  function place(x, z) {
    { const t = performance.now(), dt = (t - seenT) / 1000; seenT = t; if (dt > 0.4 || hypot(x - wx, z - wz) > 60) vx = vz = 0; else if (dt > 0.001) { const k = mn(1, dt * 3), lim = (v) => mn(45, mx(-45, v)); vx += (lim((x - wx) / dt) - vx) * k; vz += (lim((z - wz) / dt) - vz) * k; } px = x + mn(110, mx(-110, vx * 2.5)); pz = z + mn(110, mx(-110, vz * 2.5)); }
    wx = x; wz = z; const a = round(x / CELL), b = round(z / CELL), moved = a !== ci || b !== cj; if (moved) { ci = a; cj = b; for (const c of [...cells.values()]) if (c.i < ci - 4 || c.i >= ci + 4 || c.j < cj - 4 || c.j >= cj + 4) drop(c); } WIN.at.value.set(x, z); return moved;
  }
  const stat = { cells: 0, lights: 0, fails: 0, last: '', msCell: 0, msLight: 0, most: 0, steps: 0 };
  function work(ms) { const t0 = performance.now(); while (jobs.length && performance.now() - t0 < ms) { const J = jobs[0], a0 = performance.now(); let more = false; try { more = J.f(); } catch (e) { more = false; oops(J.c ? J.c.k : 'light', e); if (J.c) { try { drop(J.c); } catch (e2) { cells.delete(J.c.k); } } } const a = performance.now() - a0; stat.steps++; stat.most = mx(stat.most, a); if (J.d) { stat.msCell += a; if (!more) stat.cells++; } else { stat.msLight += a; stat.lights++; } if (!more) jobs.shift(); else if (jobs.length > 1 && jobs[1].d === 0) { jobs.push(jobs.shift()); } } }
  let beat = 0; const far = buildFar(scene, index), hills = buildHills(scene);
  const M = { furnish, stat, state() { let up = 0, all = 0; for (const [i, j] of index.cells) if (dist({ i, j }) < reach && i >= ci - 4 && i < ci + 4 && j >= cj - 4 && j < cj + 4) { all++; const c = cells.get(key(i, j)); if (c && c.laid) up++; } return { v: index.v || '', up, all, wait: jobs.length + busy, fails: stat.fails, last: stat.last + (ask.own ? ' ' + ask.own : '') }; }, get waiting() { return [jobs.length, busy, wanted().length, look().length]; },
    index, cells, hooks, have, get idle() { return !busy && !jobs.length && !look().length && !wanted().length; }, names, at: (x, z) => cells.get(key(fl(x / CELL), fl(z / CELL))),
    // every picture: the light first, then the squares, nearest first
    update(x, z, { view = 1500, detail = 330 } = {}) {
      reach = mn(900, view + 60); place(x, z); plan(6); let gap = 1e9; for (const [d] of wanted()) { gap = d; break; } for (const c of cells.values()) if (!c.laid) gap = mn(gap, dist(c, px, pz)); work(gap < 90 ? 16 : gap < 260 ? 9 : TOUCH ? 4 : 6); stat.gap = gap; if (!(++beat % 6)) streets(); signs(); for (const c of cells.values()) for (const [o, r] of c.near) o.visible = o.shown !== false && hypot((c.i + 0.5) * CELL - x, (c.j + 0.5) * CELL - z) < mn(r, detail * 1.25) + 180;
      const g = W.ground, gx = round(x / 25) * 25, gz = round(z / 25) * 25; if (g.position.x !== gx || g.position.z !== gz) { g.position.set(gx, 0, gz); g.updateMatrixWorld(); } far.update(x, z, view, (i, j) => { const c = cells.get(key(i, j)); return !!(c && c.laid); }); stat.boxes = far.count(); hills.update(x, z);
    },
    // go(x, z): wait until everything round a place stands (at the start, and after a jump across the town)
    async go(x, z, r = 420, say = () => {}) {
      place(x, z); reach = r; const t0 = performance.now(); for (;;) { plan(8); work(40); signs(20); const L = look(), left = L.length, c = [...cells.values()].filter((q) => !q.laid).length; say(1 - left / 64); if (!left && !busy && !jobs.length && !c && !wanted().length && !(P && streets(50)) && signed()) break; if (performance.now() - t0 > 90000) { console.warn('square', 'gave up waiting'); break; } await new Promise((k) => setTimeout(k, 8)); }
    },
    async shade(w) { const s = SHADE[w.shade] ?? 0, g = GIK[w.gi] ?? 0; if (s === want.shade && g === want.gi) return; want = { ...want, shade: s, gi: g }; stamp++; const t0 = performance.now(); while (look().length || busy) { plan(8); work(30); if (performance.now() - t0 > 20000) break; await new Promise((k) => setTimeout(k, 4)); } work(1000); },
  };
  M.home = CORE; M.home0 = HOME; metro.shade = M.shade; window.__metro = M; return M;
}

// ---------------------------------------------------------------- boards with the real names: 160 at a time in one picture
function buildNames(renderer) {
  const S = 2048, SH = 4096, CW = 512, CH = 102, COL = 4, ROW = 40, t = new THREE.DataTexture(new Uint8Array(S * SH * 4), S, SH); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; const gl = renderer.backend.gl, free = Array.from({ length: COL * ROW }, (_, i) => i), at = new Map(); let dirty = false;
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.DoubleSide }), T = texture(t, uv()); m.colorNode = T.rgb; m.emissiveNode = T.rgb.mul(U.night).mul(U.mains).mul(1.25); lit(m);
  async function paint(id, slot) { const r = await fetch(`${HOME}n/${id}.webp`); if (!r.ok) throw new Error('board ' + id); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); const q = at.get(id); if (!q || q.slot !== slot) { b.close(); return; } const s = renderer.backend.state; s.bindTexture(gl.TEXTURE_2D, renderer.backend.get(t).textureGPU); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, slot % COL * CW, fl(slot / COL) * CH, CW, CH, gl.RGBA, gl.UNSIGNED_BYTE, b); s.unbindTexture(); b.close(); q.ok = dirty = true; }
  return { material: m, done: (ids) => ids.every((id) => { const q = at.get(id); return !q || q.ok; }), room: (ids) => free.length >= ids.filter((id) => !at.has(id)).length,
    // (the smaller sizes of the picture are made once for all the boards that came in since the last time)
    tidy() { if (!dirty) return; dirty = false; const s = renderer.backend.state; s.bindTexture(gl.TEXTURE_2D, renderer.backend.get(t).textureGPU); gl.generateMipmap(gl.TEXTURE_2D); s.unbindTexture(); },
    take(ids) { const got = []; for (const id of ids) { let q = at.get(id); if (!q) { if (!free.length) continue; q = { slot: free.pop(), n: 0 }; at.set(id, q); { const q0 = q; paint(id, q.slot).catch((e) => { q0.ok = true; console.warn(e.message); }); } } q.n++; got.push(id); } return got; }, give(ids) { for (const id of ids) { const q = at.get(id); if (q && !--q.n) { at.delete(id); free.push(q.slot); } } },
    uv(V, i, o) { const q = at.get(V[i * 2]), low = V[i * 2 + 1] > 32767, k = i & 3, right = k === 1 || k === 2, e = 0.75; if (!q) { o[i * 2] = o[i * 2 + 1] = 0.9999; return; } o[i * 2] = (q.slot % COL * CW + (right ? CW - e : e)) / S; o[i * 2 + 1] = (fl(q.slot / COL) * CH + (low ? CH - e : e)) / SH; } };
}

// ---------------------------------------------------------------- houses past the end of the streamed squares: one box each, in the colour of the house
function buildFar(scene, index) {
  if (!index.far) return { update() {}, count: () => 0 }; const g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); for (const k of ['position', 'normal']) g.setAttribute(k, b.attributes[k]); { const ix = b.index.array, keep = []; for (let i = 0; i < ix.length; i += 3) if (b.attributes.normal.array[ix[i] * 3 + 1] > -0.5) keep.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(keep); }
  const CAP = 26000, A = [new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4), new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2), new THREE.InstancedBufferAttribute(new Uint8Array(CAP * 4), 4, true)]; A.forEach((q, i) => { q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('b' + i, q); }); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const b0 = attribute('b0', 'vec4'), b1 = attribute('b1', 'vec2'), b2 = attribute('b2', 'vec4'), c = cos(b0.z), s = sin(b0.z), P = positionGeometry, n0 = attribute('normal', 'vec3'), wp = positionWorld, up = step(0.5, n0.y), u = fract(varying(P.x.mul(b1.x).add(P.z.mul(b1.y))).div(3.2)), v = fract(wp.y.div(3.2));
  const sunny = max(dot(varying(vec3(n0.x.mul(c).add(n0.z.mul(s)), n0.y, n0.z.mul(c).sub(n0.x.mul(s)))), U.sunDir), 0), pane = smoothstep(0.26, 0.32, u).mul(smoothstep(0.74, 0.68, u)).mul(smoothstep(0.3, 0.34, v)).mul(smoothstep(0.78, 0.74, v)).mul(up.oneMinus()), tint = mix(mix(b2.rgb.mul(b2.rgb).mul(0.8), vec3(0.05, 0.055, 0.06), pane.mul(0.8)), vec3(0.33, 0.31, 0.28), up);
  const flatM = new THREE.MeshBasicNodeMaterial(); flatM.positionNode = vec3(P.x.mul(b1.x).mul(c).add(P.z.mul(b1.y).mul(s)).add(b0.x), P.y.mul(b0.w), P.z.mul(b1.y).mul(c).sub(P.x.mul(b1.x).mul(s)).add(b0.y));
  flatM.colorNode = tint.mul(U.sunE.mul(sunny).mul(0.30).add(U.fogColor.mul(0.75))).add(vec3(1, 0.7, 0.36).mul(pane).mul(U.night).mul(U.mains).mul(step(0.62, fract(b0.x.mul(3.7).add(floor(wp.y.div(3.2)).mul(0.37))))).mul(0.8));
  const o = new THREE.Mesh(g, flatM); o.frustumCulled = false; o.visible = false; scene.add(o); let D = null, E = null, S = null, id = ''; bin(HOME + index.far).then((x) => { const n = new Uint32Array(x, 0, 1)[0]; D = new Int16Array(x, 4, n * 8); S = index.farAt; E = [new Float32Array(n * 4), new Float32Array(n * 2), new Uint8Array(n * 4)];
    for (let i = 0; i < n; i++) { const a = i * 8, w = i * 4, q = D[a + 6] & 0xffff; E[0][w] = D[a] / 5; E[0][w + 1] = D[a + 1] / 5; E[0][w + 2] = D[a + 2] / 10000; E[0][w + 3] = D[a + 5] / 10; E[1][i * 2] = D[a + 3] / 10; E[1][i * 2 + 1] = D[a + 4] / 10; E[2][w] = (q >> 11) * 8.2; E[2][w + 1] = ((q >> 5) & 63) * 4.04; E[2][w + 2] = (q & 31) * 8.2; E[2][w + 3] = 255; } }, (e) => console.warn('far', e.message));
  return { update(x, z, view, laid) {
    o.visible = g.instanceCount > 0; if (!D) return; const ci = fl(x / 128), cj = fl(z / 128); let k = ci + '_' + cj; const r = mn(view + 300, 2200), L = []; for (const [i, j, s, n] of S) { const d = hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z); if (d > r || laid(i, j)) continue; L.push([s, n, d]); } L.sort((a, q) => a[2] - q[2]); k += '/' + L.length + '/' + L.reduce((a, q) => a + q[0], 0); if (k === id) return; id = k; let c = 0;
    for (const [s, n0] of L) { const n = mn(n0, CAP - c); if (n < 1) break; A[0].array.set(E[0].subarray(s * 4, (s + n) * 4), c * 4); A[1].array.set(E[1].subarray(s * 2, (s + n) * 2), c * 2); A[2].array.set(E[2].subarray(s * 4, (s + n) * 4), c * 4); c += n; }
    g.instanceCount = c; for (const q of A) { q.clearUpdateRanges(); q.addUpdateRange(0, c * q.itemSize); q.needsUpdate = true; }
  }, count: () => g.instanceCount };
}

// ---------------------------------------------------------------- the hills on the horizon, as high as they really stand seen from here (Copernicus height model)
function buildHills(scene) {
  const N = 256, R = [2500, 2950, 3400], p = new Float32Array((N + 1) * 4 * 3), cl = new Float32Array((N + 1) * 4 * 3), ix = []; for (let k = 0; k < N; k++) for (let j = 0; j < 3; j++) { const v = k * 4 + j; ix.push(v, v + 4, v + 1, v + 4, v + 5, v + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setIndex(ix); const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); let D = null, lx = 1e9, lz = 1e9;
  bin(HOME + 'dem.bin').then((b) => { const h = new Int32Array(b, 0, 6); D = { w: h[0], h: h[1], x: h[2], z: h[3], s: h[4], a: new Int16Array(b, 24) }; lx = 1e9; }, (e) => console.warn('hills', e.message));
  const at = (x, z) => { const u = mn(D.w - 1.01, mx(0, (x - D.x) / D.s)), v = mn(D.h - 1.01, mx(0, (z - D.z) / D.s)), i = fl(u), j = fl(v), f = u - i, q = v - j, a = D.a, w = D.w; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - q) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * q; };
  return { update(x, z) {
    o.position.set(x, 0, z); o.updateMatrixWorld(); if (!D || hypot(x - lx, z - lz) < 160) return; lx = x; lz = z; const h0 = at(x, z);
    for (let k = 0; k <= N; k++) { const a = (k % N) / N * 6.28319, s = Math.sin(a), c = Math.cos(a), top = [0, 0, 0]; for (let d = 1500; d < 16000; d += 220 + d * 0.03) { const e = (at(x + s * d, z + c * d) - h0) / d, q = d < 4200 ? 0 : d < 8000 ? 1 : 2; if (e > top[q]) top[q] = e; } for (let j = 0; j < 4; j++) { const r = R[mn(2, j)] + (j === 3 ? 60 : 0), y = j === 3 ? -4 : R[j] * (mx(0.004, ...top.slice(0, j + 1)) * 1.35) + 3 + 2 * Math.sin(a * 40 + j * 2), o3 = (k * 4 + j) * 3; p[o3] = s * r; p[o3 + 1] = j === 0 && y < 6 ? -2 : y; p[o3 + 2] = c * r; const f = 0.5 + 0.5 * Math.sin(a * 57 + j * 4); cl[o3] = 0.115 + f * 0.05; cl[o3 + 1] = 0.108 + f * 0.03; cl[o3 + 2] = 0.05 + f * 0.012; } }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.computeVertexNormals();
  } };
}
