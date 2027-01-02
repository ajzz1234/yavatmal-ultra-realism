"""Packs the baked atlas for the game: colour + wall mask, normals + roughness, sky light + night light + paint mask.   python kit_pack.py <kit folder> <out folder>
The colour also gets what rain and years do: contact shade in every corner, and dirt running down the wall under sills, sunshades, boxes and pipes."""
import sys, numpy as np
from PIL import Image; from scipy.ndimage import gaussian_filter, gaussian_filter1d, uniform_filter
I, O = sys.argv[1:3]; COLS, ROWS = 8, 4; L = lambda n: Image.open(f'{I}/kit_{n}.png').convert('RGB'); F = lambda im: np.asarray(im).astype(np.float32) / 255
c, m, n = F(L('color')), F(L('masks')), F(L('normal')); H, W = c.shape[:2]; k = F(L('sky').resize((W, H), Image.LANCZOS)).mean(-1); P = H // ROWS; rng = np.random.default_rng(5)
ref = np.median(k[int(.06 * H):int(.18 * H), int(.02 * W):int(.1 * W)]); k = np.clip(k / ref, 0, 1); wall = m[..., 0]
# corners: how much darker a point is than what lies around it
soft = gaussian_filter(k, P * .03); near = np.clip((k + .04) / (soft + .04), .35, 1.12); col = c * (near ** .9)[..., None]
# streaks: each thing standing out of the wall sheds dirt from its lower edge, in strands that fade on the way down
dirt = np.zeros((H, W), np.float32); warm = np.zeros((H, W), np.float32)
for r in range(ROWS):
    for q in range(COLS):
        s = np.s_[r * P:(r + 1) * P, q * P:(q + 1) * P]; w = wall[s] > .5; metal = (c[s][..., 0] - c[s][..., 2]).clip(0, .3) / .3
        strand = gaussian_filter1d(rng.random(P), 1.6 * P / 512); strand = ((strand - strand.min()) / np.ptp(strand)) ** 2.2; wide = gaussian_filter1d(rng.random(P), 16 * P / 512); wide = (wide - wide.min()) / np.ptp(wide); amp = strand * (.35 + .9 * wide); fade = np.exp(-1 / (P * (.03 + .34 * wide * strand))); s0, w0 = np.zeros(P), np.zeros(P); D, Wm = dirt[s], warm[s]
        for y in range(1, P):
            edge = ~w[y - 1] & w[y]; s0 = np.where(edge, amp, s0 * fade) * w[y]; w0 = np.where(edge, metal[max(0, y - 6)], w0) * w[y]; D[y] = s0; Wm[y] = w0
dirt = gaussian_filter(dirt, (P * .002, P * .0016)); warm = gaussian_filter(warm, P * .003); shade = 1 - (dirt * .72)[..., None] * (1 - np.array([.52, .44, .36]) * (.55 + .5 * warm[..., None])); base = .8 * shade * (.35 + .65 * near[..., None])
a = np.dstack([col * (1 - m[..., :1]) + base * m[..., :1], wall]);
import os
if os.environ.get('HD'):      # the app's big set: the same pictures at full size and without loss; hd.py packs them (kit_a with CUT=-1: its alpha is a mask, not a hole)
    b8 = lambda x: (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8); Image.fromarray(b8(a), 'RGBA').save(f'{O}/kit_a.png', compress_level=1); del a, col, base, shade, dirt, warm
    s = lambda x, w: np.asarray(Image.fromarray(b8(x)).resize((w, w // 2), Image.LANCZOS)); w = min(W, 8192); Image.fromarray(b8(n)).resize((w, w // 2), Image.LANCZOS).save(f'{O}/kit_n.png', compress_level=1)
    Image.fromarray(np.dstack([s(k, w // 2), s(m[..., 1], w // 2), s(m[..., 2], w // 2)])).save(f'{O}/kit_m.png', compress_level=1); print('HD', W, H); raise SystemExit
Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA').save(f'{O}/kit_a.webp', quality=84, alpha_quality=80, method=6, exact=True)
u8 = (np.clip(a, 0, 1) * 255).astype(np.uint8); Image.fromarray(np.dstack([np.asarray(Image.fromarray(u8[..., i]).resize((3072, 1536), Image.LANCZOS)) for i in range(4)]), 'RGBA').save(f'{O}/kit_a_s.webp', quality=84, alpha_quality=80, method=6, exact=True)      # for phones (channel by channel: resizing RGBA as one would multiply the colour by the alpha)
Image.fromarray((n * 255).astype(np.uint8)).resize((4096, 2048), Image.LANCZOS).save(f'{O}/kit_n.webp', quality=84, method=6)
h = lambda x: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).resize((2048, 1024), Image.LANCZOS))
Image.fromarray(np.dstack([h(k), h(m[..., 1]), h(m[..., 2])])).save(f'{O}/kit_m.webp', quality=84, method=6)
print({f: os.path.getsize(f'{O}/{f}') // 1024 for f in ('kit_a.webp', 'kit_a_s.webp', 'kit_n.webp', 'kit_m.webp')}, 'KB')
