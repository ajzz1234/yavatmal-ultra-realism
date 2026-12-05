// Le monde : tracé de la route, placement du décor, voiture du joueur, voitures de décor.
// Tout est déterministe : la même abscisse donne toujours le même décor.
// YAVATMAL : la route est une boucle de rues réelles autour du Postal Ground (mapdata.js) ; l'abscisse s tourne sans fin,
// la même rue revenant tous les LOOP mètres.
import { MAP } from './mapdata.js';

export const CFG = {
  roadHalf: 7.6,
  lane: 3.65,
  palmA: { d: 9.4, sp: 13, jt: 4, h0: 9.5, hv: 4.5 },
  palmB: { d: 17.2, sp: 21, jt: 6, h0: 12, hv: 5 },
  cross: 480,
  block: 120,
  sunAz: 112 * Math.PI / 180,
  sunEl: 24 * Math.PI / 180,
};

export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function hashN(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function snoise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hashN(i) * (1 - u) + hashN(i + 1) * u) * 2 - 1; }
const lin = (hex) => [0, 2, 4].map(i => Math.pow(parseInt(hex.slice(i + 1, i + 3), 16) / 255, 2.2));

const TOWER = ['#7fa6a8', '#8aa0b4', '#b5a48e', '#6f8f9a', '#9fb3b8'].map(lin);
const WHITE = lin('#efeae0');
const WOOD = lin('#8a6a4a');
const NEON = [[1.0, 0.22, 0.48], [0.18, 0.85, 0.85], [1.0, 0.62, 0.16], [0.75, 0.35, 1.0]];
const AWN = ['#c8553d', '#2f7f7a', '#d8a13a', '#3a5f94', '#b84a6a'].map(lin);
const UMB = ['#d9534a', '#e8b23c', '#2f8f8a', '#3d6fb0', '#f1ece2', '#e07a3c'].map(lin);
export const CAR_PAINTS = [
  [0.012, 0.012, 0.014], [0.30, 0.30, 0.31], [0.16, 0.17, 0.18], [0.30, 0.03, 0.025],
  [0.04, 0.08, 0.18], [0.36, 0.33, 0.27], [0.12, 0.14, 0.12], [0.38, 0.20, 0.04],
];

// --- tracé ---
// >>> CARREFOUR les chowks réels de la boucle ; l'indice k compte les carrefours tour après tour
export const LOOP = MAP.L;
const NJ = MAP.junctions.length, FEU_VERT = { bd: 2, tr: 0 };
const mod = (a, n) => ((a % n) + n) % n;
export function jS(k) { return Math.floor(k / NJ) * LOOP + MAP.junctions[mod(k, NJ)][0]; }
export function jSignal(k) { return MAP.junctions[mod(k, NJ)][1] === 1; }
export function jZebra(k) { return MAP.junctions[mod(k, NJ)][2] === 1; }
// le premier carrefour à partir de s, dans le sens dir
export function jNext(s, dir = 1) {
  const lap = Math.floor(s / LOOP), r = s - lap * LOOP;
  if (dir > 0) { for (let i = 0; i < NJ; i++) if (MAP.junctions[i][0] >= r) return lap * NJ + i; return (lap + 1) * NJ; }
  for (let i = NJ - 1; i >= 0; i--) if (MAP.junctions[i][0] <= r) return lap * NJ + i;
  return lap * NJ - 1;
}
export function jNear(s) { const k = jNext(s, 1); return jS(k) - s < s - jS(k - 1) ? k : k - 1; }
export function jctDist(s) { return Math.abs(jS(jNear(s)) - s); }
export function streetAt(s) { const r = mod(s, LOOP); let cur = MAP.streets[MAP.streets.length - 1]; for (const t of MAP.streets) if (t[0] <= r) cur = t; return cur; }
// <<< CARREFOUR

const VRAIS_CROISEMENTS = false;
const FEU_VISARJAN = { bd: 0, tr: 0 };      // le cortège tient le carrefour : rouge pour tout le monde
// YAVATMAL : ce qu'est chaque véhicule de la circulation, tiré une fois de sa peinture et de sa forme : surtout des motos et des
// autos, des petites voitures, le car rouge de l'état (ST), un tracteur chargé de coton, un char à bœufs (file du bord seulement)
const GENRES = ['moto', 'auto', 'moto', 'nano', 'moto', 'auto', 'maruti', 'moto', 'auto', 'moderne', 'moto', 'bus', 'auto', 'moto', 'moderne', 'auto',
  'moto', 'ambassador', 'auto', 'nano', 'moto', 'tracteur', 'auto', 'moto', 'maruti', 'moderne', 'moto', 'auto', 'bus', 'nano', 'moto', 'bail'];
export function genre(c) {
  if (c._g) return c._g;
  let g = GENRES[((c.paint | 0) * 4 + (c.shape | 0)) % 32];
  if (c.parked) g = ['nano', 'maruti', 'moderne', 'ambassador', 'auto'][((c.paint | 0) + (c.shape | 0) * 3) % 5];
  else if (g === 'bail' && !(c.dir > 0 && c.d > 4 && !c.cross)) g = 'moto';
  return (c._g = g);
}
// longueur hors tout (m) et ce qu'elle ajoute à la distance de sécurité d'une voiture ordinaire
export const LONGUEUR = { bus: 10.4, tracteur: 6.6, bail: 5.8, moto: 2.2, auto: 2.9 };
const allonge = (c) => Math.max(0, ((LONGUEUR[genre(c)] || 4.6) - 4.8) / 2);

export class Road {
  constructor() { this.n = MAP.n; this.ds = MAP.L / MAP.n; }
  ensure() {}
  at(s, out = {}) {
    const R = MAP.route, n = this.n, f = s / this.ds, i = Math.floor(f), t = f - i;
    const lap = Math.floor(i / n), a = i - lap * n, b = a + 1 === n ? 0 : a + 1, lb = a + 1 === n ? lap + 1 : lap;
    const tha = R[a * 3 + 2] + lap * MAP.turn, thb = R[b * 3 + 2] + lb * MAP.turn;
    out.x = lerp(R[a * 3], R[b * 3], t); out.z = lerp(R[a * 3 + 1], R[b * 3 + 1], t);
    out.th = lerp(tha, thb, t); out.k = (thb - tha) / this.ds;
    return out;
  }
}

// les trottoirs : de la bordure (7,6 m) au pied des maisons ; y = 1 → hauteur de bordure
const RP = [[7.6, 0], [7.6, 1], [7.9, 1], [10.9, 1], [10.95, -1]];
const LP = RP.map(([d, y]) => [-d, y]);
const MAXBOX = 30000, MAXPALM = 60, MAXPPL = 1400, MAXCARD = 2400;
// la bordure s'efface là où une rue débouche
function bordure(s, side) {
  const ds = MAP.L / MAP.n, f = mod(s, MAP.L) / ds, i = Math.floor(f) % MAP.n, t = f - Math.floor(f), bit = side < 0 ? 1 : 2;
  return lerp(+MAP.open[i] & bit ? 0 : 1, +MAP.open[(i + 1) % MAP.n] & bit ? 0 : 1, t);
}
// jusqu'où l'on peut aller de ce côté avant un mur ou une maison (m depuis l'axe)
export function libreJusqua(s, side) {
  const ds = MAP.L / MAP.n, f = mod(s, MAP.L) / ds, i = Math.floor(f) % MAP.n, t = f - Math.floor(f), o = side < 0 ? 0 : 1;
  return lerp(MAP.free[i * 2 + o], MAP.free[((i + 1) % MAP.n) * 2 + o], t);
}
// >>> MANNEQUIN
// Le passant percuté est un pantin désarticulé : quatorze billes (hanches, taille, épaules, tête, coudes, mains, genoux, chevilles)
// reliées par des tiges, avec des butées d'articulation (le genou ne plie que vers l'arrière, le coude vers l'avant, le buste
// surtout vers l'avant, la tête bascule…). Chaque bille touche le sol, y rebondit et y frotte : le corps vole, vrille, roule, glisse
// et finit couché à plat, jamais deux fois pareil. pietons3d.js en tire la pose des os du personnage.
// Repère des billes : x = écart latéral d, y = hauteur, z = distance s le long de la route. Longueurs du squelette en fractions de la taille.
// 0 hanche G, 1 hanche D, 2 taille, 3 épaule G, 4 épaule D, 5 tête, 6 coude G, 7 main G, 8 coude D, 9 main D,
// 10 genou G, 11 cheville G, 12 genou D, 13 cheville D. Le squelette d'un personnage compte aussi ses orteils (14 et 15 : pietons3d.js
// en tire l'orientation des pieds, sans bille) ; rayons 16 et 17 : milieu des épaules, milieu des hanches.
const MQ_N = 14, MQ_G = 9.81, MQ_MAX = 48;
const MQ_MASSE = [7, 7, 10, 6, 6, 5, 2.5, 1.8, 2.5, 1.8, 4.5, 4, 4.5, 4];
const MQ_W = MQ_MASSE.map(m => 1 / m), MQ_MTOT = MQ_MASSE.reduce((a, b) => a + b, 0);
const MQ_SECOUSSE = [0.5, 0.5, 0.7, 1.1, 1.1, 1.7, 2.0, 3.4, 2.0, 3.4, 1.8, 2.6, 1.8, 2.6];      // secousse de départ de chaque bille (m/s)
let mqW = MQ_W;                          // masses inverses du pantin en cours de résolution (une bille posée au sol pèse plus lourd)
let mqDose = 1;                          // ce qu'une butée peut déplacer en une passe (m) : elle ramène le membre sans le catapulter
// segments du corps, pour que deux pantins ne se traversent pas : cuisses, tibias, bras, avant-bras, hanches, épaules, flancs, cou
const MQ_SEG = [0, 10, 10, 11, 1, 12, 12, 13, 3, 6, 6, 7, 4, 8, 8, 9, 0, 1, 3, 4, 0, 3, 1, 4, 2, 5];
// squelette par défaut (tant que les personnages ne sont pas chargés) ; chaque personnage apporte le sien, mesuré sur son maillage
const MQ_DEFAUT = {
  J: new Float32Array([-0.052, 0.520, 0, 0.052, 0.520, 0, 0, 0.602, -0.008, -0.085, 0.762, -0.038, 0.085, 0.762, -0.038, 0, 0.946, -0.028,
    -0.112, 0.638, -0.025, -0.124, 0.485, 0.028, 0.112, 0.638, -0.025, 0.124, 0.485, 0.028,
    -0.062, 0.280, 0.004, -0.070, 0.058, -0.010, 0.062, 0.280, 0.004, 0.070, 0.058, -0.010, -0.100, 0.006, 0.062, 0.100, 0.006, 0.062]),
  R: new Float32Array([0.05, 0.05, 0.068, 0.043, 0.043, 0.055, 0.024, 0.016, 0.024, 0.016, 0.03, 0.034, 0.03, 0.034, 0.018, 0.018, 0.06, 0.07]),
  poses: null, nP: 0,
};
const MQ_F = new Float64Array(18), MQ_O = new Float64Array(3), MQ_O2 = new Float64Array(3), MQ_TRONC = new Float64Array(4);
// Repère d'un triangle du buste : droite (de la bille a vers la bille b), haut (du milieu de a-b vers c si sens = 1, l'inverse sinon), avant.
function mqRepere(P, a, b, c, sens, F, o) {
  a *= 3; b *= 3; c *= 3;
  let rx = P[b] - P[a], ry = P[b + 1] - P[a + 1], rz = P[b + 2] - P[a + 2], l = Math.hypot(rx, ry, rz) || 1;
  rx /= l; ry /= l; rz /= l;
  const ux = (P[c] - (P[a] + P[b]) * 0.5) * sens, uy = (P[c + 1] - (P[a + 1] + P[b + 1]) * 0.5) * sens, uz = (P[c + 2] - (P[a + 2] + P[b + 2]) * 0.5) * sens;
  let fx = ry * uz - rz * uy, fy = rz * ux - rx * uz, fz = rx * uy - ry * ux;
  l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
  F[o] = rx; F[o + 1] = ry; F[o + 2] = rz;
  F[o + 3] = fy * rz - fz * ry; F[o + 4] = fz * rx - fx * rz; F[o + 5] = fx * ry - fy * rx;
  F[o + 6] = fx; F[o + 7] = fy; F[o + 8] = fz;
}
// La rotation la plus courte qui amène a sur b (unitaires), appliquée à v.
function mqPorte(ax, ay, az, bx, by, bz, vx, vy, vz, o) {
  const kx = ay * bz - az * by, ky = az * bx - ax * bz, kz = ax * by - ay * bx, c = ax * bx + ay * by + az * bz;
  if (c < -0.9995) { o[0] = vx; o[1] = vy; o[2] = vz; return o; }
  const q = (kx * vx + ky * vy + kz * vz) / (1 + c);
  o[0] = vx * c + ky * vz - kz * vy + kx * q; o[1] = vy * c + kz * vx - kx * vz + ky * q; o[2] = vz * c + kx * vy - ky * vx + kz * q;
  return o;
}
// Pousse la bille j d'une longueur q le long de n, et la bille i à l'opposé, chacune selon sa masse.
function mqPousse(P, i, j, nx, ny, nz, q) {
  const wi = mqW[i], wj = mqW[j], k = Math.min(q, mqDose) / (wi + wj);
  i *= 3; j *= 3;
  P[j] += nx * k * wj; P[j + 1] += ny * k * wj; P[j + 2] += nz * k * wj;
  P[i] -= nx * k * wi; P[i + 1] -= ny * k * wi; P[i + 2] -= nz * k * wi;
}
// Tiges et butées d'un squelette, calculées une fois par personnage.
function mqPrepare(sq) {
  const J = sq.J, R = sq.R, T = [], M = [];
  const d = (i, j) => Math.hypot(J[i * 3] - J[j * 3], J[i * 3 + 1] - J[j * 3 + 1], J[i * 3 + 2] - J[j * 3 + 2]);
  const tige = (i, j, a = 1, b = a) => { const l = d(i, j); T.push(i, j, l * a, l * b); };
  const ecart = (i, j, mini) => T.push(i, j, mini, 1e9);
  tige(0, 1); tige(0, 2); tige(1, 2); tige(3, 4); tige(3, 2); tige(4, 2);                                // bassin et poitrine : deux triangles autour de la taille
  tige(0, 3, 0.76, 1.02); tige(1, 4, 0.76, 1.02); tige(0, 4, 0.82, 1.03); tige(1, 3, 0.82, 1.03);        // le buste se plie et se tord, dans des limites
  tige(5, 3, 0.90, 1.04); tige(5, 4, 0.90, 1.04); tige(5, 2, 0.87, 1.02);                                // la tête bascule
  tige(3, 6); tige(6, 7); tige(4, 8); tige(8, 9);                                                        // bras
  tige(0, 10); tige(10, 11); tige(1, 12); tige(12, 13);                                                  // jambes
  ecart(3, 7, 0.45 * (d(3, 6) + d(6, 7))); ecart(4, 9, 0.45 * (d(4, 8) + d(8, 9)));                      // le coude ne se referme pas tout à fait
  ecart(0, 11, 0.52 * (d(0, 10) + d(10, 11))); ecart(1, 13, 0.52 * (d(1, 12) + d(12, 13)));              // le genou non plus
  // le corps ne se traverse pas lui-même
  for (const m of [7, 9]) { ecart(m, 2, R[2] + 0.025); ecart(m, 5, R[5] + 0.02); M.push(m, 3, 4, R[16] + 0.02, m, 0, 1, R[17] + 0.015); }
  for (const c of [6, 8]) { ecart(c, 2, R[2] + 0.02); M.push(c, 3, 4, R[16] + 0.015); }
  for (const g of [10, 12]) { ecart(g, 2, 0.14); ecart(g, 5, 0.13); M.push(g, 3, 4, 0.13); }
  for (const c of [11, 13]) M.push(c, 0, 1, 0.13);
  ecart(10, 12, 0.075); ecart(11, 13, 0.06); ecart(10, 13, 0.06); ecart(12, 11, 0.06); ecart(10, 1, 0.15); ecart(12, 0, 0.15);
  ecart(7, 9, 0.04);
  sq.T = new Float64Array(T); sq.M = new Float64Array(M);
  // direction de chaque cuisse au repos, dans le repère du bassin
  const F = new Float64Array(9), D = sq.dC = new Float64Array(6);
  mqRepere(J, 0, 1, 2, 1, F, 0);
  for (let c = 0; c < 2; c++) {
    const g = (10 + c * 2) * 3, hh = c * 3, l = d(10 + c * 2, c), x = (J[g] - J[hh]) / l, y = (J[g + 1] - J[hh + 1]) / l, z = (J[g + 2] - J[hh + 2]) / l;
    D[c * 3] = x * F[0] + y * F[1] + z * F[2]; D[c * 3 + 1] = x * F[3] + y * F[4] + z * F[5]; D[c * 3 + 2] = x * F[6] + y * F[7] + z * F[8];
  }
  return sq;
}
// Butées d'articulation, sur les positions en cours de résolution.
function mqButees(r) {
  const P = r.Q, F = MQ_F, o = MQ_O, o2 = MQ_O2, D = r.sq.dC;
  mqRepere(P, 0, 1, 2, 1, F, 0);        // bassin : droite 0-2, haut 3-5, avant 6-8
  mqRepere(P, 3, 4, 2, -1, F, 9);       // poitrine : droite 9-11, haut 12-14, avant 15-17
  { // le buste ne se plie presque pas en arrière
    const cx = (P[9] + P[12]) * 0.5 - P[6], cy = (P[10] + P[13]) * 0.5 - P[7], cz = (P[11] + P[14]) * 0.5 - P[8];
    const l = Math.hypot(cx, cy, cz), a = cx * F[6] + cy * F[7] + cz * F[8];
    if (a < -0.25 * l) { const q = (-0.25 * l - a) * 0.5; mqPousse(P, 2, 3, F[6], F[7], F[8], q); mqPousse(P, 2, 4, F[6], F[7], F[8], q); }
  }
  for (let c = 0; c < 2; c++) {
    const sg = c ? 1 : -1;
    { // --- jambe : hanche H, genou K, cheville A ---
      const H = c, K = 10 + c * 2, A = 11 + c * 2;
      let tx = P[K * 3] - P[H * 3], ty = P[K * 3 + 1] - P[H * 3 + 1], tz = P[K * 3 + 2] - P[H * 3 + 2];
      const lt = Math.hypot(tx, ty, tz) || 1; tx /= lt; ty /= lt; tz /= lt;
      // la hanche : peu vers l'arrière, pas trop en travers, pas plus haut que la poitrine
      const zf = tx * F[6] + ty * F[7] + tz * F[8], xl = (tx * F[0] + ty * F[1] + tz * F[2]) * sg, yu = tx * F[3] + ty * F[4] + tz * F[5];
      if (zf < -0.34) mqPousse(P, H, K, F[6], F[7], F[8], (-0.34 - zf) * lt);
      if (xl > 0.62) mqPousse(P, H, K, -sg * F[0], -sg * F[1], -sg * F[2], (xl - 0.62) * lt);
      else if (xl < -0.26) mqPousse(P, H, K, sg * F[0], sg * F[1], sg * F[2], (-0.26 - xl) * lt);
      if (yu > 0.5) mqPousse(P, H, K, -F[3], -F[4], -F[5], (yu - 0.5) * lt);
      // le genou : le repère du bassin, porté par la cuisse, donne l'arrière (là où plie le tibia) et l'axe de la charnière
      const ax = F[0] * D[c * 3] + F[3] * D[c * 3 + 1] + F[6] * D[c * 3 + 2], ay = F[1] * D[c * 3] + F[4] * D[c * 3 + 1] + F[7] * D[c * 3 + 2], az = F[2] * D[c * 3] + F[5] * D[c * 3 + 1] + F[8] * D[c * 3 + 2];
      mqPorte(ax, ay, az, tx, ty, tz, -F[6], -F[7], -F[8], o);
      mqPorte(ax, ay, az, tx, ty, tz, F[0], F[1], F[2], o2);
      const sx = P[A * 3] - P[K * 3], sy = P[A * 3 + 1] - P[K * 3 + 1], sz = P[A * 3 + 2] - P[K * 3 + 2], ls = Math.hypot(sx, sy, sz) || 1;
      const x = sx * o[0] + sy * o[1] + sz * o[2], y = sx * o2[0] + sy * o2[1] + sz * o2[2];
      if (x < -0.12 * ls) mqPousse(P, K, A, o[0], o[1], o[2], -0.12 * ls - x);
      if (y > 0.4 * ls) mqPousse(P, K, A, -o2[0], -o2[1], -o2[2], y - 0.4 * ls);
      else if (y < -0.4 * ls) mqPousse(P, K, A, o2[0], o2[1], o2[2], -0.4 * ls - y);
    }
    { // --- bras : épaule S, coude E, main M ---
      const S = 3 + c, E = 6 + c * 2, M = 7 + c * 2;
      let ux = P[E * 3] - P[S * 3], uy = P[E * 3 + 1] - P[S * 3 + 1], uz = P[E * 3 + 2] - P[S * 3 + 2];
      const lu = Math.hypot(ux, uy, uz) || 1; ux /= lu; uy /= lu; uz /= lu;
      const ex = sg * F[9], ey = sg * F[10], ez = sg * F[11];              // vers l'extérieur du corps
      // l'épaule : le bras ne rentre pas dans le buste, et ne part pas loin dans le dos
      const xo = ux * ex + uy * ey + uz * ez, zb = ux * F[15] + uy * F[16] + uz * F[17];
      if (xo < -0.45) mqPousse(P, S, E, ex, ey, ez, (-0.45 - xo) * lu);
      if (zb < -0.75) mqPousse(P, S, E, F[15], F[16], F[17], (-0.75 - zb) * lu);
      // le coude plie vers l'avant du bras
      mqPorte(ex, ey, ez, ux, uy, uz, F[15], F[16], F[17], o);
      const sx = P[M * 3] - P[E * 3], sy = P[M * 3 + 1] - P[E * 3 + 1], sz = P[M * 3 + 2] - P[E * 3 + 2], ls = Math.hypot(sx, sy, sz) || 1;
      const x = sx * o[0] + sy * o[1] + sz * o[2];
      if (x < -0.15 * ls) mqPousse(P, E, M, o[0], o[1], o[2], -0.15 * ls - x);
    }
  }
}
// Ce qui rend le pantin lisible : on sépare le mouvement d'ensemble du corps (vitesse et rotation, comme un solide) de l'agitation
// de ses membres. L'agitation s'amortit (les articulations ne sont pas sans frottement) et reste bornée, la rotation d'ensemble aussi :
// un corps qui vrille à trois tours par seconde et des pieds qui fouettent à 25 m/s ne se lisent plus. Quantité de mouvement conservée.
function mqCalme(r, dt, touche) {
  const P = r.P, V = r.V;
  let cx = 0, cy = 0, cz = 0, ux = 0, uy = 0, uz = 0;
  for (let i = 0, j = 0; i < MQ_N; i++, j += 3) { const m = MQ_MASSE[i] / MQ_MTOT; cx += P[j] * m; cy += P[j + 1] * m; cz += P[j + 2] * m; ux += V[j] * m; uy += V[j + 1] * m; uz += V[j + 2] * m; }
  // moment cinétique et inertie autour du centre de gravité
  let lx = 0, ly = 0, lz = 0, ixx = 0, iyy = 0, izz = 0, ixy = 0, ixz = 0, iyz = 0;
  for (let i = 0, j = 0; i < MQ_N; i++, j += 3) {
    const m = MQ_MASSE[i], x = P[j] - cx, y = P[j + 1] - cy, z = P[j + 2] - cz, a = V[j] - ux, b = V[j + 1] - uy, c = V[j + 2] - uz;
    lx += m * (y * c - z * b); ly += m * (z * a - x * c); lz += m * (x * b - y * a);
    ixx += m * (y * y + z * z); iyy += m * (x * x + z * z); izz += m * (x * x + y * y); ixy -= m * x * y; ixz -= m * x * z; iyz -= m * y * z;
  }
  const e = 0.02 * MQ_MTOT * r.h * r.h; ixx += e; iyy += e; izz += e;                  // corps tout droit : l'inertie autour de son axe reste inversible
  const a11 = iyy * izz - iyz * iyz, a12 = ixz * iyz - ixy * izz, a13 = ixy * iyz - ixz * iyy, det = ixx * a11 + ixy * a12 + ixz * a13;
  if (!(Math.abs(det) > 1e-9)) return;
  let wx = (a11 * lx + a12 * ly + a13 * lz) / det, wy = (a12 * lx + (ixx * izz - ixz * ixz) * ly + (ixy * ixz - ixx * iyz) * lz) / det, wz = (a13 * lx + (ixy * ixz - ixx * iyz) * ly + (ixx * iyy - ixy * ixy) * lz) / det;
  const w = Math.hypot(wx, wy, wz), wmax = 11, garde = Math.exp(-dt * (touche > 2 ? 7 : touche ? 4.5 : 1.8));
  let tour = w > wmax ? wmax / w : 1;
  const vx0 = ux, vy0 = uy, vz0 = uz;                               // la vitesse d'ensemble avant qu'on la retouche
  // les rebonds décroissent : le corps ne repart jamais plus haut que la moitié de sa chute (une culbute à 100 km/h ne le renvoie pas
  // au ciel). Au sol et dans les petits sauts qui suivent, il perd sa vitesse en roulant (d'un coup à l'atterrissage, puis d'autant plus
  // vite qu'il va vite) : fauché à 130 km/h, il s'arrête une trentaine de mètres après avoir touché terre.
  if (touche) {
    const lim = 0.5 * r.chute + 0.4;
    if (uy > lim) uy = lim;
    if (r.vol > 0.08 && r.chute > 2) { ux *= 0.74; uz *= 0.74; }
    r.vol = 0;
  } else {
    r.vol += dt;
    if (uy > 0.5) r.chute = 0; else if (-uy > r.chute) r.chute = -uy;
  }
  if (r.vol < 0.25 && r.t > 0.3) {
    const v = Math.hypot(ux, uz), k = v > 1e-3 ? Math.max(0, v - (4 + 0.6 * v) * dt) / v : 0;
    ux *= k; uz *= k;
    tour *= Math.exp(-dt * (touche > 2 ? 4.5 : 2.2));           // et sa rotation s'épuise de même : il ne tourne pas sur place comme une toupie
    if (touche > 2 && v < 1.5) wx = wy = wz = 0;                 // presque arrêté, bien posé : il ne roule plus
  }
  for (let i = 0, j = 0; i < MQ_N; i++, j += 3) {
    const x = P[j] - cx, y = P[j + 1] - cy, z = P[j + 2] - cz;
    const sx = wy * z - wz * y, sy = wz * x - wx * z, sz = wx * y - wy * x;              // vitesse due à la rotation d'ensemble
    let ax = (V[j] - vx0 - sx) * garde, ay = (V[j + 1] - vy0 - sy) * garde, az = (V[j + 2] - vz0 - sz) * garde;
    const l = Math.hypot(ax, ay, az);
    if (l > 8) { const k = 8 / l; ax *= k; ay *= k; az *= k; }
    V[j] = ux + sx * tour + ax; V[j + 1] = uy + sy * tour + ay; V[j + 2] = uz + sz * tour + az;
  }
  r.tourne = Math.min(w, wmax);
}
// Dessus de la voiture du joueur (m au-dessus de ses roues), le long de sa longueur : nez, capot, pare-brise, pavillon, lunette, coffre.
const MQ_AUTO = [-2.44, 0.88, -1.9, 0.96, -0.6, 1.30, 0.35, 1.30, 1.10, 0.93, 2.44, 0.70];
function mqToit(lz) {
  const A = MQ_AUTO;
  for (let i = 2; i < A.length; i += 2) if (lz <= A[i]) return lerp(A[i - 1], A[i + 1], clamp((lz - A[i - 2]) / (A[i] - A[i - 2]), 0, 1));
  return A[A.length - 1];
}
// <<< MANNEQUIN
export class World {
  constructor() {
    this.road = new Road();
    this.palmTable = new Uint8Array(1024 * 2 * 4);
    const rng = mulberry32(20261127);
    for (let i = 0; i < this.palmTable.length; i++) this.palmTable[i] = Math.floor(rng() * 256);
    // >>> CASSE le quatrième octet à 0 veut dire « palmier abattu » (lu par les ombres et les jardinières) : aucun palmier ne naît avec
    for (let i = 3; i < this.palmTable.length; i += 4) this.palmTable[i] = 0;      // MUMBAI : pas de boulevard de palmiers, la promenade est dégagée
    this.casse = null; this._obj = null; this._gp = false;
    // <<< CASSE
    this.origin = { x: 0, z: 0 };
    this.sun = [Math.sin(CFG.sunAz) * Math.cos(CFG.sunEl), Math.sin(CFG.sunEl), Math.cos(CFG.sunAz) * Math.cos(CFG.sunEl)];
    this.ROWS = 640; this.STEP = 2;      // YAVATMAL : un pas serré, pour les coins de rue
    this.roadV = new Float32Array(this.ROWS * 2 * 6);
    this.rightV = new Float32Array(this.ROWS * RP.length * 6);
    this.leftV = new Float32Array(this.ROWS * LP.length * 6);
    this.boxes = new Float32Array(MAXBOX * 16); this.nBoxes = 0;
    this.palms = new Float32Array(MAXPALM * 8); this.nPalms = 0;
    this.people = new Float32Array(MAXPPL * 8); this.nPeople = 0;
    this.cards = new Float32Array(MAXCARD * 8); this.nCards = 0;
    this.builtS = -1e9; this.builtT = -1e9; this.sStart = 0; this.sEnd = 0;
    this.animaux = [];
    this.p = { s: 815, d: 1.95, v: 12, yaw: 0, steer: 0, roll: 0, pitch: 0, wheel: 0, brake: 0, acc: 0, alat: 0, scrape: 0 };
    this.traffic = [];
    this.trng = mulberry32(99);
    this.pietons = []; this.pietonsPartis = new Set(); this.ragdolls = [];       // TERRAIN : passants proches, passants percutés
    this.cross = []; this._feu = { bd: 2, tr: 0 }; this.tFeu = 0; this.xrng = mulberry32(4242);      // CARREFOUR : voitures qui traversent, horloge des feux
    this._a = {}; this._b = {}; this._c = {};
    this.joueurs = this.placerJoueurs();
  }
  // les joueurs du maidan sont animés en 3D par sports.js ; pas de silhouettes 2D figées sur le terrain
  placerJoueurs() { return []; }

  static stripIndices(rows, k) {
    const idx = new Uint16Array((rows - 1) * (k - 1) * 6);
    let n = 0;
    for (let r = 0; r < rows - 1; r++) for (let j = 0; j < k - 1; j++) {
      const a = r * k + j, b = a + 1, c = a + k, d = c + 1;
      idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d;
    }
    return idx;
  }
  get rightK() { return RP.length; }
  get leftK() { return LP.length; }

  palm(row, k) {
    const c = row === 0 ? CFG.palmA : CFG.palmB;
    const i = (row * 1024 + (((k % 1024) + 1024) % 1024)) * 4, t = this.palmTable;
    return { s: k * c.sp + (t[i] / 255 - 0.5) * c.jt, h: c.h0 + (t[i + 1] / 255) * c.hv, lean: t[i + 2] / 255, v: t[i + 3] / 255, d: c.d };
  }
  // >>> TERRAIN socle pour rouler partout et tout casser
  // Hauteur du sol en (s, d) : chaussée et cours à 0, trottoirs surélevés de chaque côté.
  sol(s, d) {
    const a = Math.abs(d);
    if (a > 7.6 && a < 10.92) return 0.16 * bordure(s, d) * smooth(7.6, 7.75, a);
    return 0;
  }
  // Obstacle plein en (s, d) ? Renvoie sa hauteur au-dessus du sol (0 si rien) : maisons et murs des compounds.
  mur(s, d) {
    if (this.evt && Math.abs(s - jS(this.evt.j)) < 5.4 && Math.abs(d) < 2.0) return 12;      // le camion de Ganpati, on ne le traverse pas
    return Math.abs(d) > libreJusqua(s, d) ? 12 : 0;
  }
  limite(s, side) { return libreJusqua(s, side); }
  // Passants proches du joueur, à leur position de maintenant : { k, s, d, y, h, vel }. k est stable d'une image à l'autre.
  pietonsProches(time, out = []) {
    out.length = 0;
    for (const e of this.pietons) { e.sn = e.s + e.vel * (time - e.t0); if (e.lat) e.d = e.d0 + e.lat * (time - e.t0); out.push(e); }      // MUMBAI : lat, ceux qui traversent
    return out;
  }
  // Un passant percuté : il disparaît du décor et part en vol plané (vitesses dans le repère de la route, m/s). Renvoie l'objet lancé.
  // >>> MANNEQUIN le passant devient un pantin désarticulé (voir plus haut). choc, facultatif, décrit le coup :
  // { ns, nd : direction de ce qui frappe ; v : sa vitesse ; bas : 1 = fauché aux jambes (il culbute) ; cote : -1…1 = pris de côté (il part en toupie) ;
  //   avance : de combien le replacer vers l'avant, hors de ce qui le frappe }
  projeter(k, vs, vd, vy = 4.5, choc = null) {
    const i = this.pietons.findIndex(e => e.k === k);
    if (i < 0 || this.pietonsPartis.has(k)) return null;
    const e = this.pietons[i];
    this.pietons.splice(i, 1); this.pietonsPartis.add(k);
    const r = { k, s: e.sn === undefined ? e.s : e.sn, d: e.d, y: e.y, vs, vd, vy, h: e.h, seed: e.seed, perso: e.perso, t: 0, pose: false };
    this.lancerMannequin(r, e, choc);
    this.ragdolls.push(r);
    if (this.ragdolls.length > MQ_MAX) this.ragdolls.shift();
    this.builtT = -1e9;                      // la silhouette du décor est retirée à la prochaine image
    return r;
  }
  // Les billes du pantin, dans la pose qu'avait le passant (en pleine foulée ou debout), et leur vitesse de départ : celle du corps,
  // une vrille choisie d'après le coup, et de quoi le désarticuler (jambes fauchées, tête à la traîne, bras qui partent).
  lancerMannequin(r, e, choc) {
    const sq = r.sq = (this.squelettes && this.squelettes[((r.perso % 8) + 8) % 8]) || MQ_DEFAUT;
    if (!sq.T) mqPrepare(sq);
    const h = r.h, rng = mulberry32((Math.floor(r.seed * 1e6) + Math.floor(r.k % 1000003) * 7919) | 0);      // le hasard de ce passant : toujours le même pour lui
    const P = r.P = new Float64Array(MQ_N * 3), V = r.V = new Float64Array(MQ_N * 3);
    r.Q = new Float64Array(MQ_N * 3); r.G = new Float64Array(18); r.C = new Uint8Array(MQ_N); r.N = new Float64Array(MQ_N * 3); r.W = new Float64Array(MQ_N);
    r.calme = 0; r.ver = 0; r.sol = 0; r.chute = 2 * Math.abs(r.vy); r.vol = 0;
    const vel = e.vel || 0, nP = sq.nP, src = sq.poses || sq.J, sens = vel < 0 ? -1 : 1;
    let a = sq.poses ? nP * 48 : 0, b = a, f = 0;
    if (sq.poses && vel) {
      const temps = e.t0 + (r.s - e.s) / vel, ph = ((((e.seed * 7 + temps * Math.abs(vel) / (0.80 * h)) % 1) + 1) % 1) * nP;
      a = (Math.floor(ph) % nP) * 48; b = (a + 48) % (nP * 48); f = ph - Math.floor(ph);
    }
    if (choc && choc.avance) { r.s += choc.ns * choc.avance; r.d += choc.nd * choc.avance; }
    let gx = 0, gy = 0, gz = 0;
    for (let i = 0; i < MQ_N * 3; i += 3) {
      P[i] = r.d + sens * lerp(src[a + i], src[b + i], f) * h; P[i + 1] = r.y + lerp(src[a + i + 1], src[b + i + 1], f) * h; P[i + 2] = r.s + sens * lerp(src[a + i + 2], src[b + i + 2], f) * h;
      const m = MQ_MASSE[i / 3] / MQ_MTOT; gx += P[i] * m; gy += P[i + 1] * m; gz += P[i + 2] * m;
    }
    const hv = Math.hypot(r.vs, r.vd), v = choc ? choc.v : hv;
    const nz = choc ? choc.ns : hv > 0.1 ? r.vs / hv : 1, nx = choc ? choc.nd : hv > 0.1 ? r.vd / hv : 0;
    const bas = choc ? choc.bas : 0.7, cote = choc ? choc.cote : rng() * 2 - 1, fo = clamp(v / 20, 0.3, 1.3);
    // vrille : culbute (les pieds partent devant, la tête bascule vers ce qui frappe), toupie autour de la verticale, un peu de roulis
    const w1 = -bas * (3 + 4 * rng()) * fo, w2 = (cote * (4.5 + 4.5 * rng()) + (rng() - 0.5) * 2) * fo, w3 = (rng() - 0.5) * 4 * fo;
    const ox = w1 * nz + w3 * nx, oy = w2, oz = -w1 * nx + w3 * nz;
    // ce qui fait le pantin : les jambes fauchées partent devant, la tête reste à la traîne, le buste se casse en deux (vers l'avant ou
    // vers l'arrière, au hasard), et chaque articulation reçoit sa secousse, d'autant plus forte qu'elle est loin du tronc
    const fauche = bas * clamp(0.2 * v, 1.8, 4.5), traine = Math.min(0.12 * v, 3), pli = (rng() * 2 - 0.7) * Math.min(1.2 + 0.08 * v, 3), se = clamp(v / 14, 0.6, 1.2);
    let kx = 0, ky = 0, kz = 0;
    for (let i = 0; i < MQ_N; i++) {
      const j = i * 3, px = P[j] - gx, py = P[j + 1] - gy, pz = P[j + 2] - gz;
      const ax = oy * pz - oz * py, ay = oz * px - ox * pz, az = ox * py - oy * px;         // la vrille
      const al = MQ_SECOUSSE[i] * se * (0.5 + rng()), th = rng() * 6.283, el = (rng() - 0.35) * 1.4;
      let cx = Math.cos(th) * al, cy = el * al, cz = Math.sin(th) * al;
      const q = (i === 11 || i === 13 ? 1.1 * fauche : i === 10 || i === 12 ? 0.55 * fauche : i === 5 ? pli - traine : i === 3 || i === 4 ? pli : i < 2 ? -0.5 * pli : 0);
      cx += nx * q; cz += nz * q; if (i >= 10) cy += 0.3 * q;
      V[j] = ax + cx; V[j + 1] = ay + cy; V[j + 2] = az + cz;
      const m = MQ_MASSE[i] / MQ_MTOT; kx += cx * m; ky += cy * m; kz += cz * m;
    }
    for (let j = 0; j < MQ_N * 3; j += 3) { V[j] += r.vd - kx; V[j + 1] += r.vy - ky; V[j + 2] += r.vs - kz; }     // le centre de gravité part à la vitesse demandée
  }
  // Hauteur du sol pour un pantin : le sol du monde.
  solMannequin(s, d) { return this.sol(s, d); }
  // Un pas de pantin : chaque bille avance, puis tiges, butées et contacts (sol, voiture du joueur, façades) sont résolus sur les positions ;
  // les vitesses en découlent, avec rebond et frottement pour les billes qui touchent le sol.
  pasMannequin(r, dt, auto, voisins) {
    const P = r.P, V = r.V, Q = r.Q, G = r.G, C = r.C, N = r.N, sq = r.sq, Rr = sq.R, h = r.h, T = sq.T, M = sq.M, W = r.W;
    // le sol sous chaque bille, là où elle sera à la fin du pas, épaisseur du corps comprise ; garde la plus petite garde au sol
    let garde = 9;
    for (let i = 0; i < MQ_N; i++) {
      const j = i * 3;
      G[i] = this.solMannequin(P[j + 2] + V[j + 2] * dt, P[j] + V[j] * dt) + Rr[i] * h;
      garde = Math.min(garde, P[j + 1] + Math.min(V[j + 1], 0) * dt - G[i]);
    }
    G[16] = this.solMannequin((P[11] + P[14]) * 0.5, (P[9] + P[12]) * 0.5) + Rr[16] * h;
    G[17] = this.solMannequin((P[2] + P[5]) * 0.5, (P[0] + P[3]) * 0.5) + Rr[17] * h;
    if (auto && (Math.abs(P[2] - auto.s) > 7 || Math.abs(P[0] - auto.d) > 7)) auto = null;
    // les palmiers de la promenade tout proches (un par rangée au plus), s'ils sont encore debout : des troncs à ne pas traverser
    let nt = 0;
    for (let row = 0; row < 2; row++) {
      const c = row ? CFG.palmB : CFG.palmA;
      if (Math.abs(r.d - c.d) > 1.6) continue;
      const k0 = Math.round(r.s / c.sp);
      for (let k = k0 - 1; k <= k0 + 1 && nt < 4; k++) {
        const i = (row * 1024 + (((k % 1024) + 1024) % 1024)) * 4, s = k * c.sp + (this.palmTable[i] / 255 - 0.5) * c.jt;
        if (this.palmTable[i + 3] && Math.abs(s - r.s) < 1.6 && jctDist(s) >= 12) { MQ_TRONC[nt++] = s; MQ_TRONC[nt++] = c.d; }
      }
    }
    // en l'air, un pas suffit ; près du sol, de la voiture ou d'un tronc, trois petits pas : les chocs se résolvent bien mieux
    const pas = garde < 0.12 || auto || nt ? Math.max(1, Math.ceil(dt * 300 - 1e-6)) : 1, IT = 4, dtTout = dt;
    dt /= pas;
    let vmax = 0, touche = 0, cx = 0, cy = 0, cz = 0;
    for (let sp = 0; sp < pas; sp++) {
      // une bille en appui (sol, voiture, tronc, façade) pèse cinq fois plus lourd tant qu'elle y est : le corps s'appuie sur elle,
      // ou s'arrête avec elle, au lieu de la chasser ou de s'étirer
      for (let i = 0; i < MQ_N; i++) W[i] = MQ_W[i] * (C[i] ? 0.2 : 1);
      mqW = W;
      for (let j = 0; j < MQ_N * 3; j += 3) { V[j + 1] -= MQ_G * dt; Q[j] = P[j] + V[j] * dt; Q[j + 1] = P[j + 1] + V[j + 1] * dt; Q[j + 2] = P[j + 2] + V[j + 2] * dt; }
      // les tiges sont rigides ; les butées (écarts à tenir, articulations) ne corrigent qu'à 1,5 m/s par passe : elles amortissent, elles n'éjectent pas
      const dose = mqDose = 1.5 * dt;
      for (let it = 0; it < IT; it++) {
        for (let k = 0; k < T.length; k += 4) {
          const a = T[k], b = T[k + 1], i = a * 3, j = b * 3;
          const dx = Q[j] - Q[i], dy = Q[j + 1] - Q[i + 1], dz = Q[j + 2] - Q[i + 2], l = Math.hypot(dx, dy, dz), lo = T[k + 2] * h, hi = T[k + 3] * h;
          if ((l >= lo && l <= hi) || l < 1e-9) continue;
          const wi = W[a], wj = W[b];
          let e = l - (l < lo ? lo : hi);
          if (lo !== hi) e = clamp(e, -dose, dose);
          const q = e / (l * (wi + wj));
          Q[i] += dx * q * wi; Q[i + 1] += dy * q * wi; Q[i + 2] += dz * q * wi;
          Q[j] -= dx * q * wj; Q[j + 1] -= dy * q * wj; Q[j + 2] -= dz * q * wj;
        }
        // le milieu des épaules et celui des hanches tiennent mains, coudes, genoux et chevilles à distance
        for (let k = 0; k < M.length; k += 4) {
          const i = M[k] * 3, a = M[k + 1] * 3, b = M[k + 2] * 3, mini = M[k + 3] * h;
          const dx = Q[i] - (Q[a] + Q[b]) * 0.5, dy = Q[i + 1] - (Q[a + 1] + Q[b + 1]) * 0.5, dz = Q[i + 2] - (Q[a + 2] + Q[b + 2]) * 0.5, l = Math.hypot(dx, dy, dz);
          if (l >= mini || l < 1e-9) continue;
          const wi = W[M[k]], wa = W[M[k + 1]] * 0.5, wb = W[M[k + 2]] * 0.5, q = Math.min(mini - l, dose) / (l * (wi + (wa + wb) * 0.5));
          Q[i] += dx * q * wi; Q[i + 1] += dy * q * wi; Q[i + 2] += dz * q * wi;
          Q[a] -= dx * q * wa; Q[a + 1] -= dy * q * wa; Q[a + 2] -= dz * q * wa;
          Q[b] -= dx * q * wb; Q[b + 1] -= dy * q * wb; Q[b + 2] -= dz * q * wb;
        }
        if ((it & 1) || it === IT - 1) mqButees(r);
        C.fill(0);
        // la voiture du joueur (première et dernière passes : entre les deux, les tiges font suivre le reste du corps) : une bille qui
        // venait du dessus reste sur la tôle, les autres sortent par le plus court (nez, arrière ou flanc), sans jamais être déplacées
        // plus vite que la voiture ne vient sur elles ; ce qui est couché passe dessous
        if (auto && (it === 0 || it === IT - 1)) for (let i = 0; i < MQ_N; i++) {
          const j = i * 3, rad = Rr[i] * h, dx = Q[j] - auto.d, dz = Q[j + 2] - auto.s;
          const lz = dz * auto.cy + dx * auto.sy, lx = -dz * auto.sy + dx * auto.cy, ly = Q[j + 1] - auto.y;
          const co = 0.965 + rad - Math.abs(lx), av = 2.44 + rad - lz, ar = lz + 2.44 + rad;
          if (co <= 0 || av <= 0 || ar <= 0 || ly < 0.30) continue;
          const up = mqToit(lz) + rad - ly;
          if (up <= 0) continue;
          const lz0 = (P[j + 2] - auto.s) * auto.cy + (P[j] - auto.d) * auto.sy + auto.v * dt;        // où elle était, vue de la voiture
          let ax = 0, ay = 0, az = 0, m = up;
          if (r.t > 0.12 && P[j + 1] - auto.y >= mqToit(lz0) + rad - 0.1) ay = 1;                  // (à l'instant du choc, c'est le nez qui pousse)
          else {
            m = Math.min(av, ar, co);
            if (m === av) { ax = auto.sy; az = auto.cy; }
            else if (m === ar) { ax = -auto.sy; az = -auto.cy; }
            else { const g = lx >= 0 ? 1 : -1; ax = auto.cy * g; az = -auto.sy * g; }
          }
          const q = Math.min(m, (3 + Math.hypot(V[j] - auto.v * auto.sy, V[j + 1], V[j + 2] - auto.v * auto.cy)) * dt);
          Q[j] += ax * q; Q[j + 1] += ay * q; Q[j + 2] += az * q;
          N[j] = ax; N[j + 1] = ay; N[j + 2] = az; C[i] |= 2; W[i] = MQ_W[i] * 0.2;
        }
        // les façades, les troncs des palmiers (le corps s'y enroule)
        for (let i = 0; i < MQ_N; i++) {
          const j = i * 3, cote = Q[j] < 0 ? -1 : 1, lim = libreJusqua(Q[j + 2], cote) - Rr[i] * h;
          if (Math.abs(Q[j]) > lim && Math.abs(P[j]) < lim + 0.3) { Q[j] = cote * lim; C[i] |= 4; }
          if (it >= IT - 2) for (let t = 0; t < nt; t += 2) {
            const dx = Q[j] - MQ_TRONC[t + 1], dz = Q[j + 2] - MQ_TRONC[t], l = Math.hypot(dx, dz), manque = 0.24 + Rr[i] * h - l;
            if (manque <= 0 || l < 1e-6 || Q[j + 1] - G[i] > 5) continue;
            const q = Math.min(manque, (1 + 0.5 * Math.hypot(V[j], V[j + 2])) * dt) / l;
            Q[j] += dx * q; Q[j + 2] += dz * q; C[i] |= 4; W[i] = MQ_W[i] * 0.2;
          }
        }
        // les autres pantins (cinq au plus : c'est ce qui coûte le plus quand toute une terrasse vole) : chaque bille reste hors de
        // leurs membres ; un pantin couché ne bouge plus, un pantin en mouvement cède la moitié
        if (voisins && it >= IT - 2) for (const o of voisins) {
          const B = o.P, Ro = o.sq.R, part = o.pose ? 1 : 0.5;
          for (let i = 0; i < MQ_N; i++) {
            const j = i * 3, x = Q[j], y = Q[j + 1], z = Q[j + 2], ri = Rr[i] * h;
            let pire = 0, px = 0, py = 0, pz = 0;                 // le membre le plus enfoncé décide, lui seul
            for (let k = 0; k < MQ_SEG.length; k += 2) {
              const a = MQ_SEG[k] * 3, b = MQ_SEG[k + 1] * 3, ex = B[b] - B[a], ey = B[b + 1] - B[a + 1], ez = B[b + 2] - B[a + 2];
              const u = clamp(((x - B[a]) * ex + (y - B[a + 1]) * ey + (z - B[a + 2]) * ez) / (ex * ex + ey * ey + ez * ez + 1e-9), 0, 1);
              const dx = x - B[a] - ex * u, dy = y - B[a + 1] - ey * u, dz = z - B[a + 2] - ez * u, l = Math.hypot(dx, dy, dz);
              const manque = ri + lerp(Ro[MQ_SEG[k]], Ro[MQ_SEG[k + 1]], u) * o.h - l;
              if (manque > pire && l > 1e-6) { pire = manque; px = dx / l; py = dy / l; pz = dz / l; }
            }
            if (pire > 0) { const q = Math.min(pire, dose * 1.5) * part; Q[j] += px * q; Q[j + 1] += py * q; Q[j + 2] += pz * q; }
          }
        }
        // le sol
        for (let i = 0; i < MQ_N; i++) if (Q[i * 3 + 1] < G[i]) { Q[i * 3 + 1] = G[i]; C[i] |= 1; W[i] = MQ_W[i] * 0.2; }
        let m = (Q[10] + Q[13]) * 0.5;
        if (m < G[16]) { Q[10] += G[16] - m; Q[13] += G[16] - m; C[3] |= 1; C[4] |= 1; }
        m = (Q[1] + Q[4]) * 0.5;
        if (m < G[17]) { Q[1] += G[17] - m; Q[4] += G[17] - m; C[0] |= 1; C[1] |= 1; }
      }
      mqW = MQ_W;
      // vitesses ; au sol : rebond (le buste et la tête rebondissent plus que les membres ; le sable amortit) et frottement
      const inv = 1 / dt;
      let somme = 0;
      vmax = 0; touche = 0; cx = 0; cy = 0; cz = 0;
      for (let i = 0; i < MQ_N; i++) {
        const j = i * 3;
        let vx = (Q[j] - P[j]) * inv, vy = (Q[j + 1] - P[j + 1]) * inv, vz = (Q[j + 2] - P[j + 2]) * inv;
        if (C[i] & 2) {
          // contre la voiture : la bille prend au plus la vitesse de la tôle, elle n'est pas catapultée
          const ax = N[j], ay = N[j + 1], az = N[j + 2], ux = auto.v * auto.sy, uz = auto.v * auto.cy;
          const vn = (vx - ux) * ax + vy * ay + (vz - uz) * az, v0 = (V[j] - ux) * ax + V[j + 1] * ay + (V[j + 2] - uz) * az;
          const trop = vn - Math.max(v0, ay ? Math.min(vn, 2.5) : 0);                   // par-dessus, le capot ou le pare-brise le soulève un peu
          if (trop > 0) { vx -= ax * trop; vy -= ay * trop; vz -= az * trop; }
        }
        if (C[i] & 1) {
          const v0 = V[j + 1], sable = false;
          const rebond = v0 < -1.5 ? -v0 * (sable ? 0.10 : i < 6 ? 0.42 : 0.28) : 0;
          vy = Math.max(rebond, Math.min(vy, 0.5));
          const jt = (sable ? 1.3 : 0.8) * Math.max(vy - v0, 0), vt = Math.hypot(vx, vz);
          if (vt <= jt) vx = vz = 0; else { const k = 1 - jt / vt; vx *= k; vz *= k; }
          touche++;
        }
        const v2 = vx * vx + vy * vy + vz * vz;
        if (v2 > 14400) { const k = 120 / Math.sqrt(v2); vx *= k; vy *= k; vz *= k; }           // garde-fou, jamais atteint en jeu
        if (v2 > vmax) vmax = v2;
        V[j] = vx; V[j + 1] = vy; V[j + 2] = vz; P[j] = Q[j]; P[j + 1] = Q[j + 1]; P[j + 2] = Q[j + 2];
        const mm = MQ_MASSE[i] / MQ_MTOT; cx += vx * mm; cy += vy * mm; cz += vz * mm; somme += vx + vy + vz + Q[j] + Q[j + 1] + Q[j + 2];
      }
      if (!Number.isFinite(somme)) { r.invalide = true; return; }
      mqCalme(r, dt, touche);
    }
    dt = dtTout;
    r.s = (P[2] + P[5]) * 0.5; r.d = (P[0] + P[3]) * 0.5; r.y = (P[1] + P[4]) * 0.5;       // le bassin
    r.vs = cz; r.vd = cx; r.vy = cy; r.sol = touche; r.ver++;
    // il ne bouge plus (ou presque : posé, le corps arrêté, un membre qui frémit encore sur un voisin) : il reste couché là
    r.calme = touche && (vmax < 0.16 || (touche > 1 && vmax < 1 && cx * cx + cy * cy + cz * cz < 0.05)) ? r.calme + dt : 0;
    if (r.calme > (vmax < 0.16 ? 0.5 : 0.8) || (r.t > 20 && touche)) { r.pose = true; V.fill(0); }
  }
  stepRagdolls(dt) {
    const R = this.ragdolls;
    if (!R.length || !(dt > 0)) return;
    const p = this.p, c = this.casse;
    let auto = null;
    if (c && !(this.crash && this.crash.playerDyn)) {
      auto = this._auto || (this._auto = {});
      auto.s = p.s; auto.d = p.d; auto.y = c.y || 0; auto.v = p.v; auto.cy = Math.cos(p.yaw); auto.sy = Math.sin(p.yaw);
    }
    for (let i = R.length - 1; i >= 0; i--) {
      const r = R[i];
      r.t += dt;
      if (!r.pose) {
        let voisins = null;
        for (const o of R) if (o !== r && o.P && Math.abs(o.s - r.s) < 2.4 && Math.abs(o.d - r.d) < 2.4 && Math.abs(o.y - r.y) < 2.4 && (voisins || (voisins = [])).push(o) >= 5) break;
        this.pasMannequin(r, dt, auto, voisins);
      }
      if (r.t > 45 || r.s < this.p.s - 160 || r.invalide) R.splice(i, 1);
    }
  }
  // <<< MANNEQUIN
  // <<< TERRAIN
  // >>> CASSE objets cassables : les boîtes (et l'ombre, et les personnes) ajoutées après objet(type, s, d) forment un seul objet, jusqu'au prochain objet()
  objet(type, s, d) { this._obj = type && this.casse ? this.casse.objet(type, s, d) : null; }
  // <<< CASSE
  curbH(s, side = -1) { return 0.16 * bordure(s, side); }
  // position dans l'espace du rendu
  toRender(s, d, out) {
    const a = this.road.at(s, this._a);
    out.x = a.x + Math.cos(a.th) * d - this.origin.x;
    out.z = a.z - Math.sin(a.th) * d - this.origin.z;
    out.th = a.th;
    return out;
  }

  needsBuild(time) {
    if (Math.abs(this.p.s - this.builtS) > 64) return 'tout';
    return time - this.builtT > 2.0 ? 'passants' : '';
  }

  buildPeople(time) {
    this.nPeople = 0;
    this.nCards = this.nCardsFixe;
    this.genPeople(time);
    this.builtT = time;
  }

  build(time) {
    const road = this.road, sP = this.p.s;
    const sStart = Math.floor((sP - 120) / this.STEP) * this.STEP;
    const sEnd = sStart + (this.ROWS - 1) * this.STEP;
    const o = road.at(sP, this._b);
    this.origin.x = o.x; this.origin.z = o.z;
    this.sStart = sStart; this.sEnd = sEnd;
    const ox = o.x, oz = o.z, a = this._a;
    const RK = RP.length, LK = LP.length;
    for (let r = 0; r < this.ROWS; r++) {
      const s = sStart + r * this.STEP;
      road.at(s, a);
      const cx = Math.cos(a.th), sn = Math.sin(a.th), bx = a.x - ox, bz = a.z - oz;
      let i = r * 2 * 6;
      for (const d of [-7.6, 7.6]) {
        this.roadV[i++] = bx + cx * d; this.roadV[i++] = 0; this.roadV[i++] = bz - sn * d;
        this.roadV[i++] = s; this.roadV[i++] = d; this.roadV[i++] = a.th;
      }
      for (const [arr, prof, K, side] of [[this.rightV, RP, RK, 1], [this.leftV, LP, LK, -1]]) {
        const ch = bordure(s, side);
        i = r * K * 6;
        for (let j = 0; j < K; j++) {
          const d = prof[j][0], y = prof[j][1];
          arr[i++] = bx + cx * d; arr[i++] = y < 0 ? -0.05 : y * (0.004 + 0.156 * ch); arr[i++] = bz - sn * d;
          arr[i++] = s; arr[i++] = d; arr[i++] = a.th;
        }
      }
    }
    // décor instancié
    this.nBoxes = 0; this.nPalms = 0; this.nPeople = 0; this.nCards = 0; this.animaux = [];      // animaux
    /* >>> CASSE */ if (this.casse) this.casse.debut(); /* <<< CASSE */
    this.genStreet();
    if (this.evt) { this.genVisarjan(jS(this.evt.j)); this.objet(); }      // la surprise
    /* >>> CASSE */ this.objet(); /* <<< CASSE */
    this.nCardsFixe = this.nCards;
    this.genPeople(time);
    this.builtS = sP; this.builtT = time;
  }

  addBox(s, d, y, sx, sy, sz, style, col, seed, p0 = 0, p1 = 0) {
    if (this.nBoxes >= MAXBOX || s < this.sStart - 40 || s > this.sEnd + 40) return;
    if (Math.abs(d) > 7.6 && Math.abs(d) < 11 && jctDist(s) < 6) return;      // CARREFOUR : bords de trottoir dégagés
    /* >>> CASSE objet déjà cassé : ses boîtes ne reviennent pas */ if (this._obj === 0) return; /* <<< CASSE */
    const a = this.road.at(s, this._a);
    const i = this.nBoxes++ * 16, B = this.boxes;
    B[i] = a.x + Math.cos(a.th) * d - this.origin.x; B[i + 1] = y; B[i + 2] = a.z - Math.sin(a.th) * d - this.origin.z; B[i + 3] = a.th;
    B[i + 4] = sx; B[i + 5] = sy; B[i + 6] = sz; B[i + 7] = style;
    B[i + 8] = col[0]; B[i + 9] = col[1]; B[i + 10] = col[2]; B[i + 11] = seed;
    B[i + 12] = s; B[i + 13] = d; B[i + 14] = p0; B[i + 15] = p1;
    /* >>> CASSE */ if (this._obj) this.casse.boite(this._obj, i, s, d); /* <<< CASSE */
  }
  addPalm(s, d, y, h, rot, leanX, leanZ, sc) {
    if (this.nPalms >= MAXPALM || s < this.sStart || s > this.sEnd) return;
    /* >>> CASSE palmier abattu : il ne revient pas */ if (this.casse && !this.casse.palmier(this.nPalms, s, d, y, h, rot, leanX, leanZ, sc)) return; /* <<< CASSE */
    const a = this.road.at(s, this._a);
    const i = this.nPalms++ * 8, P = this.palms;
    P[i] = a.x + Math.cos(a.th) * d - this.origin.x; P[i + 1] = y; P[i + 2] = a.z - Math.sin(a.th) * d - this.origin.z; P[i + 3] = h;
    P[i + 4] = rot; P[i + 5] = leanX; P[i + 6] = leanZ; P[i + 7] = sc;
  }
  // Un passant du décor, avec sa clé : ignoré s'il a été percuté ; noté dans la liste des proches s'il est près du joueur.
  addPieton(k, s, d, y, h, seed, vel) {
    if (this.pietonsPartis.has(k)) return;
    const proche = Math.abs(s - this.p.s - 30) < 110, n0 = this.nPeople;
    this.addPerson(s, d, y, h, seed, vel);
    if (proche && this.nPeople > n0) {
      // les clients assis (petite taille, immobiles) gardent leur silhouette : les personnages en volume n'ont pas de pose assise
      const plat = vel === 0 && h < 1.45;
      this.pietons.push({ k, s, d, y, h, seed, vel, t0: this._tGen, perso: Math.floor(seed * 977) % 8, plat });
      if (!plat) this.people[n0 * 8 + 7] = 1;            // sa silhouette s'efface près de la caméra : un personnage en volume la remplace
    }
  }
  addPerson(s, d, y, h, seed, vel) {
    // >>> CASSE les personnes posées par le décor (terrasses, abribus, bar, volley, jetées) sont gardées à part et rendues avec les passants : on peut les percuter
    if (!this._gp && this.casse) { this.casse.poser(this._obj, s, d, y, h, seed); return; }
    // <<< CASSE
    if (this.nPeople >= MAXPPL || s < this.sStart + 2 || s > this.sEnd - 2) return;
    const a = this.road.at(s, this._a);
    const x = a.x + Math.cos(a.th) * d - this.origin.x, z = a.z - Math.sin(a.th) * d - this.origin.z;
    let i = this.nPeople++ * 8;
    const P = this.people;
    P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = h; P[i + 4] = seed; P[i + 5] = vel; P[i + 6] = a.th; P[i + 7] = 0;
    this.addCard(x, y, z, Math.min(h / Math.tan(CFG.sunEl), 9.5), 0.50, 0.40, vel, a.th);
  }
  addCard(x, y, z, len, wid, alpha, vel, th) {
    if (this.nCards >= MAXCARD) return;
    /* >>> CASSE l'ombre d'un objet cassé part avec lui */ if (this._obj === 0) return; if (this._obj) this.casse.carte(this._obj, this.nCards * 8); /* <<< CASSE */
    const i = this.nCards++ * 8, C = this.cards;
    C[i] = x; C[i + 1] = y; C[i + 2] = z; C[i + 3] = len; C[i + 4] = wid; C[i + 5] = alpha; C[i + 6] = vel; C[i + 7] = th;
  }

  // YAVATMAL : le mobilier de la rue (cassable) : terre-plein, lampadaires, charrettes, motos garées, feux, guirlandes, bêtes.
  // La boucle est découpée en tronçons de 60 m, toujours les mêmes d'un tour à l'autre.
  genStreet() {
    const L = LOOP, T = 60, n = Math.ceil(L / T);
    for (let lap = Math.floor((this.sStart - 80) / L); lap <= Math.floor((this.sEnd + 40) / L); lap++) {
      for (let b = 0; b < n; b++) {
        const S0 = lap * L + b * T, len = Math.min(T, L - b * T);
        if (S0 + len < this.sStart - 40 || S0 > this.sEnd + 40) continue;
        this.genBlock(S0, len, mulberry32(b * 9973 + 17), b);
      }
    }
  }
  genBlock(S0, len, rng, b) {
    const S1 = S0 + len, nom = streetAt(S0 + len / 2)[2];
    const grande = /Highway|Dhamangaon|Shivtirth|Sanvidhan/.test(nom), maidan = /Maidan|Mor Marg/.test(nom);
    const GRIS = [0.30, 0.31, 0.32], NOIR = [0.025, 0.025, 0.027], FER = [0.08, 0.075, 0.07];
    // terre-plein : bordure noire et jaune, des lauriers en pots sur les grandes routes
    for (let s = S0; s < S1 - 1; s += 4) {
      if (jctDist(s + 2) < 17) continue;
      const k = Math.round(s / 4) & 1;
      this.addBox(s + 2, 0, 0, 3.96, 0.22, 0.46, 6, k ? [0.62, 0.43, 0.02] : [0.025, 0.025, 0.025], 0.4);
      if (grande && Math.round(s / 4) % 3 === 0) { this.addBox(s + 2, 0, 0.22, 0.34, 0.24, 0.34, 6, [0.35, 0.13, 0.07], 0.3); this.addBox(s + 2, 0, 0.46, 0.62, 0.58, 0.52, 7, [0.1, 0.2, 0.05], rng()); }
    }
    // lampadaires à deux bras sur le terre-plein
    for (let s = S0 + 9; s < S1; s += 30) {
      if (jctDist(s) < 17) continue;
      /* >>> CASSE */ this.objet('lampadaire', s, 0); /* <<< CASSE */
      this.addBox(s, 0, 0.2, 0.18, 7.6, 0.18, 6, GRIS, 0.3);
      for (const sg of [-1, 1]) {
        this.addBox(s, sg * 0.9, 7.72, 0.1, 0.1, 1.8, 6, GRIS, 0.3);
        this.addBox(s, sg * 1.75, 7.56, 0.36, 0.16, 0.6, 5, [1.0, 0.72, 0.38], 0.3);
      }
      /* >>> CASSE */ this.objet(); /* <<< CASSE */
    }
    for (const side of [-1, 1]) {
      // charrettes des vendeurs : chai, fruits, jus de canne, bhaji
      for (let i = 0; i < 3; i++) {
        const s = S0 + 6 + i * 19 + rng() * 9, r = rng();
        if (s > S1 - 2 || r > (maidan ? 0.62 : 0.38) || jctDist(s) < 15 || bordure(s, side) < 0.9 || libreJusqua(s, side) < 10.6) continue;
        const d = side * 9.9, y = 0.16, ac = AWN[Math.floor(rng() * AWN.length)], quoi = Math.floor(rng() * 3);
        /* >>> CASSE */ this.objet('kiosque', s, d); /* <<< CASSE */
        this.addBox(s, d, y + 0.45, 1.9, 0.42, 1.05, 6, [0.28, 0.16, 0.07], 0.5);
        for (const o of [-0.7, 0.7]) for (const q of [-0.5, 0.5]) this.addBox(s + o, d + q, y, 0.48, 0.48, 0.07, 6, NOIR, 0.3);
        if (quoi === 0) for (let k = 0; k < 15; k++) this.addBox(s - 0.74 + (k % 5) * 0.37, d - 0.3 + Math.floor(k / 5) * 0.3, y + 0.87, 0.28, 0.2 + 0.1 * rng(), 0.25, 6, [[0.85, 0.32, 0.02], [0.62, 0.5, 0.03], [0.5, 0.03, 0.02], [0.18, 0.36, 0.05]][Math.floor(k / 4) % 4], 0.4);
        else if (quoi === 1) { for (let k = 0; k < 9; k++) this.addBox(s - 0.85 + k * 0.09, d + side * 0.55, y + 0.2, 0.05, 1.9, 0.05, 6, [0.22, 0.30, 0.08], 0.4); this.addBox(s + 0.45, d, y + 0.87, 0.5, 0.62, 0.45, 6, [0.45, 0.05, 0.03], 0.4); }
        else { for (let k = 0; k < 3; k++) this.addBox(s - 0.5 + k * 0.5, d, y + 0.87, 0.36, 0.22, 0.36, 6, [0.45, 0.46, 0.48], 0.4); }
        for (const o of [-0.9, 0.9]) this.addBox(s + o, d, y + 0.87, 0.05, 1.35, 0.05, 6, FER, 0.2);
        this.addBox(s, d, y + 2.2, 2.3, 0.1, 1.5, 8, ac, 0.4);
        this.addBox(s, d, y + 1.98, 0.14, 0.14, 0.14, 5, [1.0, 0.75, 0.35], 0.3);
        /* >>> CASSE */ this.objet(); /* <<< CASSE */
        this.addPerson(s, d + side * 0.75, y, 1.62, rng(), 0);
        for (let k = 0; k < 2; k++) this.addPerson(s - 0.7 + k * 1.3, d - side * 0.9, y, 1.55 + rng() * 0.3, rng(), 0);
      }
      // rangées de motos et de scooters garés en bataille
      for (let i = 0; i < 2; i++) {
        const s0 = S0 + 3 + i * 29 + rng() * 14, nb = 2 + Math.floor(rng() * 5);
        if (rng() > 0.55) continue;
        for (let k = 0; k < nb; k++) {
          const s = s0 + k * 0.82;
          if (s > S1 || jctDist(s) < 15 || libreJusqua(s, side) < 10.4 || bordure(s, side) < 0.9) continue;
          const d = side * 8.75, y = 0.16, col = [[0.02, 0.02, 0.022], [0.35, 0.02, 0.015], [0.02, 0.05, 0.22], [0.02, 0.02, 0.022], [0.45, 0.46, 0.48], [0.6, 0.6, 0.57]][Math.floor(rng() * 6)];
          /* >>> CASSE */ this.objet('moto', s, d); /* <<< CASSE */
          for (const q of [-0.56, 0.56]) this.addBox(s, d + q, y, 0.11, 0.56, 0.50, 6, NOIR, 0.2);
          this.addBox(s, d, y + 0.30, 0.26, 0.38, 0.86, 6, col, 0.3);
          this.addBox(s, d + side * 0.16, y + 0.66, 0.24, 0.13, 0.74, 6, NOIR, 0.3);
          this.addBox(s, d - side * 0.44, y + 0.60, 0.22, 0.34, 0.22, 6, col, 0.3);
          this.addBox(s, d - side * 0.44, y + 0.96, 0.62, 0.05, 0.05, 6, FER, 0.2);
          for (const o of [-0.32, 0.32]) this.addBox(s + o, d - side * 0.46, y + 1.02, 0.09, 0.07, 0.03, 6, [0.35, 0.37, 0.4], 0.2);      // rétroviseurs
          this.addBox(s, d - side * 0.70, y + 0.52, 0.22, 0.12, 0.05, 6, [0.75, 0.74, 0.68], 0.2);      // plaque et feu, tournés vers la rue
          this.addBox(s, d - side * 0.68, y + 0.66, 0.12, 0.08, 0.05, 5, [0.35, 0.02, 0.01], 0.2);
          this.addBox(s + 0.17, d - side * 0.1, y + 0.22, 0.09, 0.10, 0.80, 6, [0.28, 0.28, 0.3], 0.2);      // pot d'échappement
          /* >>> CASSE */ this.objet(); /* <<< CASSE */
        }
      }
      // un banc, une boîte aux lettres rouge, un abri près de la gare routière
      if (side < 0 && b % 5 === 2) {
        const s = S0 + 33;
        if (jctDist(s) > 14 && libreJusqua(s, side) > 9.6) { /* >>> CASSE */ this.objet('boiteLettres', s, -8.4); /* <<< CASSE */ this.addBox(s, -8.4, 0.16, 0.5, 1.12, 0.5, 6, [0.42, 0.03, 0.02], 0.3); this.addBox(s, -8.4, 1.28, 0.6, 0.12, 0.6, 6, [0.42, 0.03, 0.02], 0.3); this.objet(); }
      }
      if (/Highway|Police|Mor Marg/.test(nom) && (b + (side > 0 ? 1 : 0)) % 4 === 1) {
        const s = S0 + 44, R = [0.42, 0.035, 0.025];
        if (jctDist(s) > 16 && libreJusqua(s, side) > 10.8) {
          /* >>> CASSE */ this.objet('abribus', s, side * 9.8); /* <<< CASSE */
          for (const o of [-1.9, 1.9]) this.addBox(s + o, side * 9.4, 0.16, 0.08, 2.4, 0.08, 6, FER, 0.2);
          this.addBox(s, side * 9.7, 2.56, 4.3, 0.1, 1.7, 6, R, 0.2);
          this.addBox(s, side * 10.4, 0.46, 4.0, 2.0, 0.05, 6, R, 0.2);
          this.addBox(s, side * 10.1, 0.16, 2.6, 0.45, 0.4, 6, [0.4, 0.4, 0.42], 0.3);
          /* >>> CASSE */ this.objet(); /* <<< CASSE */
          for (let i = 0; i < 4; i++) this.addPerson(s - 1.6 + i * 1.0 + rng() * 0.3, side * (9.6 + rng() * 0.4), 0.16, 1.55 + rng() * 0.25, rng(), 0);
        }
      }
      // (animaux errants retirés pour garder une cadence fluide sur téléphone)
    }
    // les guirlandes de la Durga Utsav, tendues au-dessus de la rue autour du maidan, et les fanions safran
    if (maidan) for (let s = S0 + 7; s < S1; s += 21) {
      if (jctDist(s) < 12) continue;
      /* >>> CASSE */ this.objet('guirlande', s, 0); /* <<< CASSE */
      for (let k = 0; k <= 24; k++) {
        const t = k / 24, d = -10.4 + t * 20.8, y = 6.9 - 1.1 * 4 * t * (1 - t);
        this.addBox(s, d, y, 0.1, 0.13, 0.1, 5, [[1.0, 0.25, 0.1], [1.0, 0.75, 0.12], [0.15, 0.9, 0.35], [0.95, 0.2, 0.6]][k % 4], 0.4);
        if (k % 2) this.addBox(s + 0.9, d, y - 0.1, 0.02, 0.3, 0.42, 6, k % 4 === 1 ? [0.85, 0.22, 0.01] : [0.75, 0.55, 0.02], 0.4);
      }
      /* >>> CASSE */ this.objet(); /* <<< CASSE */
    }
    // feux tricolores aux chowks signalisés
    for (let k = jNext(S0, 1); jS(k) < S1; k++) {
      if (!jSignal(k)) continue;
      const C = jS(k);
      for (const side of [-1, 1]) {
        const sp = C - 11 * side;
        /* >>> CASSE */ this.objet('feu', sp, 8.45 * side); /* <<< CASSE */
        this.addBox(sp, 8.45 * side, 0.16, 0.20, 5.9, 0.20, 6, [0.07, 0.075, 0.08], 0.2);
        this.addBox(sp, 4.85 * side, 5.75, 0.14, 0.14, 7.2, 6, [0.07, 0.075, 0.08], 0.2);
        for (const dd of [5.5, 1.9]) {
          this.addBox(sp, dd * side, 4.75, 0.30, 1.0, 0.34, 6, [0.035, 0.035, 0.035], 0.2);
          this.addBox(sp - 0.17 * side, dd * side, 4.82, 0.04, 0.20, 0.20, 5, [0.10, 1.0, 0.45], 0.2, 1);
        }
      }
      /* >>> CASSE */ this.objet(); /* <<< CASSE */
    }
  }
  vache(s, d, y, rng, f) { this.animal(9, s, d, y, rng, f); }
  // MUMBAI : les animaux des rues (vache zébu, chien errant, chèvre) : notés ici, dessinés tracés au rayon par main.js.
  // f : sens le long de la route ; ils sont couchés ou se promènent de quelques mètres autour de leur place.
  vache(s, d, y, rng, f) { this.animal(9, s, d, y, rng, f); }
  animal(esp, s, d, y, rng, f) {
    if (s < this.sStart - 20 || s > this.sEnd + 20) return;
    const pal = esp === 9 ? [[0.80, 0.78, 0.72], [0.62, 0.60, 0.56], [0.42, 0.28, 0.17], [0.86, 0.84, 0.78]]
      : esp === 7 ? [[0.55, 0.38, 0.20], [0.70, 0.52, 0.30], [0.08, 0.07, 0.06], [0.45, 0.30, 0.16]]
      : [[0.06, 0.055, 0.05], [0.55, 0.36, 0.20], [0.85, 0.82, 0.76]];
    const c1 = pal[Math.floor(rng() * pal.length)], c2 = rng() < 0.4 ? pal[Math.floor(rng() * pal.length)] : c1;
    this.animaux.push({ esp, s, d, y, f, couche: rng() < (esp === 7 ? 0.5 : 0.35) ? 1 : 0, c1, c2, ph: rng(), amp: 2 + rng() * 5 });
  }

  // YAVATMAL : la surprise. Un cortège de Navratri prend le carrefour : l'idole géante de Durga Mata sur un camion décoré de soucis et d'un portique,
  // danseurs, joueurs de dhol, drapeaux safran, nuages de gulal. Le feu passe au rouge pour le boulevard ; l'idole ne se casse pas.
  genVisarjan(S) {
    const gp0 = this._gp; this._gp = true;      // YAVATMAL : le camion de Durga Mata, son portique et son idole ne se cassent pas
    const rng = mulberry32(S | 0), f = 1;      // ds < 0 : vers -s, le côté d'où arrive la voiture ; l'idole lui fait face
    const PEAU = [0.80, 0.34, 0.14], ROUGE = [0.55, 0.03, 0.03], OR = [0.86, 0.60, 0.10], ROSE = [0.66, 0.03, 0.06], SOUCI = [0.98, 0.45, 0.02], BLANC = [0.90, 0.88, 0.82];
    const box = (ds, dd, y, sx, sy, sz, col, st = 6) => this.addBox(S + ds * f, dd, y, sx, sy, sz, st, col, 0.5);
    // le camion : cabine, plateau, jupe de tissu rose, guirlandes de soucis, roues
    const CAB = [0.78, 0.48, 0.08];
    box(-6.0, 0, 0.45, 1.2, 0.9, 2.2, CAB); box(-4.9, 0, 0.45, 1.6, 2.1, 2.4, CAB); box(-5.72, 0, 1.45, 0.06, 0.9, 2.1, [0.10, 0.14, 0.18], 11); box(-4.9, 0, 2.55, 1.7, 0.08, 2.5, [0.9, 0.9, 0.85]);
    for (const o of [-0.8, 0.8]) box(-6.62, o, 0.85, 0.05, 0.2, 0.3, [1.0, 0.95, 0.8], 5);
    box(0.6, 0, 0.55, 8.4, 0.75, 2.8, [0.35, 0.30, 0.26]); box(0.6, 0, 0.3, 8.6, 1.0, 2.9, ROSE);
    for (let i = 0; i < 12; i++) box(-3.4 + i * 0.75, 1.46, 0.9 + 0.25 * Math.sin(i), 0.32, 0.32, 0.12, SOUCI);
    for (let i = 0; i < 12; i++) box(-3.4 + i * 0.75, -1.46, 0.9 + 0.25 * Math.sin(i), 0.32, 0.32, 0.12, SOUCI);
    for (const a of [-4.6, -1.0, 3.6]) for (const o of [-1.3, 1.3]) box(a, o, 0, 0.9, 0.9, 0.3, [0.03, 0.03, 0.03]);
    // (l'idole elle-même est tracée au rayon : main.js, sh_car.js mapIdole)
    // le portique du pandal : deux montants et un fronton rouge et or au-dessus de la déesse, des guirlandes de soucis
    for (const o of [-3.0, 3.0]) box(2.6, o, 0, 0.14, 9.0, 0.14, OR);
    box(2.6, 0, 9.0, 0.16, 0.55, 6.5, ROUGE); box(2.6, 0, 9.6, 0.2, 0.14, 6.8, OR);
    for (let i = 0; i < 14; i++) box(2.5, -2.9 + i * 0.45, 8.65 - 0.3 * Math.sin(i * 0.5), 0.12, 0.42, 0.2, SOUCI);
    // les drapeaux safran, les guirlandes lumineuses, les nuages de gulal suspendus
    for (const [a, o] of [[-3.5, 1.5], [-3.5, -1.5], [4.4, 1.5], [4.4, -1.5]]) { box(a, o, 1.0, 0.08, 6.0, 0.08, [0.35, 0.25, 0.15]); box(a - 0.5, o, 6.0, 1.0, 0.7, 0.04, SOUCI); }
    // (le gulal n'est plus dessiné en 3D : seulement la lueur colorée à l'écran, voir ui.js)
    // la foule qui danse, les joueurs de dhol et de tasha devant le camion : intouchables (hors du registre des objets cassables)
    const gp = this._gp; this._gp = true;
    for (let i = 0; i < 70; i++) this.addPerson(S + (rng() - 0.5) * 34 + (rng() < 0.5 ? -9 : 9), (rng() - 0.5) * 14, 0, 1.45 + rng() * 0.42, rng(), 0);
    for (let i = 0; i < 8; i++) {
      const a = S - 9 - (i % 4) * 1.6, o = (i < 4 ? -1 : 1) * (2.2 + (i % 2));
      this.addPerson(a, o, 0, 1.65, 0.11 + i * 0.07, 0);
    }
    this._gp = gp0;
  }

  genPeople(time) {
    const G = LOOP;
    this.pietons.length = 0; this._tGen = time; this.tTrafic = 0;
    /* >>> CASSE */ this._gp = true; this._obj = null; /* <<< CASSE */
    const g0 = Math.floor(this.sStart / G), g1 = Math.floor(this.sEnd / G);
    for (let g = g0; g <= g1; g++) {
      const rng = mulberry32(331 + 7);
      // les passants des deux trottoirs
      for (let i = 0; i < 560; i++) {
        const u0 = rng() * G, cote = rng() < 0.5 ? -1 : 1, seed = rng(), h = 1.52 + rng() * 0.34;
        const sp = (0.8 + rng() * 0.6) * (rng() < 0.5 ? 1 : -1) * (rng() < 0.06 ? 2.4 : 1);
        const lat = rng();
        const s = g * G + (((u0 + sp * time) % G) + G) % G;
        if (s < this.sStart + 2 || s > this.sEnd - 2) continue;
        const room = Math.min(libreJusqua(s, cote), 10.7);
        if (room < 8.6) continue;
        const dd = cote * (8.2 + lat * (room - 8.5)), k = g * 8192 + i * 4;
        this.addPieton(k, s, dd, this.sol(s, dd), h, seed, sp);
        if (seed > 0.62 && room > 9.6) this.addPieton(k + 1, s + 0.25, dd - cote * 0.55, this.sol(s, dd - cote * 0.55), 1.5 + seed * 0.3, seed * 0.77 + 0.11, sp);
        if (seed > 0.9) this.addPieton(k + 2, s + 0.5, dd, this.sol(s, dd), 1.15 + seed * 0.2, seed * 0.53 + 0.2, sp);      // un enfant
      }
      // les parties de cricket et de football du maidan, les promeneurs
      this.joueurs.forEach((j, i) => {
        const s = g * G + j.s + (j.vel ? Math.sin(time * 0.35 + j.seed * 30) * 3 * j.vel : 0);
        if (s < this.sStart + 2 || s > this.sEnd - 2) return;
        this.addPieton(g * 8192 + 6000 + i, s, j.d, 0, j.h, j.seed, 0);
      });
    }
    // on traverse n'importe où, par petits groupes ; les voitures laissent passer
    for (let m = Math.ceil(this.sStart / 110); m * 110 <= this.sEnd; m++) {
      const sm = m * 110 + (hashN(m * 7) - 0.5) * 50;
      if (jctDist(sm) < 26 || hashN(m * 13) < 0.45) continue;
      const n = 1 + Math.floor(hashN(m * 3) * 3);
      for (let i = 0; i < n; i++) {
        const sens = hashN(m * 5) < 0.5 ? 1 : -1, sd = hashN(m * 17 + i), periode = 40 + hashN(m * 11) * 30;
        const u = ((time * 1.15 + sd * 2.5 + hashN(m) * periode) % periode) - 11, d0 = sens * u;
        if (Math.abs(u) > 9.5) continue;      // le reste du temps, ils attendent sur le trottoir
        const k = 950000 + m * 8 + i, n0 = this.pietons.length;
        this.addPieton(k, sm + i * 0.9, d0, 0, 1.52 + sd * 0.32, sd, 0);
        const e = this.pietons[this.pietons.length - 1];
        if (this.pietons.length > n0 && e.k === k) { e.lat = 1.15 * sens; e.d0 = d0; }
      }
    }
    // sur les passages zébrés, au feu rouge, dans les deux sens
    for (let j = jNext(this.sStart, 1); jS(j) <= this.sEnd; j++) {
      const f = this.feu(j);
      if (!jSignal(j) || !f || f.bd !== 0) continue;
      for (let i = 0; i < 8; i++) {
        const sens = i % 2 ? 1 : -1, cote = i % 4 < 2 ? 7.4 : -7.4, sd = hashN(j * 31 + i);
        const u = ((time * 1.25 + i * 2.7 + sd * 9) % 19) - 9.5, d0 = sens * u;
        const k = 900000 + j * 16 + i, n0 = this.pietons.length;
        this.addPieton(k, jS(j) + cote + (sd - 0.5) * 1.6, d0, 0, 1.55 + sd * 0.3, sd, 0);
        const e = this.pietons[this.pietons.length - 1];
        if (this.pietons.length > n0 && e.k === k) { e.lat = 1.25 * sens; e.d0 = d0; }
      }
    }
    /* >>> CASSE les personnes posées par le décor, à chaque reconstruction */ if (this.casse) this.casse.occupants(); this._gp = false; /* <<< CASSE */
  }

  // voitures garées le long du trottoir côté ville, toujours aux mêmes places
  parkedNear(out) {
    const p = this.p;
    out.length = 0;
    for (let k = Math.floor((p.s - 40) / 6.6); k <= Math.floor((p.s + 1460) / 6.6); k++) {
      if (hashN(k * 3.17 + 11) > 0.11) continue;
      const s = k * 6.6 + 3.3;
      // >>> CRASH voiture garée arrachée de sa place
      if (this.crash && this.crash.parkedGone.has(k)) continue;
      // <<< CRASH
      if (jctDist(s) < 24 || bordure(s, -1) < 0.9 || Math.abs(this.road.at(s, this._c).k) > 0.012) continue;
      out.push({ s, d: -6.45 + (hashN(k * 1.3) - 0.5) * 0.18, paint: Math.floor(hashN(k * 7.7) * CAR_PAINTS.length), shape: Math.floor(hashN(k * 5.1) * 4) });
    }
    return out;
  }

  // mode libre : la rue vit sa vie sans la voiture du joueur
  stepLibre(dt) { this.stepTraffic(dt); this.stepCross(dt); this.stepRagdolls(dt); }

  // --- voiture du joueur ---
  step(dt, input) {
    const p = this.p, a = this.road.at(p.s, this._a);
    // >>> CRASH voiture en perdition : c'est le module crash qui la déplace
    if (this.crash && this.crash.playerDyn) { this.stepTraffic(dt); this.stepCross(dt); this.stepRagdolls(dt); return; }
    // <<< CRASH
    const cruise = this.cruise || 12.5, useNos = !!(input.nos && p.nos > 1 && input.brake <= 0), vmax = useNos ? 74 : 52;
    p.nos = useNos ? Math.max(0, (p.nos ?? 100) - 28 * dt) : Math.min(100, (p.nos ?? 100) + 12 * dt);
    p.nosOn = useNos;
    let acc;
    if (input.brake > 0) acc = -30 * input.brake;
    else if (input.gas > 0 || useNos) acc = (17 + (useNos ? 20 : 0)) * (1 - Math.pow(p.v / vmax, 2.2)) * Math.max(input.gas, useNos ? 1 : 0);
    else acc = clamp((cruise - p.v) * 0.55, -3.5, 3.0);
    // YAVATMAL : aux coins de rue, la voiture lève le pied d'elle-même (en mode crash, au joueur de le faire)
    if (!(this.crash && this.crash.on) && !(input.brake > 0)) {
      let kk = Math.abs(a.k);
      for (const t of [0.35, 0.8, 1.3]) kk = Math.max(kk, Math.abs(this.road.at(p.s + p.v * t + 3, this._c).k) * (t > 1 ? 0.7 : 1));
      const vc = Math.sqrt(7.5 / Math.max(kk, 1e-4));
      if (p.v > vc) acc = Math.min(acc, clamp((vc - p.v) * 1.8, -11, 0));
    }
    const v0 = p.v;
    p.v = Math.max(0, p.v + acc * dt);
    // >>> CRASH
    const vLibre = p.v;
    // <<< CRASH
    // circulation : on suit la voiture de devant au lieu de la percuter, et on ne se rabat pas sur une voiture
    let bloqueG = -6.5, bloqueD = 6.5, suit = false, sLimite = 1e12, vLimite = 0;      // MUMBAI : on peut passer de l'autre côté du terre-plein
    for (const c of this.traffic) {
      if (c.dir < 0) continue;
      const ds = c.s - p.s, dd = c.d - p.d;
      if (Math.abs(dd) < 1.92 && ds > 0 && ds < 70) {
        const gap = ds - 4.95 - allonge(c);
        const vmaxF = Math.max(0, c.cur + Math.max(gap, 0) * 0.85 - (gap < 0.3 ? 3 : 0));
        if (p.v > vmaxF) { p.v = Math.max(vmaxF, p.v - 34 * dt); suit = true; }
        if (c.s - 4.96 - allonge(c) < sLimite) { sLimite = c.s - 4.96 - allonge(c); vLimite = c.cur; }
      }
      const marge = 5.4 + Math.max(0, p.v - c.cur) * 0.42;
      if (ds > -5.4 && ds < marge && Math.abs(dd) > 1.2) { if (dd > 0) bloqueD = Math.min(bloqueD, c.d - 2.02); else bloqueG = Math.max(bloqueG, c.d + 2.02); }
    }
    if (bloqueG > bloqueD) { bloqueG = Math.min(bloqueG, p.d); bloqueD = Math.max(bloqueD, p.d); }
    // >>> CRASH en mode crash, plus d'assistance : on peut percuter, et franchir la ligne jaune
    if (this.crash && this.crash.on) { p.v = vLibre; bloqueG = -6.5; bloqueD = 6.5; suit = false; sLimite = 1e12; }
    // <<< CRASH
    // >>> CASSE en mode crash on roule partout (trottoir, promenade, plage, jetées) : plus de couloir, les murs et le terrain sont l'affaire de casse.js
    const libre = this.casse && this.casse.libre;
    if (libre) { bloqueG = -1e6; bloqueD = 1e6; }
    // <<< CASSE
    this.franchirTerrePlein(p);
    p.acc += (acc - p.acc) * (1 - Math.exp(-dt * 6));
    const ralentit = (p.v - v0) / dt < -3.0;
    p.brake += ((input.brake > 0 || ralentit ? 1 : 0) - p.brake) * (1 - Math.exp(-dt * 14));
    p.steer += (input.steer - p.steer) * (1 - Math.exp(-dt * 7));
    // >>> AGILITÉ en mode crash, la voiture change de file bien plus vite (on se sentait « bloqué dans certaines lignes »)
    const vif = this.crash && this.crash.on;
    const latMax = vif ? Math.min(9.0, 1.6 + p.v * 0.22) : Math.min(5.2, 1.2 + p.v * 0.16);
    // <<< AGILITÉ
    const yawMax = Math.asin(Math.min(0.30, latMax / Math.max(p.v, 3)));
    let yawT = p.steer * yawMax * Math.min(1, p.v / 3);
    // >>> CASSE volant tenu hors de la chaussée (ou à un carrefour) : la voiture braque bien plus, pour aller vers la mer ou s'engager sur une jetée
    if (libre) yawT = this.casse.lacet(yawT, yawMax, dt);
    // <<< CASSE
    const lo = bloqueG, hi = bloqueD, marge = 1.4;
    if (yawT > 0) yawT *= clamp((hi - p.d) / marge, 0, 1);
    if (yawT < 0) yawT *= clamp((p.d - lo) / marge, 0, 1);
    const yaw0 = p.yaw;
    p.yaw += (yawT - p.yaw) * (1 - Math.exp(-dt * (vif ? 5.6 : 3.4)));
    const yr = (p.yaw - yaw0) / dt;
    p.d = clamp(p.d + p.v * Math.sin(p.yaw) * dt, Math.min(lo, p.d), Math.max(hi, p.d));
    p.derive = 0;      // YAVATMAL : des coins de rue, pas de grande courbe : la voiture ne dérive pas vers l'extérieur
    p.s += p.v * Math.cos(p.yaw) * dt / Math.max(0.5, 1 - a.k * p.d);
    if (p.s > sLimite && p.s - sLimite < 3.0) { p.s = Math.max(sLimite, p.s - p.v * dt); p.v = Math.min(p.v, vLimite); }
    p.scrape = 0;
    const alat = p.v * yr + p.v * p.v * a.k;
    p.alat += (alat - p.alat) * (1 - Math.exp(-dt * 7));
    p.roll += (clamp(p.alat * 0.0055, -0.05, 0.05) - p.roll) * (1 - Math.exp(-dt * 6));
    p.pitch += (clamp(-p.acc * 0.0026, -0.042, 0.05) - p.pitch) * (1 - Math.exp(-dt * 6));
    p.wheel += p.v / 0.335 * dt;
    this.stepTraffic(dt);
    this.stepCross(dt);
    this.stepRagdolls(dt);
  }

  // >>> CARREFOUR
  // MUMBAI : passer sur le terre-plein central : un choc sec, la voiture rebondit, perd un peu de vitesse, une petite bosse en mode crash
  franchirTerrePlein(p) {
    const cote = p.d > 0 ? 1 : -1;
    if (this._cotePP && cote !== this._cotePP && jctDist(p.s) > 14 && p.v > 1.5) {
      p.v *= 0.85;
      p.pitch = (p.pitch || 0) - 0.06; p.roll = (p.roll || 0) + 0.05 * cote;
      if (this.casse) this.casse.secousse = Math.max(this.casse.secousse || 0, Math.min(0.12, 0.03 + p.v * 0.002));
      if (this.son) this.son.play(p.v > 18 ? 'choc_moyen_1' : 'choc_leger_1', { gain: 0.6 });
      const cr = this.crash;
      if (cr && cr.on && cr.pb && cr.dent) cr.dent(cr.pb, 0, -0.3, 1.9, Math.min(0.05, 0.01 + p.v * 0.0008), 0.5);
    }
    this._cotePP = cote;
  }
  // État des feux du carrefour j : bd pour le boulevard, tr pour la rue transversale (0 rouge, 1 orange, 2 vert).
  // Hors mode crash, le joueur a l'onde verte : le boulevard passe au vert à son approche et la traversée attend.
  feu(j) {
    if (this.evt && this.evt.j === j) return FEU_VISARJAN;
    if (!jSignal(j)) return FEU_VERT;
    const p = this.p, S = jS(j), libre = this.crash && this.crash.on;
    if (!libre && p.s > S - Math.max(130, p.v * 7) && p.s < S + 16) return FEU_VERT;
    const x = ((this.tFeu + j * 7.3) % 26 + 26) % 26;
    this._feu.bd = x < 12 ? 2 : x < 14.2 ? 1 : 0;
    this._feu.tr = x >= 15.4 && x < 22.6 ? 2 : (x >= 22.6 && x < 24.8 ? 1 : 0);
    return this._feu;
  }
  // l'horloge des feux (personne ne traverse en voiture sur cette boucle)
  stepCross(dt) { this.tFeu += dt; }
  // <<< CARREFOUR

  // Circulation : des voitures dans nos deux files, plus lentes, qu'on rattrape et qu'on double ; celles d'en face.
  // Elles naissent au fond, hors de vue, gardent leurs distances, et ne sortent qu'une fois loin derrière.
  stepTraffic(dt) {
    this.tTrafic = (this.tTrafic || 0) + dt;      // MUMBAI : temps écoulé depuis la dernière mise à jour des passants
    const p = this.p, T = this.traffic, rng = this.trng, FAR = 1440;
    let maxSame = p.s + 25, maxOn = p.s + 10;
    for (const c of T) { if (c.dir > 0) { if (c.s > maxSame) maxSame = c.s; } else if (c.s > maxOn) maxOn = c.s; }
    // >>> TRAFIC en mode crash : circulation deux fois plus dense et nettement plus rapide, pour de gros carambolages
    const dense = this.crash && this.crash.on;
    // <<< TRAFIC
    for (let g = 0; g < 90 && maxSame < p.s + FAR; g++) {
      maxSame += dense ? 16 + rng() * 32 : 26 + rng() * 54;
      const lane = rng() < 0.5 ? 0 : 1;
      const v = dense ? (lane === 0 ? 14 + rng() * 6 : 11 + rng() * 5) : (lane === 0 ? 8.5 + rng() * 3 : 6.5 + rng() * 3);
      T.push({ s: maxSame, d: lane === 0 ? 1.95 : 5.45, lane, v, cur: v, dir: 1, paint: Math.floor(rng() * CAR_PAINTS.length), shape: Math.floor(rng() * 4), wheel: 0 });
    }
    for (let g = 0; g < 90 && maxOn < p.s + FAR; g++) {
      maxOn += dense ? 16 + rng() * 30 : 22 + rng() * 48;
      const v = dense ? 12 + rng() * 7 : 8 + rng() * 5;
      T.push({ s: maxOn, d: -1.95, lane: -1, v, cur: v, dir: -1, paint: Math.floor(rng() * CAR_PAINTS.length), shape: Math.floor(rng() * 4), wheel: 0 });
    }
    for (const c of T) {
      // >>> CRASH une épave ne conduit plus
      if (c.body) continue;
      // <<< CRASH
      if (genre(c) === 'bail') c.v = Math.min(c.v, 3.4);      // le char à bœufs avance au pas des bœufs
      if (genre(c) === 'tracteur') c.v = Math.min(c.v, 6.0);
      let lead = 1e9, vLead = c.v;
      // MUMBAI : on freine pour les piétons qui traversent devant
      for (const e of this.pietons) {
        if (!e.lat) continue;
        const dl = e.d0 + e.lat * (this._tGen + (this.tTrafic || 0) - e.t0), g = (e.s - c.s) * c.dir;
        if (g > 0 && g < 45 && Math.abs(dl - c.d) < 2.2 && g - 4 < lead) { lead = Math.max(0.5, g - 4); vLead = 0; }
      }
      // mode libre : on freine pour le héros, sa moto ou sa voiture sur la chaussée
      if (this.obstacles) for (const o of this.obstacles) {
        const g = (o.s - c.s) * c.dir;
        if (g > 0 && g < 40 && Math.abs(o.d - c.d) < (o.lat || 1.8) && g - o.marge < lead) { lead = Math.max(0.3, g - o.marge); vLead = 0; }
      }
      for (const o of T) {
        if (o === c || o.lane !== c.lane) continue;
        const gap = (o.s - c.s) * c.dir - allonge(o) - allonge(c);
        if ((o.s - c.s) * c.dir > 0 && gap < lead) { lead = Math.max(0.1, gap); vLead = o.cur; }
      }
      if (c.dir > 0) {
        const gap = p.s - c.s - allonge(c);
        if (p.s > c.s && gap < lead && Math.abs(p.d - c.d) < 1.92) { lead = Math.max(0.1, gap); vLead = p.v; }
      }
      // >>> CARREFOUR feu orange ou rouge : arrêt à la ligne (un feu orange trop proche se franchit)
      {
        const j = jNext(c.s + 9.5 * c.dir, c.dir);
        const g = (jS(j) - 9.5 * c.dir - c.s) * c.dir, e = this.feu(j).bd;
        if (g > 0 && g < 90 && (e === 0 || (e === 1 && g > c.cur * 1.1)) && g + 9.5 < lead) { lead = g + 9.5; vLead = 0; }
      }
      // <<< CARREFOUR
      // >>> CRASH les conducteurs freinent devant une épave ou une voiture à contresens
      const cur0 = c.cur, cb = this.crash && this.crash.on ? this.crash.leadFor(c, lead) : null;
      if (cb) { lead = cb.gap; vLead = cb.v; }
      // <<< CRASH
      const kv = Math.max(Math.abs(this.road.at(c.s, this._c).k), Math.abs(this.road.at(c.s + 10 * c.dir, this._c).k));
      const vCoin = Math.sqrt(5.5 / Math.max(kv, 1e-4));      // on ralentit dans les coins
      const target = Math.min(vCoin, lead < 60 ? Math.min(c.v, Math.max(0, vLead + (lead - 9.5) * 0.6)) : c.v);
      c.cur += (target - c.cur) * (1 - Math.exp(-dt * 1.6));
      // >>> CRASH freinage d'urgence, limité par l'adhérence
      // >>> CARAMBOLAGE chacun freine comme il peut (cb.dec, en m/s²) : celui qui a vu trop tard ne s'arrête pas à temps
      if (cb) c.cur = Math.max(Math.min(c.cur, Math.max(0, cb.v + (cb.gap - 7.5) * 1.1)), cur0 - (cb.dec || 8.5) * dt, 0);
      // <<< CARAMBOLAGE
      // <<< CRASH
      c.s += c.cur * c.dir * dt;
      // >>> CRASH en mode crash, plus de garde-fou : les voitures peuvent se toucher
      const sansChoc = !(this.crash && this.crash.on);
      // <<< CRASH
      if (sansChoc && lead < 5.25 && lead > 0) { c.s -= (5.25 - lead) * c.dir * Math.min(1, dt * 20); c.cur = Math.min(c.cur, vLead); }
      if (sansChoc && c.dir > 0 && Math.abs(p.d - c.d) < 1.92 && c.s < p.s && p.s - c.s < 4.96) { c.s = p.s - 4.96; c.cur = Math.min(c.cur, p.v); }
      c.wheel += c.cur / 0.335 * dt;
    }
    for (let i = T.length - 1; i >= 0; i--) {
      const c = T[i];
      if (c.s < p.s - (c.dir > 0 ? 150 : 60) || c.s > p.s + FAR + 300) T.splice(i, 1);
    }
  }
}
