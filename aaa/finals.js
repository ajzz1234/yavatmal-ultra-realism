// The last blow, in more than one way. Every scene is a short film: who strikes with what comes from the weapon, the cuts, holds and falls from here (arsenal.js runs it and also holds
// the signature scene of each weapon, here called 'own'). K: the tools of the scene, f: its state (f.D: how far the two stand apart, behind him when negative).
const PI = Math.PI;
const HAND = {
  talwar: { a: 'sw1', b: 'sw2', c: 'sw3', round: 'spin', down: 'swH', up: 'sw1', dash: 'dash', edge: 1 },
  lathi: { a: 'cutR', b: 'back', c: 'cutR', round: 'spin', down: 'over', up: 'back', dash: 'lunge' },
  shield: { a: 'sw1', b: 'bash2', c: 'sw2', round: 'spin', down: 'chop', up: 'bash2', dash: 'bash' },
  chain: { a: 'sw2', b: 'sw1', c: 'back', round: 'spin', down: 'swH', up: 'sw1', dash: 'dash' },
  fist: { a: 'high', b: 'hook2', c: 'side', round: 'whirl', down: 'over', up: 'hook2', dash: 'fly' },
};
const hand = (f) => HAND[f.kind] || HAND.fist;
// which ones a weapon can play, and which one belongs to which way of fighting
export const LIST = { talwar: ['own', 'breath', 'juggle', 'storm', 'grip'], lathi: ['own', 'breath', 'juggle', 'storm', 'grip'], shield: ['own', 'juggle', 'storm', 'grip', 'breath'], chain: ['own', 'juggle', 'storm', 'grip', 'sky'], saw: ['own', 'grip', 'storm', 'sky', 'juggle'], gun: ['own', 'flip', 'grip', 'juggle', 'storm'], fist: ['own', 'sky', 'juggle', 'storm', 'grip', 'breath'] };
export const LIKES = { smash: ['sky', 'own'], storm: ['storm'], pierce: ['breath', 'flip'], rise: ['juggle'], grip: ['grip'] };

export const SCENES = {
  // up against the sky, and down with everything
  *sky(K) {
    const { f, n, me, he, hitOf, blow, down, leap, shot, hold, hitFx } = K, H = hand(f); f.raw = true;
    shot({ a: 0.95, d: 2.3, h: 0.85, l: 1.2, f: 36, roll: 0.05, spin: 0.4 }); hold(1); yield blow(H.a, 0.2, 1.05); hitFx(1.3, 1.2, H.edge, 0, 1, 0.3); hold(0.03); yield 0.18; hold(0.9); he('kneel', 0.2, 1, 0.95); f.back = 1.2; yield 0.12;
    me(H.down, 0.02, hitOf(H.down) / 0.74 * 0.98); leap(1.7, 0.74); K.play('swing', { gain: 1, rate: 0.45 }); shot({ a: 2.15, d: 3.8, h: 0.35, l: 1.15, f: 50, spin: 0.16, push: 0.2, roll: 0.07, to: 0.3, air: 0.8 }); yield 0.26; hold(0.13, 1); K.roam.fx('cri', { gain: 0.9, rate: 0.75 }); f.glow = true; yield 0.9; hold(1.5); f.back = 0; while (f.up) yield 0.01;
    hitFx(0.9, 2.6, H.edge, 0, 1, 0.5); shot({ a: 1.3, d: 3.2, h: 0.5, l: 0.85, f: 36, spin: 0.3, push: 0.06 }); yield* K.still(); K.ground(1.3); hold(0.3); yield 0.16; hold(0.03); yield 0.7; f.glow = false; hold(0.55); down('fallF', 1, 0.5); f.rest = 2.4; void n; yield 0.85;
  },
  // stillness; one step past him; nobody moves; then he falls
  *breath(K) {
    const { f, n, me, he, hitOf, down, shot, hold, hitFx, fx, j } = K, H = hand(f), W = f.kind === 'fist' ? 'fly' : H.dash, [ux, uz] = K.F(); f.raw = true; f.D = 2.7; f.nth = f.a + PI;
    me('stand', 0.2, 0.6); he('stand', 0.7, 0.6); shot({ a: 1.5, d: 4.3, h: 0.75, l: 1.05, f: 36, spin: 0.05, push: 0.35 }); hold(0.7, 0.4); for (let i = 0; i < 6; i++) { fx.cloud(j.x + (K.rnd() - 0.5) * 3, 0.15, j.z + (K.rnd() - 0.5) * 3, uz * 1.6, 0.1, -ux * 1.6, 0.35, 1.6, [0.30, 0.25, 0.19], 0.22); yield 0.10; }
    shot({ a: 2.75, d: 1.7, h: 1.45, l: 1.42, f: 30, spin: 0.05, push: 0.25, to: 1 }); K.play('hit_metal', { gain: 0.25, rate: 2.1 }); hold(0.4, 1); yield 0.6;
    shot({ a: 1.55, d: 4.0, h: 0.9, l: 1.05, f: 42, spin: 0 }); hold(1.1, 0.2); me(W, Math.max(0, hitOf(W) - 0.13), 1.1); fx.cut(K.tint(), 0.5); K.play('swing', { gain: 1.3, rate: 0.8 }); fx.dash([n.x - ux * 2.6, 1.15, n.z - uz * 2.6], [n.x + ux * 2.2, 1.1, n.z + uz * 2.2], K.tint(), 0.14, 0.22); yield 0.07; f.D = -2.1; f.easy = 42; yield 0.13; f.easy = 0; K.pulse('flash', 0.8);
    // back to back
    hold(0.1, 0.7); shot({ a: 0.5, d: 2.7, h: 1.0, l: 1.2, f: 34, spin: 0.10, push: 0.1, to: -0.15 }); yield 0.35; me('stand', 0.3, 0.5); he('hurtC', 0.02, 0.12); yield 0.85;
    hold(0.9); hitFx(1.2, 2.6, H.edge, 0, 1, 0.5); if (H.edge) K.sling(n.x, 1.2, n.z, uz, 0.7, -ux, 2.4); yield 0.05; hold(0.06); yield 0.4; shot({ a: 1.0, d: 3.6, h: 0.5, l: 0.8, f: 38, spin: 0.2, to: 0.75 }); hold(0.75); down(H.edge ? 'dies' : 'fallF', 1, 0.3); yield 1.1; K.play('fall', { gain: 0.9 });
  },
  // sent up, met in the air, beaten back to earth
  *juggle(K) {
    const { f, n, me, he, hitOf, blow, leap, shot, hold, hitFx } = K, H = hand(f); f.raw = true; const keep = (u) => { if (f.lift) f.lift.u = u; };
    shot({ a: 1.15, d: 2.9, h: 0.5, l: 1.2, f: 42, spin: 0.25, best: [-1.15, 1.6, -1.6] }); yield blow(H.up, 0.24, 1); hitFx(1.2, 1.5, H.edge, 0, -1, 0.9); hold(0.04); yield 0.16; hold(1); he('flung', 0.05, 0.22); f.lift = { h: 2.1, t: 1.3, u: 0 }; K.dust(1.0); yield 0.18;
    leap(1.75, 1.15); me(H.a, Math.max(0, hitOf(H.a) - 0.24), 1); shot({ a: 1.9, d: 4.1, h: 0.4, l: 1.0, f: 48, spin: 0.35, roll: 0.06, airN: 0.85 }); yield 0.24; hitFx(1.1, 1.5, H.edge, 0, 1, 0.4); hold(0.05, 1); yield 0.2; hold(1); keep(0.42); f.up && (f.up.u = Math.min(f.up.u, 0.38));
    me(H.c, Math.max(0, hitOf(H.c) - 0.2), 1.1); shot({ a: -1.5, d: 3.6, h: 0.5, l: 1.0, f: 46, spin: -0.3, roll: -0.07, airN: 0.85, best: [1.1, 2.3] }); yield 0.19; hitFx(1.1, 1.7, H.edge, 0, -1, 0.2); hold(0.05); yield 0.2; keep(0.45); f.up && (f.up.u = Math.min(f.up.u, 0.42)); f.glow = true;
    me(H.down, Math.max(0, hitOf(H.down) - 0.30), 0.9); shot({ a: 2.3, d: 4.0, h: 0.3, l: 1.0, f: 52, spin: 0.15, push: 0.15, airN: 0.8 }); hold(0.3, 1); K.roam.fx('cri', { gain: 0.9, rate: 0.8 }); yield 0.75; hold(1.2); while (f.me.t < hitOf(H.down)) yield 0.01; hitFx(1.0, 2.4, H.edge, 0, 1, 0.1); if (f.lift) f.lift.pull = true; if (f.up) f.up.t *= 0.5; while (f.lift) yield 0.01;
    shot({ a: 1.3, d: 3.5, h: 0.5, l: 0.55, f: 38, spin: 0.3 }); yield* K.still(); K.ground(1.4); f.down = 'flung'; f.he.t = Math.max(f.he.t, 0.45); f.he.rate = 1; hold(0.3); yield 0.16; hold(0.03); yield 0.65; f.glow = false; f.rest = 1.6; hold(0.7); void n; yield 0.7;
  },
  // from every side at once: he never gets to turn round
  *storm(K) {
    const { f, n, me, he, hitOf, blow, down, shot, hold, hitFx, fx, j } = K, H = hand(f), L = [H.a, H.b, H.c, H.a, H.b], a0 = f.a, m = K.B_ ? 5 : 4; f.raw = true; f.nth = a0 + PI; f.soft = 1;
    for (let i = 0; i < m; i++) {
      const x0 = j.x, z0 = j.z; f.a = a0 + [0, PI * 0.5, PI, -PI * 0.5, PI * 0.25][i]; const ux = Math.sin(f.a), uz = Math.cos(f.a); j.x = n.x - ux * (f.D + 0.35); j.z = n.z - uz * (f.D + 0.35); if (i) fx.dash([x0, 1.1, z0], [j.x, 1.1, j.z], K.tint(), 0.10, 0.2);
      const k = L[i]; shot([{ a: 1.15, d: 2.6, h: 0.8, l: 1.2, f: 38, roll: 0.05 }, { a: 0.9, d: 2.5, h: 1.6, l: 1.1, f: 38, roll: -0.06 }, { a: 1.9, d: 2.7, h: 0.7, l: 1.2, f: 40, roll: 0.06 }, { a: -1.1, d: 2.5, h: 1.0, l: 1.2, f: 38, roll: -0.05 }, { a: 1.3, d: 2.8, h: 0.5, l: 1.15, f: 42, roll: 0.04 }][i]); f.cam.spin = 0.5; hold(1.15); yield blow(k, 0.15, 1.2); hitFx([1.35, 1.1, 1.4, 1.0, 1.3][i], 1 + i * 0.2, H.edge, 0, i % 2 ? -1 : 1, 0.3); he(i % 2 ? 'hurtH' : 'hurtC', 0.04, 1); hold(0.04); yield 0.12 + i * 0.015; hold(1); yield 0.04;
    }
    f.a = a0; j.x = n.x - Math.sin(a0) * 1.9; j.z = n.z - Math.cos(a0) * 1.9; he('hurtC', 0.05, 0.1); f.glow = true; me(H.round, 0.02, 0.75); shot({ a: 2.3, d: 3.4, h: 0.5, l: 1.2, f: 44, spin: 0.4, push: 0.2 }); hold(0.35, 1); K.play('swing', { gain: 1.1, rate: 0.4 }); yield 0.7; hold(1.2); while (f.me.t < hitOf(H.round)) yield 0.01;
    hitFx(1.2, 2.6, H.edge, 5.5, 1, 0.5); K.dust(1.5); yield* K.still(); down('flung'); shot({ a: 1.25, d: 3.9, h: 0.55, l: 0.9, f: 40, spin: 0.3, to: 0.7 }); hold(0.05); yield 0.6; f.glow = false; hold(0.9); yield 0.35; K.ground(0.9); yield 0.6;
  },
  // seized; the knee, again and again; over the shoulder; and one more on the ground
  *grip(K) {
    const { f, n, me, he, hitOf, blow, shot, hold, hitFx, j } = K, H = hand(f); f.raw = true; f.D = 0.72; f.nth = f.a + PI;
    shot({ a: 1.2, d: 2.2, h: 1.25, l: 1.3, f: 36, spin: 0.25 }); hold(1); yield blow('hook2', 0.2, 1); hitFx(1.5, 0.6, false); f.D = 0.56; he('hurtC', 0.02, 0.1); hold(0.25, 1); shot({ a: 0.9, d: 1.35, h: 1.5, l: 1.5, f: 30, spin: 0.15, push: 0.1 }); K.roam.fx('grunt', { gain: 1, rate: 0.7 }); yield 0.55;
    for (let i = 0; i < (K.B_ ? 3 : 2); i++) { shot([{ a: 1.35, d: 2.2, h: 0.75, l: 1.1, f: 36, roll: 0.05 }, { a: -1.2, d: 2.1, h: 1.1, l: 1.1, f: 36, roll: -0.06 }, { a: 1.7, d: 2.3, h: 0.6, l: 1.15, f: 38, roll: 0.05 }][i]); hold(1.1); yield blow('knee', 0.17, 1.25); hitFx(1.05, 1.1 + i * 0.3, false, 0, i % 2 ? -1 : 1, 0.5); he('hurtC', 0.04, 1); hold(0.05); yield 0.16 + i * 0.05; he('hurtC', 0.1, 0.2); hold(1); yield 0.05; }
    // over the shoulder
    me('toss', 0.02, 0.85); shot({ a: 1.5, d: 3.6, h: 0.6, l: 1.05, f: 46, spin: 0.3, roll: 0.05 }); hold(0.8); yield 0.22; he('flung', 0.0, 0.42); f.arc = { u: 0, t: 0.62, from: 0.56, to: -1.9, h: 1.25 }; K.play('swing', { gain: 1.1, rate: 0.55 }); yield 0.2; hold(0.16, 1); yield 0.6; hold(1.15); while (f.arc) yield 0.01;
    hitFx(0.3, 1.6, false, 0, 1, 0.5); K.ground(1.15); f.a += PI; f.D = 1.9; f.nth = f.a; f.he.t = Math.max(f.he.t, 0.45); f.he.rate = 1; f.down = 'flung'; f.hold = true; j.x = n.x - Math.sin(f.a) * 1.9; j.z = n.z - Math.cos(f.a) * 1.9; yield* K.still(0.06); hold(0.5); yield 0.3;
    // and the last one
    f.D = 1.05; me(H.down, 0.05, 0.9); f.up = { h: 0.55, t: (hitOf(H.down) - 0.05) / 0.9, u: 0 }; f.glow = true; shot({ a: 2.2, d: 3.1, h: 0.4, l: 1.0, f: 42, spin: 0.2, to: 0.35 }); hold(0.45, 1); yield 0.65; hold(1.1); while (f.me.t < hitOf(H.down)) yield 0.01; hitFx(0.35, 2.4, H.edge, 0, 1, 0.9); shot({ a: 1.2, d: 3.0, h: 0.55, l: 0.5, f: 38, spin: 0.3 }); yield* K.still(); K.ground(1.0); hold(0.03); yield 0.6; f.glow = false; hold(0.7); f.D = 1.6; yield 0.6;
  },
  // a kick, a flip away from him, and the shots before the feet are down again
  *flip(K) {
    const { f, n, me, he, blow, down, shot, hold, hitFx } = K; f.raw = true; f.D = 0.95;
    shot({ a: 1.1, d: 2.5, h: 0.7, l: 1.15, f: 38, spin: 0.3, roll: 0.05 }); hold(1); yield blow('front', 0.18, 1.05); hitFx(1.15, 1.1, false, 0, 1, 0.3); he('hurtC', 0.02, 0.35); hold(0.04); yield 0.2;
    f.D = 3.0; f.easy = 3.2; me('flipB', 0.02, 0.95); shot({ a: 1.6, d: 4.4, h: 0.55, l: 1.15, f: 46, spin: 0.25, to: 0.3 }); hold(0.9); K.play('swing', { gain: 1, rate: 0.6 }); yield 0.24; hold(0.25, 1); yield 0.75; hold(1); while (f.me.t < 0.72) yield 0.01; f.easy = 0; f.aim = true; me('stand', 0.2, 1);
    shot({ a: 0.45, d: 2.9, h: 1.3, l: 1.2, f: 34, spin: 0.2, to: 0.65 }); yield 0.05; K.bang(1.3); he('hurtH', 0.04, 1); hold(0.05); yield 0.3; hold(1); yield 0.12; shot({ a: 2.3, d: 3.2, h: 1.35, l: 1.25, f: 36, spin: 0.15, to: 0.3 }); K.bang(1.1); he('hurtC', 0.04, 1); hold(0.05); yield 0.3; hold(0.25, 1); yield 0.5;
    shot({ a: 1.35, d: 3.6, h: 0.8, l: 1.1, f: 38, spin: 0.3 }); hold(1); K.bang(1.45); yield* K.still(0.06); hold(0.03); yield 0.6; hold(0.8); n.slide = { x: K.F()[0], z: K.F()[1], v: 3 }; down('flung', 1); yield 0.9;
  },
};
