// A sharp picture out of few pixels. The world is drawn with fewer pixels than the screen has, each time shifted by a fraction of a pixel; what the last pictures saw is carried over to where it
// is now and added up, so after a few frames every pixel of the screen has been looked at many times. It also smooths the edges, which used to cost a step of its own. Where something new comes
// into view, or moves by itself, the old picture does not fit what stands around that spot now and is pulled back to it, so nothing leaves a ghost.
import { THREE } from './core.js';
import { moves } from './moves.js';
import { Fn, vec2, vec3, vec4, float, uniform, mix, clamp, max, min, dot, exp, length, smoothstep, uv, texture, passTexture, If, sqrt, abs, step } from 'three/tsl';
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, STEPS = Array.from({ length: 24 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]), quad = new THREE.QuadMesh(), size = new THREE.Vector2(); let kept;
export class Clear extends THREE.TempNode {
  static get type() { return 'Clear'; }
  // now: the small picture (after the film tones, so bright dots cannot rule); world(at, px, from): the nearest place seen around there, from: where on the screen that one is
  constructor(now, world) {
    super('vec4'); this.updateBeforeType = THREE.NodeUpdateType.FRAME; this.now = now; this.world = world; this.k = 1; this.turn = 0; this.fresh = true; this.shift = uniform(new THREE.Vector2()); this.was = uniform(new THREE.Matrix4()); this.keep = uniform(1); const mk = () => new THREE.RenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType }); this.rt = [mk(), mk()]; this.old = texture(this.rt[1].texture); this.mat = new THREE.NodeMaterial(); this.mat.name = 'clear'; this.out = passTexture(this, this.rt[0].texture);
  }
  getTextureNode() { return this.out; }
  // the shift for the next picture, in small pixels, written into the camera for as long as it draws
  nudge(camera, w, h) { const [x, y] = STEPS[this.turn = (this.turn + 1) % STEPS.length]; this.shift.value.set(x, y); const e = camera.projectionMatrix.elements, a = e[8], b = e[9]; e[8] += 2 * x / (w * this.k); e[9] -= 2 * y / (h * this.k); return () => { e[8] = a; e[9] = b; }; }
  updateBefore({ renderer }) {
    renderer.getDrawingBufferSize(size); const w = size.x, h = size.y, a = this.rt[this.turn & 1], b = this.rt[1 - (this.turn & 1)]; if (a.width !== w || a.height !== h) { for (const t of this.rt) t.setSize(w, h); this.fresh = true; } this.keep.value = this.fresh ? 0 : 1; this.fresh = false; this.old.value = b.texture; this.out.value = a.texture;
    kept = THREE.RendererUtils.resetRendererState(renderer, kept); const real = renderer.getDrawingBufferSize, k = this.k; renderer.getDrawingBufferSize = (t) => { real.call(renderer, t); return t.set(Math.max(1, Math.floor(t.x * k)), Math.max(1, Math.floor(t.y * k))); };      // everything that makes the small picture asks how big it is
    try { renderer.setRenderTarget(a); quad.material = this.mat; quad.name = 'clear'; quad.render(renderer); } finally { renderer.getDrawingBufferSize = real; renderer.setRenderTarget(null); THREE.RendererUtils.restoreRendererState(renderer, kept); const gl = renderer.backend.state; if (gl && gl.viewport) { gl.viewport(0, 0, w, h); gl.scissor(0, 0, w, h); } }      // (WebGL set the window of the picture around this one back while it still believed the small size)
  }
  setup() {
    this.mat.fragmentNode = Fn(() => {
      const at = uv(), n = vec2(this.now.size(0)).toVar(), px = vec2(1).div(n).toVar(), here = at.mul(n).toVar(), base = here.sub(this.shift).sub(0.5).round().toVar(), nine = [], m1 = vec3(0).toVar(), m2 = vec3(0).toVar();
      for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const t = base.add(vec2(x, y)).add(0.5).toVar(), c = this.now.sample(clamp(t.mul(px), px.mul(0.5), float(1).sub(px.mul(0.5)))).rgb.toVar(), d = here.sub(t.add(this.shift)).toVar(); nine.push([c, d, x, y]); m1.addAssign(c); m2.addAssign(c.mul(c)); }
      const mid = m1.div(9).toVar(), dev = sqrt(max(m2.div(9).sub(mid.mul(mid)), 0)).toVar();
      // where this spot was a picture ago. The nearest of the things around it counts, so edges travel with what is in front
      const from = at.toVar(), P = this.world(at, px, from).toVar(), { to, hit } = moves.before(P, at), c0 = this.was.mul(vec4(to, 1)).toVar(), went = c0.xy.div(c0.w.max(0.01)).mul(vec2(0.5, -0.5)).add(0.5).sub(from).add(at).toVar();
      const N = vec2(this.old.size(0)).toVar(), q = went.mul(N).toVar(), f0 = q.sub(0.5).floor().add(0.5).toVar(), f = q.sub(f0).toVar(), w0 = f.mul(float(-0.5).add(f.mul(float(1).sub(f.mul(0.5))))), w1 = float(1).add(f.mul(f).mul(f.mul(1.5).sub(2.5))).toVar(), w2 = f.mul(float(0.5).add(f.mul(float(2).sub(f.mul(1.5))))).toVar(), w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)), w12 = w1.add(w2).toVar(), a0 = f0.sub(1).div(N), a3 = f0.add(2).div(N), a12 = f0.add(w2.div(w12)).div(N);
      const H = (u, v, w) => this.old.sample(vec2(u, v)).mul(w), old = H(a12.x, a12.y, w12.x.mul(w12.y)).add(H(a0.x, a12.y, w0.x.mul(w12.y))).add(H(a3.x, a12.y, w3.x.mul(w12.y))).add(H(a12.x, a0.y, w12.x.mul(w0.y))).add(H(a12.x, a3.y, w12.x.mul(w3.y))).toVar(), tot = w12.x.mul(w12.y).add(w0.x.mul(w12.y)).add(w3.x.mul(w12.y)).add(w12.x.mul(w0.y)).add(w12.x.mul(w3.y)); old.divAssign(tot);
      const ok = this.keep.mul(step(0.0, min(min(went.x, went.y), min(float(1).sub(went.x), float(1).sub(went.y))))).toVar(), go = length(went.sub(at).mul(N)).toVar(), mark = this.old.sample(went).a.toVar(), seen = abs(mark).mul(ok).toVar(), other = step(0.5, abs(hit.sub(step(mark, 0.0)))).mul(ok).toVar();      // below nothing: something that moves stood there. Who has just left the spot, or come to it, does not count for what is there now
      // the picture of now, for this very spot, out of the nine places around it. What has only just come into view is smoothed along its edges, so they do not stand there in steps
      const L = new Map(nine.map(([c, , x, y]) => [x + ',' + y, dot(c, vec3(0.3, 0.59, 0.11)).toVar()])), l = (x, y) => L.get(x + ',' + y), g = vec2(l(1, -1).add(l(1, 0).mul(2)).add(l(1, 1)).sub(l(-1, -1)).sub(l(-1, 0).mul(2)).sub(l(-1, 1)), l(-1, 1).add(l(0, 1).mul(2)).add(l(1, 1)).sub(l(-1, -1)).sub(l(0, -1).mul(2)).sub(l(1, -1))).toVar(), G = length(g).toVar(), dir = g.div(G.max(1e-4)).toVar(), edge = smoothstep(0.08, 0.5, G).mul(smoothstep(12, 3, seen)).toVar(), sum = vec3(0).toVar(), ws = float(0).toVar();
      for (const [c, d] of nine) { const a = dot(d, dir), b = d.x.mul(dir.y).sub(d.y.mul(dir.x)), w = exp(a.mul(a).mul(mix(float(2.6), float(1.9), edge)).add(b.mul(b).mul(mix(float(2.6), float(0.55), edge))).negate()).toVar(); sum.addAssign(c.mul(w)); ws.addAssign(w); } const now = sum.div(ws).toVar();
      // pulled back into what stands around here now; a picture that stands still is trusted more
      const room = dev.mul(mix(float(1.5), float(1.0), smoothstep(0.2, 6, go))).add(0.002).toVar(), off = old.rgb.sub(mid).toVar(), un = abs(off.div(room)).toVar(), far = max(un.x, max(un.y, un.z)).toVar(), held = mid.add(off.div(max(far, 1))).toVar();
      const wt = max(float(1).div(seen.add(1)), mix(float(0.05), float(0.12), smoothstep(0.5, 12, go))).toVar(); wt.assign(mix(float(1), wt, ok)); If(far.greaterThan(3), () => { seen.assign(min(seen, 4)); }); If(other.greaterThan(0.5), () => { wt.assign(max(wt, 0.55)); seen.assign(min(seen, 1)); });
      return vec4(clamp(mix(held, now, wt), 0, 1), min(seen.add(1), 24).mul(float(1).sub(hit.mul(2))));
    })(); this.mat.needsUpdate = true; return this.out;
  }
  dispose() { for (const t of this.rt) t.dispose(); this.mat.dispose(); }
}
// Fewer pixels would also take the coarser version of every texture: the finer one is asked for, as if all the pixels were drawn (only WebGL writes its shaders this way)
export function finer(renderer, by) {
  const be = renderer.backend, make = be && be.createNodeBuilder; if (!make || !by || !be.gl) return; let done = false;
  be.createNodeBuilder = function (o, r) { const b = make.call(this, o, r); if (!done) { done = true; const P = Object.getPrototypeOf(b), plain = P.generateTexture; if (plain && P.generateTextureBias) P.generateTexture = function (t, prop, at, depth, off) { return this.shaderStage === 'fragment' && !t.isDepthTexture && !t.isRenderTargetTexture && t.generateMipmaps !== false ? this.generateTextureBias(t, prop, at, by.toFixed(2), depth, off) : plain.call(this, t, prop, at, depth, off); }; } return b; };
}
