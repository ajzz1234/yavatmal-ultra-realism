# The large places of the town in their real shape (run inside metro_marks.py): stadium, main bus stand, round college, grounds, turf, store, and what lies along roads and rails:
# crossings, bridges, culverts, walls; playgrounds, sleepers, cotton, stalls, the gates of the pandals. Outlines from the open maps, checked by eye on satellite pictures; fronts drawn freely.
TRK, DZ, G1_, G2_, LIME = mat('#ab4a32', 3, .95), mat('#96402c', 3, .95), mat('#3f7a30', 3, .95), mat('#356a29', 3, .95), mat('#f1f0ea', 16, .8); CONC, CREAM_, REDP, BLUP = mat('#c4beb1', 5, .88), mat('#efe4cc'), mat('#a92b22', 16, .5), mat('#2a6a9c', 16, .45); WSHEET, BSHEET, RSHEET = mat('#e9ebea', 12, .5, .2), mat('#6fa6cc', 12, .45, .3), mat('#c25a4c', 12, .55, .2); YEL, BLK = mat('#e9b21a', 16, .6), mat('#191a1b', 16, .7)
def part(a, x, z, fn):      # one piece with its own axes; every piece is its own body in the town
    begin(); s = Site(a, (x, z)); fn(s); close(s); finish(x, z)
def flat(s, x0, x1, z0, z1, y, m): s.quad([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], (0, 1, 0), m)
def band(s, r0, r1, h, y, m, n=18, det=0, k=0, cz=0.):      # a closed ring: two straights and two half circles (axis along z)
    DET[0] = det; L = max(1, round(2 * h / 24)); up = (0, 1, 0)
    for e in (-1, 1):
        for i in range(L): z0, z1 = -h + 2 * h * i / L, -h + 2 * h * (i + 1) / L; s.quad([(e * r0, y, z0 + cz), (e * r1, y, z0 + cz), (e * r1, y, z1 + cz), (e * r0, y, z1 + cz)], up, m)
        for i in range(n): a, b = pi * i / n - pi / 2, pi * (i + 1) / n - pi / 2; P = lambda t, r: (sin(t) * r, y, e * (h + cos(t) * r) + cz); s.quad([P(a, r0), P(b, r0), P(b, r1), P(a, r1)], up, m)
    DET[0] = 0
def box_line(s, x0, x1, z0, z1, y, w=.12, m=LIME): [flat(s, *q, y, m) for q in ((x0, x1, z0 - w / 2, z0 + w / 2), (x0, x1, z1 - w / 2, z1 + w / 2), (x0 - w / 2, x0 + w / 2, z0, z1), (x1 - w / 2, x1 + w / 2, z0, z1))]
def round_line(s, cx, cz, r, y, a0=0, a1=tau, n=28, w=.12, m=LIME):
    for i in range(n): a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; P = lambda t, q: (cx + sin(t) * q, y, cz + cos(t) * q); s.quad([P(a, r - w / 2), P(b, r - w / 2), P(b, r + w / 2), P(a, r + w / 2)], (0, 1, 0), m)
def goal(s, x, z, sg, w=7.32, h=2.44):
    for e in (-1, 1): s.post(x + e * w / 2, z, 0, h, .06, WHITE, True, 8); s.tube((x + e * w / 2, h, z), (x + e * w / 2, .03, z + sg * 1.8), .03, WHITE, 5)
    s.tube((x - w / 2, h, z), (x + w / 2, h, z), .06, WHITE, 8); s.tube((x - w / 2, .05, z + sg * 1.8), (x + w / 2, .05, z + sg * 1.8), .03, WHITE, 5); DET[0] = 1; net = mat('#dfe3e4', 16, .9)
    for k in range(25): u = x - w / 2 + w * k / 24; [s.quad([(u - .008, h, z), (u + .008, h, z), (u + .008, .03, z + sg * 1.8), (u - .008, .03, z + sg * 1.8)], (0, .6, q), net) for q in (.8, -.8)]
    for k in range(1, 9): t = k / 9; [s.quad([(x - w / 2, h * (1 - t) - .008, z + sg * 1.8 * t), (x + w / 2, h * (1 - t) - .008, z + sg * 1.8 * t), (x + w / 2, h * (1 - t) + .008, z + sg * 1.8 * t), (x - w / 2, h * (1 - t) + .008, z + sg * 1.8 * t)], (0, .6, q), net) for q in (.8, -.8)]
    DET[0] = 0
def floodmast(s, h=22):      # a floodlight on a lattice mast, its lamps towards the front
    P = lambda k, y: ((.8 - .5 * y / h) * (1, -1, -1, 1)[k], y, (.8 - .5 * y / h) * (1, 1, -1, -1)[k]); n = 9; s.block(-1.1, 1.1, 0, .4, -1.1, 1.1, CONC)
    for j in range(n):
        y0, y1 = .4 + (h - .4) * j / n, .4 + (h - .4) * (j + 1) / n
        for k in range(4): s.tube(P(k, y0), P(k, y1), .06, STEEL, 5); s.tube(P(k, y0), P((k + 1) % 4, y1), .03, STEEL, 4); s.tube(P(k, y1), P((k + 1) % 4, y1), .03, STEEL, 4)
    s.box(-2.2, 2.2, h, h + 2.6, .1, .3, mat('#6d7274', 16, .5, .4), ''); [s.box(-2.0 + .8 * i, -1.4 + .8 * i, h + .15 + .8 * j, h + .75 + .8 * j, .3, .5, LAMP, '') for i in range(5) for j in range(3)]; s.hard(-.7, .7, -.7, .7, h)
def stand(s, L, n=7, roof=True, m=CONC):      # steps to sit on, front at z = 0, rising to the back; white roofs on steel frames
    for k in range(n): s.block(-L / 2, L / 2, 0, .42 * (k + 1), -.86 * (k + 1), -.86 * k, m); s.on('F', -.86 * k, -L / 2, L / 2, .42 * (k + 1) - .07, .42 * (k + 1), 0, .015, (BLUP, KERB)[k % 2])
    zb = -.86 * n; top = .42 * n; s.box(-L / 2, L / 2, 0, top + .9, zb - .18, zb, m); s.hard(-L / 2, L / 2, zb - .18, zb, top + .9)
    if roof:
        for x in (-L / 2 + .3, L / 2 - .3): s.post(x, zb - .3, 0, top + 2.6, .09, STEEL); s.tube((x, top + 2.6, zb - .3), (x, top + 3.5, .6), .08, STEEL, 6); s.tube((x, top + .9, zb - .3), (x, top + 3.0, zb + 3.0), .05, STEEL, 5)
        a, b = -L / 2 + .15, L / 2 - .15; f = lambda x, t: (x, top + 2.72 + .9 * t + .35 * (1 - (2 * (x - a) / (b - a) - 1) ** 2), zb - .7 + t * (1.4 - zb)); X = [a + (b - a) * i / 4 for i in range(5)]
        for u, v in zip(X, X[1:]):
            for sg in (1, -1): s.quad([f(u, 0), f(v, 0), f(v, 1), f(u, 1)], (0, sg, -.1 * sg), WSHEET)
def stadium(q):
    X0_, Z0_ = q['x'], q['z']; h, r0, r1 = 41.8, 37.9, 47.7
    def field(s):
        flat(s, -r0, r0, -h, h, .026, DZ)
        for e in (-1, 1):
            for i in range(14): a, b = -pi / 2 + pi * i / 14, -pi / 2 + pi * (i + 1) / 14; s.quad([(0, .026, e * h), (sin(a) * r0, .026, e * (h + cos(a) * r0)), (sin(b) * r0, .026, e * (h + cos(b) * r0))], (0, 1, 0), DZ)
        band(s, r0, r1, h, .03, TRK, 22); flat(s, r0, r1, h, h + 34, .024, TRK); [band(s, r0 + 1.22 * i - .035, r0 + 1.22 * i + .035, h, .042, LIME, 22, 1) for i in range(9)]
        for k in range(21): z = -52.5 + 5 * k; flat(s, -36, 36, z, z + 5, .034, (G1_, G2_)[k % 2])
        y = .046; box_line(s, -34, 34, -50, 50, y); flat(s, -34, 34, -.06, .06, y, LIME); round_line(s, 0, 0, 9.15, y); [(box_line(s, -20.1, 20.1, e * 50 if e < 0 else 33.5, -33.5 if e < 0 else 50, y), box_line(s, -9.2, 9.2, -50 if e < 0 else 44.5, -44.5 if e < 0 else 50, y), round_line(s, 0, e * 39, 9.15, y, (pi if e > 0 else 0) - .93, (pi if e > 0 else 0) + .93, 10), goal(s, 0, e * 50, e)) for e in (-1, 1)]
        for i in range(8): x = r0 + 1.22 * i + .61; flat(s, x - .55, x + .55, h + 30.0, h + 30.1, .044, LIME)
        flat(s, r0, r1, -h + .5, -h + .62, .044, LIME); s.pave(-62, 62, -94, 94, 190)
    part(0, X0_, Z0_, field); W = lambda x, z: (X0_ + x, Z0_ + z)
    def seats(P):      # stands along a bent line, front towards the field
        for (ax, az), (bx, bz) in zip(P, P[1:]):
            L = math.hypot(bx - ax, bz - az); n = max(1, round(L / 8.6)); nx, nz = (bz - az) / L, -(bx - ax) / L
            if nx > 0: nx, nz = -nx, -nz
            for i in range(n): t = (i + .5) / n; part(math.atan2(nx, nz), *W(ax + (bx - ax) * t, az + (bz - az) * t), lambda s: stand(s, L / n - .12))
    seats([(53, 82), (65, 58.5), (71.5, 32)]); seats([(71.5, -44), (61, -67), (45.5, -86)])
    def pavilion(s):
        s.wall('F', 0, -21, 21, 0, [(3.4, ['gov_arcade', 'office', 'gov_arcade'])], '#efe4cc'); [s.wall(sd, c, a, b, 0, [(3.4, ['gov_win']), (3.4, ['gov_win'])], '#efe4cc') for sd, c, a, b in (('L', -21, -12, 0), ('R', 21, 0, 12), ('B', -12, -21, 21))]; s.hard(-21, 21, -12, 0, 3.4)
        for k in range(8): s.block(-21, 21, 3.4 if k else 3.2, 3.4 + .42 * k + .05, -1.2 - .9 * (k + 1), -1.2 - .9 * k if k else 0, CONC); s.on('F', -1.2 - .9 * k if k else 0, -21, 21, 3.4 + .42 * k - .05, 3.4 + .42 * k + .05, 0, .015, (REDP, KERB)[k % 2])
        s.rail(-21, -.12, 21, -.12, 1.05, '#e8e4da', 3.45); s.hard(-21, 21, -.18, -.06, 4.5, 3.4); s.box(-21, 21, 3.4, 6.8, -12, -9.4, CREAM_); s.hard(-21, 21, -12, -9.3, 6.8, 3.4)
        for i in range(8):
            x = -20.6 + 41.2 * i / 7; s.post(x, -9.6, 6.8, 9.2, .12, STEEL, False); s.tube((x, 9.2, -11.6), (x, 10.6, 1.6), .1, STEEL, 6); s.tube((x, 7.4, -9.6), (x, 10.0, -3.6), .06, STEEL, 5)
        for i in range(21): a, b = -21 + 2 * i, -19 + 2 * i; m = (REDP, WHITE)[i % 2]; [s.quad([(a, 9.24 + o, -11.8), (b, 9.24 + o, -11.8), (b, 10.68 + o, 1.8), (a, 10.68 + o, 1.8)], (0, sg, -.1 * sg), m) for sg, o in ((1, .04), (-1, 0))]
        s.sign('F', 1.84, 0, 9.55, 9.5, 'नेहरू स्टेडियम|gov|Nehru Stadium, Yavatmal', .06); s.flag(-22.4, 1.5, 0, 9, TRI, 1.7, 1.1)
    part(-pi / 2, *W(73.5, 3), pavilion)
    def dais(s): s.block(-6, 6, 0, .9, -5, 5, CONC); [s.post(x, z, .9, 5.2, .1, STEEL, True) for x in (-5.4, 5.4) for z in (-4.4, 4.4)]; [s.quad([(-6.4, 5.1, e * 5.2), (6.4, 5.1, e * 5.2), (4, 6.6, 0), (-4, 6.6, 0)], (0, .95, e * .3), WHITE) for e in (-1, 1)]; [s.quad([(e * 6.4, 5.1, -5.2), (e * 6.4, 5.1, 5.2), (e * 4, 6.6, 0)], (e * .5, .85, 0), WHITE) for e in (-1, 1)]; s.quad([(-6.4, 5.08, -5.2), (6.4, 5.08, -5.2), (6.4, 5.08, 5.2), (-6.4, 5.08, 5.2)], (0, -1, 0), WHITE); s.on('F', 5, -3, 3, 0, .3, 0, 1.2, CONC); s.on('F', 5, -3, 3, .3, .6, 0, .6, CONC)
    part(-pi / 2, *W(57.5, 8), dais); [part(math.atan2(-x, -z), *W(x, z), lambda s: floodmast(s, 24)) for x, z in ((-52, 66), (53.5, 57), (-52, -66), (54, -56))]
    def ball(s): flat(s, -8, 8, -14.5, 14.5, .03, mat('#2f7d5a', 3, .9)); flat(s, -2.45, 2.45, -14, -8.2, .036, mat('#a9452f', 3, .9)); flat(s, -2.45, 2.45, 8.2, 14, .036, mat('#a9452f', 3, .9)); box_line(s, -7.5, 7.5, -14, 14, .044, .06); round_line(s, 0, 0, 1.8, .044, w=.06); flat(s, -7.5, 7.5, -.03, .03, .044, LIME); [(s.post(0, e * 14.6, 0, 3.6, .09, BLUP), s.tube((0, 3.5, e * 14.6), (0, 3.5, e * 13.3), .06, BLUP, 6), s.box(-.9, .9, 2.9, 3.95, e * 13.2 - .03, e * 13.2 + .03, WHITE, ''), s.tube((-.23, 3.05, e * 12.95), (.23, 3.05, e * 12.95), .02, REDP, 5), s.tube((-.23, 3.05, e * 12.75), (.23, 3.05, e * 12.75), .02, REDP, 5)) for e in (-1, 1)]
    part(0, -446.5, -1492, ball)
    def fence(s):
        for i in range(48):
            a, b = i / 48 * tau, (i + 1) / 48 * tau; f = lambda t: (sin(t) * (r1 + 1.6), (h if cos(t) > 0 else -h) + cos(t) * (r1 + 1.6)); (ax, az), (bx, bz) = f(a), f(b)
            if ax > 30 and (abs(az) < 24 or az > 34): continue
            run_(W(ax, az), W(bx, bz), 1.1, .05, None, '#e6e3da')
    part(0, X0_, Z0_, fence)
def run_(p, q, h, t, m, rail=None, cap=None, y=0.):      # a piece of wall (or rail) between two points of the town
    dx, dz = q[0] - p[0], q[1] - p[1]; L = math.hypot(dx, dz)
    if L < .05: return
    u, n = (dx / L, dz / L), (dz / L * t / 2, -dx / L * t / 2); mx, mz = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2; EXTRA.append([round(mx, 3), round(mz, 3), round(math.atan2(dx, dz), 4), t / 2, L / 2 + .02, y + h, *([y] if y else [])])
    if rail: RAILS.append([[round(p[0], 2), y, round(p[1], 2)], [round(q[0], 2), y, round(q[1], 2)], h, hx(rail)]); return
    for sg in (1, -1): raw([(p[0] + sg * n[0], y, p[1] + sg * n[1]), (q[0] + sg * n[0], y, q[1] + sg * n[1]), (q[0] + sg * n[0], y + h, q[1] + sg * n[1]), (p[0] + sg * n[0], y + h, p[1] + sg * n[1])], (sg * dz / L, 0, -sg * dx / L), m)
    c = 1.35 if cap else 1; H = h + (.1 if cap else 0); raw([(p[0] + n[0] * c, y + H, p[1] + n[1] * c), (q[0] + n[0] * c, y + H, q[1] + n[1] * c), (q[0] - n[0] * c, y + H, q[1] - n[1] * c), (p[0] - n[0] * c, y + H, p[1] - n[1] * c)], (0, 1, 0), cap or m)
    if cap: [raw([(p[0] + sg * n[0] * c, y + h, p[1] + sg * n[1] * c), (q[0] + sg * n[0] * c, y + h, q[1] + sg * n[1] * c), (q[0] + sg * n[0] * c, y + H, q[1] + sg * n[1] * c), (p[0] + sg * n[0] * c, y + H, p[1] + sg * n[1] * c)], (sg * dz / L, 0, -sg * dx / L), cap) for sg in (1, -1)]
    for e, (x, z) in ((-1, p), (1, q)): raw([(x - n[0] * c, y, z - n[1] * c), (x + n[0] * c, y, z + n[1] * c), (x + n[0] * c, y + H, z + n[1] * c), (x - n[0] * c, y + H, z - n[1] * c)], (e * dx / L, 0, e * dz / L), cap or m)
def ground_(q):
    red = q['s'] == 'red'; W, L = q['w'], q['d']; r1 = W / 2; r0 = r1 - 9.2; h = L / 2 - r1; soil = mat('#c98a68' if red else '#e6d0ad', 10, .95)
    def main(s):
        band(s, r0, r1, h, .024, soil, 18); [band(s, r - .06, r + .06, h, .036, LIME, 24, 1) for r in ([r0, r0 + 3, r0 + 6, r1 - .2] if red else [r0, r1 - .2])]; flat(s, -1.6, 1.6, -11, 11, .03, mat('#d8bd8d', 5, .95)); [flat(s, -1.4, 1.4, e * 8.8 - .05, e * 8.8 + .05, .04, LIME) for e in (-1, 1)]
        for e in (-1, 1): [s.tube((x, 0, e * 10), (x, .72, e * 10), .02, 'wood', 6) for x in (-.11, 0, .11)]; goal(s, 0, e * (h + 12), e)
        for e in (-1, 1): s.post(e * 4.6 + 22, h + 6, 0, 2.5, .05, STEEL)
        DET[0] = 1; [s.quad([(17.4, y, h + 6 + o), (26.6, y, h + 6 + o), (26.6, y + .02, h + 6 + o), (17.4, y + .02, h + 6 + o)], (0, 0, o * 50), LIME) for y in np.linspace(1.5, 2.42, 9) for o in (-.02, .02)]; DET[0] = 0
    part(q['a'], q['x'], q['z'], main); at = lambda x, z: world(q['a'], x, z, (q['x'], q['z']))
    if red:
        for i in range(5): part(q['a'] + pi / 2, *at(-r1 - 2.2, -17 + 8.6 * i), lambda s: stand(s, 8.5, 5, 0 < i < 4))
        def salute(s): s.block(-3.2, 3.2, 0, .8, -2.4, 2.4, 'pave'); [s.post(x, z, .8, 3.9, .07, STEEL) for x in (-2.8, 2.8) for z in (-2, 2)]; s.box(-3.4, 3.4, 3.9, 4.05, -2.7, 2.7, REDP, ''); s.on('F', 2.4, -1.2, 1.2, 0, .4, 0, .5, CONC); s.sign('F', 2.7, 0, 4.05, 5.6, q['n'] + '|gov|Police Parade Ground, Yavatmal', .05); s.flag(5.2, 0, 0, 11, TRI, 1.8, 1.2)
        part(q['a'] + pi / 2, *at(-r1 - 3.2, 36), salute)
    else: part(q['a'], *at(r1 - 6, h + r1 - 5), lambda s: (s.post(-1.6, 0, 0, 2.5, .05, STEEL), s.post(1.6, 0, 0, 2.5, .05, STEEL), s.box(-1.9, 1.9, 1.75, 2.5, -.04, .04, mat('#12633a', 16, .4), '', .015), s.sign('F', .04, 0, 1.8, 3.6, 'ध्रुव मैदान|place|Dhruv Ground', .012, back=False)))
def turf(q):
    W, D = q['w'], q['d']; H = 7.0
    def main(s):
        n = max(4, round(W / 6)); [flat(s, -W / 2 + W * i / n, -W / 2 + W * (i + 1) / n, -D / 2, D / 2, .03, (G1_, G2_)[i % 2]) for i in range(n)]; a, b = W / 2 - 2.5, D / 2 - 2.5; box_line(s, -a, a, -b, b, .042, .1); flat(s, -.05, .05, -b, b, .042, LIME); round_line(s, 0, 0, min(6, b * .4), .042, w=.1); [round_line(s, e * a, 0, min(8, b * .5), .042, -pi / 2 - e * pi / 2, pi / 2 - e * pi / 2, 14, .1) for e in (-1, 1)]
        wire_, P = mat('#2f5d46', 16, .7), [(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)]
        for i, (p, q_) in enumerate(zip(P, P[1:] + P[:1])):
            L = math.hypot(q_[0] - p[0], q_[1] - p[1]); m = round(L / 6); f = lambda t: (p[0] + (q_[0] - p[0]) * t, p[1] + (q_[1] - p[1]) * t)
            for k in range(m): s.post(*f(k / m), 0, H, .06, wire_)
            [s.tube((p[0], y, p[1]), (q_[0], y, q_[1]), .025, wire_, 4) for y in (.1, 2.4, H)]; lx = abs(q_[0] - p[0]) > 1; DET[0] = 1; g = mat('#4d8468', 16, .9)
            for k in range(round(L / .55)): t = k * .55 / L; x, z = f(t); [s.quad([(x - (.007 if lx else 0), .1, z - (0 if lx else .007)), (x + (.007 if lx else 0), .1, z + (0 if lx else .007)), (x + (.007 if lx else 0), H, z + (0 if lx else .007)), (x - (.007 if lx else 0), H, z - (0 if lx else .007))], (0, 0, e) if lx else (e, 0, 0), g) for e in (1, -1)]
            for k in range(1, 13): y = H * k / 13; [s.quad([(p[0], y, p[1]), (q_[0], y, q_[1]), (q_[0], y + .014, q_[1]), (p[0], y + .014, p[1])], (0, 0, e) if lx else (e, 0, 0), g) for e in (1, -1)]
            DET[0] = 0; gap = 1.4 if i == 2 else 0
            if lx: [s.hard(a_, b_, p[1] - .05, p[1] + .05, H) for a_, b_ in ((-W / 2, -gap), (gap, W / 2))]
            else: s.hard(p[0] - .05, p[0] + .05, -D / 2, D / 2, H)
        for e in (-1, 1): [s.post(e * (a + .2), z, 0, 2, .05, WHITE) for z in (-1.8, 1.8)]; s.tube((e * (a + .2), 2, -1.8), (e * (a + .2), 2, 1.8), .05, WHITE, 6)
        s.sign('F', D / 2 + .1, W * .28, 2.6, min(5.5, W * .3), ('शासकीय तंत्रनिकेतन मैदान|school|Polytechnic Sports Ground' if q['n'] == 'Polytechnic' else 'टर्फ · फुटबॉल, क्रिकेट|gym|Turf · Football, Cricket'), .06)
    part(q['a'], q['x'], q['z'], main); at = lambda x, z: world(q['a'], x, z, (q['x'], q['z'])); [part(math.atan2(-x, -z) + q['a'], *at(x, z), lambda s: floodmast(s, 11)) for x, z in ((-W / 2 - 1.4, -D / 2 - 1.4), (W / 2 + 1.4, D / 2 + 1.4), (-W / 2 - 1.4, D / 2 + 1.4), (W / 2 + 1.4, -D / 2 - 1.4))]
TO_ = ['नागपूर', 'अमरावती', 'दारव्हा', 'आर्णी', 'पांढरकवडा', 'वर्धा', 'घाटंजी', 'पुसद', 'दिग्रस', 'उमरखेड', 'चंद्रपूर', 'अकोला', 'नांदेड', 'बाभुळगाव']
def busmain(q):
    P = [tuple(p) for p in q['p']]; nw, ne, se, sw = P; mix_ = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); FL = mat('#b9b3a6', 5, .9); ins = lambda d0, d1, e, y, m, up=1: None
    def slab(y0, y1, k0, k1, off, m, top=None, under=None):      # the wedge between two lines across it (k = 0 north … 1 south), widened by off
        cx = [mix_(nw, sw, k0), mix_(ne, se, k0), mix_(ne, se, k1), mix_(nw, sw, k1)]; c = (sum(p[0] for p in P) / 4, sum(p[1] for p in P) / 4); E = []
        for i, p in enumerate(cx): d = (p[0] - c[0], p[1] - c[1]); l = math.hypot(*d); E.append((p[0] + d[0] / l * off, p[1] + d[1] / l * off))
        N = 5
        for i in range(N):
            a, b, c1, d1 = mix_(E[0], E[3], i / N), mix_(E[1], E[2], i / N), mix_(E[1], E[2], (i + 1) / N), mix_(E[0], E[3], (i + 1) / N)
            if top: raw([(a[0], y1, a[1]), (b[0], y1, b[1]), (c1[0], y1, c1[1]), (d1[0], y1, d1[1])], (0, 1, 0), top)
            if under: raw([(a[0], y0, a[1]), (b[0], y0, b[1]), (c1[0], y0, c1[1]), (d1[0], y0, d1[1])], (0, -1, 0), under)
            zs = [p[1] for p in (a, b, c1, d1)]; w = math.hypot(a[0] - b[0], a[1] - b[1]); mx, mz = (a[0] + b[0] + c1[0] + d1[0]) / 4, (a[1] + b[1] + c1[1] + d1[1]) / 4; w = (w + math.hypot(c1[0] - d1[0], c1[1] - d1[1])) / 2; th = math.atan2(a[1] - b[1], -(a[0] - b[0])) if 0 else math.atan2(-(a[1] - b[1]), a[0] - b[0]); dd = abs((mix_(a, b, .5)[0] - mix_(d1, c1, .5)[0]) * math.sin(th) + (mix_(a, b, .5)[1] - mix_(d1, c1, .5)[1]) * math.cos(th)); EXTRA.append([round(mx, 3), round(mz, 3), round(th, 4), w / 2, dd / 2 + .1, y1, *([y0] if y0 > .5 else [])])
        for a, b in zip(E, E[1:] + E[:1]):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); n = n if n[0] * ((a[0] + b[0]) / 2 - c[0]) + n[1] * ((a[1] + b[1]) / 2 - c[1]) > 0 else (-n[0], -n[1])
            for i in range(3): u, v = mix_(a, b, i / 3), mix_(a, b, (i + 1) / 3); raw([(u[0], y0, u[1]), (v[0], y0, v[1]), (v[0], y1, v[1]), (u[0], y1, u[1])], (n[0], 0, n[1]), m)
        return E
    kt = .235; part(0, 85, -578, lambda s: (slab(0, .32, 0, 1, .6, KERB, 'pave'), slab(4.7, 5.05, 0, 1, 1.0, mat('#d8d3c7', 5), 'roof', CREAM_), slab(11.4, 11.75, 0, kt, .5, mat('#d8d3c7', 5), 'roof', CREAM_)))
    C0 = (sum(p[0] for p in P) / 4, sum(p[1] for p in P) / 4)
    def edge(a, b, fn, k0=0., k1=1.):
        a, b = mix_(a, b, k0), mix_(a, b, k1); L = math.hypot(b[0] - a[0], b[1] - a[1]); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); m = mix_(a, b, .5); n = n if n[0] * (m[0] - C0[0]) + n[1] * (m[1] - C0[1]) > 0 else (-n[0], -n[1]); part(math.atan2(n[0], n[1]), *m, lambda s: fn(s, L))
    def platform(s, L, side):
        n = max(3, round(L / 5.0)); w = L / n; s.on('F', 0, -L / 2, L / 2, 4.55, 5.6, .55, .95, REDP, skip=''); s.on('F', 0, -L / 2, L / 2, 5.6, 5.72, .5, 1.0, CREAM_, skip='')
        for i in range(n + 1): x = -L / 2 + w * i; x = min(L / 2 - .5, max(-L / 2 + .5, x)); s.box(x - .22, x + .22, .32, 4.7, -.75, -.31, CREAM_); s.box(x - .27, x + .27, .32, 1.5, -.8, -.26, REDP); s.hard(x - .27, x + .27, -.8, -.26, 4.7)
        for i in range(n):
            x = -L / 2 + w * (i + .5); s.sign('F', .95, x, 4.62, min(4.1, w * .8), f'{TO_[(i + side * 5) % 14]}|rail|फलाट क्र. {"१२३४५६७८९"[(i + side * 5) % 9]}', .04, back=False)
            if i % 2 == side % 2: s.box(x - 1.4, x + 1.4, .74, .8, -3.3, -2.85, STEEL, ''); s.box(x - 1.4, x + 1.4, .9, 1.28, -3.35, -3.3, STEEL, ''); [s.box(x + e - .04, x + e + .04, .32, .76, -3.3, -2.9, STEEL) for e in (-1.1, 1.1)]; s.hard(x - 1.4, x + 1.4, -3.35, -2.85, .8)
        x0, x1 = -L / 2 + 6.5, L / 2 - 6.5; s.wall('F', -6.0, x0, x1, .32, [(4.4, ['office', 'kirana', 'chai', 'gov_win', 'sweets', 'office', 'mobile', 'shut_half'])], '#f0e6d2', 3, side * 3); s.hard(x0, x1, -7.2, -6.0, 5)
    edge(nw, sw, lambda s, L: platform(s, L, 0)); edge(ne, se, lambda s, L: platform(s, L, 1)); edge(se, sw, lambda s, L: (s.on('F', 0, -L / 2, L / 2, 4.55, 5.6, .55, .95, REDP, skip=''), [(s.box(x - .22, x + .22, .32, 4.7, -.75, -.31, CREAM_), s.hard(x - .22, x + .22, -.75, -.31, 4.7)) for x in np.linspace(-L / 2 + .5, L / 2 - .5, 5)], s.wall('F', -6.0, -L / 2 + 7.5, L / 2 - 7.5, .32, [(4.4, ['office', 'gov_win'])], '#f0e6d2')))
    def front(s, L):      # the tall part towards the main road
        s.wall('F', -.9, -L / 2 + .5, L / 2 - .5, .32, [(4.4, lambda i, n: ('gov_arcade' if abs(i - (n - 1) / 2) < 2.6 else ['kirana', 'office', 'chai', 'office', 'medical', 'sweets'][i % 6]))], '#f0e6d2'); s.hard(-L / 2 + .5, -8.2, -1.4, -.9, 5); s.hard(8.2, L / 2 - .5, -1.4, -.9, 5); s.wall('F', 0, -L / 2, L / 2, 5.05, [(3.2, ['win_big', 'gov_win', 'gov_win', 'office']), (3.15, ['gov_win', 'win_big'])], '#f0e6d2'); s.hard(-L / 2, L / 2, -.4, 0, 11.75, 5.05)
        for i in range(9): x = -L / 2 + .3 + (L - .6) * i / 8; s.on('F', 0, x - .25, x + .25, 5.05, 12.5, 0, .5, REDP if i % 2 == 0 else CREAM_)
        s.on('F', 0, -L / 2, L / 2, 11.75, 12.7, -.2, 0, CREAM_, skip=''); s.box(-7.5, 7.5, 11.75, 14.6, -.6, -.1, REDP); s.hard(-7.5, 7.5, -.6, -.1, 14.6, 11.75); s.sign('F', -.1, 0, 12.3, 13.4, 'यवतमाळ बसस्थानक|gov|Yavatmal Bus Stand', .06); s.box(-9, 9, 4.3, 4.6, -.6, 6.4, CREAM_, ''); s.on('F', 6.4, -9, 9, 4.1, 4.9, 0, .1, REDP, skip=''); s.hard(-9, 9, 0, 6.4, 4.9, 4.1); [(s.box(x - .25, x + .25, 0, 4.3, 5.7, 6.2, CREAM_), s.hard(x - .25, x + .25, 5.7, 6.2, 4.3)) for x in (-8.4, -3, 3, 8.4)]; s.sign('F', 6.5, 0, 4.12, 6.8, 'प्रवेशद्वार|gov|आगार : यवतमाळ', .05, back=False); s.flag(L / 2 - 3, 4, 0, 9, TRI, 1.6, 1.05)
        for x in (-14, -11, 12): s.tank(x, 11.75, -6)
    edge(nw, ne, front); edge(nw, sw, lambda s, L: (s.wall('F', 0, -L / 2, L / 2, 5.05, [(3.2, ['gov_win']), (3.15, ['gov_win', 'win_big'])], '#f0e6d2'), s.hard(-L / 2, L / 2, -.4, 0, 11.75, 5.05), s.on('F', 0, -L / 2, L / 2, 11.75, 12.6, -.2, 0, CREAM_, skip='')), 0, kt); edge(ne, se, lambda s, L: (s.wall('F', 0, -L / 2, L / 2, 5.05, [(3.2, ['gov_win']), (3.15, ['gov_win', 'win_big'])], '#f0e6d2'), s.hard(-L / 2, L / 2, -.4, 0, 11.75, 5.05), s.on('F', 0, -L / 2, L / 2, 11.75, 12.6, -.2, 0, CREAM_, skip='')), 0, kt)
    a, b = mix_(nw, sw, kt), mix_(ne, se, kt); L = math.hypot(a[0] - b[0], a[1] - b[1]); th = math.atan2(-(a[1] - b[1]), a[0] - b[0]) + pi; part(th, *mix_(a, b, .5), lambda s: (s.wall('F', 0, -L / 2, L / 2, 5.05, [(3.2, ['gov_win', 'win_wood']), (3.15, ['gov_win'])], '#f0e6d2'), s.hard(-L / 2, L / 2, -.4, 0, 11.75, 5.05), s.on('F', 0, -L / 2, L / 2, 11.75, 12.6, -.2, 0, CREAM_, skip='')))
    def vents(s):      # the rows of small lights in the long roof
        for i in range(9):
            for j in range(5):
                k = .32 + .62 * i / 8; p, r = mix_(nw, sw, k), mix_(ne, se, k); x, z = mix_(p, r, .12 + .76 * j / 4); x -= 85; z += 578; s.box(x - .45, x + .45, 5.05, 5.5, z - .45, z + .45, mat('#4a4c4b', 16, .4, .2, 45), ''); s.hard(x - .45, x + .45, z - .45, z + .45, 5.5, 5.05)
    part(0, 85, -578, vents)
    def buses(s, L, side): [stbus(s, x, 1.0 + 5.1 + .25 * (i % 3), -1, TO_[(i * 3 + side) % 14]) for i, x in enumerate(np.arange(-L / 2 + 5, L / 2 - 3, 4.6)) if ((x < L / 2 - 27) if side == 0 else (i % 4 in (0, 1))) and (i * 7 + side) % 5 != 3]
    d = ((sw[0] - nw[0]), (sw[1] - nw[1])); edge(nw, sw, lambda s, L: buses(s, L, 0) if (world(s.a, 1, 0)[0] * d[0] + world(s.a, 1, 0)[1] * d[1]) > 0 else buses_(s, L)); edge(ne, se, lambda s, L: buses(s, L, 1))
    def shed_(s):
        for x in (-5.2, 5.2):
            for z in np.linspace(-11.6, 11.6, 6): s.box(x - .12, x + .12, 0, 4.2, z - .12, z + .12, STEEL); s.hard(x - .12, x + .12, z - .12, z + .12, 4.2)
        tan_ = mat('#c39a66', 12, .7, .1); [s.quad([(e * 5.9, 4.1, -12.4), (e * 5.9, 4.1, 12.4), (0, 5.5, 12.4), (0, 5.5, -12.4)], (e * .23, sg * .97, 0), tan_) for e in (-1, 1) for sg in (1, -1)]; [s.tube((-5.6, 4.15, z), (5.6, 4.15, z), .05, STEEL, 5) for z in np.linspace(-11.6, 11.6, 6)]; s.hard(-5.9, 5.9, -12.4, 12.4, 5.0, 4.1); s.sign('F', 12.5, 0, 4.3, 4.6, 'दुचाकी वाहनतळ|gov|Parking', .05, back=False)
    w_ = (nw[0] - sw[0], nw[1] - sw[1]); l = math.hypot(*w_); w_ = (w_[0] / l, w_[1] / l); n = (w_[1], -w_[0]); n = n if n[0] * (nw[0] - C0[0]) + n[1] * (nw[1] - C0[1]) > 0 else (-n[0], -n[1]); part(math.atan2(*n), sw[0] + w_[0] * 17.5 + n[0] * 17.5, sw[1] + w_[1] * 17.5 + n[1] * 17.5, shed_); SHED[:] = [(sw[0] + w_[0] * 17.5 + n[0] * 17.5, sw[1] + w_[1] * 17.5 + n[1] * 17.5, math.atan2(*n))]; part(0, 96, -575, lambda s: s.pave(-42, 30, -32, 36, 235))
SHED = []
def buses_(s, L): [stbus(s, x, 1.0 + 5.1 + .25 * (i % 3), -1, TO_[(i * 3) % 14]) for i, x in enumerate(np.arange(-L / 2 + 27, L / 2 - 3, 4.6)) if (i * 7) % 5 != 3]
def ringcollege(q):
    cx, cz, r0, r1, a0, a1 = q['x'], q['z'], q['w'], q['d'], q['a0'], q['a1']; n = 12; F = 4; H = .5 + 3.35 * F; da = (a1 - a0) / n; COL_, TR = '#efe7d8', mat('#8a3b2c')
    for i in range(n):
        def piece(s, i=i):
            c1, c0 = r1 * cos(da / 2), r0 * cos(da / 2); w1, w0 = r1 * sin(da / 2), r0 * sin(da / 2); s.o = (cx, cz); mid = i in (5, 6); s.wall('F', c1, -w1, w1, .5, [(3.35, ['gov_win', 'win_big', 'office'] if not mid else ['glassfront'])] + [(3.35, ['gov_win', 'win_big', 'gov_win'])] * (F - 1), COL_, 3, i)
            gi = c0 + 2.6; s.wall('B', gi, -w0 * 1.02, w0 * 1.02, .5, [(3.35, ['door_home', 'win_big', 'gov_win'])] * F, COL_, 3, i); up = (0, 1, 0)
            for f in range(F + 1):      # galleries towards the garden, their rails and posts
                y = .5 + 3.35 * f; s.quad([(-w0, y, c0), (w0, y, c0), (w0 * 1.03, y, gi), (-w0 * 1.03, y, gi)], up, 'pave' if f < F else 'roof'); s.quad([(-w0, y - .16, c0), (w0, y - .16, c0), (w0 * 1.03, y - .16, gi), (-w0 * 1.03, y - .16, gi)], (0, -1, 0), CREAM_); s.on('B', c0, -w0, w0, y - .3, y + .02, -.02, .06, TR, skip='')
                if f < F: s.on('B', c0 + .1, -w0, w0, y, y + .95, -.1, 0, CREAM_, skip=''); s.on('B', c0 + .1, -w0, w0, y + .95, y + 1.03, -.13, .03, TR, skip=''); s.hard(-w0, w0, c0, c0 + .2, y + 1.03, y if f else 0)
            for t in (-w0 + .2, 0): s.box(t - .19, t + .19, 0, H, c0 - .05, c0 + .33, CREAM_); s.hard(t - .19, t + .19, c0 - .05, c0 + .33, H)
            for t in (-w1 + .15, 0): s.on('F', c1, t - .22, t + .22, 0, H + .9, 0, .34, TR if t else CREAM_)
            s.quad([(-w0 * 1.03, H, gi), (w0 * 1.03, H, gi), (w1, H, c1), (-w1, H, c1)], up, 'roof'); s.on('F', c1, -w1, w1, H, H + .95, -.2, 0, CREAM_, skip=''); s.on('B', c0, -w0, w0, H, H + .95, -.2, 0, CREAM_, skip=''); s.on('F', c1, -w1, w1, 0, .5, 0, .06, GRAN); s.hard(-w1, w1, gi, c1, H); [s.hard(-w0, w0, c0, gi, .5 + 3.35 * f, .5 + 3.35 * f - .2) for f in range(1, F + 1)]
            if i in (0, n - 1): e = -1 if i == 0 else 1; s.wall('L' if e < 0 else 'R', e * w0 * 1.06, *((gi, c1) if e < 0 else (-c1, -gi)), .5, [(3.35, ['blank', 'win_big'])] * F, COL_)
            if mid and i == 5: [s.block(w1 - 7, w1 + 7, 0, .5 - .16 * k, c1 + 5 + .4 * k, c1 + 5.4 + .4 * k, 'pave') for k in range(3)]; s.block(w1 - 7, w1 + 7, 0, .5, c1, c1 + 5, 'pave'); [s.post(w1 + u, c1 + 4.4, .5, 4.6, .3, CREAM_) for u in (-6, -2, 2, 6)]; s.box(w1 - 7, w1 + 7, 4.6, 5.3, c1, c1 + 5.2, TR, ''); s.hard(w1 - 7, w1 + 7, c1, c1 + 5.2, 5.3, 4.6); s.sign('F', c1 + 5.2, w1, 4.62, 8.5, 'जवाहरलाल दर्डा अभियांत्रिकी महाविद्यालय|school|JDIET, Yavatmal', .06, back=False)
            if i % 3 == 1: s.tank(-1, H, c1 - 3); s.tank(.6, H, c1 - 3)
            if i % 3 == 2: [solar_(s, -w0 + .8 + 3.0 * k, H, c1 - 7.5) for k in range(3)]
        a = a0 + da * (i + .5); begin(); s = Site(a, (cx, cz)); piece(s); close(s); finish(cx + sin(a) * (r0 + r1) / 2, cz + cos(a) * (r0 + r1) / 2)
    for i in range(0, len(q['wall']), 6):
        w = q['wall'][i:i + 6]; begin(); [run_(v[:2], v[2:], 1.7, .22, mat('#e9e0cc'), None, TR) for v in w]; finish(*w[0][:2])
    def heart(s):      # the round lawn of the campus: paths, a fountain, the flag
        band(s, 14, 17, 0, .03, 'pave', 20); [flat(s, *v, .028, 'pave') for v in ((-1.5, 1.5, 17, 30), (-1.5, 1.5, -30, -17), (17, 30, -1.5, 1.5), (-30, -17, -1.5, 1.5))] if q.get('free') else None; s.lathe(0, 0, [(4.2, 0), (4.2, .55), (3.9, .55), (3.9, .3)], CREAM_, 24, smooth=False); s.lathe(0, 0, [(.5, .1), (.35, 1.2), (1.4, 1.5), (1.3, 1.6), (.2, 1.55), (.15, 2.3), (.7, 2.5), (.6, 2.58), (0, 2.6)], CREAM_, 18); s.quad([(sin(k / 20 * tau) * 3.9, .42, cos(k / 20 * tau) * 3.9) for k in range(20)], (0, 1, 0), WATERM); s.hard(-3.9, 3.9, -3.9, 3.9, .55); s.hard(-.6, .6, -.6, .6, 2.5)
    if q.get('heart'): part(0, *q['heart'], heart)
def solar_(s, x, y, z, w=2.6, d=1.7):
    P = [(x, y + .35, z + d), (x + w, y + .35, z + d), (x + w, y + 1.0, z), (x, y + 1.0, z)]; s.quad(P, (0, .93, .36), mat('#131c33', 16, .16, .5)); s.quad([(p[0], p[1] - .05, p[2]) for p in P], (0, -.93, -.36), STEEL); [s.box(x + e - .03, x + e + .03, y, y + .9, z + .1, z + .16, STEEL) for e in (.2, w - .2)]; [s.quad([(x + w * k / 3 - .015, y + .36, z + d), (x + w * k / 3 + .015, y + .36, z + d), (x + w * k / 3 + .015, y + 1.01, z), (x + w * k / 3 - .015, y + 1.01, z)], (0, .93, .36), STEEL) for k in range(4)]
def mart(q):
    W, D = q['w'], q['d']; H = 11.5; sheet, grn, org = mat('#dfe3df', 12, .5, .2), mat('#2c7a4b', 16, .45), mat('#e07b22', 16, .45); a = q['a']; at = lambda x, z: world(a, x, z, (q['x'], q['z']))
    def hall(s):
        z1, z0, x0, x1 = D / 2, -D / 2, -W / 2, W / 2
        for sd, c, t0, t1 in (('F', z1, x0, x1), ('B', z0, -x1, -x0), ('L', x0, z0, z1), ('R', x1, -z1, -z0)):
            s.on(sd, c, t0, t1, 0, .9, -.3, .04, GRAN, skip=''); s.on(sd, c, t0, t1, .9, 8.2, -.3, 0, sheet, skip=''); s.on(sd, c, t0, t1, 8.2, 10.0, -.3, .12, grn, skip=''); s.on(sd, c, t0, t1, 10.0, 10.35, -.3, .16, org, skip=''); s.on(sd, c, t0, t1, 10.35, H + .5, -.3, .04, sheet, skip=''); m = round((t1 - t0) / 7.5); [s.on(sd, c, t0 + (t1 - t0) * k / m - .2, t0 + (t1 - t0) * k / m + .2, 0, 8.2, 0, .18, mat('#c8ccc8', 16, .5)) for k in range(1, m)]
        s.hard(x0, x1, z0, z1, H); flat(s, x0, x1, z0, z1, H, mat('#b9bfbe', 12, .55, .3))
        for i in range(6): z = z0 + D * (i + .5) / 6; s.box(x0 + 2, x1 - 2, H, H + .5, z - 1.0, z + 1.0, mat('#e6eef0', 16, .3, .1, 40), ''); s.hard(x0 + 2, x1 - 2, z - 1, z + 1, H + .5, H)
        for i in range(4): x = x0 + 6 + 15 * i; s.box(x, x + 3.2, H, H + 1.9, z0 + 4, z0 + 6.4, mat('#c9cdcd', 16, .5, .3), ''); s.hard(x, x + 3.2, z0 + 4, z0 + 6.4, H + 1.9, H)
        s.wall('F', z1 + .2, -15, 15, .2, [(3.6, ['glassfront']), (3.2, ['glassfront'])], '#e9e2d0'); s.box(-16.5, 16.5, 7.0, 7.7, z1, z1 + 5.4, grn, ''); s.hard(-16.5, 16.5, z1, z1 + 5.4, 7.7, 7.0); [(s.box(x - .3, x + .3, .2, 7, z1 + 4.6, z1 + 5.2, WHITE), s.hard(x - .3, x + .3, z1 + 4.6, z1 + 5.2, 7)) for x in (-15.5, -5.2, 5.2, 15.5)]; s.block(-17, 17, 0, .2, z1, z1 + 6, 'pave'); s.sign('F', z1 + .12, 0, 8.32, 9.4, 'DMart|shop|डी मार्ट, यवतमाळ', .06); s.sign('F', z1 + 5.4, 0, 6.98, 4.2, 'प्रवेश|gov|Entrance', .05, back=False)
        for k in range(6): x = -26 + 1.9 * k; [s.tube((x + o, .25, z1 + 2 + .35 * j), (x + o, 1.0, z1 + 2 + .35 * j), .012, STEEL, 4) for o in (0, .5) for j in range(5)]; s.box(x, x + .5, .45, .98, z1 + 1.9, z1 + 3.6, mat('#a9b0b2', 16, .4, .6), ''); s.hard(x, x + .5, z1 + 1.9, z1 + 3.6, 1)
    part(a, q['x'], q['z'], hall)
    def yard(s):
        s.pave(-W / 2 - 3, W / 2 + 3, D / 2, D / 2 + 31, 235)
        for r in range(2):
            z = D / 2 + 12 + 13 * r
            for k in range(19): x = -W / 2 + 3 + 3 * k; flat(s, x - .06, x + .06, z - 2.5, z + 2.5, .035, LIME)
            flat(s, -W / 2 + 3, -W / 2 + 57, z - 2.56, z - 2.44, .035, LIME)
        for e in (-1, 1): s.post(e * 18, D / 2 + 18.5, 0, 8, .1, STEEL); s.box(e * 18 - 1, e * 18 + 1, 7.9, 8.05, D / 2 + 18.2, D / 2 + 18.8, LAMP, '')
    part(a, *at(0, 0), yard)
    for p, r in (((-W / 2 - 3, D / 2 + 31), (-8, D / 2 + 31)), ((8, D / 2 + 31), (W / 2 + 3, D / 2 + 31)), ((-W / 2 - 3, D / 2), (-W / 2 - 3, D / 2 + 31)), ((W / 2 + 3, D / 2), (W / 2 + 3, D / 2 + 31))): begin(); run_(at(*p), at(*r), 1.6, .22, mat('#e4dccb'), None, grn); finish(*at(*p))
def dhall(q):      # the round assembly hall beside the Collector's office, blue roof, white block behind it
    R = q['w']; cut = q['d']; t0 = math.acos(0) + math.acos(min(1, 0)) if 0 else 0; b = math.asin(cut / R) if 0 else math.acos(cut / R); H, HR = 7.6, 11.2; a0, a1 = pi / 2 + b, pi / 2 + tau - b; n = 22
    def main(s):
        P = lambda t, r, y: (sin(t) * r, y, cos(t) * r)
        for k in range(n):
            t, u = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n; mt = (t + u) / 2; e = R * math.sin((u - t) / 2); N0, N1 = (sin(t), 0, cos(t)), (sin(u), 0, cos(u)); s.quad([P(t, R, 0), P(u, R, 0), P(u, R, 1.0), P(t, R, 1.0)], [N0, N1, N1, N0], GRAN); s.quad([P(t, R, 1), P(u, R, 1), P(u, R, H), P(t, R, H)], [N0, N1, N1, N0], CREAM_); C = R + .9; s.quad([P(t, C, H - .02), P(u, C, H - .02), P(u, C, H + .5), P(t, C, H + .5)], [N0, N1, N1, N0], BLUP); s.quad([P(t, R, H - .02), P(u, R, H - .02), P(u, C, H - .02), P(t, C, H - .02)], (0, -1, 0), CREAM_)
            if k % 2 == 0: w0, w1 = t + (u - t) * .12, u - (u - t) * .12; s.quad([P(w0, R + .03, 2.0), P(w1, R + .03, 2.0), P(w1, R + .03, 5.6), P(w0, R + .03, 5.6)], [N0, N1, N1, N0], mat('#16242c', 16, .1, .1, 210)); [s.quad([P(w0, R + .05, y), P(w1, R + .05, y), P(w1, R + .05, y + .07), P(w0, R + .05, y + .07)], [N0, N1, N1, N0], WHITE) for y in (2.0, 3.2, 4.4, 5.55)]
            else: s.quad([P(t + .01, R + .04, 0), P(t + .05, R + .04, 0), P(t + .05, R + .04, H), P(t + .01, R + .04, H)], N0, REDP)
            m = 3
            for j in range(m):
                q0, q1 = j / m, (j + 1) / m; F = lambda t_, q_: (cut * 0 + sin(t_) * C * (1 - q_), H + .5 + (HR - H - .5) * math.sin(q_ * pi / 2) ** .9, cos(t_) * C * (1 - q_)); sl = .28; s.quad([F(t, q0), F(u, q0), F(u, q1), F(t, q1)] if j < m - 1 else [F(t, q0), F(u, q0), F(u, q1)], [(sin(v) * sl, .95, cos(v) * sl) for v in ((t, u, u, t) if j < m - 1 else (t, u, u))], BSHEET)
            X, Z = world(s.a, sin(mt) * (R - .3), cos(mt) * (R - .3), s.o); EXTRA.append([round(X, 3), round(Z, 3), round(math.remainder(mt + s.a, tau), 4), round(e + .05, 3), .35, H + .5])
        hz = R * sin(b); C = (R + .9); s.quad([(cut, H + .5, -hz - .6), (cut, H + .5, hz + .6), (cut, HR - .3, 0)], (1, 0, 0), CREAM_); s.hard(-R * .7, cut, -R * .7, R * .7, H + 1.4, H - .2); s.sign('L', -R, 0, 5.75, 6.0, 'नियोजन भवन|gov|Planning Hall, Yavatmal', .3)
        # the white block behind it
        w, x0 = q['wing'], cut; z0, z1 = -17, 17; h = 7.4
        for sd, c, t0_, t1_ in (('F', z1, x0, x0 + w), ('B', z0, -x0 - w, -x0), ('R', x0 + w, -z1, -z0), ('L', x0, z0, z1)): s.wall(sd, c, t0_, t1_, .3, [(3.55, ['gov_win', 'office', 'gov_win']), (3.55, ['gov_win', 'win_big'])], '#eef0f0')
        s.box(x0, x0 + w, 0, .3, z0, z1, GRAN); s.hard(x0, x0 + w, z0, z1, h); s.roof(x0, x0 + w, z0, z1, h, WHITE, .9); s.block(x0 + 2, x0 + 7, h, h + 2.6, -6, -1, WHITE); s.tank(x0 + 4, h + 2.6, -3.5); s.tank(x0 + 9, h, 8)
    part(q['a'], q['x'], q['z'], main)
def caps(q):      # pitched red roofs over the wings of the old office
    for x, z, a, w, d, h in q['at']:
        def one(s):
            e = .7; hr = min(2.6, d * .22); y = h + 1.02
            for sg in (-1, 1): s.quad([(-w / 2 - e, y, sg * (d / 2 + e)), (w / 2 + e, y, sg * (d / 2 + e)), (w / 2 + e, y + hr, 0), (-w / 2 - e, y + hr, 0)], (0, .9, sg * .44), RSHEET); s.quad([(-w / 2 - e, y - .06, sg * (d / 2 + e)), (w / 2 + e, y - .06, sg * (d / 2 + e)), (w / 2 + e, y + hr - .06, 0), (-w / 2 - e, y + hr - .06, 0)], (0, -.9, -sg * .44), 'tin')
            for sg in (-1, 1): s.quad([(sg * (w / 2 + .02), y - .1, -d / 2), (sg * (w / 2 + .02), y - .1, d / 2), (sg * (w / 2 + .02), y + hr - .08, 0)], (sg, 0, 0), CREAM_); s.box(-w / 2 - e, w / 2 + e, y - .22, y, sg * (d / 2 + e) - .04, sg * (d / 2 + e) + .04, WHITE, '')
            s.box(-w / 2 - e, w / 2 + e, y + hr - .06, y + hr + .07, -.16, .16, RSHEET, ''); s.hard(-w / 2 - e, w / 2 + e, -d / 4, d / 4, y + hr * .7, h)
        part(a, x, z, one)
    for x, z, a, w, d, h in q.get('sun', []):
        def rows(s):
            for i in range(int((d - 2) // 3.4)): [solar_(s, -w / 2 + 1.2 + 2.75 * k, h, -d / 2 + 1.4 + 3.4 * i) for k in range(int((w - 2) // 2.75))]
        part(a, x, z, rows)
def crossing(q):
    w = q['w']
    def main(s):
        for sg in (-1, 1):
            x, z = -sg * (w + .75), sg * 6.5; s.block(x - .3, x + .3, 0, 1.25, z - .3, z + .3, WHITE, 'D', .03); s.box(x - .34, x + .34, 1.25, 1.33, z - .34, z + .34, REDP, ''); L = 2 * w + .8; A = 1.36; n = 9
            for k in range(n): f = lambda t: (x + sg * cos(A) * L * t, 1.05 + sin(A) * L * t, z + .36); s.tube(f(k / n), f((k + 1) / n), .055, (REDP, WHITE)[k % 2], 6)
            s.box(x - sg * .5 - .25, x - sg * .5 + .25, .55, .95, z + .25, z + .47, BLK, '', .02); px, pz = x - sg * .9, z + sg * 5; s.post(px, pz, 0, 3.0, .045, STEEL); f = 'F' if sg > 0 else 'B'; c = pz + sg * .06
            for t in (-1, 1): s.quad([(px - .55 + .05, 2.55 - t * .3 - .07, c), (px - .55 - .05, 2.55 - t * .3 + .07, c), (px + .55 - .05, 2.55 + t * .3 + .07, c), (px + .55 + .05, 2.55 + t * .3 - .07, c)], (0, 0, sg), WHITE); s.quad([(px - .55 + .05, 2.55 - t * .3 - .07, c), (px - .55 - .05, 2.55 - t * .3 + .07, c), (px + .55 - .05, 2.55 + t * .3 + .07, c), (px + .55 + .05, 2.55 + t * .3 - .07, c)], (0, 0, -sg), WHITE)
            s.sign(f, sg * (pz + sg * .05) if f == 'B' and 0 else pz + sg * .05, px if f == 'F' else -px, 1.45, 1.5, 'रेल्वे फाटक|rail|थांबा, पहा, जा', .02, back=False)
        [s.box(e * (w + .75) - .09, e * (w + .75) + .09, 0, .9, z - .09, z + .09, (WHITE, REDP)[i % 2]) for e in (-1, 1) for i, z in enumerate((-4.6, -3.2, 3.2, 4.6))]
    part(q['a'], q['x'], q['z'], main)
    if q.get('hut'):
        def hut(s): s.wall('F', 1.3, -1.6, 1.6, .2, [(2.6, ['door_home'])], '#e8c33a'); [s.wall(sd, c, a, b, .2, [(2.6, ['win_wood'])], '#e8c33a') for sd, c, a, b in (('L', -1.6, -1.3, 1.3), ('R', 1.6, -1.3, 1.3), ('B', -1.3, -1.6, 1.6))]; s.block(-1.8, 1.8, 0, .2, -1.5, 1.9, CONC); s.hard(-1.6, 1.6, -1.3, 1.3, 2.9); [s.quad([(-2, 2.8, e * 1.8), (2, 2.8, e * 1.8), (2, 3.7, 0), (-2, 3.7, 0)], (0, .85, e * .5), RSHEET) for e in (-1, 1)]; [s.quad([(e * 1.62, 2.8, -1.3), (e * 1.62, 2.8, 1.3), (e * 1.62, 3.6, 0)], (e, 0, 0), mat('#e8c33a')) for e in (-1, 1)]
        part(q['hut'][2], *q['hut'][:2], hut)
def culvert(q):
    def main(s):
        for e in (-1, 1):
            x = e * (q['w'] + .4); L = q['d'] / 2 + 1.4; s.box(x - .16, x + .16, 0, .8, -L, L, CONC); s.hard(x - .16, x + .16, -L, L, .9); s.box(x - .22, x + .22, .8, .9, -L - .05, L + .05, CREAM_, ''); n = 6
            for sg, X in ((1, x + .165), (-1, x - .165)): [s.quad([(X, .1, -L + 2 * L * k / n), (X, .1, -L + 2 * L * (k + 1) / n), (X, .8, -L + 2 * L * (k + 1) / n), (X, .8, -L + 2 * L * k / n)], (sg, 0, 0), (YEL, BLK)[k % 2]) for k in range(n)]
    part(q['a'], q['x'], q['z'], main)
def parapet(q):
    begin()
    for i, w in enumerate(q['wall']): run_(w[:2], w[2:], .95, .28, CONC, None, (YEL, BLK)[i % 2]); L = math.hypot(w[2] - w[0], w[3] - w[1]); s = Site(math.atan2(w[2] - w[0], w[3] - w[1]), (w[0], w[1])); s.box(-.2, .2, 0, 1.35, -.2, .2, WHITE, '', .02); s.tube((0, 1.28, 0), (0, 1.28, L), .035, STEEL, 6); close(s)
    finish(q['x'], q['z'])
def wallrun(q):
    st = {'jail': (4.6, .4, mat('#c9bca4', 7, .9), mat('#ece7da')), 'park': (.5, .2, mat('#d8cdb8'), None), 'school': (1.75, .2, mat(('#e6dcc4', '#dfe2dc', '#ead9b6', '#e2d3cf')[int(abs(q['x'] + q['z'])) % 4]), mat(('#8c3a2a', '#27577f', '#7a5a34', '#2f6b4a')[int(abs(q['x'] + q['z'])) % 4]))}[q['s']]; begin(); s = Site(0, (0, 0))
    for w in q['wall']:
        run_(w[:2], w[2:], st[0], st[1], st[2], None, st[3]); L = math.hypot(w[2] - w[0], w[3] - w[1]); u = ((w[2] - w[0]) / max(L, .01), (w[3] - w[1]) / max(L, .01)); a = math.atan2(*u)
        if q['s'] == 'park': run_(w[:2], w[2:], 1.15, .05, None, '#2f5d46', None, .5)
        t = Site(a, (w[0], w[1])); k = .3 if q['s'] == 'jail' else .17; t.box(-k, k, 0, st[0] + (.5 if q['s'] == 'jail' else .24), -k, k, st[2] if q['s'] != 'park' else CREAM_, ''); close(t)
        if q['s'] == 'jail':
            DET[0] = 1
            for y in (.3, .6, .9): wire((w[0], st[0] + y, w[1]), (w[2], st[0] + y, w[3]), .012)
            DET[0] = 0
    finish(q['x'], q['z'])
def play(q):
    W, D = q['w'], q['d']; RB = [mat(c, 16, .45) for c in ('#d43a2a', '#2a78c4', '#f0b21c', '#2f9a4e')]
    def main(s):
        s.pave(-W / 2, W / 2, -D / 2, D / 2, 60); flat(s, -W / 2 + .3, W / 2 - .3, -D / 2 + .3, D / 2 - .3, .022, mat('#e3c79a', 10, .95)); n = round(W / 1.2); [s.box(-W / 2 + W * k / n, -W / 2 + W * (k + .92) / n, 0, .22, e * D / 2 - .1, e * D / 2 + .1, RB[k % 4]) for k in range(n) for e in (-1, 1)]; n = round(D / 1.2); [s.box(e * W / 2 - .1, e * W / 2 + .1, 0, .22, -D / 2 + D * k / n, -D / 2 + D * (k + .92) / n, RB[k % 4]) for k in range(n) for e in (-1, 1)]
        x = -W * .28      # the slide
        [s.tube((x + a, 0, b), (x + a, 3.1, b), .04, RB[0], 6) for a in (-.45, .45) for b in (-.5, .5)]; s.box(x - .5, x + .5, 1.95, 2.02, -.55, .55, RB[1], ''); s.hard(x - .5, x + .5, -.55, .55, 2.02); [s.tube((x - .4, .25 + .28 * k, -.95 + .07 * k), (x + .4, .25 + .28 * k, -.95 + .07 * k), .025, STEEL, 5) for k in range(7)]; [s.tube((x + e, 0, -1.05), (x + e, 2.7, -.45), .03, RB[0], 5) for e in (-.42, .42)]; N = 8; f = lambda t: (2.0 * (1 - t) ** 1.25 + .3, .55 + 3.1 * t)
        for k in range(N): (y0, z0), (y1, z1) = f(k / N), f((k + 1) / N); [s.quad([(x - .32, y0, z0), (x + .32, y0, z0), (x + .32, y1, z1), (x - .32, y1, z1)], (0, .85 * sg, .5 * sg), RB[2]) for sg in (1, -1)]; [s.quad([(x + e * .34, y0, z0), (x + e * .34, y1, z1), (x + e * .34, y1 + .2, z1), (x + e * .34, y0 + .2, z0)], (sg, 0, 0), RB[2]) for e in (-1, 1) for sg in (1, -1)]
        s.hard(x - .34, x + .34, .55, 2.0, 1.1); x = W * .16      # swings
        for e in (-2.2, 2.2): [s.tube((x + e, 0, d), (x + e, 2.6, 0), .045, RB[1], 6) for d in (-1.0, 1.0)]; s.hard(x + e - .06, x + e + .06, -.9, .9, 1.2)
        s.tube((x - 2.2, 2.6, 0), (x + 2.2, 2.6, 0), .05, RB[1], 6); [(s.box(x + u - .25, x + u + .25, .5, .54, -.1, .1, 'wood', ''), [s.tube((x + u + e, .52, 0), (x + u + e, 2.58, 0), .01, STEEL, 4) for e in (-.22, .22)]) for u in (-1.2, 0, 1.2)]
        z = -D * .3; x = W * .22; s.tube((x - 1.7, .75, z), (x + 1.7, .4, z), .05, RB[3], 6); s.box(x - .1, x + .1, 0, .58, z - .15, z + .15, RB[0]); s.hard(x - 1.7, x + 1.7, z - .1, z + .1, .7)      # seesaw, round table to spin, benches
        x, z = -W * .05, D * .28; s.lathe(x, z, [(0, .1), (.1, .1), (.1, .35), (1.15, .35), (1.15, .42), (0, .43)], RB[1], 14, smooth=False); [s.tube((x + sin(a) * 1.05, .42, z + cos(a) * 1.05), (x + sin(a) * 1.05, 1.0, z + cos(a) * 1.05), .02, STEEL, 5) for a in [k / 6 * tau for k in range(6)]]; s.hard(x - .9, x + .9, z - .9, z + .9, .43)
        for x in (-W * .4, W * .4): s.box(x - .8, x + .8, .4, .47, D / 2 - 1.2, D / 2 - .8, 'wood', ''); s.box(x - .8, x + .8, .55, .9, D / 2 - .82, D / 2 - .77, 'wood', ''); [s.box(x + e - .05, x + e + .05, 0, .42, D / 2 - 1.2, D / 2 - .8, CONC) for e in (-.6, .6)]; s.hard(x - .8, x + .8, D / 2 - 1.2, D / 2 - .77, .47)
    part(q['a'], q['x'], q['z'], main)
def sleepers(q):      # stacks of concrete sleepers for the new line
    W, D = q['w'], q['d']; c, d_ = mat('#a9aaa2', 5, .9), mat('#4a4a46', 5, .95); R_ = random.Random(int(q['x']))
    def main(s):
        for i in range(int(W // 4.4)):
            for j in range(int(D // 3.6)):
                x, z = -W / 2 + 2.2 + 4.4 * i + R_.uniform(-.2, .2), -D / 2 + 1.8 + 3.6 * j + R_.uniform(-.15, .15); n = R_.randint(3, 6)
                if R_.random() < .07: continue
                for k in range(n): y = .1 + .3 * k; s.box(x - 1.3, x + 1.3, y, y + .22, z - 1.1, z + 1.1, c, '' if k == n - 1 else 'T'); s.box(x - 1.1, x + 1.1, y - .1, y, z - .9, z + .9, d_, 'TD')
                s.hard(x - 1.3, x + 1.3, z - 1.1, z + 1.1, .02 + .3 * n)
    part(q['a'], q['x'], q['z'], main)
def cotton(q):
    c = mat('#f3f0e6', 0, .95); R_ = random.Random(5)
    def heap(s, x, z, r, h): p = [R_.uniform(0, 6) for _ in range(3)]; s.lathe(x, z, [(r, 0), (r * .97, h * .16), (r * .82, h * .45), (r * .6, h * .72), (r * .34, h * .92), (0, h)], c, 22, lambda t: 1 + .07 * sin(3 * t + p[0]) + .05 * sin(5 * t + p[1]) + .03 * sin(9 * t + p[2])); s.hard(x - r * .68, x + r * .68, z - r * .68, z + r * .68, h * .62)
    def main(s):
        s.pave(-12, 12, -10, 10, 210); heap(s, -5.4, -3.4, 5.2, 4.3); heap(s, 5.6, -4, 4.6, 3.7); heap(s, -.6, 5.2, 3.6, 2.6)
        for i in range(9): x = 5.2 + 1.25 * (i % 3); y = .8 * (i // 3); s.box(x, x + 1.15, y, y + .78, 5.2, 6.7, mat('#ebe5d4', 16, .9), '', .06); [s.box(x + u, x + u + .03, y - .005, y + .787, 5.19, 6.71, STEEL, '') for u in (.25, .56, .87)]
        s.hard(5.2, 8.95, 5.2, 6.7, 2.4); s.sign('F', 9.6, -7.5, 1.7, 3.8, 'कापूस खरेदी केंद्र|shop|Cotton Purchase Centre', .04); [s.post(-7.5 + e, 9.5, 0, 2.5, .05, STEEL) for e in (-1.7, 1.7)]
    part(q['a'], q['x'], q['z'], main)
SNACK = [('बुढीचा चिवडा', 'sweets', 'यवतमाळचा प्रसिद्ध चिवडा'), ('स्पेशल चहा', 'food', 'चहा · पोहे · बिस्किट'), ('रसवंती गृह', 'food', 'ताजा उसाचा रस'), ('पान मंदिर', 'shop', 'पान · खर्रा · सुपारी'), ('मिसळ पाव', 'food', 'मिसळ · समोसा · कचोरी'), ('भेळ पाणीपुरी', 'food', 'भेळ · दाबेली · चाट')]
def snack(q):
    v = q['v']; n, g, line = SNACK[v % 6]; c1, c2 = [mat(c, 16, .5) for c in (('#c23a22', '#f0b61c'), ('#1f6b46', '#f3ead4'), ('#2f8a3e', '#f0d23a'), ('#8a1c3a', '#f0c060'), ('#d8641a', '#fff0d0'), ('#1f5fa0', '#ffffff'))[v % 6]]
    def main(s):
        W, D = 3.4, 1.7; s.box(-W / 2, W / 2, 0, .95, .1, .75, c1, 'D', .02); s.box(-W / 2 - .08, W / 2 + .08, .95, 1.0, 0, .85, STEEL, ''); s.hard(-W / 2, W / 2, .1, .8, 1.0); [s.on('F', .75, -W / 2 + .1 + .84 * k, -W / 2 + .8 + .84 * k, .15, .8, 0, .015, c2) for k in range(4)]; [s.post(x, z, 0, 2.6 + (.25 if z > 0 else 0), .04, STEEL) for x in (-W / 2, W / 2) for z in (-1.3, .9)]; s.box(-W / 2, W / 2, .2, 2.2, -1.36, -1.3, c2, ''); s.hard(-W / 2, W / 2, -1.36, -1.28, 2.2)
        [s.quad([(-W / 2 - .35, 2.62, -1.7), (W / 2 + .35, 2.62, -1.7), (W / 2 + .35, 2.98, 1.6), (-W / 2 - .35, 2.98, 1.6)], (0, sg, 0), RSHEET if v % 2 else BSHEET) for sg in (1, -1)]; s.sign('F', 1.3, 0, 2.34, W - .1, f'{n}|{g}|{line}', .05); k = 8; [s.quad([(-W / 2 - .3 + (W + .6) * i / k, 2.94, 1.61), (-W / 2 - .3 + (W + .6) * (i + 1) / k, 2.94, 1.61), (-W / 2 - .3 + (W + .6) * (i + .5) / k, 2.68, 1.62)], (0, 0, sg), (c1, c2)[i % 2]) for i in range(k) for sg in (1, -1)]
        for i in range(5): s.lathe(-W / 2 + .35 + .3 * i, .55, [(.1, 1.0), (.11, 1.04), (.11, 1.25), (.085, 1.29), (.09, 1.33, c1), (.0, 1.35, c1)], mat(('#d9a441', '#a8562a', '#e7c36a', '#c9502a', '#efe1b0')[(i + v) % 5], 16, .15), 10)      # jars of glass
        if v % 6 in (0, 1, 4, 5): s.box(.45, 1.35, 1.0, 1.08, .15, .7, DARK, ''); s.lathe(.9, .42, [(.12, 1.08), (.34, 1.16), (.4, 1.3), (.37, 1.3), (.1, 1.18), (0, 1.18)], DARK, 14); s.lathe(.9, .42, [(.33, 1.24), (.2, 1.33), (0, 1.38)], mat('#d9a030', 16, .8), 12)      # the pan, full
        if v % 6 == 2: s.box(.4, 1.4, 1.0, 1.5, .1, .7, mat('#2f8a3e', 16, .5), '', .03); [s.lathe(.7 + .38 * i, .75, [(0, 1.32), (.14, 1.32), (.14, 1.3), (0, 1.29)], STEEL, 10) for i in range(2)]; [s.tube((-1.6 + .06 * i, 0, 1.0 + .02 * (i % 3)), (-1.45 + .06 * i, 1.9, .9), .022, mat('#7f8a3a', 16, .8), 5) for i in range(12)]
        if v % 6 == 3: [s.tube((-W / 2 + .2 + .16 * i, 2.5, .9), (-W / 2 + .2 + .16 * i, 1.75, .9), .02, mat(('#b9322a', '#2f8a4e', '#d9b030')[i % 3], 16, .4), 4) for i in range(18)]
        for x in (-2.4, 2.4): s.box(x - .55, x + .55, .42, .47, 1.5, 1.8, 'wood', ''); [s.box(x + e - .03, x + e + .03, 0, .43, 1.52, 1.78, 'wood') for e in (-.45, .45)]; s.hard(x - .55, x + .55, 1.5, 1.8, .47)
        s.box(-1.4, -1.1, 2.2, 2.26, .2, .5, LAMP, ''); s.box(1.1, 1.4, 2.2, 2.26, .2, .5, LAMP, '')
    part(q['a'], q['x'], q['z'], main)
def pandal(q):      # what stands round the pandal itself (that comes alive in aaa/famous.js): the gate, strings of lamps, flags
    W, D = q['w'], q['d']; z = D / 2 - .5; c1, c2 = [mat(c, 16, .8, 0, 230) for c in (('#c81e4a', '#f5c518'), ('#e2651a', '#fff2cf'), ('#7a1f8a', '#f5c518'), ('#1c6fae', '#fff2cf'))[q['v'] % 4]]; hw = W / 2 - .6
    def main(s):
        for e in (-1, 1):
            for k in range(6): a = e * hw; s.box(a - .34, a + .34, .6 * k, .6 * (k + 1), z - .34, z + .34, (c1, c2)[k % 2])
            s.lathe(e * hw, z, [(.46, 3.6), (.5, 3.75), (.42, 4.2), (.2, 4.7), (0, 4.95)], GOLD, 14); s.hard(e * hw - .34, e * hw + .34, z - .34, z + .34, 4.6)
        s.arch(-hw + .34, hw - .34, 3.0, 4.0, 4.9, z - .16, z + .16, c1, 16, .35, GOLD); s.sign('F', z + .16, 0, 4.12, min(6.4, W * .52), f'{q["n"]}|temple|{q["at"]}, यवतमाळ', .06); s.bunting(-hw, hw, 3.5, z + .4, [c1, c2, mat('#2f8a4e', 16, .8), mat('#f39a12', 16, .8)], .5, 0, .28)
        for e in (-1, 1):
            for k in range(9): t = k / 8; s.ball((e * hw * (1 - t), 4.95 + 1.1 * t - .5 * 4 * t * (1 - t) * .4, z), .07, LAMP)
            s.flag(e * (hw + .1), -D / 2 + .5, 0, 6.4, None, 1.1, .7)
    part(q['a'], q['x'], q['z'], main)
def jailgate(q):
    st, dk = mat('#b9a688', 7, .9), mat('#3a2a1e', 16, .6)
    def main(s):
        for e in (-1, 1): s.box(e * 4 - 2, e * 4 + 2, 0, 6.6, -3, 3, st); s.hard(e * 4 - 2, e * 4 + 2, -3, 3, 6.6); s.box(e * 4 - 2.15, e * 4 + 2.15, 6.6, 6.95, -3.15, 3.15, CREAM_, ''); [s.box(e * 4 + u - .3, e * 4 + u + .3, 6.95, 7.6, 2.75, 3.15, st, '') for u in (-1.7, -.57, .57, 1.7)]; s.on('F', 3, e * 4 - .5, e * 4 + .5, 3.6, 5.0, 0, .04, DARK, skip=''); s.on('F', 3, e * 4 - .7, e * 4 + .7, 5.0, 5.25, 0, .15, CREAM_, skip='')
        s.arch(-2, 2, 2.9, 4.5, 6.6, 1.6, 2.8, st, 14, .2, CREAM_); s.hard(-2, 2, 1.6, 2.8, 6.6, 4.4); s.box(-2, 2, 6.6, 6.95, -3.15, 3.15, CREAM_, ''); s.box(-2, 2, 0, 4.6, 1.2, 1.4, dk); s.hard(-2, 2, 1.2, 1.4, 4.6); [s.on('F', 1.4, x - .05, x + .05, 0, 4.4, 0, .04, DARK, skip='') for x in np.linspace(-1.8, 1.8, 7)]; [s.on('F', 1.4, -2, 2, y, y + .12, 0, .05, DARK, skip='') for y in (.5, 1.9, 3.3)]; s.on('F', 1.4, .15, 1.1, .05, 2.0, .04, .07, mat('#4b3626', 16, .6), skip=''); s.sign('F', 2.8, 0, 5.2, 6.4, q['n'] + '|gov|District Prison, Yavatmal', .4); s.flag(5.6, 4.2, 0, 8.5, TRI, 1.5, 1.0)
    part(q['a'], q['x'], q['z'], main)
# ---------------------------------------------------------------- churches, the gurudwara, cinemas, the fire station
GLASS_ = mat('#16242c', 16, .1, .1, 210)
def cross_(s, x, y, z, h, m): s.box(x - h * .06, x + h * .06, y, y + h, z - h * .05, z + h * .05, m, ''); s.box(x - h * .3, x + h * .3, y + h * .6, y + h * .72, z - h * .05, z + h * .05, m, '')
def lancet(s, sd, c, t, y, w, h, m):      # a pointed window with its frame and coloured glass
    s.on(sd, c, t - w / 2 - .12, t + w / 2 + .12, y - .12, y + h * .72, 0, .05, WHITE, skip=''); q = s.nrm(sd); f = lambda u, v, d: (s.side(sd, c, u)[0] + q[0] * d, v, s.side(sd, c, u)[1] + q[2] * d)
    s.quad([f(t - w / 2 - .12, y + h * .72, .05), f(t + w / 2 + .12, y + h * .72, .05), f(t, y + h + .16, .05)], q, WHITE); s.quad([f(t - w / 2, y, .07), f(t + w / 2, y, .07), f(t + w / 2, y + h * .7, .07), f(t, y + h, .07), f(t - w / 2, y + h * .7, .07)], q, m); [s.quad([f(t + a, y, .09), f(t + b, y, .09), f(t + b, y + h * .72, .09), f(t + a, y + h * .72, .09)], q, WHITE) for a, b in ((-.03, .03),)]; [s.quad([f(t - w / 2, y + h * k, .09), f(t + w / 2, y + h * k, .09), f(t + w / 2, y + h * k + .05, .09), f(t - w / 2, y + h * k + .05, .09)], q, WHITE) for k in (.24, .48)]
def church(q):
    W, D = q['w'], q['d']; wall, trim = mat(('#efe4c8', '#e9ecec')[q['v'] % 2], 0, .85), mat(('#8c2f28', '#2f5f8a')[q['v'] % 2], 16, .6); H = 6.4; zb, zf = -D / 2, D / 2 - 1.6; hw = W / 2; hr = hw * .95; dk = mat('#4a2c18', 16, .5); GL = [mat(c, 16, .15, 0, 40) for c in ('#2f5fa8', '#a8322f', '#c98a1e', '#2f7a55')]
    def main(s):
        s.block(-hw - .3, hw + .3, 0, .6, zb - .2, zf + .2, GRAN); [s.block(-1.9, 1.9, 0, .6 * (3 - i) / 4, zf + 1.4 + .35 * i, zf + 1.75 + .35 * i, GRAN) for i in range(3)]; s.box(-hw, hw, .6, H, zb, zf, wall); s.hard(-hw, hw, zb, zf, H + hr * .5)
        for z, sg in ((zf, 1), (zb, -1)): s.quad([(-hw, H, z), (hw, H, z), (0, H + hr, z)], (0, 0, sg), wall)
        for sg in (-1, 1):      # the steep roof, buttresses and pointed windows along the nave
            e = .45; k = math.hypot(hw, hr); nx, ny = hr / k, hw / k; s.quad([(sg * (hw + e), H - e * hr / hw, zb - .4), (sg * (hw + e), H - e * hr / hw, zf + .4), (0, H + hr, zf + .4), (0, H + hr, zb - .4)], (sg * nx, ny, 0), RSHEET); s.quad([(sg * (hw + e), H - e * hr / hw - .1, zb - .4), (sg * (hw + e), H - e * hr / hw - .1, zf + .4), (0, H + hr - .1, zf + .4), (0, H + hr - .1, zb - .4)], (-sg * nx, -ny, 0), CREAM_)
            n = max(3, round((zf - zb) / 3)); sd, c = ('R', hw) if sg > 0 else ('L', -hw)
            for i in range(n):
                z = zb + (zf - zb) * (i + .5) / n; t = -z if sg > 0 else z; lancet(s, sd, c, t, 1.7, .95, 3.0, GL[(i + (sg > 0)) % 4])
                if i: zz = zb + (zf - zb) * i / n; s.box(min(sg * hw, sg * (hw + .5)), max(sg * hw, sg * (hw + .5)), .6, 4.4, zz - .22, zz + .22, wall, ''); s.quad([(sg * hw, 5.2, zz - .22), (sg * hw, 5.2, zz + .22), (sg * (hw + .5), 4.4, zz + .22), (sg * (hw + .5), 4.4, zz - .22)], (sg * .8, .6, 0), trim)
        t = 1.75; z0, z1 = zf - .4, zf + 3.1 - 1.7; T = H + hr + 2.2      # the bell tower over the door
        s.box(-t, t, .6, T, z0, z1, wall); s.hard(-t, t, z0, z1, T); [s.box(-t - .12, t + .12, y, y + .22, z0 - .1, z1 + .12, trim, '') for y in (H - .4, H + hr - .3, T)]
        s.quad([(-.95, .6, z1 + .03), (.95, .6, z1 + .03), (.95, 2.6, z1 + .03), (0, 3.8, z1 + .03), (-.95, 2.6, z1 + .03)], (0, 0, 1), WHITE); s.quad([(-.75, .6, z1 + .05), (.75, .6, z1 + .05), (.75, 2.55, z1 + .05), (0, 3.45, z1 + .05), (-.75, 2.55, z1 + .05)], (0, 0, 1), dk); s.box(-.02, .02, .6, 3.3, z1 + .05, z1 + .08, WHITE); [s.box(x - .04, x + .04, 1.5, 1.75, z1 + .05, z1 + .12, GOLD) for x in (-.14, .14)]
        s.lathe(0, z1 + .02, [(0, H + .95), (.72, H + .95)], WHITE, 4, smooth=False); lancet(s, 'F', z1, 0, H + .5, 1.0, 2.0, GL[1])
        for sd, c in (('F', z1), ('B', z0), ('L', -t), ('R', t)): m_ = 0 if sd in 'FB' else (z0 + z1) / 2 * (1 if sd == 'L' else -1); lancet(s, sd, c, m_, H + hr + .4, .8, 1.4, DARK)
        zc = (z0 + z1) / 2; g = (z1 - z0) / 2; [s.quad([P[0], P[1], (0, T + 4.2, zc)], N, RSHEET) for P, N in ((((-t - .1, T + .22, zc + g + .1), (t + .1, T + .22, zc + g + .1)), (0, .4, .9)), (((-t - .1, T + .22, zc - g - .1), (t + .1, T + .22, zc - g - .1)), (0, .4, -.9)), (((-t - .1, T + .22, zc - g - .1), (-t - .1, T + .22, zc + g + .1)), (-.9, .4, 0)), (((t + .1, T + .22, zc - g - .1), (t + .1, T + .22, zc + g + .1)), (.9, .4, 0)))]
        cross_(s, 0, T + 4.1, zc, 1.7, GOLD); s.sign('F', zf, -hw + (hw - t) / 2, 4.4, min(3.0, hw - t - .3), q['n'] + '|gov|', .08) if hw - t > 1.6 else None; s.pave(-hw, hw, zf + 1.4, D / 2 + 1.2, 200)
    part(q['a'], q['x'], q['z'], main)
def onion(s, x, z, y, r, m, n=22): s.lathe(x, z, [(r * .88, y), (r * .88, y + r * .3), (r * 1.0, y + r * .5), (r * 1.06, y + r * .8), (r * 1.0, y + r * 1.12), (r * .8, y + r * 1.42), (r * .5, y + r * 1.64), (r * .2, y + r * 1.78), (r * .07, y + r * 1.98)], m, n); kalash(s, x, z, y + r * 1.8, r * .8)
def gurudwara(q):
    W, D = q['w'], q['d']; wh = mat('#f6f4ec', 16, .5); mt = mat('#dedbd0', 5, .35); zb, zf = -D / 2, D / 2 - 1.8; hw = W / 2; p, H, H2 = .9, 5.0, 8.6; saf = mat('#ee7d14', 16, .85, 0, 230)
    def main(s):
        s.block(-hw, hw, 0, p, zb, zf, mt); [s.block(-2.2, 2.2, 0, p * (4 - i) / 5, zf + .36 * i, zf + .36 * (i + 1), mt) for i in range(4)]; s.box(-hw + .3, hw - .3, p, H, zb + .3, zf - 2.0, wh); s.hard(-hw + .3, hw - .3, zb + .3, zf - 2, H2)
        k = 3 if W < 14 else 5; w = (W - .6) / k
        for i in range(k):      # the arcade of scalloped arches
            x = -hw + .3 + w * (i + .5); s.arch(x - w * .38, x + w * .38, p + 1.9, p + 3.2, H, zf - .5, zf - .1, wh, 14, .4, GOLD)
            for e in (-1, 1): s.box(x + e * w * .44 - w * .06, x + e * w * .44 + w * .06, p, H, zf - .5, zf - .1, wh)
            s.hard(x - w / 2 - .12, x - w / 2 + .12, zf - .5, zf - .1, H); lancet(s, 'F', zf - 2, x, p + .1 if i == k // 2 else p + .9, 1.3 if i == k // 2 else .9, 2.7 if i == k // 2 else 1.9, mat('#5a3a1c', 16, .4) if i == k // 2 else GLASS_)
        s.box(-hw, hw, H, H + .3, zb, zf + .25, wh, ''); s.box(-hw - .02, hw + .02, H + .3, H + .4, zb - .02, zf + .27, GOLD, ''); s.box(-hw * .72, hw * .72, H + .4, H2, zb * .8, zf - 2.6, wh); s.box(-hw * .76, hw * .76, H2, H2 + .25, zb * .85, zf - 2.3, wh, ''); s.hard(-hw, hw, zb, zf, H + .4, H)
        for i in range(k): x = -hw * .72 + hw * 1.44 * (i + .5) / k; lancet(s, 'F', zf - 2.6, x, H + 1.0, hw * .2, 1.9, GLASS_)
        r = min(hw * .42, 3.1); zc = (zb * .8 + zf - 2.6) / 2; s.lathe(0, zc, [(r * 1.02, H2 + .25), (r * 1.02, H2 + 1.1), (r * 1.1, H2 + 1.15), (r * .92, H2 + 1.25)], wh, 20, smooth=False); onion(s, 0, zc, H2 + 1.2, r, wh)
        for ex in (-1, 1):
            for z in (zb * .8 + .6, zf - 3.2, zf - .55):      # kiosks at the corners
                y = H2 + .25 if z < zf - 1 else H + .4; x = ex * (hw * .72 - .55 if z < zf - 1 else hw - .6); [s.lathe(x + a * .4, z + b * .4, [(.07, y), (.07, y + 1.15)], wh, 6) for a in (-1, 1) for b in (-1, 1)]; s.box(x - .62, x + .62, y + 1.15, y + 1.28, z - .62, z + .62, wh, ''); onion(s, x, z, y + 1.24, .42, GOLD if z > zf - 1 else wh, 12)
        x, z = hw - .2, zf + 1.1; s.lathe(x, z, [(.6, 0), (.6, .4), (.45, .45), (.45, .8), (0, .82)], mt, 12); s.lathe(x, z, [(.13, .8), (.11, 13.4)], saf, 8); s.hard(x - .5, x + .5, z - .5, z + .5, 3); s.ball((x, 13.6, z), .16, GOLD); s.quad([(x, 13.2, z), (x + 2.3, 12.4, z + .15), (x, 11.6, z)], (0, 0, 1), saf); s.quad([(x, 13.2, z), (x + 2.3, 12.4, z + .15), (x, 11.6, z)], (0, 0, -1), saf)      # the Nishan Sahib
        s.sign('F', zf - .1, 0, p + 3.32, min(W * .5, 5.0), q['n'] + '|temple|यवतमाळ', .06, bezel=GOLD)
    part(q['a'], q['x'], q['z'], main)
def cinema(q):
    W, D = q['w'], q['d']; v = q['v']; c1, c2, c3 = [mat(c, 16, .6) for c in (('#e9dfc6', '#a8272b', '#d9a72e'), ('#dfe7ea', '#1f5a86', '#e8c33a'), ('#efe6da', '#7a2a5c', '#e6b43c'))[v % 3]]; hw = W / 2; zb, zf = -D / 2, D / 2 - 3.0; H = 10.5
    def main(s):
        s.block(-hw, hw, 0, .35, zb, D / 2, mat('#c9c2b2', 5, .5)); s.box(-hw, hw, .35, H, zb, zf, c1); s.hard(-hw, hw, zb, zf, H); s.box(-hw - .12, hw + .12, H, H + .35, zb - .12, zf + .12, c2, ''); s.box(-hw * .62, hw * .62, H + .35, H + 2.6, zf - .6, zf + .2, c2); s.hard(-hw * .62, hw * .62, zf - .6, zf + .2, H + 2.6, H)
        s.sign('F', zf + .2, 0, H + .55, hw * .98 if hw * .98 * .2 < 1.9 else 9.0, q['n'] + '|cinema|70 mm · A/C · रोज ४ खेळ', .1, bezel=c3); n = 9
        for i in range(n):      # upright fins, lit at night, between them glass
            x = -hw + .7 + (W - 1.4) * i / (n - 1); s.box(x - .16, x + .16, 4.2, H, zf, zf + .75, c2 if i % 2 else c3, ''); 
            if i < n - 1: a = x + .16; b = -hw + .7 + (W - 1.4) * (i + 1) / (n - 1) - .16; s.quad([(a, 4.5, zf + .04), (b, 4.5, zf + .04), (b, H - .6, zf + .04), (a, H - .6, zf + .04)], (0, 0, 1), GLASS_ if (i % 3) else c1)
        s.box(-hw - .1, hw + .1, 3.75, 4.2, zf - .1, D / 2, c1, ''); s.hard(-hw, hw, zf, D / 2, 4.2, 3.7); s.box(-hw - .12, hw + .12, 3.8, 4.15, D / 2 - .02, D / 2 + .05, c3, ''); [s.box(-hw + .3 + .52 * i, -hw + .42 + .52 * i, 3.68, 3.75, D / 2 - .5, D / 2 - .38, LAMP, '') for i in range(int((W - .6) / .52))]
        for x in np.linspace(-hw + .4, hw - .4, 4): s.lathe(x, D / 2 - .5, [(.22, .35), (.22, 3.75)], c2, 12); s.hard(x - .2, x + .2, D / 2 - .7, D / 2 - .3, 3.75)
        for i, x in enumerate(np.linspace(-hw * .8, hw * .8, 5)):      # doors and the painted cards of what is on
            if i % 2 == 0: s.quad([(x - 1.0, .35, zf + .03), (x + 1.0, .35, zf + .03), (x + 1.0, 2.7, zf + .03), (x - 1.0, 2.7, zf + .03)], (0, 0, 1), GLASS_); [s.box(x + e - .04, x + e + .04, .35, 2.7, zf + .02, zf + .09, STEEL) for e in (-1, 0, 1)]; s.box(x - 1.04, x + 1.04, 2.7, 2.8, zf + .02, zf + .1, STEEL, '')
            else: s.on('F', zf, x - 1.5, x + 1.5, .95, 3.15, 0, .06, c3, skip=''); s.on('F', zf, x - 1.4, x + 1.4, 1.05, 3.05, 0, .09, (c2, mat('#1d3a5f', 16, .5))[(i // 2) % 2], skip=''); s.quad([(x + math.sin(k / 16 * tau) * .52, 2.42 + math.cos(k / 16 * tau) * .52, zf + .10) for k in range(16)], (0, 0, 1), GOLD); s.quad([(x - 1.4, 1.62, zf + .11), (x - .5, 2.25, zf + .11), (x + .1, 1.85, zf + .11), (x + .7, 2.35, zf + .11), (x + 1.4, 1.62, zf + .11)], (0, 0, 1), DARK); s.sign('F', zf, x, 1.08, 2.6, ('मातीचा राजा|cinema|आज प्रदर्शित', 'विदर्भाची लेक|cinema|रोज ४ खेळ')[(i // 2 + v) % 2], .13, bezel=c3)
        s.box(-hw + .8, -hw + 3.2, .35, 1.25, zf + 1.1, zf + 1.7, c2, ''); s.hard(-hw + .8, -hw + 3.2, zf + 1.1, zf + 1.7, 1.25); [s.on(sd, c, t - .5, t + .5, 1.0, 3.2, 0, .04, DARK, skip='') for sd, c in (('L', -hw), ('R', hw)) for t in (zb / 2, 0)]; [s.box(e * hw + (0 if e > 0 else -.28), e * hw + (.28 if e > 0 else 0), 0, H, zb + (zf - zb) * k / 5 - .2, zb + (zf - zb) * k / 5 + .2, c1, '') for e in (-1, 1) for k in range(1, 5)]; s.tank(-hw + 2.5, H + .35, zb + 2.5); s.pave(-hw, hw, D / 2, D / 2 + 1.0, 205)
    part(q['a'], q['x'], q['z'], main)
def firest(q):
    W, D = q['w'], q['d']; red, cr = mat('#b8231d', 16, .5), mat('#efe6cf', 0, .85); hw = W / 2; zb, zf = -D / 2, D / 2 - .4; H = 5.2; w = (W - 3.6) / 3; x0 = -hw
    def main(s):
        s.box(-hw, hw, 0, H, zb, zf - .5, cr); s.hard(-hw, hw, zb, zf - .5, H); s.box(-hw - .1, hw + .1, H, H + .5, zb - .1, zf + .1, red, ''); s.hard(-hw, hw, zb, zf, H + .5, H)
        for i in range(4): x = x0 + w * i; s.box(x - .0, x + .35, 0, H, zf - .5, zf, cr); s.hard(x, x + .35, zf - .5, zf, H)
        for i in range(3):      # the three gates of the engines
            a, b = x0 + w * i + .35, x0 + w * (i + 1); s.box(a, b, 4.1, H, zf - .5, zf, cr); s.quad([(a, 0, zf - .47), (b, 0, zf - .47), (b, 4.1, zf - .47), (a, 4.1, zf - .47)], (0, 0, 1), red); [s.box(a, b, y, y + .05, zf - .47, zf - .42, DARK) for y in np.arange(.5, 4.1, .5)]; [s.quad([(a + (b - a) * (k + .15) / 4, 2.55, zf - .41), (a + (b - a) * (k + .85) / 4, 2.55, zf - .41), (a + (b - a) * (k + .85) / 4, 2.95, zf - .41), (a + (b - a) * (k + .15) / 4, 2.95, zf - .41)], (0, 0, 1), GLASS_) for k in range(4)]
        t0, t1 = hw - 3.2, hw; s.box(t0, t1, 0, 12.5, zf - 3.3, zf, cr); s.hard(t0, t1, zf - 3.3, zf, 12.5); [s.box(t0 - .08, t1 + .08, y, y + .25, zf - 3.38, zf + .08, red, '') for y in (H + .1, 8.8, 12.5)]; [s.quad([(t0 + .9, y, zf + .03), (t1 - .9, y, zf + .03), (t1 - .9, y + 1.3, zf + .03), (t0 + .9, y + 1.3, zf + .03)], (0, 0, 1), GLASS_) for y in (2.9, 6.4, 10.0)]; s.quad([(t0 + 1.0, 0, zf + .03), (t1 - 1.0, 0, zf + .03), (t1 - 1.0, 2.2, zf + .03), (t0 + 1.0, 2.2, zf + .03)], (0, 0, 1), red)
        s.sign('F', zf, x0 + w * 1.5, 4.28, 4.4, 'अग्निशमन केंद्र|gov|नगर परिषद, यवतमाळ · 101', .06, bezel=red); s.lathe(hw - 1.6, zf - 1.6, [(.3, 12.75), (.3, 13.0), (.5, 13.2), (0, 13.5)], red, 12); s.pave(-hw, hw, zf, D / 2 + 2, 220)
    part(q['a'], q['x'], q['z'], main)
TILE13, TILE_R = mat('#53648a', 13, .92), mat('#4d5c7c', 13, .92)      # (the tile picture itself is a strong orange: this makes the brown of old tiles as the satellite sees them)
def pitched(s, x0, x1, z0, z1, H, rise, m=None, under=None, ov=.45, zr=None):      # a roof with its ridge along x, seen from below too
    m = m or TILE13; under = under or 'wood'; zr = (z0 + z1) / 2 if zr is None else zr; a, b = x0 - ov, x1 + ov
    for z, sg in ((z1 + ov, 1), (z0 - ov, -1)):
        run = abs(z - zr); y = H - rise * (run - abs((z1 if sg > 0 else z0) - zr)) / abs((z1 if sg > 0 else z0) - zr); l = math.hypot(run, H + rise - y); n = ((H + rise - y) / l, run / l); s.quad([(a, y, z), (b, y, z), (b, H + rise, zr), (a, H + rise, zr)], (0, n[1], sg * n[0]), m); s.quad([(a, y - .09, z), (b, y - .09, z), (b, H + rise - .09, zr), (a, H + rise - .09, zr)], (0, -n[1], -sg * n[0]), under); s.box(a, b, y - .16, y + .02, min(z, z - sg * .05), max(z, z - sg * .05), 'wood', '')
    s.tube((a, H + rise + .02, zr), (b, H + rise + .02, zr), .11, m, 6)
def classrooms(s, L, D, H=3.3, rise=2.3, ver=2.3, wall='#ece0bd', dado='#2f6f9a', boards=(), tile=None, zr=None):      # one storey of classrooms under a tiled roof, a verandah on wooden posts along the front
    x0, x1, zb, zf = -L / 2, L / 2, -D / 2, D / 2; zw = zf - ver; c = mat(wall); d_ = mat(dado, 0, .7); p = .45; s.new = 100
    s.block(x0, x1, 0, p, zb, zf, GRAN); s.quad([(x0, p + .004, zw), (x1, p + .004, zw), (x1, p + .004, zf), (x0, p + .004, zf)], (0, 1, 0), CONC); s.block(x0 + .6, x1 - .6, 0, p * .5, zf, zf + .4, GRAN); s.hard(x0, x1, zb, zw, H + rise * .6)
    s.wall('F', zw, x0, x1, p, [(H - p, ['door_home', 'win_wood', 'win_wood'])], wall, 3); [s.wall(sd, k, a, b, p, [(H - p, ['blank', 'win_wood'])], wall, 3) for sd, k, a, b in (('L', x0, zb, zw), ('R', x1, -zw, -zb), ('B', zb, -x1, -x0))]
    for sd, k, a, b in (('L', x0, zb, zw), ('R', x1, -zw, -zb), ('B', zb, -x1, -x0)): s.on(sd, k, a, b, p, p + .95, 0, .025, d_, skip='')
    n = max(3, round(L / 2.9)); [(s.box(x - .07, x + .07, p, H - .05, zf - .22, zf - .08, 'wood', ''), s.hard(x - .1, x + .1, zf - .25, zf - .05, H), s.box(x - .16, x + .16, p, p + .3, zf - .31, zf + .01, GRAN)) for x in np.linspace(x0 + .3, x1 - .3, n + 1)]; s.box(x0, x1, H - .22, H - .05, zf - .23, zf - .07, 'wood', '')
    zr = (zb + zf) / 2 if zr is None else zr
    for x, sg in ((x0, -1), (x1, 1)): s.quad([(x, H, zb), (x, H, zf), (x, H + rise, zr)], (sg, 0, 0), c); s.quad([(x - sg * .2, H, zb), (x - sg * .2, H, zf), (x - sg * .2, H + rise, zr)], (-sg, 0, 0), c)
    pitched(s, x0, x1, zb, zf, H, rise, tile, zr=zr); [s.sign('F', zf, x, H - .75 - w * .1, w, t, .06, bezel='wood') for x, w, t in boards]
def school10(q):      # Nagar Parishad School No. 10, Gandhi Nagar: the plan of roofs, walls and trees after the satellite, the fronts in the manner of the town's old municipal schools
    A = -.235
    def new(s):      # the white block with the solar panels: two storeys, a gallery towards the yard
        L, D = 25.6, 15.0; x0, x1, zb, zf = -L / 2, L / 2, -D / 2, D / 2; zw = zf - 2.3; cr, bl = mat('#f0e7cf'), mat('#2f6f9a', 0, .7); s.new = 100
        s.block(x0, x1, 0, .5, zb, zf, GRAN); s.hard(x0, x1, zb, zw, 7.4)
        for f in (0, 1): y = .5 + 3.4 * f; s.wall('F', zw, x0, x1, y, [(3.25, ['door_home', 'gov_win', 'gov_win'])], '#f0e7cf', 3); [s.wall(sd, k, a, b, y, [(3.25, ['gov_win', 'blank'] if sd != 'B' else ['gov_win'])], '#f0e7cf', 3) for sd, k, a, b in (('L', x0, zb, zw), ('R', x1, -zw, -zb), ('B', zb, -x1, -x0))]; s.box(x0 - .05, x1 + .05, y + 3.25, y + 3.4, zb - .05, zf + .05, cr, ''); s.hard(x0, x1, zw, zf, y + 3.4, y + 3.25)
        for x in np.linspace(x0 + .25, x1 - .25, 8): s.box(x - .17, x + .17, .5, 7.15, zf - .36, zf - .02, cr); s.hard(x - .17, x + .17, zf - .36, zf, 7.15)
        s.box(x0, x1, 3.9, 4.75, zf - .14, zf, bl, ''); s.hard(x0, x1, zf - .14, zf, 4.75, 3.9); s.rail(x0, zf - .07, x1, zf - .07, .25, '#dfe4e6', 4.75); [s.block(-1.6, 1.6, 0, .5 * (2 - i) / 3, zf + .33 * i, zf + .33 * (i + 1), GRAN) for i in range(2)]
        s.quad([(x0, 7.304, zb), (x1, 7.304, zb), (x1, 7.304, zf), (x0, 7.304, zf)], (0, 1, 0), mat('#f4f3ee', 2, .85)); [s.box(*b, mat('#f4efe0'), '') for b in ((x0, x1, 7.3, 8.1, zf - .15, zf), (x0, x1, 7.3, 8.1, zb, zb + .15), (x0, x0 + .15, 7.3, 8.1, zb, zf), (x1 - .15, x1, 7.3, 8.1, zb, zf))]
        [solar_(s, x0 + 1.3 + 2.7 * i, 7.3, zb + 3.2 + 2.3 * j) for i in range(3) for j in range(3)]; [solar_(s, x0 + 9.4 + 2.7 * i, 7.3, zb + 1.2) for i in range(2)]; s.lathe(x1 - 2, zb + 2, [(.75, 7.3), (.8, 7.4), (.78, 8.7), (.5, 8.95), (.25, 9.0), (0, 9.02)], DARK, 16); s.hard(x1 - 2.7, x1 - 1.3, zb + 1.3, zb + 2.7, 9)
        s.sign('F', zf, 0, 7.42, 6.4, 'नगर परिषद शाळा क्र. १०|school|गांधीनगर, यवतमाळ', .06); s.sign('F', zf, -8.6, 4.02, 3.2, 'ज्ञानगंगा घरोघरी|school|', .05); s.pave(x0, x1, zf, zf + 1.8, 210)
    def hall(s):      # the white square house beside it, one storey under white sheets
        w = 6.2; s.block(-w, w, 0, .4, -w, w, GRAN); s.hard(-w, w, -w, w, 3.9); [s.wall(sd, k, -w, w, .4, [(3.2, ['door_home', 'win_wood', 'win_wood', 'blank'] if sd == 'F' else ['win_wood', 'blank'])], '#e6ddc6', 3) for sd, k in (('F', w), ('B', -w), ('L', -w), ('R', w))]; sh = mat('#ebe9df', 12, .5, .2); [s.on(sd, k, -w, w, .4, 1.3, 0, .025, mat('#2f6f9a', 0, .7), skip='') for sd, k in (('B', -w), ('L', -w), ('R', w))]
        [s.quad([(-w, 3.6, z), (w, 3.6, z), (w, 4.3, 0), (-w, 4.3, 0)], (0, 0, e), mat('#e6ddc6')) for z, e in ()]; [s.quad([(x, 3.6, -w), (x, 3.6, w), (x, 4.5, 0)], (e, 0, 0), mat('#e6ddc6')) for x, e in ((-w, -1), (w, 1))]; pitched(s, -w, w, -w, w, 3.6, .9, sh, STEEL, .5)
    def shed(s):      # the open hall of grey sheets before the old wing: here they eat and gather
        a, b = 5.6, 8.0; sh = mat('#c9cdca', 12, .5, .35); pitched(s, -a, a, -b, b, 3.2, 1.5, sh, STEEL, .4); [s.post(x, z, 0, 3.15, .07, mat('#4a6a80', 16, .5)) for x in (-a, 0, a) for z in (-b, -b / 3, b / 3, b)]; [s.tube((x, 3.12, -b), (x, 3.12, b), .05, STEEL, 5) for x in (-a, a)]; s.quad([(-a, .1, -b), (a, .1, -b), (a, .1, b), (-a, .1, b)], (0, 1, 0), CONC); s.hard(-a, a, -b, b, .1); s.hard(-a, a, -b, b, 4.7, 3.2)
        for z in (-5.5, -3.4, 3.4, 5.5): s.box(-3.6, 3.6, .5, .55, z - .16, z + .16, 'wood', ''); [s.box(x - .04, x + .04, .1, .5, z - .13, z + .13, STEEL) for x in (-3.3, 0, 3.3)]; s.hard(-3.6, 3.6, z - .16, z + .16, .55)
    def small(w, d, h, col, doors=2, roof='#e9e9e4'):
        def f(s):
            s.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, mat(col)); s.hard(-w / 2, w / 2, -d / 2, d / 2, h + .1); s.box(-w / 2 - .25, w / 2 + .25, h, h + .08, -d / 2 - .25, d / 2 + .25, mat(roof, 12, .5, .2), ''); s.on('F', d / 2, -w / 2, w / 2, 0, 1.0, 0, .02, mat('#2f6f9a', 0, .7), skip='')
            for i in range(doors): x = w * ((i + .5) / doors - .5); s.on('F', d / 2, x - .42, x + .42, .1, 2.05, .02, .05, mat('#33566e', 16, .6), skip=''); s.on('F', d / 2, x - .3, x + .3, 2.2, 2.45, .02, .04, DARK, skip='')
        return f
    def stage(s):      # the cement platform in the yard, with the flag of the feast days
        s.block(-3.4, 3.4, 0, .75, -4.4, 4.4, CONC); [s.block(-1.1, 1.1, 0, .75 * (3 - i) / 4, 4.4 + .32 * i, 4.72 + .32 * i, CONC) for i in range(3)]; s.block(2.2, 2.9, .75, 1.3, -3.9, -3.2, CONC); s.flag(2.55, -3.55, 1.3, 6.2, [mat(c, 16, .75, 0, 230) for c in ('#f08c28', '#f4f2ea', '#2f8a4a')], 1.5, 1.0)
    def tap(s): s.block(-1.7, 1.7, 0, .9, -.35, .35, mat('#d9d3c4')); s.box(-1.75, 1.75, .9, .98, -.42, .42, GRAN, ''); s.box(-1.7, 1.7, 0, .18, .35, .9, CONC); [s.tube((x, .75, .35), (x, .75, .5), .025, STEEL, 6) for x in np.linspace(-1.4, 1.4, 5)]; s.lathe(0, -.9, [(.62, 0), (.62, .9), (.68, 1.0), (.68, 2.1), (.4, 2.35), (0, 2.38)], DARK, 14); s.hard(-.68, .68, -1.6, -.3, 2.4)
    def gate(s):
        cr, bl = mat('#ecdcae'), mat('#8c3a2a', 0, .7)
        for e in (-1, 1): s.box(e * 2.9 - .3, e * 2.9 + .3, 0, 4.3, -.3, .3, cr); s.hard(e * 2.9 - .3, e * 2.9 + .3, -.3, .3, 4.3); s.box(e * 2.9 - .32, e * 2.9 + .32, 0, .8, -.32, .32, bl, ''); s.box(e * 2.9 - .38, e * 2.9 + .38, 4.3, 4.42, -.38, .38, bl, '')
        s.box(-2.9, 2.9, 3.25, 4.25, -.12, .12, cr, ''); s.hard(-2.9, 2.9, -.12, .12, 4.25, 3.25); s.sign('F', .12, 0, 3.3, 4.6, 'नगर परिषद शाळा क्र. १०|school|गांधीनगर, यवतमाळ', .03, back=False); s.sign('B', -.12, 0, 3.3, 4.6, 'पुन्हा या!|school|', .03, back=False)
        for e in (-1, 1): h = part_leaf(e)
        [s.box(e * 2.6 - .03, e * 2.6 + .03, y, y + .05, -2.5, 0, 'iron', '') for e in (-1, 1) for y in (.15, 1.1, 1.95)]; DET[0] = 1; [s.quad([(e * 2.6 + g * .008, .15, z - .012), (e * 2.6 + g * .008, .15, z + .012), (e * 2.6 + g * .008, 2.1, z + .012), (e * 2.6 + g * .008, 2.1, z - .012)], (g, 0, 0), 'iron') for e in (-1, 1) for g in (-1, 1) for z in np.arange(-2.45, 0, .16)]; DET[0] = 0; [s.hard(e * 2.6 - .04, e * 2.6 + .04, -2.5, -.3, 2.0) for e in (-1, 1)]
    def part_leaf(e): return e
    part(A, -612, 447, new); part(A - pi / 2, -585, 447, hall); part(-.18 - pi / 2, -594.6, 482.6, lambda s: classrooms(s, 27, 13.4, boards=((-6, 3.4, 'सुंदर शाळा, स्वच्छ शाळा|school|'),))); part(-.18 - pi / 2, -590.6, 460.4, lambda s: classrooms(s, 15.5, 7.8, rise=1.7, ver=1.9, tile=TILE_R)); part(-.18, -607.6, 493.4, lambda s: classrooms(s, 11.6, 9.8, rise=1.9, ver=2.0, boards=((0, 3.0, 'माझी शाळा, माझा अभिमान|school|'),)))
    part(-.18 - pi / 2, -608.4, 475.2, shed); part(A, -637, 513.4, lambda s: classrooms(s, 30, 8.0, rise=1.6, ver=1.8, tile=TILE_R, dado='#8c3a2a')) if q.get('row') else None; part(A + pi, -608.8, 513.8, small(4.2, 8.2, 2.7, '#e4e0d2', 2)); part(A + pi, -620, 491.5, small(5.6, 5.4, 2.8, '#dcd8ca', 1)); part(A + pi, -628, 504.4, stage); part(A, -602.4, 503.6, tap); part(A, -601.4, 519.6, gate)
BIG = dict(school10=school10, church=church, gurudwara=gurudwara, cinema=cinema, firest=firest, stadium=stadium, ground=ground_, turf=turf, busmain=busmain, ringcollege=ringcollege, mart=mart, dhall=dhall, caps=caps, crossing=crossing, culvert=culvert, parapet=parapet, wallrun=wallrun, play=play, sleepers=sleepers, cotton=cotton, snack=snack, pandal=pandal, jailgate=jailgate)
