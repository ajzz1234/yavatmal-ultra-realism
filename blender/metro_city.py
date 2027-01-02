"""The whole of Yavatmal for the Android app, step 2: every house, street and board of the map (blender/metro_map.py) becomes game-ready data, one file per square of 256 m.
  python blender/metro_city.py <work dir> <kit_names.json> <out dir> [i j]
The same kit of modelled facade panels, the same textures and the same light as the middle of the town (blender/city.py): facade bays of 16 bytes, static pieces in tiles of 128 m
(far: always drawn, near: small parts), lane paint, boards with the real names, tanks, poles and wires, trees, what is solid, and places where vehicles and carts stand."""
import sys, os, json, math, gzip, time; import numpy as np; from multiprocessing import get_context
WK, KN, OUT = sys.argv[1:4]; ONLY = tuple(map(int, sys.argv[4:6])) if len(sys.argv) > 5 else None; H0 = os.path.dirname(os.path.abspath(__file__)); T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:5.1f}]', *a, flush=True); os.makedirs(OUT, exist_ok=True)
NAMES = json.load(open(KN)); PI = {n: i for i, n in enumerate(NAMES)}; M = json.load(open(WK + '/map.json')); BX = M['boxes']; BD = {int(k): v for k, v in M['boards'].items()}; TILE, CELL = 128.0, 256.0; LS = json.load(open(H0 + '/../aaa/assets/tex/layers.json'))['size']
MARK = json.load(open(WK + '/marks.json')) if os.path.exists(WK + '/marks.json') else {}; ATLAS = json.load(open(WK + '/boards.json')) if os.path.exists(WK + '/boards.json') else {}
src = open(H0 + '/city.py').read(); cut = lambda a, b: src[src.index(a):src.index(b, src.index(a))]
exec(cut('srgb = lambda', 'log(\'loaded\'')); exec(cut('class Tile:', 'WIDE = Tile()')); exec(cut('PAINT = [(c, w)', 'bays = []')); exec(cut('TRADES = [', '# lime-washed')); TI = {}
def tile(x, z, det=0): return TI.setdefault((math.floor(x / TILE), math.floor(z / TILE), det), Tile())
WIDE = None; exec(cut('def put(P, N, uv', 'for (key, x, z, a, w, d, fl')); put0 = put
def put(P, N, uv, col, layer, *a, **k):      # places are kept in half centimetres round the middle of a tile: what is longer than 80 m is laid in two pieces
    Q = np.asarray(P, np.float32)
    if len(Q) < 5 and np.ndim(N) == 2 and np.ptp(Q, axis=0).max() > 80 and np.ptp(N, axis=0).max() < 1e-3: N = N[0]
    if len(Q) == 4 and np.ptp(Q, axis=0).max() > 80 and k.get('tris') is None and np.ndim(N) == 1:
        U = np.asarray(uv, np.float32); e = 0 if np.linalg.norm(Q[1] - Q[0]) > np.linalg.norm(Q[2] - Q[1]) else 1; h = lambda V, i, j: (V[i] + V[j]) / 2
        for ix in (((0,), (0, 1), (3, 2), (3,)), ((0, 1), (1,), (2,), (3, 2))) if e == 0 else (((0,), (1,), (1, 2), (0, 3)), ((0, 3), (1, 2), (2,), (3,))): g = lambda V: np.array([V[i[0]] if len(i) == 1 else h(V, *i) for i in ix]); put(g(Q), N, g(U), col, layer, *a, **k)
        return
    if len(Q) == 3 and np.ptp(Q, axis=0).max() > 80 and k.get('tris') is None and np.ndim(N) == 1:      # (large triangles of the lakes: halved on their longest side)
        U = np.asarray(uv, np.float32); e = int(np.argmax([np.linalg.norm(Q[(i + 1) % 3] - Q[i]) for i in range(3)])); f = (e + 1) % 3; o = (e + 2) % 3; mq, mu = (Q[e] + Q[f]) / 2, (U[e] + U[f]) / 2
        put(np.array([Q[e], mq, Q[o]]), N, np.array([U[e], mu, U[o]]), col, layer, *a, **k); put(np.array([mq, Q[f], Q[o]]), N, np.array([mu, U[f], U[o]]), col, layer, *a, **k); return
    put0(P, N, uv, col, layer, *a, **k)
exec(cut('def pick(R, L', 'def wall(')); TINT = [hexc(c) for c in ('#c9c6bd', '#3b7ba6', '#a9472d', '#3f7a52', '#d9d2be', '#8a8f92')]
exec(cut('def w(a, dt', 'BY = np.array(bays)').replace('    global off_\n', '    global off_, out\n')); out, off_ = [], 0
# ---------------------------------------------------------------- who stands next to whom
CG = 12.0; GRID = {}; boxes = []
def hgt(b): return b[12] if b[6] == 3 else b[5] * 3.2 + .9
for i, b in enumerate(BX):
    if b[6] == 3: b[12] = min(max(b[12], 4.6), 12)
    boxes.append((b[0], b[1], b[2], b[3] / 2, b[4] / 2, hgt(b)))
for q in MARK.get('mass', []): boxes.append((q[0], q[1], q[2], q[3] / 2, q[4] / 2, q[5]))
for i, (x, z, a, hw, hd, h) in enumerate(boxes):
    r = math.hypot(hw, hd) + .5
    for cx in range(int((x - r) // CG), int((x + r) // CG) + 1):
        for cz in range(int((z - r) // CG), int((z + r) // CG) + 1): GRID.setdefault((cx, cz), []).append(i)
def covered(x, z, y, skip, m=.05):
    for i in GRID.get((int(x // CG), int(z // CG)), ()):
        if i == skip: continue
        bx, bz, a, hw, hd, h = boxes[i]
        if h < y: continue
        dx, dz = x - bx, z - bz; c, s = math.cos(a), math.sin(a)
        if abs(dx * c - dz * s) < hw + m and abs(dx * s + dz * c) < hd + m: return True
    return False
# roads as pieces on a grid: how far is it to the edge of the nearest one
SG = {}; SEG = []
for ri, r in enumerate(M['roads']):
    for (ax, az), (bx, bz) in zip(r['p'], r['p'][1:]):
        k = len(SEG); SEG.append((ax, az, bx, bz, r['h'], ri)); e = r['h'] + 12
        for cx in range(int((min(ax, bx) - e) // 24), int((max(ax, bx) + e) // 24) + 1):
            for cz in range(int((min(az, bz) - e) // 24), int((max(az, bz) + e) // 24) + 1): SG.setdefault((cx, cz), []).append(k)
def road(x, z):
    d = 12.
    for k in SG.get((int(x // 24), int(z // 24)), ()): ax, az, bx, bz, h, _ = SEG[k]; ex, ez = bx - ax, bz - az; t = max(0, min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez + 1e-9))); d = min(d, math.hypot(x - ax - ex * t, z - az - ez * t) - h)
    return d
CLR = {'school': ('#e9dcae', '#8a2f2a'), 'gov': ('#e2c98f', '#7a4a2a'), 'hospital': ('#eef0ee', '#3f7fae'), 'bank': ('#e8e6df', '#2c5a94'), 'hotel': ('#ead6bb', '#7d3b2c'), 'hall': ('#f0e2c8', '#a8482e'), 'cinema': ('#d9c4c0', '#8a2440')}
PANEL = {'medical': 'medical', 'food': 'chai', 'sweets': 'sweets', 'cloth': 'cloth', 'mobile': 'mobile', 'jewel': 'glassfront', 'hardware': 'hardware', 'auto': 'glassfront', 'bank': 'glassfront', 'salon': 'salon', 'gym': 'glassfront', 'shop': 'kirana', 'clinic': 'medical', 'class': 'office', 'hotel': 'glassfront', 'hall': 'gate', 'cinema': 'glassfront', 'hospital': 'glassfront', 'school': 'gate', 'gov': 'gov_arcade'}
class Cell: pass
# what Sentinel-2 (open, 10 m) sees at every house: how bright its roof is (0..1), blue against red
if os.path.exists(WK + '/s2box.npy'): SEE = np.load(WK + '/s2box.npy').astype(float)
else: SEE = np.tile([.16, .55], (len(BX), 1))
SHEETS = [hexc(q) for q in ('#b4b9ba', '#d9dcdb', '#8fb1c9', '#5f8fb4', '#74584a', '#8d8072', '#86a08f')]
def sheetcol(bi, R, big):      # the sheet of a shed: large ones as the satellite sees them, small ones after the mix of the town
    y, br = SEE[bi]
    if big: c = hexc('#e3e5e3') if y > .55 and br < 1.25 else hexc('#5b8fbb') if br > 1.05 else hexc('#a9bccb') if br > .8 else hexc('#c3c4bd') if y > .3 else hexc('#6d5547') if y < .10 or br < .4 else hexc('#97948b')
    else: c = SHEETS[int(R.choice(7, p=[.29, .175 + .1 * min(1, y * 2), .17, .10, .13, .13 - .1 * min(1, y * 2), .005]))]
    return np.clip(c * R.uniform(.9, 1.05), 0, 1)
def terrace(bi, R):      # a flat roof: lime-washed, plain cement, dark with age, rarely red waterproof paint
    y = SEE[bi][0]; u = R.random(); w = min(.86, .26 + 2 * max(0, y - .08)); return (np.array([.90, .89, .85]) if u < w else np.array([.58, .40, .33]) if u > .985 else np.array([.70, .685, .65]) if u < w + (1 - w) * .62 else np.array([.50, .485, .455])) * R.uniform(.9, 1.06)
def solar(fr, w, d, H, R):      # rows of panels on the roofs of offices, hospitals and hostels
    n = int((d - 3) // 2.6); m = int((w - 3) // 6.4)
    for k in range(n):
        for i in range(m):
            if R.random() < .12: continue
            x0 = -w / 2 + 1.6 + i * (w - 3) / max(1, m); x1 = x0 + min(5.9, (w - 3) / max(1, m) - .4); z0 = -d / 2 + 1.7 + k * 2.6; P = [fr(x0, H + .32, z0 + 1.7), fr(x1, H + .32, z0 + 1.7), fr(x1, H + .95, z0), fr(x0, H + .95, z0)]; o = np.array(fr(0, 0, 0)); N = np.array(fr(0, .94, .34)) - o; put(P, N, [(0, 0), (x1 - x0, 0), (x1 - x0, 1.8), (0, 1.8)], [.045, .065, .13], 16, .16, .5); put([(p[0], p[1] - .06, p[2]) for p in P], -N, [(0, 0), (x1 - x0, 0), (x1 - x0, 1.8), (0, 1.8)], [.5, .5, .5], 16, .6, .3, )
            for x in (x0 + .5, x1 - .5): box(fr, x - .04, x + .04, H, H + .8, z0 + .2, z0 + .28, [.6, .61, .62], 16, 'DT', det=1)
def lid(fr, w, d, H, bi, R):      # a sheet roof on posts over the terrace, against sun and rain
    k = R.uniform(.55, 1); L, y0, y1 = w - .3, H + 2.25, H + 2.25 + min(1.0, d * k * .12); z0, z1 = -d / 2 + .1, -d / 2 + d * k; c = sheetcol(bi, R, False); slope(fr, -L / 2, L / 2, z1, y0, z0, y1, c, 12, .3, .5)
    for x in (-L / 2 + .15, L / 2 - .15):
        for z, y in ((z1 - .15, y0), (z0 + .15, y1)): box(fr, x - .05, x + .05, H, y, z - .05, z + .05, [.42, .43, .44], 16, 'DT', rough=.5, metal=.4)
def style(bi, b, g):
    R = np.random.default_rng(1000 + bi); k = b[6]; floors = b[5]; n = max(1, round(b[3] / 3.2)); c = PC[R.choice(len(PC), p=PW)] * R.uniform(.9, 1.03); dado = None if R.random() < .7 else np.clip(c * R.uniform(.62, .85) + np.array([.02, 0, -.02]) * R.random(), 0, 1)
    if g in CLR: c = hexc(CLR[g][0]) * R.uniform(.95, 1.03); dado = hexc(CLR[g][1])
    bset = set(range(n)) if R.random() < .3 else {i for i in range(n) if R.random() < .5}; tiled = k == 1 and floors == 1 and b[8] < .55; new = R.random() < min(.84, .34 + .5 * max(0, math.hypot(b[0] + 100, b[1] + 450) - 500) / 1300)
    return dict(new=100 if new else 0, col=np.clip(c, 0, 1), paint=int(R.integers(0, 12)), door=int(R.integers(0, 9)), win=['win_alu', 'win_wood', 'win_twin', 'win_big'][int(R.choice(4, p=[.42, .24, .2, .14]))], balc=None if floors < 2 or R.random() < .22 or k == 2 else ('balcony' if R.random() < .62 else 'balcony_solid'), bset=bset, brick=k == 1 and R.random() < .13, dado=dado, rim=0 if tiled else (.42 if (bi * .7548) % 1 < .75 else .8), tiled=tiled), R
def wall(C, P0, P1, y0, h, N, col, seed, bi, kind, side, floors, R, st, names):
    P0, P1 = np.array(P0), np.array(P1); w = float(np.hypot(*(P1 - P0)[[0, 2]]))
    if w < .05 or h < .3: return
    n = max(1, round(w / 3.2)); bw = w / n; d = (P1 - P0) / w; yaw = math.atan2(N[0], N[2]); nf = max(1, int((h + .35) // 3.2)); top = h - nf * 3.2
    if top < .25: fh = h / nf; top = 0
    else: fh = 3.2
    trade = tp = None; G = {}; rim = st['rim']; q_ = [R.random() for _ in range(n)]
    for i in range(n):
        c = P0 + d * (bw * (i + .5)); ox, oz = c[0] + N[0] * .32, c[2] + N[2] * .32
        for f in range(nf + (1 if top or rim else 0)):
            hh = fh if f < nf else top + rim; yb = y0 + f * fh
            if covered(ox, oz, yb + min(hh, fh) * .8, bi): continue
            tint = col; paint = st['paint']; q = R.random()
            if f == nf: p = 'blank'
            elif kind == 2: p = (('gate' if i == n // 2 else 'gov_arcade') if side == 0 else 'gov_win') if f == 0 else ('gov_win' if side < 2 or q < .7 else 'office')
            elif side == 0 and kind == 0 and f == 0:
                if i // 2 < len(names): p = trade = PANEL.get(names[i // 2][1], 'kirana'); paint = (bi * 5 + i // 2 * 7) % 12
                else:
                    if i % 2 == 0 or tp is None: trade = pick(R, TRADES + SHUT, [.12, .07, .11, .09, .07, .08, .07, .05, .08, .09, .05, .06, .06]); tp = int(R.integers(0, 12)); C.tr.append((i, trade))
                    p = trade; paint = tp
            elif side == 0 and f == 0: p = 'door_home' if i == st['door'] % n else (pick(R, ['win_ground', 'win_wood', st['win'], 'gate', 'blank'], [.42, .2, .2, .08, .1]))
            elif side == 0: p = 'office' if names and names[0][1] in ('bank', 'class', 'gym', 'clinic') and q < .6 else (st['balc'] if (i in st['bset'] or n < 2) and st['balc'] else pick(R, [st['win'], 'win_twin', 'win_cooler', 'win_ac', 'win_big', 'jali'], [.52, .14, .1, .1, .1, .04]))
            elif st['brick'] and side > 1: p = 'brickwall' if q < .82 else 'win_wood'
            elif side == 1: p = pick(R, ['blank', 'vent', 'blank_pipe', 'win_wood', 'win_cooler', 'jali', st['win']], [.3, .16, .14, .14, .06, .06, .14])
            else: p = pick(R, ['blank', 'blank_pipe', 'vent', st['win'], 'win_wood'], [.5, .1, .1, .18, .12])
            if f == 0 and st['dado'] is not None and p in ('blank', 'win_ground', 'win_wood', 'win_alu', 'win_twin', 'vent', 'blank_pipe', 'gov_win'): tint = st['dado']
            G[f, i] = [p, tint, paint, yb, hh]
    done = set(); same = lambda k, q: k in G and k not in done and G[k][0] == 'blank' and G[k][1] is q
    for f, i in sorted(G):
        if (f, i) in done: continue
        p, tint, paint, yb, hh = G[f, i]; k = 1; done.add((f, i))
        if p == 'blank':
            while (k + 1) * bw <= 6.3 and same((f, i + k), tint): done.add((f, i + k)); k += 1
            if (f + 1, i) in G and hh + G[f + 1, i][4] <= 6.3 and all(same((f + 1, i + j), tint) for j in range(k)): hh += G[f + 1, i][4]; [done.add((f + 1, i + j)) for j in range(k)]
        c = P0 + d * (bw * (i + k / 2)); C.bays.append((c[0], yb, c[2], yaw, bw * k / 3.2, hh / 3.2, PI[p], paint + st['new'], *tint, seed + i * .137 + f * .31))
def slope(fr, x0, x1, z0, y0, z1, y1, col, layer, met=0., rough=.8):      # one side of a pitched roof, top and underside, in frame coordinates
    P = [fr(x0, y0, z0), fr(x1, y0, z0), fr(x1, y1, z1), fr(x0, y1, z1)]; L = math.hypot(z1 - z0, y1 - y0); s = LS[layer]; o = np.array(fr(0, 0, 0)); n = np.array(fr(0, abs(z1 - z0), (y1 - y0) * (1 if z0 > z1 else -1))) - o; n /= np.linalg.norm(n); uv = [(0, 0), (x1 - x0, 0), (x1 - x0, L), (0, L)]; put(P, n, uv, col, layer, rough, met); e = .18 if abs(z1 - z0) > 5 else .07; put([(p[0], p[1] - e, p[2]) for p in P], -n, uv, np.asarray(col) * .55, layer, rough, met)
def gable(fr, w, d, y, rise, eave, col, layer, wc, wl, met=0., rough=.8):
    slope(fr, -w / 2 - eave, w / 2 + eave, d / 2 + eave, y - rise * eave / (d / 2), 0, y + rise, col, layer, met, rough); slope(fr, -w / 2 - eave, w / 2 + eave, -d / 2 - eave, y - rise * eave / (d / 2), 0, y + rise, col, layer, met, rough); o = np.array(fr(0, 0, 0))
    for s in (-1, 1): N = np.array(fr(s, 0, 0)) - o; P = [fr(s * w / 2, y, d / 2), fr(s * w / 2, y, -d / 2), fr(s * w / 2, y + rise, 0)]; put(P, N, [(0, 0), (d, 0), (d / 2, rise)], wc, wl)
def board(C, fr, lx, y, zf, L, hh, key, which, back=1):
    e = 1 / 2048; o = np.array(fr(0, 0, 0)); N = np.array(fr(0, 0, 1)) - o; P = [fr(lx - L / 2, y, zf), fr(lx + L / 2, y, zf), fr(lx + L / 2, y + hh, zf), fr(lx - L / 2, y + hh, zf)]
    if which == 's': s = key; u0, v0 = (s % 4) * .25 + e, (s // 4) / 16 + e; u1, v1 = u0 + .25 - 2 * e, v0 + 1 / 16 - 2 * e; C.shop.append((P, N, [(u0, v1), (u1, v1), (u1, v0), (u0, v0)]))
    else: C.name.append((P, N, key))
    if back: box(fr, lx - L / 2 - .03, lx + L / 2 + .03, y - .03, y + hh + .03, zf - .09, zf - .012, [.13, .13, .14], 16, 'F', rough=.5, metal=.3, det=1)
HAND = {}
for hx_, hz_, hk_, hc_ in json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/metro_hand.json'))['roofs'] + [[q[0], q[1], q[6], q[7]] for q in (lambda h: h['houses'] + h.get('sweep', []))(json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/metro_hand.json')))]:      # roofs round the school of Gandhi Nagar as the satellite shows them, one by one
    for i_, b_ in enumerate(BX):
        if abs(b_[0] - hx_) < 40 and abs(b_[1] - hz_) < 40:
            u_, v_ = (hx_ - b_[0]) * math.cos(b_[2]) - (hz_ - b_[1]) * math.sin(b_[2]), (hx_ - b_[0]) * math.sin(b_[2]) + (hz_ - b_[1]) * math.cos(b_[2])
            if abs(u_) < b_[3] / 2 and abs(v_) < b_[4] / 2: HAND[i_] = (hk_, hc_)
print(len(HAND), 'roofs by hand')
def house(C, bi):
    b = BX[bi]; x, z, a, w, d, fl, kind = b[:7]; names = BD.get(bi, []); g = names[0][1] if names else ''; st, R = style(bi, b, g); hd = HAND.get(bi); kind = 3 if hd and hd[0] == 'shed' else 1 if hd and kind == 3 else kind
    if hd and hd[0] != 'shed': st['tiled'] = hd[0] in ('sheet', 'tile')
    fr = frame(x, z, a); o = np.array(fr(0, 0, 0)); c = st['col']; seed = b[8]; C.tr = []; n = max(1, round(w / 3.2)); bw = w / n; gap = b[11]
    if kind == 3:      # sheds, mills and godowns: a plinth of plastered brick, sheet above, a sheet roof
        h = b[12]; sheet = hexc(hd[1]) if hd else sheetcol(bi, R, w * d > 260); q = min(1.5, h * .3)
        for s, (x0, x1, z0, z1) in enumerate(((-w / 2, w / 2, d / 2, d / 2), (w / 2, -w / 2, -d / 2, -d / 2), (-w / 2, -w / 2, -d / 2, d / 2), (w / 2, w / 2, d / 2, -d / 2))):
            N = np.array(fr(*((0, 0, 1), (0, 0, -1), (-1, 0, 0), (1, 0, 0))[s])) - o
            for y0, y1, cc, ly, ro, me in ((0, q, c * .95, 3, .9, 0), (q, h, sheet, 12, .55, .3)): quad([fr(x0, y0, z0), fr(x1, y0, z1), fr(x1, y1, z1), fr(x0, y1, z0)], N, cc, ly, rough=ro, metal=me)
        m = max(1, int(w // 14)); yaw = math.remainder(a, math.tau)
        for k in range(m): X = fr((k + .5) / m * w - w / 2, 0, d / 2 + .04); s = min(1.5, (h - .6) / 3.2); C.bays.append((X[0], 0, X[2], yaw, min(1.6, w / m / 3.4), s, PI['shut_plain' if R.random() < .5 else 'shut_rust'], int(R.integers(0, 12)), .62, .62, .6, seed + k * .37))
        if w > d: gable(fr, w, d, h, min(d * .13, 3.4), .5, sheet * .9, 12, sheet, 12, .3, .55)
        else: gable(frame(x, z, a + math.pi / 2), d, w, h, min(w * .13, 3.4), .5, sheet * .9, 12, sheet, 12, .3, .55)
        C.solid.append((x, z, a, w / 2, d / 2, h + .4, -1)); top = h
        for i, (nm, gg) in enumerate(names): L = min(w * .8, 8.5); board(C, fr, 0, min(h - 1.9, 3.6), d / 2 + .16, L, L / 5, nm + '|' + gg, 'n')
        return
    H = (3.05 + 3.2 * (max(1, fl) - 1) if hd else 3.05) if st['tiled'] else fl * 3.2 + .9
    for side, (x0, z0, x1, z1, N) in enumerate(((-w / 2, d / 2, w / 2, d / 2, (0, 0, 1)), (w / 2, -d / 2, -w / 2, -d / 2, (0, 0, -1)), (-w / 2, -d / 2, -w / 2, d / 2, (-1, 0, 0)), (w / 2, d / 2, w / 2, -d / 2, (1, 0, 0)))): wall(C, fr(x0, 0, z0), fr(x1, 0, z1), 0, H, np.array(fr(*N)) - o, c, seed, bi, kind, side, fl, R, st, names)
    if st['tiled']:
        lay, cc, me, ro = (13, hexc(('#53648a', '#5a6888', '#5f6072', '#74605f')[int(R.integers(0, 4))]) * R.uniform(.8, 1.1), 0, .9) if (hd[0] == 'tile' if hd else b[8] < .085) else (12, hexc(hd[1]) if hd else sheetcol(bi, R, False), .25, .6); rise = min(w, d) * .5 * (.42 if lay == 13 else .22); fg = fr if w >= d else frame(x, z, a + math.pi / 2); ww, dd = max(w, d), min(w, d); gable(fg, ww, dd, H, rise, .38, cc, lay, c, 0, me, ro); C.solid.append((x, z, a, w / 2, d / 2, H + rise * .6, -1)); ph = 0
    else:
        rc = hexc(hd[1]) if hd else terrace(bi, R); quad([fr(-w / 2, H, d / 2), fr(w / 2, H, d / 2), fr(w / 2, H, -d / 2), fr(-w / 2, H, -d / 2)], [0, 1, 0], rc, 2, rough=.9); ph = st['rim']; q = .13; cc = np.clip(c * 1.02, 0, 1); C.solid.append((x, z, a, w / 2, d / 2, H, -1)); on = w * d > 330 and (kind == 2 or g in ('hospital', 'school', 'gov', 'hotel')) and R.random() < .6
        if on: solar(fr, w, d, H, R)
        elif not hd and w * d < 260 and min(w, d) > 4.5 and R.random() < .10: lid(fr, w, d, H, bi, R); ph = min(ph, .42); fl = 1 if fl > 2 else fl
        for x0, x1, z0, z1, sk in ((-w / 2, w / 2, d / 2 - q, d / 2, 'DFLR'), (-w / 2, w / 2, -d / 2, -d / 2 + q, 'DBLR'), (-w / 2, -w / 2 + q, -d / 2 + q, d / 2 - q, 'DFBL'), (w / 2 - q, w / 2, -d / 2 + q, d / 2 - q, 'DFBR')): box(fr, x0, x1, H, H + ph, z0, z1, cc, 1, sk, det=1)
        for f_ in range(1, fl): box(fr, -w / 2 + .07, w / 2 - .07, f_ * 3.2 - .12, f_ * 3.2 + .02, d / 2, d / 2 + .55, cc, 0, 'BLR', det=1)
        if fl >= 2 and w > 6 and d > 7 and R.random() < .42:      # the room at the head of the stairs, with its own tank on top
            sx = -1 if R.random() < .5 else 1; x0 = sx * (w / 2 - 1.5) - 1.3; z0 = -d / 2 + .2; box(fr, x0, x0 + 2.6, H, H + 2.35, z0, z0 + 3.3, cc, 0, 'DT'); box(fr, x0 - .18, x0 + 2.78, H + 2.35, H + 2.47, z0 - .18, z0 + 3.75, [.72, .69, .63], 5, ''); quad([fr(x0 + .85, H, z0 + 3.32), fr(x0 + 1.75, H, z0 + 3.32), fr(x0 + 1.75, H + 1.95, z0 + 3.32), fr(x0 + .85, H + 1.95, z0 + 3.32)], np.array(fr(0, 0, 1)) - o, TINT[bi % 6] * .6, 16, rough=.6, det=1); p = fr(x0 + 1.3, H + 2.47, z0 + 1.6); C.tank.append((*p, R.random() * 6.28, .85 + .3 * R.random(), 0 if R.random() < .62 else 1)); p = fr(x0 + 1.3, 0, z0 + 1.65); C.solid.append((p[0], p[2], a, 1.3, 1.65, H + 2.47, H - .2))
    if kind == 0 and fl:
        if R.random() < .42 and gap > .8:
            tc = TINT[int(R.integers(0, 6))]; e = min(1.0 + R.random() * .5, max(.7, gap)); P = [fr(-w / 2 + .1, 3.0, d / 2 + .04), fr(w / 2 - .1, 3.0, d / 2 + .04), fr(w / 2 - .1, 2.6, d / 2 + e), fr(-w / 2 + .1, 2.6, d / 2 + e)]; N = np.array(fr(0, .94, .34)) - o; put(P, N, [(0, 0), (w, 0), (w, e), (0, e)], tc, 12, .5, .35); put([(p[0], p[1] - .015, p[2]) for p in P], -N, [(0, 0), (w, 0), (w, e), (0, e)], tc * .6, 12, .5, .35)
        for i, tr in C.tr:
            if tr.startswith('shut') and R.random() < .45: continue
            k = min(2, n - i); L = min(k * bw - .3, 4.6); hh = min(L / 4, .95); L = hh * 4; lx = (i + k / 2) * bw - w / 2; ti = {'kirana': 0, 'medical': 1, 'cloth': 2, 'mobile': 3, 'chai': 4, 'hardware': 5, 'sweets': 6}.get(tr, 7); q = fr(lx, 0, d / 2 + .96)
            if not covered(q[0], q[2], 3.5, bi): board(C, fr, lx, 2.98, d / 2 + .66, L, hh, ti * 8 + int(R.integers(0, 8)), 's', 0)
    for i, (nm, gg) in enumerate(names):      # the real name over its door
        if kind == 2 or gg in ('hospital', 'hotel', 'hall', 'cinema'):
            L = min(max(w * .62, 3.2), 9.5); hh = L / 5; y = 3.28 if H > 3.3 + hh else 2.7; board(C, fr, 0, y, d / 2 + .7, L, hh, nm + '|' + gg, 'n')
            if gg == 'hospital':      # a red cross on the wall, lit at night
                yy = min(H - .6, y + hh + .9)
                for ww, hh_ in ((.9, .3), (.3, .9)): box(fr, w / 2 - 1.1 - ww / 2, w / 2 - 1.1 + ww / 2, yy - hh_ / 2, yy + hh_ / 2, d / 2 + .02, d / 2 + .12 + ww * .02, [.86, .08, .07], 16, 'BD', rough=.4, fx=70, det=1)
        else: L = min(min(2, n - 2 * i) * bw - .16, 6); lx = (2 * i + min(2, n - 2 * i) / 2) * bw - w / 2; board(C, fr, lx, 2.96, d / 2 + .68, L, L / 5, nm + '|' + gg, 'n')
    if ph and (fl > 1 or R.random() < .5):
        for k in range(int(R.random() * 2.3)): C.tank.append((*fr((R.random() - .5) * (w - 2.2), H, (R.random() - .5) * (d - 2.2)), R.random() * 6.28, .85 + .4 * R.random(), 0 if R.random() < .62 else 1 if R.random() < .7 else 2))
    if ph and R.random() < .3: C.dish.append((*fr((R.random() - .5) * (w - 2), H, (R.random() - .5) * (d - 2)), R.random() * .8 + 3.6, .8 + .3 * R.random()))
    # a garden wall with a gate in front of the houses that stand back from their lane
    if kind in (1, 2) and gap > 2.4 and w > 4.5 and (kind == 2 or R.random() < .62):
        e = min(gap - .55, 4.2 if kind == 1 else 9); zf = d / 2 + e; gt = (st['door'] % n + .5) * bw - w / 2 if kind == 1 else 0; gw = 1.5 if kind == 1 else 2.6; hh = 1.35 + .35 * R.random(); L0, L1 = -w / 2 - .4, w / 2 + .4; cc = np.clip(c * R.uniform(.75, 1), 0, 1)
        ok = lambda lx, lz: (lambda q: road(q[0], q[2]) > .3 and not covered(q[0], q[2], .5, bi))(fr(lx, 0, lz))
        if all(ok(L0 + (L1 - L0) * t, zf) for t in (0, .25, .5, .75, 1)) and ok(L0, d / 2 + e * .5) and ok(L1, d / 2 + e * .5):
            def bar(x0, x1, z0, z1):
                if min(x1 - x0, z1 - z0) < .05: return
                box(fr, x0, x1, 0, hh, z0, z1, cc, 1, 'D', det=1); box(fr, x0 - .04, x1 + .04, hh, hh + .06, z0 - .04, z1 + .04, [.7, .67, .62], 5, 'D', det=1); p = fr((x0 + x1) / 2, 0, (z0 + z1) / 2); C.solid.append((p[0], p[2], a, (x1 - x0) / 2, (z1 - z0) / 2, hh + .06, -1))
            bar(L0, max(L0, gt - gw), zf - .07, zf + .07); bar(min(L1, gt + gw), L1, zf - .07, zf + .07); bar(L0 - .07, L0 + .07, d / 2 + .1, zf); bar(L1 - .07, L1 + .07, d / 2 + .1, zf)
            for s in (-1, 1): box(fr, gt + s * (gw + .16) - .19, gt + s * (gw + .16) + .19, 0, hh + .45, zf - .19, zf + .19, cc, 0, 'D', det=1)
            if R.random() < .5:      # one leaf of the gate shut
                C.rail.append((fr(gt - gw, .08, zf), fr(gt, .08, zf), hh, TINT[(bi * 3) % 6] * .7))
    # what stands before the door
    if gap > .9 and kind != 2:
        zf = d / 2 + min(max(gap * .55, .8), 2.2)
        if kind == 0 and R.random() < .36: q = R.random(); p = fr(R.uniform(-.35, .35) * w, 0, d / 2 + min(gap * .6, 1.25)); C.folk.append((0, p[0], .02, p[2], a + math.pi + R.uniform(-.5, .5) if q < .6 else a + R.uniform(-.6, .6)))      # a customer, or the shopkeeper looking out
        elif kind == 1 and R.random() < .07: p = fr((st['door'] % n + .5) * bw - w / 2 + R.uniform(-.7, .7), 0, d / 2 + min(gap * .6, .9)); C.folk.append((0, p[0], .02, p[2], a + R.uniform(-.9, .9)))
        if kind == 0 and R.random() < .66:
            m = min(int(w / .95), 2 + int(R.integers(0, 5))); s0 = R.uniform(-w / 2 + .5, max(-w / 2 + .6, w / 2 - m * .95))
            for k in range(m):
                p = fr(s0 + k * .95, 0, zf); q = R.random()
                if road(p[0], p[2]) > -.9 and not covered(p[0], p[2], 1, bi, .9): C.spot.append(('moped' if q < .45 else 'scooter' if q < .66 else 'moto' if q < .85 else 'bullet', p[0], 0, p[2], a + (R.random() - .5) * .2))
        elif kind == 1 and R.random() < .40:
            p = fr(R.uniform(-.3, .3) * w, 0, d / 2 + min(max(gap * .5, .7), 1.6)); C.spot.append((['moped', 'moto', 'scooter', 'cycle', 'bullet'][int(R.choice(5, p=[.32, .26, .2, .16, .06]))], p[0], 0, p[2], a + math.pi / 2 + (R.random() - .5) * .3))
            if R.random() < .3: q = fr((p[0] - x) * math.cos(a) - (p[2] - z) * math.sin(a) + (2.1 if R.random() < .5 else -2.1), 0, d / 2 + min(max(gap * .5, .7), 1.6)); (road(q[0], q[2]) > .3 and not covered(q[0], q[2], .5, bi, .7)) and C.spot.append((['cycle', 'moped', 'pot', 'sack'][int(R.integers(0, 4))], q[0], 0, q[2], a + math.pi / 2 + (R.random() - .5) * .4))
        elif kind == 0 and R.random() < .6 and gap > 2:
            p = fr(R.uniform(-.3, .3) * w, 0, d / 2 + gap - .9); C.spot.append((['cart', 'cart2', 'stall', 'kiosk', 'pedicab', 'cow', 'dog'][int(R.choice(7, p=[.2, .16, .1, .14, .12, .16, .12]))], p[0], 0, p[2], a + math.pi))
# ---------------------------------------------------------------- streets: lane paint, poles and wires
CELLS = {}; at_ = lambda x, z: (math.floor(x / CELL), math.floor(z / CELL)); SDF = np.load(WK + '/../core/in.npy'); sdc = lambda x, z: SDF[np.clip(np.asarray(z, float) + 1400, 0, 2799).astype(int), np.clip(np.asarray(x, float) + 1400, 0, 2799).astype(int)]; inside = lambda x, z: sdc(x, z) > 0
for i, b in enumerate(BX): CELLS.setdefault(at_(b[0], b[1]), dict(b=[], t=[], pole=[], span=[], paint=[], extra=[]))['b'].append(i)
get = lambda x, z: CELLS.setdefault(at_(x, z), dict(b=[], t=[], pole=[], span=[], paint=[], extra=[]))
for t in M['trees']: get(t[0], t[1])['t'].append(t)
POLES = []; pg = {}
def walk(p, step, s0=0.):
    s = s0; acc = 0
    for (ax, az), (bx, bz) in zip(p, p[1:]):
        L = math.hypot(bx - ax, bz - az)
        while s < acc + L and L > 0: t = (s - acc) / L; yield ax + (bx - ax) * t, az + (bz - az) * t, math.atan2(bx - ax, bz - az), s; s += step
        acc += L
for ri, r in enumerate(M['roads']):
    h, L = r['h'], sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(r['p'], r['p'][1:]))
    if r['r'] >= 2:
        for x, z, th, s in walk(r['p'], 6.0, 1.5):
            if inside(x, z): continue
            q = get(x, z)['paint']
            if not r['one'] and int(s / 6) % 2 == 0: q.append((x, z, th, 0, .12, 3.0))
            if r['r'] >= 3: q += [(x, z, th, sd * (h - .35), .11, 6.02) for sd in (-1, 1)]
    if r['c'] in ('track', 'path', 'footway', 'service') or L < 22: continue
    side = 1 if (ri * .618) % 1 > .5 else -1
    for sd in ((side,) if r['r'] < 4 else (-1, 1)):
        prev = None
        for x, z, th, s in walk(r['p'], 33.0 if r['r'] >= 2 else 38.0, 9.0):
            d = sd * (h + (.75 if r['r'] >= 2 else .45)); px, pz = x + math.cos(th) * d, z - math.sin(th) * d
            if inside(px, pz) or road(px, pz) < .12 or covered(px, pz, 2, -1, .25): prev = None; continue
            if any(math.hypot(px - POLES[j][0], pz - POLES[j][1]) < 14 for cx in (-1, 0, 1) for cz in (-1, 0, 1) for j in pg.get((int(px // 14) + cx, int(pz // 14) + cz), ())): prev = None; continue
            k = len(POLES); POLES.append((round(px, 2), round(pz, 2), sd, round(th, 4), 1 if k % 11 == 4 else 2 if k % 5 == 2 else 0)); pg.setdefault((int(px // 14), int(pz // 14)), []).append(k); get(px, pz)['pole'].append(k)
            if prev is not None and math.hypot(POLES[prev][0] - px, POLES[prev][1] - pz) < 46: get(px, pz)['span'].append((prev, k))
            prev = k
# ---------------------------------------------------------------- beside the main roads: footpaths with a painted kerb, dividers with plants, stalls, rows of bikes, cattle; dry bushes on open ground
built = lambda x, z, cx, sz: any(covered(x + cx * k, z + sz * k, 1, -1) for k in (3, 6, 9, 12)); clear = lambda x, z, m=.9: road(x, z) > .35 and not covered(x, z, .5, -1, m) and not inside(x, z)
# (u along the road, v away from it, how it is turned: 0 faces the road as the old carts do, 5 anyhow, 6 along the road, 7 parked against the edge, 8 a stall that faces the road)
WALKS, SC = [], {'chai': [('kiosk', 0, 1.0, 0), ('parasol', 2.7, .1, 0), ('table', 2.7, .1, .3), ('chair', 3.6, .1, 1), ('chair', 2.7, 1.0, 2), ('chair', 1.8, .1, 3), ('gas', -1.4, 1.3, 0), ('stool', 4.6, .6, 1)], 'tea': [('tea', 0, 1.0, 8), ('stool', 1.9, .3, 1), ('stool', 2.6, .8, 1), ('gas', -1.8, 1.2, 0)], 'cart': [('cart', 0, .5, 0), ('stool', 1.5, .8, 1), ('crate', -1.4, 1.1, 2)], 'cart2': [('cart2', 0, .5, 0), ('crate', 1.5, 1.1, 1)],
    'tarp_veg': [('tarp_veg', 0, 1.0, 8), ('sack', 2.2, 1.1, 1), ('crate', -2.2, 1.0, 2)], 'tarp_cloth': [('tarp_cloth', 0, 1.0, 8)], 'tarp_ware': [('tarp_ware', 0, 1.0, 8), ('pcrate', 2.3, 1.0, 1)], 'vendor_a': [('vendor_a', 0, .8, 8)], 'vendor_b': [('vendor_b', 0, .8, 8), ('crate', -1.7, .9, 2)], 'snackcart': [('snackcart', 0, .7, 8), ('tableset', 3.2, .9, 5)],
    'market': [(('tarp_veg', 'vendor_a', 'tarp_ware', 'vendor_b', 'tarp_cloth')[k], (k - 2) * 3.7, 1.0, 8) for k in range(5)], 'gumti': [('kiosk', 0, 1.0, 0), ('stool', 1.7, .4, 1), ('crate', -1.5, .9, 2)],
    'stall': [('stall', 0, .8, 0), ('crate', -1.7, .2, 1), ('pcrate', -1.1, .1, 2), ('sack', 1.9, .4, 1), ('sack', 2.3, .7, 2)], 'bikes': [], 'cattle': [('cow', 0, .2, 5), ('cow', 3, .6, 5)], 'buffalo': [('buffalo', 0, .2, 5)], 'goats': [('goat', 0, .6, 5), ('goat', 1.4, .9, 5), ('goat', 2.3, .3, 5)], 'dogs': [('dog', 0, .8, 5), ('dog', 1.2, .4, 5)], 'cycles': [('cycle', k * .72, .7, 7) for k in range(4)], 'pedicab': [('pedicab', 0, -.1, 6)], 'goods': [('barrel', 0, 1.2, 1), ('drum', .8, 1.3, 2), ('sack', 1.7, 1.2, 3), ('pcrate', 2.4, 1.1, 1)], 'pots': [('pot', k * .5, .9 + .3 * (k % 2), 1) for k in range(5)], 'bin': [('sbin', 0, .8, 0)],
    'heap': [('rubble', 0, 1.1, 5), ('cement', 1.6, 1.2, 8)], 'site': [('rubble', 0, .9, 5), ('rubble', 1.3, 1.4, 5), ('drum', 2.4, 1.2, 2), ('cement', -1.5, 1.2, 8)], 'rubbish': [('bags', 0, 1.0, 8), ('sbin', 1.5, 1.0, 0)]}
FIXED = {'tea', 'tarp_veg', 'tarp_cloth', 'tarp_ware', 'vendor_a', 'vendor_b', 'snackcart', 'tableset', 'rubble', 'cement', 'bags', 'cartons', 'crates', 'tyres'}; SIZE = {'kiosk': 1.15, 'cart': 1.15, 'cart2': 1.15, 'stall': 1.3, 'cow': 1.1, 'buffalo': 1.2, 'pedicab': 1.1, 'tarp_veg': 1.6, 'tarp_cloth': 1.6, 'tarp_ware': 1.6, 'tea': 1.45, 'vendor_a': 1.2, 'vendor_b': 1.2, 'snackcart': 1.1, 'tableset': 1.1}; CLOTH = ['#a8231a', '#1c5fa8', '#14703f', '#b8480f', '#d9b13b', '#e6e0d0', '#6d1c5c', '#2f6c9c']; CLOTH = [int(c[1:], 16) for c in CLOTH]
# who stands about it: [sits, along, towards the road (+) or behind (-), turned: 0 to the road, 1 to the stall]
WHO = {'tea': [(0, -.3, -.02, 0), (0, .8, 1.5, 1), (0, 1.3, 1.6, 1)], 'tarp_veg': [(0, .3, -.45, 0), (0, -.7, 1.75, 1)], 'tarp_cloth': [(0, .3, -.45, 0), (0, .6, 1.8, 1)], 'tarp_ware': [(0, .3, -.45, 0)], 'vendor_a': [(0, .6, -.35, 0), (0, -.4, 1.5, 1)], 'vendor_b': [(0, .6, -.35, 0)], 'snackcart': [(0, 0, -.85, 0), (0, .5, 1.25, 1), (0, -.6, 1.3, 1)], 'cart': [(0, 0, -1.0, 0), (0, .5, 1.15, 1)], 'cart2': [(0, 0, -1.0, 0)], 'stall': [(0, .2, -1.0, 0), (0, -.5, 1.6, 1)], 'kiosk': [(0, .5, 1.5, 1), (0, -.4, 1.6, 1)]}
MIX = {'town': dict(bikes=.27, market=.05, tarp_veg=.06, tarp_cloth=.045, tarp_ware=.045, vendor_a=.05, vendor_b=.05, chai=.05, tea=.05, gumti=.05, cart=.055, cart2=.05, snackcart=.03, stall=.04, cattle=.03, buffalo=.01, goats=.015, dogs=.03, cycles=.035, pedicab=.03, goods=.03, pots=.01, bin=.02, heap=.02, rubbish=.015), 'lane': dict(bikes=.20, cycles=.09, dogs=.07, cattle=.05, goats=.035, buffalo=.02, goods=.05, chai=.02, tea=.03, gumti=.06, stall=.02, cart=.05, cart2=.03, vendor_a=.02, tarp_veg=.02, bin=.03, heap=.05, site=.04, rubbish=.05, pots=.02)}
KEYS = {k: list(v) for k, v in MIX.items()}; KP = {k: np.array(list(v.values())) / sum(v.values()) for k, v in MIX.items()}; RS = np.random.default_rng(77); TAKEN = {}
def fits(x, z, r):
    a, b = int(x // 4), int(z // 4)
    return not any(math.hypot(x - u, z - v) < r + e for i in (-1, 0, 1) for j in (-1, 0, 1) for u, v, e in TAKEN.get((a + i, b + j), ()))
def takes(x, z, r): TAKEN.setdefault((int(x // 4), int(z // 4)), []).append((x, z, r))
# the dividers: where the two halves of a road run side by side (metro_ways.py)
DV = {}; ondiv = lambda x, z, m=.7: any(math.hypot(x - u, z - v) < w_ + m for a_ in (-1, 0, 1) for b_ in (-1, 0, 1) for u, v, w_ in DV.get((int(x // 8) + a_, int(z // 8) + b_), ()))
if os.path.exists(WK + '/streets.json.gz'):
    for s in json.loads(gzip.open(WK + '/streets.json.gz').read()):
        gap = s[7]
        if not gap: continue
        P = np.cumsum(np.array(s[4], float).reshape(-1, 2), 0) / 5; h = s[1] / 10; D = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); run = 0
        for x, z, th, t in walk([tuple(p) for p in P], 3.0, 1.5):
            i = min(max(int(np.searchsorted(D, t)), 1), len(P) - 1); g = min(gap[i - 1], gap[i]) / 2; W = g - 2 * h - .3
            if g < 3 or inside(x, z) or W > 26: run = 0; continue
            W = max(W, .5); c, n = math.cos(th), math.sin(th); e = g / 2 - h
            if any(road(x + n * k, z + c * k) < min(e, 1.) - .45 for k in (-2.6, 0, 2.6)) or covered(x, z, .5, -1, .3): run = 0; continue
            q = get(x, z); q.setdefault('kerb', []).append((x, z, th, 0, W)); run += 1; [DV.setdefault((int((x + n * u) // 8), int((z + c * u) // 8)), []).append((x + n * u, z + c * u, W / 2)) for u in (-1, 0, 1)]
            if W > 1.1 and run % 1 == 0 and RS.random() < .72: o = RS.uniform(-1, 1) * max(0, W / 2 - .8); q['t'].append([round(x + c * o + n * RS.uniform(-.8, .8), 2), round(z - n * o + c * RS.uniform(-.8, .8), 2), 4, round(float(RS.uniform(.34, .5)), 2)])
for ri, r in enumerate(M['roads']):
    h = r['h']
    if r['c'] in ('track', 'path', 'footway', 'service'): continue
    if r['r'] >= 3 or r['r'] == 2 and h >= 3.4:
        for x, z, th, s in walk(r['p'], 6.0, 3.0):
            c, n = math.cos(th), math.sin(th)
            for sd in (-1, 1):
                ox, oz = c * sd, -n * sd; px, pz = x + ox * (h + 1.2), z + oz * (h + 1.2)
                if inside(px, pz) or road(px, pz) < .95 or ondiv(px, pz) or ondiv(x + ox * (h + .1), z + oz * (h + .1), .3) or not all(clear(px + n * k, pz + c * k, .2) for k in (-2.4, 0, 2.4)) or not built(px, pz, ox, oz): continue
                WALKS.append((round(px, 2), round(pz, 2), round(th, 4), 1.05, 3.1, 225)); get(px, pz).setdefault('kerb', []).append((x + ox * (h + .09), z + oz * (h + .09), th, sd, 0))
MASTS = lambda X, Z, m: any(math.hypot(X - POLES[j][0], Z - POLES[j][1]) < m for a_ in (-1, 0, 1) for b_ in (-1, 0, 1) for j in pg.get((int(X // 14) + a_, int(Z // 14) + b_), ()))
for ri, r in enumerate(M['roads']):
    h = r['h']
    if r['c'] in ('track', 'path', 'footway', 'service'): continue
    step = 15. if r['r'] >= 3 else 19. if r['r'] == 2 else 38. if r['r'] == 1 else 58.; big = 'town' if r['r'] >= 2 else 'lane'
    for x, z, th, s in walk(r['p'], step, step * ((ri * .618) % 1)):
        c, n = math.cos(th), math.sin(th)
        for sd in (-1, 1):
            ox, oz = c * sd, -n * sd; u0 = (RS.random() - .5) * step * .4; x0, z0 = x + n * u0 + ox * (h + 1.0), z + c * u0 + oz * (h + 1.0)
            if inside(x0, z0) or ondiv(x0, z0, 1.6) or RS.random() > (.88 if big == 'town' else .72): continue
            near = built(x0, z0, ox, oz)
            for turn in range(3):      # what does not fit in this place gives way to something smaller
                k = KEYS[big][int(RS.choice(len(KEYS[big]), p=KP[big]))]
                if not near and k not in (('cattle', 'goats', 'dogs', 'buffalo', 'gumti', 'tea', 'cart', 'vendor_a') if big == 'town' else ('cattle', 'goats', 'dogs', 'buffalo')): continue
                L = [(('moped', 'scooter', 'moto', 'bullet')[int(RS.choice(4, p=[.42, .26, .2, .12]))], j * .95, .9, 7) for j in range(3 + int(RS.integers(0, 6)))] if k == 'bikes' else SC[k]; got = 0
                for kind, u, v, w_ in L:
                    X, Z = x0 + n * u + ox * v, z0 + c * u + oz * v; out_ = math.atan2(ox, oz); sz = SIZE.get(kind, .62 if w_ == 7 else .5)
                    if not clear(X, Z, max(.75, sz * .9)) or w_ == 8 and not all(clear(X + n * e, Z + c * e, .5) for e in (-sz, sz)) or MASTS(X, Z, sz * .75 + .3) or not fits(X, Z, sz * .74): continue
                    got += 1; takes(X, Z, sz * .74); f = out_ + math.pi; q = get(X, Z)
                    if kind in FIXED: q.setdefault('fix', []).append((kind, X, .02, Z, f + RS.uniform(-.09, .09) if w_ == 8 else RS.uniform(0, 6.28), CLOTH[int(RS.integers(0, 8))] if kind not in ('rubble', 'cement', 'bags') else 0))
                    else: q.setdefault('spot', []).append((kind, X, 0, Z, out_ if w_ == 0 else f + RS.uniform(-.14, .14) - .2 if w_ == 7 else th if w_ == 6 else RS.uniform(0, 6.28)))
                    if kind == 'chair' and RS.random() < .55: q.setdefault('folk', []).append((1, X, .02, Z, q['spot'][-1][4]))
                    if kind == 'tableset': [q.setdefault('folk', []).append((1, X + math.sin(b) * .85, .02, Z + math.cos(b) * .85, b + math.pi)) for b in [q['fix'][-1][4] + e * math.pi / 2 for e in range(4)] if RS.random() < .55]
                    for i, (sit, lx, lz, t_) in enumerate(WHO.get(kind, ())):
                        if i and RS.random() < .45: continue
                        fx, fz = math.sin(f), math.cos(f); px, pz = X + lx * fz + lz * fx, Z - lx * fx + lz * fz
                        if road(px, pz) > -.6: q.setdefault('folk', []).append((sit, px, .02, pz, f if not t_ else f + math.pi + lx * .3))
                if got: break
# dry bushes: on open ground, along walls and at the edges of the fields, never on a road or against a house
for (i, j), q in list(CELLS.items()):
    if not (-17 < i < 25 and -20 < j < 20): continue
    for _ in range(64):
        x, z = (i + RS.random()) * CELL, (j + RS.random()) * CELL
        if inside(x, z) or road(x, z) < 1.6 or covered(x, z, .3, -1, 1.3) or math.sin(x * .021 + 1.3) * math.sin(z * .027) + .35 * math.sin(x * .11) < .12: continue
        q['t'].append([round(x, 1), round(z, 1), 4, round(float(RS.uniform(.35, 1.0)), 2)])
        if RS.random() < .5: a_ = RS.random() * 6.28; x += math.cos(a_) * 1.5; z += math.sin(a_) * 1.5; q['t'].append([round(x, 1), round(z, 1), 4, round(float(RS.uniform(.3, .7)), 2)]) if road(x, z) > 1.4 and not covered(x, z, .3, -1, 1.) else None
json.dump(WALKS, open(WK + '/walks.json', 'w')); log(len(WALKS), 'pieces of footpath', sum(len(q.get('kerb', [])) for q in CELLS.values()), 'kerbs', sum(len(q.get('spot', [])) for q in CELLS.values()), 'things beside the roads', sum(len(q.get('fix', [])) for q in CELLS.values()), 'stalls and heaps', sum(len(q.get('folk', [])) for q in CELLS.values()), 'people at them')
log(len(CELLS), 'cells', len(POLES), 'poles'); json.dump(POLES, open(WK + '/poles.json', 'w')); X0_, X1_, Z0_, Z1_ = (int(v // CELL) for v in M['ext']); CELLS = {k: v for k, v in CELLS.items() if X0_ <= k[0] < X1_ and Z0_ <= k[1] < Z1_}
for k, m in enumerate(MARK.get('at', [])): get(m[0], m[1])['extra'].append(k)
if MARK: LZ = {k: v for k, v in np.load(WK + '/marks.npz').items()}; LO = np.concatenate([[0], np.cumsum(LZ['n'])])
def make(ij):
    global TI, out, off_
    TI, out, off_ = {}, [], 0; i, j = ij; q = CELLS[ij]; C = Cell(); C.bays, C.shop, C.name, C.tank, C.dish, C.solid, C.spot, C.rail, C.tr = [[] for _ in range(9)]; C.folk = []; cx, cz = (i + .5) * CELL, (j + .5) * CELL
    for b in q['b']: house(C, b)
    for x, z, th, sd, W in q.get('kerb', []):
        c, s = math.cos(th), math.sin(th); fr = lambda a, y, b: (x + c * a + s * b, y, z - s * a + c * b); up = [0, 1, 0]
        if sd:      # a low kerb, black and white, along the footpath
            for k in range(6): b0 = k - 3; cc = [.70, .69, .65] if k % 2 else [.07, .07, .07]; quad([fr(-sd * .08, 0, b0), fr(-sd * .08, 0, b0 + 1), fr(-sd * .08, .11, b0 + 1), fr(-sd * .08, .11, b0)], [-sd * c, 0, sd * s], cc, 5, rough=.85, det=1); quad([fr(-.08, .11, b0), fr(.08, .11, b0), fr(.08, .11, b0 + 1), fr(-.08, .11, b0 + 1)], up, cc, 5, rough=.85, det=1)
            continue
        for sg in (-1, 1):      # the divider: yellow and black on both faces, earth and plants between
            for k in range(3): b0 = k - 1.5; cc = [.72, .50, .04] if k % 2 else [.055, .055, .055]; a = sg * W / 2; b_ = a - sg * min(.16, W / 2); quad([fr(a, 0, b0), fr(a, 0, b0 + 1), fr(a, .24, b0 + 1), fr(a, .24, b0)], [sg * c, 0, -sg * s], cc, 5, rough=.8, det=1); quad([fr(a, .24, b0), fr(b_, .24, b0), fr(b_, .24, b0 + 1), fr(a, .24, b0 + 1)], up, cc, 5, rough=.8, det=1)
        for e_ in (-1.5, 1.5): quad([fr(-W / 2, 0, e_), fr(W / 2, 0, e_), fr(W / 2, .24, e_), fr(-W / 2, .24, e_)], [s * np.sign(e_), 0, c * np.sign(e_)], [.4, .38, .33], 5, rough=.9, det=1)
        if W > .34: quad([fr(-W / 2 + .16, .19, -1.5), fr(W / 2 - .16, .19, -1.5), fr(W / 2 - .16, .19, 1.5), fr(-W / 2 + .16, .19, 1.5)], up, [.30, .33, .20], 15, rough=.95, det=1)
        C.solid.append((x, z, th, W / 2, 1.5, .22, -1))
    mine = q.get('spot', []) + [(k_, *r_) for k_, *r_ in q.get('fix', [])]; ok_ = lambda s_: all(math.hypot(s_[1] - e[1], s_[3] - e[3]) > (SIZE.get(s_[0], .55) + SIZE.get(e[0], .55)) * .72 for e in mine if abs(s_[1] - e[1]) < 3); C.spot = [s_ for s_ in C.spot if ok_(s_)] + q.get('spot', [])
    for k in q['extra']:      # pieces of the places modelled one by one (blender/metro_marks.py)
        m = MARK['at'][k]
        for f in range(m[2], m[3]):
            P, N = LZ['P'][LO[f]:LO[f + 1]], LZ['N'][LO[f]:LO[f + 1]]; c, lay, ro, me, fx = MARK['mat'][MARK['m'][f]]; put(P, N, off(planar(P, N), LS[lay] if lay < 16 else 1), hexc(c), lay, ro, me, fx, det=MARK['d'][f])
        C.bays += [(X, Y, Z, yaw, sx, sy, PI[nm], pt, r_, g_, b_, sd) for X, Y, Z, yaw, sx, sy, nm, pt, r_, g_, b_, sd in m[4]]; C.name += [(P, N, key) for P, N, key in m[5]]; C.solid += [tuple(s) for s in m[6]]; C.spot += [tuple(s) for s in m[7]]; C.tank += [tuple(s) for s in m[8]]; C.rail += [tuple(s) for s in m[9]]
    man = dict(i=i, j=j, tiles=[])
    if C.bays:
        BY = np.array(C.bays, float); tx, tz = np.floor(BY[:, 0] / TILE).astype(int), np.floor(BY[:, 2] / TILE).astype(int); tx, tz = np.clip(tx, 2 * i, 2 * i + 1), np.clip(tz, 2 * j, 2 * j + 1); od = np.lexsort((tz, tx)); BY, tx, tz = BY[od], tx[od], tz[od]
        a0 = np.zeros((len(BY), 4)); a0[:, 0] = np.round((BY[:, 0] - (tx + .5) * TILE) * 200); a0[:, 1] = np.round(BY[:, 1] * 200); a0[:, 2] = np.round((BY[:, 2] - (tz + .5) * TILE) * 200); a0[:, 3] = np.round(((BY[:, 3] + math.pi) % math.tau - math.pi) / math.pi * 32767); a0 = np.clip(a0, -32767, 32767)
        a1 = np.stack([np.clip(np.round(BY[:, 4] * 128), 1, 255), np.clip(np.round(BY[:, 5] * 128), 1, 255), BY[:, 6], BY[:, 7]], 1); a2 = np.concatenate([np.round(np.clip(BY[:, 8:11], 0, 1) * 255), np.floor((BY[:, 11] % 1) * 255)[:, None]], 1); u, st, cn = np.unique(np.stack([tx, tz], 1), axis=0, return_index=True, return_counts=True)
        man['bays'] = dict(n=len(BY), a0=w(a0, np.int16, True), a1=w(a1, np.uint8, True), a2=w(a2, np.uint8, True), tiles=[[int(k[0]), int(k[1]), int(s), int(c), round(float((BY[s:s + c, 1] + BY[s:s + c, 5] * 3.2).max()), 1)] for k, s, c in zip(u, st, cn)])
    man['static'] = [dict(t=[k[0], k[1]], det=k[2], **pack(T, np.array([(k[0] + .5) * TILE, 0, (k[1] + .5) * TILE]))) for k, T in TI.items() if T.k]; O = np.array([cx, 0, cz])
    if q['paint']:
        T = Tile()
        for x, z, th, d, ww, L in q['paint']: c, s = math.cos(th), math.sin(th); P = [(x + c * (d + u * ww / 2) + s * v * L / 2, .036, z - s * (d + u * ww / 2) + c * v * L / 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; put(P, [0, 1, 0], [(0, 0), (1, 0), (1, 1), (0, 1)], [.86, .85, .8], 16, T=T)
        man['paint'] = pack(T, O)
    if C.rail:
        T = Tile()
        for A, B_, hh, cc in C.rail: L = math.hypot(B_[0] - A[0], B_[2] - A[2]); put([A, B_, (B_[0], A[1] + hh, B_[2]), (A[0], A[1] + hh, A[2])], np.cross(np.array(B_) - A, (0, 1, 0)) / max(L, .01), [(0, 0), (L, 0), (L, hh), (0, hh)], cc, 16, .5, .6, T=T)
        man['rails'] = pack(T, O)
    for nm, L in (('shop', C.shop), ('name', [(P, N, ATLAS_UV(key)) for P, N, key in C.name])):
        L = [e for e in L if e[2] is not None]
        if L: P = np.array([e[0] for e in L], np.float32).reshape(-1, 3); N = np.repeat(np.array([e[1] for e in L]), 4, 0); U = np.array([e[2] for e in L]).reshape(-1, 2); man[nm] = dict(n=len(L), pos=w(np.round((P - O) * 100), np.int16, True), nrm=w(np.round(N * 127), np.int8), uv=w(np.round(U * 65535), np.uint16))
    if C.name and ATLAS: man['names'] = sorted({ATLAS['of'][k] for _, _, k in C.name if k in ATLAS['of']})
    man['tank'] = [[round(float(v), 2) for v in t] for t in C.tank]; man['dish'] = [[round(float(v), 2) for v in t] for t in C.dish]; man['trees'] = q['t']; man['pole'] = [POLES[k] for k in q['pole']]; man['span'] = [[*POLES[a][:2], POLES[a][3], *POLES[b][:2], POLES[b][3]] for a, b in q['span']]; man['spot'] = [[s[0], *[round(float(v), 2) for v in s[1:]]] for s in C.spot]; man['fix'] = [[f_[0], *[round(float(v), 2) for v in f_[1:5]], int(f_[5])] for f_ in q.get('fix', [])]; man['folk'] = [[int(f_[0]), *[round(float(v), 2) for v in f_[1:4]], round(math.remainder(f_[4], math.tau), 2)] for f_ in C.folk + q.get('folk', [])]
    if C.solid: S = np.array(C.solid, np.float32); man['solid'] = dict(n=len(S), at=w(S, np.float32))
    raw = b''.join(out); hd = json.dumps(man, separators=(',', ':'), ensure_ascii=False).encode(); hd += b' ' * (-(len(hd) + 8) % 4); d = np.array([0x4c54594d, len(hd)], np.uint32).tobytes() + hd + raw; open(f'{OUT}/c_{i}_{j}.bin', 'wb').write(d); np.save(f'{WK}/bay_{i}_{j}.npy', np.array(C.bays, np.float32)[:, [0, 1, 2, 8, 9, 10, 3, 6]] if C.bays else np.zeros((0, 8), np.float32)); json.dump([[round(float(v), 2) for v in s] for s in C.solid if s[5] > 2.2 and s[6] < 1.5], open(f'{WK}/sol_{i}_{j}.json', 'w'))
    return ij, len(q['b']), len(C.bays), sum(m['n'] for m in man['static']), len(C.name), len(d)
def ATLAS_UV(k):      # place of a name in the atlas of its square: filled in by the game (it keeps the boards of the squares round the player in one picture)
    n = ATLAS.get('of', {}).get(k); return None if n is None else [(n / 65535, 1), (n / 65535, 1), (n / 65535, 0), (n / 65535, 0)]
if __name__ == '__main__':
    todo = [ONLY] if ONLY else sorted(CELLS, key=lambda k: -len(CELLS[k]['b']))
    with get_context('fork').Pool(4) as pool: R_ = list(pool.imap_unordered(make, todo, 2))
    s = np.array([r[1:] for r in R_]); json.dump(sorted([list(r[0]) + [r[1]] for r in R_]), open(WK + '/cells.json', 'w')); log(len(R_), 'cells; houses, bays, static corners, names, bytes', s.sum(0).tolist(), 'most', s.max(0).tolist())
