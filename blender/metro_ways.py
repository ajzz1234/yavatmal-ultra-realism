"""The street net of whole Yavatmal for the game (aaa/ways.js): along which streets traffic and people move, how wide they are, where the other carriageway of a divided road runs and how much room there is up to the houses.
  python3 blender/metro_ways.py <geo python libs> <work dir> <cells dir> <core solids.json> <out dir>"""
import sys; sys.path.insert(0, sys.argv[1]); import json, gzip, math, glob, os, time; import numpy as np, shapely
from shapely import STRtree; WK, CD, CORE, OUT = sys.argv[2:6]; t0 = time.time(); log = lambda *a: print(f'[{time.time() - t0:5.1f}]', *a, flush=True); M = json.load(open(WK + '/map.json')); R = [r for r in M['roads'] if len(r['p']) > 1]
# ---- everything that stands (walls of houses and plots)
sol = [np.array([(s[:7] + [0, 0])[:7] for s in json.load(open(CORE)) if len(s) > 5 and all(isinstance(v, (int, float)) for v in s[:7])], np.float32)]
for f in glob.glob(CD + '/c_*.bin'):
    b = open(f, 'rb').read(8); n = int(np.frombuffer(b, np.uint32)[1]); b = open(f, 'rb').read(); m = json.loads(b[8:8 + n])
    if m.get('solid'): sol.append(np.frombuffer(b, np.float32, m['solid']['n'] * 7, 8 + n + m['solid']['at']).reshape(-1, 7))
q = np.concatenate(sol); q = q[(q[:, 5] > .4) & (q[:, 6] < 1.5)]; c, s = np.cos(q[:, 2]), np.sin(q[:, 2]); P = np.stack([np.stack([q[:, 0] + u * q[:, 3] * c + v * q[:, 4] * s, q[:, 1] - u * q[:, 3] * s + v * q[:, 4] * c], -1) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1); T = STRtree(shapely.polygons(P)); G = T.geometries; log(len(q), 'solids')
# ---- corners not further apart than 8 m; street corners shared with others keep their number
X = []
for r in R:
    p, pts, nd = np.array(r['p'], float), [], []
    for i in range(len(p)):
        if i: k = max(1, int(np.ceil(np.hypot(*(p[i] - p[i - 1])) / 8))); [(pts.append(p[i - 1] + (p[i] - p[i - 1]) * j / k), nd.append(None)) for j in range(1, k)]
        pts.append(p[i]); nd.append(r['nd'][i])
    pts = np.array(pts); t = np.gradient(pts, axis=0); t /= np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-6)[:, None]; X.append([pts, t, nd])
# ---- the other carriageway: to the right of the way one drives (traffic keeps left), running against it
one = [i for i, r in enumerate(R) if r['one'] and r['r'] >= 2]; seg, who = [], []
for i in one: p = X[i][0]; seg += [shapely.LineString(p[k:k + 2]) for k in range(len(p) - 1)]; who += [(i, k) for k in range(len(p) - 1)]
TO = STRtree(seg); gap = [np.zeros(len(x[0])) for x in X]
for i in one:
    p, t, _ = X[i]; right = np.stack([-t[:, 1], t[:, 0]], -1); ray = shapely.linestrings(np.stack([p + right * 3, p + right * 34], 1)); a, b = TO.query(ray, 'intersects')
    for k, j in zip(a, b):
        w, v = who[j]
        if w == i or t[k] @ X[w][1][v] > -.8: continue
        d = shapely.distance(shapely.Point(p[k]), shapely.intersection(ray[k], seg[j]))
        if not gap[i][k] or d < gap[i][k]: gap[i][k] = d
    g = gap[i]; g[:] = np.where(g > 0, g, 0)
    if (g > 0).mean() > .5: g[g == 0] = np.median(g[g > 0])      # (short holes at crossings)
    else: g[:] = 0
log(len(one), 'one way,', sum((g > 0).any() for g in gap), 'of them half of a divided road', np.percentile(np.concatenate([g[g > 0] for g in gap]), [5, 50, 95]))
# ---- room on both sides, from the middle line; plus = the side where x grows when one goes to +z (the left)
out, nid, tot = [], {}, 0
for (p, t, nd), g, r in zip(X, gap, R):
    right = np.stack([-t[:, 1], t[:, 0]], -1); c = p + right * g[:, None] / 2; room = []
    for sg in (-1, 1):
        a = c + right * sg * (g[:, None] / 2); ray = shapely.linestrings(np.stack([a, a + right * sg * 16], 1)); f = np.full(len(p), 16.); u, v = T.query(ray, 'intersects')
        if len(u): np.minimum.at(f, u, shapely.distance(shapely.points(a[u]), shapely.intersection(ray[u], G[v])))
        if len(p) > 1:      # (and every metre between two corners: a wall that stands across the road just there counts as well)
            k8 = (np.arange(8) + .5) / 8; A = (a[:-1, None] + (a[1:] - a[:-1])[:, None] * k8[None, :, None]).reshape(-1, 2); R8 = np.repeat(right[:-1] * sg, 8, 0); r8 = shapely.linestrings(np.stack([A, A + R8 * 16], 1)); e8 = np.full(len(A), 16.); u, v = T.query(r8, 'intersects')
            if len(u): np.minimum.at(e8, u, shapely.distance(shapely.points(A[u]), shapely.intersection(r8[u], G[v])))
            e8 = e8.reshape(-1, 8).min(1); f = np.minimum(f, np.minimum(np.r_[e8, 16], np.r_[16, e8]))
        room.append(np.minimum(np.minimum(f, np.r_[f[1:], 16]), np.r_[16, f[:-1]]) + g / 2)
    x = np.round(c * 5).astype(int); d = np.diff(x, axis=0, prepend=np.zeros((1, 2), int)); js = [[k, nid.setdefault(n, len(nid))] for k, n in enumerate(nd) if n]; tot += len(p)
    out.append([r['r'], round(r['h'] * 10), r['one'], r['n'], d.ravel().tolist(), {'track': 1, 'path': 1, 'footway': 1, 'pedestrian': 1, 'service': 2}.get(r['c'], 0), [v for j in js for v in j], np.round(g * 2).astype(int).tolist() if g.any() else 0, np.round(room[0] * 4).astype(int).tolist(), np.round(room[1] * 4).astype(int).tolist()])
log('corners with less than 2.2 m for a car:', sum(int(((np.array(o[8]) + np.array(o[9])) < 9).sum()) for o in out if o[5] != 1), 'of them on streets with a name', sum(int(((np.array(o[8]) + np.array(o[9])) < 9).sum()) for o in out if o[5] != 1 and o[3]))
b = gzip.compress(json.dumps(out, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0); [open(p + '/streets.json.gz', 'wb').write(b) for p in (OUT, WK)]; log(len(out), 'streets', tot, 'corners', len(b) // 1024, 'KB')
