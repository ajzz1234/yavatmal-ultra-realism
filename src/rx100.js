// YAVATMAL : la Yamaha RX100, modélisée en code (empattement 1,24 m, longueur 2,04 m, roues à rayons de 18 pouces, selle à
// 76 cm, 98 cm³ deux-temps : cylindre à ailettes, long échappement chromé à droite) et son bruit de deux-temps.
// Repère de la moto : x à droite, y en haut, z vers l'avant, le sol à y = 0 entre les deux roues.
import { Program, mul4 } from './glx.js';
import { HEAD, COMMON } from './sh_common.js';
import { Builder } from './ville.js';

export const ASSISE = 0.86, RECUL = -0.24;      // où se place le bassin du pilote
export const COULEURS = { rouge: [0.34, 0.006, 0.010], noir: [0.010, 0.010, 0.012], blanc: [0.74, 0.73, 0.70], bleu: [0.012, 0.040, 0.20], gris: [0.30, 0.31, 0.33] };
const lin = (h) => [0, 2, 4].map(i => Math.pow(parseInt(h.slice(i + 1, i + 3), 16) / 255, 2.2));
const NOIR = lin('#141416'), CAOUT = lin('#101011'), CHROME = lin('#cfd3d6'), ALU = lin('#8d9093'), FONTE = lin('#3b3d40'),
  OR = lin('#d8a62a'), BLANC = lin('#f1eee6'), ROUGE = lin('#c0121a'), AMBRE = [1.0, 0.45, 0.03], VERRE = [1.0, 0.92, 0.72];
// matières : 0 mat, 1 peinture de la moto (uPeint), 2 chrome, 3 feu, 4 décalque
const M = { mat: 0, peint: 1, chrome: 2, feu: 3, decal: 4 };
const AV = 0.63, AR = -0.62, RR = 0.30;

const VS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec3 aCol;
layout(location=3) in vec2 aUV;
layout(location=4) in vec4 aInfo;
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec3 vPos; out vec3 vN; out vec3 vCol; out vec2 vUV; flat out float vM;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vPos = w.xyz; vN = mat3(uModel) * aNrm; vCol = aCol; vUV = aUV; vM = aInfo.x;
  gl_Position = uViewProj * w;
}
`;
const FS = HEAD + COMMON + `
in vec3 vPos; in vec3 vN; in vec3 vCol; in vec2 vUV; flat in float vM;
uniform vec3 uPeint;
uniform sampler2D uDecal;
out vec4 o;
void main(){
  vec3 toF = vPos - uCam; float dist = length(toF); vec3 I = toF / dist;
  vec3 N = normalize(vN); if (dot(N, I) > 0.0) N = -N;
  int m = int(vM + 0.5);
  vec3 alb = vCol;
  if (m == 1) alb = uPeint;
  if (m == 4) { vec4 t = texture(uDecal, vUV); if (t.a < 0.35) discard; alb = pow(t.rgb, vec3(2.2)); }
  float vis = 1.0 - townShadow(vPos + N * 0.08);
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * vis + ambient(N) * 1.05);
  vec3 R = reflect(I, N);
  vec3 env = R.y > 0.0 ? skyBase(R) : vec3(0.16, 0.12, 0.09) * (ambient(vec3(0.0, 1.0, 0.0)) * 2.0);
  float fr = pow(1.0 - max(dot(N, -I), 0.0), 4.0);
  vec3 H = normalize(uSunDir - I);
  if (m == 2) col = mix(col, min(env, vec3(2.4)) * vCol * 1.15, 0.82) + SUN_E * pow(max(dot(N, H), 0.0), 80.0) * 2.0 * vis;
  else if (m == 1) col = mix(col, min(env, vec3(3.0)), 0.05 + 0.45 * fr) + SUN_E * pow(max(dot(N, H), 0.0), 120.0) * 1.2 * vis;
  else col += SUN_E * pow(max(dot(N, H), 0.0), 24.0) * 0.06 * vis;
  if (m == 3) col = vCol * (0.35 + 2.6 * max(uAtmo.y, 0.12));
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

// la planche des décalques : YAMAHA sur le réservoir, RX 100 sur les caches, les plaques MH 29
function decalques() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 56px "Arial Black", Arial, sans-serif'; g.lineWidth = 8; g.strokeStyle = '#14141a'; g.fillStyle = '#f6f2e8';
  g.strokeText('YAMAHA', 256, 34); g.fillText('YAMAHA', 256, 34);
  g.font = 'italic 900 54px "Arial Black", Arial, sans-serif'; g.strokeText('RX 100', 256, 98); g.fillStyle = '#f0c13c'; g.fillText('RX 100', 256, 98);
  g.fillStyle = '#f4f2ea'; g.fillRect(96, 132, 320, 116); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(102, 138, 308, 104);
  g.fillStyle = '#111'; g.font = '900 44px Arial, sans-serif'; g.fillText('MH 29', 256, 166); g.fillText('RX 0100', 256, 216);
  return c;
}
const UV = { yamaha: [0.14, 0.01, 0.86, 0.25], rx: [0.22, 0.27, 0.78, 0.50], plaque: [0.19, 0.52, 0.81, 0.97] };

function geometrie(dessin) {
  const B = new Builder();
  dessin(B, B.frame(0, 0, 0));
  const v = [], i = [];
  for (const c of B.chunks.values()) { const base = v.length / 15; for (const x of c.v) v.push(x); for (const k of c.i) i.push(base + k); }
  return { v: new Float32Array(v), i: new Uint32Array(i) };
}
const tore = (F, cx, cy, cz, R, r, col, mat, n = 28, segs = 7) => {
  for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832; F.b.tube([cx, cy + Math.sin(a) * R, cz + Math.cos(a) * R], [cx, cy + Math.sin(b) * R, cz + Math.cos(b) * R], r, r, col, mat, segs); }
};
const barre = (B, pts, r, col, mat, segs = 8) => { for (let k = 0; k + 1 < pts.length; k++) { B.tube(pts[k], pts[k + 1], r, r, col, mat, segs, k === 0, k + 2 === pts.length); if (k) B.ball(pts[k], r, r, r, col, mat, segs, 4); } };
// un garde-boue : une bande courbe au-dessus de la roue, de l'angle a0 à a1 (0 : devant, 90° : dessus)
const gardeBoue = (B, z, R, a0, a1, larg, mat, col) => {
  const n = 12;
  for (let k = 0; k < n; k++) {
    const p = (t, x, dr) => { const a = (a0 + (a1 - a0) * t) * Math.PI / 180; return [x, RR + Math.sin(a) * (R + dr), z + Math.cos(a) * (R + dr)]; };
    for (const [x0, x1, d0, d1] of [[-larg, -larg * 0.45, -0.028, 0], [-larg * 0.45, larg * 0.45, 0, 0], [larg * 0.45, larg, 0, -0.028]]) {
      const a = (a0 + (a1 - a0) * (k + 0.5) / n) * Math.PI / 180, nn = [(d0 - d1) * 8, Math.sin(a), Math.cos(a)];
      B.face([p(k / n, x0, d0), p(k / n, x1, d1), p((k + 1) / n, x1, d1), p((k + 1) / n, x0, d0)], nn, col, mat, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
};
const decal = (B, centre, droite, haut, normale, uv) => {
  const [u0, v0, u1, v1] = uv, c = centre, d = droite, h = haut;
  B.face([[c[0] - d[0] - h[0], c[1] - d[1] - h[1], c[2] - d[2] - h[2]], [c[0] + d[0] - h[0], c[1] + d[1] - h[1], c[2] + d[2] - h[2]], [c[0] + d[0] + h[0], c[1] + d[1] + h[1], c[2] + d[2] + h[2]], [c[0] - d[0] + h[0], c[1] - d[1] + h[1], c[2] - d[2] + h[2]]],
    normale, BLANC, M.decal, [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]);
};

function roue(arriere) {
  return geometrie((B, F) => {
    tore(F, 0, 0, 0, arriere ? 0.255 : 0.262, arriere ? 0.046 : 0.037, CAOUT, M.mat, 34, 9);
    tore(F, 0, 0, 0, 0.215, 0.012, CHROME, M.chrome, 34, 6);
    for (let k = 0; k < 18; k++) {
      const a = k / 18 * 6.2832;
      for (const [x, d] of [[0.045, 0.55], [-0.045, -0.55]]) B.tube([x, Math.sin(a) * 0.05, Math.cos(a) * 0.05], [x * 0.1, Math.sin(a + d) * 0.212, Math.cos(a + d) * 0.212], 0.0026, 0.0026, CHROME, M.chrome, 3);
    }
    B.tube([-0.065, 0, 0], [0.065, 0, 0], 0.042, 0.042, ALU, M.chrome, 12, true, true);
    const x = arriere ? -0.062 : 0.062, r = arriere ? 0.085 : 0.095;
    B.tube([x - 0.012, 0, 0], [x + 0.012, 0, 0], r, r, ALU, M.chrome, 20, true, true);
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832; B.ball([x + Math.sign(x) * 0.012, Math.sin(a) * r * 0.66, Math.cos(a) * r * 0.66], 0.004, 0.013, 0.013, NOIR, M.mat, 6, 4); }
  });
}
// l'avant : fourche, garde-boue, phare, guidon, rétroviseurs (tout ce qui braque)
function avant() {
  return geometrie((B, F) => {
    for (const x of [-0.085, 0.085]) {
      B.tube([x, 0.30, AV], [x, 0.64, 0.512], 0.027, 0.027, CHROME, M.chrome, 10, true, true);
      B.tube([x, 0.62, 0.519], [x, 0.99, 0.390], 0.019, 0.019, CHROME, M.chrome, 10, false, true);
      B.tube([x, 0.78, 0.463], [x, 0.93, 0.411], 0.031, 0.027, NOIR, M.mat, 10, true, true);
    }
    for (const [y, z] of [[0.80, 0.455], [0.975, 0.396]]) F.box(0, y, z, 0.22, 0.035, 0.075, NOIR);
    B.tube([-0.10, 0.30, AV], [0.10, 0.30, AV], 0.011, 0.011, CHROME, M.chrome, 8, true, true);
    gardeBoue(B, AV, 0.345, 22, 150, 0.068, M.chrome, CHROME);
    for (const x of [-0.07, 0.07]) B.tube([x, 0.30, AV], [x * 0.9, 0.62, AV - 0.14], 0.007, 0.007, CHROME, M.chrome, 5);
    // le phare rond, sa coque peinte, le cerclage, la glace
    B.ball([0, 0.885, 0.505], 0.108, 0.108, 0.095, BLANC, M.peint, 18, 10);
    tore(F, 0, 0.885, 0.585, 0.0, 0.0, CHROME, M.chrome, 1, 3);
    B.tube([0, 0.885, 0.565], [0, 0.885, 0.600], 0.103, 0.096, CHROME, M.chrome, 24);
    B.tube([0, 0.885, 0.596], [0, 0.885, 0.606], 0.090, 0.070, VERRE, M.feu, 24, false, true);
    // les compteurs
    for (const x of [-0.055, 0.055]) { B.tube([x, 0.975, 0.455], [x, 1.025, 0.432], 0.043, 0.046, CHROME, M.chrome, 14, false, false); B.tube([x, 1.022, 0.433], [x, 1.028, 0.431], 0.042, 0.042, NOIR, M.mat, 14, false, true); }
    // le guidon, les poignées, les leviers, les rétroviseurs
    barre(B, [[-0.33, 1.075, 0.30], [-0.22, 1.068, 0.345], [-0.10, 1.01, 0.38], [0.10, 1.01, 0.38], [0.22, 1.068, 0.345], [0.33, 1.075, 0.30]], 0.012, CHROME, M.chrome);
    for (const s of [-1, 1]) {
      B.tube([s * 0.27, 1.072, 0.322], [s * 0.385, 1.078, 0.276], 0.020, 0.020, CAOUT, M.mat, 9, true, true);
      B.tube([s * 0.25, 1.068, 0.37], [s * 0.38, 1.055, 0.345], 0.006, 0.005, CHROME, M.chrome, 5, true, true);
      B.tube([s * 0.24, 1.08, 0.338], [s * 0.335, 1.215, 0.325], 0.005, 0.005, CHROME, M.chrome, 5);
      B.ball([s * 0.345, 1.235, 0.325], 0.062, 0.042, 0.018, CHROME, M.chrome, 14, 8);
      B.ball([s * 0.345, 1.235, 0.309], 0.052, 0.033, 0.006, lin('#6d8598'), M.chrome, 12, 6);
      B.tube([s * 0.09, 0.855, 0.50], [s * 0.185, 0.855, 0.505], 0.007, 0.007, CHROME, M.chrome, 5);
      B.ball([s * 0.19, 0.855, 0.502], 0.032, 0.026, 0.030, CHROME, M.chrome, 10, 6);
      B.ball([s * 0.19, 0.855, 0.528], 0.026, 0.021, 0.012, AMBRE, M.feu, 10, 6);
    }
    decal(B, [0, 0.745, 0.585], [-0.07, 0, 0], [0, 0.028, -0.01], [0, 0.34, 0.94], UV.plaque);
  });
}
function corps() {
  return geometrie((B, F) => {
    // le cadre
    barre(B, [[0, 0.93, 0.40], [0, 0.83, 0.12], [0, 0.755, -0.16], [0, 0.735, -0.58]], 0.020, NOIR, M.mat);
    barre(B, [[0, 0.88, 0.41], [0, 0.55, 0.31], [0, 0.31, 0.19], [0, 0.29, -0.06], [0, 0.42, -0.17], [0, 0.75, -0.20]], 0.019, NOIR, M.mat);
    for (const s of [-1, 1]) {
      barre(B, [[s * 0.06, 0.47, -0.16], [s * 0.105, 0.72, -0.52], [s * 0.09, 0.735, -0.70]], 0.014, NOIR, M.mat);
      barre(B, [[s * 0.088, 0.39, -0.17], [s * 0.092, 0.30, AR]], 0.019, NOIR, M.mat);
      // l'amortisseur : tige chromée, ressort rouge
      B.tube([s * 0.128, 0.725, -0.495], [s * 0.128, 0.33, -0.60], 0.014, 0.014, CHROME, M.chrome, 8, true, true);
      B.tube([s * 0.128, 0.725, -0.495], [s * 0.128, 0.60, -0.528], 0.029, 0.029, CHROME, M.chrome, 12, true, true);
      for (let k = 0; k < 8; k++) { const t = 0.34 + k * 0.074, y = 0.725 - 0.395 * t, z = -0.495 - 0.105 * t; B.tube([s * 0.128, y, z], [s * 0.128, y - 0.013, z - 0.0035], 0.031, 0.031, ROUGE, M.mat, 12, true, true); }
    }
    // le réservoir en goutte, son bouchon, les filets, YAMAHA, les genouillères
    B.ball([0, 0.855, 0.12], 0.150, 0.118, 0.275, BLANC, M.peint, 22, 14);
    B.ball([0, 0.875, 0.20], 0.140, 0.100, 0.175, BLANC, M.peint, 18, 10);
    B.tube([0, 0.965, 0.19], [0, 0.988, 0.19], 0.045, 0.040, CHROME, M.chrome, 14, false, true);
    for (const s of [-1, 1]) {
      barre(B, [[s * 0.122, 0.838, 0.325], [s * 0.153, 0.826, 0.20], [s * 0.153, 0.818, 0.02], [s * 0.115, 0.800, -0.11]], 0.0075, BLANC, M.mat, 5);
      barre(B, [[s * 0.118, 0.812, 0.322], [s * 0.147, 0.798, 0.19], [s * 0.146, 0.790, 0.02], [s * 0.108, 0.778, -0.09]], 0.0055, OR, M.chrome, 5);
      decal(B, [s * 0.158, 0.872, 0.115], [0, 0, -s * 0.125], [-s * 0.008, 0.032, 0], [s, 0.2, 0], UV.yamaha);
      B.ball([s * 0.128, 0.835, -0.045], 0.020, 0.045, 0.075, CAOUT, M.mat, 8, 6);
    }
    // la longue selle plate et la poignée chromée
    F.box(0, 0.775, -0.345, 0.225, 0.075, 0.50, NOIR);
    B.ball([0, 0.812, -0.10], 0.112, 0.040, 0.085, NOIR, M.mat, 14, 6);
    B.ball([0, 0.812, -0.595], 0.112, 0.040, 0.065, NOIR, M.mat, 14, 6);
    for (const s of [-1, 1]) B.tube([s * 0.085, 0.838, -0.10], [s * 0.085, 0.838, -0.595], 0.030, 0.030, NOIR, M.mat, 10);
    F.box(0, 0.80, -0.345, 0.17, 0.07, 0.50, NOIR);
    barre(B, [[-0.135, 0.755, -0.47], [-0.128, 0.835, -0.66], [-0.07, 0.855, -0.73], [0.07, 0.855, -0.73], [0.128, 0.835, -0.66], [0.135, 0.755, -0.47]], 0.011, CHROME, M.chrome);
    // les caches latéraux peints, RX 100
    for (const s of [-1, 1]) {
      B.face([[s * 0.118, 0.745, -0.09], [s * 0.128, 0.755, -0.44], [s * 0.115, 0.625, -0.40], [s * 0.112, 0.555, -0.16]], [s, 0.1, 0], BLANC, M.peint, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      B.tube([s * 0.119, 0.742, -0.095], [s * 0.129, 0.752, -0.435], 0.0045, 0.0045, OR, M.chrome, 5);
      decal(B, [s * 0.134, 0.665, -0.25], [0, 0, -s * 0.098], [0, 0.026, 0], [s, 0, 0], UV.rx);
    }
    // le garde-boue arrière, le feu, les clignotants, la plaque
    gardeBoue(B, AR, 0.355, 42, 158, 0.075, M.peint, BLANC);
    F.box(0, 0.645, -0.925, 0.105, 0.075, 0.07, CHROME, M.chrome);
    F.box(0, 0.652, -0.965, 0.085, 0.06, 0.018, [0.95, 0.03, 0.02], M.feu);
    for (const s of [-1, 1]) {
      B.tube([s * 0.04, 0.655, -0.87], [s * 0.155, 0.655, -0.875], 0.007, 0.007, CHROME, M.chrome, 5);
      B.ball([s * 0.162, 0.655, -0.865], 0.030, 0.025, 0.028, CHROME, M.chrome, 10, 6);
      B.ball([s * 0.162, 0.655, -0.89], 0.025, 0.020, 0.012, AMBRE, M.feu, 10, 6);
    }
    decal(B, [0, 0.555, -0.975], [0.075, 0, 0], [0, 0.046, 0.012], [0, 0.2, -0.98], UV.plaque);
    // le moteur : carter, cylindre à ailettes, culasse, carburateur
    B.tube([-0.125, 0.385, 0.045], [0.125, 0.385, 0.045], 0.118, 0.118, ALU, M.chrome, 18, true, true);
    B.ball([0.128, 0.385, 0.03], 0.020, 0.100, 0.100, ALU, M.chrome, 16, 8);
    B.ball([-0.128, 0.385, 0.06], 0.018, 0.085, 0.095, ALU, M.chrome, 14, 8);
    F.box(0, 0.30, -0.055, 0.19, 0.17, 0.15, FONTE);
    for (let k = 0; k < 9; k++) { const y = 0.48 + k * 0.026, w = 0.205 - Math.abs(k - 4) * 0.007; F.box(0, y, 0.115 + k * 0.005, w, 0.011, w * 0.92, k % 2 ? FONTE : ALU, M.mat); }
    F.box(0, 0.47, 0.13, 0.11, 0.245, 0.11, FONTE);
    B.tube([0, 0.715, 0.152], [0, 0.755, 0.160], 0.045, 0.020, ALU, M.chrome, 12, false, true);
    B.tube([0, 0.54, 0.05], [0, 0.57, -0.07], 0.036, 0.036, ALU, M.chrome, 10, true, true);
    // l'échappement : coude, puis le long silencieux chromé du côté droit
    barre(B, [[0.04, 0.53, 0.19], [0.12, 0.49, 0.275], [0.155, 0.33, 0.26], [0.165, 0.265, 0.13], [0.17, 0.262, -0.12]], 0.027, CHROME, M.chrome, 10);
    B.tube([0.17, 0.262, -0.12], [0.178, 0.285, -0.42], 0.028, 0.052, CHROME, M.chrome, 14);
    B.tube([0.178, 0.285, -0.42], [0.190, 0.345, -0.90], 0.052, 0.055, CHROME, M.chrome, 14, false, true);
    B.tube([0.190, 0.345, -0.90], [0.192, 0.356, -0.975], 0.024, 0.022, NOIR, M.mat, 10, false, true);
    // le carter de chaîne, les repose-pieds, le kick, le sélecteur, la pédale de frein, la béquille
    barre(B, [[-0.108, 0.40, -0.12], [-0.11, 0.335, AR]], 0.036, NOIR, M.mat, 10);
    for (const s of [-1, 1]) { B.tube([s * 0.09, 0.30, 0.05], [s * 0.16, 0.31, 0.04], 0.012, 0.012, NOIR, M.mat, 6); B.tube([s * 0.155, 0.31, 0.04], [s * 0.245, 0.31, 0.04], 0.021, 0.021, CAOUT, M.mat, 8, true, true); }
    barre(B, [[0.14, 0.40, -0.04], [0.185, 0.50, -0.13], [0.235, 0.51, -0.135]], 0.012, CHROME, M.chrome, 6);
    barre(B, [[-0.135, 0.33, 0.06], [-0.175, 0.315, 0.20]], 0.009, CHROME, M.chrome, 5);
    barre(B, [[0.13, 0.28, -0.02], [0.20, 0.275, 0.17]], 0.009, CHROME, M.chrome, 5);
  });
}
// la béquille latérale, rentrée quand on roule
function bequille() {
  return geometrie((B) => { barre(B, [[-0.05, 0.30, -0.08], [-0.27, 0.02, -0.13]], 0.012, NOIR, M.mat, 6); });
}

// ---------- matrices ----------
const I4 = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function autour(axe, ang, p) {      // rotation autour d'un axe unitaire passant par p
  const [x, y, z] = axe, c = Math.cos(ang), s = Math.sin(ang), t = 1 - c, m = I4();
  m[0] = c + x * x * t; m[4] = x * y * t - z * s; m[8] = x * z * t + y * s;
  m[1] = y * x * t + z * s; m[5] = c + y * y * t; m[9] = y * z * t - x * s;
  m[2] = z * x * t - y * s; m[6] = z * y * t + x * s; m[10] = c + z * z * t;
  for (let i = 0; i < 3; i++) m[12 + i] = p[i] - (m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2]);
  return m;
}
const PIVOT = [0, 0.98, 0.395], AXE = (() => { const l = Math.hypot(0.68, 0.235); return [0, 0.68 / l, -0.235 / l]; })();

export class Rx100 {
  constructor(gl) { this.gl = gl; this.pret = false; }
  construire() {
    if (this.pret) return;
    const gl = this.gl;
    this.prog = new Program(gl, VS, FS, 'rx100');
    const monter = (m) => {
      const va = gl.createVertexArray(); gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
      let o = 0;
      for (const [loc, size] of [[0, 3], [1, 3], [2, 3], [3, 2], [4, 4]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 60, o); o += size * 4; }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { va, n: m.i.length };
    };
    this.corps = monter(corps()); this.avant = monter(avant()); this.roueAv = monter(roue(false)); this.roueAr = monter(roue(true)); this.bequille = monter(bequille());
    this.tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, decalques());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
    this.pret = true;
  }
  // motos : [{ x, y, z, th, penche, braquage, tour, couleur }] en coordonnées du monde
  draw(setCommon, motos, origin) {
    if (!motos.length) return;
    this.construire();
    const gl = this.gl, pr = this.prog, base = I4(), a = I4(), b = I4(), c = I4();
    setCommon(pr);
    pr.set('uDecal', 6);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.disable(gl.CULL_FACE);
    const tracer = (m, mat) => { pr.set('uModel', mat); gl.bindVertexArray(m.va); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
    for (const m of motos) {
      const cs = Math.cos(m.th), sn = Math.sin(m.th), ck = Math.cos(m.penche || 0), sk = Math.sin(m.penche || 0);
      // base = translation · cap · penché (autour de la ligne des contacts au sol)
      base.set([cs * ck, -sk, -sn * ck, 0, cs * sk, ck, -sn * sk, 0, sn, 0, cs, 0, m.x - origin.x, m.y || 0, m.z - origin.z, 1]);
      pr.set('uPeint', COULEURS[m.couleur] || COULEURS.rouge);
      tracer(this.corps, base);
      if (!m.monte) tracer(this.bequille, base);
      mul4(a, base, autour(AXE, m.braquage || 0, PIVOT));
      tracer(this.avant, a);
      const sp = autour([1, 0, 0], m.tour || 0, [0, 0, 0]);
      const t = I4(); t[13] = RR; t[14] = AV; mul4(b, a, t); mul4(c, b, sp); tracer(this.roueAv, c);
      t[14] = AR; mul4(b, base, t); mul4(c, b, sp); tracer(this.roueAr, c);
    }
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  }
}

// Le moteur de la moto à partir d'enregistrements (sons/moto) : deux boucles dont la hauteur suit le régime, des coups de gaz au démarrage.
export class MoteurRx {
  constructor(sound) {
    const ctx = this.ctx = sound.ctx; this.sound = sound;
    this.g = ctx.createGain(); this.g.gain.value = 0; this.g.connect(sound.film);
    const piste = (nom) => { const s = ctx.createBufferSource(); s.buffer = sound.buf[nom]; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(this.g); s.start(0, Math.random() * s.buffer.duration); return { s, g }; };
    this.a = piste('ralenti'); this.b = piste('marche');
    this.rpm = 1300; this.gazAvant = false; this.tBlip = 0;
  }
  static possible(sound) { return !!(sound && sound.ctx && sound.film && sound.buf.ralenti && sound.buf.marche); }
  regler(actif, v, gaz, dt) {
    const t = this.ctx.currentTime, B = [0, 7, 12.5, 19, 29], a = Math.abs(v);
    let k = 0; while (k < 3 && a > B[k + 1]) k++;
    const cible = a < 0.6 ? (gaz ? 4200 : 1350) : 2400 + (a - B[k]) / (B[k + 1] - B[k]) * 5200 + (gaz ? 500 : -400);
    this.rpm += (cible - this.rpm) * Math.min(1, dt * 6);
    const x = Math.min(1, Math.max(0, (this.rpm - 1300) / 7200));
    this.a.s.playbackRate.setTargetAtTime(0.92 + 0.95 * x, t, 0.04); this.a.g.gain.setTargetAtTime(Math.pow(1 - x, 0.8) * 0.95, t, 0.06);
    this.b.s.playbackRate.setTargetAtTime(0.78 + 1.45 * x, t, 0.04); this.b.g.gain.setTargetAtTime(Math.sin(x * Math.PI / 2) * 0.9, t, 0.06);
    this.g.gain.setTargetAtTime(actif ? (gaz ? 0.95 : 0.78) : 0, t, 0.08);
    // un coup de gaz franc à l'arrêt : on entend le moteur monter
    if (actif && gaz && !this.gazAvant && a < 3 && t - this.tBlip > 1.5) { this.tBlip = t; this.sound.joue('rev', { sortie: 'film', gain: 0.7, rate: 0.95 + Math.random() * 0.1 }); }
    this.gazAvant = gaz;
  }
}

// Le deux-temps : une explosion par tour, un crépitement, le sifflement à haut régime, quatre vitesses.
export class BruitRx {
  constructor(ctx, sortie) {
    this.ctx = ctx;
    this.g = ctx.createGain(); this.g.gain.value = 0; this.g.connect(sortie);
    const lp = this.lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 1.2; lp.connect(this.g);
    const tord = ctx.createWaveShaper(), c = new Float32Array(512);
    for (let i = 0; i < 512; i++) { const x = i / 255.5 - 1; c[i] = Math.tanh(x * 3.4); }
    tord.curve = c; tord.connect(lp);
    this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth';
    this.o2 = ctx.createOscillator(); this.o2.type = 'square';
    const g1 = ctx.createGain(), g2 = ctx.createGain(); g1.gain.value = 0.55; g2.gain.value = 0.22;
    this.o1.connect(g1); this.o2.connect(g2); g1.connect(tord); g2.connect(tord);
    const n = ctx.sampleRate, buf = ctx.createBuffer(1, n, n), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const bruit = ctx.createBufferSource(); bruit.buffer = buf; bruit.loop = true;
    const bp = this.bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.4;
    const pouls = ctx.createGain(); pouls.gain.value = 0.18;
    this.lfo = ctx.createOscillator(); this.lfo.type = 'square'; const prof = ctx.createGain(); prof.gain.value = 0.18;
    this.lfo.connect(prof); prof.connect(pouls.gain);
    bruit.connect(bp); bp.connect(pouls); pouls.connect(tord);
    this.o1.start(); this.o2.start(); this.lfo.start(); bruit.start();
    this.rpm = 1300;
  }
  regler(actif, v, gaz, dt) {
    const t = this.ctx.currentTime, B = [0, 7, 12.5, 19, 29], a = Math.abs(v);
    let k = 0; while (k < 3 && a > B[k + 1]) k++;
    const cible = a < 0.6 ? (gaz ? 4200 : 1350) : 2400 + (a - B[k]) / (B[k + 1] - B[k]) * 5200 + (gaz ? 500 : -400);
    this.rpm += (cible - this.rpm) * Math.min(1, dt * 7);
    const f = this.rpm / 60 * (this.rpm < 2000 ? 1 + 0.12 * Math.sin(t * 21) : 1);
    this.o1.frequency.setTargetAtTime(f, t, 0.02); this.o2.frequency.setTargetAtTime(f * 2.01, t, 0.02); this.lfo.frequency.setTargetAtTime(f, t, 0.02);
    this.lp.frequency.setTargetAtTime(700 + this.rpm * (gaz ? 0.55 : 0.30), t, 0.05); this.bp.frequency.setTargetAtTime(500 + this.rpm * 0.25, t, 0.05);
    this.g.gain.setTargetAtTime(actif ? (gaz ? 0.20 : 0.11) : 0, t, 0.08);
  }
}

// the parts of the bike, for the realism showcase (showcase/vehicles.js): { v, i }, 15 floats a vertex (position, normal, colour, uv, material, w, h, seed)
export const PIECES_RX = { corps, avant, roue, bequille, decalques, AV, AR, RR };
