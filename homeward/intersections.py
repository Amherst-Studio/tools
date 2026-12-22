"""Independent 175 contact checks for triangle data, with diagnostics rather than a visual pass flag.
Use repo root as CWD and run .cache/alignment/tools/bin/python -B scripts/homeward/intersections.py
Optional arguments: path to Cherry.bytes, path to the build's Amherst StreamingAssets folder.
"""
import json, math, struct, sys, zlib
from pathlib import Path
import numpy as np

mesh_file = Path(sys.argv[1]) if len(sys.argv)>1 else Path('Unity/Assets/Resources/Cherry.bytes')
app = Path(sys.argv[2]) if len(sys.argv)>2 else Path('Amherst Homeward.app/Contents/Resources/Data/StreamingAssets/Amherst')
offset,size,_=json.loads((app/'index.bin').read_bytes())['4,-8']
with (app/'world.bin').open('rb') as fp:
    fp.seek(offset)
    packed=zlib.decompress(fp.read(size))
tile=json.loads(packed[4:4+struct.unpack_from('<I',packed)[0]])
home,=[row for row in tile[0] if row[0]==39 and row[1]==662]
_,x,y,z,yaw=home[:5]
c,d=math.cos(yaw),math.sin(yaw)
R=np.array([[c,0,-d],[0,1,0],[d,0,c]])
buf=mesh_file.read_bytes()
head=4+8*int.from_bytes(buf[:4],'little')
pts,attrs=np.frombuffer(buf,dtype='<f4',offset=head).reshape(2,-1,3,3)
near=(abs(pts[:,0,0]-x)<18)&(abs(pts[:,0,2]-z)<18)
P=(pts[near]-[x,y,z])@R
slots=attrs[near,0,0]
lo,hi=P.min(1),P.max(1)
width,height,depth=(hi-lo).T
r=P[(slots==-10)&(lo[:,0]<-10)&(hi[:,0]>-5)&(hi[:,1]<6)&(hi[:,1]>5)]
assert len(r)>=4, 'inspect roof topology'
top=r[:,:,1].max()
mid=np.median(r[:,:,2][r[:,:,1]==top])
u0=r[:,:,0].min()
u1=r[:,:,0].max()
fr,rr=[np.polyfit(a[:,:,2].ravel(),a[:,:,1].ravel(),1) for a in [r[r[:,:,2].mean(1)>mid],r[r[:,:,2].mean(1)<mid]]]
def roof(v):
    return np.minimum(np.polyval(fr,v),np.polyval(rr,v))
print('Frame',x,y,z,yaw,'mesh',mesh_file)
print('Wing roof lateral limits', np.round([u0,u1],4),'ridge height and v',np.round([top,mid],4),'front/rear slopes',np.round([fr[0],rr[0]],4))
# Sash quads -8 can lie partly under the lower roof in the vertical side of the main house.
# Sample each unique pane in a 201-wide grid and report hidden area fraction.
seen=set()
for i in np.where((slots==-8)&(lo[:,0]>-5.1)&(hi[:,0]<-4.0)&(width<.005)&(lo[:,1]>3.3))[0]:
    key=tuple(np.round(np.r_[lo[i],hi[i]],3))
    if key in seen:continue
    seen.add(key)
    v=np.linspace(lo[i,2],hi[i,2],201)
    buried=np.where((v>=r[:,:,2].min())&(v<=r[:,:,2].max()),np.clip((roof(v)-lo[i,1])/height[i],0,1),0)
    print('Upper side glass',np.round(lo[i],4),np.round(hi[i],4),'portion below wing %',round(100*buried.mean(),2))
# Find long front and rear faces. Check heights and 58 mm trim projection separately.
for front in [True,False]:
    walls=np.where((hi[:,0]<-3)&(lo[:,0]>-14)&(width>7.5)&(height>3.4)&(depth<.002)&((lo[:,2]>0)&(lo[:,2]<1.8) if front else (lo[:,2]<-6)&(lo[:,2]>-8)))[0]
    if not len(walls):continue
    j=walls[0]
    v,h=lo[j,2],hi[j,1]
    print('Front' if front else 'Rear','wall u limits, v, top', np.round([lo[j,0],hi[j,0],v,h],4),'above roof mm',round((h-roof(v))*1000,2))
    if front:
        detail=(lo[:,0]>lo[j,0]-.12)&(hi[:,0]<lo[j,0]+.26)&(lo[:,2]>=v-.3)&(hi[:,2]<=v+.12)&(hi[:,1]<h+.08)&(hi[:,1]>=h-.12)
        if detail.any():
            sample=P[detail].reshape(-1,3)
            print('Outer corner including first gable slats, maximum protrusion mm',round(np.max(sample[:,1]-roof(sample[:,2]))*1000,2))
        cap=(lo[:,0]>lo[j,0]-.12)&(hi[:,0]<lo[j,0]+.26)&(lo[:,2]>=v-.3)&(hi[:,2]<=v+.12)&(hi[:,1]<h+.08)&(hi[:,1]>=h-.12)&(width>.204)&(depth>.204)&(height<.001)
        if cap.any():
            sample=P[cap].reshape(-1,3)
            print('White cap end projection mm',round((sample[:,2].max()-v)*1000,2),'maximum protrusion mm',round(np.max(sample[:,1]-roof(sample[:,2]))*1000,2))
        slat=(lo[:,0]>lo[j,0]-.12)&(hi[:,0]<lo[j,0]-.013)&(width<.05)&(hi[:,1]>3.12)&(depth>.1)&(height<.026)
        if slat.any():
            sample=P[slat].reshape(-1,3)
            print('Outer gable slats maximum protrusion mm',round(np.max(sample[:,1]-roof(sample[:,2]))*1000,2))
    else:
        # Bottom of the exterior gable infill is the lower end of the large upper triangle.
        gable=(lo[:,0]>lo[j,0]-.05)&(hi[:,0]<lo[j,0]-.02)&(width<.002)&(hi[:,1]>5.3)&(lo[:,2]<=v+.03)
        if gable.any():
            print('Rear gable infill bottom minus side wall top mm', round((lo[gable,1].min()-h)*1000,2))
for i in np.where((lo[:,0]<-9)&(lo[:,0]>-14)&(hi[:,0]<-4)&(width>5.18)&(width<5.3)&(height>2.75)&(height<3)&(depth<.001)&(lo[:,2]>0))[0][:1]:
    print('Opening trim center and span', round((lo[i,0]+hi[i,0])/2,4),round(width[i],4))
# Distinguish both framing pieces, including the outer corners of each lintel.
main=P[(slots==-10)&(hi[:,1]>7)&(lo[:,0]<-3)&(hi[:,0]>0)]
assert len(main)>=4, 'inspect main roof topology'
mm=np.median(main[:,:,2][main[:,:,1]==main[:,:,1].max()])
mp=[np.polyfit(a[:,:,2].ravel(),a[:,:,1].ravel(),1) for a in [main[main[:,:,2].mean(1)>mm],main[main[:,:,2].mean(1)<mm]]]
def high_roof(v):
    return np.minimum(np.polyval(mp[0],v),np.polyval(mp[1],v))
for trim,d0,tol,condition in [('sill',1.355,.003,1),('lintel',1.28,.003,-1)]:
    parts=(lo[:,0]>-4.55)&(hi[:,0]<-4.08)&(lo[:,1]>3.91)&(hi[:,1]<7.15)&(abs(depth-d0)<tol)&(hi[:,2]<0)
    if not parts.any():
        print('No matching rear',trim,'for angle check')
        continue
    pts=P[parts].reshape(-1,3)
    gap=pts[:,1]-roof(pts[:,2]) if condition>0 else high_roof(pts[:,2])-pts[:,1]
    print('West rear',trim,'minimum clearance mm',round(np.min(gap)*1000,2))
# Check for continuity at the garage eaves. The gutter sits *outside* the shingle edge.
for side in [-1,1]:
    end=r[:,:,2].min() if side<0 else r[:,:,2].max()
    span=(width>8)&(lo[:,0]<-11)&(hi[:,0]<-3)&(height<.4)&(depth<.5)&(abs((lo[:,2]+hi[:,2])*.5-end)<.32)
    def bounds(d,h):
        p=P[span&(abs(depth-d)<.001)&(height<.001)].reshape(-1,3)
        assert len(p)>0 and abs(np.ptp(p[:,1])-h)<.001, 'recheck gutter, fascia and soffit construction'
        return p.min(0),p.max(0)
    a,b=bounds(.094,.18)
    for part,d,h in [('gutter',.084,.108),('soffit',.39,.041)]:
        e,f=bounds(d,h)
        print('Front' if side>0 else 'Rear','fascia to',part,'vertical and horizontal overlap mm',np.round((np.minimum(b,f)-np.maximum(a,e))[1:]*1000,2))
    print('Front' if side>0 else 'Rear','fascia against shingle edge mm',round(1000*(b[1]-roof(end)),2))
# Main roof is a separate geometric problem. A wall cap may pierce it even after the garage is fixed.
for side in [-1,1]:
    walls=np.flatnonzero((lo[:,0]>-4.5)&(hi[:,0]>9)&(width>12.9)&(height>5)&(depth<.003)&(lo[:,2]*side>4))
    if not len(walls):
        print('Missing main wall',side)
        continue
    j=walls[0]
    v=lo[j,2]
    limit='Front' if side>0 else 'Rear'
    print(limit,'main wall top',round(hi[j,1],4),'protrusion mm',round((hi[j,1]-high_roof(v))*1000,2))
    trim=(lo[:,0]>-4.25)&(hi[:,0]<-3.95)&(abs(lo[:,2]-v)<.23)&(width>.204)&(depth>.204)&(height<.001)&(lo[:,1]>5)
    if trim.any():
        sample=P[trim].reshape(-1,3)
        print(limit,'main corner protrusion mm',round(np.max(sample[:,1]-high_roof(sample[:,2]))*1000,2))
    ends=lo[:,2] if side<0 else hi[:,2]
    infill=(lo[:,0]>-4.23)&(hi[:,0]<-4.175)&(width<.002)&(hi[:,1]>8)&(lo[:,1]>5.5)&(ends*side>3.9)
    if infill.any():
        print(limit,'main gable infill minus wall mm',round((lo[infill,1].min()-hi[j,1])*1000,2))
for label,l,peak,fn in [('Wing',u0+.39,mid,roof),('Main',-4.16,mm,high_roof)]:
    valid=(lo[:,0]>l-.07)&(hi[:,0]<l-.018)&(width<.05)&(hi[:,1]>(3 if label=='Wing' else 5.5))&(depth>.1)&(abs(height-.024)<.001)
    if not valid.any():
        print(label,'no exterior slats detected')
        continue
    print(label,'gable slat upper corner projection mm',round(np.max(P[valid][:,:,1]-fn(P[valid][:,:,2]))*1000,2))
    runs=[np.unique(np.round(hi[valid&(abs(edge-peak)<.001),1],4)) for edge in (lo[:,2],hi[:,2])]
    if min(map(len,runs))==0:
        print(label,'no split slats detected. Inspect long courses visually.')
        continue
    same=sum(np.min(abs(runs[1]-pos))<.001 for pos in runs[0])
    print(label,'gable front courses / rear courses / aligned pairs',len(runs[0]),len(runs[1]),same)
