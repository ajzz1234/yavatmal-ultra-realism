"""Packs the per-species tree outputs into game files.   python trees_pack.py <tree dir> <out models dir> <out tex dir>
trees.bin/json (all meshes), leaf_a/leaf_n (4 sprays per species, one row each), bark (2 layers per species), imp_a/imp_n (8 x 3 views per species)."""
import sys, os, json, struct; import numpy as np; from PIL import Image; from scipy.ndimage import distance_transform_edt
T, OM, OT = sys.argv[1:4]; SPS = ['neem', 'rain', 'peepal', 'banyan', 'bush', 'palm']; CELL, IMP = int(os.environ.get('CARD', 384)), int(os.environ.get('IMP', 160)); BIG = CELL > 384; BK = 1024 if BIG else 512      # (the app's big set: pictures without loss for hd.py, no meshes)
def srgb(x): return np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
def load(p): return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
def bleed(rgb, a, lim=.5, flat=None):          # colour runs on under the transparent pixels, so that no dark fringe shows at the edges
    m = a > lim
    if not m.any(): return rgb
    d, i = distance_transform_edt(~m, return_indices=True); far = np.clip((d - 5) / 6, 0, 1)[..., None]; return rgb[i[0], i[1]] * (1 - far) + (rgb[m].mean(0) if flat is None else np.array(flat, np.float32)) * far
LA, LN = np.zeros((CELL * 6, CELL * 4, 4), np.float32), np.zeros((CELL * 6, CELL * 4, 3), np.float32) + .5; IA, IN = np.zeros((IMP * 18, IMP * 8, 4), np.float32), np.zeros((IMP * 18, IMP * 8, 3), np.float32) + .5
# leaf colours: the scans were taken elsewhere, these gains bring them to the greens of a dry Deccan town (dusty neem, deep rain tree, glossy peepal)
GAIN = {'neem': (1.45, 1.22, .72), 'rain': (1.32, 1.62, 1.0), 'peepal': (1.02, 1.12, .78), 'banyan': (.86, .98, .74), 'bush': (.95, 1.08, .8), 'palm': (1, 1, 1)}
def tone(c, sp, leafy=1): g = np.array(GAIN[sp]); w = leafy; return np.clip(c * (1 + (g - 1) * w), 0, 1)
for r, sp in enumerate(SPS):
    y = r * CELL
    if sp == 'palm':
        for k, D in (('a', LA), ('n', LN)):
            im = Image.open(f'{T}/palm/frond_{k}.png').convert('RGBA'); im = load(f'{T}/palm/frond_{k}.png'); al = load(f'{T}/palm/frond_a.png')[..., 3]; c = bleed(im[..., :3], al); c = np.asarray(Image.fromarray((np.dstack([c, al]) * 255).astype(np.uint8)).crop((0, CELL // 2, CELL * 4, CELL + CELL // 2)) if im.shape[0] == CELL * 2 else Image.fromarray((np.dstack([c, al]) * 255).astype(np.uint8)).resize((CELL * 4, CELL))).astype(np.float32) / 255
            D[y:y + CELL] = np.dstack([srgb(tone(c[..., :3], sp)), c[..., 3]]) if k == 'a' else c[..., :3]
    else:
        for c in range(4):
            a, n = load(f'{T}/{sp}/card{c}_a.png'), load(f'{T}/{sp}/card{c}_n.png'); LA[y:y + CELL, c * CELL:(c + 1) * CELL] = np.dstack([srgb(tone(bleed(a[..., :3], a[..., 3]), sp)), a[..., 3]]); LN[y:y + CELL, c * CELL:(c + 1) * CELL] = bleed(n[..., :3], n[..., 3], .5, (.5, .5, 1))
    a, n = load(f'{T}/{sp}/imp_a.png'), load(f'{T}/{sp}/imp_n.png'); yi = r * 3 * IMP; g = a[..., 1:2] - a[..., 0:1]; leafy = np.clip((a[..., 1:2] - np.maximum(a[..., 0:1] * .98, a[..., 2:3])) * 60, 0, 1); IA[yi:yi + IMP * 3] = np.dstack([srgb(tone(bleed(a[..., :3], a[..., 3], .35), sp, 1)), a[..., 3]]); IN[yi:yi + IMP * 3] = bleed(n[..., :3], n[..., 3], .35, (.5, .5, 1))
sv = lambda A, p, q: Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)).save(p.replace('.webp', '.png'), compress_level=1) if BIG else Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)).save(p, quality=q, method=6, **({'alpha_quality': 90, 'exact': True} if A.shape[2] == 4 else {}))
sv(LA, f'{OT}/leaf_a.webp', 84); sv(LN, f'{OT}/leaf_n.webp', 78); sv(IA, f'{OT}/imp_a.webp', 84); sv(IN, f'{OT}/imp_n.webp', 78)
B = Image.new('RGB', (BK, BK * 12))
for r, sp in enumerate(SPS):
    for k in (0, 1): f = f'{T}/{sp}/bark{k}.png'; f = f if os.path.exists(f) else f'{T}/{sp}/bark0.png'; B.paste(Image.open(f).convert('RGB').resize((BK, BK), Image.LANCZOS), (0, BK * (r * 2 + k)))
if BIG: [B.crop((0, BK * i, BK, BK * i + BK)).save(f'{OT}/bark{i:02d}.png') for i in range(12)]; sys.exit()
B.save(f'{OT}/bark.webp', quality=80, method=6)
blob, man = b'', {'species': SPS, 'meshes': {}, 'info': {}}
for sp in SPS:
    j = json.load(open(f'{T}/{sp}/mesh.json')); b = open(f'{T}/{sp}/mesh.bin', 'rb').read()
    for n, m in j.pop('meshes').items():
        for k in ('pos', 'nrm', 'uv', 'col', 'idx'):
            if k in m: m[k] += len(blob)
        man['meshes'][f'{sp}_{n}'] = m; print(sp, n, m['n'], 'verts', m['ni'] // 3, 'tris')
    man['info'][sp] = j; blob += b
open(f'{OM}/trees.bin', 'wb').write(blob); json.dump(man, open(f'{OM}/trees.json', 'w'), separators=(',', ':')); print({f: os.path.getsize(p) // 1024 for f, p in [('leaf_a', f'{OT}/leaf_a.webp'), ('leaf_n', f'{OT}/leaf_n.webp'), ('imp_a', f'{OT}/imp_a.webp'), ('imp_n', f'{OT}/imp_n.webp'), ('bark', f'{OT}/bark.webp'), ('trees.bin', f'{OM}/trees.bin')]}, 'KB')
