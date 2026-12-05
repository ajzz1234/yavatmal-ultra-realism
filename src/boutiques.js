// YAVATMAL : les vraies enseignes de la ville, à leur place sur la carte (MAP.shops, positions relevées sur les cartes publiques).
// Les noms appartiennent à leurs propriétaires ; les façades sont un décor, dessiné d'après leur allure, sans logos.
// info : [ligne marathi, ligne anglaise, fond de l'enseigne, lettres, mur, style]
export const BOUTIQUES = {
  westend: ['ट्रेंड्स  TRENDS', 'वेस्टएंड मॉल · Westend Mall', '#17171b', '#ffffff', '#bdb8ae', 'trends'],      // Street View: a light grey and cream block, glazed ground floor, jali panels above
  digital: ['रिलायन्स डिजिटल', 'Reliance Digital', '#c4161c', '#ffffff', '#e9e6e0', 'grande'],
  jockey: ['JOCKEY', 'Exclusive Store', '#101014', '#ffffff', '#d9d5cd', 'simple'],
  mistore: ['मी स्टोअर', 'Mi Store', '#f06a12', '#ffffff', '#e8e2d6', 'simple'],
  stepin: ['स्टेप इन', 'Hotel Step In · Restaurant', '#20493b', '#ffe9a8', '#d8c9a8', 'simple'],
  smart: ['जिओमार्ट  JioMart', 'स्मार्ट सुपर-स्टोअर · SMART SUPERSTORE', '#d2171f', '#ffffff', '#b5222a', 'bazaar'],
  tanishq: ['तनिष्क', 'TANISHQ · Jewellery', '#4a0e1c', '#e9c47a', '#5a1626', 'grande'],
  titan: ['टायटन वर्ल्ड', 'TITAN World', '#0c0c0e', '#f2f2f2', '#c9c4ba', 'grande'],
  citygirl: ['सिटी गर्ल बुटीक', 'City Girl Boutique', '#c0186a', '#fff0f7', '#ecd6dd', 'simple'],
  hotgrill: ['हॉट ग्रिल कॅफे', 'Hot Grill Cafe', '#2a1208', '#ff9c2f', '#8a4b2c', 'simple'],
  frullato: ['फ्रुलॅटो', 'Frullato', '#6a1b8a', '#ffe14d', '#e7d9ef', 'simple'],
  gulmohar: ['हॉटेल गुलमोहर', 'Hotel Gulmohar · Restaurant', '#9c1f12', '#fff1c9', '#e2c9a4', 'simple'],
  foodezzz: ['फूडीज', 'Foodezzz', '#f2a60c', '#2a1500', '#efe0bd', 'simple'],
  chaisutta: ['चाय सुट्टा बार', 'Chai Sutta Bar', '#1d1d1d', '#ffd21f', '#6e4a2e', 'simple'],
  bob: ['बँक ऑफ बडोदा', 'Bank of Baroda', '#f26522', '#ffffff', '#e8e0d2', 'grande'],
  simply: ['सिम्पली फूड', 'Simply Food', '#1f6b3a', '#ffffff', '#dfe7d4', 'simple'],
  boho: ['द बोहो टेल्स कॅफे', 'The Boho Tales Cafe', '#0f5e66', '#ffe7c2', '#c8a27a', 'simple'],
  palash: ['पलाश इन', 'Hotel Palash Inn', '#6e1236', '#ffd98a', '#d9c3a0', 'grande'],
  maadurga: ['माँ दुर्गा दवा बाजार', 'Medical Stores', '#0e7a46', '#ffffff', '#dfe9e2', 'simple'],
  sonali: ['सोनाली फॅशन', 'Sonali Fashion · T-Mart', '#b0125a', '#ffffff', '#e9d3c4', 'grande'],
  shamandas: ['शामनदास गंगाराम', 'K-Lounge', '#14213d', '#f4d58d', '#cfc6b4', 'grande'],
  hardev: ['हरदेव फॅशन', 'Hardev Fashion', '#6a040f', '#ffffff', '#e5d2b5', 'simple'],
  akash: ['आकाश फॅशन मॉल', 'Akash Fashion Mall', '#003f88', '#ffd500', '#d7dbe2', 'grande'],
  rkmens: ['आर. के. मेन्स वेअर', 'RK Mens Wear', '#111111', '#ff4d4d', '#dcd4c6', 'simple'],
  unique: ['युनिक ट्रेंड्स', 'Unique Trends', '#5a189a', '#ffffff', '#e0d3ea', 'simple'],
  footwear: ['महाराष्ट्र फुटवेअर', 'Maharashtra Footwear', '#7f4f24', '#fff3d6', '#e6d5b8', 'simple'],
  selection: ['सिलेक्शन', 'Selection', '#d00000', '#ffffff', '#ebddc9', 'simple'],
  looks: ['लुक्स कलेक्शन', 'Looks Collection', '#023047', '#8ecae6', '#cfd8dc', 'simple'],
  sanskruti: ['संस्कृती फॅशन', 'Sanskruti · Mens & Kids Wear', '#9d4edd', '#ffffff', '#e8dff0', 'simple'],
  sagar: ['सागर फॅशन्स', 'Sagar Fashions', '#0077b6', '#ffffff', '#dbe7ee', 'simple'],
  bora: ['बोरा कलेक्शन्स', 'Bora Collections', '#8d0801', '#ffd166', '#ead8c0', 'simple'],
  suraj: ['सूरज हॉटेल', 'Suraj Hotel', '#bb3e03', '#ffffff', '#e9d8a6', 'simple'],
  karan: ['करण कोठारी ज्वेलर्स', 'Karan Kothari Jewellers', '#3c096c', '#ffd60a', '#d9c9e8', 'grande'],
  cafemor: ['कॅफे मोर', 'Cafe Mor', '#283618', '#fefae0', '#cbbd93', 'simple'],
  gyansons: ['हॉटेल ग्यानसन्स', 'Hotel Gyansons', '#7b2d26', '#ffe8b0', '#dcc7a1', 'grande'],
};

// ce que montre la vitrine : des mannequins chez les marchands d'habits, des présentoirs dorés chez les bijoutiers
const HABITS = new Set(['westend', 'jockey', 'citygirl', 'sonali', 'shamandas', 'hardev', 'akash', 'rkmens', 'unique', 'selection', 'looks', 'sanskruti', 'sagar', 'bora']);
const BIJOUX = new Set(['tanishq', 'karan', 'titan']);

// Une enseigne : le bâtiment, sa vitrine éclairée, ses panneaux. T : outils passés par ville.js.
export function bati(T, F, key, w, d, floors, rnd) {
  const { M, lin, B, SH, SW, bike } = T;
  const info = BOUTIQUES[key];
  if (!info) return;
  const [, , bg, , mur, style] = info, wall = lin(mur), fond = lin(bg);
  const H = floors * 3.4 + 0.9, front = d / 2;
  const sw = (m) => Math.min(w - 0.5, m), board = (y, large, z = front + 0.24) => { const l = sw(large); F.box(0, y - 0.1, z - 0.1, l + 0.3, l * SH / SW + 0.2, 0.14, fond, M.plain, { noSolid: true }); F.sign(0, y, z, l, l * SH / SW, key); };
  F.box(0, 0, 0, w, H, d, wall, style === 'trends' || style === 'bazaar' ? M.plain : M.house, { seed: 0.21, topMat: M.roof, topCol: lin('#a9a39a'), front: M.plain });
  // la vitrine du rez-de-chaussée : cadre sombre, glaces, intérieur éclairé, porte
  const vw = w - 0.9, bays = Math.max(2, Math.round(vw / 2.6)), bw = vw / bays;
  F.box(0, 0.25, front + 0.02, vw, 2.75, 0.06, lin('#141210'), M.plain, { noSolid: true });
  for (let i = 0; i < bays; i++) {
    const x = -vw / 2 + (i + 0.5) * bw, porte = i === Math.floor(bays / 2);
    F.box(x, porte ? 0.3 : 0.55, front + 0.07, bw - 0.16, porte ? 2.5 : 2.2, 0.03, porte ? [0.10, 0.07, 0.04] : [1.0, 0.86, 0.60].map(v => v * (0.22 + rnd() * 0.16)), porte ? M.glass : M.lamp, { noSolid: true });
    if (!porte && BIJOUX.has(key)) {
      F.box(x, 0.6, front + 0.11, bw * 0.55, 0.55, 0.12, lin('#2a0f14'), M.plain, { noSolid: true });
      for (let k = -1; k <= 1; k++) F.ball(x + k * bw * 0.16, 1.28, front + 0.12, 0.08, 0.11, 0.05, lin('#e9c47a'), M.metal, 8, 5);
    }
    if (!porte && HABITS.has(key) && rnd() < 0.75) {
      // un mannequin en vitrine
      const c = [lin('#c4161c'), lin('#1d4e89'), lin('#f2c14e'), lin('#2a9d8f'), lin('#e9e5dc')][Math.floor(rnd() * 5)];
      F.cyl(x, 0.6, front + 0.11, 0.07, 0.17, 0.55, lin('#2b2a28'), M.plain, 8, false);
      F.cyl(x, 1.15, front + 0.11, 0.20, 0.17, 0.62, c, M.plain, 8, true);
      F.ball(x, 1.93, front + 0.11, 0.12, 0.15, 0.1, lin('#d8c6b0'), M.plain, 8, 5);
    }
  }
  F.box(0, 0, front + 0.55, vw, 0.18, 1.0, lin('#8f8579'), M.stone, { noSolid: true });
  F.box(0, 0, front + 1.25, vw * 0.6, 0.09, 0.5, lin('#8f8579'), M.stone, { noSolid: true });
  if (style === 'trends') {
    // la façade noire du centre commercial : deux étages vitrés, TRENDS deux fois, le nom du mall en haut
    for (let f = 1; f < floors; f++) {
      F.box(0, f * 3.4 + 0.25, front + 0.04, w - 1.2, 2.3, 0.05, [0.9, 0.82, 0.66].map(v => v * (f === 1 ? 0.30 : 0.10)), f === 1 ? M.lamp : M.glass, { noSolid: true });
      for (let x = -w / 2 + 1.9; x < w / 2 - 1; x += 2.2) F.box(x, f * 3.4 + 0.2, front + 0.1, 0.09, 2.4, 0.06, lin('#101014'), M.metal, { noSolid: true });
      F.box(0, f * 3.4 - 0.15, front + 0.3, w + 0.1, 0.26, 0.6, lin('#8f8b84'), M.metal, { noSolid: true, bottom: true });
    }
    board(3.55, 10.5, front + 0.68);
    board(2 * 3.4 + 0.55, 14, front + 0.68);
    F.box(0, H - 0.1, front - 0.2, w + 0.3, 1.5, 0.35, lin('#a29e96'), M.metal, { noSolid: true });
    F.sign(0, H + 0.1, front, sw(12), sw(12) * SH / SW, 'mall');
  } else if (style === 'bazaar') {
    // le superstore rouge : grande enseigne blanche sur rouge, affiches, l'étal des légumes devant, le panneau du parking
    board(3.45, 19, front + 0.3);
    for (let i = 0; i < 5; i++) F.box(-w * 0.38 + i * w * 0.19, 7.2 + (i % 2) * 0.2, front + 0.07, w * 0.14, 2.2, 0.05, [lin('#1d4ed8'), lin('#f6c90e'), lin('#e9e5dc'), lin('#12804a'), lin('#1d4ed8')][i], M.plain, { noSolid: true });
    F.box(0, H - 0.3, front - 0.1, w + 0.2, 1.1, 0.3, lin('#8f121a'), M.plain, { noSolid: true });
    for (let i = 0; i < Math.floor(w / 1.5); i++) {
      const x = -w / 2 + 1 + i * 1.45;
      if (Math.abs(x) < 2.1) continue;
      F.box(x, 0, front + 1.9, 1.15, 0.55, 0.8, lin('#1f5f8b'), M.plain);
      const c = [lin('#4a8f29'), lin('#e8590c'), lin('#b01116'), lin('#e5b80b'), lin('#7a9e2b'), lin('#7b3f98')][i % 6];
      for (let k = 0; k < 9; k++) F.ball(x - 0.4 + (k % 3) * 0.4, 0.6 + rnd() * 0.08, front + 1.65 + Math.floor(k / 3) * 0.25, 0.19, 0.14, 0.14, c, M.plain, 6, 4);
    }
    F.cyl(-w / 2 - 0.3, 0, front + 2.4, 0.04, 0.04, 2.1, lin('#555555'), M.metal, 6);
    F.sign(-w / 2 - 0.3, 1.7, front + 2.45, 2.2, 2.2 * SH / SW, 'parking');
  } else if (style === 'grande') {
    board(3.2, Math.min(w, 11), front + 0.55);
    F.box(0, 3.0, front + 0.3, w, 0.18, 0.65, fond, M.metal, { noSolid: true, bottom: true });
    for (let f = 1; f < floors; f++) F.box(0, f * 3.4 + 1.45, front + 0.05, w - 1.0, 1.45, 0.05, lin('#20262c'), M.glass, { noSolid: true });
    F.box(0, H - 0.15, front - 0.1, w + 0.2, 0.55, 0.3, fond, M.plain, { noSolid: true });
  } else {
    board(3.12, Math.min(w, 7.5), front + 0.5);
    const aw = w - 0.4, P = [F.pt(-aw / 2, 3.0, front + 0.05), F.pt(aw / 2, 3.0, front + 0.05), F.pt(aw / 2, 2.68, front + 0.95), F.pt(-aw / 2, 2.68, front + 0.95)];
    B.face(P, F.dir(0, 0.944, 0.33), fond, M.tin, [[0, 0], [aw, 0], [aw, 1], [0, 1]], aw, 1, rnd());
  }
  // les motos des clients, rangées devant
  const peints = [lin('#161618'), lin('#8c1c14'), lin('#16306a'), lin('#9aa0a4')];
  if (style === 'trends' || style === 'bazaar' || rnd() < 0.5) for (let x = -w / 2 + 0.5; x < w / 2; x += 0.95) {
    if (Math.abs(x) < 1.8 || rnd() < 0.35) continue;
    const p = F.pt(x, 0, front + (style === 'bazaar' ? 3.3 : 1.75));
    bike(B.frame(0, 0, 0), p[0], p[2], F.a + (rnd() - 0.5) * 0.3, peints[Math.floor(rnd() * peints.length)]);
  }
}
