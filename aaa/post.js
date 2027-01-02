// The camera: contact shade, shafts of sunlight in the dust, wet reflections, bloom, speed blur, an eye that gets used to shade, film tones, sharp edges.
import { THREE, U, Q, TOUCH, sunTex, lampTex, mapUV, probe, light } from './core.js';
import { Fn, pass, mrt, output, normalView, metalness, roughness, vec2, vec3, vec4, float, uniform, mix, smoothstep, clamp, max, min, dot, pow, step, length, screenUV, screenCoordinate, fract, sin, time, packNormalToRGB, unpackRGBToNormal, sample, renderOutput, convertToTexture, rtt, uv, exp, normalize, Loop, If, int, getViewPosition, atan, cos, abs, screenSize, cross, dFdx, dFdy, sqrt } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { smaa } from 'three/addons/tsl/display/SMAANode.js';
import { Clear, finer } from './clear.js';
import { moves } from './moves.js';

// three r185 writes max(int, float) for WebGL when the first number is whole (the reflections do that), which GLSL refuses: both sides whole then
{ const M = THREE.MathNode && THREE.MathNode.prototype, made = M && M.generate;
  if (made) M.generate = function (b, o) { if ((this.method === 'max' || this.method === 'min') && b.renderer.coordinateSystem === THREE.WebGLCoordinateSystem) { const t = this.getInputType(b); if (t === 'int' || t === 'uint') return b.format(`${this.method}( ${this.aNode.build(b, t)}, ${this.bNode.build(b, t)} )`, this.getNodeType(b), o); } return made.call(this, b, o); }; }

// Colour, normals and roughness of what is seen. Light beams, shadows on the ground, smoke and glass are see-through: they leave the normals and the roughness of what
// lies behind them alone (they have none of their own, and would come out as mirrors in the wet); things without a roughness are matt.
const clampN = (x, a, b) => Math.min(b, Math.max(a, x));
const own = (value) => Fn((b) => b.material.transparent ? vec4(0) : value(b.material))();
function surface() {
  const m = mrt({ output, normal: own(() => vec4(packNormalToRGB(normalView), 1)), mr: own((k) => k.roughness === undefined && !k.roughnessNode ? vec4(0, 1, 0, 1) : vec4(metalness, roughness, 0, 1)) });
  m.setBlendMode('normal', new THREE.BlendMode(THREE.NormalBlending)); m.setBlendMode('mr', new THREE.BlendMode(THREE.NormalBlending)); return m;
}

export function buildPost(renderer, scene, camera) {
  const pipe = new THREE.RenderPipeline(renderer), speed = uniform(0), hurt = uniform(0), sat = uniform(1.24), lift = uniform(new THREE.Vector3(0.0, 0.004, 0.012)), fight = { dim: uniform(0), focus: uniform(4), soft: uniform(0), rim: uniform(0), rimC: uniform(new THREE.Vector3(1, 0.95, 0.85)), rimE: uniform(1), flash: uniform(0), flashC: uniform(new THREE.Vector3(1, 0.9, 0.62)), zoom: uniform(0), at: uniform(new THREE.Vector2(0.5, 0.5)), ink: uniform(0), haze: uniform(new THREE.Vector3(0.40, 0.49, 0.50)), on: uniform(0) }; pipe.outputColorTransform = false; renderer.toneMapping = THREE.AgXToneMapping;
  let lite = null, full = null, level = -1, sharp = null; const build = Q.get('clear') !== '0', pvp = new THREE.Matrix4(), dims = new THREE.Vector2(); let part = 1; if (build) finer(renderer, TOUCH ? -0.6 : -0.3);
  const film = uniform(1), turnN = uniform(0), sunV = uniform(new THREE.Vector3()), sunny = uniform(0), foc = uniform(new THREE.Vector2(1, 1));      // film: 1 the colours of a film, 0 as they are
  const grade = (c0) => {                      // on the tone-mapped picture: contrast, cool shadows and warm lights, soft corners, fine grain
    const c = clamp(c0, 0, 1), l = dot(c, vec3(0.2126, 0.7152, 0.0722)), s = mix(vec3(l), c, mix(sat, sat.mul(0.86), film)), toned = s.mul(mix(mix(vec3(0.965, 0.995, 1.03), vec3(0.90, 0.985, 1.045), film), mix(vec3(1.022, 1.004, 0.975), vec3(1.045, 1.008, 0.93), film), smoothstep(0.1, 0.75, l))).add(lift.mul(float(1).sub(l))), k = clamp(toned, 0, 1), curve = mix(k, k.mul(k).mul(float(3).sub(k.mul(2))), mix(float(0.62), float(0.78), film));
    const d = length(screenUV.sub(0.5).mul(vec2(1.05, 1))), vig = float(1).sub(smoothstep(0.38, 0.95, d).mul(mix(float(0.36), float(0.5), film))), gr = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(mix(float(0.03), float(0.012), l)); return mix(curve.mul(vig), vec3(0.45, 0.02, 0.01), hurt.mul(smoothstep(0.3, 0.8, d)).mul(0.6)).add(gr);
  };
  // Shafts: the line of sight is walked in a few steps; where the sun gets past roofs and trees (the baked shadow heights) the dust in the air lights up. After dark the
  // same walk picks up the pools under the street lamps. Done small, then spread to full size without crossing the edges of things.
  const pInv = uniform(new THREE.Matrix4()), cam = uniform(new THREE.Matrix4()), was = uniform(new THREE.Matrix4()), shutter = uniform(0), sunAt = uniform(new THREE.Vector3()), eye = uniform(new THREE.Vector3()), airy = uniform(1), going = uniform(0), REACH = 150;      // airy, going: is there light in the air, does the camera travel; what is not there costs nothing
  const NINE = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1.5], [1.5, 0], [0, -1.5], [-1.5, 0]], FIVE = [[0, 0], [-0.9, -0.5], [0.5, -0.9], [0.9, 0.5], [-0.5, 0.9]];
  const spot = (depth, at) => getViewPosition(at, depth.sample(at).r, pInv);
  const shaftNode = (depth, steps) => Fn(() => {
    const v = spot(depth, uv()).toVar(), L = length(v).toVar(), dir = normalize(cam.mul(vec4(v.div(L), 0)).xyz).toVar(), far = min(L, REACH), j = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189)), sun = float(0).toVar(), lamp = vec3(0).toVar();
    If(airy.greaterThan(0.001), () => { Loop({ start: int(0), end: int(steps) }, ({ i }) => {
      const a = float(i).add(j).div(steps), t = a.mul(a).mul(far), dt = a.mul(2).mul(far).div(steps), p = eye.add(dir.mul(t)), m = mapUV(p), w = dt.mul(exp(p.y.max(0).mul(-0.035).sub(t.mul(0.008))));
      sun.addAssign(smoothstep(-0.7, 0.7, p.y.sub(sunTex.sample(m).level(0).r.mul(51)).add(0.3)).mul(w)); const q = lampTex.sample(m).level(0).rgb; lamp.addAssign(q.mul(q).mul(smoothstep(8.5, 3, p.y)).mul(w));
    }); });
    const c = max(dot(dir, U.sunDir), 0), ph = pow(c, 5).mul(1.1).add(pow(c, 28).mul(1.5)).add(0.10); return vec4(U.sunE.mul(sun).mul(ph).mul(U.haze).mul(0.00036).add(lamp.mul(U.night).mul(U.mains).mul(0.0048)), L.div(400));
  })();
  const spread = (tex, depth, near) => Fn(() => { const res = vec3(0).toVar(); If(airy.greaterThan(0.001), () => { const L = length(spot(depth, screenUV)).div(400).toVar(), px = vec2(1).div(vec2(tex.size(int(0)))).toVar(), acc = vec4(0).toVar(); for (const [x, y] of near) { const s = tex.sample(screenUV.add(px.mul(vec2(x, y)))).toVar(), w = float(1).div(s.a.sub(L).abs().div(L.mul(0.12).add(0.002)).add(0.12)); acc.addAssign(vec4(s.rgb, 1).mul(w)); } res.assign(acc.rgb.div(acc.a)); }); return res; })();
  // Where things touch: dark in the corners, a short shadow from whatever stands close, and an edge of light on whoever has the sun behind him. Only a few looks around every pixel, in other
  // directions each time; clear.js adds the pictures up, so in the end every pixel has looked everywhere.
  const touchAt = (depth, c, taps, march) => Fn(() => {
    const at = screenUV, v = spot(depth, at).toVar(), L = length(v).toVar(), res = c.toVar();
    If(L.lessThan(95), () => {
      const g = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189)), j = fract(g.add(turnN.mul(0.61803399))).toVar(), n0 = normalize(cross(dFdx(v), dFdy(v))), n = n0.mul(step(0, dot(n0, v)).mul(-2).add(1)).toVar(), fade = smoothstep(95, 45, L).toVar();
      if (taps) { const R = 0.85, rad = min(vec2(foc).mul(R).div(L), vec2(0.14, 0.2)).toVar(), o = float(0).toVar(); for (let i = 0; i < taps; i++) { const a = j.mul(6.2831853).add(i * 2.3999632), r = sqrt(float(i).add(fract(j.mul(7.13).add(i * 0.37))).add(0.1).div(taps)), d = spot(depth, clamp(at.add(vec2(cos(a), sin(a)).mul(rad).mul(r)), 0.001, 0.999)).sub(v).toVar(), D = length(d).toVar(); o.addAssign(max(dot(d, n).div(D.add(0.002)).sub(0.14), 0).mul(smoothstep(R * 1.7, R * 0.5, D))); } const occ = float(1).sub(clamp(o.mul(2.1 / taps), 0, 0.82).mul(fade)); res.mulAssign(mix(occ, float(1), clamp(c, 0, 1).mul(0.3).add(0.08))); }
      If(sunny.greaterThan(0.02), () => {
        const w = cam.mul(vec4(v, 1)).xyz, lit = smoothstep(-0.7, 0.7, w.y.sub(sunTex.sample(mapUV(w)).level(0).r.mul(51)).add(0.3)).mul(sunny).toVar();
        if (march) { const len = L.mul(0.018).add(0.22), sh = float(0).toVar(), p0 = v.add(n.mul(L.mul(0.0015).add(0.008))).toVar(); for (let i = 0; i < march; i++) { const t = float(i).add(j).add(0.15).div(march), p = p0.add(sunV.mul(t.mul(len))).toVar(), u = vec2(p.x.mul(foc.x).div(p.z.negate()).add(0.5), float(0.5).sub(p.y.mul(foc.y).div(p.z.negate()))), dz = spot(depth, clamp(u, 0.001, 0.999)).z.sub(p.z).toVar(); sh.assign(max(sh, step(L.mul(0.002).add(0.012), dz).mul(step(dz, L.mul(0.012).add(0.3))).mul(t.mul(-0.5).add(1)))); } res.mulAssign(float(1).sub(sh.mul(lit).mul(smoothstep(0.02, 0.3, dot(n, sunV))).mul(smoothstep(60, 30, L)).mul(0.6))); }
        const back = smoothstep(0.15, 0.95, dot(v.div(L), sunV)).toVar(); If(back.greaterThan(0.01), () => { const d = normalize(vec2(sunV.x, sunV.y.negate()).add(1e-4)).mul(vec2(foc.x.div(foc.y), 1)).mul(clamp(float(7).div(L), 0.35, 1.6)).mul(0.0028), gap = length(spot(depth, clamp(at.add(d), 0.001, 0.999))).sub(L), in_ = L.sub(length(spot(depth, clamp(at.sub(d.mul(2.2)), 0.001, 0.999)))).abs(); res.addAssign(U.sunC.mul(fight.rimE).mul(smoothstep(0.5, 1.6, gap)).mul(smoothstep(0.7, 0.2, in_)).mul(back).mul(lit).mul(smoothstep(45, 12, L)).mul(film).mul(0.5)); });
      });
    }); return res;
  })();
  // the eye: in a shaded lane it opens up, out in the sun it closes again; metered on the light maps in front of the camera
  let gain = 0, dusk = 1; const F = new THREE.Vector3(); let last = 0;
  function meter() {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; camera.getWorldDirection(F); const p = camera.position, h = Math.hypot(F.x, F.z) || 1, fx = F.x / h, fz = F.z / h; let sum = 0, n = 0;
    for (const d of [2, 7, 14, 26, 48]) for (const a of [-0.42, 0, 0.42]) { const c = Math.cos(a), s = Math.sin(a), [sk, su] = probe(p.x + (fx * c - fz * s) * d, p.z + (fz * c + fx * s) * d, 1.6 + Math.max(0, p.y - 4)), w = 1 / (1 + d * 0.03); sum += Math.log(sk * sk * light.esky + su * light.esun + 0.05) * w; n += w; }
    const open = Math.log(light.esky + light.esun + 0.05), g = 1 + (clampN(Math.exp((open - sum / n) * 0.34), 0.92, 1.48) - 1) * (1 - Math.min(1, U.night.value * 1.1));      // after dark the lamps rule, and the eye stays as it is
    gain = gain && dt < 0.09 ? gain + (g - gain) * (1 - Math.exp(-dt * 1.6)) : g; { const w = 1 + 2.5 * Math.min(1, U.night.value) * (1 - Math.min(1, Math.max(0, U.mains.value) * 2.5)); dusk += (w - dusk) * (1 - Math.exp(-dt * (w > dusk ? 1.1 : 4))); }      // in a power cut the eye gets used to the dark, and starlight is enough to find the way
    renderer.toneMappingExposure = light.exp * gain * dusk; fight.rimE.value = 1 / renderer.toneMappingExposure;
  }
  const V = new THREE.Vector3(), p1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), M4 = new THREE.Matrix4(); let t0 = 0, first = true;
  function aim() {
    const t = performance.now(), dt = Math.max(0.004, (t - t0) / 1000); t0 = t; pInv.value.copy(camera.projectionMatrixInverse); cam.value.copy(camera.matrixWorld); eye.value.setFromMatrixPosition(camera.matrixWorld); q1.setFromRotationMatrix(camera.matrixWorld); turnN.value = (turnN.value + 1) % 64; foc.value.set(camera.projectionMatrix.elements[0] / 2, camera.projectionMatrix.elements[5] / 2); sunV.value.copy(U.sunDir.value).transformDirection(camera.matrixWorldInverse); sunny.value = clampN(light.esun / (light.esky + light.esun + 0.01) * 1.6 - 0.35, 0, 1) * (1 - Math.min(1, U.night.value * 1.3));
    // turning the head blurs less than travelling does; a cut does not blur at all
    const jump = first || p1.distanceTo(eye.value) > 6 || dt > 0.12; if (jump) { p1.copy(eye.value); q0.copy(q1); } M4.compose(p1, q0.slerp(q1, 0.6), one).invert(); was.value.multiplyMatrices(camera.projectionMatrix, M4); shutter.value = Math.min(1.6, (1 / 60) / dt); { const v = p1.distanceTo(eye.value) / dt, w = 2 * Math.acos(Math.min(1, Math.abs(q0.dot(q1)))) / dt, k = level < 1 ? 3 : 1; going.value = !jump && (v > 1.7 * k || w > 0.45 * k) ? 1 : 0; } airy.value = Math.max(U.haze.value, U.night.value); p1.copy(eye.value); q0.copy(q1); first = false;
    V.copy(U.sunDir.value).multiplyScalar(500).add(eye.value).applyMatrix4(camera.matrixWorldInverse); const front = V.z < 0; V.applyMatrix4(camera.projectionMatrix); const x = V.x * 0.5 + 0.5, y = 0.5 - V.y * 0.5, out = Math.max(0, -x, x - 1, -y, y - 1); sunAt.value.set(x, y, front && U.night.value < 0.5 ? Math.max(0, 1 - out * 2.5) * U.haze.value : 0);
  }
  function rebuild(q) {
    if (q === level) return; level = q; let col;
    if (q >= 2) {
      if (!full) { full = pass(scene, camera); full.setMRT(surface()); full.getTexture('normal').type = THREE.UnsignedByteType; full.getTexture('mr').type = THREE.UnsignedByteType; }
      const c = full.getTextureNode('output'), dp = full.getTextureNode('depth'), nt = full.getTextureNode('normal'), mr = full.getTextureNode('mr'), nn = sample((u) => unpackRGBToNormal(nt.sample(u))), own = build && TOUCH, a = own ? null : ao(dp, nn, camera); if (own) col = vec4(touchAt(dp, c.rgb, 6, 5), 1); else { a.resolutionScale = 0.5; a.radius.value = 0.9; a.thickness.value = 1.2; if (a.scale) a.scale.value = 1.15; if (a.samples) a.samples.value = 12;
      const occ = mix(a.getTextureNode().r, float(1), smoothstep(180, 360, length(spot(dp, screenUV)))) /* (that far off, the depth picture is too coarse for it: it drew bars on the hills) */, k = clamp(c.rgb, 0, 1).mul(0.35); col = vec4(c.rgb.mul(mix(occ, float(1), k.add(0.16))), 1); if (build) col = vec4(touchAt(dp, col.rgb, 0, 6), 1); }
      if (q >= 3) { const r = ssr(c, dp, nn, { metalnessNode: mix(mr.r, float(1), smoothstep(0.3, 0.05, mr.g).mul(U.wet)), roughnessNode: mr.g, camera }); if (r.maxDistance) r.maxDistance.value = 34; if (r.thickness) r.thickness.value = 0.3; /* (its colour is already weighted by angle and distance; its fourth number is how far the ray went, not a coverage) */ col = vec4(col.rgb.add(clamp(r.rgb, vec3(0), vec3(6)).mul(step(dp.r, float(0.9999)))), 1); }
    } else { if (!lite) lite = pass(scene, camera); col = vec4(lite.getTextureNode('output').rgb, 1); if (build) col = vec4(touchAt(lite.getTextureNode('depth'), col.rgb, q ? 5 : 3, q ? 4 : 0), 1); }
    { const p = q >= 2 ? full : lite, dp = p.getTextureNode('depth'), small = rtt(shaftNode(dp, q >= 2 ? 14 : q ? 9 : 6)).setResolutionScale(q >= 2 ? 0.5 : q ? 0.4 : 0.3); col = vec4(col.rgb.add(spread(small, dp, q ? NINE : FIVE)), 1); }
    // what goes past the lens during the exposure leaves a trail: every point is put back where it was on the screen a sixtieth of a second ago. Who you follow stays sharp.
    const P = q >= 2 ? full : lite, dp = P.getTextureNode('depth'), src = P.getTextureNode('output'), taps = q >= 2 ? 8 : q ? 6 : 4;
    const trail = Fn(() => {
      const res = col.rgb.toVar(); If(going.greaterThan(0.5), () => {
      const v = spot(dp, screenUV), w = cam.mul(vec4(v, 1)).xyz.toVar(), c = was.mul(vec4(w, 1)).toVar(), at = c.xy.div(c.w.max(0.01)).mul(vec2(0.5, -0.5)).add(0.5), go = screenUV.sub(at).mul(shutter).toVar(), L = length(go).toVar(); go.mulAssign(min(L, 0.055).div(max(L, 1e-5)));
      const mine = U.eye.w.mul(smoothstep(U.eyeR.mul(1.35), U.eyeR, length(w.sub(U.eye.xyz)))).mul(smoothstep(0.02, 0.1, w.y)), move = go.mul(float(1).sub(mine)).toVar(), j = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189)), sum = vec3(0).toVar();
      for (let i = 0; i < taps; i++) sum.addAssign(min(src.sample(screenUV.sub(move.mul(j.add(i).div(taps).sub(0.35)))).rgb, 24)); res.assign(mix(res, sum.div(taps), smoothstep(0.0008, 0.003, length(move)))); }); return res;
    })();
    // looking into a low sun: the disc burns out, light spreads over the lens, and the blades of the iris draw a star
    const seen = rtt(Fn(() => { const n = float(0).toVar(); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.004 + 0.0016 * i, u = sunAt.xy.add(vec2(Math.cos(a) * r, Math.sin(a) * r * 1.6)); n.addAssign(step(0.99995, dp.sample(clamp(u, 0.001, 0.999)).r)); } return vec4(n.div(12)); })(), 1, 1), glare = Fn(() => {
      const res = vec3(0).toVar(); If(sunAt.z.greaterThan(0.001), () => {
      const d = screenUV.sub(sunAt.xy).mul(vec2(screenSize.x.div(screenSize.y), 1)).toVar(), r = length(d).toVar(), a = atan(d.y, d.x).toVar(), ray = (n, o, k) => pow(abs(cos(a.mul(n).add(o))), k);
      const star = ray(3, 0.35, 260).mul(exp(r.mul(-5.2))).add(ray(2, 1.2, 420).mul(exp(r.mul(-3.6))).mul(0.8)).add(ray(5, 0.1, 700).mul(exp(r.mul(-7))).mul(0.6)).mul(smoothstep(0.0, 0.06, r));
      const burn = exp(r.mul(r).mul(-330)).mul(26).add(exp(r.mul(r).mul(-60)).mul(1.6)).add(exp(r.mul(-4.2)).mul(0.12)).add(star.mul(1.15)); res.assign(U.sunC.mul(burn).mul(sunAt.z).mul(seen.sample(vec2(0.5)).r)); }); return res;
    })();
    // a fight (strike.js, arsenal.js): what stands behind the fighters goes soft and sinks into a cold haze, they keep an edge of light all round, a blow pulls the picture towards it
    const stage = Fn(() => {
      const c = trail.add(glare.mul(float(1).sub(fight.dim.mul(0.85)))).toVar(); If(fight.on.greaterThan(0.5), () => {
        const L = length(spot(dp, screenUV)).toVar(), back = smoothstep(1.2, 11, L.sub(fight.focus)).toVar(), ratio = vec2(screenSize.y.div(screenSize.x), 1).toVar(), front = smoothstep(0.62, 0.30, L.div(fight.focus)).toVar();
        If(fight.soft.greaterThan(0.01), () => { const r = max(back, front).mul(fight.soft).mul(0.0105).toVar(); If(r.greaterThan(0.0008), () => { const a = vec4(c, 1).toVar(), j = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189)).mul(6.283).toVar(); const N = q >= 2 ? 18 : 9; for (let i = 0; i < N; i++) { const w = Math.sqrt((i + 0.5) / N), g = j.add(i * 2.39996), u = clamp(screenUV.add(vec2(cos(g), sin(g)).mul(ratio).mul(r.mul(w))), 0.001, 0.999).toVar(), far = length(spot(dp, u)), ok = max(smoothstep(0.5, 1.5, far.sub(fight.focus)), front); a.addAssign(vec4(min(src.sample(u).rgb, 12), 1).mul(ok)); } c.assign(a.rgb.div(a.a)); }); });
        If(fight.zoom.greaterThan(0.002), () => { const d = screenUV.sub(fight.at).toVar(), s = c.toVar(), N = q >= 2 ? 9 : 5; const k = fight.zoom.mul(smoothstep(0.06, 0.5, length(d))).toVar(); for (let i = 1; i <= N; i++) s.addAssign(min(src.sample(screenUV.sub(d.mul(k).mul(i / N))).rgb, 12)); c.assign(s.div(N + 1)); });
        const l = dot(c, vec3(0.2126, 0.7152, 0.0722)).toVar(), E = l.mul(0.26).div(float(1).add(l.div(fight.rimE).mul(0.85))).add(fight.rimE.mul(0.012)).toVar(); { const g = screenUV.sub(vec2(0.5, 0.46)).div(ratio); E.addAssign(fight.rimE.mul(exp(dot(g, g).mul(-5.5))).mul(0.085)); } c.assign(mix(c, fight.haze.mul(E).mul(1.5), back.mul(fight.dim).mul(0.9))); c.mulAssign(float(1).sub(fight.dim.mul(0.16)));
        If(fight.rim.greaterThan(0.01), () => { const o = vec2(0.0024).mul(ratio).mul(clamp(float(4).div(L), 0.5, 1.8)).toVar(), gap = float(0).toVar(); const off = (x, y) => length(spot(dp, clamp(screenUV.add(vec2(x, y).mul(o)), 0.001, 0.999))).sub(L); for (const [x, y] of [[0, -1.25], [0.9, -0.8], [-0.9, -0.8], [1.1, 0.1], [-1.1, 0.1]]) gap.addAssign(smoothstep(0.35, 0.9, off(x, y)).mul(y < -0.5 ? 0.3 : 0.14).mul(smoothstep(0.9, 0.35, off(-x * 3.4, -y * 3.4))));      /* (thin things, chains and drops, get no edge) */ const mine = smoothstep(3.4, 2.2, L.sub(fight.focus).abs()).mul(smoothstep(0.9, 1.6, L)); c.addAssign(fight.rimC.mul(fight.rimE).mul(min(gap, 1)).mul(mine).mul(fight.rim)); });
        c.addAssign(fight.flashC.mul(fight.rimE).mul(fight.flash).mul(exp(length(screenUV.sub(fight.at).div(ratio)).mul(-3.2)).mul(2.9).add(0.16)));
        // one frame as if drawn in ink: bright behind, the fighters black with a white edge
        If(fight.ink.greaterThan(0.01), () => { const near = smoothstep(2.6, 1.9, L.sub(fight.focus).abs()), w = screenUV.sub(fight.at).div(ratio), ray = smoothstep(0.35, 0.8, sin(atan(w.y, w.x).mul(47)).mul(0.5).add(0.5)).mul(smoothstep(0.1, 0.5, length(w))), red = smoothstep(0.02, 0.1, c.r.sub(c.g.mul(3)).div(fight.rimE)); const bg = mix(vec3(0.93, 0.91, 0.86), vec3(0.06), ray.mul(0.55)).mul(fight.rimE).mul(3.0), fg = mix(vec3(0.012).mul(fight.rimE), vec3(1.6, 0.03, 0.02).mul(fight.rimE), red).add(smoothstep(0.55, 1.2, l.div(fight.rimE)).mul(fight.rimE).mul(2)); c.assign(mix(c, mix(bg, fg, near), fight.ink)); });
      }); return c;
    })();
    let hdr = vec4(stage, 1); if (build) hdr = rtt(hdr); if (q >= 1) { const bl = bloom(hdr, 0.17, 0.7, 1.15); if (TOUCH && bl.setResolutionScale) bl.setResolutionScale(q >= 2 ? 0.5 : 0.35); hdr = hdr.add(bl); }
    if (build) {
      const ldr = convertToTexture(renderOutput(hdr, renderer.toneMapping, renderer.outputColorSpace)), near = (at, px, from) => { const v = spot(dp, at).toVar(), L = dot(v, v).toVar(); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const u = clamp(at.add(px.mul(vec2(x, y))), 0.001, 0.999).toVar(), w = spot(dp, u).toVar(), l = dot(w, w).toVar(), k = step(l, L.mul(0.96)).toVar(); v.assign(mix(v, w, k)); from.assign(mix(from, u, k)); L.assign(min(l, L)); } return cam.mul(vec4(v, 1)).xyz; };
      if (sharp) sharp.dispose(); sharp = new Clear(ldr, near); sharp.k = part; const tx = sharp.getTextureNode(), px = vec2(1).div(vec2(tx.size(int(0)))), c = tx.sample(screenUV).rgb.toVar(), N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => tx.sample(screenUV.add(px.mul(vec2(x, y)))).rgb.toVar()), lo = min(min(N4[0], N4[1]), min(N4[2], N4[3])), hi = max(max(N4[0], N4[1]), max(N4[2], N4[3]));
      // sharpened by what is around: never brighter or darker than the neighbours allow, so no halos
      pipe.outputNode = Fn(() => { const mean = N4[0].add(N4[1]).add(N4[2]).add(N4[3]).mul(0.25); return vec4(grade(clamp(c.add(c.sub(mean).mul(q >= 2 ? 0.75 : 0.9)), min(lo, c).sub(0.015), max(hi, c).add(0.015))), 1); })(); pipe.needsUpdate = true; return;
    }
    const ldr = convertToTexture(renderOutput(hdr)), aa = q >= 2 ? smaa(ldr) : fxaa(ldr), px = vec2(1).div(vec2(ldr.size(int(0)))), near4 = ldr.sample(screenUV.add(px.mul(vec2(1, 0)))).rgb.add(ldr.sample(screenUV.sub(px.mul(vec2(1, 0)))).rgb).add(ldr.sample(screenUV.add(px.mul(vec2(0, 1)))).rgb).add(ldr.sample(screenUV.sub(px.mul(vec2(0, 1)))).rgb).mul(0.25);
    const out = aa.rgb.add(clamp(ldr.sample(screenUV).rgb.sub(near4), -0.09, 0.09).mul(q >= 2 ? 0.3 : 0.42)); pipe.outputNode = vec4(grade(out), 1); pipe.needsUpdate = true;
  }
  // Make the shaders without freezing the page (they are linked in the background). The renderer keeps separate programs for every nesting level it draws at,
  // and compileAsync() on its own makes them for level 0, while the scene is drawn one level down, from inside the final picture: so it is told the level.
  const RC = renderer._renderContexts, plain = RC && RC.get; let depth = 1; if (plain) RC.get = function (t, m, d) { const p = level >= 2 ? full : lite; if (d !== undefined && d >= 0 && p && t === p.renderTarget) depth = d; return plain.call(this, t, m, d); };
  // It writes each shader later, between two frames of the game, and asks the renderer then what the picture is made of (colour, normals, roughness). By that time the
  // renderer is on to something else, so High and Ultra got shaders with outputs missing, and what those draw is not seen: the builder is handed a view of the
  // renderer that keeps saying "this pass", and the renderer itself is left alone.
  const N = renderer._nodes, make = N && N.getForRenderAsync, views = new Map();
  if (make) N.getForRenderAsync = function (o) { const p = o.context.mrt ? full : lite; if (!p) return make.call(this, o); if (!views.has(p)) { const v = Object.create(renderer); v._renderTarget = p.renderTarget; v._mrt = o.context.mrt || null; views.set(p, v); } const own = this.renderer; this.renderer = views.get(p); try { return make.call(this, o); } finally { this.renderer = own; } };
  const cutAt = new THREE.Vector3(), turned = new THREE.Quaternion(); let first2 = true;
  async function compile(all) {
    const p = level >= 2 ? full : lite, rt = renderer.getRenderTarget(), m = renderer.getMRT(), off = [], cull = []; if (all) scene.traverse((o) => { if (o !== scene && !o.visible) { off.push(o); o.visible = true; } }); scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
    const own = RC && RC.get; if (own) RC.get = function (t, q, d = depth) { return own.call(this, t, q, d); }; renderer.setRenderTarget(p.renderTarget); renderer.setMRT(p._mrt || null); let job; try { job = renderer.compileAsync(scene, camera); } finally { if (own) RC.get = own; renderer.setRenderTarget(rt); renderer.setMRT(m); for (const o of off) o.visible = false; for (const o of cull) o.frustumCulled = true; } await job;
  }
  return { pipe, film, speed, hurt, fight, sat, lift, rebuild, compile, get pass() { return level >= 2 ? full : lite; }, get level() { return level; }, share(k) { part = k; if (sharp) sharp.k = k; }, get part() { return part; }, get sharp() { return sharp; }, build,
    render() {
      camera.updateMatrixWorld(); aim(); meter(); if (!sharp) { pipe.render(); return; } if (first2) { sharp.fresh = true; first2 = false; } const cut = cutAt.distanceTo(camera.position) > 3 || turned.angleTo(camera.quaternion) > 0.5; if (cut) sharp.fresh = true; cutAt.copy(camera.position); turned.copy(camera.quaternion);
      sharp.was.value.copy(pvp); pvp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); moves.on = true; moves.send(camera, pvp); renderer.getDrawingBufferSize(dims); const back = sharp.nudge(camera, dims.x, dims.y); try { pipe.render(); } finally { back(); }
    } };
}
