"""Fighting with weapons: sword, shield and hit clips of Quaternius' Universal Animation Library 1 and 2 (CC0) put on the game's skeleton.
UAL=<folder with UAL1.glb, UAL2.glb> python arms.py <people dir> <out dir>      -> arms.json, arms.bin, same layout as clips.json, clips.bin (motion.py)"""
import sys, os, json, struct, gzip
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motion as Mo
from scipy.spatial.transform import Rotation as Rot, Slerp
NAME = dict(pelvis='pelvis', spine1='spine_01', spine2='spine_02', spine3='spine_03', neck='neck_01', head='Head', **{b + s: n + '_' + s.lower() for s in 'LR' for b, n in (('clav', 'clavicle'), ('arm', 'upperarm'), ('fore', 'lowerarm'), ('hand', 'hand'), ('thigh', 'thigh'), ('calf', 'calf'), ('foot', 'foot'), ('ball', 'ball'))})
class Lib:
    def __init__(s, f):
        b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.g = json.loads(b[20:20 + n]); s.b = b[28 + n:]; s.N = s.g['nodes']; s.par = {c: i for i, x in enumerate(s.N) for c in x.get('children', [])}; s.id = {x.get('name'): i for i, x in enumerate(s.N)}; s.an = {a['name']: a for a in s.g['animations']}
        s.order = []; [s.visit(i) for i in range(len(s.N)) if i not in s.par]; sk = s.g['skins'][0]; B = s.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); s.bind = {j: np.linalg.inv(m) for j, m in zip(sk['joints'], B)}
    def visit(s, i): s.order.append(i); [s.visit(c) for c in s.N[i].get('children', [])]
    def acc(s, i):
        a = s.g['accessors'][i]; v = s.g['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; t = {5126: '<f4', 5123: '<u2', 5122: '<i2', 5121: 'u1'}[a['componentType']]; d = np.frombuffer(s.b, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).astype(float).reshape(-1, k)
        return d / {'<i2': 32767, '<u2': 65535, 'u1': 255}[t] if a.get('normalized') else d
    def world(s, name, fps=120):
        """-> turns and places of every node in the world, fps times a second"""
        ch = {}; end = 0
        for c in s.an[name]['channels']: q = s.an[name]['samplers'][c['sampler']]; t = s.acc(q['input'])[:, 0]; ch[(c['target']['node'], c['target']['path'])] = (t, s.acc(q['output'])); end = max(end, t[-1])
        T = np.arange(int(end * fps) + 1) / fps; R, X, Sc = {}, {}, {}
        for i in s.order:
            n = s.N[i]; q = ch.get((i, 'rotation')); p = ch.get((i, 'translation'))
            if q and len(q[0]) > 1: r = Slerp(q[0], Rot.from_quat(q[1]))(np.clip(T, q[0][0], q[0][-1])).as_matrix()
            else: r = np.tile(Rot.from_quat(q[1][0] if q else n.get('rotation', [0, 0, 0, 1])).as_matrix(), (len(T), 1, 1))
            x = np.stack([np.interp(T, p[0], p[1][:, k]) for k in range(3)], 1) if p else np.tile(np.array(n.get('translation', [0, 0, 0]), float), (len(T), 1)); sc = np.array(n.get('scale', [1, 1, 1]), float)[0]; u = s.par.get(i)
            if u is None: R[i], X[i], Sc[i] = r, x, sc
            else: R[i] = R[u] @ r; X[i] = X[u] + (R[u] @ x[:, :, None])[:, :, 0] * Sc[u]; Sc[i] = Sc[u] * sc
        return R, X
def retarget(rig, lib, name):
    R, X = lib.world(name); J = lambda n: lib.id[n]; B = {n: lib.bind[J(n)] for n in lib.id if n and J(n) in lib.bind}; r = rig.J; S = np.zeros((len(next(iter(R.values()))), len(Mo.BONES), 3, 3)); unit = Mo.unit
    def turn(m): m = m[:3, :3]; return m / np.linalg.norm(m, axis=0)
    def frame(a, b): z = unit(a); y = unit(b - z * (b @ z)); return np.stack([np.cross(y, z), y, z], 1)
    for i, b in enumerate(Mo.BONES):
        n = NAME[b]; A = np.eye(3); s_ = b[-1]; d = lambda p, q: B[q][:3, 3] - B[p][:3, 3]; l = '_' + s_.lower()
        if b[:-1] == 'hand': A = frame(d('hand' + l, 'middle_01' + l), d('hand' + l, 'thumb_01' + l)) @ frame(r['fingA' + s_] - r['hand' + s_], r['thumb' + s_] - r['hand' + s_]).T
        elif b[:-1] in ('arm', 'fore', 'thigh', 'calf') and s_ in 'LR':
            k = b[:-1]; o = {'arm': ('arm0', 'fore0'), 'fore': ('fore0', 'hand'), 'thigh': ('thigh0', 'calf'), 'calf': ('calf', 'foot')}[k]; t = {'arm': ('upperarm', 'lowerarm'), 'fore': ('lowerarm', 'hand'), 'thigh': ('thigh', 'calf'), 'calf': ('calf', 'foot')}[k]; A = Mo.between(r[o[1] + s_] - r[o[0] + s_], d(t[0] + l, t[1] + l))
        S[:, i] = R[J(n)] @ turn(B[n]).T @ A
    hip = (X[J('thigh_l')] + X[J('thigh_r')]) / 2; rest = (B['thigh_l'][1, 3] + B['thigh_r'][1, 3]) / 2; return S, hip * rig.leg / rest
# name: (library, clip, from, blow, to) in seconds; no blow = loop or plain movement

def make(rig, L, k, v):
    f, n, a, hit, b, *o = v; S, h = retarget(rig, L[f], n); i, j = int(a * 120), min(len(S) - 1, int(b * 120)); S, h = S[i:j + 1], h[i:j + 1].copy(); h[:, [0, 2]] -= h[:1, [0, 2]]; h = Mo.ground(rig, S, h) if not (o and o[0] == 'floor') else Mo.floor(rig, S, h); Q = Mo.quats(Mo.local(S)); m = max(6, round((j - i) / 120 * 30)); q, h = Mo.at(Q, h, np.arange(m + 1) / m * (j - i)); return dict(q=q, h=h, dur=(j - i) / 120, hit=None if hit is None else (hit - a) / (b - a), loop=bool(o and o[0] == 'loop'))

if __name__ == '__main__':
    from arms_cuts import CUTS
    rig = Mo.Rig(sys.argv[1] + '/heros.npz'); L = {k: Lib(f"{os.environ['UAL']}/{k}.glb") for k in ('UAL1', 'UAL2')}; blob, meta = bytearray(), {}
    for k, v in CUTS.items():
        c = make(rig, L, k, v) if v[0] in L else Mo.action(rig, v[1], *v[2:5], **(v[5] if len(v) > 5 else {})); q = np.round(c['q'] * 32767).astype('<i2'); h = np.round(c['h'] / rig.leg * 8192).astype('<i2'); meta[k] = dict(n=len(q), o=len(blob), dur=round(c['dur'], 3), **({'loop': 1} if c['loop'] else {}), **({'hit': round(c['hit'], 3)} if c['hit'] is not None else {})); blob += np.concatenate([h, q.reshape(len(q), -1)], 1).astype('<i2').tobytes(); print(k, meta[k])
    json.dump(dict(clips=meta), open(sys.argv[2] + '/arms.json', 'w'), separators=(',', ':')); open(sys.argv[2] + '/arms.bin', 'wb').write(gzip.compress(bytes(blob), 9)); print('bytes', len(blob))
