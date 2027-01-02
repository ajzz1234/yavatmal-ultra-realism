"""The whole of Yavatmal for the Android app: where its known places stand (modelled by blender/metro_marks.py).
Temples, mosques, viharas, petrol pumps, colleges, stations, lakes, pylons and the narrow gauge line are taken from the open maps at their true positions and turned towards
their street; boards, statues and shelters look for free ground beside the road.
   python blender/metro_map.py ...                      once without blender/metro_sites.json -> map.json, kept as map0.json
   python blender/metro_sites.py <shapely dir> <work dir> <core map.json> <core solids.json> <names.json> <streets.json.gz>
   -> blender/metro_sites.json (what the outlines must leave free), <work dir>/plan.json (every place with its position); then metro_map.py again"""
import sys; sys.path.insert(0, sys.argv[1]); import json, gzip, math, os, re; import numpy as np, shapely
from shapely import STRtree; from shapely.geometry import LineString, Point, Polygon, box as sbox; from shapely.ops import unary_union
WK, CORE, SOL, NAMES, ST = sys.argv[2:7]; H0 = os.path.dirname(os.path.abspath(__file__)); M = json.load(open(WK + '/map0.json')); C = json.load(open(CORE)); NM = json.load(open(NAMES)); X0, X1, Z0, Z1 = M['ext']; CB = M['core']
LON, LAT, KX, KZ = 78.129098, 20.394415, 104345, 110700; G = lambda lon, lat: (-(lon - LON) * KX, (lat - LAT) * KZ)
def rect(x, z, a, w, d): c, k = math.cos(a), math.sin(a); return Polygon([(x + u * w / 2 * c + v * d / 2 * k, z - u * w / 2 * k + v * d / 2 * c) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
SDF = np.load(os.path.dirname(CORE) + '/in.npy'); sdc = lambda x, z: SDF[np.clip(np.asarray(z, float) + 1400, 0, 2799).astype(int), np.clip(np.asarray(x, float) + 1400, 0, 2799).astype(int)]; incore = lambda x, z, m=0: sdc(x, z) > -m      # (blender/metro_core.py: metres inside the old centre)
RD = [(LineString(r['p']), r['h'], r['r'], r['c'] in ('track', 'path', 'footway'), r['n']) for r in M['roads'] if len(r['p']) > 1]; R3 = np.array(C['route']).reshape(-1, 3)[:, :2]; RD.append((LineString([*map(tuple, R3), tuple(R3[0])]), 10.9, 4, False, '')); RD += [(LineString(list(zip(f[::2], f[1::2]))), h, 2 if h > 4 else 0, False, '') for h, k, f in C['roads'] if len(f) >= 4]
LN = [r[0] for r in RD]; LT = STRtree(LN); BUF = [l.buffer(h + .5 if not dirt else .8) for l, h, _, dirt, _ in RD]; BT = STRtree(BUF)
B = [b for b in M['boxes']]; BP = [rect(*b[:5]) for b in B]; TB = STRtree(BP); CO = [rect(*b[:5]) for b in C['buildings']] + [rect(q[0], q[1], q[2], 2 * q[3], 2 * q[4]) if q[2] is not None else Point(q[0], q[1]).buffer(max(.3, q[3] or 0)) for q in json.load(open(SOL)) if incore(q[0], q[1], 60)] + [Point(t[0], t[1]).buffer(.9) for t in C['trees']]; TC = STRtree(CO)
WATER = [Polygon(p) for k, ps, _ in M['areas'] if k in ('natural=water', 'landuse=reservoir') for p in ps]; TW = STRtree(WATER); RAIL = [LineString(p).buffer(5) for _, p in M['rails']]; TRL = STRtree(RAIL)
PLAN, CLEAR, USED, ADD = [], [], [], []; R = np.random.default_rng(12)
def street(x, z, reach=70, least=-1):
    p = Point(x, z); b = None
    for j in LT.query(p, 'dwithin', reach):
        l, h, r, dirt, _ = RD[j]
        if dirt or r < least: continue
        d = l.distance(p) - h
        if b is None or d < b[0]: b = (d, int(j))
    return b
def faces(j, x, z):      # the point of a street next to (x, z), the direction from there towards (x, z), the direction of the street
    l = RD[j][0]; s = l.project(Point(x, z)); q = l.interpolate(s); a, b = l.interpolate(max(0, s - 1)), l.interpolate(min(l.length, s + 1)); th = math.atan2(b.x - a.x, b.y - a.y); n = (math.cos(th), -math.sin(th)); sd = 1 if (x - q.x) * n[0] + (z - q.y) * n[1] > 0 else -1; return q.x, q.y, th, sd, s
def hit(g, boxes=True, m=.3):      # what is in the way: None = nothing hard, otherwise area of houses that would go
    if len(BT.query(g, 'intersects')) or len(TRL.query(g, 'intersects')) or len(TW.query(g, 'intersects')) or any(g.distance(u) < m for u in USED) or len(TC.query(g, 'dwithin', .4)): return None
    q = sum(BP[j].intersection(g).area for j in TB.query(g, 'intersects')); return q if boxes or q == 0 else None
def beside(x, z, w, d, gap=1.5, reach=70, least=-1, houses=0., span=36, sides=(1, -1), back=0, cost=.5):
    """a free rectangle beside a street near (x, z), its front to the street; houses: share of it where houses may give way"""
    best = None; p = Point(x, z)
    for j in LT.query(p, 'dwithin', reach):
        l, h, r, dirt, _ = RD[j]
        if dirt or r < least: continue
        s0 = l.project(p)
        for o in range(-span, span + 1, 3):
            s = s0 + o
            if not w / 2 < s < l.length - w / 2: continue
            q, a, b = l.interpolate(s), l.interpolate(s - 1), l.interpolate(s + 1); th = math.atan2(b.x - a.x, b.y - a.y); n = (math.cos(th), -math.sin(th))
            for sd in sides:
                e = h + gap + d / 2; X, Z = q.x + n[0] * sd * e, q.y + n[1] * sd * e; c = math.hypot(X - x, Z - z) * cost + (6 if r < 1 else 0)
                if best and c >= best[0]: continue
                g = rect(X, Z, math.atan2(-n[0] * sd, -n[1] * sd), w, d); v = hit(g)
                if v is None or v > houses * w * d: continue
                c += v * .4 / max(1, w * d) * 20
                if best is None or c < best[0]: best = (c, X, Z, math.atan2(-n[0] * sd, -n[1] * sd), int(j), sd, s)
    return best
def take(k, x, z, a, w, d, m=.6, clear=True, **q): USED.append(rect(x, z, a, w, d)); PLAN.append(dict(k=k, x=round(x, 2), z=round(z, 2), a=round(math.remainder(a, math.tau), 4), w=round(w, 2), d=round(d, 2), **q)); clear and CLEAR.append([round(x, 2), round(z, 2), round(math.remainder(a, math.tau), 4), round(w + m, 2), round(d + m, 2)])
exec(open(H0 + '/metro_sites2.py').read()); early()      # (stadium, main bus stand, ring college ...: first of all, the rest stands round them)
def onhouse(x, z, wr, dr, reach=12, amax=420):      # the outline that the map means, its front turned to the street
    b = None; p = Point(x, z)
    for j in TB.query(p, 'dwithin', reach):
        a = BP[j].area
        if 16 < a < amax and (b is None or BP[j].distance(p) < b[0]): b = (BP[j].distance(p), int(j))
    if not b: return None
    q = B[b[1]]; best = None
    for k in range(4):
        a = q[2] + k * math.pi / 2; w, d = (q[3], q[4]) if k % 2 == 0 else (q[4], q[3]); fx, fz = q[0] + math.sin(a) * (d / 2 + 1), q[1] + math.cos(a) * (d / 2 + 1); s = street(fx, fz); e = (s[0] if s else 60) + (4 if w < 5 else 0)
        if best is None or e < best[0]: best = (e, a, w, d)
    _, a, w, d = best; W, D = min(max(w, wr[0]), wr[1]), min(max(d, dr[0]), dr[1])
    for f in (1, .88, .76, .66):
        g = rect(q[0], q[1], a, W * f, D * f)
        if hit(g) is not None: return q[0], q[1], a, W * f, D * f, int(b[1])
    return None
far = lambda x, z, m=8: X0 + 40 < x < X1 - 40 and Z0 + 40 < z < Z1 - 40 and not incore(x, z, m); seen = []; P = M['places']
def fresh(x, z, r=24): ok = all(math.hypot(x - a, z - b) > r for a, b in seen); ok and seen.append((x, z)); return ok
# ---------------------------------------------------------------- temples, mosques, viharas
BADT = re.compile(r'vidya|tathe|jamaat|smart city|karyalaya|paan|arogya|aarogya|girija|chowk$', re.I); cnt = {}
for g, kind, wr, dr in (('temple', 'temple', (5.4, 11.5), (8, 17)), ('mosque', 'mosque', (8.5, 17), (9, 17)), ('vihara', 'vihara', (8, 15), (9, 17))):
    for p in P:
        if p['g'] != g or BADT.search(p['n']) or not far(p['x'], p['z']) or not fresh(p['x'], p['z']): continue
        if 'hemad' in p['n'].lower(): seen.pop(); continue
        if re.search('Durgotsav|gurudwara', p['n'], re.I): continue      # a festival is no temple, and the gurudwara is built by itself
        n = p['n'].replace('Yavatmal', '').strip(' ,-') or p['n']; q = onhouse(p['x'], p['z'], wr, dr)
        if not q: b = beside(p['x'], p['z'], wr[0] + 1.6, dr[0] + 2, 1.2, 60, houses=.5); q = (b[1], b[2], b[3], wr[0] + 1.6, dr[0] + 2) if b else None
        if q: take(kind, *q[:5], n=n, v=len(PLAN)); cnt[kind] = cnt.get(kind, 0) + 1
hx, hz = G(78.0899, 20.3912); b = beside(4060, -372, 11, 17, 2.5, 90, houses=.6, span=60) or beside(hx, hz, 11, 17, 2.5, 120, houses=.9, span=90)
if b: take('hemad', b[1], b[2], b[3], 11, 17, n='Hemadpanthi Mandir, Lohara')
# ---------------------------------------------------------------- petrol pumps
for p in P:
    if p['g'] == 'fuel' and far(p['x'], p['z'], 20) and 'gas agency' not in p['n'].lower() and fresh(p['x'], p['z'], 60):
        b = beside(p['x'], p['z'], 27, 19, .8, 60, 1, .75, 40, cost=.8) or beside(p['x'], p['z'], 21, 15, .8, 60, 1, .8, 40, cost=.8)
        if b: w, d = (27, 19) if hit(rect(b[1], b[2], b[3], 27, 19)) is not None else (21, 15); take('fuel', b[1], b[2], b[3], w, d, n='Petrol Pump' if re.search('hindustan|indian|reliance|bp|hp ', p['n'], re.I) else p['n'], v=len(PLAN)); cnt['fuel'] = cnt.get('fuel', 0) + 1
# ---------------------------------------------------------------- stations: the old narrow gauge one, the new one, the bus stands
NG = [LineString(p) for k, p in M['rails'] if k == 'narrow_gauge']; BG = [LineString(p) for k, p in M['rails'] if k == 'construction']; near = lambda L, x, z: min(L, key=lambda l: l.distance(Point(x, z)))
def along(l, s): a, b = l.interpolate(max(0, s - 2)), l.interpolate(min(l.length, s + 2)); q = l.interpolate(s); return q.x, q.y, math.atan2(b.x - a.x, b.y - a.y)
def station(kind, l, x, z, w, d, gap, **q):
    s0 = l.project(Point(x, z)); best = None
    for o in range(-140, 141, 10):
        X, Z, th = along(l, min(max(s0 + o, 60), l.length - 60)); n = (math.cos(th), -math.sin(th))
        for sd in (1, -1):
            cx, cz = X + n[0] * sd * (gap + d / 2), Z + n[1] * sd * (gap + d / 2); a = math.atan2(n[0] * sd, n[1] * sd); g = rect(cx, cz, a, w, d); r = sum(BUF[j].intersection(g).area for j in BT.query(g, 'intersects')); h = sum(BP[j].intersection(g).area for j in TB.query(g, 'intersects')); st = street(cx + n[0] * sd * d, cz + n[1] * sd * d, 160)
            c = r * 3 + h * .5 + abs(o) * .4 + (st[0] if st else 200) * .5
            if best is None or c < best[0]: best = (c, cx, cz, a, sd, r, h)
    print(kind, [round(v, 1) for v in best]); take(kind, *best[1:4], w, d, gap=gap, **q)
station('rail_old', near(NG, 960, -765), 960, -765, 74, 17, 1.6, n='Yavatmal'); station('rail_new', near(BG, 3944, -3057), 3944, -3057, 190, 38, 2.2, n='Yavatmal')
def biggest(poly, sizes, step=3):      # the largest free rectangle in an area
    x0, z0, x1, z1 = poly.bounds
    for w, d in sizes:
        best = None
        for k in range(12):
            a = k * math.pi / 12 + .02
            for x in np.arange(x0, x1, step):
                for z in np.arange(z0, z1, step):
                    g = rect(x, z, a, w, d)
                    if not poly.contains(g): continue
                    if len(TC.query(g.buffer(-.5), 'intersects')) - 0 and any(CO[j].area > 4 for j in TC.query(g, 'intersects')): continue
                    if len(BT.query(g, 'intersects')): continue
                    h = sum(BP[j].intersection(g).area for j in TB.query(g, 'intersects')); t = len(TC.query(g, 'intersects')); c = h * .2 + t * 8 + g.centroid.distance(poly.centroid) * .3
                    if best is None or c < best[0]: best = (c, x, z, a)
        if best: return best, w, d
AR = {(k, n): Polygon(ps[0]) for k, ps, n in M['areas']}; BS = [Polygon(ps[0]) for k, ps, n in M['areas'] if k == 'amenity=bus_station']
for poly, nm, sizes in ((BS[1], 'Yavatmal Bus Stand', ((52, 32), (44, 28), (36, 24))), (BS[2], 'Mini Bus Station', ((34, 22), (28, 20)))):
    q = biggest(poly, sizes)
    if not q: print('no room', nm); continue
    (c, x, z, a), w, d = q; s = [street(x + math.sin(a + k * math.pi) * d, z + math.cos(a + k * math.pi) * d) for k in (0, 1)]; a += math.pi if (s[1] or [99])[0] < (s[0] or [99])[0] else 0; print(nm, round(x), round(z), w, d, round(c)); take('bus', x, z, a, w, d, n=nm)
# ---------------------------------------------------------------- gates: colleges, hospitals, offices, parks, lawns, the industrial estate
def gate(style, n, x, z, w=9., area=None, group='school', reach=110, wall=26, least=0):
    best = beside(x, z, w, 1.5, 1.2, reach, least, 0, 90, cost=.3) if area is None else None
    if area is not None:      # where a street runs along the edge of the grounds
        for t in np.arange(0, area.exterior.length, 4.):
            q = area.exterior.interpolate(t); b = street(q.x, q.y, 45, least)
            if not b: continue
            fx, fz, th, sd, s = faces(b[1], q.x, q.y); c = area.centroid; n_ = (math.cos(th) * sd, -math.sin(th) * sd); e = RD[b[1]][1] + 1.9; X, Z = fx + n_[0] * e, fz + n_[1] * e; g = rect(X, Z, math.atan2(-n_[0], -n_[1]), w, 1.5); v = hit(g)
            if v is None or v > 0 or (c.x - X) * n_[0] + (c.y - Z) * n_[1] < 0: continue
            k = Point(X, Z).distance(area) + c.distance(Point(X, Z)) * .25 - RD[b[1]][2] * 12
            if best is None or k < best[0]: best = (k, X, Z, math.atan2(-n_[0], -n_[1]), b[1], sd, s)
    if not best: print('no gate', n); return
    _, X, Z, a = best[:4]; take('gate', X, Z, a, w, 1.5, n=n, style=style, g=group); q = PLAN[-1]; q['wall'] = []
    own = USED.pop()
    for sd in (-1, 1):      # the wall runs on as far as nothing stands in its way
        L = 0
        while L < wall:
            m = w / 2 + L + 1.; g = rect(X + math.cos(a) * m * sd, Z - math.sin(a) * m * sd, a, 2, .4)
            if hit(g, False) is None: break
            L += 2
        q['wall'].append(L)
        if L: USED.append(rect(X + math.cos(a) * (w / 2 + L / 2) * sd, Z - math.sin(a) * (w / 2 + L / 2) * sd, a, L, .5)); CLEAR.append([round(X + math.cos(a) * (w / 2 + L / 2) * sd, 2), round(Z - math.sin(a) * (w / 2 + L / 2) * sd, 2), round(a, 4), L, 1.2])
    USED.append(own)
A = lambda k, n: AR.get((k, n))
gate('college', 'श्री वसंतराव नाईक शासकीय वैद्यकीय महाविद्यालय', 915, -39, 12, A('amenity=college', 'Shri Vasantrao Naik Government Medical College'), wall=40, least=1); gate('hospital', 'शासकीय रुग्णालय, यवतमाळ', 1103, 143, 11, group='hospital', wall=30)
gate('college', 'Government Polytechnic', -614, 2068, 10, A('amenity=school', 'Government Polytechnic'), wall=40); gate('college', 'Government College of Engineering', -714, 1828, 11, A('amenity=college', 'Government College of Engineering Yavatmal'), wall=40); gate('college', 'JDIET', 4421, 10, 11, A('amenity=college', 'JDEIT'), wall=40)
gate('college', 'Amolakchand Mahavidyalaya', -466, -2296, 11, A('amenity=college', 'Amolakchand Mahavidyalaya'), wall=40); gate('school', 'Kendriya Vidyalaya', -537, -1705, 9, A('amenity=school', 'KENDRIYA VIDYALAYA YAVATMAL'), wall=30); gate('college', "Government Residential Women's Polytechnic", -663, 2358, 9, A('amenity=school', "Government Residential Women's Polytechnic College"), wall=30)
for n, x, z, st in (('Jajoo College', -1195, 1944, 'college'), ('Datey College', 595, -1549, 'college'), ('Jawaharlal Darda English Medium School', -471, -1198, 'school'), ('Yavatmal Public School', 1977, -989, 'school'), ('School of Scholars', 628, 2104, 'school'), ('Nandurkar College', 1859, 251, 'college'), ('Anglo Hindi High School', -436, -1285, 'school'), ('Podar International School', -1520, 1733, 'school'), ('Sanskar English Medium High School', 1802, -96, 'school'), ('Rani Laxmibai Vidyalaya', 370, -1371, 'school'), ('विवेकानंद विद्यालय', 551, -1229, 'school'), ('Loknayak Bapuji Aney Vidyalaya', 400, -1989, 'school'), ('Hindu Convent School', -1139, -1339, 'school'), ('Urdu High School', -2206, 431, 'school'), ('Savitribai Phule High School', 1801, -2576, 'school'), ('Sahyadri Public School', 3793, -1034, 'school'), ('Hanuman Vyayam Shala Krida Mandal', 4657, -381, 'school'), ('Zilla Parishad High School', -473, -1527, 'school')): gate(st, n, x, z, 7.5, wall=18, reach=70)
gate('park', 'डॉ. बाबासाहेब आंबेडकर उद्यान', 1445, -555, 7, A('leisure=park', 'Dr. Babasaheb Ambedkar Park, Madhav Nagar'), 'place', wall=30); fp = [Polygon(ps[0]) for k, ps, n in M['areas'] if n == 'FOREST PARK']; [gate('park', 'Forest Park', f.centroid.x, f.centroid.y, 8, f, 'place', wall=40) for f in fp]; gate('park', 'Shri Krupa Colony Garden', 254, 1228, 6, None, 'place', 60, 14)
for p in P:
    if p['g'] == 'hall' and far(p['x'], p['z']) and re.search('lawn|mangal|palace|celebration|sabhagruha|banquet', p['n'], re.I) and fresh(p['x'], p['z'], 45): gate('lawn', p['n'], p['x'], p['z'], 9, None, 'hall', 60, 12)
gate('midc', 'MIDC Yavatmal', 4621, -1135, 13, None, 'gov', 160, 20, 1); gate('midc', 'Raymond UCO Denim', *G(78.0792, 20.3816), 12, None, 'gov', 200, 30); gate('midc', 'Priyadarshini Soot Girni', *G(78.0809, 20.3904), 11, None, 'gov', 200, 30); gate('gov', 'RTO, Yavatmal', -1560, -270, 8, None, 'gov', 90, 16); gate('gov', 'NCC Camp', -472, -1873, 8, None, 'gov', 90, 16); gate('gov', 'Zilla Parishad, Yavatmal', 722, -171, 9, None, 'gov', 90, 16)
for n, x, z in (('जिल्हाधिकारी कार्यालय, यवतमाळ', 212, 21), ('जिल्हा न्यायालय, यवतमाळ', 154, 155), ('शहर पोलीस स्टेशन, यवतमाळ', -362, -455), ('पोलीस मुख्यालय, यवतमाळ', -550, -607), ('नगर परिषद अग्निशमन केंद्र', -401, -362), ('पोलीस अधीक्षक कार्यालय', 124, -56)):
    b = beside(x, z, 6.6, 1.1, 1.0, 60, 0, 0, 40, cost=.4) or beside(x, z, 4.6, 1.0, .6, 80, 0, 0, 60, cost=.4)
    if b: w = 6.6 if hit(rect(b[1], b[2], b[3], 6.6, 1.1)) is not None else 4.6; take('board', b[1], b[2], b[3], w, 1.0, n=n, g='gov', line='महाराष्ट्र शासन' if 'नगर' not in n else 'नगर परिषद, यवतमाळ')
    else: print('no board', n)
# ---------------------------------------------------------------- chowks: name board, statue, tall lamp
MR = {'Datta Chowk': 'दत्त चौक', 'State Bank Chowk': 'स्टेट बँक चौक', 'Mainde Chowk': 'मैंदे चौक', 'Swastik Chowk': 'स्वस्तिक चौक', 'Jai Hind Chowk': 'जय हिंद चौक', 'Hanuman Akhada Chowk': 'हनुमान आखाडा चौक', 'Arni Naka': 'आर्णी नाका', 'Jaju Chowk': 'जाजू चौक', 'Veer Wamanrao Chowk': 'वीर वामनराव चौक', 'Yerawar Chowk': 'येरावार चौक', 'Marwadi Chowk': 'मारवाडी चौक', 'Sharda Chowk': 'शारदा चौक', 'Ambedkar Chowk': 'डॉ. आंबेडकर चौक', 'Samta Chowk': 'समता चौक', 'Chhatrapati Chowk': 'छत्रपती चौक', 'Ganpati Mandir Chowk': 'गणपती मंदिर चौक', 'Bapat Chowk': 'बापट चौक', 'Datey College Chowk': 'दाते कॉलेज चौक', 'Tiwari Chowk': 'तिवारी चौक', 'Saraswat Chowk': 'सारस्वत चौक', 'Balaji Chowk': 'बालाजी चौक', 'Cotton Market Chowk': 'कॉटन मार्केट चौक', 'Tanga Chowk': 'टांगा चौक', 'E-Chowk': 'ई-चौक'}
def ground(x, z, r, reach, houses=0.):      # free ground round a chowk: nearest place where a circle fits
    best = None
    for q in np.arange(4, reach, 1.5):
        for k in range(28):
            a = k / 28 * math.tau; X, Z = x + math.sin(a) * q, z + math.cos(a) * q; g = Point(X, Z).buffer(r); v = hit(g)
            if v is None or v > houses * g.area: continue
            s = street(X, Z, 60); c = q + (max(0, s[0] - r - 1.5) if s else 40) * 1.5
            if best is None or c < best[0]: best = (c, X, Z, s)
        if best and q > best[0]: break
    return best
for n, x, z in NM['chowks']:
    x, z = float(x), float(z); core_ = incore(x, z, -20)
    st = 'shivaji' if n == 'Chhatrapati Chowk' else 'ambedkar' if n == 'Ambedkar Chowk' else None
    if st:
        b = ground(x, z, 3.6, 70, .5) or ground(x, z, 2.8, 110, .9)
        if b: s = faces(b[3][1], b[1], b[2]); take(st, b[1], b[2], math.atan2(s[0] - b[1], s[1] - b[2]), 6.4, 6.4, n=MR[n]); print(st, 'at', round(b[1]), round(b[2]), 'chowk', round(x), round(z))
        else: print('no ground for', st)
    b = beside(x, z, 3.0, .8, .7, 45, 0, 0, 30, cost=.6)
    if b: take('chowk', b[1], b[2], b[3], 3.0, .8, n=MR.get(n, n), en=n)
    elif not core_: print('no board', n)
    if not core_:
        b = ground(x, z, 1.1, 45)
        if b: take('mast', b[1], b[2], 0, 1.8, 1.8)
b = ground(1306, -601, 3.4, 60, .5); b and take('ambedkar', b[1], b[2], math.atan2(faces(b[3][1], b[1], b[2])[0] - b[1], faces(b[3][1], b[1], b[2])[1] - b[2]), 6.4, 6.4, n='डॉ. बाबासाहेब आंबेडकर')
# ---------------------------------------------------------------- the green boards over the roads out of town, bus stops, hoardings
S_ = []
for q in json.loads(gzip.open(ST).read()):
    if not q[3] or q[0] < 3 or q[5]: continue
    p = np.cumsum(np.array(q[4], float).reshape(-1, 2), 0) / 5
    if len(p) > 1: S_.append((q[3], LineString(p), q[1] / 10, (q[7] and max(q[7]) / 2) or 0))
DEST = {'Arni Road': [('आर्णी', 'Arni'), ('माहूर', 'Mahur')], 'Darwha Road': [('दारव्हा', 'Darwha'), ('दिग्रस', 'Digras')], 'Dhamangaon Road': [('धामणगाव', 'Dhamangaon'), ('अमरावती', 'Amravati')], 'Nagpur Road': [('कळंब', 'Kalamb'), ('नागपूर', 'Nagpur')], 'Pandharkawada Road': [('पांढरकवडा', 'Pandharkawada'), ('वणी', 'Wani')], 'Yavatmal Bypass': [('नागपूर', 'Nagpur'), ('आर्णी', 'Arni')]}
for n, D in DEST.items():
    for rad in (1150, 2300, 3600):
        best = None
        for nm, l, h, gap in S_:
            if nm != n: continue
            for s in np.arange(4, l.length - 4, 12.):
                x, z, th = along(l, s); r = math.hypot(x, z + 500)
                if abs(r - rad) > 260 or not far(x, z, 10): continue
                out = math.sin(th) * x + math.cos(th) * (z + 500) > 0; t = th if out else th + math.pi; e = h + gap / 2 + 1.0; X, Z = x + math.cos(t) * e, z - math.sin(t) * e; v = hit(rect(X, Z, t + math.pi, .9, .9), False)
                if v is None or any(q['k'] == 'gantry' and math.hypot(q['x'] - X, q['z'] - Z) < 500 for q in PLAN): continue
                c = abs(r - rad)
                if best is None or c < best[0]: best = (c, X, Z, t + math.pi)
        if best: take('gantry', *best[1:], .9, .9, to=D, road=n)
k = 0
for nm, l, h, gap in sorted(S_, key=lambda q: -q[1].length):
    for s in np.arange(70 + (k * 37) % 90, l.length - 10, 210.):
        x, z, th = along(l, s); k += 1
        if not far(x, z, 6): continue
        for sd in ((1, -1) if k % 2 else (-1, 1)):
            kind, w, d = ('stop', 5.4, 2.0) if k % 3 else ('hoard', 8.4, 1.0); t = th if sd > 0 else th + math.pi; e = h + gap / 2 + 1.5 + d / 2 + (2 if kind == 'hoard' else 0); X, Z = x + math.cos(t) * e, z - math.sin(t) * e; a = math.atan2(-math.cos(t), math.sin(t)); a += (.5 if sd > 0 else -.5) * 0
            if hit(rect(X, Z, a, w, d), False) is None: continue
            q = dict(n=nm); q.update(ads=[(p['n'], p['g']) for p in sorted((p for p in P if p['g'] in ('cloth', 'jewel', 'mobile', 'sweets', 'food', 'hospital', 'hall', 'class')), key=lambda p: abs(math.hypot(p['x'] - X, p['z'] - Z) - 380))[:3]]) if kind == 'hoard' else 0; take(kind, X, Z, a, w, d, **q); break
# ---------------------------------------------------------------- lakes: water cut into squares of 64 m, the bank round it
for k, ps, n in M['areas']:
    if k not in ('natural=water', 'landuse=reservoir'): continue
    for p in ps:
        g = Polygon(p).buffer(0).simplify(.6); inner = [q for q in C['buildings'] if g.contains(Point(q[0], q[1]))]; c = g.centroid
        if g.geom_type != 'Polygon' or inner or any(g.intersects(BUF[j]) and g.intersection(BUF[j]).area > .02 * g.area for j in BT.query(g, 'intersects')) and incore(c.x, c.y): print('lake left out', round(c.x), round(c.y), len(inner)); continue
        for j in BT.query(g, 'intersects'): g = g.difference(BUF[j].buffer(1.2))
        for g in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
            if g.area < 120: continue
            x0, z0, x1, z1 = g.bounds; T = []
            for i in range(int(x0 // 64), int(x1 // 64) + 1):
                for j in range(int(z0 // 64), int(z1 // 64) + 1):
                    c = g.intersection(sbox(i * 64, j * 64, i * 64 + 64, j * 64 + 64))
                    if not c.is_empty: T += [[[round(v, 2) for v in q] for q in t.exterior.coords[:3]] for q in (c.geoms if hasattr(c, 'geoms') else [c]) if q.geom_type == 'Polygon' for t in shapely.constrained_delaunay_triangles(q).geoms]
            PLAN.append(dict(k='lake', x=round(g.centroid.x, 1), z=round(g.centroid.y, 1), a=0, w=0, d=0, tri=T, edge=[[round(a, 2), round(b, 2)] for a, b in g.exterior.segmentize(4.).coords], n=n, wild=int(any(math.hypot(g.centroid.x - l['p'][0][0], g.centroid.y - l['p'][0][1]) < 400 for l in json.load(open(H0 + '/metro_hand.json'))['lakes']))))
# water weed: the mats that float on the lake east of Gandhi Nagar, in pieces of slightly different green
HD_ = json.load(open(H0 + '/metro_hand.json')); LN_ = lambda p, w: shapely.LineString(p).buffer(w); OFF_ = unary_union([LN_(r['p'], r['r'] + .4) for r in json.load(open(sys.argv[2] + '/map0.json'))['roads'] if len(r['p']) > 1] + [LN_(p[1] if isinstance(p[0], str) else p, 1.) for p in HD_['paths']] + [LN_(p, 3.6) for _, p in HD_['streams']] + [Polygon(p).buffer(.2) for p in HD_['mats']])
for m_, p_ in [(1, p) for p in HD_['mats']] + [(2, HD_['weed'][0])]:      # (2: the swamp on the shore, reeds and creepers)
    g = Polygon(p_).buffer(0).difference(unary_union([w.buffer(.3) for w in WATER])); g = g.difference(OFF_) if m_ == 2 else g; x0, z0, x1, z1 = g.bounds
    for i in range(int(x0 // 64), int(x1 // 64) + 1):
        for j in range(int(z0 // 64), int(z1 // 64) + 1):
            T = []
            for u in range(8):
                for v in range(8):
                    c = g.intersection(sbox(i * 64 + u * 8, j * 64 + v * 8, i * 64 + u * 8 + 8, j * 64 + v * 8 + 8))
                    if not c.is_empty: T += [[[round(e, 2) for e in q] for q in t.exterior.coords[:3]] for q in (c.geoms if hasattr(c, 'geoms') else [c]) if q.geom_type == 'Polygon' and q.area > .2 for t in shapely.constrained_delaunay_triangles(q).geoms]
            if T: PLAN.append(dict(k='lake', x=i * 64 + 32, z=j * 64 + 32, a=0, w=0, d=0, tri=T, edge=[], n='', mat=m_))
# ---------------------------------------------------------------- the lines: rails, pylons
for k, p in M['rails']:
    l = LineString(p); ng = k == 'narrow_gauge'; step = .8 if ng else .66; Q = []; stn = next(q for q in PLAN if q['k'] == 'rail_new')
    for s in np.arange(0, l.length, step if ng else 2.4):
        x, z, th = along(l, s)
        if not (X0 + 2 < x < X1 - 2 and Z0 + 2 < z < Z1 - 2) or incore(x, z): continue
        b = street(x, z, 14); Q.append([round(x, 2), round(z, 2), round(th, 4), int(bool(b and b[0] < .9))])
    if Q: PLAN.append(dict(k='track', x=Q[0][0], z=Q[0][1], a=0, w=0, d=0, ng=ng, at=Q))
PW = [LineString(p) for k, p in M['power'] if k == 'line'] or [LineString(p) for _, p in M['power']]
for x, z in M['towers']:
    if incore(x, z) or not (X0 + 8 < x < X1 - 8 and Z0 + 8 < z < Z1 - 8): continue
    l = near(PW, x, z); s = l.project(Point(x, z)); th = along(l, s)[2]; g = rect(x, z, th, 6.4, 6.4)
    if len(BT.query(g, 'intersects')): continue
    b = [math.hypot(q[0] - x, q[1] - z) for q in M['towers'] if q != [x, z]]; ahead = [q for q in M['towers'] if q != [x, z] and l.distance(Point(q)) < 3 and 0 < l.project(Point(q)) - s < 460]; n = min(ahead, key=lambda q: l.project(Point(q))) if ahead else None; take('pylon', x, z, th, 6.4, 6.4, to=n)
for x, z in M['wtower']: take('wtower', x, z, 0, 13, 13, n='यवतमाळ नगर परिषद')
for x, z in M['mast']: take('cmast', x, z, .3, 5, 5)
for n, x, z in (('raymond', *G(78.0792, 20.3816)), ('girni', *G(78.0809, 20.3904))):
    b = ground(x, z, 3.2, 90, .3); b and take('chimney', b[1], b[2], 0, 5, 5)
late()
json.dump(dict(about='Generated by blender/metro_sites.py', clear=CLEAR, add=ADD), open(H0 + '/metro_sites.json', 'w'), separators=(',', ':')); json.dump(PLAN, open(WK + '/plan.json', 'w'), separators=(',', ':'), ensure_ascii=False)
import collections; print(collections.Counter(q['k'] for q in PLAN), collections.Counter(q.get('style') for q in PLAN if q['k'] == 'gate'), len(CLEAR), 'cleared')
