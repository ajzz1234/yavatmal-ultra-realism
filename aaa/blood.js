// Blood where it falls: drops that land straight down, drops thrown from the side that point the way they flew, a few single ones, and a pool that creeps outwards by its own edge.
// It lies wet and dark with a rounded rim, dries brown from the rim inwards, and is gone after some minutes. The pictures: blender/stains.py.
import { THREE, TOUCH, asset, tex2D, lit, toView } from './core.js';
import { attribute, uv, vec2, vec3, vec4, float, floor, mix, smoothstep, normalize, normalWorld, positionWorld, cameraPosition, dot, max, texture, fwidth, clamp, mx_noise_float } from 'three/tsl';

const rnd = Math.random, KIND = { splash: 0, thrown: 4, drips: 8, pool: 12 };
export function createBlood(scene) {
  const MOST = TOUCH ? 84 : 160, L = [], g = new THREE.PlaneGeometry(1, 1), info = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), way = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); g.setAttribute('info', info); g.setAttribute('way', way);
  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; const T = texture(blank), m = new THREE.MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false, metalness: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  // info: which picture, where the edge is now, how dry, how much is left · way: the two directions of the picture on the ground (cosine, sine), its size, wall or not
  const I = attribute('info', 'vec4'), W = attribute('way', 'vec4'), which = floor(I.x.add(0.5)), cell = vec2(which.mod(4), float(3).sub(floor(which.div(4)))), at = (o) => T.sample(cell.add(clamp(uv().add(o), 0.004, 0.996)).div(4)).rg, px = 1 / 128, c = at(vec2(0)).toVar(), gx = at(vec2(px, 0)).g.sub(at(vec2(-px, 0)).g), gy = at(vec2(0, px)).g.sub(at(vec2(0, -px)).g);
  const grit = mx_noise_float(positionWorld.mul(38)).mul(0.035), d = c.r.add(grit.mul(smoothstep(11.5, 12.5, which).mul(0.8).add(0.2))).sub(I.y).toVar(), aa = fwidth(c.r).clamp(0.004, 0.12), body = smoothstep(aa.negate(), aa, d), thick = c.g.mul(smoothstep(0, 0.10, d)).toVar(), dry = clamp(I.z.mul(1.5).sub(thick.mul(0.5)), 0, 1).toVar();
  m.colorNode = vec4(mix(mix(vec3(0.135, 0.0045, 0.003), vec3(0.046, 0.0011, 0.0011), thick), vec3(0.040, 0.008, 0.005), dry), 1); m.opacityNode = body.mul(mix(mix(float(0.86), float(0.98), thick), float(0.72), dry)).mul(I.w); m.roughnessNode = mix(mix(float(0.60), float(0.30), thick), float(0.86), dry); { const see = max(dot(normalWorld, normalize(cameraPosition.sub(positionWorld))), 0); m.specularIntensityNode = mix(float(0.05), float(0.015), dry).mul(see.mul(see)); }      // (little of the blue sky in it, or it turns purple)
  const k = float(-1.15).mul(float(1).sub(dry.mul(0.8))).mul(float(1).sub(W.w)), n = normalize(normalWorld.add(vec3(W.x.mul(gx).add(W.y.mul(gy)), 0, W.y.mul(gx).sub(W.x.mul(gy))).mul(k))); m.normalNode = toView(n); lit(m, null, n);
  const im = new THREE.InstancedMesh(g, m, MOST); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.renderOrder = 2; im.name = 'blood'; scene.add(im);
  let ready = false, dirty = false; tex2D(asset('tex/blood.webp'), { aniso: 4 }).then((t) => { T.value = t; ready = true; dirty = true; }).catch((e) => console.warn('blood', e));

  // n: the way the surface looks; a: where it came from (an angle on the ground), for what was thrown
  function add(kind, x, y, z, size, o = {}) {
    const ny = o.ny ?? 1, flat = ny > 0.5; if (kind !== 'pool') for (let i = L.length - 1, q = 0; i >= 0 && q < 24; i--, q++) { const s = L[i]; if (s.kind !== 'pool' && Math.abs(s.x - x) + Math.abs(s.z - z) + Math.abs(s.y - y) < (s.size + size) * 0.16) return s; }      // (not one on top of the other)
    const s = { kind, x: x + (o.nx || 0) * 0.008, y: y + (flat ? 0.022 + rnd() * 0.004 : 0), z: z + (o.nz || 0) * 0.008, nx: o.nx || 0, ny, nz: o.nz || 0, size, cell: KIND[kind] + Math.floor(rnd() * 4), turn: o.a ?? rnd() * 6.283, edge: o.edge ?? 0.5, age: 0, t: 0, flat }; L.push(s); if (L.length > MOST) { const i = L.findIndex((q) => q.kind !== 'pool'); L.splice(i < 0 ? 0 : i, 1); } dirty = true; return s;
  }
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), N = new THREE.Vector3(), S = new THREE.Vector3();
  function step(dt) {
    for (let i = L.length - 1; i >= 0; i--) { const s = L[i], a = Math.floor(s.age * 30) + Math.floor(s.t); s.t += dt; s.age = Math.min(1, s.t / (s.kind === 'pool' ? 190 : 75)); if (s.t > 240) { L.splice(i, 1); dirty = true; continue; } if (s.grow) { s.grow.t += dt; const u = Math.min(1, s.grow.t / s.grow.dur); s.edge = s.grow.from + (s.grow.to - s.grow.from) * (1 - (1 - u) ** 2.2); dirty = true; if (u >= 1) s.grow = null; } if (Math.floor(s.age * 30) + Math.floor(s.t) !== a) dirty = true; }
    if (!dirty || !ready) return; dirty = false; let q = 0;
    for (const s of L) {
      N.set(s.nx, s.ny, s.nz); let co = 1, si = 0; if (s.flat) { co = Math.cos(s.turn); si = Math.sin(s.turn); X.set(co, 0, -si); Y.set(-si, 0, -co); } else { Y.set(0, 1, 0); X.crossVectors(Y, N).normalize(); Y.crossVectors(N, X); } M.makeBasis(X, Y, N); M.scale(S.set(s.size, s.size, 1)); M.setPosition(s.x, s.y, s.z); im.setMatrixAt(q, M);
      info.array.set([s.cell, s.edge, s.age, Math.min(1, (240 - s.t) / 25)], q * 4); way.array.set([s.flat ? co : 1, s.flat ? -si : 0, s.size, s.flat ? 0 : 1], q * 4); q++;
    }
    im.count = q; im.visible = q > 0; im.instanceMatrix.needsUpdate = info.needsUpdate = way.needsUpdate = true;
  }
  return {
    add, step, list: L, mesh: im, clear() { L.length = 0; dirty = true; im.count = 0; im.visible = false; },
    // something wet comes down at (x y z) with the speed v: the flatter it comes, the longer the mark
    land(x, y, z, vx, vy, vz, size, heavy) { const h = Math.hypot(vx, vz), flat = h > 1.7 && h > -vy * 0.55, a = Math.atan2(-vx, -vz) + (rnd() - 0.5) * 0.25; return add(heavy ? (flat ? 'thrown' : 'splash') : flat && rnd() < 0.6 ? 'thrown' : 'drips', x, y, z, size, { a: flat ? a : undefined }); },
    // runs out from under somebody who lies there
    pool(x, y, z, size) { const s = add('pool', x, y + 0.003, z, size, { edge: 0.99 }); s.grow = { t: 0, dur: 9, from: 0.99, to: 0.5 }; return s; },
  };
}
