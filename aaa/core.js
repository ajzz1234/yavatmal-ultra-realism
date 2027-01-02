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
// CLOSED: the phone closed the game last time in the middle of playing (there was no goodbye). One lighter start follows; a new version of the game forgets the old one's falls
export const CLOSED = TOUCH && /^[12]$/.test(note.get('open') || ''); if (CLOSED) { if (note.get('open') === '2') keepLean.set(); note.set('light', Date.now()); note.set('lightb', BUILD); note.set('open', null); }
export const RICH = !TOUCH || (Q.get('rich') !== '0' && (navigator.deviceMemory || 0) >= 6 && !startLean && (note.get('lightb') !== BUILD || Date.now() - (+note.get('light') || 0) > 3 * 864e5));
if (TOUCH) { const mark = RICH ? '1' : '2'; note.set('open', mark); addEventListener('pagehide', () => note.set('open', null)); addEventListener('pageshow', () => note.set('open', mark)); document.addEventListener('visibilitychange', () => note.set('open', document.hidden ? null : mark)); }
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
  key: uniform(new THREE.Vector3(0, 0, 0)), keyDir: uniform(new THREE.Vector3(0, 0, 1)),      // the lamp beside the lens that lifts faces (post.js sets it, people3d.js shows it)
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
// (the app: what the first map had drawn freely here, and the whole town now has in its true shape: the bus stand, the hall beside the Collector's office. blender/metro_core.py reads this line)
const GONE = METRO ? [[55.5, 122, -609, -546.2], [148.3, 179.5, 23.5, 57]] : [], FELL = METRO ? [[52, 126, -613, -543], [145.5, 191, 15.5, 53.5]] : [];
// (and single plots, turned: big houses of the centre the first map did not know, and the sheds that stood in their place: x, z, angle, half the width, half the depth. blender/metro_hand.json, blender/metro_core.py)
export const NEWB = METRO ? [[657.9,-988.7,-0.053,7.3,10.7],[634.3,-981.7,0.0,8.8,7.8],[639.6,-951.1,0.017,38.9,4.5],[596.0,-950.6,1.65,3.6,7.8],[-74.7,-217.0,-0.241,11.0,24.6],[-57.0,-261.0,-0.277,16.4,14.8],[-484.5,-541.1,-0.217,22.6,6.0],[-497.4,-561.2,-0.183,6.4,8.2],[-476.6,-572.0,-0.249,18.9,5.8],[-471.8,-565.5,1.496,3.6,3.1],[241.7,-468.3,0.108,18.1,15.6],[251.8,-485.8,-2.999,5.6,7.3],[244,-485.4,-2.985,3.0,4.2],[221.6,-500.3,0.211,23.6,4.0],[203.1,-485.3,-1.394,10.4,3.0],[170.3,-780.5,0.33,11.1,8.0],[198.3,-127.3,0.0,18.9,8.6],[29.0,-1004.1,-0.133,10.3,11.7],[95.3,-1004.7,-0.214,9.2,11.9],[659.0,-165.5,0.579,14.8,12.2],[129.7,537.6,-0.05,9.7,12.8],[338.2,-403.8,-0.062,7.8,14.2],[-421.0,-428.0,0.204,15.4,8.3],[74.6,56.9,0.019,10.2,14.8],[84.2,46.5,1.429,3.4,2.7],[99.4,65.1,-0.025,7.8,9.5],[267.7,-385.0,-0.261,25.6,24.0],[255.3,-412.2,-0.379,5.3,5.3],[279.1,-359.9,1.161,5.4,6.0],[297.3,-398,-0.374,3.5,6.6],[291.2,-373.4,-3.064,2.2,3.2],[-74.9,91.5,-0.067,10.2,8.4],[152.6,-1014.3,-0.277,12.4,9.6],[161.6,-1004.7,-2.217,7.0,2.0],[-315.2,-855.4,-0.175,8.4,21.9],[-451.3,-366.8,-0.08,9.8,11.8],[-461.5,-354.1,-1.635,5.6,5.3],[-450.8,-353.5,-1.635,5.6,5.3],[-481.1,-390.1,-0.14,8.3,17.4],[-494.5,-378.3,-1.63,6.0,5.4],[-519.6,-189.3,-0.068,21.4,10.2]] : [];
const plot = (x, z, m = 0) => NEWB.some(([a, b, t, w, d]) => { const u = x - a, v = z - b; if (Math.abs(u) + Math.abs(v) > 90) return false; const c = Math.cos(t), s = Math.sin(t); return Math.abs(u * c - v * s) < w + m && Math.abs(u * s + v * c) < d + m; });
export const cut = (x, z, r) => NEWB.some(([a, b, , w, d]) => Math.max(Math.abs(x - a), Math.abs(z - b)) < r + Math.hypot(w, d));      // (does a square of the old map touch one of them?)
// (and a whole quarter, along its streets: Gandhi Nagar, Lakadganj, Shastri Nagar, Gawalipura and Nehru Nagar, built like the rest of the town from its true outlines)
export const HOOD = METRO ? [[-64.9,418.4],[-75.0,385.2],[-148.1,459.3],[-163.7,447.0],[-182.0,435.3],[-182.5,435.6],[-183.3,435.7],[-192.4,433.2],[-202.1,431.9],[-231.5,423.3],[-232.3,422.7],[-239.3,420.3],[-240.1,421.0],[-241.1,421.0],[-247.8,418.8],[-248.6,418.1],[-257.8,415.6],[-258.7,414.8],[-258.7,413.6],[-262.7,412.2],[-273.1,409.5],[-273.8,409.0],[-274.2,408.2],[-287.4,404.2],[-288.4,403.3],[-299.5,399.4],[-300.5,399.5],[-312.1,395.8],[-313.0,395.1],[-313.9,397.6],[-314.5,398.2],[-315.2,398.3],[-327.5,394.6],[-328.3,393.9],[-328.6,393.0],[-327.6,389.7],[-353.8,380.7],[-354.8,383.0],[-355.5,383.4],[-356.4,383.3],[-365.7,379.9],[-366.2,379.3],[-366.3,378.5],[-365.3,375.7],[-371.3,373.7],[-372.1,373.8],[-372.7,374.1],[-399.4,364.9],[-400.2,366.9],[-400.7,367.3],[-401.4,367.4],[-408.8,365.2],[-409.6,364.7],[-409.9,363.8],[-409.3,361.4],[-413.0,360.1],[-413.8,360.9],[-414.8,361.1],[-423.6,358.3],[-424.1,358.0],[-424.5,357.3],[-424.4,355.9],[-453.3,345.2],[-435.3,289.1],[-444.7,292.9],[-445.0,294.5],[-445.8,295.2],[-446.6,295.4],[-449.5,294.8],[-459.8,299.0],[-460.8,299.9],[-465.0,299.8],[-473.6,300.8],[-497.8,295.5],[-515.0,288.9],[-519.0,287.0],[-521.2,286.5],[-521.8,286.1],[-522.1,285.5],[-526.1,283.9],[-526.8,283.2],[-529.2,282.7],[-530.0,281.6],[-534.0,279.7],[-542.9,276.4],[-544.6,276.1],[-545.2,275.6],[-548.9,274.2],[-550.8,273.8],[-551.5,273.3],[-568.7,267.0],[-589.2,257.1],[-583.9,245.2],[-580.0,240.9],[-584.3,238.6],[-588.2,237.6],[-588.8,237.0],[-589.1,236.1],[-590.1,235.6],[-596.5,233.9],[-597.4,233.1],[-606.5,230.1],[-601.5,202.0],[-571.2,139.9],[-535.3,159.5],[-529.6,148.1],[-524.9,120.0],[-516.7,50.6],[-513.5,15.0],[-561.9,20.3],[-609.3,15.1],[-613.3,13.9],[-618.5,13.2],[-619.3,12.7],[-619.6,12.0],[-630.6,8.6],[-644.0,11.6],[-715.0,-4.2],[-741.8,-7.8],[-752.2,29.8],[-763.3,48.3],[-775.5,84.1],[-779.8,83.4],[-780.5,83.8],[-781.2,83.9],[-784.5,82.7],[-790.7,81.7],[-791.3,82.4],[-792.4,82.6],[-797.9,80.6],[-810.8,78.6],[-811.3,78.9],[-812.1,79.0],[-815.8,78.2],[-821.6,80.3],[-823.1,80.2],[-824.0,81.1],[-847.8,74.7],[-893.5,67.4],[-879.0,-5.3],[-877.2,-12.1],[-868.6,-36.3],[-909.2,-54.8],[-911.7,-5.6],[-923.9,47.5],[-928.0,59.8],[-977.0,61.6],[-977.0,49.6],[-982.7,50.0],[-984.9,50.7],[-986.9,51.9],[-988.6,53.4],[-990.6,56.2],[-991.5,58.3],[-991.9,60.6],[-992.0,860.0],[-991.5,863.5],[-990.6,865.7],[-989.3,867.6],[-986.7,870.0],[-983.5,871.5],[-980.0,872.0],[-103.1,872.0],[-99.7,871.5],[-97.6,870.7],[-95.7,869.4],[-94.0,867.9],[-92.2,865.0],[-91.4,862.9],[-90.5,857.0],[-102.7,857.0],[-64.3,594.2],[-61.9,437.4]] : [], HB = HOOD.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [1e9, -1e9, 1e9, -1e9]);
export const hood = (x, z) => { if (x < HB[0] || x > HB[1] || z < HB[2] || z > HB[3]) return false; let c = false; for (let i = 0, j = HOOD.length - 1; i < HOOD.length; j = i++) { const [a, b] = HOOD[i], [e, f] = HOOD[j]; if ((b > z) !== (f > z) && x < (e - a) * (z - b) / (f - b) + a) c = !c; } return c; };
// One house of the old middle stood across a road, the co-operative bank on Mahadev Mandir Road: it now stands beside it, its front to the road (both games; MAP.lm in realmap.js says the same).
// shifted: where a point of it has gone, and by how much it is turned; null for everything else
const SHIFT = [[-346, -392, -1.571, 11.95, 7.9, -348, -399, -0.79]];
export const shifted = (x, z) => { for (const [a, b, t, w, d, a1, b1, t1] of SHIFT) { const p = x - a, q = z - b; if (Math.abs(p) + Math.abs(q) > 30) continue; const c = Math.cos(t), s = Math.sin(t), u = p * c - q * s, v = p * s + q * c; if (Math.abs(u) > w || Math.abs(v) > d) continue; const e = Math.cos(t1), f = Math.sin(t1); return [a1 + u * e + v * f, b1 - u * f + v * e, t1 - t]; } return null; };
// (one half of the open drain at Apsara Talkies: in the whole town a road runs there, and the water and its walls lay in the middle of it)
const drain = (x, z) => { if (!METRO) return false; const p = x + 487.55, q = z - 185.72, c = -0.99077, s = -0.13556; return Math.abs(p * c - q * s) < 9.1 && Math.abs(p * s + q * c) < 2.6; };
export const gone = (x, z) => drain(x, z) || GONE.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) || plot(x, z) || hood(x, z), felled = (x, z) => FELL.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) || plot(x, z, 1.2) || hood(x, z);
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

// ---- the true colours of a picture. Samsung Internet's dark mode dims every picture that a page hands to the graphics chip, also those that hold no colours at all but shine, shade and bumps:
// people turned into dark metal, the noon sky into dusk. It does not touch plain numbers. So there (and wherever `dimmed` finds a picture changed) each one is read into numbers first and
// those are handed over. ?bytes=1 does it in any browser, ?bytes=0 never
export const PLAIN = { on: Q.has('bytes') ? Q.get('bytes') !== '0' : /SamsungBrowser/i.test(navigator.userAgent), n: 0, seen: Q.has('bytes') || /SamsungBrowser/i.test(navigator.userAgent) };
const exact = new WeakMap(), paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const numbers = (b) => { const w = b.naturalWidth || b.width, h = b.naturalHeight || b.height; if (b instanceof HTMLCanvasElement) { const g = b.getContext('2d'); return g && g.getImageData(0, 0, w, h).data; } const c = paper(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; c.width = c.height = 0; return d; };
for (const P of [self.WebGL2RenderingContext && WebGL2RenderingContext.prototype]) if (P) for (const f of ['texImage2D', 'texSubImage2D', 'texSubImage3D']) {
  const send = P[f]; P[f] = function (...a) {
    const s = a[a.length - 1]; if (!PLAIN.on || !s || typeof s !== 'object' || a[a.length - 2] !== 5121 || a[a.length - 3] !== 6408 || !(s instanceof ImageBitmap || s instanceof HTMLImageElement || s instanceof HTMLCanvasElement)) return send.apply(this, a);
    let d = null; try { d = exact.get(s) || numbers(s); } catch (e) { console.warn('picture as numbers', e); } if (!d) return send.apply(this, a);
    const w = s.naturalWidth || s.width, h = s.naturalHeight || s.height, own = s instanceof ImageBitmap, flip = own && this.getParameter(this.UNPACK_FLIP_Y_WEBGL), mul = own && this.getParameter(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL); d = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    if (flip) this.pixelStorei(this.UNPACK_FLIP_Y_WEBGL, false); if (mul) this.pixelStorei(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);      // (the browser ignores both for an ImageBitmap)
    if (f === 'texImage2D' && a.length === 6) send.call(this, a[0], a[1], a[2], w, h, 0, a[3], a[4], d); else if (f === 'texSubImage2D' && a.length === 7) send.call(this, a[0], a[1], a[2], a[3], w, h, a[4], a[5], d); else send.apply(this, [...a.slice(0, -1), d]);
    if (flip) this.pixelStorei(this.UNPACK_FLIP_Y_WEBGL, true); if (mul) this.pixelStorei(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); PLAIN.n++;
  };
}
// A canvas forgets the colour of a clear pixel, and some pictures keep a mask in the alpha: the same file without its alpha part gives the colours, the whole one the alpha
async function opaque(blob) {
  const v = new DataView(await blob.arrayBuffer()), id = (o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)); if (v.byteLength < 30 || id(0) !== 'RIFF' || id(8) !== 'WEBP' || id(12) !== 'VP8X' || !(v.getUint8(20) & 16)) return null;
  for (let o = 12; o + 8 <= v.byteLength;) { const n = v.getUint32(o + 4, true); if (id(o) === 'VP8 ') { const h = new DataView(new ArrayBuffer(12)); h.setUint32(0, 0x52494646); h.setUint32(4, 4 + 8 + n + (n & 1), true); h.setUint32(8, 0x57454250); return new Blob([h.buffer, new Uint8Array(v.buffer, o, 8 + n + (n & 1))], { type: 'image/webp' }); } o += 8 + n + (n & 1); }
  return null;
}
async function keepExact(blob, b) { const o = await opaque(blob); if (!o || !unpack) return; const c = await unpack(o, { ...RAW, resizeWidth: b.width, resizeHeight: b.height, resizeQuality: 'high' }), d = numbers(c), m = numbers(b); c.close(); for (let i = 3; i < d.length; i += 4) d[i] = m[i]; exact.set(b, d); }
// is this browser one of those? One picture goes to a graphics chip of its own and is read back
function dimmed(b) {
  PLAIN.seen = true; try {
    const g = paper(1, 1).getContext('webgl2'); if (!g) return; const w = Math.min(b.width, 64), h = Math.min(b.height, 64), x = (b.width - w) >> 1, y = (b.height - h) >> 1, c = paper(b.width, b.height), q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(b, 0, 0); const want = q.getImageData(x, y, w, h).data, got = new Uint8Array(w * h * 4);
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, b); g.bindFramebuffer(g.FRAMEBUFFER, g.createFramebuffer()); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, g.getParameter(g.TEXTURE_BINDING_2D), 0); g.readPixels(x, y, w, h, g.RGBA, g.UNSIGNED_BYTE, got);
    let off = 0; for (let i = 0; i < got.length; i++) if (i % 4 < 3) off += Math.abs(got[i] - want[i]); off /= w * h * 3; PLAIN.off = off; if (off > 6) { PLAIN.on = true; console.warn('this browser changes pictures', off.toFixed(1)); } const l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); c.width = 0;
  } catch (e) { console.warn('picture check', e); }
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
    files.pics++; files.big = Math.max(files.big, b.width * b.height); if (!PLAIN.seen && b.close && b.width >= 64 && !/^world\//.test(name) && !(await opaque(blob))) dimmed(b);
    if (w && h && (b.width !== w || b.height !== h)) { let c = null; if (unpack) try { c = await unpack(b, { ...RAW, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); } catch {} if (!c) { c = canvas(w, h); c.getContext('2d').drawImage(b, 0, 0, w, h); } free(b); b = c; }
    if (PLAIN.on && b.close) await keepExact(blob, b).catch((e) => console.warn('picture kept', name, e)); return b;
  });
  return got || picture(small, w, h);      // no room for the large one: its smaller copy
}
const free = (b) => { if (b.close) b.close(); else if (b.getContext) b.width = b.height = 0; };
export async function pixels(url, w, h) { const b = await picture(url); w ||= b.width; h ||= b.height; const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, w, h); const d = g.getImageData(0, 0, w, h); free(b); free(c); return d; }
// ---- the big set (blender/hd.py): the Android app brings every picture with four times as many pixels, in the format that the graphics chip reads by itself (ASTC). It takes the room of the
// ordinary ones and nothing has to be unpacked; where the chip or the files are missing, the ordinary pictures come
export const HD = { on: false, n: 0, mb: 0, list: {}, people: {}, max: 0, ready: null };
const FORM = { '4x4': THREE.RGBA_ASTC_4x4_Format, '5x5': THREE.RGBA_ASTC_5x5_Format, '6x6': THREE.RGBA_ASTC_6x6_Format, '8x8': THREE.RGBA_ASTC_8x8_Format };
const hdReady = HD.ready = (METRO && RICH && Q.get('hd') !== '0') ? (async () => {
  const g = canvas(1, 1).getContext('webgl2'); if (!g || !g.getExtension('WEBGL_compressed_texture_astc')) return; HD.max = g.getParameter(g.MAX_TEXTURE_SIZE); const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
  const r = await net(HOME + 'hd/list.json').catch(() => null); if (!r || !r.ok) return; const j = await r.json(); HD.list = j.files; HD.people = j.people || {}; HD.v = j.v; HD.on = true;
})().catch((e) => console.warn('big pictures', e)) : Promise.resolve();
export async function big(name) {      // 'tex/kit_a' -> a finished texture, or null
  await hdReady; const l = HD.list[name]; if (!l || Math.max(l[0], l[1]) > HD.max) return null;
  try {
    const b = await turn(() => grab(HOME + 'hd/' + name + '.tx?v=' + HD.v)), v = new DataView(b), n = v.getUint32(4, true); if (v.getUint32(0, false) !== 0x59545831) throw new Error('not a picture'); const m = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))); let o = 8 + n;
    const mips = m.levels.map(([w, h, k]) => { const d = new Uint8Array(b, o, k); o += k; return { data: d, width: w, height: h }; }), t = m.d ? new THREE.CompressedArrayTexture(mips, m.w, m.h, m.d, FORM[m.b]) : new THREE.CompressedTexture(mips, m.w, m.h, FORM[m.b]);
    t.colorSpace = m.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.onUpdate = () => { t.onUpdate = null; for (const p of t.mipmaps) p.data = null; }; t.needsUpdate = true; HD.n++; HD.mb += b.byteLength / 1048576; return t;
  } catch (e) { files.again.push('hd/' + name); console.warn('big picture', name, e); return null; }
}
export const bigBin = (name) => bin(HOME + 'hd/' + name + '?v=' + HD.v);
const bigOf = (url) => big(short(url).replace(/(_s)?\.webp$/, ''));
const skin = (src, srgb, aniso) => { const t = new THREE.Texture(src); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.onUpdate = () => { t.onUpdate = null; free(src); }; t.needsUpdate = true; return t; };
export async function tex2D(url, { srgb = false, aniso = 4, repeat = false, cap = 0 } = {}) {
  const hd = await bigOf(url); if (hd) { hd.anisotropy = aniso; if (repeat) hd.wrapS = hd.wrapT = THREE.RepeatWrapping; return hd; }
  let src = await picture(url); if (cap && src.width > cap) { const c = canvas(cap, Math.round(src.height * cap / src.width)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); free(src); src = c; }
  const t = skin(src, srgb, aniso); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// images with alpha as raw data: a canvas or an <img> upload may multiply the colour by the alpha
export async function texRaw(url, { srgb = false, aniso = 4, w, h } = {}) { const hd = await bigOf(url); if (hd) { hd.anisotropy = aniso; return hd; } return skin(await picture(url, w, h), srgb, aniso); }
export async function texArray(urls, size, { srgb = false, aniso = 4, all = '' } = {}) {
  const hd = all && await big(all); if (hd) { hd.wrapS = hd.wrapT = THREE.RepeatWrapping; hd.anisotropy = aniso; return hd; }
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
export function guard(el) { el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); console.error('graphics context lost'); if (TOUCH && RICH) { note.set('light', Date.now()); note.set('lightb', BUILD); if (!window.__up) { location.reload(); return; } } else keepLean.set(); trouble(null, 'The phone took the graphics memory back, so the game had to stop. Try again starts it with a lighter setting.'); }); }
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
