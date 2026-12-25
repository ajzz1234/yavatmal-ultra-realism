"""The army's battle tank, after the T-90S Bhishma: hull with running gear and turret with gun.   python tank.py <out dir> [preview.png]
The hull stands on the ground at the origin, front along z; the turret turns about its own origin, 1.78 m up (x 0, z -0.15 in the hull)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import *
OUT = sys.argv[1]
OL, OL2, DK, RUB, ST, GR = '#59603c', '#4e5535', '#23251f', '#17171a', '#3b3d3e', '#0d0e0d'      # OL is what the game paints with camouflage
new('hull')
plate([(-3.15, .52), (-3.28, .98), (-3.18, 1.27), (1.95, 1.27), (3.28, .88), (2.72, .42), (-2.7, .42)], 2.06, OL, .72, .1, 0, .012)
for s in (-1, 1):
    X = s * 1.40
    plate([(-3.34, 1.02), (3.18, 1.02), (3.20, 1.06), (2.05, 1.26), (-3.30, 1.26)], .82, OL, .72, .1, s * 1.37, .010)
    box(X - .34, X + .34, .62, 1.03, -3.38, -3.33, RUB, .95, 0, .004); plate([(3.18, 1.04), (3.36, .92), (3.40, .62), (3.375, .62), (3.33, .90), (3.16, 1.02)], .68, RUB, .95, 0, X, .003)
    # side skirts: rubber flaps with three steel plates at the front
    for k in range(9):
        z0 = -3.15 + k * .70; steel = k >= 6; box(s * 1.785 - .016 - .012 * steel, s * 1.785 + .016 + .012 * steel, .50 if steel else .56, 1.10, z0 + .012, z0 + .688, OL if steel else OL2, .75 if steel else .9, .1 if steel else 0, .006)
        for dz in (.12, .58): turned([(0, .018), (.012, .016)], ST, .5, .7, (s * 1.80, 1.05, z0 + dz), (s, 0, 0), 8)
    # running gear: idler, six road wheels, sprocket
    def wheel(z, y, r, teeth=0):
        for dx in (-.13, .13):
            if teeth: turned([(-.03, .10), (-.03, r - .03), (.03, r - .03), (.03, .10)], ST, .5, .7, (X + dx, y, z), (1, 0, 0), 24); [block((X + dx, y + math.sin(a) * r, z + math.cos(a) * r), (.022, .030, .028), ST, .45, .8, 0, -a, .004) for a in [q / 14 * math.tau for q in range(14)]]
            else: turned([(-.085, r - .06), (-.085, r - .012), (-.07, r), (.07, r), (.085, r - .012), (.085, r - .06)], RUB, .9, 0, (X + dx, y, z), (1, 0, 0), 28); sd = 1 if dx * s > 0 else -1; turned([(0, r - .055), (.05 * sd, r - .065), (.02 * sd, r - .11), (.045 * sd, .12), (.10 * sd, .10), (.115 * sd, .06)], OL2, .7, .3, (X + dx, y, z), (1, 0, 0), 24)
        if not teeth: [turned([(0, .016), (.014, .014)], ST, .4, .8, (X + s * .235, y + math.sin(a) * .085, z + math.cos(a) * .085), (s, 0, 0), 6) for a in [q / 6 * math.tau for q in range(6)]]
    for k in range(6): wheel(-2.05 + k * .83, .43, .355)
    wheel(2.88, .70, .27); wheel(-2.86, .70, .29, 1)
    # the track: links laid along the belt round all of them
    C = [(2.88, .70, .27), (-2.86, .70, .29), (-2.05, .43, .355), (2.10, .43, .355)]; pts = []; t = .035
    def tang(a, b):      # outer tangent between two wheels, belt running a -> b with the wheels on its left
        dz, dy = b[0] - a[0], b[1] - a[1]; d = math.hypot(dz, dy); base = math.atan2(dy, dz); off = math.acos((a[2] - b[2]) / d); n = base - off; return n
    ang = [tang(C[i], C[(i + 1) % 4]) for i in range(4)]
    for i in range(4):
        c, a0, a1 = C[i], ang[i - 1], ang[i]; n1 = a1
        while n1 < a0: n1 += math.tau
        m = max(1, int((n1 - a0) * c[2] / .05)); pts += [(c[0] + math.cos(a0 + (n1 - a0) * q / m) * (c[2] + t), c[1] + math.sin(a0 + (n1 - a0) * q / m) * (c[2] + t)) for q in range(m + 1)]
    pts.append(pts[0]); L = [0]
    for a, b in zip(pts, pts[1:]): L.append(L[-1] + math.dist(a, b))
    n = round(L[-1] / .150); i = 0
    for k in range(n):
        d = k * L[-1] / n
        while L[i + 1] < d: i += 1
        f = (d - L[i]) / max(1e-9, L[i + 1] - L[i]); a, b = pts[i], pts[i + 1]; z, y = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f; g = math.atan2(b[1] - a[1], b[0] - a[0]); nz, ny = math.sin(g), -math.cos(g)
        if (nz * (z) + ny * (y - .6)) < 0: nz, ny = -nz, -ny
        tl = math.atan2(b[1] - a[1], b[0] - a[0]); block((X, y, z), (.29, .021, .068), ST, .55, .7, 0, tl, 0); block((X, y + ny * .026, z + nz * .026), (.285, .012, .020), '#55524b', .5, .8, 0, tl, 0); block((X, y - ny * .045, z - nz * .045), (.03, .035, .035), ST, .55, .7, 0, tl, 0)
    # lamps with their guards, tow hooks, tail lamps
    turned([(0, .075), (.09, .085), (.10, .080)], DK, .5, .4, (s * .92, 1.24, 2.35), (0, .15, 1), 18); turned([(0, .072), (.004, .066)], '#fff3cf', .1, 0, (s * .92, 1.256, 2.452), (0, .15, 1), 18); pipe([(s * .80, 1.10, 2.50), (s * .80, 1.36, 2.46), (s * 1.04, 1.36, 2.46), (s * 1.04, 1.10, 2.50)], .012, OL2, .6, .3, 8)
    pipe([(s * .62, .70, 3.02), (s * .62, .60, 3.14), (s * .62, .72, 3.20), (s * .62, .80, 3.14)], .028, ST, .5, .7, 8); box(s * 1.45 - .09, s * 1.45 + .09, 1.12, 1.18, -3.36, -3.31, '#ff2a12', .3, 0, .004); pipe([(s * .55, .72, -3.22), (s * .55, .62, -3.34), (s * .55, .74, -3.40)], .028, ST, .5, .7, 8)
    # stowage bins and tools along the track guards
    for z0, z1 in ((-2.9, -1.9), (-1.8, -.95), (.55, 1.55)): box(s * 1.42 - .27, s * 1.42 + .27, 1.25, 1.47, z0, z1, OL, .72, .1, .012); [box(s * 1.66 - .01, s * 1.70 + .01, 1.33, 1.38, z0 + (z1 - z0) * f - .03, z0 + (z1 - z0) * f + .03, ST, .5, .7, .003) for f in (.25, .75)]
    turned([(-.50, .24), (-.49, .275), (-.30, .275), (-.28, .285), (-.26, .275), (.26, .275), (.28, .285), (.30, .275), (.49, .275), (.50, .24)], OL2, .65, .25, (s * .62, 1.30, -3.58), (1, 0, 0), 24)      # fuel drums
pipe([(-.95, .98, -3.52), (.95, .98, -3.52)], .11, '#5a4228', .9, 0, 12)      # the log they carry to get out of mud
# upper glacis: rows of reactive bricks, driver's hatch and periscope, splash board
sl = math.atan2(.39, 1.33)
for r in range(4):
    for k in range(6):
        if r == 3 and k in (2, 3): continue
        z = 3.02 - r * .305; y = .88 + (3.28 - z) * .293 + .035; block((-.775 + k * .31, y, z), (.146, .034, .142), OL, .72, .1, 0, -sl, .010)
turned([(0, .29), (.05, .285), (.065, .25)], OL2, .7, .2, (0, 1.27, 1.62), (0, 1, 0), 24); [block((dx, 1.345, 1.93), (.075, .035, .045), DK, .3, .3, 0, 0, .006) for dx in (-.17, 0, .17)]; block((0, 1.12, 2.45), (.98, .05, .012), OL2, .7, .2, 0, .5, .003)
# engine deck: louvres, covers and the exhaust
box(-.98, .98, 1.27, 1.31, -3.05, -1.55, OL, .74, .1, .008)
for sx in (-.50, .50): [block((sx, 1.325, -2.95 + k * .085), (.40, .012, .026), DK, .6, .4, 0, .5, .002) for k in range(9)]; box(sx - .42, sx + .42, 1.31, 1.325, -2.10, -1.65, OL2, .7, .15, .006); pipe([(sx - .2, 1.325, -1.9), (sx - .2, 1.36, -1.9), (sx + .2, 1.36, -1.9), (sx + .2, 1.325, -1.9)], .010, ST, .5, .6, 6)
box(1.80, 1.93, 1.02, 1.22, -1.72, -1.02, '#3a2c22', .85, .5, .012); [block((1.935, 1.12, -1.62 + k * .10), (.006, .075, .012), GR, .9, 0, 0, 0, 0) for k in range(6)]
pipe([(-1.05, 1.30, 1.45), (-1.12, 1.31, .2), (-1.08, 1.31, -1.3)], .020, '#5b5d5c', .4, .9, 8); pipe([(1.05, 1.30, 1.45), (1.10, 1.31, .2), (1.06, 1.31, -1.3)], .020, '#5b5d5c', .4, .9, 8)      # tow cables

new('turret')
plan = [(.42, 1.42), (1.22, .86), (1.50, .10), (1.42, -.82), (.98, -1.42), (-.98, -1.42), (-1.42, -.82), (-1.50, .10), (-1.22, .86), (-.42, 1.42)]; ring = lambda k, y, dz=0: [(x * k, y, z * k + dz) for x, z in plan]
loft([ring(.84, -.50), ring(.90, -.44), ring(1, -.16), ring(.985, -.06), ring(.80, .24, -.05), ring(.74, .275, -.05)], OL, .72, .1, .014, .5)
turned([(0, 1.12), (.06, 1.10)], DK, .7, .4, (0, -.545, 0), (0, 1, 0), 40)
# wedges of reactive armour on both cheeks
for s in (-1, 1):
    for (x0, z0), (x1, z1), n in (((.46, 1.43), (1.22, .89), 3), ((1.25, .84), (1.52, .12), 2)):
        yaw = math.atan2(s * (z0 - z1), (x1 - x0)) if s > 0 else -math.atan2((z0 - z1), (x1 - x0))
        nx, nz = (z0 - z1), (x1 - x0); q = math.hypot(nx, nz); nx, nz = nx / q, nz / q; w = q / n
        for k in range(n):
            f = (k + .5) / n; cx, cz = x0 + (x1 - x0) * f + nx * .10, z0 + (z1 - z0) * f + nz * .10; ya = math.atan2(s * nx, nz)
            block((s * cx, .055, cz - .02), (w / 2 - .012, .150, .060), OL, .72, .1, ya, .75, .012); block((s * (cx + nx * .02), -.215, cz + nz * .02), (w / 2 - .012, .130, .050), OL, .72, .1, ya, -.45, .012)
            for sx in (-1, 1): turned([(0, .014), (.012, .012)], ST, .5, .7, (s * cx + math.cos(ya) * sx * w * .32, .16, cz - math.sin(ya) * sx * w * .32 - .02), (0, 1, .5), 6)
    # smoke grenade tubes, stowage, dazzler lamps
    for k in range(6): a = .55 + k * .16; p = (s * (1.36 - .02 * k), .02 + .10 * (k % 2), .12 - k * .13); turned([(0, .046), (.20, .046), (.205, .040), (.18, .036)], OL2, .6, .3, p, (s * math.sin(a), .55, math.cos(a)), 14)
    box(s * 1.27 - .24, s * 1.27 + .20, -.20, .16, -1.28, -.70, OL, .74, .1, .014); box(s * .62 - .34, s * .62 + .34, -.22, .14, -1.86, -1.44, OL2, .74, .1, .014)
    box(s * .56 - .12, s * .56 + .12, -.14, .10, 1.44, 1.56, DK, .5, .3, .012); turned([(0, .095), (.006, .090)], '#7a1410', .12, .1, (s * .56, -.02, 1.561), (0, 0, 1), 20)
# roof: commander's cupola with the heavy machine gun, gunner's sight and hatch, wind mast, aerials
turned([(0, .42), (.05, .42), (.12, .36), (.16, .35), (.17, .30)], OL2, .7, .2, (-.45, .26, -.32), (0, 1, 0), 28); turned([(0, .27), (.035, .26), (.05, .20)], OL, .7, .15, (-.45, .425, -.36), (0, 1, 0), 24); [block((-.45 + math.sin(a) * .36, .385, -.32 + math.cos(a) * .36), (.055, .035, .030), GR, .15, .3, a, 0, .004) for a in (-.9, -.3, .3, .9)]
turned([(0, .30), (.045, .29), (.06, .24)], OL2, .7, .2, (.46, .265, -.30), (0, 1, 0), 28); pipe([(.36, .325, -.30), (.36, .36, -.30), (.56, .36, -.30), (.56, .325, -.30)], .010, ST, .5, .6, 6)
box(.40, .66, .24, .50, .18, .52, OL, .7, .15, .014); box(.44, .62, .32, .46, .515, .53, '#1b2c3a', .06, .5, .003); box(-.16, .10, .25, .37, .30, .62, OL2, .7, .15, .010)
G = (-.45, .62, -.02); pipe([(-.45, .43, -.10), G], .030, ST, .5, .6, 10); box(-.50, -.40, .58, .70, -.42, .22, DK, .45, .7, .008); turned([(0, .022), (.30, .020), (.32, .030), (.62, .018), (1.00, .017), (1.01, .032), (1.12, .032), (1.13, .014)], DK, .4, .85, (-.45, .645, .20), (0, 0, 1), 14); box(-.36, -.20, .56, .74, -.18, .10, OL2, .65, .2, .008); [pipe([(-.45 + sx, .64, -.42), (-.45 + sx, .62, -.56)], .014, RUB, .9, 0, 8) for sx in (-.05, .05)]
pipe([(.05, .27, -1.10), (.05, .80, -1.10)], .014, ST, .5, .6, 8); turned([(0, .03), (.10, .03)], DK, .5, .4, (.05, .80, -1.10), (0, 1, 0), 10); [(pipe([(s * .95, .22, -1.05), (s * .97, 1.05, -1.12), (s * 1.0, 2.05, -1.30)], .007, GR, .6, .2, 6), turned([(0, .03), (.12, .022)], RUB, .8, 0, (s * .95, .20, -1.05), (0, 1, 0), 10)) for s in (-1, 1)]
turned([(-.85, .07), (.85, .07)], OL2, .7, .2, (0, .22, -1.62), (1, 0, 0), 16); [box(x - .02, x + .02, .13, .30, -1.70, -1.54, ST, .6, .5, .003) for x in (-.6, 0, .6)]
for i, c in enumerate(('#ff8a1c', '#f4f2ea', '#0f7a22')): box(-1.512, -1.500, .055 - i * .045, .10 - i * .045, -.42, -.20, c, .6, 0, 0)
# the 125 mm gun: mantlet cover, thermal sleeve with its straps, fume extractor, muzzle reference
loft([[(x * k, .02 + y * k2, z) for x, y in ((-.30, -.20), (.30, -.20), (.36, 0), (.26, .20), (-.26, .20), (-.36, 0))] for k, k2, z in ((1, 1, 1.18), (.92, .95, 1.42), (.55, .72, 1.62), (.42, .60, 1.70))], DK, .92, 0, .02, .9)
turned([(0, .118), (.55, .114), (.56, .126), (.60, .126), (.61, .112), (1.25, .108), (1.26, .120), (1.30, .120), (1.31, .110), (1.42, .150), (1.50, .158), (2.05, .158), (2.13, .150), (2.24, .104), (2.95, .099), (2.96, .110), (3.00, .110), (3.01, .097), (3.70, .092), (3.71, .103), (3.75, .103), (3.76, .088), (4.18, .084), (4.20, .094), (4.32, .094), (4.33, .064)], OL2, .62, .35, (0, .02, 1.60), (0, 0, 1), 26)
turned([(0, .0625), (.004, .0625)], '#000000', 1, 0, (0, .02, 5.931), (0, 0, 1), 20); box(-.03, .03, .105, .135, 5.72, 5.84, ST, .5, .6, .004); turned([(0, .028), (.25, .028)], DK, .5, .6, (.24, .05, 1.55), (0, 0, 1), 12)
save(f'{OUT}/tank')
if len(sys.argv) > 2:
    M = {}
    for n, L in PARTS.items():
        for o, col, rough, metal in L:
            if (col, rough, metal) not in M: x = M[(col, rough, metal)] = bpy.data.materials.new('m'); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*srgb(col), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
            o.data.materials.append(M[(col, rough, metal)])
            if n == 'turret': o.location = (0, .15, 1.78)
    w = scene.world or bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .7, 1); s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 4; s.data.angle = .02; s.rotation_euler = (.6, .7, 0); scene.collection.objects.link(s)
    bpy.ops.mesh.primitive_plane_add(size=60); c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.lens = 40; c.location = (6.2, -8.2, 3.6); c.rotation_euler = (Vector((0, -.6, 1.1)) - c.location).to_track_quat('-Z', 'Y').to_euler(); scene.collection.objects.link(c); scene.camera = c; cycles(scene, 24, 1600, 900, True); scene.render.filepath = sys.argv[2]; bpy.ops.render.render(write_still=True)
