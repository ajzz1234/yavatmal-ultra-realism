// YAVATMAL FM : Bollywood pop, Filmi disco, Indi-pop, and Bhangra dance grooves synthesized live in WebAudio.
// Five stations with composed multi-bar hooks, verse/chorus progressions, pumping pop basslines, arps, dhol/tabla and dance drums.

const SA = 146.83;      // D3 root (~Bollywood D major / D minor friendly pitch)
const hz = (deg, oct = 0) => SA * Math.pow(2, deg / 12 + oct);

// Composed 64-step (4 bars x 16 sixteenths) catchy Bollywood-pop hook patterns: [step (0..63), semitone from SA, length in 16ths]
const HOOK_DISCO = [
  [0, 12, 3], [3, 15, 3], [6, 19, 2], [8, 17, 3], [11, 15, 3], [14, 14, 2],
  [16, 12, 3], [19, 10, 3], [22, 12, 2], [24, 15, 4], [28, 14, 4],
  [32, 12, 3], [35, 15, 3], [38, 19, 2], [40, 20, 3], [43, 19, 3], [46, 17, 2],
  [48, 15, 3], [51, 14, 3], [54, 12, 2], [56, 14, 4], [60, 12, 4],
];
const HOOK_MASALA = [
  [0, 16, 2], [2, 19, 2], [4, 21, 3], [7, 19, 3], [10, 16, 2], [12, 14, 4],
  [16, 14, 2], [18, 16, 2], [20, 19, 3], [23, 16, 3], [26, 14, 2], [28, 12, 4],
  [32, 12, 2], [34, 16, 2], [36, 19, 3], [39, 21, 3], [42, 24, 2], [44, 21, 4],
  [48, 19, 2], [50, 21, 2], [52, 19, 2], [54, 16, 2], [56, 14, 4], [60, 12, 4],
];
const HOOK_INDIPOP = [
  [0, 16, 4], [4, 14, 2], [6, 12, 2], [8, 14, 4], [12, 16, 4],
  [16, 19, 4], [20, 16, 2], [22, 14, 2], [24, 12, 6], [30, 14, 2],
  [32, 16, 3], [35, 19, 3], [38, 21, 2], [40, 19, 4], [44, 16, 4],
  [48, 14, 3], [51, 16, 3], [54, 14, 2], [56, 12, 8],
];
const HOOK_BHANGRA = [
  [0, 12, 2], [2, 12, 2], [4, 16, 2], [6, 19, 2], [8, 17, 2], [10, 16, 2], [12, 14, 4],
  [16, 12, 2], [18, 16, 2], [20, 19, 2], [22, 21, 2], [24, 19, 4], [28, 16, 4],
  [32, 19, 2], [34, 21, 2], [36, 24, 3], [39, 21, 3], [42, 19, 2], [44, 17, 4],
  [48, 16, 2], [50, 14, 2], [52, 16, 2], [54, 14, 2], [56, 12, 4], [60, 19, 4],
];
const HOOK_CLUB = [
  [0, 15, 2], [3, 15, 2], [6, 19, 2], [8, 17, 2], [11, 15, 2], [14, 14, 2],
  [16, 12, 3], [19, 14, 3], [22, 15, 2], [24, 19, 4], [28, 17, 4],
  [32, 20, 2], [35, 19, 2], [38, 17, 2], [40, 15, 3], [43, 14, 3], [46, 12, 2],
  [48, 14, 2], [51, 15, 2], [54, 17, 2], [56, 19, 4], [60, 15, 4],
];

export const MORCEAUX = [
  {
    titre: 'Disco Deewane · Bollywood Pop', bpm: 120, lead: 'synthPop', hook: HOOK_DISCO,
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..o...o...o...o.',
    chords: [[0, 3, 7], [8, 12, 15], [10, 14, 17], [7, 11, 14]],
    bass: 'x.o.x.o.x.o.x.oo', arp: true, dhol: false,
  },
  {
    titre: 'Maidan Masala · Filmi Dance', bpm: 126, lead: 'brass', hook: HOOK_MASALA,
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo',
    chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
    bass: 'x..ox.o.x..ox.oo', arp: true, dhol: true,
  },
  {
    titre: 'Shaam-e-Yavatmal · Indi-Pop', bpm: 106, lead: 'bansuri', hook: HOOK_INDIPOP,
    kick: 'x.....x.x...x...', snare: '....x.......x...', hat: 'x.x.x.o.x.x.x.o.',
    chords: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]],
    bass: 'x.....o.x...o...', arp: true, pluck: true,
  },
  {
    titre: 'Dhol Baja · Bhangra Pop', bpm: 130, lead: 'tumbi', hook: HOOK_BHANGRA,
    kick: 'x...x...x..xx...', snare: '....x.......x...', hat: 'x.xxx.oxx.xxx.ox',
    chords: [[0, 4, 7], [10, 14, 17], [5, 9, 12], [7, 11, 14]],
    bass: 'x..ox..ox..ox.o.', dhol: true,
  },
  {
    titre: 'Aaj Ki Raat · Club Bollywood', bpm: 124, lead: 'pluckPop', hook: HOOK_CLUB,
    kick: 'x...x...x...x...', snare: '....x.......x..o', hat: '..o...o...o.x.o.',
    chords: [[0, 3, 7, 10], [8, 12, 15, 19], [5, 8, 12, 15], [7, 11, 14, 17]],
    bass: 'x.o.x.oxx.o.x.o.', arp: true, trap: true,
  },
];

export class RadioIndienne {
  constructor(ctx, sortie) {
    this.ctx = ctx; this.out = ctx.createGain(); this.out.gain.value = 0.92; this.out.connect(sortie);
    this.rev = ctx.createConvolver(); this.rev.buffer = this.impulsion(1.9); const rg = ctx.createGain(); rg.gain.value = 0.26;
    this.rev.connect(rg); rg.connect(this.out);
    this.bus = ctx.createGain(); this.bus.connect(this.out); this.bus.connect(this.rev);
    this.cordes = new Map();
    this.bruit = this.tamponBruit(1.0);
    this.m = null; this.tm = 0; this.timer = 0;
  }
  impulsion(sec) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.6); }
    return b;
  }
  tamponBruit(sec) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  corde(f0, dur, eclat, jawari) {
    const cle = f0.toFixed(1) + eclat + jawari;
    if (this.cordes.has(cle)) return this.cordes.get(cle);
    const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * dur), b = c.createBuffer(1, n, sr), d = b.getChannelData(0);
    const P = Math.max(2, Math.round(sr / f0)), buf = new Float32Array(P);
    for (let i = 0; i < P; i++) buf[i] = (Math.random() * 2 - 1) * (eclat + (1 - eclat) * Math.sin(Math.PI * i / P));
    let k = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const x = buf[k], y = 0.4985 * (x + prev);
      prev = x;
      buf[k] = jawari ? Math.tanh(y * 1.35) / 1.12 : y;
      d[i] = x; k = (k + 1) % P;
    }
    this.cordes.set(cle, b);
    return b;
  }
  pince(t, f, vol, dur, glisse = 0, jawari = false, eclat = 0.72) {
    const c = this.ctx, base = f > 300 ? f / 2 : f, s = c.createBufferSource();
    s.buffer = this.corde(base, Math.min(3.5, dur + 0.8), eclat, jawari);
    s.playbackRate.setValueAtTime(f / base, t);
    if (glisse) s.playbackRate.setTargetAtTime(glisse / base, t + dur * 0.35, dur * 0.16);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + dur, 0.18);
    const bp = c.createBiquadFilter(); bp.type = 'peaking'; bp.frequency.value = 2600; bp.gain.value = jawari ? 6 : 3; bp.Q.value = 1.1;
    s.connect(bp); bp.connect(g); g.connect(this.bus);
    s.start(t); s.stop(t + dur + 1.0);
  }
  // Warm Bollywood pop synth / brass / pluck lead (softened top-end, zero shrill harmonics)
  synthLead(t, f, vol, dur, style) {
    const c = this.ctx, g = c.createGain(), flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    const cutHi = style === 'brass' ? 2300 : style === 'pluckPop' ? 2500 : 2100;
    flt.frequency.setValueAtTime(cutHi, t);
    flt.frequency.exponentialRampToValueAtTime(style === 'pluckPop' ? 620 : 950, t + Math.min(dur, 0.28));
    flt.Q.value = style === 'brass' ? 1.4 : 1.0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + (style === 'brass' ? 0.025 : 0.01));
    g.gain.setTargetAtTime(0, t + dur * 0.8, style === 'pluckPop' ? 0.06 : 0.09);
    flt.connect(g); g.connect(this.bus);
    const dets = style === 'synthPop' || style === 'brass' ? [-6, 6] : [-3, 3];
    for (const dt of dets) {
      const o = c.createOscillator();
      o.type = style === 'pluckPop' ? 'triangle' : 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.detune.value = dt;
      o.connect(flt); o.start(t); o.stop(t + dur + 0.35);
    }
  }
  souffle(t, f, vol, dur, glisse, type) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    const vib = c.createOscillator(), vg = c.createGain();
    vib.frequency.value = 5.4; vg.gain.value = f * 0.010;
    vib.connect(vg); vg.connect(o.frequency);
    o.type = type === 'bansuri' ? 'triangle' : 'sawtooth';
    o.frequency.setValueAtTime(f * 0.985, t); o.frequency.setTargetAtTime(f, t, 0.03);
    if (glisse) o.frequency.setTargetAtTime(glisse, t + dur * 0.6, dur * 0.14);
    const flt = c.createBiquadFilter();
    flt.type = 'lowpass'; flt.frequency.value = 2600;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.05); g.gain.setTargetAtTime(0, t + dur * 0.9, 0.08);
    o.connect(flt); flt.connect(g); g.connect(this.bus);
    o.start(t); vib.start(t); o.stop(t + dur + 0.35); vib.stop(t + dur + 0.35);
  }
  peau(t, f0, f1, decay, vol, bruit = 0, bf = 2000) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + decay * 0.8);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + decay);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + decay + 0.05);
    if (bruit > 0) {
      const n = c.createBufferSource(), ng = c.createGain(), nf = c.createBiquadFilter();
      n.buffer = this.bruit; nf.type = 'bandpass'; nf.frequency.value = bf; nf.Q.value = 1.6;
      ng.gain.setValueAtTime(bruit, t); ng.gain.exponentialRampToValueAtTime(0.0005, t + 0.06);
      n.connect(nf); nf.connect(ng); ng.connect(this.bus); n.start(t, Math.random() * 0.5); n.stop(t + 0.1);
    }
  }
  dhol(t, fort) { this.peau(t, 82, 54, 0.36, fort ? 0.55 : 0.32, 0.12, 580); }
  tasha(t, v) { this.peau(t, 440, 390, 0.07, 0.05 * v, 0.20 * v, 3600); }
  kick(t, v) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    g.gain.setValueAtTime(0.95 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.38);
    this.peau(t, 1900, 950, 0.012, 0.0, 0.22 * v, 3200);
  }
  clap(t, v) {
    const c = this.ctx;
    for (const dt of [0, 0.01, 0.02]) {
      const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      n.buffer = this.bruit; f.type = 'bandpass'; f.frequency.value = 1650; f.Q.value = 0.85;
      g.gain.setValueAtTime(0.55 * v, t + dt); g.gain.exponentialRampToValueAtTime(0.001, t + dt + (dt > 0.015 ? 0.16 : 0.03));
      n.connect(f); f.connect(g); g.connect(this.bus); n.start(t + dt, Math.random() * 0.5); n.stop(t + dt + 0.18);
    }
    this.peau(t, 220, 165, 0.08, 0.18 * v);
  }
  hat(t, v, ouvert) {
    const c = this.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.bruit; f.type = 'highpass'; f.frequency.value = 7800;
    g.gain.setValueAtTime(0.20 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + (ouvert ? 0.18 : 0.04));
    n.connect(f); f.connect(g); g.connect(this.bus); n.start(t, Math.random() * 0.5); n.stop(t + 0.22);
  }
  basse(t, f, dur) {
    const c = this.ctx, o = c.createOscillator(), s2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'sawtooth'; s2.type = 'sine';
    o.frequency.setValueAtTime(f, t); s2.frequency.setValueAtTime(f, t);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(850, t); lp.frequency.exponentialRampToValueAtTime(240, t + Math.min(dur, 0.18));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.50, t + 0.008); g.gain.setTargetAtTime(0, t + dur * 0.78, 0.05);
    o.connect(lp); lp.connect(g); s2.connect(g); g.connect(this.out);
    o.start(t); s2.start(t); o.stop(t + dur + 0.2); s2.stop(t + dur + 0.2);
  }
  accord(t, fs, dur, v) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(1100, t + dur * 0.8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.015); g.gain.setTargetAtTime(0, t + dur * 0.65, 0.18);
    lp.connect(g); g.connect(this.bus);
    for (const f of fs) {
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'triangle'; o.frequency.value = f; og.gain.value = 1 / fs.length;
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.5);
    }
  }
  jouer(i) {
    this.m = MORCEAUX[((i % MORCEAUX.length) + MORCEAUX.length) % MORCEAUX.length];
    this.tm = this.ctx.currentTime + 0.12; this.mat = 0;
    clearInterval(this.timer); this.timer = setInterval(() => this.planifier(), 55);
    return this.m.titre;
  }
  arreter() { clearInterval(this.timer); this.timer = 0; }
  planifier() {
    const c = this.ctx, m = this.m; if (!m || c.state !== 'running') return;
    const dc = 60 / m.bpm / 4, horizon = c.currentTime + 0.25;
    if (this.tm < c.currentTime - 1) this.tm = c.currentTime + 0.05;
    while (this.tm < horizon) {
      const step64 = this.mat % 64, k = this.mat % 16, bar = Math.floor(step64 / 16), phraseBar = Math.floor(this.mat / 64) % 2;
      const t = this.tm, ch = m.chords[bar];
      // Warm Bollywood pop drums (punchy kick, clap, dhol — no piercing high-hat or tasha ticks)
      if (m.kick[k] !== '.') this.kick(t, m.kick[k] === 'x' ? 1 : 0.65);
      if (m.snare[k] !== '.') this.clap(t, m.snare[k] === 'x' ? 0.85 : 0.5);
      if (m.dhol && (k === 0 || k === 6 || k === 10)) this.dhol(t, k === 0);
      // Pumping pop bassline (root + octave bounce)
      const bp = m.bass[k];
      if (bp !== '.') this.basse(t, hz(ch[0] + (bp === 'o' ? 12 : 0), -2), dc * 1.45);
      // Warm pop chord stabs on beat 1 & offbeat syncopation
      if (k === 0 || k === 6 || k === 12) {
        const fs = ch.map(d => hz(d, 0));
        this.accord(t, fs, dc * (k === 0 ? 5.5 : 3.5), k === 0 ? 0.095 : 0.065);
      }
      // Warm mid-register pop chord arpeggiator
      if (m.arp && k % 2 === 0) {
        const note = ch[(k / 2) % ch.length];
        this.pince(t, hz(note, 0), 0.065, dc * 1.6, 0, false, 0.5);
      }
      // Composed Bollywood pop hook melody kept in warm mid-range
      if (this.mat >= 16) {
        for (const [hs, deg, len] of m.hook) {
          if (hs === step64) {
            const f = hz(deg, 0), dur = dc * len * 0.92;
            if (m.lead === 'bansuri') this.souffle(t, f * 1.5, 0.09, dur, 0, 'bansuri');
            else if (m.lead === 'tumbi') this.pince(t, f, 0.16, dur, 0, false, 0.65);
            else this.synthLead(t, f, 0.13, dur, m.lead);
          }
        }
      }
      this.mat++; this.tm += dc;
    }
  }
}
