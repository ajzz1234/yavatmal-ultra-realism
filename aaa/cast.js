// Who is on stage: turns the game's own people (hero, police, soldiers, strongmen, players, passers-by, riders, bodies thrown by a car)
// into the characters of people3d.js, and puts in their hands what they carry.
import { THREE, asset, bin, json, unpackMesh, lit, grounded } from './core.js';
import { attribute, float, vec4, normalWorld } from 'three/tsl';
import { createPeople } from './people3d.js';
import { RIDER, BIKE } from './bikes.js';

// the game asks this class for bodies and textures; the new characters bring their own, so nothing of the old ones is downloaded
let stage = null;
export class Acteurs { constructor() { this.pret = false; this.scan = true; this.looks = { jet: 1, jetfeu: 1 }; } async charger() { if (!this.pret) { if (stage) await stage.people.ready; this.pret = true; } } animer() {} monter() {} draw() {} }

const HELD = { bat: 4, lathi: 14, pistol: 16, rifle: 14, rpg: 2, knife: 2, phone: 24, jetpack: 2, shotgun: 6, katta: 10, rocket: 6, talwar: 14, chain: 6, baton: 4 };
export async function loadGear() {
  const [b, m] = await Promise.all([bin(asset('models/weapons.bin')), json(asset('models/weapons.json'))]), mat = new THREE.MeshStandardNodeMaterial(), c = attribute('tcol', 'vec4'); mat.colorNode = vec4(c.rgb.mul(c.rgb).mul(c.r.sub(c.b).smoothstep(0.3, 0.6).mul(-0.55).add(1)), 1);      /* (brass: worn, or the sun makes a lamp of it) */ mat.roughnessNode = c.a; mat.metalnessNode = attribute('layer', 'float').div(100); grounded(lit(mat, null, normalWorld));
  const glow = new THREE.MeshStandardNodeMaterial(); glow.colorNode = mat.colorNode; glow.roughnessNode = c.a; glow.metalnessNode = float(0); glow.emissiveNode = c.rgb.mul(c.rgb).mul(c.b.greaterThan(0.8).select(float(0.9), float(0))); lit(glow, null, normalWorld);
  return { names: Object.keys(m.meshes), geo: (n) => unpackMesh(b, m.meshes[n]), mat, glow };
}

export function createOriginalActorRenderer(scene, camera, world = () => null) {
  const people = createPeople(scene), held = {}, M = new THREE.Matrix4(), T = new THREE.Matrix4(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), Qn = new THREE.Quaternion(), V = new THREE.Vector3(), byKey = new Map(), hero = { hero: 1 }; let time = 0, dt = 0.016, roam = null, eye = null, arms = null;
  loadGear().then((G) => { for (const [n, max] of Object.entries(HELD)) { const im = new THREE.InstancedMesh(G.geo(n), n === 'phone' ? G.glow : G.mat, max); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.visible = false; scene.add(im); held[n] = im; } }).catch((e) => console.warn('gear', e));
  const put = (n, m) => { const im = held[n]; if (im && im.count < HELD[n]) im.setMatrixAt(im.count++, m); };
  // how a thing sits in the hand: a turn about x (tilt) and a shift
  const GRIP = { bat: [0.5, 0, 0, 0], lathi: [0.45, 0, 0, 0], knife: [0.35, 0, 0, 0], talwar: [0.55, 0, 0, 0], chain: [0, 0, 0, 0], baton: [0.5, 0, 0, 0], pistol: [0, 0, 0, 0], rifle: [0, 0, 0, 0], shotgun: [0, 0, 0, 0], katta: [0, 0, 0, 0], rpg: [0, 0, 0, 0], phone: [0, 0, 0, 0] };
  function carry(key, n, tilt = null) { if (!people.socket(key, 'R', M)) return; const g = GRIP[n]; if (n === 'phone') T.set(0, 0, 1, 0.012, 1, 0, 0, 0, 0, 1, 0, 0.045, 0, 0, 0, 1); else T.compose(V.set(g[1], g[2], g[3]), Qn.setFromEuler(E.set(tilt ?? g[0], 0, 0)), one); put(n, M.multiply(T)); }
  const key = (k) => { let o = byKey.get(k); if (!o) { if (byKey.size > 400) for (const [q, v] of byKey) if (time - v.seen > 20) byKey.delete(q); byKey.set(k, (o = {})); } o.seen = time; return o; };

  function resetFrame(d) { dt = clampDt(d); time += dt; for (const im of Object.values(held)) im.count = 0; people.begin(dt, camera); if (arms) arms.begin(); }
  const clampDt = (d) => Math.min(0.05, Math.max(0.001, d || 0.016));
  function commit() { if (arms) arms.draw(); people.commit(); for (const im of Object.values(held)) { im.visible = im.count > 0; if (im.count) im.instanceMatrix.needsUpdate = true; } }

  // the height of the ground under a foot of the hero: kerb, stairs, roof
  const ground = (x, z) => { const y = roam.obst.haut(x, z, 0.05, (roam.j.y || 0) + 0.42), p = roam.gun.proche(x, z, roam.indice); return y + (Math.abs(p.d) < 10.92 ? roam.world.sol(p.s, p.d) : 0); };
  // feet of the hero that came down since the last question: how fast the hero goes, or 0
  let trod = 0; const step = () => { const s = people.state.get(hero), n = s ? s.steps : 0, r = n > trod && trod > 0; trod = n; return r ? Math.max(0.6, s.v) : 0; }, stepping = () => !!(people.motion && people.state.get(hero));
  // getting on and off: the hero swings over from where they stood instead of being in the saddle at once; the same for the seat of a car
  const last = { m: '', x: 0, y: 0, z: 0, th: 0 }, go = { t: 9, x: 0, y: 0, z: 0, th: 0, dur: 0.55, car: false }, wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), seat = (v) => [v.x + Math.cos(v.th) * -0.36, (v.hy || 0) + 0.05, v.z + Math.sin(v.th) * 0.36, v.th];
  function over(o, hurt) {
    const m = roam.mode; if (last.m && m !== last.m && m !== 'tank' && last.m !== 'tank' && !hurt) { const d = Math.hypot(last.x - o.x, last.z - o.z); if (d < 5 && d > 0.05) Object.assign(go, { t: 0, x: last.x - o.x, y: last.y - o.y, z: last.z - o.z, th: wrap(last.th - o.th), dur: 0.42 + Math.min(0.2, d * 0.07) }); }
    Object.assign(last, { m, x: o.x, y: o.y, z: o.z, th: o.th }); if (go.t < go.dur) { go.t += dt; const u = Math.min(1, go.t / go.dur), e = 1 - u * u * (3 - 2 * u); o.x += go.x * e; o.y += go.y * e + Math.sin(Math.PI * u) * 0.2; o.z += go.z * e; o.th += go.th * e; o.noik = true; o.path = null; }
  }
  // at the wheel of a closed car: both hands on it, seen through the panes
  // the hero in uniform: another look, as soon as it has arrived
  const worn = () => { const s = roam && roam.suit; return s && people.looks[s] && people.looks[s].ok ? s : 'heros'; };
  function board() { if (!roam || !people.man || roam.mode !== 'auto' || (roam.auto.look && roam.auto.look.open)) return; const D = roam.mounts && roam.mounts.doorOf && roam.mounts.doorOf(roam.auto), v = roam.auto, [x, y, z, th] = seat(v), o = { key: hero, look: worn(), seed: 0.31, x, y, z, th, always: true, tint: (worn() === 'heros' && roam && roam.shirt) || null, scale: 1, t: 0, mode: 'assis' };
    if (D && roam.board) { const r = roam.board.wheelman(D, v.braquage || 0, v.gas ? 1 : 0); Object.assign(o, { mode: 'moto', ride: r, lean: r.lean, scale: 0.95, y: (v.hy || 0) + (v.fy ?? 0.02), noik: true, speed: 0 }); if (last.m === 'auto') { Object.assign(last, { x, y: o.y, z, th }); people.person(o); return; } } over(o, false); if (D || go.t < go.dur) people.person(o); }
  // whoever sits there before the hero does: the same person that is about to be pulled out
  function atWheel(p, v, D) { const [x, , z, th] = seat(v), r = roam.board.wheelman(D, v.braquage || 0, 0); people.person({ key: p, look: p.look, seed: p.tirage, x, y: (v.hy || 0) + (v.fy ?? 0.02), z, th, scale: 0.95, mode: 'moto', ride: r, lean: r.lean, noik: true, speed: 0 }); }
  // what the street scenes add (street.js, paan.js): things in the hand, a mouth that chews, umbrellas in the rain
  const more = { put: null, rain: false }, CHEW = [0, 0, 0]; const jaw = (t, s = 0) => Math.max(0, Math.sin(t * 8.4 + s * 40)) * (0.45 + 0.55 * Math.max(0, Math.sin(t * 0.83 + s * 9)));
  const chews = (seed, look) => /^(civil[0246]|dada)$/.test(look) && (seed ?? 0.5) * 61.7 % 1 < 0.24, faceOf = (a, seed, look) => { if (a && a.face3) return a.face3; if (!chews(seed, look)) return null; CHEW[0] = jaw(time, seed); CHEW[1] = seed > 0.5 ? 0.8 : -0.8; CHEW[2] = 0.75; return CHEW; };
  // list: [thing, hand, tilt about the thumb-less axis, shift x y z]. In the hand's own axes z leaves the fist forwards and y runs along the thumb
  function hold(k, list) { if (!more.put) return; for (const [n, q, tilt = 0, x = 0, y = 0, z = 0] of list) { if (!people.socket(k, q, M)) return; T.compose(V.set(x, y, z), Qn.setFromEuler(E.set(tilt, 0, 0)), one); more.put(n, M.multiply(T)); } }
  const BROLLY = { R: [-0.17, 1.22, 0.25, 1, 0.55, 0.1, 0.8, 0, 1, 0.12] }, HELDUP = [['umbrella', 'R', 0]], sheltered = (seed, look) => more.rain && /^civil/.test(look) && (seed ?? 0.5) * 37.3 % 1 < 0.5;
  // somebody of a street scene: e.pose says what they do. The same object stays their key when the game takes them over
  function extra(e) {
    const a = e.pose, rain = !a.clip && !a.hands && !a.phone && sheltered(e.tirage, e.look), o = { key: e, look: e.look, seed: e.tirage, x: e.x, y: e.y || 0, z: e.z, th: e.th, scale: 1 + (e.tirage - 0.5) * 0.06, mode: a.mode || (a.clip ? 'clip' : 'free'), clip: a.clip, at01: a.at01, t: a.t || 0, up: a.up, fight: !!a.fight, chair: !!a.chair, hands: rain ? BROLLY : a.hands, bite: a.bite || 0, nod: e.nod || 0, curl: a.curl, face3: faceOf(e, e.tirage, e.look), weapon: a.phone ? 'phone' : null, lookAt: a.look || null, lookFar: 16, noik: !!a.loose };
    if (people.person(o) < 0) return; if (a.phone) carry(e, 'phone'); if (rain) hold(e, HELDUP); if (a.has) hold(e, a.has);
  }
  // the people of the game itself: a.anim says what they are doing
  function drawActor(a, ctx) {
    if (!people.man) return; if (ctx) roam = ctx; const isHero = /^(heros|jet|jetfeu)$/.test(a.look), look = isHero ? worn() : a.look, k = isHero ? hero : a, n = a.anim || {}, st = k.st || (k.st = { fire: 0, cool: 0 }), w = roam && roam.weapons; let mode = n.mode || 'repos', weapon = null, aiming = false, up = 0, kick = 0, pitch = 0, climb = false;
    if (mode === 'repos' || mode === 'marche' || mode === 'course') mode = 'free'; st.fire = Math.max(0, st.fire - dt);
    const o = { key: k, look, seed: isHero ? 0.31 : a.tirage, x: a.x, y: (a.y || 0) + (a.sport ? 0 : a.alt || 0), z: a.z, th: a.th, roll: a.penche || 0, t: n.t || 0, side: n.bras, variant: n.var, scale: isHero ? 1 : 1 + ((a.tirage ?? 0.5) - 0.5) * 0.06, always: isHero, tint: isHero ? (worn() === 'heros' && roam && roam.shirt) || null : undefined, jet: a.look !== 'heros' && isHero, vy: a.vy, chair: !!(a.spot && a.spot.sit) };
    if (isHero && roam) {
      climb = (roam.climber && roam.climber.state()) || false; const act = w ? w.active : 'fist', j = roam.j; if (roam.mode === 'pied') { weapon = act === 'gun' || act === 'knife' || act === 'rpg' ? act : roam.bat ? 'bat' : null; if (n.mode === 'bat') weapon = 'bat'; }
      if (n.mode === 'gun' || n.mode === 'rpg') { mode = 'free'; st.fire = 1.3; kick = Math.max(0, 1 - (n.t || 0) * 2.4); weapon = n.mode; const tr = roam.gun && roam.gun.traits; if (tr && tr.length) { const q = tr[tr.length - 1]; st.pitch = Math.atan2(q.y1 - q.y0, Math.hypot(q.x1 - q.x0, q.z1 - q.z0)) || 0; } } if (roam.pointing && act === 'gun') { st.fire = 0.4; st.pitch = 0; } pitch = Math.max(-0.7, Math.min(0.7, st.pitch || 0)); aiming = st.fire > 0 || weapon === 'rpg';
      if (roam.mode === 'pied') { if (roam.gait && roam.gait.on) o.path = roam.gait.path; o.ground = ground; }
      if (roam.gait && roam.gait.roll && roam.mode === 'pied' && !n.t && !o.jet) { mode = 'roll'; o.t = roam.gait.roll.t; }
      if (climb) { mode = 'climb'; o.path = null; o.ground = undefined; o.noik = true; }
      if (n.mode === 'chute' && j.action && !roam.message) up = Math.max(0, (j.action.t - j.action.dur - 0.25) / 1.75); if (n.mode === 'releve' && j.action) up = (0.85 + j.action.t) / 1.75;
      if (roam.gait && roam.mode === 'pied' && !aiming) o.aim = roam.gait.aim;      // eyes, then shoulders, then hips go into a turn
      if (roam.cam && !aiming && !climb && !(roam.mode === 'pied' && roam.gait && roam.gait.moving)) { const y = roam.cam.yaw; o.lookAt = [a.x + Math.sin(y) * 8, o.y + 1.6 - Math.sin(roam.cam.pitch || 0) * 2.5, a.z + Math.cos(y) * 8]; o.lookFar = 20; }
      { const j = roam.j, x = j.act; o.face3 = j.face3 || null; o.nod = j.nod || 0; if (x && roam.mode === 'pied' && !climb) { o.bite = x.bite || 0; if (x.hands && (mode === 'free' || !n.t)) o.hands = x.hands; if (x.clip && mode === 'free' && !n.t && !(roam.gait && roam.gait.moving) && !o.jet) { mode = 'clip'; o.clip = x.clip; o.at01 = x.at01; o.lookAt = null; o.aim = undefined; o.noik = !!x.loose; } if (x.clip || x.bite || x.hands) { weapon = null; aiming = false; } } }
      if (o.jet && mode !== 'saut' && (a.y || 0) > (roam.sup || 0) + 0.3 && !n.t) mode = 'saut'; if (mode === 'moto') { const P = roam.mounts && roam.mounts.pose(), m = roam.moto; o.ride = P || rideOf(m.skin || m.kind || 'rx'); o.y = (a.y || 0) + (m.fy || 0); o.lean = people.blind ? -0.05 : P ? P.lean : 0.08 + 0.5 * (n.allure || 0);      // (seen through one's own eyes: upright, so that bars, mirrors and hands stay in the picture)
        if (P) o.roll = (m.penche || 0) - (m.sway || 0); }
    } else {
      const j = roam && roam.j; if (j && !a.sport) { o.lookAt = [j.x, (j.y || 0) + 1.6, j.z]; o.lookFar = a.type === 'civil' ? 4 : 12; }
      if (a.type === 'police' || a.type === 'army' || a.look === 'police' || a.look === 'army') { if (a.cool > st.cool + 0.6 && a.etat === 'poursuit') st.fire = a.look === 'army' ? 1.6 : 2.4; st.cool = a.cool || 0; aiming = st.fire > 0; kick = aiming ? Math.max(0, 1 - ((a.look === 'army' ? 1.6 : 2.4) - st.fire) * 9) : 0; if (a.look === 'army') weapon = 'rifle'; else { weapon = aiming ? 'gun' : 'lathi'; if (mode === 'poing') mode = 'bat'; } if (j) pitch = Math.atan2((j.y || 0) - (o.y || 0), Math.max(2, Math.hypot(j.x - a.x, j.z - a.z))); }
      if (a.sport && a.look === 'cricket' && (mode === 'bat' || mode === 'garde')) weapon = a.role === 'batsman' ? 'bat' : null; if (a.type === 'civil' && mode === 'free' && (a.tirage * 53 % 1) < 0.22 && !(a.etat === 'fuit')) weapon = 'phone';
      if (a.type === 'civil' || a.look === 'dada') { o.face3 = faceOf(a, a.tirage, a.look); o.nod = a.nod || 0; }
      if (a.react && a.etat === 'flane' && mode === 'free') { if (a.react.phone) weapon = 'phone'; else { weapon = null; if (a.react.clip) { mode = 'clip'; o.clip = a.react.clip; } } } else if (mode === 'free' && !weapon && a.type === 'civil' && a.etat === 'flane' && sheltered(a.tirage, a.look)) o.hands = BROLLY;
      if (a.etat === 'ko' && a.pv > -20) up = Math.max(0, (a.t - 7.1) / 1.85); if (a.etat === 'releve') up = (0.9 + a.t) / 1.85; o.fight = a.etat === 'poursuit' || a.type === 'dada';
    }
    if (mode === 'chute' || mode === 'releve') { o.up = Math.min(1, up); if (weapon !== 'rifle') weapon = null; }
    if (isHero && roam && roam.board) { const P = roam.board.pose(dt); if (P) { mode = 'board'; Object.assign(o, { x: P.x, y: P.y, z: P.z, th: P.th, roll: P.tip, scale: P.scale || 1, board: P, noik: true, path: null, lookAt: null, aim: undefined, ground: undefined, speed: 0 }); weapon = null; aiming = false; Object.assign(last, { m: roam.board.state.out ? 'pied' : roam.board.state.W.two ? 'moto' : 'auto', x: P.x, y: P.y, z: P.z, th: P.th }); go.t = 9; } else over(o, mode === 'chute' || mode === 'joints'); } else if (isHero && roam) over(o, mode === 'chute' || mode === 'joints');
    if (isHero && roam && roam.toss && roam.toss.on && roam.mode === 'pied' && mode === 'free') { weapon = null; aiming = false; if (roam.toss.pose(o, roam.board.upright)) mode = 'board'; }
    const busy = isHero && roam && roam.j.act && (roam.j.act.clip || roam.j.act.hands || roam.j.act.bite), R = arms && !busy && !a.sport && !climb && mode !== 'chute' && mode !== 'releve' && mode !== 'board' && mode !== 'roll' && mode !== 'joints' ? arms.pose(a, isHero, o) : null;      // weapons of the fights: arsenal.js
    if (R) { weapon = R.weapon; aiming = !!R.aiming; kick = R.kick || 0; if (o.blow) { mode = 'blow'; o.path = null; o.ground = undefined; o.aim = undefined; o.lookAt = null; } else if (mode === 'gun' || mode === 'blow') mode = 'free'; o.fist = !!R.saw; if (R.held) weapon = R.weapon; }
    if (a.fall && mode === 'chute') { o.fall = a.fall; o.fell = a.fell; }
    Object.assign(o, { mode, weapon, aiming, kick, pitch, climb }); if (people.person(o) < 0) return;
    if (R) { if (R.held) carry(k, R.held, R.melee ? (mode === 'blow' ? 0.06 : null) : null); arms.hang(k, R, isHero, a); }
    else if (weapon && !climb && mode !== 'moto') carry(k, weapon === 'gun' ? 'pistol' : weapon, weapon === 'bat' || weapon === 'lathi' ? (mode === 'bat' ? 0.12 : null) : null);
    if (o.jet && people.socket(k, 'back', M)) put('jetpack', M); if (o.hands === BROLLY) hold(k, HELDUP); if (isHero && roam && roam.j.act && roam.j.act.has && roam.mode === 'pied') hold(k, roam.j.act.has);
  }

  // somebody who stays where they are (life.js), and the same person when the game takes them over
  const still = (c) => { people.person({ key: c, look: c.look, seed: c.tirage, x: c.x, y: c.y, z: c.z, th: c.th, speed: 0, mode: c.sit ? 'assis' : 'free', chair: c.sit > 0, scale: 1 + (c.tirage - 0.5) * 0.06, noik: true, face3: faceOf(c, c.tirage, c.look), nod: c.nod || 0 }); }, same = (a, c) => { const s = people.state.get(c); if (s) people.state.set(a, s); };
  // passers-by of the road: e.k names each one for good
  function walker(e, x, y, z, th, speed) { const n = ((e.perso % 8) + 8) % 8, k = key('p' + e.k), ph = !speed && (e.seed * 31 % 1) < 0.4, rain = !ph && sheltered(e.seed, 'civil'); e.look3 = 'civil' + n; e.key3 = k; const row = people.person({ key: k, look: 'civil' + n, seed: e.seed, x, y, z, th, speed, scale: 1 + (e.seed - 0.5) * 0.07, weapon: ph ? 'phone' : null, lookAt: eye, lookFar: 5, face3: faceOf(e, e.seed, 'civil' + n), nod: e.nod || 0, hands: rain ? BROLLY : null }); if (row >= 0 && ph) carry(k, 'phone'); if (row >= 0 && rain) hold(k, HELDUP); }
  const RP = new Float64Array(42);
  function thrown(r, x, z, th) { for (let i = 0; i < 14; i++) { RP[i * 3] = r.P[i * 3] - r.d; RP[i * 3 + 1] = r.P[i * 3 + 1] - (r.y || 0); RP[i * 3 + 2] = r.P[i * 3 + 2] - r.s; } people.person({ key: key(r.who || 'p' + r.k), look: r.look || 'civil' + (((r.perso % 8) + 8) % 8), seed: r.seed, x, y: r.y || 0, z, th, speed: 0, mode: 'joints', P: RP, floor: r.y || 0, scale: 1 + (r.seed - 0.5) * 0.07 }); }
  // on two wheels: rider, and sometimes somebody behind
  const RIDE = { rx: { seat: 0.93, back: -0.38, hands: [0.25, 0.98, 0.11], feet: [0.17, 0.30, 0.0] }, moto: { seat: 0.92, back: -0.36, hands: [0.25, 0.95, 0.10], feet: [0.17, 0.30, 0.0] }, scoot: { seat: 0.97, back: -0.44, hands: [0.35, 1.15, 0.20], feet: [0.12, 0.31, 0.10] }, moped: { seat: 1.16, back: -0.35, hands: [0.40, 1.40, 0.33], feet: [0.17, 0.34, 0.02] } }, RX = RIDE.rx, BACK = { moto: { seat: 0.93, back: -0.72, hands: [0.13, 1.03, -0.45], feet: [0.21, 0.34, -0.44], free: true }, scoot: { seat: 0.98, back: -0.80, hands: [0.13, 1.08, -0.52], feet: [0.37, 0.30, -0.40], free: true } };
  const rideOf = (kind) => RIDER[BIKE[kind]] || RIDE[kind] || RIDE.moto, backOf = (kind) => RIDER[BIKE[kind] + '_2'] || BACK[kind] || BACK.moto;
  const RIDERS = ['civil2', 'civil7', 'civil4', 'civil6', 'civil2', 'civil3', 'civil7', 'civil4'], PILLION = ['civil3', 'civil7', 'civil4', 'civil2'];
  const riderOf = (id) => { const s = Math.abs(Math.sin(id * 12.9898) * 43758.5453) % 1; return { s, look: RIDERS[Math.floor(s * 8)], back: s * 7.7 % 1 < 0.34 ? PILLION[Math.floor(s * 97) % 4] : null }; };
  function riders(kind, id, x, y, z, th, roll) { const r = riderOf(id), o = { x, y, z, th, roll, mode: 'moto', speed: 0 }; people.person({ ...o, key: key('r' + id), look: r.look, seed: r.s, ride: rideOf(kind), lean: 0.1 }); if (r.back) people.person({ ...o, key: key('b' + id), look: r.back, seed: (r.s * 5.3) % 1, ride: backOf(kind), lean: 0.05 }); }

  // in rickshaws, on tractors and loads: the seats come with the vehicle (blender/desi.py). Who sits there depends on the vehicle's number alone, so nobody changes on the way
  const DRIVERS = ['civil2', 'civil4', 'civil6', 'civil6', 'civil2', 'civil4'], FARES = ['civil0', 'civil5', 'civil3', 'civil1', 'civil7', 'civil4', 'civil0', 'civil6', 'civil5', 'civil2'], hash = (n) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1, FIT = new Map();
  function fit(s) { let r = FIT.get(s); if (!r) FIT.set(s, (r = s.kind === 'bars' || s.kind === 'wheel' ? { seat: s.h, back: s.z, hands: s.hands, feet: s.feet } : { seat: s.h, back: 0, sit: true, hold: s.hold, hands: [0.30, s.h + 0.10, 0.16], feet: [s.feet ? s.feet[0] : 0.1, s.feet ? s.feet[1] : 0, s.feet ? s.feet[2] : 0.4] })); return r; }
  const aboard = (seats, id, full = 0.72) => seats.map((s, i) => { const h = hash(id * 7.31 + i * 3.77 + 1), drives = s.kind === 'bars' || s.kind === 'wheel'; return drives || h <= full ? { i, s, seed: h, key: 'c' + id + '.' + i, look: drives ? DRIVERS[Math.floor(h * 97) % 6] : FARES[Math.floor(h * 977) % 10] } : null; }).filter(Boolean);
  function crew(seats, id, x, y, z, th, roll = 0, { full = 0.72, all = true, driver = true, me = false, steer = 0 } = {}) {
    const c = Math.cos(th), n = Math.sin(th); for (let i = 0; i < seats.length; i++) {
      const s = seats[i], drives = s.kind === 'bars' || s.kind === 'wheel', h = hash(id * 7.31 + i * 3.77 + 1); if (drives ? !driver : !all || h > full) continue; const hero_ = me && drives, p = { key: hero_ ? hero : key('c' + id + '.' + i), look: hero_ ? worn() : drives ? DRIVERS[Math.floor(h * 97) % 6] : FARES[Math.floor(h * 977) % 10], seed: hero_ ? 0.31 : h, y, speed: 0, roll, scale: hero_ ? 1 : 1 + (h - 0.5) * 0.07, always: hero_, tint: hero_ ? null : undefined, noik: true };
      if (drives) Object.assign(p, { x: x + c * s.x, z: z - n * s.x, th: th + steer * 0.05, mode: 'moto', ride: fit(s), lean: 0.05 }); else { p.x = x + c * s.x + n * s.z; p.z = z - n * s.x + c * s.z; p.th = th + s.yaw; if (s.kind === 'floor') { p.mode = 'assis'; p.y = y + s.h; } else { p.mode = 'moto'; p.ride = fit(s); } if (hero.at) { p.lookAt = hero.at; p.lookFar = 5; } }
      if (hero_) over(p, false); people.person(p);
    }
  }

  // somebody the hero gives a lift: r.look, r.seed
  function pillion(r, v) { const p = { key: key('lift'), look: r.look, seed: r.seed, x: v.x, y: v.hy || 0, z: v.z, th: v.th, roll: v.penche || 0, mode: 'moto', speed: 0, ride: backOf(v.skin || v.kind || 'rx'), lean: 0.05 }; people.person(p); }

  // a driver is pulled out: the same person goes on as somebody of the street; those who sat with them are handed back
  function givenUp(kind, id, seats, npc) { const L = []; if (seats) { for (const p of aboard(seats, id, 0.72)) { if (p.s.kind === 'bars' || p.s.kind === 'wheel') { npc.look = p.look; npc.tirage = p.seed; same(npc, key(p.key)); } else if (p.s.kind !== 'floor') L.push({ look: p.look, seed: p.seed, key: key(p.key) }); } } else if (/^(moto|bullet|scoot)$/.test(kind)) { const r = riderOf(id); npc.look = r.look; npc.tirage = r.s; same(npc, key('r' + id)); if (r.back) L.push({ look: r.back, seed: (r.s * 5.3) % 1, key: key('b' + id) }); } return L; }

  stage = { people };
  return { people, more, chews, jaw, extra, pillion, crew, atWheel, aboard, still, same, board, step, stepping, resetFrame, commit, drawActor, walker, thrown, riders, riderOf, RIDE, givenUp, ground, hero, socket: people.socket, registerLook() {}, set eye(v) { eye = v; }, set arms(v) { arms = v; }, get arms() { return arms; } };
}
