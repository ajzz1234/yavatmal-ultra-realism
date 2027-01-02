# Second part of metro_sites.py (run inside it): the places that were missing in the first town. Positions and sizes from the open maps (OpenStreetMap, Open Buildings, Overture), checked by eye on satellite pictures.
def put2(k, x, z, a=0., w=0., d=0., **q): PLAN.append(dict(k=k, x=round(x, 2), z=round(z, 2), a=round(math.remainder(a, math.tau), 4), w=round(w, 2), d=round(d, 2), **q))
def oval(x, z, w, L, a=0., n=48):      # outline of a running track: w across, L long, along z before it is turned
    r, h = w / 2, (L - w) / 2; P = [(r * math.sin(t), (h if math.cos(t) > 0 else -h) + r * math.cos(t)) for t in np.linspace(0, math.tau, n, endpoint=False)]; c, s = math.cos(a), math.sin(a); return Polygon([(x + u * c + v * s, z - u * s + v * c) for u, v in P])
def early():
    # the stadium: red track of eight lanes round a striped field, curved stands to the west, the hall in the east, tennis and basketball
    x, z = -530., -1416.5; take('stadium', x, z, 0., 97.5, 176., n='नेहरू स्टेडियम'); USED[-1] = oval(x, z, 101, 180); CLEAR.append([-458., -1414., 0., 44., 190.]); USED.append(rect(-458., -1414., 0, 44, 190))
    # the oval ground of the police and Dhruv Ground: earth tracks
    put2('ground', 477.8, -390.6, 0., 105., 172., s='red', n='पोलीस परेड ग्राउंड'); USED.append(oval(477.8, -390.6, 107, 174)); put2('ground', 667.7, -1957.5, 0., 87., 161., s='earth', n='Dhruv Ground'); USED.append(oval(667.7, -1957.5, 89, 163)); CLEAR.append([667.7, -1957.5, 0., 87., 140.])
    # green sports turf
    for n, tx, tz, a, w, d in (('Polytechnic', -531., 1834., .02, 93., 44.), ('Turf', 4835.6, -1242.5, .15, 34., 30.), ('Turf', 4848., -1325.6, .15, 40., 38.)): put2('turf', tx, tz, a, w, d, n=n); USED.append(rect(tx, tz, a, w, d)); CLEAR.append([tx, tz, a, w + 3, d + 3])
    # the main bus stand: a wedge of a building, broad in the north, narrow in the south; the workshop east of it
    B4 = [(108.6, -552.), (68.6, -545.1), (63.4, -600.6), (83.7, -611.4)]; put2('busmain', 85., -575., 0., 0., 0., p=B4, n='Yavatmal Bus Stand'); USED.append(Polygon(B4).buffer(15))
    # the round college: a curved building of ninety degrees outside a circular wall
    cx, cz, r0, r1, a0, a1 = 4392.7, 29.5, 91., 111., math.radians(9), math.radians(101); put2('ringcollege', cx, cz, 0., r0, r1, a0=a0, a1=a1, n='Jawaharlal Darda Institute of Engineering and Technology'); n = 12
    for i in range(n): t = a0 + (a1 - a0) * (i + .5) / n; r = (r0 + r1) / 2; q = (cx + math.sin(t) * r, cz + math.cos(t) * r, t, r1 * (a1 - a0) / n + .6, r1 - r0 + 1.6); CLEAR.append([round(v, 3) for v in q]); USED.append(rect(*q))
    take('mart', 2652., -3806., -.04, 60., 69., m=2, n='DMart'); CLEAR.append([2650., -3754.9, -.04, 66., 30.]); USED.append(rect(2650., -3754.9, -.04, 66, 30))
    # Gandhi Nagar: N. P. School No. 10 with its compound (roofs and paths after the satellite; the street view of it nobody has given us yet)
    A = -.235; put2('school10', -608., 480., 0., 70., 90., n='N. P. School No. 10', row=1); W10 = [((-598, 520.4), (-584.5, 523.6), (-590.5, 500.5)), ((-582.5, 473.5), (-577.6, 453.4)), ((-576.6, 438.6), (-598.6, 432.4), (-620.4, 429.2), (-627.6, 437.4)), ((-632.6, 451.2), (-642.4, 468.4), (-643.6, 494), (-652, 505)), ((-604.8, 518.8), (-606.4, 518.4)), ((-611.6, 517.2), (-620.6, 515.1))]
    for q in ((-612, 447, A, 26.5, 16), (-585, 447, A, 13.5, 13.5), (-594.6, 482.6, -.18, 14.4, 28), (-590.6, 460.4, -.18, 9, 16), (-607.6, 493.4, -.18, 12.6, 10.6), (-608.4, 475.2, -.18, 12, 17), (-637, 513.4, A, 31, 8.8), (-608.8, 513.8, A, 5, 9), (-620, 491.5, A, 6.4, 6), (-628, 504.4, A, 7.4, 11), (-602.4, 503.6, A, 4, 3), (-601.4, 519.6, A, 7, 2)): CLEAR.append(list(q)); USED.append(rect(*q))
    CLEAR.append([-618., 499., A, 36., 12.]); CLEAR.append([-602.6, 512., A, 7., 26.]); CLEAR.append([-604., 458., A, 24., 7.]); USED.append(Polygon([(-584, 523), (-577, 438), (-620, 430), (-643, 468), (-644, 494), (-620, 515)])); wl = [[*a, *b] for l in W10 for a, b in zip(l, l[1:])]; put2('wallrun', -598., 470., wall=wl, s='school', n='N. P. School No. 10')
    # churches, the gurudwara, cinemas and the fire station of the open maps: beside the street next to their mark
    for k, x, z, n, S_ in (('church', 183.4, -527.5, 'Free Methodist Mother Church', ((12, 21), (10, 17), (8.5, 14))), ('church', -18.5, 757.8, 'Fellowship Church', ((11, 18), (9, 15), (8, 13))), ('gurudwara', -243.2, 656., 'गुरुद्वारा', ((16, 17), (13, 14), (11, 12))), ('cinema', -530.6, 179., 'अप्सरा', ((20, 26), (17, 20), (15, 16))), ('cinema', -628.9, 29.5, 'सरोज टॉकीज', ((20, 26), (17, 20), (15, 16))), ('cinema', 241.2, 834.7, 'संदीप टॉकीज', ((20, 26), (17, 20), (15, 16))), ('cinema', -2423.1, -2256.6, 'TimeOut Cinemas', ((24, 30), (20, 24))), ('cinema', 2836.2, -4086.5, 'E-Square', ((26, 32), (20, 24))), ('firest', -401., -362.1, 'Nagar Parishad Fire Brigade', ((17, 12), (15, 11), (13, 10)))):
        b = None
        for w, d in S_:
            for reach in (45, 90): b = b or beside(x, z, w, d, 1.6, reach, 0, houses=.55, span=60)
            if b: break
        if b: take(k, b[1], b[2], b[3], w, d, n=n, v=len(PLAN), clear=True); print('  ', k, n, (w, d), 'at', round(b[1]), round(b[2]), 'off', round(math.hypot(b[1] - x, b[2] - z)), 'm')
        else: print('  ', k, n, 'no room')
def late():
    import json as J; ZN = J.load(open(WK + '/nodes.json')) if os.path.exists(WK + '/nodes.json') else []; tree = lambda: STRtree(USED); n_ = {}
    def free(g, m=.3): return not (len(BT.query(g, 'intersects')) or len(TRL.query(g, 'intersects')) or len(TW.query(g, 'intersects')) or len(TB.query(g, 'dwithin', .25)) or len(TC.query(g, 'dwithin', .25)) or len(US.query(g, 'dwithin', m)))
    US = tree()
    # the wall of the ring college, gate to the north
    q = next(p for p in PLAN if p['k'] == 'ringcollege'); q['wall'] = []
    for i in range(96):
        t0, t1 = i / 96 * math.tau, (i + 1) / 96 * math.tau; P2 = [(q['x'] + math.sin(t) * 83.5, q['z'] + math.cos(t) * 83.5) for t in (t0, t1)]
        if min(i, 96 - i) > 1 and free(LineString(P2).buffer(.3), 0): q['wall'].append([round(v, 2) for p in P2 for v in p])
    # railway crossings: barriers lifted, the keeper's hut, boards
    for k, x, z in ZN:
        if k != 'lc' or not far(x, z, 10): continue
        b = street(x, z, 8)
        if not b: continue
        j = b[1]; th = faces(j, x, z)[2]; l = near([LineString(p) for _, p in M['rails']], x, z); s = l.project(Point(x, z)); rt = along(l, s)[2]; hut = next(([round(x + e * math.cos(th) * (RD[j][1] + 3.6) + g_ * math.sin(th) * 8.5, 2), round(z - e * math.sin(th) * (RD[j][1] + 3.6) + g_ * math.cos(th) * 8.5, 2), round(th + (-math.pi / 2 if e > 0 else math.pi / 2), 4)] for e in (1, -1) for g_ in (1, -1) if free(rect(x + e * math.cos(th) * (RD[j][1] + 3.6) + g_ * math.sin(th) * 8.5, z - e * math.sin(th) * (RD[j][1] + 3.6) + g_ * math.cos(th) * 8.5, th, 4.6, 4.6))), None); hut and USED.append(rect(hut[0], hut[1], th, 4.6, 4.6)); put2('crossing', x, z, th, RD[j][1], 0., rail=round(rt, 4), hut=hut); n_['crossing'] = n_.get('crossing', 0) + 1
    # streams: open water between earth banks, under the roads through culverts with painted parapets
    for k, p in M['streams']:
        l = LineString(p).intersection(sbox(X0 + 8, Z0 + 8, X1 - 8, Z1 - 8))
        for l in (l.geoms if hasattr(l, 'geoms') else [l]):
            if l.is_empty or l.length < 12: continue
            for j in LT.query(l, 'intersects'):
                rl, h, r, dirt, _ = RD[j]; c = rl.intersection(l)
                for c in (c.geoms if hasattr(c, 'geoms') else [c]):
                    if c.geom_type != 'Point' or incore(c.x, c.y): continue
                    X, Z, th = along(rl, rl.project(c)); put2('culvert', X, Z, th, h, 4.6); n_['culvert'] = n_.get('culvert', 0) + 1
            g = l.simplify(.8).buffer(2.3, cap_style='flat').difference(unary_union([BUF[j].buffer(.4) for j in BT.query(l.buffer(4), 'intersects')] + [RAIL[j] for j in TRL.query(l.buffer(4), 'intersects')] + [WATER[j].buffer(1.6) for j in TW.query(l.buffer(4), 'intersects')])).difference(sbox(CB[0], CB[2], CB[1], CB[3]).difference(Polygon(C['hood'])))
            for g in (g.geoms if hasattr(g, 'geoms') else [g]):
                m = max(1, round(g.area / 4.6 / 130)); gx0, gz0, gx1, gz1 = g.bounds
                for i in range(int(gx0 // 128), int(gx1 // 128) + 1):
                    for jj in range(int(gz0 // 128), int(gz1 // 128) + 1):
                        c = g.intersection(sbox(i * 128, jj * 128, i * 128 + 128, jj * 128 + 128))
                        for c in (c.geoms if hasattr(c, 'geoms') else [c]):
                            if c.geom_type != 'Polygon' or c.area < 14: continue
                            T = [[[round(v, 2) for v in q_] for q_ in t.exterior.coords[:3]] for t in shapely.constrained_delaunay_triangles(c).geoms]; put2('lake', c.centroid.x, c.centroid.y, tri=T, edge=[[round(a, 2), round(b, 2)] for a, b in c.exterior.segmentize(5.).coords], n='', stream=1); n_['stream'] = n_.get('stream', 0) + 1
    # bridges: parapets on both sides, where no other road joins
    for r, q in zip(M['roads'], RD):
        if not r.get('br') or q[0].length < 9 or q[0].length > 200 or q[3]: continue
        l = q[0]; m = max(1, round(l.length / 8)); W = []; k = RD.index(q); th = along(l, l.length / 2)[2]
        for e in (-1, 1):
            for i in range(m):
                a, b = along(l, l.length * i / m), along(l, l.length * (i + 1) / m); o = q[1] + .32; A, B2 = (a[0] + math.cos(a[2]) * o * e, a[1] - math.sin(a[2]) * o * e), (b[0] + math.cos(b[2]) * o * e, b[1] - math.sin(b[2]) * o * e); g = LineString([A, B2]).buffer(.18)
                if incore(*A) or any(LN[j].distance(g) < RD[j][1] - .1 for j in LT.query(g, 'dwithin', 8) if j != k and RD[j][1] > 0 and not (abs(math.sin(th - faces(j, *A)[2])) < .3 and LN[j].distance(Point(A)) > 1)) or len(TB.query(g, 'intersects')): continue
                W.append([round(v, 2) for v in (*A, *B2)])
        if W: c = along(l, l.length / 2); put2('parapet', c[0], c[1], c[2], q[1], l.length, wall=W); n_['bridge'] = n_.get('bridge', 0) + 1
    # walls round schools, colleges, hospitals, the jail; rails round parks
    for k, ps, nm in M['areas']:
        kind = 'jail' if k == 'amenity=prison' else 'park' if k in ('leisure=park',) and 'FOREST' not in nm else 'school' if k in ('amenity=school', 'amenity=college', 'amenity=hospital', 'leisure=stadium') else None
        if not kind: continue
        for p in ps:
            g = Polygon(p); L_ = g.exterior; m = round(L_.length / 6); W = []
            if incore(g.centroid.x, g.centroid.y) and kind != 'jail': continue
            for i in range(m):
                a, b = L_.interpolate(i / m, True), L_.interpolate((i + 1) / m, True); q = LineString([a, b]).buffer(.25)
                if free(q, .5) and (kind == 'jail' or not incore(a.x, a.y, 6)) and X0 + 9 < a.x < X1 - 9: W.append([round(v, 2) for v in (a.x, a.y, b.x, b.y)])
            H = {}
            for w in W: H.setdefault((int(w[0] // 128), int(w[1] // 128)), []).append(w)
            for w in H.values(): put2('wallrun', w[0][0], w[0][1], wall=w, s=kind, n=nm); n_['wall ' + kind] = n_.get('wall ' + kind, 0) + len(w)
    # the jail: gate house and watch towers on free corners
    PR = Polygon(next(ps for k, ps, _ in M['areas'] if k == 'amenity=prison')[0]); b = beside(-361., -560., 12., 6., 1.2, 90, houses=.0, span=60)
    if b: take('jailgate', b[1], b[2], b[3], 12, 6, clear=False, n='जिल्हा कारागृह, यवतमाळ')
    # playgrounds in parks and open plots of the colonies: slide, swings, seesaw, benches
    US = tree(); m = 0
    for k, ps, nm in M['areas']:
        if k not in ('leisure=park', 'landuse=recreation_ground', 'leisure=playground') or 'Dhruv' in nm: continue
        g = Polygon(ps[0]); c = g.centroid
        if incore(c.x, c.y) or g.area > 40000: continue
        for w, d in ((26, 18), (20, 14), (14, 10)):
            q = next(((x, z, a) for a in (0, .5, 1., 1.6, 2.2) for x in np.arange(g.bounds[0], g.bounds[2], 6) for z in np.arange(g.bounds[1], g.bounds[3], 6) if g.contains(rect(x, z, a, w, d)) and free(rect(x, z, a, w, d))), None)
            if q: take('play', *q, w, d, clear=True, n=nm); m += 1; break
    for x, z, nm in ((1359, -2313, 'Savarkar Playground'), (254, 1228, 'Shri Krupa Garden')):
        b = ground(x, z, 9, 60)
        if b: take('play', b[1], b[2], 0, 14, 10, clear=True, n=nm); m += 1
    n_['play'] = m
    # stacks of sleepers beside the new line
    for x, z, w, d in ((3972, -2979, 44, 22), (3915, -3012, 40, 22), (3871, -3048, 26, 24), (3843, -3069, 24, 22), (3807, -3084, 44, 24)):
        g = rect(x, z, .47, w, d)
        if hit(g) is not None: take('sleepers', x, z, .47, w, d)
    # cotton: heaps in the yard of the spinning mill
    b = ground(5005., -455., 13, 120, .2)
    if b: take('cotton', b[1], b[2], .3, 24, 20, n='कापूस')
    # Navratri: Yavatmal is known for its Durga pandals; one in every part of the town, the names of its own quarters and squares
    for x, z, nm in ((-90, -760, 'दत्त चौक'), (1165, -1500, 'आर्णी नाका'), (1787, -1300, 'दारव्हा रोड'), (-850, -260, 'दुर्गा माता चौक'), (2600, -1420, 'वाघापूर'), (560, -2020, 'उमरसरा'), (-1280, -1000, 'कळंब चौक'), (1500, -560, 'माधव नगर'), (4640, -420, 'लोहारा'), (-700, 1500, 'गोदणी रोड'), (3300, -2600, 'आर्णी रोड'), (2050, -2450, 'पांढरकवडा रोड')):
        b = beside(x, z, 13, 12, 1.6, 170, 0, houses=0., span=90) or beside(x, z, 10, 9, 1.4, 260, 0, houses=0., span=120)
        if b: w, d = (13, 12) if hit(rect(b[1], b[2], b[3], 13, 12)) == 0 else (10, 9); take('pandal', b[1], b[2], b[3], w, d, n='श्री नवदुर्गा उत्सव मंडळ', at=nm, v=n_.get('pandal', 0)); n_['pandal'] = n_.get('pandal', 0) + 1
    # snack, tea and paan stalls with their boards at the squares, the ones the story made known among them
    for i, (x, z) in enumerate(((-110, -700), (1130, -1380), (1200, -1520), (640, -960), (3660, -3320), (960, -760), (-1190, -640), (1810, -1270), (2380, -1230), (4600, -1000), (4290, 90), (1090, 170), (-600, -2210), (2880, -2900), (1420, -600), (-700, 1880))):
        b = beside(x, z, 4.2, 3.0, .9, 90, 0, houses=0., span=60)
        if b: take('snack', b[1], b[2], b[3], 4.2, 3.0, v=i); n_['snack'] = n_.get('snack', 0) + 1
    # in the centre: red pitched roofs on the wings of the Collector's office, panels on the long offices, the round hall with its blue roof
    fl = lambda i: .9 + 3.2 * C['buildings'][i][5]; near_ = lambda x, z: min(range(len(C['buildings'])), key=lambda i: math.hypot(C['buildings'][i][0] - x, C['buildings'][i][1] - z)); b_ = lambda x, z: (lambda q: [q[0], q[1], round(q[2] + (math.pi / 2 if q[4] > q[3] else 0), 4), max(q[3], q[4]), min(q[3], q[4]), round(.9 + 3.2 * q[5], 2)])(C['buildings'][near_(x, z)])
    put2('caps', 228., 40., at=[b_(*p) for p in ((225.7, 68.75), (227.6, 53.8), (232.95, 39.25), (232, 23.7), (235.65, 9.2))], sun=[(lambda q: [q[0], q[1], q[2] + (0 if math.cos(q[2]) > 0 else math.pi), q[3] - 4, q[4] - 3, q[5]])(b_(*p)) for p in ((275, 96), (154, 160))]); put2('dhall', 165.5, 34.5, 0., 16.2, 9.5, wing=14.5, n='नियोजन भवन'); print('second part:', n_)
