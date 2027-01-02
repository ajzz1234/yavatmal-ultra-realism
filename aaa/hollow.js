// The town of the original game is still needed for what is solid and what one can stand on, but nobody sees it any more. Built as it was, its walls lay in memory twice (some 140 MB as lists,
// 70 MB more on the graphics chip): on a phone that is what makes the system close the game. So it is built with an empty hand: every solid, every roof to stand on, no picture.
import { Ville, Builder } from '../src/ville.js';

const none = () => {};
// a graphics context that says yes to everything and keeps nothing
const mute = (gl) => new Proxy({}, { get(o, k) {
  if (k in o) return o[k]; const v = gl[k]; if (typeof v !== 'function') return v;
  return (o[k] = /^create/.test(k) ? () => ({}) : k === 'getShaderParameter' ? () => true : k === 'getProgramParameter' ? (p, what) => (what === gl.LINK_STATUS ? true : 0) : k === 'checkFramebufferStatus' ? () => gl.FRAMEBUFFER_COMPLETE : k === 'getExtension' || k === 'getUniformLocation' ? () => null : k === 'getShaderInfoLog' || k === 'getProgramInfoLog' ? () => '' : k === 'getAttribLocation' ? () => 0 : none);
}, set(o, k, v) { o[k] = v; return true; } });
export function hollowVille(gl) {
  const P = Builder.prototype, face = P.face; P.face = function (p, n, c, m, uv, w, h, s, tris = null) { if (!this.sansDalle) this.dalle(p, n, tris); };
  try { return new Ville(mute(gl), { shadowSize: 256 }); } finally { P.face = face; }
}
