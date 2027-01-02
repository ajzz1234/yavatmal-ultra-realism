"""Street clutter from scans (Poly Haven, CC0): heaps against the walls, fruit carts, stones, rubbish, dry grass.
  python clutter.py <model cache> <labels dir> <out models dir> <out tex dir> [nograss]
Also the hawkers of the town, in place of the blocks of the game's world builder: tea stalls, eatery counters, tarpaulin stalls, umbrella sellers, tables.
clutter.bin/json: ready-made heaps that share one atlas (clutter_a.webp, 6 x 5 cells), vertex colours carry the contact shade;  grass_a.webp: four tufts side by side with alpha"""
import sys, os, math, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from PIL import Image
C, LAB, OM, OT = sys.argv[1:5]; BIG = 2 if os.environ.get('HD') else 1; COLS, ROWS, CELL = 6, 6, 512 * BIG; R = random.Random(11); atlas = np.zeros((ROWS * CELL, COLS * CELL, 3), np.uint8) + 90
#        name: model, object filter, triangles, texture gain
SRC = {'bag': ('trashbag', '', 420, 1), 'carton': ('cardboard_box_01', '', 260, 1), 'cement': ('cement_bag', '', 300, 1), 'tyre': ('old_tyre', '', 420, 1), 'crate': ('plastic_crate_01', '', 700, 1), 'crate2': ('plastic_crate_02', '', 620, 1), 'chest': ('wooden_crate_01', '', 420, 1),
       'drum': ('barrel_03', '', 420, 1), 'jerry': ('metal_jerrycan', '', 420, 1), 'can20': ('plastic_jerrycan', '', 420, 1), 'pot': ('planter_pot_clay', '', 240, 1), 'stool': ('wooden_stool_01', '', 380, 1), 'chair': ('plastic_monobloc_chair_01', '', 760, 1),
       'bucket': ('wooden_bucket_01', '', 380, 1), 'banana': ('bananas', 'bunch', 420, 1), 'lime': ('food_lime_01', '', 26, 1), 'onion': ('yellow_onion', '', 30, 1), 'anar': ('food_pomegranate_01', '', 40, 1), 'apple': ('food_apple_01', '', 32, 1), 'aloo': ('sweet_potato', '', 24, 1.1),
       'sa': ('namaqualand_stones_01', '_a', 60, 1), 'sb': ('namaqualand_stones_01', '_b', 60, 1), 'sc': ('namaqualand_stones_01', '_c', 60, 1), 'sd': ('namaqualand_stones_01', '_d', 60, 1), 'rock': ('rock_07', '', 140, 1), 'twig': ('dry_branches_medium_01', '_a', 420, 1), 'twig2': ('dry_branches_medium_01', '_c', 300, 1), 'tin': ('can_rusted', '', 120, 1), 'lota': ('brass_pot_01', '', 300, 1)}
cells = {}; PARTS = {}
def cell_of(tex, img=None):
    if tex in cells: return cells[tex]
    k = len(cells); assert k < COLS * ROWS, 'atlas full'; cells[tex] = k; im = (img or Image.open(tex)).convert('RGB').resize((CELL, CELL), Image.LANCZOS); atlas[k // COLS * CELL:(k // COLS + 1) * CELL, k % COLS * CELL:(k % COLS + 1) * CELL] = np.asarray(im); return k
def to_cell(k, uv): p = .004; u, v = uv[:, 0] - np.floor(uv[:, 0].min() + 1e-4), uv[:, 1] - np.floor(uv[:, 1].min() + 1e-4); u, v = np.clip(u, 0, 1), np.clip(v, 0, 1); return np.stack([(k % COLS + p + u * (1 - 2 * p)) / COLS, (k // COLS + p + (1 - v) * (1 - 2 * p)) / ROWS], 1)      # v runs down, like the file
for n, (mod, flt, tg, gain) in SRC.items():
    reset(); bpy.ops.import_scene.gltf(filepath=f'{C}/{mod}/{mod}.gltf'); obs = [o for o in bpy.data.objects if o.type == 'MESH' and flt in o.name]; bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        if o.type == 'MESH' and o not in obs: bpy.data.objects.remove(o)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True); tex = [f for f in os.listdir(f'{C}/{mod}/textures') if '_diff' in f][0]
    m = o.modifiers.new('d', 'DECIMATE'); o.data.calc_loop_triangles(); m.ratio = min(1, tg / len(o.data.loop_triangles)); m.use_collapse_triangulate = True; a = mesh_arrays(o); p = np.asarray(a['pos'], np.float64); lo, hi = p.min(0), p.max(0); p = p - np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]])
    PARTS[n] = dict(pos=p, nrm=np.asarray(a['nrm'], np.float64), uv=to_cell(cell_of(f'{C}/{mod}/textures/{tex}'), np.asarray(a['uv'], np.float64)), idx=np.asarray(a['idx']).ravel(), size=hi - lo); print(n, len(a['idx']), np.round(hi - lo, 2), flush=True)
WOOD = cell_of('wood', Image.open([f'{C}/wooden_crate_01/textures/' + f for f in os.listdir(f'{C}/wooden_crate_01/textures') if '_diff' in f][0]).crop((40, 40, 480, 480))); CLOTH = Image.open(f'{LAB}/cloth.png').convert('RGB'); KC = [cell_of(f'cloth{i}', CLOTH.crop((i * 256, 0, i * 256 + 512, 512))) for i in (0, 4)]; KL = cell_of('labels', Image.open(f'{LAB}/labels.png').convert('RGB').crop((0, 0, 1024, 1024)))
# plain materials: brushed steel, corrugated sheet, chipped paint, cloth, fried food, and a card of flat colours
NR = np.random.default_rng(5); from scipy.ndimage import gaussian_filter as GF
def nz(sx, sy, k=1): sx, sy = sx * BIG, sy * BIG; q = GF(NR.random((CELL, CELL)), (sy, sx), mode='wrap'); q -= q.min(); return (q / q.max()) ** k
def made(name, a): return cell_of(name, Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)))
yy, xx = np.mgrid[0:CELL, 0:CELL] / CELL; g3 = lambda a: np.repeat(a[..., None], 3, 2); lerp = lambda a, b, t: np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]
ST = made('steel', g3(.66 + .10 * (nz(40, .6) - .5) + .10 * (nz(30, 30) - .5) - .07 * (nz(5, 5) > .74)) * np.array([.98, 1, 1.02]))
TN = made('sheet', lerp(g3(.60 + .13 * np.sin(xx * math.tau * 16) + .08 * (nz(3, 20) - .5)), (.40, .21, .11), np.clip((nz(9, 34) - .56) * 4 + (yy - .72) * 1.2, 0, .85)))
PT = made('paint', lerp(lerp(g3(.88 - .05 * nz(20, 20)), (.62, .57, .50), np.clip((nz(4, 26) - .5) * 1.6, 0, .7)), (.42, .29, .22), np.clip((nz(2, 2.6) - .74 + .10 * np.maximum(0, yy - .7)) * 14, 0, .9)))
FB = made('fabric', lerp(g3(.86 + .035 * np.sin(xx * math.tau * 128) * np.sin(yy * math.tau * 128) + .12 * (nz(60, 8) - .5)), (.55, .48, .40), np.clip((nz(26, 26) - .55) * 1.5, 0, .5)))
FR = made('fried', lerp((.80, .50, .16), (.42, .19, .06), np.clip(nz(9, 9) * .9 + (nz(2, 2) - .5) * .8, 0, 1)))
FLAT = {n: i for i, n in enumerate(('red', 'blue', 'green', 'yellow', 'orange', 'black', 'white', 'tea', 'glass', 'pink', 'maroon', 'clay', 'iron', 'cream', 'lime', 'purple'))}; FC = ('#b5251f', '#2160a8', '#2f7d3f', '#dcae28', '#d8691c', '#191a1c', '#ece8dd', '#a5672f', '#9fb2ab', '#d0487c', '#5e1620', '#a4532e', '#3d4146', '#dccba4', '#8aa83a', '#5b3574')
ck = (np.sin(xx * math.tau * 14) * np.sin(yy * math.tau * 9)); WK = made('woven', lerp((.70, .52, .30), (.34, .21, .10), np.clip(.45 - ck * 1.4 + .5 * (nz(10, 10) - .5), 0, 1)))
SW = made('flat', np.kron(np.array([[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)] for h in FC]).reshape(4, 4, 3), np.ones((CELL // 4, CELL // 4, 1))) * (.94 + .12 * nz(3, 3)[..., None]))
class Heap:
    dye = shine = glow = 0          # what is being put down now: takes the colour of the stall, is bare metal, gives light at night
    def __init__(s): s.P, s.N, s.U, s.I, s.F, s.n = [], [], [], [], [], 0
    def set(s, dye=0, shine=0, glow=0): s.dye, s.shine, s.glow = dye, shine, glow; return s
    def flat(s, c, m): return to_cell(SW, np.tile([[(FLAT[c] % 4 + .5) / 4, 1 - (FLAT[c] // 4 + .5) / 4]], (m, 1)))
    def lathe(s, prof, x=0, y=0, z=0, k=None, c=None, n=14, tilt=None, rep=(1, 1), turn=0):          # a turned thing: pans, jars, wheels of cheese
        L = [0]; [L.append(L[-1] + math.dist(a, b)) for a, b in zip(prof, prof[1:])]; seg = []
        for a, b in zip(prof, prof[1:]): d = math.dist(a, b) or 1; seg.append(((b[1] - a[1]) / d, -(b[0] - a[0]) / d))
        P, N, U, I = [], [], [], []
        for j, (a, b) in enumerate(zip(prof, prof[1:])):
            for e, q in ((0, a), (1, b)):
                m = seg[j]; o = j + (1 if e else -1)
                if 0 <= o < len(seg) and seg[o][0] * m[0] + seg[o][1] * m[1] > .55: m = (m[0] + seg[o][0], m[1] + seg[o][1])
                l = math.hypot(*m) or 1
                for i in range(n + 1): t = turn + i / n * math.tau; P.append((q[0] * math.cos(t), q[0] * math.sin(t), q[1])); N.append((m[0] / l * math.cos(t), m[0] / l * math.sin(t), m[1] / l)); U.append((i / n * rep[0], L[j + e] / L[-1] * rep[1]))
            o = j * 2 * (n + 1)
            for i in range(n): v = o + i; I += [v, v + 1, v + n + 2, v, v + n + 2, v + n + 1]
        P, N = np.array(P), np.array(N)
        if tilt: M = np.array(Matrix.Rotation(tilt[0], 3, 'X') @ Matrix.Rotation(tilt[1], 3, 'Y')); P, N = P @ M.T, N @ M.T
        s.raw(P + (x, y, z), N, s.flat(c, len(P)) if c else to_cell(ST if k is None else k, np.array(U) * .996 + .002), I); return z + prof[-1][1]
    def cbox(s, x0, x1, y0, y1, z0, z1, c): s.box(x0, x1, y0, y1, z0, z1); s.U[-6:] = [s.flat(c, 4) for _ in range(6)]
    def pack(s, x, y, z, w, h, d, i, yaw=0):          # a printed packet standing on a shelf or hanging
        b0 = len(s.P); s.box(-w / 2, w / 2, -d / 2, d / 2, 0, h, KL); cs, sn = math.cos(yaw), math.sin(yaw); u0, v0 = (i % 4) / 4, (i // 4 % 4) / 4
        for q in range(b0, len(s.P)): p = s.P[q]; n = s.N[q]; s.P[q] = np.stack([p[:, 0] * cs - p[:, 1] * sn + x, p[:, 0] * sn + p[:, 1] * cs + y, p[:, 2] + z], 1); s.N[q] = np.stack([n[:, 0] * cs - n[:, 1] * sn, n[:, 0] * sn + n[:, 1] * cs, n[:, 2]], 1); pu = (p[:, 0] + w / 2) / w; pv = p[:, 2] / h; s.U[q] = np.stack([(KL % COLS + .004 + (u0 + .012 + pu * .226) * .992) / COLS, (KL // COLS + .004 + (v0 + .012 + (1 - pv) * .226) * .992) / ROWS], 1)
    def raw(s, p, n, u, i): s.F.append(np.tile([[s.dye, s.shine, s.glow]], (len(p), 1)).astype(float)); s.P.append(np.asarray(p, float)); s.N.append(np.asarray(n, float)); s.U.append(np.asarray(u, float)); s.I.append(np.asarray(i).ravel() + s.n); s.n += len(p)
    def add(s, part, x=0, y=0, z=0, yaw=0, k=1, tilt=(0, 0)):
        a = PARTS[part]; M = np.array((Matrix.Rotation(yaw, 3, 'Z') @ Matrix.Rotation(tilt[0], 3, 'X') @ Matrix.Rotation(tilt[1], 3, 'Y'))); p = a['pos'] @ M.T * k; p[:, 2] -= p[:, 2].min(); s.raw(p + (x, y, z), a['nrm'] @ M.T, a['uv'], a['idx']); return p[:, 2].max()
    def box(s, x0, x1, y0, y1, z0, z1, k=WOOD, rep=1.2):
        for ax in range(3):
            for sg in (0, 1):
                b, c = [q for q in range(3) if q != ax]; L, H = (x0, y0, z0), (x1, y1, z1); q = []
                for (i, j) in ((0, 0), (1, 0), (1, 1), (0, 1)): v = [0, 0, 0]; v[ax] = (L, H)[sg][ax]; v[b] = (L, H)[i][b]; v[c] = (L, H)[j][c]; q.append(v)
                n = [0, 0, 0]; n[ax] = 1 if sg else -1; w, h = min(1, (H[b] - L[b]) / rep), min(1, (H[c] - L[c]) / rep); o = R.random() * (1 - h); uv = to_cell(k, np.array([(0, o), (w, o), (w, o + h), (0, o + h)]) * .998 + .001); f = (0, 1, 2, 0, 2, 3); up = (sg == 1) != (ax == 1); s.raw(q, [n] * 4, uv, f if up else f[::-1])
    def bar(s, a, b, r, k=WOOD, n=6, dark=False):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); x = d.orthogonal().normalized(); y = d.cross(x); P, N, U, I = [], [], [], []
        for e, c in enumerate((a, b)):
            for j in range(n + 1): an = j / n * math.tau; v = x * math.cos(an) + y * math.sin(an); P.append(tuple(c + v * r)); N.append(tuple(v)); U.append((j / n * .2 + .02, e * .8 + .1))
        for j in range(n): I += [j, j + 1, j + n + 2, j, j + n + 2, j + n + 1]
        s.raw(P, N, to_cell(k, np.array(U)), I)
    def wheel(s, x, y, r=.31):
        T = cell_of(next(q for q in cells if 'old_tyre' in q)); n = 20
        for w, rr, z in ((.035, r, 0), ):
            P, N, U, I = [], [], [], []
            for i in range(n + 1):
                a = i / n * math.tau
                for j in range(6): b = j / 5 * math.tau; q = rr + math.cos(b) * .028; P.append((x + math.sin(b) * .02, y + math.cos(a) * q, r + .028 + math.sin(a) * q)); N.append((math.sin(b), math.cos(a) * math.cos(b), math.sin(a) * math.cos(b))); U.append((.1 + j * .02, .1 + i / n * .5))
            for i in range(n):
                for j in range(5): a = i * 6 + j; I += [a, a + 6, a + 7, a, a + 7, a + 1]
            s.raw(P, N, to_cell(T, np.array(U)), I)
        for i in range(9): a = i / 9 * math.pi; s.bar((x, y + math.cos(a) * r, r + .028 + math.sin(a) * r), (x, y - math.cos(a) * r, r + .028 - math.sin(a) * r), .004, n=3)
    def sheet(s, f, nu, nv, k, both=True):
        P = np.array([[f(i / nu, j / nv) for j in range(nv + 1)] for i in range(nu + 1)], float); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9; ax = 2 if abs(N[..., 2]).mean() > .45 else 1; turn = N[..., ax].mean() * (1 if ax == 2 else -1) < 0; N = -N if turn else N; U = np.array([[(i / nu * .996 + .002, j / nv * .996 + .002) for j in range(nv + 1)] for i in range(nu + 1)]); I = []
        for i in range(nu):
            for j in range(nv): a = i * (nv + 1) + j; I += [a, a + nv + 2, a + nv + 1, a, a + 1, a + nv + 2] if turn else [a, a + nv + 1, a + nv + 2, a, a + nv + 2, a + 1]
        s.raw(P.reshape(-1, 3), N.reshape(-1, 3), to_cell(k, U.reshape(-1, 2)), I)
    def pile(s, part, x, y, z, w, d, k=1, layers=4):          # fruit heaped the way sellers do it, a pyramid of rows
        sx, sy, sz = PARTS[part]['size'] * k; g = max(sx, sy) * .96
        for l in range(layers):
            nx, ny = int(w / g) - l, int(d / g) - l
            if nx < 1 or ny < 1: break
            last = l == layers - 1 or nx < 2 or ny < 2
            for i in range(nx):
                for j in range(ny):
                    if not (last or i in (0, nx - 1) or j in (0, ny - 1)): continue          # what the next layer hides is left out
                    s.add(part, x + (i - (nx - 1) / 2) * g + R.uniform(-.1, .1) * g, y + (j - (ny - 1) / 2) * g + R.uniform(-.1, .1) * g, z + l * sz * .74, R.uniform(0, 6.3), k * R.uniform(.9, 1.06), (R.uniform(-.5, .5), R.uniform(-.5, .5)))
    def out(s):
        p, n, u, i = np.concatenate(s.P), np.concatenate(s.N), np.concatenate(s.U), np.concatenate(s.I); t = BVHTree.FromPolygons([tuple(q) for q in p], [tuple(f) for f in i.reshape(-1, 3).tolist()]); D = []
        for q in range(20): z = 1 - (q + .5) / 20; a = q * 2.39996; r = math.sqrt(1 - z * z); D.append(Vector((r * math.cos(a), r * math.sin(a), z)))
        ao = np.zeros(len(p))
        for v in range(len(p)):
            N = Vector(n[v]); N = N.normalized() if N.length > .01 else Vector((0, 0, 1)); q = N.to_track_quat('Z', 'Y'); o = Vector(p[v]) + N * .006; h = 0
            for d in D:
                w = q @ d
                if w.z < 0 and o.z / -w.z < .5: h += .8 * (1 - o.z / -w.z / .5); continue
                if t.ray_cast(o, w, .5)[0] is not None: h += 1
            ao[v] = 1 - h / 20
        f = np.concatenate(s.F); c = np.stack([np.clip(ao, 0, 1), f[:, 0], f[:, 1], 1 - f[:, 2]], 1); return dict(pos=game_axes(p), nrm=game_axes(n), uv=u, col=c, idx=i)
H = {}; def_ = lambda n: H.setdefault(n, Heap())
def basket(h, x, y, k=1):          # shallow, woven, as wide as two hands
    h.lathe([(.19 * k, 0), (.225 * k, .05 * k), (.25 * k, .12 * k), (.262 * k, .125 * k), (.262 * k, .14 * k), (.235 * k, .135 * k), (.18 * k, .03 * k), (0, .03 * k)], x, y, 0, k=WK, n=16, rep=(.8, .7))
h = def_('bags'); h.add('bag', -.35, 0, 0, .4); h.add('bag', .22, .06, 0, 2.6, .88); h.add('bag', -.05, .02, .3, 4.1, .74, (.35, .2)); h.add('carton', .72, -.05, 0, .5, .9, (0, .12)); h.add('tin', -.75, -.2, 0, 1, 1, (1.57, 0)); h.add('can20', -.78, .12, 0, .3)
h = def_('cartons'); a = h.add('carton', -.2, .02, 0, 1.65, 1.15); h.add('carton', -.16, .03, a, 1.4, .9); h.add('carton', .4, -.03, 0, .3, 1); h.add('chest', .95, .06, 0, .05, .9); h.add('can20', .95, .02, .32, .8, .8)
h = def_('cement'); [h.add('cement', (-.2, .32)[k % 2] * (1 if k < 4 else .4), .02 * (k % 3), .15 * (k // 2), (1.57, 1.5, 1.62)[k % 3], 1) for k in range(5)]; h.add('bucket', .95, -.05, 0, 1); h.add('sb', .72, -.3, 0, 1, 1.4); h.add('sc', .85, -.36, 0, 2, 1.2)
h = def_('tyres'); [h.add('tyre', R.uniform(-.03, .03), R.uniform(-.03, .03), k * .155, k * 2.1, 1, (1.571, 0)) for k in range(3)]; h.add('tyre', .62, .1, 0, .3, 1, (-.28, 0)); h.add('jerry', -.62, .05, 0, .3)
h = def_('crates'); a = h.add('crate2', -.35, 0, 0, .05); a2 = h.add('crate2', -.33, .02, a, -.06); h.add('crate2', .3, -.02, 0, .1); h.pile('anar', .3, -.02, .12, .42, .32, 1, 2); h.add('crate', .82, 0, 0, 1.5); h.add('crate', .8, .02, .26, 1.7)
h = def_('drum'); h.add('drum', -.3, .02, 0, 1); h.add('drum', .36, .06, 0, 2.6, .96); h.add('can20', .85, -.02, 0, 2.2); h.add('jerry', -.88, 0, 0, 1.9); h.add('bucket', .1, -.42, 0, .4, .85)
h = def_('seats'); h.add('chair', -.55, -.12, 0, .15); h.add('chair', .15, -.08, 0, -.2); h.add('stool', .75, -.25, 0, .7); h.add('tin', .75, -.25, .44, .2, .7)
h = def_('pots'); [h.add('pot', x, y, 0, R.random() * 6, k) for x, y, k in ((-.6, 0, 1.25), (-.2, .05, 1.0), (.18, -.02, 1.35), (.6, .05, 1.05))]; h.add('lota', .95, 0, 0, 1, .9)
h = def_('rubble'); [h.add(R.choice(('sa', 'sb', 'sc', 'sd', 'rock')), R.gauss(0, .42), R.gauss(-.1, .16), R.random() ** 3 * .1, R.random() * 6, R.uniform(.7, 1.7)) for _ in range(20)]; h.add('twig', .1, -.15, .05, 1.4, .8)
h = def_('veg')
for x, y, f, k in ((-.62, 0, 'onion', 1.1), (-.12, -.02, 'aloo', 1.15), (.38, .02, 'lime', 1), (.88, -.02, 'anar', .9)): basket(h, x, y); h.pile(f, x, y, .05, .34, .34, k, 3)
h.sheet(lambda u, v: (-1.05 + 2.4 * u, -.36 + .74 * v, .012 + .006 * math.sin(u * 17 + v * 9)), 6, 3, KC[1])
FACE = math.pi          # the chair of the scan looks to -y
def cart(h, goods, kc):          # a thela: planked top on four spoked wheels, a cloth roof on bamboo
    for i in range(6): h.box(-1.0, 1.0, -.56 + i * .188, -.56 + i * .188 + .178, .80, .835, rep=2.2)
    for y in (-.58, .56): h.box(-1.02, 1.02, y, y + .022, .82, .93, rep=2.2)
    for x in (-1.02, 1.0): h.box(x, x + .022, -.56, .56, .82, .93, rep=2.2)
    for y in (-.42, .38): h.box(-1.35, 1.0, y, y + .05, .73, .80, rep=2.4)
    for x in (-.62, .62):
        h.bar((x, -.6, .338), (x, .6, .338), .02)
        for y in (-.42, .42): h.bar((x, y, .338), (x + .14, y, .74), .018); h.bar((x, y, .338), (x - .14, y, .74), .018)
        for y in (-.6, .6): W = Heap(); W.wheel(0, 0, .31); p, n, u, i = np.concatenate(W.P), np.concatenate(W.N), np.concatenate(W.U), np.concatenate(W.I); rot = lambda q: np.stack([q[:, 1], -q[:, 0], q[:, 2]], 1); h.raw(rot(p) + (x, y, 0), rot(n), u, i)
    for x in (-.98, .98):
        for y in (-.54, .54): h.bar((x, y, .8), (x, y, 2.05 + (.1 if y > 0 else 0)), .016)
    h.sheet(lambda u, v: (-1.25 + 2.5 * u, -.95 + 1.8 * v, 2.12 + .1 * v - .10 * math.sin(u * math.pi) * math.sin(v * math.pi) - .05 * math.sin(u * math.pi * 4) ** 2 * abs(v * 2 - 1)), 14, 6, kc); h.sheet(lambda u, v: (-1.25 + 2.5 * u, -.95 - .02 * math.sin(u * 40) * v, 2.12 - .05 * math.sin(u * math.pi * 4) ** 2 - .2 * v), 20, 1, kc)
    for g in goods: h.pile(*g) if len(g) > 6 else h.add(*g)
cart(def_('cart_fruit'), [('anar', -.68, 0, .835, .5, .9, 1, 5), ('apple', -.05, .0, .835, .62, .9, 1, 5), ('lime', .62, -.22, .835, .6, .42, 1.1, 5)] + [('banana', .35 + .2 * i, .26 + .06 * (i % 2), .835 + .1 * (i % 2), 1.57 + R.uniform(-.3, .3), 1.35) for i in range(4)], KC[0])
cart(def_('cart_veg'), [('onion', -.6, .02, .835, .62, .9, 1.15, 5), ('aloo', .1, .0, .835, .6, .9, 1.3, 5), ('lime', .72, -.2, .835, .42, .44, 1, 4), ('apple', .72, .3, .835, .42, .36, 1, 4)], KC[1])

# ------------------------------------------------------------------ the hawkers. Front is -y; every one is as big as the block it replaces
def gas(h, x, y, c='red'): h.set(shine=.3); h.lathe([(.13, 0), (.155, .03), (.155, .42), (.12, .52), (.05, .55), (.05, .60), (.085, .60), (.085, .66), (0, .66)], x, y, 0, c=c, n=12); h.set()
def glasses(h, x, y, z, m=7, r=.15):          # a round tray of tea glasses
    h.set(shine=1); h.lathe([(r, .0), (r + .012, .02), (r, .006), (0, .006)], x, y, z, n=16); h.set()
    for i in range(m): a = i / max(1, m - 1) * math.tau; q = r * .66 if i < m - 1 else 0; h.lathe([(.024, 0), (.030, .075), (0, .062)], x + math.cos(a) * q, y + math.sin(a) * q, z + .008, c='tea', n=7)
def pan(h, x, y, z, r=.19, d=.17, c='tea'): h.set(shine=1); h.lathe([(r * .82, 0), (r * .97, .03), (r, d), (r + .02, d + .004), (r + .02, d + .012), (r - .006, d + .008), (r - .02, d * .62)], x, y, z, n=18); h.set(); h.lathe([(r - .01, d * .7), (0, d * .7)], x, y, z, c=c, n=18)
def kettle(h, x, y, z, k=1, g=1):
    h.set(shine=1); h.lathe([(.12 * k, 0), (.15 * k, .05 * k), (.145 * k, .12 * k), (.08 * k, .20 * k), (.05 * k, .21 * k), (.05 * k, .225 * k), (.015 * k, .24 * k), (.018 * k, .265 * k), (0, .27 * k)], x, y, z, n=14); h.bar((x + g * .12 * k, y, z + .07 * k), (x + g * .24 * k, y, z + .20 * k), .018 * k, ST)
    q = [(x + math.cos(a) * .12 * k, y, z + .17 * k + math.sin(a) * .15 * k) for a in [math.pi * i / 5 for i in range(6)]]; [h.bar(a, b, .007 * k, ST, 4) for a, b in zip(q, q[1:])]; h.set()
def stove(h, x, y, z): h.cbox(x - .21, x + .21, y - .18, y + .18, z, z + .11, 'iron'); h.lathe([(.12, .11), (.12, .135), (.09, .135), (.09, .11)], x, y, z, c='black', n=10); [h.lathe([(.022, 0), (.022, .03), (0, .03)], x + q, y - .18, z + .055, c='red', n=6, tilt=(1.571, 0)) for q in (-.1, .1)]
def jar(h, x, y, z, c=None, lid='red', k=1): h.lathe([(.062 * k, 0), (.07 * k, .015), (.07 * k, .17 * k), (.052 * k, .195 * k)], x, y, z, k=FR if c is None else None, c=c, n=10, rep=(.8, .5)); h.lathe([(.056 * k, .19 * k), (.058 * k, .235 * k), (0, .24 * k)], x, y, z, c=lid, n=10)
def plates(h, x, y, z, m=6, r=.11): h.set(shine=.8); h.lathe([(r * .7, 0)] + [(r if i % 2 else r * .86, .012 * i + .006) for i in range(m)] + [(0, .012 * m)], x, y, z, n=14); h.set()
def tray(h, x, y, z, what, r=.2):          # a steel tray heaped with something fried or sweet
    h.set(shine=1); h.lathe([(r * .92, 0), (r, .035), (r + .015, .037), (r - .01, .012), (0, .012)], x, y, z, n=16); h.set()
    for l in range(3):
        m = (9, 6, 1)[l]; q = r * (.72, .40, 0)[l]
        for i in range(m):
            a = i / m * math.tau + l * .4; X, Y, Z = x + math.cos(a) * q, y + math.sin(a) * q, z + .012 + l * .045
            if what == 'samosa': h.lathe([(.052, 0), (.045, .012), (.006, .07)], X, Y, Z, k=FR, n=3, rep=(.5, .4), turn=a, tilt=(R.uniform(-.3, .3), R.uniform(-.3, .3)))
            elif what == 'vada': h.lathe([(.034, 0), (.046, .026), (0, .064)], X, Y, Z, k=FR, n=7, rep=(.5, .4))
            else: h.lathe([(.024, 0), (.034, .022), (0, .046)], X, Y, Z, c=what, n=6)
def strips(h, xs, y, z1, m=5):          # chains of small packets hanging from the roof
    for i, x in enumerate(xs): j = R.randrange(16); [h.pack(x, y + R.uniform(-.012, .012), z1 - .165 * (q + 1), .105, .155, .018, j, R.uniform(-.2, .2)) for q in range(m)]
def roof(h, w, y0, y1, z0, z1, sag=.09, val=.16, k=None):          # a cloth or tarpaulin pulled over four posts; val: the hem that hangs down in front
    k = FB if k is None else k; f = lambda u, v: (-w / 2 + w * u, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v - sag * math.sin(u * math.pi) * (.35 + .65 * math.sin(v * math.pi)) - .03 * math.sin(u * math.pi * 5) ** 2 * abs(2 * v - 1)); h.set(dye=1); h.sheet(f, 14, 6, k)
    h.sheet(lambda u, v: (f(u, 0)[0], f(u, 0)[1] - .015 * math.sin(u * 34) * v, f(u, 0)[2] - val * v * (.8 + .2 * math.sin(u * math.pi * 9))), 26, 1, k); h.sheet(lambda u, v: (f(u, 1)[0], f(u, 1)[1], f(u, 1)[2] - val * .7 * v), 12, 1, k); h.set()
def counter(h, w, y0, y1, z, posters=3):          # painted sheet in front, steel top, open at the back
    h.set(dye=1); h.box(-w / 2, w / 2, y0, y0 + .03, .06, z - .03, PT, rep=2.4); h.box(-w / 2, -w / 2 + .03, y0 + .03, y1, .06, z - .03, PT, rep=2); h.box(w / 2 - .03, w / 2, y0 + .03, y1, .06, z - .03, PT, rep=2); h.set(shine=1); h.box(-w / 2 - .03, w / 2 + .03, y0 - .03, y1 + .02, z - .03, z, ST, rep=2.4); h.box(-w / 2 - .005, w / 2 + .005, y0 - .008, y0, .06, .16, ST, rep=2.4); h.set(); h.box(-w / 2, w / 2, y0 + .05, y1, .30, .325, rep=2.4)
    for i in range(posters): h.pack((i - (posters - 1) / 2) * w / (posters + .15), y0 - .006, .24, .40, .46, .008, (i * 5 + int(w * 100) + int(z * 40)  + len(H) * 3) % 16)
def tubelight(h, x, y, z, l=.9): h.cbox(x - l / 2 - .03, x + l / 2 + .03, y - .02, y + .02, z + .01, z + .04, 'white'); h.set(glow=1); h.cbox(x - l / 2, x + l / 2, y - .014, y + .014, z - .016, z + .01, 'white'); h.set()
def tea_things(h, z, y, x0):
    stove(h, x0, y, z); pan(h, x0, y, z + .135); stove(h, x0 + .5, y, z); kettle(h, x0 + .5, y, z + .135, 1.1); h.set(shine=1); h.bar((x0 + .06, y - .02, z + .22), (x0 - .10, y - .20, z + .46), .008, ST, 4); h.set(); glasses(h, x0 + .98, y - .10, z); glasses(h, x0 + .92, y + .17, z, 5, .11)
def tea(name, board):
    h = def_(name)
    for x in (-1.38, 1.38): h.bar((x, -.88, 0), (x, -.88, 2.94 if board else 2.24), .025, ST, 6); h.bar((x, .68, 0), (x, .68, 2.45), .025, ST, 6)
    for z in ((2.40, 2.94) if board else (2.22,)): h.bar((-1.42, -.87, z), (1.42, -.87, z), .018, ST, 5)
    roof(h, 3.1, -1.30, .86, 2.24, 2.44); counter(h, 2.56, -.68, -.06, .88); tea_things(h, .88, -.36, -.95); tray(h, .42, -.36, .88, 'samosa', .17); [jar(h, .72 + .16 * i, -.22, .88, None, ('red', 'blue', 'green', 'yellow')[i]) for i in range(4)]; plates(h, .80, -.50, .88)
    for z in (.98, 1.42, 1.84): h.box(-1.34, 1.34, .44, .68, z, z + .025, rep=2.6)
    for x in (-1.33, 0, 1.31): h.box(x, x + .03, .62, .68, 0, 2.2, rep=2.2)
    for z, m in ((1.005, 13), (1.445, 14), (1.865, 10)): [h.pack(-1.22 + 2.44 * i / (m - 1) + R.uniform(-.02, .02), .54, z, .13, R.uniform(.15, .22), .06, (i // 2 * 3 + int(z * 7)) % 16, R.uniform(-.12, .12)) if (i + int(z * 9)) % 5 < 3 else jar(h, -1.22 + 2.44 * i / (m - 1), .55, z, (None, 'cream', 'orange', 'white')[i % 4], ('red', 'green', 'blue')[i % 3]) for i in range(m)]
    h.add('drum', 1.02, .28, 0, 1, .8); h.add('crate', -.2, .5, 0, .1, .9); h.add('crate2', .35, .5, 0, -.1, .85); gas(h, -1.12, .22); gas(h, -.80, .26, 'blue'); strips(h, (-1.18, -1.05, .98, 1.12, 1.26), -.83, 2.22, 5); tubelight(h, 0, -.55, 2.12)
tea('tea', True); tea('kiosk', False)
def eat(kind):
    h = def_('eat_' + kind); counter(h, 2.3, -1.88, -1.22, .95); z = .95; y = -1.55; gas(h, 1.32, -1.62)
    if kind == 'chai': tea_things(h, z, y, -.85); [jar(h, .52 + .17 * i, -1.40, z, None, ('red', 'blue', 'green')[i % 3]) for i in range(3)]; tray(h, .72, -1.70, z, 'samosa', .14)
    if kind == 'steam':
        for x in (-.78, -.30):
            stove(h, x, y, z); h.set(shine=1)
            for q in range(3): h.lathe([(.19, 0), (.195, .10), (.205, .105), (.205, .12), (.19, .12)], x, y, z + .135 + q * .12, n=18)
            h.lathe([(.2, 0), (.19, .02), (.10, .065), (.03, .08), (.025, .10), (0, .11)], x, y, z + .495, n=18); h.set()
        for i, c in enumerate(('red', 'green', 'cream')): h.set(shine=1); h.lathe([(.05, 0), (.075, .06), (.08, .06), (.07, .045)], .16 + .19 * i, -1.70, z, n=12); h.set(); h.lathe([(.07, .046), (0, .05)], .16 + .19 * i, -1.70, z, c=c, n=12)
        plates(h, .85, -1.45, z, 9); tray(h, .42, -1.42, z, 'white', .15); [h.cbox(.95 + .05 * i, .985 + .05 * i, -1.75, -1.715, z, z + .15, ('red', 'green')[i]) for i in range(2)]
    if kind == 'tawa':
        stove(h, -.55, y, z); h.lathe([(.36, .13), (.40, .16), (.405, .16), (.40, .15), (.35, .142), (0, .142)], -.55, y, z, c='black', n=20); h.lathe([(.20, .145), (.20, .15), (0, .152)], -.66, y - .04, z, k=FR, n=16, rep=(1, .9)); [h.box(-.36 + .08 * (i % 2), -.29 + .08 * (i % 2), y - .14 + .08 * (i // 2), y - .07 + .08 * (i // 2), z + .143, z + .18, FR, rep=1) for i in range(6)]
        h.lathe([(.10, 0), (.13, .2), (.135, .2), (.12, .15), (0, .15)], .10, -1.42, z, c='white', n=14); h.lathe([(.12, 0), (.14, .17), (.15, .17), (.13, .12), (0, .12)], .08, -1.72, z, c='orange', n=14); h.pile('onion', .48, -1.42, z, .28, .24, 1, 3); h.pile('lime', .50, -1.72, z, .2, .16, 1, 2); plates(h, .92, -1.5, z, 10); h.bar((-.2, -1.75, z + .16), (.02, -1.9, z + .2), .008, ST, 4)
    if kind == 'glass':
        x0, x1, y0, y1 = -.95, .75, -1.84, -1.40; h.set(shine=1)
        for x in (x0, x1):
            for yv in (y0, y1): h.bar((x, yv, z), (x, yv, z + .62), .012, ST, 4)
        for zz in (z + .02, z + .31, z + .61): h.box(x0, x1, y0, y1, zz, zz + .012, ST, rep=2)
        h.set(); cols = ('orange', 'cream', 'pink', 'yellow', 'white', 'clay', 'lime', 'maroon')
        for a in range(2):
            for b in range(5): X = x0 + .18 + b * .335; tray(h, X, -1.62, z + .034 + a * .29, cols[(a * 5 + b) % 8] if (a + b) % 3 else 'samosa', .145)
        plates(h, .95, -1.45, z, 8); jar(h, .95, -1.75, z)
    if kind == 'snack':
        for i, w in enumerate(('samosa', 'vada', 'orange', 'samosa')): tray(h, -.88 + .46 * i, -1.68, z, w, .19)
        [jar(h, -.95 + .19 * i, -1.36, z, (None, 'cream', 'orange')[i % 3], ('red', 'blue', 'green', 'yellow')[i % 4]) for i in range(7)]; pan(h, .92, -1.52, z, .15, .15, 'lime'); [h.pack(.42 + .15 * i, -1.36, z, .13, .19, .05, i * 3 + 1) for i in range(3)]
    h.add('crate', -.6, -1.42, .325, 0, .7); h.add('crate2', .1, -1.42, .325, 0, .7); h.pile('aloo', -.6, -1.42, .42, .3, .24, 1, 2)
for k in ('chai', 'steam', 'tawa', 'glass', 'snack'): eat(k)
def tarp(kind):
    h = def_('tarp_' + kind)
    for x in (-1.66, 1.66):
        for y, z in ((-.98, 2.16), (.86, 2.42)): h.bar((x, y, 0), (x + R.uniform(-.03, .03), y, z + .08), .026); h.bar((x, y, z), (x * 1.42, y * 1.35, .02), .006, FB, 3)
    h.bar((-1.75, -.98, 2.17), (1.75, -.98, 2.17), .02); h.bar((-1.75, .86, 2.43), (1.75, .86, 2.43), .02); roof(h, 3.75, -1.24, 1.0, 2.13, 2.45, .16, .14)
    for i in range(5): h.box(-1.42, 1.42, -.86 + i * .19, -.86 + i * .19 + .18, .70, .735, rep=2.9)
    for x in (-1.2, 0, 1.2): h.bar((x, -.82, 0), (x, -.72, .70), .024); h.bar((x, .02, 0), (x, -.06, .70), .024)
    if kind == 'veg':
        h.sheet(lambda u, v: (-1.46 + 2.92 * u, -.90 - .02 * math.sin(u * 30), .735 - .42 * v), 24, 1, KC[1]); h.sheet(lambda u, v: (-1.46 + 2.92 * u, -.90 + 1.0 * v, .738), 4, 2, KC[1])
        for x, f, k in ((-1.12, 'onion', 1.2), (-.54, 'aloo', 1.3), (.04, 'anar', 1), (.60, 'lime', 1.1), (1.14, 'apple', 1)): h.pile(f, x, -.40, .74, .50, .70, k, 3)
        for x, f in ((-1.35, 'onion'), (-.75, 'aloo'), (1.35, 'lime')): basket(h, x, -1.22); h.pile(f, x, -1.22, .05, .34, .34, 1.15, 3)
        h.add('crate', .9, .5, 0, .1); h.add('crate2', .35, .55, 0, .2); h.add('bag', -1.2, .55, 0, 1, .9); h.set(shine=1); h.lathe([(.10, 0), (.14, .05), (.145, .05), (.10, .01), (0, .01)], .32, -.55, 1.06, n=12); h.lathe([(.10, 0), (.14, .05), (.145, .05), (.10, .01), (0, .01)], .0, -.55, 1.02, n=12); h.bar((-.02, -.55, 1.40), (.34, -.55, 1.44), .008, ST, 4); [h.bar((x, -.55, z), (x + d, -.55, w), .002, ST, 3) for x, z, w in ((0, 1.40, 1.07), (.32, 1.44, 1.11)) for d in (-.12, .12)]; h.bar((.16, -.55, 1.42), (.16, -.55, 2.1), .003, ST, 3); h.set()
    if kind == 'cloth':
        for i in range(9):          # shirts and saris on a rope
            x = -1.5 + i * .375; L = R.uniform(.62, .95); k = KC[i % 2]; ph = R.random() * 6; h.sheet(lambda u, v: (x - .16 + .32 * u, .52 + .035 * math.sin(u * 11 + ph) * v + .02 * v, 2.12 - L * v), 7, 3, k); u0 = R.random() * .7; h.U[-1] = np.stack([(np.floor(h.U[-1][:, 0] * COLS) + .01 + (u0 + .28 * (h.U[-1][:, 0] * COLS % 1))) / COLS, h.U[-1][:, 1]], 1); h.bar((x - .15, .52, 2.12), (x, .52, 2.20), .005, ST, 3); h.bar((x + .15, .52, 2.12), (x, .52, 2.20), .005, ST, 3)
        h.bar((-1.66, .52, 2.20), (1.66, .52, 2.20), .006, FB, 4)
        for i in range(8):
            for j in range(3):
                x, y = -1.22 + i * .345, -.70 + j * .29; m = R.randrange(3, 8); [h.cbox(x - .145 + R.uniform(-.012, .012), x + .145, y - .12, y + .12 + R.uniform(-.012, .012), .737 + q * .034, .737 + q * .034 + .031, R.choice(('red', 'blue', 'green', 'yellow', 'orange', 'white', 'pink', 'maroon', 'cream', 'purple', 'black'))) for q in range(m)]
        h.sheet(lambda u, v: (-1.44 + 2.88 * u, -.89 - .03 * math.sin(u * 26) * v, .74 - .55 * v), 26, 1, KC[0]); h.add('carton', .8, .45, 0, .2, 1.2); h.add('carton', -.9, .5, 0, 1.4, 1.1)
    if kind == 'ware':
        cs = ('red', 'blue', 'green', 'yellow', 'pink', 'orange', 'purple', 'white')
        bucket = lambda x, y, z, c, k=1: h.lathe([(.105 * k, 0), (.145 * k, .24 * k), (.155 * k, .24 * k), (.155 * k, .255 * k), (.135 * k, .25 * k), (.10 * k, .03 * k), (0, .03 * k)], x, y, z, c=c, n=14); basin = lambda x, y, z, c, r=.22: h.lathe([(r * .7, 0), (r * .95, .10), (r, .10), (r, .112), (r * .92, .106), (r * .66, .012), (0, .012)], x, y, z, c=c, n=16)
        for i in range(7): c = cs[i % 8]; [bucket(-1.25 + i * .32, -.64, .737 + q * .07, cs[(i + q) % 8]) for q in range(1 + i % 3)]
        for i in range(5): [basin(-1.12 + i * .5, -.22, .737 + q * .045, cs[(i * 3 + q) % 8]) for q in range(3)]
        for i in range(6): bucket(-1.5 + i * .6, -1.22, 0, cs[(i * 5 + 1) % 8], 1.25)
        h.set(shine=1)
        for i in range(7): r_ = .07 + .03 * (i % 4); h.lathe([(r_ * .8, 0), (r_, .03), (r_, .14), (r_ + .012, .145), (r_ - .01, .14), (r_ * .8, .02), (0, .02)], -1.2 + i * .38, .02, .737, n=14)
        for i in range(8): h.lathe([(.09, 0), (.10, .012), (0, .012)], -1.4 + i * .4, -.93, 1.78 - .1 * (i % 2), n=14, tilt=(1.45, 0)); h.bar((-1.4 + i * .4, -.96, 1.78), (-1.4 + i * .4, -.98, 2.16), .003, ST, 3)
        h.set(); [h.lathe([(.05, 0), (.02, .3), (.012, .32), (.012, 1.05), (0, 1.05)], 1.25 + .09 * i, .45, 0, c=('cream', 'yellow', 'clay')[i % 3], n=7, tilt=(-.12, .05 * i)) for i in range(4)]; h.add('carton', -.6, .5, 0, .2, 1.2); [basin(-1.28, .5, q * .05, cs[q % 8], .27) for q in range(8)]
for k in ('veg', 'cloth', 'ware'): tarp(k)
def parasol(h, x, y, r=1.32, z=1.98, n=8): h.lathe([(.022, 0), (.022, z + .42), (0, z + .42)], x, y, 0, k=WOOD, n=6); h.lathe([(.16, 0), (.16, .10), (.03, .13)], x, y, 0, c='iron', n=10); h.set(dye=1); h.lathe([(r * 1.005, z - .14), (r, z), (r * .55, z + .23), (0, z + .40)], x, y, 0, k=FB, n=n, rep=(1, 1)); h.set(); [h.bar((x, y, z + .37), (x + r * .98 * math.cos(q / n * math.tau), y + r * .98 * math.sin(q / n * math.tau), z), .006, ST, 3) for q in range(n)]
for v, goods in (('vendor_a', ('onion', 'aloo', 'lime')), ('vendor_b', ('apple', 'anar', 'banana'))):
    h = def_(v); parasol(h, .1, .42)
    for i in range(5): h.box(-.95, .95, -.72 + i * .165, -.72 + i * .165 + .155, .50, .53, rep=2)
    for x in (-.85, .85):
        for y in (-.66, .03): h.bar((x, y, 0), (x, y, .5), .022)
    h.sheet(lambda u, w: (-1.0 + 2 * u, -.76 - .02 * math.sin(u * 24), .53 - .36 * w), 20, 1, KC[0]); h.sheet(lambda u, w: (-1.0 + 2 * u, -.76 + .86 * w, .534), 3, 2, KC[0])
    for i, f in enumerate(goods):
        x = -.62 + .62 * i
        if f == 'banana': [h.add('banana', x + .14 * (q % 2) - .07, -.55 + .2 * (q // 2), .535 + .02 * q, 1.4 + R.uniform(-.4, .4), 1.3) for q in range(5)]
        else: h.pile(f, x, -.32, .535, .5, .66, 1.12, 4)
    basket(h, -.75, -1.05); h.pile('lime' if v == 'vendor_a' else 'anar', -.75, -1.05, .05, .34, .34, 1, 3); basket(h, .1, -1.08); h.pile('aloo' if v == 'vendor_a' else 'apple', .1, -1.08, .05, .34, .34, 1.1, 3); h.add('crate', -.7, .55, 0, .3); h.add('stool', .75, .62, 0, .4)
h = def_('snackcart'); h.set(shine=1); h.box(-.8, .8, -.45, .45, .52, 1.24, ST, rep=1.7); h.box(-.86, .86, -.52, .52, 1.24, 1.27, ST, rep=1.8); h.set(dye=1); h.box(-.79, .79, -.462, -.45, .62, 1.14, PT, rep=1.7); h.set(); [h.pack(x, -.47, .66, .40, .42, .006, i) for x, i in ((-.5, 2), (0, 9), (.5, 14))]
for x in (-.55, .55):
    for y in (-.48, .48): W = Heap(); W.wheel(0, 0, .27); p, n, u, i = (np.concatenate(q) for q in (W.P, W.N, W.U, W.I)); q_ = lambda q: np.stack([q[:, 1], -q[:, 0], q[:, 2]], 1); h.raw(q_(p) + (x, y, 0), q_(n), u, i)
    h.bar((x, -.48, .30), (x, .48, .30), .018, ST); h.bar((x, 0, .3), (x, 0, .54), .02, ST)
tray(h, -.55, -.2, 1.27, 'samosa'); tray(h, -.08, -.2, 1.27, 'vada'); stove(h, .5, .05, 1.27); pan(h, .5, .05, 1.405, .2, .12, 'yellow'); [jar(h, -.65 + .17 * i, .3, 1.27) for i in range(5)]; plates(h, .3, -.36, 1.27); parasol(h, .02, .30, 1.45, 2.08, 10)
h = def_('tableset'); h.lathe([(.27, 0), (.27, .03), (.04, .06), (.035, .70), (.46, .715), (.50, .72), (.50, .745), (0, .745)], 0, 0, 0, c='white', n=22); [h.add('chair', math.sin(q * math.pi / 2) * .85, -math.cos(q * math.pi / 2) * .85, 0, FACE + q * math.pi / 2, 1) for q in range(4)]
h.lathe([(.024, 0), (.030, .075), (0, .062)], .12, -.10, .745, c='tea', n=7); h.lathe([(.024, 0), (.030, .075), (0, .062)], -.22, .16, .745, c='tea', n=7); tray(h, -.08, -.16, .745, 'samosa', .11); h.set(shine=.5); h.lathe([(.04, 0), (.045, .13), (.03, .17), (.03, .20), (0, .20)], .18, .15, .745, c='blue', n=10); h.set()
h = def_('premacha'); h.set(shine=1); h.box(1.6, 6.8, -1.55, -1.52, 0, .95, ST, rep=2.6); h.box(1.6, 1.63, -1.55, -.75, 0, .95, ST, rep=2); h.box(6.77, 6.8, -1.55, -.75, 0, .95, ST, rep=2); h.box(1.55, 6.85, -1.60, -.70, .95, .985, ST, rep=2.6); h.set(); [h.pack(x, -1.555, .25, .5, .52, .008, i) for x, i in ((2.3, 1), (3.3, 6), (5.2, 11), (6.2, 12))]
tea_things(h, .985, -1.12, 2.35); tea_things(h, .985, -1.12, 4.0); [jar(h, 1.7 + .30 * i, -.30, 1.60, (None, 'cream', 'orange', 'white')[i % 4], ('red', 'yellow', 'green', 'blue')[i % 4], 1.15) for i in range(17)]; tray(h, 5.6, -1.2, .985, 'samosa'); tray(h, 6.1, -1.2, .985, 'vada'); [jar(h, 5.4 + .18 * i, -.85, .985) for i in range(6)]; h.add('stool', .85, -1.05, 0, .3); h.add('stool', 1.2, -.62, 0, 1.1)
for n in ('sa', 'sb', 'sc', 'tin', 'twig2'): def_('s_' + n).add(n)
def scrap(k, w, h_, curl):          # a wrapper trodden on the road
    q = Heap(); u0, v0 = (k % 4) / 4, (k // 4) / 4; q.sheet(lambda u, v: ((u - .5) * w, (v - .5) * h_, .006 + curl * abs(u - .5) ** 1.5 + .008 * math.sin(v * 9 + k)), 3, 2, KL); q.U = [np.stack([(KL % COLS + .004 + (u0 + .02 + (x[:, 0] * COLS - KL % COLS) * .21)) / COLS, (KL // COLS + .004 + (v0 + .02 + (x[:, 1] * ROWS - KL // COLS) * .21)) / ROWS], 1) for x in q.U]; return q
for k in range(4): H[f's_wrap{k}'] = scrap(k * 5 % 16, .13, .1, .12)
packs = {n: h.out() for n, h in H.items()}; print('tris', {n: len(a['idx']) // 3 for n, a in packs.items()})
# the carts stand among the breakable props, which are GLB files: each gets the few atlas cells it uses
import json, struct, io
def glb(path, a, cw=384, cols=4, dye=None):
    k = np.minimum((a['uv'][:, 0] * COLS).astype(int), COLS - 1) + np.minimum((a['uv'][:, 1] * ROWS).astype(int), ROWS - 1) * COLS; used = sorted(set(k.tolist())); rows = -(-len(used) // cols); img = Image.new('RGB', (cols * cw, rows * cw)); uv = a['uv'].copy()
    for q, c in enumerate(used): x, y = c % COLS, c // COLS; img.paste(Image.fromarray(atlas[y * CELL:(y + 1) * CELL, x * CELL:(x + 1) * CELL]).resize((cw, cw), Image.LANCZOS), (q % cols * cw, q // cols * cw)); m = k == c; uv[m, 0] = (uv[m, 0] * COLS - x + q % cols) / cols; uv[m, 1] = (uv[m, 1] * ROWS - y + q // cols) / rows
    b = io.BytesIO(); img.save(b, 'JPEG', quality=86); n = len(uv); c = (.22 + .78 * a['col'][:, 0]) ** 1.2; col = np.stack([c, c, c, np.ones(n)], 1); d = a['col'][:, 1:2]; col[:, :3] *= 1 if dye is None else 1 - d + d * (np.array([int(dye[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2 * 1.3); blobs = [a['pos'].astype('<f4').tobytes(), a['nrm'].astype('<f4').tobytes(), uv.astype('<f4').tobytes(), (col * 255).astype(np.uint8).tobytes(), a['idx'].astype('<u4').tobytes(), b.getvalue()]; off, views, out = 0, [], b''
    for d in blobs: views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(d)}); d += b'\0' * (-len(d) % 4); out += d; off += len(d)
    acc = [{'bufferView': i, 'componentType': t, 'count': m, 'type': y, **e} for i, (t, m, y, e) in enumerate(((5126, n, 'VEC3', {'min': a['pos'].min(0).tolist(), 'max': a['pos'].max(0).tolist()}), (5126, n, 'VEC3', {}), (5126, n, 'VEC2', {}), (5121, n, 'VEC4', {'normalized': True}), (5125, len(a['idx']), 'SCALAR', {})))]
    j = json.dumps({'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2, 'COLOR_0': 3}, 'indices': 4, 'material': 0}]}], 'materials': [{'name': 'cart', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .7}}], 'textures': [{'source': 0}], 'images': [{'bufferView': 5, 'mimeType': 'image/jpeg'}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': off}]}).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + out); print(path, os.path.getsize(path) // 1024, 'KB', len(used), 'cells')
for n in ('cart_fruit', 'cart_veg'): glb(f'{OM}/{n}.glb', packs.pop(n))
glb(f'{OM}/kiosk_tea.glb', packs.pop('kiosk'), 256, 4, '#1c5fa8'); glb(f'{OM}/stall_veg.glb', packs['tarp_veg'], 256, 4, '#d9b13b')
np.savez(f'{OM}/packs.npz', **{f'{n}|{k}': v for n, a in packs.items() for k, v in a.items()}); write_pack(f'{OM}/clutter', packs, {'names': list(packs)}); import gzip; open(f'{OM}/clutter.bin.gz', 'wb').write(gzip.compress(open(f'{OM}/clutter.bin', 'rb').read(), 9)); os.remove(f'{OM}/clutter.bin'); Image.fromarray(atlas).save(f'{OT}/clutter_a.webp', quality=82, method=6) if BIG == 1 else Image.fromarray(atlas).save(f'{OT}/clutter_a.png', compress_level=1)

if 'nograss' in sys.argv: sys.exit()
# ------------------------------------------------------------------ grass: tufts of scanned blades seen from the side
sc = reset(); objs = {}
for mod in ('grass_medium_01', 'grass_medium_02', 'grass_bermuda_01', 'weed_plant_02', 'dandelion_01'):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{C}/{mod}/{mod}.gltf'); objs[mod] = [o for o in bpy.data.objects if o not in before and o.type == 'MESH' and 'LOD1' not in o.name and 'LOD2' not in o.name]
for m in bpy.data.materials:
    if not m.node_tree: continue
    nt = m.node_tree; im = [n for n in nt.nodes if n.type == 'TEX_IMAGE' and 'diff' in n.image.name]
    if not im: continue
    E = nt.nodes.new('ShaderNodeEmission'); ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 6; ao.inputs['Distance'].default_value = .08; mu = nt.nodes.new('ShaderNodeVectorMath'); mu.operation = 'SCALE'; nt.links.new(im[0].outputs[0], mu.inputs[0]); fl = nt.nodes.new('ShaderNodeMath'); fl.operation = 'MULTIPLY_ADD'; fl.inputs[1].default_value = .6; fl.inputs[2].default_value = .4; nt.links.new(ao.outputs['AO'], fl.inputs[0]); nt.links.new(fl.outputs[0], mu.inputs['Scale']); nt.links.new(mu.outputs[0], E.inputs[0]); bw = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(im[0].outputs[0], bw.inputs[0]); gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .03; nt.links.new(bw.outputs[0], gt.inputs[0]); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(gt.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(E.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0].inputs[0])
allo = [o for v in objs.values() for o in v]
for o in allo: o.location = (0, 0, -500)
def tuft(cx, lst, n, w, k0, k1, lean=.12):
    for i in range(n):
        o = R.choice(lst); q = o.copy(); sc.collection.objects.link(q); x = (i + .5) / n - .5 + R.uniform(-.5, .5) / n; k = R.uniform(k0, k1) * (1.12 - 1.1 * abs(x)); q.rotation_mode = 'XYZ'; q.rotation_euler = (R.uniform(-lean, lean), R.uniform(-lean, lean) + x * .5, R.random() * 6.28); q.scale = (k,) * 3; q.location = (cx + x * w, R.uniform(-.1, .1), 0)
big = lambda m, s: [o for o in objs[m] if s in o.name]
tuft(0, big('grass_medium_02', ''), 24, .72, 2.4, 4.0); tuft(1.2, big('grass_medium_01', 'mid') + big('grass_medium_01', 'small'), 18, .8, 2.4, 3.6); tuft(2.4, [o for o in objs['grass_bermuda_01'] if 'medium' in o.name or 'large' in o.name or 'long' in o.name or 'dead' in o.name], 80, .95, 3.0, 5.5); tuft(3.6, objs['weed_plant_02'] + objs['dandelion_01'], 12, .7, 2.0, 3.6, .3)
cycles(sc, 12, 4096 * BIG, 1024 * BIG); sc.cycles.max_bounces = 8; sc.cycles.transparent_max_bounces = 32; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 4.8; cob = bpy.data.objects.new('c', cam); sc.collection.objects.link(cob); sc.camera = cob; el = .16; cob.location = (1.8, -20 * math.cos(el), .585 + 20 * math.sin(el)); cob.rotation_euler = (math.pi / 2 - el, 0, 0)
sc.render.filepath = f'{LAB}/grass.png'; bpy.ops.render.render(write_still=True); a = np.asarray(Image.open(f'{LAB}/grass.png').convert('RGBA')).astype(np.float32) / 255; rgb, al = a[..., :3] / np.maximum(a[..., 3:], 1e-3) if False else a[..., :3], a[..., 3]
from scipy.ndimage import distance_transform_edt
i = distance_transform_edt(al < .6, return_distances=False, return_indices=True); rgb = rgb[i[0], i[1]]; L = rgb @ np.array([.3, .59, .11]); G = a.shape[0]; y = np.clip(np.linspace(2.6, 0, G), 0, 1)[:, None, None]; tiles = []
for k, (lo, hi, own) in enumerate((((.20, .145, .06), (.72, .55, .27), .12), ((.13, .115, .035), (.50, .43, .16), .35), ((.12, .10, .035), (.42, .37, .15), .3), ((.05, .075, .02), (.24, .30, .08), .6))):          # straw, half dry, mown and dusty, green
    s = slice(k * G, k * G + G); l = L[:, s] / max(np.percentile(L[:, s][al[:, s] > .6], 85), 1e-3); g = np.array(lo) * (1 - y ** .8) + np.array(hi) * y ** .8; rgb[:, s] = np.clip(l[..., None] ** .8 * g * (1 - own) + rgb[:, s] / max(L[:, s].mean(), 1e-3) * np.array(hi) * .55 * own * l[..., None] ** .3, 0, 1); m = al[:, s] > .4; xs, ys = np.flatnonzero(m.sum(0) > 1), np.flatnonzero(m.sum(1) > 3); x0, x1, y0, y1 = xs[0], xs[-1] + 1, ys[0], G; w = max(x1 - x0, y1 - y0); cx = (x0 + x1) // 2; h = w; box = (k * G + cx - w // 2, G - h, k * G + cx - w // 2 + w, G)          # cut to a square, standing on the lower edge
    t = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-6) ** (1 / 2.4) - .055); tiles.append([np.asarray(Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)).crop(box).resize((768 * BIG, 768 * BIG), Image.LANCZOS)) for c in (t, al)]); print('tuft', k, w / G * 1.2)
q = [np.dstack(t) for t in tiles]; G4 = Image.fromarray(np.vstack([np.hstack(q[:2]), np.hstack(q[2:])]), 'RGBA'); G4.save(f'{OT}/grass_a.webp', quality=84, alpha_quality=92, method=6, exact=True) if BIG == 1 else G4.save(f'{OT}/grass_a.png', compress_level=1)
print({f: os.path.getsize(f) // 1024 for f in (f'{OM}/clutter.bin', f'{OT}/clutter_a.webp', f'{OT}/grass_a.webp')})
