"""What the street scenes need: drums, the DJ's stack, tents, cauldrons, the police booth and barricade, speed breakers, the petrol pump, a television, an aeroplane, umbrellas …
Colours per vertex, painted things from one sheet (event_art.mjs).   python events.py <dir with events.png> <out dir (aaa/assets)> [preview.png [names]]"""
from shapes import *
import shapes, random
from mathutils.bvhtree import BVHTree
WORK, OUT = sys.argv[1:3]; R = random.Random(5); PIC = {}; SZ, SH = 1024., 1280.
CELL = dict(vivah=(0, 64, 512, 160), maha=(512, 64, 512, 160), dj=(0, 224, 512, 128), police=(512, 224, 512, 128), chowki=(0, 352, 512, 128), pump=(512, 352, 512, 128), meter=(0, 480, 256, 256), bump=(256, 480, 256, 256), cloth=(512, 480, 512, 256), tv=(512, 736, 512, 288), cone=(0, 864, 128, 128), frill=(128, 864, 384, 64), garland=(128, 928, 384, 64), paan=(0, 1024, 512, 160), warn=(0, 1184, 512, 96), sachets=(512, 1024, 256, 256), leaves=(768, 1024, 256, 256))
NIGHT, ALWAYS = 1.10, 1.20      # a layer above 1: it glows at night, or always
def name(n): new(n); PIC[n] = []
def pic(cell, P, layer=0, rough=.75, two=True, rep=1, col=(1, 1, 1)):
    "a picture on a net of points P[rows from the top][columns from the left as seen from the front]"
    P = np.array(P, float); a, b = P.shape[:2]; x, y, w, h = CELL[cell]; du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0); N = np.cross(dv, du); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
    for r in range(rep):
        c0, c1 = round(r * (b - 1) / rep), round((r + 1) * (b - 1) / rep) + 1; Q, M = P[:, c0:c1], N[:, c0:c1]; n = c1 - c0; u = (x + 2 + np.linspace(0, 1, n) * (w - 4)) / SZ; v = (y + 2 + np.linspace(0, 1, a) * (h - 4)) / SH; uv = np.stack(np.broadcast_arrays(u[None], v[:, None]), -1)
        I = [[(i * n + j, (i + 1) * n + j, i * n + j + 1), (i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1)] for i in range(a - 1) for j in range(n - 1)]; I = np.array(I).reshape(-1, 3)
        for s in ((1, -1) if two else (1,)): PIC[list(PARTS)[-1]].append((Q.reshape(-1, 3) + M.reshape(-1, 3) * .002 * s, M.reshape(-1, 3) * s, uv.reshape(-1, 2), I if s > 0 else I[:, ::-1], rough, layer, col))
def flat(cell, x0, x1, y0, y1, z, n=2, m=2, sag=0., face=1, **k):
    "a board across x, seen from +z (face 1) or from -z"
    pic(cell, [[(x0 + (x1 - x0) * (u if face > 0 else 1 - u), y1 + (y0 - y1) * v - sag * math.sin(math.pi * u), z) for u in np.linspace(0, 1, n)] for v in np.linspace(0, 1, m)], **k)
def side(cell, z0, z1, y0, y1, x, face=1, **k): pic(cell, [[(x, y1 + (y0 - y1) * v, (z1 + (z0 - z1) * u) if face > 0 else (z0 + (z1 - z0) * u)) for u in (0, 1)] for v in (0, 1)], **k)
def ball(p, r, col, rough=.5, metal=0, seg=12, k=1, squash=1): n = max(4, seg // 2); turned([(r * k * (1 - math.cos(math.pi * i / n)), r * math.sin(math.pi * i / n)) for i in range(n + 1)], col, rough, metal, (p[0], p[1] - r * k, p[2]), (0, 1, 0), seg, squash)
def garland(P, r=.045, seg=6, n=4):
    "marigolds on a string along P"
    P = np.array(P, float); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.array([0, 1., 0]) if abs(t[0][1]) < .9 else np.array([1., 0, 0]); a = np.cross(t[0], up); rows = []
    for p, d in zip(P, t): a = a - d * (a @ d); a /= np.linalg.norm(a); b = np.cross(d, a); q = r * (1 + .18 * math.sin(len(rows) * 2.4)); rows.append([p + (a * math.cos(w) + b * math.sin(w)) * q for w in np.linspace(0, math.tau, seg + 1)])
    pic('garland', np.array(rows).transpose(1, 0, 2), two=False, rough=.9, rep=max(1, len(P) // n))

# ---------- the wedding procession
name('dhol')      # the big drum, across the belly; the origin is its middle
turned([(-.31, .165), (-.30, .178), (-.28, .178), (-.2, .200), (-.1, .214), (0, .218), (.1, .214), (.2, .200), (.28, .178), (.30, .178), (.31, .165)], '#a5141c', .35, 0, (0, 0, 0), (1, 0, 0), 24)
for s in (-1, 1): turned([(0, .160), (.012, .163), (.016, .12)], '#efe6d2', .6, 0, (s * .305, 0, 0), (s, 0, 0), 24); turned([(-.012, .172), (-.012, .186), (.012, .186), (.012, .172)], '#d8a83a', .3, .8, (s * .292, 0, 0), (s, 0, 0), 24); turned([(0, .05), (.004, .05)], '#1b1512', .7, 0, (s * .32, 0, 0), (s, 0, 0), 14)
for k in range(12): a, b = k / 12 * math.tau, (k + .5) / 12 * math.tau; f = lambda x, w, r: (x, math.sin(w) * r, math.cos(w) * r); pipe([f(-.285, a, .184), f(0, (a + b) / 2, .222), f(.285, b, .184), f(0, b + math.pi / 12 * .5, .222), f(-.285, a + math.tau / 12, .184)], .0042, '#f0e2b8', .8, 0, 4)
turned([(-.015, .220), (.015, .220)], '#e8b325', .5, 0, (0, 0, 0), (1, 0, 0), 24)
for s in (-1, 1): loft([[(s * .29 + d, y, z) for d in (-.02, .02)] + [(s * .29 + d, y + .004, z + .006) for d in (.02, -.02)] for y, z in ((.14, -.06),)] + [[(s * x + d, y, z) for d in (-.022, .022)] + [(s * x + d, y + .004, z + .008) for d in (.022, -.022)] for x, y, z in ((.24, .30, -.15), (.17, .44, -.22), (.10, .50, -.30))], '#1f4f9a', .8)

name('lamp')      # the lamp carried at the head of a procession: a fan of tubes on a pole. The origin is the hand
pipe([(0, -.25, 0), (0, .62, 0)], .016, '#c9ccd2', .25, .9); turned([(0, .05), (.03, .09), (.05, .09), (.09, .03)], '#d8a83a', .3, .8, (0, .58, 0), (0, 1, 0), 14)
for k in range(9): a = (k / 8 - .5) * 2.5; c = ('#ff4fa0', '#ffd23c', '#4fe0ff', '#7dff8a', '#ffffff')[k % 5]; r = .42 + .10 * (k % 2); p = (math.sin(a) * .08, .68 + math.cos(a) * .08, 0); q = (math.sin(a) * r, .68 + math.cos(a) * r, 0); turned([(0, .017), (math.dist(p, q), .017)], c, .3, NIGHT, p, [v - u for u, v in zip(p, q)], 6); ball(q, .034, '#fff4d0', .3, NIGHT, 8)
name('dj')      # speakers, lights and the board on the bed of the small lorry: the origin is the middle of the bed
for s in (-1, 1):
    for j, (y, h) in enumerate(((0, .62), (.63, .46), (1.10, .46))):
        box(s * .42 - .38, s * .42 + .38, y, y + h, -.62, .62, '#17171b', .55, 0, .012)
        for f in (-1, 1):
            if j == 0: flat('cone', s * .42 - .27, s * .42 + .27, y + .04, y + .58, f * .628, face=f, two=False, rough=.5)
            else: [flat('cone', s * .42 + d - .17, s * .42 + d + .17, y + .06, y + .40, f * .628, face=f, two=False, rough=.5) for d in (-.18, .18)]
        side('cone', -.55, -.02, y + .03, y + h - .03, s * .806, face=s, two=False); side('cone', .02, .55, y + .03, y + h - .03, s * .806, face=s, two=False)
box(-.86, .86, 1.60, 1.66, -.66, .66, '#2a2b30', .4, .6)
for f in (-1, 1): flat('dj', -.86, .86, 1.66, 2.09, f * .665, face=f, layer=NIGHT); 
for s in (-1, 1): side('dj', -.665, .665, 1.70, 2.03, s * .862, face=s, layer=NIGHT)
for k in range(8): c = ('#ff2f8e', '#28d7ff', '#ffd23c', '#7dff5a')[k % 4]; [turned([(0, .03), (.02, .036), (.04, .01)], c, .3, ALWAYS, (-.77 + k * .22, 1.63, f * .665), (0, 0, f), 8) for f in (-1, 1)]
for s in (-1, 1): turned([(0, .06), (.05, .07), (.14, .075), (.16, .05)], '#1b1c20', .4, .3, (s * .6, 2.10, 0), (0, 1, 0), 12); ball((s * .6, 2.30, 0), .075, '#dff6ff', .2, ALWAYS, 10); pipe([(s * .84, -.02, .64), (s * .84, 2.1, .64)], .02, '#b9bcc2', .3, .9, 6); pipe([(s * .84, -.02, -.64), (s * .84, 2.1, -.64)], .02, '#b9bcc2', .3, .9, 6)

name('flowers')      # garlands laid on the wedding car: dropped onto the saloon's own body. Same origin and axes as the car
m = json.load(open(f'{OUT}/models/cars.json'))['meshes']; import gzip; blob = gzip.decompress(open(f'{OUT}/models/cars.bin.gz', 'rb').read()); V, F = [], []
for n in ('saloon_far_body', 'saloon_far_glass'): e = m[n]; p = np.frombuffer(blob, np.int16, e['n'] * 4, e['pos']).reshape(-1, 4)[:, :3] / 32767 * e['s'] + e['c']; i = np.frombuffer(blob, np.uint32 if e['i32'] else np.uint16, e['ni'], e['idx']).reshape(-1, 3); F += (i + len(V)).tolist(); V += p.tolist()
tree = BVHTree.FromPolygons([Vector(p) for p in V], F)
def top(x, z): h = tree.ray_cast(Vector((x, 4, z)), Vector((0, -1, 0)))[0]; return (x, h.y + .03 if h else .9, z)
def sidehit(y, z, s): h = tree.ray_cast(Vector((s * 3, y, z)), Vector((-s, 0, 0)))[0]; return (h.x + s * .03 if h else s * .85, y, z)
L2 = lambda a, b, n: [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in np.linspace(0, 1, n)]
for s in (-1, 1): garland([top(x, z) for x, z in L2((s * .10, 2.02), (s * .66, .98), 18)]); garland([top(x, z) for x, z in L2((s * .60, 2.0), (s * .10, .98), 16)]); garland([sidehit(.86 - .16 * math.sin(t * math.pi * 3) ** 2, 1.0 - 2.2 * t, s) for t in np.linspace(0, 1, 34)], .04)
garland([top(x, z) for x, z in L2((-.62, .96), (.62, .96), 16)]); garland([top(x, -.05) for x in np.linspace(-.5, .5, 14)]); garland([top(x, z) for x, z in L2((-.5, -.62), (.5, -.62), 14)]); garland([top(0, z) for z in np.linspace(-1.55, -2.05, 8)])
for k in range(16): a = k / 16 * math.tau; q = top(.17 * math.sin(a) ** 3 * 1.15, 1.52 + .14 * (math.cos(a) - .35 * math.cos(2 * a) - .15 * math.cos(3 * a))); ball((q[0], q[1] + .02, q[2]), .045, '#c4122a' if k % 2 else '#e02a48', .7, 0, 8)

# ---------- tents, cooking, sitting
def tent(banner, w=2.7, d=1.9, h=2.55, top_=3.35):
    for x in (-w, w):
        for z in (-d, d): pipe([(x, 0, z), (x, h, z)], .03, '#d9d9dc', .3, .9); turned([(0, .10), (.02, .10), (.03, .04)], '#8a8c90', .5, .6, (x, 0, z), (0, 1, 0), 12); pic('frill', [[(x + .036 * math.sin(a), h - .1 - .5 * v - .0, z + .036 * math.cos(a)) for a in np.linspace(0, math.tau, 7)] for v in (0, 1, 2)], two=False)
    for sx, sz in ((0, 1), (0, -1), (1, 0), (-1, 0)):      # the four slopes of the roof, hanging a little
        W, D = (w, d) if sz else (d, w); f = lambda u, v: ((u * W * (1 - v), h + (top_ - h) * v ** 1.0 - .16 * math.sin(math.pi * v) * (1 - .3 * abs(u)) - .05 * (1 - u * u) * (1 - v), D * (1 - v)))
        P = [[f(-u if sz > 0 or sx < 0 else -u, 1 - v) for u in np.linspace(1, -1, 13)] for v in np.linspace(0, 1, 7)]; Q = [[(x, y, z) if sz > 0 else (-x, y, -z) if sz < 0 else (z, y, -x) if sx > 0 else (-z, y, x) for x, y, z in r] for r in P]; pic('cloth', Q, rep=1 if sx else 2)
        E = [[f(-u, 0)[0], f(-u, 0)[1] - .30 * v - .02 * math.sin(u * 14), D + .012 * math.sin(u * 22) * v] for v in (0, .5, 1) for u in np.linspace(1, -1, 25)]; E = np.array(E).reshape(3, 25, 3); E = np.array([[(x, y, z) if sz > 0 else (-x, y, -z) if sz < 0 else (z, y, -x) if sx > 0 else (-z, y, x) for x, y, z in r] for r in E]); pic('frill', E, rep=2)
    pic('cloth', [[(x, h * .985 * (1 - v) + .05 * v, -d - .03 * math.sin(x * 7) * v) for x in np.linspace(-w, w, 29)] for v in np.linspace(0, 1, 5)], rep=2)
    flat(banner, -1.75, 1.75, 1.98, 3.06, d + .10, 9, 3, .05); garland([(x, 2.0 - .10 * math.sin((x + 2.7) / 5.4 * math.pi * 4) ** 2, d + .08) for x in np.linspace(-2.7, 2.7, 40)], .05)
    for k in range(5): x = -2.2 + k * 1.1; pipe([(x, h, 0), (x, h - .22, 0)], .006, '#22242a', .6); ball((x, h - .27, 0), .06, '#fff2c4', .3, NIGHT, 10)
name('tent_maha'); tent('maha')
name('tent_vivah'); tent('vivah')
name('degh')      # three cauldrons on bricks, the serving table with plates and buckets
for x, r in ((-1.55, .40), (-.62, .34), (.22, .30)):
    for k in range(3): a = k * 2.09 + .4; block((x + math.cos(a) * r * .72, .12, -.35 + math.sin(a) * r * .72), (.07, .12, .11), '#9c4a30', .95, 0, a, 0, .006)
    turned([(0, r * .55), (.05, r * .9), (.20, r), (.42, r * .97), (.52, r * .84), (.56, r * .84), (.565, r * .96), (.585, r * .96), (.585, r * .80), (.50, r * .78), (.47, r * .74)], '#c3c6cb', .24, .95, (x, .24, -.35), (0, 1, 0), 26); turned([(0, r * .76), (.012, r * .70), (.02, .02)], ('#d99a1f', '#f1e6c8', '#a3521a')[int(x * 2 + 4) % 3], .8, 0, (x, .70, -.35), (0, 1, 0), 22); ball((x, .10, -.35), .13, '#ff6a14', .9, ALWAYS, 8, .8)
    pipe([(x + .08, .74, -.35), (x + .34, 1.18, -.20)], .012, '#b9bcc2', .3, .9, 6)
box(-1.5, 1.5, .74, .78, .45, 1.05, '#e9e5da', .7, 0, .004); [box(x, x + .04, 0, .74, z, z + .04, '#6d6f74', .4, .7) for x in (-1.45, 1.41) for z in (.49, .97)]; pic('cloth', [[(x, .78 - .55 * v, 1.06 + .012 * math.sin(x * 16) * v) for x in np.linspace(-1.5, 1.5, 21)] for v in (0, .5, 1)])
for k in range(3): turned([(0, .09), (.02, .10), (.24, .13), (.25, .135), (.24, .12), (.05, .09)], '#c3c6cb', .25, .95, (-1.1 + k * .5, .78, .75), (0, 1, 0), 18)
for k in range(14): turned([(0, .10), (.004, .14), (.014, .15), (.010, .13)], '#d6d9dd', .2, .95, (.75 + (k // 7) * .36, .785 + (k % 7) * .013, .75), (0, 1, 0), 18)

# ---------- police, road
def grille(x0, x1, y0, y1, z, n, col): [pipe([(x, y0, z), (x, y1, z)], .009, col, .4, .5, 6) for x in np.linspace(x0, x1, n)]
name('barrier')      # the yellow steel gate on wheels
for x in (-.98, .98): pipe([(x, .10, 0), (x, 1.12, 0)], .024, '#e8b90f', .4, .3); pipe([(x, .10, -.30), (x, .52, 0), (x, .10, .30)], .02, '#e8b90f', .4, .3); [turned([(-.02, .06), (.02, .06)], '#1a1b1e', .8, 0, (x, .06, z), (1, 0, 0), 12) for z in (-.30, .30)]
for y in (.22, 1.12): pipe([(-.98, y, 0), (.98, y, 0)], .022, '#e8b90f', .4, .3)
grille(-.9, .9, .22, .46, 0, 11, '#e8b90f'); [flat('police', -.94, .94, .48, 1.06, f * .014, face=f, two=False) for f in (-1, 1)]; ball((-.98, 1.17, 0), .04, '#ff3b2a', .3, ALWAYS, 8); ball((.98, 1.17, 0), .04, '#ff3b2a', .3, ALWAYS, 8)
name('booth')      # where the traffic policeman stands: a striped round step and a big umbrella
for k in range(3): turned([(0, .72), (.115, .72), (.117, .60)], ('#f4f1e8', '#15161a', '#f4f1e8')[k], .6, 0, (0, k * .115, 0), (0, 1, 0), 30)
pipe([(0, .34, -.52), (0, 2.72, -.52)], .026, '#d9dbe0', .3, .8)
for k in range(12):
    a, b = k / 12 * math.tau, (k + 1) / 12 * math.tau; c = '#c0171d' if k % 2 else '#f7f4ec'; P = lambda w, r, y: (math.sin(w) * r, y, -.40 + math.cos(w) * r); loft([[P(a, r, y), P((a + b) / 2, r * 1.0, y - .01), P(b, r, y), P(b, r, y - .012), P(a, r, y - .012)] for r, y in ((.04, 2.80), (.45, 2.74), (.85, 2.60), (1.18, 2.38))], c, .75)
name('chowki')      # the police post: a cabin of steel sheet with a door, a window, a sloping roof
box(-1.25, 1.25, 0, .16, -1.05, 1.05, '#8d8b85', .95); 
for a, b, c, d in ((-1.2, 1.2, -1.0, -.94), (-1.2, -1.14, -1.0, 1.0), (1.14, 1.2, -1.0, 1.0)): box(a, b, .16, 2.42, c, d, '#dfe3ea', .55, .1)
box(-1.2, -.22, .16, 1.0, .94, 1.0, '#dfe3ea', .55, .1); box(-1.2, 1.2, 1.98, 2.42, .94, 1.0, '#dfe3ea', .55, .1); box(-1.2, -1.02, 1.0, 1.98, .94, 1.0, '#dfe3ea', .55, .1); box(-.40, -.22, 1.0, 1.98, .94, 1.0, '#dfe3ea', .55, .1); box(.62, 1.2, .16, 1.98, .94, 1.0, '#dfe3ea', .55, .1)
box(-1.21, 1.21, .16, .62, .995, 1.006, '#143a8c', .5) if 0 else None; [box(x0, x1, .30, .56, z0, z1, '#143a8c', .5) for x0, x1, z0, z1 in ((-1.21, -.22, .998, 1.008), (.62, 1.21, .998, 1.008), (-1.21, -1.198, -1, 1), (1.198, 1.21, -1, 1))]
box(-1.02, -.40, 1.0, 1.98, .955, .965, '#20303a', .08, .4); [box(x - .01, x + .01, 1.0, 1.98, .99, 1.02, '#c9ccd2', .4, .7) for x in (-.87, -.71, -.55)]; block((.92, 1.06, 1.36), (.03, .90, .40), '#27508f', .5, .2, .22)
box(-1.12, .1, .92, .97, .3, .92, '#7a5230', .7); block((0, 2.66, .05), (1.45, .03, 1.35), '#a9b0b8', .35, .7, 0, .09); [turned([(0, .016), (2.7, .016)], '#8f969e', .4, .7, (x, 2.575, -1.29), (0, .09, 1), 5) for x in np.linspace(-1.4, 1.4, 15)]
flat('chowki', -1.2, 1.2, 2.02, 2.62, 1.12, two=True); ball((0, 2.30, .4), .07, '#fff2c4', .3, NIGHT, 10); pipe([(1.1, 2.6, -.8), (1.1, 4.4, -.8)], .02, '#d9dbe0', .3, .8); [pipe([(1.1 - w, y, -.8), (1.1 + w, y, -.8)], .008, '#d9dbe0', .3, .8, 5) for y, w in ((4.1, .3), (4.25, .22))]
name('bump')      # a speed breaker across one carriageway: x along the road's width, z along the road
prof = [(-.62, 0), (-.50, .018), (-.34, .050), (-.17, .074), (0, .082), (.17, .074), (.34, .050), (.50, .018), (.62, 0)]
for k in range(13): x = (k - 6) * .52; loft([[(x + s * .26, y, z) for z, y in prof] + [(x + s * .26, -.03, .62), (x + s * .26, -.03, -.62)] for s in (-1, 1)], '#d9b01a' if k % 2 else '#2a2a2c', .92)
name('bumpsign'); pipe([(0, 0, 0), (0, 2.35, 0)], .03, '#c9ccd2', .35, .8); flat('bump', -.36, .36, 1.66, 2.38, .04, two=False); box(-.37, .37, 1.65, 2.39, .02, .034, '#b9bcc2', .4, .7); turned([(0, .14), (.05, .10)], '#8d8b85', .9, 0, (0, 0, 0), (0, 1, 0), 10)

name('pump')      # the petrol pump: a canopy on two pillars, two dispensers, an office. The forecourt opens towards +z
box(-6.0, 6.0, 4.35, 4.95, -3.2, 3.2, '#f4f1ea', .4, .05, .02); box(-5.96, 5.96, 4.33, 4.36, -3.16, 3.16, '#e8e6e0', .5); [flat('pump', x - 2.0, x + 2.0, 4.36, 4.94, f * 3.214, face=f, two=False, layer=NIGHT) for x in (-4, 0, 4) for f in (1, -1)]; [side('pump', z - 1.6, z + 1.6, 4.36, 4.94, s * 6.014, face=s, two=False, layer=NIGHT) for z in (-1.6, 1.6) for s in (-1, 1)]
for x in (-3.4, 3.4):
    box(x - .22, x + .22, .18, 4.36, -.22, .22, '#f4f1ea', .4, .05, .02); box(x - .23, x + .23, .18, 1.2, -.23, .23, '#e2641a', .45, 0, .02); box(x - 1.5, x + 1.5, 0, .18, -.62, .62, '#b9b6ae', .9, 0, .03)
    for sx in (-1, 1): block((x + sx * 1.5, .09, 0), (.012, .085, .62), '#d9b01a', .8)
    for sx in (-1, 1):
        q = x + sx * .92; box(q - .36, q + .36, .18, 1.98, -.26, .26, '#f7f5ef', .35, .1, .03); box(q - .37, q + .37, .18, .62, -.27, .27, '#1b7a45', .4, .1, .02); box(q - .40, q + .40, 1.98, 2.10, -.30, .30, '#e2641a', .4, .1, .03); [flat('meter', q - .27, q + .27, 1.14, 1.70, f * .266, face=f, two=False, layer=NIGHT) for f in (-1, 1)]
        for f in (-1, 1): H = [(q + sx * .40, 1.55, f * .10), (q + sx * .56, 1.05, f * .16), (q + sx * .54, .60, f * .20), (q + sx * .42, .78, f * .24), (q + sx * .39, 1.18, f * .16)]; pipe([tuple(np.array([((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3)]) @ np.array([H[0], H[1], H[2], H[3]]))[0].tolist() for t in np.linspace(0, 1, 9)] + [H[4]], .017, '#16171a', .7); block((q + sx * .40, 1.25, f * .16), (.025, .09, .05), '#c0171d', .4)
    for kx in range(3): box(x - 1.1 + kx * 1.1 - .45, x - 1.1 + kx * 1.1 + .45, 4.30, 4.345, -.3, .3, '#fdfbf0', .3, NIGHT)
box(-3.0, 3.0, 0, 3.0, -6.6, -4.4, '#efe9db', .8); box(-3.02, 3.02, 0, .5, -6.62, -4.38, '#e2641a', .7); box(-3.15, 3.15, 3.0, 3.14, -6.8, -4.1, '#d8d4c8', .8); box(-2.5, -.6, .95, 2.3, -4.42, -4.375, '#1c2c34', .08, .4); box(.2, 1.15, .05, 2.2, -4.42, -4.375, '#27508f', .5, .1); box(1.6, 2.6, .95, 2.3, -4.42, -4.375, '#1c2c34', .08, .4); flat('pump', -2.2, 2.2, 2.38, 2.96, -4.37, two=False, layer=NIGHT)

# ---------- the paan stall. Street side +z; the seller stands behind it at z = -.75
name('paan')
for x in (-.82, .82):
    for z in (-.42, .42): box(x - .03, x + .03, 0, 2.35 if z < 0 else 2.30, z - .03, z + .03, '#0f5a34', .6, 0, .004)
box(-.85, .85, .10, .92, .40, .45, '#0f6a3a', .55, 0, .006); [box(s * .85 - .02, s * .85 + .02, .10, .92, -.42, .45, '#0f6a3a', .55) for s in (-1, 1)]; flat('warn', -.62, .62, .16, .42, .455, two=False); flat('sachets', -.80, .80, .46, .90, .455, 5, 2, two=False, rep=2)
box(-.92, .92, .92, .97, -.10, .55, '#c9ccd2', .25, .85, .004); pic('leaves', [[(x, .975 + .010 * math.sin(x * 30), z) for x in np.linspace(-.80, -.08, 7)] for z in (.12, .30, .50)]);
for k in range(4): r = (.075, .062, .07, .058)[k]; p = (.10 + k * .19, .97, .10); turned([(0, r * .8), (.05, r), (.10, r * .9), (.115, r), (.12, r * .9), (.10, r * .8)], '#d8a83a', .22, .95, p, (0, 1, 0), 18); turned([(0, r * .86), (.004, r * .8)], ('#f2efe6', '#7a1c14', '#8a5a30', '#c9402a')[k], .8, 0, (p[0], 1.075, p[2]), (0, 1, 0), 14)
box(.12, .62, .97, .995, .26, .50, '#7a4a26', .7, 0, .004); [box(.14 + k * .03, .152 + k * .03, .995, 1.003, .27, .49, '#5f3719', .7) for k in range(16)]; ball((.34, 1.012, .38), .05, '#6d4a2a', .95, 0, 10, .35); block((.52, 1.02, .36), (.055, .02, .04), '#5a3a1e', .9, 0, .5)
for k in range(3): turned([(0, .055), (.17, .055), (.18, .045), (.20, .045), (.205, .02)], ('#e8e4d8', '#f0d9a0', '#d5e6e0')[k], .12, 0, (.72, .97, .06 + k * .13), (0, 1, 0), 14)
box(-.84, .84, 1.30, 1.33, -.45, -.18, '#7a5230', .7); box(-.84, .84, 1.66, 1.69, -.45, -.18, '#7a5230', .7); [flat('sachets', -.80, .80, y, y + .28, -.24, 7, 2, two=False, rep=2) for y in (1.335, 1.695)]; [turned([(0, .05), (.16, .05), (.17, .03)], c, .3, .2, (x, 1.33, -.20), (0, 1, 0), 12) for x, c in ((-.5, '#c0171d'), (-.3, '#1b7a45'), (.45, '#d8a83a'))]
for x in np.linspace(-.72, .72, 9): flat('sachets', x - .055, x + .055, 1.52, 2.06, .44 + .01 * math.sin(x * 9), 2, 5, two=True)
block((0, 2.40, .08), (1.08, .02, .72), '#a9b0b8', .4, .6, 0, .07); [turned([(0, .012), (1.44, .012)], '#8f969e', .4, .6, (x, 2.365, -.64), (0, .07, 1), 5) for x in np.linspace(-1.02, 1.02, 12)]; flat('paan', -1.02, 1.02, 2.12, 2.72, .80, 5, 2); [pipe([(x, 2.40, .78), (x, 2.70, .785)], .012, '#5f6268', .5, .6, 5) for x in (-.9, .9)]
ball((0, 2.12, .30), .055, '#fff2c4', .3, NIGHT, 10); garland([(x, 2.12 - .06 * math.sin((x + 1) / 2 * math.pi * 3) ** 2, .815) for x in np.linspace(-1.02, 1.02, 26)], .035)
name('leaf')      # a folded paan, held by a clove. The origin is the hand
turned([(0, .004), (.02, .020), (.045, .034), (.062, .036), (.07, .024)], '#2f8a2c', .35, 0, (0, -.03, .02), (0, .5, .86), 3); ball((0, .012, .066), .020, '#c22a3a', .6, 0, 8, .6); turned([(0, .003), (.03, .003), (.034, .007)], '#3a2010', .7, 0, (.0, .02, .03), (0, 1, .2), 6)
name('pudi')      # kharra in a twist of clear film
ball((0, .0, .03), .034, '#6a4524', .55, 0, 12, .8); turned([(0, .012), (.02, .006), (.05, .022)], '#d9d3c4', .15, 0, (0, .022, .03), (0, 1, 0), 9); turned([(-.003, .0125), (.003, .0125)], '#c0171d', .6, 0, (0, .032, .03), (0, 1, 0), 8)

# ---------- the crowd's things
name('tv')      # the shop's television on a table, turned to the street
box(-.75, .75, .72, .76, -.30, .30, '#7a5230', .6, 0, .004); [box(x, x + .05, 0, .72, z, z + .05, '#5f3f24', .7) for x in (-.72, .67) for z in (-.28, .23)]; box(-.62, .62, .90, 1.62, -.06, -.01, '#121316', .3, .2, .008); flat('tv', -.585, .585, .94, 1.585, -.006, two=False, layer=ALWAYS, rough=.2); box(-.14, .14, .76, .92, -.08, .02, '#121316', .3, .2); [box(x - .13, x + .13, .76, 1.18, -.18, .10, '#17171b', .6, 0, .01) for x in (-.86 + .24, .86 - .24) if 0]
name('tripod')
for k in range(3): a = k * 2.094; pipe([(0, .95, 0), (math.sin(a) * .38, 0, math.cos(a) * .38)], .012, '#1b1c20', .4, .4, 6)
pipe([(0, .95, 0), (0, 1.42, 0)], .012, '#8f949c', .3, .8, 6); [turned([(0, .013), (.052, .013)], '#fff6e2', .3, ALWAYS, (math.cos(k / 20 * math.tau) * .16, 1.52 + math.sin(k / 20 * math.tau) * .16, 0), (-math.sin(k / 20 * math.tau), math.cos(k / 20 * math.tau), 0), 6) for k in range(20)]; box(-.038, .038, 1.44, 1.60, -.006, .004, '#0c0d10', .15, .3, .003)
name('beacon')      # on the roof of an official car
box(-.42, .42, 0, .05, -.09, .09, '#1a1b1e', .4, .3, .006); box(-.40, -.06, .05, .13, -.075, .075, '#ff2618', .2, ALWAYS, .012); box(.06, .40, .05, .13, -.075, .075, '#2a5cff', .2, ALWAYS, .012); box(-.05, .05, .05, .12, -.07, .07, '#d8dade', .2, .7, .006)
name('umbrella')      # black, a little worn. The origin is the hand
pipe([(0, -.10, 0), (0, .86, 0)], .008, '#c9ccd2', .3, .9, 6); pipe([(0, -.10, 0), (0, -.15, .02), (.0, -.15, .06), (0, -.10, .075)], .012, '#5a3a20', .5, 0, 6)
for k in range(8):
    a, b = k / 8 * math.tau, (k + 1) / 8 * math.tau; P = lambda w, r, y: (math.sin(w) * r, y, math.cos(w) * r); loft([[P(a, r, y), P((a + b) / 2, r * .965, y - .012), P(b, r, y), P(b, r, y - .004), P((a + b) / 2, r * .965, y - .016), P(a, r, y - .004)] for r, y in ((.015, .86), (.22, .83), (.40, .75), (.54, .62))], '#17181c', .8); pipe([P(a, .02, .56), P(a, .33, .77)], .003, '#b9bcc2', .3, .9, 4)
name('tray')      # cutting chai for everybody
box(-.20, .20, -.008, .004, -.14, .14, '#c9ccd2', .2, .95, .004)
for k in range(6): p = (-.12 + (k % 3) * .12, .004, -.055 + (k // 3) * .11); turned([(0, .022), (.075, .030), (.076, .028), (.06, .026)], '#cfe0dc', .08, 0, p, (0, 1, 0), 10); turned([(.004, .020), (.056, .0255), (.057, .002)], '#9a5a22', .3, 0, p, (0, 1, 0), 10)
name('broom'); pipe([(0, .55, 0), (0, -.45, 0)], .013, '#c9a468', .7, 0, 6); [pipe([(0, -.40, 0), (math.sin(a) * .13 * (1 + .1 * (k % 3)), -.98, math.cos(a) * .035)], .006, '#b08a4a', .95, 0, 3) for k in range(16) for a in [k / 16 * math.tau]]
name('pad'); box(-.075, .075, -.10, .10, -.006, .006, '#1b3c8f', .6); box(-.070, .070, -.095, .085, .006, .009, '#f7f4ec', .8)
name('scrap')      # the scrap dealer's handcart: planks, four cycle wheels, what the neighbourhood threw out
box(-.62, .62, .70, .75, -1.05, 1.05, '#8a5a34', .85, 0, .004); [box(-.62, .62, .66, .70, z - .04, z + .04, '#6d4526', .9) for z in (-.9, 0, .9)]
for x in (-.66, .66):
    for z in (-.66, .66): c = (x, .335, z); [pipe([(x, .335 + math.sin(k / 22 * math.tau) * .32, z + math.cos(k / 22 * math.tau) * .32), (x, .335 + math.sin((k + 1) / 22 * math.tau) * .32, z + math.cos((k + 1) / 22 * math.tau) * .32)], .014, '#1b1b1d', .8, 0, 5) for k in range(22)]; [pipe([c, (x, .335 + math.sin(a) * .31, z + math.cos(a) * .31)], .003, '#b9bcc2', .35, .9, 3) for a in np.linspace(0, math.tau, 12, False)]
    pipe([(x, .335, -.66), (x, .335, .66)], .012, '#3a3b40', .5, .6, 6)
pipe([(-.5, .74, -1.05), (-.5, .98, -1.42), (.5, .98, -1.42), (.5, .74, -1.05)], .018, '#8a5a34', .7, 0, 7)
for k in range(9): a = R.uniform(0, 3); block((R.uniform(-.38, .38), .86 + .10 * (k // 4), R.uniform(-.75, .75)), (.20, .09, .14), ('#b8956a', '#a8845a', '#c9a77a')[k % 3], .95, 0, a)
for k in range(5): turned([(0, .10), (.30, .11), (.31, .09)], ('#8e9196', '#7a3b22', '#2f6b8f')[k % 3], .5, .6, (R.uniform(-.4, .4), 1.0, R.uniform(-.7, .7)), (R.uniform(-1, 1), .4, R.uniform(-1, 1)), 12)
[pipe([(R.uniform(-.4, .4), .98, -.9), (R.uniform(-.4, .4), 1.16, .95)], .018, '#7a4a30', .8, .4, 6) for k in range(4)]
name('santra')      # the oranges of Nagpur, hidden all over the town
ball((0, 0, 0), .17, '#ff8a14', .55, .0, 18, .92); [turned([(0, .012), (.05, .008)], '#4a6a24', .8, 0, (0, .15, 0), (0, 1, 0), 6)]; loft([[(.0 + t * .16, .19 + .05 * math.sin(t * 3), z) for z in (-w, 0, w)] + [(.0 + t * .16, .186 + .05 * math.sin(t * 3), 0)] for t, w in ((0, .004), (.3, .035), (.65, .035), (1, .003))], '#3f8a2a', .5)
# what comes out of the bag. The origin is the hand, z away from it
def tri(z, r, k=.52, n=15): return [((q := r * (k + (1 - k) * (.5 + .5 * math.cos(3 * a)) ** 2.2)) * math.sin(a), q * math.cos(a) * .92, z) for a in (i / n * math.tau for i in range(n))]
name('samosa'); loft([tri(.004, .004), tri(.004, .036), tri(.010, .042), tri(.022, .037), tri(.040, .026), tri(.056, .015), tri(.066, .008), tri(.069, .002)], '#a5601a', .42); loft([tri(.008, .0425, .50), tri(.0125, .0428, .50), tri(.0165, .0395, .50)], '#6d3a0e', .5)
for k in range(9): a = k * 2.4; ball((math.sin(a) * .021, math.cos(a) * .018, .018 + k * .0032), .0036, '#c98230', .35, 0, 6)
name('biscuit'); turned([(-.004, 0), (-.004, .029), (-.0015, .0315), (.0015, .0315), (.004, .029), (.004, 0)], '#b5762f', .7, 0, (0, .004, .038), (0, .55, -.83), 22); [turned([(0, .0014), (.0006, .0014)], '#5a3110', .9, 0, (math.sin(a) * r, .004 + math.cos(a) * r * .83 + .0035, .038 + math.cos(a) * r * .55 - .0026), (0, .55, -.83), 6) for a, r in [(i / 6 * math.tau, .018) for i in range(6)] + [(0, 0)]]
name('pedha'); turned([(-.011, 0), (-.011, .018), (-.004, .0245), (.005, .0235), (.010, .016), (.0075, .007), (.0075, 0)], '#b98448', .72, 0, (0, .004, .034), (0, .4, .92), 18); [ball((math.sin(a) * .004, .008 + math.cos(a) * .003, .043), .0026, '#5c8a1e', .6, 0, 6) for a in (0, 2.1, 4.2)]
name('narangi'); ball((0, .004, .036), .032, '#f07a10', .42, 0, 18, .92); turned([(0, .0035), (.002, .0025)], '#4a6a24', .8, 0, (0, .034, .036), (0, 1, 0), 6)
name('paani'); turned([(-.085, 0), (-.085, .028), (-.080, .031)] + [(-.078 + i * .0065, .031 - (.0018 if i % 2 else 0)) for i in range(8)], '#bcdcec', .06, 0, (0, -.012, -.050), (0, .24, .97), 18); turned([(-.028, .0318), (.018, .0318)], '#1c62b8', .3, 0, (0, -.012, -.050), (0, .24, .97), 18); turned([(.018, .031), (.045, .031), (.066, .024), (.082, .0125), (.094, .0118), (.094, .0095)], '#bcdcec', .06, 0, (0, -.012, -.050), (0, .24, .97), 18)
name('goli'); box(-.028, .028, .002, .0036, .012, .052, '#c4c8ce', .22, .9); [ball((-.0205 + i * .0137, .0045, .022 + j * .020), .0052, ('#c8201c', '#f0efe9')[j], .25, 0, 8, .7) for i in range(4) for j in (0, 1)]
name('plane')      # an airliner far overhead
turned([(0, .2), (1, 1.1), (2.6, 1.75), (5, 1.95), (26, 1.95), (31, 1.4), (36, .35)], '#f2f3f5', .25, .3, (0, 0, 18), (0, 0, -1), 20); 
for s in (-1, 1): loft([[(s * x, y + t, z0 - c * q) for q, t in ((0, 0), (.3, .25), (1, 0), (.4, -.12))] for x, y, z0, c in ((1.2, -.8, 3.6, 7.4), (6, -.4, 1.0, 4.4), (17, .5, -5.2, 1.6))], '#dfe2e6', .3, .4); turned([(0, .75), (.4, .95), (2.4, .95), (3.4, .5)], '#2b4fa0', .3, .4, (s * 5.6, -1.6, 3.4), (0, 0, -1), 14); loft([[(s * x, .6 + y, -13.6 - z0 - c * q) for q in (0, .4, 1)] + [(s * x, .5 + y, -13.6 - z0 - c * .4)] for x, y, z0, c in ((.4, 0, 0, 3.2), (6.2, .5, 2.4, 1.4))], '#dfe2e6', .3, .4); ball((s * 17, .5, -5.6), .18, '#ff3020' if s > 0 else '#30ff60', .3, ALWAYS, 6)
loft([[(x, y, -12.6 - z0 - c * q) for q, x in ((0, 0), (.35, .16), (1, 0), (.35, -.16))] for y, z0, c in ((1.4, 0, 4.6), (7.2, 3.6, 2.3))], '#e2641a', .35, .2)

def pack():
    out = {}
    for n, L in PARTS.items():
        P, N, C, La, U, I = [], [], [], [], [], []; k = 0
        for o, col, rough, metal in L: a = mesh_arrays(o); P.append(game_axes(a['pos'])); N.append(game_axes(a['nrm'])); m = len(a['pos']); C.append(np.tile([*[v ** .5 for v in srgb(col)], rough], (m, 1))); La.append(np.full(m, round(metal * 100))); U.append(np.tile([10 / SZ, 10 / SH], (m, 1))); I.append(a['idx'] + k); k += m
        for p, nn, uv, i, rough, layer, col in PIC[n]: m = len(p); P.append(p); N.append(nn); C.append(np.tile([*col, rough], (m, 1))); La.append(np.full(m, round(layer * 100))); U.append(uv); I.append(i + k); k += m
        out[n] = dict(pos=np.concatenate(P), nrm=np.concatenate(N), col=np.concatenate(C), layer=np.concatenate(La), uv=np.concatenate(U), idx=np.concatenate([np.asarray(i).reshape(-1, 3) for i in I])); assert np.isfinite(out[n]['pos']).all() and np.isfinite(out[n]['nrm']).all(), n; print(n, k, 'verts', len(out[n]['idx']), 'tris', np.round(np.ptp(out[n]['pos'], 0), 2), flush=True)
    return out
M_ = pack(); import gzip as gz
if len(sys.argv) < 4:
    print(write_pack(f'{WORK}/events', M_)); open(f'{OUT}/models/events.bin.gz', 'wb').write(gz.compress(open(f'{WORK}/events.bin', 'rb').read(), 9)); open(f'{OUT}/models/events.json', 'w').write(open(f'{WORK}/events.json').read())
    from PIL import Image; Image.open(f'{WORK}/events.png').convert('RGB').save(f'{OUT}/tex/event_a.webp', quality=90, method=6); print('gz', os.path.getsize(f'{OUT}/models/events.bin.gz'), 'sheet', os.path.getsize(f'{OUT}/tex/event_a.webp'))
else:
    from common import cycles; sc = reset(); im = bpy.data.images.load(f'{WORK}/events.png'); want = sys.argv[4].split(',') if len(sys.argv) > 4 else list(M_); x0 = 0
    for n in want:
        m = M_[n]; p = m['pos']; me = bpy.data.meshes.new(n); me.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).tolist(), [], m['idx'].tolist()); uvl = me.uv_layers.new(name='UVMap'); vi = m['idx'].ravel(); uv = m['uv'][vi].copy(); uv[:, 1] = 1 - uv[:, 1]; uvl.data.foreach_set('uv', uv.ravel()); ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([m['col'][:, :3] ** 2, np.ones((len(p), 1))], 1).ravel()); la = me.attributes.new('l', 'FLOAT', 'POINT'); la.data.foreach_set('value', (m['layer'] > 100).astype(float)); nn = m['nrm']; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(np.stack([nn[:, 0], -nn[:, 2], nn[:, 1]], 1).tolist()); w = np.ptp(p[:, 0])
        o = bpy.data.objects.new(n, me); o.location = (x0 - p[:, 0].min(), 0, -min(0, p[:, 1].min())); x0 += w + .5; sc.collection.objects.link(o); mt = bpy.data.materials.new(n); mt.use_nodes = True; nt = mt.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'c'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; nt.links.new(t.outputs[0], mx.inputs[6]); nt.links.new(c.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs['Base Color']); nt.links.new(mx.outputs[2], b.inputs['Emission Color']); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'l'; nt.links.new(at.outputs['Fac'], b.inputs['Emission Strength']); b.inputs['Roughness'].default_value = .5; me.materials.append(mt)
    bpy.ops.mesh.primitive_plane_add(size=300); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6; s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3.2; s.data.angle = .02; s.rotation_euler = (.8, .2, -.5); sc.collection.objects.link(s)
    H = max(np.ptp(M_[n]['pos'][:, 1]) for n in want); c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.lens = 50; D = max(x0 * 1.45, H * 2.6 + 1); c.location = (x0 / 2 + D * .22, -D, H * .62 + D * .12); d = Vector((x0 / 2, 0, H * .45)) - c.location; c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(c); sc.camera = c; cycles(sc, 24, 1200, 560, True, 4); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.filepath = sys.argv[3]; bpy.ops.render.render(write_still=True)
