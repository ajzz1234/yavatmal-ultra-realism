"""Movements out of other libraries, put on the game's skeleton (glTF files, unpacked: no compressed buffers).
 - climbing: Mesh2Motion, animations CC0, github.com/Mesh2Motion/mesh2motion-app. One file for each movement and a rest pose
 - getting about: Microsoft Rocketbox, MIT, by way of the clips of "Kanpur: Bhaukaal City", github.com/siddhanthkapoor/kanpur-game. One file, many movements; the rest pose is the skeleton itself"""
import sys, os, json, struct
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motion as M
from scipy.spatial.transform import Rotation as Rot, Slerp
M2M = dict(pelvis='pelvis', spine1='spine_01', spine2='spine_02', spine3='spine_03', neck='neck_01', head='head', **{b + s: n + '_' + s.lower() for s in 'LR' for b, n in (('clav', 'clavicle'), ('arm', 'upperarm'), ('fore', 'lowerarm'), ('hand', 'hand'), ('thigh', 'thigh'), ('calf', 'calf'), ('foot', 'foot'), ('ball', 'ball'))})
ROCKET = dict(pelvis='Hips', spine1='Spine', spine2='Spine1', spine3='Spine2', neck='Neck', head='Head', **{b + s: s + '_' + n for s in 'LR' for b, n in (('clav', 'Clavicle'), ('arm', 'UpperArm'), ('fore', 'Forearm'), ('hand', 'Hand'), ('thigh', 'Thigh'), ('calf', 'Calf'), ('foot', 'Foot'), ('ball', 'Toe'))})
def read(path, clip=None):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; t, g = {5126: ('<f4', 1), 5122: ('<i2', 1 / 32767)}[a['componentType']]; w = np.dtype(t).itemsize; st = v.get('byteStride', w * k); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.stack([np.frombuffer(B, t, k, o + i * st) for i in range(a['count'])]).astype(float) * g
    N = j['nodes']; par = [-1] * len(N)
    for i, x in enumerate(N):
        for c in x.get('children', []): par[c] = i
    an = next(a for a in j['animations'] if clip in (None, a.get('name'))); ch = {}
    for c in an['channels']: s = an['samplers'][c['sampler']]; ch[c['target']['node'], c['target']['path']] = (acc(s['input'])[:, 0], acc(s['output']), s.get('interpolation', 'LINEAR'))
    return N, par, ch
def pose(path, fps=60, still=False, clip=None):
    """-> names, world turns R (frames, joints, 3, 3), places X, frames a second"""
    N, par, ch = read(path, clip)
    if still and clip is None and path.endswith('clips.glb'): ch = {(0, 'none'): (np.zeros(1), np.zeros((1, 4)), '')}
    T = 0 if still else max(v[0][-1] for v in ch.values()); t0 = 0 if still else min(v[0][0] for v in ch.values()); t = np.arange(0, T - t0 + 1e-6, 1 / fps) + t0; n = len(t); R = np.zeros((n, len(N), 3, 3)); X = np.zeros((n, len(N), 3)); done = set()
    def go(i):
        if i in done: return
        p = par[i]; x = N[i]
        if p >= 0: go(p)
        q = np.tile(np.array(x.get('rotation', [0, 0, 0, 1.]), float), (n, 1)); d = np.tile(np.array(x.get('translation', [0, 0, 0.]), float), (n, 1)); s = np.array(x.get('scale', [1, 1, 1.]), float)
        if (i, 'rotation') in ch: a, v, _ = ch[i, 'rotation']; q = Rot.from_quat(v[:1].repeat(n, 0)).as_quat() if len(a) < 2 or still else Slerp(a, Rot.from_quat(v))(np.clip(t, a[0], a[-1])).as_quat()
        if (i, 'translation') in ch: a, v, _ = ch[i, 'translation']; d = np.stack([np.interp(t, a, v[:, k]) for k in range(3)], 1)
        L = Rot.from_quat(q).as_matrix()
        if p < 0: R[:, i] = L; X[:, i] = d
        else: R[:, i] = R[:, p] @ L; X[:, i] = X[:, p] + (R[:, p] @ (d * SC[p])[:, :, None])[:, :, 0]
        SC[i] = (SC[p] if p >= 0 else 1) * s.mean(); done.add(i)
    SC = {}; [go(i) for i in range(len(N))]; return [x.get('name') for x in N], R, X
def retarget(rig, folder, name, fps=60):
    """-> S skin turns, hips, joints P of the source (scaled), names. folder: the folder of single files, or the one file with all the clips"""
    one = folder.endswith('.glb'); SRC = ROCKET if one else M2M; tip = 'Fingers' if one else 'middle_01'; ref = {x: SRC[x + 'L'].replace('L_', '', 1) if one else SRC[x + 'L'][:-2] for x in ('arm', 'fore', 'hand', 'thigh', 'calf', 'foot')}; side = (lambda n, s: s + '_' + n) if one else (lambda n, s: n + '_' + s.lower())
    nm, R0, X0 = pose(folder if one else f'{folder}/rest-pose.glb', still=True); nm2, R, X = pose(folder, fps, clip=name) if one else pose(f'{folder}/{name}.glb', fps); I = {k: i for i, k in enumerate(nm)}; J = {k: i for i, k in enumerate(nm2)}; r = rig.J
    if one: F = np.diag([-1., 1, -1]); R0, R, X0, X = F @ R0, F @ R, X0 @ F, X @ F      # that skeleton looks the other way
    S = np.zeros((len(R), len(M.BONES), 3, 3)); T = X0[0]
    for i, b in enumerate(M.BONES):
        A = np.eye(3)
        for s in 'LR':
            seg = {'arm' + s: ('arm0' + s, 'fore0' + s, 'arm', 'fore'), 'fore' + s: ('fore0' + s, 'hand' + s, 'fore', 'hand'), 'hand' + s: ('hand' + s, 'fingA' + s, 'hand', None), 'thigh' + s: ('thigh0' + s, 'calf' + s, 'thigh', 'calf'), 'calf' + s: ('calf' + s, 'foot' + s, 'calf', 'foot')}.get(b)
            if seg: A = M.between(r[seg[1]] - r[seg[0]], T[I[side(ref[seg[3]] if seg[3] else tip, s)]] - T[I[side(ref[seg[2]], s)]])
        S[:, i] = R[:, J[SRC[b]]] @ R0[0, I[SRC[b]]].T @ A
    t = [side(ref['thigh'], s) for s in 'LR']; k = rig.leg / ((T[I[t[0]], 1] + T[I[t[1]], 1]) / 2 - min(T[:, 1])); hip = (X[:, J[t[0]]] + X[:, J[t[1]]]) / 2 * k; return S, hip, X * k, J, k
