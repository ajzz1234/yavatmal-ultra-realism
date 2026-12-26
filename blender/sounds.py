"""The sound bank of both games: aaa/assets/snd/bank.bin (mp3 pieces one after the other) and bank.json (where each lies, how long, how loud).
Made from public-domain recordings (CC0, Freesound clips as collected in FSD50K; the list with authors is written to CREDITS.txt) and, for engines, horns of lorries,
ricochets and the interface, from sounds computed here. Run: python blender/sounds.py <folder with <id>.wav> <cc0.json>"""
import sys, os, json, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy import signal
SR = 44100; RAW, CC0 = sys.argv[1], json.load(open(sys.argv[2])); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'aaa', 'assets', 'snd'); rng = np.random.default_rng(7); USED = set(); BANK = {}; cache = {}
def raw(i, ch=1):
    USED.add(str(i)); k = (i, ch)
    if k not in cache:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{RAW}/{i}.wav', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True); x = np.frombuffer(r.stdout, np.float32).astype(np.float64); cache[k] = x if ch == 1 else x.reshape(-1, ch)
    return cache[k]
def cut(i, a=0, b=None, ch=1): x = raw(i, ch); return x[int(a * SR):None if b is None else int(b * SR)].copy()
def flt(x, kind, f, n=2): return signal.sosfilt(signal.butter(n, f, kind, fs=SR, output='sos'), x, axis=0)
hp = lambda x, f, n=2: flt(x, 'highpass', f, n); lp = lambda x, f, n=2: flt(x, 'lowpass', f, n); bp = lambda x, a, b, n=2: flt(x, 'bandpass', [a, b], n)
def shelf(x, f, db, high=False):
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; c = np.cos(w); al = np.sin(w) / 2 * np.sqrt(2); s = 2 * np.sqrt(A) * al; k = -1 if high else 1
    b = [A * ((A + 1) - k * (A - 1) * c + s), k * 2 * A * ((A - 1) - k * (A + 1) * c), A * ((A + 1) - k * (A - 1) * c - s)]; a = [(A + 1) + k * (A - 1) * c + s, -k * 2 * ((A - 1) + k * (A + 1) * c), (A + 1) + k * (A - 1) * c - s]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)
def fade(x, a=.002, b=.05): n, m = int(a * SR), int(b * SR); x = x.copy(); w = np.ones(len(x)); w[:n] = np.linspace(0, 1, n) if n else 1; w[len(x) - m:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, m)); return x * (w if x.ndim == 1 else w[:, None])
def onset(x, thr=.12, pre=.004): e = np.abs(x); k = int(np.argmax(e > thr * e.max())); return x[max(0, k - int(pre * SR)):]
def hits(i, n, length, gap=.18, thr=.25, a=0, b=None, pre=.006):
    "the n loudest separate events of a recording"
    x = cut(i, a, b); h = int(.005 * SR); e = np.sqrt((x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1)); r = e / (np.convolve(e, np.ones(12) / 12, 'same') + 1e-4) * e; got = []
    for k in np.argsort(-r):
        if e[k] < thr * e.max(): continue
        j = k
        while j > 0 and e[j - 1] > .2 * e[k] and k - j < 8: j -= 1
        if all(abs(j - g) * .005 > gap for g in got) and j * h + int(length * .6 * SR) < len(x): got.append(j)
        if len(got) == n: break
    return [x[max(0, g * h - int(pre * SR)):g * h + int(length * SR)] for g in sorted(got)]
def speed(x, r): n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), x if r <= 1 else lp(x, SR / 2.2 / r, 6))
def add(*L):
    "layers: (sound, gain, seconds later)"
    n = max(int(t * SR) + len(x) for x, g, t in L); o = np.zeros(n)
    for x, g, t in L: k = int(t * SR); o[k:k + len(x)] += x * g / (np.abs(x).max() + 1e-9)
    return o
def sat(x, k=1.5): x = x / (np.abs(x).max() + 1e-9); return np.tanh(x * k) / np.tanh(k)
env = lambda n, tau: np.exp(-np.arange(n) / SR / tau)
def thump(f0, f1, length, tau): n = int(length * SR); f = f1 + (f0 - f1) * np.exp(-np.arange(n) / SR / (tau * .4)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, tau)
def noise(length, tau=None): n = int(length * SR); x = rng.standard_normal(n); return x if tau is None else x * env(n, tau)
def modes(length, L): n = int(length * SR); t = np.arange(n) / SR; return sum(g * np.sin(2 * np.pi * f * t + rng.random() * 6.28) * np.exp(-t / d) for f, g, d in L)
def expand(x, floor_db=-42):      # quieten what lies under the sound itself (hiss, room)
    e = np.sqrt(signal.lfilter([1 - .998], [1, -.998], (x if x.ndim == 1 else x.mean(1)) ** 2)); t = e.max() * 10 ** (floor_db / 20); g = np.clip(e / (t * 3), 0, 1) ** 1.5; g = signal.filtfilt([1 - .995], [1, -.995], g); return x * (g if x.ndim == 1 else g[:, None])
def loop(x, xf=.25):      # the end runs into the beginning
    X = int(min(xf * SR, len(x) * .3)); L = len(x) - X; o = x[:L].copy(); t = np.linspace(0, 1, X); w = np.sqrt(t); v = np.sqrt(1 - t)
    if x.ndim > 1: w = w[:, None]; v = v[:, None]
    o[:X] = x[:X] * w + x[L:L + X] * v; return o
def put(name, xs, level=-16, kbps=72, lo=False):
    "level: loudest tenth of a second, dB below full; variants become name_1, name_2 ..."
    xs = xs if isinstance(xs, list) else [xs]
    for i, x in enumerate(xs):
        m = x if x.ndim == 1 else x.mean(1); h = int(.1 * SR); p = np.convolve(m ** 2, np.ones(h) / h, 'same').max() if len(m) > h else (m ** 2).mean(); x = x * 10 ** (level / 20) / np.sqrt(p + 1e-12); q = np.abs(x).max()
        if q > .92: x = np.where(np.abs(x) > .6, np.sign(x) * (.6 + .36 * np.tanh((np.abs(x) - .6) / .36)), x)
        BANK[name if len(xs) == 1 else f'{name}_{i + 1}'] = (x, kbps)
trim = lambda x, s, out=.08, thr=.12: fade(onset(x, thr)[:int(s * SR)], .001, min(out, s * .5))

# ---------- guns: the recorded shot, a low push under it, a crisp edge on top
def shot(x, s, push=.5, f=(120, 44), edge=0.0, tau=.09): x = trim(x, s, s * .55); return sat(add((shelf(x, 160, 3), 1, 0), (thump(f[0], f[1], min(s, .5), tau), push, .001), (hp(noise(.02, .004), 3500), edge + .001, 0)), 1.7)
def guns():
    put('gun_pistol', [shot(cut(371440), 1.0), shot(cut(391328), .95), shot(cut(346537, .45), 1.0, .3), shot(cut(395789), 1.1, .3), shot(cut(217805), 1.0)], -13)
    put('gun_katta', [shot(cut(49512, 0, 2), 1.3, .8, (100, 38), .15), shot(cut(49512, 7.9), 1.0, .8, (105, 40), .15), shot(cut(346905, .4, 2), 1.2, .9, (95, 38), .2)], -12)
    put('gun_rifle', [shot(cut(i), .75, .55, (130, 48), .1, .06) for i in (162397, 162398, 162403)] + [shot(cut(432366), .9, .3)], -13)
    H = hits(184418, 3, 1.6, .8); put('gun_shotgun', [shot(h, 1.4, .8, (90, 36), .15, .13) for h in H], -11)
    put('gun_heavy', [shot(cut(160355, .78, 1.7), .7, .8, (95, 38), .1), shot(cut(67585), .34, .7, (110, 42), .1), shot(cut(67576, .02), .36, .8, (100, 40), .1)], -12)
    far = lp(hp(cut(368805, .0, 1.4), 70), 1400); put('gun_far', [trim(far, 1.2, .8), trim(speed(lp(cut(182790, 0, 1.6), 1100), .85), 1.4, .9)], -17)
    put('cannon', [sat(add((trim(cut(187767), 3.4, 2.4), 1, 0), (thump(75, 24, 1.4, .34), 1.1, 0), (trim(cut(162455), 2.4, 1.6), .7, .003)), 1.8)], -10)
    j = cut(387924, 2, 4.2); n = len(j); t = np.arange(n) / SR; wh = bp(j, 250, 5000) * np.minimum(1, t / .03) * np.exp(-t / .55); put('rocket', sat(add((wh, 1, 0), (thump(110, 40, .5, .12), .9, 0), (hp(noise(.5, .09), 900), .5, 0)), 1.6), -13)
    put('rocket_fly', loop(bp(cut(387924, 5, 8), 180, 3800)), -20)
    put('shell', [trim(hp(h, 1500), .5, .2) for h in hits(337233, 5, .6, .6)], -24)
    put('reload', [trim(hp(cut(149177, .78), 300), .7, .1, .2)], -20); put('pump', [trim(hp(cut(266105, .88), 250), .3, .06, .2)], -19)
    clk = lambda f: add((hp(noise(.05, .003), 1800), 1, 0), (modes(.09, [(f, 1, .012), (f * 1.83, .7, .008), (f * 2.9, .5, .005)]), .8, 0), (hp(noise(.05, .003), 2400), .7, .028)); put('click', [clk(1700), clk(2300)], -23)
    d = [add((trim(cut(267341), .3, .15), 1, 0), (bp(noise(.35, .06), 300, 2600), .8, 0), (hp(noise(.5, .12), 2500), .25, .02)), add((bp(noise(.3, .04), 200, 1800), 1, 0), (thump(160, 70, .12, .03), .8, 0), (hits(398778, 1, .3)[0], .4, .03))]; put('hit_wall', [fade(q, .0005, .1) for q in d], -18)
    def ric(f0, f1, s): n = int(s * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t / (s * .45)); ph = 2 * np.pi * np.cumsum(f * (1 + .012 * np.sin(2 * np.pi * 34 * t))) / SR; return add(((np.sin(ph) + .4 * np.sin(2.02 * ph) + .5 * bp(rng.standard_normal(n), 2000, 6000)) * np.exp(-t / (s * .3)) * np.minimum(1, t / .004), .7, 0), (hp(noise(.03, .004), 2500), 1, 0))
    put('ricochet', [fade(ric(5200, 1900, .5), .0005, .15), fade(ric(3900, 1500, .65), .0005, .2), fade(ric(6100, 2600, .42), .0005, .12)], -22)
    put('hit_metal', [fade(add((modes(.35, [(f * k, g, d) for f, g, d in [(740, 1, .05), (1310, .8, .06), (2270, .7, .04), (3480, .6, .03), (5120, .4, .02)]]), .8, 0), (hp(noise(.05, .006), 1200), 1, 0), (trim(cut(164220, .2), .25), .5, 0)), .0005, .15) for k in (1, 1.27, .82)], -19)

# ---------- explosions
def booms():
    def B(main, more, s, low): return fade(sat(add((trim(main, s, s * .6, .2), 1, 0), (thump(68, 22, 1.8, .42), low, 0), (lp(more, 5200), .55 * np.abs(more).max() / .5 if np.abs(more).max() < .5 else .3, .16)), 2.0), .001, s * .5)
    deb = hp(cut(367622, 1.6, 5.0), 500); put('boom', [B(cut(366088), deb * .3, 4.6, .5), B(cut(74892, 1.62), deb * .25, 4.6, .3), B(add((cut(353928, .25), 1, 0), (lp(cut(74892, 1.62, 5), 1800), .7, 0)), deb * .2, 4.4, .6), B(add((cut(245372, .1), .8, 0), (cut(366088), .8, .01)), deb * .25, 4.2, .7)], -9, 80)
    put('boom_far', [fade(lp(trim(cut(366088), 4, 2.5), 260, 3), .01, 2), fade(lp(trim(cut(353928), 4, 2.5), 330, 3), .01, 2)], -14, 56)
    put('debris', [trim(deb, 2.4, 1.4), trim(hp(cut(420356, .4), 300), 1.6, .8)], -22)
    put('fire', loop(cut(387924, 8, 13)), -20, 56)

# ---------- metal, glass, wood: what breaks
def crashes():
    low = lambda s=.5: thump(92, 34, s, .11); crush = [cut(398981), cut(398982)]
    put('crash_small', [trim(add((cut(164219, .14), 1, 0), (speed(crush[0], .7), .35, .01)), .45, .2), trim(add((cut(164220, .21), 1, 0), (speed(crush[1], .8), .35, .01)), .45, .2), trim(add((hp(cut(209772, .33, .9), 200), 1, 0), (crush[0], .3, .02)), .5, .3)], -17)
    m = [add((trim(cut(420356), 1.1, .6), 1, 0), (low(), .7, 0), (speed(crush[0], .55), .4, .04)), add((trim(cut(209772, .3), 1.3, .8), 1, 0), (low(), .4, 0), (trim(hp(cut(367624, .3), 700), .7, .4), .5, .03)), add((trim(speed(cut(367624, .1), 1.18), .9, .5), 1, 0), (low(), .6, 0), (speed(crush[1], .5), .4, .06))]; put('crash_mid', [fade(sat(q, 1.6), .001, .2) for q in m], -14)
    g = [hp(trim(cut(i), .9, .5), 900) for i in (249873, 371786, 199906)]
    h = [add((trim(cut(367624, .08), 1.1, .5), 1, 0), (low(.8), 1, 0), (trim(cut(136727), 1.8, 1.4), .55, .005), (g[0], .35, .07), (speed(crush[0], .45), .4, .12)), add((trim(cut(136727), 1.7, 1.2), .8, 0), (trim(speed(cut(420356), .82), 1.6, 1), 1, .004), (low(.8), .9, 0), (g[1], .4, .05), (cut(164219, .14), .5, .22)), add((trim(speed(cut(209772, .33), .8), 1.9, 1.2), 1, 0), (trim(speed(cut(367624, .1), .85), 1.3, .7), .9, .01), (low(.8), 1, 0), (g[2], .3, .09), (cut(164220, .2), .45, .3))]
    put('crash_big', [fade(sat(q, 2.1), .001, .5) for q in h], -10)
    put('glass', [trim(cut(249873), 1.3, .7), trim(cut(371091), 1.0, .4), trim(cut(371093, .1), 1.1, .5), trim(cut(199906), 1.5, .8), trim(cut(163364, 3.8, 5.2), 1.2, .5), trim(cut(273647, .55), 1.4, .8)], -18)
    put('wood', [trim(cut(104003, .2), .9, .6), trim(add((cut(164472, .15), .8, 0), (cut(349264, .4), 1, .01)), .6, .3), trim(add((cut(386224), 1, 0), (cut(349264, .42), .7, .03)), .6, .3)], -16)
    put('plastic', [trim(add((hp(cut(427390, .15), 70), 1, 0), (hp(noise(.12, .02), 900), .25, 0)), .5, .3), trim(speed(hp(cut(427390, .4), 80), 1.3), .4, .2)], -18); put('pot', [trim(cut(214336), 1.4, .8), trim(speed(cut(214336), 1.15), 1.2, .7)], -17)
    tin = lambda k: add((modes(.8, [(210 * k, 1, .16), (333 * k, .9, .14), (512 * k, .8, .11), (790 * k, .7, .09), (1240 * k, .6, .07), (2030 * k, .5, .05), (3190 * k, .35, .03)]), 1, 0), (hp(noise(.08, .008), 800), .8, 0), (hp(cut(257938, .08), 200), .6, 0)); put('tin', [fade(tin(1), .0005, .3), fade(tin(1.32), .0005, .3), fade(tin(.78), .0005, .3)], -18)
    put('scrape', loop(hp(cut(278138, .2, 3.6), 220), .4), -18); sq = cut(104026, .32, 1.62); put('skid', loop(shelf(hp(sq, 260), 5200, -5, True), .35), -17); q = speed(cut(104026, .30, 1.72), .84); put('skid_hard', loop(shelf(hp(add((q, 1, 0), (speed(cut(104026, .5, 1.72), 1.12), .45, 0)), 220), 5600, -6, True), .4), -17)
    put('skid_dirt', loop(hp(add((bp(cut(152657, 1.15, 2.6), 180, 6000), 1, 0), (hp(cut(398778, 1, 2.4), 700), .5, 0)), 120), .35), -18)
    n = noise(3.2); put('road', loop(add((lp(hp(n, 60), 700), 1, 0), (bp(noise(3.2), 700, 2600), .22, 0)), .6), -20, 48); w = noise(4.5); t = np.arange(len(w)) / SR; put('wind', loop(bp(w, 220, 1500) * (.7 + .3 * np.sin(2 * np.pi * t / 4.5 * 2)) + .4 * lp(w, 240), .8), -20, 48)

# ---------- blows, falls, steps
def body():
    sm = hits(413292, 5, .22, .7); th = [cut(346692, .5), cut(346693, .82), cut(346694, .5), cut(346695, .62)]
    put('punch', [fade(sat(add((trim(lp(hp(s, 140), 6500), .16, .1), .75, 0), (thump(150, 62, .16, .04), 1, 0), (trim(th[i % 4], .3), .7, .004)), 1.8), .0005, .08) for i, s in enumerate(sm)], -14)
    put('fall', [trim(add((x, 1, 0), (hp(cut(223154, .08), 300), .3, .03)), .6, .3) for x in th], -16)
    put('swing', [trim(hp(cut(i), 150), .4, .2, .3) for i in (391952, 389690, 395264, 395265)], -22); put('stab', [trim(h, .4, .2) for h in hits(259559, 3, .45, .5)], -18)
    put('bat', [fade(sat(add((trim(cut(386224), .2, .1), 1, 0), (thump(190, 80, .14, .035), .9, 0), (trim(sm[i], .15), .4, 0)), 1.5), .0005, .05) for i in range(3)], -14)
    st = lambda L, f=70, s=.3: [trim(expand(hp(x, f)), s, .14, .3) for x in L]
    put('step_road', st(hits(431902, 4, .32, .3, .3), 90) + st([cut(166509), cut(422756, .02), cut(422762, .01)], 80), -21)
    put('step_dirt', st([cut(166510), cut(223154, .02)]) + st(hits(353799, 5, .34, .5, .3), 90), -22); put('step_grit', st(hits(398778, 6, .3, .25, .3), 120), -22); put('step_wet', st(hits(404472, 6, .32, .3, .3), 100), -21)
    put('step_metal', st([cut(421134)] + hits(422687, 3, .3, .2, .3), 80), -21)

# ---------- engines: single firing strokes cut out of a recorded idle, set down again at any speed. The exhaust keeps its voice, the revs change
def strokes(i, a, b, f0, n, tail=1.9, drop=60):
    x = hp(cut(i, a, b), 38, 3); per = SR / f0; e = np.abs(lp(np.abs(lp(x, 900)), 160)); G = []; k = int(per); L = int(per * tail)
    while k + 2 * L < len(x): w = e[k:k + int(per * 1.15)]; p = k + int(np.argmax(w)); s = max(0, p - int(.22 * per)); g = x[s:s + L].copy(); m = int(.18 * per); g[:m] *= .5 - .5 * np.cos(np.linspace(0, np.pi, m)); g[m:] *= np.cos(np.linspace(0, np.pi / 2, L - m)) ** 1.3; G.append(g / (np.sqrt((g ** 2).mean()) + 1e-9)); k = s + int(per * .86)
    keep = sorted(range(len(G)), key=lambda i: np.abs(np.log(np.abs(G[i]).max())))[:n]; return [G[i] for i in sorted(keep)]
def engine(G, f, cyl, secs=1.15, rough=.05, hiss=.12, bright=0., drive=1.6, sub=.0, order=False):
    "f: firings a second; cyl: how many different cylinders take turns (each fires a little differently: that is the growl under the note)"
    nf = max(cyl, int(round(secs * f / cyl)) * cyl); per = SR / f; N = int(round(nf * per)); o = np.zeros(N); w = 1 + rng.normal(0, rough * 1.6, cyl); d = rng.normal(0, rough * .10, cyl)
    for k in range(nf):
        g = G[rng.integers(len(G)) if not order else k % len(G)]; p = int((k + d[k % cyl] + rng.normal(0, rough * .05)) * per) % N; a = w[k % cyl] * (1 + rng.normal(0, rough)); m = min(len(g), N); q = np.arange(p, p + m) % N; np.add.at(o, q, g[:m] * a)
    o /= np.sqrt((o ** 2).mean()); t = np.arange(N) / SR; ph = (t * f) % 1; X = np.fft.rfft(rng.standard_normal(N)); F = np.fft.rfftfreq(N, 1 / SR); X *= np.exp(-((np.log(np.maximum(F, 1) / (900 + 9 * f))) ** 2) / .9); air = np.fft.irfft(X, N); air /= np.sqrt((air ** 2).mean()); o += air * hiss * (.45 + 1.1 * np.exp(-ph * 4))
    if sub: o += sub * np.sin(2 * np.pi * f * t) + sub * .6 * np.sin(np.pi * f * t * (2 / cyl if cyl > 1 else 1) * (cyl // 2 if cyl > 1 else 1))
    # filters that run round the loop, so that its ends meet
    Y = np.fft.rfft(o); H = 1 / np.sqrt(1 + (32 / np.maximum(F, 1)) ** 6) * (1 + (np.maximum(F, 1) / 1500)) ** bright; o = np.fft.irfft(Y * H, N); o /= np.sqrt((o ** 2).mean()); return np.tanh(o * drive * .33) / (drive * .33)
def engines():
    car = strokes(386792, .3, 8.4, 30.2, 60); die = strokes(186935, .2, 6, 28.5, 40); bus = strokes(54909, .3, 11, 20.2, 60); jaw = strokes(378339, .2, 7.4, 42.6, 60, 2.2); one = strokes(274962, 9, 20, 20, 30, 1.7); jhi = strokes(378338, 4.5, 6.2, 84, 90, 1.8); bik = strokes(388080, .5, 8, 90, 120, 1.6); jlo = strokes(378339, .2, 7.4, 42.6, 60, 1.6)
    L1 = [speed(g, 1.35) for g in strokes(274962, 9, 20, 20, 30, 1.3)]
    E = {'car': (car, 4, [28, 52, 88, 135, 200], dict(rough=.05, hiss=.10, drive=1.4)), 'jeep': (die, 4, [26, 46, 76, 118, 160], dict(rough=.09, hiss=.16, drive=2.0, sub=.25)), 'truck': (bus, 6, [22, 40, 66, 100], dict(rough=.10, hiss=.20, drive=2.0, sub=.35)),
         'rx': (jaw, 1, [23, 42, 72, 108, 145], dict(rough=.10, hiss=.22, drive=2.2)), 'auto': (L1, 1, [17, 31, 52, 80], dict(rough=.12, hiss=.18, drive=1.9)), 'tank': ([speed(g, .8) for g in bus], 12, [30, 52, 84], dict(rough=.16, hiss=.3, drive=2.4, sub=.5))}
    for n, (G, cyl, fs, kw) in E.items():
        for i, f in enumerate(fs):
            G = {'rx': (jaw, jhi, bik, jlo, jhi), 'auto': (L1, L1, L1, [speed(g, .8) for g in jlo])}.get(n, [G] * 9)[i]; kw = {**kw, **(dict(order=True, rough=.05, hiss=.08, drive=.8) if n in ('rx', 'auto') and i else {})}; put(f'eng_{n}_{i + 1}', engine(G, f, cyl, bright=.10 * i, **{**kw, 'rough': kw['rough'] * (fs[0] / f) ** .7, 'hiss': kw['hiss'] * (fs[0] / f) ** .5}), -17, 80); BANK[f'eng_{n}_{i + 1}'] += (f,)
    put('eng_idle_car', loop(hp(cut(386792, .2, 4.2), 35), .3), -18, 80); put('eng_idle_truck', loop(hp(cut(54909, .3, 5.5), 30), .4), -18, 80); put('eng_idle_rx', loop(hp(cut(378339, .3, 4.3), 40), .3), -18, 80)
    put('start_car', [trim(cut(410140), 2.0, .5, .05), trim(cut(410135), 2.0, .5, .05)], -16); put('start_truck', trim(cut(405062), 2.6, .5, .05), -16); put('door', [trim(cut(242815, 3.5), .8, .3, .2), trim(cut(379916, 3.6), 1.0, .5, .3)], -17)
    put('rotor', loop(cut(187678, .3, 5.3), .4), -15, 80); r = cut(184412, .2, 5.8); put('rotor_far', loop(lp(r, 900), .4), -17, 56)
    cl = np.zeros(int(1.2 * SR))
    for k in range(12): a = int((k + rng.normal(0, .06)) * .1 * SR) % len(cl); h = modes(.12, [(320 * (1 + .1 * rng.random()), 1, .02), (870, .8, .015), (1900, .6, .01), (3300, .3, .006)]) + .8 * noise(.12, .01); q = np.arange(a, a + len(h)) % len(cl); np.add.at(cl, q, h * (.7 + .5 * rng.random()))
    put('tracks', bp(cl, 150, 5000), -20)

def horns():
    x = cut(322130, 2.62); put('horn_car', [trim(cut(66586, 0, .5), .42, .06), trim(cut(254678, .3, 1.2), .7, .08), trim(speed(cut(379034, 1.2, 2.2), .9), .6, .08), trim(speed(cut(66586, 0, .5), .88), .45, .06)], -16)
    def honk(fs, s, bright): n = int(s * SR); t = np.arange(n) / SR; o = sum(signal.sawtooth(2 * np.pi * f * t * (1 + .002 * np.sin(2 * np.pi * 5.3 * t)) + p) for p, f in enumerate(fs)); o = np.tanh(bp(o, 180, bright) * 1.6); return fade(o * np.minimum(1, t / .03), .012, .09)
    H = lambda i, a, b, k, s: trim(speed(cut(i, a, b), k), s, .07); two = lambda q, gap=.07: np.concatenate([q, np.zeros(int(gap * SR)), q])
    put('horn_truck', [fade(sat(add((H(322130, 2.62, None, .74, 1.0), 1, 0), (H(254678, .3, 1.2, .8, .95), .7, .01)), 1.5), .01, .1), fade(sat(add((H(322130, 2.62, None, .8, .5), 1, 0), (H(66586, 0, .5, .75, .5), .7, 0)), 1.5), .01, .1)], -14)
    put('horn_auto', [H(66586, 0, .5, 1.45, .3), two(H(66586, 0, .5, 1.38, .15))], -18); put('horn_bike', [H(254678, .3, 1.2, 1.5, .26), two(H(379034, 1.2, 2.2, 1.35, .13), .06)], -19)
    put('bell_cycle', [trim(cut(78970), 1.2, .8), trim(cut(168709), 1.0, .6)], -21)

def beasts():
    put('cow', [trim(expand(cut(i)), 2.2, .3, .15) for i in (233128, 233127, 233130, 233133)], -17); g = hits(200333, 3, 1.0, 1.0); put('goat', [trim(cut(188182), .8, .1)] + [trim(expand(x), .9, .2) for x in g], -19)
    put('dog', [trim(expand(x), .5, .15) for x in hits(364662, 4, .55, .8)] + [trim(expand(cut(328729, .1, 1.0)), .7, .2)], -17); put('crow', [trim(speed(hp(cut(54973), 300), k), .5, .1) for k in (1, .92, 1.09)] + [trim(expand(hp(x, 300)), .8, .2) for x in hits(391841, 1, .9, 1.5)], -21); put('rooster', trim(expand(cut(371216)), 2.2, .3), -20)

def air():
    m = cut(221639, .1, 17.3, 2); put('amb_city', loop(shelf(hp(m, 70), 140, -3), 2.2), -20, 72); c = cut(395207, .5, 9.5, 2) if len(raw(395207)) > 10 * SR else cut(159727, .2, 9, 2); put('amb_night', loop(hp(c, 900), 1.2), -26, 56)
    w = cut(380941, 6, 16, 2); put('amb_wind', loop(shelf(hp(w, 60), 3000, -4, True), 1.5), -23, 56); r = cut(329760, .3, 11.4, 2); put('amb_rain', loop(shelf(hp(r, 120), 2500, 7, True), 1.2), -19, 72)
    put('thunder', [fade(shelf(cut(253763, .6, 9), 90, 4), .05, 4), fade(cut(198496, 5.2, 14), .3, 4), fade(sat(add((lp(cut(74892, 1.6, 9), 2600), 1, 0), (hp(cut(253763, 1, 5), 200), .4, .1)), 1.4), .004, 4)], -13, 56); put('temple', fade(hp(cut(271626, .2, 7.3), 250), .4, 2.5), -24, 64)

# ---------- the interface: struck wood and glass, no beeps
def ui():
    bar = lambda f, d=.18, k=1.: modes(d * 5, [(f, 1, d), (f * 3.93, .28 * k, d * .35), (f * 9.2, .10 * k, d * .12)]) * np.minimum(1, np.arange(int(d * 5 * SR)) / (.0012 * SR)); low = lambda x: lp(x, 7000)
    put('ui_tick', fade(add((bar(1150, .018), 1, 0), (hp(noise(.02, .002), 3000), .25, 0)), .0005, .02), -27); put('ui_ok', fade(low(add((bar(659, .10), .8, 0), (bar(988, .16), 1, .07))), .0005, .1), -23); put('ui_no', fade(low(add((bar(330, .10), 1, 0), (bar(247, .14), 1, .09))), .0005, .1), -22)
    put('ui_cash', trim(add((cut(63524), .8, 0), (bar(1319, .16), .5, .02), (bar(1976, .2), .5, .09)), .9, .4), -21); ch = [(392, 0), (494, .07), (587, .14), (784, .22), (1175, .30)]
    put('ui_win', fade(add(*[(bar(f, .5), 1, t) for f, t in ch], (thump(98, 98, 1.6, .5), .8, 0), (hp(noise(1.6, .4), 5000), .10, .22)), .001, 1), -17); put('ui_lose', fade(add((bar(294, .5), 1, 0), (bar(233, .6), 1, .18), (bar(147, .8), 1, .40), (thump(58, 40, 1.6, .5), 1, .40)), .001, 1), -17)
    put('mark', fade(add((bar(1480, .03), 1, 0), (hp(noise(.02, .002), 4000), .5, 0)), .0005, .03), -23); put('mark_head', fade(add((bar(1976, .06), 1, 0), (bar(2960, .09), .8, .02), (hp(noise(.03, .003), 4000), .5, 0)), .0005, .1), -21)
    put('tick', fade(bar(784, .07), .0005, .05), -21); put('go', fade(add((bar(1175, .3), 1, 0), (bar(587, .3), .7, 0)), .0005, .3), -18); put('heart', fade(add((thump(70, 42, .25, .06), 1, 0), (thump(62, 38, .25, .06), .7, .24)), .002, .1), -15)
    n = noise(.5); t = np.arange(len(n)) / SR; put('tune', fade(bp(n, 600, 3800) * (.5 + .5 * np.sin(2 * np.pi * 7 * t) ** 2) * .6 + .5 * np.sin(2 * np.pi * np.cumsum(900 + 1300 * t) / SR) * np.exp(-t * 6), .01, .12), -25)
    # streets answer: housefronts at both sides, further ones, then a dull tail
    N = int(1.7 * SR); t = np.arange(N) / SR; ir = np.zeros((N, 2))
    for c in range(2):
        d = rng.standard_normal(N) * np.exp(-t / .27) * np.minimum(1, t / .035); d = lp(d, 2600) * .8 + lp(d, 700) * .9; ir[:, c] = d * .30
        for dist in rng.uniform(5, 62, 26): k = int(dist * 2 / 343 * SR); L = 260; h = rng.standard_normal(L) * np.hanning(L); ir[k:k + L, c] += lp(h, 6500 * np.exp(-dist / 45) + 500) * 2.4 / (1 + dist * .16) * (1 if rng.random() > .3 else .4)
    put('ir_street', fade(hp(ir, 110), .0001, .5), -12, 96)

def cycle():
    # the cycle: a chain running in its tin case (one push of the legs after the other), and the pawls of the freewheel, 40 to the second
    n = int(2.4 * SR); t = np.arange(n) / SR; w = .55 + .45 * np.cos(2 * np.pi * t / .6); tick = np.zeros(n + 2000); [tick.__setitem__(slice(k, k + 700), tick[k:k + 700] + noise(700 / SR, .0025)[:700] * (.5 + rng.random())) for k in range(0, n, int(SR / 26))]
    rattle = np.zeros(n + 9000); [rattle.__setitem__(slice(k, k + 5000), rattle[k:k + 5000] + modes(5000 / SR + 1e-4, [(1240, .5, .012), (2310, .35, .008), (3420, .2, .006)])[:5000] * rng.random() ** 2) for k in rng.integers(0, n, 16)]
    put('chain', loop(add((bp(noise(2.4), 260, 1500) * w, .30, 0), (bp(tick[:n], 1500, 6000) * w, .55, 0), (rattle[:n], .10, 0)), .3), -30)
    n = int(1.0 * SR); c = np.zeros(n + 3000); [c.__setitem__(slice(k, k + 900), c[k:k + 900] + modes(900 / SR + 1e-4, [(2650 + 90 * (i % 3), 1, .0022), (4900, .6, .0014), (7300, .35, .0009)])[:900] * (.8 + .35 * rng.random())) for i, k in enumerate(int(j * SR / 40) for j in range(40))]; put('freewheel', loop(c[:n], .05), -29)
    put('breath', [fade(bp(noise(.42), 500, 3200) * np.sin(np.pi * np.linspace(0, 1, int(.42 * SR))) ** 1.6 * (1 if i % 2 else .8), .02, .1) for i in range(2)], -34)

def garden():
    # pushing through a hedge: hundreds of leaves brushing past, each a tiny dry flick, thicker in the middle of the step, with a twig or two
    out = []
    for v in range(4):
        n = int(.62 * SR); x = np.zeros(n + 4000); env_ = lambda u: np.sin(np.pi * min(1, u * 1.15)) ** 1.3 * (.55 + .45 * np.sin(9 * u + v * 1.7) ** 2)
        for u in rng.random(520):
            if rng.random() > env_(u): continue
            k = int(u * n); m = int(rng.uniform(.002, .011) * SR); f = np.exp(rng.uniform(np.log(1500), np.log(8500))); g = noise(m / SR + 1e-4)[:m] * np.sin(2 * np.pi * f * np.arange(m) / SR + 6 * rng.random()) * np.hanning(m); x[k:k + m] += g * rng.random() ** 2 * (2600 / (f + 1800))
        x = x[:n]; bed = bp(noise(.62), 900, 6500) * np.array([env_(i / n) for i in range(n)]) * .10; y = x / np.abs(x).max() * .8 + bed / np.abs(bed).max() * .28
        for u in rng.uniform(.15, .7, 1 + v % 2): k = int(u * n); t = modes(.05, [(780 + 260 * rng.random(), 1, .006), (1900 + 400 * rng.random(), .7, .004), (3300, .4, .002)]); y[k:k + len(t)] += t[:n - k] * .20
        out.append(fade(lp(hp(y, 260), 9500), .02, .12))
    put('leaf', out, -24)
    # the steel rung of a ladder under a hand or a shoe: a short dull ring of the pipe on top of the shoe's own knock
    put('rung', [fade(add((modes(.34, [(412 * d, .7, .055), (1130 * d, .5, .040), (2210 * d, .32, .024), (3620 * d, .18, .014)]), .42, .002), (lp(noise(.03, .007), 2600), .8, 0), (thump(150, 80, .09, .025), .7, 0)), .0008, .1) for d in (1, 1.06, .94, 1.11)], -23)

def fair():
    # ---- the drums of a procession: two heads of a dhol (the deep one with a sliding pitch, the thin one a dry slap of a cane), the small tasha rolling on top, brass clappers; four bars of eight
    B = 60 / 132 / 2; n = int(32 * B * SR); T = np.zeros(n + SR)
    def low(g, slide=1.0): return add((thump(128 * slide, 74, .42, .15), 1, 0), (modes(.3, [(148, .5, .09), (211, .25, .05), (302, .15, .03)]), .5, 0), (lp(noise(.02, .005), 2400), .55, 0)) * g
    def high(g): return add((modes(.16, [(392, .9, .040), (611, .6, .028), (873, .45, .020), (1240, .3, .012)]), .7, 0), (bp(noise(.05, .010), 1500, 6500), .8, 0)) * g
    def tasha(g): return add((bp(noise(.05, .009), 2200, 9000), 1, 0), (modes(.05, [(905, .5, .012), (1370, .4, .009)]), .5, 0)) * g
    def brass(g): return hp(modes(.35, [(2950, .5, .09), (4310, .5, .07), (6120, .4, .05), (7900, .25, .03)]), 2000) * g
    def at(x, step, late=0): k = int((step * B + late) * SR) % n; T[k:k + len(x)] += x[:len(T) - k]
    for d in range(3):      # three drummers, never quite together
        for bar in range(4):
            for i, c in enumerate('D.tD.tDt' if bar < 3 else 'DtDtDDtt'):
                late = rng.normal(0, .006) + d * .004 + .004
                if c == 'D': at(low(rng.uniform(.8, 1.1), rng.uniform(.97, 1.05)), bar * 8 + i, late)
                if c in 't' or i % 2: at(high(rng.uniform(.35, .75) if c == 't' else rng.uniform(.12, .25)), bar * 8 + i, late)
    for i in range(64): at(tasha(.5 if i % 8 == 0 else .16 + .16 * (i % 2 == 0) + .3 * (i > 55)), i / 2, rng.normal(0, .003) + .003)
    for i in range(0, 32, 2): at(brass(.16 if i % 4 else .26), i, .004)
    T[:SR] += T[n:]; T = T[:n]; room = sum(np.roll(T, int(d * SR)) * g for d, g in ((.031, .22), (.057, .16), (.093, .10))); put('amb_dhol', [sat(T + lp(room, 3500), 1.5)], -17, 80)
    # ---- the two-tone siren of an official car, a policeman's whistle with its pea
    t = np.arange(int(1.6 * SR)) / SR; f = np.where((t % .8) < .4, 740., 988.); f = lp(np.pad(f, 400, mode='wrap'), 60)[400:-400]; ph = 2 * np.pi * np.cumsum(f) / SR; put('amb_siren', [bp(np.tanh(1.8 * np.sin(ph)) + .25 * np.sin(3 * ph), 380, 5200)], -20)
    def whistle(parts):
        out = []
        for on, off in parts: m = int(on * SR); t = np.arange(m) / SR; am = .62 + .38 * np.sin(2 * np.pi * 31 * t + 1.5 * np.sin(2 * np.pi * 7 * t)); e = np.clip(t / .012, 0, 1) * np.clip((on - t) / .03, 0, 1); f = 2780 + 90 * np.sin(2 * np.pi * 31 * t) + 60 * (1 - np.exp(-t / .05)); out += [(np.sin(2 * np.pi * np.cumsum(f) / SR) + .35 * np.sin(2 * np.pi * np.cumsum(f * 1.19) / SR) + .5 * bp(rng.standard_normal(m), 2300, 5200)) * am * e, np.zeros(int(off * SR))]
        return fade(np.concatenate(out), .002, .04)
    put('whistle', [whistle([(.16, .06), (.55, .05)]), whistle([(.9, .02)])], -20)
    # ---- a mouthful of paan juice: lips that part, a jet of air and wet, the splash on the tar
    def spit(v):
        n = int(.55 * SR); u = np.arange(n) / SR; jet = bp(noise(.55), 1000, 5600)[:n] * np.clip(u / .010, 0, 1) * np.exp(-np.maximum(0, u - .055) / .030); drops = np.zeros(n)
        for _ in range(16): k = int(rng.uniform(.30, .44) * SR); f0 = rng.uniform(500, 1500); m = int(.018 * SR); w = np.arange(m) / SR; drops[k:k + m] += np.sin(2 * np.pi * f0 * w * (1 + 9 * w)) * np.exp(-w / .005) * rng.uniform(.1, .5)
        return fade(add((jet, 1, 0), (thump(260 + 30 * v, 140, .05, .012), .8, 0), (lp(drops, 3000), .35, 0), (bp(noise(.05, .012), 300, 2400), .4, .36)), .001, .08)
    put('spit', [spit(v) for v in range(3)], -22)
    # ---- chewing: a crunch of areca nut under the teeth, then softer
    def crunch(k): n = int(.16 * SR); x = np.zeros(n + 900); [x.__setitem__(slice(q, q + 260), x[q:q + 260] + noise(.0065, .0014)[:260] * rng.random() ** 2) for q in (rng.random(int(26 * k) + 5) ** 1.3 * n * .8).astype(int)]; return fade(bp(x, 500, 5200) + .4 * lp(x, 700), .003, .05)
    put('chew', [crunch(1), crunch(.7), crunch(.4)], -28)
    # ---- a crowd that cheers: fifty throats, each with its own pitch, vowel, start and length
    def cheer(s, wild):
        n = int(s * SR); x = np.zeros(n + SR); vow = [(620, 1050, 2500), (460, 880, 2400), (700, 1250, 2600)]
        for q in range(46):
            a = rng.uniform(0, .5) ** 1.4; l = rng.uniform(.5, s - .5); m = int(l * SR); t = np.arange(m) / SR; f0 = rng.choice([1, 1, 1, 1.7]) * rng.uniform(150, 260); f = f0 * (1 + wild * .22 * np.sin(np.pi * np.clip(t / l, 0, 1) ** .7)) * (1 + .012 * np.sin(2 * np.pi * rng.uniform(4, 7) * t)); g = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) + .3 * rng.standard_normal(m); v = vow[q % 3]; k = rng.uniform(.9, 1.12)
            y = sum(w * bp(g, c * k * .86, c * k * 1.16) for c, w in zip(v, (1, .7, .35))); e = np.clip(t / .08, 0, 1) * np.clip((l - t) / .35, 0, 1); i = int(a * SR); x[i:i + m] += (y * e * rng.uniform(.4, 1))[:len(x) - i]
        clap = np.zeros(n + SR)
        for _ in range(int(34 * s)): i = int(rng.uniform(.15, s - .3) * SR); c = bp(noise(.03, .006), 900, 4200) * rng.uniform(.2, 1); clap[i:i + len(c)] += c
        return fade(add((x[:n], 1 / np.abs(x).max(), 0), (clap[:n], .45 / np.abs(clap).max(), 0)), .03, .5)
    put('cheer', [cheer(2.4, 1), cheer(1.9, .6)], -20)

def pack():
    os.makedirs(OUT, exist_ok=True); names = list(BANK)
    def enc(n):
        x, k = BANK[n][:2]; c = 1 if x.ndim == 1 else 2; pad = np.zeros((int(.03 * SR),) if c == 1 else (int(.03 * SR), 2)); isloop = n.startswith(('eng_', 'amb_', 'rotor', 'tracks', 'scrape', 'skid', 'road', 'wind', 'fire', 'rocket_fly', 'chain', 'freewheel'))
        if isloop: m = int(.06 * SR); x = np.concatenate([x[-m:], x, x[:m]])      # a little of the other end on both sides: the player cuts exactly one turn out of it
        else: x = np.concatenate([x, pad])
        r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', str(c), '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{k * c if c > 1 else k}k', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True); return n, r.stdout, len(BANK[n][0]) / SR, c, isloop
    with ThreadPoolExecutor(4) as ex: R = list(ex.map(enc, names))
    o = 0; idx = {}; blob = b''
    for n, b, s, c, l in R: e = {'o': o, 'n': len(b), 's': round(s, 5)}; l and e.update(loop=1); len(BANK[n]) > 2 and e.update(f=BANK[n][2]); idx[n] = e; blob += b; o += len(b)
    open(f'{OUT}/bank.bin', 'wb').write(blob); json.dump({'about': 'made by blender/sounds.py', 'sr': SR, 'sounds': idx}, open(f'{OUT}/bank.json', 'w'), separators=(',', ':'))
    at = {str(e[1]): e for e in CC0}; open(f'{OUT}/CREDITS.txt', 'w').write('Sounds of the bank: public domain (CC0 1.0) recordings from freesound.org as collected in the FSD50K dataset. Thank you to their authors.\nEngines at speed, lorry horns, ricochets and the interface are computed by blender/sounds.py.\n\n' + ''.join(f"freesound.org/s/{i}  {at[i][3]}  by {at[i][6]}\n" for i in sorted(USED, key=int)))
    print(len(idx), 'sounds', round(sum(len(BANK[n][0]) for n in BANK) / SR), 's', len(blob) // 1024, 'KB', len(USED), 'recordings')
# ---------- the big single: seven beats a second at rest, each a blow with a tail, and the long silencer's note
def single():
    one = strokes(274962, 9, 20, 20, 30, 1.7); G = []; peaks = lambda x: sat(x / (np.abs(x).max() + 1e-9), 3.2)
    for g in one:
        q = speed(g, .78); q = q[:int(.19 * SR)]; h = thump(150, 62, .16, .040); n = min(len(q), len(h)); q = q / np.abs(q).max(); body_ = bp(q, 170, 950); q = .55 * q + 1.5 * body_; q[:n] += .55 * h[:n]; q = peaks(q); q = hp(add((q, 1, 0), (bp(q, 130, 700), .55, .046)), 52, 2); G.append(q / (np.sqrt((q ** 2).mean()) + 1e-9))      # (blow, and its echo out of the long silencer; most of it where a phone's speaker still speaks)
    H = [speed(g, 1.16) for g in G]
    for i, (f, S) in enumerate([(8, G), (14, G), (22, G), (32, H), (45, H)]): put(f'eng_thump_{i + 1}', engine(S, f, 1, secs=1.9 if i < 2 else 1.25, rough=.10 * (8 / f) ** .5, hiss=.10 * (8 / f) ** .3, bright=.25 + .06 * i, drive=1.3, order=i > 1), -17, 80); BANK[f'eng_thump_{i + 1}'] += (f,)
    kick = add((trim(speed(cut(378339, .2, .9), .7), .5, .3), .25, 0), (thump(120, 50, .25, .06), .8, .02)); t = [0, .62, .98, 1.26, 1.49, 1.69, 1.86, 2.02, 2.17]; put('start_thump', trim(add((kick, .8, 0), *[(G[k % len(G)], .16 * (.75 + .5 * (k == 0)), q + .1) for k, q in enumerate(t[1:])]), 2.6, .5), -15)
    # a small two-stroke kicked into life: the ratchet, a cough, then it catches and is blipped once
    jaw = strokes(378339, .2, 7.4, 42.6, 60, 2.2); rat = add(*[(modes(.05, [(2100, 1, .006), (3700, .7, .004)]), .16, .02 + .018 * k) for k in range(7)], (thump(170, 80, .1, .03), .35, .10)); at = .22; L = [(rat, 1, 0)]; f = 14.
    for k in range(64): L.append((jaw[k % len(jaw)], .10 * (.55 + .45 * min(1, k / 9)) * (1 if at < 1.05 else max(.25, 1 - (at - 1.05) * 1.1)), at)); at += 1 / f; f = min(74, f * 1.10) if at < .95 else max(25, f * .955)
    put('start_bike', trim(add(*L), 1.9, .6), -16)

if __name__ == '__main__':
    only = sys.argv[3].split(',') if len(sys.argv) > 3 else None
    for f in (guns, booms, crashes, body, engines, horns, beasts, air, ui, cycle, garden, fair, single):
        if only and f.__name__ not in only: continue
        f(); print(f.__name__, len(BANK), flush=True)
    if only:
        os.makedirs(only and sys.argv[4], exist_ok=True)
        for n in BANK: x = BANK[n][0]; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(1 if x.ndim == 1 else 2), '-ar', str(SR), '-i', '-', f'{sys.argv[4]}/{n}.wav'], input=x.astype(np.float32).tobytes())
    else: pack()
