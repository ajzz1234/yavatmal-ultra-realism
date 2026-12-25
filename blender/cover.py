"""Things to hide behind in the survival arena: Yavatmal's cotton bales, sandbags, police barricades, hume pipes, crates and oil drums.
  python cover.py <out dir> [preview.png]"""
from shapes import *
import random
OUT = sys.argv[1]; R = random.Random(7)

def bale(x, y, z, yaw=0, w=1.25, h=.62, d=.78):
    """pressed cotton in a jute wrapper: bulging sides, five steel hoops biting in, raw cotton showing at the ends"""
    n, m = 21, 24; c, s = math.cos(yaw), math.sin(yaw); rings = []; hoops = [2, 6, 10, 14, 18]; ph = R.random() * 9
    def P(u, a, grow=0):
        k = 1 - .035 * max(0, 1 - min(abs(u * (n - 1) - q) for q in hoops) / 1.2) + grow; ca, sa = math.cos(a), math.sin(a); e = .30; f = lambda v: math.copysign(abs(v) ** e, v)
        r = 1 + .02 * math.sin(a * 3 + u * 9 + ph) + .015 * math.sin(a * 7 - u * 21 + ph); X, Y, Z = (u - .5) * w, f(sa) * h / 2 * k * r, f(ca) * d / 2 * k * r; Y += .025 * math.sin(u * 3.14) * (1 if sa > 0 else 0)
        return (x + X * c + Z * s, y + h / 2 + Y, z - X * s + Z * c)
    for i in range(n): rings.append([P(i / (n - 1), j / m * math.tau) for j in range(m)])
    loft(rings, ('#b08d57', '#a8854f', '#b89a68')[R.randrange(3)], .95, 0, 0, .9)
    for q in hoops:
        u0 = q / (n - 1); loft([[P(u0 + o, j / m * math.tau, g) for j in range(m)] for o, g in ((-.007, .004), (-.007, .012), (.007, .012), (.007, .004))], '#6d6f70', .45, .8, 0, .5)
    for u0, o in ((0, -.02), (1, .02)):
        loft([[tuple(a + (b - a) * t for a, b in zip(P(.5, 0) and [x + (u0 - .5 + o * g) * w * c, y + h / 2, z - (u0 - .5 + o * g) * w * s], P(u0, j / m * math.tau))) for j in range(m)] for t, g in ((.90, 0), (.84, 1.3), (.6, 2.0), (.25, 2.3))], '#efeae0', .98, 0, 0, 1.2)

new('bales')
bale(-.64, 0, 0, .02); bale(.66, 0, .03, -.03); bale(.02, .62, .0, .04)
new('bale2')
bale(0, 0, 0, .03); bale(.05, .62, .02, -.05)

new('sandbags')
def bag(cx, cy, cz, yaw, L=.56, H=.19, D=.34):
    c, s = math.cos(yaw), math.sin(yaw); rings = []; ph = R.random() * 9
    for i in range(9):
        u = i / 8; e = max(.06, math.sin(math.pi * min(1, max(0, .06 + u * .88))) ** .45); row = []
        for j in range(12): a = j / 12 * math.tau; X, Y, Z = (u - .5) * L, math.sin(a) * H / 2 * e * (1 + .06 * math.sin(a * 2 + ph + u * 7)), math.cos(a) * D / 2 * (.55 + .45 * e); Y = max(Y, -H * .42); row.append((cx + X * c + Z * s, cy + H / 2 + Y, cz - X * s + Z * c))
        rings.append(row)
    loft(rings, ('#a99870', '#9f8e66', '#b3a27c', '#958661')[R.randrange(4)], .96, 0, 0, .9)
for row in range(6):
    for i in range(5 if row % 2 == 0 else 4):
        a = (i - (2 if row % 2 == 0 else 1.5)) * .21; bag(math.sin(a) * 2.6 + R.uniform(-.015, .015), row * .165, (1 - math.cos(a)) * -2.6 + R.uniform(-.015, .015), a + R.uniform(-.05, .05))
    if row < 5:
        for g in (-1, 1): a = g * .56; (row % 2 == 0 and bag(math.sin(a) * 2.6 * .98, row * .165, (1 - math.cos(a)) * -2.6 - .10, a + g * .5, .46))

new('barricade')      # the yellow steel barricade every Indian police station has a hundred of
for sx in (-1, 1):
    pipe([(sx * .98, .10, 0), (sx * .98, 1.28, 0)], .022, '#d8a810', .42, .3, 12)
    pipe([(sx * .98, .10, -.34), (sx * .98, .10, .34)], .022, '#d8a810', .42, .3, 12); pipe([(sx * .98, .12, -.30), (sx * .98, .62, 0)], .013, '#d8a810', .42, .3, 8); pipe([(sx * .98, .12, .30), (sx * .98, .62, 0)], .013, '#d8a810', .42, .3, 8)
    for g in (-1, 1): turned([(-.02, .05), (.02, .05)], '#17181a', .8, 0, (sx * .98, .05, g * .32), (1, 0, 0), 16)
for y in (1.28, 1.02, .62, .24): pipe([(-.98, y, 0), (.98, y, 0)], .018, '#d8a810', .42, .3, 12)
box(-.95, .95, .64, 1.0, -.006, .006, '#e0b012', .5, .1, .002)
for i in range(7): plate([(-.0075 - 0, .66), (.0075, .66), (.0075, .98), (-.0075, .98)], .10, '#17181a', .55, 0, x=-.84 + i * .28, bevel=0)
box(-.95, .95, .26, .60, -.005, .005, '#c9281e', .5, .1, .002); box(-.95, .95, .40, .46, -.0065, .0065, '#f3efe4', .5, 0, .001)
for x in [i * .16 - .80 for i in range(11)]: pipe([(x, 1.02, 0), (x, 1.28, 0)], .008, '#d8a810', .45, .3, 8)

new('pipe')      # a reinforced concrete culvert pipe, waiting for the drain works
turned([(-1.25, .60), (-1.25, .745), (-1.22, .765), (-.95, .765), (-.92, .72), (1.20, .72), (1.25, .70), (1.25, .60)], '#a7a39a', .93, 0, (0, .735, 0), (1, 0, 0), 40); turned([(-1.252, .598), (1.252, .598)], '#6b6862', .97, 0, (0, .735, 0), (1, 0, 0), 32)
for sx in (-.75, .75):
    for g in (-1, 1): block((sx, .07, g * .52), (.14, .07, .13), '#8a6a42', .9, 0, .1 * g, 0)

new('crates')
def crate(cx, y, cz, yaw, w=.98, h=.78):
    c, s = math.cos(yaw), math.sin(yaw); T = lambda a, b, d: (cx + a * c + d * s, y + b, cz - a * s + d * c); col = lambda: ('#a8804c', '#9c7440', '#b28b58', '#8f6a3a')[R.randrange(4)]; H = w / 2
    block(T(0, h / 2, 0), (H - .03, h / 2 - .02, H - .03), '#5b4224', .95, 0, yaw)
    for side in range(4):
        a = side * math.pi / 2; n = lambda u, d: (u * math.cos(a) + d * math.sin(a), d * math.cos(a) - u * math.sin(a))
        for i in range(5): u, d = n(0, H - .018); block(T(u, .08 + (h - .16) * i / 4, d), (H - .01, (h - .10) / 10 - .004, .012), col(), .88, 0, yaw + a, 0, .003)
        for e in (-1, 1): u, d = n(e * (H - .05), H + .004); block(T(u, h / 2, d), (.05, h / 2, .014), col(), .85, 0, yaw + a, 0, .004)
        for e in (.05, h - .05): u, d = n(0, H + .008); block(T(u, e, d), (H, .05, .012), col(), .85, 0, yaw + a, 0, .004)
        u, d = n(0, H + .02); block(T(u, h * .52, d), (.17, .07, .002), '#2c3524', .8, 0, yaw + a, 0, .001)
    for i in range(6): block(T((i - 2.5) * w / 6, h - .008, 0), (w / 12 - .004, .012, H), col(), .88, 0, yaw, 0, .003)
crate(-.52, 0, 0, .04); crate(.53, 0, .06, -.06); crate(-.05, .78, .02, .22, .86, .66)

new('drums')
def drum(x, z, col, y=0): turned([(0, .272), (.01, .287), (.03, .287), (.045, .28), (.28, .28), (.29, .290), (.31, .290), (.32, .28), (.56, .28), (.57, .290), (.59, .290), (.60, .28), (.835, .28), (.85, .287), (.87, .287), (.88, .272), (.865, .262), (.862, .02)], col, .5, .35, (x, y, z), (0, 1, 0), 32); turned([(0, .035), (.02, .035), (.022, .02)], '#26282b', .5, .5, (x + .16, y + .862, z), (0, 1, 0), 12)
drum(-.33, .05, '#1f4f7a'); drum(.29, .0, '#9a2c1c'); drum(-.02, .55, '#1f4f7a'); drum(.60, .52, '#5b6b2e')

save(f'{OUT}/cover')
if len(sys.argv) > 2:
    M = {}
    for i, (n, L) in enumerate(PARTS.items()):
        for o, col, rough, metal in L:
            if (col, rough, metal) not in M: x = M[(col, rough, metal)] = bpy.data.materials.new('m'); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*srgb(col), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
            o.data.materials.append(M[(col, rough, metal)]); o.matrix_world = __import__('mathutils').Matrix.Translation(((i % 4) * 3.3, (i // 4) * -3.4, 0)) @ o.matrix_world
    bpy.ops.mesh.primitive_plane_add(size=60); w = scene.world or bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .7, 1); s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3; s.data.angle = .02; s.rotation_euler = (.8, .2, .5); scene.collection.objects.link(s)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.lens = 40; c.location = (4.9, -13.5, 6.2); c.rotation_euler = (math.radians(66), 0, 0); scene.collection.objects.link(c); scene.camera = c; cycles(scene, 40, 1280, 720); scene.render.filepath = sys.argv[2]; bpy.ops.render.render(write_still=True)
