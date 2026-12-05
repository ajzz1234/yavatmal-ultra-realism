// AAA Volumetric TSL Fire, Explosion, Shockwave, Smoke & Sparks VFX for Yavatmal WebGPU Engine
// Uses procedural FBM turbulence + physical blackbody fire color ramp on soft camera-facing billboards
// (zero cartoonish solid spheres!) + flickering dynamic PointLight + glowing HDR spark streaks.
import * as THREE from 'three/webgpu';
import {
  uv, vec2, vec3, vec4, float, time, length, smoothstep, mix, clamp, pow, mx_noise_float, uniform
} from 'three/tsl';

function makeFireBillboardMat(seed = 0, uLife = uniform(0.5)) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const centered = uv().sub(vec2(0.5, 0.5)).mul(2.0);
  const r = length(centered);
  // Upward-rising turbulent FBM distortion
  const t = time.mul(3.4).add(float(seed));
  const p = vec3(centered.x.mul(2.4), centered.y.mul(2.2).sub(t), float(seed * 0.37));
  const n1 = mx_noise_float(p);
  const n2 = mx_noise_float(p.mul(2.3).add(vec3(3.1, -t.mul(0.8), 1.7))).mul(0.5);
  const fbm = n1.add(n2).mul(0.5).add(0.5); // 0..1

  // Organic flame mask: hotter at bottom-center, wispy tongues at top
  const shape = float(1.0).sub(r.add(fbm.sub(0.5).mul(0.75)));
  const heat = clamp(shape.mul(1.65).mul(float(1.0).sub(uLife.mul(0.55))), 0.0, 1.4);

  // Physical Blackbody temperature ramp: dark red -> fiery orange -> blinding HDR yellow-white core
  const cRed = vec3(1.1, 0.12, 0.01);
  const cOrg = vec3(2.4, 0.65, 0.06);
  const cYel = vec3(4.2, 2.8, 0.75);
  const cHot = vec3(6.0, 5.2, 3.6);
  const col1 = mix(cRed, cOrg, smoothstep(0.15, 0.55, heat));
  const col2 = mix(col1, cYel, smoothstep(0.5, 0.9, heat));
  const col3 = mix(col2, cHot, smoothstep(0.85, 1.25, heat));

  const alpha = smoothstep(0.12, 0.55, heat).mul(smoothstep(1.0, 0.35, r)).mul(float(1.0).sub(uLife));
  mat.colorNode = vec4(col3, clamp(alpha, 0.0, 1.0));
  return mat;
}

function makeSmokeBillboardMat(seed = 0, uLife = uniform(0.5)) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const centered = uv().sub(vec2(0.5, 0.5)).mul(2.0);
  const r = length(centered);
  const t = time.mul(1.1).add(float(seed));
  const p = vec3(centered.x.mul(1.8), centered.y.mul(1.8).sub(t), float(seed * 0.23));
  const fbm = mx_noise_float(p).add(mx_noise_float(p.mul(2.2)).mul(0.45)).mul(0.5).add(0.5);

  const density = smoothstep(0.95, 0.15, r.add(fbm.sub(0.5).mul(0.55)));
  // Subtle warm under-glow when fresh, cooling to thick dark diesel smoke
  const lit = mix(vec3(0.32, 0.14, 0.06), vec3(0.08, 0.08, 0.09), smoothstep(0.0, 0.35, uLife));
  const shade = mix(lit.mul(0.55), lit.mul(1.35), clamp(centered.y.mul(0.5).add(0.5).mul(fbm), 0.0, 1.0));
  const alpha = density.mul(float(1.0).sub(pow(uLife, 1.4))).mul(0.68);
  mat.colorNode = vec4(shade, clamp(alpha, 0.0, 0.78));
  return mat;
}

export function createVfxSystem(scene, camera) {
  const group = new THREE.Group();
  scene.add(group);

  const blastLight = new THREE.PointLight(0xff7718, 0, 58, 1.4);
  blastLight.position.set(0, -100, 0);
  scene.add(blastLight);
  let blastIntensity = 0;

  // Dedicated blinding gun muzzle-flash PointLight + tracer beam pool
  const muzzleLight = new THREE.PointLight(0xffbe48, 0, 22, 1.8);
  muzzleLight.position.set(0, -100, 0);
  scene.add(muzzleLight);
  let muzzleIntensity = 0;

  const tracerGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 5);
  tracerGeo.rotateX(Math.PI / 2);
  const tracerPool = [];
  const rocketGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.55, 8);
  rocketGeo.rotateX(Math.PI / 2);
  const rocketMat = new THREE.MeshBasicNodeMaterial({ color: 0xffe484 });
  const rocketPool = [];

  function resetFrameProjectiles() {
    for (const t of tracerPool) t.mesh.visible = false;
    for (const r of rocketPool) r.visible = false;
  }

  function triggerMuzzleFlash(x, y, z, power = 1.0) {
    muzzleLight.position.set(x, y, z);
    muzzleIntensity = Math.max(muzzleIntensity, 65 * power);
    spawnFire(x, y, z, 0, 0.3, 0, 0.72 * power, 0.09);
  }

  const _vA = new THREE.Vector3(), _vB = new THREE.Vector3(), _vM = new THREE.Vector3();
  let _tracerIdx = 0, _rocketIdx = 0;

  function beginProjectiles() {
    _tracerIdx = 0; _rocketIdx = 0;
    resetFrameProjectiles();
  }

  function drawTracer(x0, y0, z0, x1, y1, z1, hex = 0xffd266, width = 1.0) {
    let slot = tracerPool[_tracerIdx];
    if (!slot) {
      const mat = new THREE.MeshBasicNodeMaterial({ color: hex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      const mesh = new THREE.Mesh(tracerGeo, mat);
      mesh.frustumCulled = false;
      group.add(mesh);
      slot = { mesh, mat };
      tracerPool.push(slot);
    }
    _tracerIdx++;
    _vA.set(x0, y0, z0); _vB.set(x1, y1, z1);
    const len = _vA.distanceTo(_vB);
    if (len < 0.05) return;
    _vM.addVectors(_vA, _vB).multiplyScalar(0.5);
    slot.mesh.visible = true;
    slot.mesh.position.copy(_vM);
    slot.mesh.lookAt(_vB);
    slot.mesh.scale.set(width, width, len);
    slot.mat.color.setHex(hex);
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
    spawnSmoke(x - dx * 0.5, y - dy * 0.5, z - dz * 0.5, (Math.random() - 0.5) * 0.6, 0.8, (Math.random() - 0.5) * 0.6, 0.9, 0.7);
  }

  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.55);
  const ringGeo = new THREE.RingGeometry(0.75, 1.0, 28);
  ringGeo.rotateX(-Math.PI / 2);

  const sparkMat = new THREE.MeshBasicNodeMaterial({ color: 0xffdd77 });
  const ringMatBase = new THREE.MeshBasicNodeMaterial({
    color: 0xffcc77, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });

  // Pre-build a small pool of reusable FBM fire/smoke shader variants (fast GPU compilation!)
  const particles = [];

  function spawnFire(x, y, z, vx, vy, vz, size, life) {
    if (particles.length > 180) return;
    const uLife = uniform(0.0);
    const mat = makeFireBillboardMat(Math.random() * 50, uLife);
    const mesh = new THREE.Mesh(quadGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    group.add(mesh);
    particles.push({ kind: 'fire', mesh, mat, uLife, vx, vy, vz, size, life, maxLife: life, rot: Math.random() * 6.28 });
  }

  function spawnSmoke(x, y, z, vx, vy, vz, size, life) {
    if (particles.length > 180) return;
    const uLife = uniform(0.0);
    const mat = makeSmokeBillboardMat(Math.random() * 50, uLife);
    const mesh = new THREE.Mesh(quadGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    group.add(mesh);
    particles.push({ kind: 'smoke', mesh, mat, uLife, vx, vy, vz, size, life, maxLife: life, rot: Math.random() * 6.28 });
  }

  function spawnSpark(x, y, z, vx, vy, vz, life = 0.45) {
    if (particles.length > 180) return;
    const mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    particles.push({ kind: 'spark', mesh, mat: null, uLife: null, vx, vy, vz, size: 1, life, maxLife: life });
  }

  function spawnExplosion(x, y, z, power = 1.2) {
    blastLight.position.set(x, y + 2.5, z);
    blastIntensity = Math.max(blastIntensity, 140 * power);

    // Ground shockwave ring
    const rMat = ringMatBase.clone();
    const rMesh = new THREE.Mesh(ringGeo, rMat);
    rMesh.position.set(x, Math.max(0.15, y), z);
    rMesh.scale.setScalar(0.5);
    group.add(rMesh);
    particles.push({ kind: 'ring', mesh: rMesh, mat: rMat, uLife: null, vx: 0, vy: 0, vz: 0, size: 12 * power, life: 0.42, maxLife: 0.42 });

    // Volumetric roaring fireball core + tongues
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * 6.283, sp = (0.8 + Math.random() * 2.8) * power;
      spawnFire(
        x + Math.cos(a) * 0.5, y + 0.6 + Math.random() * 0.8, z + Math.sin(a) * 0.5,
        Math.cos(a) * sp, 2.2 + Math.random() * 4.2 * power, Math.sin(a) * sp,
        (2.4 + Math.random() * 1.8) * power, 0.55 + Math.random() * 0.45
      );
    }
    // Thick billowing mushroom smoke plume
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * 6.283, sp = (0.5 + Math.random() * 2.2) * power;
      spawnSmoke(
        x + Math.cos(a) * 0.7, y + 1.0 + Math.random() * 1.0, z + Math.sin(a) * 0.7,
        Math.cos(a) * sp, 2.6 + Math.random() * 3.8 * power, Math.sin(a) * sp,
        (2.8 + Math.random() * 2.2) * power, 2.2 + Math.random() * 1.4
      );
    }
    // High-velocity shower of HDR sparks
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * 6.283, sp = (6 + Math.random() * 14) * power;
      spawnSpark(x, y + 0.7, z, Math.cos(a) * sp, 4 + Math.random() * 9 * power, Math.sin(a) * sp, 0.5 + Math.random() * 0.5);
    }
  }

  function step(dt) {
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
        if (p.mat) p.mat.dispose();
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
        p.mesh.quaternion.copy(camQ);
        p.mesh.scale.setScalar(p.size * (p.kind === 'smoke' ? 1 + k * 2.2 : 0.8 + k * 1.45));
        p.uLife.value = k;
      } else if (p.kind === 'spark') {
        p.vy -= 16 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        if (p.mesh.position.y < 0.05) { p.mesh.position.y = 0.05; p.vy *= -0.45; p.vx *= 0.7; p.vz *= 0.7; }
        p.mesh.lookAt(p.mesh.position.x + p.vx, p.mesh.position.y + p.vy, p.mesh.position.z + p.vz);
      } else if (p.kind === 'ring') {
        p.mesh.scale.setScalar(0.5 + k * p.size);
        p.mat.opacity = (1 - k) * 0.75;
      }
    }
  }

  return { spawnFire, spawnSmoke, spawnSpark, spawnExplosion, triggerMuzzleFlash, beginProjectiles, drawTracer, drawRocket, step };
}
