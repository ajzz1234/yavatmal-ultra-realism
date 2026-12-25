"""Phone-size copies of the large pictures (x.webp -> x_s.webp), so that a phone never has to unpack a big one only to shrink it.
  python small.py            every channel is shrunk by itself: the colours under transparent parts stay as they are"""
import os, sys, numpy as np
from PIL import Image
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'aaa', 'assets')
# file: (width, height, quality)   quality 100 = lossless, for maps that hold numbers
T = {'world/ground': (2048, 2048, 100), 'world/cover': (1024, 1024, 94), 'tex/clutter_a': (1536, 1536, 88), 'tex/grass_a': (768, 768, 88), 'tex/signs_game': (1024, 2240, 90), 'tex/signs_shop': (1024, 1024, 90),
     'tex/kit_n': (2048, 1024, 92), 'tex/kit_m': (1024, 512, 90), 'tex/leaf_n': (768, 1152, 90), 'tex/imp_a': (640, 1440, 88), 'tex/imp_n': (640, 1440, 90), 'people/heros_c': (1024, 1024, 90), 'people/heros_n': (1024, 1024, 90),
     **{f'sky/{n}': (2048, 512, 90) for n in ('clear', 'sunset', 'storm', 'night', 'monsoon')}}
if __name__ == '__main__':
    for f, (w, h, q) in T.items():
        i = Image.open(f'{A}/{f}.webp'); m = 'RGBA' if i.mode == 'RGBA' else 'RGB'; a = i.convert(m); assert a.size[0] >= w and abs(a.size[0] / a.size[1] - w / h) < .01, (f, a.size)
        o = Image.merge(m, [c.resize((w, h), Image.BOX if a.size[0] % w == 0 else Image.LANCZOS) for c in a.split()]); p = f'{A}/{f}_s.webp'
        o.save(p, lossless=q == 100, quality=100 if q == 100 else q, method=6, exact=True, **({} if q == 100 else {'use_sharp_yuv': True, 'alpha_quality': 90}))
        e = np.abs(np.asarray(Image.open(p).convert(m), np.int16) - np.asarray(o, np.int16)).mean(); print(f'{f}: {i.size} {os.path.getsize(f"{A}/{f}.webp") // 1024} KB -> {o.size} {os.path.getsize(p) // 1024} KB, mean error {e:.2f}')
