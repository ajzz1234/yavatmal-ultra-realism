// The camera: contact shade, shafts of sunlight in the dust, wet reflections, bloom, speed blur, an eye that gets used to shade, film tones, sharp edges.
import { THREE, U, TOUCH, sunTex, lampTex, mapUV, probe, light } from './core.js';
import { Fn, pass, mrt, output, normalView, metalness, roughness, vec2, vec3, vec4, float, uniform, mix, smoothstep, clamp, max, min, dot, pow, step, length, screenUV, screenCoordinate, fract, sin, time, packNormalToRGB, unpackRGBToNormal, sample, renderOutput, convertToTexture, rtt, uv, exp, normalize, Loop, If, int, getViewPosition, atan, cos, abs, screenSize } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { smaa } from 'three/addons/tsl/display/SMAANode.js';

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
  const pipe = new THREE.RenderPipeline(renderer), speed = uniform(0), hurt = uniform(0), sat = uniform(1.24), lift = uniform(new THREE.Vector3(0.0, 0.004, 0.012)); pipe.outputColorTransform = false; renderer.toneMapping = THREE.AgXToneMapping;
  let lite = null, full = null, level = -1;
  const grade = (c0) => {                      // on the tone-mapped picture: contrast, cool shadows and warm lights, soft corners, fine grain
    const c = clamp(c0, 0, 1), l = dot(c, vec3(0.2126, 0.7152, 0.0722)), s = mix(vec3(l), c, sat), toned = s.mul(mix(vec3(0.965, 0.995, 1.03), vec3(1.022, 1.004, 0.975), smoothstep(0.1, 0.75, l))).add(lift.mul(float(1).sub(l))), k = clamp(toned, 0, 1), curve = mix(k, k.mul(k).mul(float(3).sub(k.mul(2))), 0.62);
    const d = length(screenUV.sub(0.5).mul(vec2(1.05, 1))), vig = float(1).sub(smoothstep(0.38, 0.95, d).mul(0.36)), gr = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(mix(float(0.03), float(0.012), l)); return mix(curve.mul(vig), vec3(0.45, 0.02, 0.01), hurt.mul(smoothstep(0.3, 0.8, d)).mul(0.6)).add(gr);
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
  // the eye: in a shaded lane it opens up, out in the sun it closes again; metered on the light maps in front of the camera
  let gain = 0, dusk = 1; const F = new THREE.Vector3(); let last = 0;
  function meter() {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; camera.getWorldDirection(F); const p = camera.position, h = Math.hypot(F.x, F.z) || 1, fx = F.x / h, fz = F.z / h; let sum = 0, n = 0;
    for (const d of [2, 7, 14, 26, 48]) for (const a of [-0.42, 0, 0.42]) { const c = Math.cos(a), s = Math.sin(a), [sk, su] = probe(p.x + (fx * c - fz * s) * d, p.z + (fz * c + fx * s) * d, 1.6 + Math.max(0, p.y - 4)), w = 1 / (1 + d * 0.03); sum += Math.log(sk * sk * light.esky + su * light.esun + 0.05) * w; n += w; }
    const open = Math.log(light.esky + light.esun + 0.05), g = 1 + (clampN(Math.exp((open - sum / n) * 0.34), 0.92, 1.48) - 1) * (1 - Math.min(1, U.night.value * 1.1));      // after dark the lamps rule, and the eye stays as it is
    gain = gain && dt < 0.09 ? gain + (g - gain) * (1 - Math.exp(-dt * 1.6)) : g; { const w = 1 + 2.5 * Math.min(1, U.night.value) * (1 - Math.min(1, Math.max(0, U.mains.value) * 2.5)); dusk += (w - dusk) * (1 - Math.exp(-dt * (w > dusk ? 1.1 : 4))); }      // in a power cut the eye gets used to the dark, and starlight is enough to find the way
    renderer.toneMappingExposure = light.exp * gain * dusk;
  }
  const V = new THREE.Vector3(), p1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), M4 = new THREE.Matrix4(); let t0 = 0, first = true;
  function aim() {
    const t = performance.now(), dt = Math.max(0.004, (t - t0) / 1000); t0 = t; pInv.value.copy(camera.projectionMatrixInverse); cam.value.copy(camera.matrixWorld); eye.value.setFromMatrixPosition(camera.matrixWorld); q1.setFromRotationMatrix(camera.matrixWorld);
    // turning the head blurs less than travelling does; a cut does not blur at all
    const jump = first || p1.distanceTo(eye.value) > 6 || dt > 0.12; if (jump) { p1.copy(eye.value); q0.copy(q1); } M4.compose(p1, q0.slerp(q1, 0.6), one).invert(); was.value.multiplyMatrices(camera.projectionMatrix, M4); shutter.value = Math.min(1.6, (1 / 60) / dt); { const v = p1.distanceTo(eye.value) / dt, w = 2 * Math.acos(Math.min(1, Math.abs(q0.dot(q1)))) / dt, k = level < 1 ? 3 : 1; going.value = !jump && (v > 1.7 * k || w > 0.45 * k) ? 1 : 0; } airy.value = Math.max(U.haze.value, U.night.value); p1.copy(eye.value); q0.copy(q1); first = false;
    V.copy(U.sunDir.value).multiplyScalar(500).add(eye.value).applyMatrix4(camera.matrixWorldInverse); const front = V.z < 0; V.applyMatrix4(camera.projectionMatrix); const x = V.x * 0.5 + 0.5, y = 0.5 - V.y * 0.5, out = Math.max(0, -x, x - 1, -y, y - 1); sunAt.value.set(x, y, front && U.night.value < 0.5 ? Math.max(0, 1 - out * 2.5) * U.haze.value : 0);
  }
  function rebuild(q) {
    if (q === level) return; level = q; let col;
    if (q >= 2) {
      if (!full) { full = pass(scene, camera); full.setMRT(surface()); full.getTexture('normal').type = THREE.UnsignedByteType; full.getTexture('mr').type = THREE.UnsignedByteType; }
      const c = full.getTextureNode('output'), dp = full.getTextureNode('depth'), nt = full.getTextureNode('normal'), mr = full.getTextureNode('mr'), nn = sample((u) => unpackRGBToNormal(nt.sample(u))), a = ao(dp, nn, camera); a.resolutionScale = 0.5; a.radius.value = 0.9; a.thickness.value = 1.2; if (a.scale) a.scale.value = 1.15; if (a.samples) a.samples.value = 12;
      const occ = mix(a.getTextureNode().r, float(1), smoothstep(180, 360, length(spot(dp, screenUV)))) /* (that far off, the depth picture is too coarse for it: it drew bars on the hills) */, k = clamp(c.rgb, 0, 1).mul(0.35); col = vec4(c.rgb.mul(mix(occ, float(1), k.add(0.16))), 1);
      if (q >= 3) { const r = ssr(c, dp, nn, { metalnessNode: mix(mr.r, float(1), smoothstep(0.3, 0.05, mr.g).mul(U.wet)), roughnessNode: mr.g, camera }); if (r.maxDistance) r.maxDistance.value = 34; if (r.thickness) r.thickness.value = 0.3; /* (its colour is already weighted by angle and distance; its fourth number is how far the ray went, not a coverage) */ col = vec4(col.rgb.add(clamp(r.rgb, vec3(0), vec3(6)).mul(step(dp.r, float(0.9999)))), 1); }
    } else { if (!lite) lite = pass(scene, camera); col = vec4(lite.getTextureNode('output').rgb, 1); }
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
    let hdr = vec4(trail.add(glare), 1); if (q >= 1) { const bl = bloom(hdr, 0.17, 0.7, 1.15); if (TOUCH && bl.setResolutionScale) bl.setResolutionScale(q >= 2 ? 0.5 : 0.35); hdr = hdr.add(bl); }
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
  async function compile(all) {
    const p = level >= 2 ? full : lite, rt = renderer.getRenderTarget(), m = renderer.getMRT(), off = [], cull = []; if (all) scene.traverse((o) => { if (o !== scene && !o.visible) { off.push(o); o.visible = true; } }); scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
    const own = RC && RC.get; if (own) RC.get = function (t, q, d = depth) { return own.call(this, t, q, d); }; renderer.setRenderTarget(p.renderTarget); renderer.setMRT(p._mrt || null); let job; try { job = renderer.compileAsync(scene, camera); } finally { if (own) RC.get = own; renderer.setRenderTarget(rt); renderer.setMRT(m); for (const o of off) o.visible = false; for (const o of cull) o.frustumCulled = true; } await job;
  }
  return { pipe, speed, hurt, sat, lift, rebuild, compile, get pass() { return level >= 2 ? full : lite; }, get level() { return level; }, render: () => { aim(); meter(); pipe.render(); } };
}
