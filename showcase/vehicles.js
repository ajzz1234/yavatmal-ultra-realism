// Vehicles modelled in code for the realism preview, after the traffic in Street View of B C Mor Marg:
//  - the auto-rickshaw (black tub, yellow canvas roof, three wheels),
//  - small hatchbacks and compact sedans in the usual white / silver / grey / red / blue,
//  - the game's Yamaha RX100 (src/rx100.js), parked on its side stand.
// Every model is a set of merged geometries, one per material, drawn as InstancedMesh: paint colours come from instance colours,
// and moving traffic only rewrites matrices each frame.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PIECES_RX } from '../src/rx100.js';

const MAT = {
  paint: new THREE.MeshPhysicalNodeMaterial({ color: 0xffffff, roughness: 0.24, metalness: 0.35, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.35 }),
  glass: new THREE.MeshPhysicalNodeMaterial({ color: 0x0b1014, roughness: 0.03, metalness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.9 }),
  rubber: new THREE.MeshStandardNodeMaterial({ color: 0x121213, roughness: 0.88 }),
  chrome: new THREE.MeshStandardNodeMaterial({ color: 0xdce0e4, roughness: 0.14, metalness: 1.0, envMapIntensity: 1.5 }),
  plastic: new THREE.MeshStandardNodeMaterial({ color: 0x1b1c1f, roughness: 0.55 }),
  canvas: new THREE.MeshStandardNodeMaterial({ color: 0xf2c21a, roughness: 0.85, side: THREE.DoubleSide }),
  head: new THREE.MeshStandardNodeMaterial({ color: 0xfffaf0, roughness: 0.08, emissive: 0xffe8b8, emissiveIntensity: 0.35 }),
  tail: new THREE.MeshStandardNodeMaterial({ color: 0x8a0a0a, roughness: 0.18, emissive: 0xff1408, emissiveIntensity: 0.5 }),
  plate: new THREE.MeshStandardNodeMaterial({ color: 0xf2f0e8, roughness: 0.5 }),
};

// Soft radial contact shadow decal placed just above road surface under every vehicle
let _shadowMat = null;
function contactShadowMaterial() {
  if (_shadowMat) return _shadowMat;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 14, 64, 64, 62);
  gr.addColorStop(0.0, 'rgba(0,0,0,0.72)');
  gr.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  gr.addColorStop(0.82, 'rgba(0,0,0,0.14)');
  gr.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  _shadowMat = new THREE.MeshBasicNodeMaterial({
    map: t, transparent: true, depthWrite: false, opacity: 0.85,
    polygonOffset: true, polygonOffsetFactor: -3
  });
  return _shadowMat;
}
function contactShadowGeo(w, l) {
  const g = new THREE.PlaneGeometry(w * 1.18, l * 1.12);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.018, 0);
  return g;
}

// Track emissive lamp materials so Dusk/Night mode can switch on headlights & taillights
const LAMP_HEADS = [MAT.head];
const LAMP_TAILS = [MAT.tail];
export function setVehicleLights(power = 0.35) {
  for (const m of LAMP_HEADS) m.emissiveIntensity = power * 3.8;
  for (const m of LAMP_TAILS) m.emissiveIntensity = power * 2.6;
}

// Simple, well-proportioned seated commuter rider for moving two-wheelers
function buildRiderMeshes(seatY = 0.78, seatZ = -0.15, handleY = 1.0, handleZ = 0.42) {
  const geos = { skin: [], shirt: [], pants: [], helmet: [] };
  const addCyl = (arr, x0, y0, z0, x1, y1, z1, r0, r1) => {
    const p0 = new THREE.Vector3(x0, y0, z0), p1 = new THREE.Vector3(x1, y1, z1);
    const dir = new THREE.Vector3().subVectors(p1, p0), len = dir.length();
    if (len < 0.01) return;
    const g = new THREE.CylinderGeometry(r1, r0, len, 8);
    g.translate(0, len * 0.5, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    g.translate(x0, y0, z0);
    arr.push(g);
  };
  // Torso (slightly leaned forward toward handlebars)
  addCyl(geos.shirt, 0, seatY + 0.04, seatZ, 0, seatY + 0.54, seatZ + 0.14, 0.155, 0.18);
  // Shoulders
  const sh = new THREE.SphereGeometry(0.17, 10, 8); sh.scale(1.25, 0.65, 0.72); sh.translate(0, seatY + 0.52, seatZ + 0.14);
  geos.shirt.push(sh);
  // Arms reaching forward to handlebars
  for (const sd of [-1, 1]) {
    const sx = sd * 0.21, sy = seatY + 0.50, sz = seatZ + 0.14;
    const ex = sd * 0.25, ey = seatY + 0.28, ez = seatZ + 0.32;
    const hx = sd * 0.27, hy = handleY, hz = handleZ;
    addCyl(geos.shirt, sx, sy, sz, ex, ey, ez, 0.055, 0.048);
    addCyl(geos.skin, ex, ey, ez, hx, hy, hz, 0.045, 0.038);
    // Legs: thigh + shin to footpeg
    const kx = sd * 0.17, ky = seatY - 0.16, kz = seatZ + 0.24;
    const fx = sd * 0.17, fy = 0.28, fz = seatZ + 0.16;
    addCyl(geos.pants, sd * 0.10, seatY + 0.02, seatZ, kx, ky, kz, 0.075, 0.062);
    addCyl(geos.pants, kx, ky, kz, fx, fy, fz, 0.058, 0.045);
  }
  // Neck + Helmet (classic dark commuter helmet)
  addCyl(geos.skin, 0, seatY + 0.55, seatZ + 0.15, 0, seatY + 0.64, seatZ + 0.17, 0.055, 0.052);
  const helm = new THREE.SphereGeometry(0.135, 12, 10); helm.scale(0.95, 1.02, 1.08); helm.translate(0, seatY + 0.74, seatZ + 0.19);
  geos.helmet.push(helm);

  const mats = {
    skin: new THREE.MeshStandardNodeMaterial({ color: 0x8d5f42, roughness: 0.75 }),
    shirt: new THREE.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.85 }),
    pants: new THREE.MeshStandardNodeMaterial({ color: 0x222833, roughness: 0.88 }),
    helmet: new THREE.MeshPhysicalNodeMaterial({ color: 0x16181c, roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.1 }),
  };
  return Object.entries(geos).map(([k, list]) => ({ key: k, geo: merge(list), mat: mats[k] }));
}
const SHIRT_COLORS = [0xe8eef5, 0x2e5b88, 0x8b2e2e, 0xd8a848, 0x3b6e4c, 0x624b7c, 0xc76b36, 0x454a52];
const geo = (g) => (g.index ? g.toNonIndexed() : g);
const merge = (list) => { const g = mergeGeometries(list.map((x) => { const y = geo(x); for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); return y; })); g.computeBoundingSphere(); return g; };

function wheel(parts, x, y, z, r, w) {
  parts.rubber.push(new THREE.CylinderGeometry(r, r, w, 24).rotateZ(Math.PI / 2).translate(x, y, z));
  parts.chrome.push(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.012, 18).rotateZ(Math.PI / 2).translate(x, y, z));
}
// a car: a side profile (z forward, y up) extruded across with rounded edges, glass on the greenhouse, wheels, lights, plates
function car(kind) {
  const sedan = kind === 'sedan', L = sedan ? 3.99 : 3.55, W = sedan ? 1.70 : 1.58, H = sedan ? 1.50 : 1.52, wb = sedan ? 2.45 : 2.36;
  const zf = L / 2, zr = -L / 2, R = 0.3, rw = R + 0.04;
  const s = new THREE.Shape();
  s.moveTo(zr + 0.05, 0.3);
  // underside with wheel arches
  for (const zc of [-wb / 2, wb / 2]) { s.lineTo(zc - rw, 0.3); s.absarc(zc, 0.3, rw, Math.PI, 0, true); }
  s.lineTo(zf - 0.05, 0.3);
  s.quadraticCurveTo(zf + 0.02, 0.32, zf, 0.58);
  s.quadraticCurveTo(zf - 0.02, 0.78, zf - 0.22, 0.82);
  s.lineTo(sedan ? 0.95 : 0.78, 0.98);                              // bonnet
  const roofF = sedan ? 0.25 : 0.08, roofR = sedan ? -0.95 : zr + 0.38;
  s.quadraticCurveTo(sedan ? 0.62 : 0.5, 1.2, roofF, H - 0.02);   // windscreen
  s.lineTo(roofR, H);                                               // roof
  if (sedan) { s.quadraticCurveTo(-1.3, 1.25, -1.48, 1.02); s.lineTo(zr + 0.12, 0.98); s.quadraticCurveTo(zr, 0.95, zr, 0.6); }
  else { s.quadraticCurveTo(zr + 0.08, H - 0.08, zr + 0.04, 1.0); s.quadraticCurveTo(zr - 0.02, 0.8, zr, 0.58); }
  s.lineTo(zr + 0.05, 0.3);
  const bev = 0.09, body = new THREE.ExtrudeGeometry(s, { depth: W - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: 0.07, bevelSegments: 4, curveSegments: 16 });
  body.rotateY(-Math.PI / 2).translate((W - 2 * bev) / 2, 0, 0);
  const parts = { paint: [body], glass: [], rubber: [], chrome: [], plastic: [], head: [], tail: [], plate: [] };
  // side windows: a polygon just outside each flank
  const wz0 = (sedan ? -1.38 : zr + 0.48), wz1 = (sedan ? 0.82 : 0.68);
  const win = new THREE.Shape(); win.moveTo(wz0, 1.0); win.lineTo(wz0 + 0.12, H - 0.1); win.lineTo(roofF - 0.05, H - 0.1); win.lineTo(wz1, 1.0); win.lineTo(wz0, 1.0);
  for (const sd of [1, -1]) { const g = new THREE.ShapeGeometry(win); g.rotateY(sd > 0 ? -Math.PI / 2 : Math.PI / 2); g.translate(sd * (W / 2 + 0.004), 0, 0); parts.glass.push(g); }
  // B-pillar
  for (const sd of [1, -1]) parts.paint.push(new THREE.BoxGeometry(0.02, H - 1.1, 0.08).translate(sd * (W / 2 + 0.006), 1.0 + (H - 1.1) / 2, (wz0 + roofF) / 2 - 0.05));
  // windscreen and rear glass: thin slabs along the slopes
  const slab = (z0, y0, z1, y1, w) => { const l = Math.hypot(z1 - z0, y1 - y0), g = new THREE.BoxGeometry(w, 0.01, l); g.rotateX(-Math.atan2(y1 - y0, z1 - z0)); g.translate(0, (y0 + y1) / 2 + 0.012, (z0 + z1) / 2); return g; };
  parts.glass.push(slab(sedan ? 0.9 : 0.74, 1.0, roofF + 0.02, H - 0.04, W - 0.26));
  parts.glass.push(sedan ? slab(-1.45, 1.03, roofR + 0.05, H - 0.05, W - 0.3) : slab(zr + 0.06, 1.02, zr + 0.16, H - 0.1, W - 0.3));
  // bumpers, grille, lights, plates, mirrors
  parts.plastic.push(new THREE.BoxGeometry(W - 0.06, 0.2, 0.12).translate(0, 0.42, zf - 0.02), new THREE.BoxGeometry(W - 0.06, 0.2, 0.12).translate(0, 0.42, zr + 0.02));
  parts.plastic.push(new THREE.BoxGeometry(W * 0.45, 0.14, 0.04).translate(0, 0.66, zf + 0.0));
  for (const sd of [1, -1]) {
    parts.head.push(new THREE.BoxGeometry(0.32, 0.13, 0.06).translate(sd * (W / 2 - 0.24), 0.72, zf - 0.07));
    parts.tail.push(new THREE.BoxGeometry(0.2, 0.22, 0.05).translate(sd * (W / 2 - 0.14), sedan ? 0.86 : 0.88, zr + 0.02));
    parts.plastic.push(new THREE.BoxGeometry(0.16, 0.1, 0.08).translate(sd * (W / 2 + 0.07), 1.02, wz1 - 0.08));
    for (const zc of [-wb / 2, wb / 2]) wheel(parts, sd * (W / 2 - 0.12), R, zc, R, 0.19);
  }
  parts.plate.push(new THREE.BoxGeometry(0.5, 0.12, 0.02).translate(0, 0.42, zf + 0.05), new THREE.BoxGeometry(0.5, 0.12, 0.02).translate(0, 0.45, zr - 0.05));
  return parts;
}
// the auto-rickshaw (forward +z): black tub, a narrow cowl with one headlamp, a yellow canvas roof over an open cabin
function auto() {
  const parts = { paint: [], glass: [], rubber: [], chrome: [], plastic: [], canvas: [], head: [], tail: [], plate: [] };
  const tub = new THREE.Shape(); tub.moveTo(-1.25, 0.28); tub.lineTo(0.1, 0.28); tub.lineTo(0.1, 0.86); tub.lineTo(-1.2, 0.86); tub.quadraticCurveTo(-1.3, 0.8, -1.28, 0.5); tub.lineTo(-1.25, 0.28);
  const tg = new THREE.ExtrudeGeometry(tub, { depth: 1.18, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3 }); tg.rotateY(-Math.PI / 2).translate(0.59, 0, 0); parts.paint.push(tg);
  const cowl = new THREE.Shape(); cowl.moveTo(0.05, 0.28); cowl.lineTo(1.12, 0.32); cowl.quadraticCurveTo(1.3, 0.45, 1.22, 0.78); cowl.quadraticCurveTo(1.1, 1.02, 0.62, 1.06); cowl.lineTo(0.05, 0.92); cowl.lineTo(0.05, 0.28);
  const cg = new THREE.ExtrudeGeometry(cowl, { depth: 0.84, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 }); cg.rotateY(-Math.PI / 2).translate(0.42, 0, 0); parts.paint.push(cg);
  // cabin floor, rear bench and back rest
  parts.plastic.push(new THREE.BoxGeometry(1.1, 0.16, 0.55).translate(0, 0.94, -0.85), new THREE.BoxGeometry(1.1, 0.5, 0.1).translate(0, 1.2, -1.12), new THREE.BoxGeometry(0.5, 0.12, 0.35).translate(0, 1.0, 0.1));
  // windscreen and its frame
  const ws = new THREE.BoxGeometry(1.06, 0.62, 0.012); ws.rotateX(0.18).translate(0, 1.38, 0.55); parts.glass.push(ws);
  for (const sd of [1, -1]) parts.chrome.push(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 6).translate(sd * 0.55, 1.42, 0.52), new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6).translate(sd * 0.62, 1.32, -1.2));
  // the canvas roof: an arched sheet from the windscreen to the back
  const roof = new THREE.BufferGeometry(), pos = [], nor = [], uvs = [], idx = [], NA = 10, z0 = -1.32, z1 = 0.62, Rr = 1.0, A = 0.7;
  for (let i = 0; i <= NA; i++) for (const z of [z0, z1]) { const an = -A + 2 * A * i / NA; pos.push(Math.sin(an) * Rr, 0.85 + Math.cos(an) * Rr, z); nor.push(Math.sin(an), Math.cos(an), 0); uvs.push(i / NA, z === z0 ? 0 : 1); }
  for (let i = 0; i < NA; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  roof.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); roof.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); roof.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); roof.setIndex(idx);
  parts.canvas.push(roof);
  parts.canvas.push(new THREE.BoxGeometry(1.26, 0.72, 0.02).translate(0, 1.38, -1.3));                       // back panel
  for (const sd of [1, -1]) parts.canvas.push(new THREE.BoxGeometry(0.02, 0.32, 1.1).translate(sd * 0.63, 1.62, -0.75));   // side valances
  // lamp, handlebar, wheels
  parts.head.push(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 14).rotateX(Math.PI / 2).translate(0, 0.98, 1.17));
  parts.chrome.push(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 6).rotateZ(Math.PI / 2).translate(0, 1.18, 0.38));
  for (const sd of [1, -1]) parts.tail.push(new THREE.BoxGeometry(0.1, 0.1, 0.03).translate(sd * 0.5, 0.7, -1.3));
  wheel(parts, 0, 0.22, 1.0, 0.22, 0.12); wheel(parts, 0.58, 0.22, -0.82, 0.22, 0.12); wheel(parts, -0.58, 0.22, -0.82, 0.22, 0.12);
  parts.plate.push(new THREE.BoxGeometry(0.36, 0.12, 0.02).translate(0, 0.5, -1.31));
  return parts;
}

// the RX100 of the game: its vertices carry their own colours and a material number (0 matte, 1 paint, 2 chrome, 3 lamp, 4 decal)
function rx100Parts() {
  const P = PIECES_RX, out = { 0: [], 1: [], 2: [], 3: [], 4: [] };
  const add = ({ v, i }, mtx) => {
    const by = { 0: [], 1: [], 2: [], 3: [], 4: [] };
    const ok = (k) => Number.isFinite(v[k * 15]) && Number.isFinite(v[k * 15 + 1]) && Number.isFinite(v[k * 15 + 2]);
    for (let t = 0; t < i.length; t += 3) { if (!ok(i[t]) || !ok(i[t + 1]) || !ok(i[t + 2])) continue; const m = Math.round(v[i[t] * 15 + 11]); (by[m] || by[0]).push(i[t], i[t + 1], i[t + 2]); }
    for (const m of Object.keys(by)) {
      const L = by[m]; if (!L.length) continue;
      const p = new Float32Array(L.length * 3), n = new Float32Array(L.length * 3), c = new Float32Array(L.length * 3), u = new Float32Array(L.length * 2);
      L.forEach((k, j) => { for (let q = 0; q < 3; q++) { p[j * 3 + q] = v[k * 15 + q]; n[j * 3 + q] = v[k * 15 + 3 + q]; c[j * 3 + q] = v[k * 15 + 6 + q]; } u[j * 2] = v[k * 15 + 9]; u[j * 2 + 1] = v[k * 15 + 10]; });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
      if (mtx) g.applyMatrix4(mtx);
      out[m].push(g);
    }
  };
  add(P.corps()); add(P.avant()); add(P.bequille());
  add(P.roue(false), new THREE.Matrix4().makeTranslation(0, P.RR, P.AV)); add(P.roue(true), new THREE.Matrix4().makeTranslation(0, P.RR, P.AR));
  const dec = new THREE.CanvasTexture(P.decalques()); dec.colorSpace = THREE.SRGBColorSpace;
  const mats = {
    0: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6 }),
    1: MAT.paint,
    2: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.15, metalness: 1.0 }),
    3: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.1, emissive: 0xffe6b0, emissiveIntensity: 0.3 }),
    4: new THREE.MeshStandardNodeMaterial({ map: dec, alphaTest: 0.35, roughness: 0.4 }),
  };
  const parts = {};
  for (const m of Object.keys(out)) if (out[m].length) parts['rx' + m] = { geo: mergeGeometries(out[m]), mat: mats[m] };
  return parts;
}

// ------------------------------------------------------------------ fleets: one InstancedMesh per (model, material)
const PAINTS = { car: [0xf2f2f0, 0xf2f2f0, 0xd8dadc, 0xc6c8ca, 0x8b8f94, 0x3b3f45, 0x9a1a1a, 0x1c3c78, 0xe8e2d0, 0x14161a], auto: [0x141416, 0x141416, 0x1f5a2a], bike: [0x8a0a0a, 0x141416, 0x0a1a4a, 0x8b8f94, 0xb0b2b4] };
export function makeFleet(scene, kind, count) {
  let parts;
  if (kind === 'rx100') parts = rx100Parts();
  else {
    const raw = kind === 'auto' ? auto() : car(kind);
    parts = {};
    for (const [m, list] of Object.entries(raw)) if (list.length) parts[m] = { geo: merge(list), mat: MAT[m] };
  }
  const meshes = [], palette = kind === 'auto' ? PAINTS.auto : kind === 'rx100' ? PAINTS.bike : PAINTS.car, col = new THREE.Color();
  for (const [m, p] of Object.entries(parts)) {
    const im = new THREE.InstancedMesh(p.geo, p.mat, count);
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    if (m === 'paint' || m === 'rx1') for (let i = 0; i < count; i++) im.setColorAt(i, col.setHex(palette[(i * 7 + 3) % palette.length]));
    scene.add(im); meshes.push(im);
  }
  const dummy = new THREE.Object3D();
  return {
    count, meshes,
    set(i, x, y, z, yaw, lean = 0) {
      dummy.position.set(x, y, z); dummy.rotation.set(0, yaw, lean, 'YXZ'); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      for (const im of meshes) im.setMatrixAt(i, dummy.matrix);
    },
    hide(i) { dummy.position.set(0, -50, 0); dummy.scale.set(0.001, 0.001, 0.001); dummy.updateMatrix(); for (const im of meshes) im.setMatrixAt(i, dummy.matrix); },
    commit() { for (const im of meshes) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); } },
  };
}

// ------------------------------------------------------------------ real models: any GLB / glTF dropped in assets/models/ and named in
// assets/models/models.json. The model is scaled to its real length, set on the ground, centred, turned to face +z, and every mesh of it
// becomes one InstancedMesh with its own materials. A missing or broken file falls back to the code-built vehicle.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
let loader = null;
function gltfLoader() {
  if (loader) return loader;
  const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.185.1/examples/jsm/libs/draco/gltf/');
  loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
  return loader;
}
export async function readModels() {
  try { const t = new URLSearchParams(location.search).get('models'); const r = await fetch('assets/models/models' + (t ? '.' + t : '') + '.json', { cache: 'no-store' }); return r.ok ? await r.json() : {}; } catch { return {}; }
}
// spec: { file, length (m, front to back), yaw (degrees, extra turn if the model does not face +z), paint (material name to recolour, optional) }
export async function makeFleetGLB(scene, spec, count, palette) {
  const url = /^https?:/.test(spec.file) || spec.file.startsWith('assets/') ? spec.file : 'assets/models/' + spec.file;
  const gltf = await gltfLoader().loadAsync(url);
  const root = gltf.scene; root.updateMatrixWorld(true);
  // turn so the long axis runs along z, then the configured extra yaw
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
  const turn = new THREE.Matrix4().makeRotationY((!spec.keepAxis && size.x > size.z ? Math.PI / 2 : 0) + THREE.MathUtils.degToRad(spec.yaw || 0));
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const parts = [];
  for (const o of meshes) {
    const g = o.geometry.clone();
    // compressed models store positions as quantized integers: expand every attribute to plain floats before moving it, or anything
    // outside the integer range gets clipped (roofs, tree tops)
    for (const k of Object.keys(g.attributes)) {
      const a = g.attributes[k];
      if (a.isInterleavedBufferAttribute || a.normalized || !(a.array instanceof Float32Array)) {
        const n = a.itemSize, f = new Float32Array(a.count * n), get = [(i) => a.getX(i), (i) => a.getY(i), (i) => a.getZ(i), (i) => a.getW(i)];
        for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = get[j](i);
        g.setAttribute(k, new THREE.BufferAttribute(f, n));
      }
    }
    g.applyMatrix4(o.matrixWorld); g.applyMatrix4(turn);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'uv1', 'color', 'tangent'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    parts.push({ g, mats, multi: Array.isArray(o.material) });
  }
  // scale to the real length, bottom on the ground, centred
  const b2 = new THREE.Box3(); for (const p of parts) { p.g.computeBoundingBox(); b2.union(p.g.boundingBox); }
  const s2 = b2.getSize(new THREE.Vector3()), c = b2.getCenter(new THREE.Vector3());
  const k = spec.height ? spec.height / Math.max(s2.y, 0.01) : (spec.length || 3.6) / Math.max(s2.z, 0.01);      // trees and props: by height
  // width: squeeze only sideways to the real width (wheels stay round seen from the side)
  const kx = spec.width ? spec.width / Math.max(s2.x * k, 0.01) : 1;
  const fix = new THREE.Matrix4().makeScale(k * kx, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -b2.min.y, -c.z));
  const out = [], col = new THREE.Color();
  for (const p of parts) {
    p.g.applyMatrix4(fix); p.g.computeBoundingSphere();
    const im = new THREE.InstancedMesh(p.g, p.multi ? p.mats : p.mats[0], count);
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    // Upgrade vehicle materials for automotive clearcoat gloss & realistic reflections
    if (spec.vehicle) {
      p.mats.forEach((m) => {
        if (!m) return;
        const n = (m.name || '').toLowerCase();
        if (n.includes('glass') || n.includes('window') || n.includes('windshield')) {
          m.roughness = 0.04; m.metalness = 0.15; m.envMapIntensity = 2.0;
        } else if (n.includes('tire') || n.includes('tyre') || n.includes('rubber') || n.includes('wheel')) {
          m.roughness = Math.max(m.roughness ?? 0.85, 0.82);
        } else if (n.includes('head') || n.includes('lamp') || n.includes('light')) {
          m.emissive = new THREE.Color(0xffe9bc); m.emissiveIntensity = 0.35; LAMP_HEADS.push(m);
        } else if (n.includes('tail') || n.includes('brake')) {
          m.emissive = new THREE.Color(0xff1408); m.emissiveIntensity = 0.5; LAMP_TAILS.push(m);
        } else {
          // Painted body panels: give rich automotive gloss instead of chalky clay
          m.roughness = Math.min(m.roughness ?? 0.5, 0.26);
          m.metalness = Math.max(m.metalness ?? 0.0, 0.22);
          m.envMapIntensity = 1.45;
        }
      });
    }
    if (spec.paint && palette && p.mats.some((m) => m.name === spec.paint)) {
      p.mats.forEach((m) => { if (m.name === spec.paint) m.color.set(0xffffff); });
      for (let i = 0; i < count; i++) im.setColorAt(i, col.setHex(palette[(i * 7 + 3) % palette.length]));
    }
    scene.add(im); out.push(im);
  }
  // Add grounded contact shadow under vehicles so they never look floaty
  if (spec.vehicle) {
    const shIM = new THREE.InstancedMesh(contactShadowGeo(s2.x * k * kx, s2.z * k), contactShadowMaterial(), count);
    shIM.castShadow = false; shIM.receiveShadow = false; shIM.frustumCulled = false;
    scene.add(shIM); out.push(shIM);
  }
  // Optional seated rider for moving two-wheelers
  if (spec.rider) {
    const riderParts = buildRiderMeshes(spec.seatY ?? 0.78, spec.seatZ ?? -0.15, spec.handleY ?? 0.98, spec.handleZ ?? 0.38);
    for (const rp of riderParts) {
      const rIM = new THREE.InstancedMesh(rp.geo, rp.mat, count);
      rIM.castShadow = true; rIM.receiveShadow = true; rIM.frustumCulled = false;
      if (rp.key === 'shirt') {
        for (let i = 0; i < count; i++) rIM.setColorAt(i, col.setHex(SHIRT_COLORS[(i * 5 + 1) % SHIRT_COLORS.length]));
      }
      scene.add(rIM); out.push(rIM);
    }
  }
  const dummy = new THREE.Object3D();
  return {
    count, meshes: out, glb: true, size: [s2.x * k * kx, s2.y * k, s2.z * k],
    stored: [],
    set(i, x, y, z, yaw, lean = 0, sc = 1) { this.stored[i] = [x, y, z, yaw, lean, sc]; dummy.position.set(x, y, z); dummy.rotation.set(0, yaw, lean, 'YXZ'); dummy.scale.set(sc, sc, sc); dummy.updateMatrix(); for (const im of out) im.setMatrixAt(i, dummy.matrix); },
    // static fleets only: draw just the instances within R of (cx, cz), packed at the front of the buffer
    cull(cx, cz, R) {
      let k = 0; const R2 = R * R;
      for (const it of this.stored) {
        if (!it) continue; const dx = it[0] - cx, dz = it[2] - cz; if (dx * dx + dz * dz > R2) continue;
        dummy.position.set(it[0], it[1], it[2]); dummy.rotation.set(0, it[3], it[4], 'YXZ'); dummy.scale.set(it[5], it[5], it[5]); dummy.updateMatrix();
        for (const im of out) im.setMatrixAt(k, dummy.matrix); k++;
      }
      for (const im of out) { im.count = k; im.instanceMatrix.needsUpdate = true; }
    },
    hide(i) { dummy.position.set(0, -50, 0); dummy.scale.set(0.001, 0.001, 0.001); dummy.updateMatrix(); for (const im of out) im.setMatrixAt(i, dummy.matrix); },
    commit() { for (const im of out) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); } },
  };
}
export const PALETTES = PAINTS;
