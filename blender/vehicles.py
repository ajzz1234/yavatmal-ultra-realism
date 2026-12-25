"""Vehicles that no free library has: a red State Transport bus and an e-rickshaw.   python vehicles.py <livery.png> <out dir>
Forward is -Y in Blender (+z in the game). Real sizes in metres."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bmesh
LIV, OUT = sys.argv[1:3]
def mats():
    M = {}
    def m(n, c, r, me=0, em=None, tex=None, al=1):
        x = bpy.data.materials.new(n); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*srgb(c), 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me
        if em: b.inputs['Emission Color'].default_value = (*srgb(em), 1); b.inputs['Emission Strength'].default_value = .5
        if tex: t = x.node_tree.nodes.new('ShaderNodeTexImage'); t.image = tex; x.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
        M[n] = x
    im = bpy.data.images.load(LIV); m('PaintRed', '#a3130f', .32); m('Cream', '#e6d8b0', .38); m('Livery', '#ffffff', .36, tex=im); m('Glass', '#0c1216', .05, .1); m('Rubber', '#141415', .9); m('Alu', '#b9bdc0', .35, .9); m('Dark', '#17181a', .7); m('HeadLight', '#fff6e0', .1, 0, '#ffe9bc'); m('TailLight', '#8a0a0a', .2, 0, '#ff1408'); m('Amber', '#d97a10', .3); m('PaintTeal', '#0e6f69', .3); m('Seat', '#5a1d1d', .7); m('Roof', '#1d4f4b', .55); m('Floor', '#4a4d50', .8); return M
def rounded(name, x, y0, y1, z0, z1, r, mat, seg=4, taper=None, rf=None):
    """a box with rounded edges; taper(v) may move the vertices first"""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = ((v.co.x) * 2 * x, y0 if v.co.y < 0 else y1, z0 if v.co.z < 0 else z1); v.co = taper(v.co) if taper else v.co
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True); bm.to_mesh(me); bm.free(); me.materials.append(mat); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    md = o.modifiers.new('n', 'WEIGHTED_NORMAL'); md.keep_sharp = True; return o
def wheel(B, x, y, r, w, sd, hub='Alu'):
    B.tube((x - w / 2, y, r), (x + w / 2, y, r), r, 'Rubber', 22); o = x + sd * w / 2
    B.tube((o - sd * .01, y, r), (o + sd * .012, y, r), r * .66, hub, 18); B.tube((o, y, r), (o + sd * .05, y, r), r * .3, 'Dark', 12); B.tube((o + sd * .04, y, r), (o + sd * .075, y, r), r * .16, hub, 10)
    for k in range(8): a = k / 8 * math.tau; B.tube((o, y + math.cos(a) * r * .45, r + math.sin(a) * r * .45), (o + sd * .03, y + math.cos(a) * r * .45, r + math.sin(a) * r * .45), r * .05, 'Dark', 6)
def finish(name, B, M, objs):
    o = B.build(name + '_parts', M); bpy.ops.object.select_all(action='DESELECT'); objs.append(o)
    for q in objs:
        bpy.context.view_layer.objects.active = q
        for md in list(q.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    for q in objs: q.select_set(True)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); o.name = name; print(name, len(o.data.polygons), 'faces', [round(v, 2) for v in o.dimensions]); return o
def preview(o, path, d=1.0):
    sc = bpy.context.scene; cycles(sc, 24, 900, 520, True); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .74, .95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9; s = bpy.data.lights.new('s', 'SUN'); s.energy = 4; s.angle = .02; so = bpy.data.objects.new('s', s); so.rotation_euler = (.7, .35, -.5); sc.collection.objects.link(so)
    bpy.ops.mesh.primitive_plane_add(size=60); g = bpy.context.object; gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.12, .115, .11, 1); g.data.materials.append(gm); c = bpy.data.cameras.new('c'); c.lens = 50; co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co
    from mathutils import Vector
    L = max(o.dimensions); p = Vector((L * 1.0, -L * 1.25, L * .38)) * d; co.location = p; co.rotation_euler = (Vector((0, 0, o.dimensions.z * .45)) - p).to_track_quat('-Z', 'Y').to_euler(); sc.view_settings.view_transform = 'AgX'; sc.render.filepath = path; bpy.ops.render.render(write_still=True); [bpy.data.objects.remove(q) for q in (so, g, co)]

# ---------------------------------------------------------------- the State Transport bus: 10.4 x 2.5 x 3.15
sc = reset(); M = mats(); B = MeshB(); hx = 1.25; F, R = -5.2, 5.2
def tp(c): c.y += .16 if c.y < 0 and c.z > 1.8 else 0; return c
objs = [rounded('low', hx, F, R, .5, 1.72, .14, M['PaintRed']), rounded('up', hx, F + .02, R, 1.5, 3.02, .2, M['PaintRed'], 5, tp), rounded('top', hx - .1, F + .35, R - .15, 2.9, 3.1, .09, M['Cream'])]
for sd, vy in ((1, 0), (-1, 1)):
    x = sd * (hx + .004); v1, v0 = 1 - vy * .25, .75 - vy * .25; ya, yb = F + .2, R - .2
    P = [(x, ya, .62), (x, yb, .62), (x, yb, 1.62), (x, ya, 1.62)]; U = [(0, v0), (1, v0), (1, v1), (0, v1)]
    if sd < 0: P = [P[1], P[0], P[3], P[2]]
    B.quad(P, 'Livery', U)
    n = 8; w = (R - .3 - (F + 1.55)) / n; door = sd < 0        # windows: sliding glass behind three safety bars, in a black rubber frame
    for i in range(n):
        y0 = F + 1.55 + i * w + .06; y1 = y0 + w - .12; B.box(min(x, x + sd * .012), max(x, x + sd * .012), y0 - .04, y1 + .04, 1.76, 2.58, 'Dark'); B.box(min(x, x + sd * .018), max(x, x + sd * .018), y0, y1, 1.8, 2.54, 'Glass')
        B.box(min(x, x + sd * .03), max(x, x + sd * .03), (y0 + y1) / 2 - .015, (y0 + y1) / 2 + .015, 1.8, 2.54, 'Alu')
        for z in (1.92, 2.05, 2.18): B.tube((x + sd * .035, y0 - .03, z), (x + sd * .035, y1 + .03, z), .011, 'Alu', 5, caps=False)
    for z in (1.68, 1.70 + .97, .6): B.box(min(x, x + sd * .025), max(x, x + sd * .025), F + .25, R - .22, z, z + .035, 'Alu' if z != .6 else 'Dark')
    # driver's side window / the passenger door in front
    B.box(min(x, x + sd * .016), max(x, x + sd * .016), F + .42, F + 1.42, 1.62 if sd > 0 else .68, 2.56, 'Dark'); B.box(min(x, x + sd * .022), max(x, x + sd * .022), F + .48, F + 1.36, 1.68 if sd > 0 else 1.5, 2.5, 'Glass')
    if sd < 0: B.box(x - .03, x, F + .48, F + 1.36, .74, 1.42, 'PaintRed'); B.tube((x - .05, F + 1.44, .9), (x - .05, F + 1.44, 2.3), .018, 'Alu', 6)
    for y in (F + 2.45, R - 2.6):            # wheels in dark arches
        for k in range(12):
            a, b = k / 12 * math.pi, (k + 1) / 12 * math.pi; c0 = (x + sd * .02, y + math.cos(a) * .64, .5 + math.sin(a) * .64); c1 = (x + sd * .02, y + math.cos(b) * .64, .5 + math.sin(b) * .64); q = [(x + sd * .02, y, .5), c0, c1]; B.quad(q if sd > 0 else q[::-1], 'Dark'); d0 = [(p[0] + sd * .03, y + (p[1] - y) * 1.08, .5 + (p[2] - .5) * 1.08) for p in (c0, c1)]; q = [c0, d0[0], d0[1], c1]; B.quad(q if sd > 0 else q[::-1], 'Rubber')
        wheel(B, sd * (hx - .12), y, .5, .3, sd, 'Alu')
    B.tube((sd * 1.1, F - .05, 2.35), (sd * 1.42, F - .3, 2.2), .018, 'Dark', 6); B.box(sd * 1.42 - .1, sd * 1.42 + .1, F - .34, F - .27, 1.86, 2.24, 'Dark')
yf = F - .005                                 # front: two-piece windscreen, destination board, grille, lamps, bumper
for sd in (-1, 1): x0, x1 = sorted((sd * .03, sd * 1.12)); B.quad([(x0, F - .012, 1.55), (x1, F - .012, 1.55), (x1, F + .155, 2.5), (x0, F + .155, 2.5)], 'Glass')
B.quad([(-1.17, F - .008, 1.5), (1.17, F - .008, 1.5), (1.17, F + .162, 2.55), (-1.17, F + .162, 2.55)], 'Dark')
B.box(-.95, .95, F + .1, F + .4, 2.58, 2.9, 'Dark'); B.quad([(-.9, F + .095, 2.61), (.9, F + .095, 2.61), (.9, F + .095, 2.87), (-.9, F + .095, 2.87)], 'Livery', [(0, .375), (.5, .375), (.5, .5), (0, .5)])
for sd in (-1, 1): B.tube((sd * .06, F - .03, 1.6), (sd * .75, F + .06, 2.12), .012, 'Dark', 5)
B.box(-.62, .62, F - .03, F, .84, 1.3, 'Dark')
for i in range(6): B.box(-.6, .6, F - .045, F - .03, .87 + i * .072, .9 + i * .072, 'Alu')
for sd in (-1, 1):
    B.box(sd * .92 - .22, sd * .92 + .22, F - .03, F, .88, 1.24, 'Cream')
    for dx in (-.1, .1): B.tube((sd * .92 + dx, F - .05, 1.06), (sd * .92 + dx, F - .02, 1.06), .085, 'HeadLight', 16); B.tube((sd * .92 + dx, F - .04, 1.06), (sd * .92 + dx, F - .02, 1.06), .1, 'Alu', 16)
    B.box(sd * 1.16 - .04, sd * 1.16 + .04, F - .035, F, .95, 1.18, 'Amber')
objs.append(rounded('bump', 1.27, F - .14, F + .12, .42, .72, .05, M['Dark'], 2)); B.quad([(-.3, F - .146, .47), (.3, F - .146, .47), (.3, F - .146, .64), (-.3, F - .146, .64)], 'Livery', [(0, .25), (.25, .25), (.25, .375), (0, .375)]); B.quad([(-1.05, F - .008, 1.33), (1.05, F - .008, 1.33), (1.05, F - .008, 1.49), (-1.05, F - .008, 1.49)], 'Livery', [(.5, .27), (1, .27), (1, .36), (.5, .36)])
B.quad([(.95, R + .006, 1.75), (-.95, R + .006, 1.75), (-.95, R + .006, 2.6), (.95, R + .006, 2.6)], 'Dark'); B.quad([(.88, R + .012, 1.82), (-.88, R + .012, 1.82), (-.88, R + .012, 2.53), (.88, R + .012, 2.53)], 'Glass'); B.quad([(.95, R + .006, 1.3), (-.95, R + .006, 1.3), (-.95, R + .006, 1.55), (.95, R + .006, 1.55)], 'Livery', [(.5, .375), (1, .375), (1, .5), (.5, .5)]); B.quad([(.3, R + .008, .9), (-.3, R + .008, .9), (-.3, R + .008, 1.07), (.3, R + .008, 1.07)], 'Livery', [(0, .25), (.25, .25), (.25, .375), (0, .375)])
for sd in (-1, 1): B.box(sd * 1.05 - .09, sd * 1.05 + .09, R, R + .03, .85, 1.2, 'TailLight'); B.box(sd * 1.05 - .09, sd * 1.05 + .09, R, R + .028, .72, .84, 'Amber')
objs.append(rounded('rb', 1.27, R - .1, R + .12, .42, .66, .05, M['Dark'], 2)); lx = .75
for sx in (0, .38): B.tube((lx + sx, R + .1, .9), (lx + sx, R + .1, 3.0), .02, 'Alu', 6); B.tube((lx + sx, R + .1, 3.0), (lx + sx, R - .25, 3.2), .02, 'Alu', 6)
for k in range(6): B.tube((lx, R + .1, 1.05 + k * .36), (lx + .38, R + .1, 1.05 + k * .36), .016, 'Alu', 6)
for sd in (-1, 1): B.tube((sd * .95, F + 1.6, 3.24), (sd * .95, R - .4, 3.24), .022, 'Alu', 6)      # luggage rail on the roof
for k in range(9): y = F + 1.6 + k * (R - .4 - F - 1.6) / 8; B.tube((-.95, y, 3.24), (.95, y, 3.24), .016, 'Alu', 5); [B.tube((sd * .95, y, 3.05), (sd * .95, y, 3.24), .016, 'Alu', 5) for sd in (-1, 1)]
B.box(-1.05, 1.05, F + 1, R - .6, .38, .55, 'Dark'); o = finish('st_bus', B, M, objs); export_glb(f'{OUT}/st_bus.glb', [o]); preview(o, f'{OUT}/st_bus.png')

# ---------------------------------------------------------------- the e-rickshaw: 2.75 x 1.0 x 1.78
sc = reset(); M = mats(); B = MeshB(); objs = []; F, R, hx = -1.37, 1.37, .5
objs.append(rounded('floor', hx, F + .55, R - .05, .34, .44, .03, M['PaintTeal'], 2)); objs.append(rounded('cowl', .42, F + .12, F + .42, .42, 1.12, .09, M['PaintTeal'], 4, lambda c: (setattr(c, 'x', c.x * (.72 if c.z > .8 else 1)), setattr(c, 'y', c.y + (.12 if c.z > .8 and c.y < F + .2 else 0)), c)[2])); objs.append(rounded('roof', hx + .06, F + .1, R + .02, 1.68, 1.78, .045, M['Roof'], 3)); objs.append(rounded('back', hx, R - .3, R - .02, .4, .98, .05, M['PaintTeal'], 3))
objs.append(rounded('s1', .45, R - .78, R - .3, .62, .76, .045, M['Seat'], 3)); objs.append(rounded('s1b', .45, R - .36, R - .24, .74, 1.2, .045, M['Seat'], 3)); objs.append(rounded('s2', .45, F + 1.0, F + 1.34, .6, .72, .04, M['Seat'], 3)); objs.append(rounded('s2b', .45, F + .98, F + 1.06, .72, 1.06, .035, M['Seat'], 3)); objs.append(rounded('sd', .26, F + .62, F + .94, .6, .72, .04, M['Dark'], 3)); B.box(-.44, .44, F + 1.0, F + 1.34, .44, .6, 'PaintTeal'); B.box(-.44, .44, R - .78, R - .3, .44, .62, 'PaintTeal')
for sd in (-1, 1):
    for y, zt in ((F + .34, 1.7), (F + 1.02, 1.7), (R - .1, 1.7)): B.tube((sd * (.36 if y < F + .5 else .47), y, .44 if y > F + .5 else .95), (sd * .5, y + (.1 if y < F + .5 else 0), zt), .017, 'Alu', 7)
    B.tube((sd * .5, F + 1.02, 1.02), (sd * .5, R - .1, 1.02), .014, 'Alu', 6); B.tube((sd * .5, F + 1.02, .74), (sd * .5, R - .7, .74), .014, 'Alu', 6); wheel(B, sd * .42, R - .42, .24, .1, sd, 'Alu'); B.box(sd * .42 - .09, sd * .42 + .09, R - .72, R - .12, .5, .535, 'Dark'); B.box(sd * .4 - .05, sd * .4 + .05, R - .02, R + .01, .56, .7, 'TailLight'); B.tube((sd * .3, F + .3, 1.08), (sd * .52, F + .22, 1.36), .009, 'Dark', 5); B.box(sd * .52 - .05, sd * .52 + .05, F + .2, F + .23, 1.32, 1.42, 'Dark'); B.tube((sd * .06, F + .1, .28), (sd * .09, F + .32, .8), .02, 'Alu', 7); B.tube((0, F + .42, 1.14), (sd * .34, F + .5, 1.16), .014, 'Dark', 6)
wheel(B, 0, F + .16, .23, .09, 1, 'Alu'); objs.append(rounded('mud', .075, F - .02, F + .36, .47, .53, .03, M['PaintTeal'], 3)); B.tube((0, F + .13, .84), (0, F + .17, .84), .085, 'HeadLight', 18); B.tube((0, F + .135, .84), (0, F + .2, .84), .1, 'Alu', 18)
B.quad([(-.35, F + .3, 1.12), (.35, F + .3, 1.12), (.45, F + .42, 1.67), (-.45, F + .42, 1.67)], 'Glass'); B.quad([(-.5, F + .095, 1.685), (.5, F + .095, 1.685), (.5, F + .095, 1.775), (-.5, F + .095, 1.775)], 'Livery', [(0, .125), (.5, .125), (.5, .25), (0, .25)]); B.quad([(.45, R - .015, .72), (-.45, R - .015, .72), (-.45, R - .015, .9), (.45, R - .015, .9)], 'Livery', [(.5, .125), (1, .125), (1, .25), (.5, .25)]); B.quad([(.17, R - .015, .58), (-.17, R - .015, .58), (-.17, R - .015, .67), (.17, R - .015, .67)], 'Livery', [(.25, .25), (.5, .25), (.5, .375), (.25, .375)])
o = finish('erickshaw', B, M, objs); export_glb(f'{OUT}/erickshaw.glb', [o]); preview(o, f'{OUT}/erickshaw.png', 1.05)
