"""Compare four independent houses with laser returns in each street-facing frame.
Keep terrain and tree returns visible so a data gap cannot masquerade as roof.
"""
from amherst_2009 import read,np,s,Path
from shapely.affinity import affine_transform
import json,math
def parse(filename):
    return json.loads(Path(filename).read_bytes())
root=Path('.cache/maple')
output=Path('output/maple-study')
root.mkdir(exist_ok=True,parents=True)
output.mkdir(exist_ok=True,parents=True)
plans=parse('src/neighborhood-roofs.json')
# Keep the original street frames even after the game data is regenerated.
control=parse(output/'cedar-plans.json')
reference={r['massgis']:r for r in parse('output/cedar-study/footprints.json')}
data=np.load(Path('.cache/roof-scan')/plans['project']/'orchard.npy',mmap_mode='r')
x,z,y,c,n=data.T
pts=data[(x>192)&(x<521)&(z>-1369)&(z<-1070)].astype('f8')
structures={i:(t,g) for i,t,g in read('STRUCTURES',(190,-1069,523,-1374))}
cases=[]
for index in [41,53,27,64]:
    h=control[str(index)]['site']
    x,z,t=h['x'],h['z'],h['yaw']
    co,si=math.cos(t),math.sin(t)
    local=lambda p:affine_transform(p,[co,si,-si,co,-co*x-si*z,si*x-co*z])
    def coords(p):
        return s.get_coordinates(local(p)).round(3).tolist()
    raw=pts[(abs(pts[:,0]-x)<35)&(abs(pts[:,1]-z)<35)]
    u,v=raw[:,0]-x,raw[:,1]-z
    q=np.stack([u*co+v*si,v*co-u*si,raw[:,2]-h['base']-95,raw[:,3],raw[:,4]],axis=1)
    q=q[(np.abs(q[:,0])<21)&(np.abs(q[:,1])<21)]
    fid=reference[h['record']]['town']
    town=local(structures[fid][1])
    model=s.union_all([s.box(*p[:4]) for p in h['parts']])
    box=s.box(-19,-17,19,18)
    def count(p):
        inside=s.contains_xy(p.buffer(-.3),q[:,0],q[:,1])
        a=q[inside]
        return [len(a),int(sum(a[:,3]==2)),int(sum((a[:,2]>2)&(a[:,2]<11)&(a[:,3]==1)))]
    print(index,fid,'current, town, outside town, missing',count(model),count(town),count(model.difference(town)),count(town.difference(model)))
    print('town',np.array(s.get_coordinates(town.simplify(.23))).round(1).tolist()[:18])
    np.save(root/(str(index)+'.npy'),q)
    extra=[[i,t,coords(g)] for i,(t,g) in structures.items() if i!=fid and local(g).intersects(box)]
    lot=control[str(index)]['lot']
    cases.append(dict(id=index,ref=fid,site=h,drive=coords(s.Polygon(lot['ring'])),walk=coords(s.Polygon(lot['walk']['ring'])),
        wall=coords(structures[fid][1]),extra=extra,points=q.round(2).tolist()))
(root/'evidence.json').write_text(json.dumps(cases,separators=(',',':'))+'\n')
