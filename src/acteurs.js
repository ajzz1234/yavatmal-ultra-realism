// YAVATMAL : les personnages du mode libre. Chaque personnage est un maillage tenu par seize os ; sa pose est calculée à
// chaque image à partir de quatorze articulations (celles du pantin de world.js) que l'on place ici : marcher, courir,
// frapper, tomber, se relever, conduire.
import { Program } from './glx.js';
import { HEAD } from './sh_common.js';
import { NOMS, PERSO_FS, poserOs, lirePerso } from './pietons3d.js';
import { enTenue, reposDe, detacher, TENUES } from './tenues.js';
import { CLIPS } from './mocap_data.js';

const VS = HEAD + `
layout(location = 0) in vec2 aUV;
layout(location = 1) in vec3 aNrm;
layout(location = 2) in vec3 aPos;
layout(location = 4) in vec4 aOs;
layout(location = 5) in vec4 aPoids;
uniform mat4 uViewProj;
uniform vec4 uOsM[48];       // seize os, trois lignes de matrice chacun
uniform vec4 uLieu;          // position du bassin (rendu), cap
uniform vec3 uCorps;         // taille, tirage de couleur, penché sur le côté (moto)
out vec3 vPos;
out vec3 vN;
out vec2 vUV;
flat out float vVar;
void main(){
  vec4 r0 = vec4(0.0), r1 = vec4(0.0), r2 = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    float w = aPoids[k];
    if (w <= 0.0) continue;
    int b = int(aOs[k] + 0.5) * 3;
    r0 += w * uOsM[b]; r1 += w * uOsM[b + 1]; r2 += w * uOsM[b + 2];
  }
  vec4 q = vec4(aPos * uCorps.x, 1.0);
  vec3 p = vec3(dot(r0, q), dot(r1, q), dot(r2, q));
  vec3 n = normalize(vec3(dot(r0.xyz, aNrm), dot(r1.xyz, aNrm), dot(r2.xyz, aNrm)));
  float c = cos(uCorps.z), s = sin(uCorps.z);
  p.xy = vec2(p.x * c + p.y * s, -p.x * s + p.y * c);
  n.xy = vec2(n.x * c + n.y * s, -n.x * s + n.y * c);
  float th = uLieu.w;
  vec3 fw = vec3(sin(th), 0.0, cos(th)), rt = vec3(cos(th), 0.0, -sin(th));
  vec3 wp = uLieu.xyz + rt * p.x + vec3(0.0, p.y, 0.0) + fw * p.z;
  vPos = wp;
  vN = rt * n.x + vec3(0.0, n.y, 0.0) + fw * n.z;
  vUV = aUV;
  vVar = uCorps.y;
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`;
const OMBRE_VS = HEAD + `
uniform mat4 uViewProj;
uniform vec4 uTache;      // centre (x, y, z), rayon
out vec2 vQ;
void main(){
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vQ = q;
  gl_Position = uViewProj * vec4(uTache.x + q.x * uTache.w, uTache.y, uTache.z + q.y * uTache.w, 1.0);
}
`;
const OMBRE_FS = HEAD + `
in vec2 vQ;
out vec4 o;
void main(){ o = vec4(0.0, 0.0, 0.0, 0.42 * (1.0 - smoothstep(0.25, 1.0, length(vQ)))); }
`;

// ---------- les poses ----------
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const doux = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// tourner autour de l'axe des épaules : positif = vers l'avant
const balance = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c + v[2] * s, -v[1] * s + v[2] * c]; };
const ecarte = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
const vrille = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// Les angles d'une pose. A : { mode, phase (rad), t (0 à 1 dans l'action), bras (0 gauche, 1 droit), allure }
function angles(A, temps) {
  const q = { lean: 0.02, twist: 0, roll: 0, tete: 0, sol: true, chute: 0,
    bras: [{ p: 0.04, a: 0.10, c: 0.18 }, { p: 0.04, a: 0.10, c: 0.18 }], jambe: [{ h: 0, a: 0.02, g: 0.03 }, { h: 0, a: 0.02, g: 0.03 }] };
  const f = A.phase || 0, t = A.t || 0;
  if (A.mode === 'repos') { q.lean += 0.012 * Math.sin(temps * 1.7); q.roll = 0.018 * Math.sin(temps * 0.6); q.bras[0].a = 0.14; q.bras[1].a = 0.14; q.jambe[0].a = 0.05; q.jambe[1].a = 0.05; }
  else if (A.mode === 'marche' || A.mode === 'course') {
    const court = A.mode === 'course', Am = court ? 0.82 : 0.42, roule = A.allure || 0;
    for (let c = 0; c < 2; c++) {
      const sg = c ? -1 : 1, s = Math.sin(f) * sg, co = Math.cos(f) * sg;
      q.jambe[c] = { h: Am * s + (court ? 0.16 : 0), a: 0.02 + roule * 0.05, g: 0.08 + (court ? 1.75 : 1.15 * Am * 2) * Math.max(0, co) * (court ? 0.9 : 0.7) };
      q.bras[c] = { p: -(court ? 0.95 : 0.40) * s + (court ? 0.15 : 0), a: 0.10 + roule * 0.16 + (court ? 0.04 : 0), c: court ? 1.45 : 0.22 + 0.3 * Math.max(0, -s) };
    }
    q.lean = court ? 0.24 : 0.04; q.twist = (court ? 0.16 : 0.07 + roule * 0.12) * Math.sin(f); q.roll = roule * 0.055 * Math.sin(f);      // la démarche roulée du tapori
  } else if (A.mode === 'garde' || A.mode === 'poing' || A.mode === 'bat' || A.mode === 'pied' || A.mode === 'knife' || A.mode === 'gun' || A.mode === 'rpg' || A.mode === 'kame_charge' || A.mode === 'kame_fire' || A.mode === 'touche') {
    q.lean = 0.10; q.jambe = [{ h: 0.28, a: 0.10, g: 0.26 }, { h: -0.22, a: 0.10, g: 0.20 }];
    q.bras = [{ p: 0.75, a: 0.12, c: 1.85 }, { p: 0.65, a: 0.12, c: 1.95 }];
    q.roll = 0.012 * Math.sin(temps * 5);
    if (A.air) { q.sol = false; q.jambe = [{ h: 0.55, a: 0.08, g: 1.15 }, { h: -0.15, a: 0.08, g: 0.85 }]; }
    if (A.mode === 'knife') {
      const e = Math.sin(Math.PI * clamp(t, 0, 1));
      q.twist = lerp(0.55, -0.75, doux(t)); q.lean = 0.14 + 0.12 * e;
      q.bras[1] = { p: lerp(-0.3, 1.45, doux(t)), a: lerp(0.42, -0.28, doux(t)), c: lerp(1.3, 0.25, e) };
      q.bras[0] = { p: 0.55, a: 0.25, c: 1.4 };
    } else if (A.mode === 'gun') {
      const rec = t < 0.35 ? Math.sin(t / 0.35 * Math.PI) * 0.22 : 0;
      q.lean = 0.08; q.twist = -0.18;
      q.bras[1] = { p: 1.52 + rec, a: 0.04, c: 0.08 };
      q.bras[0] = { p: 1.35 + rec * 0.5, a: -0.22, c: 0.65 };
    } else if (A.mode === 'rpg') {
      const rec = t < 0.35 ? Math.sin(t / 0.35 * Math.PI) * 0.18 : 0;
      q.lean = 0.06 - rec * 0.3; q.twist = -0.28;
      q.bras[1] = { p: 1.62 + rec, a: 0.18, c: 1.55 };
      q.bras[0] = { p: 1.50 + rec, a: -0.15, c: 0.95 };
    } else if (A.mode === 'kame_charge') {
      const p = clamp(t, 0, 1), sh = Math.sin(temps * 38) * 0.04 * p;
      q.lean = 0.28 + sh; q.twist = 0.92; q.roll = -0.14;
      q.jambe = [{ h: 0.52, a: 0.24, g: 0.68 }, { h: -0.34, a: 0.24, g: 0.52 }];
      q.bras[1] = { p: -0.58 + sh, a: 0.22, c: 1.55 };
      q.bras[0] = { p: 0.42 - sh, a: -0.34, c: 1.38 };
    } else if (A.mode === 'kame_fire') {
      const p = Math.min(1, t * 4), sh = Math.sin(temps * 48) * 0.025;
      q.lean = lerp(0.28, 0.24, p) + sh; q.twist = lerp(0.92, 0.0, p); q.roll = 0;
      q.jambe = [{ h: 0.58, a: 0.22, g: 0.55 }, { h: -0.45, a: 0.22, g: 0.28 }];
      q.bras[1] = { p: 1.54 + sh, a: -0.14, c: 0.08 };
      q.bras[0] = { p: 1.54 - sh, a: -0.14, c: 0.08 };
    } else if (A.mode === 'bat') {
      // Realistic cricket / slugger bat swing: wind-up backlift (0..0.28) -> fast whip through impact (0.28..0.58) -> high follow-through (0.58..1)
      const loft = A.smash ? 0.35 : 0;
      if (t < 0.28) {
        const u = doux(t / 0.28);
        q.twist = lerp(0.10, 0.72, u); q.lean = lerp(0.10, -0.02, u); q.roll = -0.10 * u;
        q.bras[1] = { p: lerp(0.55, -0.75, u), a: lerp(0.14, 0.58, u), c: lerp(1.6, 1.45, u) };
        q.bras[0] = { p: lerp(0.65, 0.20, u), a: lerp(0.12, -0.18, u), c: lerp(1.6, 1.35, u) };
        q.jambe = [{ h: 0.28 + 0.10 * u, a: 0.12, g: 0.28 + 0.12 * u }, { h: -0.22, a: 0.12, g: 0.24 }];
      } else if (t < 0.58) {
        const u = doux((t - 0.28) / 0.30);
        q.twist = lerp(0.72, -0.92, u); q.lean = lerp(-0.02, 0.26 - loft * 0.2, u); q.roll = lerp(-0.10, 0.16, u);
        q.bras[1] = { p: lerp(-0.75, 1.55 + loft, u), a: lerp(0.58, -0.38, u), c: lerp(1.45, 0.24, u) };
        q.bras[0] = { p: lerp(0.20, 0.95, u), a: lerp(-0.18, 0.45, u), c: lerp(1.35, 1.65, u) };
        q.jambe = [{ h: lerp(0.38, 0.46, u), a: 0.12, g: lerp(0.40, 0.32, u) }, { h: lerp(-0.22, -0.34, u), a: 0.12, g: 0.18 }];
      } else {
        const u = doux((t - 0.58) / 0.42);
        q.twist = lerp(-0.92, 0.05, u); q.lean = lerp(0.26 - loft * 0.2, 0.10, u); q.roll = lerp(0.16, 0, u);
        q.bras[1] = { p: lerp(1.55 + loft, 0.55, u), a: lerp(-0.38, 0.16, u), c: lerp(0.24, 1.60, u) };
        q.bras[0] = { p: lerp(0.95, 0.65, u), a: lerp(0.45, 0.12, u), c: lerp(1.65, 1.60, u) };
      }
    } else if (A.mode === 'poing') {
      const e = Math.pow(Math.sin(Math.PI * clamp(t * 1.05, 0, 1)), 0.7), b = A.bras || 0, sg = b ? 1 : -1;
      q.bras[b] = { p: lerp(0.55, 1.55, e), a: lerp(0.12, -0.06, e), c: lerp(2.05, 0.04, e) };
      q.twist = sg * 0.50 * e; q.lean = 0.10 + 0.16 * e; q.jambe[0].h += 0.12 * e;
    } else if (A.mode === 'pied') {
      const monte = doux(t / 0.45), tient = t < 0.62 ? 1 : 1 - doux((t - 0.62) / 0.38);
      q.jambe[1] = { h: 1.55 * monte * tient - 0.22 * (1 - monte), a: 0.10, g: lerp(0.2, 1.5, doux(t / 0.25)) * (1 - doux((t - 0.25) / 0.25)) * tient + 0.05 };
      q.jambe[0] = { h: 0.02, a: 0.08, g: 0.16 };
      q.lean = -0.30 * monte * tient + 0.05; q.twist = -0.25 * monte * tient;
      q.bras = [{ p: 0.5, a: 0.55 * monte, c: 1.2 }, { p: -0.4 * monte, a: 0.45 * monte, c: 0.9 }];
    } else if (A.mode === 'touche') {
      const e = Math.sin(Math.PI * clamp(t, 0, 1));
      q.lean = 0.08 - 0.45 * e; q.tete = -0.5 * e; q.bras = [{ p: 0.2, a: 0.5 * e, c: 0.9 }, { p: 0.15, a: 0.55 * e, c: 0.8 }]; q.twist = 0.3 * e * (A.bras ? 1 : -1);
    }
  } else if (A.mode === 'chute' || A.mode === 'releve') {
    const k = A.mode === 'chute' ? doux(t) : 1 - doux(t);
    q.chute = k; q.lean = -0.1 * k; q.tete = A.mode === 'releve' ? 0.4 * (1 - k) : -0.15 * k;
    q.bras = [{ p: -0.1, a: 0.15 + 1.0 * k, c: 0.3 }, { p: 0.0, a: 0.15 + 0.85 * k, c: 0.5 }];
    q.jambe = [{ h: 0.10 * k, a: 0.06 + 0.16 * k, g: 0.12 }, { h: 0.30 * k, a: 0.06 + 0.10 * k, g: 0.62 * k }];
    if (A.mode === 'releve') { const m = Math.sin(Math.PI * clamp(t, 0, 1)); q.lean += 0.6 * m; q.jambe[0].g += 1.2 * m; q.jambe[0].h += 0.9 * m; q.jambe[1].g += 0.8 * m; q.jambe[1].h += 0.4 * m; }
  } else if (A.mode === 'moto') {
    const v = A.allure || 0;
    q.sol = false; q.lean = 0.34 + 0.14 * v; q.tete = -0.25 - 0.2 * v;
    const bras = { p: 0.75 - 0.22 * v, a: 0.58, c: 0.46 + 0.48 * v };      // les mains sur les poignées du guidon
    q.bras = [bras, bras];
    q.jambe = [{ h: 1.38, a: 0.17, g: 1.42 }, { h: 1.38, a: 0.17, g: 1.42 }];
  } else if (A.mode === 'saut') {
    q.sol = false; q.lean = 0.16; q.bras = [{ p: 0.3, a: 0.6, c: 0.8 }, { p: 0.3, a: 0.6, c: 0.8 }];
    q.jambe = [{ h: 0.75, a: 0.06, g: 1.2 }, { h: 0.2, a: 0.06, g: 0.9 }];
  } else if (A.mode === 'assis') {
    q.sol = false; q.assis = true; q.lean = 0.08 + 0.015 * Math.sin(temps * 1.4); q.roll = 0.012 * Math.sin(temps * 0.7);
    q.jambe = [{ h: 1.42, a: 0.12, g: 1.42 }, { h: 1.42, a: 0.12, g: 1.42 }];
    q.bras = [{ p: 0.40, a: 0.14, c: 0.92 }, { p: 0.40, a: 0.14, c: 0.92 }];
  }
  return q;
}

// ---------- le mouvement capturé : marche, course, garde, coups de poing et de pied (clips Carnegie Mellon, tools/make_anims.py) ----------
const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dirDe = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const pl = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
function clipPose(cl, u) {
  const n = cl.n, F = cl.f;
  const f = cl.loop ? ((u % n) + n) % n : clamp(u, 0, n - 1), i = Math.floor(f), k = f - i, i2 = cl.loop ? (i + 1) % n : Math.min(n - 1, i + 1), out = new Array(14);
  for (let b = 0; b < 14; b++) out[b] = [lerp(F[i * 42 + b * 3], F[i2 * 42 + b * 3], k), lerp(F[i * 42 + b * 3 + 1], F[i2 * 42 + b * 3 + 1], k), lerp(F[i * 42 + b * 3 + 2], F[i2 * 42 + b * 3 + 2], k)];
  return out;
}
// Les quatorze billes d'un clip, refaites avec les os du personnage : seules les directions des membres viennent de la capture.
function mocapPose(cl, u, sq, h) {
  const J = sq.J, j = (i) => [J[i * 3] * h, J[i * 3 + 1] * h, J[i * 3 + 2] * h], len = (a, b) => Math.hypot(...sous(j(b), j(a)));
  const f = clipPose(cl, u), pose = new Array(14), legTot = (len(0, 10) + len(10, 11) + len(1, 12) + len(12, 13)) / 2;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const Cc = mid(f[0], f[1]), C = [0, Cc[1] * legTot, 0], hip = len(0, 1) / 2, uH = dirDe(sous(f[1], f[0]));
  pose[0] = pl(C, uH, -hip); pose[1] = pl(C, uH, hip);
  const jc = mid(j(0), j(1)), sOur = mid(j(3), j(4)), sc = mid(f[3], f[4]);
  const Sm = pl(C, dirDe(sous(sc, Cc)), Math.hypot(...sous(sOur, jc))), uS = dirDe(sous(f[4], f[3])), sh = len(3, 4) / 2;
  pose[3] = pl(Sm, uS, -sh); pose[4] = pl(Sm, uS, sh);
  pose[2] = pl(C, dirDe(sous(f[2], Cc)), Math.hypot(...sous(j(2), jc)));
  pose[5] = pl(Sm, dirDe(sous(f[5], sc)), Math.hypot(...sous(j(5), sOur)));
  for (let c = 0; c < 2; c++) {
    pose[6 + c * 2] = pl(pose[3 + c], dirDe(sous(f[6 + c * 2], f[3 + c])), len(3 + c, 6 + c * 2));
    pose[7 + c * 2] = pl(pose[6 + c * 2], dirDe(sous(f[7 + c * 2], f[6 + c * 2])), len(6 + c * 2, 7 + c * 2));
    pose[10 + c * 2] = pl(pose[c], dirDe(sous(f[10 + c * 2], f[c])), len(c, 10 + c * 2));
    pose[11 + c * 2] = pl(pose[10 + c * 2], dirDe(sous(f[11 + c * 2], f[10 + c * 2])), len(10 + c * 2, 11 + c * 2));
  }
  return pose;
}
// Quel clip, à quel instant, pour cette pose (ou rien : la pose est alors calculée par angles)
function choixClip(A, temps) {
  if (A.air) return null;
  const m = A.mode;
  if (m === 'marche' || m === 'course') { const cl = CLIPS[m]; return cl && { cl, u: ((A.phase || 0) / 6.2832) * cl.n }; }
  if (m === 'garde') { const cl = CLIPS.garde; return cl && { cl, u: temps * cl.fps * 0.8 }; }
  if (m === 'poing') { const cl = CLIPS['poing' + (A.bras ? 'R' : 'L') + (1 + ((A.var || 0) % 2))] || CLIPS['poing' + (A.bras ? 'R' : 'L') + '1']; return cl && { cl, u: clamp(A.t || 0, 0, 1) * (cl.n - 1) }; }
  if (m === 'pied') { const cl = CLIPS['pied' + (1 + ((A.var || 0) % 3))] || CLIPS.pied1; return cl && { cl, u: clamp(A.t || 0, 0, 1) * (cl.n - 1) }; }
  return null;
}

// Les quatorze billes (x, y, z par bille) d'un personnage de taille h, dans son repère : x à sa droite, y en haut, z devant.
export function poser(sq, h, A, temps, P) {
  const J = sq.J, j = (i) => [J[i * 3] * h, J[i * 3 + 1] * h, J[i * 3 + 2] * h], moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mc = choixClip(A, temps);
  if (mc) {      // mouvement capturé : on pose le pied le plus bas sur le sol comme pour les poses calculées
    const pose = mocapPose(mc.cl, mc.u, sq, h), dy = j(11)[1] - Math.min(pose[11][1], pose[13][1]);
    for (let i = 0; i < 14; i++) { P[i * 3] = pose[i][0]; P[i * 3 + 1] = pose[i][1] + dy; P[i * 3 + 2] = pose[i][2]; }
    return P;
  }
  const q = angles(A, temps), C = [(j(0)[0] + j(1)[0]) / 2, (j(0)[1] + j(1)[1]) / 2, (j(0)[2] + j(1)[2]) / 2];
  // lean et tete positifs penchent vers l'avant (balance, lui, compte pour un membre qui pend : d'où le signe)
  const buste = (v) => vrille(balance(ecarte(v, q.roll), -q.lean), q.twist);
  const pose = new Array(14);
  const B = [0, C[1], C[2]];
  for (const i of [2, 3, 4]) pose[i] = plus(B, buste(moins(j(i), C)));
  const cou = [(j(3)[0] + j(4)[0]) / 2, (j(3)[1] + j(4)[1]) / 2, (j(3)[2] + j(4)[2]) / 2];
  pose[5] = plus(plus(B, buste(moins(cou, C))), buste(balance(moins(j(5), cou), -q.tete)));
  for (let c = 0; c < 2; c++) {
    const sg = c ? 1 : -1, b = q.bras[c], l = q.jambe[c];
    pose[c] = plus(B, vrille(moins(j(c), C), q.twist * 0.35));
    const haut = moins(j(6 + c * 2), j(3 + c)), bas = moins(j(7 + c * 2), j(6 + c * 2));
    pose[6 + c * 2] = plus(pose[3 + c], buste(ecarte(balance(haut, b.p), sg * b.a)));
    pose[7 + c * 2] = plus(pose[6 + c * 2], buste(ecarte(balance(bas, b.p + b.c), sg * b.a * 0.7)));
    const cuisse = moins(j(10 + c * 2), j(c)), tibia = moins(j(11 + c * 2), j(10 + c * 2));
    pose[10 + c * 2] = plus(pose[c], ecarte(balance(cuisse, l.h), sg * l.a));
    pose[11 + c * 2] = plus(pose[10 + c * 2], ecarte(balance(tibia, l.h - l.g), sg * l.a * 0.5));
  }
  if (q.sol) {      // le pied d'appui touche le sol
    const dy = j(11)[1] - Math.min(pose[11][1], pose[13][1]);
    for (const p of pose) p[1] += dy;
  }
  if (q.assis) {
    const cy = (pose[0][1] + pose[1][1]) * 0.5, dy = 0.10 * h - cy;
    for (const p of pose) p[1] += dy;
  }
  if (q.chute > 0) {      // il bascule en arrière autour de ses talons, jusqu'à se coucher
    const a = 1.52 * q.chute, y0 = 0.03 * h;
    for (const p of pose) { const v = balance([p[0], p[1] - y0, p[2]], a); p[0] = v[0]; p[1] = Math.max(0.07 * h, v[1] + y0 + 0.06 * h * q.chute); p[2] = v[2]; }
  }
  for (let i = 0; i < 14; i++) { P[i * 3] = pose[i][0]; P[i * 3 + 1] = pose[i][1]; P[i * 3 + 2] = pose[i][2]; }
  return P;
}

const SOL = { solMannequin: () => 0 }, VIDE = { solMannequin: () => -20 };

// ---------- les maillages ----------
export class Acteurs {
  constructor(gl) {
    this.gl = gl; this.pret = false; this.looks = {};
    this.prog = new Program(gl, VS, PERSO_FS, 'acteurs');
    this.progOmbre = new Program(gl, OMBRE_VS, OMBRE_FS, 'ombres des acteurs');
    this.vaVide = gl.createVertexArray();
    this.m = new Float32Array(16 * 12);
  }
  async charger() {
    if (this.pret || this.charge) return this.charge;
    return (this.charge = (async () => {
      // les passants : les huit personnages ; les trois hommes du lot portent les tenues : le jeune barbu fait le tapori,
      // l'homme en chemise blanche le dada, l'aîné aux cheveux gris le havaldar
      for (let i = 0; i < NOMS.length; i++) this.monter('civil' + i, await lirePerso(NOMS[i], i), i);
      const brut = async (nom) => { const D = await lirePerso(nom, NOMS.indexOf(nom), 'persos/', false); return D.scan ? D : null; };
      const jeune = await brut('coureur');
      this.monter('heros', enTenue(jeune, 'tapori'), 4);
      this.monter('dada', enTenue(await brut('lin'), 'dada'), 4);
      const copBase = await brut('chemise');
      this.monter('police', enTenue(copBase, 'police'), 4);
      this.monter('army', enTenue(copBase, 'army'), 4);
      this.monter('footA', enTenue(jeune, 'footA'), 4);
      this.monter('footB', enTenue(jeune, 'footB'), 4);
      this.monter('cricket', enTenue(jeune, 'cricket'), 4);
      this.scan = !!jeune;
      this.pret = true;
      // les versions avec jetpack, préparées après coup pour ne pas retarder le jeu
      if (jeune) setTimeout(() => { try { this.monter('jet', enTenue(jeune, 'tapori_jet'), 4); this.monter('jetfeu', enTenue(jeune, 'tapori_jetfeu'), 4); } catch (e) { console.warn('jetpack', e); } }, 400);
    })());
  }
  monter(nom, brutD, type) {
    const D = detacher(brutD), gl = this.gl, repos = D.repos || reposDe(D);
    const va = gl.createVertexArray();
    gl.bindVertexArray(va);
    const attr = (loc, data, size, t, norm) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, t, norm, 0, 0); };
    attr(0, D.uv.subarray(0, D.nV * 2), 2, gl.UNSIGNED_SHORT, true);
    attr(1, D.nrm.subarray(0, D.nV * 3), 3, gl.BYTE, true);
    attr(2, repos.subarray(0, D.nV * 3), 3, gl.FLOAT, false);
    attr(4, D.osV.subarray(0, D.nV * 4), 4, gl.UNSIGNED_BYTE, false);
    attr(5, D.poidsV.subarray(0, D.nV * 4), 4, gl.UNSIGNED_BYTE, true);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, D.idx.subarray(0, D.nT * 3), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, D.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    this.looks[nom] = { va, tex, n: D.nT * 3, sq: D.sq, type, gen: D.gen ?? !!D.canvas.getContext, canvas: D.canvas };
  }
  // Prépare les os d'un acteur { look, h, anim, x, y, z, th, penche } pour cette image.
  animer(a, temps) {
    const L = this.looks[a.look];
    if (!L || !L.sq) return;
    const P = a.P || (a.P = new Float64Array(42));
    poser(L.sq, a.h, a.anim, temps, P);
    if (a.assise !== undefined) {      // à moto : le bassin sur la selle
      const dy = a.assise - (P[1] + P[4]) / 2, dz = a.recul - (P[2] + P[5]) / 2;
      for (let i = 0; i < 14; i++) { P[i * 3 + 1] += dy; P[i * 3 + 2] += dz; }
    }
    if (a.sq !== L.sq) { a.sq = L.sq; a.os = new Float32Array(16 * 12); a.vr = null; a.oq = null; a.vrT = undefined; }
    a.t = temps;
    poserOs(a.anim.mode === 'moto' || a.anim.mode === 'saut' || a.anim.mode === 'chute' ? VIDE : SOL, a, a.os);
  }
  draw(setCommon, liste, origin) {
    if (!this.pret || !liste.length) return;
    const gl = this.gl, pr = this.prog;
    setCommon(pr);
    pr.set('uTex', 6);
    gl.disable(gl.CULL_FACE);
    for (const a of liste) {
      const L = this.looks[a.look];
      if (!L || !a.os) continue;
      const P = a.P, ox = (P[0] + P[3]) / 2, oy = (P[1] + P[4]) / 2, oz = (P[2] + P[5]) / 2, c = Math.cos(a.th), s = Math.sin(a.th), k = Math.cos(a.penche || 0), q = Math.sin(a.penche || 0);
      const px = ox * k + oy * q, py = -ox * q + oy * k;
      pr.set('uType', L.type); pr.set('uGen', L.gen ? 1 : 0);
      pr.set('uOsM', a.os);
      pr.set('uLieu', a.x - origin.x + c * px + s * oz, (a.y || 0) + (a.alt || 0) + py, a.z - origin.z - s * px + c * oz, a.th);
      pr.set('uCorps', a.h, a.tirage === undefined ? 0.37 : a.tirage, a.penche || 0);
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, L.tex);
      gl.bindVertexArray(L.va);
      gl.drawElements(gl.TRIANGLES, L.n, gl.UNSIGNED_SHORT, 0);
    }
    gl.activeTexture(gl.TEXTURE0);
    // les ombres de contact
    this.progOmbre.use();
    setCommon(this.progOmbre);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
    gl.bindVertexArray(this.vaVide);
    for (const a of liste) {
      if (a.anim.mode === 'moto') continue;
      this.progOmbre.set('uTache', a.x - origin.x, (a.alt || 0) + 0.025, a.z - origin.z, a.anim.mode === 'chute' ? 0.95 : 0.42);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindVertexArray(null);
  }
}
export { TENUES };
