"""Step 4b: light that has bounced. Paths are traced from 1.6 million points in the streets (every 2 m, at 1.4 and 8 m above the ground) into the town built by
city.py: sunlit walls light the shade across the street, red earth warms the walls above it, awnings and trees tint what is under them.
   python gi.py <build dir> <out world dir> [rays]
gi_<sky>_a.webp  1792 x 896: two heights side by side, the mean light that arrives (square root, scale in gi.json)
gi_<sky>_d.webp  the same places: where it comes from (xyz * .5 + .5; the length says how one-sided it is)"""
import sys, os, json, math, time; import numpy as np; from PIL import Image; from numba import njit, prange; from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
B, OUT = sys.argv[1:3]; RAYS = int(sys.argv[3]) if len(sys.argv) > 3 else 96; T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:5.1f}]', *a, flush=True)
S0, X0, Z0, N, M = 1792.0, -1043.0, -1042.0, 2048, 896; px = S0 / N
MAP = json.load(open(f'{B}/map.json')); SK = json.load(open(f'{OUT}/../sky/skies.json')); im = lambda f, n: np.asarray(Image.open(f'{OUT}/{f}').resize((n, n), Image.BILINEAR)).astype(np.float32)
H = np.load(f'{B}/height.npy').astype(np.float32); xs, zs = X0 + (np.arange(N) + .5) * px, Z0 + (np.arange(N) + .5) * px
# trees apart from buildings: a canopy lets some light through and stands on a trunk
T = np.zeros_like(H); TH, TC = (9.5, 10.5, 9, 11, 2.2), (3.1, 3.2, 3.2, 2.2, .8)
for x, z, t, sc in MAP['trees']:
    r = TC[t] * sc; i0, i1, j0, j1 = (max(0, min(N, int(v))) for v in ((x - r - X0) / px, (x + r - X0) / px + 2, (z - r - Z0) / px, (z + r - Z0) / px + 2)); W = T[j0:j1, i0:i1]; np.maximum(W, np.where((xs[i0:i1] - x) ** 2 + ((zs[j0:j1] - z)[:, None]) ** 2 < r * r, TH[t] * sc, 0), out=W)
# what things are made of (linear): road, earth, grass, paving; each wall in the colour it was painted
sd = im('ground.webp', N); sd = (sd[..., 0] if sd.ndim == 3 else sd) - 128; cv = im('cover.webp', N) / 255; road = np.clip(sd / 14 + .5, 0, 1)[..., None]
G = np.array([.235, .150, .082]) * (1 - cv[..., :1]) + np.array([.13, .15, .055]) * cv[..., :1]; G = G * (1 - cv[..., 1:2]) + np.array([.34, .31, .27]) * cv[..., 1:2]; G = (G * (1 - road) + np.array([.085, .08, .075]) * road).astype(np.float32)
by = np.load(f'{B}/bays.npy'); w = np.zeros((N, N, 3), np.float32); has = np.zeros((N, N), bool); i, j = np.clip(((by[:, 0] - X0) / px).astype(int), 0, N - 1), np.clip(((by[:, 2] - Z0) / px).astype(int), 0, N - 1); w[j, i] = np.clip(by[:, 8:11], 0, 1) ** 2.2 * .78; has[j, i] = True; q = edt(~has, return_distances=False, return_indices=True); WALL = w[q[0], q[1]]; log('scene')

@njit(parallel=True, fastmath=True, cache=False)
def trace(H, T, G, WALL, SH, SV, sun, sunE, skyE, y0, rays, M, px):
    A = np.zeros((M, M, 3), np.float32); D = np.zeros((M, M, 3), np.float32); N = H.shape[0]; ok = np.zeros((M, M), np.uint8); st = N / M; ga = 2.399963
    for r in prange(M):
        for c in range(M):
            ox, oz = (c + .5) * st, (r + .5) * st                 # in cells
            if H[int(oz), int(ox)] > y0: continue
            ok[r, c] = 1; rot = ((r * 7919 + c * 104729) % 1000) / 1000 * 6.283; a0 = a1 = a2 = dx_ = dy_ = dz_ = 0.0
            for k in range(rays):
                uy = 1 - 2 * (k + .5) / rays; rr = math.sqrt(1 - uy * uy); ph = k * ga + rot; ux, uz = math.cos(ph) * rr, math.sin(ph) * rr; t = .6; hit = 0; hx = hz = hy = 0.0; ph2 = (k * 0.618 + rot) % 1.0; prev = t
                while t < 90:
                    x, y, z = ox + ux * t / px, y0 + uy * t, oz + uz * t / px
                    if y <= 0: t = -y0 / uy; hit = 1; break
                    if x < 1 or z < 1 or x >= N - 1 or z >= N - 1 or y > 40: break
                    h = H[int(z), int(x)]
                    if y < h: hit = 2 if y < h - .35 or uy > -.2 else 3; break
                    tr = T[int(z), int(x)]
                    if tr > 0 and y > tr * .3 and y < tr and ((k * 13 + int(t * 7)) % 10) < 4: hit = 4; break
                    prev = t; t += .55 + t * .02
                if hit == 0: continue
                if hit == 2:                              # back to just outside the wall
                    lo, hi = prev, t
                    for _ in range(4):
                        md = (lo + hi) * .5
                        if y0 + uy * md < H[int(oz + uz * md / px), int(ox + ux * md / px)]: hi = md
                        else: lo = md
                    t = lo
                hx, hy, hz = ox + ux * t / px, max(y0 + uy * t, 0.0), oz + uz * t / px; I, J = min(max(int(hx), 0), N - 1), min(max(int(hz), 0), N - 1)
                if hit == 2:                              # which side of the box: the axis along which the height jumps most
                    g1 = H[J, min(I + 1, N - 1)] - H[J, max(I - 1, 0)]; g2 = H[min(J + 1, N - 1), I] - H[max(J - 1, 0), I]; L = math.sqrt(g1 * g1 + g2 * g2) + 1e-6; nx, ny, nz = -g1 / L, 0.0, -g2 / L
                    if nx * ux + nz * uz > 0 or L < .5: L = math.sqrt(ux * ux + uz * uz) + 1e-6; nx, nz = -ux / L, -uz / L
                elif hit == 4: nx, ny, nz = -ux, -uy, -uz
                else: nx, ny, nz = 0.0, 1.0, 0.0
                vis = min(max((hy + .5 - SH[J, I]) * .8, 0.0), 1.0); nl = max(nx * sun[0] + ny * sun[1] + nz * sun[2], 0.0) if hit != 4 else .35
                sv = SV[J, I] * (.55 + .45 * ny) if hit != 4 else .5
                if hy > 6: sv = min(1.0, sv + (hy - 6) * .07)
                for ch in range(3):
                    al = G[J, I, ch] if hit == 1 else WALL[J, I, ch] if hit == 2 else .3 if hit == 3 else (.10, .15, .045)[ch]
                    v = al / math.pi * (sunE[ch] * nl * vis + skyE[ch] * sv) * (1 + al * .55)
                    if ch == 0: a0 += v
                    elif ch == 1: a1 += v
                    else: a2 += v
                    lw = (.25, .6, .15)[ch] * v; dx_ += lw * ux; dy_ += lw * uy; dz_ += lw * uz
            lu = .25 * a0 + .6 * a1 + .15 * a2 + 1e-9; A[r, c, 0] = a0 / rays; A[r, c, 1] = a1 / rays; A[r, c, 2] = a2 / rays; D[r, c, 0] = dx_ / lu; D[r, c, 1] = dy_ / lu; D[r, c, 2] = dz_ / lu
    return A, D, ok
sv = im('sky.webp', 2048); sv = sv if sv.ndim == 2 else sv[..., 0]; SV = np.asarray(Image.fromarray(sv[:1024, :1024]).resize((N, N), Image.BILINEAR)) / 255; info = {}
# (light of the sun, light of the sky) as aaa/sky.js sets them
WX = {'clear': ('clear', np.array([1.0, .92, .78]) * 6.0, np.array([1.26, 1.46, 2.13])), 'sunset': ('sunset', np.array([1.0, .79, .50]) * 9.0, np.array([.70, .79, 1.06])), 'dull': ('night', np.zeros(3), np.ones(3) * 3.0)}
for name, (shade, sunE, skyE) in WX.items():
    SH = im(f'sun_{shade}.webp', N); SH = (SH if SH.ndim == 2 else SH[..., 0]) / 5; l = np.array(SK[shade]['light'], np.float64); l /= np.linalg.norm(l); a_, d_ = [], []
    for y in (1.4, 8.0):
        A, D, ok = trace(H, T, G, WALL.astype(np.float32), SH.astype(np.float32), SV.astype(np.float32), l, sunE.astype(np.float64), skyE.astype(np.float64), y, RAYS, M, px)
        q = edt(ok == 0, return_distances=False, return_indices=True); A, D = A[q[0], q[1]], D[q[0], q[1]]; A = np.stack([gaussian_filter(A[..., k], .7) for k in range(3)], -1); D = np.stack([gaussian_filter(D[..., k], .8) for k in range(3)], -1); a_.append(A); d_.append(D)
    A, D = np.hstack(a_), np.hstack(d_); top = float(np.percentile(A, 99.95)); info[name] = dict(scale=round(top, 4), mean=[round(float(v), 4) for v in A[:, :M].mean((0, 1))])
    Image.fromarray((np.sqrt(np.clip(A / top, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{OUT}/gi_{name}_a.webp', quality=88, method=6); Image.fromarray((np.clip(D * .5 + .5, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/gi_{name}_d.webp', quality=84, method=6); log(name, info[name], [os.path.getsize(f'{OUT}/gi_{name}_{k}.webp') // 1024 for k in 'ad'], 'KB')
json.dump(info, open(f'{OUT}/gi.json', 'w'))
