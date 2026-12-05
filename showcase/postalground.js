// The Postal Ground (Samata Maidan), rebuilt in detail for the realism showcase, on the game's own layout (src/ville.js, buildMaidan):
//  - the stepped concrete gallery round the south end: six steps, chamfered nosings, painted risers, aisles with steel hand-rails,
//    a plastered back wall with coping and drain spouts;
//  - the north entrance: plastered piers with mouldings, terracotta caps and globe lamps, a lintel board "समता मैदान", two iron gate
//    leaves, stepped wing walls;
//  - the cream ceremonial arch on B. C. Mor Marg with its curved crown and board;
//  - the Republic Day flag platform with its mast and a cloth tricolour, the stage with a tin roof;
//  - four floodlight masts with lamp heads, two football goals with nets, a cricket pitch with creases and stumps, the practice nets,
//    the heavy roller.
// Everything is merged per material. Game coordinates: x = west, z = north; W(e, n) = (-e, n) as in the game.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W = (e, n) => [-e, n];
const LIN = (h) => new THREE.Color(h);

// a collector of geometries per material key, each placed with a frame (x, z, heading a, base y)
class Kit {
  constructor() { this.parts = {}; this.solids = []; }
  add(key, geo, x, y, z, a, uvScale = 0) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (uvScale) { const uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const u = ay > 0.7 ? p.getX(i) : ax > 0.7 ? p.getZ(i) : p.getX(i), v = ay > 0.7 ? p.getZ(i) : p.getY(i); uv.setXY(i, u / uvScale, v / uvScale); } }
    g.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(a)));
    (this.parts[key] || (this.parts[key] = [])).push(g);
    return g;
  }
  // a box in a frame: (cx, y0, cz) local, w along local x, h up, d along local z; uv in metres / s
  box(key, F, cx, y0, cz, w, h, d, s = 2.5) {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(cx, y0 + h / 2, cz);
    return this.add(key, g, F.x, F.y || 0, F.z, F.a, s);
  }
  cyl(key, F, cx, y0, cz, r0, r1, h, seg = 12, s = 1.5) {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.translate(cx, y0 + h / 2, cz);
    return this.add(key, g, F.x, F.y || 0, F.z, F.a, s);
  }
  mesh(scene, mats, noShadow = new Set()) {
    for (const [k, list] of Object.entries(this.parts)) {
      const g = mergeGeometries(list); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mats[k] || mats.plaster); m.castShadow = !noShadow.has(k); m.receiveShadow = true; scene.add(m);
    }
  }
}
const frame = (x, z, a, y = 0) => ({ x, z, a, y });
const pt = (F, lx, lz) => [F.x + Math.cos(F.a) * lx + Math.sin(F.a) * lz, F.z - Math.sin(F.a) * lx + Math.cos(F.a) * lz];

// signs drawn on canvases
function signTex(lines, bg, ink, w = 1024, h = 220) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, bg[0]); grad.addColorStop(1, bg[1]); g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach(([t, px, y]) => { g.font = `700 ${px}px "Nirmala UI", "Noto Sans Devanagari", Mangal, sans-serif`; let s = px; while (g.measureText(t).width > w - 60 && s > 10) { s -= 2; g.font = `700 ${s}px "Nirmala UI", "Noto Sans Devanagari", Mangal, sans-serif`; } g.fillText(t, w / 2, y * h); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function flagTex() {
  const c = document.createElement('canvas'); c.width = 600; c.height = 400; const g = c.getContext('2d');
  [['#ff9933', 0], ['#ffffff', 1], ['#138808', 2]].forEach(([col, i]) => { g.fillStyle = col; g.fillRect(0, i * 400 / 3, 600, 400 / 3 + 1); });
  g.strokeStyle = '#000080'; g.lineWidth = 4; g.beginPath(); g.arc(300, 200, 56, 0, 6.283); g.stroke();
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.beginPath(); g.moveTo(300, 200); g.lineTo(300 + Math.cos(a) * 56, 200 + Math.sin(a) * 56); g.lineWidth = 2; g.stroke(); }
  g.fillStyle = '#000080'; g.beginPath(); g.arc(300, 200, 9, 0, 6.283); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function netTex(cell = 8) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#fff'; g.lineWidth = 1.6;
  for (let i = 0; i <= 64; i += cell) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function pitchTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#9c8463'; g.fillRect(0, 0, 128, 1024);      // rolled, dry soil: only a little lighter than the field
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60},${70 + Math.random() * 40},${40 + Math.random() * 30},${Math.random() * 0.25})`; g.fillRect(Math.random() * 128, Math.random() * 1024, 2 + Math.random() * 4, 2 + Math.random() * 4); }
  g.fillStyle = 'rgba(245,242,232,0.95)';
  for (const y of [1024 * 0.06, 1024 * 0.94]) { g.fillRect(4, y - 2, 120, 4); }
  for (const y of [1024 * 0.12, 1024 * 0.88]) { g.fillRect(4, y - 2, 120, 4); g.fillRect(14, y - 50, 3, 100); g.fillRect(111, y - 50, 3, 100); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// a solid list for the infill / props to keep clear of: [x, z, angle, half w, half d]
export function buildPostalGround(scene, mats) {
  const K = new Kit();
  const CREAMP = 'plaster', RISER = 'riser', TREAD = 'tread', COPE = 'coping', METAL = 'steel', WHITE = 'whitePaint';

  // ---------------------------------------------------------------- the stepped gallery round the south end
  const arc = [W(-55, -52), W(-45, -66), W(-31, -76), W(-15, -83), W(0, -86), W(13, -84)], c0 = W(0, -5);
  for (let k = 0; k < arc.length - 1; k++) {
    const a = arc[k], b = arc[k + 1], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    if (Math.sin(ang) * (c0[0] - mx) + Math.cos(ang) * (c0[1] - mz) < 0) ang += Math.PI;
    const F = frame(mx, mz, ang), L = len + 0.75;
    for (let t = 0; t < 6; t++) {
      const z = t < 5 ? 2.4 - t * 0.82 : -2.02, d = t < 5 ? 0.88 : 1.48, h = 0.42 * (t + 1);
      K.box(t % 2 ? 'riser2' : RISER, F, 0, -0.1, z, L, h - 0.06, d);                                      // the body, painted riser on its face
      K.box(TREAD, F, 0, h - 0.16, z - 0.02, L + 0.02, 0.1, d + 0.06, 2);              // the concrete tread with a small nosing
      K.box('dark', F, 0, h - 0.17, z + d / 2 + 0.03, L, 0.025, 0.02, 1);              // shadow line under the nosing
    }
    K.box(CREAMP, F, 0, -0.1, -2.75, len + 1.4, 3.8, 0.6, 3);                            // the back wall
    K.box(COPE, F, 0, 3.7, -2.75, len + 1.45, 0.18, 0.72, 2);
    for (let p = -len / 2; p <= len / 2; p += 4.2) K.box(CREAMP, F, p, 3.7, -2.75, 0.5, 0.45, 0.62, 3);      // parapet piers
    for (let p = -len / 2 + 2; p < len / 2; p += 7) K.cyl(METAL, { ...F }, p, 3.2, -2.35, 0.05, 0.05, 0.08, 8);   // drain spouts
    // an aisle in the middle of each segment: a steel hand-rail climbing the steps
    const rx = 0;
    for (const s of [-0.55, 0.55]) {
      const p0 = [rx + s, 0.42 + 0.9, 2.75], p1 = [rx + s, 2.52 + 0.9, -1.0], dir = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), l = dir.length();
      const g = new THREE.CylinderGeometry(0.03, 0.03, l, 8); g.rotateX(Math.PI / 2);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize()); g.applyQuaternion(q);
      g.translate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2); K.add(METAL, g, F.x, 0, F.z, F.a);
      for (let t = 0; t <= 4; t++) { const zz = 2.75 - t * 0.94, yy = 0.42 * (t + 1); K.cyl(METAL, F, rx + s, yy - 0.06, zz, 0.025, 0.025, 0.95, 6); }
    }
    K.solids?.push([mx, mz, ang, len / 2 + 0.7, 3.3]);
  }

  // ---------------------------------------------------------------- the north entrance (gate)
  {
    const F = frame(-17.5, 66.15, Math.atan2(-1.7, 15));
    for (const s of [-1, 1]) {
      K.box('stone', F, s * 4.1, 0, 0, 0.95, 0.45, 0.95, 1.5);                              // plinth
      K.box(CREAMP, F, s * 4.1, 0.45, 0, 0.7, 4.45, 0.7, 2.5);                              // shaft
      for (const y of [1.2, 3.1]) K.box(COPE, F, s * 4.1, y, 0, 0.78, 0.1, 0.78, 1);       // moulding bands
      K.box(COPE, F, s * 4.1, 4.9, 0, 0.92, 0.2, 0.92, 1.5);                                // cap
      K.cyl(CREAMP, F, s * 4.1, 5.1, 0, 0.12, 0.08, 0.2, 10);
      K.add('lampGlobe', new THREE.SphereGeometry(0.26, 18, 12).translate(s * 4.1, 5.52, 0), F.x, 0, F.z, F.a);
    }
    K.box(COPE, F, 0, 3.72, 0, 8.4, 1.0, 0.44, 2);                                          // the lintel
    K.add('gateSign', new THREE.PlaneGeometry(4.8, 0.78).translate(0, 4.22, 0.235), F.x, 0, F.z, F.a);
    K.add('gateSign', new THREE.PlaneGeometry(4.8, 0.78).rotateY(Math.PI).translate(0, 4.22, -0.235), F.x, 0, F.z, F.a);
    // the two iron gate leaves, half open
    for (const s of [-1, 1]) {
      const leaf = new THREE.PlaneGeometry(3.5, 2.2); leaf.translate(s * 1.75, 1.15, 0); leaf.rotateY(-s * 0.55); leaf.translate(s * 3.6, 0, 0.1);
      K.add('gateIron', leaf, F.x, 0, F.z, F.a, 0.5);
      const rail = new THREE.BoxGeometry(3.5, 0.06, 0.05); rail.translate(s * 1.75, 2.28, 0); rail.rotateY(-s * 0.55); rail.translate(s * 3.6, 0, 0.1); K.add('iron', rail, F.x, 0, F.z, F.a);
      const rail2 = new THREE.BoxGeometry(3.5, 0.06, 0.05); rail2.translate(s * 1.75, 0.1, 0); rail2.rotateY(-s * 0.55); rail2.translate(s * 3.6, 0, 0.1); K.add('iron', rail2, F.x, 0, F.z, F.a);
    }
    // stepped wing walls into the compound wall
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) { const wx = s * (4.76 + i * 0.82), wh = 2.6 - i * 0.35; K.box(CREAMP, F, wx, -0.1, 0, 0.86, wh + 0.1, 0.42); K.box(COPE, F, wx, wh, 0, 0.9, 0.12, 0.5, 1); }
      K.box(CREAMP, F, s * 7.55, -0.1, 0, 0.52, 1.9, 0.52); K.box(COPE, F, s * 7.55, 1.8, 0, 0.62, 0.12, 0.62, 1);
    }
  }

  // ---------------------------------------------------------------- the cream ceremonial arch on B. C. Mor Marg
  {
    const F = frame(-66, 14, -1.966), span = 5.6, ph = 3.5, rise = 0.9;
    for (const s of [-1, 1]) {
      const x = s * (span / 2 + 0.45);
      K.box(COPE, F, x, 0, 0, 1.0, 0.5, 1.1, 1.5);
      K.box(CREAMP, F, x, 0.5, 0, 0.78, ph - 0.5, 0.88);
      for (const y of [ph * 0.62, ph]) K.box(COPE, F, x, y, 0, 1.02, 0.16, 1.12, 1);
      K.box(CREAMP, F, x, ph + 0.16, 0, 0.82, rise * 0.55 + 0.9, 0.88);
      K.add('saffron', new THREE.SphereGeometry(0.32, 16, 10).translate(x, ph + rise * 0.55 + 1.38, 0), F.x, 0, F.z, F.a);
      K.box(CREAMP, F, s * 4.7, 0, 0, 1.5, 2.3, 0.4); K.box(COPE, F, s * 4.7, 2.3, 0, 1.7, 0.18, 0.55, 1);
    }
    // the curved crown: an extruded arch band
    const sh = new THREE.Shape(); const N = 24;
    for (let i = 0; i <= N; i++) { const x = -span / 2 - 0.1 + (span + 0.2) * i / N, y = ph + rise * (1 - (2 * x / span) ** 2); i ? sh.lineTo(x, y + 1.05) : sh.moveTo(x, y + 1.05); }
    for (let i = N; i >= 0; i--) { const x = -span / 2 - 0.1 + (span + 0.2) * i / N, y = ph + rise * (1 - (2 * x / span) ** 2); sh.lineTo(x, y); }
    const crown = new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }); crown.translate(0, 0, -0.35);
    K.add(CREAMP, crown, F.x, 0, F.z, F.a, 2.5);
    K.add('archSign', new THREE.PlaneGeometry(span * 0.72, span * 0.72 * 0.2).translate(0, ph + rise * 0.7, 0.4), F.x, 0, F.z, F.a);
    K.add('archSign', new THREE.PlaneGeometry(span * 0.72, span * 0.72 * 0.2).rotateY(Math.PI).translate(0, ph + rise * 0.7, -0.4), F.x, 0, F.z, F.a);
    K.box(CREAMP, F, 0, ph + rise + 1.0, 0, 3.2, 0.4, 0.7); K.box(CREAMP, F, 0, ph + rise + 1.4, 0, 1.8, 0.35, 0.6);
  }

  // ---------------------------------------------------------------- the flag platform and the stage
  {
    const F = frame(...W(4, 55), Math.PI);
    K.box('stone', F, 0, 0, 0, 3.6, 0.25, 3.6, 1.5); K.box('stone', F, 0, 0.25, 0, 3.0, 0.25, 3.0, 1.5); K.box(WHITE, F, 0, 0.5, 0, 1.9, 0.45, 1.9, 1.5);
    K.cyl(METAL, F, 0, 0.95, 0, 0.07, 0.04, 9.6, 12);
    K.add('saffron', new THREE.SphereGeometry(0.09, 10, 8).translate(0, 10.6, 0), F.x, 0, F.z, F.a);
    // the cloth flag, gently rippled
    const fg = new THREE.PlaneGeometry(2.4, 1.6, 24, 8), p = fg.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 1.2) / 2.4; p.setZ(i, Math.sin(u * 7.5 + p.getY(i) * 0.6) * 0.09 * u); p.setY(i, p.getY(i) - u * u * 0.12); }
    fg.computeVertexNormals(); fg.translate(1.24, 9.6, 0); K.add('flag', fg, F.x, 0, F.z, F.a);
  }
  {
    const F = frame(...W(53, 30), 2.0 - Math.PI);
    K.box('stone', F, 0, 0, 0, 9, 0.95, 5, 2); K.box(COPE, F, 0, 0.9, 0, 9.1, 0.08, 5.1, 2);
    K.box(CREAMP, F, 0, 0.95, -2.2, 9, 3.2, 0.3); for (const x of [-4.4, 4.4]) K.cyl(METAL, F, x, 0.95, 1.2, 0.09, 0.09, 3.2, 10);
    K.box('tin', F, 0, 4.15, -0.6, 9.6, 0.06, 3.9, 1.6);
    for (let i = 0; i < 4; i++) K.box('stone', F, -1.5 + i * 0.0, i * 0.24, 2.9 + i * -0.3, 2.4, 0.24, 0.3, 1);       // steps up to the stage
    K.add('stageSign', new THREE.PlaneGeometry(6.2, 1.06).translate(0, 2.4, -2.04), F.x, 0, F.z, F.a);
  }

  // ---------------------------------------------------------------- floodlights, goals, cricket
  const at = (e, n, a = 0.3) => frame(...W(e, n), a);
  for (const [e, n] of [[-40, 60], [52, 52], [-47, -34], [30, -68]]) {
    const F = at(e, n, Math.atan2(e, -n));
    K.box('stone', F, 0, 0, 0, 1.2, 0.5, 1.2, 1.5);
    K.cyl(METAL, F, 0, 0.5, 0, 0.2, 0.11, 15, 10);
    for (let y = 2; y < 15; y += 1.2) K.box('iron', F, 0.2, y, 0, 0.05, 0.05, 0.45, 1);             // climbing rungs
    K.box('iron', F, 0, 15.3, 0.25, 3.0, 1.6, 0.12, 1);                                             // the lamp frame
    for (const x of [-1.05, 0, 1.05]) for (const y of [15.65, 16.45]) { K.box('iron', F, x, y - 0.32, 0.45, 0.8, 0.64, 0.35, 1); K.add('flood', new THREE.PlaneGeometry(0.66, 0.5).translate(x, y, 0.635), F.x, 0, F.z, F.a); }
  }
  for (const [e, n, s] of [[-8, 42, 1], [22, -56, -1]]) {
    const F = at(e, n, s > 0 ? Math.PI - 0.3 : -0.3);
    for (const x of [-3.66, 3.66]) K.cyl(WHITE, F, x, 0, 0, 0.06, 0.06, 2.44, 10);
    const bar = new THREE.CylinderGeometry(0.06, 0.06, 7.44, 10); bar.rotateZ(Math.PI / 2); bar.translate(0, 2.44, 0); K.add(WHITE, bar, F.x, 0, F.z, F.a);
    // the net: back, top and sides
    K.add('net', new THREE.PlaneGeometry(7.32, 2.44).translate(0, 1.22, -1.6), F.x, 0, F.z, F.a, 0.8);
    K.add('net', new THREE.PlaneGeometry(7.32, 1.6).rotateX(Math.PI / 2).translate(0, 2.44, -0.8), F.x, 0, F.z, F.a, 0.8);
    for (const x of [-3.66, 3.66]) K.add('net', new THREE.PlaneGeometry(1.6, 2.44).rotateY(Math.PI / 2).translate(x, 1.22, -0.8), F.x, 0, F.z, F.a, 0.8);
  }
  { // the cricket pitch: 20 m of compacted, rolled soil with creases and stumps
    const F = at(-0.5, -4, 0.3);
    K.add('pitch', new THREE.PlaneGeometry(3.05, 22).rotateX(-Math.PI / 2).translate(0, 0.02, 0), F.x, 0, F.z, F.a);
    for (const zz of [-9.06, 9.06]) for (const x of [-0.11, 0, 0.11]) K.cyl('stumps', F, x, 0.02, zz, 0.018, 0.018, 0.71, 6);
  }
  { // the roller
    const F = at(40, 8, 1.1);
    const drum = new THREE.CylinderGeometry(0.5, 0.5, 1.6, 20); drum.rotateZ(Math.PI / 2); drum.translate(0, 0.5, 0); K.add('rust', drum, F.x, 0, F.z, F.a);
    for (const s of [-0.85, 0.85]) { const h = new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6); h.rotateX(-1.05); h.translate(s * 0.6, 0.95, 0.75); K.add('iron', h, F.x, 0, F.z, F.a); }
  }
  { // practice nets
    const F = at(-34, 30, 1.87);
    for (const x of [-4, 0, 4]) { K.add('net', new THREE.PlaneGeometry(14, 2.8).rotateY(Math.PI / 2).translate(x, 1.4, -7), F.x, 0, F.z, F.a, 0.8); for (const z of [-14, -7, 0]) K.cyl('iron', F, x, 0, z, 0.04, 0.04, 2.9, 6); }
    K.add('net', new THREE.PlaneGeometry(8, 2.8).translate(0, 1.4, -14), F.x, 0, F.z, F.a, 0.8);
  }

  // ---------------------------------------------------------------- materials for the new pieces
  const M = {
    ...mats,
    riser: mats.riser, tread: mats.tread, coping: mats.coping,
    dark: new THREE.MeshStandardNodeMaterial({ color: 0x2a2420, roughness: 0.9 }),
    steel: new THREE.MeshStandardNodeMaterial({ color: 0xb5b8bb, roughness: 0.3, metalness: 0.9 }),
    iron: new THREE.MeshStandardNodeMaterial({ color: 0x26282b, roughness: 0.5, metalness: 0.7 }),
    rust: new THREE.MeshStandardNodeMaterial({ color: 0x6b3a22, roughness: 0.7, metalness: 0.5 }),
    whitePaint: new THREE.MeshStandardNodeMaterial({ color: 0xf2f0ea, roughness: 0.45 }),
    saffron: new THREE.MeshStandardNodeMaterial({ color: 0xe8731c, roughness: 0.5 }),
    lampGlobe: new THREE.MeshStandardNodeMaterial({ color: 0xfaf6ec, roughness: 0.15, emissive: 0xfff3dc, emissiveIntensity: 0.25 }),
    flood: new THREE.MeshStandardNodeMaterial({ color: 0xf4f2ea, roughness: 0.1, emissive: 0xfff8e8, emissiveIntensity: 0.2 }),
    stumps: new THREE.MeshStandardNodeMaterial({ color: 0xd7b878, roughness: 0.6 }),
    gateIron: new THREE.MeshStandardNodeMaterial({ color: 0x1f2124, metalness: 0.7, roughness: 0.45, alphaMap: mats.railAlpha, alphaTest: 0.5, side: THREE.DoubleSide }),
    net: new THREE.MeshStandardNodeMaterial({ color: 0xf0f0ea, roughness: 0.8, alphaMap: netTex(), alphaTest: 0.5, side: THREE.DoubleSide }),
    pitch: new THREE.MeshStandardNodeMaterial({ map: pitchTex(), roughness: 0.95 }),
    flag: new THREE.MeshStandardNodeMaterial({ map: flagTex(), roughness: 0.8, side: THREE.DoubleSide }),
    gateSign: new THREE.MeshStandardNodeMaterial({ map: signTex([['समता मैदान', 120, 0.42], ['SAMATA MAIDAN · POSTAL GROUND', 40, 0.82]], ['#b6442a', '#8e3220'], '#fff6e4'), roughness: 0.5 }),
    archSign: new THREE.MeshStandardNodeMaterial({ map: signTex([['पोस्टल ग्राउंड', 110, 0.42], ['Postal Ground · Yavatmal', 46, 0.82]], ['#1d7a46', '#14663a'], '#ffffff'), roughness: 0.5 }),
    stageSign: new THREE.MeshStandardNodeMaterial({ map: signTex([['पोस्टल ग्राउंड, यवतमाळ', 100, 0.45], ['नगर परिषद, यवतमाळ', 50, 0.82]], ['#f2ead8', '#e4d8bf'], '#7a1d12'), roughness: 0.5 }),
  };
  K.mesh(scene, M, new Set(['net', 'pitch', 'gateSign', 'archSign', 'stageSign', 'flood', 'dark']));
  return K.solids;
}
