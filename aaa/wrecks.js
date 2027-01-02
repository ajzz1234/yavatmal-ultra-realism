// Crashed vehicles, drawn with their damage. Cars: the metal is pushed in by the graphics card (crumple zones, roof, bonnet, dents), panels and wheels that
// were torn off are gone and show the engine bay and the dark cabin behind them, glass goes white with cracks. Bikes: the fork folds back, the bars twist,
// the wheels buckle like a crisp, the tank is dented, and a hard blow tears the front wheel off. What comes off flies, rolls and stays lying (createParts).
import * as THREE from 'three/webgpu';
import {
  Fn, uniform, positionLocal, normalLocal, positionView, normalView, vec3, vec4, float, clamp, smoothstep, exp, sin, abs, sign, min, max, mix, dot, attribute,
  normalize, cross, dFdx, dFdy, select, varying, materialColor, mx_noise_float, mx_worley_noise_vec2, positionGeometry, normalGeometry, normalWorld, step,
} from 'three/tsl';
import { repaint } from './fleet.js';
import { pose, surface, mirrored, pane as film } from './cars.js';
import { moves } from './moves.js';
import { lit, grounded } from './core.js';
import { bikePaint } from './bikes.js';

// the original car's frame (sh_carmesh.js): front at +2.35 m, rear at -2.34 m, roof ≈ 1.40 m, half width 0.96 m
const ORIG = { halfL: 2.35, H: 1.40, halfW: 0.96 };
const Z4 = new THREE.Vector4();

function damageMaterial(src) {
  const isGlass = /glass|window|windshield|windscreen/i.test(src.name || '') || (src.transparent && (src.opacity ?? 1) < 0.9);
  const car = src.userData.car, gloss = src.isMeshPhysicalNodeMaterial && src.clearcoat > 0, m = gloss ? new THREE.MeshPhysicalNodeMaterial() : new THREE.MeshStandardNodeMaterial();
  for (const k of ['name', 'color', 'map', 'roughness', 'metalness', 'roughnessMap', 'metalnessMap', 'emissive', 'emissiveMap', 'emissiveIntensity',
    'aoMap', 'transparent', 'opacity', 'side', 'vertexColors', 'envMapIntensity', 'alphaTest', 'depthWrite']) {
    if (src[k] === undefined) continue;
    if (src[k] && src[k].isColor) m[k] = src[k].clone(); else m[k] = src[k];
  }
  // per-object damage (set from object.userData.dmg before each draw)
  const per = (key, i) => { const u = uniform(new THREE.Vector4()); u.onObjectUpdate(({ object }) => { const d = object.userData.dmg; u.value.copy(d ? (i === undefined ? d[key] : d[key][i]) : Z4); }); return u; };
  const uCrush = per('crush'), uCrush2 = per('crush2'), uDim = per('dim'), uBurn = per('burn'), uSpread = per('spread'), uPaint = per('paint');
  const uD = [0, 1, 2, 3].map((i) => per('dents', i)), uGone = per('gone'), uDoor = per('door'), uWh = per('wheelsOff'), uAx = per('axles'), uTurn = per('turn');

  const vDmg = varying(float(0), 'vDmg'), vQ = varying(positionGeometry.mul(vec3(float(ORIG.halfW).div(uDim.z), float(ORIG.H).div(uDim.y), float(ORIG.halfL).div(uDim.x))), 'vRestQ'), vL = varying(positionGeometry, 'vRestL'), vNy = varying(normalGeometry.y, 'vRestN');
  m.positionNode = Fn(() => {
    // into the original car's frame
    const k = vec3(float(ORIG.halfW).div(uDim.z), float(ORIG.H).div(uDim.y), float(ORIG.halfL).div(uDim.x));
    const p0 = positionLocal.toVar(); if (car) { const n0 = normalLocal.toVar(); pose(p0, n0, uAx, uTurn.x, uTurn.y, uTurn.z); normalLocal.assign(n0); }      // (the new cars' wheels still roll and steer, and somebody sits in them)
    const q = p0.mul(k).toVar();
    const dmg = float(0).toVar();
    // crumple zones (front, rear), folding as they shorten
    const cf = uCrush.x.mul(clamp(float(1).add(uCrush.z.mul(q.x).mul(0.8)), 0.3, 1.0));
    const cr = uCrush.y.mul(clamp(float(1).add(uCrush.w.mul(q.x).mul(0.8)), 0.3, 1.0));
    const pli = sin(q.z.mul(19).add(q.x.mul(3)).add(sin(q.x.mul(5).add(q.y.mul(3))).mul(2.2)).add(sin(q.z.mul(6.3)).mul(1.3)));
    const ZF = 1.10, LF = 1.25, ZR = -1.68, LR = 0.66;
    const tf = q.z.sub(ZF).div(LF), inF = q.z.greaterThan(ZF).and(cf.greaterThan(0));
    const zF = float(ZF).add(q.z.sub(ZF).mul(float(LF).sub(min(cf, LF * 0.62))).div(LF));
    const yF = q.y.add(cf.mul(0.16).mul(tf).mul(pli.mul(0.55).add(0.45)).mul(smoothstep(0.60, 0.86, q.y)));
    const xF = q.x.add(sign(q.x).mul(cf).mul(0.07).mul(tf).mul(sin(q.z.mul(17).add(q.y.mul(9))).mul(0.5).add(0.5)).mul(smoothstep(0.55, 0.92, abs(q.x))));
    const tr = float(ZR).sub(q.z).div(LR), inR = q.z.lessThan(ZR).and(cr.greaterThan(0));
    const zR = float(ZR).add(q.z.sub(ZR).mul(float(LR).sub(min(cr, LR * 0.60))).div(LR));
    const yR = q.y.add(cr.mul(0.14).mul(tr).mul(pli.mul(0.55).add(0.45)).mul(smoothstep(0.60, 0.86, q.y)));
    dmg.addAssign(select(inF, cf.mul(2.6).mul(smoothstep(0.0, 0.5, tf)), select(inR, cr.mul(3.2).mul(smoothstep(0.0, 0.5, tr)), float(0))));
    q.assign(select(inF, vec3(xF, yF, zF), select(inR, vec3(q.x, yR, zR), q)));
    // the roof caves in
    const roof = uCrush2.x, inRoof = roof.greaterThan(0).and(q.y.greaterThan(0.86)), troof = smoothstep(0.86, 1.25, q.y);
    const yRoof = float(0.86).add(q.y.sub(0.86).mul(float(0.46).sub(min(roof, 0.30))).div(0.46));
    const xRoof = q.x.add(sign(q.x).mul(roof).mul(0.10).mul(troof).mul(sin(q.z.mul(9)).mul(0.5).add(0.5)));
    dmg.addAssign(select(inRoof, roof.mul(3.0).mul(troof), float(0)));
    q.assign(select(inRoof, vec3(xRoof, yRoof, q.z), q));
    // bonnet and boot buckle
    const haut = smoothstep(0.74, 0.86, q.y).mul(float(1).sub(smoothstep(0.55, 0.95, abs(q.x))));
    const gf = q.z.sub(1.55).div(0.26), gr = q.z.add(1.95).div(0.22);
    const gond = haut.mul(uCrush2.y.mul(0.085).mul(exp(gf.mul(gf).negate())).add(uCrush2.z.mul(0.065).mul(exp(gr.mul(gr).negate()))));
    q.y.addAssign(gond); dmg.addAssign(gond.mul(6));
    // four dents: the metal goes back towards the heart of the body in irregular folds
    // (the new cars have metal enough to fold as sheet does: broad hollows with a few hard creases across them)
    const sheet = car ? (() => { const a = mx_noise_float(q.mul(vec3(3.1, 4.3, 2.7))), b = mx_noise_float(q.mul(vec3(5.2, 7.9, 5.9)).add(a.mul(1.6))); return a.mul(0.42).add(smoothstep(0.34, 0.0, abs(b)).mul(0.24)).add(0.70).toVar(); })() : null;
    uD.forEach((D, i) => {
      const r1 = [uSpread.x, uSpread.y, uSpread.z, uSpread.w][i];
      const qq = q.sub(D.xyz), kk = D.w.mul(exp(dot(qq, qq).mul(r1).negate()));
      const dir = select(D.y.greaterThan(1.0), vec3(0, -1, 0), normalize(vec3(D.x.negate(), 0.10, D.z.mul(-0.35)).add(1e-4)));
      const wob = sheet || sin(dot(q, vec3(17, 23, 13)).add(i * 1.7)).mul(sin(dot(q, vec3(-11, 7, 19)).add(i))).mul(0.28).add(0.72);
      q.addAssign(dir.mul(kk).mul(wob));
      dmg.addAssign(kk.mul(5));
    });
    vDmg.assign(min(dmg, 1.0));
    return q.div(k);
  })();
  // crumpled metal: faceted where it is dented, smooth elsewhere
  const flat = normalize(cross(dFdx(positionView), dFdy(positionView)));
  const flatN = select(dot(flat, positionView).greaterThan(0), flat.negate(), flat), S = car === 'body' ? surface(uPaint.xyz, float(0.6), float(0)) : null;
  m.normalNode = normalize(mix(normalView, flatN, clamp(vDmg.mul(1.6), 0, 1)));
  // paint: scratched and dulled by the damage, then soot; glass goes dark and crazed
  const soot = uBurn.x, grime = mx_noise_float(positionLocal.mul(3.1)).mul(0.5).add(0.5);
  const scratched = mix(S ? S.color : repaint(materialColor.rgb, uPaint.xyz), vec3(0.42, 0.42, 0.43), clamp(vDmg.mul(grime).mul(1.4), 0, 0.75).mul(S ? S.on.mul(0.9).add(0.1) : 1));
  // cracked glass: the dark, smooth surfaces above the waistline (of a car or a bus: on a rickshaw that is the cloth hood, on a bike the seat and the bars)
  const lum = dot(materialColor.rgb, vec3(0.2126, 0.7152, 0.0722)), pane = isGlass ? float(1) : car ? float(0) : smoothstep(0.86, 0.94, vQ.y).mul(float(1).sub(smoothstep(0.035, 0.11, lum))).mul(float(1).sub(smoothstep(0.80, 0.92, vNy))).mul(step(1.5, uDim.x)), W2 = mx_worley_noise_vec2(positionLocal.mul(21)), W1 = mx_worley_noise_vec2(positionLocal.mul(5.5)), crack = max(smoothstep(0.075, 0.01, W2.y.sub(W2.x)).mul(0.8), smoothstep(0.05, 0.0, W1.y.sub(W1.x))).mul(pane).mul(clamp(uBurn.y.mul(1.3), 0, 1));
  const broken = mix(scratched, vec3(0.62, 0.66, 0.68), crack);
  // burnt metal: black, going to rust and grey ash in patches
  const ash = smoothstep(0.42, 0.72, mx_noise_float(positionLocal.mul(vec3(4.7, 6.3, 3.9))).mul(0.5).add(0.5)), char = mix(vec3(0.020, 0.018, 0.016), mix(vec3(0.085, 0.043, 0.026), vec3(0.12, 0.112, 0.104), grime), ash.mul(0.8));
  const burnt = mix(broken, char, clamp(soot.mul(grime.mul(0.45).add(0.75)), 0, 1));
  if (isGlass) {
    if (car) { m.colorNode = vec4(mix(mix(vec3(0.012, 0.016, 0.017), vec3(0.62, 0.66, 0.68), crack), vec3(0.02), soot), 1); m.opacityNode = max(film(normalize(normalView)), max(crack.mul(0.9), soot.mul(0.95))); } else m.colorNode = vec4(mix(burnt, vec3(0.05, 0.055, 0.06), clamp(uBurn.y.mul(0.8), 0, 0.8)), materialColor.a);
    m.roughnessNode = mix(float(m.roughness ?? 0.05), float(0.7), clamp(uBurn.y.add(soot), 0, 1));
  } else {
    m.colorNode = vec4(burnt, car ? 1 : materialColor.a);
    m.roughnessNode = mix(S ? S.rough : float(m.roughness ?? 0.4), float(0.95), clamp(vDmg.mul(0.8).add(soot), 0, 1));
    m.metalnessNode = mix(S ? S.metal : float(m.metalness ?? 0.2), float(0.05), clamp(soot, 0, 1));
  }
  // what has been torn off: x bonnet, y boot, z front bumper, w rear bumper; doors; wheels
  if (gloss) { m.clearcoatNode = clamp(float(1).sub(soot.mul(1.4)).sub(vDmg.mul(grime).mul(0.6)), 0, 1).mul(S ? S.coat : src.clearcoat); m.clearcoatRoughnessNode = mix(float(src.clearcoatRoughness), float(0.4), clamp(vDmg, 0, 1)); m.clearcoatNormalNode = m.normalNode; }
  const shine = car ? mirrored(normalize(normalWorld), 0.7) : null, coat = m.clearcoatNode; if (S) m.clearcoatNode = coat.mul(shine.w.mul(0.75).oneMinus());
  const AX = uAx.x, body = car === 'glass' ? float(0).greaterThan(0.5) : float(1).greaterThan(0.5), dz0 = car ? uDoor.z : float(-0.16), dz1 = car ? uDoor.w : float(0.86), ax = abs(vQ.x), box = (z0, z1, y0, y1) => vQ.z.greaterThan(z0).and(vQ.z.lessThan(z1)).and(vQ.y.greaterThan(y0)).and(vQ.y.lessThan(y1));
  const tag = car ? varying(attribute('tcol', 'vec4').g.mul(8), 'vTag') : null, wheel = (side, zc, r, on) => car ? on.greaterThan(0.5).and(vL.x.mul(side).greaterThan(0)).and(abs(tag.sub(zc === AX ? 1 : 2)).lessThan(0.2)) : on.greaterThan(0.5).and(vL.x.mul(side).greaterThan(uDim.z.mul(0.58))).and(vL.y.sub(r).mul(vL.y.sub(r)).add(vL.z.sub(zc).mul(vL.z.sub(zc))).lessThan(r.mul(r).mul(1.12)));
  const gone = uGone.x.greaterThan(0.5).and(body).and(box(1.04, 2.16, 0.58, 1.02)).and(ax.lessThan(0.80)).and(vNy.greaterThan(0.45))
    .or(uGone.y.greaterThan(0.5).and(body).and(box(-2.24, -1.60, 0.60, 1.06)).and(ax.lessThan(0.80)).and(vNy.greaterThan(0.30)))
    .or(uGone.z.greaterThan(1.5).and(box(2.08, 3, 0.10, 0.52))).or(uGone.w.greaterThan(1.5).and(box(-3, -2.08, 0.10, 0.52)))
    .or(uDoor.x.greaterThan(0.5).and(vQ.x.lessThan(-0.72)).and(box(dz0, dz1, 0.26, 0.90))).or(uDoor.y.greaterThan(0.5).and(vQ.x.greaterThan(0.72)).and(box(dz0, dz1, 0.26, 0.90)))
    .or(car === 'body' ? uTurn.w.greaterThan(0.5).and(abs(vL.x).greaterThan(uDim.z.mul(0.955))).and(vL.y.greaterThan(uDim.y.mul(0.625))).and(abs(vQ.z.sub(uDoor.w)).lessThan(0.36)).and(uTurn.w.greaterThan(2.5).or(vL.x.mul(uTurn.w.sub(1.5)).greaterThan(0))) : float(0).greaterThan(0.5))      // (a mirror knocked off leaves its stub)
    .or(wheel(-1, AX, uAx.z, uWh.x)).or(wheel(1, AX, uAx.z, uWh.y)).or(wheel(-1, uAx.y, uAx.z, uWh.z)).or(wheel(1, uAx.y, uAx.z, uWh.w));
  const c = m.colorNode; m.colorNode = Fn(() => { gone.discard(); return c; })();
  if (S) { m.emissiveNode = S.glow.mul(vDmg.oneMinus()).mul(soot.oneMinus()).add(shine.rgb.mul(max(coat, S.metal.mul(S.on.oneMinus()).mul(4).mul(soot.oneMinus()))).mul(1.6)); return lit(m, S.ao, vec3(0, 1, 0)); }
  if (car) m.emissiveNode = shine.rgb.mul(clamp(uBurn.y.mul(0.8).add(soot), 0, 1).oneMinus()).mul(2.0);
  return grounded(lit(m, null, vec3(0, 1, 0)));
}

// where the axles of each model are: front z, rear z, wheel radius (as shares of the length)
const AXLES = [[/suv|car|player|parked/, 0.299, -0.289, 0.086], [/sedan/, 0.316, -0.283, 0.074], [/taxi/, 0.294, -0.272, 0.077], [/bus|truck/, 0.33, -0.21, 0.075], [/./, 0.30, -0.30, 0.085]];
const DARK = new THREE.Color(0x26272a), isBike = (k) => /moto|scoot|rx|moped|bullet/.test(k);

// ---- bikes: bent on the processor, only when the damage changes
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function bendBike(P0, P, size, B) {
  const L = size[2], H = size[1], z0 = 0.15 * L, wf = 0.345 * L, wr = -0.315 * L, r = 0.17 * L, p = B.push || 0, t = B.twist || 0, q = B.rear || 0, off = B.wheelOff ? 1 : 0;
  for (let i = 0; i < P0.length; i += 3) {
    let x = P0[i], y = P0[i + 1], z = P0[i + 2]; const f = sm(z0 - 0.06 * L, z0 + 0.10 * L, z + Math.max(0, y - 0.6 * H) * 0.35), dw = Math.hypot(y - r, z - wf), dr = Math.hypot(y - r, z - wr);
    if (off && dw < r * 1.06 && Math.abs(x) < 0.085 && y < r * 2.1) { x = 0; y = r * 1.4; z = wf - 0.12 * L; }
    if (p || t) {
      if (dw < r * 1.1 && y < 2.1 * r) x += Math.sin(2 * Math.atan2(y - r, z - wf) + 0.8) * 0.085 * p * dw / r;
      const a = t * 0.75 * f, c = Math.cos(a), s = Math.sin(a), dz = z - z0, x1 = x * c + dz * s; z = z0 + dz * c - x * s; x = x1; z -= p * 0.15 * L * sm(z0, 0.46 * L, z); y += p * (0.05 * H * sm(0.45 * H, 0.8 * H, y) * f - 0.03 * H * sm(z0, 0.4 * L, z)); x += Math.sin(z * 31 + y * 23) * 0.012 * p * f; z += Math.sin(y * 27 + x * 40) * 0.012 * p * f;
    }
    if (q) { const g = sm(-0.18 * L, -0.45 * L, z); x += q * 0.11 * g + (dr < r * 1.1 ? Math.sin(2 * Math.atan2(y - r, z - wr)) * 0.07 * q * dr / r : 0); z += q * 0.09 * L * g; y += q * 0.05 * H * g; }
    for (const D of B.dents || []) { const ex = x - D.x, ey = y - D.y, ez = z - D.z, k = D.w * Math.exp(-(ex * ex + ey * ey + ez * ez) / (D.r || 0.02)); if (k > 0.001) { const n = Math.hypot(D.x, 0.03) ; x -= D.x / n * k * (0.8 + 0.2 * Math.sin(y * 60 + z * 50)); y -= k * 0.2; } }
    P[i] = x; P[i + 1] = y; P[i + 2] = z;
  }
}
// a street bike that was knocked over: its own bent copy (breakables.js calls this as the bike starts to fly)
export function bendGroup(outer, size, speed) {
  const k = Math.min(1, Math.max(0, (speed - 2) / 10)); if (k <= 0) return; const B = { push: k * (0.5 + Math.random() * 0.5), twist: (Math.random() - 0.5) * 2.2 * k, rear: k * Math.random() * 0.8, wheelOff: k > 0.85 && Math.random() < 0.5, dents: [{ x: (Math.random() < 0.5 ? -1 : 1) * 0.16, y: size[1] * 0.68, z: 0, w: 0.07 * k, r: 0.02 }] };
  outer.traverse((m) => { if (!m.isMesh || m.geometry.type === 'PlaneGeometry' || !m.geometry.attributes.normal) return; const g = m.geometry.clone(), P0 = m.geometry.attributes.position.array; const P = new Float32Array(P0.length); bendBike(P0, P, size, B); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); if (m.userData.own) m.geometry.dispose(); m.geometry = g; m.userData.own = true; }); return B;
}

export function createWrecks(scene, parts = null) {
  const dark = new THREE.MeshStandardNodeMaterial({ color: 0x0b0b0c, roughness: 0.95 }), iron = new THREE.MeshStandardNodeMaterial({ color: 0x3a3b3d, roughness: 0.6, metalness: 0.7 }), rust = new THREE.MeshStandardNodeMaterial({ color: 0x35130f, roughness: 0.5 }); for (const m of [dark, iron, rust]) lit(m, null, vec3(0, 1, 0));
  const cube = new THREE.BoxGeometry(1, 1, 1), drum = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2);
  const mats = new Map();          // source material → damage material
  const live = new Map();          // crash body → { group, key, dmg }
  const free = new Map();          // model key → spare groups
  const dmOf = (src) => { if (!mats.has(src)) mats.set(src, damageMaterial(src)); return mats.get(src); };

  // a wreck group for a model (fleet): its parts as plain meshes with the damage materials
  function build(fleet, key) {
    const g = new THREE.Group(), bike = isBike(key);
    const dmg = { crush: new THREE.Vector4(), crush2: new THREE.Vector4(), dim: new THREE.Vector4(1, 1, 1, 1), burn: new THREE.Vector4(), gone: new THREE.Vector4(), door: new THREE.Vector4(), wheelsOff: new THREE.Vector4(), axles: new THREE.Vector4(), spread: new THREE.Vector4(1, 1, 1, 1), paint: new THREE.Vector4(), turn: new THREE.Vector4(0, 0, 1, 0),
      dents: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] };
    const sz = fleet.size || [1.8, 1.5, 4.2];
    dmg.dim.set(sz[2] / 2, sz[1], sz[0] / 2, 1); { const a = AXLES.find((q) => q[0].test(key)); dmg.axles.set(a[1] * sz[2], a[2] * sz[2], a[3] * sz[2], 0); }
    if (fleet.car) { const k = ORIG.halfL / (sz[2] / 2); dmg.axles.copy(fleet.K); dmg.door.set(0, 0, fleet.info.door[1] * k, fleet.info.door[0] * k); for (const im of fleet.wreckMeshes) { const mesh = new THREE.Mesh(im.geometry.userData.plain, dmOf(im.material)); mesh.castShadow = im.castShadow; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = im.renderOrder; mesh.userData.dmg = dmg; g.add(mesh); } }
    else if (fleet.two) { const { geo: g0, mat } = fleet.plain(), geo = g0.clone(), P0 = g0.attributes.position.array; geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P0), 3)); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.P0 = P0; g.add(m); g.userData.paint = mat.userData.paint; }
    else for (const im of fleet.meshes) {
      if (im.userData.lamps || !im.isInstancedMesh || !im.geometry || im.geometry.type === 'PlaneGeometry') continue;      // (skip the contact-shadow quad)
      if (im.material && !Array.isArray(im.material) && im.material.isMeshBasicMaterial) continue;
      if (bike) { const geo = im.geometry.clone(), P0 = im.geometry.attributes.position.array; geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P0), 3)); const m = new THREE.Mesh(geo, im.material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.P0 = P0; g.add(m); continue; }
      const mat = Array.isArray(im.material) ? im.material.map(dmOf) : dmOf(im.material);
      const mesh = new THREE.Mesh(im.geometry, mat);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.dmg = dmg;
      g.add(mesh);
    }
    // behind torn-off panels: engine, radiator, battery, and the dark of the cabin and the boot
    if (!bike) {
      const [W, H, L] = sz, add = (geo, m, x, y, z, sx, sy, sz_) => { const o = new THREE.Mesh(geo, m); o.position.set(x * W, y * H, z * L); o.scale.set(sx * W, sy * H, sz_ * L); o.castShadow = true; o.receiveShadow = true; o.userData.z0 = z * L; g.add(o); return o; };
      g.userData.engine = [add(cube, dark, 0, 0.33, 0.33, 0.66, 0.18, 0.19), add(cube, iron, 0.02, 0.44, 0.33, 0.30, 0.09, 0.13), add(cube, rust, 0.02, 0.495, 0.33, 0.20, 0.025, 0.11), add(drum, iron, -0.24, 0.45, 0.30, 0.13, 0.10, 0.045), add(cube, iron, 0.28, 0.45, 0.37, 0.12, 0.09, 0.05), add(cube, dark, 0, 0.42, 0.425, 0.62, 0.17, 0.015)];
      if (!fleet.car) add(cube, dark, 0, 0.36, -0.02, 0.62, 0.34, 0.40); add(cube, dark, 0, 0.36, -0.35, 0.60, 0.24, 0.14); g.userData.hubs = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([sd, b]) => { const o = add(drum, iron, 0, 0, 0, 0.10, 1, 1); o.position.set(sd * W * 0.36, dmg.axles.z, b ? dmg.axles.y : dmg.axles.x); o.scale.set(0.12, dmg.axles.z * 0.9, dmg.axles.z * 0.9); return o; });
    }
    g.userData.dmg = dmg; g.userData.bike = bike; g.userData.size = sz;
    scene.add(g);
    return g;
  }
  // copy the crash body's damage (crash.damageOf layout) into the wreck's uniforms
  function setDamage(dmg, X, crash) {
    const dm = X.dm;
    if (!dm) return;
    const o = crash && crash.damageOf ? crash.damageOf(X) : null;
    if (o) {
      dmg.crush.set(o.crush[0], o.crush[1], o.crush[2], o.crush[3]);
      dmg.crush2.set(o.crush2[0], o.crush2[1], o.crush2[2], 0);
      for (let i = 0; i < 4; i++) dmg.dents[i].set(o.dents[i * 4], o.dents[i * 4 + 1], o.dents[i * 4 + 2], o.dents[i * 4 + 3]);
      dmg.spread.set(o.spread[0], o.spread[1], o.spread[2], o.spread[3]);
      const P = dm.parts || {}; dmg.gone.set(P.hood || 0, P.trunk || 0, dm.bumpF || 0, dm.bumpR || 0); if (P.doors) { dmg.door.x = P.doors[0]; dmg.door.y = P.doors[1]; } if (P.wheels) dmg.wheelsOff.set(...P.wheels);
      dmg.burn.set(Math.min(1, (X.suie || 0) + (X.explose ? 0.9 : 0)), o.flags[1] || 0, 0, 0);
    }
  }
  // a bike's own damage: from the crash body, or kept by smash.js
  function setBike(g, w) {
    if (g.userData.paint) g.userData.paint.value.copy(w.fleet.two && w.paint ? w.ink || bikePaint(w.fleet.two, w.paint.r * 7 + w.paint.g * 11 + w.paint.b * 5) : w.ink || bikePaint(w.fleet.two, 0));
    const dm = w.body.dm, b = w.bike || (dm ? { push: Math.min(1, dm.front * 1.8), rear: Math.min(1, dm.rear * 2.6), twist: (dm.fBias || (w.body.id % 2 ? 0.7 : -0.7)) * Math.min(1, dm.front * 2), dents: [], wheelOff: dm.front > 0.5, soot: w.body.suie || 0 } : {}), sig = Math.round((b.push || 0) * 40) + ',' + Math.round((b.rear || 0) * 40) + ',' + Math.round((b.twist || 0) * 20) + ',' + (b.dents ? b.dents.length : 0) + ',' + (b.wheelOff ? 1 : 0); if (g.userData.sig === sig) return; g.userData.sig = sig;
    for (const m of g.children) if (m.userData.P0) { const a = m.geometry.attributes.position; bendBike(m.userData.P0, a.array, g.userData.size, b); a.needsUpdate = true; }
  }
  // pieces that have just come off fly away (the crash module throws its own for the cars it moves itself)
  function shed(e, w, g) {
    const dm = w.body.dm, had = e.had || (e.had = {}), sz = g.userData.size, cs = Math.cos(w.yaw), sn = Math.sin(w.yaw), pt = (x, y, z) => [w.x + cs * x + sn * z, w.y + y, w.z - sn * x + cs * z], v = w.v || 0, vx = sn * v, vz = cs * v, now = (k, on, f) => { if (on && !had[k]) { had[k] = 1; if (e.age > 0 && parts && w.shed) f(); } }; e.age = (e.age || 0) + 1;
    const throwOut = (kind, x, y, z, ox, up) => { const [px, py, pz] = pt(x, y, z); parts.spawn(kind, px, py, pz, vx * 0.7 + cs * ox + (Math.random() - 0.5) * 2, up, vz * 0.7 - sn * ox + (Math.random() - 0.5) * 2, (w.paint && w.fleet && w.fleet.hue ? w.fleet.hue(w.paint) : w.paint) || DARK, w.yaw, x > 0); };
    if (g.userData.bike) { const b = w.bike || {}, off = b.wheelOff || (dm && dm.front > 0.5); now('w', off, () => throwOut('bikewheel', 0, 0.34, sz[2] * 0.4, (Math.random() - 0.5) * 3, 2)); now('m', (b.push || 0) > 0.3, () => throwOut('mirror', 0.25, sz[1], 0.1, 2, 3)); return; }
    if (!dm || !dm.parts) return; const P = dm.parts, a = g.userData.dmg.axles, W = sz[0] / 2;
    for (let i = 0; i < 4; i++) now('w' + i, P.wheels[i], () => throwOut('wheel', (i % 2 ? 1 : -1) * W, a.z, i < 2 ? a.x : a.y, (i % 2 ? 1 : -1) * 3, 1.5));
    now('h', P.hood, () => throwOut('hood', 0, sz[1] * 0.7, sz[2] * 0.3, 0, 5)); now('t', P.trunk, () => throwOut('trunk', 0, sz[1] * 0.7, -sz[2] * 0.4, 0, 4)); for (const i of [0, 1]) { now('d' + i, P.doors[i], () => throwOut('door', (i ? 1 : -1) * W, sz[1] * 0.4, 0.3, (i ? 1 : -1) * 3, 1.5)); now('m' + i, P.mirrors[i], () => throwOut('mirror', (i ? 1 : -1) * W, sz[1] * 0.65, sz[2] * 0.2, (i ? 1 : -1) * 3, 2)); }
    now('f', dm.bumpF > 1.5, () => throwOut('bumper', 0, 0.4, sz[2] * 0.5, 0, 1.5)); now('r', dm.bumpR > 1.5, () => throwOut('bumper', 0, 0.4, -sz[2] * 0.5, 0, 1.5));
  }
  // draw this frame's wrecks: list of { body, fleet, key, x, y, z, yaw, pitch, roll }, or with mat: exactly there (the hero's own bike, with its skid, wheelie and dive)
  let seen = new Set();
  const UP = new THREE.Vector3(0, 1, 0), qy = new THREE.Quaternion(), qb = new THREE.Quaternion(), off = new THREE.Vector3();
  function frame(list, crash, dt = 1 / 60) {
    seen = new Set();
    for (const w of list) {
      moves.at(w.body, w.x, w.y, w.z, w.yaw, w.bike ? 0.6 : 1.1, w.bike ? 1.9 : 2.4, w.bike ? 1.2 : 2.6);
      let e = live.get(w.body);
      if (e && e.key !== w.key) { release(w.body, e); e = null; }
      if (!e) {
        const spare = free.get(w.key);
        const group = spare && spare.length ? spare.pop() : build(w.fleet, w.key);
        e = { group, key: w.key }; live.set(w.body, e);
      }
      seen.add(w.body);
      const g = e.group; g.visible = true;
      const B = w.body; e.t = (e.t || 0) + dt;
      if (w.mat) w.mat.decompose(g.position, g.quaternion, off.set(1, 1, 1)); else if (w.th === undefined || !B.q) { g.position.set(w.x, w.y, w.z); g.rotation.set(w.pitch || 0, w.yaw, w.roll || 0, 'YXZ'); }
      else if (g.userData.bike) {
        // a bike cannot stand by itself: it goes down on the side it was pushed to, bounces once and slides
        if (!B.bk) { const v = Math.hypot(B.vs, B.vd), k = Math.min(1, Math.max(0.3, v / 13)), sd = Math.sign(B.vd || (B.id % 2) - 0.5) || 1; B.bk = { push: k * (0.45 + Math.random() * 0.5), twist: sd * k * (0.4 + Math.random() * 0.6), rear: k * (0.3 + Math.random() * 0.5), wheelOff: k > 0.8 && Math.random() < 0.6, dents: [{ x: sd * 0.16, y: 0.74, z: 0.05, w: 0.10 * k, r: 0.02 }, { x: -sd * 0.15, y: 0.6, z: -0.3, w: 0.06 * k, r: 0.03 }] }; B.lay = sd; }
        const t = Math.min(1, e.t / 0.5), dip = e.t < 0.9 ? Math.max(0, Math.sin((e.t - 0.5) / 0.4 * Math.PI)) * (e.t > 0.5 ? 0.16 : 0) : 0, hop = Math.max(0, B.y - 0.5); w.bike = B.bk;
        g.rotation.set(0, w.yaw + B.lay * Math.min(1, e.t) * 0.5, -B.lay * (1.27 * t * t - dip), 'YXZ'); g.position.set(w.x, 0.04 + hop * 0.8 + (e.t < 0.6 ? Math.sin(e.t / 0.6 * Math.PI) * 0.35 : 0), w.z);
      } else {
        // where the crash physics has it: its centre of gravity, half a metre up, and its true rotation
        qy.setFromAxisAngle(UP, w.th); qb.set(B.q[1], B.q[2], B.q[3], B.q[0]); g.quaternion.copy(qy).multiply(qb); const R = B.R, sz = g.userData.size, lift = Math.max(0, -R[4]) * Math.max(0, sz[1] - 1.3) + Math.abs(R[3]) * Math.max(0, sz[0] / 2 - 0.92);
        off.set(0, -0.5, 0).applyQuaternion(g.quaternion); g.position.set(w.x + off.x, B.y + 0.03 + lift + off.y, w.z + off.z);
      }
      if (w.paint) { const c = w.fleet.hue ? w.fleet.hue(w.paint) : w.paint; g.userData.dmg.paint.set(c.r, c.g, c.b, 1); if (w.fleet.car) g.userData.dmg.turn.set(w.turn || 0, w.steer || 0, w.crew === 0 || w.key.startsWith('parked') || B.explose ? 0 : 1, (M => (M ? (M[0] ? 1 : 0) + (M[1] ? 2 : 0) : 0))(B.dm && B.dm.parts && B.dm.parts.mirrors)); } else g.userData.dmg.paint.set(0, 0, 0, 0);
      if (g.userData.bike) setBike(g, w); else { setDamage(g.userData.dmg, w.body, crash); if (w.door > 0 && g.userData.dmg.door) g.userData.dmg.door.x = 1; const cr = g.userData.dmg.crush.x, wo = g.userData.dmg.wheelsOff; for (const o of g.userData.engine) o.position.z = o.userData.z0 - cr * 0.55; g.userData.hubs.forEach((o, i) => { o.visible = wo.getComponent(i) > 0.5; });
        // a car on three wheels sits down on the corner that has none
        if (w.th === undefined) { const c = [wo.x, wo.y, wo.z, wo.w]; g.rotation.z += ((c[0] + c[2]) - (c[1] + c[3])) * 0.045; g.rotation.x += ((c[0] + c[1]) - (c[2] + c[3])) * 0.03; } }
      shed(e, w, g); if (w.posed) { g.updateMatrix(); w.posed(g.matrix); }
    }
    for (const [body, e] of live) if (!seen.has(body)) release(body, e);
  }
  function release(body, e) {
    e.group.visible = false; live.delete(body);
    if (!free.has(e.key)) free.set(e.key, []);
    free.get(e.key).push(e.group);
  }
  // build one of each beforehand, so that the first crash does not have to wait for its shaders
  function warm(fleets) { for (const [key, f] of Object.entries(fleets)) if (f && !free.has(key)) { const g = build(f, key); g.visible = false; free.set(key, [g]); } }
  function clear() { for (const [body, e] of live) release(body, e); }
  return { frame, clear, warm, get count() { return live.size; } };
}

// ---- torn-off parts: they fly, bounce, roll and lie where they fall
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg).rotateZ(Math.PI / 2);
const tint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), Math.hypot(p.getY(i), p.getZ(i))); c.set(v, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
export const carWheel = () => tint(lathe([[0.02, 0.06], [0.05, 0.075], [0.16, 0.05], [0.195, 0.08], [0.215, 0.095], [0.29, 0.10], [0.32, 0.08], [0.325, 0], [0.32, -0.08], [0.29, -0.10], [0.215, -0.095], [0.19, -0.07], [0.02, -0.05]]), (x, r) => (r > 0.21 ? [0.012, 0.012, 0.013] : [0.45, 0.46, 0.48]));
export function createParts(scene, ground = () => 0.02) {
  const paint = lit(new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.12, side: THREE.DoubleSide }), null, vec3(0, 1, 0)), tyre = lit(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15, side: THREE.DoubleSide }), null, vec3(0, 1, 0)), wheel = carWheel(), bikeW = tint(lathe([[0.02, 0.05], [0.05, 0.05], [0.055, 0.012], [0.25, 0.006], [0.27, 0.03], [0.32, 0.045], [0.345, 0], [0.32, -0.045], [0.27, -0.03], [0.25, -0.006], [0.055, -0.012], [0.05, -0.05], [0.02, -0.05]], 24), (x, r) => (r > 0.265 ? [0.012, 0.012, 0.013] : [0.5, 0.5, 0.52]));
  // a panel as it comes off a car: skin and lining with a hollow rim between them, one hard bend across it, small knocks
  const leaf = (w, h, bow, thick, bend, more = []) => {
    const n = 14, P = [], C = [], I = [], at = (u, v, under) => { const k = Math.max(Math.abs(u), Math.abs(v)) || 1, q = (Math.abs(u / k) ** 7 + Math.abs(v / k) ** 7) ** (1 / 7) || 1, x = u / q * w / 2, z = v / q * h / 2, s = u * 0.78 + v * 0.62 - 0.22; return [x, bow * (1 - u * u) * (1 - 0.35 * v * v) + bend * Math.max(0, s) ** 1.15 - Math.exp(-((u + 0.35) ** 2 + (v - 0.2) ** 2) * 16) * bend * 0.35 + Math.sin(u * 11 + v * 7) * 0.0022 - (under ? thick * (1 - 0.55 * k ** 6) : 0), z]; };
    for (const under of [0, 1]) { const o = P.length / 3; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { P.push(...at(a / n * 2 - 1, b / n * 2 - 1, under)); C.push(...(under ? [0.10, 0.10, 0.10] : [1, 1, 1])); } for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const v = o + b * (n + 1) + a; I.push(...(under ? [v, v + 1, v + n + 2, v, v + n + 2, v + n + 1] : [v, v + n + 2, v + 1, v, v + n + 1, v + n + 2])); } }
    { const o = P.length / 3, ring = []; for (let k = 0; k < n; k++) ring.push([k, 0]); for (let k = 0; k < n; k++) ring.push([n, k]); for (let k = n; k > 0; k--) ring.push([k, n]); for (let k = n; k > 0; k--) ring.push([0, k]); ring.push([0, 0]); ring.forEach(([a, b], k) => { for (const under of [0, 1]) { P.push(...at(a / n * 2 - 1, b / n * 2 - 1, under)); C.push(0.55, 0.55, 0.55); } if (k) { const v = o + k * 2; I.push(v - 2, v, v - 1, v - 1, v, v + 1); } }); }
    for (const [x, y, z, a, b, c, t] of more) { const g = new THREE.BoxGeometry(a, b, c, 2, 1, 1), q = g.attributes.position, o = P.length / 3; for (let i = 0; i < q.count; i++) { P.push(x + q.getX(i), y + q.getY(i), z + q.getZ(i)); C.push(t, t, t); } for (const v of g.index.array) I.push(o + v); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const shell = (w, h, d) => { const g = new THREE.SphereGeometry(1, 16, 12), p = g.attributes.position, q = (v, e) => Math.sign(v) * Math.abs(v) ** e; for (let i = 0; i < p.count; i++) { const z = q(p.getZ(i), 0.55); p.setXYZ(i, q(p.getX(i), 0.42) * w / 2, q(p.getY(i), 0.42) * h / 2, Math.max(-0.35, z) * d / 2); } g.computeVertexNormals(); return g; };      // the housing of a mirror: a rounded box, flat where the glass was
  const bump = new THREE.CapsuleGeometry(0.09, 1.35, 4, 8, 6).rotateZ(Math.PI / 2); { const p = bump.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) * 0.6 - x * x * 0.22 + Math.sin(x * 5) * 0.03); } bump.computeVertexNormals(); }
  const KIND = { wheel: [wheel, tyre, 0.325, 1], bikewheel: [bikeW, tyre, 0.345, 1], hood: [leaf(1.3, 0.95, 0.05, 0.03, 0.20), paint, 0.05, 0], trunk: [leaf(1.2, 0.55, 0.05, 0.03, 0.10), paint, 0.05, 0], door: [leaf(0.92, 0.66, 0.045, 0.075, 0.075, [[-0.33, 0.044, -0.2, 0.15, 0.022, 0.028, 0.55], [0.02, -0.055, 0.02, 0.5, 0.05, 0.07, 0.16], [0.1, -0.05, 0.22, 0.42, 0.03, 0.1, 0.06]]), paint, 0.08, 0], bumper: [tint(bump, () => [1, 1, 1]), paint, 0.09, 0], mirror: [tint(shell(0.21, 0.135, 0.09), () => [1, 1, 1]), paint, 0.05, 0] }, MAX = 26, LIVE = 10, sets = {};
  for (const [k, [g, m, r, roll]] of Object.entries(KIND)) { const im = new THREE.InstancedMesh(g, m, MAX); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.visible = false; if (!roll) for (let i = 0; i < MAX; i++) im.setColorAt(i, new THREE.Color(1, 1, 1)); scene.add(im); sets[k] = { im, r, roll, L: [], n: 0 }; }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), dq = new THREE.Quaternion(), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), flat = new THREE.Quaternion(), WHITE = new THREE.Color(0.8, 0.8, 0.78); let extra = {};
  function spawn(kind, x, y, z, vx, vy, vz, col, yaw = 0, right = false) { const S = sets[kind]; if (!S) return; const o = { x, y, z, vx, vy, vz, q: new THREE.Quaternion().setFromAxisAngle(V.set(0, 1, 0), yaw), w: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 9), col: (col || WHITE).clone().multiplyScalar(0.72), rest: 0, yaw, sp: 0 }; if (kind === 'door') { if (right) o.q.multiply(dq.setFromAxisAngle(V.set(0, 1, 0), Math.PI)); o.q.multiply(dq.setFromRotationMatrix(onSide)); o.w.multiplyScalar(0.5); } S.L.push(o);      // (a door leaves the car standing)
    if (S.L.length > LIVE) S.L.shift(); }
  function step(dt) {
    for (const S of Object.values(sets)) {
      for (const o of S.L) if (o.rest < 1) {
        const g = ground(o.x, o.z) + (S.roll && o.rolling ? S.r : S.roll ? 0.12 : S.r); o.vy -= 9.81 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
        if (o.y < g) { o.y = g; const hit = -o.vy; if (hit > 1.2) { o.vy = hit * 0.36; o.w.multiplyScalar(0.7); } else o.vy = 0; const h = Math.hypot(o.vx, o.vz); if (S.roll && !o.fallen && h > 1.4) { o.rolling = true; } const k = Math.exp(-dt * (o.rolling ? 0.35 : 3.2)); o.vx *= k; o.vz *= k; if (!o.rolling && h < 0.25 && hit < 0.8) o.rest += dt * 1.6; if (o.rolling && h < 0.8) { o.rolling = false; o.fallen = true; } }
        if (o.rolling) { const h = Math.hypot(o.vx, o.vz), a = Math.atan2(o.vx, o.vz) + Math.sin(o.sp * 0.15) * 0.1; o.sp += h / S.r * dt; o.q.setFromAxisAngle(V.set(0, 1, 0), a); dq.setFromAxisAngle(V.set(0, 0, 1), Math.sin(o.sp * 0.3) * 0.12); o.q.multiply(dq); dq.setFromAxisAngle(V.set(1, 0, 0), o.sp); o.q.multiply(dq); o.yaw = a; }
        else { const a = o.w.length() * dt; if (a > 1e-4) { dq.setFromAxisAngle(V.copy(o.w).normalize(), a); o.q.premultiply(dq); } if (o.y <= g + 0.02) { flat.setFromAxisAngle(V.set(0, 1, 0), o.yaw); if (S.roll) { dq.setFromAxisAngle(V.set(0, 0, 1), Math.PI / 2); flat.multiply(dq); } o.q.slerp(flat, 1 - Math.exp(-dt * 9)); o.w.multiplyScalar(Math.exp(-dt * 6)); } }
      }
      S.n = 0; for (const o of S.L) { S.im.setMatrixAt(S.n, M.compose(V.set(o.x, o.y, o.z), o.q, one)); if (!S.roll) S.im.setColorAt(S.n, o.col); S.n++; }
    }
  }
  // the crash module's own flying parts (kinds 1 to 6, in the frame of the car they left), drawn with the same models
  const OF = [null, 'wheel', 'hood', 'trunk', 'door', 'bumper', 'mirror'], onSide = new THREE.Matrix4().makeRotationZ(Math.PI / 2).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
  function at(kind, m, col) { const S = sets[OF[kind]]; if (!S || S.n >= MAX) return; if (kind === 4) m.multiply(onSide); S.im.setMatrixAt(S.n, m); if (!S.roll) S.im.setColorAt(S.n, col); S.n++; }
  function commit() { for (const S of Object.values(sets)) { S.im.count = S.n; S.im.visible = S.n > 0; S.im.instanceMatrix.needsUpdate = true; if (S.im.instanceColor) S.im.instanceColor.needsUpdate = true; } }
  return { spawn, step, commit, at, clear() { for (const S of Object.values(sets)) S.L.length = 0; } };
}

// torn scraps: a crumpled plate with a ragged outline, scaled to each piece's own size
export function scrapGeometry() {
  const g = new THREE.BoxGeometry(2, 2, 2, 4, 1, 4), p = g.attributes.position, h = (a, b, c) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rx = Math.round(x * 2), rz = Math.round(z * 2), e = Math.max(Math.abs(x), Math.abs(z)) > 0.99 ? 0.30 : 0.14; p.setXYZ(i, x * (1 - 0.18 * Math.abs(z)) + h(rx, rz, 1) * e, y + h(rx, rz, 2) * 1.3 + x * x * 1.1, z * (1 - 0.12 * Math.abs(x)) + h(rx, rz, 3) * e); }
  const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
}
