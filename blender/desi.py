"""The Indian vehicles: three-wheeled auto, battery rickshaw, shared tempo, painted lorry, tractor, trolley with cotton, small carrier. Read by cars.py after cars_models.py.
y runs from the front (0) to the rear (L), z up, x to the side; x > 0 is the vehicle's left. Everything is sheet metal over a frame, so it is built that way: skins, cut panels, tubes.
Who sits in them is not modelled here (but for the closed cab of the lorry and the carrier): 'seats' tells the game where people sit, what they hold and where their feet are."""
SHEET = 640      # the painted sheet (desi_art.mjs) begins here in the picture
ATLAS.paste(Image.open(f'{WORK}/desi.png').convert('RGB'), (0, SHEET)); MR.paste((0, 200, 0), (0, SHEET, 2048, SHEET + 1312))
def piece(n, x, y, w, h, rough=.6, metal=0): TILE[n] = ((x + 2) / AW, (y + SHEET + 2) / AH, (x + w - 2) / AW, (y + SHEET + h - 2) / AH); MR.paste((0, int(rough * 255), int(metal * 255)), (x, y + SHEET, x + w, y + SHEET + h))
for a in [('lorry_side', 0, 0, 1408, 288, .42), ('lorry_tail', 1408, 0, 640, 288, .42), ('crown', 0, 288, 768, 160, .38), ('visor', 0, 448, 768, 96, .7), ('door', 768, 288, 256, 256, .4), ('flap', 1024, 288, 256, 256, .85), ('trolley_side', 1280, 288, 768, 256, .5), ('trolley_tail', 0, 544, 512, 256, .5), ('tuk_back', 512, 544, 512, 256, .55), ('erick_back', 1024, 544, 512, 256, .4),
          ('board', 1536, 544, 512, 128, .5), ('stops', 1536, 672, 512, 128, .5), ('tarp', 0, 800, 512, 256, .82), ('cotton', 512, 800, 256, 256, .97), ('jute', 768, 800, 256, 256, .95), ('wood', 1024, 800, 512, 256, .8), ('canvas', 1536, 800, 512, 256, .72), ('crates', 0, 1056, 512, 256, .5), ('rexine', 512, 1056, 256, 256, .42), ('fringe', 768, 1056, 1024, 64, .7), ('erick_side', 768, 1120, 512, 128, .45), ('vidarbha', 1280, 1120, 512, 128, .45)]: piece(*a)
for a in [('hoodcloth', '#d99d17', .75), ('cloth', '#1b1c1e', .8), ('rust', '#5b3a26', .9), ('mud', '#6b5237', .95), ('blue', '#17408f', .45), ('rosso', '#b81d22', .42), ('orange', '#e08a1e', .42), ('green', '#0f7a4d', .45), ('white', '#e9e6dc', .4), ('grille', '#1a1c1f', .6), ('lemon', '#e8d62a', .5), ('chili', '#3f8a24', .4), ('zinc', '#8f959a', .42, .7), ('steelgrey', '#5a6067', .5, .4), ('shirt3', '#c9c3b2', .85), ('sofa', '#6a1f22', .45)]: swatch(*a)

# ------------------------------------------------------------------ tools: skins over a net of points, flat panels cut to a shape, pictures
from scipy.interpolate import make_interp_spline
def fine(P, nu, nv, ku=3, kv=3):
    """a smooth net (nv rows, nu columns) through a coarse one"""
    P = np.asarray(P, float)
    for ax_, n, k in ((0, nv, kv), (1, nu, ku)): m = P.shape[ax_]; t = np.linspace(0, 1, m); P = make_interp_spline(t, P, k=min(k, m - 1), axis=ax_)(np.linspace(0, 1, n))
    return P
def skin(G, P, tex, out=(0, 0, 1), uv=None, flip=False, **k):
    """a sheet over a net of points; out: a direction on its outer side, or 'c' to point away from the vehicle's middle"""
    du = np.gradient(P, axis=1) if P.shape[1] > 1 else 0; dv = np.gradient(P, axis=0); N = np.cross(du, dv); L = np.linalg.norm(N, axis=-1, keepdims=True); N = N / np.maximum(L, 1e-9); m = N.reshape(-1, 3)[np.argmax(L)]; ref = np.asarray(out, float) if not isinstance(out, str) else None
    s = np.sign((N * ref).sum()) if ref is not None else np.sign((N * (P - P.reshape(-1, 3).mean(0) * [0, 1, .6])).sum()); N = N * (s or 1); h, w = P.shape[:2]; um = None
    if tex in TILE: t = TILE[tex]; a, b = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); a, b = (a, b) if uv is None else uv(a, b); a = 1 - a if flip else a; U = np.stack([t[0] + (t[2] - t[0]) * a, t[1] + (t[3] - t[1]) * b], -1); um = U
    else: U = tex
    G.quads(P, N, U, uvm=um, **k)
def panel(G, tex, c, n, both=True, nu=2, nv=2):
    """a picture on a flat place: c = its corners upper left, upper right, lower right, lower left as somebody looking at it sees them. both: on the other side of the vehicle too, not mirrored"""
    c = np.array(c, float); t = TILE[tex]; n = np.array(n, float); c = c[[1, 0, 3, 2]] if abs(n[0]) > .9 else c; a, b = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); f = lambda c: c[0] * ((1 - a) * (1 - b))[..., None] + c[1] * (a * (1 - b))[..., None] + c[2] * (a * b)[..., None] + c[3] * ((1 - a) * b)[..., None]; U = np.stack([t[0] + (t[2] - t[0]) * a, t[1] + (t[3] - t[1]) * b], -1)
    G.quads(f(c), np.broadcast_to(n, (nv, nu, 3)), U, mirror=False)
    if both: m = np.array([-1, 1, 1]); G.quads(f((c * m)[[1, 0, 3, 2]]), np.broadcast_to(n * m, (nv, nu, 3)), U, mirror=False)
def cut(prof, x0, x1, r=.010, seg=2, axis='x'):
    """a panel cut to an outline [(y, z)…] (axis x: from x0 to x1) or [(x, z)…] (axis y) or [(x, y)…] (axis z)"""
    import bmesh
    put = {'x': lambda a, b, d: (d, a, b), 'y': lambda a, b, d: (a, d, b), 'z': lambda a, b, d: (a, b, d)}[axis]; me = bpy.data.meshes.new('c'); bm = bmesh.new(); A = [bm.verts.new(put(a, b, x0)) for a, b in prof]; C = [bm.verts.new(put(a, b, x1)) for a, b in prof]; n = len(prof); bm.faces.new(A); bm.faces.new(C[::-1])
    for i in range(n): bm.faces.new((A[i], C[i], C[(i + 1) % n], A[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if r: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .45], offset=r, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new('c', me); bpy.context.scene.collection.objects.link(o); md = o.modifiers.new('n', 'WEIGHTED_NORMAL'); md.keep_sharp = True; bpy.context.view_layer.update(); return o
def arch(y, z, r, z0, n=10, back=True):      # the points of a wheel arch between its two feet at height z0, from the rear to the front
    a0 = math.asin(max(-1, min(1, (z0 - z) / r))); A = np.linspace(a0, math.pi - a0, n); return [(y + math.cos(a) * r, z + math.sin(a) * r) for a in A]
def rod(G, *P, r=.011, m='black', s=6, **k): pipe(G, [np.array(p, float) for p in P], r, m, s, **k)
def bend(P, n=14): return smooth(P, n)
def tyre(G, q, y, x, r, w, wid, rim='zinc', b=0., rr=.56, twin=0, lug=0, dish=.02, seg=None, bolts=5):
    """a wheel standing on the road at (x, y). wid: 1 front, 2 rear, 3 the single one in the middle of the front. b: its radius when it is not the common one"""
    seg = seg or (34 if q else 14); k = dict(wheel=wid + b, mirror=wid != 3); prof = [(-w * .5, r * rr), (-w * .54, r * (rr + .1)), (-w * .53, r * .86), (-w * .42, r * .97), (-w * .2, r), (w * .2, r), (w * .42, r * .97), (w * .53, r * .86), (w * .54, r * (rr + .1)), (w * .5, r * rr)]
    for dx in ((0, -twin) if twin else (0,)): lathe(G, prof, seg, x + dx, y, r, 'tyre', **k)
    o = w * .44; lathe(G, [(o + .01, r * (rr + .03)), (o + .012, r * (rr - .02)), (o - .02, r * (rr - .07)), (o - .02 - dish, r * rr * .55), (o - dish * .3, r * rr * .42), (o + .012, r * rr * .3), (o + .014, .003)], seg, x, y, r, rim, **k)
    if wid == 3: lathe(G, [(-o - .01, r * (rr + .03)), (-o + .02, r * (rr - .07)), (-o + .02 + dish, r * rr * .55), (-o - .012, r * rr * .3), (-o - .014, .003)], seg, x, y, r, rim, **k)
    else: lathe(G, [(-w * .4, r * rr), (-w * .3, .01)], seg // 2, x, y, r, 'well', sm=False, **k)
    if q and bolts:
        for i in range(bolts): a = i / bolts * math.tau; lathe(G, [(o - dish * .3 + .012, .011 + r * .012), (o - dish * .3 + .022, .009 + r * .01), (o - dish * .3 + .023, .001)], 6, x, y + math.cos(a) * r * rr * .36, r + math.sin(a) * r * rr * .36, 'gun', **k)
        for i in range(8): a = (i + .5) / 8 * math.tau; lathe(G, [(o - .02 - dish * .6, r * .055), (o - .018 - dish * .6, .001)], 8, x, y + math.cos(a) * r * rr * .72, r + math.sin(a) * r * rr * .72, 'well', **k)
    if lug:      # the bars of a tractor's tyre
        for i in range(lug if q else lug // 2):
            for sd in (-1, 1):
                a = (i + (.5 if sd > 0 else 0)) / (lug if q else lug // 2) * math.tau; P = []
                for t in (0, 1): aa = a + t * .22; X = sd * w * (.06 + .44 * t); e = .022 / r; P.append([(x + X, y + math.cos(aa + d) * (r + h), r + math.sin(aa + d) * (r + h)) for d, h in ((-e, -.012), (-e * .7, .026), (e * .7, .026), (e, -.012))])
                P = np.array(P); c = np.array([math.cos(a + .11), math.sin(a + .11)]); N = np.broadcast_to(np.array([0, c[0], c[1]]), P.shape); G.quads(P, N, 'tyre', **k)
def nose(G, D, q, plan, rows, tex='paint', nu=18, nv=9):
    """a curved front: plan = half outlines [(x, y)…] from the middle to the side for each of the heights in rows [(z in the middle, z at the side, y shift)…]"""
    m = rows[-1][2]; P = np.array([[(x, y + dy + (m - dy) * (i / (len(plan) - 1)) ** 2, z0 + (z1 - z0) * (i / (len(plan) - 1)) ** 1.4) for i, (x, y) in enumerate(plan)] for z0, z1, dy in rows]); F = fine(P, nu if q else 9, nv if q else 4); skin(G, F, tex, (0, -1, .15)); return F
def lamp(G, c, r, q, tex='head_r', n=(0, -1, .05), ring='chrome'): disc(G, c, n, r, tex, 26 if q else 12, ring, r * .13)
def heap(G, x0, x1, y0, y1, z, h, tex, q, seed=1, lump=.05, n=(12, 18)):
    """a load: a rounded heap over a rectangle"""
    rnd = np.random.default_rng(seed); nu, nv = (n if q else (max(5, n[0] // 2), max(6, n[1] // 2))); a, b = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-1, 1, nv)); e = (1 - np.abs(a) ** 3.2).clip(0) ** .6 * (1 - np.abs(b) ** 4.5).clip(0) ** .6; Z = z + h * e + rnd.normal(size=a.shape) * lump * e; P = np.stack([(x0 + x1) / 2 + a * (x1 - x0) / 2, (y0 + y1) / 2 + b * (y1 - y0) / 2, Z], -1)
    skin(G, P, tex, (0, 0, 1), uv=lambda u, v: (u * .98 + .01, v * .98 + .01), mirror=False)
def bag(G, x, y, z, s=(.30, .20, .11), yaw=0., tex='jute', q=1):
    a, b = np.meshgrid(np.linspace(0, math.tau, 13 if q else 7), np.linspace(-1, 1, 7 if q else 4)); w = np.sqrt(np.clip(1 - np.abs(b) ** 5, 0, 1)); c, k = np.cos(a), np.sin(a); f = lambda v, p: np.sign(v) * np.abs(v) ** p; X, Y, Z = b * s[0], f(c, .7) * w * s[1], f(k, .8) * w * s[2]; cy, sy = math.cos(yaw), math.sin(yaw)
    P = np.stack([x + X * cy - Y * sy, y + X * sy + Y * cy, z + s[2] + Z], -1); N = P - np.array([x, y, z + s[2]]); t = TILE[tex]; U = np.stack([t[0] + (t[2] - t[0]) * (b * .5 + .5), t[1] + (t[3] - t[1]) * (np.abs(((a / math.tau * 2 + .5) % 2) - 1))], -1); G.quads(P, N / np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9), U, mirror=False)
def charm(G, x, y, z, q):      # lemon and chillies against the evil eye
    if not q: return
    rod(G, (x, y, z), (x, y, z - .10), r=.002, m='black', s=4, mirror=False); a, b = np.meshgrid(np.linspace(0, math.tau, 9), np.linspace(-math.pi / 2, math.pi / 2, 6)); N = np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], -1); G.quads(np.array([x, y, z - .05]) + N * .017, N, 'lemon', mirror=False)
    for k in range(5): t = k / 5 * math.tau; rod(G, (x, y, z - .07 - k * .008), (x + math.cos(t) * .03, y + math.sin(t) * .012, z - .10 - k * .008), r=.005, m='chili', s=5, mirror=False)
def mirror3(G, x, y, z, q, m='black'): rod(G, (x, y, z), (x + .09, y - .05, z + .05), (x + .13, y - .06, z + .14), r=.008, m=m); G.obj(soft(x + .085, x + .195, y - .075, y - .045, z + .12, z + .28, .013, 2), m); G.obj(soft(x + .095, x + .185, y - .046, y - .042, z + .13, z + .27, .004, 1), 'mirror')
def bars(G, x, y, z, w, q, col=(0, .10, -.14)):      # a handlebar with its column
    c = np.array([x, y, z]); rod(G, c + np.array(col) * 3.2, c, r=.024, m='black', s=8, mirror=False, wheel=5); rod(G, *bend([c + [-w, .06, .02], c + [-w * .55, .02, .02], c, c + [w * .55, .02, .02], c + [w, .06, .02]], 11 if q else 5), r=.013, m='zinc', s=7, mirror=False, wheel=5)
    for s in (-1, 1): rod(G, c + [s * w, .06, .02], c + [s * (w - .12), .043, .02], r=.019, m='black', s=8, mirror=False, wheel=5); rod(G, c + [s * (w - .10), .03, .02], c + [s * (w - .02), -.02, .015], r=.006, m='zinc', s=5, mirror=False, wheel=5)
    G.obj(soft(x - .10, x + .10, y - .05, y + .05, z + .02, z + .10, .02, 2), 'black', mirror=False, wheel=5)
def bench(G, x0, x1, y, z, q, back=1, tex='rexine', h=.46, d=.40, mir=False):
    """a seat with its back; back = +1: the back is at the rear (people look forward), -1: they look to the rear, 0: none"""
    P = soft(x0, x1, y - d / 2, y + d / 2, z - .10, z, .030, 2 if q else 1); G.obj(P, 'sofa', mirror=mir)
    if back: yb = y + back * d / 2; G.obj(soft(x0, x1, yb - .035, yb + .045, z - .02, z + h, .028, 2 if q else 1, lambda c: Vector((c.x, c.y + back * (c.z - z) * .16, c.z))), 'sofa', mirror=mir)
def seat(x, y, z, L, kind='sit', yaw=0, **k): return dict(x=round(x, 3), z=round(L / 2 - y, 3), h=round(z, 3), kind=kind, yaw=yaw, **{a: ([round(v, 3) for v in b] if isinstance(b, (list, tuple)) else b) for a, b in k.items()})
def hood(G, q, path, half, tex, drop, uv=None, nu=17, nv=26):
    """cloth over hoops: path [(y, z)…] down the middle, half widths, drop [(share of the width, how far it sinks)…]"""
    path = np.array(path, float); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.stack([t[:, 1], -t[:, 0]], 1); n = np.where(((n * [0, 1]).sum(1) < -.2)[:, None], -n, n); n = np.where((n[:, :1] < 0) & (np.arange(len(path))[:, None] > len(path) / 2), -n, n); w = np.broadcast_to(half, len(path)) if np.ndim(half) == 0 else np.array(half)
    P = np.array([[(s * w[i], path[i][0] - n[i][0] * d, path[i][1] - n[i][1] * d) for s, d in drop] for i in range(len(path))]); F = fine(P, nu if q else 7, nv if q else 9, 3, 3); skin(G, F, tex, 'c', uv=uv or (lambda a, b: (a * .98 + .01, b * .98 + .01))); return F

# ------------------------------------------------------------------ the auto: yellow hood over a steel tub
def v_tuk(G, D, q):
    L = D['L']; one = dict(mirror=False); s2 = 2 if q else 1
    nose(G, D, q, [(0, 0), (.20, .02), (.37, .11), (.49, .27), (.56, .50), (.605, .74)], [(.46, .30, .21), (.60, .50, .155), (.75, .70, .165), (.90, .88, .215), (.985, .985, .29)])
    nose(G, D, 0, [(0, 0), (.20, .02), (.37, .11), (.49, .27), (.56, .50), (.595, .74)], [(.47, .30, .23), (.70, .70, .19), (.985, .985, .30)], 'cloth')
    G.obj(soft(-.52, .52, .40, .60, .90, 1.0, .03, s2, lambda c: Vector((c.x, c.y + abs(c.x) ** 2 * .7, c.z))), 'black', **one); lamp(G, (0, .150, .735), .083, q); 
    for x, y in ((.30, .215),): disc(G, (x, y, .765), (.45, -1, 0), .030, 'amber', 14, 'chrome', .006); disc(G, (.52, .47, .80), (1, -.7, 0), .022, 'amber', 10, None)
    band(G, np.array([(math.sin(t) * .40, .17 + (1 - math.cos(t)) * .33, .635) for t in np.linspace(-.9, .9, 15)]), np.array([(math.sin(t), -math.cos(t), 0) for t in np.linspace(-.9, .9, 15)]), .022, 'chrome', .012, **one); flat(G, 0, .168, .545, .34, .085, 'plate_y')
    # front wheel under its guard, on a leading fork
    tyre(G, q, D['axles'][0], 0, D['r'], .10, 3, 'zinc'); A = np.linspace(-.35, math.pi * .93, 12 if q else 6); W = [(-.075, -.03), (-.055, 0), (0, .012), (.055, 0), (.075, -.03)]; skin(G, np.array([[(x, D['axles'][0] - math.cos(a) * (.245 + d), D['r'] + math.sin(a) * (.245 + d)) for x, d in W] for a in A]), 'paint', (0, 0, 1), mirror=False, wheel=5); rod(G, (.075, D['axles'][0], D['r']), (.07, .42, .46), (.05, .48, .62), r=.018, m='gun', wheel=5)
    bars(G, 0, .60, 1.035, .33, q)
    # windscreen in its frame, wiper, visor
    P = lambda x, t: np.array([x * (1 - .06 * t), .455 + .20 * (x / .5) ** 2 + .25 * t, .985 + .575 * t]); gx = np.linspace(0, .50, 9 if q else 4); pane_ = np.array([[P(x, t) for x in gx] for t in np.linspace(0, 1, 5 if q else 2)]); skin(G, pane_, 'gloss', (0, -1, .4), to='glass'); rod(G, *[P(x, 0) for x in np.linspace(-.5, .5, 11)], r=.012, m='cloth', mirror=False); rod(G, *[P(x, 1) for x in np.linspace(-.5, .5, 9)], r=.014, m='cloth', mirror=False); rod(G, P(.5, 0), P(.5, .5), P(.5, 1), r=.017, m='cloth')
    if q: rod(G, P(.02, .02) + [0, -.012, 0], P(.10, .32) + [0, -.012, 0], P(.16, .62) + [0, -.012, 0], r=.0045, m='black', mirror=False)
    band(G, np.array([P(x, .90) for x in np.linspace(-.46, .46, 9)]), np.broadcast_to(np.array([0, -.9, .4]), (9, 3)), .10, 'green', .006, mirror=False)
    # floor, sills, engine tub with its arches, back with louvres
    G.obj(soft(-.585, .585, .62, 1.50, .265, .305, .008, 1), 'floor', **one); G.obj(cut([(.62, .30), (.68, .245), (1.42, .245), (1.44, .335), (.66, .345)], .575, .612, .008, s2), 'black'); ya, r = D['axles'][1], D['r']
    G.obj(cut([(1.40, .275), (1.40, .80), (1.44, .855), (2.52, .855), (2.585, .80), (2.60, .42), (2.57, .30)] + arch(ya, r, .245, .30, 11 if q else 6), .585, .625, .012, s2), 'paint'); G.obj(cut([(1.44, .30), (1.44, .84), (2.55, .84), (2.55, .30)], .33, .36, 0, 1), 'well'); G.obj(soft(-.60, .60, 1.40, 1.44, .28, .62, .010, 1), 'paint', **one)
    if q: band(G, np.array([(.626, y, .70) for y in np.linspace(1.44, 2.55, 12)]), np.broadcast_to(np.array([1., 0, 0]), (12, 3)), .016, 'chrome', .002); band(G, np.array([(.626, y, .50) for y in np.linspace(1.44, 1.98, 7)]), np.broadcast_to(np.array([1., 0, 0]), (7, 3)), .007, 'gap', .002)
    G.obj(soft(-.60, .60, 2.555, 2.60, .33, .87, .018, s2), 'paint', **one)
    for k in range(6 if q else 3): z = .60 + k * (.036 if q else .072); G.obj(soft(-.36, .36, 2.596, 2.612, z, z + .017, .005, 1), 'grille', **one)
    flat(G, 0, 2.605, .505, .42, .10, 'plate_y', True); G.obj(soft(.46, .58, 2.594, 2.625, .60, .80, .012, s2), 'red'); G.obj(soft(.47, .57, 2.62, 2.630, .61, .665, .004, 1), 'amber'); rod(G, *bend([(-.63, 2.55, .36), (-.60, 2.66, .36), (0, 2.68, .36), (.60, 2.66, .36), (.63, 2.55, .36)], 17 if q else 7), r=.019, m='black', mirror=False, s=8)
    tyre(G, q, ya, D['track'], r, .10, 2, 'zinc'); G.obj(soft(.46, .62, ya + .235, ya + .245, .10, .33, .003, 1), 'cloth')
    # seats: the driver's in the middle over the partition, a bench for three behind
    G.obj(soft(-.24, .24, 1.12, 1.40, .30, .57, .012, 1), 'black', **one); bench(G, -.25, .25, 1.25, .66, q, 1, h=.24, d=.30); G.obj(soft(-.55, .55, 1.84, 2.28, .30, .55, .012, 1), 'black', **one); bench(G, -.565, .565, 2.02, .64, q, 1, h=.52, d=.46)
    rod(G, *bend([(-.57, 1.47, .60), (-.57, 1.47, 1.0), (-.50, 1.47, 1.04), (.50, 1.47, 1.04), (.57, 1.47, 1.0), (.57, 1.47, .60)], 24 if q else 8), r=.014, m='chrome', mirror=False, s=8)
    # the hood
    F = hood(G, q, [(.68, 1.565), (.74, 1.605), (1.0, 1.665), (1.5, 1.695), (2.05, 1.690), (2.38, 1.645), (2.53, 1.50), (2.585, 1.24), (2.600, .87)], [.485, .53, .57, .60, .60, .60, .60, .60, .60], 'canvas', [(0, 0), (.45, .006), (.75, .028), (.92, .075), (1.0, .155)])
    skin(G, fine(np.array([[(.603, 2.02, .86), (.603, 2.30, .86), (.602, 2.592, .87)], [(.603, 1.97, 1.18), (.603, 2.28, 1.18), (.600, 2.50, 1.24)], [(.597, 1.93, 1.53), (.597, 2.18, 1.535), (.594, 2.36, 1.50)]]), 7 if q else 3, 6 if q else 3, 2, 2), 'canvas', (1, 0, 0), uv=lambda a, b: (a * .3 + .02, b)); skin(G, np.array([[(.592, 2.02, .87), (.592, 2.58, .87)], [(.588, 1.94, 1.52), (.588, 2.36, 1.49)]]), 'cloth', (-1, 0, 0))
    G.quads(np.array([[(-.24, 2.602, 1.17), (.24, 2.602, 1.17)], [(-.24, 2.566, 1.40), (.24, 2.566, 1.40)]]), np.broadcast_to(np.array([0, 1., .15]), (2, 2, 3)), 'gloss', **one); rod(G, (-.25, 2.603, 1.16), (.25, 2.603, 1.16), (.25, 2.566, 1.41), (-.25, 2.566, 1.41), (-.25, 2.603, 1.16), r=.009, m='cloth', mirror=False, s=5); panel(G, 'tuk_back', [(.33, 2.603, 1.14), (-.33, 2.603, 1.14), (-.33, 2.612, .90), (.33, 2.612, .90)][:4], (0, 1, .05), False)
    band(G, np.array([(x, .665 + .0, 1.545 - .10 * (x / .5) ** 4) for x in np.linspace(-.49, .49, 13)]), np.broadcast_to(np.array([0, -1., 0]), (13, 3)), .05, 'cloth', .006, mirror=False)
    for y, x in ((1.43, .585), (1.96, .592)): rod(G, (.60, y, .84), (x, y, 1.53), r=.013, m='cloth', s=7)
    rod(G, (.545, .74, .985), (.50, .705, 1.555), r=.014, m='cloth', s=7); 
    for z in ((.98, 1.14) if q else (1.05,)): rod(G, (-.60, 1.44, z), (-.60, 1.95, z), r=.011, m='chrome', s=6, mirror=False)      # the side towards the traffic is barred
    mirror3(G, .52, .70, 1.10, q); charm(G, .0, .14, .50, q); G.obj(soft(.27, .39, .64, .74, .985, 1.09, .012, 2), 'white', mirror=False); G.obj(soft(.285, .375, .738, .744, 1.01, 1.07, .003, 1), 'red', mirror=False)
    D['seats'] = [seat(0, 1.24, .76, L, 'bars', hands=(.33, 1.06, .57 + .02), feet=(.17, .33, .36))] + [seat(x, 2.02, .74, L, feet=(.10, .33, .42)) for x in (.36, -.36, .0)]

# ------------------------------------------------------------------ the battery rickshaw: a flat roof on tubes, two benches face to face
def v_erick(G, D, q):
    L = D['L']; one = dict(mirror=False); s2 = 2 if q else 1; ya, r = D['axles'][1], D['r']
    nose(G, D, q, [(0, 0), (.17, .015), (.30, .07), (.39, .19), (.44, .36), (.47, .52)], [(.44, .30, .25), (.58, .48, .17), (.76, .70, .16), (.92, .90, .21), (1.0, 1.0, .27)]); nose(G, D, 0, [(0, 0), (.17, .015), (.30, .07), (.39, .19), (.44, .36), (.46, .52)], [(.45, .30, .27), (.7, .7, .19), (1.0, 1.0, .28)], 'cloth')
    G.obj(soft(-.43, .43, .37, .50, .94, 1.01, .02, s2), 'black', **one); lamp(G, (0, .145, .765), .078, q); disc(G, (.26, .20, .79), (.4, -1, 0), .034, 'amber', 14, 'chrome', .006); flat(G, 0, .152, .56, .32, .08, 'plate_y'); band(G, np.array([(math.sin(t) * .36, .155 + (1 - math.cos(t)) * .28, .655) for t in np.linspace(-.8, .8, 11)]), np.array([(math.sin(t), -math.cos(t), 0) for t in np.linspace(-.8, .8, 11)]), .05, 'green', .010, **one)
    tyre(G, q, D['axles'][0], 0, r, .085, 3, 'alloy', rr=.6); A = np.linspace(-.3, math.pi * .9, 10 if q else 5); skin(G, np.array([[(x, D['axles'][0] - math.cos(a) * (.255 + d), r + math.sin(a) * (.255 + d)) for x, d in ((-.065, -.03), (-.045, 0), (0, .01), (.045, 0), (.065, -.03))] for a in A]), 'paint', (0, 0, 1), mirror=False, wheel=5); rod(G, (.062, D['axles'][0], r), (.06, .37, .60), r=.017, m='chrome', wheel=5, s=8); bars(G, 0, .56, 1.05, .30, q)
    P = lambda x, t: np.array([x, .36 + .11 * (x / .44) ** 2 + .15 * t, 1.0 + .70 * t]); skin(G, np.array([[P(x, t) for x in np.linspace(0, .43, 7 if q else 3)] for t in np.linspace(0, 1, 3 if q else 2)]), 'gloss', (0, -1, .2), to='glass'); rod(G, P(.44, 0), P(.44, 1), r=.013, m='chrome', s=7); rod(G, *[P(x, 0) for x in np.linspace(-.44, .44, 7)], r=.009, m='black', mirror=False)
    # floor and tub
    G.obj(soft(-.47, .47, .55, 2.66, .27, .31, .008, 1), 'zinc', **one); G.obj(cut([(.52, .30), (.60, .235), (1.55, .235), (1.55, .33), (.54, .34)], .455, .49, .008, s2), 'paint')
    G.obj(cut([(1.66, .30), (1.66, .60), (1.72, .64), (2.60, .64), (2.66, .60), (2.68, .42), (2.65, .30)] + arch(ya, r, .245, .30, 10 if q else 5), .455, .495, .012, s2), 'paint'); G.obj(soft(-.475, .475, 2.62, 2.665, .33, .92, .014, s2), 'paint', **one); panel(G, 'erick_back', [(.40, 2.668, .90), (-.40, 2.668, .90), (-.40, 2.668, .62), (.40, 2.668, .62)], (0, 1, 0), False); panel(G, 'erick_side', [(.4965, 2.58, .625), (.4965, 1.74, .625), (.4965, 1.74, .475), (.4965, 2.58, .475)][::1], (1, 0, 0))
    flat(G, 0, 2.67, .50, .36, .085, 'plate_y', True); G.obj(soft(.36, .46, 2.66, 2.685, .45, .58, .010, s2), 'red'); rod(G, (-.48, 2.71, .33), (.48, 2.71, .33), r=.018, m='black', mirror=False); tyre(G, q, ya, D['track'], r, .085, 2, 'alloy', rr=.6); G.obj(soft(.36, .49, ya + .24, ya + .25, .10, .32, .003, 1), 'cloth')
    # benches: the driver's on the battery box, one looking back, one looking forward
    G.obj(soft(-.42, .42, 1.00, 1.46, .30, .56, .010, 1), 'paint', **one); bench(G, -.42, .42, 1.09, .65, q, 1, h=.36, d=.27); bench(G, -.42, .42, 1.36, .65, q, 0, d=.27); G.obj(soft(-.42, .42, 2.14, 2.56, .30, .56, .010, 1), 'black', **one); bench(G, -.42, .42, 2.36, .65, q, 1, h=.50, d=.42)
    # roof: a fibre lid with a painted fringe, on tubes
    F = fine(np.array([[(x, y, 1.745 + .035 * (1 - (x / .56) ** 2) - (.02 if y in (.44, 2.74) else 0)) for x in (0, .3, .5, .56)] for y in (.44, .8, 1.6, 2.4, 2.74)]), 9 if q else 4, 12 if q else 4); skin(G, F, 'paint', (0, 0, 1)); G.obj(soft(-.555, .555, .45, 2.73, 1.715, 1.742, .006, 1), 'white', **one)
    n = 9 if q else 3; f = TILE['fringe']
    for a, c, nn, m in (((.565, .44), (.565, 2.74), (1, 0, 0), True), ((-.565, .432), (.565, .432), (0, -1, 0), False), ((.565, 2.748), (-.565, 2.748), (0, 1, 0), False)):
        a, c = np.array(a), np.array(c); t = np.linspace(0, 1, n)[:, None]; e = a + (c - a) * t; R = np.stack([np.concatenate([e, np.full((n, 1), z)], 1) for z in (1.752, 1.665)]); U = np.stack([np.stack([f[0] + (f[2] - f[0]) * t[:, 0] * (.95 if m else .5), np.full(n, v)], 1) for v in (f[1], f[3] - .004)]); G.quads(R, np.broadcast_to(np.array(nn, float), R.shape), U, mirror=m, uvm=U)
    for y in (.52 + .0, 1.50, 2.62): rod(G, (.465, y if y > .6 else .60, .32 if y < 2 else .64), (.50, y, 1.72), r=.0125, m='chrome', s=8)
    rod(G, (-.47, 1.50, .82), (-.47, 2.60, .82), r=.011, m='chrome', mirror=False); rod(G, (-.475, 1.50, 1.05), (-.475, 2.60, 1.05), r=.011, m='chrome', mirror=False); rod(G, (.465, 1.62, .33), (.465, 1.62, .80), (.465, 1.50, .82), r=.011, m='chrome')
    if q:
        for y in (.75, 2.45): rod(G, *bend([(-.46, y, 1.77), (-.46, y, 1.84), (.46, y, 1.84), (.46, y, 1.77)], 14), r=.009, m='zinc', mirror=False)
        for x in (-.46, 0, .46): rod(G, (x, .75, 1.84), (x, 2.45, 1.84), r=.009, m='zinc', mirror=False)
    mirror3(G, .44, .52, 1.12, q); charm(G, .0, .135, .52, q)
    D['seats'] = [seat(0, 1.10, .75, L, 'bars', hands=(.30, 1.075, .48), feet=(.17, .34, .40))] + [seat(x, 2.34, .75, L, feet=(.10, .34, .42)) for x in (.21, -.21)] + [seat(x, 1.38, .75, L, yaw=math.pi, feet=(.10, .34, .42)) for x in (-.21, .21)]

# ------------------------------------------------------------------ the shared tempo: a bigger three-wheeler, two long benches along the sides
def v_tempo(G, D, q):
    L = D['L']; one = dict(mirror=False); s2 = 2 if q else 1; ya, r = D['axles'][1], D['r']
    nose(G, D, q, [(0, 0), (.27, .02), (.48, .12), (.62, .30), (.70, .52), (.74, .80)], [(.52, .36, .20), (.68, .56, .13), (.86, .78, .13), (1.0, .98, .17), (1.09, 1.09, .24)]); nose(G, D, 0, [(0, 0), (.27, .02), (.48, .12), (.62, .30), (.70, .52), (.73, .80)], [(.53, .36, .22), (.8, .75, .15), (1.09, 1.09, .25)], 'cloth')
    G.obj(soft(-.62, .62, .42, .62, 1.0, 1.10, .03, s2, lambda c: Vector((c.x, c.y + c.x ** 2 * .45, c.z))), 'black', **one); lamp(G, (.33, .150, .86), .085, q, n=(.30, -1, .05)); disc(G, (.52, .33, .86), (.8, -1, 0), .032, 'amber', 14, 'chrome', .006); flat(G, 0, .118, .62, .40, .10, 'plate_y'); panel(G, 'stops', [(-.20, .128, .97), (.20, .128, .97), (.20, .118, .86), (-.20, .118, .86)][::1], (0, -1, .1), False)
    band(G, np.array([(math.sin(t) * .56, .135 + (1 - math.cos(t)) * .42, .745) for t in np.linspace(-.95, .95, 15)]), np.array([(math.sin(t), -math.cos(t), 0) for t in np.linspace(-.95, .95, 15)]), .03, 'chrome', .012, **one)
    tyre(G, q, D['axles'][0], 0, r, .125, 3, 'zinc'); A = np.linspace(-.35, math.pi * .93, 12 if q else 6); skin(G, np.array([[(x, D['axles'][0] - math.cos(a) * (.285 + d), r + math.sin(a) * (.285 + d)) for x, d in ((-.095, -.035), (-.07, 0), (0, .012), (.07, 0), (.095, -.035))] for a in A]), 'paint', (0, 0, 1), mirror=False, wheel=5); rod(G, (.09, D['axles'][0], r), (.08, .46, .60), r=.022, m='gun', wheel=5); bars(G, 0, .66, 1.12, .36, q)
    P = lambda x, t: np.array([x * (1 - .04 * t), .40 + .24 * (x / .62) ** 2 + .24 * t, 1.09 + .56 * t]); skin(G, np.array([[P(x, t) for x in np.linspace(0, .62, 9 if q else 4)] for t in np.linspace(0, 1, 4 if q else 2)]), 'gloss', (0, -1, .4), to='glass'); rod(G, *[P(x, 0) for x in np.linspace(-.62, .62, 11)], r=.013, m='cloth', mirror=False); rod(G, *[P(x, 1) for x in np.linspace(-.62, .62, 9)], r=.015, m='cloth', mirror=False); rod(G, P(.62, 0), P(.62, 1), r=.019, m='cloth')
    G.obj(soft(-.70, .70, .66, 3.44, .34, .385, .01, 1), 'floor', **one); G.obj(cut([(.70, .37), (.76, .30), (1.36, .30), (1.38, .41), (.72, .42)], .69, .735, .008, s2), 'black')
    G.obj(cut([(1.36, .34), (1.36, .92), (1.41, .97), (3.40, .97), (3.45, .92), (3.47, .50), (3.43, .37)] + arch(ya, r, .285, .37, 11 if q else 6), .70, .745, .014, s2), 'paint'); G.obj(cut([(1.40, .38), (1.40, .95), (3.42, .95), (3.42, .38)], .672, .70, 0, 1), 'cloth'); G.obj(soft(-.70, .70, 1.34, 1.385, .36, 1.05, .010, 1), 'paint', **one); panel(G, 'board', [(.7465, 2.62, .90), (.7465, 1.52, .90), (.7465, 1.52, .66), (.7465, 2.62, .66)], (1, 0, 0))
    G.obj(cut([(.32, .37), (.72, .37), (.72, .95), (.32, .95)], 3.41, 3.455, .012, s2, 'y'), 'paint'); G.obj(soft(.56, .68, 3.45, 3.48, .62, .80, .010, s2), 'red'); G.obj(soft(.56, .68, 3.452, 3.476, .56, .61, .006, 1), 'amber'); flat(G, .52, 3.462, .46, .30, .075, 'plate_y', True); G.obj(soft(-.34, .34, 3.44, 3.66, .29, .325, .008, 1), 'zinc', **one); rod(G, (.74, 3.50, .40), (.34, 3.50, .40), (.34, 3.66, .31), r=.017, m='black')
    if q: band(G, np.array([(.746, y, .985 - .0) for y in np.linspace(1.42, 3.40, 12)]), np.broadcast_to(np.array([1., 0, 0]), (12, 3)), .02, 'chrome', .002)
    tyre(G, q, ya, D['track'], r, .125, 2, 'zinc'); G.obj(soft(.52, .72, ya + .28, ya + .29, .12, .38, .003, 1), 'cloth')
    bench(G, -.55, .55, 1.12, .74, q, 1, h=.26, d=.34); G.obj(soft(-.52, .52, .98, 1.28, .38, .65, .012, 1), 'black', **one)
    G.obj(soft(.33, .67, 1.46, 3.36, .38, .62, .010, 1), 'black'); G.obj(soft(.30, .68, 1.44, 3.38, .62, .71, .028, s2), 'sofa'); G.obj(soft(.655, .70, 1.44, 3.38, .74, 1.22, .02, s2), 'sofa')
    # hood on hoops, open at the sides, a rack on top
    F = hood(G, q, [(.70, 1.655), (.80, 1.715), (1.2, 1.80), (2.0, 1.83), (2.9, 1.82), (3.34, 1.77), (3.48, 1.66), (3.50, 1.58)], [.60, .66, .71, .735, .735, .73, .73, .73], 'canvas', [(0, 0), (.45, .008), (.75, .035), (.92, .095), (1.0, .20)])
    panel(G, 'stops', [(.36, 3.515, 1.70), (-.36, 3.515, 1.70), (-.36, 3.515, 1.56), (.36, 3.515, 1.56)], (0, 1, 0), False)
    for y in (1.37, 2.05, 2.75, 3.42): rod(G, (.71, y, .95), (.715, y, 1.62), r=.013, m='cloth', s=7)
    rod(G, (.70, .82, 1.08), (.655, .80, 1.62), r=.015, m='cloth'); rod(G, (.71, 1.37, 1.22), (.71, 3.42, 1.22), r=.011, m='zinc')
    if q:
        for x in (-.52, 0, .52): rod(G, (x, 1.1, 1.93 - abs(x) * .06), (x, 3.2, 1.93 - abs(x) * .06), r=.010, m='gun', mirror=False)
        for y in (1.15, 2.1, 3.15): rod(G, *bend([(-.56, y, 1.80), (-.54, y, 1.90), (0, y, 1.93), (.54, y, 1.90), (.56, y, 1.80)], 13), r=.010, m='gun', mirror=False)
    bag(G, .18, 1.75, 1.76, (.32, .20, .10), .3, 'jute', q); bag(G, -.25, 2.45, 1.755, (.34, .22, .11), -.2, 'jute', q)
    mirror3(G, .66, .72, 1.20, q); charm(G, 0, .10, .60, q)
    D['seats'] = [seat(-.14, 1.12, .84, L, 'bars', hands=(.34, 1.145, .47), feet=(.17, .41, .40), aim=.14)] + [seat(s * .50, y, .81, L, yaw=-s * math.pi / 2, feet=(.10, .41, .36)) for y, s in ((1.74, 1), (2.30, -1), (2.86, 1), (1.76, -1), (2.32, 1), (2.90, -1))]

# ------------------------------------------------------------------ a closed cab: lower box, pillars, roof, panes
def cab(G, D, q, w, y0, y1, z0, zb, zt, tex='paint', rake=.10, corner=.16, two=True, inner='cloth'):
    one = dict(mirror=False); s2 = 2 if q else 1; plan = lambda s, k=0.: [(0, y0 + k), (w * .45, y0 + k + .008), (w - corner, y0 + k + .035), (w - corner * .30, y0 + k + .035 + corner * .33), (w - .004, y0 + k + .035 + corner), (w, (y0 + y1) / 2), (w, y1)]
    rows = [(z0, .02), (z0 + (zb - z0) * .3, 0), (z0 + (zb - z0) * .7, .0), (zb, .03)]; P = np.array([[(x, y, z) for x, y in plan(0, k)] for z, k in rows]); skin(G, fine(P, 26 if q else 11, 8 if q else 3), tex, 'c'); G.obj(soft(-w + .02, w - .02, y0 + .06, y1, z0 + .02, z0 + .06, .008, 1), 'floor', **one); G.obj(soft(-w + .012, w - .012, y1 - .03, y1, z0, zt, .012, 1), tex, **one)
    skin(G, np.array([[(w - .035, y0 + .2, z0 + .05), (w - .035, y1 - .03, z0 + .05)], [(w - .035, y0 + .2, zb), (w - .035, y1 - .03, zb)]]), inner, (-1, 0, 0))
    f = lambda x, t: np.array([x * (1 - .03 * t), y0 + .035 + rake * t + corner * max(0, (abs(x) - (w - corner)) / corner) ** 1.7, zb + (zt - zb) * t]); X = np.linspace(0, w - .055, 9 if q else 4); skin(G, np.array([[f(x, t) for x in X] for t in (0, .5, 1)]), 'gloss', (0, -1, .1), to='glass')
    yp = y0 + .035 + corner + .02; skin(G, np.array([[(w - .012, yp + .05, zb), (w - .012, y1 - .10, zb)], [(w - .02, yp + rake + .04, zt - .02), (w - .02, y1 - .10, zt - .02)]]), 'gloss', (1, 0, 0), to='glass')
    rod(G, f(w - .045, 0) + [.02, .02, 0], f(w - .045, .5) + [.02, .02, 0], f(w - .045, 1) + [.02, .02, 0], r=.036, m=tex, s=8); G.obj(cut([(y1 - .13, zb - .01), (y1 - .01, zb - .01), (y1 - .01, zt), (y1 - .13, zt)], w - .04, w, .008, 1), tex); rod(G, (w - .02, yp + .04, zb), (w - .02, y1 - .10, zb), r=.012, m='gasket')
    if two: rod(G, f(0, 0) + [0, -.004, 0], f(0, 1) + [0, -.004, 0], r=.014, m='gasket', mirror=False)
    rod(G, *[f(x, 0) + [0, -.004, 0] for x in np.linspace(-w + .06, w - .06, 13 if q else 7)], r=.013, m='gasket', mirror=False)
    rows = [(zt - .03, 0), (zt + .06, .0), (zt + .13, .05), (zt + .155, .22)]; P = np.array([[(x * (1 - k * .55), y * (1 - k * .4) + (y0 + y1) / 2 * k * .4 + rake * .85, z) if y < y1 - .01 else (x * (1 - k * .55), y1, z) for x, y in plan(0, .0)] for z, k in rows]); R = fine(P, 22 if q else 10, 7 if q else 4); skin(G, R, tex, 'c'); top_ = R[-1]; G.quads(np.stack([top_, top_ * [0, 1, 1] + [0, 0, .012]]), np.broadcast_to(np.array([0, 0, 1.]), (2, len(top_), 3)), tex); G.obj(soft(-w + .03, w - .03, y0 + rake + .08, y1 - .02, zt - .03, zt - .01, .004, 1), 'beige', **one)
    # doors: a gap, a handle
    if q:
        for y in (yp + .02, y1 - .06): band(G, np.array([(w + .0005, y, z) for z in np.linspace(z0 + .06, zb, 6)]), np.broadcast_to(np.array([1., 0, 0]), (6, 3)), .009, 'gap', .002)
        G.obj(soft(w, w + .022, y1 - .22, y1 - .10, zb - .10, zb - .075, .008, 1), 'chrome')
    # inside: dash, wheel, two seats and who sits in them
    d = np.array([-w * .46, y0 + .50, zb + .05]); G.obj(soft(-w + .04, w - .04, y0 + .08, y0 + .34, zb - .22, zb + .02, .03, s2), 'dash', **one); G.obj(soft(-w + .05, w - .05, y1 - .52, y1 - .10, z0 + .10, zb - .42 + .05, .03, s2), 'sofa', **one); G.obj(soft(-w + .05, w - .05, y1 - .14, y1 - .04, zb - .40, zb + .10, .03, s2), 'sofa', **one)
    ax = np.array([0, .62, .78]); u = np.array([1., 0, 0]); v = np.cross(ax, u); R = .20; pipe(G, [d + (u * math.cos(a) + v * math.sin(a)) * R for a in np.linspace(0, math.tau, 23 if q else 11)], .014, 'black', 6 if q else 4, **one); pipe(G, [d - u * R, d + u * R], .010, 'black', 5, **one); pipe(G, [d, d - ax * .35], .022, 'dash', 6, **one)
    man(G, d[0], y1 - .30, zb - .40, d, u, v, dict(shirt='shirt3'), q)
    h = np.array([w * .45, y1 - .62, zb - .30]); man(G, w * .45, y1 - .30, zb - .40, h, u, np.array([0, 0, 1.]), dict(shirt='shirt'), q); return f

# ------------------------------------------------------------------ the lorry
def v_lorry(G, D, q):
    L = D['L']; one = dict(mirror=False); s2 = 2 if q else 1; r = D['r']; f, b = D['axles']; W = 1.18
    G.obj(soft(.36, .46, .30, L - .10, .62, .82, .01, 1), 'steelgrey'); [G.obj(soft(-.40, .40, y, y + .10, .64, .80, .008, 1), 'steelgrey', **one) for y in ((1.9, 3.6, 5.2, 7.4) if q else (3.6,))]
    cab(G, D, q, W, .12, 1.86, .92, 1.62, 2.34, 'paint', .10, .17)
    # face: grille with bars, lamps in chrome, painted bumper, crown board, fringe over the panes, horns
    G.obj(soft(-.52, .52, .095, .14, 1.02, 1.40, .015, s2), 'grille', **one); [G.obj(soft(-.50, .50, .080, .100, z, z + .022, .006, 1), 'chrome', **one) for z in np.linspace(1.05, 1.35, 7 if q else 3)]; disc(G, (0, .076, 1.47), (0, -1, 0), .075, 'rosso', 20, 'chrome', .01, mirror=False)
    lamp(G, (.80, .135, 1.17), .115, q); disc(G, (.80, .135, 1.36), (0, -1, 0), .045, 'amber', 14, 'chrome', .008); G.obj(soft(-1.20, 1.20, -.04, .09, .56, .80, .03, s2), 'orange', **one); G.obj(soft(-1.205, 1.205, -.046, .02, .645, .715, .006, 1), 'rosso', **one); flat(G, 0, -.05, .68, .50, .11, 'plate_y'); [rod(G, (x, -.02, .56), (x, .02, .36), r=.016, m='chrome') for x in (.9,)]
    c = [(-1.12, .20, 2.92), (1.12, .20, 2.92), (1.12, .16, 2.47), (-1.12, .16, 2.47)]; panel(G, 'crown', c, (0, -1, .1), False); G.obj(cut([(-1.15, 2.45), (1.15, 2.45), (1.15, 2.80), (.95, 2.95), (.5, 2.93), (0, 3.02), (-.5, 2.93), (-.95, 2.95), (-1.15, 2.80)], .205, .235, .006, 1, 'y'), 'rosso', **one)
    t = TILE['visor']; n = 7; X = np.linspace(-1.08, 1.08, n); R = np.stack([np.stack([X, .10 + 0 * X, np.full(n, z)], 1) for z in (2.42, 2.26)]); U = np.stack([np.stack([t[0] + (t[2] - t[0]) * np.linspace(0, 1, n), np.full(n, v)], 1) for v in (t[1], t[3])]); G.quads(R, np.broadcast_to(np.array([0, -1., .1]), R.shape), U, **one); G.obj(soft(-1.10, 1.10, .09, .30, 2.41, 2.44, .008, 1), 'rosso', **one)
    panel(G, 'door', [(W + .006, 1.52, 1.52), (W + .006, .72, 1.52), (W + .006, .72, .98), (W + .006, 1.52, .98)][::1], (1, 0, 0)); rod(G, (W, .42, 1.60), (W + .16, .30, 1.70), (W + .17, .30, 2.20), (W + .02, .42, 2.28), r=.012, m='chrome'); G.obj(soft(W + .09, W + .27, .27, .31, 1.74, 2.12, .02, s2), 'black'); G.obj(soft(W + .10, W + .26, .310, .314, 1.76, 2.10, .008, 1), 'mirror')
    if q: [G.obj(soft(W + .10 + .0, W + .13, .28, .30, 1.60 - k * .05, 1.64 - k * .05, .008, 1), c) for k, c in enumerate(('rosso', 'lemon', 'green', 'rosso'))]; charm(G, .3, -.05, .60, q)
    A = np.linspace(-.1, math.pi + .1, 16 if q else 8); skin(G, np.array([[(x, f - math.cos(a) * (r + .10), r + math.sin(a) * (r + .085)) for a in A] for x in (W + .03, W - .30)]), 'cloth', (0, 0, 1)); G.obj(soft(W - .30, W + .02, 1.55, 1.95, .52, .60, .01, 1), 'steelgrey')
    # load floor and sides of painted boards between posts, tailboard
    y0, y1, zf, zs = 2.02, L - .06, 1.06, 2.10; G.obj(soft(-W - .02, W + .02, y0, y1, zf - .12, zf, .012, 1), 'wood_', **one); X = W + .01; G.obj(soft(X - .05, X, y0, y1, zf, zs, .006, 1), 'wood_'); panel(G, 'lorry_side', [(X + .003, y1 - .04, zs - .03), (X + .003, y0 + .04, zs - .03), (X + .003, y0 + .04, zf + .02), (X + .003, y1 - .04, zf + .02)], (1, 0, 0)); skin(G, np.array([[(X - .055, y0, zf), (X - .055, y1, zf)], [(X - .055, y0, zs), (X - .055, y1, zs)]]), 'wood', (-1, 0, 0))
    for k, y in enumerate(np.linspace(y0 + .02, y1 - .04, 8 if q else 5)): G.obj(soft(X, X + .045, y - .035, y + .035, zf - .20, zs + .34, .010, 1), 'orange')
    for z in ((zs + .10, zs + .28) if q else (zs + .2,)): rod(G, (X + .02, y0, z), (X + .02, y1, z), r=.018, m='rosso', s=6); rod(G, (-X, y1 - .03, z), (X, y1 - .03, z), r=.018, m='rosso', s=6, mirror=False)
    G.obj(soft(-X, X, y0 - .04, y0, zf, zs + .40, .008, 1), 'wood_', **one); G.obj(soft(-X, X, y1 - .05, y1, zf - .04, zs, .008, 1), 'rosso', **one); panel(G, 'lorry_tail', [(1.12, y1 + .004, zs - .03), (-1.12, y1 + .004, zs - .03), (-1.12, y1 + .004, zf), (1.12, y1 + .004, zf)], (0, 1, 0), False); G.obj(soft(-1.18, 1.18, y1 - .02, y1 + .06, .60, .74, .012, s2), 'orange', **one); G.obj(soft(.86, 1.10, y1 + .0, y1 + .055, .80, .92, .012, s2), 'red'); G.obj(soft(.62, .84, y1 + .0, y1 + .05, .80, .92, .012, 1), 'amber'); flat(G, 0, y1 + .05, .85, .50, .11, 'plate_y', True); [rod(G, (x, y1 - .1, zf - .05), (x, y1 + .03, .72), r=.02, m='orange') for x in (1.0,)]
    # the load under a tarpaulin, with ropes
    nu, nv = (13, 22) if q else (6, 8); a, c = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); rn = np.random.default_rng(4); ed = (1 - np.abs(a) ** 3.4) ** .5; en = np.clip(np.minimum(c, 1 - c) * 9, 0, 1) ** .5; Z = zs + .06 + (.62 + .06 * np.sin(c * 17)) * ed * (.35 + .65 * en) + rn.normal(size=a.shape) * .014; P = np.stack([a * (W + .06 * (1 - ed)), y0 + .02 + c * (y1 - y0 - .06), Z], -1); P[0, :, 2] = P[-1, :, 2] = zs - .02; skin(G, P, 'tarp', (0, 0, 1), uv=lambda u, v: (v * .98 + .01, u * .98 + .01), mirror=False)
    if q:
        for k in (3, 7, 11, 15, 19): Rr = P[k] + [0, 0, .014]; pipe(G, Rr, .011, 'shirt2', 5, mirror=False)
    # tank, spare, steps, flaps, exhaust, wheels
    rod(G, (.80, 2.55, .72), (.80, 3.30, .72), r=.24, m='zinc', s=16 if q else 8); G.obj(soft(.55, 1.12, 3.55, 4.35, .52, .90, .02, 1), 'rosso'); panel(G, 'flap', [(1.14, b + r + .16, .78), (.62, b + r + .16, .78), (.62, b + r + .16, .24), (1.14, b + r + .16, .24)], (0, 1, 0)); tyre(G, q, f, D['track'], r, .26, 1, 'rosso', rr=.58, dish=-.05, bolts=8); tyre(G, q, b, D['track'], r, .25, 2, 'rosso', rr=.58, twin=.29, dish=.09, bolts=8)
    rod(G, (-D['track'], b, r), (D['track'], b, r), r=.07, m='steelgrey', mirror=False); lathe(G, [(-.17, .02), (-.13, .16), (0, .2), (.13, .16), (.17, .02)], 14 if q else 8, 0, b, r, 'steelgrey', mirror=False); [G.obj(soft(.52, .60, y - .62, y + .62, r + .06, r + .13, .02, 1), 'gun') for y in (f, b)]
    D['seats'] = []
SW['wood_'] = ((1024 + 200) / AW, (SHEET + 800 + 22) / AH)

# ------------------------------------------------------------------ tractor and trolley
def v_tractor(G, D, q):
    L = D['L']; one = dict(mirror=False); s2 = 2 if q else 1; f, b = D['axles']; r, R = D['r'], D['r'] * 2
    # bonnet, grille, engine, gearbox
    P = np.array([[(x * w, y, z0 + (z1 - z0) * h) for x, h in ((0, 1), (.62, .985), (.93, .88), (1.0, .60), (1.0, .0))] for y, w, z0, z1 in ((.26, .23, .74, 1.14), (.34, .255, .73, 1.20), (.9, .27, .72, 1.27), (1.55, .28, .72, 1.31))]); skin(G, fine(P, 15 if q else 7, 10 if q else 4, 2, 3), 'paint', 'c'); G.obj(soft(-.225, .225, .235, .29, .60, 1.13, .02, s2), 'grille', **one); [G.obj(soft(-.20, .20, .222, .24, z, z + .015, .004, 1), 'zinc', **one) for z in np.linspace(.66, .98, 9 if q else 3)]; lamp(G, (.115, .232, 1.055), .062, q)
    G.obj(soft(.262, .275, .55, 1.40, 1.02, 1.09, .004, 1), 'white'); G.obj(soft(-.17, .17, .36, 1.60, .50, .80, .03, s2), 'steelgrey', **one); G.obj(soft(-.21, .21, .40, .52, .42, .62, .02, 1), 'gun', **one); G.obj(soft(-.20, .20, 1.55, 2.62, .44, .86, .05, s2), 'steelgrey', **one)
    if q: [rod(G, (.17, y, .62), (.225, y, .66), (.225, y + .02, .74), r=.022, m='rust') for y in (.75, .92, 1.09, 1.26)]; rod(G, (.23, .70, .73), (.23, 1.3, .73), r=.028, m='rust', mirror=False); lathe(G, [(-.03, .11), (.03, .11)], 16, .20, .42, .70, 'gun', mirror=False)
    rod(G, (.13, .70, 1.24), (.13, .70, 1.50), r=.036, m='black', mirror=False, s=10); rod(G, (.13, .70, 1.50), (.13, .70, 1.80), (.13, .74, 1.87), r=.022, m='rust', mirror=False, s=8); rod(G, (-.12, .55, 1.22), (-.12, .55, 1.40), r=.045, m='black', mirror=False, s=10)
    # front axle, wheels, mudguards with the seat somebody rides on
    rod(G, (-D['track'] + .06, f, r), (0, f, r + .12), (D['track'] - .06, f, r), r=.045, m='steelgrey', mirror=False, s=8); tyre(G, q, f, D['track'], r, .17, 1, 'white', rr=.52, dish=.04); tyre(G, q, b, .74, R, .36, 2, 'white', b=R / 1.25, rr=.60, lug=18, dish=.13, bolts=8); rod(G, (-.70, b, R), (.70, b, R), r=.085, m='steelgrey', mirror=False, s=12)
    A = np.linspace(.55, 2.75, 14 if q else 7); skin(G, np.array([[(x, b - math.cos(a) * (R + .09), R + math.sin(a) * (R + .09)) for a in A] for x in (.95, .93, .58, .54)]), 'paint', (0, 0, 1)); fan = np.array([[(.54, b - math.cos(a) * (R + .09) * k + 0, R + math.sin(a) * (R + .09) * k) for a in A] for k in (1, .45)]); skin(G, fan, 'paint', (-1, 0, 0)); G.obj(soft(.62, .90, b - .20, b + .22, R * 2 + .075, R * 2 + .125, .02, s2), 'sofa'); rod(G, *bend([(.60, b - .22, R * 2 + .06), (.60, b - .22, R * 2 + .26), (.60, b + .22, R * 2 + .26), (.60, b + .22, R * 2 + .06)], 13 if q else 5), r=.012, m='black')
    # platform, seat, steering wheel, levers, dash
    G.obj(soft(.18, .56, 1.42, 1.98, .60, .63, .008, 1), 'zinc'); G.obj(soft(-.24, .24, 1.50, 1.62, .90, 1.32, .03, s2), 'paint', **one); c = np.array([0, 1.80, 1.40]); ax = np.array([0, .50, .866]); u = np.array([1., 0, 0]); v = np.cross(ax, u); pipe(G, [c + (u * math.cos(a) + v * math.sin(a)) * .20 for a in np.linspace(0, math.tau, 23 if q else 11)], .013, 'black', 6 if q else 4, **one); [pipe(G, [c, c + (u * math.cos(a) + v * math.sin(a)) * .20], .009, 'black', 5, **one) for a in (.5, 2.6, 4.7)]; pipe(G, [c, c - ax * .30], .022, 'black', 7, **one)
    G.obj(soft(-.22, .22, 2.16, 2.50, .92, 1.00, .03, s2), 'sofa', **one); G.obj(soft(-.21, .21, 2.46, 2.55, .98, 1.26, .03, s2), 'sofa', **one); rod(G, (0, 2.34, .86), (0, 2.34, .93), r=.05, m='gun', mirror=False); [rod(G, (x, 1.95, .72), (x + .03, 2.02, 1.06), r=.009, m='gun', mirror=False) for x in (.16, -.19)]
    # hitch, lift arms, plate, lamps, fringe of tassels over the lamps
    rod(G, (.22, 2.62, .52), (.24, 3.02, .42), r=.03, m='gun'); rod(G, (0, 2.55, .44), (0, 3.10, .40), r=.036, m='gun', mirror=False); G.obj(soft(.70, .82, b + .52, b + .55, 1.12, 1.20, .008, 1), 'red'); flat(G, 0, 2.63, .75, .30, .075, 'plate_y', True); panel(G, 'vidarbha', [(-.22, .215, 1.30), (.22, .215, 1.30), (.22, .215, 1.19), (-.22, .215, 1.19)], (0, -1, 0), False); charm(G, 0, .21, .60, q)
    D['seats'] = [seat(0, 2.31, 1.09, L, 'wheel', hands=(.18, 1.44, .51), feet=(.30, .66, .60)), seat(.76, b, R * 2 + .215, L, yaw=-.25, feet=(.10, .98, .40), hold=1), seat(-.76, b, R * 2 + .215, L, yaw=.25, feet=(.10, .98, .40), hold=1)]
def v_trolley(G, D, q):
    L = D['L']; one = dict(mirror=False); s2 = 2 if q else 1; r = D['r']; a = D['axles'][1]; W = .98; y0, y1, zf, zs = .75, L - .04, .98, 1.46
    rod(G, (0, .02, .42), (0, .30, .46), r=.034, m='gun', mirror=False); rod(G, (0, .24, .45), (.42, .95, .84), r=.038, m='rosso'); G.obj(soft(.38, .48, y0, y1, .84, .96, .010, 1), 'rosso'); [G.obj(soft(-W, W, y, y + .06, .90, .97, .006, 1), 'rosso', **one) for y in np.linspace(y0, y1 - .06, 5 if q else 2)]
    G.obj(soft(-W, W, y0, y1, zf - .02, zf + .01, .006, 1), 'zinc', **one); G.obj(soft(W - .03, W, y0, y1, zf, zs, .008, 1), 'blue'); panel(G, 'trolley_side', [(W + .003, y1 - .03, zs - .02), (W + .003, y0 + .03, zs - .02), (W + .003, y0 + .03, zf + .01), (W + .003, y1 - .03, zf + .01)], (1, 0, 0)); [G.obj(soft(-W, W, y, y + .03, zf, zs, .008, 1), 'blue', **one) for y in (y0, y1 - .03)]; panel(G, 'trolley_tail', [(.92, y1 + .003, zs - .02), (-.92, y1 + .003, zs - .02), (-.92, y1 + .003, zf + .01), (.92, y1 + .003, zf + .01)], (0, 1, 0), False)
    for y in np.linspace(y0 + .04, y1 - .04, 4 if q else 3): G.obj(soft(W, W + .035, y - .03, y + .03, zf - .10, zs + .02, .006, 1), 'rosso')
    rod(G, (W - .01, y0, zs + .015), (W - .01, y1, zs + .015), r=.02, m='orange'); [rod(G, (-W, y, zs + .015), (W, y, zs + .015), r=.02, m='orange', mirror=False) for y in (y0 + .01, y1 - .01)]
    tyre(G, q, a, D['track'], r, .24, 2, 'rosso', rr=.55, dish=.06, bolts=6); rod(G, (-D['track'], a, r), (D['track'], a, r), r=.05, m='gun', mirror=False); G.obj(soft(.52, .60, a - .5, a + .5, r + .08, r + .16, .02, 1), 'gun'); G.obj(soft(.62, .80, y1, y1 + .02, .78, .86, .006, 1), 'red'); flat(G, 0, y1 + .01, .86, .34, .08, 'plate_y', True)
    heap(G, -W + .03, W - .03, y0 + .03, y1 - .03, zs - .06, .62, 'cotton', q, 5, .045, (15, 24)); D['seats'] = [seat(x, y, zs + h, L, 'floor', yaw=w) for x, y, h, w in ((.30, y0 + .9, .27, .5), (-.36, y0 + 1.3, .26, -.7), (.05, y0 + 2.2, .31, 2.6))]

# ------------------------------------------------------------------ the small carrier with vegetables and the men who load it
def v_mini(G, D, q):
    L = D['L']; one = dict(mirror=False); s2 = 2 if q else 1; r = D['r']; f, b = D['axles']; W = .74
    F = cab(G, D, q, W, .10, 1.42, .46, 1.10, 1.70, 'paint', .24, .15, False); G.obj(soft(-.50, .50, .075, .13, .80, .93, .012, s2), 'grille', **one); [G.obj(soft(-.48, .48, .068, .085, z, z + .012, .004, 1), 'chrome', **one) for z in ((.825, .86, .895) if q else (.86,))]; G.obj(soft(-W, W, .02, .14, .40, .60, .035, s2), 'plastic', **one); flat(G, 0, .015, .50, .42, .10, 'plate_y')
    t = TILE['head_a']; X0, X1 = .46, .69; P = np.array([[(x, .092 + (x - X0) ** 2 * 1.3 - .004, z) for x in np.linspace(X0, X1, 6)] for z in (.95, .76)]); U = np.stack([np.stack([np.linspace(t[0], t[2], 6), np.full(6, v)], 1) for v in (t[1], t[3])]); G.quads(P, np.broadcast_to(np.array([.3, -1, 0]) / 1.05, P.shape), U, uvm=U); rod(G, *[p + [0, .002, 0] for p in (P[0, 0], P[0, -1], P[1, -1], P[1, 0], P[0, 0])], r=.007, m='gasket', s=5)
    mirror3(G, W - .02, .48, 1.08, q); [G.obj(cut(arch(y, r, .345, .42, 12 if q else 6) + [(y - .39, .42), (y - .37, .60), (y - .22, .72), (y + .22, .72), (y + .37, .60), (y + .39, .42)], W - .20, W + .012, .008, 1), 'plastic') for y in (f,)]
    # bed: ribbed sides, tail, cage over the cab, load
    y0, y1, zf, zs = 1.50, L - .05, .70, 1.06; G.obj(soft(.28, .36, 1.2, L - .1, .46, .58, .01, 1), 'gun'); G.obj(soft(-W - .02, W + .02, y0, y1, zf - .06, zf, .01, 1), 'paint', **one); G.obj(soft(W - .02, W + .02, y0, y1, zf, zs, .010, 1), 'paint'); [G.obj(soft(W + .018, W + .034, y - .10, y + .10, zf + .05, zs - .05, .010, 1), 'paint') for y in (np.linspace(y0 + .2, y1 - .2, 6) if q else (y0 + 1,))]; [G.obj(soft(-W, W, y, y + .035, zf, zs, .010, 1), 'paint', **one) for y in (y0, y1 - .035)]; panel(G, 'vidarbha', [(.52, y1 + .003, 1.02), (-.52, y1 + .003, 1.02), (-.52, y1 + .003, .76), (.52, y1 + .003, .76)], (0, 1, 0), False)
    rod(G, *bend([(-W + .04, y0 + .03, zs), (-W + .04, y0 + .03, 1.80), (-W + .12, y0 + .03, 1.86), (W - .12, y0 + .03, 1.86), (W - .04, y0 + .03, 1.80), (W - .04, y0 + .03, zs)], 26 if q else 8), r=.018, m='rosso', mirror=False, s=7); [rod(G, (-W + .04, y0 + .03, z), (W - .04, y0 + .03, z), r=.012, m='rosso', mirror=False) for z in (1.30, 1.58)]
    G.obj(soft(.60, .72, y1 - .01, y1 + .02, .46, .60, .008, 1), 'red'); G.obj(soft(-W, W, y1 - .01, y1 + .03, .40, .48, .010, 1), 'plastic', **one); flat(G, 0, y1 + .025, .555, .40, .09, 'plate_y', True); tyre(G, q, f, D['track'], r, .16, 1, 'zinc', rr=.58, dish=.03); tyre(G, q, b, D['track'], r, .16, 2, 'zinc', rr=.58, dish=.03); G.obj(soft(.50, .72, b + .34, b + .35, .14, .50, .003, 1), 'cloth'); rod(G, (-.6, b, r), (.6, b, r), r=.05, m='gun', mirror=False)
    c = TILE['crates']; w, h = (c[2] - c[0]) / 4, (c[3] - c[1]) / 2; k = 0
    for j, y in enumerate((1.80, 2.18)):
        for i, x in enumerate((-.46, 0, .46)):
            for lv in range(2 if (i + j) % 2 else 1): z = zf + .01 + lv * .27; G.obj(soft(x - .215, x + .215, y - .165, y + .165, z, z + .24, .008, 1), ('blue', 'rosso', 'green')[(i + j + lv) % 3], **one); u0, v0 = c[0] + w * (k % 4), c[1] + h * (k // 4 % 2); G.quads(np.array([[(x - .20, y - .15, z + .245), (x + .20, y - .15, z + .245)], [(x - .20, y + .15, z + .245), (x + .20, y + .15, z + .245)]]), np.broadcast_to(np.array([0, 0, 1.]), (2, 2, 3)), np.array([[(u0 + .001, v0 + .001), (u0 + w - .001, v0 + .001)], [(u0 + .001, v0 + h - .001), (u0 + w - .001, v0 + h - .001)]]), **one); k += 1
    bag(G, .42, 2.62, zf, (.30, .20, .12), .2, 'jute', q); bag(G, .40, 2.64, zf + .22, (.29, .20, .11), -.15, 'jute', q); D['seats'] = [seat(-.42, 2.72, zf + .10, L, 'floor', yaw=.9), seat(.38, 3.20, zf + .10, L, 'floor', yaw=-2.2)]

DESI = {'tuk': dict(L=2.66, axles=[.32, 2.26], r=.205, track=.535, width=1.30, height=1.72, build=v_tuk), 'erick': dict(L=2.78, axles=[.33, 2.36], r=.215, track=.41, width=1.14, height=1.86, build=v_erick), 'tempo': dict(L=3.68, axles=[.36, 2.92], r=.245, track=.62, width=1.52, height=1.97, build=v_tempo), 'lorry': dict(L=8.10, axles=[1.02, 6.05], r=.49, track=1.00, width=2.46, height=3.02, build=v_lorry),
        'tractor': dict(L=3.14, axles=[.46, 2.26], r=.34, track=.62, width=1.90, height=1.90, build=v_tractor), 'trolley': dict(L=4.20, axles=[.40, 2.70], r=.40, track=.86, width=2.04, height=2.05, build=v_trolley), 'mini': dict(L=3.72, axles=[.72, 2.86], r=.275, track=.62, width=1.52, height=1.88, build=v_mini)}
def desi(D, q):
    reset(); G = Parts(); D['build'](G, D, q)
    if not G.L['glass']: G.quads(np.array([[(-.01, 1.2, .7), (.01, 1.2, .7)], [(-.01, 1.2, .71), (.01, 1.2, .71)]]), np.broadcast_to(np.array([0, -1., 0]), (2, 2, 3)), 'gloss', to='glass', mirror=False)      # (a vehicle without panes: the game expects a second mesh)
    return finish(G, D, q)
