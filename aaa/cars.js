// The town's cars (blender/cars.py): hatchback, saloon, SUV and the old round taxi. Each is one body and one set of panes in two levels of detail, drawn many at a
// time: lacquer over any paint, road dust that gathers low down, wheels that roll and steer, somebody at the wheel, lamps that burn after dark.
import { THREE, U, TOUCH, RICH, asset, bin, json, tex2D, texRaw, unpackMesh, lit, toView } from './core.js';
import { lampMesh } from './fleet.js';
import { Fn, If, attribute, texture, uv, varying, uniform, vec3, vec4, float, mix, select, smoothstep, clamp, max, abs, dot, sin, cos, sign, cross, normalize, pow, atan, reflect, vec2, faceDirection, positionGeometry, normalGeometry, positionWorld, cameraPosition, mx_noise_float } from 'three/tsl';

let pack = null; const blank = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; }, art = texture(blank()), kind = texture(blank()), line = texture((() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })());
const load = () => (pack ||= Promise.all([bin(asset('models/cars.bin.gz')), json(asset('models/cars.json')), tex2D(asset('tex/car_a.webp'), { srgb: true, aniso: 8 }), tex2D(asset('tex/car_m.webp'), { aniso: 4 }), texRaw(asset('tex/skyline.webp'), { srgb: true, aniso: 1 })]).then(([b, man, a, m, l]) => { art.value = a; kind.value = m; l.wrapS = THREE.RepeatWrapping; line.value = l; const geo = {}; return { cars: man.cars, geo: (n) => (geo[n] ||= unpackMesh(b, man.meshes[n])) }; }).catch((e) => { pack = null; throw e; }));
// the car the game means by each of its names
export const CAR = { car: 'hatch', sedan: 'saloon', suv: 'suv', taxi: 'taxi', auto: 'tuk', erick: 'erick', tempo: 'tempo', lorry: 'lorry', tractor: 'tractor', trolley: 'trolley', mini: 'mini' }, ofCar = async (name) => (await load()).cars[name];
const LAMPS = { hatch: [[0.60, 0.66, 1.80], [0.66, 0.92, -1.84]], saloon: [[0.62, 0.65, 2.06], [0.62, 0.86, -2.13]], suv: [[0.70, 0.86, 2.13], [0.80, 0.97, -2.15]], taxi: [[0.575, 0.735, 2.10], [0.635, 0.76, -2.05]],
  tuk: [[0.001, 0.735, 1.20], [0.52, 0.70, -1.31]], erick: [[0.001, 0.765, 1.27], [0.41, 0.515, -1.31]], tempo: [[0.33, 0.86, 1.71], [0.62, 0.71, -1.66]], lorry: [[0.80, 1.17, 3.95], [0.98, 0.86, -4.07]], tractor: [[0.115, 1.055, 1.36], [0.76, 1.16, -1.26]], trolley: [[0.0, -9, 0], [0.71, 0.82, -2.10]], mini: [[0.575, 0.855, 1.80], [0.66, 0.53, -1.85]] };
const CAB = [0xe9e4d4, 0xf0eee6, 0x17181a, 0xe9e4d4].map((h) => new THREE.Color(h)); // what these come painted in, whatever colour the traffic gives them
const tints = (...h) => h.map((x) => new THREE.Color(x)), COATS = { taxi: CAB, tuk: tints(0x14161a, 0x14161a, 0x0e3b2a, 0xc98e12, 0x14161a), erick: tints(0x0c5c56, 0x8f1318, 0x164a8c, 0xe6e3da, 0x2f7a34), tempo: tints(0xe4e0d4, 0xe4e0d4, 0x1d3f74, 0x2a5a3a), lorry: tints(0xc2410f, 0xd9930f, 0x173f86, 0xa8181c, 0x0f5d40), tractor: tints(0xa81217, 0xa81217, 0x1a4b9a, 0x1f6a34), trolley: tints(0xffffff), mini: tints(0xe9e7e1, 0xe9e7e1, 0xb9bdc0, 0xcfae2a, 0x274d86) };
export const hue = (name, c) => { const L = COATS[name]; return L && c ? L[Math.round((c.r * 7 + c.g * 11 + c.b * 5) * 40) % L.length] : c; };

// ---- wheels turn about their axles, the front ones steer, and whoever drives gets out when the car is left. K: front axle, rear axle, radius, half the track
const id = () => attribute('tcol', 'vec4').g.mul(8);
export const pose = (p, n, K, turn, steer, crew) => {
  const t = id(); If(t.greaterThan(0.5).and(t.lessThan(2.5)), () => {
    const front = t.lessThan(1.5), zc = select(front, K.x, K.y).toVar(), tn = select(attribute('tcol', 'vec4').b.greaterThan(0.01), turn.mul(0.5), turn).toVar(), c = cos(tn).toVar(), s = sin(tn).toVar(), a = select(front, steer, float(0)).toVar(), own = attribute('tcol', 'vec4').b.mul(1.25).toVar(), rad = select(own.greaterThan(0.01), own, K.z).toVar(), ca = cos(a).toVar(), sa = sin(a).toVar(), xc = sign(p.x).mul(K.w).toVar();
    const roll = (v) => vec3(v.x, v.y.mul(c).sub(v.z.mul(s)), v.y.mul(s).add(v.z.mul(c))), yaw = (v) => vec3(v.x.mul(ca).add(v.z.mul(sa)), v.y, v.z.mul(ca).sub(v.x.mul(sa))), o = vec3(xc, rad, zc);
    p.assign(yaw(roll(p.sub(o)).toVar()).toVar().add(o)); n.assign(yaw(roll(n).toVar()).toVar());
  }); // (3: the single wheel in front, 5: what turns with the handlebar; a wheel of another size brings its own radius)
  If(t.greaterThan(2.5).and(t.lessThan(3.5)).or(t.greaterThan(4.5)), () => {
    const o = vec3(0, K.z, K.x), ca = cos(steer).toVar(), sa = sin(steer).toVar(), c = cos(turn).toVar(), s = sin(turn).toVar(), yaw = (v) => vec3(v.x.mul(ca).add(v.z.mul(sa)), v.y, v.z.mul(ca).sub(v.x.mul(sa))), roll = (v) => select(t.lessThan(3.5), vec3(v.x, v.y.mul(c).sub(v.z.mul(s)), v.y.mul(s).add(v.z.mul(c))), v);
    p.assign(yaw(roll(p.sub(o)).toVar()).toVar().add(o)); n.assign(yaw(roll(n).toVar()).toVar());
  }); If(t.greaterThan(3.5).and(t.lessThan(4.5)), () => { p.assign(mix(vec3(0, K.z, 0), p, crew)); });
};
// ---- what the surface is like at each point, before any damage. dirt: how dusty this car is
export function surface(paint, dirt, brake) {
  const q = uv(), T = art.sample(q).rgb, M = kind.sample(q).rgb, on = M.r, y = varying(positionGeometry.y, 'vCarY'), up = varying(normalGeometry.y, 'vCarUp'), cloud = varying(mx_noise_float(positionGeometry.mul(2.7)).mul(0.5).add(0.5), 'vCarCloud'), ao = varying(attribute('tcol', 'vec4').r, 'vCarAO');
  const spots = TOUCH ? cloud : mx_noise_float(positionWorld.mul(0).add(varying(positionGeometry, 'vCarP')).mul(31)).mul(0.5).add(0.5), low = smoothstep(0.66, 0.10, y), film = low.mul(cloud.mul(0.8).add(0.18)).mul(spots.mul(0.5).add(0.75)).add(smoothstep(0.55, 1, up).mul(cloud).mul(0.16)).mul(dirt).mul(float(1).sub(U.wet.mul(0.7))).mul(on.mul(0.3).add(0.7)).clamp(0, 0.7);
  const lamp = q.y.lessThan(0.125), head = q.x.lessThan(0.625), t2 = T.mul(T), glow = select(lamp, select(head, t2.mul(U.night.mul(7).add(0.10)), t2.mul(vec3(1.4, 0.5, 0.3)).mul(U.night.mul(1.5).add(brake.mul(4)))), vec3(0));
  return { on, ao, color: mix(mix(T, paint.mul(0.72), on), vec3(0.24, 0.175, 0.115), film), rough: mix(M.g, float(0.93), film), metal: M.b.add(on.mul(0.22)).mul(film.oneMinus()), coat: on.mul(film.mul(1.15).oneMinus().clamp(0, 1)), glow: glow.mul(film.oneMinus()) };
}
// what shines in lacquer and glass besides the sky: the town's skyline and the ground (aaa/assets/tex/skyline.webp), sliding by as the car moves. w: how much of the sky it hides
export const mirrored = (n, blur = 0) => {
  const v = normalize(positionWorld.sub(cameraPosition)), r = reflect(v, n), k = pow(clamp(dot(v, n).negate(), 0, 1).oneMinus(), 4).mul(0.92).add(0.075), e = r.y.mul(0.40), a = atan(r.x, r.z).mul(0.1591549).add(positionWorld.x.add(positionWorld.z).mul(0.0042));
  const s = line.sample(vec2(a, float(0.2793).sub(e).div(0.3142).clamp(0.01, 0.97))).level(float(1.1).add(blur)), c = mix(s.rgb, vec3(0.16, 0.115, 0.075), smoothstep(0.02, -0.10, r.y)), w = max(s.a, smoothstep(0.01, -0.05, r.y)), light = U.fogColor.mul(1.15).add(U.sunColor.mul(U.night.oneMinus()).mul(0.12));
  return vec4(c.mul(light).mul(w).add(U.fogColor.mul(w.oneMinus()).mul(0.18)).mul(k), w);
};
// panes: a dark film, more of the sky and the town in them at a flat angle
export const pane = (n) => { const f = pow(clamp(dot(normalize(cameraPosition.sub(positionWorld)), n), 0, 1).oneMinus(), 3); return mix(float(0.62), float(0.97), f); };

let BODY = null, GLASS = null, SHADE = null; const Z = new THREE.Vector4(), perCar = () => { const u = uniform(new THREE.Vector4()); u.onObjectUpdate(({ object }) => { u.value.copy(object.userData.K || Z); }); return u; };
function placed(m, name) {
  const at = attribute('at', 'vec4'), rot = attribute('rot', 'vec4'), ex = attribute('ex', 'vec4'), K = perCar(), vN = varying(vec3(0, 1, 0), name), spin = (v) => v.add(cross(rot.xyz, cross(rot.xyz, v).add(v.mul(rot.w))).mul(2));
  m.positionNode = Fn(() => { const p = positionGeometry.toVar(), n = normalGeometry.toVar(); if (name !== 'vShadeN') pose(p, n, K, at.w, ex.x, ex.y); vN.assign(spin(n)); return spin(p).add(at.xyz); })(); return normalize(vN).mul(faceDirection);
}
function materials() {
  if (BODY) return; const ex = varying(attribute('ex', 'vec4'), 'vCarX');
  BODY = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }); BODY.name = 'CarBody'; BODY.userData.car = 'body'; BODY.clearcoat = 1; BODY.clearcoatRoughness = 0.035; { const n = placed(BODY, 'vCarN'), s = surface(varying(attribute('paint', 'vec3'), 'vCarPaint'), ex.z, ex.w); BODY.colorNode = vec4(s.color, 1); BODY.roughnessNode = s.rough; BODY.metalnessNode = s.metal; const g = mirrored(n, 0.6); BODY.clearcoatNode = s.coat.mul(g.w.mul(0.75).oneMinus()); BODY.normalNode = toView(n); BODY.clearcoatNormalNode = BODY.normalNode; BODY.emissiveNode = s.glow.add(g.rgb.mul(max(s.coat, s.metal.mul(s.on.oneMinus()).mul(4))).mul(1.6)); lit(BODY, s.ao, n); }
  GLASS = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false }); GLASS.name = 'CarGlass'; GLASS.userData.car = 'glass'; { const n = placed(GLASS, 'vPaneN'); GLASS.colorNode = vec4(vec3(0.012, 0.016, 0.017), 1); GLASS.opacityNode = pane(n); GLASS.roughnessNode = float(0.03); GLASS.metalnessNode = float(0); GLASS.normalNode = toView(n); const g = mirrored(n); GLASS.emissiveNode = g.rgb.mul(2.0); lit(GLASS, g.w.mul(0.8).oneMinus(), n); }
  SHADE = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); placed(SHADE, 'vShadeN'); { const d = abs(uv().mul(2).sub(1)); SHADE.colorNode = vec4(0, 0, 0, smoothstep(1, 0.5, d.x).mul(smoothstep(1, 0.66, d.y)).mul(0.66)); }
}
// ---- who sees them: set once per frame, before the fleets are drawn
const view = { x: 0, z: 0, dx: 0, dz: 1, near: RICH ? 24 : 13 }, D = new THREE.Vector3(); export function carsSeenBy(camera) { camera.getWorldDirection(D); const l = Math.hypot(D.x, D.z) || 1; view.x = camera.position.x; view.z = camera.position.z; view.dx = D.x / l; view.dz = D.z / l; view.flat = l; }
export async function makeCars(scene, name, count, { parked = false, dirt = 0.6 } = {}) {
  const P = await load(), info = P.cars[name]; materials(); const size = [info.body[0], info.body[1], info.size[2]], K = new THREE.Vector4(info.axles[0], info.axles[1], info.r, info.track), meshes = [], buf = () => { const b = {}; for (const [k, n] of [['at', 4], ['rot', 4], ['ex', 4], ['paint', 3]]) { b[k] = new THREE.InstancedBufferAttribute(new Float32Array(count * n), n); b[k].setUsage(THREE.DynamicDrawUsage); } return b; };
  const mk = (src, mat, B, shadow, order = 0) => { const g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv', 'tcol']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.userData.plain = src; for (const k in B) g.setAttribute(k, B[k]); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.renderOrder = order; m.visible = false; m.userData.K = K; scene.add(m); meshes.push(m); return m; };
  const A = buf(), B = buf(), C = buf(), near = [mk(P.geo(name + '_body'), BODY, A, true), mk(P.geo(name + '_glass'), GLASS, A, false, 2)], far = [mk(P.geo(name + '_far_body'), BODY, B, true), mk(P.geo(name + '_far_glass'), GLASS, B, false, 2)];
  const flat = new THREE.PlaneGeometry(size[0] * 1.32, size[2] * 1.12).rotateX(-Math.PI / 2).translate(0, 0.012, 0), shade = mk(flat, SHADE, C, false, 1), lamps = parked ? null : lampMesh(size, count, false, LAMPS[name]); if (lamps) { lamps.visible = false; scene.add(lamps); meshes.push(lamps); }
  const S = Array.from({ length: count }, () => ({ p: new THREE.Vector3(0, -50, 0), q: new THREE.Quaternion(), c: new THREE.Color(0.8, 0.8, 0.78), turn: 0, steer: 0, crew: parked ? 0 : 1, brake: 0, dirt })), E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
  const put = (b, k, s) => { b.at.setXYZW(k, s.p.x, s.p.y, s.p.z, s.turn); b.rot.setXYZW(k, s.q.x, s.q.y, s.q.z, s.q.w); b.ex.setXYZW(k, s.steer, s.crew, s.dirt, s.brake); b.paint.setXYZ(k, s.c.r, s.c.g, s.c.b); }, send = (ms, b, n) => { for (const m of ms) { m.visible = n > 0; m.geometry.instanceCount = n; } if (n) for (const k in b) { const a = b[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };
  const f = {
    car: name, info, count, size, meshes, glb: true, paintable: true, stored: [], hue: (c) => hue(name, c), wreckMeshes: near, K,
    set(i, x, y, z, yaw, lean = 0, turn = 0, steer = 0, brake = 0) { const s = S[i]; s.p.set(x, y, z); s.q.setFromEuler(E.set(0, yaw, lean)); s.turn = turn % 6.283185; s.steer = steer; s.brake = brake; s.dirt = dirt * (0.55 + 0.75 * ((Math.abs(Math.sin(i * 12.9898 + 4)) * 43758.5) % 1)); },
    place(p, q, turn = 0, steer = 0, crew = 1, brake = 0) { const s = S[0]; s.p.copy(p); s.q.copy(q); s.turn = turn % 6.283185; s.steer = steer; s.crew = crew; s.brake = brake; s.dirt = dirt; },
    tint(i, c) { S[i].c.copy(hue(name, c)); },
    // the first n are there: those close by in full detail, the others plainer, those behind the camera not at all
    draw(n) { let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const s = S[i], x = s.p.x - view.x, z = s.p.z - view.z, d = Math.hypot(x, z); if (d > 16 && view.flat > 0.35 && x * view.dx + z * view.dz < -0.15 * d) continue; if (d < view.near) put(A, a++, s); else put(B, b++, s); put(C, c, s); if (lamps) lamps.setMatrixAt(c, M.compose(s.p, s.q, ONE)); c++; } send(near, A, a); send(far, B, b); send([shade], C, c); if (lamps) { lamps.visible = c > 0; lamps.count = c; lamps.instanceMatrix.needsUpdate = true; } f.shown = [a, b]; },
    hide(i) { S[i].p.y = -50; }, commit() { f.draw(count); },
  }; for (let i = 0; i < count; i++) f.tint(i, S[i].c); return f;
}
