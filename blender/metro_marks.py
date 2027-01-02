"""The whole of Yavatmal for the Android app: its known places, modelled in Blender at the positions found by blender/metro_sites.py.
Temples with their towers, mosques, viharas, petrol pumps, college and hospital gates, the narrow gauge station with its train, the new station, the bus stand with red buses, water towers,
pylons, lakes with stone banks, the statues on their chowks, direction boards, bus stops. Forms are typical of the region, drawn after descriptions, not copied from photographs.
   python blender/metro_marks.py <work dir> [out.blend]     -> marks.json, marks.npz (read by metro_boards.mjs, metro_city.py, metro_light.py, metro_pack.py)
Local axes of a place: right along its front, up, out towards the street."""
import sys, os, math, json, random, time; H0 = os.path.dirname(os.path.abspath(__file__)); WK = sys.argv[1]; sys.path.insert(0, H0); T0 = time.time()
import bpy, numpy as np; from common import *; import famous; from famous import pierced
src = open(H0 + '/landmarks.py').read(); BODY, ORG = {}, {}; hx = lambda h: [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; UV = {}
def world(a, x, z, o=(0, 0)): c, s = math.cos(a), math.sin(a); return o[0] + x * c + z * s, o[1] - x * s + z * c
exec(src[src.index('# name: colour, texture'):src.index('def westend')]); exec(src[src.index('def meshes(s):'):src.index('P0 = Place.__init__')]); reset(); sin, cos, pi, tau = math.sin, math.cos, math.pi, math.tau
NAMES, RAILS, PAVE, AT, QD, SPOT = [], [], [], [], [], []; DET = [0]
def mat(h, layer=0, rough=.8, metal=0, fx=0): n = f'{h}{layer},{rough},{metal},{fx}'; MAT.setdefault(n, (h, layer, rough, metal, fx)); return n
WHITE, GOLD, STEEL, DARK, GRAN, BRONZE, WATERM, FLAG = mat('#efece2'), mat('#e2b04a', 16, .28, .9), mat('#b9bec0', 16, .42, .75), mat('#1b1c1e', 16, .55, .2), mat('#77716a', 7, .7), mat('#54402c', 16, .36, .8), mat('#3a4a40', 16, .06, 0, 220), mat('#ee7a18', 16, .75, 0, 230)
KERB = mat('#ffffff', 5, .85, 0, 200); LAMP = mat('#fff1d6', 16, .4, 0, 96)
class Site(Place):
    def sign(s, sd, c, t, y, w, key, d=.12, bezel='char', back=True):
        h = w * 102 / 512; N = s.nrm(sd); P = []
        if back: s.on(sd, c, t - w / 2 - .06, t + w / 2 + .06, y - .06, y + h + .06, d - .1, d - .015, bezel, skip='')
        for e, v in ((-1, 0), (1, 0), (1, h), (-1, h)): x, z = s.side(sd, c, t + e * w / 2); X, Z = world(s.a, x + N[0] * d, z + N[2] * d, s.o); P.append([round(X, 3), round(y + v, 3), round(Z, 3)])
        n = world(s.a, N[0], N[2]); NAMES.append([P, [round(n[0], 4), 0, round(n[1], 4)], key])
    def lathe(s, cx, cz, prof, m, n=16, shape=None, smooth=True, a0=0, axis=None):
        """a turned body, prof = [(radius, height[, material])]; shape(angle) widens it by direction"""
        sh = shape or (lambda t: 1); T = [a0 + k / n * tau for k in range(n + 1)]; seg = []
        for (r0, y0, *_), (r1, y1, *_) in zip(prof, prof[1:]): L = math.hypot(r1 - r0, y1 - y0) or 1; seg.append(((y1 - y0) / L, (r0 - r1) / L))
        def nv(i, j):      # normal at the point j of the piece i: soft where the outline bends gently
            o = seg[i]; q = seg[i - 1] if j == i and i > 0 else seg[i + 1] if j == i + 1 and i + 1 < len(seg) else None
            if q and smooth and o[0] * q[0] + o[1] * q[1] > .72: o = (o[0] + q[0], o[1] + q[1])
            l = math.hypot(*o) or 1; return o[0] / l, o[1] / l
        P = lambda j, t: (cx + sin(t) * prof[j][0] * sh(t), prof[j][1], cz + cos(t) * prof[j][0] * sh(t))
        for i in range(len(prof) - 1):
            a, b = nv(i, i), nv(i, i + 1); mm = prof[i][2] if len(prof[i]) > 2 else m
            for t, u in zip(T, T[1:]):
                q = [(P(i, t), t, a), (P(i, u), u, a), (P(i + 1, u), u, b), (P(i + 1, t), t, b)]; q = q[:2] + q[3:] if prof[i + 1][0] < 1e-3 else q[1:] if prof[i][0] < 1e-3 else q
                s.quad([p for p, _, _ in q], [(sin(v) * w[0], w[1], cos(v) * w[0]) for _, v, w in q], mm)
    def post(s, x, z, y0, y1, r, m, solid=True, seg=8, r1=None): s.tube((x, y0, z), (x, y1, z), r, m, seg, r1); solid and s.hard(x - r, x + r, z - r, z + r, y1, y0 if y0 > .5 else 0)
    def block(s, x0, x1, y0, y1, z0, z1, m, skip='D', bev=0): s.box(x0, x1, y0, y1, z0, z1, m, skip, bev); s.hard(x0, x1, z0, z1, y1, y0 if y0 > .5 else 0)
    def rail(s, x0, z0, x1, z1, h, col='#2f5d46', y=0): a, b = world(s.a, x0, z0, s.o), world(s.a, x1, z1, s.o); RAILS.append([[round(a[0], 2), y, round(a[1], 2)], [round(b[0], 2), y, round(b[1], 2)], h, hx(col)])
    def pave(s, x0, x1, z0, z1, v=230): x, z = world(s.a, (x0 + x1) / 2, (z0 + z1) / 2, s.o); PAVE.append([round(x, 2), round(z, 2), round(s.a, 4), (x1 - x0) / 2, (z1 - z0) / 2, v])
    def bunting(s, x0, x1, y, z, cols, sag=.25, n=0, h=.24):
        n = n or max(4, round(abs(x1 - x0) / .3)); q = lambda t: (x0 + (x1 - x0) * t, y - sag * 4 * t * (1 - t), z); DET[0] = 1
        for k in range(n): a, b = q((k + .1) / n), q((k + .9) / n); s.quad([a, b, ((a[0] + b[0]) / 2, a[1] - h, z)], (0, 0, 1), cols[k % len(cols)]); s.quad([a, b, ((a[0] + b[0]) / 2, a[1] - h, z - .01)], (0, 0, -1), cols[k % len(cols)])
        DET[0] = 0
    def flag(s, x, z, y0, h, bands=None, w=1.2, fh=.8, solid=True):
        s.post(x, z, y0, y0 + h, .045, 'pole', solid, 6, .03); y = y0 + h - .1; s.ball((x, y0 + h + .06, z), .07, GOLD)
        for i, c in enumerate(bands or [FLAG]):
            n = len(bands or [0]); a, b = y - fh * i / n, y - fh * (i + 1) / n
            for k in range(6):
                f = lambda t: (x + .05 + w * t, .09 * sin(t * 7 + 1) * t); (u, p), (v, q) = f(k / 6), f((k + 1) / 6)
                for sg in (1, -1): s.quad([(u, b - .05 * k / 6, z + p), (v, b - .05 * (k + 1) / 6, z + q), (v, a - .05 * (k + 1) / 6, z + q), (u, a - .05 * k / 6, z + p)], (0, 0, sg), c)
    def arch(s, x0, x1, ys, yt, y1, z0, z1, m, n=10, point=.3, inner=None):
        """a wall from ys up to y1 with an arched opening between x0 and x1, its crown at yt"""
        f = lambda u: ys + (yt - ys) * (math.sqrt(max(0, 1 - (2 * u - 1) ** 2)) * (1 - point) + (1 - abs(2 * u - 1)) * point); X = lambda u: x0 + (x1 - x0) * u
        for k in range(n):
            a, b = k / n, (k + 1) / n
            for z, sg in ((z1, 1), (z0, -1)): s.quad([(X(a), f(a), z), (X(b), f(b), z), (X(b), y1, z), (X(a), y1, z)], (0, 0, sg), m)
            d = (f(b) - f(a), X(b) - X(a)); l = math.hypot(*d); s.quad([(X(a), f(a), z0), (X(b), f(b), z0), (X(b), f(b), z1), (X(a), f(a), z1)], (d[0] / l, -d[1] / l, 0), inner or m)
        s.quad([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), m)
    def bars(s, x0, x1, y0, y1, z, m='iron', step=.16, r=.012): n = max(2, round(abs(x1 - x0) / step)); DET[0] = 1; [s.quad([(x - r, y0, z + e), (x + r, y0, z + e), (x + r, y1, z + e), (x - r, y1, z + e)], (0, 0, e * 100), m) for x in (x0 + (x1 - x0) * k / n for k in range(n + 1)) for e in (-.01, .01)]; DET[0] = 0
_q = Place.quad
def quad_(s, P, N, m): _q(s, P, N, m); QD.append(DET[0])
Place.quad = quad_
SQ = [(-1, 1), (-.66, 1), (-.66, 1.07), (-.34, 1.07), (-.34, 1.14), (.34, 1.14), (.34, 1.07), (.66, 1.07), (.66, 1), (1, 1)]; PLAN4 = [(u * cos(k * pi / 2) + v * sin(k * pi / 2), -u * sin(k * pi / 2) + v * cos(k * pi / 2)) for k in range(4) for u, v in SQ[:-1]]; OCT = [(sin(k * pi / 4 + pi / 8) * 1.08, cos(k * pi / 4 + pi / 8) * 1.08) for k in range(8)]
def tower(s, cx, cz, y0, g, H, c, n=13, pl=PLAN4, curve=1.9, neck=.30, crown=True):
    """the tower over a shrine: storeys that step back along a curve, banded; c = [face, band, edge]"""
    R_ = lambda t: g / 2 * (1 - (1 - neck) * t ** curve)
    for i in range(n):
        a, b = R_(i / n), R_((i + 1) / n); band = i % 4 == 3; a *= 1.05 if band else 1; ya, yb = y0 + H * i / n, y0 + H * (i + 1) / n; m = c[1] if band else c[0]; e = a * .985
        for (u0, v0), (u1, v1) in zip(pl, pl[1:] + pl[:1]):
            nx, nz = v0 - v1, u1 - u0; l = math.hypot(nx, nz); N = (nx / l, .1, nz / l); N = N if N[0] * (u0 + u1) + N[2] * (v0 + v1) > 0 else (-N[0], .1, -N[2]); N = N if l > 0 else (0, 1, 0)
            s.quad([(cx + u0 * a, ya, cz + v0 * a), (cx + u1 * a, ya, cz + v1 * a), (cx + u1 * e, yb, cz + v1 * e), (cx + u0 * e, yb, cz + v0 * e)], N, m); s.quad([(cx + u0 * e, yb, cz + v0 * e), (cx + u1 * e, yb, cz + v1 * e), (cx + u1 * b * .97, yb, cz + v1 * b * .97), (cx + u0 * b * .97, yb, cz + v0 * b * .97)], (0, 1, 0), c[2])
    if crown: r = R_(1); y = y0 + H; s.lathe(cx, cz, [(r * .8, y), (r * .8, y + r * .25), (r * 1.55, y + r * .42), (r * 1.7, y + r * .75), (r * 1.4, y + r * 1.05), (r * .5, y + r * 1.15)], c[1], 24, lambda t: 1 + .07 * (abs(sin(t * 6)) - .5)); kalash(s, cx, cz, y + r * 1.12, max(.55, r * 1.7))
def kalash(s, x, z, y, h): s.lathe(x, z, [(h * .22, y), (h * .26, y + h * .06), (h * .12, y + h * .14), (h * .34, y + h * .34), (h * .36, y + h * .44), (h * .2, y + h * .58), (h * .24, y + h * .64), (h * .1, y + h * .72), (h * .13, y + h * .8), (0, y + h * 1.12)], GOLD, 12)
def lampstone(s, x, z, y0, h, m):      # deepmala: the lamp tower of the Deccan temples
    s.lathe(x, z, [(h * .16, y0), (h * .16, y0 + h * .12), (h * .11, y0 + h * .15), (h * .07, y0 + h * .92), (h * .1, y0 + h * .95), (0, y0 + h * 1.02)], m, 8, smooth=False); s.hard(x - h * .14, x + h * .14, z - h * .14, z + h * .14, y0 + h); DET[0] = 1
    for j in range(5):
        for k in range(8): a = k / 8 * tau; r = h * (.13 - .008 * j); X, Z, y = x + sin(a) * r, z + cos(a) * r, y0 + h * (.26 + .14 * j); s.box(X - .06, X + .06, y, y + .07, Z - .06, Z + .06, m, '')
    DET[0] = 0
# ---------------------------------------------------------------- temples
PAL = [('#f1e4c6', '#e2701c', '#f4ead6', '#d9541e'), ('#f4eee2', '#c23a58', '#f1dccb', '#e9a21c'), ('#f3c894', '#c9481c', '#ef8d34', '#fff0d2'), ('#f3d98a', '#2c69a8', '#f6e6b0', '#cf3b2a'), ('#f2efe8', '#b98f48', '#f4f1ea', '#c9a052'), ('#e9c8b0', '#8c2f24', '#d9825a', '#f3dfb4'), ('#dfeaf0', '#2d7fa8', '#eef4f6', '#e2701c')]
def temple(s, W, D, n, v):
    b, t, w, k = (mat(q) for q in PAL[v % len(PAL)]); marble, dado = mat('#ddd8cc', 5, .4), mat(PAL[v % len(PAL)][1], 14, .4); p = .66; zf, zb = D / 2 - 1.15, -D / 2; g = min(W * .76, (zf - zb) * .52, 5.6); zs = zb + .3 + g; H = g * (1.75 + .25 * (v % 3)); c = cos
    s.box(-W / 2, W / 2, 0, p - .12, zb, zf, GRAN); s.box(-W / 2 - .06, W / 2 + .06, p - .12, p, zb - .06, zf + .06, t, ''); s.quad([(-W / 2, p + .006, zb), (W / 2, p + .006, zb), (W / 2, p + .006, zf), (-W / 2, p + .006, zf)], (0, 1, 0), marble); s.hard(-W / 2, W / 2, zb, zf, p)
    sw = min(W * .5, 2.8)
    for i in range(3): s.block(-sw / 2, sw / 2, 0, p * (3 - i) / 4, zf, zf + .36 * (i + 1), marble)
    # the shrine: walls with bands and a niche on each side, open door, lamp and the image in shendur behind it
    G = g / 2; y1 = p + 3.0; pierced(s, 'F', zs, -G, G, p, y1, [(-.62, .62, p, p + 2.15)], b, .28); s.box(-G, -G + .28, p, y1, zb + .3, zs - .28, b); s.box(G - .28, G, p, y1, zb + .3, zs - .28, b); s.box(-G, G, p, y1, zb + .3, zb + .58, b); s.hard(-G, G, zb + .3, zs, y1 + H * .5); s.box(-G, G, y1 - .02, y1, zb + .3, zs, b, '')
    s.box(-G + .28, G - .28, p, p + .55, zb + .58, zb + 1.3, dado); s.lathe(0, zb + 1.0, [(.34, p + .55), (.4, p + .75), (.3, p + 1.05), (.2, p + 1.2), (.22, p + 1.36), (0, p + 1.6)], mat('#e0561a', 16, .5), 12); s.ring(0, zb + 1.0, .36, .46, p + .8, p + .92, 0, tau, mat('#f3a81c', 16, .8), 14); s.quad([(-G + .3, p + .6, zb + .6), (G - .3, p + .6, zb + .6), (G - .3, y1 - .1, zb + .6), (-G + .3, y1 - .1, zb + .6)], (0, 0, 1), mat('#f7dfa6', 16, .5, 0, 60))
    for e in (-1, 1): s.on('F', zs, e * .72 - .1, e * .72 + .1, p, p + 2.3, 0, .1, GOLD, skip='')
    s.on('F', zs, -.86, .86, p + 2.15, p + 2.42, 0, .12, GOLD, skip=''); s.bunting(-.8, .8, p + 2.14, zs + .13, [mat('#f39a12', 16, .8), mat('#e8c21a', 16, .8)], .12, 9, .16)
    for y0, y, o in ((p, p + .3, .1), (p + .3, p + .42, .05), (y1 - .5, y1 - .34, .07), (y1 - .16, y1, .16)): [s.on(sd, cc, a0, a1, y0, y, 0, o, t, skip='') for sd, cc, a0, a1 in (('L', -G, zb + .3, zs), ('R', G, -zs, -zb - .3), ('B', zb + .3, -G, G))]
    for sd, cc, m0 in (('L', -G, (zb + .3 + zs) / 2), ('R', G, -(zb + .3 + zs) / 2), ('B', zb + .3, 0)): s.on(sd, cc, m0 - .55, m0 + .55, p + .7, p + 2.2, 0, .09, t, skip=''); s.on(sd, cc, m0 - .4, m0 + .4, p + .84, p + 2.0, .09, .1, w, skip=''); s.on(sd, cc, m0 - .7, m0 + .7, p + 2.2, p + 2.32, 0, .24, k, skip='')
    s.box(-G - .3, G + .3, y1, y1 + .16, zb, zs + .3, k, ''); tower(s, 0, zb + .3 + G, y1 + .16, g * .9, H, [w, k, t]); q = g * .44
    for u, v_ in ((1, 0), (-1, 0), (0, 1), (0, -1)): tower(s, u * q, zb + .3 + G + v_ * q, y1 + .16, g * .36, H * .42, [w, k, t], 6, OCT)
    s.flag(g * .22, zb + .3 + G, y1 + .16 + H * .8, H * .5 + 1.2, None, 1.0, .55, False)
    # the open hall before it
    y2, L = p + 2.9, zf - .3 - zs; nz = max(1, round(L / 2.7)); CX = [-W / 2 + .3, W / 2 - .3] + ([-W / 6, W / 6] if W > 8.4 else [])
    for i in range(1, nz + 1):
        for x in CX:
            z = zs + L * i / nz
            if abs(x) < W / 3 and i < nz: continue
            s.box(x - .2, x + .2, p, p + .5, z - .2, z + .2, t); s.lathe(x, z, [(.15, p + .5), (.13, y2 - .5), (.2, y2 - .42), (.15, y2 - .36), (.24, y2 - .12), (.24, y2)], b, 10); s.hard(x - .2, x + .2, z - .2, z + .2, y2)
    for x in (-W / 2 + .3, W / 2 - .3): s.box(x - .14, x + .14, y2, y2 + .32, zs, zf - .1, b, ''); s.box(x - .09, x + .09, p, p + .55, zs, zf - .3, w); s.hard(x - .09, x + .09, zs, zf - .3, p + .55)
    s.box(-W / 2 + .16, W / 2 - .16, y2, y2 + .32, zf - .44, zf - .16, b, ''); s.box(-W / 2 - .4, W / 2 + .4, y2 + .32, y2 + .46, zs - .2, zf + .5, k, ''); s.hard(-W / 2 - .4, W / 2 + .4, zs, zf + .5, y2 + .46, y2 + .3)
    [s.box(a, b_, y2 + .46, y2 + .86, c_, d, w) for a, b_, c_, d in ((-W / 2, W / 2, zf - .02, zf + .12), (-W / 2, -W / 2 + .14, zs, zf), (W / 2 - .14, W / 2, zs, zf))]; r = min(W * .28, L * .4, 1.9); m_ = zs + L * .55
    s.lathe(0, m_, [(r * 1.1, y2 + .46), (r * 1.1, y2 + .8, t), (r, y2 + .84), (r * .97, y2 + .8 + r * .35), (r * .75, y2 + .8 + r * .72), (r * .4, y2 + .8 + r * .95), (r * .12, y2 + .8 + r * 1.03)], w, 16); kalash(s, 0, m_, y2 + .78 + r, .7)
    [kalash(s, x, zf + .05, y2 + .86, .42) for x in (-W / 2 + .1, W / 2 - .1)]; s.bunting(-W / 2 + .3, W / 2 - .3, y2 + .02, zf - .1, [FLAG, mat('#f3b91c', 16, .8), mat('#ffffff', 16, .8)], .18)
    s.lathe(0, zf - .8, [(0, p + 2.42), (.07, p + 2.4), (.09, p + 2.28), (.17, p + 2.1), (.18, p + 2.05)], GOLD, 10); s.tube((0, p + 2.42, zf - .8), (0, y2 + .1, zf - .8), .012, 'iron', 4); s.sign('F', zf + .5, 0, y2 + .5, min(W * .82, 5.4), f'{n}|temple|')
    s.quad([(-.35, y2 - .03, m_ - .35), (.35, y2 - .03, m_ - .35), (.35, y2 - .03, m_ + .35), (-.35, y2 - .03, m_ + .35)], (0, -1, 0), LAMP)
    if W > 7.4: lampstone(s, -W / 2 + .75, zf - .5, p, 2.5, GRAN) if L > 5 else None
def hemad(s, W, D, n):
    """a Hemadpanthi temple: dark stone laid without mortar, star-shaped base, stepped roof"""
    K, k2 = mat('#6a635a', 7, .82), mat('#57514a', 7, .85); p = 1.0; zb, zf = -D / 2, D / 2 - 1.6; g = 6.0; zc = zb + .8 + g / 2
    for i, (e, y0, y1) in enumerate(((0, 0, .35), (.3, .35, .7), (.55, .7, p))): s.block(-W / 2 + e, W / 2 - e, y0, y1, zb + e, zf - e, k2 if i % 2 else K, 'D')
    for i in range(4): s.block(-1.5, 1.5, 0, p * (4 - i) / 5, zf, zf + .4 * (i + 1), K)
    star = [(sin(t) * r, cos(t) * r) for j in range(20) for t, r in ((j / 20 * tau, 1.16), ((j + .5) / 20 * tau, 1.0))]; y = p
    for i, (r, h, m) in enumerate(((3.0, .3, k2), (2.8, .35, K), (2.9, .2, k2), (2.65, 1.5, K), (2.85, .22, k2), (2.65, .5, K), (3.05, .24, k2))):
        for (u0, v0), (u1, v1) in zip(star, star[1:] + star[:1]):
            nx, nz = v0 - v1, u1 - u0; l = math.hypot(nx, nz); N = (nx / l, 0, nz / l); N = N if N[0] * u0 + N[2] * v0 > 0 else (-N[0], 0, -N[2]); s.quad([(u0 * r, y, zc + v0 * r), (u1 * r, y, zc + v1 * r), (u1 * r, y + h, zc + v1 * r), (u0 * r, y + h, zc + v0 * r)], N, m); s.quad([(0, y + h, zc), (u0 * r, y + h, zc + v0 * r), (u1 * r, y + h, zc + v1 * r)], (0, 1, 0), m)
        y += h
    s.hard(-2.8, 2.8, zc - 2.8, zc + 2.8, y + 3); tower(s, 0, zc, y, 5.4, 6.2, [K, k2, k2], 15, [(u * .95, v * .95) for u, v in star], 1.35, .2); y2 = p + 2.7; za = zc + 2.6
    s.quad([(-.6, p, zc + 3.35), (.6, p, zc + 3.35), (.6, p + 2, zc + 3.35), (-.6, p + 2, zc + 3.35)], (0, 0, 1), DARK); s.box(-.95, -.6, p, p + 2.3, zc + 2.6, zc + 3.4, k2); s.box(.6, .95, p, p + 2.3, zc + 2.6, zc + 3.4, k2); s.box(-1.1, 1.1, p + 2, p + 2.45, zc + 2.6, zc + 3.45, k2, '')
    for x in (-3.4, -1.25, 1.25, 3.4):      # square pillars with cut corners
        for z in np.linspace(za + 1.4, zf - 1.0, 3):
            z = float(z); s.box(x - .34, x + .34, p, p + .5, z - .34, z + .34, k2); s.box(x - .24, x + .24, p + .5, p + 1.15, z - .24, z + .24, K); s.lathe(x, z, [(.27, p + 1.15), (.27, p + 1.7), (.34, p + 1.8), (.34, p + 1.95), (.24, p + 2.05), (.42, p + 2.4), (.42, y2)], K, 8, smooth=False); s.hard(x - .3, x + .3, z - .3, z + .3, y2)
    s.box(-4.1, 4.1, y2, y2 + .4, za, zf - .4, K, ''); s.box(-4.5, 4.5, y2 + .4, y2 + .62, za, zf, k2, ''); s.hard(-4.5, 4.5, za, zf, y2 + .62, y2)
    for i in range(4): e = 1 + i * .72; s.box(-4.5 + e, 4.5 - e, y2 + .62 + i * .36, y2 + .98 + i * .36, za + e * .5, zf - e, K if i % 2 else k2)
    s.lathe(0, zf - 2.6, [(.42, p), (.42, p + .18), (.3, p + .24)], k2, 12); s.box(-.22, .22, p + .22, p + .62, zf - 2.95, zf - 2.2, K, bev=.08); s.ball((0, p + .72, zf - 2.95), .17, K)      # Nandi, resting before the shrine
    s.sign('F', zf + .1, 0, y2 + .72, 3.6, n + '|temple|'); s.flag(1.2, zc, y + 5.4, 3.2, None, 1.1, .6, False); lampstone(s, -W / 2 + 1.2, zf - .8, p, 3.4, K)
# ---------------------------------------------------------------- mosques
def crescent(s, x, y, z, h):
    s.tube((x, y, z), (x, y + h * .55, z), h * .035, GOLD, 6); s.ball((x, y + h * .2, z), h * .1, GOLD); P = [(x + sin(t) * h * .2, y + h * .76 - cos(t) * h * .2, z) for t in [math.radians(-140 + 280 * k / 9) for k in range(10)]]
    for k in range(9): r = h * .045 * sin((k + .5) / 9 * pi) + .008; s.tube(P[k], P[k + 1], r, GOLD, 5)
def dome(s, x, z, y, r, m, k=1.0, n=24): s.lathe(x, z, [(r * .92, y), (r * .92, y + r * .22), (r * 1.0, y + r * .24), (r * 1.07, y + r * (.24 + .28 * k)), (r * 1.04, y + r * (.24 + .52 * k)), (r * .9, y + r * (.24 + .8 * k)), (r * .66, y + r * (.24 + 1.05 * k)), (r * .36, y + r * (.24 + 1.24 * k)), (r * .13, y + r * (.24 + 1.38 * k)), (r * .05, y + r * (.24 + 1.52 * k))], m, n); crescent(s, x, y + r * (.22 + 1.5 * k), z, r * .7 + .3)
def mosque(s, W, D, n, v):
    wh, gr = mat(('#f3f3ec', '#eef2ea', '#f2ecd8')[v % 3]), mat(('#1f7a4a', '#11683e', '#2f8f63')[v % 3], 16, .45); mt = mat('#dedbd0', 5, .4); p, H = .45, 5.4; zb, zf = -D / 2, D / 2 - .8; zi = zf - 2.4
    s.block(-W / 2, W / 2, 0, p, zb, zf, mt); [s.block(-W * .3, W * .3, 0, p * (2 - i) / 3, zf, zf + .4 * (i + 1), mt) for i in range(2)]
    s.box(-W / 2, W / 2, p, H, zb, zi, wh); s.hard(-W / 2, W / 2, zb, zi, H); k = 5 if W > 13 else 3; w = W / k; c0 = .42
    for i in range(k):      # the arcade
        x0 = -W / 2 + i * w; mid = i == k // 2; a, b = x0 + c0 / 2 + .1, x0 + w - c0 / 2 - .1; s.arch(a, b, p + 2.2, p + (3.9 if mid else 3.5), H, zf - .5, zf, wh, 12, .45, gr)
        for x, e in ((x0 - .001, c0 / 2 + .1), (x0 + w - c0 / 2 - .1, c0 / 2 + .1)): s.box(x, x + e, p, H, zf - .5, zf, wh); s.hard(x, x + e, zf - .5, zf, H)
        s.on('F', zf, x0 + .2, x0 + w - .2, p + 4.1, p + 4.22, 0, .05, gr, skip=''); [s.box(x0 + e - .16, x0 + e + .16, p, p + .4, zf - .56, zf + .06, gr) for e in (.05, w - .05)]
        dx = x0 + w / 2; s.quad([(dx - .75, p, zi + .02), (dx + .75, p, zi + .02), (dx + .75, p + 2.5, zi + .02), (dx - .75, p + 2.5, zi + .02)], (0, 0, 1), mat('#4d3320', 16, .5)); s.arch(dx - .75, dx + .75, p + 2.5, p + 3.2, p + 3.3, zi, zi + .08, gr, 8, .4)
    for e in (-1, 1): s.box(e * W / 2 - (.0 if e > 0 else 0) - (.25 if e > 0 else 0), e * W / 2 + (.25 if e < 0 else 0), p, H, zi, zf - .5, wh)
    s.box(-W / 2 - .25, W / 2 + .25, H, H + .22, zb - .1, zf + .3, gr, ''); s.hard(-W / 2, W / 2, zb, zf, H + .22, H)
    for sd, c, a, b in (('F', zf, -W / 2, W / 2), ('L', -W / 2, zb, zf), ('R', W / 2, -zf, -zb), ('B', zb, -W / 2, W / 2)):      # parapet with crenels
        s.on(sd, c, a, b, H + .22, H + .7, -.18, 0, wh); N = max(3, round((b - a) / .62))
        for i in range(N): u = a + (b - a) * (i + .5) / N; q = s.nrm(sd); f = lambda t, y, d: (s.side(sd, c, t)[0] + q[0] * d, y, s.side(sd, c, t)[1] + q[2] * d); [s.quad([f(u - .2, H + .7, d), f(u + .2, H + .7, d), f(u + .2, H + .95, d), f(u, H + 1.25, d), f(u - .2, H + .95, d)], tuple(sg * g for g in q), wh) for d, sg in ((0, 1), (-.12, -1))]
    for sd, c, a, b in (('L', -W / 2, zb, zi), ('R', W / 2, -zi, -zb)):
        for i in range(max(1, round((b - a) / 3))): u = a + (b - a) * (i + .5) / max(1, round((b - a) / 3)); s.on(sd, c, u - .5, u + .5, p + 1.2, p + 3.2, 0, .03, mat('#2e6b52', 16, .15, 0, 40)); s.on(sd, c, u - .62, u + .62, p + 3.2, p + 3.36, 0, .22, gr, skip=''); s.on(sd, c, u - .6, u + .6, p + 1.08, p + 1.2, 0, .1, gr, skip='')
    r = min(W * .23, (zi - zb) * .42, 3.4); zc = (zb + zi) / 2 + .3; s.lathe(0, zc, [(r * 1.02, H + .22), (r * 1.02, H + 1.0), (r * .95, H + 1.04)], wh, 16, smooth=False); dome(s, 0, zc, H + 1.0, r, gr if v % 2 else mat('#f4f4ee', 16, .35), 1.05); s.hard(-r * .7, r * .7, zc - r * .7, zc + r * .7, H + 1 + r * 1.2, H)
    if W > 10: [dome(s, e * W * .34, zc, H + .22, r * .42, wh, 1.0, 14) for e in (-1, 1)]
    for e in (-1, 1):      # the two minarets
        x, z = e * (W / 2 - .1), zf - .15; h = H + 5.2; q = .62; s.lathe(x, z, [(q, 0), (q, H + .4), (q * 1.15, H + .5, gr), (q * 1.15, H + .7), (q * .82, H + .74), (q * .78, h), (q * 1.45, h + .3, gr), (q * 1.45, h + .42), (q * .1, h + .43)], wh, 8, smooth=False, a0=pi / 8); s.hard(x - q * .9, x + q * .9, z - q * .9, z + q * .9, h)
        for y in (H + 2.2, H + 3.9): s.lathe(x, z, [(q * .9, y), (q * .9, y + .14)], gr, 8, smooth=False, a0=pi / 8)
        s.ring(x, z, q * 1.36, q * 1.42, h + .42, h + 1.0, 0, tau, gr, 8); s.lathe(x, z, [(q * .5, h + .42), (q * .5, h + 1.9), (q * .75, h + 2.0)], wh, 8, smooth=False); dome(s, x, z, h + 1.9, q * .62, gr, 1.1, 12); [s.lathe(x + .55 * a, z, [(.05, h + 1.2), (.05, h + 1.21)], DARK, 6) for a in (-1, 1)]
    s.sign('F', zf, 0, p + 4.36, min(W * .42, 4.6), n + '|mosque|', .1, bezel=gr)
# ---------------------------------------------------------------- viharas
PANCH = [mat(c, 16, .75, 0, 230) for c in ('#1f56b0', '#f3c21c', '#c8242a', '#f6f4ee', '#ee7a18')]
def chakra(s, x, y, z, r, m=GOLD, n=24):
    for i in range(28): a, b = i / 28 * tau, (i + 1) / 28 * tau; s.quad([(x + sin(a) * r * .84, y + cos(a) * r * .84, z), (x + sin(b) * r * .84, y + cos(b) * r * .84, z), (x + sin(b) * r, y + cos(b) * r, z), (x + sin(a) * r, y + cos(a) * r, z)], (0, 0, 1), m)
    for i in range(n): a = i / n * tau; u, v = sin(a), cos(a); e = r * .022; s.quad([(x + v * e, y - u * e, z), (x + u * r * .86 + v * e, y + v * r * .86 - u * e, z), (x + u * r * .86 - v * e, y + v * r * .86 + u * e, z), (x - v * e, y + u * e, z)], (0, 0, 1), m)
    s.quad([(x + sin(k / 10 * tau) * r * .16, y + cos(k / 10 * tau) * r * .16, z + .004) for k in range(10)], (0, 0, 1), m)
def vihara(s, W, D, n, v):
    wh, bl, cr = mat('#f3f5f6'), mat('#1f5fae'), mat('#dcebf5'); p, H = .75, 4.6; zb, zf = -D / 2, D / 2 - 1.5; zi = zf - 2.6; mt = mat('#dcdad2', 5, .4)
    s.block(-W / 2, W / 2, 0, p, zb, zf, mt); [s.block(-1.9, 1.9, 0, p * (3 - i) / 4, zf, zf + .4 * (i + 1), mt) for i in range(3)]; pierced(s, 'F', zi, -W / 2, W / 2, p, H, [(-1.1, 1.1, p, p + 2.5), (-W / 2 + .8, -W / 2 + 2.0, p + .9, p + 2.3), (W / 2 - 2.0, W / 2 - .8, p + .9, p + 2.3)], wh, .25); [s.box(a, b, p, H, zb, zi - .25, wh) for a, b in ((-W / 2, -W / 2 + .25), (W / 2 - .25, W / 2))]; s.box(-W / 2, W / 2, p, H, zb, zb + .25, wh); s.hard(-W / 2, -1.1, zi - .3, zi, H); s.hard(1.1, W / 2, zi - .3, zi, H); s.hard(-W / 2, -W / 2 + .3, zb, zi, H); s.hard(W / 2 - .3, W / 2, zb, zi, H); s.hard(-W / 2, W / 2, zb, zb + .3, H)
    s.quad([(-W / 2 + .26, p + .2, zb + .27), (W / 2 - .26, p + .2, zb + .27), (W / 2 - .26, H - .2, zb + .27), (-W / 2 + .26, H - .2, zb + .27)], (0, 0, 1), mat('#f6e3b2', 16, .5, 0, 55)); s.box(-1.3, 1.3, p, p + .9, zb + .3, zb + 1.7, cr); s.lathe(0, zb + 1.0, [(.75, p + .9), (.8, p + 1.05), (.62, p + 1.2), (.4, p + 1.35), (.46, p + 1.7), (.3, p + 2.0), (.12, p + 2.08), (.21, p + 2.25), (.2, p + 2.42), (0, p + 2.6)], GOLD, 14)      # the seated Buddha, from afar
    for x in (-W / 2 + .45, -1.7, 1.7, W / 2 - .45): s.box(x - .3, x + .3, p, p + .35, zf - .9, zf - .3, bl); s.lathe(x, zf - .6, [(.24, p + .35), (.2, H - .7), (.3, H - .55), (.34, H - .3)], wh, 14); s.box(x - .36, x + .36, H - .3, H, zf - .96, zf - .24, bl, ''); s.hard(x - .28, x + .28, zf - .88, zf - .32, H)
    s.box(-W / 2 - .3, W / 2 + .3, H, H + .4, zb - .3, zf + .2, wh, ''); s.box(-W / 2 - .34, W / 2 + .34, H + .4, H + .52, zb - .34, zf + .24, bl, ''); s.hard(-W / 2, W / 2, zb, zf, H + .52, H); r = min(W * .27, 3.0); y0 = H + .52; zc = zf - .1
    n_ = 18; A = [math.radians(-118 + 236 * k / n_) for k in range(n_ + 1)]; f = lambda t, q, z: (sin(t) * q, y0 + r * .5 + cos(t) * q * (1.12 if cos(t) > 0 else 1), z)      # the horseshoe arch of the cave halls
    for t, u in zip(A, A[1:]):
        for q0, q1, m, e in ((r * .78, r, bl, 0), (r, r * 1.12, GOLD, .05)): s.quad([f(t, q0, zc + e), f(u, q0, zc + e), f(u, q1, zc + e), f(t, q1, zc + e)], (0, 0, 1), m)
        s.quad([f(t, r * 1.12, zc - .7), f(u, r * 1.12, zc - .7), f(u, r * 1.12, zc + .05), f(t, r * 1.12, zc + .05)], [(sin(t), cos(t), 0), (sin(u), cos(u), 0), (sin(u), cos(u), 0), (sin(t), cos(t), 0)], wh); s.quad([(0, y0 + r * .5, zc - .04), f(t, r * .8, zc - .04), f(u, r * .8, zc - .04)], (0, 0, 1), cr)
    s.box(-r * .72, r * .72, y0, y0 + r * .3, zc - .6, zc - .03, cr); chakra(s, 0, y0 + r * .62, zc + .02, r * .52); R_ = min(W * .3, (zi - zb) * .42); zd = (zb + zi) / 2
    s.lathe(0, zd, [(R_ * 1.12, y0), (R_ * 1.12, y0 + .4, bl), (R_ * 1.04, y0 + .42), (R_, y0 + .7), (R_ * .97, y0 + .7 + R_ * .3), (R_ * .8, y0 + .7 + R_ * .62), (R_ * .5, y0 + .7 + R_ * .86), (R_ * .2, y0 + .7 + R_ * .94)], wh, 26); y = y0 + .7 + R_ * .92; q = R_ * .2; s.box(-q, q, y, y + q * 1.3, zd - q, zd + q, GOLD, ''); s.tube((0, y + q, zd), (0, y + q * 5.4, zd), .05, GOLD, 6); [s.lathe(0, zd, [(q * k, y + q * h), (q * k * .9, y + q * (h + .25)), (.04, y + q * (h + .4))], GOLD, 14) for k, h in ((1.4, 2.0), (1.0, 3.0), (.6, 3.9))]; s.hard(-R_ * .7, R_ * .7, zd - R_ * .7, zd + R_ * .7, y0 + R_ * 1.2, y0)
    s.sign('F', zf - .3, 0, H + .02 - .98, 3.3, n + '|vihara|', .12); x = W / 2 - .35; s.flag(x, zf + .75, 0, 7.2, None, .01, .01)
    for i, c in enumerate(PANCH):
        for sg in (1, -1): s.quad([(x + .05 + .3 * i, 6.05, zf + .75 + .05 * sin(i)), (x + .35 + .3 * i, 6.0, zf + .75 + .05 * sin(i + 1)), (x + .35 + .3 * i, 7.0, zf + .75 + .05 * sin(i + 1)), (x + .05 + .3 * i, 7.05, zf + .75 + .05 * sin(i))], (0, 0, sg), c)
    s.bunting(-W / 2, W / 2, H - .1, zf + .1, PANCH, .3)
# ---------------------------------------------------------------- petrol pumps
def fuel(s, W, D, n, v):
    a, b = [('#c8202a', '#f4f4f2'), ('#1c4fa0', '#ee7a1c'), ('#0f7a45', '#f6d02a')][v % 3]; A, B2 = mat(a, 16, .35), mat(b, 16, .35); cw, cd = W * .62, min(9.5, D * .5); z1 = D / 2 - 1.0; z0 = z1 - cd; y = 5.0; s.pave(-W / 2, W / 2, -D / 2, D / 2 + 1.6)
    s.box(-cw / 2, cw / 2, y, y + .95, z0, z1, A, ''); s.hard(-cw / 2, cw / 2, z0, z1, y + .95, y); s.quad([(-cw / 2 + .1, y - .012, z0 + .1), (cw / 2 - .1, y - .012, z0 + .1), (cw / 2 - .1, y - .012, z1 - .1), (-cw / 2 + .1, y - .012, z1 - .1)], (0, -1, 0), mat('#f2f3f3', 16, .5))
    for sd, c, u, v_ in (('F', z1, -cw / 2, cw / 2), ('L', -cw / 2, z0, z1), ('R', cw / 2, -z1, -z0), ('B', z0, -cw / 2, cw / 2)): s.on(sd, c, u, v_, y, y + .2, 0, .03, B2, skip=''); s.on(sd, c, u, v_, y + .72, y + .8, 0, .03, B2, skip='')
    s.sign('F', z1, 0, y + .22, 2.5 if n == 'Petrol Pump' else 3.4, ('पेट्रोल पंप' if n == 'Petrol Pump' else n) + '|fuel|', .06, back=False); IX = (-cw * .27, cw * .27); zc = (z0 + z1) / 2
    for i in range(3):
        for j in range(2): x, z = -cw * .36 + cw * .36 * i, z0 + cd * (.27 + .46 * j); s.quad([(x - .55, y - .03, z - .22), (x + .55, y - .03, z - .22), (x + .55, y - .03, z + .22), (x - .55, y - .03, z + .22)], (0, -1, 0), LAMP)
    for x in IX:
        s.block(x - .55, x + .55, 0, .17, zc - 3.1, zc + 3.1, KERB)
        for z in (zc - 2.55, zc + 2.55): s.box(x - .22, x + .22, .17, y, z - .22, z + .22, mat('#e9ecee', 16, .35)); s.box(x - .25, x + .25, .17, 1.2, z - .25, z + .25, B2); s.hard(x - .25, x + .25, z - .25, z + .25, y)
        for z in (zc - 1.05, zc + 1.05):      # a pump: cabinet, screens, nozzles in their holsters, hoses
            s.box(x - .27, x + .27, .17, 1.95, z - .42, z + .42, A, bev=.03); s.box(x - .29, x + .29, 1.95, 2.2, z - .46, z + .46, B2, '', .03); s.hard(x - .29, x + .29, z - .46, z + .46, 2.2)
            for sg in (-1, 1): X = x + sg * .275; N = (sg, 0, 0); s.quad([(X, 1.35, z - .3), (X, 1.35, z + .3), (X, 1.8, z + .3), (X, 1.8, z - .3)], N, mat('#0d1412', 16, .15, 0, 210)); s.quad([(X + sg * .004, 1.5, z - .2), (X + sg * .004, 1.5, z + .2), (X + sg * .004, 1.68, z + .2), (X + sg * .004, 1.68, z - .2)], N, mat('#9ef0b8', 16, .4, 0, 80)); s.quad([(X, .35, z - .32), (X, .35, z + .32), (X, 1.2, z + .32), (X, 1.2, z - .32)], N, mat('#f0f1f1', 16, .4))
            for sg in (-1, 1): zz = z + sg * .5; s.box(x - .05, x + .05, 1.0, 1.32, zz - .07, zz + .05, DARK, '', .015); P = [(x, 1.1, zz), (x, .62, zz + sg * .12), (x, .42, zz + sg * .02), (x, .8, z + sg * .44), (x, 1.9, z + sg * .44)]; [s.tube(p, q, .018, DARK, 5) for p, q in zip(P, P[1:])]
    ow, od, oh = W * .5, D * .24, 3.3; zb = -D / 2 + .3; x0 = -W * .32; s.box(x0, x0 + ow, 0, oh, zb, zb + od, mat('#f1f1ee')); s.hard(x0, x0 + ow, zb, zb + od, oh); s.wall('F', zb + od + .02, x0, x0 + ow, 0, [(3.2, ['glassfront', 'office', 'glassfront', 'door_home'])], '#f1f1ee', 3); s.box(x0 - .4, x0 + ow + .4, oh, oh + .55, zb, zb + od + .9, A, ''); s.hard(x0 - .4, x0 + ow + .4, zb, zb + od + .9, oh + .55, oh); s.sign('F', zb + od + .9, x0 + ow * .5, oh + .02, 2.4, 'कार्यालय|gov|Office · Free Air', .06, back=False)
    x = -W / 2 + 1.1; z = D / 2 - .9; s.box(x - .8, x + .8, 0, .3, z - .3, z + .3, 'conc'); s.box(x - .62, x + .62, .3, 5.6, z - .16, z + .16, A, bev=.03); s.hard(x - .8, x + .8, z - .3, z + .3, 5.6); s.quad([(x - .5, 1.7, z + .17), (x + .5, 1.7, z + .17), (x + .5, 5.2, z + .17), (x - .5, 5.2, z + .17)], (0, 0, 1), mat('#f7f8f8', 16, .4, 0, 40))
    for i, k in enumerate(('पेट्रोल|fuel| ', 'डिझेल|fuel| ', 'CNG|fuel| ')): s.sign('F', z + .17, x, 4.5 - i * .75, .92, k, .03, back=False)
    x = W * .3; s.box(x - .3, x + .3, 0, 1.35, -D / 2 + 4.6, -D / 2 + 5.0, B2, bev=.04); s.hard(x - .3, x + .3, -D / 2 + 4.6, -D / 2 + 5.0, 1.35); s.box(W / 2 - 3.0, W / 2 - .3, 0, 2.6, zb, zb + 2.4, mat('#dfe6ea')); s.hard(W / 2 - 3.0, W / 2 - .3, zb, zb + 2.4, 2.6); s.sign('F', zb + 2.4, W / 2 - 1.65, 1.95, 1.7, 'प्रसाधनगृह|gov|Toilets', .05, back=False); [s.on('F', zb + 2.4, W / 2 - 1.65 + e - .4, W / 2 - 1.65 + e + .4, 0, 1.9, 0, .03, mat('#4b6f8a', 16, .5)) for e in (-.65, .65)]
    s.block(-W / 2, W / 2, 0, 1.6, -D / 2, -D / 2 + .15, mat('#e8e6de')); s.on('F', -D / 2 + .15, -W / 2, W / 2, 1.2, 1.4, 0, .01, A)
# ---------------------------------------------------------------- gates and walls
TRI = [mat(c, 16, .75, 0, 230) for c in ('#f08424', '#f5f5f2', '#18803a')]; TWO_ = [('#efe4cc', '#a3452c'), ('#e9d3b0', '#7a2f22'), ('#dfe7ee', '#27507e'), ('#f0ead8', '#2f6b46'), ('#f2d9c4', '#8c3b4a'), ('#e7e2d6', '#5a5148')]
def iron_gate(s, x, z, w, h, sg, col='iron'):      # one leaf, standing open into the yard
    P = lambda t, y: (x + sg * .12, y, z - .1 - t); fr = [(0, .12, w, .12), (0, h, w, h), (0, .12, 0, h), (w, .12, w, h), (0, h * .5, w, h * .5)]
    for a, b, c, d in fr: s.tube(P(a, b), P(c, d), .028, col, 5)
    DET[0] = 1
    for k in range(1, round(w / .16)): t = k * .16; [s.quad([P(t - .012, .12), P(t + .012, .12), P(t + .012, h + .1), P(t - .012, h + .1)], (e, 0, 0), col) for e in (1, -1)]
    DET[0] = 0; s.hard(x + sg * .12 - .05, x + sg * .12 + .05, z - .1 - w, z - .1, h)
def gate(s, w, n, style, g, wall, v):
    a, b = TWO_[v % len(TWO_)]; A, B_ = mat(a), mat(b); H = {'college': 5.4, 'hospital': 5.0, 'school': 4.0, 'gov': 4.4, 'park': 4.2, 'lawn': 5.6, 'midc': 5.6}[style]; pw = {'college': 1.0, 'school': .62, 'park': .9, 'lawn': 1.3}.get(style, .8); X = w / 2 - pw / 2
    if style == 'midc':
        for e in (-1, 1): [s.tube((e * X + d, 0, c), (e * X + d, H + 1.2, c), .06, STEEL, 6) for d in (-.3, .3) for c in (-.3, .3)]; [s.tube((e * X - .3, k * .8, .3), (e * X + .3, k * .8 + .8, .3), .03, STEEL, 4) for k in range(8)]; s.box(e * X - .5, e * X + .5, 0, .6, -.5, .5, 'conc', bev=.04); s.hard(e * X - .4, e * X + .4, -.4, .4, H + 1)
        for y in (H, H + 1.2): [s.tube((-X, y, c), (X, y, c), .06, STEEL, 6) for c in (-.3, .3)]
        K = 10; [s.tube((-X + 2 * X * k / K, H + 1.2 * (k % 2), .3), (-X + 2 * X * (k + 1) / K, H + 1.2 * ((k + 1) % 2), .3), .035, STEEL, 4) for k in range(K)]; bw = min(6.0, w * .62); s.sign('F', .34, 0, H, bw, f'{n}|gov|महाराष्ट्र' if n.startswith('MIDC') else f'{n}|gov| ', .06)
    elif style == 'park':
        for e in (-1, 1): s.lathe(e * X, 0, [(.52, 0), (.52, .4), (.42, .46), (.38, 3.0), (.5, 3.1), (.5, 3.3), (.3, 3.4), (.34, 3.7), (0, 4.1)], A, 16); s.hard(e * X - .4, e * X + .4, -.4, .4, 3.6)
        P = [(-X + 2 * X * k / 12, 3.1 + 1.3 * sin(k / 12 * pi)) for k in range(13)]
        for y0, r in ((0, .05), (.62, .05)): [s.tube((p[0], p[1] + y0, 0), (q[0], q[1] + y0, 0), r, 'dgreen', 6) for p, q in zip(P, P[1:])]
        [s.tube((p[0], p[1], 0), (p[0], p[1] + .62, 0), .02, 'dgreen', 4) for p in P[1:-1]]; bw = min(4.2, w * .6); s.sign('F', 0, 0, 4.34 - bw * .1, bw, f'{n}|place|नगर परिषद, यवतमाळ', .1); [iron_gate(s, e * (X - .5), 0, X - .7, 1.7, e, 'dgreen') for e in (-1, 1)]
    elif style == 'lawn':
        P1, G1, R1 = mat('#f6ecd8'), GOLD, mat('#b3203c', 16, .8, 0, 230)
        for e in (-1, 1): s.box(e * X - pw / 2, e * X + pw / 2, 0, H, -.6, .6, P1); s.hard(e * X - pw / 2, e * X + pw / 2, -.6, .6, H); s.on('F', .6, e * X - .42, e * X + .42, .6, H - 1.2, 0, .06, R1, skip=''); s.on('F', .6, e * X - .34, e * X + .34, .75, H - 1.35, .06, .08, P1, skip=''); [s.box(e * X - pw / 2 - o, e * X + pw / 2 + o, y0, y1, -.6 - o, .6 + o, G1, '') for y0, y1, o in ((0, .35, .08), (H - .9, H - .75, .06), (H, H + .22, .16))]; s.lathe(e * X, 0, [(.5, H + .22), (.62, H + .5), (.5, H + .9), (.2, H + 1.15), (.24, H + 1.3), (0, H + 1.8)], G1, 14)
        s.arch(-X + pw / 2, X - pw / 2, H - 2.0, H - .7, H, -.45, .45, P1, 14, .2, G1); s.box(-X + pw / 2, X - pw / 2, H, H + .22, -.6, .6, G1, ''); bw = min(5.2, w * .6); s.sign('F', .45, 0, H + .3, bw, f'{n}|hall|', .1); s.bunting(-X + pw / 2, X - pw / 2, H - .75, .5, [mat('#f39a12', 16, .8), mat('#f6d02a', 16, .8), R1], .5, 0, .3)
        for e in (-1, 1):
            for k in range(5): t = k / 4; s.quad([(e * (X - pw / 2), H - .8, .47), (e * (X - pw / 2 - .9 * (1 - t) - .1), H - .8, .47), (e * (X - pw / 2 - .7 * (1 - t) ** 2 - .05), H - 2.2 - t, .47)], (0, 0, 1), R1) if k == 0 else 0
    else:
        o = .06; T = H - (1.35 if style in ('college', 'hospital', 'gov') else 1.0)
        for e in (-1, 1):
            s.box(e * X - pw / 2, e * X + pw / 2, 0, H, -.42, .42, A); s.hard(e * X - pw / 2, e * X + pw / 2, -.42, .42, H); s.box(e * X - pw / 2 - o, e * X + pw / 2 + o, 0, .7, -.48, .48, GRAN); s.box(e * X - pw / 2 - .1, e * X + pw / 2 + .1, H, H + .14, -.52, .52, B_, ''); s.on('F', .42, e * X - pw * .28, e * X + pw * .28, 1.0, T - .4, 0, .04, B_, skip=''); s.on('F', .42, e * X - pw * .2, e * X + pw * .2, 1.12, T - .52, .04, .05, A, skip=''); s.lathe(e * X, 0, [(.12, H + .14), (.12, H + .3), (.24, H + .42), (.26, H + .56), (.14, H + .74), (0, H + .8)], LAMP, 10)
            iron_gate(s, e * (X - pw / 2 - .05), 0, min(2.6, X - pw / 2 - .1), min(2.3, H - 1.8), e)
        if style == 'school':
            P = [(-X + 2 * X * k / 10, H + .1 + .9 * sin(k / 10 * pi)) for k in range(11)]; [s.tube((p[0], p[1], 0), (q[0], q[1], 0), .05, STEEL, 6) for p, q in zip(P, P[1:])]; s.tube((-X, H - .55, 0), (X, H - .55, 0), .05, STEEL, 6); bw = min(4.6, w * .66); s.sign('F', .02, 0, H - .45, bw, f'{n}|school|', .1)
        else:
            s.box(-X + pw / 2, X - pw / 2, T, H, -.34, .34, A, ''); s.hard(-X + pw / 2, X - pw / 2, -.34, .34, H, T); [s.box(-X + pw / 2, X - pw / 2, y0, y1, -.4, .4, B_, '') for y0, y1 in ((T, T + .12), (H - .02, H + .12))]; bw = min(6.2, (w - 2 * pw) * .78, (H - T - .2) * 5); s.sign('F', .34, 0, T + .16, bw, f'{n}|{ {"college": "school", "hospital": "hospital"}.get(style, "gov") }|' + ('यवतमाळ' if style == 'college' else ''), .08, back=False)
            if style in ('college', 'hospital', 'gov'): s.box(-1.4, 1.4, H + .12, H + .62, -.3, .3, A); s.quad([(-1.4, H + .62, .3), (1.4, H + .62, .3), (0, H + 1.15, .3)], (0, 0, 1), A); s.quad([(-1.4, H + .62, -.3), (1.4, H + .62, -.3), (0, H + 1.15, -.3)], (0, 0, -1), A); [s.quad([(0, H + 1.15, -.3), (0, H + 1.15, .3), (e * 1.4, H + .62, .3), (e * 1.4, H + .62, -.3)], (e * .35, .94, 0), B_) for e in (-1, 1)]
    for sd, L in zip((-1, 1), wall or (0, 0)):      # the wall to both sides
        if not L: continue
        x0, x1 = sorted((sd * w / 2, sd * (w / 2 + L)))
        if style == 'park':
            s.block(x0, x1, 0, .5, -.12, .12, A); s.rail(x0, 0, x1, 0, 1.15, '#2f5d46', .5); s.hard(x0, x1, -.04, .04, 1.65, .5); [s.block(x - .16, x + .16, 0, 1.75, -.18, .18, A) for x in np.arange(x0 + .2, x1 + .01, 4)]
        else:
            s.block(x0, x1, 0, 1.75, -.11, .11, A); s.box(x0, x1, 1.75, 1.85, -.17, .17, B_, ''); s.on('F', .11, x0, x1, 0, .45, 0, .015, B_, skip=''); [s.box(x - .17, x + .17, 0, 1.98, -.19, .19, A) for x in np.arange(x0 + .2, x1 + .01, 3.4)]
        if sd > 0 and L >= 6 and style in ('college', 'school', 'gov', 'hospital'): s.block(w / 2 + 2.0, w / 2 + 3.2, 0, .3, -1.6, -.4, 'conc'); s.flag(w / 2 + 2.6, -1.0, .3, 8.2, TRI, 1.5, 1.0)
def board(s, w, n, line):
    h = w * 102 / 512
    for e in (-1, 1): s.box(e * (w / 2 - .25) - .09, e * (w / 2 - .25) + .09, 0, 1.5 + h, -.09, .09, mat('#e8e6de')); s.hard(e * (w / 2 - .25) - .1, e * (w / 2 - .25) + .1, -.1, .1, 1.5 + h)
    s.box(-w / 2, w / 2, 1.4, 1.62 + h, -.07, .07, mat('#7a1a1a', 16, .5), '', .02); s.hard(-w / 2, w / 2, -.08, .08, 1.62 + h, 1.4); s.sign('F', .07, 0, 1.5, w - .12, f'{n}|gov|{line}', .015, back=False); s.sign('B', -.07, 0, 1.5, w - .12, f'{n}|gov|{line}', .015, back=False); s.box(-w / 2 - .15, w / 2 + .15, 1.62 + h, 1.72 + h, -.35, .35, mat('#a03a26', 13), '')
def chowk(s, n, en):
    for e in (-1, 1): s.post(e * 1.2, 0, 0, 3.0, .05, STEEL)
    s.box(-1.5, 1.5, 2.3, 3.0, -.05, .05, mat('#0b6a3a', 16, .4), '', .015); s.sign('F', .05, 0, 2.37, 2.86, f'{n}|chowk|{en}', .012, back=False); s.sign('B', -.05, 0, 2.37, 2.86, f'{n}|chowk|{en}', .012, back=False)
# ---------------------------------------------------------------- statues
def flesh(s, chains, m, at=(0, 0, 0), k=1., vox=.03, faces=5200, soft=5):
    """bronze: tapering limbs joined into one skin (voxel remesh, smoothing), chains = [[(x, y, z, r)…]…]"""
    B3 = lambda q: (q[0], -q[2], q[1]); b = MeshB()
    for c in chains:
        for p, q in zip(c, c[1:]): b.tube(B3(p), B3(q), p[3], 'm', 10, q[3])
        for p in c: b.sphere(B3(p), p[3], p[3], p[3], 'm', 12, 8)
    me = bpy.data.meshes.new('f'); me.from_pydata(b.v, [], b.f); o = bpy.data.objects.new('f', me); bpy.context.collection.objects.link(o); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = vox; q = o.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = soft; ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); n = len(ev.to_mesh().polygons) * 2; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, faces / n)
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = [(at[0] + v.co[0] * k, at[1] + v.co[2] * k, at[2] - v.co[1] * k) for v in ev.vertices]; N = [(v.normal[0], v.normal[2], -v.normal[1]) for v in ev.vertices]
    for p in ev.polygons: s.quad([V[i] for i in p.vertices], [N[i] for i in p.vertices], m)
    bpy.data.objects.remove(o)
def pedestal(s, r, h, n, line, w=2.2, d=2.2):
    g, red = mat('#4b4744', 16, .22), mat('#6d3a30', 16, .3); s.lathe(0, 0, [(r, 0), (r, .22), (r - .5, .22), (r - .5, .44), (r - 1.0, .44), (0, .441)], red, 8, smooth=False, a0=pi / 8); s.hard(-r * .8, r * .8, -r * .8, r * .8, .22); s.hard(-r * .55, r * .55, -r * .55, r * .55, .44)
    s.box(-w / 2 - .2, w / 2 + .2, .44, .8, -d / 2 - .2, d / 2 + .2, g, '', .03); s.box(-w / 2, w / 2, .8, h - .25, -d / 2, d / 2, g); s.box(-w / 2 - .16, w / 2 + .16, h - .25, h, -d / 2 - .16, d / 2 + .16, red, '', .03); s.hard(-w / 2 - .1, w / 2 + .1, -d / 2 - .1, d / 2 + .1, h); s.sign('F', d / 2, 0, 1.25, w * .92, f'{n}|{line}', .02, back=False); s.bunting(-w / 2, w / 2, h - .28, d / 2 + .18, [mat('#f39a12', 16, .8), mat('#f6d02a', 16, .8)], .25, 14, .18)
    for k in range(8):      # a chain fence with bollards, plants between
        a = pi / 8 + k / 8 * tau; b = a + tau / 8; R1 = r - .14; x, z = sin(a) * R1, cos(a) * R1; s.lathe(x, z, [(.07, .22), (.07, .9), (.1, .95), (0, 1.05)], GOLD, 8)
        if k != 7: P = [(sin(a) * R1 + (sin(b) - sin(a)) * R1 * t, .86 - .7 * t * (1 - t), cos(a) * R1 + (cos(b) - cos(a)) * R1 * t) for t in np.linspace(0, 1, 6)]; [s.tube(p, q, .014, STEEL, 4) for p, q in zip(P, P[1:])]
def shivaji(s, r, n):
    h = 3.0; pedestal(s, r, h, n, 'chowk|छत्रपती शिवाजी महाराज', 1.9, 3.4); s.box(-.62, .62, h, h + .1, -1.45, 1.45, BRONZE, ''); z = lambda *p: tuple((q[2] if len(q) > 3 else 0, q[1], q[0], q[-1]) for q in p); k = 1.3
    # the horse steps out along z; (forward, up, side, radius)
    H_ = [z((-.92, 1.42, 0, .33), (-.45, 1.36, 0, .37), (.05, 1.33, 0, .37), (.5, 1.42, 0, .34), (.68, 1.5, 0, .28)), z((.6, 1.55, 0, .27), (.86, 1.86, 0, .2), (1.04, 2.16, 0, .155), (1.12, 2.34, 0, .13)), z((1.08, 2.36, 0, .135), (1.3, 2.2, 0, .115), (1.5, 2.0, 0, .08), (1.58, 1.9, 0, .072)), z((1.05, 2.44, .07, .045), (1.06, 2.6, .09, .012)), z((1.05, 2.44, -.07, .045), (1.06, 2.6, -.09, .012)),
          z((-.95, 1.3, .16, .24), (-.86, .98, .19, .15), (-1.06, .66, .19, .08), (-1.0, .34, .19, .055), (-.94, .12, .19, .062), (-.9, .03, .19, .075)), z((-.95, 1.3, -.16, .24), (-1.05, .98, -.19, .15), (-1.3, .7, -.19, .08), (-1.32, .36, -.19, .055), (-1.24, .12, -.19, .062), (-1.2, .03, -.19, .075)), z((.52, 1.2, .16, .2), (.55, .88, .17, .11), (.56, .56, .17, .07), (.55, .28, .17, .05), (.57, .1, .17, .06), (.6, .03, .17, .07)), z((.55, 1.22, -.16, .2), (.86, 1.02, -.17, .115), (1.08, .86, -.17, .075), (1.0, .6, -.17, .05), (.9, .5, -.17, .062)),
          z((-1.2, 1.55, 0, .07), (-1.42, 1.45, 0, .09), (-1.56, 1.1, 0, .1), (-1.55, .72, 0, .06), (-1.5, .5, 0, .02)), *[z((.62 + .1 * i, 1.8 + .13 * i, 0, .09), (.55 + .1 * i, 1.66 + .13 * i, .1, .045)) for i in range(5)]]
    R_ = [z((-.1, 1.78, 0, .24), (-.12, 2.05, 0, .2), (-.08, 2.32, 0, .235), (-.05, 2.46, 0, .16)), z((-.04, 2.5, 0, .085), (-.02, 2.66, 0, .09)), z((0, 2.74, 0, .125), (.03, 2.68, 0, .11), (.1, 2.58, 0, .05), (.12, 2.5, 0, .02)), z((-.02, 2.85, .0, .15), (-.06, 2.95, 0, .13), (-.12, 3.02, 0, .06)), z((.06, 2.94, 0, .05), (.06, 3.12, 0, .02), (.0, 3.2, 0, .008)),
          *[z((-.05, 1.8, sg * .16, .17), (.28, 1.62, sg * .4, .125), (.16, 1.22, sg * .43, .08), (.12, 1.02, sg * .43, .065), (.3, .96, sg * .43, .05)) for sg in (1, -1)], z((-.06, 2.4, .24, .1), (.12, 2.2, .36, .08), (.42, 2.1, .16, .055), (.5, 2.1, .1, .05)), z((-.06, 2.42, -.24, .1), (.06, 2.62, -.42, .08), (.3, 2.86, -.46, .058), (.36, 2.92, -.46, .055)), z((-.2, 2.42, .12, .1), (-.42, 2.0, .15, .12), (-.62, 1.72, .16, .06)), z((-.2, 2.42, -.12, .1), (-.42, 2.0, -.15, .12), (-.62, 1.72, -.16, .06)), z((-.3, 1.72, .28, .1), (-.02, 1.6, .37, .06), (.2, 1.72, .28, .1)), z((-.3, 1.72, -.28, .1), (-.02, 1.6, -.37, .06), (.2, 1.72, -.28, .1))]
    flesh(s, H_, BRONZE, (0, h + .08, 0), k, .028, 6500); flesh(s, R_, BRONZE, (0, h + .08, 0), k, .022, 6000, 4); P = lambda f, y, x: (x * k, h + .08 + y * k, f * k); s.tube(P(.3, 2.86, -.46), P(.98, 3.62, -.42), .03, GOLD, 6, .008); s.tube(P(.28, 2.93, -.56), P(.38, 2.85, -.36), .02, GOLD, 5); [s.tube(P(.5, 2.1, .08), P(1.42, 2.04, sg * .09), .012, BRONZE, 4) for sg in (1, -1)]; s.hard(-.55, .55, -1.7, 1.9, h + 3.3, h)
    for x in (-r * .62, r * .5): s.flag(x, -r * .6, .44, 6.8, None, 1.1, .75)
def ambedkar(s, r, n):
    h = 2.6; pedestal(s, r, h, n, 'vihara|भारतीय संविधानाचे शिल्पकार', 1.8, 1.8); k = 1.72; y = h
    C_ = [[(.11, .06, .06, .075), (.11, .12, 0, .07), (.11, .5, 0, .085), (.1, .9, 0, .115)], [(-.11, .06, .06, .075), (-.11, .12, 0, .07), (-.11, .5, 0, .085), (-.1, .9, 0, .115)], [(.11, .05, .17, .05), (.11, .06, 0, .06)], [(-.11, .05, .17, .05), (-.11, .06, 0, .06)], [(0, .82, 0, .2), (0, 1.0, 0, .185), (0, 1.25, 0, .195), (0, 1.38, -.01, .16)], [(.16, 1.38, 0, .09), (-.16, 1.38, 0, .09)], [(0, 1.44, 0, .062), (0, 1.55, 0, .06)], [(0, 1.62, .02, .1), (0, 1.68, 0, .108), (0, 1.58, .05, .075)],
          [(.21, 1.36, 0, .082), (.3, 1.12, .0, .066), (.24, .94, .16, .05), (.2, .93, .2, .05)], [(-.2, 1.38, 0, .082), (-.3, 1.3, .2, .064), (-.32, 1.36, .46, .048), (-.32, 1.38, .54, .045), (-.32, 1.4, .68, .016)], [(.17, .8, .08, .06), (.15, .62, .1, .05)], [(-.17, .8, .08, .06), (-.15, .62, .1, .05)]]
    flesh(s, C_, BRONZE, (0, y, 0), k, .017, 7000, 3); Q = lambda a, b, c: (a * k, y + b * k, c * k); s.box(.17 * k, .3 * k, y + .9 * k, y + 1.12 * k, .14 * k, .2 * k, mat('#1f4fa0', 16, .4), '', .01)
    for sg in (-1, 1): [s.tube(Q(sg * .042 + .03 * sin(t), 1.66 + .026 * cos(t), .112), Q(sg * .042 + .03 * sin(t + tau / 8), 1.66 + .026 * cos(t + tau / 8), .112), .007, DARK, 4) for t in [i / 8 * tau for i in range(8)]]; s.tube(Q(sg * .072, 1.665, .11), Q(sg * .1, 1.67, 0), .006, DARK, 4)
    s.hard(-.6, .6, -.5, .6, y + 3, y); [s.flag(x, -r * .6, .44, 6.6, None, .01, .01) for x in (-r * .75,)]
    for i, c in enumerate(PANCH): x = -r * .75; [s.quad([(x + .05 + .26 * i, 6.0, -r * .6), (x + .31 + .26 * i, 5.96, -r * .6), (x + .31 + .26 * i, 6.86, -r * .6), (x + .05 + .26 * i, 6.9, -r * .6)], (0, 0, sg), c) for sg in (1, -1)]
# ---------------------------------------------------------------- stations
def coach(s, x0, L, z, kind=0):
    """a vehicle of the narrow gauge line, 2.1 m wide, standing along x"""
    A, B2 = (mat('#1d4f9c', 16, .42), mat('#f0dfb0', 16, .45)) if kind == 0 else (mat('#7c2320', 16, .4), mat('#f2c23a', 16, .45)); w, y0, y1 = 1.05, .82, 2.75; x1 = x0 + L; s.box(x0, x1, y0, y1, z - w, z + w, A, '', .03); s.hard(x0, x1, z - w, z + w, 3.2)
    n = 9
    for k in range(n): t, u = -pi / 2 + pi * k / n, -pi / 2 + pi * (k + 1) / n; f = lambda q, x: (x, y1 + cos(q) * .42, z + sin(q) * (w + .05)); s.quad([f(t, x0), f(u, x0), f(u, x1), f(t, x1)], [(0, cos(t), sin(t)), (0, cos(u), sin(u)), (0, cos(u), sin(u)), (0, cos(t), sin(t))], mat('#c9cccb', 16, .5, .3)); [s.quad([(x, y1, z), f(t, x), f(u, x)], (e, 0, 0), A) for x, e in ((x0, -1), (x1, 1))]
    for sg in (-1, 1):
        sd = 'F' if sg > 0 else 'B'; c = z + sg * w; lo, hi = (x0, x1) if sg > 0 else (-x1, -x0); s.on(sd, c, lo, hi, 1.62, 1.72, 0, .015, B2); s.on(sd, c, lo, hi, 2.44, 2.54, 0, .015, B2)
        if kind == 0:
            m = round((L - 1.8) / .95)
            for i in range(m): a = lo + .95 + (hi - lo - 1.9) * i / m; s.on(sd, c, a + .1, a + .78, 1.76, 2.4, 0, .02, mat('#11161a', 16, .2, 0, 45)); [s.on(sd, c, a + .1, a + .78, y, y + .02, .02, .035, STEEL) for y in (1.92, 2.08, 2.24)]
            [s.on(sd, c, a, a + .7, .86, 2.6, 0, .03, mat('#163f7e', 16, .45)) for a in (lo + .12, hi - .82)]
        else: s.on(sd, c, lo + L * .62, lo + L * .82, 1.75, 2.45, 0, .02, mat('#11161a', 16, .15, 0, 210)); [s.on(sd, c, a, a + .5, 1.0, 1.55, 0, .02, DARK) for a in np.arange(lo + .5, lo + L * .58, .62)]; s.sign(sd, c, (lo + hi) / 2 - L * .12, 1.78, 2.6, 'शकुंतला एक्सप्रेस|rail|Yavatmal – Murtijapur', .025, back=False)
    for x in (x0 + L * .2, x1 - L * .2):
        s.box(x - .95, x + .95, .3, .62, z - .62, z + .62, DARK)
        for d in (-.55, .55):
            for sg in (-1, 1): P = [(x + d + sin(t) * .34, .42 + cos(t) * .34, z + sg * .52) for t in [i / 14 * tau for i in range(14)]]; s.quad(P, (0, 0, sg), mat('#3a3330', 16, .6, .5)); s.quad(P, (0, 0, -sg), mat('#3a3330', 16, .6, .5))
    s.box(x0 - .28, x1 + .28, .62, .8, z - .3, z + .3, DARK, '')
def nameplate(s, x, z, w=3.6):
    for e in (-1, 1): s.box(x + e * w * .42 - .08, x + e * w * .42 + .08, .4, 2.0, z - .08, z + .08, 'conc')
    s.box(x - w / 2 - .06, x + w / 2 + .06, 1.55, 1.72 + w * .2, z - .06, z + .06, mat('#f2c21a', 16, .5), '', .015); s.hard(x - w / 2, x + w / 2, z - .1, z + .1, 1.72 + w * .2); [s.sign(sd, c, t, 1.62, w, 'यवतमाळ|rail|YAVATMAL · यवतमाल', .012, back=False) for sd, c, t in (('F', z + .06, x), ('B', z - .06, -x))]
def rail_old(s, W, D, gap):
    st, tr, tl = mat('#d9b98a', 7, .85), mat('#7c2f22'), 'tile'; z0, z1 = -D / 2, -D / 2 + 4.4; s.block(-W / 2, W / 2, 0, .42, z0, z1, GRAN); s.quad([(-W / 2 + .3, .43, z0 + .3), (W / 2 - .3, .43, z0 + .3), (W / 2 - .3, .43, z1), (-W / 2 + .3, .43, z1)], (0, 1, 0), 'pave'); bx, bz0, bz1, H = 11.5, z1, z1 + 6.2, 4.0
    for sd, c, a, b in (('F', bz1, -bx, bx), ('B', bz0, -bx, bx)):
        n = 7; hl = []
        for i in range(n): m = a + (b - a) * (i + .5) / n; hl.append((m - .55, m + .55, .42, 2.6) if i in (1, 3, 5) else (m - .5, m + .5, 1.2, 2.6))
        pierced(s, sd, c, a, b, 0, H, hl, st, .35)
        for a0, b0, lo, hi in hl: famous.window(s, sd, c, a0, b0, lo, hi) if lo > 1 else famous.door(s, sd, c, a0, b0, hi, lo); s.on(sd, c, a0 - .2, b0 + .2, hi + .02, hi + .3, 0, .08, tr, skip='')
    [s.box(x, x + .35, 0, H, bz0 + .35, bz1 - .35, st) for x in (-bx, bx - .35)]; s.hard(-bx, bx, bz0, bz1, H); mid = (bz0 + bz1) / 2; e = .7; hr = 2.3
    s.quad([(-bx - e, H - .1, bz1 + e), (bx + e, H - .1, bz1 + e), (bx + e, H + hr, mid), (-bx - e, H + hr, mid)], (0, .82, .57), tl); s.quad([(-bx - e, H - .1, bz0 - e), (bx + e, H - .1, bz0 - e), (bx + e, H + hr, mid), (-bx - e, H + hr, mid)], (0, .82, -.57), tl); s.box(-bx - e, bx + e, H + hr - .06, H + hr + .08, mid - .14, mid + .14, 'terra', '')
    for x, sg in ((-bx, -1), (bx, 1)): s.quad([(x, H, bz0), (x, H, bz1), (x, H + hr - .1, mid)], (sg, 0, 0), st)
    yv = 3.1; s.quad([(-bx, yv + .5, bz0 - .02), (bx, yv + .5, bz0 - .02), (bx, yv - .1, z0 + 1.0), (-bx, yv - .1, z0 + 1.0)], (0, .97, -.2), 'rust'); s.quad([(-bx, yv + .47, bz0 - .02), (bx, yv + .47, bz0 - .02), (bx, yv - .13, z0 + 1.0), (-bx, yv - .13, z0 + 1.0)], (0, -1, 0), 'rust')
    for i in range(7): x = -bx + .4 + (2 * bx - .8) * i / 6; s.post(x, z0 + 1.2, .42, yv, .07, tr, True, 8); [s.tube((x, yv - .55, z0 + 1.2), (x + d, yv - .06, z0 + 1.2), .03, tr, 4) for d in (-.5, .5)]
    s.sign('F', bz1, 0, H - 1.0, 4.4, 'यवतमाळ रेल्वे स्थानक|rail|Yavatmal Railway Station', .1); [nameplate(s, x, z0 + 1.6) for x in (-W / 2 + 6, W / 2 - 6)]; s.lathe(-6.5, z0 + 2.0, [(0, 2.75), (.14, 2.72), (.2, 2.5), (.22, 2.44)], GOLD, 12)
    for x in (-20, 18, 26): s.box(x - .9, x + .9, .82, .9, z0 + 2.5, z0 + 3.0, 'wood', ''); s.box(x - .9, x + .9, .95, 1.4, z0 + 3.0, z0 + 3.06, 'wood', ''); [s.box(x + e - .04, x + e + .04, .42, .85, z0 + 2.5, z0 + 3.0, 'iron') for e in (-.7, .7)]; s.hard(x - .9, x + .9, z0 + 2.5, z0 + 3.0, .9)
    zt = z0 - gap; coach(s, -17.5, 7.4, zt, 1); [coach(s, -9.5 + 9.3 * i, 8.7, zt) for i in range(3)]; s.pave(-9, 9, bz1, D / 2 + 2, 160)
def rail_new(s, W, D, gap):
    A, B_ = mat('#efe2c6'), mat('#8c3a2a'); z0 = -D / 2; pd = 8.5; s.block(-W / 2, W / 2, 0, .78, z0, z0 + pd, mat('#b9b2a6', 5)); s.quad([(-W / 2 + .1, .786, z0 + .1), (0, .786, z0 + .1), (0, .786, z0 + pd), (-W / 2 + .1, .786, z0 + pd)], (0, 1, 0), 'pave'); s.quad([(0, .786, z0 + .1), (W / 2 - .1, .786, z0 + .1), (W / 2 - .1, .786, z0 + pd), (0, .786, z0 + pd)], (0, 1, 0), 'pave'); [s.quad([(x, .79, z0 + .1), (x + W / 4 - .1, .79, z0 + .1), (x + W / 4 - .1, .79, z0 + .32), (x, .79, z0 + .32)], (0, 1, 0), mat('#f0c81e', 16, .7)) for x in (-W / 2, -W / 4, 0, W / 4)]
    bx, b0, b1, H = 31, z0 + pd, z0 + pd + 13, 8.0; N = 20
    for sd, c, a, b in (('F', b1, -bx, bx), ('B', b0, -bx, bx), ('L', -bx, b0, b1), ('R', bx, -b1, -b0)): s.wall(sd, c, a, b, .0, [(4.0, ['gov_arcade']), (4.0, ['gov_win', 'win_big', 'gov_win'])], '#efe2c6'); s.on(sd, c, a, b, 3.86, 4.14, 0, .22, B_, skip='')
    s.hard(-bx, bx, b0, b1, H); s.roof(-bx, bx, b0, b1, H, A, .9); [s.on(sd, c, a, b, H + .2, H + .7, 0, .05, B_) for sd, c, a, b in (('F', b1, -bx, bx), ('B', b0, -bx, bx))]
    px, p1 = 9.5, b1 + 7      # the porch under a tall arched front
    for x in (-px, -px / 3, px / 3, px): s.box(x - .5, x + .5, 0, 8.6, p1 - 1, p1, A); s.box(x - .56, x + .56, 0, .9, p1 - 1.06, p1 + .06, GRAN); s.hard(x - .5, x + .5, p1 - 1, p1, 8.6)
    [s.arch(-px + (2 * px / 3) * i + .5, -px + (2 * px / 3) * (i + 1) - .5, 5.2, 7.6, 10.6, p1 - .8, p1 - .1, A, 12, .15, B_) for i in range(3)]; [s.box(x - .5, x + .5, 8.6, 10.6, p1 - 1, p1, A) for x in (-px, -px / 3, px / 3, px)]; s.box(-px - .7, px + .7, 10.6, 11.1, b1 - 4, p1 + .3, B_, ''); s.hard(-px, px, b1 - 4, p1, 11.1, 10.4); s.box(-px - .5, px + .5, H, 10.6, b1 - 4, b1 - 3.8, A); [s.box(x, x + .3, H if x < 0 else H, 10.6, b1 - 4, p1 - .8, A, '') for x in (-px - .5, px + .2)]
    s.lathe(0, b1 + 1, [(3.6, 11.1), (3.6, 12.2, B_), (3.4, 12.3), (3.3, 13.4), (2.7, 14.8), (1.6, 15.9), (.3, 16.4)], A, 22); kalash(s, 0, b1 + 1, 16.2, 1.5); s.sign('F', p1, 0, 8.75, 8.6, 'संत गाडगे बाबा यवतमाळ रेल्वे स्थानक|rail|Sant Gadge Baba Yavatmal Railway Station', .1); s.sign('B', b0, 0, 4.4, 5, 'यवतमाळ|rail|YAVATMAL · यवतमाल', .2)
    for i in range(3): s.block(-px, px, 0, .16 * (3 - i) / 3 + .02, p1, p1 + .4 * (i + 1), 'pave')
    s.quad([(-px, .17, b1), (px, .17, b1), (px, .17, p1), (-px, .17, p1)], (0, 1, 0), 'pave'); s.hard(-px, px, b1, p1, .17); s.pave(-46, 46, b1, D / 2 + 3, 235)
    for sg in (-1, 1):      # the roofs over the platform
        for i in range(7):
            x = sg * (36 + i * 8); s.box(x - .16, x + .16, .78, 4.4, z0 + 4.2, z0 + 4.52, mat('#2c5f8c', 16, .5)); s.hard(x - .16, x + .16, z0 + 4.2, z0 + 4.52, 4.4); [s.tube((x, 4.0, z0 + 4.36), (x, 4.95, z0 + 4.36 + e * 3.3), .06, mat('#2c5f8c', 16, .5), 5) for e in (-1, 1)]
        a, b = sorted((sg * 34, sg * 86)); s.quad([(a, 5.05, z0 + .8), (b, 5.05, z0 + .8), (b, 4.5, z0 + 4.36), (a, 4.5, z0 + 4.36)], (0, .98, .15), 'tinb'); s.quad([(a, 5.05, z0 + 7.9), (b, 5.05, z0 + 7.9), (b, 4.5, z0 + 4.36), (a, 4.5, z0 + 4.36)], (0, .98, -.15), 'tinb'); s.quad([(a, 5.02, z0 + .8), (b, 5.02, z0 + .8), (b, 4.47, z0 + 4.36), (a, 4.47, z0 + 4.36)], (0, -1, 0), 'tin'); s.quad([(a, 5.02, z0 + 7.9), (b, 5.02, z0 + 7.9), (b, 4.47, z0 + 4.36), (a, 4.47, z0 + 4.36)], (0, -1, 0), 'tin')
        nameplate(s, sg * 90, z0 + 3)
        for i in range(4): x = sg * (42 + i * 12); s.box(x - 1, x + 1, 1.2, 1.28, z0 + 5.4, z0 + 5.9, STEEL, ''); s.box(x - 1, x + 1, 1.36, 1.75, z0 + 5.9, z0 + 5.95, STEEL, ''); s.hard(x - 1, x + 1, z0 + 5.4, z0 + 5.95, 1.28)
    for i in range(4): x = -36 + 24 * i; s.post(x, D / 2 + 1, 0, 7.5, .09, STEEL, True, 8, .05); s.box(x - .7, x + .7, 7.4, 7.5, D / 2 + .85, D / 2 + 1.15, LAMP, '')
def stbus(s, x, z, dirn, to):
    """a red bus of the state transport, nose towards dirn (-1: away from the street)"""
    R1, C1, G1 = mat('#b8231e', 16, .4), mat('#efe3cc', 16, .45), mat('#0f1417', 16, .12, 0, 210); w, L, y0, y1 = 1.22, 10.2, .55, 3.05; a, b = z - L / 2, z + L / 2; s.box(x - w, x + w, y0, y1, a, b, R1, '', .06); s.box(x - w + .08, x + w - .08, y1, y1 + .12, a + .15, b - .15, C1, '', .05); s.hard(x - w, x + w, a, b, y1 + .12); f, bk = ('F', 'B') if dirn > 0 else ('B', 'F'); cf = b if dirn > 0 else a; cb = a if dirn > 0 else b
    for sd, c, lo, hi in (('R', x + w, -b, -a), ('L', x - w, a, b)):
        s.on(sd, c, lo, hi, 1.42, 1.62, 0, .012, C1); s.on(sd, c, lo, hi, .75, .85, 0, .012, C1); n = 8
        for i in range(n): u = lo + .55 + (hi - lo - 1.1) * i / n; s.on(sd, c, u + .05, u + 1.02, 1.72, 2.6, 0, .015, G1); [s.on(sd, c, u + .05, u + 1.02, y, y + .02, .015, .035, STEEL) for y in (1.9, 2.08)]
        for e in (.2, .77):
            q = (lo + (hi - lo) * e); P = lambda t, r, o: (c + (o if sd == 'R' else -o), .5 + cos(t) * r, (-1 if sd == 'R' else 1) * q + sin(t) * r); T = [i / 16 * tau for i in range(16)]; s.quad([P(t, .5, .02) for t in T], s.nrm(sd), DARK); s.quad([P(t, .27, .03) for t in T], s.nrm(sd), mat('#a7abad', 16, .4, .7)); s.quad([P(t, .1, .04) for t in T], s.nrm(sd), R1)
    t0 = x if f == 'F' else -x; s.on(f, cf, t0 - 1.08, t0 + 1.08, 1.45, 2.5, 0, .02, G1); s.on(f, cf, t0 - .02, t0 + .02, 1.45, 2.5, .02, .035, R1); s.on(f, cf, t0 - 1.15, t0 + 1.15, .55, .75, 0, .12, C1, skip=''); [s.on(f, cf, t0 + e - .13, t0 + e + .13, .92, 1.14, 0, .04, LAMP) for e in (-.85, .85)]; s.sign(f, cf, t0, 2.62, 1.9, f'यवतमाळ – {to}|rail| ', .025, back=False); t1 = x if bk == 'F' else -x; s.on(bk, cb, t1 - .95, t1 + .95, 1.65, 2.45, 0, .02, G1); [s.on(bk, cb, t1 + e - .08, t1 + e + .08, .95, 1.3, 0, .03, mat('#c81e1e', 16, .3, 0, 30)) for e in (-1, 1)]; s.sign(bk, cb, t1, 1.08, 1.5, 'रा. प. महामंडळ|rail|MSRTC', .025, back=False)
def bus(s, W, D, n):
    A, B_ = mat('#f0e6d2'), mat('#a02a20', 16, .5); zb = -D / 2; zd = zb + 7.0; x0, x1 = -W / 2 + .6, W / 2 - .6; s.pave(-W / 2 - 2, W / 2 + 2, zb, D / 2 + 3, 235); s.block(x0, x1, 0, .35, zb, zd + 3.4, mat('#b5aea2', 5)); s.quad([(x0, .356, zb), (x1, .356, zb), (x1, .356, zd + 3.4), (x0, .356, zd + 3.4)], (0, 1, 0), 'pave'); s.on('F', zd + 3.4, x0, x1, .02, .35, 0, .02, KERB)
    s.wall('F', zd, x0, x1, .35, [(3.3, ['office', 'kirana', 'chai', 'office', 'mobile', 'sweets']), (3.2, ['win_big', 'gov_win', 'gov_win'])], '#f0e6d2'); [s.wall(sd, c, a, b, .35, [(3.3, ['blank', 'win_wood']), (3.2, ['gov_win'])], '#f0e6d2') for sd, c, a, b in (('L', x0, zb, zd), ('R', x1, -zd, -zb), ('B', zb, -x1, -x0))]; s.hard(x0, x1, zb, zd, 6.85); s.roof(x0, x1, zb, zd, 6.85, A, .9); [s.tank(x, 6.85, zb + 1.5) for x in (x0 + 3, x0 + 5)]
    n_ = max(3, round((x1 - x0) / 5.6)); Z1 = zd + 6.2; s.box(x0 - .5, x1 + .5, 4.0, 4.3, zd, Z1, mat('#e8e4da', 5), ''); s.hard(x0 - .5, x1 + .5, zd, Z1, 4.6, 4.0); s.on('F', Z1, x0 - .5, x1 + .5, 3.9, 4.75, 0, .08, B_, skip='')
    TO = ['नागपूर', 'अमरावती', 'दारव्हा', 'आर्णी', 'पांढरकवडा', 'वर्धा', 'घाटंजी', 'पुसद', 'दिग्रस', 'उमरखेड']; w = (x1 - x0) / n_
    for i in range(n_ + 1): x = x0 + w * i; s.box(x - .2, x + .2, .35 if i else .35, 4.0, zd + 3.0, zd + 3.4, A); s.hard(x - .2, x + .2, zd + 3.0, zd + 3.4, 4.0); s.box(x - .24, x + .24, .35, 1.4, zd + 2.96, zd + 3.44, B_)
    for i in range(n_): x = x0 + w * (i + .5); s.sign('F', Z1 + .08, x, 3.93, min(w * .72, 3.7), f'{TO[i % 10]}|rail|फलाट क्र. {"१२३४५६७८९"[i % 9]}', .03, back=False); s.box(x - 1.3, x + 1.3, .75, .82, zd + 1.2, zd + 1.65, STEEL, ''); s.box(x - 1.3, x + 1.3, .9, 1.25, zd + 1.15, zd + 1.2, STEEL, ''); s.hard(x - 1.3, x + 1.3, zd + 1.15, zd + 1.65, .82)
    s.sign('F', zd, 0, 5.0, min(W * .24, 11), ('यवतमाळ बसस्थानक' if 'Mini' not in n else 'मिनी बसस्थानक, यवतमाळ') + f'|gov|{n}', .28)
    for i in range(n_):
        if (i * 7 + 3) % 5 < 3 and D > 20: stbus(s, x0 + w * (i + .5), zd + 3.4 + 1.0 + 5.1 + .3 * (i % 2), -1, TO[(i * 3 + 1) % 10])
# ---------------------------------------------------------------- towers, lamps, signs, shelters
def wtower(s, n):
    c, b = mat('#cfc8ba', 5), mat('#4f94b8'); R1, H = 4.6, 15.0; N = 10
    for k in range(N):
        a = k / N * tau; x, z = sin(a) * R1, cos(a) * R1; s.box(x - .24, x + .24, 0, H, z - .24, z + .24, c); s.hard(x - .24, x + .24, z - .24, z + .24, H); q = (sin(a + tau / N) * R1, cos(a + tau / N) * R1)
        for y in (3.6, 7.4, 11.2): s.tube((x, y, z), (q[0], y, q[1]), .17, c, 4)
    s.lathe(0, 0, [(R1 + .4, H), (R1 + .4, H + .5), (R1 + 2.0, H + 2.4), (R1 + 2.1, H + 2.6), (R1 + 2.1, H + 3.0, b), (R1 + 2.1, H + 3.6), (R1 + 2.1, H + 6.6), (R1 + 2.3, H + 6.65), (R1 + 2.3, H + 6.9), (R1 * .9, H + 8.3), (R1 * .3, H + 8.9), (0, H + 9)], c, 28); s.quad([(sin(k / 20 * tau) * (R1 + .4), H, cos(k / 20 * tau) * (R1 + .4)) for k in range(20)], (0, -1, 0), c); s.hard(-4.6, 4.6, -4.6, 4.6, H + 7.5, H); s.tube((0, 0, 0), (0, H, 0), .3, STEEL, 10); s.hard(-.3, .3, -.3, .3, H); s.ring(0, 0, R1 + 2.7, R1 + 2.76, H + 2.7, H + 3.7, 0, tau, 'iron', 28, 'OI'); s.ring(0, 0, R1 + 2.0, R1 + 2.8, H + 2.6, H + 2.7, 0, tau, c, 28)
    for k in range(48): a = k / 48 * tau * 1.7; y = H * k / 48; r = R1 + .9; x, z = sin(a) * r, cos(a) * r; s.box(x - .5, x + .5, y, y + .08, z - .5, z + .5, 'iron', '')      # the stair winding up round it
    for k in range(48): a, b2 = k / 48 * tau * 1.7, (k + 1) / 48 * tau * 1.7; r = R1 + 1.4; s.tube((sin(a) * r, H * k / 48 + 1, cos(a) * r), (sin(b2) * r, H * (k + 1) / 48 + 1, cos(b2) * r), .025, 'iron', 4)
    for sd in 'FBLR': s.sign(sd, (R1 + 2.12) * (1 if sd in 'FR' else -1), 0, H + 4.6, 4.2, n + '|gov|पाणी पुरवठा विभाग', .08)
def cmast(s):
    P = lambda k, y: ((1.7 - 1.25 * y / 42) * (1, -1, -1, 1)[k], y, (1.7 - 1.25 * y / 42) * (1, 1, -1, -1)[k])
    for j in range(14):
        m = mat('#c8342a', 16, .5) if j % 2 else mat('#f0efec', 16, .5); y0, y1 = 3 * j, 3 * j + 3
        for k in range(4): s.tube(P(k, y0), P(k, y1), .07, m, 5); s.tube(P(k, y1), P((k + 1) % 4, y1), .035, m, 4); s.tube(P(k, y0), P((k + 1) % 4, y1), .035, m, 4)
    [s.lathe(x, z, [(.0, y), (.45, y + .05), (.6, y + .2)], WHITE, 12) for x, z, y in ((.9, 0, 30), (-.9, .3, 33), (0, .9, 36))]; [s.box(x - .12, x + .12, 37, 39.4, z - .1, z + .1, WHITE, '') for x, z in ((.8, 0), (-.4, .7), (-.4, -.7))]; s.hard(-1.8, 1.8, -1.8, 1.8, 40)
def mast(s): s.block(-.7, .7, 0, .5, -.7, .7, 'conc'); s.post(0, 0, .5, 17, .17, STEEL, True, 10, .09); s.ring(0, 0, 1.0, 1.1, 16.2, 16.35, 0, tau, STEEL, 12); [(s.box(sin(a) * 1.35 - .22, sin(a) * 1.35 + .22, 16.0, 16.3, cos(a) * 1.35 - .22, cos(a) * 1.35 + .22, DARK, ''), s.quad([(sin(a) * 1.35 + u * .2, 15.99, cos(a) * 1.35 + v * .2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], (0, -1, 0), LAMP), s.tube((0, 16.25, 0), (sin(a) * 1.2, 16.25, cos(a) * 1.2), .03, STEEL, 4)) for a in [k / 8 * tau for k in range(8)]]
def gantry(s, to, road):
    s.block(-.4, .4, 0, .6, -.4, .4, 'conc'); s.post(0, 0, .6, 7.3, .16, STEEL, True, 10, .12); [s.tube((0, y, 0), (4.9, y, 0), .08, STEEL, 8) for y in (5.55, 6.95)]; [s.tube((x, 5.55, 0), (x, 6.95, 0), .05, STEEL, 5) for x in (1.2, 4.7)]; w = 4.2; h = w * 102 / 512; s.box(.85, 5.15, 5.3, 5.36 + 2 * h + .1, .1, .16, mat('#0b5a30', 16, .4), ''); s.hard(0, 5.1, -.1, .2, 7.2, 5.3)
    for i, (m, e) in enumerate(to): s.sign('F', .16, 3.0, 5.36 + h * (1 - i), w, f'{m}  {"↑" if i == 0 else "↑"}|road|{e}', .012, back=False)
def stop(s, w, d, n):
    B_ = mat('#1f5f9c', 16, .45); s.block(-w / 2, w / 2, 0, .16, -d / 2, d / 2, 'pave'); [s.post(x, z, .16, 2.75 if z < 0 else 2.95, .05, STEEL) for x in (-w / 2 + .2, 0, w / 2 - .2) for z in (-d / 2 + .15, d / 2 - .25)]; s.quad([(-w / 2 - .15, 2.72, -d / 2), (w / 2 + .15, 2.72, -d / 2), (w / 2 + .15, 3.05, d / 2 + .25), (-w / 2 - .15, 3.05, d / 2 + .25)], (0, .99, -.14), 'tinb'); s.quad([(-w / 2 - .15, 2.69, -d / 2), (w / 2 + .15, 2.69, -d / 2), (w / 2 + .15, 3.02, d / 2 + .25), (-w / 2 - .15, 3.02, d / 2 + .25)], (0, -1, 0), 'tin'); s.hard(-w / 2, w / 2, -d / 2, d / 2, 3.0, 2.7)
    s.box(-w / 2 + .1, w / 2 - .1, .5, 2.4, -d / 2 + .12, -d / 2 + .17, mat('#d9dee2', 16, .4), ''); s.hard(-w / 2 + .1, w / 2 - .1, -d / 2 + .1, -d / 2 + .2, 2.4); s.box(-w / 2 + .5, w / 2 - .5, .6, .68, -d / 2 + .35, -d / 2 + .8, STEEL, ''); [s.box(x - .04, x + .04, .16, .6, -d / 2 + .4, -d / 2 + .75, STEEL) for x in (-w / 2 + .8, 0, w / 2 - .8)]; s.hard(-w / 2 + .5, w / 2 - .5, -d / 2 + .35, -d / 2 + .8, .68); s.on('F', d / 2 + .2, -w / 2, w / 2, 2.95, 3.6, 0, .06, B_, skip=''); s.sign('F', d / 2 + .26, 0, 2.98, 2.9, f'बस थांबा|gov|{n}', .012, back=False)
def hoard(s, w, d, ads, nat=False):      # nat: one large print of the Natraj Music Academy instead of three boards (drawn by aaa/flex.js)
    n = 3 if nat else len(ads); h = w * 102 / 512; y = 3.0
    for x in (-w * .32, w * .32): s.box(x - .13, x + .13, 0, y + n * (h + .06), -.3, -.05, 'rust'); s.hard(x - .13, x + .13, -.3, -.05, y + n * h); s.tube((x, 0, -.5 - d * .2), (x, y + n * h * .6, -.2), .05, 'rust', 5)
    s.box(-w / 2 - .1, w / 2 + .1, y - .1, y + n * (h + .06) + .04, -.05, .05, mat('#6d6f70', 16, .6, .4), ''); s.hard(-w / 2, w / 2, -.06, .06, y + n * h, y)
    for i, (nm, g) in enumerate(() if nat else ads): s.sign('F', .05, 0, y + i * (h + .06), w, f'{nm}|{g}', .012, back=False)
    [s.tube((x, y + n * (h + .06), 0), (x, y + n * (h + .06) + .4, .9), .025, 'iron', 4) for x in (-w * .3, 0, w * .3)]; [s.box(x - .16, x + .16, y + n * (h + .06) + .32, y + n * (h + .06) + .44, .8, 1.05, LAMP, '') for x in (-w * .3, 0, w * .3)]
def chimney(s): b, c = mat('#a4573c', 4, .9), mat('#d8d0c0', 5); s.block(-2.2, 2.2, 0, 3.4, -2.2, 2.2, b); s.lathe(0, 0, [(1.9, 3.4), (1.25, 27), (1.4, 27.2, c), (1.4, 28.2), (1.15, 28.3), (1.0, 28.2)], b, 20); s.hard(-1.4, 1.4, -1.4, 1.4, 28)
def pylon(s, x, z, th, to):
    H = 27; w = lambda y: 2.9 - 2.35 * min(1, y / 19); P = lambda k, y: (w(y) * (1, -1, -1, 1)[k], y, w(y) * (1, 1, -1, -1)[k]); m = mat('#a9aeaf', 16, .5, .6); Y = [0, 4.5, 8.5, 12, 15, 17.5, 20, 22.5, 25, H]
    for y0, y1 in zip(Y, Y[1:]):
        for k in range(4): s.tube(P(k, y0), P(k, y1), .075, m, 4); s.tube(P(k, y0), P((k + 1) % 4, y1), .04, m, 3); s.tube(P((k + 1) % 4, y0), P(k, y1), .04, m, 3); s.tube(P(k, y1), P((k + 1) % 4, y1), .035, m, 3)
    for y, L in ((18, 4.6), (21.3, 3.9), (24.6, 3.2)):
        for e in (-1, 1): t = (e * L, y + .1, 0); [s.tube((e * w(y), y + dy, dz * w(y)), t, .05, m, 3) for dy, dz in ((0, -1), (0, 1), (1.4, -1), (1.4, 1))]; s.tube(t, (e * L, y - 1.3, 0), .08, mat('#5a3a2a', 16, .4), 6)
    [s.block(c[0] * 1 - .4, c[0] + .4, 0, .4, c[2] - .4, c[2] + .4, 'conc') for c in [P(k, 0) for k in range(4)]]; s.hard(-1.2, 1.2, -1.2, 1.2, 20, 6); s.sign('F', 1.2, 0, 3.0, 1.0, 'धोका · 132 kV|fuel|DANGER', .05) if w(3) < 9 else None
    if to:      # the wires to the next one
        d = math.hypot(to[0] - x, to[1] - z); a = math.atan2(to[0] - x, to[1] - z)
        for y, L in ((18, 4.6), (21.3, 3.9), (24.6, 3.2)):
            for e in (-1, 1):
                N = 8; f = lambda t: (x + (to[0] - x) * t + math.cos(th) * e * L, y - 1.4 - d * .022 * 4 * t * (1 - t), z + (to[1] - z) * t - math.sin(th) * e * L)
                for k in range(N): p, q = f(k / N), f((k + 1) / N); wire(p, q)
def wire(p, q, r=.032):
    d = np.subtract(q, p); d = d / np.linalg.norm(d); u = np.cross(d, (0, 1, 0)); u /= np.linalg.norm(u) or 1; v = np.cross(u, d); O = [u, -.5 * u + .87 * v, -.5 * u - .87 * v]
    for a, b in ((0, 1), (1, 2), (2, 0)): raw([tuple(np.add(p, O[a] * r)), tuple(np.add(p, O[b] * r)), tuple(np.add(q, O[b] * r)), tuple(np.add(q, O[a] * r))], tuple((O[a] + O[b]) / np.linalg.norm(O[a] + O[b])), DARK)
def raw(P, N, m): QP.append([tuple(p) for p in P]); QN.append([tuple(N)] * len(P) if not isinstance(N[0], (tuple, list)) else N); QM.append(m); QD.append(DET[0])
# ---------------------------------------------------------------- one after another
def begin(): global MK; MK = (len(QP), len(BAYS), len(NAMES), len(EXTRA), len(RAILS))
def finish(x, z, spots=()):
    f0, b0, n0, e0, r0 = MK; full = lambda q: [*q[:6], q[6] if len(q) > 6 else -1]; AT.append([round(x, 2), round(z, 2), f0, len(QP), [[round(v, 4) if isinstance(v, float) else v for v in b] for b in BAYS[b0:]], [list(n) for n in NAMES[n0:]], [full(q) for q in EXTRA[e0:]], list(spots), [], RAILS[r0:]]) if len(QP) > f0 else None
MASS, COUNT, LABEL, FLEX, LIVE = [], {}, [], [], []      # LIVE: stalls and pandals that come alive in the game (aaa/lively.js)
def mass_(e0):      # what throws shade in the light maps
    for e in EXTRA[e0:]:
        if e[5] > 2.4 and (len(e) < 7 or e[6] < 1) and e[3] * e[4] > 1.6: MASS.append([e[0], e[1], e[2], 2 * e[3], 2 * e[4], e[5]])
CUT = 0
def close(s):
    global CUT
    meshes(s); QD.extend([0] * (len(QP) - len(QD)))
    for i in range(CUT, len(QP)):      # long faces are cut: the squares of the town are 128 m wide
        P = np.array(QP[i], float); L = np.ptp(P, axis=0).max()
        if L > 60 and len(P) == 4:
            n = math.ceil(L / 48); N = np.array(QN[i], float); r = 0 if np.linalg.norm(P[1] - P[0]) > np.linalg.norm(P[2] - P[1]) else 1; P, N = np.roll(P, -r, 0), np.roll(N, -r, 0); f = lambda A, t, u: [tuple(A[0] + (A[1] - A[0]) * t), tuple(A[0] + (A[1] - A[0]) * u), tuple(A[3] + (A[2] - A[3]) * u), tuple(A[3] + (A[2] - A[3]) * t)]
            for j in range(n):
                pp, nn = f(P, j / n, (j + 1) / n), f(N, j / n, (j + 1) / n)
                if j: QP.append(pp); QN.append(nn); QM.append(QM[i]); QD.append(QD[i])
                else: QP[i], QN[i] = pp, nn
    CUT = len(QP)
def place(q):
    if q['k'] in BIG:
        e0 = len(EXTRA); BIG[q['k']](q); mass_(e0); q['k'] in ('snack', 'pandal') and LIVE.append([q['k'], round(q['x'], 2), round(q['z'], 2), round(q['a'], 4), q['v'], q.get('at', '')]); q['k'] in ('stadium', 'busmain', 'ringcollege', 'mart', 'dhall', 'church', 'gurudwara', 'cinema', 'firest') and LABEL.append([q['n'], q['k'], q['x'], q['z']]); return
    begin(); k = q['k']; s = Site(q['a'], (q['x'], q['z'])); W, D = q['w'], q['d']; n = q.get('n', ''); v = q.get('v', int(abs(q['x'] * 3 + q['z'])) % 97)
    if k == 'temple': temple(s, W, D, n, v)
    elif k == 'hemad': hemad(s, W, D, n)
    elif k == 'mosque': mosque(s, W, D, n, v)
    elif k == 'vihara': vihara(s, W, D, n, v)
    elif k == 'fuel': fuel(s, W, D, n, v)
    elif k == 'gate': gate(s, W, n, q['style'], q['g'], q['wall'], v)
    elif k == 'board': board(s, W, n, q['line'])
    elif k == 'chowk': chowk(s, n, q['en'])
    elif k in ('shivaji', 'ambedkar'): globals()[k](s, W / 2, n)
    elif k == 'mast': mast(s)
    elif k == 'gantry': gantry(s, q['to'], q['road'])
    elif k == 'stop': stop(s, W, D, n)
    elif k == 'hoard':
        nat = len(FLEX) < 16 and (len(FLEX) + 1) * 8 <= COUNT.get('hoard', [0])[0] + 8 and all(math.hypot(q['x'] - f[0], q['z'] - f[2]) > 700 for f in FLEX); hoard(s, W, D, q['ads'], nat)
        if nat: FLEX.append([round(q['x'] + math.sin(q['a']) * .075, 2), 3.0, round(q['z'] + math.cos(q['a']) * .075, 2), round(q['a'], 4), W, round(3 * (W * 102 / 512 + .06), 2)])
    elif k == 'rail_old': rail_old(s, W, D, q['gap'])
    elif k == 'rail_new': rail_new(s, W, D, q['gap'])
    elif k == 'bus': bus(s, W, D, n)
    elif k == 'wtower': wtower(s, n)
    elif k == 'cmast': cmast(s)
    elif k == 'chimney': chimney(s)
    elif k == 'pylon': pylon(s, q['x'], q['z'], q['a'], q['to'])
    e0 = MK[3]; close(s)
    finish(q['x'], q['z'])
    mass_(e0)
    if k in ('temple', 'mosque', 'vihara', 'hemad', 'bus', 'rail_old', 'rail_new', 'shivaji', 'ambedkar', 'wtower'): LABEL.append([n, k, q['x'], q['z']])
def lake(q):
    if q.get('mat'):      # floating weed: no bank, no wall
        begin()
        for t in q['tri']: raw([(p[0], .06 if q['mat'] == 1 else .035, p[1]) for p in t], (0, 1, 0), mat('#2a431f' if q['mat'] == 1 else ('#33502a', '#3a552b', '#2f4a27')[int(q['x'] // 64 * 7 + q['z'] // 64 * 3) % 3], 15, .95))
        finish(q['x'], q['z']); return
    G_ = {}; key = lambda x, z: (int(x // 64), int(z // 64)); [G_.setdefault(key(sum(p[0] for p in t) / 3, sum(p[1] for p in t) / 3), ([], []))[0].append(t) for t in q['tri']]; E = [tuple(p) for p in q['edge']]; E = E[:-1] if E[0] == E[-1] else E; A2 = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(E, E[1:] + E[:1])); sg = 1 if A2 > 0 else -1; n = len(E); area = abs(A2) / 2
    N2 = []
    for i in range(n): a, b = E[i - 1], E[(i + 1) % n]; dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz) or 1; N2.append((dz / l * sg, -dx / l * sg))      # outwards
    for i in range(n): p = E[i]; G_.setdefault(key(*p), ([], []))[1].append(i)
    brook = q.get('stream') or q.get('wild'); st = mat('#4a5f30', 15, .95) if q.get('wild') else mat('#6f7a4a', 15, .95) if brook else mat('#8d8474', 7, .9); fence = area < 26000 and not brook
    for (i, j), (T, L) in G_.items():
        begin(); wm = mat('#33482a', 16, .16) if q.get('wild') else WATERM; [raw([(p[0], .05, p[1]) for p in t], (0, 1, 0), wm) for t in T]
        for k in L:
            a, b, na, nb = E[k], E[(k + 1) % n], N2[k], N2[(k + 1) % n]; at = lambda p, o, d, y: (p[0] + o[0] * d, y, p[1] + o[1] * d); U = [(1.3, .02), (.5, .2), (.1, .19), (-.8, .03)] if brook else [(1.5, .02), (.55, .55), (.1, .55), (-1.3, .04)]
            for (d0, y0), (d1, y1) in zip(U, U[1:]): f = (y1 - y0) / (d0 - d1); l = math.hypot(1, f); nn = (na[0] * f / l, 1 / l, na[1] * f / l); raw([at(a, na, d0, y0), at(b, nb, d0, y0), at(b, nb, d1, y1), at(a, na, d1, y1)], nn, st)
            th = math.atan2(b[0] - a[0], b[1] - a[1]); mx, mz = (a[0] + b[0]) / 2 + na[0] * .33, (a[1] + b[1]) / 2 + na[1] * .33; hl = math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + .1; brook or EXTRA.append([round(mx, 2), round(mz, 2), round(th, 4), .3, round(hl, 2), .55])
            if fence: pa, pb = at(a, na, .33, .55), at(b, nb, .33, .55); RAILS.append([[round(v, 2) for v in pa], [round(v, 2) for v in pb], 1.1, hx('#3d6a86')]); EXTRA.append([round(mx, 2), round(mz, 2), round(th, 4), .05, round(hl, 2), 1.65, .55]); wire((pa[0], 0.5, pa[2] + .001), (pa[0] + .001, 1.68, pa[2]), .04)
        finish(i * 64 + 32, j * 64 + 32)
def track(q):
    ng = q['ng']; Q = q['at']; g = .381 if ng else .838; bal, sl, rl = mat('#8b8073', 19, .95), mat('#5b4a3a' if ng else '#a9a398', 16 if ng else 5, .9), mat('#6b4a36', 16, .5, .7); stn = [p for p in PLAN if p['k'] == 'rail_new'][0]; w = 1.25 if ng else 2.6; H = .10 if ng else .16; st = 1 if ng else 3; earth = mat('#a88a6a', 10, .95)
    for i in range(0, len(Q) - 1, 40):
        begin(); C_ = Q[i:i + 41]
        for a, b in zip(C_[::4], C_[4::4]):
            if math.hypot(a[0] - b[0], a[1] - b[1]) > 14: continue
            f = lambda p, u, y: (p[0] + math.cos(p[2]) * u, y, p[1] - math.sin(p[2]) * u); near = ng or math.hypot(a[0] - stn['x'], a[1] - stn['z']) < 900
            if not (a[3] or b[3]): raw([f(a, -w, .02), f(a, w, .02), f(b, w, .02), f(b, -w, .02)], (0, 1, 0), bal); [raw([f(a, u0, y0), f(b, u0, y0), f(b, u1, y1), f(a, u1, y1)], n_, bal if near else earth) for u0, y0, u1, y1, n_ in ((-w, .02, -w * .62, H, (-math.cos(a[2]) * .3, .95, math.sin(a[2]) * .3)), (-w * .62, H, w * .62, H, (0, 1, 0)), (w * .62, H, w, .02, (math.cos(a[2]) * .3, .95, -math.sin(a[2]) * .3)))]
            if near:
                for u in (-g, g):
                    top = H + .11 if not (a[3] or b[3]) else .045; [raw([f(a, u0, y0), f(b, u0, y0), f(b, u1, y1), f(a, u1, y1)], n_, rl if n_[1] < .5 else STEEL) for u0, y0, u1, y1, n_ in ((u - .035, .02, u - .035, top, (-math.cos(a[2]), 0, math.sin(a[2]))), (u - .035, top, u + .035, top, (0, 1, 0)), (u + .035, top, u + .035, .02, (math.cos(a[2]), 0, -math.sin(a[2]))))]
        DET[0] = 1
        for p in C_[:-1]:
            if p[3] or not (ng or math.hypot(p[0] - stn['x'], p[1] - stn['z']) < 320): continue
            for o in ((0,) if ng else (-.8, 0, .8)):
                x, z = p[0] + math.sin(p[2]) * o, p[1] + math.cos(p[2]) * o; f = lambda u, v, y: (x + math.cos(p[2]) * u + math.sin(p[2]) * v, y, z - math.sin(p[2]) * u + math.cos(p[2]) * v); hw = g * 1.75; d = .11; y = H + .05; raw([f(-hw, -d, y), f(hw, -d, y), f(hw, d, y), f(-hw, d, y)], (0, 1, 0), sl); [raw([f(-hw, e * d, H - .02), f(hw, e * d, H - .02), f(hw, e * d, y), f(-hw, e * d, y)], (math.sin(p[2]) * e, 0, math.cos(p[2]) * e), sl) for e in (-1, 1)]
        DET[0] = 0; m = C_[len(C_) // 2]; finish(m[0], m[1])
exec(open(H0 + '/metro_big.py').read())
if __name__ == '__main__':
    PLAN = json.load(open(WK + '/plan.json')); only = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
    for q in PLAN:
        if only and q['k'] not in only: continue
        f0 = len(QP); lake(q) if q['k'] == 'lake' else track(q) if q['k'] == 'track' else place(q); c = COUNT.setdefault(q['k'], [0, 0]); c[0] += 1; c[1] += len(QP) - f0
    print({k: (v[0], v[1] // v[0]) for k, v in COUNT.items()}); assert len(QP) == len(QD) == len(QM) == len(QN), (len(QP), len(QD))
    used = sorted(set(QM)); ix = {m: i for i, m in enumerate(used)}; names = sorted({n[2] for n in NAMES}); k = [len(p) for p in QP]
    json.dump(dict(mat=[MAT[m] for m in used], m=[ix[m] for m in QM], d=QD, at=AT, mass=MASS, pave=PAVE, names=names, spots=LABEL, flex=FLEX, live=LIVE), open(WK + '/marks.json', 'w'), separators=(',', ':'), ensure_ascii=False); np.savez_compressed(WK + '/marks.npz', n=np.array(k, np.int32), P=np.array([v for p in QP for v in p], np.float32), N=np.array([v for p in QN for v in p], np.float32)); print(len(QP), 'faces', sum(k), 'corners', len(AT), 'places', len(names), 'boards', len(MASS), 'bodies', round(time.time() - T0, 1), 's')
