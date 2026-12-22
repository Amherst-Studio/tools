"""Close the gap in measured East Pleasant paint between Grantwood and Pine.
Inputs are the MassGIS 2025 station raster from pine-survey.mjs and TOA09_ROAD.
The east/south coordinates in the result are metres in the game projection.
"""
from amherst_2009 import Path,np,s,read
import hashlib
import json
from collections import Counter
import sys

base = Path('.cache/pine')
sample = json.loads((base/'871.json').read_text())
raw = (base/'871.rgb').read_bytes()
rgb = np.frombuffer(raw, dtype='u1').reshape(sample['H'],sample['W'],3)
grid = np.array(sample['grid'])
points = np.reshape(sample['p'],(-1,2))
along = np.array(sample['d'])
roads = [r for r in json.loads(Path('src/map.json').read_text())['roads'] if r[1]>=0]
assert roads[871][2] == sample['p'] and tuple(rgb.shape)==(181,1808,3)
pine = next(r for r in json.loads(Path('src/pine-registration.json').read_text()) if r['id']==4863)
start = np.array(json.loads(Path('src/pleasant-registration.json').read_text())['steps'][-1][2:])
end = np.array(pine['steps'][0][2:])
assert np.allclose(pine['steps'][0][:2],points[-1])
bbox=(0,-1800,120,-2220)
pavement=s.union_all([s.make_valid(g) for i,t,g in read('ROAD',bbox) if t=='RD-PAV'])
# The .rgb strip is already rectified on normals to the unedited graph.
# Each estimate uses 1.4 m of street. Every other 2 m section is withheld.
offset=(np.arange(181)-90)*.2
rejections=Counter()
def measure(m):
    j=m*5
    x,z,nx,nz=grid[j]
    q=np.array([x,z])
    n=np.array([nx,nz])
    img=np.median(rgb[:,j-3:j+4],axis=1)
    brightness=img.mean(axis=1)
    def peak(a,b):
        indices=np.where((offset>=a)&(offset<=b))[0]
        i=indices[np.argmax(brightness[indices])]
        floor=np.median(brightness[indices])
        weights=np.maximum(0,brightness[i-1:i+2]-floor)
        return offset[i]+.2*(weights[-1]-weights[0])/max(.001,sum(weights)),brightness[i]-floor
    left,lc=peak(-5.6,-2.7)
    right,rc=peak(1.5,4.1)
    middle=.5*(left+right)
    chroma=img[:,0]-img[:,2]
    radius=abs(offset-middle)
    normal=np.median(chroma[(radius>1.1)&(radius<2.15)])
    weight=(radius<=.78)*np.clip(chroma-normal-3,0,24)
    yellow=offset@weight/max(.01,weight.sum())
    if min(lc,rc)<11 or not 6.25<right-left<7.24:
        rejections['white']+=1;return
    if weight.max()<5 or abs(yellow-middle)>.43:
        rejections['yellow']+=1;return
    cut=pavement.intersection(s.LineString([q-n*9,q+n*9]))
    pieces=[p for p in s.get_parts(cut) if p.distance(s.Point(q))<.01]
    if len(pieces)!=1:
        rejections['edge']+=1;return
    where=(s.get_coordinates(pieces[0])-q)@n
    u,v=where.min(),where.max()
    if not 8.55<v-u<10.66 or abs(.5*(u+v)-middle)>.63:
        rejections['width']+=1;return
    return [m,x,z,nx,nz,u,v,left,right,yellow]

train=[];check=[]
for m in range(4,359,2):
    row=measure(m)
    if row:
        (check if m%4 else train).append(row)
print('Training',len(train),'withheld',len(check),dict(rejections))
assert min(len(train),len(check))>45
I=np.eye(len(points))
A=[]; B=[]; widths=[]
def observation(coeff,m,h,w):
    A.append(coeff*w)
    B.append(m*w)
    widths.append(h*w)
for m,x,z,nx,nz,u,v,l,r,y in train:
    i=np.searchsorted(along,m)-1
    t=(m-along[i])/(along[i+1]-along[i])
    observation(I[i]*(1-t)+I[i+1]*t,.52*(l+r)/2+.25*y+.23*(u+v)/2,(r-l)/2,1)
normals=grid[np.rint(along*5).astype(int),2:]
# Shared node already registered by the Pine pass. The Grantwood junction
# is free to move as a single node on both road records and the side street.
last=(end-points[-1])@normals[-1]
observation(I[-1],last,3.40,1000)
J=np.diff(I,axis=0)/np.diff(along)[:,None]
for row in J:observation(row,0,0,18)
for row in np.diff(J,axis=0):observation(row,0,0,48)
change,half=np.linalg.lstsq(A,np.column_stack([B,widths]),rcond=None)[0].T
fit=np.round(points+normals*change[:,None],3)
fit[-1]=end
assert max(abs(change))<1.5 and min(half)>3.1 and max(half)<3.65
steps=np.column_stack([points[:-1],fit[:-1]])
for i,p in enumerate(fit):
    print(round(along[i],2),p,'offset',round(change[i],3),'paint half-width',round(half[i],3))
for row in (train,check):
    s0=np.array(row)
    mid=(s0[:,7]+s0[:,8])*.5
    s1=np.interp(s0[:,0],along,change)
    print('Median, p95, max',np.round(np.quantile(abs(mid),[.5,.95,1]),3),'to',np.round(np.quantile(abs(mid-s1),[.5,.95,1]),3))
def angles(pos):
    v=np.diff(np.vstack([start,pos,pine['steps'][1][2:]]),axis=0)
    return np.abs(np.diff(np.unwrap(np.arctan2(v[:,1],v[:,0]))))*180/np.pi
print('Bends before and after',np.round(angles(np.vstack([points[:-1],end])),2),np.round(angles(fit),2))
result={'road':871,'steps':steps.tolist(),'end':end.tolist(),'halfTravel':np.round(half,4).tolist(),
        'fit':np.round(train,4).tolist(),'check':np.round(check,4).tolist(),
        'fields':['station','east','south','nx','nz','west','east_edge','white_left','white_right','double_yellow'],
        'reference':hashlib.sha256(raw).hexdigest()}
if '--write' in sys.argv:
    Path('src/grantwood-registration.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
