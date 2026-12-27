# Bodies from the MakeHuman CC0 assets (base mesh hm08, targets, clothes, hair, skins): numpy only, no MakeHuman code.
# MH_DATA points to the unpacked "makehuman-data" package. Units: metres, x to the person's left, y up, z to the front, feet on y = 0.
import os, json
import numpy as np
D = os.environ.get('MH_DATA', '') + '/'
_t = None
def npz(p): return np.load(D + p, allow_pickle=False)
def targets():
    global _t
    if _t is None: _t = npz('targets.npz')
    return _t
class Base:
    def __init__(s):
        b = npz('3dobjs/base.npz'); s.v = b['coord'].astype(np.float64); s.f = b['fvert'].astype(int); s.uv = b['texco'].astype(np.float64); s.fuv = b['fuvs'].astype(int); s.grp = b['group'].astype(int)
        names = b['fgstr'].tobytes(); idx = list(b['fgidx']) + [len(names)]; s.names = [names[a:e].decode() for a, e in zip(idx[:-1], idx[1:])]
        w = json.load(open(D + 'rigs/default_weights.mhw'))['weights']; s.w = {k: np.array(a) for k, a in w.items() if len(a)}
        s.rig = json.load(open(D + 'rigs/default.mhskel'))
    def faces(s, *pre): keep = np.array([any(n.startswith(p) for p in pre) for n in s.names]); return np.nonzero(keep[s.grp])[0]
BASE = None
def base():
    global BASE
    if BASE is None: BASE = Base()
    return BASE
def add(v, name, k):
    if abs(k) < 1e-6: return
    T = targets(); n = f'targets/{name}'
    if n + '.index' not in T.files: raise KeyError(name)
    d = T[n + '.vector']; v[T[n + '.index'].astype(int)] += (d * 1e-3 if d.dtype.kind == 'i' else d).astype(np.float64) * k
def body(sex='male', age=0.5, muscle=0.5, weight=0.5, height=0.5, eth=(0.5, 0.3, 0.2), prop=0.5, extra=()):
    """age .1875 = 10 years, .5 = 25, 1 = 90; muscle, weight, height 0..1; eth = caucasian, african, asian shares"""
    B = base(); v = B.v.copy()
    ag = {'young': 1 - (age - 0.5) * 2, 'old': (age - 0.5) * 2}
    if age < 0.45: ag = {'young': (age - 0.1875) / 0.3125, 'child': (0.5 - age) / 0.3125}      # .1875 = a child of ten
    tri = lambda x, lo, mid, hi: {lo: max(0, 1 - x * 2), mid: 1 - abs(x - 0.5) * 2, hi: max(0, x * 2 - 1)}
    mu, we = tri(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle'), tri(weight, 'minweight', 'averageweight', 'maxweight')
    for a, ka in ag.items():
        for e, ke in zip(('caucasian', 'african', 'asian'), eth): add(v, f'macrodetails/{e}-{sex}-{a}', ka * ke)
        for m, km in mu.items():
            for w, kw in we.items():
                k = ka * km * kw
                if k < 1e-6: continue
                add(v, f'macrodetails/universal-{sex}-{a}-{m}-{w}', k)
                h = (height - 0.5) * 2; add(v, f'macrodetails/height/{sex}-{a}-{m}-{w}-' + ('maxheight' if h > 0 else 'minheight'), k * abs(h))
                p = (prop - 0.5) * 2; add(v, f'macrodetails/proportions/{sex}-{a}-{m}-{w}-' + ('idealproportions' if p > 0 else 'uncommonproportions'), k * abs(p))
    for n, k in extra: add(v, n, k)
    return v
def finish(v):
    """decimetres to metres, feet on the ground"""
    B = base(); bf = B.faces('body'); y0 = v[np.unique(B.f[bf])][:, 1].min(); return (v - [0, y0, 0]) * 0.1
def mhclo(path, v):
    """a clothing or hair mesh fitted to the body v (decimetres): returns vertices, faces, uv, face-uv, deleted body vertices"""
    txt = open(D + path).read().split('\n'); sc = {}; rows = []; dele = []; mode = None; npzf = None
    for l in txt:
        w = l.split()
        if not w or w[0].startswith('#'): continue
        if w[0] in ('x_scale', 'y_scale', 'z_scale'): sc[w[0][0]] = (int(w[1]), int(w[2]), float(w[3])); continue
        if w[0] == 'obj_file': npzf = w[1]; continue
        if w[0] in ('verts', 'refverts'): mode = 'v'; continue
        if w[0] == 'delete_verts': mode = 'd'; continue
        if mode == 'v':
            if not w[0].isdigit(): continue      # a header line after the marker
            rows.append([int(w[0])] * 3 + [1, 0, 0, 0, 0, 0] if len(w) == 1 else [int(w[0]), int(w[1]), int(w[2])] + [float(x) for x in w[3:9]])
        elif mode == 'd':
            i = 0
            while i < len(w):
                if i + 2 < len(w) and w[i + 1] == '-': dele += range(int(w[i]), int(w[i + 2]) + 1); i += 3
                else:
                    if w[i].isdigit(): dele.append(int(w[i]))
                    i += 1
    R = np.array(rows, float); I = R[:, :3].astype(int); W = R[:, 3:6]; O = R[:, 6:9]
    s = np.array([abs(v[sc[a][0], k] - v[sc[a][1], k]) / sc[a][2] if a in sc else 1.0 for k, a in enumerate('xyz')])
    p = (v[I] * W[:, :, None]).sum(1) + O * s
    m = npz(os.path.dirname(path) + '/' + npzf.replace('.obj', '.npz'))
    return dict(v=p, f=m['fvert'].astype(int), uv=m['texco'].astype(np.float64), fuv=m['fuvs'].astype(int), dele=np.array(sorted(set(dele)), int), ref=I, rw=W)
def joints(v):
    """head and tail of every bone of the default rig, from the helper cubes"""
    B = base(); J = {k: v[np.array(i)].mean(0) for k, i in B.rig['joints'].items()}; return {k: (J[b['head']], J[b['tail']]) for k, b in B.rig['bones'].items()}
