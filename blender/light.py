"""Step 4: the ground map and the baked light of the whole town.   python light.py <build dir> <sky dir> <out world dir>
ground.webp   4096²: signed distance to the edge of the roads (and the paved loop), 128 = edge, ±6 m
cover.webp    2048²: R grass, G paving / concrete, B closeness to walls
sky.webp      2048² = 2 x 2 tiles of 1024²: how much sky is seen from 0.6, 4, 8 and 13 m above the ground
sun_<sky>.webp 2048²: below which height a point lies in shadow (0..51 m) for that sky's sun"""
import sys, os, json, math, time; import numpy as np; from PIL import Image, ImageDraw; from scipy.ndimage import distance_transform_edt as edt, map_coordinates, gaussian_filter, shift as nshift, zoom; from concurrent.futures import ThreadPoolExecutor
B, SKY, OUT = sys.argv[1:4]; T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:5.1f}]', *a, flush=True); MAP = json.load(open(f'{B}/map.json')); SOL = json.load(open(f'{B}/solids.json')); S0, X0, Z0 = 1792.0, -1043.0, -1042.0
N = 2048; px = S0 / N; gx = lambda x, n: (np.asarray(x) - X0) / S0 * n; gz = lambda z, n: (np.asarray(z) - Z0) / S0 * n            # column = x, row = z
def poly(d, P, n, v): d.polygon([(float(gx(P[i], n)), float(gz(P[i + 1], n))) for i in range(0, len(P), 2)], fill=v)
# ---- roads: exact distance to the centre lines, on the 4096 grid, window by window
n = 4096; q = S0 / n; D = np.full((n, n), 6.0, np.float32)
def seg(ax, az, bx, bz, half):
    r = half + 6; x0, x1 = max(0, int(gx(min(ax, bx) - r, n))), min(n, int(gx(max(ax, bx) + r, n)) + 2); z0, z1 = max(0, int(gz(min(az, bz) - r, n))), min(n, int(gz(max(az, bz) + r, n)) + 2)
    if x1 <= x0 or z1 <= z0: return
    X = X0 + (np.arange(x0, x1) + .5) * q - ax; Z = (Z0 + (np.arange(z0, z1) + .5) * q - az)[:, None]; ex, ez = bx - ax, bz - az; L = ex * ex + ez * ez + 1e-9; t = np.clip((X * ex + Z * ez) / L, 0, 1); d = np.sqrt((X - ex * t) ** 2 + (Z - ez * t) ** 2) - half; W = D[z0:z1, x0:x1]; np.minimum(W, d, out=W)
for half, kind, f in MAP['roads']:
    for i in range(0, len(f) - 3, 2): seg(f[i], f[i + 1], f[i + 2], f[i + 3], half)
R = np.array(MAP['route']).reshape(-1, 3)
for i in range(len(R)): a, b = R[i], R[(i + 1) % len(R)]; seg(a[0], a[1], b[0], b[1], 7.7)
Image.fromarray(np.clip(np.round(128 - D / 6 * 127), 0, 255).astype(np.uint8)).save(f'{OUT}/ground.webp', quality=82, method=6); log('roads')
# ---- what covers the ground
fr = json.load(open(f'{B}/faces.json')); g0 = [f for f in fr['faces'] if f[0] == 0 and f[2] in (12, 16, 17, 19)]; I = [Image.new('L', (N, N), 0) for _ in range(2)]; dr = [ImageDraw.Draw(i) for i in I]
for f in g0:
    if f[2] == 12 and max(np.ptp([p[0] for p in f[7]]), np.ptp([p[2] for p in f[7]])) > 60: continue          # the maidan is beaten earth, not paving
    P = [c for p in f[7] for c in (p[0], p[2])]; poly(dr[0 if f[2] in (16, 17) else 1], P, N, 255 if f[2] != 19 else 165)
H = np.zeros((N, N), np.float32); xs, zs = X0 + (np.arange(N) + .5) * px, Z0 + (np.arange(N) + .5) * px
def obb(x, z, a, hw, hd, top, e=.25):
    r = math.hypot(hw, hd) + 1; x0, x1, z0, z1 = (max(0, min(N, int(v))) for v in (gx(x - r, N), gx(x + r, N) + 2, gz(z - r, N), gz(z + r, N) + 2)); X = xs[x0:x1] - x; Z = (zs[z0:z1] - z)[:, None]
    m = (np.abs(X * math.cos(a) - Z * math.sin(a)) < hw + e) & (np.abs(X * math.sin(a) + Z * math.cos(a)) < hd + e) if a is not None else X * X + Z * Z < hw * hw; W = H[z0:z1, x0:x1]; np.maximum(W, np.where(m, top, 0), out=W)
for b in MAP['buildings']: obb(b[0], b[1], b[2], b[3] / 2, b[4] / 2, b[5] * 3.2 + .9)
for s in SOL:
    if s[2] is not None and s[5] > 2.2 and (len(s) < 7 or s[6] < 1): obb(*s[:6])
bld = H.copy(); near = np.clip(1 - edt(bld < 1.5) * px / 3.5, 0, 1); C = np.stack([gaussian_filter(np.asarray(I[0], np.float32), 1.2), gaussian_filter(np.asarray(I[1], np.float32), .7), near * 255], -1); Image.fromarray(C.astype(np.uint8)).save(f'{OUT}/cover.webp', quality=80, method=6); log('cover')
TH, TC = (9.5, 10.5, 9, 11, 2.2), (3.1, 3.2, 3.2, 2.2, .8)
for x, z, t, sc in MAP['trees']: obb(x, z, None, TC[t] * sc, 0, TH[t] * sc * .86)
# ---- shadow heights: the highest line of shade over each point, by doubling the distance looked at
def shade(name):
    l = json.load(open(f'{SKY}/skies.json'))[name]['light']; hz = math.hypot(l[0], l[2]); dx, dz = l[0] / hz, l[2] / hz; tan = l[1] / hz; st = 1.6; sh = lambda A, d: nshift(A, (-dz * d / px, -dx * d / px), order=1, mode='constant', cval=0)
    A = sh(H, st) - st * tan; k = 1.0
    while k * tan < 30 and k < 260: A = np.maximum(A, sh(A, k) - k * tan); k *= 2
    Image.fromarray(np.clip(np.round(A * 5), 0, 255).astype(np.uint8)).save(f'{OUT}/sun_{name}.webp', quality=84, method=6); return name
# ---- sky seen from four heights: horizon angles in 16 directions
M = 1024; h2 = H.reshape(M, 2, M, 2).max((1, 3)); p2 = S0 / M; h2 = np.maximum(h2, 0)
def skyat(y):
    acc = np.zeros((M, M), np.float32); Z, X = np.mgrid[0:M, 0:M].astype(np.float32)
    for k in range(12):
        a = (k + .5) / 12 * math.tau; t = np.zeros((M, M), np.float32)
        for d in (1.4, 2.6, 4.2, 6.5, 10, 15, 23, 36): np.maximum(t, (nshift(h2, (-math.sin(a) * d / p2, -math.cos(a) * d / p2), order=1, mode='constant') - y) / d, out=t)
        acc += 1 / (1 + np.maximum(t, 0) ** 2)            # cos² of the horizon angle = share of the cosine-weighted sky left
    return gaussian_filter(acc / 12, .6)
with ThreadPoolExecutor(4) as ex: names = list(ex.map(shade, ('clear', 'sunset', 'night'))); log('shadows', names); L = list(ex.map(skyat, (.6, 4, 8, 13)))
Image.fromarray(np.clip(np.vstack([np.hstack(L[:2]), np.hstack(L[2:])]) * 255, 0, 255).astype(np.uint8)).save(f'{OUT}/sky.webp', quality=88, method=6); json.dump(dict(size=S0, x0=X0, z0=Z0, skyY=[.6, 4, 8, 13], sunScale=51), open(f'{OUT}/light.json', 'w')); np.save(f'{B}/height.npy', H); log('sky', {f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT)) if f.endswith('.webp')}, 'KB')
