"""The last look before packing: no tree, pole, cart or parked bike stands where cars drive. Where streets join at a flat angle, what belongs beside the one can stand in the other.
  python3 blender/metro_clear.py <geo python libs> <cells dir> <streets.json.gz>        takes such things out of the squares (c_*.bin); what it finds the second time is nothing"""
import sys; sys.path.insert(0, sys.argv[1]); import json, gzip, glob, collections, numpy as np, shapely; from shapely import STRtree
CD, SJ = sys.argv[2:4]; A, B, H, G = [], [], [], []
for r, h, one, name, d, kind, js, gap, fp, fm in json.load(gzip.open(SJ)):
    p = np.cumsum(np.array(d).reshape(-1, 2), 0) / 5
    if kind == 1 or len(p) < 2: continue
    g = np.array(gap) / 4 if gap else np.zeros(len(p)); A += p[:-1].tolist(); B += p[1:].tolist(); H += [h / 10] * (len(p) - 1); G += g[:-1].tolist()
A, B, H, G = map(np.array, (A, B, H, G)); T = STRtree(shapely.linestrings(np.stack([A, B], 1))); D = B - A; L = np.maximum(np.hypot(*D.T), 1e-6); D /= L[:, None]
def on(xy):      # which of these points lie more than 40 cm inside a carriageway
    xy = np.array(xy, float).reshape(-1, 2); out = np.zeros(len(xy), bool)
    if not len(xy): return out
    i, j = T.query(shapely.points(xy), 'dwithin', 26.); r = xy[i] - A[j]; t = (r * D[j]).sum(1) / L[j]; d = np.abs(np.abs(r[:, 0] * D[j][:, 1] - r[:, 1] * D[j][:, 0]) - G[j]) - H[j]; np.logical_or.at(out, i, (t >= 0) & (t <= 1) & (d < -.4)); return out
n = collections.Counter()
for f in sorted(glob.glob(CD + '/c_*.bin')):
    b = open(f, 'rb').read(); k = int(np.frombuffer(b[:8], np.uint32)[1]); m = json.loads(b[8:8 + k]); any_ = False
    for key, ix, iz in (('trees', 0, 1), ('pole', 0, 1), ('spot', 1, 3), ('fix', 1, 3), ('folk', 1, 3)):
        v = m.get(key) or []; o = on([(q[ix], q[iz]) for q in v])
        if o.any():
            any_ = True; n[key] += int(o.sum()); m[key] = [q for q, e in zip(v, o) if not e]
            if key == 'pole': no = {(q[0], q[1]) for q, e in zip(v, o) if e}; m['span'] = [q for q in m['span'] if (q[0], q[1]) not in no and (q[3], q[4]) not in no]
    if any_: s = json.dumps(m, separators=(',', ':'), ensure_ascii=False).encode(); assert len(s) <= k, f; open(f, 'wb').write(b[:8] + s.ljust(k) + b[8 + k:])      # (the same length: what follows stays where it is)
print('taken off the roads:', dict(n))
