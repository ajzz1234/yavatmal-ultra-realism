"""Houses built since the outlines were drawn: spots that look like roofs in the Sentinel-2 pictures of October to December 2026 (open data, 10 m) and where the map has no house.
A classifier learns from the houses we know what a roof looks like in six bands and five pictures; each half of the town is judged by what was learnt in the other half
(it finds 88 in 100 of the known houses at 3.6 in 100 cells of empty ground). -> blender/metro_found.json: [x, z, angle, width, depth, how sure, ...], read by metro_map.py
   python blender/metro_found.py <dir with ms_*.npz: a = B02 B03 B04 B08 B11 B12, t = transform> <work dir with map.json (made WITHOUT metro_found.json), s2fit.json> <out.json>      needs numpy, cv2, shapely, scikit-learn"""
import sys, json, math, glob; import numpy as np, cv2; from shapely import STRtree; from shapely.geometry import LineString, Point; from sklearn.ensemble import HistGradientBoostingClassifier as HG
DATA, WK, OUT = sys.argv[1:4]; TH = .55
M = json.load(open(WK + '/map.json')); f = json.load(open(WK + '/s2fit.json')); X0, X1, Z0, Z1 = M['ext']; gx, gz = np.meshgrid(np.arange(X0 + 2.5, X1, 5), np.arange(Z0 + 2.5, Z1, 5)); b = np.array([q[:5] for q in M['boxes']], float)
co,si=np.cos(b[:,2]),np.sin(b[:,2]); c4=[np.stack([b[:,0]+u*b[:,3]/2*co+v*b[:,4]/2*si,b[:,1]-u*b[:,3]/2*si+v*b[:,4]/2*co],-1) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))]; P=np.stack(c4,1); im=np.zeros((gx.shape[0]*5,gx.shape[1]*5),np.uint8)
for q in P: cv2.fillPoly(im,[np.round((q-[X0,Z0])*16).astype(np.int32)],255,shift=4)
H=cv2.blur(im,(9,9))[2::5,2::5]/255.; rd=np.zeros_like(im)
for r in M['roads']: cv2.polylines(rd,[np.round((np.array(r['p'])-[X0,Z0])*16).astype(np.int32)],0,255,max(1,int(2*r['h'])),shift=4)
R=cv2.blur(rd,(9,9))[2::5,2::5]/255.
F=[]
for fn in sorted(glob.glob(DATA+'/ms_*.npz')):
    z=np.load(fn); a=z['a'].astype(np.float32); t=z['t']; SX,SZ=(-9,-2.5) if '1007' in fn else (-9,-5); e=f[0]+(gx+SX)*f[1]+(gz+SZ)*f[2]; n=f[3]+(gx+SX)*f[4]+(gz+SZ)*f[5]; u,v=((e-t[2])/t[0]-.5).astype(np.float32),((n-t[5])/t[4]-.5).astype(np.float32); B,G,Rr,N,S1,S2=[cv2.remap(q,u,v,cv2.INTER_CUBIC)+60 for q in a]
    l=np.log(np.maximum(B+G+Rr,60)); F+=[l,l-cv2.blur(l,(13,13)),l-cv2.blur(l,(5,5)),(N-Rr)/(N+Rr),(Rr-B)/(Rr+B),(S1-N)/(S1+N),(S2-S1)/(S2+S1),(S1-Rr)/(S1+Rr),np.log(np.maximum(B,30)),(G-B)/(G+B)]
F=np.array(F); k=10; F=np.moveaxis(np.concatenate([np.median(F.reshape(-1,k,*H.shape),0),F.reshape(-1,k,*H.shape).max(0)-F.reshape(-1,k,*H.shape).min(0)]),0,-1).astype(np.float32)
D=cv2.blur((H>.5).astype(np.float32),(21,21)); sub=(D>.01)&(D<.35); far=cv2.dilate((H>.02).astype(np.uint8),np.ones((3,3)))==0; pos=(H>.85)&sub&(R<.05); neg=far&(R<.05)&(D>.004)&(D<.35); rng=np.random.default_rng(1); pi,ni=np.argwhere(pos),np.argwhere(neg); hf=lambda I:(I[:,1]//60+I[:,0]//60)%2==0; P=np.zeros((2,)+H.shape,np.float32); q=(D>.002)&(R<.7); I=np.argwhere(q)
for h in (0,1):      # each half of the town judged by the other
    s=lambda A,n:(lambda A:A[rng.choice(len(A),min(n,len(A)),0)])(A[hf(A)==bool(h)]); a,b=s(pi,9000),s(ni,40000); T=HG(max_iter=220,learning_rate=.07,l2_regularization=1.,min_samples_leaf=60).fit(np.concatenate([F[tuple(a.T)],F[tuple(b.T)]]),np.r_[np.ones(len(a)),np.zeros(len(b))]); P[h][tuple(I.T)]=T.predict_proba(F[tuple(I.T)])[:,1]

yy,xx=np.indices(H.shape); P=np.where((xx//60+yy//60)%2==0,P[1],P[0])
near=cv2.dilate((H>.25).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3))); Q=np.where((near==0)&(R<.25),P,0).astype(np.float32); big=cv2.resize(Q,None,fx=5,fy=5,interpolation=cv2.INTER_LINEAR); m=(big>TH).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
n,l,st,ce=cv2.connectedComponentsWithStats(m,connectivity=4); L=[LineString(r['p']) for r in M['roads']]; T=STRtree(L); out=[]
for i in range(1,n):
    x,y,w,h,a=st[i]
    if a<46: continue
    pts=np.argwhere(l[y:y+h,x:x+w]==i)[:,::-1]+[x,y]; c=pts.mean(0); gx,gz=X0+c[0]+.5,Z0+c[1]+.5; j=T.nearest(Point(gx,gz)); s=L[j].project(Point(gx,gz)); p,q=L[j].interpolate(max(0,s-2)),L[j].interpolate(s+2); d=Point(gx,gz).distance(L[j])
    al=math.atan2(q.x-p.x,q.y-p.y)+math.pi/2; u=(pts-c)@np.array([math.cos(al),-math.sin(al)]); v=(pts-c)@np.array([math.sin(al),math.cos(al)]); W,De=np.percentile(u,96)-np.percentile(u,4)+1,np.percentile(v,96)-np.percentile(v,4)+1; fill=a/(W*De); mp=float(big[y:y+h,x:x+w][l[y:y+h,x:x+w]==i].mean()) if a<20000 else 0
    k=math.sqrt(max(.3,min(1,fill))); W*=k; De*=k
    if a>1000 or mp<.66 or (a>420 and mp<.76) or fill<.42 or min(W,De)<4.2: continue
    nu,nv=max(1,round(W/12.5)) if W>18 else 1,max(1,round(De/13.5)) if De>19 else 1; co,si=math.cos(al),math.sin(al); cu,cv_=(np.percentile(u,96)+np.percentile(u,4))/2,(np.percentile(v,96)+np.percentile(v,4))/2
    for iu in range(nu):
        for iv in range(nv):
            uu,vv=cu+(iu+.5-nu/2)*W/nu,cv_+(iv+.5-nv/2)*De/nv; X,Z=gx+uu*co+vv*si,gz-uu*si+vv*co; w1,d1=W/nu*(.9 if nu>1 else 1),De/nv*(.88 if nv>1 else 1); out.append([round(X,1),round(Z,1),round(al,4),round(w1,1),round(d1,1),round(mp,2),int(a),round(d,1)])
json.dump(out, open(OUT, 'w')); print(len(out), 'new houses')
