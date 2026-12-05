// YAVATMAL : Postal Ground football & cricket matches, kickable football, and pickup cricket bat weapon.
import { Program } from './glx.js';
import { HEAD, COMMON } from './sh_common.js';
import { Builder } from './ville.js';

const lin = (h) => [0, 2, 4].map(i => Math.pow(parseInt(h.slice(i + 1, i + 3), 16) / 255, 2.2));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ecartAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const vers = (a, b, k) => a + ecartAngle(b - a) * k;

const BLANC = lin('#f2efe8'), NOIR = lin('#18181c'), ROUGE_BALLE = lin('#9e1418'), COUTURE = lin('#ede4d0');
const BOIS = lin('#d4a66a'), BOIS2 = lin('#b98245'), GRIP = lin('#1e2026'), STICKER = lin('#1d5fbd'), OR = lin('#e6b422');
const M_MAT = 0, M_PEINT = 1;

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
  int m = int(vM + 0.5);
  float vis = 1.0 - townShadow(vPos + N * 0.06);
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = vCol * (SUN_E * ndl * vis + ambient(N) * 1.1);
  vec3 R = reflect(I, N);
  vec3 env = R.y > 0.0 ? skyBase(R) : vec3(0.16, 0.12, 0.09) * (ambient(vec3(0.0, 1.0, 0.0)) * 2.0);
  float fr = pow(1.0 - max(dot(N, -I), 0.0), 4.0);
  vec3 H = normalize(uSunDir - I);
  if (m == 1) col = mix(col, min(env, vec3(2.8)), 0.06 + 0.35 * fr) + SUN_E * pow(max(dot(N, H), 0.0), 90.0) * 0.9 * vis;
  else col += SUN_E * pow(max(dot(N, H), 0.0), 22.0) * 0.05 * vis;
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

function geometrie(dessin) {
  const B = new Builder();
  B.sansDalle = true;
  dessin(B, B.frame(0, 0, 0));
  const v = [], i = [];
  for (const c of B.chunks.values()) { const base = v.length / 15; for (const x of c.v) v.push(x); for (const k of c.i) i.push(base + k); }
  return { v: new Float32Array(v), i: new Uint16Array(i) };
}

function meshFootball() {
  return geometrie((B, F) => {
    const r = 0.25;
    F.ball(0, 0, 0, r, r, r, BLANC, M_PEINT, 16, 10);
    // dark pentagon patches around the ball so spin is immediately visible
    for (const [dx, dy, dz] of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7]]) {
      F.ball(dx * r * 0.62, dy * r * 0.62, dz * r * 0.62, r * 0.45, r * 0.45, r * 0.45, NOIR, M_MAT, 8, 5);
    }
  });
}

function meshCricketBall() {
  return geometrie((B, F) => {
    const r = 0.085;
    F.ball(0, 0, 0, r, r, r, ROUGE_BALLE, M_PEINT, 12, 7);
    F.ball(0, 0, 0, r * 1.03, r * 0.14, r * 1.03, COUTURE, M_MAT, 12, 3);
  });
}

// Cricket bat with grip origin at (0, 0, 0) and blade extending along +y (so rotated by arm orientation it extends cleanly from the hand)
function meshCricketBat() {
  return geometrie((B, F) => {
    const sans = { noSolid: true };
    B.tube([0, -0.04, 0], [0, 0.26, 0], 0.022, 0.021, GRIP, M_MAT, 8, true, true);
    B.tube([0, 0.24, 0], [0, 0.30, 0], 0.024, 0.045, BOIS2, M_MAT, 8, false, false);
    F.box(0, 0.29, 0, 0.115, 0.56, 0.042, BOIS, M_MAT, sans);
    F.box(0, 0.32, 0.022, 0.095, 0.18, 0.008, STICKER, M_PEINT, sans);
    F.box(0, 0.52, -0.015, 0.045, 0.38, 0.025, BOIS2, M_MAT, sans);
  });
}

function meshPickupStand() {
  return geometrie((B, F) => {
    const sans = { noSolid: true };
    F.box(0, 0, 0, 0.55, 0.14, 0.28, lin('#1d5fbd'), M_MAT, sans);      // kitbag base
    F.box(0, 0.14, 0, 0.50, 0.04, 0.22, OR, M_PEINT, sans);
  });
}

// 4x4 column-major model matrix from position + basis vectors (right, up, forward)
function matFromBasis(p, rx, ry, rz, ux, uy, uz, fx, fy, fz, out) {
  out[0] = rx; out[1] = ry; out[2] = rz; out[3] = 0;
  out[4] = ux; out[5] = uy; out[6] = uz; out[7] = 0;
  out[8] = fx; out[9] = fy; out[10] = fz; out[11] = 0;
  out[12] = p[0]; out[13] = p[1]; out[14] = p[2]; out[15] = 1;
  return out;
}

// Spin matrix for ball rotation around (1, 0, 0) and (0, 1, 0)
function matBall(p, rx, ry, rz, out) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  out[0] = cy * cz; out[1] = sx * sy * cz + cx * sz; out[2] = -cx * sy * cz + sx * sz; out[3] = 0;
  out[4] = -cy * sz; out[5] = -sx * sy * sz + cx * cz; out[6] = cx * sy * sz + sx * cz; out[7] = 0;
  out[8] = sy; out[9] = -sx * cy; out[10] = cx * cy; out[11] = 0;
  out[12] = p[0]; out[13] = p[1]; out[14] = p[2]; out[15] = 1;
  return out;
}

const GOAL_N = { x: 8, z: 42, a: Math.PI - 0.30 };
const GOAL_S = { x: -22, z: -56, a: -0.30 };
const FIELD_Y = -0.055;
const R_FB = 0.25, R_CB = 0.085;

export class Sports {
  constructor(gl) {
    this.gl = gl;
    this.prog = new Program(gl, VS, FS, 'sports');
    this.m = new Float32Array(16);
    this.meshes = {
      fb: this._upload(meshFootball()),
      cb: this._upload(meshCricketBall()),
      bat: this._upload(meshCricketBat()),
      bag: this._upload(meshPickupStand()),
    };
    this.reset();
  }

  _upload(g) {
    const gl = this.gl, va = gl.createVertexArray();
    gl.bindVertexArray(va);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW);
    const S = 15 * 4;
    for (const [loc, n, off] of [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36], [4, 4, 44]]) {
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, S, off);
    }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { va, n: g.i.length };
  }

  reset() {
    this.fb = { x: -10, y: FIELD_Y + R_FB, z: -8, vx: 1.5, vy: 0, vz: 2.0, rx: 0, ry: 0, rz: 0, goalCool: 0, goalWait: 0, playerTouch: 0 };
    this.cb = { x: 0.5, y: FIELD_Y + R_CB, z: 4.5, vx: 0, vy: 0, vz: -15, rx: 0, ry: 0, rz: 0, state: 'bowled', timer: 0 };
    this.pickups = [
      { x: 3.8, z: -8.5, cool: 0 },
      { x: 30.5, z: 24.5, cool: 0 },
    ];
    this.footballers = [
      // Team A (Saffron/Navy kits, attacks north goal [8, 42])
      { team: 0, role: 'keeper', homeX: -21.0, homeZ: -52.5, x: -21.0, z: -52.5, th: 0.3, look: 'footA', tirage: 0.12 },
      { team: 0, role: 'def', homeX: -16.5, homeZ: -31.0, x: -16.5, z: -31.0, th: 0.3, look: 'footA', tirage: 0.28 },
      { team: 0, role: 'mid', homeX: -13.0, homeZ: -16.0, x: -13.0, z: -16.0, th: 0.3, look: 'footA', tirage: 0.44 },
      { team: 0, role: 'striker', homeX: -7.5, homeZ: 6.0, x: -7.5, z: 6.0, th: 0.3, look: 'footA', tirage: 0.62 },
      // Team B (Royal Blue/White kits, attacks south goal [-22, -56])
      { team: 1, role: 'keeper', homeX: 7.0, homeZ: 38.5, x: 7.0, z: 38.5, th: 3.44, look: 'footB', tirage: 0.15 },
      { team: 1, role: 'def', homeX: 2.0, homeZ: 18.0, x: 2.0, z: 18.0, th: 3.44, look: 'footB', tirage: 0.36 },
      { team: 1, role: 'mid', homeX: -3.5, homeZ: -2.0, x: -3.5, z: -2.0, th: 3.44, look: 'footB', tirage: 0.54 },
      { team: 1, role: 'striker', homeX: -12.5, homeZ: -18.0, x: -12.5, z: -18.0, th: 3.44, look: 'footB', tirage: 0.80 },
    ].map((p, i) => Object.assign(p, {
      sport: 'football', y: 0, h: 1.70 + (i % 3) * 0.03, pv: 65, etat: 'actif', t: 0, cool: 0,
      phase: i * 1.1, kickAnim: 0, kickCool: 0, anim: { mode: 'repos' }, bras: 0, agace: 0, provoque: false,
    }));

    this.cricketers = [
      { role: 'batsman', homeX: 0.4, homeZ: -11.9, x: 0.4, z: -11.9, th: 0.0, look: 'cricket', tirage: 0.08, bat: true },
      { role: 'keeper', homeX: 0.5, homeZ: -15.0, x: 0.5, z: -15.0, th: 0.0, look: 'cricket', tirage: 0.42 },
      { role: 'bowler', homeX: 0.5, homeZ: 11.5, x: 0.5, z: 11.5, th: Math.PI, look: 'cricket', tirage: 0.51 },
      { role: 'fielder', homeX: 11.5, homeZ: -3.0, x: 11.5, z: -3.0, th: -1.57, look: 'cricket', tirage: 0.33 },
      { role: 'fielder', homeX: 15.5, homeZ: -17.0, x: 15.5, z: -17.0, th: -1.0, look: 'cricket', tirage: 0.88 },
      { role: 'fielder', homeX: 11.5, homeZ: 10.0, x: 11.5, z: 10.0, th: -2.2, look: 'cricket', tirage: 0.94 },
    ].map((p, i) => Object.assign(p, {
      sport: 'cricket', y: 0, h: 1.69 + (i % 3) * 0.03, pv: 65, etat: 'actif', t: 0, cool: 0,
      phase: i * 0.9, swingAnim: 0, anim: { mode: 'repos' }, bras: 1, agace: 0, provoque: false,
    }));
    this.cricketPhase = 'runup';
    this.cricketTimer = 0.6;
  }

  actors(camX, camZ) {
    if (Math.hypot(camX, camZ) > 260) return [];
    const out = [];
    for (const p of this.footballers) out.push(p);
    for (const p of this.cricketers) out.push(p);
    return out;
  }

  _respawn(p) {
    p.x = p.homeX; p.z = p.homeZ; p.etat = 'actif'; p.pv = 65; p.t = 0; p.provoque = false; p.anim = { mode: 'repos' };
  }

  _stepFootball(dt, roam) {
    const b = this.fb;
    b.goalCool = Math.max(0, b.goalCool - dt);
    b.playerTouch = Math.max(0, b.playerTouch - dt);

    if (b.goalWait > 0) {
      b.goalWait -= dt;
      if (b.goalWait <= 0) { Object.assign(b, { x: -10, y: FIELD_Y + R_FB, z: -8, vx: (Math.random() - 0.5) * 4, vy: 0, vz: (Math.random() - 0.5) * 4 }); }
    }

    // Ball physics
    b.vy -= 9.81 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const sp = Math.hypot(b.vx, b.vz);
    b.rx += b.vz * dt / R_FB;
    b.rz -= b.vx * dt / R_FB;

    if (b.y <= FIELD_Y + R_FB) {
      b.y = FIELD_Y + R_FB;
      if (b.vy < -1.2) {
        b.vy = -b.vy * 0.62;
        if (roam && roam.actif && b.playerTouch > 0 && Math.hypot(b.x - roam.j.x, b.z - roam.j.z) < 28) roam.fx('pas', { gain: 0.28, rate: 0.7 });
      } else b.vy = 0;
      const drag = Math.exp(-dt * (sp > 2 ? 1.05 : 2.2));
      b.vx *= drag; b.vz *= drag;
    } else {
      b.vx *= Math.exp(-dt * 0.12); b.vz *= Math.exp(-dt * 0.12);
    }

    if (roam && roam.obst) {
      const q = roam.obst.pousser(b.x, b.z, R_FB, b.y - FIELD_Y);
      if (q.choc) {
        b.x = q.x; b.z = q.z;
        const vn = b.vx * q.nx + b.vz * q.nz;
        if (vn < 0) { b.vx -= 1.6 * vn * q.nx; b.vz -= 1.6 * vn * q.nz; }
      }
    }

    // Keep AI ball inside the playing field unless the player kicked it out recently
    if (b.playerTouch <= 0) {
      const d = Math.hypot(b.x + 7, b.z + 7);
      if (d > 54) {
        const nx = (b.x + 7) / d, nz = (b.z + 7) / d;
        b.x = -7 + nx * 53.5; b.z = -7 + nz * 53.5;
        b.vx -= 1.5 * (b.vx * nx + b.vz * nz) * nx; b.vz -= 1.5 * (b.vx * nx + b.vz * nz) * nz;
      }
    }

    // Goal check
    for (const [g, label] of [[GOAL_N, 'North End'], [GOAL_S, 'South End']]) {
      const dx = b.x - g.x, dz = b.z - g.z, c = Math.cos(g.a), s = Math.sin(g.a);
      const u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) < 3.55 && v < 0.25 && v > -2.0 && b.y < FIELD_Y + 2.4 && b.goalCool <= 0) {
        b.goalCool = 4.0; b.goalWait = 2.2; b.vx *= 0.25; b.vz *= 0.25;
        if (roam && roam.actif && (b.playerTouch > 0 || Math.hypot(roam.j.x - b.x, roam.j.z - b.z) < 48)) {
          if (b.playerTouch > 0) roam.gagner(250);
          roam.dire([`GOAL!! (${label}) Postal Ground pe Messi ban gaya re!`, 'Goooaaal! Samata Maidan jhoom utha, bhau!']);
          if (roam.sound && roam.sound.pret) roam.sound.play('carillon', { gain: 0.7 });
        }
      }
    }

    // Fast player-kicked football hits pedestrians & parked scooters
    if (roam && roam.actif && b.playerTouch > 0 && sp > 7.5 && b.y < 1.8) {
      for (const n of roam.pnj) {
        if (n.etat === 'ko') continue;
        if (Math.hypot(n.x - b.x, n.z - b.z) < 0.75) {
          const ux = b.vx / sp, uz = b.vz / sp;
          roam.blesser(n, 38, ux, uz, 0.7);
          b.vx *= -0.45; b.vz *= -0.45;
          break;
        }
      }
      if (roam.fixes) {
        for (const m of roam.fixes.l) {
          if (m.etat !== 0) continue;
          if (Math.hypot(m.x - b.x, m.z - b.z) < 0.95) {
            roam.fixes.renverser(m, b.vx / sp, b.vz / sp, sp * 0.85, 'pied');
            b.vx *= -0.4; b.vz *= -0.4;
            break;
          }
        }
      }
    }

    // Player foot dribble
    if (roam && roam.actif && roam.mode === 'pied' && !roam.horsJeu() && roam.j.y < 0.9 && b.y < 1.2) {
      const j = roam.j, dx = b.x - j.x, dz = b.z - j.z, d = Math.hypot(dx, dz);
      if (d < 0.82 && b.playerTouch < 0.22) {
        const fx = j.v > 0.3 ? Math.sin(j.th) : (dx / (d || 1)), fz = j.v > 0.3 ? Math.cos(j.th) : (dz / (d || 1));
        const spd = clamp(5.2 + j.v * 2.1, 5.2, 15.0);
        b.vx = fx * spd; b.vz = fz * spd; b.vy = Math.max(b.vy, 1.4 + j.v * 0.25);
        b.playerTouch = 6.0;
        roam.fx('poing', { gain: 0.45, rate: 0.75 });
      }
    }

    // Pick closest active chaser per team
    const chasers = [null, null], bestD = [1e9, 1e9];
    for (const p of this.footballers) {
      if (p.etat !== 'actif') continue;
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (p.role !== 'keeper' && d < bestD[p.team]) { bestD[p.team] = d; chasers[p.team] = p; }
    }

    for (const p of this.footballers) {
      if (p.etat === 'ko') { p.t += dt; p.anim = { mode: 'chute', t: Math.min(1, p.t / 0.55) }; if (p.t > 18) this._respawn(p); continue; }
      if (p.etat === 'touche') { p.t += dt; if (p.t > 0.45) { p.etat = 'actif'; p.t = 0; } p.anim = { mode: 'touche', t: p.t / 0.45, bras: 0 }; continue; }
      if (p.etat === 'poursuit' || p.etat === 'frappe' || p.etat === 'fuit') { continue; }

      p.kickCool = Math.max(0, p.kickCool - dt);
      if (p.kickAnim > 0) {
        p.kickAnim = Math.max(0, p.kickAnim - dt);
        p.anim = { mode: 'pied', t: 1 - p.kickAnim / 0.45, var: 0 };
        continue;
      }

      let tx = p.homeX, tz = p.homeZ, wantSpeed = 0;
      if (p.role === 'keeper') {
        const g = p.team === 0 ? GOAL_S : GOAL_N;
        const off = clamp((b.x - g.x) * 0.22, -2.8, 2.8);
        tx = g.x + Math.sin(g.a) * 2.8 + Math.cos(g.a) * off;
        tz = g.z + Math.cos(g.a) * 2.8 - Math.sin(g.a) * off;
        wantSpeed = Math.hypot(tx - p.x, tz - p.z) > 0.4 ? 2.8 : 0;
      } else if (chasers[p.team] === p && b.goalWait <= 0) {
        tx = b.x; tz = b.z;
        wantSpeed = 4.9;
      } else {
        tx = p.homeX * 0.65 + b.x * 0.35;
        tz = p.homeZ * 0.65 + b.z * 0.35;
        wantSpeed = Math.hypot(tx - p.x, tz - p.z) > 1.8 ? 2.4 : 0;
      }

      const dx = tx - p.x, dz = tz - p.z, dist = Math.hypot(dx, dz);
      if (wantSpeed > 0.2 && dist > 0.25) {
        const ux = dx / dist, uz = dz / dist, step = Math.min(dist, wantSpeed * dt);
        p.x += ux * step; p.z += uz * step;
        p.th = vers(p.th, Math.atan2(ux, uz), 1 - Math.exp(-dt * 9));
        p.phase += dt * (wantSpeed > 3.5 ? 11.5 : 6.5);
        p.anim = { mode: wantSpeed > 3.5 ? 'course' : 'marche', phase: p.phase, allure: 0.1 };
      } else {
        p.th = vers(p.th, Math.atan2(b.x - p.x, b.z - p.z), 1 - Math.exp(-dt * 7));
        p.anim = { mode: 'repos' };
      }

      // AI kick
      const db = Math.hypot(b.x - p.x, b.z - p.z);
      if (db < 0.92 && p.kickCool <= 0 && b.y < 1.1 && b.goalWait <= 0 && b.playerTouch < 4.5) {
        const target = p.team === 0 ? GOAL_N : GOAL_S;
        const gx = target.x + (Math.random() - 0.5) * 4.5, gz = target.z + (Math.random() - 0.5) * 2.0;
        const kx = gx - b.x, kz = gz - b.z, kl = Math.hypot(kx, kz) || 1;
        const power = p.role === 'keeper' ? 16 : 11 + Math.random() * 5;
        b.vx = (kx / kl) * power; b.vz = (kz / kl) * power; b.vy = 2.0 + Math.random() * 2.5;
        p.th = Math.atan2(kx, kz);
        p.kickCool = 1.25; p.kickAnim = 0.45;
      }
    }
  }

  _stepCricket(dt, roam) {
    const c = this.cb;
    const bat = this.cricketers[0], wk = this.cricketers[1], bowl = this.cricketers[2];
    for (const p of this.cricketers) {
      if (p.etat === 'ko') { p.t += dt; p.anim = { mode: 'chute', t: Math.min(1, p.t / 0.55) }; if (p.t > 18) this._respawn(p); continue; }
      if (p.etat === 'touche') { p.t += dt; if (p.t > 0.45) { p.etat = 'actif'; p.t = 0; } p.anim = { mode: 'touche', t: p.t / 0.45, bras: 0 }; continue; }
    }

    // Cricket ball physics
    c.vy -= 9.81 * dt;
    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
    c.rx += c.vz * dt / R_CB; c.rz -= c.vx * dt / R_CB;
    if (c.y <= FIELD_Y + R_CB) {
      c.y = FIELD_Y + R_CB;
      c.vy = c.vy < -1.0 ? -c.vy * 0.58 : 0;
      const drag = Math.exp(-dt * 1.4);
      c.vx *= drag; c.vz *= drag;
    }

    if (this.cricketPhase === 'runup') {
      this.cricketTimer -= dt;
      if (bowl.etat === 'actif') {
        const dz = 4.8 - bowl.z;
        if (this.cricketTimer <= 0 && dz < -0.2) {
          bowl.z -= 4.8 * dt; bowl.th = Math.PI; bowl.phase += dt * 11;
          bowl.anim = { mode: 'course', phase: bowl.phase, allure: 0 };
        } else if (this.cricketTimer <= 0) {
          this.cricketPhase = 'bowled';
          Object.assign(c, { x: bowl.x - 0.15, y: 1.8, z: bowl.z - 0.4, vx: (0.4 - bowl.x) * 0.6 + (Math.random() - 0.5) * 0.35, vy: -1.8, vz: -15.5 });
          bowl.anim = { mode: 'poing', t: 0.7, bras: 1, var: 0 };
        } else {
          bowl.x = vers(bowl.x, 0.5, 0.2); bowl.z = 11.5; bowl.th = Math.PI;
          bowl.anim = { mode: 'repos' };
        }
      }
      if (bat.etat === 'actif') { bat.x = 0.4; bat.z = -11.9; bat.th = 0.0; bat.anim = { mode: 'garde' }; }
    } else if (this.cricketPhase === 'bowled') {
      if (bowl.etat === 'actif') { bowl.anim = { mode: 'repos' }; }
      if (bat.etat === 'actif') {
        if (c.z < -9.5 && c.z > -13.0 && bat.swingAnim <= 0) {
          bat.swingAnim = 0.46;
          // Hit the ball out toward the off/on-side fielders
          const ang = (Math.random() < 0.7 ? 0.55 + Math.random() * 1.4 : -0.4 - Math.random() * 0.7);
          const spd = 13 + Math.random() * 8;
          c.vx = Math.sin(ang) * spd; c.vz = Math.cos(ang) * spd; c.vy = 2.5 + Math.random() * 4.5;
          this.cricketPhase = 'field';
          this.cricketTimer = 0;
          if (roam && roam.actif && Math.hypot(bat.x - roam.j.x, bat.z - roam.j.z) < 28) roam.fx('poing', { gain: 0.45, rate: 1.25 });
        }
      } else if (c.z < -14.5) {
        this.cricketPhase = 'field';
      }
    } else if (this.cricketPhase === 'field') {
      this.cricketTimer += dt;
      // Closest fielder (or keeper if behind stumps) chases the ball
      let chaser = c.z < -13.5 ? wk : this.cricketers[3];
      let bd = 1e9;
      for (const f of this.cricketers.slice(3)) {
        if (f.etat !== 'actif') continue;
        const d = Math.hypot(c.x - f.x, c.z - f.z);
        if (d < bd) { bd = d; chaser = f; }
      }
      if (chaser && chaser.etat === 'actif') {
        const dx = c.x - chaser.x, dz = c.z - chaser.z, d = Math.hypot(dx, dz);
        if (d > 0.9) {
          const ux = dx / d, uz = dz / d, st = Math.min(d, 4.6 * dt);
          chaser.x += ux * st; chaser.z += uz * st; chaser.th = vers(chaser.th, Math.atan2(ux, uz), 1 - Math.exp(-dt * 9));
          chaser.phase += dt * 11; chaser.anim = { mode: 'course', phase: chaser.phase, allure: 0 };
        } else {
          // Throw back to bowler
          const tx = 0.5 - c.x, tz = 5.0 - c.z, tl = Math.hypot(tx, tz) || 1;
          c.vx = (tx / tl) * 14; c.vz = (tz / tl) * 14; c.vy = 3.2;
          this.cricketPhase = 'return'; this.cricketTimer = 0;
        }
      }
      if (this.cricketTimer > 6.5) { this.cricketPhase = 'return'; this.cricketTimer = 0; }
    } else if (this.cricketPhase === 'return') {
      this.cricketTimer += dt;
      // Bowler walks back to run-up mark & fielders return home
      if (bowl.etat === 'actif') {
        const dx = bowl.homeX - bowl.x, dz = bowl.homeZ - bowl.z, d = Math.hypot(dx, dz);
        if (d > 0.3) {
          bowl.x += dx / d * 2.2 * dt; bowl.z += dz / d * 2.2 * dt; bowl.th = vers(bowl.th, Math.atan2(dx, dz), 0.15);
          bowl.phase += dt * 6; bowl.anim = { mode: 'marche', phase: bowl.phase, allure: 0 };
        } else { bowl.th = Math.PI; bowl.anim = { mode: 'repos' }; }
      }
      if (this.cricketTimer > 2.4 || Math.hypot(c.x - 0.5, c.z - 5.0) < 2.0) {
        Object.assign(c, { x: 0.5, y: 1.0, z: 11.2, vx: 0, vy: 0, vz: 0 });
        this.cricketPhase = 'runup'; this.cricketTimer = 1.0;
      }
    }

    // Batsman swing animation + fielders returning home
    if (bat.etat === 'actif') {
      if (bat.swingAnim > 0) {
        bat.swingAnim = Math.max(0, bat.swingAnim - dt);
        bat.anim = { mode: 'bat', t: 1 - bat.swingAnim / 0.46, bras: 1, var: 0 };
      } else if (this.cricketPhase !== 'runup') {
        bat.anim = { mode: 'garde' };
      }
    }
    if (wk.etat === 'actif' && this.cricketPhase !== 'field') {
      const dx = wk.homeX - wk.x, dz = wk.homeZ - wk.z, d = Math.hypot(dx, dz);
      if (d > 0.3) { wk.x += dx / d * 2.5 * dt; wk.z += dz / d * 2.5 * dt; wk.th = Math.atan2(dx, dz); wk.phase += dt * 6; wk.anim = { mode: 'marche', phase: wk.phase, allure: 0 }; }
      else { wk.th = 0.0; wk.anim = { mode: 'garde' }; }
    }
    for (const f of this.cricketers.slice(3)) {
      if (f.etat !== 'actif' || this.cricketPhase === 'field') continue;
      const dx = f.homeX - f.x, dz = f.homeZ - f.z, d = Math.hypot(dx, dz);
      if (d > 0.35) { f.x += dx / d * 2.4 * dt; f.z += dz / d * 2.4 * dt; f.th = Math.atan2(dx, dz); f.phase += dt * 6; f.anim = { mode: 'marche', phase: f.phase, allure: 0 }; }
      else { f.th = vers(f.th, Math.atan2(0.5 - f.x, -4 - f.z), 0.1); f.anim = { mode: 'repos' }; }
    }
  }

  step(dt, roam) {
    this._stepFootball(dt, roam);
    this._stepCricket(dt, roam);
    // Pickup bat logic
    for (const pk of this.pickups) {
      if (pk.cool > 0) { pk.cool = Math.max(0, pk.cool - dt); continue; }
      if (roam && roam.actif && roam.mode === 'pied' && !roam.bat && !roam.horsJeu() && roam.j.y < 1.0) {
        if (Math.hypot(roam.j.x - pk.x, roam.j.z - pk.z) < 1.5) {
          this.pickupBat(roam, pk);
        }
      }
    }
  }

  pickupNear(j) {
    for (const pk of this.pickups) if (pk.cool <= 0 && Math.hypot(j.x - pk.x, j.z - pk.z) < 2.5) return pk;
    return null;
  }

  pickupBat(roam, pk) {
    pk.cool = 30.0;
    roam.bat = true;
    roam.fx('demarrage', { gain: 0.45, rate: 1.5 });
    roam.dire(['Cricket bat mil gaya, bhau! Click / J / K se shot maar!', 'Willow bat haath mein! Chakka maar ya dada ko bhaga!']);
  }

  // Player kicks football or smashes football / cricket ball with cricket bat
  tryHitBall(roam, type) {
    const j = roam.j, hasBat = !!roam.bat;
    const fx = Math.sin(j.th), fz = Math.cos(j.th), range = hasBat ? 2.4 : 1.9;
    let hit = false;
    // Football
    const b = this.fb, db = Math.hypot(b.x - j.x, b.z - j.z);
    if (db < range && b.y < j.y + 1.8) {
      const pwr = hasBat ? 25.0 : (type === 'pied' ? 19.0 : 12.5);
      const lift = hasBat ? 7.8 : (type === 'pied' ? 6.0 : 2.5);
      const ux = db > 0.2 ? (b.x - j.x) / db * 0.4 + fx * 0.6 : fx;
      const uz = db > 0.2 ? (b.z - j.z) / db * 0.4 + fz * 0.6 : fz;
      const l = Math.hypot(ux, uz) || 1;
      b.vx = (ux / l) * pwr; b.vz = (uz / l) * pwr; b.vy = lift;
      b.playerTouch = 8.0;
      hit = true;
      roam.fx(hasBat ? 'choc_fort_1' : 'pied', { gain: 0.85, rate: hasBat ? 1.3 : 1.0 });
    }
    // Cricket ball
    const cb = this.cb, dc = Math.hypot(cb.x - j.x, cb.z - j.z);
    if (dc < range && cb.y < j.y + 2.0) {
      const pwr = hasBat ? 28.0 : 14.0;
      cb.vx = fx * pwr; cb.vz = fz * pwr; cb.vy = hasBat ? 8.5 : 3.5;
      this.cricketPhase = 'field'; this.cricketTimer = 0;
      hit = true;
      roam.fx(hasBat ? 'choc_fort_1' : 'poing', { gain: 0.85, rate: 1.4 });
    }
    return hit;
  }

  _drawMesh(mesh, m, setCommon) {
    const gl = this.gl;
    this.prog.use();
    setCommon(this.prog);
    this.prog.set('uModel', m);
    gl.bindVertexArray(mesh.va);
    gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0);
  }

  _drawHeldBat(a, origin, setCommon) {
    if (!a || !a.P || !a.os) return;
    const P = a.P, c = Math.cos(a.th), s = Math.sin(a.th);
    // Right hand joint 9 (P[27..29]) and right elbow joint 8 (P[24..26]) in character local space
    const hx = P[27], hy = P[28], hz = P[29];
    const ex = P[24], ey = P[25], ez = P[26];
    let ux = hx - ex, uy = hy - ey, uz = hz - ez;
    let bx, by, bz;
    if (a.anim && a.anim.mode === 'bat') {
      const t = clamp(a.anim.t || 0, 0, 1);
      // Realistic sweep: cocked back over right shoulder -> whips across horizontally forward at impact (t~0.45) -> follow-through left
      const sw = clamp((t - 0.20) / 0.45, 0, 1);
      const ang = -1.65 + sw * 3.15;
      const lift = t < 0.25 ? 0.55 : t < 0.60 ? -0.10 + (a.anim.smash ? 0.35 : 0) : 0.65;
      bx = Math.sin(ang);
      by = lift;
      bz = Math.cos(ang);
    } else if (a.anim && (a.anim.mode === 'poing' || a.anim.mode === 'pied')) {
      const act = Math.sin(Math.PI * clamp(a.anim.t || 0, 0, 1));
      bx = ux * 0.25 - 0.18 - act * 0.45;
      by = uy * 0.45 - 0.72 + act * 0.85;
      bz = uz * 0.45 + 0.65 + act * 0.55;
    } else {
      // Casual carry: angled forward & down naturally along forearm
      bx = ux * 0.35 - 0.10;
      by = uy * 0.45 - 0.68;
      bz = uz * 0.45 + 0.52;
    }
    const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
    // Transform local hand & bat axis into world coordinates (minus origin)
    const wp = [a.x - origin.x + c * hx + s * hz, (a.y || 0) + (a.alt || 0) + hy, a.z - origin.z - s * hx + c * hz];
    const wux = c * bx + s * bz, wuy = by, wuz = -s * bx + c * bz;
    // Build orthonormal basis around bat's +y axis (u)
    let fx = c * 0.2 + s * 0.98, fy = 0, fz = -s * 0.2 + c * 0.98;
    let rx = wuy * fz - wuz * fy, ry = wuz * fx - wux * fz, rz = wux * fy - wuy * fx;
    const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
    fx = ry * wuz - rz * wuy; fy = rz * wux - rx * wuz; fz = rx * wuy - ry * wux;
    matFromBasis(wp, rx, ry, rz, wux, wuy, wuz, fx, fy, fz, this.m);
    this._drawMesh(this.meshes.bat, this.m, setCommon);
  }

  draw(setCommon, origin, roam, time) {
    const gl = this.gl;
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    // 1. Football
    const b = this.fb;
    matBall([b.x - origin.x, b.y, b.z - origin.z], b.rx, b.ry, b.rz, this.m);
    this._drawMesh(this.meshes.fb, this.m, setCommon);
    // 2. Cricket ball
    const c = this.cb;
    matBall([c.x - origin.x, c.y, c.z - origin.z], c.rx, c.ry, c.rz, this.m);
    this._drawMesh(this.meshes.cb, this.m, setCommon);
    // 3. Pickup bats & kitbags on Postal Ground
    for (const pk of this.pickups) {
      if (pk.cool > 0) continue;
      matFromBasis([pk.x - origin.x, FIELD_Y, pk.z - origin.z], 1, 0, 0, 0, 1, 0, 0, 0, 1, this.m);
      this._drawMesh(this.meshes.bag, this.m, setCommon);
      const bob = 0.04 * Math.sin(time * 3.0), a = time * 1.4, ca = Math.cos(a), sa = Math.sin(a);
      // Leaning/floating bat above kitbag so it's unmistakable
      matFromBasis([pk.x - origin.x, FIELD_Y + 0.26 + bob, pk.z - origin.z], ca, 0, -sa, sa * 0.35, 0.93, ca * 0.35, sa * 0.93, -0.35, ca * 0.93, this.m);
      this._drawMesh(this.meshes.bat, this.m, setCommon);
    }
    // 4. Batsman's cricket bat
    const batNpc = this.cricketers[0];
    if (batNpc && batNpc.etat !== 'ko') this._drawHeldBat(batNpc, origin, setCommon);
    // 5. Hero's cricket bat (when picked up and on foot)
    if (roam && roam.actif && roam.mode === 'pied' && roam.bat && !roam.horsJeu()) {
      this._drawHeldBat(roam.j, origin, setCommon);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.CULL_FACE);
  }
}
