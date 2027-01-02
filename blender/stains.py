"""Blood on the ground and ground that breaks under a blow, painted once: python stains.py <out dir>   -> blood.webp, broken.webp
blood: 4 x 4 pictures. red: how far from the edge (half = the edge itself, so a stain can spread by moving the edge), green: how thick it lies (a rounded rim, flat in the middle).
Rows: 0 a splash straight down, 1 a splash thrown from the side (it points up), 2 a few single drops, 3 a pool.
broken: 2 x 2 pictures. red: the gaps between the slabs, green: earth shaken loose."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur, zoom
R = np.random.default_rng(11); N, SS = 256, 3; n = N * SS; Y, X = np.mgrid[0:n, 0:n]; X = (X + .5) / n * 2 - 1; Y = 1 - (Y + .5) / n * 2
def noise(f): a = R.normal(size=(f, f)); z = zoom(np.pad(a, 2, mode='wrap'), n / f, order=3); o = (len(z) - n) // 2; z = z[o:o + n, o:o + n]; return z / z.std()
def field(drops):
    """round drops that run together where they touch: the sum of soft balls, cut at one height. a drop: x y radius, stretched by s along angle a"""
    F = np.zeros((n, n))
    for x, y, r, s, a in drops:
        c, d = np.cos(a), np.sin(a); u = (X - x) * c + (Y - y) * d; v = -(X - x) * d + (Y - y) * c; F += np.exp(-1.6 * ((u / s) ** 2 + v ** 2) / r ** 2)
    return F > np.exp(-1.6)
def body(r0, rough, lobes): a = np.arctan2(Y, X); q = np.hypot(X, Y); e = sum(R.normal() * .5 / k ** .8 * np.cos(k * a + R.uniform(0, 7)) for k in lobes); return q < r0 * (1 + rough * e)
def spray(m, near, far, size, cone=np.pi, to=0, thin=1.6):
    """drops thrown outwards: the further, the smaller and the more drawn out along their way"""
    L = []
    for _ in range(m): a = to + (R.uniform(-1, 1) if cone > 3 else R.normal() * .5) * cone; u = R.uniform() ** 1.5; q = near + (far - near) * u; r = size * (.25 + R.uniform() ** 2.5 * 1.1) * (1 - .55 * u); L.append((np.cos(a) * q, np.sin(a) * q, r, 1 + R.uniform(.1, thin) * (.4 + u), a))
    return L
def fingers(m, r0, l, w, cone=np.pi, to=0):
    """short tongues at the rim that end in a bead"""
    L = []
    for i in range(m):
        a = to + (i + R.uniform(-.35, .35)) / m * 2 * cone - cone; q = l * R.uniform(.25, 1); k = 5
        for j in range(k): u = j / (k - 1); L.append((np.cos(a) * (r0 + q * u), np.sin(a) * (r0 + q * u), w * (1 - .62 * u), 1.5, a))
        if R.uniform() < .5: L.append((np.cos(a) * (r0 + q * 1.06), np.sin(a) * (r0 + q * 1.06), w * R.uniform(.5, .8), 1.2, a))
    return L
def splash():
    """a heavy drop, or several that fell together: a lobed body, a few tongues of very unequal length, and most of the spray to one or two sides"""
    L = [(R.normal() * .11, R.normal() * .11, R.uniform(.10, .19), R.uniform(1, 1.5), R.uniform(0, 3)) for _ in range(5)]; t = R.uniform(0, 6.28, 2); m = field(L); k = [f for f in fingers(11, .20, .17, .040) if R.uniform() < .8]
    return m | field(k) | field(spray(14, .3, .9, .050)) | field(spray(18, .3, .95, .042, .5, t[0], 2)) | field(spray(12, .3, .8, .036, .4, t[1], 2))
def thrown():
    """from the side: many drops, each drawn out the way it flew, the heavy ones first, fine ones far ahead"""
    up = np.pi / 2; L = []
    for i in range(R.integers(9, 15)): u = R.uniform() ** 1.3; x = R.normal() * (.07 + .2 * u); a = up - x * .5; L.append((x, -.75 + 1.35 * u, R.uniform(.03, .105) * (1.15 - .6 * u), R.uniform(1.6, 2.9), a))
    T = [(x + np.cos(a) * r * s * k, y + np.sin(a) * r * s * k, r * (.62 - .15 * k), 1.9, a) for x, y, r, s, a in L if r > .05 for k in (.9, 1.5)]; f = [(x * .9, y - .75, r, s * 1.6, a) for x, y, r, s, a in spray(40, .2, 1.65, .026, .42, up, 2.4)]; return field(L) | field(T) | field(f)
def drips(): L = []; [L.append((R.uniform(-.72, .72), R.uniform(-.72, .72), R.uniform(.035, .15) * R.uniform(.5, 1), R.uniform(1, 1.35), R.uniform(0, 7))) for _ in range(R.integers(7, 13))]; m = field(L); [L.append((x + R.normal() * r * 1.5, y + R.normal() * r * 1.5, r * .16, 1.2, 0)) for x, y, r, *_ in list(L) for _ in range(4)]; return m | field(L)
def pool(): a = noise(5) * .10 + noise(11) * .035; q = np.hypot(X * R.uniform(.9, 1.1), Y); return (q + a < .56) | field([(np.cos(t) * .45, np.sin(t) * .45, R.uniform(.14, .26), R.uniform(1, 1.7), t) for t in R.uniform(0, 6.28, 5)])
def pack(m, reach):
    m = m & (np.maximum(abs(X), abs(Y)) < .965); i, o = edt(m), edt(~m); d = np.where(m, i - .5, .5 - o) / n * 2; big = np.clip(i / n * 2 / .10, 0, 1); h = np.sqrt(1 - (1 - big) ** 2); h *= .62 + .38 * np.clip(i / n * 2 / .22, 0, 1); rim = np.exp(-((i / n * 2 - .035) / .03) ** 2) * m * .18; h = blur(np.clip(h * .85 + rim, 0, 1) * m, 3)
    f = lambda a: a.reshape(N, SS, N, SS).mean((1, 3)); return np.stack([np.clip(.5 + f(d) / reach * .5, 0, 1), f(h)], -1)
def crater():
    """where something heavy came down: the earth pressed in and dark in the middle, a broken rim, and soil thrown outwards in tongues, clods and crumbs. No lines: cracks drawn on a road look like a web"""
    r = np.hypot(X, Y); a = np.arctan2(Y, X); m = 1024; ray = np.zeros(m)
    for k in range(1, 90): ray += R.normal() / (1 + (k / 14) ** 1.2) * np.cos(k * np.linspace(0, 2 * np.pi, m, False) + R.uniform(0, 7))
    ray = (ray - ray.mean()) / ray.std(); ray = ray[((a + np.pi) / (2 * np.pi) * m).astype(int) % m]; grain = noise(90) * .5 + noise(200) * .5; lump = noise(22); pit = np.clip((.20 + .035 * lump + .025 * noise(7) - r) / .09, 0, 1); rim = np.exp(-((r - .25 - .03 * lump) / .05) ** 2)
    far = .46 + .17 * ray; thrown = np.clip((far - r) / .30, 0, 1) * np.clip(.50 + .22 * ray + .34 * grain + .18 * lump, 0, 1) * np.clip((r - .12) / .12, 0, 1); bits = field([(np.cos(t) * q, np.sin(t) * q, R.uniform(.004, .017) * (1.25 - q), R.uniform(1, 1.7), t) for t, q in zip(R.uniform(0, 6.28, 150), R.uniform(.2, 1, 150) ** .8 * .93)]) * 1.
    dark = np.clip(pit * (.72 + .18 * grain) + rim * np.clip(grain * .45, 0, 1) * .6 + blur(bits, 1.2) * .8, 0, 1); loose = np.clip(np.maximum(thrown, rim * (.7 + .25 * grain)), 0, 1) * (r < .97); f = lambda a: a.reshape(N, SS, N, SS).mean((1, 3)); return np.stack([f(dark), f(loose)], -1)
def sheet(C, k, name): A = np.zeros((N * k, N * k, 3)); [A.__setitem__((slice(i // k * N, (i // k + 1) * N), slice(i % k * N, (i % k + 1) * N), slice(0, 2)), c) for i, c in enumerate(C)]; Image.fromarray((A * 255 + .5).astype('u1')).save(f'{sys.argv[1]}/{name}.webp', quality=92, method=6)
if __name__ == '__main__':
    sheet([pack(f(), .16) for f in (splash, thrown, drips) for _ in range(4)] + [pack(pool(), .5) for _ in range(4)], 4, 'blood'); sheet([crater() for _ in range(4)], 2, 'broken')
