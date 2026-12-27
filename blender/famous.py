"""What Yavatmal is known for, on its true ground: the Free Methodist English School in Civil Lines and Azad Maidan, where the chiwda of the old woman was first sold in the
nineteen-thirties. Plots, outlines and heights follow the map (OpenStreetMap), the satellite data and the measured outlines; fronts, colours and rooms are drawn freely, nobody's
photograph is copied. Read by blender/landmarks.py. Local axes of a place: right along its front, up, out."""
import math
SA, SO = -.119, (241, 196)      # the school: x to the west, z to the north, the middle of the yard
ZA, ZO = -.157, (-565, -570.5)      # Azad Maidan: the middle of the ground
AK, AKO = -.157, (-638.5, -589)      # the wrestling pit beside it
WK, WKO = -.157, (-637, -555)      # the yard of the clay modeller, on Azad Maidan Road
FL = 3.6; TOP = 2 * FL + .95; VD = 2.4      # storey, top of the parapet, depth of the galleries
BODY = {
  'sc_s': (SA, -27.6, 6.2, -28.6, -22.2, TOP), 'sc_n': (SA, -30.6, -.6, 7.3, 14.2, TOP), 'sc_e': (SA, -30.6, -22.7, -22.2, 7.3, TOP), 'sc_hall': (SA, -34.8, 11.2, 25.4, 35.2, 4.6), 'sc_lab': (SA, 15.3, 41.9, 27.2, 37.4, 4.4), 'sc_w': (SA, 31.6, 38.5, 5, 22, 3.5), 'sc_off': (SA, 31.6, 38.5, -22, -9, 3.5),
  'az_back': (ZA, -1, 27, -44.4, -42.6, 6.4),
}
ORG = {k: SO if k.startswith('sc') else ZO for k in BODY}
def lists(rect):
    """ground kept free, trees that go, outlines that these places take the place of"""
    keep = [rect(SA, -22, 46, -31, 27, SO), rect(SA, -36, 44, 14, 26, SO), rect(SA, 40, 46, -31, 40, SO), rect(ZA, -40, 40, -34.5, 43, ZO), rect(ZA, -3, 29, -45, -30, ZO), rect(AK, -7.5, 7.5, -7, 7, AKO), rect(WK, -8.5, 8.5, -5, 9, WKO), rect(0, -7.5, 7.5, -5.5, 6, (234, -508.2))]
    notree = [rect(SA, -33, 15, -31, 27, SO), rect(SA, 19, 46, -31, 40, SO), rect(SA, 14, 20, -31, 1, SO), rect(SA, 14, 20, 7, 40, SO), rect(ZA, -30, 30, -45, 39, ZO), rect(AK, -9, 9, -9, 9, AKO), rect(WK, -10, 10, -6, 12, WKO), rect(0, -10, 10, -8, 8, (234, -508.2))]
    return keep, notree, [rect(SA, 29, 42, -26, 23, SO), rect(SA, -21, -14, -16, -2, SO)]

MAT = {'sw': ('#ecd9a4', 0, .82, 0, 0), 'maroon': ('#7c2e29', 0, .74, 0, 0), 'mgloss': ('#6b2420', 16, .5, 0, 0), 'dgreen': ('#1e4a39', 16, .5, 0, 0), 'bboard': ('#16342a', 16, .62, 0, 0), 'wood': ('#6d4527', 16, .55, 0, 0), 'gdark': ('#10151a', 16, .12, .2, 0), 'floor': ('#c9b79c', 14, .6, 0, 0), 'iron': ('#26343a', 16, .5, .45, 0), 'inw': ('#d9d6c8', 16, .8, 0, 0), 'dado': ('#4b8fb2', 16, .55, 0, 0), 'earth': ('#bba694', 10, .95, 0, 0),
  'redsoil': ('#b0634a', 10, .95, 0, 0), 'tile': ('#ffffff', 13, .85, 0, 0), 'stone': ('#8f877c', 7, .9, 0, 0), 'redtin': ('#a8402c', 12, .55, .25, 0), 'bamboo': ('#b08a4c', 16, .7, 0, 0), 'gtin': ('#aab4b6', 12, .5, .4, 0), 'tapb': ('#3f8fb8', 14, .4, 0, 0), 'pole': ('#f2f2ee', 16, .3, .2, 0), 'brass': ('#c89a3c', 16, .3, .9, 0), 'chalk': ('#e8efe6', 16, .8, 0, 0), 'glowb': ('#ffd9a0', 16, .4, 0, 80)}
S_ = {'F': 1, 'B': -1, 'R': 1, 'L': -1}; OPP = {'F': 'B', 'B': 'F', 'L': 'R', 'R': 'L'}

def pierced(s, sd, c, t0, t1, y0, y1, holes, m, d=.24):
    """a wall with openings, holes = [(a, b, low, high)]; its outside lies in the plane c"""
    t = t0
    for a, b, lo, hi in sorted(holes):
        if a > t + .01: s.on(sd, c, t, a, y0, y1, -d, 0, m, skip='D')
        if lo > y0 + .01: s.on(sd, c, a, b, y0, lo, -d, 0, m, skip='D')
        if hi < y1 - .01: s.on(sd, c, a, b, hi, y1, -d, 0, m, skip='')
        t = b
    if t < t1 - .01: s.on(sd, c, t, t1, y0, y1, -d, 0, m, skip='D')
def window(s, sd, c, a, b, lo, hi, glass='gdark', shutter=True, bars=6, hood=True):
    for u, v, p, q in ((a, b, lo, lo + .06), (a, b, hi - .06, hi), (a, a + .06, lo, hi), (b - .06, b, lo, hi), ((a + b) / 2 - .03, (a + b) / 2 + .03, lo, hi)): s.on(sd, c, u, v, p, q, -.13, -.06, 'mgloss', skip='')
    if glass: s.on(sd, c, a, b, lo, hi, -.2, -.18, glass, skip='TD')
    for k in range(1, bars + 1): x = a + (b - a) * k / (bars + 1); s.on(sd, c, x - .009, x + .009, lo, hi, -.05, -.032, 'iron', skip='TD')
    for y in (lo + (hi - lo) * .33, lo + (hi - lo) * .67): s.on(sd, c, a, b, y - .009, y + .009, -.055, -.03, 'iron', skip='LR')
    s.on(sd, c, a - .08, b + .08, lo - .07, lo, -.05, .09, 'conc', skip='')
    if hood: s.on(sd, c, a - .18, b + .18, hi + .06, hi + .13, 0, .42, 'conc', skip='')
    if shutter:      # wooden leaves folded back against the wall
        for x0, x1 in ((a - .02 - (b - a) * .46, a - .02), (b + .02, b + .02 + (b - a) * .46)):
            s.on(sd, c, x0, x1, lo + .02, hi - .02, .012, .045, 'mgloss', skip='')
            for y in (lo + .12, (lo + hi) / 2 + .04): s.on(sd, c, x0 + .07, x1 - .07, y, y + (hi - lo) / 2 - .18, .045, .056, 'maroon', skip='')
def door(s, sd, c, a, b, hi, y0=0, open_=False):
    for u, v, p, q in ((a, a + .08, y0, hi), (b - .08, b, y0, hi), (a, b, hi - .08, hi)): s.on(sd, c, u, v, p, q, -.2, .02, 'mgloss', skip='')
    if open_:      # the two leaves stand open into the gallery
        for x, e in ((a, -1), (b, 1)): s.on(sd, c, min(x, x + e * .56), max(x, x + e * .56), y0 + .03, hi - .1, .03, .07, 'dgreen', skip='')
        return
    for u, v in ((a + .08, (a + b) / 2 - .006), ((a + b) / 2 + .006, b - .08)):
        s.on(sd, c, u, v, y0 + .02, hi - .08, -.12, -.07, 'dgreen', skip='')
        for p, q in ((y0 + .18, y0 + .9), (y0 + 1.05, hi - .24)): s.on(sd, c, u + .08, v - .08, p, q, -.07, -.055, 'dgreen', skip='')
    s.on(sd, c, (a + b) / 2 - .1, (a + b) / 2 + .1, y0 + .98, y0 + 1.02, -.06, -.02, 'brass', skip='')

def galleries(s, sd, c, t0, t1, n, open_room=None, steps=None, ends=(1, 1)):
    """two floors of classrooms behind galleries: the school of every Indian town. c = outer edge of the gallery, t0..t1 along it"""
    e = S_[sd]; cr = c - VD * e; w = (t1 - t0) / n
    for f in (0, 1):
        y = f * FL + (.16 if f == 0 else .06); H = (f + 1) * FL - .14; holes = []
        for i in range(n):
            a = t0 + i * w; dx = .55 if i % 2 == 0 else w - .55 - 1.25; ws = [a + 2.35, a + 4.55] if i % 2 == 0 else [a + .75, a + 2.95]; ws = [x for x in ws if x + 1.5 < a + w - .15]; open_ = open_room == (f, i)
            holes.append((a + dx, a + dx + 1.25, y, y + 2.2)); door(s, sd, cr, a + dx, a + dx + 1.25, y + 2.2, y, open_)
            for x in ws: holes.append((x, x + 1.5, y + .95, y + 2.3)); window(s, sd, cr, x, x + 1.5, y + .95, y + 2.3, None if open_ else 'gdark', False, 7, False)
        pierced(s, sd, cr, t0, t1, y - .1, H, holes, 'sw'); dado = sorted((a, b) for a, b, lo, hi in holes if lo < y + .2); t = t0
        for a, b in dado + [(t1, t1)]:
            if a - t > .05: s.on(sd, cr, t, a - (.04 if a < t1 else 0), y, y + .82, 0, .018, 'maroon', skip='D'); s.on(sd, cr, t, a - (.04 if a < t1 else 0), y + .82, y + .86, 0, .024, 'white', skip='')
            t = b + .04
        s.on(sd, c, t0, t1, H, H + .2, -VD, .12, 'conc', .015, skip='')      # the slab over it
        s.on(sd, c, t0, t1, H - .36, H, -.30, -.02, 'sw', skip='T'); s.on(sd, c, t0, t1, H - .42, H - .36, -.31, -.01, 'maroon', skip='')
        k = 2 * n
        for i in range(k + 1):
            t = min(t1 - .17, max(t0 + .17, t0 + i * w / 2)); s.on(sd, c, t - .16, t + .16, y - .1, H - .36, -.33, -.01, 'sw', .02); s.on(sd, c, t - .175, t + .175, y - .1, y + .9, -.345, .005, 'maroon', .015)
            if f == 0: x, z = s.side(sd, c - .17 * e, t); s.hard(x - .16, x + .16, z - .16, z + .16, FL)
        for i in range(n): t = t0 + (i + .5) * w; s.on(sd, c, t - .3, t + .3, H - .05, H, -VD / 2 - .06, -VD / 2 + .06, 'glowb', skip='T')      # a tube light over every door
        if f:      # railing: a low wall, iron rods, a round hand rail
            s.on(sd, c, t0, t1, y, y + .30, -.2, -.06, 'sw', .01); s.on(sd, c, t0, t1, y + .30, y + .34, -.23, -.03, 'maroon', skip='')
            for y1 in (.5, .66, .82): s.on(sd, c, t0, t1, y + y1, y + y1 + .022, -.142, -.12, 'iron', skip='LR')
            s.on(sd, c, t0, t1, y + .98, y + 1.04, -.165, -.095, 'mgloss', skip='LR')
            for i in range(int((t1 - t0) / 1.1) + 1): t = t0 + i * 1.1; s.on(sd, c, t - .018, t + .018, y + .34, y + .98, -.15, -.112, 'iron', skip='TD')
            A, B = s.side(sd, c - .13 * e, t0), s.side(sd, c - .13 * e, t1); s.hard(min(A[0], B[0]) - .06, max(A[0], B[0]) + .06, min(A[1], B[1]) - .06, max(A[1], B[1]) + .06, y + 1.0, y)
        A, B = s.side(sd, c, t0), s.side(sd, cr, t1); s.hard(min(A[0], B[0]), max(A[0], B[0]), min(A[1], B[1]), max(A[1], B[1]), H + .2, H)
    y = .16; A, B = s.side(sd, c, t0), s.side(sd, cr, t1); xs, zs = sorted((A[0], B[0])), sorted((A[1], B[1])); s.box(xs[0], xs[1], 0, y, zs[0], zs[1], 'floor', skip='D'); s.hard(xs[0], xs[1], zs[0], zs[1], y); s.on(sd, c, t0, t1, 0, y, 0, .02, 'maroon', skip='D')
    s.quad([(xs[0], FL + .061, zs[0]), (xs[1], FL + .061, zs[0]), (xs[1], FL + .061, zs[1]), (xs[0], FL + .061, zs[1])], (0, 1, 0), 'floor')

def shed(s, x0, x1, z0, z1, h, rise, sd, roof, n, over=.7, porch=0, back=('win_wood', 'blank', 'win_alu', 'blank_pipe')):
    """a long low house with a ridge along its length; doors and windows on the side sd, a porch on posts before them"""
    long_x = sd in 'FB'; e = S_[sd]; c = {'F': z1, 'B': z0, 'R': x1, 'L': x0}[sd]; rng = {'F': (x0, x1), 'B': (-x1, -x0), 'R': (-z1, -z0), 'L': (z0, z1)}; t0, t1 = rng[sd]; w = (t1 - t0) / n; holes = []; y = .16
    for i in range(n):
        a = t0 + i * w; holes.append((a + .4, a + 1.6, y, y + 2.15)); door(s, sd, c, a + .4, a + 1.6, y + 2.15, y)
        x = a + 2.1
        while x + 1.35 < a + w - .2: holes.append((x, x + 1.35, y + .95, y + 2.15)); window(s, sd, c, x, x + 1.35, y + .95, y + 2.15, 'gdark', False, 6, not porch); x += 2.1
    pierced(s, sd, c, t0, t1, 0, h, holes, 'sw'); t = t0
    for a, b in sorted((a, b) for a, b, lo, hi in holes if lo < .5) + [(t1, t1)]:
        if a - t > .05: s.on(sd, c, t, a - .03, 0, .98, 0, .018, 'maroon', skip='D'); s.on(sd, c, t, a - .03, .98, 1.02, 0, .024, 'white', skip='')
        t = b + .03
    for q in 'FBLR':
        if q == sd: continue
        a, b = rng[q]; cq = {'F': z1, 'B': z0, 'R': x1, 'L': x0}[q]; s.wall(q, cq, a, b, 0, [(h, list(back) if (q == OPP[sd]) else ['blank', 'vent'])], '#ecd9a4', 3); s.on(q, cq, a, b, 0, .5, 0, .02, 'maroon', skip='D')
    # the roof: two slopes, their undersides, the gables, the ridge
    o = over; mid = ((z0 + z1) if long_x else (x0 + x1)) / 2; lo_, hi_ = (z0, z1) if long_x else (x0, x1); pr = porch
    P = (lambda a, y, b: (a, y, b)) if long_x else (lambda a, y, b: (b, y, a)); A0, A1 = (x0 - o, x1 + o) if long_x else (z0 - o, z1 + o); half = (hi_ - lo_) / 2; k = rise / half
    for sg in (-1, 1):
        ext = o + (pr if sg == e else 0); b1 = mid + sg * (half + ext); y1 = h - k * ext; N = (0, half / math.hypot(half, rise), sg * rise / math.hypot(half, rise)); N = N if long_x else (N[2], N[1], 0)
        Q = [P(A0, h + rise, mid), P(A1, h + rise, mid), P(A1, y1, b1), P(A0, y1, b1)]; s.quad(Q, N, roof); s.quad([(p[0], p[1] - .06, p[2]) for p in Q], tuple(-v for v in N), 'gtin')
        a, b = sorted((b1, b1 - sg * .04)); (s.box(A0, A1, y1 - .14, y1 + .02, a, b, 'wood', '') if long_x else s.box(a, b, y1 - .14, y1 + .02, A0, A1, 'wood', ''))
        if pr and sg == e:
            m = max(2, round((A1 - A0) / 3.4))
            for i in range(m + 1): a = A0 + .8 + (A1 - A0 - 1.6) * i / m; b = mid + sg * (half + pr - .1); p, q = P(a, 0, b), P(a, h - k * (pr - .1) - .08, b); s.tube(p, q, .055, 'mgloss', 8); s.hard(p[0] - .06, p[0] + .06, p[2] - .06, p[2] + .06, 2.6); s.tube(P(a, h - k * (pr - .1) - .7, b), P(a, h - k * .4 - .1, b - sg * .7), .028, 'mgloss', 6)
            u, v = sorted((mid + sg * half, mid + sg * (half + pr))); X = (x0, x1, u, v) if long_x else (u, v, z0, z1); s.box(X[0], X[1], 0, .16, X[2], X[3], 'floor', skip='D'); s.hard(*X, .16)
    for a in ((x0, x1) if long_x else (z0, z1)): sg = -1 if a in (x0, z0) and a == min((x0, x1) if long_x else (z0, z1)) else 1; s.quad([P(a, h, lo_), P(a, h, hi_), P(a, h + rise, mid)], (sg, 0, 0) if long_x else (0, 0, sg), 'sw')
    (s.box(A0, A1, h + rise - .05, h + rise + .06, mid - .16, mid + .16, 'gtin' if roof != 'tile' else 'terra', '') if long_x else s.box(mid - .16, mid + .16, h + rise - .05, h + rise + .06, A0, A1, 'gtin' if roof != 'tile' else 'terra', '')); s.hard(min(x0, x1) , max(x0, x1), z0, z1, h + rise * .55)

def fence(s, x0, z0, x1, z1, h=1.95, m='sw'):
    """a compound wall with a coping, a painted foot and pillars"""
    L = math.hypot(x1 - x0, z1 - z0); ax = abs(x1 - x0) > abs(z1 - z0); t = .11; a, b = sorted((x0, x1)) if ax else (x0 - t, x0 + t); c, d = (z0 - t, z0 + t) if ax else sorted((z0, z1)); s.box(a, b, 0, h, c, d, m); s.box(a - .02, b + .02, 0, .42, c - .02, d + .02, 'maroon'); s.box(a - .05, b + .05, h, h + .08, c - .05, d + .05, 'conc', ''); s.hard(a, b, c, d, h + .08); n = max(1, round(L / 4.2))
    for i in range(n + 1): u = i / n; x, z = x0 + (x1 - x0) * u, z0 + (z1 - z0) * u; s.box(x - .17, x + .17, 0, h + .16, z - .17, z + .17, m, bev=.015); s.box(x - .22, x + .22, h + .16, h + .24, z - .22, z + .22, 'maroon', '', .015)
def disc(s, x, z, r, y, m, n=28): s.quad([(x + math.sin(k / n * math.tau) * r, y, z + math.cos(k / n * math.tau) * r) for k in range(n)], (0, 1, 0), m)

# ================================================================ the school
def school(Place):
    s = Place(SA, SO, new=1); BK = ['win_wood', 'blank', 'win_alu', 'blank_pipe', 'win_wood', 'vent']
    # the U of classrooms: south, east and north of the yard, two floors behind galleries that run into each other
    galleries(s, 'F', -19.8, -22.7, 6.2, 4); galleries(s, 'B', 4.9, -6, 22.7, 4, open_room=(0, 0)); galleries(s, 'R', -20.3, -4.9, 19.8, 4)
    for y in (.16, FL + .06):      # the inner corners of the galleries
        for z0, z1 in ((-22.2, -19.8), (4.9, 7.3)): s.quad([(-22.7, y + .002, z0), (-20.3, y + .002, z0), (-20.3, y + .002, z1), (-22.7, y + .002, z1)], (0, 1, 0), 'floor')
    for sd, c, a, b in (('B', -28.6, -6.2, 27.6), ('L', -27.6, -28.6, -22.2), ('L', -30.6, -22.2, 14.2), ('F', 14.2, -30.6, 6), ('B', -22.2, 27.6, 30.6)): s.wall(sd, c, a, b, 0, [(FL, BK), (FL, BK[2:] + BK[:2])], '#ecd9a4', 3, int(b) % 5); s.on(sd, c, a, b, 0, .55, 0, .02, 'maroon', skip='D'); s.on(sd, c, a, b, FL - .1, FL + .06, 0, .12, 'conc', skip=''); s.on(sd, c, a, b, 2 * FL - .1, 2 * FL + .95, 0, .03, 'sw', skip='D')
    s.wall('R', 6.2, 19.8, 28.6, 0, [(FL, ['blank', 'blank', 'win_wood']), (FL, ['blank', 'win_wood', 'win_alu'])], '#ecd9a4', 3); s.wall('R', 6, -14.2, -7.3, 0, [(FL, ['blank', 'win_wood']), (FL, ['win_wood', 'blank'])], '#ecd9a4', 3)
    for a, b in ((19.8, 28.6), (-14.2, -7.3)): s.on('R', 6.2 if a > 0 else 6, a, b, 2 * FL - .1, 2 * FL + .95, 0, .03, 'sw', skip='D'); s.on('R', 6.2 if a > 0 else 6, a, b, 0, .55, 0, .02, 'maroon', skip='D')
    H = 2 * FL + .06; P = .89; s.quad([(-27.6, H, -28.6), (6.2, H, -28.6), (6.2, H, -19.8), (-27.6, H, -19.8)], (0, 1, 0), 'roof'); s.quad([(-30.6, H, -22.2), (-20.3, H, -22.2), (-20.3, H, 7.3), (-30.6, H, 7.3)], (0, 1, 0), 'roof'); s.quad([(-30.6, H, 4.9), (6, H, 4.9), (6, H, 14.2), (-30.6, H, 14.2)], (0, 1, 0), 'roof')
    for a in ((-20.3, 6.2, -19.98, -19.8), (-20.3, 6, 4.9, 5.08), (-20.48, -20.3, -19.8, 4.9), (6.02, 6.2, -28.6, -19.8), (5.82, 6, 4.9, 14.2), (-27.6, 6.2, -28.6, -28.42), (-30.6, 6, 14.02, 14.2), (-30.6, -30.42, -22.2, 14.2)): s.box(a[0], a[1], H, H + P, a[2], a[3], 'sw'); s.box(a[0] - .05, a[1] + .05, H + P, H + P + .08, a[2] - .05, a[3] + .05, 'maroon', ''); s.hard(*a, H + P + .08, H)
    s.hard(6.2, 6.2 + .01, -22.2, -19.8, .2); s.tank(-26, H, -26, 'black'); s.tank(-24.4, H, -26, 'black'); s.tank(-27, H, 11, 'white'); s.tank(2, H, 12, 'black')
    # the gable over the middle of the east wing carries the name of the school (its board comes with the story pack)
    s.box(-20.75, -20.35, H, H + 2.5, -13.6, -1.2, 'sw', bev=.02); s.box(-20.8, -20.28, H + 2.5, H + 2.66, -13.8, -1, 'maroon', '', .02); s.hard(-20.8, -20.28, -13.8, -1, H + 2.66, H)
    for z in (-13.35, -1.45): s.box(-20.34, -20.22, FL, H + 2.5, z - .2, z + .2, 'maroon', bev=.015)
    # stairs up the end of the south wing, to the upper gallery
    n, y1 = 21, FL + .06
    for i in range(n): z = -28.4 + 6.2 * i / n; y = y1 * (i + 1) / n; s.box(6.24, 7.9, max(0, y - .5), y, z, z + 6.2 / n + .02, 'floor', skip='D'); s.hard(6.24, 7.9, z, z + 6.2 / n + .02, y)
    s.box(6.2, 7.9, y1 - .16, y1, -22.2, -19.8, 'floor', skip=''); s.hard(6.2, 7.9, -22.2, -19.8, y1, y1 - .16)
    for i in range(n):      # its side wall and rail climb with it
        z = -28.4 + 6.2 * i / n; y = y1 * (i + 1) / n; s.box(7.9, 8.04, 0, y + .32, z, z + 6.2 / n + .001, 'sw', skip='D'); s.hard(7.9, 8.04, z, z + 6.2 / n, y + .95)
        if i % 3 == 0: s.box(7.95, 7.99, y + .32, y + .98, z + .1, z + .14, 'iron')
    s.tube((7.97, y1 / n + .98, -28.3), (7.97, y1 + .98, -22.2), .03, 'mgloss', 8); s.box(7.9, 8.04, 0, y1 + .3, -22.2, -19.8, 'sw'); s.hard(7.9, 8.04, -22.2, -19.8, y1 + 1); s.box(6.2, 8.04, y1, y1 + .3, -19.94, -19.8, 'sw'); s.hard(6.2, 8.04, -19.94, -19.8, y1 + 1, y1); s.tube((7.97, y1 + .98, -22.2), (7.97, y1 + .98, -19.87), .03, 'mgloss', 8); s.tube((7.97, y1 + .98, -19.87), (6.2, y1 + .98, -19.87), .03, 'mgloss', 8); [s.tube((x, y1 + .3, z), (x, y1 + .98, z), .016, 'iron', 6) for x, z in ((7.97, -21), (7.97, -19.87), (7.1, -19.87), (6.3, -19.87))]
    # the classroom one can walk into: class ten, at the end of the north wing
    x0, x1, z0, z1, h = -.45, 5.8, 7.54, 14.0, FL - .14; y = .16
    s.box(x0 - .2, x1 + .2, 0, y, 7.3, 14.2, 'floor', skip='D'); s.hard(x0 - .2, 6, 7.3, 14.2, y)
    s.quad([(x0, 0, z0), (x0, h, z0), (x0, h, z1), (x0, 0, z1)], (1, 0, 0), 'inw'); s.quad([(x1, 0, z0), (x1, h, z0), (x1, h, z1), (x1, 0, z1)], (-1, 0, 0), 'inw'); s.quad([(x0, 0, z1), (x0, h, z1), (x1, h, z1), (x1, 0, z1)], (0, 0, -1), 'inw'); s.quad([(x0, h, z0), (x1, h, z0), (x1, h, z1), (x0, h, z1)], (0, -1, 0), 'inw')
    for q in ((x0, x0 + .02, z0, z1), (x1 - .02, x1, z0, z1), (x0, x1, z1 - .02, z1)): s.box(q[0], q[1], y, 1.0, q[2], q[3], 'dado')
    s.box(x0, x0 + .05, 1.0, 2.35, 8.7, 12.9, 'bboard', bev=.01); [s.box(x0 + .0, x0 + .08, a, b, c, d, 'wood') for a, b, c, d in ((.93, 1.0, 8.63, 12.97), (2.35, 2.42, 8.63, 12.97), (.93, 2.42, 8.6, 8.67), (.93, 2.42, 12.93, 13.0))]; s.box(x0 + .05, x0 + .16, .9, .93, 8.9, 12.7, 'wood', '')
    s.box(x0 + .02, x0 + 1.5, y, y + .18, 8, 13.6, 'wood', bev=.01); s.hard(x0, x0 + 1.5, 8, 13.6, y + .18); s.box(x0 + .75, x0 + 1.3, y + .86, y + .92, 8.3, 9.7, 'wood', '', .01); [s.box(x0 + a, x0 + a + .05, y + .18, y + .86, b, b + .05, 'wood') for a in (.78, 1.22) for b in (8.35, 9.6)]; s.hard(x0 + .75, x0 + 1.3, 8.3, 9.7, y + .92)
    for x, z in ((1.6, 9.4), (4.2, 9.4), (1.6, 12), (4.2, 12)): s.box(x - .6, x + .6, h - .08, h - .03, z - .04, z + .04, 'glowb', '')
    for q in ((-.6, -.45, 7.3, 14.2), (5.8, 6, 7.3, 14.2), (-.6, 6, 14.0, 14.2)): s.hard(*q, FL)
    for a, b in ((-6, -5.45), (-4.2, -3.65), (-2.15, -1.45), (.05, .6)): s.hard(-b, -a, 7.3, 7.54, FL)      # the wall towards the gallery, but not its door
    s.hard(-.05, 3.65, 7.3, 7.54, FL); s.hard(-.6, 6, 7.3, 14.2, TOP, FL - .14)
    for a, b, c, d in ((x0, -.05, y, h), (1.45, 2.15, y, h), (3.65, 4.2, y, h), (5.45, x1, y, h), (-.05, 1.45, y, y + .95), (2.15, 3.65, y, y + .95), (-.05, 1.45, y + 2.3, h), (2.15, 3.65, y + 2.3, h), (4.2, 5.45, y + 2.2, h)):      # its plaster inside, between the windows and the door
        s.box(a, b, c, d, z0 - .012, z0 + .004, 'inw', skip='D'); (s.box(a, b, y, min(d, 1.0), z0, z0 + .02, 'dado') if c == y else None)
    # the long halls behind, the shed of the small ones, the office
    shed(s, -34.8, 11.2, 25.4, 35.2, 3.7, 1.9, 'B', 'tin', 6, .6, 1.6); shed(s, 15.3, 41.9, 27.2, 37.4, 3.5, 1.8, 'B', 'tile', 4, .6, 1.5); shed(s, 31.6, 38.5, 5, 22, 3.0, 1.1, 'L', 'gtin', 3, .4, 1.6); shed(s, 31.6, 38.5, -22, -9, 3.0, 1.1, 'L', 'tile', 2, .4, 1.6)
    # walls round it, the gate with its arch
    W = 43.6; fence(s, W, -30.6, W, -7.6); fence(s, W, 4.6, W, 39.2); fence(s, 5.2, -30.6, W, -30.6); fence(s, 11.4, 31, 15.1, 31); fence(s, -31.6, 14.4, -31.6, 25.2); fence(s, 5.2, -30.6, 5.2, -28.7); fence(s, 42.1, 39.2, W, 39.2)
    for z in (-6.9, 3.9): s.box(W - .45, W + .45, 0, 4.6, z - .45, z + .45, 'sw', bev=.03); s.box(W - .47, W + .47, 0, 1.2, z - .47, z + .47, 'maroon', bev=.03); s.box(W - .6, W + .6, 4.6, 4.8, z - .6, z + .6, 'maroon', '', .03); s.ball((W, 5.05, z), .27, 'sw'); s.hard(W - .45, W + .45, z - .45, z + .45, 4.8); s.box(W - .5, W + .5, 2.9, 3.0, z - .5, z + .5, 'white', '', .02)
    s.box(W - .22, W + .22, 4.0, 5.35, -6.5, 3.5, 'sw', '', .02); s.box(W - .3, W + .3, 5.35, 5.5, -6.7, 3.7, 'maroon', '', .02); s.box(W - .28, W + .28, 3.88, 4.0, -6.5, 3.5, 'maroon', ''); s.hard(W - .22, W + .22, -6.5, 3.5, 5.5, 3.9)
    def leaf(z0, z1, x, turn=0):      # an iron leaf: frame, rods with spear heads, a sheet below
        n = round((z1 - z0) / .16)
        for i in range(n + 1): z = z0 + (z1 - z0) * i / n; s.box(x - .012, x + .012, .1, 2.35, z - .012, z + .012, 'iron') if not turn else s.box(z - .012, z + .012, .1, 2.35, x - .012, x + .012, 'iron')
        for y0, y2 in ((.08, .16), (1.0, 1.06), (2.1, 2.16)): s.box(x - .025, x + .025, y0, y2, z0, z1, 'iron') if not turn else s.box(z0, z1, y0, y2, x - .025, x + .025, 'iron')
        s.box(x - .008, x + .008, .16, 1.0, z0, z1, 'mgloss') if not turn else s.box(z0, z1, .16, 1.0, x - .008, x + .008, 'mgloss')
    leaf(-6.4, -2.4, W); s.hard(W - .04, W + .04, -6.4, -2.4, 2.35); leaf(W - 3.9, W - .1, 3.36, 1); s.hard(W - 3.9, W - .1, 3.32, 3.4, 2.35)
    for z in (-1.35, -.1, 1.15, 2.4): s.tube((W + .1, 0, z), (W + .1, .95, z), .07, 'line', 10); s.tube((W + .1, .45, z), (W + .1, .7, z), .073, 'black', 10); s.hard(W, W + .2, z - .08, z + .08, 1)      # posts: people pass, no vehicle does
    s.box(40.4, 42.2, 0, 2.5, -8.9, -7.2, 'sw', bev=.02); s.box(40.2, 42.4, 2.5, 2.62, -9.1, -7, 'maroon', '', .02); s.box(40.36, 40.4, 1.0, 2.0, -8.5, -7.6, 'gdark'); s.hard(40.4, 42.2, -8.9, -7.2, 2.6)      # the watchman's box
    # the yard: swept earth, a paved walk from the gate, the platform of the flag, the stage before the east wing, a neem with a seat round it
    for q in ((-20.3, 8.4, -19.8, 4.9), (8.4, 43.4, -30.4, 5), (5.4, 8.4, -30.4, -28.4), (6, 43.4, 5, 27.2), (-31.4, 6, 14.2, 25.4)): s.quad([(q[0], .03, q[2]), (q[1], .03, q[2]), (q[1], .03, q[3]), (q[0], .03, q[3])], (0, 1, 0), 'earth')
    s.quad([(-14.6, .036, -3.1), (43.4, .036, -3.1), (43.4, .036, .4), (-14.6, .036, .4)], (0, 1, 0), 'pave'); [s.box(-14.6 if e else 10, 43.2, 0, .1, z - .06, z + .06, 'conc') for e, z in ((1, -3.16), (1, .46))]
    for r, y0, y1, m in ((2.1, 0, .2, 'maroon'), (1.6, .2, .4, 'sw'), (1.1, .4, .62, 'maroon')): s.ring(-6, -10.4, 0, r, y0, y1, 0, math.tau, m, 28, 'O'); disc(s, -6, -10.4, r, y1, 'floor'); s.hard(-6 - r * .85, -6 + r * .85, -10.4 - r * .85, -10.4 + r * .85, y1)
    s.tube((-6, .62, -10.4), (-6, 9.4, -10.4), .055, 'pole', 12, .035); s.ball((-6, 9.46, -10.4), .1, 'brass'); s.hard(-6.08, -5.92, -10.48, -10.32, 9); s.tube((-5.93, 1.2, -10.4), (-5.95, 9.2, -10.4), .006, 'white', 4)
    s.box(-20.3, -15.4, 0, .62, -14.2, -4.4, 'floor', skip='D', bev=.02); s.box(-15.42, -15.36, 0, .62, -14.2, -4.4, 'maroon'); s.hard(-20.3, -15.4, -14.2, -4.4, .62); [(s.box(-15.4 + .32 * k, -15.08 + .32 * k, 0, .62 - .155 * (k + 1), -11, -7.6, 'conc', skip='D'), s.hard(-15.4 + .32 * k, -15.08 + .32 * k, -11, -7.6, .62 - .155 * (k + 1))) for k in range(3)]
    for z in (-13.4, -5.2): s.tube((-15.8, .62, z), (-15.8, 4.2, z), .05, 'mgloss', 8); s.hard(-15.87, -15.73, z - .07, z + .07, 4)
    s.tube((-15.8, 4.2, -13.4), (-15.8, 4.2, -5.2), .045, 'mgloss', 8); s.quad([(-20.2, 4.75, -13.6), (-15.3, 4.1, -13.6), (-15.3, 4.1, -5), (-20.2, 4.75, -5)], (.13, .99, 0), 'gtin'); s.quad([(-20.2, 4.7, -13.6), (-15.3, 4.05, -13.6), (-15.3, 4.05, -5), (-20.2, 4.7, -5)], (-.13, -.99, 0), 'gtin')
    s.ring(16.6, 4, 1.15, 1.75, 0, .52, 0, math.tau, 'sw', 24, 'OI'); s.ring(16.6, 4, 1.05, 1.85, .52, .6, 0, math.tau, 'maroon', 24, 'OITD'); disc(s, 16.6, 4, 1.15, .4, 'redsoil'); [s.hard(16.6 + math.sin(k * math.tau / 8) * 1.45 - .5, 16.6 + math.sin(k * math.tau / 8) * 1.45 + .5, 4 + math.cos(k * math.tau / 8) * 1.45 - .5, 4 + math.cos(k * math.tau / 8) * 1.45 + .5, .6) for k in range(8)]
    # drinking water: a tiled trough, five taps, a tank on legs
    s.box(9.4, 14.6, 0, .75, 19.4, 20.1, 'tapb', bev=.02); s.box(9.4, 14.6, .75, 1.5, 19.9, 20.1, 'tapb', bev=.02); s.quad([(9.5, .752, 19.5), (14.5, .752, 19.5), (14.5, .752, 19.88), (9.5, .752, 19.88)], (0, 1, 0), 'conc'); [(s.tube((9.9 + k, 1.2, 19.9), (9.9 + k, 1.2, 19.72), .018, 'brass', 8), s.tube((9.9 + k, 1.2, 19.72), (9.9 + k, 1.1, 19.72), .016, 'brass', 8)) for k in range(5)]; s.hard(9.4, 14.6, 19.4, 20.1, 1.5); s.tank(12, 1.5, 20.6, 'black'); [s.tube((12 + a, 0, 20.6 + b), (12 + a, 1.5, 20.6 + b), .05, 'iron', 6) for a in (-.5, .5) for b in (-.45, .45)]; s.hard(11.4, 12.6, 20.1, 21.2, 3)
    for z in (-16.4,):      # a stand for the children's cycles: hoops along the south
        s.quad([(14, .037, -29.6), (30, .037, -29.6), (30, .037, -26.6), (14, .037, -26.6)], (0, 1, 0), 'conc'); [s.tube((13.9 + 5.35 * k, 0, -29.7), (13.9 + 5.35 * k, 2.4, -29.7), .04, 'iron', 6) for k in range(4)]; [s.tube((13.9 + 5.35 * k, 0, -26.6), (13.9 + 5.35 * k, 2.1, -26.6), .04, 'iron', 6) for k in range(4)]; [s.hard(13.86 + 5.35 * k, 13.94 + 5.35 * k, -26.64, -26.56, 2) for k in range(4)]; s.quad([(13.6, 2.44, -30), (30.3, 2.44, -30), (30.3, 2.12, -26.3), (13.6, 2.12, -26.3)], (0, 1, .09), 'gtin'); s.quad([(13.6, 2.4, -30), (30.3, 2.4, -30), (30.3, 2.08, -26.3), (13.6, 2.08, -26.3)], (0, -1, -.09), 'gtin')
    for x0, e in ((24, 1), (-24, -1)):      # the playground behind: two goals
        for z in (66, 73.3): s.tube((x0, 0, z), (x0, 2.44, z), .06, 'pole', 8); s.hard(x0 - .07, x0 + .07, z - .07, z + .07, 2.4)
        s.tube((x0, 2.44, 66), (x0, 2.44, 73.3), .06, 'pole', 8)

# ================================================================ Azad Maidan
def azad(Place):
    s = Place(ZA, ZO, new=1)
    # the stand on its south side: five steps under a red tin roof
    for k in range(5): z = -35.2 - 1.48 * k; s.box(-1, 27, 0, .42 * (k + 1), z - 1.48, z, 'conc', skip='D', bev=.012); s.hard(-1, 27, z - 1.48, z, .42 * (k + 1)); s.box(-1, 27, .42 * (k + 1) - .1, .42 * (k + 1) + .001, z - .02, z + .012, 'blue' if k % 2 else 'white')
    s.wall('B', -44.4, -27, 1, 0, [(3.2, ['blank', 'vent', 'blank_pipe', 'blank']), (3.2, ['blank', 'vent'])], '#dfe3e0', 3); s.wall('F', -42.6, -1, 27, 2.1, [(4.3, ['blank'])], '#cfe0ea', 3); s.wall('L', -1, -44.4, -42.6, 0, [(6.4, ['blank'])], '#dfe3e0', 3); s.wall('R', 27, 42.6, 44.4, 0, [(6.4, ['blank'])], '#dfe3e0', 3)
    for i in range(8):
        x = -.6 + 27.2 * i / 7; s.tube((x, 0, -35.6), (x, 5.6, -35.6), .09, 'blue', 10); s.hard(x - .1, x + .1, -35.7, -35.5, 5.5); s.tube((x, 5.6, -35.6), (x, 6.9, -44.2), .06, 'iron', 6); s.tube((x, 4.6, -35.6), (x, 5.95, -37.8), .04, 'iron', 6)
    A = [(-2, 5.45, -34.2), (28, 5.45, -34.2), (28, 7.05, -45), (-2, 7.05, -45)]; s.quad(A, (0, .989, .147), 'redtin'); s.quad([(p[0], p[1] - .05, p[2]) for p in A], (0, -.989, -.147), 'gtin'); s.box(-2, 28, 5.25, 5.55, -34.24, -34.18, 'redtin', ''); s.hard(-2, 28, -45, -34.2, 6.9, 5.4)
    s.box(27.4, 33.4, 0, .7, -41.5, -35.2, 'floor', skip='D', bev=.02); s.hard(27.4, 33.4, -41.5, -35.2, .7); s.box(27.4, 33.4, 0, 3.9, -41.6, -41.3, 'white', bev=.02); s.hard(27.4, 33.4, -41.6, -41.3, 3.9); s.box(27.1, 33.7, 3.9, 4.1, -41.8, -35, 'white', '', .02); s.hard(27.1, 33.7, -41.8, -35, 4.1, 3.88); [(s.box(x - .15, x + .15, .7, 3.9, -35.55, -35.25, 'white', bev=.02), s.hard(x - .15, x + .15, -35.55, -35.25, 3.9)) for x in (27.6, 33.2)]; [(s.box(29.6, 31.2, 0, .7 - .23 * (k + 1), -35.2 + .3 * k, -34.9 + .3 * k, 'conc'), s.hard(29.6, 31.2, -35.2 + .3 * k, -34.9 + .3 * k, .7 - .23 * (k + 1))) for k in range(2)]      # the white platform beside it
    # along the road: a low wall with railings, the gate of the ground
    zf = 37.6
    for a, b in ((-38, -18.6), (-9.4, -4), (12, 38)):
        s.box(a, b, 0, .5, zf - .13, zf + .13, 'white', bev=.015); s.box(a, b, .5, .56, zf - .17, zf + .17, 'terra', ''); s.hard(a, b, zf - .13, zf + .13, 1.45); n = round((b - a) / .2)
        for i in range(n + 1): x = a + (b - a) * i / n; s.box(x - .011, x + .011, .56, 1.42, zf - .011, zf + .011, 'iron', skip='D')
        for y in (.72, 1.3): s.box(a, b, y, y + .035, zf - .02, zf + .02, 'iron')
        for i in range(round((b - a) / 3.9) + 1): x = a + (b - a) * i / round((b - a) / 3.9); s.box(x - .19, x + .19, 0, 1.62, zf - .19, zf + .19, 'white', bev=.02); s.box(x - .24, x + .24, 1.62, 1.72, zf - .24, zf + .24, 'terra', '', .015)
    for x in (-18, -10): s.box(x - .5, x + .5, 0, 5.2, zf - .5, zf + .5, 'stone', bev=.03); s.box(x - .62, x + .62, 5.2, 5.4, zf - .62, zf + .62, 'terra', '', .03); s.box(x - .6, x + .6, 0, .5, zf - .6, zf + .6, 'terra', bev=.03); s.hard(x - .5, x + .5, zf - .5, zf + .5, 5.4); s.ball((x, 5.72, zf), .33, 'saff'); s.tube((x, 6, zf), (x, 6.4, zf), .03, 'gold', 6, .005)
    s.box(-17.5, -10.5, 4.3, 5.6, zf - .24, zf + .24, 'stone', '', .02); s.box(-17.7, -10.3, 5.6, 5.76, zf - .34, zf + .34, 'terra', '', .02); s.hard(-17.5, -10.5, zf - .24, zf + .24, 5.7, 4.3)
    s.quad([(-17.4, .034, 26), (-10.6, .034, 26), (-10.6, .034, 40), (-17.4, .034, 40)], (0, 1, 0), 'pave'); s.quad([(-6, .034, 29.4), (20, .034, 29.4), (20, .034, 37.4), (-6, .034, 37.4)], (0, 1, 0), 'pave')      # the way in; the place where one stands and eats
    for x in (-3.6, 17.6): s.ring(x, 27.2, 0, 1.2, 0, .48, 0, math.tau, 'white', 20, 'O'); disc(s, x, 27.2, 1.2, .48, 'terra', 20); s.hard(x - .95, x + .95, 26.25, 28.15, .48)
    for x in (-34, 34):      # lamps on tall posts at the corners
        for z in (-26, 26): s.tube((x, 0, z), (x, 11, z), .13, 'pole', 10, .08); s.box(x - .9, x + .9, 10.9, 11.05, z - .1, z + .1, 'iron', ''); [s.box(x + e - .22, x + e + .22, 10.55, 10.9, z - .14, z + .14, 'glowb', '') for e in (-.6, 0, .6)]; s.hard(x - .13, x + .13, z - .13, z + .13, 10)
def akhada(Place):
    s = Place(AK, AKO, new=1); w, d = 5.2, 5.2
    s.quad([(-w, .05, -d), (w, .05, -d), (w, .05, d), (-w, .05, d)], (0, 1, 0), 'redsoil'); [s.box(a, b, 0, .3, c, e, 'wood', bev=.03) for a, b, c, e in ((-w - .24, w + .24, -d - .24, -d), (-w - .24, w + .24, d, d + .24), (-w - .24, -w, -d, d), (w, w + .24, -d, d))]; [s.hard(a, b, c, e, .3) for a, b, c, e in ((-w - .24, w + .24, -d - .24, -d), (-w - .24, w + .24, d, d + .24), (-w - .24, -w, -d, d), (w, w + .24, -d, d))]
    for x in (-w - .5, w + .5):
        for z in (-d - .5, 0, d + .5): s.tube((x, 0, z), (x, 3.6, z), .085, 'wood', 10); s.hard(x - .09, x + .09, z - .09, z + .09, 3.5)
    for z in (-d - .5, 0, d + .5): s.tube((-w - 1, 3.6, z), (0, 5.2, z), .06, 'wood', 8); s.tube((0, 5.2, z), (w + 1, 3.6, z), .06, 'wood', 8); s.tube((-w - .5, 3.6, z), (w + .5, 3.6, z), .055, 'wood', 8); s.tube((0, 3.6, z), (0, 5.2, z), .05, 'wood', 8)
    for sg in (-1, 1): n = (sg * .26, .965, 0); A = [(0, 5.3, -d - 1.3), (0, 5.3, d + 1.3), (sg * (w + 1.4), 3.55, d + 1.3), (sg * (w + 1.4), 3.55, -d - 1.3)]; s.quad(A, n, 'gtin'); s.quad([(p[0], p[1] - .05, p[2]) for p in A], tuple(-v for v in n), 'gtin')
    s.hard(-w - 1.4, w + 1.4, -d - 1.3, d + 1.3, 4.6, 3.5); s.box(-2.2, 2.2, 0, 3, -d - 1.2, -d - .98, 'sw', bev=.02); s.hard(-2.2, 2.2, -d - 1.2, -d - .98, 3)      # the wall with the picture of Hanuman (story pack), the clubs before it
def workshop(Place):
    s = Place(WK, WKO, new=1); x0, x1, z0, z1 = -7.5, 7.5, -4, 3.6
    for x in (-7.5, -3.75, 0, 3.75, 7.5): s.tube((x, 0, z1), (x, 4.2, z1), .07, 'bamboo', 8); s.tube((x, 0, z0), (x, 3.2, z0), .07, 'bamboo', 8); s.hard(x - .08, x + .08, z1 - .08, z1 + .08, 4); s.tube((x, 4.2, z1), (x, 3.2, z0), .05, 'bamboo', 6); s.tube((x, 4.28, z1 + 1), (x, 4.2, z1), .05, 'bamboo', 6)
    s.quad([(x0 - .6, 4.55, z1 + 1.1), (x1 + .6, 4.55, z1 + 1.1), (x1 + .6, 3.2, z0 - .6), (x0 - .6, 3.2, z0 - .6)], (0, .989, -.145), 'gtin'); s.quad([(x0 - .6, 4.5, z1 + 1.1), (x1 + .6, 4.5, z1 + 1.1), (x1 + .6, 3.15, z0 - .6), (x0 - .6, 3.15, z0 - .6)], (0, -.989, .145), 'gtin'); s.hard(x0 - .6, x1 + .6, z0 - .6, z1 + 1.1, 4.1, 3.2)
    s.quad([(x0, 0, z0), (x1, 0, z0), (x1, 3.2, z0), (x0, 3.2, z0)], (0, 0, 1), 'tinb'); s.quad([(x0, 0, z0 - .03), (x1, 0, z0 - .03), (x1, 3.2, z0 - .03), (x0, 3.2, z0 - .03)], (0, 0, -1), 'gtin'); s.hard(x0, x1, z0 - .06, z0, 3.2)
    for x, sg in ((x0, 1), (x1, -1)): s.quad([(x, 0, z0), (x, 0, z1), (x, 4.2, z1), (x, 3.2, z0)], (sg, 0, 0), 'tinb'); s.quad([(x - sg * .03, 0, z0), (x - sg * .03, 0, z1), (x - sg * .03, 4.2, z1), (x - sg * .03, 3.2, z0)], (-sg, 0, 0), 'gtin'); s.hard(x - .04, x + .04, z0, z1, 3.8)
    s.quad([(x0, .03, z0), (x1, .03, z0), (x1, .03, 8.6), (x0, .03, 8.6)], (0, 1, 0), 'earth')
ALL = (school, azad, akhada, workshop)
