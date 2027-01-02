"""The people of Yavatmal, step 2: skin, hair, cloth prints and the parts of an outfit (used by people.py)."""
from person import *

# ---------------------------------------------------------------- paints: q -> colour (linear), roughness, tint mask, alpha, bump height
def L(c): return c[:, :3] @ np.array([.2126, .7152, .0722])
def skin(light, dark, tone, k=.35, beard=0, bcol='#120d0a', rough=.52, bindi=None, sindoor=False, grey=0, tilak=None, buzz=None, wrinkle=0):
    A, D, tone = 'skins/textures/' + light, 'skins/textures/' + dark, hexlin(tone)
    def f(q):
        s, P, N = q['s'], q['P'], q['N']; a, d = lin(sample(picture(A), q['uv'])[:, :3]), lin(sample(picture(D), q['uv'])[:, :3]); E, M = s.eye, s.mouth; fs = E[1] - M[1]
        face = (P[:, 1] > M[1] - .02) & (P[:, 1] < E[1] + .03) & (P[:, 2] > E[2] - .02); face = face if face.any() else np.ones(len(P), bool); ma, md = np.median(a[face], 0), np.median(d[face], 0)
        r = np.exp((1 - k) * np.log(np.maximum(a, .004) / ma) + k * np.log(np.maximum(d, .002) / md)); c = tone * np.clip(r, .02, 2.2)
        c *= (.93 + .14 * fbm(P, 60, 3))[:, None]; ro = np.full(len(P), rough) + .1 * (noise(P, 900) - .5); h = np.zeros(len(P))
        x, y = np.abs(P[:, 0]), P[:, 1] - M[1]; front = P[:, 2] > s.J['neck03'][0][2]
        if beard:
            top = np.interp(x, [0, .012, .03, .045, .058, .068, .08], [fs * .42, fs * .40, fs * .10, -.004, fs * .18, fs * .75, fs * 1.0]); low = -fs * .78 + np.clip(E[2] - .035 - P[:, 2], 0, .1) * .42; lips = ((x / .027) ** 2 + ((y) / .0105) ** 2) < 1
            m = sm(0, .010, top - y) * sm(-.004, .016, y - low) * front * ~lips * (P[:, 2] > E[2] - .095); st = .72 + .28 * sm(.3, .65, noise(P * [1, .3, 1], 2300)); m = np.clip(m * beard * st, 0, 1)[:, None]; bc = hexlin(bcol) * (1 - grey) + np.array([.42, .41, .4]) * grey; c = c * (1 - m) + bc * (.6 + .8 * noise(P, 1200, 3))[:, None] * m; ro += m[:, 0] * .2; h += m[:, 0] * .0006 * noise(P * [1, .4, 1], 1300, 5)
        if buzz:      # cropped hair painted on the scalp, where the source skin has its own
            m = sm(.55, .25, L(d) / max(np.median(L(d[face])), 1e-4)) * (P[:, 1] > M[1] + fs * .4); m = m[:, None] * (.8 + .2 * sm(.3, .6, noise(P, 1900, 8)))[:, None]; c = c * (1 - m) + hexlin(buzz) * (.7 + .6 * noise(P, 1400, 2))[:, None] * m
        lip = np.clip(1.25 - ((x / .027) ** 2 + (y / .0115) ** 2), 0, 1)[:, None] * front[:, None]; g = (L(c) / L(tone[None])[0])[:, None]; c = c * (1 - lip * .8) + tone * [.86, .60, .60] * np.clip(g, .3, 1.5) * lip * .8
        if bindi: r_ = np.hypot(P[:, 0], P[:, 1] - E[1] - fs * .34); m = ((r_ < bindi[1]) & (P[:, 2] > E[2]))[:, None]; c = np.where(m, hexlin(bindi[0]), c)
        if tilak: m = ((x < .0035) & (P[:, 1] > E[1] + fs * .22) & (P[:, 1] < E[1] + fs * .72) & (P[:, 2] > E[2]))[:, None]; c = np.where(m, hexlin(tilak), c)
        if HD:      # what a skin looks like from half a metre: pores, fine creases, lines of the forehead and round the eyes, oil on nose and brow, blood near the surface of nose, cheeks and ears
            fc = sm(M[1] - .09, M[1] - .05, P[:, 1]) * sm(s.J['neck03'][0][2] - .02, s.J['neck03'][0][2] + .03, P[:, 2]); nose = np.exp(-((x / .017) ** 2 + ((P[:, 1] - M[1] - fs * .48) / .02) ** 2)) * front; cheek = np.exp(-(((x - .036) / .018) ** 2 + ((P[:, 1] - M[1] - fs * .52) / .018) ** 2)) * front; brow = np.exp(-((x / .04) ** 2 + ((P[:, 1] - E[1] - .035) / .018) ** 2)) * front
            pits = sm(.60, .86, noise(P, 1250, 11)) + .6 * sm(.62, .88, noise(P, 2100, 12)); h -= pits * (.00002 + .00011 * fc * (1 - .5 * lip[:, 0]) * (1 + .8 * nose + .5 * cheek)); net = np.abs(noise(P * [1, 1.5, 1], 420, 13) - .5) * 2; h += (1 - np.clip(net * 4, 0, 1)) * -.00006 * (1 - .4 * fc)
            warp = (fbm(P, 45, 2, 14) - .5) * .010; fy = P[:, 1] - E[1] - .024 + warp
            for k_, a_ in ((.0, .6), (.011, 1.), (.021, .8)): h -= np.exp(-((fy - k_) / .0011) ** 2) * .00030 * a_ * sm(.045, .02, x) * front * sm(.25, .6, noise(P, 70, 15 + int(k_ * 1000)))
            crow = sm(.040, .050, x) * sm(.066, .056, x) * sm(.020, .008, np.abs(P[:, 1] - E[1])) * front; h -= crow * .00022 * sm(.55, .9, np.cos((P[:, 1] - E[1] + warp * .6) / .0042 * math.pi) * .5 + .5)
            h -= lip[:, 0] * .00022 * sm(.5, .9, noise(P * [1, .12, .5], 1500, 16)); blood = np.clip(nose * .8 + cheek * .55 + sm(.066, .074, x) * sm(.045, .02, np.abs(P[:, 1] - E[1] + .01)) * .8, 0, 1)[:, None]; c = c * (1 + blood * np.array([.16, -.06, -.09])); eye = np.exp(-(((x - .032) / .017) ** 2 + ((P[:, 1] - E[1] + .013) / .008) ** 2)) * front; c *= 1 - .16 * eye[:, None]; c *= (1 - .10 * pits * fc)[:, None]; c *= (.94 + .12 * fbm(P, 240, 3, 17))[:, None]
            ro = np.clip(ro - .12 * nose - .09 * brow - .05 * cheek - .10 * lip[:, 0] + .10 * pits * fc + .03, .28, .9)
        return c, ro, None, None, h
    return f
def threads(q, U, k=1.0):
    """the cloth up close (HD): the two thread directions, a slub here and there, and the small folds that a worn garment keeps"""
    P = q['P']; d = .0013; a = np.sin(U[:, 0] / d * math.tau); b = np.sin(U[:, 1] / d * math.tau); w = np.maximum(a * sm(-.2, .2, a * b), b * sm(.2, -.2, a * b)); slub = noise(np.stack([U[:, 0] * 90, U[:, 1] * 1400, U[:, 0] * 0], 1), 1, 21)
    f1 = 1 - np.abs(2 * fbm(P * [1, .55, 1], 11, 3, 22) - 1); f2 = 1 - np.abs(2 * fbm(P * [.7, 1.2, 1], 24, 2, 23) - 1); return (w * .00009 + sm(.72, .95, slub) * .00010) * k + (sm(.72, 1, f1) * .0032 + sm(.75, 1, f2) * .0011) * sm(.25, .6, noise(P, 5, 24))
def hair(path, col='#0d0a08', rough=.42, cut=None, sheen=1.0, floor=.35):
    def f(q):
        t = sample(picture(path), q['uv']); l = lin(L(t)); mk = t[:, 3] > .5; l = l / max(np.median(l[mk]) if mk.any() else l.mean(), 1e-3); al = t[:, 3].copy()
        if cut: al *= cut(q)
        return hexlin(col) * (floor + (1 - floor) * np.clip(l, 0, 4) ** sheen)[:, None], np.full(len(l), rough), None, al
    return f
def picture_paint(path, gain=1, tone=None, rough=.8, tint=0, sat=1, alpha=False, ao=None, extra=None, blend=1):
    """a source picture, recoloured: tone = the colour that its median takes"""
    def f(q):
        t = sample(picture(path), q['uv']); c = lin(t[:, :3])
        if sat != 1: g = L(c)[:, None]; c = g + (c - g) * sat
        if tone: g = L(c); g = g / max(np.median(g), 1e-4); c = hexlin(tone) * (np.clip(g, 0, 4) ** blend)[:, None]
        c = c * gain; r = np.full(len(c), rough); ti = np.full(len(c), float(tint)); q['c'], q['r'], q['t'], q['h'] = c, r, ti, None
        if extra: extra(q)
        if HD and rough > .7: g = threads(q, q['uv'] * q['mpu'], .8); q['h'] = g if q['h'] is None else q['h'] + g
        return q['c'], q['r'], q['t'], t[:, 3] if alpha else None, q['h']
    return f
def cloth(col, pattern=None, rough=.85, tint=1, weave=900, extra=None, dirt=.06, ao=None):
    """plain or printed fabric. pattern(U, q) -> colour and optional tint mask; U = metres on the cloth"""
    base = hexlin(col) if isinstance(col, str) else np.asarray(col)
    def f(q):
        P = q['P']; n = len(P); U = q['fab'] if q.get('fabpat') or not q.get('srcm') else q['uv'] * q['mpu']; c = np.tile(base, (n, 1)).astype(float); t = np.full(n, float(tint))
        if pattern:
            r = pattern(U, q); c, t2 = r if isinstance(r, tuple) else (r, None); t = t if t2 is None else t2 * tint
        w = .92 + .16 * noise(np.stack([U[:, 0], U[:, 1] * .25, U[:, 0] * 0], 1), weave) * noise(np.stack([U[:, 0] * .25, U[:, 1], U[:, 0] * 0 + 9], 1), weave) * 2; c = c * w[:, None] * (1 - dirt * fbm(P, 9, 3) * 2)[:, None]
        if ao: c = c * lin(np.clip(sample(picture(ao), q['uv'])[:, :1], 0, 1)) ** .35
        q['c'], q['r'], q['t'], q['h'] = c, np.full(n, rough), t, None
        if extra: extra(q)
        if HD: g = threads(q, U); q['h'] = g if q['h'] is None else q['h'] + g
        return q['c'], q['r'], q['t'], q.get('a'), q['h']
    return f
def srcm(f):      # the same paint, laid out on the garment's own panels instead of the fabric coordinates
    def g(q): q['srcm'] = 1; return f(q)
    return g
def stripes(ground, *cols, w=.012, gap=.03, axis=0):
    G, C_ = hexlin(ground), [hexlin(c) for c in cols]
    def p(U, q):
        c = np.tile(G, (len(U), 1)); per = gap * len(C_); u = U[:, axis] % per
        for i, k in enumerate(C_): c[np.abs(u - gap * (i + .5)) < w / 2] = k
        return c
    return p
def checks(ground, a, b, s=.03, w=.35):
    G, A, B = hexlin(ground), hexlin(a), hexlin(b)
    def p(U, q):
        x = (U[:, 0] / s) % 1 < w; y = (U[:, 1] / s) % 1 < w; c = np.tile(G, (len(U), 1)); m = x.astype(float)[:, None]; c = c * (1 - m * .55) + A * m * .55; m = y.astype(float)[:, None]; c = c * (1 - m * .55) + B * m * .55; f = np.abs((U[:, 0] / s + .32) % 1) < .06; g = np.abs((U[:, 1] / s + .32) % 1) < .06; c[f | g] = c[f | g] * .6 + G * .4; return c
    return p
def flowers(ground, petal, heart, leaf, s=.075):
    G, A, B, F = hexlin(ground), hexlin(petal), hexlin(heart), hexlin(leaf)
    def p(U, q):
        c = np.tile(G, (len(U), 1)); r_ = np.random.default_rng(5); J = r_.random((64, 64, 5))
        for layer, sc in ((0, 1), (1, .62)):
            V = U / (s * sc) + layer * 7.3; i0 = np.floor(V).astype(int)
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    i = i0 + [dx, dy]; j = J[(i[:, 0] + layer * 31) % 64, i[:, 1] % 64]; d = V - i - .2 - j[:, :2] * .6; r = np.hypot(d[:, 0], d[:, 1]); a = np.arctan2(d[:, 1], d[:, 0]) + j[:, 2] * 6.28; R = .28 + .14 * j[:, 3]
                    if layer: m = (np.abs(d[:, 0] * np.cos(j[:, 2] * 6) + d[:, 1] * np.sin(j[:, 2] * 6)) < .07 * (1 - (r / .4) ** 2)) & (r < .4); c[m] = F * (.8 + .4 * j[m, 3:4]); continue
                    pet = R * (.62 + .38 * np.abs(np.cos(a * 2.5))); m = r < pet; c[m] = A * (.72 + .5 * (r[m] / pet[m]))[:, None]; m = r < R * .24; c[m] = B
        return c
    return p
def camo(cols, s=9):
    C_ = [hexlin(c) for c in cols]
    def p(U, q):
        P = q['P'] * [1, .62, 1]; c = np.tile(C_[0], (len(P), 1))
        for i, k in enumerate(C_[1:]): c[fbm(P, s * (1 + .25 * i), 3, 11 * i + 3) > .53 + .02 * i] = k
        return c
    return p
def buttons(x0=0, step=.095, top=None, col='#e9e2d0', r=.0052, n=7, placket=.016):
    C_ = hexlin(col)
    def e(q):
        P, N, s = q['P'], q['N'], q['s']; y0 = top if top is not None else s.neckb[1] - .055; fr = N[:, 2] > .25; h = np.zeros(len(P)) if q['h'] is None else q['h']
        m = fr & (np.abs(np.abs(P[:, 0] - x0) - placket) < .0012); q['c'][m] *= .72
        for i in range(n): d = np.hypot(P[:, 0] - x0, P[:, 1] - (y0 - i * step)); m = fr & (d < r); q['c'][m] = C_; q['r'][m] = .35; q['t'][m] = 0; h = np.where(m, .0016, h); m = fr & (d >= r) & (d < r * 1.35); q['c'][m] *= .5
        q['h'] = h
    return e

# ---------------------------------------------------------------- geometry helpers
def borders(f):
    from collections import Counter
    c = Counter(); d = {}
    for q in f:
        for a, b in zip(q, q[1:] + q[:1]): c[(min(a, b), max(a, b))] += 1; d[(min(a, b), max(a, b))] = (a, b)
    return [d[e] for e, n in c.items() if n == 1]
def loops_of(edges):
    nx = {a: b for a, b in edges}; out = []
    while nx:
        a, b = next(iter(nx.items())); l = [a]
        while l[-1] in nx: l.append(nx.pop(l[-1]))
        out.append(l[:-1] if l[0] == l[-1] else l)
    return out
def normals(v, f):
    n = np.zeros_like(v)
    for q in f:
        for k in range(1, len(q) - 1): c = np.cross(v[q[k]] - v[q[0]], v[q[k + 1]] - v[q[0]]); n[q] += c
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def hem(p, depth=.02, thick=.004):
    """turns the open edges of a part inwards, so that sleeves and hems have a thickness"""
    v, f = p['v'], p['f']; n = normals(v, f); E = borders(f); 
    if not E: return p
    c = {}; ring = {i for e in E for i in e}; nb = {i: [] for i in ring}
    for q in f:
        for i in q:
            if i in ring: nb[i] += [j for j in q if j not in ring]
    nv, nf, nuv, nfu = [], [], [], []; N = len(v)
    for i in ring:
        d = np.mean(v[nb[i]], 0) - v[i] if nb[i] else np.zeros(3); l = np.linalg.norm(d); d = d / l if l > 1e-6 else d; c[i] = N + len(nv); nv += [v[i] - n[i] * thick, v[i] - n[i] * thick * 1.4 + d * depth]
    uvi = {}
    if p['uv'] is not None:
        for q, u in zip(p['f0'], p['fuv']):
            for a, b in zip(q, u): uvi[a] = int(b)
    for a, b in E:
        for A, B, C_, D_ in ((b, a, c[a], c[b]), (c[b], c[a], c[a] + 1, c[b] + 1)):
            nf.append([A, B, C_, D_])
            if p['uv'] is not None: nfu.append([uvi[b], uvi[a], uvi[a], uvi[b]])
    p['v'] = np.concatenate([v, np.array(nv)]); p['f'] = f + nf; p['f0'] = p['f0'] + nf
    if p['uv'] is not None:
        # the turned-in strip needs its own little island: shift its copies a hair so that it has an area
        k = len(p['uv']); uv = list(p['uv']); 
        for q in nfu:
            a, b = np.array(uv[q[0]]), np.array(uv[q[1]]); d = b - a; o = np.array([-d[1], d[0]]); o = o / max(np.linalg.norm(o), 1e-9) * .004; uv += [a, b, b + o, a + o]; q[:] = [len(uv) - 4, len(uv) - 3, len(uv) - 2, len(uv) - 1]
        p['uv'] = np.array(uv); p['fuv'] = [list(map(int, q)) for q in p['fuv']] + nfu
    if p['fab'] is not None: p['fab'] = np.concatenate([p['fab'], np.repeat(p['fab'][list(ring)], 2, 0)])
    if p['W'] is not None: p['W'] = np.concatenate([p['W'], np.repeat(p['W'][list(ring)], 2, 0)])
    return p
def grid_faces(nu, nv, closed): return [[j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i] for j in range(nv - 1) for i in range(nu if closed else nu - 1)]
def tube(path, r, seg=8, closed=False, flat=1.0):
    """a cord along points; returns v, f"""
    P = np.asarray(path, float); n = len(P); r = np.broadcast_to(r, (n,)); T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    if not closed: T[0], T[-1] = P[1] - P[0], P[-1] - P[-2]
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); up = np.array([.13, .97, .2]); v = []
    for i in range(n): a = np.cross(T[i], up); a /= np.linalg.norm(a) + 1e-9; b = np.cross(T[i], a); v += [P[i] + (a * math.cos(t) + b * math.sin(t) * flat) * r[i] for t in np.arange(seg) / seg * math.tau]
    f = [[i * seg + k, i * seg + (k + 1) % seg, ((i + 1) % n) * seg + (k + 1) % seg, ((i + 1) % n) * seg + k] for i in range(n if closed else n - 1) for k in range(seg)]
    if not closed: f += [list(range(seg))[::-1], [(n - 1) * seg + k for k in range(seg)]]
    return np.array(v), f
def merge(*ms):
    v, f, o = [], [], 0
    for a, b in ms: v.append(a); f += [[i + o for i in q] for q in b]; o += len(a)
    return np.concatenate(v), f
def along_arm(s, v, S='L'):
    a, b = s.J[f'upperarm01.{S}'][0], s.J[f'lowerarm01.{S}'][0]; d = b - a; l = np.linalg.norm(d); return (v - a) @ (d / l) / l
def trim(s, p, cut):
    """the open edge of a cut sleeve becomes a clean ring"""
    v = p['v']; W = s.weights(v); arm = W[:, [BI[b + S] for S in 'LR' for b in ('arm0', 'arm1', 'fore0', 'fore1', 'hand')]].sum(1)
    for i in {i for e in borders(p['f']) for i in e}:
        if arm[i] > .5: S = 'L' if v[i, 0] > 0 else 'R'; a, b = s.J[f'upperarm01.{S}'][0], s.J[f'lowerarm01.{S}'][0]; v[i] += (b - a) * (cut - (v[i] - a) @ (b - a) / ((b - a) @ (b - a)))
    return p
def sleeves(s, cut):
    """selector: faces of a shirt up to `cut` of the upper arm (1 = elbow)"""
    def sel(v, f):
        W = s.weights(v); arm = W[:, [BI[b + S] for S in 'LR' for b in ('arm0', 'arm1', 'fore0', 'fore1', 'hand')]].sum(1); t = np.where(v[:, 0] > 0, along_arm(s, v, 'L'), along_arm(s, v, 'R')); out = (arm > .5) & (t > cut); return ~(out[f].any(1))
    return sel

# ---------------------------------------------------------------- cloth: tubes round the body, strips laid over it, and Blender's cloth simulation
from scipy.spatial import ConvexHull
def hull_r(s, y, th, legs=True, band=.025, c=None):
    """distance from the body's axis to its convex outline at a height, for the angles th (0 = front, + = to the left hand)"""
    m = (np.abs(s.v[:, 1] - y) < band) & (s.arm < .3); m[np.setdiff1d(np.arange(len(s.v)), np.unique(s.tri))] = False; Q = s.v[m][:, [0, 2]]; c = np.array([0, Q[:, 1].mean()]) if c is None else c; H = Q[ConvexHull(Q).vertices] - c; r = np.full(len(th), 1e9); d = np.stack([np.sin(th), np.cos(th)], 1)
    for a, b in zip(H, np.roll(H, -1, 0)):
        e = b - a; n = np.array([e[1], -e[0]]); n = n if n @ a > 0 else -n; k = d @ n; r = np.where(k > 1e-9, np.minimum(r, (n @ a) / np.maximum(k, 1e-9)), r)
    return r, c
def wrap(s, y0, y1, ease, nu=96, nv=60, fold=None, down=None):
    """a tube of cloth from height y0 down to y1. ease(t, th) = air between body and cloth, fold(t, th) = extra radius"""
    th = np.arange(nu) / nu * math.tau; v, uv = [], []; pr = None
    for j in range(nv):
        t = j / (nv - 1); y = y0 + (y1 - y0) * t; r, c = hull_r(s, y, th); r = r + ease(t, th); r = r if pr is None else np.maximum(r, pr - .004) if down else r; pr = r; r = r + (fold(t, th) if fold else 0); v.append(np.stack([c[0] + np.sin(th) * r, np.full(nu, y), c[1] + np.cos(th) * r], 1)); arc = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.concatenate([v[-1], v[-1][:1]])[:, [0, 2]], axis=0).T))]); uv.append(np.stack([arc, np.full(nu + 1, y)], 1))
    v = np.concatenate(v); f = [[j * nu + i, (j + 1) * nu + i, (j + 1) * nu + (i + 1) % nu, j * nu + (i + 1) % nu] for j in range(nv - 1) for i in range(nu)]; m = nu + 1; fu = [[j * m + i, (j + 1) * m + i, (j + 1) * m + i + 1, j * m + i + 1] for j in range(nv - 1) for i in range(nu)]; return v, f, np.concatenate(uv), fu
def leg_weights(s, v, y_free=None, calf=.75, side=.1):
    """a skirt follows both legs: each point takes the bones of the leg on its side, the middle takes half of each"""
    W = np.zeros((len(v), len(BONES))); hip, kn = s.J['upperleg01.L'][0][1], s.knee[1]; x = sm(-side, side, v[:, 0]); y = v[:, 1]; p = sm(hip - .10, hip + .06, y); c = (1 - sm(kn - .12, kn + .10, y)) * calf
    for S, k in (('L', x), ('R', 1 - x)): q = (1 - p) * k; W[:, BI['calf' + S]] = q * c; W[:, BI['thigh1' + S]] = q * (1 - c) * .8; W[:, BI['thigh0' + S]] = q * (1 - c) * .2
    up = y > hip + .02; W[:, BI['pelvis']] = p
    if up.any(): B_ = s.weights(v[up]); k = sm(hip + .02, hip + .14, y[up])[:, None]; W[up] = W[up] * (1 - k) + B_ * k
    return W / W.sum(1, keepdims=True)
def simulate(s, v, f, pin, frames=45, solids=(), shrink=0, gap=.004, bend=.3, stiff=12, mass=.25, quality=7, selfc=False, air=1.5, press=0, uv=None, grav=1.0):
    """Blender cloth: pin = 0..1 per vertex. Returns the settled vertices"""
    sc = bpy.context.scene; cols = []
    bodyv = [(s.v, s.tri.tolist())] + [(p['v'], p['f']) for p in solids]
    for cv, cf in bodyv: o = mesh_ob('solid', cv, cf); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = gap; o.collision.thickness_inner = .08; o.collision.cloth_friction = 12; cols.append(o)
    o = mesh_ob('cloth', v, f); g = o.vertex_groups.new(name='pin')
    for i in np.nonzero(pin > .001)[0]: g.add([int(i)], float(min(pin[i], 1)), 'REPLACE')
    m = o.modifiers.new('cl', 'CLOTH'); c = m.settings; c.quality = quality; c.mass = mass; c.air_damping = air; c.tension_stiffness = c.compression_stiffness = stiff; c.shear_stiffness = stiff * .4; c.bending_stiffness = bend; c.vertex_group_mass = 'pin'; c.shrink_min = shrink; m.collision_settings.distance_min = gap; m.collision_settings.collision_quality = 3; m.collision_settings.use_self_collision = selfc; m.collision_settings.self_distance_min = .004; c.effector_weights.gravity = grav
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for k in range(1, frames + 1): sc.frame_set(k)
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).data; r = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', r); r = from_b(r.reshape(-1, 3)); [bpy.data.objects.remove(x) for x in cols + [o]]; sc.frame_set(1); return r
def smooth(v, f, n=1, k=.5, keep=None):
    a = np.array([(x, y) for q in f for x, y in zip(q, q[1:] + q[:1])]); a = np.concatenate([a, a[:, ::-1]]); c = np.bincount(a[:, 0], minlength=len(v))[:, None]; v = v.copy()
    for _ in range(n):
        m = np.zeros_like(v); np.add.at(m, a[:, 0], v[a[:, 1]]); m /= np.maximum(c, 1); d = (m - v) * k; v += d if keep is None else d * (1 - keep)[:, None]
    return v
def subdivide(v, f, uv, fuv, n=1):
    """each quad into four; the source layout follows"""
    for _ in range(n):
        ed, nv, nu = {}, list(v), list(uv); ue = {}; F, G = [], []
        def mid(d, a, b, L_):
            k = (min(a, b), max(a, b))
            if k not in d: d[k] = len(L_); L_.append((np.asarray(L_[a]) + np.asarray(L_[b])) / 2)
            return d[k]
        for q, r in zip(f, fuv):
            q, r = list(q), list(r); m = len(q); r = r[:m]; ce = len(nv); nv.append(np.mean([nv[i] for i in q], 0)); cu = len(nu); nu.append(np.mean([nu[i] for i in r], 0)); e = [mid(ed, q[i], q[(i + 1) % m], nv) for i in range(m)]; h = [mid(ue, r[i], r[(i + 1) % m], nu) for i in range(m)]
            for i in range(m): F.append([q[i], e[i], ce, e[i - 1]]); G.append([r[i], h[i], cu, h[i - 1]])
        v, f, uv, fuv = np.array(nv), F, np.array(nu), G
    return v, f, uv, fuv
def push_out(s, v, gap, solids=(), only=None):
    """keeps cloth points at least `gap` outside the body and the clothes below"""
    T = [s.bvh] + [BVHTree.FromPolygons(p['v'].tolist(), p['f']) for p in solids]; v = v.copy()
    for i in (range(len(v)) if only is None else np.nonzero(only)[0]):
        for t in T:
            c, n, k, d = t.find_nearest(Vector(v[i]), .2)
            if c is None: continue
            e = (Vector(v[i]) - c); sd = e.dot(n)
            if sd < gap and d < .12: v[i] = np.array(c) + np.array(n) * gap
    return v
def curve(P_, n):
    P_ = np.asarray(P_, float); Q = np.concatenate([[2 * P_[0] - P_[1]], P_, [2 * P_[-1] - P_[-2]]]); o = []
    for t in np.linspace(0, len(P_) - 1 - 1e-6, n): i = int(t); u = t - i; a, b, c, d = Q[i:i + 4]; o.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(o)
def strip(s, A, B, nu, nv, gap=.012, solids=(), folds=0, amp=.006, it=3):
    """cloth between two edge curves (points on the body), lifted off it. returns v, f, uv"""
    top = s.shoulder[1] - .05; ys = np.arange(s.crotch - .12, top + .031, .012); ta = np.linspace(-math.pi, math.pi, 97); c0 = np.array([0, hull_r(s, s.waist, ta[:1])[1][1]]); R = np.stack([hull_r(s, y, ta, c=c0)[0] for y in ys])
    for j in range(len(ys) - 2, -1, -1): R[j] = np.maximum(R[j], R[j + 1] - .0045)      # cloth hangs from the chest instead of hugging what is below it
    def cyl(P_):
        P_ = np.asarray(P_, float); t = np.unwrap(np.arctan2(P_[:, 0] - c0[0], P_[:, 2] - c0[1])); return np.stack([t, P_[:, 1], np.hypot(P_[:, 0] - c0[0], P_[:, 2] - c0[1])], 1)
    ca, cb = cyl(A), cyl(B); k = np.round((ca[:, 0] - cb[:, 0]).mean() / math.tau); cb[:, 0] += k * math.tau; ca, cb = curve(ca, nv), curve(cb, nv); q = np.stack([ca + (cb - ca) * (i / (nu - 1)) for i in range(nu)], 1).reshape(-1, 3); tw = (q[:, 0] + math.pi) % math.tau - math.pi
    fy = np.clip((q[:, 1] - ys[0]) / .012, 0, len(ys) - 1.001); ft = (tw + math.pi) / math.tau * 96; iy, it_ = fy.astype(int), np.minimum(ft.astype(int), 95); u_, w_ = fy - iy, ft - it_; h = (R[iy, it_] * (1 - w_) + R[iy, it_ + 1] * w_) * (1 - u_) + (R[iy + 1, it_] * (1 - w_) + R[iy + 1, it_ + 1] * w_) * u_; r = np.where(q[:, 1] < top, np.maximum(q[:, 2], h + gap), q[:, 2]); v = np.stack([c0[0] + np.sin(q[:, 0]) * r, q[:, 1], c0[1] + np.cos(q[:, 0]) * r], 1); f = [[j * nu + i, (j + 1) * nu + i, (j + 1) * nu + i + 1, j * nu + i + 1] for j in range(nv - 1) for i in range(nu - 1)]; a, b = v.reshape(nv, nu, 3)[:, 0], v.reshape(nv, nu, 3)[:, -1]
    keep = np.zeros(len(v)); keep[::nu] = keep[nu - 1::nu] = .93
    for _ in range(it): v = push_out(s, v, gap, solids); v = smooth(v, f, 3, .5, keep)
    v = push_out(s, v, gap, solids); m = np.linalg.norm(np.diff((a + b) / 2, axis=0), axis=1); lv = np.concatenate([[0], np.cumsum(m)]); w = np.linalg.norm(b - a, axis=1).max(); uv = np.array([[i / (nu - 1) * w, lv[j]] for j in range(nv) for i in range(nu)])
    if folds: n = normals(v, f); u = np.tile(np.arange(nu) / (nu - 1), nv); v = v + n * (np.sin(u * folds * math.tau) * amp + amp)[:, None]
    return v, f, uv
