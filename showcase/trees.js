// Photorealistic procedural Indian trees (Neem, Peepal/Fig, Banyan, Gulmohar, Rain Tree) and median shrubs
// for the Yavatmal realism showcase: multi-level branching trunks with Poly Haven CC0 bark PBR,
// high-detail alpha-cutout botanical leaf clusters with spherical bent normals, baked radial canopy AO,
// TSL wind sway, and backlit sun subsurface translucency.
import * as THREE from 'three/webgpu';
import {
  texture, uv, positionLocal, positionWorld, normalWorld, color, vec3, vec4, float,
  sin, cos, mix, clamp, pow, max, dot, time, mx_noise_float, uniform
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let _seed = 98765;
const rnd = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };

// ------------------------------------------------------------------ botanical leaf-cluster textures (512x512 alpha-cutout)
function makeBotanicalLeafTexture(style = 'neem') {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);

  // subtle woody twig skeleton inside the cluster
  g.strokeStyle = '#3b2c1e';
  g.lineCap = 'round';
  const twigs = style === 'gulmohar' ? 7 : 6;
  const branches = [];
  for (let i = 0; i < twigs; i++) {
    const ang = -Math.PI / 2 + (i / (twigs - 1) - 0.5) * 2.1 + (rnd() - 0.5) * 0.25;
    const len = 150 + rnd() * 75;
    const x0 = S * 0.5 + (rnd() - 0.5) * 24;
    const y0 = S * 0.55 + (rnd() - 0.5) * 24;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;
    g.lineWidth = 4.5 - rnd() * 1.5;
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) * 0.5 + (rnd() - 0.5) * 35, (y0 + y1) * 0.5 + (rnd() - 0.5) * 35, x1, y1); g.stroke();
    branches.push([x0, y0, x1, y1, ang]);
  }

  // helper to draw one realistic leaf
  const drawLeaf = (x, y, ang, len, wid, hue, sat, light) => {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    const grad = g.createLinearGradient(0, -len * 0.5, 0, len * 0.5);
    grad.addColorStop(0, `hsl(${hue + 6}, ${sat}%, ${Math.min(52, light + 8)}%)`);
    grad.addColorStop(0.55, `hsl(${hue}, ${sat}%, ${light}%)`);
    grad.addColorStop(1, `hsl(${hue - 5}, ${sat + 4}%, ${Math.max(8, light - 9)}%)`);
    g.fillStyle = grad;
    g.beginPath();
    if (style === 'peepal') {
      // heart-shaped peepal leaf with drip tip
      g.moveTo(0, -len * 0.55);
      g.bezierCurveTo(wid * 0.9, -len * 0.2, wid * 0.85, len * 0.35, 0, len * 0.55);
      g.bezierCurveTo(-wid * 0.85, len * 0.35, -wid * 0.9, -len * 0.2, 0, -len * 0.55);
    } else {
      // slender pointed neem / mango / banyan leaflet
      g.moveTo(0, -len * 0.55);
      g.quadraticCurveTo(wid * 0.72, -len * 0.1, 0, len * 0.55);
      g.quadraticCurveTo(-wid * 0.72, -len * 0.1, 0, -len * 0.55);
    }
    g.fill();
    // subtle midrib vein
    g.strokeStyle = `hsla(${hue + 10}, ${sat - 5}%, ${Math.min(60, light + 14)}%, 0.35)`;
    g.lineWidth = 1.0;
    g.beginPath(); g.moveTo(0, -len * 0.45); g.lineTo(0, len * 0.45); g.stroke();
    g.restore();
  };

  // populate dense organic clusters of leaves around the twigs
  const count = style === 'neem' ? 420 : style === 'peepal' ? 230 : style === 'gulmohar' ? 460 : 300;
  const baseHue = style === 'neem' ? 96 : style === 'peepal' ? 90 : style === 'banyan' ? 104 : style === 'gulmohar' ? 94 : 98;
  for (let i = 0; i < count; i++) {
    let px, py, ang;
    if (i < count * 0.75) {
      const b = branches[i % branches.length];
      const t = 0.15 + rnd() * 0.95;
      px = b[0] + (b[2] - b[0]) * t + (rnd() - 0.5) * 62;
      py = b[1] + (b[3] - b[1]) * t + (rnd() - 0.5) * 62;
      ang = b[4] + (rnd() < 0.5 ? 0.65 : -0.65) + (rnd() - 0.5) * 0.75;
    } else {
      const r = Math.sqrt(rnd()) * 195, a = rnd() * 6.283;
      px = S * 0.5 + Math.cos(a) * r;
      py = S * 0.5 + Math.sin(a) * r;
      ang = a + (rnd() - 0.5) * 1.4;
    }
    const dist = Math.hypot(px - S * 0.5, py - S * 0.5) / (S * 0.5);
    if (dist > 0.92) continue;

    // darker leaves near center of cluster for natural depth
    const depthDark = (1 - dist) * 6;
    const len = style === 'peepal' ? (32 + rnd() * 22) : style === 'neem' ? (24 + rnd() * 18) : (28 + rnd() * 20);
    const wid = style === 'peepal' ? len * 0.72 : style === 'neem' ? len * 0.34 : len * 0.46;
    const hue = baseHue + (rnd() - 0.5) * 20;
    const sat = 36 + rnd() * 20;
    const light = 17 + rnd() * 17 - depthDark * 0.4;
    drawLeaf(px, py, ang, len, wid, hue, sat, light);
  }

  // optional gulmohar / bougainvillea blossoms
  if (style === 'gulmohar' || style === 'bougainvillea') {
    const flowerCount = style === 'bougainvillea' ? 140 : 120;
    for (let i = 0; i < flowerCount; i++) {
      const r = Math.sqrt(rnd()) * 190, a = rnd() * 6.283;
      const px = S * 0.5 + Math.cos(a) * r, py = S * 0.5 + Math.sin(a) * r;
      const sz = style === 'bougainvillea' ? (9 + rnd() * 9) : (8 + rnd() * 8);
      g.fillStyle = style === 'bougainvillea'
        ? `hsl(${332 + rnd() * 20}, ${78 + rnd() * 14}%, ${56 + rnd() * 16}%)`
        : `hsl(${10 + rnd() * 18}, ${82 + rnd() * 14}%, ${48 + rnd() * 14}%)`;
      g.beginPath(); g.ellipse(px, py, sz, sz * 0.65, rnd() * 6.28, 0, 6.283); g.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// ------------------------------------------------------------------ multi-branch wooden trunk + boughs generator
function addBranchTube(geos, p0, p1, r0, r1, segs = 6) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  if (len < 0.05) return;
  const g = new THREE.CylinderGeometry(r1, r0, len, segs, 1, false);
  // world-scale UVs for bark texture
  const uvA = g.attributes.uv;
  for (let i = 0; i < uvA.count; i++) {
    uvA.setXY(i, uvA.getX(i) * Math.max(1, (r0 + r1) * 3.5), uvA.getY(i) * len * 0.55);
  }
  g.translate(0, len * 0.5, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  g.applyQuaternion(q);
  g.translate(p0.x, p0.y, p0.z);
  geos.push(g);
}

function buildTreeGeometry(spec) {
  const {
    trunkH, trunkR, spread, canopyH, crownY, boughs, subBoughs, cards,
    aerialRoots = 0, flatCrown = false
  } = spec;

  const woodGeos = [];
  const tipPts = [];

  // 1. Main trunk in 3 slightly organic segments + root flare
  const p0 = new THREE.Vector3(0, -0.15, 0);
  const p1 = new THREE.Vector3((rnd() - 0.5) * 0.2, trunkH * 0.38, (rnd() - 0.5) * 0.2);
  const p2 = new THREE.Vector3((rnd() - 0.5) * 0.35, trunkH * 0.72, (rnd() - 0.5) * 0.35);
  const p3 = new THREE.Vector3((rnd() - 0.5) * 0.3, trunkH, (rnd() - 0.5) * 0.3);
  addBranchTube(woodGeos, p0, p1, trunkR * 1.38, trunkR * 1.0, 8);
  addBranchTube(woodGeos, p1, p2, trunkR * 1.0, trunkR * 0.85, 7);
  addBranchTube(woodGeos, p2, p3, trunkR * 0.85, trunkR * 0.7, 7);

  // 2. Primary boughs fanning out
  for (let i = 0; i < boughs; i++) {
    const yaw = (i / boughs) * Math.PI * 2 + (rnd() - 0.5) * 0.45;
    const startH = trunkH * (0.72 + rnd() * 0.28);
    const start = p2.clone().lerp(p3, (startH - trunkH * 0.72) / (trunkH * 0.28));
    const bLen = spread * (0.62 + rnd() * 0.35);
    const elev = flatCrown ? (0.38 + rnd() * 0.35) : (0.55 + rnd() * 0.45);
    const mid = start.clone().add(new THREE.Vector3(
      Math.cos(yaw) * bLen * 0.52,
      Math.sin(elev) * bLen * 0.58,
      Math.sin(yaw) * bLen * 0.52
    ));
    const end = start.clone().add(new THREE.Vector3(
      Math.cos(yaw) * bLen,
      Math.sin(elev) * bLen * (flatCrown ? 0.78 : 0.92),
      Math.sin(yaw) * bLen
    ));
    const rStart = trunkR * (0.48 + rnd() * 0.16);
    addBranchTube(woodGeos, start, mid, rStart, rStart * 0.65, 6);
    addBranchTube(woodGeos, mid, end, rStart * 0.65, rStart * 0.32, 5);
    tipPts.push(end.clone(), mid.clone().add(new THREE.Vector3(0, 0.7, 0)));

    // 3. Secondary sub-boughs
    for (let s = 0; s < subBoughs; s++) {
      const syaw = yaw + (s === 0 ? -0.65 : 0.65) + (rnd() - 0.5) * 0.4;
      const sBase = mid.clone().lerp(end, 0.25 + rnd() * 0.65);
      const sLen = bLen * (0.42 + rnd() * 0.28);
      const sEnd = sBase.clone().add(new THREE.Vector3(
        Math.cos(syaw) * sLen,
        (0.25 + rnd() * 0.55) * sLen,
        Math.sin(syaw) * sLen
      ));
      addBranchTube(woodGeos, sBase, sEnd, rStart * 0.36, rStart * 0.14, 5);
      tipPts.push(sEnd.clone());
    }

    // 4. Optional banyan aerial prop roots
    if (aerialRoots > 0 && i < aerialRoots) {
      const rTop = mid.clone().lerp(end, 0.3 + rnd() * 0.4);
      const rBot = new THREE.Vector3(rTop.x + (rnd() - 0.5) * 0.3, -0.1, rTop.z + (rnd() - 0.5) * 0.3);
      addBranchTube(woodGeos, rBot, rTop, 0.08 + rnd() * 0.06, 0.05 + rnd() * 0.04, 5);
    }
  }

  // Merge wood geometry cleanly
  const cleanWood = woodGeos.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv'].includes(k)) ng.deleteAttribute(k);
    return ng;
  });
  const woodGeo = mergeGeometries(cleanWood);
  woodGeo.computeBoundingSphere();

  // 5. Lush volumetric leaf-cluster cards anchored around branch tips + crown volume
  // Uses spherical bent normals + baked radial canopy AO in vertex colors!
  const pos = [], nor = [], uvs = [], col = [], idx = [];
  const crownCenter = new THREE.Vector3(0, crownY, 0);

  for (let k = 0; k < cards; k++) {
    let cx, cy, cz;
    if (k < cards * 0.72 && tipPts.length) {
      const tp = tipPts[k % tipPts.length];
      const rad = spread * (0.28 + rnd() * 0.24);
      const a = rnd() * 6.283, b = (rnd() - 0.35) * Math.PI * 0.65;
      cx = tp.x + Math.cos(a) * Math.cos(b) * rad;
      cy = tp.y + Math.sin(b) * rad * (flatCrown ? 0.55 : 0.78) + 0.35;
      cz = tp.z + Math.sin(a) * Math.cos(b) * rad;
    } else {
      // crown dome fill
      const r = Math.cbrt(rnd());
      const a = rnd() * 6.283, el = (rnd() - 0.25) * Math.PI * 0.65;
      cx = Math.cos(a) * Math.cos(el) * spread * r * 1.05;
      cy = crownY + Math.sin(el) * canopyH * r * 0.72;
      cz = Math.sin(a) * Math.cos(el) * spread * r * 1.05;
    }

    const sz = spread * (0.28 + rnd() * 0.16);
    const yaw = rnd() * 6.283;
    const pitch = (rnd() - 0.5) * 1.15;
    const roll = (rnd() - 0.5) * 0.6;

    // Crossed pair of quads per cluster (1.5x fuller silhouette from all angles)
    const planes = k % 3 === 0 ? 2 : 1;
    for (let p = 0; p < planes; p++) {
      const pyaw = yaw + p * 1.57;
      const cyw = Math.cos(pyaw), syw = Math.sin(pyaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const t = [cyw * sz, Math.sin(roll) * sz * 0.3, -syw * sz];
      const u = [syw * sp * sz, cp * sz, cyw * sp * sz];
      const o = pos.length / 3;

      // Subtle per-cluster tint variation (sunlit olive-green to deep shade green)
      const tintR = 0.88 + rnd() * 0.22;
      const tintG = 0.92 + rnd() * 0.16;
      const tintB = 0.84 + rnd() * 0.18;

      for (const [a, b, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
        const vx = cx + t[0] * a + u[0] * b;
        const vy = cy + t[1] * a + u[1] * b;
        const vz = cz + t[2] * a + u[2] * b;
        pos.push(vx, vy, vz);

        // Spherical bent normal radiating out from crown center (gives soft volumetric shading)
        const dx = vx - crownCenter.x;
        const dy = (vy - crownCenter.y) * 1.25 + canopyH * 0.35;
        const dz = vz - crownCenter.z;
        const l = Math.hypot(dx, dy, dz) || 1;
        nor.push(dx / l, dy / l, dz / l);
        uvs.push(uu, vv);

        // Radial canopy Ambient Occlusion: darker inside/bottom of crown, brighter on outer top shell
        const dNorm = Math.min(1, Math.hypot(dx / (spread * 1.15), (vy - crownCenter.y) / (canopyH * 0.95), dz / (spread * 1.15)));
        const hNorm = Math.max(0, Math.min(1, (vy - (trunkH * 0.6)) / (canopyH * 1.5)));
        const ao = 0.42 + 0.38 * dNorm + 0.28 * hNorm;
        col.push(ao * tintR, ao * tintG, ao * tintB);
      }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }

  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  leafGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  leafGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  leafGeo.setIndex(idx);
  leafGeo.computeBoundingSphere();

  return { woodGeo, leafGeo };
}

// ------------------------------------------------------------------ TSL foliage material with wind sway + sun subsurface glow
function makeFoliageMaterial(leafTex, sunDirUniform, sunColorUniform) {
  const mat = new THREE.MeshStandardNodeMaterial({
    map: leafTex,
    vertexColors: true,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.0,
  });

  // Gentle wind sway driven by world position + height above ground
  const wp = positionWorld;
  const swayAmp = clamp(positionLocal.y.sub(2.0).div(7.0), 0.0, 1.0).mul(0.14);
  const gust = sin(time.mul(1.6).add(wp.x.mul(0.22)).add(wp.z.mul(0.19)))
    .add(cos(time.mul(2.7).add(wp.x.mul(0.55)).sub(wp.z.mul(0.41))).mul(0.35));
  mat.positionNode = positionLocal.add(vec3(gust.mul(swayAmp), gust.mul(swayAmp).mul(0.22), gust.mul(swayAmp).mul(0.65)));

  // Warm backlit subsurface translucency on sunlit outer canopy
  const upSun = clamp(dot(normalWorld, sunDirUniform).mul(0.5).add(0.5), 0.0, 1.0);
  const sss = pow(upSun, 2.0).mul(0.16);
  const texCol = texture(leafTex, uv());
  mat.emissiveNode = texCol.rgb.mul(sunColorUniform).mul(sss);

  return mat;
}

// ------------------------------------------------------------------ Build instanced realistic Indian trees across the map
export function buildRealisticTrees(scene, treeList, barkMat, sunDirUniform, sunColorUniform, nearFn, radius) {
  const SPECIES = {
    neem: {
      style: 'neem',
      trunkH: 3.4, trunkR: 0.34, spread: 4.3, canopyH: 3.8, crownY: 6.2,
      boughs: 6, subBoughs: 2, cards: 68, flatCrown: false
    },
    peepal: {
      style: 'peepal',
      trunkH: 3.8, trunkR: 0.44, spread: 5.0, canopyH: 4.3, crownY: 6.9,
      boughs: 6, subBoughs: 2, cards: 74, flatCrown: false
    },
    banyan: {
      style: 'banyan',
      trunkH: 3.2, trunkR: 0.62, spread: 6.4, canopyH: 4.2, crownY: 6.5,
      boughs: 7, subBoughs: 2, cards: 88, aerialRoots: 5, flatCrown: true
    },
    gulmohar: {
      style: 'gulmohar',
      trunkH: 3.1, trunkR: 0.32, spread: 5.2, canopyH: 2.7, crownY: 5.4,
      boughs: 6, subBoughs: 2, cards: 66, flatCrown: true
    },
  };

  const buckets = { neem: [], peepal: [], banyan: [], gulmohar: [] };
  let idx = 0;
  for (const [x, z, t, sc] of treeList) {
    if (t === 4 || t === 3 || !nearFn(x, z, radius)) continue; // palms (t===3) handled by coconut_palm.glb
    const k = (idx % 21 === 0) ? 'banyan'
      : (idx % 11 === 0) ? 'gulmohar'
      : (t === 1 || idx % 3 === 0) ? 'peepal'
      : 'neem';
    idx++;
    const realSc = Math.max(0.72, Math.min(1.25, sc || 1.0)) * (0.86 + rnd() * 0.28);
    buckets[k].push([x, z, realSc, rnd() * 6.283]);
  }

  const dummy = new THREE.Object3D();
  const created = [];
  const items = [];      // one per tree, for the game to knock over: its two instance slots (wood, leaves) and its size

  for (const [key, list] of Object.entries(buckets)) {
    if (!list.length) continue;
    const spec = SPECIES[key];
    const { woodGeo, leafGeo } = buildTreeGeometry(spec);
    const leafTex = makeBotanicalLeafTexture(spec.style);
    const leafMat = makeFoliageMaterial(leafTex, sunDirUniform, sunColorUniform);

    const woodIM = new THREE.InstancedMesh(woodGeo, barkMat, list.length);
    const leafIM = new THREE.InstancedMesh(leafGeo, leafMat, list.length);
    woodIM.castShadow = true; woodIM.receiveShadow = true;
    leafIM.castShadow = true; leafIM.receiveShadow = true;

    list.forEach(([x, z, sc, rot], i) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, sc * (0.92 + rnd() * 0.16), sc);
      dummy.updateMatrix();
      woodIM.setMatrixAt(i, dummy.matrix);
      leafIM.setMatrixAt(i, dummy.matrix);
      items.push({ x, z, y: 0, kind: 'tree', species: key, h: (spec.crownY + spec.canopyH * 0.5) * dummy.scale.y, crown: spec.spread * sc, trunkR: spec.trunkR * sc,
        parts: [{ im: woodIM, i, m: dummy.matrix.clone() }, { im: leafIM, i, m: dummy.matrix.clone() }] });
    });

    woodIM.instanceMatrix.needsUpdate = true;
    leafIM.instanceMatrix.needsUpdate = true;
    scene.add(woodIM, leafIM);
    created.push(woodIM, leafIM);
  }
  created.items = items;
  return created;
}

// ------------------------------------------------------------------ Median bougainvillea / decorative shrubs along B C Mor Marg
export function buildMedianShrubs(scene, runs, sunDirUniform, sunColorUniform) {
  const leafTex = makeBotanicalLeafTexture('bougainvillea');
  const mat = makeFoliageMaterial(leafTex, sunDirUniform, sunColorUniform);

  // Build one lush low shrub cluster (14 crossed leaf cards)
  const pos = [], nor = [], uvs = [], col = [], idx = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * 6.283 + rnd() * 0.4;
    const r = 0.15 + rnd() * 0.3;
    const cx = Math.cos(a) * r, cy = 0.32 + rnd() * 0.25, cz = Math.sin(a) * r;
    const sz = 0.34 + rnd() * 0.14;
    const yaw = rnd() * 6.283, pitch = (rnd() - 0.5) * 0.9;
    const t = [Math.cos(yaw) * sz, 0, -Math.sin(yaw) * sz];
    const u = [Math.sin(yaw) * Math.sin(pitch) * sz, Math.cos(pitch) * sz, Math.cos(yaw) * Math.sin(pitch) * sz];
    const o = pos.length / 3;
    for (const [aa, bb, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      const vx = cx + t[0] * aa + u[0] * bb, vy = cy + t[1] * aa + u[1] * bb, vz = cz + t[2] * aa + u[2] * bb;
      pos.push(vx, vy, vz);
      const l = Math.hypot(vx, vy + 0.3, vz) || 1;
      nor.push(vx / l, (vy + 0.3) / l, vz / l);
      uvs.push(uu, vv);
      const ao = 0.55 + Math.min(0.45, vy * 0.7);
      col.push(ao, ao, ao);
    }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);

  const pts = [];
  for (const run of runs) {
    let acc = 3;
    for (let i = 0; i + 1 < run.length; i++) {
      const [ax, az] = run[i], [bx, bz] = run[i + 1], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.01) continue;
      let d = acc;
      while (d < L) {
        const t = d / L;
        pts.push([ax + (bx - ax) * t, az + (bz - az) * t, 0.75 + rnd() * 0.45, rnd() * 6.283]);
        d += 4.2 + rnd() * 2.5;
      }
      acc = d - L;
    }
  }
  if (!pts.length) return null;

  const im = new THREE.InstancedMesh(g, mat, pts.length);
  const dummy = new THREE.Object3D();
  pts.forEach(([x, z, sc, rot], i) => {
    dummy.position.set(x, 0.24, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(sc, sc * 0.9, sc);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  });
  im.castShadow = false; im.receiveShadow = true;
  scene.add(im);
  return im;
}
