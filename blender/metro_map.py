"""The whole of Yavatmal for the Android app, step 1: from open map data to houses, streets, trees and names at their true places.
  python blender/metro_map.py <data dir> <core map.json> <out dir>
Data dir: osm/*.xml (OpenStreetMap, ODbL 1.0), ob.csv (Google Open Buildings v3, CC BY 4.0), h0..h3.npz (Open Buildings 2.5D Temporal, June 2023, CC BY 4.0),
tree.npz (canopy height by Meta and WRI, CC BY 4.0), wc.npz (ESA WorldCover 2021, CC BY 4.0), ovt_place.parquet (Overture Maps places, CDLA-Permissive 2.0 / Apache 2.0).
Same rules as blender/realmap.py, which made the middle of the town; what lies inside the old map stays as it is there."""
import sys, os, json, csv, math, glob, time, re, xml.etree.ElementTree as ET; S, CORE, OUT = sys.argv[1:4]; sys.path.insert(0, S + '/../geo/pip2'); H0 = os.path.dirname(os.path.abspath(__file__))
import numpy as np, pyproj, shapely; from shapely import wkt, STRtree; from shapely.geometry import LineString, Polygon, Point, box as sbox; from shapely.affinity import affine_transform, rotate; from shapely.ops import unary_union; from multiprocessing import get_context
T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:5.1f}]', *a, flush=True); os.makedirs(OUT, exist_ok=True)
LAT, LON, KX, KZ, SHIFT = 20.394415, 78.129098, 104345, 110700, (7.8, -1.3); X0, X1, Z0, Z1 = -4096, 6144, -4864, 4864      # 40 x 38 cells of 256 m
G = lambda lon, lat: (-(lon - LON) * KX, (lat - LAT) * KZ); M = json.load(open(CORE)); CB = M['bounds']; core = sbox(CB[0], CB[2], CB[1], CB[3]).difference(Polygon(M['hood'])); shapely.prepare(core); EXT = sbox(X0, Z0, X1, Z1); core4 = core.buffer(-4); shapely.prepare(core4); edge = core.boundary; incore = lambda x, z: core4.contains(Point(x, z))      # the old middle of the town without the quarter that is built anew
HN = lambda x, z, k: (math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453) % 1
def rect(x, z, a, w, d): c, k = math.cos(a), math.sin(a); return Polygon([(x + u * w / 2 * c + v * d / 2 * k, z - u * w / 2 * k + v * d / 2 * c) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
def big(g): return max(g.geoms, key=lambda e: e.area) if g.geom_type in ('MultiPolygon', 'GeometryCollection', 'MultiLineString') and len(g.geoms) else g
SITES = json.load(open(H0 + '/metro_sites.json')) if os.path.exists(H0 + '/metro_sites.json') and not os.environ.get('NOSITES') else {}      # what blender/metro_marks.py models by hand: where the outlines make way

# ---------------------------------------------------------------- OpenStreetMap
N, W = {}, {}
for f in glob.glob(S + '/osm/*.xml'):
    for e in ET.parse(f).getroot():
        t = {q.get('k'): q.get('v') for q in e.findall('tag')}
        if e.tag == 'node': N[e.get('id')] = (*G(float(e.get('lon')), float(e.get('lat'))), t)
        elif e.tag == 'way': W[e.get('id')] = ([q.get('ref') for q in e.findall('nd')], t)
HALF = dict(trunk=6.2, primary=5.6, secondary=4.86, tertiary=4.1, unclassified=3.3, residential=2.5, living_street=2.2, service=1.8, track=1.6, trunk_link=3.3, primary_link=3.2, secondary_link=3.0, tertiary_link=3.0, pedestrian=2.2, path=1.0, footway=1.0)
RANK = dict(trunk=5, primary=4, secondary=3, tertiary=2, unclassified=1, trunk_link=2, primary_link=2, secondary_link=2, tertiary_link=2)
roads, areas, rails, power, streams = [], [], [], [], []; xy = lambda nd: [N[q][:2] for q in nd if q in N]
for i, (nd, t) in W.items():
    p = xy(nd)
    if len(p) < 2: continue
    h = t.get('highway')
    if h in HALF:
        half = HALF[h] * (.72 if t.get('oneway') == 'yes' and h in ('trunk', 'primary', 'secondary') else 1); l = LineString(p)
        if not l.intersects(EXT): continue
        ids = [q for q in nd if q in N]; run = []      # only what lies in the city or close to it
        for q, c in zip(ids + [None], p + [(1e9, 0)]):
            if X0 - 400 < c[0] < X1 + 400 and Z0 - 400 < c[1] < Z1 + 400: run.append((q, c)); continue
            if len(run) > 1: roads.append(dict(id=i, h=round(half, 2), c=h, r=RANK.get(h, 0), one=int(t.get('oneway') == 'yes'), n=t.get('name', ''), nd=[u for u, _ in run], p=[v for _, v in run], bridge=int(t.get('bridge', 'no') != 'no')))
            run = []
    elif 'railway' in t and t['railway'] in ('narrow_gauge', 'rail', 'construction', 'disused'): rails.append((t['railway'], p))
    elif t.get('power') in ('line', 'minor_line'): power.append((t['power'], p))
    elif 'waterway' in t: streams.append((t['waterway'], p))
    elif len(p) > 3 and nd[0] == nd[-1]:
        k = next((f'{a}={t[a]}' for a in ('natural', 'landuse', 'leisure', 'amenity', 'man_made') if a in t), None); q = Polygon(p).buffer(0)
        if k and q.intersects(EXT) and not q.is_empty: areas.append((k, q, t.get('name:en') or t.get('name', '')))
towers = [[round(x, 1), round(z, 1)] for x, z, t in N.values() if t.get('power') == 'tower' and X0 < x < X1 and Z0 < z < Z1]
wtower = [[round(x, 1), round(z, 1)] for x, z, t in N.values() if t.get('man_made') == 'water_tower' and X0 < x < X1 and Z0 < z < Z1]; mast = [[round(x, 1), round(z, 1)] for x, z, t in N.values() if t.get('man_made') in ('communications_tower', 'mast') and X0 < x < X1 and Z0 < z < Z1]
# earth roads round the new station: drawn on satellite pictures, not yet in the open map
def lane(p, c, h):      # its ends join streets that are there: a corner of the other street close by, or a new one
    ids = []
    for i, (x, z) in enumerate(p):
        b = None
        if i in (0, len(p) - 1):
            for r in roads:
                l = LineString(r['p']); d = l.distance(Point(x, z))
                if d < 14 and (b is None or d < b[0]): b = (d, r, l.project(Point(x, z)))
        if b:
            _, r, s = b; q = LineString(r['p']).interpolate(s); k = min(range(len(r['p'])), key=lambda k: math.hypot(r['p'][k][0] - q.x, r['p'][k][1] - q.y))
            if math.hypot(r['p'][k][0] - q.x, r['p'][k][1] - q.y) > 3:
                k = next(k for k in range(1, len(r['p'])) if LineString(r['p'][:k + 1]).length >= s - 1e-6); r['p'].insert(k, (q.x, q.y)); r['nd'].insert(k, f'n{len(roads)}_{i}')
            p[i] = tuple(r['p'][k]); ids.append(r['nd'][k])
        else: ids.append(f'l{len(roads)}_{i}')
    roads.append(dict(id=0, h=h, c=c, r=RANK.get(c, 0), one=0, n='', nd=ids, p=[tuple(q) for q in p], bridge=0)); return roads[-1]
lane([(4026.7, -3201), (4028, -3123), (4057, -3080), (4048, -3006), (4018, -2932)], 'service', 1.9); lane([(4200, -3024), (4113, -3067), (4028, -3123), (3940, -3160), (3853, -3210), (3749, -3262)], 'track', 1.6); lane([(4200, -2842), (4018, -2932), (3836, -3024), (3680, -3106)], 'track', 1.8); lane([(4050, -3090), (4012, -3098), (3972, -3110)], 'service', 1.9)
log(len(roads), 'streets', len(areas), 'areas', len(rails), 'rails', len(power), 'power lines', len(towers), 'pylons', [(k, n) for k, _, n in areas if k.startswith('natural=water')])
HAND = json.load(open(H0 + '/metro_hand.json')); streams += [(k, [tuple(q) for q in p]) for k, p in HAND['streams']]
for l in HAND['lakes']:      # the lake as it lies today: open water in the middle, weed and swamp round it
    i = min((i for i, q in enumerate(areas) if q[0] == 'natural=water'), key=lambda i: areas[i][1].distance(Point(l['at']))); areas[i] = (areas[i][0], Polygon(l['p']).buffer(0), areas[i][2])
[lane([tuple(q) for q in p], 'track', 1.3) for p in HAND['paths']]
for k, p in HAND.get('lanes', []): lane([tuple(q) for q in p], 'track' if k == 2 else 'service', 1.5 if k == 2 else 2.5)['hm'] = k      # the roads of new layouts (blender/metro_sweep.py): tar 0, concrete 1, earth 2
HAND['houses'] = HAND['houses'] + HAND.get('sweep', [])
WATER = unary_union([q for k, q, _ in areas if k in ('natural=water', 'landuse=reservoir')]); IND = unary_union([q for k, q, _ in areas if k == 'landuse=industrial']); shapely.prepare(IND)

# ---------------------------------------------------------------- outlines with their heights
def presence(k):      # the third band of the raster (how sure it is of a building), read in slices: whole it takes 5 GB
    import zipfile; f = zipfile.ZipFile(f'{S}/h{k}.npz').open('a.npy'); v = np.lib.format.read_magic(f); sh, _, dt = (np.lib.format.read_array_header_1_0 if v == (1, 0) else np.lib.format.read_array_header_2_0)(f); left = sh[1] * sh[2] * 8; o = np.zeros(sh[1:], np.uint8)
    while left: left -= len(f.read(min(left, 1 << 26)))
    for r in range(0, sh[1], 512): m = min(512, sh[1] - r); o[r:r + m] = (np.frombuffer(f.read(m * sh[2] * 4), dt).reshape(m, sh[2]) * 255).astype(np.uint8)
    np.save(f'{S}/p{k}.npy', o)
HB = []
for k in range(4):
    if not os.path.exists(f'{S}/p{k}.npy'): presence(k)
    f = f'{OUT}/h{k}.npy'
    if not os.path.exists(f): q = np.load(f'{S}/h{k}.npz'); np.save(f, np.clip(np.round(q['a'][1] * 8), 0, 255).astype(np.uint8)); np.save(f[:-4] + 't.npy', q['t']); del q
    HB.append((np.load(f, mmap_mode='r'), np.load(f[:-4] + 't.npy')))
tr = pyproj.Transformer.from_crs(4326, 32644, always_xy=True)
def sample(e, n):
    o = np.zeros(len(e), np.float32)
    for A, T in HB:
        c, r = ((e - T[2]) / T[0]).astype(int), ((n - T[5]) / T[4]).astype(int); m = (c >= 0) & (r >= 0) & (c < A.shape[1]) & (r < A.shape[0]); o[m] = np.maximum(o[m], A[r[m], c[m]] / 8)
    return o
L, pts, own = [], [], []
for r in csv.reader(l for l in open(S + '/ob.csv') if l.startswith('20.')):
    if len(r) < 5: continue
    g = big(wkt.loads(r[4])); p = affine_transform(g, [-KX, 0, 0, KZ, LON * KX + SHIFT[0], -LAT * KZ + SHIFT[1]]); c = p.centroid
    if not (X0 + 4 < c.x < X1 - 4 and Z0 + 4 < c.y < Z1 - 4) or not p.is_valid or incore(c.x, c.y): continue
    q = g.representative_point(); co = np.array(g.exterior.coords[:-1]); P = np.concatenate([[[q.x, q.y]], *[(q.x, q.y) + (co - (q.x, q.y)) * f for f in (.45, .75)]]); pts.append(P); own.append(len(P)); L.append([p, 0, float(r[3])])
P = np.concatenate(pts); e, n = tr.transform(P[:, 0], P[:, 1]); v = sample(np.array(e), np.array(n)); o = np.concatenate([[0], np.cumsum(own)])
for i, q in enumerate(L): q[1] = float(np.percentile(v[o[i]:o[i + 1]], 75))
log(len(L), 'outlines round the old map')
# ---------------------------------------------------------------- what stays clear
# how wide a lane is, its houses say: half the free way between the outlines on both sides, never wider than the rule for its class
_o = [q[0] for q in L]; _t = STRtree(_o); shapely.prepare(_o); nw = 0
for r in roads:
    if r['c'] not in ('residential', 'living_street', 'unclassified'): continue
    l = LineString(r['p']); m = max(2, int(l.length / 5)); P_ = shapely.line_interpolate_point(l, np.linspace(0, l.length, m)); i, j = _t.query(P_, 'dwithin', 4.5)
    if len(i) < max(4, m * .4): continue
    d = np.full(m, 9.); np.minimum.at(d, i, shapely.distance(P_[i], np.array(_o, object)[j])); h_ = round(float(np.clip(np.percentile(d[d < 9], 40) - .3, 1.6, r['h'])), 2); nw += h_ < r['h'] - .1; r['h'] = h_
log(nw, 'lanes made as narrow as their houses leave them'); del _o, _t
LN = [LineString(r['p']) for r in roads]; BUF = [l.buffer(r['h'] + (1.3 if r['r'] >= 2 else .6 if r['r'] == 1 else .35)) for l, r in zip(LN, roads)]; TB = STRtree(BUF)
cb = [rect(*b[:5]) for b in M['buildings'] if edge.distance(Point(b[0], b[1])) < 40]; rl = [LineString(p).buffer(5.5 if k == 'narrow_gauge' else 6.5) for k, p in rails]
SR = [rect(*q) for q in SITES.get('clear', [])]; HARD = cb + rl + SR + ([WATER.buffer(1)] if not WATER.is_empty else []) + [LineString(p).buffer(3) for _, p in streams]; HARD = [g for q in HARD for g in (q.geoms if q.geom_type == 'MultiPolygon' else [q])]; TH = STRtree(HARD)
site = unary_union(SR) if SR else Polygon(); shapely.prepare(site); L = [q for q in L if site.is_empty or q[0].intersection(site).area < .35 * q[0].area]; L += [[rect(*q[:5]), q[5], 1.] for q in SITES.get('add', [])]
L.sort(key=lambda q: -q[0].area * (.6 + q[2])); P0 = [q[0] for q in L]; TR = STRtree(P0); kept = {}; gone = 0
for i, (p, h, cf) in enumerate(L):
    a0 = p.area; near = [BUF[j] for j in TB.query(p, 'intersects')] + [HARD[j] for j in TH.query(p, 'intersects')]
    if near: p = big(p.difference(unary_union(near)))
    for j in TR.query(P0[i], 'intersects'):
        if j in kept and kept[j].intersects(p): p = big(p.difference(kept[j].buffer(.04, join_style='mitre')))
    if p.is_empty or p.geom_type != 'Polygon' or p.area < max(9, .4 * a0): gone += 1; continue
    p = p.simplify(.5); kept[i] = p
log('kept', len(kept), 'gone', gone)
# ---------------------------------------------------------------- houses the outlines miss. First what the 2.5D building raster (June 2023) shows and no outline has; then the empty plots
# along the streets of the built-up town: the outlines are years old, the town has grown since. A house of the size of its street goes there; parks, schools, big trees, water and squares stay free.
import cv2; NX, NZ = X1 - X0, Z1 - Z0; RS = np.random.default_rng(11); NEW0 = len(L); OC = np.zeros((NZ, NX), np.uint8); IX = lambda g: [np.round((np.array(r.coords)[:, :2] - (X0, Z0)) * 16).astype(np.int32) for r in (g.exterior, *g.interiors)]
def ink(gs, v=1):
    for g in gs:
        for q in (g.geoms if g.geom_type in ('MultiPolygon', 'GeometryCollection') else [g]):
            if q.geom_type == 'Polygon' and not q.is_empty: cv2.fillPoly(OC, IX(q), v, shift=4)
# first the big ones a look at the satellite picture shows and no data has (blender/metro_hand.json: houses), in the old centre too: they stand first, what lies under them goes
hand_, HT_ = [], [Point(q[0], q[1]).buffer(q[2]) for q in HAND['not']]; free_ = unary_union([b for b in BUF if any(b.distance(Point(q[0], q[1])) < 60 for q in HAND['houses'])]) if len(HAND['houses']) else Polygon()
for x_, z_, a_, w_, d_, h_, *_q in HAND['houses']:
    g = big(rect(x_, z_, a_, w_, d_).difference(free_))
    if g.is_empty or g.area < 20: log('no room for', x_, z_); continue
    if not site.is_empty and g.intersection(site).area > .1 * g.area: log('a place modelled by itself stands at', x_, z_, round(g.intersection(site).area / g.area, 2)); continue
    hand_.append([g, float(h_), .9])
for k_ in list(kept):
    for g, *_q in hand_:
        if kept[k_].distance(g) > .1: continue
        if kept[k_].intersection(g).area > .2 * kept[k_].area: del kept[k_]; break
        kept[k_] = big(kept[k_].difference(g.buffer(.05, join_style='mitre')))
ink([g.buffer(1.) for g, *_q in hand_]); ink(HT_); ink([p.buffer(1.0) for p in kept.values()]); ink(BUF); ink(HARD); ink([rect(*b[:5]).buffer(1) for b in M['buildings']]); ink([core.buffer(6)]); OC1 = OC.copy()
OPEN = ('leisure=', 'landuse=cemetery', 'landuse=grass', 'landuse=recreation', 'landuse=military', 'landuse=farm', 'landuse=orchard', 'landuse=forest', 'natural=', 'amenity=school', 'amenity=college', 'amenity=university', 'amenity=hospital', 'amenity=grave', 'amenity=place_of_worship', 'landuse=religious', 'landuse=railway', 'landuse=industrial', 'landuse=quarry'); ink([q for k, q, _ in areas if k.startswith(OPEN)])
inv = pyproj.Transformer.from_crs(32644, 4326, always_xy=True); extra = []; U_, V_ = np.meshgrid(np.linspace(-.5, .5, 12), np.linspace(-.5, .5, 12)); U_, V_ = U_.ravel(), V_.ravel(); U0_, V0_ = U_, V_
PR = np.zeros((NZ, NX), np.uint8); HT = np.zeros((NZ, NX), np.uint8); xs = X0 + np.arange(NX) + .5
for j0 in range(0, NZ, 256):
    XX, ZZ = np.meshgrid(xs, Z0 + np.arange(j0, min(NZ, j0 + 256)) + .5); e, n = tr.transform(LON - (XX - SHIFT[0]) / KX, LAT + (ZZ - SHIFT[1]) / KZ)
    for k in range(4):
        P8 = np.load(f'{S}/p{k}.npy', mmap_mode='r'); A, T = HB[k]; c, r = ((e - T[2]) / T[0]).astype(int), ((n - T[5]) / T[4]).astype(int); m = (c >= 0) & (r >= 0) & (c < A.shape[1]) & (r < A.shape[0])
        if m.any(): q = PR[j0:j0 + 256]; q[m] = np.maximum(q[m], P8[r[m], c[m]]); q = HT[j0:j0 + 256]; q[m] = np.maximum(q[m], A[r[m], c[m]])
tq = np.load(S + '/tree.npz'); TA, TT = tq['a'], tq['t']; mer = pyproj.Transformer.from_crs(4326, 3857, always_xy=True)
def grown(x, z): e, n = mer.transform(LON - (x - 5.5) / KX, LAT + (z - 3.5) / KZ); return TA[np.clip(((n - TT[5]) / TT[4]).astype(int), 0, TA.shape[0] - 1), np.clip(((e - TT[2]) / TT[0]).astype(int), 0, TA.shape[1] - 1)]
free = ((PR > 105) & (OC1 == 0)).astype(np.uint8); free = cv2.morphologyEx(free, cv2.MORPH_OPEN, np.ones((4, 4), np.uint8)); n, lab, st_, _ = cv2.connectedComponentsWithStats(free, connectivity=4)
for k in range(1, n):
    x, y, w, h, a = st_[k]
    if a < 22 or a > 2500: continue
    sub = (lab[y:y + h, x:x + w] == k); r_, c_ = np.nonzero(sub); (cx_, cy_), (w_, d_), an = cv2.minAreaRect(np.stack([c_, r_], 1).astype(np.float32) + .5)
    if min(w_, d_) < 3 or a < .5 * w_ * d_: continue
    f = math.sqrt(a / (w_ * d_)); w_, d_ = w_ * f + .6, d_ * f + .6; g = rect(X0 + x + cx_, Z0 + y + cy_, -math.radians(an), w_, d_); vx, vz = np.array(g.exterior.coords[:4]).mean(0)
    if (grown(vx + U0_ * w_ * .7, vz + V0_ * d_ * .7) > 5).mean() > .5: continue      # a big tree is no house
    extra.append([g, float(np.percentile(HT[y:y + h, x:x + w][sub], 75)) / 8, .6])
ink([q[0].buffer(1.0) for q in extra]); log(len(extra), 'more houses from the raster')
# and what has been built since: spots that look like roofs in the Sentinel-2 pictures of autumn 2026 (blender/metro_found.py) and are free in every map
n1 = len(extra)
for x_, z_, a_, w_, d_, *_q in json.load(open(H0 + '/metro_found.json')) if os.path.exists(H0 + '/metro_found.json') else []:
    for k_ in (1., .85, .7):
        g = rect(x_, z_, a_, w_ * k_, d_ * k_); m_ = np.zeros_like(OC[:64, :64]); ox_, oz_ = int(x_) - 32, int(z_) - 32
        if not (0 < ox_ - X0 < NX - 64 and 0 < oz_ - Z0 < NZ - 64) or min(w_, d_) * k_ < 4: break
        cv2.fillPoly(m_, [np.round((np.array(g.exterior.coords) - (ox_, oz_)) * 16).astype(np.int32)], 1, shift=4)
        if (OC[oz_ - Z0:oz_ - Z0 + 64, ox_ - X0:ox_ - X0 + 64] & m_).sum() < .06 * m_.sum(): extra.append([g, 3. if g.area < 60 or RS.random() < .35 else 6., .55]); ink([g.buffer(1.)]); break
n2 = len(extra) - n1; n1 = len(extra); log(n2, 'more from the pictures of 2026')
wz = np.load(S + '/wc.npz'); wa, wt = wz['a'], wz['t']; BL = np.zeros((NZ // 8, NX // 8), np.float32); gx, gz = np.meshgrid(X0 + (np.arange(NX // 8) + .5) * 8, Z0 + (np.arange(NZ // 8) + .5) * 8); BL[:] = wa[(((LAT + gz / KZ) - wt[5]) / wt[4]).astype(int), (((LON - gx / KX) - wt[2]) / wt[0]).astype(int)] == 50; BL = cv2.blur(BL, (9, 9))      # share of built-up land in 72 m
lots = 0; SEEN = []; LEAST = 16; hoodp = Polygon(M['hood']); shapely.prepare(hoodp)
for ri in sorted(range(len(roads)), key=lambda i: -roads[i]['r']):
    r = roads[ri]
    if r['c'] in ('track', 'path', 'footway', 'service'): continue
    for sd in (1, -1):
        for (ax, az), (bx, bz) in zip(r['p'], r['p'][1:]):
            Ln = math.hypot(bx - ax, bz - az); s = 2.5 + RS.random() * 3
            if Ln < 10: continue
            ux, uz = (bx - ax) / Ln, (bz - az) / Ln; nx_, nz_ = uz * sd, -ux * sd; an = math.atan2(-nx_, -nz_)
            while s < Ln - 6:
                w = RS.uniform(6.5, 11.5) if r['r'] < 2 else RS.uniform(7, 14); d = RS.uniform(7.5, 13); sb = r['h'] + (RS.uniform(1.3, 3.2) if r['r'] < 2 else RS.uniform(1.9, 3.6)); mx, mz = ax + ux * (s + w / 2), az + uz * (s + w / 2)
                i, j = int((mx - X0) // 8), int((mz - Z0) // 8)
                if not (2 < i < NX // 8 - 2 and 2 < j < NZ // 8 - 2): s += 12; continue
                b_ = BL[j, i]; p_ = 0 if b_ < .28 else min(1, (b_ - .1) / .5) * (.92 if r['r'] >= 2 else .74)
                if p_ == 0: s += 10; continue
                for dd in (d, 6.2):
                    ox, oz = mx + nx_ * (sb + dd / 2), mz + nz_ * (sb + dd / 2); X, Z = ox + ux * U_ * (w + 1) + nx_ * V_ * (dd + .8), oz + uz * U_ * (w + 1) + nz_ * V_ * (dd + .8); ii, jj = (X - X0).astype(int), (Z - Z0).astype(int); ok = ii.min() > 4 and jj.min() > 4 and ii.max() < NX - 4 and jj.max() < NZ - 4 and not OC[jj, ii].any()
                    if ok: break
                if not ok: s += 1.5; continue
                lots += 1; pr_ = float(PR[jj, ii].mean()); SEEN.append((ox, oz, pr_))
                if hoodp.contains(Point(ox, oz)) or pr_ < LEAST: s += 4; continue      # only where the building raster of 2023 sees something too; in Gandhi Nagar nothing is guessed
                if RS.random() > p_ or (grown(X, Z) > 4).mean() > .42: s += w + 1.5; continue
                t = RS.random(); h_ = (3 if t < .12 else 6 if t < .62 else 9 if t < .94 else 12) if r['r'] >= 2 else (3 if t < .38 else 6 if t < .88 else 9); g = rect(ox, oz, an, w, dd); extra.append([g, h_, .5]); cv2.fillPoly(OC, IX(g.buffer(.9)), 1, shift=4); s += w + (RS.uniform(.9, 2.2) if RS.random() < .7 else RS.uniform(3, 7))
for q in hand_ + extra: kept[len(L)] = q[0]; L.append(q)
np.save(OUT + '/seen.npy', np.array(SEEN)); log(lots, 'empty plots looked at,', len(extra) - n1, 'built on; houses now', len(kept)); np.save(OUT + '/built.npy', BL); del OC1, PR, HT, TA, tq
# ---------------------------------------------------------------- boxes (blender/realmap.py)
src = open(H0 + '/realmap.py').read(); exec(src[src.index('def boxes(p):'):src.index('def trim(q):')])
KP = list(kept.values()); KI = list(kept); KT = STRtree(KP); TRR = STRtree(LN); RH = [r['h'] for r in roads]; RC = [r['r'] for r in roads]; RS = [r['c'] in ('track', 'path', 'footway') for r in roads]
def street(x, z, reach=60):
    p = Point(x, z); b = (1e9, -1)
    for j in TRR.query(p, 'dwithin', reach): d = LN[j].distance(p) - RH[j] + (3 if RS[j] else 0); b = min(b, (d, int(j)))
    return b
def job(ks):
    out = []
    for k in ks:
        i, p = KI[k], KP[k]; h = L[i][1]; o = p.centroid; near, nj = street(o.x, o.y); H = lambda k: HN(round(o.x, 1), round(o.y, 1), k); ind = IND.contains(o); a = p.area
        if h < 1.2: h = 3 if a < 70 or H(3) < .6 else 6
        fl = int(np.searchsorted([3.7, 6.9, 10.2, 13.6, 16.8, 20, 23.2], h)) + 1; fl = min(fl, 1 if a < 14 else 2 if a < 30 else 3 if a < 45 else 9)
        if fl == 1 and a > 60 and nj >= 0 and RC[nj] >= 1 and near < 9 and H(5) < .5: fl = 2
        shed = (ind and a > 90) or (a > 420 and fl <= 2 and H(13) < .7)
        for x, z, t, w, d in boxes(p):
            best = None
            for k_ in range(4):
                a_ = math.pi / 2 - t + k_ * math.pi / 2; sn, cs = math.sin(a_), math.cos(a_); dep, wid = (w, d) if k_ % 2 == 0 else (d, w); fx, fz = x + sn * dep / 2, z + cs * dep / 2; e, j = street(fx, fz)
                if e > 1e8: e = 60
                q = Point(fx + sn * 1.6, fz + cs * 1.6); blocked = any(KP[m].contains(q) for m in KT.query(q)); sc = e + (25 if blocked else 0) + (1.5 if wid < 3 else 0)
                if best is None or sc < best[0]: best = (sc, a_, wid, dep, e, j)
            _, a_, wid, dep, e, j = best; r = RC[j] if j >= 0 else 0; kind = 3 if shed else 0 if (r >= 3 and e < 12 and H(7) < .9) or (r == 2 and e < 10 and H(7) < .8) or (r == 1 and e < 8 and H(7) < .58) or (j >= 0 and e < 5 and H(7) < .12) else 1
            out.append([x, z, math.remainder(a_, math.tau), wid, dep, fl, kind, int(H(9) * 12), H(11), i, j, min(e, 60), h])
    return out
n = len(KP); order = np.argsort([p.centroid.x for p in KP]); parts = np.array_split(order, 32)
with get_context('fork').Pool(4) as pool: B = [b for q in pool.imap(job, parts) for b in q]
# walls that nearly touch: in the old quarters house stands at house, a gap below two metres is closed from both sides
b_ = np.array([q[:5] for q in B], float); c_, s_ = np.cos(b_[:, 2]), np.sin(b_[:, 2]); at_ = lambda u, v: np.stack([b_[:, 0] + u * c_ + v * s_, b_[:, 1] - u * s_ + v * c_], -1); hw_, hd_ = b_[:, 3] / 2, b_[:, 4] / 2; PB = shapely.polygons(np.stack([at_(-hw_, -hd_), at_(hw_, -hd_), at_(hw_, hd_), at_(-hw_, hd_)], 1)); TB_ = STRtree(PB); gr_ = np.zeros((4, len(B)))
for sd_ in range(4):
    e0, e1 = (((hw_, -hd_ * .85), (hw_, hd_ * .85)), ((-hw_, -hd_ * .85), (-hw_, hd_ * .85)), ((-hw_ * .85, hd_), (hw_ * .85, hd_)), ((-hw_ * .85, -hd_), (hw_ * .85, -hd_)))[sd_]; o_ = ((1.9, 0), (-1.9, 0), (0, 1.9), (0, -1.9))[sd_]
    sg_ = shapely.linestrings(np.stack([at_(*e0), at_(*e1)], 1)); st_ = shapely.polygons(np.stack([at_(*e0), at_(*e1), at_(e1[0] + o_[0], e1[1] + o_[1]), at_(e0[0] + o_[0], e0[1] + o_[1])], 1)); i, j = TB_.query(st_, 'intersects'); k = i != j; i, j = i[k], j[k]; g = np.full(len(B), 9.); np.minimum.at(g, i, shapely.distance(sg_[i], PB[j])); gr_[sd_] = np.where((g > .12) & (g < 1.9), g / 2 - .04, 0)
for n_, q in enumerate(B):
    r_, l_, f_, k_ = gr_[:, n_]
    if gr_[:, n_].any(): u, v = (r_ - l_) / 2, (f_ - k_) / 2; q[0] += float(u * c_[n_] + v * s_[n_]); q[1] += float(-u * s_[n_] + v * c_[n_]); q[3] += float(r_ + l_); q[4] += float(f_ + k_)
log(int((gr_ > 0).any(0).sum()), 'houses closed up to their neighbours')
log(len(B), 'boxes; floors', np.bincount([b[5] for b in B]).tolist(), 'kinds', np.bincount([b[6] for b in B]).tolist())
# No house on a road, whatever it came from: outlines turned into boxes, gaps closed, houses set by hand. Every street one drives on (the town's, and the roads and the loop of the old middle as the game
# has them) keeps its width, at least 3.6 m; a box that reaches into it is cut back on the side that costs least, in two if the street runs right through it
def bits_(p, w, n=4): p = [tuple(v) for v in p]; return [LineString(p[k:k + n + 1]).buffer(w, quad_segs=3) for k in range(0, max(1, len(p) - 1), n) if len(p[k:k + n + 1]) > 1]      # (in short pieces: quick to ask)
CR_ = bits_(np.array(M['route']).reshape(-1, 3)[:, :2].tolist() + [M['route'][:2]], 10.7, 12) + [b for w, _, q in M['roads'] if len(q) > 3 for b in bits_(np.array(q).reshape(-1, 2), max(w / 2 + .35, 1.8))]
KEEP_ = CR_ + [b for r in roads for b in bits_(r['p'], max(r['h'] + .2, 1.8) if r['c'] not in ('track', 'path', 'footway', 'pedestrian') else 1.)]; TK_ = STRtree(KEEP_); shapely.prepare(KEEP_)
def fit(q, deep=0):
    g = rect(*q[:5]); near = TK_.query(g, 'intersects')
    if not len(near): return [q]
    near = unary_union([KEEP_[j] for j in near]).intersection(g); near = [e for e in (near.geoms if hasattr(near, 'geoms') else [near]) if e.geom_type == 'Polygon' and e.area > .1]
    if not near: return [q]
    near.sort(key=lambda e: -e.area)
    c, s = math.cos(q[2]), math.sin(q[2]); W, D = q[3] / 2, q[4] / 2; o = near[0]; P_ = np.concatenate([np.array(e.exterior.coords) for e in (o.geoms if hasattr(o, 'geoms') else [o]) if e.geom_type == 'Polygon']) - (q[0], q[1]); u, v = P_[:, 0] * c - P_[:, 1] * s, P_[:, 0] * s + P_[:, 1] * c
    out = [(-W, u.min() - .02, -D, D), (u.max() + .02, W, -D, D), (-W, W, -D, v.min() - .02), (-W, W, v.max() + .02, D)]; out = sorted((e for e in out if e[1] - e[0] > 2.4 and e[3] - e[2] > 2.4 and (e[1] - e[0]) * (e[3] - e[2]) > 9), key=lambda e: -(e[1] - e[0]) * (e[3] - e[2])); res = []
    if not out or deep > 5: return []
    pick = [out[0]] + [e for e in out[1:] if e[1] <= out[0][0] or e[0] >= out[0][1] or e[3] <= out[0][2] or e[2] >= out[0][3]][:1]
    for a, b, e, f in pick: x, z = (a + b) / 2, (e + f) / 2; res += fit([q[0] + x * c + z * s, q[1] - x * s + z * c, q[2], b - a, f - e, *q[5:]], deep + 1)
    return res
n_ = len(B); a_ = sum(q[3] * q[4] for q in B); cut_ = 0; B_ = []
for q in B: k_ = fit(list(q)); cut_ += not (len(k_) == 1 and k_[0][3] == q[3] and k_[0][4] == q[4]); B_ += k_
B = B_; log('boxes cut back from a road:', cut_, 'boxes', n_, '->', len(B), 'area lost', round(a_ - sum(q[3] * q[4] for q in B)), 'm2')
BP = [rect(*b[:5]) for b in B]; BT = STRtree(BP)
trees = []      # (blender/metro_trees.py puts them in)
# ---------------------------------------------------------------- real names on real houses
import pyarrow.parquet as pq
GROUP = {'medical': ('pharmacy_and_drug_store',), 'hospital': ('hospital', 'health_care', 'specialized_health_care', 'medical_service', 'reproductive_perinatal_and_womens_care', 'outpatient_care_facility', 'specialized_medical_facility', 'physical_medicine_and_rehabilitation'), 'clinic': ('dental_clinic', 'diagnostics_imaging_or_lab_service', 'vision_or_eye_care_clinic', 'complementary_and_alternative_medicine', 'wellness_service'),
  'food': ('restaurant', 'cafe', 'casual_eatery', 'fast_food_restaurant', 'coffee_shop', 'food_and_drink', 'food_service', 'non_alcoholic_beverage_venue'), 'sweets': ('food_and_beverage_store', 'convenience_store', 'superstore', 'farmers_market'), 'cloth': ('fashion_and_apparel_store', 'personal_care_and_beauty_store', 'flowers_and_gifts_store', 'toys_and_games_store'), 'mobile': ('electronics_store', 'telecommunications_service', 'technical_service', 'printing_service', 'media_service', 'design_service'),
  'hardware': ('hardware_home_and_garden_store', 'supplier_or_distributor', 'building_or_construction_service', 'home_service', 'agricultural_service', 'b2b_service', 'manufacturer'), 'auto': ('automotive_service', 'auto_dealer', 'vehicle_dealer', 'vehicle_parts_store', 'vehicle_service', 'rental_service'), 'bank': ('bank_or_credit_union', 'financial_service', 'atm'), 'hotel': ('hotel', 'lodging', 'resort'), 'hall': ('event_or_party_service',),
  'school': ('education', 'place_of_learning', 'college_university', 'specialty_school', 'high_school', 'elementary_school', 'preschool', 'educational_service', 'campus_building', 'research_institute'), 'class': ('tutoring_service',), 'gov': ('government_office', 'courthouse', 'police_station', 'fire_station', 'civic_organization', 'public_transit_facility_or_service', 'community_center', 'library', 'electric_utility_provider'), 'temple': ('hindu_place_of_worship', 'religious_organization'), 'mosque': ('muslim_place_of_worship',), 'church': ('christian_place_of_worship',), 'fuel': ('gas_station',), 'cinema': ('movie_theater',), 'salon': ('personal_or_beauty_service', 'laundry_service'), 'gym': ('gym', 'sport_or_fitness_facility'), 'shop': ('shopping', 'specialty_store', 'sporting_goods_store', 'arts_crafts_and_hobby_store', 'books_music_and_video_store', 'shopping_mall', 'animal_and_pet_store')}
CAT = {c: g for g, v in GROUP.items() for c in v}; OSMK = {'hospital': 'hospital', 'clinic': 'clinic', 'dentist': 'clinic', 'doctors': 'clinic', 'pharmacy': 'medical', 'bank': 'bank', 'atm': 'bank', 'school': 'school', 'college': 'school', 'university': 'school', 'fuel': 'fuel', 'restaurant': 'food', 'cafe': 'food', 'fast_food': 'food', 'events_venue': 'hall', 'police': 'gov', 'townhall': 'gov', 'post_office': 'gov', 'bus_station': 'gov', 'cinema': 'cinema', 'place_of_worship': 'temple', 'marketplace': 'shop'}
PL = []; norm = lambda s: re.sub(r'[^a-z0-9\u0900-\u097f]', '', s.lower())
def add(nm, g, x, z, cf, src):
    nm = re.sub(r'\s+', ' ', re.sub(r'[|•·*_#]+', ' ', nm)).strip(' ,.-'); q = norm(nm)
    if not (2 < len(q) and len(nm) < 70) or not (X0 < x < X1 and Z0 < z < Z1): return
    for p in PL:
        if abs(p['x'] - x) < 160 and abs(p['z'] - z) < 160 and (p['q'] == q or (len(q) > 7 and len(p['q']) > 7 and (q[:9] == p['q'][:9]))): return
    PL.append(dict(n=nm, g=g, x=round(x, 1), z=round(z, 1), c=cf, q=q, s=src))
osmn = [(x, z, t) for x, z, t in N.values() if 'name' in t] + [(*np.mean(xy(nd), 0), t) for nd, t in W.values() if 'name' in t and 'highway' not in t and len(xy(nd))]
for x, z, t in osmn:
    g = OSMK.get(t.get('amenity')) or ('shop' if 'shop' in t else 'hotel' if t.get('tourism') in ('hotel', 'guest_house') else 'hospital' if t.get('healthcare') == 'hospital' else 'gov' if 'office' in t else None)
    if t.get('amenity') == 'place_of_worship': g = {'muslim': 'mosque', 'buddhist': 'vihara', 'christian': 'church', 'jain': 'temple'}.get(t.get('religion'), 'temple')
    if 'place' in t: g = 'area:' + t['place']
    add(t.get('name:en') or t['name'], g or 'spot', x, z, 1, 'o')
for q in pq.read_table(S + '/ovt_place.parquet').to_pylist():
    nm = (q['names'] or {}).get('primary'); cf = q['confidence'] or 0; g = CAT.get(q['basic_category'])
    if not nm or cf < .35 or q.get('operating_status') == 'permanently_closed' or not g: continue
    p = shapely.from_wkb(q['geometry']); low = nm.lower(); g = 'temple' if re.search(r'mandir|temple|devasthan', low) else 'vihara' if re.search(r'vihar\b|buddha', low) and g in ('temple', 'church') else 'mosque' if re.search(r'masjid|dargah', low) else 'fuel' if re.search(r'petrol|fuel', low) else g; add(nm, g, *G(p.x, p.y), round(cf, 2), 'v')
# the open lists mix up trades now and then; the name itself says it better
SAY = [('hall', r'lawn|mangal|sabhagruha|banquet|celebration'), ('auto', r'tyre|tractor|motor|automobile|bajaj|yamaha|hero |tvs|honda|nexa|suzuki|hyundai|renault|ford|vehicle|bike|scooter|battery|batteries|logistic|courier|cargo|travels|tours|ट्रॅक्टर'), ('jewel', r'jewel|sarafa|gold'), ('salon', r'saloon|salon|beauty|parlou?r|makeup|makeover|hair'), ('clinic', r'dental|clinic|nursing|patholog|diagnos|optical|homoeo|homeo|netralay|chikitsal|arogya|physio|ayurved'), ('hospital', r'hospital|orthopa?edic|trauma|multispecial'), ('medical', r'medical|medicine|chemist|pharma'), ('food', r'restaurant|dhaba|caf[eé]|briyani|biryani|chicken|kitchen|pizza|bhojan|tea '), ('sweets', r'sweet|mithai|kachori|dairy|bakery|chiwda|farsan'),
    ('shop', r'kirana|bazaa?r|general store|provi|super ?mart|trader|agencies|flower|enterprise'), ('cloth', r'saree|cloth|fashion|butik|boutique|dress|vastra|tailor|collection'), ('mobile', r'mobile|computer|electronic|studio|digital|photo|cctv|samsung|idea store'), ('hardware', r'hardware|marble|granite|tiles|electrical|furniture|paint|plywood|steel|construction|interior|shutter|industr'), ('class', r'class(es)?\b|coaching|academy|institute(?! of)|aakash'), ('gym', r'\bgym|fitness'), ('school', r'school|vidyala|college|mahavidyala|polytechnic|convent|montessori'), ('bank', r'\bbank|finance|atm\b|nagari|urban co')]
for p in PL:
    if p['g'].startswith('area') or p['g'] in ('spot', 'temple', 'mosque', 'vihara', 'church', 'fuel', 'cinema'): continue
    low = p['n'].lower(); g = next((g for g, r in SAY if re.search(r, low)), None)
    if g and g != p['g'] and not (p['g'] == 'gov' and g in ('hospital', 'school')) and not (p['g'] == 'hotel' and g == 'food' and 'hotel' in low): p['g'] = g
log(len(PL), 'places', __import__('collections').Counter(p['g'].split(':')[0] for p in PL).most_common(30))
FR = np.array([(b[0] + math.sin(b[2]) * b[4] / 2, b[1] + math.cos(b[2]) * b[4] / 2) for b in B]); cx = np.array([b[:2] for b in B]); AR = np.array([b[3] * b[4] for b in B]); slots = {}; hung = 0
WALK = {'school': (120, 90), 'hospital': (70, 60), 'gov': (90, 60), 'hall': (90, 120), 'hotel': (60, 50), 'cinema': (80, 150)}
for p in sorted(PL, key=lambda p: -p['c']):
    if p['g'].startswith('area') or p['g'] in ('spot', 'temple', 'mosque', 'vihara', 'church', 'fuel') or (CB[0] < p['x'] < CB[1] and CB[2] < p['z'] < CB[3]): continue
    reach, amin = WALK.get(p['g'], (55, 14)); d = np.hypot(FR[:, 0] - p['x'], FR[:, 1] - p['z']); c = np.nonzero(d < reach)[0]; best = None
    for j in c:
        b = B[j]; n = max(1, round(b[3] / 3.2)); used = slots.get(int(j), []); cap = max(1, (n + 1) // 2) if p['g'] not in WALK else 1
        if len(used) >= cap or b[4] < 2.5 or b[3] < 3 or (used and p['g'] in WALK): continue
        s = d[j] + (0 if b[6] in (0, 2) else 7) + (12 if AR[j] < amin else 0) + b[11] * .8 + (18 if b[6] == 3 and p['g'] not in ('auto', 'hardware', 'hall') else 0) + (10 if b[10] < 0 else 0)
        if best is None or s < best[0]: best = (s, int(j))
    if not best: continue
    j = best[1]; slots.setdefault(j, []).append([p['n'], p['g']]); hung += 1; b = B[j]; p['b'] = j
    if p['g'] in ('school', 'gov', 'hospital') and AR[j] > 60 or p['g'] == 'school': b[6] = 2
    elif b[6] in (1, 3) and p['g'] not in ('school', 'gov'): b[6] = 0
log(hung, 'names hung on houses')
J = lambda v, n=2: round(float(v), n)
json.dump(dict(ext=[X0, X1, Z0, Z1], core=CB, weed=HAND['weed'], roads=[dict(h=r['h'], c=r['c'], r=r['r'], one=r['one'], n=r['n'], nd=r['nd'], p=[[J(a), J(b)] for a, b in r['p']], br=r['bridge'], **({'hm': r['hm']} if 'hm' in r else {})) for r in roads], areas=[[k, [[[J(a, 1), J(b, 1)] for a, b in g.exterior.coords] for g in (q.geoms if q.geom_type == 'MultiPolygon' else [q])], n] for k, q, n in areas], rails=[[k, [[J(a), J(b)] for a, b in p]] for k, p in rails], power=[[k, [[J(a, 1), J(b, 1)] for a, b in p]] for k, p in power], streams=[[k, [[J(a, 1), J(b, 1)] for a, b in p]] for k, p in streams], towers=towers, wtower=wtower, mast=mast,
  boxes=[[J(b[0], 2), J(b[1], 2), J(b[2], 4), J(b[3]), J(b[4]), b[5], b[6], b[7], J(b[8], 3), int(b[9]), int(b[10]), J(b[11], 1), J(b[12], 1)] for b in B], new=NEW0, trees=trees, places=[{k: v for k, v in p.items() if k != 'q'} for p in PL], boards={str(k): v for k, v in slots.items()}), open(OUT + '/map.json', 'w'), separators=(',', ':'), ensure_ascii=False); log('map.json', os.path.getsize(OUT + '/map.json') // 1024, 'KB')
