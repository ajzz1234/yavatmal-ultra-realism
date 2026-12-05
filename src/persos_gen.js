// MUMBAI : des passants en volume fabriqués par le code, dans le format exact des personnages d'origine (persos/<nom>.bin) :
// seize poses de marche cuites sommet par sommet, une pose debout, le squelette de seize articulations du pantin, les os et poids
// de chaque sommet, une texture. Aucun fichier, aucune licence : ils remplacent les personnages scannés quand ceux-ci sont absents.
// Habits indiens : kurta-pyjama, sari et son pallu, salwar kameez et dupatta, chemise de bureau, t-shirt et jean, lungi, dabbawala.
// Repère : hauteur 1 (le jeu multiplie par la taille du passant), y vers le haut, z vers l'avant, x vers la droite.

// squelette au repos : les mêmes articulations que le pantin par défaut du jeu (world.js, MQ_DEFAUT)
// 0 hanche G, 1 hanche D, 2 taille, 3 épaule G, 4 épaule D, 5 tête, 6 coude G, 7 main G, 8 coude D, 9 main D,
// 10 genou G, 11 cheville G, 12 genou D, 13 cheville D, 14 orteils G, 15 orteils D
const J0 = [-0.052, 0.520, 0, 0.052, 0.520, 0, 0, 0.602, -0.008, -0.085, 0.762, -0.038, 0.085, 0.762, -0.038, 0, 0.946, -0.028,
  -0.112, 0.638, -0.025, -0.124, 0.485, 0.028, 0.112, 0.638, -0.025, 0.124, 0.485, 0.028,
  -0.062, 0.280, 0.004, -0.070, 0.058, -0.010, 0.062, 0.280, 0.004, 0.070, 0.058, -0.010, -0.100, 0.006, 0.062, 0.100, 0.006, 0.062];
const R0 = [0.05, 0.05, 0.068, 0.043, 0.043, 0.055, 0.024, 0.016, 0.024, 0.016, 0.03, 0.034, 0.03, 0.034, 0.018, 0.018, 0.06, 0.07];
const J = (i) => [J0[i * 3], J0[i * 3 + 1], J0[i * 3 + 2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const rotX = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };
// os : 0 bassin, 1-2 colonne, 3 poitrine, 4 cou, 5 tête, 6 bras G, 7 avant-bras G, 8 bras D, 9 avant-bras D,
// 10 cuisse G, 11 tibia G, 12 pied G, 13 cuisse D, 14 tibia D, 15 pied D

// ---------- texture : une grille de 8 × 8 cases de 32 px, une par tissu ----------
const CASES = {};
function texture(style) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const x = cv.getContext('2d');
  let n = 0;
  const kase = (nom, dessin) => {
    const cx = (n % 8) * 32, cy = Math.floor(n / 8) * 32;
    CASES[nom] = n++;
    x.save(); x.beginPath(); x.rect(cx, cy, 32, 32); x.clip(); x.translate(cx, cy); dessin(x); x.restore();
  };
  const uni = (c, grain = 10) => (g) => { g.fillStyle = c; g.fillRect(0, 0, 32, 32); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * grain / 255})`; g.fillRect(Math.random() * 32, Math.random() * 32, 1, 1); } };
  const S = style;
  kase('peau', uni(S.peau, 14));
  kase('cheveux', uni('#120d0a', 30));
  kase('blanc', uni('#efece4', 18));
  // l'imprimé à fleurs : des fleurs étroites en quinconce (le tour du buste étire la case en largeur)
  const fleuri = (g) => {
    uni(S.haut, 16)(g);
    for (let l = 0; l < 4; l++) for (let k = 0; k < 6; k++) {
      const x = 2.6 + k * 5.3 + (l % 2) * 2.2, y = 3.5 + l * 7.4 + (k % 3) * 0.9;
      g.fillStyle = S.imprime[(k + l * 2) % S.imprime.length];
      for (let p = 0; p < 5; p++) { const t = p * 1.2566 - 1.5708; g.beginPath(); g.ellipse(x + Math.cos(t) * 0.9, y + Math.sin(t) * 1.6, 0.65, 1.15, 0, 0, 6.29); g.fill(); }
      g.fillStyle = S.haut; g.fillRect(x - 0.35, y - 0.6, 0.7, 1.2);
    }
  };
  kase('haut', S.imprime ? fleuri : uni(S.haut, 16));
  kase('bas', S.denim ? (g) => { uni(S.bas, 30)(g); g.strokeStyle = 'rgba(255,255,255,0.08)'; for (let i = -32; i < 32; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 32); g.stroke(); } } : uni(S.bas, 14));
  // le sari : uni, semé de petits motifs, une large bordure dorée en bas (le côté de l'ourlet)
  kase('sari', (g) => {
    g.fillStyle = S.sari || S.haut; g.fillRect(0, 0, 32, 32);
    g.fillStyle = 'rgba(255,215,120,0.55)'; for (let i = 0; i < 18; i++) g.fillRect((i * 7) % 30, (i * 11) % 22, 2, 2);
    g.fillStyle = S.bordure || '#d9a72c'; g.fillRect(0, 24, 32, 8); g.fillStyle = 'rgba(120,20,10,0.6)'; g.fillRect(0, 26, 32, 1); g.fillRect(0, 29, 32, 1);
  });
  // le lungi : à carreaux
  kase('carreaux', (g) => { g.fillStyle = S.bas; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 32; i += 8) { g.fillRect(i, 0, 2, 32); g.fillRect(0, i, 32, 2); } });
  kase('chaussure', uni(S.chaussure || '#2a1a10', 20));
  kase('rouge', uni('#b0101a', 4));
  return cv;
}
function uvCase(nom, u, v) {
  const n = CASES[nom] || 0, cx = (n % 8) * 32, cy = Math.floor(n / 8) * 32;
  return [(cx + 2 + u * 28) / 256, (cy + 2 + v * 28) / 256];
}

// ---------- géométrie : tubes elliptiques, ellipsoïdes, jupes, bandes de tissu ----------
class Corps {
  constructor() { this.P = []; this.N = []; this.UV = []; this.B = []; this.I = []; }
  v(p, n, uv, b) { this.P.push(p); this.N.push(n); this.UV.push(uv); this.B.push(b); return this.P.length - 1; }
  // tube de a à b, rayons (rx, rz) à chaque bout, os ; u autour, v le long
  tube(a, b, ra, rb, os, tissu, seg = 12, anneaux = 5, ferme = true) {
    const base = this.P.length, d = sub(b, a), l = Math.hypot(...d);
    for (let r = 0; r <= anneaux; r++) {
      const t = r / anneaux, c = add(a, d.map(x => x * t)), rx = ra[0] + (rb[0] - ra[0]) * t, rz = ra[1] + (rb[1] - ra[1]) * t;
      for (let k = 0; k <= seg; k++) {
        const an = k / seg * Math.PI * 2, cx = Math.cos(an), sz = Math.sin(an);
        const off = Math.abs(d[1]) > 0.5 * l ? [cx * rx, 0, sz * rz] : [cx * rx, sz * rz, 0];
        const n = Math.abs(d[1]) > 0.5 * l ? [cx / rx, 0, sz / rz] : [cx / rx, sz / rz, 0], nl = Math.hypot(...n);
        this.v(add(c, off), n.map(x => x / nl), uvCase(tissu, k / seg, t), os);
      }
    }
    for (let r = 0; r < anneaux; r++) for (let k = 0; k < seg; k++) {
      const i0 = base + r * (seg + 1) + k, i1 = i0 + 1, i2 = i0 + seg + 1, i3 = i2 + 1;
      this.I.push(i0, i2, i1, i1, i2, i3);
    }
    if (ferme) for (const [cen, r0, sg] of [[a, base, -1], [b, base + anneaux * (seg + 1), 1]]) {
      const ci = this.v(cen, d.map(x => x / l * sg), uvCase(tissu, 0.5, 0.5), os);
      for (let k = 0; k < seg; k++) this.I.push(ci, r0 + k + (sg > 0 ? 0 : 1), r0 + k + (sg > 0 ? 1 : 0));
    }
  }
  ellipsoide(c, r, os, tissu, seg = 14, anneaux = 9) {
    const base = this.P.length;
    for (let j = 0; j <= anneaux; j++) {
      const th = j / anneaux * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let k = 0; k <= seg; k++) {
        const ph = k / seg * Math.PI * 2, n = [st * Math.cos(ph), ct, st * Math.sin(ph)];
        const nn = [n[0] / r[0], n[1] / r[1], n[2] / r[2]], l = Math.hypot(...nn);
        this.v([c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], nn.map(x => x / l), uvCase(tissu, k / seg, j / anneaux), os);
      }
    }
    for (let j = 0; j < anneaux; j++) for (let k = 0; k < seg; k++) {
      const i0 = base + j * (seg + 1) + k, i1 = i0 + 1, i2 = i0 + seg + 1, i3 = i2 + 1;
      this.I.push(i0, i1, i2, i1, i3, i2);
    }
  }
  // jupe verticale (sari, kurta, kameez, lungi) : de la taille (y0, rayon r0) à l'ourlet (y1, rayon r1), portée par le bassin
  jupe(y0, y1, r0, r1, tissu, z = 0.0) { this.tube([0, y0, z - 0.008], [0, y1, z], [r0, r0 * 0.78], [r1, r1 * 0.82], 0, tissu, 14, 6, false); }
  // bande de tissu plate entre deux points (pallu, dupatta), d'une largeur donnée, portée par un os
  bande(a, b, larg, os, tissu, normale) {
    const d = sub(b, a), l = Math.hypot(...d), w = [normale[1] * d[2] - normale[2] * d[1], normale[2] * d[0] - normale[0] * d[2], normale[0] * d[1] - normale[1] * d[0]];
    const wl = Math.hypot(...w) || 1, e = w.map(x => x / wl * larg / 2), base = this.P.length;
    for (let r = 0; r <= 4; r++) {
      const t = r / 4, c = add(a, d.map(x => x * t));
      this.v(add(c, e), normale, uvCase(tissu, 0, t), os); this.v(sub(c, e), normale, uvCase(tissu, 1, t), os);
    }
    for (let r = 0; r < 4; r++) { const i = base + r * 2; this.I.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
    void l;
  }
}

// ---------- les huit tenues ----------
const STYLES = [
  { nom: 'kurta', peau: '#8a5a3c', haut: '#f0ede4', bas: '#e8e4da', kurta: 0.30, cheveux: 'court' },
  { nom: 'sari', peau: '#9a6644', haut: '#c2185b', sari: '#c2185b', bordure: '#e0b03a', bas: '#c2185b', sariJupe: true, cheveux: 'chignon', bindi: true, ampl: 0.30, femme: true },
  { nom: 'salwar', peau: '#8c5c3e', haut: '#0f8b8d', bas: '#f2e6c8', kurta: 0.33, salwar: true, dupatta: '#f6c344', cheveux: 'natte', bindi: true, femme: true },
  { nom: 'bureau', peau: '#7a4e34', haut: '#a8c6e8', bas: '#3a3c44', cheveux: 'court' },
  { nom: 'jeune', peau: '#6e452e', haut: '#d23c2c', bas: '#3b5b8c', denim: true, cheveux: 'court' },
  { nom: 'lungi', peau: '#5e3a26', haut: '#f2efe8', bas: '#2f5fa8', lungi: true, cheveux: 'court', ampl: 0.34 },
  { nom: 'sari2', peau: '#7e5236', haut: '#2e7d32', sari: '#2e7d32', bordure: '#f0c040', bas: '#2e7d32', sariJupe: true, cheveux: 'chignon', voile: true, ampl: 0.30, femme: true },
  { nom: 'dabbawala', peau: '#6a4430', haut: '#f4f2ec', bas: '#f0ede6', kurta: 0.36, cheveux: 'court', topi: true },
];

function corpsDe(S) {
  const C = new Corps();
  const peau = 'peau';
  const pied = S.sariJupe || S.lungi ? 'peau' : 'chaussure';
  // jambes : cuisse, tibia, pied (le pantalon les habille, la peau dépasse sous le sari et le lungi)
  for (const c of [0, 1]) {
    const hip = J(c), kn = J(10 + c * 2), an = J(11 + c * 2), to = J(14 + c);
    const lourd = S.salwar ? 1.35 : 1;
    const jambe = S.sariJupe || S.lungi ? peau : 'bas';
    C.tube(hip, kn, [0.046 * lourd, 0.048 * lourd], [0.034 * lourd, 0.036 * lourd], 10 + c * 3, jambe, 12, 5);
    C.tube(kn, an, [0.032 * lourd, 0.034 * lourd], [0.022 * (S.salwar ? 1.1 : 1), 0.023], 11 + c * 3, jambe, 12, 5);
    // genou et hanche arrondis : les membres se fondent au lieu de se croiser en tubes
    C.ellipsoide(kn, [0.036 * lourd, 0.034, 0.038 * lourd], 10 + c * 3, jambe, 10, 6);
    C.ellipsoide(add(hip, [0, 0.01, 0]), [0.050 * lourd * (S.femme ? 1.12 : 1), 0.055, 0.052 * lourd], 0, jambe, 10, 6);
    C.ellipsoide([(an[0] + to[0]) / 2, 0.022, (an[2] + to[2]) / 2 + 0.008], [0.026, 0.022, 0.058], 12 + c * 3, pied, 8, 5);
  }
  // le tronc : bassin, ventre, poitrine, cou, tête
  const hanche = S.femme ? 1.1 : 1;
  C.tube([0, 0.50, -0.006], [0, 0.61, -0.008], [0.088 * hanche, 0.066], [0.082, 0.060], 0, S.sariJupe ? 'sari' : (S.lungi ? 'carreaux' : 'bas'), 10, 2);
  C.tube([0, 0.60, -0.010], [0, 0.70, -0.022], [0.085, 0.060], [0.098, 0.066], 2, S.sariJupe ? peau : 'haut', 10, 2);      // le ventre nu sous le corsage du sari
  C.tube([0, 0.70, -0.022], [0, 0.785, -0.034], [0.100, 0.068], [0.108, 0.064], 3, 'haut', 10, 2);
  C.ellipsoide([0, 0.785, -0.034], [0.108, 0.028, 0.062], 3, 'haut', 14, 6);
  C.ellipsoide([0, 0.73, -0.012], [0.094, 0.06, 0.07], 3, 'haut');      // le galbe de la poitrine
  for (const sg of [-1, 1]) C.ellipsoide([0.092 * sg, 0.768, -0.036], [0.038, 0.036, 0.042], 3 + (sg > 0 ? 1 : 0) * 0, 'haut', 10, 6);      // les épaules arrondies
  C.tube([0, 0.80, -0.030], [0, 0.87, -0.026], [0.026, 0.026], [0.024, 0.024], 4, peau, 8, 1);
  C.ellipsoide([0, 0.935, -0.020], [0.056, 0.068, 0.062], 5, peau, 12, 8);
  C.ellipsoide([0, 0.925, 0.036], [0.012, 0.018, 0.012], 5, peau, 6, 4);      // le nez
  for (const sg of [-1, 1]) {
    C.ellipsoide([0.020 * sg, 0.944, 0.035], [0.009, 0.006, 0.004], 5, 'cheveux', 6, 4);      // les yeux
    C.ellipsoide([0.021 * sg, 0.956, 0.036], [0.012, 0.0025, 0.004], 5, 'cheveux', 6, 3);    // les sourcils
    C.ellipsoide([0.056 * sg, 0.935, -0.020], [0.007, 0.014, 0.010], 5, peau, 6, 4);         // les oreilles
  }
  C.ellipsoide([0, 0.902, 0.034], [0.016, 0.004, 0.006], 5, 'rouge', 6, 3);      // la bouche
  // cheveux
  if (S.cheveux === 'court') { C.ellipsoide([0, 0.964, -0.032], [0.061, 0.050, 0.063], 5, 'cheveux'); C.ellipsoide([0, 0.950, -0.060], [0.056, 0.040, 0.030], 5, 'cheveux', 10, 6); }
  else {
    C.ellipsoide([0, 0.958, -0.032], [0.061, 0.056, 0.064], 5, 'cheveux', 10, 6);
    if (S.cheveux === 'chignon') C.ellipsoide([0, 0.930, -0.092], [0.034, 0.030, 0.026], 5, 'cheveux', 8, 5);
    else C.tube([0, 0.92, -0.085], [0, 0.60, -0.075], [0.018, 0.016], [0.010, 0.010], 3, 'cheveux', 6, 4);
  }
  if (S.bindi) C.ellipsoide([0, 0.968, 0.040], [0.006, 0.006, 0.003], 5, 'rouge', 5, 3);
  if (S.topi) C.ellipsoide([0, 0.995, -0.025], [0.052, 0.022, 0.066], 5, 'blanc', 10, 5);
  // bras
  for (const c of [0, 1]) {
    const sh = J(3 + c), el = J(6 + c * 2), ha = J(7 + c * 2), manche = S.femme && !S.salwar ? 0.5 : 1;
    const bras = S.lungi ? peau : 'haut';
    // manche jusqu'au coude (ou courte sous le sari), puis la peau
    const mid = add(sh, sub(el, sh).map(x => x * manche));
    C.tube(sh, mid, [0.030, 0.030], [0.026, 0.026], 6 + c * 2, bras, 8, 2);
    if (manche < 1) C.tube(mid, el, [0.024, 0.024], [0.022, 0.022], 6 + c * 2, peau, 8, 2);
    C.tube(el, ha, [0.022, 0.022], [0.017, 0.017], 7 + c * 2, S.kurta && !S.femme ? 'haut' : peau, 8, 3);
    C.ellipsoide(el, [0.024, 0.024, 0.024], 6 + c * 2, manche < 1 ? peau : bras, 8, 5);
    C.ellipsoide(add(ha, [0, -0.020, 0.004]), [0.015, 0.030, 0.011], 7 + c * 2, peau, 8, 5);
    C.ellipsoide(add(ha, [0, -0.045, 0.006]), [0.011, 0.014, 0.009], 7 + c * 2, peau, 6, 4);      // les doigts
  }
  // les habits flottants : kurta et kameez jusqu'au genou, sari et lungi jusqu'à la cheville
  if (S.kurta) C.jupe(0.60, S.kurta, 0.090, 0.118, 'haut');
  if (S.sariJupe) C.jupe(0.58, 0.015, 0.092, 0.150, 'sari');
  if (S.lungi) C.jupe(0.58, 0.035, 0.090, 0.128, 'carreaux');
  // le pallu du sari : en écharpe de la hanche droite à l'épaule gauche, puis il retombe dans le dos ; ou drapé sur la tête
  if (S.sariJupe) {
    C.bande([0.07, 0.56, 0.066], [-0.08, 0.80, 0.030], 0.16, 3, 'sari', [0, 0.2, 1]);
    C.bande([-0.09, 0.81, -0.02], [-0.10, 0.45, -0.095], 0.15, 3, 'sari', [0, 0.1, -1]);
    if (S.voile) C.ellipsoide([0, 0.950, -0.040], [0.066, 0.064, 0.072], 5, 'sari', 10, 6);
  }
  // la dupatta du salwar kameez : autour du cou, les deux pans devant
  if (S.dupatta) {
    for (const sg of [-1, 1]) C.bande([0.06 * sg, 0.80, 0.03], [0.07 * sg, 0.52, 0.075], 0.06, 3, 'bas', [0, 0, 1]);
  }
  return C;
}

// ---------- la marche : seize poses, cuites par la cinématique directe du squelette ----------
function pose(phi, A, debout) {
  const tL = debout ? 0 : A * Math.sin(phi), tR = -tL;
  const kL = debout ? 0.03 : 0.08 + 1.3 * A * Math.max(0, Math.cos(phi)), kR = debout ? 0.03 : 0.08 + 1.3 * A * Math.max(0, -Math.cos(phi));
  const sL = debout ? 0 : -0.75 * A * Math.sin(phi), sR = -sL;
  const eL = 0.12 + 0.35 * Math.max(0, sL), eR = 0.12 + 0.35 * Math.max(0, sR);
  const ang = { 6: sL, 7: sL + eL, 8: sR, 9: sR + eR, 10: tL, 11: tL - kL, 13: tR, 14: tR - kR };
  // jambes sans le rebond, puis le corps descend pour que le pied d'appui touche le sol
  const P = new Array(16);
  const jambe = (c, t, k) => {
    const hip = J(c), kn = add(hip, rotX(sub(J(10 + c * 2), hip), -t)), an = add(kn, rotX(sub(J(11 + c * 2), J(10 + c * 2)), -(t - k)));
    return [hip, kn, an, add(an, sub(J(14 + c), J(11 + c * 2)))];
  };
  const LG = jambe(0, tL, kL), LD = jambe(1, tR, kR);
  const dy = J(11)[1] - Math.min(LG[2][1], LD[2][1]);
  const bob = [0, dy, 0];
  P[0] = add(LG[0], bob); P[1] = add(LD[0], bob); P[10] = add(LG[1], bob); P[11] = add(LG[2], bob); P[14] = add(LG[3], bob);
  P[12] = add(LD[1], bob); P[13] = add(LD[2], bob); P[15] = add(LD[3], bob);
  for (const i of [2, 3, 4, 5]) P[i] = add(J(i), bob);
  P[6] = add(P[3], rotX(sub(J(6), J(3)), -sL)); P[7] = add(P[6], rotX(sub(J(7), J(6)), -(sL + eL)));
  P[8] = add(P[4], rotX(sub(J(8), J(4)), -sR)); P[9] = add(P[8], rotX(sub(J(9), J(8)), -(sR + eR)));
  // chaque os : son origine au repos, son origine posée, son angle
  const O = (os) => {
    switch (os) {
      case 6: return [J(3), P[3], ang[6]]; case 7: return [J(6), P[6], ang[7]];
      case 8: return [J(4), P[4], ang[8]]; case 9: return [J(8), P[8], ang[9]];
      case 10: return [J(0), P[0], ang[10]]; case 11: return [J(10), P[10], ang[11]]; case 12: return [J(11), P[11], 0];
      case 13: return [J(1), P[1], ang[13]]; case 14: return [J(12), P[12], ang[14]]; case 15: return [J(13), P[13], 0];
      default: return [[0, 0, 0], bob, 0];
    }
  };
  return { P, O };
}

export function genererPerso(i, autres = null) {
  const S = { ...STYLES[((i % STYLES.length) + STYLES.length) % STYLES.length], ...(autres || {}) };
  const canvas = texture(S);
  const C = corpsDe(S);
  const nV = C.P.length, nT = C.I.length / 3, nP = 16, A = S.ampl || 0.42;
  const poses = [];
  for (let k = 0; k <= nP; k++) poses.push(pose(k / nP * Math.PI * 2, A, k === nP));
  // positions de chaque sommet dans chaque pose, puis leurs bornes et leur quantification sur 16 bits
  const flt = new Float32Array((nP + 1) * nV * 3);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let k = 0; k <= nP; k++) {
    const pz = poses[k];
    for (let v = 0; v < nV; v++) {
      const [orR, orP, a] = pz.O(C.B[v]), q = add(orP, rotX(sub(C.P[v], orR), -a));
      for (let c = 0; c < 3; c++) { flt[(k * nV + v) * 3 + c] = q[c]; lo[c] = Math.min(lo[c], q[c]); hi[c] = Math.max(hi[c], q[c]); }
    }
  }
  const pos = new Uint16Array(flt.length);
  for (let n = 0; n < flt.length; n++) { const c = n % 3; pos[n] = Math.round((flt[n] - lo[c]) / (hi[c] - lo[c] || 1) * 65535); }
  const nrm = new Int8Array(nV * 3), uv = new Uint16Array(nV * 2), osV = new Uint8Array(nV * 4), poidsV = new Uint8Array(nV * 4);
  for (let v = 0; v < nV; v++) {
    for (let c = 0; c < 3; c++) nrm[v * 3 + c] = Math.round(C.N[v][c] * 127);
    uv[v * 2] = Math.round(C.UV[v][0] * 65535); uv[v * 2 + 1] = Math.round(C.UV[v][1] * 65535);
    osV[v * 4] = C.B[v]; poidsV[v * 4] = 255;
  }
  const idx = new Uint16Array(C.I);
  // le squelette du pantin : les seize articulations de chaque pose
  const J16 = new Float32Array((nP + 1) * 48);
  for (let k = 0; k <= nP; k++) for (let a = 0; a < 16; a++) for (let c = 0; c < 3; c++) J16[k * 48 + a * 3 + c] = poses[k].P[a][c];
  const sq = { J: J16.slice(nP * 48, nP * 48 + 48), R: new Float32Array(R0), poses: J16, nP };
  return { nV, nT, nP, lo: new Float32Array(lo), hi: new Float32Array(hi), pos, nrm, uv, idx, sq, osV, poidsV, canvas };
}
