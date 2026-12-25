"""Small machined shapes for the packs of props: plates cut from a side view, turned pieces, pipes. Colours are kept per vertex.
y is up, z the long axis, x to the side; new(name) starts a mesh and save(path) writes them all as one pack."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bmesh
from mathutils import Vector
scene = reset(); PARTS = {}; cur = None
B = lambda x, y, z: (x, -z, y)
def new(n):
    global cur; cur = PARTS[n] = []
def keep(bm, col, rough, metal, ang=.6, bevel=0, seg=2):
    if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .5], offset=bevel, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=ang)
    o = bpy.data.objects.new('p', me); scene.collection.objects.link(o)
    if bevel: o.modifiers.new('n', 'WEIGHTED_NORMAL').keep_sharp = True
    cur.append((o, col, rough, metal))
def plate(prof, w, col, rough=.4, metal=0, x=0, bevel=.0015, seg=2):
    """a side view [(z, y)…] cut out of a plate w thick"""
    bm = bmesh.new(); a = [bm.verts.new(B(x - w / 2, y, z)) for z, y in prof]; b = [bm.verts.new(B(x + w / 2, y, z)) for z, y in prof]; n = len(prof); bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    keep(bm, col, rough, metal, bevel=bevel, seg=seg)
def box(x0, x1, y0, y1, z0, z1, col, rough=.4, metal=0, bevel=.0015): plate([(z0, y0), (z1, y0), (z1, y1), (z0, y1)], x1 - x0, col, rough, metal, (x0 + x1) / 2, bevel)
def turned(prof, col, rough=.4, metal=0, p=(0, 0, 0), d=(0, 0, 1), seg=16, squash=1):
    """a turned piece: [(distance along d, radius)…]"""
    D = Vector(B(*d)).normalized(); P = Vector(B(*p)); u = D.orthogonal().normalized(); w = D.cross(u); bm = bmesh.new(); R = []
    for t, r in prof: R.append([bm.verts.new(P + D * t + (u * math.cos(k / seg * math.tau) + w * math.sin(k / seg * math.tau) * squash) * max(r, 1e-4)) for k in range(seg)])
    for a, b in zip(R, R[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(R[0]); bm.faces.new(R[-1][::-1]); keep(bm, col, rough, metal, .7)
def pipe(pts, r, col, rough=.5, metal=0, seg=8):
    for a, b in zip(pts, pts[1:]): d = [q - p for p, q in zip(a, b)]; L = math.dist(a, b); turned([(0, r), (L, r)], col, rough, metal, a, d, seg)
def loft(rings, col, rough=.5, metal=0, bevel=0, ang=.6):
    """a skin over rings of points [(x, y, z)…], closed at both ends"""
    bm = bmesh.new(); R = [[bm.verts.new(B(*p)) for p in r] for r in rings]; n = len(R[0])
    for a, b in zip(R, R[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bm.faces.new(R[0]); bm.faces.new(R[-1][::-1]); keep(bm, col, rough, metal, ang, bevel)
def block(c, half, col, rough=.5, metal=0, yaw=0, tilt=0, bevel=.008, seg=1):
    """a box at c, turned about y (yaw) and then leaning back about its own x (tilt)"""
    cy, sy, ct, st = math.cos(yaw), math.sin(yaw), math.cos(tilt), math.sin(tilt); bm = bmesh.new(); V = []
    for sz in (-1, 1):
        for sx, s_y in ((-1, -1), (1, -1), (1, 1), (-1, 1)): x, y, z = sx * half[0], s_y * half[1], sz * half[2]; y, z = y * ct + z * st, z * ct - y * st; V.append(bm.verts.new(B(c[0] + x * cy + z * sy, c[1] + y, c[2] - x * sy + z * cy)))
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([V[q] for q in f])
    keep(bm, col, rough, metal, bevel=bevel, seg=seg)
def save(path):
    pack = {}
    for n, L in PARTS.items():
        P, N, C, La, I = [], [], [], [], []; k = 0
        for o, col, rough, metal in L: a = mesh_arrays(o); P.append(game_axes(a['pos'])); N.append(game_axes(a['nrm'])); m = len(a['pos']); C.append(np.tile([*[v ** .5 for v in srgb(col)], rough], (m, 1))); La.append(np.full(m, round(metal * 100))); I.append(a['idx'] + k); k += m
        pack[n] = dict(pos=np.concatenate(P), nrm=np.concatenate(N), col=np.concatenate(C), layer=np.concatenate(La), idx=np.concatenate(I)); print(n, k, 'verts', len(pack[n]['idx']) // 3, 'tris', 'size', np.round(np.ptp(pack[n]['pos'], 0), 3))
    print('bytes', write_pack(path, pack)); return pack
