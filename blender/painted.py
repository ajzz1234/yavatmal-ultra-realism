"""Things in colours per vertex with painted parts from one sheet: the drawing tools and the packing shared by events.py and story.py.
A script sets SHEET (width, height) and CELL (name: x, y, w, h on the sheet), draws with name(…) and ends with finish(pack name, sheet name)."""
from shapes import *
import shapes
from mathutils.bvhtree import BVHTree
WORK, OUT = sys.argv[1:3]; PIC = {}; SHEET = [1024., 1280.]; CELL = {}
NIGHT, ALWAYS, CLOTH, CHASE = 1.10, 1.20, 1.03, 1.12      # a layer above 1: it glows at night, or always; cloth with light behind it; bulbs that run after each other
def name(n): new(n); PIC[n] = []
def pic(cell, P, layer=0, rough=.75, two=True, rep=1, col=(1, 1, 1)):
    "a picture on a net of points P[rows from the top][columns from the left as seen from the front]"
    P = np.array(P, float); a, b = P.shape[:2]; x, y, w, h = CELL[cell]; du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0); N = np.cross(dv, du); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
    for r in range(rep):
        c0, c1 = round(r * (b - 1) / rep), round((r + 1) * (b - 1) / rep) + 1; Q, M = P[:, c0:c1], N[:, c0:c1]; n = c1 - c0; u = (x + 2 + np.linspace(0, 1, n) * (w - 4)) / SHEET[0]; v = (y + 2 + np.linspace(0, 1, a) * (h - 4)) / SHEET[1]; uv = np.stack(np.broadcast_arrays(u[None], v[:, None]), -1)
        I = [[(i * n + j, (i + 1) * n + j, i * n + j + 1), (i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1)] for i in range(a - 1) for j in range(n - 1)]; I = np.array(I).reshape(-1, 3)
        for s in ((1, -1) if two else (1,)): PIC[list(PARTS)[-1]].append((Q.reshape(-1, 3) + M.reshape(-1, 3) * .002 * s, M.reshape(-1, 3) * s, uv.reshape(-1, 2), I if s > 0 else I[:, ::-1], rough, layer, col))
def flat(cell, x0, x1, y0, y1, z, n=2, m=2, sag=0., face=1, **k):
    "a board across x, seen from +z (face 1) or from -z"
    pic(cell, [[(x0 + (x1 - x0) * (u if face > 0 else 1 - u), y1 + (y0 - y1) * v - sag * math.sin(math.pi * u), z) for u in np.linspace(0, 1, n)] for v in np.linspace(0, 1, m)], **k)
def side(cell, z0, z1, y0, y1, x, face=1, **k): pic(cell, [[(x, y1 + (y0 - y1) * v, (z1 + (z0 - z1) * u) if face > 0 else (z0 + (z1 - z0) * u)) for u in (0, 1)] for v in (0, 1)], **k)
def ball(p, r, col, rough=.5, metal=0, seg=12, k=1, squash=1): n = max(4, seg // 2); turned([(r * k * (1 - math.cos(math.pi * i / n)), r * math.sin(math.pi * i / n)) for i in range(n + 1)], col, rough, metal, (p[0], p[1] - r * k, p[2]), (0, 1, 0), seg, squash)
def garland(P, r=.045, seg=6, n=4):
    "marigolds on a string along P"
    P = np.array(P, float); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.array([0, 1., 0]) if abs(t[0][1]) < .9 else np.array([1., 0, 0]); a = np.cross(t[0], up); rows = []
    for p, d in zip(P, t): a = a - d * (a @ d); a /= np.linalg.norm(a); b = np.cross(d, a); q = r * (1 + .18 * math.sin(len(rows) * 2.4)); rows.append([p + (a * math.cos(w) + b * math.sin(w)) * q for w in np.linspace(0, math.tau, seg + 1)])
    pic('garland', np.array(rows).transpose(1, 0, 2), two=False, rough=.9, rep=max(1, len(P) // n))
def pack():
    out = {}
    for n, L in PARTS.items():
        P, N, C, La, U, I = [], [], [], [], [], []; k = 0
        for o, col, rough, metal in L: a = mesh_arrays(o); P.append(game_axes(a['pos'])); N.append(game_axes(a['nrm'])); m = len(a['pos']); C.append(np.tile([*[v ** .5 for v in srgb(col)], rough], (m, 1))); La.append(np.full(m, round(metal * 100))); U.append(np.tile([10 / SHEET[0], 10 / SHEET[1]], (m, 1))); I.append(a['idx'] + k); k += m
        for p, nn, uv, i, rough, layer, col in PIC[n]: m = len(p); P.append(p); N.append(nn); C.append(np.column_stack([col, np.full(m, rough)]) if np.ndim(col) == 2 else np.tile([*col, rough], (m, 1))); La.append(np.full(m, round(layer * 100))); U.append(uv); I.append(i + k); k += m
        out[n] = dict(pos=np.concatenate(P), nrm=np.concatenate(N), col=np.concatenate(C), layer=np.concatenate(La), uv=np.concatenate(U), idx=np.concatenate([np.asarray(i).reshape(-1, 3) for i in I])); assert np.isfinite(out[n]['pos']).all() and np.isfinite(out[n]['nrm']).all(), n; print(n, k, 'verts', len(out[n]['idx']), 'tris', np.round(np.ptp(out[n]['pos'], 0), 2), flush=True)
    return out
def finish(nm, sheet):
    import gzip as gz; M_ = pack()
    if len(sys.argv) < 4:
        print(write_pack(f'{WORK}/{nm}', M_)); open(f'{OUT}/models/{nm}.bin.gz', 'wb').write(gz.compress(open(f'{WORK}/{nm}.bin', 'rb').read(), 9)); open(f'{OUT}/models/{nm}.json', 'w').write(open(f'{WORK}/{nm}.json').read())
        from PIL import Image; Image.open(f'{WORK}/{nm}.png').convert('RGB').save(f'{OUT}/tex/{sheet}.webp', quality=90, method=6); print('gz', os.path.getsize(f'{OUT}/models/{nm}.bin.gz'), 'sheet', os.path.getsize(f'{OUT}/tex/{sheet}.webp'))
    else:
        from common import cycles; sc = reset(); im = bpy.data.images.load(f'{WORK}/{nm}.png'); want = sys.argv[4].split(',') if len(sys.argv) > 4 else list(M_); x0 = 0
        for n in want:
            m = M_[n]; p = m['pos']; me = bpy.data.meshes.new(n); me.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).tolist(), [], m['idx'].tolist()); uvl = me.uv_layers.new(name='UVMap'); vi = m['idx'].ravel(); uv = m['uv'][vi].copy(); uv[:, 1] = 1 - uv[:, 1]; uvl.data.foreach_set('uv', uv.ravel()); ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([m['col'][:, :3] ** 2, np.ones((len(p), 1))], 1).ravel()); la = me.attributes.new('l', 'FLOAT', 'POINT'); la.data.foreach_set('value', (m['layer'] > 100).astype(float)); nn = m['nrm']; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(np.stack([nn[:, 0], -nn[:, 2], nn[:, 1]], 1).tolist()); w = np.ptp(p[:, 0])
            o = bpy.data.objects.new(n, me); o.location = (x0 - p[:, 0].min(), 0, -min(0, p[:, 1].min())); x0 += w + .5; sc.collection.objects.link(o); mt = bpy.data.materials.new(n); mt.use_nodes = True; nt = mt.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'c'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; nt.links.new(t.outputs[0], mx.inputs[6]); nt.links.new(c.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs['Base Color']); nt.links.new(mx.outputs[2], b.inputs['Emission Color']); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'l'; nt.links.new(at.outputs['Fac'], b.inputs['Emission Strength']); b.inputs['Roughness'].default_value = .5; me.materials.append(mt)
        bpy.ops.mesh.primitive_plane_add(size=300); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6; s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3.2; s.data.angle = .02; s.rotation_euler = (.8, .2, -.5); sc.collection.objects.link(s)
        H = max(np.ptp(M_[n]['pos'][:, 1]) for n in want); c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.lens = 50; D = max(x0 * 1.45, H * 2.6 + 1); c.location = (x0 / 2 + D * .22, -D, H * .62 + D * .12); d = Vector((x0 / 2, 0, H * .45)) - c.location; c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(c); sc.camera = c; cycles(sc, 24, 1200, 560, True, 4); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.filepath = sys.argv[3]; bpy.ops.render.render(write_still=True)
