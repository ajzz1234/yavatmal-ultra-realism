// Crashed vehicles, drawn with their damage: the three.js port of the original game's car damage (sh_carmesh.js + crash.js damageOf).
// Each crash body (crash.bodies: the player's car, traffic cars that got hit, parked cars) is drawn with the model of what it was
// (auto, hatchback, sedan, truck, SUV...) and the damage the crash physics gives it:
// - crumple zones: the front and the rear shorten like an accordion, folding as they go; the roof caves in;
// - bonnet and boot buckle; up to four dents push the metal in, in irregular folds;
// - dented metal shows scratched, dulled paint and a faceted crumpled surface; a burnt-out wreck goes black with soot; glass crazes.
// One deform material per car part (shared by all wrecks of that model); each wreck's damage reaches it through per-object uniforms.
import * as THREE from 'three/webgpu';
import {
  Fn, uniform, positionLocal, positionView, normalView, vec3, vec4, float, clamp, smoothstep, exp, sin, abs, sign, min, max, mix, dot,
  normalize, cross, dFdx, dFdy, select, varying, materialColor, uv, mx_noise_float,
} from 'three/tsl';

// the original car's frame (sh_carmesh.js): front at +2.35 m, rear at -2.34 m, roof ≈ 1.40 m, half width 0.96 m
const ORIG = { halfL: 2.35, H: 1.40, halfW: 0.96 };
const Z4 = new THREE.Vector4();

function damageMaterial(src) {
  const isGlass = /glass|window|windshield|windscreen/i.test(src.name || '') || (src.transparent && (src.opacity ?? 1) < 0.9);
  const m = new THREE.MeshStandardNodeMaterial();
  for (const k of ['name', 'color', 'map', 'roughness', 'metalness', 'roughnessMap', 'metalnessMap', 'emissive', 'emissiveMap', 'emissiveIntensity',
    'aoMap', 'transparent', 'opacity', 'side', 'vertexColors', 'envMapIntensity', 'alphaTest', 'depthWrite']) {
    if (src[k] === undefined) continue;
    if (src[k] && src[k].isColor) m[k] = src[k].clone(); else m[k] = src[k];
  }
  // per-object damage (set from object.userData.dmg before each draw)
  const per = (key, i) => { const u = uniform(new THREE.Vector4()); u.onObjectUpdate(({ object }) => { const d = object.userData.dmg; u.value.copy(d ? (i === undefined ? d[key] : d[key][i]) : Z4); }); return u; };
  const uCrush = per('crush'), uCrush2 = per('crush2'), uDim = per('dim'), uBurn = per('burn'), uSpread = per('spread');
  const uD = [0, 1, 2, 3].map((i) => per('dents', i));

  const vDmg = varying(float(0), 'vDmg');
  m.positionNode = Fn(() => {
    // into the original car's frame
    const k = vec3(float(ORIG.halfW).div(uDim.z), float(ORIG.H).div(uDim.y), float(ORIG.halfL).div(uDim.x));
    const q = positionLocal.mul(k).toVar();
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
    uD.forEach((D, i) => {
      const r1 = [uSpread.x, uSpread.y, uSpread.z, uSpread.w][i];
      const qq = q.sub(D.xyz), kk = D.w.mul(exp(dot(qq, qq).mul(r1).negate()));
      const dir = select(D.y.greaterThan(1.0), vec3(0, -1, 0), normalize(vec3(D.x.negate(), 0.10, D.z.mul(-0.35)).add(1e-4)));
      const wob = sin(dot(q, vec3(17, 23, 13)).add(i * 1.7)).mul(sin(dot(q, vec3(-11, 7, 19)).add(i))).mul(0.28).add(0.72);
      q.addAssign(dir.mul(kk).mul(wob));
      dmg.addAssign(kk.mul(5));
    });
    vDmg.assign(min(dmg, 1.0));
    return q.div(k);
  })();
  // crumpled metal: faceted where it is dented, smooth elsewhere
  const flat = normalize(cross(dFdx(positionView), dFdy(positionView)));
  const flatN = select(dot(flat, positionView).greaterThan(0), flat.negate(), flat);
  m.normalNode = normalize(mix(normalView, flatN, clamp(vDmg.mul(1.6), 0, 1)));
  // paint: scratched and dulled by the damage, then soot; glass goes dark and crazed
  const soot = uBurn.x, grime = mx_noise_float(positionLocal.mul(3.1)).mul(0.5).add(0.5);
  const scratched = mix(materialColor.rgb, vec3(0.42, 0.42, 0.43), clamp(vDmg.mul(grime).mul(1.4), 0, 0.75));
  const burnt = mix(scratched, vec3(0.018, 0.016, 0.014), clamp(soot.mul(grime.mul(0.45).add(0.75)), 0, 1));
  if (isGlass) {
    m.colorNode = vec4(mix(burnt, vec3(0.05, 0.055, 0.06), clamp(uBurn.y.mul(0.8), 0, 0.8)), materialColor.a);
    m.roughnessNode = mix(float(m.roughness ?? 0.05), float(0.7), clamp(uBurn.y.add(soot), 0, 1));
  } else {
    m.colorNode = vec4(burnt, materialColor.a);
    m.roughnessNode = mix(float(m.roughness ?? 0.4), float(0.95), clamp(vDmg.mul(0.8).add(soot), 0, 1));
    m.metalnessNode = mix(float(m.metalness ?? 0.2), float(0.05), clamp(soot, 0, 1));
  }
  return m;
}

export function createWrecks(scene) {
  const mats = new Map();          // source material → damage material
  const live = new Map();          // crash body → { group, key, dmg }
  const free = new Map();          // model key → spare groups
  const dmOf = (src) => { if (!mats.has(src)) mats.set(src, damageMaterial(src)); return mats.get(src); };

  // a wreck group for a model (fleet): its parts as plain meshes with the damage materials
  function build(fleet) {
    const g = new THREE.Group();
    const dmg = { crush: new THREE.Vector4(), crush2: new THREE.Vector4(), dim: new THREE.Vector4(1, 1, 1, 1), burn: new THREE.Vector4(), spread: new THREE.Vector4(1, 1, 1, 1),
      dents: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] };
    const sz = fleet.size || [1.8, 1.5, 4.2];
    dmg.dim.set(sz[2] / 2, sz[1], sz[0] / 2, 1);
    for (const im of fleet.meshes) {
      if (!im.isInstancedMesh || !im.geometry || im.geometry.type === 'PlaneGeometry') continue;      // (skip the contact-shadow quad)
      if (im.material && !Array.isArray(im.material) && im.material.isMeshBasicMaterial) continue;
      const mat = Array.isArray(im.material) ? im.material.map(dmOf) : dmOf(im.material);
      const mesh = new THREE.Mesh(im.geometry, mat);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.dmg = dmg;
      g.add(mesh);
    }
    g.userData.dmg = dmg;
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
      dmg.burn.set(Math.min(1, (X.suie || 0) + (X.explose ? 0.9 : 0)), o.flags[1] || 0, 0, 0);
    }
  }
  // draw this frame's wrecks: list of { body, fleet, key, x, y, z, yaw, pitch, roll }
  let seen = new Set();
  function frame(list, crash) {
    seen = new Set();
    for (const w of list) {
      let e = live.get(w.body);
      if (e && e.key !== w.key) { release(w.body, e); e = null; }
      if (!e) {
        const spare = free.get(w.key);
        const group = spare && spare.length ? spare.pop() : build(w.fleet);
        e = { group, key: w.key }; live.set(w.body, e);
      }
      seen.add(w.body);
      const g = e.group; g.visible = true;
      g.position.set(w.x, w.y, w.z); g.rotation.set(w.pitch || 0, w.yaw, w.roll || 0, 'YXZ');
      setDamage(g.userData.dmg, w.body, crash);
    }
    for (const [body, e] of live) if (!seen.has(body)) release(body, e);
  }
  function release(body, e) {
    e.group.visible = false; live.delete(body);
    if (!free.has(e.key)) free.set(e.key, []);
    free.get(e.key).push(e.group);
  }
  function clear() { for (const [body, e] of live) release(body, e); }
  return { frame, clear, get count() { return live.size; } };
}
