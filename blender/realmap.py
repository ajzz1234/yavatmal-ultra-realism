"""The real town: every building of Yavatmal round the maidan at its true place, with its true outline and its measured height.
  python blender/realmap.py <work dir> [picture.png]        -> aaa/realmap.js (read by aaa/fix.js before anything else looks at the map)
Sources (both by Google Research, CC BY 4.0): Open Buildings v3, outlines drawn from satellite pictures  https://sites.research.google/open-buildings/
and Open Buildings 2.5D Temporal, heights, June 2023                                                     https://sites.research.google/gr/open-buildings/temporal/
The work dir holds  ob.csv      the lines of v3/polygons_s2_level_4_gzip/3bd_buildings.csv.gz between 20.3840 N 78.1205 E and 20.4035 N 78.1400 E
                    ht/h0.npz   bands and transform of the height tile over the same ground (geotiffs/3bd3c_2023_06_30/tile_mNVHXNpu_VU.tif)
                    zones.json  solids of the places built by hand:  EMPTY=1 node blender/export_world.mjs <dir>  -> <dir>/solids.json
Every outline is cut into one to four upright boxes, the form the game walks, climbs and drives against, turned to face its street. Needs shapely and pyproj."""
import sys, os, json, csv, math, base64; S = sys.argv[1]; sys.path.insert(0, S + '/pip2')
import numpy as np, pyproj, shapely; from shapely import wkt, STRtree; from shapely.geometry import LineString, Polygon, Point, box as sbox; from shapely.affinity import affine_transform, translate, rotate; from shapely.ops import unary_union
R0 = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); s = open(R0 + '/src/mapdata.js').read(); M = json.loads(s[s.index('{'):s.rindex('}') + 1]); LM = M['lm']
LAT, LON, KX, KZ = 20.394415, 78.129098, 104345, 110700; X0, X1, Z0, Z1 = M['bounds']; SHIFT = (7.8, -1.3)      # the outlines against the streets of OpenStreetMap: least overlap (12 000 outlines, 743 streets)
def rect(x, z, a, w, d): c, k = math.cos(a), math.sin(a); return Polygon([(x + u * w / 2 * c + v * d / 2 * k, z - u * w / 2 * k + v * d / 2 * c) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
RT = np.array(M['route']).reshape(-1, 3); route = LineString(np.vstack([RT[:, :2], RT[:1, :2]])); roads = [(h, k, LineString([(f[i], f[i + 1]) for i in range(0, len(f), 2)])) for h, k, f in M['roads'] if len(f) > 3]
HAND = json.load(open(R0 + '/blender/landmarks.json')) if os.path.exists(R0 + '/blender/landmarks.json') else {}
# ---------------------------------------------------------------- what must stay clear
zones = [rect(q[0], q[1], q[2], q[3] * 2, q[4] * 2) for q in json.load(open(S + '/zones.json')) if q[2] is not None and min(q[3], q[4]) > .8 and q[5] > 2.1 and ((q[6] if len(q) > 6 else 0) or 0) < 1.5]
ground = Polygon([(M['ground'][i], M['ground'][i + 1]) for i in range(0, len(M['ground']), 2)])
KEEP = [rect(*q) for q in HAND.get('keep', [])]      # yards, forecourts and places of the street life
ZS = json.load(open(S + '/zones.json')); f_ = lambda k, x0, x1, z0, z1: Polygon([(LM[k][0] + x * math.cos(LM[k][2]) + z * math.sin(LM[k][2]), LM[k][1] - x * math.sin(LM[k][2]) + z * math.cos(LM[k][2])) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))])
low = [Point(q[0], q[1]).buffer(q[3]) if q[2] is None else rect(q[0], q[1], q[2], q[3] * 2, q[4] * 2) for q in ZS if min(q[3], q[4]) > .8 and not (q[2] is None and math.hypot(q[0] - LM['collector3'][0], q[1] - LM['collector3'][1]) < 60)]      # all that was built by hand: platforms, round halls, roofs on posts, water towers too (the one tank at the collector's office stands on a roof)
yards = [f_('busstand', -34, 34, -19, 44), f_('temple', -7.5, 7.5, -10.5, 18), f_('balaji', -6.5, 6.5, -9, 16), Point(*f_('semi', -.1, .1, -7.1, -6.9).centroid.coords[0]).buffer(20.4).intersection(f_('semi', -21, 21, -8, 15)), Point(*LM['shivhall'][:2]).buffer(18.5)]; hard = low + yards; HT = STRtree(hard)
clear = unary_union([z.buffer(.35) for z in zones + low] + yards + [ground.buffer(1)] + [route.buffer(11.4, cap_style='flat')] + [l.buffer(h + (.6 if k < 2 else .35)) for h, k, l in roads] + KEEP)
hand_zone = unary_union([z.buffer(1) for z in zones + low + yards[2:]]); shapely.prepare(hand_zone)
# ---------------------------------------------------------------- outlines
q = np.load(S + '/ht/h0.npz'); A, T = q['A'][1], q['T']; tr = pyproj.Transformer.from_crs(4326, 32644, always_xy=True)
def height(p):      # metres of roof above the street: the upper quarter of the height picture inside the outline
    c = p.representative_point(); xs = [c.x]; ys = [c.y]
    for f in (.45, .75):
        for a in p.exterior.coords[:-1]: xs.append(c.x + (a[0] - c.x) * f); ys.append(c.y + (a[1] - c.y) * f)
    e, n = tr.transform(xs, ys); return float(np.percentile(A[np.clip(((np.array(n) - T[5]) / T[4]).astype(int), 0, A.shape[0] - 1), np.clip(((np.array(e) - T[2]) / T[0]).astype(int), 0, A.shape[1] - 1)], 75))
L = []
for r in csv.reader(l for l in open(S + '/ob.csv') if l.startswith('20.')):
    if len(r) < 5: continue
    g = wkt.loads(r[4]); p = affine_transform(g, [-KX, 0, 0, KZ, LON * KX + SHIFT[0], -LAT * KZ + SHIFT[1]]); c = p.centroid
    if X0 + 4 < c.x < X1 - 4 and Z0 + 4 < c.y < Z1 - 4 and p.is_valid: L.append([p, height(g), float(r[3])])
print(len(L), 'outlines inside the map')
def big(g): return max(g.geoms, key=lambda e: e.area) if g.geom_type in ('MultiPolygon', 'GeometryCollection') and len(g.geoms) else g
dropb = [rect(*q) for q in HAND.get('replace', [])]      # ground on which blender/landmarks.py puts its own buildings
if dropb: U = unary_union(dropb); clear = clear.union(U.buffer(.3)); L = [e for e in L if e[0].intersection(U).area < .4 * e[0].area]
L += [[rect(*q[:5]), q[5], 1.] for q in HAND.get('add', [])]      # houses the outlines miss, seen in the satellite picture
L.sort(key=lambda e: -e[0].area * (.6 + e[2])); shapely.prepare(clear); done, out, st = [], [], dict(cut=0, gone=0, hand=0)
P0 = [e[0] for e in L]; TR = STRtree(P0); kept = {}
for i, (p, h, cf) in enumerate(L):
    a0 = p.area
    if hand_zone.intersects(p) and p.intersection(hand_zone).area > .25 * a0: st['hand'] += 1; continue
    if clear.intersects(p): p = big(p.difference(clear)); st['cut'] += 1
    for j in TR.query(p, 'intersects'):
        if j in kept and kept[j].intersects(p): p = big(p.difference(kept[j].buffer(.04, join_style='mitre')))
    if p.is_empty or p.geom_type != 'Polygon' or p.area < max(9, .45 * a0): st['gone'] += 1; continue
    p = p.simplify(.5); kept[i] = p
print('kept', len(kept), st)
# ---------------------------------------------------------------- one to four boxes for each outline
def boxes(p):
    m = p.minimum_rotated_rectangle; c = np.array(m.exterior.coords)[:4]; e = [c[1] - c[0], c[2] - c[1]]; k = int(np.linalg.norm(e[1]) > np.linalg.norm(e[0])); th = math.degrees(math.atan2(e[k][1], e[k][0])); o = p.centroid
    r = rotate(p, -th, origin=o); x0, y0, x1, y1 = r.bounds; f = r.area / max(.1, (x1 - x0) * (y1 - y0)); res = []
    if f > .86: g = math.sqrt(f); cx, cy, w, d = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * g, (y1 - y0) * g; res = [(cx, cy, w, d)]
    else:
        co = np.array(r.exterior.coords); snap = lambda v: [u for i, u in enumerate(sorted(v)) if i == 0 or u - sorted(v)[i - 1] > .7]; xs, ys = snap(co[:, 0]), snap(co[:, 1]); xs = sorted({x0, *xs, x1}); ys = sorted({y0, *ys, y1})
        while max(np.diff(xs)) > 5 and len(xs) < 40: i = int(np.argmax(np.diff(xs))); xs.insert(i + 1, (xs[i] + xs[i + 1]) / 2)
        while max(np.diff(ys)) > 5 and len(ys) < 40: i = int(np.argmax(np.diff(ys))); ys.insert(i + 1, (ys[i] + ys[i + 1]) / 2)
        G = np.array([[r.intersection(sbox(xs[i], ys[j], xs[i + 1], ys[j + 1])).area / max(1e-6, (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j])) > .55 for j in range(len(ys) - 1)] for i in range(len(xs) - 1)])
        for _ in range(4):
            best = (0,)
            for i in range(len(xs) - 1):
                for j in range(len(ys) - 1):
                    if not G[i, j]: continue
                    J = len(ys) - 1
                    for i2 in range(i, len(xs) - 1):
                        k = j
                        while k < J and G[i2, k]: k += 1
                        J = k
                        if J == j: break
                        ar = (xs[i2 + 1] - xs[i]) * (ys[J] - ys[j]); mn = min(xs[i2 + 1] - xs[i], ys[J] - ys[j])
                        if mn > 2 and ar > best[0]: best = (ar, i, i2 + 1, j, J)
            if best[0] < (9 if not res else max(8, .07 * r.area)): break
            _, i, i2, j, j2 = best; G[i:i2, j:j2] = False; res.append(((xs[i] + xs[i2]) / 2, (ys[j] + ys[j2]) / 2, xs[i2] - xs[i], ys[j2] - ys[j]))
    t = math.radians(th); C, K = math.cos(t), math.sin(t); return [((cx - o.x) * C - (cy - o.y) * K + o.x, (cx - o.x) * K + (cy - o.y) * C + o.y, t, w, d) for cx, cy, w, d in res if min(w, d) > 1.9]
def trim(q):      # a box is a little more than its outline: what of it stands in a hand-built place is cut off
    x, z, t, w, d = q; C, K = math.cos(t), math.sin(t); u0, u1, v0, v1 = -w / 2, w / 2, -d / 2, d / 2; P = lambda u, v: (x + u * C - v * K, z + u * K + v * C)
    for _ in range(5):
        p = Polygon([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]); o = max((p.intersection(hard[j]) for j in HT.query(p, 'intersects')), key=lambda g: g.area, default=None)
        if o is None or o.area < .15: break
        g = np.array(big(o).exterior.coords) - (x, z); a, b = g @ (C, K), g @ (-K, C); u0, u1, v0, v1 = max([(max(a) + .1, u1, v0, v1), (u0, min(a) - .1, v0, v1), (u0, u1, max(b) + .1, v1), (u0, u1, v0, min(b) - .1)], key=lambda r: max(0, r[1] - r[0]) * max(0, r[3] - r[2]))
        if min(u1 - u0, v1 - v0) < 1.9: return []
    return [(*P((u0 + u1) / 2, (v0 + v1) / 2), t, u1 - u0, v1 - v0)]
RL = [l for _, _, l in roads] + [route]; RH = [h for h, _, _ in roads] + [7.6]; RK = [k for _, k, _ in roads] + [0]; TRR = STRtree(RL); KT = STRtree(list(kept.values())); KP = list(kept.values()); KI = list(kept)
def street(x, z, reach=70):
    p = Point(x, z); b = (1e9, 0, 0)
    for j in TRR.query(p, 'dwithin', reach): d = RL[j].distance(p) - RH[j] - (3.2 if j == len(RL) - 1 else 0) + (2.5 if RK[j] == 3 else 0); b = min(b, (d, int(j), 0))
    return b
HN = lambda x, z, k: (math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453) % 1
gov = [LM[k][:2] for k in ('hospital', 'hospital2', 'hospital3', 'hospital4', 'collector', 'collector2', 'collector3', 'court', 'court2', 'police', 'postoffice', 'postsup', 'bsnl')]
B = []
for i, p in kept.items():
    h = L[i][1]; o = p.centroid; near = street(o.x, o.y)[0]; H = lambda k: HN(round(o.x, 1), round(o.y, 1), k)
    if h < 1.2: h = 3 if p.area < 70 or H(3) < .6 else 6
    fl = int(np.searchsorted([3.7, 6.9, 10.2, 13.6, 16.8, 20, 23.2], h)) + 1; fl = min(fl, 1 if p.area < 14 else 2 if p.area < 30 else 3 if p.area < 45 else 9)
    if fl == 1 and p.area > 60 and near < 9 and H(5) < .55: fl = 2      # rows of shops along the wide streets: the coarse height picture levels them with the street in front
    for n, (x, z, t, w, d) in enumerate(r for q in boxes(p) for r in trim(q)):
        best = None
        for k in range(4):      # the front: the side nearest to a street that no other house stands against
            a = math.pi / 2 - t + k * math.pi / 2; sn, cs = math.sin(a), math.cos(a); dep, wid = (w, d) if k % 2 == 0 else (d, w); fx, fz = x + sn * dep / 2, z + cs * dep / 2; e, j, _ = street(fx, fz)
            if e > 1e8: e = 60
            q = Point(fx + sn * 1.6, fz + cs * 1.6); blocked = any(KP[m].contains(q) for m in KT.query(q)); sc = e + (25 if blocked else 0) + (1.5 if wid < 3 else 0)
            if best is None or sc < best[0]: best = (sc, a, wid, dep, e, j)
        _, a, wid, dep, e, j = best; main = j == len(RL) - 1 or RH[j] >= 4.4; kind = 0 if (main and e < 9 and H(7) < .85) or (RH[j] >= 3.3 and RK[j] < 2 and e < 6 and H(7) < .3) else 1
        if p.area > 180 and any(math.hypot(x - g[0], z - g[1]) < 55 for g in gov) and e > 3: kind = 2
        B.append([x, z, math.remainder(a, math.tau), wid, dep, fl, kind, int(H(9) * 12), H(11), i])
for x, z, m in HAND.get('cap', []): b = min(B, key=lambda b: math.hypot(b[0] - x, b[1] - z)); b[5] = min(b[5], m)      # where the coarse heights read the neighbours too
B.sort(key=lambda b: (round(b[0] / 64), b[1])); print(len(B), 'boxes; floors', np.bincount([b[5] for b in B]), 'kinds', np.bincount([b[6] for b in B]), 'area', round(sum(b[3] * b[4] for b in B)), 'of', round(sum(p.area for p in KP)))
# ---------------------------------------------------------------- the named shops move into the real building that stands at their place
BP = [rect(*b[:5]) for b in B]; TB = STRtree(BP); fr = np.array([(b[0] + math.sin(b[2]) * b[4] / 2, b[1] + math.cos(b[2]) * b[4] / 2) for b in B]); taken, shops = set(), []
for key, x, z, a, w, d, fl in M['shops']:
    if key in HAND.get('noshop', []): continue
    f = np.array([x + math.sin(a) * d / 2, z + math.cos(a) * d / 2]); c = [(np.hypot(*(fr[j] - f)) + 6 * (1 - math.cos(B[j][2] - a)), j) for j in range(len(B)) if j not in taken and B[j][3] > 4.5 and B[j][4] > 3.5]; c = min(c)
    if key in HAND.get('side', []):      # the house at its place has its long wall to the street: take the side of it that lies where the shop front was
        j = min((np.hypot(*(np.array([B[j][0] + math.sin(B[j][2] + k * math.pi / 2) * B[j][4 - k % 2] / 2, B[j][1] + math.cos(B[j][2] + k * math.pi / 2) * B[j][4 - k % 2] / 2]) - f)) + 6 * (1 - math.cos(B[j][2] + k * math.pi / 2 - a)), j, k) for j in range(len(B)) if j not in taken and math.hypot(B[j][0] - x, B[j][1] - z) < 30 for k in range(4)); print('  side', key, [round(float(v), 2) for v in j]); j, k = j[1:]
        taken.add(j); b = B[j]; shops.append([key, round(b[0], 3), round(b[1], 3), round(math.remainder(b[2] + k * math.pi / 2, math.tau), 3), round(b[3 + k % 2], 3), round(b[4 - k % 2], 3), max(b[5], 1)]); continue
    if c[0] < 16:
        j = c[1]; taken.add(j); b = B[j]; turns = []
        for k in range(4):      # a shop does not open onto its neighbour's wall
            a_ = math.remainder(b[2] + k * math.pi / 2, math.tau); w_, d_ = (b[3], b[4]) if k % 2 == 0 else (b[4], b[3]); q = [Point(b[0] + math.sin(a_) * (d_ / 2 + o) + math.cos(a_) * e * w_, b[1] + math.cos(a_) * (d_ / 2 + o) - math.sin(a_) * e * w_) for o in (1.2, 3) for e in (-.3, 0, .3)]
            turns.append((sum(any(BP[m].contains(v) for m in TB.query(v) if m != j) for v in q) + .5 * (k > 0) + .01 * street(q[4].x, q[4].y)[0], [key, round(b[0], 3), round(b[1], 3), round(a_, 3), round(w_, 3), round(d_, 3), max(b[5], 1)]))
        t_ = min(turns, key=lambda t_: t_[0]) if turns[0][0] >= 3 else turns[0]; shops.append(t_[1]); print('  turned', key, [round(q[0], 2) for q in turns]) if t_ is not turns[0] else None
    else: shops.append([key, x, z, a, w, d, fl]); taken |= {int(j) for j in TB.query(rect(x, z, a, w + .6, d + .6), 'intersects')}; print('  no real house for', key, round(c[0], 1))
SQ = unary_union([rect(*q[1:6]) for q in shops]); B = [b for j, b in enumerate(B) if j not in taken and BP[j].intersection(SQ).area < .6 * BP[j].area]; BP = [rect(*b[:5]) for b in B]; print(len(shops), 'shops moved;', len(B), 'boxes left')
B = [[*r_[:5], r_[5], r_[6], 0, .5, -1] for r_ in HAND.get('mass', [])] + B; BP = [rect(*b[:5]) for b in B]      # the bodies of the landmarks come first: blender/city.py leaves their drawing to blender/landmarks.py
# ---------------------------------------------------------------- garden walls and trees make way; how far one can go from the middle of the road
solid = unary_union([p.buffer(0) for p in BP] + zones + low + yards[3:] + [rect(*q[1:6]) for q in shops] + dropb); shapely.prepare(solid)
nowall = [i for i, w_ in enumerate(M['walls']) if solid.intersection(LineString([(w_[0], w_[1]), (w_[2], w_[3])])).length > .15 or any(k.intersects(LineString([(w_[0], w_[1]), (w_[2], w_[3])])) for k in KEEP)]
fat = solid.buffer(1.1); shapely.prepare(fat); street_ = unary_union([l.buffer(h + .3) for h, k, l in roads] + [route.buffer(8)]); shapely.prepare(street_); trees = []; bare = unary_union([rect(*q) for q in HAND.get('notree', [])])      # (the names of the landmarks stay in sight)
for i, (x, z, sp, sc) in enumerate(M['trees']):
    if bare.contains(Point(x, z)): trees.append([i]); continue
    if not fat.contains(Point(x, z)): continue
    to = next(([x + r_ * math.cos(a), z + r_ * math.sin(a)] for r_ in (1.5, 2.5, 3.5, 5, 7, 9) for a in np.arange(0, 6.28, .52) if not fat.contains(Point(x + r_ * math.cos(a), z + r_ * math.sin(a))) and not street_.contains(Point(x + r_ * math.cos(a), z + r_ * math.sin(a))) and not bare.contains(Point(x + r_ * math.cos(a), z + r_ * math.sin(a)))), None); trees.append([i, *([round(v, 1) for v in to] if to else [])])
WL = [LineString([(w_[0], w_[1]), (w_[2], w_[3])]).buffer(.15) for i, w_ in enumerate(M['walls']) if i not in set(nowall)]; stop = [*BP, *zones, *[rect(*q[1:6]) for q in shops], *WL]; TS = STRtree(stop); free = []
for i in range(M['n']):
    x, z, t = RT[i]
    for sd in (-1, 1):
        n = (math.cos(t) * sd, -math.sin(t) * sd); ray = LineString([(x + n[0] * 7.8, z + n[1] * 7.8), (x + n[0] * 34.3, z + n[1] * 34.3)]); o = Point(x, z); ds = [ray.intersection(stop[j]).distance(o) for j in TS.query(ray, 'intersects')]; free.append(min(34.3, 7.8 + .5 * max(0, math.ceil((min(ds, default=99) - 7.8) / .5 - 1e-6))))
print('walls taken away', len(nowall), 'trees moved', sum(len(t) == 3 for t in trees), 'felled', sum(len(t) == 1 for t in trees), 'free changed', sum(abs(a - b) > .6 for a, b in zip(free, M['free'])))
I = np.array([[round(b[0] * 20), round(b[1] * 20), round(b[2] * 10000), round(b[3] * 100), round(b[4] * 100), round(b[5] * 100), b[6] * 16 + b[7], round(b[8] * 1000)] for b in B], np.int32); assert I.max() < 32768 and I.min() > -32768, (I.min(0), I.max(0)); I = I.astype('<i2')
D = I.copy(); D[1:, :2] = I[1:, :2] - I[:-1, :2]
AB = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'; js = lambda v: json.dumps(v, separators=(',', ':'))
open(R0 + '/aaa/realmap.js', 'w').write(f"""// Generated by blender/realmap.py: the real buildings of Yavatmal, place, outline and height.
// Open Buildings v3 and Open Buildings 2.5D Temporal by Google Research, CC BY 4.0; streets (c) OpenStreetMap contributors, ODbL 1.0.
import {{ MAP }} from '../src/mapdata.js';
const B64 = '{base64.b64encode(D.T.tobytes()).decode()}';
const u = Uint8Array.from(atob(B64), (c) => c.charCodeAt(0)), I = new Int16Array(u.buffer), n = I.length / 8; let x = 0, z = 0;
export const LANDMARKS = {len(HAND.get('mass', []))};      // so many at the head of the list are the bodies of the modelled landmarks (blender/landmarks.py)
MAP.buildings.length = 0; for (let i = 0; i < n; i++) {{ x = x + I[i] << 16 >> 16; z = z + I[n + i] << 16 >> 16; const k = I[6 * n + i]; MAP.buildings.push([x / 20, z / 20, I[2 * n + i] / 10000, I[3 * n + i] / 100, I[4 * n + i] / 100, I[5 * n + i] / 100, k >> 4, k & 15, I[7 * n + i] / 1000]); }}
const SHOPS = {js(shops)}; MAP.shops.length = 0; MAP.shops.push(...SHOPS);
for (const [i, a, b] of {js(trees)}) if (a === undefined) MAP.trees[i] = null; else {{ MAP.trees[i][0] = a; MAP.trees[i][1] = b; }}      // trees that stood where a house really is
MAP.trees.splice(0, MAP.trees.length, ...MAP.trees.filter(Boolean));
{{ const no = new Set({js(nowall)}); MAP.walls.splice(0, MAP.walls.length, ...MAP.walls.filter((w, i) => !no.has(i))); }}
Object.assign(MAP.lm, {js(HAND.get('lm') or dict())});
{{ const f = '{''.join(AB[round((v - 7.8) / .5)] for v in free)}', AB = '{AB}'; for (let i = 0; i < f.length; i++) MAP.free[i] = 7.8 + AB.indexOf(f[i]) * 0.5; }}
""")
print('realmap.js', os.path.getsize(R0 + '/aaa/realmap.js') // 1024, 'KB')
json.dump([[round(float(v), 3) for v in b[:9]] for b in B], open(S + '/boxes.json', 'w'))
