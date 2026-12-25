"""Reads the Carnegie Mellon motion capture library (BVH, free for any use) from a git clone: world rotations and positions of every joint."""
import os, subprocess, functools
import numpy as np
REPO = os.environ.get('CMU', '')
def rx(a): c, s, o, z = np.cos(a), np.sin(a), np.ones_like(a), np.zeros_like(a); return np.stack([o, z, z, z, c, -s, z, s, c], -1).reshape(a.shape + (3, 3))
def ry(a): c, s, o, z = np.cos(a), np.sin(a), np.ones_like(a), np.zeros_like(a); return np.stack([c, z, s, z, o, z, -s, z, c], -1).reshape(a.shape + (3, 3))
def rz(a): c, s, o, z = np.cos(a), np.sin(a), np.ones_like(a), np.zeros_like(a); return np.stack([c, -s, z, s, c, z, z, z, o], -1).reshape(a.shape + (3, 3))
@functools.lru_cache(32)
def load(name):
    """-> names, parents, R (frames, joints, 3, 3), X (frames, joints, 3) in metres, 120 frames a second; frame 0 is the T-pose"""
    t = subprocess.run(['git', '-C', REPO, 'show', f'HEAD:data/{int(name.split("_")[0]):03d}/{name}.bvh'], capture_output=True, text=True, check=True).stdout; head, mo = t.split('MOTION'); names, par, off, stack, ends = [], [], [], [], []; last = -1
    for l in head.split('\n'):
        w = l.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): names.append(w[1]); par.append(stack[-1] if stack else -1); off.append([0, 0, 0]); last = len(names) - 1
        elif w[0] == 'End': names.append('_end' + names[stack[-1]]); par.append(stack[-1]); off.append([0, 0, 0]); last = len(names) - 1
        elif w[0] == '{': stack.append(last)
        elif w[0] == '}': stack.pop()
        elif w[0] == 'OFFSET': off[last] = [float(x) for x in w[1:4]]
    ls = mo.strip().split('\n'); D = np.array([l.split() for l in ls[2:] if l.strip()], float); n = len(D); m = len(names); off = np.array(off) * .056444; R = np.zeros((n, m, 3, 3)); X = np.zeros((n, m, 3)); k = 0
    for j in range(m):
        if names[j][0] == '_': L = np.tile(np.eye(3), (n, 1, 1)); T = off[j]
        elif j == 0: T = D[:, :3] * .056444; a = np.radians(D[:, 3:6]); k = 6; L = rz(a[:, 0]) @ ry(a[:, 1]) @ rx(a[:, 2])
        else: a = np.radians(D[:, k:k + 3]); k += 3; L = rz(a[:, 0]) @ ry(a[:, 1]) @ rx(a[:, 2]); T = off[j]
        p = par[j]
        if p < 0: R[:, j] = L; X[:, j] = T
        else: R[:, j] = R[:, p] @ L; X[:, j] = X[:, p] + (R[:, p] @ np.broadcast_to(T, (n, 3))[:, :, None])[:, :, 0]
    return names, par, R, X
