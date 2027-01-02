"""The people as the page loads them: one compressed mesh file and three WebP pictures each.   python people_pack.py <people dir> <out dir> [names]"""
import sys, os, json, gzip
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]; names = sys.argv[3].split(',') if len(sys.argv) > 3 else sorted(f[:-4] for f in os.listdir(src) if f.endswith('.npz')); os.makedirs(out, exist_ok=True); mf = f'{out}/people.json'; man = json.load(open(mf)) if os.path.exists(mf) else {}
for n in names:
    z = np.load(f'{src}/{n}.npz'); b = bytearray(); P = np.concatenate([z[f'l{i}_pos'] for i in range(int(z['n']))]); lo, hi = P.min(0), P.max(0); c, s = (lo + hi) / 2, (hi - lo) / 2; lods = []
    def put(a):
        while len(b) % 4: b.append(0)
        o = len(b); b.extend(a.tobytes()); return o
    for i in range(int(z['n'])):
        g = lambda k: z[f'l{i}_{k}']; m = len(g('pos')); q = np.zeros((m, 4), '<i2'); q[:, :3] = np.round((g('pos') - c) / s * 32767); nr = np.zeros((m, 4), np.int8); nr[:, :3] = np.round(np.clip(g('nrm'), -1, 1) * 127); u = np.round(np.clip(g('uv'), 0, 1) * 65535).astype('<u2'); ix = g('idx').astype('<u4' if m > 65535 else '<u2'); lods.append(dict(n=m, ni=len(ix), pos=put(q), nrm=put(nr), uv=put(u), bi=put(g('bi')), bw=put(g('bw')), idx=put(ix)))
    open(f'{out}/{n}.bin', 'wb').write(gzip.compress(bytes(b), 9)); C = Image.open(f'{src}/{n}_c.png').convert('RGBA'); N = Image.open(f'{src}/{n}_n.png').convert('RGB'); M = Image.open(f'{src}/{n}_m.png').convert('RGB'); S = C.width; hero = n == 'heros'
    t = np.asarray(M.resize((256, 256)))[:, :, 2] / 255.; cl = np.asarray(C.convert('RGB').resize((256, 256))) / 255.; cl = np.where(cl <= .04045, cl / 12.92, ((cl + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]; tl = float((cl * t).sum() / max(t.sum(), 1e-6)) if t.sum() > 40 else 0
    if os.environ.get('HD'):      # the app's big set (<out>/hd/people): hd.py packs the pictures (the masks channel by channel: resizing RGBA as one would multiply everything by the alpha, and the alpha here says what is skin)
        import hd; M4 = Image.open(f'{src}/{n}_m.png'); [hd.encode(os.path.dirname(out), f'people/{n}_{k}', f, k == 'c', [i], cut, k == 'n') for k, f, i, cut in (('c', '5x5', C, .42), ('n', '6x6', N.convert('RGBA') if hero else N.resize((S // 2,) * 2, Image.LANCZOS).convert('RGBA'), 0), ('m', '6x6', Image.merge('RGBA', [x.resize((S // 2,) * 2, Image.BOX) for x in M4.split()]), -1))]
    else: C.save(f'{out}/{n}_c.webp', quality=84, method=6, exact=True, alpha_quality=90); N.resize((S if hero else S // 1,) * 2, Image.LANCZOS).save(f'{out}/{n}_n.webp', quality=80, method=6); M.resize((S // 2,) * 2, Image.LANCZOS).save(f'{out}/{n}_m.webp', quality=78, method=6)
    r3 = lambda a: [round(float(x), 4) for x in np.ravel(a)]; man[n] = dict(H=round(float(z['H']), 4), low=round(float(z['low']), 4), c=r3(c), s=r3(s), rest=r3(z['rest']), tips=r3(z['tips']), tl=round(tl, 4), lods=lods); print(n, 'mesh', os.path.getsize(f'{out}/{n}.bin') // 1024, 'K', 'tint', round(tl, 3))
json.dump(man, open(mf, 'w'), separators=(',', ':'))
