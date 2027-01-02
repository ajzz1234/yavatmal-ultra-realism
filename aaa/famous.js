// What Yavatmal is known for, alive: Azad Maidan with the chiwda stall of the old woman, the wrestling pit beside it, the yard of the clay modeller, the cotton sellers,
// the pandal of the goddess near Sanvidhan Chowk; and the school in Civil Lines with its children, lessons, break and bell. The buildings stand in the city itself
// (blender/famous.py), the things come from blender/story.py. Children belong to no fight: they are not among the people of the game, and in the school nobody strikes or shoots.
import { THREE, U, TOUCH, lit, grounded } from './core.js';
import { buildKit } from './kit.js';
import { AK, AZ, PD, SC, SPOT, WK } from './places.js';
import { attribute, float, normalWorld, positionLocal, sin, texture, time as clock, uv, vec3, vec4 } from 'three/tsl';

const rnd = Math.random, PI = Math.PI, HALF = PI / 2, { sin: sn, cos: cs, hypot } = Math, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2)), pick = (a) => a[Math.floor(rnd() * a.length)], sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

export const LINES2 = {
  aaji: ['Slowly roasted, bala. Never fried.', 'My grandmother stood on this very spot.', 'Poha, dal, peanuts, moth beans. And patience.', 'Eat. You have grown thin in the city.', 'The masala? That stays in the tin, and in my head.'],
  aajiGive: ['Hot from the kadhai. Mind your fingers!', 'Tell me if the salt is right.', 'One more spoon for you. Hush.'],
  eat: ['Aaha! That crunch.', 'People carry this to Pune and Mumbai.', 'One packet is never enough.', 'My father ate here as a boy.', 'Too hot! …Another one, please.'],
  kids: ['Namaste, dada!', 'Is that your bike outside?', 'Dada, do a wheelie!', 'We have a drawing competition today!', 'Maths is next. Save us!', 'Dada, are you in films?'],
  teacher: ['Visitors sign the register, please.', 'Quiet now. We have a guest.', 'Class ten sits its boards this year.'],
  malla: ['The mud makes you strong, not the mirror.', 'Five hundred dands before milk. Every day.', 'Take your shoes off before the pit!', 'Come at dawn. Then we shall see.'],
  clay: ['Clay from the river bed, straw from the farm.', 'Her eyes are painted last of all.', 'Every mandal wants the biggest one.', 'Mind the wet one!'],
  cotton: ['White gold, bhau. Yavatmal lives on it.', 'Good staple this year. Feel it.', 'The rain came late, but it came.'],
  pandal: ['Our Durga Utsav, people come from three districts.', 'Nine nights without sleep!', 'Take prasad before you go.'],
  no: ['Not in the school', 'Children are here. Hands down.'],
};

export async function createFamous({ scene, camera, roam, world, actors, hearing, vfx, street, crowdSize, skids, getSolid, pack }) {
  const kit = await (pack || buildKit(scene, 'story', 'story_a')), T = street.tools, people = actors.people, D = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1); let time = 0;
  { const old = actors.more.put; actors.more.put = (n, m) => (kit.im[n] ? kit.put(n, m) : old(n, m)); }
  const play = (n, x, y, z, o = {}) => hearing.play(n, { x, y, z, ...o }), small = () => crowdSize.max <= 14, near = (x, z) => hypot(x - roam.j.x, z - roam.j.z);

  // ------------------------------------------------------------------ things that stay where they are
  const still = { school: [], azad: [], akhada: [], work: [], pandal: [] }, solids = [];
  const fix = (zone, f, n, x, y, z, yaw = 0, { pitch = 0, roll = 0, k = 1, when = null } = {}) => { const p = f.at(x, z), e = { n, x: p[0], y, z: p[1], yaw: yaw + f.a, k, when, m: new THREE.Matrix4().compose(V.set(p[0], y, p[1]), Q.setFromEuler(E.set(pitch, yaw + f.a, roll, 'YXZ')), new THREE.Vector3(k, k, k)) }; still[zone].push(e); const b = BOX[n]; if (b && !when) solids.push([b, p[0], y, p[1], yaw + f.a, k]); return e; };
  const BOX = {      // what of it is solid: [side, ahead, half width, half depth, top, base]
    desk: [[0, -0.12, 0.66, 0.46, 0.74, 0]], chair: [[0, 0, 0.23, 0.23, 0.46, 0]], almirah: [[0, 0, 0.45, 0.24, 1.95, 0]], gongstand: [[-0.62, 0, 0.1, 0.2, 2.4, 0], [0.62, 0, 0.1, 0.2, 2.4, 0]], stall: [[0, 0.27, 2.68, 0.35, 0.98, 0], [0, -1.6, 2.6, 0.08, 2.7, 0], [-2.6, -0.8, 0.06, 0.8, 2.7, 0], [2.6, -0.8, 0.06, 0.8, 2.7, 0]],
    tawa: [[0, 0, 0.6, 0.55, 0.8, 0]], trays: [[0, 0, 1.45, 0.5, 0.6, 0]], sitbench: [[0, 0, 0.95, 0.25, 0.46, 0]], hightable: [[0, 0, 0.26, 0.26, 1.05, 0]], sack: [[0, 0, 0.27, 0.22, 0.8, 0]], basket: [[0, 0, 0.24, 0.24, 0.26, 0]], chilli: [[0, 0, 0.29, 0.29, 0.17, 0]], crate: [[0, 0, 0.31, 0.21, 0.44, 0]],
    banner: [[-4.05, 0, 0.07, 0.07, 5, 0], [4.05, 0, 0.07, 0.07, 5, 0]], csign: [[-1.6, 0, 0.07, 0.07, 3, 0], [1.6, 0, 0.07, 0.07, 3, 0]], cottonheap: [[0, 0, 1.7, 1.7, 1.2, 0]], cotton: [[0, 0, 0.58, 0.45, 0.85, 0]], plinth: [[0, 0, 1.3, 0.6, 0.42, 0]], idolclay: [[0, 0.1, 0.5, 0.45, 2, 0]], lionclay: [[0, 0, 1.05, 0.3, 1.4, 0]], strawman: [[0, 0, 0.4, 0.26, 1.7, 0]],
    clayheap: [[-0.1, 0, 0.7, 0.45, 0.45, 0]], paints: [[0, 0, 0.48, 0.28, 0.8, 0]], sandpit: [[0, 0, 0.7, 0.7, 0.22, 0]], gada: [[0, 0, 0.2, 0.2, 1.5, 0]], pandal: [[0, -2.95, 4.6, 1.72, 0.62, 0], [0, -4.6, 4.7, 0.12, 5, 0], [-4.8, 4.2, 0.2, 0.25, 6, 0], [4.8, 4.2, 0.2, 0.25, 6, 0], [-4.75, 0, 0.1, 4.4, 3, 0], [4.75, 0, 0.1, 4.4, 3, 0]],
    gkadhai: [[0, 0, 3.2, 2.2, 1.45, 0], [0, 0, 2.2, 3.2, 1.45, 0]], ramp: [[0, -1.38, 1.1, 0.33, 0.26, 0], [0, -0.68, 1.1, 0.33, 0.52, 0], [0, 0.56, 1.1, 0.70, 0.78, 0]], fuse: [[0, 0, 0.34, 0.13, 1.95, 0]],
  };
  // ---- the school
  fix('school', SC, 's_gate', 43.83, 4.12, -1.5, HALF); fix('school', SC, 's_gable', -20.33, 7.95, -7.4, HALF); fix('school', SC, 's_motto', -15.28, 4.12, -9.3, HALF); fix('school', SC, 's_mural', 6.03, 0.62, 12.35, HALF); fix('school', SC, 's_black', -0.39, 1.03, 10.8, HALF); fix('school', SC, 's_class', 4.82, 2.42, 7.27, PI); fix('school', SC, 's_office', 31.57, 2.36, -21, -HALF); fix('school', SC, 's_water', 12, 0.83, 19.88, PI); fix('school', SC, 's_notice', 2.92, 1.02, -19.76, 0);
  const SEATS = []; for (const [z, n, aisle] of [[8.62, 2, 9.68], [10.76, 3, 11.86], [12.94, 4, 11.86]]) for (let i = 0; i < n; i++) { const x = 1.98 + i * 1.06; fix('school', SC, 'desk', x, 0.16, z, -HALF); for (const e of [-1, 1]) { SEATS.push({ x: x + 0.44, z: z + e * 0.33, aisle }); if (rnd() < 0.85) fix('school', SC, 'books', x - 0.14, 0.915, z + e * 0.33, -HALF + (rnd() - 0.5) * 0.4); } }
  fix('school', SC, 'chair', 0.12, 0.34, 9.0, HALF); fix('school', SC, 'globe', 0.55, 1.08, 8.6, 0.4); fix('school', SC, 'books', 0.58, 1.08, 9.25, 0.3); fix('school', SC, 'almirah', 5.5, 0.16, 13.4, -HALF); const GONG = { x: 9.6, z: 3.3 }; fix('school', SC, 'gongstand', GONG.x, 0.03, GONG.z, PI);
  // ---- Azad Maidan
  const [SX, SZ] = SPOT.stall, [KX, KZ] = SPOT.stove; fix('azad', AZ, 'azgate', -14, 4.36, 37.86); fix('azad', AZ, 'stall', SX, 0.03, SZ); fix('azad', AZ, 'tawa', KX, 0.03, KZ, 0); fix('azad', AZ, 'trays', 9.0, 0.03, 32.0, -0.25); for (const [x, z] of [[-3.2, 34.9], [0.6, 35.7], [8.6, 35.6], [12.4, 34.3], [15.6, 32.4]]) fix('azad', AZ, 'hightable', x, 0.03, z, x); for (const [x, z, a] of [[14.6, 30.4, 0], [-4.6, 30.8, HALF], [17.9, 34.4, -HALF]]) fix('azad', AZ, 'sitbench', x, 0.03, z, a);
  for (const [n, x, z, a] of [['sack', -2.1, 31.2, 0.2], ['sack', -2.6, 31.65, 1.1], ['sack', -1.6, 30.9, -0.4], ['basket', -2.3, 32.7, 0], ['chilli', -1.75, 33.6, 0], ['crate', 7.5, 30.7, 0.2], ['crate', 7.55, 30.25, -0.1], ['basket', 8.1, 30.5, 1], ['sack', 0.75, 29.6, 0.7]]) fix('azad', AZ, n, x, 0.03, z, a); fix('azad', AZ, 'crate', 7.5, 0.47, 30.5, 0.05);
  // the cotton sellers in the west corner of the ground
  { const [x, z] = SPOT.cotton; fix('azad', AZ, 'csign', x, 0.02, z + 6.5, -0.1); for (const [a, b, r, k] of [[-3.6, -1.6, 0.4, 1], [2.3, -3.0, 1.7, 0.92], [-0.4, -6.6, 2.6, 1.08]]) fix('azad', AZ, 'cottonheap', x + a, 0.02, z + b, r, { k }); for (const [a, b, r, y] of [[4.6, 1.5, 0.1, 0], [4.7, 2.55, 0, 0], [4.55, 3.6, -0.1, 0], [4.65, 2.05, 0.05, 0.86], [4.6, 3.1, 0, 0.86], [-5.6, 2.6, 1.5, 0], [-6.7, 2.5, 1.6, 0]]) fix('azad', AZ, 'cotton', x + a, 0.02 + y, z + b, r); }
  // ---- the pit, the yard of the modeller, the pandal
  fix('akhada', AK, 'akboard', 0, 1.55, -6.13); for (const [n, x, z, a, o] of [['gada', -1.75, -5.72, 0, {}], ['gada', 1.75, -5.72, 0.8, {}], ['jodi', -1.05, -5.75, 0.2, {}], ['jodi', -0.45, -5.75, -0.1, {}], ['jodi', 0.35, -5.75, 0.3, {}], ['naal', 1.05, -5.68, 0.4, {}], ['naal', 3.3, -5.7, 1.2, {}], ['sandpit', -4.3, 4.3, 0, {}]]) fix('akhada', AK, n, x, n === 'sandpit' ? 0.05 : 0.03, z, a, o);
  fix('work', WK, 'plinth', 3.4, 0.03, -2.3); fix('work', WK, 'idolclay', 3.4, 0.45, -2.45); fix('work', WK, 'lionclay', 0.4, 0.03, -2.6, 0.12); fix('work', WK, 'idolclay', 6.2, 0.03, -2.6, -0.3, { k: 0.8 }); fix('work', WK, 'strawman', -6.4, 0.03, -2.8, 0.4); fix('work', WK, 'strawman', -5.2, 0.03, -3.0, 0.1); fix('work', WK, 'clayheap', -4.6, 0.03, 0.6, 0.6); fix('work', WK, 'paints', 5.9, 0.03, 0.4, -0.9); fix('work', WK, 'bundle', -6.7, 0.03, -0.6, 0.5); fix('work', WK, 'bundle', -6.6, 0.43, -0.7, 1.1); fix('work', WK, 'bundle', -6.75, 0.03, 0.3, 0.2); fix('work', WK, 'wsign', -1.88, 2.86, 3.72);
  const state = { idol: true, taken: false, giant: false, heap: 0, turn: 0 }; fix('work', WK, 'plinth', -2.4, 0.03, -2.2); const idolHere = fix('work', WK, 'idol', -2.4, 0.45, -2.35, 0, { when: () => !state.idol && !state.taken });
  fix('pandal', PD, 'pandal', 0, 0, 0); const onStage = { when: () => state.idol }; fix('pandal', PD, 'plinth', 0, 0.62, -2.95); fix('pandal', PD, 'idol', 0, 1.04, -3.05, 0, onStage); fix('pandal', PD, 'lion', 1.75, 0.62, -2.55, -0.55, onStage); for (const e of [-1, 1]) fix('pandal', PD, 'horn', e * 4.75, 4.6, 4.45, e * 0.35);
  const giant = [fix('azad', AZ, 'gkadhai', 0, 0.02, 0, 0, { when: () => state.giant }), fix('azad', AZ, 'ramp', 0, 0.02, 4.55, Math.PI, { when: () => state.giant }), fix('azad', AZ, 'banner', 4, 0, 37.35, 0, { when: () => state.giant })]; for (const [x, r] of [[-5, 0], [13, -0.12]]) fix('azad', AZ, 'bunting', x, 5.02, 37.4, 0, { roll: r, when: () => state.giant });

  // ---- the flag: the same cloth, moved by the wind
  const flag = (() => {
    const src = kit.im.tiranga, m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.82 }), c = attribute('tcol', 'vec4'), x = positionLocal.x.div(1.77), t = clock.mul(4.6), w = sin(x.mul(7.5).sub(t)).mul(0.13).add(sin(x.mul(13).sub(t.mul(1.7)).add(positionLocal.y.mul(3))).mul(0.035)).mul(x.clamp(0, 1).pow(0.75)); m.colorNode = vec4(c.rgb.mul(c.rgb).mul(texture(src.material.colorTex, uv()).rgb), 1); m.positionNode = positionLocal.add(vec3(x.mul(x).mul(-0.10), x.mul(-0.16).add(w.mul(0.25)), w)); m.roughnessNode = float(0.82); m.metalnessNode = float(0); lit(m, null, normalWorld); grounded(m);
    const o = new THREE.Mesh(src.geometry, m), p = SC.at(-5.97, -10.4); o.position.set(p[0], 9.15, p[1]); o.rotation.y = SC.a + 0.5; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.visible = false; o.name = 'flag'; scene.add(o); return o;
  })();

  // ------------------------------------------------------------------ people who belong here and to nobody's fight
  const folk = new Set(), own = (look, x, y, z, th, pose = {}, o = {}) => { const e = { look, x, y, z, th, tirage: rnd(), pose, nod: 0, far: 99, own: true, ...o }; folk.add(e); return e; }, away = (list) => { for (const e of list) folk.delete(e); list.length = 0; };
  const inF = (f, look, x, y, z, th, pose, o) => { const p = f.at(x, z); return own(look, p[0], y, p[1], th + f.a, pose, o); };
  const say = (e, lines, dur) => street.talk.say(e, typeof lines === 'string' ? lines : pick(lines), (v) => (folk.has(e) || street.cast.has(e)) && people.joint(e, 'head', v), dur), faces = (e, x, z, dt, k = 5) => { e.th += wrap(Math.atan2(x - e.x, z - e.z) - e.th) * Math.min(1, dt * k); };
  const floorAt = (x, z, y) => Math.max(0.03, roam.obst.haut(x, z, 0.08, y + 0.5));
  // goes along its way; true when it has arrived
  function walk(e, dt, v) {
    const p = e.path && e.path[0]; if (!p) return true; const dx = p[0] - e.x, dz = p[1] - e.z, d = hypot(dx, dz); if (d < 0.16) { e.path.shift(); return !e.path.length; } e.v = (e.v || 0) + clamp(v - (e.v || 0), -6 * dt, 4 * dt); const q = Math.min(d, e.v * dt); e.th += wrap(Math.atan2(dx, dz) - e.th) * Math.min(1, dt * 7); e.x += dx / d * q; e.z += dz / d * q;
    if ((e.fy_ = (e.fy_ || 0) - dt) < 0) { e.fy_ = 0.12 + rnd() * 0.05; e.y1 = floorAt(e.x, e.z, e.y); } e.y += ((e.y1 ?? e.y) - e.y) * Math.min(1, dt * 12); return false;
  }

  // ---- the school day: lesson, bell, break, bell
  const day = { phase: 'class', t: 40 + rnd() * 25, hush: 0, swing: 0, rings: 0, ringT: 0 }, kids = [], staff = [];
  const isSchool = (x, z, m = 0) => { const [a, b] = SC.back(x, z); return a > -32 - m && a < 44.5 + m && b > -31 - m && b < 39 + m; };
  const yard = () => [-11 + rnd() * 36, -13 + rnd() * 14], ok = (x, z) => hypot(x + 6, z + 10.4) > 3 && !(x > 13 && x < 20 && z > 0.5);
  function pupils(on) {
    if (!on) { away(kids); away(staff); return; } const n = clamp(Math.round(crowdSize.max * 0.62), 7, 16), seats = [...SEATS].sort((a, b) => a.x - b.x || a.z - b.z);
    for (let i = 0; i < n; i++) { const s = seats[(i * 5) % seats.length], [x, z] = SC.at(s.x, s.z), e = own(i % 2 ? 'girl' : 'boy', x, 0.16, z, -HALF + SC.a, {}, { seat: s, kid: true, i, next: rnd() * 4 }); kids.push(e); }
    const t = inF(SC, 'civil1', 0.4, 0.34, 11.2, HALF, {}, { tirage: 0.04, role: 'teacher', next: 3 }), p = inF(SC, 'civil0', GONG.x + 1.25, 0.03, GONG.z + 0.2, PI, {}, { role: 'peon', next: 0 }); staff.push(t, p); for (const e of kids) settle(e);
  }
  // the hero is far away or the danger is over: everybody is where they ought to be
  function settle(e) { if (day.phase === 'class' || day.phase === 'in') { const [x, z] = SC.at(e.seat.x, e.seat.z); Object.assign(e, { x, z, y: 0.16, th: -HALF + SC.a, sits: true, path: null, v: 0 }); } else { const [a, b] = freeSpot(), [x, z] = SC.at(a, b); Object.assign(e, { x, z, y: 0.03, sits: false, path: null, v: 0, th: rnd() * 6 }); } }
  const freeSpot = () => { for (let i = 0; i < 9; i++) { const [a, b] = yard(); if (ok(a, b)) return [a, b]; } return [10, -8]; };
  const outWay = (e) => [[e.seat.x, e.seat.aisle], [e.seat.aisle > 10 ? 5.25 : 4.7, e.seat.aisle], [4.82, 8.7], [4.82, 7.0], [4.4 + rnd() * 0.7, 4.2]].map(([x, z]) => SC.at(x, z)), inWay = (e) => outWay(e).reverse().concat([SC.at(e.seat.x, e.seat.z)]);
  // round what stands in the yard, not through it: over the paved walk
  const across = (e, a, b) => { const [x] = SC.back(e.x, e.z), L = []; if (x < -14 || x > 20) L.push(SC.at(clamp(x, -12, 12), -1.4)); L.push(SC.at(a, b)); return L; };
  function ring(n = 3) { day.rings = n; day.ringT = 0; }
  function strike1() { const [x, z] = SC.at(GONG.x, GONG.z); day.swing = 1; day.sw0 = time; play('temple', x, 1.9, z, { gain: 1.5, rate: 0.62, ref: 14, send: 0.6 }); play('hit_metal', x, 1.9, z, { gain: 0.35, rate: 1.5, ref: 9 }); }
  function change(to) {
    day.phase = to; if (to === 'break') { day.t = 55 + rnd() * 20; kids.forEach((e, i) => { e.wait = 0.4 + (e.seat.x - 1.9) * 0.25 + i * 0.32; e.path = outWay(e); e.act = null; }); for (let i = 0; i < 3; i++) setTimeout(() => { const [x, z] = SC.at(4, 2); if (near(x, z) < 60) roam.fx('cri', { gain: 0.10, rate: 1.7 + rnd() * 0.3 }); }, 900 + i * 700); } else if (to === 'class') { day.t = 80 + rnd() * 40; kids.forEach((e, i) => { e.wait = i * 0.25; e.path = [...across(e, 4.8, 2.6), ...inWay(e)]; e.sits = false; e.act = null; }); }
  }
  // danger: a wanted hero, something fast in the yard, shots. Everybody goes in and stays there
  const danger = () => { const v = roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : null; return roam.recherche >= 1 || roam.mode === 'tank' || (v && Math.abs(v.v) > 5 && isSchool(v.x, v.z, 2)) || roam.pnj.some((e) => (e.etat === 'poursuit' || e.etat === 'frappe') && isSchool(e.x, e.z, 6)); };
  function lesson(dt) {
    if ((day.ringT -= dt) < 0 && day.rings > 0) { day.rings--; day.ringT = 0.95; strike1(); } day.hush = danger() ? 9 : Math.max(0, day.hush - dt); if (day.hush > 0) { if (day.phase === 'break') { change('class'); day.t = 40; for (const e of kids) e.run = true; } day.t = Math.max(day.t, 12); }
    if (!day.hold && (day.t -= dt) < 0) { const to = day.phase === 'class' ? 'break' : 'class'; ring(to === 'break' ? 4 : 6); change(to); }
    const j = roam.j, talkers = [];
    for (const e of kids) {
      e.far = near(e.x, e.z); const a = e.pose; if (e.wait > 0) { e.wait -= dt; continue; } if (e.path && e.path.length) { if (e.sits) { e.sits = false; e.v = 0; } a.mode = null; a.chair = false; a.hands = null; a.clip = null; const inside = day.phase === 'class'; if (walk(e, dt, e.run || (e.act && e.act.k === 'tag') ? 2.9 : inside ? 1.7 : 1.9)) { e.path = null; e.v = 0; if (inside) { e.run = false; e.sits = true; const [x, z] = SC.at(e.seat.x, e.seat.z); e.x = x; e.z = z; } } continue; }
      if (e.sits) {      // at the desk: looks at the board, writes, puts a hand up
        a.mode = 'assis'; a.chair = true; a.clip = null; e.y = 0.16 + (e.up || 0); e.th += wrap(-HALF + SC.a - e.th) * Math.min(1, dt * 8); if ((e.next -= dt) < 0) { e.next = 3 + rnd() * 6; e.do = rnd(); } const u = time * 5 + e.i; e.nod = e.do < 0.45 ? 0.42 : 0; a.hands = e.do < 0.45 ? { R: [-0.10 + sn(u) * 0.02, 0.80, 0.36 + cs(u * 0.7) * 0.015, 1, 0.35, -0.5, 0.8, 0.6, 0.6, 0.3], L: [0.15, 0.79, 0.35, 1, -0.4, -0.3, 0.9, -0.3, 0.8, 0.3] } : e.do > 0.86 ? { R: [-0.17, 1.42, 0.14, 1, 0, 1, 0.1, 0.4, 0, 0.9], L: [0.15, 0.79, 0.33, 1, -0.4, -0.3, 0.9, -0.3, 0.8, 0.3] } : { R: [-0.13, 0.79, 0.34, 1, 0.4, -0.3, 0.9, 0.3, 0.8, 0.3], L: [0.13, 0.79, 0.34, 1, -0.4, -0.3, 0.9, -0.3, 0.8, 0.3] };
        if (day.guest > 0 && e.far < 6) a.look = [j.x, 1.5, j.z]; else a.look = null; continue;
      }
      // break: a chase, a chat, water
      a.mode = null; a.chair = false; a.hands = null; e.nod = 0; const A = e.act; if (!A || (A.t -= dt) < 0) { const r = rnd(); e.act = e.i % 3 === 0 || r < 0.35 ? { k: 'tag', t: 9 + rnd() * 9 } : r < 0.5 ? { k: 'water', t: 11 } : { k: 'chat', t: 12 + rnd() * 9 }; if (e.act.k === 'water') { const x = 9.95 + Math.floor(rnd() * 5); e.path = [...across(e, 7.6, 2), SC.at(8.2, 9), SC.at(x, 18.4), SC.at(x, 18.95)]; e.act.face = SC.at(x, 20); } else if (e.act.k === 'chat') { const g = Math.floor(e.i / 3) * 2.1; e.path = across(e, 11 + cs(g) * 1.0 + Math.floor(e.i / 6) * 6, -9 + sn(g) * 1.0); } a.clip = null; continue; }
      if (A.k === 'tag') { const [x, z] = freeSpot(); e.path = across(e, x, z); } else if (A.k === 'water') { faces(e, A.face[0], A.face[1], dt); e.nod = 0.75; a.hands = { R: [-0.07, 0.98, 0.40, 1, 0.5, 0.1, 0.8, 0, 0.9, 0.2], L: [0.07, 0.98, 0.40, 1, -0.5, 0.1, 0.8, 0, 0.9, 0.2] }; a.bite = sm(0, 1, sn(time * 1.6 + e.i)) * 0.7; } else { a.bite = 0; talkers.push(e); let bx = 0, bz = 0, n = 0; for (const o of kids) if (o !== e && !o.path && hypot(o.x - e.x, o.z - e.z) < 3) { bx += o.x; bz += o.z; n++; } if (e.far < 3.2) faces(e, j.x, j.z, dt); else if (n) faces(e, bx / n, bz / n, dt); if ((e.next -= dt) < 0) { e.next = 2 + rnd() * 3; a.clip = pick(['talk', 'talk2', 'listen', 'excited', 'cheer', null]); } }
      if (A.k !== 'water') a.bite = 0; if (e.far < 3.4 && roam.mode === 'pied' && (day.hi = (day.hi || 0) - dt) < 0) { day.hi = 7 + rnd() * 6; a.clip = 'wave'; e.next = 1.4; say(e, LINES2.kids); }
    }
    const [t, p] = staff; if (t) { t.far = near(t.x, t.z); if (!t.busy) { const inside = isSchool(j.x, j.z) && SC.back(j.x, j.z)[1] > 7.4 && SC.back(j.x, j.z)[0] > -0.5 && SC.back(j.x, j.z)[0] < 5.9; if (inside && !(day.guest > 0) && t.far < 7) { day.guest = 14; say(t, LINES2.teacher); } day.guest = inside ? Math.max(0.1, (day.guest || 0) - dt) : 0; const board = day.phase === 'class' && !inside && time % 14 < 6; t.th += wrap((board ? -HALF : inside ? Math.atan2(j.x - t.x, j.z - t.z) - SC.a : HALF) + SC.a - t.th) * Math.min(1, dt * 4); t.pose.hands = board ? { R: [-0.18, 1.45 + sn(time * 3) * 0.05, 0.42, 1, 0.2, 0.3, 1, 0.8, 0.2, 0], L: null } : null; if ((t.next -= dt) < 0) { t.next = 3 + rnd() * 3; t.pose.clip = board ? null : day.phase === 'class' ? pick(['talkF', 'point', 'talkF', 'listen']) : null; } if (board) t.pose.clip = null; } }
    if (p) { p.far = near(p.x, p.z); if (day.rings > 0 || time - (day.sw0 || -9) < 0.5) { const [x, z] = SC.at(GONG.x, GONG.z), u = clamp(day.ringT / 0.95, 0, 1); faces(p, x, z, dt, 9); p.pose.hands = { R: [-0.18, 1.45, 0.32 + 0.22 * sm(0.35, 0.05, u), 1, 0.2, 0.2, 1, 0.9, 0.3, 0] }; p.pose.has = [['mallet', 'R', 0]]; } else { p.pose.hands = null; p.pose.has = null; if ((p.next -= dt) < 0) { p.next = 5 + rnd() * 5; p.pose.clip = pick([null, 'idle3', 'look', 'listen']); } } }
  }

  // ---- the stall: she serves, her helper roasts, whoever has a cone eats
  const stall = { list: [], own: [], give: 0, sold: 0, off: false }, hero = { eat: null };
  const CONE = { L: [0.11, 1.10, 0.27, 1, -0.55, 0.15, 0.8, 0.1, 0.95, 0.2] };
  // a cone of chiwda, six pinches: the left hand holds it, the right one goes to the mouth. True when it is empty
  function cone(o, t, a) { a.clip = null; a.hands = CONE; a.has = [['cone', 'L', 0]]; const u = (t - 0.6) % 1.7; a.bite = t < 0.6 || t > 10.6 ? 0 : sm(0.05, 0.55, u) * (1 - sm(0.8, 1.25, u)); const f = o.face3 || (o.face3 = [0, 0, 0]); f[0] = t > 1.3 ? actors.jaw(time, o.tirage || 0.3) * 0.9 : 0; f[1] = 0.5; f[2] = 0; return t > 11.2; }
  function bazaar(on) {
    if (!on) { T.dismiss(stall.list); away(stall.own); return; } const M = (look, x, z, th, o) => { const p = AZ.at(x, z), e = T.mk(look, p[0], 0.035, p[1], th + AZ.a, {}, o); stall.list.push(e); return e; };
    stall.aaji = inF(AZ, 'civil5', SX - 0.35, 0.24, SZ - 0.52, 0, {}, { tirage: 0.0875, role: 'aaji', next: 6 }); stall.cook = inF(AZ, 'civil6', KX - 0.05, 0.03, KZ - 0.98, 0, {}, { tirage: 0.36, role: 'cook' }); stall.own.push(stall.aaji, stall.cook); if (stall.chimi) { stall.girl = inF(AZ, 'girl', SX + 1.25, 0.03, SZ - 0.5, 0, {}, { role: 'girl', next: 4 }); stall.own.push(stall.girl); }
    M('civil4', SX + 0.2, SZ + 1.55, PI, { role: 'buys', t8: -2 }); M('civil3', SX - 1.0, SZ + 1.75, PI - 0.3, { role: 'waits' }); M('civil2', 8.6, 36.25, PI, { eats: 3 }); M('civil7', 9.2, 35.4, -2.2, { eats: 7 }); if (!small()) { M('civil0', 12.4, 34.95, PI, { eats: 1 }); M('civil1', 11.75, 34.2, 1.4, { eats: 5 }); M('civil6', -3.2, 35.5, PI, { eats: 9 }); M('civil2', 15.5, 33.0, 2.9, { eats: 2 }); }
    { const [x, z] = SPOT.cotton; M('civil0', x + 1.6, z + 3.4, 0.2, { role: 'cotton' }); if (!small()) { M('civil4', x + 2.4, z + 4.1, -2.2, {}); M('civil5', x - 4.4, z + 1.6, 0.6, { role: 'cotton' }); } }
  }
  const J = {}; function trade(dt) {
    const A = stall.aaji, C = stall.cook; if (!A) return; A.far = near(A.x, A.z); C.far = near(C.x, C.z); const w = time * 2.4; if (!A.busy) {
      if (stall.give > 0) { stall.give -= dt; A.pose.clip = 'give'; A.pose.at01 = 1 - stall.give / 2; A.pose.hands = null; A.pose.has = stall.give > 0.9 ? [['cone', 'R', 0]] : null; } else { A.pose.clip = null; A.pose.has = null; A.pose.hands = { R: [-0.02 + sn(w) * 0.10, 1.19 + Math.max(0, cs(w)) * 0.07, 0.62 + cs(w) * 0.05, 1, 0.2, -0.8, 0.6, 0.4, 0.5, 0.5], L: [0.24, 1.12, 0.50, 1, -0.3, -0.3, 0.9, -0.2, 0.9, 0.3] }; } A.nod = stall.give > 0 ? 0 : 0.3; A.th += wrap(AZ.a - A.th) * Math.min(1, dt * 5); if (roam.mode === 'pied' && A.far < 4.5 && (A.next -= dt) < 0) { A.next = 16 + rnd() * 10; say(A, LINES2.aaji); }
    }
    { const u = time * 1.7; C.pose.hands = { R: [-0.10 + sn(u) * 0.16, 1.10, 0.52 + cs(u) * 0.12, 1, 0.3, -0.6, 0.8, 0.5, 0.5, 0.5], L: [0.10 + sn(u) * 0.12, 1.16, 0.40 + cs(u) * 0.10, 1, -0.2, -0.5, 0.9, 0, 0.9, 0.3] }; C.pose.has = [['jhara', 'R', 0.75]]; C.nod = 0.34; }
    if (stall.girl) { const g = stall.girl; g.far = near(g.x, g.z); if (!g.busy) { g.pose.hands = { R: [-0.12, 1.0, 0.40, 1, 0.4, -0.4, 0.8, 0.5, 0.7, 0.2], L: [0.12, 1.0, 0.40, 1, -0.4, -0.4, 0.8, -0.5, 0.7, 0.2] }; g.nod = 0.3; } }
    for (const e of stall.list) {
      if (!e.sc || e.gone) continue; const a = e.pose; if (e.eats !== undefined) { e.t9 = (e.t9 ?? e.eats) + dt; if (e.t9 < 12) { if (cone(e, e.t9, a)) { e.t9 = 20 - 6 - rnd() * 6; a.hands = a.has = null; a.bite = 0; } } else { a.hands = a.has = null; e.idle = (e.idle ?? 0) - dt; if (e.idle < 0) { e.idle = 3 + rnd() * 3; a.clip = pick(['talk', 'listen', 'talk2', null]); } if (e.face3) e.face3[0] = 0; if (e.t9 > 20) e.t9 = 0; } if (e.far < 5 && (stall.word = (stall.word ?? 5) - dt) < 0) { stall.word = 12 + rnd() * 9; say(e, LINES2.eat); } continue; }
      if (e.role === 'buys') { e.t8 += dt; if (e.t8 > 3 && e.t8 - dt <= 3 && !A.busy && !stall.off) stall.give = Math.max(stall.give, 2); if (e.t8 > 3.6 && e.t8 < 5.4) { a.clip = 'take'; a.at01 = (e.t8 - 3.6) / 1.8; a.has = e.t8 > 4.4 ? [['cone', 'R', 0]] : null; } else if (e.t8 >= 5.4 && e.t8 < 16.8) { if (cone(e, e.t8 - 5.4, a)) e.t8 = 17; } else { a.hands = a.has = null; a.bite = 0; if (e.t8 > 17) { a.clip = 'talk'; if (e.face3) e.face3[0] = 0; } if (e.t8 > 24) { e.t8 = 0; a.clip = null; } } continue; }
      if (e.role === 'cotton' && e.far < 5 && (e.word = (e.word ?? 1) - dt) < 0) { e.word = 18 + rnd() * 9; say(e, LINES2.cotton); } e.idle = (e.idle ?? rnd() * 3) - dt; if (e.idle < 0) { e.idle = 3 + rnd() * 4; a.clip = pick(['listen', 'talk', null, 'idle3']); }
    }
    // the fire under the kadhai, and what rises from it
    if ((stall.puff = (stall.puff || 0) - dt) < 0 && C.far < 60) { stall.puff = 0.11; const f = AZ.at(KX + (rnd() - 0.5) * 0.3, KZ + 0.42), k = AZ.at(KX + (rnd() - 0.5) * 0.5, KZ + (rnd() - 0.5) * 0.5); vfx.spawnFire(f[0], 0.24, f[1], (rnd() - 0.5) * 0.12, 0.55, (rnd() - 0.5) * 0.12, 0.26, 0.38); if (rnd() < 0.4 && skids) skids.smoke(k[0], 0.86, k[1], 0.12, 0.5, 0.05, 0.16, 0.55, 1.9, [0.9, 0.88, 0.84, 0.10]); } if (C.far < 26) hearing.ears.hold('tawa', 'fire', { x: C.x, y: 0.5, z: C.z, gain: 0.4, ref: 2.5, rate: 1.2 });
    const [cx, cz] = AZ.at(SX, SZ + 1.35), d = near(cx, cz); if (d < 2.9 && roam.mode === 'pied' && !hero.eat && !(stall.give > 0) && !stall.off && !stall.mute) street.acts.ask({ rank: 2, title: 'Aaji’s chiwda', sub: 'Roasted poha, dal, peanuts, moth beans', opts: [{ key: 'E', label: 'A hot cone', price: '₹20', off: roam.argent < 20, fn: () => buy('hot') }, { key: 'Y', label: 'Kachha, with onion and chilli', price: '₹15', off: roam.argent < 15, fn: () => buy('raw') }] });
  }
  function buy(kind) { roam.argent -= kind === 'hot' ? 20 : 15; hearing.play('ui_cash', { gain: 0.6 }); stall.give = 2; stall.sold++; setTimeout(() => say(stall.aaji, LINES2.aajiGive), 300); hero.eat = { t: -1.7, kind }; }
  // the hero with a cone in the hand; walking about with it is allowed
  function eatNow(dt) {
    const h = hero.eat, j = roam.j; if (!h) return; if (roam.message || roam.mode !== 'pied' || (j.action && h.t > 0)) { hero.eat = null; j.act = null; j.face3 = null; return; } h.t += dt; const a = j.act || (j.act = {}); if (h.t < 0) { a.clip = 'take'; a.at01 = 1 + h.t / 1.7; a.has = h.t > -0.8 ? [['cone', 'R', 0]] : null; a.hands = null; if (roam.gait && roam.gait.moving) h.t = 0; return; }
    if (h.t > 1.4 && !h.fed) { h.fed = true; hearing.play('chew', { gain: 0.35, bus: 'face' }); if (h.kind === 'hot') { j.pv = Math.min(j.maxPv || 250, j.pv + 40); T.hint('Yavatmal chiwda. +40 health', 'Crisp, sour, hot, sweet, all at once'); } else { roam.nos = 100; j.pv = Math.min(j.maxPv || 250, j.pv + 15); T.hint('Kachha chiwda. Nitro full', 'Raw onion, lemon and green chilli'); } } if (h.t > 1.2 && Math.floor(h.t / 1.7) !== Math.floor((h.t - dt) / 1.7)) hearing.play('chew', { gain: 0.2, bus: 'face' });
    if (cone(j, h.t, a)) { hero.eat = null; j.act = null; j.face3 = null; if (h.done) h.done(); }
  }

  // ---- the pit: two hold each other, one swings the clubs, the old one watches
  const pit = { own: [], a: null, b: null, hold: false };
  const GRIP = (s) => ({ R: [-0.17, 1.40 + s * 0.03, 0.52, 1, 0.3, 0.25, 0.9, 0.6, 0.7, 0], L: [0.19, 1.22 - s * 0.03, 0.50, 1, -0.3, 0.1, 0.9, -0.6, 0.7, 0] });
  function clinch(a, b, x, z, turn, gap, y = 0.06) { a.x = x + sn(turn) * gap / 2; a.z = z + cs(turn) * gap / 2; b.x = x - sn(turn) * gap / 2; b.z = z - cs(turn) * gap / 2; a.th = turn + PI; b.th = turn; a.y = b.y = y; }
  function wrestlers(on) { if (!on) { away(pit.own); pit.a = pit.b = null; return; } pit.a = inF(AK, 'malla', 0, 0.06, 0.5, PI, {}, { tirage: 0.2 }); pit.b = inF(AK, 'malla', 0, 0.06, -0.5, 0, {}, { tirage: 0.75 }); pit.club = inF(AK, 'malla', -3.3, 0.06, -2.6, 0.6, {}, { tirage: 0.45 }); pit.guru = inF(AK, 'civil0', 4.1, 0.06, -3.9, -0.8, {}, { tirage: 0.1, next: 2 }); pit.own.push(pit.a, pit.b, pit.club, pit.guru); }
  function train(dt) {
    for (const e of pit.own) e.far = near(e.x, e.z); if (!pit.hold && pit.a) { const t = time * 0.35, [x, z] = AK.at(sn(t) * 0.5, cs(t * 0.8) * 0.45), s = sn(time * 1.9), gap = 0.92 + sn(time * 1.3) * 0.05; clinch(pit.a, pit.b, x, z, time * 0.28 + sn(time * 0.7) * 0.5, gap); pit.a.pose.hands = GRIP(s); pit.b.pose.hands = GRIP(-s); pit.a.nod = pit.b.nod = 0.35; if (Math.floor(time * 0.9) !== Math.floor((time - dt) * 0.9) && pit.a.far < 30) { play('step_dirt', x, 0.1, z, { gain: 0.8, rate: 0.8 }); if (skids) for (let i = 0; i < 2; i++) skids.smoke(x + (rnd() - 0.5), 0.1, z + (rnd() - 0.5), (rnd() - 0.5) * 0.6, 0.25, (rnd() - 0.5) * 0.6, 0.14, 0.9, 0.9, [0.62, 0.36, 0.24, 0.22]); } }
    if (pit.club && !pit.club.busy) { const u = time * 2.1; pit.club.pose.hands = { R: [-0.30, 1.42 + sn(u) * 0.24, 0.12 + cs(u) * 0.22, 1, 0, 1, 0.2, 1, 0, 0], L: [0.30, 1.42 - sn(u) * 0.24, 0.12 - cs(u) * 0.22, 1, 0, 1, 0.2, -1, 0, 0] }; } const g = pit.guru; if (g && !g.busy && (g.next -= dt) < 0) { g.next = 7 + rnd() * 6; g.pose.clip = pick(['clap', 'point', null, 'listen']); if (g.far < 6 && roam.mode === 'pied') say(g, LINES2.malla); }
  }

  // ---- the modeller at his goddess, and the pandal in the evening
  const yardW = { own: [] }, fest = { own: [], list: [] };
  function modeller(on) { if (!on) { away(yardW.own); yardW.kaka = null; return; } yardW.kaka = inF(WK, 'civil0', 3.4, 0.03, -1.25, PI, {}, { tirage: 0.5, next: 3 }); yardW.own.push(yardW.kaka); if (!small()) yardW.own.push(inF(WK, 'civil7', -4.6, 0.03, 1.75, PI, { clip: 'sweep', loose: true }, { tirage: 0.36 })); }
  function shaping(dt) { for (const e of yardW.own) e.far = near(e.x, e.z); const k = yardW.kaka; if (!k || k.busy) return; const u = time * 1.6, up = 1.25 + sn(time * 0.31) * 0.25; k.pose.clip = null; k.pose.hands = { R: [-0.14 + sn(u) * 0.05, up, 0.50, 1, 0.2, 0.3, 0.9, 0.6, 0.6, 0], L: [0.15 + cs(u * 0.8) * 0.04, up - 0.12, 0.48, 1, -0.2, 0.3, 0.9, -0.6, 0.6, 0] }; k.th += wrap(PI + WK.a - k.th) * Math.min(1, dt * 4); if (k.far < 5 && (k.next -= dt) < 0) { k.next = 15 + rnd() * 9; say(k, LINES2.clay); } }
  function devotees(on) {
    if (!on) { away(fest.own); T.dismiss(fest.list); fest.priest = null; return; } fest.priest = inF(PD, 'civil0', -1.55, 0.62, -1.75, PI - 0.6, {}, { tirage: 0.5, next: 5 }); fest.own.push(fest.priest); const n = small() ? 4 : 9; for (let i = 0; i < n; i++) { const a = (i % 5 - 2) * 0.95 + (i > 4 ? 0.5 : 0), p = PD.at(a, 1.6 + Math.floor(i / 5) * 1.25), e = T.mk(['civil1', 'civil3', 'civil5', 'civil2', 'civil0', 'civil3', 'civil7', 'civil1', 'civil4'][i], p[0], 0.035, p[1], PI, {}, { role: 'prays', i }); fest.list.push(e); }
  }
  const NAMASTE = { R: [-0.02, 1.24, 0.27, 1, 0, 1, 0.12, 0, 0, -1], L: [0.02, 1.24, 0.27, 1, 0, 1, 0.12, 0, 0, -1] };
  function prayer(dt) {
    const eve = U.night.value > 0.35, p = fest.priest; if (p) { p.far = near(p.x, p.z); const u = time * (eve ? 2.6 : 1.1); if (state.idol && !p.busy) { p.pose.hands = { R: [-0.12 + sn(u) * 0.14, 1.34 + cs(u) * 0.14, 0.48, 1, 0.1, 0.1, 1, 0, 1, 0], L: [0.16, 1.1, 0.34, 1, -0.3, 0.1, 0.9, 0, 1, 0] }; p.pose.has = [['aartithali', 'R', 0, 0, 0.03, 0.06]]; if (p.far < 30 && time % 5 < dt) play('temple', p.x, 1.6, p.z, { gain: 0.5, ref: 7 }); if ((fest.fl = (fest.fl || 0) - dt) < 0 && p.far < 40 && people.joint(p, 'handR', V)) { fest.fl = 0.10; vfx.spawnFire(V.x, V.y + 0.10, V.z, 0, 0.35, 0, 0.09, 0.30); } } else { p.pose.hands = null; p.pose.has = null; } if (p.far < 7 && roam.mode === 'pied' && (p.next -= dt) < 0) { p.next = 20; say(p, LINES2.pandal); } if (eve && state.idol && U.mains.value > 0.4 && p.far < 95) hearing.ears.hold('utsav', 'amb_dhol', { x: p.x, y: 3, z: p.z + 6, gain: 0.55, ref: 13, roll: 1.2 }); }
    for (const e of fest.list) if (e.sc) { e.idle = (e.idle ?? e.i) - dt; if (e.idle < 0) { e.idle = 4 + rnd() * 5; e.m8 = rnd(); } const a = e.pose; if (eve && e.m8 > 0.45) { a.hands = null; a.clip = 'clap'; } else { a.clip = null; a.hands = state.idol ? NAMASTE : null; e.nod = 0.2; } }
  }

  // ------------------------------------------------------------------ which places are awake
  // (more of them stand in the whole town, in the Android app: lively.js)
  const ZONES = [{ k: 'school', f: SC, x: 5, z: 2, r: 95, far: 300, set: pupils, run: lesson }, { k: 'azad', f: AZ, x: 5, z: 25, r: 85, far: 290, set: bazaar, run: trade }, { k: 'akhada', f: AK, x: 0, z: 0, r: 60, far: 150, set: wrestlers, run: train }, { k: 'work', f: WK, x: 0, z: 0, r: 60, far: 170, set: modeller, run: shaping }, { k: 'pandal', f: PD, x: 0, z: 0, r: 75, far: 270, set: devotees, run: prayer }];
  for (const z of ZONES) { const p = z.f.at(z.x, z.z); z.X = p[0]; z.Z = p[1]; z.on = false; z.d = 1e9; }
  const zone = (k) => ZONES.find((z) => z.k === k), wake = (k) => { const z = zone(k); if (!z.on) { z.on = true; z.set(true); } return z; }; let fixed = 0; const giantTag = { v: Infinity, cam: true, m: 9999, it: { gone: true } }, stairTag = { ...giantTag, stairs: true };
  function settleSolids() { const S = getSolid(); if (fixed || !S || !S.fix) return; fixed = 1; for (const [b, x, y, z, yaw, k] of solids) S.fix(k === 1 ? b : b.map((e) => e.map((v) => v * k)), x, y, z, yaw); for (const g of giant) S.fix(BOX[g.n], g.x, g.y, g.z, g.yaw, g.n === 'ramp' ? stairTag : giantTag); for (const v of ZONES) if (v.on && v.k === 'school') for (const e of kids) settle(e); }
  // the hero keeps a step away from whoever belongs here
  function apart() { if (roam.mode !== 'pied' || roam.message) return; const j = roam.j; for (const e of folk) { if (e.ghost || e.far > 1.5 || Math.abs((j.y || 0) - e.y) > 1) continue; const dx = j.x - e.x, dz = j.z - e.z, d = hypot(dx, dz), r = e.kid ? 0.5 : 0.46; if (d < r && d > 0.01) { const q = roam.obst.pousser(e.x + dx / d * r, e.z + dz / d * r, 0.28, j.y || 0); j.x = q.x; j.z = q.z; } } }

  // ---- in the school nobody strikes, shoots or races
  let scold = 0; { const f = roam.frapper.bind(roam); roam.frapper = (type) => { if (api.peace) return; if (isSchool(roam.j.x, roam.j.z, 3) && roam.mode === 'pied') { if (scold <= 0) { scold = 5; T.hint(LINES2.no[0], LINES2.no[1]); } return; } f(type); }; }
  function gently() { for (const e of roam.pnj) if (e.type === 'dada' && (e.etat === 'poursuit' || e.etat === 'frappe') && (isSchool(e.x, e.z) || isSchool(roam.j.x, roam.j.z))) { e.etat = 'fuit'; e.t = 0; e.provoque = false; e.agace = 0; }
    const v = roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : null; if (!v || !isSchool(v.x, v.z) || kids.length === 0) return; if (Math.abs(v.v) > 3.2) { v.v *= 0.94; if (scold <= 0) { scold = 8; T.hint('Slowly', 'Children at play'); } } }

  const api = {
    kit, folk, own, inF, away, say, faces, walk, day, kids, staff, stall, pit, yardW, fest, state, hero, cone, clinch, GRIP, ring, strike1, change, GONG, zone, wake, isSchool, spots: SPOT, frames: { SC, AZ, AK, WK, PD }, peace: false, NAMASTE, giantTag, V3: THREE.Vector3, town: null, ZONES, still, fix, T, street, near, small, solids, vfx, bodies: people, play, jaw: actors.jaw, hold: (...a) => hearing.ears.hold(...a), smoke: (...a) => skids && skids.smoke(...a), get roam() { return roam; }, LINES: LINES2, get time() { return time; }, floorAt,
    chimiHere(on) { stall.chimi = on; const z = zone('azad'); if (z.on) { bazaar(false); bazaar(true); } },
    step(dt) {
      time += dt; scold -= dt; settleSolids(); if (roam.mode === 'heli' && roam.gun.hel) { const h = roam.gun.hel; for (const z of ZONES) z.d = hypot(z.X - h.x, z.Z - h.z); } else for (const z of ZONES) z.d = near(z.X, z.Z); giantTag.it.gone = !state.giant;
      for (const z of ZONES) { const on = z.d < z.r || (z.on && z.d < z.r + 18); if (on !== z.on && !z.pin) { z.on = on; z.set(on); } if (z.on) z.run(dt); } gently(); eatNow(dt); if (api.town) api.town.step(dt); apart(); for (const e of folk) e.far = near(e.x, e.z);
    },
    people() { const max = clamp(Math.round(crowdSize.max * 0.8), 9, 26); let n = 0; for (const e of [...folk].filter((q) => !q.hide && q.far < crowdSize.R + 30).sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0) || a.far - b.far)) { if (n++ >= max) break; actors.extra(e); } },
    draw() {
      for (const z of ZONES) if (z.d < z.far) for (const e of still[z.k]) if (!e.when || e.when()) kit.put(e.n, e.m); flag.visible = zone('school').d < 300;
      if (zone('school').d < 130) { const [x, z] = SC.at(GONG.x, GONG.z), u = time - (day.sw0 ?? -99), a = u < 4 ? Math.exp(-u * 1.1) * sn(u * 9) * 0.28 : 0; kit.at('gong', x, 2.19, z, PI + SC.a, a); }
      if (state.giant && zone('azad').d < 260) { const [x, z] = AZ.at(0, 0); if (state.heap > 0.02) kit.at3('gheap', x, 1.02 + state.heap * 0.36, z, state.turn || 0, 0.86 + state.heap * 0.14, 0.25 + state.heap * 0.75, 0.86 + state.heap * 0.14); }
      for (const e of api.extras) e();
    },
    extras: new Set(), begin() { kit.begin(camera); }, end() { kit.end(); },
    stop() { kit.hide(); flag.visible = false; for (const z of ZONES) if (z.on) { z.on = false; z.set(false); } for (const z of ZONES) { z.d = 1e9; z.pin = false; } hero.eat = null; api.peace = false; },
  };
  return api;
}
