"""The school, Azad Maidan and the story: name boards, desks and bell, the stall of the Budhicha Chiwda, the great kadhai, the akhada, the clay idols and the mandal, cotton.
Colours per vertex, painted things from one sheet (story_art.mjs). The idol is the MakeHuman figure 'devi' of people.py, posed here, with six more arms.
python story.py <dir with story.png> <out dir (aaa/assets)> <people dir> [preview.png [names]]"""
import sys
PEOPLE = sys.argv.pop(3)
from painted import *
from PIL import Image
SHEET[:] = [2048., 2048.]
CELL.update(gate=(0, 64, 1280, 160), motto=(1280, 64, 768, 160), black=(0, 224, 1024, 384), mural=(1024, 224, 512, 384), notice=(1536, 224, 256, 384), klass=(1792, 224, 256, 128), office=(1792, 352, 256, 128), water=(1792, 480, 256, 128), stall=(0, 608, 1024, 256), menu=(1024, 608, 384, 256), chiwda=(1408, 608, 256, 256), news=(1664, 608, 128, 128), garland=(1664, 736, 128, 128), cotton=(1792, 608, 256, 256),
  record=(0, 864, 1024, 192), akhada=(1024, 864, 640, 192), idols=(1664, 864, 384, 192), durga=(0, 1056, 1024, 176), white=(1024, 1056, 512, 176), azad=(1536, 1056, 512, 176), devi=(0, 1232, 816, 816), back=(1024, 1232, 1024, 688), tin=(1024, 1920, 128, 128), wood=(1152, 1920, 128, 128), brick=(1280, 1920, 128, 128), jute=(1408, 1920, 128, 128), danger=(1536, 1920, 256, 128), cloth=(1792, 1920, 256, 128))
WD, IR, BR = '#7a4b28', '#2b3438', '#c08f34'
sheet = Image.open(f'{WORK}/story.png').convert('RGB'); sheet.paste(Image.open(f'{PEOPLE}/devi_c.png').convert('RGB').resize((816, 816), Image.LANCZOS), (0, 1232)); sheet.save(f'{WORK}/story{os.getpid()}.png'); os.replace(f'{WORK}/story{os.getpid()}.png', f'{WORK}/story.png')
rng = np.random.default_rng(12); PLAIN = (10 / 2048, 10 / 2048)
def raw(P, I, col, rough=.7, layer=0, N=None, uv=None):
    "a ready mesh: smooth normals of its own unless given"
    P = np.asarray(P, float); I = np.asarray(I).reshape(-1, 3)
    if N is None: n = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P); [np.add.at(N, I[:, k], n) for k in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    PIC[list(PARTS)[-1]].append((P, N, np.tile(PLAIN, (len(P), 1)) if uv is None else uv, I, rough, layer, col))
def grid(n, m): return [(i * m + j, (i + 1) * m + j, i * m + j + 1) if k == 0 else (i * m + j + 1, (i + 1) * m + j, (i + 1) * m + j + 1) for i in range(n - 1) for j in range(m - 1) for k in (0, 1)]
def wob(p, s=1.): return np.sin(p[..., 0] * 7.3 * s + p[..., 2] * 5.1 * s) * np.sin(p[..., 2] * 8.7 * s - p[..., 1] * 6.1 * s + 1.3) + .5 * np.sin(p[..., 0] * 17 * s + p[..., 1] * 13 * s) * np.cos(p[..., 2] * 19 * s)
def heap(c, R, h, cell, p=.5, n=4, amp=.02, pw=.8):
    "a heap on a round floor, in patches of one picture each"
    k = math.ceil(R / p)
    for a in range(-k, k):
        for b in range(-k, k):
            if math.hypot(max(0, abs(a + .5) - .5) * p, max(0, abs(b + .5) - .5) * p) > R: continue
            Q = np.array([[((a + j / n) * p, 0, (b + i / n) * p) for j in range(n + 1)] for i in range(n + 1)], float); r = np.hypot(Q[..., 0], Q[..., 2]); f = np.where(r > R, R / np.maximum(r, 1e-6), 1); Q[..., 0] *= f; Q[..., 2] *= f; r = np.minimum(r, R); Q[..., 1] = h * np.maximum(0, 1 - (r / R) ** 2) ** pw + amp * wob(Q, 1.2 / max(R, .3)) * np.minimum(1, (R - r) / (.15 * R)); pic(cell, Q + np.array(c), two=False, rough=.8)
def lump(c, half, cell, pw=5, n=6, amp=.02, yaw=0, tile=None, col=(1, 1, 1), rough=.9):
    "a soft block: bale, sack, bundle"
    h = np.array(half, float); C, S_ = math.cos(yaw), math.sin(yaw)
    for ax in range(3):
        for s in (-1, 1):
            u, v = [(2, 1), (0, 2), (0, 1)][ax]; tu, tv = (max(1, round(2 * h[u] / tile)), max(1, round(2 * h[v] / tile))) if tile else (1, 1)
            for a in range(tu):
                for b in range(tv):
                    q = np.zeros((n + 1, n + 1, 3)); q[..., ax] = s; U = (a + np.arange(n + 1) / n) / tu * 2 - 1; V = (b + np.arange(n + 1) / n) / tv * 2 - 1; q[..., u] = U[None]; q[..., v] = V[::-1, None]; q = q / (np.abs(q) ** pw).sum(-1, keepdims=True) ** (1 / pw) * h; w = q + np.array(c); q = q * (1 + amp * wob(w, 1.6) / np.linalg.norm(h))[..., None] ; q = np.stack([q[..., 0] * C + q[..., 2] * S_, q[..., 1], -q[..., 0] * S_ + q[..., 2] * C], -1) + np.array(c); fl = (s > 0) != (ax == 0); fl = fl if ax != 1 else s < 0; pic(cell, q if fl else q[:, ::-1], two=False, rough=rough, col=col)
def board(cell, w, h, y=0, z=0, d=.05, col='#5b3a22', rim=.05, two=False, layer=0):
    "a painted board in a frame, seen from +z (and from behind)"
    box(-w / 2 - rim, w / 2 + rim, y - rim, y + h + rim, z - d, z, col, .55, 0, .006); flat(cell, -w / 2, w / 2, y, y + h, z + .008, two=False, rough=.5, layer=layer)
    if two: flat(cell, -w / 2, w / 2, y, y + h, z - d - .008, face=-1, two=False, rough=.5, layer=layer)
def bulb(p, r=.045): ball(p, r, '#fff0c4', .3, ALWAYS, 8); turned([(0, .018), (.05, .02)], '#2a2c30', .5, .2, (p[0], p[1] + r * .8, p[2]), (0, 1, 0), 8)
def plank(x0, x1, y0, y1, z0, z1, k=1.): c = np.array([.48, .30, .16]) * k; box(x0, x1, y0, y1, z0, z1, '#%02x%02x%02x' % tuple(int(255 * v) for v in np.clip(c * (.92 + .16 * rng.random()), 0, 1)), .62, 0, .006)

# ================================================================ the school
name('s_gate'); board('gate', 9.2, 1.15, d=.08, col='#0f2148', rim=.06)
name('s_gable'); board('gate', 9.6, 1.2, d=.06, col='#7c2e29', rim=.08)
name('s_motto'); flat('motto', -2.9, 2.9, 0, 1.2, 0, two=False, rough=.85)
name('s_black'); flat('black', -2.06, 2.06, 0, 1.3, 0, two=False, rough=.8)
name('s_mural'); flat('mural', -1.7, 1.7, 0, 2.55, 0, two=False, rough=.85)
name('s_notice'); board('notice', 1.0, 1.5, col='#7a4b28')
name('s_class'); board('klass', .62, .31, d=.02, rim=.015)
name('s_office'); board('office', .9, .45, d=.02, rim=.015)
name('s_water'); flat('water', -.8, .8, 0, .62, 0, two=False)
name('desk')      # the long desk and its seat on one iron frame: the seat is behind (-z)
for x in (-.52, .52):
    pipe([(x, .02, .30), (x, .70, .22), (x, .74, -.06)], .016, IR, .5, .4, 6); pipe([(x, .02, .34), (x, .02, -.62)], .018, IR, .5, .4, 6); pipe([(x, .02, -.52), (x, .42, -.46), (x, .43, -.30)], .016, IR, .5, .4, 6); pipe([(x, .42, -.46), (x, .82, -.58)], .014, IR, .5, .4, 6)
block((0, .745, .10), (.68, .013, .21), WD, .45, 0, 0, -.10); block((0, .60, .10), (.62, .009, .17), '#6a4022', .55); block((0, .445, -.40), (.68, .014, .15), WD, .45); block((0, .78, -.575), (.68, .06, .010), WD, .45, 0, 0, .25)
name('books'); [block((-.20 + .02 * k, .012 + .024 * k, .02 * k), (.10, .011, .14), c, .6, 0, .2 * k) for k, c in enumerate(('#b3271e', '#1c4d9c', '#e0b030'))]; block((.22, .008, .03), (.11, .007, .15), '#f4f1e6', .8, 0, -.25)
name('chair')      # the teacher's
for x in (-.21, .21): box(x - .02, x + .02, 0, .92, -.24, -.20, WD, .5); box(x - .02, x + .02, 0, .43, .18, .22, WD, .5); box(x - .012, x + .012, .20, .23, -.2, .18, WD, .5)
box(-.24, .24, .43, .46, -.24, .24, '#8a5630', .45, 0, .006); [box(-.2, .2, y, y + .07, -.235, -.215, '#8a5630', .45, 0, .005) for y in (.58, .72, .86)]
name('globe'); turned([(0, .09), (.02, .09), (.03, .02), (.10, .015)], WD, .4, 0, (0, 0, 0), (0, 1, 0), 18); ball((0, .25, 0), .125, '#2f78b8', .25, 0, 20); tube([(math.sin(a) * .145, .25 + math.cos(a) * .145, 0) for a in np.linspace(.4, math.pi + .4, 16)], .006, BR, .3, .9, 6)
for a, h, r in ((.3, .03, .062), (1.4, -.02, .055), (2.7, .05, .05), (4.4, -.05, .06), (5.3, .045, .045)): d = np.array([math.sin(a), h * 6, math.cos(a)]); d /= np.linalg.norm(d); turned([(0, r), (.004, r * .7)], '#5a9a4a', .4, 0, tuple(np.array([0, .25, 0]) + d * .1155 * (1 - .06)), tuple(d), 9, .7)
name('almirah'); box(-.45, .45, .06, 1.95, -.24, .24, '#7d8a84', .4, .35, .012); [box(x - .215, x + .215, .12, 1.9, .24, .25, '#8a9891', .4, .35, .004) for x in (-.22, .22)]; box(.02, .05, .9, 1.06, .25, .28, '#c9ccd0', .3, .8); [box(x - .03, x + .03, 0, .06, -.2, .2, '#4a524e', .5) for x in (-.38, .38)]
name('gongstand')      # two posts, a beam, the rope: the gong hangs at (0, 1.86)
for x in (-.62, .62): box(x - .055, x + .055, 0, 2.3, -.055, .055, WD, .6, 0, .008); block((x, .06, 0), (.10, .06, .30), '#6d675f', .9)
box(-.8, .8, 2.3, 2.42, -.06, .06, WD, .6, 0, .01); pipe([(0, 2.3, 0), (0, 2.16, 0)], .008, '#c9b48a', .9)
name('gong')      # origin: where it hangs
pipe([(0, 0, 0), (0, -.10, 0)], .006, '#c9b48a', .9); turned([(-.022, .20), (-.016, .235), (.010, .245), (.020, .225), (.014, .20), (.016, .10), (.030, .07), (.034, .02)], BR, .24, .95, (0, -.33, 0), (0, 0, 1), 40)
name('mallet'); pipe([(0, 0, -.02), (0, 0, .30)], .012, WD, .6); turned([(-.06, .035), (-.05, .042), (.05, .042), (.06, .035)], '#8a5630', .5, 0, (0, 0, .31), (0, 1, 0), 16)
name('tiranga')      # the flag, waving: origin at its top corner on the pole
P = lambda u, v: (.02 + 1.75 * u, -1.17 * v - .10 * u * u, .11 * math.sin(u * 8 + v * .6) * u)
for i, c in enumerate(('#ff8a1c', '#ffffff', '#0f7a2e')): Q = [P(u, (i + v) / 3) for v in (0, .5, 1) for u in np.linspace(0, 1, 15)]; raw(Q, grid(3, 15), tuple(int(c[k:k + 2], 16) / 255 for k in (1, 3, 5)), .8)
for s in (-1, 1): C0 = np.array(P(.5, .5)); ang = np.linspace(0, math.tau, 25); rr = [(C0 + [math.cos(a) * r, math.sin(a) * r, s * .012]) for r in (.135, .155) for a in ang]; raw(rr, grid(2, 25) if s > 0 else [q[::-1] for q in grid(2, 25)], (.05, .12, .45), .8); [raw([C0 + [0, 0, s * .012], C0 + [math.cos(a - .03) * .135, math.sin(a - .03) * .135, s * .012], C0 + [math.cos(a + .03) * .135, math.sin(a + .03) * .135, s * .012]], [(0, 1, 2)] if s > 0 else [(0, 2, 1)], (.05, .12, .45), .8) for a in np.arange(24) / 24 * math.tau]

# ================================================================ the stall of the old woman's chiwda: the counter looks to +z, the seller stands behind it (z = -.75)
name('stall')
for x in (-2.55, 2.55):
    for z, h in ((-1.55, 2.75), (.62, 3.05)): box(x - .06, x + .06, 0, h, z - .06, z + .06, '#1f6a4a', .5, 0, .01)
box(-2.6, 2.6, 0, .92, -.02, .52, '#b8382c', .55, 0, .02); flat('cloth', -2.55, 2.55, .10, .84, .528, two=False, rep=1); box(-2.68, 2.68, .92, .98, -.08, .62, '#d9d4c8', .25, 0, .012); box(-2.62, 2.62, 0, .10, -.03, .54, '#5a1a14', .6)
box(-2.55, 2.55, 0, 2.7, -1.62, -1.57, '#2f86a8', .6); [box(x0, x0 + .02, .1, 2.7, -1.57, -.05, '#2f86a8', .6) for x0 in (-2.6, 2.58)]
for y in (1.15, 1.62, 2.08):      # shelves with jars and packets
    box(-2.45, 2.45, y, y + .03, -1.57, -1.25, WD, .5)
    for k in range(17):
        x = -2.3 + k * .2875; j = (k * 7 + int(y * 10)) % 5
        if j < 3: c = ('#d99a2c', '#b5602c', '#c9481c')[j]; turned([(0, .075), (.17, .078), (.20, .055)], c, .25, 0, (x, y + .03, -1.41), (0, 1, 0), 10); turned([(0, .06), (.035, .06)], ('#c4161c', '#e8b325', '#1c7a4a')[j], .4, 0, (x, y + .23, -1.41), (0, 1, 0), 10)
        else: lump((x, y + .13, -1.40), (.085, .10, .05), 'chiwda', 4, 3, .01)
A = [(-2.95, 3.12, 1.35), (2.95, 3.12, 1.35), (2.95, 2.78, -1.75), (-2.95, 2.78, -1.75)]      # the roof: tin sheets on wood, a striped cloth hanging before it
for k in range(22): x = -2.95 + 5.9 * (k + .5) / 22; block((x, 2.955, -.2), (.128, .010, 1.56), '#9aa4a8' if k % 2 else '#8c969b', .4, .5, 0, .1095)
for z, y in ((-1.55, 2.74), (.62, 3.0), (1.3, 3.05)): box(-2.9, 2.9, y - .05, y, z - .03, z + .03, WD, .6)
for k in range(30): x = -2.95 + 5.9 * k / 30; w = 5.9 / 30; c = ((.77, .07, .10), (.98, .92, .80))[k % 2]; raw([(x, 3.11, 1.36), (x + w, 3.11, 1.36), (x + w, 2.84, 1.44), (x + w / 2, 2.74, 1.45), (x, 2.84, 1.44)], [(0, 4, 3), (0, 3, 2), (0, 2, 1)], c, .85); raw([(x, 3.11, 1.355), (x + w, 3.11, 1.355), (x + w, 2.84, 1.435), (x + w / 2, 2.74, 1.445), (x, 2.84, 1.435)], [(3, 4, 0), (2, 3, 0), (1, 2, 0)], c, .85)
box(-2.75, 2.75, 3.16, 4.46, 1.00, 1.06, '#5a0508', .5, 0, .01); flat('stall', -2.62, 2.62, 3.20, 4.42, 1.07, two=False, rough=.4, layer=0); [pipe([(x, 3.0, .62), (x, 4.3, 1.0)], .025, IR, .5, .4) for x in (-2.2, 0, 2.2)]
for k in range(12): bulb((-2.62 + k * 5.24 / 11, 4.53, 1.05), .035)
flat('menu', -2.45, -1.35, 1.25, 1.98, .34, two=False); box(-2.49, -1.31, 1.21, 2.02, .31, .335, WD, .5); [pipe([(x, .98, .32), (x, 1.22, .32)], .014, IR, .5, .4) for x in (-2.3, -1.5)]
for x, w in ((.45, .78), (1.55, .78)):      # two glass cases full of chiwda
    box(x - w / 2, x + w / 2, .98, 1.02, .02, .50, '#8a8f94', .35, .6); [box(a - .012, a + .012, 1.02, 1.52, b - .012, b + .012, '#b9bec4', .3, .8) for a in (x - w / 2 + .012, x + w / 2 - .012) for b in (.032, .488)]; box(x - w / 2, x + w / 2, 1.52, 1.55, .02, .50, '#8a8f94', .35, .6)
    lump((x, 1.17, .26), (w / 2 - .02, .16, .215), 'chiwda', 6, 6, .03, tile=.35); heap((x, 1.30, .26), .21, .13, 'chiwda', .3, 4, .012)
turned([(0, .02), (.05, .20), (.12, .29), (.135, .30), (.13, .28)], '#b8bcc2', .3, .9, (-.35, .98, .24), (0, 1, 0), 28); heap((-.35, 1.085, .24), .28, .17, 'chiwda', .28, 5, .012)      # the big open bowl
for k, (c, r) in enumerate((('#c9a06a', .11), ('#a32018', .11), ('#7d3a5a', .11))): turned([(0, .07), (.04, r), (.07, r + .01)], '#c9ccd2', .3, .9, (-1.05 + k * .24 - .06, .98, .42), (0, 1, 0), 18); [ball((-1.11 + k * .24 + math.cos(j * 2.4) * .06 * (j / 9) ** .5, 1.04 + .02 * (1 - j / 9), .42 + math.sin(j * 2.4) * .075 * (j / 9) ** .5), .028, c, .5, 0, 7) for j in range(9)]
box(-1.0, -.75, .98, 1.03, .04, .24, '#c9ccd2', .3, .8); pipe([(-.875, 1.03, .14), (-.875, 1.45, .14)], .012, BR, .3, .9); pipe([(-1.1, 1.45, .14), (-.65, 1.45, .14)], .010, BR, .3, .9)      # the scales
for s in (-1, 1): [pipe([(-.875 + s * .225, 1.45, .14), (-.875 + s * .225 + a, 1.20, .14 + b)], .003, BR, .3, .9, 4) for a, b in ((.09, 0), (-.05, .08), (-.05, -.08))]; turned([(0, .04), (.02, .10), (.025, .10)], BR, .25, .95, (-.875 + s * .225, 1.18, .14), (0, 1, 0), 18)
for k in range(9): x = -2.4 + k * .6; pipe([(x, 2.98, .75), (x, 2.55, .75)], .004, '#d8c9a0', .9, 0, 4); [lump((x, 2.50 - j * .17, .75), (.06, .075, .035), 'chiwda', 4, 3, .01) for j in range(2)]      # packets on strings
for x in (-1.4, 1.4): bulb((x, 2.62, -.2), .06)
name('tawa')      # the roasting stove beside it: a clay oven, a kadhai, chiwda in it. Fire under it at (0, .25, .45)
for k in range(14): a = k / 14 * math.tau; c = '#%02x%02x%02x' % tuple(int(v * (.85 + .3 * rng.random())) for v in (150, 74, 48)); [block((math.sin(a + j * .22) * .47, .08 + j * .15, math.cos(a + j * .22) * .47), (.10, .07, .06), c, .9, 0, a + j * .22) for j in range(4) if not (abs(math.remainder(a, math.tau)) < .5 and j < 2)]
turned([(0, .05), (.05, .28), (.14, .47), (.23, .56), (.245, .58), (.235, .545), (.14, .45), (.06, .27)], '#23262a', .45, .7, (0, .54, 0), (0, 1, 0), 36); heap((0, .695, 0), .485, .10, 'chiwda', .32, 5, .02); [tube([(s * .56, .77, -.08), (s * .67, .81, -.06), (s * .67, .81, .06), (s * .56, .77, .08)], .014, '#23262a', .45, .7) for s in (-1, 1)]
for k in range(5): a = -.4 + k * .2; pipe([(math.sin(a) * .15, .06, .1), (math.sin(a) * .75, .05 + .03 * (k % 2), .85)], .035, '#5a3a22', .9, 0, 7)
[ball((math.cos(k * 2.4) * .24 * (k / 22) ** .5, .05 + .05 * (1 - k / 22), .12 + math.sin(k * 2.4) * .26 * (k / 22) ** .5), .030 + .012 * (k % 3), ('#ff7a22', '#ff4a10', '#5a1c0c')[k % 3], .9, ALWAYS if k % 3 < 2 else 0, 6) for k in range(22)]      # embers; the flames are the game's own
name('jhara'); pipe([(0, 0, 0), (0, 0, .85)], .013, '#8e959c', .35, .8); turned([(0, .13), (.012, .135), (.02, .12)], '#8e959c', .35, .8, (0, -.01, .96), (0, 1, 0), 22); pipe([(0, 0, -.02), (0, 0, .16)], .019, WD, .6)      # the perforated ladle: origin = the hand
name('cone')      # a paper cone of chiwda for the hand: the origin is the grip
P = [[(math.sin(a) * r, y, math.cos(a) * r) for a in np.linspace(0, math.tau, 13)] for y, r in ((.075, .046), (.0, .025), (-.085, .003))]; pic('news', P, rough=.9); heap((0, .068, 0), .042, .026, 'chiwda', .06, 3, .003)
name('trays')      # what goes into it: poha, peanuts, roasted gram, chillies, onions, lemons, on a low plank
box(-1.5, 1.5, .30, .36, -.45, .45, WD, .6, 0, .01); [box(x - .05, x + .05, 0, .30, -.4, .4, '#5d3a20', .7) for x in (-1.3, 1.3)]
for i, (cx, cz, c, n, r) in enumerate(((-1.12, .2, None, 0, 0), (-.40, .2, '#b5653a', 46, .020), (.34, .2, '#e6c14a', 50, .018), (1.10, .2, '#b3180e', 26, .03), (-.75, -.22, '#8a3d63', 15, .048), (.0, -.22, '#e9d23a', 15, .040), (.75, -.22, '#3f7a24', 22, .03))):
    turned([(0, .22), (.02, .27), (.075, .30), (.085, .305), (.075, .28), (.03, .255)], '#b08a4c' if i % 2 else '#c9ccd2', .5 if i % 2 else .3, 0 if i % 2 else .85, (cx, .36, cz), (0, 1, 0), 24)
    if not n: heap((cx, .40, cz), .27, .12, 'chiwda', .27, 4, .01)
    for j in range(n):
        q = (j / n) ** .5 * .22; a = j * 2.399; p = (cx + math.cos(a) * q, .40 + .11 * (1 - q / .24) + .02, cz + math.sin(a) * q)
        if c in ('#b3180e', '#3f7a24'): b = a * 3; tube([(p[0] - math.cos(b) * .05, p[1], p[2] - math.sin(b) * .05), (p[0], p[1] + .015, p[2]), (p[0] + math.cos(b) * .055, p[1] - .004, p[2] + math.sin(b) * .055)], [.010, .011, .002], c, .3, 0, 5)
        else: ball(p, r, c, .45, 0, 7, 1.15 if r > .03 else .8)
name('sitbench'); [plank(-.95, .95, .42, .46, z - .13, z + .13) for z in (-.14, .14)]; [box(x - .04, x + .04, 0, .42, -.24, .24, '#5d3a20', .7, 0, .008) for x in (-.75, .75)]
name('hightable'); turned([(0, .22), (.03, .22), (.05, .04), (1.0, .035), (1.02, .30), (1.05, .30)], '#c9ccd2', .3, .85, (0, 0, 0), (0, 1, 0), 24)
name('sack'); lump((0, .34, 0), (.27, .34, .21), 'jute', 3.2, 6, .05); turned([(0, .10), (.05, .05), (.12, .11), (.14, .12)], '#a5854f', .95, 0, (0, .62, 0), (0, 1, 0), 12); [ball((math.cos(k * 2.4) * .06 * (k / 7) ** .5, .77 + .015 * (k % 3), math.sin(k * 2.4) * .06 * (k / 7) ** .5), .035, '#9a4a70', .4, 0, 8) for k in range(8)]
name('basket')      # lemons in a cane basket
turned([(0, .17), (.06, .21), (.17, .25), (.19, .255), (.17, .235), (.05, .19)], '#a9813f', .85, 0, (0, 0, 0), (0, 1, 0), 22); [turned([(-.006, r), (.006, r)], '#7e5c28', .9, 0, (0, y, 0), (0, 1, 0), 22) for y, r in ((.05, .211), (.10, .230), (.15, .246))]; [ball((math.cos(k * 2.4) * .19 * (k / 30) ** .5, .17 + .05 * (1 - k / 30), math.sin(k * 2.4) * .19 * (k / 30) ** .5), .036, ('#ecd53c', '#e2c52c', '#c9d23c')[k % 3], .35, 0, 9, 1.15) for k in range(30)]
name('chilli')      # red chillies on a cloth in a flat basket
turned([(0, .20), (.05, .27), (.09, .30), (.075, .28)], '#a9813f', .85, 0, (0, 0, 0), (0, 1, 0), 22)
for k in range(46): q = (k / 46) ** .5 * .24; a = k * 2.399; b = a * 5.1; p = (math.cos(a) * q, .07 + .07 * (1 - q / .26) + .008 * (k % 3), math.sin(a) * q); tube([(p[0] - math.cos(b) * .055, p[1], p[2] - math.sin(b) * .055), (p[0], p[1] + .018, p[2]), (p[0] + math.cos(b) * .06, p[1], p[2] + math.sin(b) * .06)], [.011, .012, .002], ('#b3180e', '#c4261a', '#8e120c')[k % 3], .25, 0, 5)
name('gchilli')      # the same, green: what the kachha chiwda needs
turned([(0, .20), (.05, .27), (.09, .30), (.075, .28)], '#a9813f', .85, 0, (0, 0, 0), (0, 1, 0), 22)
for k in range(46): q = (k / 46) ** .5 * .24; a = k * 2.399; b = a * 5.1; p = (math.cos(a) * q, .07 + .07 * (1 - q / .26) + .008 * (k % 3), math.sin(a) * q); tube([(p[0] - math.cos(b) * .055, p[1], p[2] - math.sin(b) * .055), (p[0], p[1] + .018, p[2]), (p[0] + math.cos(b) * .06, p[1], p[2] + math.sin(b) * .06)], [.011, .012, .002], ('#3f8a22', '#5aa02c', '#2f7019')[k % 3], .25, 0, 5)
name('tin')      # the old masala tin: origin at its foot
turned([(0, .150), (.006, .156), (.10, .156), (.106, .150)], '#c9a03c', .3, .85, (0, 0, 0), (0, 1, 0), 32); turned([(0, .160), (.030, .160), (.036, .150)], '#d8ae46', .25, .9, (0, .100, 0), (0, 1, 0), 32)
P = [[(-.105 + .21 * j / 4, .1375, -.105 + .21 * i / 4) for j in range(5)] for i in range(5)]; pic('tin', P, two=False, rough=.4); turned([(0, .02), (.02, .026), (.035, .012)], BR, .3, .9, (0, .137, 0), (0, 1, 0), 14)
name('crate'); [plank(-.32, .32, .02 + k * .10, .11 + k * .10, z - .008, z + .008) for z in (-.21, .21) for k in range(3)]; [plank(x - .008, x + .008, .02 + k * .10, .11 + k * .10, -.2, .2) for x in (-.315, .315) for k in range(3)]; box(-.31, .31, 0, .02, -.2, .2, '#5d3a20', .7); [lump((-.2 + .2 * (k % 3), .22 + .12 * (k // 6), -.1 + .2 * (k // 3 % 2)), (.09, .09, .09), 'chiwda', 4, 3, .01, k * .3) for k in range(12)]
# the crate that is tied on to the bike, and what is bought into it: a third of it each
name('bcrate'); [plank(-.32, .32, .02 + k * .10, .11 + k * .10, z - .008, z + .008) for z in (-.21, .21) for k in range(3)]; [plank(x - .008, x + .008, .02 + k * .10, .11 + k * .10, -.2, .2) for x in (-.315, .315) for k in range(3)]; box(-.31, .31, 0, .02, -.2, .2, '#5d3a20', .7); box(-.31, .31, .02, .15, -.2, .2, '#b79a66', .95)
for x in (-.19, .19): tube([(x, -.10, -.235), (x, .06, -.232), (x, .20, -.228), (x, .325, -.222), (x + .006, .345, -.12), (x - .004, .35, 0), (x + .006, .345, .12), (x, .325, .222), (x, .20, .228), (x, .06, .232), (x, -.10, .235)], .009, '#d9c9a0', .9, 0, 6)
def third(c, n, f): [f(((-.085 + .17 * ((k * .618) % 1)) + c, .175 + .10 * (k / n) ** 1.6, -.165 + .33 * ((k * .381 + .13) % 1)), k) for k in range(n)]
name('bonion'); third(-.205, 26, lambda p, k: ball(p, .037 + .006 * (k % 3) / 2, ('#8e3a55', '#a14a63', '#7b2f49')[k % 3], .35, 0, 9, .9))
name('blemon'); third(0, 30, lambda p, k: ball(p, .033, ('#ecd53c', '#e2c52c', '#c9d23c')[k % 3], .35, 0, 9, 1.15))
name('bchilli'); third(.205, 44, lambda p, k: tube([(p[0] - math.cos(k * 1.7) * .05, p[1], p[2] - math.sin(k * 1.7) * .05), (p[0], p[1] + .014, p[2]), (p[0] + math.cos(k * 1.7) * .055, p[1], p[2] + math.sin(k * 1.7) * .055)], [.011, .012, .002], ('#3f8a22', '#5aa02c', '#2f7019')[k % 3], .28, 0, 5))

# ================================================================ the biggest chiwda in the world
name('gkadhai')      # 6.4 m across, on a wall of bricks; the heap inside is a piece of its own
R0 = 2.35
for j in range(6):
    for k in range(44):
        a = (k + (j % 2) * .5) / 44 * math.tau
        if any(abs(math.remainder(a - g, math.tau)) < .16 for g in (0, math.pi / 2, math.pi, -math.pi / 2)) and j < 4: continue
        c = '#%02x%02x%02x' % tuple(int(v * (.8 + .35 * rng.random())) for v in (158, 74, 48)); block((math.sin(a) * R0, .085 + j * .16, math.cos(a) * R0), (.155, .072, .13), c, .92, 0, a, 0, .012)
turned([(0, .3), (.06, 1.3), (.28, 2.2), (.62, 2.85), (1.0, 3.18), (1.04, 3.24), (1.07, 3.22), (1.03, 3.13), (.66, 2.78), (.32, 2.12), (.12, 1.25), (.10, .2)], '#3a3d41', .38, .8, (0, .82, 0), (0, 1, 0), 72)
for a in (0, math.pi / 2, math.pi, -math.pi / 2): f = lambda u, y, r: (math.sin(a + u) * r, y, math.cos(a + u) * r); tube([f(-.17, 1.80, 3.18), f(-.14, 1.92, 3.50), f(.14, 1.92, 3.50), f(.17, 1.80, 3.18)], .045, '#3a3d41', .38, .8, 8); [pipe([f(-.10 + .05 * k, .12, 1.2), f(-.16 + .08 * k, .10 + .06 * (k % 2), 3.0)], .07, ('#5a3a22', '#6b472a')[k % 2], .92, 0, 7) for k in range(5)]; [ball(f(-.16 + .32 * ((k * .618) % 1), .07 + .05 * (k % 3), 1.7 + .055 * k), .05 + .02 * (k % 3), ('#ff7a22', '#ff4a10', '#5a1c0c')[k % 3], .9, ALWAYS if k % 3 < 2 else 0, 6) for k in range(16)]
name('gheap'); heap((0, 0, 0), 2.92, .75, 'chiwda', .62, 5, .05, .75)      # grows with the work
name('gladle'); pipe([(0, 0, 0), (0, 0, 2.7)], .035, WD, .6, 0, 10); loft([[(x * w, y, z) for x, y in ((-1, 0), (1, 0), (1, .03), (-1, .03))] for z, w in ((2.6, .10), (2.8, .26), (3.2, .30), (3.3, .22))], '#8e959c', .35, .8)
name('ramp')      # a wooden stage of three steps beside it, one stirs from there: solid in the game
for k in range(3): [plank(-1.1, 1.1, .26 * (k + 1) - .05, .26 * (k + 1), z - .16, z + .16, 1.1) for z in ((-1.55 + .7 * k + d) if k < 2 else (.05 + d * 1) for d in ((0, .34) if k < 2 else (0, .34, .68, 1.02)))]
for x in (-1.0, 1.0): [box(x - .05, x + .05, 0, .26 * (min(2, max(0, int((z + 1.7) / .7))) + 1) - .05, z - .05, z + .05, '#5d3a20', .7) for z in (-1.5, -.8, .1, 1.15)]; pipe([(x, .7, 1.2), (x, 1.75, 1.2)], .035, WD, .6); 
pipe([(-1.0, 1.72, 1.2), (1.0, 1.72, 1.2)], .035, WD, .6)
def poles(w, h): [pipe([(x, 0, 0), (x, h + .15, 0)], .05, '#b08a4c', .7, 0, 8) for x in (-w / 2 - .08, w / 2 + .08)]
name('banner'); poles(8, 5.8); flat('record', -4, 4, 4.25, 5.75, 0, 13, 4, .06, two=False); flat('record', -4, 4, 4.25, 5.75, -.006, 13, 4, .06, face=-1, two=False)      # printed on both sides, so that it reads the right way from the maidan too
name('bunting')      # ten metres of paper flags on a string, hanging: ends at (±5, 0)
P = [(-5 + 10 * k / 24, -.75 * (1 - (k / 12 - 1) ** 2), 0) for k in range(25)]; tube(P, .008, '#e8e2d0', .9, 0, 4)
for k in range(24):
    a, b = P[k], P[k + 1]; c = ((.95, .45, .08), (.98, .96, .90), (.07, .45, .20), (.86, .10, .16), (.98, .76, .12))[k % 5]; t = .05 * math.sin(k * 1.7); T_ = [(a[0] + .02, a[1], 0), (b[0] - .02, b[1], 0), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .34, t)]
    raw([(p[0], p[1], p[2] + .001) for p in T_], [(0, 2, 1)], c, .85); raw([(p[0], p[1], p[2] - .001) for p in T_], [(0, 1, 2)], c, .85)
name('azgate'); board('azad', 6.2, 1.12, d=.04, col='#a8401c', rim=.03)
name('horn'); [turned([(0, .03), (.10, .05), (.22, .10), (.32, .19), (.36, .25), (.352, .24), (.2, .08)], '#aab2b8', .35, .7, (s * .10, 0, 0), (s, -.12, .5), 22) for s in (-1, 1)]; box(-.06, .06, -.09, .09, -.1, .06, '#5a6268', .5, .5)

# ================================================================ the akhada
name('akboard'); board('akhada', 4.0, 1.2, col='#5e1606', rim=.05)
name('gada')      # the stone-headed mace, standing: origin at its foot
turned([(0, .02), (.03, .15), (.10, .21), (.20, .235), (.30, .21), (.37, .15), (.40, .07)], '#8f877c', .85, 0, (0, 0, 0), (0, 1, 0), 24); [turned([(-.012, r), (.012, r)], '#d9661a', .6, 0, (0, y, 0), (0, 1, 0), 24) for y, r in ((.20, .240),)]; pipe([(0, .38, 0), (0, 1.55, 0)], .021, '#8a5630', .5, 0, 10); ball((0, 1.57, 0), .035, BR, .3, .9, 10)
name('jodi'); [turned([(0, .055), (.05, .085), (.35, .095), (.52, .06), (.60, .022), (.72, .022), (.74, .032)], c, .5, 0, (s * .14, 0, 0), (s * .05, 1, 0), 16) for s, c in ((-1, '#8a5630'), (1, '#7a4824'))]; [turned([(-.01, .097), (.01, .097)], '#e0b13a', .4, 0, (s * .15, .30, 0), (s * .05, 1, 0), 16) for s in (-1, 1)]
name('naal'); turned([(-.08, .20), (-.07, .23), (.07, .23), (.08, .20)], '#7f786e', .9, 0, (0, .23, 0), (0, 0, 1), 26); pipe([(0, .15, .1), (0, .31, .1)], .02, IR, .5, .6)      # the stone wheel one lifts
name('sandpit'); heap((0, 0, 0), .75, .22, 'jute', .5, 4, .02)

# ================================================================ the goddess: figure, six more arms, crown, weapons; the lion
import gzip
Z = np.load(f'{PEOPLE}/devi.npz'); BONES = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm0', 'arm1', 'fore0', 'fore1', 'hand', 'fingA', 'fingB', 'thumb')] + [b + s for s in 'LR' for b in ('thigh0', 'thigh1', 'calf', 'foot', 'ball')] + ['tail', 'tail2']; BI = {b: i for i, b in enumerate(BONES)}; J = Z['rest'].reshape(-1, 3); AL = np.asarray(Image.open(f'{PEOPLE}/devi_c.png').convert('RGBA'))[:, :, 3] / 255.
def rot(a, b):
    a, b = np.array(a, float) / np.linalg.norm(a), np.array(b, float) / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c + 1e-9)
def armpose(S, up, fo, shift=(0, 0, 0)):
    "transforms of the bones of one arm: the upper arm looks to up, the forearm to fo"
    s, e, w = J[BI['arm0' + S]], J[BI['fore0' + S]], J[BI['hand' + S]]; A = rot(e - s, up); F = rot(w - e, fo); s1 = s + np.array(shift); e1 = s1 + A @ (e - s); T = {b + S: (A, s1 - A @ s) for b in ('arm0', 'arm1')}; T.update({b + S: (F, e1 - F @ e) for b in ('fore0', 'fore1', 'hand', 'fingA', 'fingB', 'thumb')}); return T, e1 + F @ (w - e) + F @ (J[BI['fingA' + S]] - w) * .8, F
def figure(L, T, only=None):
    p, n, uv, ix, bi, bw = [Z[f'l{L}_{k}'] for k in ('pos', 'nrm', 'uv', 'idx', 'bi', 'bw')]; ix = ix.reshape(-1, 3).astype(int); w = bw / 255.; M = np.tile(np.eye(3), (len(BONES), 1, 1)); t = np.zeros((len(BONES), 3))
    for b, (m, d) in T.items(): M[BI[b]] = m; t[BI[b]] = d
    q = np.einsum('vk,vkij,vj->vi', w, M[bi], p) + np.einsum('vk,vki->vi', w, t[bi]); nn = np.einsum('vk,vkij,vj->vi', w, M[bi], n); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); uv = np.stack([uv[:, 0], 1 - uv[:, 1]], 1); c = uv[ix].mean(1); al = AL[np.clip((c[:, 1] * AL.shape[0]).astype(int), 0, AL.shape[0] - 1), np.clip((c[:, 0] * AL.shape[1]).astype(int), 0, AL.shape[1] - 1)]; k = al > .5
    if only: a = np.isin(bi, [BI[b] for b in T]) * w; a = a.sum(1); k &= (a[ix] > .55).all(1)
    ix = ix[k]; u = np.unique(ix); m = np.zeros(len(p), int); m[u] = np.arange(len(u)); return q[u], nn[u], uv[u], m[ix]
def goddess(L, clay):
    x, y, w, h = CELL['devi']; col = (.80, .66, .50) if clay else (1, 1, 1); rough = .92 if clay else .5
    def put(q): p, n, uv, i = q; raw(p, i, col, rough, 0, n, None if clay else np.stack([(x + uv[:, 0] * w) / 2048, (y + uv[:, 1] * h) / 2048], 1))
    TR, hR, FR = armpose('R', (-.62, -.50, .55), (.10, -.28, .95)); TL, hL, FL_ = armpose('L', (.70, -.62, .30), (.30, .80, .55)); put(figure(L, {**TR, **TL})); H = {'R0': (hR, FR), 'L0': (hL, FL_)}
    for i, (u, f) in enumerate((((.92, .28, -.05), (.20, .95, .25)), ((.80, .62, -.12), (.45, .86, .20)), ((.98, -.12, -.05), (.62, .62, .48)))):
        for S, s in (('R', -1), ('L', 1)): T, hp, F = armpose(S, (u[0] * s, u[1], u[2]), (f[0] * s, f[1], f[2]), (-s * .015, -.015 - .02 * i, -.045 - .02 * i)); put(figure(L, T, True)); H[f'{S}{i + 1}'] = (hp, F)
    G = '#cdb08a' if clay else '#dba32c'; g = dict(rough=.9 if clay else .28, metal=0 if clay else .9); red = '#c9a883' if clay else '#c4101c'; e = J[BI['head']]; top = Z['l0_pos'][:, 1].max(); hz = e[2] - .005
    # the crown: three tiers, points, a plume of rays behind the head; ear pieces, waist belt, armlets, the garland
    turned([(-.085, .104), (-.070, .110), (-.045, .108), (-.035, .096), (.02, .088), (.03, .094), (.045, .092), (.055, .078), (.12, .050), (.13, .056), (.142, .052), (.15, .036), (.22, .014), (.235, .020), (.25, .004)], G, p=(0, top - .005, hz), d=(0, 1, -.06), seg=28, **g)
    for k in range(9): a = (k / 8 - .5) * 2.7; turned([(0, .012), (.045, .022), (.10, .001)], G, p=(math.sin(a) * .100, top - .062, hz + math.cos(a) * .100), d=(math.sin(a) * .3, 1, math.cos(a) * .3), seg=6, squash=.4, **g); ball((math.sin(a) * .110, top - .052, hz + math.cos(a) * .110), .010, red, .2, 0, 8)
    for k in range(25): a = (k / 24 - .5) * 4.3; r0, r1 = .15, .30 + .035 * (k % 2); c = (0, e[1] + .085, hz - .075); turned([(0, .012), ((r1 - r0) * .6, .017), (r1 - r0, .002)], G, p=(c[0] + math.sin(a) * r0, c[1] + math.cos(a) * r0, c[2]), d=(math.sin(a), math.cos(a), 0), seg=6, squash=.35, **g)
    tube([(math.sin(a) * .155, e[1] + .085 + math.cos(a) * .155, hz - .075) for a in np.linspace(-2.2, 2.2, 30)], .012, G, .28 if not clay else .9, 0 if clay else .9, 6)
    for s in (-1, 1): turned([(0, .006), (.02, .022), (.05, .012), (.075, .002)], G, p=(s * .082, e[1] + .03, hz + .02), d=(0, -1, 0), seg=10, **g)
    if not clay: P = [(math.sin(a) * .15, J[BI['spine3']][1] + .10 + math.cos(a) * .24 - .10, .135 + .035 * math.sin(max(0, -math.cos(a)) * 1.5) - .16 * max(0, math.cos(a)) ** 2) for a in np.linspace(0, math.tau, 38)]; garland(P, .024, 6, 4)
    # what the hands hold
    st = dict(rough=.9, metal=0) if clay else dict(rough=.22, metal=.95); sv = '#c4a988' if clay else '#d6dbe2'; at = lambda k, d=0: np.array(H[k][0]) + H[k][1] @ np.array([0, 0, 0]) + np.array([0, d, 0])
    a = at('R0'); d = np.array([.10, -.62, .78]); d /= np.linalg.norm(d); b = a - d * .75; c = a + d * .62; pipe([tuple(b), tuple(c)], .010, G, g['rough'], g['metal'], 8); sd = np.array([1, 0, 0])      # the trident, driven down before her
    for k in (-1, 0, 1): tube([tuple(c + sd * k * .0), tuple(c + sd * k * .075 + d * .03), tuple(c + sd * k * .085 + d * (.13 if k else .10)), tuple(c + sd * k * .055 + d * (.21 if k else .26))], [.010, .010, .009, .001], sv, st['rough'], st['metal'], 7)
    p = at('R2', .03); tube([(p[0] + math.sin(t) * .085, p[1] + .11 + math.cos(t) * .085, p[2]) for t in np.linspace(0, math.tau, 26)], .010, G, g['rough'], g['metal'], 6); [pipe([tuple(p + [0, .11, 0]), (p[0] + math.sin(t) * .085, p[1] + .11 + math.cos(t) * .085, p[2])], .004, G, g['rough'], g['metal'], 5) for t in np.arange(8) / 8 * math.tau]; [turned([(0, .009), (.028, .001)], G, p=(p[0] + math.sin(t) * .092, p[1] + .11 + math.cos(t) * .092, p[2]), d=(math.sin(t), math.cos(t), 0), seg=5, **g) for t in np.arange(16) / 16 * math.tau]      # the discus
    p = at('L2', .02); turned([(-.02, .004), (.02, .030), (.06, .045), (.10, .038), (.13, .020), (.15, .004)], '#d8c8ae' if clay else '#f7f2e8', .35, 0, tuple(p), (.2, 1, 0), 14)      # the conch
    p = at('R1'); pipe([tuple(p - [0, .05, 0]), tuple(p + [0, .07, 0])], .012, G, g['rough'], g['metal']); block(tuple(p + [0, .075, 0]), (.045, .008, .012), G, g['rough'], g['metal']); loft([[(p[0] + x, p[1] + y, p[2] + z) for x, z in ((-w, 0), (0, .005), (w, 0), (0, -.005))] for y, w in ((.08, .018), (.40, .022), (.50, .002))], sv, st['rough'], st['metal'])      # the sword
    p = at('L1'); tube([(p[0] + .03 + .10 * math.cos(t) - .10, p[1] + math.sin(t) * .34, p[2]) for t in np.linspace(-1.45, 1.45, 20)], .011, '#b08a5c' if clay else '#8a4a1c', .5, 0, 6); pipe([(p[0] - .058, p[1] - .335, p[2]), (p[0] - .058, p[1] + .335, p[2])], .003, sv, .6, 0, 4)      # the bow
    p = at('R3', .01); pipe([tuple(p - [0, .10, 0]), tuple(p + [0, .20, 0])], .010, G, g['rough'], g['metal']); ball(tuple(p + [0, .26, 0]), .055, G, g['rough'], g['metal'], 16); turned([(0, .02), (.03, .001)], G, p=tuple(p + [0, .31, 0]), d=(0, 1, 0), seg=8, **g)      # the mace
    p = at('L3', .015)      # the lotus
    for ring_, n, r, t in ((0, 8, .055, .9), (1, 6, .035, .4)): [loft([[(p[0] + math.sin(q + w) * r * m, p[1] + yy, p[2] + math.cos(q + w) * r * m) for w in (-.30 * ww, 0, .30 * ww)] for yy, m, ww in ((0, .2, .5), (.03, .9 * t + .1, 1), (.075, 1.25 * t + .1, .15))], '#d8bb98' if clay else ('#ff9cc0', '#ff6f9f')[ring_], .6) for q in np.arange(n) / n * math.tau + ring_ * .4]
name('idol'); goddess(0, False); name('idolclay'); goddess(1, True)
def meta(E, col, rough=.55, res=.045, layer=0):
    "one skin over soft balls and sausages [(x, y, z, r) or (x, y, z, r, sx, sy, sz)]"
    mb = bpy.data.metaballs.new('m'); mb.resolution = mb.render_resolution = res; mb.threshold = .3; o = bpy.data.objects.new('m', mb); bpy.context.scene.collection.objects.link(o)
    for q in E:
        e = mb.elements.new(type='ELLIPSOID' if len(q) > 4 else 'BALL'); e.co = B(*q[:3]); e.radius = q[3] * 1.35
        if len(q) > 4: e.size_x, e.size_y, e.size_z = q[4], q[6], q[5]
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles(); P = np.array([v.co for v in me.vertices]); I = np.array([t.vertices for t in me.loop_triangles]); N = np.array([v.normal for v in me.vertices]); ev.to_mesh_clear(); bpy.data.objects.remove(o); f = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); raw(f(P), I, tuple(int(col[k:k + 2], 16) / 255 for k in (1, 3, 5)), rough, layer, f(N))
def lion(clay):      # it stands across, its head to +x turned to the front; feet on y = 0
    A, M_, G_ = ('#c9aa82', '#bd9b74', '#c9aa82') if clay else ('#d08a26', '#7a3212', '#a8551a'); E = []; ro = .92 if clay else .5
    line = lambda a, b, ra, rb, n: [tuple(a[k] + (b[k] - a[k]) * t for k in range(3)) + (ra + (rb - ra) * t,) for t in np.linspace(0, 1, n)]
    E += line((-.44, .80, 0), (-.12, .78, 0), .19, .16, 5) + line((-.12, .78, 0), (.28, .80, 0), .165, .23, 6) + line((.28, .84, 0), (.50, 1.06, .04), .21, .16, 4) + [(.36, .68, .06, .15), (.36, .68, -.06, .15)]
    for x, z, s in ((-.46, .14, 1), (-.58, -.13, 1), (.30, .14, 0), (.46, -.13, 0)):
        if s: E += line((x, .72, z), (x + .13, .46, z * 1.05), .165, .10, 5) + line((x + .13, .46, z), (x - .05, .26, z), .082, .055, 5) + line((x - .05, .26, z), (x, .07, z), .053, .058, 4)
        else: E += line((x, .72, z), (x + .01, .44, z), .125, .078, 6) + line((x + .01, .44, z), (x, .24, z), .070, .054, 4) + line((x, .24, z), (x, .07, z), .054, .058, 4)
        E += [(x + .075, .050, z, .060)] + [(x + .135, .036, z + d, .030) for d in (-.040, -.013, .013, .040)]
    P = curve([(-.60, .84, 0), (-.82, .80, .02), (-.96, .92, .04), (-.92, 1.10, .05), (-1.02, 1.22, .06)], 6); E += [(*p, .040) for p in P[::2]]; meta(E, A, ro, .030)
    h = np.array([.62, 1.17, .16]); q = lambda x, y, z: tuple(h + [x, y, z]); ex = (lambda x, y, z, r: (*q(x, y, z), r))
    meta([ex(0, .02, 0, .135), ex(0, .05, .05, .11), ex(.0, -.025, .13, .072), ex(.028, -.045, .165, .042), ex(-.028, -.045, .165, .042), ex(0, -.095, .115, .050), ex(0, -.105, .145, .034), ex(.052, .062, .105, .034), ex(-.052, .062, .105, .034), ex(0, .035, .15, .036), ex(0, .005, .175, .032), ex(.075, -.02, .06, .055), ex(-.075, -.02, .06, .055)], A, ro, .017)
    for s in (-1, 1): meta([ex(s * .125, .125, -.01, .040), ex(s * .140, .150, -.01, .026)], A, ro, .017)
    # the mane: locks like flames, in rings from the face to the shoulders and down the chest
    def lock(p, d, L, w, c):
        p, d = np.array(p, float), np.array(d, float); d /= np.linalg.norm(d); u = np.cross(d, [0, 0, 1.]); u /= max(np.linalg.norm(u), 1e-6); f = [p, p + d * L * .4 + u * L * .10, p + d * L * .75 - u * L * .02 - np.array([0, .10, 0]) * L, p + d * L + u * L * .16 - np.array([0, .22, 0]) * L]; Q = curve([tuple(a) for a in f], 3); n = len(Q); tube(Q, [w * (.55 + .75 * math.sin(min(1, t * 1.25) * math.pi * .62)) * (1 - t ** 3) + .001 for t in np.linspace(0, 1, n)], c, .9 if clay else .62, 0, 6)
    for r, z, L, w, n in ((.125, .035, .20, .040, 15), (.135, -.035, .25, .048, 16), (.15, -.11, .28, .055, 16), (.16, -.20, .30, .06, 15)):
        for k in range(n): a = (k + .5 * (round(z * 100) % 2)) / n * math.tau; d = (math.sin(a), math.cos(a), -.42 - z); lock(h + [math.sin(a) * r, math.cos(a) * r * 1.05 - .01, z], d, L * (1 + .35 * max(0, -math.cos(a))) * (.9 + .2 * ((k * 7) % 3) / 2), w, (M_, G_)[(k * 5 + n) % 4 == 0])
    for k in range(16): t = k / 15; lock((.56 - .10 * t + .05 * math.sin(k * 2.1), 1.02 - .30 * t, .13 + .07 * math.cos(k * 2.6)), (.25 * math.sin(k * 1.7), -1, .35), .24, .055, M_)
    for k in range(7): a = k / 7 * math.tau; lock((-1.02, 1.21, .06), (-.35 + .5 * math.sin(a), 1, .5 * math.cos(a)), .17, .034, M_)
    e_ = '#c9aa82' if clay else '#f7e7a0'
    for s in (-1, 1): ball(q(s * .056, .030, .128), .021, e_, .15, 0, 12); clay or ball(q(s * .055, .030, .142), .011, '#17100a', .1, 0, 8)
    ball(q(0, -.012, .212), .022, '#2a1210' if not clay else A, .35, 0, 12, .8, .8)
    if not clay: loft([[q(x, y, z) for x, y in ((-.040, -.070), (.040, -.070), (.030, -.092), (-.030, -.092))] for z in (.10, .182)], '#7a1210', .4); [turned([(0, .008), (.030, .001)], '#f4ecd8', .3, 0, q(s * .030, -.066, .178), (0, -1, 0), 6) for s in (-1, 1)]
name('lion'); lion(False); name('lionclay'); lion(True)
name('plinth')      # where she stands: a painted base with lotus petals. top at .42
box(-1.35, 1.35, 0, .10, -.62, .62, '#7a0f1c', .5, 0, .01); box(-1.25, 1.25, .10, .34, -.54, .54, '#c4481a', .5, 0, .015); box(-1.32, 1.32, .34, .42, -.60, .60, '#d9a42c', .35, .5, .01); garland([(-1.27 + 2.54 * k / 50, .24 - .07 * abs(math.sin(k / 50 * math.pi * 6)), .565) for k in range(51)], .026)
for k in range(17): x = -1.2 + k * .15; loft([[(x + a, .11 + y, .56 + z) for a in (-w, 0, w)] for y, z, w in ((0, 0, .055), (.05, .03, .06), (.10, .035, .003))], '#f29cba', .6)
name('strawman')      # an idol begun: straw tied on a frame of bamboo
box(-.4, .4, 0, .06, -.3, .3, '#5d3a20', .8); pipe([(0, .06, 0), (0, 1.5, 0)], .03, '#b08a4c', .7); meta([(0, y, 0, r) for y, r in ((.95, .15), (1.05, .15), (1.15, .13), (1.25, .15), (1.35, .14), (1.55, .09), (1.62, .10))] + [(s * (.05 + .10 * t), .9 - .75 * t, .02, .10 - .03 * t) for s in (-1, 1) for t in np.linspace(0, 1, 9)] + [(s * (.12 + .30 * t), 1.36 + .12 * t, 0, .065) for s in (-1, 1) for t in np.linspace(0, 1, 7)], '#c9a65c', .95, .045); [turned([(-.008, r), (.008, r)], '#6d4a20', .9, 0, (0, y, 0), (0, 1, 0), 14, .9) for y, r in ((1.0, .145), (1.12, .13), (1.25, .145), (1.36, .135))]
name('clayheap'); lump((0, .22, 0), (.62, .28, .46), 'jute', 2.4, 7, .10, .3, None, (.62, .50, .42)); lump((.5, .12, .35), (.18, .14, .15), 'jute', 2.4, 5, .06, .3, None, (.62, .50, .42)); turned([(0, .13), (.24, .17), (.25, .175), (.24, .16)], '#3c6a9a', .4, 0, (-.75, 0, .35), (0, 1, 0), 18); turned([(0, .155), (.004, .155)], '#6a5a4c', .3, 0, (-.75, .20, .35), (0, 1, 0), 18)
name('paints'); box(-.5, .5, .70, .74, -.3, .3, WD, .6); [box(x - .03, x + .03, 0, .70, z - .03, z + .03, WD, .6) for x in (-.45, .45) for z in (-.25, .25)]; [turned([(0, .045), (.10, .05), (.105, .045)], '#d8d4c8', .5, 0, (-.4 + k * .16, .74, -.05 + .12 * (k % 2)), (0, 1, 0), 12) for k in range(6)]; [turned([(0, .043), (.003, .043)], c, .3, 0, (-.4 + k * .16, .842, -.05 + .12 * (k % 2)), (0, 1, 0), 12) for k, c in enumerate(('#c4101c', '#e8b325', '#1c4d9c', '#0f7a2e', '#f7f2e8', '#ff8a1c'))]
name('wsign'); board('idols', 2.6, 1.3, col='#0f3550')

# ================================================================ the mandal of the goddess: opens to +z, the stage behind
name('pandal')
for x in (-5, -1.7, 1.7, 5):
    for z in (-4.5, 0, 4): pipe([(x, 0, z), (x, 5.2, z)], .06, '#b08a4c', .7, 0, 8)
box(-4.9, 4.9, 0, .55, -4.6, -1.2, '#7a2018', .7, 0, .02); box(-4.95, 4.95, .55, .62, -4.65, -1.15, '#c9a04a', .5, 0, .01); [box(-1.4, 1.4, 0, .40 - .2 * k, -1.2 + .32 * k, -.88 + .32 * k, '#8a2a20', .7, 0, .01) for k in range(2)]
flat('back', -4.0, 4.0, .62, 5.4, -4.4, 2, 2, two=False, rough=.8, layer=CLOTH)
def drape(P0, P1, y0, y1, n, a, b, depth=.10, out=(0, 0, 1)):      # a curtain in folds, two colours by turns
    P0, P1 = np.array(P0, float), np.array(P1, float); o = np.array(out, float)
    for k in range(n):
        q = [P0 + (P1 - P0) * (k + t) / n + o * depth * math.sin(math.pi * t) for t in np.linspace(0, 1, 5)]; V = [(p[0], y, p[2]) for y in (y1, y0) for p in q]; c = a if k % 2 == 0 else b; raw(V, grid(2, 5), c, .85, CLOTH); raw(V, [t[::-1] for t in grid(2, 5)], c, .85, CLOTH)
RD, YE, WH = (.72, .05, .12), (.96, .68, .10), (.97, .93, .84)
drape((-5, 0, -4.5), (-4, 0, -4.4), 0, 5.2, 4, RD, YE); drape((4, 0, -4.4), (5, 0, -4.5), 0, 5.2, 4, RD, YE)
for s in (-1, 1): drape((s * 5, 0, -4.5), (s * 5, 0, 4), 0, 4.6, 26, WH, RD, .10, (-s, 0, 0))
for k in range(20):      # the ceiling: cloth in broad stripes, sagging
    z0, z1 = -4.6 + 8.7 * k / 20, -4.6 + 8.7 * (k + 1) / 20; V = [(x, 5.25 + (1 - abs(x) / 5) * 1.1 - .22 * math.sin(math.pi * abs(x) / 5), z) for z in (z0, z1) for x in np.linspace(-5.1, 5.1, 13)]; c = (YE, WH)[k % 2]; raw(V, grid(2, 13), c, .85, CLOTH); raw([(p[0], p[1] - .01, p[2]) for p in V], [t[::-1] for t in grid(2, 13)], c, .85, CLOTH)
# the front: a gate of three temple towers in cloth and gilt, the name of the mandal
for x, w, h in ((-3.6, 1.35, 6.9), (3.6, 1.35, 6.9)):
    box(x - w, x + w, 0, 4.9, 4.0, 4.35, '#c4481a', .7, CLOTH, .02); [box(x + s * (w - .16) - .14, x + s * (w - .16) + .14, 0, 4.9, 4.35, 4.48, '#d9a42c', .35, .5, .02) for s in (-1, 1)]; [box(x - w * .55, x + w * .55, y, y + 1.5, 4.35, 4.40, '#a01424', .7, CLOTH, .02) for y in (.6, 2.7)]
    for j in range(6): q = 1 - j / 6.4; box(x - w * q, x + w * q, 4.9 + j * .34, 4.9 + (j + 1) * .34 - .03, 4.17 - .30 * q, 4.17 + .30 * q, ('#d9a42c', '#c4481a')[j % 2], .5, .3 if j % 2 == 0 else CLOTH, .02)
    turned([(0, .10), (.10, .20), (.22, .16), (.30, .05), (.36, .09), (.42, .05), (.62, .004)], '#dba32c', .28, .9, (x, 6.92, 4.17), (0, 1, 0), 18); garland([(x + math.sin(a) * w * .5, 4.6 - .5 * math.sin(a + math.pi / 2) ** 2, 4.52) for a in np.linspace(-math.pi / 2, math.pi / 2, 26)], .06)
box(-2.3, 2.3, 4.3, 5.75, 4.05, 4.40, '#7a0f1c', .6, 0, .02); flat('durga', -2.22, 2.22, 4.62, 5.44, 4.41, two=False, rough=.5, layer=CLOTH); 
for j in range(5): q = 1 - j / 5.6; box(-2.2 * q, 2.2 * q, 5.75 + j * .34, 5.75 + (j + 1) * .34 - .03, 4.0, 4.45, ('#d9a42c', '#c4481a')[j % 2], .5, .3 if j % 2 == 0 else CLOTH, .02)
turned([(0, .14), (.14, .28), (.30, .22), (.42, .07), (.50, .13), (.58, .07), (.90, .004)], '#dba32c', .28, .9, (0, 7.42, 4.22), (0, 1, 0), 20)
for s in (-1, 1): garland([(s * 2.25 * (1 - t) , 4.3 - .55 * math.sin(math.pi * t), 4.5) for t in np.linspace(0, 1, 30)], .055); garland([(s * 2.25, 4.3 - 2.6 * t, 4.5) for t in np.linspace(0, 1, 26)], .05)
C5 = ('#ff4a4a', '#ffd23c', '#4fe07a', '#5aa8ff', '#ff7ad0')
for k in range(34): x = -4.9 + 9.8 * k / 33; ball((x, 4.95 + .16 * math.cos(k * 1.05), 4.55), .036, C5[k % 5], .3, CHASE, 6)
for x in (-3.6, 0, 3.6): [ball((x + s * (1.3 if x else 2.2) * (1 - j / 6.4), 5.1 + j * .34 + (.8 if x == 0 else 0), 4.5), .036, C5[(j + (s > 0)) % 5], .3, CHASE, 6) for j in range(6) for s in (-1, 1)]
for x in (-3.6, 3.6): [ball((x + s * 1.19, .35 + .32 * j, 4.51), .034, '#ffd98a', .3, CHASE, 6) for j in range(15) for s in (-1, 1)]      # bulbs up the pillars and round the gate
[ball((math.cos(a) * 2.28, 2.35 + math.sin(a) * 1.95, 4.40), .036, C5[k % 5], .3, CHASE, 6) for k, a in enumerate(np.linspace(0, math.pi, 23))]; [ball((s * 2.28, .3 + .34 * j, 4.40), .036, C5[(j + 2) % 5], .3, CHASE, 6) for j in range(6) for s in (-1, 1)]
for z in (-2.8, 0, 2.6): turned([(0, .02), (.10, .03), (.14, .26), (.20, .28)], '#dba32c', .3, .9, (0, 5.75, z), (0, -1, 0), 16); [bulb((math.sin(a) * .24, 5.50, z + math.cos(a) * .24), .035) for a in np.arange(6) / 6 * math.tau]
name('aartithali')      # the plate with the lamp: origin = its middle
turned([(0, .13), (.008, .15), (.022, .16), (.018, .15)], BR, .22, .95, (0, 0, 0), (0, 1, 0), 28); turned([(0, .02), (.015, .035), (.03, .038)], BR, .22, .95, (.02, .01, 0), (0, 1, 0), 14); turned([(0, .008), (.02, .011), (.05, .001)], '#ffd070', .3, ALWAYS, (.02, .035, 0), (0, 1, 0), 8); [ball((-.07 + .02 * k, .02, .06 - .02 * (k % 2)), .014, ('#f08a12', '#c4101c')[k % 2], .8, 0, 7) for k in range(4)]

# ================================================================ cotton, the white gold
name('cotton')      # one bale in its net
lump((0, .42, 0), (.56, .42, .44), 'cotton', 4, 7, .06, 0, .5); [tube([(x, .42 + .435 * math.sin(a), .455 * math.cos(a)) for a in np.linspace(0, math.tau, 20)], .008, '#8a6a3a', .9, 0, 4) for x in (-.3, 0, .3)]; tube([(.575 * math.cos(a), .42 + .435 * math.sin(a), 0) for a in np.linspace(0, math.tau, 20)], .008, '#8a6a3a', .9, 0, 4)
def tufts(L, seed=4, tint=(.95, .935, .895), k=(4, 8)):
    "soft handfuls of cotton half sunk into a heap: L of (place, direction, size). Lighter on top, in shadow where they meet"
    q = np.random.default_rng(seed); x, y, w, h = CELL['cotton']; P, N, C, U, I = [], [], [], [], []; n = 0; m, sg = k
    for p, d, r in L:
        d = np.array(d, float); d /= np.linalg.norm(d); a = np.cross(d, [.31, .2, .93]); a /= np.linalg.norm(a); b = np.cross(d, a); e = q.uniform(.75, 1.3); ph = q.uniform(0, 7); u0, v0 = q.uniform(.3, .7, 2)
        for i in range(m + 1):
            t = math.pi * .60 * i / m
            for j in range(sg):
                f = math.tau * j / sg + ph + .3 * i; g = 1 + .20 * math.sin(3 * f + ph) * math.sin(t) + .10 * math.sin(5 * f - ph * 2); o = (a * math.cos(f) * e + b * math.sin(f) / e) * math.sin(t) + d * math.cos(t) * .74; P.append(np.array(p) + o * r * g); N.append(o * .55 + d * .75); s_ = 1 - .26 * (i / m) ** 1.8; C.append([c * s_ for c in tint]); U.append(((x + (u0 + .28 * math.sin(t) * math.cos(f)) * w) / 2048, (y + (v0 + .28 * math.sin(t) * math.sin(f)) * h) / 2048))
        I += [t_ for i in range(m) for j in range(sg) for t_ in ((n + i * sg + j, n + (i + 1) * sg + j, n + i * sg + (j + 1) % sg), (n + i * sg + (j + 1) % sg, n + (i + 1) * sg + j, n + (i + 1) * sg + (j + 1) % sg)) if not (i == 0 and t_[1] < n + sg and t_[0] < n + sg and t_[2] < n + sg)]; n += (m + 1) * sg
    N = np.array(N); N /= np.linalg.norm(N, axis=1, keepdims=True); PIC[list(PARTS)[-1]].append((np.array(P), N, np.array(U), np.array(I), .95, 0, np.array(C)))
def dome(R, h, pw, n, seed, r0, r1):
    q = np.random.default_rng(seed); L = []
    for i in range(n): r = R * ((i + .5) / n) ** .40 * .985; a = i * 2.39996 + q.uniform(-.2, .2); y = h * max(0, 1 - (r / R) ** 2) ** pw; s = -2 * h * pw * max(.04, 1 - (r / R) ** 2) ** (pw - 1) * r / R ** 2; L.append(((r * math.cos(a), y - .04, r * math.sin(a)), (-s * math.cos(a), 1, -s * math.sin(a)), q.uniform(r0, r1)))
    return L
name('cottonheap'); heap((0, 0, 0), 2.5, 1.62, 'cotton', .9, 4, .10, .9); tufts(dome(2.5, 1.62, .9, 400, 3, .10, .26), tint=(.985, .975, .945), k=(3, 8)); tufts([((r * math.cos(a), .0, r * math.sin(a)), (0, 1, 0), s) for a, r, s in zip(rng.uniform(0, math.tau, 70), 2.45 + rng.gamma(1.3, .28, 70), rng.uniform(.03, .10, 70))], 8, k=(2, 6))
name('cottonload')      # the load on a bed 2.0 x 3.0: origin = the middle of the bed
[lump((-.5 + (k % 2), .36 + .70 * (k // 6), -1.0 + (k // 2 % 3)), (.50, .37, .50), 'cotton', 4, 6, .07, .05 * (k % 3 - 1), .5) for k in range(12)]; [tube([(1.03 * math.cos(a), .70 + .78 * math.sin(a), z) for a in np.linspace(-.6, math.pi + .6, 18)], .012, '#8a6a3a', .9, 0, 5) for z in (-1, 0, 1)]
tufts([((x, .72 + .72 + .08 * math.cos(x * 2) , z), (x * .5, 1, 0), s) for x, z, s in zip(rng.uniform(-.9, .9, 60), rng.uniform(-1.4, 1.4, 60), rng.uniform(.10, .2, 60))], 5, k=(3, 7))
name('csign'); poles(3.2, 2.9); board('white', 3.2, 1.1, 1.8)
# ================================================================ small things of the story
name('fuse')      # the switch box on its pole. the lever is a piece of its own at (0, 1.42, .20)
box(-.06, .06, 0, 1.0, -.06, .06, '#6a7278', .5, .5); box(-.36, .36, .92, 1.75, -.13, .13, '#8d979c', .45, .4, .012); flat('danger', -.28, .28, 1.50, 1.70, .136, two=False); box(-.22, .22, 1.02, 1.46, .13, .15, '#3a4044', .5, .4); [box(-.14 + .14 * k - .035, -.14 + .14 * k + .035, 1.06, 1.18, .15, .18, '#e9e4d8', .3) for k in range(3)]; [pipe([(-.25 + .16 * k, 1.75, 0), (-.25 + .16 * k, 1.95, 0)], .016, '#17181a', .6) for k in range(4)]
name('lever'); pipe([(0, 0, 0), (0, .20, .05)], .013, '#c9ccd2', .3, .8); ball((0, .22, .055), .032, '#c4161c', .35, 0, 12)
name('flatcart')      # the festival cart behind the tractor: a flat bed for the goddess, +z ahead, origin between the wheels' ground and the middle of the cart
box(-.98, .98, .90, .98, -2.06, 1.35, '#7a4b28', .6, 0, .01); [plank(-.98 + .245 * k + .004, -.98 + .245 * (k + 1) - .004, .98, 1.0, -2.05, 1.34, 1.1) for k in range(8)]; [box(x - .05, x + .05, .78, .90, -2.0, 1.3, '#8f1a14', .45, .3, .01) for x in (-.43, .43)]
for s in (-1, 1): box(s * .98 - .02, s * .98 + .02, .84, 1.06, -2.08, 1.37, '#c4271b', .4, .2, .006); [box(s * 1.0 - .012, s * 1.0 + .012, .88, 1.02, z - .12, z + .12, ('#e9b02a', '#1c6b3a', '#f2ead4')[k % 3], .5, 0, .004) for k, z in enumerate(np.linspace(-1.85, 1.15, 11))]; garland([(s * 1.02, 1.04 - .14 * abs(math.sin(t * math.pi * 6)), -2.05 + 3.38 * t) for t in np.linspace(0, 1, 60)], .045)
for z, f in ((1.37, 1), (-2.08, -1)): box(-1.0, 1.0, .84, 1.06, z - .02, z + .02, '#c4271b', .4, .2, .006); garland([(-1 + 2 * t, 1.04 - .16 * abs(math.sin(t * math.pi * 4)), z + f * .04) for t in np.linspace(0, 1, 40)], .045)
for x in (-.94, .94):
    for z in (1.30, -2.0): pipe([(x, .98, z), (x, 1.62, z)], .020, '#e9b02a', .35, .7, 8); ball((x, 1.66, z), .045, '#dba32c', .28, .9, 10)
for s in (-1, 1):
    turned([(-.12, .30), (-.12, .38), (-.09, .40), (.09, .40), (.12, .38), (.12, .30)], '#1b1b1d', .85, 0, (s * .86, .40, -.60), (1, 0, 0), 30); turned([(-.10, .30), (-.02, .27), (.02, .10), (.05, .09), (.06, .02)] if s > 0 else [(-.06, .02), (-.05, .09), (-.02, .10), (.02, .27), (.10, .30)], '#c4271b', .4, .3, (s * .88, .40, -.60), (1, 0, 0), 24)
    [box(s * .86 - .15, s * .86 + .15, .84, .87, -.95, -.25, '#2a2c30', .5, .4, .006)]
pipe([(-.86, .40, -.60), (.86, .40, -.60)], .05, '#3a3d40', .5, .6, 10); pipe([(-.43, .82, 1.2), (0, .46, 1.86), (0, .42, 2.08)], .038, '#c4271b', .4, .3, 8); pipe([(.43, .82, 1.2), (0, .46, 1.86)], .038, '#c4271b', .4, .3, 8); [box(x - .03, x + .03, .40, .86, -.66, -.54, '#3a3d40', .5, .5) for x in (-.55, .55)]
name('ball'); turned([(-.11 * math.cos(a), .11 * math.sin(a) + 1e-4) for a in np.linspace(0, math.pi, 13)], '#d8361f', .45, 0, (0, .11, 0), (0, 1, 0), 20); turned([(-.012, .1115), (0, .1125), (.012, .1115)], '#f4f1e6', .45, 0, (0, .11, 0), (0, 1, 0), 20); turned([(-.012, .1115), (0, .1125), (.012, .1115)], '#f4f1e6', .45, 0, (0, .11, 0), (1, 0, 0), 20)
name('bundle'); lump((0, .17, 0), (.24, .17, .17), 'cloth', 2.6, 6, .05); ball((0, .37, 0), .06, '#e8e0cc', .9, 0, 8)      # food tied in a cloth
finish('story', 'story_a')
