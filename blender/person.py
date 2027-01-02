"""The people of Yavatmal, step 1: the machinery. Parts (skin, garments, hair, props) become one low-poly mesh with one atlas:
colour, normals, light/roughness/tint are painted per texel from the rest position, the source pictures and the draped high-resolution cloth."""
import bpy, bmesh, math, os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mh
from PIL import Image
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# ---- the 36 bones of the game's skeleton, made of the 163 of the source rig (weights add up)
BONES = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm0', 'arm1', 'fore0', 'fore1', 'hand', 'fingA', 'fingB', 'thumb')] + [b + s for s in 'LR' for b in ('thigh0', 'thigh1', 'calf', 'foot', 'ball')] + ['tail', 'tail2']
BI = {b: i for i, b in enumerate(BONES)}
def _src():
    m = {'root': 'pelvis', 'spine05': 'pelvis', 'spine04': 'spine1', 'spine03': 'spine2', 'spine02': 'spine3', 'spine01': 'spine3', 'neck01': 'neck', 'neck02': 'neck', 'neck03': 'neck'}
    for S in 'LR':
        m |= {f'pelvis.{S}': 'pelvis', f'breast.{S}': 'spine3', f'clavicle.{S}': 'clav' + S, f'shoulder01.{S}': 'clav' + S, f'upperarm01.{S}': 'arm0' + S, f'upperarm02.{S}': 'arm1' + S, f'lowerarm01.{S}': 'fore0' + S, f'lowerarm02.{S}': 'fore1' + S, f'wrist.{S}': 'hand' + S,
              f'upperleg01.{S}': 'thigh0' + S, f'upperleg02.{S}': 'thigh1' + S, f'lowerleg01.{S}': 'calf' + S, f'lowerleg02.{S}': 'calf' + S, f'foot.{S}': 'foot' + S}
        for k in range(1, 5): m[f'metacarpal{k}.{S}'] = 'hand' + S
        for k in range(1, 4): m[f'finger1-{k}.{S}'] = 'thumb' + S
        for f in range(2, 6): m[f'finger{f}-1.{S}'] = 'fingA' + S; m[f'finger{f}-2.{S}'] = m[f'finger{f}-3.{S}'] = 'fingB' + S
        for t in range(1, 6):
            for k in range(1, 4): m[f'toe{t}-{k}.{S}'] = 'ball' + S
    return m
SRC = _src()

lin = lambda c: np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
unlin = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def hexlin(h): h = h.lstrip('#'); return lin(np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]))
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
_im = {}
def picture(p, size=None):
    k = (p, size)
    if k not in _im:
        i = Image.open(p if p.startswith('/') else mh.D + p).convert('RGBA'); i = i.resize((size, size), Image.LANCZOS) if size else i; _im[k] = np.asarray(i, np.float32) / 255
    return _im[k]
def sample(im, uv):
    """bilinear, v up"""
    h, w = im.shape[:2]; x = (uv[:, 0] % 1) * w - .5; y = ((1 - uv[:, 1]) % 1) * h - .5; x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = (x - x0)[:, None]; fy = (y - y0)[:, None]
    g = lambda a, b: im[np.clip(b, 0, h - 1), a % w]
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy
# value noise in 3D, tileless: used for cloth weave shade, stubble, camouflage, dirt
_rng = np.random.default_rng(7); _grid = _rng.random((64, 64, 64)).astype(np.float32)
HD = int(__import__('os').environ.get('HD', 0))      # the big set of the Android app: finer meshes, pores, threads and folds in the pictures, real strands of beard
def noise(P, f=1.0, seed=0):
    if len(P) > 400000: return np.concatenate([noise(P[i:i + 400000], f, seed) for i in range(0, len(P), 400000)])
    q = P * f + seed * 17.31; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): r = r + (t[:, 0] if dx else 1 - t[:, 0]) * (t[:, 1] if dy else 1 - t[:, 1]) * (t[:, 2] if dz else 1 - t[:, 2]) * _grid[(i[:, 0] + dx) % 64, (i[:, 1] + dy) % 64, (i[:, 2] + dz) % 64]
    return r
def fbm(P, f=1.0, o=4, seed=0): return sum(noise(P, f * 2 ** k, seed + k) * .5 ** k for k in range(o)) / sum(.5 ** k for k in range(o))

x2 = lambda a, b: a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
class Person:
    def __init__(s, sex='male', seed=1, **kw):
        s.sex = sex; s.B = mh.base(); s.vd = mh.body(sex, **kw); bf = s.B.faces('body'); s.y0 = s.vd[np.unique(s.B.f[bf])][:, 1].min(); s.v = (s.vd - [0, s.y0, 0]) * .1
        s.bf = bf; s.H = float(s.v[np.unique(s.B.f[bf])][:, 1].max()); s.parts = []; s.hide = set(); s.rnd = np.random.default_rng(seed)
        B = s.B; W = np.zeros((len(s.v), len(BONES)))
        for k, a in B.w.items(): W[a[:, 0].astype(int), BI[SRC.get(k, 'head')]] += a[:, 1]
        t = W.sum(1, keepdims=True); W = np.where(t > 0, W / np.maximum(t, 1e-9), 0); W[t[:, 0] == 0, BI['pelvis']] = 1; s.W = W
        tri = np.concatenate([B.f[bf][:, [0, 1, 2]], B.f[bf][:, [0, 2, 3]]]); s.tri = tri[(tri[:, 0] != tri[:, 2]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 1])]; s.bvh = BVHTree.FromPolygons(s.v.tolist(), s.tri.tolist())
        n = np.zeros_like(s.v); fn = np.cross(s.v[s.tri[:, 1]] - s.v[s.tri[:, 0]], s.v[s.tri[:, 2]] - s.v[s.tri[:, 0]]); [np.add.at(n, s.tri[:, k], fn) for k in range(3)]; s.n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        s.arm = W[:, [BI[b + S] for S in 'LR' for b in ('arm0', 'arm1', 'fore0', 'fore1', 'hand', 'fingA', 'fingB', 'thumb')]].sum(1)
        J = {k: (np.mean(s.v[np.array(B.rig['joints'][b['head']])], 0), np.mean(s.v[np.array(B.rig['joints'][b['tail']])], 0)) for k, b in B.rig['bones'].items()}; s.J = J
        s.eye = (J['eye.L'][0] + J['eye.R'][0]) / 2; s.mouth = np.mean([J['oris05'][1], J['oris01'][1]], 0); s.waist = J['spine04'][0][1]; s.neckb = J['neck01'][0]; s.shoulder = J['upperarm01.L'][0]; s.crotch = J['upperleg01.L'][0][1] - .075; s.knee = J['lowerleg01.L'][0]; s.ankle = J['foot.L'][0]
        s.rest = s.skeleton()
    def skeleton(s):
        J = s.J; h = lambda b: J[b][0]; R = {'pelvis': h('spine05'), 'spine1': h('spine04'), 'spine2': h('spine03'), 'spine3': h('spine02'), 'neck': h('neck01'), 'head': h('head')}
        R['pelvis'] = (h('upperleg01.L') + h('upperleg01.R')) / 2 * [1, 1, 0] + h('spine05') * [0, 0, 1]
        for S in 'LR':
            m = lambda a, b, k: a + (b - a) * k; ua, el, wr = h(f'upperarm01.{S}'), h(f'lowerarm01.{S}'), h(f'wrist.{S}'); hp, kn, an = h(f'upperleg01.{S}'), h(f'lowerleg01.{S}'), h(f'foot.{S}'); f = lambda k: np.mean([h(f'finger{i}-{k}.{S}') for i in range(2, 6)], 0)
            R |= {'clav' + S: h(f'clavicle.{S}'), 'arm0' + S: ua, 'arm1' + S: ua, 'fore0' + S: el, 'fore1' + S: el, 'hand' + S: wr, 'fingA' + S: f(1), 'fingB' + S: f(2), 'thumb' + S: h(f'finger1-1.{S}'), 'thigh0' + S: hp, 'thigh1' + S: hp, 'calf' + S: kn, 'foot' + S: an, 'ball' + S: h(f'toe1-1.{S}') * [0, 1, 1] + h(f'toe3-1.{S}') * [1, 0, 0]}
        R['tail'] = R['spine3']; R['tail2'] = R['spine3']
        s.tips = {'head': J['head'][1], **{'fing' + S: np.mean([J[f'finger{i}-3.{S}'][1] for i in range(2, 6)], 0) for S in 'LR'}, **{'toe' + S: J[f'toe2-3.{S}'][1] for S in 'LR'}}
        return np.array([R[b] for b in BONES])
    # weights of any point: those of the nearest skin (arms left out where the cloth belongs to the trunk)
    def weights(s, P, soft=0):
        out = np.zeros((len(P), len(BONES)))
        for i, p in enumerate(P):
            c, n, k, d = s.bvh.find_nearest(Vector(p)); t = s.tri[k]; a, b, e = s.v[t]; c = np.array(c); M = np.stack([b - a, e - a], 1); q, *_ = np.linalg.lstsq(M, c - a, rcond=None); w = np.clip([1 - q.sum(), q[0], q[1]], 0, 1); w /= w.sum(); out[i] = (s.W[t] * w[:, None]).sum(0)
        return out
    def part(s, name, v, f, uv=None, fuv=None, W=None, paint=None, tris=1e9, dens=1.0, fab=None, high=None, nmap=None, two=False, smooth=True, solid=0):
        """adds a mesh; v in metres (game axes)"""
        assert len(f), 'empty part ' + name
        s.parts.append(dict(name=name, v=np.asarray(v, float), f=[list(dict.fromkeys(map(int, q))) for q in f], f0=[list(map(int, q)) for q in f], uv=uv, fuv=fuv, W=W, paint=paint, tris=tris, dens=dens, fab=fab, high=high, nmap=nmap, two=two, smooth=smooth, solid=solid, fine=False)); return s.parts[-1]
    def mhpart(s, path, paint, tris, dens=1, sel=None, move=None, name=None, nmap=True, hide=True, two=False):
        m = mh.mhclo(path + '.mhclo', s.vd); v = (m['v'] - [0, s.y0, 0]) * .1; f, fuv = m['f'], m['fuv']
        if hide: s.hide |= set(m['dele'].tolist())
        if sel is not None: keep = sel(v, f); f, fuv = f[keep], fuv[keep]
        if move is not None: v = move(v)
        n = mh.D + path + '_normal.png'; return s.part(name or path.split('/')[-1], v, f, m['uv'], fuv, s.weights(v), paint, tris, dens, nmap=n if nmap and os.path.exists(n) else None, two=two)

def to_b(v): return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
def from_b(v): return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def mesh_ob(name, v, f, uvs=(), W=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(to_b(v).tolist(), [], f)
    for ln, uv, fuv in uvs:
        L = me.uv_layers.new(name=ln); a = np.asarray([uv[j] for q in fuv for j in q], np.float32); L.data.foreach_set('uv', a.ravel())
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if W is not None:
        for b in range(W.shape[1]):
            g = o.vertex_groups.new(name=BONES[b]); idx = np.nonzero(W[:, b] > .004)[0]
            for i in idx: g.add([int(i)], float(W[i, b]), 'REPLACE')
    return o
def select(objs):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
def apply(o):
    select([o]); [bpy.ops.object.modifier_apply(modifier=m.name) for m in list(o.modifiers)]
def ntris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def decimate(o, tris):
    n = ntris(o)
    if n > tris * 1.03: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True; apply(o)

def raster(uv, size):
    """texels of every triangle: (y, x, triangle, barycentrics); uv: T x 3 x 2, v up"""
    P = np.stack([uv[..., 0] * size - .5, (1 - uv[..., 1]) * size - .5], -1); ys, xs, ts, bs = [], [], [], []
    for t in range(len(P)):
        a, b, c = P[t]; x0, y0 = np.floor(P[t].min(0)).astype(int); x1, y1 = np.ceil(P[t].max(0)).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0: continue
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; u = 1 - v - w; k = (u >= -.02) & (v >= -.02) & (w >= -.02)
        if k.any(): ys.append(Y[k].astype(np.int32)); xs.append(X[k].astype(np.int32)); ts.append(np.full(k.sum(), t, np.int32)); bs.append(np.stack([u[k], v[k], w[k]], 1).astype(np.float32))
    return np.concatenate(ys), np.concatenate(xs), np.concatenate(ts), np.concatenate(bs)
def spread(img, mask, n=10):
    """grow the painted texels into the empty ones, so that mip levels never pick up the background"""
    img = img.copy(); mask = mask.copy()
    for _ in range(n):
        acc = np.zeros_like(img); cnt = np.zeros(mask.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            m = np.roll(mask, (dy, dx), (0, 1)); acc += np.roll(img, (dy, dx), (0, 1)) * m[..., None]; cnt += m
        new = (~mask) & (cnt > 0); img[new] = acc[new] / cnt[new][:, None]; mask |= new
    if (~mask).any(): img[~mask] = img[mask].mean(0)
    return img

def covered(s, garments, far=.18):
    """body faces hidden under the clothes (a margin of one ring is kept); loose cloth counts when the ray leaves it from the inside"""
    trees = [BVHTree.FromPolygons(g['v'].tolist(), g.get('cov') or g['f']) for g in garments]; used = np.unique(s.tri); hid = np.zeros(len(s.v), bool)
    for i in used:
        p, n = Vector(s.v[i] - s.n[i] * .004), Vector(s.n[i])
        for t in trees:
            q, fn, _, d = t.ray_cast(p, n, far)
            if q is not None and (d < .05 or fn.dot(n) > .2): hid[i] = True; break
    f = s.B.f[s.bf]
    for _ in range(1): bad = np.unique(f[~hid[f].all(1)]); hid[bad] = False
    return hid

def assemble(s, name, out, size=1024, tris=None, lods=(1, .3, .08), margin=.004, ao=48):
    """parts -> one mesh, atlas, pictures. Returns the arrays of every level of detail."""
    sc = bpy.context.scene; obs, highs = [], []
    for k, p in enumerate(s.parts):
        f = p['f']; W = p['W'] if p['W'] is not None else s.weights(p['v']); v = p['v']
        fab = p['fab'] if p['fab'] is not None else np.stack([v[:, 0], v[:, 1]], 1); uvs = []
        if p['uv'] is not None: fu = [[u for a, u in dict(zip(map(int, q), map(int, r))).items()] for q, r in zip(p['f0'], p['fuv'])]; uvs.append(('src', p['uv'], fu))
        else: uvs.append(('src', fab, f))
        uvs.append(('fab', fab, f)); o = mesh_ob(p['name'], v, f, uvs, W, p['smooth']); L = o.data.uv_layers.new(name='atlas'); a = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers['src'].data.foreach_get('uv', a); L.data.foreach_set('uv', a); o.data.uv_layers.active = L
        if p['uv'] is None and p.get('unwrap', 1):
            select([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0); bpy.ops.object.mode_set(mode='OBJECT')
        if p['high'] is not None: h = mesh_ob(p['name'] + '_hi', *p['high']); highs.append((k, h))
        decimate(o, p['tris'] * (1 if not HD or p['fine'] else 2.4 if name == 'heros' else 1.6))
        # uniform texel density: the island scale follows the size of the cloth
        me = o.data; me.calc_loop_triangles(); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); U = np.empty(len(me.loops) * 2); me.uv_layers['atlas'].data.foreach_get('uv', U); U = U.reshape(-1, 2)
        tl = np.array([t.loops[:] for t in me.loop_triangles]); tv = np.array([t.vertices[:] for t in me.loop_triangles]); A3 = np.linalg.norm(np.cross(co[tv[:, 1]] - co[tv[:, 0]], co[tv[:, 2]] - co[tv[:, 0]]), axis=1).sum(); e1, e2 = U[tl[:, 1]] - U[tl[:, 0]], U[tl[:, 2]] - U[tl[:, 0]]; A2 = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum()
        p['mpu'] = math.sqrt(A3 / max(A2, 1e-9)); U *= p['mpu'] * p['dens']; me.uv_layers['atlas'].data.foreach_set('uv', U.astype(np.float32).ravel()); at = me.attributes.new('part', 'INT', 'FACE'); at.data.foreach_set('value', np.full(len(me.polygons), k)); obs.append(o)
    select(obs); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; o.data.uv_layers.active = o.data.uv_layers['atlas']
    if tris: decimate(o, tris)
    fine = [k for k, p in enumerate(s.parts) if p['fine']]; me = o.data
    if fine:      # single hairs are thinner than a texel: they stay out of the packing and share one patch in the corner, root at its foot, tip at its top
        pa = np.empty(len(me.polygons), int); me.attributes['part'].data.foreach_get('value', pa); hairs = np.isin(pa, fine); me.polygons.foreach_set('select', ~hairs); me.update()
    select([o]); bpy.ops.object.mode_set(mode='EDIT')
    if not fine: bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    if fine:
        me = o.data; L = me.uv_layers['atlas'].data; U = np.empty(len(me.loops) * 2, np.float32); L.foreach_get('uv', U); U = U.reshape(-1, 2); 
        vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); pi = np.repeat(np.arange(len(me.polygons)), [q.loop_total for q in me.polygons]); h = hairs[pi]; lo = U[~h].min(0); hi = float((U[~h] - lo).max()); print('pieces fill', round(hi, 3)); U = (U - lo) * (.998 / hi * (1 - 1 / 40));      # (with very many pieces Blender packs them into a corner of the square)
        first = np.full(len(s.parts), 1 << 40); [first.__setitem__(k, vi[(pa[pi] == k)].min()) for k in fine]
        k5 = (vi - first[pa[pi]])[h].astype(int) % 5; c = np.array([[.1, .05], [.9, .05], [.9, .55], [.1, .55], [.5, .95]])[k5]; U[h] = 1 - 1 / 44 + c / 46; L.foreach_set('uv', U.ravel())
    g = arrays(o); pics = paint(s, o, g, size, highs, ao); lv = [g]
    for r in lods[1:]:
        c = o.copy(); c.data = o.data.copy(); sc.collection.objects.link(c); fine = [k for k, p in enumerate(s.parts) if p['fine']]
        if fine: drop(c, fine)
        decimate(c, int(ntris(c) * r / (1 if not HD else 2.4 if name == 'heros' else 1.6))); lv.append(arrays(c)); bpy.data.objects.remove(c)
    for i, im in pics.items(): Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{name}_{i}.png')
    s.ob = o; return lv

def drop(o, parts):
    a = np.empty(len(o.data.polygons), int); o.data.attributes['part'].data.foreach_get('value', a); b = bmesh.new(); b.from_mesh(o.data); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.faces[i] for i in np.nonzero(np.isin(a, parts))[0]], context='FACES'); b.to_mesh(o.data); b.free()
def arrays(o):
    me = o.data; me.calc_loop_triangles(); nl = len(me.loops); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = from_b(co.reshape(-1, 3)); no = np.empty(nl * 3); me.corner_normals.foreach_get('vector', no); no = from_b(no.reshape(-1, 3))
    U = {}
    for l in me.uv_layers: a = np.empty(nl * 2); l.data.foreach_get('uv', a); U[l.name] = a.reshape(-1, 2)
    tl = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3); vi = np.empty(nl, int); me.loops.foreach_get('vertex_index', vi); pi = np.empty(len(me.loop_triangles), int); me.loop_triangles.foreach_get('polygon_index', pi); pa = np.empty(len(me.polygons), int); me.attributes['part'].data.foreach_get('value', pa)
    W = np.zeros((len(me.vertices), len(BONES))); names = [BI.get(gr.name, 0) for gr in o.vertex_groups]
    for v in me.vertices:
        for gr in v.groups: W[v.index, names[gr.group]] += gr.weight
    return dict(co=co, no=no, U=U, tl=tl, vi=vi, part=pa[pi], W=W)

def paint(s, o, g, size, highs, aospp):
    tl, vi = g['tl'], g['vi']; A = g['U']['atlas'][tl]; y, x, t, b = raster(A, size); y, x, t, b = y.astype(np.int32), x.astype(np.int32), t.astype(np.int32), b.astype(np.float32); big = len(b) > 4e6; ix = lambda a: (np.concatenate([(a[tl[t[i:i + 1000000]]].astype(np.float32) * b[i:i + 1000000, :, None]).sum(1) for i in range(0, len(t), 1000000)])); P = ix(g['co'][vi]); N = ix(g['no']); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); src, fab = ix(g['U']['src']), ix(g['U']['fab']); part = g['part'][t]
    f4 = np.float32; col = np.zeros((len(P), 3), f4); al = np.ones(len(P), f4); ro = np.full(len(P), .8, f4); tint = np.zeros(len(P), f4); nt = N.copy(); V = g['co'][vi[tl]]
    e1, e2 = V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]
    def frame(uv):      # directions of growing u and v on every triangle
        d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]; T = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det; B = (e2 * d1[:, :1] - e1 * d2[:, :1]) / det; return T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9), B / np.maximum(np.linalg.norm(B, axis=1, keepdims=True), 1e-9)
    Ts, Bs = frame(g['U']['src'][tl]); Ta, Ba = frame(A); hi = dict(highs)
    for k, p in enumerate(s.parts):
        m = part == k
        if not m.any(): continue
        n = N[m]
        if k in hi:
            h = hi[k]; dg = bpy.context.evaluated_depsgraph_get(); bv = BVHTree.FromObject(h, dg); me = h.data; vn = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', vn); vn = vn.reshape(-1, 3); fv = [list(q.vertices) for q in me.polygons]; hc = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', hc); hc = hc.reshape(-1, 3); Pb = to_b(P[m]); Nb = to_b(n); r = Nb.copy()
            for i in range(len(Pb)):
                q = bv.find_nearest(Vector(Pb[i]), .05)
                if q[0] is not None:
                    vs = fv[q[2]]; w = 1 / (np.linalg.norm(hc[vs] - np.array(q[0]), axis=1) + 1e-4); a = (vn[vs] * w[:, None]).sum(0); l = np.linalg.norm(a)
                    if l > 1e-6 and a @ Nb[i] > .1 * l: r[i] = a / l
            n = from_b(r)
        if p['nmap']: c = sample(picture(p['nmap']), src[m])[:, :3] * 2 - 1; n = n * c[:, 2:] + Ts[t[m]] * c[:, :1] * p.get('nk', 1) + Bs[t[m]] * c[:, 1:2] * p.get('nk', 1)
        q = dict(P=P[m], N=N[m], uv=src[m], fab=fab[m], s=s, mpu=p['mpu'], fabpat=p.get('fabpat')); r = p['paint'](q); col[m] = r[0]
        if len(r) > 1 and r[1] is not None: ro[m] = r[1]
        if len(r) > 2 and r[2] is not None: tint[m] = r[2]
        if len(r) > 3 and r[3] is not None: al[m] = r[3]
        if len(r) > 4 and r[4] is not None:      # bump: heights in metres, sampled along the two directions of the texel grid
            H = np.zeros((size, size), f4); M = np.zeros((size, size), bool); H[y[m], x[m]] = r[4]; M[y[m], x[m]] = 1; px = np.sqrt(np.linalg.norm(np.cross(e1, e2), axis=1) / np.maximum(np.abs(x2(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0])), 1e-12))[t[m]] / size
            gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * (np.roll(M, -1, 1) & np.roll(M, 1, 1)) / 2; gy = (np.roll(H, 1, 0) - np.roll(H, -1, 0)) * (np.roll(M, 1, 0) & np.roll(M, -1, 0)) / 2; n = n - Ta[t[m]] * (gx[y[m], x[m]] / px)[:, None] - Ba[t[m]] * (gy[y[m], x[m]] / px)[:, None]
        nt[m] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    T = Ta[t]; T = T - N * (T * N).sum(1, keepdims=True); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); B = np.cross(N, T); B *= np.sign((B * Ba[t]).sum(1, keepdims=True) + 1e-12); tn = np.stack([(nt * T).sum(1), (nt * B).sum(1), np.maximum((nt * N).sum(1), .05)], 1); tn /= np.linalg.norm(tn, axis=1, keepdims=True)
    # light that reaches every texel from all around: rays on the finished person
    sc = bpy.context.scene; ak = min(size // 2, 1024); im = bpy.data.images.new('ao', ak, ak, float_buffer=True); m = bpy.data.materials.new('ao'); m.use_nodes = True; nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im; m.node_tree.nodes.active = nd; o.data.materials.clear(); o.data.materials.append(m); [setattr(h, 'hide_render', True) for _, h in highs]
    o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); wd = sc.world or bpy.data.worlds.new('w'); sc.world = wd; wd.light_settings.distance = .5; sc.render.engine = 'CYCLES'; sc.cycles.samples = aospp; sc.cycles.use_denoising = False; sc.render.bake.margin = 8; o.data.uv_layers.active = o.data.uv_layers['atlas']; o.data.uv_layers['atlas'].active_render = True; select([o]); bpy.ops.object.bake(type='AO'); a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[::-1, :, 0]; a = np.asarray(Image.fromarray(a).resize((size, size), Image.BILINEAR)); bpy.data.images.remove(im)
    mk = np.zeros((size, size), bool); mk[y, x] = 1; put = lambda c, w: (lambda I: (I.__setitem__((y, x), c), spread(I, mk))[1])(np.zeros((size, size, w), np.float32)); C4 = put(np.concatenate([unlin(np.clip(col, 0, 1)), al[:, None]], 1), 4); aa = np.zeros((size, size, 1), np.float32); aa[..., 0] = a
    return dict(c=C4, n=put(tn * .5 + .5, 3), m=np.concatenate([np.clip(aa, 0, 1), put(ro[:, None], 1), put(tint[:, None], 1)] + ([put(np.isin(part, [k for k, p in enumerate(s.parts) if p['name'] in ('head', 'limbs')])[:, None].astype(float), 1)] if HD else []), 2))
