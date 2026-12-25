"""Packs the baked atlas for the game: colour + wall mask, normals + roughness, sky light + night light + paint mask.   python kit_pack.py <kit folder> <out folder>"""
import sys, numpy as np
from PIL import Image
I, O = sys.argv[1:3]; L = lambda n: np.asarray(Image.open(f'{I}/kit_{n}.png').convert('RGB')).astype(np.float32) / 255
c, m, n, k = L('color'), L('masks'), L('normal'), L('sky').mean(-1); H, W = c.shape[:2]
ref = np.median(k[int(.06 * k.shape[0]):int(.18 * k.shape[0]), int(.02 * k.shape[1]):int(.1 * k.shape[1])]); k = np.clip(k / ref, 0, 1)
a = np.dstack([c * (1 - m[..., :1]) + .8 * m[..., :1], m[..., 0]]); Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA').save(f'{O}/kit_a.webp', quality=86, alpha_quality=80, method=5, exact=True)
Image.fromarray((n * 255).astype(np.uint8)).save(f'{O}/kit_n.webp', quality=84, method=5)
h = lambda x: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS))
Image.fromarray(np.dstack([h(k), h(m[..., 1]), h(m[..., 2])])).save(f'{O}/kit_m.webp', quality=84, method=5)
import os; print({f: os.path.getsize(f'{O}/{f}') // 1024 for f in ('kit_a.webp', 'kit_n.webp', 'kit_m.webp')}, 'KB')
