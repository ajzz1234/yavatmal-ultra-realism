// Started as a copy of showcase/game_bridge.js; the two are separate files now, a change to one does not reach the other.
// 1-to-1 Original Game Engine Bridge for Yavatmal Ultra-Realism Showcase (Three.js WebGPU + TSL)
// Runs the ACTUAL original game simulation from src/ (World, Ville solids/tops, Roam, Crash, Weapons, Forces,
// Gunship, Sports, MotosFixes, Sound) and renders EVERY entity, vehicle, NPC, combat move, spark, fire,
// explosion/blast, rocket, tank, and helicopter in our AAA Three.js WebGPU + TSL scene!
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { World, genre, streetAt } from '../src/world.js';
import { MAP } from '../src/mapdata.js';
import { roads as wayRoads } from './nav.js';
import { Score } from '../src/score.js';
import { FUSEES, ARMOURY } from '../src/ville.js';
import { hollowVille } from './hollow.js'; import { shove } from './shove.js';
import { Acteurs, createOriginalActorRenderer, loadGear } from './cast.js';
import { Rx100, ASSISE, RECUL } from '../src/rx100.js';
import { Sports } from '../src/sports.js';
import { Weapons } from '../src/weapons.js';
import { Forces } from '../src/forces.js';
import { Roam } from '../src/roam.js';
import { MotosFixes } from '../src/motosfixes.js';
import { Sound } from '../src/audio.js';
import { Crash } from '../src/crash.js';
import { makeFleet } from '../showcase/vehicles.js';
import { makeFleetGLB, paintOf, PAINTS } from './fleet.js';
import { BIKE, bikeFleet, loadBikes } from './bikes.js';
import { makeCars, carsSeenBy, CAR } from './cars.js';
import { U, TOUCH, METRO } from './core.js';
import { moves } from './moves.js';
import { createVfxSystem } from './vfx.js';
import { createBreakables } from './breakables.js';
import { createCrowd } from './life.js';
import { createSolid, shapes } from './solid.js';
import { createWrecks, createParts, bendGroup, scrapGeometry } from './wrecks.js';
import { createSmash } from './smash.js';
import { energyMat } from './vfx_mat.js';
import { buildTank } from './tank.js';
import { pad, createTouch } from './touch.js';
import { createGait } from './gait.js';
import { createClimb } from './climb.js';
import { createChase } from './chase.js';
import { createHearing } from './hearing.js';
import { createMounts, pedals } from './mounts.js';
import { createBoard } from './board.js';
import { createSkids } from './skids.js';
import { maidanAt } from './dust.js';
import { createTricks } from './tricks.js';
import { slim } from './slim.js';
import { BOXES, SITES } from './places.js';
import { createStreet } from './street.js';
import { createFamous } from './famous.js';
import { buildKit } from './kit.js';
import { createKeep } from './keep.js';

export function createGameBridge(scene, camera, controls, domCanvas, options = {}) {
  const { onToggle = () => {}, getSharedVille = null, getProps = null, getFolk = () => [], crowdSize = null, getWorldBreakables = null, getSolid = null, getLife = () => null, minimap = () => {}, onReady = () => {}, dressAll = () => {}, onPause = null, ui = {} } = options; let street = null;
  // which model a car of the traffic is drawn with
  // (the game knows eight kinds of vehicle; which of our models a vehicle of a kind is, is settled once for each)
  const KINDS = new WeakMap(); let kindN = 0; const cle = (c) => {
    if (c._kind) return (c._k = c._kind);
    const g = genre(c), was = KINDS.get(c); if (was && was.g === g) return was.k; const u = (++kindN * 0.6180339) % 1;
    const k = g === 'auto' ? (u < 0.6 ? 'auto' : u < 0.8 ? 'erick' : 'tempo') : g === 'moto' ? ((c.paint | 0) % 2 ? (u < 0.36 ? 'bullet' : 'moto') : 'scoot') : g === 'bus' ? (u < 0.4 ? 'bus' : u < 0.86 ? 'lorry' : 'truck') : g === 'tracteur' ? 'tractor' : g === 'bail' ? 'erick' : g === 'moderne' ? 'sedan' : g === 'ambassador' ? 'taxi' : ((c.paint | 0) + (c.shape | 0)) % 4 === 1 ? 'suv' : u < 0.3 ? 'mini' : 'car'; KINDS.set(c, { g, k }); return (c._k = k); };
  // what the hero may expect of each: its name, how the game drives it, its top speed (m/s)
  const MAKE = { auto: ['auto-rickshaw', 'auto', 0.65, 17], erick: ['e-rickshaw', 'auto', 0.65, 9], tempo: ['shared tempo', 'auto', 0.85, 15], tractor: ['tractor', 'car', 0.8, 9.5], lorry: ['painted lorry', 'bus', 1.7, 21], truck: ['water tanker', 'bus', 1.4, 21], bus: ['ST bus', 'bus', 1.8, 24], mini: ['mini truck', 'car', 0.85, 24], suv: ['SUV', 'car', 0.9], sedan: ['sedan', 'car', 0.9], taxi: ['taxi', 'car', 0.9], car: ['car', 'car', 0.9] };
  const WHITE = new THREE.Color(0xe9e7e1), TWO = /^(moto|bullet|scoot)$/, SKIN = { moto: 'moto', bullet: 'bullet', scooter: 'scoot' };      // (the two-wheelers of the traffic, and which of its fleets a stolen one came from)

  // Rewrite relative fetches AND Image.src from src/ modules (sons/*, persos/*) to repo root (../sons/*, ../persos/*)
  if (!window.__fetchPatched) {
    window.__fetchPatched = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (typeof input === 'string' && /^(sons|persos)\//.test(input)) input = '../' + input;
      return origFetch(input, init);
    };
    const imgDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    if (imgDesc && imgDesc.set) {
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        get: imgDesc.get,
        set(val) {
          if (typeof val === 'string' && /^(sons|persos)\//.test(val)) val = '../' + val;
          imgDesc.set.call(this, val);
        },
      });
    }
  }

  let initialized = false;
  let active = false;
  let carMode = false; // true = Original 120Hz Car Drive / Burnout Crash & Score Mode; false = Tapori Free Roam!

  // Original game engine instances
  let world, ville, sound, crash, score, acteurs, rx100, sports, weapons, forces, fixes, roam;
  const keys = new Set();
  const CAM_MODES = ['Chase', 'Far chase', 'Low chase', 'First person', 'Bonnet', 'Bumper', 'Cinematic', 'Drone', 'Explore'];
  let camModeIdx = 0, extra = null;      // extra: what belongs to the hero (more.js)
  let smashScore = 0, smashCombo = 0, smashComboT = 0;

  // Three.js visual representations synced 1-to-1 from the original simulation
  const actorRenderer = createOriginalActorRenderer(scene, camera); window.__actors = actorRenderer;
  let board = null;            // getting on and off, step by step (board.js)
  let tricks = null, skids = null, hud = { live() {}, score() {} };            // Skid, wheelie, kick from the saddle (tricks.js), what tyres leave behind (skids.js), what it is worth (style.js)
  let mounts = null;           // every parked two-wheeler can be ridden (mounts.js)
  let rxMesh = null;           // Player's authentic Yamaha RX100 / PBR motorcycle
  const seatsOf = (k) => { const f = trafficFleets[k], q = f && f.info && f.info.seats; return q && q.length ? q : null; };      // who sits where, for the open ones
  const playerCarMeshes = {};  // Exact 1-to-1 player vehicle meshes by stolen type (suv, auto, car, sedan, bus)
  let tankGroup = null, tankTurret = null;
  let heliGroup = null, heliRotor = null;
  let enemyHeliGroup = null, enemyHeliRotor = null;
  let footballMesh = null, cricketBallMesh = null;
  const batPickups = [], jetpackPickups = [];
  let heldBat = null, heldGun = null, heldRpg = null, armouryBeacon = null;
  const trafficFleets = {};    // live world.traffic synced to glossy GLBs
  const tintOfParked = (k) => PAINTS[(k.id !== undefined ? k.id * 5 : Math.abs(Math.round(k.s * 7)) + 5) % PAINTS.length];
  const parkedKind = (k) => ['car', 'sedan', 'suv', 'car', 'taxi', 'car', 'sedan'][k.id !== undefined ? k.id % 7 : Math.abs(Math.round(k.s * 3 + k.d)) % 7], parkedFleets = {};
  let parkedCarFleet = null;   // real collidable parked cars from roam.garees (solid + stealable with F!)
  let crashWreckFleet = null;
  const wrecks = createWrecks(scene, { spawn: (...a) => parts.spawn(...a) });      // crashed vehicles drawn with their own model and their damage (dents, crumple, soot)
  let keep = null, playerWreck = null, rustle = 0, crowd = null, solid = null, ears = null, hearing = null;
  // the crash physics' flying car parts (crash.D: bumper pieces, hubcaps, lamp glass, panels), as the original drew them
  const MAXDEB = 400;
  const debrisIM = new THREE.InstancedMesh(scrapGeometry(), new THREE.MeshStandardNodeMaterial({ roughness: 0.42, metalness: 0.45 }), MAXDEB);
  debrisIM.castShadow = true; debrisIM.receiveShadow = true; debrisIM.frustumCulled = false; debrisIM.count = 0;
  for (let i = 0; i < MAXDEB; i++) debrisIM.setColorAt(i, new THREE.Color(1, 1, 1));
  scene.add(debrisIM);
  const _dq = new THREE.Quaternion(), _dy = new THREE.Quaternion(), _dm = new THREE.Matrix4(), _dp = new THREE.Vector3(), _ds = new THREE.Vector3(), _dc = new THREE.Color(), _dAt = {}, _up = new THREE.Vector3(0, 1, 0);
  function drawCrashDebris() {
    const D = crash && crash.D, twoIds = new Set(), tints = new Map(); if (crash && crash.bodies) for (const b of crash.bodies) { if (b._two) twoIds.add(b.id); if (b._tint) tints.set(b.id, b._tint); }
    let n = 0;
    if (D && active) for (let i = 0; i < D.n && n < MAXDEB; i++) {
      const part = D.sub[i] === 2 ? 1 : D.kind[i]; if (D.kind[i] > 0 && twoIds.has(D.own[i])) continue;
      world.road.at(D.s[i], _dAt);
      _dp.set(_dAt.x + Math.cos(_dAt.th) * D.d[i], D.y[i], _dAt.z - Math.sin(_dAt.th) * D.d[i]);
      // the road frame (x across = d, z along = s) turned by the road's heading, then the piece's own rotation
      _dy.setFromAxisAngle(_up, _dAt.th); _dq.set(D.q[i * 4 + 1], D.q[i * 4 + 2], D.q[i * 4 + 3], D.q[i * 4]).normalize(); _dy.multiply(_dq);
      _ds.set(Math.max(0.01, D.h[i * 3]), Math.max(0.01, D.h[i * 3 + 1]), Math.max(0.01, D.h[i * 3 + 2]));
      if (part > 0) { const cap = D.sub[i] === 2 ? 0.55 : 1, own = D.col[i * 4 + 3] === 0.5 && tints.get(D.own[i]); parts.at(part, _dm.compose(_dp, _dy, _ds.set(cap, cap, cap)), own || _dc.setRGB(D.col[i * 4], D.col[i * 4 + 1], D.col[i * 4 + 2])); continue; } _dm.compose(_dp, _dy, _ds); debrisIM.setMatrixAt(n, _dm);
      debrisIM.setColorAt(n, _dc.setRGB(D.col[i * 4], D.col[i * 4 + 1], D.col[i * 4 + 2])); n++;
    }
    debrisIM.count = n; debrisIM.instanceMatrix.needsUpdate = true; if (debrisIM.instanceColor) debrisIM.instanceColor.needsUpdate = true;
  }  // dynamic crashing/flipping/burning crash.bodies synced in full 3D!

  // AAA Volumetric TSL FBM Fire, Explosions, Shockwave, Smoke & Sparks + Dynamic Impact Camera Shake
  const vfx = createVfxSystem(scene, camera);
  // Breakable street furniture (the part of the original casse.js the new game was missing): see breakables.js
  const brk = createBreakables(scene, { onTumble: (p, o, v) => { if (/moped|scooter|moto|bullet|bicycle|cycle/.test(p.kind) && p.f && p.f.size) bendGroup(o, p.f.size, v); },
    wall: (x, z, r, y) => (roam && solid ? roam.obst.pousser(x, z, r === 0.88 ? 0.87 : Math.max(0.6, r), y, 0.35) : null),
    play: (nom, gain, rate, p) => { if (!ears) return; if (p && p.x !== undefined) ears.hit(nom, gain, rate, p); else ears.ears.play(nom, { gain, rate }); },
    spark: (x, y, z, vx, vy, vz) => vfx.spawnSpark(x, y, z, vx, vy, vz, 0.5 + Math.random() * 0.5),
    dust: (x, y, z, size) => { for (let k = 0; k < 3; k++) vfx.spawnSmoke(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 1.2, 0.7 + Math.random() * 0.6, (Math.random() - 0.5) * 1.2, size, 1.1); },
    onBreak: (S) => {
      if (carMode) { if (score && score.casse) score.casse(S.pts, S.nom); }
      else if (roam && S.pts) roam.gagner(Math.round(S.pts / 5));      // on foot or on the bike: a few rupees, like knocking over a passer-by
    },
  });
  window.__brk = brk;
  const brkLast = { car: null, moto: null, auto: null, tank: null };
  // velocity from the movement since the last frame (works the same for the crash car, the RX100 and the roam car); a teleport gives none
  function brkVel(slot, x, z, dt) {
    const L = brkLast[slot]; brkLast[slot] = { x, z };
    if (!L || !dt) return [0, 0];
    const vx = (x - L.x) / dt, vz = (z - L.z) / dt;
    return Math.hypot(vx, vz) > 90 ? [0, 0] : [vx, vz];
  }
  let camShake = 0;
  const parts = createParts(scene, () => 0.03); let smash = null, wreckQ = [], mineQ = null; const dentM = new THREE.Matrix4();
  const fleetOf = (k) => (k === 'rx' ? rxMesh : k.startsWith('parked') ? parkedFleets[k.slice(7)] || parkedCarFleet : playerCarMeshes[k] || trafficFleets[k]), sizeOf = (k) => { const f = fleetOf(k) || trafficFleets[k]; return f && f.size; };
  // the original car-mode camera state (src/main.js updateCamera): heading and lateral position that lag behind the car, acceleration kick
  const camAt = {}; let roamNosFov = 1;
  function setFov(deg) { if (Math.abs(camera.fov - deg) > 0.05) { camera.fov = deg; camera.updateProjectionMatrix(); } }
  const carCam = { heading: null, x: 0, z: 0, kick: 0 }, crashCamRef = { shake: 0, pos: [0, 2.3, -7], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], tanX: 1, tanY: 1 };
  // the crash module's own idea of the camera: position in its moving frame, right, up and forward
  const crashCam = () => { const c = crashCamRef, e = camera.matrixWorld.elements, o = world.origin || {}; c.pos[0] = e[12] - (o.x || 0); c.pos[1] = e[13]; c.pos[2] = e[14] - (o.z || 0); for (let i = 0; i < 3; i++) { c.r[i] = e[i]; c.u[i] = e[4 + i]; c.f[i] = -e[8 + i]; } c.tanY = Math.tan(camera.fov * Math.PI / 360); c.tanX = c.tanY * camera.aspect; return c; };
  let crashFrameWarned = false;
  // touch driving (car mode)
  let gait = null, touch = null;
  function crushNearbyVehicles(ex, ez, rad, triggerBlast = false) {
    if (!world) return;
    const r2 = rad * rad;
    const tmp = {};
    for (const c of world.traffic || []) {
      world.road.at(c.s, tmp);
      const cx = tmp.x + Math.cos(tmp.th) * c.d, cz = tmp.z - Math.sin(tmp.th) * c.d;
      if ((cx - ex) * (cx - ex) + (cz - ez) * (cz - ez) < r2) {
        if (!c._crushed) {
          c._crushed = true; smash.ruin(smash.ofCar(c, true), triggerBlast);
          c._burnT = 26;
          c.v = 0;
          vfx.spawnDebris(cx, 0.7, cz, (cx - ex) * 2.2, (cz - ez) * 2.2, 10, true);
          if (triggerBlast) vfx.spawnExplosion(cx, 0.5, cz, 1.35);
        }
      }
    }
    if (roam && roam.garees) {
      for (const k of roam.garees) {
        world.road.at(k.s, tmp);
        const kx = tmp.x + Math.cos(tmp.th) * k.d, kz = tmp.z - Math.sin(tmp.th) * k.d;
        if ((kx - ex) * (kx - ex) + (kz - ez) * (kz - ez) < r2) {
          if (!k._crushed) {
            k._crushed = true; smash.ruin(smash.ofParked(k, true), triggerBlast);
            k._burnT = 26;
            vfx.spawnDebris(kx, 0.7, kz, (kx - ex) * 2.2, (kz - ez) * 2.2, 10, true);
            if (triggerBlast) vfx.spawnExplosion(kx, 0.5, kz, 1.35);
          }
        }
      }
    }
  }
  const spawnExplosion = (x, y, z, power = 1.2) => {
    vfx.spawnExplosion(x, y, z, power);
    crushNearbyVehicles(x, z, Math.max(6.5, power * 5.2), false);
    const d = Math.hypot(x - camera.position.x, z - camera.position.z);
    if (d < 65) camShake = Math.max(camShake, (1 - d / 65) * 0.45 * power);
  };

  // REAL DBZ KAMEHAMEHA VFX RIG (Charging Ki Orb + Blinding White Core + Volumetric Cyan Outer Wave + 5 Racing Energy Rings + Impact Sphere + Cyan PointLight!)
  const kameGroup = new THREE.Group();
  kameGroup.visible = false;
  const matKameCore = energyMat('core');
  const matKameOuter = energyMat('aura');
  const matKameRing = energyMat('ring');
  const kameOrb = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), matKameCore);
  const kameOrbAura = new THREE.Mesh(new THREE.SphereGeometry(1.9, 40, 28), matKameOuter);
  kameOrb.add(kameOrbAura);
  kameGroup.add(kameOrb);
  const kameBeamRoot = new THREE.Group();
  const kameCore = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1, 32, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), matKameCore);
  const kameOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 0.95, 1, 32, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), matKameOuter);
  const kameImpact = new THREE.Mesh(new THREE.SphereGeometry(2.8, 40, 28), matKameOuter);
  const kameImpactCore = new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 24), matKameCore);
  kameImpact.add(kameImpactCore);
  kameBeamRoot.add(kameCore, kameOuter, kameImpact);
  const kameRings = [];
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.10, 12, 48), matKameRing);
    kameBeamRoot.add(ring);
    kameRings.push(ring);
  }
  kameGroup.add(kameBeamRoot);
  const kameLight = new THREE.PointLight(0x38d8ff, 0, 58, 1.3);
  scene.add(kameGroup);

  const flashes = [kameLight]; for (const o of [...scene.children]) if (o.isPointLight) { flashes.push(o); scene.remove(o); }
  function localLights() {
    kameLight.position.copy(kameGroup.position); let best = null; for (const l of flashes) if (l.intensity > 0.5 && (!best || l.intensity > best.intensity)) best = l;
    if (best) { U.boomPos.value.copy(best.position); U.boomCol.value.copy(best.color).multiplyScalar(Math.min(best.intensity, 260) * 0.32); } else if (!extra || !extra.fest.shine(U.boomPos.value, U.boomCol.value)) U.boomCol.value.setRGB(0, 0, 0);      // no blast: a bonfire near by, a rocket's stars
  }
  // headlights of whatever the player drives, after dark
  const hlF = new THREE.Vector3();
  // when the power is cut whoever walks lights the way with the phone
  let pastLoad = 0;
  let torchYaw = 0; function torch(j) { let d = j.th - torchYaw; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); torchYaw += d * 0.14; U.hlOn.value += (0.85 - U.hlOn.value) * 0.1; hlF.set(Math.sin(torchYaw), -0.17, Math.cos(torchYaw)).normalize(); U.hlDir.value.copy(hlF); U.hlPos.value.set(j.x + hlF.x * 0.35, (j.y || 0) + 1.25, j.z + hlF.z * 0.35); }
  function headlights(x, y, z, yaw, on) { U.hlOn.value += ((on ? 1 : 0) - U.hlOn.value) * 0.2; if (!on) return; hlF.set(Math.sin(yaw), -0.10, Math.cos(yaw)).normalize(); U.hlDir.value.copy(hlF); U.hlPos.value.set(x + hlF.x * 1.6, y + 0.85, z + hlF.z * 1.6); }

  // Build High-Detail PBR Army Main Battle Tank & Real 3D GLB Armed Helicopters
  async function buildSpecialVehicles() {
    tankGroup = new THREE.Group(); tankTurret = new THREE.Group(); tankTurret.position.set(0, 1.78, -0.15); tankGroup.add(tankTurret); const dark = new THREE.MeshStandardNodeMaterial({ color: 0x191b1a, roughness: 0.85, metalness: 0.4 });
    const gear = (async () => { const G = await loadGear(); return (n, g, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(G.geo(n), G.mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); }; })();
    setTimeout(() => buildTank(tankGroup, tankTurret).catch((e) => console.warn('tank', e)), 2500);
    tankGroup.visible = false;
    scene.add(tankGroup);

    // Real 3D PBR AH-64 Apache Attack Gunship GLB (`gunship_heli.glb`) with spinning Main Rotor + Tail Rotor!
    const loadRealHeli = async (tintHex) => {
      const hg = new THREE.Group();
      let rot = null, tailRot = null;
      try {
        const gltf = await new GLTFLoader().loadAsync('assets/models/gunship_heli.glb?v=2');
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root), sz = box.getSize(new THREE.Vector3());
        const sc = 11.5 / Math.max(sz.z, sz.x, 1);
        root.scale.setScalar(sc);
        root.position.y = -box.min.y * sc;
        const tint = new THREE.Color(tintHex);
        root.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (o.material) {
              o.material = o.material.clone();
              o.material.roughness = Math.min(o.material.roughness ?? 0.5, 0.36);
              o.material.metalness = Math.max(o.material.metalness ?? 0.15, 0.42);
              if (tintHex !== 0xffffff) o.material.color.multiply(tint);
            }
          }
          if (o.name === 'Rotor') rot = o;
          else if (o.name === 'Back_Rotor') tailRot = o;
          else if (/rotor|blade/i.test(o.name) && !rot && !/back|tail/i.test(o.name)) rot = o;
        });
        hg.add(root);
      } catch {
        const hMat = new THREE.MeshStandardNodeMaterial({ color: tintHex, roughness: 0.38, metalness: 0.45 });
        const fuse = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.7, 5.2), hMat); fuse.position.y = 1.6; hg.add(fuse);
      }
      if (!rot) {
        rot = new THREE.Group(); rot.position.set(0, 2.9, 0.2);
        rot.add(new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.05, 0.32), dark), new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 10.5), dark));
        hg.add(rot);
      }
      hg.userData.tailRot = tailRot;
      hg.visible = false;
      scene.add(hg);
      return { hg, rot, tailRot };
    };
    const h1 = await loadRealHeli(0xffffff); heliGroup = h1.hg; heliRotor = h1.rot;
    const h2 = await loadRealHeli(0x98a6b8); enemyHeliGroup = h2.hg; enemyHeliRotor = h2.rot;

    // ------------------------------------------------------------------ Sports (Football, Cricket Ball, Bat Pickups), Jetpack Pickups, Held Weapons, Armoury Beacon
    const makeFootTex = () => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#18181a';
      for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) {
        g.beginPath(); g.arc(x + ((y / 32) % 2 ? 16 : 0), y, 9, 0, 6.283); g.fill();
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    footballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 12),
      new THREE.MeshStandardNodeMaterial({ map: makeFootTex(), roughness: 0.48 })
    );
    footballMesh.castShadow = true; footballMesh.visible = false; scene.add(footballMesh);

    cricketBallMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 10),
      new THREE.MeshStandardNodeMaterial({ color: 0x9b1014, roughness: 0.32, metalness: 0.08 })
    );
    cricketBallMesh.castShadow = true; cricketBallMesh.visible = false; scene.add(cricketBallMesh);

    const woodMat = new THREE.MeshStandardNodeMaterial({ color: 0xd4a86e, roughness: 0.62 });
    const gripMat = new THREE.MeshStandardNodeMaterial({ color: 0x1a1c20, roughness: 0.85 });
    const makeBatGroup = () => {
      const bg = new THREE.Group();
      gear.then((put) => put('bat', bg, 0, 0.68, 0, 0, 0, Math.PI)).catch(() => {});
      return bg;
    };
    const bagMat = new THREE.MeshStandardNodeMaterial({ color: 0x1c3a6e, roughness: 0.82 });
    for (const pk of sports?.pickups || []) {
      const g = new THREE.Group();
      const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.62, 6, 16).rotateX(Math.PI / 2).scale(1.15, 0.92, 1), bagMat); bag.position.y = 0.15; bag.castShadow = true; g.add(bag);
      const bat = makeBatGroup(); bat.position.set(0, 0.36, 0); bat.rotation.z = 0.35; g.add(bat);
      g.position.set(pk.x, 0.02, pk.z); g.visible = false; scene.add(g);
      batPickups.push({ g, bat, pk });
    }

    // Jetpack Pickups (FUSEES from src/ville.js)
    const jetMat = new THREE.MeshStandardNodeMaterial({ color: 0xd8dce0, roughness: 0.25, metalness: 0.85 });
    const glowCyan = new THREE.MeshBasicNodeMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
    for (const f of FUSEES) {
      const jg = new THREE.Group();
      gear.then((put) => put('jetpack', jg, 0, 0.62, 0.1)).catch(() => {});
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 24).rotateX(-Math.PI / 2), glowCyan);
      ring.position.y = 0.05; jg.add(ring);
      jg.position.set(f.x, 0.02, f.z); jg.visible = false; scene.add(jg);
      jetpackPickups.push({ g: jg, f });
    }

    // Shakti Armoury Door Beacon
    // (own material: drawn over the paving without z-fighting; it sits on the raised forecourt, not at road level)
    const beaconMat = glowCyan.clone(); beaconMat.depthWrite = false; beaconMat.polygonOffset = true; beaconMat.polygonOffsetFactor = -4; beaconMat.polygonOffsetUnits = -4;
    armouryBeacon = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.15, 40).rotateX(-Math.PI / 2), beaconMat);
    armouryBeacon.position.set(ARMOURY.doorX, 0.2, ARMOURY.doorZ);
    armouryBeacon.renderOrder = 2;
    armouryBeacon.visible = false;
    scene.add(armouryBeacon);

    // what the hero holds is drawn by cast.js
    heldBat = makeBatGroup(); heldBat.visible = false; scene.add(heldBat);
    heldGun = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.28), new THREE.MeshStandardNodeMaterial({ color: 0x181a1e, roughness: 0.25, metalness: 0.9 }));
    heldGun.visible = false; scene.add(heldGun);
    heldRpg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.15, 10).rotateX(Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x3b4830, roughness: 0.45, metalness: 0.45 }));
    heldRpg.visible = false; scene.add(heldRpg);
  }

  // Build traffic GLB pools synced to world.traffic + dynamic crash wrecks
  async function ensureVisualAssets() {
    // High-detail PBR CC0 classic motorcycle for the player's bike (glossy clearcoat + chrome)
    try {
      await loadBikes(); rxMesh = await bikeFleet(scene, 'rx', 1); rxMesh.meshes = [];      // (its size and its wreck; mounts.js draws the machine itself)
    } catch (e) { console.warn('bike', e.message); }
    // Exact 1-to-1 player vehicle meshes matching every stealable traffic vehicle type!
    const playerDefs = [
      ['suv',   '', 0, 'sedan'],
      ['auto',  '', 0, 'auto'],
      ['tempo', '', 0, 'auto'],
      ['lorry', '', 0, 'sedan'],
      ['tractor', '', 0, 'sedan'],
      ['mini', '', 0, 'hatch'],
      ['car',   '', 0, 'hatch'],
      ['sedan', '', 0, 'sedan'],
      ['taxi',  '', 0, 'sedan'],
      ['truck', 'assets/models/truck_tanker.glb',  6.8, 'sedan'],
      ['erick', '', 0, 'auto'],
      ['bus',   'assets/../../aaa/assets/models/st_bus.glb', 10.4, 'sedan'],
    ];
    const _white = new THREE.Color(1, 1, 1);
    const initFleetColors = (fl, n) => {
      if (!fl || fl.car || fl.two) return;
      for (const m of fl.meshes) {
        for (let ci = 0; ci < n; ci++) m.setColorAt(ci, _white);
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    };
    for (const [key, file, len, fb] of playerDefs) {
      try {
        playerCarMeshes[key] = CAR[key] ? await makeCars(scene, CAR[key], 1, { dirt: 0.35, door: true }) : await makeFleetGLB(scene, { file, length: len, yaw: 0, vehicle: true }, 1); if (playerCarMeshes[key].tint) playerCarMeshes[key].tint(0, WHITE);
      } catch {
        playerCarMeshes[key] = makeFleet(scene, fb, 1);
      }
      initFleetColors(playerCarMeshes[key], 1);
      for (const m of playerCarMeshes[key].meshes) m.visible = false;
    }
    try {
      crashWreckFleet = await makeCars(scene, 'saloon', 24);
      for (const k of ['car', 'sedan', 'suv', 'taxi']) parkedFleets[k] = await makeCars(scene, CAR[k], 16, { parked: true, dirt: 0.85 }); parkedCarFleet = parkedFleets.car;
    } catch (e) { console.warn('bridge parked', e); }
    const defs = [
      ['auto', '', 0, 24],
      ['tempo', '', 0, 12],
      ['lorry', '', 0, 8],
      ['tractor', '', 0, 6],
      ['trolley', '', 0, 7],
      ['mini', '', 0, 12],
      ['car', '', 0, 30],
      ['suv', '', 0, 16],
      ['sedan', '', 0, 24],
      ['taxi', '', 0, 16],
      ['moto', '', 0, 28],
      ['bullet', '', 0, 14],
      ['scoot', '', 0, 28],
      ['truck', 'assets/models/truck_tanker.glb', 6.8, 10],
      ['erick', '', 0, 14],
      ['bus', 'assets/../../aaa/assets/models/st_bus.glb', 10.4, 12],
    ];
    for (const [k, file, len, maxN] of defs) {
      try {
        trafficFleets[k] = CAR[k] ? await makeCars(scene, CAR[k], maxN) : BIKE[k] ? await bikeFleet(scene, BIKE[k], maxN, { moving: true }) : await makeFleetGLB(scene, { file, length: len, yaw: 0, vehicle: true }, maxN);
        initFleetColors(trafficFleets[k], maxN);
        for (const m of trafficFleets[k].meshes) m.visible = false;
      } catch (e) { console.warn('bridge traffic', k, e); }
    }
    await buildSpecialVehicles();
  }

  // ------------------------------------------------------------------ Initialize the REAL original game modules
  async function initGame() {
    if (initialized) return;
    initialized = true;

    // Reuse shared offscreen WebGL2 context + Ville from main.js so the rendered 3D city and ville.solids are 100% identical!
    const shared = getSharedVille ? getSharedVille() : null;
    let gl = shared && shared.gl ? shared.gl : null;
    if (!gl) {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = 16; offCanvas.height = 16;
      gl = offCanvas.getContext('webgl2', { antialias: false });
    }

    const Q = new URLSearchParams(location.search);
    world = new World();
    world.p.s = 815; world.p.d = 1.95; world.cruise = 12.5; world.p.v = 0;

    sound = new Sound();
    sound.world = world;
    sound.voixOn = true;
    sound.radioOn = true;
    let radioTimer = 0;
    sound.onRadio = (titre, station) => {
      const box = document.getElementById('radio-toast');
      if (!box) return;
      box.querySelector('span').textContent = station || 'Yavatmal FM';
      box.querySelector('b').textContent = titre || '';
      box.classList.add('on');
      clearTimeout(radioTimer);
      radioTimer = setTimeout(() => box.classList.remove('on'), 4200);
    };
    world.son = sound; hearing = ears = createHearing({ sound, vfx, kindOf: cle, life: getLife, toast: (station, title) => sound.onRadio(title, station) }); window.__ears = hearing;

    ville = (shared && shared.ville) ? shared.ville : hollowVille(gl);
    // Hook ville.destroyZone so Kamehameha, RPG, Tank & Gunship physically collapse & char 3D WebGPU buildings into rubble!
    if (ville && ville.destroyZone && !ville._hooked3d) {
      ville._hooked3d = true;
      const origDestroy = ville.destroyZone.bind(ville);
      ville.destroyZone = (wx, wz, r) => {
        origDestroy(wx, wz, r);
        const s = getSharedVille ? getSharedVille() : null;
        if (s && s.ville3d && s.ville3d.applyDestroyZone) s.ville3d.applyDestroyZone(wx, wz, r);
        spawnExplosion(wx, 2.2, wz, Math.min(2.8, Math.max(1.4, (r || 20) / 14)));
        brk.blast(wx, wz, Math.min(16, Math.max(6, (r || 18) * 0.7)));
        for (let k = 0; k < 3; k++) {
          const ang = k * 2.1, d = (r || 18) * 0.35;
          vfx.spawnDebris(wx + Math.cos(ang) * d, 2.5, wz + Math.sin(ang) * d, Math.cos(ang) * 7, Math.sin(ang) * 7, 10, true);
        }
      };
    }
    crash = new Crash({ gl, world, sound, Q });
    { const f = crash.bodyOfParked; crash.bodyOfParked = function (k) { const b = f.call(this, k), h = smash && smash.ofParked(k); b._tint = tintOfParked(k); b.kindWas = parkedKind(k); if (smash.any(h)) b.dm = h.dm; return b; }; }      // a parked car that is hit keeps its colour and the dents it already had
    shove(crash);
    crash.on = true; // ALWAYS enable full crash physics, vehicle HP, fire & explosions!
    score = new Score({ crash, hud: true });
    score.onEvent = (ev) => { if (ev && sound && sound.say) sound.say(ev, ev !== 'choc_leger'); };
    // the sparks' small change goes into the run before it is counted up
    { const end = score.finDePartie.bind(score); score.finDePartie = () => { score.total += smashScore; smashScore = 0; end(); }; }
    score.onFin = () => {
      world.p.s = (world.p.s + 140) % MAP.L;
      world.p.d = 1.95; world.p.v = 14;
      if (crash.pb) { crash.pb.s = world.p.s; crash.pb.d = world.p.d; }
    };

    // Populate Camera (8 modes) and Radio (5 stations + Music On/Off) dropdown menus
    const camMenu = document.getElementById('cam-menu');
    if (camMenu && !camMenu.children.length) {
      CAM_MODES.forEach((nom, i) => {
        const b = document.createElement('button');
        b.textContent = nom; b.dataset.cam = i;
        b.classList.toggle('on', i === 0);
        b.onclick = () => { setCamMode(i); camMenu.classList.remove('on'); };
        camMenu.appendChild(b);
      });
    }
    // the stations, and what is on now; a second press on the same station goes to its next song
    { const box = document.getElementById('radio-menu'), R = hearing.radio, go = () => { if (!sound.started) { sound.start(); sound.started = true; } }; R.changed = () => { if (!box) return; const L = [...R.stations, 'Radio off']; if (box.children.length !== L.length + 1) { box.innerHTML = ''; L.forEach((nom, i) => { const b = document.createElement('button'); b.textContent = b.dataset.r = nom; b.onclick = () => { go(); if (R.now === nom && i < L.length - 1) R.skip(); else R.pick(i < L.length - 1 ? i : -1); }; box.append(b); }); const n = document.createElement('button'); n.textContent = 'Next song'; n.onclick = () => { go(); R.skip(); }; box.append(n); } for (const b of box.children) b.classList.toggle('on', b.dataset.r === R.now); }; }

    // Hook crash.debris so EVERY car crash throws real 3D torn-off panels, bumpers, wheels & glass!
    if (crash && crash.debris) {
      const origDebris = crash.debris.bind(crash); let lastScrap = 0;
      crash.debris = (A, B, s, d, y, sev, vms, vmd) => {
        origDebris(A, B, s, d, y, sev, vms, vmd);
        if (active && sev > 1.8) {
          const a = {}; world.road.at(s, a);
          const wx = a.x + Math.cos(a.th) * d, wz = a.z - Math.sin(a.th) * d;
          const wy = Math.max(0.45, y || 0.65);
          const bvx = Math.sin(a.th) * (vms || 0) + Math.cos(a.th) * (vmd || 0);
          const bvz = Math.cos(a.th) * (vms || 0) - Math.sin(a.th) * (vmd || 0);
          if (performance.now() - lastScrap > 220) { lastScrap = performance.now(); vfx.spawnDebris(wx, wy, wz, bvx, bvz, Math.min(5, Math.round(sev * 0.35)), false); }
          const two = [A, B].some((X) => X && X.ref && TWO.test(cle(X.ref)));
          for (let k = 0; k < Math.min(16, sev * 1.6); k++) vfx.spawnSpark(wx, wy, wz, bvx * 0.4 + (Math.random() - 0.5) * 9, 1.5 + Math.random() * 4, bvz * 0.4 + (Math.random() - 0.5) * 9, 0.35 + Math.random() * 0.4);
          if (sev > 4.0) {
            if (sev > 13 && !two) vfx.spawnFire(wx, wy + 0.3, wz, bvx * 0.15, 3.2, bvz * 0.15, Math.min(3.0, sev * 0.17), 0.6);
            vfx.spawnSmoke(wx, wy + 0.8, wz, bvx * 0.1, 3.4, bvz * 0.1, Math.min(3.8, sev * 0.3), 1.9);
          }
          if (sev > 17.0 && !two) {
            spawnExplosion(wx, wy + 0.2, wz, Math.min(2.0, sev * 0.11));
          } else if (sev > 6) {
            camShake = Math.max(camShake, Math.min(0.45, sev * 0.04));
          }
        }
      };
    }
    // Hook crash.spark so every metal grind, wall hit & crash spawns AAA volumetric sparks + Smash Score!
    const origSpark = crash.spark.bind(crash);
    crash.spark = (x, y, z, vx, vz, sp) => {
      origSpark(x, y, z, vx, vz, sp);
      if (active) {
        vfx.spawnSpark(x, y, z, (vx || 0) + (Math.random() - 0.5) * 6, 3.0 + Math.random() * 5, (vz || 0) + (Math.random() - 0.5) * 6, 0.35 + Math.random() * 0.3);
        if (sp > 2.5) addSmashPoints(Math.round(sp * 18), 'CRASH');
      }
    };

    acteurs = new Acteurs(gl);
    rx100 = new Rx100(gl);
    sports = new Sports(gl);
    weapons = new Weapons(gl);
    forces = new Forces(gl);
    fixes = new MotosFixes();
    crash.fixes = fixes;
    fixes.ctx = {
      crash,
      son: (nom, gain) => { if (sound.pret) sound.play(nom, { gain }); },
      etincelles: (x, y, z, vx, vz, s) => { for (let i = 0; i < 3; i++) crash.spark(x, y, z, vx, vz, s); },
    };

    // Pass our Three.js WebGPU canvas as `canvas` so roam.souris() (mouse-orbit + click-to-punch/shoot) works natively!
    roam = new Roam({ world, ville, acteurs, rx100, sound, canvas: domCanvas, keys, crash, fixes, sports, weapons, forces });
    // One is thrown off the machine one rides, and once. When a bike broke in a crash the game asked twice; the second time the hero was on foot already, and it
    // "got out" of the own car instead: a jump across the town to Postal Ground, where that car stands. And a machine that breaks elsewhere throws nobody off.
    { const key = roam.touche.bind(roam); roam.touche = (e) => { if (e.key !== 'g' && e.key !== 'G') key(e); }; }      // (G gets one off the machine, below; in the game of src/ it also ended the free roam, and everything stood still)
    { const off = roam.descendre.bind(roam), fall = roam.chuter.bind(roam), broke = roam.wreckVehicle.bind(roam);
      roam.descendre = (force) => { if (roam.mode === 'moto' || roam.mode === 'auto') off(force); };
      roam.chuter = (f) => { if (roam.mode === 'moto') fall(f); };
      roam.wreckVehicle = (v, two) => { const m = roam.mode; if (v === (m === 'moto' ? roam.moto : m === 'auto' ? roam.auto : null)) { broke(v, two); return; } roam.mode = 'pied'; try { broke(v, two); } finally { roam.mode = m; } if (two) { v.tombee = true; v.penche = -1.32; } }; }
    smash = createSmash({ crash, world, vfx, play: (n, gain) => { if (hearing) hearing.ears.play(n, { gain }); }, sizeOf, keyOf: cle, parkedKey: (k) => 'parked-' + parkedKind(k) });
    wrecks.warm({ rx: rxMesh, ...Object.fromEntries(Object.entries(parkedFleets).map(([k, f]) => ['parked-' + k, f])), ...trafficFleets });
    // punches, kicks and the bat also knock over the street furniture in front of the hero
    { const origFrapper = roam.frapper.bind(roam);
      roam.frapper = (type) => { const j = roam.j, before = j && j.action; origFrapper(type); if (roam.mode === 'pied' && j && j.action && j.action !== before) { brk.strike(j.x, j.z, j.th, j.action.type); smash.melee(j, j.action.type, j.action.dur * 0.46); } }; }

    // Hook wreckVehicle, gunship.blast, crash.explosion & weapons.explode for MASSIVE AAA fireballs!
    const origWreck = roam.wreckVehicle.bind(roam);
    roam.wreckVehicle = (v, isMoto) => {
      if (!isMoto && v.crashBody) smash.ruin(v.crashBody);
      origWreck(v, isMoto);
      spawnExplosion(v.x, (v.hy || 0) + 0.5, v.z, isMoto ? 1.15 : 1.75);
    };
    if (roam.gun && roam.gun.blast) {
      const origBlast = roam.gun.blast.bind(roam.gun);
      roam.gun.blast = (x, y, z, R, k, ...rest) => {
        origBlast(x, y, z, R, k, ...rest);
        spawnExplosion(x, Math.max(0.4, y || 0.8), z, Math.max(1.2, (R || 9) / 5.5));
      };
    }
    if (crash && crash.explosion) {
      const origCExp = crash.explosion.bind(crash);
      crash.explosion = (b, ...rest) => {
        origCExp(b, ...rest);
        if (b) {
          const a = {}; world.road.at(b.s, a);
          spawnExplosion(a.x + Math.cos(a.th) * b.d, Math.max(0.5, b.y || 0.6), a.z - Math.sin(a.th) * b.d, 1.85);
        }
      };
    }
    if (weapons && weapons.explode) {
      const origWExp = weapons.explode.bind(weapons);
      weapons.explode = (...args) => {
        origWExp(...args);
        if (typeof args[0] === 'number' && typeof args[2] === 'number') spawnExplosion(args[0], args[1] || 1, args[2], 1.8);
      };
    }

    // GTA carjacking metadata: preserves the EXACT GLB model key of whatever vehicle you saw in traffic!
    roam.aspectDe = (c) => {
      if (c._crushed || (c.body && c.body.explose)) return null;      // a burnt-out wreck cannot be driven away
      const g = genre(c);
      if (g === 'moto') return { genre: 'moto', glbKey: 'moto', nom: 'motorcycle' };
      const k = cle(c), M = MAKE[k] || MAKE.car; return { genre: M[1], glbKey: k, nom: M[0], len: M[2], max: M[3], open: !!(seatsOf(k) && trafficFleets[k].info.seats.length), paint: paintOf(c), deco: c._deco };
    };

    { const near = roam.vehiculeProche.bind(roam), take = roam.voler.bind(roam);
      const NAMES = { car: 'hatchback', sedan: 'sedan', suv: 'SUV', taxi: 'taxi' }, asSeen = (h) => { if (h && h.garee) { const kind = parkedKind(h.garee); h.asp = { genre: 'car', glbKey: kind, nom: NAMES[kind], len: 0.9, paint: tintOfParked(h.garee) }; } return h; };      // a parked car that is taken is the very car that stood there
      roam.vehiculeProche = () => { const g = roam.garees; if (!g || !g.some((k) => k._crushed)) return asSeen(near()); roam.garees = g.filter((k) => !k._crushed); try { return asSeen(near()); } finally { roam.garees = g; } };
      // a dented car that is taken stays dented
      roam.voler = (h) => { const b = h.garee ? smash.ofParked(h.garee) : smash.ofCar(h.c); take(h); if (b && b.dm.any && h.asp.genre !== 'moto' && roam.auto.crashBody) roam.auto.crashBody.dm = b.dm; }; }

    mounts = roam.mounts = createMounts({ scene, roam, brk, solid: () => solid || { shift() {} }, play: (n, o) => hearing.play(n, o) });

    // Keyboard listeners matching src/main.js (+ R for Radio, V for 8 Cameras, G Walk, B RX100, C Car Smash)
    // roam.js may handle the key first and close the shop, so note its state in the capture phase, before any handler runs
    let shopWasOpen = false;
    addEventListener('keydown', () => { shopWasOpen = !!(roam && roam.weapons && roam.weapons.shopOpen); }, true);
    addEventListener('keydown', (e) => {
      if (!active) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (shopWasOpen) return;      // the shop was open: Escape / E close it (roam.touche), nothing else
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (onPause) onPause(); else stop(); return; }
      if ((e.key === 'r' || e.key === 'R') && !e.repeat) { nextRadio(); return; }
      if ((e.key === 'v' || e.key === 'V') && !e.repeat) { cycleCam(); return; }
      if ((e.key === 'h' || e.key === 'H') && (carMode || roam.mode === 'moto' || roam.mode === 'auto')) { hearing.honk(); return; }
      if ((e.key === 'b' || e.key === 'B') && !e.repeat) { if (document.body.classList.contains('bikecheat')) exitCarMode('moto'); else if (street) street.tools.hint('The bike button is a cheat now', 'Turn it on in the upper left corner', 4); return; }
      if ((e.key === 'g' || e.key === 'G') && !e.repeat) {
        if (carMode) exitCarMode(null);
        else if (roam.mode !== 'pied') roam.descendre();
        return;
      }
      if ((e.key === 'c' || e.key === 'C') && !e.repeat && carMode) {
        crash.on = !crash.on;
        return;
      }
      keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      if (!sound.started) { sound.start(); sound.started = true; }
    });
    addEventListener('keyup', (e) => {
      keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    addEventListener('blur', () => keys.clear());
    domCanvas.addEventListener('pointerdown', (e) => {
      if (active && !sound.started) { sound.start(); sound.started = true; }
    });
    hearing.join(roam, world, crash);
    // the throttle button of the bikes, cars and the tank counts as pushing the stick forwards
    { const read = roam.entrees.bind(roam); roam.entrees = () => { const e = read(); if (pad.gas && ['moto', 'auto', 'tank'].includes(roam.mode)) e.av = 1; if (touch) touch.mix(e); if (extra) extra.pad.mix(e); return gait.filter(board ? board.steer(e) : e); }; gait = createGait(roam); roam.gait = gait; roam.climber = createClimb(roam, { sound: (n) => { if (hearing) hearing.play(n, { x: roam.j.x, y: (roam.j.y || 0) + 1, z: roam.j.z, gain: 0.5, rate: 0.94 + Math.random() * 0.12 }); } }); createChase(roam);
      keep = roam.keep = createKeep({ roam, world, mounts, hearing, size: (k) => (playerCarMeshes[k] && playerCarMeshes[k].size) || [1.9, 1.8, 4.6], busy: () => carMode || !!(street && street.quiet) });
      board = roam.board = createBoard({ roam, mounts, brk, actors: actorRenderer, play: (n, o) => hearing.play(n, o), seatsOf, meshOf: (k) => playerCarMeshes[k], keyOf: (c) => cle(c), tone: (c) => paintOf(c) }); mounts.doorOf = (v) => { const f = playerCarMeshes[(v.look && v.look.glbKey) || 'suv']; return (f && f.door) || null; };
      skids = createSkids(scene, { floor: mounts.floor, soft: (x, z) => maidanAt(x, z) > 0 }); { const own = crash.addSkid; crash.addSkid = function (x0, z0, x1, z1, w, a, kind) { own.call(this, x0, z0, x1, z1, w, a, kind); skids.strip(x0, z0, x1, z1, w, a, a, kind === 0 ? 0 : kind === 3 ? 2 : 1); }; }
      tricks = roam.tricks = createTricks({ roam, mounts, crash, world, skids, brk, play: (n, o) => hearing.play(n, o), honk: (c) => hearing.honkOf(c, 0.8), throwRiders, isTwo: (c) => TWO.test(cle(c)), hud: { live: (...a) => hud.live(...a), score: (...a) => hud.score(...a) } });
      // steps are heard when a foot really comes down, not every so many metres
      const say = roam.fx.bind(roam); roam.fx = (f, o) => (gait.on && (f === 'pas' || f === 'pas_terre') && o && (o.gain === 0.42 || o.gain === 0.26) && actorRenderer.stepping() ? null : say(f, o)); }

    await ensureVisualAssets();
    window.__gameRoam = roam;
    window.__world = world;
    window.__crash = crash; slim(crash, (c) => TWO.test(cle(c)));
  }

  async function start() {
    if (active) return;
    await initGame();
    active = true;
    controls.enabled = false;
    document.body.classList.add('libre');
    // Start directly inside Postal Ground facing Samata Pravesh gate with RX100 & car (exact original game!)
    await roam.entrer(null, true);
    // phones and tablets: the on-screen controls, as in the original (joystick on foot, gestures and NOS in the car)
    if (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0) { document.body.classList.add('touch-ui'); const tb = document.getElementById('touch-btn'); if (tb) tb.classList.add('on'); }
    brk.clear();
    if (getProps) brk.setProps(street ? getProps().concat(street.props) : getProps());
    if (getWorldBreakables) brk.setWorld(getWorldBreakables());
    solidify(true); brkLast.car = brkLast.moto = brkLast.auto = brkLast.tank = null;
    onToggle(true);
  }

  function stop() {
    if (!active) return;
    active = false;
    hideRoadLife(); if (street) street.stop();
    if (tricks) tricks.reset(); if (board) board.reset(); if (mounts) mounts.reset(); brk.reset();      // back to the showcase: every prop stands where it was
    wrecks.clear(); debrisIM.count = 0; if (touch) touch.release(); carCam.heading = null;
    carMode = false;
    controls.enabled = true;
    document.body.classList.remove('libre', 'carmode');
    if (roam) {
      roam.actif = false;
      roam.hud.classList.remove('on');
      if (roam.invite) roam.invite.classList.remove('on');
      roam.son(0.016);
    }
    actorRenderer.resetFrame(0.016); actorRenderer.commit();
    if (rxMesh) for (const m of rxMesh.meshes) m.visible = false;
    for (const fl of Object.values(playerCarMeshes)) if (fl) for (const m of fl.meshes) m.visible = false;
    if (tankGroup) tankGroup.visible = false;
    if (heliGroup) heliGroup.visible = false;
    if (enemyHeliGroup) enemyHeliGroup.visible = false;
    if (footballMesh) footballMesh.visible = false;
    if (cricketBallMesh) cricketBallMesh.visible = false;
    if (armouryBeacon) armouryBeacon.visible = false;
    if (heldBat) heldBat.visible = false;
    if (heldGun) heldGun.visible = false;
    if (heldRpg) heldRpg.visible = false;
    for (const b of batPickups) b.g.visible = false;
    for (const jp of jetpackPickups) jp.g.visible = false;
    for (const f of Object.values(parkedFleets)) for (const m of f.meshes) m.visible = false;
    for (const f of Object.values(trafficFleets)) if (f) for (const m of f.meshes) m.visible = false;
    kameGroup.visible = false;
    kameLight.intensity = 0;
    onToggle(false);
  }

  // 8 Original Camera Modes ('Chase', 'Far chase', 'Low chase', 'Bonnet', 'Bumper', 'Cinematic', 'Drone', 'Explore')
  function setCamMode(idx) {
    camModeIdx = ((idx % CAM_MODES.length) + CAM_MODES.length) % CAM_MODES.length;
    const nom = CAM_MODES[camModeIdx];
    const isExplore = nom === 'Explore';
    controls.enabled = isExplore;
    if (roam) roam.zoom = nom === 'Far chase' ? 1.6 : 1.0;
    const btn = document.getElementById('cam-btn');
    if (btn) btn.textContent = nom;
    for (const b of document.querySelectorAll('#cam-menu button')) b.classList.toggle('on', Number(b.dataset.cam) === camModeIdx);
  }
  // through the hero's own eyes: where the head was in the last picture, seen from the body, so that it neither lags behind nor shakes
  const bars = () => roam.mode === 'moto' || (roam.mode === 'auto' && !!(roam.auto.look && roam.auto.look.open));      // bars to hold, not a wheel behind a bonnet: one looks further down, through a wider lens
  const eyeAt = { x: 0, y: 1.6, z: 0.1, mode: '', roll: 0, pitch: 0 }, HEAD = new THREE.Vector3(), LOOK = new THREE.Vector3(); function eyes(cam, v, dt, sx, sy) {
    const m = roam.mode; if (!['pied', 'moto', 'auto'].includes(m) || roam.message || !actorRenderer.people.joint(actorRenderer.hero, 'head', HEAD)) return false; const foot = m === 'pied', y0 = foot ? v.y || 0 : v.hy || 0, s = Math.sin(v.th), c = Math.cos(v.th), P = eyeAt.at || { x: v.x, z: v.z, y: y0, s, c }, dx = HEAD.x - P.x, dz = HEAD.z - P.z, lx = dx * P.c - dz * P.s, lz = dx * P.s + dz * P.c, ly = HEAD.y - P.y; if (Math.hypot(lx, lz) > 2.4 || ly < -0.4 || ly > 3) { eyeAt.at = { x: v.x, z: v.z, y: y0, s, c }; return false; }
    const k = eyeAt.mode !== m ? 1 : 1 - Math.exp(-dt * (foot ? 16 : 9)); eyeAt.mode = m; eyeAt.x += (lx - eyeAt.x) * k; eyeAt.y += (ly - eyeAt.y) * k; eyeAt.z += (lz - eyeAt.z) * k; eyeAt.at = { x: v.x, z: v.z, y: y0, s, c };
    const free = roam.cam.libre > 0 || foot ? 1 : 0, d = roam.cam.yaw - v.th, off = d - Math.PI * 2 * Math.round(d / Math.PI / 2); eyeAt.off = foot ? off : (eyeAt.off || 0) + (off * free - (eyeAt.off || 0)) * Math.min(1, dt * 7); const yaw = v.th + eyeAt.off, want = clampN(-(roam.cam.pitch - 0.16), -1.2, 1.1) * (foot || free ? 1 : 0.0) - (foot || free ? 0 : m === 'moto' ? 0.37 : bars() ? 0.29 : 0.05); eyeAt.pitch += (want - eyeAt.pitch) * Math.min(1, dt * 16); eyeAt.roll += ((m === 'moto' ? (v.penche || 0) * 0.55 : 0) - eyeAt.roll) * Math.min(1, dt * 9);
    const cp = Math.cos(eyeAt.pitch), sp = Math.sin(eyeAt.pitch), fx = Math.sin(yaw) * cp, fz = Math.cos(yaw) * cp, ex = v.x + eyeAt.x * c + eyeAt.z * s, ez = v.z - eyeAt.x * s + eyeAt.z * c; const fwd = m === 'moto' ? -0.09 : 0.03, up = m === 'moto' ? 0.12 : bars() ? 0.05 : 0.085; camera.position.set(ex + Math.sin(yaw) * fwd + sx * 0.4, y0 + eyeAt.y + up + sy * 0.4, ez + Math.cos(yaw) * fwd); LOOK.set(camera.position.x + fx * 25, camera.position.y + sp * 25, camera.position.z + fz * 25); camera.lookAt(LOOK); camera.rotateZ(-eyeAt.roll); controls.target.copy(LOOK); return true;
  }
  const clampN = (x, a, b) => Math.min(b, Math.max(a, x)); function cycleCam() { setCamMode(camModeIdx + 1); }

  function nextRadio() {
    if (!sound) return;
    if (!sound.started) { sound.start(); sound.started = true; }
    hearing.radio.next();
  }

  // True 1-to-1 Original Car Mode (roam.actif = false, world.libre = false, 120Hz world.step + crash.step + Score!)
  async function enterSmashMode() {
    if (!active) await start();
    if (!roam) return;
    if (carMode) { exitCarMode(null); return; }
    if (ways && ways.away.on) ways.home({ x: 0, z: 0 });      // the run is driven on the loop round the Postal Ground
    carMode = true; if (touch) touch.release(); if (street) street.stop();
    roam.actif = false;
    roam.hud.classList.remove('on');
    if (roam.invite) roam.invite.classList.remove('on');
    document.body.classList.remove('libre');
    document.body.classList.add('carmode');
    world.libre = false;
    world.p.s = 815; world.p.d = 1.95; world.p.v = 16; world.p.yaw = 0;
    crash.on = true;
    if (crash.reset) crash.reset(); score.serie = null; score.total = score.vu = 0; score.remVues = crash.stats.remises; smashScore = 0;
    const sb = document.getElementById('smash-btn');
    if (sb) { sb.textContent = 'Walk (G)'; sb.classList.add('on'); }
    if (!sound.started) { sound.start(); sound.started = true; }
  }

  async function exitCarMode(vehicule = null) {
    if (carMode && crash && crash.playerDyn) { try { crash.replace(); } catch (e) { console.warn('replace', e); } crash.playerDyn = false; }      // getting out in the middle of a crash: roam.entrer() refuses while the wreck still tumbles
    carMode = false; if (touch) touch.release(); if (crash) crash.fadePhase = crash.fade = 0; fadeOut(); { const f = document.getElementById('fin'); if (f) f.classList.remove('on'); }
    document.body.classList.remove('carmode');
    document.body.classList.add('libre');
    const sb = document.getElementById('smash-btn');
    if (sb) { sb.textContent = 'Car Mode'; sb.classList.remove('on'); }
    if (roam) await roam.entrer(vehicule, false);
  }

  // the wreck is towed away in the dark: the crash module says how dark
  let dimmed = false; function fadeOut() { const f = document.getElementById('fade'), k = crash ? crash.fade : 0; if (!f || (!(k > 0) && !dimmed)) return; dimmed = k > 0; f.style.transition = dimmed ? 'none' : ''; f.style.opacity = dimmed ? k : ''; }

  function addSmashPoints(pts, label = 'SMASH') {
    if (!pts) return;
    smashCombo = Math.min(12, smashCombo + 1);
    smashComboT = 3.5;
    smashScore += pts * smashCombo;
    const el = document.getElementById('smash-score');
    if (el) {
      el.innerHTML = `<b>${smashScore.toLocaleString('en-IN')}</b><span>${label} ×${smashCombo}</span>`;
      el.classList.add('on');
    }
  }

  // Live Rotating GTA Minimap (shows real Yavatmal roads, Postal Ground, player, vehicles & police!)
  let mapCanvas = null, mapCtx = null; const _t2 = {}, tmpAt2 = (s) => { world.road.at(s, _t2); return _t2; };
  function drawMinimap() {
    if (!active || !roam) return;
    if (!mapCanvas) { mapCanvas = document.getElementById('minimap'); if (mapCanvas) mapCtx = mapCanvas.getContext('2d'); }
    if (!mapCtx) return;
    const W = mapCanvas.width, H = mapCanvas.height, cx = W / 2, cy = H / 2, scale = 0.72;
    const rep = carMode ? (() => {
      const a = {}; world.road.at(world.p.s, a);
      return { x: a.x + Math.cos(a.th) * world.p.d, z: a.z - Math.sin(a.th) * world.p.d, th: a.th + (world.p.yaw || 0), police: [] };
    })() : roam.repere();
    { const st = document.getElementById('street-name'); if (st) { const n = Math.hypot(rep.x, rep.z) < 78 ? 'Samata Maidan' : MAP.away ? (cityNames ? cityNames.here(rep.x, rep.z) : 'Yavatmal') : ((q) => (Math.hypot(tmpAt2(world.p.s).x - rep.x, tmpAt2(world.p.s).z - rep.z) < 70 ? q[2] : 'Yavatmal'))(streetAt(world.p.s)); if (st.textContent !== n) st.textContent = n; } }
    if (minimap(mapCanvas, mapCtx, rep, carMode) !== false) return;
    mapCtx.clearRect(0, 0, W, H);
    mapCtx.fillStyle = '#181410'; mapCtx.fillRect(0, 0, W, H);
    mapCtx.save();
    mapCtx.translate(cx, cy);
    mapCtx.rotate(rep.th);
    // Draw driving loop road
    mapCtx.strokeStyle = 'rgba(255,220,140,0.45)'; mapCtx.lineWidth = 4;
    mapCtx.beginPath();
    for (let i = 0; i < MAP.n; i += 4) {
      const dx = (MAP.route[i * 3] - rep.x) * -scale, dz = (MAP.route[i * 3 + 1] - rep.z) * -scale;
      if (i === 0) mapCtx.moveTo(dx, dz); else mapCtx.lineTo(dx, dz);
    }
    mapCtx.closePath(); mapCtx.stroke();
    // Postal Ground circle/box at origin
    mapCtx.fillStyle = 'rgba(130,175,95,0.38)';
    mapCtx.fillRect((-65 - rep.x) * -scale, (-65 - rep.z) * -scale, -130 * scale, -130 * scale);
    // Parked RX100 / Car / Police dots
    const dot = (o, col, r = 3.5) => { if (!o) return; mapCtx.fillStyle = col; mapCtx.beginPath(); mapCtx.arc((o.x - rep.x) * -scale, (o.z - rep.z) * -scale, r, 0, 6.283); mapCtx.fill(); };
    dot(rep.moto, '#ff5555', 4);
    dot(rep.auto, '#ffffff', 4);
    dot(rep.tank, '#70c060', 5);
    for (const p of rep.police || []) dot(p, '#38bdf8', 3.5);
    mapCtx.restore();
    // Player arrow at center
    mapCtx.fillStyle = '#ffb838';
    mapCtx.beginPath(); mapCtx.moveTo(cx, cy - 6); mapCtx.lineTo(cx + 4.5, cy + 5); mapCtx.lineTo(cx, cy + 2.5); mapCtx.lineTo(cx - 4.5, cy + 5); mapCtx.closePath(); mapCtx.fill();
    const stEl = document.getElementById('street-name');
    if (stEl) {
      const dPg = Math.hypot(rep.x, rep.z);
      stEl.textContent = dPg < 78 ? 'Samata Maidan · Postal Ground' : (streetAt ? (streetAt(world.p.s)?.nom || 'B C Mor Marg, Yavatmal') : 'B C Mor Marg');
    }
  }

  let ridN = 0; const REACH = TOUCH ? 42 : 62;      // how far off passengers are drawn
  // a rider leaves the saddle in the pose he rode in: seat under him, knees forward, hands on the bars (points in the road's frame: across, up, along)
  function sitDown(r, dir, back) {
    const P = r.P, k = r.h / 1.68, hx = (P[0] + P[3]) / 2, hy = (P[1] + P[4]) / 2, hz = (P[2] + P[5]) / 2, set = (i, x, y, z) => { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }, B = back ? -0.42 * dir : 0, seat = 0.86;
    for (let i = 0; i < 6; i++) { const up = P[i * 3 + 1] - hy; set(i, P[i * 3], seat + up * 0.97, hz + B + (P[i * 3 + 2] - hz) + dir * up * 0.16); }
    for (const [hip, kn, an, sh, el, ha] of [[0, 10, 11, 3, 6, 7], [1, 12, 13, 4, 8, 9]]) {
      const sd = Math.sign(P[hip * 3] - hx) || 1, X = P[hip * 3], Z = P[hip * 3 + 2], sx = P[sh * 3], sy = P[sh * 3 + 1], sz = P[sh * 3 + 2];
      set(kn, X + sd * 0.10 * k, seat - 0.10 * k, Z + dir * 0.40 * k); set(an, X + sd * 0.09 * k, seat - 0.50 * k, Z + dir * 0.27 * k); set(el, sx + sd * 0.08 * k, sy - 0.20 * k, sz + dir * 0.17 * k); set(ha, sx + sd * 0.06 * k, sy - 0.26 * k, sz + dir * 0.41 * k);
    }
  }
  // a hard knock empties an open vehicle: those who sat there tumble out at the side (there is a roof over them), after a light one they stay where they are
  function spill(c, k) {
    if (c._thrown) return; const b = crash.bodies.find((q) => q.ref === c), S = seatsOf(k), D = b && b.dm, sum = D ? (D.front || 0) + (D.rear || 0) + (D.left || 0) + (D.right || 0) : 9; if (b && sum < 0.22 && !b.explose && Math.abs(b.roll || 0) < 0.5 && !(b.R && b.R[4] < 0.8)) return;
    c._thrown = true; const id = c._rid || (c._rid = ++ridN), vs = b ? b.vs || 0 : 0, vd = b ? b.vd || 0 : 0, v = Math.hypot(vs, vd) || 1; let n = 0;
    for (const m of actorRenderer.aboard(S, id)) { if (n++ > 3) break; const dir = c.dir || 1, key = 3e6 + id * 12 + m.i; world.pietons.push({ k: key, s: (b ? b.s : c.s) + m.s.z * dir, d: (b ? b.d : c.d) + m.s.x * dir, y: 0.5, h: 1.66, seed: m.seed, vel: 0, t0: (world._tGen || 0) + (world.tTrafic || 0), perso: +m.look.slice(5) });
      const r = world.projeter(key, vs * 0.7 + (Math.random() - 0.5) * 3, vd * 0.7 + (Math.random() - 0.5) + Math.sign(m.s.x || (n % 2 ? 1 : -1)) * dir * (2.4 + Math.random() * 1.2), 0.7 + Math.min(0.9, v * 0.05) + Math.random() * 0.5, { ns: vs / v, nd: vd / v, v, bas: 0.35, cote: Math.random() * 2 - 1 }); if (r) { r.look = m.look; r.who = m.key; sitDown(r, dir, false); } }
  }
  // a rider of the story goes over, side: which way
  function knock(c, side = 1) { const b = crash.bodyOf(c); Object.assign(b, { feuZ: 0, feuT: 0, smoke: 0, casse: false, _kicked: true, sleep: false }); b.vd += side * 2.6; b.vy += 0.6; throwRiders(c); hearing.play('crash_small', { gain: 0.8 }); }
  function throwRiders(c) {
    const k = cle(c); if (seatsOf(k)) return spill(c, k); if (c._thrown || !TWO.test(k)) return; c._thrown = true; const id = c._rid || (c._rid = ++ridN), R = actorRenderer.riderOf(id), b = crash.bodies.find((q) => q.ref === c) || {}, vs = b.vs ?? c.v ?? 0, vd = b.vd ?? 0, v = Math.hypot(vs, vd) || 1;
    for (const [who, look] of [['r', R.look], ['b', R.back]]) if (look) {
      const key = 2e6 + id * 2 + (who === 'b' ? 1 : 0); world.pietons.push({ k: key, s: c.s, d: c.d, y: 0.45, h: 1.68, seed: R.s, vel: 0, t0: (world._tGen || 0) + (world.tTrafic || 0), perso: +look.slice(5) });
      const r = world.projeter(key, vs * 0.8 + (Math.random() - 0.5) * 2, vd * 0.8 + (Math.random() - 0.5) * 2, 1.6 + Math.min(3.5, v * 0.16) + Math.random(), { ns: vs / v, nd: vd / v, v, bas: 0.35, cote: Math.random() * 2 - 1 }); if (r) { r.look = look; r.who = who + id; sitDown(r, c.dir || 1, who === 'b'); }
    }
  }
  // ------------------------------------------------------------------ Per-frame 1-to-1 sync to Three.js WebGPU
  const tmpAt = {};
  let smokeTimer = 0;
  // ---- the original game's road pedestrians and its ragdolls (pedestrians knocked over), drawn as the old pietons3d.js did
  const tmpP = {}, eyeP = [0, 0, 0];
  function drawRoadLife() {
    if (!world) return; const time = (world._tGen || 0) + (world.tTrafic || 0), c = camera.position, R2 = 95 * 95; eyeP[0] = c.x; eyeP[1] = c.y; eyeP[2] = c.z; actorRenderer.eye = active && roam && !carMode ? [roam.j.x, (roam.j.y || 0) + 1.6, roam.j.z] : null;
    for (const e of world.pietons) {
      if (e.plat) continue; const s = e.s + e.vel * (time - e.t0), dl = e.lat ? e.d0 + e.lat * (time - e.t0) : e.d; world.road.at(s, tmpP);
      const x = tmpP.x + Math.cos(tmpP.th) * dl, z = tmpP.z - Math.sin(tmpP.th) * dl; if ((x - c.x) ** 2 + (z - c.z) ** 2 > R2) continue;
      actorRenderer.walker(e, x, e.y || 0, z, e.turn ?? tmpP.th + (e.lat ? (e.lat > 0 ? Math.PI / 2 : -Math.PI / 2) : e.vel < 0 ? Math.PI : 0), Math.abs(e.vel || e.lat || 0));
    }
    for (const r of world.ragdolls) {
      if (!r.P) continue; world.road.at(r.s, tmpP); const x = tmpP.x + Math.cos(tmpP.th) * r.d, z = tmpP.z - Math.sin(tmpP.th) * r.d; if ((x - c.x) ** 2 + (z - c.z) ** 2 < R2) actorRenderer.thrown(r, x, z, tmpP.th);
    }
  }
  function hideRoadLife() {}

  // Car Smash mode: the car knocks pedestrians over. In the original this lived in casse.js (pietons/renverser), which the new
  // game does not run, so the car went straight through people. Same contact box and launch speeds as the original.
  const CAR_DL = 2.30, CAR_DW = 0.92, ppList = [];
  let hitSeed = 12345, hitSnd = 0;
  const hitRnd = () => { hitSeed = (Math.imul(hitSeed, 1664525) + 1013904223) | 0; return (hitSeed >>> 0) / 4294967296; };
  function hitPedestrians(dt) {
    hitSnd += dt;
    const p = world.p;
    if (!(p.v > 2)) return;
    const cy = Math.cos(p.yaw || 0), sy = Math.sin(p.yaw || 0), time = (world._tGen || 0) + (world.tTrafic || 0);
    const L = world.pietonsProches(time, ppList);
    for (let i = L.length - 1; i >= 0; i--) {
      const e = L[i], ds = e.sn - p.s, dd = e.d - p.d;
      if (ds > 5 || ds < -5 || dd > 5 || dd < -5) continue;
      const r = -ds * sy + dd * cy;
      if (Math.abs(ds * cy + dd * sy) > CAR_DL + 0.22 || Math.abs(r) > CAR_DW + 0.22 || Math.abs((e.y || 0) - (world.sol ? world.sol(p.s, p.d) : 0)) > 1.3) continue;
      const vs = p.v * cy, vd = p.v * sy, v = p.v, ux = cy, uy = sy;
      const cote = (r >= 0 ? 1 : -1) * (1.2 + hitRnd() * 2.2 + v * 0.04), k = 0.95 + hitRnd() * 0.25;
      const lat = Math.max(-1, Math.min(1, r / CAR_DW)), bord = Math.abs(lat);
      const lon = ds * ux + dd * uy, flanc = lon < CAR_DL - 0.7 ? 1 : 0;
      const coin = Math.max(flanc, Math.max(0, Math.min(1, (bord - 0.45) / 0.4))), h1 = (e.seed * 977.13 + (e.k % 97) * 0.618) % 1, h2 = (h1 * 31.7) % 1;
      const toit = !coin && v > 9 && h1 < 0.36;
      const kf = toit ? 0.74 + 0.12 * h2 : k * (1 - 0.18 * coin), kc = cote * (toit ? 0.25 : 1 + 0.45 * coin);
      const choc = { ns: ux, nd: uy, v, bas: 1 - 0.7 * coin, cote: (lat >= 0 ? 1 : -1) * (0.15 * bord + 0.85 * coin), avance: !flanc ? Math.max(0, Math.min(0.9, CAR_DL + 0.3 - lon)) : 0 };
      const vy = toit ? Math.max(4.5, Math.min(6.8, 3 + v * 0.1)) : Math.max(3, Math.min(7.5, 2.6 + v * 0.11));
      const coureur = Math.abs(e.vel || 0) > 2.2, d = e.d, vel = e.vel;
      if (!world.projeter(e.k, vs * kf - uy * kc, vd * kf + ux * kc, vy, choc)) continue;
      if (score && score.casse) score.casse(coureur ? 600 : Math.abs(d) > 21 && !vel ? 400 : 500, coureur ? 'Jogger' : 'Pedestrian');
      p.v *= 0.985;
      if (hitSnd > 0.06 && hearing) { hitSnd = 0; hearing.ears.play('fall', { gain: 0.8 }); hearing.ears.play('plastic', { gain: 0.5 }); }
    }
  }
  let facadeCD = 0; const facadeAt = {};
  const LIBRE = { libre: true, lacet: (yaw) => yaw, secousse: 0, y: 0 }, FOOT_OUT = 10.15;      // footpath outer edge minus half the car
  let buildT = 0, buildWarned = false;
  // The original main loop asks the world to rebuild its surroundings as the player moves (world.needsBuild): that is what spawns the
  // pedestrians along the road and the seated customers. The bridge never did, so the new game had no road pedestrians at all.
  function rebuildWorld(dt) {
    buildT += dt;
    try {
      const quoi = world.needsBuild(buildT);
      if (quoi === 'tout') world.build(buildT); else if (quoi) world.buildPeople(buildT); if (quoi && street && (carMode || !active)) street.bystanders();
    } catch (e) { if (!buildWarned) { buildWarned = true; console.warn('world rebuild', e); } }
  }
  // everything that is drawn stops people and cars (solid.js); the heaps and stalls may still be on their way when the game begins
  let solidD = null, solidDone = {}; const BARE = new URLSearchParams(location.search).has('bare');      // (bare: the original city alone, for blender/solids.mjs)
  const solidLoad = shapes().then((d) => { Object.assign(d.kinds, BOXES); solidD = d; }, (e) => console.warn('solid', e.message));
  function solidify(fresh = false) {
    if (!roam || !solidD || !getSolid || BARE) return; const q = getSolid(); if (!solid) { solid = createSolid(roam, solidD, { brk, world, crowd: () => crowd, life: getLife, say: (kind, o, loud) => { if (ears) ears.beast(kind, o, loud); } }); window.__solid = solid; fresh = true; }
    if (!solidDone.town && q.F && q.W) { solidDone.town = 1; solid.build({ F: q.F, W: q.W }); const p = SITES.find((e) => e.k === 'pump'); solid.fix(BOXES.pump, p.x, p.y, p.z, p.yaw); } if (!solidDone.heaps && q.CL) { solidDone.heaps = 1; solid.build({ CL: q.CL }); } if (fresh) solid.furnish(brk.items().concat(brk.beasts())); if (METRO && window.__metro && solidDone.town) townSquares(fresh);
  }
  // the squares of the whole town (metro.js, app only): their walls, trees and poles become solid and can be knocked over, and go again with them
  let ways = null, cityNames = null; if (METRO) import('./ways.js').then(async (m) => { const st = await m.loadStreets(new URL('./assets/metro/streets.json.gz', import.meta.url).href); wayRoads.way = st.way; import('./citymap.js').then(async (c) => { cityNames = await c.cityMap(window.__metro, st); }).catch((e) => console.warn('city map', e.message)); const go = () => { if (!roam || !street) return setTimeout(go, 100); ways = window.__ways = m.createWays(st, { roam, world, crash, street, camera }); street.town = m.fares(st, ways, () => cityNames); }; go(); }).catch((e) => console.warn('streets', e.message));
  let squares = 0; function townSquares(fresh) {
    const M = window.__metro, on = (c) => { if (!c.laid && !c.last) return; if (c.solid) solid.leave(c); c.items = brk.setWorld({ trees: (c.trees || []).filter((t) => t.solid).map((t) => c.F.item(t)), ville: c.ville || [] }); solid.join(c, c.items); }, off = (c) => { solid.leave(c); if (c.items) brk.drop(c.items); c.items = null; };
    // what stands about in the streets of a square: bikes, carts, stalls, heaps, sellers and customers. It comes only when the player is near (metro.js, set out / clear away)
    const put = (c) => { take(c); if (c.props) { c.things = brk.setProps(c.props); solid.furnish(c.things, true); } if (c.heap) solid.heap(c, c.heap); if (crowd) c.folk = crowd.join(c.man.folk || []); }, take = (c) => { if (c.things) { solid.strip(c.things); brk.drop(c.things); } solid.unheap(c); if (c.folk && crowd) crowd.leave(c.folk); c.things = c.folk = null; };
    const mine = (c) => { const m = roam.moto && roam.moto.it, j = roam.j; return !!c.things && c.things.some((p) => p === m || (p.home0 && !p.gone && Math.hypot(p.x - j.x, p.z - j.z) < 420)); };      // (the bike he rides, or left standing not far from here)
    if (!squares) { squares = 1; M.hooks.open.push((c) => { c.last = 1; on(c); }); M.hooks.shut.push(off); M.hooks.put.push(put); M.hooks.take.push(take); M.hooks.mine = mine; } if (fresh) for (const c of M.cells.values()) { on(c); if (c.out) put(c); }
  }
  function step(dt) {
    if (!active || !roam || !dt) return; if (!solidDone.heaps || !solidDone.town) solidify();
    const cdt = tricks && !carMode ? tricks.time(Math.min(dt, 0.05)) : Math.min(dt, 0.05); // cap dt for rock-solid collision stability; a blow that lands stops the clock for a blink
    rebuildWorld(cdt);
    brk.step(cdt);
    if (smashComboT > 0) { smashComboT -= cdt; if (smashComboT <= 0) { smashCombo = 0; const el = document.getElementById('smash-score'); if (el) el.classList.remove('on'); } }

    // 1. Step REAL original game simulation (120Hz Car Smash Mode OR Free Roam!)
    if (carMode) {
      // to the right on the screen is towards smaller d: the original's picture was a mirror image, and it turned the sign round here too
      const steer = (keys.has('d') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('a') || keys.has('ArrowLeft') ? 1 : 0) + pad.steer + pad.tilt;
      const brake = keys.has(' ') || keys.has('s') || keys.has('ArrowDown') || pad.brake ? 1 : 0, gas = !brake && (keys.has('w') || keys.has('ArrowUp') || pad.gas) ? 1 : 0;
      const input = { steer: -Math.max(-1, Math.min(1, steer)), gas, brake, nos: keys.has('Shift') || keys.has('n') || pad.nos };
      // crash slow motion: the game clock slows around a crash (crash.scaleDt), as in the original
      const simDt = crash && crash.scaleDt ? crash.scaleDt(cdt) : cdt;
      let left = simDt;
      while (left > 1e-5) {
        const h = Math.min(left, 1 / 120);
        // Off the road, onto the footpath (and into the street furniture): the original lifted the lane limit through world.casse.libre
        // (casse.js). Only that flag is lent to world.step; the shop fronts stop the car at FOOT_OUT.
        world.casse = LIBRE; world.step(h, input); world.casse = null;
        { const p = world.p, ad = Math.abs(p.d);
          if (ad > FOOT_OUT) {
            p.d = Math.sign(p.d) * FOOT_OUT; const hit = p.v * Math.abs(Math.sin(p.yaw)); p.v *= Math.exp(-h * (2 + hit * 0.6)); p.yaw *= Math.exp(-h * 6);
            // slammed into the shop front: the signs above it come down
            if (hit > 2.5 && facadeCD <= 0) { facadeCD = 0.35; world.road.at(p.s, facadeAt); const sd = Math.sign(p.d), nx = Math.cos(facadeAt.th) * sd, nz = -Math.sin(facadeAt.th) * sd; brk.facade(facadeAt.x + nx * 11.2, facadeAt.z + nz * 11.2, hit, nx, nz); }
          }
          facadeCD -= h; }
        if (crash) crash.step(h, input);
        if (sports) sports.step(h, null);
        left -= h;
      }
      if (crash && crash.on && !crash.fadePhase && !crash.playerDyn) hitPedestrians(cdt);
      if (crash && crash.frame) { try { crash.frame(cdt, simDt, crashCam()); } catch (e) { if (!crashFrameWarned) { crashFrameWarned = true; console.warn('crash.frame', e); } } }
      if (crashCamRef.shake > 0) { camShake = Math.max(camShake, Math.min(0.5, crashCamRef.shake * 0.6)); crashCamRef.shake = 0; }
      if (score) score.frame(cdt); fadeOut();
      const scTotalEl = document.getElementById('sc-total');
      if (scTotalEl) scTotalEl.textContent = Math.round(smashScore + ((score && score.vu) || 0)).toLocaleString('en-IN');
      const spEl = document.getElementById('sp-kmh');
      if (spEl) spEl.textContent = Math.round(Math.abs(world.p.v) * 3.6);
      drawMinimap();

      // Sync player car from world.p / crash.pb (exact 1-to-1 Car Mode position, yaw, pitch, roll!)
      const pb = crash && crash.playerDyn && crash.pb ? crash.pb : null;
      const ps = pb ? pb.s : world.p.s, pd = pb ? pb.d : world.p.d;
      world.road.at(ps, tmpAt);
      const px = tmpAt.x + Math.cos(tmpAt.th) * pd;
      const pz = tmpAt.z - Math.sin(tmpAt.th) * pd;
      const py = Math.max(0.03, pb ? (pb.y || 0) : 0) + (pb ? 0 : 0.17 * Math.min(1, Math.max(0, (Math.abs(pd) - 7.2) / 0.8)));      // up onto the footpath kerb
      const pyaw = tmpAt.th + (pb ? (pb.yaw || 0) : (world.p.yaw || 0));
      { const [vx, vz] = brkVel('car', px, pz, cdt), loss = brk.vehicle(px, pz, pyaw, vx, vz, 2.3, 0.95, 'car'); if (loss && !(crash && crash.playerDyn)) world.p.v *= 1 - loss;
        // cattle, and heavy things met at a crawl, stop the car here too
        if (solid && !(crash && crash.playerDyn) && py < 1) { const q = solid.smash(px, pz, pyaw, world.p.v, cdt); if (q) { const c = Math.cos(tmpAt.th), n = Math.sin(tmpAt.th), v = world.p.v; world.p.s += q.dx * n + q.dz * c; world.p.d += q.dx * c - q.dz * n; if (q.head * v > 2.5 && sound && sound.pret) sound.play(v > 12 ? 'choc_fort_1' : 'choc_moyen_1', { gain: Math.min(0.9, 0.3 + v * 0.03) }); if (q.head > 0.3) { camShake = Math.max(camShake, Math.min(0.4, v * 0.015)); world.p.v *= 1 - 0.85 * q.head; } } } }
      const ppitch = pb ? (pb.pitch || 0) : (world.p.pitch || 0);
      const proll = pb ? (pb.roll || 0) : (world.p.roll || 0);

      actorRenderer.resetFrame(cdt);
      drawRoadLife();
      if (rxMesh) for (const m of rxMesh.meshes) m.visible = false; if (mounts) mounts.frame(cdt, true); if (skids) skids.frame(cdt);
      if (carMode) {
        // Player car volumetric FBM engine fire, billowing dark smoke & explosion in Car Mode!
        const pbDamaged = pb && (pb.feu > 0.04 || pb.explose || (pb.dm && (pb.dm.front > 0.14 || pb.dm.roof > 0.08)));
        if (pbDamaged && smokeTimer > 0.07) {
          const hoodX = px + Math.sin(pyaw) * 1.25, hoodZ = pz + Math.cos(pyaw) * 1.25;
          if (pb.feu > 0.04 || pb.explose) vfx.spawnFire(hoodX, py + 0.9, hoodZ, (Math.random() - 0.5) * 0.9, 2.7, (Math.random() - 0.5) * 0.9, 2.5 * Math.min(1.7, (pb.feu || 0.9) + 0.5), 0.6);
          vfx.spawnSmoke(hoodX, py + 1.5, hoodZ, (Math.random() - 0.5) * 1.2, 3.0, (Math.random() - 0.5) * 1.2, 3.1, 2.1);
        }
      }
      // once it is damaged, the player's car is drawn by the wreck renderer (dents, crumple zones, soot) instead of its clean instance
      const pbody = crash && crash.pb, pDamaged = !!(pbody && pbody.dm && (pbody.dm.any || (pbody.suie || 0) > 0.01));
      playerWreck = pDamaged && playerCarMeshes.suv ? { body: pbody, fleet: playerCarMeshes.suv, key: 'player-suv', paint: WHITE, x: px, y: py, z: pz, yaw: pyaw, pitch: ppitch, roll: proll, th: pb ? tmpAt.th : undefined, turn: (world.p.wheel || 0) % 6.283185, steer: (world.p.steer || 0) * 0.42 } : null;
      for (const [k, fl] of Object.entries(playerCarMeshes)) {
        const show = k === 'suv' && !pDamaged;
        for (const m of fl.meshes) m.visible = show;
        if (show) {
          const d = new THREE.Object3D();
          d.position.set(px, py, pz);
          d.rotation.set(ppitch, pyaw, proll, 'YXZ');
          d.updateMatrix();
          if (fl.car) { carsSeenBy(camera); const P = world.p; fl.place(d.position, d.quaternion, P.wheel || 0, (P.steer || 0) * 0.42, 1, P.brake > 0.05 ? 1 : 0); fl.draw(1); }
          else for (const m of fl.meshes) { m.setMatrixAt(0, d.matrix); m.instanceMatrix.needsUpdate = true; }
        }
      }

      // Sync ALL 8 Camera Modes behind world.p!
      const nomCam = CAM_MODES[camModeIdx];
      if (nomCam === 'Explore') {
        controls.update();
      } else {
        const fx = Math.sin(pyaw), fz = Math.cos(pyaw), rx = -Math.cos(pyaw), rz = Math.sin(pyaw);
        camShake = Math.max(0, camShake - cdt * 1.4);
        const sx = camShake > 0.005 ? (Math.random() - 0.5) * camShake : 0;
        const sy = camShake > 0.005 ? (Math.random() - 0.5) * camShake : 0;
        if (nomCam === 'Bonnet' || nomCam === 'Bumper' || nomCam === 'First person') {
          const ey = py + (nomCam === 'Bumper' ? 0.55 : 1.38), fwd = nomCam === 'Bumper' ? 1.8 : 0.45;
          camera.position.set(px + fx * fwd + sx, ey + sy, pz + fz * fwd);
          camera.lookAt(px + fx * 30, ey - 0.3, pz + fz * 30); controls.target.set(px + fx * 20, ey, pz + fz * 20);
        } else if (nomCam === 'Low chase') {
          camera.position.set(px - fx * 4.4 + sx, py + 1.05 + sy, pz - fz * 4.4);
          camera.lookAt(px + fx * 12, py + 1.1, pz + fz * 12); controls.target.set(px, py + 1.1, pz);
        } else if (nomCam === 'Cinematic') {
          const ang = performance.now() * 0.0004;
          camera.position.set(px + (rx * Math.cos(ang) - fx * 0.7) * 6.4 + sx, py + 2.3 + sy, pz + (rz * Math.cos(ang) - fz * 0.7) * 6.4);
          camera.lookAt(px, py + 1.2, pz); controls.target.set(px, py + 1.2, pz);
        } else if (nomCam === 'Drone') {
          camera.position.set(px - fx * 16 + sx, py + 28 + sy, pz - fz * 16);
          camera.lookAt(px + fx * 6, py + 1, pz + fz * 6); controls.target.set(px, py + 1, pz);
        } else {
          // Chase / Far chase, as the original: the camera's heading follows the road plus 30 % of the car's own yaw, lagging behind;
          // it pulls back with speed and acceleration, shakes a little at speed, rolls with the steering; crash cameras take over in a crash
          const p = world.p, dyn = !!(crash && crash.playerDyn);
          world.road.at(ps, camAt);
          const target = dyn ? pyaw : camAt.th + (p.yaw || 0) * 0.30;
          if (carCam.heading === null) { carCam.heading = target; carCam.x = px; carCam.z = pz; }
          let dh = target - carCam.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          carCam.heading += dh * (1 - Math.exp(-cdt * 3.5));
          carCam.x += (px - carCam.x) * (1 - Math.exp(-cdt * 6.5)); carCam.z += (pz - carCam.z) * (1 - Math.exp(-cdt * 6.5));
          { const ax = Math.cos(carCam.heading), az = -Math.sin(carCam.heading), off = ((px - carCam.x) * ax + (pz - carCam.z) * az) * (1 - Math.exp(-cdt * 12)); carCam.x += ax * off; carCam.z += az * off; }      // sideways it keeps up at once: the car stays in the middle while it changes lanes
          const k = Math.abs(p.v || 0) / 72;
          carCam.kick += (Math.max(0, p.acc || 0) / 17 - carCam.kick) * (1 - Math.exp(-cdt * 3));
          const far = nomCam === 'Far chase', back = (far ? 10.5 : 6.35) + k * 1.1 + carCam.kick * 0.55, height = far ? 3.6 : 2.32, pitch = far ? 0.17 : 0.136;
          const hx = Math.sin(carCam.heading), hz = Math.cos(carCam.heading);
          let cpos = [carCam.x - hx * back, py + height, carCam.z - hz * back], cf = [hx * Math.cos(pitch), -Math.sin(pitch), hz * Math.cos(pitch)];
          const cc = crash && crash.camera ? crash.camera() : null;
          if (cc && cc.pos && cc.f && [...cc.pos, ...cc.f].every(Number.isFinite)) { const o = world.origin || { x: 0, z: 0 }; cpos = [cc.pos[0] + o.x, cc.pos[1], cc.pos[2] + o.z]; cf = cc.f; }
          const shk = 0.010 * k * k + camShake, t = performance.now() / 1000;
          camera.position.set(cpos[0] + Math.sin(t * 37.1) * shk + sx * 0.3, cpos[1] + Math.sin(t * 51.7 + 1.3) * shk * 0.8, cpos[2]);
          camera.lookAt(cpos[0] + cf[0] * 20, cpos[1] + cf[1] * 20, cpos[2] + cf[2] * 20);
          if (!cc) camera.rotateZ(-(p.steer || 0) * 0.010 * Math.min(1, k * 2));
          controls.target.set(cpos[0] + cf[0] * 8, cpos[1] + cf[1] * 8, cpos[2] + cf[2] * 8);
        }
        // the original's field of view: 32.5° half-angle at 16:9, wider on narrow (portrait) screens, opening with speed and in crash shots
        { const aspect = innerWidth / innerHeight, k = Math.abs(world.p.v || 0) / 72;
          let tanY = aspect < 16 / 9 ? Math.min(Math.tan(37 * Math.PI / 180), Math.tan(32.5 * Math.PI / 180) / aspect) : Math.tan(32.5 * Math.PI / 180) * 9 / 16;
          tanY *= (1 + 0.20 * k * k + 0.035 * carCam.kick) * ((crash && crash.fovK) || 1);
          setFov(2 * Math.atan(tanY) * 180 / Math.PI); }
      }
    } else {
      // Substep at 60Hz when riding/driving so fast vehicles NEVER tunnel through walls or obstacles!
      const subN = (roam.mode === 'moto' || roam.mode === 'auto') ? Math.max(1, Math.ceil(cdt / (1 / 60))) : 1;
      const h = cdt / subN;
      for (let s = 0; s < subN; s++) {
        world.step(h, { steer: 0, gas: 0, brake: 0, nos: false });
        if (crash) crash.step(h);
        const wx = roam.j.x, wz = roam.j.z; gait.before(h); if (roam.arsenal) roam.arsenal.before(h); roam.step(h); if (roam.mode === 'auto' && roam.auto.look && roam.auto.v > (roam.auto.look.max || 99)) roam.auto.v = Math.max(roam.auto.look.max, roam.auto.v - 14 * h); if (roam.mode === 'pied') gait.after(h, wx, wz);
      }
      if (ways) ways.step(cdt);
      if (solid) solid.step(cdt);
      // through a hedge or a bush: the branches give way, the legs get heavier, the leaves are heard
      if (solid) { const q = roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : roam.j, me = roam.mode === 'pied', y = q.y || 0, k = me ? solid.leaves(q.x, q.z, y) : solid.leaves(q.x + Math.sin(q.th), q.z + Math.cos(q.th), 0), w = U.wake.value, e = 1 - Math.exp(-cdt * 3.4); gait.leaves = me ? k : 0; U.brush.value.set(q.x, y, q.z, me ? 1 : 1.9); if (Math.hypot(w.x - q.x, w.z - q.z) > 6) w.set(q.x, y, q.z, 0); w.x += (q.x - w.x) * e; w.y = y; w.z += (q.z - w.z) * e; w.w = me ? 0.75 : 1.4; const v = Math.abs(me ? gait.g.v : q.v || 0); if (k > 0.12 && v > 0.5 && (rustle -= cdt * (0.6 + v * 0.5)) <= 0) { rustle = 0.42; hearing.play('leaf', { x: q.x, y: y + 0.6, z: q.z, gain: 0.16 + 0.2 * Math.min(1, v / 5), rate: 0.9 + Math.random() * 0.25 }); } }
      if (!crowd) { crowd = createCrowd(roam, brk.items, getFolk()); crowd.same = actorRenderer.same; window.__crowd = crowd; if (METRO && window.__metro) for (const c of window.__metro.cells.values()) if (c.out && !c.folk) c.folk = crowd.join(c.man.folk || []); } if (crowdSize) { crowd.max = crowdSize.max; crowd.R = crowdSize.R; } crowd.step(cdt); if (extra) extra.step(cdt); if (street) street.step(cdt);
      // torn-off parts, engine fires and their fuses go on while the hero is on foot or riding, as in the original's main loop
      if (crash && crash.frame) { crash.scaleDt(cdt); try { crash.frame(cdt, cdt, crashCam()); } catch (e) { if (!crashFrameWarned) { crashFrameWarned = true; console.warn('crash.frame', e); } } if (crashCamRef.shake > 0) { camShake = Math.max(camShake, Math.min(0.5, crashCamRef.shake * 0.6)); crashCamRef.shake = 0; } }
      // the RX100 and the roam car knock street furniture over too
      for (const [slot, v, hl, hw] of [['moto', roam.mode === 'moto' && roam.moto, 1.0, 0.4], ['auto', roam.mode === 'auto' && roam.auto, 2.3, 0.95], ['tank', forces && forces.tank && (roam.mode === 'tank' || Math.hypot(forces.tank.x - roam.j.x, forces.tank.z - roam.j.z) < 70) && forces.tank, 3.4, 1.75]]) {
        if (!v) { brkLast[slot] = null; continue; }
        const [vx, vz] = brkVel(slot, v.x, v.z, cdt), loss = brk.vehicle(v.x, v.z, v.th, vx, vz, hl, hw, slot);
        if (loss && v.v) v.v *= 1 - loss;
      }
      roam.son(cdt);
      roam.ecran(); board.frame(cdt); tricks.frame(cdt); if (touch) touch.frame();
      drawMinimap();

      // 2. Sync Three.js WebGPU camera across ALL 8 Original Camera Modes!
      let camState = roam.camera(cdt);
      if (camState && camState.pos && camState.f) {      // a tall load on the cart: the camera looks past it, from further back and over the driver's right shoulder
        const a = roam.mode === 'auto' && roam.auto.look && roam.auto.look.cart ? 1 : 0; pastLoad += (a - pastLoad) * (1 - Math.exp(-cdt * 3)); if (a && pastLoad > 0.01) {
          const p = camState.pos, f = camState.f, h = Math.hypot(f[0], f[2]) || 1, ux = f[0] / h, uz = f[2] / h; let side = 2.4 * pastLoad; const back = 3.6 * pastLoad, y = p[1] + 0.9 * pastLoad; while (side > 0.2 && roam.obst.pousser(p[0] - ux * back - uz * side, p[2] - uz * back + ux * side, 0.3, y - 0.35).choc) side -= 0.5;
          const q = [p[0] - ux * back - uz * side, y, p[2] - uz * back + ux * side], t = [roam.auto.x + ux * 9 + uz * side * 0.25, 1.5, roam.auto.z + uz * 9 - ux * side * 0.25], g = [t[0] - q[0], t[1] - q[1], t[2] - q[2]], m = Math.hypot(...g) || 1; camState = { ...camState, pos: q, f: [g[0] / m, g[1] / m, g[2] / m] };
        }
      }
      const nomCam = CAM_MODES[camModeIdx];
      { const aspect = innerWidth / innerHeight;
        let tanY = aspect < 16 / 9 ? Math.min(Math.tan(37 * Math.PI / 180), Math.tan(32.5 * Math.PI / 180) / aspect) : Math.tan(32.5 * Math.PI / 180) * 9 / 16;
        roamNosFov += ((roam.nosActive ? 1.075 : 1) - roamNosFov) * (1 - Math.exp(-cdt * 6));
        const own = nomCam === 'First person' && ['pied', 'moto', 'auto'].includes(roam.mode) && !roam.message; actorRenderer.people.blind = own ? actorRenderer.hero : null; if (nomCam !== 'Explore') setFov(2 * Math.atan(Math.max(tanY, own ? (roam.mode === 'moto' ? 0.84 : bars() ? 0.80 : 0.62) : 0) * roamNosFov) * 180 / Math.PI); }
      if (nomCam === 'Explore') {
        controls.update();
      } else if (camState && camState.pos && camState.f) {
        camShake = Math.max(0, camShake - cdt * 1.4);
        const totalShake = camShake + tricks.shake + (roam.bosse > 0 ? roam.bosse * 0.14 : 0) + (roam.arsenal ? roam.arsenal.shake * 0.11 : 0);
        const sx = totalShake > 0.005 ? (Math.random() - 0.5) * totalShake : 0;
        const sy = totalShake > 0.005 ? (Math.random() - 0.5) * totalShake : 0;
        const v = roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : roam.j;
        const yaw = roam.mode === 'pied' ? roam.cam.yaw : v.th;
        const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
        const vy = v.y || v.hy || 0;

        if (nomCam === 'First person' && eyes(camState, v, cdt, sx, sy)) { /* done */ } else if (nomCam === 'Bonnet' || nomCam === 'Bumper') {
          const ey = vy + (nomCam === 'Bumper' ? 0.58 : (roam.mode === 'pied' ? 1.62 : 1.40));
          const fwd = nomCam === 'Bumper' ? 1.35 : 0.35;
          camera.position.set(v.x + fx * fwd + sx, ey + sy, v.z + fz * fwd);
          const lx = v.x + fx * 25, ly = ey - Math.sin(roam.cam.pitch || 0) * 6, lz = v.z + fz * 25;
          camera.lookAt(lx, ly, lz); controls.target.set(lx, ly, lz);
        } else if (nomCam === 'Low chase') {
          camera.position.set(v.x - fx * 3.8 + sx, vy + 0.92 + sy, v.z - fz * 3.8);
          camera.lookAt(v.x + fx * 10, vy + 1.1, v.z + fz * 10); controls.target.set(v.x, vy + 1.1, v.z);
        } else if (nomCam === 'Cinematic') {
          const ang = roam.temps * 0.35;
          camera.position.set(v.x + (rx * Math.cos(ang) - fx * 0.6) * 5.8 + sx, vy + 2.2 + sy, v.z + (rz * Math.cos(ang) - fz * 0.6) * 5.8);
          camera.lookAt(v.x, vy + 1.2, v.z); controls.target.set(v.x, vy + 1.2, v.z);
        } else if (nomCam === 'Drone') {
          camera.position.set(v.x - fx * 14 + sx, vy + 26 + sy, v.z - fz * 14);
          camera.lookAt(v.x + fx * 4, vy + 1, v.z + fz * 4); controls.target.set(v.x, vy + 1, v.z);
        } else {
          camera.position.set(camState.pos[0] + sx, camState.pos[1] + sy, camState.pos[2]);
          const lx = camState.pos[0] + camState.f[0] * 25;
          const ly = camState.pos[1] + camState.f[1] * 25;
          const lz = camState.pos[2] + camState.f[2] * 25;
          camera.lookAt(lx, ly, lz); controls.target.set(lx, ly, lz);
        }
      }

      if (street && street.film) street.film(camera, controls, setFov);      // a scene of the story has its own camera

      // 3. Sync ALL 1-to-1 Original Photogrammetry 3D Characters (Hero + Rider + Police + Army + Dada + 8 Indian Crowds!)
      if (extra && extra.shooting) extra.aim(camera); actorRenderer.resetFrame(cdt);
      const { gens } = roam.scene();
      if (street) street.begin(); for (const g of gens) if (!g.sc) actorRenderer.drawActor(g, roam); if (crowd) crowd.draw(actorRenderer.still); if (street) street.people(); actorRenderer.board(); board.crew();
      { const st = roam.mode === 'pied' && actorRenderer.step(); if (st) hearing.step(st); }
      drawRoadLife();

      // 4. Sync Player's Yamaha RX100 & Car (with AAA volumetric FBM fire & dark smoke when damaged!)
      smash.frame(roam, cdt); const bent = smash.moto;
      keep.step(); mounts.frame(cdt);
      if (roam.moto) {
        roam.moto.bent = !!bent;
        if ((roam.moto.hp ?? 100) < 45 && smokeTimer > 0.08 && !pedals(roam.moto)) {
          if (roam.moto.wrecked) vfx.spawnFire(roam.moto.x, (roam.moto.hy || 0) + 0.5, roam.moto.z, (Math.random() - 0.5) * 0.6, 1.8, (Math.random() - 0.5) * 0.6, 1.4, 0.55);
          vfx.spawnSmoke(roam.moto.x, (roam.moto.hy || 0) + 0.85, roam.moto.z, (Math.random() - 0.5) * 0.8, 2.1, (Math.random() - 0.5) * 0.8, 1.6, 1.4);
        }
      }
      if (roam.auto) {
        // Show the EXACT vehicle GLB model that you stole (auto-rickshaw, hatchback, sedan, truck, or SUV)!
        const activeKey = (roam.auto.look && roam.auto.look.glbKey && playerCarMeshes[roam.auto.look.glbKey]) ? roam.auto.look.glbKey : 'suv';
        const vo = roam.voiture ? roam.voiture() : null;
        const cb = roam.auto.crashBody;
        const isWreck = !!(roam.auto.wrecked || (cb && (cb.hp <= 0 || cb.explose)));
        const cDummy = new THREE.Object3D();
        cDummy.position.set(roam.auto.x, (roam.auto.hy || 0) + (roam.auto.fy ?? 0.02) + (isWreck ? -0.02 : 0.01), roam.auto.z);
        cDummy.rotation.set((vo ? (vo.pitch || 0) : (isWreck ? 0.08 : 0)) + (roam.auto.dive || 0), roam.auto.th, (vo ? (vo.roll || 0) : (isWreck ? 0.12 : 0)) + (roam.auto.sway || 0), 'YXZ');
        if (isWreck) cDummy.scale.set(1.06, 0.68, 0.78);
        cDummy.updateMatrix(); if (roam.auto.look && roam.auto.look.deco && !isWreck) keep.on(roam.auto.look.deco, cDummy.matrix);
        const carCol = isWreck ? new THREE.Color(0.18, 0.16, 0.15) : new THREE.Color(1, 1, 1);
        for (const [k, fl] of Object.entries(playerCarMeshes)) {
          const show = k === activeKey && !smash.any(cb); if (show && fl.tint) fl.tint(0, (roam.auto.look && roam.auto.look.paint) || WHITE);
          if (fl.car) { if (show) { carsSeenBy(camera); const A = roam.auto; if (fl.open) fl.open(board.ajar(A)); fl.place(cDummy.position, cDummy.quaternion, wheelOf(A, cdt), steerOf(A), fl.door ? 0 : roam.mode === 'auto' ? 1 : 0, A.slow ? 1 : 0); fl.draw(1); } else for (const m of fl.meshes) m.visible = false; continue; }
          for (const m of fl.meshes) {
            m.visible = show;
            if (show) {
              m.setMatrixAt(0, cDummy.matrix); m.instanceMatrix.needsUpdate = true;
              m.setColorAt(0, carCol); if (m.instanceColor) m.instanceColor.needsUpdate = true;
            }
          }
        }
        { const S = roam.auto.look && roam.auto.look.open && !isWreck && seatsOf(activeKey); if (S && !board.stolen(roam.auto)) actorRenderer.crew(S, 9e5, roam.auto.x, cDummy.position.y, roam.auto.z, roam.auto.th, vo ? vo.roll || 0 : 0, { me: true, driver: roam.mode === 'auto', all: !!roam.auto.fares, full: 1, steer: roam.auto.braquage || 0 }); }
        if (smash.any(cb)) { const fl = playerCarMeshes[activeKey], fd = roam.auto; mineQ = { body: cb, fleet: fl, key: 'my-' + activeKey, paint: fl.paintable ? (fd.look && fd.look.paint) || WHITE : null, x: fd.x, y: (fd.hy || 0) + (fd.fy ?? 0.02) + 0.01, z: fd.z, yaw: fd.th, pitch: vo ? vo.pitch || 0 : 0, roll: vo ? vo.roll || 0 : 0, v: fd.v, shed: true, turn: wheelOf(fd, cdt), steer: steerOf(fd), crew: fl.door ? 0 : roam.mode === 'auto' ? 1 : 0, door: board.ajar(fd) }; if (fl.door && mineQ.door > 0) { carsSeenBy(camera); fl.open(mineQ.door, true); fl.place(cDummy.position, cDummy.quaternion, 0, 0, 0, 0); fl.draw(1); } if (isWreck) cb.suie = Math.min(0.85, (cb.suie || 0) + cdt * 0.4); }
        if ((isWreck || (cb && (cb.feu > 0 || cb.hp < 45))) && smokeTimer > 0.07) {
          if (isWreck || (cb && cb.feu > 0)) {
            vfx.spawnFire(roam.auto.x, (roam.auto.hy || 0) + 0.85, roam.auto.z, (Math.random() - 0.5) * 0.9, 2.6, (Math.random() - 0.5) * 0.9, 2.5, 0.65);
          }
          vfx.spawnSmoke(roam.auto.x, (roam.auto.hy || 0) + 1.35, roam.auto.z, (Math.random() - 0.5) * 1.2, 2.9, (Math.random() - 0.5) * 1.2, 3.0, 2.2);
        }
      }
    }
    smokeTimer += cdt;

    // 4b. Sync ALL dynamic crashing/flipping/burning vehicles from crash.bodies in full 3D (with crumple + scorch + fire!)
    const bodyRefs = new Set(), wreckList = []; if (mineQ) { wreckList.push(mineQ); mineQ = null; }
    { const b = !carMode && smash && smash.moto, m = roam && roam.moto; if (b && m && rxMesh && !pedals(m)) wreckList.push({ ...b, fleet: m.kind ? mounts.fleetOf(m) : trafficFleets[SKIN[m.skin]] || rxMesh, key: m.kind ? 'own-' + m.kind : SKIN[m.skin] || 'rx', ink: mounts.paintOf(m), x: m.x, y: (m.hy || 0) + (m.fy ?? 0.02), z: m.z, yaw: m.th, pitch: 0, roll: -m.penche, mat: mounts.body(m, dentM), v: m.v, shed: true }); }
    if (crashWreckFleet && crash && crash.bodies) {
      const dummy = new THREE.Object3D();
      const colTmp = new THREE.Color();
      let wi = 0;
      for (const b of crash.bodies) {
        if (b.ref) bodyRefs.add(b.ref);
        if (wi >= crashWreckFleet.count) break;
        world.road.at(b.s, tmpAt);
        const wx = tmpAt.x + Math.cos(tmpAt.th) * b.d;
        const wz = tmpAt.z - Math.sin(tmpAt.th) * b.d;
        const wy = Math.max(0.03, b.y || 0);
        const wyaw = tmpAt.th + (b.yaw || 0);
        // each wreck keeps the model of what it was (auto, hatchback, sedan, bike, truck; a parked car) and shows its damage
        let wkey = 'parked-' + (b.kindWas || 'car'), wfleet = parkedFleets[b.kindWas] || parkedCarFleet;
        if (b.ref) { wkey = cle(b.ref); wfleet = trafficFleets[wkey]; if (!b._tint && wfleet && wfleet.paintable) b._tint = paintOf(b.ref); }
        if (!wfleet) { wkey = 'sedan-wreck'; wfleet = crashWreckFleet; }
        if (wfleet) wreckList.push({ body: b, fleet: wfleet, key: wkey, paint: wfleet && wfleet.paintable ? (b._tint || (b.ref ? paintOf(b.ref) : WHITE)) : null, x: wx, y: wy, z: wz, yaw: wyaw, th: tmpAt.th, shed: TWO.test(wkey), posed: b.ref && b.ref._deco && !b.explose && keep ? (m) => keep.on(b.ref._deco, m) : null }); if (TWO.test(wkey)) b._two = true;
        wi++;
        if (b.explose) b._cold = b.feu > 0.04 ? 0 : (b._cold || 0) + cdt;
        if ((b.feu > 0.04 || (b.explose && b._cold < 45) || (b.dm && b.dm.front > 0.3 && !b._two && b.age < 25)) && smokeTimer > 0.07) {
          if (b.feu > 0.04) { const k = b._two ? 0.5 : 1; vfx.spawnFire(wx, Math.max(0.3, wy + (b._two ? 0.05 : 0.95)), wz, (Math.random() - 0.5) * 0.9 * k, 2.7 * (b._two ? 0.65 : 1), (Math.random() - 0.5) * 0.9 * k, 2.5 * k * Math.min(1.7, (b.feu || 0.9) + 0.5), 0.6); }
          vfx.spawnSmoke(wx, wy + 1.5, wz, (Math.random() - 0.5) * 1.2, 3.0, (Math.random() - 0.5) * 1.2, 3.1, 2.1);
        }
        if (b.explose && !b._vfxBoom) {
          b._vfxBoom = true;
          spawnExplosion(wx, wy + 0.5, wz, 1.9);
        }
      }
      for (const m of crashWreckFleet.meshes) m.visible = false;
    }
    if (playerWreck && carMode) wreckList.push(playerWreck);
    parts.step(cdt); wreckQ = wreckList;
    drawCrashDebris();
    if (smokeTimer > 0.07) smokeTimer = 0;

    drawTraffic(cdt, bodyRefs);
    drawParked(cdt);
    drawMachines(cdt);
    wrecks.frame(wreckQ, crash, cdt); parts.commit();
  }
  // how far the wheels of the vehicle being driven have turned, and whether it is slowing down
  function wheelOf(a, dt) { const v = a.v || 0; a.slow = (a.vWas || 0) - v > 3 * dt && v > 0.5 && dt > 0; a.vWas = v; return (a.turned = ((a.turned || 0) + (v / 0.32 + (a.burn || 0) * 46) * dt) % 6.283185); }
  const steerOf = (a) => Math.max(-0.62, Math.min(0.62, (a.braquage || 0) * 0.42 - (a.slip || 0) * 0.62));      // in a slide the front wheels point where one is going
  // a burnt-out vehicle: flames for a while, then it only smokes
  function burnOut(c, x, z, cdt) { if (!((c._burnT || 0) > 0)) return; c._burnT -= cdt; if (smokeTimer !== 0) return; if (c._burnT > 9) vfx.spawnFire(x, 0.75, z, (Math.random() - 0.5) * 0.9, 2.5, (Math.random() - 0.5) * 0.9, 2.3, 0.6); vfx.spawnSmoke(x, 1.3, z, (Math.random() - 0.5) * 1.1, 2.8, (Math.random() - 0.5) * 1.1, 2.8, 2.0); }
  function drawTraffic(cdt, bodyRefs) {
    carsSeenBy(camera);
    // 5. Sync Live Traffic from world.traffic (skip any car already in crash.bodies; smooth 280m horizon + permanent crushed/charred/burning wrecks!)
    const counts = {}; for (const k in trafficFleets) counts[k] = 0;
    // a tractor pulls its trolley round the bends behind it
    const tow = (x, z, th, id, far) => { const f = trafficFleets.trolley, L = f && f.info; if (!f || counts.trolley >= f.count) return; const i = counts.trolley++; f.set(i, x, 0.035, z, th, 0, (x * 0.7 + z * 0.7) / L.r); f.tint(i, WHITE); if (far < REACH) actorRenderer.crew(L.seats, id + 0.5, x, 0.035, z, th, 0, { full: 0.5 }); };
    const cx = camera.position.x, cz = camera.position.z;
    const trDummy = new THREE.Object3D(), trCol = new THREE.Color();
    const aboard = (c, k, x, z, th, gone) => {
      const S = seatsOf(k), far = Math.hypot(x - cx, z - cz), id = c._rid || (c._rid = ++ridN); if (S && !c._thrown && !gone && far < REACH * 1.6) actorRenderer.crew(S, id, x, 0.035, z, th, 0, { all: far < REACH });
      if (k === 'tractor') { const at = {}; world.road.at(c.s - (c.dir || 1) * 3.55, at); tow(at.x + Math.cos(at.th) * c.d, at.z - Math.sin(at.th) * c.d, at.th + (c.dir < 0 ? Math.PI : 0), id, far); }
    };
    { const a = roam && roam.auto; if (a && !carMode && a.look && a.look.glbKey === 'tractor') { const n = Math.sin(a.th), o = Math.cos(a.th), hx = a.x - n * 1.5, hz = a.z - o * 1.5; if (a.towN !== a.look) { a.towN = a.look; a.tx = hx - n * 2.7; a.tz = hz - o * 2.7; } const dx = hx - a.tx, dz = hz - a.tz, l = Math.hypot(dx, dz) || 1; if (l > 12) { a.tx = hx - n * 2.7; a.tz = hz - o * 2.7; } else { a.tx = hx - dx / l * 2.7; a.tz = hz - dz / l * 2.7; } const th = Math.atan2(hx - a.tx, hz - a.tz); if (typeof a.look.cart === 'function') a.look.cart(hx - Math.sin(th) * 2.05, hz - Math.cos(th) * 2.05, th); else tow(hx - Math.sin(th) * 2.05, hz - Math.cos(th) * 2.05, th, 4242, 0); } }
    // the vehicles the hero left standing: the very ones, with their dents
    if (keep && !carMode) { keep.traffic(); for (const o of keep.standing()) { if (o.two) continue; const k = o.look.glbKey, fl = trafficFleets[k], far = Math.hypot(o.x - cx, o.z - cz); if (!fl) continue; if (o.look.deco) keep.on(o.look.deco, keep.pose(o.x, o.y, o.z, o.th)); const S = o.look.open && seatsOf(k);
      if (k === 'tractor' && o.tx !== undefined) { const hx = o.x - Math.sin(o.th) * 1.5, hz = o.z - Math.cos(o.th) * 1.5, th = Math.atan2(hx - o.tx, hz - o.tz); tow(hx - Math.sin(th) * 2.05, hz - Math.cos(th) * 2.05, th, 4242, far); }
      if (o.body && smash.any(o.body)) wreckQ.push({ body: o.body, fleet: fl, key: k, paint: fl.paintable ? o.look.paint || WHITE : null, x: o.x, y: o.y, z: o.z, yaw: o.th, v: 0, turn: o.turned, crew: 0, shed: true }); else if (counts[k] < fl.count) { const i = counts[k]++; if (fl.paintable) fl.tint(i, o.look.paint || WHITE); fl.set(i, o.x, o.y, o.z, o.th, 0, fl.car ? o.turned : 1); if (!fl.car && !fl.two) for (const m of fl.meshes) m.setColorAt(i, trCol.setRGB(1, 1, 1)); } if (S && far < REACH * 1.6) actorRenderer.crew(S, 9e5, o.x, o.y, o.z, o.th, 0, { me: true, driver: false, all: false, full: 0 }); } }
    for (const c of world.traffic || []) {
      if (bodyRefs.has(c)) {
        throwRiders(c); const k = cle(c), S = !c._thrown && seatsOf(k); if (S || k === 'tractor') { const b = crash.bodies.find((q) => q.ref === c); if (b) { world.road.at(b.s, tmpAt); const x = tmpAt.x + Math.cos(tmpAt.th) * b.d, z = tmpAt.z - Math.sin(tmpAt.th) * b.d, yaw = tmpAt.th + (b.yaw || 0), far = Math.hypot(x - camera.position.x, z - camera.position.z); if (S && far < REACH) actorRenderer.crew(S, c._rid || (c._rid = ++ridN), x, Math.max(0.03, b.y || 0), z, yaw); if (k === 'tractor') tow(x - Math.sin(yaw) * 3.55, z - Math.cos(yaw) * 3.55, yaw, c._rid || 1, far); } }
        continue; }
      world.road.at(c.s, tmpAt);
      const x = tmpAt.x + Math.cos(tmpAt.th) * c.d;
      const z = tmpAt.z - Math.sin(tmpAt.th) * c.d;
      if ((x - cx) ** 2 + (z - cz) ** 2 > 280 * 280) continue; const hurt = smash && smash.ofCar(c);
      if (hurt && (hurt.dm.any || hurt.bike.dents.length)) { const cr = c._crushed; if (cr) { c.v = 0; burnOut(c, x, z, cdt); throwRiders(c); } const k = cle(c), fl = trafficFleets[k], bk = TWO.test(k); wreckQ.push({ body: hurt, bike: bk ? hurt.bike : null, fleet: fl, key: k, paint: fl.paintable ? paintOf(c) : null, x, y: 0.035, z, yaw: tmpAt.th + (c.dir < 0 ? Math.PI : 0) + (cr ? hurt.skew * 0.5 : 0), roll: cr && bk ? hurt.lean * 1.27 : 0, v: c.v * (c.dir || 1), shed: true }); if (bk && !c._thrown && !cr) actorRenderer.riders(k, c._rid || (c._rid = ++ridN), x, 0.035, z, tmpAt.th + (c.dir < 0 ? Math.PI : 0), 0); else if (!bk) aboard(c, k, x, z, tmpAt.th + (c.dir < 0 ? Math.PI : 0), cr); continue; }
      const key = cle(c);
      const fl = trafficFleets[key];
      if (!fl || counts[key] >= fl.count) continue;
      const th = tmpAt.th + (c.dir < 0 ? Math.PI : 0);
      const idx = counts[key]++; if (fl.paintable) fl.tint(idx, paintOf(c)); if (fl.car) { fl.set(idx, x, 0.035, z, th, 0, c.wheel || 0, 0, (c.cur || c.v || 0) < 0.4 || c.brake > 0.2 ? 1 : 0); aboard(c, key, x, z, th, false); continue; }
      {
        fl.set(idx, x, 0.035, z, th, 0, fl.two ? (c.wheel || 0) * 0.3 : 1);      // (two-wheelers: how far it has rolled; the others, the bus, take their size there)
        if (TWO.test(key) && !c._thrown && (x - cx) ** 2 + (z - cz) ** 2 < 120 * 120) actorRenderer.riders(key, c._rid || (c._rid = ++ridN), x, 0.035, z, th, 0);
        if (!fl.two && fl.size) moves.at(key, x, 0.035, z, th, fl.size[0] / 2 + 0.1, fl.size[1] + 0.2, fl.size[2] / 2 + 0.1);
        trCol.setRGB(1, 1, 1);
        if (!fl.two) for (const m of fl.meshes) m.setColorAt(idx, trCol);
      }
    }
    for (const [k, fl] of Object.entries(trafficFleets)) {
      if (!fl) continue;
      const used = counts[k]; if (fl.two) fl.eye(camera); if (fl.car || fl.two) { fl.draw(used); continue; }
      for (const m of fl.meshes) {
        m.visible = used > 0;
        m.count = used;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }

  }
  function drawParked(cdt) {
    const cx = camera.position.x, cz = camera.position.z;
    // 5b. Sync Real Collidable Parked Cars from roam.garees (100% solid, stealable with F, crushable/burnable by Tank & blasts!)
    if (parkedCarFleet && roam && roam.garees) {
      const n = { car: 0, sedan: 0, suv: 0, taxi: 0 };
      for (const k of roam.garees) {
        const kind = parkedKind(k), fl = parkedFleets[kind]; if (!fl || n[kind] >= fl.count) continue;
        world.road.at(k.s, tmpAt);
        const px = k.X ?? tmpAt.x + Math.cos(tmpAt.th) * k.d;
        const pz = k.Z ?? tmpAt.z - Math.sin(tmpAt.th) * k.d;
        if ((px - cx) ** 2 + (pz - cz) ** 2 > 140 * 140) continue;
        const pth = k.H ?? tmpAt.th + Math.PI, hurt = smash && smash.ofParked(k);
        if (hurt && hurt.dm.any) { wreckQ.push({ body: hurt, fleet: fl, key: 'parked-' + kind, paint: tintOfParked(k), x: px, y: 0.035, z: pz, yaw: pth + (hurt.skew || 0) * 0.4, v: 0, shed: true }); if (k._crushed) burnOut(k, px, pz, cdt); continue; }
        fl.set(n[kind], px, 0.035, pz, pth, 0, Math.abs(k.id ?? k.s) % 6, ((Math.abs(Math.round((k.id ?? k.s) * 5)) % 5) - 2) * 0.09); fl.tint(n[kind]++, tintOfParked(k));
      }
      for (const [kind, fl] of Object.entries(parkedFleets)) fl.draw(n[kind]);
    }

  }
  function drawMachines(cdt) {
    // 6. Sync Army Tank (forces.tank) & Natraj Armed Helicopter (roam.gun.hel!)
    if (tankGroup && forces && forces.tank) {
      const tk = forces.tank;
      tankGroup.visible = true;
      tankGroup.position.set(tk.x, tk.y || 0, tk.z); moves.at(tk, tk.x, tk.y || 0, tk.z, tk.th || 0, 2, 3, 4);
      tankGroup.rotation.y = tk.th || 0;
      if (tankTurret) tankTurret.rotation.y = (tk.turretYaw || tk.th || 0) - (tk.th || 0);
      if (Math.abs(tk.v || 0) > 0.75) crushNearbyVehicles(tk.x, tk.z, 4.8, true);
    } else if (tankGroup) tankGroup.visible = false;

    if (heliGroup && roam.gun && roam.gun.hel) {
      const g = roam.gun.hel;
      heliGroup.visible = !g.detruit;
      heliGroup.position.set(g.x, g.y, g.z);
      heliGroup.rotation.set(g.tang || 0, g.th || 0, g.roul || 0, 'YXZ');
      if (heliRotor) heliRotor.rotation.y += cdt * (2 + (g.om || 0) * 28);
      if (heliGroup.userData.tailRot) heliGroup.userData.tailRot.rotation.x += cdt * (3 + (g.om || 0) * 34);
    } else if (heliGroup) heliGroup.visible = false;
    if (enemyHeliGroup && forces && forces.heli) {
      const eh = forces.heli;
      enemyHeliGroup.visible = !eh.dead;
      enemyHeliGroup.position.set(eh.x, eh.y, eh.z);
      enemyHeliGroup.rotation.set(eh.pitch || 0, eh.th || 0, eh.roll || 0, 'YXZ');
      if (enemyHeliRotor) enemyHeliRotor.rotation.y += cdt * 26;
      if (enemyHeliGroup.userData.tailRot) enemyHeliGroup.userData.tailRot.rotation.x += cdt * 32;
    } else if (enemyHeliGroup) enemyHeliGroup.visible = false;

    // 6b. Sync Football, Cricket Ball, Bat Pickups, Jetpack Pickups, Armoury Beacon & Held Weapons!
    if (footballMesh && sports?.fb) {
      footballMesh.visible = true;
      footballMesh.position.set(sports.fb.x, Math.max(0.16, sports.fb.y), sports.fb.z);
      footballMesh.rotation.set(sports.fb.rx || 0, sports.fb.ry || 0, sports.fb.rz || 0);
    }
    if (cricketBallMesh && sports?.cb) {
      cricketBallMesh.visible = true;
      cricketBallMesh.position.set(sports.cb.x, Math.max(0.06, sports.cb.y), sports.cb.z);
      cricketBallMesh.rotation.set(sports.cb.rx || 0, sports.cb.ry || 0, sports.cb.rz || 0);
    }
    for (const b of batPickups) {
      b.g.visible = b.pk.cool <= 0;
      b.bat.rotation.y = roam.temps * 1.6;
      b.bat.position.y = 0.36 + Math.sin(roam.temps * 3.0) * 0.05;
    }
    for (const jp of jetpackPickups) {
      jp.g.visible = true;
      jp.g.rotation.y = roam.temps * 1.1;
    }
    if (armouryBeacon) {
      armouryBeacon.visible = true;
      const sc = 1 + Math.sin(roam.temps * 4) * 0.12;
      armouryBeacon.scale.set(sc, 1, sc);      // the ring lies flat (XZ): scale it in X and Z, not Y
    }
    // Jetpack roaring flames when flying
    if (roam.mode === 'pied' && roam.jet && roam.jet.t > 0 && roam.j.y > 0.35 && smokeTimer === 0) {
      const j = roam.j, bx = j.x - Math.sin(j.th) * 0.28, bz = j.z - Math.cos(j.th) * 0.28;
      vfx.spawnFire(bx, j.y + 0.85, bz, (Math.random() - 0.5) * 0.4, -3.5, (Math.random() - 0.5) * 0.4, 0.75, 0.22);
      vfx.spawnSmoke(bx, j.y + 0.55, bz, (Math.random() - 0.5) * 0.6, -1.8, (Math.random() - 0.5) * 0.6, 0.9, 0.6);
    }
    // Held weapon mesh positioned in Hero's right hand
    const j = roam.j, onFoot = roam.mode === 'pied';
    const wId = weapons ? weapons.active : 'fist';
    // 7. Sync ALL Gun Muzzle Flashes, HDR Tracers, Gunship Missiles, RPG Rockets, Tank Shells & Kamehameha!
    vfx.beginProjectiles();
    if (roam.gun) {
      for (const t of roam.gun.traits || []) {
        vfx.drawTracer(t.x0, t.y0, t.z0, t.x1, t.y1, t.z1, 0xffcc44, 1.8);
        if (!t._vfx) {
          t._vfx = true;
          vfx.triggerMuzzleFlash(t.x0, t.y0, t.z0, 1.8); { const l = Math.hypot(t.x1 - t.x0, t.z1 - t.z0) || 1; if (smash) smash.hit(t.x1, t.y1, t.z1, (t.x1 - t.x0) / l, (t.z1 - t.z0) / l, 0.05, 0.025, 0.3, 0.6); }
          for (let i = 0; i < 6; i++) vfx.spawnSpark(t.x1, t.y1, t.z1, (Math.random() - 0.5) * 8, 2 + Math.random() * 5, (Math.random() - 0.5) * 8, 0.3);
        }
      }
      for (const q of roam.gun.roquettes || []) {
        vfx.drawRocket(q.x, q.y, q.z, q.dx, q.dy, q.dz);
        if (!q._vfx) { q._vfx = true; vfx.triggerMuzzleFlash(q.x, q.y, q.z, 2.5); }
      }
    }
    if (weapons) {
      for (const b of weapons.bullets || []) {
        vfx.drawTracer(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, 0xffe070, 1.25);
        if (!b._vfx) {
          b._vfx = true; { const l = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) || 1; if (smash) smash.hit(b.x1, b.y1, b.z1, (b.x1 - b.x0) / l, (b.z1 - b.z0) / l, 0.05, 0.025, 0.3, 0.6); }
          vfx.triggerMuzzleFlash(b.x0, b.y0, b.z0, 1.2);
          for (let i = 0; i < 5; i++) vfx.spawnSpark(b.x1, b.y1, b.z1, (Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6, 0.28);
        }
      }
      for (const q of weapons.rockets || []) {
        vfx.drawRocket(q.x, q.y, q.z, q.dx, q.dy, q.dz);
        if (!q._vfx) { q._vfx = true; vfx.triggerMuzzleFlash(q.x, q.y, q.z, 2.2); }
      }
    }
    if (forces) {
      for (const b of forces.tracers || []) {
        const hex = b.col && b.col[1] > 0.9 && b.col[0] < 0.5 ? 0x55ff77 : 0xffaa33;
        vfx.drawTracer(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, hex, (b.w || 0.04) * 28);
        if (!b._vfx) {
          b._vfx = true;
          vfx.triggerMuzzleFlash(b.x0, b.y0, b.z0, 0.9);
        }
      }
      for (const q of forces.shells || []) {
        vfx.drawRocket(q.x, q.y, q.z, q.dx, q.dy, q.dz);
        if (!q._vfx) { q._vfx = true; vfx.triggerMuzzleFlash(q.x, q.y, q.z, 2.8); }
      }
    }
    if (weapons && weapons.kame) {
      const km = weapons.kame;
      const yaw = km.yaw ?? roam.j.th, pitch = km.pitch || 0;
      const fx = Math.sin(yaw) * Math.cos(pitch), fz = Math.cos(yaw) * Math.cos(pitch);
      const ox = roam.j.x + fx * 0.62, oy = (roam.j.y || 0) + (roam.j.alt || 0) + 1.28, oz = roam.j.z + fz * 0.62;
      const pulse = 1 + Math.sin(performance.now() * 0.045) * 0.16;
      kameGroup.visible = true;
      kameGroup.position.set(ox, oy, oz);
      if (km.phase === 'charge') {
        const p = Math.min(1, (km.t || 0) / Math.max(0.1, km.dur || 1.35));
        kameOrb.visible = true;
        kameOrb.scale.setScalar((0.10 + p * 0.30) * pulse);
        kameBeamRoot.visible = false;
        kameLight.intensity = 28 + p * 95;
        camShake = Math.max(camShake, p * 0.16);
        if (Math.random() < 0.65) {
          const a = Math.random() * 6.283, r = 2.6 - p * 1.4;
          vfx.spawnSpark(ox + Math.cos(a) * r, oy + (Math.random() - 0.5) * 1.6, oz + Math.sin(a) * r, -Math.cos(a) * 5.5, (Math.random() - 0.5) * 2, -Math.sin(a) * 5.5, 0.25);
        }
      } else {
        const len = 95;
        kameOrb.visible = true;
        kameOrb.scale.setScalar(0.42 * pulse);
        kameBeamRoot.visible = true;
        kameBeamRoot.rotation.set(-pitch, yaw, 0, 'YXZ');
        kameCore.scale.set(pulse, pulse, len);
        kameOuter.scale.set(1.15 * pulse, 1.15 * pulse, len);
        kameImpact.position.set(0, 0, len * 0.72);
        kameImpact.scale.setScalar(1.25 * pulse);
        const tNow = performance.now() * 0.008;
        for (let i = 0; i < kameRings.length; i++) {
          const u = (tNow + i / kameRings.length) % 1;
          kameRings[i].position.set(0, 0, 2.5 + u * (len * 0.72));
          kameRings[i].scale.setScalar(0.85 + Math.sin(u * Math.PI) * 0.9);
          kameRings[i].rotation.z = tNow * 3 + i;
        }
        kameLight.intensity = 160 * pulse;
        camShake = Math.max(camShake, 0.35);
      }
    } else {
      kameGroup.visible = false;
      kameLight.intensity = 0;
    }

    { const v = carMode ? null : roam.mode === 'moto' ? roam.moto : roam.mode === 'auto' ? roam.auto : null, nuit = U.night.value > 0.3;
      if (carMode) { world.road.at(world.p.s, tmpAt); headlights(tmpAt.x + Math.cos(tmpAt.th) * world.p.d, 0, tmpAt.z - Math.sin(tmpAt.th) * world.p.d, tmpAt.th + (world.p.yaw || 0), nuit); }
      else if (!v && nuit && roam.mode === 'pied' && U.mains.value < 0.35) torch(roam.j); else headlights(v ? v.x : 0, v ? v.hy || 0 : 0, v ? v.z : 0, v ? v.th : 0, nuit && !!v && !v.wrecked); }
    if (street) { if (carMode) { world.road.at(world.p.s, tmpAt); street.begin(); street.scenery(cdt, tmpAt.x + Math.cos(tmpAt.th) * world.p.d, tmpAt.z - Math.sin(tmpAt.th) * world.p.d); } street.draw(cdt); street.end(cdt); } vfx.step(cdt); localLights(); actorRenderer.commit();
  }

  // the town living its life behind the title screen: the same traffic and townsfolk as in the game, around the point s of the road
  let ready = false;
  let famousP = null; async function prepare() { const pack = buildKit(scene, 'story', 'story_a').catch((e) => { console.warn('story pack', e); return null; }); await initGame(); await solidLoad; await acteurs.charger().catch((e) => console.warn('actors', e)); street = await createStreet({ scene, camera, roam, world, crash, actors: actorRenderer, hearing, vfx, brk, getLife, crowdSize: crowdSize || { max: 12, R: 45 }, ui }).catch((e) => { console.warn('street', e); return null; }); window.__street = street; ready = true; dressAll(); onReady();
    famousP = !street ? Promise.resolve(null) : createFamous({ pack: await pack, scene, camera, roam, world, actors: actorRenderer, hearing, vfx, street, crowdSize: crowdSize || { max: 12, R: 45 }, skids, getSolid: () => solid }).then(async (f) => { if (METRO && window.__metro && (window.__metro.index.live || []).length) f.town = (await import('./lively.js')).liven(f, window.__metro.index.live); street.plugs.unshift(f); street.famous = f; window.__famous = f; dressAll(); return f; }).catch((e) => { console.warn('famous', e); return null; }); }
  function attract(dt, s) {
    if (!ready || active || !dt) return; const cdt = Math.min(dt, 0.05), p = world.p; world.libre = true; p.s = s; p.d = 60; p.v = 0; p.yaw = 0;
    rebuildWorld(cdt); world.stepLibre(cdt); actorRenderer.resetFrame(cdt); wreckQ = []; drawRoadLife(); drawTraffic(cdt, new Set()); wrecks.frame(wreckQ, crash, cdt); if (street) { street.begin(); street.scenery(cdt, camera.position.x, camera.position.z); street.draw(cdt); street.end(cdt); } actorRenderer.commit(); U.hlOn.value = 0;
  }

  // what the hands and feet are doing to the vehicle, for its engine and tyres
  function hear(dt) { const k = (...a) => a.some((n) => keys.has(n)), m = roam.manette || { x: 0, y: 0 }, on = !carMode && roam.mode === 'pied', up = (k('w', 'z', 'ArrowUp') ? 1 : 0) + (carMode ? pad.gas : m.y > 0.1 ? m.y : 0) + (pad.gas ? 1 : 0), back = k(' ') || k('s', 'ArrowDown') || pad.brake || (roam.manche && roam._btns && roam._btns.frein.classList.contains('on'));
    hearing.frame(camera, { mode: carMode ? 'car' : roam.mode, dt, input: { gas: on || back ? 0 : Math.min(1, up), brake: !on && !!back, steer: (k('d', 'ArrowRight') ? 1 : 0) - (k('a', 'ArrowLeft') ? 1 : 0) + (carMode ? pad.steer : m.x || 0), nos: carMode ? k('Shift', 'n') || pad.nos : !!roam.nosActive } }); }

  return { cle,
    get actors() { return actorRenderer; },
    prepare, attract(dt, s) { attract(dt, s); if (hearing) hearing.frame(camera, { mode: 'title', dt, input: null }); }, get hearing() { return hearing; }, get street() { return street; }, get famous() { return famousP; }, knock, get ready() { return ready; }, get mode() { return !active ? 'title' : carMode ? 'car' : roam ? roam.mode : ''; }, get roam() { return roam; }, get world() { return world; }, get camera() { return CAM_MODES[camModeIdx]; }, exitCarMode,
    // the engine stops only for the pause menu
    keys, get sound() { return sound; }, get smash() { return smashScore; }, get blows() { return smash; }, spawnExplosion, vfx,
    get crash() { return crash; }, get brk() { return brk; }, get solid() { return solid; }, get ui() { return ui; }, set extra(x) { extra = x; }, get extra() { return extra; }, get actors3() { return actorRenderer; },
    get tricks() { return tricks; }, get skids() { return skids; }, set hud(h) { hud = h; },
    useTouch(act) { touch = createTouch({ canvas: domCanvas, game: this, act }); return touch; },
    unlock() { if (sound && !sound.started) { sound.start(); sound.started = true; } },
    start, stop, step(dt) { step(dt); if (active && dt) hear(dt); }, cycleCam, setCamMode, nextRadio, enterSmashMode,
    toggle: () => (active ? stop() : start()),
    isActive: () => active,
    getSpeedBlur: () => {
      if (!active || !roam) return 0;
      if (carMode) return Math.min(1.0, Math.max(0, (Math.abs(world?.p?.v || 0) - 9.0) / 28) + (keys.has('Shift') ? 0.45 : 0));
      const v = roam.mode === 'moto' ? Math.abs(roam.moto?.v || 0) : roam.mode === 'auto' ? Math.abs(roam.auto?.v || 0) : 0;
      const nosBoost = roam.nosActive ? 0.55 : 0;
      return Math.min(1.0, Math.max(0, (v - 7.5) / 26) + nosBoost);
    },
  };
}
