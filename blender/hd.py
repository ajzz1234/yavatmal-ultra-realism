"""The big set of pictures, for the Android app alone: every texture in the format that the graphics chips of phones read by themselves (ASTC), with all its smaller copies. Four times as many
pixels as the ordinary set for the same graphics memory, and nothing to unpack while the game runs.
   python hd.py <out folder> <name> <block> <s|l> <picture> [more pictures of the same size = layers]      (s: colours, l: numbers such as normals)
One file: "YTX1", length of the head, the head (json), then the copies from the largest to the smallest, every layer of a copy one behind the other. Needs the package astc-encoder-py."""
import sys, os, json, struct
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None

def half(a):
    h, w = a.shape[:2]; h2, w2 = max(h // 2, 1), max(w // 2, 1)
    if h > 1: a = a[:h2 * 2]; a = (a[0::2] + a[1::2]) / 2
    if w > 1: a = a[:, :w2 * 2]; a = (a[:, 0::2] + a[:, 1::2]) / 2
    return a
def levels(im, srgb, cut=0, normal=False):
    """the smaller copies, averaged as light (colours) and weighted by what is opaque; `cut` keeps the share of leaf that the alpha test lets through, so that trees do not get thin far away"""
    a = np.asarray(im.convert('RGBA'), np.float32) / 255; c, al = a[..., :3], a[..., 3:]; solid = al.min() > .99 or cut < 0
    if srgb: c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    want = (al > cut).mean() if cut > 0 else 0; out = []; w = np.ones_like(al) if solid else np.maximum(al, 1e-3); p = c * w
    while True:
        q = p / w
        if normal: n = q[..., :2] * 2 - 1; l = np.sqrt(np.maximum((n ** 2).sum(-1, keepdims=True), 1)); q = np.concatenate([n / l * .5 + .5, q[..., 2:]], -1)
        b = al
        if cut > 0 and out and al.size > 64:
            s = np.sort(al.ravel()); t = max(s[int(np.clip((1 - want) * s.size, 0, s.size - 1))], .02); b = np.clip(al * cut / t, 0, 1)
        o = np.clip(q, 0, 1)
        if srgb: o = np.where(o <= .0031308, o * 12.92, 1.055 * np.maximum(o, 1e-6) ** (1 / 2.4) - .055)
        out.append((np.concatenate([o, b], -1) * 255 + .5).astype(np.uint8))
        if max(al.shape[:2]) == 1: return out
        p, w, al = half(p), half(w), half(al)
def encode(out, name, block, srgb, ims, cut=0, normal=False, quality=60., threads=2):
    from astc_encoder import ASTCConfig, ASTCContext, ASTCImage, ASTCProfile, ASTCSwizzle, ASTCType
    bx, by = map(int, block.split('x')); L = [levels(i, srgb, cut, normal) for i in ims]; h, w = L[0][0].shape[:2]; cx = ASTCContext(ASTCConfig(ASTCProfile.LDR_SRGB if srgb else ASTCProfile.LDR, bx, by, 1, quality), threads); sw = ASTCSwizzle.from_str('rgba'); blobs, size = [], []
    for k in range(len(L[0])):
        b = b''.join(cx.compress(ASTCImage(ASTCType.U8, l[k].shape[1], l[k].shape[0], 1, l[k].tobytes()), sw) for l in L); blobs.append(b); size.append([L[0][k].shape[1], L[0][k].shape[0], len(b)])
    head = json.dumps(dict(w=w, h=h, d=len(L) if len(L) > 1 else 0, b=block, srgb=bool(srgb), levels=size), separators=(',', ':')).encode(); head += b' ' * (-(8 + len(head)) % 16); p = f'{out}/{name}.tx'; os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'wb') as f: f.write(b'YTX1' + struct.pack('<I', len(head)) + head); [f.write(b) for b in blobs]
    print(name, w, h, len(L), block, os.path.getsize(p) // 1024, 'KB', flush=True)
if __name__ == '__main__':
    o, n, b, s, *f = sys.argv[1:]; to = int(os.environ.get('TO', 0)); encode(o, n, b, s == 's', [Image.open(x) if not to else Image.open(x).resize((to, to * Image.open(x).height // Image.open(x).width), Image.LANCZOS) for x in f], float(os.environ.get('CUT', 0)), bool(os.environ.get('NORMAL')))
