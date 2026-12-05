// 1-to-1 Original Game 16-Bone Photogrammetry Skinned 3D Character Renderer for Three.js WebGPU + TSL
// Directly renders ALL real 3D scanned characters from src/acteurs.js + src/tenues.js:
// Tapori Hero (heros, jet, jetfeu), Maharashtra Police, Indian Army, Local Dada, Sports Players,
// and all 8 diverse Indian Townsfolk (civil0..civil7) using exact mocap/procedural 16-bone matrices (`a.os`)!
import * as THREE from 'three/webgpu';
import { detacher, reposDe } from '../src/tenues.js';

export function createOriginalActorRenderer(scene) {
  const lookTemplates = new Map(); // nom -> { nV, repos, nrm, uv, osV, poidsV, idx, mat }
  const pools = new Map();         // nom -> array of { mesh, posAttr, nrmAttr, used }

  // Called whenever src/acteurs.js mounts a look (heros, dada, police, army, civil0..7, jet, jetfeu, etc.)
  function registerLook(nom, brutD) {
    if (!brutD || lookTemplates.has(nom)) return;
    const D = detacher(brutD);
    const repos = D.repos || reposDe(D);
    const nV = D.nV;

    // Expand normalized UVs (uint16 / 65535), normals (int8 / 127), weights (uint8 / 255) once
    const uv = new Float32Array(nV * 2);
    for (let i = 0; i < nV * 2; i++) uv[i] = D.uv[i] / 65535;
    const nrm = new Float32Array(nV * 3);
    for (let i = 0; i < nV * 3; i++) nrm[i] = D.nrm[i] / 127;
    const osV = new Uint8Array(D.osV.subarray(0, nV * 4));
    const poidsV = new Float32Array(nV * 4);
    for (let i = 0; i < nV * 4; i++) poidsV[i] = D.poidsV[i] / 255;
    const idx = new Uint16Array(D.idx.subarray(0, D.nT * 3));
    const restPos = new Float32Array(repos.subarray(0, nV * 3));

    const tex = new THREE.CanvasTexture(D.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.anisotropy = 4;
    tex.needsUpdate = true;

    const mat = new THREE.MeshStandardNodeMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    lookTemplates.set(nom, { nV, restPos, nrm, uv, osV, poidsV, idx, mat });
  }

  function resetFrame() {
    for (const list of pools.values()) {
      for (const item of list) {
        item.used = false;
        item.mesh.visible = false;
      }
    }
  }

  function acquire(nom) {
    const tpl = lookTemplates.get(nom);
    if (!tpl) return null;
    let list = pools.get(nom);
    if (!list) pools.set(nom, list = []);
    for (const item of list) {
      if (!item.used) {
        item.used = true;
        item.mesh.visible = true;
        return { item, tpl };
      }
    }
    // Create a fresh pooled Mesh for this look
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(tpl.nV * 3);
    const nrmArr = new Float32Array(tpl.nV * 3);
    const posAttr = new THREE.BufferAttribute(posArr, 3);
    const nrmAttr = new THREE.BufferAttribute(nrmArr, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    nrmAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('normal', nrmAttr);
    geo.setAttribute('uv', new THREE.BufferAttribute(tpl.uv, 2));
    geo.setIndex(new THREE.BufferAttribute(tpl.idx, 1));

    const mesh = new THREE.Mesh(geo, tpl.mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);

    const item = { mesh, posAttr, nrmAttr, used: true };
    list.push(item);
    return { item, tpl };
  }

  // Exact 1-to-1 port of src/acteurs.js vertex skinning (lines 25-43)
  function drawActor(a) {
    if (!a || !a.os || !a.P) return;
    const got = acquire(a.look);
    if (!got) return;
    const { item, tpl } = got;
    const { nV, restPos, nrm, osV, poidsV } = tpl;
    const outP = item.posAttr.array;
    const outN = item.nrmAttr.array;
    const M = a.os;
    const h = a.h || 1.74;

    const penche = a.penche || 0;
    const cp = Math.cos(penche), sp = Math.sin(penche);

    const P = a.P;
    const ox = (P[0] + P[3]) * 0.5, oy = (P[1] + P[4]) * 0.5, oz = (P[2] + P[5]) * 0.5;
    const px = ox * cp + oy * sp, py = -ox * sp + oy * cp;
    const th = a.th || 0;
    const cth = Math.cos(th), sth = Math.sin(th);

    // World placement matching src/acteurs.js line 342
    item.mesh.position.set(
      a.x + cth * px + sth * oz,
      (a.y || 0) + (a.alt || 0) + py,
      a.z - sth * px + cth * oz
    );
    item.mesh.rotation.set(0, th, 0);

    // Skin all vertices with 16 bone matrices in local actor space (rotated by penche)
    for (let i = 0; i < nV; i++) {
      const i3 = i * 3, i4 = i * 4;
      const qx = restPos[i3] * h, qy = restPos[i3 + 1] * h, qz = restPos[i3 + 2] * h;
      const nx0 = nrm[i3], ny0 = nrm[i3 + 1], nz0 = nrm[i3 + 2];

      let r00 = 0, r01 = 0, r02 = 0, r03 = 0;
      let r10 = 0, r11 = 0, r12 = 0, r13 = 0;
      let r20 = 0, r21 = 0, r22 = 0, r23 = 0;

      for (let k = 0; k < 4; k++) {
        const w = poidsV[i4 + k];
        if (w <= 0) continue;
        const b = osV[i4 + k] * 12;
        r00 += w * M[b];     r01 += w * M[b + 1]; r02 += w * M[b + 2];  r03 += w * M[b + 3];
        r10 += w * M[b + 4]; r11 += w * M[b + 5]; r12 += w * M[b + 6];  r13 += w * M[b + 7];
        r20 += w * M[b + 8]; r21 += w * M[b + 9]; r22 += w * M[b + 10]; r23 += w * M[b + 11];
      }

      const sx = r00 * qx + r01 * qy + r02 * qz + r03;
      const sy = r10 * qx + r11 * qy + r12 * qz + r13;
      const sz = r20 * qx + r21 * qy + r22 * qz + r23;

      const snx = r00 * nx0 + r01 * ny0 + r02 * nz0;
      const sny = r10 * nx0 + r11 * ny0 + r12 * nz0;
      const snz = r20 * nx0 + r21 * ny0 + r22 * nz0;

      // Apply motorcycle lean (penche)
      outP[i3]     = sx * cp + sy * sp;
      outP[i3 + 1] = -sx * sp + sy * cp;
      outP[i3 + 2] = sz;

      outN[i3]     = snx * cp + sny * sp;
      outN[i3 + 1] = -snx * sp + sny * cp;
      outN[i3 + 2] = snz;
    }

    item.posAttr.needsUpdate = true;
    item.nrmAttr.needsUpdate = true;
  }

  return { registerLook, resetFrame, drawActor };
}
