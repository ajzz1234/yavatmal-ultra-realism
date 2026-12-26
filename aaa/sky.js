// Skies, sun and moon, haze, rain, lightning and stars. The five weathers of the game.
import { grab, THREE, U, TOUCH, RICH, asset, json, tex2D, pixels, sunTex, townFog, giA, giD, light } from './core.js';
import { Fn, vec2, vec3, vec4, float, texture, uniform, mix, smoothstep, clamp, max, min, abs, dot, pow, sin, fract, floor, normalize, step, atan, asin, positionWorldDirection, positionLocal, positionWorld, attribute, time, varying, length, exp, mx_noise_float, pmremTexture } from 'three/tsl';

// sky photograph, brightness of the picture, sun colour and power, ambient strength, haze (density, colour, glow), wetness, night, exposure
export const WEATHER = {
  'Morning':      { sky: 'clear',   bg: 0.42, deep: [0.3, 1.3], sun: [1.0, 0.92, 0.78], power: 6.0, env: 1.0, d: 0.00055, fog: [0.46, 0.60, 0.80], glow: [1.0, 0.92, 0.78], wet: 0, night: 0, exp: 0.9, shade: 'clear', gi: 'clear', beam: 0.4 },
  'Golden hour':  { sky: 'sunset',  bg: 1.25, deep: [0.42, 1.38], sun: [1.0, 0.79, 0.50], power: 9.0, env: 1.5, d: 0.00042, fog: [0.42, 0.47, 0.56], glow: [1.25, 0.93, 0.60], wet: 0, night: 0.07, exp: 1.0, shade: 'sunset', gi: 'sunset', beam: 1 },
  'Winter fog':   { sky: 'clear',   bg: 0.42, deep: [0.2, 0.8], sun: [1.0, 0.84, 0.64], power: 1.9, env: 0.92, d: 0.0125, fog: [0.60, 0.62, 0.64], glow: [0.92, 0.80, 0.64], wet: 0.10, night: 0, exp: 0.92, shade: 'clear', gi: 'clear', beam: 0.9 },
  'Night':        { sky: 'night',   bg: 0.055, sun: [0.55, 0.70, 1.0], power: 0.8, env: 0.17, d: 0.0024, fog: [0.030, 0.038, 0.066], glow: [0.045, 0.055, 0.09], wet: 0.12, night: 1, exp: 0.6, shade: 'night' , gi: 'dull', tint: [0.035, 0.045, 0.07], beam: 0.5 },
  'Monsoon rain': { sky: 'monsoon', bg: 0.21, sun: [0.85, 0.9, 1.0], power: 0.9, env: 0.36, d: 0.0040, fog: [0.40, 0.45, 0.50], glow: [0.44, 0.49, 0.53], wet: 1, rain: 1, night: 0.4, exp: 0.95, shade: 'night' , gi: 'dull', tint: [0.42, 0.46, 0.52], beam: 0 },
  'Thunderstorm': { sky: 'storm',   bg: 0.16, sun: [0.6, 0.72, 1.0], power: 0.5, env: 0.26, d: 0.0045, fog: [0.105, 0.125, 0.16], glow: [0.12, 0.14, 0.18], wet: 1, rain: 1.5, night: 0.85, exp: 0.8, shade: 'night', storm: true , gi: 'dull', tint: [0.085, 0.10, 0.13], beam: 0 },
};
export async function buildSky(scene, renderer) {
  const info = await json(asset('sky/skies.json')), blank = new THREE.DataTexture(new Uint8Array([90, 120, 160, 255]), 1, 1); blank.needsUpdate = true;
  const tA = texture(blank), uShift = uniform(0), uMax = uniform(1), uHor = uniform(new THREE.Color()), uSunDisc = uniform(1), uDeep = uniform(new THREE.Vector2(0, 1)), dir = normalize(positionWorldDirection), PI = Math.PI;
  scene.backgroundNode = Fn(() => {
    const u = atan(dir.z, dir.x).div(2 * PI).add(0.5).add(uShift), v = clamp(asin(clamp(dir.y, -1, 1)).div(PI / 2), 0.002, 0.998), raw = tA.sample(vec2(fract(u), float(1).sub(v))).level(0).rgb, sl = max(dot(raw, vec3(0.25, 0.6, 0.15)), 0.0005), s = max(mix(vec3(sl), raw, uDeep.y), 0).mul(pow(sl.div(0.42), uDeep.x)).mul(uMax), d = max(dot(dir, U.sunDir), 0);
    const disc = smoothstep(0.99982, 0.99992, d).mul(uSunDisc).mul(26).add(pow(d, 900).mul(uSunDisc).mul(2.2)).add(pow(d, 60).mul(uSunDisc).mul(0.16)), hz = exp(max(dir.y, 0).mul(-9));
    const g = floor(dir.mul(210)), h = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)), st = step(0.9972, h).mul(smoothstep(0.55, 0.2, length(fract(dir.mul(210)).sub(0.5)))).mul(smoothstep(0.6, 1, U.night)).mul(step(U.rain, 0.1)).mul(smoothstep(0.02, 0.3, dir.y)).mul(0.5);
    const haze = mix(U.fogColor, U.fogSun, pow(d, 6).mul(0.62)); const mist = float(1).sub(exp(U.fogD.div(U.fogH).mul(-2.4).div(max(dir.y, 0.03)))).mul(smoothstep(0.006, 0.011, U.fogD));      // standing in thick mist, the sky is seen through all of it: only overhead a little blue is left
    return vec4(mix(s, haze, max(hz.mul(0.42), mist).clamp(0, 1)).add(vec3(1, 0.95, 0.85).mul(U.sunColor).mul(disc).mul(float(1).sub(mist.mul(0.82)))).add(st).add(U.flash.mul(vec3(0.5, 0.55, 0.7))), 1);
  })();
  scene.fogNode = townFog();
  const sun = new THREE.DirectionalLight(0xffffff, 5); sun.castShadow = true; sun.shadow.mapSize.setScalar(RICH ? 2048 : 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { near: 1, far: 420 }); scene.add(sun, sun.target);
  const cache = {}, dirV = new THREE.Vector3(0.5, 0.5, -0.5); let envN = null, cur = null, bolt = 4, flash = 0, onBolt = () => {};
  async function load(w) {
    if (cache[w.sky]) return cache[w.sky]; const [GI, ga, gd, sp, bg, eb, sh] = await Promise.all([json(asset('world/gi.json')), tex2D(asset(`world/gi_${w.gi}_a.webp`)), tex2D(asset(`world/gi_${w.gi}_d.webp`)), pixels(asset(`world/sun_${w.shade}.webp`), light.n, light.n), tex2D(asset(`sky/${w.sky}.webp`), { srgb: true, cap: RICH ? 0 : 2048 }), grab(asset(`sky/${w.sky}.env`)), tex2D(asset(`world/sun_${w.shade}.webp`))]);
    bg.wrapS = THREE.RepeatWrapping; bg.generateMipmaps = false; bg.minFilter = THREE.LinearFilter; const I = info[w.sky], W = 256, H = 128, s = new Uint8Array(eb), f = new Uint16Array(W * H * 4), one = THREE.DataUtils.toHalfFloat(1), az = Math.atan2(I.light[2], I.light[0]) / (2 * PI) + 0.5, shift = I.sunU - az, off = Math.round(shift * W);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = (y * W + ((x + off) % W + W) % W) * 4, e = 2 ** (s[q + 3] - 128 - 8), o = ((H - 1 - y) * W + x) * 4; for (let k = 0; k < 3; k++) f[o + k] = THREE.DataUtils.toHalfFloat(s[q + k] * e); f[o + 3] = one; }
    const env = new THREE.DataTexture(f, W, H, THREE.RGBAFormat, THREE.HalfFloatType); env.mapping = THREE.EquirectangularReflectionMapping; env.minFilter = env.magFilter = THREE.LinearFilter; env.colorSpace = THREE.LinearSRGBColorSpace; env.needsUpdate = true; for (const t of [ga, gd]) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } const sun = new Float32Array(light.n ** 2); for (let i = 0; i < sun.length; i++) sun[i] = sp.data[i * 4] / 5; return (cache[w.sky] = { bg, env, sh, shift, I, ga, gd, gk: GI[w.gi].scale, sun });
  }
  async function set(name) {
    const w = WEATHER[name] || WEATHER['Golden hour'], c = await load(w); cur = w; tA.value = c.bg; uShift.value = c.shift; uMax.value = c.I.max * w.bg; sunTex.value = c.sh; giA.value = c.ga; giD.value = c.gd; U.gi.value.set(...(w.tint || [1, 1, 1])).multiplyScalar(c.gk); light.sun = c.sun; U.sunE.value.set(...w.sun).multiplyScalar(w.power); uDeep.value.set(...(w.deep || [0, 1])); U.haze.value = w.beam; U.sunC.value.set(1, 0.55 + w.sun[1] * 0.45, 0.3 + w.sun[2] * 0.7); dirV.set(...info[w.shade].light).normalize(); U.sunDir.value.copy(dirV); U.sunColor.value.setRGB(...w.sun).multiplyScalar(Math.min(1.6, w.power / 4)); sun.color.setRGB(...w.sun); sun.intensity = w.power; uSunDisc.value = w.storm || w.rain ? 0 : w.night === 1 ? 0.05 : 1;
    if (!envN) scene.environmentNode = envN = pmremTexture(c.env); else envN.value = c.env; scene.environment = c.env; scene.environmentIntensity = w.env; U.fogColor.value.setRGB(...w.fog); U.fogSun.value.setRGB(...w.glow); U.fogD.value = w.d; U.wet.value = w.wet; U.rain.value = w.rain || 0; U.night.value = w.night; light.exp = w.exp; light.esky = w.env * (c.I.Esky[0] + c.I.Esky[1] + c.I.Esky[2]) / 3; light.esun = w.power * Math.max(0.25, dirV.y) * 0.9; rain.visible = !!w.rain; rain.count = Math.round(N * Math.min(1, (w.rain || 0) * 0.67)); return w;
  }
  // rain: streaks falling in a box that travels with the camera
  const N = TOUCH ? 1400 : 5000, rg = new THREE.PlaneGeometry(0.009, 0.85), rm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), rain = new THREE.InstancedMesh(rg, rm, N), d = new THREE.Object3D(), ph = new Float32Array(N); for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = 2.6 + Math.sqrt(Math.random()) * 24; d.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); d.rotation.y = -a + PI / 2; d.updateMatrix(); rain.setMatrixAt(i, d.matrix); ph[i] = Math.random(); }
  rg.setAttribute('ph', new THREE.InstancedBufferAttribute(ph, 1)); const p0 = attribute('ph', 'float'); rm.positionNode = positionLocal.add(vec3(positionLocal.y.mul(0.09), fract(p0.sub(time.mul(p0.mul(0.25).add(0.85)))).mul(18).sub(8), 0)); rm.colorNode = vec3(0.62, 0.68, 0.76).mul(U.night.mul(-0.55).add(1)).add(U.flash); rm.opacityNode = float(0.3); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const F = new THREE.Vector3();
  return { sun, set, info, dir: dirV, rain, get current() { return cur; }, onBolt(f) { onBolt = f; },
    // the shadow map covers the ground in front of the camera; it moves in whole texels so that edges do not shimmer
    update(dt, camera, focus, R) {
      camera.getWorldDirection(F); const h = Math.hypot(F.x, F.z) || 1, cx = focus.x + F.x / h * R * 0.62, cz = focus.z + F.z / h * R * 0.62, sc = sun.shadow.camera; if (sc.right !== R) { sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.updateProjectionMatrix(); }
      const st = R * 2 / sun.shadow.mapSize.x * 8, x = Math.round(cx / st) * st, z = Math.round(cz / st) * st; sun.target.position.set(x, 0, z); sun.position.copy(sun.target.position).addScaledVector(dirV, 200); U.shC.value.set(x, 0, z); U.shR.value = R; rain.position.copy(camera.position);
      if (cur && cur.storm) { bolt -= dt; if (bolt < 0) { bolt = 4 + Math.random() * 8; flash = 1; onBolt(); } } flash = Math.max(0, flash - dt * (Math.random() < 0.3 ? -2 : 3.2)); if (flash > 1.4) flash = 1; U.flash.value = cur && cur.storm ? flash * flash * 0.8 : 0;
    } };
}
