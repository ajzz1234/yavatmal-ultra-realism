"""The whole of Yavatmal for the Android app, step 1: from open map data to houses, streets, trees and names at their true places.
  python blender/metro_map.py <data dir> <core map.json> <out dir>
Data dir: osm/*.xml (OpenStreetMap, ODbL 1.0), ob.csv (Google Open Buildings v3, CC BY 4.0), h0..h3.npz (Open Buildings 2.5D Temporal, June 2023, CC BY 4.0),
tree.npz (canopy height by Meta and WRI, CC BY 4.0), wc.npz (ESA WorldCover 2021, CC BY 4.0), ovt_place.parquet (Overture Maps places, CDLA-Permissive 2.0 / Apache 2.0).
Same rules as blender/realmap.py, which made the middle of the town; what lies inside the old map stays as it is there."""
import sys, os, json, csv, math, glob, time, re, xml.etree.ElementTree as ET; S, CORE, OUT = sys.argv[1:4]; sys.path.insert(0, S + '/../geo/pip2'); H0 = os.path.dirname(os.path.abspath(__file__))
import numpy as np, pyproj, shapely; from shapely import wkt, STRtree; from shapely.geometry import LineString, Polygon, Point, box as sbox; from shapely.affinity import affine_transform, rotate; from shapely.ops import unary_union; from multiprocessing import get_context
T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:5.1f}]', *a, flush=True); os.makedirs(OUT, exist_ok=True)
LAT, LON, KX, KZ, SHIFT = 20.394415, 78.129098, 104345, 110700, (7.8, -1.3); X0, X1, Z0, Z1 = -4096, 6144, -4864, 4864      # 40 x 38 cells of 256 m
G = lambda lon, lat: (-(lon - LON) * KX, (lat - LAT) * KZ); M = json.load(open(CORE)); CB = M['bounds']; core = sbox(CB[0], CB[2], CB[1], CB[3]); shapely.prepare(core); EXT = sbox(X0, Z0, X1, Z1)
HN = lambda x, z, k: (math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453) % 1
def rect(x, z, a, w, d): c, k = math.cos(a), math.sin(a); return Polygon([(x + u * w / 2 * c + v * d / 2 * k, z - u * w / 2 * k + v * d / 2 * c) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
def big(g): return max(g.geoms, key=lambda e: e.area) if g.geom_type in ('MultiPolygon', 'GeometryCollection', 'MultiLineString') and len(g.geoms) else g
SITES = json.load(open(H0 + '/metro_sites.json')) if os.path.exists(H0 + '/metro_sites.json') else {}      # what blender/metro_marks.py models by hand: where the outlines make way

# ---------------------------------------------------------------- OpenStreetMap
N, W = {}, {}
for f in glob.glob(S + '/osm/*.xml'):
    for e in ET.parse(f).getroot():
        t = {q.get('k'): q.get('v') for q in e.findall('tag')}
        if e.tag == 'node': N[e.get('id')] = (*G(float(e.get('lon')), float(e.get('lat'))), t)
        elif e.tag == 'way': W[e.get('id')] = ([q.get('ref') for q in e.findall('nd')], t)
HALF = dict(trunk=6.2, primary=5.6, secondary=4.86, tertiary=4.1, unclassified=3.3, residential=2.5, living_street=2.2, service=1.8, track=1.6, trunk_link=3.3, primary_link=3.2, secondary_link=3.0, tertiary_link=3.0, pedestrian=2.2, path=1.0, footway=1.0)
RANK = dict(trunk=5, primary=4, secondary=3, tertiary=2, unclassified=1, trunk_link=2, primary_link=2, secondary_link=2, tertiary_link=2)
roads, areas, rails, power, streams = [], [], [], [], []; xy = lambda nd: [N[q][:2] for q in nd if q in N]
for i, (nd, t) in W.items():
    p = xy(nd)
    if len(p) < 2: continue
    h = t.get('highway')
    if h in HALF:
        half = HALF[h] * (.72 if t.get('oneway') == 'yes' and h in ('trunk', 'primary', 'secondary') else 1); l = LineString(p)
        if not l.intersects(EXT): continue
        ids = [q for q in nd if q in N]; run = []      # only what lies in the city or close to it
        for q, c in zip(ids + [None], p + [(1e9, 0)]):
            if X0 - 400 < c[0] < X1 + 400 and Z0 - 400 < c[1] < Z1 + 400: run.append((q, c)); continue
            if len(run) > 1: roads.append(dict(id=i, h=round(half, 2), c=h, r=RANK.get(h, 0), one=int(t.get('oneway') == 'yes'), n=t.get('name', ''), nd=[u for u, _ in run], p=[v for _, v in run], bridge=int(t.get('bridge', 'no') != 'no')))
            run = []
    elif 'railway' in t and t['railway'] in ('narrow_gauge', 'rail', 'construction', 'disused'): rails.append((t['railway'], p))
    elif t.get('power') in ('line', 'minor_line'): power.append((t['power'], p))
    elif 'waterway' in t: streams.append((t['waterway'], p))
    elif len(p) > 3 and nd[0] == nd[-1]:
        k = next((f'{a}={t[a]}' for a in ('natural', 'landuse', 'leisure', 'amenity', 'man_made') if a in t), None); q = Polygon(p).buffer(0)
        if k and q.intersects(EXT) and not q.is_empty: areas.append((k, q, t.get('name:en') or t.get('name', '')))
towers = [[round(x, 1), round(z, 1)] for x, z, t in N.values() if t.get('power') == 'tower' and X0 < x < X1 and Z0 < z < Z1]
wtower = [[round(x, 1), round(z, 1)] for x, z, t in N.values() if t.get('man_made') == 'water_tower' and X0 < x < X1 and Z0 < z < Z1]; mast = [[round(x, 1), round(z, 1)] for x, z, t in N.values() if t.get('man_made') in ('communications_tower', 'mast') and X0 < x < X1 and Z0 < z < Z1]
log(len(roads), 'streets', len(areas), 'areas', len(rails), 'rails', len(power), 'power lines', len(towers), 'pylons', [(k, n) for k, _, n in areas if k.startswith('natural=water')])
WATER = unary_union([q for k, q, _ in areas if k in ('natural=water', 'landuse=reservoir')]); IND = unary_union([q for k, q, _ in areas if k == 'landuse=industrial']); shapely.prepare(IND)

# ---------------------------------------------------------------- outlines with their heights
HB = []
for k in range(4):
    f = f'{OUT}/h{k}.npy'
    if not os.path.exists(f): q = np.load(f'{S}/h{k}.npz'); np.save(f, np.clip(np.round(q['a'][1] * 8), 0, 255).astype(np.uint8)); np.save(f[:-4] + 't.npy', q['t']); del q
    HB.append((np.load(f, mmap_mode='r'), np.load(f[:-4] + 't.npy')))
tr = pyproj.Transformer.from_crs(4326, 32644, always_xy=True)
def sample(e, n):
    o = np.zeros(len(e), np.float32)
    for A, T in HB:
        c, r = ((e - T[2]) / T[0]).astype(int), ((n - T[5]) / T[4]).astype(int); m = (c >= 0) & (r >= 0) & (c < A.shape[1]) & (r < A.shape[0]); o[m] = np.maximum(o[m], A[r[m], c[m]] / 8)
    return o
L, pts, own = [], [], []
for r in csv.reader(l for l in open(S + '/ob.csv') if l.startswith('20.')):
    if len(r) < 5: continue
    g = big(wkt.loads(r[4])); p = affine_transform(g, [-KX, 0, 0, KZ, LON * KX + SHIFT[0], -LAT * KZ + SHIFT[1]]); c = p.centroid
    if not (X0 + 4 < c.x < X1 - 4 and Z0 + 4 < c.y < Z1 - 4) or not p.is_valid or (CB[0] + 4 < c.x < CB[1] - 4 and CB[2] + 4 < c.y < CB[3] - 4): continue
    q = g.representative_point(); co = np.array(g.exterior.coords[:-1]); P = np.concatenate([[[q.x, q.y]], *[(q.x, q.y) + (co - (q.x, q.y)) * f for f in (.45, .75)]]); pts.append(P); own.append(len(P)); L.append([p, 0, float(r[3])])
P = np.concatenate(pts); e, n = tr.transform(P[:, 0], P[:, 1]); v = sample(np.array(e), np.array(n)); o = np.concatenate([[0], np.cumsum(own)])
for i, q in enumerate(L): q[1] = float(np.percentile(v[o[i]:o[i + 1]], 75))
log(len(L), 'outlines round the old map')
# ---------------------------------------------------------------- what stays clear
LN = [LineString(r['p']) for r in roads]; BUF = [l.buffer(r['h'] + (1.3 if r['r'] >= 2 else .6 if r['r'] == 1 else .35)) for l, r in zip(LN, roads)]; TB = STRtree(BUF)
cb = [rect(*b[:5]) for b in M['buildings'] if not (CB[0] + 40 < b[0] < CB[1] - 40 and CB[2] + 40 < b[1] < CB[3] - 40)]; rl = [LineString(p).buffer(5.5 if k == 'narrow_gauge' else 6.5) for k, p in rails]
SR = [rect(*q) for q in SITES.get('clear', [])]; HARD = cb + rl + SR + ([WATER.buffer(1)] if not WATER.is_empty else []) + [LineString(p).buffer(3) for _, p in streams]; HARD = [g for q in HARD for g in (q.geoms if q.geom_type == 'MultiPolygon' else [q])]; TH = STRtree(HARD)
site = unary_union(SR) if SR else Polygon(); shapely.prepare(site); L = [q for q in L if site.is_empty or q[0].intersection(site).area < .35 * q[0].area]; L += [[rect(*q[:5]), q[5], 1.] for q in SITES.get('add', [])]
L.sort(key=lambda q: -q[0].area * (.6 + q[2])); P0 = [q[0] for q in L]; TR = STRtree(P0); kept = {}; gone = 0
for i, (p, h, cf) in enumerate(L):
    a0 = p.area; near = [BUF[j] for j in TB.query(p, 'intersects')] + [HARD[j] for j in TH.query(p, 'intersects')]
    if near: p = big(p.difference(unary_union(near)))
    for j in TR.query(P0[i], 'intersects'):
        if j in kept and kept[j].intersects(p): p = big(p.difference(kept[j].buffer(.04, join_style='mitre')))
    if p.is_empty or p.geom_type != 'Polygon' or p.area < max(9, .4 * a0): gone += 1; continue
    p = p.simplify(.5); kept[i] = p
log('kept', len(kept), 'gone', gone)
# ---------------------------------------------------------------- boxes (blender/realmap.py)
src = open(H0 + '/realmap.py').read(); exec(src[src.index('def boxes(p):'):src.index('def trim(q):')])
KP = list(kept.values()); KI = list(kept); KT = STRtree(KP); TRR = STRtree(LN); RH = [r['h'] for r in roads]; RC = [r['r'] for r in roads]; RS = [r['c'] in ('track', 'path', 'footway') for r in roads]
def street(x, z, reach=60):
    p = Point(x, z); b = (1e9, -1)
    for j in TRR.query(p, 'dwithin', reach): d = LN[j].distance(p) - RH[j] + (3 if RS[j] else 0); b = min(b, (d, int(j)))
    return b
def job(ks):
    out = []
    for k in ks:
        i, p = KI[k], KP[k]; h = L[i][1]; o = p.centroid; near, nj = street(o.x, o.y); H = lambda k: HN(round(o.x, 1), round(o.y, 1), k); ind = IND.contains(o); a = p.area
        if h < 1.2: h = 3 if a < 70 or H(3) < .6 else 6
        fl = int(np.searchsorted([3.7, 6.9, 10.2, 13.6, 16.8, 20, 23.2], h)) + 1; fl = min(fl, 1 if a < 14 else 2 if a < 30 else 3 if a < 45 else 9)
        if fl == 1 and a > 60 and nj >= 0 and RC[nj] >= 1 and near < 9 and H(5) < .5: fl = 2
        shed = (ind and a > 90) or (a > 420 and fl <= 2 and H(13) < .7)
        for x, z, t, w, d in boxes(p):
            best = None
            for k_ in range(4):
                a_ = math.pi / 2 - t + k_ * math.pi / 2; sn, cs = math.sin(a_), math.cos(a_); dep, wid = (w, d) if k_ % 2 == 0 else (d, w); fx, fz = x + sn * dep / 2, z + cs * dep / 2; e, j = street(fx, fz)
                if e > 1e8: e = 60
                q = Point(fx + sn * 1.6, fz + cs * 1.6); blocked = any(KP[m].contains(q) for m in KT.query(q)); sc = e + (25 if blocked else 0) + (1.5 if wid < 3 else 0)
                if best is None or sc < best[0]: best = (sc, a_, wid, dep, e, j)
            _, a_, wid, dep, e, j = best; r = RC[j] if j >= 0 else 0; kind = 3 if shed else 0 if (r >= 3 and e < 11 and H(7) < .8) or (r == 2 and e < 9 and H(7) < .62) or (r == 1 and e < 7 and H(7) < .4) or (j >= 0 and e < 5 and H(7) < .07) else 1
            out.append([x, z, math.remainder(a_, math.tau), wid, dep, fl, kind, int(H(9) * 12), H(11), i, j, min(e, 60), h])
    return out
n = len(KP); order = np.argsort([p.centroid.x for p in KP]); parts = np.array_split(order, 32)
with get_context('fork').Pool(4) as pool: B = [b for q in pool.imap(job, parts) for b in q]
log(len(B), 'boxes; floors', np.bincount([b[5] for b in B]).tolist(), 'kinds', np.bincount([b[6] for b in B]).tolist())
BP = [rect(*b[:5]) for b in B]; BT = STRtree(BP)
# ---------------------------------------------------------------- trees from the canopy height map
q = np.load(S + '/tree.npz'); A, T = q['a'], q['t']; import cv2
F = cv2.GaussianBlur(A.astype(np.float32), (0, 0), .8); pk = (F == cv2.dilate(F, np.ones((7, 7), np.uint8))) & (F > 3.2); r, c = np.nonzero(pk); m2 = pyproj.Transformer.from_crs(3857, 4326, always_xy=True); lo, la = m2.transform(T[2] + (c + .5) * T[0], T[5] + (r + .5) * T[4]); x, z = -(lo - LON) * KX, (la - LAT) * KZ; hh = F[r, c]
ok = (x > X0) & (x < X1) & (z > Z0) & (z < Z1) & ~((x > CB[0]) & (x < CB[1]) & (z > CB[2]) & (z < CB[3])); x, z, hh = x[ok], z[ok], hh[ok]; pt = shapely.points(x, z); bad = np.zeros(len(x), bool)
bad[np.unique(BT.query(pt, 'dwithin', 1.0)[0])] = True; bad[np.unique(TB.query(pt, 'intersects')[0])] = True; bad[np.unique(TH.query(pt, 'dwithin', .6)[0])] = True; x, z, hh = x[~bad], z[~bad], hh[~bad]; log(len(x), 'tree tops')
key = np.floor(x / 256).astype(int) * 1000 + np.floor(z / 256).astype(int); R = np.random.default_rng(5); keep = np.zeros(len(x), bool)
for k in np.unique(key): j = np.nonzero(key == k)[0]; w = np.minimum(hh[j], 12) ** 1.3; keep[j if len(j) <= 210 else R.choice(j, 210, False, w / w.sum())] = True
x, z, hh = x[keep], z[keep], hh[keep]; u = R.random(len(x)); sp = np.where(hh > 12, np.where(u < .4, 3, np.where(u < .75, 1, 2)), np.where(hh > 8, np.where(u < .7, 0, np.where(u < .85, 1, 2)), np.where(u < .86, 0, np.where(u < .93, 5, 2)))); TOP = np.array([9.2, 11, 10.5, 9.5, 2.2, 8.5]); sc = np.clip(hh / TOP[sp], .42, 1.45)
trees = [[round(float(a), 1), round(float(b), 1), int(s), round(float(k), 2)] for a, b, s, k in zip(x, z, sp, sc)]; log(len(trees), 'trees kept')
# ---------------------------------------------------------------- real names on real houses
import pyarrow.parquet as pq
GROUP = {'medical': ('pharmacy_and_drug_store',), 'hospital': ('hospital', 'health_care', 'specialized_health_care', 'medical_service', 'reproductive_perinatal_and_womens_care', 'outpatient_care_facility', 'specialized_medical_facility', 'physical_medicine_and_rehabilitation'), 'clinic': ('dental_clinic', 'diagnostics_imaging_or_lab_service', 'vision_or_eye_care_clinic', 'complementary_and_alternative_medicine', 'wellness_service'),
  'food': ('restaurant', 'cafe', 'casual_eatery', 'fast_food_restaurant', 'coffee_shop', 'food_and_drink', 'food_service', 'non_alcoholic_beverage_venue'), 'sweets': ('food_and_beverage_store', 'convenience_store', 'superstore', 'farmers_market'), 'cloth': ('fashion_and_apparel_store', 'personal_care_and_beauty_store', 'flowers_and_gifts_store', 'toys_and_games_store'), 'mobile': ('electronics_store', 'telecommunications_service', 'technical_service', 'printing_service', 'media_service', 'design_service'),
  'hardware': ('hardware_home_and_garden_store', 'supplier_or_distributor', 'building_or_construction_service', 'home_service', 'agricultural_service', 'b2b_service', 'manufacturer'), 'auto': ('automotive_service', 'auto_dealer', 'vehicle_dealer', 'vehicle_parts_store', 'vehicle_service', 'rental_service'), 'bank': ('bank_or_credit_union', 'financial_service', 'atm'), 'hotel': ('hotel', 'lodging', 'resort'), 'hall': ('event_or_party_service',),
  'school': ('education', 'place_of_learning', 'college_university', 'specialty_school', 'high_school', 'elementary_school', 'preschool', 'educational_service', 'campus_building', 'research_institute'), 'class': ('tutoring_service',), 'gov': ('government_office', 'courthouse', 'police_station', 'fire_station', 'civic_organization', 'public_transit_facility_or_service', 'community_center', 'library', 'electric_utility_provider'), 'temple': ('hindu_place_of_worship', 'religious_organization'), 'mosque': ('muslim_place_of_worship',), 'church': ('christian_place_of_worship',), 'fuel': ('gas_station',), 'cinema': ('movie_theater',), 'salon': ('personal_or_beauty_service', 'laundry_service'), 'gym': ('gym', 'sport_or_fitness_facility'), 'shop': ('shopping', 'specialty_store', 'sporting_goods_store', 'arts_crafts_and_hobby_store', 'books_music_and_video_store', 'shopping_mall', 'animal_and_pet_store')}
CAT = {c: g for g, v in GROUP.items() for c in v}; OSMK = {'hospital': 'hospital', 'clinic': 'clinic', 'dentist': 'clinic', 'doctors': 'clinic', 'pharmacy': 'medical', 'bank': 'bank', 'atm': 'bank', 'school': 'school', 'college': 'school', 'university': 'school', 'fuel': 'fuel', 'restaurant': 'food', 'cafe': 'food', 'fast_food': 'food', 'events_venue': 'hall', 'police': 'gov', 'townhall': 'gov', 'post_office': 'gov', 'bus_station': 'gov', 'cinema': 'cinema', 'place_of_worship': 'temple', 'marketplace': 'shop'}
PL = []; norm = lambda s: re.sub(r'[^a-z0-9\u0900-\u097f]', '', s.lower())
def add(nm, g, x, z, cf, src):
    nm = re.sub(r'\s+', ' ', re.sub(r'[|•·*_#]+', ' ', nm)).strip(' ,.-'); q = norm(nm)
    if not (2 < len(q) and len(nm) < 70) or not (X0 < x < X1 and Z0 < z < Z1): return
    for p in PL:
        if abs(p['x'] - x) < 160 and abs(p['z'] - z) < 160 and (p['q'] == q or (len(q) > 7 and len(p['q']) > 7 and (q[:9] == p['q'][:9]))): return
    PL.append(dict(n=nm, g=g, x=round(x, 1), z=round(z, 1), c=cf, q=q, s=src))
osmn = [(x, z, t) for x, z, t in N.values() if 'name' in t] + [(*np.mean(xy(nd), 0), t) for nd, t in W.values() if 'name' in t and 'highway' not in t and len(xy(nd))]
for x, z, t in osmn:
    g = OSMK.get(t.get('amenity')) or ('shop' if 'shop' in t else 'hotel' if t.get('tourism') in ('hotel', 'guest_house') else 'hospital' if t.get('healthcare') == 'hospital' else 'gov' if 'office' in t else None)
    if t.get('amenity') == 'place_of_worship': g = {'muslim': 'mosque', 'buddhist': 'vihara', 'christian': 'church', 'jain': 'temple'}.get(t.get('religion'), 'temple')
    if 'place' in t: g = 'area:' + t['place']
    add(t.get('name:en') or t['name'], g or 'spot', x, z, 1, 'o')
for q in pq.read_table(S + '/ovt_place.parquet').to_pylist():
    nm = (q['names'] or {}).get('primary'); cf = q['confidence'] or 0; g = CAT.get(q['basic_category'])
    if not nm or cf < .35 or q.get('operating_status') == 'permanently_closed' or not g: continue
    p = shapely.from_wkb(q['geometry']); low = nm.lower(); g = 'temple' if re.search(r'mandir|temple|devasthan', low) else 'vihara' if re.search(r'vihar\b|buddha', low) and g in ('temple', 'church') else 'mosque' if re.search(r'masjid|dargah', low) else 'fuel' if re.search(r'petrol|fuel', low) else g; add(nm, g, *G(p.x, p.y), round(cf, 2), 'v')
# the open lists mix up trades now and then; the name itself says it better
SAY = [('hall', r'lawn|mangal|sabhagruha|banquet|celebration'), ('auto', r'tyre|tractor|motor|automobile|bajaj|yamaha|hero |tvs|honda|nexa|suzuki|hyundai|renault|ford|vehicle|bike|scooter|battery|batteries|logistic|courier|cargo|travels|tours|ट्रॅक्टर'), ('jewel', r'jewel|sarafa|gold'), ('salon', r'saloon|salon|beauty|parlou?r|makeup|makeover|hair'), ('clinic', r'dental|clinic|nursing|patholog|diagnos|optical|homoeo|homeo|netralay|chikitsal|arogya|physio|ayurved'), ('hospital', r'hospital|orthopa?edic|trauma|multispecial'), ('medical', r'medical|medicine|chemist|pharma'), ('food', r'restaurant|dhaba|caf[eé]|briyani|biryani|chicken|kitchen|pizza|bhojan|tea '), ('sweets', r'sweet|mithai|kachori|dairy|bakery|chiwda|farsan'),
    ('shop', r'kirana|bazaa?r|general store|provi|super ?mart|trader|agencies|flower|enterprise'), ('cloth', r'saree|cloth|fashion|butik|boutique|dress|vastra|tailor|collection'), ('mobile', r'mobile|computer|electronic|studio|digital|photo|cctv|samsung|idea store'), ('hardware', r'hardware|marble|granite|tiles|electrical|furniture|paint|plywood|steel|construction|interior|shutter|industr'), ('class', r'class(es)?\b|coaching|academy|institute(?! of)|aakash'), ('gym', r'\bgym|fitness'), ('school', r'school|vidyala|college|mahavidyala|polytechnic|convent|montessori'), ('bank', r'\bbank|finance|atm\b|nagari|urban co')]
for p in PL:
    if p['g'].startswith('area') or p['g'] in ('spot', 'temple', 'mosque', 'vihara', 'church', 'fuel', 'cinema'): continue
    low = p['n'].lower(); g = next((g for g, r in SAY if re.search(r, low)), None)
    if g and g != p['g'] and not (p['g'] == 'gov' and g in ('hospital', 'school')) and not (p['g'] == 'hotel' and g == 'food' and 'hotel' in low): p['g'] = g
log(len(PL), 'places', __import__('collections').Counter(p['g'].split(':')[0] for p in PL).most_common(30))
FR = np.array([(b[0] + math.sin(b[2]) * b[4] / 2, b[1] + math.cos(b[2]) * b[4] / 2) for b in B]); cx = np.array([b[:2] for b in B]); AR = np.array([b[3] * b[4] for b in B]); slots = {}; hung = 0
WALK = {'school': (120, 90), 'hospital': (70, 60), 'gov': (90, 60), 'hall': (90, 120), 'hotel': (60, 50), 'cinema': (80, 150)}
for p in sorted(PL, key=lambda p: -p['c']):
    if p['g'].startswith('area') or p['g'] in ('spot', 'temple', 'mosque', 'vihara', 'church', 'fuel') or (CB[0] < p['x'] < CB[1] and CB[2] < p['z'] < CB[3]): continue
    reach, amin = WALK.get(p['g'], (55, 14)); d = np.hypot(FR[:, 0] - p['x'], FR[:, 1] - p['z']); c = np.nonzero(d < reach)[0]; best = None
    for j in c:
        b = B[j]; n = max(1, round(b[3] / 3.2)); used = slots.get(int(j), []); cap = max(1, (n + 1) // 2) if p['g'] not in WALK else 1
        if len(used) >= cap or b[4] < 2.5 or b[3] < 3 or (used and p['g'] in WALK): continue
        s = d[j] + (0 if b[6] in (0, 2) else 7) + (12 if AR[j] < amin else 0) + b[11] * .8 + (18 if b[6] == 3 and p['g'] not in ('auto', 'hardware', 'hall') else 0) + (10 if b[10] < 0 else 0)
        if best is None or s < best[0]: best = (s, int(j))
    if not best: continue
    j = best[1]; slots.setdefault(j, []).append([p['n'], p['g']]); hung += 1; b = B[j]; p['b'] = j
    if p['g'] in ('school', 'gov', 'hospital') and AR[j] > 60 or p['g'] == 'school': b[6] = 2
    elif b[6] in (1, 3) and p['g'] not in ('school', 'gov'): b[6] = 0
log(hung, 'names hung on houses')
J = lambda v, n=2: round(float(v), n)
json.dump(dict(ext=[X0, X1, Z0, Z1], core=CB, roads=[dict(h=r['h'], c=r['c'], r=r['r'], one=r['one'], n=r['n'], nd=r['nd'], p=[[J(a), J(b)] for a, b in r['p']], br=r['bridge']) for r in roads], areas=[[k, [[[J(a, 1), J(b, 1)] for a, b in g.exterior.coords] for g in (q.geoms if q.geom_type == 'MultiPolygon' else [q])], n] for k, q, n in areas], rails=[[k, [[J(a), J(b)] for a, b in p]] for k, p in rails], power=[[k, [[J(a, 1), J(b, 1)] for a, b in p]] for k, p in power], streams=[[k, [[J(a, 1), J(b, 1)] for a, b in p]] for k, p in streams], towers=towers, wtower=wtower, mast=mast,
  boxes=[[J(b[0], 2), J(b[1], 2), J(b[2], 4), J(b[3]), J(b[4]), b[5], b[6], b[7], J(b[8], 3), int(b[9]), int(b[10]), J(b[11], 1), J(b[12], 1)] for b in B], trees=trees, places=[{k: v for k, v in p.items() if k != 'q'} for p in PL], boards={str(k): v for k, v in slots.items()}), open(OUT + '/map.json', 'w'), separators=(',', ':'), ensure_ascii=False); log('map.json', os.path.getsize(OUT + '/map.json') // 1024, 'KB')
