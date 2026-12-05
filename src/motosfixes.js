// Les deux-roues garés du décor (rangées devant les boutiques, parking du Postal Ground, bord du maidan, devant les maisons).
// Ils ne sont plus cuits dans le décor : chacun est une vraie RX100 (rx100.js) posée sur sa béquille, qui peut être percutée.
//   - Un piéton qui court, une moto ou une voiture qui touche une moto garée la renverse (elle tombe de côté en une demi-seconde, glisse
//     dans le sens du choc, tournoie, rebondit sur les murs) ; plus doucement, elle fait simplement obstacle.
//   - Une moto qui glisse ou qui tombe renverse sa voisine : une rangée entière s'abat comme des dominos.
//   - Le souffle d'une explosion ou d'une roquette les jette à terre.
// Une moto couchée reste là où elle s'est arrêtée ; les véhicules qui roulent dessus la poussent.
import { MOTOS_STAT } from './ville.js';

const REPOS = -0.13, COUCHEE = 1.30;          // inclinaison sur la béquille, et à terre (penche de rx100.js : > 0 vers la droite de la moto)
const DEMI_L = 0.95, DEMI_W = [0.30, 0.58];    // emprise debout, puis couchée
const LIMITE = { pied: 3.2, moto: 1.8, auto: 1.2 };      // vitesse à partir de laquelle on la renverse (en dessous, c'est un obstacle)
const T = { nx: 0, nz: 0, depth: 0 };

// Deux rectangles orientés (le cap th : l'avant est (sin th, cos th)). Normale de A vers B, profondeur : T. Faux s'ils ne se touchent pas.
function sat(ax, az, ath, ahl, ahw, bx, bz, bth, bhl, bhw) {
  const dx = bx - ax, dz = bz - az, afx = Math.sin(ath), afz = Math.cos(ath), arx = Math.cos(ath), arz = -Math.sin(ath);
  const bfx = Math.sin(bth), bfz = Math.cos(bth), brx = Math.cos(bth), brz = -Math.sin(bth);
  let best = 1e9, nx = 0, nz = 0;
  for (let k = 0; k < 4; k++) {
    const ux = k === 0 ? afx : k === 1 ? arx : k === 2 ? bfx : brx, uz = k === 0 ? afz : k === 1 ? arz : k === 2 ? bfz : brz;
    const rA = ahl * Math.abs(afx * ux + afz * uz) + ahw * Math.abs(arx * ux + arz * uz);
    const rB = bhl * Math.abs(bfx * ux + bfz * uz) + bhw * Math.abs(brx * ux + brz * uz);
    const dist = dx * ux + dz * uz, ov = rA + rB - Math.abs(dist);
    if (ov <= 0) return false;
    if (ov < best) { best = ov; const sg = dist >= 0 ? 1 : -1; nx = ux * sg; nz = uz * sg; }
  }
  T.nx = nx; T.nz = nz; T.depth = best;
  return true;
}

export class MotosFixes {
  constructor() { this.l = []; this.n = -1; this.out = []; this.ctx = {}; this.nChutes = 0; }
  // le registre se remplit pendant la construction du décor : on le recopie dès qu'il change
  sync() {
    if (this.n === MOTOS_STAT.length) return;
    this.n = MOTOS_STAT.length;
    this.l = MOTOS_STAT.map((m) => ({ x: m.x, y: m.y, z: m.z, th: m.th, couleur: m.couleur, etat: 0, pen: REPOS, cote: 1, om: 0, vx: 0, vz: 0, w: 0, tour: 0, t: 0,
      item: { x: m.x, y: m.y, z: m.z, th: m.th, penche: REPOS, braquage: 0.22, tour: 0, couleur: m.couleur, monte: false } }));
    // deux motos posées l'une dans l'autre par le décor : on écarte la seconde
    const L = this.l;
    for (let passe = 0; passe < 3; passe++) for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) {
      const a = L[i], b = L[k];
      if (Math.abs(a.x - b.x) > 2.2 || Math.abs(a.z - b.z) > 2.2) continue;
      if (sat(a.x, a.z, a.th, DEMI_L, DEMI_W[0] + 0.05, b.x, b.z, b.th, DEMI_L, DEMI_W[0] + 0.05)) { b.x += T.nx * (T.depth + 0.05); b.z += T.nz * (T.depth + 0.05); }
    }
  }
  // Les motos à dessiner autour de (cx, cz) : au plus une soixantaine, les plus proches.
  liste(cx, cz, fx = 0, fz = 0, R = 85) {
    this.sync();
    const out = this.out; out.length = 0;
    const R2 = R * R, fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    for (const b of this.l) {
      const dx = b.x - cx, dz = b.z - cz, d2 = dx * dx + dz * dz;
      if (d2 > R2) continue;
      if (d2 > 144 && dx * fx + dz * fz < -4) continue;      // derrière la caméra, au-delà de douze mètres : inutile de la dessiner
      const it = b.item;
      it.x = b.x; it.y = b.y; it.z = b.z; it.th = b.th; it.penche = b.pen; it.tour = b.tour; it.monte = b.etat !== 0; it.d2 = d2;
      out.push(it);
    }
    if (out.length > 36) { out.sort((a, c) => a.d2 - c.d2); out.length = 36; }
    return out;
  }

  // Une moto debout est touchée : elle tombe du côté opposé au choc et part dans son sens. n : du choc vers la moto ; vn : vitesse du choc (m/s).
  renverser(b, nx, nz, vn, genre) {
    if (b.etat !== 0) return;
    const c = this.ctx;
    b.etat = 1;
    const side = nx * Math.cos(b.th) - nz * Math.sin(b.th);
    b.cote = Math.abs(side) > 0.25 ? Math.sign(side) : (Math.random() < 0.5 ? -1 : 1);
    const k = genre === 'auto' ? 0.95 : genre === 'moto' ? 0.62 : genre === 'souffle' ? 1 : 0.3, sp = Math.min(15, vn * k);
    b.vx = nx * sp; b.vz = nz * sp; b.w = (Math.random() - 0.5) * (0.6 + sp * 0.45);
    b.om = 1.4 + Math.min(5, vn * 0.3);
    this.nChutes++;
    if (c.son) c.son(vn > 6 ? 'choc_moyen_2' : 'choc_leger_1', Math.min(0.85, 0.28 + vn * 0.04));
    if (vn > 4 && c.etincelles) c.etincelles(b.x, 0.35, b.z, nx * sp * 0.4, nz * sp * 0.4, Math.min(8, 2 + vn * 0.4));
    if (c.gagner && genre !== 'souffle') c.gagner(25);
  }

  // Le souffle d'une explosion en (x, z), de rayon R, de force k.
  souffle(x, z, R, k = 1) {
    this.sync();
    for (const b of this.l) {
      const dx = b.x - x, dz = b.z - z, l = Math.hypot(dx, dz);
      if (l > R) continue;
      const f = (1 - l / R), nx = l > 0.2 ? dx / l : 1, nz = l > 0.2 ? dz / l : 0, v = (4 + 13 * f) * k;
      if (b.etat === 0) this.renverser(b, nx, nz, v, 'souffle');
      else { b.etat = 2; b.vx += nx * v * 0.5; b.vz += nz * v * 0.5; b.w += (Math.random() - 0.5) * v * 0.3; }
    }
  }

  // acteurs : [{ o: { x, z }, kind: 'pied' | 'moto' | 'auto', th, v, hl, hw, frein(f) }] ; ctx : { obst, son(nom, gain), etincelles(x,y,z,vx,vz,s), gagner(n), chuter(f), crash }
  step(dt, acteurs, ctx) {
    this.sync();
    if (ctx) this.ctx = ctx;
    const c = this.ctx, L = this.l, crash = !c.crash || c.crash.on;
    // 1. ce qui roule ou marche contre les motos
    for (const A of acteurs) {
      const o = A.o;
      if (A.kind === 'pied' && (o.y || 0) > 0.9) continue;      // on passe par-dessus en sautant
      const vax = Math.sin(A.th) * A.v, vaz = Math.cos(A.th) * A.v;
      for (const b of L) {
        if (Math.abs(b.x - o.x) > 5 || Math.abs(b.z - o.z) > 5) continue;
        if (!sat(o.x, o.z, A.th, A.hl, A.hw, b.x, b.z, b.th, DEMI_L, b.etat === 0 ? DEMI_W[0] : DEMI_W[1])) continue;
        const nx = T.nx, nz = T.nz, depth = T.depth, vn = (vax - b.vx) * nx + (vaz - b.vz) * nz, vit = Math.abs(A.v);
        if (b.etat !== 0) {
          // une moto à terre : les piétons l'enjambent, les véhicules la poussent
          if (A.kind === 'pied') continue;
          if (vn > 0.3) { b.vx += nx * vn * 0.7; b.vz += nz * vn * 0.7; b.w += (Math.random() - 0.5) * vn * 0.25; b.etat = 2; if (A.frein) A.frein(1 - 0.03 * Math.min(vn, 8)); }
          continue;
        }
        if (!crash || vit < LIMITE[A.kind] || vn < LIMITE[A.kind] * 0.55) {
          // elle tient sur sa béquille : c'est un obstacle plein
          o.x -= nx * depth; o.z -= nz * depth;
          if (vn > 0.5 && A.frein) A.frein(0.9);
          continue;
        }
        this.renverser(b, nx, nz, vn, A.kind);
        // le choc coûte de la vitesse : peu à une voiture, beaucoup à une moto, et un motard qui la prend de plein fouet tombe aussi
        if (A.frein) A.frein(A.kind === 'auto' ? 0.94 : A.kind === 'moto' ? 0.78 : 0.88);
        if (A.kind === 'moto' && vn > 8.5 && c.chuter) c.chuter(vn);
      }
    }
    // 2. la chute, la glissade, les murs
    for (const b of L) {
      if (b.etat === 0 && !b.vx && !b.vz) continue;
      if (b.etat === 1) {
        b.om += 17 * dt;
        b.pen += b.cote * b.om * dt;
        if (b.cote * b.pen >= COUCHEE) {
          b.pen = b.cote * COUCHEE; b.etat = 2;
          const f = Math.min(1, b.om / 7);
          if (c.son) c.son('choc_leger_2', 0.3 + f * 0.45);
          if (c.etincelles && f > 0.5) c.etincelles(b.x, 0.12, b.z, b.vx * 0.5, b.vz * 0.5, 2 + f * 3);
        }
      }
      const v = Math.hypot(b.vx, b.vz);
      if (v > 0.05) {
        b.x += b.vx * dt; b.z += b.vz * dt; b.th += b.w * dt; b.tour += v * dt / 0.3;
        const nv = Math.max(0, v - (b.etat === 2 ? 5.5 : 1.2) * dt), k = nv / v;
        b.vx *= k; b.vz *= k; b.w *= Math.exp(-dt * 2.4);
        if (c.obst) {
          const q = c.obst.pousser(b.x, b.z, 0.55, b.y + 0.3);
          if (q.choc) {
            b.x = q.x; b.z = q.z;
            const dn = b.vx * q.nx + b.vz * q.nz;
            if (dn < 0) { b.vx -= 1.3 * dn * q.nx; b.vz -= 1.3 * dn * q.nz; b.w += (Math.random() - 0.5) * 2; if (dn < -2 && c.son) c.son('choc_leger_1', Math.min(0.6, -dn * 0.08)); }
          }
        }
        // elle en renverse d'autres sur son passage
        if (v > 0.9) for (const o of L) {
          if (o === b || Math.abs(o.x - b.x) > 1.8 || Math.abs(o.z - b.z) > 1.8) continue;
          if (!sat(b.x, b.z, b.th, DEMI_L, b.etat === 0 ? DEMI_W[0] : DEMI_W[1], o.x, o.z, o.th, DEMI_L, o.etat === 0 ? DEMI_W[0] : DEMI_W[1])) continue;
          const nx = T.nx, nz = T.nz, vn = b.vx * nx + b.vz * nz;
          b.x -= nx * T.depth * 0.5; b.z -= nz * T.depth * 0.5;
          if (vn <= 0.3) continue;
          if (o.etat === 0) this.renverser(o, nx, nz, vn * 0.9, 'moto');
          else { o.vx += nx * vn * 0.6; o.vz += nz * vn * 0.6; o.etat = 2; }
          b.vx *= 0.55; b.vz *= 0.55;
        }
      } else { b.vx = 0; b.vz = 0; b.w = 0; }
    }
  }
}
