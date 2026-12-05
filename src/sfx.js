// MUMBAI : les bruitages fabriqués par le code, pour remplacer les fichiers d'origine quand ils sont absents (dépôt public).
// Mêmes noms, mêmes usages : boucles de moteur à hauteur fixe, vent, crissement, raclement, ambiance du front de mer, vapeur, feu ;
// chocs, verre, tonneaux, débris, frein, passages, ralenti, klaxons indiens, explosions, pétarade, carillon.

export const BOUCLES = ['moteur_ralenti', 'moteur_bas', 'moteur_moyen', 'moteur_haut', 'vent_route', 'crissement', 'raclement', 'ambiance', 'vapeur', 'feu'];
export const COUPS = ['choc_fort_1', 'choc_fort_2', 'choc_fort_3', 'choc_moyen_1', 'choc_moyen_2', 'choc_leger_1', 'choc_leger_2', 'verre_1', 'verre_2',
  'tonneau_1', 'tonneau_2', 'debris', 'frein', 'passage_1', 'passage_2', 'ralenti_entree', 'ralenti_sortie', 'klaxon_1', 'klaxon_2',
  'explosion_1', 'explosion_2', 'petarade', 'carillon'];
// grave dominant de chaque boucle de moteur (le même que la table de secours d'audio.js)

let graine = 12345;
const alea = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; };
const bruit = () => alea() * 2 - 1;
const TAU = Math.PI * 2;

// filtres simples, appliqués sur place
function passeBas(d, sr, fc) { const a = 1 - Math.exp(-TAU * fc / sr); let y = 0; for (let i = 0; i < d.length; i++) { y += a * (d[i] - y); d[i] = y; } }
function passeHaut(d, sr, fc) { const a = Math.exp(-TAU * fc / sr); let x0 = 0, y = 0; for (let i = 0; i < d.length; i++) { const x = d[i]; y = a * (y + x - x0); x0 = x; d[i] = y; } }
function passeBande(d, sr, f, q) {      // biquad passe-bande
  const w = TAU * f / sr, al = Math.sin(w) / (2 * q), b0 = al, b2 = -al, a0 = 1 + al, a1 = -2 * Math.cos(w), a2 = 1 - al;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i], y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; }
}
function normaliser(d, crete = 0.9) { let m = 1e-6; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < d.length; i++) d[i] *= crete / m; }

// Le moteur : un modèle physique à guides d'ondes (cylindres, soupapes, allumage, admission, échappement, collecteur, silencieux, sortie),
// d'après « engine-sound-generator » d'Antonio-R1, lui-même tiré de Baldan et al., « Physically informed car engine sound synthesis » (2015).
// Copyright (c) 2021-2022 Antonio-R1 — MIT License — https://github.com/Antonio-R1/engine-sound-generator
// Porté ici en génération hors ligne : une boucle par régime, rendue une fois au chargement.
class LigneRetard {
  constructor(n) { this.d = new Float32Array(Math.max(1, n)); this.i = 0; }
  gauche(v) { this.d[this.i] = v; if (++this.i >= this.d.length) this.i = 0; }
  droite(v) { this.d[this.i] = v; if (--this.i < 0) this.i = this.d.length - 1; }
  lire() { return this.d[this.i]; }
}
class GuideOnde {
  constructor(n, rg, rd) { this.h = new LigneRetard(n); this.b = new LigneRetard(n); this.rg = rg; this.rd = rd; this.sg = 0; this.sd = 0; }
  ajoute(vg, vd) {
    const b0 = this.b.lire(), h0 = this.h.lire();
    const refG = b0 * this.rg; this.sg = b0 * (1 - this.rg);
    const refD = h0 * this.rd; this.sd = h0 * (1 - this.rd);
    this.h.droite(vg + refG); this.b.gauche(vd + refD);
  }
}
class PasseBas1 { constructor(f, sr) { const w = TAU * f / sr; this.a = w / (w + 1); this.y = 0; } f(x) { this.y += this.a * (x - this.y); return this.y; } }
class Cylindre {
  constructor(sc) {
    this.cyl = new GuideOnde(Math.round(10 * sc), 0.75, 0.75);
    this.adm = new GuideOnde(Math.round(100 * sc), 0.01, 0.25);
    this.ech = new GuideOnde(Math.round(100 * sc), 0.95, 0.01);
    this.ext = new GuideOnde(Math.round(100 * sc), 0.01, 0.01);
  }
  maj(bruitAdm, retourTuyau, x, allumage) {
    const echap = x > 0.75 && x < 1 ? -Math.sin(4 * Math.PI * x) : 0, adm = x > 0 && x < 0.25 ? Math.sin(4 * Math.PI * x) : 0;
    const piston = Math.cos(4 * Math.PI * x), feu = x > 0 && x < 0.5 * allumage ? Math.sin(TAU * x / allumage) : 0;
    const rA = 0.25 * adm + 0.95 * (1 - adm), rE = 0.25 * echap + 0.95 * (1 - echap);
    this.adm.rd = rA; this.cyl.rg = rA; this.ech.rg = rE; this.cyl.rd = rE;
    const amp = piston * 1.5 + feu * 5.0;
    const extG = this.ext.sg, cylG = this.cyl.sg, cylD = this.cyl.sd, admD = this.adm.sd;
    this.ext.ajoute(this.ech.sd, retourTuyau);
    this.ech.ajoute(cylD, extG);
    this.cyl.ajoute(amp + admD * (1 - this.adm.rd), extG * (1 - this.ech.rg));
    this.adm.ajoute(bruitAdm * adm, cylG * (1 - this.adm.rd));
  }
}
function moteur(d, sr, rpm, nCyl = 4) {
  const sc = sr / 44100, C = [];
  for (let i = 0; i < nCyl; i++) C.push(new Cylindre(sc));
  const tuyau = new GuideOnde(Math.round(128 * sc), 0.1, 0.1), sortie = new GuideOnde(Math.max(1, Math.round(5 * sc)), 0.01, 0.01);
  const silencieux = [10, 15, 20, 25].map(n => new GuideOnde(Math.round(n * sc), 0, 0.25));
  let silG = 0, silD = 0, tour = 0;
  const lpAdm = new PasseBas1(11000, sr), lpVil = new PasseBas1(75, sr), lpBloc = new PasseBas1(125, sr), inv = 1 / nCyl;
  for (let i = 0; i < d.length; i++) {
    const bruitAdm = lpAdm.f(bruit()), vil = lpVil.f(0.25 * alea());
    let bloc = 0, admS = 0, entreeTuyau = 0;
    for (let c = 0; c < nCyl; c++) { C[c].maj(bruitAdm, tuyau.sg, (tour + c * (inv + vil)) % 1, 0.016); bloc += C[c].cyl.sd; admS += C[c].adm.sg; entreeTuyau += C[c].cyl.sd; }
    tour += rpm / 120 / sr; if (tour > 1) tour -= 1;
    tuyau.ajoute(entreeTuyau, silG);
    sortie.ajoute(silD, 0);
    const out = sortie.sd;
    // le silencieux : quatre chambres en parallèle
    const e1 = tuyau.sd / 4, e2 = sortie.sg / 4;
    silG = 0; silD = 0;
    for (const g of silencieux) { silG += g.sg; silD += g.sd; g.ajoute(e1, e2); }
    d[i] = lpBloc.f(bloc) * 0.9 + admS * 0.35 + out * 1.4;
  }
  // un peu de corps : un grave chaud, des aigus adoucis (moins agressif à l'oreille)
  passeHaut(d, sr, 35); passeBas(d, sr, 3800);
}
// régime de chaque boucle (tr/min) et la hauteur que le jeu lui associe (audio.js : 95 Hz × (régime / 900)^0,765)
export const REGIMES = { moteur_ralenti: 850, moteur_bas: 1600, moteur_moyen: 3200, moteur_haut: 5600 };
export const HAUTEURS = Object.fromEntries(Object.entries(REGIMES).map(([k, r]) => [k, 95 * Math.pow(r / 900, 0.765)]));

function synth(nom, sr) {
  const boucle = BOUCLES.includes(nom);
  const rpm = REGIMES[nom];
  const dur = rpm ? 3.0 : boucle ? 2.4 : ({ explosion_1: 2.6, explosion_2: 3.0, tonneau_1: 1.4, tonneau_2: 1.8, debris: 1.2, passage_1: 1.2, passage_2: 1.4,
    ralenti_entree: 1.6, ralenti_sortie: 0.9, klaxon_1: 0.7, klaxon_2: 0.9, verre_1: 1.0, verre_2: 1.2, carillon: 1.6, frein: 0.9, petarade: 0.5 }[nom] || 0.8);
  const n = Math.floor(dur * sr), d = new Float32Array(n);
  const t = (i) => i / sr;
  graine = [...nom].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  if (rpm) moteur(d, sr, rpm);
  else if (nom === 'vent_route') { for (let i = 0; i < n; i++) d[i] = bruit(); passeBas(d, sr, 700); passeHaut(d, sr, 60); for (let i = 0; i < n; i++) d[i] *= 0.8 + 0.2 * Math.sin(TAU * t(i) / dur * 3); }
  else if (nom === 'crissement') {
    // le pneu qui crie : trois sifflements voisins qui vacillent (le caoutchouc accroche et lâche), sur un souffle de gomme
    const f0 = [880, 1012, 1190], ph = [0, 0, 0];
    let j1 = 0, j2 = 0;
    for (let i = 0; i < n; i++) {
      j1 += (bruit() * 0.6 - j1) * 0.002; j2 += (bruit() - j2) * 0.03;
      let v = 0;
      for (let q = 0; q < 3; q++) { ph[q] += TAU * f0[q] * (1 + 0.035 * j1 + 0.006 * j2) / sr; v += Math.sin(ph[q] + 0.6 * Math.sin(ph[q] * 2.01)) * [0.5, 0.35, 0.22][q]; }
      d[i] = v * (0.75 + 0.25 * Math.sin(TAU * 13 * t(i) + j1 * 8)) + bruit() * 0.18;
    }
    passeBande(d, sr, 1100, 1.2);
  }
  else if (nom === 'raclement') { for (let i = 0; i < n; i++) d[i] = bruit() * (0.6 + 0.4 * Math.abs(Math.sin(TAU * 23 * t(i) + bruit() * 0.3))); passeBande(d, sr, 2600, 1.5); }
  else if (nom === 'ambiance') {
    // le front de mer : rumeur de la ville, et les vagues qui montent et se brisent sur les tétrapodes
    for (let i = 0; i < n; i++) d[i] = bruit();
    passeBas(d, sr, 500);
    for (let i = 0; i < n; i++) { const w = Math.pow(0.5 + 0.5 * Math.sin(TAU * t(i) / dur * 2 - 1.2), 3); d[i] *= 0.35 + 0.9 * w; }
  }
  else if (nom === 'vapeur') { for (let i = 0; i < n; i++) d[i] = bruit(); passeHaut(d, sr, 2500); }
  else if (nom === 'feu') { for (let i = 0; i < n; i++) d[i] = bruit() * 0.3 + (alea() < 0.0009 ? 6 * bruit() : 0); passeBas(d, sr, 2500); }
  else if (nom.startsWith('choc')) {
    // un vrai choc de voitures, en couches : le coup sourd de la caisse, la tôle qui se froisse (une rafale de craquements
    // à travers des résonances métalliques), puis le cliquetis des débris qui retombent
    const k = nom.includes('fort') ? 1 : nom.includes('moyen') ? 0.6 : 0.3;
    const sourd = new Float32Array(n), tole = new Float32Array(n), cliq = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = t(i); sourd[i] = Math.sin(TAU * (48 + 70 * Math.exp(-x * 28)) * x) * Math.exp(-x * (7 / k)) + bruit() * Math.exp(-x * 60) * 0.8; }
    passeBas(sourd, sr, 260);
    const craq = Math.floor(30 + 90 * k), duree = 0.09 + 0.35 * k;
    for (let e = 0; e < craq; e++) {
      const i0 = Math.floor(Math.pow(alea(), 1.8) * duree * sr), a = (0.4 + alea() * 0.6) * Math.exp(-i0 / sr / (duree * 0.6)), L = Math.floor(sr * (0.002 + alea() * 0.012));
      for (let i = i0; i < Math.min(n, i0 + L); i++) tole[i] += bruit() * a * (1 - (i - i0) / L);
    }
    const metal = new Float32Array(n);
    for (const [f, q] of [[420 + alea() * 200, 12], [1150 + alea() * 400, 14], [2600 + alea() * 900, 10], [5200, 6]]) { const c2 = tole.slice(); passeBande(c2, sr, f, q); for (let i = 0; i < n; i++) metal[i] += c2[i]; }
    for (let e = 0; e < 25 * k; e++) {
      const i0 = Math.floor((duree * 0.6 + alea() * (dur - duree)) * sr), f = 1800 + alea() * 5000;
      for (let i = i0; i < Math.min(n, i0 + sr * 0.03); i++) cliq[i] += Math.sin(TAU * f * (i - i0) / sr) * Math.exp(-(i - i0) / sr * 120) * 0.25 * Math.exp(-(i0 / sr - duree) * 2);
    }
    normaliser(sourd, 1); normaliser(metal, 1);
    for (let i = 0; i < n; i++) d[i] = sourd[i] * (0.9 * k + 0.2) + metal[i] * (0.55 + 0.25 * k) + tole[i] * 0.15 + cliq[i];
  }
  else if (nom.startsWith('verre')) {
    for (let i = 0; i < n; i++) d[i] = bruit() * Math.exp(-t(i) * 18) * 0.8;
    passeHaut(d, sr, 2500);
    for (let e = 0; e < 70; e++) { const i0 = Math.floor(Math.pow(alea(), 2) * n * 0.8), f = 2500 + alea() * 6000, dc = 0.01 + alea() * 0.05; for (let i = i0; i < Math.min(n, i0 + sr * 0.15); i++) d[i] += Math.sin(TAU * f * (i - i0) / sr) * Math.exp(-(i - i0) / sr / dc) * 0.25; }
  }
  else if (nom.startsWith('tonneau')) {
    for (let e = 0; e < 4; e++) { const i0 = Math.floor((0.05 + e * 0.32 + alea() * 0.08) * sr); for (let i = i0; i < n; i++) { const x = (i - i0) / sr; d[i] += (Math.sin(TAU * (70 + 30 * Math.exp(-x * 25)) * x) + bruit() * Math.exp(-x * 40)) * Math.exp(-x * 9) * (1 - e * 0.15); } }
    passeBas(d, sr, 2200);
  }
  else if (nom === 'debris') { for (let e = 0; e < 40; e++) { const i0 = Math.floor(alea() * n * 0.9), f = 1500 + alea() * 4000; for (let i = i0; i < Math.min(n, i0 + sr * 0.05); i++) d[i] += Math.sin(TAU * f * (i - i0) / sr) * Math.exp(-(i - i0) / sr * 70) * 0.5; } }
  else if (nom === 'frein') { for (let i = 0; i < n; i++) d[i] = (Math.sin(TAU * 1900 * t(i)) * 0.5 + bruit() * 0.4) * Math.min(1, t(i) * 20) * Math.exp(-t(i) * 3); passeBande(d, sr, 1900, 3); }
  else if (nom.startsWith('passage')) { for (let i = 0; i < n; i++) d[i] = bruit() * Math.exp(-Math.pow((t(i) - dur * 0.45) / (dur * 0.2), 2)); passeBas(d, sr, 1200); }
  else if (nom.startsWith('ralenti')) {
    const entre = nom.endsWith('entree');
    for (let i = 0; i < n; i++) { const x = t(i) / dur, f = entre ? 600 * Math.pow(0.12, x) + 50 : 60 + 500 * x; d[i] = (Math.sin(TAU * f * t(i)) * 0.5 + bruit() * 0.5) * Math.sin(Math.PI * x); }
    passeBas(d, sr, 1400);
  }
  else if (nom.startsWith('klaxon')) {
    // le klaxon indien : deux trompes à la tierce ; le second fait « pom-pom-pom »
    const coups = nom === 'klaxon_1' ? [[0, 0.62]] : [[0, 0.18], [0.24, 0.18], [0.48, 0.32]];
    for (const [a, l] of coups) for (let i = Math.floor(a * sr); i < Math.min(n, (a + l) * sr); i++) {
      const x = i / sr - a, env = Math.min(1, x * 60) * Math.min(1, (l - x) * 30);
      d[i] += env * (Math.sign(Math.sin(TAU * 415 * x)) * 0.5 + Math.sign(Math.sin(TAU * 523 * x)) * 0.4);
    }
    passeBas(d, sr, 2600); passeHaut(d, sr, 250);
  }
  else if (nom.startsWith('explosion')) {
    for (let i = 0; i < n; i++) { const x = t(i); d[i] = bruit() * Math.exp(-x * 1.6) * (x < 0.01 ? x / 0.01 : 1) + Math.sin(TAU * (40 + 30 * Math.exp(-x * 4)) * x) * Math.exp(-x * 2.5) * 0.8; }
    passeBas(d, sr, 900);
  }
  else if (nom === 'petarade') { for (const a of [0, 0.11, 0.19]) for (let i = Math.floor(a * sr); i < n; i++) { const x = i / sr - a; d[i] += bruit() * Math.exp(-x * 45) + Math.sin(TAU * 90 * x) * Math.exp(-x * 30); } passeBas(d, sr, 1800); }
  else if (nom === 'carillon') { for (const [a, f] of [[0, 659.25], [0.18, 523.25]]) for (let i = Math.floor(a * sr); i < n; i++) { const x = i / sr - a; d[i] += Math.sin(TAU * f * x) * Math.exp(-x * 4.2) * 0.4; } }
  normaliser(d, boucle ? 0.6 : 0.9);
  return d;
}

// Rend un AudioBuffer pour ce nom (deux canaux, très légèrement décalés pour un peu d'espace).
export function sonFabrique(ctx, nom) {
  const sr = ctx.sampleRate, d = synth(nom, sr), b = ctx.createBuffer(2, d.length, sr);
  b.getChannelData(0).set(d);
  const r = b.getChannelData(1), dec = Math.floor(sr * 0.0007);
  for (let i = 0; i < d.length; i++) r[i] = d[(i + dec) % d.length];
  return b;
}
