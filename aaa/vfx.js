// Started as a copy of showcase/vfx.js; the two are separate files now, a change to one does not reach the other.
// Zero-Stutter AAA Volumetric TSL Fire, Explosion, Shockwave, Smoke, Muzzle Flash & Sparks VFX
// Uses ONLY TWO shared pre-compiled TSL shaders (1 fireMat + 1 smokeMat) driven by world-space
// FBM turbulence so Jetpack flames, burning cars, RPG trails, and chain explosions NEVER compile
// shaders at runtime and NEVER hang/freeze WebGPU!
import * as THREE from 'three/webgpu';
import { makeSharedFireMat, makeSharedSmokeMat, flashMat, tracerMat } from './vfx_mat.js';
import { scrapGeometry, carWheel } from './wrecks.js';
import {
  uv, vec2, vec3, vec4, float, time, length, smoothstep, mix, clamp, mx_noise_float, positionWorld
} from 'three/tsl';

function oldFireMat() {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const centered = uv().sub(vec2(0.5, 0.5)).mul(2.0);
  const r = length(centered);
  const wp = positionWorld;
  const t = time.mul(3.8);
  const p = vec3(centered.x.mul(2.4).add(wp.x.mul(0.7)), centered.y.mul(2.2).sub(t).add(wp.y.mul(0.5)), wp.z.mul(0.7));
  const fbm = mx_noise_float(p).add(mx_noise_float(p.mul(2.2)).mul(0.45)).mul(0.5).add(0.5);

  const heat = clamp(float(1.0).sub(r.add(fbm.sub(0.5).mul(0.72))).mul(1.6), 0.0, 1.35);
  // (additive and stacked many deep: kept well below the old 4–6× so a burning car reads as orange flame, not a white blob)
  const cRed = vec3(0.55, 0.06, 0.006);
  const cOrg = vec3(1.15, 0.32, 0.03);
  const cYel = vec3(1.8, 1.05, 0.26);
  const cHot = vec3(2.3, 1.75, 1.05);
  const col = mix(mix(mix(cRed, cOrg, smoothstep(0.15, 0.52, heat)), cYel, smoothstep(0.48, 0.88, heat)), cHot, smoothstep(0.84, 1.22, heat));
  const alpha = smoothstep(0.14, 0.54, heat).mul(smoothstep(1.0, 0.35, r)).mul(0.62);
  mat.colorNode = vec4(col, clamp(alpha, 0.0, 1.0));
  return mat;
}

function oldSmokeMat() {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const centered = uv().sub(vec2(0.5, 0.5)).mul(2.0);
  const r = length(centered);
  const wp = positionWorld;
  const t = time.mul(1.1);
  const p = vec3(centered.x.mul(1.8).add(wp.x.mul(0.3)), centered.y.mul(1.8).sub(t).add(wp.y.mul(0.2)), wp.z.mul(0.3));
  const fbm = mx_noise_float(p).mul(0.5).add(0.5);
  const density = smoothstep(0.95, 0.18, r.add(fbm.sub(0.5).mul(0.52)));
  const shade = mix(vec3(0.08, 0.08, 0.09), vec3(0.22, 0.19, 0.18), clamp(fbm, 0.0, 1.0));
  mat.colorNode = vec4(shade, clamp(density.mul(0.52), 0.0, 0.65));
  return mat;
}

export function createVfxSystem(scene, camera) {
  const group = new THREE.Group();
  scene.add(group);

  const blastLight = new THREE.PointLight(0xff7718, 0, 58, 1.4);
  blastLight.position.set(0, -100, 0);
  scene.add(blastLight);
  let blastIntensity = 0;

  const muzzleLight = new THREE.PointLight(0xffbe48, 0, 22, 1.8);
  muzzleLight.position.set(0, -100, 0);
  scene.add(muzzleLight);
  let muzzleIntensity = 0;

  // Shared geometries & pre-compiled materials (ZERO runtime shader compilation!)
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const sparkGeo = new THREE.BoxGeometry(0.010, 0.010, 0.30);
  const ringGeo = new THREE.RingGeometry(0.75, 1.0, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const tracerGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 1, 6, 1, true);
  tracerGeo.rotateX(Math.PI / 2);
  const rocketGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.55, 8);
  rocketGeo.rotateX(Math.PI / 2);

  const sharedFireMat = makeSharedFireMat();
  const sharedSmokeMat = makeSharedSmokeMat();
  const sparkMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(5, 2.6, 0.8) });
  const ringMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffcc77, transparent: true, opacity: 0.02, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
  const tracerGoldMat = tracerMat([3.0, 1.7, 0.5]);
  const tracerGreenMat = tracerMat([0.6, 3.0, 0.8]);
  const rocketMat = new THREE.MeshBasicNodeMaterial({ color: 0xffe484 });

  // 3D Car Teardown Debris geometries & PBR materials (bent panels, bumpers, detached tires, glass shards)
  const panelGeo = scrapGeometry().scale(0.42, 0.028, 0.28);
  const bumperGeo = scrapGeometry().scale(0.62, 0.05, 0.07);
  const wheelGeo = carWheel();
  const glassGeo = scrapGeometry().scale(0.10, 0.006, 0.08);
  const metalDebrisMat = new THREE.MeshStandardNodeMaterial({ color: 0x2c3035, roughness: 0.42, metalness: 0.72 });
  const scorchedMat = new THREE.MeshStandardNodeMaterial({ color: 0x171616, roughness: 0.85, metalness: 0.35 });
  const rubberMat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.2 });
  const glassDebrisMat = new THREE.MeshPhysicalNodeMaterial({ color: 0xaad4ee, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.72 });

  const particles = [];
  const tracerPool = [];
  const rocketPool = [];

  function spawnDebris(x, y, z, bvx = 0, bvz = 0, count = 8, isBlast = false) {
    for (let i = 0; i < count; i++) {
      if (particles.length > 180) break;
      const r = Math.random();
      const geo = r < 0.05 && isBlast ? wheelGeo : r < 0.45 ? bumperGeo : r < 0.75 ? panelGeo : glassGeo;
      const mat = r < 0.05 && isBlast ? rubberMat : r < 0.75 ? (isBlast ? scorchedMat : metalDebrisMat) : glassDebrisMat;
      const mesh = new THREE.Mesh(geo, mat);
      const a = Math.random() * 6.283, sp = (isBlast ? 6 : 3) + Math.random() * (isBlast ? 12 : 7);
      mesh.position.set(x + (Math.random() - 0.5) * 0.9, Math.max(0.25, y + Math.random() * 0.6), z + (Math.random() - 0.5) * 0.9);
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      mesh.castShadow = r < 0.75; mesh.scale.setScalar(r < 0.05 ? 1 : 0.25 + Math.random() * 0.45);
      group.add(mesh);
      particles.push({
        kind: 'debris', mesh,
        vx: bvx * 0.45 + Math.cos(a) * sp,
        vy: (isBlast ? 5.5 : 2.8) + Math.random() * (isBlast ? 8.5 : 4.5),
        vz: bvz * 0.45 + Math.sin(a) * sp,
        rx: (Math.random() - 0.5) * 14, ry: (Math.random() - 0.5) * 14, rz: (Math.random() - 0.5) * 14,
        size: 1, life: 4.5 + Math.random() * 2.5, maxLife: 7.0
      });
    }
  }

  function spawnFire(x, y, z, vx, vy, vz, size, life) {
    if (particles.length > 140) return;
    const mesh = new THREE.Mesh(quadGeo, sharedFireMat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size); mesh.userData = { k: 0, s: Math.random() }; mesh.renderOrder = 7;
    group.add(mesh);
    particles.push({ kind: 'fire', mesh, vx, vy, vz, size, life, maxLife: life });
  }

  function spawnSmoke(x, y, z, vx, vy, vz, size, life) {
    if (particles.length > 140) return;
    const mesh = new THREE.Mesh(quadGeo, sharedSmokeMat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size); mesh.userData = { k: 0, s: Math.random() }; mesh.renderOrder = 7;
    group.add(mesh);
    particles.push({ kind: 'smoke', mesh, vx, vy, vz, size, life, maxLife: life });
  }

  function spawnSpark(x, y, z, vx, vy, vz, life = 0.45) {
    if (particles.length > 140) return;
    const mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    particles.push({ kind: 'spark', mesh, vx, vy, vz, size: 1, life, maxLife: life });
  }

  const fMat = flashMat(), fGeo = new THREE.PlaneGeometry(1, 1), flashes = Array.from({ length: 6 }, () => { const f = new THREE.Mesh(fGeo, fMat); f.visible = false; f.frustumCulled = false; f.renderOrder = 8; f.userData = { s: 0, t: 0 }; group.add(f); return f; }); let flashN = 0;
  function triggerMuzzleFlash(x, y, z, power = 1.0) {
    muzzleLight.position.set(x, y, z);
    muzzleIntensity = Math.max(muzzleIntensity, 65 * power);
    const f = flashes[flashN++ % flashes.length]; f.position.set(x, y, z); f.scale.setScalar(0.34 + 0.16 * power); f.userData.s = Math.random(); f.userData.t = 0.045; f.visible = true; f.quaternion.copy(camera.quaternion);
    if (Math.random() < 0.6) spawnSmoke(x, y, z, 0, 0.35, 0, 0.16, 0.5);
  }

  const _vA = new THREE.Vector3(), _vB = new THREE.Vector3(), _vM = new THREE.Vector3();
  let _tracerIdx = 0, _rocketIdx = 0;

  function beginProjectiles() {
    _tracerIdx = 0; _rocketIdx = 0;
    for (const t of tracerPool) t.visible = false;
    for (const r of rocketPool) r.visible = false;
  }

  function drawTracer(x0, y0, z0, x1, y1, z1, hex = 0xffd266, width = 1.0) {
    let mesh = tracerPool[_tracerIdx];
    if (!mesh) {
      mesh = new THREE.Mesh(tracerGeo, hex === 0x55ff77 ? tracerGreenMat : tracerGoldMat);
      mesh.frustumCulled = false;
      group.add(mesh);
      tracerPool.push(mesh);
    }
    _tracerIdx++;
    _vA.set(x0, y0, z0); _vB.set(x1, y1, z1);
    const len = _vA.distanceTo(_vB);
    if (len < 0.05) return;
    _vM.addVectors(_vA, _vB).multiplyScalar(0.5);
    mesh.visible = true;
    mesh.material = hex === 0x55ff77 ? tracerGreenMat : tracerGoldMat;
    mesh.position.copy(_vM);
    mesh.lookAt(_vB);
    mesh.scale.set(width, width, len);
  }

  function drawRocket(x, y, z, dx, dy, dz) {
    let mesh = rocketPool[_rocketIdx];
    if (!mesh) {
      mesh = new THREE.Mesh(rocketGeo, rocketMat);
      mesh.frustumCulled = false;
      group.add(mesh);
      rocketPool.push(mesh);
    }
    _rocketIdx++;
    mesh.visible = true;
    mesh.position.set(x, y, z);
    mesh.lookAt(x + dx, y + dy, z + dz);
    spawnFire(x - dx * 0.3, y - dy * 0.3, z - dz * 0.3, 0, 0.5, 0, 0.85, 0.16);
    spawnSmoke(x - dx * 0.5, y - dy * 0.5, z - dz * 0.5, (Math.random() - 0.5) * 0.6, 0.8, (Math.random() - 0.5) * 0.6, 0.9, 0.65);
  }

  function spawnExplosion(x, y, z, power = 1.2) {
    blastLight.position.set(x, y + 2.5, z);
    blastIntensity = Math.max(blastIntensity, 140 * power);

    const rMesh = new THREE.Mesh(ringGeo, ringMat);
    rMesh.position.set(x, Math.max(0.15, y), z);
    rMesh.scale.setScalar(0.5);
    group.add(rMesh);
    particles.push({ kind: 'ring', mesh: rMesh, vx: 0, vy: 0, vz: 0, size: 12 * power, life: 0.40, maxLife: 0.40 });

    for (let i = 0; i < 7; i++) {
      const a = Math.random() * 6.283, sp = (0.8 + Math.random() * 2.8) * power;
      spawnFire(
        x + Math.cos(a) * 0.5, y + 0.6 + Math.random() * 0.8, z + Math.sin(a) * 0.5,
        Math.cos(a) * sp, 2.2 + Math.random() * 4.2 * power, Math.sin(a) * sp,
        (2.4 + Math.random() * 1.8) * power, 0.55 + Math.random() * 0.4
      );
    }
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * 6.283, sp = (0.5 + Math.random() * 2.2) * power;
      spawnSmoke(
        x + Math.cos(a) * 0.7, y + 1.0 + Math.random() * 1.0, z + Math.sin(a) * 0.7,
        Math.cos(a) * sp, 2.6 + Math.random() * 3.8 * power, Math.sin(a) * sp,
        (2.8 + Math.random() * 2.0) * power, 2.0 + Math.random() * 1.2
      );
    }
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * 6.283, sp = (6 + Math.random() * 14) * power;
      spawnSpark(x, y + 0.7, z, Math.cos(a) * sp, 4 + Math.random() * 9 * power, Math.sin(a) * sp, 0.45 + Math.random() * 0.45);
    }
    // Flying torn-off car parts (wheels, bumpers, scorched panels, shattered glass!)
    spawnDebris(x, y + 0.6, z, 0, 0, Math.min(14, Math.round(9 * power)), true);
  }

  function step(dt) {
    for (const f of flashes) if (f.visible) { f.userData.t -= dt; f.quaternion.copy(camera.quaternion); if (f.userData.t < 0) f.visible = false; }
    if (blastIntensity > 0.2) {
      blastIntensity *= Math.exp(-dt * 4.8);
      blastLight.intensity = blastIntensity * (0.85 + Math.random() * 0.3);
    } else {
      blastLight.intensity = 0;
    }
    if (muzzleIntensity > 0.2) {
      muzzleIntensity *= Math.exp(-dt * 26.0);
      muzzleLight.intensity = muzzleIntensity;
    } else {
      muzzleLight.intensity = 0;
    }

    const camQ = camera.quaternion;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        group.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      const k = 1 - p.life / p.maxLife;
      if (p.kind === 'fire' || p.kind === 'smoke') {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vx *= Math.exp(-dt * 1.8);
        p.vz *= Math.exp(-dt * 1.8);
        p.mesh.quaternion.copy(camQ); p.mesh.userData.k = k;
        // Smooth grow-then-shrink envelope so particles fade cleanly with zero material cloning!
        const env = p.kind === 'fire' ? 0.55 + Math.sqrt(k) * 0.85 : 0.7 + k * 1.5;
        p.mesh.scale.setScalar(Math.max(0.01, p.size * env));
      } else if (p.kind === 'spark') {
        p.vy -= 16 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        if (p.mesh.position.y < 0.05) { p.mesh.position.y = 0.05; p.vy *= -0.45; p.vx *= 0.7; p.vz *= 0.7; }
        p.mesh.lookAt(p.mesh.position.x + p.vx, p.mesh.position.y + p.vy, p.mesh.position.z + p.vz);
      } else if (p.kind === 'debris') {
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        if (p.mesh.position.y < 0.14) {
          p.mesh.position.y = 0.14;
          p.vy = -p.vy * 0.36;
          p.vx *= 0.68; p.vz *= 0.68;
          p.rx *= 0.65; p.ry *= 0.65; p.rz *= 0.65;
        }
        p.mesh.rotation.x += p.rx * dt;
        p.mesh.rotation.y += p.ry * dt;
        p.mesh.rotation.z += p.rz * dt;
      } else if (p.kind === 'ring') {
        p.mesh.scale.setScalar(0.5 + k * p.size);
      }
    }
  }

  return { spawnFire, spawnSmoke, spawnSpark, spawnDebris, spawnExplosion, triggerMuzzleFlash, beginProjectiles, drawTracer, drawRocket, step };
}
