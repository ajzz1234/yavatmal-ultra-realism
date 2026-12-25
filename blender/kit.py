"""The building kit: 32 facade modules, each 3.2 m wide and one storey (3.2 m) high, modelled after the shop-houses, homes and offices of Yavatmal.
Every module is built twice from the same description: a light mesh for the game, and a detailed one that Cycles photographs straight from
the front into the atlas (colour + wall mask, normals + roughness, sky light + night light + paint mask).
   python blender/kit.py <texture cache> <out folder> [scale 0.25..1] [preview]"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from common import *
CACHE, OUT = sys.argv[1], sys.argv[2]; SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0; ONLY = sys.argv[4] if len(sys.argv) > 4 else 'all'
COLS, ROWS, S = 8, 4, 3.2
sc = reset(); R = random.Random(7)

# ------------------------------------------------------------------ materials: (texture or colour, repeat m, tint, roughness, night light, wall mask, paint mask)
MATS = {
  'wall': ('#d0d0d0', 0, None, .86, 0, 1, 0), 'conc': ('concrete_floor_worn_001', 1.6, '#cfc8ba', .9, 0, 0, 0), 'conc2': ('brushed_concrete', 1.2, '#bdb5a6', .9, 0, 0, 0),
  'paint': ('blue_metal_plate', 1.0, 'neutral', .55, 0, 0, 1), 'paintwood': ('worn_planks', 1.1, 'neutral', .7, 0, 0, 1), 'shutter': ('painted_metal_shutter', 2.2, 'neutral', .5, 0, 0, 1),
  'rustshut': ('rusted_shutter', 2.0, None, .7, 0, 0, 0), 'alu': ('#b9bcbd', 0, None, .32, 0, 0, 0), 'aluD': ('#5a5148', 0, None, .35, 0, 0, 0), 'steel': ('#aeb2b5', 0, None, .25, 0, 0, 0), 'iron': ('rusty_metal_02', 1.0, '#4c4640', .6, 0, 0, 0),
  'glass': ('#0c1216', 0, None, .05, .0, 0, 0), 'glassL': ('#141a1c', 0, None, .06, .9, 0, 0), 'dark': ('#0d0b0a', 0, None, .9, 0, 0, 0), 'room': ('#5b5145', 0, None, .9, .55, 0, 0), 'roomW': ('#a9a79e', 0, None, .8, .85, 0, 0),
  'curtA': ('#8a5a44', 0, None, .95, .8, 0, 0), 'curtB': ('#b7a98c', 0, None, .95, .8, 0, 0), 'curtC': ('#51707a', 0, None, .95, .7, 0, 0), 'pvc': ('#b9b7b0', 0, None, .5, 0, 0, 0), 'black': ('#17171a', 0, None, .55, 0, 0, 0),
  'white': ('#dcdad4', 0, None, .5, 0, 0, 0), 'wood': ('worn_planks', 1.2, '#8b6a48', .75, 0, 0, 0), 'terra': ('#9a5434', 0, None, .85, 0, 0, 0), 'khus': ('#9b7b45', 0, None, .95, 0, 0, 0), 'leaf': ('#3c5a22', 0, None, .7, 0, 0, 0),
  'tile': ('#c9c2b2', 0, None, .3, 0, 0, 0), 'tube': ('#fff4dc', 0, None, .4, 1, 0, 0), 'counter': ('#7a4a30', 0, None, .4, .4, 0, 0), 'cglass': ('#7f8f8c', 0, None, .08, .6, 0, 0),
}
LAB = sys.argv[5] if len(sys.argv) > 5 else OUT                      # labels.png and cloth.png of blender/labels.mjs
MATS.update({'label': ('labels.png', 0, None, .35, .6, 0, 0), 'cloth': ('cloth.png', 0, None, .92, .35, 0, 0), 'poster': ('labels.png', 0, None, .8, .05, 0, 0), 'jute': ('#a98a5c', 0, None, .95, .4, 0, 0), 'grain': ('#d9b36a', 0, None, .9, .5, 0, 0), 'crock': ('#e9e4d8', 0, None, .3, .4, 0, 0)})
MATS['counter'] = ('worn_planks', 1.0, '#7a4a30', .5, .4, 0, 0)
GOODS = ['#c8352b', '#e2b42a', '#2a62ad', '#2f8a46', '#e8e2d2', '#d9682a', '#8a2f6b', '#46a5b8', '#5a3420', '#d8a9a0', '#1f2f52', '#a9c23a']
CLOTH = ['#a3224a', '#d1922b', '#2b5f8e', '#6b2b7a', '#1f7a5c', '#d9d2c0', '#c4512e', '#7a1f24', '#3f8f9a', '#e0b8a8']
for i, c in enumerate(GOODS): MATS[f'g{i}'] = (c, 0, None, .45, .7, 0, 0)
for i, c in enumerate(CLOTH): MATS[f'c{i}'] = (c, 0, None, .92, .5, 0, 0); MATS[f'l{i}'] = (c, 0, None, .92, 0, 0, 0)
IMG = {}
def image(name, kind):
    k = name + kind
    if k not in IMG:
        p = f'{CACHE}/{name}_{kind}.jpg'; IMG[k] = bpy.data.images.load(p); IMG[k].colorspace_settings.name = 'sRGB' if kind == 'diff' else 'Non-Color'
    return IMG[k]
NODES = {}
def make(name, spec):
    col, rep, tint, rough, emi, wall, paint = spec
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); L.new(em.outputs[0], out.inputs[0]); sock = {}
    rgb = lambda c: (N.new('ShaderNodeRGB'), c)
    bev = N.new('ShaderNodeBevel'); bev.samples = 4; bev.inputs['Radius'].default_value = .012
    if col.endswith('.png'):
        t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{LAB}/{col}', check_existing=True); uvn = N.new('ShaderNodeUVMap'); uvn.uv_map = 'UVMap'; L.new(uvn.outputs[0], t.inputs[0]); c = t.outputs[0]; nrm = bev.outputs[0]
    elif rep:
        tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / rep,) * 3; L.new(tc.outputs['Object'], mp.inputs[0])
        def tex(kind):
            t = N.new('ShaderNodeTexImage'); t.image = image(col, kind); t.projection = 'BOX'; t.projection_blend = .1; L.new(mp.outputs[0], t.inputs[0]); return t
        d = tex('diff'); c = d.outputs[0]
        if tint == 'neutral': h = N.new('ShaderNodeRGBToBW'); L.new(c, h.inputs[0]); mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .05; mr.inputs[2].default_value = .45; mr.inputs[3].default_value = .45; mr.inputs[4].default_value = .92; L.new(h.outputs[0], mr.inputs[0]); c = mr.outputs[0]
        elif tint: mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; L.new(c, mx.inputs[6]); mx.inputs[7].default_value = (*[min(1, v * 1.8) for v in srgb(tint)], 1); c = mx.outputs[2]
        nt = tex('nor'); nm = N.new('ShaderNodeNormalMap'); nm.space = 'TANGENT'; nm.inputs[0].default_value = .8
        # the photo's relief laid on the front: treat its red/green as x/z tilt of a front-facing surface
        sx = N.new('ShaderNodeSeparateColor'); L.new(nt.outputs[0], sx.inputs[0]); cb = N.new('ShaderNodeCombineXYZ')
        for k, tgt in ((0, 0), (1, 2)):
            q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; L.new(sx.outputs[k], q.inputs[0]); q.inputs[1].default_value = 1.4; q.inputs[2].default_value = -.7; L.new(q.outputs[0], cb.inputs[tgt])
        va = N.new('ShaderNodeVectorMath'); va.operation = 'ADD'; L.new(bev.outputs[0], va.inputs[0]); L.new(cb.outputs[0], va.inputs[1]); vn = N.new('ShaderNodeVectorMath'); vn.operation = 'NORMALIZE'; L.new(va.outputs[0], vn.inputs[0]); nrm = vn.outputs[0]
    else:
        q = N.new('ShaderNodeRGB'); q.outputs[0].default_value = (*srgb(col), 1); c = q.outputs[0]; nrm = bev.outputs[0]
        if name not in ('wall', 'glass', 'glassL', 'tube'):      # a little uneven dirt on every plain colour
            tc = N.new('ShaderNodeTexCoord'); ns = N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 5; ns.inputs['Detail'].default_value = 6; L.new(tc.outputs['Object'], ns.inputs[0])
            mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .3; mr.inputs[2].default_value = .75; mr.inputs[3].default_value = 1.1; mr.inputs[4].default_value = .62; L.new(ns.outputs[0], mr.inputs[0])
            vm = N.new('ShaderNodeVectorMath'); vm.operation = 'SCALE'; L.new(c, vm.inputs[0]); L.new(mr.outputs[0], vm.inputs['Scale']); c = vm.outputs[0]
    # painted and iron parts get rust and grime that gathers in the corners
    if name in ('paint', 'shutter', 'iron', 'paintwood'):
        tc2 = N.new('ShaderNodeTexCoord'); ns = N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 3.2; ns.inputs['Detail'].default_value = 8; ns.inputs['Roughness'].default_value = .7; L.new(tc2.outputs['Object'], ns.inputs[0])
        mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .56; mr.inputs[2].default_value = .72; L.new(ns.outputs[0], mr.inputs[0]); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(mr.outputs[0], mx.inputs[0]); L.new(c, mx.inputs[6]); mx.inputs[7].default_value = (.23, .13, .075, 1); c = mx.outputs[2]
    val = lambda v: (lambda n: (setattr(n.outputs[0], 'default_value', v), n.outputs[0])[1])(N.new('ShaderNodeValue'))
    # normal -> colour: x right, z up, outward (-y)
    vm = N.new('ShaderNodeSeparateXYZ'); L.new(nrm, vm.inputs[0]); cc = N.new('ShaderNodeCombineXYZ')
    for i, o in ((0, 0), (2, 1)):
        q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = .5; q.inputs[2].default_value = .5; L.new(vm.outputs[i], q.inputs[0]); L.new(q.outputs[0], cc.inputs[o])
    rr = N.new('ShaderNodeValue'); rr.outputs[0].default_value = rough; L.new(rr.outputs[0], cc.inputs[2])
    df = N.new('ShaderNodeBsdfDiffuse'); df.inputs[0].default_value = (.7, .7, .7, 1)
    mk = N.new('ShaderNodeCombineXYZ'); mk.inputs[0].default_value = wall; mk.inputs[1].default_value = emi; mk.inputs[2].default_value = paint
    NODES[name] = dict(m=m, out=out, em=em, color=c, normal=cc.outputs[0], masks=mk.outputs[0], diffuse=df.outputs[0])
    return m
mats = {k: make(k, v) for k, v in MATS.items()}
def set_pass(p):
    for d in NODES.values():
        L = d['m'].node_tree.links
        if p == 'sky': L.new(d['diffuse'], d['out'].inputs[0])
        else: L.new(d['em'].outputs[0], d['out'].inputs[0]); L.new(d[p], d['em'].inputs[0])

# ------------------------------------------------------------------ building blocks
def cell(n, cols, rows, pad=.004): x, y = n % cols, n // cols; return x / cols + pad, 1 - (y + 1) / rows + pad, (x + 1) / cols - pad, 1 - y / rows - pad
def rect(uv): u0, v0, u1, v1 = uv; return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
def printed(b, x0, x1, y, z0, z1, k, mat='label', dy=.0015):          # a flat print facing the street: packet k (0-47), poster k (48-63) or cloth k (0-31)
    b.quad([(x0, y - dy, z0), (x1, y - dy, z0), (x1, y - dy, z1), (x0, y - dy, z1)], mat, rect(cell(k, 8, 4 if mat == 'cloth' else 8)))
def drape(b, x0, x1, y, z0, z1, k, folds=5, amp=.018, sag=0):          # hanging cloth with folds
    n = folds * 6; u0, v0, u1, v1 = cell(k, 8, 4); ph = R.uniform(0, 6)
    P = lambda i, z: (x0 + (x1 - x0) * i / n, y - amp * (1 + math.sin(i / 6 * math.tau + ph + z * 1.3)) * (.35 + .65 * (z1 - z) / (z1 - z0 + 1e-6)), z - sag * math.sin(i / n * math.pi))
    zs = [z0 + (z1 - z0) * j / 6 for j in range(7)]
    for i in range(n):
        for j in range(6): b.quad([P(i, zs[j]), P(i + 1, zs[j]), P(i + 1, zs[j + 1]), P(i, zs[j + 1])], 'cloth', rect((u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * j / 6, u0 + (u1 - u0) * (i + 1) / n, v0 + (v1 - v0) * (j + 1) / 6)))
class Panel:
    def __init__(s, name): s.name = name; s.lo = MeshB(); s.hi = MeshB(); s.ac = []
    def box(s, *a, hi=False, lo=False, skip='B'):
        if not lo: s.hi.box(*a, skip='')
        if not hi: s.lo.box(*a, skip=skip)
    def tube(s, p0, p1, r, mat, hi=False, seg=6):
        s.hi.tube(p0, p1, r, mat, 12)
        if not hi: s.lo.tube(p0, p1, r, mat, seg, caps=False)
    def quad(s, pts, mat, hi=False):
        s.hi.quad(pts, mat)
        if not hi: s.lo.quad(pts, mat)
    def wall(s, holes=(), depth=.14, reveal='wall', back=None):
        """the plastered face with openings (x0, x1, z0, z1[, depth]); each opening gets its four reveals"""
        xs = sorted({-1.6, 1.6, *[v for h in holes for v in h[:2]]}); zs = sorted({0, S, *[v for h in holes for v in h[2:4]]})
        for x0, x1 in zip(xs, xs[1:]):
            run = None
            for z0, z1 in list(zip(zs, zs[1:])) + [(S, S)]:
                cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; hole = z0 == z1 or any(h[0] < cx < h[1] and h[2] < cz < h[3] for h in holes)
                if not hole and run is None: run = z0
                if hole and run is not None: s.quad([(x0, 0, run), (x1, 0, run), (x1, 0, z0), (x0, 0, z0)], 'wall'); run = None
        for h in holes:
            x0, x1, z0, z1 = h[:4]; d = h[4] if len(h) > 4 else depth
            s.quad([(x0, d, z0), (x0, 0, z0), (x0, 0, z1), (x0, d, z1)][::-1], reveal); s.quad([(x1, 0, z0), (x1, d, z0), (x1, d, z1), (x1, 0, z1)][::-1], reveal)
            s.quad([(x0, 0, z1), (x1, 0, z1), (x1, d, z1), (x0, d, z1)], reveal)
            if z0 > .01: s.quad([(x0, 0, z0), (x0, d, z0), (x1, d, z0), (x1, 0, z0)][::-1], reveal)
            else: s.quad([(x0, 0, .02), (x0, d, .02), (x1, d, .02), (x1, 0, .02)][::-1], 'conc')
            if back: s.quad([(x0, d, z0), (x1, d, z0), (x1, d, z1), (x0, d, z1)], back)
    def chajja(s, x0, x1, z, d=.5): s.box(x0, x1, -d, 0, z, z + .075, 'conc'); s.box(x0 + .04, x1 - .04, -d + .03, -.02, z - .012, z, 'conc2', hi=True)
    def sill(s, x0, x1, z): s.box(x0, x1, -.07, .02, z - .05, z, 'conc')
    def glass(s, x0, x1, z0, z1, d, frame='alu', sash=2, curt=None, rails=0):
        s.quad([(x0, d, z0), (x1, d, z0), (x1, d, z1), (x0, d, z1)], 'glass'); t = .045
        for a in ((x0, x1, z0, z0 + t), (x0, x1, z1 - t, z1), (x0, x0 + t, z0, z1), (x1 - t, x1, z0, z1)): s.box(a[0], a[1], d - .05, d, a[2], a[3], frame, hi=True)
        for k in range(1, sash): x = x0 + (x1 - x0) * k / sash; s.box(x - .028, x + .028, d - .045, d, z0, z1, frame, hi=True)
        for k in range(rails): z = z0 + (z1 - z0) * (k + 1) / (rails + 1); s.box(x0, x1, d - .04, d, z - .02, z + .02, frame, hi=True)
        if curt:      # a curtain behind part of the glass, its folds as thin strips
            n = 14; w = (x1 - x0) * .42; side = R.random() < .5
            for k in range(n): a = (x0 + t if side else x1 - t - w) + w * k / n; s.box(a, a + w / n * .8, d - .004 - .003 * (k % 2), d - .001, z0 + t + .05, z1 - t, curt, hi=True)
    def grill(s, x0, x1, z0, z1, y=-.02, mat='paint', bars=9, style=0):
        for k in range(bars + 1): x = x0 + (x1 - x0) * k / bars; s.box(x - .008, x + .008, y - .008, y + .008, z0, z1, mat, hi=True)
        for z in (z0, z0 + (z1 - z0) * .33, z0 + (z1 - z0) * .66, z1): s.box(x0, x1, y - .012, y + .004, z - .011, z + .011, mat, hi=True)
        if style:      # diamond row across the middle
            m = (z0 + z1) / 2; h = (z1 - z0) * .13
            for k in range(bars):
                a = x0 + (x1 - x0) * k / bars; b = a + (x1 - x0) / bars; c = (a + b) / 2
                for p, q in (((a, m), (c, m + h)), ((c, m + h), (b, m)), ((b, m), (c, m - h)), ((c, m - h), (a, m))): s.hi.tube((p[0], y, p[1]), (q[0], y, q[1]), .008, mat, 6)
    def pipe(s, x, z0=0, z1=S, r=.05, y=-.07, mat='pvc'):
        s.tube((x, y, z0), (x, y, z1), r, mat)
        for z in (.7, 2.3): s.box(x - .075, x + .075, y - .055, 0, z, z + .05, mat, hi=True)
    def cable(s, pts, mat='black', r=.011):
        for a, b in zip(pts, pts[1:]): s.hi.tube(a, b, r, mat, 6)
    def aircon(s, x, z):
        w, h, d = .82, .56, .3; s.ac.append((x, z)); s.lo.box(x - w / 2, x + w / 2, -d - .1, -.1, z, z + h, 'white', skip='B')
        for q in (x - .28, x + .28): s.box(q - .02, q + .02, -d - .1, 0, z - .06, z - .02, 'iron', hi=True)
        s.cable([(x + .41, -.2, z + .15), (x + .5, -.1, z + .1), (x + .52, -.03, z + .6), (x + .55, -.02, z + 1.4)], 'pvc', .018)
    def cooler(s, x, z):
        """the steel desert cooler hung at the window, everywhere in Vidarbha in summer"""
        w, h, d = .78, .82, .6; s.box(x - w / 2, x + w / 2, -d, -.02, z, z + h, 'steel')
        s.box(x - w / 2 + .07, x + w / 2 - .07, -d - .012, -d, z + .1, z + h - .1, 'khus', hi=True)
        for k in range(9): zz = z + .12 + k * .07; s.box(x - w / 2 + .07, x + w / 2 - .07, -d - .035, -d - .008, zz, zz + .018, 'steel', hi=True)
        for q in (x - w / 2, x + w / 2 - .04): s.box(q, q + .04, -d + .02, 0, z - .05, z, 'iron'); s.hi.tube((q + .02, -d + .05, z - .03), (q + .02, 0, z - .5), .014, 'iron', 6)
    def door(s, x0, x1, z1, d=.16, mat='paintwood', panels=3):
        s.quad([(x0, d, .02), (x1, d, .02), (x1, d, z1), (x0, d, z1)], mat); c = (x0 + x1) / 2
        for a, b in ((x0, c - .006), (c + .006, x1)):
            for k in range(panels):
                za = .12 + (z1 - .2) * k / panels; zb = za + (z1 - .2) / panels - .09; w = .07
                s.box(a + w, b - w, d - .008, d, za, zb, mat, hi=True); s.box(a + w + .05, b - w - .05, d - .024, d - .006, za + .05, zb - .05, mat, hi=True)
        s.box(c - .012, c + .012, d - .03, d, .05, z1, mat, hi=True); s.box(c + .05, c + .09, d - .05, d, 1.02, 1.16, 'steel', hi=True)
        for q in (x0 - .05, x1): s.box(q, q + .05, d - .1, d, 0, z1 + .05, mat, hi=True)
        s.box(x0 - .05, x1 + .05, d - .1, d, z1, z1 + .05, mat, hi=True)
    def shelves(s, x0, x1, z0, z1, d, n=5, dense=1.0, back='room', pal='g', items='box'):
        """a shop's back wall: shelves full of packets, tins and bottles"""
        s.quad([(x0, d, z0), (x1, d, z0), (x1, d, z1), (x0, d, z1)], back); h = (z1 - z0) / n
        for k in range(n):
            z = z0 + h * k; s.box(x0, x1, d - .28, d, z - .012, z + .012, 'wood', hi=True); x = x0 + .02
            while x < x1 - .05:
                w = R.uniform(.075, .15); r = R.randint(1, 4); hh = min(R.uniform(.55, .9) * h, w * R.uniform(1.1, 1.9)); lab = R.randrange(48); side = f'g{R.randrange(12)}'; run = min(r, int((x1 - x) / w)); kind = R.random(); high = max(1, int(h * .92 / hh)) if hh < h * .5 else 1
                for _ in range(max(run, 0)):
                    if R.random() < dense:
                        e = R.uniform(0, .02)
                        if items == 'bottle' or kind < .16: s.hi.tube((x + w / 2, d - .16 - e, z + .012), (x + w / 2, d - .16 - e, z + hh * .75), w * .4, side, 14); s.hi.tube((x + w / 2, d - .16 - e, z + hh * .75), (x + w / 2, d - .16 - e, z + hh), w * .17, 'white', 10); printed(s.hi, x + w * .16, x + w * .84, d - .16 - e - w * .4, z + hh * .16, z + hh * .6, lab)
                        elif kind < .26: s.hi.tube((x + w / 2, d - .16 - e, z + .012), (x + w / 2, d - .16 - e, z + hh * .85), w * .46, 'crock', 14); s.hi.tube((x + w / 2, d - .16 - e, z + hh * .85), (x + w / 2, d - .16 - e, z + hh * .95), w * .48, side, 14); printed(s.hi, x + w * .12, x + w * .88, d - .16 - e - w * .46, z + hh * .2, z + hh * .7, lab)
                        else:
                            for q in range(high): z_ = z + .012 + q * hh; s.hi.box(x + .003, x + w - .003, d - .22 - e, d - .02, z_, z_ + hh - .004, side); printed(s.hi, x + .003, x + w - .003, d - .22 - e, z_, z_ + hh - .004, lab)
                    x += w
                x += R.choice((0, 0, .02, .05))
    def sachets(s, x0, x1, z1, y=-.02, rows=5):
        x = x0
        while x < x1:
            k0 = R.randrange(48); w = .075
            for k in range(R.randint(3, rows + 1)): printed(s.hi, x, x + w, y - R.uniform(0, .012), z1 - .1 * (k + 1), z1 - .1 * k - .006, k0)
            x += w + .006
    def rollbox(s, x0=-1.5, x1=1.5, z=2.72): s.box(x0, x1, -.1, .1, z, z + .3, 'shutter')
    def slats(s, x0, x1, z0, z1, d=.05, mat='shutter'):
        s.quad([(x0, d, z0), (x1, d, z0), (x1, d, z1), (x0, d, z1)], mat, hi=False); z = z0
        while z < z1 - .01: s.hi.tube((x0, d, z + .04), (x1, d, z + .04), .024, mat, 8); z += .08
        s.box(x0, x1, d - .05, d, z0, z0 + .08, 'iron', hi=True)
        for q in (x0, x1 - .05): s.box(q, q + .05, d - .08, d, z0, z1, 'iron', hi=True)
    def tubelight(s, x, z, y=.3, w=1.1): s.hi.tube((x - w / 2, y, z), (x + w / 2, y, z), .02, 'tube', 8)

PANELS = []
def panel(f): p = Panel(f.__name__); f(p); PANELS.append(p); return f
@panel
def blank(p): p.wall()
@panel
def blank_pipe(p): p.wall(); p.pipe(1.05); p.pipe(1.22, r=.035); p.cable([(-1.6, -.012, 2.75), (-.4, -.012, 2.72), (1.6, -.012, 2.78)]); p.cable([(.2, -.012, 2.73), (.21, -.012, 0)]); p.box(-.9, -.55, -.03, .0, 2.35, 2.7, 'black', hi=True)
@panel
def win_alu(p): p.wall([(-.72, .72, .92, 2.3)]); p.glass(-.72, .72, .92, 2.3, .12, 'alu', 2, 'curtB'); p.grill(-.72, .72, .92, 2.3, .02, 'paint', 10); p.chajja(-.95, .95, 2.38); p.sill(-.8, .8, .92)
@panel
def win_wood(p):
    p.wall([(-.55, .55, .9, 2.3)]); p.glass(-.55, .55, .9, 2.3, .12, 'paintwood', 2, 'curtA', 2); p.grill(-.55, .55, .9, 2.3, .03, 'iron', 8); p.chajja(-.85, .85, 2.4); p.sill(-.65, .65, .9)
    for a, b in ((-1.1, -.58), (.58, 1.1)):
        p.box(a, b, -.06, -.02, .92, 2.28, 'paintwood')
        for k in range(12): z = .99 + k * .105; p.box(a + .06, b - .06, -.075, -.058, z, z + .06, 'paintwood', hi=True)
@panel
def win_ac(p): p.wall([(-.9, .4, .95, 2.3)]); p.glass(-.9, .4, .95, 2.3, .12, 'aluD', 2, 'curtC'); p.grill(-.9, .4, .95, 2.3, .02, 'paint', 9, 1); p.chajja(-1.1, .6, 2.38); p.sill(-1, .5, .95); p.aircon(.98, .95); p.pipe(-1.4)
@panel
def win_cooler(p): p.wall([(-.65, .65, .9, 2.3)]); p.glass(-.65, .65, .9, 2.3, .12, 'aluD', 2, 'curtB'); p.grill(-.65, .65, 1.75, 2.3, .02, 'paint', 9); p.cooler(0, .88); p.chajja(-.9, .9, 2.4)
@panel
def win_big(p): p.wall([(-1.15, 1.15, .75, 2.4)]); p.glass(-1.15, 1.15, .75, 2.4, .12, 'alu', 3, 'curtA', 0); p.grill(-1.15, 1.15, .75, 2.4, -.03, 'paint', 16, 1); p.chajja(-1.4, 1.4, 2.5, .55); p.sill(-1.25, 1.25, .75)
@panel
def balcony(p):
    p.wall([(-1.05, -.2, 0, 2.2), (.15, 1.05, .9, 2.2)]); p.door(-1.05, -.2, 2.2, .14); p.glass(.15, 1.05, .9, 2.2, .12, 'alu', 2, 'curtC'); p.box(-1.55, 1.55, -1.0, 0, -.12, .02, 'conc', skip='B')
    for k in range(19): x = -1.5 + k * 3 / 18; p.box(x - .011, x + .011, -.98, -.958, .02, .95, 'paint', skip='BTD')
    p.box(-1.52, 1.52, -1.0, -.94, .93, .98, 'paint'); p.box(-1.52, 1.52, -.985, -.955, .12, .15, 'paint')
    for sx in (-1.52, 1.52):
        p.box(sx - .02, sx + .02, -.98, 0, .93, .98, 'paint')
        for k in range(5): y = -.82 + k * .18; p.box(sx - .01, sx + .01, y, y + .022, .02, .95, 'paint', skip='BTD')
    for k, (x, w, h) in enumerate(((-.05, .42, .62), (.45, .3, .75), (.85, .5, .5), (-.62, .36, .7))): p.lo.box(x - w / 2, x + w / 2, -.9, -.89, 1.78 - h, 1.78, f'l{(k * 3 + 1) % 10}', skip=''); drape(p.hi, x - w / 2, x + w / 2, -.89, 1.78 - h, 1.78, (k * 9 + 4) % 32, 3, .02)
    p.hi.tube((-1.55, -.895, 1.78), (1.55, -.895, 1.78), .006, 'white', 6); p.chajja(-1.5, 1.5, 2.62, .7)
@panel
def balcony_solid(p):
    p.wall([(-.95, .0, 0, 2.2), (.2, 1.1, .9, 2.2)]); p.door(-.95, 0, 2.2, .14); p.glass(.2, 1.1, .9, 2.2, .12, 'aluD', 2, 'curtB'); p.box(-1.55, 1.55, -.95, 0, -.12, .02, 'conc', skip='B')
    p.box(-1.55, 1.55, -.95, -.84, .02, .62, 'wall', skip=''); p.box(-1.55, -1.45, -.84, 0, .02, .62, 'wall', skip='BF'); p.box(1.45, 1.55, -.84, 0, .02, .62, 'wall', skip='BF')
    p.box(-1.58, 1.58, -.98, -.81, .62, .68, 'conc', skip=''); p.box(-1.5, 1.5, -.915, -.88, .92, .96, 'steel', skip='')
    for k in range(7): x = -1.4 + k * .4667; p.box(x - .012, x + .012, -.91, -.886, .68, .94, 'steel', skip='BTD')
    for x in (-1.2, -.75, 1.15):
        p.box(x - .13, x + .13, -.93, -.8, .68, .84, 'terra', skip='')
        for _ in range(46): a, r, h = R.uniform(0, 6.28), R.uniform(.02, .2), R.uniform(.02, .36); p.hi.sphere((x + math.cos(a) * r, -.88 + math.sin(a) * r * .5, .86 + h), .045, .03, .03, 'leaf', 6, 4)
    p.chajja(-1.5, 1.5, 2.62, .7)
@panel
def vent(p):
    p.wall([(-.95, -.45, 1.7, 2.3)]); p.glass(-.95, -.45, 1.7, 2.3, .1, 'aluD', 1)
    for k in range(6): z = 1.74 + k * .09; p.box(-.93, -.47, .03, .09, z, z + .055, 'cglass', hi=True)
    p.chajja(-1.1, -.3, 2.38, .35); p.pipe(.35); p.pipe(.62, r=.055); p.tube((.35, -.07, 1.4), (-.5, -.07, 1.55), .035, 'pvc'); p.box(.9, 1.25, -.08, 0, 1.5, 1.85, 'black')
@panel
def jali(p):
    p.wall([(-.5, .5, .5, 2.7)], .1, back='dark')
    for i in range(5):
        for j in range(11):
            x, z = -.5 + i * .2, .5 + j * .2
            p.box(x, x + .2, .0, .06, z, z + .028, 'terra', hi=True); p.box(x, x + .028, 0, .06, z, z + .2, 'terra', hi=True); p.hi.tube((x + .1, .01, z + .1), (x + .1, .05, z + .1), .055, 'terra', 12)
    p.chajja(-.7, .7, 2.78, .4)
@panel
def door_home(p):
    p.wall([(-.95, .05, 0, 2.2), (.45, 1.25, 1.0, 2.15)]); p.door(-.95, .05, 2.2, .14); p.glass(.45, 1.25, 1.0, 2.15, .12, 'paintwood', 2, 'curtA'); p.grill(.45, 1.25, 1.0, 2.15, .02, 'iron', 6); p.chajja(-1.35, 1.45, 2.45, .75)
    p.box(-1.25, .35, -.7, 0, 0, .15, 'conc'); p.box(-1.05, .15, -.4, 0, .15, .28, 'conc'); p.box(.62, 1.0, -.12, 0, .35, .8, 'white'); p.hi.sphere((-.45, -.05, 2.34), .07, .07, .07, 'tube', 10, 8)
    for k in range(9): p.hi.sphere((-.92 + k * .115, .06, 2.12 - .05 * math.sin(k / 8 * math.pi)), .035, .03, .035, 'g5' if k % 2 else 'leaf', 8, 6)      # the toran over the door
@panel
def win_ground(p): p.wall([(-.8, .8, 1.0, 2.3)]); p.glass(-.8, .8, 1.0, 2.3, .12, 'aluD', 2, 'curtB'); p.grill(-.86, .86, .94, 2.36, -.05, 'iron', 12, 1); p.chajja(-1.05, 1.05, 2.42); p.sill(-.9, .9, 1.0); p.pipe(1.38); p.cable([(-1.6, -.012, 2.9), (1.6, -.012, 2.86)])
@panel
def gate(p): p.wall([(-1.25, 1.25, 0, 2.5)], .08); p.slats(-1.25, 1.25, 0.02, 2.5, .07); p.chajja(-1.45, 1.45, 2.62, .6)
SH = (-1.5, 1.5, 0, 2.7)
@panel
def shut_plain(p): p.wall([SH], .1); p.slats(-1.5, 1.5, .02, 2.7, .08); p.rollbox(); [p.box(x - .05, x + .05, 0, .05, .1, .22, 'steel', hi=True) for x in (-1.2, 1.2)]
@panel
def shut_paint(p):
    p.wall([SH], .1); p.slats(-1.5, 1.5, .02, 2.7, .08); p.rollbox(); [printed(p.hi, *q, 'poster') for q in ((-1.25, -.35, .03, 1.0, 1.9, 59), (-.3, .5, .03, 1.05, 1.85, 48), (.55, 1.2, .03, 1.1, 1.75, 62))]
@panel
def shut_rust(p): p.wall([SH], .1); p.slats(-1.5, 1.5, .02, 2.7, .08, 'rustshut'); p.rollbox()
@panel
def shut_half(p):
    p.wall([(*SH, .9)]); p.shelves(-1.5, 1.5, .02, 1.75, .88, 4, .8); p.slats(-1.5, 1.5, 1.7, 2.7, .08); p.rollbox(); p.box(-1.1, 1.2, .25, .7, .02, .95, 'counter'); p.tubelight(0, 1.62, .5)
@panel
def kirana(p):
    p.wall([(*SH, .95)]); p.shelves(-1.5, 1.5, .02, 2.7, .93, 7, .97); p.box(-1.45, .7, .2, .62, .02, .98, 'counter'); [printed(p.hi, -1.42 + k * .3, -1.14 + k * .3, .198, .1 + .42 * (k % 2), .38 + .42 * (k % 2), (k * 7) % 48) for k in range(7)]; [(p.hi.sphere((1.0 + (k % 2) * .34, -.12 - .1 * (k // 2), .2 + .02 * k), .19, .16, .24, 'jute', 14, 10), p.hi.sphere((1.0 + (k % 2) * .34, -.14 - .1 * (k // 2), .4 + .02 * k), .13, .12, .05, 'grain', 12, 6)) for k in range(2)]
    for k in range(5): x = -1.28 + k * .42; p.hi.tube((x, .4, .98), (x, .4, 1.3), .11, 'cglass', 14); p.hi.tube((x, .4, 1.3), (x, .4, 1.35), .1, f'g{(k * 5) % 12}', 14)
    for k in range(3): x = .95 + (k % 2) * .28; p.box(x - .2, x + .2, .1 - .25 * (k // 2), .5 - .25 * (k // 2), .02 + (.42 if k == 2 else 0), .5 + (.4 if k == 2 else 0), 'khus' if k != 1 else 'g4', skip='')
    p.sachets(-1.45, 1.45, 2.68, .02, 6); p.rollbox(); p.tubelight(-.4, 2.5, .6)
@panel
def medical(p):
    p.wall([(*SH, .9)]); p.shelves(-1.5, 1.5, .02, 2.7, .88, 8, 1, 'roomW', 'g', 'box'); p.box(-1.5, .9, .1, .55, .02, 1.05, 'cglass'); p.box(-1.5, .9, .08, .57, 1.05, 1.09, 'white', skip=''); [printed(p.hi, -1.44 + i * .195, -1.27 + i * .195, .097, .12 + j * .3, .12 + j * .3 + R.uniform(.15, .24), R.randrange(48)) for i in range(12) for j in range(3)]; [p.box(-1.5, .9, .085, .1, .08 + j * .3, .1 + j * .3, 'steel', hi=True) for j in range(4)]
    p.box(-.18, .18, -.03, -.01, 2.3, 2.66, 'white', hi=True); p.box(-.05, .05, -.04, -.03, 2.34, 2.62, 'g3', hi=True); p.box(-.14, .14, -.04, -.03, 2.43, 2.53, 'g3', hi=True); p.rollbox(); p.tubelight(-.7, 2.6, .4); p.tubelight(.7, 2.6, .4)
@panel
def cloth(p):
    p.wall([(*SH, 1.0)]); p.quad([(-1.5, .98, .02), (1.5, .98, .02), (1.5, .98, 2.7), (-1.5, .98, 2.7)], 'roomW')
    for j in range(7):      # folded cloth on shelves behind
        for i in range(16): x = -1.46 + i * .185; [(p.hi.box(x, x + .17, .7 + R.uniform(0, .03), .96, .75 + j * .28 + q * .045, .75 + j * .28 + q * .045 + .04, f'c{R.randrange(10)}'), printed(p.hi, x, x + .17, .7, .752 + j * .28 + q * .045, .788 + j * .28 + q * .045, R.randrange(32), 'cloth')) for q in range(5)]
    for k in range(7):      # sarees hanging along the front
        x = -1.42 + k * .43; zb = 1.0 + (k % 2) * .25; p.lo.box(x, x + .3, .02, .05, zb, 2.62, f'c{(k * 3) % 10}', skip=''); drape(p.hi, x, x + .3, .03, zb, 2.62, (k * 5 + 1) % 32, 4, .022)
    for k in range(3): p.hi.sphere((-1.1 + k * 1.05, .3, .75), .1, .1, .13, 'crock', 16, 12); drape(p.hi, -1.3 + k * 1.05, -.9 + k * 1.05, .22, .56, .72, (k * 11 + 6) % 32, 3, .02)
    p.box(-1.4, 1.4, .3, .8, .02, .55, 'white', skip=''); p.rollbox(); p.tubelight(0, 2.55, .5, 2)
@panel
def mobile(p):
    p.wall([(*SH, .6)]); p.shelves(-1.5, 1.5, .9, 2.7, .58, 6, .9, 'roomW'); p.box(-1.5, .75, .08, .5, .02, 1.0, 'cglass'); [printed(p.hi, -1.46 + i * .22, -1.27 + i * .22, .077, .1 + j * .28, .32 + j * .28, R.randrange(48)) for i in range(10) for j in range(2)]; p.box(-1.5, .75, .06, .52, 1.0, 1.03, 'white', skip=''); p.box(.85, 1.45, .2, .24, .05, 2.6, 'g2'); printed(p.hi, .87, 1.43, .195, 1.9, 2.46, 50, 'poster'); p.box(.95, 1.35, .18, .2, .5, 1.8, 'black', hi=True); p.box(.98, 1.32, .175, .18, .56, 1.74, 'g7', hi=True)
    for k in range(11): p.hi.box(-1.4 + k * .19, -1.28 + k * .19, .12, .16, .7, .93, 'black')
    p.rollbox(); p.tubelight(-.6, 2.6, .3, 1.4)
@panel
def chai(p):
    p.wall([(*SH, .95)]); p.quad([(-1.5, .93, .02), (1.5, .93, .02), (1.5, .93, 2.7), (-1.5, .93, 2.7)], 'room'); p.box(-1.45, .6, -.1, .45, .02, .85, 'steel', skip=''); printed(p.hi, -1.4, -.75, -.102, .12, .77, 54, 'poster'); printed(p.hi, -.72, -.07, -.102, .12, .77, 61, 'poster'); printed(p.hi, -.04, .57, -.102, .14, .75, 53, 'poster')
    for x, r, h in ((-1.1, .17, .22), (-.65, .14, .28), (-.2, .19, .16)): p.hi.tube((x, .15, .87), (x, .15, .87 + h), r, 'steel', 18); p.hi.sphere((x, .15, .87 + h), r, r, .05, 'steel', 14, 6)
    for k in range(9): p.hi.tube((-.02 + (k % 5) * .1, .02 + (k // 5) * .12, .86), (-.02 + (k % 5) * .1, .02 + (k // 5) * .12, .95), .032, 'cglass', 10)
    p.shelves(-1.5, 1.5, 1.5, 2.6, .92, 3, .8); p.box(.72, 1.42, .3, .33, 1.05, 2.3, 'g4', hi=True); [p.box(.78, 1.36, .28, .3, 2.1 - k * .13, 2.16 - k * .13, 'g0' if k % 2 else 'g10', hi=True) for k in range(8)]; p.rollbox(); p.tubelight(-.4, 2.5, .5)
@panel
def hardware(p):
    p.wall([(*SH, .95)]); p.shelves(-1.5, 1.5, .02, 2.7, .93, 6, .85, 'room')
    for k in range(9): x = -1.42 + k * .12; p.hi.tube((x, .25, .02), (x + .05, .5, 2.4), .035, 'pvc' if k % 3 else 'g2', 10)
    for k in range(6): x = -.1 + k * .28; p.hi.tube((x, .0, 1.95 + (k % 2) * .2), (x, .0, 2.25 + (k % 2) * .2), .1, f'g{(k * 5 + 1) % 12}', 14, r1=.13)
    for k in range(4): p.box(.1 + k * .36, .38 + k * .36, -.1, .2, .02, .32 + .12 * (k % 2), f'g{(k * 4 + 2) % 12}', skip='')
    p.rollbox(); p.tubelight(.2, 2.55, .5)
@panel
def sweets(p):
    p.wall([(*SH, .8)]); p.shelves(-1.5, 1.5, 1.3, 2.7, .78, 4, .9, 'roomW'); p.box(-1.48, 1.0, .02, .5, .02, 1.25, 'cglass'); p.box(-1.48, 1.0, .0, .52, 1.25, 1.29, 'steel', skip='')
    for j in range(3):
        for i in range(9): x, z = -1.36 + i * .265, .3 + j * .31; p.hi.box(x, x + .23, -.0, .02, z, z + .02, 'steel'); [p.hi.sphere((x + .035 + (q % 4) * .053, .0, z + .045 + (q // 4) * .045), .027, .02, .025, ('g5', 'g1', 'g4', 'g9')[(i + j) % 4], 8, 6) for q in range(12)]
    p.rollbox(); p.tubelight(-.3, 2.6, .4, 1.8)
@panel
def glassfront(p):
    p.wall([(*SH, .5)]); p.quad([(-1.5, .48, .02), (1.5, .48, .02), (1.5, .48, 2.7), (-1.5, .48, 2.7)], 'roomW'); p.box(-1.5, .55, .1, .12, .05, 2.7, 'glassL', hi=True); p.box(-1.5, 1.5, .06, .12, 0, .1, 'aluD', hi=True)
    for x in (-1.5, -.5, .5, 1.45): p.box(x, x + .05, .06, .13, 0, 2.7, 'aluD', hi=True)
    printed(p.hi, -1.38, -.62, .09, 1.3, 2.06, 50, 'poster'); printed(p.hi, -.36, .36, .09, 1.35, 2.07, 54, 'poster'); printed(p.hi, -1.3, -.8, .09, .6, 1.1, 51, 'poster'); p.box(.75, .79, .02, .08, .9, 1.5, 'steel', hi=True); p.box(-1.55, 1.55, -.5, 0, 0, .12, 'tile'); p.tubelight(0, 2.6, .3, 2)
@panel
def salon(p):
    p.wall([(*SH, .85)]); p.quad([(-1.5, .83, .02), (1.5, .83, .02), (1.5, .83, 2.7), (-1.5, .83, 2.7)], 'roomW'); p.box(-1.3, 1.3, .78, .82, 1.05, 2.1, 'cglass', hi=True); p.box(-1.35, 1.35, .5, .82, .85, .95, 'white', skip='')
    for x in (-.75, .55): p.box(x - .25, x + .25, .1, .5, .45, .6, 'g0', skip=''); p.box(x - .24, x + .24, .06, .14, .6, 1.25, 'g10', skip=''); p.hi.tube((x, .3, .02), (x, .3, .45), .05, 'steel', 10)
    p.shelves(-1.5, 1.5, 2.15, 2.6, .8, 1, .8, 'roomW', 'g', 'bottle'); p.rollbox(); p.tubelight(-.6, 2.62, .4); p.tubelight(.6, 2.62, .4)
@panel
def gov_win(p):
    p.wall([(-.6, .6, .8, 2.55)], .2); p.glass(-.6, .6, .8, 2.55, .18, 'paintwood', 2, None, 2); p.grill(-.6, .6, .8, 2.55, .06, 'iron', 8); p.sill(-.75, .75, .8); p.chajja(-.95, .95, 2.65, .55)
    for x in (-1.45, 1.2): p.box(x, x + .25, -.12, 0, 0, S, 'wall', skip='BTD')
@panel
def gov_arcade(p):
    p.wall([(-1.15, 1.15, 0, 2.35, 1.2)]); p.quad([(-1.15, 1.18, .02), (1.15, 1.18, .02), (1.15, 1.18, 2.35), (-1.15, 1.18, 2.35)], 'room'); p.box(-.75, .05, 1.1, 1.17, .02, 2.0, 'paintwood'); p.box(.3, .95, 1.1, 1.17, .95, 1.95, 'glass'); p.box(-1.5, 1.5, -.08, 0, 2.62, 2.8, 'conc'); p.box(-1.2, 1.2, -.02, .05, .02, .75, 'conc2'); p.tubelight(0, 2.2, .8)
    for x in (-1.45, 1.2): p.box(x, x + .25, -.12, 0, 0, S, 'wall', skip='BTD')
@panel
def office(p): p.wall([(-1.45, 1.45, .85, 2.45)]); p.glass(-1.45, 1.45, .85, 2.45, .12, 'aluD', 4, 'curtB', 1); p.box(-1.6, 1.6, -.45, 0, 2.55, 2.65, 'conc'); p.box(-1.6, 1.6, -.06, 0, .7, .85, 'conc'); p.aircon(-.9, .1)
@panel
def brickwall(p):
    p.wall(); p.box(-1.6, 1.6, -.03, 0, 0, .45, 'conc2', hi=True); p.pipe(-1.2, mat='iron', r=.04); [printed(p.hi, *q, 'poster') for q in ((.25, .85, -.008, 1.25, 1.85, 49), (.88, 1.42, -.006, 1.3, 1.84, 52), (.3, .84, -.01, .66, 1.2, 57), (.9, 1.4, -.004, .7, 1.22, 53))]
    [printed(p.hi, *q, 'poster') for q in ((-.8, -.2, -.008, 1.3, 1.9, 55), (-.86, -.3, -.012, .75, 1.3, 61))]

@panel
def win_twin(p):
    p.wall([(-1.15, -.3, .95, 2.25), (.3, 1.15, .95, 2.25)])
    for a, b in ((-1.15, -.3), (.3, 1.15)): p.glass(a, b, .95, 2.25, .12, 'alu', 2, 'curtC'); p.grill(a, b, .95, 2.25, .02, 'paint', 6); p.sill(a - .07, b + .07, .95)
    p.chajja(-1.4, 1.4, 2.35)
assert len(PANELS) == COLS * ROWS, len(PANELS)
# ------------------------------------------------------------------ the atlas: every detailed module side by side on one wall, photographed from the front
def spot(i): return ((i % COLS) * S + S / 2, (ROWS - 1 - i // COLS) * S)
hi_objs = []
ac_src = None
gl = f'{CACHE}/ac/exterior_aircon_unit_1k.gltf'
for i, p in enumerate(PANELS):
    ox, oz = spot(i); o = p.hi.build('hi_' + p.name, mats); o.location = (ox, 0, oz); hi_objs.append(o)
    for x, z in p.ac:      # a detailed outdoor unit: louvred fan guard on a white case
        m = MeshB(); w, h, d = .82, .56, .3; m.box(-w / 2, w / 2, -d - .1, -.1, 0, h, 'white'); m.tube((-.13, -d - .102, .28), (-.13, -d - .1, .28), .235, 'black', 40)
        for k in range(9): r = .03 + k * .026; [m.tube((-.13 + r * math.cos(t), -d - .108, .28 + r * math.sin(t)), (-.13 + r * math.cos(t + .2618), -d - .108, .28 + r * math.sin(t + .2618)), .0035, 'white', 5) for t in [q * .2618 for q in range(24)]]
        for k in range(8): t = k * math.tau / 8; m.tube((-.13, -d - .11, .28), (-.13 + .235 * math.cos(t), -d - .11, .28 + .235 * math.sin(t)), .005, 'white', 5)
        for k in range(12): m.box(.18, .37, -d - .104, -d - .1, .08 + k * .034, .092 + k * .034, 'black')
        q = m.build('acu', mats); q.location = (ox + x, 0, oz + z); hi_objs.append(q)
W, H = COLS * S, ROWS * S
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (W / 2, -12, H / 2); co.rotation_euler = (math.pi / 2, 0, 0); cam.clip_end = 40; sc.camera = co
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; WN = w.node_tree
def render(name, res, spp):
    cycles(sc, spp, int(512 * COLS * res), int(512 * ROWS * res), denoise=name == 'sky', bounces=3); sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; sc.cycles.filter_width = 1.2
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.image_settings.color_depth = '8'
    sc.view_settings.view_transform = 'Standard' if name == 'color' else 'Raw'; sc.render.filepath = f'{OUT}/kit_{name}.png'; bpy.ops.render.render(write_still=True)
if ONLY in ('all', 'atlas', 'rest'):
    WN.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    for p in () if ONLY == 'rest' else ('color', 'normal', 'masks'): set_pass(p); render(p, SCALE, 8 if SCALE < 1 else 12)
    # light from the open sky only (nothing from below): dark under sunshades, inside shops, behind balconies
    set_pass('sky'); tc = WN.nodes.new('ShaderNodeTexCoord'); sx = WN.nodes.new('ShaderNodeSeparateXYZ'); WN.links.new(tc.outputs['Generated'], sx.inputs[0]); mr = WN.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -.35; mr.inputs[2].default_value = .45; mr.inputs[3].default_value = .25; mr.inputs[4].default_value = 1.6; WN.links.new(sx.outputs[2], mr.inputs[0]); WN.links.new(mr.outputs[0], WN.nodes['Background'].inputs[1]); WN.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    render('sky', SCALE * .5, 24)
# ------------------------------------------------------------------ the light meshes, uv = straight projection onto the atlas
KM = bpy.data.materials.new('kit'); lows = []; tris = {}
for i, p in enumerate(PANELS):
    cx, cy = i % COLS, i // COLS
    for f_i, f in enumerate(p.lo.f):
        pts = [p.lo.v[j] for j in f]; mx = sum(q[0] for q in pts) / len(pts); mz = sum(q[2] for q in pts) / len(pts); uv = []
        for q in pts:      # side faces have no width seen from the front: pull their uv a little towards the middle of the part, so they take its colour
            x = min(1.592, max(-1.592, q[0])); z = min(3.192, max(.008, q[2])); uv.append(((cx + (x + 1.6) / S) / COLS, 1 - (cy + 1 - z / S) / ROWS))
        p.lo.uv[f_i] = uv
    p.lo.m = ['kit'] * len(p.lo.m); o = p.lo.build('k%02d_%s' % (i, p.name), {'kit': KM}); lows.append(o); tris[p.name] = sum(len(f) - 2 for f in p.lo.f)
if ONLY in ('all', 'mesh', 'rest'):
    export_glb(f'{OUT}/kit_raw.glb', lows, export_materials='NONE', export_normals=True, export_texcoords=True); json.dump([p.name for p in PANELS], open(f'{OUT}/kit_names.json', 'w'))
print('tris', tris)
