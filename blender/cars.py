"""The town's cars, built from nothing: a hatchback, a saloon, an SUV and the old round taxi.   python cars.py <work dir> <aaa/assets> [names] [preview]
A body is a net of rings round the car (bumper, waist, bonnet, glass, roof) smoothed by a B-spline, so that the paint reflects without a ripple; panel gaps, lamps, handles and
trims are laid on that same surface. Lamps and grilles are modelled, rendered once, and laid on as pictures. Forward is -Y in Blender (+z in the game), metres, wheels on z = 0."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw, ImageFont, ImageFilter
WORK, OUT = sys.argv[1:3]; WHICH = sys.argv[3].split(',') if len(sys.argv) > 3 and sys.argv[3] != '-' else ['hatch', 'saloon', 'suv', 'taxi', 'tuk', 'erick', 'tempo', 'lorry', 'tractor', 'trolley', 'mini']; PREVIEW = 'preview' in sys.argv; os.makedirs(WORK, exist_ok=True)

# ------------------------------------------------------------------ the picture all cars share: swatches (one colour each) and painted parts
AW, AH = 2048, 2048; SW = {}; ATLAS = Image.new('RGB', (AW, AH), (20, 20, 20)); MR = Image.new('RGB', (AW, AH), (0, 200, 0))      # MR: r = body paint, g = roughness, b = metal
def swatch(n, col, rough, metal=0, paint=0):
    i = len(SW); x, y = (i % 16) * 32, AH - 32 - (i // 16) * 32; c = tuple(int(col.lstrip('#')[k:k + 2], 16) for k in (0, 2, 4)); ATLAS.paste(c, (x, y, x + 32, y + 32)); MR.paste((int(paint * 255), int(rough * 255), int(metal * 255)), (x, y, x + 32, y + 32)); SW[n] = ((x + 16) / AW, (y + 16) / AH)
for a in [('paint', '#d6d6d6', .34, .1, 1), ('gap', '#0a0a0b', .95), ('black', '#141516', .5), ('gloss', '#08090a', .12), ('plastic', '#25272a', .72), ('chrome', '#d9dcde', .12, 1), ('satin', '#a9adb0', .32, .9), ('alloy', '#b4b8bb', .3, .85), ('gun', '#3d4145', .34, .8), ('tyre', '#17171a', .9),
          ('tread', '#0d0d0f', .97), ('disc', '#6f7174', .35, .9), ('well', '#08080a', 1), ('floor', '#0c0c0e', .95), ('seat', '#4a4540', .85), ('seat2', '#2b2a2c', .85), ('dash', '#232427', .75), ('beige', '#8d7d68', .8), ('skin', '#a8714c', .6), ('hair', '#0e0b0a', .7), ('shirt', '#7d93ab', .85), ('shirt2', '#b9a88a', .85),
          ('mirror', '#8d9aa5', .04, 1), ('red', '#6d0b0a', .2), ('amber', '#b8560a', .2), ('lamp', '#e9eef2', .08, .2), ('cream', '#cfc6ad', .4), ('gasket', '#0a0a0b', .65), ('yellow', '#c99a13', .4), ('leather', '#5a4632', .6)]: swatch(*a)
TILE = {}; _slot = [0, 0, 0]
def tile(n, w, h):
    x, y, rh = _slot
    if x + w > AW: x, y, rh = 0, y + rh, 0
    TILE[n] = ((x + 2) / AW, (y + 2) / AH, (x + w - 2) / AW, (y + h - 2) / AH); _slot[:] = [x + w, y, max(rh, h)]; return (x, y)
def picture(n, w, h, scene, rough=.1, metal=0):
    """models a small part (scene(M, B) builds it in 0..w/h x 0..1, looking at -Z), renders it straight from the front"""
    p = f'{WORK}/tile_{n}.png'; at = tile(n, w, h)
    if not os.path.exists(p):
        sc = reset(); M = {}
        def m(k, c, r, me=0, em=0, tr=0):
            x = bpy.data.materials.new(k); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*srgb(c), 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me; b.inputs['Transmission Weight'].default_value = tr
            if em: b.inputs['Emission Color'].default_value = (*srgb(c), 1); b.inputs['Emission Strength'].default_value = em
            M[k] = x
        m('chrome', '#eceff1', .08, 1); m('dark', '#0b0c0d', .35); m('grey', '#5c6064', .3, .7); m('glass', '#ffffff', .02, 0, 0, 1); m('white', '#eef4ff', .3, 0, .9); m('red', '#a50d0b', .18); m('deep', '#4d0505', .25); m('hot', '#ff2a1c', .3, 0, .8); m('amber', '#d9690c', .2); m('clear', '#dfe4e6', .15); m('matt', '#101112', .8)
        B = MeshB(); scene(M, B); o = B.build(n, M); a = w / h; o.select_set(True)
        W = bpy.data.worlds.new('w'); sc.world = W; W.use_nodes = True; nt = W.node_tree; g = nt.nodes.new('ShaderNodeTexGradient'); mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); cr = nt.nodes.new('ShaderNodeValToRGB'); mp.inputs['Rotation'].default_value = (0, math.pi / 2, math.pi / 2); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], g.inputs[0]); nt.links.new(g.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], nt.nodes['Background'].inputs[0])
        cr.color_ramp.elements[0].color = (.02, .02, .022, 1); cr.color_ramp.elements[1].color = (.8, .88, 1, 1); nt.nodes['Background'].inputs[1].default_value = .9
        for loc, e, s in (((a * .3, 2.2, 2.2), 60, 1.2), ((a * .9, -1, 2.6), 14, .8)): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; q = bpy.data.objects.new('l', l); q.location = loc; q.rotation_euler = (Vector((a / 2, .5, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(q)
        c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = a if a >= 1 else 1; co = bpy.data.objects.new('c', c); co.location = (a / 2, .5, 5); sc.collection.objects.link(co); sc.camera = co; cycles(sc, 96, w, h, True, 8); sc.view_settings.view_transform = 'Standard'; sc.render.filepath = p; bpy.ops.render.render(write_still=True)
    ATLAS.paste(Image.open(p).convert('RGB'), at); MR.paste((0, int(rough * 255), int(metal * 255)), (at[0], at[1], at[0] + w, at[1] + h))

def bowl(B, x, y, r, dep=.16, inner='chrome', seg=40):      # a reflector with a lens in the middle
    for k in range(6): a, b = k / 6, (k + 1) / 6; B.tube((x, y, -dep * a ** .5), (x, y, -dep * b ** .5 - .001), r * (1 - a * .62), inner, seg, r * (1 - b * .62), caps=False)
    B.sphere((x, y, -dep), r * .4, r * .4, r * .3, 'clear', 24, 12); B.tube((x, y, -.01), (x, y, .012), r * 1.03, 'grey', seg, r * 1.0, caps=False)
def head_a(M, B):       # two projectors in a dark housing, a bright brow and an amber corner; 2 : 1
    B.box(0, 2, 0, 1, -.3, -.22, 'dark'); bowl(B, .52, .5, .3); bowl(B, 1.16, .52, .27)
    for k in range(5): B.box(1.52 + k * .085, 1.575 + k * .085, .18, .8, -.2, -.1, 'amber')
    B.box(.05, 1.95, .86, .93, -.2, -.05, 'white'); B.box(.05, 1.95, .8, .835, -.2, -.08, 'chrome'); B.box(.05, 1.95, .05, .1, -.2, -.06, 'grey')
def head_b(M, B):       # slim: a chrome strip with one lens and a light blade; 2 : 1
    B.box(0, 2, 0, 1, -.3, -.22, 'matt'); bowl(B, .62, .46, .33, .2, 'grey')
    for k in range(9): B.box(1.05 + k * .1, 1.13 + k * .1, .22, .72, -.22, -.16 + (k % 2) * .03, 'chrome')
    B.box(.03, 1.97, .82, .92, -.2, -.05, 'white'); B.box(.03, .1, .1, .9, -.2, -.05, 'white'); B.box(1.05, 1.96, .1, .17, -.2, -.1, 'amber')
def head_r(M, B):       # the old round lamp: fluted glass in a chrome ring; 1 : 1
    B.box(0, 1, 0, 1, -.4, -.3, 'chrome'); B.tube((.5, .5, -.3), (.5, .5, -.05), .5, 'chrome', 64, .44, caps=False); B.tube((.5, .5, -.25), (.5, .5, -.12), .43, 'clear', 64)
    for k in range(13): x = .14 + k * .06; h = math.sqrt(max(0, .16 - (x - .5) ** 2)); B.tube((x, .5 - h, -.12), (x, .5 + h, -.12), .022, 'clear' if k % 2 else 'chrome', 8)
    B.sphere((.5, .5, -.12), .09, .09, .07, 'white')
def tail_a(M, B):       # red with a white and an amber window; 1 : 1
    B.box(0, 1, 0, 1, -.3, -.2, 'deep')
    for k in range(10): B.box(.04, .96, .43 + k * .053, .468 + k * .053, -.2, -.12, 'red')
    for k in range(9): B.box(.05 + k * .05, .085 + k * .05, .23, .38, -.2, -.12, 'clear')
    for k in range(9): B.box(.52 + k * .05, .555 + k * .05, .23, .38, -.2, -.12, 'amber')
    for k in range(4): B.box(.04, .96, .04 + k * .045, .07 + k * .045, -.2, -.13, 'red')
    B.box(.1, .9, .62, .68, -.13, -.09, 'hot'); B.box(0, 1, .4, .415, -.2, -.1, 'dark'); B.box(0, 1, .2, .215, -.2, -.1, 'dark')
def tail_b(M, B):       # a light bar bent round dark glass; 2 : 1
    B.box(0, 2, 0, 1, -.3, -.2, 'deep')
    for (x0, x1, y0, y1) in ((.08, 1.92, .74, .86), (.08, .22, .16, .86), (.08, 1.3, .16, .26)): B.box(x0, x1, y0, y1, -.2, -.06, 'hot')
    for k in range(12): B.box(.34 + k * .08, .39 + k * .08, .36, .64, -.2, -.14, 'red')
    for k in range(6): B.box(1.4 + k * .09, 1.46 + k * .09, .14, .4, -.2, -.12, 'clear'); B.box(1.4 + k * .09, 1.46 + k * .09, .46, .64, -.2, -.12, 'amber')
def mesh_a(M, B):       # honeycomb; 2 : 1, tiles
    B.box(0, 2, 0, 1, -.4, -.3, 'matt'); s = .125
    for j in range(-1, 10):
        for i in range(-1, 18):
            x, y = (i + (j % 2) * .5) * s, j * s * .87; P = [(x + math.cos(t) * s * .56, y + math.sin(t) * s * .56) for t in [math.pi / 6 + k * math.pi / 3 for k in range(6)]]
            for k in range(6): B.tube((*P[k], -.05), (*P[(k + 1) % 6], -.05), .013, 'dark', 6, caps=False)
def bars_a(M, B):       # bright bars; 2 : 1
    B.box(0, 2, 0, 1, -.4, -.3, 'matt')
    for k in range(7): y = .09 + k * .137; B.tube((0, y, -.05), (2, y, -.05), .032, 'chrome', 14)
    for k in range(9): B.box(k * .25 - .006, k * .25 + .006, 0, 1, -.25, -.14, 'dark')
picture('head_a', 512, 256, head_a, .06, .1); picture('head_b', 512, 256, head_b, .06, .1); picture('head_r', 256, 256, head_r, .05, .1); picture('tail_a', 256, 256, tail_a, .08); picture('tail_b', 512, 256, tail_b, .08); picture('mesh_a', 512, 256, mesh_a, .5); picture('bars_a', 512, 256, bars_a, .16, .6)
def plate(n, text, bg, fg):
    w, h = 512, 116; im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); d.rounded_rectangle((5, 5, w - 6, h - 6), 10, outline=fg, width=4); f = None
    for q in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'):
        if os.path.exists(q): f = ImageFont.truetype(q, 53); break
    d.rectangle((16, 34, 40, 82), fill='#1f4f9c'); b = d.textbbox((0, 0), text, font=f); d.text(((w + 30 - b[2] + b[0]) / 2 - b[0], (h - b[3] + b[1]) / 2 - b[1]), text, font=f, fill=fg); at = tile(n, w, h); ATLAS.paste(im, at); MR.paste((0, 110, 0), (at[0], at[1], at[0] + w, at[1] + h))
def sign():
    im = Image.new('RGB', (256, 86), '#e2b11c'); d = ImageDraw.Draw(im); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 58) if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') else None; b = d.textbbox((0, 0), 'TAXI', font=f); d.text(((256 - b[2] + b[0]) / 2 - b[0], (86 - b[3] + b[1]) / 2 - b[1]), 'TAXI', font=f, fill='#101010'); at = tile('sign', 256, 86); ATLAS.paste(im, at); MR.paste((0, 80, 0), (at[0], at[1], at[0] + 256, at[1] + 86))
sign(); plate('plate_w', 'MH 29 YT 0000', '#e8e8e2', '#0c0c0c'); plate('plate_y', 'MH 29 T 0000', '#e0ab15', '#0c0c0c')

# ------------------------------------------------------------------ the body surface
FX = [0, .22, .44, .64, .82]
def ring(f, sd, r, W, z, ys, Y):
    """f, r: (y at the middle, how far the edge bows back, half width); sd: where the five side keys lie; W, z: half width and height at the keys (z: middle, edge, five, edge, middle)"""
    P = []; w0, w1 = W[0], W[4]; fx = f[2] if len(f) > 2 else w0; rx = r[2] if len(r) > 2 else w1
    sy = [float(np.interp(y, Y, sd)) for y in ys]; pw = lambda y: float(np.interp(y, sd, W)); pz = lambda y: float(np.interp(y, sd, z[2:7]))
    for q in FX: P.append((q * fx, f[0] + f[1] * (q / .82) ** 2.2, z[0] + (z[1] - z[0]) * (q / .82) ** 2))
    a, b = np.array([.82 * fx, f[0] + f[1]]), np.array([w0, sy[0]]); c = np.array([w0 * .985, f[0] + f[1] * 1.5 + .02 * (1 if f[1] >= 0 else -1)])
    for t in (.38, .72): p = a * (1 - t) ** 2 + c * 2 * t * (1 - t) + b * t * t; P.append((p[0], p[1], z[1] + (z[2] - z[1]) * t))
    for y in sy: P.append((pw(y), y, pz(y)))
    a, b = np.array([.82 * rx, r[0] - r[1]]), np.array([w1, sy[-1]]); c = np.array([w1 * .985, r[0] - r[1] * 1.5 - .02 * (1 if r[1] >= 0 else -1)])
    for t in (.72, .38): p = a * (1 - t) ** 2 + c * 2 * t * (1 - t) + b * t * t; P.append((p[0], p[1], z[7] + (z[6] - z[7]) * t))
    for q in FX[::-1]: P.append((q * rx, r[0] - r[1] * (q / .82) ** 2.2, z[8] + (z[7] - z[8]) * (q / .82) ** 2))
    return np.array(P)

class Body:
    def __init__(s, D, nu=8, nv=8):
        s.D = D; s.lift = .0022 if nu > 3 else .006; s.ys = D['ys']; names, R = [], []
        for n, f, sd, r, W, z in D['rings']:
            sd = D['Y'] if sd is None else sd; W = [W] * 5 if not isinstance(W, (list, tuple)) else W; names.append(n); R.append(ring(f, sd, r, W, z, s.ys, D['Y']))
        out, s.k = [], {}      # sharper rings get two close neighbours
        for i, n in enumerate(names):
            e = D['sharp'].get(n)
            if e and i: out.append(R[i] + (R[i - 1] - R[i]) * e)
            s.k[n] = len(out); out.append(R[i])
            if e and i < len(R) - 1: out.append(R[i] + (R[i + 1] - R[i]) * e)
        C = np.array(out); C[-1, :, 0] = 0; s.K, s.J = C.shape[:2]; mx = np.array([-1, 1, 1]); C = np.concatenate([2 * C[:1] - C[1:2], C, (C[-2] * mx)[None]]); s.C = np.concatenate([C[:, 1:2] * mx, C, C[:, -2:-1] * mx], 1)
        s.n0 = 7; s.n1 = 7 + len(s.ys) - 1      # stations: 0-4 front, 5-6 corner, n0..n1 side, corner, rear
        g = s.grid(nu, nv); P = g['P'];      # (the very faces that are drawn: whatever is laid on them must not sink in)
        s.fp, s.fn = P.reshape(-1, 3), g['N'].reshape(-1, 3); nu = P.shape[1]; T = [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(P.shape[0] - 1) for i in range(nu - 1)]; s.fT = T; s.bvh = BVHTree.FromPolygons([tuple(p) for p in s.fp], T)
    def u(s, y): return s.n0 + float(np.interp(y, s.ys, range(len(s.ys))))      # station number of a place on the side
    def v(s, n, d=0): return s.k[n] + d
    def raw(s, u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); u = np.clip(u, 0, s.J - 1); v = np.clip(v, 0, s.K - 1); i = np.minimum(u.astype(int), s.J - 2); j = np.minimum(v.astype(int), s.K - 2); a, b = u - i, v - j
        bs = lambda t: np.stack([(1 - t) ** 3, 3 * t ** 3 - 6 * t * t + 4, -3 * t ** 3 + 3 * t * t + 3 * t + 1, t ** 3], -1) / 6; A, Bv = bs(a), bs(b); P = np.zeros(u.shape + (3,))
        for m in range(4):
            for n in range(4): P += s.C[j + m, i + n] * (Bv[..., m] * A[..., n])[..., None]
        return P
    def at(s, u, v):
        P = s.raw(u, v); D = s.D; x, y, z = P[..., 0], P[..., 1], P[..., 2]; side = np.clip((x - .45) / .25, 0, 1) * (np.asarray(v) < s.k['shoulder'])
        for ya in D['axles']: d = np.hypot(y - ya, z - D['r']); q = (d - D['arch']) / .075; x = x + side * D.get('flare', .014) * np.exp(-q * q) * (z < D['belt'])
        L = D['L']; fade = np.clip((y - D['axles'][0] + .1) / .5, 0, 1) * np.clip((L - .12 - y) / .35, 0, 1)
        for zc, slope, a, w in D['lines']: t = np.maximum(zc + slope * (y - L / 2) - z, 0) / w; x = x - side * fade * a * t * np.exp(1 - t)      # a pressed line: the metal falls back below it and comes out again
        return np.stack([x, y, z], -1)
    def normal(s, u, v, e=.04):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); m = np.array([-1, 1, 1])
        def P(a, b): q = s.at(np.where(a < 0, -a, np.where(a > s.J - 1, 2 * (s.J - 1) - a, a)), np.clip(b, 0, s.K - 1)); return np.where(((a < 0) | (a > s.J - 1))[..., None], q * m, q)
        n = np.cross(P(u + e, v) - P(u - e, v), P(u, v + e) - P(u, v - e)); l = np.linalg.norm(n, axis=-1, keepdims=True); return n / np.maximum(l, 1e-9)
    def grid(s, nu, nv, u0=0, u1=None, v0=0, v1=None):
        su = lambda a, b, n: np.unique(np.concatenate([np.linspace(k, k + 1, n + 1) for k in range(int(a), int(math.ceil(b)))])); U = su(u0, s.J - 1 if u1 is None else u1, nu); V = su(v0, s.K - 1 if v1 is None else v1, nv); uu, vv = np.meshgrid(U, V); return {'U': U, 'V': V, 'P': s.at(uu, vv), 'N': s.normal(uu, vv)}
    def on(s, P, N):
        """points of the true surface, moved onto the faces as they are drawn"""
        Q = P.reshape(-1, 3).copy(); M = N.reshape(-1, 3)
        for i, (p, n) in enumerate(zip(Q, M)):
            if p[0] < 1e-4: p = p + np.array([1e-4, 0, 0])
            h = s.bvh.ray_cast(Vector(p + n * .04), Vector(-n), .08)
            if h[0] is not None: Q[i] = np.array(h[0]); Q[i][0] = max(Q[i][0], 0) if P.reshape(-1, 3)[i][0] > 1e-4 else 0
        return Q.reshape(P.shape)
    def hit(s, how, a, b):
        """the point of the body in front of (a, b), seen from the side (y, z), the front or the rear (x, z), or from above (x, y)"""
        o, d = {'S': ((3, a, b), (-1, 0, 0)), 'F': ((a, -3, b), (0, 1, 0)), 'R': ((a, 9, b), (0, -1, 0)), 'T': ((a, b, 4), (0, 0, -1))}[how]; p, n, i, _ = s.bvh.ray_cast(Vector(o), Vector(d))
        if p is None: return None
        q = s.fT[i]; w = 1 / (np.linalg.norm(s.fp[list(q)] - np.array(p), axis=1) + 1e-5); n = (s.fn[list(q)] * w[:, None]).sum(0); return np.array(p), n / np.linalg.norm(n)

# ------------------------------------------------------------------ parts: everything is built for x >= 0 and mirrored
class Parts:
    def __init__(s): s.L = {'body': [], 'glass': []}
    def add(s, P, N, T, uv, to='body', wheel=0, mirror=True, uvm=None):
        P, N = np.asarray(P, float).reshape(-1, 3), np.asarray(N, float).reshape(-1, 3); T = np.asarray(T, int).reshape(-1, 3); uv = np.tile(SW[uv], (len(P), 1)) if isinstance(uv, str) else np.asarray(uv, float).reshape(-1, 2); a = P[T]; g = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); keep = np.linalg.norm(g, axis=1) > 1e-10; T, g = T[keep], g[keep]; back = (g * N[T].mean(1)).sum(1) < 0; T[back] = T[back][:, ::-1]
        assert np.isfinite(P).all() and np.isfinite(N).all(), 'a piece has corners that are not numbers'
        s.L[to].append((P, N, T, uv, np.full(len(P), wheel)))
        if mirror: m = np.array([-1, 1, 1]); s.L[to].append((P * m, N * m, T[:, ::-1], uv if uvm is None else np.asarray(uvm, float).reshape(-1, 2), np.full(len(P), wheel)))
    def quads(s, P, N, uv, **k):      # a grid of points (rows, columns, 3)
        h, w = P.shape[:2]; i = np.arange(h * w).reshape(h, w); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); s.add(P, N, np.concatenate([q[:, :3], q[:, [0, 2, 3]]]), uv, **k)
    def obj(s, o, uv, **k):      # a Blender object with its modifiers
        dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); n = len(me.loops); vi = np.zeros(n, int); me.loops.foreach_get('vertex_index', vi); co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); nr = np.zeros(n * 3); me.corner_normals.foreach_get('vector', nr); T = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', T); M = np.array(o.matrix_world); nm = nr.reshape(-1, 3) @ np.linalg.inv(M[:3, :3]); nm /= np.linalg.norm(nm, axis=1, keepdims=True)
        key = np.round(np.concatenate([co[vi], nm], 1), 3); _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); s.add((co[vi] @ M[:3, :3].T + M[:3, 3])[f], nm[f], inv.ravel()[T], uv, **k); e.to_mesh_clear(); bpy.data.objects.remove(o)
def soft(x0, x1, y0, y1, z0, z1, r, seg=2, warp=None):
    """a box with round edges; warp(co) may bend it"""
    import bmesh
    me = bpy.data.meshes.new('b'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = (x0 if v.co.x < 0 else x1, y0 if v.co.y < 0 else y1, z0 if v.co.z < 0 else z1)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)
    if warp:
        for v in bm.verts: v.co = warp(v.co)
    bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); md = o.modifiers.new('n', 'WEIGHTED_NORMAL'); md.keep_sharp = True; bpy.context.view_layer.update(); return o
def pipe(G, pts, r, mat, seg=8, **k):
    P = np.array(pts, float); t = np.gradient(P, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); up = np.array([0, 0, 1.]) if abs(t[0][2]) < .9 else np.array([1., 0, 0]); R, N = [], []; rr = np.broadcast_to(r, len(P)); a = np.cross(t[0], up)
    for p, d, q in zip(P, t, rr): a = a - d * (a @ d); a /= np.linalg.norm(a); b = np.cross(d, a); c = [a * math.cos(w) + b * math.sin(w) for w in np.linspace(0, math.tau, seg + 1)]; N.append(c); R.append([p + v * q for v in c])
    G.quads(np.array(R), np.array(N), mat, **k)
def lathe(G, prof, seg, x0, y, z, mat, wheel=0, sm=True, **k):
    """turns a profile [(x, radius)] round the axle through (y, z)"""
    pr = np.array(prof, float); d = np.gradient(pr, axis=0) if sm else None; A = np.linspace(0, math.tau, seg + 1); rows, nr = [], []
    segs = [(i, i + 1) for i in range(len(pr) - 1)] if not sm else [None]
    for sg in segs:
        idx = range(len(pr)) if sm else sg; R, N = [], []
        for i in idx: t = d[i] if sm else pr[sg[1]] - pr[sg[0]]; n = np.array([t[1], -t[0]]); n = n / max(np.linalg.norm(n), 1e-9); n = -n; R.append([(x0 + pr[i][0], y + math.cos(a) * pr[i][1], z + math.sin(a) * pr[i][1]) for a in A]); N.append([(n[0], math.cos(a) * n[1], math.sin(a) * n[1]) for a in A])
        G.quads(np.array(R), np.array(N), mat, wheel=wheel, **k)

def line(G, B, uv, w, mat, off=0., close=False):
    """a thin band along a path of (station, ring) on the body: panel gaps, beading, seals"""
    uv = np.array(uv, float); N = B.normal(uv[:, 0], uv[:, 1]); P = B.on(B.at(uv[:, 0], uv[:, 1]), N); band(G, P, N, w * (1 if B.lift < .004 else 1.5), mat, off + B.lift)
def band(G, P, N, w, mat, off=.0016, **k):
    t = np.gradient(P, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); s = np.cross(N, t); s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9); w = np.broadcast_to(w, len(P))[:, None]; G.quads(np.stack([P - s * w / 2 + N * off, P + s * w / 2 + N * off], 1), np.stack([N, N], 1), mat, **k)
def smooth(p, n):      # a path through a few points, with round corners
    p = np.array(p, float)
    for _ in range(3): a = p[:-1] * .75 + p[1:] * .25; b = p[:-1] * .25 + p[1:] * .75; p = np.concatenate([p[:1], np.stack([a, b], 1).reshape(-1, p.shape[1]), p[-1:]])
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); return np.stack([np.interp(np.linspace(0, d[-1], n), d, p[:, k]) for k in range(p.shape[1])], 1)
def side_line(G, B, yz, w=.0095, mat='gap', n=22, off=0.):
    H = [B.hit('S', *q) for q in smooth(yz, n)]; H = [h for h in H if h]; band(G, np.array([h[0] for h in H]), np.array([h[1] for h in H]), w * (1 if B.lift < .004 else 1.5), mat, off + B.lift)
def patch(G, B, c, tex, nu=14, nv=7, off=.006, flip=False, rim='gasket', rw=.012, curve=0, mirror=True, mid=False):
    """a lamp or a grille laid on the body: c = four corners (station, ring), lower inner, lower outer, upper outer, upper inner; its edge comes down to the metal"""
    c = np.array(c, float); a, b = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); at = lambda a, b: (c[0] * ((1 - a) * (1 - b))[..., None] + c[1] * (a * (1 - b))[..., None] + c[2] * (a * b)[..., None] + c[3] * ((1 - a) * b)[..., None]) + np.stack([a * 0, curve * 4 * a * (1 - a) * (b * 2 - 1)], -1)
    q = at(a, b); N = B.normal(q[..., 0], q[..., 1]); P = B.on(B.at(q[..., 0], q[..., 1]), N); off = off + (B.lift - .0022); t = TILE[tex] if tex in TILE else None
    if t is None: uv = tex
    else: x = (.5 + a / 2) if mid else (1 - a if flip else a); uv = np.stack([t[0] + (t[2] - t[0]) * x, t[3] + (t[1] - t[3]) * b], -1)
    um = None
    if mid and t: um = np.stack([t[0] + (t[2] - t[0]) * (.5 - a / 2), uv[..., 1]], -1)
    G.quads(P + N * off, N, uv, uvm=um, mirror=mirror)
    if rim:
        e = [(x, 0) for x in np.linspace(0, 1, nu)] + [(1, x) for x in np.linspace(0, 1, nv)[1:]] + [(x, 1) for x in np.linspace(1, 0, nu)[1:]] + ([(0, x) for x in np.linspace(1, 0, nv)[1:]] if not mid else []); e = np.array(e); m = np.array([.5, .5]) if not mid else np.array([0, .5]); q0 = at(e[:, 0], e[:, 1]); N0 = B.normal(q0[:, 0], q0[:, 1]); P0 = B.on(B.at(q0[:, 0], q0[:, 1]), N0); d = np.gradient(P0, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); o = np.cross(d, N0); o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
        G.quads(np.stack([P0 + N0 * off, P0 + o * rw * .45 + N0 * (off + .002), P0 + o * rw - N0 * .001], 1), np.stack([N0, N0 * .8 + o * .6, o], 1), rim, mirror=mirror)

# ------------------------------------------------------------------ wheels
def wheel(G, D, q, y, front, x):
    r = D['r']; w = D['tw']; seg = 40 if q else 20; f = 1 if front else 2; rr = r * D.get('rim', .66); X = x - w / 2      # x: outer face of the tyre
    k = dict(wheel=f)
    prof = [(-w * .5, rr * .98), (-w * .53, rr * 1.12), (-w * .53, r * .88), (-w * .44, r * .975), (-w * .3, r)] ; prof2 = [(w * .3, r), (w * .44, r * .975), (w * .53, r * .88), (w * .53, rr * 1.12), (w * .5, rr * 1.0), (w * .46, rr * .97)]
    lathe(G, prof, seg, X, y, r, 'tyre', **k); lathe(G, prof2, seg, X, y, r, 'tyre', **k); lathe(G, [(-w * .3, r), (w * .3, r)], seg, X, y, r, 'tread', **k)
    if q:
        for gx in (-.18, 0, .18): lathe(G, [(gx * w - .004, r + .0012), (gx * w + .004, r + .0012)], seg, X, y, r, 'gap', **k)
        lathe(G, [(w * .532, r * .80), (w * .537, r * .795), (w * .532, r * .79)], seg, X, y, r, 'plastic', **k)
    mat = D['wheel'][1]; o = w * .46; lathe(G, [(o, rr * .97), (o + .008, rr * .95), (o + .002, rr * .90), (-w * .3, rr * .86)], seg, X, y, r, mat, **k); lathe(G, [(-w * .3, rr * .87), (-w * .3, .01)], seg, X, y, r, 'well', sm=False, **k)
    if q: lathe(G, [(-w * .12, rr * .74), (-w * .12, rr * .2)], 28, X, y, r, 'disc', sm=False, **k); lathe(G, [(-w * .2, rr * .74), (-w * .12, rr * .74)], 28, X, y, r, 'disc', sm=False, **k)
    kind = D['wheel'][0]; hub = o - .012
    if kind == 'dome':      # painted steel with a chrome cap
        lathe(G, [(o - .004, rr * .9), (o - .03, rr * .74), (o - .012, rr * .6), (o + .004, rr * .52)], seg, X, y, r, 'cream', **k); lathe(G, [(o + .002, rr * .56), (o + .022, rr * .5), (o + .036, rr * .3), (o + .04, .004)], seg, X, y, r, 'chrome', **k)
    else:
        n, wa, wb, twin = {'five': (5, .30, .17, 1), 'ten': (10, .13, .10, 0), 'cover': (7, .34, .22, 0)}[kind]; lathe(G, [(hub - .02, rr * .30), (hub + .006, rr * .27), (hub + .012, rr * .2), (hub + .014, .004)], seg // 2 + 4, X, y, r, mat, **k); lathe(G, [(hub + .013, rr * .13), (hub + .019, rr * .11), (hub + .02, .003)], 14, X, y, r, 'gun' if mat != 'gun' else 'alloy', **k)
        for i in range(n):
            for t in ((-.085, .085) if twin else (0,)):
                a = i / n * math.tau + .3; R = np.array([math.cos(a), math.sin(a)]); S = np.array([-R[1], R[0]]); w0, w1 = (wa * .33, wb * .5) if twin else (wa, wb); P = []
                for s, ww, d in ((.2, w0, .004), (.55, (w0 + w1) / 2, -.006), (.93, w1, .002)):
                    c = R * rr * s + S * rr * t * (.6 + s * 1.3); h = S * rr * ww / 2 * 1.15; P.append([(hub + d - .022, *(c - h)), (hub + d, *(c - h * .72)), (hub + d, *(c + h * .72)), (hub + d - .022, *(c + h))])
                P = np.array(P); P[..., 0] += X; P[..., 1] += y; P[..., 2] += r; nx = np.array([1., 0, 0]); sd = np.array([0, *S]); faces = [(0, 1, -sd * .85 + nx * .5), (1, 2, nx), (2, 3, sd * .85 + nx * .5)]
                for a0, a1, nn in faces: G.quads(P[:, [a0, a1]], np.broadcast_to(nn / np.linalg.norm(nn), (3, 2, 3)), mat, **k)

# ------------------------------------------------------------------ one car
def car(D, q):
    """q: 1 for the one you drive and the ones close by, 0 for traffic"""
    reset(); B = Body(D, *((4, 3) if q else (2, 1))); D = {**D, **D['late'](B)}; G = Parts(); L = D['L']; Y = D['Y']; belt, sh, gb, gt = B.k['belt'], B.k['shoulder'], B.k['gb'], B.k['gt']; nu, nv = (4, 3) if q else (2, 1); g = B.grid(nu, nv); U, V, P, N = g['U'], g['V'], g['P'].copy(), g['N'].copy(); um, vm = (U[1:] + U[:-1]) / 2, (V[1:] + V[:-1]) / 2
    # the wheel arches: faces inside the circle go, the edge that is left moves onto it
    keep = np.ones((len(vm), len(um)), bool); cen = (P[1:, 1:] + P[1:, :-1] + P[:-1, 1:] + P[:-1, :-1]) / 4; R = D['arch']; low = vm[:, None] < belt; edge = []
    for ya in D['axles']: keep &= ~((np.hypot(cen[..., 1] - ya, cen[..., 2] - D['r']) < R) & low & (cen[..., 0] > .3) & (um[None] > 4.9) & (um[None] < B.J - 5.9))
    cnt = np.zeros(P.shape[:2]); tot = np.zeros(P.shape[:2])
    for a, b in ((0, 0), (0, 1), (1, 0), (1, 1)): cnt[a:a + keep.shape[0], b:b + keep.shape[1]] += ~keep; tot[a:a + keep.shape[0], b:b + keep.shape[1]] += 1
    for j, i in np.argwhere((cnt > 0) & (cnt < tot)):
        p = P[j, i]; ya = min(D['axles'], key=lambda a: abs(a - p[1])); d = p[1:] - np.array([ya, D['r']]); d = d / np.linalg.norm(d) * R; h = B.hit('S', ya + d[0], max(D['r'] + d[1], .2)) if D['r'] + d[1] > .2 else None
        if h is not None and h[0][0] > .4: P[j, i] = h[0]; N[j, i] = h[1]
    # which part of the body a face belongs to
    side0, side1 = B.n0, B.n1; uA, uB0, uB1, uC, uD = B.u(D['glass'][0]), B.u(D['pillar'][0]), B.u(D['pillar'][1]), B.u(D['glass'][1]), B.u(D['glass'][2]) if len(D['glass']) > 2 else None; J = B.J - 1; ff, fr = D['screen']; gv = (vm > gb) & (vm < gt)
    win = lambda a, b: gv[:, None] & (um[None] > a) & (um[None] < b); glass = win(-1, ff) | win(uA, uB0) | win(uB1, uC) | win(J - fr, J + 1)
    if uD: glass |= win(B.u(D['glass'][1] + .07), uD)
    post = win(uB0, uB1) | (win(B.u(D['glass'][1]), B.u(D['glass'][1] + .07)) if uD else False); clad = (vm[:, None] < B.v(D['clad'])) if D.get('clad') else np.zeros_like(keep); under = np.broadcast_to(vm[:, None] < 1, keep.shape)
    def faces(mask, mat, to='body', inset=0):
        idx = np.argwhere(mask & keep)
        if not len(idx): return
        w = P.shape[1]; a = idx[:, 0] * w + idx[:, 1]; Q = np.stack([a, a + 1, a + w + 1, a + w], 1); used, inv = np.unique(Q, return_inverse=True); inv = inv.reshape(-1, 4); pp, nn = P.reshape(-1, 3)[used], N.reshape(-1, 3)[used]; G.add(pp - nn * inset, nn, np.concatenate([inv[:, :3], inv[:, [0, 2, 3]]]), mat, to=to)
    faces(glass, 'gloss', 'glass', .004); faces(post, 'gloss'); faces(under & ~glass, 'well'); faces(clad & ~under, 'plastic'); faces(~glass & ~post & ~clad & ~under, 'paint')
    if D.get('roof2'): pass
    # rubber round the panes
    e = .0; m = lambda a, b, v0, v1: [(a, v0), (b, v0), (b, v1), (a, v1), (a, v0)]
    def seal(a, b, open0=False, open1=False, w=.022, mat='gasket'):
        n = 26 if q else 9; b0, t0 = float(gb), float(gt); pth = [(x, b0) for x in np.linspace(a, b, n)]; line(G, B, pth, w, mat, .002); line(G, B, [(x, t0) for x in np.linspace(a, b, n)], w * .8, mat, .002)
        if not open0: line(G, B, [(a, x) for x in np.linspace(b0, t0, n // 2)], w, mat, .002)
        if not open1: line(G, B, [(b, x) for x in np.linspace(b0, t0, n // 2)], w, mat, .002)
    seal(0, ff, True); seal(uA, uB0, w=.016); seal(uB1, uC, w=.016); seal(J - fr, J, False, True)
    if uD: seal(B.u(D['glass'][1] + .07), uD, w=.014)
    if D.get('bead'): line(G, B, [(x, gb - .35) for x in np.linspace(uA - .2, (uD or uC) + .2, 40 if q else 14)], .012, D['bead'], .004)      # the bright strip under the windows
    # gaps between the panels
    n = 24 if q else 10
    if q or True:
        for l in D['doors']: side_line(G, B, l, D.get('gapw', .0095), n=n)
        s0 = sh + .35; hood = [(x, D['hoodv']) for x in np.linspace(0, 5, n)]; line(G, B, hood, .010, 'gap'); line(G, B, smooth([(5, D['hoodv']), (B.n0 - .3, s0), (B.n0 + 1, s0 + .2), (B.u(Y[1]), s0 + .4)], n), .0095, 'gap')
        for l in D.get('front', []): line(G, B, smooth(l, n), .009, 'gap')
        for l in D.get('back', []): line(G, B, [(J - a, b) for a, b in smooth(l, n)], .0095, 'gap')
    # the arches: a rolled lip and the dark well behind it, with a plastic flare where the car has one
    for ya in D['axles']:
        A = np.linspace(-.62, math.pi + .62, 34 if q else 16); C = [(ya - math.cos(a) * R, D['r'] + math.sin(a) * R) for a in A]; H = [(B.hit('S', *c) if c[1] > .19 else None, a) for c, a in zip(C, A)]; H = [(h, a) for h, a in H if h is not None and h[0][0] > .4]; pt = np.array([h[0] for h, _ in H]); nn = np.array([h[1] for h, _ in H]); ang = np.array([a for _, a in H]); rad = np.stack([ang * 0, -np.cos(ang), np.sin(ang)], 1)
        lip = 'plastic' if D.get('clad') else 'paint'; G.quads(np.stack([pt, pt - rad * .012 - [.004, 0, 0], pt - rad * .012 - [.05, 0, 0]], 1), np.stack([nn, nn * .5 - rad * .6, -rad], 1), lip); ins = pt - rad * .006; ins2 = ins.copy(); ins2[:, 0] = .42; G.quads(np.stack([ins - [.045, 0, 0], ins2], 1), np.stack([-rad, -rad], 1), 'well'); mid = np.broadcast_to(np.array([.42, ya, D['r']]), ins2.shape); G.quads(np.stack([ins2, mid], 1), np.broadcast_to(np.array([1., 0, 0]), (len(ins2), 2, 3)), 'well')
        if D.get('clad'):
            H2 = [B.hit('S', ya - math.cos(a) * (R + .06), max(D['r'] + math.sin(a) * (R + .06), .2)) for a in ang]; ok = [i for i, h in enumerate(H2) if h is not None and h[0][0] > .4]; po = np.array([H2[i][0] for i in ok]); no = np.array([H2[i][1] for i in ok]); pi = pt[ok]; ni = nn[ok]; ro = rad[ok]; G.quads(np.stack([pi, pi + ni * .012 + ro * .006, po + no * .009 - ro * .008, po - no * .001], 1), np.stack([-ro, ni, no, ro], 1), 'plastic')
    D['extra'](G, B, D, q)
    # wheels
    for i, ya in enumerate(D['axles']): wheel(G, D, q, ya, i == 0, D['track'])
    cabin(G, B, D, q)
    return finish(G, D, q)

def cabin(G, B, D, q):
    y0, y1 = D['screen_y'][0], D['screen_y'][1]; z0 = D['belt']; w = D['cab'][0]; fl = .32; s = D['seat']; one = dict(mirror=False)
    G.obj(soft(-w, w, y0 + .02, D['cab'][1], .24, fl, .01, 1), 'floor', **one); G.quads(np.array([[(w, y0, fl), (w, D['cab'][1], fl)], [(w + .03, y0, z0 - .02), (w + .03, D['cab'][1], z0 - .01)]]), np.broadcast_to(np.array([-1., 0, 0]), (2, 2, 3)), 'dash')
    G.obj(soft(-w + .03, w - .03, y0 + .0, y0 + .36, z0 - .26, z0 - .005, .05, 2, lambda c: Vector((c.x, c.y + c.x ** 2 * .28, c.z - (.02 if c.y > y0 + .2 else .03)))), 'dash', **one); G.obj(soft(-w, w, D['cab'][1] - .06, D['cab'][1], fl, z0 - .03, .01, 1), 'dash', **one)
    dy = s[0]
    for x in (.36,): G.obj(soft(x - .24, x + .24, dy - .26, dy + .24, fl + .12, fl + .27, .05, 2), D['trim']); G.obj(soft(x - .23, x + .23, dy + .2, dy + .33, fl + .2, z0 + .1, .055, 2, lambda c: Vector((c.x, c.y + (c.z - fl - .2) * .22, c.z))), D['trim']); G.obj(soft(x - .12, x + .12, dy + .37, dy + .45, z0 + .12, z0 + .29, .035, 2), D['trim'])
    ry = s[1]; G.obj(soft(-w + .06, w - .06, ry - .3, ry + .2, fl + .1, fl + .28, .05, 2), D['trim'], **one); G.obj(soft(-w + .06, w - .06, ry + .14, ry + .28, fl + .2, z0 + .1, .05, 2, lambda c: Vector((c.x, c.y + (c.z - fl - .2) * .25, c.z))), D['trim'], **one)
    if q:
        for x in (.42,): G.obj(soft(x - .11, x + .11, ry + .32, ry + .39, z0 + .1, z0 + .24, .03, 2), D['trim'])
    # the wheel is on the right, and so is whoever holds it
    c = np.array([-.36, y0 + .40, z0 - .02]); ax = np.array([0, .82, .57]); u = np.array([1., 0, 0]); v = np.cross(ax, u); ring_ = [c + (u * math.cos(a) + v * math.sin(a)) * .18 for a in np.linspace(0, math.tau, 25 if q else 13)]; pipe(G, ring_, .014, 'black', 7 if q else 4, **one)
    for a in (0, math.pi, -math.pi / 2): pipe(G, [c, c + (u * math.cos(a) + v * math.sin(a)) * .18], .012, 'black', 5, **one)
    pipe(G, [c, c - ax * .3], .03, 'dash', 6, **one)
    man(G, -.36, dy + .08, fl + .27, c, u, v, D, q)

def man(G, x, y, z, c, u, v, D, q):
    k = dict(mirror=False, wheel=4); hz = z + .64; sg = 1 if q else 0
    def ball(p, r, mat, a=16, b=10):
        a, b = (a, b) if q else (9, 6); t, f = np.meshgrid(np.linspace(0, math.tau, a + 1), np.linspace(-math.pi / 2, math.pi / 2, b + 1)); N = np.stack([np.cos(f) * np.cos(t), np.cos(f) * np.sin(t), np.sin(f)], -1); G.quads(np.array(p) + N * np.array(r), N / np.array(r) / np.linalg.norm(N / np.array(r), axis=-1, keepdims=True), mat, **k)
    G.obj(soft(x - .205, x + .205, y - .11, y + .12, z, z + .47, .08, 2 + sg, lambda p: Vector((x + (p.x - x) * (1 if p.z > z + .25 else .84), p.y + (p.z - z) * .12, p.z - (.05 if abs(p.x - x) > .13 and p.z > z + .4 else 0)))), D.get('shirt', 'shirt'), **k); ball((x, y + .05, hz - .1), (.055, .055, .1), 'skin', 10, 6); ball((x, y + .03, hz + .02), (.075, .095, .115), 'skin'); ball((x, y + .05, hz + .055), (.082, .095, .1), 'hair'); ball((x, y - .062, hz + .0), (.014, .02, .02), 'skin', 8, 6)
    for a, sx in ((math.radians(28), 1), (math.radians(152), -1)): h = c + (u * math.cos(a) + v * -math.sin(a) * -1) * .18; e = np.array([x + sx * .27, y - .1, z + .2]); s = np.array([x + sx * .19, y + .06, z + .4]); pipe(G, [s, (s + e) / 2, e], [.058, .052, .045], D.get('shirt', 'shirt'), 8 if q else 5, **k); pipe(G, [e, (e + h) / 2, h], [.042, .036, .03], 'skin', 8 if q else 5, **k); ball(h, (.04, .045, .045), 'skin', 8, 6)
    G.obj(soft(x - .17, x + .17, y - .5, y, z - .05, z + .1, .06, 2), 'seat2', **k)

def finish(G, D, q):
    out = {}; L = D['L']
    occ = [(p, t) for p, _, t, _, _ in G.L['body']]; vs, ts, o = [], [], 0
    for p, t in occ: vs.append(p); ts.append(t + o); o += len(p)
    vs = np.concatenate(vs); ts = np.concatenate(ts); vs2 = np.concatenate([vs, [(-6, -6, 0), (6, -6, 0), (6, 10, 0), (-6, 10, 0)]]); tr = [tuple(t) for t in ts.tolist()] + [(o, o + 1, o + 2), (o, o + 2, o + 3)]; bvh = BVHTree.FromPolygons([tuple(p) for p in vs2.tolist()], tr)
    rnd = np.random.default_rng(3); n = 40 if q else 28; h = rnd.normal(size=(n, 3)); h /= np.linalg.norm(h, axis=1, keepdims=True)
    for to in ('body', 'glass'):
        P = np.concatenate([a[0] for a in G.L[to]]); N = np.concatenate([a[1] for a in G.L[to]]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); uv = np.concatenate([a[3] for a in G.L[to]]); wh = np.concatenate([a[4] for a in G.L[to]]); T, o = [], 0
        for a in G.L[to]: T.append(a[2] + o); o += len(a[0])
        T = np.concatenate(T); key = np.concatenate([np.round(P * 5000), np.round(N * 60), np.round(uv * 4096), wh[:, None]], 1).astype(int); _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); P, N, uv, wh = P[f], N[f], uv[f], wh[f]; T = inv.ravel()[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        ao = np.ones(len(P))
        if to == 'body':
            for i, (p, m) in enumerate(zip(P, N)):
                d = h + m * 1.02; d /= np.linalg.norm(d, axis=1, keepdims=True); o_ = Vector(p + m * .006); a = 0
                for r in d: x = bvh.ray_cast(o_, Vector(r), 1.6)[3]; a += 1 if x is None else min(1, x / 1.6) ** .6
                ao[i] = a / n
        P2 = P - np.array([0, L / 2, 0]); own = (wh % 1); col = np.stack([ao, np.floor(wh) / 8, own, ao * 0 + 1], 1)
        out[to] = {'pos': game_axes(P2), 'nrm': game_axes(N), 'uv': uv, 'col': col, 'idx': T}
    print(D['name'], 'near' if q else 'far', {k: (len(v['pos']), len(v['idx'])) for k, v in out.items()}, flush=True); return out
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars_models.py')).read())
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'desi.py')).read())

# ------------------------------------------------------------------ out: one pack for all cars, two pictures; and a look at each
def shade(out, name, views):
    sc = reset(); im = bpy.data.images.load(f'{WORK}/car_a.png'); mr = bpy.data.images.load(f'{WORK}/car_m.png'); mr.colorspace_settings.name = 'Non-Color'
    for to in ('body', 'glass'):
        m = out[to]; p = m['pos']; me = bpy.data.meshes.new(to); me.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).tolist(), [], m['idx'].tolist()); uvl = me.uv_layers.new(name='UVMap'); vi = np.asarray(m['idx']).ravel(); uv = m['uv'][vi].copy(); uv[:, 1] = 1 - uv[:, 1]; uvl.data.foreach_set('uv', uv.ravel()); nn = m['nrm']; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(np.stack([nn[:, 0], -nn[:, 2], nn[:, 1]], 1).tolist()); ob = bpy.data.objects.new(to, me); sc.collection.objects.link(ob)
        x = bpy.data.materials.new(to); x.use_nodes = True; nt = x.node_tree; b = nt.nodes['Principled BSDF']; me.materials.append(x)
        if to == 'glass': b.inputs['Base Color'].default_value = (.02, .03, .03, 1); b.inputs['Roughness'].default_value = .02; b.inputs['Alpha'].default_value = .5; continue
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; r = nt.nodes.new('ShaderNodeTexImage'); r.image = mr; s = nt.nodes.new('ShaderNodeSeparateColor'); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; nt.links.new(r.outputs[0], s.inputs[0]); nt.links.new(s.outputs[0], mx.inputs['Factor']); nt.links.new(t.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*srgb({'hatch': '#8d1218', 'saloon': '#b9bdc1', 'suv': '#e6e5e0', 'taxi': '#e4dfd0', 'tuk': '#16181a', 'erick': '#0f6f66', 'tempo': '#e6e2d6', 'lorry': '#d9531c', 'tractor': '#b3161b', 'mini': '#ecebe6'}.get(name, '#ffffff')), 1); nt.links.new(mx.outputs[2], b.inputs['Base Color']); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic']); nt.links.new(s.outputs[0], b.inputs['Coat Weight']); b.inputs['Coat Roughness'].default_value = .03
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; sky = w.node_tree.nodes.new('ShaderNodeTexSky'); sky.sun_elevation = .7; sky.sun_rotation = 2.4; w.node_tree.links.new(sky.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = .12
    bpy.ops.mesh.primitive_plane_add(size=80); gr = bpy.context.object; gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.16, .13, .1, 1); gr.data.materials.append(gm)
    c = bpy.data.cameras.new('c'); c.lens = 50; co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; cycles(sc, 20, 720, 440, True, 5); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    for i, (a, d, h, tz) in enumerate(views): p = Vector((math.sin(a) * d, -math.cos(a) * d, h)); co.location = p; co.rotation_euler = (Vector((0, 0, tz)) - p).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{WORK}/{name}_{i}.png'; bpy.ops.render.render(write_still=True)
ATLAS.save(f'{WORK}/car_a.png'); MR.save(f'{WORK}/car_m.png'); pack, info = {}, {}
import pickle
def job(n):
    if n in DESI:
        D = {**DESI[n], 'name': n}; o = desi(D, 1); R = max(5.4, D['L'] * 1.32 + 1.4); t = D['height'] * .46
        if PREVIEW: shade(o, n, [(.70, R, 1.9, t), (2.45, R, 2.3, t), (math.pi / 2, R * 1.05, 1.2, t), (0.0, R * .8, 1.3, t)]); return n, D, o, None
        return n, D, o, desi(dict(D), 0)
    D = {**CARS[n], 'name': n}; o = car(D, 1)
    if PREVIEW: shade(o, n, [(.75, 6.2, 1.5, .62), (2.45, 6.2, 1.7, .62), (math.pi / 2, 6.6, .9, .7), (0.0, 6, 1.0, .7)]); return n, D, o, None
    return n, D, o, car(D, 0)
for n in WHICH:
    n, D, o, lo = job(n)
    if lo is None: continue
    info[n] = {'size': [round(float(np.ptp(o['body']['pos'][:, 0])), 3), round(float(o['body']['pos'][:, 1].max()), 3), D['L']], 'axles': [round(D['L'] / 2 - a, 3) for a in D['axles']], 'r': D['r']}
    if n in DESI: info[n].update(track=round(D['track'], 3), body=[D['width'], D['height']], door=[.3, -.3], hood=round(D['L'] / 2 - .5, 3), seats=D['seats'])
    else: info[n].update(track=round(D['track'] - D['tw'] / 2, 3), body=[round(2 * max(max(r[4]) if isinstance(r[4], (list, tuple)) else r[4] for r in D['rings']), 3), round(max(D['rings'][-1][5]), 3)], door=[round(D['L'] / 2 - D['doors'][0][0][0], 3), round(D['L'] / 2 - D['doors'][1][0][0], 3)], hood=round(D['L'] / 2 - D['screen_y'][0], 3))
    for a, m in ((n, o), (n + '_far', lo)):
        for to in m: pack[f'{a}_{to}'] = m[to]
if not PREVIEW:
    import gzip; size = write_pack(f'{WORK}/cars', pack, {'cars': info}); open(f'{OUT}/models/cars.bin.gz', 'wb').write(gzip.compress(open(f'{WORK}/cars.bin', 'rb').read(), 9)); open(f'{OUT}/models/cars.json', 'w').write(open(f'{WORK}/cars.json').read()); ATLAS.save(f'{OUT}/tex/car_a.webp', quality=92, method=6); MR.save(f'{OUT}/tex/car_m.webp', lossless=True); print('pack', size, os.path.getsize(f'{OUT}/models/cars.bin.gz'))
