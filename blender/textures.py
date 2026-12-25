"""Photo textures (Poly Haven, CC0) for the city: downloads the sources, evens out their brightness so a wall colour can be laid over them,
and packs them as the layers of the game's texture array: <n>_a.webp = colour, <n>_n.webp = normal x, normal y, roughness.
   python blender/textures.py <cache folder> <out folder>"""
import sys, os, io, json, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image, ImageFilter
CACHE, OUT = sys.argv[1], sys.argv[2]; os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
# layer: (poly haven id, tint-able: colour removed and evened out to this mean, size in metres of one repeat)
LAYERS = [('white_plaster_02', .80, 3.0), ('worn_mossy_plasterwall', .74, 3.2), ('cracked_concrete_wall', .78, 3.0), ('plastered_wall_03', .80, 3.0),
          ('red_brick_03', 0, 2.2), ('concrete_floor_worn_001', .72, 3.0), ('metal_plate', .74, 2.0), ('large_sandstone_blocks_01', .70, 2.6),
          ('herringbone_pavement_02', 0, 2.4), ('dirt_floor', 0, 4.0), ('park_dirt', 0, 4.0), ('asphalt_01', 0, 4.0),
          ('corrugated_iron_02', .70, 2.0), ('clay_roof_tiles_02', 0, 2.4), ('dirty_tiles', .82, 2.0), ('withered_grass', 0, 3.0),
          # weathering and street dirt, laid over the others: mould on whitewash, plaster fallen off the brick, bare brick, stony earth, red earth, dead leaves, weeds, cracked tar
          ('concrete_wall_003', .70, 3.4), ('damaged_plaster', 0, 3.2), ('red_brick_plaster_patch_02', 0, 2.4), ('dry_ground_rocks', 0, 3.2), ('red_mud_stones', 0, 3.6), ('dry_decay_leaves', 0, 1.7), ('brown_mud_leaves_01', 0, 3.0), ('asphalt_02', 0, 5.0)]
KIT = ['painted_metal_shutter', 'rusted_shutter', 'worn_planks', 'rusty_metal_02', 'brushed_concrete', 'blue_metal_plate', 'green_metal_rust']      # used on the building kit only
def get(url, path):
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers={'User-Agent': 'blender-asset-pipeline'})
        d = urllib.request.urlopen(req, timeout=60).read(); open(path, 'wb').write(d)
    return path
def fetch(a):
    j = json.loads(open(get(f'https://api.polyhaven.com/files/{a}', f'{CACHE}/{a}.json')).read()); r = {}
    for k, names in (('diff', ('Diffuse', 'diff', 'col', 'col_1', 'coll1', 'Color')), ('nor', ('nor_gl',)), ('rough', ('Rough', 'rough')), ('ao', ('AO', 'ao'))):
        for n in names:
            if n in j: r[k] = get(j[n]['1k']['jpg']['url'], f'{CACHE}/{a}_{k}.jpg'); break
    if 'rough' not in r and 'arm' in j: r['arm'] = get(j['arm']['1k']['jpg']['url'], f'{CACHE}/{a}_arm.jpg')
    return a, r
if __name__ == '__main__':
    ids = [l[0] for l in LAYERS] + KIT
    with cf.ThreadPoolExecutor(10) as ex: src = dict(ex.map(fetch, ids))
    im = lambda p: np.asarray(Image.open(p).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
    def job(a):
        n, (name, mean, size) = a; s = src[name]; c = im(s['diff'])
        nor = im(s['nor']); ro = im(s['rough'])[..., 0] if 'rough' in s else im(s['arm'])[..., 1]
        ao = im(s['ao'])[..., 0] if 'ao' in s else im(s['arm'])[..., 0] if 'arm' in s else np.ones_like(ro)
        # flatten slow brightness differences (they show as repeating blotches), keep the detail; blurred with wrap-around so it still tiles
        lum = c.mean(-1); pad = np.pad(lum, 256, mode='wrap'); low = np.asarray(Image.fromarray((pad * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(110))).astype(np.float32)[256:-256, 256:-256] / 255
        c = c * (lum.mean() / np.maximum(low, .05))[..., None] ** .7
        if mean:
            g = c.mean(-1, keepdims=True); c = g + (c - g) * .35; c = c / c.mean() * mean
        c = c * (.55 + .45 * ao[..., None])
        Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{n:02d}_a.webp', quality=82, method=5)
        nr = np.stack([nor[..., 0], nor[..., 1], ro], -1)
        Image.fromarray((np.clip(nr, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{n:02d}_n.webp', quality=80, method=5)
        l = np.clip(c, 0, 1); l = np.where(l <= .04045, l / 12.92, ((l + .055) / 1.055) ** 2.4); return name, [round(float(v), 4) for v in l.reshape(-1, 3).mean(0)]
    with cf.ThreadPoolExecutor(4) as ex:
        MEAN = [r[1] for r in ex.map(job, enumerate(LAYERS))]
    json.dump({'size': [l[2] for l in LAYERS], 'name': [l[0] for l in LAYERS], 'mean': MEAN}, open(f'{OUT}/layers.json', 'w'))
    print(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB')
