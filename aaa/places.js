// Where the street life has its fixed places: paan stalls, the petrol pump, the kitchen of the free meal, a shop with a television, the police.
// Measured in the running town (no wall, tree or pole within reach). s: metres along the road, e: side, d: metres from the middle.
import { MAP } from '../src/mapdata.js';
import { along } from './props.js';

//            what          s     e   d     how much of the ground it keeps to itself (half length along the road, half depth)
export const SITES = [
  ['paan',         864,  1, 9.55, 2.6, 1.7], ['paan',  604,  1, 9.55, 2.6, 1.7], ['paan', 1256,  1, 9.55, 2.6, 1.7], ['paan', 2256, 1, 9.55, 2.6, 1.7], ['paan', 2832, 1, 9.55, 2.6, 1.7], ['paan', 1684, 1, 9.55, 2.6, 1.7],
  ['tent_maha',    904, -1, 9.35, 4.2, 2.9], ['tent_vivah', 2212,  1, 9.35, 4.2, 2.6],
  ['tv',           628,  1, 10.2, 2.6, 2.8], ['chowki',    2312, -1, 9.20, 3.2, 2.4], ['pump',      2880,  1, 17,   8.5, 9],
].map(([k, s, e, d, w, h], id) => { const a = along(s, -d * e, 1), th = Math.atan2(Math.cos(a.yaw) * -e, Math.sin(a.yaw) * e); return { k, id, s, e, d, w, h, x: a.x, z: a.z, y: d < 10.9 && d > 7.6 ? 0.17 : 0.02, yaw: th, road: a.yaw }; });
export const BUMPS = [700, 1330, 1980, 2420];      // speed breakers, over both carriageways, with their signs
export const CHOWKS = MAP.junctions.map((j) => ({ s: j[0], name: j[j.length - 1] })).filter((j) => /Tiranga|State Bank|Sanvidhan|Head Post/.test(j.name));      // where somebody directs the traffic
// is this spot taken by one of them (for props.js, which then puts nothing there)
export function reserved(x, z) { for (const p of SITES) { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.road), n = Math.sin(p.road); if (Math.abs(dx * n + dz * c) < p.w && Math.abs(dx * c - dz * n) < p.h) return true; } return false; }
// a point of a place: u to the side (as seen from the street: to the right), v towards the street
export const spot = (p, u, v, o = {}) => { const c = Math.cos(p.yaw), n = Math.sin(p.yaw); o.x = p.x + u * c + v * n; o.z = p.z + v * c - u * n; o.y = p.y; return o; };

// how they behave when they are hit (breakables.js), and what of them is solid: [u, v, half width, half depth, top, base]
export const SPECS = {
  paan: { nom: 'Paan thela', m: 190, vMin: 3.2, pts: 700, perte: 0.09, mat: 'bois' }, tent_maha: { nom: 'Mandap', m: 260, vMin: 4, pts: 900, perte: 0.10, mat: 'toile' }, tent_vivah: { nom: 'Wedding gate', m: 220, vMin: 4, pts: 900, perte: 0.10, mat: 'toile' }, degh: { nom: 'Kitchen', m: 240, vMin: 3.5, pts: 500, perte: 0.09, mat: 'metal' },
  tv: { nom: 'Television', m: 30, vMin: 1.2, pts: 500, perte: 0.02, mat: 'bois' }, chowki: { nom: 'Police chowki', m: 1500, vMin: 14, pts: 1500, perte: 0.4, mat: 'metal' }, booth: { nom: 'Traffic booth', m: 160, vMin: 3, pts: 400, perte: 0.06, mat: 'metal' }, barrier: { nom: 'Police barrier', m: 24, vMin: 1, pts: 200, perte: 0.02, mat: 'metal' }, bumpsign: { nom: 'Road sign', m: 14, vMin: 1, pts: 90, perte: 0.01, mat: 'metal' },
};
export const BOXES = {
  paan: [[0, 0.05, 0.92, 0.52, 2.4, 0]], tent_maha: [-2.7, 2.7].flatMap((x) => [-1.9, 1.9].map((z) => [x, z, 0.08, 0.08, 2.6, 0])), tent_vivah: [-2.7, 2.7].flatMap((x) => [-1.9, 1.9].map((z) => [x, z, 0.08, 0.08, 2.6, 0])), degh: [[0, 0.75, 1.5, 0.30, 0.80, 0], [-0.7, -0.35, 1.25, 0.4, 0.85, 0]],
  tv: [[0, 0, 0.75, 0.30, 1.0, 0]], chowki: [[0, 0, 1.2, 1.0, 2.7, 0]], booth: [[0, 0, 0.62, 0.62, 0.34, 0], [0, -0.52, 0.06, 0.06, 2.7, 0]], barrier: [[0, 0, 1.0, 0.16, 1.15, 0]], bumpsign: [[0, 0, 0.09, 0.09, 2.3, 0]],
  pump: [[0, -5.5, 3.05, 1.12, 3.14, 0], [0, 0, 6.0, 3.2, 4.95, 4.33], ...[-3.4, 3.4].flatMap((x) => [[x, 0, 1.5, 0.62, 0.18, 0], [x, 0, 0.24, 0.24, 4.3, 0], [x - 0.92, 0, 0.40, 0.30, 2.1, 0], [x + 0.92, 0, 0.40, 0.30, 2.1, 0]])],
};
// stretches of footpath with nothing on them, for whoever turns up: s, the sign is the side
export const FREE = [16, -36, 56, -64, 84, 116, -132, 152, -168, 188, 216, -240, 256, -276, 304, -312, 332, -340, 364, -376, 392, 420, -424, -452, 456, -480, 492, 524, -540, 568, -580, 596, -608, 624, -780, 804, -812, 832, -860, 876, -888, -916, 920, 948, -952, -984, 988, -1028, 1044, 1072, -1072, 1100, -1100, -1132, 1136, -1160, 1168, -1196, 1204, 1248, 1284, -1292, 1316, -1324, 1352, -1356, 1388, -1392, 1416, -1424, 1444, 1476, -1492, 1512, -1540, 1548, -1568, 1576, -1604, 1612, -1632, 1644, -1664, 1680, 1712, -1712, -1744, 1760, -1772, 1816, -1836, 1860, -1868, 1896, -1896, -1924, 1928, -1956, 1960, -1984, 1988, -2012, 2024, -2048, 2064, -2076, 2092, -2108, 2132, -2152, 2160, 2192, -2196, 2224, -2224, -2252, 2256, -2280, 2304, -2312, 2336, -2364, 2368, 2400, -2400, -2432, 2436, -2464, 2468, -2492, 2508, -2520, 2536, -2548, 2568, -2604, 2620, 2668, -2672, -2700, 2704, -2728, 2744, -2756, 2772, -2792, 2804, -2828, 2836, -2856, 2872, -2904, 2912, -2940, 2952];

// a place with its own axes (the same as in blender/famous.py): at() to the town, back() from it
export const frame = (a, X, Z) => { const c = Math.cos(a), s = Math.sin(a); return { a, X, Z, at: (x, z) => [X + x * c + z * s, Z - x * s + z * c], back: (x, z) => { x -= X; z -= Z; return [x * c - z * s, x * s + z * c]; } }; };
export const SC = frame(-0.119, 241, 196), AZ = frame(-0.157, -565, -570.5), AK = frame(-0.157, -638.5, -589), WK = frame(-0.157, -637, -555), PD = frame(0, 234, -508.2);
// swept every morning: no dry grass and no twigs grow or lie on Azad Maidan, in the school yard, round the akhada and before the workshop
const SWEPT = [[AZ, -42, 42, -46, 40], [SC, -31.6, 43.6, -30.6, 39.2], [AK, -8, 8, -8, 9], [WK, -8, 8, -4.5, 9]];
export const sweptAt = (x, z) => SWEPT.some(([f, x0, x1, z0, z1]) => { if (Math.abs(x - f.X) > 70 || Math.abs(z - f.Z) > 70) return false; const [u, v] = f.back(x, z); return u > x0 && u < x1 && v > z0 && v < z1; });
export const SPOT = { stall: [4, 31.6], stove: [-0.6, 32.6], kadhai: [0, 0], cotton: [27, 6] };      // on Azad Maidan, in its own axes
export const MARKS = [['Chiwda, Azad Maidan', ...AZ.at(4, 34.5), 'chiwda'], ['Free Methodist English School', ...SC.at(38, -1.3), 'school'], ['Hanuman Akhada', ...AK.at(0, 6.4), 'akhada'], ['Clay modeller', ...WK.at(0, 5), 'clay'], ['Durga pandal', ...PD.at(0, 5), 'durga']];
