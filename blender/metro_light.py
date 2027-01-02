"""The whole of Yavatmal for the Android app, step 3: the ground and the baked light of every square of 256 m, the same maps as blender/light.py and blender/gi.py make for the middle of the town.
  python blender/metro_light.py <work dir> <data dir> <core build dir> <assets dir> <out dir> [i0 i1]
l_i_j.bin.gz, bytes, every row stored as differences: road edge 512² (signed distance, 128 = edge, ±6 m) | cover 4 x 256² (grass, paving, closeness to walls, fields) | shade heights 3 x 256² (clear,
sunset, night; .2 m) | sky seen from .6, 4, 8, 13 m, 4 x 128² | bounced light for 3 skies x 2 heights: colour 3 x g², direction 3 x g² (g = 128 round the old town, 64 outside: the first byte says it)
last, after dark: the pools of light under the street lamps and before the shops, 3 x 128²"""
import sys, os, json, math, gzip, time, glob; import numpy as np; from numba import njit; from PIL import Image, ImageDraw; from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur, shift as nshift, zoom; from multiprocessing import get_context
W, DATA, CORE, AS, OUT = sys.argv[1:6]; T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:5.1f}]', *a, flush=True); os.makedirs(OUT, exist_ok=True); M = json.load(open(W + '/map.json')); C = json.load(open(CORE + '/map.json')); X0, X1, Z0, Z1 = M['ext']; NX, NZ = X1 - X0, Z1 - Z0; CB = M['core']; LON, LAT, KX, KZ = 78.129098, 20.394415, 104345., 110700.
TH, TC = np.array([9.5, 10.5, 9, 11, 2.2, 9.5]), np.array([3.1, 3.2, 3.2, 2.2, .8, 1.7])
CROWN, TALL = np.array([3.4, 6.0, 4.0, 4.6, .8, 2.6]), np.array([9.2, 11, 10.5, 9.5, 2.2, 8.5])      # of the kinds in map.json (neem, rain tree, peepal, banyan, bush, palm)
@njit(cache=True)
def rast(A, Q, x0, z0):      # turned boxes (x z yaw hw hd value) into a map of 1 m; hd < 0: a disc
    for q in range(len(Q)):
        x, z, a, hw, hd, v = Q[q]; x -= x0; z -= z0; r = math.hypot(hw, max(hd, 0)) + 1; c, s = math.cos(a), math.sin(a)
        for j in range(max(0, int(z - r)), min(A.shape[0], int(z + r) + 2)):
            for i in range(max(0, int(x - r)), min(A.shape[1], int(x + r) + 2)):
                dx, dz = i + .5 - x, j + .5 - z
                if (dx * dx + dz * dz < hw * hw) if hd < 0 else (abs(dx * c - dz * s) < hw + .25 and abs(dx * s + dz * c) < hd + .25): A[j, i] = max(A[j, i], v)
@njit(cache=True)
def near_road(S, x0, z0, n, px):
    D = np.full((n, n), 6., np.float32)
    for q in range(len(S)):
        ax, az, bx, bz, h = S[q]; ax -= x0; bx -= x0; az -= z0; bz -= z0; r = h + 6; ex, ez = bx - ax, bz - az; L = ex * ex + ez * ez + 1e-9
        for j in range(max(0, int((min(az, bz) - r) / px)), min(n, int((max(az, bz) + r) / px) + 2)):
            for i in range(max(0, int((min(ax, bx) - r) / px)), min(n, int((max(ax, bx) + r) / px) + 2)):
                X, Z = (i + .5) * px - ax, (j + .5) * px - az; t = min(max((X * ex + Z * ez) / L, 0.), 1.); d = math.hypot(X - ex * t, Z - ez * t) - h
                if d < D[j, i]: D[j, i] = d
    return D
@njit(cache=True, fastmath=True)
def skies(h2, m, n):      # h2: heights every 2 m with a margin of m cells
    O = np.zeros((4, n, n), np.float32); Y = (.6, 4., 8., 13.); D = (1.4, 2.6, 4.2, 6.5, 10., 15., 23., 36.)
    for j in range(n):
        for i in range(n):
            for k in range(12):
                a = (k + .5) / 12 * math.tau; dx, dz = math.cos(a) * .5, math.sin(a) * .5; t0 = t1 = t2 = t3 = 0.
                for d in D:
                    x, z = i + m + dx * d, j + m + dz * d; xi, zi = int(x), int(z); fx, fz = x - xi, z - zi; h = (h2[zi, xi] * (1 - fx) + h2[zi, xi + 1] * fx) * (1 - fz) + (h2[zi + 1, xi] * (1 - fx) + h2[zi + 1, xi + 1] * fx) * fz
                    t0 = max(t0, (h - Y[0]) / d); t1 = max(t1, (h - Y[1]) / d); t2 = max(t2, (h - Y[2]) / d); t3 = max(t3, (h - Y[3]) / d)
                O[0, j, i] += 1 / (1 + t0 * t0); O[1, j, i] += 1 / (1 + t1 * t1); O[2, j, i] += 1 / (1 + t2 * t2); O[3, j, i] += 1 / (1 + t3 * t3)
    return O / 12
@njit(cache=True, fastmath=True)
def trace(H, T, G, WALL, SH, SV, sun, sunE, skyE, y0, rays, g, mar):      # blender/gi.py for three skies at once: the paths are the same, only the light differs
    K = 3; A = np.zeros((K, g, g, 3), np.float32); D = np.zeros((K, g, g, 3), np.float32); ok = np.zeros((g, g), np.uint8); N = H.shape[0]; st = 256 / g; ga = 2.399963; acc = np.zeros((K, 6))
    for r in range(g):
        for c in range(g):
            ox, oz = mar + (c + .5) * st, mar + (r + .5) * st
            if H[int(oz), int(ox)] > y0: continue
            ok[r, c] = 1; rot = ((r * 7919 + c * 104729) % 1000) / 1000 * 6.283; acc[:] = 0
            for k in range(rays):
                uy = 1 - 2 * (k + .5) / rays; rr = math.sqrt(1 - uy * uy); ph = k * ga + rot; ux, uz = math.cos(ph) * rr, math.sin(ph) * rr; t = .6; hit = 0; prev = t
                while t < 90:
                    x, y, z = ox + ux * t, y0 + uy * t, oz + uz * t
                    if y <= 0: t = -y0 / uy; hit = 1; break
                    if x < 1 or z < 1 or x >= N - 1 or z >= N - 1 or y > 32: break
                    h = H[int(z), int(x)]
                    if y < h: hit = 2 if y < h - .35 or uy > -.2 else 3; break
                    tr = T[int(z), int(x)]
                    if tr > 0 and y > tr * .3 and y < tr and ((k * 13 + int(t * 7)) % 10) < 4: hit = 4; break
                    prev = t; t += .55 + t * .02
                if hit == 0: continue
                if hit == 2:
                    lo, hi = prev, t
                    for _ in range(4):
                        md = (lo + hi) * .5
                        if y0 + uy * md < H[int(oz + uz * md), int(ox + ux * md)]: hi = md
                        else: lo = md
                    t = lo
                hx, hy, hz = ox + ux * t, max(y0 + uy * t, 0.0), oz + uz * t; I, J = min(max(int(hx), 0), N - 1), min(max(int(hz), 0), N - 1)
                if hit == 2:
                    g1 = H[J, min(I + 1, N - 1)] - H[J, max(I - 1, 0)]; g2 = H[min(J + 1, N - 1), I] - H[max(J - 1, 0), I]; L = math.sqrt(g1 * g1 + g2 * g2) + 1e-6; nx, ny, nz = -g1 / L, 0.0, -g2 / L
                    if nx * ux + nz * uz > 0 or L < .5: L = math.sqrt(ux * ux + uz * uz) + 1e-6; nx, nz = -ux / L, -uz / L
                elif hit == 4: nx, ny, nz = -ux, -uy, -uz
                else: nx, ny, nz = 0.0, 1.0, 0.0
                sv = SV[J, I] * (.55 + .45 * ny) if hit != 4 else .5
                if hy > 6: sv = min(1.0, sv + (hy - 6) * .07)
                for q in range(K):
                    vis = min(max((hy + .5 - SH[q, J, I]) * .8, 0.0), 1.0); nl = max(nx * sun[q, 0] + ny * sun[q, 1] + nz * sun[q, 2], 0.0) if hit != 4 else .35
                    for ch in range(3):
                        al = G[J, I, ch] if hit == 1 else WALL[J, I, ch] if hit == 2 else .3 if hit == 3 else (.10, .15, .045)[ch]; v = al / math.pi * (sunE[q, ch] * nl * vis + skyE[q, ch] * sv) * (1 + al * .55); acc[q, ch] += v; lw = (.25, .6, .15)[ch] * v; acc[q, 3] += lw * ux; acc[q, 4] += lw * uy; acc[q, 5] += lw * uz
            for q in range(K):
                lu = .25 * acc[q, 0] + .6 * acc[q, 1] + .15 * acc[q, 2] + 1e-9
                for ch in range(3): A[q, r, c, ch] = acc[q, ch] / rays; D[q, r, c, ch] = acc[q, 3 + ch] / lu
    return A, D, ok
# ---------------------------------------------------------------- the whole city in maps of 1 m
H, T = np.zeros((NZ, NX), np.uint8), np.zeros((NZ, NX), np.uint8); SDF = np.load(CORE + '/in.npy'); sdc = lambda x, z: SDF[np.clip(np.asarray(z, float) + 1400, 0, 2799).astype(int), np.clip(np.asarray(x, float) + 1400, 0, 2799).astype(int)]; core = lambda x, z, m=0.: sdc(x, z) > -m; hv = lambda v: min(255., v * 5)
Q = [(b[0], b[1], b[2], b[3] / 2, b[4] / 2, hv(b[12] if b[6] == 3 else b[5] * 3.2 + .9)) for b in M['boxes']] + [(b[0], b[1], b[2], b[3] / 2, b[4] / 2, hv(b[5] * 3.2 + .9)) for b in C['buildings']] + [(s[0], s[1], s[2] or 0., s[3], s[4] if s[2] is not None else -1., hv(s[5])) for s in json.load(open(CORE + '/solids.json')) if s[5] > 2.2 and (len(s) < 7 or s[6] < 1)]
for f in glob.glob(W + '/sol_*.json'): Q += [(s[0], s[1], s[2], s[3], s[4], hv(s[5])) for s in json.load(open(f))]
rast(H, np.array(Q, np.float64), float(X0), float(Z0)); rast(T, np.array([(t[0], t[1], 0, TC[t[2]] * t[3], -1., hv(TH[t[2]] * t[3] * .92)) for t in C['trees']] + [(t[0], t[1], 0, CROWN[t[2]] * t[3] * .9, -1., hv(TALL[t[2]] * t[3] * (.8 if t[2] != 4 else 1))) for t in M['trees']], np.float64), float(X0), float(Z0)); log('heights', len(Q))
PV = np.zeros((NZ, NX), np.uint8); rng = np.random.default_rng(5); P_ = []
for k, b in enumerate(M['boxes']):      # beaten or cemented forecourts before shops, schools and offices, small yards beside houses
    a, d, gap = b[2], b[4], b[11]; n = (math.sin(a), math.cos(a)); q = min(max(gap, 1.2), 9 if b[6] == 2 else 3.2 if b[6] == 0 else 2.2)
    if b[6] in (0, 2, 3) or rng.random() < .4: P_.append((b[0] + n[0] * (d / 2 + q / 2), b[1] + n[1] * (d / 2 + q / 2), a, b[3] / 2 - .2, q / 2, {0: 215, 1: 150, 2: 200, 3: 160}[b[6]]))
for q in json.load(open(W + '/marks.json')).get('pave', []) if os.path.exists(W + '/marks.json') else []: P_.append(tuple(q))
P_ += [tuple(q) for q in json.load(open(W + '/walks.json'))] if os.path.exists(W + '/walks.json') else []      # the footpaths of the main roads (metro_city.py)
for r in M['roads']:      # cart tracks and paths: trodden earth
    if r['c'] in ('track', 'path', 'footway'): P_ += [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, math.atan2(b[0] - a[0], b[1] - a[1]), r['h'], math.hypot(b[0] - a[0], b[1] - a[1]) / 2, 128) for a, b in zip(r['p'], r['p'][1:])]
CONC = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, math.atan2(b[0] - a[0], b[1] - a[1]), r['h'] + .2, math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + .6, 255) for r in M['roads'] if r.get('m') for a, b in zip(r['p'], r['p'][1:])]; P_ += CONC      # (cement concrete: under a road, full value in the map of paving means concrete, see world.js)
rast(PV, np.array(P_, np.float64), float(X0), float(Z0)); log('forecourts')
z = np.load(DATA + '/wc.npz'); wc, t = z['a'], z['t']; s2z = np.load(DATA + ('/s2_green.npz' if os.path.exists(DATA + '/s2_green.npz') else '/s2.npz')); s2, st2 = s2z['a'].astype(np.float32), s2z['t']; fit = np.array(json.load(open(W + '/s2fit.json')))
def ground(x, z):      # the satellite's word at places of the game: class of cover, colour
    lon, lat = LON - x / KX, LAT + z / KZ; c = wc[np.clip(((lat - t[5]) / t[4]).astype(int), 0, wc.shape[0] - 1), np.clip(((lon - t[2]) / t[0]).astype(int), 0, wc.shape[1] - 1)]
    e, n = fit[0] + x * fit[1] + z * fit[2], fit[3] + x * fit[4] + z * fit[5]; u, v = (e - st2[2]) / st2[0] - .5, (n - st2[5]) / st2[4] - .5; i, j = np.clip(np.floor(u).astype(int), 0, s2.shape[2] - 2), np.clip(np.floor(v).astype(int), 0, s2.shape[1] - 2); f, g = np.clip(u - i, 0, 1), np.clip(v - j, 0, 1); return c, (s2[:, j, i] * (1 - f) + s2[:, j, i + 1] * f) * (1 - g) + (s2[:, j + 1, i] * (1 - f) + s2[:, j + 1, i + 1] * f) * g
q4 = 4; gx, gz = np.meshgrid(X0 - 64 + (np.arange((NX + 128) // q4) + .5) * q4, Z0 - 64 + (np.arange((NZ + 128) // q4) + .5) * q4); wcl, col = ground(gx, gz); green = np.clip((col[1] - .5 * col[0] - .5 * col[2]) / (col.sum(0) / 3 + 1) * 4.2 + .1, 0, 1); isf = np.isin(wcl, (40,)).astype(np.float32); wild = np.isin(wcl, (10, 20, 30)).astype(np.float32)
BLT = np.load(W + '/built.npy'); BLT = BLT[np.clip((gz - Z0) // 8, 0, BLT.shape[0] - 1).astype(int), np.clip((gx - X0) // 8, 0, BLT.shape[1] - 1).astype(int)]; town = np.clip((BLT - .10) * 4, 0, 1); PLT = np.load(W + '/plots.npy'); PLT = np.asarray(PLT, np.float32)[np.clip((gz - Z0) // 8, 0, PLT.shape[0] - 1).astype(int), np.clip((gx - X0) // 8, 0, PLT.shape[1] - 1).astype(int)]; town = np.maximum(town, blur(PLT, 1.2))      # (share of built-up land within 72 m: inside the town an open plot is no field: grass and weeds, no plough lines)
GRS = blur(np.maximum((wild * .55 + isf * .35) * (.35 + .65 * green), town * (wcl != 80) * (.40 + .60 * green)), 1.2).astype(np.float32); WD = Image.new('L', GRS.shape[::-1]); [ImageDraw.Draw(WD).polygon([((a - X0 + 64) / q4, (b - Z0 + 64) / q4) for a, b in p], fill=255) for p in M['weed']]; WD = blur(np.asarray(WD).astype(np.float32) / 255, 1.2); GRS = np.maximum(GRS, WD); FLD = blur((isf + wild * .5) * (1 - town), 1.5).clip(0, 1) * (1 - WD); WAT = blur((wcl == 80).astype(np.float32), 1.); log('cover', float(isf.mean()), float(wild.mean()), float((wcl == 80).mean()), float(green.mean()))
CC = np.asarray(Image.open(AS + '/world/cover.webp').convert('RGB')).astype(np.float32); LMX, LMZ, LMS = -1043., -1042., 1792.; SK = json.load(open(AS + '/sky/skies.json')); GI = json.load(open(AS + '/world/gi.json')); SKN = ('clear', 'sunset', 'night'); GIN = ('clear', 'sunset', 'dull'); LV = np.array([SK[k]['light'] for k in SKN], float); LV /= np.linalg.norm(LV, axis=1)[:, None]
SUNE = np.array([[6., 5.52, 4.68], [9., 7.11, 4.5], [0, 0, 0]]); SKYE = np.array([[1.26, 1.46, 2.13], [.70, .79, 1.06], [3., 3., 3.]])
DIRT = ('track', 'path', 'footway'); segs = [(*a, *b, r['h']) for r in M['roads'] if r['c'] not in DIRT for a, b in zip(r['p'], r['p'][1:]) if not core((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -4)] + [(f[i], f[i + 1], f[i + 2], f[i + 3], h) for h, k, f in C['roads'] for i in range(0, len(f) - 3, 2)]; R = np.array(C['route']).reshape(-1, 3); segs += [(*R[i, :2], *R[(i + 1) % len(R), :2], 7.7) for i in range(len(R))]; segs = np.array(segs, np.float64); smin, smax = np.minimum(segs[:, :2], segs[:, 2:4]) - segs[:, 4:5] - 7, np.maximum(segs[:, :2], segs[:, 2:4]) + segs[:, 4:5] + 7
cb = np.load(CORE + '/bays.npy'); BAY = {}
for i in range(NX // 256):
    for j in range(NZ // 256):
        f = f'{W}/bay_{i + X0 // 256}_{j + Z0 // 256}.npy'
        if os.path.exists(f): BAY[i, j] = np.load(f)
cbi, cbj = ((cb[:, 0] - X0) // 256).astype(int), ((cb[:, 2] - Z0) // 256).astype(int)
for k in set(zip(cbi.tolist(), cbj.tolist())): m = (cbi == k[0]) & (cbj == k[1]); BAY[k] = np.concatenate([BAY.get(k, np.zeros((0, 8), np.float32)), cb[m][:, [0, 1, 2, 8, 9, 10, 3, 6]].astype(np.float32)])
MAN = json.load(open(AS + '/world/city.json')); LP = {}      # every light: x z reach colour strength
for x, z_, sd_, th, k in json.load(open(W + '/poles.json')) + MAN['poles']: a = th + (math.pi if sd_ < 0 else 0); q = (x - 1.65 * math.cos(a), z_ + 1.65 * math.sin(a), 21., 255., 196., 120., .85); LP.setdefault((int((q[0] - X0) // 256), int((q[1] - Z0) // 256)), []).append(q)
def lamps():      # floodlights of the places everybody knows: statues, temples, petrol pumps, bus stands, stations, gates, the high masts
    WARM, GOLD, COOL = (255., 226., 180.), (255., 196., 112.), (222., 236., 255.)
    for p in json.load(open(W + '/plan.json')):
        k, w, d, sn, cs = p['k'], p.get('w') or 6, p.get('d') or 6, math.sin(p.get('a') or 0), math.cos(p.get('a') or 0); at = lambda u, v: (p['x'] + cs * u + sn * v, p['z'] - sn * u + cs * v)
        if k in ('shivaji', 'ambedkar'): yield (*at(0, 0), 13., *WARM, 1.); yield (*at(0, 5), 9., *WARM, .5)
        elif k in ('temple', 'vihara', 'mosque', 'hemad', 'church', 'gurudwara'): yield (*at(0, 0), max(w, d) * .5 + 7, *GOLD, .6); yield (*at(0, d / 2 + 3), 9., *WARM, .55)
        elif k == 'fuel': yield (*at(-w * .2, 0), 15., *COOL, .62); yield (*at(w * .2, 0), 15., *COOL, .62)
        elif k in ('bus', 'rail_old', 'rail_new'):
            for i in range(n := max(2, round(w / 13))): yield (*at((i + .5) / n * w - w / 2, d / 2 + 3), 15., *(WARM if k != 'bus' else COOL), .5)
        elif k == 'mast': yield (*at(0, 0), 36., *WARM, .8)
        elif k == 'pandal': yield (*at(0, -1), 13., *GOLD, 1.); yield (*at(0, d / 2), 14., *WARM, .95); yield (*at(0, d / 2 + 7), 11., *WARM, .6)
        elif k == 'snack': yield (*at(0, 1.2), 8., *WARM, .9)
        elif k == 'cinema': yield (*at(-w * .28, d / 2), 13., *WARM, .8); yield (*at(w * .28, d / 2), 13., *WARM, .8)
        elif k == 'firest': yield (*at(0, d / 2 + 2), 12., *COOL, .6)
        elif k == 'gate':
            for e in (-.5, .5): yield (*at(e * w, 1.5), 7., *WARM, .55)
for q in lamps(): LP.setdefault((int((q[0] - X0) // 256), int((q[1] - Z0) // 256)), []).append(q)
for k, y in BAY.items():
    for n_, v in enumerate(y[(y[:, 7] > 17.5) & (y[:, 7] < 26.5)]): LP.setdefault(k, []).append((v[0] + math.sin(v[6]) * 1.6, v[2] + math.cos(v[6]) * 1.6, 6.5, *((255., 206., 150.) if n_ % 3 else (215., 232., 255.)), .42))
@njit(cache=True)
def pools(L, x0, z0):
    O = np.zeros((3, 128, 128), np.float32)
    for q in range(len(L)):
        x, z, r, cr, cg, cb_, a = L[q]; x = (x - x0) / 2; z = (z - z0) / 2; r /= 2
        for j in range(max(0, int(z - r)), min(128, int(z + r) + 2)):
            for i in range(max(0, int(x - r)), min(128, int(x + r) + 2)):
                t = math.hypot(i + .5 - x, j + .5 - z) / r
                if t < 1: v = a * (1 - t / .35 * .38 if t < .35 else .62 - (t - .35) / .35 * .42 if t < .7 else .2 - (t - .7) / .3 * .2); O[0, j, i] += cr * v; O[1, j, i] += cg * v; O[2, j, i] += cb_ * v
    return O
log('walls', len(BAY)); MAR = 112
def win(A, i, j, m=MAR):      # one square and its surroundings
    x, z = i * 256 - m, j * 256 - m; n = 256 + 2 * m; o = np.zeros((n, n), A.dtype); a, b, c, d = max(x, 0), min(x + n, NX), max(z, 0), min(z + n, NZ); o[c - z:d - z, a - x:b - x] = A[c:d, a:b]; return o
def smooth(A, i, j, m, step=1):      # from the maps of 4 m, in between by straight lines
    n = (256 + 2 * m) // step; u = ((np.arange(n) + .5) * step + i * 256 - m + 64) / q4 - .5; v = ((np.arange(n) + .5) * step + j * 256 - m + 64) / q4 - .5; u, v = np.clip(u, 0, A.shape[1] - 1.01), np.clip(v, 0, A.shape[0] - 1.01); a, b = u.astype(int), v.astype(int); f, g = (u - a)[None], (v - b)[:, None]; P = lambda y, x: A[y[:, None], x[None]]; return (P(b, a) * (1 - f) + P(b, a + 1) * f) * (1 - g) + (P(b + 1, a) * (1 - f) + P(b + 1, a + 1) * f) * g
PGM = Image.new('L', (2800, 2800)); ImageDraw.Draw(PGM).polygon([(x + 1400, z + 1400) for x, z in zip(C['ground'][::2], C['ground'][1::2])], fill=255); PGM = 1 - blur(np.asarray(PGM).astype(np.float32) / 255, 4.).clip(0, 1)      # (the Postal Ground stays bare earth; everywhere else the old centre is as green as the satellite sees it)
def bare(X, Z): return PGM[np.clip(Z + 1400, 0, 2799).astype(int), np.clip(X + 1400, 0, 2799).astype(int)]
def corecover(x, z): u, v = (x - LMX) / LMS * CC.shape[1] - .5, (z - LMZ) / LMS * CC.shape[0] - .5; a, b = np.clip(u.astype(int), 0, CC.shape[1] - 2), np.clip(v.astype(int), 0, CC.shape[0] - 2); f, g = (u - a)[None, :, None], (v - b)[:, None, None]; P = lambda y, x: CC[y[:, None], x[None]]; return (P(b, a) * (1 - f) + P(b, a + 1) * f) * (1 - g) + (P(b + 1, a) * (1 - f) + P(b + 1, a + 1) * f) * g
shf = lambda A, dx, dz: nshift(A, (-dz, -dx), order=1, mode='nearest', prefilter=False)
def make(ij):
    i, j = ij; x0, z0 = X0 + i * 256, Z0 + j * 256; n = 256 + 2 * MAR; hb = win(H, i, j).astype(np.float32) / 5; tr = win(T, i, j).astype(np.float32) / 5; h = np.maximum(hb, tr * .95); inner = slice(MAR, MAR + 256)
    k = (smax[:, 0] > x0 - MAR) & (smin[:, 0] < x0 + 256 + MAR) & (smax[:, 1] > z0 - MAR) & (smin[:, 1] < z0 + 256 + MAR); sd = near_road(segs[k], x0 - 8., z0 - 8., 544, .5)[16:528, 16:528]; sdw = near_road(segs[k], float(x0 - MAR), float(z0 - MAR), n, 1.); road = np.clip(128 - sd / 6 * 127, 0, 255)
    gr, fl = smooth(GRS, i, j, MAR), smooth(FLD, i, j, MAR); pv = blur(win(PV, i, j).astype(np.float32) / 255, .7); xs, zs = x0 - MAR + np.arange(n) + .5, z0 - MAR + np.arange(n) + .5; X, Z = np.meshgrid(xs, zs); e = np.minimum(sdc(X, Z), np.minimum(Z - LMZ, LMZ + LMS - Z)); w = np.clip(e / 12 + .5, 0, 1)
    if w.max() > 0: cc = corecover(xs, zs) / 255; gr = gr * (1 - w) + np.maximum(cc[..., 0], gr * bare(X, Z)) * w; pv = pv * (1 - w) + cc[..., 1] * (1 - .92 * np.clip((smooth(blur(green.astype(np.float32), 1.2), i, j, MAR) - .5) / .35, 0, 1) * np.clip((sdw - 4) / 3, 0, 1)) * w; fl = fl * (1 - w)
    cl = np.clip(1 - edt(hb < 1.5) / 3.5, 0, 1); cov = np.stack([gr, pv, cl, fl * np.clip(sdw / 5, 0, 1)])[:, inner, inner]; q = np.round(cov * 31) * 8.2
    S = []
    for l in LV:
        hz = math.hypot(l[0], l[2]); dx, dz, tan = l[0] / hz, l[2] / hz, l[1] / hz; A = shf(h, dx * 1.6, dz * 1.6) - 1.6 * tan; d = 1.
        while d * tan < 30 and d < MAR: A = np.maximum(A, shf(A, dx * d, dz * d) - d * tan); d *= 2
        S.append(np.maximum(A, 0))
    S = np.array(S, np.float32); m2 = MAR // 2; h2 = h.reshape(n // 2, 2, n // 2, 2).max((1, 3)); sv = skies(np.pad(h2, 2), m2 + 2 - 0, 128); SVw = zoom(skies(np.pad(h2, 24), 24, n // 2)[0], 2, order=1).astype(np.float32); sv = np.stack([blur(a, .6) for a in sv])
    g = 128 if x0 + 256 > LMX and x0 < LMX + LMS and z0 + 256 > LMZ and z0 < LMZ + LMS else 64; wall = np.zeros((n, n, 3), np.float32); has = np.zeros((n, n), bool)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            y = BAY.get((i + a, j + b))
            if y is not None and len(y): u, v = np.floor(y[:, 0] - xs[0] + .5).astype(int), np.floor(y[:, 2] - zs[0] + .5).astype(int); m = (u >= 0) & (v >= 0) & (u < n) & (v < n); wall[v[m], u[m]] = np.clip(y[m, 3:6], 0, 1) ** 2.2 * .78; has[v[m], u[m]] = True
    if has.any(): ix = edt(~has, return_distances=False, return_indices=True); wall = wall[ix[0], ix[1]]
    G = np.array([.235, .150, .082]) * (1 - gr[..., None]) + np.array([.13, .15, .055]) * gr[..., None]; G = G * (1 - pv[..., None]) + np.array([.34, .31, .27]) * pv[..., None]; rd = np.clip(.5 - sdw * 1.5, 0, 1)[..., None]; cr_ = np.clip(pv * 6 - 4.6, 0, 1)[..., None] * (1 - w[..., None]); G = (G * (1 - rd) + (np.array([.085, .08, .075]) * (1 - cr_) + np.array([.27, .25, .21]) * cr_) * rd).astype(np.float32); ga, gd = [], []
    for y in (1.4, 8.):
        A, D, ok = trace(hb, tr, G, wall, S, SVw, LV, SUNE, SKYE, y, 72, g, float(MAR)); ix = edt(ok == 0, return_distances=False, return_indices=True) if ok.any() else None
        if ix is not None: A, D = A[:, ix[0], ix[1]], D[:, ix[0], ix[1]]
        ga.append(blur(A, (0, .7, .7, 0))); gd.append(blur(D, (0, .8, .8, 0)))
    P = [road.astype(np.uint8)[None], q.astype(np.uint8), (np.clip(np.round(S[:, inner, inner] * 2.5), 0, 127) * 2).astype(np.uint8), (np.round(np.clip(sv, 0, 1) * 63) * 4.04).astype(np.uint8)]
    for k in range(3):
        for y in range(2): a = np.sqrt(np.clip(ga[y][k] / GI[GIN[k]]['scale'], 0, 1)) * 255; P += [(np.round(a / 2) * 2).clip(0, 254).astype(np.uint8).transpose(2, 0, 1), (np.round((np.clip(gd[y][k] * .5 + .5, 0, 1) * 255) / 4) * 4).clip(0, 252).astype(np.uint8).transpose(2, 0, 1)]
    near = [q for a in (-1, 0, 1) for b in (-1, 0, 1) for q in LP.get((i + a, j + b), ())]; P.append((np.clip(pools(np.array(near, np.float64), float(x0), float(z0)), 0, 255) / 4).round().clip(0, 63).astype(np.uint8) * 4 if near else np.zeros((3, 128, 128), np.uint8))
    raw = bytes([g, 0, 0, 0]) + b''.join(np.diff(a, axis=-1, prepend=np.zeros((*a.shape[:-1], 1), np.uint8)).astype(np.uint8).tobytes() for a in P); d = gzip.compress(raw, 9, mtime=0); open(f'{OUT}/l_{i + X0 // 256}_{j + Z0 // 256}.bin.gz', 'wb').write(d)
    if os.environ.get('SEE'): np.savez(f'{W}/see_{i}_{j}.npz', road=road, cov=cov, S=S[:, inner, inner], sv=sv, ga=np.array(ga), gd=np.array(gd), h=h[inner, inner])
    return len(d)
def far():      # the whole town from above, 4096 wide (2.5 m), and the country round it, for everything past the travelling window (square root of the colour)
    from pathlib import Path; n, m = 8192, NZ * 8192 // NX; px = NX / n; xs, zs = X0 + (np.arange(n) + .5) * px, Z0 + (np.arange(m) + .5) * px; ix, iz = np.clip((xs - X0).astype(int), 0, NX - 1), np.clip((zs - Z0).astype(int), 0, NZ - 1); lin = lambda a: ((a / 255 + .055) / 1.055) ** 2.4
    def sat(x, z): c, col = ground(x, z); g = lin(col); y = .25 * g[0] + .6 * g[1] + .15 * g[2]; return np.stack([y + (g[0] - y) * .80, g[1] * 1.10, y + (g[2] - y) * .92], -1)      # (Sentinel-2 sees this earth redder than an eye standing on it)
    def soft(A): y = (A @ [.25, .6, .15])[..., None]; return A * np.where(y > .16, (.16 + (y - .16) * .3) / np.maximum(y, .01), 1)      # (bright bare plots: ten metres of picture mix sheet roofs and earth, on the ground that would be white blotches)
    gx, gz = np.meshgrid(X0 + (np.arange(2048) + .5) * NX / 2048, Z0 + (np.arange(m // 4) + .5) * NZ / (m // 4)); A = sat(gx, gz); ref = np.median(A.reshape(-1, 3), 0); k = .112 / (ref @ [.25, .6, .15]); warm = np.array([1.0, 1.0, 1.0]); log('satellite', ref, k); A = soft(np.clip(A * k * warm, .012, .8)).astype(np.float32); A = np.stack([np.asarray(Image.fromarray(A[..., c]).resize((n, m), Image.BICUBIC)) for c in range(3)], -1)
    h = H[iz][:, ix].astype(np.float32) / 5; t = T[iz][:, ix].astype(np.float32) / 5; pv = PV[iz][:, ix].astype(np.float32)[..., None] / 255; D = np.full((m, n), 6., np.float32)
    for i in range(NX // 256):
        for j in range(NZ // 256): k_ = (smax[:, 0] > X0 + i * 256) & (smin[:, 0] < X0 + i * 256 + 256) & (smax[:, 1] > Z0 + j * 256) & (smin[:, 1] < Z0 + j * 256 + 256); a, b, c, d = i * n * 256 // NX, (i + 1) * n * 256 // NX, j * m * 256 // NZ, (j + 1) * m * 256 // NZ; q = near_road(segs[k_], float(X0 + i * 256), float(Z0 + j * 256), 256, 1.); D[c:d, a:b] = np.asarray(Image.fromarray(q).resize((b - a, d - c), Image.BILINEAR))
    rnd = np.random.default_rng(3); tone = rnd.random((m // 6 + 1, n // 6 + 1)).astype(np.float32); tone = np.repeat(np.repeat(tone, 6, 0), 6, 1)[:m, :n, None]; roof = np.where(tone > .95, np.array([.24, .13, .09]), np.where(tone > .84, np.array([.30, .36, .42]), np.array([.40, .39, .355]) * (.5 + tone * .75))); A = A * (1 - pv * .5) + np.array([.30, .27, .22]) * pv * .5
    rd = np.clip(.5 - D, 0, 1)[..., None]; A = A * (1 - rd) + (np.array([.125, .116, .10]) * (1 - np.clip(pv * 8 - 6, 0, 1)) + np.array([.27, .25, .21]) * np.clip(pv * 8 - 6, 0, 1)) * rd; l = LV[0]; q = np.zeros_like(h)
    for d in (2, 4, 6, 9, 12, 16): s_ = nshift(h, (-l[2] / l[1] * d / px, -l[0] / l[1] * d / px), order=0); q = np.maximum(q, (s_ > d + h) * 1.)
    A = np.where((h > 1.5)[..., None], roof, A); A = np.where(((t > 2) & (t > h))[..., None], np.array([.035, .055, .018]) * (.7 + tone * .8), A); A *= (1 - .55 * q)[..., None]; im = lambda a: Image.fromarray((np.sqrt(np.clip(a * 2, 0, 1)) * 255 + .5).astype(np.uint8)); im(A).resize((4096, m // 2), Image.BOX).save(OUT + '/far.webp', quality=88, method=6)
    gx, gz = np.meshgrid(-7168 + (np.arange(1024) + .5) * 16, -8192 + (np.arange(1024) + .5) * 16); im(soft(np.clip(sat(gx, gz) * k * warm, .012, .8))).save(OUT + '/out.webp', quality=86, method=6); log('far', os.path.getsize(OUT + '/far.webp') // 1024, 'KB')
if __name__ == '__main__' and sys.argv[6:] == ['far']: far(); sys.exit()
if __name__ == '__main__':
    AT = [tuple(map(float, q.split(','))) for q in sys.argv[7:]] if sys.argv[6:7] == ['at'] else None      # at x,z,r ...: only the squares round these places
    a, b = (int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 7 and not AT else (0, 1 << 20); L = [(i, j) for i in range(NX // 256) for j in range(NZ // 256)]; L.sort(key=lambda k: abs(k[0] - 16) + abs(k[1] - 19)); L = [k for k in L if any(math.hypot(X0 + k[0] * 256 + 128 - x, Z0 + k[1] * 256 + 128 - z) < r + 128 for x, z, r in AT)] if AT else L; L = L[a:b]; make(L[0]); log('compiled'); n = 0
    with get_context('fork').Pool(4) as p:
        for k, s in enumerate(p.imap_unordered(make, L[1:], 4)):
            n += s
            if k % 150 == 0: log(k, 'of', len(L), n // 1024, 'KB')
    log(len(L), 'squares', n // 1024, 'KB')
