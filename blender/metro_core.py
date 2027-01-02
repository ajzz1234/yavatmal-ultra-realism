"""The old centre as the whole town sees it: the same data, without what the app draws anew in its true shape (the rectangles and the quarter stand in aaa/core.js: GONE, FELL, HOOD).
   PYTHONPATH=<cv2> python3 blender/metro_core.py <data of the centre> <out dir>        also in.npy: how many metres inside the old centre (+) or outside it (-), on a grid of 1 m from -1400, -1400"""
import sys, os, re, json, numpy as np, cv2
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); t = open(os.path.dirname(os.path.abspath(__file__)) + '/../aaa/core.js').read()
box = lambda n: json.loads(re.search(n + r' = METRO \? (\[\[.*?\]\])', t)[1]); G, F, H = box('GONE'), box('FELL'), box('HOOD'); Q = box('NEWB'); O, N = -1400, 2800
M = json.load(open(SRC + '/map.json')); X0, X1, Z0, Z1 = M['bounds']; m = np.zeros((N, N), np.uint8); m[int(Z0) - O:int(Z1) - O, int(X0) - O:int(X1) - O] = 1; cv2.fillPoly(m, [np.round((np.array(H) - O) * 16).astype(np.int32)], 0, shift=4)
sd = cv2.distanceTransform(m, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - m, cv2.DIST_L2, 5); np.save(OUT + '/in.npy', sd.astype(np.float32)); hood = lambda x, z: X0 < x < X1 and Z0 < z < Z1 and m[int(z) - O, int(x) - O] == 0
plot = lambda x, z, m=0: any(abs((x - a) * np.cos(t) - (z - b) * np.sin(t)) < w + m and abs((x - a) * np.sin(t) + (z - b) * np.cos(t)) < d + m for a, b, t, w, d in Q if abs(x - a) + abs(z - b) < 90)
inn = lambda B, x, z: hood(x, z) or plot(x, z, 1.2 if B is F else 0) or any(a < x < b and c < z < d for a, b, c, d in B)
for f in os.listdir(SRC):
    p = os.path.join(OUT, f)
    if os.path.lexists(p): os.remove(p)
    if f not in ('map.json', 'solids.json', 'bays.npy'): os.symlink(os.path.abspath(os.path.join(SRC, f)), p)
S = json.load(open(SRC + '/solids.json')); K = [q for q in S if not inn(G, q[0], q[1]) and not (q[2] is None and inn(F, q[0], q[1]))]; json.dump(K, open(OUT + '/solids.json', 'w'))
b = np.load(SRC + '/bays.npy'); np.save(OUT + '/bays.npy', b[[not hood(x, z) and not plot(x, z, .3) for x, z in b[:, [0, 2]]]]); n, k = len(M['trees']), len(M['buildings'])
M['trees'] = [q for q in M['trees'] if not inn(F, q[0], q[1])]; M['buildings'] = [q for q in M['buildings'] if not hood(q[0], q[1]) and not plot(q[0], q[1])]; R = []
for h, c, f in M['roads']:      # the streets of the quarter come with the whole town
    p = list(zip(f[::2], f[1::2])); run = [p[0]]
    for a, e in zip(p, p[1:]):
        if hood((a[0] + e[0]) / 2, (a[1] + e[1]) / 2):
            if len(run) > 1: R.append([h, c, [v for q in run for v in q]])
            run = [e]
        else: run.append(e)
    if len(run) > 1: R.append([h, c, [v for q in run for v in q]])
M['roads'] = R; M['hood'] = H; json.dump(M, open(OUT + '/map.json', 'w')); print(len(S) - len(K), 'solids,', k - len(M['buildings']), 'houses and', n - len(M['trees']), 'trees less')
