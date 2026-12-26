"""The fire at the edge of the road: split logs with bark, charred towards the middle, embers in the cracks, coals, ash and a ring of sooty stones.
   /home/user/bvenv/bin/python bonfire.py <aaa/assets/models>   -> bonfire.bin (gzip): u32 corners, u32 triangles, int16 x4 place / 30000 m, u8 x4 colour (square root) + ember, u16 x3 corners"""
import sys, math, random, struct, gzip, numpy as np, bpy, bmesh
from mathutils import Vector, Matrix, noise
OUT = sys.argv[1]; R = random.Random(12); pi = math.pi; V, C, F = [], [], []
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a)))); mixc = lambda a, b, k: [x + (y - x) * k for x, y in zip(a, b)]; fr = lambda p, s, o=4: noise.fractal(Vector(p) * s, 1.0, 2.0, o)
def put(vs, fs, col): n = len(V); V.extend(tuple(v) for v in vs); C.extend(col(Vector(v), i) for i, v in enumerate(vs)); F.extend(tuple(n + i for i in f) for f in fs)
HEART = Vector((0, 0, .17))
def burnt(p, base, crack, seed):      # how far the fire has eaten: bark, black, grey ash on the edges, embers down in the cracks
    d = (p - HEART).length + .055 * fr(p + Vector((seed, 0, 0)), 14); ch = sm(.36, .17, d); hot = sm(.27, .10, d); k = mixc(base, (.013, .012, .012), ch); ash = ch * sm(.12, .55, fr(p + Vector((0, seed, 0)), 34)) * (1 - crack) * .75; k = mixc(k, (.30, .285, .27), ash); return (*k, min(1, hot * (.10 + 1.25 * crack) * (1 - ash)))
def log(L, r, m, split, seed):
    nl, na = 23, 16; vs, info = [], []
    for i in range(nl):
        z = (i / (nl - 1) - .5) * L; bow = .012 * math.sin(i / (nl - 1) * pi + seed)
        for a in range(na):
            t = a / na * 2 * pi; ridge = noise.noise(Vector((math.cos(t) * 5.2 + seed, math.sin(t) * 5.2, z * 7))) + .5 * noise.noise(Vector((math.cos(t) * 11 + seed, math.sin(t) * 11, z * 16))); q = r * (1 + .10 * ridge + .07 * noise.noise(Vector((seed * 3, z * 9, t))))
            x, y = math.cos(t) * q, math.sin(t) * q; flat = split and y > r * .16
            if flat: y = r * .16 + .10 * r * noise.noise(Vector((x * 60, seed, z * 6)))      # the split side
            if i in (0, nl - 1): x *= .97; y *= .97
            vs.append(Vector((x + bow, y, z))); info.append((ridge, flat))
    fs = [(i * na + a, i * na + (a + 1) % na, (i + 1) * na + (a + 1) % na, (i + 1) * na + a) for i in range(nl - 1) for a in range(na)]; W = [m @ v for v in vs]
    def bark(p, i): rd, flat = info[i]; cr = sm(-.02, -.45, rd); b = mixc((.33, .20, .105), (.24, .135, .066), sm(-.3, .3, fr(p, 60))) if flat else mixc((.135, .092, .062), (.040, .026, .018), cr); b = mixc(b, (.20, .185, .165), 0 if flat else sm(.15, .6, rd) * .6); return burnt(p, b, cr if not flat else sm(.0, .5, fr(p, 70)), seed)
    put(W, fs, bark)
    for e, i0 in ((-1, 0), (1, (nl - 1) * na)):      # the sawn ends: rings and cracks
        ring = [vs[i0 + a] for a in range(na)]; c = sum(ring, Vector()) / na; q = [m @ v for v in ring] + [m @ (c + (v - c) * .55 + Vector((0, 0, e * .002))) for v in ring] + [m @ c]; f = [(a, (a + 1) % na, na + (a + 1) % na, na + a) for a in range(na)] + [(na + a, na + (a + 1) % na, 2 * na) for a in range(na)]
        if e < 0: f = [tuple(reversed(x)) for x in f]
        put(q, f, lambda p, i: burnt(p, mixc((.42, .28, .155), (.21, .125, .065), (.8 if i < na else .35 if i < 2 * na else .9) * (.6 + .5 * abs(fr(p, 90)))), .8 if i % 5 == 0 else .15, seed))
def lump(at, r, sub, rough, col, sq=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); s = R.uniform(0, 90); rot = Matrix.Rotation(R.uniform(0, 6), 3, 'Z') @ Matrix.Rotation(R.uniform(0, 6), 3, 'X'); vs = []
    for v in bm.verts: d = 1 + rough * noise.noise(v.co * 1.5 + Vector((s, 0, 0))) + rough * .45 * noise.noise(v.co * 3.7 + Vector((0, s, 0))); w = rot @ (v.co * d * r); vs.append(Vector((w.x * sq[0], w.y * sq[1], w.z * sq[2])) + Vector(at))
    bm.verts.index_update(); put(vs, [tuple(v.index for v in f.verts) for f in bm.faces], col); bm.free()
# ash: a low heap, blacker at the rim, embers near the middle
nr, na = 11, 34; vs = [Vector((0, 0, .058))] + [Vector((math.cos(a) * r, math.sin(a) * r, max(-.006, .058 * max(0, 1 - r / .47) ** .8 * (1 + .5 * noise.noise(Vector((math.cos(a) * r * 22, math.sin(a) * r * 22, 3)))) - (.006 if i == nr else 0)))) for i in range(1, nr + 1) for a, r in ((k / na * 2 * pi, i / nr * (.46 + .05 * noise.noise(Vector((math.cos(k / na * 2 * pi) * 2, math.sin(k / na * 2 * pi) * 2, 7))))) for k in range(na))]
fs = [(0, 1 + a, 1 + (a + 1) % na) for a in range(na)] + [(1 + i * na + a, 1 + (i + 1) * na + a, 1 + (i + 1) * na + (a + 1) % na, 1 + i * na + (a + 1) % na) for i in range(nr - 1) for a in range(na)]
put(vs, fs, lambda p, i: (*mixc(mixc((.26, .245, .23), (.05, .045, .042), sm(.0, .5, fr(p, 26))), (.030, .026, .024), sm(.30, .46, p.xy.length)), sm(.24, .05, p.xy.length) * sm(.05, .4, fr(p, 40)) * .9))
for k in range(26): a, r = R.uniform(0, 6.28), abs(R.gauss(0, .13)); s = R.uniform(.013, .028); lump((math.cos(a) * r, math.sin(a) * r, .055 + s * .3 - r * .12), s, 2 if s > .021 else 1, .5, lambda p, i, r=r: (*mixc((.014, .013, .013), (.26, .25, .24), sm(.0, .5, fr(p, 80)) * .7), sm(.30, .06, r) * sm(.35, -.25, fr(p, 60))))
def lean(a, tilt, out, h, L, r, split, seed): log(L, r, Matrix.Translation((math.cos(a) * out, math.sin(a) * out, h)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(-tilt, 4, 'Y') @ Matrix.Rotation(R.uniform(0, 6.28), 4, 'Z'), split, seed)
for k in range(5): a = k / 5 * 2 * pi + R.uniform(-.14, .14); lean(a, 1.36 + R.uniform(-.05, .05), .245, .085, R.uniform(.42, .52), R.uniform(.036, .046), k % 2 == 0, 3 + k * 5.1)      # lying, the inner ends on the coals
for k in range(5): a = (k + .5) / 5 * 2 * pi + R.uniform(-.12, .12); lean(a, .70 + R.uniform(-.07, .07), .125, .20, R.uniform(.40, .48), R.uniform(.027, .036), k % 2 == 1, 40 + k * 7.3)      # leaning together over them
for k in range(11): a = k / 11 * 2 * pi + R.uniform(-.06, .06); s = R.uniform(.062, .088); lump((math.cos(a) * .545, math.sin(a) * .545, s * .42), s, 3 if s > .078 else 2, .42, lambda p, i, a=a, g=R.uniform(.8, 1.2): (*mixc([c * g * (1 + .5 * fr(p, 30)) for c in (.20, .175, .15)], (.022, .020, .019), sm(.565, .47, p.xy.length) * .85), 0), (1.15, .95, .74))
T = [t for f in F for t in ([f] if len(f) == 3 else [(f[0], f[1], f[2]), (f[0], f[2], f[3])])]; P = np.array(V); assert np.abs(P).max() < 1.09 and len(P) < 65536
P = np.c_[P[:, 0], P[:, 2], -P[:, 1], np.zeros(len(P))]; K = np.array(C); K[:, :3] = np.sqrt(np.clip(K[:, :3], 0, 1)); b = struct.pack('<II', len(P), len(T)) + np.round(P * 30000).astype('<i2').tobytes() + np.round(np.clip(K, 0, 1) * 255).astype('u1').tobytes() + np.array(T, '<u2').tobytes()
open(f'{OUT}/bonfire.bin', 'wb').write(gzip.compress(b, 9, mtime=0)); print(len(P), 'corners', len(T), 'triangles', len(gzip.compress(b, 9)) // 1024, 'KB')
