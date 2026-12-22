"""After chestnut-survey.mjs, compare the painted lane divider with OSM.
Cross sections through Amherst's TOA_2009 pavement fence out lawn and walk.
Solve only across the road. The 2025 paint is the actual fit target.
"""
import hashlib, json, subprocess
from pathlib import Path
import numpy as np
import shapely as s
import pyogrio, pyproj
root=Path('.cache/schoolway')
q=json.loads((root/'grid.json').read_text())
p=np.reshape(q['p'],(-1,2))
d,G=np.array(q['d']),np.array(q['grid'])
rgb=np.fromfile(root/'strip.rgb',dtype='u1').reshape(q['H'],q['W'],3).astype(float)
lpk=Path('.cache/alignment/Amherst_MA_Basemap_2009.lpk')
if not lpk.exists():
    lpk.parent.mkdir(parents=True,exist_ok=True)
    subprocess.run(['curl','-fsSL','--max-time','90','--retry','2',
        'https://www.arcgis.com/sharing/rest/content/items/8ac63f8b93674729b2c7c0a3bb53ac39/data','-o',str(lpk)],check=True)
if hashlib.sha256(lpk.read_bytes()).hexdigest()!='dbdfffcfd5fcc1ce58caefc97fc2507ff32768a7c45d53a5861395543f1a68ff':raise ValueError('Review changed Amherst data')
file='/vsizip/{'+str(lpk.absolute())+'}/data/TOA_2009_Landbase.gdb'
proj=pyproj.Transformer.from_crs(2249,4326,always_xy=True)
def local(a):
    x,z=proj.transform(a[:,0],a[:,1])
    return np.column_stack(((x+72.515)*82350,(42.39-z)*111090))
def feet(x,z):return proj.transform(x/82350-72.515,42.39-z/111090,direction='INVERSE')
def read(name):
    bbox=(*feet(-385,980),*feet(580,550))
    meta,ids,records,(types,)=pyogrio.raw.read(file,layer='TOA09_'+name,columns=['TYPE'],bbox=bbox,return_fids=True,force_2d=True)
    assert 'Massachusetts Mainland (ftUS)' in meta['crs']
    for i,t,g in zip(ids,types,s.transform(s.from_wkb(records),local)):
        yield int(i),t,g
surf=s.union_all([s.make_valid(g) for _,t,g in read("ROAD") if t=='RD-PAV'])
def stripe(st):
    j=st*5
    x,z,u,v=G[j]
    section=s.LineString([(x-8*u,z-8*v),(x+8*u,z+8*v)])
    parts=[g for g in s.get_parts(section.intersection(surf)) if 5.4<g.length<8.2 and g.distance(s.Point(x,z))<.05]
    if len(parts)!=1:return
    c=parts[0].centroid
    mid=(c.x-x)*u+(c.y-z)*v
    # Require a narrow bright peak with yellow chroma against both wheel tracks.
    a=np.median(rgb[:,j-2:j+3,:],axis=1)
    Y=a.mean(axis=1);C=a[:,0]+a[:,1]-2*a[:,2]
    score=[]
    for i in range(round(mid*5)+80,round(mid*5)+95):
        contrast=Y[i]-max(Y[i-4],Y[i+4])
        if contrast<12 or C[i]<13 or Y[i]<131:continue
        score.append((contrast+.4*C[i],i))
    if not score:return
    i=max(score)[1]
    weights=np.maximum(Y[i-2:i+3]-max(Y[i-4],Y[i+4]),0)
    return (i-90+np.average(np.arange(-2,3),weights=weights))*.2
obs=np.array([(st,a) for st in range(16,837) if (a:=stripe(st)) is not None])
# Keep every fifth metre independent of the fit, including entire 1m image windows.
test=obs[:,0]%5==0
use=np.array([5,6,7,8,9,10,11,15,16,17,18,19,20,21,22])
N=G[(5*d).round().astype(int),2:]
B=np.array([np.interp(obs[:,0],d,row) for row in np.eye(len(d))[use]]).T
A,y=B[~test],obs[~test,1]
R=np.eye(len(use))*.34
v=np.zeros(len(use))
for _ in range(16):
    w=np.minimum(1,.16/np.maximum(np.abs(y-A@v),.001))
    v=np.linalg.solve(A.T@(w[:,None]*A)+R,A.T@(w*y))
delta=np.zeros(len(d));delta[use]=v
world=np.round(p+N*delta[:,None],3)
assert np.abs(delta).max()<3.6
assert len(obs)>310 and test.sum()>60
for k in use:print('%2d  %5.1fm  %+.2fm'%(k,d[k],delta[k]))
for sample in [~test,test]:
    print('check' if sample is test else 'train',sample.sum(),np.round(np.quantile(np.abs(obs[sample,1]),[.5,.95,1]),3),'->',np.round(np.quantile(np.abs(obs[sample,1]-B[sample]@v),[.5,.95,1]),3))
# Preserve every junction. Short chords on the school bend keep the
# curb, lane paint and road solver on the same C1 interpolant.
vec=np.diff(world,axis=0)
length=np.linalg.norm(vec,axis=1)
direction=vec/length[:,None]
def tangent(i):
    if i==14:return direction[14]
    if i==21:return direction[21]
    r=direction[i-1]*length[i]+direction[i]*length[i-1]
    return r/np.linalg.norm(r)
extra={}
curve=[]
for i,a in enumerate(world):
    curve.append(a.tolist())
    if not 14<=i<21:continue
    b=world[i+1]
    n=int(np.ceil(length[i]/(4.8 if i in (14,20) else 2.85)))
    extra[i]=[]
    for t in np.arange(1,n)/n:
        at=a+(b-a)*(3-2*t)*t*t+length[i]*t*(1-t)*((1-t)*tangent(i)-t*tangent(i+1))
        extra[i].append(at.round(3).tolist())
        curve.append(extra[i][-1])
out=dict(road=857,extra=extra,steps=np.column_stack((p[use],world[use])).tolist(),fitted=int((~test).sum()),withheld=np.round(obs[test],3).tolist())
Path('src/chestnut-registration.json').write_text(json.dumps(out,separators=(',',':'))+'\n')

# Preserve town IDs. Describe the older driveway profiles in road-relative
# coordinates to attach them to today's curb without importing survey pixels.
line=s.LineString(curve)
def side(a):
    t=line.project(a)
    x,z=line.interpolate(t).coords[0]
    (u,v),(e,f)=[line.interpolate(max(0,t+i)).coords[0] for i in [-.2,.2]]
    return 1 if (e-u)*(a.y-z)>(f-v)*(a.x-x) else -1
drives=[]
cuts={(i,a):s.offset_curve(line,i*a)for a in (5.5,11,14,17,20,23)for i in (-1,1)}
for i,t,g in read('DRIVEWAY'):
    if line.distance(g)>6 or i in (3015,3134):continue
    k=side(g.centroid)
    spans=[]
    for a in (5.5,11,14,17,20,23):
        piece=s.intersection(cuts[k,a],g)
        if piece.is_empty or piece.length<2:break
        spans.append([round(line.project(piece.centroid),2),round(piece.length,2),a])
    if not spans:continue
    if i==3137:spans.append([130.62,5.7,15]) # unpaved remainder 3134
    drives.append([i,k,spans])
# Town plow routes constrain the maintained side, including the
# transition across the marked ladder east of Regional High School Drive.
walks=[]
for fid,pts in json.load(open('src/town-records.json'))['walks']:
    if fid not in (157,161,162,163,164):continue
    for a in s.points(np.reshape(pts,(-1,2))):
        if line.distance(a)<8.68:walks.append([round(line.project(a),2),round(line.distance(a),2),fid])
poles=[]
for i,t,g in read('INFRA'):
    if not t.startswith('POLE') or g.distance(line)>10 or i in (10097,10098):continue
    poles.append([round(line.project(g),2),side(g),i,t])
assert len(walks)>45 and len(poles)==22 and len(drives)==38,(len(walks),len(poles),len(drives))
source=dict(walks=sorted(walks),drives=drives,poles=sorted(poles))
Path('src/chestnut-fronts.json').write_text(json.dumps(source,separators=(',',':'))+'\n')
