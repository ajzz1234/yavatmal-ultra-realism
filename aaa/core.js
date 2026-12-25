// Shared light and surface code of the Blender edition: weather and time uniforms, the baked light of the town (how much sky each place sees,
// how high the long shadows reach), photo texture layers, and the ruin zones left by rockets and blasts.
import * as THREE from 'three/webgpu';
import { varying, Fn, vec2, vec3, vec4, float, uniform, uniformArray, texture, mix, smoothstep, clamp, max, min, abs, dot, pow, exp, distance, length, normalize, step, sin, fract,
  positionWorld, normalWorld, cameraPosition, cameraViewMatrix, fog, Loop, int, If, diffuseColor, materialEmissive } from 'three/tsl';

export const Q = new URLSearchParams(location.search);
export const TOUCH = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
export const asset = (p) => new URL('./assets/' + p, import.meta.url).href;
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };

export const U = {
  night: uniform(0), wet: uniform(0), rain: uniform(0), flash: uniform(0),
  sunDir: uniform(new THREE.Vector3(0.5, 0.5, -0.5)), sunColor: uniform(new THREE.Color(1, 0.9, 0.75)), fogColor: uniform(new THREE.Color(0.6, 0.7, 0.8)), fogSun: uniform(new THREE.Color(1, 0.8, 0.5)), fogD: uniform(0.0016), fogH: uniform(0.02),
  lod: uniform(new THREE.Vector3(1e6, 0, 1e6)), lodR: uniform(70),
  hlPos: uniform(new THREE.Vector3(0, -99, 0)), hlDir: uniform(new THREE.Vector3(0, 0, 1)), hlOn: uniform(0), boomPos: uniform(new THREE.Vector3(0, -999, 0)), boomCol: uniform(new THREE.Color(0, 0, 0)),
  eye: uniform(new THREE.Vector4(0, 0, 0, 0)), gi: uniform(new THREE.Vector3(0, 0, 0)), sunE: uniform(new THREE.Vector3(1, 0.9, 0.75)), haze: uniform(0.4), sunC: uniform(new THREE.Vector3(1, 0.85, 0.6)), eyeR: uniform(1.2), grass: uniform(40), fine: uniform(1), shC: uniform(new THREE.Vector3()), shR: uniform(60),
  ruins: uniformArray(Array.from({ length: 8 }, () => new THREE.Vector4(1e6, 1e6, 0, 0)), 'vec4'), ruinOn: uniform(0),
};

// ---- the town's baked light (blender/light.py)
export const LM = { size: 1792, x0: -1043, z0: -1042 };
export const skyTex = texture(blank()), sunTex = texture(blank()), roadTex = texture(blank()), coverTex = texture(blank()), lampTex = texture(blank());
export const mapUV = (p) => vec2(p.x.sub(LM.x0).div(LM.size), p.z.sub(LM.z0).div(LM.size));
// share of the sky seen from p (four heights, in the texture's channels)
export const skyVis = (p) => { const s = skyTex.sample(mapUV(p)), y = p.y; const a = mix(s.r, s.g, clamp(y.sub(0.6).div(3.4), 0, 1)), b = mix(a, s.b, clamp(y.sub(4).div(4), 0, 1)), c = mix(b, s.a, clamp(y.sub(8).div(5), 0, 1)); return mix(c, float(1), clamp(y.sub(13).div(8), 0, 1)); };
export const townAO = (n = normalWorld, reach = 1.4) => { const v = skyVis(positionWorld.add(vec3(n.x, 0, n.z).mul(reach))); return mix(float(0.13), float(1), v.mul(v.mul(0.3).add(0.7))); };
// light that has bounced off walls, earth and leaves, traced beforehand (blender/gi.py): how much and what colour, and where it comes from, at 1.4 and 8 m
const mid = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; };
export const giA = texture(blank()), giD = texture(mid());
export const bounced = (n = normalWorld, floor = false) => {
  const p = positionWorld.add(vec3(n.x, 0, n.z).mul(1.7)), m = clamp(mapUV(p), 0.002, 0.998), a = vec2(m.x.mul(0.5), m.y), b = vec2(m.x.mul(0.5).add(0.5), m.y), k = clamp(p.y.sub(1.4).div(6.6), 0, 1);
  const at = (t) => (floor ? t.sample(a).rgb : mix(t.sample(a).rgb, t.sample(b).rgb, k)), c = at(giA), d = at(giD).mul(2).sub(1); return c.mul(c).mul(U.gi).mul(max(dot(d, n).mul(2).add(1), 0.12)).mul(exp(max(p.y.sub(8), 0).mul(-0.07)));
};
// the same maps for the program: how open the sky is at a place, and whether the sun reaches it (post.js sets the exposure with it)
export const light = { sky: null, sun: null, n: 256, exp: 1, esky: 1, esun: 3 };
export function probe(x, z, y = 1.2) { const n = light.n, i = Math.floor((x - LM.x0) / LM.size * n), j = Math.floor((z - LM.z0) / LM.size * n), o = j * n + i; if (i < 0 || j < 0 || i >= n || j >= n || !light.sky) return [1, 1]; const s = light.sky[o], h = light.sun ? light.sun[o] : 0; return [s, Math.min(1, Math.max(0, y - h + 0.9))]; }
// 1 in the sun, 0 below the shadow line of the buildings and trees between here and the sun
export const bakedSun = (p) => { const h = sunTex.sample(mapUV(p)).r.mul(51.0); return smoothstep(-0.5, 0.7, p.y.sub(h).add(0.25)); };
// close to the camera the real shadow map is used, beyond it the baked shadows
const received = Fn(([sh]) => { const d = max(abs(positionWorld.x.sub(U.shC.x)), abs(positionWorld.z.sub(U.shC.z))), w = smoothstep(U.shR.mul(0.72), U.shR.mul(0.94), d); return mix(sh, vec3(bakedSun(positionWorld.add(vec3(normalWorld.x, 0, normalWorld.z).mul(0.9)))), w); });
// after dark: the pools of light under the street lamps and in front of the shops (a map painted when the town loads), the headlights of the player's vehicle, and blasts
export const nightLight = (n = normalWorld) => {
  const p = positionWorld, up = max(n.y, 0), T = lampTex.sample(mapUV(p.add(vec3(n.x, 0, n.z).mul(0.8)))).rgb, pool = T.mul(T).mul(smoothstep(11, 2.5, p.y)).mul(up.mul(0.45).add(0.55)).mul(2.2);
  const v = p.sub(U.hlPos), d = length(v), q = v.div(max(d, 0.01)), c = dot(q, U.hlDir), beam = smoothstep(0.80, 0.985, c).mul(U.hlOn).mul(float(60).div(d.mul(d).mul(0.35).add(d.mul(2)).add(26))).mul(max(dot(n, q).negate(), 0).mul(1.6).add(0.14)).mul(smoothstep(75, 30, d));
  const w = U.boomPos.sub(p), r2 = dot(w, w), boom = U.boomCol.mul(float(1).div(r2.mul(0.6).add(9))).mul(max(dot(n, w.div(r2.max(0.01).sqrt())), 0).mul(0.75).add(0.25));      // blasts, muzzle flashes, energy beams
  return pool.add(vec3(1, 0.93, 0.8).mul(beam)).mul(U.night).add(boom);
};
// (dense: things made of many small triangles, leaves above all, look the town's light up once per corner and not in every pixel)
export function lit(m, ao = null, n, dense = false, floor = false) { const at = dense ? (x) => varying(x) : (x) => x, bo = at(bounced(n, floor)), sky = at(townAO(n)), e = diffuseColor.rgb.mul(at(nightLight(n)).add(ao ? bo.mul(ao) : bo)); m.emissiveNode = m.emissiveNode ? m.emissiveNode.add(e) : e; m.aoNode = ao ? sky.mul(ao) : sky; m.receivedShadowNode = received; return m; }
// models that come from other modules (cars, people, props) get the same town light
const dressed = new WeakSet();
// phones run out of memory long before they run out of speed: the maps that come inside vehicle files are halved there before they reach the GPU
const slimmed = new WeakSet(); function slim(t, cap) { const im = t && t.image, w = im && (im.naturalWidth || im.width); if (!t || !t.source || slimmed.has(t.source) || !w || w <= cap || t.isDataTexture || t.isCompressedTexture || t.isRenderTargetTexture || t.isVideoTexture) return; if (!(im instanceof HTMLImageElement || (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap))) return; slimmed.add(t.source); const k = cap / w, c = canvas(cap, Math.max(1, Math.round((im.naturalHeight || im.height) * k))); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; if (im.close) im.close(); }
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
export async function pixels(url, w, h) { const im = new Image(); im.decoding = 'async'; im.src = url; await im.decode(); w ||= im.naturalWidth; h ||= im.naturalHeight; const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h); }
export async function tex2D(url, { srgb = false, aniso = 4, repeat = false, cap = 0 } = {}) {
  const im = new Image(); im.src = url; await im.decode(); let src = im;
  if (cap && im.naturalWidth > cap) { const k = cap / im.naturalWidth; src = canvas(cap, Math.round(im.naturalHeight * k)); src.getContext('2d').drawImage(im, 0, 0, src.width, src.height); }
  const t = new THREE.Texture(src); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
}
// images with alpha as raw data: a canvas or an <img> upload may multiply the colour by the alpha
export async function texRaw(url, { srgb = false, aniso = 4, w, h } = {}) { const b = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : {}) }); const t = new THREE.Texture(b); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
export async function texArray(urls, size, { srgb = false, aniso = 4 } = {}) {
  const data = new Uint8Array(size * size * 4 * urls.length); await Promise.all(urls.map(async (u, i) => data.set((await pixels(u, size, size)).data, i * size * size * 4)));
  const t = new THREE.DataArrayTexture(data, size, size, urls.length); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export async function bin(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); let b = await r.arrayBuffer(); const h = new Uint8Array(b, 0, 2);
  if (h[0] === 0x1f && h[1] === 0x8b) { if (typeof DecompressionStream !== 'undefined') b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); else { const { gunzipSync } = await import('three/addons/libs/fflate.module.js'); const u = gunzipSync(new Uint8Array(b)); b = u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); } }
  return b;
}
export const json = async (u) => (await fetch(u)).json();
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
