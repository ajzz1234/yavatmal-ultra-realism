// Shared light and surface code of the Blender edition: weather and time uniforms, the baked light of the town (how much sky each place sees,
// how high the long shadows reach), photo texture layers, and the ruin zones left by rockets and blasts.
import * as THREE from 'three/webgpu';
import { varying, Fn, vec2, vec3, vec4, float, uniform, uniformArray, texture, mix, smoothstep, clamp, max, min, abs, dot, pow, exp, distance, length, normalize, step, sin, fract,
  positionWorld, positionLocal, modelWorldMatrixInverse, normalWorld, cameraPosition, cameraViewMatrix, fog, Loop, int, If, diffuseColor, materialEmissive } from 'three/tsl';

import { V, BUILD } from './files.js';
export { BUILD };

export const Q = new URLSearchParams(location.search);
// inside the Android app (android/): everything comes from the phone itself. A song is taken whole, because the app's shell cannot jump about in a file for the player
export const APP = window.YtlApp || null;
export const tune = async (url) => { if (!APP) return url; const r = await fetch(url); return URL.createObjectURL(await r.blob()); };
if (APP) { const cut = () => { try { const e = APP.edges().split(','); ['l', 't', 'r', 'b'].forEach((k, i) => document.documentElement.style.setProperty('--cut-' + k, (+e[i] || 0) + 'px')); } catch (x) { /* an older shell */ } }; cut(); addEventListener('resize', () => { cut(); setTimeout(cut, 400); }); document.documentElement.classList.add('app'); }
// the app also carries the whole town, square by square (blender/metro_*.py, metro.js). The browser has the middle of it, as always
export const METRO = !!APP && Q.get('metro') !== '0' && !location.pathname.includes('/survival/');
export const TOUCH = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
// Phones with memory to spare get the same pictures as computers (RICH). Should one take the graphics memory back all the same, or close the page in the middle of a game, the next start has
// the smaller copies: LIGHT says since when, OPEN stands while a game is on the screen and is taken down by every ordinary goodbye.
const keepLean = { get on() { try { return sessionStorage.getItem('lean') === '1'; } catch { return false; } }, set() { try { sessionStorage.setItem('lean', '1'); } catch {} } }; export const startLean = keepLean.on;
const note = { get: (k) => { try { return localStorage.getItem('ytl.' + k); } catch { return null; } }, set: (k, v) => { try { if (v === null) localStorage.removeItem('ytl.' + k); else localStorage.setItem('ytl.' + k, v); } catch {} } };
if (TOUCH && note.get('open') === '1') { note.set('light', Date.now()); note.set('open', null); }
export const RICH = !TOUCH || (Q.get('rich') !== '0' && (navigator.deviceMemory || 0) >= 6 && !startLean && Date.now() - (+note.get('light') || 0) > 3 * 864e5);
if (TOUCH && RICH) { note.set('open', '1'); addEventListener('pagehide', () => note.set('open', null)); addEventListener('pageshow', () => note.set('open', '1')); document.addEventListener('visibilitychange', () => note.set('open', document.hidden ? null : '1')); }
// every file is asked for by the mark of its content (files.js, blender/stamp.py): what a browser kept from an earlier version can never be mixed with this one. On phones the large
// pictures have smaller copies (blender/small.py)
const SMALL = /^(world\/(ground|cover)|tex\/(clutter_a|grass_a|signs_game|signs_shop|kit_a|kit_n|kit_m|leaf_n|imp_a|imp_n)|people\/heros_[cn]|sky\/(clear|sunset|storm|night|monsoon))\.webp$/, HOME = new URL('./assets/', import.meta.url).href;
export const asset = (p) => { if (!RICH && SMALL.test(p)) p = p.replace('.webp', '_s.webp'); return HOME + p + (V[p] ? '?v=' + V[p] : ''); };
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };

export const U = {
  night: uniform(0), mains: uniform(1), wet: uniform(0), rain: uniform(0), flash: uniform(0),
  sunDir: uniform(new THREE.Vector3(0.5, 0.5, -0.5)), sunColor: uniform(new THREE.Color(1, 0.9, 0.75)), fogColor: uniform(new THREE.Color(0.6, 0.7, 0.8)), fogSun: uniform(new THREE.Color(1, 0.8, 0.5)), fogD: uniform(0.0016), fogH: uniform(0.02),
  lod: uniform(new THREE.Vector3(1e6, 0, 1e6)), lodR: uniform(70),
  hlPos: uniform(new THREE.Vector3(0, -99, 0)), hlDir: uniform(new THREE.Vector3(0, 0, 1)), hlOn: uniform(0), boomPos: uniform(new THREE.Vector3(0, -999, 0)), boomCol: uniform(new THREE.Color(0, 0, 0)),
  brush: uniform(new THREE.Vector4(0, -99, 0, 0)), wake: uniform(new THREE.Vector4(0, -99, 0, 0)),      // who pushes the leaves aside: place, how much (above 1: wider); and where they were a moment ago
  eye: uniform(new THREE.Vector4(0, 0, 0, 0)), gi: uniform(new THREE.Vector3(0, 0, 0)), sunE: uniform(new THREE.Vector3(1, 0.9, 0.75)), haze: uniform(0.4), sunC: uniform(new THREE.Vector3(1, 0.85, 0.6)), eyeR: uniform(1.2), grass: uniform(40), fine: uniform(1), shC: uniform(new THREE.Vector3()), shR: uniform(60),
  ruins: uniformArray(Array.from({ length: 8 }, () => new THREE.Vector4(1e6, 1e6, 0, 0)), 'vec4'), ruinOn: uniform(0),
};

// ---- the town's baked light (blender/light.py)
export const LM = { size: 1792, x0: -1043, z0: -1042 };
export const skyTex = texture(blank()), sunTex = texture(blank()), roadTex = texture(blank()), coverTex = texture(blank()), lampTex = texture(blank());
// In the app these maps are a window of 2 x 2 km that travels with the player: every square of 256 m has its place in it, eight of them side by side, and round again (metro.js)
export const WIN = { size: 2048, at: uniform(new THREE.Vector2()), ext: [-4096, 6144, -4864, 4864] }, metro = { shade: null };
export const mapUV = METRO ? (p) => vec2(p.x, p.z).div(WIN.size) : (p) => vec2(p.x.sub(LM.x0).div(LM.size), p.z.sub(LM.z0).div(LM.size));
export const farTex = texture(blank()), outTex = texture(blank()), beyond = (p) => smoothstep(790, 880, max(abs(p.x.sub(WIN.at.x)), abs(p.z.sub(WIN.at.y))));      // the whole town from above; 1 where the window ends
// share of the sky seen from p (four heights, in the texture's channels)
export const skyVis = (p) => { const s = skyTex.sample(mapUV(p)), y = p.y; const a = mix(s.r, s.g, clamp(y.sub(0.6).div(3.4), 0, 1)), b = mix(a, s.b, clamp(y.sub(4).div(4), 0, 1)), c = mix(b, s.a, clamp(y.sub(8).div(5), 0, 1)); return mix(c, float(1), clamp(y.sub(13).div(8), 0, 1)); };
export const townAO = (n = normalWorld, reach = 1.4) => { const v = skyVis(positionWorld.add(vec3(n.x, 0, n.z).mul(reach))); return mix(float(0.13), float(1), v.mul(v.mul(0.3).add(0.7))); };
// light that has bounced off walls, earth and leaves, traced beforehand (blender/gi.py): how much and what colour, and where it comes from, at 1.4 and 8 m
const mid = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; };
export const giA = texture(blank()), giD = texture(mid());
const four = () => { const t = new THREE.DataArrayTexture(new Uint8Array(16).fill(128), 1, 1, 4); t.needsUpdate = true; return t; }; export const giM = METRO ? texture(four()) : null;      // (in the app: colour and direction at 1.4 m, then at 8 m, one behind the other)
export const bounced = (n = normalWorld, floor = false) => {
  if (METRO) { const p = positionWorld.add(vec3(n.x, 0, n.z).mul(1.7)), m = mapUV(p), k = clamp(p.y.sub(1.4).div(6.6), 0, 1), at = (l) => (floor ? giM.sample(m).depth(int(l)).rgb : mix(giM.sample(m).depth(int(l)).rgb, giM.sample(m).depth(int(l + 2)).rgb, k)), c = at(0), d = at(1).mul(2).sub(1); return c.mul(c).mul(U.gi).mul(max(dot(d, n).mul(2).add(1), 0.12)).mul(exp(max(p.y.sub(8), 0).mul(-0.07))); }
  const p = positionWorld.add(vec3(n.x, 0, n.z).mul(1.7)), m = clamp(mapUV(p), 0.002, 0.998), a = vec2(m.x.mul(0.5), m.y), b = vec2(m.x.mul(0.5).add(0.5), m.y), k = clamp(p.y.sub(1.4).div(6.6), 0, 1);
  const at = (t) => (floor ? t.sample(a).rgb : mix(t.sample(a).rgb, t.sample(b).rgb, k)), c = at(giA), d = at(giD).mul(2).sub(1); return c.mul(c).mul(U.gi).mul(max(dot(d, n).mul(2).add(1), 0.12)).mul(exp(max(p.y.sub(8), 0).mul(-0.07)));
};
// the same maps for the program: how open the sky is at a place, and whether the sun reaches it (post.js sets the exposure with it)
export const light = { sky: null, sun: null, n: 256, exp: 1, esky: 1, esun: 3 };
export function probe(x, z, y = 1.2) { if (METRO && light.sky) { const o = (Math.floor(z / 8) & 255) * 256 + (Math.floor(x / 8) & 255); return [light.sky[o] / 255, Math.min(1, Math.max(0, y - (light.sun ? light.sun[o] / 5 : 0) + 0.9))]; } const n = light.n, i = Math.floor((x - LM.x0) / LM.size * n), j = Math.floor((z - LM.z0) / LM.size * n), o = j * n + i; if (i < 0 || j < 0 || i >= n || j >= n || !light.sky) return [1, 1]; const s = light.sky[o], h = light.sun ? light.sun[o] : 0; return [s, Math.min(1, Math.max(0, y - h + 0.9))]; }
// 1 in the sun, 0 below the shadow line of the buildings and trees between here and the sun
export const bakedSun = (p) => { const h = sunTex.sample(mapUV(p)).r.mul(51.0); return smoothstep(-0.5, 0.7, p.y.sub(h).add(0.25)); };
// close to the camera the real shadow map is used, beyond it the baked shadows
const receivedFar = METRO && Fn(([sh]) => { const d = max(abs(positionWorld.x.sub(U.shC.x)), abs(positionWorld.z.sub(U.shC.z))), w = smoothstep(U.shR.mul(0.72), U.shR.mul(0.94), d); return mix(sh, vec3(max(bakedSun(positionWorld), beyond(positionWorld))), w); });
const received = Fn(([sh]) => { const d = max(abs(positionWorld.x.sub(U.shC.x)), abs(positionWorld.z.sub(U.shC.z))), w = smoothstep(U.shR.mul(0.72), U.shR.mul(0.94), d); return mix(sh, vec3(bakedSun(positionWorld.add(vec3(normalWorld.x, 0, normalWorld.z).mul(0.9)))), w); });
// after dark: the pools of light under the street lamps and in front of the shops (a map painted when the town loads), the headlights of the player's vehicle, and blasts
export const nightLight = (n = normalWorld) => {
  const p = positionWorld, up = max(n.y, 0), T = lampTex.sample(mapUV(p.add(vec3(n.x, 0, n.z).mul(0.8)))).rgb, pool = T.mul(T).mul(smoothstep(11, 2.5, p.y)).mul(up.mul(0.45).add(0.55)).mul(2.2);
  const v = p.sub(U.hlPos), d = length(v), q = v.div(max(d, 0.01)), c = dot(q, U.hlDir), beam = smoothstep(0.80, 0.985, c).mul(U.hlOn).mul(float(60).div(d.mul(d).mul(0.35).add(d.mul(2)).add(26))).mul(max(dot(n, q).negate(), 0).mul(1.6).add(0.14)).mul(smoothstep(75, 30, d));
  const w = U.boomPos.sub(p), r2 = dot(w, w), boom = U.boomCol.mul(float(1).div(r2.mul(0.6).add(9))).mul(max(dot(n, w.div(r2.max(0.01).sqrt())), 0).mul(0.75).add(0.25));      // blasts, muzzle flashes, energy beams
  return pool.mul(U.mains).add(vec3(1, 0.93, 0.8).mul(beam)).mul(U.night).add(boom);
};
// (dense: things made of many small triangles, leaves above all, look the town's light up once per corner and not in every pixel)
export function lit(m, ao = null, n, dense = false, floor = false) { const at = dense ? (x) => varying(x) : (x) => x, wide = floor && METRO, bo = wide ? mix(bounced(n, floor), U.gi.mul(vec3(0.045, 0.036, 0.026)), beyond(positionWorld)) : at(bounced(n, floor)), sky = wide ? mix(townAO(n), float(0.9), beyond(positionWorld)) : at(townAO(n)), e = diffuseColor.rgb.mul(at(nightLight(n)).add(ao ? bo.mul(ao) : bo)); m.emissiveNode = m.emissiveNode ? m.emissiveNode.add(e) : e; m.aoNode = ao ? sky.mul(ao) : sky; m.receivedShadowNode = wide ? receivedFar : received; return m; }
// models that come from other modules (cars, people, props) get the same town light
const dressed = new WeakSet();
// phones run out of memory long before they run out of speed: the maps that come inside vehicle files are halved there before they reach the GPU
const slimmed = new WeakSet(); function slim(t, cap) { const im = t && t.image, w = im && (im.naturalWidth || im.width); if (!t || !t.source || slimmed.has(t.source) || !w || w <= cap || t.isDataTexture || t.isCompressedTexture || t.isRenderTargetTexture || t.isVideoTexture) return; if (!(im instanceof HTMLImageElement || (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap))) return; slimmed.add(t.source); const k = cap / w, c = canvas(cap, Math.max(1, Math.round((im.naturalHeight || im.height) * k))); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; if (im.close) im.close(); }
// The sun's shadow keeps a safety distance of 17 cm along the light, or walls and kerbs would be striped. For tyres and shoes that is far too much: the shadow would
// begin a hand's breadth away and everything would seem to hover. So whatever moves throws its shadow from 13 cm nearer to the sun, and looks itself up there as well.
const REACH = 0.13, firm = new WeakSet();
export function grounded(m) { if (Array.isArray(m)) { m.forEach(grounded); return m; } if (!m || firm.has(m) || m.isMeshBasicMaterial || m.isMeshBasicNodeMaterial || !m.isNodeMaterial) return m; firm.add(m); const to = U.sunDir.mul(REACH); m.castShadowPositionNode = vec3(m.positionNode || positionLocal).add(modelWorldMatrixInverse.mul(vec4(to, 0)).xyz); m.receivedShadowPositionNode = positionWorld.add(to); return m; }
export function dress(root) { root.traverse((o) => { if (!o.isMesh && !o.isSkinnedMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m || dressed.has(m)) continue; dressed.add(m); if (TOUCH && !m.isShaderMaterial) { slim(m.map, 1024); for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) slim(m[k], 512); } if (m.isMeshBasicMaterial || m.isMeshBasicNodeMaterial || m.aoNode || m.receivedShadowNode || !('roughness' in m)) continue; m.aoNode = townAO(vec3(0, 1, 0)); m.receivedShadowNode = received; if (!m.emissiveNode) m.emissiveNode = materialEmissive.add(diffuseColor.rgb.mul(nightLight(normalWorld).add(bounced(normalWorld)))); m.needsUpdate = true; } }); }

// ---- world-space normal from a map: x along the surface, y up it
export const toView = (n) => normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz);

// ---- ruins: what a blast has brought down sinks into a heap; returns [new world height factor, how charred]
export const ruinAt = Fn(([p]) => { const k = float(0).toVar(); If(U.ruinOn.greaterThan(0.5), () => { Loop({ start: int(0), end: int(8) }, ({ i }) => { const z = U.ruins.element(i), d = distance(p.xz, z.xy).add(sin(p.x.mul(1.7).add(p.z.mul(2.3))).mul(1.2)); k.assign(max(k, float(1).sub(smoothstep(z.z.mul(0.72), z.z.max(0.01), d)).mul(z.w))); }); }); return k; });
export const sink = (y, k, p) => mix(y, y.mul(0.1).add(fract(sin(p.x.mul(12.9).add(p.z.mul(78.2))).mul(43758.5)).mul(min(y, float(3)).mul(0.32))), k);
const zones = []; export const ruins = { n: 0, at: (x, z) => zones.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < (r * 0.86) ** 2) };      // (n: changes whenever the list does)
export function addRuin(x, z, r) { ruins.n++; zones.push([x, z, r]); if (zones.length > 8) zones.shift(); zones.forEach(([a, b, c], i) => U.ruins.array[i].set(a, b, c, 1)); U.ruinOn.value = 1; }
export function clearRuins() { ruins.n++; zones.length = 0; for (const v of U.ruins.array) v.set(1e6, 1e6, 0, 0); U.ruinOn.value = 0; }

// ---- haze: thicker near the ground, glowing towards the sun
export function townFog() {
  const v = positionWorld.sub(cameraPosition), d = length(v), dir = v.div(max(d, 0.001)), toSun = max(dot(dir, U.sunDir), 0);
  const h = max(positionWorld.y.add(cameraPosition.y).mul(0.5), 0), dens = U.fogD.mul(exp(h.mul(U.fogH).negate()));
  const f = float(1).sub(exp(d.mul(dens).negate())), col = mix(U.fogColor, U.fogSun, pow(toSun, 6).mul(0.42).add(pow(toSun, 40).mul(0.2))).add(U.flash.mul(0.5));
  return fog(col, clamp(f, 0, 0.985));
}

// ---- files
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// Files come with a few more tries (a phone drops a connection now and then). Pictures are never unpacked with img.decode(): under load Chrome refuses good files with it, "The source image
// cannot be decoded" (Chromium issue 40792189). They go through createImageBitmap, a few at a time, and are given back as soon as the graphics chip has them. On phones the large ones come
// from smaller files (blender/small.py).
const nap = (ms) => new Promise((k) => setTimeout(k, ms)), short = (u) => String(u).replace(/^.*\/assets\//, '').replace(/[?#].*$/, '');
export const files = { pics: 0, big: 0, again: [], last: '' };      // what the loading screen says when something goes wrong
const net = self.fetch.bind(self);
// (the loaders of the models and the sounds use fetch by themselves: a dropped connection is tried again for them too, and they get the marked address as well)
self.fetch = async (u, o) => {
  const at = new URL(u instanceof Request ? u.url : String(u), location.href).href; if (at.startsWith(HOME) && !at.includes('?')) { const v = V[at.slice(HOME.length)]; if (v) u = u instanceof Request ? new Request(at + '?v=' + v, u) : at + '?v=' + v; }
  const q = u instanceof Request ? u : { url: String(u), method: (o && o.method) || 'GET' }; for (let i = 0; ; i++) try { return await net(u, o); } catch (e) { if (i >= 3 || !(e instanceof TypeError) || q.method !== 'GET' || !new URL(q.url, location.href).pathname.match(/\.(glb|gltf|bin|webp|png|jpe?g|mp3|ogg|json|env|gz)$/)) throw e; files.again.push(short(q.url)); await nap(350 * 2 ** i); }
};
export async function grab(url, as = 'arrayBuffer') {
  files.last = short(url); const size = +(/[?]v=[0-9a-f]+-([0-9]+)$/.exec(url) || [])[1] || 0;
  for (let i = 0; ; i++) {
    try { const r = await net(url, i ? { cache: 'reload' } : undefined); if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { gone: r.status === 404 }); const d = await r[as](), n = as === 'blob' ? d.size : as === 'arrayBuffer' ? d.byteLength : 0; if (n && size && n !== size) throw new Error(`${n} of ${size} bytes`); return d; }
    catch (e) { if (i >= 4 || e.gone) throw new Error(`${short(url)} did not download (${e.message})`); files.again.push(short(url)); await nap(350 * 2 ** i); }
  }
}
const unpack = typeof self.createImageBitmap === 'function' ? self.createImageBitmap.bind(self) : null, RAW = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, line = []; let busy = 0;
async function turn(job) { if (busy >= (TOUCH ? 2 : 6)) await new Promise((k) => line.push(k)); else busy++; try { return await job(); } finally { const next = line.shift(); if (next) next(); else busy--; } }
async function patient(job, name) { for (let i = 0; ; i++) try { return await job(); } catch (e) { if (i >= 3) throw e; files.again.push(name); await nap(120 * (i + 1) ** 2); } }
// the vehicles' and props' own files bring pictures too (GLTFLoader): the same queue, the same patience
if (unpack) self.createImageBitmap = (src, ...o) => (src instanceof Blob ? turn(() => patient(() => unpack(src, ...o), 'model picture')) : unpack(src, ...o));
const byTag = (blob, w, h) => new Promise((ok, no) => { const u = URL.createObjectURL(blob), im = new Image(), end = (f) => { URL.revokeObjectURL(u); f(); }; im.onerror = () => end(() => no(new Error('cannot be unpacked'))); im.onload = () => { const c = canvas(w || im.naturalWidth, h || im.naturalHeight), g = c.getContext('2d'); if (!g) return end(() => no(new Error('no memory for it'))); g.drawImage(im, 0, 0, c.width, c.height); end(() => ok(c)); }; im.src = u; });
async function picture(url, w, h) {
  const blob = await grab(url, 'blob'), name = short(url); let small = '';
  const got = await turn(async () => {
    let b = null, why; if (unpack) try { b = await patient(() => unpack(blob, RAW), name); } catch (e) { why = e; }
    if (!b) try { b = await byTag(blob); } catch (e) { const p = name.replace('.webp', '_s.webp'); if (SMALL.test(name) && V[p]) { files.again.push(p); small = HOME + p + '?v=' + V[p]; return null; } throw new Error(`${name}: ${(why || e).message}`); }
    files.pics++; files.big = Math.max(files.big, b.width * b.height);
    if (w && h && (b.width !== w || b.height !== h)) { let c = null; if (unpack) try { c = await unpack(b, { ...RAW, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); } catch {} if (!c) { c = canvas(w, h); c.getContext('2d').drawImage(b, 0, 0, w, h); } free(b); b = c; }
    return b;
  });
  return got || picture(small, w, h);      // no room for the large one: its smaller copy
}
const free = (b) => { if (b.close) b.close(); else if (b.getContext) b.width = b.height = 0; };
export async function pixels(url, w, h) { const b = await picture(url); w ||= b.width; h ||= b.height; const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, w, h); const d = g.getImageData(0, 0, w, h); free(b); free(c); return d; }
const skin = (src, srgb, aniso) => { const t = new THREE.Texture(src); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.onUpdate = () => { t.onUpdate = null; free(src); }; t.needsUpdate = true; return t; };
export async function tex2D(url, { srgb = false, aniso = 4, repeat = false, cap = 0 } = {}) {
  let src = await picture(url); if (cap && src.width > cap) { const c = canvas(cap, Math.round(src.height * cap / src.width)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); free(src); src = c; }
  const t = skin(src, srgb, aniso); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// images with alpha as raw data: a canvas or an <img> upload may multiply the colour by the alpha
export async function texRaw(url, { srgb = false, aniso = 4, w, h } = {}) { return skin(await picture(url, w, h), srgb, aniso); }
export async function texArray(urls, size, { srgb = false, aniso = 4 } = {}) {
  const data = new Uint8Array(size * size * 4 * urls.length); await Promise.all(urls.map(async (u, i) => data.set((await pixels(u, size, size)).data, i * size * size * 4)));
  const t = new THREE.DataArrayTexture(data, size, size, urls.length); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; if (TOUCH) t.onUpdate = () => { t.onUpdate = null; t.image.data = null; }; t.needsUpdate = true; return t;      // (once the graphics chip has them, a phone need not hold them twice)
}
export async function bin(url) {
  let b = await grab(url); const h = new Uint8Array(b, 0, 2);
  if (h[0] === 0x1f && h[1] === 0x8b) { if (typeof DecompressionStream !== 'undefined') b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); else { const { gunzipSync } = await import('three/addons/libs/fflate.module.js'); const u = gunzipSync(new Uint8Array(b)); b = u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); } }
  return b;
}
export const json = (u) => grab(u, 'json');
// the loading screen when something went wrong: what happened, the facts that explain it, and a button; one picture of it is enough to find the cause
export function trouble(e, say) {
  const l = document.getElementById('load'), q = l && l.querySelector('.say'); if (!q) return; const v = (navigator.userAgent.match(/(?:SamsungBrowser|CriOS|FxiOS|Firefox|Chrome|Version)\/\d+/) || ['browser?'])[0].replace('/', ' '), a = (navigator.userAgent.match(/Android \d+|iPhone OS \d+/) || [''])[0], w = new Map(files.again.map((n) => [n, files.again.filter((x) => x === n).length]));
  if (say) l.dataset.why = 'lost'; l.classList.remove('done'); l.classList.add('fail'); q.textContent = say || `The game could not start: ${e.message}`; const d = document.createElement('small'), b = document.createElement('button');
  d.textContent = [v, a, navigator.deviceMemory && `${navigator.deviceMemory} GB`, `${files.pics} pictures in, largest ${(files.big / 1e6).toFixed(1)} MP`, files.last && `last ${files.last}`, w.size && 'tried again: ' + [...w].map(([n, k]) => `${n} ×${k}`).join(', ')].concat(`version ${BUILD}`).filter(Boolean).join(' · '); b.type = 'button'; b.textContent = 'Try again'; b.onclick = () => { try { sessionStorage.removeItem('healed'); } catch {} location.reload(); }; q.append(d, b);
}
// the graphics chip gave up (almost always: no memory left): say so, and come back with fewer things standing around
export function guard(el) { el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); console.error('graphics context lost'); if (TOUCH && RICH) { note.set('light', Date.now()); if (!window.__up) { location.reload(); return; } } else keepLean.set(); trouble(null, 'The phone took the graphics memory back, so the game had to stop. Try again starts it with a lighter setting.'); }); }
export function up() { window.__up = true; try { sessionStorage.removeItem('healed'); } catch {} }      // the game stands: the next trouble may repair itself again
export const undelta = (a, n) => { for (let i = n; i < a.length; i++) a[i] += a[i - n]; return a; };
// a mesh of write_pack() (blender/common.py) as plain floats
export function unpackMesh(b, m) {
  const g = new THREE.BufferGeometry(), n = m.n, P = new Int16Array(b, m.pos, n * 4), p = new Float32Array(n * 3), layer = new Float32Array(n);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) p[i * 3 + k] = P[i * 4 + k] / 32767 * m.s[k] + m.c[k]; layer[i] = P[i * 4 + 3]; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('layer', new THREE.BufferAttribute(layer, 1));
  if (m.nrm !== undefined) { const N = new Int8Array(b, m.nrm, n * 4), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[i * 3 + k] = N[i * 4 + k] / 127; g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); }
  if (m.uv !== undefined) { const N = new Uint16Array(b, m.uv, n * 2), q = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) q[i] = N[i] / 65535 * m.uvs[i & 1] + m.uvo[i & 1]; g.setAttribute('uv', new THREE.BufferAttribute(q, 2)); }
  if (m.col !== undefined) { const N = new Uint8Array(b, m.col, n * 4), q = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) q[i] = N[i] / 255; g.setAttribute('tcol', new THREE.BufferAttribute(q, 4)); }
  g.setIndex(new THREE.BufferAttribute(m.i32 ? new Uint32Array(b, m.idx, m.ni) : new Uint16Array(b, m.idx, m.ni), 1)); return g;
}
export { THREE };
