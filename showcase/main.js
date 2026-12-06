// Yavatmal realism preview (WebGPU): the Postal Ground and its streets rebuilt with three.js r185 from the game's OpenStreetMap data,
// modelled after Google Street View (Nov 2025) of B C Mor Marg and Tiranga Chowk: weathered cream concrete blocks with grilled balconies
// and AC units, flex shop boards over grey shutters, a divided road with a yellow-and-black median, overhead wires everywhere.
// Rendering: WebGPURenderer, TSL materials (anti-tiling photo textures), image-based light from an HDRI sky with the sun found in it,
// soft sun shadows, screen-space global illumination + AO (SSGI), temporal anti-aliasing (TRAA) and bloom.
// Game coordinates are used as they are: x = west, y = up, z = north (right-handed, so the map is not mirrored).
import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, diffuseColor, metalness, roughness, velocity, add, vec2, vec4, packNormalToRGB, unpackRGBToNormal, sample, texture, uv, mix, smoothstep, sin, color, vec3, float, fract, clamp, abs, mx_noise_float, positionWorld, positionLocal, time, uniform, screenUV, length, pow, max, step } from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { smaa } from 'three/addons/tsl/display/SMAANode.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MAP } from '../src/mapdata.js';
import { makeFleet, makeFleetGLB, readModels, PALETTES, setVehicleLights } from './vehicles.js';
import { loadPeople, makePerson, setWalk } from './people.js';
import { landmarkGeometry, signAtlas } from './landmarks.js';
import { buildPostalGround } from './postalground.js';
import { buildRealisticTrees, buildMedianShrubs } from './trees.js';
import { Ville } from '../src/ville.js';
import { buildVille3D } from './ville3d.js?v=7';
import { createGameBridge } from './game_bridge.js?v=7';

// Dynamic TSL atmosphere/weather uniforms
const uWetness = uniform(0.0);
const uNight = uniform(0.0);
const uSpeedBlur = uniform(0.0);
const uSunDir = uniform(new THREE.Vector3(0.5, 0.35, -0.5));
const uSunColor = uniform(new THREE.Color(1.0, 0.85, 0.65));
const uSunScreen = uniform(new THREE.Vector2(0.5, 0.5));
const uSunVis = uniform(0.0);
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

const RADIUS = 1200; // Full Yavatmal city radius (includes Police Station, District Hospital, Masjid, Shakti Armoury, State Bank Chowk)
const TREE_R = Number(new URLSearchParams(location.search).get('trees3d') ?? 450);      // real 3D trees radius
const Q = new URLSearchParams(location.search);
const near = (x, z, r = RADIUS) => x * x + z * z < r * r;
let seed = 12345;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// ------------------------------------------------------------------ renderer, scene, camera
const renderer = new THREE.WebGPURenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, Number(Q.get('dpr')) || 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.65, 2500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 2; controls.maxDistance = 900;

// ------------------------------------------------------------------ materials from CC0 photo textures (Poly Haven)
const tl = new THREE.TextureLoader();
const tex = (name, srgb) => { const t = tl.load(`assets/tex/${name}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const pbr = (id, o = {}) => new THREE.MeshStandardNodeMaterial({
  map: tex(id + '_diff', true),
  normalMap: tex(id + '_nor'),
  normalScale: new THREE.Vector2(1.65, 1.65),
  roughnessMap: tex(id + '_rough'),
  roughness: 1,
  metalness: 0,
  ...o
});

// No visible tiling on big surfaces: the photo is sampled twice (second time rotated and scaled), blended by a slow noise, with a macro variation.
function antiTile(mat, k = 0.21, tint = mat.color) {
  const u = uv(), map = mat.map;
  const uvB = vec2(u.x.mul(0.8).sub(u.y.mul(0.6)), u.x.mul(0.6).add(u.y.mul(0.8))).mul(k).add(0.37);
  const n = sin(u.x.mul(0.41).add(sin(u.y.mul(0.27)).mul(2))).mul(sin(u.y.mul(0.33).add(sin(u.x.mul(0.19)).mul(2))));
  const c = mix(texture(map, u), texture(map, uvB), smoothstep(-0.35, 0.35, n));
  const macro = sin(u.x.mul(0.071).add(1.3)).mul(sin(u.y.mul(0.063))).mul(0.14).add(1.0);
  mat.colorNode = vec4(c.rgb.mul(macro).mul(color(tint)), 1);
  return mat;
}

// Weathering, from Street View of the town's concrete blocks: dark rain streaks running down from every floor slab and sill,
// a dirty splash zone at street level, and big damp patches; all from world position, so no two walls look alike.
function weather(mat, amount = 1) {
  const map = mat.map, wp = positionWorld, tex = texture(map, uv()).mul(vec4(color(mat.color), 1));      // keeps the paint colour
  const streakN = mx_noise_float(vec3(wp.x.mul(0.9), wp.y.mul(0.06), wp.z.mul(0.9)));
  const underSlab = smoothstep(0.25, 0.98, fract(wp.y.div(3.2)));                 // strongest just under each floor slab
  const streak = smoothstep(0.05, 0.55, streakN).mul(underSlab).mul(0.55);
  const splash = smoothstep(1.3, 0.05, wp.y).mul(0.55).mul(mx_noise_float(wp.mul(1.7)).mul(0.35).add(0.75));
  const damp = smoothstep(0.15, 0.65, mx_noise_float(wp.mul(0.07))).mul(0.3);
  const k = clamp(streak.add(splash).add(damp).mul(amount), 0, 0.8);
  const dirty = tex.rgb.mul(vec3(0.46, 0.40, 0.35));
  // Ground-contact Ambient Occlusion (GTA 6 / UE5 grounded weight at wall bases y = 0..0.95m)
  const baseAO = smoothstep(0.0, 0.95, wp.y).mul(0.44).add(0.56);
  mat.colorNode = vec4(mix(tex.rgb, dirty, k).mul(baseAO), 1);
  mat.roughnessNode = float(0.90);
  return mat;
}
// The main road: tyre-polished tracks, kerb dust, micro-roughness variation, and dynamic monsoon rain puddles (uWetness)
function roadWear(mat, isMainRoute = true) {
  const base = mat.colorNode;
  const wp = positionWorld;
  const puddleN1 = mx_noise_float(vec3(wp.x.mul(0.09), float(0.0), wp.z.mul(0.09)));
  const puddleN2 = mx_noise_float(vec3(wp.x.mul(0.32), float(1.7), wp.z.mul(0.32))).mul(0.35);
  const puddleMask = smoothstep(0.18, 0.42, puddleN1.add(puddleN2)).mul(uWetness);
  const dampMask = clamp(uWetness.mul(0.85), 0.0, 1.0);

  let rgb = base.rgb;
  let baseRough = float(0.82);
  if (isMainRoute) {
    const d = abs(uv().x.mul(7));
    const dust = smoothstep(5.5, 7.5, d).mul(mx_noise_float(vec3(uv().y.mul(0.6), 0, d)).mul(0.3).add(0.7));
    const lane = d.sub(0.6).mod(3.4);
    const track = smoothstep(0.45, 0.0, abs(lane.sub(0.9))).add(smoothstep(0.45, 0.0, abs(lane.sub(2.5)))).mul(0.18);
    rgb = mix(base.rgb.mul(float(1).sub(track)), vec3(0.42, 0.36, 0.30), clamp(dust.mul(float(1.0).sub(dampMask.mul(0.45))), 0, 0.85));
    baseRough = mix(float(0.78), float(0.56), clamp(track.mul(3.0), 0.0, 1.0));
  }
  // Wet asphalt darkens physically, puddles become mirror-reflective with animated monsoon raindrop ripples
  const wetRgb = mix(rgb, rgb.mul(0.42), clamp(dampMask.mul(0.65).add(puddleMask.mul(0.35)), 0.0, 0.9));
  const rpCell = fract(vec2(wp.x.mul(1.35), wp.z.mul(1.35))).sub(vec2(0.5, 0.5));
  const rpDist = length(rpCell);
  const rpPhase = fract(time.mul(1.8).add(mx_noise_float(vec3(wp.x.mul(1.35).floor(), float(0.0), wp.z.mul(1.35).floor())).mul(3.1)));
  const ripple = smoothstep(0.08, 0.0, abs(rpDist.sub(rpPhase.mul(0.45)))).mul(float(1.0).sub(rpPhase)).mul(puddleMask).mul(smoothstep(0.6, 0.95, uWetness));
  mat.colorNode = vec4(wetRgb.add(vec3(0.12, 0.13, 0.15).mul(ripple)), 1);
  mat.roughnessNode = mix(mix(baseRough, float(0.24), dampMask), float(0.025).add(ripple.mul(0.18)), puddleMask);
  mat.metalnessNode = puddleMask.mul(0.18);
  mat.envMapIntensity = 1.85;
  return mat;
}
function wetPaver(mat) {
  const wp = positionWorld;
  const pn = smoothstep(0.22, 0.5, mx_noise_float(vec3(wp.x.mul(0.16), float(0.5), wp.z.mul(0.16)))).mul(uWetness);
  const baseTex = texture(mat.map, uv()).mul(vec4(color(mat.color), 1));
  mat.colorNode = vec4(mix(baseTex.rgb, baseTex.rgb.mul(0.56), uWetness.mul(0.55).add(pn.mul(0.25))), 1);
  mat.roughnessNode = mix(float(0.84), float(0.08), clamp(uWetness.mul(0.45).add(pn.mul(0.55)), 0.0, 0.95));
  mat.envMapIntensity = 1.4;
  return mat;
}
function litWindowMat() {
  const m = new THREE.MeshStandardNodeMaterial({ color: 0x121920, roughness: 0.04, metalness: 0.15, envMapIntensity: 2.1 });
  const wp = positionWorld;
  // Deterministic per-window room lighting hash from world coordinates
  const cell = vec3(wp.x.mul(0.45).floor(), wp.y.mul(0.31).floor(), wp.z.mul(0.45).floor());
  const h = mx_noise_float(cell.mul(1.73));
  const isLit = smoothstep(0.05, 0.25, h);
  const warmTint = mix(vec3(1.0, 0.78, 0.45), vec3(0.85, 0.92, 1.0), smoothstep(0.35, 0.65, mx_noise_float(cell.mul(3.1))));
  m.emissiveNode = warmTint.mul(isLit).mul(uNight).mul(1.65);
  return m;
}
const M = {
  soil: antiTile(pbr('brown_mud_dry', { color: 0xcab69c })),
  field: antiTile(pbr('dry_mud_field_001', { color: 0xdcc6ac })),
  asphalt: roadWear(antiTile(pbr('asphalt_04', { color: 0x908e8a }), 0.19), false),
  route: roadWear(antiTile(pbr('asphalt_04', { color: 0x8e8c88 }), 0.19), true),
  lane: antiTile(pbr('concrete_pavement', { color: 0xc8bfb0 })),
  paver: wetPaver(pbr('patterned_paving_02', { color: 0xd4c5b0 })),
  roof: pbr('brushed_concrete', { color: 0xbfb8aa }),
  shutter: pbr('painted_metal_shutter', { color: 0xa2a6ab, metalness: 0.45 }),
  tin: pbr('rusty_corrugated_iron', { metalness: 0.35 }),
  walls: [pbr('beige_wall_001', { vertexColors: true }), pbr('painted_plaster_wall', { vertexColors: true }), pbr('grey_plaster_02', { vertexColors: true }), pbr('damaged_plaster', { vertexColors: true }), pbr('red_brick_03', { vertexColors: true })],
  glass: litWindowMat(),
  frame: new THREE.MeshStandardNodeMaterial({ color: 0xb9b6b0, roughness: 0.32, metalness: 0.8 }),
  slab: pbr('brushed_concrete', { color: 0xd4cbbd }),
  tank: new THREE.MeshStandardNodeMaterial({ color: 0x141416, roughness: 0.55 }),
  pole: new THREE.MeshStandardNodeMaterial({ color: 0x8a9096, roughness: 0.35, metalness: 0.88 }),
  concretePole: pbr('brushed_concrete', { color: 0x969188 }),
  iron: new THREE.MeshStandardNodeMaterial({ color: 0x26282c, roughness: 0.45, metalness: 0.75 }),
  wire: new THREE.MeshStandardNodeMaterial({ color: 0x111112, roughness: 0.6 }),
  bark: pbr('bark_brown_02', { color: 0xc8baa8 }),
  ac: new THREE.MeshStandardNodeMaterial({ color: 0xdad7d0, roughness: 0.5 }),
  lampGlow: new THREE.MeshStandardNodeMaterial({ color: 0x333333, emissive: 0xffd796, emissiveIntensity: 0.0 }),
};

M.walls.slice(0, 4).forEach((m) => weather(m)); weather(M.walls[4], 0.6);

// ------------------------------------------------------------------ a small mesh builder (world-scale UVs, vertex tint)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
class MB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  // quad from centre c, half-tangent t, half-up u, normal n (counter-clockwise when t × u = n); uv in metres / scale
  quad(c, t, u, n, scale, col = [1, 1, 1], uo = [0, 0]) {
    const o = this.p.length / 3, lt = Math.hypot(...t), lu = Math.hypot(...u);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.p.push(c[0] + t[0] * a + u[0] * b, c[1] + t[1] * a + u[1] * b, c[2] + t[2] * a + u[2] * b);
      this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]);
      this.uv.push(uo[0] + (a + 1) * lt / scale, uo[1] + (b + 1) * lu / scale);
    }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // a box standing on y0, centred on (cx, cz), turned by rot (local z → (sin rot, cos rot)); faces: which of +x -x +y -y +z -z to emit
  box(cx, y0, cz, rot, w, h, d, scale, col, faces = 'XxYyZz', uo) {
    const cs = Math.cos(rot), sn = Math.sin(rot), R = [cs, 0, -sn], F = [sn, 0, cs], U = [0, 1, 0];
    const c = [cx, y0 + h / 2, cz], mul = (v, k) => [v[0] * k, v[1] * k, v[2] * k], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const wall = (n, half, tl2) => this.quad(add3(c, mul(n, half)), mul(cross(U, n), tl2), mul(U, h / 2), n, scale, col, uo);
    if (faces.includes('Z')) wall(F, d / 2, w / 2);
    if (faces.includes('z')) wall(mul(F, -1), d / 2, w / 2);
    if (faces.includes('X')) wall(R, w / 2, d / 2);
    if (faces.includes('x')) wall(mul(R, -1), w / 2, d / 2);
    if (faces.includes('Y')) this.quad(add3(c, [0, h / 2, 0]), mul(R, w / 2), mul(F, -d / 2), U, scale, col, uo);
    if (faces.includes('y')) this.quad(add3(c, [0, -h / 2, 0]), mul(R, w / 2), mul(F, d / 2), [0, -1, 0], scale, col, uo);
  }
  mesh(mat, shadow = true) {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m;
  }
}

// a flat polygon (game x, z points) at height y with metre-scale UVs
function flat(pts, y, mat, scale) {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  const p = g.attributes.position, uvA = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uvA.setXY(i, p.getX(i) / scale, p.getZ(i) / scale);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
}
const pairs = (f) => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };

// a ribbon along a polyline: offsets d0..d1 across it, at height y; v runs along in metres / scale
function ribbon(mb, pts, d0, d1, y, scale, uScale = scale) {
  let run = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.01) continue;
    const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx;
    const o = mb.p.length / 3;
    for (const [px, pz, v] of [[ax, az, run], [bx, bz, run + L]]) for (const d of [d0, d1]) {
      mb.p.push(px + nx * d, y, pz + nz * d); mb.n.push(0, 1, 0); mb.c.push(1, 1, 1); mb.uv.push(d / uScale, v / scale);
    }
    if (d1 > d0) mb.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); else mb.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    run += L;
  }
}
// a vertical strip along a polyline at offset d, from y0 to y1, facing away from the centre line when outward
function curb(mb, pts, d, y0, y1, outward, scale) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
    const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx, s = Math.sign(d) * (outward ? 1 : -1);
    const n = [nx * s, 0, nz * s], c = [(ax + bx) / 2 + nx * d, (y0 + y1) / 2, (az + bz) / 2 + nz * d];
    mb.quad(c, cross([0, 1, 0], n).map((v) => v * L / 2), [0, (y1 - y0) / 2, 0], n, scale);
  }
}

// ------------------------------------------------------------------ ground, maidan
function buildGround() {
  const g = new THREE.PlaneGeometry(3000, 3000, 1, 1); g.rotateX(-Math.PI / 2);
  const uvA = g.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 3000 / 7, uvA.getY(i) * 3000 / 7);
  const m = new THREE.Mesh(g, M.soil); m.receiveShadow = true; m.position.y = -0.02; scene.add(m);
  for (const [t, f] of MAP.areas) {
    const pts = pairs(f);
    if (!pts.some(([x, z]) => near(x, z, RADIUS + 200))) continue;
    if (t === 1) flat(pts, 0.012, M.field, 9);
    else if (t === 2) flat(pts, 0.006, M.soil, 7);
    else flat(pts, 0.004, M.lane, 4);
  }
}

// ------------------------------------------------------------------ roads: side streets, the divided loop with its median and footpaths
function kerbTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 16; const g = c.getContext('2d');
  g.fillStyle = '#e8b51a'; g.fillRect(0, 0, 64, 16); g.fillStyle = '#18181a'; g.fillRect(64, 0, 64, 16);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function dashTex() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 4, 64); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 30);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const routePts = () => { const R = MAP.route, n = MAP.n, o = []; for (let i = 0; i <= n; i++) { const k = i % n; o.push([R[k * 3], R[k * 3 + 1]]); } return o; };
// runs of the loop where no side street opens (MAP.open), inside the built area
function runs() {
  const R = MAP.route, n = MAP.n, open = MAP.open || '', out = []; let run = [];
  for (let i = 0; i <= n; i++) { const k = i % n, x = R[k * 3], z = R[k * 3 + 1]; if ((open[k] || '0') !== '0' || !near(x, z, RADIUS + 80)) { if (run.length > 1) out.push(run); run = []; continue; } run.push([x, z]); }
  if (run.length > 1) out.push(run);
  return out;
}
function buildRoads() {
  const main = new MB(), lanes = new MB();
  for (const [half, kind, f] of MAP.roads) {
    const pts = pairs(f);
    if (!pts.some(([x, z]) => near(x, z, RADIUS + 60))) continue;
    ribbon(kind >= 3 ? lanes : main, pts, -half, half, 0.02 + (4 - Math.min(kind, 4)) * 0.003, 7);
  }
  main.mesh(M.asphalt, false); lanes.mesh(M.lane, false);
  const road = new MB(), foot = new MB(), kerb = new MB(), lines = new MB(), dash = new MB(), median = new MB();
  const pts = routePts();
  ribbon(road, pts, -7.6, 7.6, 0.035, 7);
  ribbon(lines, pts, 7.0, 7.14, 0.042, 6, 0.14); ribbon(lines, pts, -7.14, -7.0, 0.042, 6, 0.14);
  ribbon(dash, pts, 3.55, 3.67, 0.042, 6, 0.12); ribbon(dash, pts, -3.67, -3.55, 0.042, 6, 0.12);
  for (const run of runs()) {
    // the median: a low concrete divider painted yellow and black, 1.2 m wide (B C Mor Marg, Street View)
    ribbon(median, run, -0.6, 0.6, 0.26, 2.5);
    curb(kerb, run, 0.6, 0.035, 0.26, true, 1.0); curb(kerb, run, -0.6, 0.035, 0.26, true, 1.0);
    // raised footpaths on both sides
    ribbon(foot, run, 7.6, 10.8, 0.17, 2.2); ribbon(foot, run, -10.8, -7.6, 0.17, 2.2);
    curb(kerb, run, 7.6, 0.035, 0.17, false, 1.0); curb(kerb, run, -7.6, 0.035, 0.17, false, 1.0);
  }
  road.mesh(M.route, false); foot.mesh(M.paver, false); median.mesh(M.slab, true);
  const k = new THREE.MeshStandardNodeMaterial({ map: kerbTex(), roughness: 0.75, side: THREE.DoubleSide }); kerb.mesh(k, false);
  const paint = new THREE.MeshStandardNodeMaterial({ color: 0xeeebe4, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  lines.mesh(paint, false);
  const dm = paint.clone(); dm.alphaMap = dashTex(); dm.alphaTest = 0.5; dash.mesh(dm, false);
}

// ------------------------------------------------------------------ the maidan wall and the other compound walls
function railTex(bars = 4) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff';
  for (let x = 0; x < 64; x += 64 / bars) g.fillRect(x + 6, 0, 3, 64);
  g.fillRect(0, 3, 64, 4); g.fillRect(0, 57, 64, 4); g.fillRect(0, 30, 64, 3);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const grill = new THREE.MeshStandardNodeMaterial({ color: 0x2a2c30, metalness: 0.7, roughness: 0.45, alphaMap: railTex(), alphaTest: 0.5, side: THREE.DoubleSide });
function buildWalls() {
  const plaster = new MB(), coping = new MB(), fence = new MB();
  for (const [x0, z0, x1, z1, h, st] of MAP.walls) {
    if (!near(x0, z0, RADIUS + 40)) continue;
    const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    ALL_SOLIDS.push([cx, cz, a, L / 2 + 0.05, 0.22, st === 1 ? 1.9 : h + 0.1]);
    if (st === 1) {      // the maidan: low cream wall, red coping, iron railing
      plaster.box(cx, 0, cz, a, L + 0.05, 0.85, 0.34, 2.5, [1.0, 0.95, 0.84]);
      coping.box(cx, 0.85, cz, a, L + 0.08, 0.12, 0.44, 2.5, [0.62, 0.3, 0.2]);
      fence.box(cx, 0.97, cz, a, L, 0.95, 0.03, 1, [1, 1, 1], 'ZzY');
      plaster.box(x0, 0, z0, a, 0.44, 1.9, 0.44, 2.5, [1.0, 0.95, 0.84]);
    } else {
      plaster.box(cx, 0, cz, a, L + 0.06, h, 0.26, 2.5, st === 3 ? [0.8, 0.78, 0.74] : [0.95, 0.88, 0.74]);
      coping.box(cx, h, cz, a, L + 0.08, 0.1, 0.34, 2.5, [0.62, 0.32, 0.22]);
    }
  }
  plaster.mesh(M.walls[0]); coping.mesh(M.walls[2]); fence.mesh(grill);
}

// ------------------------------------------------------------------ buildings
// weathered pastel or bare-brick walls, flat concrete roofs and parapets, slab bands, aluminium windows with concrete chajjas, grilled
// balconies on the upper floors of homes, AC units, flex boards over grey shutters and glass fronts on the ground floor of shops, black water tanks
const PALETTE = [[1.0, 0.97, 0.9], [1.0, 0.92, 0.8], [0.94, 0.88, 0.86], [0.88, 0.92, 0.88], [0.86, 0.9, 0.96], [1.0, 0.94, 0.74], [0.97, 0.86, 0.82], [0.93, 0.93, 0.92], [1.0, 1.0, 0.98]];
// ------------------------------------------------------------------ the game's own hand-built Yavatmal landmarks (src/ville.js), with real materials
let LANDMARK_SOLIDS = [];
let ALL_SOLIDS = [];
function buildLandmarks() {
  if (Q.get('landmarks') === '0') return;
  const { geos, solids } = landmarkGeometry();
  LANDMARK_SOLIDS = solids;
  const vc = (m) => { m.vertexColors = true; return m; };
  const plaster = (id) => weather(pbr(id, { vertexColors: true }), 0.8);
  const MAT = {
    plain: plaster('grey_plaster_02'), house: plaster('beige_wall_001'), shop: plaster('painted_plaster_wall'), gov: plaster('beige_wall_001'),
    roof: vc(pbr('brushed_concrete')), stone: vc(pbr('brushed_concrete', { color: 0xe8e2d8 })), pavers: vc(pbr('patterned_paving_02', { polygonOffset: true, polygonOffsetFactor: -1 })),
    yard: vc(pbr('concrete_pavement', { polygonOffset: true, polygonOffsetFactor: -1 })), tile: vc(pbr('patterned_paving_02')), road: vc(pbr('asphalt_02')),
    soil: vc(pbr('brown_mud_dry')), field: vc(pbr('dry_mud_field_001')), track: vc(pbr('brown_mud_dry')), tin: vc(pbr('rusty_corrugated_iron', { metalness: 0.3, side: THREE.DoubleSide })),
    metal: new THREE.MeshStandardNodeMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.38 }),
    bronze: new THREE.MeshStandardNodeMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.32, color: 0xd9b48a }),
    lamp: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.2, emissive: 0xfff0d0, emissiveIntensity: 0.35 }),
    glass: new THREE.MeshStandardNodeMaterial({ color: 0x1c2429, roughness: 0.06, metalness: 0.1 }),
    rail: new THREE.MeshStandardNodeMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.5, alphaMap: grill.alphaMap, alphaTest: 0.5, side: THREE.DoubleSide }),
    leaf: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    cloth: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    lawn: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, color: 0x9fb27a }),
    water: new THREE.MeshStandardNodeMaterial({ color: 0x2a4a55, roughness: 0.05, metalness: 0.1 }),
    kerb: new THREE.MeshStandardNodeMaterial({ map: kerbTex(), roughness: 0.75 }),
    sign: new THREE.MeshStandardNodeMaterial({ map: signAtlas(), roughness: 0.5, side: THREE.DoubleSide }),
  };
  for (const [name, geo] of Object.entries(geos)) {
    if (name === 'leaf') continue; // replaced by photorealistic multi-branch trees in trees.js
    const m = new THREE.Mesh(geo, MAT[name] || MAT.plain);
    m.castShadow = !['pavers', 'yard', 'lawn', 'water', 'kerb', 'field', 'soil', 'track', 'road'].includes(name); m.receiveShadow = true;
    scene.add(m);
  }
  window.__landmarks = Object.fromEntries(Object.entries(geos).map(([k, g]) => [k, g.attributes.position.count / 3]));
  // the Postal Ground itself, rebuilt in detail (postalground.js) in place of the game's simpler maidan
  const paint = (hex, id = 'beige_wall_001', amt = 0.9) => weather(pbr(id, { color: hex }), amt);
  const pgSolids = buildPostalGround(scene, {
    plaster: paint(0xf1e6cc), riser: paint(0xd9b48c, 'painted_plaster_wall', 1), riser2: paint(0xc98d6b, 'painted_plaster_wall', 1),
    tread: antiTile(pbr('brushed_concrete', { color: 0xcfc6b8 })), coping: paint(0xb4552f, 'grey_plaster_02', 0.7),
    stone: pbr('brushed_concrete', { color: 0xbfae94 }), tin: M.tin, railAlpha: grill.alphaMap,
  });
  LANDMARK_SOLIDS = LANDMARK_SOLIDS.concat(pgSolids.map(([x, z, a, hw, hd]) => [x, z, a, hw, hd, 4]));
  ALL_SOLIDS = ALL_SOLIDS.concat(LANDMARK_SOLIDS);
}

// The OpenStreetMap footprints leave gaps along the main road where Street View shows a continuous row of 2–4 storey shop-houses:
// fill every free stretch of frontage with narrow buildings, their fronts on the footpath.
function infill() {
  const C = 1, occ = new Set(), key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
  const mark = (x, z) => occ.add(key(x, z));
  for (const [x, z, a, w, d] of MAP.buildings) {
    if (!near(x, z, RADIUS + 30)) continue;
    const cs = Math.cos(a), sn = Math.sin(a);
    for (let u = -w / 2 - 0.5; u <= w / 2 + 0.5; u += 0.5) for (let v = -d / 2 - 0.5; v <= d / 2 + 0.5; v += 0.5) mark(x + cs * u + sn * v, z - sn * u + cs * v);
  }
  for (const [x, z, a, hw, hd] of LANDMARK_SOLIDS) {      // the game's landmarks & their open gates (Hospital, Police Station, Postal Ground) keep clear ground
    if (!near(x, z, RADIUS + 30)) continue;
    const pad = 2.2;
    if (a === null) { for (let u = -hw - pad; u <= hw + pad; u += 0.5) for (let v = -hw - pad; v <= hw + pad; v += 0.5) if (u * u + v * v <= (hw + pad) ** 2) mark(x + u, z + v); continue; }
    const cs = Math.cos(a), sn = Math.sin(a);
    for (let u = -hw - pad; u <= hw + pad; u += 0.5) for (let v = -hd - pad; v <= hd + pad; v += 0.5) mark(x + cs * u + sn * v, z - sn * u + cs * v);
  }
  for (const [half, , f] of MAP.roads) { const pts = pairs(f); if (!pts.some(([x, z]) => near(x, z, RADIUS + 60))) continue; for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); for (let t = 0; t <= L; t += 1) for (let o = -half - 1.5; o <= half + 1.5; o += 1) { const nx = -(bz - az) / L, nz = (bx - ax) / L; mark(ax + (bx - ax) * t / L + nx * o, az + (bz - az) * t / L + nz * o); } } }
  const pts = routePts(); for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.01 || !near(ax, az, RADIUS + 60)) continue; for (let t = 0; t <= L; t += 0.5) for (let o = -10.5; o <= 10.5; o += 0.5) { const nx = -(bz - az) / L, nz = (bx - ax) / L; mark(ax + (bx - ax) * t / L + nx * o, az + (bz - az) * t / L + nz * o); } }
  // the maidan and the ground around it stay open
  const inPoly = (pts2, x, z) => { let c = false; for (let i = 0, j = pts2.length - 1; i < pts2.length; j = i++) { const [xi, zi] = pts2[i], [xj, zj] = pts2[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const ground = pairs(MAP.ground);
  const out = [];
  for (const run of runs()) for (const side of [1, -1]) {
    let i = 0, along = 0;
    const seg = [];
    for (let k = 0; k + 1 < run.length; k++) { const [ax, az] = run[k], [bx, bz] = run[k + 1], L = Math.hypot(bx - ax, bz - az); if (L > 0.01) seg.push([ax, az, bx, bz, L, along]); along += L; }
    let s = 4;
    while (s < along - 4) {
      while (i < seg.length - 1 && seg[i][5] + seg[i][4] < s) i++;
      const [ax, az, bx, bz, L, s0] = seg[i], t = (s - s0) / L, px = ax + (bx - ax) * t, pz = az + (bz - az) * t, tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz * side, nz = tx * side;
      const w = 6 + rnd() * 5, d = 9 + rnd() * 6, off = 11.0 + d / 2, cx = px + nx * off, cz = pz + nz * off;
      let free = !inPoly(ground, cx, cz);
      if (free) for (let u = -w / 2; u <= w / 2 && free; u += 0.5) for (let v = -d / 2 + 0.6; v <= d / 2 && free; v += 0.5) if (occ.has(key(cx + tx * u + nx * v, cz + tz * u + nz * v))) free = false;
      if (free) {
        for (let u = -w / 2; u <= w / 2; u += 1) for (let v = -d / 2; v <= d / 2; v += 1) mark(cx + tx * u + nx * v, cz + tz * u + nz * v);
        out.push([cx, cz, Math.atan2(-nx, -nz), w, d, 2 + Math.floor(rnd() * 3), rnd() < 0.75 ? 0 : 1, Math.floor(rnd() * 9), rnd()]);
        s += w + 0.05;
      } else s += 2;
    }
  }
  return out;
}
function buildTown() {
  const walls = M.walls.map(() => new MB()), roof = new MB(), slab = new MB(), shut = new MB(), tin = new MB(), balc = new MB(), glassFront = new MB();
  const win = [], chajja = [], tanks = [], boards = [], acs = [];
  const dummy = new THREE.Object3D();
  const extra = infill(); window.__infill = extra.length;
  for (const b of MAP.buildings.concat(extra)) {
    const [x, z, a, w, d, floors, kind, col, s] = b;
    if (!near(x, z)) continue;
    const H = floors * 3.2 + 0.25, brick = s > 0.9 && kind !== 0, mi = brick ? 4 : Math.floor(s * 97) % 4;
    ALL_SOLIDS.push([x, z, a, w / 2, d / 2, kind === 2 ? 2.8 : H]);
    const tint = brick ? [1, 1, 1] : PALETTE[(col + Math.floor(s * 13)) % PALETTE.length], uo = [s * 7, s * 3];
    const cs = Math.cos(a), sn = Math.sin(a), R = [cs, -sn], F = [sn, cs];
    const P = (lx, lz) => [x + R[0] * lx + F[0] * lz, z + R[1] * lx + F[1] * lz];
    if (kind === 2) {      // a shed: low walls, corrugated tin roof
      walls[mi].box(x, 0, z, a, w, 2.8, d, 3, tint, 'XxZzy', uo);
      tin.box(x, 2.8, z, a, w + 0.4, 0.06, d + 0.4, 2.2, [1, 1, 1]);
      continue;
    }
    walls[mi].box(x, 0, z, a, w, H, d, brick ? 2.2 : 3.2, tint, 'XxZz', uo);
    roof.box(x, H - 0.01, z, a, w - 0.02, 0.02, d - 0.02, 3, [1, 1, 1], 'Y');
    for (const [lx, lz, pw, pd] of [[0, d / 2 - 0.09, w, 0.18], [0, -d / 2 + 0.09, w, 0.18], [w / 2 - 0.09, 0, 0.18, d], [-w / 2 + 0.09, 0, 0.18, d]]) {
      const p = P(lx, lz); walls[mi].box(p[0], H, p[1], a, pw, 0.9, pd, 3.2, tint, 'XxZzY', uo);
    }
    for (let f = 1; f < floors; f++) { const p = P(0, d / 2 + 0.06); slab.box(p[0], f * 3.2 - 0.12, p[1], a, w + 0.1, 0.18, 0.14, 3, [1, 1, 1]); }
    const shop = kind === 0;
    if (shop) {      // the ground floor of a shop: shutters (some open on a glass front), a deep sunshade, a flex board
      const nb = Math.max(1, Math.round((w - 0.6) / 3.2)), bw = (w - 0.6) / nb;
      for (let k = 0; k < nb; k++) {
        const lx = -w / 2 + 0.3 + bw * (k + 0.5), p = P(lx, d / 2 + 0.03), open = ((s * 17 + k * 0.37) % 1) < 0.55;
        if (open) { glassFront.box(p[0], 0.15, p[1], a, bw - 0.25, 2.45, 0.04, 2.7, [1, 1, 1], 'Z'); const q = P(lx, d / 2 + 0.04); shut.box(q[0], 2.3, q[1], a, bw - 0.25, 0.4, 0.05, 2.7, [1, 1, 1], 'Zy'); }
        else shut.box(p[0], 0, p[1], a, bw - 0.25, 2.7, 0.04, 2.7, [1, 1, 1], 'Z');
      }
      const p = P(0, d / 2 + 0.12); boards.push([p[0], p[1], a, w - 0.3, s]);
      const q = P(0, d / 2 + 0.55); slab.box(q[0], 3.05, q[1], a, w + 0.2, 0.12, 1.1, 3, [1, 1, 1]);
    }
    // windows: front and back in bays of ~3.1 m, sides fewer (often party walls)
    for (const [face, len, depth, rotF] of [[0, w, d, 0], [1, w, d, Math.PI], [2, d, w, Math.PI / 2], [3, d, w, -Math.PI / 2]]) {
      if (face >= 2 && (s * 10 + face) % 1 < 0.45) continue;
      const nb = Math.floor((len - 0.8) / 3.1); if (nb < 1) continue;
      const pitch = (len - 0.8) / nb;
      for (let f = shop && face === 0 ? 1 : 0; f < floors; f++) for (let k = 0; k < nb; k++) {
        const along = -len / 2 + 0.4 + pitch * (k + 0.5);
        let lx, lz; if (face < 2) { lx = face === 0 ? along : -along; lz = (face === 0 ? 1 : -1) * (depth / 2); } else { lz = face === 2 ? -along : along; lx = (face === 2 ? 1 : -1) * (depth / 2); }
        const p = P(lx, lz), yaw = a + rotF, wy = f * 3.2 + (f === 0 ? 1.05 : 0.95);
        win.push([p[0], wy, p[1], yaw]); chajja.push([p[0], wy + 1.55, p[1], yaw]);
        const h2 = (s * 131 + f * 7 + k * 3) % 1;
        if (h2 < 0.18) { const q = P(lx + (face < 2 ? 1.05 : 0) * (face === 0 ? 1 : -1), lz + (face >= 2 ? 1.05 : 0)); acs.push([q[0], wy - 0.55, q[1], yaw]); }
      }
    }
    // grilled balconies on the front of homes, upper floors
    if (!shop && floors >= 2 && w > 5 && s < 0.7) {
      const bwid = Math.min(w * 0.55, 6), lx0 = (s - 0.5) * (w - bwid) * 0.8;
      for (let f = 1; f < floors; f++) {
        const p = P(lx0, d / 2 + 0.6), y = f * 3.2 - 0.1;
        slab.box(p[0], y, p[1], a, bwid, 0.14, 1.2, 3, [1, 1, 1]);
        const pf = P(lx0, d / 2 + 1.18); balc.box(pf[0], y + 0.14, pf[1], a, bwid, 1.0, 0.03, 1, [1, 1, 1], 'Zz');
        for (const sx of [-1, 1]) { const ps = P(lx0 + sx * bwid / 2, d / 2 + 0.6); balc.box(ps[0], y + 0.14, ps[1], a, 0.03, 1.0, 1.15, 1, [1, 1, 1], 'Xx'); }
      }
    }
    if (floors >= 2 && w > 5.5 && d > 5.5) {      // the stair room on the roof (mumty), its door, and the black water tank standing on it
      const mx = (s < 0.5 ? -1 : 1) * (w / 2 - 1.5), mz = -d / 2 + 1.5, p = P(mx, mz);
      walls[mi].box(p[0], H, p[1], a, 2.6, 2.5, 2.6, 3.2, tint, 'XxZz', uo);
      roof.box(p[0], H + 2.5, p[1], a, 2.75, 0.12, 2.75, 3, [1, 1, 1], 'XxYZz');
      const q = P(mx, mz + 1.32); shut.box(q[0], H, q[1], a, 0.9, 2.0, 0.04, 2.7, [0.55, 0.45, 0.35], 'Z');
      tanks.push([p[0], H + 2.62, p[1], 0.55 + (s * 31 % 1) * 0.2]);
    } else if (s > 0.38 && w > 4 && d > 4) { const p = P((s - 0.6) * w * 0.6, -d * 0.2); tanks.push([p[0], H, p[1], 0.5 + (s * 31 % 1) * 0.25]); }
  }
  walls.forEach((mb, i) => mb.mesh(M.walls[i])); roof.mesh(M.roof); slab.mesh(M.slab); shut.mesh(M.shutter); tin.mesh(M.tin); balc.mesh(grill);
  glassFront.mesh(new THREE.MeshStandardNodeMaterial({ color: 0x2b3236, roughness: 0.05, metalness: 0.2, envMapIntensity: 1.6 }));
  const inst = (geo, mat, list, setter, shadow = true) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { setter(dummy, it); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.castShadow = shadow; im.receiveShadow = true; scene.add(im); return im;
  };
  const place = (o, [x, y, z, yaw]) => { o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.set(1, 1, 1); };
  // Merge outer frame + centre sliding sash into one draw call to save ~12k instances
  const winFrameGeo = mergeTwo(
    new THREE.BoxGeometry(1.45, 1.6, 0.07).translate(0, 0, -0.01),
    new THREE.BoxGeometry(0.03, 1.44, 0.08).translate(0, 0, 0.05)
  );
  inst(winFrameGeo, M.frame, win, place, false);
  inst(new THREE.BoxGeometry(1.29, 1.44, 0.05).translate(0, 0, 0.03), M.glass, win, place, false);
  inst(new THREE.BoxGeometry(1.75, 0.08, 0.62).translate(0, 0, 0.31), M.slab, chajja, place);
  inst(new THREE.BoxGeometry(0.85, 0.58, 0.3).translate(0, 0, 0.16), M.ac, acs, place, false);
  inst(new THREE.CylinderGeometry(0.62, 0.6, 1.25, 20).translate(0, 0.625, 0), M.tank, tanks, (o, [x, y, z, k]) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(k * 1.6, k * 1.6, k * 1.6); });
  buildBoards(boards);
}

// flex shop boards: a canvas atlas of Marathi / English names on bright backgrounds
const SHOPS = [['श्री गजानन किराणा', 'जनरल स्टोअर्स', '#0e4d92', '#ffffff'], ['साई मेडिकल', 'औषधी दुकान · 24 तास', '#f4f7f2', '#13703f'], ['महालक्ष्मी ज्वेलर्स', 'सोने · चांदी', '#5b0f18', '#ffd777'],
  ['विदर्भ कापड भांडार', 'साड्या · सुटिंग', '#7a2a86', '#fff0ff'], ['बालाजी इलेक्ट्रिकल्स', 'पंखे · कूलर · वायरिंग', '#f2b50f', '#1d1405'], ['ओम साई झेरॉक्स', 'ऑनलाईन सेवा केंद्र', '#e9edf5', '#b31616'],
  ['शेगाव कचोरी', 'अस्सल चव', '#b8430a', '#fff2cf'], ['सावजी भोजनालय', 'वऱ्हाडी झणझणीत', '#1e1e1e', '#ff5a3c'], ['कॉटन सिटी मोबाईल', 'रिचार्ज · रिपेअरिंग', '#0a7f8c', '#ffffff'],
  ['अंबिका स्वीट मार्ट', 'पेढा · जिलेबी', '#d6196a', '#ffffff'], ['MH29 चहा', 'कडक · मसाला', '#2a1409', '#ffcf3f'], ['गरम वडापाव', 'भजी · मिसळ · पोहे', '#d92d1e', '#fff17a'],
  ['प्रेमाचा चहा', 'तिरंगा चौक', '#f6f1e6', '#b3231c'], ['यवतमाळ हार्डवेअर', 'पाईप · सिमेंट · रंग', '#1b7a3c', '#ffffff'], ['न्यू इंडिया टेलर्स', 'Ladies · Gents', '#2f2f6a', '#ffe9a0'], ['SMART SUPERSTORE', 'सुपर बाजार', '#d8212a', '#ffffff']];
function buildBoards(list) {
  const W = 1024, Hh = 128, c = document.createElement('canvas'); c.width = W; c.height = Hh * SHOPS.length; const g = c.getContext('2d');
  SHOPS.forEach(([mr, en, bg, ink], i) => {
    const y = i * Hh, grad = g.createLinearGradient(0, y, 0, y + Hh); grad.addColorStop(0, bg); grad.addColorStop(1, shade(bg, -18));
    g.fillStyle = grad; g.fillRect(0, y, W, Hh); g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(10, y + 10, W - 20, Hh - 20);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 58px "Nirmala UI", "Noto Sans Devanagari", Mangal, sans-serif'; g.fillText(mr, W / 2, y + 48);
    g.font = '600 26px "Nirmala UI", system-ui, sans-serif'; g.fillText(en, W / 2, y + 100);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const front = new MB(), back = new MB();
  for (const [x, z, a, w, s] of list) {
    const k = Math.floor(s * 1000) % SHOPS.length, v0 = 1 - (k + 1) / SHOPS.length, v1 = 1 - k / SHOPS.length, o = front.p.length / 3;
    front.box(x, 3.25, z, a, Math.min(w, 10), 1.1, 0.1, 100, [1, 1, 1], 'Z');
    front.uv.splice(o * 2, 8, 0, v0, 1, v0, 1, v1, 0, v1);
    back.box(x, 3.25, z, a, Math.min(w, 10), 1.1, 0.1, 3, [1, 1, 1], 'XxYyz');
  }
  const boardMat = new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.42 });
  boardMat.emissiveNode = texture(t, uv()).rgb.mul(uNight).mul(1.15);
  front.mesh(boardMat); back.mesh(M.iron);
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, v + k)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

// ------------------------------------------------------------------ trees: photorealistic multi-branch Indian trees (Neem, Peepal, Banyan, Gulmohar)
// with Poly Haven CC0 bark PBR, botanical alpha-cutout foliage clusters, spherical normals, wind sway & sun SSS
let TREE_MESHES = [];
function buildTrees() {
  TREE_MESHES = buildRealisticTrees(scene, MAP.trees, M.bark, uSunDir, uSunColor, near, Math.min(RADIUS, 560));
  buildMedianShrubs(scene, runs(), uSunDir, uSunColor);
}

// the electric poles the original city strings along both footpaths of the loop (ville.js buildStreets): same spacing, same gaps at side streets
function villePoles() {
  const R = MAP.route, n = MAP.n, ds = MAP.L / n, out = [];
  for (const side of [-1, 1]) {
    for (let s = side > 0 ? 9 : 27; s < MAP.L - 10; s += 34) {
      const i = Math.floor(s / ds) % n, th = R[i * 3 + 2], bit = side < 0 ? 1 : 2;
      if (+(MAP.open || '')[i] & bit) continue;
      const d = side * 10.55;
      out.push({ x: R[i * 3] + Math.cos(th) * d, z: R[i * 3 + 1] - Math.sin(th) * d, side });
    }
  }
  return out;
}
// ------------------------------------------------------------------ street furniture: double-arm lights on the median, concrete utility poles
// on the footpaths with sagging overhead wires between them (and now and then across the road)
function buildStreetFurniture() {
  const lights = [], poles = [], wire = new MB();
  for (const run of runs()) {
    let acc = 0, accP = 16;
    for (let i = 0; i + 1 < run.length; i++) {
      const [ax, az] = run[i], [bx, bz] = run[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
      const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx, yaw = Math.atan2(nx, nz);
      acc += L; accP += L;
      if (acc > 34) { acc = 0; lights.push([ax, az, yaw]); }
      if (accP > 36) { accP = 0; for (const sd of [1, -1]) poles.push([ax + nx * 10.3 * sd, az + nz * 10.3 * sd, yaw, sd]); }
    }
  }
  // wires: link each pole to the next one on the same side when they are close
  const bySide = { 1: [], '-1': [] }; for (const p of poles) bySide[p[3]].push(p);
  for (const side of [1, -1]) {
    const L = bySide[side];
    for (let i = 0; i + 1 < L.length; i++) {
      const a = L[i], b = L[i + 1], dist = Math.hypot(b[0] - a[0], b[1] - a[1]); if (dist > 48) continue;
      for (const [h, off] of [[8.3, -0.5], [8.3, 0.5], [7.7, -0.35], [7.7, 0.35], [6.9, 0]]) catenary(wire, a, b, h, off, dist * 0.035);
      if ((i * 7) % 5 === 0) { const c = bySide[-side].reduce((m, q) => (Math.hypot(q[0] - a[0], q[1] - a[1]) < Math.hypot(m[0] - a[0], m[1] - a[1]) ? q : m), bySide[-side][0]); if (c && Math.hypot(c[0] - a[0], c[1] - a[1]) < 30) catenary(wire, a, c, 7.2, 0, 0.9); }
    }
  }
  wire.mesh(M.wire, true);
  const dummy = new THREE.Object3D();
  const put = (geo, mat, list, f) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, j) => { f(dummy, it); dummy.updateMatrix(); im.setMatrixAt(j, dummy.matrix); }); im.castShadow = true; im.receiveShadow = true; scene.add(im); };
  const atL = (o, [x, z, yaw]) => { o.position.set(x, 0.26, z); o.rotation.set(0, yaw, 0); o.scale.set(1, 1, 1); };
  put(new THREE.CylinderGeometry(0.08, 0.13, 10, 10).translate(0, 5, 0), M.pole, lights, atL);
  const arms = new THREE.CylinderGeometry(0.05, 0.05, 4.2, 8).rotateX(Math.PI / 2).translate(0, 9.7, 0);
  put(arms, M.pole, lights, atL);
  const heads = new THREE.BoxGeometry(0.36, 0.14, 0.8); const hg = mergeTwo(heads.clone().translate(0, 9.62, 2.2), heads.clone().translate(0, 9.62, -2.2));
  put(hg, M.iron, lights, atL);
  const bulbs = new THREE.BoxGeometry(0.30, 0.05, 0.68); const bg = mergeTwo(bulbs.clone().translate(0, 9.53, 2.2), bulbs.clone().translate(0, 9.53, -2.2));
  put(bg, M.lampGlow, lights, atL);
  const atP = (o, [x, z, yaw]) => { o.position.set(x, 0, z); o.rotation.set(0, yaw, 0); o.scale.set(1, 1, 1); };
  put(new THREE.BoxGeometry(0.22, 9, 0.16).translate(0, 4.5, 0), M.concretePole, poles, atP);
  put(new THREE.BoxGeometry(0.1, 0.1, 1.5).translate(0, 8.3, 0), M.iron, poles, atP);
  put(new THREE.BoxGeometry(0.08, 0.08, 1.0).translate(0, 7.7, 0), M.iron, poles, atP);
}
function catenary(mb, a, b, h, off, sag) {
  const ax = a[0] + Math.sin(a[2]) * off, az = a[1] + Math.cos(a[2]) * off, bx = b[0] + Math.sin(b[2]) * off, bz = b[1] + Math.cos(b[2]) * off;
  const N = 10, r = 0.018;
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, y0 = h - sag * 4 * t0 * (1 - t0), y1 = h - sag * 4 * t1 * (1 - t1);
    const p0 = [ax + (bx - ax) * t0, y0, az + (bz - az) * t0], p1 = [ax + (bx - ax) * t1, y1, az + (bz - az) * t1];
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2], L = Math.hypot(dx, dy, dz), c = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
    const t = [dx / L * L / 2, dy / L * L / 2, dz / L * L / 2], side = cross([dx, dy, dz], [0, 1, 0]), sl = Math.hypot(...side) || 1, up = cross(side.map((v) => v / sl), [dx / L, dy / L, dz / L]);
    // two crossed thin strips: a wire seen from any side
    mb.quad(c, t, side.map((v) => v / sl * r), up, 1); mb.quad(c, t, up.map((v) => v * r), side.map((v) => -v / sl), 1);
  }
}
function mergeTwo(a, b) {
  const g = new THREE.BufferGeometry(), na = a.attributes.position.count;
  for (const k of ['position', 'normal', 'uv']) { const A = a.attributes[k], B = b.attributes[k]; const arr = new Float32Array(A.array.length + B.array.length); arr.set(A.array); arr.set(B.array, A.array.length); g.setAttribute(k, new THREE.BufferAttribute(arr, A.itemSize)); }
  const ia = a.index.array, ib = b.index.array, idx = new Uint32Array(ia.length + ib.length); idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + na; g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// ------------------------------------------------------------------ life: traffic keeping left along the loop, parked cars and bikes,
// townsfolk walking the footpaths or standing at the shops
const PATH = (() => { const pts = routePts(), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, L: cum[cum.length - 1] }; })();
const AT = { x: 0, z: 0, yaw: 0 };
function along(s, d, dir = 1) {
  const { pts, cum, L } = PATH; s = ((s % L) + L) % L;
  let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const [ax, az] = pts[lo], [bx, bz] = pts[hi], l = (cum[hi] - cum[lo]) || 1, t = (s - cum[lo]) / l, tx = (bx - ax) / l, tz = (bz - az) / l;
  AT.x = ax + (bx - ax) * t - tz * d; AT.z = az + (bz - az) * t + tx * d; AT.yaw = dir > 0 ? Math.atan2(tx, tz) : Math.atan2(-tx, -tz);
  return AT;
}
const nearS = []; for (let s = 0; s < PATH.L; s += 4) { along(s, 0); if (near(AT.x, AT.z, RADIUS - 20)) nearS.push(s); }
const pickS = () => nearS[Math.floor(rnd() * nearS.length)];
const openAt = (s) => { const k = Math.floor(((s % PATH.L) + PATH.L) % PATH.L / (MAP.L / MAP.n)) % MAP.n; return (MAP.open[k] || '0') !== '0'; };
const LIFE = { traffic: [], walkers: [], fleets: {}, cull: [] };      // cull: [fleet, radius] drawn only near the camera
async function buildLife() {
  const F = LIFE.fleets;
  if (Q.get('cars') === '0') { await buildPeople(); return; }
  // real models from assets/models/models.json (CC0, mint.gg); a missing one falls back to the code-built vehicle
  const MODELS = await readModels(); window.__models = {};
  const credits = Object.values(MODELS).filter((m) => m && m.file && m.credit).map((m) => m.credit);
  if (credits.length) document.getElementById('credits').textContent += ' · Models: ' + credits.join(' · ');
  const fleet = async (kind, n, fallback, pal, extraSpec = {}) => {
    const spec = MODELS[kind];
    if (spec && spec.file) {
      try { const f = await makeFleetGLB(scene, { ...spec, vehicle: true, ...extraSpec }, n, pal); f.len = spec.length; window.__models[kind] = { ok: true, size: f.size }; return f; }
      catch (e) { console.warn('model', kind, e); window.__models[kind] = { ok: false, error: String(e) }; }
    }
    const f = makeFleet(scene, fallback, n); f.len = fallback === 'auto' ? 2.65 : fallback === 'sedan' ? 4.0 : 3.6; return f;
  };
  // [kind, how many, how many of them drive, lane, top speed m/s, fallback model]
  const VEH = [['auto', 56, 38, 'outer', 8, 'auto'], ['erickshaw', 18, 12, 'outer', 6, 'auto'], ['hatch_white', 26, 16, 'any', 11, 'hatch'], ['hatch_silver', 26, 16, 'any', 11, 'hatch'],
    ['sedan_taxi', 18, 12, 'any', 12, 'sedan'], ['sedan_silver', 16, 10, 'any', 12, 'sedan'], ['suv_white', 16, 10, 'any', 12, 'sedan'],
    ['truck_flatbed', 8, 5, 'outer', 8, 'sedan'], ['truck_tanker', 5, 3, 'outer', 7, 'sedan']];
  for (const [kind, n, , , , fb] of VEH) F[kind] = await fleet(kind, n, fb, PALETTES.car);
  if (Q.has('gallery')) { gallery(F, VEH); return; }
  const use = {}; for (const [kind] of VEH) use[kind] = 0;
  for (const [kind, , moving, lane, vmax] of VEH) for (let k = 0; k < moving; k++) {
    const dir = k % 2 ? 1 : -1, outer = lane === 'outer' || rnd() < 0.4;
    LIFE.traffic.push({ f: F[kind], i: use[kind]++, s: rnd() * PATH.L, dir, d: (outer ? 5.3 : 2.4) * -dir, vmax: vmax * (0.85 + rnd() * 0.3), v: 5, len: F[kind].len });
  }
  // Moving two-wheelers WITH seated riders cruising along the streets
  const MOVING_BIKES = [['moped_run', 'moped', 22, 9.5, 0.76, -0.14], ['moto_run', 'moto_classic', 18, 11.5, 0.80, -0.18], ['scoot_run', 'scooter_retro', 12, 8.8, 0.75, -0.14]];
  for (const [key, modelKind, count, vmax, seatY, seatZ] of MOVING_BIKES) {
    if (MODELS[modelKind] && MODELS[modelKind].file) {
      F[key] = await fleet(modelKind, count, 'rx100', PALETTES.bike, { rider: true, seatY, seatZ });
      for (let k = 0; k < count; k++) {
        const dir = k % 2 ? 1 : -1, outer = rnd() < 0.65;
        LIFE.traffic.push({ f: F[key], i: k, s: rnd() * PATH.L, dir, d: (outer ? 5.65 : 2.95) * -dir, vmax: vmax * (0.85 + rnd() * 0.3), v: 6, len: 2.1 });
      }
    }
  }
  // parked along the kerbs, where no side street opens, never two in one slot
  const placed = [];
  for (const [kind, n] of VEH) {
    let guard = 0;
    while (use[kind] < n && guard++ < 3000) {
      const s = pickS(), side = rnd() < 0.5 ? 1 : -1; if (openAt(s)) continue;
      // traffic keeps left: on the right of the path's direction, cars face back along it
      along(s, 6.75 * side, side > 0 ? -1 : 1);
      const L = F[kind].len || 4;
      if (placed.some(([px, pz, pl]) => Math.hypot(px - AT.x, pz - AT.z) < (L + pl) / 2 + 0.8)) continue;
      placed.push([AT.x, AT.z, L]); F[kind].set(use[kind]++, AT.x, 0.035, AT.z, AT.yaw + (rnd() - 0.5) * 0.06);
    }
    while (use[kind] < n) F[kind].hide(use[kind]++);
  }
  // two-wheelers parked in rows on the footpaths, nose to the shops: Activa-style mopeds, Chetak-style scooters, Enfield-style bikes, the RX100
  const BIKES = [['moped', 90], ['scooter_retro', 40], ['moto_classic', 50]];
  const twoW = [];
  for (const [kind, n] of BIKES) { F[kind] = MODELS[kind] && MODELS[kind].file ? await fleet(kind, n, 'rx100', PALETTES.bike) : null; if (F[kind]) twoW.push([F[kind], n, 0]); }
  F.rx = makeFleet(scene, 'rx100', 50); twoW.push([F.rx, 50, 0]);
  let guardB = 0;
  while (twoW.some((t) => t[2] < t[1]) && guardB++ < 3000) {
    const s = pickS(), side = rnd() < 0.5 ? 1 : -1, n = 3 + Math.floor(rnd() * 6); if (openAt(s)) continue;
    for (let k = 0; k < n; k++) {
      const t = twoW[Math.floor(rnd() * twoW.length)]; if (t[2] >= t[1]) continue;
      along(s + k * 0.95, 9.7 * side, 1); t[0].set(t[2]++, AT.x, 0.17, AT.z, AT.yaw + side * (Math.PI / 2 - 0.25) + (rnd() - 0.5) * 0.15, t[0].glb ? -0.08 : -0.13);
    }
  }
  for (const t of twoW) { while (t[2] < t[1]) t[0].hide(t[2]++); if (t[0].cull) LIFE.cull.push([t[0], 130]); }
  for (const f of Object.values(F)) if (f) f.commit();
  await buildPeople();
  await buildNature().catch((e) => console.warn('nature', e));
  await buildProps().catch((e) => console.warn('props', e));
}
// ------------------------------------------------------------------ coconut palms (GLB) at palm positions (broadleaf trees are now realistic multi-branch in trees.js)
let PALMS = null;
async function buildNature() {
  if (!TREE_R) return;
  const palms = [];
  for (const [x, z, t, sc] of MAP.trees) {
    if (t === 3 && near(x, z, RADIUS + 30)) palms.push([x, z, sc]);
  }
  if (!palms.length) return;
  const f = await makeFleetGLB(scene, { file: 'assets/nature/coconut_palm.glb', height: 12, keepAxis: true }, palms.length);
  palms.forEach(([x, z, sc], j) => f.set(j, x, 0, z, rnd() * 6.28, 0, Math.max(0.7, Math.min(1.25, sc || 1)) * (0.88 + rnd() * 0.24)));
  f.commit();
  // 259 palms × 14.8k triangles were 60 % of every frame: draw only those near the camera, and let them cast shadows on High only
  PALMS = f; LIFE.cull.push([f, 240]); for (const im of f.meshes) im.castShadow = QUALITY === 2;
}
// ------------------------------------------------------------------ street props (CC0, mint.gg and Poly Haven), set out in little scenes along the footpaths
const PROPS = {
  cow: ['props/cow.glb', { length: 2.0 }], buffalo: ['props/buffalo.glb', { length: 2.1 }], goat: ['props/goat.glb', { length: 0.95 }], dog: ['props/dog.glb', { length: 0.75 }],
  cart: ['props/street_food_cart.glb', { height: 2.0 }], stall: ['props/market_stall.glb', { height: 2.2 }], kiosk: ['props/newsstand_kiosk.glb', { height: 2.3 }],
  chair: ['props/plastic_monobloc_chair_01/plastic_monobloc_chair_01_1k.gltf', { height: 0.84, keepAxis: true }], table: ['props/plastic_table.glb', { height: 0.72, keepAxis: true }], stool: ['props/wooden_stool.glb', { height: 0.45 }],
  crate: ['props/wooden_crate.glb', { height: 0.45 }], pcrate: ['props/plastic_crate_02/plastic_crate_02_1k.gltf', { length: 0.5 }], barrel: ['props/barrel_03/barrel_03_1k.gltf', { height: 0.93, keepAxis: true }],
  drum: ['props/plastic_barrel.glb', { height: 0.9, keepAxis: true }], bin: ['props/wheeled_bin.glb', { height: 1.05 }], sbin: ['props/street_bin.glb', { height: 0.9, keepAxis: true }],
  cone: ['props/traffic_cone.glb', { height: 0.72, keepAxis: true }], barricade: ['props/road_barricade.glb', { length: 1.8 }], parasol: ['props/parasol.glb', { height: 2.4, keepAxis: true }],
  gas: ['props/gas_cylinder.glb', { height: 0.9, keepAxis: true }], cycle: ['props/bicycle.glb', { length: 1.75 }], pedicab: ['props/cycle_rickshaw.glb', { length: 2.5 }],
  pot: ['props/clay_pot.glb', { height: 0.38, keepAxis: true }], sack: ['props/cement_sack.glb', { length: 0.75 }],
};
const PROP_LIST = [];      // every street prop placed, with its fleet and slot: the game knocks them over (breakables.js)
const BIG_PROPS = new Set(['cow', 'buffalo', 'cart', 'stall', 'kiosk', 'parasol', 'pedicab']);
async function buildProps() {
  if (Q.get('props') === '0') return;
  const want = {}, put = [];      // [name, x, y, z, yaw]
  const at = (name, s, d, dy = 0, yawOff = 0, dir = 1) => { along(s, d, dir); const y = Math.abs(d) > 7.6 && Math.abs(d) < 10.8 ? 0.17 : Math.abs(d) <= 7.6 ? 0.035 : 0; put.push([name, AT.x, y + dy, AT.z, AT.yaw + yawOff]); want[name] = (want[name] || 0) + 1; };
  const scenes = {
    chai: (s, side) => { at('kiosk', s, 10.1 * side, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2); at('parasol', s + 2.6, 9.0 * side); at('table', s + 2.6, 9.0 * side); for (let k = 0; k < 4; k++) at('chair', s + 2.6 + Math.cos(k * 1.57) * 0.9, 9.0 * side + Math.sin(k * 1.57) * 0.9, 0, k * 1.57 + Math.PI); at('gas', s - 1.2, 10.4 * side); at('stool', s + 4.5, 9.6 * side, 0, rnd() * 6); },
    cart: (s, side) => { at('cart', s, 9.2 * side, 0, Math.PI / 2 * side); at('stool', s + 1.4, 9.6 * side, 0, rnd() * 6); at('crate', s - 1.3, 10.2 * side, 0, rnd()); },
    stall: (s, side) => { at('stall', s, 9.9 * side, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2); for (let k = 0; k < 3; k++) at(rnd() < 0.5 ? 'crate' : 'pcrate', s - 1.6 + k * 0.55, 8.6 * side, 0, rnd()); at('sack', s + 1.8, 9.0 * side, 0, rnd() * 6); at('sack', s + 2.2, 9.3 * side, 0, rnd() * 6); },
    shop: (s, side) => { const items = ['crate', 'pcrate', 'pcrate', 'barrel', 'drum', 'sack', 'sack', 'pot', 'pot', 'gas', 'cycle']; for (let k = 0; k < 4; k++) at(items[Math.floor(rnd() * items.length)], s + k * 1.1, 10.45 * side, 0, rnd() * 6); },
    cattle: (s, side) => { at(rnd() < 0.75 ? 'cow' : 'buffalo', s, 7.1 * side, 0.0, rnd() * 6.28); if (rnd() < 0.5) at('cow', s + 3, 7.0 * side, 0, rnd() * 6.28); if (rnd() < 0.4) at('goat', s - 2, 9.0 * side, 0, rnd() * 6.28); },
    dogs: (s, side) => { at('dog', s, 9.4 * side, 0, rnd() * 6.28); if (rnd() < 0.5) at('dog', s + 1.1, 9.0 * side, 0, rnd() * 6.28); },
    bins: (s, side) => { at(rnd() < 0.5 ? 'bin' : 'sbin', s, 10.0 * side, 0, rnd() * 6); },
    cycles: (s, side) => { for (let k = 0; k < 3; k++) at('cycle', s + k * 0.7, 9.9 * side, 0, side * (Math.PI / 2 - 0.3)); if (rnd() < 0.5) at('pedicab', s + 3.5, 6.6 * side, 0, 0, side > 0 ? -1 : 1); },
    roadwork: (s, side) => { at('barricade', s, 6.0 * side, 0, Math.PI / 2); at('barricade', s + 2.1, 6.0 * side, 0, Math.PI / 2); for (let k = 0; k < 4; k++) at('cone', s - 3 + k * 2.6, 4.6 * side); },
  };
  // the tea and snack stalls along the north wall and in the south-west corner of the Postal Ground (the game's spots)
  const fixed = (name, x, z, yaw) => { put.push([name, x, 0.02, z, yaw]); want[name] = (want[name] || 0) + 1; };
  for (const [e, n, k] of [[-33, 73.5, 'kiosk'], [-25, 74.4, 'cart'], [-15, 74.6, 'kiosk'], [38, 69, 'cart'], [46, 67, 'kiosk'], [-61, -47, 'cart'], [-57, -55, 'kiosk']]) {
    const [x, z] = [-e, n], yaw = n > 0 ? Math.PI : 0.6;
    fixed(k, x, z, yaw); fixed('parasol', x + 2.4, z - Math.sign(n) * 1.2, 0); fixed('table', x + 2.4, z - Math.sign(n) * 1.2, 0.3);
    for (let q = 0; q < 3; q++) fixed('chair', x + 2.4 + Math.cos(q * 2.1) * 0.95, z - Math.sign(n) * 1.2 + Math.sin(q * 2.1) * 0.95, q * 2.1 + Math.PI);
    fixed('gas', x - 1.3, z, 0); fixed('crate', x - 1.4, z - Math.sign(n) * 0.9, 0.4);
  }
  const plan = [['chai', 8], ['cart', 9], ['stall', 6], ['shop', 26], ['cattle', 9], ['dogs', 9], ['bins', 18], ['cycles', 7], ['roadwork', 5]];      // roadwork: cones and barricades on the road, for the car
  const used = [];
  for (const [name, n] of plan) {
    let made = 0, guard = 0;
    while (made < n && guard++ < 400) {
      const s = pickS(), side = rnd() < 0.5 ? 1 : -1; if (openAt(s) || openAt(s + 5) || openAt(s - 5)) continue;
      if (used.some(([u, sd]) => sd === side && Math.abs(u - s) < 7)) continue;
      used.push([s, side]); scenes[name](s, side); made++;
    }
  }
  const fleets = {};
  for (const name of Object.keys(want)) {
    const [file, spec] = PROPS[name];
    try { fleets[name] = await makeFleetGLB(scene, { file: 'assets/' + file, ...spec }, want[name]); fleets[name].used = 0; if (!BIG_PROPS.has(name)) for (const im of fleets[name].meshes) im.castShadow = false; }
    catch (e) { console.warn('prop', name, e); }
  }
  for (const [name, x, y, z, yaw] of put) { const f = fleets[name]; if (f) { const i = f.used++; f.set(i, x, y, z, yaw); PROP_LIST.push({ name, f, i, x, y, z, yaw }); } }
  for (const f of Object.values(fleets)) { f.commit(); LIFE.cull.push([f, 140]); }
  window.__props = Object.fromEntries(Object.entries(want)); window.__put = put;
}
// ?gallery: one of every vehicle in a row on the maidan, all set to face +z, for checking scale and which way each model faces
function gallery(F, VEH) {
  let x = 24;
  for (const [kind] of VEH) { const f = F[kind]; f.set(0, x, 0.02, 0, 0); for (let i = 1; i < f.count; i++) f.hide(i); f.commit(); x -= 4.5; }
  window.__galleryEnd = x;
}
async function buildPeople() {
  if (Q.get('people') === '0') return;
  const types = await loadPeople(); if (!types.length) return;
  for (let k = 0; k < 150; k++) {
    // the scans are baked 1 m tall: scale each to a real height (1.52–1.82 m), as the game does
    const h = 1.52 + rnd() * 0.3, walk = k < 100, m = makePerson(types, k, h); scene.add(m);
    const side = rnd() < 0.5 ? 1 : -1, s = pickS();
    if (walk) LIFE.walkers.push({ m, s, side, h, d: (8.5 + rnd() * 1.0) * side, dir: rnd() < 0.5 ? 1 : -1, v: 1.05 + rnd() * 0.45, ph: rnd() });
    else { (LIFE.standing || (LIFE.standing = [])).push(m); along(s, (10.35 + rnd() * 0.2) * side, 1); m.position.set(AT.x, 0.17, AT.z); m.rotation.y = AT.yaw + side * Math.PI / 2 + (rnd() - 0.5) * 1.2; setWalk(m, -1); }
  }
}
function stepLife(dt) {
  if (!dt) return;
  // traffic: each lane in order; nobody closer than 9 m to the one ahead
  const lanes = new Map();
  for (const a of LIFE.traffic) { const key = a.dir + ':' + a.d; if (!lanes.has(key)) lanes.set(key, []); lanes.get(key).push(a); }
  for (const L of lanes.values()) {
    L.sort((p, q) => p.dir * (p.s - q.s));
    for (let i = 0; i < L.length; i++) {
      const a = L[i], ahead = L[(i + 1) % L.length], gap = L.length > 1 ? ((ahead.s - a.s) * a.dir + PATH.L) % PATH.L : 1e9;
      const want = Math.min(a.vmax, Math.max(0, (gap - ((a.len || 4) + (ahead.len || 4)) / 2 - 4) * 0.9));
      a.v += (want - a.v) * Math.min(1, dt * 1.5); a.s = ((a.s + a.v * a.dir * dt) % PATH.L + PATH.L) % PATH.L;
      along(a.s, a.d, a.dir); a.f.set(a.i, AT.x, 0.035, AT.z, AT.yaw);
    }
  }
  for (const f of LIFE.moving || (LIFE.moving = [...new Set(LIFE.traffic.map((a) => a.f))])) for (const im of f.meshes) im.instanceMatrix.needsUpdate = true;
  for (const w of LIFE.walkers) {
    w.s += w.v * w.dir * dt; w.ph += w.v * dt / (0.8 * w.h);      // one walk cycle per 0.8 × body height, as in the game
    along(w.s, w.d, w.dir);
    if (!near(AT.x, AT.z, RADIUS - 10)) { w.s = pickS(); along(w.s, w.d, w.dir); }
    w.m.position.set(AT.x, 0.17, AT.z); w.m.rotation.y = AT.yaw; if (w.m.visible) setWalk(w.m, w.ph);
  }
}

// ------------------------------------------------------------------ light: the HDRI sky lights everything; dramatic sun contrast + monsoon wetness + dusk lights
const sun = new THREE.DirectionalLight(0xffffff, 5.5);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);      // fixed for the session (see setQuality)
Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 900 });
sun.shadow.bias = -0.00035; sun.shadow.normalBias = 0.035;
scene.add(sun, sun.target);
const sunDir = new THREE.Vector3(0.5, 0.38, -0.5).normalize();
const SKIES = {
  'Morning':      { file: 'kloofendal_48d_partly_cloudy_puresky_2k.hdr', sun: [1.0, 0.92, 0.78], power: 5.4, env: 0.65, fog: 0.0012, minEl: 0.24, wet: 0.0, night: 0.0, exp: 1.02, storm: false },
  'Sunset':       { file: 'evening_road_01_puresky_2k.hdr',              sun: [1.0, 0.78, 0.52], power: 6.2, env: 0.55, fog: 0.0014, minEl: 0.19, wet: 0.0, night: 0.15, exp: 1.05, storm: false },
  'Night':        { file: 'belfast_sunset_puresky_2k.hdr',               sun: [0.35, 0.48, 0.88], power: 0.22, env: 0.08, bgHex: 0x050812, fog: 0.0022, fogHex: 0x070b18, minEl: 0.35, wet: 0.18, night: 1.0, exp: 0.92, storm: false },
  'Monsoon rain': { file: 'evening_road_01_puresky_2k.hdr',              sun: [0.95, 0.85, 0.72], power: 3.6, env: 0.62, fog: 0.0020, fogHex: 0x5c6670, minEl: 0.28, wet: 1.0, night: 0.35, exp: 0.98, storm: false },
  'Thunderstorm': { file: 'belfast_sunset_puresky_2k.hdr',               sun: [0.70, 0.76, 0.92], power: 1.8, env: 0.34, fog: 0.0026, fogHex: 0x262d38, minEl: 0.28, wet: 1.0, night: 0.78, exp: 0.90, storm: true },
};
let isStorm = false, nextBolt = 4.0;
const hdrCache = {};
async function setSky(name) {
  const S = SKIES[name] || SKIES['Sunset'];
  isStorm = !!S.storm;
  const hdr = hdrCache[name] || (hdrCache[name] = await new HDRLoader().setDataType(THREE.FloatType).loadAsync('assets/hdri/' + S.file));
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const { data, width, height } = hdr.image; let best = 0, bi = 0;
  for (let i = 0; i < width * height; i++) { const l = data[i * 4] * 0.2126 + data[i * 4 + 1] * 0.7152 + data[i * 4 + 2] * 0.0722; if (l > best) { best = l; bi = i; } }
  const px = bi % width, py = Math.floor(bi / width);
  const v = hdr.flipY ? 1 - (py + 0.5) / height : (py + 0.5) / height, u = (px + 0.5) / width;
  const el = (v - 0.5) * Math.PI, az = (u - 0.5) * 2 * Math.PI;
  sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  if (sunDir.y < Math.sin(S.minEl)) { const h = Math.hypot(sunDir.x, sunDir.z); sunDir.set(sunDir.x / h * Math.cos(S.minEl), Math.sin(S.minEl), sunDir.z / h * Math.cos(S.minEl)); }
  let r = 0, g = 0, b = 0, k = 0; const row = Math.floor(height * (hdr.flipY ? 0.47 : 0.53));
  for (let x = 0; x < width; x += 4) { const i = (row * width + x) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; k++; }
  const fog = S.fogHex ? new THREE.Color(S.fogHex) : (() => { const f = new THREE.Color(r / k, g / k, b / k), m = Math.max(f.r, f.g, f.b, 0.01); return f.multiplyScalar(0.82 / m); })();
  scene.fog = new THREE.FogExp2(fog, S.fog);
  scene.background = S.bgHex ? new THREE.Color(S.bgHex) : hdr;
  scene.environment = hdr; scene.environmentIntensity = S.env;
  sun.color.setRGB(...S.sun); sun.intensity = S.power;
  renderer.toneMappingExposure = S.exp;
  uWetness.value = S.wet;
  uNight.value = S.night;
  uSunDir.value.copy(sunDir);
  uSunColor.value.setRGB(...S.sun);
  M.lampGlow.emissiveIntensity = S.night * 6.5;
  setVehicleLights(0.25 + S.night * 1.4);
  window.__sun = { name, el: Math.asin(sunDir.y) * 57.3, wet: S.wet, night: S.night };
  for (const bt of document.querySelectorAll('#fx button[data-sky], #sky-menu button[data-sky]')) bt.classList.toggle('on', bt.dataset.sky === name);
  const sb = document.getElementById('sky-btn'); if (sb) sb.textContent = name.split(' ')[0];
}

// ------------------------------------------------------------------ GPU-driven 3D Falling Monsoon Rain Streaks (After Rain mode)
let rainMesh = null;
function buildRain() {
  const N = isTouch ? 450 : 1100;
  const g = new THREE.PlaneGeometry(0.022, 0.95);
  const mat = new THREE.MeshBasicNodeMaterial({
    color: 0xdce8f5, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide
  });
  // GPU falling animation wrapped cleanly in a 22m vertical cylinder around camera
  const dropY = fract(positionLocal.y.add(positionWorld.x.mul(0.37)).add(positionWorld.z.mul(0.51)).sub(time.mul(2.1))).mul(20.0).sub(10.0);
  mat.positionNode = vec3(positionLocal.x, positionLocal.y.add(dropY), positionLocal.z);
  const im = new THREE.InstancedMesh(g, mat, N);
  const d = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = rnd() * 6.283, r = 2 + Math.sqrt(rnd()) * 34;
    d.position.set(Math.cos(a) * r, (rnd() - 0.5) * 18, Math.sin(a) * r);
    d.rotation.set(0, rnd() * Math.PI, 0.08);
    d.updateMatrix();
    im.setMatrixAt(i, d.matrix);
  }
  im.frustumCulled = false;
  im.visible = false;
  scene.add(im);
  rainMesh = im;
}

// ------------------------------------------------------------------ post-processing (TSL): SSGI + real-time SSR + SMAA + Radial Motion Blur + Volumetric Sun Mie Glare + GTA 6 Filmic Grading
let QUALITY = 2;      // 2 high, 1 medium, 0 low (see setQuality)
// Adaptive resolution (as in Threejs-Punk): the internal resolution follows the frame time, between 55 % and 100 % of the quality's pixel ratio
let BASE_DPR = 1;
const DYN = { scale: 1, acc: 0, n: 0 };
function adaptResolution(dt) {
  if (Q.has('dpr') || !dt) return;
  DYN.acc += dt; DYN.n++;
  if (DYN.n < 45) return;
  const avg = DYN.acc / DYN.n; DYN.acc = 0; DYN.n = 0;
  let k = DYN.scale;
  if (avg > 0.038) k *= 0.88; else if (avg < 0.026) k *= 1.07;
  k = Math.max(0.55, Math.min(1, k));
  if (Math.abs(k - DYN.scale) > 0.02) { DYN.scale = k; renderer.setPixelRatio(BASE_DPR * k); renderer.setSize(innerWidth, innerHeight); }
  window.__dyn = { scale: +k.toFixed(2), fps: Math.round(1 / avg) };
}
const pipeline = new THREE.RenderPipeline(renderer);
const scenePass = pass(scene, camera);
scenePass.setMRT(mrt({ output, diffuseColor, normal: packNormalToRGB(normalView), metalrough: vec2(metalness, roughness), velocity }));
const sColor = scenePass.getTextureNode('output'), sDiffuse = scenePass.getTextureNode('diffuseColor'), sDepth = scenePass.getTextureNode('depth');
const sNormalTex = scenePass.getTextureNode('normal'), sMetalRough = scenePass.getTextureNode('metalrough');
scenePass.getTexture('diffuseColor').type = THREE.UnsignedByteType; scenePass.getTexture('normal').type = THREE.UnsignedByteType;
const sNormal = sample((u) => unpackRGBToNormal(sNormalTex.sample(u)));
const gi = ssgi(sColor, sDepth, sNormal, camera);
gi.sliceCount.value = 2; gi.stepCount.value = 8; gi.radius.value = 3.6; gi.giIntensity.value = 1.45; gi.aoIntensity.value = 0.52; gi.thickness.value = 0.65;
const composite = vec4(add(sColor.rgb.mul(gi.getAONode().r), sDiffuse.rgb.mul(gi.getGINode().rgb)), sColor.a);
const ssrPass = ssr(sColor, sDepth, sNormal, { metalnessNode: sMetalRough.r, roughnessNode: sMetalRough.g, camera });      // r185 takes an options object
if (ssrPass.maxDistance) ssrPass.maxDistance.value = 42;
if (ssrPass.thickness) ssrPass.thickness.value = 0.25;
// A plain colour + depth pass for when GI and SSR are both off: the MRT pass above writes five targets per pixel, which an integrated GPU pays for in bandwidth
const litePass = pass(scene, camera);
const lColor = litePass.getTextureNode('output');
const FX = { gi: true, ssr: false, bloom: true };
function rebuildPipeline() {
  // Combine optional SSGI + real-time SSR (for wet monsoon puddles & clearcoat car reflections!)
  const heavy = FX.gi || FX.ssr, src = heavy ? sColor : lColor;
  const giBase = FX.gi ? composite : src;
  // SSR: rays that leave the screen or hit the sky come back as garbage (black/NaN blotches on the road and along rooflines).
  // Only mix it on geometry, with the colour and weight clamped.
  const ssrW = clamp(ssrPass.a, 0.0, 1.0).mul(0.72).mul(step(sDepth.r, float(0.9999)));
  const reflBase = FX.ssr ? vec4(mix(giBase.rgb, clamp(ssrPass.rgb, vec3(0.0), vec3(8.0)), ssrW), giBase.a) : giBase;
  const aa = smaa(reflBase);
  // Real-time high-speed radial motion blur (Threejspunk / GTA V speed blur when riding fast or boosting NOS)
  const dir = screenUV.sub(vec2(0.5, 0.5));
  const dist = length(dir);
  const blurStep = dir.mul(uSpeedBlur.mul(dist).mul(0.028));
  const m0 = aa.rgb;
  let motionAA = aa;
  if (QUALITY > 0) {      // speed blur: four extra reads of the frame per pixel, so not on Low
    const m1 = src.sample(screenUV.sub(blurStep.mul(0.5))).rgb;
    const m2 = src.sample(screenUV.sub(blurStep.mul(1.0))).rgb;
    const m3 = src.sample(screenUV.sub(blurStep.mul(1.6))).rgb;
    const m4 = src.sample(screenUV.sub(blurStep.mul(2.3))).rgb;
    const blurred = m0.mul(0.32).add(m1.mul(0.24)).add(m2.mul(0.19)).add(m3.mul(0.14)).add(m4.mul(0.11));
    motionAA = vec4(mix(m0, blurred, smoothstep(0.02, 0.12, uSpeedBlur)), aa.a);
  }

  const lit = FX.bloom ? motionAA.add(bloom(motionAA, 0.26, 0.48, 0.80)) : motionAA;
  // Volumetric Sun Atmospheric Mie Scattering Glare (subtle golden veil when looking toward the sun)
  const sunD = length(screenUV.sub(uSunScreen));
  const mieGlow = pow(clamp(float(1.0).sub(sunD.mul(1.35)), 0.0, 1.0), 3.2).mul(uSunVis).mul(0.26);
  const withSun = lit.rgb.add(uSunColor.mul(mieGlow));

  // GTA 6 Filmic Color Grading: rich contrast S-curve + cool shadow / warm golden highlight split-toning + natural vibrancy
  const c0 = max(withSun, vec3(0.0));
  const luma = c0.x.mul(0.2126).add(c0.y.mul(0.7152)).add(c0.z.mul(0.0722));
  const sat = mix(vec3(luma), c0, float(1.16));
  const shadowTint = vec3(0.94, 0.97, 1.05);
  const highTint = vec3(1.05, 1.01, 0.94);
  const graded = sat.mul(mix(shadowTint, highTint, smoothstep(0.18, 0.72, luma)));
  const contrasted = pow(clamp(graded, vec3(0.0), vec3(4.0)), vec3(1.06));
  // Subtle cinematic lens vignette
  const vig = smoothstep(0.94, 0.30, dist).mul(0.24).add(0.76);
  pipeline.outputNode = vec4(contrasted.mul(vig), lit.a);
  pipeline.needsUpdate = true;
}
rebuildPipeline();

// ------------------------------------------------------------------ camera shots (cinematically framed, clear of poles & walls)
const SHOTS = {
  'B C Mor Marg':       { pos: [-43.0, 2.05, -71], look: [-34.5, 3.1, -112] },
  'Monsoon Close-up':   { pos: [-42.2, 1.35, -80], look: [-34.0, 2.3, -118] },
  'Tiranga Chowk':      { pos: [-6.5, 2.25, -109], look: [-32.0, 3.4, -124] },
  'Postal Ground gate': { pos: [-22.0, 4.8, 114],  look: [-10.0, 3.2, 60] },
  'Over the maidan':    { pos: [125, 88, -195],    look: [0, 0, -10] },
  'Rooftops':           { pos: [68, 34, 138],      look: [-20, 6, 40] },
};
function shot(name, instant = false) {
  const s = SHOTS[name]; if (!s) return;
  for (const b of document.querySelectorAll('#shots button')) b.classList.toggle('on', b.textContent === name);
  const p0 = camera.position.clone(), t0 = controls.target.clone(), p1 = new THREE.Vector3(...s.pos), t1 = new THREE.Vector3(...s.look);
  if (instant) { camera.position.copy(p1); controls.target.copy(t1); controls.update(); return; }
  let k = 0; const tick = () => { k = Math.min(1, k + 0.025); const e = k * k * (3 - 2 * k); camera.position.lerpVectors(p0, p1, e); controls.target.lerpVectors(t0, t1, e); if (k < 1) requestAnimationFrame(tick); }; tick();
}
const shotsEl = document.getElementById('shots');
for (const name of Object.keys(SHOTS)) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => shot(name); shotsEl.appendChild(b); }
const fxEl = document.getElementById('fx');
for (const name of Object.keys(SKIES)) { const b = document.createElement('button'); b.textContent = name; b.dataset.sky = name; b.onclick = () => setSky(name); fxEl.appendChild(b); }
for (const [label, key] of [['Global illumination', 'gi'], ['SSR Reflections', 'ssr'], ['Bloom', 'bloom']]) {
  const b = document.createElement('button'); b.textContent = label; b.classList.toggle('on', !!FX[key]);
  b.onclick = () => { FX[key] = !FX[key]; b.classList.toggle('on', FX[key]); rebuildPipeline(); }; fxEl.appendChild(b);
}

// ------------------------------------------------------------------ quality: 2 high (GI, full shadows), 1 medium (no GI, 2k shadows), 0 low (also lower resolution)
// After loading, the frame time is measured and the quality steps down until the view runs at about 25 fps or better.

function setQuality(q) {
  QUALITY = Math.max(0, Math.min(2, q));
  FX.gi = QUALITY === 2;
  if (QUALITY < 2) FX.ssr = false;
  rebuildPipeline();
  // Smooth 30-60 FPS shadow tuning: 2048 on High, 1024 tight-frustum on Medium, 512 on Low
  const ms = QUALITY === 2 ? 2048 : QUALITY === 1 ? 1024 : 512;
  const fr = QUALITY === 2 ? 120 : 82;
  Object.assign(sun.shadow.camera, { left: -fr, right: fr, top: fr, bottom: -fr });
  sun.shadow.camera.updateProjectionMatrix();
  // The shadow map keeps the size it was created with: resizing or disposing it at run time left the WebGPU renderer submitting a destroyed
  // texture every frame (no shadows, an error per frame). Quality only changes the shadow frustum and which meshes cast.
  if (!sun.shadow.map) sun.shadow.mapSize.set(ms, ms);
  if (PALMS) for (const im of PALMS.meshes) im.castShadow = QUALITY === 2;
  // On Medium/Low, disable heavy alpha-tested leaf shadows (trunks & buildings still cast full crisp shadows!)
  TREE_MESHES.forEach((m, idx) => { if (idx % 2 === 1) m.castShadow = QUALITY === 2; });
  BASE_DPR = QUALITY === 0 ? Math.min(devicePixelRatio, 0.75) : QUALITY === 1 ? Math.min(devicePixelRatio, 1.0) : Math.min(devicePixelRatio, Number(Q.get('dpr')) || 1.25);
  renderer.setPixelRatio(BASE_DPR * DYN.scale);
  renderer.setSize(innerWidth, innerHeight);
  for (const b of document.querySelectorAll('#fx button[data-q]')) b.classList.toggle('on', Number(b.dataset.q) === QUALITY);
  const gb = [...document.querySelectorAll('#fx button')].find((b) => b.textContent === 'Global illumination'); if (gb) gb.classList.toggle('on', FX.gi);
}
async function autoQuality() {
  const measure = () => new Promise((ok) => { const t = []; let last = performance.now(), n = 0; const f = () => { const now = performance.now(); t.push(now - last); last = now; if (++n < 30) requestAnimationFrame(f); else { t.sort((a, b) => a - b); ok(t[15]); } }; requestAnimationFrame(f); });
  await measure();      // warm-up: first frames compile shaders
  for (let q = 2; q > 0; q--) { const ms = await measure(); window.__frameMs = ms; if (ms < 40) break; setQuality(q - 1); }
  window.__frameMs = await measure();
}
for (const [label, q] of [['Low', 0], ['Medium', 1], ['High', 2]]) {
  const b = document.createElement('button'); b.textContent = label; b.dataset.q = q; b.classList.toggle('on', q === 2);
  b.onclick = () => setQuality(q); document.getElementById('fx').appendChild(b);
}

// ------------------------------------------------------------------ go
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const clock = new THREE.Clock();
let cullTick = 0;
function cullNear() {
  const c = camera.position;
  const playing = playDemo.isActive();
  const mult = playing ? 0.65 : (QUALITY === 0 ? 0.7 : 1);
  for (const [f, R] of LIFE.cull) {
    if (playing && Object.values(LIFE.fleets).includes(f)) continue; // keep showcase ghost vehicles hidden in Play Mode
    f.cull(c.x, c.z, R * mult);
  }
  const R2 = (QUALITY === 0 ? 70 : 110) ** 2;
  for (const w of LIFE.walkers) { const dx = w.m.position.x - c.x, dz = w.m.position.z - c.z; w.m.visible = !playing && (dx * dx + dz * dz < R2); }
  for (const m of LIFE.standing || []) { const dx = m.position.x - c.x, dz = m.position.z - c.z; m.visible = !playing && (dx * dx + dz * dz < R2); }
}
let _sharedVille = null, _sharedGl = null, _sharedVille3D = null;
const playDemo = createGameBridge(scene, camera, controls, renderer.domElement, {
  getSharedVille: () => (_sharedVille ? { ville: _sharedVille, gl: _sharedGl, ville3d: _sharedVille3D } : null),
  getProps: () => PROP_LIST,
  getWorldBreakables: () => ({ trees: TREE_MESHES.items || [], palms: PALMS, ville: (_sharedVille3D && _sharedVille3D.breakables) || [] }),
  onToggle(playing) {
    const btn = document.getElementById('play-btn');
    if (btn) btn.textContent = playing ? '⏹ Exit Game' : '▶ Play Game';
    const hud = document.getElementById('hud'), tog = document.getElementById('toggle');
    if (playing && hud && !hud.classList.contains('min')) { hud.classList.add('min'); if (tog) tog.textContent = 'Controls'; }
    // Hide ALL decorative showcase-only ghost vehicles & walkers during Play Mode so ONLY real 100% collidable/interactive entities exist (+ massive FPS boost!)
    for (const f of Object.values(LIFE.fleets)) if (f) for (const im of f.meshes) im.visible = !playing;
    for (const w of LIFE.walkers) w.m.visible = !playing;
    for (const m of LIFE.standing || []) m.visible = !playing;
    if (!playing) uSpeedBlur.value = 0;
  },
});
const playBtn = document.getElementById('play-btn');
if (playBtn) playBtn.onclick = () => playDemo.toggle();
const smashBtn = document.getElementById('smash-btn');
if (smashBtn) smashBtn.onclick = () => playDemo.enterSmashMode();

// Dropdown menu wiring for all 8 Cameras, 5 Weathers, and 5 Radio Stations
const closeMenus = () => document.querySelectorAll('.drop-menu').forEach((m) => m.classList.remove('on'));
const wireDrop = (btnId, menuId) => {
  const b = document.getElementById(btnId), m = document.getElementById(menuId);
  if (!b || !m) return;
  b.onclick = (e) => { e.stopPropagation(); const was = m.classList.contains('on'); closeMenus(); if (!was) m.classList.add('on'); };
};
wireDrop('cam-btn', 'cam-menu');
wireDrop('sky-btn', 'sky-menu');
wireDrop('radio-btn', 'radio-menu');
addEventListener('pointerdown', (e) => { if (!e.target.closest('.drop-menu, #cam-btn, #sky-btn, #radio-btn')) closeMenus(); });

// Populate Weather dropdown (5 original presets + T key)
const skyNames = Object.keys(SKIES);
let skyIdx = 1; // Sunset default
const skyMenu = document.getElementById('sky-menu');
if (skyMenu) {
  skyNames.forEach((name, i) => {
    const b = document.createElement('button');
    b.textContent = name; b.dataset.sky = name;
    b.onclick = () => { skyIdx = i; setSky(name); closeMenus(); };
    skyMenu.appendChild(b);
  });
}
addEventListener('keydown', (e) => {
  if ((e.key === 't' || e.key === 'T') && !e.repeat) {
    skyIdx = (skyIdx + 1) % skyNames.length;
    setSky(skyNames[skyIdx]);
  }
});

// Dynamic Night Streetlights: 8 real warm sodium-vapor PointLights + HDR lamp bulbs on the nearest electric poles!
const streetPoleCoords = [];
{
  const R = MAP.route, n = MAP.n, ds = MAP.L / n;
  for (const side of [-1, 1]) {
    for (let s = side > 0 ? 9 : 27; s < MAP.L - 10; s += 34) {
      const i = Math.floor(s / ds) % n, th = R[i * 3 + 2], bit = side < 0 ? 1 : 2;
      if (+MAP.open[i] & bit) continue;
      const d = side * 10.55;
      streetPoleCoords.push([R[i * 3] + Math.cos(th) * d, R[i * 3 + 1] - Math.sin(th) * d]);
    }
  }
}
const streetLightPool = [];
const lampBulbGeo = new THREE.SphereGeometry(0.24, 10, 8);
const lampBulbMat = new THREE.MeshBasicNodeMaterial({ color: 0xffe4a0 });
for (let i = 0; i < 8; i++) {
  const pl = new THREE.PointLight(0xffad42, 0, 34, 1.6);
  const bulb = new THREE.Mesh(lampBulbGeo, lampBulbMat);
  bulb.visible = false;
  scene.add(pl, bulb);
  streetLightPool.push({ pl, bulb });
}
let lampTick = 0;
function updateNightStreetLights() {
  const nightOn = uNight.value > 0.45;
  if (!nightOn) {
    for (const s of streetLightPool) { s.pl.intensity = 0; s.bulb.visible = false; }
    return;
  }
  const cx = camera.position.x, cz = camera.position.z;
  const ranked = streetPoleCoords.map((p) => [p[0], p[1], (p[0] - cx) ** 2 + (p[1] - cz) ** 2]).sort((a, b) => a[2] - b[2]);
  const power = 52 * uNight.value;
  for (let i = 0; i < streetLightPool.length && i < ranked.length; i++) {
    const [x, z] = ranked[i];
    streetLightPool[i].pl.position.set(x, 7.6, z);
    streetLightPool[i].pl.intensity = power;
    streetLightPool[i].bulb.position.set(x, 7.9, z);
    streetLightPool[i].bulb.visible = true;
  }
}

function frame() {
  if (++cullTick % 15 === 0) cullNear();
  if (++lampTick % 10 === 0) updateNightStreetLights();
  const dt = Math.min(clock.getDelta(), 0.1);
  adaptResolution(dt);
  if (playDemo.isActive()) {
    playDemo.step(dt);
    uSpeedBlur.value += (playDemo.getSpeedBlur() - uSpeedBlur.value) * Math.min(1, dt * 8);
  } else {
    stepLife(dt);
    controls.update();
    uSpeedBlur.value = 0;
  }
  const t = controls.target, snap = 280 / 4096;
  sun.target.position.set(Math.round(t.x / snap) * snap, 0, Math.round(t.z / snap) * snap);
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 400);
  // Thunderstorm periodic lightning flash
  if (isStorm) {
    nextBolt -= dt;
    if (nextBolt <= 0) {
      nextBolt = 4.5 + Math.random() * 8.0;
      const fl = document.getElementById('eclair');
      if (fl) { fl.style.transition = 'none'; fl.style.opacity = '0.52'; requestAnimationFrame(() => { fl.style.transition = 'opacity 0.65s ease-out'; fl.style.opacity = '0'; }); }
    }
  }
  // Keep 3D falling rain centered on camera when Monsoon rain or Thunderstorm is active
  if (rainMesh) {
    rainMesh.visible = uWetness.value > 0.7;
    if (rainMesh.visible) rainMesh.position.set(camera.position.x, camera.position.y, camera.position.z);
  }
  // Project sun into screen space for volumetric Mie atmospheric glare
  const sunWorld = camera.position.clone().addScaledVector(sunDir, 500);
  const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const dotSun = camFwd.dot(sunDir);
  if (dotSun > 0.05 && uNight.value < 0.75) {
    sunWorld.project(camera);
    uSunScreen.value.set(sunWorld.x * 0.5 + 0.5, 1.0 - (sunWorld.y * 0.5 + 0.5));
    uSunVis.value = Math.min(1, (dotSun - 0.05) * 1.4);
  } else {
    uSunVis.value = 0;
  }
  pipeline.render();
}
async function main() {
  await renderer.init();
  // Base ground plane at y = -0.22 (exact original game base elevation)
  {
    const g = new THREE.PlaneGeometry(3600, 3600, 1, 1); g.rotateX(-Math.PI / 2);
    const uvA = g.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 3600 / 8, uvA.getY(i) * 3600 / 8);
    const m = new THREE.Mesh(g, M.soil); m.receiveShadow = true; m.position.y = -0.22; scene.add(m);
  }
  // Build the 100% EXACT 1-to-1 Original Yavatmal City from src/ville.js (Police Station, Hospital + open gate,
  // Khau Galli, Premacha Chaha, Natraj Studio, Shakti Armoury, Collectorate, Shivtirth, Postal Ground, electric poles & wires!)
  // rendered with AAA Three.js WebGPU + Poly Haven PBR materials and 100% exact ville.solids collision!
  const offCanvas = document.createElement('canvas'); offCanvas.width = 16; offCanvas.height = 16;
  _sharedGl = offCanvas.getContext('webgl2', { antialias: false });
  // Capture static city buffers & sign canvas directly from GL calls as a cache-proof fallback!
  const capturedChunks = [];
  let pendingVerts = null, capturingStatic = true, capturedSignCanvas = null;
  const origBufData = _sharedGl.bufferData.bind(_sharedGl);
  const origVap = _sharedGl.vertexAttribPointer.bind(_sharedGl);
  const origTexImg = _sharedGl.texImage2D.bind(_sharedGl);
  _sharedGl.vertexAttribPointer = function(idx, size, type, norm, stride, offset) {
    if (stride === 28) capturingStatic = false;
    return origVap(idx, size, type, norm, stride, offset);
  };
  _sharedGl.bufferData = function(target, data, usage) {
    if (capturingStatic) {
      if (target === _sharedGl.ARRAY_BUFFER && data instanceof Float32Array && data.length % 15 === 0 && data.length >= 45) {
        pendingVerts = data;
      } else if (target === _sharedGl.ELEMENT_ARRAY_BUFFER && data instanceof Uint32Array && pendingVerts) {
        capturedChunks.push({ v: pendingVerts, i: data });
        pendingVerts = null;
      }
    }
    return origBufData(target, data, usage);
  };
  _sharedGl.texImage2D = function(...args) {
    const src = args[args.length - 1];
    if (src && src.tagName === 'CANVAS') capturedSignCanvas = src;
    return origTexImg(...args);
  };
  _sharedVille = new Ville(_sharedGl, { shadowSize: 256 });
  _sharedGl.bufferData = origBufData;
  _sharedGl.vertexAttribPointer = origVap;
  _sharedGl.texImage2D = origTexImg;
  if (!_sharedVille.rawChunks && capturedChunks.length) _sharedVille.rawChunks = new Map(capturedChunks.map((c, i) => [i, c]));
  if (!_sharedVille.signCanvas && capturedSignCanvas) _sharedVille.signCanvas = capturedSignCanvas;
  _sharedVille3D = buildVille3D(scene, _sharedVille, {
    poles: villePoles(),
    wallMap: M.walls[0].map, wallNor: M.walls[0].normalMap, wallRough: M.walls[0].roughnessMap,
    concMap: M.slab.map, concNor: M.slab.normalMap, concRough: M.slab.roughnessMap,
    paverMap: M.paver.map, paverNor: M.paver.normalMap, paverRough: M.paver.roughnessMap,
    asphaltMap: M.asphalt.map, asphaltNor: M.asphalt.normalMap, asphaltRough: M.asphalt.roughnessMap,
    fieldMap: M.field.map, fieldNor: M.field.normalMap, fieldRough: M.field.roughnessMap,
    soilMap: M.soil.map, soilNor: M.soil.normalMap, soilRough: M.soil.roughnessMap,
    uNight,
  });
  buildRoads(); buildTrees(); buildRain();
  if (Q.get('life') !== '0') await buildLife().catch((e) => console.error('life', e));
  await setSky(Q.get('sky') || 'Sunset'); 
  shot(Q.get('shot') || 'B C Mor Marg', true);
  document.getElementById('load').classList.add('done');
  renderer.setAnimationLoop(frame);
  if (!Q.has('q')) {
    if (isTouch) setQuality(1); // Mobile phones start smoothly on Medium with touch UI!
    else autoQuality();
  } else setQuality(Number(Q.get('q')));
  window.__ready = true; window.__scene = scene; window.__renderer = renderer; window.__pipeline = pipeline; window.__look = (p, t) => { camera.position.set(...p); controls.target.set(...t); controls.update(); }; window.__life = LIFE;
  window.__backend = renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
  window.__shot = (name) => shot(name, true);
  window.__play = playDemo;
  if (Q.get('play') === '1') playDemo.start();
  const badge = document.getElementById('stats');
  if (badge) {
    let frames = 0, lastT = performance.now();
    setInterval(() => {
      const now = performance.now(), fps = Math.round(frames * 1000 / Math.max(1, now - lastT));
      frames = 0; lastT = now;
      badge.textContent = `${window.__backend.toUpperCase()} · ${fps} FPS`;
    }, 800);
    const origFrame = frame;
    renderer.setAnimationLoop(() => { frames++; origFrame(); });
  }
}
main().catch((e) => { document.getElementById('load').textContent = 'Error: ' + e.message; console.error(e); });
