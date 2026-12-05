// YAVATMAL : la grande carte plein écran, dans l'esprit de GTA. On l'ouvre en touchant la mini-carte (ou le bouton, ou Tab) ;
// on la fait glisser, on pince pour zoomer, on touche pour poser un repère (le point rose se voit aussi sur la mini-carte).
// Elle porte les noms du terrain : chaque enseigne dressée dans la ville (POIS), les lieux nommés d'OpenStreetMap (MAP.places),
// les rues, les repères (MAP.lm) et les coins construits à la main (Khau Galli, Premacha Chaha, Natraj Music Academy).
import { MAP } from './mapdata.js';
import { OEUF } from './oeuf.js';
import { POIS, EMPREINTES, nomEnseigne, PREMACHA, GALLI } from './ville.js';

export const REPERE = { on: false, x: 0, z: 0 };      // le repère posé par le joueur (coordonnées du jeu)

const FONT = '"Nirmala UI", "Noto Sans Devanagari", "Mangal", "Kohinoor Devanagari", system-ui, sans-serif';
// grands lieux : [marathi, anglais, x, z]
const GRANDS = [
  ['समता मैदान', 'Postal Ground', -4, 0], ['जिल्हाधिकारी कार्यालय', 'Collector Office', 240, 42], ['शिवतीर्थ', 'Shivtirth', 222, -352],
  ['बस स्थानक', 'ST Bus Stand', 88, -590], ['शहर पोलीस स्टेशन', 'City Police Station', -358, -452], ['स्टेट बँक चौक', 'State Bank Chowk', -75, 390],
  ['तिरंगा चौक', 'Tiranga Chowk', -20, -128], ['बी. एन. राव चौक', 'B. N. Rau Chowk', 146, -57], ['संविधान चौक', 'Sanvidhan Chowk', 196, -490],
  ['मुख्य डाकघर', 'Head Post Office', 56, 93], ['जिल्हा न्यायालय', 'District Court', 118, 128], ['जिल्हा स्त्री रुग्णालय', "Women's Hospital", -116, -8],
  ['सिटी पोलीस चौक', 'City Police Chowk', -390, -411],
];
const LIEUX = [      // lieux moyens
  ['खाऊ गल्ली', 'Khau Galli', GALLI.x, GALLI.z - 0.5], ['प्रेमाचा चहा', 'Premacha Chaha', PREMACHA.x, PREMACHA.z - 3], ['केदारेश्वर मंदिर', 'Mandir', -214, -176],
  ['जामा मशीद', 'Jama Masjid', -505, -392], ['बालाजी मंदिर', 'Balaji Mandir', -712, -222], ['जिल्हा मध्यवर्ती बँक', 'District Central Bank', -346, -392],
  ['स्टेट बँक ऑफ इंडिया', 'State Bank', -104, 392], ['शिवाजी सभागृह', 'Shiv Hall', 262, -388], ['बी.एस.एन.एल.', 'BSNL', 101, 62], ['गार्डन', 'Garden', 103, -41],
];
const RUES = [      // noms de rues, posés le long de la rue : [marathi, anglais, x, z]
  ['टांगा चौक रोड', 'Tanga Chowk Road', -453, -413], ['राम मंदिर रोड', 'Ram Mandir Road', -467, -372], ['इंदिरा गांधी मार्केट रोड', 'Indira Gandhi Market Road', -455, 195],
  ['नागपूर – तुळजापूर महामार्ग', 'Nagpur – Tuljapur Highway', -360, -483], ['महादेव मंदिर रोड', 'Mahadev Mandir Road', -418, -10], ['पोस्ट ऑफिस रोड', 'Post Office Road', -100, 62],
  ['धामणगाव रोड', 'Dhamangaon Road', 52, 100], ['बी. सी. मोर मार्ग', 'B. C. Mor Marg', -24, -120], ['बस स्थानक रोड', 'Bus Stand Road', -184, -485],
  ['दारव्हा रोड', 'Darwha Road', -440, -470],
];
const COULEUR = { bank: '#4ea3ff', atm: '#4ea3ff', hospital: '#ff5a6a', clinic: '#ff5a6a', pharmacy: '#3ddc84', place_of_worship: '#ffb347', school: '#c792ea', college: '#c792ea',
  fuel: '#ff9f1a', police: '#5b7bff', post_office: '#ff6b6b', restaurant: '#ffd23d', fast_food: '#ffd23d', hotel: '#ff7ac6', cafe: '#ffd23d', library: '#c792ea' };

export function carteGrande({ fond, K, px, py }, position) {
  const sur = document.getElementById('bigmap'), cv = document.getElementById('bigcv');
  if (!sur || !cv) return;
  const ctx = cv.getContext('2d'), champ = document.getElementById('bigsearch'), liste = document.getElementById('bigfound'), btnMap = document.getElementById('mapbtn');
  const [x0, x1, z0, z1] = MAP.bounds;
  const vue = { x: 0, z: 0, ech: 0.55, cap: 0 };      // centre du jeu, pixels par mètre
  let ouverte = false, W = 0, H = 0, dpr = 1, trouve = null, suivre = true, t0 = 0;

  // ---- les étiquettes : dédoublonnées et classées par importance (1 = visible de loin, 3 = seulement de près)
  let etiq = null;
  const construire = () => {
    const out = [];
    for (const [mr, en, x, z] of GRANDS) out.push({ mr, en, x, z, p: 1, c: '#fff3da' });
    for (const [mr, en, x, z] of LIEUX) out.push({ mr, en, x, z, p: 2, c: '#ffe9a0' });
    for (const [mr, en, x, z] of RUES) out.push({ mr, en, x, z, p: 2, c: '#c9d6e3', rue: true });
    out.push({ mr: 'नटराज संगीत अकादमी', en: 'Natraj Music Academy', x: OEUF.x, z: OEUF.z, p: 1, c: '#ffd23d', etoile: true });
    for (const [x, z, nom, kind] of MAP.places) out.push({ mr: '', en: nom, x, z, p: kind === 'hospital' || kind === 'bank' || kind === 'place_of_worship' ? 2 : 3, c: COULEUR[kind] || '#e8e0cf', pt: COULEUR[kind] || '#e8e0cf', kind });
    const vus = new Set();
    for (const [x, z, key] of POIS) {
      const info = nomEnseigne(key); if (!info) continue;
      const k = key + Math.round(x / 6) + ',' + Math.round(z / 6); if (vus.has(k)) continue; vus.add(k);
      out.push({ mr: info[0], en: info[1] || '', x, z, p: 3, c: '#f4ead2', pt: '#f08a3c', boutique: true });
    }
    // un même nom posé deux fois à moins de 25 m : une seule étiquette
    const gardes = [];
    for (const e of out) { if (e.p < 3 || !gardes.some((g) => g.mr === e.mr && g.en === e.en && Math.hypot(g.x - e.x, g.z - e.z) < 25)) gardes.push(e); }
    return gardes;
  };

  const ex = (wx) => W / 2 + (vue.x - wx) * vue.ech, ey = (wz) => H / 2 + (vue.z - wz) * vue.ech;
  const mx = (sx) => vue.x - (sx - W / 2) / vue.ech, mz = (sz) => vue.z - (sz - H / 2) / vue.ech;
  const moi = () => position();

  const dessiner = (t) => {
    if (!ouverte) return;
    requestAnimationFrame(dessiner);
    if (t - t0 < 30) return; t0 = t;
    if (!etiq) etiq = construire();
    const me = moi();
    if (suivre && me) { vue.x += (me.x - vue.x) * 0.2; vue.z += (me.z - vue.z) * 0.2; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1b140d'; ctx.fillRect(0, 0, W, H);
    const s = vue.ech / K;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.save(); ctx.translate(W / 2 - px(vue.x) * s, H / 2 - py(vue.z) * s); ctx.scale(s, s); ctx.drawImage(fond, 0, 0); ctx.restore();
    ctx.fillStyle = '#6b5740'; for (const [bx, bz, bw, bd] of EMPREINTES) ctx.fillRect(ex(bx) - bw * vue.ech / 2, ey(bz) - bd * vue.ech / 2, bw * vue.ech, bd * vue.ech);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const pris = [];
    const place = (x, y, w, h) => { for (const r of pris) if (x - w / 2 < r[2] && x + w / 2 > r[0] && y - h / 2 < r[3] && y + h / 2 > r[1]) return false; pris.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]); return true; };
    // les noms sont posés dans l'ordre d'importance : un nom plus important chasse un plus petit
    const e = vue.ech, tri = etiq.filter((q) => q.p === 1 || (q.p === 2 && e > 0.42) || (q.p === 3 && e > 1.05)).sort((a, b) => a.p - b.p);
    const dessus = [];
    for (const q of tri) {
      const sx = ex(q.x), sy = ey(q.z);
      if (sx < -80 || sx > W + 80 || sy < -30 || sy > H + 30) continue;
      const px1 = q.p === 1 ? 17 : q.p === 2 ? 14 : 12, long = e > 2.2 || q.p < 3;
      const ligne1 = q.mr || q.en, ligne2 = q.mr && q.en && (long || q.p === 1) && q.en !== q.mr ? q.en : '';
      ctx.font = `700 ${px1}px ${FONT}`; const w1 = ctx.measureText(ligne1).width;
      ctx.font = `600 ${px1 - 3}px ${FONT}`; const w2 = ligne2 ? ctx.measureText(ligne2).width : 0;
      const w = Math.max(w1, w2) + 8, h = ligne2 ? px1 * 2 + 4 : px1 + 6, dy = q.pt || q.etoile || q.boutique ? 15 : 0;
      if (!place(sx, sy + dy, w, h)) { if (q.pt) dessus.push([q, sx, sy, null]); continue; }
      dessus.push([q, sx, sy, [ligne1, ligne2, px1, dy]]);
    }
    for (const [q, sx, sy, txt] of dessus) {      // les points d'abord, les noms par-dessus
      if (!q.pt) continue;
      ctx.beginPath(); ctx.arc(sx, sy, q.boutique ? 3.2 : 4.6, 0, 6.29); ctx.fillStyle = q.pt; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(20,14,8,.9)'; ctx.stroke();
    }
    for (const [q, sx, sy, txt] of dessus) {
      if (!txt) continue;
      const [l1, l2, px1, dy] = txt, rue = q.rue;
      ctx.save(); ctx.translate(sx, sy + dy);
      if (rue) ctx.rotate(-0.0);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,14,8,.92)'; ctx.fillStyle = q.c;
      ctx.font = `700 ${px1}px ${FONT}`; ctx.strokeText(l1, 0, l2 ? -px1 * 0.5 : 0); ctx.fillText(l1, 0, l2 ? -px1 * 0.5 : 0);
      if (l2) { ctx.font = `600 ${px1 - 3}px ${FONT}`; ctx.fillStyle = 'rgba(244,234,210,.85)'; ctx.strokeText(l2, 0, px1 * 0.62); ctx.fillText(l2, 0, px1 * 0.62); }
      ctx.restore();
    }
    // l'étoile dorée de l'œuf de Pâques
    { const sx = ex(OEUF.x), sy = ey(OEUF.z), pul = 0.5 + 0.5 * Math.sin(t / 170);
      ctx.fillStyle = `rgba(255,214,61,${0.2 + 0.35 * pul})`; ctx.beginPath(); ctx.arc(sx, sy, 12 + 9 * pul, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffd23d'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2; ctx.beginPath();
      for (let k = 0; k < 10; k++) { const rr = k % 2 ? 5.5 : 12, an = -Math.PI / 2 + k * Math.PI / 5; ctx[k ? 'lineTo' : 'moveTo'](sx + Math.cos(an) * rr, sy + Math.sin(an) * rr); }
      ctx.closePath(); ctx.fill(); ctx.stroke(); }
    // le résultat de la recherche
    if (trouve) { const sx = ex(trouve.x), sy = ey(trouve.z), pul = 0.5 + 0.5 * Math.sin(t / 130); ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, sy, 14 + 8 * pul, 0, 6.29); ctx.stroke(); }
    // le repère posé
    if (REPERE.on) {
      const sx = ex(REPERE.x), sy = ey(REPERE.z);
      ctx.save(); ctx.translate(sx, sy); ctx.fillStyle = '#ff3d8b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-15, -16, -12, -34, 0, -34); ctx.bezierCurveTo(12, -34, 15, -16, 0, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -22, 4.5, 0, 6.29); ctx.fill();
      if (me) { const d = Math.round(Math.hypot(me.x - REPERE.x, me.z - REPERE.z)); ctx.font = `800 13px ${FONT}`; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,14,8,.92)'; ctx.fillStyle = '#ffd0e4'; ctx.strokeText(d + ' m', 0, 14); ctx.fillText(d + ' m', 0, 14); }
      ctx.restore();
    }
    // le joueur : la flèche blanche, cap au nord en haut
    if (me) {
      ctx.save(); ctx.translate(ex(me.x), ey(me.z)); ctx.rotate(-me.th);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 5); ctx.lineTo(-10, 11); ctx.closePath();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#a4161a'; ctx.lineWidth = 3; ctx.stroke(); ctx.fill(); ctx.restore();
    }
    // échelle
    { const m = e > 2 ? 20 : e > 0.9 ? 50 : e > 0.45 ? 100 : 200, wpx = m * e;
      ctx.fillStyle = 'rgba(20,14,8,.7)'; ctx.fillRect(14, H - 34, wpx + 12, 24); ctx.fillStyle = '#fff3da'; ctx.fillRect(20, H - 18, wpx, 3); ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(m + ' m', 20, H - 26); ctx.textAlign = 'center'; }
  };

  // ---- ouverture, fermeture
  const taille = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  champ.disabled = true;
  const ouvrir = () => {
    if (ouverte) return; ouverte = true; champ.disabled = false; taille(); sur.classList.add('on'); document.body.classList.add('carte');
    const me = moi(); if (me) { vue.x = me.x; vue.z = me.z; } suivre = true; requestAnimationFrame(dessiner);
  };
  const fermer = () => { ouverte = false; champ.blur(); champ.disabled = true; sur.classList.remove('on'); document.body.classList.remove('carte'); liste.classList.remove('on'); };
  window.__carte = { ouvrir, fermer, vue, get ouverte() { return ouverte; } };
  addEventListener('resize', () => { if (ouverte) taille(); });
  document.getElementById('map').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ouverte ? fermer() : ouvrir(); });
  if (btnMap) btnMap.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ouverte ? fermer() : ouvrir(); });
  document.getElementById('bigclose').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fermer(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { e.preventDefault(); if (!e.repeat) ouverte ? fermer() : ouvrir(); }
    else if (e.key === 'Escape' && ouverte) fermer();
  });
  const zoomer = (f, sx = W / 2, sy = H / 2) => { const ax = mx(sx), az = mz(sy); vue.ech = Math.max(0.2, Math.min(7, vue.ech * f)); vue.x = ax + (sx - W / 2) / vue.ech; vue.z = az + (sy - H / 2) / vue.ech; suivre = false; };
  document.getElementById('bigplus').addEventListener('pointerdown', (e) => { e.stopPropagation(); zoomer(1.5); });
  document.getElementById('bigminus').addEventListener('pointerdown', (e) => { e.stopPropagation(); zoomer(1 / 1.5); });
  document.getElementById('bigme').addEventListener('pointerdown', (e) => { e.stopPropagation(); suivre = true; trouve = null; });
  document.getElementById('bigflag').addEventListener('pointerdown', (e) => { e.stopPropagation(); REPERE.on = false; });

  // ---- doigts : glisser, pincer, toucher pour poser le repère
  const doigts = new Map(); let depart = null, ecart0 = 0, ech0 = 0;
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]);
    depart = { x: e.clientX, y: e.clientY, t: performance.now(), bouge: false };
    if (doigts.size === 2) { const [a, b] = [...doigts.values()]; ecart0 = Math.hypot(a[0] - b[0], a[1] - b[1]); ech0 = vue.ech; depart.bouge = true; }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = doigts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (doigts.size === 2) { const [a, b] = [...doigts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart0 > 10) { const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; zoomer(Math.max(0.2, Math.min(7, ech0 * d / ecart0)) / vue.ech, cx, cy); } return; }
    if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 7) depart.bouge = true;
    if (depart.bouge) { vue.x -= dx / vue.ech; vue.z -= dy / vue.ech; suivre = false; }
  });
  const lever = (e) => {
    doigts.delete(e.pointerId);
    if (depart && !depart.bouge && doigts.size === 0 && performance.now() - depart.t < 450) {
      const x = mx(e.clientX), z = mz(e.clientY);
      if (REPERE.on && Math.hypot(ex(REPERE.x) - e.clientX, ey(REPERE.z) - 14 - e.clientY) < 26) REPERE.on = false; else { REPERE.on = true; REPERE.x = x; REPERE.z = z; }
    }
    if (doigts.size === 0) depart = null;
  };
  cv.addEventListener('pointerup', lever); cv.addEventListener('pointercancel', lever);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomer(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });

  // ---- recherche : on tape un nom, on touche un résultat, la carte s'y rend
  const norm = (s) => (s || '').toLowerCase();
  champ.addEventListener('keydown', (e) => e.stopPropagation()); champ.addEventListener('keyup', (e) => e.stopPropagation());
  champ.addEventListener('input', () => {
    if (!etiq) etiq = construire();
    const q = norm(champ.value.trim()); liste.textContent = '';
    if (q.length < 2) { liste.classList.remove('on'); return; }
    const hits = etiq.filter((l) => norm(l.mr).includes(q) || norm(l.en).includes(q)).slice(0, 7);
    for (const l of hits) {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span class="ms">place</span>';
      const t = document.createElement('span'); t.textContent = (l.mr && l.en && l.mr !== l.en) ? l.mr + ' · ' + l.en : (l.mr || l.en); b.appendChild(t);
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); trouve = l; suivre = false; vue.x = l.x; vue.z = l.z; vue.ech = Math.max(vue.ech, l.p === 3 ? 2.6 : 1.2); liste.classList.remove('on'); champ.value = ''; champ.blur(); });
      liste.appendChild(b);
    }
    liste.classList.toggle('on', hits.length > 0);
  });
}
