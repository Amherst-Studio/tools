from data import *
from geom import *
from functools import lru_cache
import math,gzip
segments=[]
omit=set(bridges['buried'])|{b['id'] for b in bridges['bridges']}
layers=read(w/'road-layers.json')['ways']
for i,(name,t,p) in enumerate(roads):
 if str(survey['wayIds'][i]) in layers:omit.add(i)
 pts=np.array(p,dtype=np.float32).astype(float).reshape(-1,2)
 widths0=rules['profile'][i][3]
 rad=np.asarray(widths0,dtype=np.float32).astype(float)*.5 if widths0 else np.full(len(pts),[2.85,4.3,5,5.9,7][t])
 if i==1282:
  line=(g/'Amherst/Winsor.cs').read_text().split('Line={')[1].split('};')[0]
  pts=np.array(re.findall(r'new\(([\d.]+)f?,([\d.]+)f?\)',line),float)
  rad=np.full(len(pts),4.58)
 if i==652:
  a=np.deg2rad(-21-np.arange(21)*18)
  pts=np.vstack([np.stack([-852.65+8.11*np.cos(a),3322.58+7.78*np.sin(a)],1),pts[3:]])
  rad=np.r_[np.full(21,3.19),rad[3:]]
 assert len(pts)==len(rad)
 for j,(a,b) in enumerate(zip(pts,pts[1:])):
  if np.linalg.norm(b-a)>.0001:segments.append([i,*a,*b,rad[j],rad[j+1]])
S=np.array(segments)
R=S[:,0].astype(int)
A=S[:,1:3];B=S[:,3:5];V=B-A;L=np.linalg.norm(V,axis=1)
U=V/L[:,None];N=U[:,::-1]*[-1,1];H=S[:,5:7]
lower=np.minimum(A,B)-H.max(1)[:,None];upper=np.maximum(A,B)+H.max(1)[:,None]
grid=collections.defaultdict(list)
for j,((x,y),(u,v)) in enumerate(zip(np.floor(lower/144).astype(int),np.floor(upper/144).astype(int))):
 for a in range(x,u+1):
  for b in range(y,v+1):grid[a,b].append(j)
def nearby(lo,hi,pad=0):
 lo=np.asarray(lo)-pad;hi=np.asarray(hi)+pad
 x,y=np.floor(lo/144).astype(int);u,v=np.floor(hi/144).astype(int)
 ids=np.array(sorted({j for a in range(x,u+1) for b in range(y,v+1) for j in grid[a,b]}),int)
 return ids[((lower[ids]<=hi)&(upper[ids]>=lo)).all(1)]
@lru_cache(None)
def ribbon(j,inset=.4):
 # Linear width at perpendicular projection, clamped to endpoints with semicircular caps.
 a=np.arange(129)*np.pi/128
 d=np.outer(np.cos(a),N[j])+np.outer(np.sin(a),U[j])
 return poly(np.vstack([B[j]+d*(H[j,1]-inset),A[j]-d*(H[j,0]-inset)]))
def candidate(p,j,inset):
 # Separating axes for the tapered strip, plus the two rounded ends.
 d=p-A[j];u=d[:,:,0]*U[j,0]+d[:,:,1]*U[j,1];v=d[:,:,0]*N[j,0]+d[:,:,1]*N[j,1]
 r=H[j,0]-inset+(H[j,1]-H[j,0])*u/L[j]
 main=(u.max(1)>0)&(u.min(1)<L[j])&((v-r).min(1)<0)&((v+r).max(1)>0)
 for t,h in zip((0,L[j]),H[j]-inset):
  main|=(np.maximum(0,np.maximum((u-t).min(1),(t-u).min(1)))**2+np.maximum(0,np.maximum(v.min(1),-v.max(1)))**2<h*h)
 return main
def matching(p,inset=.4):
 if not len(p):return
 lo=p.min(1);hi=p.max(1)
 for j in nearby(lo.min(0),hi.max(0)):
  if R[j] in omit:continue
  k=np.flatnonzero((lo[:,0]<upper[j,0]-inset)&(hi[:,0]>lower[j,0]+inset)&(lo[:,1]<upper[j,1]-inset)&(hi[:,1]>lower[j,1]+inset))
  if len(k):
   k=k[candidate(p[k],j,inset)]
   if len(k):yield j,k
def surveyholes():
 with gzip.open(w.parent/'town/streets/data/survey.json.gz') as f:features=json.load(f)
 for i,(kind,p,rings0) in enumerate(features['road']):
  for k,ring in enumerate(rings0):
   q=np.asarray(ring).reshape(-1,2)
   if np.ptp(q,0).max()<500:yield f'{i}.{k}',poly(q)
