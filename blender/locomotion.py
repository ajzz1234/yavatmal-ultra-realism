"""How people get about: recordings (Carnegie Mellon motion capture) of starting, stopping, turning, walking, jogging, sprinting and backing off, cut into one library.
The game looks up, ten times a second, the moment of the library that best continues what the body does now and goes where the player wants (motion matching).
   python locomotion.py <people dir> <clips.npy> <clips.glb of the Rocketbox movements, unpacked> <folder of the Mesh2Motion clips, unpacked> <out dir>"""
import sys, os, json, math, gzip
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motion as M
import library
from scipy.ndimage import gaussian_filter1d as G, median_filter, minimum_filter1d
FPS, QS = 30, 6000
# The hero's own walk, jog, run and sprint, how they begin and end, and turning on the spot: Rocketbox clips, one actor, one style (the older library was cut from
# seven people: their jog hardly moved the arms, and at every change of recording the body changed its manners). name, first and last second, gait of the cycles
RUNS = ['jog', 'run', 'sprint']      # one stride each, cut to the same length and the same foot: the speed mixes them
ROCKET = [('run_start', .1, .66), ('run_stop', 0, 1.2), ('walk_start', .2, .96), ('walk_stop', 0, 1.5), ('turn_l', 0, 1.0), ('turn_r', 0, 1.0)]
# recording (Carnegie Mellon), first and last second: walking round corners, steps back
CUTS = [('104_27', 1.2, 6.5), ('16_17', 1.7, 3.9), ('16_19', 1.2, 3.1), ('16_33', .15, 2.2), ('39_11', 3.6, 6.9), ('69_16', .1, 5.0)]
# played as a whole, never looked up: a leap out of the run, a jump from standing, a roll over the shoulder after a high fall
ACTS = [('127_27', .53, 1.2, 'leap'), ('16_10', 2.36, 2.95, 'hop'), ('127_24', .56, 1.9, 'roll')]
# climbing (Mesh2Motion, CC0): clip, first and last second, name, whether it goes round
CLIMBS = [('climb-ladder', 0, 1.2, 'ladder', True), ('ledge-climb-up', 0, 2.6, 'ledge', False), ('climbup-1m-rm', 0, .6, 'vault', False)]
from scipy.ndimage import binary_dilation
def ankles(S):
    """in some recordings a foot or its toes turn right round for a few frames while the leg swings (the capture lost a marker): those frames are bridged, the rest kept within what an ankle can do"""
    i = {b: k for k, b in enumerate(M.BONES)}; S = S.copy(); n = len(S)
    for s in 'LR':
        toe = np.swapaxes(S[:, i['foot' + s]], 1, 2) @ S[:, i['ball' + s]]
        for par, L, b, lim in (('calf' + s, np.swapaxes(S[:, i['calf' + s]], 1, 2) @ S[:, i['foot' + s]], 'foot' + s, (1.05, .4, .4)), ('foot' + s, toe, 'ball' + s, (.75, .2, .2))):
            r = M.Rot.from_matrix(L).as_rotvec(); m0 = np.median(r, 0); step = np.r_[0, np.linalg.norm((M.Rot.from_matrix(L[1:]) * M.Rot.from_matrix(L[:-1]).inv()).as_rotvec(), axis=1)]; bad = (np.linalg.norm(r - m0, axis=1) > lim[0] + .15) | (step > .2) | (np.abs(r[:, 1:] - m0[1:]) > .75).any(1); bad = binary_dilation(bad, iterations=4)
            if bad.any() and not bad.all(): good = np.flatnonzero(~bad); r = np.stack([np.interp(np.arange(n), good, r[good, x]) for x in range(3)], 1)
            r = m0 + np.clip(r - m0, -np.array(lim), lim); r = G(r, 2.2, axis=0); S[:, i[b]] = S[:, i[par]] @ M.Rot.from_rotvec(r).as_matrix()
    return S
def pose(rig, q, h, root, yaw):
    """-> places of toes, heels in the world, contacts, toe places in the root's frame"""
    O = M.fk(rig, M.world(q), h); c, s = np.cos(yaw), np.sin(yaw); W = {k: np.stack([root[:, 0] + c * O[k][:, 0] + s * O[k][:, 2], O[k][:, 1], root[:, 1] - s * O[k][:, 0] + c * O[k][:, 2]], 1) for k in ('toeL', 'toeR', 'heelL', 'heelR', 'soleL', 'soleR')}; return O, W
def contacts(W, sp, fps, loop=False):
    r = []
    for s in 'LR':
        f = lambda P: np.linalg.norm(np.gradient(P, axis=0), axis=1) * fps; v = np.min([f(W['sole' + s]), f(W['heel' + s]) * 1.2, f(W['toe' + s]) * 1.2], 0); hgt = np.min([W[k + s][:, 1] for k in ('sole', 'heel', 'toe')], 0); base = minimum_filter1d(hgt, int(fps * .8) | 1, mode='wrap' if loop else 'nearest'); c = ((v < np.maximum(.45, .22 * sp)) & (hgt < base + .05)).astype(float)
        c = median_filter(c, int(fps * .06) | 1, mode='wrap' if loop else 'nearest'); r.append(c > .5)
    return np.stack(r, 1)
def pack(rig, q, h, v, w, c, name, loop):
    i = np.arange(len(q)); O = M.fk(rig, M.world(q), h); return dict(name=name, loop=int(loop), q=q, h=h, v=v, w=w, c=c, f=np.concatenate([(O['sole' + s]) for s in 'LR'], 1))
def cut(rig, name, a, b, straight=False):
    S, hip, P, J, k = M.retarget(rig, name); n = len(S); S = ankles(S); a = max(2, int(a * 120)); b = min(n - 4, int(b * 120)); y = M.yaw_of(S); ch = np.unwrap(np.arctan2(S[:, 3, 0, 2], S[:, 3, 2, 2])); ch += np.round((y - ch).mean() / math.tau) * math.tau; y = G((y * .5 + ch * .5)[2:], 16); y = np.concatenate([[y[0]] * 2, y]); r = G(hip[2:, [0, 2]], 13, axis=0); r = np.concatenate([[r[0]] * 2, r])
    if straight: y = np.full(n, np.arctan2(*(r[b] - r[a])))      # head over heels there is no facing: the way it travels
    O = M.fk(rig, S, hip); low = np.min([O[e + s][:, 1] for s in 'LR' for e in ('toe', 'heel', 'sole')], 0)[a:b]; hip = hip - np.array([0, np.percentile(low, 8), 0]); R = M.Ry(-y); q = M.quats(M.local(R[:, None] @ S)); h = (R @ (hip - np.stack([r[:, 0], r[:, 1] * 0, r[:, 1]], 1))[:, :, None])[:, :, 0]
    vw = np.gradient(r, axis=0) * 120; v = np.stack([np.cos(y) * vw[:, 0] - np.sin(y) * vw[:, 1], np.sin(y) * vw[:, 0] + np.cos(y) * vw[:, 1]], 1); w = np.gradient(y) * 120
    _, W = pose(rig, q, h, r, y); c = contacts(W, np.hypot(*v.T), 120); f = np.arange(a, b - .01, 120 / FPS); qq, hh = M.at(q, h, f); i = np.round(f).astype(int); return pack(rig, qq, hh, v[i], w[i], c[i], name, False)
def loop(rig, name, a, b, t0, t1):
    keep = M.retarget; M.retarget = lambda *a: (lambda S, *r: (ankles(S), *r))(*keep(*a)); c = M.cycle(rig, name, a, b, t0, t1); M.retarget = keep; q, h, n = c['q'], c['h'], len(c['q']); sp = c['stride'] * rig.leg / c['dur']; q3, h3 = np.tile(q, (3, 1, 1)), np.tile(h, (3, 1)); d = sp * c['dur'] / n; root = np.stack([np.zeros(3 * n), np.arange(3 * n) * d], 1); _, W = pose(rig, q3, h3, root, np.zeros(3 * n)); ct = contacts(W, np.full(3 * n, sp), n / c['dur'])[n:2 * n]
    m = max(8, round(c['dur'] * FPS)); f = np.arange(m) / m * n; Q, H = M.at(np.concatenate([q, q[:1]]), np.concatenate([h, h[:1]]), f); e = pack(rig, Q, H, np.tile([0., sp * (c['dur'] * FPS) / m], (m, 1)), np.zeros(m), ct[np.round(f).astype(int) % n], '~' + name, True); return e
def placed(rig, src, name, loop=False, fps=120):
    """clips that run on the spot: the ground under the foot that carries says how fast the body really travels and turns. -> S, hips over the ground, root, yaw, speed"""
    S, hip, *_ = library.retarget(rig, src, name, fps); O = M.fk(rig, S, hip); n = len(S); low = np.stack([np.min([O[e + s][:, 1] for e in ('toe', 'heel', 'sole')], 0) for s in 'LR'], 1); hip = hip - np.array([0, np.percentile(low.min(1), 6), 0]); low = low - np.percentile(low.min(1), 6)
    grad = lambda P: np.gradient(P, axis=0) * fps; V = np.stack([grad(O['sole' + s]) for s in 'LR'], 1); ball = np.stack([O['sole' + s][:, 1] for s in 'LR'], 1); ball = ball - np.percentile(ball.min(1), 8); Y = np.stack([np.gradient(np.unwrap(np.arctan2(*(S[:, M.BONES.index('foot' + s), :, 2][:, [0, 2]].T)))) * fps for s in 'LR'], 1); w = np.exp(-(np.maximum(0, ball - ball.min(1, keepdims=True)) / .015) ** 2) * (ball < .04); k = w.sum(1)
    v = -(V[:, :, [0, 2]] * w[..., None]).sum(1) / np.maximum(k, 1e-6)[:, None]; y = -(Y * w).sum(1) / np.maximum(k, 1e-6); ok = k > .5; t = np.arange(n); f = lambda a: np.interp(t, t[ok], a[ok]); v = np.stack([f(v[:, 0]), f(v[:, 1])], 1); y = f(y)
    if loop: return S, hip, float(np.median(-V[:, :, 2][(low < .03) & (w > .6)])), n
    v = G(median_filter(v, (17, 1), mode='nearest'), 7, axis=0); y = G(median_filter(y, 17, mode='nearest'), 9); return S, hip, v, y
def rocket(rig, src, name, a, b):
    S, hip, v, w = placed(rig, src, name); i0, i1 = int(a * 120), min(len(S) - 1, int(b * 120)); turn = name.startswith('turn')
    if turn: v = v * 0
    else: w = w * 0; v[:, 0] = 0; v[:, 1] = np.maximum(v[:, 1], 0); t = np.arange(len(v)) / 120
    if name == 'run_start': v[:, 1] = 3.2 * np.clip((t - .12) / .42, 0, 1) ** 1.3      # one push and a flight: too little ground contact to measure, but it ends in the run
    if name == 'run_stop': v[:, 1] = np.maximum(v[:, 1], 3.2 - 2.8 * t)
    q = M.quats(M.local(S)); yaw = np.cumsum(w) / 120; c, s = np.cos(yaw), np.sin(yaw); root = np.cumsum(np.stack([c * v[:, 0] + s * v[:, 1], -s * v[:, 0] + c * v[:, 1]], 1), 0) / 120; _, W = pose(rig, q, hip, root, yaw); ct = contacts(W, np.hypot(*v.T), 120)
    f = np.arange(i0, i1 + .01, 120 / FPS); qq, hh = M.at(q, hip, f); i = np.minimum(np.round(f).astype(int), len(v) - 1); return pack(rig, qq, hh, v[i], w[i], ct[i], name, False)
def strides(rig, src, name, n=24):
    """one stride as n frames, from the left foot's landing; the right foot lands exactly half way; left and right alike"""
    S, hip, sp, m = placed(rig, src, name, True); T = (m - 1) / 120; q = M.quats(M.local(S)); q, h = q[:-1], hip[:-1]; N = len(q); q3, h3 = np.tile(q, (3, 1, 1)), np.tile(h, (3, 1)); root = np.stack([np.zeros(3 * N), np.arange(3 * N) * sp / 120], 1); _, W = pose(rig, q3, h3, root, np.zeros(3 * N)); ct = contacts(W, np.full(3 * N, sp), 120)[N:2 * N]
    land = [int(np.flatnonzero(c & ~np.roll(c, 1))[np.argmax([sum(np.roll(c, -i)[:N // 5]) for i in np.flatnonzero(c & ~np.roll(c, 1))])]) for c in ct.T]; d = (land[1] - land[0]) % N; u = np.arange(n) / n; f = land[0] + np.where(u < .5, u * 2 * d, d + (u - .5) * 2 * (N - d)); Q, H = M.at(q3, h3, f); C = ct[np.round(f).astype(int) % N]
    # the mirror image half a stride later must be the same person: the mean of both has no limp
    I = {b: i for i, b in enumerate(M.BONES)}; sw = [I[b[:-1] + {'L': 'R', 'R': 'L'}[b[-1]]] if b[-1] in 'LR' and b not in ('pelvis',) else i for b, i in I.items()]; R = np.roll(Q[:, sw] * [1, -1, -1, 1], -n // 2, 0); Hm = np.roll(H * [-1, 1, 1], -n // 2, 0); Q = M.nl(Q, R, .5); H = (H + Hm) / 2; H[:, 2] -= H[:, 2].mean(); C = C | np.roll(C[:, ::-1], -n // 2, 0) if name != 'walk' else C
    return pack(rig, Q, H, np.tile([0., sp], (n, 1)), np.zeros(n), C, name, True) | dict(dur=T)
def act(rig, name, a, b, as_): e = cut(rig, name, a, b, as_ == 'roll'); e['name'] = as_; e['act'] = 1; return e
def climb(rig, folder, clip, a, b, as_, loop=False):
    """played as a whole, hips where the recording has them: up a ladder (one hold with each hand), over the edge of a wall, one foot on a low one and on"""
    S, h, *_ = library.retarget(rig, folder, clip, FPS); i0, i1 = round(a * FPS), min(len(S) - 1, round(b * FPS)) + (0 if loop else 1); q = M.quats(M.local(S[i0:i1])); n = len(q); return pack(rig, q, h[i0:i1], np.zeros((n, 2)), np.zeros(n), np.zeros((n, 2), bool), as_, loop) | dict(act=1)
def run(a): rig, k, t = a; return {'climb': climb, 'cut': cut, 'loop': loop, 'act': act, 'rocket': rocket, 'strides': strides}[k](rig, *t)
if __name__ == '__main__':
    import multiprocessing as mp
    src, old, clips, climbs, out = sys.argv[1:6]; rig = M.Rig(f'{src}/heros.npz')
    with mp.get_context('fork').Pool(4) as p: E = p.map(run, [(rig, 'strides', (clips, c)) for c in RUNS] + [(rig, 'strides', (clips, 'walk'))] + [(rig, 'rocket', (clips, *c)) for c in ROCKET] + [(rig, 'cut', c) for c in CUTS] + [(rig, 'act', c) for c in ACTS] + [(rig, 'climb', (climbs, *c)) for c in CLIMBS], 1)
    np.save(f'{out}/loco.npy', E, allow_pickle=True); col, meta, o = [], [], 0
    for e in E:
        n = len(e['q']); X = np.concatenate([np.round(e['h'] / rig.leg * 8192), np.round(e['q'].reshape(n, -1) * QS), np.round(e['v'] / rig.leg * 2048), np.round(e['w'][:, None] * 2048), np.round(e['f'] / rig.leg * 8192), (e['c'][:, :1] * 1 + e['c'][:, 1:] * 2)], 1); assert np.abs(X).max() < 32768, (e['name'], np.abs(X).max(0).argmax()); X = X.astype(np.int32); D = np.diff(X, axis=0, prepend=X[:1] * 0); D = (D + 32768) % 65536 - 32768; col.append(D.astype('<i2')); meta.append(dict(k=e['name'], n=n, o=o, **({'loop': 1} if e['loop'] else {}), **({'act': 1} if e.get('act') else {}), **({'dur': round(e['dur'], 3)} if 'dur' in e else {}))); o += n
    blob = np.concatenate(col).T.tobytes(); open(f'{out}/loco.bin', 'wb').write(gzip.compress(blob, 9))
    # which foot stands when, for the older clips: a cycle moves over the ground, everything else stands on the spot
    C = np.load(old, allow_pickle=True).item(); feet = {}
    for k, c in C.items():
        n, lp = len(c['q']), bool(c['loop']); fps = (n if lp else n - 1) / c['dur']; sp = c['stride'] * rig.leg / c['dur'] if 'stride' in c else 0; t = 3 if lp else 1; q, h = np.tile(c['q'], (t, 1, 1)), np.tile(c['h'], (t, 1)); root = np.stack([np.zeros(len(q)), np.arange(len(q)) * sp / fps], 1); _, W = pose(rig, q, h, root, np.zeros(len(q))); f = contacts(W, np.full(len(q), sp), fps); f = f[n:2 * n] if lp else f
        if not lp:      # on the spot one foot always carries: the lower one, and the other as well while it is down
            g = np.stack([np.min([W[e + s][:, 1] for e in ('sole', 'heel', 'toe')], 0) for s in 'LR'], 1); f = f | (g < g.min(1, keepdims=True) + .03)
        feet[k] = ''.join(str(int(a) + 2 * int(b)) for a, b in f)
    json.dump(dict(fps=FPS, q=QS, frames=o, clips=meta, feet=feet), open(f'{out}/loco.json', 'w'), separators=(',', ':'))
    print('frames', o, 'raw', len(blob), 'gz', os.path.getsize(f'{out}/loco.bin'))
    for e in E: s = np.hypot(*e['v'].T); print('%-7s n %3d v %.1f..%.1f mean %.2f turn %4.0f  stand L %.2f R %.2f none %.2f  hip %.2f..%.2f' % (e['name'], len(s), s.min(), s.max(), s.mean(), np.degrees(e['w'].sum() / FPS), e['c'][:, 0].mean(), e['c'][:, 1].mean(), (~e['c'].any(1)).mean(), e['h'][:, 1].min(), e['h'][:, 1].max()))
    print({k: '%.2f/%.2f' % (sum(x in '13' for x in f) / len(f), sum(x in '23' for x in f) / len(f)) for k, f in feet.items()})
