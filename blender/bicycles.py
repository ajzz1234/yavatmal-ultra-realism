"""The black Indian roadster cycle (double top bar, rod brakes, gear case, sprung saddle, carrier, two-legged stand) and the cycle rickshaw, in parts that
move: frame, front (fork, handlebar, lamp), wheel, crank, pedal, stand; cab is the frame of the rickshaw.   python bicycles.py <out dir> [preview.png]
Metres, y up, z forward, the origin on the ground half way between the wheels. The numbers the game needs are written to cycles_info in the pack's json."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import *
import shapes as Sh
OUT = sys.argv[1]; sin, cos, pi = math.sin, math.cos, math.pi
BLACK, CHROME, STEEL, RUB, GOLD, LEATHER = '#0b0c0d', '#c9ccd0', '#8b9096', '#151516', '#c79a3a', '#5a2f18'
RW, F, R_, BB, ARM = .352, (.60, .352), (-.545, .352), (-.075, .292), .165; HA = math.radians(68); D = (-cos(HA), sin(HA)); AX = (F[0] - sin(HA) * .075, F[1] - cos(HA) * .075)
ax = lambda t: (AX[0] + D[0] * t, AX[1] + D[1] * t)      # (z, y) on the steering axis
def curve(P, n):
    """a smooth line through the points"""
    P = [Vector(p) for p in P]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n): t = k / n; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [P[-2]]
def tube(P, r, col, rough=.3, metal=0, seg=10, n=0, closed=False):
    """a bent pipe; r may be a list, n: points between two given ones for a smooth bend"""
    P = curve(P, n) if n else [Vector(p) for p in P]; m = len(P); bm = bmesh.new(); R = []; u = None
    for i, p in enumerate(P):
        a, b = (P[(i - 1) % m], P[(i + 1) % m]) if closed else (P[max(0, i - 1)], P[min(m - 1, i + 1)]); d = (b - a).normalized(); u = (d.orthogonal() if u is None else u - d * u.dot(d)).normalized(); w = d.cross(u); q = r if not isinstance(r, (list, tuple)) else r[0] + (r[1] - r[0]) * i / (m - 1)
        R.append([bm.verts.new(B(*(p + (u * cos(k / seg * math.tau) + w * sin(k / seg * math.tau)) * q))) for k in range(seg)])
    for a, b in zip(R, R[1:] + (R[:1] if closed else [])):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if not closed: bm.faces.new(R[0]); bm.faces.new(R[-1][::-1])
    keep(bm, col, rough, metal, .9)
def strip(rows, col, rough=.4, metal=0, th=.0015, ang=.8):
    """a thin sheet over rows of points, with an inside and an edge"""
    V = [[Vector(p) for p in r] for r in rows]; a, b = len(V), len(V[0]); N = [[None] * b for _ in V]; bm = bmesh.new()
    for i in range(a):
        for j in range(b): N[i][j] = (V[min(a - 1, i + 1)][j] - V[max(0, i - 1)][j]).cross(V[i][min(b - 1, j + 1)] - V[i][max(0, j - 1)]).normalized() * th
    A = [[bm.verts.new(B(*p)) for p in r] for r in V]; C = [[bm.verts.new(B(*(V[i][j] - N[i][j]))) for j in range(b)] for i in range(a)]
    for i in range(a - 1):
        for j in range(b - 1): bm.faces.new((A[i][j], A[i + 1][j], A[i + 1][j + 1], A[i][j + 1])); bm.faces.new((C[i][j], C[i][j + 1], C[i + 1][j + 1], C[i + 1][j]))
    for i in range(a - 1):
        for j in (0, b - 1): bm.faces.new((A[i][j], A[i + 1][j], C[i + 1][j], C[i][j]))
    for j in range(b - 1):
        for i in (0, a - 1): bm.faces.new((A[i][j], A[i][j + 1], C[i][j + 1], C[i][j]))
    keep(bm, col, rough, metal, ang)
def guard(c, r, a0, a1, w, col, n=26, x=0, rough=.22, metal=0, lift=0):
    """a mudguard round the axle c = (z, y), from angle a0 to a1 (0 = forwards, 90 = up)"""
    strip([[(x + w * s, c[1] + (r + lift - .016 * abs(s * 2) ** 2.2) * sin(t), c[0] + (r + lift - .016 * abs(s * 2) ** 2.2) * cos(t)) for s in (-.5, -.4, -.2, 0, .2, .4, .5)] for t in [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]], col, rough, metal)
def ring(c, r, t, col, rough, metal, seg=44, m=8, x=0, flat=1): tube([(x, c[1] + r * sin(k / seg * math.tau), c[0] + r * cos(k / seg * math.tau)) for k in range(seg)], t, col, rough, metal, m, closed=True)
def saddle(dz=0, dy=0):
    rows = []; S = [(-.150, .070, .012), (-.145, .092, .026), (-.115, .104, .034), (-.07, .096, .034), (-.02, .066, .030), (.04, .036, .028), (.10, .023, .024), (.135, .017, .014), (.142, .010, .004)]
    for z, w, h in S: rows.append([(w * cos(t) * (1 if sin(t) < 0 else .96), .925 + dy + (.012 if z < -.09 else 0) + h * (sin(t) if sin(t) > 0 else sin(t) * 1.1) * .62, z - .325 + dz) for t in [k / 18 * math.tau for k in range(18)]])
    loft(rows, LEATHER, .42, 0, ang=1.2); [turned([(0, .0045), (.004, .0055), (.005, 0)], GOLD, .3, .9, (sx * .055, .953 + dy, -.44 + dz), (0, 1, 0), 8) for sx in (-1, 1)]
    for sx in (-1, 1): tube([(sx * .058 + .017 * cos(k * .55), .848 + dy + k * .00118, -.418 + dz + .017 * sin(k * .55)) for k in range(46)], .0032, CHROME, .25, .95, 5); tube([(sx * .058, .846 + dy, -.418 + dz), (sx * .035, .843 + dy, -.34 + dz), (sx * .016, .866 + dy, -.22 + dz), (0, .905 + dy, -.195 + dz)], .0042, STEEL, .35, .9, 6, 4)
    box(-.045, .045, .836 + dy, .850 + dy, -.352 + dz, -.330 + dz, STEEL, .35, .9, .003)
def lug(p, d, r=.0185, L=.05): turned([(-L / 2, r * .86), (-L * .3, r), (L * .3, r), (L / 2, r * .86)], BLACK, .26, 0, p, d, 14); [turned([(t - .0012, r * .9), (t, r * .93), (t + .0012, r * .9)], GOLD, .35, .8, p, d, 14) for t in (-L * .52, L * .52)]
seat_top = (BB[0] - cos(HA) * .56, BB[1] + sin(HA) * .56); st = lambda t: (BB[0] - cos(HA) * t, BB[1] + sin(HA) * t)

def bones(dz=0, case=True):
    """the front triangle, the saddle and its post; dz: moved forwards on the rickshaw"""
    P = lambda q, x=0: (x, q[1], q[0] + dz); hb, ht = ax(.405), ax(.60)
    tube([P(ax(.385)), P(ax(.615))], .0185, BLACK, .26, 0, 14); [turned([(-.006, .0225), (.006, .0225)], CHROME, .2, .95, P(ax(t)), (0, D[1], D[0]), 16) for t in (.383, .617)]; plate([(ax(.5)[0] + dz + .0185 + .001, .775), (ax(.5)[0] + dz + .0215, .775), (ax(.5)[0] + dz + .0035, .822), (ax(.5)[0] + dz + .0005, .822)], .024, GOLD, .3, .85, bevel=.0006)
    tube([P(st(0)), P(st(.575))], .0148, BLACK, .26, 0, 12); tube([P(st(.545)), P(ax(.565))], .0142, BLACK, .26, 0, 12); tube([P(st(.45)), P(ax(.478))], .0142, BLACK, .26, 0, 12); tube([P(st(.0)), P(ax(.415))], .0150, BLACK, .26, 0, 12)
    for a, b in ((st(.545), ax(.565)), (st(.45), ax(.478)), (st(0), ax(.415))):
        d = (b[0] - a[0], b[1] - a[1]); L = math.hypot(*d); [turned([(-.03, .0158), (.0, .0172), (.03, .0158)], BLACK, .26, 0, P((a[0] + d[0] * t, a[1] + d[1] * t)), (0, d[1], d[0]), 12) for t in (.045 / L + .02, 1 - .05 / L)]; [turned([(-.001, .0156), (.001, .0156)], GOLD, .35, .7, P((a[0] + d[0] * t, a[1] + d[1] * t)), (0, d[1], d[0]), 12) for t in (.17, .20, .80, .83)]
    lug(P(st(.56)), (0, D[1], D[0]), .0185, .045); turned([(-.040, .0235), (-.036, .0245), (.036, .0245), (.040, .0235)], BLACK, .26, 0, P(BB, 0), (1, 0, 0), 16); tube([P(st(.57)), P(st(.665))], .0125, CHROME, .18, .95, 12); turned([(-.009, .021), (.009, .021)], STEEL, .3, .9, P(st(.578)), (0, D[1], D[0]), 12); saddle(dz)
# ---- the cycle
new('frame'); bones()
for sx in (-1, 1):
    tube([(sx * .030, BB[1], BB[0] - .015), (sx * .038, .305, -.20), (sx * .062, .346, R_[0] + .03), (sx * .062, .352, R_[0])], .0092, BLACK, .26, 0, 9, 5); tube([(sx * .012, seat_top[1] - .012, seat_top[0] - .012), (sx * .040, .70, -.325), (sx * .062, .39, R_[0] + .02), (sx * .062, .352, R_[0])], .0072, BLACK, .26, 0, 9, 5)
    plate([(R_[0] - .022, .336), (R_[0] + .03, .338), (R_[0] + .03, .368), (R_[0] - .015, .372)], .006, BLACK, .3, 0, sx * .062); turned([(0, .011), (.012, .011), (.013, .006), (.020, .006)], CHROME, .22, .95, (sx * .066, .352, R_[0]), (sx, 0, 0), 6)
tube([(-.034, .312, -.215), (.034, .312, -.215)], .007, BLACK, .26, 0, 8); tube([(-.040, .690, -.330), (.040, .690, -.330)], .006, BLACK, .26, 0, 8)
guard(R_, .376, 8, 186, .060, BLACK, 34); guard(R_, .376, 160, 186.5, .0615, '#e9e6da', 8, lift=.0008); turned([(0, .0155), (.006, .0155), (.009, .010), (.010, 0)], '#b3121a', .12, 0, (0, .352 + .378 * sin(math.radians(158)), R_[0] + .378 * cos(math.radians(158))), (0, sin(math.radians(158)), cos(math.radians(158))), 14)
for sx in (-1, 1):
    for t in (128, 172): tube([(sx * .066, .352, R_[0]), (sx * .034, .352 + .372 * sin(math.radians(t)), R_[0] + .372 * cos(math.radians(t)))], .0024, CHROME, .25, .95, 5)
# gear case on the right, closed, with a gold line
def case(x, w, col, g=0, rough=.24, metal=0):
    r0, r1 = .108 + g, .052 + g; n = 14; a = math.atan2(R_[1] - BB[1], R_[0] - BB[0]); L = math.dist(R_, BB); e = math.asin((r0 - r1) / L); pr = [(BB[0] + r0 * cos(t), BB[1] + r0 * sin(t)) for t in [a + pi / 2 - e - (pi * 2 - pi + 2 * -e) * k / (n * 2) for k in range(n * 2 + 1)]][::1]
    pr = [(BB[0] + r0 * cos(t), BB[1] + r0 * sin(t)) for t in [a - pi / 2 + e + (-1) * 0 + (k / n / 2) * (-(pi - 2 * -e)) + 0 for k in range(n * 2 + 1)]]; q = [(R_[0] + r1 * cos(t), R_[1] + r1 * sin(t)) for t in [a + pi / 2 - e - (k / n / 2) * (pi - 2 * e) for k in range(n * 2 + 1)]]; plate(pr + q, w, col, rough, metal, x, .006 if w > .01 else .0008, 3 if w > .01 else 1)
case(-.050, .036, BLACK); case(-.0690, .0016, GOLD, -.014, .35, .8); case(-.0697, .0016, BLACK, -.018); turned([(0, .030), (.004, .030), (.006, .020)], CHROME, .2, .95, (-.0705, *BB[::-1]), (-1, 0, 0), 18)
# carrier over the back wheel, with its spring clip
for x in (-.055, -.02, .02, .055): tube([(x, .792, -.345), (x, .790, -.60), (x, .786, -.80)], .0042, BLACK, .3, 0, 6)
for z in (-.35, -.50, -.65, -.80): tube([(-.062, .788, z), (.062, .788, z)], .0045, BLACK, .3, 0, 6)
for sx in (-1, 1): tube([(sx * .060, .786, -.78), (sx * .064, .60, -.66), (sx * .070, .358, R_[0] - .005)], .0045, BLACK, .3, 0, 7, 5); tube([(sx * .058, .790, -.36), (sx * .030, .782, -.31)], .0045, BLACK, .3, 0, 6); tube([(sx * .045, .800, -.36), (sx * .045, .812, -.44), (sx * .045, .801, -.62), (sx * .02, .800, -.66), (0, .800, -.665)], .0036, CHROME, .25, .95, 6, 4)
turned([(-.03, .012), (.03, .012)], STEEL, .3, .9, (0, .802, -.36), (1, 0, 0), 10); ring((-.0, 0), 0, 0, BLACK, .3, 0) if 0 else None
tube([(.012 + .038 * cos(t), .655 + .0 * t, -.375 + .038 * sin(t)) for t in [k / 14 * pi * 1.5 for k in range(15)]], .0055, CHROME, .2, .95, 7); box(-.018, .018, .640, .670, -.352, -.335, STEEL, .3, .9, .003)      # the ring lock
turned([(0, .014), (.05, .014), (.054, .008), (.062, .008), (.064, .011), (.072, .011)], CHROME, .22, .95, (.052, .60, -.375), (0, 1, 0), 12)      # dynamo
new('stand')      # turns about the back axle; legs down
for sx in (-1, 1): tube([(sx * .072, 0, 0), (sx * .085, -.16, -.012), (sx * .118, -.340, -.02), (sx * .118, -.345, -.055)], .0065, BLACK, .3, 0, 8, 5)
tube([(-.0925, -.20, -.0145), (.0925, -.20, -.0145)], .005, BLACK, .3, 0, 7); tube([(-.118, -.346, -.055), (.118, -.346, -.055)], .0055, BLACK, .3, 0, 7) if 0 else None
# ---- what turns with the handlebar
new('front')
P = lambda q, x=0: (x, q[1], q[0]); cr = ax(.372); turned([(-.012, .021), (.012, .021)], BLACK, .26, 0, P(cr), (0, D[1], D[0]), 14)
for sx in (-1, 1): tube([P(cr, sx * .008), P((cr[0] + .012, cr[1] + .002), sx * .040), P(ax(.30), sx * .052), P(ax(.16), sx * .053), P(F, sx * .053)], [.0135, .0085], BLACK, .26, 0, 10, 5); turned([(0, .011), (.012, .011), (.013, .006), (.020, .006)], CHROME, .22, .95, (sx * .056, F[1], F[0]), (sx, 0, 0), 6); tube([P(F, sx * .058), (sx * .034, F[1] + .372 * sin(2.55), F[0] + .372 * cos(2.55))], .0024, CHROME, .25, .95, 5); tube([P(F, sx * .058), (sx * .034, F[1] + .372 * sin(3.05), F[0] + .372 * cos(3.05))], .0024, CHROME, .25, .95, 5)
guard(F, .376, 38, 186, .056, BLACK, 28); tube([P(ax(.55)), P(ax(.735))], .0120, CHROME, .18, .95, 12); h = ax(.735); g0 = (h[0] + .050, h[1] + .004); tube([P(h), P((h[0] + .02, h[1] + .012)), P(g0)], .0125, CHROME, .18, .95, 10, 4); turned([(-.022, .0165), (.022, .0165)], CHROME, .2, .95, P(g0), (1, 0, 0), 14)
HX, HY, HZ = .272, h[1] + .012, h[0] - .105
for sx in (-1, 1):
    tube([(0, g0[1], g0[0]), (sx * .10, g0[1], g0[0] + .004), (sx * .195, g0[1] + .006, g0[0] - .010), (sx * .258, HY, HZ + .115), (sx * .270, HY, HZ + .04), (sx * .273, HY - .003, HZ - .055)], .0112, CHROME, .16, .95, 11, 6); turned([(0, .0165), (.004, .0175), (.012, .0155), (.020, .0172), (.028, .0155), (.036, .0172), (.044, .0155), (.052, .0172), (.060, .0155), (.068, .0172), (.080, .0160), (.098, .0165), (.102, .0185), (.106, .0165)], '#1c4a2c', .7, 0, (sx * .2715, HY - .001, HZ + .045), (sx * .03, -.03, -1), 12)
    tube([(sx * .04, g0[1] - .026, g0[0] + .006), (sx * .17, g0[1] - .024, g0[0] + .0), (sx * .235, HY - .028, HZ + .115), (sx * .252, HY - .030, HZ + .03), (sx * .255, HY - .026, HZ - .03)], .0046, CHROME, .2, .95, 7, 5); turned([(-.005, .008), (.005, .008)], CHROME, .2, .95, (sx * .13, g0[1] - .013, g0[0] + .002), (0, 1, 0), 8)      # rod brake levers under the bar
tube([(.028, g0[1] - .026, g0[0] + .006), (.028, .80, ax(.5)[0] + .035), (.030, .735, F[0] - .19)], .0032, CHROME, .22, .95, 6); tube([(-.045, .728, F[0] - .185), (0, .745, F[0] - .19), (.045, .728, F[0] - .185)], .0040, CHROME, .22, .95, 6); [box(sx * .036 - .006, sx * .036 + .006, .690, .712, F[0] - .19, F[0] - .155, '#6b2b1c', .9, 0, .002) for sx in (-1, 1)]
turned([(0, .012), (.012, .030), (.030, .043), (.056, .049), (.060, .052), (.066, .052)], CHROME, .12, .95, (0, .885, ax(.60)[0] + .055), (0, -.04, 1), 22); turned([(0, .047), (.004, .045), (.009, .030), (.012, 0)], '#f3efe0', .06, .0, (0, .8825, ax(.60)[0] + .120), (0, -.04, 1), 20); tube([(0, .87, ax(.60)[0] + .02), (0, .862, ax(.60)[0] + .07), (0, .85, ax(.60)[0] + .085)], .006, STEEL, .3, .9, 7)
turned([(0, .026), (.006, .028), (.016, .024), (.022, .012), (.024, 0)], CHROME, .10, .98, (.115, g0[1] + .016, g0[0] + .004), (0, 1, 0), 18); box(.108, .122, g0[1] + .006, g0[1] + .018, g0[0] - .004, g0[0] + .012, STEEL, .3, .9, .001); tube([(.125, g0[1] + .018, g0[0] - .01), (.132, g0[1] + .02, g0[0] - .035)], .0028, CHROME, .2, .95, 5)
# ---- a wheel, round its axle
new('wheel'); O = (0, 0); ring(O, RW - .0185, .0188, RUB, .88, 0, 56, 10); ring(O, RW - .029, .0165, '#7a5a35', .85, 0, 56, 8)
prof = [(-.0165, .319), (-.0150, .3245), (.0150, .3245), (.0165, .319), (.0120, .3135), (-.0120, .3135)]; n = 56; bm = bmesh.new(); RR = [[bm.verts.new(B(x, r * sin(k / n * math.tau), r * cos(k / n * math.tau))) for x, r in prof] for k in range(n)]
for a, b in zip(RR, RR[1:] + RR[:1]): [bm.faces.new((a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k])) for k in range(6)]
keep(bm, CHROME, .16, .95, .5)
turned([(-.044, .008), (-.034, .010), (-.033, .024), (-.029, .024), (-.028, .0135), (.028, .0135), (.029, .024), (.033, .024), (.034, .010), (.044, .008)], CHROME, .2, .95, (0, 0, 0), (1, 0, 0), 18)
for k in range(36): sx = 1 if k % 2 else -1; t = k / 36 * math.tau; q = t + (.62 if k % 4 < 2 else -.62); turned([(0, .00115), (math.dist((sx * .031, .022 * sin(q), .022 * cos(q)), (0, .315 * sin(t), .315 * cos(t))), .00115)], CHROME, .25, .95, (sx * .031, .022 * sin(q), .022 * cos(q)), (-sx * .031, .315 * sin(t) - .022 * sin(q), .315 * cos(t) - .022 * cos(q)), 3)
for t in (.6, .6 + pi): plate([(cos(t) * .20 - sin(t) * .035, sin(t) * .20 + cos(t) * .035), (cos(t) * .235 - sin(t) * .030, sin(t) * .235 + cos(t) * .030), (cos(t) * .235 + sin(t) * .030, sin(t) * .235 - cos(t) * .030), (cos(t) * .20 + sin(t) * .035, sin(t) * .20 - cos(t) * .035)], .008, '#e8720c', .15, 0, bevel=.002)
tube([(0, .322 * sin(2.2), .322 * cos(2.2)), (0, .285 * sin(2.2), .285 * cos(2.2))], .0035, CHROME, .3, .9, 6)
# ---- the crank, round its axle: at rest the left arm points forwards
new('crank'); turned([(-.086, .009), (.086, .009)], STEEL, .3, .9, (0, 0, 0), (1, 0, 0), 10)
for sx, s in ((1, 1), (-1, -1)): plate([(-.016 * s, -.0165), (.02 * s, -.0165), (.150 * s, -.0095), (.172 * s, -.0125), (.180 * s, 0), (.172 * s, .0125), (.150 * s, .0095), (.02 * s, .0165), (-.016 * s, .0165)], .015, CHROME, .2, .95, sx * .086, .003, 2); turned([(-.011, .019), (.011, .019)], CHROME, .2, .95, (sx * .086, 0, 0), (1, 0, 0), 16); turned([(-.012, .005), (.014, .005)], STEEL, .3, .9, (sx * .086, .006, 0), (0, 1, 0), 6)
new('pedal')      # round its spindle, the same on both sides
turned([(-.052, .006), (.050, .006)], STEEL, .3, .9, (0, 0, 0), (1, 0, 0), 8); [box(-.046, .046, -.0105, .0105, z - .0125, z + .0125, RUB, .85, 0, .003) for z in (-.031, .031)]; [box(x - .002, x + .002, -.009, .009, -.044, .044, CHROME, .25, .95, .001) for x in (-.048, .048)]; [box(-.046 + i * .0125, -.040 + i * .0125, -.0122, .0122, z - .0115, z + .0115, RUB, .85, 0, .001) for i in range(8) for z in (-.031, .031)]
# ---- the rickshaw: the same front with a long back, a bench for two, painted sides and a folding hood
new('cab'); DZ = .52; bones(DZ); RA = -.86; RX_ = .455; TEAL, RED, YEL, PINK, CAN = '#0f6f78', '#a51f1d', '#e2a81c', '#d9517c', '#6d1420'
for sx in (-1, 1):
    tube([(sx * .020, BB[1], BB[0] + DZ - .01), (sx * .10, .335, .16), (sx * .30, .40, -.18), (sx * .33, .40, RA)], .0125, BLACK, .28, 0, 9, 5); tube([(sx * .012, seat_top[1] - .02, seat_top[0] + DZ - .01), (sx * .16, .66, -.02), (sx * .335, .47, -.34), (sx * .335, .455, -1.12)], .0115, BLACK, .28, 0, 9, 5); box(sx * .335 - .012, sx * .335 + .012, .335, .455, RA - .035, RA + .035, BLACK, .3, 0, .003)
    guard((RA, RW), .384, 18, 168, .085, TEAL, 26, sx * RX_, .3); guard((RA, RW), .3845, 18, 24, .087, YEL, 3, sx * RX_, .35, lift=.001); guard((RA, RW), .3845, 162, 168, .087, YEL, 3, sx * RX_, .35, lift=.001)
turned([(-.50, .011), (.50, .011)], STEEL, .35, .9, (0, RW, RA), (1, 0, 0), 12); [turned([(0, .015), (.02, .015)], CHROME, .25, .95, (sx * .495, RW, RA), (sx, 0, 0), 6) for sx in (-1, 1)]
for sy in (-1, 1): tube([(-.05, BB[1] + sy * .092, BB[0] + DZ), (-.05, RW + sy * .038, RA)], .0038, '#3a3127', .6, .7, 5)
turned([(-.003, .094), (.003, .094)], STEEL, .35, .9, (-.05, *(BB[1], BB[0] + DZ)), (1, 0, 0), 30); turned([(-.003, .040), (.003, .040)], STEEL, .35, .9, (-.05, RW, RA), (1, 0, 0), 18); [turned([(-.0036, .010), (.0036, .010)], '#101010', .9, 0, (-.05, BB[1] + .062 * sin(k * 1.257), BB[0] + DZ + .062 * cos(k * 1.257)), (1, 0, 0), 8) for k in range(5)]
box(-.37, .37, .462, .480, -.60, -.16, '#7a5230', .75, 0, .004); [box(-.372 + i * .124, -.262 + i * .124, .4805, .4835, -.595, -.165, '#8d6238', .8, 0, .001) for i in range(6)]      # foot boards
box(-.40, .40, .47, .72, -1.10, -.62, TEAL, .32, 0, .012); box(-.385, .385, .49, .70, -.622, -.612, RED, .35, 0, .004); [turned([(0, r), (.004 + .003 * i, r)], c, .4, 0, (x, .595, -.612), (0, 0, 1), 18) for x in (-.25, 0, .25) for i, (r, c) in enumerate([(.060, YEL), (.044, PINK), (.024, '#f2ead8')])]
for x0, x1 in ((-.39, -.01), (.01, .39)): box(x0, x1, .715, .815, -1.09, -.60, CAN, .55, 0, .03)
loft([[(x, .79 + k * .40, -1.055 - k * .10 + .035 * cos(x * 4) + dz) for x, dz in [(-.39, .03), (-.2, .045), (0, .05), (.2, .045), (.39, .03), (.39, -.02), (0, -.02), (-.39, -.02)]] for k in (0, .1, .5, .9, 1)], CAN, .55, 0, .008)
for sx in (-1, 1):
    pr = [(-1.12, .47), (-.60, .47), (-.56, .70), (-.62, .93), (-.80, .985), (-1.12, 1.02)]; plate(pr, .016, TEAL, .3, 0, sx * .408, .005); c = (-.86, .74); plate([(c[0] + (z - c[0]) * .84, c[1] + (y - c[1]) * .82) for z, y in pr], .0186, YEL, .35, 0, sx * .408, .001); plate([(c[0] + (z - c[0]) * .78, c[1] + (y - c[1]) * .75) for z, y in pr], .0204, RED, .35, 0, sx * .408, .001)
    for k in range(8): t = k / 8 * math.tau; q = lambda r, e: (c[0] + r * cos(t + e), c[1] + r * sin(t + e)); plate([q(.022, 0), q(.055, -.32), q(.088, 0), q(.055, .32)], .0224, PINK if k % 2 else '#f2ead8', .4, 0, sx * .408, .0008)
    turned([(-.0118, .020), (.0118, .020)], YEL, .4, 0, (sx * .408, c[1], c[0]), (1, 0, 0), 14); tube([(sx * .408, .93, -.62), (sx * .408, .955, -.70), (sx * .408, .995, -.80), (sx * .408, 1.03, -1.12)], .013, CHROME, .2, .95, 9, 4)
box(-.40, .40, .47, 1.19, -1.175, -1.155, TEAL, .32, 0, .006); box(-.35, .35, .56, 1.12, -1.179, -1.170, YEL, .35, 0, .003); box(-.33, .33, .58, 1.10, -1.182, -1.172, RED, .35, 0, .003)
for k in range(12): t = k / 12 * math.tau; plate([(.0, 0)], 0, RED) if 0 else turned([(0, .034), (.004, .026)], PINK if k % 2 else '#f2ead8', .4, 0, (.115 * cos(t), .84 + .115 * sin(t), -1.182), (0, 0, -1), 10)
turned([(0, .062), (.005, .056)], YEL, .4, 0, (0, .84, -1.182), (0, 0, -1), 22); [turned([(0, .024), (.008, .020), (.009, 0)], '#c01018', .12, 0, (sx * .36, .52, -1.176), (0, 0, -1), 14) for sx in (-1, 1)]
piv = (.93, -.98); W2 = .43
def bow(a, L=.90, n=15, w=W2):      # an upside-down U that swings about the pivot
    o = []
    for k in range(n): u = -1 + 2 * k / (n - 1); f = (1 - abs(u) ** 3.4) ** (1 / 3.4); x = w * (abs(u) ** .55 * (1 if u > 0 else -1)) if abs(u) < 1 else w * u; f = max(0, 1 - abs(x / w) ** 6) ** (1 / 5); o.append((x, piv[0] + sin(a) * L * (.28 + .72 * f) if abs(u) < 1 else piv[0], piv[1] + cos(a) * L * (.28 + .72 * f) if abs(u) < 1 else piv[1]))
    return o
AN = [math.radians(a) for a in (52, 74, 97, 121, 146, 168)]; rows = []
for i, a in enumerate(AN):
    tube(bow(a, .895), .0075, '#caa05a' if i else CHROME, .5, 0, 6); rows.append(bow(a, .905))
    if i < len(AN) - 1: rows.append([(x, y - .012 * (1 if y > 1.3 else 0), z) for x, y, z in bow((a + AN[i + 1]) / 2, .893)])
strip(rows, CAN, .72, 0, .004, 1.2); fr = bow(AN[0], .912); strip([[(x, y, z) for x, y, z in fr], [(x * 1.0, y - .055 + .012 * (k % 2), z + .012) for k, (x, y, z) in enumerate(fr)]], YEL, .6, 0, .003)
# ---- the same two seen from afar, in one piece each and with a quarter of the faces
def far(name, parts):
    from mathutils import Matrix
    new(name); T = lambda x, y, z: Matrix.Translation(B(x, y, z)); L = []
    for n, at in parts:
        for o, col, rough, metal in PARTS[n]:
            me = o.data.copy(); me.transform(T(*at)); q = bpy.data.objects.new('f', me); scene.collection.objects.link(q); q.hide_render = True
            if len(me.polygons) > 40: d = q.modifiers.new('d', 'DECIMATE'); d.ratio = .24
            L.append((q, col, rough, metal))
    PARTS[name] = L
legs = lambda dz: [('crank', (0, BB[1], BB[0] + dz)), ('pedal', (.142, BB[1], BB[0] + dz + ARM)), ('pedal', (-.142, BB[1], BB[0] + dz - ARM))]
far('cycle_far', [('frame', (0, 0, 0)), ('stand', (0, R_[1], R_[0])), ('front', (0, 0, 0)), ('wheel', (0, F[1], F[0])), ('wheel', (0, *R_[::-1]))] + legs(0))
far('cab_far', [('cab', (0, 0, 0)), ('front', (0, 0, DZ)), ('wheel', (0, F[1], F[0] + DZ)), ('wheel', (RX_, RW, RA)), ('wheel', (-RX_, RW, RA))] + legs(DZ))
save(f'{OUT}/cycles'); J = json.load(open(f'{OUT}/cycles.json')); J['info'] = dict(wheel=RW, front=F, back=R_, crank=BB, arm=ARM, pedal=.142, steer=[AX[0], AX[1], D[0], D[1]], grip=[HX, round(HY, 4), round(HZ, 4)], seat=[round(.948, 3), -.335], cab=dict(shift=DZ, axle=RA, track=RX_)); json.dump(J, open(f'{OUT}/cycles.json', 'w'))
if len(sys.argv) > 2:
    from mathutils import Matrix
    M = {}; T = lambda x, y, z: Matrix.Translation(B(x, y, z)); RX2 = lambda a: Matrix.Rotation(a, 4, 'X'); sc = Sh.scene
    def show(n, m):
        for o, col, rough, metal in PARTS[n]:
            if (col, rough, metal) not in M: x = M[(col, rough, metal)] = bpy.data.materials.new('m'); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*srgb(col), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
            q = o.copy(); q.data = o.data.copy(); q.data.materials.clear(); q.data.materials.append(M[(col, rough, metal)]); sc.collection.objects.link(q); q.matrix_world = m @ o.matrix_world
    def bike(m, kind):
        dz = DZ if kind == 'cab' else 0; show('cab' if dz else 'frame', m); show('front', m @ T(0, 0, dz)); show('wheel', m @ T(0, F[1], F[0] + dz)); [show('wheel', m @ T(x, RW, RA if dz else R_[0])) for x in ((-RX_, RX_) if dz else (0,))]; show('crank', m @ T(0, BB[1], BB[0] + dz)); show('pedal', m @ T(.142, BB[1], BB[0] + dz + ARM)); show('pedal', m @ T(-.142, BB[1], BB[0] + dz - ARM)); None if dz else show('stand', m @ T(0, R_[1], R_[0]))
    bike(T(0, 0, 1.45) @ Matrix.Rotation(.0, 4, 'Z'), 'cycle'); bike(T(0, 0, -.95), 'cab')
    for L in PARTS.values():
        for o, *_ in L: o.hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=30); g = bpy.context.object; gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.32, .26, .2, 1); g.data.materials.append(gm)
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .8, 1); s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3.4; s.data.angle = .02; s.rotation_euler = (.7, .5, .3); sc.collection.objects.link(s)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.lens = 50; c.location = (-4.4, -3.4 + 0, 1.55); c.rotation_euler = (Vector((0, -.15, .72)) - c.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(c); sc.camera = c; cycles(sc, 24, 1500, 760, True); sc.view_settings.view_transform = 'AgX'; sc.render.filepath = sys.argv[2]; bpy.ops.render.render(write_still=True)
