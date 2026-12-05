// YAVATMAL : l'hélicoptère de l'académie Natraj, modélisé en code (cabine rouge à bulle vitrée, poutre de queue blanche, patins, deux demi-ailes avec
// leurs nacelles de roquettes, une mitrailleuse à six tubes sous le nez), ses roquettes, ses traçantes, et son bruit de rotor.
// Repère de la machine : x à droite, y en haut, z vers l'avant, le sol à y = 0 sous les patins.
import { Program, mul4 } from './glx.js';
import { HEAD, COMMON } from './sh_common.js';
import { Builder } from './ville.js';

const lin = (h) => [0, 2, 4].map(i => Math.pow(parseInt(h.slice(i + 1, i + 3), 16) / 255, 2.2));
const ROUGE = lin('#c4161c'), BLANC = lin('#ece9e0'), NOIR = lin('#1b1b1e'), GRIS = lin('#55585c'), OR = lin('#e0b020'), OLIVE = lin('#3c4030'), VERRE = [0.020, 0.040, 0.060],
  METAL = lin('#2a2c30'), VERT = [0.1, 1.6, 0.25], ROUGEL = [2.4, 0.15, 0.1], FLAMME = [5.0, 2.4, 0.5], TRAIT = [7.0, 5.0, 1.4];
// matières : 0 mat, 1 peinture brillante, 2 chrome, 3 feu, 5 verre, 6 disque du rotor (translucide)
const M = { mat: 0, peint: 1, chrome: 2, feu: 3, verre: 5, disque: 6 };

// Les points de la machine : où se trouvent la bouche de la mitrailleuse, les nacelles de roquettes, le moyeu.
export const BOUCHE = [0, 0.48, 3.10], NACELLES = [[1.9, 1.0, 0.92], [-1.9, 1.0, 0.92]], MOYEU = [0, 2.64, -0.05], QUEUE = [0.16, 1.72, -5.25], CANON = [0, 0.48, 1.95];

const VS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec3 aCol;
layout(location=3) in vec2 aUV;
layout(location=4) in vec4 aInfo;
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec3 vPos; out vec3 vN; out vec3 vCol; flat out float vM;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vPos = w.xyz; vN = mat3(uModel) * aNrm; vCol = aCol; vM = aInfo.x;
  gl_Position = uViewProj * w;
}
`;
const FS = HEAD + COMMON + `
in vec3 vPos; in vec3 vN; in vec3 vCol; flat in float vM;
uniform float uAlpha;
out vec4 o;
void main(){
  vec3 toF = vPos - uCam; float dist = length(toF); vec3 I = toF / dist;
  vec3 N = normalize(vN); if (dot(N, I) > 0.0) N = -N;
  int m = int(vM + 0.5);
  vec3 alb = vCol;
  float vis = 1.0 - townShadow(vPos + N * 0.08);
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * vis + ambient(N) * 1.05);
  vec3 R = reflect(I, N);
  vec3 env = R.y > 0.0 ? skyBase(R) : vec3(0.16, 0.12, 0.09) * (ambient(vec3(0.0, 1.0, 0.0)) * 2.0);
  float fr = pow(1.0 - max(dot(N, -I), 0.0), 4.0);
  vec3 H = normalize(uSunDir - I);
  if (m == 2) col = mix(col, min(env, vec3(2.4)) * vCol * 1.15, 0.82) + SUN_E * pow(max(dot(N, H), 0.0), 80.0) * 2.0 * vis;
  else if (m == 1) col = mix(col, min(env, vec3(3.0)), 0.05 + 0.40 * fr) + SUN_E * pow(max(dot(N, H), 0.0), 110.0) * 1.1 * vis;
  else if (m == 5) col = mix(col, min(env, vec3(3.2)) * vec3(0.55, 0.68, 0.80), 0.45 + 0.5 * fr) + SUN_E * pow(max(dot(N, H), 0.0), 140.0) * 2.0 * vis;
  else col += SUN_E * pow(max(dot(N, H), 0.0), 24.0) * 0.06 * vis;
  if (m == 3) col = vCol * (0.35 + 2.6 * max(uAtmo.y, 0.12));
  o = enc(applyHaze(col, I, dist), m == 6 ? uAlpha : 1.0);
}
`;

function geometrie(dessin) {
  const B = new Builder();
  B.sansDalle = true;      // rien de tout cela ne sert de toit
  dessin(B, B.frame(0, 0, 0));
  const v = [], i = [];
  for (const c of B.chunks.values()) { const base = v.length / 15; for (const x of c.v) v.push(x); for (const k of c.i) i.push(base + k); }
  return { v: new Float32Array(v), i: new Uint32Array(i) };
}
const sans = { noSolid: true };
const barre = (B, a, b, r0, r1, col, mat = M.mat, segs = 8, capA = true, capB = true) => B.tube(a, b, r0, r1, col, mat, segs, capA, capB);

// la carcasse : cabine, bulle, poutre de queue, patins, demi-ailes, nacelles, affût de la mitrailleuse, feux
function corps() {
  return geometrie((B, F) => {
    F.ball(0, 1.15, 0.2, 0.88, 0.78, 1.45, ROUGE, M.peint, 22, 12);
    F.ball(0, 0.80, 0.2, 0.895, 0.10, 1.47, OR, M.peint, 22, 4);                    // le liseré doré de l'académie
    F.ball(0, 1.22, 1.15, 0.78, 0.66, 0.92, VERRE, M.verre, 20, 10);                 // la bulle vitrée
    F.ball(0, 1.88, -0.10, 0.62, 0.42, 1.05, BLANC, M.peint, 18, 8);                 // le dessus de la cabine
    F.ball(0, 2.06, -0.78, 0.44, 0.30, 0.82, BLANC, M.peint, 16, 8);                 // le capot moteur
    for (const s of [-1, 1]) F.box(s * 0.80, 1.00, 0.50, 0.05, 0.55, 0.85, VERRE, M.verre, sans);      // les vitres de portière
    barre(B, [0, 2.12, -1.50], [0, 2.22, -1.85], 0.14, 0.11, NOIR, M.mat, 8);          // l'échappement
    barre(B, [0, 1.52, -1.00], [0, 1.74, -5.25], 0.42, 0.10, BLANC, M.peint, 14, false, true);      // la poutre de queue
    F.box(0, 1.15, -5.10, 0.07, 1.40, 0.82, ROUGE, M.peint, sans);                    // la dérive
    F.box(0, 1.70, -4.55, 1.50, 0.05, 0.42, BLANC, M.peint, sans);                    // le plan fixe
    F.ball(0, 2.52, -5.12, 0.06, 0.06, 0.06, ROUGEL, M.feu, 6, 4);
    barre(B, [0, 2.30, -0.05], [0, 2.64, -0.05], 0.10, 0.09, NOIR, M.mat, 8);          // le mât
    for (const s of [-1, 1]) {
      // les patins, leurs jambes, la pointe relevée
      barre(B, [s * 0.95, 0.10, -1.25], [s * 0.95, 0.10, 1.65], 0.055, 0.055, NOIR, M.mat, 8);
      barre(B, [s * 0.95, 0.10, 1.65], [s * 0.95, 0.36, 2.0], 0.055, 0.05, NOIR, M.mat, 8, false, true);
      barre(B, [s * 0.95, 0.10, 0.90], [s * 0.62, 0.80, 0.90], 0.045, 0.045, NOIR, M.mat, 6);
      barre(B, [s * 0.95, 0.10, -0.55], [s * 0.62, 0.90, -0.55], 0.045, 0.045, NOIR, M.mat, 6);
      // la demi-aile et sa nacelle de roquettes (sept tubes)
      F.box(s * 1.36, 0.98, 0.10, 1.10, 0.07, 0.52, GRIS, M.mat, sans);
      barre(B, [s * 1.9, 1.0, -0.42], [s * 1.9, 1.0, 0.92], 0.19, 0.19, OLIVE, M.mat, 12, false, true);
      barre(B, [s * 1.9, 1.0, -0.42], [s * 1.9, 1.0, -0.72], 0.19, 0.07, OLIVE, M.mat, 10, false, true);
      F.box(s * 1.9, 0.75, 0.05, 0.05, 0.28, 0.40, GRIS, M.mat, sans);
      for (let k = 0; k < 7; k++) { const a = k / 6 * 6.2832, r = k ? 0.115 : 0; F.ball(s * 1.9 + Math.cos(a) * r, 1.0 + Math.sin(a) * r, 0.925, 0.042, 0.042, 0.02, NOIR, M.mat, 6, 4); }
      F.ball(s * 1.9, 1.0, 0.0, 0.03, 0.03, 0.03, s > 0 ? VERT : ROUGEL, M.feu, 6, 4);
    }
    // l'affût de la mitrailleuse sous le nez, et le phare
    F.box(0, 0.36, 1.62, 0.30, 0.24, 0.50, METAL, M.mat, sans);
    F.ball(0, 0.62, 1.9, 0.11, 0.07, 0.14, [4, 4, 3.2], M.feu, 8, 4);
  });
}
// les six tubes de la mitrailleuse : une pièce qui tourne autour de son axe (z), le pivot est à l'origine
function canon() {
  return geometrie((B, F) => {
    barre(B, [0, 0, -0.30], [0, 0, 0.22], 0.115, 0.115, METAL, M.mat, 10);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.2832, x = Math.cos(a) * 0.062, y = Math.sin(a) * 0.062; barre(B, [x, y, 0.2], [x, y, 1.15], 0.022, 0.020, NOIR, M.chrome, 6, false, true); }
    barre(B, [0, 0, 0.62], [0, 0, 0.68], 0.100, 0.100, METAL, M.mat, 10);
    barre(B, [0, 0, 1.10], [0, 0, 1.16], 0.092, 0.092, METAL, M.mat, 10);
  });
}
// le rotor principal : un moyeu et quatre pales (le pivot est à l'origine) ; un disque flou pour la vitesse
function rotor() {
  return geometrie((B, F) => {
    barre(B, [0, -0.06, 0], [0, 0.14, 0], 0.17, 0.15, NOIR, M.mat, 10);
    for (let k = 0; k < 4; k++) {
      const G = B.frame(0, 0, k * Math.PI / 2);
      G.box(0, 0.04, 2.1, 0.27, 0.035, 4.0, NOIR, M.mat, sans);
      G.box(0, 0.042, 3.85, 0.275, 0.035, 0.5, OR, M.mat, sans);
    }
  });
}
function disque() {
  return geometrie((B) => {
    const pts = []; for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832; pts.push([Math.cos(a) * 4.15, Math.sin(a) * 4.15]); }
    B.poly(pts, 0.05, [0.06, 0.06, 0.07], M.disque);
  });
}
// le rotor de queue : deux pales en croix, autour de l'axe x
function queue() {
  return geometrie((B, F) => {
    barre(B, [-0.04, 0, 0], [0.06, 0, 0], 0.055, 0.055, NOIR, M.mat, 8);
    F.box(0.07, -0.44, 0, 0.025, 0.88, 0.13, NOIR, M.mat, sans);
    F.box(0.07, -0.03, 0, 0.025, 0.06, 0.88, NOIR, M.mat, sans);
  });
}
// une roquette : corps, ogive, ailettes, et sa flamme (la queue est à l'origine, le nez vers +z)
function roquette() {
  return geometrie((B, F) => {
    barre(B, [0, 0, 0], [0, 0, 1.25], 0.075, 0.075, BLANC, M.peint, 10, false, false);
    barre(B, [0, 0, 1.25], [0, 0, 1.62], 0.075, 0.005, ROUGE, M.peint, 10, true, true);
    barre(B, [0, 0, 0.02], [0, 0, 0.05], 0.06, 0.06, METAL, M.mat, 8, true, true);
    F.box(0, -0.17, 0.10, 0.014, 0.34, 0.26, GRIS, M.mat, sans);
    F.box(0, -0.007, 0.10, 0.34, 0.014, 0.26, GRIS, M.mat, sans);
    barre(B, [0, 0, 0], [0, 0, -1.1], 0.075, 0.0, FLAMME, M.feu, 8, false, false);
    barre(B, [0, 0, 0], [0, 0, -0.55], 0.12, 0.0, [3.0, 1.0, 0.2], M.feu, 8, false, false);
  });
}
// une traçante : deux lames en croix, longueur 1 le long de z
function trait() {
  return geometrie((B, F) => {
    F.box(0, -0.5, 0.5, 0.05, 1.0, 1.0, TRAIT, M.feu, sans);
    F.box(0, -0.025, 0.5, 1.0, 0.05, 1.0, TRAIT, M.feu, sans);
  });
}

// ---------- matrices ----------
const I4 = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
// translation · lacet (autour de y) · tangage (autour de x, positif nez en bas) · roulis (autour de z, positif : le côté +x monte)
export function modele(out, x, y, z, th, tang = 0, roul = 0) {
  const cy = Math.cos(th), sy = Math.sin(th), cx = Math.cos(tang), sx = Math.sin(tang), cz = Math.cos(roul), sz = Math.sin(roul);
  const a0 = cz, a1 = -sz, a2 = 0, a3 = cx * sz, a4 = cx * cz, a5 = -sx, a6 = sx * sz, a7 = sx * cz, a8 = cx;
  out[0] = cy * a0 + sy * a6; out[4] = cy * a1 + sy * a7; out[8] = cy * a2 + sy * a8;
  out[1] = a3; out[5] = a4; out[9] = a5;
  out[2] = -sy * a0 + cy * a6; out[6] = -sy * a1 + cy * a7; out[10] = -sy * a2 + cy * a8;
  out[3] = out[7] = out[11] = 0; out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
  return out;
}
// Un point de la machine (repère local) dans le monde.
export function pointDe(h, lx, ly, lz, out = [0, 0, 0]) {
  const m = modele(pointDe._m || (pointDe._m = new Float32Array(16)), h.x, h.y, h.z, h.th, h.tang || 0, h.roul || 0);
  out[0] = m[0] * lx + m[4] * ly + m[8] * lz + m[12]; out[1] = m[1] * lx + m[5] * ly + m[9] * lz + m[13]; out[2] = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
  return out;
}
const tourne = (axe, ang, p) => {      // rotation autour d'un axe unitaire passant par p
  const [x, y, z] = axe, c = Math.cos(ang), s = Math.sin(ang), t = 1 - c, m = I4();
  m[0] = c + x * x * t; m[4] = x * y * t - z * s; m[8] = x * z * t + y * s;
  m[1] = y * x * t + z * s; m[5] = c + y * y * t; m[9] = y * z * t - x * s;
  m[2] = z * x * t - y * s; m[6] = z * y * t + x * s; m[10] = c + z * z * t;
  for (let i = 0; i < 3; i++) m[12 + i] = p[i] - (m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2]);
  return m;
};

export class Helico {
  constructor(gl) { this.gl = gl; this.pret = false; }
  construire() {
    if (this.pret) return;
    const gl = this.gl;
    this.prog = new Program(gl, VS, FS, 'helico');
    const monter = (m) => {
      const va = gl.createVertexArray(); gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
      let o = 0;
      for (const [loc, size] of [[0, 3], [1, 3], [2, 3], [3, 2], [4, 4]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 60, o); o += size * 4; }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { va, n: m.i.length };
    };
    this.corps = monter(corps()); this.canon = monter(canon()); this.rotor = monter(rotor()); this.disque = monter(disque()); this.queue = monter(queue());
    this.roq = monter(roquette()); this.trait = monter(trait());
    this.pret = true;
  }
  // machines : [{ x, y, z, th, tang, roul, rot (angle du rotor), om (vitesse du rotor 0…1), tube (angle du canon), cache }] ; roquettes : [{ x, y, z, th, tang }] ;
  // traits : [{ x0, y0, z0, x1, y1, z1, e (épaisseur) }] ; tout en coordonnées du monde.
  draw(setCommon, { machines = [], roquettes = [], traits = [] } = {}, origin) {
    if (!machines.length && !roquettes.length && !traits.length) return;
    this.construire();
    const gl = this.gl, pr = this.prog, a = I4(), b = I4(), c = I4(), mod = I4();
    setCommon(pr);
    pr.set('uAlpha', 1);
    gl.disable(gl.CULL_FACE);
    const tracer = (m, mat) => { pr.set('uModel', mat); gl.bindVertexArray(m.va); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
    for (const h of machines) {
      modele(mod, h.x - origin.x, h.y, h.z - origin.z, h.th, h.tang || 0, h.roul || 0);
      tracer(this.corps, mod);
      const t = I4(); t[12] = CANON[0]; t[13] = CANON[1]; t[14] = CANON[2]; mul4(a, mod, t); mul4(b, a, tourne([0, 0, 1], h.tube || 0, [0, 0, 0])); tracer(this.canon, b);
      const r = I4(); r[12] = MOYEU[0]; r[13] = MOYEU[1]; r[14] = MOYEU[2]; mul4(a, mod, r); mul4(b, a, tourne([0, 1, 0], h.rot || 0, [0, 0, 0])); tracer(this.rotor, b);
      const q = I4(); q[12] = QUEUE[0]; q[13] = QUEUE[1]; q[14] = QUEUE[2]; mul4(a, mod, q); mul4(b, a, tourne([1, 0, 0], (h.rot || 0) * 2.4, [0, 0, 0])); tracer(this.queue, b);
    }
    // les roquettes en vol, les traçantes
    for (const q of roquettes) { modele(mod, q.x - origin.x, q.y, q.z - origin.z, q.th, q.tang || 0, 0); tracer(this.roq, mod); }
    for (const t of traits) {
      const dx = t.x1 - t.x0, dy = t.y1 - t.y0, dz = t.z1 - t.z0, l = Math.hypot(dx, dy, dz);
      if (l < 0.01) continue;
      modele(mod, t.x0 - origin.x, t.y0, t.z0 - origin.z, Math.atan2(dx, dz), -Math.asin(Math.max(-1, Math.min(1, dy / l))), 0);
      const e = t.e || 1; for (let k = 0; k < 4; k++) { mod[k] *= e; mod[4 + k] *= e; mod[8 + k] *= l; }
      tracer(this.trait, mod);
    }
    // le disque flou du rotor : translucide, de plus en plus visible quand il tourne vite
    const lourd = machines.filter(h => (h.om || 0) > 0.3);
    if (lourd.length) {
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
      for (const h of lourd) {
        pr.set('uAlpha', Math.min(0.30, (h.om - 0.3) * 0.43));
        modele(mod, h.x - origin.x, h.y, h.z - origin.z, h.th, h.tang || 0, h.roul || 0);
        const r = I4(); r[12] = MOYEU[0]; r[13] = MOYEU[1]; r[14] = MOYEU[2]; mul4(a, mod, r); tracer(this.disque, a);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }
}

// ---------- le son : le battement du rotor, la turbine, la mitrailleuse, le départ d'une roquette ----------
// Rien n'est tiré d'un échantillon : le rotor est un bruit brun haché dix fois par seconde (une claque par pale), la rafale est un claquement sec sur un
// coup sourd. Tout passe par la sortie « film » du son du jeu et se tait quand on n'est pas aux commandes.
export class SonHeli {
  constructor(sound) { this.sound = sound; this.pret = false; this.tTir = 0; }
  init() {
    if (this.pret) return true;
    const s = this.sound, ctx = s && s.ctx;
    if (!ctx || !s.film) return false;
    this.ctx = ctx;
    const sr = ctx.sampleRate;
    // le battement : cinq claques en une demi-seconde, bouclé sans raccord
    const n = Math.floor(sr * 0.5), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, ph = (t * 10) % 1, env = Math.exp(-ph * 7.0);
      a += ((Math.random() * 2 - 1) - a) * 0.16; b += (a - b) * 0.16;
      d[i] = b * 2.6 * env + Math.sin(6.2832 * 62 * t) * 0.34 * env * env + Math.sin(6.2832 * 10 * t) * 0.10;
    }
    this.bat = buf;
    // une rafale : claquement bref + coup sourd + queue
    const nt = Math.floor(sr * 0.26), tir = ctx.createBuffer(1, nt, sr), g = tir.getChannelData(0);
    let ph = 0, lp = 0;
    for (let i = 0; i < nt; i++) {
      const t = i / sr, f = 46 + 120 * Math.exp(-t / 0.028);
      ph += 6.2832 * f / sr; lp += ((Math.random() * 2 - 1) - lp) * 0.35;
      g[i] = (Math.random() * 2 - 1) * Math.exp(-t / 0.0065) * 0.8 + Math.sin(ph) * Math.exp(-t / 0.050) * 0.95 + lp * Math.exp(-t / 0.075) * 0.38;
    }
    this.tir = tir;
    // le souffle d'une roquette qui part
    const nr = Math.floor(sr * 1.3), roq = ctx.createBuffer(1, nr, sr), r = roq.getChannelData(0);
    let u = 0, v = 0;
    for (let i = 0; i < nr; i++) { const t = i / sr; u += ((Math.random() * 2 - 1) - u) * 0.30; v += (u - v) * 0.30; r[i] = v * 2.2 * Math.min(1, t / 0.03) * Math.exp(-t / 0.42); }
    this.roq = roq;
    // les boucles : le rotor et le sifflement de la turbine
    this.sortie = ctx.createGain(); this.sortie.gain.value = 0; this.sortie.connect(s.film);
    this.src = ctx.createBufferSource(); this.src.buffer = this.bat; this.src.loop = true; this.src.playbackRate.value = 0.4;
    const lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 900; lpf.Q.value = 0.5;
    this.src.connect(lpf); lpf.connect(this.sortie); this.src.start();
    this.tur = ctx.createGain(); this.tur.gain.value = 0; this.tur.connect(s.film);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 4; bp.connect(this.tur);
    this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth'; this.o1.frequency.value = 600; this.o1.connect(bp); this.o1.start();
    this.o2 = ctx.createOscillator(); this.o2.type = 'triangle'; this.o2.frequency.value = 900; this.o2.connect(bp); this.o2.start();
    this.pret = true;
    return true;
  }
  // actif : on est aux commandes ; om : vitesse du rotor (0…1) ; vit : vitesse de la machine (m/s)
  regler(actif, om, vit, vol = 1) {
    if (!this.pret && !(actif && this.init())) return;
    const ctx = this.ctx, t = ctx.currentTime, k = Math.max(0, Math.min(1, om));
    this.sortie.gain.setTargetAtTime(actif ? 0.60 * vol * Math.min(1, k * 1.5) : 0, t, 0.12);
    this.src.playbackRate.setTargetAtTime(0.30 + 0.80 * k + Math.min(0.12, vit * 0.004), t, 0.10);
    this.tur.gain.setTargetAtTime(actif ? 0.014 * vol * k : 0, t, 0.15);
    this.o1.frequency.setTargetAtTime(380 + 1100 * k, t, 0.15); this.o2.frequency.setTargetAtTime(560 + 1650 * k, t, 0.15);
  }
  joue(buf, gain, rate, dans = 0) {
    if (!this.pret || this.ctx.state !== 'running') return;
    const ctx = this.ctx, s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(this.sound.film); s.start(ctx.currentTime + dans);
  }
  rafale() { if (!this.init()) return; this.joue(this.tir, 0.55, 0.92 + Math.random() * 0.18); }
  depart() { if (!this.init()) return; this.joue(this.roq, 0.55, 0.9 + Math.random() * 0.2); this.joue(this.tir, 0.6, 0.55, 0.01); }
}
