// YAVATMAL : builds the town once, in world coordinates, from the map data (mapdata.js): the ground and every street,
// the houses along them, the trees, and the landmarks around the Postal Ground modelled from photographs.
// World frame: x = west, y = up, z = north (the final image is mirrored, so the player sees a true map).
import { MAP } from './mapdata.js';
import { Program } from './glx.js';
import { BOUTIQUES, bati } from './boutiques.js';
import { OEUF } from './oeuf.js';
import { TOWN_VS, TOWN_FS, TREE_VS, TREE_FS, TOWN_DEPTH_VS, TOWN_DEPTH_FS, TREE_DEPTH_VS, TREE_DEPTH_FS } from './sh_ville.js';

const lin = (hex) => [0, 2, 4].map(i => Math.pow(parseInt(hex.slice(i + 1, i + 3), 16) / 255, 2.2));
function rng32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const pairs = (f) => { const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i], f[i + 1]]); return p; };

// the plaster colours of an Indian district town: cream, peach, sky, mint, ochre, pink, white, grey
// Street View, Yavatmal: mostly cream, off-white and grey plaster, a few dusty pinks and yellows, weathered rather than bright
const HOUSE = ['#e8dcc0', '#efe3cd', '#ece8de', '#f0ece2', '#d8d3c8', '#c9c2b6', '#e3c9b0', '#dcc7a0', '#c8c0b2', '#e9d8a8', '#d9a8a0', '#b9c4c8'].map(lin);
const CREAM = lin('#e6dcc2'), WHITE = lin('#ece9e0'), STONE = lin('#b09a7c'), DARK = lin('#23201d'), IRON = lin('#3a2f2a');
const POSTRED = lin('#a8221c'), TERRA = lin('#b4552f'), OCHRE = lin('#cf9a45'), GREEN = lin('#5d7444'), CONC = lin('#a9a39a');
const BRONZE = lin('#4a3526'), SAFFRON = lin('#e8701c'), FLAGG = lin('#157a2c'), STBUS = lin('#b32a1e'), TIN = lin('#8d969c');

// material ids, see sh_ville.js
const M = { plain: 0, house: 1, shop: 2, gov: 3, roof: 4, sign: 5, rail: 6, leaf: 7, lamp: 8, metal: 9, bronze: 10, stone: 11,
  pavers: 12, soil: 13, field: 14, road: 15, lawn: 16, farm: 17, water: 18, yard: 19, track: 20, glass: 21, tin: 22, tile: 23, kerb: 24, roofTile: 25, cloth: 26 };

// ---------------------------------------------------------------- signboards (drawn once on a canvas)
// [Devanagari line, English line, background, ink]
const SIGNS = {
  maidan: ['समता मैदान', '', '#a64a24', '#fff6e4'],
  post: ['भारतीय डाक', 'India Post · मुख्य डाकघर यवतमाळ', '#a81c1c', '#ffd34d'],
  collgate: ['जिल्हाधिकारी कार्यालय यवतमाळ', '', '#ded6bf', '#2c2a26'],
  prashasan: ['प्रशासकीय भवन', 'Administrative Building', '#e4dcc4', '#33402a'],
  court: ['जिल्हा व सत्र न्यायालय, यवतमाळ', 'District and Sessions Court', '#efe6cf', '#5a1d12'],
  hospital: ['जिल्हा स्त्री रुग्णालय, यवतमाळ', "District Women's Hospital", '#f2f4f0', '#0d5c3a'],
  police: ['शहर पोलीस स्टेशन, यवतमाळ', 'City Police Station', '#1b3f8f', '#ffffff'],
  bus: ['नवीन बस स्थानक, यवतमाळ', 'महाराष्ट्र राज्य मार्ग परिवहन महामंडळ', '#b3261c', '#fff4d0'],
  shiv: ['शिवतीर्थ', 'छत्रपती शिवाजी महाराज', '#d9640f', '#fff8ea'],
  sanvidhan: ['संविधान चौक', 'Constitution Square', '#123f91', '#ffffff'],
  ground: ['पोस्टल ग्राउंड', 'Postal Ground · Yavatmal', '#14663a', '#ffffff'],
  chaha: ['MH29 चहा', 'कडक · मसाला · गुळाचा', '#2a1409', '#ffcf3f'],
  vada: ['गरम वडापाव', 'भजी · मिसळ · पोहे', '#d92d1e', '#fff17a'],
  juice: ['उसाचा रस', 'ताजा · थंडगार', '#157a3c', '#fffbe0'],
  s1: ['श्री गजानन किराणा', 'जनरल स्टोअर्स', '#0e4d92', '#ffffff'],
  s2: ['साई मेडिकल', 'औषधी दुकान · 24 तास', '#f4f7f2', '#13703f'],
  s3: ['महालक्ष्मी ज्वेलर्स', 'सोने · चांदी', '#5b0f18', '#ffd777'],
  s4: ['विदर्भ कापड भांडार', 'साड्या · सुटिंग', '#7a2a86', '#fff0ff'],
  s5: ['बालाजी इलेक्ट्रिकल्स', 'पंखे · कूलर · वायरिंग', '#f2b50f', '#1d1405'],
  s6: ['ओम साई झेरॉक्स', 'ऑनलाईन सेवा केंद्र', '#e9edf5', '#b31616'],
  s7: ['शेगाव कचोरी', 'अस्सल चव', '#b8430a', '#fff2cf'],
  s8: ['सावजी भोजनालय', 'वऱ्हाडी झणझणीत', '#1e1e1e', '#ff5a3c'],
  s9: ['कॉटन सिटी मोबाईल', 'रिचार्ज · रिपेअरिंग', '#0a7f8c', '#ffffff'],
  s10: ['अंबिका स्वीट मार्ट', 'पेढा · जिलेबी', '#d6196a', '#ffffff'],
  bank: ['जिल्हा मध्यवर्ती सहकारी बँक', 'यवतमाळ', '#f1ead6', '#7c1f10'],
  sbi: ['स्टेट बँक चौक', 'State Bank Chowk', '#1c4f9c', '#ffffff'],
  bnrau: ['बी. एन. राव चौक', 'B. N. Rau Square', '#123f91', '#ffffff'],
  tiranga: ['तिरंगा चौक', 'Tiranga Chowk', '#0f6b34', '#ffffff'],
  swachh: ['स्वच्छ यवतमाळ, सुंदर यवतमाळ', 'नगर परिषद, यवतमाळ', '#eaf5e6', '#0b5b2b'],
  durga: ['यवतमाळ दुर्गोत्सव', 'जय माता दी', '#b00f3c', '#ffe27a'],
  cotton: ['कापसाच्या जिल्ह्यात आपले स्वागत', 'Welcome to Yavatmal · MH 29', '#10314f', '#ffffff'],
  bsnl: ['भारत संचार निगम', 'BSNL', '#f3f1ea', '#1d4290'],
  mandir: ['श्री केदारेश्वर महादेव मंदिर', '', '#c2410c', '#fff3d6'],
  mall: ['वेस्टएंड मॉल', 'WESTEND MALL', '#17171b', '#e9c47a'],
  parking: ['पार्किंग आत →', 'Parking Inside', '#ffffff', '#c4161c'],
  vadacafe: ['द वडापाव कॅफे', 'The Vadapav Cafe', '#d92d1e', '#fff17a'],
  r_dhaman: ['धामणगाव रोड', 'Dhamangaon Road', '#0b6b3a', '#ffffff'],
  r_sbc: ['स्टेट बँक चौक रोड', 'State Bank Chowk Road', '#0b6b3a', '#ffffff'],
  r_mor: ['बी. सी. मोर मार्ग', 'B. C. Mor Marg', '#0b6b3a', '#ffffff'],
  r_igm: ['इंदिरा गांधी मार्केट रोड', 'Indira Gandhi Market Road', '#0b6b3a', '#ffffff'],
  r_ntj: ['नागपूर – तुळजापूर महामार्ग', 'Nagpur – Tuljapur Highway', '#0b6b3a', '#ffffff'],
  r_mahadev: ['महादेव मंदिर रोड', 'Mahadev Mandir Road', '#0b6b3a', '#ffffff'],
  r_post: ['पोस्ट ऑफिस रोड', 'Post Office Road', '#0b6b3a', '#ffffff'],
  r_bus: ['बस स्थानक रोड', 'Bus Stand Road', '#0b6b3a', '#ffffff'],
};
for (const [k, v] of Object.entries(BOUTIQUES)) SIGNS[k] = v.slice(0, 4);
// the huge hoarding on the median of Post Office Road: three bands, Marathi name, English name, place
Object.assign(SIGNS, {
  natraj0: ['नटराज संगीत अकादमी', '', '#4a0f1c', '#ffd36b'],
  natraj1: ['NATRAJ MUSIC ACADEMY', '', '#4a0f1c', '#ffd36b'],
  natraj2: ['YAVATMAL ( MAIN LINE )', '', '#ffd36b', '#4a0f1c'],
  // Tanga Chowk Road, home of the Natraj Music Academy studio (Street View): its neighbours' boards
  parag: ['पराग ॲग्रो एजन्सीज', '', '#0e6b3a', '#ffffff'],
  assam: ['आसाम टी कंपनी', '', '#1a7a3a', '#ffffff'],
  adarsh: ['ADARSH SPORTS & TOYS', '', '#1b1b1b', '#ffffff'],
  natrajstudio: ['NATRAJ MUSIC ACADEMY', 'Recording / Production Studio', '#4a0f1c', '#ffd36b'],
  husain: ['गुलाम हुसैन', 'Kirana & General Stores', '#a81c1c', '#ffffff'],
  puja: ['पूजा', 'क्लॉथ सेंटर', '#f4efe2', '#b3231c'],
  aasha: ['आशा प्लास्टिक अँड क्रोकरी', 'होलसेल · रिटेल विक्री', '#1b7a3c', '#ffffff'],
  kanhaiya: ['कन्हैया ट्रेडर्स', '', '#b3231c', '#ffffff'],
  balaji: ['श्री बालाजी ट्रेडर्स', 'चहा · किराणा · होलसेल', '#f2efe6', '#1c3f8f'],
  madame: ['Madame & Mart', 'Ladies · Gents · General Store', '#1f4f66', '#ffffff'],
  shoestreet: ['SHOE STREET', 'footwear · sandals', '#17171b', '#ffffff'],
  // the Khau Galli behind the Postal Ground steps (Google Maps names, Street View Feb 2023)
  khau: ['खाऊ गल्ली', 'Postal Ground · Food Street', '#b3151c', '#ffe9a0'],
  wahmomos: ['WAH MOMOS', 'Fast Food', '#f2c200', '#2a1500'],
  rolls: ['ROLLS NATION', 'Fast Food', '#b3151c', '#ffffff'],
  riofoods: ['RIO FOODS', 'Fast Food', '#1d4e89', '#ffffff'],
  momog: ['MOMO G', 'Steamed · Fried · Tandoori', '#7b2d8e', '#ffffff'],
  chaat: ['CHAAT KHAZANA', 'चाट खजाना', '#e8731c', '#ffffff'],
  mh29: ['MH29 चहा', 'Postal Ground', '#2a7f3a', '#ffffff'],
  premacha: ['प्रेमाचा चहा', 'Premacha Chaha · Tiranga Chowk', '#f6f1e6', '#b3231c'],      // the real fascia: white board, red lettering
  pizzapuz: ['PIZZA PUZZLE', 'Pizza · Burger · Sandwich', '#c4161c', '#ffe9a0'],
  dosa: ['डोसा कॉर्नर', 'Dosa · Idli · Uttapam', '#f6efe0', '#8a2a14'],
  pavbhaji: ['पावभाजी सेंटर', 'Pav Bhaji · Pulav', '#c93a1a', '#fff3c4'],
  chinese: ['चायनीज भेल', 'Noodles · Manchurian · Rice', '#16803c', '#ffffff'],
  misal: ['कोल्हापुरी मिसळ', 'Misal Pav · Poha · Upma', '#8a1a14', '#ffe9a0'],
  biryani: ['हैदराबादी बिर्याणी', 'Chicken · Veg · Egg', '#2a1a10', '#ffd36b'],
  icecream: ['आईस्क्रीम पार्लर', 'Kulfi · Falooda · Shakes', '#e8498f', '#ffffff'],
  armoury: ['शक्ती शस्त्र भांडार', 'SHAKTI ARMOURY · DBZ POWERS', '#071b33', '#38e8ff'],
});
const SHOP_SIGNS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 'chaha', 'vada'];
const KEYS = Object.keys(SIGNS);
const COLS = 3, SW = 682, SH = 112, ATLAS = 2048, ATLAS_H = 4480;
const slotUV = (key) => {
  const i = Math.max(0, KEYS.indexOf(key)), cx = (i % COLS) * SW, cy = Math.floor(i / COLS) * SH;
  return [(cx + 2) / ATLAS, (cy + 2) / ATLAS_H, (cx + SW - 2) / ATLAS, (cy + SH - 2) / ATLAS_H];
};
function drawSigns() {
  const c = document.createElement('canvas');
  c.width = ATLAS; c.height = ATLAS_H;
  const g = c.getContext('2d');
  g.fillStyle = '#777'; g.fillRect(0, 0, ATLAS, ATLAS_H);
  const font = (px) => `700 ${px}px "Nirmala UI", "Noto Sans Devanagari", "Mangal", "Kohinoor Devanagari", sans-serif`;
  KEYS.forEach((k, i) => {
    const [mr, en, bg, ink] = SIGNS[k], x = (i % COLS) * SW, y = Math.floor(i / COLS) * SH;
    g.fillStyle = bg; g.fillRect(x, y, SW, SH);
    g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(x + 8, y + 8, SW - 16, SH - 16);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fit = (t, px, cy) => { g.font = font(px); const w = g.measureText(t).width; if (w > SW - 44) g.font = font(Math.floor(px * (SW - 44) / w)); g.fillText(t, x + SW / 2, y + cy); };
    if (en) { fit(mr, 52, 42); fit(en, 26, 86); } else fit(mr, 66, 60);
  });
  return c;
}

// ---------------------------------------------------------------- geometry
const CELL = 130;
export const NATRAJ = [];
// every signboard that was put up, for the full-screen map: [x, z, key]; nomEnseigne(key) gives [Marathi, English]
export const POIS = [];
export const EMPREINTES = [];      // footprints [x, z, w, d] of the hand-built blocks (axis-aligned), drawn on the full-screen map
const SANS_POI = /^(r_|natraj[012]$|parking$|cotton$|swachh$|durga$|welcome)/;
export const nomEnseigne = (key) => SIGNS[key];
export const ECHELLES = [], FUSEES = [], BENCHES = [];      // échelles vers les toits { x, z, a, top } ; bornes de jetpack { x, z } ; bancs de toit { x, y, z, a }      // where the NATRAJ MUSIC ACADEMY boards stand: { kind, s }
export const ARMOURY = { x: -90.0, z: 382.0, doorX: -88.2, doorZ: 376.4, a: 2.83 };
export const CASH_STASHES = [
  [-29, 35, 500], [18, 42, 500], [24, -40, 500], [-36, -24, 500],
  [-86, 4, 500], [-65, 118, 500], [-62, 225, 500], [-74, 330, 500],
  [-84, 370, 800], [-102, 386, 800], [72, 62, 500], [-200, -170, 500],
];
export const MOTOS_STAT = [];      // les deux-roues garés du décor { x, y, z, th, couleur } : ils ne sont plus dessinés dans le décor mais par motosfixes.js, pour pouvoir tomber
export class Builder {
  constructor() { this.chunks = new Map(); this.solids = []; this.tops = new Map(); this.sansDalle = false; }      // solids : [x, z, angle, demi-largeur, demi-profondeur, haut, base] ; angle null = rond de rayon demi-largeur
  // Les dessus où l'on peut se tenir debout (toits en pente, terrasses, auvents) : une grille de 1 m, la hauteur du dessus en chaque case.
  // Les boîtes ont déjà leur solide ; tout le reste (faces inclinées, dalles) passe par là.
  dalle(P, N, tris) {
    const n = Array.isArray(N[0]) ? N[0] : N;
    if (n[1] < 0.25) return;
    let ymin = 1e9; for (const p of P) if (p[1] < ymin) ymin = p[1];
    if (ymin < 0.45) return;
    const T = tris || [];
    if (!tris) for (let k = 1; k < P.length - 1; k++) T.push(0, k, k + 1);
    for (let t = 0; t < T.length; t += 3) {
      const A = P[T[t]], B = P[T[t + 1]], C = P[T[t + 2]];
      const det = (B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]);
      if (Math.abs(det) < 0.8) continue;      // moins de 0,4 m² vus d'en haut
      const x0 = Math.floor(Math.min(A[0], B[0], C[0])), x1 = Math.floor(Math.max(A[0], B[0], C[0])), z0 = Math.floor(Math.min(A[2], B[2], C[2])), z1 = Math.floor(Math.max(A[2], B[2], C[2]));
      if ((x1 - x0 + 1) * (z1 - z0 + 1) > 40000) continue;
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const px = i + 0.5, pz = j + 0.5;
        const u = ((px - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (pz - A[2])) / det, v = ((B[0] - A[0]) * (pz - A[2]) - (px - A[0]) * (B[2] - A[2])) / det;
        if (u < -0.35 || v < -0.35 || u + v > 1.35) continue;      // un peu de marge : on tient sur le bord
        const h = A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v, k = i * 8192 + j, e = this.tops.get(k);
        if (e === undefined) this.tops.set(k, h);
        else if (typeof e === 'number') { if (Math.abs(e - h) < 0.2) { if (h > e) this.tops.set(k, h); } else this.tops.set(k, [e, h]); }
        else { let m = false; for (let q = 0; q < e.length; q++) if (Math.abs(e[q] - h) < 0.2) { if (h > e[q]) e[q] = h; m = true; break; } if (!m && e.length < 6) e.push(h); }
      }
    }
  }
  chunk(x, z) {
    const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
    let c = this.chunks.get(k);
    if (!c) this.chunks.set(k, c = { v: [], i: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
    return c;
  }
  // P: list of points [x,y,z]; N: one normal or one per point; UV: one [u,v] per point; fan triangulation
  face(P, N, col, mat, UV, w = 0, h = 0, seed = 0, tris = null) {
    let cx = 0, cz = 0;
    for (const p of P) { cx += p[0]; cz += p[2]; }
    const c = this.chunk(cx / P.length, cz / P.length), base = c.v.length / 15;
    for (let k = 0; k < P.length; k++) {
      const p = P[k], n = Array.isArray(N[0]) ? N[k] : N, uv = UV ? UV[k] : [p[0], p[2]];
      c.v.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], uv[0], uv[1], mat, w, h, seed);
      for (let a = 0; a < 3; a++) { if (p[a] < c.lo[a]) c.lo[a] = p[a]; if (p[a] > c.hi[a]) c.hi[a] = p[a]; }
    }
    if (tris) for (const t of tris) c.i.push(base + t);
    else for (let k = 1; k < P.length - 1; k++) c.i.push(base, base + k, base + k + 1);
    if (!this.sansDalle) this.dalle(P, N, tris);
  }
  // a local frame at (x, z) whose front looks along angle a
  frame(x, z, a, y = 0) { return new Frame(this, x, z, a, y); }
  // horizontal polygon (ear clipping)
  poly(pts, y, col, mat, seed = 0) {
    const n = pts.length;
    if (n < 3) return;
    let area = 0;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const id = [...Array(n).keys()];
    if (area < 0) id.reverse();
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const tris = [];
    let guard = 0;
    while (id.length > 3 && guard++ < 400) {
      let cut = false;
      for (let k = 0; k < id.length; k++) {
        const i0 = id[(k + id.length - 1) % id.length], i1 = id[k], i2 = id[(k + 1) % id.length], A = pts[i0], B = pts[i1], C = pts[i2];
        if (cross(A, B, C) <= 1e-9) continue;
        if (id.some(j => j !== i0 && j !== i1 && j !== i2 && cross(A, B, pts[j]) > 0 && cross(B, C, pts[j]) > 0 && cross(C, A, pts[j]) > 0)) continue;
        tris.push(i0, i1, i2); id.splice(k, 1); cut = true; break;
      }
      if (!cut) break;
    }
    if (id.length === 3) tris.push(id[0], id[1], id[2]);
    this.face(pts.map(p => [p[0], y, p[1]]), [0, 1, 0], col, mat, null, 0, 0, seed, tris);
  }
  // a street: a flat ribbon with mitred joints
  ribbon(pts, half, y, kind) {
    const n = pts.length;
    if (n < 2) return;
    const side = [];
    let len = 0;
    const L = [], R = [], S = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      side.push([tz, -tx]);
      if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      S.push(len);
      L.push([pts[i][0] - tz * half, y, pts[i][1] + tx * half]); R.push([pts[i][0] + tz * half, y, pts[i][1] - tx * half]);
    }
    for (let i = 0; i < n - 1; i++) this.face([L[i], R[i], R[i + 1], L[i + 1]], [0, 1, 0], DARK, M.road, [[S[i], -half], [S[i], half], [S[i + 1], half], [S[i + 1], -half]], half, kind, 0);
  }
  // a truncated cone between two points (limbs, poles, wires, trunks)
  tube(p0, p1, r0, r1, col, mat, segs = 8, capA = false, capB = false) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2], l = Math.hypot(dx, dy, dz) || 1, d = [dx / l, dy / l, dz / l];
    let a = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]];
    const al = Math.hypot(...a); a = a.map(v => v / al);
    const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
    const ring = (p, r, k) => { const t = k / segs * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); const nn = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; return [[p[0] + nn[0] * r, p[1] + nn[1] * r, p[2] + nn[2] * r], nn]; };
    for (let k = 0; k < segs; k++) {
      const A = ring(p0, r0, k), B = ring(p0, r0, k + 1), C = ring(p1, r1, k + 1), D = ring(p1, r1, k);
      const u0 = k / segs * 6.283 * r0, u1 = (k + 1) / segs * 6.283 * r0;
      this.face([A[0], B[0], C[0], D[0]], [A[1], B[1], C[1], D[1]], col, mat, [[u0, 0], [u1, 0], [u1, l], [u0, l]], 1, l, 0.3);
    }
    for (const [on, p, r, s] of [[capA, p0, r0, -1], [capB, p1, r1, 1]]) if (on) {
      const P = []; for (let k = 0; k < segs; k++) P.push(ring(p, r, k)[0]);
      this.face(P, [d[0] * s, d[1] * s, d[2] * s], col, mat, null);
    }
  }
  ball(c, rx, ry, rz, col, mat, segs = 10, rings = 6, yaw = 0, from = -1) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const at = (i, j) => {
      const th = i / segs * Math.PI * 2, ph = (from < 0 ? -Math.PI / 2 : from) + j / rings * (Math.PI / 2 - (from < 0 ? -Math.PI / 2 : from));
      const x = Math.cos(ph) * Math.cos(th), y = Math.sin(ph), z = Math.cos(ph) * Math.sin(th);
      const px = x * rx, pz = z * rz, nx = x / rx, ny = y / ry, nz = z / rz, nl = Math.hypot(nx, ny, nz) || 1;
      return [[c[0] + px * cs + pz * sn, c[1] + y * ry, c[2] - px * sn + pz * cs], [(nx * cs + nz * sn) / nl, ny / nl, (-nx * sn + nz * cs) / nl]];
    };
    for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) {
      const A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1);
      this.face([A[0], B[0], C[0], D[0]], [A[1], B[1], C[1], D[1]], col, mat, null, 1, 1, 0.4);
    }
  }
}

class Frame {
  constructor(b, x, z, a, y) { this.b = b; this.x = x; this.z = z; this.y = y; this.a = a; this.f = [Math.sin(a), Math.cos(a)]; this.r = [Math.cos(a), -Math.sin(a)]; }
  pt(lx, ly, lz) { return [this.x + this.r[0] * lx + this.f[0] * lz, this.y + ly, this.z + this.r[1] * lx + this.f[1] * lz]; }
  dir(nx, ny, nz) { return [this.r[0] * nx + this.f[0] * nz, ny, this.r[1] * nx + this.f[1] * nz]; }
  // box standing on y0: centre (cx, cz), size w (right) h (up) d (front)
  box(cx, y0, cz, w, h, d, col, mat = M.plain, o = {}) {
    // solids : [x, z, angle, half-width, half-depth, top, base]. Upper tiers, stair heads and rooftop blocks count too (a solid whose base is
    // above head height never blocks someone on the ground) : you can land on a roof with the jetpack and stand on any tier of a building
    if (!o.noSolid && ((y0 + h > 0.45 && h > 0.35) || o.forceSolid) && (y0 < 1.3 || (h >= 0.5 && w >= 0.5 && d >= 0.5) || o.forceSolid)) { const p = this.pt(cx, 0, cz); this.b.solids.push([p[0], p[2], this.a, w / 2, d / 2, y0 + h, y0]); }
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h, seed = o.seed === undefined ? 0.37 : o.seed;
    const front = o.front === undefined ? mat : o.front, sides = [
      [[x0, z1], [x1, z1], [0, 0, 1], w, front], [[x1, z0], [x0, z0], [0, 0, -1], w, mat],
      [[x1, z1], [x1, z0], [1, 0, 0], d, mat], [[x0, z0], [x0, z1], [-1, 0, 0], d, mat]];
    for (const [A, B, n, fw, m] of sides) this.b.face([this.pt(A[0], y0, A[1]), this.pt(B[0], y0, B[1]), this.pt(B[0], y1, B[1]), this.pt(A[0], y1, A[1])],
      this.dir(...n), col, m, [[0, 0], [fw, 0], [fw, h], [0, h]], o.uw || fw, h, seed);
    if (o.top !== false) {
      this.b.sansDalle = true;      // le dessus d'une boîte est déjà un solide (voir plus haut)
      this.b.face([this.pt(x0, y1, z1), this.pt(x1, y1, z1), this.pt(x1, y1, z0), this.pt(x0, y1, z0)], [0, 1, 0], o.topCol || col, o.topMat === undefined ? (mat <= 3 && mat > 0 ? M.roof : mat) : o.topMat,
        [[0, 0], [w, 0], [w, d], [0, d]], w, d, seed);
      this.b.sansDalle = false;
    }
    if (o.bottom) this.b.face([this.pt(x0, y0, z0), this.pt(x1, y0, z0), this.pt(x1, y0, z1), this.pt(x0, y0, z1)], [0, -1, 0], col, mat, [[0, 0], [w, 0], [w, d], [0, d]], w, d, seed);
  }
  cyl(cx, y0, cz, r0, r1, h, col, mat = M.plain, segs = 12, cap = true) {
    if (h > 0.6 && ((y0 < 1.3 && r0 >= 0.06) || r0 >= 0.4)) { const p = this.pt(cx, 0, cz); this.b.solids.push([p[0], p[2], null, r0, r0, y0 + h, y0]); }
    this.b.tube(this.pt(cx, y0, cz), this.pt(cx, y0 + h, cz), r0, r1, col, mat, segs, false, cap);
  }
  tube(p, q, r0, r1, col, mat = M.plain, segs = 6) { this.b.tube(this.pt(...p), this.pt(...q), r0, r1, col, mat, segs, true, true); }
  ball(cx, cy, cz, rx, ry, rz, col, mat = M.plain, segs = 10, rings = 6, from = -1) { this.b.ball(this.pt(cx, cy, cz), rx, ry, rz, col, mat, segs, rings, this.a, from); }
  // a painted board facing the front; it reads correctly in the mirrored picture
  sign(cx, cy, cz, w, h, key, back = false) {
    const [u0, v0, u1, v1] = slotUV(key);
    const n = this.dir(0, 0, back ? -1 : 1);
    // u must grow along (n.z, 0, -n.x)
    const ux = n[2], uz = -n[0];
    const c = this.pt(cx, cy, cz);
    if (!SANS_POI.test(key)) POIS.push([Math.round(c[0] * 10) / 10, Math.round(c[2] * 10) / 10, key]);
    const P = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([a, b]) => [c[0] + ux * a, c[1] + b, c[2] + uz * a]);
    this.b.face(P, n, WHITE, M.sign, [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]);
  }
}

// ---------------------------------------------------------------- the town
function buildGround(B) {
  const TYPE = [[M.soil, CONC], [M.field, CONC], [M.pavers, CONC], [M.lawn, GREEN], [M.farm, GREEN], [M.water, lin('#3d6b57')], [M.yard, CONC], [M.track, TERRA], [M.water, lin('#2aa6c9')], [M.lawn, GREEN]];
  MAP.areas.forEach(([t, f], i) => {
    const [mat, col] = TYPE[t];
    // later areas lie a hair higher; the playing field and the pool above their surrounds
    const y = t === 1 ? -0.055 : t === 8 ? -0.045 : -0.12 + (i % 40) * 0.0011;
    B.poly(pairs(f), y, col, mat, (i * 0.137) % 1);
  });
  // full driving-loop asphalt base under the dynamic road ribbon so the road stays visible everywhere around town (including Tiranga Chowk / Khau Galli)
  {
    const R = MAP.route, loopPts = [];
    for (let i = 0; i < MAP.n; i++) loopPts.push([R[i * 3], R[i * 3 + 1]]);
    loopPts.push([R[0], R[1]]);
    B.sansDalle = true;
    B.ribbon(loopPts, 7.6, -0.025, 0);
    B.sansDalle = false;
  }
  MAP.roads.forEach(([half, kind, f], i) => B.ribbon(pairs(f), half, -0.012 - kind * 0.006 - (i % 5) * 0.0006, kind));
}

function buildHouse(B, h, rnd, near, signKey) {
  const [x, z, a, w, d, floors, kind, ci, seed] = h;
  const F = B.frame(x, z, a), col = kind === 2 ? [CREAM, lin('#d8c9a4'), lin('#e9e4d8')][ci % 3] : HOUSE[ci % HOUSE.length];
  const H = floors * 3.2 + 0.9, mat = kind === 2 ? M.gov : M.house, front = kind === 0 ? M.shop : mat;
  // some older single-storey houses keep their pitched roof of clay tiles
  const tuiles = kind === 1 && floors === 1 && seed < 0.55;
  F.box(0, 0, 0, w, tuiles ? 3.0 : H, d, col, mat, { front, seed, topMat: M.roof, topCol: CONC });
  if (tuiles) {
    const y0 = 3.0, y1 = 3.0 + d * 0.24, e = d / 2 + 0.45, half = w / 2 + 0.2, slope = Math.hypot(e, y1 - y0 + 0.1);
    for (const s of [-1, 1]) B.face([F.pt(-half, y0 - 0.1, s * e), F.pt(half, y0 - 0.1, s * e), F.pt(half, y1, 0), F.pt(-half, y1, 0)], F.dir(0, e / slope, s * (y1 - y0) / slope), CONC, M.roofTile, [[0, 0], [half * 2, 0], [half * 2, slope], [0, slope]], half * 2, slope, seed);
    for (const s of [-1, 1]) B.face([F.pt(s * w / 2, y0, d / 2), F.pt(s * w / 2, y0, -d / 2), F.pt(s * w / 2, y1 - 0.08, 0)], F.dir(s, 0, 0), col, M.plain, [[0, 0], [d, 0], [d / 2, y1 - y0]], d, y1 - y0, seed);
    F.tube([-half, y1 + 0.02, 0], [half, y1 + 0.02, 0], 0.11, 0.11, lin('#8a3f26'), M.plain, 6);
    return;
  }
  if (near > 1) return;
  // the stair head and the water tanks on the terrace
  if (floors > 1 || rnd() < 0.5) F.box(w * (rnd() - 0.5) * 0.5, H - 0.9, -d * 0.22, Math.min(2.6, w * 0.4), 2.7, Math.min(2.8, d * 0.35), col, M.plain, { seed: rnd(), topMat: M.roof, topCol: CONC });
  for (let i = 0, n = Math.floor(rnd() * 2.4); i < n; i++) {
    const tx = (rnd() - 0.5) * (w - 2), tz = (rnd() - 0.5) * (d - 2);
    F.cyl(tx, H - 0.9, tz, 0.55, 0.55, 1.35, rnd() < 0.7 ? DARK : lin('#d9d3c4'), M.metal, 8);
    F.ball(tx, H + 0.45, tz, 0.55, 0.22, 0.55, DARK, M.metal, 8, 2, 0);
  }
  // parapet, walls on three sides above the terrace
  const pc = [col[0] * 1.08, col[1] * 1.08, col[2] * 1.08];
  F.box(0, H - 0.12, d / 2 - 0.08, w + 0.14, 0.24, 0.22, pc);
  if (near > 0) {
    // seen from further off: one slab line across the front is enough
    F.box(0, 3.15, d / 2 + 0.2, w - 0.2, 0.14, 0.45, pc, M.plain, { bottom: true });
    return;
  }
  F.box(-w / 2 + 0.06, H - 0.9, 0, 0.14, 0.95, d, col); F.box(w / 2 - 0.06, H - 0.9, 0, 0.14, 0.95, d, col); F.box(0, H - 0.9, -d / 2 + 0.06, w, 0.95, 0.14, col);
  // sunshade slabs (chajja) on every floor, a balcony with its grill on some
  const balc = floors > 1 && rnd() < 0.55;
  for (let f = 1; f < floors; f++) F.box(0, f * 3.2 - 0.12, d / 2 + 0.28, w - 0.15, 0.14, 0.62, pc, M.plain, { bottom: true });
  if (balc) {
    const bw = w * (0.45 + rnd() * 0.45), bx = (rnd() - 0.5) * (w - bw);
    for (let f = 1; f < floors; f++) {
      F.box(bx, f * 3.2 - 0.02, d / 2 + 0.62, bw, 0.12, 1.15, pc, M.plain, { bottom: true });
      F.box(bx, f * 3.2 + 0.1, d / 2 + 1.17, bw, 0.95, 0.04, IRON, M.rail, { top: false });
    }
  }
  if (kind === 0) {
    // the shop's tin awning and its signboard
    if (rnd() < 0.6) {
      const aw = w * (0.5 + rnd() * 0.5), ax = (rnd() - 0.5) * (w - aw), tint = [TIN, lin('#2f6c9c'), lin('#a8442a'), lin('#356b46')][Math.floor(rnd() * 4)];
      const P = [F.pt(ax - aw / 2, 3.0, d / 2 + 0.05), F.pt(ax + aw / 2, 3.0, d / 2 + 0.05), F.pt(ax + aw / 2, 2.55, d / 2 + 1.35), F.pt(ax - aw / 2, 2.55, d / 2 + 1.35)];
      B.face(P, F.dir(0, 0.945, 0.327), tint, M.tin, [[0, 0], [aw, 0], [aw, 1.4], [0, 1.4]], aw, 1.4, rnd());
    }
    if (signKey) { const sw = Math.min(w - 0.5, 5.4); F.sign((rnd() - 0.5) * Math.max(0, w - sw - 0.4), 3.08, d / 2 + 0.66, sw, sw * SH / SW, signKey); }
  }
  if (rnd() < 0.07) {      // a saffron flag on a bamboo pole
    const fx = (rnd() - 0.5) * (w - 1);
    F.cyl(fx, H, d / 2 - 0.4, 0.035, 0.025, 2.6, IRON, M.metal, 5);
    B.face([F.pt(fx, H + 2.55, d / 2 - 0.4), F.pt(fx + 1.0, H + 2.25, d / 2 - 0.4), F.pt(fx, H + 1.95, d / 2 - 0.4)], F.dir(0, 0, 1), SAFFRON, M.plain, null);
  }
}

function routeIndex() {
  const R = MAP.route, g = new Map();
  for (let i = 0; i < MAP.n; i++) { const k = Math.floor(R[i * 3] / 40) + ',' + Math.floor(R[i * 3 + 1] / 40); if (!g.has(k)) g.set(k, []); g.get(k).push(i); }
  return (x, z, reach = 130) => {
    let best = reach * reach;
    const n = Math.ceil(reach / 40), cx = Math.floor(x / 40), cz = Math.floor(z / 40);
    for (let i = cx - n; i <= cx + n; i++) for (let j = cz - n; j <= cz + n; j++) for (const k of g.get(i + ',' + j) || []) {
      const dx = R[k * 3] - x, dz = R[k * 3 + 1] - z, d = dx * dx + dz * dz; if (d < best) best = d;
    }
    return Math.sqrt(best);
  };
}

function buildHouses(B) {
  const rnd = rng32(2901), dist = routeIndex();
  let n = 0;
  for (const h of MAP.buildings) {
    const d = dist(h[0], h[1]), near = d < 30 ? 0 : d < 85 ? 1 : 2;
    const sign = near === 0 && h[6] === 0 && rnd() < 0.62 ? SHOP_SIGNS[n++ % SHOP_SIGNS.length] : null;
    buildHouse(B, h, rnd, near, sign);
  }
}

// Ladders up to the roofs on some buildings, and jetpack pads (walk in to get a jetpack and fly over the town)
function buildEchelles(B) {
  const dist = routeIndex(), poses = [];
  for (const h of MAP.buildings) {
    const [x, z, a, w, d, floors, kind] = h;
    if (kind === 2 || floors < 2 || w < 6 || dist(x, z, 60) > 38) continue;
    if (poses.some((p) => Math.hypot(p[0] - x, p[1] - z) < 90)) continue;
    poses.push([x, z]);
    const F = B.frame(x, z, a), H = floors * 3.2 + 0.9, lx = w / 2 - 0.9, lz = d / 2 + 0.3;
    for (const s of [-0.28, 0.28]) F.box(lx + s, 0, lz, 0.05, H + 1.0, 0.05, IRON, M.metal, { noSolid: true });
    for (let y = 0.35; y < H + 0.9; y += 0.42) F.box(lx, y, lz, 0.56, 0.04, 0.05, IRON, M.metal, { noSolid: true });
    F.box(lx, H + 0.9, lz, 0.7, 0.06, 0.06, lin('#e0b020'), M.metal, { noSolid: true });
    const p = F.pt(lx, 0, lz + 0.45);
    ECHELLES.push({ x: p[0], z: p[2], a, top: H });
    // bench on the roof near the front edge, facing the street/view
    const bx = -w * 0.12, bz = d / 2 - 1.05;
    for (const sx of [-0.62, 0.62]) { F.cyl(bx + sx, H, bz - 0.14, 0.04, 0.04, 0.44, IRON, M.metal, 6); F.cyl(bx + sx, H, bz + 0.14, 0.04, 0.04, 0.44, IRON, M.metal, 6); F.box(bx + sx, H + 0.44, bz - 0.19, 0.05, 0.46, 0.05, IRON, M.metal, { noSolid: true }); }
    F.box(bx, H + 0.42, bz, 1.55, 0.07, 0.44, lin('#8a5a30'), M.plain, { noSolid: true });
    F.box(bx, H + 0.68, bz - 0.19, 1.55, 0.34, 0.06, lin('#8a5a30'), M.plain, { noSolid: true });
    const bp = F.pt(bx, 0, bz);
    BENCHES.push({ x: bp[0], y: H, z: bp[2], a });
  }
  const R = MAP.route, ds = MAP.L / MAP.n, pads = [[0, 0]];
  for (const [s, side] of [[150, 1], [520, -1], [760, 1], [1060, -1], [1400, 1], [1800, -1], [2200, 1], [2650, -1], [2850, 1]]) {
    const i = Math.floor(s / ds) % MAP.n, th = R[i * 3 + 2];
    pads.push([R[i * 3] + Math.cos(th) * side * 9.6, R[i * 3 + 1] - Math.sin(th) * side * 9.6]);
  }
  for (const [x, z] of pads) {
    const F = B.frame(x, z, 0), ORANGE = [1.0, 0.55, 0.1], CYAN = [0.25, 0.9, 1.0];
    F.cyl(0, 0, 0, 1.2, 1.2, 0.12, lin('#0b3a4a'), M.plain, 20); F.cyl(0, 0.12, 0, 1.0, 1.0, 0.05, CYAN, M.lamp, 20);
    F.cyl(0, 0.17, 0, 0.14, 0.14, 0.7, DARK, M.metal, 6);
    F.box(0, 0.9, 0, 0.62, 0.85, 0.34, lin('#30343a'), M.metal, { noSolid: true });
    for (const s of [-0.2, 0.2]) { F.cyl(s, 0.85, 0.22, 0.13, 0.13, 0.9, lin('#c4161c'), M.metal, 8); F.cyl(s, 0.5, 0.22, 0.1, 0.03, 0.4, ORANGE, M.lamp, 6); }
    F.cyl(0, 1.9, 0, 0.05, 0.05, 8, CYAN, M.lamp, 6);
    FUSEES.push({ x, z });
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// EASTER EGG: Tanga Chowk Road with the Natraj Music Academy studio, rebuilt from 14 Street View looks (Nov 2025) taken along the road
// and the satellite map. The street is a real 11 m road that runs west-east from City Police Chowk (obelisk roundabout, 57 m to the
// west) past the studio; Ram Mandir Road leaves it to the north 18 m east of the pin. Shops on both sides, no setback:
//   north row (fronts look south), west to east: ADARSH SPORTS & TOYS in a four-storey concrete frame whose floors step back; then the
//     unfinished concrete block with Puja, Aasha Plastic & Crockery, Kanhaiya Traders and the big green Parag Agro board over a yellow
//     shutter, the Natraj studio hanging a floor above; an old brown tin-roofed building behind a rust grill; the mouth of Ram Mandir
//     Road; a green three-storey block, a tall white and orange corner block, the glass-fronted Madame & Mart with bikes in front
//   south row (fronts look north): a tall grey block with brown grilled windows and a red-orange lorry parked in front of it, the
//     Assam Tea Company stall, a shuttered grey building, an orange-awning block with a red stair rail, Gulam Hussain's purple shutters,
//     Shri Balaji Traders under a tarpaulin, the Shoe Street board, a long line of red shutters
// Coordinates below use the easting e = -x (the map is mirrored), so e grows eastwards.
function buildAcademie(B) {
  const X = OEUF.x, ZR = -411.4, ZN = ZR + 5.6, ZS = ZR - 5.6;      // road axis and the two shop-front lines
  const BETON = lin('#9c9890'), PLAT = lin('#b9b3a6'), GRIS = lin('#a39f98'), RILL = lin('#8a4a2a'), TOLE = lin('#d2531a'), BRIQ = lin('#b9805a');
  const rnd = rng32(4417);
  // a block on one side of the road, between the eastings e0 and e1, D deep, its front on the shop-front line
  const bloc = (side, e0, e1, D) => {
    const N = side === 'N', ec = (e0 + e1) / 2, F = B.frame(-ec, N ? ZN + D / 2 : ZS - D / 2, N ? Math.PI : 0);
    if (D > 1) EMPREINTES.push([F.x, F.z, e1 - e0, D]);
    return { F, W: e1 - e0, D, front: D / 2, ec, N, lx: (e) => (N ? e - ec : ec - e) };
  };
  const volet = (R, e, w, h, col, y = 0.1) => R.F.box(R.lx(e), y, R.front + 0.05, w, h, 0.07, lin(col), M.plain, { noSolid: true });
  const board = (R, e, y, w, key, z = 0.3) => R.F.sign(R.lx(e), y, R.front + z, w, w * SH / SW, key);
  const plein = (R, H) => { const p = R.F.pt(0, 0, 0); B.solids.push([p[0], p[2], R.F.a, R.W / 2, R.D / 2, H]); };
  const poteaux = (F, xs, zs, y0, h, col) => { for (const x of xs) for (const z of zs) F.box(x, y0, z, 0.4, h, 0.4, col, M.plain, { noSolid: true }); };
  const marches = (R, e, w, n = 2) => { for (let k = 0; k < n; k++) R.F.box(R.lx(e), 0, R.front + 0.25 + (n - k) * 0.3, w, 0.17 * (k + 1), 0.3, lin('#a89c88'), M.stone, { noSolid: true }); };
  const auvent = (R, e, w, y, col, dep = 1.3) => R.F.box(R.lx(e), y, R.front + dep / 2, w, 0.07, dep, lin(col), M.tin, { noSolid: true });
  // the unfinished concrete frame: ground floor shops, then open floors (slab, columns, a few brick infills, rebar on top)
  const ossature = (R, floors, H0, retrait) => {
    const F = R.F, W = R.W, D = R.D;
    F.box(0, 0, 0, W, H0, D, PLAT, M.house, { front: M.shop, topMat: M.roof, topCol: CONC });
    for (let f = 1; f < floors; f++) {
      const dep = D - retrait * f, cz = -retrait * f / 2, zf = cz + dep / 2 - 0.3;
      F.box(0, f * H0 - 0.1, cz, W + (retrait ? 0 : 0.4), 0.34, dep, BETON, M.plain, { noSolid: true });
      const n = Math.max(2, Math.round(W / 4.2));
      poteaux(F, Array.from({ length: n + 1 }, (_, i) => -W / 2 + 0.3 + i * (W - 0.6) / n), [zf, cz - dep / 2 + 0.3], f * H0 + 0.24, H0 - 0.34, BETON);
      for (let k = 0; k < n; k++) if (rnd() < 0.5) F.box(-W / 2 + 0.3 + (k + 0.5) * (W - 0.6) / n, f * H0 + 0.24, cz - dep / 2 + 0.3, (W - 0.6) / n - 0.4, 1.4 + rnd() * 1.4, 0.22, BRIQ, M.plain, { noSolid: true });
      F.box(0, f * H0 + 0.24, cz - dep / 2 + 0.12, W, H0 - 0.34, 0.22, lin('#a9a59c'), M.plain, { noSolid: true });
    }
    const top = floors * H0, dep = D - retrait * floors;
    F.box(0, top - 0.1, -retrait * floors / 2, W + (retrait ? 0 : 0.4), 0.34, dep, BETON, M.plain, { noSolid: true });
    for (let k = 0; k < 18; k++) F.cyl(-W / 2 + 0.5 + (k % 6) * (W - 1) / 5, top + 0.24, -dep / 2 + 1.0 + Math.floor(k / 6) * dep / 3, 0.014, 0.014, 1.2, lin('#5a3a2a'), M.metal, 4);
    return top + 0.35;
  };
  // a solid plastered block, floors of grilled windows
  const bloc4 = (R, floors, col, H0 = 3.4, win = '#5a3a2a', cols = 4) => {
    const F = R.F, W = R.W, H = floors * H0;
    F.box(0, 0, 0, W, H, R.D, col, M.house, { front: M.shop, topMat: M.roof, topCol: CONC });
    for (let f = 1; f < floors; f++) {
      F.box(0, f * H0 - 0.08, R.front + 0.25, W + 0.2, 0.18, 0.55, lin('#a9a59c'), M.plain, { noSolid: true });
      for (let k = 0; k < cols; k++) { const x = -W / 2 + (k + 0.5) * W / cols; F.box(x, f * H0 + 0.7, R.front + 0.04, 1.35, 1.35, 0.06, lin(win), M.plain, { noSolid: true }); for (const g of [-0.34, 0.34]) F.box(x + g, f * H0 + 0.7, R.front + 0.075, 0.05, 1.35, 0.03, DARK, M.metal, { noSolid: true }); }
    }
    F.box(0, H, 0, W + 0.3, 0.6, R.D + 0.3, PLAT, M.plain, { noSolid: true });
    plein(R, H + 0.6);
    return H + 0.6;
  };

  // =================================================== NORTH ROW
  // ---- ADARSH SPORTS & TOYS : the four-storey frame whose floors step back
  {
    const R = bloc('N', 405.5, 427.5, 20), top = ossature(R, 4, 3.4, 1.2), cols = ['#d9d2c2', '#ece6d8', '#cdbf9e', '#d9d2c2', '#9a9a96', '#ece6d8', '#d9d2c2'];
    for (let k = 0; k < 7; k++) volet(R, 406.9 + k * 3.0, 2.7, 2.8, cols[k]);
    board(R, 414.2, 3.05, 4.9, 'adarsh');
    plein(R, top);
  }
  // ---- NATRAJ MUSIC ACADEMY COMPLEX : finished 4-storey commercial & recording studio building
  let roof = 0, Rc;
  {
    const R = Rc = bloc('N', 427.5, 450, 20), F = R.F, H = 4 * 3.4, top = roof = H + 0.16;
    F.box(0, 0, 0, R.W, H, R.D, lin('#e5dcc8'), M.house, { front: M.shop, topMat: M.roof, topCol: CONC });
    for (const x of [-R.W / 2 + 0.45, -R.W / 6, R.W / 6, R.W / 2 - 0.45]) F.box(x, 3.3, R.front + 0.14, 0.55, H - 3.3, 0.28, lin('#6e242a'), M.plain, { noSolid: true });
    for (let f = 1; f <= 3; f++) {
      const fy = f * 3.4;
      F.box(0, fy - 0.12, R.front + 0.28, R.W + 0.3, 0.24, 0.65, lin('#c9bfa8'), M.stone, { noSolid: true });
      for (let k = 0; k < 6; k++) {
        const wx = -R.W / 2 + (k + 0.5) * (R.W / 6);
        F.box(wx, fy + 0.75, R.front + 0.05, 2.3, 1.75, 0.08, lin('#1c2a38'), M.glass, { noSolid: true });
        F.box(wx, fy + 0.75, R.front + 0.09, 0.08, 1.75, 0.04, lin('#b8bcc2'), M.metal, { noSolid: true });
        F.box(wx, fy + 2.52, R.front + 0.24, 2.55, 0.12, 0.46, lin('#b8afa0'), M.stone, { noSolid: true });
      }
    }
    F.box(0, H, -R.D / 2 + 0.2, R.W, 0.95, 0.32, lin('#d6ccb6'), M.stone, { noSolid: true });
    F.box(-R.W / 2 + 0.2, H, 0, 0.32, 0.95, R.D, lin('#d6ccb6'), M.stone, { noSolid: true });
    F.box(R.W / 2 - 0.2, H, 0, 0.32, 0.95, R.D, lin('#d6ccb6'), M.stone, { noSolid: true });
    F.box(-R.W / 2 + 2.8, H, -R.D / 2 + 2.6, 4.2, 2.7, 3.8, lin('#dcd2be'), M.house, { topMat: M.roof, topCol: CONC });
    F.box(0, H - 0.15, R.front + 0.22, R.W, 0.55, 0.26, lin('#4a0f1c'), M.plain, { noSolid: true });
    board(R, 438.8, H + 0.4, 11.5, 'natraj1', 0.32);
    // Puja Cloth Centre : red frame round a cream shutter
    volet(R, 430.9, 3.4, 2.7, '#e9e2d0'); for (const e of [429.0, 432.8]) R.F.box(R.lx(e), 0, R.front + 0.12, 0.3, 3.1, 0.3, lin('#b3231c'), M.plain, { noSolid: true });
    R.F.box(R.lx(430.9), 2.95, R.front + 0.12, 4.0, 0.7, 0.3, lin('#b3231c'), M.plain, { noSolid: true }); board(R, 430.9, 3.0, 3.4, 'puja', 0.32);
    // Aasha Plastic & Crockery : green board, two folding shutters, brown steps
    volet(R, 436.1, 4.6, 2.7, '#cfc6b0'); board(R, 436.1, 3.0, 4.8, 'aasha', 0.3); marches(R, 436.1, 2.6); auvent(R, 436.1, 4.9, 3.0, '#6b3a2a', 0.5);
    // Kanhaiya Traders : red board over grey-white shutters
    volet(R, 441.2, 4.2, 2.7, '#d6d3cb'); board(R, 441.2, 3.0, 4.2, 'kanhaiya', 0.3);
    // Parag Agro Agencies : the big green board over a yellow shutter, a blue shutter on one side, a rust door on the other
    volet(R, 446.0, 3.0, 2.9, '#e6b422'); volet(R, 443.7, 1.8, 2.9, '#2f5fa0'); volet(R, 448.4, 1.8, 2.9, '#8a4a2a');
    board(R, 446.0, 3.05, 5.2, 'parag', 0.28); marches(R, 446.0, 5.2, 3);
    R.F.box(R.lx(446.0), 0, R.front + 1.1, 6.0, 0.16, 1.4, CONC, M.stone, { noSolid: true });
    // the studio : its hoarding hangs from the first slab, right above the Parag Agro shop (the Maps pin sits here)
    board(R, 446.8, 3.6, 6.4, 'natrajstudio', 0.35);
    R.F.box(R.lx(446.8), 3.3, R.front + 0.2, 6.6, 0.12, 0.3, lin('#2a2a2e'), M.metal, { noSolid: true });
    plein(R, top);
  }
  // the roof : a hidden helipad and a small helicopter, a gold beam so the spot can be seen from across town
  {
    const F = Rc.F, top = roof, P = F.pt(Rc.lx(441), top, -3.0);
    OEUF.heli = { x: P[0], z: P[2], y: P[1] };
    // (l'hélicoptère lui-même n'est plus dessiné ici : c'est une vraie machine, voir helico.js et gunship.js, qui se pose sur cette plate-forme)
    const G = B.frame(P[0], P[2], 0.4);
    G.cyl(0, P[1] - 0.02, 0, 2.7, 2.7, 0.06, lin('#2a2a30'), M.plain, 24); G.cyl(0, P[1] + 0.04, 0, 2.2, 2.2, 0.02, lin('#e0b020'), M.plain, 24);
    G.cyl(0, P[1], 0, 0.1, 0.1, 70, [1.0, 0.85, 0.3], M.lamp, 6);
    for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 1.6 + (k % 3) * 0.7; G.box(Math.cos(a) * r, P[1] + 4 + k * 1.7, Math.sin(a) * r, 0.5, 0.5, 0.5, [1.0, 0.82, 0.25], M.lamp, { noSolid: true }); }
    // a steel ladder up the front of the block at its west end, from the pavement
    const lxL = Rc.lx(428.0), L = F.pt(lxL, 0, Rc.front + 0.35);
    for (const s of [-0.28, 0.28]) F.box(lxL + s, 0, Rc.front + 0.35, 0.05, top + 1.0, 0.05, IRON, M.metal, { noSolid: true });
    for (let y = 0.35; y < top + 0.9; y += 0.42) F.box(lxL, y, Rc.front + 0.35, 0.56, 0.04, 0.05, IRON, M.metal, { noSolid: true });
    const q = F.pt(lxL, 0, Rc.front + 0.85);
    ECHELLES.push({ x: q[0], z: q[2], a: F.a, top });
  }
  // ---- the old brown building behind a rust iron grill (Street View: pillars, a grill gate, tin roof with dormers)
  {
    const R = bloc('N', 450, 462.4, 16), F = R.F, H = 5.4;
    F.box(0, 0, 0, R.W, H, R.D, lin('#8f6c52'), M.house, { front: M.shop, topMat: M.roof, topCol: lin('#6a4a38') });
    for (const e of [452.6, 455.8, 459.0]) volet(R, e, 2.7, 2.6, '#7a4a2e');
    // pitched tin roof, ridge along the road, three dormers
    const y0 = H, y1 = H + 2.0, e = R.D / 2 + 0.5, half = R.W / 2 + 0.3, slope = Math.hypot(e, y1 - y0);
    for (const s of [-1, 1]) B.face([F.pt(-half, y0 - 0.05, s * e), F.pt(half, y0 - 0.05, s * e), F.pt(half, y1, 0), F.pt(-half, y1, 0)], F.dir(0, e / slope, s * (y1 - y0) / slope), lin('#8d7a6a'), M.tin, [[0, 0], [half * 2, 0], [half * 2, slope], [0, slope]], half * 2, slope, 0.4);
    for (const x of [-4, 0, 4]) { F.box(x, H + 0.2, R.front - 1.4, 1.4, 1.3, 1.2, lin('#8f6c52'), M.plain, { noSolid: true }); F.box(x, H + 0.5, R.front - 0.78, 0.7, 0.6, 0.05, DARK, M.glass, { noSolid: true }); }
    // the grill wall on its west flank: brick pillars, rust bars
    const G = bloc('N', 450.0, 455.0, 0.45), g = G.F;
    g.box(0, 0, 0.0, 5, 0.7, 0.45, lin('#8a6a50'), M.house); g.box(0, 0.7, 0, 5, 1.6, 0.05, RILL, M.rail, { top: false });
    for (const x of [-2.4, 0, 2.4]) g.box(x, 0, 0, 0.45, 2.7, 0.45, lin('#7a5a44'), M.house);
    plein(R, H + 2);
  }
  // ---- Ram Mandir Road leaves to the north (the generated lane, 5 m wide); a pan kiosk stands at its east corner
  {
    const K = bloc('N', 468.2, 471.2, 2.6), F = K.F;
    F.box(0, 0, 0, K.W, 2.5, K.D, lin('#3c7a8a'), M.plain, { front: M.shop }); F.box(0, 2.5, 0, K.W + 0.4, 0.1, K.D + 0.4, lin('#c4552a'), M.tin, { noSolid: true });
  }
  // ---- the green three-storey block with balconies, then the tall white and orange corner block
  {
    const R = bloc('N', 471.2, 481.5, 18), F = R.F, top = bloc4(R, 3, lin('#a9c9ae'), 3.4, '#4a5a4a', 3);
    for (let f = 1; f < 3; f++) { F.box(0, f * 3.4, R.front + 0.7, R.W - 0.4, 0.14, 1.4, lin('#e6e1d4'), M.plain, { noSolid: true }); F.box(0, f * 3.4 + 0.14, R.front + 1.35, R.W - 0.4, 0.95, 0.05, IRON, M.rail, { top: false, noSolid: true }); }
    for (const e of [473.2, 476.4, 479.6]) volet(R, e, 2.8, 2.7, ['#b9b3a6', '#8d969c', '#b9b3a6'][Math.round(rnd() * 2)]);
    marches(R, 476.4, 3.0, 3);
  }
  {
    const R = bloc('N', 481.5, 491.8, 18), F = R.F, top = bloc4(R, 4, lin('#ece7dc'), 3.4, '#6a6a68', 3);
    F.box(R.lx(491.2), 0, 0, 1.2, top, R.D + 0.2, lin('#c4552a'), M.plain, { noSolid: true });
    F.box(R.lx(481.9), 0, 0, 0.5, top, R.D + 0.2, lin('#c4552a'), M.plain, { noSolid: true });
    for (const e of [484.2, 487.6]) volet(R, e, 3.0, 2.8, '#c6c4be');
    auvent(R, 486, 8.4, 3.05, '#9a968c', 1.0);
  }
  // ---- Madame & Mart : the glass-fronted store, a stack of bikes before it
  {
    const R = bloc('N', 491.8, 503.5, 18), F = R.F;
    F.box(0, 0, 0, R.W, 7.2, R.D, lin('#d9d5ca'), M.house, { front: M.shop, topMat: M.roof, topCol: CONC });
    F.box(0, 0.1, R.front + 0.04, R.W - 1.2, 3.0, 0.07, lin('#9fc0cf'), M.glass, { noSolid: true });
    F.box(0, 3.1, R.front + 0.2, R.W - 0.6, 1.5, 0.3, lin('#1f4f66'), M.plain, { noSolid: true }); board(R, 497.6, 3.15, 7.4, 'madame', 0.38);
    F.box(0, 5.0, R.front + 0.04, R.W - 1.0, 1.7, 0.06, lin('#5d7288'), M.glass, { noSolid: true });
    plein(R, 7.4);
    const bk = B.frame(0, 0, 0);
    for (let k = 0; k < 4; k++) bike(bk, -(494.6 + k * 1.1), ZN - 1.3 - (k % 2) * 0.15, 0.05 + (k % 2) * 0.12, lin(['#161618', '#8c1c14', '#16306a', '#9aa0a4'][k]));
  }
  // ---- the great tree at the north-east corner of the road
  { const T = B.frame(-505.5, ZN + 0.9, 0); T.cyl(0, 0, 0, 0.55, 0.38, 5.2, lin('#5a4030'), M.plain, 8); T.ball(0, 7.2, 0, 6.4, 3.6, 6.4, lin('#3f6b2e'), M.leaf, 10, 6); T.ball(-3, 6.4, 1.2, 4, 2.6, 4, lin('#456f33'), M.leaf, 9, 5); }

  // =================================================== SOUTH ROW
  // ---- the tall grey block with brown grilled windows (the lorry stands before it)
  {
    const R = bloc('S', 408, 436, 20), F = R.F, top = bloc4(R, 4, lin('#a39f98'), 3.4, '#6a4a34', 6);
    for (const e of [410.4, 415.4, 421.0, 427.0, 432.6]) volet(R, e, 3.4, 2.7, '#d9d2c2');
    F.box(0, 0.1, R.front + 0.05, 0.4, 3.0, 0.08, lin('#8a6a50'), M.plain, { noSolid: true });
    camion(B, -424.5, ZS + 2.0, -Math.PI / 2);
  }
  // ---- the Assam Tea Company stall at its east end
  {
    const T = bloc('S', 436.8, 441.6, 3.2), F = T.F;
    F.box(0, 0, 0, T.W, 2.7, T.D, lin('#b0a898'), M.house, { front: M.shop, topMat: M.roof, topCol: CONC });
    F.box(0, 0.9, T.front + 0.4, T.W - 0.6, 0.1, 0.9, lin('#e8e0d0'), M.plain, { noSolid: true });
    board(T, 439.2, 2.2, 4.3, 'assam', 0.08);
    F.cyl(1.6, 0, T.front + 1.0, 0.18, 0.18, 0.5, lin('#2e6fb0'), M.plain, 8); F.cyl(-1.3, 0, T.front + 1.3, 0.3, 0.3, 0.7, lin('#d9a21a'), M.plain, 8);
    for (let k = 0; k < 3; k++) F.box(-0.6 + k * 0.9, 0, T.front + 1.9, 0.5, 0.45, 0.5, lin('#e6b422'), M.plain, { noSolid: true });      // yellow plastic stools
    plein(T, 2.7);
  }
  // ---- the shuttered grey building
  {
    const R = bloc('S', 441.6, 452, 16), F = R.F, top = bloc4(R, 2, lin('#a39f98'), 3.4, '#5d7288', 3);
    volet(R, 446.8, 6.0, 3.0, '#d9d2c2'); F.box(R.lx(446.8), 3.3, R.front + 0.04, 6.6, 0.5, 0.06, lin('#9a968c'), M.plain, { noSolid: true });
  }
  // ---- the orange awning block with the red stair rail and white railing
  {
    const R = bloc('S', 452, 458.4, 16), F = R.F;
    bloc4(R, 4, lin('#a8a49c'), 3.4, '#5d7288', 2);
    auvent(R, 455.2, 6.2, 2.95, '#d2531a', 1.4); R.F.box(R.lx(455.2), 0.3, R.front + 1.35, 5.8, 0.14, 0.14, TOLE, M.metal, { noSolid: true });
    volet(R, 455.2, 4.6, 2.6, '#d9d2c2'); marches(R, 455.2, 4, 3);
    for (let k = 0; k < 4; k++) F.box(R.lx(452.4) + 0.0, 0.2 + k * 0.17, R.front + 0.6 + k * 0.5, 0.06, 1.0, 0.06, lin('#c4161c'), M.metal, { noSolid: true });
  }
  // ---- Gulam Hussain: purple and maroon shutters
  {
    const R = bloc('S', 458.4, 468.4, 14), F = R.F, top = bloc4(R, 2, lin('#b9b3a6'), 3.6, '#5d7288', 3);
    ['#6a3a6a', '#7a2a3a', '#6a3a6a'].forEach((c, i) => volet(R, 460.0 + i * 3.2, 2.9, 2.8, c)); board(R, 463.2, 3.1, 4.8, 'husain', 0.35);
    auvent(R, 463.4, 9.6, 3.0, '#8d969c', 0.9);
    const bk = B.frame(0, 0, 0);
    for (const [e, dz, ya, c] of [[459.6, 1.6, 1.5, '#161618'], [462.0, 2.0, 1.7, '#8c1c14'], [466.0, 1.7, 1.4, '#9aa0a4']]) bike(bk, -e, ZS + 0.8 + (dz - 1.6) * 0.5, ya, lin(c));
  }
  // ---- Shri Balaji Traders (pink shutters, tarpaulin awning, the blue kiosk) and the Shoe Street board
  {
    const R = bloc('S', 468.4, 480, 14), F = R.F, top = bloc4(R, 2, lin('#bdb7aa'), 3.4, '#6a5a4a', 3);
    volet(R, 471.0, 2.7, 2.6, '#c97d86'); volet(R, 474.0, 2.7, 2.6, '#c97d86'); board(R, 472.5, 3.0, 5.6, 'balaji', 0.5);
    auvent(R, 472.5, 6.2, 2.9, '#5b6a4a', 1.5);
    F.box(R.lx(477.2), 0, R.front + 0.4, 1.3, 2.2, 0.8, lin('#2f6fa8'), M.plain); volet(R, 479.0, 2.1, 2.6, '#9aa0a4');
  }
  {
    const R = bloc('S', 480, 503.5, 14), F = R.F, top = bloc4(R, 2, lin('#b7b1a4'), 3.4, '#6a5a4a', 7);
    ['#8a2a2a', '#9aa0a4', '#8a2a2a', '#8a2a2a', '#b9b3a6', '#8a2a2a', '#9aa0a4'].forEach((c, i) => volet(R, 481.4 + i * 3.1, 2.8, 2.7, c));
    board(R, 484.0, 3.0, 5.6, 'shoestreet', 0.4); board(R, 493.4, 3.05, 6.2, 'assam', 0.35);
    auvent(R, 493.4, 9.0, 2.9, '#a8442a', 1.0); auvent(R, 484.0, 6.0, 2.9, '#4a4a4a', 0.9);
  }
  // =================================================== THE STREET ITSELF
  const bk = B.frame(0, 0, 0);
  for (const [e, z, ya, c] of [[463, ZN - 0.5, 1.5, '#16306a'], [426.5, ZN - 0.9, 1.6, '#8c1c14'], [411, ZS + 0.7, -1.5, '#161618']]) bike(bk, -e, z, ya, lin(c));
  // electric poles with their wires over the road, a yellow signal on the pole at the chowk end
  const pole = (e, z, h = 8.2) => { const P = B.frame(-e, z, 0); P.cyl(0, 0, 0, 0.14, 0.1, h, lin('#8a8a86'), M.metal, 6); P.box(0, h - 0.4, 0, 1.9, 0.09, 0.09, IRON, M.metal, { noSolid: true }); return [-e, z, h]; };
  const poles = [pole(419, ZN - 0.4), pole(447.5, ZN - 0.4), pole(484, ZN - 0.4), pole(430, ZS + 0.4), pole(466, ZS + 0.4), pole(500, ZS + 0.4)];
  for (let i = 0; i < poles.length; i++) for (let j = i + 1; j < poles.length; j++) {
    const a = poles[i], b = poles[j], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (d < 40 && d > 8) for (const dy of [0.0, -0.3]) B.tube([a[0], a[2] - 0.45 + dy, a[1]], [b[0], b[2] - 0.75 + dy, b[1]], 0.012, 0.012, DARK, M.metal, 3);
  }
  { const S = B.frame(-413.2, ZS + 0.5, 0); S.cyl(0, 0, 0, 0.1, 0.08, 5.2, lin('#d6a91a'), M.metal, 6); for (let k = 0; k < 3; k++) S.box(0.34, 3.4 + k * 0.6, 0.0, 0.34, 0.52, 0.3, DARK, M.plain, { noSolid: true }); S.box(0.34, 4.45, 0.0, 0.1, 0.1, 0.1, [0.15, 0.9, 0.3], M.lamp, { noSolid: true }); }
  // a hand cart loaded with sacks at the north kerb, and a bicycle
  { const C = B.frame(-487.6, ZN - 1.4, 0.3); C.box(0, 0.5, 0, 1.0, 0.1, 2.0, lin('#6a4a2a'), M.plain, { noSolid: true }); C.ball(0, 1.0, 0, 0.62, 0.55, 1.0, lin('#d8d2c2'), M.cloth, 9, 5); for (const s of [-1, 1]) C.tube([s * 0.55, 0.4, 0], [s * 0.62, 0.4, 0], 0.4, 0.4, DARK, M.plain, 10); }
}

// the red-orange lorry parked at the south kerb of Tanga Chowk Road, load under a canvas sheet (Street View, "NP GTC")
function camion(B, x, z, a) {
  const F = B.frame(x, z, a), ROUGE = lin('#b5421e'), JAUNE = lin('#e0a31a'), BACHE = lin('#d3cbb8');
  F.box(0, 0.7, -0.3, 2.2, 0.32, 8.2, lin('#26262a'), M.metal);
  F.box(0, 1.0, -1.5, 2.44, 1.05, 5.6, ROUGE, M.plain, { top: false });
  F.box(0, 1.5, -1.5, 2.46, 0.1, 5.62, JAUNE, M.plain, { noSolid: true });
  F.box(0, 2.05, -1.5, 2.3, 0.75, 5.4, BACHE, M.cloth, { noSolid: true });
  F.ball(0, 2.8, -1.5, 1.2, 0.45, 2.7, BACHE, M.cloth, 12, 4, 0);
  F.box(0, 0.95, 2.95, 2.3, 2.35, 1.8, ROUGE, M.plain);
  F.box(0, 2.0, 3.86, 2.0, 0.95, 0.06, lin('#7fb4d8'), M.glass, { noSolid: true });
  F.box(0, 1.0, 3.9, 2.0, 0.55, 0.08, lin('#1b1b1e'), M.plain, { noSolid: true });
  for (const zz of [3.2, -0.6, -2.6, -4.0]) for (const s of [-1, 1]) F.tube([s * 1.0, 0.5, zz], [s * 1.28, 0.5, zz], 0.52, 0.52, DARK, M.plain, 12);
  F.box(1.25, 1.3, -1.5, 0.05, 0.4, 3.4, lin('#1d4e89'), M.plain, { noSolid: true });
}

// ---------------------------------------------------------------------------------------------------------------------------------
// KHAU GALLI: the food street behind the stepped gallery at the south end of the Postal Ground (marked खाऊ गल्ली on the minimap).
// Twenty-six small tin-roofed eateries stand shoulder-to-shoulder in a curved series with their backs against the Postal Ground wall
// and their counters, canopies and signboards facing outwards towards the curved road. A beige-tiled forecourt, plastic tables with
// diners, fruit/snack carts, string lights, an entrance banner and parked scooters sit on the road side in front of them.
const GALLI_CTRL = [[53, -60], [46, -69.5], [32, -79.5], [16, -86.8], [0, -90.7], [-15, -88.8]];
const GALLI_ARC = (() => {
  const curve = [];
  for (let i = 0; i < GALLI_CTRL.length - 1; i++) {
    const p0 = GALLI_CTRL[Math.max(0, i - 1)], p1 = GALLI_CTRL[i], p2 = GALLI_CTRL[i + 1], p3 = GALLI_CTRL[Math.min(GALLI_CTRL.length - 1, i + 2)];
    for (let k = (i === 0 ? 0 : 1); k <= 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t;
      curve.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      ]);
    }
  }
  const s = [0];
  for (let i = 1; i < curve.length; i++) s.push(s[i - 1] + Math.hypot(curve[i][0] - curve[i - 1][0], curve[i][1] - curve[i - 1][1]));
  return { curve, s, total: s[s.length - 1] };
})();
export function galliAt(s, off = 0) {
  const { curve, s: arc, total } = GALLI_ARC, sc = Math.max(0, Math.min(total, s));
  let i = 1; while (i < arc.length - 1 && arc[i] < sc) i++;
  const t = (sc - arc[i - 1]) / (arc[i] - arc[i - 1] || 1);
  const bx = curve[i - 1][0] + (curve[i][0] - curve[i - 1][0]) * t, bz = curve[i - 1][1] + (curve[i][1] - curve[i - 1][1]) * t;
  const dx = curve[i][0] - curve[i - 1][0], dz = curve[i][1] - curve[i - 1][1], l = Math.hypot(dx, dz) || 1;
  let nx = dz / l, nz = -dx / l;
  if (nx * bx + nz * bz < 0) { nx = -nx; nz = -nz; }
  return { x: bx + nx * off, z: bz + nz * off, nx, nz, tx: dx / l, tz: dz / l, a: Math.atan2(nx, nz), total };
}
const _galliMid = galliAt(GALLI_ARC.total * 0.5, 6.2);
export const GALLI = { x: _galliMid.x, z: _galliMid.z };
function buildKhauGalli(B) {
  const rnd = rng32(7711), total = GALLI_ARC.total;
  const TIN2 = lin('#9aa0a4'), STEEL = lin('#c9ccd0'), PLAST = [lin('#e6b422'), lin('#2f5fa0'), lin('#c4161c'), lin('#2e8b57'), lin('#e9e5dc')];
  const TOITS = [TIN2, lin('#b9402a'), TIN2, lin('#2f5fa0'), lin('#8d9196'), lin('#d9a21c')];
  const peau = [lin('#8a5a3c'), lin('#a06a48'), lin('#7a4a30'), lin('#946040')], pantalons = [lin('#2a3a5a'), lin('#2a2a30'), lin('#4a4034'), lin('#1f2f4a')];
  const chemises = ['#c4161c', '#2f5fa0', '#e6e0d0', '#2a2a30', '#6a3a6a', '#e8a31c', '#2e8b57', '#8c5a30', '#d96a1c', '#4a8fb8'].map(lin);
  // the paved forecourt: warm beige tiles following the curved crescent between the Postal Ground wall and the road (never on the asphalt)
  {
    const dist = routeIndex(), inner = [], outer = [];
    for (let k = 0; k <= 28; k++) {
      const s = -0.8 + k / 28 * (total + 1.6), p0 = galliAt(s, -0.2);
      inner.push([p0.x, p0.z]);
      const pEnd = galliAt(s, 14.5), dEnd = dist(pEnd.x, pEnd.z, 30);
      let off = 14.5;
      if (dEnd < 7.7) {
        for (let d = 14.0; d >= 7.0; d -= 0.4) {
          const q = galliAt(s, d);
          if (dist(q.x, q.z, 30) >= 7.7) { off = d; break; }
          off = 7.0;
        }
      }
      const p1 = galliAt(s, off);
      outer.push([p1.x, p1.z]);
    }
    B.sansDalle = true;
    B.poly([...inner, [-22, -84], [-28, -83], [-31, -87], [-27, -99], [-20, -107], ...outer.reverse()], 0.015, lin('#b4a487'), M.pavers, 0.25);
    B.sansDalle = false;
  }
  // a person standing at (x, z) looking along heading th (the front is (sin th, cos th)); k picks the clothes
  const gens = (x, z, th, k) => {
    const F = B.frame(x, z, th), femme = k % 5 === 2, sh = chemises[k % chemises.length];
    for (const s of [-0.11, 0.11]) F.box(s, 0, 0, 0.15, 0.86, 0.2, femme ? lin('#7a2a5a') : pantalons[k % 4], M.plain, { noSolid: true });
    F.box(0, 0.84, 0, 0.44, 0.62, 0.26, sh, M.plain, { noSolid: true });
    for (const s of [-1, 1]) F.box(s * 0.29, 0.86, 0, 0.1, 0.56, 0.13, sh, M.plain, { noSolid: true });
    F.ball(0, 1.6, 0, 0.115, 0.14, 0.12, peau[k % 4], M.plain, 6, 4);
    if (k % 3 === 0) F.box(0.14, 1.04, 0.2, 0.14, 0.12, 0.14, lin('#e8e0d0'), M.plain, { noSolid: true });       // a plate or a cup in the hand
  };
  let nPers = 0;
  // a small eatery: stone plinth two treads above the forecourt, a tin canopy, a counter, a signboard and the crowd waiting at it.
  // kind: 'snack' | 'chai' | 'steam' (momo steamer) | 'tawa' (griddle) | 'glass' (sweets cabinet)
  const stall = (x, z, rot, key, wall, kind, i) => {
    const w = 2.75, LIFT = 0.34, F0 = B.frame(x, z, rot), F = B.frame(x, z, rot, LIFT), D = 2.6, ET = 1.3;
    const blk = (cx, cz, bw, bd, top) => { F0.box(cx, 0, cz, bw, top, bd, lin('#a9a59c'), M.stone, { noSolid: true }); const p = F0.pt(cx, 0, cz); B.solids.push([p[0], p[2], F0.a, bw / 2, bd / 2, top]); };
    blk(0, 0.58, w + 0.3, 3.7, LIFT); blk(0, 2.65, w + 0.3, 0.4, LIFT / 2);
    F.box(0, 0, 0, w, 2.5, D, wall, M.house, { front: M.shop, topMat: M.roof, topCol: CONC });
    F.box(0, 0, ET + 0.25, w - 0.45, 0.95, 0.65, lin('#cfc8b8'), M.plain);                                  // the counter
    F.box(0, 2.52 + (i % 3) * 0.04, ET + 1.0, w + 0.22, 0.09, 2.7, TOITS[i % TOITS.length], M.tin, { noSolid: true }); // tin canopy over the customers
    for (const sx of [-w / 2 - 0.12, w / 2 + 0.12]) F.cyl(sx, -LIFT, ET + 2.2, 0.05, 0.05, 2.55 + LIFT, IRON, M.metal, 5);
    F.sign(0, 2.0, ET + 2.4, w + 0.12, (w + 0.12) * SH / SW, key);
    for (const k of [-1, 1]) F.ball(k * (w / 3), 2.35, ET + 1.6, 0.09, 0.12, 0.09, [1.0, 0.86, 0.5], M.lamp, 6, 4);   // bare bulbs
    F.box(-w / 2 + 0.3, 1.1, ET + 0.7, 0.5, 0.7, 0.04, lin('#1d2a22'), M.plain, { noSolid: true });          // a chalk menu board hanging from the counter
    F.cyl(w / 2 - 0.12, 0, ET + 0.3, 0.16, 0.16, 0.5, lin('#c4161c'), M.metal, 8);                          // the gas cylinder
    F.cyl(-w * 0.28, 0.95, ET + 0.25, 0.3, 0.28, 0.45, STEEL, M.metal, 8);                                   // a steel stove
    if (kind === 'chai') {      // big kettles on the fire and a row of glasses
      for (const k of [0, 1]) { F.ball(-w * 0.12 + k * 0.7, 1.65, ET + 0.25, 0.3, 0.26, 0.3, STEEL, M.metal, 8, 5); F.tube([-w * 0.12 + k * 0.7 + 0.25, 1.7, ET + 0.25], [-w * 0.12 + k * 0.7 + 0.5, 1.95, ET + 0.25], 0.05, 0.04, STEEL, M.metal, 5); }
      for (let k = 0; k < 6; k++) F.cyl(w * 0.02 + k * 0.17, 0.95, ET + 0.45, 0.045, 0.04, 0.12, lin('#e8e0d0'), M.plain, 6);
    } else if (kind === 'steam') {      // a tall steamer of momos
      for (let k = 0; k < 3; k++) F.cyl(-w * 0.28, 1.4 + k * 0.21, ET + 0.25, 0.3, 0.3, 0.2, STEEL, M.metal, 10);
      F.ball(-w * 0.28, 2.02, ET + 0.25, 0.3, 0.1, 0.3, STEEL, M.metal, 10, 3);
      for (let k = 0; k < 3; k++) F.cyl(w * 0.1 + k * 0.4, 0.95, ET + 0.4, 0.15, 0.13, 0.1, [lin('#c4161c'), lin('#e8e0d0'), lin('#e8b820')][k], M.plain, 8);
    } else if (kind === 'tawa') {      // a round griddle, a stack of plates and hanging onions
      F.cyl(-w * 0.15, 1.4, ET + 0.25, 0.5, 0.5, 0.05, lin('#2a2a2e'), M.metal, 14);
      for (let k = 0; k < 5; k++) F.cyl(w * 0.22, 0.95 + k * 0.05, ET + 0.4, 0.2, 0.2, 0.05, lin('#e8e0d0'), M.plain, 8);
      for (let k = 0; k < 5; k++) F.ball(-0.9 + k * 0.4, 2.2, ET + 0.9, 0.09, 0.1, 0.09, lin('#b3485a'), M.plain, 6, 4);
    } else if (kind === 'glass') {      // a glass cabinet of sweets and samosas
      F.box(0.05, 0.95, ET + 0.15, w - 0.9, 0.62, 0.5, lin('#bfe0ea'), M.glass, { noSolid: true });
      for (let k = 0; k < 6; k++) F.box(-0.7 + k * 0.28, 1.0, ET + 0.15, 0.2, 0.12, 0.28, [lin('#e8731c'), lin('#f1ede2'), lin('#d6196a'), lin('#e8b820')][k % 4], M.plain, { noSolid: true });
    } else for (let k = 0; k < 4; k++) F.box(w * 0.12 + k * 0.4, 0.95, ET + 0.35, 0.34, 0.28 + 0.05 * (k % 2), 0.34, lin(k % 2 ? '#cfc9bd' : '#b9402a'), M.plain, { noSolid: true });
    // the customers waiting at the counter, facing it
    const n = 2 + (i % 3);
    for (const [lx, lz] of [[-0.9, 3.2], [-0.1, 3.55], [0.85, 3.25], [0.3, 3.95]].slice(0, n + 1)) { const p = F0.pt(lx + (rnd() - 0.5) * 0.3, 0, lz + (rnd() - 0.5) * 0.2); gens(p[0], p[2], F0.a + Math.PI + (rnd() - 0.5) * 0.7, nPers++); }
    return F;
  };
  const MUR = [lin('#d9d2c2'), lin('#c9bba0'), lin('#b8c4cc'), lin('#d9c8a0'), lin('#c6b0a0'), lin('#cbb08a')];
  // 26 eateries in one curved series along the back of the Postal Ground steps, facing outwards towards the road
  // (Premacha Chaha is NOT in the lane: Google Maps and Street View put it across the road at Tiranga Chowk, see buildPremacha)
  const EATERIES = [
    ['wahmomos', 'steam'], ['riofoods', 'snack'], ['rolls', 'tawa'], ['momog', 'steam'],
    ['s7', 'glass'], ['chinese', 'tawa'], ['chaat', 'snack'], ['chaha', 'chai'],
    ['vada', 'tawa'], ['misal', 'snack'], ['mh29', 'chai'], ['s10', 'glass'],
    ['pizzapuz', 'tawa'], ['biryani', 'steam'], ['dosa', 'tawa'], ['rolls', 'tawa'],
    ['juice', 'snack'], ['vada', 'snack'], ['s8', 'snack'], ['dosa', 'tawa'],
    ['pavbhaji', 'tawa'], ['chaat', 'snack'], ['vadacafe', 'snack'], ['pizzapuz', 'tawa'],
    ['icecream', 'glass'], ['s7', 'glass']
  ];
  EATERIES.forEach(([k, kind], i) => {
    const s = 1.6 + i * ((total - 3.2) / (EATERIES.length - 1)), p = galliAt(s, 1.42);
    stall(p.x, p.z, p.a, k, MUR[i % MUR.length], kind, i);
  });
  // street vendors on the wide Tiranga Chowk forecourt in front of the stalls: fruit, sugar-cane juice, and the snack cart
  const chariot = (x, z, couleur, fruit, a = 0) => {
    const F = B.frame(x, z, a);
    F.box(0, 0.62, 0, 2.2, 0.12, 1.1, lin('#8a6a3c'), M.plain, { noSolid: true });
    for (const s of [-1, 1]) F.cyl(s * 1.0, 0.0, 0.62, 0.3, 0.3, 0.07, lin('#2a2a2a'), M.metal, 10);
    F.box(0, 0.74, 0, 2.0, 0.34, 0.9, couleur, M.plain, { noSolid: true });
    if (fruit) for (let k = 0; k < 12; k++) F.ball(-0.8 + (k % 6) * 0.32, 1.02, -0.2 + Math.floor(k / 6) * 0.4, 0.15, 0.13, 0.15, fruit[k % fruit.length], M.plain, 6, 4);
    F.cyl(0.9, 0.7, -0.4, 0.04, 0.04, 1.8, IRON, M.metal, 5); F.cyl(0, 2.45, -0.4, 1.3, 1.3, 0.05, lin('#e8731c'), M.cloth, 10);
  };
  {
    const c1 = galliAt(60, 11.4), c2 = galliAt(65, 12.0), c3 = galliAt(74.5, 11.2), sc = galliAt(69.8, 12.2);
    chariot(c1.x, c1.z, lin('#6a4a22'), [lin('#e8b820'), lin('#e08a10'), lin('#c4161c')], c1.a + 0.1);
    chariot(c2.x, c2.z, lin('#2a7f3a'), [lin('#e8b820'), lin('#7ab030')], c2.a - 0.15);
    chariot(c3.x, c3.z, lin('#c4161c'), null, c3.a + 0.2);
    const F = B.frame(sc.x, sc.z, sc.a + 0.25);      // the snack cart (Rio Foods 360 photo)
    F.box(0, 0.5, 0, 1.6, 0.8, 0.9, lin('#c9ccd0'), M.metal);
    for (const s of [-0.6, 0.6]) F.cyl(s, 0, 0.5, 0.26, 0.26, 0.06, lin('#2a2a2a'), M.metal, 10);
    F.cyl(0, 1.3, 0, 0.03, 0.03, 1.15, IRON, M.metal, 5);
    F.cyl(0, 2.05, 0, 1.45, 0.08, 0.45, lin('#c4161c'), M.cloth, 12);
    F.cyl(0, 1.86, 0, 1.5, 1.45, 0.2, lin('#f1ede2'), M.cloth, 12);
  }
  // the plastic tables and chairs on the road-facing forecourt (in the wide SW and SE bays, well clear of the kerb)
  let n = 0;
  const TABLES = [
    [2.0, 6.8], [5.5, 6.8], [9.0, 6.8],
    [53.0, 7.6], [57.0, 9.2], [61.0, 7.6], [65.0, 9.4], [69.0, 7.6], [73.0, 9.2], [76.5, 7.6]
  ];
  for (let t = 0; t < TABLES.length; t++) {
    const p = galliAt(TABLES[t][0], TABLES[t][1]), F = B.frame(p.x, p.z, p.a);
    F.cyl(0, 0, 0, 0.5, 0.5, 0.72, lin('#e9e5dc'), M.plain, 10);
    F.cyl(0, 0.72, 0, 0.5, 0.5, 0.04, lin('#d8d2c4'), M.plain, 10);
    for (let c = 0; c < 4; c++) {
      const a = c * Math.PI / 2 + t * 0.7, cx = Math.sin(a) * 0.85, cz = Math.cos(a) * 0.85, col = PLAST[(t + c) % PLAST.length];
      F.box(cx, 0, cz, 0.42, 0.44, 0.42, col, M.plain, { noSolid: true });
      F.box(cx + Math.sin(a) * 0.2, 0.44, cz + Math.cos(a) * 0.2, 0.42, 0.42, 0.05, col, M.plain, { noSolid: true });
      if (rnd() < 0.85) {      // somebody sitting there
        const shirt = chemises[(n++) % chemises.length];
        F.box(cx, 0.46, cz, 0.38, 0.58, 0.24, shirt, M.plain, { noSolid: true });
        F.ball(cx, 1.2, cz, 0.12, 0.14, 0.12, peau[n % 4], M.plain, 6, 4);
        F.box(cx - Math.sin(a) * 0.22, 0.46, cz - Math.cos(a) * 0.22, 0.3, 0.14, 0.34, pantalons[n % 4], M.plain, { noSolid: true });
      }
    }
    for (const [dx, dz, c] of [[0.12, 0.1, '#e8e0d0'], [-0.2, -0.15, '#d8b070']]) F.cyl(dx, 0.76, dz, 0.035, 0.03, 0.09, lin(c), M.plain, 6);
  }
  // the people strolling along the curved road-facing walkway in front of the stalls
  for (let k = 0; k < 28; k++) {
    const s = 1.5 + rnd() * (total - 3.0), off = 5.4 + rnd() * 2.0, p = galliAt(s, off);
    const tangentHeading = Math.atan2(p.tx, p.tz);
    gens(p.x, p.z, rnd() < 0.5 ? tangentHeading + (rnd() - 0.5) * 0.6 : tangentHeading + Math.PI + (rnd() - 0.5) * 0.6, nPers++);
  }
  // string lights along the curved canopy edge, a banner over the Tiranga Chowk entrance, and a neem tree
  for (let s = 2.0; s <= total - 2.0; s += 3.2) {
    const p = galliAt(s, 4.9), F = B.frame(p.x, p.z, p.a);
    for (let k = -1; k <= 1; k++) F.ball(k * 1.0, 3.35 - 0.06 * Math.abs(k), 0, 0.06, 0.08, 0.06, [1.0, 0.8, 0.4], M.lamp, 5, 3);
  }
  {
    const bp = galliAt(total - 0.5, 9.0), F = B.frame(bp.x, bp.z, Math.atan2(bp.tx, bp.tz));
    for (const s of [-1, 1]) F.cyl(s * 3.4, 0, 0, 0.08, 0.08, 4.4, IRON, M.metal, 6);
    F.box(0, 3.8, 0, 7.4, 0.9, 0.1, lin('#b3151c'), M.plain, { noSolid: true });
    F.sign(0, 3.72, 0.12, 7.0, 7.0 * SH / SW, 'khau'); F.sign(0, 3.72, -0.12, 7.0, 7.0 * SH / SW, 'khau', true);
    const w0 = galliAt(0, 8.5), N = B.frame(w0.x - w0.tx * 3.5, w0.z - w0.tz * 3.5, 0);
    N.cyl(0, 0, 0, 0.34, 0.24, 4.2, lin('#5a4030'), M.plain, 8); N.ball(0, 6.0, 0, 4.4, 2.6, 4.4, lin('#3f6b2e'), M.leaf, 10, 6);
  }
  // scooters parked at the kerbside edge of the wide Khau Galli forecourt, facing the road
  const bk = B.frame(0, 0, 0), rDist = routeIndex();
  for (let k = 0; k < 9; k++) {
    const s = 61 + k * 1.9;
    let off = 13.6;
    while (off > 7.5 && rDist(galliAt(s, off).x, galliAt(s, off).z, 30) < 9.2) off -= 0.4;
    const sp = galliAt(s, off);
    bike(bk, sp.x, sp.z, sp.a + 1.57 + 0.2 * (k % 3), lin(['#161618', '#8c1c14', '#16306a', '#9aa0a4'][k % 4]));
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// PREMACHA CHAHA (प्रेमाचा चहा), Tiranga Chowk. Google Maps pins it on the east side of the chowk, across the road from the Postal Ground
// (20.39318 N, 78.12933 E; the photo spots put the yard a few metres further east). Street View (Nov 2025) and the shop's own photos:
// an open-air tea stall under a long white fascia (Marathi title in red, a yellow end panel with a teacup and a teapot) at the foot of an
// old four-storey building with stained cream plaster, lattice balconies and a roller-shutter shop beside it. The stall sits in a yard
// sunk BELOW the footpath: you climb the footpath steps from the road, then go down a couple of steps into a paved yard with a low
// white parapet on the road side, black metal benches, a black wall painted with a blue kettle, a steel counter on an orange brick wall.
// Local frame: the building front is the plane z = 0 and looks at the road (+z); x runs along the front. The ground is a flat plane at y = -0.22
// that nothing can dig below, so the yard stays at road level and the footpath in front of the old building is built 1.25 m HIGH instead: five
// steps up from the road onto it, a retaining wall and railing shutting the yard off from the road, and a six-riser stone stair going DOWN
// from the footpath into the yard, which is walled in by the building, the black kettle wall and the footpath's own side.
export const PREMACHA = { x: -49, z: -124.5, a: 1.17 };
function buildPremacha(B) {
  const { x, z, a } = PREMACHA, F = B.frame(x, z, a), rnd = rng32(4321);
  const WALL = lin('#d6cab0'), STEEL = lin('#c9ccd0'), WHITE2 = lin('#f3efe6'), PAVE = lin('#a3958b'), BLACK = lin('#17171a'), STONEC = lin('#b4ada1'), BLUE = lin('#1d5fbd'), SLAB = lin('#cdc2a8');
  const W = 14, D = 11, H = 14.1, ZP = 4.66, FOOT = 1.25;      // FOOT : the high footpath in front of the old building; the yard is 1.25 m below it
  const block = (cx, cz, w, d, top, col, mat = M.stone) => { F.box(cx, 0, cz, w, top, d, col, mat, { noSolid: true }); const p = F.pt(cx, 0, cz); B.solids.push([p[0], p[2], F.a, w / 2, d / 2, top]); };
  const peau = [lin('#8a5a3c'), lin('#a06a48'), lin('#7a4a30')], chemises = ['#c4161c', '#2f5fa0', '#e6e0d0', '#2a2a30', '#6a3a6a', '#e8a31c', '#2e8b57', '#8c5a30'].map(lin);
  const debout = (cx, cz, k) => {
    for (const s of [-0.12, 0.12]) F.box(cx + s, 0, cz, 0.16, 0.85, 0.2, lin('#2a3a5a'), M.plain, { noSolid: true });
    F.box(cx, 0.85, cz, 0.46, 0.62, 0.26, chemises[k % 8], M.plain, { noSolid: true }); F.ball(cx, 1.62, cz, 0.12, 0.14, 0.12, peau[k % 3], M.plain, 6, 4);
  };
  const assis = (cx, cz, k) => {
    F.box(cx, 0.46, cz, 0.38, 0.58, 0.24, chemises[k % 8], M.plain, { noSolid: true }); F.ball(cx, 1.2, cz, 0.12, 0.14, 0.12, peau[k % 3], M.plain, 6, 4);
    F.box(cx, 0.44, cz + 0.2, 0.3, 0.14, 0.34, lin('#2a3a5a'), M.plain, { noSolid: true });
  };
  // ---- the old building: four floors of stained plaster, a parapet, tanks on the roof, chajja slabs, lattice and grilled balconies
  F.box(0, 0, -D / 2, W, H, D, WALL, M.house, { topMat: M.roof, topCol: CONC, seed: 0.62 });
  for (const [px, pz, w, d] of [[0, -0.1, W, 0.2], [-W / 2 + 0.1, -D / 2, 0.2, D], [W / 2 - 0.1, -D / 2, 0.2, D], [0, -D + 0.1, W, 0.2]]) F.box(px, H, pz, w, 0.9, d, lin('#cfc4aa'), M.plain, { noSolid: true });
  F.box(-3, H, -7, 2.8, 2.6, 2.8, WALL, M.plain, { topMat: M.roof, topCol: CONC, noSolid: true });
  for (const tx of [2.2, 4.6]) { F.cyl(tx, H, -6, 0.6, 0.6, 1.3, BLACK, M.metal, 8); F.ball(tx, H + 1.3, -6, 0.6, 0.22, 0.6, BLACK, M.metal, 8, 2, 0); }
  for (let f = 1; f < 4; f++) F.box(0, f * 3.4 - 0.14, 0.5, W - 0.1, 0.16, 1.0, SLAB, M.plain, { bottom: true, noSolid: true });
  F.box(1.6, 3.55, 1.05, 9.6, 1.25, 0.06, lin('#6a4a2c'), M.rail, { top: false, noSolid: true });                 // the brown lattice balcony of the first floor
  for (const f of [2, 3]) {
    F.box(2.2, f * 3.4 - 0.1, 0.62, 8.4, 0.14, 1.2, SLAB, M.plain, { bottom: true, noSolid: true });
    F.box(2.2, f * 3.4 + 0.04, 1.2, 8.4, 1.0, 0.04, IRON, M.rail, { top: false, noSolid: true });
    F.box(-4.6, f * 3.4 + 0.8, 0.45, 0.9, 0.6, 0.5, lin('#e4e1da'), M.plain, { noSolid: true });                       // an air conditioner
  }
  // the roller-shutter shop to the left of the stall (grey shutter under a blue board)
  F.box(-3.4, FOOT, 0.06, 5.0, 1.75, 0.12, lin('#7d8287'), M.metal, { noSolid: true });                                // its floor is the high footpath
  F.box(-3.4, 3.0, 0.08, 5.4, 0.5, 0.1, lin('#1f4d9c'), M.plain, { noSolid: true }); F.sign(-3.4, 3.0, 0.14, 5.2, 5.2 * SH / SW, 's9');
  // ---- the footpath platform in front of the old building, with two steps up from the road
  block(-3.9, ZP / 2, 8.2, ZP, FOOT, STONEC, M.pavers);
  for (let k = 0; k < 5; k++) block(-4.2, ZP + 0.17 + 0.34 * (4 - k), 4.0, 0.34, 0.25 * (k + 1), STONEC);        // five stone steps up from the road
  F.box(-3.9, FOOT - 0.01, ZP - 0.1, 8.2, 0.04, 0.2, lin('#e0b020'), M.kerb, { noSolid: true });                       // yellow-and-black kerb edge
  // the outside stair (orange rail) to the first floor, climbed from the footpath
  for (let k = 0; k < 11; k++) block(-7.2, 4.15 - 0.3 * k, 1.4, 0.3, FOOT + 0.2 * (k + 1), lin('#b9b1a2'));
  block(-7.2, 0.45, 1.4, 1.1, 3.6, lin('#b9b1a2'));
  F.box(-7.2, 3.6, 0.07, 1.0, 2.1, 0.1, lin('#3a2a1e'), M.plain, { noSolid: true });
  for (const sx of [-7.85, -6.55]) F.tube([sx, FOOT + 0.95, 4.35], [sx, 3.6 + 0.95, 0.9], 0.03, 0.03, lin('#e8731c'), M.metal, 5);
  // ---- the sunken yard: pavers at road level, two steps down from the footpath, a white parapet along the road
  F.box(4.0, -0.03, ZP / 2, 7.6, 0.08, ZP, PAVE, M.pavers, { noSolid: true });
  for (let k = 0; k < 5; k++) block(0.2 + 0.34 * k + 0.17, 2.0, 0.34, 1.5, FOOT - 0.2083 * (k + 1), STONEC);        // the stair down into the yard: six risers of 21 cm
  for (const zz of [1.25, 2.75]) {                                                                                         // its two sloping hand-rails
    F.tube([0.2, FOOT + 0.9, zz], [1.9, 0.9, zz], 0.03, 0.03, IRON, M.metal, 5);
    F.tube([0.25, FOOT, zz], [0.25, FOOT + 0.9, zz], 0.03, 0.03, IRON, M.metal, 5); F.tube([1.9, 0, zz], [1.9, 0.9, zz], 0.03, 0.03, IRON, M.metal, 5);
  }
  block(4.0, ZP - 0.16, 7.7, 0.32, FOOT, STONEC, M.stone);                                                              // the road side is a retaining wall at footpath height
  F.box(4.0, FOOT + 0.1, ZP - 0.16, 7.7, 0.8, 0.04, IRON, M.rail, { top: false, noSolid: true });
  { const p = F.pt(4.0, 0, ZP - 0.16); B.solids.push([p[0], p[2], F.a, 3.85, 0.1, FOOT + 0.9]); }                         // ...with an invisible fence so nobody drops in from the road
  F.box(4.0, FOOT, ZP - 0.16, 7.9, 0.1, 0.44, BLACK, M.plain, { noSolid: true });
  block(7.95, ZP / 2, 0.3, ZP, 3.0, BLACK, M.plain);
  F.ball(7.72, 1.45, 2.3, 0.07, 0.5, 0.62, BLUE, M.plain, 10, 6); F.ball(7.72, 2.0, 2.3, 0.05, 0.14, 0.24, BLUE, M.plain, 8, 4);      // the blue kettle painted on the black wall
  F.tube([7.7, 1.5, 1.72], [7.7, 2.05, 1.25], 0.05, 0.035, BLUE, M.plain, 5); F.tube([7.7, 1.85, 2.88], [7.7, 1.3, 3.1], 0.04, 0.04, BLUE, M.plain, 5);
  // ---- the slab canopy, the long fascia with its sign, the yellow end panel, and the NATRAJ hoarding above it
  F.box(4.0, 3.25, 1.6, 7.8, 0.3, 3.2, lin('#cfcac0'), M.plain, { bottom: true, noSolid: true });
  for (const px of [0.35, 7.65]) block(px, 3.05, 0.34, 0.34, 3.25, lin('#e8e3d8'), M.plain);
  F.box(4.0, 2.5, 3.2, 7.8, 1.25, 0.18, WHITE2, M.plain, { noSolid: true });
  F.sign(3.0, 2.56, 3.3, 5.5, 5.5 * SH / SW, 'premacha');
  F.box(6.88, 2.5, 3.3, 1.9, 1.25, 0.1, lin('#f2c230'), M.plain, { noSolid: true });
  F.ball(6.6, 3.0, 3.38, 0.4, 0.34, 0.05, WHITE2, M.plain, 10, 6); F.ball(6.6, 3.1, 3.4, 0.29, 0.2, 0.05, lin('#b8742c'), M.plain, 10, 6);
  F.ball(7.38, 3.0, 3.38, 0.22, 0.26, 0.05, lin('#e8731c'), M.plain, 8, 5);
  F.box(4.0, 3.55, 3.1, 7.8, 1.6, 0.14, lin('#2a0a12'), M.plain, { noSolid: true }); F.sign(4.0, 3.68, 3.19, 7.4, 7.4 * SH / SW, 'natraj1');
  for (const px of [0.6, 7.4]) F.box(px, 3.55, 2.95, 0.1, 1.5, 0.1, IRON, M.metal, { noSolid: true });
  // a blade sign on a post at the head of the stair, so the stall is spotted from the road and from the footpath
  F.cyl(-1.0, FOOT, 3.9, 0.04, 0.04, 2.2, BLACK, M.metal, 6);
  F.box(-1.0, FOOT + 1.55, 3.9, 2.3, 0.62, 0.06, WHITE2, M.plain, { noSolid: true });
  F.sign(-1.0, FOOT + 1.62, 3.94, 2.1, 2.1 * SH / SW, 'premacha'); F.sign(-1.0, FOOT + 1.62, 3.86, 2.1, 2.1 * SH / SW, 'premacha', true);
  // ---- inside: an orange brick wall with notes pinned on it, shelves of jars, the steel counter, stove, kettles and glasses
  F.box(4.0, 0.1, 0.07, 7.4, 2.9, 0.12, lin('#a9532a'), M.plain, { noSolid: true });
  for (let k = 0; k < 11; k++) F.box(0.9 + rnd() * 6.2, 1.2 + rnd() * 1.4, 0.15, 0.3, 0.4, 0.02, WHITE2, M.plain, { noSolid: true });
  F.box(4.0, 1.55, 0.3, 5.0, 0.05, 0.4, lin('#6a4a2c'), M.plain, { noSolid: true });
  for (let k = 0; k < 9; k++) F.cyl(1.7 + k * 0.55, 1.6, 0.3, 0.13, 0.13, 0.28, [lin('#e8b030'), lin('#c4361c'), lin('#2f8f4f')][k % 3], M.plain, 7);
  F.box(4.2, 0, 1.15, 5.2, 0.95, 0.8, STEEL, M.metal);
  F.box(4.2, 0.95, 1.15, 5.3, 0.05, 0.9, lin('#8d9196'), M.metal, { noSolid: true });
  F.cyl(2.7, 1.0, 1.15, 0.34, 0.3, 0.3, lin('#3a3a3a'), M.metal, 10);
  for (const k of [0, 1]) { const kx = 2.5 + k * 0.7; F.ball(kx, 1.55, 1.15, 0.28, 0.24, 0.28, STEEL, M.metal, 8, 5); F.tube([kx + 0.22, 1.58, 1.15], [kx + 0.5, 1.82, 1.15], 0.05, 0.035, STEEL, M.metal, 5); }
  for (let k = 0; k < 9; k++) F.cyl(4.2 + k * 0.2, 1.0, 1.4, 0.045, 0.04, 0.11, lin('#efe7d6'), M.plain, 6);
  for (const bx of [1.6, 4.0, 6.4]) F.ball(bx, 3.0, 2.2, 0.09, 0.12, 0.09, [1.0, 0.86, 0.5], M.lamp, 6, 4);       // bare bulbs under the slab
  debout(3.4, 0.55, 3);
  // ---- black metal benches, plastic stools and the people having chai in the yard
  for (const [bx, bz, len] of [[3.6, 2.75, 1.9], [6.3, 3.35, 1.5]]) {
    F.box(bx, 0.4, bz, len, 0.05, 0.4, BLACK, M.metal, { noSolid: true });
    for (const s of [-1, 1]) F.box(bx + s * (len / 2 - 0.12), 0, bz, 0.05, 0.4, 0.38, BLACK, M.metal, { noSolid: true });
  }
  assis(3.1, 2.62, 0); assis(4.0, 2.62, 5); assis(6.1, 3.22, 2);
  for (const [sx, sz, c] of [[0.85, 1.05, '#2f5fa0'], [1.2, 0.62, '#c4161c']]) F.cyl(sx, 0, sz, 0.2, 0.18, 0.42, lin(c), M.plain, 8);
  assis(0.85, 1.05, 6);
  // ---- scooters on the road edge, a neem, and the roof ladder on the left wall
  const bk = B.frame(0, 0, 0);
  [[1.3, 6.7, '#161618'], [2.5, 6.5, '#8c1c14'], [3.7, 6.8, '#16306a'], [4.9, 6.6, '#9aa0a4']].forEach(([lx, lz, c], i) => { const p = F.pt(lx, 0, lz); bike(bk, p[0], p[2], a + Math.PI + 0.1 * i, lin(c)); });
  F.cyl(10.5, 0, 8.5, 0.36, 0.26, 4.6, lin('#5a4030'), M.plain, 8); F.ball(10.5, 6.8, 8.5, 4.4, 2.8, 4.4, lin('#3f6b2e'), M.leaf, 10, 6);
  {
    const w0 = F.pt(-W / 2, 0, -D / 2), G = B.frame(w0[0], w0[2], a - Math.PI / 2);
    for (const s of [-0.28, 0.28]) G.box(s, 0, 0.3, 0.05, H + 1.0, 0.05, IRON, M.metal, { noSolid: true });
    for (let y = 0.35; y < H + 0.9; y += 0.42) G.box(0, y, 0.3, 0.56, 0.04, 0.05, IRON, M.metal, { noSolid: true });
    G.box(0, H + 0.9, 0.3, 0.7, 0.06, 0.06, lin('#e0b020'), M.metal, { noSolid: true });
    const p = G.pt(0, 0, 0.75); ECHELLES.push({ x: p[0], z: p[2], a: G.a, top: H });
  }
}

function buildWalls(B) {
  MAP.walls.forEach(([x0, z0, x1, z1, h, st], idx) => {
    // Open front gate opening into District Women's Hospital compound facing Post Office / Hospital Road
    if (idx === 506 || idx === 507 || idx === 508) return;
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), F = B.frame((x0 + x1) / 2, (z0 + z1) / 2, a);
    if (st === 1) {          // the maidan: a low cream wall with a red coping and an iron fence on it
      F.box(0, -0.1, 0, len + 0.05, 0.85, 0.34, CREAM);
      F.box(0, 0.75, 0, len + 0.08, 0.12, 0.44, TERRA);
      F.box(0, 0.87, 0, len, 0.75, 0.04, IRON, M.rail, { top: false });
      F.box(-len / 2, -0.1, 0, 0.42, 1.8, 0.42, CREAM); F.box(-len / 2, 1.7, 0, 0.52, 0.14, 0.52, TERRA);
    } else if (st === 2) {
      F.box(0, -0.1, 0, len + 0.05, 0.45, 0.24, STONE, M.stone);
      F.box(0, 0.35, 0, len, h - 0.2, 0.04, IRON, M.rail, { top: false });
    } else {
      F.box(0, -0.1, 0, len + 0.06, h, 0.28, st === 3 ? STONE : lin('#d9caa8'), st === 3 ? M.stone : M.plain);
      F.box(0, h - 0.1, 0, len + 0.08, 0.12, 0.36, lin('#9e4a2e'));
    }
  });
}

// two-wheeler parked in the scenery. It is no longer baked into the town mesh: it is a real RX100 (rx100.js) kept by motosfixes.js, which
// draws it on its stand and lets it topple, slide and take its neighbours down when something hits it.
export function bike(F, x, z, yaw, col) {
  const p = F.pt(x, 0, z), r = col[0], g = col[1], b = col[2];
  const couleur = Math.max(r, g, b) < 0.02 ? 'noir' : r > 0.15 && g < 0.1 ? 'rouge' : b > 2 * r && b > 0.06 ? 'bleu' : 'gris';
  MOTOS_STAT.push({ x: p[0], y: Number.isFinite(p[1]) ? p[1] : 0, z: p[2], th: F.a + yaw, couleur });
}

// the red-and-cream state transport bus (MSRTC)
function stBus(F, x, z, yaw) {
  const at = F.pt(x, 0, z), sub = F.b.frame(at[0], at[2], F.a + yaw);
  sub.box(0, 0.55, 0, 2.5, 1.15, 10.4, STBUS, M.metal, { bottom: true });
  sub.box(0, 1.70, 0, 2.44, 0.95, 10.3, DARK, M.glass, { top: false });
  for (let k = -4; k <= 4; k++) sub.box(0, 1.70, k * 1.2, 2.52, 0.95, 0.12, STBUS, M.metal, { top: false });
  sub.box(0, 2.65, 0, 2.52, 0.32, 10.4, lin('#e6c25a'), M.metal);
  sub.box(0, 2.97, 0, 2.2, 0.16, 10.0, TIN, M.metal);
  for (const zz of [3.5, -3.3]) for (const xx of [-1.14, 1.14]) sub.tube([xx - 0.14, 0.52, zz], [xx + 0.14, 0.52, zz], 0.52, 0.52, DARK, M.plain, 12);
  for (const xx of [-0.85, 0.85]) sub.box(xx, 0.85, 5.21, 0.28, 0.18, 0.04, [1.0, 0.9, 0.65], M.lamp);
  sub.sign(0, 2.66, 5.22, 2.3, 0.30, 'bus');
}

function pole(F, x, z, h, col = CONC) { F.cyl(x, 0, z, 0.09, 0.07, h, col, M.metal, 6); }

function flag(B, F, x, z, y, h = 3.0, w = 1.6) {
  F.cyl(x, y, z, 0.05, 0.035, h, TIN, M.metal, 6);
  const bh = w * 0.22;
  [SAFFRON, WHITE, FLAGG].forEach((col, i) => F.box(x + w / 2, y + h - bh * (i + 1), z, w, bh, 0.03, col));
  F.box(x + w / 2, y + h - bh * 1.78, z, bh * 0.6, bh * 0.6, 0.05, lin('#17307a'));
}

// a ceremonial arch: two piers, a curved lintel with a board
function archway(B, F, span, ph, rise, col, trim, signKey) {
  for (const s of [-1, 1]) {
    const x = s * (span / 2 + 0.45);
    F.box(x, 0, 0, 0.95, 0.5, 1.05, trim);
    F.box(x, 0.5, 0, 0.75, ph - 0.5, 0.85, col);
    for (const y of [ph * 0.62, ph]) F.box(x, y, 0, 1.0, 0.18, 1.1, trim);
    F.box(x, ph + 0.18, 0, 0.8, rise * 0.55 + 0.9, 0.85, col);
    F.ball(x, ph + rise * 0.55 + 1.4, 0, 0.3, 0.36, 0.3, trim, M.plain, 8, 5);
  }
  const N = 12;
  for (let i = 0; i < N; i++) {
    const a = -span / 2 + (i / N) * span, b = a + span / N, ya = ph + rise * (1 - (2 * a / span) ** 2), yb = ph + rise * (1 - (2 * b / span) ** 2);
    for (const [z, nz] of [[0.34, 1], [-0.34, -1]]) B.face([F.pt(a, ya, z), F.pt(b, yb, z), F.pt(b, yb + 0.95, z), F.pt(a, ya + 0.95, z)], F.dir(0, 0, nz), col, M.plain, [[a, 0], [b, 0], [b, 1], [a, 1]], span, 1, 0.5);
    B.face([F.pt(a, ya, -0.34), F.pt(b, yb, -0.34), F.pt(b, yb, 0.34), F.pt(a, ya, 0.34)], [0, -1, 0], trim, M.plain, null);
    for (const dy of [0.95, 0.0]) B.face([F.pt(a, ya + dy, 0.46), F.pt(b, yb + dy, 0.46), F.pt(b, yb + dy + 0.16, 0.46), F.pt(a, ya + dy + 0.16, 0.46)], F.dir(0, 0, 1), trim, M.plain, null);
    B.face([F.pt(a, ya + 1.11, -0.46), F.pt(b, yb + 1.11, -0.46), F.pt(b, yb + 1.11, 0.46), F.pt(a, ya + 1.11, 0.46)], [0, 1, 0], trim, M.plain, null);
  }
  if (signKey) { const w = span * 0.74; F.sign(0, ph + rise * 0.62, 0.50, w, w * SH / SW, signKey); F.sign(0, ph + rise * 0.62, -0.50, w, w * SH / SW, signKey, true); }
}

// two iron gate leaves, swung open
function gateLeaves(F, span, h) {
  for (const s of [-1, 1]) {
    const x = s * span / 2;
    F.box(x - s * 0.03, 0.05, -span * 0.24, 0.06, h, span * 0.46, IRON, M.rail, { top: false, uw: span * 0.46 });
  }
}

function hoarding(F, x, z, key, w = 6.4) {
  for (const s of [-1, 1]) F.cyl(x + s * w * 0.36, 0, z, 0.09, 0.09, 3.4, IRON, M.metal, 6);
  F.box(x, 3.1, z - 0.08, w + 0.2, w * SH / SW + 0.2, 0.1, DARK, M.metal);
  F.sign(x, 3.2, z + 0.01, w, w * SH / SW, key);
}

function stall(F, x, z, key, cloth, rnd) {
  F.box(x, 0.0, z, 2.6, 0.95, 1.3, lin('#8a5a30'));
  F.box(x, 0.95, z, 2.75, 0.07, 1.45, TIN, M.metal);
  for (const sx of [-1.28, 1.28]) for (const sz of [-0.6, 0.6]) F.cyl(x + sx, 0.95, z + sz, 0.035, 0.035, 1.35, IRON, M.metal, 5);
  F.box(x, 2.3, z, 3.0, 0.14, 1.8, cloth, M.cloth, { uw: 0.45, bottom: true });
  F.sign(x, 2.42, z + 0.92, 2.8, 2.8 * SH / SW, key);
  for (let i = 0; i < 4; i++) F.cyl(x - 0.9 + i * 0.55, 1.02, z + 0.2, 0.17, 0.14, 0.2 + rnd() * 0.2, rnd() < 0.5 ? TIN : lin('#c9a227'), M.metal, 8);
  F.box(x + 0.9, 1.0, z - 0.2, 0.6, 0.5, 0.5, [1.0, 0.72, 0.36], M.lamp);
}

function buildMaidan(B, rnd) {
  const L = MAP.lm, W = (e, n) => [-e, n];        // east, north (metres from the middle of the ground)
  // the entrance on the north side: integrated directly into the compound wall line with stepped wing walls joining the perimeter piers
  {
    const F = B.frame(-17.5, 66.15, Math.atan2(-1.7, 15));
    for (const s of [-1, 1]) { F.box(s * 4.1, 0, 0, 0.62, 4.9, 0.62, lin('#c9b28c')); F.box(s * 4.1, 4.9, 0, 0.80, 0.18, 0.80, TERRA); F.ball(s * 4.1, 5.35, 0, 0.24, 0.3, 0.24, WHITE, M.lamp, 8, 5); }
    F.box(0, 3.85, 0, 8.8, 0.95, 0.42, lin('#b4552f'), M.plain, { bottom: true });
    F.sign(0, 3.9, 0.23, 4.6, 0.86, 'maidan'); F.sign(0, 3.9, -0.23, 4.6, 0.86, 'maidan', true);
    gateLeaves(F, 7.4, 2.35);
    // stepped wing walls connecting both gate piers flush into the (-10, 67) .. (-25, 65.3) compound wall ends (total span ~15.1m -> +-7.55m)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const wx = s * (4.76 + i * 0.82), wh = 2.6 - i * 0.35;
        F.box(wx, -0.1, 0, 0.86, wh + 0.1, 0.42, CREAM);
        F.box(wx, wh, 0, 0.90, 0.14, 0.50, TERRA, M.plain, { noSolid: true });
      }
      // outer end pillar overlapping the perimeter compound wall seamlessly
      F.box(s * 7.55, -0.1, 0, 0.52, 1.9, 0.52, CREAM);
      F.box(s * 7.55, 1.8, 0, 0.62, 0.14, 0.62, TERRA, M.plain, { noSolid: true });
    }
    F.box(4.1, 2.6, 0.34, 0.34, 1.2, 0.05, lin('#1d4290'));
  }
  // the cream ceremonial arch on B. C. Mor Marg
  {
    const F = B.frame(L.arch[0], L.arch[1], L.arch[2]);
    archway(B, F, 5.6, 3.5, 0.9, CREAM, lin('#a8764a'), 'ground');
    for (const s of [-1, 1]) { F.box(s * 4.7, 0, 0, 1.5, 2.3, 0.4, CREAM); F.box(s * 4.7, 2.3, 0, 1.7, 0.2, 0.55, lin('#a8764a')); }
    F.box(0, 4.95, 0, 3.2, 0.4, 0.7, CREAM); F.box(0, 5.35, 0, 1.8, 0.35, 0.6, CREAM); F.ball(0, 5.95, 0, 0.32, 0.38, 0.32, SAFFRON, M.plain, 8, 5);
  }
  // the stepped gallery round the south end of the ground
  {
    const arc = [W(-55, -52), W(-45, -66), W(-31, -76), W(-15, -83), W(0, -86), W(13, -84)];
    const c = W(0, -5);
    for (let k = 0; k < arc.length - 1; k++) {
      const a = arc[k], b = arc[k + 1], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      if (Math.sin(ang) * (c[0] - mx) + Math.cos(ang) * (c[1] - mz) < 0) ang += Math.PI;
      const F = B.frame(mx, mz, ang);
      for (let t = 0; t < 6; t++) {
        // top step (t=5) extends flush to the back wall (-2.75) so there is zero gap or pit behind the top step
        const z = t < 5 ? 2.4 - t * 0.82 : -2.02, d = t < 5 ? 0.88 : 1.48, h = 0.42 * (t + 1);
        F.box(0, -0.1, z, len + 0.75, h, d, t % 2 ? lin('#c98d6b') : lin('#d8b48c'), M.plain, { topCol: lin('#a8442c'), seed: t * 0.13, forceSolid: true });
      }
      F.box(0, -0.1, -2.75, len + 1.4, 3.8, 0.60, lin('#d9c49c'), M.plain, { forceSolid: true });
      F.box(0, 3.7, -2.75, len + 1.45, 0.18, 0.72, TERRA);
    }
  }
  const field = B.frame(0, 0, 0);
  // goalposts, the roller, cricket nets, stumps
  const at = (e, n, a = 0.30) => B.frame(...W(e, n), a);
  for (const [e, n, s] of [[-8, 42, 1], [22, -56, -1]]) {
    const F = at(e, n, s > 0 ? Math.PI - 0.30 : -0.30);
    for (const x of [-3.66, 3.66]) F.cyl(x, 0, 0, 0.07, 0.07, 2.44, WHITE, M.metal, 8);
    F.tube([-3.66, 2.44, 0], [3.66, 2.44, 0], 0.07, 0.07, WHITE, M.metal);
    for (const x of [-3.66, 3.66]) F.tube([x, 2.44, 0], [x, 0.1, -1.6], 0.035, 0.035, WHITE, M.metal);
  }
  { const F = at(40, 8, 1.1); F.tube([-0.8, 0.5, 0], [0.8, 0.5, 0], 0.5, 0.5, lin('#7a4326'), M.metal, 14); F.tube([-0.85, 0.5, 0], [0, 1.1, 1.5], 0.04, 0.04, IRON, M.metal); F.tube([0.85, 0.5, 0], [0, 1.1, 1.5], 0.04, 0.04, IRON, M.metal); }
  {
    const F = at(-34, 30, 1.87), net = lin('#2f6a4a');
    for (const x of [-4, 0, 4]) { F.box(x, 0, -7, 0.04, 2.8, 14, net, M.rail, { top: false, uw: 14 }); for (const z of [-14, -7, 0]) F.cyl(x, 0, z, 0.05, 0.05, 2.9, IRON, M.metal, 5); }
    F.box(0, 0, -14, 8, 2.8, 0.04, net, M.rail, { top: false });
  }
  for (const dz of [-9, 9]) { const F = at(-0.5, -4 + dz, 0.3); for (const x of [-0.12, 0, 0.12]) F.cyl(x, 0, 0, 0.022, 0.022, 0.72, lin('#c9a35e'), M.plain, 5); }
  // floodlight masts at the corners
  for (const [e, n] of [[-40, 60], [52, 52], [-47, -34], [30, -68]]) {
    const F = at(e, n, Math.atan2(e, -n));
    F.cyl(0, 0, 0, 0.16, 0.1, 14, TIN, M.metal, 8);
    F.box(0, 14, 0, 1.9, 0.55, 0.3, DARK, M.metal);
    for (const x of [-0.65, 0, 0.65]) F.box(x, 14.08, 0.17, 0.45, 0.38, 0.06, [1.0, 0.95, 0.82], M.lamp);
  }
  // the flag mast where Republic Day is held, and a small stage
  { const F = B.frame(...W(4, 55), Math.PI); F.box(0, 0, 0, 3.2, 0.5, 3.2, STONE, M.stone); F.box(0, 0.5, 0, 1.8, 0.45, 1.8, WHITE); flag(B, F, 0, 0, 0.95, 9.5, 2.6); }
  { const F = B.frame(...W(53, 30), 2.0 - Math.PI); F.box(0, 0, 0, 9, 0.95, 5, lin('#c9b59a'), M.plain, { topCol: TERRA }); F.box(0, 0.95, -2.2, 9, 3.2, 0.3, CREAM); F.box(0, 4.15, -0.6, 9.6, 0.16, 3.9, TIN, M.tin, { bottom: true }); for (const x of [-4.4, 4.4]) F.cyl(x, 0.95, 1.2, 0.1, 0.1, 3.2, IRON, M.metal, 6); F.sign(0, 2.3, -2.03, 6.2, 6.2 * SH / SW, 'ground'); }
  // parked two-wheelers along the walk
  const cols = [DARK, lin('#8c1c14'), lin('#1a3a7a'), DARK, lin('#9aa0a4'), DARK];
  for (const [e0, n0, e1, n1, num] of [[-38, 64, -14, 65.5, 12], [30, 60, 50, 56, 9], [-54, -20, -51, 10, 11], [60, -4, 68, 14, 8], [-52, -46, -44, -58, 6]]) {
    const a = W(e0, n0), b = W(e1, n1), dir = Math.atan2(b[0] - a[0], b[1] - a[1]);
    for (let i = 0; i < num; i++) { if (rnd() < 0.15) continue; const t = (i + 0.5) / num; bike(field, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, dir + 1.57 + (rnd() - 0.5) * 0.35, cols[Math.floor(rnd() * cols.length)]); }
  }
  // tea and snack stalls between the north wall and the street, and at the south-west corner
  const cloth = [lin('#b3261c'), lin('#1c5fa8'), lin('#12804a'), lin('#c2410c'), lin('#7a1d6e')];
  [['chaha', -33, 73.5], ['juice', -25, 74.4], ['vada', -15, 74.6], ['s7', 38, 69], ['chaha', 46, 67]].forEach(([k, e, n], i) => stall(B.frame(...W(e, n), 0.06 + (e > 10 ? 0.2 : 0)), 0, 0, k, cloth[i % cloth.length], rnd));
  stall(B.frame(...W(-61, -47), 2.6 - Math.PI), 0, 0, 'vadacafe', cloth[0], rnd);
  stall(B.frame(...W(-57, -55), 2.9 - Math.PI), 0, 0, 'chaha', cloth[3], rnd);
  // the Navratri gate with its strings of lamps, on the street outside the entrance side
  {
    const F = B.frame(...W(-1, 76), 0.12);
    for (const s of [-1, 1]) { F.box(s * 5.6, 0, 0, 0.7, 5.2, 0.5, lin('#b00f3c'), M.cloth, { uw: 0.24 }); F.ball(s * 5.6, 5.75, 0, 0.55, 0.65, 0.55, SAFFRON, M.plain, 8, 5); }
    F.box(0, 5.0, 0, 11.9, 1.6, 0.25, lin('#d4741a'), M.cloth, { uw: 0.5, bottom: true });
    F.sign(0, 5.2, 0.15, 7.2, 7.2 * SH / SW, 'durga');
    for (let i = 0; i <= 40; i++) { const x = -5.9 + i * 0.295; for (const y of [6.68, 4.9]) F.box(x, y, 0.16, 0.1, 0.1, 0.08, [[1, 0.25, 0.12], [1, 0.75, 0.15], [0.2, 0.9, 0.4], [0.3, 0.55, 1]][i % 4], M.lamp); }
    for (let i = 0; i < 17; i++) for (const s of [-1, 1]) F.box(s * 5.6, 0.4 + i * 0.28, 0.3, 0.1, 0.1, 0.08, [[1, 0.75, 0.15], [1, 0.3, 0.6]][i % 2], M.lamp);
  }
}

function buildWest(B, rnd) {
  const L = MAP.lm;
  const frame = (k) => B.frame(L[k][0], L[k][1], L[k][2]);
  // Head Post Office: white block, red window frames standing out, a red canopy over the grille door
  {
    const F = frame('postoffice'), w = 28, h = 10.6, d = 12;
    F.box(0, 0, 0, w, h, d, WHITE, M.plain, { topMat: M.roof, topCol: CONC });
    for (let f = 0; f < 3; f++) for (let i = 0; i < 8; i++) {
      const x = -w / 2 + 2 + i * 3.45, y = 0.9 + f * 3.25;
      if (f === 0 && Math.abs(x) < 3) continue;
      F.box(x, y, d / 2 + 0.02, 1.55, 1.9, 0.06, DARK, M.glass, { top: false });
      F.box(x, y + 0.9, d / 2 + 0.07, 1.6, 0.08, 0.06, POSTRED); F.box(x, y, d / 2 + 0.07, 0.08, 1.9, 0.06, POSTRED);
      for (const s of [-1, 1]) F.box(x + s * 0.92, y - 0.25, d / 2 + 0.22, 0.22, 2.5, 0.45, POSTRED);
      F.box(x, y + 1.95, d / 2 + 0.22, 2.06, 0.22, 0.45, POSTRED, M.plain, { bottom: true });
    }
    F.box(0, 2.75, d / 2 + 1.1, 7.2, 0.55, 2.2, POSTRED, M.plain, { bottom: true });
    for (const s of [-1, 1]) F.box(s * 3.35, 0, d / 2 + 0.35, 0.55, 2.75, 0.7, POSTRED);
    F.box(0, 0, d / 2 + 0.03, 3.4, 2.5, 0.06, DARK);
    for (const s of [-1, 1]) F.box(s * 2.4, 0, d / 2 + 0.1, 1.2, 2.45, 0.03, WHITE, M.rail, { top: false });
    F.sign(0, 3.5, d / 2 + 0.55, 6.6, 6.6 * SH / SW, 'post');
    F.box(0, 3.4, d / 2 + 0.4, 6.8, 1.45, 0.26, DARK, M.metal);
    F.box(0, h - 0.1, d / 2 - 0.1, w + 0.3, 0.7, 0.35, POSTRED);
    F.cyl(5.4, 0, d / 2 + 1.4, 0.27, 0.27, 1.25, POSTRED, M.metal, 12); F.ball(5.4, 1.28, d / 2 + 1.4, 0.34, 0.22, 0.34, POSTRED, M.metal, 10, 3, 0);
  }
  { const F = frame('postsup'); F.box(0, 0, 0, 26, 7.3, 10, CREAM, M.gov, { seed: 0.71, topMat: M.roof, topCol: CONC }); F.box(0, 2.9, 5.7, 8, 0.4, 1.6, POSTRED, M.plain, { bottom: true }); F.sign(0, 3.35, 6.45, 5.4, 5.4 * SH / SW, 'post'); }
  { const F = frame('bsnl'); F.box(0, 0, 0, 20, 10.5, 14, lin('#e9e2d0'), M.gov, { seed: 0.32, topMat: M.roof, topCol: CONC }); F.sign(0, 8.7, 7.2, 6, 6 * SH / SW, 'bsnl');
    const T = B.frame(L.bsnl[0] + 14, L.bsnl[1] - 6, 0);      // the mobile mast
    for (let i = 0; i < 12; i++) { const y = i * 3, r = 1.7 - i * 0.115, r2 = 1.7 - (i + 1) * 0.115, col = i % 2 ? WHITE : lin('#c0301c');
      for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { T.tube([sx * r, y, sz * r], [sx * r2, y + 3, sz * r2], 0.06, 0.06, col, M.metal, 4); T.tube([sx * r, y, sz * r], [-sz * r2, y + 3, sx * r2], 0.03, 0.03, col, M.metal, 3); } }
    for (const a of [0, 2.1, 4.2]) T.box(Math.sin(a) * 0.55, 34, Math.cos(a) * 0.55, 0.3, 1.8, 0.18, WHITE, M.metal);
  }
  // the Collector Office arch on SH 237, and the office with its green-pillared porch
  { const F = frame('collgate'); archway(B, F, 8.4, 4.3, 1.25, CREAM, lin('#b3955f'), 'collgate'); gateLeaves(F, 8.3, 2.5); }
  {
    const F = frame('collector');
    const pz = 9 + 3.2;
    F.box(0, 4.0, pz, 13, 0.9, 6.4, CREAM, M.plain, { bottom: true });
    for (const x of [-5.6, -1.9, 1.9, 5.6]) F.cyl(x, 0, pz + 2.7, 0.34, 0.3, 4.0, lin('#7f8f52'), M.plain, 12);
    F.sign(0, 4.05, pz + 3.23, 4.4, 4.4 * SH / SW, 'prashasan');
    for (let i = -6; i <= 6; i += 2) F.box(i * 5.5, 0, 9.15, 0.6, 10.5, 0.45, lin('#7f8f52'));
    flag(B, F, -9, 15, 0, 8.5, 1.9);
  }
  // the half-round hall with its grey roof, beside SH 237
  {
    const F = frame('semi'), R = 19, N = 22;
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + i / N * Math.PI, b = -Math.PI / 2 + (i + 1) / N * Math.PI;
      const pa = [Math.sin(a) * R, Math.cos(a) * R - 7], pb = [Math.sin(b) * R, Math.cos(b) * R - 7], len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      B.face([F.pt(pa[0], 0, pa[1]), F.pt(pb[0], 0, pb[1]), F.pt(pb[0], 7.4, pb[1]), F.pt(pa[0], 7.4, pa[1])], F.dir(Math.sin((a + b) / 2), 0, Math.cos((a + b) / 2)), CREAM, M.gov, [[i * len, 0], [(i + 1) * len, 0], [(i + 1) * len, 7.4], [i * len, 7.4]], N * len, 7.4, 0.2);
      B.face([F.pt(pa[0] * 1.07, 7.2, pa[1] + Math.cos(a) * 1.3), F.pt(pb[0] * 1.07, 7.2, pb[1] + Math.cos(b) * 1.3), F.pt(0, 10.4, -7)], F.dir(Math.sin((a + b) / 2) * 0.35, 0.94, Math.cos((a + b) / 2) * 0.35), lin('#9fa6aa'), M.tin, [[0, 0], [len, 0], [len / 2, 20]], 1, 1, 0.1);
    }
    F.box(0, 0, -7.2, R * 2, 7.4, 0.5, CREAM, M.gov, { seed: 0.9 });
  }
  // District and Sessions Court: a long two-storey front with a columned porch
  {
    const F = frame('court');
    F.box(0, 0, 0, 48, 8.0, 14, lin('#e7d6b4'), M.gov, { seed: 0.12, topMat: M.roof, topCol: CONC });
    F.box(0, 5.6, 10, 18, 1.0, 6, lin('#efe4c8'), M.plain, { bottom: true });
    for (let i = 0; i < 6; i++) F.cyl(-8 + i * 3.2, 0, 12.4, 0.36, 0.3, 5.6, lin('#c96f4a'), M.plain, 12);
    F.sign(0, 6.65, 13.05, 11, 11 * SH / SW, 'court'); F.box(0, 6.6, 12.9, 11.3, 2.2, 0.24, lin('#c96f4a'));
    F.box(0, 8.0, 6.85, 48.4, 0.5, 0.5, lin('#c96f4a'));
    flag(B, F, 14, 10, 0, 7.5);
    const G = frame('court2'); G.box(0, 0, 0, 52, 7.4, 14, lin('#e2cfae'), M.gov, { seed: 0.52, topMat: M.roof, topCol: CONC });
  }
  {
    const F = frame('hospital'); F.sign(0, 7.0, 7.75, 13, 13 * SH / SW, 'hospital'); F.box(0, 3.0, 9.6, 9, 0.4, 4.4, WHITE, M.plain, { bottom: true }); for (const x of [-4, 4]) F.cyl(x, 0, 11.4, 0.2, 0.2, 3, WHITE, M.plain, 8);
    // Entrance/exit gate integrated into the compound wall gap (segments 506..508) leading directly onto the road
    const G = B.frame(-98.25, -1.05, Math.atan2(8.3, 3.9));
    for (const s of [-1, 1]) {
      G.box(s * 4.59, -0.1, 0, 0.65, 2.55, 0.65, lin('#d9caa8'));
      G.box(s * 4.59, 2.45, 0, 0.78, 0.16, 0.78, lin('#9e4a2e'), M.plain, { noSolid: true });
      G.box(s * 4.59, 0.4, 0, 0.72, 2.8, 0.72, lin('#d9caa8'), M.plain, { noSolid: true });
    }
    G.box(0, 3.45, 0, 9.2, 0.55, 0.48, lin('#0d5c3a'), M.plain, { bottom: true, noSolid: true });
    G.sign(0, 3.50, 0.28, 4.8, 0.84, 'hospital');
    G.sign(0, 3.50, -0.28, 4.8, 0.84, 'hospital', true);
    gateLeaves(G, 8.2, 2.2);
    G.box(0, -0.05, 4.5, 8.2, 0.08, 17.0, CONC, M.pavers, { noSolid: true });
  }
  // B. N. Rau square garden: hedges, flower beds, the board
  {
    const F = frame('garden');
    hoarding(F, 0, 2.4, 'bnrau', 5.2);
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; F.ball(Math.sin(a) * 6.5, 0.28, Math.cos(a) * 3.2 - 2, 0.5, 0.42, 0.5, lin('#3c6322'), M.leaf, 7, 4); }
    for (let i = 0; i < 30; i++) F.ball((rnd() - 0.5) * 9, 0.22, (rnd() - 0.5) * 4 - 2, 0.2, 0.16, 0.2, [lin('#d7263d'), lin('#f6c90e'), lin('#f17105')][i % 3], M.leaf, 7, 4);
  }
}

// Shivtirth: Chhatrapati Shivaji Maharaj on a rearing horse, sword raised, on a tapering stone plinth
function buildShivtirth(B, rnd) {
  const L = MAP.lm;
  const F = B.frame(L.shivaji[0], L.shivaji[1], L.shivaji[2]);
  F.cyl(0, 0, 0, 8.2, 8.2, 0.35, STONE, M.stone, 28);
  F.cyl(0, 0.35, 0, 6.2, 6.0, 0.45, lin('#cbb897'), M.stone, 24);
  // plinth: three tapered courses
  const tier = (y, w0, d0, w1, d1, h, col) => {
    const c = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4], n = [(a[0] + b[0]) / 2, 0.15, (a[1] + b[1]) / 2], nl = Math.hypot(...n);
      const wid = Math.abs(a[0] - b[0]) ? w0 : d0;
      B.face([F.pt(a[0] * w0 / 2, y, a[1] * d0 / 2), F.pt(b[0] * w0 / 2, y, b[1] * d0 / 2), F.pt(b[0] * w1 / 2, y + h, b[1] * d1 / 2), F.pt(a[0] * w1 / 2, y + h, a[1] * d1 / 2)], F.dir(n[0] / nl, n[1] / nl, n[2] / nl), col, M.stone, [[0, y], [wid, y], [wid, y + h], [0, y + h]], wid, h, 0.44);
    }
    F.box(0, y + h - 0.02, 0, w1 + 0.1, 0.06, d1 + 0.1, col, M.stone);
  };
  tier(0.8, 5.4, 7.4, 5.0, 7.0, 0.7, STONE);
  tier(1.5, 4.2, 6.2, 3.1, 5.0, 4.2, lin('#b79a74'));
  tier(5.7, 3.6, 5.5, 3.8, 5.7, 0.45, STONE);
  F.sign(0, 2.9, 3.0, 2.9, 2.9 * SH / SW, 'shiv');
  // the horse, facing along +z of the statue, rearing on its hind legs
  const Y = 6.15, br = BRONZE, T = (p, q, r0, r1) => F.tube([p[0], p[1] + Y, p[2]], [q[0], q[1] + Y, q[2]], r0, r1, br, M.bronze, 10);
  const S = (c, rx, ry, rz) => F.ball(c[0], c[1] + Y, c[2], rx, ry, rz, br, M.bronze, 12, 8);
  S([0, 1.75, -0.85], 0.62, 0.72, 0.80);                       // haunches
  T([0, 1.75, -0.85], [0, 2.55, 0.65], 0.62, 0.55);            // barrel, rising to the chest
  S([0, 2.55, 0.68], 0.56, 0.66, 0.58);
  T([0, 2.75, 0.85], [0, 4.05, 1.55], 0.40, 0.23);             // neck
  S([0, 4.10, 1.60], 0.26, 0.28, 0.30);
  T([0, 4.10, 1.62], [0, 3.62, 2.28], 0.24, 0.11);             // head
  for (const s of [-1, 1]) T([s * 0.13, 4.28, 1.50], [s * 0.18, 4.62, 1.46], 0.07, 0.015);
  for (let i = 0; i < 6; i++) T([0, 3.0 + i * 0.23, 0.72 + i * 0.13], [0, 2.8 + i * 0.22, 0.30 + i * 0.13], 0.11, 0.03);      // mane
  for (const s of [-1, 1]) {
    // hind legs: planted on the plinth
    T([s * 0.42, 1.60, -0.95], [s * 0.45, 0.95, -0.55], 0.30, 0.17);
    T([s * 0.45, 0.95, -0.55], [s * 0.45, 0.42, -1.15], 0.17, 0.10);
    T([s * 0.45, 0.42, -1.15], [s * 0.45, 0.05, -0.98], 0.10, 0.12);
  }
  // forelegs in the air
  T([-0.36, 2.35, 0.95], [-0.40, 2.25, 1.85], 0.20, 0.12); T([-0.40, 2.25, 1.85], [-0.40, 1.50, 1.95], 0.12, 0.08); T([-0.40, 1.50, 1.95], [-0.40, 1.30, 2.12], 0.08, 0.11);
  T([0.36, 2.40, 0.95], [0.40, 2.75, 1.80], 0.20, 0.12); T([0.40, 2.75, 1.80], [0.40, 2.15, 2.25], 0.12, 0.08); T([0.40, 2.15, 2.25], [0.40, 2.02, 2.46], 0.08, 0.11);
  T([0, 1.90, -1.45], [0, 1.35, -2.15], 0.17, 0.13); T([0, 1.35, -2.15], [0, 0.35, -2.35], 0.15, 0.03);      // tail
  // the saddle cloth and the rider
  F.box(0, Y + 2.35, -0.15, 1.34, 0.12, 1.0, br, M.bronze);
  for (const s of [-1, 1]) { T([s * 0.28, 2.75, -0.15], [s * 0.70, 2.30, 0.30], 0.20, 0.14); T([s * 0.70, 2.30, 0.30], [s * 0.70, 1.55, 0.22], 0.13, 0.09); T([s * 0.70, 1.55, 0.18], [s * 0.70, 1.48, 0.45], 0.08, 0.08); }
  T([0, 2.65, -0.22], [0, 3.72, 0.02], 0.34, 0.30);            // torso
  S([0, 3.72, 0.02], 0.40, 0.30, 0.28);
  S([0, 4.22, 0.08], 0.22, 0.25, 0.23);                        // head and the jiretop (crown-like turban)
  T([0, 4.38, 0.04], [0, 4.68, -0.08], 0.25, 0.10);
  S([0, 4.72, -0.10], 0.08, 0.10, 0.08);
  T([0, 4.10, 0.22], [0, 3.88, 0.30], 0.12, 0.03);             // beard
  T([0, 3.55, -0.30], [0, 2.35, -1.05], 0.28, 0.42);           // cloak
  T([0.34, 3.70, 0.02], [0.80, 3.98, 0.20], 0.13, 0.10); T([0.80, 3.98, 0.20], [0.92, 4.68, 0.35], 0.10, 0.075);      // sword arm raised
  T([0.92, 4.62, 0.35], [0.98, 4.92, 0.38], 0.045, 0.045);
  T([0.98, 4.90, 0.38], [1.22, 6.15, 0.62], 0.05, 0.012);
  F.box(0.97, Y + 4.86, 0.38, 0.30, 0.06, 0.12, br, M.bronze);
  T([-0.34, 3.68, 0.02], [-0.58, 3.05, 0.40], 0.13, 0.09); T([-0.58, 3.05, 0.40], [-0.14, 3.02, 0.88], 0.09, 0.07);   // rein hand
  // saffron flags, lamp posts, red ixora beds round the plinth
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283 + 0.39, x = Math.sin(a) * 7.4, z = Math.cos(a) * 7.4;
    F.cyl(x, 0.35, z, 0.06, 0.045, 4.4, TIN, M.metal, 6);
    B.face([F.pt(x, 4.7, z), F.pt(x + 1.4, 4.3, z), F.pt(x, 3.9, z)], F.dir(0, 0, 1), SAFFRON, M.plain, null);
    F.ball(x, 4.85, z, 0.14, 0.14, 0.14, [1.0, 0.9, 0.7], M.lamp, 6, 4);
  }
  for (let i = 0; i < 90; i++) { const a = rnd() * 6.283, r = 9 + rnd() * 3; const fleur = rnd() < 0.35; F.ball(Math.sin(a) * r, 0.2, Math.cos(a) * r, 0.5, 0.32, 0.5, lin('#35611f'), M.leaf, 9, 5); if (fleur) for (let k = 0; k < 6; k++) F.ball(Math.sin(a) * r + (rnd() - 0.5) * 0.7, 0.45 + rnd() * 0.12, Math.cos(a) * r + (rnd() - 0.5) * 0.7, 0.09, 0.08, 0.09, lin('#d3161d'), M.plain, 6, 4); }
  // the round hall behind, with its shallow grey dome
  const H = B.frame(L.shivhall[0], L.shivhall[1], L.shivhall[2]);
  H.cyl(0, 0, 0, 17, 17, 6.2, CREAM, M.house, 32, false);
  H.cyl(0, 6.2, 0, 18.4, 18.4, 0.5, WHITE, M.plain, 32);
  H.ball(0, 6.7, 0, 16.5, 5.4, 16.5, lin('#a8adb0'), M.tin, 32, 6, 0);
  H.cyl(0, 12.0, 0, 0.5, 0.2, 1.4, SAFFRON, M.metal, 8);
  hoarding(B.frame(L.shivaji[0] - 22, L.shivaji[1] + 16, L.shivaji[2]), 0, 0, 'shiv', 6.4);
}

function buildTown(B, rnd) {
  const L = MAP.lm, frame = (k) => B.frame(L[k][0], L[k][1], L[k][2]);
  // Sanvidhan chowk (Street View): a copper-bronze open book carved with relief figures, on a grey pedestal inside an iron railing
  {
    const F = frame('sanvidhan'), COPPER = lin('#c0733a'), COPPER2 = lin('#8a4f22'), GREY = lin('#8d8c88');
    F.cyl(0, 0, 0, 5.4, 5.4, 0.4, STONE, M.stone, 24); F.cyl(0, 0.4, 0, 3.7, 3.7, 0.9, GREY, M.stone, 24);
    for (let k = 0; k < 28; k++) { const a = k / 28 * 6.2832; F.cyl(Math.sin(a) * 4.5, 0.4, Math.cos(a) * 4.5, 0.05, 0.05, 1.1, IRON, M.metal, 5); }
    F.box(0, 1.3, 0.2, 3.2, 1.0, 1.9, GREY, M.stone);
    for (const sg of [-1, 1]) B.face([F.pt(0, 2.3, 1.5), F.pt(sg * 2.5, 2.8, 1.5), F.pt(sg * 2.5, 4.9, -0.2), F.pt(0, 4.4, -0.2)], F.dir(-sg * 0.15, 0.77, 0.62), COPPER, M.metal, null);
    F.box(0, 2.3, 1.45, 0.16, 2.1, 0.16, COPPER2, M.metal, { noSolid: true });
    for (const sg of [-1, 1]) for (let k = 0; k < 4; k++) F.box(sg * (0.55 + k * 0.5), 3.0 + k * 0.28, 1.2 - k * 0.3, 0.34, 1.0 - k * 0.1, 0.1, COPPER2, M.metal, { noSolid: true });
    hoarding(F, 9.5, 2.0, 'sanvidhan', 5.6);
  }
  // the new ST bus stand: platforms under tin roofs, red buses in their bays
  {
    const F = frame('busstand');
    F.box(0, 0, -14, 62, 4.4, 8, CREAM, M.shop, { seed: 0.6, topMat: M.roof, topCol: CONC });
    F.box(0, 4.4, -3, 66, 0.22, 15, TIN, M.tin, { bottom: true });
    for (let x = -30; x <= 30; x += 7.5) F.cyl(x, 0, 3.6, 0.13, 0.13, 4.4, lin('#b3261c'), M.metal, 8);
    F.sign(0, 4.7, 4.6, 17, 17 * SH / SW, 'bus'); F.box(0, 4.6, 4.45, 17.3, 3.4, 0.2, lin('#b3261c'));
    for (let i = 0; i < 7; i++) if (i !== 3) stBus(F, -27 + i * 9, 13 + (i % 3) * 0.8, 0);
    stBus(F, -18, 31, 1.5708); stBus(F, 14, 33, 1.5);
    hoarding(F, 24, 40, 'cotton', 8);
  }
  // City Police Station (Realistic 2-storey Maharashtra Police civic building)
  {
    const F = frame('police');
    const PBLUE = lin('#1b3f8f'), PRED = lin('#b32025'), PCREAM = lin('#e7dac0'), PTRIM = lin('#f2ece0');
    F.box(0, 0, 0, 26.8, 0.55, 13.8, CONC, M.stone);
    F.box(0, 0.55, 0, 26.0, 7.6, 13.0, PCREAM, M.gov, { seed: 0.83, topMat: M.roof, topCol: CONC });
    F.box(0, 4.15, 6.65, 26.5, 0.24, 0.5, PTRIM, M.stone, { noSolid: true });
    F.box(0, 8.15, 6.45, 26.6, 0.55, 0.42, PBLUE, M.plain, { noSolid: true });
    F.box(0, 8.70, 6.45, 26.6, 0.22, 0.42, PRED, M.plain, { noSolid: true });
    F.box(0, 8.15, -6.35, 26.4, 0.75, 0.35, PCREAM, M.stone, { noSolid: true });
    F.box(0, 0, 8.2, 10.2, 0.38, 3.2, CONC, M.stone, { noSolid: true });
    F.box(0, 0, 9.6, 8.2, 0.20, 0.9, CONC, M.stone, { noSolid: true });
    for (const px of [-4.4, -1.7, 1.7, 4.4]) {
      F.box(px, 0.38, 9.0, 0.48, 3.65, 0.48, PTRIM, M.stone);
      F.box(px, 0.38, 9.0, 0.62, 0.24, 0.62, PBLUE, M.stone, { noSolid: true });
    }
    F.box(0, 4.0, 8.1, 10.4, 0.42, 3.5, PTRIM, M.stone, { bottom: true });
    F.box(0, 0.55, 6.55, 3.0, 2.85, 0.14, lin('#4a2c1a'), M.plain, { noSolid: true });
    F.box(0, 1.35, 6.63, 2.3, 1.5, 0.06, lin('#1c2a38'), M.glass, { noSolid: true });
    for (const lx of [-2.4, 2.4]) F.ball(lx, 3.72, 8.8, 0.12, 0.14, 0.12, [1.0, 0.88, 0.55], M.lamp, 6, 4);
    F.sign(0, 4.48, 9.95, 8.8, 8.8 * SH / SW, 'police');
    F.box(0, 4.42, 9.78, 9.2, 1.85, 0.22, PBLUE, M.plain, { noSolid: true });
    for (const fy of [1.25, 4.95]) {
      for (const wx of [-10.6, -7.2, 7.2, 10.6]) {
        F.box(wx, fy, 6.54, 2.1, 1.65, 0.08, lin('#1b2836'), M.glass, { noSolid: true });
        for (const gx of [-0.55, 0, 0.55]) F.box(wx + gx, fy, 6.59, 0.05, 1.65, 0.04, DARK, M.metal, { noSolid: true });
        F.box(wx, fy + 1.68, 6.76, 2.45, 0.14, 0.52, PTRIM, M.stone, { noSolid: true });
      }
      if (fy > 4.0) {
        for (const wx of [-3.4, 0, 3.4]) {
          F.box(wx, fy, 6.54, 2.1, 1.65, 0.08, lin('#1b2836'), M.glass, { noSolid: true });
          F.box(wx, fy + 1.68, 6.76, 2.45, 0.14, 0.52, PTRIM, M.stone, { noSolid: true });
        }
      }
    }
    F.cyl(-8.5, 8.15, -2.5, 0.14, 0.06, 7.5, lin('#8a9096'), M.metal, 8);
    F.ball(-8.5, 15.8, -2.5, 0.16, 0.16, 0.16, [1.0, 0.15, 0.1], M.lamp, 6, 4);
    F.cyl(8.5, 8.15, -3.5, 0.95, 0.95, 1.5, lin('#1b1d20'), M.plain, 12);
    flag(B, F, 9, 10.5, 0, 7.5);
  }
  { const F = frame('dccbank'); F.box(0, 0, 0, 22, 10.6, 13, lin('#efe3c6'), M.gov, { seed: 0.28, topMat: M.roof, topCol: CONC }); F.sign(0, 8.9, 6.7, 12, 12 * SH / SW, 'bank'); }
  { const F = frame('sbi'); F.box(0, 0, 0, 24, 10.6, 14, lin('#dfe6ee'), M.gov, { seed: 0.48, topMat: M.roof, topCol: CONC }); F.sign(0, 8.8, 7.2, 10, 10 * SH / SW, 'sbi'); }
  // Tenga Chowk (Street View): a brick-red tiled roundabout, a tall dark ribbed tapering tower, bronze figures with raised arms and planters
  {
    const F = frame('rotary'), BRICK = lin('#a84a33'), BRONZE = lin('#5d4524'), SLATE = lin('#3a3a40');
    F.cyl(0, 0, 0, 5.3, 5.3, 0.5, BRICK, M.kerb, 28, false); F.cyl(0, 0.5, 0, 4.4, 4.4, 0.12, GREEN, M.lawn, 28);
    F.cyl(0, 0.0, 0, 5.34, 5.34, 0.16, lin('#e0b020'), M.kerb, 28, false);
    let y = 0.6;
    for (let k = 0; k < 10; k++) { const r = 1.6 - 0.125 * k; F.cyl(0, y, 0, r, r * 0.92, 0.9, SLATE, M.stone, 8); F.cyl(0, y + 0.82, 0, r * 0.97, r * 0.97, 0.08, lin('#25252a'), M.stone, 8); y += 0.9; }
    F.cyl(0, y, 0, 0.42, 0.14, 1.2, SLATE, M.stone, 8); F.ball(0, y + 1.35, 0, 0.2, 0.3, 0.2, lin('#c9a227'), M.metal, 8, 5);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.5708 + 0.785, x = Math.sin(a) * 3.0, z = Math.cos(a) * 3.0;
      F.cyl(x, 0.5, z, 0.34, 0.24, 1.7, BRONZE, M.metal, 8); F.ball(x, 2.4, z, 0.22, 0.27, 0.22, BRONZE, M.metal, 8, 5);
      F.tube([x, 2.0, z], [x + Math.cos(a) * 0.25, 3.1, z - Math.sin(a) * 0.25], 0.07, 0.06, BRONZE, M.metal, 5);
      F.tube([x, 2.0, z], [x - Math.cos(a) * 0.3, 1.7, z + Math.sin(a) * 0.3], 0.07, 0.06, BRONZE, M.metal, 5);
    }
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832 + 0.3, x = Math.sin(a) * 4.0, z = Math.cos(a) * 4.0; F.cyl(x, 0.5, z, 0.3, 0.2, 0.45, TERRA, M.plain, 8); F.ball(x, 1.0, z, 0.32, 0.28, 0.32, GREEN, M.leaf, 6, 4); }
  }
  // State Bank Chowk (Street View): a small brick-red plinth with two cupped bronze hands holding a dove, in the middle of the crossing
  {
    const R = MAP.route, ds = MAP.L / MAP.n, i = Math.floor(MAP.junctions[3][0] / ds), F = B.frame(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]);
    const BRICK = lin('#a84a33'), BRONZE = lin('#6a4a24'), BRONZE2 = lin('#8a6430');
    F.cyl(0, 0, 0, 0.9, 0.9, 0.7, BRICK, M.kerb, 16); F.cyl(0, 0.7, 0, 0.75, 0.55, 0.5, BRICK, M.kerb, 16);
    for (const sg of [-1, 1]) {
      F.tube([sg * 0.22, 1.2, 0], [sg * 0.5, 2.4, 0.0], 0.26, 0.22, BRONZE, M.metal, 8);
      F.tube([sg * 0.5, 2.4, 0.0], [sg * 0.85, 3.5, 0.0], 0.22, 0.14, BRONZE, M.metal, 8);
      for (let f = 0; f < 3; f++) F.tube([sg * 0.85, 3.4, (f - 1) * 0.12], [sg * 0.62, 3.95, (f - 1) * 0.1], 0.05, 0.035, BRONZE2, M.metal, 4);
    }
    F.ball(0, 3.4, 0, 0.55, 0.22, 0.4, BRONZE, M.metal, 8, 4);
    F.ball(0, 3.85, 0, 0.3, 0.2, 0.17, BRONZE2, M.metal, 8, 5); F.ball(0, 4.0, 0.17, 0.09, 0.09, 0.09, BRONZE2, M.metal, 6, 4);
    for (const sg of [-1, 1]) F.box(sg * 0.35, 3.9, -0.05, 0.5, 0.05, 0.22, BRONZE2, M.metal, { noSolid: true });
    // the vegetable vendors' umbrellas along both pavements around the chowk
    const cols = [lin('#f1ece0'), lin('#e8731c'), lin('#2a5db0'), lin('#c4161c'), lin('#2e8b57'), lin('#f1ece0')];
    for (let k = 0; k < 14; k++) {
      const j = Math.floor((1255.3 - 38 + k * 5.6) / ds), th = R[j * 3 + 2], side = k % 2 ? 1 : -1, d = side * (9.2 + (k % 3) * 0.5);
      const G = B.frame(R[j * 3] + Math.cos(th) * d, R[j * 3 + 1] - Math.sin(th) * d, th);
      G.cyl(0, 0, 0, 0.03, 0.03, 2.2, IRON, M.metal, 5); G.cyl(0, 1.95, 0, 1.25, 0.08, 0.38, cols[k % cols.length], M.cloth, 10);
      G.box(0, 0, 0.6, 1.1, 0.7, 0.7, lin('#8a6a3c'), M.plain, { noSolid: true });
      for (let c = 0; c < 4; c++) G.ball((c - 1.5) * 0.24, 0.8, 0.6, 0.11, 0.09, 0.11, [lin('#c4161c'), lin('#4a8f29'), lin('#e8731c'), lin('#7b3f98')][c], M.plain, 5, 4);
    }
    // SHAKTI ARMOURY & DBZ POWERS shop on the State Bank Chowk roadside plaza
    {
      const S = B.frame(ARMOURY.x, ARMOURY.z, ARMOURY.a), CYAN = [0.18, 0.88, 1.0], NAVY = lin('#0d1c36'), GOLD = [1.0, 0.72, 0.14];
      S.box(0, -0.04, 1.8, 9.8, 0.12, 11.2, CONC, M.pavers, { noSolid: true });
      S.box(0, 0, -0.5, 8.6, 4.6, 6.2, NAVY, M.shop, { topMat: M.roof, topCol: DARK });
      S.box(0, 4.6, -0.5, 8.8, 0.35, 6.5, lin('#183a66'), M.metal);
      S.box(0, 2.95, 3.3, 8.6, 0.22, 1.8, lin('#13284a'), M.metal, { bottom: true });
      S.sign(0, 3.25, 4.18, 7.6, 7.6 * SH / SW, 'armoury');
      for (const sx of [-3.9, 3.9]) { S.cyl(sx, 0, 3.8, 0.14, 0.14, 3.0, DARK, M.metal, 8); S.cyl(sx, 2.2, 3.8, 0.17, 0.17, 0.7, CYAN, M.lamp, 8); }
      // Counter & glowing DBZ energy orb pedestal outside the open storefront
      S.box(-1.6, 0, 3.2, 3.4, 0.98, 0.72, lin('#2a313e'), M.metal, { noSolid: true });
      S.box(-1.6, 0.98, 3.2, 3.5, 0.06, 0.80, CYAN, M.lamp, { noSolid: true });
      S.cyl(2.1, 0, 3.4, 0.34, 0.28, 1.15, DARK, M.metal, 10);
      S.ball(2.1, 1.52, 3.4, 0.34, 0.34, 0.34, CYAN, M.lamp, 12, 8);
      // Tall energy beacon on roof so players spot State Bank Chowk Armoury from far away
      S.cyl(0, 4.95, 0, 0.18, 0.10, 14, CYAN, M.lamp, 8);
      S.ball(0, 18.8, 0, 0.65, 0.65, 0.65, GOLD, M.lamp, 12, 8);
    }
  }
  // Indira Gandhi Market Road by Apsara Talkies (Street View): the road crosses an open drain on a culvert with railings
  {
    const R = MAP.route, ds = MAP.L / MAP.n, i = Math.floor(1700 / ds), F = B.frame(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]), RAIL = lin('#d8d2c4');
    for (const sg of [-1, 1]) {
      F.box(sg * 17.3, 0.02, 0, 17.6, 0.04, 3.4, lin('#2d4034'), M.water, { noSolid: true });                       // the drain, dark water
      for (const z of [-1.9, 1.9]) F.box(sg * 17.3, 0, z, 17.6, 0.5, 0.25, lin('#9a968c'), M.stone, { noSolid: true });  // its concrete edges
      F.box(sg * 8.4, 0.9, 0, 0.1, 0.09, 7.2, RAIL, M.metal, { noSolid: true }); F.box(sg * 8.4, 0.45, 0, 0.1, 0.07, 7.2, RAIL, M.metal, { noSolid: true });
      for (let k = -3; k <= 3; k++) F.box(sg * 8.4, 0, k * 1.2, 0.12, 1.0, 0.12, RAIL, M.metal, { noSolid: true });
    }
  }
  // Kedareshwar Mahadev temple: hall on pillars and a curving shikhara with its kalash and pennant
  const temple = (key, s, wall, sign) => {
    const F = B.frame(L[key][0], L[key][1], L[key][2]);
    F.box(0, 0, 0, 12 * s, 0.8, 18 * s, STONE, M.stone);
    F.box(0, 0.8, -4.5 * s, 7 * s, 5 * s, 7 * s, wall, M.plain);
    let y = 0.8 + 5 * s, w = 6.8 * s;
    for (let i = 0; i < 11; i++) { const h = 0.75 * s; F.box(0, y, -4.5 * s, w, h * 0.78, w, i % 2 ? SAFFRON : wall); F.box(0, y + h * 0.78, -4.5 * s, w * 0.86, h * 0.22, w * 0.86, TERRA); y += h; w *= 0.865; }
    F.ball(0, y + 0.3 * s, -4.5 * s, w * 0.75, 0.4 * s, w * 0.75, SAFFRON, M.metal, 10, 5); F.ball(0, y + 1.0 * s, -4.5 * s, 0.35 * s, 0.45 * s, 0.35 * s, lin('#e0a526'), M.metal, 10, 6);
    F.cyl(0, y + 1.2 * s, -4.5 * s, 0.05, 0.04, 2.2 * s, TIN, M.metal, 5);
    B.face([F.pt(0, y + 3.3 * s, -4.5 * s), F.pt(1.5 * s, y + 2.9 * s, -4.5 * s), F.pt(0, y + 2.5 * s, -4.5 * s)], F.dir(0, 0, 1), SAFFRON, M.plain, null);
    for (const x of [-4.5, -1.6, 1.6, 4.5]) for (const z of [1.2, 6.6]) F.cyl(x * s, 0.8, z * s, 0.28 * s, 0.24 * s, 3.4 * s, WHITE, M.plain, 10);
    F.box(0, 0.8 + 3.4 * s, 3.9 * s, 11 * s, 0.5, 7.4 * s, TERRA, M.plain, { bottom: true });
    if (sign) F.sign(0, 0.8 + 3.4 * s + 0.5, 7.7 * s, 7, 7 * SH / SW, sign);
  };
  temple('temple', 1, CREAM, 'mandir');
  temple('balaji', 0.85, WHITE, null);
  // Jama Masjid: prayer hall, green dome, two minarets
  {
    const F = frame('masjid');
    F.box(0, 0, 0, 20, 7.5, 16, WHITE, M.gov, { seed: 0.66, topMat: M.roof, topCol: CONC });
    F.cyl(0, 7.5, 0, 4.2, 4.2, 1.2, WHITE, M.plain, 20); F.ball(0, 8.7, 0, 4.3, 4.8, 4.3, lin('#1e7a4c'), M.metal, 20, 8, 0); F.cyl(0, 13.4, 0, 0.12, 0.05, 1.6, lin('#e0a526'), M.metal, 6);
    for (const s of [-1, 1]) { F.cyl(s * 10.4, 0, 8.4, 1.0, 0.8, 17, WHITE, M.plain, 12); for (const y of [9, 14]) F.cyl(s * 10.4, y, 8.4, 1.5, 1.5, 0.35, lin('#1e7a4c'), M.plain, 12); F.ball(s * 10.4, 17.4, 8.4, 1.0, 1.35, 1.0, lin('#1e7a4c'), M.metal, 12, 6, 0); F.cyl(s * 10.4, 18.6, 8.4, 0.07, 0.03, 1.0, lin('#e0a526'), M.metal, 5); }
  }
  // elevated water tanks
  for (const [e, n] of [[-295, 95], [215, 40], [250, 190]]) {
    const F = B.frame(-e, n, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; F.cyl(Math.sin(a) * 4, 0, Math.cos(a) * 4, 0.32, 0.28, 17, CONC, M.plain, 8); }
    for (const y of [6, 11.5]) F.cyl(0, y, 0, 4.4, 4.4, 0.35, CONC, M.plain, 24, false);
    F.cyl(0, 17, 0, 3.4, 6.2, 1.6, CONC, M.plain, 24); F.cyl(0, 18.6, 0, 6.2, 6.2, 4.4, lin('#c9d6da'), M.plain, 24); F.ball(0, 23, 0, 6.3, 1.4, 6.3, CONC, M.plain, 24, 4, 0);
  }
  // the real shops and hotels, where the maps have them
  const outils = { M, lin, B, SH, SW, bike };
  for (const [key, x, z, a, w, d, floors] of MAP.shops) bati(outils, B.frame(x, z, a), key, w, d, floors, rnd);
  // green road-name boards at the chowks
  for (const [k, s, side] of [['r_post', 936, -1], ['r_dhaman', 972, -1], ['r_sbc', 1278, -1], ['r_igm', 1930, -1], ['r_mahadev', 1872, 1], ['r_ntj', 2362, -1], ['r_bus', 2548, 1], ['r_mor', 612, -1]]) {
    const R = MAP.route, ds = MAP.L / MAP.n, i = Math.floor(s / ds) % MAP.n, th = R[i * 3 + 2], d = side * 11.0;
    const F = B.frame(R[i * 3] + Math.cos(th) * d, R[i * 3 + 1] - Math.sin(th) * d, th + Math.PI);
    for (const x of [-1.5, 1.5]) F.cyl(x, 0, 0, 0.05, 0.05, 3.4, IRON, M.metal, 6);
    F.sign(0, 2.75, 0.06, 3.6, 3.6 * SH / SW, k); F.sign(0, 2.75, -0.06, 3.6, 3.6 * SH / SW, k, true);
  }
  // B. C. Mor Marg along the maidan (Street View): rows of hawkers' stalls under coloured tarpaulins, scooters and bikes parked in front
  {
    const R = MAP.route, ds = MAP.L / MAP.n, TARPS = [lin('#2f6c9c'), lin('#c4161c'), lin('#2e8b57'), lin('#e8a31c'), lin('#f1ece0')];
    for (let s = 650, k = 0; s < 800; s += 7.5, k++) for (const side of [-1, 1]) {
      const i = Math.floor(s / ds) % MAP.n, th = R[i * 3 + 2], d = side * (9.3 + (k % 2) * 0.4);
      const G = B.frame(R[i * 3] + Math.cos(th) * d, R[i * 3 + 1] - Math.sin(th) * d, th + (side > 0 ? 0 : Math.PI));
      for (const x of [-1.5, 1.5]) G.cyl(x, 0, 0, 0.04, 0.04, 2.3, IRON, M.metal, 5);
      G.box(0, 2.25, 0, 3.6, 0.07, 2.2, TARPS[(k + (side > 0 ? 2 : 0)) % TARPS.length], M.cloth, { noSolid: true });
      G.box(0, 0, 0.3, 2.8, 0.85, 0.8, lin('#8a6a3c'), M.plain, { noSolid: true });
      if (k % 3 === 0) bike(B.frame(0, 0, 0), G.pt(0.9, 0, 2.0)[0], G.pt(0.9, 0, 2.0)[2], th + 1.4, [lin('#161618'), lin('#8c1c14'), lin('#16306a')][k % 3]);
    }
  }
  // Street View: Dhamangaon Road is a dual carriageway with a planted median, yellow-and-black kerb and a clipped hedge, from the Head Post Office chowk to State Bank Chowk
  {
    const R = MAP.route, ds = MAP.L / MAP.n, HEDGE = lin('#2f6b2a'), KY = lin('#e0b020'), KB = lin('#1b1b1b');
    for (let i = Math.ceil(975 / ds), k = 0; i * ds < 1232; i += 3, k++) {
      const F = B.frame(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]), L = ds * 3;
      F.box(0, 0, 0, 1.3, 0.26, L - 0.04, k % 2 ? KB : KY, M.kerb, { noSolid: true });
      F.ball(0, 0.62, 0, 0.55, 0.42, L * 0.5, HEDGE, M.leaf, 8, 5);
    }
  }
  // NATRAJ MUSIC ACADEMY, YAVATMAL ( MAIN LINE ): the huge median hoarding ahead of the start, then more of them all along the loop
  // (about one every 235 m, i.e. every twenty seconds or so): median giants, roadside hoardings, banners strung across the street
  {
    const R = MAP.route, ds = MAP.L / MAP.n, N = MAP.n, DARK = lin('#2a0a12');
    const idx = (s) => Math.floor(((s % MAP.L) + MAP.L) % MAP.L / ds) % N;
    const flat = (s, span, tol) => { let lo = 9, hi = -9; for (let k = -span; k <= span; k += ds) { const t = R[idx(s + k) * 3 + 2]; lo = Math.min(lo, t); hi = Math.max(hi, t); } return hi - lo < tol; };
    const clear = (s, m) => MAP.junctions.every((j) => { const d = Math.abs(((s - j[0] + MAP.L / 2 + MAP.L) % MAP.L) - MAP.L / 2); return d > m; });
    const lamps = (F, xs, y, z) => { for (const x of xs) for (const zz of z) { F.box(x, y, zz * 0.8, 0.45, 0.16, 0.3, lin('#222222'), M.metal, { noSolid: true }); F.box(x, y - 0.1, zz * 0.98, 0.28, 0.08, 0.1, [1, 0.93, 0.72], M.lamp, { noSolid: true }); } };
    // the giant on the median: three bands, two faces
    const giant = (s) => {
      const i = idx(s), th = R[i * 3 + 2], F = B.frame(R[i * 3], R[i * 3 + 1], th + Math.PI / 2);      // local x runs along the road, local z across it
      const W = 15, band = W * SH / SW, y0 = 4.6, top = y0 + 0.3 + band * 3;
      F.box(0, 0, 0, 14, 0.2, 1.2, lin('#bdb8ac'), M.stone, { noSolid: true });                     // the raised kerb of the median
      for (const x of [-5.4, 5.4]) { F.cyl(x, 0, 0, 0.34, 0.30, top + 0.9, IRON, M.metal, 10); F.box(x, 0, 0, 1.1, 0.35, 1.1, lin('#9a968c'), M.stone, { noSolid: true }); }
      F.box(0, y0 - 0.25, 0, W + 1.4, 0.22, 0.55, IRON, M.metal, { noSolid: true });
      F.box(0, top + 0.02, 0, W + 1.4, 0.22, 0.55, IRON, M.metal, { noSolid: true });
      F.box(0, y0, 0, W + 0.5, top - y0, 0.4, DARK, M.plain, { noSolid: true });
      ['natraj0', 'natraj1', 'natraj2'].forEach((k, n) => { const y = top - 0.15 - band * (n + 1); F.sign(0, y, 0.22, W, band, k); F.sign(0, y, -0.22, W, band, k, true); });
      lamps(F, [-6, -2, 2, 6], top + 0.3, [-1, 1]);
    };
    // a hoarding on two poles at the edge of the road, facing the traffic
    const roadside = (s, side) => {
      const i = idx(s), th = R[i * 3 + 2], d = side * 11.6;
      const F = B.frame(R[i * 3] + Math.cos(th) * d, R[i * 3 + 1] - Math.sin(th) * d, th + (side > 0 ? -Math.PI / 2 : Math.PI / 2) );      // local z points at the road
      const W = 9.5, band = W * SH / SW, y0 = 3.4, top = y0 + 0.24 + band * 2;
      for (const x of [-3.6, 3.6]) F.cyl(x, 0, 0, 0.16, 0.14, top + 0.7, IRON, M.metal, 8);
      F.box(0, y0, 0, W + 0.4, top - y0, 0.26, DARK, M.plain, { noSolid: true });
      ['natraj1', 'natraj2'].forEach((k, n) => { const y = top - 0.12 - band * (n + 1); F.sign(0, y, 0.15, W, band, k); F.sign(0, y, -0.15, W, band, k, true); });
      lamps(F, [-3, 0, 3], top + 0.2, [1]);
    };
    // a flex banner strung across the whole street between two poles
    const across = (s) => {
      const i = idx(s), th = R[i * 3 + 2], F = B.frame(R[i * 3], R[i * 3 + 1], th);      // local x across the road, local z along it
      const W = 15.4, band = 2.9, y0 = 6.0;
      for (const x of [-11.3, 11.3]) F.cyl(x, 0, 0, 0.17, 0.14, y0 + band + 1.1, IRON, M.metal, 8);
      F.box(0, y0 - 0.1, 0, W + 7.2, 0.08, 0.08, IRON, M.metal, { noSolid: true });
      F.box(0, y0 + band + 0.55, 0, W + 7.2, 0.08, 0.08, IRON, M.metal, { noSolid: true });
      for (const z of [0.04, -0.04]) F.sign(0, y0 + 0.1, z, W, band, 'natraj1', z < 0);
    };
    giant(895); NATRAJ.push({ kind: 'giant', s: 895 });
    const kinds = ['across', 'roadside', 'giant', 'roadside', 'across', 'roadside', 'giant', 'across'];
    let n = 0;
    for (let s0 = 130 + 235; s0 < MAP.L - 100; s0 += 235) {
      const kind = kinds[n++ % kinds.length];
      let s = s0, ok = false;
      for (const dx of [0, 14, -14, 28, -28, 42, -42, 56, -56]) {
        s = s0 + dx;
        if (Math.abs(s - 895) < 130 || !clear(s, kind === 'giant' ? 48 : 30) || !flat(s, kind === 'giant' ? 28 : 12, kind === 'giant' ? 0.045 : 0.09)) continue;
        ok = true; break;
      }
      if (!ok) continue;
      NATRAJ.push({ kind, s });
      if (kind === 'giant') giant(s); else if (kind === 'across') across(s); else roadside(s, n % 2 ? 1 : -1);
    }
    // where a long stretch was left bare (bends, chowks), add a roadside board wherever the road allows it
    for (let pass = 0; pass < 3; pass++) {
      const S = NATRAJ.map((b) => b.s).sort((a, b) => a - b);
      for (let k = 0; k < S.length; k++) {
        const a = S[k], b = k + 1 < S.length ? S[k + 1] : S[0] + MAP.L;
        if (b - a < 330) continue;
        for (let dx = 0; dx <= (b - a) / 2 - 90; dx += 12) {
          const c = a + (b - a) / 2 + (dx % 24 ? dx : -dx);
          if (!clear(c, 22) || !flat(c, 12, 0.18)) continue;
          NATRAJ.push({ kind: 'roadside', s: c % MAP.L }); roadside(c % MAP.L, n++ % 2 ? 1 : -1); break;
        }
      }
    }
  }
  // junction boards
  for (const [k, e, n, a] of [['tiranga', 38, -142, -0.5], ['cotton', -186, -462, 1.65], ['swachh', -186, -190, 1.6], ['sbi', 62, 385, 2.4], ['swachh', 404, -140, -1.5]]) hoarding(B.frame(-e, n, a), 0, 0, k, 5.6);
}

// electric poles with their sagging wires along the loop, and the hills that ring the plateau town
function buildStreets(B, rnd) {
  const R = MAP.route, n = MAP.n, ds = MAP.L / n;
  for (const side of [-1, 1]) {
    const poles = [];
    for (let s = side > 0 ? 9 : 27; s < MAP.L - 10; s += 34) {
      const i = Math.floor(s / ds) % n, th = R[i * 3 + 2], bit = side < 0 ? 1 : 2;
      if (+MAP.open[i] & bit) { poles.push(null); continue; }
      const d = side * 10.55, x = R[i * 3] + Math.cos(th) * d, z = R[i * 3 + 1] - Math.sin(th) * d;
      const F = B.frame(x, z, th);
      pole(F, 0, 0, 8.2);
      F.box(0, 7.7, 0, 1.5, 0.08, 0.1, IRON, M.metal); F.box(0, 7.15, 0, 1.0, 0.07, 0.1, IRON, M.metal);
      if (rnd() < 0.1) { F.box(0, 4.2, -0.32 * side, 0.9, 1.0, 0.5, lin('#6f7a6a'), M.metal); }
      poles.push({ x, z, th });
    }
    for (let k = 0; k < poles.length - 1; k++) {
      const a = poles[k], b = poles[k + 1];
      if (!a || !b || Math.hypot(b.x - a.x, b.z - a.z) > 44) continue;
      for (const [off, y] of [[-0.68, 7.76], [0.68, 7.76], [0.42, 7.2], [-0.2, 6.2]]) {
        const A = [a.x + Math.cos(a.th) * off, y, a.z - Math.sin(a.th) * off], C = [b.x + Math.cos(b.th) * off, y, b.z - Math.sin(b.th) * off];
        let prev = A;
        for (let j = 1; j <= 5; j++) {
          const t = j / 5, q = [A[0] + (C[0] - A[0]) * t, y - 1.1 * t * (1 - t) * (off === -0.2 ? 1.8 : 1), A[2] + (C[2] - A[2]) * t];
          B.tube(prev, q, 0.016, 0.016, DARK, M.plain, 3);
          prev = q;
        }
      }
    }
  }
  // the hills
  const noise = (t) => Math.sin(t * 3.1) * 0.5 + Math.sin(t * 7.7 + 1.3) * 0.3 + Math.sin(t * 17.3 + 4.1) * 0.2;
  const N = 150, c = [-60, -90];
  for (let ring = 0; ring < 2; ring++) {
    const r0 = 1150 + ring * 520;
    for (let i = 0; i < N; i++) {
      const pt = (k, f, up) => { const a = k / N * 6.283, r = r0 + noise(a * 2 + ring) * 120 + f; return [c[0] + Math.sin(a) * r, up ? (34 + ring * 38) * Math.max(0.18, 0.62 + noise(a * (1.6 + ring) + ring * 2) * 0.55) : -1, c[1] + Math.cos(a) * r]; };
      const A = pt(i, 0, false), C = pt(i + 1, 0, false), D = pt(i + 1, 260, true), E = pt(i, 260, true);
      const am = (i + 0.5) / N * 6.283;
      B.face([A, C, D, E], [-Math.sin(am) * 0.5, 0.866, -Math.cos(am) * 0.5], lin(ring ? '#59633a' : '#6a6a38'), M.leaf, [[0, 0], [1, 0], [1, 1], [0, 1]], 1, 1, 0.2);
    }
  }
}

// ---------------------------------------------------------------- tree meshes
function ico(sub) {
  const t = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(p => { const l = Math.hypot(...p); return p.map(v => v / l); });
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub; s++) {
    const mid = new Map(), m = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (!mid.has(k)) { const p = [0, 1, 2].map(i => V[a][i] + V[b][i]), l = Math.hypot(...p); mid.set(k, V.push(p.map(v => v / l)) - 1); } return mid.get(k); };
    F = F.flatMap(([a, b, c]) => { const ab = m(a, b), bc = m(b, c), ca = m(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]; });
  }
  return { V, F };
}
function treeMesh(species, far) {
  const v = [], idx = [], rnd = rng32(77 + species * 13);
  const push = (p, n, k) => { v.push(p[0], p[1], p[2], n[0], n[1], n[2], k); return v.length / 7 - 1; };
  const trunk = (a, b, r0, r1, segs) => {
    const base = v.length / 7;
    for (const [p, r] of [[a, r0], [b, r1]]) for (let i = 0; i < segs; i++) { const t = i / segs * 6.283; push([p[0] + Math.cos(t) * r, p[1], p[2] + Math.sin(t) * r], [Math.cos(t), 0.1, Math.sin(t)], 0); }
    for (let i = 0; i < segs; i++) { const j = (i + 1) % segs; idx.push(base + i, base + j, base + segs + i, base + j, base + segs + j, base + segs + i); }
  };
  const clump = (c, rx, ry, rz, sub) => {
    const S = ico(sub), base = v.length / 7;
    for (const p of S.V) {
      const j = 0.74 + rnd() * 0.52;
      push([c[0] + p[0] * rx * j, c[1] + p[1] * ry * j, c[2] + p[2] * rz * j], p, species === 2 ? 2 : 1);
    }
    for (const f of S.F) idx.push(base + f[0], base + f[1], base + f[2]);
  };
  if (species === 3) {          // coconut palm
    trunk([0, 0, 0], [0.35, 4.6, 0.1], 0.24, 0.17, far ? 4 : 7); trunk([0.35, 4.6, 0.1], [0.5, 9.0, 0.2], 0.17, 0.13, far ? 4 : 7);
    const nf = far ? 8 : 15;
    for (let i = 0; i < nf; i++) {
      const a = i * 2.4, up = 0.9 - (i / nf) * 1.2, L = 3.4 + rnd();
      let prev = [0.5, 9.0, 0.2], w0 = 0.12;
      for (let j = 1; j <= 4; j++) {
        const u = j / 4, p = [0.5 + Math.cos(a) * L * u * Math.cos(up), 9.0 + L * u * Math.sin(up) - 1.9 * u * u, 0.2 + Math.sin(a) * L * u * Math.cos(up)];
        const w = 0.62 * Math.sin(Math.PI * Math.min(0.97, u * 0.85 + 0.1)), sx = -Math.sin(a), sz = Math.cos(a);
        const b = v.length / 7;
        push([prev[0] + sx * w0, prev[1] - w0 * 0.3, prev[2] + sz * w0], [0, 1, 0], 1); push([prev[0] - sx * w0, prev[1] - w0 * 0.3, prev[2] - sz * w0], [0, 1, 0], 1);
        push([p[0] - sx * w, p[1] - w * 0.3, p[2] - sz * w], [0, 1, 0], 1); push([p[0] + sx * w, p[1] - w * 0.3, p[2] + sz * w], [0, 1, 0], 1);
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        prev = p; w0 = w;
      }
    }
  } else if (species === 4) {   // bush
    for (let i = 0; i < (far ? 1 : 4); i++) clump([(rnd() - 0.5) * 1.6, 0.7 + rnd() * 0.4, (rnd() - 0.5) * 1.6], far ? 1.5 : 1.0, 0.85, far ? 1.5 : 1.0, far ? 0 : 1);
  } else {
    // neem (round and dense), peepal (broad and tall), gulmohar (flat and spreading)
    const P = species === 0 ? { th: 3.2, cy: 5.4, R: 3.0, Ry: 2.1, n: 11, r: 1.55 } : species === 1 ? { th: 3.6, cy: 6.6, R: 3.9, Ry: 2.7, n: 15, r: 1.8 } : { th: 3.0, cy: 4.9, R: 4.0, Ry: 1.0, n: 12, r: 1.55 };
    trunk([0, 0, 0], [0.1, P.th, 0], 0.34, 0.22, far ? 4 : 8);
    if (far) {
      clump([0, P.cy, 0], P.R * 1.12, P.Ry * 1.1, P.R * 1.12, 1);
    } else {
      for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; trunk([0.1, P.th - 0.2, 0], [Math.cos(a) * P.R * 0.62, P.cy - 0.2 + rnd(), Math.sin(a) * P.R * 0.62], 0.18, 0.05, 5); }
      for (let i = 0; i < P.n; i++) {
        const a = i * 2.39996, f = Math.sqrt((i + 0.4) / P.n), r = P.r * (1.0 - f * 0.28);
        clump([Math.cos(a) * P.R * f * 0.86, P.cy + (1 - f) * P.Ry * 0.75 + (rnd() - 0.5) * P.Ry * 0.7, Math.sin(a) * P.R * f * 0.86], r, r * (species === 2 ? 0.5 : 0.76), r, 1);
      }
    }
  }
  return { v: new Float32Array(v), idx: new Uint16Array(idx) };
}

// ---------------------------------------------------------------- GPU
const NEAR_TREES = 105, FAR_TREES = 560;
export class Ville {
  constructor(gl, opt = {}) {
    this.gl = gl;
    this.pr = new Program(gl, TOWN_VS, TOWN_FS, 'town');
    this.prTree = new Program(gl, TREE_VS, TREE_FS, 'trees');
    this.prDepth = new Program(gl, TOWN_DEPTH_VS, TOWN_DEPTH_FS, 'town-depth');
    this.prTreeDepth = new Program(gl, TREE_DEPTH_VS, TREE_DEPTH_FS, 'tree-depth');
    this.shift = [0, 0, 0];
    this.ruins = new Float32Array(48);
    for (let i = 0; i < 12; i++) this.ruins[i * 4 + 2] = -1;
    this.ruinN = 0;
    this.ruinCount = 0;
    this.farTrees = FAR_TREES;
    this.farDist = 750;
    this.shadowOn = true;
    this.buildStatic();
    this.buildTrees();
    this.buildSigns();
    this.buildShadow(opt.shadowSize || 3072);
  }
  destroyZone(wx, wz, r) {
    const slot = (this.ruinN++) % 12;
    this.ruinCount = Math.min(12, this.ruinN);
    this.ruins[slot * 4] = wx;
    this.ruins[slot * 4 + 1] = wz;
    this.ruins[slot * 4 + 2] = r;
    this.ruins[slot * 4 + 3] = 1.0;
    const r2 = r * r;
    for (const s of this.solids) {
      const dx = s[0] - wx, dz = s[1] - wz;
      if (dx * dx + dz * dz < (r + Math.max(s[3], s[4])) ** 2 && s[5] > 0.65) {
        s[5] = 0.65;
        s[6] = 0;
      }
    }
    const x0 = Math.floor(wx - r), x1 = Math.ceil(wx + r), z0 = Math.floor(wz - r), z1 = Math.ceil(wz + r);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      if ((i - wx) * (i - wx) + (j - wz) * (j - wz) <= r2) this.tops.delete(i * 8192 + j);
    }
    for (const L of this.lots) {
      for (let i = L.list.length - 1; i >= 0; i--) {
        const t = L.list[i];
        if ((t[0] - wx) * (t[0] - wx) + (t[2] - wz) * (t[2] - wz) < r2) L.list.splice(i, 1);
      }
    }
    this.shAt = null;
  }
  buildStatic() {
    const gl = this.gl, B = new Builder(), rnd = rng32(29);
    buildGround(B);
    buildHouses(B); buildEchelles(B); buildAcademie(B); buildKhauGalli(B); buildPremacha(B);
    buildWalls(B);
    buildMaidan(B, rnd);
    buildWest(B, rnd);
    buildShivtirth(B, rnd);
    buildTown(B, rnd);
    buildStreets(B, rnd);
    for (const [k, r] of [['shivaji', 3.6], ['semi', 15]]) { const p = MAP.lm[k]; B.solids.push([p[0], p[1], null, r, r, 6]); }
    for (const [x, z, sp, sc] of MAP.trees) if (sp !== 4) B.solids.push([x, z, null, 0.28 * sc, 0.28 * sc, 4]);
    this.solids = B.solids; this.tops = B.tops; this.rawChunks = B.chunks;
    this.chunks = [];
    let tris = 0;
    for (const c of B.chunks.values()) {
      const va = gl.createVertexArray();
      gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(c.v), gl.STATIC_DRAW);
      let o = 0;
      for (const [loc, size] of [[0, 3], [1, 3], [2, 3], [3, 2], [4, 4]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 60, o); o += size * 4; }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(c.i), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      tris += c.i.length / 3;
      const cx = (c.lo[0] + c.hi[0]) / 2, cy = (c.lo[1] + c.hi[1]) / 2, cz = (c.lo[2] + c.hi[2]) / 2;
      this.chunks.push({ va, n: c.i.length, c: [cx, cy, cz], r: Math.hypot(c.hi[0] - cx, c.hi[1] - cy, c.hi[2] - cz) });
    }
    this.tris = tris;
  }
  buildTrees() {
    const gl = this.gl;
    this.trees = [];
    this.lots = [];
    for (let sp = 0; sp < 5; sp++) {
      const list = MAP.trees.filter(t => t[2] === sp).map((t, i) => [t[0], 0, t[1], t[3], (i * 2.39996) % 6.283, ((i * 0.6180339) % 1), sp, 0]);
      for (const far of [false, true]) {
        const m = treeMesh(sp, far), va = gl.createVertexArray();
        gl.bindVertexArray(va);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
        const ib = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, list.length * 32 + 32, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(3, 1);
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(4, 1);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        this.lots.push({ sp, far, va, ib, n: m.idx.length, list, data: new Float32Array(list.length * 8 + 8), count: 0 });
      }
    }
  }
  buildSigns() {
    const gl = this.gl;
    this.signTex = gl.createTexture();
    const upload = () => {
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.signTex);
      this.signCanvas = drawSigns(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.signCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      gl.activeTexture(gl.TEXTURE0);
    };
    upload();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(upload);
  }
  buildShadow(size) {
    const gl = this.gl;
    this.shSize = size;
    this.shTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shFb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this.shOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    this.shWorld = new Float32Array(16); this.shMat = new Float32Array(16); this.shAt = null;
  }
  // Redraws the shadow map when the player has moved on or the sun has turned; fills this.shMat (from render space).
  updateShadow(focus, sun, origin, time) {
    if (!this.shOk || !this.shadowOn) return;
    const gl = this.gl, R = 150;
    const A = this.shAt;
    const moved = !A || Math.hypot(focus[0] - A.x, focus[1] - A.z) > 48;
    const turned = !A || Math.abs(sun[0] - A.sx) + Math.abs(sun[1] - A.sy) + Math.abs(sun[2] - A.sz) > 0.012;
    if (moved || (turned && time - A.t > 0.25)) {
      let [sx, sy, sz] = sun;
      sy = Math.max(sy, 0.12); const l = Math.hypot(sx, sy, sz); sx /= l; sy /= l; sz /= l;
      let rx = sz, rz = -sx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;      // light right
      const ux = sy * rz, uy = sz * rx - sx * rz, uz = -sy * rx;                           // light up = s × r
      // snap the centre to whole texels so the shadow edges do not crawl
      const texel = 2 * R / this.shSize;
      let cu = focus[0] * ux + focus[1] * uz, cr = focus[0] * rx + focus[1] * rz;
      cu = Math.round(cu / texel) * texel; cr = Math.round(cr / texel) * texel;
      const D = 700, cs = focus[0] * sx + focus[1] * sz, W = this.shWorld;
      W.set([rx / R, ux / R, -sx / D, 0, 0, uy / R, -sy / D, 0, rz / R, uz / R, -sz / D, 0, -cr / R, -cu / R, cs / D, 1]);
      this.shAt = { x: focus[0], z: focus[1], sx: sun[0], sy: sun[1], sz: sun[2], t: time };
      this.renderShadow(origin);
    }
    // from render space: world = render + origin
    const W = this.shWorld, M = this.shMat, ox = origin.x, oz = origin.z;
    M.set(W);
    for (let k = 0; k < 4; k++) M[12 + k] = W[12 + k] + W[k] * ox + W[8 + k] * oz;
  }
  renderShadow(origin) {
    const gl = this.gl, W = this.shWorld, M = new Float32Array(W);
    for (let k = 0; k < 4; k++) M[12 + k] = W[12 + k] + W[k] * origin.x + W[8 + k] * origin.z;
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFb);
    gl.viewport(0, 0, this.shSize, this.shSize);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2.0);
    const f = this.shAt;
    this.prDepth.use().set('uViewProj', M).set('uShift', -origin.x, 0, -origin.z).set('uRuins', this.ruins).set('uNRuins', this.ruinCount);
    for (const c of this.chunks) {
      if (Math.hypot(c.c[0] - f.x, c.c[2] - f.z) - c.r > 270 || c.r > 600) continue;
      gl.bindVertexArray(c.va); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0);
    }
    this.fillTrees(f.x, f.z, null, 70, 220);
    this.prTreeDepth.use().set('uViewProj', M).set('uShift', -origin.x, 0, -origin.z).set('uTime', f.t);
    this.drawLots();
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.activeTexture(gl.TEXTURE0);
    this.draws = (this.draws || 0) + 1;
  }
  bind() {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.signTex);
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.activeTexture(gl.TEXTURE0);
  }
  // choose the trees to draw around (x, z); view = [fx, fz, cos] culls those behind
  fillTrees(x, z, view, near, farR) {
    const gl = this.gl;
    for (const L of this.lots) {
      let n = 0;
      const D = L.data;
      for (const t of L.list) {
        const dx = t[0] - x, dz = t[2] - z, d2 = dx * dx + dz * dz;
        if (L.far ? (d2 < near * near || d2 > farR * farR) : d2 >= near * near) continue;
        if (view && d2 > 900 && dx * view[0] + dz * view[1] < view[2] * Math.sqrt(d2) - 9) continue;
        D.set(t, n++ * 8);
      }
      L.count = n;
      if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, L.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * 8); }
    }
  }
  drawLots() {
    const gl = this.gl;
    for (const L of this.lots) if (L.count) { gl.bindVertexArray(L.va); gl.drawElementsInstanced(gl.TRIANGLES, L.n, gl.UNSIGNED_SHORT, 0, L.count); }
  }
  // view: the camera ({ pos, f, tanX } in render space); light: true for the faces of the reflection cube
  draw(setCommon, view, origin, light) {
    const gl = this.gl;
    const cx = view.pos[0] + origin.x, cy = view.pos[1], cz = view.pos[2] + origin.z, f = view.f;
    const half = Math.atan(Math.hypot(view.tanX, view.tanY));
    setCommon(this.pr);
    this.pr.set('uShift', -origin.x, 0, -origin.z).set('uSign', 9).set('uRuins', this.ruins).set('uNRuins', this.ruinCount);
    this.drawn = 0;
    for (const c of this.chunks) {
      const dx = c.c[0] - cx, dy = c.c[1] - cy, dz = c.c[2] - cz, d = Math.hypot(dx, dy, dz);
      if (light && d - c.r > 150 && c.r < 600) continue;
      if (d > c.r) {
        const along = (dx * f[0] + dy * f[1] + dz * f[2]) / d;
        if (Math.acos(Math.max(-1, Math.min(1, along))) > half + Math.asin(Math.min(1, c.r / d))) continue;
        if (d - c.r > this.farDist && c.r < 600) continue;
      }
      gl.bindVertexArray(c.va); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0);
      this.drawn += c.n / 3;
    }
    const fl = Math.hypot(f[0], f[2]);
    const flat = !light && fl > 0.5 ? [f[0] / fl, f[2] / fl, Math.cos(Math.min(1.45, Math.atan(view.tanX) + 0.12))] : null;
    this.fillTrees(cx, cz, flat, light ? 25 : NEAR_TREES, light ? 110 : this.farTrees);
    setCommon(this.prTree);
    this.prTree.set('uShift', -origin.x, 0, -origin.z);
    this.drawLots();
    gl.bindVertexArray(null);
  }
}

// the hand-built landmarks and their sign atlas, for the realism showcase (showcase/landmarks.js)
export const LANDMARKS = { buildMaidan, buildWest, buildShivtirth, buildTown, buildAcademie, buildKhauGalli, buildPremacha, rng32, drawSigns, MATS: M };
