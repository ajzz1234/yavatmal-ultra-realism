"""Skies (Poly Haven, CC0): turns 4k HDR photographs into small game files.   python sky.py <cache> <out dir>
<name>.webp  upper half of the sky, 4096 x 1024, colours stored as srgb(x / max);  <name>.env  256 x 128 RGBE for the ambient light, sun taken out, ground put in;  skies.json"""
import sys, os, json, math, urllib.request, concurrent.futures as cf; import numpy as np, bpy; from PIL import Image
C, OUT = sys.argv[1:3]; os.makedirs(C, exist_ok=True)
#        name      source                     sun azimuth (game: x west, z north), M percentile, ground bounce, elevation of the light (a little staged)
SK = {'clear': ('kloofendal_48d_partly_cloudy_puresky', (-.80, -.60), 99.7, (.30, .25, .19), 35), 'sunset': ('table_mountain_1_puresky', (.88, -.47), 99.6, (.30, .23, .17), 12.84), 'night': ('qwantani_moon_noon_puresky', (-.45, .89), 99.8, (.12, .12, .12), 42),
      'monsoon': ('kloofendal_overcast_puresky', (.5, -.86), 99.9, (.16, .15, .13), 45), 'storm': ('kloppenheim_07_puresky', (.7, -.71), 99.9, (.12, .115, .11), 40)}
def get(k):
    p = f'{C}/{k}.hdr'
    if not os.path.exists(p): open(p, 'wb').write(urllib.request.urlopen(urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/{k}_4k.hdr', headers={'User-Agent': 'blender-asset-pipeline'}), timeout=100).read())
with cf.ThreadPoolExecutor(5) as ex: list(ex.map(get, [v[0] for v in SK.values()]))
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); info = {}
for n, (src, az, pc, gr, emin) in SK.items():
    im = bpy.data.images.load(f'{C}/{src}.hdr'); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); a = a.reshape(h, w, 4)[::-1, :, :3]          # row 0 = zenith
    lum = a @ np.array([.2126, .7152, .0722], np.float32); up = lum[:h // 2]; th = (np.arange(h) + .5) / h * math.pi; dw = np.sin(th) * (math.pi / h) * (math.tau / w)
    iy, ix = np.unravel_index(np.argmax(up), up.shape); yy, xx = np.mgrid[0:h // 2, 0:w]; peak = up.max(); m = (up > peak * .5); wt = up * m; el = 90 - (np.sum(wt * yy) / wt.sum() + .5) / h * 180; phx = np.angle(np.sum(wt * np.exp(1j * xx / w * math.tau))) % math.tau / math.tau
    d2 = ((yy - iy) / h * 180) ** 2 + ((((xx - ix) + w / 2) % w - w / 2) / w * 360 * np.cos(np.radians(90 - (yy + .5) / h * 180))) ** 2; near = d2 < 3.2 ** 2; ring = (d2 < 6 ** 2) & ~near; bg = np.median(a[:h // 2][ring], 0)
    ndl = np.cos(th)[:h // 2, None]; Esun = ((a[:h // 2] - bg).clip(0) * (near * dw[:h // 2, None])[..., None]).sum((0, 1)); clean = a.copy(); clean[:h // 2][near] = np.minimum(clean[:h // 2][near], bg * 1.6)
    Esky = (clean[:h // 2] * (ndl * dw[:h // 2, None])[..., None]).sum((0, 1)); M = float(np.percentile(clean[:h // 2].max(-1), pc)) * 1.05
    v = srgb(np.clip(clean[:h // 2] / M, 0, 1)); Image.fromarray((v * 255 + .5).astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=95, method=6)
    # ambient light: 256 x 128, the ground half is what the streets throw back up
    f = h // 128; e = clean.reshape(128, f, 256, w // 256, 3).mean((1, 3)); g = Esky / math.pi * np.array(gr) + Esun * max(math.sin(math.radians(el)), .1) / math.pi * np.array(gr) * .55
    for r in range(64, 128): t = min(1, (r - 63) / 5); e[r] = e[63] * (1 - t) + g * t
    mx = e.max(-1).clip(1e-9); ex = np.ceil(np.log2(mx * 256 / 255)); q = np.concatenate([np.clip(np.round(e / 2 ** ex[..., None] * 256), 0, 255), (ex + 128)[..., None]], -1).astype(np.uint8); open(f'{OUT}/{n}.env', 'wb').write(q.tobytes())
    E = emin; s = math.cos(math.radians(E)); az = np.array(az) / np.hypot(*az); info[n] = dict(src=src, sunU=round(float(phx), 5), elevation=round(float(el), 2), light=[round(float(v), 5) for v in (az[0] * s, math.sin(math.radians(E)), az[1] * s)], max=round(M, 4), Esun=[round(float(v), 4) for v in Esun], Esky=[round(float(v), 4) for v in Esky], horizon=[round(float(v), 4) for v in clean[h // 2 - 40:h // 2 - 4].mean((0, 1))], kb=os.path.getsize(f'{OUT}/{n}.webp') // 1024); print(n, info[n], flush=True)
json.dump(info, open(f'{OUT}/skies.json', 'w'), indent=1)
