// 1-to-1 Original Yavatmal City -> AAA Three.js WebGPU + TSL PBR Converter
// Converts EVERY single vertex, landmark, open gate, signboard, electric pole, wire,
// shop, Police Station, District Women's Hospital, Shakti Armoury, Khau Galli, Premacha Chaha,
// Natraj Studio, Collectorate, Shivtirth, Mandir, Masjid & Postal Ground from src/ville.js
// directly into Three.js WebGPU PBR meshes with Poly Haven normal/roughness maps and wet reflections.
import * as THREE from 'three/webgpu';
import { positionWorld, normalWorld, fract, smoothstep, mix, vec3, float, abs, max, attribute, texture, uv } from 'three/tsl';

// Material IDs from src/ville.js:
// 0 plain, 1 house, 2 shop, 3 gov, 4 roof, 5 sign, 6 rail, 7 leaf, 8 lamp, 9 metal, 10 bronze,
// 11 stone, 12 pavers, 13 soil, 14 field, 15 road, 16 lawn, 17 farm, 18 water, 19 yard,
// 20 track, 21 glass, 22 tin, 23 tile, 24 kerb, 25 roofTile, 26 cloth
function bucketOf(matId) {
  const m = Math.round(matId);
  if (m === 5) return 'sign';
  if (m === 8) return 'lamp';
  if (m === 14) return 'field';
  if (m === 15 || m === 20) return 'road';
  if (m === 1 || m === 2 || m === 3) return 'wall';
  if (m === 12 || m === 19) return 'pavers';
  if (m === 13 || m === 16 || m === 17 || m === 7) return 'ground';
  if (m === 9 || m === 6 || m === 22) return 'metal';
  if (m === 10) return 'bronze';
  if (m === 21) return 'glass';
  if (m === 18) return 'water';
  if (m === 26) return 'cloth';
  return 'stone'; // 0 plain, 4 roof, 11 stone, 23 tile, 24 kerb, 25 roofTile
}

const UV_SCALE = {
  sign: 1.0,
  wall: 4.0,
  stone: 4.5,
  pavers: 2.5,
  road: 6.0,
  field: 8.5,
  ground: 7.0,
  metal: 3.0,
  bronze: 2.0,
  glass: 3.0,
  lamp: 1.0,
  water: 8.0,
  cloth: 2.0,
};

export function buildVille3D(scene, ville, mats) {
  if (!ville || !ville.rawChunks) return null;
  const group = new THREE.Group();
  group.name = 'YavatmalExactCity';

  const buckets = {};
  for (const k of Object.keys(UV_SCALE)) {
    buckets[k] = { p: [], n: [], c: [], uv: [], idx: [] };
  }

  // ---- breakables: which triangles belong to each electric pole (metal), the wires of each span between two poles (thin dark tubes)
  // and each sign (one textured quad). Vertices are not shared between triangles here, so a triangle is known by its first vertex.
  const poles = mats.poles || [];            // [{ x, z, side, k }] from main.js: the original's poles along the loop (ville.js buildStreets)
  const PG = new Map(), pgKey = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4);
  poles.forEach((P, n) => { const k = pgKey(P.x, P.z); if (!PG.has(k)) PG.set(k, []); PG.get(k).push(n); });
  const poleOf = (x, z, y) => {
    const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const n of PG.get((cx + a) + ',' + (cz + b)) || []) {
      const d = Math.hypot(poles[n].x - x, poles[n].z - z);
      if (d < 0.26 || (d < 0.9 && y > 4.0)) return n;      // the shaft, or the cross-arms / transformer box near its top
    }
    return -1;
  };
  const spans = [];                          // wire spans: consecutive poles on the same side, under 44 m apart (as ville.js strings them)
  for (let n = 0; n + 1 < poles.length; n++) { const a = poles[n], b = poles[n + 1]; if (a.side === b.side && Math.hypot(b.x - a.x, b.z - a.z) < 44) spans.push({ a: n, b: n + 1 }); }
  const SG = new Map();
  spans.forEach((S, n) => { const a = poles[S.a], b = poles[S.b]; for (let t = 0; t <= 1.0001; t += 0.125) { const k = pgKey(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t); if (!SG.has(k)) SG.set(k, new Set()); SG.get(k).add(n); } });
  const spanOf = (x, z) => {
    for (const n of SG.get(pgKey(x, z)) || []) {
      const a = poles[spans[n].a], b = poles[spans[n].b], ex = b.x - a.x, ez = b.z - a.z, L2 = ex * ex + ez * ez;
      const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / L2)), d = Math.hypot(a.x + ex * t - x, a.z + ez * t - z);
      if (d < 0.95) return n;
    }
    return -1;
  };
  const poleTris = poles.map(() => []), spanTris = spans.map(() => []), signTris = [];

  for (const ch of ville.rawChunks.values()) {
    const v = ch.v, ind = ch.i;
    for (let t = 0; t + 2 < ind.length; t += 3) {
      const i0 = ind[t] * 15, i1 = ind[t + 1] * 15, i2 = ind[t + 2] * 15;
      const key = bucketOf(v[i0 + 11]);
      const b = buckets[key];
      const sc = UV_SCALE[key];
      const base = b.p.length / 3;

      for (const o of [i0, i1, i2]) {
        const px = v[o], py = v[o + 1], pz = v[o + 2];
        const nx = v[o + 3], ny = v[o + 4], nz = v[o + 5];
        let cr = v[o + 6], cg = v[o + 7], cb = v[o + 8];
        if (key === 'lamp') {
          cr = Math.min(3.0, cr * 2.2);
          cg = Math.min(3.0, cg * 2.2);
          cb = Math.min(3.0, cb * 2.2);
        }
        b.p.push(px, py, pz);
        b.n.push(nx, ny, nz);
        b.c.push(cr, cg, cb);
        if (key === 'sign') {
          b.uv.push(v[o + 9], v[o + 10]);
        } else {
          // World-metre UV projection so Poly Haven PBR normal/roughness tiles cleanly on every wall & road!
          const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
          if (ay >= ax && ay >= az) b.uv.push(px / sc, pz / sc);
          else if (ax >= az) b.uv.push(pz / sc, py / sc);
          else b.uv.push(px / sc, py / sc);
        }
      }
      // The original city is wound the other way round from three.js (front = clockwise). With DoubleSide materials three then takes
      // the visible side for a back face and flips its normal: ground and walls facing the sun got no sunlight and no shadows (flat,
      // grey look). Wind each triangle so its front agrees with the normals the original gives it.
      const P = b.p, q = base * 3;
      const e1x = P[q + 3] - P[q], e1y = P[q + 4] - P[q + 1], e1z = P[q + 5] - P[q + 2];
      const e2x = P[q + 6] - P[q], e2y = P[q + 7] - P[q + 1], e2z = P[q + 8] - P[q + 2];
      const gx = e1y * e2z - e1z * e2y, gy = e1z * e2x - e1x * e2z, gz = e1x * e2y - e1y * e2x;
      const N = b.n, sx = N[q] + N[q + 3] + N[q + 6], sy = N[q + 1] + N[q + 4] + N[q + 7], sz = N[q + 2] + N[q + 5] + N[q + 8];
      if (gx * sx + gy * sy + gz * sz < 0) b.idx.push(base, base + 2, base + 1);
      else b.idx.push(base, base + 1, base + 2);
      if (key === 'sign') signTris.push(base);
      else if (poles.length && (key === 'metal' || key === 'stone')) {
        const cx = (P[q] + P[q + 3] + P[q + 6]) / 3, cy = (P[q + 1] + P[q + 4] + P[q + 7]) / 3, cz = (P[q + 2] + P[q + 5] + P[q + 8]) / 3;
        if (key === 'metal') { const n = poleOf(cx, cz, cy); if (n >= 0) poleTris[n].push(base); }
        else if (cy > 5.6 && cy < 8.2 && Math.hypot(gx, gy, gz) < 0.4) { const n = spanOf(cx, cz); if (n >= 0) spanTris[n].push(base); }      // thin wire tube
      }
    }
  }

  // Build Poly Haven PBR Three.js WebGPU materials for each city bucket
  const signTex = new THREE.CanvasTexture(ville.signCanvas || document.createElement('canvas'));
  signTex.flipY = false;
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 8;

  // Refresh sign texture once Devanagari/English web fonts finish loading
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (ville.signCanvas) {
        signTex.image = ville.signCanvas;
        signTex.needsUpdate = true;
      }
    });
  }

  const wallMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    normalMap: mats.wallNor || null,
    normalScale: new THREE.Vector2(0.5, 0.5),      // the cracked-plaster relief at full strength read as noise on whole facades
    roughnessMap: mats.wallRough || null,
    roughness: 0.86,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  // Procedural TSL multi-story reflective windows + floor cornice lines + ground-contact AO on all building facades!
  {
    const wp = positionWorld;
    const nw = normalWorld;
    const isWall = smoothstep(0.45, 0.75, float(1.0).sub(abs(nw.y)));
    const hCoord = mix(wp.x, wp.z, smoothstep(0.4, 0.6, abs(nw.x)));
    const fx = fract(hCoord.mul(0.36));
    const fy = fract(wp.y.mul(0.31));
    const aboveGround = smoothstep(2.4, 2.7, wp.y);
    const winX = smoothstep(0.18, 0.22, fx).mul(smoothstep(0.82, 0.78, fx));
    const winY = smoothstep(0.28, 0.33, fy).mul(smoothstep(0.76, 0.71, fy));
    const isWin = isWall.mul(aboveGround).mul(winX).mul(winY);
    const slabLine = isWall.mul(aboveGround).mul(smoothstep(0.06, 0.01, abs(fy.sub(0.04))));
    const baseAO = mix(float(0.72), float(1.0), smoothstep(0.0, 2.2, wp.y));
    const vCol = attribute('color', 'vec3');
    const plasterTex = mats.wallMap ? texture(mats.wallMap, uv()).rgb.mul(1.18) : vec3(1.0, 1.0, 1.0);
    const wallCol = vCol.mul(plasterTex).mul(baseAO).mul(mix(float(1.0), float(0.76), slabLine));
    const glassCol = vec3(0.07, 0.11, 0.16);
    wallMat.colorNode = mix(wallCol, glassCol, isWin);
    wallMat.roughnessNode = mix(float(0.86), float(0.08), isWin);
    wallMat.metalnessNode = mix(float(0.04), float(0.35), isWin);
    if (mats.uNight) {
      const litHash = fract(wp.x.mul(0.17).floor().mul(12.9898).add(wp.y.mul(0.31).floor().mul(78.233)).add(wp.z.mul(0.17).floor().mul(37.719)));
      const litMask = smoothstep(0.35, 0.45, litHash).mul(isWin).mul(mats.uNight);
      wallMat.emissiveNode = vec3(1.0, 0.76, 0.38).mul(litMask).mul(1.85);
    }
  }

  const stoneMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    map: mats.concMap || null,
    normalMap: mats.concNor || null,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: mats.concRough || null,
    roughness: 0.86,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const paversMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    color: 0xe6d8c3,
    map: mats.paverMap || null,
    normalMap: mats.paverNor || null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: mats.paverRough || null,
    roughness: 0.82,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const roadMat = mats.roadWet
    ? mats.roadWet
    : new THREE.MeshStandardNodeMaterial({
        vertexColors: true,
        color: 0x8d8b86,
        map: mats.asphaltMap || null,
        normalMap: mats.asphaltNor || null,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: mats.asphaltRough || null,
        roughness: 0.72,
        metalness: 0.06,
      });

  // Rich warm Poly Haven Indian maidan earth for Postal Ground (Samata Maidan)!
  const fieldMat = new THREE.MeshStandardNodeMaterial({
    color: 0xe6c9a2,
    map: mats.fieldMap || mats.soilMap || null,
    normalMap: mats.fieldNor || mats.soilNor || null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: mats.fieldRough || mats.soilRough || null,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const groundMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    color: 0xdec4a2,
    map: mats.soilMap || null,
    normalMap: mats.soilNor || null,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: mats.soilRough || null,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const metalMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    normalMap: mats.concNor || null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.36,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });

  const bronzeMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.88,
    side: THREE.DoubleSide,
  });

  const glassMat = new THREE.MeshPhysicalNodeMaterial({
    vertexColors: true,
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
  });

  const lampMat = new THREE.MeshBasicNodeMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const signMat = new THREE.MeshStandardNodeMaterial({
    map: signTex,
    roughness: 0.42,
    metalness: 0.08,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const waterMat = new THREE.MeshPhysicalNodeMaterial({
    vertexColors: true,
    roughness: 0.06,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    side: THREE.DoubleSide,
  });

  const clothMat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const matMap = {
    wall: wallMat,
    stone: stoneMat,
    pavers: paversMat,
    road: roadMat,
    field: fieldMat,
    ground: groundMat,
    metal: metalMat,
    bronze: bronzeMat,
    glass: glassMat,
    lamp: lampMat,
    sign: signMat,
    water: waterMat,
    cloth: clothMat,
  };

  const destructibleMeshes = [];
  for (const [key, b] of Object.entries(buckets)) {
    if (!b.idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setIndex(b.idx);
    const mesh = new THREE.Mesh(g, matMap[key]);
    mesh.castShadow = key !== 'ground' && key !== 'field' && key !== 'road' && key !== 'pavers' && key !== 'water' && key !== 'lamp';
    mesh.receiveShadow = key !== 'lamp';
    mesh.name = `ville_${key}`;
    group.add(mesh);
    if (key === 'wall' || key === 'stone' || key === 'metal' || key === 'glass' || key === 'sign' || key === 'cloth' || key === 'lamp') {
      destructibleMeshes.push(mesh);
    }
  }

  const meshOf = {}; for (const m of group.children) meshOf[m.name.replace('ville_', '')] = m;
  const breakables = [];
  if (meshOf.metal) poles.forEach((P, n) => {
    if (!poleTris[n].length) return;
    const wires = [];
    spans.forEach((S, k) => { if ((S.a === n || S.b === n) && spanTris[k].length && meshOf.stone) wires.push({ mesh: meshOf.stone, tris: spanTris[k], span: k }); });
    breakables.push({ kind: 'pole', x: P.x, z: P.z, y: 0, parts: [{ mesh: meshOf.metal, tris: poleTris[n] }], wires });
  });
  if (meshOf.sign) {
    // one sign = the triangles sharing corners (a quad): union by rounded corner position
    const pos = meshOf.sign.geometry.attributes.position.array, parent = new Map(), owner = new Map();
    const find = (a) => { while (parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a))); a = parent.get(a); } return a; };
    for (const t of signTris) parent.set(t, t);
    for (const t of signTris) for (let c = 0; c < 3; c++) {
      const i = (t + c) * 3, k = Math.round(pos[i] * 200) + ',' + Math.round(pos[i + 1] * 200) + ',' + Math.round(pos[i + 2] * 200);
      if (owner.has(k)) { const ra = find(owner.get(k)), rb = find(t); if (ra !== rb) parent.set(ra, rb); } else owner.set(k, t);
    }
    const groups = new Map();
    for (const t of signTris) { const r = find(t); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(t); }
    for (const tris of groups.values()) {
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (const t of tris) for (let c = 0; c < 3; c++) { const i = (t + c) * 3; x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]); z0 = Math.min(z0, pos[i + 2]); z1 = Math.max(z1, pos[i + 2]); }
      if (y1 - y0 > 9 || Math.hypot(x1 - x0, z1 - z0) > 24) continue;      // nothing that big hangs from a shop front
      breakables.push({ kind: 'sign', x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: y0, y1, w: Math.hypot(x1 - x0, z1 - z0), parts: [{ mesh: meshOf.sign, tris }] });
    }
  }

  // Real-time physical building collapse & charring when Kamehameha / RPG / Tank / Gunship calls ville.destroyZone(wx, wz, r)!
  function applyDestroyZone(wx, wz, r) {
    const r2 = r * r;
    for (const mesh of destructibleMeshes) {
      const pos = mesh.geometry.attributes.position;
      const col = mesh.geometry.attributes.color;
      if (!pos) continue;
      let changed = false;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (y <= 0.35) continue;
        const dx = x - wx, dz = z - wz;
        const d2 = dx * dx + dz * dz;
        if (d2 < r2) {
          const f = 1.0 - Math.sqrt(d2) / r; // 1 at epicenter, 0 at edge
          const h = Math.abs(Math.sin(x * 1.7 + z * 2.3) * 0.65);
          const targetY = 0.18 + h * 0.95;
          const newY = y + (targetY - y) * Math.min(1, f * 1.65);
          const push = f * 0.55;
          pos.setXYZ(i, x + (dx / (Math.sqrt(d2) + 0.1)) * push, newY, z + (dz / (Math.sqrt(d2) + 0.1)) * push);
          if (col) {
            const scorch = Math.max(0.16, 1.0 - f * 0.82);
            col.setXYZ(i, col.getX(i) * scorch, col.getY(i) * scorch * 0.92, col.getZ(i) * scorch * 0.88);
          }
          changed = true;
        }
      }
      if (changed) {
        pos.needsUpdate = true;
        if (col) col.needsUpdate = true;
        mesh.geometry.computeBoundingSphere();
      }
    }
  }

  scene.add(group);
  return { group, signTex, applyDestroyZone, breakables };
}
