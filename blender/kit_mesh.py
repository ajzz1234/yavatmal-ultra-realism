"""kit_raw.glb -> kit.bin/json: the 32 facade panels as one small binary.   python kit_mesh.py <kit dir> <out models dir>"""
import sys, os, json, struct, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import write_pack
K, O = sys.argv[1:3]; b = open(f'{K}/kit_raw.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); bin_ = b[28 + n:]; A, V = g['accessors'], g['bufferViews']; NAMES = json.load(open(f'{K}/kit_names.json')); T = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}; C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i): a = A[i]; v = V[a['bufferView']]; c = C[a['type']]; return np.frombuffer(bin_, T[a['componentType']], a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
out = {}
for nd in g['nodes']:
    if 'mesh' not in nd: continue
    m = g['meshes'][nd['mesh']]; P, N, U, I, o = [], [], [], [], 0
    for p in m['primitives']: q = p['attributes']; x = acc(q['POSITION']); P.append(x); N.append(acc(q['NORMAL'])); U.append(acc(q['TEXCOORD_0'])); I.append(acc(p['indices']).ravel().astype(np.int64) + o); o += len(x)
    out[int(nd['name'][1:3])] = dict(pos=np.concatenate(P) + np.array(nd.get('translation', [0, 0, 0])), nrm=np.concatenate(N), uv=np.concatenate(U), idx=np.concatenate(I))
assert sorted(out) == list(range(32)), sorted(out); s = write_pack(f'{O}/kit', {NAMES[i]: out[i] for i in range(32)}, {'names': NAMES}); e = np.concatenate([out[i]['pos'] for i in out]); print('kit', s, 'bytes, extent', e.min(0), e.max(0), 'uv', out[2]['uv'].min(0), out[2]['uv'].max(0))
