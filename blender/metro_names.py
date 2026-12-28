# The names people use in Yavatmal: roads, chowks and neighbourhoods, read out of the addresses of 1200 real shops and offices (Overture Places, CDLA-Permissive 2.0) and laid on the streets of
# the map. OpenStreetMap has almost no street names here.   python3 metro_names.py <libs> <ovt_place.parquet> <streets.json.gz> <index.json> <names.json>      (writes the names into streets.json.gz as well)
import sys, re, json, gzip, math, collections
sys.path.insert(0, sys.argv[1]); import duckdb
rows = duckdb.connect().execute(f"select names.primary, addresses, bbox from '{sys.argv[2]}'").fetchall()
FIX = [(r'\bRd\b\.?', 'Road'), (r'\bSquare\b|\bChauk\b|\bChok\b', 'Chowk'), (r'Dhaman Gaon|Dhamngaon|Dhamangoan', 'Dhamangaon'), (r'Darwah|Darva\b|Darwa\b', 'Darwha'), (r'Arani Yavatmal Road|Arni Yavatmal Road|Yavatmal Arni Road|Aarni', 'Arni Road'), (r'Pandhar ?k[ao]?w?a?da|Pkd|Pandharkavda|Pandharkawda', 'Pandharkawada'),
       (r'\bDate College|\bDatey College|\bDate Collage', 'Datey College'), (r'Sbi Chowk|State Bank Of India Chowk', 'State Bank Chowk'), (r'Collage', 'College'), (r'\bGodhni\b|\bGodni\b', 'Godhani'), (r'Vidhardh|Vidharbha', 'Vidarbha'), (r'Mahadeo', 'Mahadev'), (r'Civil Line$', 'Civil Lines'), (r'^Juni Main Line$', 'Main Line'), (r'Vadhapur|Wagapur|Vaghapur', 'Waghapur'), (r'^Datta$', 'Datta Chowk'), (r'^Midc.*', 'MIDC'), (r'^Near (By )?|^Opp\.? |^Beside |^Behind |^Opposite |^At ', ''), (r'Road Road', 'Road'), (r'^Lic\b', 'LIC'), (r'^Iti\b', 'ITI'), (r'^Jam Road$', 'Jamb Road')]
D = collections.defaultdict(list)
for nm, ad, b in rows:
    f = (ad and ad[0].get('freeform')) or ''; lon = (b['xmin'] + b['xmax']) / 2; lat = (b['ymin'] + b['ymax']) / 2; x, z = -(lon - 78.129098) * 104345, (lat - 20.394415) * 110700; seen = set()
    for p in re.split(r'\s*[,;/\n]\s*|\s+-\s+', f):
        p = re.sub(r'\s+', ' ', p).strip(' .-').title()
        for a, c in FIX: p = re.sub(a, c, p, flags=re.I).strip()
        if 3 < len(p) < 32 and p not in ('Pangari', 'Bangar', 'Local Road', 'Ground') and not re.search(r'\d|Yavatmal|Maharashtra|India$|\bNo\b|Floor|Shop|Building|Complex|Plaza|Mall|School|Beside|Office|Market$|Hospital|\bBy\b|Flr', p): seen.add(p)
    for p in seen: D[p].append((x, z))
def heart(l, r):      # where most of them stand together
    best = max(l, key=lambda a: sum(math.hypot(a[0] - b[0], a[1] - b[1]) < r for b in l)); n = [b for b in l if math.hypot(best[0] - b[0], best[1] - b[1]) < r]; return sum(b[0] for b in n) / len(n), sum(b[1] for b in n) / len(n), len(n)
CH, AR, RD = [], [], {}
for p, l in D.items():
    if re.search(r'(Chowk|Naka)$', p) and len(p) > 6:
        x, z, n = heart(l, 160)
        if n >= 2: CH.append([p, x, z, n])
    elif p.endswith(' Road') and len(p) > 8: RD[p] = l
    elif re.search(r'(Nagar|Layout|Society|Lines?|Wadi|Plot|Colony|wadi|Ward|pura|Lohara|Wadgaon|Waghapur|Umarsara|Umersara|Pangari|MIDC|Moha|Bhosa|Bangar|Godhani)$', p) and p not in ('Main', 'Line'):
        x, z, n = heart(l, 420)
        if n >= 2: AR.append([p, x, z, n])
idx = json.load(open(sys.argv[4]))
for n, g, x, z in idx['places']:
    if len(n) < 30 and re.search(r'(Chowk|Chauk|Square|Naka)$', n) and not any(c[0] == n for c in CH): CH.append([n.replace('Square', 'Chowk').replace('Chhatrpati', 'Chhatrapati'), x, z, 3])
    if g.startswith('area:') and g != 'area:city': AR = [a for a in AR if a[0] != n] + [[n, x, z, 9]]
# ---- every road: the streets of the bigger classes on which the shops with that address stand
st = json.loads(gzip.open(sys.argv[3]).read()); P = []; 
for s in st:
    x = z = 0; q = []
    for i in range(0, len(s[4]), 2): x += s[4][i]; z += s[4][i + 1]; q.append((x / 5, z / 5))
    P.append(q)
def off(q, x, z):
    b = 1e9
    for (ax, az), (bx, bz) in zip(q, q[1:]):
        dx, dz = bx - ax, bz - az; l = dx * dx + dz * dz or 1; t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / l)); b = min(b, math.hypot(ax + dx * t - x, az + dz * t - z))
    return b
big = [k for k, s in enumerate(st) if s[0] >= 2 or (s[0] == 1 and s[5] == 0)]; box = {k: (min(p[0] for p in P[k]), max(p[0] for p in P[k]), min(p[1] for p in P[k]), max(p[1] for p in P[k])) for k in big}; V = collections.defaultdict(collections.Counter)
for r, l in RD.items():
    if len(l) < 2: continue
    for x, z in l:
        c = sorted((off(P[k], x, z) - st[k][0] * 7, k) for k in big if box[k][0] - 90 < x < box[k][1] + 90 and box[k][2] - 90 < z < box[k][3] + 90)
        if c and c[0][0] < 60: V[c[0][1]][r] += 1
name = {}
for k, c in V.items():
    r, n = c.most_common(1)[0]
    if n >= 2 or sum(c.values()) == 1: name[k] = (r, n)
# along the road: from a named street on, straight ahead, over pieces of the same class that have no name of their own
ends = collections.defaultdict(list)
for k in big:
    for q in range(0, len(st[k][6]), 2): ends[st[k][6][q + 1]].append((k, st[k][6][q]))
def th(k, i, d):
    j = max(0, min(len(P[k]) - 1, i + d)); return math.atan2(P[k][j][0] - P[k][i][0], P[k][j][1] - P[k][i][1])
out = {k: v[0] for k, v in name.items() if st[k][0] >= 2 or v[1] >= 2}; work = sorted(out, key=lambda k: -name[k][1]); src = set(work)
while work:
    k = work.pop(0); n = len(P[k])
    for q in range(0, len(st[k][6]), 2):
        i, nd = st[k][6][q], st[k][6][q + 1]
        if i not in (0, n - 1): continue
        a = th(k, i, 1 if i == 0 else -1) + math.pi
        for m, j in ends[nd]:
            if m == k or m in out or abs(st[m][0] - st[k][0]) > 1 or st[m][0] < 2: continue
            for d in (1, -1):
                if 0 <= j + d < len(P[m]) and abs((th(m, j, d) - a + math.pi) % (2 * math.pi) - math.pi) < 0.6: out[m] = out[k]; work.append(m); break
CH.sort(key=lambda c: -c[3]); K = []
for c in CH:
    if not any(math.hypot(c[1] - k[1], c[2] - k[2]) < 45 for k in K): K.append(c)
for k, s in enumerate(st): s[3] = out.get(k) or (s[3] if len(s[3]) > 3 and not s[3].startswith(('NH', 'MHS')) else '')
gzip.GzipFile(sys.argv[3], 'wb', 9, mtime=0).write(json.dumps(st, separators=(',', ':'), ensure_ascii=False).encode())
json.dump({'chowks': [[n, round(x), round(z)] for n, x, z, _ in K], 'areas': [[n, round(x), round(z)] for n, x, z, _ in AR]}, open(sys.argv[5], 'w'), ensure_ascii=False)
L = collections.Counter()
for k, v in out.items(): L[v] += sum(math.dist(a, b) for a, b in zip(P[k], P[k][1:]))
print('roads', {k: round(v / 1000, 1) for k, v in L.most_common(40)}); print('chowks', [(n, round(x), round(z), c) for n, x, z, c in K]); print('areas', [(n, round(x), round(z), c) for n, x, z, c in AR])
T = sum(math.dist(a, b) for k in big if st[k][0] >= 3 for a, b in zip(P[k], P[k][1:])); print('rank>=3 km', round(T / 1000), 'named', round(sum(math.dist(a, b) for k in big if st[k][0] >= 3 and k in out for a, b in zip(P[k], P[k][1:])) / 1000))
