"""Photoreal game trees from scanned sources (Poly Haven, CC0) and a modelled coconut palm.
  python trees.py <model cache> <out> <species>       species: neem rain peepal banyan bush palm
Per species: leaf-spray cards rendered from the real foliage, a near and a mid mesh (wood + cards placed where the scan has leaves), 24 impostor views."""
import sys, os, math, random, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector, Matrix
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
CACHE, OUT, SP = sys.argv[1:4]; OUT += '/' + SP; os.makedirs(OUT, exist_ok=True); T0 = time.time(); log = lambda *a: print(f'[{SP} {time.time() - T0:5.1f}]', *a, flush=True)
CARD, IMP = int(os.environ.get('CARD', 384)), int(os.environ.get('IMP', 160))      # (the app's big set: 1024 and 320)
#            source, target height, leaf radius as share of crown width, near cells, mid cells, near wood tris, mid wood tris
CFG = {'neem': ('tree_small_02', 9.5, .125, 780, 190, 2600, 420), 'rain': ('jacaranda_tree', 12.5, .085, 860, 210, 3200, 520), 'peepal': ('island_tree_01', 10.5, .11, 820, 200, 3000, 480),
       'banyan': ('island_tree_02', 9.0, .11, 820, 200, 3000, 480), 'bush': ('searsia_lucida', 2.2, .21, 130, 34, 500, 80), 'palm': (None, 11, 0, 0, 0, 0, 0)}
src, HT, LR, CELLS0, CELLS1, W0, W1 = CFG[SP]; rng = np.random.default_rng(7); random.seed(7); sc = reset()

def make_mesh(name, co, tri, uv, mat):
    used, inv = np.unique(tri, return_inverse=True); me = bpy.data.meshes.new(name); n = len(tri); me.vertices.add(len(used)); me.vertices.foreach_set('co', co[used].ravel().astype(np.float32))
    me.loops.add(n * 3); me.loops.foreach_set('vertex_index', inv.ravel().astype(np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(n, dtype=np.int32) * 3)
    if uv is not None: L = me.uv_layers.new(name='UVMap'); L.data.foreach_set('uv', uv.ravel().astype(np.float32))
    me.materials.append(mat); me.polygons.foreach_set('use_smooth', np.ones(n, bool)); me.update(calc_edges=True); ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob

def islands(tri, nv):
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]]]); g = coo_matrix((np.ones(len(e), np.int8), (e[:, 0], e[:, 1])), shape=(nv, nv)); return connected_components(g, directed=False)[1][tri[:, 0]]

# ---------------------------------------------------------------- source: parts = [(kind 'leaf'|'wood', name, co, tri, uv(n,3,2), image path)]
parts = []
if src:
    bpy.ops.import_scene.gltf(filepath=f'{CACHE}/{src}/{src}.gltf'); obs = [o for o in bpy.data.objects if o.type == 'MESH']
    if SP == 'bush': obs = [o for o in obs if '_b_' in o.name or '_c_' in o.name]
    ob = obs[0]; me = ob.data; nv, nl, nt = len(me.vertices), len(me.loops), len(me.polygons)
    co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); tri = vi.reshape(-1, 3)
    uv = np.empty(nl * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); mi = np.empty(nt, np.int32); me.polygons.foreach_get('material_index', mi)
    if SP == 'bush': co = co - np.array([*(co[co[:, 2] < co[:, 2].min() + .1].mean(0)[:2]), 0])
    S = HT / (co[:, 2].max()); co = co * S; co[:, 2] -= 0
    for k, m in enumerate(me.materials):
        im = [n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and 'diff' in n.image.name][0]; q = mi == k; parts.append(['leaf' if 'leaves' in m.name else 'wood', m.name, co, tri[q], uv[q], im])
    bpy.data.objects.remove(ob); [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; log('source', nt, 'tris, scale', round(S, 2))
else:
    # the coconut palm is modelled: a ringed leaning trunk, 26 arching fronds of separate leaflets, nuts
    def img(name, fn, w=256, h=256):
        im = bpy.data.images.new(name, w, h); y, x = np.mgrid[0:h, 0:w]; a = np.ones((h, w, 4), np.float32); a[..., :3] = fn(x / w, y / h, rng.random((h, w)))[..., :3]; im.pixels.foreach_set(a.ravel()); im.pack(); return im
    def bark(x, y, r):
        ring = np.clip(np.sin(y * math.tau * 14) * 6 + 5.2, 0, 1); f = .75 + .25 * r; b = np.sin(x * 160 + np.sin(y * 40)) * .05; return np.stack([(.42 + b) * f * (.55 + .45 * ring), (.37 + b) * f * (.55 + .45 * ring), (.31 + b) * f * (.52 + .48 * ring)], -1)
    def leafc(x, y, r): v = .82 + .18 * np.sin(x * math.tau * 10); return np.stack([(.20 + .17 * y) * v, (.31 + .11 * y) * v, (.07 + .03 * y) * v], -1)
    bk, lf = img('bark', bark), img('leafc', leafc); V, F, U = [], [], []; LV, LF, LU = [], [], []
    def add(V, F, U, P, uvs):
        o = len(V); V += [tuple(p) for p in P]
        for a in ((0, 1, 2), (0, 2, 3))[:len(P) - 2]: F.append([o + i for i in a]); U.append([uvs[i] for i in a])
    axis = lambda t: Vector((.9 * t ** 1.7, .25 * math.sin(t * 2.6), 9.1 * t)); NS, SG = 60, 14
    for i in range(NS):
        for j in range(SG):
            P = []
            for a, b in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)):
                t = a / NS; r = (.21 - .085 * t + .16 * math.exp(-t * 22)) * (1 + .035 * (a % 2)); an = b / SG * math.tau; c = axis(t); P.append(c + Vector((math.cos(an) * r, math.sin(an) * r, 0)))
            add(V, F, U, P, [(j / SG * 2, i / NS * 4), ((j + 1) / SG * 2, i / NS * 4), ((j + 1) / SG * 2, (i + 1) / NS * 4), (j / SG * 2, (i + 1) / NS * 4)])
    top = axis(1.0); FRONDS = []
    for k in range(9):          # nuts
        a = k * 2.4; c = top + Vector((math.cos(a) * .24, math.sin(a) * .24, -.18 - .1 * (k % 3))); pts = [c + Vector((math.cos(q) * math.cos(p) * .125, math.sin(q) * math.cos(p) * .125, math.sin(p) * .16)) for p in (-1.57, -.7, 0, .7, 1.57) for q in [w / 8 * math.tau for w in range(8)]]
        for r in range(4):
            for w in range(8): add(LV, LF, LU, [pts[r * 8 + w], pts[r * 8 + (w + 1) % 8], pts[r * 8 + 8 + (w + 1) % 8], pts[r * 8 + 8 + w]], [(.2, .9)] * 4)
    def frond(base, az, el, L, twist, flat=False):
        """points of the rachis with its frames"""
        pts = []; p = base.copy(); e = el
        for i in range(29):
            t = i / 28; d = Vector((math.cos(az) * math.cos(e), math.sin(az) * math.cos(e), math.sin(e))); side = Vector((-math.sin(az), math.cos(az), 0)); up = side.cross(d) * -1
            pts.append((p.copy(), d, side, up)); p = p + d * L / 28; e -= 0 if flat else (1.5 + .55 * el) / 28 * (.4 + 1.2 * t)
        return pts
    def leaflets(fr, L, V, F, U, rnd):
        for i in range(1, 28):
            for sub in (0, .5):
                (p, d, s, u), (p2, *_) = fr[i], fr[i + 1]; t = (i + sub) / 28; b = p.lerp(p2, sub); ln = L * .2 * (math.sin(min(1, t * 1.25 + .12) * math.pi * .86) ** .6 + .12)
                for sg in (-1, 1):
                    dirn = (s * sg * .84 + d * .5 + u * (.16 - .1 * rnd.random())).normalized(); droop = Vector((0, 0, -1)); w = .045 * L / 4; q1 = b + dirn * ln * .5 + droop * ln * .06; q2 = b + dirn * ln + droop * ln * (.28 + .2 * rnd.random()); y = .25 + .6 * rnd.random()
                    add(V, F, U, [b - d * w * .45, b + d * w * .45, q1 + d * w * .5, q1 - d * w * .5], [(.3, y), (.4, y), (.4, y), (.3, y)]); add(V, F, U, [q1 - d * w * .5, q1 + d * w * .5, q2], [(.3, y), (.4, y), (.35, y)])
        for i in range(28):
            (p, d, s, u), (p2, d2, s2, u2) = fr[i], fr[i + 1]; w, w2 = .05 * (1 - i / 29), .05 * (1 - (i + 1) / 29)
            for a, a2 in ((s * w, s2 * w2), (u * w, u2 * w2)): add(V, F, U, [p - a, p + a, p2 + a2, p2 - a2], [(.1, 1)] * 4)
    GA = math.pi * (3 - math.sqrt(5)); R = random.Random(3)
    for k in range(26): t = k / 25; FRONDS.append((k * GA + R.uniform(-.15, .15), 1.25 - 1.75 * t, 4.1 + .7 * math.sin(t * 3.1), 0))
    for az, el, L, tw in FRONDS: leaflets(frond(top, az, el, L, tw), L, LV, LF, LU, R)
    parts = [['wood', 'palm_bark', np.array(V, np.float32), np.array(F), np.array(U, np.float32), bk], ['leaf', 'palm_leaves', np.array(LV, np.float32), np.array(LF), np.array(LU, np.float32), lf]]; log('palm', sum(len(p[3]) for p in parts), 'tris')

def fill_black(im):
    """leaf textures have black around the leaves: let the leaf colour run on, so that no black rim shows"""
    from scipy.ndimage import distance_transform_edt, binary_erosion
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4); m = binary_erosion(a[..., :3].max(-1) > .06, iterations=2)
    if m.mean() < .98: i = distance_transform_edt(~m, return_distances=False, return_indices=True); a = a[i[0], i[1]]; a[..., 3] = 1; im.pixels.foreach_set(a.ravel()); im.update(); im.pack()
if SP in ('rain', 'bush', 'neem'): [fill_black(p[5]) for p in parts if p[0] == 'leaf' or SP == 'bush']
# ---------------------------------------------------------------- shading: albedo with crevice AO, or camera-space normals
def material(im, leaf):
    m = bpy.data.materials.new('b_' + im.name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; out = N('ShaderNodeOutputMaterial'); E = N('ShaderNodeEmission'); t = N('ShaderNodeTexImage'); t.image = im
    ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.name = 'AO'; mr = N('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .38; mul = N('ShaderNodeVectorMath'); mul.operation = 'SCALE'
    L = nt.links.new; L(t.outputs['Color'], mul.inputs[0]); L(ao.outputs['AO'], mr.inputs['Value']); L(mr.outputs[0], mul.inputs['Scale'])
    g = N('ShaderNodeNewGeometry'); vt = N('ShaderNodeVectorTransform'); vt.vector_type = 'NORMAL'; vt.convert_from = 'WORLD'; vt.convert_to = 'CAMERA'; L(g.outputs['Normal'], vt.inputs[0]); ma = N('ShaderNodeVectorMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = (.5, .5, -.5); ma.inputs[2].default_value = (.5, .5, .5); L(vt.outputs[0], ma.inputs[0])
    mx = N('ShaderNodeMix'); mx.data_type = 'VECTOR'; mx.name = 'SW'; L(mul.outputs[0], mx.inputs[4]); L(ma.outputs[0], mx.inputs[5]); L(mx.outputs[1], E.inputs[0]); L(E.outputs[0], out.inputs[0]); return m
MATS = [material(p[5], p[0] == 'leaf') for p in parts]
def shade(mode, dist):
    for m in MATS: m.node_tree.nodes['SW'].inputs[0].default_value = mode; m.node_tree.nodes['AO'].inputs['Distance'].default_value = dist
cycles(sc, 16, CARD, CARD); sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; sc.cycles.filter_width = 1.2; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.cycles.max_bounces = 0
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.clip_end = 400; cob = bpy.data.objects.new('c', cam); sc.collection.objects.link(cob); sc.camera = cob
def look(center, direction, up, scale, res):
    d = Vector(direction).normalized(); z = d; x = Vector(up).cross(z).normalized(); y = z.cross(x); M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = Vector(center) + d * 100; cob.matrix_world = M; cam.ortho_scale = scale; sc.render.resolution_x, sc.render.resolution_y = res if isinstance(res, tuple) else (res, res); return x, y, z
def shoot(name, dist):
    for k, c in ((0, 'a'), (1, 'n')): shade(k, dist); sc.view_settings.view_transform = 'Raw'; sc.render.filepath = f'{OUT}/{name}_{c}.png'; bpy.ops.render.render(write_still=True)

meshes = {}; WOODIMG = []
leafp = [p for p in parts if p[0] == 'leaf']; woodp = [p for p in parts if p[0] == 'wood']; allv = np.concatenate([p[2][np.unique(p[3])] for p in parts]); H = float(allv[:, 2].max())
lco, ltri, luv = leafp[0][2], leafp[0][3], leafp[0][4]; cen = lco[ltri].mean(1); lo, hi = np.percentile(cen, 1, 0), np.percentile(cen, 99, 0); CC = (lo + hi) / 2; CW = float(max(hi - lo)); HALF = np.maximum((hi - lo) / 2, .1)

# ---------------------------------------------------------------- leaf cards
if src:
    isl = islands(ltri, len(lco)); nI = isl.max() + 1; cnt = np.bincount(isl, minlength=nI).astype(np.float64); keep = cnt > 0; ic = np.stack([np.bincount(isl, cen[:, a], nI) / np.maximum(cnt, 1) for a in range(3)], 1); r = CW * LR; log('leaf islands', int(keep.sum()), 'crown', np.round(hi - lo, 1), 'spray r', round(r, 2))
    # sprays: near the outside of the crown with a lot of leaves around
    samp = ic[keep][rng.choice(int(keep.sum()), min(int(keep.sum()), 4000), replace=False)]; from scipy.spatial import cKDTree; kt = cKDTree(ic[keep]); dens = np.array([len(q) for q in kt.query_ball_point(samp, r * .8)]); out = np.linalg.norm((samp - CC) / HALF, axis=1)
    score = dens / dens.max() + .8 * np.clip(out, 0, 1.1); order = np.argsort(-score); pick = []
    for i in order:
        if all(np.linalg.norm(samp[i] - samp[j]) > r * 2.2 for j in pick): pick.append(i)
        if len(pick) == 4: break
    while len(pick) < 4: pick.append(pick[0])
    for c, i in enumerate(pick):
        P = samp[i]; o = Vector(((P - CC) / HALF).tolist()).normalized(); jit = rng.random(nI) * .35; lm = (np.linalg.norm(ic - P, axis=1) / r + jit < 1.1)[isl]; objs = [make_mesh('L', lco, ltri[lm], luv[lm], MATS[parts.index(leafp[0])])]
        for p in woodp:
            wc = p[2][p[3]].mean(1); wm = np.linalg.norm(wc - P, axis=1) < r * .8
            if 'trunk' in p[1] or not wm.any(): continue
            objs.append(make_mesh('W', p[2], p[3][wm], p[4][wm], MATS[parts.index(p)]))
        if c < 2: d, up = o, Vector((0, 0, 1)) if abs(o.z) < .8 else Vector((0, 1, 0))         # seen from outside
        else: d = o.cross(Vector((0, 0, 1))).normalized() if abs(o.z) < .95 else Vector((1, 0, 0)); up = o          # seen from the side, growing upwards in the picture
        look(P, d, up, r * 2.04, CARD); shoot(f'card{c}', r * .35)
        for q in objs: me = q.data; bpy.data.objects.remove(q); bpy.data.meshes.remove(me)
    log('cards')

    # -------- crown: cards where the scan has leaves
    def crown(target, bend, kin):
        g = CW * .5
        for _ in range(22):
            k = np.floor(ic[keep] / g).astype(int); _, inv, n = np.unique(k, axis=0, return_inverse=True, return_counts=True); ok = n > n.mean() * .16
            if ok.sum() < target: g *= .9
            else: break
        inv = inv.ravel(); C = np.stack([np.bincount(inv, ic[keep][:, a]) / n for a in range(3)], 1)[ok]; n = n[ok]; pos, nrm, uvs, col, idx = [], [], [], [], []
        from scipy.spatial import cKDTree; T = cKDTree(C)
        for c, m in zip(C, n):
            rel = (c - CC) / HALF; depth = 1 - min(1, np.linalg.norm(rel)); nb = len(T.query_ball_point(c, g * 1.6)) - 1; inner = nb > 21
            if inner and rng.random() > kin: continue
            o = Vector(rel.tolist()); o = (o.normalized() if o.length > .05 else Vector((0, 0, 1))); sun = max(0, min(1, (c[2] - lo[2]) / (hi[2] - lo[2]))); ao = (.42 + .58 * sun ** .7) * (1 - .45 * min(1, nb / 26)) + .1; hue = rng.random()
            for kind in (0, 1):
                j = Vector(rng.normal(0, .42, 3).tolist()); s = g * (.98 + .3 * rng.random()) * (1.02 if kind == 0 else 1.08); cd = rng.integers(0, 2) + kind * 2; P = Vector(c.tolist()) + Vector(rng.normal(0, g * .12, 3).tolist())
                if kind == 0: z = (o + j).normalized(); x = z.orthogonal().normalized(); x = Matrix.Rotation(rng.random() * math.tau, 3, z) @ x; y = z.cross(x)
                else: y = (o + j * .8 + Vector((0, 0, -.15))).normalized(); z = Matrix.Rotation(rng.random() * math.tau, 3, y) @ y.orthogonal().normalized(); x = y.cross(z)
                fl = -1 if rng.random() < .5 else 1; b = len(pos); C4 = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
                for (u, v) in C4 + ([(0, 0)] if bend else []):
                    q = P + x * u * s + y * v * s + (z * s * .3 if (u, v) == (0, 0) else Vector((0, 0, 0))); rr = Vector(((np.array(q) - CC) / HALF).tolist()); rn = (rr.normalized() * .8 + z * (.25 if z.dot(rr) > 0 else -.25) + Vector((0, 0, .18))).normalized()
                    pos.append(tuple(q)); nrm.append(tuple(rn)); uvs.append(((cd + .5 + fl * u * .49) / 4, .5 + v * .49)); col.append((min(1, ao * (.9 + .2 * rng.random())), .45 + .55 * min(1, rr.length), hue, 1))
                idx += [b + i for i in ((0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4) if bend else (0, 1, 2, 0, 2, 3))]
        return dict(pos=np.array(pos), nrm=np.array(nrm), uv=np.array(uvs), col=np.array(col), idx=np.array(idx)), g
    for name, tg, bend, kin in (('leaf0', CELLS0, True, .55), ('leaf1', CELLS1, False, .5)):
        a, g = crown(tg, bend, kin); a['pos'] = game_axes(a['pos']); a['nrm'] = game_axes(a['nrm']); meshes[name] = a; log(name, len(a['idx']) // 3, 'tris, cell', round(g, 2))
else:
    # one frond laid flat for the card (left to right), then bent strips for the game
    FL = 4.6; V, F, U = [], [], []; fr = frond(Vector((0, 0, 0)), 0, 0, FL, 0, True); leaflets(fr, FL, V, F, U, random.Random(5)); o = make_mesh('fr', np.array(V, np.float32), np.array(F), np.array(U, np.float32), MATS[1]); look((FL * .555, 0, 0), (0, 0, 1), (0, 1, 0), FL * 1.12, (CARD * 4, CARD)); sc.render.resolution_y = CARD * 2; shoot('frond', .5); bpy.data.objects.remove(o)
    for name, seg, sel in (('leaf0', 7, 1), ('leaf1', 3, 1)):
        pos, nrm, uvs, col, idx = [], [], [], [], []
        for k, (az, el, L, tw) in enumerate(FRONDS):
            fr = frond(top, az, el, L, tw); W = L * .27
            for sg in (-1, 1):
                b = len(pos)
                for i in range(seg + 1):
                    t = i / seg; p, d, s, u = fr[min(28, round(t * 28 * 1.1))]; p = p + d * L * max(0, t * 1.1 - 1)
                    for e in (0, 1):
                        q = p + (s * sg * .86 * W - Vector((0, 0, 1)) * W * (.42)) * e; n = (u * .7 + s * sg * .25 * e + Vector((0, 0, .5))).normalized(); pos.append(tuple(q)); nrm.append(tuple(n)); uvs.append((.01 + t * .985, .5 + sg * e * .5)); col.append((.55 + .45 * min(1, max(0, (el + .6) / 1.6) + t * .35), .15 + .85 * t, (k * 37 % 100) / 100, 1))
                for i in range(seg):
                    a = b + i * 2; f = (a, a + 2, a + 3, a, a + 3, a + 1); idx += f if sg < 0 else f[::-1]
        meshes[name] = dict(pos=game_axes(np.array(pos)), nrm=game_axes(np.array(nrm)), uv=np.array(uvs), col=np.array(col), idx=np.array(idx)); log(name, len(idx) // 3, 'tris')

# ---------------------------------------------------------------- wood: the thick parts, decimated
for lod, target in ((0, W0), (1, W1)):
    if not src:
        pos, nrm, uvs, idx = [], [], [], []; ns, sg = ((16, 9), (5, 5))[lod]
        for i in range(ns + 1):
            for j in range(sg + 1): t = i / ns; r = .21 - .085 * t + .16 * math.exp(-t * 22); a = j / sg * math.tau; c = axis(t); pos.append((c.x + math.cos(a) * r, c.y + math.sin(a) * r, c.z)); nrm.append((math.cos(a), math.sin(a), 0)); uvs.append((j / sg * 2, t * 4))
        for i in range(ns):
            for j in range(sg): a = i * (sg + 1) + j; idx += [a, a + 1, a + sg + 2, a, a + sg + 2, a + sg + 1]
        W = [dict(pos=np.array(pos), nrm=np.array(nrm), uv=np.array(uvs), idx=np.array(idx), layer=np.zeros(len(pos)))]
    else:
        W = []
        for li, p in enumerate(woodp):
            is_tr = 'trunk' in p[1] or p[1] == src or p[1] == 'searsia_lucida'; t = p[3]; tv = p[2][t]; area = np.linalg.norm(np.cross(tv[:, 1] - tv[:, 0], tv[:, 2] - tv[:, 0]), axis=1) / 2; il = islands(t, len(p[2])); ar = np.bincount(il, area); n = np.bincount(il); has = np.flatnonzero(n)
            if not is_tr:
                if lod == 1 and SP != 'neem': continue
                order = has[np.argsort(-ar[has])][:({0: 60, 1: 16}[lod])]; m = np.isin(il, order)
            else: m = np.isin(il, has[np.argsort(-ar[has])][:{0: 40, 1: 12}[lod]])
            tg = target * (.62 if is_tr else .38)
            ob = make_mesh('w', p[2], t[m], p[4][m], MATS[parts.index(p)]); import bmesh; bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005 * H); bm.to_mesh(ob.data); bm.free(); nt = len(ob.data.polygons); mod = ob.modifiers.new('d', 'DECIMATE'); mod.ratio = min(1, tg / nt); mod.use_collapse_triangulate = True
            a = mesh_arrays(ob); log(f'wood{lod}', p[1], 'islands', len(has), nt, '->', len(a['idx']), 'share of area kept', round(float(area[m].sum() / area.sum()), 2)); a['layer'] = np.full(len(a['pos']), li); W.append(a); bpy.data.objects.remove(ob)
    o = 0; idx = []
    for a in W: idx.append(np.asarray(a['idx']).ravel() + o); o += len(a['pos'])
    P = np.concatenate([a['pos'] for a in W]); y = P[:, 2] / H; rad = np.linalg.norm(P[:, :2], axis=1) / max(CW / 2, 1); inside = np.clip(1 - np.linalg.norm((P - CC) / HALF, axis=1), 0, 1)
    c = np.stack([np.clip(1 - .5 * inside - .35 * np.exp(-y * 40), .3, 1), np.clip(y * .55 + rad * .3, 0, 1) ** 1.5, np.zeros(len(P)), np.ones(len(P))], 1)
    meshes[f'wood{lod}'] = dict(pos=game_axes(P), nrm=game_axes(np.concatenate([a['nrm'] for a in W])), uv=np.concatenate([a['uv'] for a in W]), col=c, idx=np.concatenate(idx), layer=np.concatenate([a['layer'] for a in W]))
for li, p in enumerate(woodp[:2]): im = p[5].copy(); im.scale(512, 512); im.filepath_raw = f'{OUT}/bark{li}.png'; im.file_format = 'PNG'; im.save()

# ---------------------------------------------------------------- impostors: the real scan from 8 sides at 3 heights
R = float(max(np.linalg.norm(allv[:, :2], axis=1).max() * 2, H)) * 1.02; sc.cycles.samples = 24; TILES = [make_mesh(p[1], p[2], p[3], p[4], m) for p, m in zip(parts, MATS)]; first = True
# all 24 views in one picture: the tree is instanced 24 times, each copy turned the way that camera would see it
for ei, el in enumerate((4, 36, 74)):
    for ai in range(8):
        a, e = ai / 8 * math.tau, math.radians(el); z = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))); x = Vector((0, 0, 1)).cross(z).normalized(); y = z.cross(x); M = Matrix((x, y, z)).to_4x4(); M = Matrix.Translation(((ai - 3.5) * R, (1 - ei) * R, 0)) @ M @ Matrix.Translation((0, 0, -H / 2))
        for t in TILES: o = t if first else t.copy(); first or sc.collection.objects.link(o); o.matrix_world = M
        first = False
look((0, 0, 0), (0, 0, 1), (0, 1, 0), 8 * R, (IMP * 8, IMP * 3)); shoot('imp', H * .12)
log('impostors, frame', round(R, 2), 'height', round(H, 2)); tr = np.abs(allv[(allv[:, 2] > 1.0) & (allv[:, 2] < 1.6)]) if SP != 'bush' else np.zeros((1, 3))
write_pack(f'{OUT}/mesh', meshes, {'h': H, 'frame': R, 'crown': [round(float(v), 3) for v in (CC[0], CC[2], -CC[1])], 'half': [round(float(v), 3) for v in (HALF[0], HALF[2], HALF[1])]}); log('done')
