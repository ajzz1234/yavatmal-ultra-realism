"""Step 3: assembles the city. Turns every face of the game's world into game-ready data.
  python city.py <build dir> <kit dir> <out world dir>
city.bin/json : facade bays (16 bytes each, per 128 m tile), static tiles, rails, signs, poles + wires, tanks, bushes
Everything keeps the exact place of the game's collision boxes."""
import re, sys, os, json, math, time; import numpy as np
B, KIT, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:5.1f}]', *a, flush=True)
D = json.load(open(f'{B}/faces.json')); MAP = json.load(open(f'{B}/map.json')); SOL = json.load(open(f'{B}/solids.json')); TAGS, F = D['tags'], D['faces']; NAMES = json.load(open(f'{KIT}/kit_names.json')); PI = {n: i for i, n in enumerate(NAMES)}; rng = np.random.default_rng(29)
# The blocks that stood for hawkers, tables and people in the game's builder are left out here; the places go into city.json, where
# blender/clutter.py (stalls) and the character system (people) fill them. [kind, x, y, z, yaw, colour]  /  [sitting, x, y, z, yaw]
SPOTS, FOLK, RT_ = [], [], np.array(MAP['route']).reshape(-1, 3)[:, :2]
if os.path.exists(f'{B}/facesrc.json'):
    sr = json.load(open(f'{B}/facesrc.json')); ln = [k.split(':') for k in sr['keys']]; GONE = {('gens', None), ('assis', None), ('debout', None), ('chariot', None)}; LINES = {'stall': {789, *range(795, 812), 1104, 1105, 1106, 1107, 1109, 1110} - {794}, 'buildKhauGalli': {848, 849, 850, 851, 852, 862, 863, 866, 867, 870, 871, 872, 875}, 'buildTown': {1469, 1470, 1471, 1548, 1549, 1550}, 'buildPremacha': {989, 990, 991, 992, 993, 994, 1003}}
    drop = [(a, None) in GONE or int(b) in LINES.get(a, ()) for a, b in ln]; n0 = len(F); F = [f for f, k in zip(F, sr['src']) if not drop[k]]; cnt_ = {}; CO = ['#a8231a', '#1c5fa8', '#14703f', '#b8480f', '#d9b13b', '#e6e0d0', '#6d1c5c', '#2f6c9c']
    for no, x, z, a, y, fn, li, *up in json.load(open(f'{B}/frames.json')):
        li = int(li or 0); k = cnt_.get((fn, li), 0); cnt_[fn, li] = k + 1; pt = lambda lx, lz, X=x, Z=z, A=a: (X + lx * math.cos(A) + lz * math.sin(A), Z - lx * math.sin(A) + lz * math.cos(A)); put_ = lambda kind, X, Y, Z, A, c=0: SPOTS.append([kind, round(X, 3), Y, round(Z, 3), round(math.atan2(math.sin(A), math.cos(A)), 4), CO[c % 8]]); one = lambda sit, lx, lz, Y, A: FOLK.append([sit, *(lambda q: (round(q[0], 2), Y, round(q[1], 2)))(pt(lx, lz)), round(math.atan2(math.sin(A), math.cos(A)), 3)])
        if li in (1194, 1195, 1196): put_('tea', x, .02, z, a, k + li - 1194); one(0, -.3, -.02, .02, a); one(0, .8, 1.5, .02, a + math.pi - .3); one(0, 1.3, 1.6, .02, a + math.pi + .5)
        elif fn == 'stall' and li == 785 and k % 2: put_('eat_' + 'steam snack tawa steam glass tawa snack chai tawa snack chai glass tawa steam tawa tawa snack snack snack tawa tawa snack snack tawa glass glass'.split()[k // 2], x, .34, z, a, k // 2 * 3)
        elif fn == 'gens': FOLK.append([0, round(x, 2), .02, round(z, 2), round(math.atan2(math.sin(a), math.cos(a)), 3)])
        elif fn == 'chariot': put_('cart_b' if k == 1 else 'cart_a', x, .02, z, a)
        elif li == 847: put_('snackcart', x, .02, z, a, 0)
        elif li == 861:
            t = a + k * .7; put_('tableset', x, .02, z, t)
            for c in range(4):
                if (k * 4 + c) % 7 != 3: b = c * math.pi / 2 + k * .7; one(1, math.sin(b) * .85, math.cos(b) * .85, .02, a + b + math.pi)
        elif li == 1468 or li == 1547:          # turned to face the road
            i = int(np.argmin(np.hypot(RT_[:, 0] - x, RT_[:, 1] - z))); f = math.atan2(RT_[i, 0] - x, RT_[i, 1] - z); fx, fz = math.sin(f), math.cos(f); wh = lambda lx, lz: FOLK.append([0, round(x + lx * fz + lz * fx, 2), .17, round(z - lx * fx + lz * fz, 2), round(math.remainder(f if lz < 0 else f + math.pi + lx * .3, math.tau), 3)])
            if li == 1468: put_('vendor_a' if k % 2 else 'vendor_b', x, .17, z, f, (0, 3, 1, 5, 2, 4)[k % 6]); wh(.6, -.35)
            else: put_('tarp_' + ('veg', 'cloth', 'ware')[(k // 2 + k % 2 * 2) % 3], x, .17, z, f, (7, 0, 2, 4, 5)[(k * 3) % 5]); wh(.3, -.45); (k % 3 == 0) and wh(-.7, 1.7)
        elif fn == 'buildPremacha' and li == 920: put_('premacha', x, 0, z, a, 1); [one(1, lx, lz, 0, a) for lx, lz in ((3.1, 2.62), (4.0, 2.62), (6.1, 3.22), (.85, 1.05))]; one(0, 3.4, .55, 0, a)
    log('blocks left out', n0 - len(F), 'stalls', len(SPOTS), 'people', len(FOLK))
TILE = 128.0; LS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../aaa/assets/tex/layers.json')))['size']
srgb = lambda c: np.where(np.asarray(c) <= .0031308, np.asarray(c) * 12.92, 1.055 * np.maximum(np.asarray(c), 1e-9) ** (1 / 2.4) - .055)
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
log('loaded', len(F))

# ---------------------------------------------------------------- buildings as boxes, on a grid, to find party walls
BL = MAP['buildings']; CELL = 12.0; GRID = {}
LMK = json.load(open(f'{B}/landmarks.json')) if os.path.exists(f'{B}/landmarks.json') else None; NL = len(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'landmarks.json')))['mass']) if LMK else 0      # the modelled landmarks (blender/landmarks.py) stand at the head of the list
boxes = [(b[0], b[1], b[2], b[3] / 2, b[4] / 2, b[5] * 3.2 + .9) for b in BL]
for i, (x, z, a, hw, hd, h) in enumerate(boxes):
    r = math.hypot(hw, hd)
    for cx in range(int((x - r) // CELL), int((x + r) // CELL) + 1):
        for cz in range(int((z - r) // CELL), int((z + r) // CELL) + 1): GRID.setdefault((cx, cz), []).append(i)
def covered(x, z, y, skip, m=.05):
    """is the point inside a building higher than y?"""
    for i in GRID.get((int(x // CELL), int(z // CELL)), ()):
        if i == skip: continue
        bx, bz, a, hw, hd, h = boxes[i]
        if h < y: continue
        dx, dz = x - bx, z - bz; c, s = math.cos(a), math.sin(a)
        if abs(dx * c - dz * s) < hw + m and abs(dx * s + dz * c) < hd + m: return True
    return False

# ---------------------------------------------------------------- facade bays
hf = sorted({f[1] for f in F if TAGS[f[0]] == 'buildHouse'}); assert len(hf) == len(BL), (len(hf), len(BL)); BI = {fr: i for i, fr in enumerate(hf)}
TRADES = ['kirana', 'medical', 'cloth', 'mobile', 'chai', 'hardware', 'sweets', 'salon']; SHUT = ['shut_plain', 'shut_paint', 'shut_rust', 'shut_half', 'glassfront']
# lime-washed walls of a Vidarbha town: many creams and off-whites, some strong colours (teal, pink, ochre, lilac, sky blue)
PAINT = [(c, w) for w, L in ((10, ['#e6dcc6', '#ece4d2', '#ddd3bf', '#e9e4da', '#d6cdbd', '#cfc3ae']), (5, ['#e3cba6', '#dcb98c', '#e2c1a0', '#cfd3c6']), (2.2, ['#8fb7b4', '#d99c8a', '#d9a441', '#a9bfd6', '#b7a4c6', '#9dbb8c', '#c4886c', '#7fa6c9', '#e0b7b7'])) for c in L]
PW = np.array([w for _, w in PAINT]); PW /= PW.sum(); PC = np.array([hexc(c) for c, _ in PAINT])
bays = []        # x y z yaw sx sy panel paint r g b seed
housepaint = {}; shops = []; nwall = ncul = 0
def pick(R, L, p=None): return L[int(R.choice(len(L), p=p))]
def wall(P0, P1, y0, h, N, col, seed, bi, kind, side, floors, R, st):
    """splits one wall into bays and storeys. side: 0 front, 1 back, 2-3 sides"""
    global nwall, ncul
    P0, P1 = np.array(P0), np.array(P1); w = float(np.hypot(*(P1 - P0)[[0, 2]])); nwall += 1
    if w < .05 or h < .3: return
    n = max(1, round(w / 3.2)); bw = w / n; d = (P1 - P0) / w; yaw = math.atan2(N[0], N[2]); nf = max(1, int((h + .35) // 3.2)); top = h - nf * 3.2
    if top < .25: fh = h / nf; top = 0
    else: fh = 3.2
    trade = None; G = {}; rim = st.get('rim', 0)
    for i in range(n):
        c = P0 + d * (bw * (i + .5)); ox, oz = c[0] + N[0] * .32, c[2] + N[2] * .32
        for f in range(nf + (1 if top or rim else 0)):
            hh = fh if f < nf else top + rim; yb = y0 + f * fh
            if covered(ox, oz, yb + min(hh, fh) * .8, bi): ncul += 1; continue
            tint = col; paint = st['paint']; q = R.random()
            if f == nf: p = 'blank'
            elif kind == 2: p = ('gov_arcade' if side == 0 else 'gov_win') if f == 0 else ('gov_win' if side < 2 or q < .7 else 'office')
            elif kind == 3: p = pick(R, ['blank', 'vent', 'win_wood', 'blank_pipe'], [.4, .15, .32, .13] if floors > 1 else [.5, .2, .2, .1])            # halls and yards of the landmarks
            elif side == 0 and kind == 0 and f == 0:
                if i % 2 == 0 or trade is None: trade = pick(R, TRADES + SHUT, [.12, .07, .11, .09, .07, .08, .07, .05, .08, .09, .05, .06, .06]); tpaint = int(R.integers(0, 12))
                p = trade; paint = tpaint; shops.append((bi, i, trade)) if i % 2 == 0 else None
            elif side == 0 and f == 0: p = 'door_home' if i == st['door'] % n else (pick(R, ['win_ground', 'win_wood', st['win'], 'gate', 'blank'], [.42, .2, .2, .08, .1]))
            elif side == 0: p = (st['balc'] if (i in st['bset'] or n < 2) and st['balc'] else pick(R, [st['win'], 'win_twin', 'win_cooler', 'win_ac', 'win_big', 'jali'], [.52, .14, .1, .1, .1, .04]))
            elif st['brick'] and side > 1: p = 'brickwall' if q < .82 else 'win_wood'
            elif side == 1: p = pick(R, ['blank', 'vent', 'blank_pipe', 'win_wood', 'win_cooler', 'jali', st['win']], [.3, .16, .14, .14, .06, .06, .14])
            else: p = pick(R, ['blank', 'blank_pipe', 'vent', st['win'], 'win_wood'], [.54, .1, .1, .16, .1] if bi >= 0 and DR[bi] > 170 else [.3, .1, .1, .3, .2])      # real houses stand apart: their sides are seen
            if f == 0 and st['dado'] is not None and p in ('blank', 'win_ground', 'win_wood', 'win_alu', 'win_twin', 'vent', 'blank_pipe'): tint = st['dado']
            G[f, i] = [p, tint, paint, yb, hh]
    # plain stretches of wall become one panel, up to two bays wide and two storeys high
    done = set(); same = lambda k, q: k in G and k not in done and G[k][0] == 'blank' and G[k][1] is q
    for f, i in sorted(G):
        if (f, i) in done: continue
        p, tint, paint, yb, hh = G[f, i]; k = 1; done.add((f, i))
        if p == 'blank':
            while (k + 1) * bw <= 6.3 and same((f, i + k), tint): done.add((f, i + k)); k += 1
            if (f + 1, i) in G and hh + G[f + 1, i][4] <= 6.3 and all(same((f + 1, i + j), tint) for j in range(k)): hh += G[f + 1, i][4]; [done.add((f + 1, i + j)) for j in range(k)]
        c = P0 + d * (bw * (i + k / 2)); bays.append((c[0], yb, c[2], yaw, bw * k / 3.2, hh / 3.2, PI[p], paint, *tint, seed + i * .137 + f * .31))
RP = np.array(MAP['route']).reshape(-1, 3)[:, :2]; DR = [float(np.hypot(RP[:, 0] - b[0], RP[:, 1] - b[1]).min()) for b in BL]
styles = {}
def style(bi, b):
    R = np.random.default_rng(1000 + bi); k = b[6]; floors = b[5]; n = max(1, round(b[3] / 3.2)); c = PC[R.choice(len(PC), p=PW)] * R.uniform(.9, 1.03)
    dado = None if R.random() < .7 else np.clip(c * R.uniform(.62, .85) + np.array([.02, 0, -.02]) * R.random(), 0, 1)
    bset = set(range(n)) if R.random() < .3 else {i for i in range(n) if R.random() < .5}
    return dict(col=np.clip(c, 0, 1), paint=int(R.integers(0, 12)), door=int(R.integers(0, 9)), win=['win_alu', 'win_wood', 'win_twin', 'win_big'][int(R.choice(4, p=[.42, .24, .2, .14]))], balc=None if floors < 2 or R.random() < .22 else ('balcony' if R.random() < .62 else 'balcony_solid'), bset=bset, brick=k == 1 and R.random() < .13, dado=dado, rim=0 if (k == 1 and floors == 1 and b[8] < .55) or DR[bi] > 260 else (.42 if (bi * .7548) % 1 < .75 else .8)), R
for i, b in enumerate(BL): styles[i] = style(i, b)
cnt = {}; other = []; slabs = []
# the named shops (src/boutiques.js) stand on real ground plans now: their walls get storeys, windows and floor slabs like every other house
STYLE = {m_[0]: m_[1] for m_ in re.findall(r"^  (\w+): \[.*'(\w+)'\],?\s*$", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/boutiques.js')).read(), re.M)}; FRM = json.load(open(f'{B}/frames.json')); SHOP = {}
for q in FRM:
    for s_ in MAP['shops']:
        if q[5] == 'buildTown' and abs(q[1] - s_[1]) < .02 and abs(q[2] - s_[2]) < .02 and abs(math.remainder(q[3] - s_[3], math.tau)) < .01: SHOP[q[0]] = s_
assert len(SHOP) == len(MAP['shops']), (len(SHOP), len(MAP['shops']))
def shopwall(P, N, h, s_, fr, k, base):
    key, x, z, a, w, d, fl = s_[:7]; R = np.random.default_rng(fr * 7 + k); front = N[0] * math.sin(a) + N[2] * math.cos(a) > .9; style_ = STYLE.get(key, 'simple'); P0, P1 = np.array(P[0]), np.array(P[1]); w_ = float(np.hypot(*(P1 - P0)[[0, 2]])); n = max(1, round(w_ / 3.2)); D = (P1 - P0) / w_; yaw = math.atan2(N[0], N[2]); look = fr % 4
    red = np.array([.72, .07, .09]); cream = np.array([.91, .89, .84]); base = cream if style_ == 'bazaar' else base
    for i in range(n):
        for f in range(fl + 1):
            y = f * 3.4; hh = 3.4 if f < fl else h - fl * 3.4; c = P0 + D * (w_ / n * (i + .5)); tint, pt = base, 100 + fr % 12 if style_ == 'bazaar' else fr % 12
            if covered(c[0] + N[0] * .32, c[2] + N[2] * .32, y + hh * .8, -1): continue
            if f == fl or (front and (f == 0 or style_ == 'grande')): nm = 'blank'
            elif style_ == 'bazaar' and front: nm = 'blank' if f < 3 else 'office'; tint = red if f < 3 else cream
            elif front: nm = [['office', 'office', 'win_big'], ['win_big', 'win_twin', 'win_ac'], ['glassfront', 'office', 'glassfront'], ['balcony', 'win_twin', 'win_big']][look][(i + f) % 3]
            elif style_ == 'bazaar': nm = pick(R, ['office', 'blank', 'win_big', 'vent'], [.45, .25, .2, .1])
            else: nm = pick(R, ['blank', 'blank_pipe', 'vent', 'win_twin', 'win_wood', 'win_cooler', 'win_ac'], [.26, .1, .12, .2, .14, .08, .1] if f else [.4, .12, .12, .12, .16, .04, .04])
            bays.append((c[0], y, c[2], yaw, w_ / n / 3.2, hh / 3.2, PI[nm], pt, *tint, (fr * .137 + i * .137 + f * .31) % 1))
    slabs.append((s_, h, front, 'F' if front else 'B' if N[0] * math.sin(a) + N[2] * math.cos(a) < -.9 else 'R' if N[0] * math.cos(a) - N[2] * math.sin(a) > 0 else 'L', style_))
SBI = {q[0] for q in FRM if NL and abs(q[1] - MAP['lm']['sbi'][0]) < .02 and abs(q[2] - MAP['lm']['sbi'][1]) < .02 and q[0]}
for f in F:
    t, fr, m = TAGS[f[0]], f[1], f[2]
    if t in ('buildGround', 'buildStreets') or (fr in SBI and m != 5): continue      # the game's old bank is a plain box inside the modelled one: only its board stays
    if fr in SHOP and m in (0, 1) and len(f[7]) == 4 and not isinstance(f[8][0], list) and abs(f[8][1]) < .01 and f[7][0][1] == 0 and abs(max(p_[1] for p_ in f[7]) - (SHOP[fr][6] * 3.4 + .9)) < .01: k = cnt.get(fr, 0); cnt[fr] = k + 1; shopwall(f[7], f[8], SHOP[fr][6] * 3.4 + .9, SHOP[fr], fr, k, np.clip(srgb(f[3]), 0, 1)); continue
    if m in (1, 2, 3) and len(f[7]) == 4 and abs(f[8][1]) < .01 if not isinstance(f[8][0], list) else False:
        P = f[7]; k = cnt.get(fr, 0); cnt[fr] = k + 1
        if t == 'buildHouse':
            bi = BI[fr]; b = BL[bi]
            if bi < NL: continue
            st, R = styles[bi]; col = st['col'] if b[6] != 2 else np.clip(srgb(f[3]) * .96, 0, 1); wall(P[0], P[1], P[0][1], P[2][1] - P[0][1], f[8], col, f[6], bi, b[6], k, b[5], R, st)
        else:
            R = np.random.default_rng(fr * 7 + k); wall(P[0], P[1], P[0][1], P[2][1] - P[0][1], f[8], np.clip(srgb(f[3]), 0, 1), f[6], -1, 0 if m == 2 else 2 if m == 3 else 3, 0 if m == 2 else min(3, k % 4), 1, R, dict(paint=fr % 12, door=0, win='win_alu', balc=None, bset=set(), brick=False, dado=None))
    else: other.append(f)
log('walls', nwall, 'bays', len(bays), 'party bays dropped', ncul, 'other faces', len(other))

# ---------------------------------------------------------------- static geometry: vertices per tile
TI = {}
class Tile:
    def __init__(s): s.p, s.n, s.uv, s.c, s.m, s.i, s.k = [], [], [], [], [], [], 0
WIDE = Tile()
def tile(x, z, det=0): return TI.setdefault((math.floor(x / TILE), math.floor(z / TILE), det), Tile())
# (texture layer, tint strength 0..1, roughness, metalness, fx)   fx: 0 none, 1..100 night glow, 200 kerb stripes, 210 glass, 220 water, 230 cloth
def put(P, N, uv, col, layer, rough=.85, metal=0, fx=0, tris=None, T=None, det=0):
    P = np.asarray(P, np.float32); c = P.mean(0); T = T or (WIDE if np.ptp(P, axis=0).max() > 90 else tile(c[0], c[2], det)); n = len(P); N = np.asarray(N, np.float32); N = np.broadcast_to(N, (n, 3)) if N.ndim == 1 else N
    if tris is None: tris = [v for k in range(1, n - 1) for v in (0, k, k + 1)]
    tris = np.asarray(tris).reshape(-1, 3); a = P[tris[:, 0]]; g = np.cross(P[tris[:, 1]] - a, P[tris[:, 2]] - a); flip = (g * N[tris[:, 0]]).sum(1) < 0; tris = np.where(flip[:, None], tris[:, ::-1], tris)
    T.p.append(P); T.n.append(N); T.uv.append(np.asarray(uv, np.float32)); T.c.append(np.broadcast_to(np.array([*np.clip(col[:3], 0, 1), 1]), (n, 4))); T.m.append(np.broadcast_to(np.array([layer / 255, rough, metal, fx / 255]), (n, 4))); T.i.append(tris + T.k); T.k += n
def planar(P, N):
    P = np.asarray(P); N = np.asarray(N); N = N if N.ndim == 1 else N[0]
    if abs(N[1]) > .8: return P[:, [0, 2]]
    t = np.array([N[2], 0, -N[0]]); t = t / (np.linalg.norm(t) + 1e-9); return np.stack([P @ t, P[:, 1]], 1)
def off(uv, s): uv = np.asarray(uv, np.float32); return uv - np.floor(uv.min(0) / s) * s
def quad(P, N, col, layer, **k): put(P, N, off(planar(P, N), LS[layer] if layer < 16 else 1), col, layer, **k)
def frame(x, z, a): c, s = math.cos(a), math.sin(a); return lambda lx, y, lz: (x + lx * c + lz * s, y, z - lx * s + lz * c)
def box(fr, x0, x1, y0, y1, z0, z1, col, layer, skip='', **k):
    p = lambda a, b, c: fr(a, b, c); o = np.array(fr(0, 0, 0)); d = lambda a, b, c: np.array(fr(a, b, c)) - o
    for s, Q, N in (('F', [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1)), ('B', [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], (0, 0, -1)), ('L', [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], (-1, 0, 0)), ('R', [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], (1, 0, 0)), ('T', [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], (0, 1, 0)), ('D', [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0))):
        if s not in skip: quad([p(*q) for q in Q], d(*N), col, layer, **k)
def tube(a, b, r, col, layer, seg=6, r1=None, **k):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; u = np.cross(d, (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); r1 = r if r1 is None else r1; t = np.arange(seg + 1) / seg * math.tau; O = np.outer(np.cos(t), u) + np.outer(np.sin(t), w)
    P = np.concatenate([a + O * r, b + O * r1]); N = np.concatenate([O, O]); uv = np.concatenate([np.stack([t * r, 0 * t], 1), np.stack([t * r, 0 * t + L], 1)]); tr = [v for i in range(seg) for v in (i, i + 1, i + seg + 2, i, i + seg + 2, i + seg + 1)]; put(P, N, uv, col, layer, tris=tr, **k)

for (key, x, z, a, w, d, fl, *_), h, front, sd, style_ in slabs:      # floor slabs, uprights and the coping of the shops
    fr_ = frame(x, z, a); C1 = np.array([.72, .69, .63]); o = .55 if front else .32
    for f in range(2 if front else 1, fl + 1):
        y = f * 3.4; e = (-w / 2, w / 2, d / 2, d / 2 + o) if sd == 'F' else (-w / 2, w / 2, -d / 2 - o, -d / 2) if sd == 'B' else (w / 2, w / 2 + o, -d / 2, d / 2) if sd == 'R' else (-w / 2 - o, -w / 2, -d / 2, d / 2)
        if not (front and style_ in ('grande', 'bazaar') and f < fl): box(fr_, e[0], e[1], y - .09, y + .06, e[2], e[3], C1, 5)

LAY = {0: (0, .86, 0), 4: (2, .9, 0), 8: (16, .4, 0), 9: (6, .5, .55), 10: (16, .34, .9), 11: (7, .85, 0), 12: (8, .85, 0), 19: (5, .88, 0), 21: (16, .06, .1), 22: (12, .55, .35), 23: (14, .4, 0), 24: (5, .85, 0), 25: (13, .85, 0), 26: (16, .9, 0), 18: (16, .05, 0), 20: (16, .9, 0), 16: (15, .95, 0), 17: (15, .95, 0), 13: (9, .95, 0)}
rails, signs, tanks, leafbox, dropped = [], [], {}, {}, 0
from collections import defaultdict
seenbalc = 0
for f in other:
    t, fr, m, col, w, h, seed, P, N, uv, tris = TAGS[f[0]], *f[1:]; c = srgb(col); P = np.array(P, np.float32); Nn = np.array(N, np.float32); smooth = Nn.ndim == 2; ext = float(np.ptp(P, axis=0).max())
    if m == 7: g = leafbox.setdefault((t, fr, round(seed, 3), tuple(np.round(P.mean(0)[[0, 2]] / 2.2).astype(int))), []); g.append(P); continue
    if m == 5 and fr in SBI: P = P + Nn.reshape(-1, 3)[:1] * .42
    if m == 5: signs.append((P, Nn if not smooth else Nn[0], uv, 0)); continue
    if t == 'buildHouse':
        if m == 9 or (smooth and m == 9): tanks.setdefault((fr,), []).append(P); continue                                   # tanks: remodelled
        if BI[fr] < NL and P[:, 1].max() < BL[BI[fr]][5] * 3.2 + 1.9: continue                                               # of a landmark only the stair head on the roof
        bi = BI[fr]; b = BL[bi]; st, _ = styles[bi]; x, z, a, bw, bd = b[:5]; lz = (P[:, 0] - x) * math.sin(a) + (P[:, 2] - z) * math.cos(a); H = b[5] * 3.2 + .9
        if m == 6 or (lz.max() > bd / 2 + .95 and P[:, 1].max() < H): seenbalc += 1; continue                             # the kit has its own balconies
        if m == 0: c = st['col'] * (.97 if P[:, 1].min() > 3.4 else 1)
        if m == 4 and P[:, 1].min() > 3.5: c = np.array([.66, .63, .58]) * (.8 + .35 * ((bi * .618) % 1))
        if m == 4 and (bi * .377) % 1 < .12: c = np.array([.62, .42, .33])                                             # red waterproofing coat
    if m == 6: rails.append((P, Nn if not smooth else Nn[0], c, w, h)); continue
    if m in (14, 15): continue
    lay, ro, me = LAY.get(m, (0, .85, 0)); fx = {8: 60, 21: 210, 18: 220, 26: 230}.get(m, 0)
    nn = Nn if not smooth else Nn[0]
    if nn[1] > .9 and P[:, 1].max() < .025 and not smooth: P[:, 1] = .03 + (P[:, 1] + .13) * .08                                # ground slabs lie on the splatted ground
    if ext < .045: dropped += 1; continue
    s = LS[lay] if lay < 16 else 1; put(P, Nn, off(planar(P, Nn) if not (m in (25, 22) and uv) else uv, s), c, lay, ro, me, fx, tris or None, det=int(ext < .75))
for a in [f for f in F if TAGS[f[0]] == 'buildGround' and f[2] in (18, 20)]: P = np.array(a[7], np.float32); P[:, 1] = .03; put(P, [0, 1, 0], off(P[:, [0, 2]], 1), srgb(a[3]), 16, .06 if a[2] == 18 else .9, 0, 220 if a[2] == 18 else 0, a[10] or None)
log('static done; small faces dropped', dropped, 'old balcony faces dropped', seenbalc, 'tanks', len(tanks), 'leaf groups', len(leafbox))

# ---------------------------------------------------------------- house details: parapet rims, slab lines, awnings, boards, roof clutter
tk = []; props = []; boards = 0; tradeOf = defaultdict(list)
for bi, i, tr in shops: tradeOf[bi].append((i, tr))
RI = MAP['route']
from math import hypot
signed = {f[1] for f in F if f[2] == 5 and TAGS[f[0]] == 'buildHouse'}; awn = {f[1] for f in F if f[2] == 22 and TAGS[f[0]] == 'buildHouse'}
TINT = [hexc(c) for c in ('#c9c6bd', '#3b7ba6', '#a9472d', '#3f7a52', '#d9d2be', '#8a8f92')]
for bi, b in enumerate(BL):
    if bi < NL:
        q_ = np.concatenate(tanks.get((hf[bi],), [np.zeros((0, 3))]))[:, [0, 2]]      # the game's own tanks on that roof stay where they are solid
        while len(q_): k_ = np.hypot(*(q_ - q_[0]).T) < 1.25; c_ = (q_[k_].min(0) + q_[k_].max(0)) / 2; tk.append((c_[0], b[5] * 3.2 + .9, c_[1], .4, 1, 0)); q_ = q_[~k_]
        continue
    x, z, a, w, d, fl, kind = b[:7]; st, R = styles[bi]; fr = frame(x, z, a); H = fl * 3.2 + .9; tiled = kind == 1 and fl == 1 and b[8] < .55; c = st['col']; dr = float(np.hypot(RP[:, 0] - x, RP[:, 1] - z).min())
    if tiled: continue
    ph = st['rim']; q = .13; cc = np.clip(c * 1.02, 0, 1)
    if ph:           # the walls run up past the terrace: inner faces and coping of the parapet
        for x0, x1, z0, z1, sk in ((-w / 2, w / 2, d / 2 - q, d / 2, 'DFLR'), (-w / 2, w / 2, -d / 2, -d / 2 + q, 'DBLR'), (-w / 2, -w / 2 + q, -d / 2 + q, d / 2 - q, 'DFBL'), (w / 2 - q, w / 2, -d / 2 + q, d / 2 - q, 'DFBR')): box(fr, x0, x1, H, H + ph, z0, z1, cc, 1, sk, det=1)
    if dr > 28:          # near the road the game has its own slabs over the windows
        for f_ in range(1, fl): box(fr, -w / 2 + .07, w / 2 - .07, f_ * 3.2 - .12, f_ * 3.2 + .02, d / 2, d / 2 + .55, cc, 0, 'BLR', det=1)
    fid = hf[bi]
    if kind == 0:
        gr = tradeOf.get(bi, []); n = max(1, round(w / 3.2)); bw = w / n
        if fid not in awn and R.random() < .42 and dr < 300:
            tc = TINT[int(R.integers(0, 6))]; e = 1.0 + R.random() * .5; P = [fr(-w / 2 + .1, 3.0, d / 2 + .04), fr(w / 2 - .1, 3.0, d / 2 + .04), fr(w / 2 - .1, 2.6, d / 2 + e), fr(-w / 2 + .1, 2.6, d / 2 + e)]; N = np.array(fr(0, .94, .34)) - np.array(fr(0, 0, 0)); put(P, N, [(0, 0), (w, 0), (w, e), (0, e)], tc, 12, .5, .35); put([(p[0], p[1] - .015, p[2]) for p in P], -N, [(0, 0), (w, 0), (w, e), (0, e)], tc * .6, 12, .5, .35)
        if fid not in signed and dr < 420:
            for i, tr in gr:
                if tr.startswith('shut') and R.random() < .45: continue
                k = min(2, n - i); L = min(k * bw - .3, 4.6); hh = L / 4; hh = min(hh, .95); L = hh * 4; lx = (i + k / 2) * bw - w / 2; ti = {'kirana': 0, 'medical': 1, 'cloth': 2, 'mobile': 3, 'chai': 4, 'hardware': 5, 'sweets': 6}.get(tr, 7); s = ti * 8 + int(R.integers(0, 8)); y0, zf = 2.98, d / 2 + .66
                if covered(*[fr(lx, 0, zf + .3)[j] for j in (0, 2)], 3.5, bi): continue
                e = 1 / 2048; u0, v0 = (s % 4) * .25 + e, (s // 4) / 16 + e; u1, v1 = u0 + .25 - 2 * e, v0 + 1 / 16 - 2 * e; N = np.array(fr(0, 0, 1)) - np.array(fr(0, 0, 0)); signs.append((np.array([fr(lx - L / 2, y0, zf), fr(lx + L / 2, y0, zf), fr(lx + L / 2, y0 + hh, zf), fr(lx - L / 2, y0 + hh, zf)], np.float32), N, [(u0, v1), (u1, v1), (u1, v0), (u0, v0)], 1)); boards += 1
    if fl > 1 or R.random() < .5:           # water tanks on the terraces: black or white Sintex drums, sometimes two
        for k in range(int(R.random() * 2.3)): tk.append((*fr((R.random() - .5) * (w - 2.2), H, (R.random() - .5) * (d - 2.2)), R.random() * 6.28, .85 + .4 * R.random(), 0 if R.random() < .62 else 1 if R.random() < .7 else 2))
    if R.random() < .3: p = fr((R.random() - .5) * (w - 2), H, (R.random() - .5) * (d - 2)); props.append(('dish', *p, R.random() * .8 + 3.6, .8 + .3 * R.random()))
    if fl > 1 and R.random() < .24:                 # reinforcing bars left for the next storey
        for sx in (-1, 1):
            for k in range(4): px, pz = sx * (w / 2 - .3) + (k % 2 - .5) * .22, -d / 2 + .3 + (k // 2 - .5) * .22; tube(fr(px, H, pz), fr(px + .03 * k, H + .7 + .35 * R.random(), pz), .014, [.36, .2, .13], 16, 3, rough=.8, metal=.2, det=1)
log('house details; new boards', boards, 'tanks', len(tk))

# ---------------------------------------------------------------- the landmarks
if LMK:
    LZ = np.load(f'{B}/landmarks.npz'); o_ = np.concatenate([[0], np.cumsum(LZ['n'])]); LP, LN = LZ['P'], LZ['N']; mt = {k: (np.array(hexc(v[0])), *v[1:]) for k, v in LMK['mat'].items()}
    for i, m in enumerate(LMK['m']):
        P, N = LP[o_[i]:o_[i + 1]], LN[o_[i]:o_[i + 1]]; c, lay, ro, me, fx = mt[m]; put(P, N, off(planar(P, N), LS[lay] if lay < 16 else 1), c, lay, ro, me, fx, det=int(np.ptp(P, axis=0).max() < .75))
    for X, Y, Z, yaw, sx, sy, nm, paint, r_, g_, b_, sd in LMK['bays']: bays.append((X, Y, Z, yaw, sx, sy, PI[nm], paint, r_, g_, b_, sd))
    for P, N, uv in LMK['signs']: signs.append((np.array(P, np.float32), np.array(N, np.float32), uv, 0))
    log('landmarks', len(LMK['m']), 'faces', len(LMK['bays']), 'panels', len(LMK['signs']), 'boards')

# ---------------------------------------------------------------- the main loop: median, footpaths, kerbs, lane paint
R3 = np.array(RI).reshape(-1, 3); nR = len(R3); OPEN = MAP['open']; ds = MAP['L'] / nR
nor = lambda i: np.array([math.cos(R3[i % nR, 2]), 0, -math.sin(R3[i % nR, 2])]); pt = lambda i, d, y: R3[i % nR, 0] * np.array([1, 0, 0]) + R3[i % nR, 1] * np.array([0, 0, 1]) + nor(i) * d + np.array([0, y, 0])
decal = Tile()
def strip(i, j, d0, d1, y0, y1, N, col, layer, u0, u1, T=None, **k): P = [pt(i, d0, y0), pt(j, d0, y0), pt(j, d1, y1), pt(i, d1, y1)]; put(P, N, [(u0, 0), (u1, 0), (u1, abs(d1 - d0) + abs(y1 - y0)), (u0, abs(d1 - d0) + abs(y1 - y0))], col, layer, T=T, **k)
UP = [0, 1, 0]
for i in range(nR):
    j = i + 1; s0, s1 = i * ds, j * ds; o = (OPEN[i] != '0') or (OPEN[j % nR] != '0'); uu = s0 % 6.4
    if not o:
        strip(i, j, -.6, .6, .3, .3, UP, [.72, .69, .63], 5, uu, uu + ds)
        for sd in (-1, 1): strip(i, j, .6 * sd, .6 * sd, .0, .3, nor(i) * sd, [1, 1, 1], 5, s0 % 4, s0 % 4 + ds, fx=200)
        for sd in (-1, 1):
            strip(i, j, 7.6 * sd, 7.75 * sd, .17, .17, UP, [.7, .67, .62], 5, uu, uu + ds); strip(i, j, 7.6 * sd, 7.6 * sd, .0, .17, nor(i) * -sd, [1, 1, 1], 5, s0 % 4, s0 % 4 + ds, fx=201)
            strip(i, j, 7.75 * sd, 10.8 * sd, .17, .17, UP, [.92, .86, .78], 8, uu, uu + ds); strip(i, j, 10.8 * sd, 10.8 * sd, .0, .17, nor(i) * sd, [.6, .57, .52], 5, uu, uu + ds)
    if not o or i % 2: 
        for sd in (-1, 1): strip(i, j, 7.0 * sd, 7.12 * sd, .036, .036, UP, [.86, .85, .8], 16, 0, 1, T=decal)
    if i % 4 < 2:
        for sd in (-1, 1): strip(i, j, 3.55 * sd, 3.67 * sd, .036, .036, UP, [.86, .85, .8], 16, 0, 1, T=decal)
# zebra crossings and stop lines where the loop opens at the junctions
for s, *_ in MAP['junctions']:
    for e in (-13, 13):
        i = int(((s + e) % MAP['L']) / ds)
        for k in np.arange(-6.8, 6.9, .95): c0 = R3[i % nR, :2]; t = np.array([math.sin(R3[i % nR, 2]), 0, math.cos(R3[i % nR, 2])]); P = [pt(i, k, .037) - t * 1.5, pt(i, k + .5, .037) - t * 1.5, pt(i, k + .5, .037) + t * 1.5, pt(i, k, .037) + t * 1.5]; put(P, UP, [(0, 0), (1, 0), (1, 1), (0, 1)], [.86, .85, .8], 16, T=decal)
log('loop')

# ---------------------------------------------------------------- electric poles (same places as the game's) with cross-arms, insulators, transformers, lamps; wires; breakable
street = Tile(); poles = []; spans = []
def P8(px, pz, th, side, k):
    v0 = street.k; fr = frame(px, pz, th); g = lambda *a, **q: tube(*a, **q)
    global CUR; conc = [.63, .6, .55]
    for (x0, x1, z0, z1) in ((-.12, .12, -.09, .09),):       # a tapering prestressed concrete pole
        for s in range(3):
            y0, y1 = s * 2.75, (s + 1) * 2.75; a, b = 1 - s * .16, 1 - (s + 1) * .16
            for (ax, az, bx, bz, N) in ((-1, 1, 1, 1, (0, 0, 1)), (1, -1, -1, -1, (0, 0, -1)), (-1, -1, -1, 1, (-1, 0, 0)), (1, 1, 1, -1, (1, 0, 0))): n = np.array(fr(*N)) - np.array(fr(0, 0, 0)); put([fr(ax * .12 * a, y0, az * .09 * a), fr(bx * .12 * a, y0, bz * .09 * a), fr(bx * .12 * b, y1, bz * .09 * b), fr(ax * .12 * b, y1, az * .09 * b)], n, [(0, y0), (.24, y0), (.24, y1), (0, y1)], conc, 2, T=street)
    ir = dict(T=street, rough=.6, metal=.6)
    def bx(x0, x1, y0, y1, z0, z1, col, lay=16, **q):
        p = lambda a, b, c: fr(a, b, c); o = np.array(fr(0, 0, 0)); 
        for Q, N in (([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1)), ([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], (0, 0, -1)), ([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], (-1, 0, 0)), ([(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], (1, 0, 0)), ([(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], (0, 1, 0)), ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0))): put([p(*q_) for q_ in Q], np.array(fr(*N)) - o, [(0, 0), (1, 0), (1, 1), (0, 1)], col, lay, T=street, **q)
    irn = [.34, .3, .27]; bx(-.76, .76, 7.68, 7.76, -.05, .05, irn, rough=.6, metal=.5); bx(-.52, .52, 7.1, 7.17, -.05, .05, irn, rough=.6, metal=.5)
    for ox, oy in ((-.68, 7.76), (.68, 7.76), (.42, 7.17), (-.42, 7.17)): tube(fr(ox, oy, 0), fr(ox, oy + .16, 0), .045, [.42, .22, .14], 16, 6, r1=.03, rough=.3, T=street)
    # street lamp over the road: arm towards the loop, LED head
    sg = -side; tube(fr(0, 7.35, 0), fr(sg * 1.5, 7.85, 0), .03, [.6, .6, .6], 16, 6, rough=.4, metal=.6, T=street); bx(min(sg * 1.35, sg * 1.95), max(sg * 1.35, sg * 1.95), 7.8, 7.88, -.11, .11, [.55, .56, .57], rough=.4, metal=.5); bx(min(sg * 1.4, sg * 1.9), max(sg * 1.4, sg * 1.9), 7.785, 7.8, -.09, .09, [1, .93, .78], fx=100)
    if k % 9 == 4: bx(-.5, .5, 4.1, 5.05, -side * .75 - .3, -side * .75 + .3, [.5, .54, .5], 6, rough=.5, metal=.5); [bx(q * .16 - .02, q * .16 + .02, 4.2, 4.95, -side * .75 - .4, -side * .75 + .4, [.45, .49, .45], rough=.5, metal=.5) for q in (-3, -2, -1, 1, 2, 3)]; [tube(fr(q * .28, 5.05, -side * .75), fr(q * .28, 5.35, -side * .75), .05, [.42, .22, .14], 16, 6, r1=.03, T=street) for q in (-1, 0, 1)]; bx(-.7, .7, 4.0, 4.1, -.4 if side > 0 else -.1, .1 if side > 0 else .4, irn)
    if k % 5 == 2: bx(-.16, .16, 1.3, 1.85, .09, .26, [.62, .63, .6], 6, rough=.5, metal=.4)
    return v0, street.k
TPL = []
for k in (0, 4, 2): TPL.append(P8(0, 0, 0, 1, k))         # plain, with a transformer, with a meter box; on the other side of the road turned half round
for side in (-1, 1):
    k = 0; s = 9 if side > 0 else 27; prev = None
    while s < MAP['L'] - 10:
        i = int(s / ds) % nR; th = R3[i, 2]; bit = 1 if side < 0 else 2; s += 34
        if int(OPEN[i]) & bit: prev = None; continue
        d = side * 10.55; px, pz = R3[i, 0] + math.cos(th) * d, R3[i, 1] - math.sin(th) * d; n = len(poles); poles.append([round(px, 3), round(pz, 3), side, round(th, 4), 1 if k % 9 == 4 else 2 if k % 5 == 2 else 0]); k += 1
        if prev is not None and math.hypot(poles[prev][0] - px, poles[prev][1] - pz) < 44: spans.append([prev, n])
        prev = n
log('poles', len(poles), 'spans', len(spans))

# ---------------------------------------------------------------- write
out, man, off_ = [], {}, 0
def w(a, dt, delta=False):
    global off_
    a = np.ascontiguousarray(a, dt)
    if delta: d = a.copy(); d[1:] -= a[:-1]; a = d
    b = np.ascontiguousarray(a, dt).tobytes(); b += b'\0' * (-len(b) % 4); out.append(b); o = off_; off_ += len(b); return o
def pack(T, ctr=None):
    P = np.concatenate(T.p); N = np.concatenate(T.n); U = np.concatenate(T.uv); C = np.concatenate(T.c); M = np.concatenate(T.m); I = np.concatenate(T.i).ravel(); big = len(P) > 65535; N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
    Ui = np.clip(np.round(U * 256), -32767, 32767); N4 = np.zeros((len(N), 4)); N4[:, :3] = np.round(N * 127); return dict(n=len(P), ni=len(I), i32=int(big), pos=w(P, np.float32) if ctr is None else w(np.concatenate([np.round((P - ctr) * 200), np.zeros((len(P), 1))], 1), np.int16, True), q=int(ctr is not None), nrm=w(N4, np.int8, True), uv=w(Ui, np.int16, True), col=w(np.round(C * 255), np.uint8, True), mat=w(np.round(M * 255), np.uint8, True), idx=w(I, np.uint32 if big else np.uint16, True), lo=[round(float(v), 2) for v in P.min(0)], hi=[round(float(v), 2) for v in P.max(0)])
BY = np.array(bays); tx, tz = np.floor(BY[:, 0] / TILE).astype(int), np.floor(BY[:, 2] / TILE).astype(int); order = np.lexsort((tz, tx)); BY, tx, tz = BY[order], tx[order], tz[order]
key = np.stack([tx, tz], 1); u, st0, cn = np.unique(key, axis=0, return_index=True, return_counts=True); a0 = np.zeros((len(BY), 4), np.int16); a0[:, 0] = np.round((BY[:, 0] - (tx + .5) * TILE) * 200); a0[:, 1] = np.round(BY[:, 1] * 200); a0[:, 2] = np.round((BY[:, 2] - (tz + .5) * TILE) * 200); a0[:, 3] = np.round(((BY[:, 3] + math.pi) % math.tau - math.pi) / math.pi * 32767)
a1 = np.stack([np.clip(np.round(BY[:, 4] * 128), 1, 255), np.clip(np.round(BY[:, 5] * 128), 1, 255), BY[:, 6], BY[:, 7]], 1); a2 = np.concatenate([np.round(np.clip(BY[:, 8:11], 0, 1) * 255), np.floor((BY[:, 11] % 1) * 255)[:, None]], 1)
man['tile'] = TILE; man['bays'] = dict(n=len(BY), a0=w(a0, np.int16, True), a1=w(a1, np.uint8, True), a2=w(a2, np.uint8, True), tiles=[[int(k[0]), int(k[1]), int(s), int(c), round(float((BY[s:s + c, 1] + BY[s:s + c, 5] * 3.2).max()), 1)] for k, s, c in zip(u, st0, cn)])
man['static'] = [dict(t=[k[0], k[1]], det=k[2], **pack(T, np.array([(k[0] + .5) * TILE, 0, (k[1] + .5) * TILE]))) for k, T in TI.items()]; man['wide'] = pack(WIDE); man['decal'] = pack(decal)
# rails: one quad each, alpha pattern in the shader (uv in metres)
rt = Tile(); 
for P, N, c, ww, hh in rails: L = float(np.hypot(*(P[1] - P[0])[[0, 2]])); hgt = float(np.ptp(P[:, 1])); put(P, N, [(0, 0), (L, 0), (L, hgt), (0, hgt)], c, 16, .5, .6, T=rt)
man['rails'] = pack(rt)
# breakables: plain triangle soup (3 vertices per triangle) as breakables.js wants it
def soup(T, ranges):
    P, N, U, C, M, I = (np.concatenate(x) for x in (T.p, T.n, T.uv, T.c, T.m, T.i)); I = I.reshape(-1, 3); o = np.argsort(I.min(1), kind='stable'); I = I[o]; mn = I.min(1); f = I.ravel(); r = [[int(np.searchsorted(mn, a)) * 3, int(np.searchsorted(mn, b)) * 3] for a, b in ranges]; return dict(n=len(f), pos=w(P[f], np.float32), nrm=w(np.concatenate([np.round(N[f] * 127), np.zeros((len(f), 1))], 1), np.int8), uv=w(np.round(U[f] * 256), np.int16), col=w(np.round(C[f] * 255), np.uint8), mat=w(np.round(M[f] * 255), np.uint8)), r
s, r = soup(street, TPL); man['poleT'] = {**s, 'r': r}; man['poles'] = poles; man['spans'] = spans
for which, nm in ((0, 'signs_game'), (1, 'signs_shop')):
    V, Nn_, UV, L = [], [], [], []
    for P, N, uv, k in signs:
        if k != which: continue
        P = np.asarray(P, np.float32); N = np.asarray(N, np.float32); q = P + 0; bk = P - N * .07; st_ = len(V); dark = (-1, -1)
        for t in ((0, 1, 2), (0, 2, 3)): [(V.append(q[j]), Nn_.append(N), UV.append(uv[j])) for j in t]
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)): e = np.cross(q[b] - q[a], N); e /= np.linalg.norm(e) + 1e-9; cc = [q[a], bk[a], bk[b], q[a], bk[b], q[b]]; [(V.append(p), Nn_.append(e), UV.append(dark)) for p in cc]
        for t in ((0, 2, 1), (0, 3, 2)): [(V.append(bk[j]), Nn_.append(-N), UV.append(dark)) for j in t]
        c = P.mean(0); L.append([round(float(c[0]), 2), round(float(c[2]), 2), round(float(P[:, 1].min()), 2), round(float(P[:, 1].max()), 2), round(float(np.hypot(*(P[1] - P[0])[[0, 2]])), 2), st_, len(V)])
    V = np.array(V); vc = np.repeat(V.reshape(-1, 36, 3)[:, :1], 36, 1).reshape(-1, 3); man[nm] = dict(n=len(V), pos=w(V[::36], np.float32), rel=w(np.round((V - vc) * 1000), np.int16, True), nrm=w(np.concatenate([np.round(np.array(Nn_) * 127), np.zeros((len(V), 1))], 1), np.int8, True), uv=w(np.where(np.array(UV) < 0, 65535, np.round(np.array(UV) * 65000)), np.uint16, True), list=L)
man['tanks'] = [[round(float(v), 2) for v in t] for t in tk]; man['dishes'] = [[round(float(v), 2) for v in p[1:]] for p in props]
bush = []
for (t, *_), L in leafbox.items():
    P = np.concatenate(L); lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; e = hi - lo
    if e[1] < .15 or lo[1] > 12: continue
    bush.append([round(float(c[0]), 2), round(float(max(lo[1], 0)), 2), round(float(c[2]), 2), round(float(max(e[0], e[2])), 2), round(float(e[1]), 2)])
man['bush'] = bush; man['spots'] = SPOTS; man['folk'] = FOLK; import gzip
raw = b''.join(out); open(f'{OUT}/city.bin.gz', 'wb').write(gzip.compress(raw, 9)); json.dump(man, open(f'{OUT}/city.json', 'w'), separators=(',', ':')); np.save(f'{B}/bays.npy', BY)
sv = sum(t['n'] for t in man['static']); si = sum(t['ni'] for t in man['static']) // 3; log(f"tiles {len(TI)}, static {sv} verts {si} tris; bays {len(BY)}; pole templates {man['poleT']['n'] // 3} tris; rails {len(rails)}; signs {len(man['signs_game']['list'])}+{len(man['signs_shop']['list'])}; bushes {len(bush)}; raw {off_ / 1e6:.1f} MB, gz {os.path.getsize(OUT + '/city.bin.gz') / 1e6:.2f} MB, json {os.path.getsize(OUT + '/city.json') / 1e3:.0f} KB")
import collections; c = collections.Counter(int(v) for v in BY[:, 6]); print({NAMES[k]: v for k, v in c.most_common()})
