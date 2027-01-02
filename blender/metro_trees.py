"""The whole of Yavatmal for the Android app, step 1b: every tree the canopy map sees, scrub, and what each road is paved with.
   python3 blender/metro_trees.py <python libs> <raw data dir> <core map.json> <core solids.json> <work dir>     -> map.json gets 'trees' and roads[].m
The canopy height map (Meta / WRI, 1 m) lies 5.5 m and 3.5 m off the outlines of the houses: measured by laying one over the other. A crown reaches over roofs and lanes, a trunk does not:
where the highest point of a crown hangs over a house or a road, the trunk stands at the nearest free spot beside it."""
import sys; sys.path.insert(0, sys.argv[1]); import json, math, os, time; import numpy as np, cv2, pyproj, shapely
from shapely import STRtree; from shapely.geometry import LineString, Point, Polygon; from shapely.ops import unary_union
RAW, CORE, SOL, WK = sys.argv[2:6]; T0 = time.time(); log = lambda *a: print('[%5.1f]' % (time.time() - T0), *a, flush=True); M, C = json.load(open(WK + '/map.json')), json.load(open(CORE)); X0, X1, Z0, Z1 = M['ext']; CB = M['core']
LAT, LON, KX, KZ, OFF = 20.394415, 78.129098, 104345, 110700, (5.5, 3.5); R = np.random.default_rng(5)
def rects(B): a = np.array([b[:5] for b in B], float); c, s = np.cos(a[:, 2]), np.sin(a[:, 2]); return shapely.polygons(np.stack([np.stack([a[:, 0] + u * a[:, 3] / 2 * c + v * a[:, 4] / 2 * s, a[:, 1] - u * a[:, 3] / 2 * s + v * a[:, 4] / 2 * c], -1) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1))
SDF = np.load(CORE.rsplit('/', 1)[0] + '/in.npy'); sdc = lambda x, z: SDF[np.clip(np.asarray(z, float) + 1400, 0, 2799).astype(int), np.clip(np.asarray(x, float) + 1400, 0, 2799).astype(int)]; incore = lambda x, z, m=0: sdc(x, z) > -m
# ---- what no trunk may stand on
sol = [q for q in json.load(open(SOL)) if len(q) > 5]; disc = shapely.points([(q[0], q[1]) for q in sol if q[2] is None]); disc = shapely.buffer(disc, np.array([max(.2, q[3] or 0) for q in sol if q[2] is None]), quad_segs=2)
HOUSE = STRtree(np.concatenate([rects(M['boxes']), rects(C['buildings']), rects([[q[0], q[1], q[2], 2 * q[3], 2 * q[4]] for q in sol if q[2] is not None]), disc]))
RT = np.array(C['route']).reshape(-1, 3)[:, :2]; way = [LineString(r['p']).buffer(r['h'] + (1.3 if r['r'] >= 2 else .6 if r['r'] == 1 else .35)) for r in M['roads'] if len(r['p']) > 1] + [LineString([*map(tuple, RT), tuple(RT[0])]).buffer(13.2)] + [LineString(list(zip(f[::2], f[1::2]))).buffer(h + 1) for h, k, f in C['roads'] if len(f) >= 4]
pair = lambda f: Polygon(list(zip(f[::2], f[1::2]))); KEEP = [pair(C['ground']).buffer(9), shapely.box(52, -613, 132, -543), shapely.box(145.5, 15.5, 191, 53.5)]      # the Postal Ground stays as it is; the yard of the bus stand, the hall beside the Collector's office
for a, x, z, r in ((-.119, 241, 196, 74), (-.157, -565, -570.5, 62), (-.157, -638.5, -589, 26), (-.157, -637, -555, 22), (0, 234, -508.2, 30)): KEEP.append(Point(x + 5 * math.cos(a), z).buffer(r))      # school, Azad Maidan, akhada, clay modeller, pandal: scenes are played there
WATER = [Polygon(p).buffer(1) for k, ps, _ in M['areas'] if k in ('natural=water', 'landuse=reservoir') for p in ps]; SITE = json.load(open(__file__.rsplit('/', 1)[0] + '/metro_sites.json')).get('clear', [])
HARD = STRtree(np.concatenate([np.array(way + KEEP + WATER + [LineString(p).buffer(5.5) for _, p in M['rails']] + [LineString(p).buffer(3) for _, p in M['streams']], object), rects(SITE)])); log('ground')
def blocked(x, z): p = shapely.points(x, z); b = np.zeros(len(x), bool); b[np.unique(HOUSE.query(p, 'dwithin', .9)[0])] = True; b[np.unique(HARD.query(p, 'intersects')[0])] = True; return b
# ---- the tops of the crowns
q = np.load(RAW + '/tree.npz'); A, T = q['a'], q['t']; F = cv2.GaussianBlur(A.astype(np.float32), (0, 0), .8); inv = pyproj.Transformer.from_crs(3857, 4326, always_xy=True)
def tops(win, lo_, hi_):
    r, c = np.nonzero((F >= cv2.dilate(F, np.ones((win, win), np.uint8))) & (F > lo_) & (F <= hi_)); lo, la = inv.transform(T[2] + (c + .5) * T[0], T[5] + (r + .5) * T[4]); x, z = -(lo - LON) * KX + OFF[0], (la - LAT) * KZ + OFF[1]; k = (x > X0 + 2) & (x < X1 - 2) & (z > Z0 + 2) & (z < Z1 - 2); return x[k], z[k], F[r, c][k]
x, z, hh = tops(5, 3.2, 99); peak = np.ones(len(x), bool); r, c = np.nonzero(F[1::3, 1::3] > 3.4); r, c = r * 3 + 1 + R.integers(-1, 2, len(r)), c * 3 + 1 + R.integers(-1, 2, len(c)); r, c = np.clip(r, 0, F.shape[0] - 1), np.clip(c, 0, F.shape[1] - 1)
lo, la = inv.transform(T[2] + (c + .5) * T[0], T[5] + (r + .5) * T[4]); X, Z = -(lo - LON) * KX + OFF[0], (la - LAT) * KZ + OFF[1]; k = (X > X0 + 2) & (X < X1 - 2) & (Z > Z0 + 2) & (Z < Z1 - 2); x, z, hh, peak = np.append(x, X[k]), np.append(z, Z[k]), np.append(hh, F[r, c][k]), np.append(peak, np.zeros(k.sum(), bool))      # and under wide roofs of leaves as many trunks as it takes to carry them
u = R.random(len(x)); log(int(peak.sum()), 'tops,', len(x), 'candidates')
# kinds: neem 0, rain tree 1, peepal 2, banyan 3, bush 4, palm 5; TOP their height, CR half the width of the crown
sp = np.where(hh > 12, np.where(u < .30, 3, np.where(u < .70, 1, 2)), np.where(hh > 8, np.where(u < .62, 0, np.where(u < .84, 1, 2)), np.where(u < .86, 0, np.where(u < .92, 5, 2)))); TOP = np.array([9.2, 11, 10.5, 9.5, 2.2, 8.5]); CR = np.array([3.4, 6.0, 4.0, 4.6, .8, 2.6]); WIDE = 1.22; sc = np.clip(hh / TOP[sp], .42, 1.45) * WIDE; rad = CR[sp] * sc      # (crowns here spread wider than the scans: drawn 1.22 wider, the height kept, see join() in flora.js)
near, cnt, keep = {}, {}, np.zeros(len(x), bool)      # the tallest first; a lower one only where the crowns of the others leave light: the cover of the picture with far fewer trees
for t in C['trees']: near.setdefault((int(t[0] // 8), int(t[1] // 8)), []).append((t[0], t[1], 3.2 * t[3]))
town = np.zeros(len(x), bool); town[np.unique(HOUSE.query(shapely.points(x, z), 'dwithin', 38)[0])] = True
for k in np.argsort(-(hh + town * 2 + peak * 2.5), kind='stable'):
    xx, zz, r = x[k], z[k], rad[k]; cx, cz = int(xx // 8), int(zz // 8); q = (int(xx // 256), int(zz // 256))
    if cnt.get(q, 0) >= 560 or (not town[k] and cnt.get(e := ('t', int(xx // 64), int(zz // 64)), 0) >= 34) or any((xx - a) ** 2 + (zz - b) ** 2 < (.92 * (c + r * .5)) ** 2 for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b, c in near.get((cx + i, cz + j), ())): continue
    keep[k] = True; near.setdefault((cx, cz), []).append((xx, zz, r)); cnt[q] = cnt.get(q, 0) + 1; e = ('t', int(xx // 64), int(zz // 64)); cnt[e] = cnt.get(e, 0) + 1      # (64 m at a time: one tall grove must not use up what the rest of the wood needs)
x, z, sp, sc, rad = x[keep], z[keep], sp[keep], sc[keep], rad[keep]; bad = blocked(x, z); log(len(x), 'crowns,', int(bad.sum()), 'over a house or a road')
for d in (1.6, 3.0, 4.6):      # the trunk steps aside, no further than its crown reaches
    for a in R.permutation(8) * math.pi / 4:
        i = np.nonzero(bad & (rad * 1.35 > d))[0]
        if not len(i): break
        X, Z = x[i] + math.cos(a) * d, z[i] + math.sin(a) * d; ok = ~blocked(X, Z); x[i[ok]] = X[ok]; z[i[ok]] = Z[ok]; bad[i[ok]] = False
x, z, sp, sc = x[~bad], z[~bad], sp[~bad], sc[~bad]; trees = [[round(float(a), 1), round(float(b), 1), int(s), round(float(k), 2)] for a, b, s, k in zip(x, z, sp, sc)]; log(len(trees), 'trees,', int(incore(x, z).sum()), 'of them in the old centre;', int(bad.sum()), 'found no place')
# ---- round the school of Gandhi Nagar: tree by tree as the satellite shows them today (the canopy map is some years old)
for q in [json.load(open(__file__.rsplit('/', 1)[0] + '/metro_hand.json'))['trees']]:
    a0, a1, b0, b1 = q['area']; trees = [t for t in trees if not (a0 < t[0] < a1 and b0 < t[1] < b1)]; hx_, hz_, hr_ = np.array(q['at'], float).T; b = blocked(hx_, hz_)
    for d in (1.5, 3, 4.5, 6):
        for a in np.arange(8) * math.pi / 4: X, Z = hx_ + math.cos(a) * d, hz_ + math.sin(a) * d; ok = b & ~blocked(X, Z); hx_[ok], hz_[ok] = X[ok], Z[ok]; b &= ~ok
    trees += [[round(float(a), 1), round(float(c), 1), 1 if r >= 6 else 0, round(float(r / (6. if r >= 6 else 3.4)), 2)] for a, c, r, bad_ in zip(hx_, hz_, hr_, b) if not bad_]; log(int((~b).sum()), 'of', len(b), 'trees set by hand')
# ---- the swamp round the lake: thick bushes, some young trees, denser along the nalas
    W_ = Polygon(M['weed'][0]).buffer(0); H_ = json.load(open(__file__.rsplit('/', 1)[0] + '/metro_hand.json')); W_ = W_.difference(shapely.union_all([Polygon(p).buffer(0) for p in H_['mats']])); NL = shapely.union_all([LineString(p) for _, p in H_['streams']]); x0_, z0_, x1_, z1_ = W_.bounds; n_ = int((x1_ - x0_) * (z1_ - z0_) / 7)
    sx_, sz_ = R.uniform(x0_, x1_, n_), R.uniform(z0_, z1_, n_); P_ = shapely.points(sx_, sz_); d_ = shapely.distance(P_, NL); ok = (shapely.contains(W_, P_) | (d_ < 11)) & ~blocked(sx_, sz_) & (d_ > 3.4); g_ = {}; m0_ = len(trees)
    for a, c, d, u_, v_ in zip(sx_[ok], sz_[ok], d_[ok], R.random(int(ok.sum())), R.random(int(ok.sum()))):
        tree = u_ < (.22 if d < 14 else .07); r = 2.6 if tree else 1.7; i, j = int(a // 6), int(c // 6)
        if any(math.hypot(a - e, c - f) < r + w for a_ in (-1, 0, 1) for c_ in (-1, 0, 1) for e, f, w in g_.get((i + a_, j + c_), ())): continue
        g_.setdefault((i, j), []).append((a, c, r)); trees.append([round(float(a), 1), round(float(c), 1), 0 if tree else 4, round(float(.55 + .4 * v_ if tree else 1.1 + .9 * v_), 2)])
    log(len(trees) - m0_, 'in the swamp round the lake')
# ---- scrub between knee and head height
x, z, hh = tops(7, 1.2, 3.2); b = blocked(x, z) | incore(x, z); x, z, hh = x[~b], z[~b], hh[~b]; nb = {}; sb = {}; n0 = len(trees)
for k in R.permutation(len(x)):
    q = (int(x[k] // 256), int(z[k] // 256))
    i, j = int(x[k] // 3), int(z[k] // 3)
    if nb.get(q, 0) >= 150 or any(math.hypot(x[k] - a, z[k] - b) < 2.4 for a_ in (-1, 0, 1) for c_ in (-1, 0, 1) for a, b in sb.get((i + a_, j + c_), ())): continue      # (an even roof of leaves is its own highest point everywhere: without the distance all 150 stood on one heap)
    sb.setdefault((i, j), []).append((x[k], z[k]))
    nb[q] = nb.get(q, 0) + 1; trees.append([round(float(x[k]), 1), round(float(z[k]), 1), 4, round(float(np.clip(hh[k] / 2.2, .6, 1.5)), 2)])
log(len(trees) - n0, 'bushes')
# ---- the gardens of the built-up town: what the canopy map is too coarse for. The satellite sees green between the houses: a small neem, a palm, bushes at the walls and on the plots still empty
s2 = np.load(RAW + ('/s2_green.npz' if os.path.exists(RAW + '/s2_green.npz') else '/s2.npz')); a2, t2 = s2['a'].astype(np.float32), s2['t']; fit = json.load(open(WK + '/s2fit.json')); BL = np.load(WK + '/built.npy')
def leafy(x, z): e, no = fit[0] + x * fit[1] + z * fit[2], fit[3] + x * fit[4] + z * fit[5]; c = a2[:, np.clip(((no - t2[5]) / t2[4]).astype(int), 0, a2.shape[1] - 1), np.clip(((e - t2[2]) / t2[0]).astype(int), 0, a2.shape[2] - 1)]; return np.clip((c[1] - .5 * c[0] - .5 * c[2]) / (c.sum(0) / 3 + 1) * 4.2 + .1, 0, 1)
b_ = np.array([q[:7] for q in M['boxes'] if q[6] in (1, 2)]); k = R.random(len(b_)) < .62; b_ = b_[k]; sx, u = np.where(R.random(len(b_)) < .5, -1, 1), R.random(len(b_)); lx, lz = sx * (b_[:, 3] / 2 + R.uniform(.9, 2.2, len(b_))), np.where(u < .55, b_[:, 4] / 2 + R.uniform(1.0, 2.4, len(b_)), -b_[:, 4] / 2 - R.uniform(.8, 2.6, len(b_))); c, s = np.cos(b_[:, 2]), np.sin(b_[:, 2]); gx, gz = b_[:, 0] + lx * c + lz * s, b_[:, 1] - lx * s + lz * c
n = int((X1 - X0) * (Z1 - Z0) / 60); px, pz = R.uniform(X0 + 3, X1 - 3, n), R.uniform(Z0 + 3, Z1 - 3, n); bl = BL[((pz - Z0) // 8).astype(int), ((px - X0) // 8).astype(int)]; k = (bl > .22) & (R.random(n) < (.18 + .62 * leafy(px, pz)) * np.clip(bl * 2.2, 0, 1)); x, z = np.concatenate([gx, px[k]]), np.concatenate([gz, pz[k]]); door = np.arange(len(x)) < len(gx); m = ~(blocked(x, z) | incore(x, z, 4)); x, z, door = x[m], z[m], door[m]; have, nt, nb = {}, {}, {}
for t in trees: have.setdefault((int(t[0] // 4), int(t[1] // 4)), []).append((t[0], t[1], .75 if t[2] == 4 else 1.9))
n0 = len(trees); u, v = R.random(len(x)), R.random(len(x))
for k in R.permutation(len(x)):
    tree = u[k] < (.62 if door[k] else .36); sp_ = (5 if v[k] < .24 else 2 if v[k] < .32 else 0) if tree else 4; r = 1.9 if tree else .8; i, j = int(x[k] // 4), int(z[k] // 4); q = (int(x[k] // 256), int(z[k] // 256)); D = nt if tree else nb
    if D.get(q, 0) >= (130 if tree else 260) or any(math.hypot(x[k] - a, z[k] - b) < r + c for a_ in (-1, 0, 1) for c_ in (-1, 0, 1) for a, b, c in have.get((i + a_, j + c_), ())): continue
    D[q] = D.get(q, 0) + 1; have.setdefault((i, j), []).append((x[k], z[k], r)); trees.append([round(float(x[k]), 1), round(float(z[k]), 1), sp_, round(float(R.uniform(.62, .95) if sp_ == 5 else R.uniform(.46, .88) if tree else R.uniform(.45, 1.15)), 2)])
log(len(trees) - n0, 'in gardens and on empty plots')
# ---- and what has grown since the canopy map: open land that is no field, still green in the dry air of December 2026
if os.path.exists(RAW + '/ms_20261211.npz'):
    z_ = np.load(RAW + '/ms_20261211.npz'); nd = z_['a'].astype(np.float32); nd = (nd[3] - nd[2]) / (nd[3] + nd[2] + 1); t_ = z_['t']; w_ = np.load(RAW + '/wc.npz'); wa, wt = w_['a'], w_['t']; n = int((X1 - X0) * (Z1 - Z0) / 55); px, pz = R.uniform(X0 + 3, X1 - 3, n), R.uniform(Z0 + 3, Z1 - 3, n)
    e, no = fit[0] + (px - 9) * fit[1] + (pz - 5) * fit[2], fit[3] + (px - 9) * fit[4] + (pz - 5) * fit[5]; g_ = nd[np.clip(((no - t_[5]) / t_[4]).astype(int), 0, nd.shape[0] - 1), np.clip(((e - t_[2]) / t_[0]).astype(int), 0, nd.shape[1] - 1)]
    lon_, lat_ = LON - px / KX, LAT + pz / KZ; c_ = wa[np.clip(((lat_ - wt[5]) / wt[4]).astype(int), 0, wa.shape[0] - 1), np.clip(((lon_ - wt[2]) / wt[0]).astype(int), 0, wa.shape[1] - 1)]; k = np.isin(c_, (10, 20, 30, 50)) & (g_ > .40) & (R.random(n) < np.clip((g_ - .32) * 2.4, 0, .75)); px, pz, g_ = px[k], pz[k], g_[k]; k = ~(blocked(px, pz) | incore(px, pz)); px, pz, g_ = px[k], pz[k], g_[k]; n0 = len(trees); u, v = R.random(len(px)), R.random(len(px))
    for k in R.permutation(len(px)):
        tree = u[k] < np.clip((g_[k] - .42) * 2.2, 0, .5); r = 2.3 if tree else 1.; i, j = int(px[k] // 4), int(pz[k] // 4); q = (int(px[k] // 256), int(pz[k] // 256)); D = nt if tree else nb
        if D.get(q, 0) >= (170 if tree else 300) or any(math.hypot(px[k] - a, pz[k] - b) < r + c for a_ in (-1, 0, 1) for c_ in (-1, 0, 1) for a, b, c in have.get((i + a_, j + c_), ())): continue
        D[q] = D.get(q, 0) + 1; have.setdefault((i, j), []).append((px[k], pz[k], r)); trees.append([round(float(px[k]), 1), round(float(pz[k]), 1), (2 if v[k] < .1 else 0) if tree else 4, round(float(R.uniform(.5, .95) if tree else R.uniform(.6, 1.3)), 2)])
    log(len(trees) - n0, 'grown since the canopy map')
# ---- the belts of trees along fields and streams: in May the fields are bare, what is green then is a tree (or a garden, or a watered field: those lie in big even blocks and stay fields)
if os.path.exists(RAW + '/dry_20260512.npz'):
    z_ = np.load(RAW + '/dry_20260512.npz'); nd = z_['a'].astype(np.float32); nd = (nd[3] - nd[2]) / (nd[3] + nd[2] + 1); t_ = z_['t']; n = int((X1 - X0) * (Z1 - Z0) / 40); px, pz = R.uniform(X0 + 3, X1 - 3, n), R.uniform(Z0 + 3, Z1 - 3, n); K_ = np.ones((9, 9), np.uint8); gn = (nd > .33).astype(np.uint8); even = cv2.dilate(cv2.erode(gn, K_), K_) > 0
    e, no = fit[0] + (px - 9) * fit[1] + (pz - 2) * fit[2], fit[3] + (px - 9) * fit[4] + (pz - 2) * fit[5]; r_, q_ = np.clip(((no - t_[5]) / t_[4]).astype(int), 0, nd.shape[0] - 1), np.clip(((e - t_[2]) / t_[0]).astype(int), 0, nd.shape[1] - 1); g_, ev = nd[r_, q_], even[r_, q_]; lon_, lat_ = LON - px / KX, LAT + pz / KZ; c_ = wa[np.clip(((lat_ - wt[5]) / wt[4]).astype(int), 0, wa.shape[0] - 1), np.clip(((lon_ - wt[2]) / wt[0]).astype(int), 0, wa.shape[1] - 1)]
    k = (g_ > .31) & (c_ != 80) & ~(ev & (c_ == 40)) & (R.random(n) < np.clip((g_ - .24) * 4, 0, .85)); px, pz, g_ = px[k], pz[k], g_[k]; k = ~(blocked(px, pz) | incore(px, pz)); px, pz, g_ = px[k], pz[k], g_[k]; n0 = len(trees); u, v = R.random(len(px)), R.random(len(px)); nm = {}
    for k in R.permutation(len(px)):
        r = 2.4; i, j = int(px[k] // 4), int(pz[k] // 4); q = (int(px[k] // 256), int(pz[k] // 256))
        if nm.get(q, 0) >= 420 or any(math.hypot(px[k] - a, pz[k] - b) < r + c for a_ in (-1, 0, 1) for c_ in (-1, 0, 1) for a, b, c in have.get((i + a_, j + c_), ())): continue
        nm[q] = nm.get(q, 0) + 1; have.setdefault((i, j), []).append((px[k], pz[k], r)); trees.append([round(float(px[k]), 1), round(float(pz[k]), 1), 2 if v[k] < .08 else 0, round(float(R.uniform(.6, 1.2)), 2)])
    log(len(trees) - n0, 'still green in May')
# ---- laid out plots (the industrial estate, new layouts with their lanes) are no fields: grass, scattered thorn bushes and small trees. The mask tells metro_light.py too
PLT = np.zeros(BL.shape, np.uint8); c8 = lambda p: np.round(((np.array(p, float) - (X0, Z0)) / 8 - .5) * 16).astype(np.int32)
for k_, ps, _ in M['areas']:
    if k_.startswith(('landuse=industrial', 'landuse=residential', 'landuse=commercial')): [cv2.fillPoly(PLT, [c8(p)], 1, shift=4) for p in ps]
[cv2.polylines(PLT, [c8(r['p'])], False, 1, 9, shift=4) for r in M['roads'] if r['c'] in ('residential', 'living_street') and len(r['p']) > 1]; np.save(WK + '/plots.npy', PLT)
if os.path.exists(RAW + '/ms_20261211.npz'):
    z_ = np.load(RAW + '/ms_20261211.npz'); nd = z_['a'].astype(np.float32); nd = (nd[3] - nd[2]) / (nd[3] + nd[2] + 1); t_ = z_['t']; n = int((X1 - X0) * (Z1 - Z0) / 60); px, pz = R.uniform(X0 + 3, X1 - 3, n), R.uniform(Z0 + 3, Z1 - 3, n); e, no = fit[0] + (px - 9) * fit[1] + (pz - 5) * fit[2], fit[3] + (px - 9) * fit[4] + (pz - 5) * fit[5]
    g_ = nd[np.clip(((no - t_[5]) / t_[4]).astype(int), 0, nd.shape[0] - 1), np.clip(((e - t_[2]) / t_[0]).astype(int), 0, nd.shape[1] - 1)]; q_ = ((pz - Z0) // 8).astype(int), ((px - X0) // 8).astype(int); k = (PLT[q_] > 0) & (BL[q_] < .3) & (g_ > .24) & (R.random(n) < np.clip((g_ - .20) * 1.6, 0, .45)); px, pz, g_ = px[k], pz[k], g_[k]; k = ~(blocked(px, pz) | incore(px, pz)); px, pz, g_ = px[k], pz[k], g_[k]; n0 = len(trees); np_ = {}
    for x_, z_, u_, v_ in zip(px, pz, R.random(len(px)), R.random(len(px))):
        i, j = int(x_ // 4), int(z_ // 4); q = (int(x_ // 256), int(z_ // 256)); tree = u_ < .22; r = 2.4 if tree else 1.3
        if np_.get(q, 0) >= 260 or any(math.hypot(x_ - a, z_ - b) < r + c for a_ in (-1, 0, 1) for c_ in (-1, 0, 1) for a, b, c in have.get((i + a_, j + c_), ())): continue
        np_[q] = np_.get(q, 0) + 1; have.setdefault((i, j), []).append((x_, z_, r)); trees.append([round(float(x_), 1), round(float(z_), 1), 0 if tree else 4, round(float(.42 + .4 * v_ if tree else .8 + .9 * v_), 2)])
    log(len(trees) - n0, 'on laid out plots')
# ---- hedges and scrub: rows greener than the land beside them (December 2026), and bushes strewn over open land that is neither field nor street
if os.path.exists(RAW + '/ms_20261211.npz'):
    z_ = np.load(RAW + '/ms_20261211.npz'); nd = z_['a'].astype(np.float32); nd = (nd[3] - nd[2]) / (nd[3] + nd[2] + 1); t_ = z_['t']; md = cv2.medianBlur((nd.clip(0, 1) * 255).astype(np.uint8), 11).astype(np.float32) / 255; rough = np.sqrt(np.maximum(cv2.blur(nd * nd, (7, 7)) - cv2.blur(nd, (7, 7)) ** 2, 0)); n = int((X1 - X0) * (Z1 - Z0) / 34); px, pz = R.uniform(X0 + 3, X1 - 3, n), R.uniform(Z0 + 3, Z1 - 3, n)
    e, no = fit[0] + (px - 9) * fit[1] + (pz - 5) * fit[2], fit[3] + (px - 9) * fit[4] + (pz - 5) * fit[5]; r_, q_ = np.clip(((no - t_[5]) / t_[4]).astype(int), 0, nd.shape[0] - 1), np.clip(((e - t_[2]) / t_[0]).astype(int), 0, nd.shape[1] - 1); lon_, lat_ = LON - px / KX, LAT + pz / KZ; c_ = wa[np.clip(((lat_ - wt[5]) / wt[4]).astype(int), 0, wa.shape[0] - 1), np.clip(((lon_ - wt[2]) / wt[0]).astype(int), 0, wa.shape[1] - 1)]
    g_, up = nd[r_, q_], nd[r_, q_] - md[r_, q_]; hedge = (up > .06) & (g_ > .30) & np.isin(c_, (10, 20, 30, 40)); scrub = np.isin(c_, (20, 30)) | ((c_ == 40) & (rough[r_, q_] > .055) & (g_ < .45)); w = R.random(n); k = (c_ != 80) & ((hedge & (w < np.clip(up * 7, .3, .85))) | (scrub & (w < np.clip((g_ - .14) * .9, .03, .20)))); px, pz, g_, hedge = px[k], pz[k], g_[k], hedge[k]
    k = ~(blocked(px, pz) | incore(px, pz)); px, pz, g_, hedge = px[k], pz[k], g_[k], hedge[k]; n0 = len(trees); u, v = R.random(len(px)), R.random(len(px)); nh = {}
    for k in R.permutation(len(px)):
        tree = u[k] < (.55 if hedge[k] else .10); r = 2.2 if tree else 1.; i, j = int(px[k] // 4), int(pz[k] // 4); q = (int(px[k] // 256), int(pz[k] // 256), tree)
        if nh.get(q, 0) >= (220 if tree else 420) or any(math.hypot(px[k] - a, pz[k] - b) < r + c for a_ in (-1, 0, 1) for c_ in (-1, 0, 1) for a, b, c in have.get((i + a_, j + c_), ())): continue
        nh[q] = nh.get(q, 0) + 1; have.setdefault((i, j), []).append((px[k], pz[k], r)); trees.append([round(float(px[k]), 1), round(float(pz[k]), 1), (2 if v[k] < .1 else 0) if tree else 4, round(float(R.uniform(.5, 1.) if tree else R.uniform(.55, 1.35)), 2)])
    log(len(trees) - n0, 'in hedges and scrub')
# ---- woods: what the land cover map calls forest carries trees everywhere, also where the canopy map (older, and blind for young teak) left holes
w_ = np.load(RAW + '/wc.npz'); wa, wt = w_['a'], w_['t']; n = int((X1 - X0) * (Z1 - Z0) / 22); px, pz = R.uniform(X0 + 3, X1 - 3, n), R.uniform(Z0 + 3, Z1 - 3, n); lon_, lat_ = LON - px / KX, LAT + pz / KZ; wr, wq = np.clip(((lat_ - wt[5]) / wt[4]).astype(int), 0, wa.shape[0] - 1), np.clip(((lon_ - wt[2]) / wt[0]).astype(int), 0, wa.shape[1] - 1)
wood = cv2.blur((wa == 10).astype(np.float32), (9, 9)); k = (wa[wr, wq] == 10) & (wood[wr, wq] > .7); px, pz = px[k], pz[k]; k = ~(blocked(px, pz) | incore(px, pz)); px, pz = px[k], pz[k]; nf, hw, n0 = {}, {}, len(trees)
for t in trees:
    if t[2] != 4: e = (int(t[0] // 64), int(t[1] // 64)); nf[e] = nf.get(e, 0) + 1; hw.setdefault((int(t[0] // 7), int(t[1] // 7)), []).append((t[0], t[1]))
for a, c, v_, s_ in zip(px, pz, R.random(len(px)), R.random(len(px))):
    e, i, j = (int(a // 64), int(c // 64)), int(a // 7), int(c // 7)
    if nf.get(e, 0) >= 36 or any(math.hypot(a - f, c - g) < 6.2 for a_ in (-1, 0, 1) for c_ in (-1, 0, 1) for f, g in hw.get((i + a_, j + c_), ())): continue
    nf[e] = nf.get(e, 0) + 1; hw.setdefault((i, j), []).append((a, c)); trees.append([round(float(a), 1), round(float(c), 1), 2 if v_ < .2 else 0, round(float(.55 + .4 * s_), 2)])
log(len(trees) - n0, 'in the holes of the woods')
# ---- the young trees people set along the lanes of a new layout (blender/metro_sweep.py), one every 9 m on both sides
n0 = len(trees)
for p in json.load(open(__file__.rsplit('/', 1)[0] + '/metro_hand.json')).get('rows', []):
    l = LineString(p); d = np.arange(5, l.length - 3, 9.); u = [(l.interpolate(e - .5), l.interpolate(e + .5)) for e in d]
    hx_, hz_ = np.array([((a.x + b.x) / 2 + s * 4.1 * (b.y - a.y), (a.y + b.y) / 2 - s * 4.1 * (b.x - a.x)) for a, b in u for s in (-1, 1)]).reshape(-1, 2).T
    trees += [[round(float(a), 1), round(float(c), 1), 0, round(float(f), 2)] for a, c, f, b in zip(hx_, hz_, R.uniform(.38, .6, len(hx_)), blocked(hx_, hz_)) if not b]
log(len(trees) - n0, 'along the lanes of new layouts')
M['trees'] = trees
# ---- what a road is made of: the wide ones as bright as Sentinel-2 sees them (cement concrete is pale, tar is not), of the lanes among houses six in ten are concrete
s2 = np.load(RAW + '/s2.npz'); a2, t2 = s2['a'].astype(np.float32), s2['t']; fit = json.load(open(WK + '/s2fit.json')); lin = lambda a: ((a / 255 + .055) / 1.055) ** 2.4; n = [0, 0, 0]
for i, r in enumerate(M['roads']):
    p = np.array(r['p']); r['m'] = 0
    if r['c'] in ('track', 'path', 'footway') or len(p) < 2: continue
    if 'hm' in r: r['m'] = int(r['hm'] == 1); n[r['m']] += 1; continue
    if r['h'] >= 4:
        q = np.concatenate([a + (b - a) * np.linspace(0, 1, max(2, int(np.hypot(*(b - a)) / 8)))[:, None] for a, b in zip(p, p[1:])]); e, no = fit[0] + q[:, 0] * fit[1] + q[:, 1] * fit[2], fit[3] + q[:, 0] * fit[4] + q[:, 1] * fit[5]; y = np.median(lin(a2[:, np.clip(((no - t2[5]) / t2[4]).astype(int), 0, a2.shape[1] - 1), np.clip(((e - t2[2]) / t2[0]).astype(int), 0, a2.shape[2] - 1)]).mean(0)); r['m'] = int(y > .115)
    else: r['m'] = int((math.sin(i * 12.9898 + p[0][0] * .37) * 43758.5453) % 1 < .6)
    n[r['m']] += 1
b = np.array([q[:2] for q in M['boxes']]) - (6., 6.); e, no = fit[0] + b[:, 0] * fit[1] + b[:, 1] * fit[2], fit[3] + b[:, 0] * fit[4] + b[:, 1] * fit[5]; v = lin(a2[:, ((no - t2[5]) / t2[4]).astype(int), ((e - t2[2]) / t2[0]).astype(int)]); v = np.stack([v.mean(0), v[2] / (v[0] + 1e-6)], 1); q = np.array([q[9] >= M['new'] for q in M['boxes']]); v[q] = v[R.choice(np.nonzero(~q)[0], int(q.sum()))]; np.save(WK + '/s2box.npy', v)      # what colour every roof is (metro_city.py)
log('roads: tar', n[0], 'concrete', n[1]); json.dump(M, open(WK + '/map.json', 'w'), separators=(',', ':'), ensure_ascii=False)
