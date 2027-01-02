"""The people of Yavatmal, step 3: who they are.   python people.py <out dir> <name> [preview.png]
Every look is a body of its own (age, build, face), Vidarbha skin tones and the clothes people really wear there."""
from wardrobe import *
CL = 'clothes/'; HA = 'hair/'
def base_body(s, paint, garments, tris=(2300, 1500), extra_hide=None):
    """what stays bare: head and neck, hands, forearms, feet"""
    hid = covered(s, garments); hid[[i for i in s.hide]] = True
    if extra_hide is not None: hid |= extra_hide(s.v)
    F, U = s.B.f[s.bf], s.B.fuv[s.bf]; keep = ~hid[F].all(1); F, U = F[keep], U[keep]; W = s.W[:, [BI['head'], BI['neck']]].sum(1); hd = W[F].mean(1) > .5; r = []
    for n, m, t, d in (('head', hd, tris[0], 1.55), ('limbs', ~hd, tris[1], .9)):
        if not m.any(): continue
        f, u = F[m], U[m]; us, inv = np.unique(f, return_inverse=True); r.append(s.part(n, s.v[us], inv.reshape(f.shape), s.B.uv, u, s.W[us] / s.W[us].sum(1, keepdims=True), paint, t, d))
    return r
def eye_paint(q):
    c = lin(sample(picture('eyes/materials/brown_eye.png'), q['uv'])[:, :3]); g = L(c)[:, None]; w = sm(.16, .34, g); return (g * np.array([1.25, .92, .62]) * .55) * (1 - w) + (g + (c - g) * .45) * .92 * w, np.full(len(c), .12)
def eyes(s, dens=1.6): s.mhpart('eyes/low-poly/low-poly', eye_paint, 220, dens * (1.6 if HD else 1), name='eyes')
def brows(s, k='001', col='#0c0907', tris=120): s.mhpart(f'eyebrows/eyebrow{k}/eyebrow{k}', hair(f'eyebrows/eyebrow{k}/eyebrow{k}.png', col, .6), tris, 1.5, name='brows', two=True)
def lashes(s, k='01'): s.mhpart(f'eyelashes/eyelashes{k}/eyelashes{k}', hair(f'eyelashes/eyelashes{k}/eyelashes{k}.png', '#060504', .6), 260, 1.5, name='lashes', two=True)
def strands(s, n=5200, dens=1.0, col='#0d0906', stub=False):
    """HD: a short beard of real hairs, each a thin curved blade that leaves the skin where the painted beard is (the same outline as wardrobe.skin)"""
    if not HD: return
    M, E = s.mouth, s.eye; fs = E[1] - M[1]; rnd = np.random.default_rng(77); hd = s.W[:, [BI['head'], BI['neck']]].sum(1) > .5; T = s.tri[hd[s.tri].all(1)]; V = s.v[T]; A = np.linalg.norm(np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]), axis=1); c = V.mean(1); k = (np.abs(c[:, 0]) < .1) & (c[:, 1] < E[1] + .02) & (c[:, 1] > M[1] - fs - .03); T, A = T[k], A[k]; N_ = 60000
    i = rnd.choice(len(T), N_, p=A / A.sum()); u, v = rnd.random((2, N_)); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; P = s.v[T[i, 0]] * (1 - u - v)[:, None] + s.v[T[i, 1]] * u[:, None] + s.v[T[i, 2]] * v[:, None]; n_ = s.n[T[i, 0]] * (1 - u - v)[:, None] + s.n[T[i, 1]] * u[:, None] + s.n[T[i, 2]] * v[:, None]; n_ /= np.linalg.norm(n_, axis=1, keepdims=True)
    x, y = np.abs(P[:, 0]), P[:, 1] - M[1]; top = np.interp(x, [0, .012, .03, .045, .058, .068, .08], [fs * .40, fs * .38, fs * .08, -.006, fs * .16, fs * .72, fs * .98]); low = -fs * .76 + np.clip(E[2] - .035 - P[:, 2], 0, .1) * .42; lips = ((x / .029) ** 2 + (y / .0125) ** 2) < 1
    m = sm(0, .008, top - y) * sm(-.002, .012, y - low) * ~lips * (P[:, 2] > E[2] - .076) * (P[:, 2] > s.J['neck03'][0][2]) * (n_[:, 2] > -.25); k = np.nonzero(rnd.random(N_) < m)[0][:int(n * dens)]; P, n_, x, y = P[k], n_[k], x[k], y[k]; r = rnd.random((len(k), 4))
    d = np.stack([np.sign(P[:, 0]) * (.25 + .5 * (y > 0) * (x < .03)), -np.ones(len(k)), np.full(len(k), .05)], 1) + (r[:, :3] - .5) * .9; d -= n_ * (d * n_).sum(1, keepdims=True); d /= np.linalg.norm(d, axis=1, keepdims=True); w = np.cross(d, n_) * (.00022 + .00014 * r[:, 3:]); l = (.0034 + .0034 * r[:, 3:] + .0024 * ((y < -.012) & (x < .035))[:, None]) * (.5 if stub else 1)
    a = P - n_ * .0004; b = P + d * l * .55 + n_ * l * .34; e = P + d * l + n_ * l * .38; q = np.stack([a - w, a + w, b + w * .8, b - w * .8, e], 1).reshape(-1, 3); j = np.arange(len(k))[:, None] * 5; F_ = [list(map(int, z)) for z in np.concatenate([j + [0, 1, 2], j + [0, 2, 3], j + [3, 2, 4]])]; C = hexlin(col)
    W = np.zeros((len(q), len(BONES))); W[:, BI['head']] = 1; o = s.part('strands', q, F_, None, None, W, lambda z: (C * (.35 + .8 * noise(z['P'], 900, 31))[:, None], np.full(len(z['P']), .46)), 1e9, .22, two=True); o['fine'] = True; o['unwrap'] = 0; o['fab'] = np.stack([q[:, 0], q[:, 1]], 1); return o
def wisps(s, hp, path, col, n=3600, long=.016, width=.00028):
    """HD: single hairs along the combed hair, so that it has a soft edge and no helmet"""
    if not HD: return
    rnd = np.random.default_rng(78); v = hp['v']; uv = hp['uv']; T, U = [], []
    for q, r in zip(hp['f0'], hp['fuv']): T.append(q[:3]); U.append(r[:3]); T.append([q[0], q[2], q[-1]]); U.append([r[0], r[2], r[-1]])
    T, U = np.array(T), np.array(U); k = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, U = T[k], U[k]; V = v[T]; uvt = uv[U]; e1, e2 = V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]; d1, d2 = uvt[:, 1] - uvt[:, 0], uvt[:, 2] - uvt[:, 0]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]; B = (e2 * d1[:, :1] - e1 * d2[:, :1]) / det; B /= np.maximum(np.linalg.norm(B, axis=1, keepdims=True), 1e-9); A = np.linalg.norm(np.cross(e1, e2), axis=1)
    i = rnd.choice(len(T), n * 6, p=A / A.sum()); a, b = rnd.random((2, n * 6)); f = a + b > 1; a[f], b[f] = 1 - a[f], 1 - b[f]; w3 = np.stack([1 - a - b, a, b], 1)[:, :, None]; P = (V[i] * w3).sum(1); uu = (uvt[i] * w3).sum(1); al = sample(picture(path), uu)[:, 3]; c = np.array([0, s.eye[1] + .02, s.eye[2] - .09]); o = P - c; o /= np.linalg.norm(o, axis=1, keepdims=True); k = np.nonzero(al > .45)[0][:n]; P, o, d = P[k], o[k], -B[i][k]; d = d + (rnd.random((len(k), 3)) - .5) * .35; d -= o * (d * o).sum(1, keepdims=True); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    r = rnd.random((len(k), 1)); w = np.cross(d, o) * width * (.7 + .6 * r); l = long * (.5 + r); lift = .0006 + .0022 * rnd.random((len(k), 1)) ** 3; a0 = P + o * .0003; b0 = P + d * l * .5 + o * lift; e0 = P + d * l + o * (lift * .6 - .0006); q = np.stack([a0 - w, a0 + w, b0 + w, b0 - w, e0], 1).reshape(-1, 3); j = np.arange(len(k))[:, None] * 5; F_ = [list(map(int, z)) for z in np.concatenate([j + [0, 1, 2], j + [0, 2, 3], j + [3, 2, 4]])]; W = np.zeros((len(q), len(BONES))); W[:, BI['head']] = 1; C = hexlin(col)
    p = s.part('wisps', q, F_, None, None, W, lambda z: (C * (.5 + .9 * noise(z['P'], 700, 33))[:, None], np.full(len(z['P']), .42)), 1e9, .18, two=True); p['fine'] = True; p['unwrap'] = 0; p['fab'] = np.stack([q[:, 0], q[:, 1]], 1); return p
def hairline(s, hp, col, n=3000):
    """HD: short hairs grow out of the skin in front of the combed hair, fewer and fewer towards the face"""
    if not HD: return
    rnd = np.random.default_rng(79); E = s.eye; hd = s.W[:, BI['head']] > .8; T = s.tri[hd[s.tri].all(1)]; V = s.v[T]; A = np.linalg.norm(np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]), axis=1); k = V.mean(1)[:, 1] > E[1] + .004; T, A = T[k], A[k]; m = 40000; i = rnd.choice(len(T), m, p=A / A.sum()); u, v = rnd.random((2, m)); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; w3 = np.stack([1 - u - v, u, v], 1)[:, :, None]; P = (s.v[T[i]] * w3).sum(1); o = (s.n[T[i]] * w3).sum(1); o /= np.linalg.norm(o, axis=1, keepdims=True)
    tr = BVHTree.FromPolygons(hp['v'].tolist(), hp['f']); d = np.array([(lambda q: q[3] if q[3] is not None else 9.)(tr.find_nearest(Vector(p), .012)) for p in P]); front = (P[:, 2] > E[2] - .085); k = np.nonzero((rnd.random(m) < np.clip(1 - d / .0095, 0, 1) ** 1.7) & front)[0][:n]; P, o = P[k], o[k]
    b = np.array([0, E[1] + .085, E[2] - .13]) - P; b += (rnd.random(b.shape) - .5) * .05; b -= o * (b * o).sum(1, keepdims=True); b /= np.linalg.norm(b, axis=1, keepdims=True); r = rnd.random((len(k), 1)); w = np.cross(b, o) * (.00016 + .00010 * r); l = .008 + .010 * r; a0, b0, e0 = P - o * .0003, P + b * l * .5 + o * (.0011 + .0012 * r), P + b * l + o * (.0016 + .0022 * r); q = np.stack([a0 - w, a0 + w, b0 + w, b0 - w, e0], 1).reshape(-1, 3); j = np.arange(len(k))[:, None] * 5; F_ = [list(map(int, z)) for z in np.concatenate([j + [0, 1, 2], j + [0, 2, 3], j + [3, 2, 4]])]; W = np.zeros((len(q), len(BONES))); W[:, BI['head']] = 1; C = hexlin(col)
    p = s.part('hairline', q, F_, None, None, W, lambda z: (C * (.5 + .8 * noise(z['P'], 700, 34))[:, None], np.full(len(z['P']), .42)), 1e9, .18, two=True); p['fine'] = True; p['unwrap'] = 0; p['fab'] = np.stack([q[:, 0], q[:, 1]], 1); return p
def moustache(s, w=.034, h=.013, t=.006, col='#0c0907', droop=.35, curl=0, tris=220):
    """a thick moustache: a cushion of strands over the upper lip"""
    M, E = s.mouth, s.eye; fs = E[1] - M[1]; nu, nv = 25, 6; v, fab = [], []
    for j in range(nv):
        for i in range(nu):
            a = i / (nu - 1) * 2 - 1; b = j / (nv - 1); x = a * w; hh = h * (1 - abs(a) ** 2.4) ** .5 * (.9 if abs(a) < .12 else 1); y = M[1] + fs * .20 - droop * h * abs(a) ** 2 * 1.4 + curl * abs(a) ** 6 * h + (b - .5) * hh
            hit = s.bvh.ray_cast(Vector((x, y, M[2] + .1)), Vector((0, 0, -1)), .2); z = hit[0][2] if hit[0] else M[2]; v.append([x, y, z - .001 + t * math.sin(math.pi * min(max(b, .0), 1)) ** .6 * (1 - abs(a) ** 3) + .0008]); fab.append([x, y])
    v = np.array(v); f = [q[::-1] for q in grid_faces(nu, nv, False)]
    if normals(v, f)[:, 2].mean() < 0: f = [q[::-1] for q in f]
    c = hexlin(col)
    def p(q): P = q['P']; g = noise(P * [1, .22, 1] + [0, 0, 0], 1500, 3); return c * (.35 + 1.5 * g)[:, None], np.full(len(P), .5), None, None, g * .0012
    W = np.zeros((len(v), len(BONES))); W[:, BI['head']] = 1; return s.part('moustache', v, f, None, None, W, p, tris, 1.5, np.array(fab))
def chain(s, r=.0022, drop=.05, wide=.062, col='#d9a441', beads=None, tris=500, y=None, lift=.008):
    """a chain round the neck, lying on whatever is worn"""
    n = 60; pts = []; y0 = (y or s.neckb[1] - .01); c = s.neckb; trees = [s.bvh] + [BVHTree.FromPolygons(p['v'].tolist(), p['f']) for p in s.parts if p['name'] in ('shirt', 'blouse', 'kurta', 'vest')]
    for k in range(n):
        a = k / n * math.tau; dx, dz = math.sin(a), math.cos(a); yy = y0 - drop * max(0, dz) ** 1.5 + .02 * max(0, -dz); o = Vector((c[0], yy + .02, c[2])); best = 0
        for t in trees:
            h = t.ray_cast(o + Vector((dx, 0, dz)) * .3, Vector((-dx, 0, -dz)), .3)
            if h[0] is not None: best = max(best, .3 - h[3])
        best = min(best, .13); pts.append([c[0] + dx * (best + lift * .5), yy + .02, c[2] + dz * (best + lift * .5)])
    v, f = tube(pts, r, 5, True); C_ = hexlin(col); b = hexlin(beads) if beads else None
    def p(q): k = noise(q['P'], 700); c_ = np.tile(C_, (len(k), 1)); c_ = np.where((k > .5)[:, None], b, c_) if beads else c_ * (.6 + .8 * k)[:, None]; return c_, np.full(len(k), .28)
    return s.part('chain', v, f, None, None, None, p, tris, .8)
def bangle(s, S, at=.9, r=None, thick=.004, n=1, col='#1d7a4a', col2=None, tris=260, gap=.007):
    a, b = s.J[f'lowerarm01.{S}'][0], s.J[f'wrist.{S}'][0]; d = (b - a) / np.linalg.norm(b - a); up = np.cross(d, [0, 1, .2]); up /= np.linalg.norm(up); w = np.cross(d, up); ms = []
    for k in range(n):
        o = a + (b - a) * at - d * k * gap; pts = []
        for t in np.arange(18) / 18 * math.tau: u = up * math.cos(t) + w * math.sin(t); h = s.bvh.ray_cast(Vector(o + u * .08), Vector(-u), .08); pts.append(o + u * ((.08 - h[3] if h[0] is not None else .026) + .0035))
        ms.append(tube(pts, thick, 5, True))
    v, f = merge(*ms); A, B = hexlin(col), hexlin(col2 or col); return s.part('bangle', v, f, None, None, None, lambda q: (np.where((noise(q['P'], 260) > .5)[:, None], A, B), np.full(len(q['P']), .22)), tris, .9)
def chappal(s, col='#3a2314', sole='#1d140e', tris=420, lift=0):
    """leather sandals: a sole cut to the foot, a band over the instep and a toe strap"""
    for S in 'LR':
        sg = 1 if S == 'L' else -1; F = s.v[(s.W[:, [BI['foot' + S], BI['ball' + S]]].sum(1) > .6)]; F = F[F[:, 1] < .05]; z0, z1 = F[:, 2].min(), F[:, 2].max(); rows = []
        for t in np.linspace(0, 1, 13):
            z = z0 - .006 + (z1 - z0 + .014) * t; m = np.abs(F[:, 2] - np.clip(z, z0 + .008, z1 - .008)) < .014; a, b = F[m][:, 0].min(), F[m][:, 0].max(); k = 1.06 * (1 - .75 * max(0, abs(t - .5) * 2 - .82) / .18 * .6); c = (a + b) / 2; rows.append((c - (b - a) / 2 * k, c + (b - a) / 2 * k, z))
        top = [[(a, .002, z), (b, .002, z)] for a, b, z in rows]; v, f = [], []; 
        for a, b, z in rows: v += [(a, .003, z), (b, .003, z), (b, -.014, z), (a, -.014, z)]
        n = len(rows); f = [[i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k] for i in range(n - 1) for k in range(4)] + [[3, 2, 1, 0], [(n - 1) * 4 + k for k in range(4)]]; so = (np.array(v, float), f)
        def band(za, zb, rise=.004):
            vv = []; m0 = 13
            for zz in (za, zb):
                sl = s.v[(s.W[:, [BI['foot' + S], BI['ball' + S]]].sum(1) > .5) & (np.abs(s.v[:, 2] - zz) < .012)]; cx = (sl[:, 0].min() + sl[:, 0].max()) / 2; w_ = (sl[:, 0].max() - sl[:, 0].min()) / 2 + .003
                for i in range(m0): a = math.pi * i / (m0 - 1); d = np.array([math.cos(a), math.sin(a) * .9, 0]); o = np.array([cx, .004, zz]); h = s.bvh.ray_cast(Vector(o + d * .14), Vector(-d), .14); vv.append(o + d * (min(max((.14 - h[3]) if h[0] is not None else w_, .01), w_ * 1.35) + rise))
            return np.array(vv), [[i, i + 1, m0 + i + 1, m0 + i] for i in range(m0 - 1)]
        z = lambda t: z0 + (z1 - z0) * t; ms = [so, band(z(.52), z(.68))]; v, f = merge(*ms); A, B = hexlin(col), hexlin(sole)
        s.part('chappal', v, f, None, None, None, lambda q: (np.where((q['P'][:, 1] < .004)[:, None], B, A) * (.75 + .5 * fbm(q['P'], 80, 3))[:, None], np.full(len(q['P']), .62)), tris, .8, two=True)

# ================================================================ the people
P = {}
def look(f): P[f.__name__] = f; return f
SHOES = lambda n: CL + f'{n}/{n}'
def shirt03(s, paint, cut=None, tris=2300, dens=1, name='shirt', src='male_casualsuit03', edge=True):
    top = s.waist - .02 - .16
    def sel(v, f): W = s.weights(v); leg = v[:, 1] < s.crotch + .02; q = SLEEVE(v, f) if cut else np.ones(len(f), bool); return q & SHIRT(v, f)
    comp = COMP[src]; SLEEVE = sleeves(s, cut) if cut else None; SHIRT = lambda v, f: comp(v, f)
    p = s.mhpart(CL + f'{src}/{src}', paint, tris, dens, sel=sel, name=name, hide=False); compact(p); p = trim(s, p, cut) if cut else p; return hem(p) if edge else p
def compact(p):
    u = sorted({i for q in p['f'] for i in q}); m = {a: i for i, a in enumerate(u)}; p['v'] = p['v'][u]; p['W'] = p['W'][u] if p['W'] is not None else None; p['fab'] = p['fab'][u] if p['fab'] is not None else None; p['f'] = [[m[i] for i in q] for q in p['f']]; p['f0'] = [[m[i] for i in q] for q in p['f0']]; return p
def split_low(ymid):
    """keeps the pieces of a suit whose centre lies above / below a height"""
    def comps(v, f):
        par = list(range(len(v)))
        def fd(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for q in f.tolist():
            for b in q[1:]: par[fd(q[0])] = fd(b)
        r = np.array([fd(q[0]) for q in f.tolist()]); y = {k: v[np.unique(f[r == k])][:, 1].mean() for k in np.unique(r)}; return np.array([y[k] for k in r])
    return (lambda v, f: comps(v, f) > ymid * TALL[0]), (lambda v, f: comps(v, f) <= ymid * TALL[0])
TALL = [1]      # children: their share of a grown person's height
UP, LOW = split_low(1.0); COMP = {k: UP for k in ('male_casualsuit01', 'male_casualsuit02', 'male_casualsuit03', 'male_casualsuit04', 'male_casualsuit05', 'male_casualsuit06', 'female_elegantsuit01')}

@look
def heros():
    s = Person('male', 3, age=.53, muscle=.72, weight=.47, height=.56, eth=(.62, .18, .2), prop=.75, extra=[('nose/nose-hump-incr', .35), ('nose/nose-scale-depth-incr', .3), ('chin/chin-prominent-incr', .3), ('chin/chin-width-incr', .3), ('eyebrows/eyebrows-trans-down', .3), ('head/head-oval', .3), ('cheek/l-cheek-bones-incr', .3), ('cheek/r-cheek-bones-incr', .3)])
    fl = srcm(cloth('#b3121c', flowers('#b0111b', '#f2e6cf', '#f0b43c', '#1f6b46', .085), .72, 0, extra=buttons(col='#f3ead6')))
    sh = shirt03(s, fl, .62, 2600); sh['nk'] = 1.2; jeans = s.mhpart(CL + 'male_casualsuit03/male_casualsuit03', picture_paint(CL + 'male_casualsuit03/male_casualsuit03_diffuse.png', .8, sat=.85, rough=.86), 2300, .9, sel=LOW, name='jeans', hide=False)
    s.mhpart(SHOES('shoes05'), picture_paint(CL + 'shoes05/shoes05_diffuse.png', 1.25, sat=.35, rough=.6), 1300, .8)
    sk = skin('young_lightskinned_male_diffuse2.png', 'young_darkskinned_male_diffuse.png', '#8c5f40', .3, beard=.93); base_body(s, sk, [sh, jeans], (3600, 1700)); eyes(s); brows(s, '004'); lashes(s); strands(s)
    hp = s.mhpart(HA + 'short04/short04', hair(HA + 'short04/short04_diffuse.png', '#17110d', .58), 2400, 1.1, two=True); wisps(s, hp, HA + 'short04/short04_diffuse.png', '#17110d'); hairline(s, hp, '#17110d'); chain(s); bangle(s, 'R', .93, n=1, thick=.0038, col='#b8b4aa'); return s

# ---------------------------------------------------------------- the clothes of Vidarbha
def bp(s, th, y, off=.0): r, c = hull_r(s, y, np.array([th])); return np.array([c[0] + math.sin(th) * (r[0] + off), y, c[1] + math.cos(th) * (r[0] + off)])
def body_cloth(s, sel, off, n=1, it=2):
    """a close garment cut out of the body's own surface"""
    F, U = s.B.f[s.bf], s.B.fuv[s.bf]; k = sel(s.v)[F].all(1); F, U = F[k], U[k]; us, inv = np.unique(F, return_inverse=True); v = s.v[us] + s.n[us] * off; f = [list(dict.fromkeys(q)) for q in inv.reshape(F.shape).tolist()]; keep = np.zeros(len(v)); keep[[i for e in borders(f) for i in e]] = .6; return smooth(v, f, it, .5, keep), f, s.W[us], U.tolist(), us
def kurta(s, y1, paint, src='male_casualsuit03', cut=None, ease=.03, flare=.03, tris=2600, name='kurta', sim=36, sel=UP, mat=.3, under=()):
    """a long shirt: the hem of a tailored one goes down to y1, then the cloth hangs by simulation"""
    p = shirt03(s, paint, cut, 1e9, 1, name, src, False); v = p['v']; yw = s.waist + .05; W = s.weights(v); trunk = W[:, [BI[b + S] for S in 'LR' for b in ('arm0', 'arm1', 'fore0', 'fore1', 'hand')]].sum(1) < .3; yh = v[trunk][:, 1].min(); m = trunk & (v[:, 1] < yw); t = np.clip((yw - v[m, 1]) / (yw - yh), 0, 1); y = yw - t * (yw - y1); th = np.arctan2(v[m, 0], v[m, 2]); q = v[m].copy()
    for i in range(len(q)):
        r, c = hull_r(s, max(y[i], s.crotch - .12), th[i:i + 1], band=.03); r0 = math.hypot(q[i, 0], q[i, 2] - c[1]); r1 = max(r0, r[0] + ease * min(1, t[i] * 3)) + flare * t[i] ** 1.3; q[i] = [math.sin(th[i]) * r1, y[i], c[1] + math.cos(th[i]) * r1]
    v[m] = q; v, f, uv, fu = subdivide(v, [list(x) for x in p['f']], p['uv'], [list(x) for x in p['fuv']], 1); pin = np.where(s.weights(v)[:, [BI[b + S] for S in 'LR' for b in ('arm0', 'arm1', 'fore0', 'fore1', 'hand', 'clav')]].sum(1) > .3, 1, sm(yw - .02, yw + .16, v[:, 1])); w = simulate(s, v, f, pin, sim, shrink=-.01, bend=mat, solids=under); w = push_out(s, w, .006, under)
    arm = s.weights(v)[:, [BI[b + S] for S in 'LR' for b in ('arm0', 'arm1', 'fore0', 'fore1', 'hand')]].sum(1) > .5; tl = np.where(v[:, 0] > 0, along_arm(s, v, 'L'), along_arm(s, v, 'R')); p['fab'] = np.where(arm[:, None], np.stack([np.arctan2(v[:, 2] - s.shoulder[2], v[:, 1] - s.shoulder[1] + .5 * (np.abs(v[:, 0]) - s.shoulder[0])) * .06, tl * .27], 1), np.stack([np.abs(np.arctan2(v[:, 0], v[:, 2])) * .15, v[:, 1]], 1)); p['fabpat'] = True
    p['two'] = True; p.update(v=w, f=f, f0=f, uv=uv, fuv=fu, tris=tris, high=(w, f), W=None); W = s.weights(w); lo = w[:, 1] < s.waist - .02; W[lo] = leg_weights(s, w[lo], calf=.35); p['W'] = W; return p
def skirt(s, y0, y1, paint, ease=lambda t, th: .012 + .05 * t, fold=None, tris=2400, sim=40, name='skirt', calf=.7, nu=120, nv=56, bend=.25, shrink=0):
    v, f, uv, fu = wrap(s, y0, y1, ease, nu, nv, fold, True); pin = np.repeat(1 - sm(0, .06, np.linspace(0, 1, nv)), nu); w = simulate(s, v, f, pin, sim, bend=bend, shrink=shrink, stiff=45); return s.part(name, w, f, uv, fu, leg_weights(s, w, calf=calf), paint, tris, 1, high=(w, f), two=True)
def dhoti(s, paint, y1=.30, ease=(.010, .040, .050), tris=2600, sim=34, name='dhoti', pleat=True, amp=.007):
    """cloth wound round each leg, with the pleats falling in front"""
    hip = s.waist - .02; v, f, W, fu, us = body_cloth(s, lambda P: (P[:, 1] < hip) & (P[:, 1] > y1) & (s.arm < .3), 0, it=1); a, b, c_ = ease; y = v[:, 1]; e = np.interp(y, [y1, s.knee[1], s.crotch, hip], [c_, b, b * .8, a]); n = smooth(normals(v, f), f, 6); v = v + n * e[:, None]; v = smooth(v, f, 5, .5, np.where(y > hip - .03, 1, 0)); sg = np.sign(s.v[us][:, 0]); low = y < s.crotch - .02; v[low, 0] = np.where(sg[low] * v[low, 0] < .004, sg[low] * .004, v[low, 0])
    uv = s.B.uv.copy(); v, f, uv, fu = subdivide(v, f, uv, fu, 1); th = np.arctan2(v[:, 0] - np.sign(v[:, 0]) * .09 * (v[:, 1] < s.crotch), v[:, 2]); n = normals(v, f); k = sm(hip, hip - .12, v[:, 1]); v = v + n * ((np.sin(th * 9 + v[:, 1] * 14 + np.sign(v[:, 0])) * .6 + np.sin(th * 17 - v[:, 1] * 22) * .4) * amp * k)[:, None]
    w = simulate(s, v, f, sm(hip - .06, hip - .005, v[:, 1]), sim, bend=.2, shrink=-.02); w = push_out(s, w, .006); p = s.part(name, w, f, uv, fu, s.weights(w), paint, tris, 1, fab=np.stack([th * .12, w[:, 1]], 1), high=(w, f), two=True)
    if pleat:
        nu, nv = 61, 34; V, uv = [], []
        for j in range(nv):
            t = j / (nv - 1); y = hip - .015 - (hip - .015 - y1 + .02) * t; hw = .055 + .05 * t; z = max(bp(s, 0, max(y, s.crotch - .05))[2], 0) + .02 + .02 * t
            for i in range(nu): u = i / (nu - 1) * 2 - 1; V.append([u * hw, y + .01 * u * u, z - .03 * u * u + (.004 + .010 * t) * math.sin(u * 21)]); uv.append([u * .3, y])
        V = np.array(V); ff = grid_faces(nu, nv, False); ff = ff if normals(V, ff)[:, 2].mean() > 0 else [q[::-1] for q in ff]; s.part(name + '_pleats', V, ff, np.array(uv), ff, leg_weights(s, V, calf=.6, side=.16), paint, 900, 1, high=(V, ff), two=True)
    return p
def head_r(s, y, th, c, extra=0):
    m = (np.abs(s.v[:, 1] - y) < .012) & (s.W[:, BI['head']] > .6); m[np.setdiff1d(np.arange(len(s.v)), np.unique(s.tri))] = False; Q = s.v[m][:, [0, 2]]
    if len(Q) < 4: return np.zeros(len(th))
    H = Q[ConvexHull(Q).vertices] - c; r = np.full(len(th), 1e9); d = np.stack([np.sin(th), np.cos(th)], 1)
    for a, b in zip(H, np.roll(H, -1, 0)): e = b - a; n = np.array([e[1], -e[0]]); n = n if n @ a > 0 else -n; k = d @ n; r = np.where(k > 1e-9, np.minimum(r, (n @ a) / np.maximum(k, 1e-9)), r)
    return r + extra
def headpiece(s, rings, paint, n=48, tris=700, name='cap', dens=1, cap=True, two=True):
    """rings: (height over the eyes at the front, tilt to the back, x scale, z scale, air, sink) from the brow upwards"""
    th = np.arange(n) / n * math.tau; hv = s.v[(s.W[:, BI['head']] > .6)]; c = np.array([0, (hv[:, 2].min() + s.eye[2] + .02) / 2]); v = []
    for h, tilt, sx, sz, air, shift in rings: y = s.eye[1] + h - tilt * (1 - np.cos(th)) / 2; r = head_r(s, s.eye[1] + min(h, .055) - tilt * .3, th, c) + air; v.append(np.stack([np.sin(th) * r * sx, y, c[1] + np.cos(th) * r * sz + shift], 1))
    v = np.concatenate(v); f = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(len(rings) - 1) for i in range(n)]
    if cap: k = len(v); v = np.concatenate([v, [v[-n:].mean(0)]]); f += [[(len(rings) - 1) * n + i, (len(rings) - 1) * n + (i + 1) % n, k] for i in range(n)]
    if (normals(v, f)[:n] * (v[:n] - v[:n].mean(0))).sum() < 0: f = [q[::-1] for q in f]
    W = np.zeros((len(v), len(BONES))); W[:, BI['head']] = 1; p = s.part(name, v, f, None, None, W, paint, tris, dens, two=two); p['c'] = c; return p
def topi(s, col='#e9e6dc'):
    b = .062; tilt = .012; hem(headpiece(s, [(b, tilt, 1, 1, .004, 0), (b + .022, tilt, 1, 1.01, .006, 0), (b + .045, tilt, .97, 1.03, .006, 0), (b + .066, tilt, .70, 1.03, .004, 0), (b + .080, tilt, .34, 1.02, .001, 0), (b + .088, tilt + .004, .10, 1.0, 0, 0)], cloth(col, tint=0, rough=.9, extra=lambda q: q['c'].__imul__((1 - .28 * (np.abs(q['P'][:, 1] - s.eye[1] - b - .046 + .006 * (1 - q['P'][:, 2] * 0)) < .0016))[:, None])), 56, 640, 'topi'), .012, .003)
def peaked(s, crown, band, peak, badge=True, soft=False):
    K, B_, D_ = hexlin(crown), hexlin(band), hexlin(peak); y0 = s.eye[1] + .052
    def p(q): P = q['P']; c = np.where((P[:, 1] < y0 + .036)[:, None], B_, K) * (.88 + .24 * noise(P, 700))[:, None]; m = (np.hypot(P[:, 0] / .017, (P[:, 1] - y0 - .042) / .022) < 1) & (q['N'][:, 2] > .3) & badge; c[m] = hexlin('#c9a445') * (.6 + .8 * noise(P[m], 420))[:, None]; r = np.full(len(P), .85); r[m] = .3; return c, r
    c = hem(headpiece(s, [(.044, .010, 1, 1, .005, 0), (.072, .008, 1, 1, .006, 0), (.096, .006, .96, .97, .006, 0), (.116, .004, .84, .86, .002, 0), (.129, .002, .60, .62, 0, 0), (.136, 0, .28, .30, 0, 0)] if soft else [(.052, .010, 1, 1, .006, 0), (.088, .012, 1, 1, .008, 0), (.093, .014, 1.05, 1.05, .010, 0), (.120, .030, 1.20, 1.18, .016, .004), (.130, .034, 1.17, 1.15, .014, .004), (.133, .036, .9, .9, .0, .002), (.134, .037, .4, .4, 0, 0)], p, 48, 760, 'cap'), .014, .003); n = 23; v = []
    for k, (o, d) in enumerate(((.004, 0), (.030, -.010), (.052, -.024), (.052, -.027), (.004, -.004))):
        for i in range(n): a = (i / (n - 1) - .5) * 2.1; r = head_r(s, y0, np.array([a]), c['c'])[0]; e = math.cos(a / 2.1 * math.pi) ** .6 if abs(a) < 1.049 else 0; v.append([math.sin(a) * (r + .004 + o * e), y0 + .003 + d * e, c['c'][1] + math.cos(a) * (r + .004 + o * e)])
    v = np.array(v); f = grid_faces(n, 5, False); W = np.zeros((len(v), len(BONES))); W[:, BI['head']] = 1; s.part('peak', v, f, None, None, W, lambda q: (np.tile(D_, (len(q['P']), 1)), np.full(len(q['P']), .22)), 260, .8, two=True)
def pheta(s, a='#d9731a', b='#b5331a'):
    """a turban: wound bands, a crown and the loose end"""
    hv = s.v[(s.W[:, BI['head']] > .6)]; c = np.array([0, (hv[:, 2].min() + s.eye[2] + .02) / 2]); ms = []; th = np.arange(40) / 40 * math.tau
    for k, (y, ti, r_, air) in enumerate(((.046, .016, .021, .006), (.062, -.012, .025, .012), (.080, .018, .026, .010), (.096, -.014, .026, .000), (.112, .010, .025, -.018), (.124, -.004, .023, -.038))):
        r = head_r(s, s.eye[1] + .058, th, c) + air; ph = .7 * k; ms.append(tube(np.stack([np.sin(th) * r, s.eye[1] + y + ti * np.sin(th + ph), c[1] + np.cos(th) * r], 1), r_ * (1 + .12 * np.sin(th * 3 + k)), 9, True, .82))
    v, f = merge(*ms); W = np.zeros((len(v), len(BONES))); W[:, BI['head']] = 1; A, B = hexlin(a), hexlin(b); U = np.concatenate([np.stack([np.repeat(np.arange(40), 9) * .02, np.tile(np.arange(9), 40) * .012 + k], 1) for k in range(6)])
    pt = lambda q: (np.where((np.abs(q['fab'][:, 1] % 1 - .055) < .010)[:, None], B, A) * (.62 + .7 * noise(np.stack([q['fab'][:, 0] * .15, q['fab'][:, 1], q['fab'][:, 0] * 0], 1), 420))[:, None], np.full(len(q['P']), .85), np.ones(len(q['P'])), None, .0016 * noise(np.stack([q['fab'][:, 0] * .15, q['fab'][:, 1], q['fab'][:, 0] * 0], 1), 260))
    s.part('pheta', v, f, None, None, W, pt, 1500, 1, U); headpiece(s, [(.040, .01, 1, 1, .004, 0), (.100, 0, .98, .98, .0, 0), (.136, 0, .72, .72, -.006, 0), (.146, 0, .35, .35, -.01, 0)], cloth(a), 24, 200, 'crown')
def scalp(s, col='#120d0b', off=.007, part=True, bun=None, bunpos=(-.004, -.012), tris=1100):
    """hair combed to the back, with a parting, and a bun"""
    hv = s.v[(s.W[:, BI['head']] > .6)]; cz = (hv[:, 2].min() + s.eye[2] + .02) / 2; E = s.eye
    def line(P): a = np.degrees(np.abs(np.arctan2(P[:, 0], P[:, 2] - cz))); return P[:, 1] - E[1] - np.interp(a, [0, 25, 45, 62, 78, 92, 108, 125, 180], [.060, .057, .046, .022, .002, -.002, -.030, -.055, -.070])
    F = s.B.f[s.bf]; hd = s.W[:, [BI['head'], BI['neck']]].sum(1) > .5; ear = np.zeros(len(s.v), bool); k = (line(s.v) > -.012)[F].all(1) & hd[F].all(1); f0 = [list(dict.fromkeys(q)) for q in F[k].tolist()]; par = {i: i for q in f0 for i in q}
    def fd(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for q in f0:
        for b in q[1:]: par[fd(q[0])] = fd(b)
    from collections import Counter
    big = Counter(fd(q[0]) for q in f0).most_common(1)[0][0]; f0 = [q for q in f0 if fd(q[0]) == big]; us = np.unique([i for q in f0 for i in q]); m = {a: i for i, a in enumerate(us)}; f = [[m[i] for i in q] for q in f0]; v = s.v[us].copy(); n = smooth(normals(v, f), f, 5); e = sm(-.010, .022, line(v)); C0 = np.array([0, E[1] + bunpos[0], v[:, 2].min() + bunpos[1]]); pr = np.exp(-(v[:, 0] / .006) ** 2) * (v[:, 2] > C0[2] + .09) * bool(part); v = v + n * (.0006 + off * e * (1 - .7 * pr))[:, None]
    H = hexlin(col)
    def p(q):
        P = q['P']; d = P - (C0 + [0, 0, -.02]); d = d / np.linalg.norm(d, axis=1, keepdims=True); g = noise(np.stack([np.arctan2(d[:, 0], d[:, 1]) * 26, np.linalg.norm(P - C0, axis=1) * 9, d[:, 2] * 5], 1), 1.0, 4) * .6 + noise(np.stack([np.arctan2(d[:, 0], d[:, 1]) * 70, np.linalg.norm(P - C0, axis=1) * 14, d[:, 2] * 5], 1), 1.0, 9) * .4; c = H * (.45 + 1.15 * g)[:, None]
        if part: m = ((np.abs(P[:, 0]) < .0016) & (P[:, 2] > C0[2] + .09))[:, None]; c = np.where(m, hexlin(part) if isinstance(part, str) else H * 4, c)
        return c, np.full(len(P), .45), None, sm(-.0030, .0030, line(P) + (g - .5) * .016), g * .0012
    W = np.zeros((len(v), len(BONES))); W[:, BI['head']] = 1; s.part('scalp', v, f, None, None, W, p, tris, 1.35)
    if bun:
        th, ph = np.meshgrid(np.arange(20) / 20 * math.tau, np.linspace(.05, math.pi - .05, 11)); r = bun * (1 + .07 * np.sin(th * 2 + ph * 5)); v = np.stack([C0[0] + r * np.sin(ph) * np.cos(th), C0[1] + r * np.sin(ph) * np.sin(th) * .95, C0[2] + .008 - r * .62 * np.cos(ph) * -1 - bun * .42], -1).reshape(-1, 3); f = grid_faces(20, 11, True); f = f if (normals(v, f) * (v - v.mean(0))).sum() > 0 else [q[::-1] for q in f]; W = np.zeros((len(v), len(BONES))); W[:, BI['head']] = 1; s.part('bun', v, f, None, None, W, lambda q: (H * (.4 + 1.2 * noise(np.stack([np.arctan2(q['P'][:, 0] - C0[0], q['P'][:, 1] - C0[1]) * 3, np.hypot(q['P'][:, 0] - C0[0], q['P'][:, 1] - C0[1]) * 240, q['P'][:, 2] * 0], 1), 1, 5))[:, None], np.full(len(q['P']), .42)), 340, 1)
        return C0, bun
    return C0, 0
def gajra(s, C0, r):
    """jasmine round the bun"""
    a = np.linspace(-.3, math.pi + .3, 26); v, f = tube(np.stack([np.cos(a) * (r + .006), np.sin(a) * (r + .004), np.full(26, -.012)], 1) + C0, .0085 * (1 + .25 * np.sin(np.arange(26) * 2.4)), 7); W = np.zeros((len(v), len(BONES))); W[:, BI['head']] = 1; s.part('gajra', v, f, None, None, W, lambda q: (hexlin('#f1ecd9') * (.55 + .6 * noise(q['P'], 420))[:, None], np.full(len(q['P']), .8)), 330, .9)
def close_top(s, name, edge, paint_, off=.0045, tris=1500):
    """a garment that follows the skin; edge(P, W) = metres inside its cut, painted as a clean hem"""
    E = edge(s.v, s.W); v, f, W, fu, us = body_cloth(s, lambda P: (E > -.022) & (s.W[:, BI['head']] < .3), off, it=3); inside = E[us] > .004
    def ex(q):
        from scipy.spatial import cKDTree
        d, i = cKDTree(v).query(q['P'], 4); k = 1 / (d + 1e-4); a = (E[us][i] * k).sum(1) / k.sum(1); q['a'] = sm(-.0006, .0006, a); q['c'][a < .004] *= .72
    p = s.part(name, v, f, s.B.uv, fu, W, paint_(ex), tris, .9); p['cov'] = [q for q in f if inside[q].all()]; return p
ARMS = [b + S for S in 'LR' for b in ('arm0', 'arm1', 'fore0', 'fore1', 'hand', 'fingA', 'fingB', 'thumb')]
def blouse(s, col, arm=.42, neck=.055, low=None, pat=None):
    un = low or s.waist + .115
    def edge(P, W):
        arms = W[:, [BI[b] for b in ARMS]].sum(1) > .5; t = np.where(P[:, 0] > 0, along_arm(s, P, 'L'), along_arm(s, P, 'R')); n = np.where(P[:, 2] > s.neckb[2], neck + .045, neck + .02); y = P[:, 1] - s.neckb[1] - .01; scoop = (np.sqrt((P[:, 0] / .085) ** 2 + (y / n) ** 2) - 1) * .08; scoop = np.where(y > .02, np.abs(P[:, 0]) - .085, scoop); return np.minimum(np.minimum(P[:, 1] - un, scoop), np.where(arms, (arm - t) * .27, 9))
    return close_top(s, 'blouse', edge, lambda ex: cloth(col, pat, .7, extra=ex))
def banian(s, col='#d9d4c6'):
    """the cotton vest: thin straps, deep neck"""
    S_ = s.shoulder; nb = s.neckb
    def edge(P, W):
        x = np.abs(P[:, 0]); y = P[:, 1] - nb[1] - .01; n = np.where(P[:, 2] > nb[2], .135, .085); scoop = (np.sqrt((x / .078) ** 2 + (y / n) ** 2) - 1) * .08; scoop = np.where(y > .02, x - .078, scoop); up = np.clip((P[:, 1] - (S_[1] - .16)) / .16, 0, 1); side = (.152 - .030 * up) / .152 * S_[0] * .93 - x; side = np.where(P[:, 1] < S_[1] - .17, 9, side); a = W[:, [BI[b] for b in ARMS]].sum(1); return np.minimum(np.minimum(P[:, 1] - (s.waist - .09), scoop), np.minimum(side, np.where(a > .02, (.30 - a) * .06, 9)))
    return close_top(s, 'vest', edge, lambda ex: cloth(col, None, .92, 0, dirt=.2, extra=lambda q: (ex(q), q.__setitem__('h', .0004 * np.sin(q['P'][:, 0] * 2200)))), .006, 1300)
def saree(s, main, border, motif=None, y1=.055, legs=False, bl='#7a1330', tilt=0, head=False):
    M, B_, G = hexlin(main), hexlin(border), hexlin('#c79a3a'); w = s.waist - .015; bust = s.J['breast.L'][1][1] if 'breast.L' in s.J else w + .22; S_ = s.shoulder
    def zari(c, d, U, wd=.055):      # d = distance to the edge of the cloth
        m = d < wd; e = (np.abs(d - wd) < .004) | (np.abs(d - .006) < .003); k = (np.abs(((U[:, 1] / .028) % 1) - .5) + np.abs((d / wd) - .5)) < .34; c[m] = B_; c[m & k] = G; c[e] = G; return c, np.where(m, 0, 1)
    def pat(U, q, d): 
        c = np.tile(M, (len(U), 1)); i = np.floor(U / .09); d2 = U - (i + .5) * .09; m = (np.hypot(d2[:, 0], d2[:, 1] * 1.0) < .009 * (1 + .4 * np.cos(np.arctan2(d2[:, 1], d2[:, 0]) * 4))) if motif else np.zeros(len(U), bool); c, t = zari(c, d, U); c[m & (d > .06)] = hexlin(motif) if motif else M; t = np.where(m, 0, t); return c, t
    silk = dict(rough=.55, weave=1200, dirt=.05)
    if legs: dhoti(s, cloth(main, lambda U, q: pat(np.stack([np.arctan2(q['P'][:, 0], q['P'][:, 2]) * .15, q['P'][:, 1]], 1)[:, ::-1] * 1.0, q, np.clip(q['P'][:, 1] - .115, 0, 1)), **silk), .10, (.012, .042, .05), 2600, name='kashta')
    else:
        fold = lambda t, th: np.where(np.abs(th - math.pi) > math.pi - .62, np.sin(((th + math.pi) % math.tau - math.pi) * 23) * (.004 + .013 * t), np.sin(th * 7 + 1) * .004 * t + np.sin(th * 13) * .003 * t); skirt(s, w + .035, y1, cloth(main, lambda U, q: pat(U[:, ::-1], q, np.clip(q['P'][:, 1] - y1 - .0, 0, 1)), **silk), lambda t, th: .003 + .052 * np.minimum(1, t * 1.6) ** 1.1 + .012 * np.exp(-((th + math.pi) % math.tau - math.pi) ** 2 * 6), fold, 2500)
    b = blouse(s, bl, low=bust - .10); X = lambda k, dy, dz: np.array([S_[0] * k, S_[1] + dy, S_[2] + dz]); chest = S_[1] - .10
    A = [bp(s, -2.5, w - .04), bp(s, -1.6, w - .05), bp(s, -.8, w - .03), bp(s, -.05, w + .005), bp(s, .70, w + .07), bp(s, 1.15, w + .20), X(1.0, -.03, .055), X(1.02, .012, .0), X(.98, -.06, -.085), bp(s, math.pi - 1.05, chest - .10), bp(s, math.pi - 1.05, w), bp(s, math.pi - 1.0, w - .30)]; B = [bp(s, -2.5, w + .10), bp(s, -1.6, bust - .05), bp(s, -.95, bust + .015), bp(s, -.45, bust + .06), bp(s, .0, chest + .01), bp(s, .30, chest + .055), X(.50, .014, .065), X(.46, .056, .0), X(.42, .0, -.085), bp(s, math.pi - .02, chest - .10), bp(s, math.pi + .02, w), bp(s, math.pi - .02, w - .38)]
    v, f, uv = strip(s, A, B, 30, 96, .010, [b], 0); n = normals(v, f); u = np.tile(np.arange(30) / 29, 96); r = np.repeat(np.linspace(0, 1, 96), 30); v = v + n * ((np.sin(u * 6.5 * math.tau + r * 5) * .5 + .5) * (.0035 + .006 * sm(.35, .6, r)))[:, None]; f = f if (n * (v - [0, 1.1, 0]))[:, [0, 2]].sum() > 0 else [q[::-1] for q in f]
    wd = uv[:, 0].max(); ln = uv[:, 1].max(); W = s.weights(v); lo = v[:, 1] < s.waist - .03; back = lo & (r > .7); W[lo & ~back] = leg_weights(s, v[lo & ~back]); W[back] = 0; W[back, BI['pelvis']] = 1; p = s.part('pallu', v, f, uv, f, W, cloth(main, lambda U, q: pat(q['uv'] * [1, 1], q, np.minimum(np.minimum(q['uv'][:, 0], wd - q['uv'][:, 0]), (ln - q['uv'][:, 1]) * .5)), **silk), 2700, 1, high=(v, f), two=True); return p
def around_neck(s, col, pat=None, wd=.085, y=None, solids=(), tris=1500, name='gamcha', folds=3, one=False):
    """a cotton cloth over the shoulders, both ends in front"""
    y = y or s.waist + .10; ch = s.shoulder[1] - .10; S_ = s.shoulder; nb = s.neckb; X = lambda x, dy, dz: np.array([S_[0] * x, S_[1] + dy, S_[2] + dz]); a, b = [], []
    for sg in (1, -1):
        q = [(bp(s, sg * .74, y), bp(s, sg * .30, y)), (bp(s, sg * .74, y + .13), bp(s, sg * .28, y + .13)), (bp(s, sg * .74, ch), bp(s, sg * .27, ch)), (X(sg * .60, .025, .06), X(sg * .36, .035, .075)), (X(sg * .56, .055, -.01), X(sg * .34, .085, .005)), (X(sg * .40, .035, -.075), X(sg * .26, .10, -.05))]; a.append([i[0] for i in q]); b.append([i[1] for i in q])
    m0, m1 = np.array([0, S_[1] + .0, bp(s, math.pi, S_[1] - .02)[2] - .002]), np.array([0, S_[1] + .09, nb[2] - .055]); A = a[0] + [m0] + a[1][::-1]; B = b[0] + [m1] + b[1][::-1]; v, f, uv = strip(s, A, B, 19, 96, .010, solids, folds, .004); f = f if (normals(v, f) * (v - [0, s.waist, 0]))[:, [0, 2]].sum() > 0 else [q[::-1] for q in f]; return s.part(name, v, f, uv, f, s.weights(v), cloth(col, pat, .9) if isinstance(col, str) else col, tris, 1, high=(v, f), two=True)
def specs(s, col='#1a1512', lens=False):
    ms = []; E = s.eye; z = s.J['eye.L'][0][2] + .022; ex = s.J['eye.L'][0][0]
    for sg in (1, -1): a = np.arange(20) / 20 * math.tau; ms.append(tube(np.stack([sg * ex * 1.03 + np.cos(a) * .024, E[1] - .001 + np.sin(a) * .0185, z - .006 * np.cos(a) * sg - .002 * np.abs(np.sin(a))], 1), .0016, 5, True)); hw = max(abs(s.v[(np.abs(s.v[:, 1] - E[1]) < .01) & (np.abs(s.v[:, 2] - E[2] + .03) < .02) & (s.W[:, BI['head']] > .5)][:, 0])) + .002; ms.append(tube([[sg * (ex * 1.03 + .024), E[1] + .004, z - .007], [sg * hw, E[1] + .005, z - .035], [sg * hw, E[1] + .003, z - .085], [sg * hw * .98, E[1] - .012, z - .105]], .0015, 5))
    ms.append(tube([[-ex * 1.03 + .023, E[1] + .004, z + .003], [0, E[1] + .008, z + .009], [ex * 1.03 - .023, E[1] + .004, z + .003]], .0015, 5)); v, f = merge(*ms); W = np.zeros((len(v), len(BONES))); W[:, BI['head']] = 1; C_ = hexlin(col); s.part('specs', v, f, None, None, W, lambda q: (np.tile(C_, (len(q['P']), 1)), np.full(len(q['P']), .3)), 620, .7)
def rucksack(s, a='#23344d', b='#c8551f'):
    y0, y1 = s.waist + .02, s.shoulder[1] - .015; zb = bp(s, math.pi, (y0 + y1) / 2)[2] - .004; n, m = 24, 11; v = []; se = lambda t, p: math.copysign(abs(t) ** p, t)
    for j in range(m):
        ph = -math.pi / 2 + math.pi * j / (m - 1)
        for i in range(n): th = i / n * math.tau; v.append([.145 * se(math.cos(ph), .35) * se(math.cos(th), .45), (y0 + y1) / 2 + (y1 - y0) / 2 * se(math.sin(ph), .55), zb - .068 + .070 * se(math.cos(ph), .35) * se(math.sin(th), .55) * (1.1 - .25 * math.sin(ph))])
    v = np.array(v); f = grid_faces(n, m, True); f = f if (normals(v, f) * (v - v.mean(0))).sum() > 0 else [q[::-1] for q in f]; A, B = hexlin(a), hexlin(b); W = np.zeros((len(v), len(BONES))); W[:, BI['spine3']] = .7; W[:, BI['spine2']] = .3; yc = (y0 + y1) / 2
    def p(q): P = q['P']; c = np.tile(A, (len(P), 1)) * (.85 + .3 * noise(P, 600))[:, None]; m = (P[:, 1] < yc - .02) & (P[:, 2] < zb - .10); c[m] = c[m] * .72; z = np.abs(P[:, 1] - (yc - .018)) < .003; c[z] = B; z = np.abs(np.hypot(P[:, 0] / .12, (P[:, 1] - yc) / .17) - 1) < .02; c[z] = [.01, .01, .012]; return c, np.full(len(P), .75), np.where(m, 0, 1)
    s.part('bag', v, f, None, None, W, p, 420, .8); S_ = s.shoulder
    for sg in (1, -1): P_ = curve([[sg * .10, y1 - .02, zb], [sg * S_[0] * .60, S_[1] + .052, S_[2] - .01], bp(s, sg * .45, S_[1] - .06, .01), bp(s, sg * .75, S_[1] - .20, .012), bp(s, sg * 1.5, s.waist + .12, .012), [sg * .12, y0 + .05, zb]], 26); a, b_ = P_ + [sg * .018, 0, 0], P_ - [sg * .018, 0, 0]; v, f, uv = strip(s, a[::2], b_[::2], 3, 30, .013, [q for q in s.parts if q['name'] == 'shirt']); f = f if (normals(v, f) * (v - [0, s.waist, 0]))[:, [0, 2]].sum() > 0 else [q[::-1] for q in f]; s.part('strap', v, f, uv, f, s.weights(v), cloth('#14161a', tint=0), 120, .7, two=True)
def vest_rig(s, col='#4b5033', solids=()):
    def sel(P): return (P[:, 1] > s.waist + .03) & (P[:, 1] < s.shoulder[1] + .01) & (s.arm < .25) & ~((np.abs(P[:, 0]) < .07) & (P[:, 1] > s.shoulder[1] - .05)) & (np.abs(P[:, 0]) < s.shoulder[0] * .82)
    v, f, W, fu, us = body_cloth(s, sel, .026, it=5); C_ = hexlin(col); w = s.waist
    def p(q): P = q['P']; c = np.tile(C_, (len(P), 1)) * (.8 + .4 * fbm(P, 40, 3))[:, None]; g = np.abs(((P[:, 1] - w) / .038) % 1 - .5) < .06; c[g] *= .55; v_ = (np.abs(((P[:, 0] + .5) / .072) % 1 - .5) < .03) & (P[:, 1] < w + .19); c[v_] *= .5; return c, np.full(len(P), .9), None, None, np.where(g | v_, 0, .0035)
    p_ = hem(s.part('rig', v, f, s.B.uv, fu, W, p, 1100, .9), .0, .022)
    for i, (x, y) in enumerate(((-.095, .10), (-.032, .10), (.032, .10), (.095, .10), (-.08, .20), (.085, .20))): z = bp(s, math.atan2(x, .11), w + y)[2] + .026; h = .055 if i < 4 else .045; a = np.array([[sx * .028 + x, w + y + sy * h, z + dz * .026 - abs(x) * .12] for dz in (0, 1) for sy in (-1, 1) for sx in (-1, 1)]); f = [[4, 5, 7, 6], [0, 2, 3, 1], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]; s.part('pouch', a, f, None, None, s.weights(a), lambda q: (C_ * (.75 + .3 * noise(q['P'], 300))[:, None] * np.where(np.abs(q['P'][:, 1] - (w + y) - h * .45) < .003, .5, 1)[:, None], np.full(len(q['P']), .9)), 12, .8, smooth=False)
    return p_
def shorts(s, col, y1, trim_='#ffffff'):
    T_ = hexlin(trim_); p = s.mhpart(CL + 'male_casualsuit04/male_casualsuit04', srcm(cloth(col, lambda U, q: np.where((np.abs(np.abs(np.arctan2(q['P'][:, 0], q['P'][:, 2])) - 1.57) < .10)[:, None], T_, hexlin(col)), .7, 0)), 1000, .9, sel=lambda v, f: LOW(v, f) & (v[f][:, :, 1].mean(1) > y1), name='shorts', nmap=False, hide=False); compact(p); v = p['v']; b = {i for e in borders(p['f']) for i in e if v[i, 1] < y1 + .06}; 
    for i in b: v[i, 1] = y1
    m = v[:, 1] < s.crotch + .05; k = sm(s.crotch + .05, y1, v[m, 1]); cx = np.where(v[m, 0] > 0, 1, -1) * s.knee[0]; v[m, 0] = cx + (v[m, 0] - cx) * (1 + .28 * k); v[m, 2] = s.knee[2] + (v[m, 2] - s.knee[2]) * (1 + .22 * k); return hem(p)
def trousers(s, col, src='male_elegantsuit01', tint=0, tris=1700, gain=.0, extra=None, top=9):
    sel = lambda v, f: split_low(.84)[1](v, f) & (v[f][:, :, 1].mean(1) > .05) & (v[f][:, :, 1].min(1) < top); return s.mhpart(CL + f'{src}/{src}', srcm(cloth(col, None, .85, tint, extra=extra, dirt=.10)), tris, .9, sel=sel, name='trousers', hide=False)
HAIRTEX = lambda n: HA + f'{n}/{n}'
def hairdo(s, n, col, tris=1900, rough=.55, dens=1.05):
    p = s.mhpart(HAIRTEX(n), hair(HAIRTEX(n) + '_diffuse.png', col, rough), tris, dens, two=True, hide=False)
    if HD: wisps(s, p, HAIRTEX(n) + '_diffuse.png', col, 1300); hairline(s, p, col, 1100)
    return p
YL, YD = 'young_lightskinned_male_diffuse2.png', 'young_darkskinned_male_diffuse.png'; ML, MD_ = 'middleage_lightskinned_male_diffuse2.png', 'middleage_darkskinned_male_diffuse.png'; OL, OD = 'old_lightskinned_male_diffuse2.png', 'old_darkskinned_male_diffuse.png'; FL, FD = 'young_lightskinned_female_diffuse2.png', 'young_darkskinned_female_diffuse.png'; MFL, MFD = 'middleage_lightskinned_female_diffuse2.png', 'middleage_darkskinned_female_diffuse.png'; OFL, OFD = 'old_lightskinned_female_diffuse2.png', 'old_darkskinned_female_diffuse.png'
IND = (.60, .22, .18); NOSE = [('nose/nose-hump-incr', .3), ('nose/nose-scale-depth-incr', .25), ('nose/nose-width2-incr', .3)]

@look
def civil0():      # the farmer: dhoti, bandi, Gandhi topi, white moustache
    s = Person('male', 11, age=.86, muscle=.38, weight=.32, height=.40, eth=IND, extra=NOSE + [('head/head-age-incr', .4)]); d = dhoti(s, cloth('#e9e4d6', lambda U, q: np.where((np.abs(q['P'][:, 1] - .325) < .006)[:, None], hexlin('#7d2430'), hexlin('#e9e4d6')), .92, 0), .30); g = [kurta(s, s.crotch - .06, srcm(cloth('#e6e0d0', None, .92, 0, extra=buttons(n=4, col='#cfc6ae'))), cut=.75, ease=.028, tris=2000, under=[d]), d]
    base_body(s, skin(OL, OD, '#6b442a', .4, beard=.35, grey=.9, buzz='#a7a39b'), g); eyes(s); brows(s, '003', '#6e6a64'); moustache(s, .034, .015, .007, '#a39e94', .5); topi(s); chappal(s); around_neck(s, '#b5482a', checks('#b8492c', '#f0dcb8', '#7a1d1d', .035, .3), y=s.waist + .02, solids=[g[0]]); return s
@look
def civil1():      # a woman of forty in a green Paithani-bordered saree
    s = Person('female', 12, age=.62, muscle=.42, weight=.62, height=.44, eth=IND, extra=NOSE[:1] + [('stomach/stomach-tone-decr', .4)]); saree(s, '#0f6a4a', '#8e1838', '#d9b85a', bl='#8e1838'); base_body(s, skin(MFL, MFD, '#80593e', .3, bindi=('#a5101c', .0055)), [p for p in s.parts]); eyes(s); brows(s, '009'); lashes(s, '02'); gajra(s, *scalp(s, part='#9c1a1e', bun=.040)); chain(s, .0024, .10, col='#d9a441', beads='#0c0a0a', lift=.007); [bangle(s, S, .93, thick=.0026, n=5, col='#1c7d4c', col2='#d9a441') for S in 'LR']; chappal(s, '#5b2f1a'); return s
@look
def civil2():      # a young man, check shirt worn out, trousers
    s = Person('male', 13, age=.50, muscle=.52, weight=.42, height=.5, eth=IND, extra=NOSE); g = [shirt03(s, srcm(cloth('#5f87b0', checks('#dfe6ea', '#2f5f97', '#17385f', .032, .4), .85, 1, extra=buttons())), .62, 1900), trousers(s, '#3a3632')]; base_body(s, skin(YL, YD, '#7d5337', .35, beard=.45), g); eyes(s); brows(s, '002'); hairdo(s, 'short02', '#110c09'); moustache(s, .030, .009, .004); chappal(s); return s
@look
def civil3():      # a student in salwar-kameez with a dupatta and a long plait
    s = Person('female', 14, age=.48, muscle=.45, weight=.44, height=.47, eth=IND, extra=NOSE[:1]); P_ = lambda U, q: flowers('#d5a021', '#f3e6c4', '#a02a2a', '#8a5a14', .06)(U, q); t = trousers(s, '#8e1f3c', tint=0, top=s.knee[1] + .20); k = kurta(s, s.knee[1] + .04, srcm(cloth('#d5a021', P_, .8, 1)), 'female_elegantsuit01', .85, .02, .055, under=[t]); base_body(s, skin(FL, FD, '#946545', .28, bindi=('#1b1014', .003)), [k, t]); eyes(s); brows(s, '009'); lashes(s, '02'); hairdo(s, 'braid01', '#130d0a', 2300); around_neck(s, '#8e1f3c', lambda U, q: np.where(((np.abs(U[:, 0]) < .012) | (np.hypot((U[:, 0] % .03) - .015, (U[:, 1] % .03) - .015) < .003))[:, None], hexlin('#e6c25a'), hexlin('#8e1f3c')), y=s.waist - .03, solids=[k], name='dupatta', folds=4); bangle(s, 'L', .92, n=2, col='#d9a441'); chappal(s, '#6a3a22'); return s
@look
def civil4():      # the shopkeeper: paunch, spectacles, moustache
    s = Person('male', 15, age=.70, muscle=.42, weight=.78, height=.42, eth=IND, extra=NOSE + [('stomach/stomach-pregnant-incr', .28), ('neck/neck-double-incr', .4)]); g = [shirt03(s, srcm(cloth('#e7e3d6', stripes('#e9e6da', '#b8c4d2', '#c9cfd8', w=.004, gap=.018), .85, 1, extra=buttons())), .72, 1900), trousers(s, '#4a4038')]; base_body(s, skin(ML, MD_, '#7a5035', .35, beard=.22, tilak='#c2571a'), g); eyes(s); brows(s, '004'); hairdo(s, 'short04', '#2a2521', 1700); moustache(s, .036, .015, .007, '#17110e'); specs(s); chappal(s); return s
@look
def civil5():      # the grandmother: nauvari saree, silver bun
    s = Person('female', 16, age=.88, muscle=.35, weight=.5, height=.36, eth=IND, extra=NOSE[:2] + [('head/head-age-incr', .4)]); saree(s, '#7b2346', '#1d5a40', None, legs=True, bl='#1d5a40'); base_body(s, skin(OFL, OFD, '#6f472d', .35, bindi=('#9c101b', .0075)), [p for p in s.parts]); eyes(s); brows(s, '009', '#5d5751'); C0, r = scalp(s, '#8b867e', part='#8d6650', bun=.034); chain(s, .0024, .08, col='#d9a441', beads='#0c0a0a', lift=.007); [bangle(s, S, .93, thick=.0026, n=6, col='#1c7d4c', col2='#13603a') for S in 'LR']; chappal(s, '#4a2c1a'); return s
@look
def civil6():      # the labourer: banian, checked lungi, pheta
    s = Person('male', 17, age=.62, muscle=.62, weight=.36, height=.46, eth=(.5, .32, .18), extra=NOSE); g = [banian(s)]; L_ = checks('#2c5f86', '#e8e4d6', '#14324c', .055, .35)
    fold = lambda t, th: np.sin(th * 6 + 2) * .005 * t + np.where(np.abs(th - .5) < .35, .012, 0) * (1 - .4 * t) + np.sin(th * 15) * .004 * t; g.append(skirt(s, s.waist - .03, .20, cloth('#2c5f86', L_, .9, 1), lambda t, th: .012 + .035 * t, fold, 2000, name='lungi')); base_body(s, skin(ML, MD_, '#5a3823', .5, beard=.5, buzz='#120d0a'), g); eyes(s); brows(s, '004'); moustache(s, .034, .013, .006, '#0c0907'); pheta(s); chappal(s, '#2b1a10'); return s
@look
def civil7():      # the college boy: T-shirt, jeans, rucksack
    s = Person('male', 18, age=.48, muscle=.46, weight=.40, height=.54, eth=IND, extra=NOSE[:2]); T_ = CL + 'male_casualsuit04/male_casualsuit04'; w = hexlin('#f1efe6')
    def st(q): P = q['P']; m = (np.abs(P[:, 1] - s.shoulder[1] + .13) < .022) & (s.weights(P[:1]) is not None); m &= np.abs(P[:, 0]) < .30; q['c'][m] = w * .9; q['t'][m] = 0
    g = [shirt03(s, srcm(cloth('#b4452b', None, .9, 1, extra=st)), None, 1500, src='male_casualsuit04'), s.mhpart(CL + 'male_casualsuit04/male_casualsuit04', picture_paint(CL + 'male_casualsuit04/male_casualsuit04_diffuse.png', .42, sat=.8, rough=.88), 1700, .9, sel=LOW, name='jeans', hide=False)]; s.mhpart(SHOES('shoes06'), picture_paint(CL + 'shoes06/shoes06_diffuse.png', 1, rough=.6), 900, .8); base_body(s, skin(YL, YD, '#8f6344', .28, beard=.16), g); eyes(s); brows(s, '002'); hairdo(s, 'short02', '#0e0a08'); rucksack(s); return s
@look
def dada():        # the local strongman: white kurta, gold, saffron cloth, big moustache
    s = Person('male', 19, age=.64, muscle=.72, weight=.72, height=.60, eth=IND, extra=NOSE + [('stomach/stomach-pregnant-incr', .16), ('neck/neck-scale-horiz-incr', .5), ('chin/chin-width-incr', .5)]); t = trousers(s, '#e6e1d4', top=s.knee[1] + .20); k = kurta(s, s.knee[1] + .02, srcm(cloth('#eeeae0', None, .85, 0, extra=buttons(n=5, col='#d9a441'))), cut=None, ease=.025, flare=.035, under=[t]); s.mhpart(SHOES('shoes03'), picture_paint(CL + 'shoes03/shoes03_diffuse.png', 1.6, rough=.35), 900, .7); base_body(s, skin(ML, MD_, '#7b5034', .35, beard=.5, tilak='#d8560f'), [k, t]); eyes(s); brows(s, '004'); hairdo(s, 'short04', '#0f0b09', 1800); moustache(s, .041, .018, .009, '#0b0807', .2, 1.1); chain(s, .0036, .085); around_neck(s, '#d9660f', lambda U, q: np.where((np.abs(U[:, 0]) < .008)[:, None], hexlin('#f2d9a0'), hexlin('#d9660f')), solids=[k]); bangle(s, 'R', .92, thick=.005, col='#d9a441'); return s
def uniform(s, shirt, trouser, belt, extra=None, pat=None, tpat=None):
    src = CL + 'male_casualsuit01/male_casualsuit01'; y = s.waist - .045; T_, S_ = hexlin(trouser), hexlin(shirt)
    def ex(q):
        if extra: extra(q)
        m = q['P'][:, 1] < y; q['c'][m] = q['c'][m] * (1 if pat else T_ / S_)
    return [s.mhpart(src, srcm(cloth(shirt, pat, .88, 0, extra=ex)), 5000, 1, name='uniform', hide=False)]
@look
def police():      # Maharashtra Police: khaki, brown belt, peaked cap
    s = Person('male', 21, age=.60, muscle=.60, weight=.60, height=.56, eth=IND, extra=NOSE); w = s.waist; sh = s.shoulder; R = hexlin('#8e1d22'); G = hexlin('#c9a445')
    def ex(q):
        buttons(n=7, col='#c9a445', placket=.015)(q); P, N = q['P'], q['N']; fr = N[:, 2] > .3
        for x in (-.075, .075):      # chest pockets, name plate, whistle cord
            d = np.maximum(np.abs(P[:, 0] - x) / .052, np.abs(P[:, 1] - sh[1] + .175) / .062); m = fr & (np.abs(d - 1) < .03); q['c'][m] *= .62; m = fr & (np.abs(P[:, 0] - x) < .052) & (np.abs(P[:, 1] - sh[1] + .133) < .0018); q['c'][m] *= .6
        m = fr & (np.abs(P[:, 0] + .075) < .034) & (np.abs(P[:, 1] - sh[1] + .098) < .008); q['c'][m] = [.02, .02, .025]; q['r'][m] = .3; q['h'] = None if q['h'] is None else np.where(m, .001, q['h']); m = (N[:, 1] > .55) & (np.abs(P[:, 0]) > sh[0] * .55) & (np.abs(P[:, 2] - sh[2]) < .024); q['c'][m] = q['c'][m] * .72; m &= np.abs(np.abs(P[:, 0]) - sh[0] * .95) < .006; q['c'][m] = R
    g = uniform(s, '#a5814f', '#a07c4b', '#3a1d10', ex); s.mhpart(SHOES('shoes01'), picture_paint(CL + 'shoes01/shoes01_diffuse.png', .45, rough=.35), 900, .7); belt(s, '#4a2413', g); base_body(s, skin(ML, MD_, '#7a5035', .35, beard=.2, buzz='#120d0a'), g); eyes(s); brows(s, '004'); moustache(s, .037, .015, .007, '#0c0907', .25, .5); peaked(s, '#9a7746', '#2a1c12', '#17100b'); return s
def belt(s, col, solids, y=None, wd=.021, buckle='#c9a445'):
    y = y or s.waist - .045; th = np.arange(56) / 56 * math.tau; T = [BVHTree.FromPolygons(p['v'].tolist(), p['f']) for p in solids]; v = []
    for dy, o in ((-wd, .0035), (-wd, .008), (wd, .008), (wd, .0035)):
        for a in th:
            r, c = hull_r(s, y, np.array([a])); d = Vector((math.sin(a), 0, math.cos(a))); best = r[0]
            for t in T:
                for q in (-wd, 0, wd):
                    h = t.ray_cast(Vector((0, y + q, c[1])) + d * .4, -d, .3)
                    if h[0] is not None: best = max(best, .4 - h[3])
            v.append([c[0] + d[0] * (best + o), y + dy, c[1] + d[2] * (best + o)])
    v = np.array(v); f = grid_faces(56, 4, True); f = f if (normals(v, f)[56:112] * (v[56:112] - [0, y, 0])).sum() > 0 else [q[::-1] for q in f]; C_, B = hexlin(col), hexlin(buckle)
    def p(q): P = q['P']; m = (np.abs(P[:, 0]) < .026) & (P[:, 2] > 0); c = np.where(m[:, None], B, C_) * (.8 + .4 * fbm(P, 90, 2))[:, None]; return c, np.where(m, .28, .5)
    s.part('belt', v, f, None, None, s.weights(v), p, 330, .8)
@look
def army():        # a jawan: camouflage, helmet, chest rig, boots
    s = Person('male', 22, age=.54, muscle=.70, weight=.50, height=.58, eth=IND, extra=NOSE); C_ = camo(['#6a6a42', '#3c4a2a', '#7e6a42', '#22281a'], 10); g = uniform(s, '#6a6a42', '#6a6a42', '#222', None, C_); s.mhpart(SHOES('shoes04'), picture_paint(CL + 'shoes04/shoes04_diffuse.png', 1.1, rough=.55), 900, .7); belt(s, '#2f3420', g, buckle='#22241c'); vest_rig(s); base_body(s, skin(YL, YD, '#7d5337', .35, beard=.25, buzz='#120d0a'), g); eyes(s); brows(s, '002'); moustache(s, .032, .010, .005); hem(headpiece(s, [(.040, .030, 1.06, 1.06, .020, 0), (.052, .030, 1.07, 1.07, .020, 0), (.085, .020, 1.06, 1.06, .017, 0), (.115, .014, .98, .98, .010, 0), (.138, .008, .78, .78, .002, 0), (.150, .003, .45, .45, 0, 0)], cloth('#5b6040', C_, .9, 0), 44, 620, 'helmet'), .012, .008); return s
def footballer(seed, a, b, num, sh):
    s = Person('male', seed, age=.50, muscle=.62, weight=.42, height=.52, eth=IND, extra=NOSE); A, B = hexlin(a), hexlin(b)
    pat = lambda U, q: np.where(((np.abs(q['P'][:, 0]) < .30) & ((np.floor((q['P'][:, 0] + 10) / .045) % 2) == 0))[:, None], A, B); g = [shirt03(s, srcm(cloth(a, pat, .7, 0)), None, 1500, src='male_casualsuit04'), shorts(s, sh, s.knee[1] + .07, b)]; sp = picture_paint(CL + 'shoes05/shoes05_diffuse.png', .9, rough=.5); s.mhpart(SHOES('shoes05'), lambda q: (lambda r: (np.where((q['P'][:, 1] > .092)[:, None], hexlin(a) * .8, r[0]), *r[1:]))(sp(q)), 900, .8); sk = skin(YL, YD, '#7d5337', .35, beard=.3); C_ = hexlin(a); sock = s.knee[1] - .10
    def pt(q): r = list(sk(q)); m = q['P'][:, 1] < sock; r[0][m] = C_ * (.8 + .3 * noise(q['P'][m], 900))[:, None]; r[1][m] = .9; return r
    base_body(s, pt, g, (2300, 1900)); eyes(s); brows(s, '002'); hairdo(s, 'short02', '#0e0a08'); return s
@look
def footA(): return footballer(23, '#174a9c', '#e9ecef', 7, '#12305f')
@look
def footB(): return footballer(24, '#d9661a', '#1d1a18', 10, '#1d1a18')
@look
def cricket():     # whites, sweater trim, blue cap
    s = Person('male', 25, age=.52, muscle=.58, weight=.46, height=.52, eth=IND, extra=NOSE); W_ = hexlin('#ece8dc'); N_ = hexlin('#1b3f86')
    def ex(q): y = q['P'][:, 1]; v_ = (np.abs(y - s.shoulder[1] + .155 - np.abs(q['P'][:, 0]) * 1.5) < .012) & (q['N'][:, 2] > .2) & (np.abs(q['P'][:, 0]) < .075); q['c'][v_] = N_; q['c'][np.abs(y - s.waist + .075) < .009] = N_
    g = [shirt03(s, srcm(cloth('#ece8dc', None, .9, 0, extra=ex)), None, 1700, src='male_casualsuit02'), trousers(s, '#ebe6d9')]; s.mhpart(SHOES('shoes05'), picture_paint(CL + 'shoes05/shoes05_diffuse.png', 1.3, sat=.3, rough=.6), 900, .8); base_body(s, skin(YL, YD, '#7d5337', .35, beard=.35, buzz='#120d0a'), g); eyes(s); brows(s, '002'); peaked(s, '#1b3f86', '#1b3f86', '#16336d', False, True); return s

@look
def boy():         # a schoolboy of twelve: white shirt, navy trousers, black shoes, satchel on the back
    s = Person('male', 26, age=.235, muscle=.48, weight=.44, height=.5, eth=IND, extra=NOSE[:1]); TALL[0] = s.H / 1.72; g = [shirt03(s, srcm(cloth('#ecebe4', None, .9, 0, extra=buttons())), .72, 1700), trousers(s, '#1d2a4c')]; s.mhpart(SHOES('shoes01'), picture_paint(CL + 'shoes01/shoes01_diffuse.png', .3, rough=.35), 800, .7); base_body(s, skin(YL, YD, '#875b3c', .3), g, (2000, 1300)); eyes(s); brows(s, '002', tris=100); hairdo(s, 'short02', '#0d0908', 1500); rucksack(s, '#1d3f7a', '#d9a21c'); return s
@look
def girl():        # a schoolgirl of twelve: sky-blue kameez, white salwar and dupatta, a plait
    s = Person('female', 27, age=.235, muscle=.46, weight=.44, height=.5, eth=IND, extra=NOSE[:1]); TALL[0] = s.H / 1.72; t = trousers(s, '#ebe9e2', tint=0, top=s.knee[1] + .20); k = kurta(s, s.knee[1] + .02, srcm(cloth('#7fa9cf', None, .85, 0, extra=buttons(n=3, col='#e8e6de'))), cut=.8, ease=.040, flare=.045, sim=24, under=[t]); s.mhpart(SHOES('shoes01'), picture_paint(CL + 'shoes01/shoes01_diffuse.png', .3, rough=.35), 800, .7); base_body(s, skin(FL, FD, '#90623f', .28, bindi=('#1b1014', .0028)), [k, t], (2000, 1300)); eyes(s); brows(s, '009'); lashes(s, '02'); hairdo(s, 'braid01', '#100b09', 2000); around_neck(s, '#eceae4', y=s.waist - .02, solids=[k], name='dupatta', folds=4); return s
@look
def malla():       # the wrestler of the akhada: red trunks, red earth on the skin, a black thread
    s = Person('male', 28, age=.56, muscle=.92, weight=.66, height=.60, eth=IND, extra=NOSE + [('neck/neck-scale-horiz-incr', .6)]); E_ = hexlin('#9c5636'); sk = skin(ML, MD_, '#7a4c30', .4, beard=.3, tilak='#c2571a', buzz='#120d0a')
    def pt(q): r = list(sk(q)); P = q['P']; k = np.clip(fbm(P, 9, 3) * 2.1 - .75, 0, 1) * .55 + sm(.55, .05, P[:, 1]) * .45; k = np.clip(k, 0, .75) * sm(s.shoulder[1] + .05, s.shoulder[1] - .10, P[:, 1]); r[0] = r[0] * (1 - k[:, None]) + E_ * (.75 + .5 * noise(P, 800))[:, None] * k[:, None]; r[1] = np.maximum(r[1], .5 + .4 * k); return r
    g = [shorts(s, '#a3161f', s.crotch - .17, '#e0b13a')]; base_body(s, pt, g, (3200, 2100)); eyes(s); brows(s, '004'); moustache(s, .040, .017, .009, '#0b0807', .2, 1.0); chain(s, .0026, .06, col='#17120f'); bangle(s, 'R', .96, thick=.004, n=2, col='#a3161f'); return s
@look
def devi():        # the body of the Durga idol (story.py poses it, adds the arms, the crown and the weapons): not a person of the game
    s = Person('female', 31, age=.52, muscle=.5, weight=.56, height=.5, eth=(.8, .05, .15), extra=[('nose/nose-scale-depth-incr', .2)]); saree(s, '#b0101f', '#0d5a34', '#e0a92e', bl='#0d5a34'); base_body(s, skin(FL, FD, '#e8b06a', .02, bindi=('#c4101c', .0062)), [p for p in s.parts]); eyes(s); brows(s, '009', '#1a0e08'); scalp(s, '#14100f', part='#c4101c'); chain(s, .0040, .05, col='#e0a92e'); chain(s, .0052, .16, col='#e0a92e', beads='#c4101c', lift=.011); [bangle(s, S, .90, thick=.0045, n=5, col='#e0a92e', col2='#c4101c') for S in 'LR']; return s

def export(s, lv, name, out):
    """one binary per person: the levels share the 36 joints"""
    meshes = {}
    for i, g in enumerate(lv):
        tl, vi = g['tl'], g['vi']; key = np.concatenate([vi[tl.ravel()][:, None], np.round(g['no'][tl.ravel()] * 50).astype(int), np.round(g['U']['atlas'][tl.ravel()] * 4096).astype(int)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); l = tl.ravel()[first]; W = g['W'][vi[l]]; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); q = np.round(w * 255); q[:, 0] += 255 - q.sum(1)
        meshes[f'l{i}'] = dict(pos=g['co'][vi[l]], nrm=g['no'][l], uv=g['U']['atlas'][l], idx=inv.ravel(), bi=o.astype(np.uint8), bw=q.astype(np.uint8))
    np.savez(f'{out}/{name}.npz', rest=s.rest, H=s.H, low=min(p['v'][:, 1].min() for p in s.parts), tips=np.array([s.tips[k] for k in ('head', 'fingL', 'fingR', 'toeL', 'toeR')]), n=len(lv), **{f'{a}_{k}': v for a, m in meshes.items() for k, v in m.items()}); return {k: (len(m['pos']), len(m['idx']) // 3) for k, m in meshes.items()}

def preview(s, name, out, png, views=((18, 3.6, .92, 34), (160, 3.6, .92, 34), (22, .95, None, 30)), w=400, h=660, spp=14):
    """the finished low-poly person with its baked pictures, in evening sun"""
    import common as C
    sc = bpy.context.scene; C.cycles(sc, spp, w, h, denoise=True); sc.view_settings.view_transform = 'AgX'; [setattr(o, 'hide_render', o != s.ob) for o in sc.objects]; m = bpy.data.materials.new('pv'); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .7
    def tx(k, d): t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{out}/{name}_{k}.png', check_existing=False); t.image.colorspace_settings.name = 'Non-Color' if d else 'sRGB'; u = N.new('ShaderNodeUVMap'); u.uv_map = 'atlas'; K.new(u.outputs[0], t.inputs[0]); return t
    c, n, g = tx('c', 0), tx('n', 1), tx('m', 1); K.new(c.outputs[0], b.inputs['Base Color']); mt = N.new('ShaderNodeMath'); mt.operation = 'GREATER_THAN'; mt.inputs[1].default_value = .42; K.new(c.outputs[1], mt.inputs[0]); K.new(mt.outputs[0], b.inputs['Alpha']); nm = N.new('ShaderNodeNormalMap'); nm.uv_map = 'atlas'; K.new(n.outputs[0], nm.inputs['Color']); K.new(nm.outputs[0], b.inputs['Normal']); sp = N.new('ShaderNodeSeparateColor'); K.new(g.outputs[0], sp.inputs[0]); K.new(sp.outputs[1], b.inputs['Roughness'])
    s.ob.data.materials.clear(); s.ob.data.materials.append(m); wd = sc.world; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.5, .62, .8, 1); bg.inputs[1].default_value = .75
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.4; l.angle = .03; l.color = (1, .88, .7); lo = bpy.data.objects.new('s', l); lo.rotation_euler = (math.radians(52), 0, math.radians(38)); sc.collection.objects.link(lo); cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; ims = []
    for az, d, ty, fov in views:
        cam.angle = math.radians(fov); t = Vector((0, 0, ty if ty else s.eye[1] - .03)); a = math.radians(az); co.location = t + Vector((math.sin(a), -math.cos(a), .06)) * d; co.rotation_euler = (t - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = png + '_t.png'; bpy.ops.render.render(write_still=True); ims.append(Image.open(png + '_t.png').convert('RGB'))
    im = Image.new('RGB', (sum(i.width for i in ims), h)); x = 0
    for i in ims: im.paste(i, (x, 0)); x += i.width
    im.save(png); os.remove(png + '_t.png')

if __name__ == '__main__':
    import common, time; out, name = sys.argv[1:3]; os.makedirs(out, exist_ok=True); t = time.time(); common.reset(); s = P[name](); print('built', round(time.time() - t, 1)); lv = assemble(s, name, out, int(os.environ.get('SIZE', 2048 if name == 'heros' else 1024))); print('baked', round(time.time() - t, 1)); print(name, export(s, lv, name, out), 'H', round(s.H, 3))
    if len(sys.argv) > 3: preview(s, name, out, sys.argv[3]); print('seen', round(time.time() - t, 1))
