"""Writes aaa/files.js: a mark of the content and the size of every file in aaa/assets. The game asks for each file by that mark, so a browser can keep it for good and yet never mixes
an old copy with a new one. Run it after changing anything in aaa/assets, before publishing:   python stamp.py          (python stamp.py check: only says whether it is up to date)"""
import hashlib, json, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'aaa'); A = os.path.join(R, 'assets'); V = {}
for d, _, fs in os.walk(A):
    for f in fs:
        p = os.path.join(d, f); b = open(p, 'rb').read(); V[os.path.relpath(p, A).replace(os.sep, '/')] = f'{hashlib.sha256(b).hexdigest()[:10]}-{len(b)}'
s = '// written by blender/stamp.py: content mark and size of every file in assets/\nexport const V = ' + json.dumps(dict(sorted(V.items())), indent=0) + ';\n'; p = os.path.join(R, 'files.js'); old = open(p).read() if os.path.exists(p) else ''
if sys.argv[1:] == ['check']: print('up to date' if old == s else 'OUT OF DATE'); sys.exit(old != s)
open(p, 'w').write(s); print(len(V), 'files', len(s) // 1024, 'KB')
