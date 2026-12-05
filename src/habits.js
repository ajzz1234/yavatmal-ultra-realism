// MUMBAI : habits indiens posés sur les personnages scannés d'origine — sari (jupe drapée + pallu), kurta, topi.
// Les habits sont de vraie géométrie ajoutée au maillage : un anneau par pose suit les articulations de la marche,
// et chaque sommet est tenu par un os (bassin, poitrine, tête) pour suivre le pantin quand il est percuté.

// ce que porte chacun des huit personnages
const HABITS = {
  robe: { sari: [0.90, 0.75, 0.62], bord: [0.95, 0.72, 0.20] },     // sari rose, bordure dorée
  blouse: { sari: [0.30, 0.62, 0.42], bord: [0.92, 0.70, 0.18] },   // sari vert
  lin: { kurta: [0.93, 0.91, 0.84] },                                  // kurta blanc
  chemise: { kurta: [0.42, 0.55, 0.78] },                              // kurta bleu
  casquette: { topi: [0.96, 0.95, 0.92] },                             // topi Gandhi
  veste: { kurta: [0.62, 0.32, 0.50], court: true },                   // kurta court, prune
};

const SEG = 22;

export function habiller(nom, D) {
  const h = HABITS[nom];
  if (!h || !D.sq) return D;
  const { nV, nT, nP, lo, hi, sq } = D, NP = nP + 1;
  const J = (p, j) => [sq.poses[p * 48 + j * 3], sq.poses[p * 48 + j * 3 + 1], sq.poses[p * 48 + j * 3 + 2]];
  const pieces = [];   // {anneaux: fn(p) -> [ [ [x,y,z] x SEG ] ... ], os, v0, v1, u}

  // un tube d'anneaux elliptiques entre des centres ; f(p) rend une liste de {c, rx, rz}
  const tube = (f, os, v0, v1) => pieces.push({ f, os, v0, v1 });
  const mil = (a, b, t = 0.5) => a.map((x, k) => x + (b[k] - x) * t);

  if (h.sari) {
    // jupe : de la taille aux chevilles, s'évase pour couvrir les deux jambes
    tube((p) => {
      const ta = J(p, 2), hb = mil(J(p, 0), J(p, 1)), cg = J(p, 11), cd = J(p, 13), cb = mil(cg, cd);
      const ecart = Math.hypot(cg[0] - cd[0], cg[2] - cd[2]);
      const out = [];
      for (let r = 0; r < 7; r++) {
        const t = r / 6;
        const c = t < 0.25 ? mil(ta, hb, t / 0.25) : mil(hb, [cb[0], cb[1] + 0.01, cb[2]], (t - 0.25) / 0.75);
        const rb = Math.max(0.12, ecart * 0.5 + 0.075);
        const rx = 0.10 + (rb - 0.10) * Math.pow(t, 0.8) + (t > 0.1 && t < 0.4 ? 0.012 : 0);
        out.push({ c, rx, rz: rx * (0.82 + 0.12 * t) });
      }
      return out;
    }, 0, 0.5, 1.0);
    // pallu : une écharpe de la hanche droite à l'épaule gauche, devant et derrière
    tube((p) => {
      const hd = J(p, 1), eg = J(p, 3), ta = J(p, 2);
      const c = mil(hd, eg); c[1] = (hd[1] + 0.05 + eg[1] + 0.03) / 2;
      return [{ c, rx: 0.12, rz: 0.115, sash: [eg[0] - hd[0], eg[1] + 0.03 - hd[1] - 0.05, eg[2] - hd[2]], lar: 0.07, ta }];
    }, 3, 0.5, 0.75);
  }
  if (h.kurta) {
    tube((p) => {
      const sh = mil(J(p, 3), J(p, 4)), ta = J(p, 2), hb = mil(J(p, 0), J(p, 1)), ge = mil(J(p, 10), J(p, 12));
      const bas = h.court ? mil(hb, ge, 0.45) : mil(hb, ge, 0.9);
      const ecart = Math.hypot(J(p, 10)[0] - J(p, 12)[0], J(p, 10)[2] - J(p, 12)[2]);
      const out = [], hauts = [[mil(sh, ta, 0.55), 0.112], [ta, 0.108], [hb, 0.112], [mil(hb, bas, 0.5), 0.118 + ecart * 0.2], [bas, 0.125 + ecart * 0.35]];
      for (const [c, rx] of hauts) out.push({ c, rx, rz: rx * 0.8 });
      return out;
    }, 0, 0.5, 1.0);
  }
  if (h.topi) {
    tube((p) => {
      const t = J(p, 5);
      return [{ c: [t[0], t[1] + 0.035, t[2]], rx: 0.062, rz: 0.075 }, { c: [t[0], t[1] + 0.058, t[2]], rx: 0.03, rz: 0.075 }, { c: [t[0], t[1] + 0.066, t[2]], rx: 0.004, rz: 0.07 }];
    }, 5, 0.5, 0.75);
  }

  // construit les sommets de chaque pièce pour chaque pose
  const ajV = [], ajI = [], ajN = [], ajUV = [], ajOs = [];   // ajV[p] = positions
  for (let p = 0; p < NP; p++) ajV.push([]);
  let base = nV;
  for (const pc of pieces) {
    const a0 = pc.f(0);
    const ring = (a, k) => {
      if (a.sash) {
        // anneau incliné : plan qui contient l'axe hanche → épaule
        const s = a.sash, L = Math.hypot(...s), ax = s.map(x => x / L);
        // deux vecteurs du plan perpendiculaire à n, où n = ax × (0,0,1) normalisé
        let n = [ax[1], -ax[0], 0]; const ln = Math.hypot(...n) || 1; n = n.map(x => x / ln);
        const pts = [];
        for (const off of [-a.lar / 2, a.lar / 2]) {
          for (let q = 0; q < SEG; q++) {
            const th = (q / SEG) * Math.PI * 2;
            const ca = Math.cos(th), sa = Math.sin(th);
            pts.push([a.c[0] + ax[0] * ca * L * 0.62 + n[0] * off, a.c[1] + ax[1] * ca * L * 0.62 + n[1] * off, a.c[2] + sa * a.rz + n[2] * off]);
          }
        }
        return pts;
      }
      const pts = [];
      for (let q = 0; q < SEG; q++) { const th = (q / SEG) * Math.PI * 2; pts.push([a.c[0] + Math.cos(th) * a.rx, a.c[1], a.c[2] + Math.sin(th) * a.rz]); }
      return pts;
    };
    const anneauxP = [];
    for (let p = 0; p < NP; p++) { const A = pc.f(p); anneauxP.push(A.flatMap(ring)); }
    const nR = anneauxP[0].length / SEG;
    for (let p = 0; p < NP; p++) ajV[p].push(...anneauxP[p]);
    // normales (pose debout), UV, os
    const debout = anneauxP[NP - 1], A = pc.f(NP - 1);
    for (let r = 0; r < nR; r++) for (let q = 0; q < SEG; q++) {
      const v = debout[r * SEG + q], c = A[Math.min(r, A.length - 1)].c;
      let nn = [v[0] - c[0], 0, v[2] - c[2]]; const l = Math.hypot(...nn) || 1;
      ajN.push(Math.round(nn[0] / l * 127), 0, Math.round(nn[2] / l * 127));
      ajUV.push(Math.round(q / SEG * 65535), Math.round((pc.v0 + (pc.v1 - pc.v0) * (nR > 1 ? r / (nR - 1) : 0.5) * 0.98) * 65535));
      ajOs.push(pc.os, 0, 0, 0);
    }
    for (let r = 0; r + 1 < nR; r++) for (let q = 0; q < SEG; q++) {
      const a = base + r * SEG + q, b = base + r * SEG + (q + 1) % SEG, c = a + SEG, d = b + SEG;
      ajI.push(a, c, b, b, c, d);
    }
    base += nR * SEG;
  }
  const nA = base - nV;
  if (!nA) return D;

  // nouvelles données : on garde les mêmes bornes lo/hi (elles contiennent déjà les habits)
  const NV = nV + nA, pos = new Uint16Array(NP * NV * 3);
  const qz = (x, k) => Math.max(0, Math.min(65535, Math.round((x - lo[k]) / (hi[k] - lo[k]) * 65535)));
  for (let p = 0; p < NP; p++) {
    pos.set(D.pos.subarray(p * nV * 3, (p + 1) * nV * 3), p * NV * 3);
    ajV[p].forEach((v, i) => { const o = (p * NV + nV + i) * 3; pos[o] = qz(v[0], 0); pos[o + 1] = qz(v[1], 1); pos[o + 2] = qz(v[2], 2); });
  }
  const nrm = new Int8Array(NV * 3); nrm.set(D.nrm.subarray(0, nV * 3)); nrm.set(ajN, nV * 3);
  const uv = new Uint16Array(NV * 2);
  for (let i = 0; i < nV; i++) { uv[i * 2] = D.uv[i * 2]; uv[i * 2 + 1] = D.uv[i * 2 + 1] >> 1; }   // la texture d'origine passe dans la moitié haute
  uv.set(ajUV, nV * 2);
  const idx = new Uint16Array(nT * 3 + ajI.length); idx.set(D.idx.subarray(0, nT * 3)); idx.set(ajI, nT * 3);
  const osV = new Uint8Array(NV * 4); osV.set(D.osV); osV.set(ajOs, nV * 4);
  const poidsV = new Uint8Array(NV * 4); poidsV.set(D.poidsV); for (let i = nV; i < NV; i++) poidsV[i * 4] = 255;

  // la texture : l'image d'origine en haut, le tissu en bas
  const img = D.canvas, W = img.width, H = img.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H * 2;
  const g = cv.getContext('2d');
  g.drawImage(img, 0, 0);
  const rgb = (c, k = 1) => `rgb(${c.map(x => Math.round(Math.min(1, x * k) * 255)).join(',')})`;
  const tissu = h.sari || h.kurta || h.topi;
  // moitié basse : 0.5–0.75 haut (pallu / topi), 0.75–1.0 bas (jupe / kurta) ; on peint tout de la même étoffe
  g.fillStyle = rgb(tissu); g.fillRect(0, H, W, H);
  // un motif discret : petites rayures / boutis
  g.globalAlpha = 0.18; g.fillStyle = rgb(tissu, 0.7);
  for (let x = 0; x < W; x += 12) g.fillRect(x, H, 3, H);
  g.globalAlpha = 1;
  if (h.sari) {
    g.fillStyle = rgb(h.bord); g.fillRect(0, H * 1.93, W, H * 0.07);          // bordure dorée de la jupe
    g.fillRect(0, H * 1.5, W, H * 0.015); g.fillRect(0, H * 1.735, W, H * 0.015);   // liserés du pallu
    g.fillStyle = rgb(h.bord, 0.8); for (let x = 0; x < W; x += 16) g.fillRect(x + 4, H * 1.88, 6, H * 0.03);
  }
  if (h.kurta) { g.fillStyle = rgb(tissu, 0.82); g.fillRect(0, H * 1.97, W, H * 0.03); }
  return { ...D, nV: NV, nT: nT + ajI.length / 3, pos, nrm, uv, idx, osV, poidsV, canvas: cv, gen: false };
}
