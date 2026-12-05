// YAVATMAL : 5-star Escalation Forces — Armed Police/Army units, Hostile Attack Helicopter,
// and Drivable Army Main Battle Tank (pull/drop the Army driver out & command the tank!).
import { Program } from './glx.js';
import { HEAD, COMMON } from './sh_common.js';
import { Builder } from './ville.js';

const lin = (h) => [0, 2, 4].map((i) => Math.pow(parseInt(h.slice(i + 1, i + 3), 16) / 255, 2.2));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ecartAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const vers = (a, b, k) => a + ecartAngle(b - a) * k;

const VS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec3 aCol;
layout(location=3) in vec2 aUV;
layout(location=4) in vec4 aInfo;
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec3 vPos; out vec3 vN; out vec3 vCol; flat out float vM;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vPos = w.xyz; vN = mat3(uModel) * aNrm; vCol = aCol; vM = aInfo.x;
  gl_Position = uViewProj * w;
}
`;
const FS = HEAD + COMMON + `
in vec3 vPos; in vec3 vN; in vec3 vCol; flat in float vM;
out vec4 o;
void main(){
  vec3 toF = vPos - uCam; float dist = length(toF); vec3 I = toF / dist;
  vec3 N = normalize(vN); if (dot(N, I) > 0.0) N = -N;
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = vCol * (SUN_E * ndl + ambient(N) * 1.15);
  if (vM > 0.5 && vM < 1.5) {
    vec3 H = normalize(uSunDir - I);
    col += SUN_E * pow(max(dot(N, H), 0.0), 64.0) * 0.7;
  } else if (vM > 1.5) {
    col = vCol * 2.4;
  }
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

const GLOW_VS = HEAD + `
layout(location=0) in vec3 aPos;
uniform mat4 uViewProj;
uniform mat4 uModel;
void main(){ gl_Position = uViewProj * (uModel * vec4(aPos, 1.0)); }
`;
const GLOW_FS = HEAD + `
uniform vec3 uColor;
uniform float uAlpha;
out vec4 o;
void main(){ o = vec4(uColor * uAlpha, uAlpha); }
`;

function buildGeo(fn) {
  const B = new Builder();
  B.sansDalle = true;
  fn(B, B.frame(0, 0, 0));
  const v = [], i = [];
  for (const c of B.chunks.values()) {
    const base = v.length / 15;
    for (const x of c.v) v.push(x);
    for (const k of c.i) i.push(base + k);
  }
  return { v: new Float32Array(v), i: new Uint16Array(i) };
}

function meshTankHull() {
  return buildGeo((B, F) => {
    const s = { noSolid: true, bottom: true };
    const armor = lin('#4d5e37'), darkArmor = lin('#364326'), steel = lin('#21261f'), track = lin('#171915');
    const wheel = lin('#2f3529'), saffron = lin('#ff8c1a'), white = lin('#f2f2f2'), green = lin('#138808'), light = lin('#fff2bf'), tail = lin('#ff2418');
    // Main armored lower tub & upper hull Deck (flush y0..y1)
    F.box(0, 0.24, 0.0, 2.30, 0.62, 5.10, darkArmor, 1, s);     // lower armored hull (y: 0.24..0.86)
    F.box(0, 0.78, -0.06, 2.52, 0.34, 4.95, armor, 1, s);        // upper sponsons & deck (y: 0.78..1.12)
    F.box(0, 0.56, 2.48, 2.34, 0.42, 0.72, armor, 1, s);         // heavy front glacis armor (y: 0.56..0.98)
    // Engine deck louver & rear twin exhausts
    F.box(0, 1.12, -1.68, 2.02, 0.10, 1.38, steel, 1, s);
    F.box(-0.78, 0.96, -2.56, 0.34, 0.18, 0.18, steel, 1, s);
    F.box(0.78, 0.96, -2.56, 0.34, 0.18, 0.18, steel, 1, s);
    // Left & Right full armored track assemblies + skirts + roadwheels
    for (const side of [-1, 1]) {
      F.box(side * 1.38, 0.02, 0.0, 0.58, 0.76, 5.24, track, 0, s);      // solid tracks touching ground (y: 0.02..0.78)
      F.box(side * 1.42, 0.66, 0.0, 0.64, 0.32, 5.36, darkArmor, 1, s);  // side armored skirts (y: 0.66..0.98)
      for (let w = -2.1; w <= 2.15; w += 0.85) {
        F.box(side * 1.66, 0.08, w, 0.10, 0.46, 0.46, wheel, 1, s);
      }
      // Clear Indian Army tricolor insignia on each skirt
      F.box(side * 1.75, 0.84, 0.4, 0.04, 0.07, 0.52, saffron, 1, s);
      F.box(side * 1.75, 0.77, 0.4, 0.04, 0.07, 0.52, white, 1, s);
      F.box(side * 1.75, 0.70, 0.4, 0.04, 0.07, 0.52, green, 1, s);
    }
    // Front headlamps & rear tail lamps
    F.box(-0.88, 0.74, 2.86, 0.24, 0.14, 0.08, light, 2, s);
    F.box(0.88, 0.74, 2.86, 0.24, 0.14, 0.08, light, 2, s);
    F.box(-0.88, 0.84, -2.56, 0.26, 0.14, 0.08, tail, 2, s);
    F.box(0.88, 0.84, -2.56, 0.26, 0.14, 0.08, tail, 2, s);
  });
}

function meshTankTurret() {
  return buildGeo((B, F) => {
    const s = { noSolid: true, bottom: true };
    const armor = lin('#54673d'), darkArmor = lin('#3a482a'), steel = lin('#21251f');
    // Turret base collar sits flush inside hull deck (y: 1.06..1.26) & solid armored turret (y: 1.22..1.78)
    F.box(0, 1.06, 0.10, 1.98, 0.22, 2.18, steel, 1, s);
    F.box(0, 1.22, 0.04, 2.26, 0.54, 2.68, armor, 1, s);
    F.box(0, 1.28, 1.38, 1.78, 0.42, 0.62, darkArmor, 1, s);  // heavy gun mantlet
    F.box(0, 1.32, -1.36, 1.92, 0.40, 0.66, darkArmor, 1, s); // rear turret bustle
    // Commander cupola + roof coaxial MG mount
    F.box(-0.56, 1.74, -0.18, 0.64, 0.22, 0.64, darkArmor, 1, s);
    F.box(0.56, 1.74, 0.12, 0.18, 0.22, 0.96, steel, 1, s);
  });
}

function meshTankBarrel() {
  return buildGeo((B) => {
    const armor = lin('#54673d'), darkArmor = lin('#3a482a'), bore = lin('#111310');
    // Local origin at turret trunnion pivot (0, 1.50, 1.35) so cannon can elevate smoothly up/down!
    B.tube([0, 0, 0.0], [0, 0, 3.95], 0.13, 0.105, darkArmor, 1, 12, true, true);
    B.tube([0, 0, 1.25], [0, 0, 2.05], 0.17, 0.17, armor, 1, 12, true, true);
    B.tube([0, 0, 3.85], [0, 0, 4.12], 0.135, 0.135, bore, 1, 12, true, true);
  });
}

function meshTankDriver() {
  return buildGeo((B, F) => {
    const s = { noSolid: true, bottom: true };
    const helmet = lin('#2e3722'), skin = lin('#9c6848'), olive = lin('#4a5a32'), visor = lin('#15181c');
    F.box(-0.56, 1.92, -0.18, 0.40, 0.26, 0.32, olive, 0, s);
    F.box(-0.56, 2.16, -0.16, 0.24, 0.22, 0.24, skin, 0, s);
    F.box(-0.56, 2.34, -0.16, 0.28, 0.16, 0.28, helmet, 1, s);
    F.box(-0.56, 2.24, -0.04, 0.20, 0.07, 0.06, visor, 1, s);
  });
}

function meshSphere() {
  return buildGeo((B, F) => {
    const w = lin('#ffffff'), s = { noSolid: true };
    B.tube([0, -0.7, 0], [0, 0.7, 0], 0.85, 0.85, w, 2, 8, true, true);
    F.box(0, 0, 0, 1.1, 1.1, 1.1, w, 2, s);
  });
}
function meshCyl() {
  return buildGeo((B) => { B.tube([0, 0, 0], [0, 0, 1], 1, 1, lin('#ffffff'), 2, 8, true, true); });
}

function matSRT(x, y, z, yaw, pitch, sx, sy, sz, out) {
  const cy = Math.cos(yaw), sy2 = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  out[0] = cy * sx; out[1] = 0; out[2] = -sy2 * sx; out[3] = 0;
  out[4] = sy2 * sp * sy; out[5] = cp * sy; out[6] = cy * sp * sy; out[7] = 0;
  out[8] = sy2 * cp * sz; out[9] = -sp * sz; out[10] = cy * cp * sz; out[11] = 0;
  out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
}

export class Forces {
  constructor(gl) {
    this.gl = gl;
    this.prog = new Program(gl, VS, FS, 'forces');
    this.glow = new Program(gl, GLOW_VS, GLOW_FS, 'forces_glow');
    const mount = (g) => {
      const va = gl.createVertexArray();
      gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW);
      let o = 0;
      for (const [loc, sz] of [[0, 3], [1, 3], [2, 3], [3, 2], [4, 4]]) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 60, o);
        o += sz * 4;
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { va, n: g.i.length };
    };
    this.meshes = {
      hull: mount(meshTankHull()),
      turret: mount(meshTankTurret()),
      barrel: mount(meshTankBarrel()),
      driver: mount(meshTankDriver()),
      sphere: mount(meshSphere()),
      cyl: mount(meshCyl()),
    };
    this.m = new Float32Array(16);
    this.reset();
  }

  reset() {
    this.tank = null;       // { x, z, th, turretYaw, v, hy, hvy, hp, hasDriver, stolen, fireCd, mgCd, smokeT, aiT }
    this.heli = null;       // hostile 5-star helicopter: { x, y, z, th, ang, rot, om, tang, roul, pv, burst, cool, departing }
    this.shells = [];       // fired 120mm tank cannon shells
    this.tracers = [];      // bullet tracer lines (enemy chopper + police/army gunshots + tank MG)
    this.tankRespawn = 0;
    this.heliRespawn = 0;
    this._t5Msg = 0;
  }

  step(dt, roam, e) {
    const j = roam.j;
    const stars = Math.ceil(roam.recherche - 0.001);
    const wanted5 = stars >= 5 && !roam.message;
    this.tankRespawn = Math.max(0, this.tankRespawn - dt);
    this.heliRespawn = Math.max(0, this.heliRespawn - dt);

    if (wanted5 && this._t5Msg <= 0) {
      this._t5Msg = 25;
      roam.dire(['5 STAR ALERT!! Army, Chopper aur Battle Tank bhej diya gaya hai!']);
    }
    this._t5Msg = Math.max(0, this._t5Msg - dt);

    // 1. 5-Star Hostile Attack Helicopter
    if (wanted5 && !this.heli && this.heliRespawn <= 0) this._spawnHeli(roam);
    if (this.heli) this._stepHeli(dt, roam, wanted5);

    // 2. 5-Star Army Main Battle Tank
    if (wanted5 && !this.tank && this.tankRespawn <= 0) this._spawnTank(roam);
    if (this.tank) this._stepTank(dt, roam, e, wanted5);

    // 3. Tank Shells & Gunfire Tracers
    this._stepShells(dt, roam);
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].t += dt;
      if (this.tracers[i].t >= this.tracers[i].dur) this.tracers.splice(i, 1);
    }

    // Repossess / despawn abandoned un-stolen distant tank when wanted drops
    if (this.tank && !this.tank.stolen && !wanted5 && roam.mode !== 'tank') {
      if (Math.hypot(this.tank.x - j.x, this.tank.z - j.z) > 95) {
        this.tank = null;
      }
    }
  }

  _spawnHeli(roam) {
    const j = roam.j, a = roam.cam ? roam.cam.yaw + (Math.random() - 0.5) * 0.8 : Math.random() * 6.2832;
    this.heli = {
      x: j.x + Math.sin(a) * 32,
      y: Math.max(17, (j.y || 0) + 17),
      z: j.z + Math.cos(a) * 32,
      th: a + Math.PI,
      ang: a,
      rot: 0,
      om: 1,
      tang: 0.14,
      roul: 0,
      tube: 0,
      pv: 140,
      burst: 0,
      cool: 1.0,
      shootT: 0,
      departing: false,
    };
  }

  _stepHeli(dt, roam, wanted5) {
    const h = this.heli, j = roam.j;
    h.rot += 38 * dt;
    if (!wanted5) h.departing = true;
    if (h.departing) {
      h.x += Math.sin(h.th) * 26 * dt;
      h.z += Math.cos(h.th) * 26 * dt;
      h.y += 9 * dt;
      h.tang = 0.25;
      if (Math.hypot(h.x - j.x, h.z - j.z) > 150 || h.y > 140) this.heli = null;
      return;
    }

    // Orbit in clear visible low-altitude air combat range (15..20m up, 22..30m out)
    h.ang += dt * 0.48;
    const rad = 24 + 5 * Math.sin(h.ang * 1.5);
    const tx = j.x + Math.sin(h.ang) * rad, tz = j.z + Math.cos(h.ang) * rad;
    const groundBelow = roam.obst.haut(tx, tz, 2.5, 180);
    const ty = clamp(Math.max((j.y || 0) + 14.5, groundBelow + 8.5), 14, 34);
    const dx = tx - h.x, dy = ty - h.y, dz = tz - h.z;
    h.x += dx * (1 - Math.exp(-dt * 1.9));
    h.y += dy * (1 - Math.exp(-dt * 1.8));
    h.z += dz * (1 - Math.exp(-dt * 1.9));
    const vx = j.x - h.x, vz = j.z - h.z, horiz = Math.hypot(vx, vz) || 1;
    h.th = vers(h.th, Math.atan2(vx, vz), 1 - Math.exp(-dt * 5.0));
    h.tang = clamp((horiz - 18) * 0.01, -0.08, 0.22);
    h.roul = 0.16;

    // Periodic minigun burst toward hero with bright visible aerial tracers
    h.cool -= dt;
    if (h.cool <= 0 && horiz < 80 && !roam.horsJeu() && !roam.message) {
      h.burst = 7;
      h.cool = 2.0 + Math.random() * 0.9;
      h.shootT = 0;
    }
    if (h.burst > 0) {
      h.shootT -= dt;
      if (h.shootT <= 0) {
        h.shootT = 0.10;
        h.burst--;
        h.tube += 0.9;
        const spread = (roam.mode === 'tank' ? 1.0 : 1.75);
        const ax = j.x + (Math.random() - 0.5) * spread * 2;
        const ay = (j.y || 0) + 0.9 + (Math.random() - 0.5) * 1.1;
        const az = j.z + (Math.random() - 0.5) * spread * 2;
        const mx = h.x + Math.sin(h.th) * 2.1, my = h.y - 0.85, mz = h.z + Math.cos(h.th) * 2.1;
        this.tracers.push({ x0: mx, y0: my, z0: mz, x1: ax, y1: ay, z1: az, t: 0, dur: 0.22, col: [1.0, 0.55, 0.12], w: 0.085 });
        if (roam.crash) {
          roam.crash.gNow = ay;
          roam.crash.etinc(mx, my, mz, (ax - mx) * 0.4, -2, (az - mz) * 0.4, 1);
          roam.crash.etinc(ax, ay + 0.08, az, (Math.random() - 0.5) * 4, 2.5, (Math.random() - 0.5) * 4, 1);
        }
        if (Math.hypot(ax - j.x, az - j.z) < (roam.mode === 'tank' ? 1.8 : 1.05)) {
          if (roam.mode === 'tank') {
            this.tank.hp = Math.max(0, this.tank.hp - 3);
            roam.j.pv = Math.max(5, roam.j.pv - 1);
          } else {
            roam.meBlesser(4.5, true, (j.x - h.x) / horiz, (j.z - h.z) / horiz);
          }
        }
      }
    }
  }

  _spawnTank(roam) {
    const j = roam.j;
    for (let k = 0; k < 18; k++) {
      const a = Math.random() * 6.2832, r = 44 + Math.random() * 20;
      const x = j.x + Math.sin(a) * r, z = j.z + Math.cos(a) * r;
      const q = roam.obst.pousser(x, z, 2.5);
      if (q.choc) continue;
      const th = Math.atan2(j.x - x, j.z - z);
      this.tank = {
        x, z, th, turretYaw: th, cannonPitch: 0.04, v: 0, hy: 0, hvy: 0, hp: 220,
        hasDriver: true, stolen: false, fireCd: 2.2, mgCd: 0, smokeT: 0, aiT: 0,
      };
      return;
    }
  }

  _destroyTank(roam) {
    const tk = this.tank;
    if (!tk) return;
    const tx = tk.x, tz = tk.z, wasPlayer = roam.mode === 'tank';
    if (wasPlayer) this.exitTank(roam, true);
    if (roam.gun) roam.gun.blast(tx, 1.4, tz, 14, 1.6, true);
    this.tank = null;
    this.tankRespawn = 14;
    if (!wasPlayer) { roam.gagner(1500); roam.dire(['Army Tank blast ho gaya! +₹1,500']); }
  }

  tankNear(j) {
    if (!this.tank) return false;
    return Math.hypot(this.tank.x - j.x, this.tank.z - j.z) < 4.9;
  }

  stealTank(roam) {
    const tk = this.tank, j = roam.j;
    if (!tk || !this.tankNear(j)) return false;
    if (tk.hasDriver) {
      // Pull & drop the Army tank driver onto the road!
      const rx = Math.cos(tk.th), rz = -Math.sin(tk.th);
      const q = roam.obst.pousser(tk.x + rx * 2.8, tk.z + rz * 2.8, 0.45);
      roam.pnj.push({
        type: 'army', x: q.x, z: q.z, th: tk.th + Math.PI * 0.5, y: 0, h: 1.72, pv: 130,
        etat: 'touche', t: 0, cool: 1.1, phase: 0, change: 2,
        look: 'army', tirage: Math.random(), anim: { mode: 'touche', t: 0 }, bras: 0, agace: 0, provoque: true,
      });
      tk.hasDriver = false;
      roam.crime(0.6);
      roam.fx('cri', { gain: 0.7, rate: 0.9 });
      roam.fx('chute', { gain: 0.65, dans: 0.2 });
      roam.dire(['Army tank driver ko bahar gira diya! Ab Tank tera, bhau!']);
    } else {
      roam.dire(['Indian Army Battle Tank ready! Click / J se Cannon chalao!']);
    }
    tk.stolen = true;
    tk.hp = Math.max(tk.hp, 500);
    tk.v = 0;
    roam.mode = 'tank';
    roam.cam.yaw = tk.th;
    roam.cam.pitch = 0.20;
    j.action = null;
    roam.fx('demarrage', { gain: 0.95, rate: 0.65 });
    roam.annoncer();
    return true;
  }

  exitTank(roam, jumpOut = false) {
    const tk = this.tank, j = roam.j;
    if (!tk || roam.mode !== 'tank') return;
    const rx = Math.cos(tk.th), rz = -Math.sin(tk.th);
    let q = roam.obst.pousser(tk.x + rx * 2.6, tk.z + rz * 2.6, 0.4);
    if (Math.hypot(q.x - tk.x, q.z - tk.z) < 1.7) q = roam.obst.pousser(tk.x - rx * 2.6, tk.z - rz * 2.6, 0.4);
    Object.assign(j, {
      x: q.x, z: q.z, th: tk.th, y: jumpOut ? 0.6 : 0, vy: jumpOut ? 3.5 : 0, v: 0,
      glisse: jumpOut ? [Math.sin(tk.th) * tk.v * 0.35 + rx * 2.2, Math.cos(tk.th) * tk.v * 0.35 + rz * 2.2] : null,
      invul: jumpOut ? 0.8 : 0,
    });
    if (!jumpOut) tk.v = 0;
    roam.mode = 'pied';
    roam.nosActive = false; roam.nosBtn = false; roam.freinBtn = false;
    roam.annoncer();
  }

  _aimAtHeli(roam, yaw, basePitch) {
    const tk = this.tank, h = this.heli;
    if (!tk || !h || h.departing) return null;
    const dx = h.x - tk.x, dz = h.z - tk.z, hd = Math.hypot(dx, dz);
    if (hd < 3 || hd > 95) return null;
    const ang = Math.atan2(dx, dz);
    if (Math.abs(ecartAngle(ang - yaw)) > 0.62 && roam.cam.pitch > 0.08) return null;
    const dy = (h.y - 0.3) - ((tk.hy || 0) + 1.50);
    const L = Math.hypot(dx, dy, dz) || 1;
    return { yaw: ang, pitch: Math.asin(clamp(dy / L, -0.2, 0.85)), dx: dx / L, dy: dy / L, dz: dz / L, h };
  }

  fireCannon(roam) {
    const tk = this.tank;
    if (!tk || roam.mode !== 'tank' || tk.fireCd > 0 || roam.message) return false;
    tk.fireCd = 0.95;
    let yaw = tk.turretYaw;
    let pitch = clamp(-roam.cam.pitch * 0.95 + 0.05, -0.15, 0.82);
    const lock = this._aimAtHeli(roam, yaw, pitch);
    if (lock) { yaw = lock.yaw; pitch = lock.pitch; tk.turretYaw = yaw; }
    tk.cannonPitch = pitch;
    const cp = Math.cos(pitch), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp;
    const bx = tk.x + Math.sin(yaw) * 1.35 + dx * 4.1, by = (tk.hy || 0) + 1.50 + dy * 4.1, bz = tk.z + Math.cos(yaw) * 1.35 + dz * 4.1;
    this.shells.push({ x: bx, y: by, z: bz, dx, dy, dz, spd: 120, t: 0, enemy: false, lockHeli: !!lock });
    if (roam.crash) {
      roam.crash.gNow = 0;
      for (let i = 0; i < 6; i++) roam.crash.etinc(bx, by, bz, dx * 18 + (Math.random() - 0.5) * 6, dy * 18 + Math.random() * 4, dz * 18 + (Math.random() - 0.5) * 6, 1);
      roam.crash.fum(2, 1, bx, by, bz, dx * 6, 1.8, dz * 6, 1.4, 0.55, 0.72, 0.68, 0.62, 0.6, 0.9);
    }
    roam.bosse = Math.min(1, (roam.bosse || 0) + 0.65);
    if (roam.sound && roam.sound.pret) roam.sound.play('explosion_1', { gain: 0.75, rate: 0.92, sortie: 'film' });
    roam.crime(0.8);
    return true;
  }

  fireMG(roam) {
    const tk = this.tank;
    if (!tk || roam.mode !== 'tank' || tk.mgCd > 0 || roam.message) return false;
    tk.mgCd = 0.13;
    let yaw = tk.turretYaw + (Math.random() - 0.5) * 0.03;
    let pitch = clamp(-roam.cam.pitch * 0.95 + 0.03, -0.18, 0.82);
    const lock = this._aimAtHeli(roam, tk.turretYaw, pitch);
    if (lock) { yaw = lock.yaw + (Math.random() - 0.5) * 0.02; pitch = lock.pitch + (Math.random() - 0.5) * 0.02; }
    const cp = Math.cos(pitch), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp;
    const ox = tk.x + Math.sin(yaw) * 1.8, oy = (tk.hy || 0) + 1.85, oz = tk.z + Math.cos(yaw) * 1.8;
    const hitPos = this._raycastHit(roam, ox, oy, oz, dx, dy, dz, 115, 48);
    this.tracers.push({ x0: ox, y0: oy, z0: oz, x1: hitPos[0], y1: hitPos[1], z1: hitPos[2], t: 0, dur: 0.14, col: [1.0, 0.78, 0.2], w: 0.05 });
    if (roam.sound && roam.sound.pret) roam.sound.play('choc_leger_1', { gain: 0.45, rate: 1.5, sortie: 'film' });
    return true;
  }

  _raycastHit(roam, ox, oy, oz, dx, dy, dz, maxD, dmg) {
    let bx = ox + dx * maxD, by = oy + dy * maxD, bz = oz + dz * maxD;
    for (let t = 2; t <= maxD; t += 2.5) {
      const px = ox + dx * t, py = oy + dy * t, pz = oz + dz * t;
      for (const c of roam.cibles()) {
        if (Math.hypot(px - c.x, pz - c.z) < 1.1 && py >= 0 && py <= 2.1) {
          if (c.passant) roam.world.projeter(c.passant.k, dx * 12, dz * 12, 4);
          else roam.blesser(c, dmg, dx, dz, 0.5);
          return [px, py, pz];
        }
      }
      if (this.heli && !this.heli.departing && Math.hypot(px - this.heli.x, pz - this.heli.z) < 4.5 && Math.abs(py - this.heli.y) < 3.5) {
        this._damageHeli(dmg * 0.7, roam);
        return [px, py, pz];
      }
      if (py <= Math.max(0, roam.obst.haut(px, pz, 0.1, py + 0.4))) return [px, py, pz];
    }
    return [bx, Math.max(0.05, by), bz];
  }

  fireNpcShot(npc, j, roam, isArmy) {
    const dx = j.x - npc.x, dz = j.z - npc.z, d = Math.hypot(dx, dz) || 1;
    const ux = dx / d, uz = dz / d;
    const spread = isArmy ? 0.95 : 1.45;
    const tx = j.x + (Math.random() - 0.5) * spread * 2;
    const ty = (j.y || 0) + 1.05 + (Math.random() - 0.5) * 0.85;
    const tz = j.z + (Math.random() - 0.5) * spread * 2;
    const ox = npc.x + ux * 0.45, oy = (npc.y || 0) + 1.32, oz = npc.z + uz * 0.45;
    this.tracers.push({ x0: ox, y0: oy, z0: oz, x1: tx, y1: ty, z1: tz, t: 0, dur: 0.13, col: isArmy ? [0.35, 1.0, 0.45] : [1.0, 0.68, 0.2], w: 0.032 });
    if (roam.crash) {
      roam.crash.gNow = ty;
      roam.crash.etinc(ox, oy, oz, ux * 10, 1.5, uz * 10, 1);
    }
    if (roam.sound && roam.sound.pret) roam.sound.play('choc_leger_2', { gain: 0.25, rate: isArmy ? 1.75 : 1.35, sortie: 'film' });
    if (Math.hypot(tx - j.x, tz - j.z) < (roam.mode === 'tank' ? 1.5 : 0.85)) {
      if (roam.mode === 'tank') roam.j.pv = Math.max(5, roam.j.pv - 0.6);
      else roam.meBlesser(isArmy ? 6.5 : 4.0, true, ux, uz);
    }
  }

  hitExplosive(x, y, z, rad, dmg, roam) {
    if (this.heli && !this.heli.departing) {
      const d = Math.hypot(this.heli.x - x, this.heli.y - y, this.heli.z - z);
      if (d < rad + 6.5) this._damageHeli(dmg * (1 - d / (rad + 8.5)), roam);
    }
    if (this.tank && roam.mode !== 'tank') {
      const d = Math.hypot(this.tank.x - x, 1.2 - y, this.tank.z - z);
      if (d < rad + 4.0) this._damageTank(dmg * 1.45 * (1 - d / (rad + 6.0)), roam);
    }
  }

  _damageTank(dmg, roam) {
    const tk = this.tank;
    if (!tk || roam.mode === 'tank') return;
    tk.hp -= dmg;
    if (roam.crash) {
      roam.crash.gNow = tk.hy || 0;
      roam.crash.etinc(tk.x, (tk.hy || 0) + 1.2, tk.z, (Math.random() - 0.5) * 9, 4, (Math.random() - 0.5) * 9, 2);
    }
    if (tk.hp <= 0) this._destroyTank(roam);
  }

  _damageHeli(dmg, roam) {
    const h = this.heli;
    if (!h) return;
    h.pv -= dmg;
    if (roam.crash) {
      roam.crash.gNow = h.y - 2;
      roam.crash.etinc(h.x, h.y, h.z, (Math.random() - 0.5) * 10, 4, (Math.random() - 0.5) * 10, 2);
    }
    if (h.pv <= 0) {
      const hx = h.x, hy = h.y, hz = h.z;
      this.heli = null;
      this.heliRespawn = 14;
      if (roam.gun) roam.gun.blast(hx, hy, hz, 12, 1.5, true);
      roam.gagner(2500);
      roam.dire(['Police Chopper gira diya, bhau! +₹2,500']);
    }
  }

  _stepTank(dt, roam, e, wanted5) {
    const tk = this.tank, j = roam.j;
    tk.fireCd = Math.max(0, tk.fireCd - dt);
    tk.mgCd = Math.max(0, tk.mgCd - dt);

    if (roam.mode === 'tank') {
      const turbo = e && e.nos;
      const vmax = turbo ? 19.5 : 13.5;
      const gaz = e && (e.av > 0.1 || turbo), rec = e && e.av < -0.1, frein = e && e.frein;
      if (frein) tk.v = lerp(tk.v, 0, 1 - Math.exp(-dt * 10));
      else if (gaz) tk.v = clamp(tk.v + (turbo ? 18 : 11) * dt, -6.5, vmax);
      else if (rec) tk.v = clamp(tk.v - 10 * dt, -6.5, vmax);
      else tk.v *= Math.exp(-dt * 3.5);

      const steer = e ? -e.cote : 0;
      tk.th += steer * 1.65 * dt * (tk.v < -0.5 ? -1 : 1);
      tk.turretYaw = vers(tk.turretYaw, roam.cam.yaw, 1 - Math.exp(-dt * 7.5));
      const wantPitch = clamp(-roam.cam.pitch * 0.95 + 0.04, -0.15, 0.78);
      const lock = this._aimAtHeli(roam, tk.turretYaw, wantPitch);
      tk.cannonPitch = lerp(tk.cannonPitch || 0.04, lock ? lock.pitch : wantPitch, 1 - Math.exp(-dt * 7.5));
      tk.x += Math.sin(tk.th) * tk.v * dt;
      tk.z += Math.cos(tk.th) * tk.v * dt;
      Object.assign(j, { x: tk.x, z: tk.z, th: tk.th, v: Math.abs(tk.v), y: 0 });
    } else if (tk.hasDriver && wanted5 && !roam.horsJeu() && !roam.message) {
      // AI Army Tank rolls toward player and fires shells from 26..80m
      const dx = j.x - tk.x, dz = j.z - tk.z, d = Math.hypot(dx, dz) || 1;
      const targetTh = Math.atan2(dx, dz);
      tk.th = vers(tk.th, targetTh, 1 - Math.exp(-dt * 1.4));
      tk.turretYaw = vers(tk.turretYaw, targetTh, 1 - Math.exp(-dt * 2.8));
      const wantV = d > 28 ? 7.2 : d < 18 ? -3.0 : 0;
      tk.v = lerp(tk.v, wantV, 1 - Math.exp(-dt * 2.2));
      tk.x += Math.sin(tk.th) * tk.v * dt;
      tk.z += Math.cos(tk.th) * tk.v * dt;

      if (tk.fireCd <= 0 && d < 85 && d > 13) {
        tk.fireCd = 3.6;
        const ox = tk.x + Math.sin(tk.turretYaw) * 5.2, oy = 1.48, oz = tk.z + Math.cos(tk.turretYaw) * 5.2;
        const tx = j.x + (Math.random() - 0.5) * 4.5, tz = j.z + (Math.random() - 0.5) * 4.5;
        const tdx = tx - ox, tdz = tz - oz, dist = Math.hypot(tdx, tdz) || 1;
        this.shells.push({ x: ox, y: oy, z: oz, dx: tdx / dist, dy: 0.04, dz: tdz / dist, spd: 62, t: 0, enemy: true });
        if (roam.sound && roam.sound.pret) roam.sound.play('explosion_1', { gain: 0.6, rate: 0.85, sortie: 'film' });
      }
    } else {
      tk.v *= Math.exp(-dt * 4);
      tk.x += Math.sin(tk.th) * tk.v * dt;
      tk.z += Math.cos(tk.th) * tk.v * dt;
    }

    // Obstacle collisions (heavy armor bounces lightly off solid buildings)
    const fx = Math.sin(tk.th), fz = Math.cos(tk.th);
    for (const off of [1.85, 0, -1.85]) {
      const px = tk.x + fx * off, pz = tk.z + fz * off;
      const q = roam.obst.pousser(px, pz, 1.55);
      if (q.choc) {
        tk.x += q.x - px; tk.z += q.z - pz;
        if (Math.abs(tk.v) > 2) tk.v *= 0.45;
      }
    }

    // Push & smash NPCs & traffic cars cleanly when tank moves
    if (Math.abs(tk.v) > 1.2 || roam.mode === 'tank') {
      const av = Math.abs(tk.v);
      if (av > 1.6) {
        for (const c of roam.cibles()) {
          if (Math.hypot(c.x - tk.x, c.z - tk.z) < 2.8) {
            if (c.passant) { roam.world.projeter(c.passant.k, fx * 15, fz * 15, 4); roam.gagner(80); }
            else if (c.etat !== 'ko') roam.blesser(c, 160, fx, fz, 1.4);
          }
        }
      }
      // Smash nearby road traffic cars if moving!
      if (roam.mode === 'tank' && av > 2.2 && roam.crash && roam.crash.on && roam.world.traffic) {
        const a = {};
        for (let i = roam.world.traffic.length - 1; i >= 0; i--) {
          const tr = roam.world.traffic[i];
          if (Math.abs(tr.s - roam.sCourant) > 30) continue;
          roam.world.road.at(tr.s, a);
          const cx = a.x + Math.cos(a.th) * tr.d, cz = a.z - Math.sin(a.th) * tr.d;
          if (Math.hypot(cx - tk.x, cz - tk.z) < 3.6) {
            roam.world.traffic.splice(i, 1);
            if (roam.gun) roam.gun.blast(cx, 0.9, cz, 5.5, 0.7, true);
            roam.gagner(250);
          }
        }
      }
    }

    // Smoke if tank heavily damaged
    if (tk.hp < 200 && roam.crash) {
      tk.smokeT -= dt;
      if (tk.smokeT <= 0) {
        tk.smokeT = 0.14;
        roam.crash.gNow = 0;
        roam.crash.fum(2, 1, tk.x - fx * 1.6, 1.1, tk.z - fz * 1.6, 0, 1.6, 0, 1.2, 0.45, 0.08, 0.08, 0.10, 0.8, 0.7);
      }
    }
  }

  _stepShells(dt, roam) {
    const cr = roam.crash;
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const q = this.shells[i];
      q.t += dt;
      if (q.lockHeli && this.heli && !this.heli.departing) {
        const tx = this.heli.x - q.x, ty = (this.heli.y - 0.3) - q.y, tz = this.heli.z - q.z;
        const tl = Math.hypot(tx, ty, tz) || 1;
        q.dx = lerp(q.dx, tx / tl, 1 - Math.exp(-dt * 7));
        q.dy = lerp(q.dy, ty / tl, 1 - Math.exp(-dt * 7));
        q.dz = lerp(q.dz, tz / tl, 1 - Math.exp(-dt * 7));
        const ql = Math.hypot(q.dx, q.dy, q.dz) || 1; q.dx /= ql; q.dy /= ql; q.dz /= ql;
      }
      q.x += q.dx * q.spd * dt;
      q.y += q.dy * q.spd * dt;
      q.z += q.dz * q.spd * dt;
      if (cr && q.t > 0.02) {
        cr.gNow = 0;
        cr.fum(1, 0, q.x, q.y, q.z, 0, 0.4, 0, 0.6, 0.25, 0.55, 0.52, 0.48, 0.35, 0.5);
      }
      let boom = q.t > 3.2 || q.y <= 0.15;
      if (!boom && q.t > 0.08) {
        const g = roam.obst.haut(q.x, q.z, 0.35, q.y + 0.5);
        if (q.y <= g + 0.1) boom = true;
      }
      if (!boom && !q.enemy && this.heli && !this.heli.departing) {
        if (Math.hypot(q.x - this.heli.x, q.y - this.heli.y, q.z - this.heli.z) < 6.8) boom = true;
      }
      if (!boom && q.t > 0.1 && Math.hypot(q.x - roam.j.x, q.z - roam.j.z) < 2.2 && q.enemy) boom = true;
      if (!boom && !q.enemy && q.t > 0.09) {
        for (const c of roam.cibles()) if (Math.hypot(q.x - c.x, q.z - c.z) < 2.2 && q.y < 2.5) { boom = true; break; }
      }
      if (boom) {
        this.shells.splice(i, 1);
        if (q.enemy) {
          if (roam.gun) roam.gun.blast(q.x, Math.max(0.2, q.y), q.z, 7.5, 0.9, false);
          const d = Math.hypot(q.x - roam.j.x, q.z - roam.j.z);
          if (d < 7.5) {
            const dmg = Math.round((1 - d / 7.5) * (roam.mode === 'tank' ? 8 : 34));
            if (dmg > 0) roam.meBlesser(dmg, true, (roam.j.x - q.x) / (d || 1), (roam.j.z - q.z) / (d || 1));
          }
        } else {
          if (roam.gun) roam.gun.blast(q.x, Math.max(0.2, q.y), q.z, 13.5, 1.55, true);
          this.hitExplosive(q.x, Math.max(0.2, q.y), q.z, 13.5, 170, roam);
        }
      }
    }
  }

  _drawSolid(mesh, mat, setCommon) {
    const gl = this.gl;
    this.prog.use();
    setCommon(this.prog);
    this.prog.set('uModel', mat);
    gl.bindVertexArray(mesh.va);
    gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0);
  }

  _drawGlow(mesh, mat, color, alpha, setCommon) {
    const gl = this.gl;
    this.glow.use();
    setCommon(this.glow);
    this.glow.set('uModel', mat);
    this.glow.set('uColor', color[0], color[1], color[2]);
    this.glow.set('uAlpha', alpha);
    gl.bindVertexArray(mesh.va);
    gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0);
  }

  draw(setCommon, origin, roam) {
    const gl = this.gl, ox = origin.x, oz = origin.z;
    if (this.tank) {
      const tk = this.tank, ty = tk.hy || 0;
      // Disable backface culling in Yavatmal's mirrored projection (same as Helico & Ville) so all armor faces render 100% solid!
      gl.disable(gl.CULL_FACE);
      matSRT(tk.x - ox, ty, tk.z - oz, tk.th, 0, 1, 1, 1, this.m);
      this._drawSolid(this.meshes.hull, this.m, setCommon);
      matSRT(tk.x - ox, ty, tk.z - oz, tk.turretYaw, 0, 1, 1, 1, this.m);
      this._drawSolid(this.meshes.turret, this.m, setCommon);
      const bx = tk.x + Math.sin(tk.turretYaw) * 1.35, bz = tk.z + Math.cos(tk.turretYaw) * 1.35;
      matSRT(bx - ox, ty + 1.50, bz - oz, tk.turretYaw, -(tk.cannonPitch || 0.04), 1, 1, 1, this.m);
      this._drawSolid(this.meshes.barrel, this.m, setCommon);
      if (tk.hasDriver) {
        matSRT(tk.x - ox, ty, tk.z - oz, tk.turretYaw, 0, 1, 1, 1, this.m);
        this._drawSolid(this.meshes.driver, this.m, setCommon);
      }
    }

    if (this.shells.length || this.tracers.length || this.heli) {
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
      // Flashing red/blue police strobe beacon under the 5-star attack chopper so it is unmistakable in the sky!
      if (this.heli && !this.heli.departing) {
        const h = this.heli, red = Math.floor(performance.now() / 160) % 2 === 0;
        const bc = red ? [1.0, 0.16, 0.14] : [0.16, 0.52, 1.0];
        matSRT(h.x - ox, h.y - 1.15, h.z - oz, 0, 0, 0.52, 0.52, 0.52, this.m);
        this._drawGlow(this.meshes.sphere, this.m, bc, 0.92, setCommon);
        if (h.burst > 0) {
          matSRT(h.x + Math.sin(h.th) * 2.2 - ox, h.y - 0.85, h.z + Math.cos(h.th) * 2.2 - oz, 0, 0, 0.45, 0.45, 0.45, this.m);
          this._drawGlow(this.meshes.sphere, this.m, [1.0, 0.72, 0.2], 0.95, setCommon);
        }
      }
      for (const q of this.shells) {
        matSRT(q.x - ox, q.y, q.z - oz, 0, 0, 0.34, 0.34, 0.34, this.m);
        this._drawGlow(this.meshes.sphere, this.m, q.enemy ? [1.0, 0.28, 0.1] : [1.0, 0.78, 0.25], 0.95, setCommon);
      }
      for (const b of this.tracers) {
        const dx = b.x1 - b.x0, dy = b.y1 - b.y0, dz = b.z1 - b.z0, L = Math.hypot(dx, dy, dz) || 1;
        matSRT(b.x0 - ox, b.y0, b.z0 - oz, Math.atan2(dx, dz), -Math.asin(clamp(dy / L, -1, 1)), b.w, b.w, L, this.m);
        this._drawGlow(this.meshes.cyl, this.m, b.col, 1.0 - b.t / b.dur, setCommon);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }
}
