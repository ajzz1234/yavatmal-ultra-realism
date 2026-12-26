"""Pictures of what the shops sell, modelled and rendered: aaa/assets/img/goods.webp, four to a row.   /home/user/bvenv/bin/python goods.py <work dir> <aaa/assets> [names,comma [pack]]
Everything stands on dark stone in one warm key light with a cool rim, so that the cards of a shop belong together. No real brands."""
import bpy, math, random, sys, os
from mathutils import Vector
WORK, OUT = sys.argv[1:3]; ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None; W, H = 480, 300; R = random.Random(4); pi = math.pi
ORDER = ['water', 'biscuits', 'samosa', 'sweets', 'fruit', 'medicine', 'petals', 'gulal', 'rocket', 'chai', 'gold', 'repair', 'tune', 'till', 'shirt', 'paint']
def mat(n, col, rough=.5, metal=0, trans=0, ior=1.45, sub=0, coat=0, bump=0, scale=40, emit=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior; b.inputs['Subsurface Weight'].default_value = sub; b.inputs['Subsurface Radius'].default_value = (.02, .008, .004); b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if bump:
        t = m.node_tree; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6; k = t.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bump; k.inputs['Distance'].default_value = .004; c = t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs['Fac'], k.inputs['Height']); t.links.new(k.outputs['Normal'], b.inputs['Normal'])
    return m
def add(o, m, smooth=True, bevel=0, sub=0):
    o.data.materials.clear(); o.data.materials.append(m)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'
    if sub: s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = sub
    if smooth: o.data.shade_smooth()
    return o
def obj(vs, fs, name='o'): me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def lathe(P, m, at=(0, 0, 0), n=72, rot=(0, 0, 0), s=1):
    vs = [(r * math.cos(a), r * math.sin(a), z) for r, z in P for a in (k / n * 2 * pi for k in range(n))]; fs = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(P) - 1) for k in range(n)]; o = obj(vs, fs); o.location = at; o.rotation_euler = rot; o.scale = (s,) * 3; return add(o, m)
def cyl(r, h, m, at, rot=(0, 0, 0), bevel=.002, n=64): bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=n, location=at, rotation=rot); return add(bpy.context.object, m, True, bevel)
def box(d, m, at, rot=(0, 0, 0), bevel=.003): bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot); o = bpy.context.object; o.scale = d; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return add(o, m, True, bevel)
def ball(r, m, at, sc=(1, 1, 1), n=48, rot=(0, 0, 0)): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=n, ring_count=n // 2, location=at, rotation=rot); o = bpy.context.object; o.scale = sc; return add(o, m)
def tube(pts, r, m, cyclic=False, res=12): c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.resolution_u = res; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = not cyclic; s.use_cyclic_u = cyclic; s.order_u = 4; [setattr(s.points[i], 'co', (*p, 1)) for i, p in enumerate(pts)]; o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def text(t, size, m, at, rot, depth=.0006, font=None): c = bpy.data.curves.new('x', 'FONT'); c.body = t; c.size = size; c.extrude = depth; c.align_x = 'CENTER'; c.align_y = 'CENTER'; o = bpy.data.objects.new('x', c); bpy.context.collection.objects.link(o); o.location = at; o.rotation_euler = rot; c.materials.append(m); return o
def heap(n, spread, make): [make(random.Random(i * 7 + 1), i) for i in range(n)]
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 110; s.cycles.use_denoising = True; s.cycles.device = 'CPU'; s.render.threads_mode = 'FIXED'; s.render.threads = 3; s.render.resolution_x, s.render.resolution_y = W, H; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .25; s.cycles.max_bounces = 10; s.cycles.transmission_bounces = 10
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.035, .030, .028, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1
    st = mat('stone', (.030, .025, .022), .42, bump=.35, scale=9); bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 1.2, 0)); add(bpy.context.object, st); bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 1.0, 1), rotation=(pi / 2, 0, 0)); add(bpy.context.object, mat('wall', (.055, .034, .024), .8, bump=.5, scale=5))
    def lamp(at, to, e, size, col): d = bpy.data.lights.new('l', 'AREA'); d.energy = e; d.size = size; d.color = col; o = bpy.data.objects.new('l', d); s.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    lamp((-.42, -.34, .55), (0, 0, .05), 7.5, .22, (1, .80, .56)); lamp((.55, .38, .38), (0, 0, .06), 5.0, .16, (.62, .78, 1)); lamp((.30, -.75, .28), (0, 0, .07), 1.6, .5, (1, .93, .85)); lamp((-.1, .75, .30), (0, 1, .35), 1.7, .4, (1, .52, .24))
    c = bpy.data.cameras.new('c'); c.lens = 70; c.dof.use_dof = True; c.dof.aperture_fstop = 4.5; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co; return s, co, c
def shoot(name, at=(0, -.62, .22), to=(0, 0, .06), lens=70):
    s = bpy.context.scene; co = s.camera; co.location = at; co.data.lens = lens; co.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); co.data.dof.focus_distance = (Vector(to) - Vector(at)).length; s.render.filepath = f'{WORK}/goods_{name}.png'; bpy.ops.render.render(write_still=True)
def saucer(m, r=.10, at=(0, 0, 0)): lathe([(0, .004), (r * .6, .004), (r * .92, .014), (r, .019), (r * .99, .021), (r * .90, .016), (r * .58, .0075), (0, .0075)], m, at)

def water():
    g = mat('pet', (.93, .98, 1), .03, trans=1, ior=1.18); w = mat('wasser', (.94, .985, 1), 0, trans=1, ior=1.33); cap = mat('cap', (.02, .16, .55), .35); lab = mat('lab', (.02, .24, .62), .32, coat=.5); wh = mat('wh', (.9, .9, .9), .4)
    for x, y, k in ((-.034, .0, 0), (.046, .035, 1)):
        P = [(0, .004), (.026, .002), (.033, .010)] + [(.0335 + .0012 * math.cos(z * 420), z) for z in [.012 + i * .0022 for i in range(57)]] + [(.032, .145), (.024, .165), (.0135, .178), (.0130, .186)]; lathe(P, g, (x, y, 0)); lathe([(0, .006)] + [(r * .955, z) for r, z in P[2:-6]] + [(.0300, .146), (0, .146)], w, (x, y, 0)); cyl(.0155, .017, cap, (x, y, .193), bevel=.002); lathe([(.0352, .058), (.0352, .104)], lab, (x, y, 0)); a = math.atan2(-.62 - y, -x); 
        lathe([(.0354, .066), (.0354, .069)], wh, (x, y, 0)); lathe([(.0354, .094), (.0354, .097)], wh, (x, y, 0))
    shoot('water', to=(.004, .01, .098), at=(0, -.70, .20))
def biscuits():
    foil = mat('foil', (.80, .10, .03), .30, coat=.6, bump=.25, scale=60); yel = mat('y', (.95, .62, .08), .3, coat=.5); dough = mat('dough', (.62, .33, .11), .75, bump=.7, scale=90)
    o = box((.15, .052, .052), foil, (-.03, .045, .027), (0, 0, .28), .010); box((.152, .0535, .018), yel, (-.03, .045, .027), (0, 0, .28), .009)
    for s_ in (-1, 1): a = .28; box((.022, .060, .0025), foil, (-.03 + s_ * .085 * math.cos(a), .045 + s_ * .085 * math.sin(a), .027), (0, 0, a), .001)
    def bis(at, rot): 
        b = lathe([(0, .0)] + [(.028 + .0009 * math.cos(1), 0), (.0295, .003), (.0290, .0068), (.0265, .0082), (0, .0082)], dough, at, 60, rot)
        for i in range(6): a = i / 6 * 2 * pi; q = Vector((.016 * math.cos(a), .016 * math.sin(a), .0083)); q.rotate(b.rotation_euler); ball(.0013, mat('hole', (.22, .09, .03), .9), Vector(at) + q, n=12)
    for i in range(4): bis((.062 + R.uniform(-.002, .002), -.030 + R.uniform(-.002, .002), .0005 + i * .0085), (0, 0, i))
    bis((.0, -.058, .001), (0, 0, 0)); bis((.108, -.024, .022), (0, 1.12, .3)); shoot('biscuits', to=(.018, .0, .030), at=(.02, -.50, .24))
def samosa():
    crust = mat('crust', (.50, .215, .045), .46, coat=.25, bump=1.6, scale=95, sub=.06); steel = mat('steel', (.8, .8, .8), .2, 1); chut = mat('chut', (.10, .22, .03), .3, coat=.5, bump=.4, scale=80); saucer(steel, .125)
    def sam(at, rz, tilt, k=1):
        b = .040 * k; vs = [(-b * 1.15, -b * .7, 0), (b * 1.15, -b * .7, 0), (0, b * .95, 0), (0, -.002, b * 1.55)]; o = obj(vs, [(0, 2, 1), (0, 1, 3), (1, 2, 3), (2, 0, 3)]); o.location = at; o.rotation_euler = (tilt, 0, rz); add(o, crust, True); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 5; o.data.edges.update(); at_ = o.data.attributes.new('crease_edge', 'FLOAT', 'EDGE'); [setattr(d, 'value', .50) for d in at_.data]; return o
    sam((-.040, .012, .010), .3, .06, 1.15); sam((.038, .022, .010), -.7, -.05, 1.12); sam((.002, -.036, .010), 1.9, .10, 1.05); lathe([(0, .010), (.020, .010), (.024, .026), (.0225, .026), (.0205, .021), (0, .021)], steel, (.080, -.036, 0)); lathe([(0, .0225), (.0208, .0225)], chut, (.080, -.036, 0)); shoot('samosa', to=(.008, -.002, .030), at=(0, -.50, .27))
def sweets():
    card = mat('card', (.55, .03, .10), .5, bump=.1); gold = mat('gold', (.95, .62, .22), .28, 1); milk = mat('milk', (.82, .52, .25), .6, sub=.2, bump=.7, scale=70); pist = mat('pist', (.22, .40, .06), .6); pap = mat('pap', (.95, .93, .88), .8)
    for d, at in (((.20, .003, .036), (0, -.068, .018)), ((.20, .003, .036), (0, .068, .018)), ((.003, .136, .036), (-.10, 0, .018)), ((.003, .136, .036), (.10, 0, .018)), ((.20, .136, .003), (0, 0, .0015))): box(d, card, at, bevel=.0006)
    box((.203, .0012, .004), gold, (0, -.0702, .030)); box((.203, .0012, .0016), gold, (0, -.0702, .008)); box((.20, .136, .003), card, (0, .100, .076), (1.15, 0, 0), .0008); box((.194, .130, .001), pap, (0, 0, .006))
    for i in range(4):
        for j in range(3): x, y = -.071 + i * .0473, -.042 + j * .042; lathe([(0, .0), (.016, .0), (.0200, .006), (.0198, .015), (.0155, .020), (.006, .0185), (0, .0182)], milk, (x, y, .008), 40, (0, 0, 0)); [ball(.0022, pist, (x + R.uniform(-.004, .004), y + R.uniform(-.004, .004), .0275), (1.6, .8, .7), 10, (0, 0, R.uniform(0, 3))) for _ in range(4)]
    shoot('sweets', to=(0, .008, .030), at=(.06, -.46, .33), lens=62)
def fruit():
    peel = mat('peel', (.92, .30, .015), .36, sub=.15, coat=.25, bump=.75, scale=150); green = mat('leaf', (.05, .18, .02), .4, coat=.3); stem = mat('stem', (.10, .16, .04), .7); r = .036
    def orange(x, y, z, s=1, a=0): 
        ball(r * s, peel, (x, y, z + r * s * .94), (1, 1, .93), 64, (R.uniform(-.4, .4), R.uniform(-.4, .4), a)); cyl(.0028, .004, stem, (x + .002, y - .004, z + r * s * 1.86), (.1, .1, 0), .0008, 8)
    for x, y, z in ((-.072, .02, 0), (0, .035, 0), (.072, .022, 0), (-.036, -.032, 0), (.036, -.034, 0), (-.034, .004, .052), (.036, .004, .052)): orange(x, y, z, R.uniform(.96, 1.05))
    for x, y, z, rz in ((-.030, -.006, .121, .6), (.040, -.006, .121, 2.3)):
        n = 14; vs = []; 
        for i in range(n + 1): u = i / n; w = .013 * math.sin(pi * u) ** .8; vs += [(u * .046, -w, .010 * math.sin(pi * u) + w * .3), (u * .046, 0, .010 * math.sin(pi * u)), (u * .046, w, .010 * math.sin(pi * u) + w * .3)]
        o = obj(vs, [(i * 3 + k, i * 3 + 3 + k, i * 3 + 4 + k, i * 3 + 1 + k) for i in range(n) for k in (0, 1)]); o.location = (x, y, z); o.rotation_euler = (0, -.15, rz); add(o, green, True, 0, 1)
    shoot('fruit', to=(0, 0, .058), at=(0, -.60, .24))
def medicine():
    foil = mat('alu', (.82, .83, .85), .25, 1, bump=.15, scale=120); red = mat('red', (.75, .04, .03), .2, coat=1); wh = mat('wh', (.92, .92, .90), .3, coat=.6); br = mat('brown', (.32, .10, .015), .04, trans=.92, ior=1.5); cap = mat('cap', (.93, .93, .9), .4); lab = mat('lab', (.93, .92, .88), .6); gr = mat('green', (.02, .36, .18), .5); syr = mat('syr', (.30, .03, .02), .05, trans=.6)
    def strip(at, rot):
        e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e); o = [box((.108, .046, .0010), foil, (0, 0, 0), bevel=.0003)]
        for i in range(5):
            for j in range(2): o.append(ball(.0070, red if j else wh, (-.042 + i * .021, -.011 + j * .022, .0012), (1, 1, .62), 28))
        for q in o: q.parent = e
        e.location = at; e.rotation_euler = rot
    strip((-.030, -.030, .0012), (0, 0, .22)); strip((-.018, -.004, .0062), (.02, .10, -.16)); P = [(0, .003), (.024, .002), (.0275, .007), (.0275, .070), (.024, .082), (.0125, .092), (.0120, .100)]; lathe(P, br, (.062, .030, 0)); lathe([(0, .006)] + [(r * .90, z) for r, z in P[2:4]] + [(0, .070)], syr, (.062, .030, 0)); cyl(.0150, .020, cap, (.062, .030, .108), bevel=.0015); lathe([(.0279, .018), (.0279, .060)], lab, (.062, .030, 0)); lathe([(.0281, .050), (.0281, .056)], gr, (.062, .030, 0))
    box((.024, .0012, .0075), gr, (.0505, .0012, .036), (0, 0, -.38), .0002); box((.0075, .0012, .024), gr, (.0505, .0012, .036), (0, 0, -.38), .0002); shoot('medicine', to=(.012, .006, .050), at=(0, -.56, .27))
def petals():
    M = [mat(f'p{i}', c, .55, sub=.25) for i, c in enumerate(((.95, .33, .01), (.98, .52, .02), (.90, .20, .01), (.98, .64, .05)))]; brass = mat('brass', (.85, .55, .20), .24, 1, bump=.1, scale=70); lathe([(0, .003), (.045, .003), (.052, .010), (.092, .032), (.100, .036), (.101, .038), (.091, .035), (.050, .013), (0, .007)], brass)
    def petal(q, i, at=None, rot=None, s=1):
        vs = []; n = 7
        for a in range(n + 1): u = a / n; w = (.0105 * (math.sin(pi * min(1, u * .62 + .14))) + .0006 * math.sin(a * 5)) * s; vs += [((u - .5) * .023 * s, -w, .004 * u * u * s + .22 * w), ((u - .5) * .023 * s, 0, .004 * u * u * s), ((u - .5) * .023 * s, w, .004 * u * u * s + .22 * w)]
        o = obj(vs, [(k * 3 + j, k * 3 + 3 + j, k * 3 + 4 + j, k * 3 + 1 + j) for k in range(n) for j in (0, 1)]); o.location = at; o.rotation_euler = rot; add(o, q.choice(M), True, 0, 1)
    def flower(at, s, q):
        for ring, (n, rr, tilt) in enumerate(((13, .021, .25), (12, .016, .65), (10, .011, 1.0), (7, .006, 1.35))):
            for k in range(n): a = k / n * 2 * pi + ring * .4 + q.uniform(-.1, .1); petal(q, 0, (at[0] + math.cos(a) * rr * s, at[1] + math.sin(a) * rr * s, at[2] + (.004 + ring * .0045) * s), (q.uniform(-.3, .3), -tilt, a), s * 1.0)
    q = random.Random(3); [petal(q, i, ((r := .082 * math.sqrt(q.random())) * math.cos(a := q.uniform(0, 6.28)), r * math.sin(a), .016 + (.085 - r) * .42 * q.random() + r * .12), (q.uniform(-.7, .7), q.uniform(-.7, .7), q.uniform(0, 6.3))) for i in range(300)]; [petal(q, i, (q.uniform(-.19, .19), q.uniform(-.17, -.06), .001), (q.uniform(-.2, .2), q.uniform(-.2, .2), q.uniform(0, 6.3))) for i in range(16)]
    flower((-.030, -.018, .046), 1.35, q); flower((.034, -.006, .050), 1.25, q); flower((.004, .034, .054), 1.2, q); flower((.128, -.055, .0), 1.25, q); shoot('petals', to=(.012, -.004, .034), at=(0, -.50, .30))
def gulal():
    steel = mat('steel', (.8, .8, .8), .18, 1)
    for x, y, c, k in ((-.088, .012, (.85, .015, .22), 1), (0, -.026, (.95, .50, .005), 1.05), (.090, .014, (.02, .30, .62), 1), (.004, .085, (.05, .45, .10), 1)):
        m = mat('powder', c, .96, bump=1.0, scale=120, sub=.1); lathe([(0, .003), (.024 * k, .003), (.036 * k, .014), (.041 * k, .030), (.0425 * k, .0305), (.0385 * k, .028), (0, .012)], steel, (x, y, 0)); n = 60; P = [(0, .066 * k)] + [(.0385 * k * (u := i / 18), (.066 - .038 * u ** 1.25) * k + .0006 * R.uniform(-1, 1)) for i in range(1, 19)]; lathe(P, m, (x, y, 0), 64)
        for _ in range(46): a, r = R.uniform(0, 6.28), .046 * k + abs(R.gauss(0, .020)); ball(R.uniform(.0006, .0022), m, (x + math.cos(a) * r, y + math.sin(a) * r, .0008), (1, 1, .5), 8)
    shoot('gulal', to=(0, .012, .034), at=(0, -.55, .30))
def rocket():
    stick = mat('stick', (.62, .42, .20), .7, bump=.5, scale=50); fuse = mat('fuse', (.10, .30, .12), .8); C = [(.80, .03, .04), (.03, .16, .62), (.02, .42, .20)]
    for i, (x, y, a, b) in enumerate(((-.060, .02, .30, 1.38), (.0, -.012, -.05, 1.42), (.064, .024, -.34, 1.36))):
        e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e); m = mat('pap', C[i], .32, coat=.7); g = mat('gold', (.95, .66, .25), .25, 1); o = [cyl(.0125, .075, m, (0, 0, .062)), lathe([(.0128, .098), (.0165, .100), (.0165, .103), (0, .139)], g), cyl(.0129, .007, g, (0, 0, .034)), cyl(.0129, .004, g, (0, 0, .080)), cyl(.0024, .255, stick, (0, .0150, -.040), bevel=.0004, n=12), tube([(0, 0, .026), (.002, -.004, .016), (-.002, -.010, .008), (.003, -.014, -.002)], .0011, fuse)]
        for q in o: q.parent = e
        e.location = (x - .02 * math.sin(a), y + .02, .019); e.rotation_euler = (b, 0, a + pi)
    shoot('rocket', to=(-.004, .012, .016), at=(-.03, -.50, .34), lens=62)
def chai():
    g = mat('glass', (1, 1, 1), .01, trans=1, ior=1.45); tea = mat('tea', (.50, .22, .075), .25, sub=.6, coat=.6); froth = mat('froth', (.72, .45, .22), .6, bump=.8, scale=140); steel = mat('steel', (.8, .8, .8), .18, 1); saucer(steel, .125)
    for x, y in ((-.040, .012), (.040, .000)):
        P = [(0, .0), (.0215, .0), (.0225, .004)] + [(.0225 + .0052 * (z / .078), z) for z in (.02, .04, .06, .078, .0835)]; o = lathe(P + [(.0268, .0835)] + [(r - .0022, z) for r, z in reversed(P[3:7])] + [(.0205, .008), (0, .008)], g, (x, y, .012))
        for v in o.data.vertices:
            if .010 < v.co.z < .050 and math.hypot(v.co.x, v.co.y) > .0215 + .0052 * v.co.z / .078: a = math.atan2(v.co.y, v.co.x); k = 1 + .030 * math.cos(a * 10); v.co.x *= k; v.co.y *= k
        lathe([(0, .0085), (.0203, .0085), (.0244, .068), (0, .068)], tea, (x, y, .012)); lathe([(0, .0686), (.0225, .0684), (.0244, .0700)], froth, (x, y, .012))
    card = mat('card', (.12, .30, .05), .5); [ball(.0055, card, (px, py, .016), (1.7, .8, .8), 20, (0, 0, a)) for px, py, a in ((-.006, -.068, .4), (.012, -.074, 1.7), (.003, -.085, 2.6))]; shoot('chai', to=(0, -.002, .050), at=(0, -.52, .22))
def gold():
    g = mat('g', (1.0, .62, .18), .16, 1); v = mat('velvet', (.10, .006, .02), .95, bump=.6, scale=160); [ball(.085, v, (0, .03, -.005), (1.45, 1, .72), 64)]
    pts = [Vector((.098 * math.sin(t) * 1.02, .03 + -.060 * math.cos(t) - .012, .0)) for t in [k / 64 * 2 * pi for k in range(64)]]
    for i, p in enumerate(pts):
        u = max(0, 1 - ((p.x / (.085 * 1.45)) ** 2 + ((p.y - .03) / .085) ** 2)); p.z = max(.0035, -.005 + .085 * .72 * math.sqrt(u) + .004)
    for i, p in enumerate(pts): d = (pts[(i + 1) % 64] - pts[i - 1]).normalized(); bpy.ops.mesh.primitive_torus_add(major_radius=.0048, minor_radius=.00145, major_segments=28, minor_segments=12, location=p); o = bpy.context.object; o.rotation_euler = ((d.to_track_quat('X', 'Z')) @ __import__('mathutils').Quaternion((1, 0, 0), pi / 2 * (i % 2) + .5)).to_euler(); o.scale = (1.35, 1, 1); add(o, g)
    p = pts[0]; lathe([(0, 0), (.015, 0), (.0165, .0012), (.0165, .0026), (.0148, .0034), (.0135, .0026), (0, .0026)], g, (p.x, p.y - .017, p.z + .001), 60, (.55, 0, 0)); ball(.0042, mat('ruby', (.8, .01, .03), .02, trans=.7, ior=1.76), (p.x, p.y - .0182, p.z + .0042), (1, 1, .6), 24); shoot('gold', to=(0, -.018, .034), at=(0, -.44, .30))
def spanner(m, L=.17, at=(0, 0, .006), rz=0, k=1):
    vs = []; N = 40; P = []; r = .017 * k
    for i in range(N + 1): a = .62 + i / N * (2 * pi - 1.24); P.append((L / 2 + math.cos(a) * r, math.sin(a) * r))
    jaw = [(L / 2 + r * .85, -.0075 * k), (L / 2 - .002, -.0078 * k), (L / 2 - .005, 0), (L / 2 - .002, .0078 * k), (L / 2 + r * .85, .0075 * k)]; me = P + list(reversed(jaw)); c = bpy.data.curves.new('s', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = .0032 * k; c.bevel_depth = .0009; s = c.splines.new('POLY'); s.points.add(len(me) - 1); s.use_cyclic_u = True; [setattr(s.points[i], 'co', (*p, 0, 1)) for i, p in enumerate(me)]; o = bpy.data.objects.new('s', c); bpy.context.collection.objects.link(o); c.materials.append(m); o.location = at; o.rotation_euler = (0, 0, rz)
    c2 = c.copy(); o2 = bpy.data.objects.new('s2', c2); bpy.context.collection.objects.link(o2); o2.location = at; o2.rotation_euler = (0, 0, rz + pi); b = box((L * .84, .0125 * k, .0050 * k), m, at, (0, 0, rz), .0022)
def repair():
    cr = mat('cr', (.75, .76, .78), .17, 1, bump=.06, scale=200); red = mat('red', (.70, .03, .02), .32, coat=.5); st = mat('st', (.45, .46, .48), .3, 1); spanner(cr, .19, (-.012, .034, .006), .30); spanner(cr, .15, (.018, .000, .006), .16, .86); cyl(.0105, .075, red, (-.058, -.044, .0125), (0, pi / 2, -.12), .003, 10); cyl(.0032, .095, cr, (.026, -.054, .0125), (0, pi / 2, -.12), .0004, 24)
    for x, y in ((.092, -.030), (.104, .026), (-.100, -.004)): lathe([(.0052, 0), (.0100, 0), (.0108, .001), (.0108, .0068), (.0100, .008), (.0052, .008)], st, (x, y, 0), 6); 
    lathe([(.006, 0), (.012, 0), (.012, .0014), (.006, .0014), (.006, 0)], cr, (.072, -.068, 0)); shoot('repair', to=(0, -.004, .008), at=(0, -.40, .36))
def tune():
    al = mat('al', (.74, .75, .77), .26, 1, bump=.1, scale=140); st = mat('st', (.55, .56, .58), .2, 1); dk = mat('dk', (.05, .05, .055), .5, .3); cer = mat('cer', (.93, .92, .88), .18, coat=.6); br = mat('br', (.75, .45, .15), .28, 1)
    P = [(0, .060), (.030, .060), (.0335, .057)]; z = .054
    for _ in range(3): P += [(.0335, z), (.0310, z - .0008), (.0310, z - .0032), (.0335, z - .0040)]; z -= .0072
    P += [(.0335, .008), (.0325, .004), (.0290, .003), (.0285, .030), (0, .034)]; lathe(P, al, (-.045, .014, .002), 90); cyl(.0085, .071, st, (-.045, .014, .024), (0, pi / 2, .5), .001); box((.013, .017, .070), st, (-.045 + .052, .014 - .030, .0085), (pi / 2, 0, 1.02), .003); lathe([(.011, -.007), (.017, -.007), (.0178, -.006), (.0178, .006), (.017, .007), (.011, .007), (.011, -.007)], st, (.040, -.040, .010), 60, (0, 0, 0))
    e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e); o = [lathe([(0, .072), (.0035, .072), (.0035, .062), (.0055, .060)] + [(.0062 + .0007 * (i % 2), .058 - i * .0035) for i in range(7)] + [(.0085, .034), (.0085, .030)], cer), lathe([(0, .030), (.0118, .030), (.0118, .020), (.0095, .018), (.0070, .017)] + [(.0070 - .0005 * (i % 2), .016 - i * .0011) for i in range(13)] + [(.0052, .000), (0, .000)], st, n=48), cyl(.0016, .006, br, (0, 0, -.002), bevel=.0003, n=16), tube([(.0052, 0, .001), (.0054, 0, -.0055), (.003, 0, -.0066), (0, 0, -.0066)], .0011, st)]; [setattr(q, 'parent', e) for q in o]; e.location = (.080, .018, .0125); e.rotation_euler = (pi / 2 + .02, 0, .85); shoot('tune', to=(.008, -.004, .026), at=(0, -.48, .26))
def till():
    st = mat('steel', (.8, .8, .8), .2, 1); br = mat('br', (.85, .58, .26), .25, 1); wood = mat('wood', (.22, .09, .035), .45, coat=.3, bump=.5, scale=26); N = [mat('n0', (.55, .30, .42), .75, bump=.2), mat('n1', (.36, .46, .30), .75, bump=.2), mat('n2', (.62, .48, .26), .75, bump=.2)]
    for d, at in (((.21, .010, .040), (0, -.065, .020)), ((.21, .010, .040), (0, .065, .020)), ((.010, .12, .040), (-.10, 0, .020)), ((.010, .12, .040), (.10, 0, .020)), ((.20, .12, .006), (0, 0, .003)), ((.006, .12, .034), (.028, 0, .020))): box(d, wood, at, bevel=.0014)
    for k in range(3): [box((.118 - .002 * j, .036, .0009), N[k], (-.036 + R.uniform(-.002, .002), -.040 + k * .040 + R.uniform(-.001, .001), .008 + j * .0021), (R.uniform(-.02, .02), 0, R.uniform(-.03, .03)), .0002) for j in range(9 - k * 2)]
    [cyl(.0115 if i % 2 else .0130, .0017, st if i % 2 else br, (.064 + R.uniform(-.022, .022), R.uniform(-.042, .042), .008 + (i % 9) * .0017), (R.uniform(-.25, .25), R.uniform(-.25, .25), 0), .0004, 40) for i in range(48)]; shoot('till', to=(0, -.002, .020), at=(0, -.42, .34), lens=62)
def paint():
    """One open tin and a brush, grey like the shirt: the page lays the colour over it."""
    st = mat('steel', (.8, .8, .8), .22, 1); p = mat('p', (.135, .135, .135), .07, coat=1); wood = mat('wood', (.03, .024, .02), .3, coat=.7); hair = mat('hair', (.05, .045, .04), .8, bump=1.2, scale=260); lathe([(0, 0), (.044, 0), (.0455, .002), (.0455, .084), (.0475, .087), (.0475, .091), (.0425, .091), (.0415, .080), (0, .080)], st, (-.024, .018, 0), 96); lathe([(0, .0838), (.0417, .0838)], p, (-.024, .018, 0)); lathe([(.0459, .012), (.0459, .074)], p, (-.024, .018, 0), 96)
    for a, L in ((-1.75, .034), (-1.45, .020), (-1.18, .044)): r = .0466; x, y = -.024 + math.cos(a) * r, .018 + math.sin(a) * r; tube([(x, y, .0915), (x, y - .0012, .080), (x, y - .0006, .091 - L), (x, y - .0004, .089 - L)], .0019, p)      # runs down the side
    e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e); o = [box((.040, .0135, .034), st, (0, 0, .060), bevel=.002), box((.0385, .0115, .040), hair, (0, 0, .026), bevel=.003), box((.0395, .0135, .020), p, (0, 0, .008), bevel=.005), lathe([(0, .076), (.010, .076), (.0072, .098), (.0088, .130), (.0062, .152), (0, .155)], wood, n=40)]; [setattr(q, 'parent', e) for q in o]; e.location = (.030, -.036, .0085); e.rotation_euler = (pi / 2, 0, pi - 1.12); ball(.019, p, (.026, -.036, .0), (1.25, .95, .07), 48)
    shoot('paint', to=(.018, .0, .036), at=(.03, -.50, .30))
def shirt():
    """A folded shirt: grey ground, white flowers. The page lays the colour over it ("overlay"), so that the grey takes the colour and the flowers stay white."""
    from PIL import Image, ImageDraw
    N = 1024; im = Image.new('RGB', (N, N), (118, 118, 118)); d = ImageDraw.Draw(im); q = random.Random(9); P = []
    for _ in range(4000):
        x, y, r = q.uniform(0, N), q.uniform(0, N), q.uniform(36, 58)
        if any(math.hypot(x - a, y - b) < (r + c) * 1.12 for a, b, c in P): continue
        P.append((x, y, r)); a0 = q.uniform(0, 6.28)
        for k in range(3): a = a0 + .6 + k * 2.1; d.ellipse((x + math.cos(a) * r * 1.15 - 13, y + math.sin(a) * r * 1.15 - 13, x + math.cos(a) * r * 1.15 + 13, y + math.sin(a) * r * 1.15 + 13), fill=(62, 62, 62))
        for k in range(5): a = a0 + k * 1.2566; w = r * .44; d.ellipse((x + math.cos(a) * r * .56 - w, y + math.sin(a) * r * .56 - w, x + math.cos(a) * r * .56 + w, y + math.sin(a) * r * .56 + w), fill=(250, 250, 250))
        d.ellipse((x - r * .19, y - r * .19, x + r * .19, y + r * .19), fill=(170, 170, 170))
    im.save(f'{WORK}/cloth.png'); m = mat('cloth', (.5, .5, .5), .82, bump=.25, scale=420); t = m.node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{WORK}/cloth.png'); c = t.nodes.new('ShaderNodeTexCoord'); k = t.nodes.new('ShaderNodeMapping'); k.inputs['Scale'].default_value = (4.6, 4.6, 4.6); t.links.new(c.outputs['Object'], k.inputs[0]); t.links.new(k.outputs[0], i.inputs[0]); t.links.new(i.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
    plain = mat('in', (.13, .13, .13), .85, bump=.3, scale=420); white = mat('btn', (.88, .88, .88), .25, coat=.8); hx, hy, H = .092, .112, .024
    def top(x, y): u, v = abs(x) / hx, abs(y) / hy; e = max(0, 1 - u ** 7) ** .42 * max(0, 1 - v ** 9) ** .42; return e * (H + .0016 * math.sin(x * 70 + y * 31) * math.sin(y * 44 + 1) + .0009 * math.sin(x * 160 - y * 90) + (.0016 if abs(x) < .012 else 0))
    n = 150; vs = [((x := (a / n * 2 - 1) * hx), (y := (b / n * 2 - 1) * hy), top(x, y)) for b in range(n + 1) for a in range(n + 1)]; add(obj(vs, [(b * (n + 1) + a, b * (n + 1) + a + 1, (b + 1) * (n + 1) + a + 1, (b + 1) * (n + 1) + a) for b in range(n) for a in range(n)]), m)
    ny, ax, ay = .082, .034, .026
    lathe([(1.02, .0), (1.0, .016), (.93, .016), (.90, .0), (0, -.001)], plain, (0, ny, H - .002), 80).scale = (ax, ay, 1)
    def bez(p, q_, r, s, u): return Vector(p) * (1 - u) ** 3 + Vector(q_) * 3 * u * (1 - u) ** 2 + Vector(r) * 3 * u * u * (1 - u) + Vector(s) * u ** 3
    for sd in (-1, 1):
        U, V = 48, 16; vs = []
        for a in range(U + 1):
            u = a / U; an = -pi / 2 + u * pi; ip = Vector((sd * ax * .99 * max(.035, math.cos(an)), ny + ay * math.sin(an), H + .0145 + .005 * u)); op = bez((sd * .040, .012, H + .0030), (sd * .066, .050, H + .0025), (sd * .070, .116, H - .001), (sd * .001, .124, H - .004), u)
            for b in range(V + 1): v = b / V; w = ip.lerp(op, v); w.z += .0055 * math.sin(pi * min(1, v * 1.25)) * (1 - .3 * v); vs.append(tuple(w))
        o = obj(vs, [(a * (V + 1) + b, a * (V + 1) + b + 1, (a + 1) * (V + 1) + b + 1, (a + 1) * (V + 1) + b) for a in range(U) for b in range(V)]); add(o, m); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .0022; s.offset = 0; bv = o.modifiers.new('b', 'BEVEL'); bv.width = .0007; bv.segments = 2
    for y in (.040, .006, -.028, -.062, -.094): cyl(.0046, .0016, white, (0, y, top(0, y) + .0008), bevel=.0005, n=32); [cyl(.0006, .0005, plain, (sx * .0011, y + sy * .0011, top(0, y) + .0017), bevel=0, n=8) for sx in (-1, 1) for sy in (-1, 1)]
    shoot('shirt', to=(0, .012, .014), at=(.05, -.42, .44), lens=58)
if __name__ == '__main__':
    os.makedirs(WORK, exist_ok=True)
    for n in ONLY or ORDER: R.seed(4); scene(); globals()[n](); print('done', n, flush=True)
    if not ONLY or 'pack' in sys.argv[4:]:
        from PIL import Image
        A = Image.new('RGB', (W * 4, H * 4)); [A.paste(Image.open(f'{WORK}/goods_{n}.png').convert('RGB'), (i % 4 * W, i // 4 * H)) for i, n in enumerate(ORDER)]; A.save(f'{OUT}/img/goods.webp', quality=82, method=6)
