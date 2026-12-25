"""Shared helpers for the Blender scripts. Game axes: x = west, y = up, z = north. Blender: X = x, Y = -z, Z = y, which the glTF exporter
turns back into exactly the game's axes."""
import bpy, math, random, json, os
import numpy as np

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene

def srgb(h):
    if isinstance(h, str):
        h = h.lstrip('#'); h = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in h]

class MeshB:
    """a small mesh builder: boxes, tubes and quads with a material per face"""
    def __init__(s): s.v, s.f, s.m, s.uv = [], [], [], []
    def quad(s, pts, mat, uv=None):
        o = len(s.v); s.v += [tuple(p) for p in pts]; s.f.append(tuple(range(o, o + len(pts)))); s.m.append(mat); s.uv.append(uv)
    def box(s, x0, x1, y0, y1, z0, z1, mat, skip=''):
        # faces named by the side they look to: F front (-Y), B back, L -X, R +X, T top, D down
        a = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        for k, i in (('F', (0, 1, 5, 4)), ('B', (2, 3, 7, 6)), ('L', (3, 0, 4, 7)), ('R', (1, 2, 6, 5)), ('T', (4, 5, 6, 7)), ('D', (3, 2, 1, 0))):
            if k not in skip: s.quad([a[j] for j in i], mat)
    def tube(s, p0, p1, r, mat, seg=8, r1=None, caps=True):
        from mathutils import Vector
        a, b = Vector(p0), Vector(p1); d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); r1 = r if r1 is None else r1
        A = [a + (u * math.cos(t) + w * math.sin(t)) * r for t in [k / seg * math.tau for k in range(seg)]]
        B = [b + (u * math.cos(t) + w * math.sin(t)) * r1 for t in [k / seg * math.tau for k in range(seg)]]
        for k in range(seg): q = (k + 1) % seg; s.quad([A[k], A[q], B[q], B[k]], mat)
        if caps: s.quad(A[::-1], mat); s.quad(B, mat)
    def sphere(s, c, rx, ry, rz, mat, seg=12, rings=8):
        P = lambda i, j: (c[0] + rx * math.cos(-math.pi / 2 + j / rings * math.pi) * math.cos(i / seg * math.tau), c[1] + ry * math.cos(-math.pi / 2 + j / rings * math.pi) * math.sin(i / seg * math.tau), c[2] + rz * math.sin(-math.pi / 2 + j / rings * math.pi))
        for j in range(rings):
            for i in range(seg): s.quad([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], mat)
    def add(s, o, dx=0, dy=0, dz=0):
        n = len(s.v); s.v += [(x + dx, y + dy, z + dz) for x, y, z in o.v]; s.f += [tuple(i + n for i in f) for f in o.f]; s.m += o.m; s.uv += o.uv
    def build(s, name, mats, coll=None, smooth=False, merge=False):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); names = sorted(set(s.m)); idx = {n: i for i, n in enumerate(names)}
        for n in names: me.materials.append(mats[n])
        me.polygons.foreach_set('material_index', [idx[m] for m in s.m])
        if any(u is not None for u in s.uv):
            L = me.uv_layers.new(name='UVMap'); k = 0
            for u, f in zip(s.uv, s.f):
                for j in range(len(f)): L.data[k].uv = u[j] if u else (0, 0); k += 1
        if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.update()
        if merge:
            import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(ob); return ob

def cycles(sc, spp, w, h, denoise=False, bounces=4):
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp; sc.cycles.use_adaptive_sampling = False; sc.cycles.use_denoising = denoise
    sc.cycles.max_bounces = bounces; sc.cycles.diffuse_bounces = bounces; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
    sc.render.use_persistent_data = True

def export_glb(path, objs, **kw):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, **kw)

# ---- game-ready binary meshes: one .bin with a .json index (positions int16, normals int8, uvs uint16, colours uint8, indices uint16/32)
def game_axes(p): return np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)      # Blender -> game

def write_pack(path, meshes, meta=None):
    """meshes: {name: {pos: Nx3 (game axes), nrm: Nx3, uv: Nx2, col: Nx4 0..1, layer: N, idx: M}}"""
    out, man, off = [], {}, 0
    def put(a):
        nonlocal off
        b = a.tobytes(); b += b'\0' * (-len(b) % 4); out.append(b); o = off; off += len(b); return o
    for n, m in meshes.items():
        p = np.asarray(m['pos'], np.float32); lo, hi = p.min(0), p.max(0); c = (lo + hi) / 2; s = np.maximum((hi - lo) / 2, 1e-4)
        e = {'n': len(p), 'c': [round(float(v), 5) for v in c], 's': [round(float(v), 5) for v in s]}
        q = np.zeros((len(p), 4), np.int16); q[:, :3] = np.round((p - c) / s * 32767); q[:, 3] = m['layer'] if 'layer' in m else 0; e['pos'] = put(q)
        if 'nrm' in m: q = np.zeros((len(p), 4), np.int8); q[:, :3] = np.round(np.clip(m['nrm'], -1, 1) * 127); e['nrm'] = put(q)
        if 'uv' in m:
            u = np.asarray(m['uv'], np.float32); ul, uh = u.min(0), u.max(0); us = np.maximum(uh - ul, 1e-6); e['uvo'] = [float(v) for v in ul]; e['uvs'] = [float(v) for v in us]; e['uv'] = put(np.round((u - ul) / us * 65535).astype(np.uint16))
        if 'col' in m: e['col'] = put(np.round(np.clip(m['col'], 0, 1) * 255).astype(np.uint8))
        i = np.asarray(m['idx']).ravel(); big = len(p) > 65535; e['idx'] = put(i.astype(np.uint32 if big else np.uint16)); e['ni'] = len(i); e['i32'] = int(big); man[n] = e
    open(path + '.bin', 'wb').write(b''.join(out)); json.dump({'meshes': man, **(meta or {})}, open(path + '.json', 'w'), separators=(',', ':')); return off

def mesh_arrays(ob):
    """evaluated mesh as flat arrays with vertices split per corner only where uv/normal differ"""
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
    nl, nv, nt = len(me.loops), len(me.vertices), len(me.loop_triangles)
    co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); no = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3)
    uv = np.zeros(nl * 2, np.float32)
    if me.uv_layers: me.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2); tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); mi = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', mi)
    key = np.concatenate([vi[:, None], np.round(no * 60).astype(np.int32), np.round(uv * 4096).astype(np.int32)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    M = np.array(ob.matrix_world); P = co[vi[first]] @ M[:3, :3].T + M[:3, 3]; N = no[first] @ np.linalg.inv(M[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
    ev.to_mesh_clear(); return dict(pos=P, nrm=N, uv=uv[first], idx=inv.ravel()[tl], mat=np.repeat(mi, 1), mats=[m.name if m else '' for m in ob.data.materials])
