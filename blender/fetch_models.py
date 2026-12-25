"""Downloads Poly Haven models (CC0) as 1k glTF.   python fetch_models.py <cache> id id ..."""
import sys, os, json, urllib.request, concurrent.futures as cf
C = sys.argv[1]
def get(u, p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True); d = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'blender-asset-pipeline'}), timeout=120).read(); open(p + '.part', 'wb').write(d); os.rename(p + '.part', p)
jobs = []
for a in sys.argv[2:]:
    j = json.loads(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{a}', headers={'User-Agent': 'blender-asset-pipeline'}), timeout=60).read())['gltf']['1k']['gltf']
    jobs.append((j['url'], f'{C}/{a}/{a}.gltf')); jobs += [(v['url'], f'{C}/{a}/{k}') for k, v in j['include'].items()]
with cf.ThreadPoolExecutor(12) as ex: list(ex.map(lambda q: get(*q), jobs))
print(len(jobs), 'files')
