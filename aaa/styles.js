// Five ways of fighting with whatever is in the hand, and with nothing in it. The heavy button plays the chosen one: alone its opener, after two quick blows its finish.
//   Smash   jumps and brings everything down, a wave of broken ground runs on
//   Storm   turns and turns, whoever stands around is hit
//   Pierce  a flip back out of reach, then a rush straight through the line
//   Riser   throws a man into the air, goes up after him and beats him down
//   Grip    takes hold, knees, and hurls him into his friends
// Held down, the button gathers strength first. arsenal.js plays the steps.
export const STYLES = [
  { id: 'smash', name: 'Smash', say: 'Leap and break the ground' },
  { id: 'storm', name: 'Storm', say: 'Spin through all of them' },
  { id: 'pierce', name: 'Pierce', say: 'Flip back, rush through' },
  { id: 'rise', name: 'Riser', say: 'Throw him up, beat him down' },
  { id: 'grip', name: 'Grip', say: 'Seize him, throw him' },
];
const PI = Math.PI;
// clip, rate, damage, half angle, reach, push. What a step can do besides:
//   from: starts this far into the clip · gap: seconds after the hit until the next step · hop: metres backwards · rush: the most it runs forward to reach somebody · leap: height · fall: part of the leap that is still to come at the hit
//   slam: breaks the ground · wave: how often it breaks again further on · line: hits along a lane this wide · up: throws into the air (m/s) · spike: beats down out of the air · drive: carries them along
//   grab, keep, hurl: takes hold, holds on, lets fly · turns: the whole body goes round · safe: cannot be hit · quiet: hits nobody · free: a bare hand or foot does it, whatever is carried
const B = (clip, rate, dmg, arc, reach, push, o = {}) => ({ clip, rate, dmg, arc, reach, push, ...o }), X = { big: 1, heavy: 1 };
const flip = (hop = 2.3) => B('flipB', 1.12, 0, 0, 0, 0, { hop, safe: 1, quiet: 1, gap: 0.03, free: 1 });
const seize = (rush = 2.6) => B('hook2', 1.15, 14, 1.2, 1.7, 0, { grab: 1, rush, gap: 0.10, free: 1 }), knee = (dmg, o = {}) => B('knee', 1.45, dmg, 1.5, 1.6, 0, { keep: 1, from: 0.10, gap: 0.10, free: 1, big: 1, ...o }), hurl = (o = {}) => B('toss', 1.2, 46, 1.5, 1.7, 0, { ...X, hurl: 1, free: 1, turns: 0, ...o });

export const MOVES = {
  blade: {
    smash: { K: [B('swH', 1.0, 104, PI, 3.0, 1.2, { ...X, leap: 1.45, rush: 3.8, slam: 1.15, wave: 3 })], E: [B('sw1', 1.35, 44, 1.6, 2.6, 0.3, { from: 0.04, gap: 0.06 }), B('swH', 1.0, 140, PI, 3.3, 1.5, { ...X, leap: 2.0, rush: 4.4, slam: 1.5, wave: 5 })] },
    storm: { K: [B('spin', 1.55, 44, PI, 2.9, 0.15, { from: 0.10, gap: 0.16 }), B('spin', 1.6, 62, PI, 3.1, 1.3, { ...X, from: 0.12, ring: 1 })], E: [B('spin', 1.6, 40, PI, 2.9, 0.1, { from: 0.10, gap: 0.15 }), B('sw2', 1.5, 40, PI, 2.9, 0.1, { turns: 1, gap: 0.10 }), B('spin', 1.7, 44, PI, 3.0, 0.1, { from: 0.10, gap: 0.14 }), B('spin', 1.35, 84, PI, 3.4, 1.6, { ...X, ring: 1, leap: 0.5 })] },
    pierce: { K: [flip(), B('dash', 1.25, 98, 0.7, 3.2, 0.9, { ...X, rush: 7.0, line: 1.0 })], E: [B('thrust', 2.0, 26, 0.7, 3.0, 0.1, { from: 0.26, gap: 0.05 }), B('thrust', 2.1, 26, 0.7, 3.0, 0.1, { from: 0.28, gap: 0.05 }), B('thrust', 2.1, 26, 0.7, 3.0, 0.1, { from: 0.28, gap: 0.05 }), B('thrust', 2.2, 30, 0.7, 3.0, 0.1, { from: 0.28, gap: 0.05 }), B('lunge', 1.5, 86, 0.6, 3.8, 1.8, { ...X, from: 0.35, rush: 5, line: 1.1 })] },
    rise: { K: [B('sw1', 1.1, 42, 1.3, 2.7, 0.1, { big: 1, up: 6.4, gap: 0.12 }), B('swH', 1.15, 86, 1.6, 3.0, 0.2, { ...X, leap: 1.7, fall: 0.45, spike: 1, slam: 0.9 })], E: [B('sw1', 1.15, 36, 1.4, 2.8, 0.1, { big: 1, up: 6.8, gap: 0.10 }), B('back', 2.1, 30, 1.8, 3.0, 0, { from: 0.45, up: 4.2, leap: 1.1, fall: 0.6, gap: 0.08 }), B('spin', 1.7, 32, PI, 3.0, 0, { from: 0.10, up: 4.4, leap: 1.2, fall: 0.6, gap: 0.08 }), B('swH', 1.3, 96, 1.8, 3.2, 0.2, { ...X, leap: 1.9, fall: 0.45, spike: 1, slam: 1.2 })] },
    grip: { K: [seize(), knee(36), B('sw2', 1.15, 70, 1.6, 2.7, 1.4, { ...X, hurl: 1 })], E: [seize(3.2), knee(30), knee(34), hurl()] },
  },
  stick: {
    smash: { K: [B('over', 1.15, 92, PI, 3.1, 1.2, { ...X, leap: 1.5, rush: 3.8, slam: 1.05, wave: 3 })], E: [B('cutR', 1.6, 36, 1.5, 2.8, 0.2, { from: 0.12, gap: 0.06 }), B('over', 1.05, 128, PI, 3.3, 1.5, { ...X, leap: 2.0, rush: 4.4, slam: 1.45, wave: 5 })] },
    storm: { K: [B('back', 2.0, 36, PI, 3.1, 0.15, { from: 0.40, turns: 1, gap: 0.10 }), B('spin', 1.5, 58, PI, 3.2, 1.3, { ...X, from: 0.10, ring: 1 })], E: [B('cutR', 1.8, 34, PI, 3.1, 0.1, { from: 0.12, turns: 1, gap: 0.08 }), B('back', 2.1, 34, PI, 3.1, 0.1, { from: 0.42, turns: -1, gap: 0.08 }), B('spin', 1.7, 38, PI, 3.1, 0.1, { from: 0.10, gap: 0.12 }), B('whirl', 1.15, 78, PI, 2.4, 1.8, { ...X, ring: 1, free: 1 })] },
    pierce: { K: [flip(), B('lunge', 1.5, 88, 0.6, 4.2, 1.4, { ...X, from: 0.30, rush: 6.6, line: 0.9 })], E: [B('thrust', 2.0, 24, 0.6, 3.4, 0.1, { from: 0.26, gap: 0.05 }), B('thrust', 2.1, 24, 0.6, 3.4, 0.1, { from: 0.28, gap: 0.05 }), B('thrust', 2.1, 24, 0.6, 3.4, 0.1, { from: 0.28, gap: 0.05 }), B('thrust', 2.2, 26, 0.6, 3.4, 0.1, { from: 0.28, gap: 0.05 }), B('lunge', 1.45, 80, 0.6, 4.6, 2.2, { ...X, from: 0.35, rush: 4.5, line: 1.0 })] },
    rise: { K: [B('back', 1.9, 38, 1.4, 2.9, 0.1, { big: 1, from: 0.40, up: 6.4, gap: 0.12 }), B('over', 1.35, 82, 1.6, 3.1, 0.2, { ...X, from: 0.10, leap: 1.7, fall: 0.45, spike: 1, slam: 0.85 })], E: [B('cutR', 1.6, 34, 1.5, 2.9, 0.1, { big: 1, from: 0.12, up: 6.8, gap: 0.10 }), B('spin', 1.7, 30, PI, 3.1, 0, { from: 0.10, up: 4.4, leap: 1.1, fall: 0.6, gap: 0.08 }), B('jumpK', 1.15, 34, 1.4, 2.6, 0, { up: 4.2, gap: 0.08, free: 1, lift: 0.5 }), B('over', 1.4, 92, 1.8, 3.3, 0.2, { ...X, from: 0.10, leap: 1.9, fall: 0.45, spike: 1, slam: 1.15 })] },
    grip: { K: [seize(), knee(34), B('back', 1.9, 62, 1.6, 2.9, 1.5, { ...X, from: 0.40, hurl: 1 })], E: [seize(3.2), knee(28), knee(32), hurl()] },
  },
  shield: {
    smash: { K: [B('chop', 1.0, 88, PI, 2.8, 1.3, { ...X, leap: 1.45, rush: 3.6, slam: 1.1, wave: 3 })], E: [B('bash2', 1.3, 36, 1.4, 2.3, 0.3, { gap: 0.06, blunt: 1 }), B('chop', 0.95, 122, PI, 3.0, 1.5, { ...X, leap: 2.0, rush: 4.4, slam: 1.45, wave: 5 })] },
    storm: { K: [B('bash2', 1.3, 38, PI, 2.5, 0.2, { turns: 1, gap: 0.10, blunt: 1 }), B('spin', 1.5, 56, PI, 2.7, 1.3, { ...X, from: 0.10, ring: 1 })], E: [B('sw1', 1.5, 34, PI, 2.5, 0.1, { turns: -1, gap: 0.08 }), B('bash2', 1.4, 36, PI, 2.5, 0.1, { turns: 1, gap: 0.08, blunt: 1 }), B('spin', 1.7, 38, PI, 2.6, 0.1, { from: 0.10, gap: 0.12 }), B('whirl', 1.15, 78, PI, 2.4, 1.8, { ...X, ring: 1, free: 1 })] },
    pierce: { K: [B('bash', 1.0, 74, 1.1, 2.3, 2.6, { ...X, rush: 7.5, line: 1.3, drive: 1, blunt: 1 })], E: [B('sw1', 1.6, 28, 1.2, 2.3, 0.1, { gap: 0.05 }), B('sw2', 1.6, 28, 1.2, 2.3, 0.1, { gap: 0.05 }), flip(1.6), B('bash', 0.95, 96, 1.2, 2.5, 3.2, { ...X, rush: 8.5, line: 1.4, drive: 1, blunt: 1, slam: 0.7 })] },
    rise: { K: [B('bash2', 1.15, 36, 1.3, 2.2, 0.1, { big: 1, up: 6.4, gap: 0.14, blunt: 1 }), B('chop', 1.15, 82, 1.6, 2.8, 0.2, { ...X, leap: 1.7, fall: 0.45, spike: 1, slam: 0.9 })], E: [B('bash2', 1.2, 32, 1.4, 2.3, 0.1, { big: 1, up: 6.8, gap: 0.10, blunt: 1 }), B('sw2', 1.5, 30, 1.8, 2.7, 0, { up: 4.2, leap: 1.1, fall: 0.6, gap: 0.08 }), B('jumpK', 1.15, 34, 1.4, 2.6, 0, { up: 4.2, gap: 0.08, free: 1, lift: 0.5 }), B('chop', 1.25, 92, 1.8, 3.0, 0.2, { ...X, leap: 1.9, fall: 0.45, spike: 1, slam: 1.15 })] },
    grip: { K: [seize(), knee(34), B('bash', 1.0, 64, 1.4, 2.3, 2.4, { ...X, hurl: 1, blunt: 1 })], E: [seize(3.2), knee(28), knee(32), hurl()] },
  },
  chain: {
    smash: { K: [B('swH', 1.0, 86, PI, 4.2, 1.2, { ...X, leap: 1.3, rush: 2.6, slam: 1.2, wave: 4 })], E: [B('sw1', 1.3, 34, 1.9, 3.8, 0.2, { gap: 0.06 }), B('swH', 1.0, 118, PI, 4.6, 1.5, { ...X, leap: 1.8, rush: 3.2, slam: 1.5, wave: 6 })] },
    storm: { K: [B('spin', 1.4, 36, PI, 4.1, 0.1, { from: 0.10, gap: 0.14 }), B('spin', 1.4, 54, PI, 4.3, 1.5, { ...X, from: 0.10, ring: 1 })], E: [B('spin', 1.5, 32, PI, 4.1, 0.1, { from: 0.10, gap: 0.13 }), B('back', 2.1, 32, PI, 4.1, 0.1, { from: 0.45, turns: -1, gap: 0.10 }), B('spin', 1.6, 34, PI, 4.3, 0.1, { from: 0.10, gap: 0.13 }), B('spin', 1.25, 78, PI, 4.8, 1.8, { ...X, ring: 1, leap: 0.5 })] },
    pierce: { K: [B('chop', 1.15, 76, 0.5, 8.5, 1.2, { ...X, line: 0.9, reel: 1, rush: 0.4 })], E: [B('chop', 1.35, 40, 0.5, 8.0, 0, { big: 1, pull: 1, gap: 0.22 }), flip(1.8), B('chop', 1.2, 92, 0.5, 9.0, 2.0, { ...X, line: 1.0, reel: 1, rush: 0.4 })] },
    rise: { K: [B('sw1', 1.05, 34, 1.3, 4.4, 0, { big: 1, up: 6.4, reel: 1, gap: 0.14 }), B('swH', 1.15, 80, 1.6, 4.6, 0.2, { ...X, leap: 1.3, fall: 0.45, spike: 1, slam: 1.1 })], E: [B('sw1', 1.1, 30, 1.5, 4.4, 0, { big: 1, up: 6.8, gap: 0.10 }), B('spin', 1.6, 28, PI, 4.3, 0, { from: 0.10, up: 4.4, leap: 0.9, fall: 0.6, gap: 0.08 }), B('back', 2.1, 28, 2.2, 4.3, 0, { from: 0.45, up: 4.4, leap: 0.9, fall: 0.6, gap: 0.08 }), B('swH', 1.3, 90, 2, 4.8, 0.2, { ...X, leap: 1.5, fall: 0.45, spike: 1, slam: 1.3 })] },
    grip: { K: [B('chop', 1.25, 24, 0.5, 7.5, 0, { big: 1, pull: 1, gap: 0.26 }), seize(), knee(36), hurl()], E: [B('chop', 1.35, 24, 0.5, 8.0, 0, { big: 1, pull: 1, gap: 0.24 }), seize(3.0), knee(30), knee(34), hurl({ dmg: 60 })] },
  },
  // the saw stays in both hands, the body does the rest (clip: none); a foot helps out
  saw: {
    smash: { K: [B('', 1, 128, 1.1, 2.9, 0.6, { ...X, dur: 1.05, at: 0.56, sway: 0, leap: 1.3, rush: 3.4, slam: 1.0, wave: 3 })], E: [B('', 1, 60, 1.3, 2.5, 0.1, { dur: 0.5, at: 0.20, sway: 1, gap: 0.08 }), B('', 1, 160, 1.3, 3.1, 0.8, { ...X, dur: 1.15, at: 0.62, sway: 0, leap: 1.8, rush: 4.0, slam: 1.4, wave: 5 })] },
    storm: { K: [B('', 1, 48, PI, 2.7, 0.1, { dur: 0.52, at: 0.24, sway: 1, turns: 1, gap: 0.16 }), B('', 1, 70, PI, 2.9, 1.3, { ...X, dur: 0.95, at: 0.30, sway: 1, turns: 1, ring: 1 })], E: [B('', 1, 44, PI, 2.7, 0.1, { dur: 0.46, at: 0.20, sway: 1, turns: 1, gap: 0.14 }), B('', 1, 44, PI, 2.7, 0.1, { dur: 0.44, at: 0.19, sway: 1, turns: 1, gap: 0.13 }), B('', 1, 44, PI, 2.7, 0.1, { dur: 0.42, at: 0.18, sway: 1, turns: 1, gap: 0.12 }), B('', 1, 92, PI, 3.2, 1.6, { ...X, dur: 1.05, at: 0.34, sway: 1, turns: 1, ring: 1, leap: 0.45 })] },
    pierce: { K: [B('', 1, 40, 0.8, 2.6, 0, { dur: 0.5, at: 0.34, sway: 0.15, rush: 6.5, line: 1.0, drive: 1, gap: 0.07 }), B('', 1, 40, 0.9, 2.6, 0, { dur: 0.3, at: 0.13, sway: 0.15, drive: 1, rush: 1.0, gap: 0.06 }), B('front', 1.1, 58, 1.0, 2.2, 2.2, { ...X, free: 1 })], E: [flip(1.8), B('', 1, 36, 0.8, 2.6, 0, { dur: 0.5, at: 0.34, sway: 0.15, rush: 7.5, line: 1.1, drive: 1, gap: 0.06 }), B('', 1, 36, 0.9, 2.6, 0, { dur: 0.3, at: 0.12, sway: -0.15, drive: 1, rush: 1.0, gap: 0.05 }), B('', 1, 36, 0.9, 2.6, 0, { dur: 0.3, at: 0.12, sway: 0.15, drive: 1, rush: 1.0, gap: 0.05 }), B('side', 1.15, 70, 1.0, 2.4, 2.8, { ...X, free: 1 })] },
    rise: { K: [B('front', 1.1, 30, 1.2, 2.3, 0.1, { big: 1, up: 6.4, free: 1, gap: 0.14, rush: 2.4 }), B('', 1, 104, 1.6, 2.9, 0.2, { ...X, dur: 0.95, at: 0.40, sway: 0, leap: 1.5, fall: 0.45, spike: 1, slam: 0.9 })], E: [B('front', 1.15, 26, 1.3, 2.3, 0.1, { big: 1, up: 6.8, free: 1, gap: 0.10, rush: 2.4 }), B('', 1, 36, PI, 2.9, 0, { dur: 0.45, at: 0.20, sway: 1, turns: 1, up: 4.2, leap: 1.0, fall: 0.6, gap: 0.08 }), B('', 1, 36, PI, 2.9, 0, { dur: 0.45, at: 0.20, sway: -1, turns: -1, up: 4.2, leap: 1.0, fall: 0.6, gap: 0.08 }), B('', 1, 120, 1.8, 3.1, 0.2, { ...X, dur: 1.0, at: 0.38, sway: 0, leap: 1.8, fall: 0.45, spike: 1, slam: 1.2 })] },
    grip: { K: [seize(), B('', 1, 44, 1.4, 2.0, 0, { dur: 0.3, at: 0.12, sway: 0.15, keep: 1, gap: 0.08 }), B('', 1, 44, 1.4, 2.0, 0, { dur: 0.3, at: 0.12, sway: -0.15, keep: 1, gap: 0.08 }), B('front', 1.05, 60, 1.4, 2.2, 1.6, { ...X, hurl: 1, free: 1 })], E: [seize(3.2), knee(30), B('', 1, 40, 1.4, 2.0, 0, { dur: 0.3, at: 0.12, sway: 0.15, keep: 1, gap: 0.07 }), B('', 1, 40, 1.4, 2.0, 0, { dur: 0.3, at: 0.12, sway: -0.15, keep: 1, gap: 0.07 }), B('', 1, 40, 1.4, 2.0, 0, { dur: 0.3, at: 0.12, sway: 0.15, keep: 1, gap: 0.07 }), B('side', 1.1, 70, 1.4, 2.4, 2.0, { ...X, hurl: 1, free: 1 })] },
  },
  fist: {
    smash: { K: [B('over', 1.2, 74, PI, 2.5, 1.2, { ...X, from: 0.06, leap: 1.6, rush: 3.6, slam: 1.1, wave: 3 })], E: [B('hook2', 1.3, 26, 1.3, 1.9, 0.2, { gap: 0.08, rush: 2 }), B('over', 1.1, 100, PI, 2.7, 1.5, { ...X, from: 0.06, leap: 2.1, rush: 4.2, slam: 1.45, wave: 5 })] },
    storm: { K: [B('flutter', 1.1, 32, PI, 2.3, 0.1, { gap: 0.20 }), B('whirl', 1.2, 58, PI, 2.5, 1.5, { ...X, ring: 1 })], E: [B('flutter', 1.15, 28, PI, 2.3, 0.1, { gap: 0.18 }), B('whirl', 1.35, 34, PI, 2.4, 0.1, { gap: 0.16 }), B('high', 1.1, 38, PI, 2.3, 0.1, { turns: 1, gap: 0.10 }), B('whirl', 1.15, 76, PI, 2.7, 1.9, { ...X, ring: 1 })] },
    pierce: { K: [flip(), B('fly', 1.1, 82, 0.8, 2.6, 2.4, { ...X, rush: 6.6, line: 1.0 })], E: [B('front', 1.35, 24, 0.9, 2.3, 0.1, { gap: 0.06, rush: 2.2 }), B('front', 1.4, 24, 0.9, 2.3, 0.1, { gap: 0.06 }), B('side', 1.3, 34, 0.9, 2.4, 0.3, { gap: 0.10 }), B('fly', 1.1, 84, 0.8, 2.8, 2.8, { ...X, rush: 5.5, line: 1.1 })] },
    rise: { K: [B('hook2', 1.05, 30, 1.2, 1.9, 0.1, { big: 1, up: 6.4, gap: 0.10, rush: 2.6 }), B('over', 1.5, 66, 1.6, 2.5, 0.2, { ...X, from: 0.10, leap: 1.7, fall: 0.45, spike: 1, slam: 0.85 })], E: [B('hook2', 1.1, 26, 1.3, 1.9, 0.1, { big: 1, up: 6.8, gap: 0.08, rush: 2.6 }), B('jumpK', 1.15, 28, 1.4, 2.5, 0, { up: 4.6, gap: 0.10, lift: 0.5 }), B('whirl', 1.5, 30, PI, 2.5, 0, { up: 4.6, leap: 0.9, fall: 0.6, gap: 0.10 }), B('over', 1.55, 76, 1.8, 2.7, 0.2, { ...X, from: 0.10, leap: 1.9, fall: 0.45, spike: 1, slam: 1.15 })] },
    grip: { K: [seize(), knee(30), hurl()], E: [seize(3.2), knee(26), knee(28), knee(32), hurl({ dmg: 58 })] },
  },
};
// what stands for a thing that has no blows of its own
export const FIST = { bare: 1, kind: 'fist' }, KNIFE = { bare: 1, kind: 'blade', cut: 1, len: [0.05, 0.28] }, BAT = { bare: 1, kind: 'stick', side: 1, len: [0.1, 0.78] };
export const kindOf = (w) => w.kind || (w.saw ? 'saw' : w.chain ? 'chain' : w.shield ? 'shield' : w.side ? 'stick' : 'blade');
