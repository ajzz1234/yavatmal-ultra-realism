"""Which shop is where: reads the boards that city.py hung over the shop fronts and writes the trade and the place before each door
(aaa/assets/world/shops.json: [board, x, z, facing]). Also marks the hero's shirt in its mask, so that the game can give it another colour.
python blender/shops.py   (needs numpy and PIL)"""
import gzip, json, math, os, numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'aaa', 'assets')
b = gzip.open(R + '/world/city.bin.gz').read(); m = json.load(open(R + '/world/city.json'))['signs_shop']; n = m['n']
def undelta(t, off, k): a = np.frombuffer(b, t, n * k, off).reshape(-1, k); return np.cumsum(a.astype(np.int64), 0).astype(t)
N = undelta(np.int8, m['nrm'], 4)[:, :3] / 127; U = undelta(np.uint16, m['uv'], 2); out = []
for x, z, y, y1, w, s, e in m['list']:
    f = [i for i in range(s, e) if U[i, 0] != 65535]; u, v = U[f, 0].mean() / 65000, U[f, 1].mean() / 65000; k = int(u * 4) + 4 * int(v * 16)
    nn = N[f].mean(0); out.append([k, round(x, 2), round(z, 2), round(math.atan2(nn[0], nn[2]), 3)])
import re
names = re.findall(r"\['([^']+)', '([^']*)', '#[0-9a-f]+'", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'signs.mjs'), encoding='utf8').read().split('const NEW')[1])[:64]; assert len(names) == 64
json.dump({'names': [a for a, _ in names], 'at': out}, open(R + '/world/shops.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(len(out), 'shops', {k: sum(o[0] == k for o in out) for k in (33, 45, 55, 62)})
if __name__ == '__main__':
    from PIL import Image; from scipy import ndimage as nd
    C = np.asarray(Image.open(R + '/people/heros_c.webp').convert('RGB')).astype(float) / 255; r, g, bl = C[..., 0], C[..., 1], C[..., 2]; red = (r > .45) & (g < .22) & (bl < .28)
    M = Image.open(R + '/people/heros_m.webp').convert('RGB'); S = M.size[0]
    # only the red ground of the cloth takes the new colour: the flowers stay white, the leaves green
    sh = np.clip((r - .30) / .15, 0, 1) * np.clip((.36 - g) / .14, 0, 1) * np.clip((.40 - bl) / .12, 0, 1); big = nd.binary_opening(red, iterations=2); sh *= nd.binary_dilation(nd.binary_closing(big, iterations=int(.010 * C.shape[0])), iterations=3)
    lum = (np.where(C > .04045, ((C + .055) / 1.055) ** 2.4, C / 12.92) * [.2126, .7152, .0722]).sum(-1); tl = float(lum[red].mean()); a = np.asarray(M).copy(); q = np.asarray(Image.fromarray((sh * 255).astype(np.uint8)).resize((S, S), Image.BILINEAR)); a[..., 2] = q
    Image.fromarray(a).save(R + '/people/heros_m.webp', quality=92, method=6); J = json.load(open(R + '/people/people.json')); J['heros']['tl'] = round(tl, 4); json.dump(J, open(R + '/people/people.json', 'w'), separators=(',', ':')); print('shirt', round(float(sh.mean()), 3), 'tl', round(tl, 4))
    if os.environ.get('SEE'): Image.fromarray((C * 255 * (sh[..., None] * .8 + .2)).astype(np.uint8)).resize((800, 800)).save(os.environ['SEE'])
