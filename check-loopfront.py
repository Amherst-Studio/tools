"""Independent plan-view checks of the packed surfaces around Cherry Lane.
Use the same Python environment as amherst_2009. Pass the native camera
run.txt to authenticate the three resources read by the macOS player.
"""
from amherst_2009 import *
import json,sys,math,hashlib,os
assets=Path('Unity/Assets/Resources')
info=json.loads((assets/'LoopPlants.json').read_bytes())
if len(sys.argv)>1:
    logs=Path(sys.argv[1]).read_text()
    for name,file in [('Cherry','Cherry.bytes'),('YardSurface','YardSurface.bytes'),('LoopPlants','LoopPlants.json')]:
        digest=hashlib.sha256((assets/file).read_bytes()).hexdigest()
        assert 'AMHERST loop resource '+name+' '+digest in logs,file
def shapes(file):
    b=file.read_bytes()
    assert int.from_bytes(b[:4],byteorder='little')==9
    n=(len(b)-76)//2
    assert n%36==0
    pos=np.frombuffer(b,offset=76,count=n//4,dtype='<f4').reshape(-1,3,3)
    slots=np.frombuffer(b,offset=76+n,count=n//4,dtype='<f4').reshape(-1,3,3)[:,0,0]
    def merge(name):
        triangles=s.polygons(pos[slots==name][:,:,[0,2]])
        return s.union_all(triangles,grid_size=.002)
    return merge(-2),merge(-17)
d,w=shapes(assets/'Cherry.bytes')
scope=(563,-981,766,-1160)
sources={i:g for i,t,g in read('DRIVEWAY',scope) if t=='DRIVE-PAV'}
private={i:g for i,t,g in read('SWALK',scope) if t=='PWALK'}
# The through drive east of the loop and interior access stub are not
# residential lots. Never count either one as evidence for these homes.
pairs={1077:[2428],1078:[2427],1082:[2435],1083:[2436,2437],1085:[2441],
       1090:[2454],1091:[2456],1092:[2457],1094:[2455]}
ref=s.union_all([sources[i] for i in pairs])
refwalk=s.union_all([private[j] for ids in pairs.values() for j in ids])
def score(mesh,plan):
    common=mesh.intersection(plan).area
    return dict(area=round(mesh.area,2),reference=round(plan.area,2),
                coverage=round(common/plan.area,5),iou=round(common/mesh.union(plan).area,5))
driveparts=list(s.get_parts(d.buffer(.005)))
walkparts=list(s.get_parts(w.buffer(.005)))
assert len(driveparts)==len(walkparts)==9
homes=[]
for fid,ids in pairs.items():
    version=max(driveparts,key=lambda g:g.intersection(sources[fid]).area)
    path,=[p for p in walkparts if p.intersects(version)]
    assert version.intersection(path).area>.032,fid
    src=s.union_all([private[i] for i in ids])
    drive=score(version,sources[fid]);walk=score(path,src)
    assert drive['coverage']>.90 and drive['iou']>.78,(fid,drive)
    assert walk['coverage']>.59,(ids,walk)
    assert not s.intersects(path,s.union_all([g for g in driveparts if g!=version]))
    homes.append(dict(fid=fid,walkIds=ids,paving=drive,path=walk))
assert score(d,ref)['iou']>.92
# Clear the entire car, including bumper overhang, on all five lots.
parked=[]
for i,x,z,yaw in info['cars']:
    a=np.array([math.cos(yaw),math.sin(yaw)])*.99
    b=np.array([math.sin(yaw),-math.cos(yaw)])*2.54
    car=s.Polygon([[x,z]+e*a+f*b for e,f in [(1,1),(1,-1),(-1,-1),(-1,1)]])
    surface,=[g for g in driveparts if g.contains(car)]
    gap=surface.boundary.distance(car)
    assert gap>.18 and not car.intersects(w),[i,gap]
    parked.append(round(gap,3))
for row in info['plantings']:
    pt=s.Point(row[1],row[3])
    assert not d.intersects(pt) and not w.intersects(pt),row
for x,z,h in info['orchard']:
    assert d.distance(s.Point(x,z))>1.53 and w.distance(s.Point(x,z))>.745
hoop=d.distance(s.Point(info['hoop']))
assert abs(hoop-.36)<.004
report=dict(player=len(sys.argv)>1,drive=score(d,ref),walk=score(w,refwalk),carMargins=parked,hoop=round(hoop,3),houses=homes)
before=Path('.cache/loopfront/source/Cherry.bytes')
if before.exists():
    earlier,_=shapes(before)
    report['previous']=score(earlier,ref)
out=Path(os.environ.get('AMHERST_LOT_REPORT','output/cedar-study' if '--cedar' in sys.argv[2:] else 'output/loopfront-study'))
out.mkdir(exist_ok=True,parents=True)
(out/('player.json' if len(sys.argv)>1 else 'stage.json')).write_text(json.dumps(report,indent=2)+'\n')
print({k:v for k,v in report.items() if k!='houses'})
