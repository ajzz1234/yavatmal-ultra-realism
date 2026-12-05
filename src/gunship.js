// YAVATMAL : l'hélicoptère de l'académie Natraj aux commandes. On le monte depuis le toit (F à la plate-forme), il décolle, vole au-dessus de toute la ville,
// se pose sur les toits et dans les rues ; il porte une mitrailleuse à six tubes (J, ou le bouton de la souris) et des roquettes (K, ou clic droit) qui visent
// ce que montre le réticule. Les coups touchent les passants, les voitures, les motos, le mobilier ; une roquette fait sauter ce qui est autour.
// Tout se passe dans le repère du monde (x vers l'ouest, z vers le nord ; l'image finale est en miroir) ; le moteur de crash fait le reste (crash.blast).
import { OEUF } from './oeuf.js';
import { genre } from './world.js';
import { pointDe, BOUCHE, NACELLES, SonHeli } from './helico.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ecartAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const vers = (a, b, k) => a + ecartAngle(b - a) * k;

const CADENCE = 0.07;            // une balle toutes les 70 ms
const ROQ_MAX = 12;              // roquettes embarquées, une de plus toutes les 5 s
const PV_HELI = 100;

export class Gunship {
  constructor(r, proche) {
    this.r = r; this.proche = proche;
    this.hel = null; this.traits = []; this.roquettes = []; this.vise = null;
    this.feu = false; this.haut = false; this.bas = false;
    this.tTir = 0; this.tRoq = 0; this.tChoc = 0; this.tFum = 0; this.tPoussiere = 0; this.tSon = 0; this.nTir = 0;
    this.ents = []; this.entsT = -1; this.parCle = new Map();
    this.son = new SonHeli(r.sound);
    this.camL = undefined;
    this.dom();
  }

  // ---------- la machine, posée sur la plate-forme du toit ----------
  parquer() {
    const p = OEUF.heli;
    if (!p) return false;
    this.hel = { x: p.x, y: p.y + 0.1, z: p.z, th: 0.4, vx: 0, vy: 0, vz: 0, v: 0, wy: 0, tang: 0, roul: 0, rot: 0, om: 0, tube: 0, tubeV: 0, pv: PV_HELI, roq: ROQ_MAX, cote: 0, pilote: false, detruit: false, sup: p.y, base: { x: p.x, z: p.z } };
    return true;
  }
  // ce que le rendu doit dessiner
  liste() {
    if (!this.hel) this.parquer();
    const h = this.hel, out = { machines: [], roquettes: [], traits: [] };
    if (h && !h.detruit) out.machines.push(h);
    for (const q of this.roquettes) out.roquettes.push(q);
    for (const t of this.traits) {
      const L = t.L, a = clamp(t.t * 520 - 11, 0, L), b = clamp(t.t * 520, 0, L);
      if (b - a < 0.2) continue;
      const u = a / L, v = b / L;
      out.traits.push({ x0: lerp(t.x0, t.x1, u), y0: lerp(t.y0, t.y1, u), z0: lerp(t.z0, t.z1, u), x1: lerp(t.x0, t.x1, v), y1: lerp(t.y0, t.y1, v), z1: lerp(t.z0, t.z1, v), e: 0.34 });
    }
    return out;
  }
  pres() {
    const h = this.hel, j = this.r.j;
    return !!h && !h.detruit && !h.pilote && Math.hypot(h.x - j.x, h.z - j.z) < 4.6 && Math.abs(j.y - h.y) < 3.2;
  }

  // ---------- monter, descendre ----------
  monter() {
    const r = this.r, h = this.hel, j = r.j;
    if (!this.pres()) return false;
    h.pilote = true; r.mode = 'heli'; r.grimpe = null; r.escalade = null; j.action = null; j.v = 0; j.vy = 0;
    this.feu = this.haut = this.bas = false; h.wy = 0;
    r.cam.yaw = h.th; r.cam.pitch = 0.30; r.cam.libre = 0; this.camL = undefined;
    if (!r.crash.on) r.crash.setMode(true);      // les dégâts réels des coups et des roquettes passent par le moteur de crash
    this.son.init();
    r.dire(['Natraj ka gunship! Space se upar, J se goli, K se roquette!', 'Helicopter mil gaya, bhau! Ab Yavatmal ki khair nahi!']);
    r.fx('demarrage', { gain: 0.9 });
    this.afficher(true); r.annoncer();
    return true;
  }
  sortie(force = false) {
    const r = this.r, h = this.hel, j = r.j;
    if (!h || r.mode !== 'heli') return;
    h.pilote = false; this.feu = this.haut = this.bas = false;
    const rx = Math.cos(h.th), rz = -Math.sin(h.th), y = Math.max(h.sup || 0, h.y);
    let q = r.obst.pousser(h.x + rx * 2.7, h.z + rz * 2.7, 0.35, y + 0.3);
    if (Math.hypot(q.x - (h.x + rx * 2.7), q.z - (h.z + rz * 2.7)) > 0.8) q = r.obst.pousser(h.x - rx * 2.7, h.z - rz * 2.7, 0.35, y + 0.3);
    Object.assign(j, { x: q.x, z: q.z, th: h.th, y, vy: 0, v: 0, action: null });
    r.mode = 'pied';
    this.afficher(false); r.annoncer();
    if (!force) r.dire(y - (h.sup || 0) > 3 ? ['Kudi mara, bhau! Jetpack nahi hai kya?'] : ['Gunship parked. Wapas aana, Natraj ke chhat pe!']);
  }

  // ---------- un pas ----------
  step(dt, e) {
    const r = this.r, h = this.hel;
    if (!h) { this.parquer(); return; }
    this.tTir -= dt; this.tRoq -= dt; this.tChoc -= dt; this.tFum -= dt; this.tPoussiere -= dt; this.tSon -= dt;
    if (!h.detruit) {
      const pilote = r.mode === 'heli' && h.pilote, k = r.keys;
      if (pilote) {
        this.pas(dt, { pilote: true, av: e.av, vir: e.cote, monte: k.has(' ') || this.haut, descend: k.has('Shift') || k.has('x') || this.bas });
        const veut = (k.has('j') || this.feu) && h.om > 0.8 && !r.message;
        this.tir(dt, veut);
        if (h.roq < ROQ_MAX && h.roq >= 0) { h.tRecharge = (h.tRecharge || 0) + dt; if (h.tRecharge > 5) { h.tRecharge = 0; h.roq++; } }
        // le joueur suit la machine : les passants, la police, la carte s'y fient
        const j = r.j; j.x = h.x; j.z = h.z; j.y = h.y; j.th = h.th; j.v = h.v; j.vy = 0;
      } else if (h.om > 0.02 || h.y > (h.sup || 0) + 0.05 || h.v > 0.05) this.pas(dt, { pilote: false, av: 0, vir: 0, monte: false, descend: false });
      // un moteur touché fume, puis brûle
      if (h.pv < 45 && this.tFum <= 0) {
        this.tFum = h.pv < 20 ? 0.05 : 0.12;
        const p = pointDe(h, 0, 2.15, -1.2), cr = r.crash; cr.gNow = h.sup || 0;
        const g = 0.05 + Math.random() * 0.06;
        cr.fum(3, 2, p[0], p[1], p[2], h.vx * 0.3, 1.2 + Math.random(), h.vz * 0.3, 1.8 + Math.random(), 0.30, g * 1.1, g, g * 0.95, 0.55, 0.6);
        if (h.pv < 20 && Math.random() < 0.4) cr.etinc(p[0], p[1], p[2], (Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5);
      }
    }
    h.tubeV = Math.max(0, h.tubeV - dt * 22); h.tube += h.tubeV * dt;
    this.pasProjectiles(dt);
  }
  // le vol : le rotor monte en régime, on décolle, on glisse, on se pose
  pas(dt, c) {
    const r = this.r, h = this.hel, O = r.obst, k = 1 - Math.exp(-dt);
    const vit = c.pilote && h.pv > 0;
    h.om += ((vit ? 1 : 0) - h.om) * (1 - Math.exp(-dt * (vit ? 0.9 : 0.35)));
    h.rot += h.om * 36 * dt;
    const pret = h.om > 0.8 && h.pv > 0;
    const sup0 = O.haut(h.x, h.z, 1.3, h.y + 1.0), haut = h.y - sup0, sol = haut <= 0.02;
    // lacet
    h.wy += ((pret ? -c.vir * 1.55 : 0) - h.wy) * (1 - Math.exp(-dt * 4));
    h.th += h.wy * dt;
    const fx = Math.sin(h.th), fz = Math.cos(h.th), rx = Math.cos(h.th), rz = -Math.sin(h.th);
    let vf = h.vx * fx + h.vz * fz, vl = h.vx * rx + h.vz * rz;
    // pas de translation tant qu'on n'a pas quitté le sol
    const levier = pret ? clamp((haut - 0.2) / 1.3, 0, 1) : 0;
    vf += c.av * (c.av > 0 ? 15 : 8) * levier * dt;
    vf *= Math.exp(-dt * (0.42 + (sol ? 3 : 0)));
    vl *= Math.exp(-dt * (1.7 + (sol ? 3 : 0)));
    h.vx = fx * vf + rx * vl; h.vz = fz * vf + rz * vl;
    // la verticale : Espace monte, Maj descend, sinon on tient l'altitude ; sans pilote, la machine redescend doucement
    let tvy = 0;
    if (!pret) tvy = c.pilote ? 0 : -3.0;
    else tvy = c.monte ? 8 : c.descend ? -7 : c.pilote ? 0 : -3.0;
    h.vy += (tvy - h.vy) * (1 - Math.exp(-dt * (tvy === 0 ? 3.5 : 2.0)));
    h.x += h.vx * dt; h.z += h.vz * dt; h.y = Math.min(235, h.y + h.vy * dt);
    // les murs : on glisse le long, on se fait mal à la vitesse
    const q = O.pousser(h.x, h.z, 1.8, h.y + 0.05);
    if (q.choc) {
      h.x = q.x; h.z = q.z;
      const vn = h.vx * q.nx + h.vz * q.nz;
      if (vn < 0) {
        h.vx -= 1.3 * vn * q.nx; h.vz -= 1.3 * vn * q.nz;
        if (-vn > 4.5 && this.tChoc <= 0) { this.tChoc = 0.45; this.abimer((-vn - 4) * 3.4); this.etincelles(h.x - q.nx * 1.6, h.y + 1.2, h.z - q.nz * 1.6, q.nx, q.nz, 14); if (r.sound && r.sound.pret) r.sound.play('choc_moyen_' + (1 + Math.floor(Math.random() * 2)), { gain: clamp(-vn / 14, 0.3, 0.9), sortie: 'film' }); }
      }
    }
    // le sol, un toit : on se pose dessus
    const sup = O.haut(h.x, h.z, 1.3, h.y + 1.0);
    h.sup = sup;
    if (h.y <= sup) {
      if (h.vy < -6.5) this.abimer((-h.vy - 6.5) * 9);
      if (h.vy < -2.5) { this.poussiere(h.x, sup, h.z, 6); if (r.sound && r.sound.pret) r.sound.play('choc_leger_1', { gain: clamp(-h.vy / 10, 0.2, 0.7), rate: 0.7, sortie: 'film' }); }
      h.y = sup; if (h.vy < 0) h.vy = 0;
    }
    // l'assiette suit l'accélération et le virage
    const sur = h.y <= sup + 0.03;
    const tt = sur && !pret ? 0 : clamp(vf / 30, -0.4, 1) * 0.34 + (pret && !sur ? c.av * 0.06 : 0);
    h.tang += (tt - h.tang) * (1 - Math.exp(-dt * 3));
    const tr = sur ? 0 : clamp(-h.wy * 0.22 - vl * 0.014, -0.5, 0.5);
    h.roul += (tr - h.roul) * (1 - Math.exp(-dt * 3.5));
    h.v = Math.hypot(h.vx, h.vz);
    // le souffle du rotor soulève la poussière près du sol
    if (h.om > 0.6 && h.y - sup < 7 && this.tPoussiere <= 0) { this.tPoussiere = 0.09; this.poussiere(h.x, sup, h.z, 1); }
  }
  abimer(q) {
    const h = this.hel;
    if (h.detruit || !(q > 0.5)) return;
    h.pv -= q;
    if (h.pv <= 0) this.detruire();
  }
  detruire() {
    const r = this.r, h = this.hel;
    h.detruit = true; h.pv = 0;
    this.feu = false;
    this.blast(h.x, h.y + 1.3, h.z, 13, 1.4, true);
    r.dire(['Gunship khatam, bhau! Natraj ka heli phoot gaya!']);
    if (r.mode === 'heli') { h.pilote = false; r.fin('wasted'); }
    this.afficher(false);
  }
  // l'hélicoptère détruit revient sur sa plate-forme quand on renaît
  reparer() { if (this.hel && this.hel.detruit) { this.parquer(); this.roquettes.length = 0; this.traits.length = 0; } }

  // ---------- la caméra : derrière et au-dessus, elle se recale seule sur le cap ----------
  camera(dt) {
    const r = this.r, c = r.cam, h = this.hel, O = r.obst;
    if (c.libre <= 0) {
      c.yaw = vers(c.yaw, h.th, 1 - Math.exp(-dt * 1.8));
      c.pitch = lerp(c.pitch, 0.32 + clamp(h.tang, -0.2, 0.4) * 0.4, 1 - Math.exp(-dt * 1.2));
    }
    // la caméra regarde un point devant la machine : l'hélicoptère se tient dans le bas de l'image, le réticule au-dessus de lui, libre de ses coups
    const ahead = 9 * Math.min(1.4, r.zoom), D = 21 * r.zoom, cible = [h.x + Math.sin(c.yaw) * ahead, h.y + 2.2, h.z + Math.cos(c.yaw) * ahead], cp = Math.cos(c.pitch), dir = [-Math.sin(c.yaw) * cp, Math.sin(c.pitch), -Math.cos(c.yaw) * cp];
    let l = D;
    for (let k = 1; k <= 18; k++) {
      const t = D * k / 18, x = cible[0] + dir[0] * t, y = cible[1] + dir[1] * t, z = cible[2] + dir[2] * t;
      if (y < Math.max(0, O.haut(x, z, 0.25, 999)) + 0.4) { l = Math.max(2.2, t - D / 18); break; }
    }
    this.camL = this.camL === undefined || l < this.camL ? l : lerp(this.camL, l, 1 - Math.exp(-dt * 3));
    const sec = this.feu || this.tTir > -0.1 ? Math.sin(r.temps * 63) * 0.025 : 0;
    c.pos = [cible[0] + dir[0] * this.camL, Math.max(0.45, cible[1] + dir[1] * this.camL + 0.1 + sec), cible[2] + dir[2] * this.camL];
    const f = [cible[0] - c.pos[0], cible[1] - c.pos[1] - 0.2, cible[2] - c.pos[2]], m = Math.hypot(...f) || 1;
    c.f = f.map((q) => q / m);
    return c;
  }

  // ---------- viser : le réticule est au centre de l'écran, la mitrailleuse tire vers ce qu'il montre ----------
  entites() {
    const r = this.r, w = r.world, cr = r.crash, a = {};
    if (this.entsT === r.temps) return this.ents;
    this.entsT = r.temps;
    const L = this.ents; L.length = 0; this.parCle.clear();
    const ajoute = (e) => { L.push(e); this.parCle.set(e.cle, e); };
    for (const c of r.cibles()) {
      if (c.passant) ajoute({ k: 'passant', cle: c.passant, c, x: c.x, z: c.z, y: 0, ray: 0.6, h: 1.8 });
      else ajoute({ k: 'pnj', cle: c, n: c, x: c.x, z: c.z, y: c.y || 0, ray: 0.6, h: 1.8 });
    }
    if (r.forces) {
      if (r.forces.heli && !r.forces.heli.departing) {
        const eh = r.forces.heli;
        ajoute({ k: 'eheli', cle: eh, h: eh, x: eh.x, z: eh.z, y: eh.y - 1.5, ray: 3.6, h: 3.4 });
      }
      if (r.forces.tank && r.mode !== 'tank') {
        const tk = r.forces.tank;
        ajoute({ k: 'tank', cle: tk, tk, x: tk.x, z: tk.z, y: tk.hy || 0, ray: 3.1, h: 2.3 });
      }
    }
    for (const c of w.traffic) {
      if (Math.abs(c.s - r.sCourant) > 270) continue;
      w.road.at(c.s, a);
      const g = genre(c), moto = g === 'moto', gros = g === 'bus';
      ajoute({ k: 'veh', cle: c, c, body: c.body || null, x: a.x + Math.cos(a.th) * c.d, z: a.z - Math.sin(a.th) * c.d, y: 0, ray: moto ? 1.0 : gros ? 3.2 : 2.1, h: moto ? 1.5 : gros ? 3.2 : 1.7, pv: moto ? 24 : gros ? 170 : g === 'tracteur' ? 120 : 70 });
    }
    for (const k of r.garees || []) {
      if (cr.parkedGone.has(Math.round((k.s - 3.3) / 6.6)) || Math.abs(k.s - r.sCourant) > 120) continue;
      w.road.at(k.s, a);
      ajoute({ k: 'park', cle: k, p: k, x: a.x + Math.cos(a.th) * k.d, z: a.z - Math.sin(a.th) * k.d, y: 0, ray: 2.1, h: 1.6, pv: 70 });
    }
    for (const b of cr.bodies) {
      if (b.ref || Math.abs(b.s - r.sCourant) > 270) continue;
      const p = cr.toWorld(b.s, b.d, {});
      ajoute({ k: 'corps', cle: b, b, x: p.x, z: p.z, y: 0, ray: 2.1, h: 1.6, pv: 70 });
    }
    return L;
  }
  // Le point que montre le réticule : le premier mur, toit ou sol sur le rayon de la caméra, ou une cible plus proche.
  viser(tout = true) {
    const r = this.r, c = r.cam, O = r.obst, o = c.pos, f = c.f, portee = 420;
    let tHit = portee, prev = 2;
    const sous = (t) => { const y = o[1] + f[1] * t; return y < Math.max(0, O.haut(o[0] + f[0] * t, o[2] + f[2] * t, 0.05, 999)) + 0.02; };
    for (let t = 2; t <= portee; t += t < 50 ? 1.2 : t < 160 ? 3 : 8) {
      if (sous(t)) { let a = prev, b = t; for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (sous(m)) b = m; else a = m; } tHit = b; break; }
      prev = t;
    }
    let ent = null, tBest = tHit;
    if (tout) {
      const fxz = Math.hypot(f[0], f[2]);
      if (fxz > 1e-3) for (const e of this.entites()) {
        const t = ((e.x - o[0]) * f[0] + (e.z - o[2]) * f[2]) / (fxz * fxz);
        if (t < 5 || t > tBest + 1.5) continue;
        const px = o[0] + f[0] * t, pz = o[2] + f[2] * t, py = o[1] + f[1] * t;
        if (Math.hypot(px - e.x, pz - e.z) > e.ray + 0.35 || py < e.y - 0.3 || py > e.y + e.h + 0.3) continue;
        tBest = t; ent = e;
      }
    }
    const t = ent ? tBest : tHit;
    return { x: o[0] + f[0] * t, y: o[1] + f[1] * t, z: o[2] + f[2] * t, ent, d: t, sol: !ent && tHit < portee };
  }
  // la direction de tir : de la bouche vers la cible, limitée à un cône devant la machine
  direction(P, depart, jitter = 0) {
    const h = this.hel, F = [Math.sin(h.th) * Math.cos(h.tang), -Math.sin(h.tang), Math.cos(h.th) * Math.cos(h.tang)];
    let dx = P.x - depart[0], dy = P.y - depart[1], dz = P.z - depart[2], L = Math.hypot(dx, dy, dz);
    if (L < 4) return { d: F, L: 60, ok: false };
    dx /= L; dy /= L; dz /= L;
    if (dx * F[0] + dy * F[1] + dz * F[2] < 0.3) return { d: F, L: 60, ok: false };
    if (jitter) { dx += (Math.random() - 0.5) * jitter; dy += (Math.random() - 0.5) * jitter; dz += (Math.random() - 0.5) * jitter; const m = Math.hypot(dx, dy, dz); dx /= m; dy /= m; dz /= m; }
    return { d: [dx, dy, dz], L, ok: true };
  }

  // ---------- la mitrailleuse ----------
  tir(dt, veut) {
    const r = this.r, h = this.hel;
    if (!veut) { if (this.nTir > 0) this.nTir = 0; return; }
    h.tubeV = 28;
    if (this.tTir > 0) return;
    this.tTir = CADENCE;
    if (!r.crash.on) r.crash.setMode(true);
    const P = this.viser(), m = pointDe(h, BOUCHE[0], BOUCHE[1], BOUCHE[2], this._m || (this._m = [0, 0, 0]));
    const D = this.direction(P, m, 0.006);
    const fin = D.ok ? [m[0] + D.d[0] * D.L, m[1] + D.d[1] * D.L, m[2] + D.d[2] * D.L] : [m[0] + D.d[0] * 60, m[1] + D.d[1] * 60, m[2] + D.d[2] * 60];
    this.traits.push({ x0: m[0], y0: m[1], z0: m[2], x1: fin[0], y1: fin[1], z1: fin[2], L: Math.hypot(fin[0] - m[0], fin[1] - m[1], fin[2] - m[2]), t: 0 });
    if (this.traits.length > 40) this.traits.shift();
    // l'éclair de la bouche
    const cr = r.crash; cr.gNow = h.sup || 0;
    cr.etinc(m[0], m[1], m[2], D.d[0] * 18 + (Math.random() - 0.5) * 4, D.d[1] * 18 + Math.random() * 2, D.d[2] * 18 + (Math.random() - 0.5) * 4, 1);
    if (this.nTir++ % 2 === 0) this.son.rafale();
    r.crime(0.012);
    if (D.ok) this.coup(Object.assign({}, P, { x: fin[0], y: fin[1], z: fin[2] }), D.d);
  }
  etincelles(x, y, z, ux, uz, n) {
    const cr = this.r.crash;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 6; cr.etinc(x, y, z, Math.cos(a) * s + ux * 3, 1 + Math.random() * 5, Math.sin(a) * s + uz * 3); }
  }
  poussiere(x, y, z, n) {
    const cr = this.r.crash; cr.gNow = y;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, c = 0.52 + Math.random() * 0.08, s = 5 + Math.random() * 3;
      cr.fum(2, 1, x + Math.cos(a) * 2.4, y + 0.2, z + Math.sin(a) * 2.4, Math.cos(a) * s, 0.3 + Math.random() * 0.4, Math.sin(a) * s, 0.9 + Math.random() * 0.6, 0.35 + Math.random() * 0.2, c * 1.05, c * 0.96, c * 0.84, 0.20, 2.0);
    }
  }
  // Une balle arrive en P (direction d) : étincelles et poussière, et son effet sur ce qu'elle touche.
  coup(P, d) {
    const r = this.r, cr = r.crash, e = P.ent, gy = Math.max(0, r.obst.haut(P.x, P.z, 0.2, P.y + 0.3));
    cr.gNow = gy;
    this.etincelles(P.x, P.y + 0.05, P.z, -d[0], -d[2], e ? 3 : 4);
    if (!e && P.y - gy < 0.6 && this.nTir % 2 === 0) cr.fum(2, 1, P.x, P.y + 0.1, P.z, 0, 0.9, 0, 0.9, 0.2, 0.58, 0.52, 0.45, 0.30, 1.0);
    if (this.tSon <= 0 && r.sound && r.sound.pret) { this.tSon = 0.14; r.sound.play('choc_leger_' + (1 + Math.floor(Math.random() * 2)), { gain: 0.22, rate: 1.4 + Math.random() * 0.5, sortie: 'film' }); }
    const q = this.proche(P.x, P.z, r.indice), s = r.recaler(q.s);
    const vs = (d[0] * Math.sin(q.th) + d[2] * Math.cos(q.th)), vd = (d[0] * Math.cos(q.th) - d[2] * Math.sin(q.th)), nh = Math.hypot(d[0], d[2]) || 1;
    if (!e) { this.mobilier(P, s, q.d, vs, vd); return; }
    if (e.k === 'pnj') r.blesser(e.n, 16 + Math.random() * 6, d[0] / nh, d[2] / nh, 0.22);
    else if (e.k === 'eheli' && r.forces) r.forces._damageHeli(18, r);
    else if (e.k === 'tank' && r.forces) r.forces._damageTank(18, r);
    else if (e.k === 'passant') {
      const v = 6;
      if (r.world.projeter(e.c.passant.k, vs / nh * v, vd / nh * v, 3.2)) { r.crime(0.4); r.gagner(50); r.fx('cri', { gain: 0.5, rate: 0.95 + Math.random() * 0.2 }); }
    } else this.avarie(e, P, s, q.d, 9);
  }
  // Un véhicule touché : une bosse, puis il fume, brûle et finit par sauter.
  avarie(e, P, s, d, dmg) {
    const r = this.r, cr = r.crash;
    let b = e.body || e.b;
    if (!b) b = e.k === 'veh' ? cr.bodyOf(e.c) : cr.bodyOfParked(e.p);
    e.body = b; b.age = 0.3;
    cr.dentAt(b, d, P.y, s, 0.035);
    if (b.pvB === undefined) b.pvB = e.pv || 70;
    b.pvB -= dmg; b.dm.any = true;
    if (b.pvB < 45 && !(b.feuDur > 0 || b.feuT > 0)) { b.feuZ = 1; b.feuT = 0.4 + Math.random() * 0.8; b.smoke = Math.max(b.smoke, 8); b.dm.front = Math.max(b.dm.front, 0.5); }
    if (b.pvB <= 0 && !b.explose) { b.pvB = 999; cr.explosion(b); r.crime(0.5); r.gagner(200); }
  }
  // Le mobilier léger (étals, poteaux, panneaux) cède après quelques coups.
  mobilier(P, s, d, vs, vd) {
    const cs = this.r.world.casse;
    if (!cs || !cs.liste || !cs.casser || P.y > 4.5) return;
    let best = null, bd = 1e9;
    for (const o of cs.liste) {
      if (o.parti || o.T.mur || o.T.accroche || o.T.m > 500) continue;
      const dd = Math.hypot(o.cs - s, o.cd - d) - Math.max(o.hs, o.hd);
      if (dd < 0.7 && dd < bd) { bd = dd; best = o; }
    }
    if (!best) return;
    best.pvB = (best.pvB || 0) + 1;
    if (best.pvB >= 4) { best.pvB = 0; const nh = Math.hypot(vs, vd) || 1; cs.casser(best, vs / nh * 13, vd / nh * 13, s, d); }
  }

  // ---------- les roquettes ----------
  roquette() {
    const r = this.r, h = this.hel;
    if (!h || r.mode !== 'heli' || h.om < 0.8 || h.roq < 1 || this.tRoq > 0 || r.message) return;
    this.tRoq = 0.5; h.roq--; h.tRecharge = 0;
    if (!r.crash.on) r.crash.setMode(true);
    const P = this.viser(), pod = NACELLES[h.cote ^= 1], m = pointDe(h, pod[0], pod[1], pod[2], [0, 0, 0]);
    const D = this.direction(P, m, 0);
    const d = D.d;
    this.roquettes.push({ x: m[0], y: m[1], z: m[2], dx: d[0], dy: d[1], dz: d[2], v: 26, th: Math.atan2(d[0], d[2]), tang: -Math.asin(clamp(d[1], -1, 1)), t: 0, vie: 5, cle: D.ok && P.ent ? P.ent.cle : null });
    this.son.depart();
    const cr = r.crash; cr.gNow = h.sup || 0;
    for (let i = 0; i < 4; i++) { const g = 0.45 + Math.random() * 0.1; cr.fum(0, 2, m[0] - d[0] * 0.8, m[1] - d[1] * 0.8, m[2] - d[2] * 0.8, h.vx * 0.5 - d[0] * 3 + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.5, h.vz * 0.5 - d[2] * 3 + (Math.random() - 0.5) * 2, 1.2, 0.3, g, g, g, 0.5, 1.0); }
    r.crime(0.35);
  }
  pasProjectiles(dt) {
    const r = this.r, cr = r.crash, O = r.obst;
    for (let i = this.traits.length - 1; i >= 0; i--) { const t = this.traits[i]; t.t += dt; if (t.t * 520 - 11 > t.L + 2) this.traits.splice(i, 1); }
    if (!this.roquettes.length) return;
    const ents = this.entites();
    for (let i = this.roquettes.length - 1; i >= 0; i--) {
      const q = this.roquettes[i];
      q.t += dt; q.v = Math.min(92, q.v + 85 * dt);
      // une roquette qui voit sa cible s'y accroche : elle tourne vers elle, pas plus de 100° par seconde
      const e = q.cle ? this.parCle.get(q.cle) : null;
      if (e) {
        let tx = e.x - q.x, ty = e.y + e.h * 0.5 - q.y, tz = e.z - q.z; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
        const cs = q.dx * tx + q.dy * ty + q.dz * tz, ang = Math.acos(clamp(cs, -1, 1));
        if (ang > 1e-3) { const k = Math.min(1, 1.75 * dt / ang); q.dx += (tx - q.dx) * k; q.dy += (ty - q.dy) * k; q.dz += (tz - q.dz) * k; const m = Math.hypot(q.dx, q.dy, q.dz); q.dx /= m; q.dy /= m; q.dz /= m; }
      }
      q.x += q.dx * q.v * dt; q.y += q.dy * q.v * dt; q.z += q.dz * q.v * dt;
      q.th = Math.atan2(q.dx, q.dz); q.tang = -Math.asin(clamp(q.dy, -1, 1));
      // la traînée
      cr.gNow = Math.max(0, O.haut(q.x, q.z, 0.2, q.y + 0.3));
      const g = 0.5 + Math.random() * 0.1;
      cr.fum(0, 2, q.x - q.dx * 1.2, q.y - q.dy * 1.2, q.z - q.dz * 1.2, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6 + 0.2, (Math.random() - 0.5) * 0.6, 1.6, 0.22 + Math.random() * 0.08, g, g, g * 0.97, 0.55, 0.8);
      if (Math.random() < 0.5) cr.etinc(q.x - q.dx * 1.3, q.y - q.dy * 1.3, q.z - q.dz * 1.3, -q.dx * 5 + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, -q.dz * 5 + (Math.random() - 0.5) * 3, 1);
      // l'impact : le sol, un mur, un toit, un homme ou une voiture sur le chemin, ou la fin du carburant
      let boum = q.t > q.vie || q.y > 400;
      if (!boum) { const top = O.haut(q.x, q.z, 0.12, 999); if (q.y <= Math.max(0, top) + 0.05) boum = true; }
      if (!boum) for (const en of ents) if (Math.hypot(q.x - en.x, q.z - en.z) < en.ray + 0.8 && q.y > en.y - 0.4 && q.y < en.y + en.h + 0.7) { boum = true; break; }
      if (boum) { this.roquettes.splice(i, 1); this.blast(q.x, q.y, q.z, 9.5, 1, false); }
    }
  }
  // La déflagration (roquette ou fin de la machine) : le moteur de crash fait la boule de feu, le souffle et les voitures ; ici les personnages et la machine.
  blast(x, y, z, R = 9, k = 1, propre = false) {
    const r = this.r, cr = r.crash, h = this.hel;
    if (!cr.on) cr.setMode(true);
    const q = this.proche(x, z, r.indice), s = r.recaler(q.s), g = Math.max(0, r.obst.haut(x, z, 0.3, y + 0.5));
    cr.blast(x, y, z, s, q.d, g, R, k);
    for (const n of r.pnj) {
      if (n.etat === 'ko') continue;
      const dx = n.x - x, dz = n.z - z, dy = (n.y || 0) + 0.9 - y, dist = Math.hypot(dx, dy, dz);
      if (dist > R) continue;
      const f = 1 - dist / R, nh = Math.hypot(dx, dz) || 1;
      r.blesser(n, 150 * f * f + 40 * f, dx / nh, dz / nh, 1.2 + 3.5 * f);
    }
    r.crime(0.7);
    if (r.forces) r.forces.hitExplosive(x, y, z, R, 110 * k, r);
    // le contrecoup sur la machine si on est trop près
    if (!propre && h && !h.detruit) { const dh = Math.hypot(h.x - x, h.y - y, h.z - z); if (dh < 8) this.abimer((1 - dh / 8) * 38); }
  }

  // ---------- l'écran ----------
  dom() {
    const el = (id, html, parent = document.body) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; parent.appendChild(d); return d; };
    this.hud = el('heli-hud', '<div id="heli-mire"><i></i></div><div class="heli-barre"><div class="pv"><span class="ms">flight</span><i><b></b></i></div><div class="roq"></div><div class="alt"></div></div>');
    this.mire = this.hud.querySelector('#heli-mire');
    this.btns = el('heli-btns', '<button data-a="haut">UP</button><button data-a="bas">DOWN</button><button data-a="feu">GUN</button><button data-a="roq">ROCKET</button><button data-a="sortir">EXIT</button>');
    for (const b of this.btns.querySelectorAll('button')) b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const a = b.dataset.a;
      if (a === 'roq') { this.roquette(); return; }
      if (a === 'sortir') { this.sortie(); return; }
      const cle = a === 'haut' ? 'haut' : a === 'bas' ? 'bas' : 'feu';
      this[cle] = true; b.classList.add('on');
      const lacher = () => { this[cle] = false; b.classList.remove('on'); b.removeEventListener('pointerup', lacher); b.removeEventListener('pointerleave', lacher); b.removeEventListener('pointercancel', lacher); };
      b.addEventListener('pointerup', lacher); b.addEventListener('pointerleave', lacher); b.addEventListener('pointercancel', lacher);
    });
    addEventListener('blur', () => { this.feu = this.haut = this.bas = false; });
  }
  afficher(on) { document.body.classList.toggle('heli', !!on); }
  ecran() {
    const r = this.r, h = this.hel;
    if (r.mode !== 'heli' || !h) { if (document.body.classList.contains('heli')) this.afficher(false); return; }
    if (!document.body.classList.contains('heli')) this.afficher(true);
    const H = this.hud, q = H.querySelector('.roq'), a = H.querySelector('.alt'), pv = H.querySelector('.pv');
    pv.querySelector('b').style.width = clamp(h.pv, 0, 100) + '%'; pv.classList.toggle('bas', h.pv < 35);
    const t1 = 'ROCKETS ' + h.roq + '/' + ROQ_MAX, t2 = Math.round(Math.max(0, h.y - (h.sup || 0))) + ' m · ' + Math.round(h.v * 3.6) + ' km/h';
    if (q.textContent !== t1) q.textContent = t1;
    if (a.textContent !== t2) a.textContent = t2;
    this.mire.classList.toggle('tir', this.tTir > -0.08);
  }
  indice() {
    const h = this.hel;
    if (!h) return '';
    return h.om < 0.8 ? 'Rotor spooling up…' : '<kbd>Space</kbd> Up · <kbd>Shift</kbd> Down · <kbd>J</kbd> Gun · <kbd>K</kbd> Rocket · <kbd>F</kbd> Exit';
  }
  // le bruit du rotor : plein en cabine, de plus en plus lointain quand on s'en éloigne à pied
  sons() {
    const r = this.r, h = this.hel;
    if (!h || h.detruit || !r.actif) { this.son.regler(false, 0, 0); return; }
    const d = Math.hypot(h.x - r.j.x, h.z - r.j.z), vol = r.mode === 'heli' ? 1 : clamp(1 - d / 70, 0, 1);
    this.son.regler(h.om > 0.03 && vol > 0.02, h.om, h.v, vol);
  }
}
