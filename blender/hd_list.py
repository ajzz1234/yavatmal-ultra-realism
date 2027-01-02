# list.json of the big set: python hdlist.py <hd/out>
import sys,os,json,struct,hashlib
o=sys.argv[1]; F={}; H=hashlib.sha256()
for d,_,fs in os.walk(o):
    for f in sorted(fs):
        p=os.path.join(d,f); k=os.path.relpath(p,o)
        if f=='list.json' : continue
        H.update(k.encode()+str(os.path.getsize(p)).encode()+open(p,'rb').read(1<<20))
        if f.endswith('.tx'):
            b=open(p,'rb'); assert b.read(4)==b'YTX1'; n=struct.unpack('<I',b.read(4))[0]; j=json.loads(b.read(n)); assert os.path.getsize(p)==8+n+sum(l[2] for l in j['levels']); F[k[:-3]]=[j['w'],j['h'],j['d']]
P=json.load(open(o+'/people/people.json')) if os.path.exists(o+'/people/people.json') else {}
json.dump(dict(v=H.hexdigest()[:8],files=F,people=P),open(o+'/list.json','w'),separators=(',',':')); print(len(F),'pictures',len(P),'people',sum(os.path.getsize(os.path.join(d,f)) for d,_,fs in os.walk(o) for f in fs)>>20,'MB')
