// The camera: ambient occlusion and wet reflections on High, bloom, speed blur, film grade, sharp edges.
import { THREE, U, TOUCH } from './core.js';
import { Fn, pass, mrt, output, normalView, metalness, roughness, vec2, vec3, vec4, float, uniform, mix, smoothstep, clamp, max, min, dot, pow, step, length, screenUV, screenCoordinate, fract, sin, time, packNormalToRGB, unpackRGBToNormal, sample, renderOutput, convertToTexture } from 'three/tsl';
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
const own = (value) => Fn((b) => b.material.transparent ? vec4(0) : value(b.material))();
function surface() {
  const m = mrt({ output, normal: own(() => vec4(packNormalToRGB(normalView), 1)), mr: own((k) => k.roughness === undefined && !k.roughnessNode ? vec4(0, 1, 0, 1) : vec4(metalness, roughness, 0, 1)) });
  m.setBlendMode('normal', new THREE.BlendMode(THREE.NormalBlending)); m.setBlendMode('mr', new THREE.BlendMode(THREE.NormalBlending)); return m;
}

export function buildPost(renderer, scene, camera) {
  const pipe = new THREE.RenderPipeline(renderer), speed = uniform(0), hurt = uniform(0), sat = uniform(1.17), lift = uniform(new THREE.Vector3(0.0, 0.004, 0.012)); pipe.outputColorTransform = false;
  let lite = null, full = null, level = -1;
  const grade = (c0) => {                      // on the tone-mapped picture: teal shadows, warm lights, a little more colour, soft corners, fine grain
    const c = clamp(c0, 0, 1), l = dot(c, vec3(0.2126, 0.7152, 0.0722)), s = mix(vec3(l), c, sat), toned = s.mul(mix(vec3(0.955, 0.99, 1.035), vec3(1.03, 1.004, 0.965), smoothstep(0.12, 0.75, l))).add(lift.mul(float(1).sub(l))), k = clamp(toned, 0, 1), curve = mix(k, k.mul(k).mul(float(3).sub(k.mul(2))), 0.32);
    const d = length(screenUV.sub(0.5).mul(vec2(1.05, 1))), vig = float(1).sub(smoothstep(0.42, 0.92, d).mul(0.34)), gr = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(0.016); return mix(curve.mul(vig), vec3(0.45, 0.02, 0.01), hurt.mul(smoothstep(0.3, 0.8, d)).mul(0.6)).add(gr);
  };
  function rebuild(q) {
    if (q === level) return; level = q; let col;
    if (q >= 2) {
      if (!full) { full = pass(scene, camera); full.setMRT(surface()); full.getTexture('normal').type = THREE.UnsignedByteType; full.getTexture('mr').type = THREE.UnsignedByteType; }
      const c = full.getTextureNode('output'), dp = full.getTextureNode('depth'), nt = full.getTextureNode('normal'), mr = full.getTextureNode('mr'), nn = sample((u) => unpackRGBToNormal(nt.sample(u))), a = ao(dp, nn, camera); a.resolutionScale = 0.5; a.radius.value = 0.9; a.thickness.value = 1.2; if (a.scale) a.scale.value = 1.15; if (a.samples) a.samples.value = 12;
      const occ = mix(float(0.35), float(1), a.getTextureNode().r); col = vec4(c.rgb.mul(occ), 1);
      if (q >= 3) { const r = ssr(c, dp, nn, { metalnessNode: mix(mr.r, float(1), smoothstep(0.3, 0.05, mr.g).mul(U.wet)), roughnessNode: mr.g, camera }); if (r.maxDistance) r.maxDistance.value = 34; if (r.thickness) r.thickness.value = 0.3; /* (its colour is already weighted by angle and distance; its fourth number is how far the ray went, not a coverage) */ col = vec4(col.rgb.add(clamp(r.rgb, vec3(0), vec3(6)).mul(step(dp.r, float(0.9999)))), 1); }
    } else { if (!lite) lite = pass(scene, camera); col = vec4(lite.getTextureNode('output').rgb, 1); }
    let hdr = col; if (q >= 1) { const src = q >= 2 ? full.getTextureNode('output') : lite.getTextureNode('output'), dir = screenUV.sub(0.5), st = dir.mul(speed.mul(length(dir)).mul(0.034)), b1 = src.sample(screenUV.sub(st)).rgb, b2 = src.sample(screenUV.sub(st.mul(2))).rgb, b3 = src.sample(screenUV.sub(st.mul(3))).rgb; hdr = vec4(mix(col.rgb, col.rgb.mul(0.34).add(b1.mul(0.28)).add(b2.mul(0.22)).add(b3.mul(0.16)), smoothstep(0.02, 0.15, speed)), 1); const bl = bloom(hdr, 0.2, 0.5, 1.45); if (TOUCH && bl.setResolutionScale) bl.setResolutionScale(0.35); hdr = hdr.add(bl); }
    const ldr = renderOutput(hdr), out = q >= 2 ? smaa(convertToTexture(ldr)) : fxaa(convertToTexture(ldr)); pipe.outputNode = vec4(grade(out.rgb), 1); pipe.needsUpdate = true;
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
  return { pipe, speed, hurt, sat, lift, rebuild, compile, get pass() { return level >= 2 ? full : lite; }, get level() { return level; }, render: () => pipe.render() };
}
