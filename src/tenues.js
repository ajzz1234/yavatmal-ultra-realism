// YAVATMAL : les tenues posées sur les personnages 3D du mode libre : le tapori (le héros), le havaldar en kaki, le dada.
// Sur un personnage scanné, l'habit est repeint dans sa texture, région par région (on la retrouve par les os de chaque
// sommet), en gardant les plis de l'original ; puis on ajoute de la vraie géométrie : lunettes, foulard, chaîne, kada, casquette.
import { genererPerso } from './persos_gen.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const melange = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hasard = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };

export const TENUES = {
  tapori: { chemise: '#c4121f', fleurs: ['#ffd60a', '#f7f3e8', '#1f8a4c'], gilet: '#f2efe8', manches: 0.42, ceinture: '#17110d', boucle: '#e8b62c',
    pantalon: '#2c5590', delave: '#8fb0d4', denim: true, chaussures: '#f3efe6', semelle: '#c4121f', lunettes: true, foulard: ['#f2b705', '#c4121f'], chaine: true, kada: true },
  dada: { chemise: '#141416', fleurs: ['#c9a227', '#8c1c14'], gilet: '#141416', manches: 0.30, ceinture: '#5a3a1c', boucle: '#d9d9d9',
    pantalon: '#d8d2c4', delave: '#ece7da', chaussures: '#1b130d', semelle: '#1b130d', foulard: ['#c4121f', '#141416'], chaine: true },
  police: { chemise: '#9c8456', manches: 0.55, ceinture: '#4a2e14', boucle: '#e0b84a', pantalon: '#8a734a', delave: '#9a8358', chaussures: '#16100b', semelle: '#16100b', casquette: '#6e5a36' },
  army: { chemise: '#4a5a32', fleurs: ['#333e22', '#647244', '#2c301c'], manches: 0.65, ceinture: '#242919', boucle: '#b8a048', pantalon: '#3d4a29', delave: '#5a6940', chaussures: '#18130d', semelle: '#120e09', casquette: '#394526' },
  footA: { chemise: '#e86a17', manches: 0.15, ceinture: '#162038', boucle: '#162038', pantalon: '#162038', delave: '#233258', chaussures: '#f2f2f2', semelle: '#111111' },
  footB: { chemise: '#1b64d8', manches: 0.15, ceinture: '#f2efe8', boucle: '#f2efe8', pantalon: '#ece9e0', delave: '#ffffff', chaussures: '#1c1d22', semelle: '#e8b62c' },
  cricket: { chemise: '#f4f2eb', manches: 0.25, ceinture: '#14539a', boucle: '#e8b62c', pantalon: '#f2efe6', delave: '#ffffff', chaussures: '#f4f4f4', semelle: '#2260a8', casquette: '#14539a' },
};
// le tapori avec son jetpack (sac rouge, tuyères), et avec ses flammes
TENUES.tapori_jet = { ...TENUES.tapori, jetpack: true };
TENUES.tapori_jetfeu = { ...TENUES.tapori, jetpack: true, flamme: true };

// la position au repos (pose debout) de chaque sommet, en fractions de la taille
export function reposDe(D) {
  const { nV, nP, lo, hi, pos } = D, P = new Float32Array(nV * 3), base = nP * nV * 3;
  for (let v = 0; v < nV * 3; v++) { const c = v % 3; P[v] = lo[c] + pos[base + v] / 65535 * (hi[c] - lo[c]); }
  return P;
}

// ---------- repeindre la texture d'un personnage scanné ----------
function repeindre(D, T) {
  const img = D.canvas, W = img.width, H = img.height, { nV, nT, idx, uv, nrm, osV, poidsV, sq } = D, P = reposDe(D), J = sq.J;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const image = g.getImageData(0, 0, W, H), src = image.data, out = new Uint8ClampedArray(src);
  const os = new Uint8Array(nV);
  for (let v = 0; v < nV; v++) { let m = 0; for (let k = 1; k < 4; k++) if (poidsV[v * 4 + k] > poidsV[v * 4 + m]) m = k; os[v] = osV[v * 4 + m]; }
  const taille = J[2 * 3 + 1] - 0.018, cou = (J[3 * 3 + 1] + J[4 * 3 + 1]) / 2 + 0.035;
  // le long de l'avant-bras : 0 au coude, 1 au poignet
  const avantBras = (c, x, y, z) => {
    const e = 6 + c * 2, h = 7 + c * 2, ex = J[h * 3] - J[e * 3], ey = J[h * 3 + 1] - J[e * 3 + 1], ez = J[h * 3 + 2] - J[e * 3 + 2];
    return ((x - J[e * 3]) * ex + (y - J[e * 3 + 1]) * ey + (z - J[e * 3 + 2]) * ez) / (ex * ex + ey * ey + ez * ez);
  };
  // la région d'un point du corps : 0 on ne touche pas, 1 chemise, 2 pantalon, 3 chaussures, 4 ceinture, 5 gilet, 6 peau des bras
  const region = (o, x, y, z, nz) => {
    if (o === 4 || o === 5) return 0;
    if (o === 12 || o === 15 || y < 0.048) return 3;
    if (o >= 10 || (o === 0 && y < taille)) return y >= taille - 0.028 && o === 0 ? 4 : 2;
    if (o === 7 || o === 9) { const t = avantBras(o === 7 ? 0 : 1, x, y, z); return t < T.manches ? 1 : 6; }
    if (y < taille - 0.005) return y >= taille - 0.028 ? 4 : 2;
    if (T.gilet && nz > 0.35 && y > taille + 0.07 && y < cou && Math.abs(x) < 0.008 + (y - taille - 0.07) * 0.20) return 5;
    return 1;
  };
  // la peau du visage, pour les avant-bras découverts
  const peau = [0, 0, 0, 0];
  const lum = (i) => src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11;
  const somme = new Float64Array(8), compte = new Float64Array(8), fait = new Uint8Array(W * H), reg = new Uint8Array(W * H), pts = new Float32Array(W * H * 4);
  for (let t = 0; t < nT; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const u = [a, b, c].map(v => uv[v * 2] / 65535 * W), w = [a, b, c].map(v => uv[v * 2 + 1] / 65535 * H);
    const aire = (u[1] - u[0]) * (w[2] - w[0]) - (u[2] - u[0]) * (w[1] - w[0]);
    if (Math.abs(aire) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(...u)) - 1), x1 = Math.min(W - 1, Math.ceil(Math.max(...u)) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(...w)) - 1), y1 = Math.min(H - 1, Math.ceil(Math.max(...w)) + 1);
    // la tolérance couvre un pixel autour du triangle : pas de coutures de l'ancien habit
    const tol = Math.min(0.35, 1.3 * Math.max(Math.hypot(u[1] - u[0], w[1] - w[0]), Math.hypot(u[2] - u[0], w[2] - w[0]), Math.hypot(u[2] - u[1], w[2] - w[1])) / Math.abs(aire));
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const qx = px + 0.5, qy = py + 0.5;
      const l1 = ((u[1] - qx) * (w[2] - qy) - (u[2] - qx) * (w[1] - qy)) / aire, l2 = ((u[2] - qx) * (w[0] - qy) - (u[0] - qx) * (w[2] - qy)) / aire, l3 = 1 - l1 - l2;
      const dehors = Math.min(l1, l2, l3);
      if (dehors < -tol) continue;
      const k = py * W + px, dedans = dehors >= -0.001 ? 2 : 1;
      if (fait[k] >= dedans) continue;
      const m = l1 >= l2 && l1 >= l3 ? a : l2 >= l3 ? b : c;
      const x = P[a * 3] * l1 + P[b * 3] * l2 + P[c * 3] * l3, y = P[a * 3 + 1] * l1 + P[b * 3 + 1] * l2 + P[c * 3 + 1] * l3, z = P[a * 3 + 2] * l1 + P[b * 3 + 2] * l2 + P[c * 3 + 2] * l3;
      const nz = (nrm[a * 3 + 2] * l1 + nrm[b * 3 + 2] * l2 + nrm[c * 3 + 2] * l3) / 127;
      const R = region(os[m], x, y, z, nz);
      fait[k] = dedans; reg[k] = R; pts[k * 4] = x; pts[k * 4 + 1] = y; pts[k * 4 + 2] = z; pts[k * 4 + 3] = nz;
      if (os[m] === 5 && nz > 0.6 && Math.abs(x) < 0.025 && y < J[5 * 3 + 1] - 0.012 && y > J[5 * 3 + 1] - 0.04) { peau[0] += src[k * 4]; peau[1] += src[k * 4 + 1]; peau[2] += src[k * 4 + 2]; peau[3]++; }
    }
  }
  for (let k = 0; k < W * H; k++) if (fait[k] === 2) { somme[reg[k]] += lum(k * 4); compte[reg[k]]++; }
  // sous un même nouvel habit il y avait deux matières (un short et des jambes nues, un débardeur et des bras) : chacune a sa
  // propre teinte moyenne, sinon la limite de l'ancien habit reste visible dans les plis
  const tons = {};
  for (const R of [1, 2]) {
    const ech = [];
    for (let k = 0; k < W * H; k += 3) if (fait[k] === 2 && reg[k] === R) ech.push(k * 4);
    if (ech.length < 40) continue;
    ech.sort((a, b) => lum(a) - lum(b));
    let C = [0.2, 0.8].map(f => { const i = ech[Math.floor(f * ech.length)]; return [src[i], src[i + 1], src[i + 2]]; });
    for (let tour = 0; tour < 8; tour++) {
      const S = [[0, 0, 0, 0], [0, 0, 0, 0]];
      for (const i of ech) { const q = proche(C, i); S[q][0] += src[i]; S[q][1] += src[i + 1]; S[q][2] += src[i + 2]; S[q][3]++; }
      C = C.map((c, q) => S[q][3] ? [S[q][0] / S[q][3], S[q][1] / S[q][3], S[q][2] / S[q][3]] : c);
    }
    tons[R] = C;
  }
  function proche(C, i) { const d = C.map(c => (src[i] - c[0]) ** 2 + (src[i + 1] - c[1]) ** 2 + (src[i + 2] - c[2]) ** 2); return d[1] < d[0] ? 1 : 0; }
  const chair = peau[3] > 20 ? [peau[0] / peau[3], peau[1] / peau[3], peau[2] / peau[3]] : [150, 100, 72];
  for (let k = 0; k < W * H; k++) {
    if (!fait[k] || !reg[k]) continue;
    const R = reg[k], x = pts[k * 4], y = pts[k * 4 + 1], z = pts[k * 4 + 2], nz = pts[k * 4 + 3], i = k * 4;
    let c, plis;
    if (tons[R]) { const m = tons[R][proche(tons[R], i)]; plis = clamp(lum(i) / Math.max(7, m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11), 0.86, 1.13); }
    else plis = clamp(lum(i) / Math.max(30, somme[R] / Math.max(1, compte[R])), 0.72, 1.22);
    if (R === 1) {
      c = rgb(T.chemise);
      if (T.fleurs) {
        // l'imprimé voyant : de grosses fleurs à cinq pétales, semées sur le corps lui-même (pas sur les morceaux de texture)
        const s = (x + z * 0.7) * 27, t = y * 27, cx = Math.floor(s), cy = Math.floor(t);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          const gx = cx + a, gy = cy + b, h = hasard(gx, gy);
          if (h < 0.35) continue;
          const dx = s - gx - 0.2 - 0.6 * hasard(gx + 5, gy), dy = t - gy - 0.2 - 0.6 * hasard(gx, gy + 9), d = Math.hypot(dx, dy), an = Math.atan2(dy, dx) + h * 6;
          if (d < 0.40 * (0.68 + 0.32 * Math.cos(an * 5))) c = rgb(T.fleurs[Math.floor(h * 97) % T.fleurs.length]);
          if (d < 0.10) c = rgb(T.fleurs[0]);
        }
      }
      if (nz > 0.35 && Math.abs(x) < 0.0035) c = melange(c, [20, 12, 8], 0.45);                                  // la patte de boutonnage
      if (nz > 0.35 && Math.abs(x) < 0.003 && (y * 38) % 1 < 0.22) c = [236, 232, 220];                          // les boutons
    } else if (R === 2) {
      c = rgb(T.pantalon);
      const cuisse = Math.exp(-(((y - 0.40) / 0.085) ** 2)) * clamp(nz, 0, 1);
      c = melange(c, rgb(T.delave), cuisse * (T.denim ? 0.55 : 0.3));
      if (T.denim) {
        c = melange(c, [220, 230, 240], 0.10 * (hasard(Math.floor(x * 900), Math.floor(y * 900)) - 0.3));       // la toile
        if (Math.abs(nz) < 0.18) c = melange(c, [12, 20, 36], 0.4);                                               // les coutures
        if (nz > 0.4 && x < 0 && Math.abs(y - J[10 * 3 + 1] - 0.012) < 0.016 && ((y * 260) % 1) < 0.45) c = melange(c, [232, 232, 226], 0.8);      // le jean déchiré au genou
      }
    } else if (R === 3) { c = rgb(y < 0.012 ? T.semelle : T.chaussures); plis = 0.35 + plis * 0.65; }
    else if (R === 4) { c = rgb(T.ceinture); if (nz > 0.4 && Math.abs(x) < 0.017) c = rgb(T.boucle); plis = 1; }
    else if (R === 5) { c = y > cou - 0.022 ? chair : rgb(T.gilet); if (y <= cou - 0.022 && (x * 420) % 1 > 0.7) c = melange(c, [180, 176, 168], 0.5); }
    else { c = chair; plis = 0.55 + plis * 0.45; }
    out[i] = c[0] * plis; out[i + 1] = c[1] * plis; out[i + 2] = c[2] * plis; out[i + 3] = 255;
  }
  image.data.set(out); g.putImageData(image, 0, 0);
  return { ...D, canvas: cv, gen: true };
}

// ---------- les mains détachées des cuisses ----------
// Sur un scan debout, la main touche souvent la hanche : on coupe les triangles qui relient bras et jambes et chaque sommet
// ne suit plus que le membre qui le porte, sinon un lambeau de pantalon part avec la main.
export function detacher(D) {
  const { nV, nT, idx, osV, poidsV } = D;
  if (!osV || !poidsV) return D;
  const bras = (o) => o >= 6 && o <= 9, jambe = (o) => o === 0 || o >= 10;
  const poids = Uint8Array.from(poidsV.subarray(0, nV * 4)), cote = new Uint8Array(nV);
  for (let v = 0; v < nV; v++) {
    let m = 0; for (let k = 1; k < 4; k++) if (poids[v * 4 + k] > poids[v * 4 + m]) m = k;
    const o = osV[v * 4 + m];
    cote[v] = bras(o) ? 1 : jambe(o) ? 2 : 0;
    if (!cote[v]) continue;
    const autre = cote[v] === 1 ? jambe : bras;
    let pris = 0; for (let k = 0; k < 4; k++) if (k !== m && autre(osV[v * 4 + k])) { pris += poids[v * 4 + k]; poids[v * 4 + k] = 0; }
    poids[v * 4 + m] = Math.min(255, poids[v * 4 + m] + pris);
  }
  const garde = new Uint16Array(nT * 3); let n = 0;
  for (let t = 0; t < nT; t++) {
    const a = cote[idx[t * 3]], b = cote[idx[t * 3 + 1]], c = cote[idx[t * 3 + 2]];
    if ((a === 1 || b === 1 || c === 1) && (a === 2 || b === 2 || c === 2)) continue;
    garde.set(idx.subarray(t * 3, t * 3 + 3), n * 3); n++;
  }
  return { ...D, poidsV: poids, idx: garde, nT: n };
}

// ---------- la coupe du pantalon ----------
// Beaucoup de ces personnages sont en short : on élargit les mollets à la largeur d'une jambe de pantalon droite.
function coupeDroite(D) {
  const { nV, osV, poidsV } = D, P = reposDe(D);
  const jambe = new Int8Array(nV).fill(-1);
  for (let v = 0; v < nV; v++) {
    let m = 0; for (let k = 1; k < 4; k++) if (poidsV[v * 4 + k] > poidsV[v * 4 + m]) m = k;
    const o = osV[v * 4 + m];
    if (o === 10 || o === 11) jambe[v] = 0; else if (o === 13 || o === 14) jambe[v] = 1;
  }
  const bas = 0.062, hautY = 0.34;
  for (let c = 0; c < 2; c++) {
    // l'axe de la jambe : la droite qui passe au mieux par le milieu des sommets
    let n = 0, sy = 0, sx = 0, sz = 0, syy = 0, syx = 0, syz = 0;
    for (let v = 0; v < nV; v++) {
      if (jambe[v] !== c) continue;
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
      if (y < bas || y > hautY - 0.04) continue;
      n++; sy += y; sx += x; sz += z; syy += y * y; syx += y * x; syz += y * z;
    }
    const det = n * syy - sy * sy;
    if (n < 12 || Math.abs(det) < 1e-9) continue;
    const kx = (n * syx - sy * sx) / det, kz = (n * syz - sy * sz) / det, x0 = (sx - kx * sy) / n, z0 = (sz - kz * sy) / n;
    for (let v = 0; v < nV; v++) {
      if (jambe[v] !== c) continue;
      const y = P[v * 3 + 1];
      if (y < bas - 0.012 || y > hautY) continue;
      const dx = P[v * 3] - (x0 + kx * y), dz = P[v * 3 + 2] - (z0 + kz * y), r = Math.hypot(dx, dz);
      const mini = 0.029 + 0.011 * clamp((y - bas) / (hautY - bas), 0, 1);
      if (r > 1e-5 && r < mini) { const k = mini / r; P[v * 3] += dx * (k - 1); P[v * 3 + 2] += dz * (k - 1); }
    }
  }
  return { ...D, repos: P };
}

// ---------- accessoires : de la géométrie ajoutée à la pose debout ----------
function accessoires(D, T) {
  const { nV, nT, nP, idx, uv, nrm, osV, poidsV, sq } = D, P = D.repos || reposDe(D), J = sq.J;
  const V = [], N = [], C = [], B = [], I = [];       // positions, normales, case de couleur, os, triangles
  const teintes = [];
  const teinte = (h) => { let k = teintes.indexOf(h); if (k < 0) k = teintes.push(h) - 1; return k; };
  const sommet = (p, n, col, os) => { V.push(p); N.push(n); C.push(teinte(col)); B.push(os); return nV + V.length - 1; };
  const tube = (a, b, r, col, os, seg = 7) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, e = d.map(x => x / l);
    let p = Math.abs(e[1]) < 0.9 ? [e[2], 0, -e[0]] : [0, -e[2], e[1]]; const pl = Math.hypot(...p); p = p.map(x => x / pl);
    const q = [e[1] * p[2] - e[2] * p[1], e[2] * p[0] - e[0] * p[2], e[0] * p[1] - e[1] * p[0]];
    const base = [];
    for (const c of [a, b]) for (let k = 0; k < seg; k++) { const t = k / seg * 6.2832, n = [0, 1, 2].map(i => p[i] * Math.cos(t) + q[i] * Math.sin(t)); base.push(sommet([0, 1, 2].map(i => c[i] + n[i] * r), n, col, os)); }
    for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; I.push(base[k], base[j], base[seg + k], base[j], base[seg + j], base[seg + k]); }
  };
  const boule = (c, r, col, os, seg = 10, an = 6) => {
    const base = [];
    for (let j = 0; j <= an; j++) for (let k = 0; k <= seg; k++) {
      const th = j / an * Math.PI, ph = k / seg * 6.2832, n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      base.push(sommet([c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], n, col, os));
    }
    for (let j = 0; j < an; j++) for (let k = 0; k < seg; k++) { const i = base[j * (seg + 1) + k], i2 = base[(j + 1) * (seg + 1) + k]; I.push(i, i + 1, i2, i + 1, i2 + 1, i2); }
  };
  const osDe = (v) => osV[v * 4];
  // l'avant et l'arrière du corps près d'une hauteur donnée
  const bord = (y, dy, x, dx, bones, sens) => { let z = -9; for (let v = 0; v < nV; v++) if (Math.abs(P[v * 3 + 1] - y) < dy && Math.abs(P[v * 3] - x) < dx && (!bones || bones.includes(osDe(v)))) z = Math.max(z, P[v * 3 + 2] * sens); return z === -9 ? null : z * sens; };
  const tour = (y, dy, bones) => { let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (let v = 0; v < nV; v++) if (Math.abs(P[v * 3 + 1] - y) < dy && bones.includes(osDe(v))) { x0 = Math.min(x0, P[v * 3]); x1 = Math.max(x1, P[v * 3]); z0 = Math.min(z0, P[v * 3 + 2]); z1 = Math.max(z1, P[v * 3 + 2]); } return x0 > x1 ? null : [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2]; };
  let haut = 0; for (let v = 0; v < nV; v++) if (osDe(v) === 5) haut = Math.max(haut, P[v * 3 + 1]);
  const yeux = haut - 0.067, nez = bord(yeux, 0.012, 0, 0.03, [5], 1) ?? J[17] + 0.06;
  if (T.lunettes) {
    for (const s of [-1, 1]) {
      boule([s * 0.0215, yeux, nez + 0.002], [0.0185, 0.0105, 0.0042], '#07070a', 5);
      boule([s * 0.026, yeux + 0.004, nez + 0.0058], [0.004, 0.0022, 0.0012], '#7fa8c8', 5, 6, 3);      // le reflet
      tube([s * 0.04, yeux + 0.002, nez], [s * 0.056, yeux, J[17] + 0.002], 0.0018, '#caa53a', 5, 4);
    }
    tube([-0.006, yeux + 0.004, nez + 0.004], [0.006, yeux + 0.004, nez + 0.004], 0.0016, '#caa53a', 5, 4);
  }
  const col = (J[3 * 3 + 1] + J[4 * 3 + 1]) / 2 + 0.038, cercle = tour(col + 0.004, 0.012, [4]) || [0, J[17], 0.032, 0.032];
  if (T.foulard) {
    const [cx, cz, rx, rz] = cercle, n = 16;
    for (let k = 0; k < n; k++) {
      const p = (t) => [cx + Math.cos(t) * (rx + 0.003), col + 0.004 - Math.max(0, Math.sin(t)) * 0.012, cz + Math.sin(t) * (rz + 0.003)];
      tube(p(k / n * 6.2832), p((k + 1) / n * 6.2832), 0.0068, T.foulard[k % 4 === 0 ? 1 : 0], 4, 6);
    }
    const z = (bord(col - 0.03, 0.014, 0, 0.025, null, 1) ?? cz + rz) + 0.006, noeud = [0.006, col - 0.014, Math.max(z, cz + rz + 0.006)];
    boule(noeud, [0.011, 0.009, 0.007], T.foulard[1], 3, 8, 5);
    tube(noeud, [0.026, col - 0.055, z + 0.004], 0.0075, T.foulard[0], 3, 5);
    tube(noeud, [-0.004, col - 0.062, z + 0.004], 0.0065, T.foulard[0], 3, 5);
  }
  if (T.chaine) {
    const pts = [];
    for (let k = 0; k <= 12; k++) { const t = k / 12 * Math.PI, x = Math.cos(t) * 0.036, y = col - 0.008 - Math.sin(t) * 0.078; pts.push([x, y, (bord(y, 0.012, x, 0.016, null, 1) ?? J[17] + 0.05) + 0.004]); }
    for (let k = 0; k < 12; k++) tube(pts[k], pts[k + 1], 0.0022, '#f0c33c', 3, 5);
    boule([pts[6][0], pts[6][1] - 0.008, pts[6][2] + 0.001], [0.006, 0.008, 0.003], '#f0c33c', 3, 8, 5);
  }
  if (T.kada) {
    const e = 6, h = 7, c = [0, 1, 2].map(i => J[h * 3 + i] + (J[e * 3 + i] - J[h * 3 + i]) * 0.10), d = [0, 1, 2].map(i => J[h * 3 + i] - J[e * 3 + i]);
    const l = Math.hypot(...d), a = d.map(x => x / l); let p = [a[2], 0, -a[0]]; const pl = Math.hypot(...p) || 1; p = p.map(x => x / pl);
    const q = [a[1] * p[2] - a[2] * p[1], a[2] * p[0] - a[0] * p[2], a[0] * p[1] - a[1] * p[0]];
    for (let k = 0; k < 12; k++) { const pt = (t) => [0, 1, 2].map(i => c[i] + (p[i] * Math.cos(t) + q[i] * Math.sin(t)) * 0.019); tube(pt(k / 12 * 6.2832), pt((k + 1) / 12 * 6.2832), 0.0034, '#d9dde2', 7, 5); }
  }
  if (T.jetpack) {      // deux bouteilles rouges dans le dos, des tuyères, et pour la poussée trois cônes de flammes
    const ya = J[2 * 3 + 1] + 0.01, yb = (J[3 * 3 + 1] + J[4 * 3 + 1]) / 2 - 0.02, dos = bord((ya + yb) / 2, 0.04, 0, 0.06, null, -1) ?? J[2 * 3 + 2] - 0.07, zc = dos - 0.045;
    for (const s of [-1, 1]) {
      tube([s * 0.05, ya - 0.02, zc], [s * 0.05, yb, zc], 0.036, '#c4161c', 3, 8);
      boule([s * 0.05, yb + 0.005, zc], [0.036, 0.022, 0.036], '#9d1117', 3, 8, 4);
      tube([s * 0.05, ya - 0.055, zc], [s * 0.05, ya - 0.02, zc], 0.027, '#30343a', 3, 8);
    }
    tube([-0.05, (ya + yb) / 2, zc], [0.05, (ya + yb) / 2, zc], 0.012, '#30343a', 3, 5);
    for (const y of [ya + 0.01, yb - 0.02]) tube([-0.056, y, zc + 0.03], [0.056, y, zc + 0.03], 0.008, '#30343a', 3, 5);
    if (T.flamme) for (const s of [-1, 1]) { const x = s * 0.05, y0 = ya - 0.055; tube([x, y0, zc], [x, y0 - 0.08, zc], 0.024, '#ffd23d', 3, 7); tube([x, y0 - 0.08, zc], [x, y0 - 0.17, zc], 0.016, '#ff8a1c', 3, 7); tube([x, y0 - 0.17, zc], [x, y0 - 0.25, zc], 0.008, '#ff4a1c', 3, 6); }
  }
  if (T.casquette) {
    const t = tour(haut - 0.035, 0.012, [5]) || [0, J[17], 0.06, 0.065];
    boule([t[0], haut - 0.018, t[1] - 0.004], [t[2] + 0.008, 0.034, t[3] + 0.008], T.casquette, 5, 14, 6);
    tube([t[0] - t[2] - 0.008, haut - 0.034, t[1] - 0.004], [t[0] + t[2] + 0.008, haut - 0.034, t[1] - 0.004], 0.006, '#2a1d10', 5, 6);
    boule([t[0], haut - 0.038, t[1] + t[3] + 0.012], [0.045, 0.005, 0.026], '#17110a', 5, 10, 4);
    boule([t[0], haut - 0.012, t[1] + t[3] + 0.006], [0.008, 0.009, 0.003], '#e0b84a', 5, 6, 4);
  }
  const nA = V.length;
  if (!nA) return D;
  // assemblage : la texture passe dans la moitié haute, les couleurs des accessoires en pastilles dessous
  const NV = nV + nA, img = D.canvas, W = img.width, H = img.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H * 2;
  const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  const cote = W / 8;
  teintes.forEach((h, k) => { g.fillStyle = h; g.fillRect((k % 8) * cote, H + Math.floor(k / 8) * cote, cote, cote); });
  const nuv = new Uint16Array(NV * 2);
  for (let i = 0; i < nV; i++) { nuv[i * 2] = uv[i * 2]; nuv[i * 2 + 1] = uv[i * 2 + 1] >> 1; }
  const nn = new Int8Array(NV * 3); nn.set(nrm.subarray(0, nV * 3));
  const no = new Uint8Array(NV * 4); no.set(osV.subarray(0, nV * 4));
  const npo = new Uint8Array(NV * 4); npo.set(poidsV.subarray(0, nV * 4));
  const repos = new Float32Array(NV * 3); repos.set(P);
  for (let i = 0; i < nA; i++) {
    const v = nV + i, k = C[i];
    repos.set(V[i], v * 3);
    nuv[v * 2] = Math.round(((k % 8) + 0.5) * cote / W * 65535);
    nuv[v * 2 + 1] = Math.round((H + (Math.floor(k / 8) + 0.5) * cote) / (H * 2) * 65535);
    for (let c = 0; c < 3; c++) nn[v * 3 + c] = Math.round(clamp(N[i][c], -1, 1) * 127);
    no[v * 4] = B[i]; npo[v * 4] = 255;
  }
  const ni = new Uint16Array(nT * 3 + I.length); ni.set(idx.subarray(0, nT * 3)); ni.set(I, nT * 3);
  return { ...D, nV: NV, nT: nT + I.length / 3, uv: nuv, nrm: nn, osV: no, poidsV: npo, idx: ni, canvas: cv, repos };
}

// Un personnage dans une tenue : D est un personnage scanné (ou null : on en fabrique un).
export function enTenue(D, nom) {
  const T = TENUES[nom];
  let base;
  if (D && D.scan && D.sq) base = coupeDroite(repeindre(D, T));
  else {
    // sans personnage scanné : celui du code, habillé dès sa fabrication
    base = genererPerso(4, { haut: T.chemise, bas: T.pantalon, denim: !!T.denim, imprime: T.fleurs, chaussure: T.chaussures, peau: '#7a4a30' });
    base.gen = true;
  }
  return accessoires(base, T);
}
