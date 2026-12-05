// Son du jeu : des bruitages fabriqués par le code (sfx.js), mixés et pilotés par la conduite, et la voix de bord.
// Le moteur est fait de boucles à régime fixe, classées par leur hauteur, fondues entre elles et accordées à la hauteur
// voulue ; une boucle de ralenti prend le relais à l'arrêt. Tout démarre au premier geste (règle des navigateurs).

import { AJZZ, direAjzz, taireAjzz } from './ajzz.js';
import { RadioIndienne, MORCEAUX } from './raga.js';
import { BOUCLES, COUPS, sonFabrique, HAUTEURS } from './sfx.js';
const MOTEURS = ['moteur_bas', 'moteur_moyen', 'moteur_haut'];
const HAUTEUR = { moteur_ralenti: 112, moteur_bas: 112, moteur_moyen: 84, moteur_haut: 243 };     // grave dominant de chaque boucle, en Hz (secours)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const STATION = 'Yavatmal FM';

export class Sound {
  constructor() {
    this.ctx = null; this.muted = false; this.pret = false;
    this.buf = {}; this.voix = {}; this.sacs = {};
    this.slow = 1; this.slowVu = 1; this.grind = 0; this.skid = 0; this.steam = 0; this.fire = 0;
    this.world = null; this.onSub = null; this.voixOn = true;
    this.rpm = 900; this.charge = 0; this.rapport = 0;
    this.actifs = [];
    this.voixLibre = 0; this.voixProchaine = 0; this.derniereVoix = 0; this.attente = 22; this.aParle = false;
    this.tV200 = -1e9; this.vHaut = -1e9; this.vPrec = 0; this.tPet = 0; this.tCoup = {};
    this.radioOn = true; this.radioI = Math.floor(Math.random() * 5);      // on commence par l'un des cinq mieux notés this.onRadio = null; this.voixFin = 0; this.radioRate = 1;
  }

  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.22;
    this.master = ctx.createGain(); this.master.gain.value = 0;
    this.master.connect(comp); comp.connect(ctx.destination);
    // le monde (moteur, route, chocs) passe par un filtre qui s'étouffe au ralenti ; la voix et les effets de film restent nets
    this.monde = ctx.createGain(); this.mondeLP = ctx.createBiquadFilter(); this.mondeLP.type = 'lowpass'; this.mondeLP.frequency.value = 20000; this.mondeLP.Q.value = 0.5;
    this.monde.connect(this.mondeLP); this.mondeLP.connect(this.master);
    this.film = ctx.createGain(); this.film.connect(this.master);
    // la voix de l'ordinateur de bord : pleine et proche, à peine colorée par l'habitacle
    this.voixIn = ctx.createGain(); this.voixIn.gain.value = 1.25;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 3000; pk.Q.value = 0.8; pk.gain.value = 1.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 11000;
    // MUMBAI : grain de tapori : une saturation douce (voix un peu rauque) et un médium poussé, comme sortie d'un petit haut-parleur de tableau de bord
    const rauque = ctx.createWaveShaper(), cv = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
    rauque.curve = cv; rauque.oversample = '2x';
    const med = ctx.createBiquadFilter(); med.type = 'peaking'; med.frequency.value = 1700; med.Q.value = 0.9; med.gain.value = 4.5;
    const grave = ctx.createBiquadFilter(); grave.type = 'lowshelf'; grave.frequency.value = 220; grave.gain.value = 3;
    this.voixIn.connect(rauque); rauque.connect(grave); grave.connect(med); med.connect(hp); hp.connect(pk); pk.connect(lp); lp.connect(this.master);
    this.charger().catch(e => console.warn('sons : ' + e));
    // radio de bord : un autoradio (pas d'extrêmes), lancé dans le geste lui-même, sinon les téléphones refusent
    // MUMBAI : la radio joue de la musique indienne synthétisée en direct (raga, tala, tabla, sitar, bansuri, dhol)
    if (true) {      // MUMBAI : la radio est toujours montée ; « musique coupée » ne fait que la rendre muette
      const rhp = ctx.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 50;
      this.radioLP = ctx.createBiquadFilter(); this.radioLP.type = 'lowpass'; this.radioLP.frequency.value = 3800; this.radioLP.Q.value = 0.5;
      this.radioG = ctx.createGain(); this.radioG.gain.value = 0;
      rhp.connect(this.radioLP); this.radioLP.connect(this.radioG); this.radioG.connect(this.master);
      this.rhp = rhp;
      this.radioInd = new RadioIndienne(ctx, rhp);
      this.radioI = Math.floor(Math.random() * MORCEAUX.length);
      this.radioJoue(this.radioI);
      clearInterval(this.radioTour); this.radioTour = setInterval(() => this.radioSuivant(), 150000);      // un nouveau morceau toutes les deux minutes et demie
    }
  }

  // cinq stations : les morceaux fabriqués en direct (raga.js)
  radioJoue(i) {
    if (!this.radioInd) return;
    const N = MORCEAUX.length;
    this.radioI = ((i % N) + N) % N;
    const titre = this.radioInd.jouer(this.radioI);
    if (this.onRadio) this.onRadio(titre, STATION);
  }
  radioSuivant() {
    if (!this.radioInd || !this.radioOn) return;
    this.radioJoue(this.radioI + 1);
  }

  async charger() {
    const ctx = this.ctx;
    // les vrais enregistrements (sons/sons.json et les mp3) quand ils sont là ; sinon chaque bruitage est fabriqué par le code (sfx.js)
    const r = await fetch('sons/sons.json').catch(() => null);
    const reel = r && r.ok ? await r.json().catch(() => null) : null;      // sans sons/sons.json (dépôt public), on ne cherche aucun fichier
    const M = this.manifeste = reel || { version: 1, boucles: BOUCLES, coups: COUPS, voix: {}, f0: HAUTEURS };
    const lire = async (f) => { const r = await fetch('sons/' + f + '?v=' + (M.version || 1)); if (!r.ok) throw new Error('absent'); return await ctx.decodeAudioData(await r.arrayBuffer()); };
    await Promise.all([...M.boucles, ...M.coups].map(async (n) => {
      let b; try { if (!reel) throw 0; b = await lire(n + '.mp3'); } catch (e) { b = sonFabrique(ctx, n); }
      this.buf[n] = M.boucles.includes(n) ? this.boucle(b) : b;
    }));
    await this.chargerFx();
    this.demarrer();
    this.pret = true; this.tPret = ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, ctx.currentTime, 0.6);
    // les répliques ensuite, sans retarder le reste
    // MUMBAI : les répliques d'Ajzz, en bambaiya et en marathi, dites par la synthèse vocale (les fichiers anglais ne sont plus chargés)
    for (const cat of Object.keys(AJZZ)) this.voix[cat] = AJZZ[cat];
    // si les répliques enregistrées existent (sons/ajzz/<catégorie>_<n>.mp3, voix neuronales hindi et marathi), on les préfère à la synthèse du navigateur
    fetch('sons/ajzz/liste.json').then(r => r.ok ? r.json() : null).then(L => {
      if (!L) return;
      for (const cat of Object.keys(AJZZ)) AJZZ[cat].forEach((l, i) => {
        const f = cat + '_' + (i + 1) + '.mp3';
        if (l.b || !L.includes(f)) return;
        fetch('sons/ajzz/' + f).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => { l.b = b; }).catch(() => {});
      });
    }).catch(() => {});
  }

  // Les bruitages libres de droits (coups, pas, cris, moto) : sons/fx et sons/moto, chacun avec sa liste. Un fichier absent est ignoré.
  async chargerFx() {
    const ctx = this.ctx;
    for (const dos of ['fx', 'moto']) {
      const L = await fetch('sons/' + dos + '/liste.json').then(r => r.ok ? r.json() : []).catch(() => []);
      await Promise.all(L.map(async (n) => { try { const r = await fetch('sons/' + dos + '/' + n + '.mp3'); if (r.ok) this.buf[n] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { /* ignoré */ } }));
    }
    this.familles = {}; this.fxPret = true;
  }
  // Une variante au hasard d'une famille (poing → poing_1, poing_2…) ; un nom entier joue ce fichier.
  joue(famille, o) {
    if (this.buf[famille]) return this.play(famille, o);
    const F = (this.familles || (this.familles = {}))[famille] || (this.familles[famille] = Object.keys(this.buf).filter(n => n.startsWith(famille + '_') && /^\d+$/.test(n.slice(famille.length + 1))));
    return F.length ? this.play(F[Math.floor(Math.random() * F.length)], o) : null;
  }

  // Rend un son parfaitement bouclable : la fin est fondue dans le début (les fichiers compressés ont toujours un petit blanc aux extrémités).
  boucle(b, xf = 0.32, rogne = 0.045) {
    const sr = b.sampleRate, a = Math.round(rogne * sr), X = Math.round(Math.min(xf, b.duration * 0.25) * sr), M = b.length - 2 * a, L = M - X;
    if (L < sr * 0.5) return b;
    const out = this.ctx.createBuffer(b.numberOfChannels, L, sr);
    for (let c = 0; c < b.numberOfChannels; c++) {
      const s = b.getChannelData(c), d = out.getChannelData(c);
      for (let i = 0; i < L; i++) d[i] = s[a + i];
      for (let i = 0; i < X; i++) { const t = i / X; d[i] = s[a + i] * Math.sqrt(t) + s[a + L + i] * Math.sqrt(1 - t); }
    }
    return out;
  }

  demarrer() {
    const ctx = this.ctx, M = this.manifeste;
    const piste = (nom, sortie) => {
      if (!this.buf[nom]) return null;
      const s = ctx.createBufferSource(); s.buffer = this.buf[nom]; s.loop = true;
      const g = ctx.createGain(); g.gain.value = 0;
      s.connect(g); g.connect(sortie); s.start(0, Math.random() * s.buffer.duration);
      return { s, g };
    };
    this.motLP = ctx.createBiquadFilter(); this.motLP.type = 'lowpass'; this.motLP.frequency.value = 2500; this.motLP.Q.value = 0.6;
    this.motG = ctx.createGain(); this.motG.gain.value = 0.62;
    this.motLP.connect(this.motG); this.motG.connect(this.monde);
    // hauteur réelle de chaque boucle : le générateur ne respecte pas un régime demandé, on se fie à la mesure
    this.moteurs = MOTEURS.map(n => ({ n, p: piste(n, this.motLP), f: (M.f0 && M.f0[n]) || HAUTEUR[n] })).filter(m => m.p).sort((x, y) => x.f - y.f);
    this.ralenti = piste('moteur_ralenti', this.motLP);
    this.vent = piste('vent_route', this.monde);
    this.amb = piste('ambiance', this.master);
    this.criss = piste('crissement', this.monde);
    this.racle = piste('raclement', this.monde);
    this.vap = piste('vapeur', this.monde);
    this.feu = piste('feu', this.monde);
  }

  // Un bruitage ponctuel. sortie : 'monde' (ralentit et s'étouffe avec le jeu) ou 'film'.
  play(nom, { gain = 1, rate = 1, pan = 0, sortie = 'monde', dans = 0 } = {}) {
    const ctx = this.ctx, b = this.buf[nom];
    if (!ctx || !b || ctx.state !== 'running') return null;
    const s = ctx.createBufferSource(); s.buffer = b;
    const monde = sortie === 'monde';
    s.playbackRate.value = rate * (monde ? this.q() : 1);
    const g = ctx.createGain(); g.gain.value = gain;
    s.connect(g);
    let fin = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(-pan, -1, 1); g.connect(p); fin = p; }
    fin.connect(monde ? this.monde : this.film);
    s.start(ctx.currentTime + dans);
    if (monde) { const a = { s, rate }; this.actifs.push(a); s.onended = () => { const i = this.actifs.indexOf(a); if (i >= 0) this.actifs.splice(i, 1); }; }
    return s;
  }
  q() { return 0.42 + 0.58 * this.slowVu; }
  un(base, n) { return `${base}_${1 + Math.floor(Math.random() * n)}`; }

  // Événements du module de crash : 'choc' (k de 0 à 1), 'frotte', 'tonneau'.
  event(kind, k = 0.5, pan = 0) {
    if (!this.pret) return;
    const t = this.ctx.currentTime, r = 0.92 + Math.random() * 0.16;
    const libre = (cle, ecart) => { if (t - (this.tCoup[cle] || -9) < ecart) return false; this.tCoup[cle] = t; return true; };
    // EXPLOSION : une voiture qui explose (k : force de 0 à 1). Le grondement reste net même au ralenti.
    if (kind === 'explosion') { if (libre('explosion', 0.5)) { this.play(this.un('explosion', 2), { gain: 0.7 + 0.5 * k, rate: 0.94 + Math.random() * 0.12, pan, sortie: 'film' }); this.play('debris', { gain: 0.5 * k, rate: 0.85, dans: 0.55 }); } return; }
    if (kind === 'frotte') { if (libre('frotte', 0.22)) this.play('choc_leger_2', { gain: 0.35 + 0.4 * k, rate: r, pan }); return; }
    if (kind === 'tonneau') { if (libre('tonneau', 0.18)) this.play(this.un('tonneau', 2), { gain: 0.5 + 0.5 * k, rate: r, pan }); return; }
    if (k >= 0.62) {
      if (!libre('fort', 0.30)) return;
      this.play(this.un('choc_fort', 3), { gain: 0.75 + 0.35 * k, rate: r, pan });
      this.play(this.un('verre', 2), { gain: 0.5 * k, rate: r, pan, dans: 0.06 + Math.random() * 0.1 });
      this.play('debris', { gain: 0.45 * k, rate: r, dans: 0.35 });
    } else if (k >= 0.30) {
      if (!libre('moyen', 0.16)) return;
      this.play(this.un('choc_moyen', 2), { gain: 0.55 + 0.6 * k, rate: r, pan });
      if (k > 0.45 && Math.random() < 0.6) this.play(this.un('verre', 2), { gain: 0.35 * k, rate: r, pan, dans: 0.05 });
    } else if (libre('leger', 0.12)) this.play(this.un('choc_leger', 2), { gain: 0.4 + 1.2 * k, rate: r, pan });
  }

  // Une réplique de l'IA de bord. force : passe devant le délai de bavardage (jamais par-dessus une autre réplique).
  say(cat, force = false) {
    const ctx = this.ctx;
    if (!this.pret || !this.voixOn || !ctx || ctx.state !== 'running') return false;
    if (this.aPied && cat !== 'natraj' && cat !== 'swad') return false;      // en balade, Ajzz reste dans la voiture, sauf pour la pub de l'académie et les plats de Yavatmal
    const L = this.voix[cat];
    if (!L || !L.length) return false;
    const t = ctx.currentTime;
    if (t < this.voixFin + 0.8 || t < this.voixLibre || (!force && t < this.voixProchaine)) return false;      // MUMBAI : jamais deux répliques l'une sur l'autre
    if (!this.aParle && cat !== 'debut') return false;            // le mot d'accueil d'abord
    let sac = this.sacs[cat];
    if (!sac || !sac.length) { sac = this.sacs[cat] = L.map((_, i) => i).sort(() => Math.random() - 0.5); }
    const l = L[sac.pop() % L.length];
    this.play('carillon', { gain: 0.35, sortie: 'film' });
    let dur;
    if (l.b) { const s = ctx.createBufferSource(); s.buffer = l.b; s.playbackRate.value = 0.95; s.connect(this.voixIn); s.start(t + 0.42); dur = l.b.duration / 0.95; }
    else { dur = l.h.length * 0.075 + 0.6; setTimeout(() => { if (!this.muted) direAjzz(l, 1); }, 420); }
    this.voixFin = t + 0.42 + dur;
    this.voixLibre = t + 0.42 + dur + 3.5; this.voixProchaine = this.voixLibre + 14; this.derniereVoix = this.voixLibre;
    // le monde se fait discret pendant qu'elle parle
    this.monde.gain.cancelScheduledValues(t);
    this.monde.gain.setTargetAtTime(0.5, t + 0.2, 0.12);
    this.monde.gain.setTargetAtTime(1, t + 0.42 + dur, 0.35);
    if (this.onSub) setTimeout(() => this.onSub(l.t, dur + 0.5), 380);
    return true;
  }

  update(dt, p, gas, brake = 0) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.pret) return;
    const t = ctx.currentTime, v = p.v;
    // --- ralenti : tout le monde sonore descend et s'étouffe, avec un effet de film à l'entrée et à la sortie
    const sl = this.slow === undefined ? 1 : this.slow;
    if (sl < 0.6 && this.slowVu >= 0.6) this.play('ralenti_entree', { gain: 0.8, sortie: 'film' });
    if (sl > 0.8 && this.slowVu <= 0.8) this.play('ralenti_sortie', { gain: 0.45, sortie: 'film' });
    this.slowVu = sl;
    const q = this.q();
    this.mondeLP.frequency.setTargetAtTime(sl < 0.98 ? 500 + 9000 * sl * sl : 20000, t, 0.08);
    for (const a of this.actifs) a.s.playbackRate.setTargetAtTime(a.rate * q, t, 0.05);
    // --- radio : discrète sous la voix, étouffée et ralentie pendant le ralenti
    if (this.radioInd) {
      this.radioG.gain.setTargetAtTime(this.radioOn ? 0.86 * (t < this.voixFin ? 0.16 : 1) * (0.7 + 0.3 * sl) : 0, t, 0.18);
      this.radioLP.frequency.setTargetAtTime(sl < 0.98 ? 700 + 3100 * sl * sl : 3800, t, 0.1);
    }
    // --- moteur : régime tiré de la vitesse et du rapport
    const gears = [0, 17, 31, 47, 76];
    let gi = 0;
    while (gi < 3 && v > gears[gi + 1]) gi++;
    const frac = clamp((v - gears[gi]) / (gears[gi + 1] - gears[gi]), 0, 1);
    const cible = v < 0.8 ? 880 + gas * 900 : (gi === 0 ? 1100 : 2300) + frac * (gi === 0 ? 5200 : 4000) + gas * 250;
    this.rpm += (cible - this.rpm) * (1 - Math.exp(-dt * (cible < this.rpm ? 7 : 11)));
    const chargeCible = brake > 0 ? 0 : (gas > 0 ? 1 : (v > 2 ? 0.34 : 0.12));
    const avant = this.charge;
    this.charge += (chargeCible - this.charge) * (1 - Math.exp(-dt * 9));
    if (gi !== this.rapport) { this.rapport = gi; this.motG.gain.setValueAtTime(0.32, t); this.motG.gain.setTargetAtTime(0.62, t + 0.05, 0.09); }
    // pétarade quand on lâche les gaz à haut régime
    if (avant > 0.8 && chargeCible < 0.5 && this.rpm > 4200 && t - this.tPet > 4 && Math.random() < 0.6) { this.tPet = t; this.play('petarade', { gain: 0.5, dans: 0.12 }); }
    // hauteur voulue : elle monte avec le régime, d'environ 95 Hz au ralenti à 420 Hz en haut du compte-tours
    const cible2 = 95 * Math.pow(clamp(this.rpm, 600, 7000) / 900, 0.765);
    const E = this.moteurs, lr = Math.log(cible2);
    const wR = this.ralenti ? clamp(1 - v / 5, 0, 1) * (1 - 0.75 * this.charge) : 0;
    if (this.ralenti) { this.ralenti.g.gain.setTargetAtTime(wR * 0.9, t, 0.08); this.ralenti.s.playbackRate.setTargetAtTime(clamp(0.94 + (this.rpm - 880) / 2600, 0.9, 1.45) * q, t, 0.05); }
    for (let i = 0; i < E.length; i++) {
      const l0 = Math.log(E[i].f), bas = i > 0 ? Math.log(E[i - 1].f) : -1e9, haut = i < E.length - 1 ? Math.log(E[i + 1].f) : 1e9;
      let w = lr <= l0 ? (i === 0 ? 1 : clamp((lr - bas) / (l0 - bas), 0, 1)) : (i === E.length - 1 ? 1 : clamp((haut - lr) / (haut - l0), 0, 1));
      w = Math.sqrt(w) * (1 - 0.85 * wR);
      E[i].p.g.gain.setTargetAtTime(w * (0.42 + 0.58 * this.charge), t, 0.05);
      E[i].p.s.playbackRate.setTargetAtTime(clamp(cible2 / E[i].f, 0.55, 1.95) * q, t, 0.045);
    }
    this.motLP.frequency.setTargetAtTime(1100 + this.charge * 9500 + frac * 2500, t, 0.07);
    // --- route, vent, bord de mer
    const k = Math.min(1, v / 72);
    if (this.vent) { this.vent.g.gain.setTargetAtTime(Math.pow(k, 1.6) * 0.16, t, 0.3); this.vent.s.playbackRate.setTargetAtTime((0.75 + 0.5 * k) * q, t, 0.2); }
    if (this.amb) this.amb.g.gain.setTargetAtTime(0, t, 0.5);      // l'ambiance de front de mer (un souffle continu) n'a pas sa place à Yavatmal
    const glisse = Math.max(clamp((p.scrape || 0) * 0.07, 0, 0.3), brake > 0.5 && v > 12 ? 0.32 * Math.min(1, v / 30) : 0, this.skid || 0);
    if (this.criss) { this.criss.g.gain.setTargetAtTime(glisse, t, 0.06); this.criss.s.playbackRate.setTargetAtTime((0.9 + 0.25 * k) * q, t, 0.1); }
    if (this.racle) { this.racle.g.gain.setTargetAtTime(clamp(this.grind || 0, 0, 1) * 0.8, t, 0.06); this.racle.s.playbackRate.setTargetAtTime(q, t, 0.1); }
    if (this.vap) this.vap.g.gain.setTargetAtTime(clamp(this.steam || 0, 0, 1) * 0.5, t, 0.3);
    if (this.feu) { this.feu.g.gain.setTargetAtTime(clamp(this.fire || 0, 0, 1) * 0.7, t, 0.25); this.feu.s.playbackRate.setTargetAtTime(q, t, 0.1); }      // FEU : une épave qui brûle (niveau posé par le module de crash)
    // --- les autres voitures qu'on croise ou qu'on double : un souffle qui passe du bon côté
    const W = this.world;
    let frole = false;
    if (W && W.traffic) for (const c of W.traffic) {
      const ds = c.s - p.s, d0 = c._ds;
      c._ds = ds;
      if (d0 === undefined || (d0 > 0) === (ds > 0) || Math.abs(ds) > 12 || c.body) continue;
      const dd = c.d - p.d, dv = Math.abs(v - c.cur * c.dir);
      if (Math.abs(dd) > 6 || dv < 9) continue;
      this.play(this.un('passage', 2), { gain: clamp(dv / 70, 0.15, 0.8) * clamp(1.4 - Math.abs(dd) / 5, 0.3, 1), rate: clamp(0.8 + dv / 90, 0.8, 1.5), pan: clamp(dd / 3, -1, 1) });
      if (Math.abs(dd) < 2.35 && dv > 16) frole = true;
    }
    // --- les conducteurs bloqués derrière un accident s'impatientent
    if (W && W.traffic && t - (this.tKlaxon || 0) > 2.5) for (const c of W.traffic) {
      if (c.body || c.cur > 1.2 || c.v < 5 || Math.abs(c.s - p.s) > 45) continue;
      if (Math.random() < 0.012) { this.tKlaxon = t; this.play(this.un('klaxon', 2), { gain: clamp(0.5 - Math.abs(c.s - p.s) / 110, 0.12, 0.5), rate: 0.92 + Math.random() * 0.2, pan: clamp((c.d - p.d) / 4, -1, 1) }); break; }
    }
    // --- l'IA de bord
    if (this.voixOn) {
      if (!this.aParle && t - this.tPret > 2.4) this.aParle = this.say('debut', true) || t - this.tPret > 8;
      if (frole && this.slowVu > 0.95) this.say('frole');
      if (v > 55.5 && this.vPrec <= 55.5 && t - this.tV200 > 45) { if (this.say('vitesse')) this.tV200 = t; }
      if (v > 28) this.vHaut = t;
      if (v < 1.5 && brake > 0.5 && t - this.vHaut < 3.5) { this.vHaut = -1e9; this.say('frein'); }
      if (v > 8 && this.slowVu > 0.95 && t - this.derniereVoix > this.attente) { if (this.say(Math.random() < 0.35 ? 'swad' : 'calme')) this.attente = 26 + Math.random() * 20; }
    }
    this.vPrec = v;
  }

  setMuted(m) {
    this.muted = m;
    if (m) taireAjzz();
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.1);
  }
  suspend() { taireAjzz(); if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended' && !this.muted) this.ctx.resume(); }
}
