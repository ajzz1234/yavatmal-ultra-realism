"""The way people move: real recordings (Carnegie Mellon motion capture, Microsoft Rocketbox) put on the game's skeleton.   CMU=<clone> ROCKETBOX=<clips.glb, unpacked> python motion.py <people dir> <out dir>
Each clip holds, 30 times a second, the turn of 22 bones and the place of the hips. Walks and runs become seamless cycles that start on the left heel;
blows are cut so that the blow lands at a known moment; falls and get-ups keep their real path."""
import sys, os, json, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocap
from scipy.spatial.transform import Rotation as Rot
SRC = dict(pelvis='Hips', spine1='LowerBack', spine2='Spine', spine3='Spine1', neck='Neck1', head='Head', **{b + s[0]: s + n for s in ('Left', 'Right') for b, n in (('clav', 'Shoulder'), ('arm', 'Arm'), ('fore', 'ForeArm'), ('hand', 'Hand'), ('thigh', 'UpLeg'), ('calf', 'Leg'), ('foot', 'Foot'), ('ball', 'ToeBase'))})
BONES = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm', 'fore', 'hand')] + [b + s for s in 'LR' for b in ('thigh', 'calf', 'foot', 'ball')]
PAR = {'spine1': 'pelvis', 'spine2': 'spine1', 'spine3': 'spine2', 'neck': 'spine3', 'head': 'neck', **{b + s: p + (s if p not in ('spine3', 'pelvis') else '') for s in 'LR' for b, p in (('clav', 'spine3'), ('arm', 'clav'), ('fore', 'arm'), ('hand', 'fore'), ('thigh', 'pelvis'), ('calf', 'thigh'), ('foot', 'calf'), ('ball', 'foot'))}}
PB = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm0', 'arm1', 'fore0', 'fore1', 'hand', 'fingA', 'fingB', 'thumb')] + [b + s for s in 'LR' for b in ('thigh0', 'thigh1', 'calf', 'foot', 'ball')] + ['tail', 'tail2']
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def between(a, b):
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float)); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
class Rig:
    """the hero's rest skeleton"""
    def __init__(s, npz): z = np.load(npz); s.J = {b: z['rest'][i] for i, b in enumerate(PB)}; s.tips = z['tips']; s.H = float(z['H']); s.leg = s.J['thigh0L'][1]
def retarget(rig, name):
    """-> skin turns S (frames, bones, 3, 3) in the world, hips X, joints P, all at 120 frames a second"""
    nm, pa, R, X = mocap.load(name); J = {k: i for i, k in enumerate(nm)}; T = X[0]; r = rig.J; S = np.zeros((len(R), len(BONES), 3, 3)); d = lambda a, b: T[J[b]] - T[J[a]]
    for i, b in enumerate(BONES):
        A = np.eye(3)
        for s_, L in (('L', 'Left'), ('R', 'Right')):
            seg = {'arm' + s_: ('arm0' + s_, 'fore0' + s_, 'Arm', 'ForeArm'), 'fore' + s_: ('fore0' + s_, 'hand' + s_, 'ForeArm', 'Hand'), 'hand' + s_: ('hand' + s_, 'fingA' + s_, 'ForeArm', 'Hand'), 'thigh' + s_: ('thigh0' + s_, 'calf' + s_, 'UpLeg', 'Leg'), 'calf' + s_: ('calf' + s_, 'foot' + s_, 'Leg', 'Foot')}.get(b)
            if seg: A = between(r[seg[1]] - r[seg[0]], d(L + seg[2], L + seg[3]))
        S[:, i] = R[:, J[SRC[b]]] @ R[0, J[SRC[b]]].T @ A
    # the soles are flat when a foot stands still on the ground, whatever the first frame of the recording says
    for s_, L in (('L', 'Left'), ('R', 'Right')):
        for b in ('foot', 'ball'):
            p = X[:, J[L + 'ToeBase']]; v = np.linalg.norm(np.gradient(p, axis=0), axis=1) * 120; m = (v < .12) & (p[:, 1] < np.percentile(p[2:, 1], 12) + .03); m[:2] = False; i = BONES.index(b + s_)
            if m.sum() > 20: up = unit(S[m, i, 1].mean(0)); S[:, i] = S[:, i] @ between([0, 1, 0], up)
    k = rig.leg / ((T[J['LeftUpLeg'], 1] + T[J['RightUpLeg'], 1]) / 2 - min(T[:, 1]) + .01); hip = (X[:, J['LeftUpLeg']] + X[:, J['RightUpLeg']]) / 2; P = X * k; return S, hip * k, P, J, k
def yaw_of(S): f = S[:, 0, :, 2]; return np.unwrap(np.arctan2(f[:, 0], f[:, 2]))
Ry = lambda a: mocap.ry(np.asarray(a, float))
def fk(rig, S, hip):
    """joint places from skin turns: rest joints carried along the chain"""
    r = {b: rig.J[{'arm': 'arm0', 'fore': 'fore0', 'thigh': 'thigh0'}.get(b[:-1], b[:-1]) + b[-1] if b[-1] in 'LR' and b[:-1] in ('arm', 'fore', 'thigh') else b] for b in BONES}; c = (r['thighL'] + r['thighR']) / 2; O = {}; i = {b: k for k, b in enumerate(BONES)}
    O['pelvis'] = hip + (S[:, 0] @ (r['pelvis'] - c)[:, None])[:, :, 0]
    for b in BONES[1:]: p = PAR[b]; O[b] = O[p] + (S[:, i[p]] @ (r[b] - r[p])[:, None])[:, :, 0]
    for s in 'LR':
        O['toe' + s] = O['ball' + s] + (S[:, i['ball' + s]] @ (rig.tips[3 if s == 'L' else 4] * [1, 0, 1] - r['ball' + s] + [0, .004, 0])[:, None])[:, :, 0]; O['heel' + s] = O['foot' + s] + (S[:, i['foot' + s]] @ np.array([0, -r['foot' + s][1], -.045])[:, None])[:, :, 0]; O['sole' + s] = O['ball' + s] + (S[:, i['ball' + s]] @ np.array([0, -r['ball' + s][1], 0])[:, None])[:, :, 0]
        O['fist' + s] = O['hand' + s] + (S[:, i['hand' + s]] @ (rig.J['fingA' + s] - rig.J['hand' + s])[:, None])[:, :, 0]
    return O
def local(S):
    i = {b: k for k, b in enumerate(BONES)}; L = S.copy()
    for b in BONES[1:]: L[:, i[b]] = np.swapaxes(S[:, i[PAR[b]]], 1, 2) @ S[:, i[b]]
    return L
def quats(L): q = Rot.from_matrix(L.reshape(-1, 3, 3)).as_quat().reshape(L.shape[0], L.shape[1], 4); s = np.sign((q[1:] * q[:-1]).sum(-1)); s[s == 0] = 1; q[1:] *= np.cumprod(s, 0)[..., None]; return q
def nl(a, b, t): d = np.sign((a * b).sum(-1, keepdims=True)); return unit(a * (1 - t) + b * np.where(d == 0, 1, d) * t)
def at(q, hip, f):
    i = np.clip(np.floor(f).astype(int), 0, len(q) - 2); t = np.clip(f - i, 0, 1); return nl(q[i], q[i + 1], t[:, None, None]), hip[i] * (1 - t)[:, None] + hip[i + 1] * t[:, None]
def upright(rig, S, hip, face=None, turn=False):
    """turn the recording so that it faces +z (at a frame, on average, or along a direction), and take the slow turning out of a cycle"""
    y = yaw_of(S); a = -(face if face is not None else y.mean()) * np.ones(len(S))
    if turn: a = a - np.linspace(-.5, .5, len(S)) * (y[-1] - y[0])
    R = Ry(a); return R[:, None] @ S, (R @ (hip - hip[:1])[:, :, None])[:, :, 0] * [1, 1, 1] + hip[:1] * [0, 1, 0]
def ground(rig, S, hip, each=False):
    O = fk(rig, S, hip); low = np.min([O[k + s][:, 1] for s in 'LR' for k in ('toe', 'heel', 'sole')], 0); return hip - np.stack([low * 0, low if each else low * 0 + low.min(), low * 0], 1)
FPS = 30
def cycle(rig, name, a, b, tmin, tmax, k=.18):
    """the best seamless cycle in a stretch of walking"""
    S, hip, P, J, sc = retarget(rig, name); b = min(b, len(S) - 1); y = yaw_of(S); q0 = P - P[:, :1] * [1, 0, 1]; f = np.einsum('fij,fpj->fpi', Ry(-y), q0)[:, [J[x] for x in ('LeftFoot', 'RightFoot', 'LeftLeg', 'RightLeg', 'LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm', 'Head')]]; v = np.gradient(f, axis=0) * 12; g = np.concatenate([f, v], 1).reshape(len(f), -1); best = (9e9, 0, 0)
    for T in range(int(tmin * 120), int(tmax * 120)):
        if a + T >= b: break
        e = np.sqrt(((g[a:b - T] - g[a + T:b]) ** 2).sum(1)) + .35 * np.abs(y[a:b - T] - y[a + T:b]); d = np.linalg.norm((hip[a + T:b] - hip[a:b - T])[:, [0, 2]], axis=1); go_ = (hip[a + T:b] - hip[a:b - T]); al = np.arctan2(go_[:, 0], go_[:, 2]) - (y[a:b - T] + y[a + T:b]) / 2; e = e + (d < .2) * 9 + 1.5 * np.abs((al + math.pi) % math.tau - math.pi); i = e.argmin(); best = min(best, (e[i], a + i, T))
    e, i0, T = best; s = slice(i0, i0 + T + 1); m = int(T * k); m = min(m, i0); wide = slice(i0 - m, i0 + T + 1); S1, h1 = upright(rig, S[wide], hip[wide], None, True); go = h1[-1] - h1[m]; th = math.atan2(go[0], go[2]); S1 = Ry([-th])[:, None] @ S1; h1 = (Ry(-th) @ h1[:, :, None])[:, :, 0]; dist = float(np.hypot(*(h1[-1] - h1[m])[[0, 2]])); h1[:, 2] -= (np.arange(len(h1)) - m) / T * dist; Q = quats(local(S1)); w = np.linspace(0, 1, m + 1)[1:]; q, h = Q[m:].copy(), h1[m:].copy()
    if m: q[-m:] = nl(q[-m:], np.where((q[-m:] * Q[1:m + 1]).sum(-1, keepdims=True) < 0, -1, 1) * Q[1:m + 1], w[:, None, None]); h[-m:] = h[-m:] * (1 - w)[:, None] + h1[1:m + 1] * w[:, None]
    h[:, [0, 2]] -= h[:-1, [0, 2]].mean(0); q, h = q[:-1], h[:-1]; S2 = world(q); h = ground(rig, S2, h); O = fk(rig, S2, h); ph = int((O['heelL'][:, 2] - O['heelR'][:, 2]).argmax()); q, h = np.roll(q, -ph, 0), np.roll(h, -ph, 0); n = max(12, round(T / 120 * FPS)); f = np.arange(n) / n * T; q, h = at(np.concatenate([q, q[:1]]), np.concatenate([h, h[:1]]), f); return dict(q=q, h=h, loop=1, dur=T / 120, stride=dist / rig.leg, err=round(float(e), 3), src=(name, i0, i0 + T))
def world(q):
    L = Rot.from_quat(q.reshape(-1, 4)).as_matrix().reshape(q.shape[0], q.shape[1], 3, 3); S = L.copy(); i = {b: k for k, b in enumerate(BONES)}
    for b in BONES[1:]: S[:, i[b]] = S[:, i[PAR[b]]] @ L[:, i[b]]
    return S
def loop(rig, name, a, b, blend=.7, fps=15, face=None):
    """a stretch of standing or sitting, ends blended into each other"""
    S, hip, P, J, sc = retarget(rig, name); m = int(blend * 120); b = min(b, len(S) - 1); a = max(a, m + 1); S1, h1 = upright(rig, S[a - m:b + 1], hip[a - m:b + 1], face); h1[:, [0, 2]] -= h1[:, [0, 2]].mean(0); h1 = ground(rig, S1, h1); Q = quats(local(S1)); w = np.linspace(0, 1, m + 1)[1:]; w = w * w * (3 - 2 * w); q, h = Q[m:].copy(), h1[m:].copy(); q[-m:] = nl(q[-m:], Q[1:m + 1], w[:, None, None]); h[-m:] = h[-m:] * (1 - w)[:, None] + h1[1:m + 1] * w[:, None]; T = len(q) - 1; n = round(T / 120 * fps); q, h = at(q, h, np.arange(n) / n * T); return dict(q=q, h=h, loop=1, dur=T / 120, src=(name, a, b))
def action(rig, name, a, hit, b, aim=None, start=(0, 0), end=(0, 0), keep=False, face=None, slow=1):
    """a movement from a to b; `hit` is the moment of the blow, `aim` the limb that must point ahead at that moment"""
    S, hip, P, J, sc = retarget(rig, name); b = min(b, len(S) - 1); y = yaw_of(S)
    if aim: d = P[hit, J[aim]] - P[hit, 0]; fa = math.atan2(d[0], d[2])
    else: fa = y[face if face is not None else a]
    S1, h1 = upright(rig, S[a:b + 1], hip[a:b + 1], fa); n = b - a
    if not keep: t = np.linspace(0, 1, n + 1)[:, None]; h1[:, [0, 2]] -= h1[:1, [0, 2]] * (1 - t) + h1[-1:, [0, 2]] * t; h1[:, [0, 2]] += np.array(start) * (1 - t) + np.array(end) * t
    elif keep == 'end': h1[:, [0, 2]] -= h1[-1, [0, 2]]
    h1 = ground(rig, S1, h1) if not keep else floor(rig, S1, h1); Q = quats(local(S1)); m = max(6, round(n / 120 * FPS / slow)); q, h = at(Q, h1, np.arange(m + 1) / m * n); return dict(q=q, h=h, loop=0, dur=n / 120, hit=(hit - a) / n, src=(name, a, b))
def rocket(rig, name, fps=15):
    """a clip of the Rocketbox set: a cycle of steps as measured in locomotion.py, or a stretch of standing, sitting, talking"""
    import library, locomotion as Lo; src = os.environ['ROCKETBOX']
    if name.startswith(('walk', 'jog', 'run', 'sprint')): e = Lo.strides(rig, src, name, 32 if name.startswith('walk') else 24); return dict(q=e['q'], h=e['h'], loop=1, dur=e['dur'], stride=float(e['v'][0, 1]) * e['dur'] / rig.leg, src=('rocketbox', name, 0))
    S, h, *_ = library.retarget(rig, src, name, 120); T = len(h) - 1; h = ground(rig, S, h - h.mean(0) * [1, 0, 1]); n = round(T / 120 * fps); q, h = at(quats(local(S)), h, np.arange(n) / n * T); return dict(q=q, h=h, loop=1, dur=T / 120, src=('rocketbox', name, 0))
def back(c, dur): return {**c, 'q': c['q'][::-1][::3], 'h': c['h'][::-1][::3], 'dur': dur, 'hit': .8}      # going down on hands and knees is getting up, played backwards and faster
def floor(rig, S, h):
    """lying and falling people: nothing below the ground"""
    O = fk(rig, S, h); R = dict(pelvis=.095, spine2=.10, spine3=.11, head=-.02, foreL=.045, foreR=.045, handL=.03, handR=.03, fistL=.02, fistR=.02, calfL=.055, calfR=.055, heelL=0, heelR=0, toeL=0, toeR=0); low = np.min([O[k][:, 1] - r for k, r in R.items()], 0); k = 9; pad = np.pad(low, k, mode='edge'); low = np.convolve(pad, np.ones(2 * k + 1) / (2 * k + 1), 'valid'); return h - np.stack([low * 0, low, low * 0], 1)
def make(rig):
    A, L, C = lambda *a, **k: action(rig, *a, **k), lambda *a, **k: loop(rig, *a, **k), lambda *a, **k: cycle(rig, *a, **k); LH, RH, LF, RF = 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot'
    return {
        # getting about, standing, talking, sitting: the Rocketbox clips
        **{k: (lambda n=n: rocket(rig, n)) for k, n in dict(walk='walk', walk2='walk2', walkW='walk_f', walkW2='walk_f2', walkShy='walk_f_slow', swagger='walk_cool', cool2='walk_cool2', heavy='walk_tired', old='walk_old', fast='walk_fast', jog='run', run='sprint',
            idle='idle', idle2='idle2', idle3='idle3', idle4='idle_uncle', idleF='idle_f', look='look_around', phone='phone_text', call='phone', talk='talk', talk2='talk2', talkF='talk_f', angry='talk_angry', listen='listen', chai='chai', wave='wave', point='point', cheer='cheer', clap='clap', sit='sit_ground', sitC='sit_chair', dance='dance', give='give', take='take', write='write', handsup='hands_up', tray='carry_tray', excited='talk_excited', warm='warm_hands_stand').items()},
        # the wedding procession (an Indian dancer), the policeman on the crossing, the sweeper
        'dance2': lambda: L('94_10', 560, 1330, .4, 20), 'dance3': lambda: L('94_02', 150, 980, .4, 20), 'traffic': lambda: L('14_24', 110, 1000, .5, 12), 'sweep': lambda: L('13_23', 150, 820, .5, 15),
        'boss': lambda: C('104_44', 300, 900, .9, 1.6), 'march': lambda: C('138_02', 100, 2000, .8, 1.5),
        'guard': lambda: L('14_01', 140, 285, .35, 30), 'guard2': lambda: L('13_17', 100, 230, .3, 30),
        'punchL1': lambda: A('143_23', 556, 602, 660, LH), 'punchR1': lambda: A('143_23', 266, 317, 372, RH), 'punchL2': lambda: A('14_01', 565, 610, 650, LH), 'punchR2': lambda: A('13_17', 1690, 1753, 1815, RH), 'punchR3': lambda: A('13_17', 2570, 2620, 2680, RH), 'punchL3': lambda: A('143_23', 180, 228, 280, LH),
        'kick1': lambda: A('144_05', 505, 590, 690, RF), 'kick2': lambda: A('135_04', 300, 376, 455, RF), 'kick3': lambda: A('113_13', 900, 990, 1100, RF), 'bat': lambda: A('124_07', 285, 352, 450, LH), 'bat2': lambda: A('124_07', 965, 1036, 1130, LH),
        'fall': lambda: A('90_18', 60, 112, 200, keep=1, face=20), 'fallF': lambda: back(A('140_01', 200, 400, 590, keep='end', face=590), 1.05), 'up': lambda: A('140_08', 150, 400, 640, keep='end', face=640), 'upF': lambda: A('140_01', 150, 400, 600, keep='end', face=600), 'jump': lambda: A('118_01', 372, 420, 470),
    }
if __name__ == '__main__':
    import concurrent.futures as cf
    src, out = sys.argv[1:3]; only = sys.argv[3].split(',') if len(sys.argv) > 3 else None; rig = Rig(f'{src}/heros.npz'); todo = make(rig); names = [k for k in todo if not only or k in only]
    global _one
    def _one(k): return k, make(rig)[k]()
    import multiprocessing as mp
    with mp.get_context('fork').Pool(4) as p: res = dict(p.map(_one, names, 1))
    np.save(f'{out}/clips.npy', res, allow_pickle=True)
    import gzip
    blob, meta = bytearray(), {}
    for k, c in res.items():
        q = np.round(c['q'] * 32767).astype('<i2'); h = np.round(c['h'] / rig.leg * 8192).astype('<i2'); meta[k] = dict(n=len(q), o=len(blob), dur=round(c['dur'], 3), **({'loop': 1} if c['loop'] else {}), **{a: round(float(c[a]), 3) for a in ('stride', 'hit') if a in c}); blob += np.concatenate([h, q.reshape(len(q), -1)], 1).astype('<i2').tobytes()
    if not only: json.dump(dict(bones=BONES, parent=[BONES.index(PAR[b]) if b in PAR else -1 for b in BONES], clips=meta), open(f'{out}/clips.json', 'w'), separators=(',', ':')); open(f'{out}/clips.bin', 'wb').write(gzip.compress(bytes(blob), 9)); print('bytes', len(blob), os.path.getsize(f'{out}/clips.bin'))
    for k, c in res.items(): print(k, len(c['q']), 'dur %.2f' % c['dur'], 'stride %.2f' % c['stride'] if 'stride' in c else '', 'hit %.2f' % c['hit'] if 'hit' in c else '', 'err', c.get('err'), 'y %.2f..%.2f' % (c['h'][:, 1].min(), c['h'][:, 1].max()), c['src'])
