"""The whole of Yavatmal for the Android app, last step: puts the squares, their light, the boards, the far houses, the hills and the street net into one folder that the app carries (assets/metro).
  python blender/metro_pack.py <work dir> <cells dir> <light dir> <boards dir> <data dir> <out dir> [what ...]     what: cells light boards index (all of them when left out)"""
import sys, os, json, gzip, math, glob, shutil; import numpy as np; from PIL import Image; from multiprocessing import Pool
WK, CD, LD, BD, DATA, OUT = sys.argv[1:7]; WHAT = sys.argv[7:] or ['cells', 'light', 'boards', 'index']; os.makedirs(OUT + '/n', exist_ok=True); M = json.load(open(WK + '/map.json')); X0, X1, Z0, Z1 = M['ext']; LON, LAT, KX, KZ = 78.129098, 20.394415, 104345., 110700.
def one(f): open(f'{OUT}/{os.path.basename(f)}.gz', 'wb').write(gzip.compress(open(f, 'rb').read(), 7, mtime=0)); return os.path.getsize(f'{OUT}/{os.path.basename(f)}.gz')
if __name__ == '__main__':
    if 'cells' in WHAT:
        for f in glob.glob(OUT + '/c_*'): os.remove(f)
        with Pool(4) as p: print('cells', sum(p.imap_unordered(one, glob.glob(CD + '/c_*.bin'), 16)) // 1024, 'KB')
    if 'light' in WHAT: n = 0; [shutil.copy(f, OUT) for f in glob.glob(LD + '/l_*.gz') + [LD + '/far.webp', LD + '/out.webp']]; print('light', sum(os.path.getsize(f) for f in glob.glob(OUT + '/l_*')) // 1024, 'KB')
    if 'boards' in WHAT:
        B = json.load(open(WK + '/boards.json'))['of']; pages = {}
        for i in B.values(): pg = pages.setdefault(i // 80, None) or pages.setdefault(i // 80, Image.open(f'{BD}/page_{i // 80}.png').convert('RGBA')) if pages.get(i // 80) else Image.open(f'{BD}/page_{i // 80}.png').convert('RGBA'); pages[i // 80] = pg; k = i % 80; pg.crop((k % 4 * 512, k // 4 * 102, k % 4 * 512 + 512, k // 4 * 102 + 102)).save(f'{OUT}/n/{i}.webp', quality=88, method=6)
        print('boards', len(B), sum(os.path.getsize(f) for f in glob.glob(OUT + '/n/*')) // 1024, 'KB')
    if 'index' in WHAT:
        cells = [[int(v) for v in os.path.basename(f)[2:-4].split('_')] for f in glob.glob(CD + '/c_*.bin')]; at, D = [], []; by = {}
        srgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]; PC = [srgb(c) for c in ('#e8dcc0', '#d9c39a', '#cfd8d2', '#e3b98f', '#c9a37a', '#b9cfd6', '#dcd3c4', '#c98f6a', '#a9bfa4', '#e5d0a6')]
        for b in M['boxes']: by.setdefault((math.floor(b[0] / 256), math.floor(b[1] / 256)), []).append(b)
        for q in (json.load(open(WK + '/marks.json')).get('mass', []) if os.path.exists(WK + '/marks.json') else []): by.setdefault((math.floor(q[0] / 256), math.floor(q[1] / 256)), []).append([q[0], q[1], q[2], q[3], q[4], 0, 3, 0, .3, None, 0, 0, q[5]])
        for (i, j), L in sorted(by.items()):
            at.append([i, j, len(D), len(L)])
            for n, b in enumerate(L): c = PC[int(b[8] * 997) % 10] if b[6] != 3 else [160, 172, 178]; h = b[12] if b[6] == 3 else b[5] * 3.2 + .6; D.append([b[0] * 5, b[1] * 5, math.remainder(b[2], math.tau) * 10000, b[3] * 10, b[4] * 10, h * 10, ((c[0] >> 3) << 11 | (c[1] >> 2) << 5 | c[2] >> 3), 0])
        A = np.round(np.array(D)).astype(np.int64); A[:, 6] = np.where(A[:, 6] > 32767, A[:, 6] - 65536, A[:, 6]); open(OUT + '/far.bin.gz', 'wb').write(gzip.compress(np.array([len(A)], np.uint32).tobytes() + np.clip(A, -32768, 32767).astype(np.int16).tobytes(), 9, mtime=0))
        z = np.load(DATA + '/dem.npz'); a, bb = z['a'].astype(np.float32), z['b']; s = 160; gx, gz = np.arange(-20000, 22001, s), np.arange(-21000, 21001, s); lon, lat = LON - gx / KX, LAT + gz / KZ; u = np.clip((lon - bb[0]) / (bb[2] - bb[0]) * a.shape[1] - .5, 0, a.shape[1] - 1.01); v = np.clip((bb[3] - lat) / (bb[3] - bb[1]) * a.shape[0] - .5, 0, a.shape[0] - 1.01); i, j = u.astype(int), v.astype(int); f, g = (u - i)[None], (v - j)[:, None]; P = lambda y, x: a[y[:, None], x[None]]; h = (P(j, i) * (1 - f) + P(j, i + 1) * f) * (1 - g) + (P(j + 1, i) * (1 - f) + P(j + 1, i + 1) * f) * g
        open(OUT + '/dem.bin', 'wb').write(np.array([len(gx), len(gz), gx[0], gz[0], s, 0], np.int32).tobytes() + np.round(h).astype(np.int16).tobytes()); print('heights', h.min(), h.max(), 'middle', h[131, 125])
        mk = json.load(open(WK + '/marks.json')) if os.path.exists(WK + '/marks.json') else {}
        areas = [[k, [[[round(c) for c in p] for p in (g[::max(1, len(g) // 80)])] for g in gs], n] for k, gs, n in M['areas'] if k.split('=')[0] in ('natural', 'leisure', 'landuse', 'amenity')]
        json.dump(dict(v='2.1', ext=M['ext'], core=M['core'], cells=sorted(cells), far='far.bin.gz', farAt=at, places=[[p['n'], p['g'], round(p['x'], 1), round(p['z'], 1)] for p in M['places']], areas=areas, rails=[[t, [[round(c) for c in p] for p in l]] for t, l in M['rails']], marks=mk.get('spots', []), flex=mk.get('flex', []), live=mk.get('live', []), hospitals=mk.get('hospitals', [])), open(OUT + '/index.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('index', os.path.getsize(OUT + '/index.json') // 1024, 'KB')
