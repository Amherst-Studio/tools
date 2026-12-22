"""Registered 4591 raw arrays, visible and contact scopes versus signed Bend.
Run from the repository root. The optional arguments allow a staged Resources
directory, a separate corrected YardSurface, and a future frozen reference.
"""
from pathlib import Path
import hashlib,json,sys
import numpy as np
import shapely as sh

def arg(i,default):return Path(sys.argv[i]) if len(sys.argv)>i else Path(default)
dst=arg(1,'Unity/Assets/Resources')
yard=arg(2,dst/'YardSurface.bytes')
src=arg(3,'.source-versions/bend-release-01/Unity/Assets/Resources')
def load(f):return json.loads(f.read_bytes())
def digest(f):return hashlib.sha256(f.read_bytes()).hexdigest()
assert digest(src/'Cherry.bytes')=='e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796'
assert digest(src/'YardSurface.bytes')=='c55dedc69b06cdf9668687a34f18ade95331cbbbb56d35a0cc2d228987054ce0'
assert digest(src/'LoopPlants.json')=='e65bc8980422251e27cf37b815fe80ae45ae2cb9427fe378b6eb2483a85f1a9a'
assert digest(src/'East.bytes')==digest(dst/'East.bytes')
old,new=[np.memmap(folder/'Cherry.bytes',mode='r',offset=76,dtype='<f4').reshape(2,-1,3,3) for folder in [src,dst]]
assert np.isfinite(new).all()
L,oldR,newR=174614,186078,209985
assert old.shape[1]==290132 and new.shape[1]==314039
assert old[:,:L].tobytes()==new[:,:L].tobytes() and old[:,oldR:].tobytes()==new[:,newR:].tobytes()
assert np.fromfile(src/'Cherry.bytes','u1',76).tobytes()==np.fromfile(dst/'Cherry.bytes','u1',76).tobytes()
def packets(folder):
 data=np.fromfile(folder/'LoopPackets.bytes',dtype='<u4')
 assert data[0]==0x3148434c and data[2]==10
 cursor=3;seen=np.zeros(data[1],int);batches=[]
 for i in range(10):
  k=int(data[cursor])
  intervals=data[cursor+1:cursor+1+k*2].reshape(-1,2).astype(int)
  for t,n in intervals:seen[t:t+n]+=1
  batches.append(np.concatenate([np.arange(t,t+n)for t,n in intervals]));cursor+=1+k*2
 assert (seen==1).all() and cursor==len(data)
 return batches
for i,(before,after)in enumerate(zip(packets(src),packets(dst))):
 if i==8:
  assert np.array_equal(before[:oldR-L],np.arange(L,oldR)) and np.array_equal(after[:newR-L],np.arange(L,newR))
  before=before[oldR-L:];after=after[newR-L:]
 assert np.array_equal(before+(before>=oldR)*(newR-oldR),after),'offsets of packet '+str(i)
tag=new[1,:,:,0]
for code,count in [(-1,6322),(-10,77),(-15,12),(-8,72),(-30,22),(-2,217),(-17,46)]:
 ids=np.flatnonzero(tag[L:newR,0]==code)+L
 assert len(ids)==count and (tag[ids]==code).all(),code
 if code==-2:assert np.array_equal(ids,np.arange(203744,203961))
 if code==-17:assert np.array_equal(ids,np.arange(205609,205655))
p,q=[load(folder/'LoopPlants.json')for folder in [src,dst]]
for k in ['floors','rails']:
 p['lots'][k]=[r for r in p['lots'][k]if r[-1]!=7741]
assert p['lots']['stairs'][-1]['id']==q['lots']['stairs'][-1]['id']==7741
p['lots']['stairs'][-1]=q['lots']['stairs'][-1]
assert p==q
station=p['lots']['stairs'][-1]; probes=np.array(station['probes'])
assert len(probes)==11 and station['steps']==9
assert np.max(abs(np.diff(probes[:10,2])+.186))<.00001
assert abs(probes[0,2]+19.63)<1e-5
old_yard,new_yard=[np.fromfile(f,dtype='u1').reshape(768,864,4) for f in (src/'YardSurface.bytes',yard)]
assert np.array_equal(old_yard[:,:,3],new_yard[:,:,3])
v,u=np.where((old_yard!=new_yard).any(2))
assert len(v)==10293 and digest(yard)=='f340d6aa0651e9efc5503774728a52cb68de7b9fe4f04fcb7f12ba10d13ecc3e'
# The quarter-meter raster contains three classes of changes. Its cladding
# shadow uses a 4.5 m falloff. The earlier 7741 proxy has padded shadows
# below the old platform. Drive edges are antialiased around their outline.
points=sh.points(552.125+u*.25,-1175.875+v*.25)
reg=load(Path('scripts/field/bend/lot.json'));h=reg['prior'];a=h['yaw']
def place(U,V):
 return [723.7+U*np.cos(a)-V*np.sin(a),-1126.1+V*np.cos(a)+U*np.sin(a)]
terms=[sh.Polygon([place(l,t),place(l,b),place(r,b),place(r,t)])for l,t,r,b,*_ in h['parts']]
terms.append(sh.Polygon(load(Path('scripts/field/stroll/next/plan.json'))['sites']['4591']['survey']['STRUCTURES']['4591']['xz']))
distance=sh.distance(sh.union_all(terms),points)
mask=distance<4.51
for shape in [h['ring'],h['walk'],reg['lot']['ring'],reg['lot']['walk']['ring']]:
 mask|=sh.distance(sh.Polygon(shape).boundary,points)<.89
assert mask.all(),(points[~mask][:3],len(points[~mask]))
print(json.dumps(dict(site=[L,newR],faces=int(new.shape[1]),otherFaces=L+new.shape[1]-newR,packet=8,drive=217,walk=46,carCount=len(q['cars']),shrubs=len(q['plantings']),probes=len(probes),changedYard=len(v),furthest=float(distance.max()))))
