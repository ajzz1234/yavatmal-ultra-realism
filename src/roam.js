// YAVATMAL : le mode libre. On descend de voiture et on devient le tapori : marcher, courir, sauter, se battre, monter sur
// la RX100 ou reprendre la Padmini et aller partout dans la ville. Les passants ripostent, les havaldars arrivent quand on
// fait trop de bruit, la circulation de la boucle continue et peut renverser.
// Tout se passe en coordonnées du monde (x vers l'ouest, z vers le nord ; l'image finale est en miroir).
import { MAP } from './mapdata.js';
import { genre, LONGUEUR } from './world.js';
import { ASSISE, RECUL, BruitRx, MoteurRx } from './rx100.js';
import { ECHELLES, FUSEES, BENCHES, PREMACHA, GALLI, galliAt } from './ville.js';
import { OEUF } from './oeuf.js';
import { Gunship } from './gunship.js';
import { ARMES } from './weapons.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ecartAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const vers = (a, b, k) => a + ecartAngle(b - a) * k;
const R = MAP.route, N = MAP.n, DS = MAP.L / MAP.n, L = MAP.L;

// ---------- les obstacles ----------
const CASE = 6;
class Obstacles {
  constructor(solides, tops) {
    this.g = new Map(); this.tops = tops || null;
    for (const s of solides) {
      const [x, z, a, hw, hd] = s, r = a === null ? hw : Math.hypot(hw, hd);
      for (let i = Math.floor((x - r) / CASE); i <= Math.floor((x + r) / CASE); i++) for (let j = Math.floor((z - r) / CASE); j <= Math.floor((z + r) / CASE); j++) {
        const k = i * 4096 + j; let l = this.g.get(k); if (!l) this.g.set(k, l = []); l.push(s);
      }
    }
  }
  // Le sommet le plus haut des obstacles qui touchent le disque (x, z, r) et ne dépassent pas ymax ; 0 s'il n'y en a pas.
  haut(x, z, r, ymax = 99, solo = false) {
    let h = 0;
    // les dessus où l'on se tient debout (toits en pente, terrasses, auvents) : grille de 1 m construite avec la ville ; solo = seulement les murs et blocs
    if (!solo && this.tops) {
      for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) {
        const e = this.tops.get(i * 8192 + j);
        if (e === undefined) continue;
        if (typeof e === 'number') { if (e <= ymax && e > h) h = e; }
        else for (let q = 0; q < e.length; q++) if (e[q] <= ymax && e[q] > h) h = e[q];
      }
    }
    for (let i = Math.floor((x - r) / CASE); i <= Math.floor((x + r) / CASE); i++) for (let j = Math.floor((z - r) / CASE); j <= Math.floor((z + r) / CASE); j++) for (const s of this.g.get(i * 4096 + j) || []) {
      const [sx, sz, a, hw, hd, top] = s;
      if (top > ymax || top <= h) continue;
      let dedans;
      if (a === null) dedans = Math.hypot(x - sx, z - sz) < hw + r;
      else { const c = Math.cos(a), sn = Math.sin(a), dx = x - sx, dz = z - sz, u = dx * c - dz * sn, v = dx * sn + dz * c; dedans = Math.abs(u) < hw + r && Math.abs(v) < hd + r; }
      if (dedans) h = top;
    }
    return h;
  }
  // Repousse un disque (rayon r, au-dessus de y) hors des obstacles. Rend { x, z, nx, nz, choc }.
  pousser(x, z, r, y = 0, pas = 0.35) {
    let nx = 0, nz = 0, choc = false;
    for (let tour = 0; tour < 3; tour++) {
      let bouge = false;
      for (let i = Math.floor((x - r) / CASE); i <= Math.floor((x + r) / CASE); i++) for (let j = Math.floor((z - r) / CASE); j <= Math.floor((z + r) / CASE); j++) {
        for (const s of this.g.get(i * 4096 + j) || []) {
          const [sx, sz, a, hw, hd, haut, base = 0] = s;
          if (haut < y + pas || base > y + 2.0) continue;      // sous les pieds, ou au-dessus de la tête : pas un mur
          let px = 0, pz = 0;
          if (a === null) {
            const dx = x - sx, dz = z - sz, d = Math.hypot(dx, dz), m = r + hw;
            if (d >= m) continue;
            if (d < 1e-4) { px = m; } else { px = dx / d * (m - d); pz = dz / d * (m - d); }
          } else {
            const c = Math.cos(a), sn = Math.sin(a), dx = x - sx, dz = z - sz;
            const u = dx * c - dz * sn, v = dx * sn + dz * c;
            const cu = clamp(u, -hw, hw), cv = clamp(v, -hd, hd), eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev);
            let ou, ov;
            if (d > 1e-4) { if (d >= r) continue; ou = eu / d * (r - d); ov = ev / d * (r - d); }
            else { const a1 = hw + r - Math.abs(u), a2 = hd + r - Math.abs(v); if (a1 < a2) { ou = a1 * Math.sign(u || 1); ov = 0; } else { ou = 0; ov = a2 * Math.sign(v || 1); } }
            px = ou * c + ov * sn; pz = -ou * sn + ov * c;
          }
          x += px; z += pz; nx += px; nz += pz; choc = true; bouge = true;
        }
      }
      if (!bouge) break;
    }
    const [x0, x1, z0, z1] = MAP.bounds;
    x = clamp(x, x0 + 2, x1 - 2); z = clamp(z, z0 + 2, z1 - 2);
    const l = Math.hypot(nx, nz) || 1;
    return { x, z, nx: nx / l, nz: nz / l, choc };
  }
}

// ---------- la boucle vue du monde : (x, z) → (s, d) ----------
const grille = new Map();
for (let i = 0; i < N; i++) { const k = Math.floor(R[i * 3] / 40) * 4096 + Math.floor(R[i * 3 + 1] / 40); if (!grille.has(k)) grille.set(k, []); grille.get(k).push(i); }
function proche(x, z, indice = -1) {
  let best = 1e18, bi = 0, loc = 1e18, li = -1;
  const cx = Math.floor(x / 40), cz = Math.floor(z / 40);
  for (let r = 1; r <= 9 && best > 1e17; r += 2) for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) for (const k of grille.get(i * 4096 + j) || []) {
    const q = (R[k * 3] - x) ** 2 + (R[k * 3 + 1] - z) ** 2; if (q < best) { best = q; bi = k; }
  }
  if (indice >= 0) {
    for (let o = -50; o <= 50; o++) { const k = (indice + o + N) % N, q = (R[k * 3] - x) ** 2 + (R[k * 3 + 1] - z) ** 2; if (q < loc) { loc = q; li = k; } }
    if (Math.sqrt(loc) < Math.sqrt(best) + 30) bi = li;      // on ne saute pas d'une rue à l'autre pour si peu
  }
  const th = R[bi * 3 + 2], dx = x - R[bi * 3], dz = z - R[bi * 3 + 1];
  return { i: bi, s: bi * DS + dx * Math.sin(th) + dz * Math.cos(th), d: dx * Math.cos(th) - dz * Math.sin(th), th };
}
const hauteurSol = (world, p) => (Math.abs(p.d) < 10.92 ? world.sol(p.s, p.d) : 0);
// le terre-plein s'interrompt aux carrefours : on ne le franchit « avec un choc » qu'entre deux carrefours
const loinDeCarrefour = (s) => MAP.junctions.every((j) => Math.abs(((s - j[0] + L / 2 + L) % L) - L / 2) > 16);

const DEFIS = ['Kay re bhau, kay bagtos? Phodto tuyi!', 'Fight ke sapne na dekh Yavatmal me, bhau!', 'Lay shaana zhalaas ka re?', 'Ae, Postal Ground cha hero banto kay?', 'Aaya re aaya, Vidarbha cha dada aaya!'];
const VOLEES = ['Aai ga! Bhau ne kaam laga diya!', 'Wachva re wachva!', 'Abe saale, kapus cha bhav pan itka nahi padla!', 'Maar diya re, Yavatmal me!'];
const VOL = ['Ae bhau, gaadi maazi aahe! Thamb re!', 'Arre chhod re, EMI pan bharli nahi ajun!', 'Cotton che paise tyat lavle re!', 'Police station Yavatmal ka bhi door hai, bhau!'];
const SARC = ['Yavatmal me train kab banegi re?', 'Fight ke sapne na dekh Yavatmal me, bhau.', 'Budhicha chiwda khalla ka? Nahi? Mag jeevnaat kay kela?', 'Road nahi, Yavatmal cha khadda aahe ha, bawa!', 'Light gayi? Vidarbha me normal hai, bhau.', 'Nagpur 90 km, Mumbai door, Yavatmal wale yahin khush!', 'Goli vada pav khaaya, to dil maange more!', 'Cotton cha bhav padla, sagla mood padla re.', 'Natraj Music Academy mein gaana sikh, fight nahi!']

export class Roam {
  constructor({ world, ville, acteurs, rx100, sound, canvas, keys, crash, fixes, sports, weapons, forces }) {
    Object.assign(this, { world, ville, acteurs, rx100, sound, canvas, keys, crash, fixes, sports, weapons, forces });
    this.actif = false; this.temps = 0; this.obst = null;
    this.j = null; this.moto = null; this.auto = null; this.pnj = []; this.mode = 'pied'; this.bat = false; this.assis = false;
    this.nos = 100; this.nosLock = false; this.nosActive = false; this.nosBtn = false; this.jetUpBtn = false; this.jetDownBtn = false;
    this.cam = { yaw: 0, pitch: 0.20, dist: 4.4, libre: 0, pos: [0, 0, 0], f: [0, 0, 1] };
    this.recherche = 0; this.delit = 99; this.argent = 0; this.message = null; this.zoom = 1;
    this.manette = { x: 0, y: 0 };
    this.dom();
    this.gun = new Gunship(this, proche);      // l'hélicoptère armé du toit de l'académie Natraj
    this.souris();
    addEventListener('keydown', (e) => this.touche(e));
  }

  // ---------- entrer, sortir ----------
  async entrer(vehicule = null, startInGround = false) {
    if (this.crash && this.crash.playerDyn) return;
    this.acteurs.charger().catch((e) => console.error(e));
    this.rx100.construire();
    if (!this.obst) this.obst = new Obstacles(this.ville.solids, this.ville.tops);
    if (!this.actif) {
      const w = this.world, p = w.p;
      if (startInGround) {
        // Start directly inside Postal Ground facing the Samata Pravesh main gate (-17.5, 66.15)
        const gateX = -17.5, gateZ = 66.15, spawnX = -15.5, spawnZ = 44.0;
        const th = Math.atan2(gateX - spawnX, gateZ - spawnZ);
        const q = this.obst.pousser(spawnX, spawnZ, 0.35);
        this.j = { x: q.x, z: q.z, th, y: 0, vy: 0, v: 0, pv: 250, maxPv: 250, shield: 0, maxShield: 250, action: null, phase: 0, bras: 0, invul: 1, sansCoup: 9, anim: { mode: 'repos' }, h: 1.74, look: 'heros' };
        const ca = this.obst.pousser(-23.0, 50.0, 0.9);
        this.auto = { x: ca.x, z: ca.z, th: th + 0.15, v: 0, braquage: 0, tour: 0, y: 0, crashBody: this.crash ? this.crash.mkHeroBody() : null, wrecked: false };
        const m = this.obst.pousser(-10.5, 50.0, 0.5);
        this.moto = { x: m.x, z: m.z, th: th - 0.18, v: 0, braquage: 0, tour: 0, penche: -0.12, y: 0, couleur: new URLSearchParams(location.search).get('rx') || 'rouge', tombee: false, hp: 100, wrecked: false };
        const pr = proche(q.x, q.z);
        this.indice = pr.i; this.sCourant = pr.s;
        this.cam.yaw = th; this.cam.pitch = 0.14;
      } else {
        const a = w.road.at(p.s, {}), th = a.th + p.yaw;
        const ax = a.x + Math.cos(a.th) * p.d, az = a.z - Math.sin(a.th) * p.d;
        this.auto = { x: ax, z: az, th, v: 0, braquage: 0, tour: p.wheel || 0, y: 0, crashBody: this.crash ? this.crash.mkHeroBody() : null, wrecked: false };
        this.indice = Math.floor(((p.s % L) + L) % L / DS) % N;
        this.sCourant = p.s;
        // on descend côté trottoir ; la RX100 attend un peu plus loin
        const cote = p.d >= 0 ? 1 : -1;
        const q = this.obst.pousser(ax + Math.cos(a.th) * cote * 2.0, az - Math.sin(a.th) * cote * 2.0, 0.35);
        this.j = { x: q.x, z: q.z, th, y: 0, vy: 0, v: 0, pv: 250, maxPv: 250, shield: 0, maxShield: 250, action: null, phase: 0, bras: 0, invul: 1, sansCoup: 9, anim: { mode: 'repos' }, h: 1.74, look: 'heros' };
        const m = this.obst.pousser(ax + Math.sin(th) * 4.5 + Math.cos(th) * cote * 2.6, az + Math.cos(th) * 4.5 - Math.sin(th) * cote * 2.6, 0.5);
        this.moto = { x: m.x, z: m.z, th: th + 0.25 * cote, v: 0, braquage: 0, tour: 0, penche: -0.12, y: 0, couleur: new URLSearchParams(location.search).get('rx') || 'rouge', tombee: false, hp: 100, wrecked: false };
        this.cam.yaw = th; this.cam.pitch = 0.20;
      }
      this.mode = 'pied'; this.nos = 100; this.nosLock = false; this.nosActive = false;
      this.pnj = []; this.recherche = 0; this.delit = 99; this.actif = true;
      this.world.libre = true;
      p.v = 0; p.yaw = 0; p.brake = 0; p.steer = 0; p.acc = 0;
      this.hud.classList.add('on');
    }
    if (vehicule === 'moto') {      // la RX100 arrive à côté de soi et l'on monte dessus
      const j = this.j;
      if (this.mode !== 'moto') {
        this.mode = 'moto';
        const m = this.obst.pousser(this.mode === 'auto' ? this.auto.x : j.x, this.mode === 'auto' ? this.auto.z : j.z, 0.5);
        Object.assign(this.moto, { x: m.x, z: m.z, th: this.cam.yaw, v: 0, penche: 0, tombee: false, hp: 100, wrecked: false });
        j.action = null; this.fx('demarrage', { gain: 0.85 });
      }
    }
    this.synchro();
    this.annoncer();
  }
  sortir() {
    if (!this.actif) return;
    if (this.mode === 'heli') this.gun.sortie(true);
    if (this.mode === 'tank' && this.forces) this.forces.exitTank(this, false);
    this.gun.afficher(false);
    const w = this.world, p = w.p, v = this.mode === 'moto' ? this.moto : this.mode === 'auto' ? this.auto : (this.mode === 'tank' && this.forces && this.forces.tank) ? this.forces.tank : this.j;
    const q = proche(v.x, v.z, this.indice);
    let s = this.recaler(q.s);
    p.s = s; p.d = 1.95; p.yaw = 0; p.v = 4; p.brake = 0; p.steer = 0;
    this.actif = false; w.libre = false; w.obstacles = null;
    if (this.fixes) { this.fixes.ctx.gagner = null; this.fixes.ctx.chuter = null; this.fixes.ctx.obst = null; }
    w.builtS = -1e9; w.traffic = w.traffic.filter((c) => Math.abs(c.s - s) > 14 || c.d < 0);
    if (this.bruit) this.bruit.regler(false, 0, false, 0.1);
    this.hud.classList.remove('on'); this.gros.classList.remove('on');
    dispatchEvent(new CustomEvent('roam', { detail: { actif: false } }));
  }
  annoncer() { document.body.classList.toggle('libre', !!this.actif); dispatchEvent(new CustomEvent('roam', { detail: { actif: this.actif, mode: this.mode } })); }
  // l'abscisse « déroulée » la plus proche de celle du moment
  recaler(s) { return s + Math.round((this.sCourant - s) / L) * L; }
  // le monde (décor cassable, passants, circulation) suit le héros le long de la boucle
  synchro() {
    const v = this.mode === 'moto' ? this.moto : this.mode === 'auto' ? this.auto : (this.mode === 'tank' && this.forces && this.forces.tank) ? this.forces.tank : this.j;      // (en hélicoptère, le héros suit la machine : voir gunship.js)
    const q = proche(v.x, v.z, this.indice);
    this.indice = q.i; this.sCourant = this.recaler(q.s); this.ou = q;
    const p = this.world.p;
    p.s = this.sCourant; p.d = 60; p.v = Math.abs(v.v || 0); p.yaw = 0;
  }

  // ---------- commandes ----------
  touche(e) {
    if (e.repeat || (e.target && e.target.tagName === 'INPUT')) return;
    const k = e.key.toLowerCase();
    if (this.weapons && this.weapons.shopOpen) {
      if (k === 'escape' || k === 'e') this.weapons.closeShop();
      return;
    }
    if (k === 'g') { this.actif ? this.sortir() : this.entrer(); return; }
    if (k === 'b') { this.entrer('moto'); return; }
    if (!this.actif) return;
    if (this.mode === 'heli') {      // aux commandes du gunship : F descend, K lance une roquette ; J (maintenu) tire à la mitrailleuse
      if (k === 'f' || k === 'enter') this.gun.sortie(); else if (k === 'k') this.gun.roquette();
      return;
    }
    if (k === 'e' && this.mode === 'pied' && this.weapons && this.weapons.nearShop(this.j)) { this.weapons.openShop(this); return; }
    if (k >= '1' && k <= '5' && this.mode === 'pied' && this.weapons) { this.weapons.equip(this, ARMES[+k - 1].id); return; }
    if (k === 'u' && this.mode === 'pied' && this.weapons) { this.weapons.cycleWeapon(this); return; }
    if (k === 'f' || k === 'enter') this.monter();
    else if (k === 'j' || k === 'h') this.frapper('poing');
    else if (k === 'k') this.frapper('pied');
    else if (k === 'c' && this.mode === 'pied' && !(this.jet && this.jet.t > 0 && this.j && this.j.y > (this.sup || 0) + 0.25)) this.asseoir();
    else if (k === 'x' && this.mode === 'pied') this.dropEquipment();
    else if (k === ' ') this.sauter();
  }
  souris() {
    const c = this.canvas;
    let p = null;
    c.addEventListener('pointerdown', (e) => {
      if (!this.actif || (this.weapons && this.weapons.shopOpen)) return;
      if (this.mode === 'heli') { if (e.button === 2) { this.gun.roquette(); return; } if (e.pointerType !== 'touch') this.gun.feu = true; }      // le bouton maintenu : la mitrailleuse
      else if (e.button === 2) { this.frapper('pied'); return; }
      p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), tactile: e.pointerType === 'touch' };
    });
    addEventListener('pointermove', (e) => {
      if (!this.actif || !p || e.pointerId !== p.id) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      this.cam.yaw -= dx * 0.0065; this.cam.pitch = clamp(this.cam.pitch + dy * 0.0042, -0.62, 1.25); this.cam.libre = 1.8;
    });
    addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch' && this.gun.feu) this.gun.feu = false;
      if (!p || e.pointerId !== p.id) return;
      if (this.actif && !p.tactile && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 6 && performance.now() - p.t < 280) this.frapper('poing');
      p = null;
    });
    c.addEventListener('wheel', (e) => { if (!this.actif) return; e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.001), 0.55, 3.2); }, { passive: false });
  }
  entrees() {
    if (this.weapons && this.weapons.shopOpen) return { av: 0, cote: 0, vite: false, nos: false, frein: false };
    const k = this.keys;
    let av = (k.has('w') || k.has('z') || k.has('ArrowUp') ? 1 : 0) - (k.has('s') || k.has('ArrowDown') ? 1 : 0);
    let cote = (k.has('d') || k.has('ArrowRight') ? 1 : 0) - (k.has('a') || k.has('ArrowLeft') ? 1 : 0);      // à l'écran : positif à droite
    av = clamp(av + this.manette.y, -1, 1); cote = clamp(cote + this.manette.x, -1, 1);
    if (window.__roam) { av = window.__roam.av || 0; cote = window.__roam.cote || 0; }
    if (k.has('q')) { this.cam.yaw += 0.03; this.cam.libre = 1.2; }
    if (k.has('e')) { this.cam.yaw -= 0.03; this.cam.libre = 1.2; }
    return { av, cote, vite: k.has('Shift') || this.courir || !!(window.__roam && window.__roam.vite), nos: k.has('n') || k.has('Shift') || !!this.nosBtn, frein: !!this.freinBtn || k.has('Control') };
  }

  // ---------- gestes ----------
  fx(famille, o) { const s = this.sound; return s && s.pret && s.fxPret ? s.joue(famille, Object.assign({ sortie: 'film' }, o)) : null; }
  // Ce qui se dresse devant soi : hauteur du dessus du mur, de la barrière ou du toit le plus haut dans les 1,1 m qui viennent, et jusqu'où on l'atteint.
  devant() {
    const j = this.j, fx = Math.sin(j.th), fz = Math.cos(j.th);
    let top = -1, dist = 0;
    for (const d of [0.5, 0.8, 1.1]) {
      const t = this.obst.haut(j.x + fx * d, j.z + fz * d, 0.3, j.y + 4.2, true);
      if (t > top + 0.05) { top = t; dist = d; }
    }
    // l'épaisseur du dessus (sondée finement) : on se rétablit au milieu, sur le mur lui-même quand il est assez large
    let d0 = -1, d1 = -1;
    if (top - j.y > 0.2) for (let d = 0.2; d <= 2.2; d += 0.1) {
      const t = this.obst.haut(j.x + fx * d, j.z + fz * d, 0.1, j.y + 4.2, true);
      if (t >= top - 0.12) { if (d0 < 0) d0 = d; d1 = d; } else if (d0 >= 0) break;
    }
    return { h: top - j.y, dist, fx, fz, mid: d0 < 0 ? dist + 0.35 : (d0 + d1) * 0.5 };
  }
  // Un vrai saut : on s'accroupit et on se détend (vy 4,4 m/s : un mètre de haut, une seconde de vol). Un muret ou une marche se franchit d'un bond ;
  // au-delà d'un mètre, on ne saute plus : on s'agrippe au bord, on se hisse, on se rétablit par-dessus (escalade, jusqu'à 2,7 m).
  benchProche() {
    const j = this.j;
    if (!j) return null;
    for (const b of BENCHES) if (Math.hypot(b.x - j.x, b.z - j.z) < 2.0 && Math.abs(j.y - b.y) < 1.2) return b;
    return null;
  }
  surGradins() {
    const j = this.j;
    if (!j || j.y < 0.20 || j.y > 2.95) return null;
    const arc = [[55, -52], [45, -66], [31, -76], [15, -83], [0, -86], [-13, -84]];
    for (let k = 0; k < arc.length - 1; k++) {
      const [ax, az] = arc[k], [bx, bz] = arc[k + 1], mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5, len = Math.hypot(bx - ax, bz - az);
      let ang = Math.atan2(-(bz - az), bx - ax);
      if (Math.sin(ang) * (0 - mx) + Math.cos(ang) * (-5 - mz) < 0) ang += Math.PI;
      const dx = j.x - mx, dz = j.z - mz, c = Math.cos(ang), s = Math.sin(ang);
      const u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) <= len * 0.5 + 0.5 && v >= -2.75 && v <= 3.1) return Math.atan2(0 - j.x, -5 - j.z);
    }
    return null;
  }
  canSit() { return !!(this.benchProche() || this.surGradins() !== null); }
  dropEquipment() {
    if (this.mode !== 'pied') return false;
    if (this.jet && this.jet.t > 0) {
      this.jet = null; this.jetCool = 2.0; this.jetBtn = false; this.jetUpBtn = false; this.jetDownBtn = false;
      this.fx('bequille', { gain: 0.65 });
      this.dire(['Jetpack utar diya, bhau!']);
      return true;
    }
    if (this.bat) {
      this.bat = false;
      this.fx('bequille', { gain: 0.55 });
      this.dire(['Cricket bat rakh diya!']);
      return true;
    }
    return false;
  }
  asseoir() {
    const j = this.j;
    if (this.mode !== 'pied' || this.horsJeu() || this.grimpe || this.escalade) return;
    if (this.assis) { this.assis = false; j.y = Math.max(0, j.y - 0.34); return; }
    const b = this.benchProche();
    if (b) {
      this.assis = true;
      j.x = b.x; j.z = b.z; j.y = b.y + 0.34; j.vy = 0; j.th = b.a;
      return;
    }
    const gAng = this.surGradins();
    if (gAng === null) return;
    this.assis = true;
    j.y += 0.34; j.vy = 0; j.th = gAng;
  }
  sauter() {
    const j = this.j;
    if (this.mode === 'tank') { if (this.forces && this.forces.tank) this.forces.exitTank(this, Math.abs(this.forces.tank.v) > 4); return; }
    if (this.mode === 'moto' || this.mode === 'auto') { this.bailOut(); return; }
    if (this.horsJeu() || this.grimpe || this.escalade || (this.weapons && this.weapons.kame)) return;
    if (this.jet && this.jet.t > 0) {
      if (j.y <= (this.sup || 0) + 0.15) { j.vy = Math.max(j.vy, 7.2); j.y += 0.26; this.fx('swish', { gain: 0.45, rate: 0.7 }); }
      return;
    }
    if (this.assis) { this.assis = false; j.y = Math.max(0, j.y - 0.34); }
    if (j.y > (this.sup || 0) + 0.04) return;
    const m = this.devant();
    j.action = null;
    if (m.h > 1.0 && m.h <= 2.7) {
      this.escalade = { t: 0, dur: 0.55 + 0.32 * m.h, x0: j.x, z0: j.z, y0: j.y, top: j.y + m.h, fx: m.fx, fz: m.fz, avance: m.mid, son: false };
      j.v = 0; j.vy = 0; j.th = Math.atan2(m.fx, m.fz);
      this.fx('grunt', { gain: 0.4, rate: 0.9 + Math.random() * 0.15 });
      return;
    }
    j.vy = m.h > 0.2 && m.h <= 1.0 ? Math.sqrt(2 * 9.8 * (m.h + 0.4)) : 4.4;
    this.fx('swish', { gain: 0.18, rate: 1.3, dans: 0.02 });
  }
  // la montée : les mains sur la paroi, puis le rétablissement par-dessus le bord
  pasEscalade(dt) {
    const j = this.j, E = this.escalade;
    E.t += dt;
    const u = Math.min(1, E.t / E.dur), u1 = Math.min(1, u / 0.7), u2 = Math.max(0, (u - 0.7) / 0.3);
    const monte = 1 - (1 - u1) * (1 - u1);
    j.y = E.y0 + (E.top - 0.25 - E.y0) * monte + 0.25 * u2;
    j.x = E.x0 + E.fx * E.avance * u2; j.z = E.z0 + E.fz * E.avance * u2;
    j.vy = 0; j.v = 1.4; j.phase += dt * 8.5; j.action = null;
    j.anim = { mode: 'marche', phase: j.phase, allure: 1 };
    if (!E.son && u > 0.7) { E.son = true; this.fx('pas', { gain: 0.45, rate: 0.8 }); }
    if (u >= 1) { j.y = E.top; this.escalade = null; this.dire(['Deewar chadh gaya, bhau! Ab kon rokega?', 'Kampound ki deewar kya cheez hai, Yavatmalkar sab chadhte!']); }
  }
  echelleProche() {
    let best = null, bd = 1.7;
    for (const l of ECHELLES) { const d = Math.hypot(l.x - this.j.x, l.z - this.j.z); if (d < bd && this.j.y < 1.0) { bd = d; best = l; } }
    return best;
  }
  horsJeu() { const a = this.j.action; return !!a && (a.type === 'chute' || a.type === 'releve'); }
  frapper(type) {
    const j = this.j;
    if (this.mode === 'tank') {
      if (this.forces) {
        if (type === 'pied') this.forces.fireMG(this);
        else this.forces.fireCannon(this);
      }
      return;
    }
    if (this.mode !== 'pied' || this.horsJeu() || this.grimpe || this.escalade || (this.weapons && this.weapons.shopOpen)) return;
    const inAirJet = !!(this.jet && this.jet.t > 0 && j.y > (this.sup || 0) + 0.25);
    if (inAirJet && (!this.weapons || this.weapons.active === 'fist')) return;
    if (this.assis) { this.assis = false; j.y = Math.max(0, j.y - 0.34); }
    if (this.weapons && this.weapons.attack(this, type)) return;
    if (j.action && j.action.t < j.action.dur * 0.72) return;
    const air = j.y > (this.sup || 0) + 0.10;
    const smash = this.bat && type === 'pied';
    if (this.bat) { type = 'bat'; j.bras = 1; }
    else if (type === 'poing') j.bras ^= 1;
    j.action = { type, t: 0, dur: type === 'bat' ? (smash ? 0.58 : 0.50) : type === 'poing' ? 0.46 : 0.70, fait: false, v: Math.floor(Math.random() * 3), smash, air };
    this.fx('swish', { gain: type === 'pied' || type === 'bat' || smash ? 0.58 : 0.42, rate: (type === 'pied' ? 0.85 : type === 'bat' ? 0.95 : 1.05) + Math.random() * 0.2, dans: type === 'pied' ? 0.12 : 0.08 });
    if (type === 'pied') this.fx('grunt', { gain: 0.35, rate: 0.85 + Math.random() * 0.1, dans: 0.1 });
    // on se tourne vers le plus proche devant soi
    let best = this.bat ? 2.7 : 2.4, cible = null;
    for (const c of this.cibles()) { const d = Math.hypot(c.x - j.x, c.z - j.z), a = Math.abs(ecartAngle(Math.atan2(c.x - j.x, c.z - j.z) - j.th)); if (d < best && a < 1.5) { best = d; cible = c; } }
    if (cible) j.th = Math.atan2(cible.x - j.x, cible.z - j.z);
  }
  // tout ce qu'on peut frapper : les personnages du mode libre, les joueurs du terrain et les passants de la boucle
  cibles() {
    const out = this.pnj.filter((n) => n.etat !== 'ko'), a = {}, w = this.world;
    if (this.sports) for (const s of this.sports.actors(this.j.x, this.j.z)) if (s.etat !== 'ko') out.push(s);
    for (const e of w.pietons) {
      const t = w._tGen + (w.tTrafic || 0) - e.t0, s = e.s + e.vel * t, d = e.lat ? e.d0 + e.lat * t : e.d;
      if (Math.abs(s - this.sCourant) > 45) continue;
      w.road.at(s, a);
      out.push({ x: a.x + Math.cos(a.th) * d, z: a.z - Math.sin(a.th) * d, passant: e, th: a.th });
    }
    return out;
  }
  toucher(type) {
    const j = this.j, bat = !!this.bat, knife = type === 'knife', smash = !!(j.action && j.action.smash), air = !!(j.action && j.action.air);
    const portee = bat ? 2.35 : knife ? 1.95 : type === 'poing' ? 1.45 : 1.85;
    const force = bat ? (smash ? 85 : 58) : knife ? 72 : (type === 'poing' ? 24 : 42) * (air ? 1.25 : 1);
    const arc = bat || knife ? 1.35 : 1.05;
    if (this.sports) this.sports.tryHitBall(this, smash ? 'pied' : type);
    if (bat && this.fixes) this.fixes.souffle(j.x + Math.sin(j.th) * 1.4, j.z + Math.cos(j.th) * 1.4, 1.85, 0.7);
    let touche = false;
    for (const c of this.cibles()) {
      const dx = c.x - j.x, dz = c.z - j.z, d = Math.hypot(dx, dz);
      if (d > portee || Math.abs((c.y || 0) - j.y) > 2.2 || Math.abs(ecartAngle(Math.atan2(dx, dz) - j.th)) > arc) continue;
      touche = true;
      const ux = dx / (d || 1), uz = dz / (d || 1);
      if (c.passant) {      // un passant de la rue : il vole, et la police le prend mal
        const vs = ux * Math.sin(c.th) + uz * Math.cos(c.th), vd = ux * Math.cos(c.th) - uz * Math.sin(c.th), v = bat || knife ? 5.2 : type === 'poing' ? 2.6 : 4.2;
        if (this.world.projeter(c.passant.k, vs * v, vd * v, bat ? 3.5 : type === 'poing' ? 2.0 : 3.0)) { this.crime(0.45); this.gagner(50); }
      } else {
        this.blesser(c, force * (0.85 + Math.random() * 0.3), ux, uz, bat ? 0.9 : knife ? 0.45 : type === 'pied' ? 0.65 : 0.28);
      }
      if (type === 'poing' && !bat) break;
    }
    if (knife && this.crash) {
      if (Math.hypot(this.auto.x - j.x, this.auto.z - j.z) < 3.2 && this.auto.crashBody) {
        if (!this.crash.on) this.crash.setMode(true);
        this.crash.roamWallHit(this.auto.crashBody, 6.5, 1);
        this.crash.spark(this.auto.x, 0.6, this.auto.z, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 2);
        touche = true;
      }
      if (Math.hypot(this.moto.x - j.x, this.moto.z - j.z) < 2.4 && !this.moto.wrecked) {
        this.moto.hp = Math.max(0, (this.moto.hp ?? 100) - 22);
        touche = true;
      }
    }
    if (touche) {
      if ((bat || knife) && this.sound && this.sound.pret) this.sound.play('choc_fort_1', { gain: 0.75, rate: knife ? 1.45 : 1.0 });
      this.fx(type === 'pied' ? 'pied' : 'poing', { gain: 0.95, rate: 0.94 + Math.random() * 0.14 });
      this.fx('corps', { gain: 0.45, rate: 0.9 + Math.random() * 0.2, dans: 0.02 });
    }
  }
  blesser(n, degats, ux, uz, recul) {
    n.pv -= degats; n.x += ux * recul; n.z += uz * recul; n.th = Math.atan2(-ux, -uz); n.provoque = true;
    this.fx('grunt', { gain: 0.7, rate: (n.type === 'civil' ? 1.18 : 0.92) + Math.random() * 0.14, dans: 0.06 });
    if (n.pv <= 0) { this.fx('chute', { gain: 0.85, dans: 0.3 }); this.fx('cri', { gain: 0.5, rate: (n.type === 'civil' ? 1.15 : 0.9) + Math.random() * 0.1, dans: 0.12 }); }
    this.crime(n.type === 'police' || n.type === 'army' ? 0.65 : n.type === 'dada' ? 0.12 : 0.34);
    if (n.pv <= 0) { n.etat = 'ko'; n.t = 0; this.gagner(n.type === 'dada' ? 500 : n.type === 'army' ? 450 : n.type === 'police' ? 300 : 100); this.dire(VOLEES); }
    else { n.etat = 'touche'; n.t = 0; }
  }
  crime(q) { this.recherche = Math.min(5, this.recherche + q); this.delit = 0; }
  gagner(v) { this.argent += v; }
  dire(liste) { if (liste === DEFIS) this.fx('cri', { gain: 0.55, rate: 0.82 + Math.random() * 0.12 }); const t = liste[Math.floor(Math.random() * liste.length)]; this.bulle.textContent = t; this.bulle.classList.add('on'); clearTimeout(this.tBulle); this.tBulle = setTimeout(() => this.bulle.classList.remove('on'), 1800); }
  meBlesser(degats, police, ux = 0, uz = 0) {
    const j = this.j;
    if (j.invul > 0 || this.message || this.horsJeu()) return;
    j.sansCoup = 0;
    if ((j.shield || 0) > 0) {
      const absorb = Math.min(j.shield, degats);
      j.shield -= absorb;
      degats -= absorb;
      if (absorb > 0.5 && this.sound && this.sound.pret) this.sound.play('choc_leger_1', { gain: 0.3, rate: 1.6, sortie: 'film' });
    }
    if (degats <= 0) return;
    j.pv -= degats; j.x += ux * 0.25; j.z += uz * 0.25;
    if (j.pv <= 0) this.fin(police ? 'busted' : 'wasted');
    else if (police && j.pv <= 15 && (j.shield || 0) <= 0) this.fin('busted');
    else if (!j.action || j.action.type === 'touche') j.action = { type: 'touche', t: 0, dur: 0.32, fait: true };
    this.fx('poing', { gain: 0.85, rate: 0.9 + Math.random() * 0.12 });
    this.fx('grunt', { gain: 0.8, rate: 0.95 + Math.random() * 0.1, dans: 0.05 });
  }
  renverse(vitesse, ux, uz) {
    const j = this.j;
    if (j.invul > 0 || this.message || this.horsJeu()) return;
    j.pv -= Math.min(70, vitesse * 5); j.sansCoup = 0;
    j.action = { type: 'chute', t: 0, dur: 0.55, fait: true };
    j.glisse = [ux * Math.min(vitesse, 12), uz * Math.min(vitesse, 12)]; j.th = Math.atan2(-ux, -uz);
    if (this.sound && this.sound.pret) this.sound.play('choc_moyen_1', { gain: 0.8 });
    this.fx('cri', { gain: 0.7, rate: 0.95, dans: 0.05 }); this.fx('chute', { gain: 0.9, dans: 0.35 });
    if (j.pv <= 0) this.fin('wasted');
  }
  fin(type) {
    const j = this.j;
    this.message = { type, t: 0 };
    j.action = { type: 'chute', t: 0, dur: 0.7, fait: true };
    if (this.mode === 'heli') this.gun.sortie(true);
    else if (this.mode === 'tank' && this.forces) this.forces.exitTank(this, true);
    else if (this.mode !== 'pied') this.descendre(true);
    this.gros.innerHTML = type === 'wasted' ? '<b>खल्लास!</b><span>WASTED · District Hospital</span>' : '<b>पकडला!</b><span>BUSTED · City Police Station</span>';
    this.gros.classList.add('on');
  }
  renaitre() {
    const j = this.j, police = this.message.type === 'busted';
    const [x, z, a] = MAP.lm[police ? 'police' : 'hospital'], q = this.obst.pousser(x + Math.sin(a) * 13, z + Math.cos(a) * 13, 0.5);
    Object.assign(j, { x: q.x, z: q.z, th: a, y: 0, vy: 0, pv: j.maxPv || 250, shield: 0, action: null, invul: 3, glisse: null });
    this.cam.yaw = a; this.recherche = 0; this.pnj = []; this.bat = false; this.jet = null;
    if (this.forces) this.forces.reset();
    this.nos = 100; this.nosLock = false;
    if (this.auto) { this.auto.wrecked = false; this.auto.crashBody = this.crash ? this.crash.mkHeroBody() : null; }
    if (this.moto) { this.moto.hp = 100; this.moto.wrecked = false; this.moto.tombee = false; }
    this.argent = Math.max(0, this.argent - (police ? 200 : 100));
    this.message = null; this.mode = 'pied'; this.gros.classList.remove('on'); this.indice = -1;
    this.gun.reparer();      // un hélicoptère détruit revient sur son toit
    this.sCourant = proche(j.x, j.z).s;
  }

  // ---------- monter, descendre ----------
  // ---------- voler un véhicule de la circulation (GTA) ----------
  vehiculeProche() {
    if (!this.aspectDe || !this.world.traffic) return null;
    const w = this.world, j = this.j, a = {}; let best = null, bd = 99;
    for (const c of w.traffic) {
      if (Math.abs(c.s - this.sCourant) > 26) continue;
      const asp = this.aspectDe(c); if (!asp) continue;
      w.road.at(c.s, a);
      const x = a.x + Math.cos(a.th) * c.d, z = a.z - Math.sin(a.th) * c.d, d = Math.hypot(x - j.x, z - j.z);
      if (d < (asp.genre === 'moto' ? 3.0 : 4.2) && d < bd) { bd = d; best = { c, asp, x, z, th: a.th + (c.dir < 0 ? Math.PI : 0), d }; }
    }
    // les voitures garées le long du trottoir se prennent aussi (personne dedans)
    for (const k of this.garees || []) {
      if (Math.abs(k.s - this.sCourant) > 30) continue;
      const c = { paint: k.paint, shape: k.shape, dir: -1, d: k.d, parked: true }, asp = this.aspectDe(c); if (!asp) continue;
      w.road.at(k.s, a);
      const x = a.x + Math.cos(a.th) * k.d, z = a.z - Math.sin(a.th) * k.d, d = Math.hypot(x - j.x, z - j.z);
      if (d < (asp.genre === 'moto' ? 3.0 : 4.2) && d < bd) { bd = d; best = { c, asp, x, z, th: a.th + Math.PI, d, garee: k }; }
    }
    return best;
  }
  voler(h) {
    const { c, asp } = h, w = this.world, j = this.j, k = w.traffic.indexOf(c);
    if (k >= 0) w.traffic.splice(k, 1);
    if (h.garee && this.crash) { this.crash.parkedGone.add(Math.round((h.garee.s - 3.3) / 6.6)); this.crash.parkS = -1e9; }
    const vit = Math.max(0, (c.cur || 0)) * 0.4, mechant = Math.random() < 0.35;
    // le conducteur est tiré dehors : il vacille, puis il se sauve, ou il vient se battre
    if (!h.garee) this.pnj.push({ type: mechant ? 'dada' : 'civil', x: h.x + Math.cos(h.th) * 1.5, z: h.z - Math.sin(h.th) * 1.5, th: h.th + Math.PI / 2, y: 0, h: 1.6 + Math.random() * 0.18, pv: mechant ? 110 : 60,
      etat: 'touche', t: 0, cool: 1.2, phase: 0, change: 2, look: mechant ? 'dada' : 'civil' + Math.floor(Math.random() * 8), tirage: Math.random(), anim: { mode: 'touche', t: 0 }, bras: 0, agace: 0, provoque: true });
    if (!h.garee) { this.crime(0.8); this.dire(VOL); } else this.dire(['Gaadi apni, tala kahan tha? Chal bhau!', 'Parked gaadi uthai, Yavatmal ka style!']);
    this.fx('cri', { gain: 0.7, rate: 0.9 + Math.random() * 0.2 }); this.fx('chute', { gain: 0.6, dans: 0.2 });
    if (asp.genre === 'moto') Object.assign(this.moto, { x: h.x, z: h.z, th: h.th, v: vit, penche: 0, tombee: false, hp: 100, wrecked: false, braquage: 0, couleur: ['rouge', 'noir', 'blanc'][Math.floor(Math.random() * 3)] });
    else Object.assign(this.auto, { x: h.x, z: h.z, th: h.th, v: vit, braquage: 0, look: asp, crashBody: this.crash ? this.crash.mkHeroBody() : null, wrecked: false });
    this.mode = asp.genre === 'moto' ? 'moto' : 'auto'; j.action = null;
    this.annoncer();
  }
  monter() {
    if (this.message) return;
    if (this.mode === 'heli') { this.gun.sortie(); return; }
    if (this.mode === 'tank') { if (this.forces && this.forces.tank) this.forces.exitTank(this, Math.abs(this.forces.tank.v) > 4); return; }
    if (this.mode !== 'pied') {
      const v = this.mode === 'moto' ? this.moto : this.auto;
      if (Math.abs(v.v) > 4) this.bailOut();
      else this.descendre();
      return;
    }
    if (this.horsJeu() || this.grimpe || this.escalade) return;
    if (this.weapons && this.weapons.nearShop(this.j)) { this.weapons.openShop(this); return; }
    if (this.forces && this.forces.stealTank(this)) return;
    if (this.gun.monter()) return;      // l'hélicoptère de l'académie Natraj, sur son toit (ou là où on l'a posé)
    const lad = this.echelleProche();
    if (lad) { this.grimpe = { l: lad }; this.j.action = null; this.j.vy = 0; return; }
    const j = this.j, dm = Math.hypot(this.moto.x - j.x, this.moto.z - j.z), da = Math.hypot(this.auto.x - j.x, this.auto.z - j.z), vol = this.vehiculeProche();
    if (vol && vol.d < Math.min(dm - 0.6, da) + 0.5) { this.voler(vol); return; }
    if (dm < 2.6 && dm - 0.6 < da && !this.moto.wrecked) { this.mode = 'moto'; this.moto.tombee = false; this.moto.penche = 0; this.moto.ghostT = 0; j.action = null; this.fx('demarrage', { gain: 0.85 }); }
    else if (da < 3.6 && !this.auto.wrecked) { this.mode = 'auto'; this.auto.ghostT = 0; j.action = null; }
    else if (this.sports) { const pk = this.sports.pickupNear(j); if (pk) this.sports.pickupBat(this, pk); }
    this.annoncer();
  }
  // Jump / bail out while driving a bike or car: takes minimum fall damage, vehicle rolls forward and crashes!
  bailOut() {
    if (this.mode !== 'moto' && this.mode !== 'auto') return;
    const isMoto = this.mode === 'moto', v = isMoto ? this.moto : this.auto, ecart = isMoto ? 0.95 : 1.85, j = this.j;
    const rx = Math.cos(v.th), rz = -Math.sin(v.th), spd = v.v;
    let q = this.obst.pousser(v.x + rx * ecart, v.z + rz * ecart, 0.35);
    if (Math.hypot(q.x - v.x, q.z - v.z) < ecart * 0.5) q = this.obst.pousser(v.x - rx * ecart, v.z - rz * ecart, 0.35);
    const dmg = Math.abs(spd) > 4 ? clamp(Math.round(Math.abs(spd) * 0.40), 3, 15) : 0;
    if (dmg > 0) { j.pv = Math.max(5, j.pv - dmg); j.sansCoup = 0; }
    Object.assign(j, {
      x: q.x, z: q.z, th: v.th, y: (v.hy || 0) + 0.55, vy: 4.1, v: Math.abs(spd) * 0.35,
      glisse: [Math.sin(v.th) * spd * 0.42 + rx * 2.2, Math.cos(v.th) * spd * 0.42 + rz * 2.2],
      action: dmg >= 4 ? { type: 'chute', t: 0, dur: 0.36, fait: true } : null,
      invul: 0.9,
    });
    v.ghostT = 4.2;
    if (isMoto) { v.tombee = false; v.penche = 0; }
    this.mode = 'pied'; this.nosActive = false; this.nosBtn = false; this.freinBtn = false;
    this.fx('swish', { gain: 0.55, rate: 1.1 });
    if (dmg > 0) this.fx('grunt', { gain: 0.45, rate: 1.0 });
    this.dire([isMoto ? 'Chalti bike se chhalang maar di, bhau!' : 'Chalti gaadi se kood gaya, ab gaadi thukegi!']);
    this.annoncer();
  }
  descendre(force = false) {
    const v = this.mode === 'moto' ? this.moto : this.auto, ecart = this.mode === 'moto' ? 0.8 : 1.7, j = this.j;
    const rx = Math.cos(v.th), rz = -Math.sin(v.th);
    let q = this.obst.pousser(v.x + rx * ecart, v.z + rz * ecart, 0.35);
    if (Math.hypot(q.x - v.x, q.z - v.z) < ecart * 0.6) q = this.obst.pousser(v.x - rx * ecart, v.z - rz * ecart, 0.35);
    Object.assign(j, { x: q.x, z: q.z, th: v.th, y: 0, vy: 0, v: 0 });
    if (this.mode === 'moto') { this.moto.penche = this.moto.tombee ? -1.32 : -0.12; if (!force) this.fx('bequille', { gain: 0.8, dans: 0.15 }); }
    if (!force) v.v = 0;
    this.mode = 'pied'; this.nosActive = false; this.nosBtn = false; this.freinBtn = false;
    this.annoncer();
  }

  // ---------- un pas ----------
  step(dt) {
    if (!this.actif || !(dt > 0)) return;
    this.temps += dt; this.delit += dt; this.cam.libre = Math.max(0, this.cam.libre - dt);
    if (this.message) { this.message.t += dt; if (this.message.t > 3.4) this.renaitre(); }
    const e = this.message ? { av: 0, cote: 0, vite: false, frein: true } : this.entrees();
    if (this.mode === 'pied') this.pasPied(dt, e);
    else if (this.mode !== 'heli' && this.mode !== 'tank') this.pasVehicule(dt, e, this.mode === 'moto' ? this.moto : this.auto);
    this.gun.step(dt, e);      // l'hélicoptère (piloté ou posé), ses roquettes et ses traçantes
    if (this.forces) this.forces.step(dt, this, e);
    if (this.sports) this.sports.step(dt, this);
    if (this.weapons) this.weapons.step(dt, this);
    if (this.crash) {
      if (this.auto && this.auto.crashBody) this.crash.roamFx(this.auto.crashBody, this.auto.x, this.auto.hy || 0, this.auto.z, this.auto.th, dt);
      if (this.moto && (this.moto.hp ?? 100) < 42 && Math.random() < dt * 8) {
        this.crash.spark(this.moto.x, (this.moto.hy || 0) + 0.5, this.moto.z, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, 1);
      }
    }
    // Unattended / bailed-out bike or car keeps moving forward, falls if airborne, and crashes on impact!
    for (const [nom, v] of [['moto', this.moto], ['auto', this.auto]]) if (this.mode !== nom && (Math.abs(v.v) > 0.08 || v.hy > 0)) {
      const moto = nom === 'moto';
      if (v.ghostT > 0) v.ghostT = Math.max(0, v.ghostT - dt);
      v.x += Math.sin(v.th) * v.v * dt; v.z += Math.cos(v.th) * v.v * dt;
      v.tour += v.v / (moto ? 0.30 : 0.335) * dt;
      v.v *= Math.exp(-dt * (v.ghostT > 0 ? 0.52 : 2.2));
      if (v.hy > 0) {
        v.hvy -= 9.81 * dt; v.hy += v.hvy * dt; v.tangage = clamp(-v.hvy * 0.25, -0.6, 0.6);
        if (v.hy <= 0) {
          v.hy = 0; v.hvy = 0; v.tangage = 0; v.v *= 0.85;
          if (this.sound && this.sound.pret) this.sound.play('choc_moyen_1', { gain: 0.65 });
          if (moto && !v.tombee && Math.abs(v.v) > 5) { v.tombee = true; v.penche = -1.32; }
        }
      }
      const fx = Math.sin(v.th), fz = Math.cos(v.th), pts = moto ? [[0.78, 0.26], [-0.70, 0.26]] : [[1.45, 0.88], [0, 0.88], [-1.45, 0.88]];
      let frappe = 0;
      for (const [o, r] of pts) {
        const px = v.x + fx * o, pz = v.z + fz * o, q = this.obst.pousser(px, pz, r);
        if (!q.choc) continue;
        v.x += q.x - px; v.z += q.z - pz;
        frappe = Math.max(frappe, Math.abs((fx * q.nx + fz * q.nz) * v.v));
      }
      if (frappe > 1.2) {
        if (this.sound && this.sound.pret) this.sound.play(frappe > 8 ? 'choc_fort_1' : 'choc_moyen_1', { gain: clamp(frappe / 16, 0.25, 0.9) });
        if (this.crash) {
          for (let i = 0; i < 6; i++) this.crash.spark(v.x, (v.hy || 0) + 0.45, v.z, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, 2);
          if (!moto && v.crashBody) { this.crash.roamWallHit(v.crashBody, frappe, v.v >= 0 ? 1 : -1); if (v.crashBody.hp <= 0 && !v.wrecked) this.wreckVehicle(v, false); }
          else if (moto) { v.hp = Math.max(0, (v.hp ?? 100) - frappe * 4.5); v.tombee = true; v.penche = -1.32; if (v.hp <= 0 && !v.wrecked) this.wreckVehicle(v, true); }
        }
        v.v *= -0.18;
      } else if (this.crash && this.crash.on && Math.abs(v.v) > 2.5) {
        this.chocs(v);
      }
      if (moto && !v.tombee && v.ghostT <= 0 && Math.abs(v.v) < 3.0) v.penche = -0.12;
    }
    this.pasPnj(dt);
    this.tGar = (this.tGar || 0) - dt;
    if (this.tGar <= 0) { this.tGar = 0.4; this.garees = this.world.parkedNear(this.garees || []); }
    this.tVol = (this.tVol || 0) - dt;
    if (this.tVol <= 0) { this.tVol = 0.15; this.cibleVol = this.mode === 'pied' && !this.message ? this.vehiculeProche() : null; }
    this.sarc = (this.sarc === undefined ? 14 : this.sarc) - dt;
    if (this.sarc < 0) { this.sarc = 24 + Math.random() * 18; if (!this.message) this.dire(SARC); }
    this.motosFixes(dt);
    this.circulation(dt);
    this.recherche = this.delit > 14 ? Math.max(0, this.recherche - dt * 0.12) : this.recherche;
    const j = this.j;
    j.sansCoup += dt; j.invul = Math.max(0, j.invul - dt);
    if (j.sansCoup > 7 && !this.message) j.pv = Math.min(j.maxPv || 250, j.pv + dt * 7);
    this.synchro();
  }
  pasPied(dt, e) {
    const j = this.j, a = j.action;
    if (this.escalade) { this.pasEscalade(dt); return; }
    if (this.grimpe) {      // à l'échelle : on monte jusqu'au toit, S pour lâcher
      const l = this.grimpe.l;
      if (this.keys.has('s') || this.keys.has('ArrowDown')) { this.grimpe = null; j.vy = 0; return; }
      j.x = l.x; j.z = l.z; j.th = l.a + Math.PI; j.y += 2.8 * dt; j.v = 1.2; j.phase += dt * 7;
      j.anim = { mode: 'marche', phase: j.phase, allure: 1 };
      if (j.y >= l.top) { j.y = l.top; j.x = l.x - Math.sin(l.a) * 1.8; j.z = l.z - Math.cos(l.a) * 1.8; j.vy = 0; this.grimpe = null; this.dire(['Chhat pe aa gaya, bhau! Yavatmal ka nazara dekh!', 'Upar se poora Postal Ground dikhta hai, re!']); }
      return;
    }
    this.jetCool = (this.jetCool || 0) - dt;
    if (!this.vuPremacha && Math.hypot(PREMACHA.x - j.x, PREMACHA.z - j.z) < 24) { this.vuPremacha = true; this.dire(['Premacha Chaha! Footpath varun payrya utar, bhau, khali yard madhe kadak chaha pi!']); }
    if (!this.vuOeuf && Math.hypot(OEUF.x - j.x, OEUF.z - j.z) < 60) { this.vuOeuf = true; this.dire(['Natraj Music Academy, Tanga Chowk Road: Yavatmal ka chhupa hua kona! Chhat pe kuch hai...']); }
    if ((!this.jet || this.jet.t < 40) && this.jetCool <= 0) for (const f of FUSEES) if (Math.hypot(f.x - j.x, f.z - j.z) < 1.7 && j.y < 1.0) { this.jet = { t: 120 }; this.dire(['Jetpack mil gaya, full tank! Espace dabake ud, poora Yavatmal upar se dekh!']); this.fx('demarrage', { gain: 0.7 }); break; }
    if (a) {
      a.t += dt;
      if (!a.fait && a.t >= a.dur * (a.type === 'bat' ? 0.44 : a.type === 'knife' ? 0.42 : a.type === 'poing' ? 0.45 : 0.5)) { a.fait = true; this.toucher(a.type); }
      if (a.type === 'chute') {
        if (a.t > a.dur + 1.1 && !this.message) j.action = { type: 'releve', t: 0, dur: 0.9, fait: true };
      } else if (a.t >= a.dur) { j.action = null; if (a.type === 'releve') j.invul = 1.2; }
    }
    if (j.glisse) {
      j.x += j.glisse[0] * dt; j.z += j.glisse[1] * dt;
      const drag = Math.exp(-dt * (j.y > (this.sup || 0) + 0.08 ? 0.65 : 4.2));
      j.glisse[0] *= drag; j.glisse[1] *= drag;
      if (Math.hypot(j.glisse[0], j.glisse[1]) < 0.08) j.glisse = null;
    }
    const libre = !j.action || j.action.type === 'poing' || j.action.type === 'pied' || j.action.type === 'bat' || j.action.type === 'knife' || j.action.type === 'gun' || j.action.type === 'rpg';
    const kameLock = !!(this.weapons && this.weapons.kame);
    let v = 0, stepDx = 0, stepDz = 0;
    if (libre && !kameLock && (e.av || e.cote)) {
      if (this.assis) { this.assis = false; j.y = Math.max(0, j.y - 0.34); }
      // le déplacement suit le regard de la caméra ; à l'écran, la droite est le -x du repère (image en miroir)
      const y = this.cam.yaw, fx = Math.sin(y), fz = Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
      let mx = fx * e.av - rx * e.cote, mz = fz * e.av - rz * e.cote; const m = Math.hypot(mx, mz) || 1; mx /= m; mz /= m;
      const enVol = this.jet && this.jet.t > 0 && j.y > (this.sup || 0) + 0.3;
      v = (enVol ? (this.jet.turbo ? 28 : 16) * (e.vite ? 1.6 : 1) : e.vite ? 10.5 : 3.0) * Math.min(1, Math.hypot(e.av, e.cote)) * (j.action && !j.action.air ? 0.45 : 1);
      j.th = vers(j.th, Math.atan2(mx, mz), 1 - Math.exp(-dt * 13));
      stepDx = mx * v * dt; stepDz = mz * v * dt;
    }
    j.v = lerp(j.v, v, 1 - Math.exp(-dt * 12));
    const vole = this.jet && this.jet.t > 0;
    // Substepped collision + step-up so fast running never passes through 1st steps or pushes into walls
    const distM = Math.hypot(stepDx, stepDz), sub = Math.max(1, Math.ceil(distM / 0.14));
    let sup = this.obst.haut(j.x, j.z, 0.14, j.y + 0.48);
    for (let s = 0; s < sub; s++) {
      j.x += stepDx / sub; j.z += stepDz / sub;
      sup = this.obst.haut(j.x, j.z, 0.14, j.y + 0.48);
      if (!vole && !this.assis && j.vy <= 0.5) {
        const supPas = this.obst.haut(j.x, j.z, 0.24, j.y + 0.46, true);
        if (supPas > sup && supPas <= j.y + 0.46) {
          const test = this.obst.pousser(j.x, j.z, 0.28, supPas, 0.18);
          if (Math.hypot(test.x - j.x, test.z - j.z) < 0.08) { sup = supPas; j.y = Math.max(j.y, sup); }
        }
      }
      const pq = this.obst.pousser(j.x, j.z, 0.28, j.y, 0.18);
      j.x = pq.x; j.z = pq.z;
    }
    sup = Math.max(sup, this.obst.haut(j.x, j.z, 0.16, j.y + 0.48));
    this.sup = sup;
    if (this.assis) { j.vy = 0; }
    else if (vole) {      // jetpack : Espace / UP pour monter, C / Ctrl / DOWN pour descendre vite, sinon on plane doucement
      this.jet.t -= dt;
      if (this.keys.has(' ') || this.jetBtn || this.jetUpBtn) {
        j.vy = Math.min(j.vy + 26 * dt, this.jet.turbo ? 11 : 8);
        this.tJet = (this.tJet || 0) - dt; if (this.tJet <= 0) { this.tJet = 0.2; this.fx('swish', { gain: 0.45, rate: 0.5 + Math.random() * 0.2 }); }
      } else if (this.keys.has('Control') || this.keys.has('c') || this.jetDownBtn) {
        j.vy = Math.max(j.vy - 24 * dt, -9.5);
      } else j.vy = Math.max(j.vy - 7 * dt, -2.6);
      if (this.jet.t <= 0) { this.jet = null; this.jetCool = 8; this.jetBtn = false; this.jetUpBtn = false; this.jetDownBtn = false; this.dire(['Jetpack khatam, bhau! Landing dhoondh!']); }
    } else if (j.y > sup) j.vy -= 9.8 * dt;
    j.y = Math.min(260, j.y + j.vy * dt);
    if (!this.assis && j.y <= sup) {
      if (j.vy < -3.2 && !vole) { this.fx(Math.abs(proche(j.x, j.z, this.indice).d) < 9 ? 'pas' : 'pas_terre', { gain: clamp(-j.vy * 0.07, 0.3, 0.7), rate: 0.75 }); j.v *= 0.55; }      // la réception d'un saut
      j.y = sup; if (j.vy < 0) j.vy = 0;
    }
    const q = this.obst.pousser(j.x, j.z, 0.28, j.y, 0.18); j.x = q.x; j.z = q.z;
    // les voitures garées sont des obstacles pleins
    for (const k of this.garees || []) {
      if (j.y > 1.6 || Math.abs(k.s - this.sCourant) > 12) continue;
      const a = this.world.road.at(k.s, {});
      this.ecarterDe(j, { x: a.x + Math.cos(a.th) * k.d, z: a.z - Math.sin(a.th) * k.d, th: a.th + Math.PI }, 2.0, 0.9);
    }
    // les véhicules arrêtés sont des obstacles
    for (const [veh, rl, rw] of [[this.auto, 2.1, 0.95], [this.moto, 1.0, 0.35]]) this.ecarterDe(j, veh, rl, rw);
    j.phase += dt * (j.v > 4.0 ? 2.8 + j.v * 1.15 : 2.2 + j.v * 2.5);
    // « au sol » se mesure par rapport à ce qui porte le pied (rue, toit, marche), pas à l'altitude absolue : sur un toit, on marche
    const auSol = this.assis || j.y <= sup + 0.06 || (j.y <= sup + 0.3 && j.vy <= 0.5 && !vole);
    if (auSol && j.v > 0.5 && !(j.action && j.action.type === 'chute')) {
      j.pas = (j.pas || 0) + j.v * dt;
      const foulee = j.v > 4.0 ? 1.5 : 0.85;
      if (j.pas > foulee) { j.pas = 0; this.fx(Math.abs(proche(j.x, j.z, this.indice).d) < 9 ? 'pas' : 'pas_terre', { gain: j.v > 4.0 ? 0.42 : 0.26, rate: 0.9 + Math.random() * 0.2 }); }
    }
    const act = j.action;
    j.anim = act ? { mode: act.type, t: clamp(act.t / act.dur, 0, 1), bras: j.bras, var: act.v, smash: !!act.smash, air: !!act.air } : !auSol ? { mode: 'saut' } : j.v > 3.8 ? { mode: 'course', phase: j.phase } : j.v > 0.25 ? { mode: 'marche', phase: j.phase, allure: 1 } : this.assis ? { mode: 'assis' } : this.pnj.some((n) => (n.etat === 'poursuit' || n.etat === 'frappe') && Math.hypot(n.x - j.x, n.z - j.z) < 3.5) ? { mode: 'garde' } : { mode: 'repos' };
  }
  ecarterDe(o, v, demiL, demiW) {
    const c = Math.cos(v.th), s = Math.sin(v.th), dx = o.x - v.x, dz = o.z - v.z, u = dx * c - dz * s, w = dx * s + dz * c;
    const pu = demiW + 0.3 - Math.abs(u), pw = demiL + 0.3 - Math.abs(w);
    if (pu <= 0 || pw <= 0) return false;
    if (pu < pw) { const k = pu * Math.sign(u || 1); o.x += k * c; o.z -= k * s; } else { const k = pw * Math.sign(w || 1); o.x += k * s; o.z += k * c; }
    return true;
  }
  pasVehicule(dt, e, v) {
    const moto = v === this.moto, baseVmax = moto ? 26 : 33, nosMax = moto ? 44 : 55;
    if (this.nos <= 0.5) this.nosLock = true;
    else if (this.nos >= 18) this.nosLock = false;
    const useNos = !v.wrecked && !e.frein && e.nos && !this.nosLock && this.nos > 0.5;
    this.nosActive = useNos;
    if (useNos) this.nos = Math.max(0, this.nos - 28 * dt);
    else this.nos = Math.min(100, this.nos + 14 * dt);
    const vmax = useNos ? nosMax : baseVmax, gaz = !v.wrecked && (e.av > 0.1 || useNos), recule = !v.wrecked && e.av < -0.1;
    let acc;
    if (e.frein) acc = v.v > 0.2 ? -14 : v.v < -0.2 ? 14 : -v.v * 8;
    else if (gaz) {
      const pull = Math.max(0.15, 1 - (v.v / vmax) ** 2);
      acc = v.v < -0.3 ? 12 : (moto ? 7.0 : 7.0) * pull * Math.max(e.av, useNos ? 1 : 0) + (useNos ? 16 * pull : 0);
    }
    else if (recule) acc = v.v > 0.3 ? -12 : (v.v > (moto ? -2.2 : -8) ? -4.0 : 0);
    else acc = -Math.sign(v.v) * Math.min(Math.abs(v.v) / Math.max(dt, 1e-3), 0.9 + v.v * v.v * 0.002);
    v.v = clamp(v.v + acc * dt, moto ? -2.2 : -8, vmax);
    if (useNos && this.crash) {
      this.tNosSpark = (this.tNosSpark || 0) - dt;
      if (this.tNosSpark <= 0) {
        this.tNosSpark = 0.035;
        const back = moto ? 0.95 : 2.15, h = (v.hy || 0) + (moto ? 0.32 : 0.24);
        this.crash.spark(v.x - Math.sin(v.th) * back, h, v.z - Math.cos(v.th) * back, -Math.sin(v.th) * 9, -Math.cos(v.th) * 9, 2);
      }
    }
    const av = Math.abs(v.v);
    // à l'écran la droite est le -x du repère ; la moto braque moins à grande vitesse et se redresse vite : stable, pas nerveuse
    const cible = -e.cote * (moto ? 1 - 0.3 * Math.min(1, av / 22) : 1);
    v.braquage = lerp(v.braquage, cible, 1 - Math.exp(-dt * (moto ? (Math.abs(cible) > Math.abs(v.braquage) ? 4.5 : 10) : 8)));
    const taux = moto ? Math.min(av / 2.0, 1) * Math.min(1.25, 9.0 / Math.max(av, 3.4)) : Math.min(av / 4.5, 1) * (av < 11 ? 1.1 : 12 / av);
    const lacet = v.braquage * taux * Math.sign(v.v || 1);
    v.th += lacet * dt;
    if (moto && av > 12) v.v *= Math.exp(-dt * 0.45 * Math.abs(v.braquage));      // la moto ralentit un peu dans un virage serré
    v.x += Math.sin(v.th) * v.v * dt; v.z += Math.cos(v.th) * v.v * dt;
    v.tour += v.v / (moto ? 0.30 : 0.335) * dt;
    if (moto) v.penche = lerp(v.penche, clamp(Math.atan(v.v * lacet / 9.81), -0.55, 0.55), 1 - Math.exp(-dt * 7));
    // les murs
    const fx = Math.sin(v.th), fz = Math.cos(v.th), points = moto ? [[0.78, 0.26], [-0.70, 0.26]] : [[1.45, 0.88], [0, 0.88], [-1.45, 0.88]];
    let frappe = 0;
    for (const [o, r] of points) {
      const px = v.x + fx * o, pz = v.z + fz * o, q = this.obst.pousser(px, pz, r);
      if (!q.choc) continue;
      v.x += q.x - px; v.z += q.z - pz;
      frappe = Math.max(frappe, -(fx * q.nx + fz * q.nz) * v.v);
    }
    if (frappe > 1.2) {
      if (this.sound && this.sound.pret) this.sound.play(frappe > 9 ? 'choc_fort_1' : 'choc_leger_1', { gain: clamp(frappe / 18, 0.25, 0.9) });
      if (this.crash && frappe > 2.2) {
        if (!moto && v.crashBody) {
          this.crash.roamWallHit(v.crashBody, frappe, v.v >= 0 ? 1 : -1);
          if (v.crashBody.hp <= 0 && !v.wrecked) this.wreckVehicle(v, false);
        } else if (moto) {
          v.hp = Math.max(0, (v.hp ?? 100) - frappe * 4.5);
          if (v.hp <= 0 && !v.wrecked) this.wreckVehicle(v, true);
        }
      }
      if (moto && frappe > 10) this.chuter(frappe);
      else { v.v *= -0.22; if (!moto && frappe > 14) this.j.pv = Math.max(1, this.j.pv - frappe); }
    } else if (frappe > 0.05) v.v *= Math.exp(-dt * 2.5);
    if (this.mode === 'pied') { v.hy = 0; v.hvy = 0; v.tangage = 0; return; }       // un véhicule abandonné en plein saut se pose
    { const autre = moto ? this.auto : this.moto; if (autre.hy) { autre.hy = 0; autre.hvy = 0; autre.tangage = 0; } }
    this.ecarterDe(v, moto ? this.auto : this.moto, moto ? 2.2 : 0.7, moto ? 1.0 : 0.3);
    // le terre-plein central se franchit (jamais bloqué), mais il fait sauter : la bordure soulève le véhicule (un petit saut balistique,
    // la caméra et le pilote suivent), un choc sec au décollage, un autre à la réception, et la vitesse tombe un peu à chaque fois
    {
      const q = proche(v.x, v.z, this.indice), cote = q.d > 0 ? 1 : -1;
      if (v.cotePP !== undefined && cote !== v.cotePP && Math.abs(q.d) < 2.6 && av > 1.5 && loinDeCarrefour(q.s) && !(v.hy > 0)) {
        v.v *= moto ? 0.93 : 0.91;
        v.hvy = clamp(1.0 + av * 0.11, 1.3, 2.8); v.hy = 0.001; v.tangage = 1;
        this.bosse = Math.min(1, 0.3 + av * 0.02);
        if (this.sound && this.sound.pret) this.sound.play(av > 14 ? 'choc_moyen_1' : 'choc_leger_1', { gain: clamp(0.3 + av * 0.022, 0.3, 0.75) });
      }
      v.cotePP = cote;
    }
    if (v.hy > 0) {
      v.hvy -= 9.81 * dt; v.hy += v.hvy * dt; v.tangage = clamp(-v.hvy * 0.25, -0.6, 0.6);
      if (v.hy <= 0) {      // la réception : un second choc, plus sourd
        const imp = -v.hvy; v.hy = 0; v.hvy = 0; v.tangage = 0;
        v.v *= moto ? 0.95 : 0.93;
        this.bosse = Math.min(1, Math.max(this.bosse || 0, 0.35 + imp * 0.14));
        if (this.sound && this.sound.pret) this.sound.play(imp > 2 ? 'choc_moyen_1' : 'choc_leger_1', { gain: clamp(0.3 + imp * 0.12, 0.3, 0.8) });
      }
    }
    // la moto est suivie par la caméra, le pilote assis dessus
    Object.assign(this.j, { x: v.x, z: v.z, th: v.th, v: Math.abs(v.v) });
    this.j.anim = { mode: 'moto', allure: clamp((av - 8) / 16, 0, 1) };
    // renverser les gens
    if (av > 2.5) {
      const demiL = moto ? 1.1 : 2.3, demiW = moto ? 0.55 : 1.1;
      for (const c of this.cibles()) {
        const dx = c.x - v.x, dz = c.z - v.z, u = dx * Math.cos(v.th) - dz * Math.sin(v.th), w = (dx * fx + dz * fz) * Math.sign(v.v);
        if (Math.abs(u) > demiW || w < -0.2 || w > demiL + av * dt) continue;
        const ux = fx * Math.sign(v.v), uz = fz * Math.sign(v.v);
        if (c.passant) { const vs = ux * Math.sin(c.th) + uz * Math.cos(c.th), vd = ux * Math.cos(c.th) - uz * Math.sin(c.th); if (this.world.projeter(c.passant.k, vs * av * 0.7, vd * av * 0.7, 2.5 + av * 0.12)) { this.crime(0.6); this.gagner(80); v.v *= 0.9; } }
        else if (c.etat !== 'ko') { this.blesser(c, av * 11, ux, uz, 0.9); v.v *= 0.9; }
        if (this.sound && this.sound.pret) this.sound.play('choc_moyen_1', { gain: 0.6 });
      }
    }
  }
  chuter(force) {
    const m = this.moto;
    m.tombee = true; const v = m.v; m.v = v * 0.25;
    this.descendre(true);
    m.penche = -1.32;
    const j = this.j;
    j.invul = 0;
    this.renverse(force * 0.75, Math.sin(m.th) * 0.5 + Math.cos(m.th) * 0.5, Math.cos(m.th) * 0.5 - Math.sin(m.th) * 0.5);
  }

  // ---------- les gens du mode libre ----------
  naitre(type, dansLaGalli = false) {
    const j = this.j, isForce = type === 'police' || type === 'army';
    for (let k = 0; k < 14; k++) {
      let a = Math.random() * 6.2832, r = isForce ? 22 + Math.random() * 18 : 13 + Math.random() * 38, x = j.x + Math.sin(a) * r, z = j.z + Math.cos(a) * r;
      if (dansLaGalli) { const gp = galliAt(1.5 + Math.random() * (galliAt(0).total - 3.0), 5.3 + Math.random() * 2.5); x = gp.x; z = gp.z; if (Math.hypot(x - j.x, z - j.z) < 3.5) continue; }      // la promenade courbée devant les gargotes
      const q = this.obst.pousser(x, z, 0.5);
      if (q.choc) continue;
      const ou = proche(x, z);
      if (!isForce && Math.abs(ou.d) < 7.8) continue;      // on ne naît pas au milieu de la chaussée
      const civil = type === 'civil';
      this.pnj.push({ type, x, z, th: Math.random() * 6.2832, y: 0, h: type === 'army' ? 1.72 : 1.58 + Math.random() * 0.2, pv: type === 'army' ? 135 : type === 'police' ? 90 : type === 'dada' ? 110 : 55, etat: isForce ? 'poursuit' : 'flane', t: 0, cool: 0.9, phase: Math.random() * 6, change: 1 + Math.random() * 4,
        look: civil ? 'civil' + Math.floor(Math.random() * 8) : type, tirage: Math.random(), anim: { mode: 'repos' }, bras: 0, agace: 0, provoque: false });
      return;
    }
  }
  pasPnj(dt) {
    const j = this.j, P = this.pnj;
    const isForce = (n) => n.type === 'police' || n.type === 'army';
    const civils = P.filter((n) => !isForce(n)).length, police = P.filter((n) => isForce(n) && n.etat !== 'ko').length;
    // près du Khau Galli, la ruelle des gargotes est noire de monde : plus de passants, et ils naissent dans l'allée
    const galli = Math.hypot(j.x - GALLI.x, j.z - GALLI.z) < 62;
    if (civils < (galli ? 30 : 13) && Math.random() < dt * (galli ? 9 : 5)) this.naitre(Math.random() < (galli ? 0.07 : 0.22) ? 'dada' : 'civil', galli && Math.random() < 0.85);
    const stars = this.recherche >= 1 ? Math.ceil(this.recherche - 0.001) : 0;
    const voulu = stars === 0 ? 0 : stars <= 3 ? stars + 1 : stars === 4 ? 6 : 9;
    if (police < voulu && Math.random() < dt * (stars >= 5 ? 1.8 : 0.8)) {
      this.naitre(stars >= 5 && Math.random() < 0.58 ? 'army' : 'police');
    }
    for (let i = P.length - 1; i >= 0; i--) {
      const n = P[i], dx = j.x - n.x, dz = j.z - n.z, d = Math.hypot(dx, dz), versLui = Math.atan2(dx, dz), forceUnit = isForce(n);
      if (d > 85 || (n.etat === 'ko' && n.t > 14)) { P.splice(i, 1); continue; }
      n.t += dt; n.cool -= dt;
      let v = 0;
      if (n.etat === 'flane') {
        n.change -= dt; if (n.change < 0) { n.change = 2 + Math.random() * 5; n.th += (Math.random() - 0.5) * 2.4; n.arret = Math.random() < 0.25; }
        v = n.arret ? 0 : 1.05;
        if (n.type === 'dada' && this.mode === 'pied' && d < 3.6 && !this.message) { n.agace += dt; if (n.agace > 1.4 || n.provoque) { n.etat = 'poursuit'; n.t = 0; this.dire(DEFIS); } } else n.agace = Math.max(0, n.agace - dt);
        if (forceUnit && voulu > 0) n.etat = 'poursuit';
      } else if (n.etat === 'fuit') {
        n.th = vers(n.th, versLui + Math.PI, 1 - Math.exp(-dt * 5)); v = 4.1; if (n.t > 6) { n.etat = 'flane'; n.t = 0; }
      } else if (n.etat === 'poursuit') {
        n.th = vers(n.th, versLui, 1 - Math.exp(-dt * 7));
        v = d > 1.15 ? (n.type === 'army' ? 5.3 : n.type === 'police' ? 4.8 : 3.4) : 0;
        if (d < 1.35 && n.cool <= 0 && this.mode === 'pied' && !this.horsJeu()) { n.etat = 'frappe'; n.t = 0; n.fait = false; n.bras ^= 1; }
        if (forceUnit && stars >= 4 && (n.type === 'army' || stars >= 4) && d > 8.5 && d < 36 && n.cool <= 0 && !this.horsJeu() && !this.message && this.forces) {
          n.cool = n.type === 'army' ? 1.15 + Math.random() * 0.5 : 1.7 + Math.random() * 0.7;
          this.forces.fireNpcShot(n, j, this, n.type === 'army');
        }
        if (forceUnit && voulu === 0) { n.etat = 'flane'; n.t = 0; }
        if (n.type === 'dada' && d > 24) { n.etat = 'flane'; n.t = 0; n.provoque = false; }
        if (forceUnit && this.mode !== 'pied' && this.mode !== 'heli' && this.mode !== 'tank' && d < 2.2 && Math.abs(j.v) < 1.5) this.meBlesser(40 * dt, true);
      } else if (n.etat === 'frappe') {
        n.th = vers(n.th, versLui, 1 - Math.exp(-dt * 8));
        if (!n.fait && n.t > 0.26) { n.fait = true; if (d < 1.55 && j.y < 0.4) this.meBlesser(n.type === 'army' ? 15 : n.type === 'police' ? 11 : 8, forceUnit, -dx / (d || 1), -dz / (d || 1)); }
        if (n.t > 0.52) { n.etat = 'poursuit'; n.t = 0; n.cool = 0.5 + Math.random() * 0.9; }
      } else if (n.etat === 'touche') {
        if (n.t > 0.34) { n.etat = n.type === 'civil' ? 'fuit' : 'poursuit'; n.t = 0; n.cool = 0.35; }
      } else if (n.etat === 'ko') {
        if (n.t > 8 && n.pv > -20) { n.etat = 'releve'; n.t = 0; }
      } else if (n.etat === 'releve') {
        if (n.t > 1.0) { n.pv = 35; n.etat = forceUnit && voulu > 0 ? 'poursuit' : 'fuit'; n.t = 0; }
      }
      if (v) {
        n.x += Math.sin(n.th) * v * dt; n.z += Math.cos(n.th) * v * dt;
        const q = this.obst.pousser(n.x, n.z, 0.28);
        if (q.choc) { n.x = q.x; n.z = q.z; n.th += (n.etat === 'flane' ? 1.8 : 0.9 * Math.sign(Math.sin(n.tirage * 20))) * (n.etat === 'flane' ? 1 : dt * 6); n.change = 1.5; }
        // les flâneurs restent hors de la chaussée
        if (n.etat === 'flane') { const ou = proche(n.x, n.z); if (Math.abs(ou.d) < 8.0) { const s = Math.sign(ou.d || 1); n.th = Math.atan2(Math.cos(ou.th) * s, -Math.sin(ou.th) * s); n.change = 2; } }
      } else if (n.etat !== 'ko') { const q = this.obst.pousser(n.x, n.z, 0.28); n.x = q.x; n.z = q.z; }
      // personne ne se traverse
      if (n.etat !== 'ko') {
        for (let k = 0; k < i; k++) { const o = P[k], ex = n.x - o.x, ez = n.z - o.z, e = Math.hypot(ex, ez); if (e < 0.55 && e > 1e-3 && o.etat !== 'ko') { const q = (0.55 - e) / e * 0.5; n.x += ex * q; n.z += ez * q; o.x -= ex * q; o.z -= ez * q; } }
        if (this.mode === 'pied' && d < 0.6 && d > 1e-3) { const q = (0.6 - d) / d; n.x -= dx * q * 0.6; n.z -= dz * q * 0.6; j.x += dx * q * 0.4; j.z += dz * q * 0.4; }
      }
      n.phase += dt * (v > 3 ? 3.0 + v * 1.35 : 2.2 + v * 2.6);
      n.anim = n.etat === 'ko' ? { mode: 'chute', t: clamp(n.t / 0.55, 0, 1) } : n.etat === 'releve' ? { mode: 'releve', t: n.t } : n.etat === 'frappe' ? { mode: 'poing', t: clamp(n.t / 0.52, 0, 1), bras: n.bras } : n.etat === 'touche' ? { mode: 'touche', t: clamp(n.t / 0.34, 0, 1), bras: n.bras }
        : v > 3 ? { mode: 'course', phase: n.phase } : v > 0.2 ? { mode: 'marche', phase: n.phase, allure: n.type === 'dada' ? 1 : 0 } : n.etat === 'poursuit' ? { mode: 'garde' } : { mode: 'repos' };
    }
  }

  // Les deux-roues garés du décor (motosfixes.js) : le héros qui court, la RX100 et la Padmini les heurtent et les renversent.
  motosFixes(dt) {
    const F = this.fixes; if (!F) return;
    const c = F.ctx, A = this._actFixes || (this._actFixes = []);
    c.obst = this.obst; c.gagner = (n) => this.gagner(n); c.chuter = (f) => { if (this.mode === 'moto' && !this.moto.tombee) this.chuter(f); };
    A.length = 0;
    if (this.mode === 'pied') { const j = this.j; A.push({ o: j, kind: 'pied', th: j.th, v: j.v, hl: 0.3, hw: 0.3 }); }
    else if (this.mode === 'moto') { const m = this.moto; A.push({ o: m, kind: 'moto', th: m.th, v: m.v, hl: 0.95, hw: 0.32, frein: (f) => { m.v *= f; } }); }
    else if (this.mode === 'auto') { const m = this.auto; A.push({ o: m, kind: 'auto', th: m.th, v: m.v, hl: 2.1, hw: 0.95, frein: (f) => { m.v *= f; } }); }
    F.step(dt, A);
  }

  // ---------- la circulation de la boucle ----------
  circulation(dt) {
    const w = this.world, a = {};
    const obst = w.obstacles = [];
    const noter = (v, marge, lat, lim = 7.8) => { const q = proche(v.x, v.z, this.indice); if (Math.abs(q.d) < lim) obst.push({ s: this.recaler(q.s), d: q.d, marge, lat }); };
    if (this.mode === 'pied') { if (this.j.y < 2) noter(this.j, 5, 3.6, 10.2); } else if (this.mode !== 'heli') noter(this.mode === 'moto' ? this.moto : this.mode === 'tank' && this.forces && this.forces.tank ? this.forces.tank : this.auto, 5.5);
    if (this.mode !== 'auto') noter(this.auto, 6);
    if (this.mode === 'heli' || this.mode === 'tank') return;      // helicopter & tank don't collide via car traffic bouncing
    // en mode crash, la RX100 et la Padmini ne rebondissent plus : elles percutent pour de bon la circulation, les garées, les épaves et le mobilier
    if (this.mode !== 'pied' && this.crash.on) { this.chocs(); return; }
    for (const c of w.traffic) {
      if (Math.abs(c.s - this.sCourant) > 40) continue;
      w.road.at(c.s, a);
      const x = a.x + Math.cos(a.th) * c.d, z = a.z - Math.sin(a.th) * c.d, th = a.th + (c.dir < 0 ? Math.PI : 0);
      const long = (LONGUEUR[genre(c)] || 4.4) / 2, large = genre(c) === 'moto' ? 0.45 : genre(c) === 'bus' ? 1.3 : 0.9;
      const o = this.mode === 'pied' ? this.j : this.mode === 'moto' ? this.moto : this.auto;
      const rayonL = this.mode === 'auto' ? 2.0 : this.mode === 'moto' ? 0.7 : 0, rayonW = this.mode === 'auto' ? 0.8 : 0.2;
      const bouge = this.ecarterDe(o, { x, z, th }, long + rayonL, large + rayonW);
      if (!bouge) continue;
      const vc = c.cur || 0, ux = Math.sin(th), uz = Math.cos(th);
      if (this.mode === 'pied') { if (vc > 2.2 && this.j.y < 1.0) { this.renverse(vc, ux, uz); c.cur *= 0.3; } }
      else {
        const rel = Math.hypot(Math.sin(o.th) * o.v - ux * vc, Math.cos(o.th) * o.v - uz * vc);
        if (this.mode === 'moto' && rel > 10) this.chuter(rel);
        else { o.v *= -0.2; c.cur *= 0.2; if (rel > 4 && this.sound && this.sound.pret) this.sound.play('choc_moyen_2', { gain: clamp(rel / 20, 0.3, 0.9) }); }
      }
    }
  }

  wreckVehicle(v, moto) {
    v.wrecked = true;
    v.v *= 0.2;
    if (this.crash) {
      for (let i = 0; i < 10; i++) this.crash.spark(v.x, (v.hy || 0) + 0.6, v.z, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, 3);
      if (!moto && v.crashBody) { v.crashBody.feu = 1.0; v.crashBody.smoke = 16; }
      if (this.sound && this.sound.pret) this.sound.play('explosion_1', { gain: 0.75, sortie: 'film' });
    }
    this.dire([moto ? 'RX100 kharab ho gayi, bhau! Doosri dhoondh!' : 'Gaadi khallaas ho gayi, bhau! Nayi utha!']);
    if (this.mode !== 'pied') {
      if (moto) this.chuter(12);
      else this.descendre(true);
    }
  }
  // Le véhicule du joueur contre la ville : le module de crash calcule le choc (crash.roamHit), on en reprend la vitesse, le cap et la position.
  chocs(veh = null) {
    const o = veh || (this.mode === 'moto' ? this.moto : this.auto), moto = o === this.moto;
    const q = proche(o.x, o.z, this.indice);
    if (Math.abs(q.d) > 16) return;
    const r = this.crash.roamHit({ x: o.x, z: o.z, th: o.th, v: o.v, s: this.recaler(q.s), d: q.d, rth: q.th, body: moto ? null : o.crashBody }, moto);
    if (!r) return;
    let dx = r.x - o.x, dz = r.z - o.z; const dm = Math.hypot(dx, dz);
    if (dm > 1.2) { dx *= 1.2 / dm; dz *= 1.2 / dm; }
    o.x += dx; o.z += dz;
    const vf = r.vx * Math.sin(o.th) + r.vz * Math.cos(o.th), sp = Math.hypot(r.vx, r.vz);
    o.v = clamp(vf, moto ? -2.2 : -8, this.nosActive ? (moto ? 44 : 55) : (moto ? 26 : 33));
    // le coup de côté fait pivoter le cap vers la nouvelle direction, la rotation du solveur s'ajoute
    if (sp > 3) { let d = Math.atan2(r.vx, r.vz) - o.th; d -= Math.round(d / 6.2831853) * 6.2831853; if (Math.abs(d) < 1.5) o.th += clamp(d, -0.6, 0.6) * 0.5; }
    o.th += clamp(r.w * 0.12, -0.7, 0.7);
    if (r.dv > 1.5) {
      this.bosse = Math.max(this.bosse || 0, Math.min(1, r.dv * 0.05));
      if (this.sound && this.sound.pret) this.sound.play(r.dv > 9 ? 'choc_fort_1' : 'choc_moyen_1', { gain: clamp(r.dv / 16, 0.25, 0.9) });
      if (r.dv > 8) this.crime(Math.min(1, r.dv * 0.04));
      if (!moto && o.crashBody && o.crashBody.hp <= 0 && !o.wrecked) { this.wreckVehicle(o, false); return; }
      if (moto && r.dv > 3.0) { o.hp = Math.max(0, (o.hp ?? 100) - r.dv * 4.0); if (o.hp <= 0 && !o.wrecked) { this.wreckVehicle(o, true); return; } }
      if (moto && r.dv > 9 && !o.tombee) this.chuter(r.dv * 1.1);
      else if (!moto && r.dv > 11) this.j.pv = Math.max(1, this.j.pv - (r.dv - 9) * 1.3);
    }
  }

  // ---------- ce que le rendu demande ----------
  camera(dt) {
    if (this.mode === 'heli') return this.gun.camera(dt);
    const tk = this.mode === 'tank' && this.forces ? this.forces.tank : null;
    const c = this.cam, v = tk || (this.mode === 'moto' ? this.moto : this.mode === 'auto' ? this.auto : this.j);
    // dès qu'on monte dans un véhicule, la caméra pivote d'elle-même derrière lui, même à l'arrêt, et le suit jusqu'à ce qu'on en descende
    if (this.mode !== this.modeCam) {
      this.modeCam = this.mode;
      if (this.mode !== 'pied') { this.centrer = 1.5; c.libre = 0; }
    }
    this.centrer = Math.max(0, (this.centrer || 0) - dt);
    if (this.mode !== 'pied') {
      if (this.mode !== 'tank' && (c.libre <= 0 || this.centrer > 0)) {
        c.yaw = vers(c.yaw, v.th + (v.v < -2 ? Math.PI : 0), 1 - Math.exp(-dt * (this.centrer > 0 ? 7 : 3.6)));
        c.pitch = lerp(c.pitch, this.mode === 'auto' ? 0.17 : 0.2, 1 - Math.exp(-dt * (this.centrer > 0 ? 5 : 1.4)));
      } else if (this.mode === 'tank' && c.libre <= 0 && this.centrer > 0) {
        c.yaw = vers(c.yaw, v.th, 1 - Math.exp(-dt * 5));
        c.pitch = lerp(c.pitch, 0.20, 1 - Math.exp(-dt * 4));
      }
    } else if (this.grimpe) {      // sur l'échelle : la caméra se met côté rue, un peu plus bas, pour voir le grimpeur contre le mur et le bord du toit
      c.yaw = vers(c.yaw, this.grimpe.l.a + Math.PI, 1 - Math.exp(-dt * 6));
      c.pitch = lerp(c.pitch, 0.2, 1 - Math.exp(-dt * 4));
      c.libre = 0;
    } else if (c.libre <= 0 && v.v > 0.6 && Math.abs(ecartAngle(v.th - c.yaw)) < 2.2) c.yaw = vers(c.yaw, v.th, 1 - Math.exp(-dt * 0.9));
    // la caméra suit le héros en hauteur : à moitié pour un saut (elle reste calme), en plein dès qu'il est sur un toit, une échelle ou en vol
    const hj = this.mode === 'pied' ? (this.j.y || 0) : 0, sol = hauteurSol(this.world, this.ou || proche(v.x, v.z)), y = sol + (hj < 1 ? hj * 0.6 : 0.6 + (hj - 1)) + (v.hy || 0) * 0.6;
    this.solY = lerp(this.solY === undefined ? sol : this.solY, sol, 1 - Math.exp(-dt * 14));
    const D = (this.mode === 'tank' ? 11.4 : this.mode === 'auto' ? 7.2 : this.mode === 'moto' ? 4.9 : 4.2) * this.zoom * (this.weapons ? this.weapons.kameZoom : 1), cible = [v.x, y + (this.mode === 'tank' ? 2.15 : this.mode === 'pied' ? 1.45 : this.mode === 'moto' ? 1.35 : 1.45), v.z];
    const cp = Math.cos(c.pitch), dir = [-Math.sin(c.yaw) * cp, Math.sin(c.pitch), -Math.cos(c.yaw) * cp];
    // la caméra ne traverse pas les murs (ignore low curbs/median poles so NOS speed stays silky smooth)
    let l = D;
    for (let k = 1; k <= 14; k++) {
      const t = D * k / 14, x = cible[0] + dir[0] * t, z = cible[2] + dir[2] * t;
      if (this.obst.pousser(x, z, 0.18, this.mode === 'pied' ? cible[1] + dir[1] * t - 0.35 : 2.35).choc) { l = Math.max(1.2, t - D / 14); break; }
    }
    this.camL = this.camL === undefined ? l : lerp(this.camL, l, 1 - Math.exp(-dt * (l < this.camL ? 16 : 4)));
    this.bosse = Math.max(0, (this.bosse || 0) - dt * 2.4);      // la secousse du terre-plein s'éteint vite
    const sec = this.bosse > 0 ? Math.sin(this.temps * 41) * 0.025 * this.bosse : 0;
    c.pos = [cible[0] + dir[0] * this.camL, Math.max(0.35, cible[1] + dir[1] * this.camL + 0.15 + sec), cible[2] + dir[2] * this.camL];
    const f = [cible[0] - c.pos[0], cible[1] - c.pos[1] - 0.1, cible[2] - c.pos[2]], m = Math.hypot(...f) || 1;
    c.f = f.map((q) => q / m);
    return c;
  }
  // la Padmini à dessiner, là où elle est
  voiture() {
    const v = this.auto, q = proche(v.x, v.z, this.mode === 'auto' ? this.indice : -1), s = this.recaler(q.s);
    const L = v.look;      // la voiture volée garde sa peinture et sa forme
    return Object.assign({ s, d: q.d, heading: v.th, yawRel: v.th - q.th, roll: this.bosse > 0 ? Math.sin(this.temps * 33) * 0.03 * this.bosse : 0, pitch: (this.bosse > 0 ? -0.04 * this.bosse * (0.5 + 0.5 * Math.sin(this.temps * 27)) : 0) + (v.hy > 0 ? (v.tangage || 0) * 0.12 : 0), y: v.hy || 0, wheel: v.tour, brake: this.mode === 'auto' && this.keys.has(' ') ? 1 : 0, steer: v.braquage * 0.8, v: Math.abs(v.v), th: q.th, monde: [v.x, v.z], body: v.crashBody || null },
      L ? { paint: L.paint, paint2: L.paint2, stripes: L.stripes || 0, shape: L.shape, len: L.len } : {});
  }
  // les personnages et les motos de cette image
  scene() {
    const gens = [], motos = [], t = this.temps, j = this.j;
    if (this.acteurs.pret) {
      if (this.mode === 'pied') {
        const L = this.acteurs.looks;      // en vol : le sac, et ses flammes qui vacillent quand on pousse
        if (this.jet && this.jet.t > 0 && L.jet && L.jetfeu) j.look = (this.keys.has(' ') || this.jetBtn || this.jetUpBtn) && Math.random() < 0.85 ? 'jetfeu' : 'jet'; else j.look = 'heros';
        gens.push(j);
      }
      else if (this.mode === 'moto') gens.push(Object.assign(this.pilote || (this.pilote = {}), { look: 'heros', h: j.h, x: this.moto.x, z: this.moto.z, th: this.moto.th, penche: this.moto.penche, anim: j.anim, assise: ASSISE, recul: RECUL, y: this.moto.hy || 0 }));
      for (const n of this.pnj) if (Math.hypot(n.x - j.x, n.z - j.z) < 70) gens.push(n);
      if (this.sports) for (const s of this.sports.actors(j.x, j.z)) gens.push(s);
      for (const g of gens) {
        if (g === this.pilote) g.alt = 0;
        else if (g.sport) g.alt = -0.05;
        else if (g._ax === undefined || Math.abs(g.x - g._ax) + Math.abs(g.z - g._az) > 0.35) {
          g.alt = hauteurSol(this.world, proche(g.x, g.z)); g._ax = g.x; g._az = g.z;
        }
        this.acteurs.animer(g, t);
      }
    }
    const m = this.moto;
    motos.push({ x: m.x, z: m.z, y: m.hy || 0, th: m.th, penche: m.penche, braquage: this.mode === 'moto' ? m.braquage * 0.45 / (1 + Math.abs(m.v) * 0.12) : m.tombee ? 0.5 : 0.35, tour: m.tour, couleur: m.couleur, monte: this.mode === 'moto' });
    return { gens, motos };
  }
  son(dt) {
    const s = this.sound;
    if (!s || !s.ctx || !s.master) return;
    this.gun.sons();      // le rotor de l'hélicoptère
    if (!this.actif) { if (this.bruit) this.bruit.regler(false, 0, false, dt); if (s.monde) s.monde.gain.setTargetAtTime(1, s.ctx.currentTime, 0.2); return; }
    if (!this.bruit) { if (!s.fxPret) return; this.bruit = MoteurRx.possible(s) ? new MoteurRx(s) : new BruitRx(s.ctx, s.master); }
    const e = this.mode === 'moto' ? this.entrees() : null;
    this.bruit.regler(this.mode === 'moto' && !s.muted, this.moto.v, !!e && e.av > 0.1, dt);
    if (s.monde) s.monde.gain.setTargetAtTime(!this.actif || this.mode === 'auto' ? 1 : 0.16, s.ctx.currentTime, 0.2);
    if (this.mode !== 'auto') {      // à pied ou à moto, la Padmini ne ronronne pas dans le dos
      const t = s.ctx.currentTime;
      if (s.motG) s.motG.gain.setTargetAtTime(0, t, 0.05);
      for (const k of ['ralenti', 'vent', 'amb', 'criss', 'racle', 'vap']) if (s[k] && s[k].g) s[k].g.gain.setTargetAtTime(0, t, 0.05);
    }
  }

  // ---------- l'écran ----------
  dom() {
    const el = (id, html = '', parent = document.body) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; parent.appendChild(d); return d; };
    this.hud = el('roam', '<div class="vie"><span class="ms">favorite</span><i><b></b></i></div><div class="bouclier vide"><span class="ms">shield</span><i><b></b></i></div><div class="etoiles" aria-label="Wanted level"></div><div class="argent"></div><div class="arme"></div>');
    this.invite = el('roam-invite'); this.bulle = el('roam-bulle'); this.gros = el('roam-gros');
    this.manche = el('roam-manche', '<div class="stick"><i></i></div><div class="btns"><button data-a="poing">PUNCH</button><button data-a="pied">KICK</button><button data-a="monter">F</button><button data-a="courir">RUN</button><button data-a="saut">JUMP</button><button data-a="jet">FLY UP</button><button data-a="assis">SIT</button><button data-a="drop" style="display:none">DROP</button><button data-a="arme" style="display:none">ARMS</button><button data-a="nos" style="display:none">NOS</button><button data-a="frein" style="display:none">BRAKE</button></div>', this.hud);
    this.inviteAction = null;
    this.invite.addEventListener('pointerdown', (e) => { if (!this.inviteAction) return; e.preventDefault(); e.stopPropagation(); this.inviteAction(); });
    const stick = this.manche.querySelector('.stick'), pion = stick.querySelector('i');
    const zone = el('roam-zone');      // toute la moitié gauche de l'écran : on pose le pouce n'importe où, le manche apparaît là
    let id = null, ox = 0, oy = 0;
    const bouger = (e) => { const R = 56, x = clamp((e.clientX - ox) / R, -1, 1), y = clamp((e.clientY - oy) / R, -1, 1); this.manette.x = x; this.manette.y = -y; pion.style.transform = `translate(${x * 38}px, ${y * 38}px)`; };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      e.preventDefault(); e.stopPropagation(); id = e.pointerId; ox = e.clientX; oy = e.clientY;
      try { zone.setPointerCapture(id); } catch (err) { /* pointeur déjà levé */ }
      stick.classList.add('actif'); stick.style.left = (ox - 56) + 'px'; stick.style.top = (oy - 56) + 'px'; stick.style.bottom = 'auto';
      bouger(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) bouger(e); });
    const lacher = (e) => { if (e && e.pointerId !== id) return; id = null; this.manette.x = 0; this.manette.y = 0; pion.style.transform = ''; stick.classList.remove('actif'); stick.style.left = ''; stick.style.top = ''; stick.style.bottom = ''; };
    zone.addEventListener('pointerup', lacher); zone.addEventListener('pointercancel', lacher);
    const tenir = (b, prop, onStart = null) => {
      this[prop] = true; b.classList.add('on');
      if (onStart) onStart();
      const stop = () => { this[prop] = false; b.classList.remove('on'); b.removeEventListener('pointerup', stop); b.removeEventListener('pointercancel', stop); b.removeEventListener('pointerleave', stop); };
      b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop); b.addEventListener('pointerleave', stop);
    };
    this._btns = Object.fromEntries([...this.manche.querySelectorAll('button')].map(b => [b.dataset.a, b]));
    this._hudVie = this.hud.querySelector('.vie');
    this._hudVieB = this._hudVie.querySelector('b');
    this._hudBou = this.hud.querySelector('.bouclier');
    this._hudBouB = this._hudBou.querySelector('b');
    this._hudEt = this.hud.querySelector('.etoiles');
    this._hudArg = this.hud.querySelector('.argent');
    this._hudArm = this.hud.querySelector('.arme');
    const estAirJet = () => this.mode === 'pied' && !!(this.jet && this.jet.t > 0 && this.j && this.j.y > (this.sup || 0) + 0.25);
    for (const b of this.manche.querySelectorAll('button')) b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const a = b.dataset.a;
      if (a === 'saut') this.sauter();
      else if (a === 'jet') tenir(b, 'jetBtn', () => { if (this.jet && this.jet.t > 0 && this.j && this.j.y <= (this.sup || 0) + 0.15) { this.j.vy = Math.max(this.j.vy, 7.2); this.j.y += 0.25; this.fx('swish', { gain: 0.45, rate: 0.7 }); } });
      else if (a === 'nos') tenir(b, 'nosBtn');
      else if (a === 'frein') tenir(b, 'freinBtn');
      else if (a === 'drop') this.dropEquipment();
      else if (a === 'arme') { if (this.weapons) this.weapons.cycleWeapon(this); }
      else if (a === 'monter') this.monter();
      else if (a === 'courir') { this.courir = !this.courir; b.classList.toggle('on', this.courir); }
      else if (a === 'assis') this.asseoir();
      else if (estAirJet() && a === 'poing' && (!this.weapons || this.weapons.active === 'fist')) tenir(b, 'jetUpBtn');
      else if (estAirJet() && a === 'pied') tenir(b, 'jetDownBtn');
      else this.frapper(a);
    });
  }
  ecran() {
    if (!this.actif) { this.invite.classList.remove('on'); this.inviteAction = null; return; }
    const j = this.j, maxPv = j.maxPv || 250, maxSh = j.maxShield || 250, sh = clamp(j.shield || 0, 0, maxSh);
    this._hudVieB.style.width = clamp(j.pv / maxPv * 100, 0, 100) + '%';
    this._hudVie.classList.toggle('bas', j.pv < maxPv * 0.28);
    if (this._hudBouB) {
      this._hudBouB.style.width = clamp(sh / maxSh * 100, 0, 100) + '%';
      this._hudBou.classList.toggle('vide', sh <= 0);
    }
    const n = Math.ceil(this.recherche - 0.001);
    const et = this._hudEt; if (et.dataset.n !== String(n)) { et.dataset.n = n; et.innerHTML = n ? Array.from({ length: 5 }, (_, i) => `<span class="ms${i < n ? ' on' : ''}">star</span>`).join('') : ''; }
    const argStr = '₹ ' + this.argent.toLocaleString('en-IN');
    if (this._hudArg.textContent !== argStr) this._hudArg.textContent = argStr;
    const armEl = this._hudArm;
    if (armEl && this.weapons) {
      const lbl = this.weapons.activeBadge(this.bat) + (this.weapons.owned.size > 1 ? ' · [U]' : '');
      if (armEl.textContent !== lbl) armEl.textContent = lbl;
      armEl.classList.toggle('kame', this.weapons.active === 'kame');
    }
    let t = '', act = null;
    this.gun.ecran();
    const hasJet = !!(this.jet && this.jet.t > 0), inAirJet = this.mode === 'pied' && hasJet && j.y > (this.sup || 0) + 0.25;
    const nearShop = this.mode === 'pied' && this.weapons && this.weapons.nearShop(j);
    const wId = this.weapons ? this.weapons.active : 'fist';
    if (this.mode === 'heli') { t = this.gun.indice(); act = () => this.gun.sortie(); }
    else if (nearShop) { t = '<kbd>E</kbd> Shakti Armoury · Buy Weapons &amp; DBZ Powers'; act = () => this.weapons.openShop(this); }
    else if (hasJet && this.mode === 'pied') {
      if (inAirJet) {
        t = '<kbd>Space</kbd> Up · <kbd>C / Ctrl</kbd> Down · ' + Math.ceil(this.jet.t) + ' s · <kbd>X</kbd> Drop';
        act = () => this.dropEquipment();
      } else {
        t = '<kbd>Space / FLY UP</kbd> Launch Jetpack · ' + Math.ceil(this.jet.t) + ' s · <kbd>X</kbd> Drop';
        act = () => this.sauter();
      }
    } else if (this.grimpe) t = '<kbd>S</kbd> Let go';
    else if (this.escalade) t = 'Climbing…';
    else if (this.mode === 'pied' && !this.message) {
      const dm = Math.hypot(this.moto.x - j.x, this.moto.z - j.z), da = Math.hypot(this.auto.x - j.x, this.auto.z - j.z);
      const vol = this.cibleVol, lad = this.echelleProche(), nearTank = this.forces && this.forces.tankNear(j);
      if (nearTank) { t = this.forces.tank.hasDriver ? '<kbd>F</kbd> Pull Tank Driver Out &amp; Steal Tank' : '<kbd>F</kbd> Drive the Army Tank'; act = () => this.monter(); }
      else if (this.gun.pres()) { t = '<kbd>F</kbd> Board the Natraj gunship · gun + rockets'; act = () => this.monter(); }
      else if (lad && !this.grimpe) { t = '<kbd>F</kbd> Climb the ladder to the roof'; act = () => this.monter(); }
      else if (vol && vol.d < Math.min(dm - 0.6, da) + 0.5) { t = '<kbd>F</kbd> Pull the driver out · take the ' + vol.asp.nom; act = () => this.monter(); }
      else if (dm < 2.6 && dm - 0.6 < da && !this.moto.wrecked) { t = '<kbd>F</kbd> Ride the RX100'; act = () => this.monter(); }
      else if (da < 3.6 && !this.auto.wrecked) { t = '<kbd>F</kbd> Drive the Padmini'; act = () => this.monter(); }
      else if (this.sports && !this.bat && wId === 'fist' && this.sports.pickupNear(j)) { t = '<kbd>F</kbd> Pick up cricket bat'; act = () => this.monter(); }
      else if (this.assis) { t = '<kbd>C</kbd> Stand up'; act = () => this.asseoir(); }
      else if (this.canSit()) { t = this.benchProche() ? '<kbd>C</kbd> Sit on rooftop bench' : '<kbd>C</kbd> Sit on steps'; act = () => this.asseoir(); }
      else if (j.y < (this.sup || 0) + 0.05 && j.v < 2.4 && (() => { const m = this.devant(); return m.h > 1.0 && m.h <= 2.7; })()) { t = '<kbd>Space</kbd> Climb over the wall'; act = () => this.sauter(); }
      else if (this.bat) { t = '<kbd>Click / J</kbd> Hit · <kbd>K</kbd> Sixer · <kbd>X</kbd> Drop bat'; act = () => this.dropEquipment(); }
      else if (wId === 'kame') { t = '<kbd>Click / J</kbd> KAMEHAMEHA!! · <kbd>U</kbd> Switch'; act = () => this.frapper('poing'); }
      else if (wId !== 'fist') { t = '<kbd>Click / J</kbd> Fire / Use · <kbd>U</kbd> Switch weapon'; act = () => this.frapper('poing'); }
    } else if (this.mode === 'tank' && this.forces && this.forces.tank) {
      const tk = this.forces.tank, lock = this.forces._aimAtHeli(this, tk.turretYaw, 0);
      t = `<kbd>Click / J</kbd> 120mm ${lock ? 'LOCKED ON CHOPPER!' : (tk.fireCd > 0 ? 'Loading…' : 'READY')} · <kbd>K</kbd> MG · Armor ${Math.round(tk.hp)} · <kbd>F</kbd> Exit`;
      act = () => this.monter();
    } else if (this.mode === 'moto' || this.mode === 'auto') {
      const nosPct = Math.round(this.nos || 0), hp = Math.round(this.mode === 'auto' && this.auto.crashBody ? (this.auto.crashBody.hp ?? 100) : (this.moto.hp ?? 100));
      t = `<kbd>N / Shift</kbd> NOS ${nosPct}% · HP ${hp}% · <kbd>Space / F</kbd> ` + (Math.abs(j.v) > 4 ? 'Jump out' : 'Get off');
      act = () => this.monter();
    }
    this.inviteAction = act;
    if (this.manche) {
      const pied = this.mode === 'pied', tank = this.mode === 'tank', veh = this.mode === 'moto' || this.mode === 'auto';
      const B = this._btns;
      const po = B.poing, pi = B.pied, sit = B.assis, drop = B.drop, arme = B.arme, nos = B.nos, fr = B.frein, saut = B.saut, jet = B.jet, run = B.courir;
      const wLabel = wId === 'knife' ? 'SLASH' : wId === 'gun' ? 'SHOOT' : wId === 'rpg' ? 'ROCKET' : wId === 'kame' ? 'KAME' : null;
      if (po) { po.style.display = (pied || tank) ? '' : 'none'; po.textContent = tank ? 'CANNON' : (inAirJet && wId === 'fist') ? 'UP' : wLabel || (this.bat ? 'HIT' : 'PUNCH'); po.classList.toggle('on', tank || (!inAirJet && (!!this.bat || wId !== 'fist')) || !!this.jetUpBtn); }
      if (pi) { pi.style.display = (pied || tank) ? '' : 'none'; pi.textContent = tank ? 'MG' : inAirJet ? 'DOWN' : this.bat ? 'SMASH' : 'KICK'; pi.classList.toggle('on', !!this.jetDownBtn); }
      if (run) run.style.display = pied ? '' : 'none';
      if (saut) { saut.style.display = (pied && !hasJet && !inAirJet) || veh || tank ? '' : 'none'; saut.textContent = (veh || tank) ? 'EXIT' : 'JUMP'; }
      if (jet) { jet.style.display = pied && hasJet ? '' : 'none'; jet.textContent = 'FLY UP'; }
      if (sit) sit.style.display = pied && !inAirJet && (this.assis || this.canSit()) ? '' : 'none';
      if (drop) drop.style.display = pied && (this.bat || hasJet) ? '' : 'none';
      if (arme) arme.style.display = pied && this.weapons && this.weapons.owned.size > 1 ? '' : 'none';
      if (nos) { nos.style.display = (veh || tank) ? '' : 'none'; nos.textContent = tank ? 'TURBO' : `NOS ${Math.round(this.nos || 0)}%`; }
      if (fr) fr.style.display = (veh || tank) ? '' : 'none';
    }
    if (this.invite.dataset.t !== t) { this.invite.dataset.t = t; this.invite.innerHTML = t; }
    this.invite.classList.toggle('on', !!t);
  }
  // pour la petite carte
  repere() { const tk = this.mode === 'tank' && this.forces ? this.forces.tank : null; const v = tk || (this.mode === 'moto' ? this.moto : this.mode === 'auto' ? this.auto : this.j); return { x: v.x, z: v.z, th: this.cam.yaw, cap: v.th - this.cam.yaw, moto: this.mode !== 'moto' ? this.moto : null, auto: this.mode !== 'auto' ? this.auto : null, tank: this.forces && this.forces.tank && this.mode !== 'tank' ? this.forces.tank : null, eHeli: this.forces ? this.forces.heli : null, police: this.pnj.filter((n) => (n.type === 'police' || n.type === 'army') && n.etat !== 'ko') }; }
}
