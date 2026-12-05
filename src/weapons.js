// YAVATMAL : State Bank Chowk Weapon & DBZ Power Store (Shakti Armoury), cash stashes,
// weapons (Combat Knife, 9mm Pistol, Rocket Launcher, DBZ Kamehameha), and building devastation.
import { Program } from './glx.js';
import { HEAD, COMMON } from './sh_common.js';
import { Builder, ARMOURY, CASH_STASHES } from './ville.js';

const lin = (h) => [0, 2, 4].map(i => Math.pow(parseInt(h.slice(i + 1, i + 3), 16) / 255, 2.2));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ecartAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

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
    col += SUN_E * pow(max(dot(N, H), 0.0), 80.0) * 0.9;
  } else if (vM > 1.5) {
    col = vCol * 2.2;
  }
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

const GLOW_VS = HEAD + `
layout(location=0) in vec3 aPos;
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec3 vLocal;
void main(){
  vLocal = aPos;
  gl_Position = uViewProj * (uModel * vec4(aPos, 1.0));
}
`;
const GLOW_FS = HEAD + `
in vec3 vLocal;
uniform vec3 uColor;
uniform float uAlpha;
out vec4 o;
void main(){
  o = vec4(uColor * uAlpha, uAlpha);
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

function meshKnife() {
  return geometrie((B, F) => {
    const s = { noSolid: true };
    B.tube([0, -0.05, 0], [0, 0.11, 0], 0.018, 0.016, lin('#1b1d22'), 0, 8, true, true);
    F.box(0, 0.11, 0, 0.055, 0.016, 0.028, lin('#585e68'), 1, s);
    F.box(0, 0.13, 0, 0.026, 0.24, 0.006, lin('#dce4ec'), 1, s);
    F.box(0, 0.36, 0, 0.014, 0.05, 0.005, lin('#eef4f9'), 1, s);
  });
}

function meshGun() {
  return geometrie((B, F) => {
    const s = { noSolid: true };
    F.box(0, 0.02, 0.02, 0.028, 0.12, 0.044, lin('#1d2026'), 0, s);      // grip
    F.box(0, 0.13, 0.08, 0.032, 0.046, 0.24, lin('#2b303a'), 1, s);     // slide
    F.box(0, 0.135, 0.21, 0.018, 0.018, 0.04, lin('#a8b0bc'), 1, s);    // muzzle tip
  });
}

function meshRpg() {
  return geometrie((B, F) => {
    const s = { noSolid: true };
    B.tube([0, 0, -0.55], [0, 0, 0.65], 0.055, 0.055, lin('#3d4f32'), 0, 10, true, true);
    B.tube([0, 0, -0.62], [0, 0, -0.52], 0.070, 0.055, lin('#24272a'), 1, 10, true, false);
    B.tube([0, 0, 0.62], [0, 0, 0.88], 0.052, 0.008, lin('#9a1c1c'), 1, 10, false, true);
    F.box(0, -0.10, 0.10, 0.03, 0.13, 0.04, lin('#4d3018'), 0, s);
    F.box(0, -0.09, -0.14, 0.03, 0.12, 0.035, lin('#4d3018'), 0, s);
  });
}

function meshCash() {
  return geometrie((B, F) => {
    const s = { noSolid: true };
    F.box(0, 0.10, 0, 0.44, 0.18, 0.24, lin('#1b7a3c'), 0, s);
    F.box(0, 0.10, 0, 0.14, 0.19, 0.25, [0.95, 0.78, 0.20], 2, s);
  });
}

function meshRocket() {
  return geometrie((B, F) => {
    const s = { noSolid: true };
    B.tube([0, 0, -0.35], [0, 0, 0.35], 0.05, 0.05, lin('#d9dcd6'), 1, 8, true, false);
    B.tube([0, 0, 0.35], [0, 0, 0.56], 0.05, 0.005, lin('#c4161c'), 1, 8, false, true);
    B.tube([0, 0, -0.35], [0, 0, -0.75], 0.055, 0.0, [2.2, 0.9, 0.2], 2, 6, false, false);
    F.box(0, 0, -0.30, 0.20, 0.012, 0.16, lin('#585e68'), 0, s);
    F.box(0, 0, -0.30, 0.012, 0.20, 0.16, lin('#585e68'), 0, s);
  });
}

function meshSphere() {
  return geometrie((B) => B.ball([0, 0, 0], 1, 1, 1, [1, 1, 1], 0, 14, 8));
}

function meshCylZ() {
  return geometrie((B) => B.tube([0, 0, 0], [0, 0, 1], 1, 1, [1, 1, 1], 0, 14, true, true));
}

function meshRing() {
  return geometrie((B, F) => {
    const segs = 20, r0 = 0.85, r1 = 1.0, s = { noSolid: true };
    for (let k = 0; k < segs; k++) {
      const a0 = k / segs * 6.2832, a1 = (k + 1) / segs * 6.2832, am = (a0 + a1) * 0.5;
      F.box(Math.sin(am) * (r0 + r1) * 0.5, 0, Math.cos(am) * (r0 + r1) * 0.5, 0.16, 0.06, 0.42, [1, 1, 1], 2, s);
    }
  });
}

function matBasis(p, rx, ry, rz, ux, uy, uz, fx, fy, fz, out) {
  out[0] = rx; out[1] = ry; out[2] = rz; out[3] = 0;
  out[4] = ux; out[5] = uy; out[6] = uz; out[7] = 0;
  out[8] = fx; out[9] = fy; out[10] = fz; out[11] = 0;
  out[12] = p[0]; out[13] = p[1]; out[14] = p[2]; out[15] = 1;
  return out;
}

function matSRT(x, y, z, yaw, pitch, sx, sy, sz, out) {
  const cy = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const rx = cy, ry = 0, rz = -syw;
  const ux = syw * sp, uy = cp, uz = cy * sp;
  const fx = syw * cp, fy = -sp, fz = cy * cp;
  out[0] = rx * sx; out[1] = ry * sx; out[2] = rz * sx; out[3] = 0;
  out[4] = ux * sy; out[5] = uy * sy; out[6] = uz * sy; out[7] = 0;
  out[8] = fx * sz; out[9] = fy * sz; out[10] = fz * sz; out[11] = 0;
  out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
  return out;
}

export const ARMES = [
  { id: 'fist', nom: 'Hands / Bat', price: 0, desc: 'Bare knuckles or Cricket Bat picked up from Postal Ground.', badge: 'FISTS' },
  { id: 'knife', nom: 'Combat Knife', price: 250, desc: 'Fast close-combat steel blade. Heavy melee slash & tire shredder.', badge: 'KNIFE' },
  { id: 'gun', nom: '9mm Pistol', price: 750, desc: 'Semi-auto pistol with tracer rounds. Damages traffic cars until they blow.', badge: 'GUN' },
  { id: 'rpg', nom: 'Rocket Launcher', price: 1800, desc: 'Shoulder RPG firing explosive rockets that blast vehicles & crowds.', badge: 'ROCKET' },
  { id: 'kame', nom: 'Kamehameha (DBZ)', price: 3500, desc: 'Ultimate DBZ Ki Wave! Charge & obliterate 10% of the area including buildings.', badge: 'KAME' },
];

export const SHIELDS = [
  { id: 'vest', nom: 'Tactical Shield (+150 Armor)', price: 400, cap: 150, desc: 'Ballistic vest that absorbs 150 damage from police/army gunfire.' },
  { id: 'juggernaut', nom: 'Heavy Assault Shield (+250 Full)', price: 900, cap: 250, desc: 'Full 250 Shield + heals 100 HP — survive 5-star gunfire to reach & steal the Tank!' },
];

export class Weapons {
  constructor(gl) {
    this.gl = gl;
    this.prog = new Program(gl, VS, FS, 'weapons');
    this.glow = new Program(gl, GLOW_VS, GLOW_FS, 'weap_glow');
    this.m = new Float32Array(16);
    this.meshes = {
      knife: this._upload(meshKnife()),
      gun: this._upload(meshGun()),
      rpg: this._upload(meshRpg()),
      cash: this._upload(meshCash()),
      rocket: this._upload(meshRocket()),
      sphere: this._upload(meshSphere()),
      cyl: this._upload(meshCylZ()),
      ring: this._upload(meshRing()),
    };
    this.owned = new Set(['fist']);
    this.active = 'fist';
    this.stashes = CASH_STASHES.map(([x, z, val]) => ({ x, z, val, cool: 0 }));
    this.bullets = [];
    this.rockets = [];
    this.kame = null;
    this.shopOpen = false;
    this.fireCool = 0;
    this.kameZoom = 1;
    this.kameCamLock = false;
    this._dom();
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

  _dom() {
    const el = (id, html) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; };
    this.modal = el('armoury-modal', `
      <div class="arm-card">
        <div class="arm-head">
          <div><b>SHAKTI ARMOURY</b><span>State Bank Chowk · Weapons &amp; DBZ Powers</span></div>
          <div class="arm-bal">₹ 0</div>
          <button class="arm-x" type="button">✕</button>
        </div>
        <div class="arm-list"></div>
      </div>
    `);
    this.modal.querySelector('.arm-x').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.closeShop(); });
    this.modal.addEventListener('pointerdown', (e) => { if (e.target === this.modal) this.closeShop(); });
    this.dbzFx = el('dbz-fx', '<div class="dbz-flash"></div><div class="dbz-call"></div>');
  }

  nearShop(j) {
    if (!j) return false;
    return Math.hypot(j.x - ARMOURY.doorX, j.z - ARMOURY.doorZ) < 6.5 || Math.hypot(j.x - ARMOURY.x, j.z - ARMOURY.z) < 8.5;
  }

  openShop(roam) {
    this._roam = roam;
    this.shopOpen = true;
    this._renderShop(roam);
    this.modal.classList.add('on');
  }

  closeShop() {
    this.shopOpen = false;
    this.modal.classList.remove('on');
  }

  _renderShop(roam) {
    const bal = this.modal.querySelector('.arm-bal');
    bal.textContent = '₹ ' + (roam ? roam.argent : 0).toLocaleString('en-IN');
    const list = this.modal.querySelector('.arm-list');
    list.innerHTML = '';
    const j = roam && roam.j;
    for (const sh of SHIELDS) {
      const curShield = j ? (j.shield || 0) : 0;
      const full = curShield >= sh.cap && (sh.id !== 'juggernaut' || (j && j.pv >= (j.maxPv || 250)));
      const afford = roam && roam.argent >= sh.price;
      const row = document.createElement('div');
      row.className = 'arm-item shield';
      row.innerHTML = `<div class="arm-info"><b>${sh.nom}</b><span>${sh.desc}</span></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      if (full) {
        btn.textContent = 'ACTIVE';
        btn.disabled = true;
      } else {
        btn.textContent = 'BUY ₹' + sh.price.toLocaleString('en-IN');
        btn.className = afford ? 'buy' : 'cant';
      }
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!roam || !roam.j) return;
        if (roam.argent >= sh.price) {
          roam.argent -= sh.price;
          roam.j.shield = Math.max(roam.j.shield || 0, sh.cap);
          if (sh.id === 'juggernaut') roam.j.pv = Math.min(roam.j.maxPv || 250, roam.j.pv + 100);
          roam.fx('demarrage', { gain: 0.85, rate: 1.35 });
          roam.dire([`${sh.nom} equipped! Shield ${Math.round(roam.j.shield)} ready!`]);
        } else {
          roam.fx('bequille', { gain: 0.5, rate: 0.7 });
          roam.dire([`₹${(sh.price - roam.argent).toLocaleString('en-IN')} aur chahiye!`]);
        }
        this._renderShop(roam);
      });
      row.appendChild(btn);
      list.appendChild(row);
    }
    for (const w of ARMES) {
      const own = this.owned.has(w.id), eq = this.active === w.id, afford = roam && roam.argent >= w.price;
      const row = document.createElement('div');
      row.className = 'arm-item' + (eq ? ' eq' : '') + (w.id === 'kame' ? ' dbz' : '');
      row.innerHTML = `<div class="arm-info"><b>${w.nom}</b><span>${w.desc}</span></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      if (own) {
        btn.textContent = eq ? 'EQUIPPED' : 'EQUIP';
        btn.disabled = eq;
      } else {
        btn.textContent = 'BUY ₹' + w.price.toLocaleString('en-IN');
        btn.className = afford ? 'buy' : 'cant';
      }
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!roam) return;
        if (this.owned.has(w.id)) {
          this.equip(roam, w.id);
        } else if (roam.argent >= w.price) {
          roam.argent -= w.price;
          this.owned.add(w.id);
          this.equip(roam, w.id);
          roam.fx('demarrage', { gain: 0.85, rate: w.id === 'kame' ? 1.5 : 1.15 });
          roam.dire(w.id === 'kame'
            ? ['KAMEHAMEHA unlocked, bhau!! Click / J dabake 10% shehar udaa de!']
            : [`${w.nom} khareed liya! Click / J se chala!`]);
        } else {
          roam.fx('bequille', { gain: 0.5, rate: 0.7 });
          roam.dire([`₹${(w.price - roam.argent).toLocaleString('en-IN')} aur chahiye! Cash stacks utha ya match / dada jeet!`]);
        }
        this._renderShop(roam);
      });
      row.appendChild(btn);
      list.appendChild(row);
    }
  }

  equip(roam, id) {
    if (!this.owned.has(id)) return false;
    this.active = id;
    if (id !== 'fist') roam.bat = false;
    return true;
  }

  cycleWeapon(roam) {
    const ids = ARMES.map(w => w.id).filter(id => this.owned.has(id));
    if (ids.length <= 1) return this.active;
    const next = ids[(ids.indexOf(this.active) + 1) % ids.length];
    this.equip(roam, next);
    const meta = ARMES.find(w => w.id === next);
    if (meta) roam.dire([`Equipped: ${meta.nom}`]);
    return next;
  }

  activeBadge(hasBat) {
    if (this.active === 'fist') return hasBat ? 'BAT' : 'FISTS';
    const m = ARMES.find(w => w.id === this.active);
    return m ? m.badge : 'FISTS';
  }

  // Synthesized audio effects directly through engine WebAudio context
  _synth(kind, roam) {
    const s = roam.sound, ctx = s && s.ctx;
    if (!ctx || s.muted) return;
    const now = ctx.currentTime, out = s.film || s.master || ctx.destination;
    if (kind === 'gun') {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(190, now); osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      g.gain.setValueAtTime(0.42, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g); g.connect(out); osc.start(now); osc.stop(now + 0.15);
      roam.fx('choc_fort', { gain: 0.65, rate: 1.8 });
    } else if (kind === 'rpg') {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(220, now); osc.frequency.exponentialRampToValueAtTime(75, now + 0.35);
      g.gain.setValueAtTime(0.45, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g); g.connect(out); osc.start(now); osc.stop(now + 0.40);
      roam.fx('swish', { gain: 0.9, rate: 0.55 });
    } else if (kind === 'kame_charge') {
      for (const [type, f0, f1, v] of [['sawtooth', 120, 520, 0.22], ['sine', 240, 880, 0.20], ['triangle', 60, 180, 0.28]]) {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = type; osc.frequency.setValueAtTime(f0, now); osc.frequency.exponentialRampToValueAtTime(f1, now + 1.32);
        g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(v, now + 1.25); g.gain.exponentialRampToValueAtTime(0.001, now + 1.36);
        osc.connect(g); g.connect(out); osc.start(now); osc.stop(now + 1.38);
      }
    } else if (kind === 'kame_fire') {
      for (const [type, f0, f1, v, d] of [['sawtooth', 320, 58, 0.48, 1.55], ['sine', 760, 110, 0.35, 1.4], ['square', 90, 32, 0.30, 1.6]]) {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = type; osc.frequency.setValueAtTime(f0, now); osc.frequency.exponentialRampToValueAtTime(f1, now + d);
        g.gain.setValueAtTime(v, now); g.gain.exponentialRampToValueAtTime(0.001, now + d);
        osc.connect(g); g.connect(out); osc.start(now); osc.stop(now + d + 0.05);
      }
      roam.fx('explosion', { gain: 1.0, rate: 0.72 });
    }
  }

  // Trigger equipped weapon attack (returns true if handled instead of default punch/kick)
  attack(roam, kind) {
    if (this.active === 'fist' || this.shopOpen || this.kame) return !!this.kame;
    if (kind === 'pied' && this.active !== 'knife') {
      // Allow jumping/ground kicks alongside guns unless primary attack is pressed
      return false;
    }
    if (this.fireCool > 0) return true;
    const j = roam.j, air = j.y > (roam.sup || 0) + 0.08;
    // Aim horizontally/3D along camera look yaw & pitch, with smart vertical lock onto 5-star Chopper or Tank
    let aimYaw = roam.cam.libre > 0.05 ? roam.cam.yaw : j.th;
    const cp0 = Math.cos(clamp(roam.cam.pitch - 0.12, -0.78, 0.45));
    let dx = Math.sin(aimYaw) * cp0, dy = clamp(-roam.cam.pitch + 0.08, -0.35, 0.82), dz = Math.cos(aimYaw) * cp0;
    let lockKind = null;
    if ((this.active === 'gun' || this.active === 'rpg') && roam.forces) {
      const candidates = [];
      if (roam.forces.heli && !roam.forces.heli.departing) candidates.push({ kind: 'eheli', x: roam.forces.heli.x, y: roam.forces.heli.y - 0.3, z: roam.forces.heli.z });
      if (roam.forces.tank && roam.mode !== 'tank') candidates.push({ kind: 'tank', x: roam.forces.tank.x, y: (roam.forces.tank.hy || 0) + 1.1, z: roam.forces.tank.z });
      let bestAng = this.active === 'rpg' ? 0.78 : 0.56;
      for (const tg of candidates) {
        const tx = tg.x - j.x, tz = tg.z - j.z, hd = Math.hypot(tx, tz);
        if (hd < 2 || hd > 105) continue;
        const aDiff = Math.abs(ecartAngle(Math.atan2(tx, tz) - aimYaw));
        if (aDiff < bestAng) {
          bestAng = aDiff;
          const ty = tg.y - (j.y + 1.45);
          dx = tx; dy = ty; dz = tz;
          aimYaw = Math.atan2(tx, tz);
          lockKind = tg.kind;
        }
      }
    }
    const dl = Math.hypot(dx, dy, dz) || 1;
    const vx = dx / dl, vy = dy / dl, vz = dz / dl;

    if (this.active === 'knife') {
      j.th = aimYaw;
      j.action = { type: 'knife', t: 0, dur: 0.36, fait: false, air };
      roam.fx('swish', { gain: 0.65, rate: 1.45 });
      this.fireCool = 0.34;
      return true;
    }

    if (this.active === 'gun') {
      j.th = aimYaw;
      j.action = { type: 'gun', t: 0, dur: 0.24, fait: true, air };
      this.fireCool = 0.18;
      this._synth('gun', roam);
      const ox = j.x + Math.sin(j.th) * 0.65, oy = j.y + 1.38, oz = j.z + Math.cos(j.th) * 0.65;
      this._fireBullet(roam, ox, oy, oz, vx, vy, vz);
      return true;
    }

    if (this.active === 'rpg') {
      j.th = aimYaw;
      j.action = { type: 'rpg', t: 0, dur: 0.52, fait: true, air };
      this.fireCool = 0.85;
      this._synth('rpg', roam);
      const ox = j.x + Math.sin(j.th) * 0.9, oy = j.y + 1.52, oz = j.z + Math.cos(j.th) * 0.9;
      this.rockets.push({ x: ox, y: oy, z: oz, dx: vx, dy: vy, dz: vz, v: 46, t: 0, maxT: 3.5, lockKind });
      if (roam.crash) {
        roam.crash.gNow = roam.sup || 0;
        roam.crash.fum(0, 2, ox - vx * 0.7, oy, oz - vz * 0.7, -vx * 4, 0.6, -vz * 4, 1.0, 0.3, 0.6, 0.6, 0.6, 0.5, 0.8);
      }
      roam.crime(0.35);
      return true;
    }

    if (this.active === 'kame') {
      j.th = aimYaw;
      this.fireCool = 3.2;
      this.kame = { phase: 'charge', t: 0, dur: 1.35, yaw: aimYaw, pitch: clamp(-roam.cam.pitch + 0.04, -0.25, 0.25), blasted: false };
      j.action = { type: 'kame_charge', t: 0, dur: 1.35, fait: true, air };
      this._synth('kame_charge', roam);
      const call = this.dbzFx.querySelector('.dbz-call');
      call.textContent = 'KA... ME... HA... ME...';
      call.className = 'dbz-call on charge';
      roam.dire(['KA... ME... HA... ME... Energy gather ho rahi hai!!']);
      return true;
    }
    return false;
  }

  _fireBullet(roam, ox, oy, oz, dx, dy, dz) {
    const cr = roam.crash, O = roam.obst;
    let bestT = 110, hitEnt = null;
    for (let t = 1.5; t <= 110; t += 1.6) {
      const px = ox + dx * t, py = oy + dy * t, pz = oz + dz * t;
      if (py <= Math.max(0, O.haut(px, pz, 0.06, 999)) + 0.02) { bestT = t; break; }
    }
    const ents = roam.gun.entites();
    for (const e of ents) {
      const toX = e.x - ox, toY = (e.y + e.h * 0.5) - oy, toZ = e.z - oz;
      const proj = toX * dx + toY * dy + toZ * dz;
      if (proj < 1 || proj > bestT) continue;
      const px = ox + dx * proj, py = oy + dy * proj, pz = oz + dz * proj;
      if (Math.hypot(px - e.x, pz - e.z) <= e.ray + 0.45 && py >= e.y - 0.3 && py <= e.y + e.h + 0.5) {
        bestT = proj; hitEnt = e;
      }
    }
    const hx = ox + dx * bestT, hy = oy + dy * bestT, hz = oz + dz * bestT;
    this.bullets.push({ x0: ox, y0: oy, z0: oz, x1: hx, y1: hy, z1: hz, t: 0 });
    if (cr) {
      cr.gNow = roam.sup || 0;
      cr.etinc(ox, oy, oz, dx * 20 + (Math.random() - 0.5) * 4, dy * 10 + 1, dz * 20 + (Math.random() - 0.5) * 4, 1);
      cr.etinc(hx, hy, hz, -dx * 5 + (Math.random() - 0.5) * 4, 2 + Math.random() * 3, -dz * 5 + (Math.random() - 0.5) * 4, 1);
    }
    roam.crime(0.18);
    if (hitEnt) {
      if (hitEnt.k === 'pnj') roam.blesser(hitEnt.n, 42, dx, dz, 0.5);
      else if (hitEnt.k === 'eheli' && roam.forces) roam.forces._damageHeli(48, roam);
      else if (hitEnt.k === 'tank' && roam.forces) roam.forces._damageTank(28, roam);
      else if (hitEnt.k === 'passant') {
        const q = roam.gun.proche(hx, hz, roam.indice);
        const vs = dx * Math.sin(q.th) + dz * Math.cos(q.th), vd = dx * Math.cos(q.th) - dz * Math.sin(q.th);
        if (roam.world.projeter(hitEnt.c.passant.k, vs * 7, vd * 7, 3.2)) { roam.crime(0.4); roam.gagner(50); }
      } else {
        if (cr && !cr.on) cr.setMode(true);
        const q = roam.gun.proche(hx, hz, roam.indice);
        roam.gun.avarie(hitEnt, { x: hx, y: hy, z: hz }, roam.recaler(q.s), q.d, 26);
      }
    } else {
      const q = roam.gun.proche(hx, hz, roam.indice);
      const vs = dx * Math.sin(q.th) + dz * Math.cos(q.th), vd = dx * Math.cos(q.th) - dz * Math.sin(q.th);
      roam.gun.mobilier({ x: hx, y: hy, z: hz }, roam.recaler(q.s), q.d, vs, vd);
    }
  }

  // Triggered once when DBZ Kamehameha transitions from CHARGE -> HA!! Release
  _unleashKame(roam) {
    const j = roam.j, K = this.kame, O = roam.obst, cr = roam.crash;
    const cp = Math.cos(K.pitch), dx = Math.sin(K.yaw) * cp, dy = Math.sin(K.pitch), dz = Math.cos(K.yaw) * cp;
    K.phase = 'fire'; K.t = 0; K.dur = 1.60;
    K.ox = j.x + dx * 0.9; K.oy = j.y + 1.32; K.oz = j.z + dz * 0.9;
    K.dx = dx; K.dy = dy; K.dz = dz;
    // Raymarch to find main beam impact range (20m .. 108m)
    let len = 105;
    for (let t = 6; t <= 105; t += 2) {
      const px = K.ox + dx * t, py = K.oy + dy * t, pz = K.oz + dz * t;
      if (py <= Math.max(0, O.haut(px, pz, 0.3, 999)) + 0.1) { len = Math.max(24, t); break; }
    }
    K.len = len;
    const ex = K.ox + dx * Math.min(len, 65), ez = K.oz + dz * Math.min(len, 65);
    const mx = K.ox + dx * (len * 0.45), mz = K.oz + dz * (len * 0.45);
    // Destroy ~10% of the visible city area including buildings along the beam path
    roam.ville.destroyZone(ex, ez, 44);
    roam.ville.destroyZone(mx, mz, 30);
    // Screen flash & dramatic roar
    this._synth('kame_fire', roam);
    const flash = this.dbzFx.querySelector('.dbz-flash'), call = this.dbzFx.querySelector('.dbz-call');
    flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
    call.textContent = 'HA!! — KAMEHAMEHA!!';
    call.className = 'dbz-call on fire';
    roam.bosse = 1.25;
    // Detonate massive chain blasts along the beam path (destroys cars, bikes, props, NPCs)
    if (cr && !cr.on) cr.setMode(true);
    for (const frac of [0.28, 0.62, 0.95]) {
      const bx = K.ox + dx * (len * frac), bz = K.oz + dz * (len * frac);
      roam.gun.blast(bx, 0.6, bz, 28, 2.4, true);
    }
    // Clear pedestrians, NPCs & sports actors along a massive 46m swath
    for (const c of roam.cibles()) {
      const dLine = Math.abs((c.x - K.ox) * (-dz) + (c.z - K.oz) * dx);
      const along = (c.x - K.ox) * dx + (c.z - K.oz) * dz;
      const dRad = Math.hypot(c.x - ex, c.z - ez);
      if ((along > 0 && along < len + 18 && dLine < 18) || dRad < 42) {
        if (c.passant) {
          const q = roam.gun.proche(c.x, c.z, roam.indice);
          if (roam.world.projeter(c.passant.k, (c.x - ex) * 0.6, (c.z - ez) * 0.6, 5.5)) roam.gagner(75);
        } else {
          roam.blesser(c, 500, dx, dz, 6.0);
        }
      }
    }
    // If player's parked auto / moto is caught far down the beam, wreck it too!
    for (const [v, isMoto] of [[roam.auto, false], [roam.moto, true]]) {
      const d = Math.hypot(v.x - ex, v.z - ez);
      if (d < 36 && Math.hypot(v.x - j.x, v.z - j.z) > 6 && !v.wrecked) {
        if (!isMoto && v.crashBody) v.crashBody.hp = 0; else if (isMoto) v.hp = 0;
        roam.wreckVehicle(v, isMoto);
      }
    }
    roam.crime(3.0);
    roam.dire(['KAMEHAMEHA!! Yavatmal ka 10% hissa tabah ho gaya, bhau!!']);
  }

  step(dt, roam) {
    this.fireCool = Math.max(0, this.fireCool - dt);
    const j = roam.j;
    // Cash stashes pickup
    for (const s of this.stashes) {
      if (s.cool > 0) { s.cool = Math.max(0, s.cool - dt); continue; }
      if (roam.actif && !roam.horsJeu() && j && j.y < 4 && Math.hypot(j.x - s.x, j.z - s.z) < 2.8) {
        s.cool = 45;
        roam.gagner(s.val);
        roam.fx('carillon', { gain: 0.7, rate: 1.25 });
        roam.dire([`₹ ${s.val.toLocaleString('en-IN')} cash mil gaya! State Bank Chowk Armory pe spend kar!`]);
      }
    }
    // Bullet tracer lifetimes
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      this.bullets[i].t += dt;
      if (this.bullets[i].t > 0.16) this.bullets.splice(i, 1);
    }
    // RPG Rockets flight & detonation
    const O = roam.obst, ents = this.rockets.length ? roam.gun.entites() : null;
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const q = this.rockets[i];
      q.t += dt; q.v = Math.min(92, q.v + 55 * dt);
      if (q.lockKind && roam.forces) {
        const tg = q.lockKind === 'eheli' ? roam.forces.heli : roam.forces.tank;
        if (tg && !tg.departing) {
          const ty = q.lockKind === 'eheli' ? tg.y - 0.3 : (tg.hy || 0) + 1.1;
          const tx = tg.x - q.x, tdy = ty - q.y, tz = tg.z - q.z, tl = Math.hypot(tx, tdy, tz) || 1;
          q.dx = lerp(q.dx, tx / tl, 1 - Math.exp(-dt * 7.5));
          q.dy = lerp(q.dy, tdy / tl, 1 - Math.exp(-dt * 7.5));
          q.dz = lerp(q.dz, tz / tl, 1 - Math.exp(-dt * 7.5));
          const ql = Math.hypot(q.dx, q.dy, q.dz) || 1; q.dx /= ql; q.dy /= ql; q.dz /= ql;
        }
      }
      q.x += q.dx * q.v * dt; q.y += q.dy * q.v * dt; q.z += q.dz * q.v * dt;
      if (roam.crash) {
        roam.crash.gNow = Math.max(0, O.haut(q.x, q.z, 0.2, q.y + 0.3));
        roam.crash.fum(0, 2, q.x - q.dx * 0.9, q.y - q.dy * 0.9, q.z - q.dz * 0.9, (Math.random() - 0.5) * 0.8, 0.3, (Math.random() - 0.5) * 0.8, 1.1, 0.22, 0.55, 0.55, 0.55, 0.5, 0.9);
      }
      let boom = q.t > q.maxT || q.y <= Math.max(0, O.haut(q.x, q.z, 0.15, 999)) + 0.08;
      if (!boom && roam.forces && roam.forces.heli && !roam.forces.heli.departing) {
        const eh = roam.forces.heli;
        if (Math.hypot(q.x - eh.x, q.y - eh.y, q.z - eh.z) < 5.2) boom = true;
      }
      if (!boom && ents) for (const en of ents) if (Math.hypot(q.x - en.x, q.z - en.z) < en.ray + 0.85 && q.y > en.y - 0.4 && q.y < en.y + en.h + 0.8) { boom = true; break; }
      if (boom) {
        this.rockets.splice(i, 1);
        roam.gun.blast(q.x, q.y, q.z, 12.5, 1.45, true);
      }
    }
    // Kamehameha state machine
    if (this.kame) {
      const K = this.kame;
      K.t += dt;
      if (K.phase === 'charge') {
        this.kameZoom = lerp(this.kameZoom, 0.72, 1 - Math.exp(-dt * 4));
        j.action = { type: 'kame_charge', t: K.t, dur: K.dur, fait: true };
        j.th = K.yaw; j.v = 0;
        if (roam.crash && Math.random() < dt * 28) {
          const a = Math.random() * 6.2832, rad = 1.6 + Math.random() * 2.2;
          roam.crash.gNow = roam.sup || 0;
          roam.crash.etinc(j.x + Math.sin(a) * rad, j.y + 0.3 + Math.random() * 1.4, j.z + Math.cos(a) * rad, -Math.sin(a) * 6, 0.8 + Math.random() * 2, -Math.cos(a) * 6, 1);
          if (Math.random() < 0.35) roam.crash.fum(2, 1, j.x + Math.sin(a) * 1.8, j.y + 0.2, j.z + Math.cos(a) * 1.8, Math.sin(a) * 4, 0.9, Math.cos(a) * 4, 0.8, 0.35, 0.5, 0.55, 0.6, 0.3, 1.2);
        }
        if (K.t >= K.dur) this._unleashKame(roam);
      } else if (K.phase === 'fire') {
        this.kameZoom = lerp(this.kameZoom, 1.38, 1 - Math.exp(-dt * 7));
        j.action = { type: 'kame_fire', t: K.t, dur: K.dur, fait: true };
        j.th = K.yaw; j.v = 0;
        if (roam.crash && Math.random() < dt * 32) {
          const f = Math.random() * K.len, bx = K.ox + K.dx * f, by = Math.max(0.4, K.oy + K.dy * f), bz = K.oz + K.dz * f;
          roam.crash.gNow = 0;
          roam.crash.fum(3, 2, bx + (Math.random() - 0.5) * 8, by + Math.random() * 3, bz + (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, 3 + Math.random() * 4, (Math.random() - 0.5) * 4, 1.8, 0.75, 0.06, 0.06, 0.08, 1.2, 0.9, 0.3);
        }
        if (K.t >= K.dur) {
          this.kame = null;
          j.action = null;
          this.dbzFx.querySelector('.dbz-call').className = 'dbz-call';
        }
      }
    } else {
      this.kameZoom = lerp(this.kameZoom, 1, 1 - Math.exp(-dt * 5));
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

  draw(setCommon, origin, roam, time) {
    const gl = this.gl, ox = origin.x, oz = origin.z;
    // 1. Opaque meshes: cash bundles, hero rockets, held weapons
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    for (const s of this.stashes) {
      if (s.cool > 0) continue;
      matSRT(s.x - ox, 0.25 + 0.10 * Math.sin(time * 3.2), s.z - oz, time * 1.8, 0, 1, 1, 1, this.m);
      this._drawSolid(this.meshes.cash, this.m, setCommon);
    }
    for (const q of this.rockets) {
      matSRT(q.x - ox, q.y, q.z - oz, Math.atan2(q.dx, q.dz), -Math.asin(clamp(q.dy, -1, 1)), 1.3, 1.3, 1.3, this.m);
      this._drawSolid(this.meshes.rocket, this.m, setCommon);
    }
    if (roam.actif && roam.mode === 'pied' && !roam.horsJeu() && this.active !== 'fist' && this.active !== 'kame' && roam.j && roam.j.P) {
      const j = roam.j, P = j.P, c = Math.cos(j.th), s = Math.sin(j.th);
      const hx = P[27], hy = P[28], hz = P[29], ex = P[24], ey = P[25], ez = P[26];
      const wp = [j.x - ox + c * hx + s * hz, (j.y || 0) + (j.alt || 0) + hy, j.z - oz - s * hx + c * hz];
      if (this.active === 'knife') {
        let ux = hx - ex, uy = hy - ey, uz = hz - ez; const ul = Math.hypot(ux, uy, uz) || 1;
        ux /= ul; uy /= ul; uz /= ul;
        const fx = c * ux + s * uz, fy = uy, fz = -s * ux + c * uz;
        matSRT(wp[0], wp[1], wp[2], Math.atan2(fx, fz), -Math.asin(clamp(fy, -1, 1)) - 1.2, 1.15, 1.15, 1.15, this.m);
        this._drawSolid(this.meshes.knife, this.m, setCommon);
      } else if (this.active === 'gun') {
        matSRT(wp[0], wp[1], wp[2], j.th, 0, 1.15, 1.15, 1.15, this.m);
        this._drawSolid(this.meshes.gun, this.m, setCommon);
      } else if (this.active === 'rpg') {
        const sx = j.x - ox + c * 0.24 + s * 0.08, sy = (j.y || 0) + (j.alt || 0) + 1.44, sz = j.z - oz - s * 0.24 + c * 0.08;
        matSRT(sx, sy, sz, j.th, 0, 1.1, 1.1, 1.1, this.m);
        this._drawSolid(this.meshes.rpg, this.m, setCommon);
      }
    }

    // 2. Additive glowing overlays: store rings, cash halos, bullets, DBZ Kamehameha orb + aura + beam!
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);

    // State Bank Chowk Armoury entrance glowing rings
    {
      const pulse = 1.0 + 0.14 * Math.sin(time * 3.5);
      matSRT(ARMOURY.doorX - ox, 0.08, ARMOURY.doorZ - oz, time * 0.9, 0, 1.6 * pulse, 1, 1.6 * pulse, this.m);
      this._drawGlow(this.meshes.ring, this.m, [0.15, 0.85, 1.0], 0.55, setCommon);
    }
    // Cash stash rings
    for (const s of this.stashes) {
      if (s.cool > 0) continue;
      matSRT(s.x - ox, 0.08, s.z - oz, -time * 1.4, 0, 0.72, 1, 0.72, this.m);
      this._drawGlow(this.meshes.ring, this.m, [0.3, 1.0, 0.4], 0.45, setCommon);
    }
    // Gun bullet tracers
    for (const b of this.bullets) {
      const dx = b.x1 - b.x0, dy = b.y1 - b.y0, dz = b.z1 - b.z0, L = Math.hypot(dx, dy, dz) || 1;
      matSRT(b.x0 - ox, b.y0, b.z0 - oz, Math.atan2(dx, dz), -Math.asin(clamp(dy / L, -1, 1)), 0.03, 0.03, L, this.m);
      this._drawGlow(this.meshes.cyl, this.m, [1.0, 0.75, 0.2], 1.0 - b.t / 0.16, setCommon);
    }
    // DBZ Kamehameha Charge & Beam VFX!
    if (this.kame && roam.j) {
      const K = this.kame, j = roam.j;
      if (K.phase === 'charge') {
        const u = clamp(K.t / K.dur, 0, 1), rad = 0.08 + 0.48 * Math.pow(u, 0.8);
        // Glowing ki orb cupped right at right hip / hands
        const c = Math.cos(K.yaw), s = Math.sin(K.yaw);
        const kx = j.x - ox + c * 0.28 - s * 0.16, ky = (j.y || 0) + 0.96, kz = j.z - oz - s * 0.28 - c * 0.16;
        matSRT(kx, ky, kz, 0, 0, rad * 1.45, rad * 1.45, rad * 1.45, this.m);
        this._drawGlow(this.meshes.sphere, this.m, [0.12, 0.68, 1.0], 0.45 + 0.35 * Math.sin(time * 28), setCommon);
        matSRT(kx, ky, kz, 0, 0, rad * 0.78, rad * 0.78, rad * 0.78, this.m);
        this._drawGlow(this.meshes.sphere, this.m, [0.85, 0.97, 1.0], 0.95, setCommon);
        // Golden/cyan ki rings rising around player
        for (let r = 0; r < 3; r++) {
          const ph = (time * 2.4 + r * 0.33) % 1;
          matSRT(j.x - ox, (j.y || 0) + 0.15 + ph * 1.9, j.z - oz, time * (4 + r), 0, (1.1 - ph * 0.4) * 1.4, 1.4, (1.1 - ph * 0.4) * 1.4, this.m);
          this._drawGlow(this.meshes.ring, this.m, r === 0 ? [1.0, 0.85, 0.18] : [0.22, 0.85, 1.0], (1 - ph) * 0.75, setCommon);
        }
      } else if (K.phase === 'fire') {
        const u = clamp(K.t / K.dur, 0, 1), fade = u < 0.75 ? 1.0 : (1.0 - u) / 0.25;
        const yaw = Math.atan2(K.dx, K.dz), pit = -Math.asin(clamp(K.dy, -1, 1));
        const rBeam = (1.35 + 0.25 * Math.sin(time * 40)) * fade;
        // Outer cyan Kamehameha sheath + blazing white core cylinder
        matSRT(K.ox - ox, K.oy, K.oz - oz, yaw, pit, rBeam, rBeam, K.len, this.m);
        this._drawGlow(this.meshes.cyl, this.m, [0.08, 0.65, 1.0], 0.68 * fade, setCommon);
        matSRT(K.ox - ox, K.oy, K.oz - oz, yaw, pit, rBeam * 0.46, rBeam * 0.46, K.len, this.m);
        this._drawGlow(this.meshes.cyl, this.m, [0.85, 0.98, 1.0], 0.98 * fade, setCommon);
        // Muzzle blast sphere + distant impact energy dome!
        matSRT(K.ox - ox, K.oy, K.oz - oz, 0, 0, rBeam * 1.4, rBeam * 1.4, rBeam * 1.4, this.m);
        this._drawGlow(this.meshes.sphere, this.m, [0.3, 0.9, 1.0], 0.85 * fade, setCommon);
        const ix = K.ox + K.dx * K.len - ox, iy = K.oy + K.dy * K.len, iz = K.oz + K.dz * K.len - oz;
        const impR = (6 + 18 * Math.min(1, u * 3)) * fade;
        matSRT(ix, iy, iz, 0, 0, impR, impR * 0.7, impR, this.m);
        this._drawGlow(this.meshes.sphere, this.m, [0.15, 0.78, 1.0], 0.55 * fade, setCommon);
      }
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
}
