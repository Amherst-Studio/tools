"""Read the compressed native tiles independently of the asset generator."""
from amherst_2009 import *
import json,sys,zlib,math,hashlib
from shapely.affinity import rotate,translate
home=json.loads(Path('src/neighborhood-roofs.json').read_bytes())['homes']
sites=json.loads(Path('src/valley-lots.json').read_bytes())
assert len(sites)==len(home)==66
window=(-130,-830,655,-1760)
ds={i:g for i,t,g in read('DRIVEWAY',window) if t in ('DRIVE-PAV','DRIVE-UNP')}
ws={i:g for i,t,g in read('SWALK',window) if t=='PWALK'}
group={k:s.Polygon(row['ring']) for k,row in sites.items() if 'ring' in row}
paths={k:s.Polygon(row['walk']['ring']) for k,row in sites.items()}
history={k:s.union_all([ds[i] for i in row['source']]) for k,row in sites.items() if 'ring' in row}
historic=s.union_all(list(history.values()))
target=s.union_all(list(group.values()))
front=s.union_all(list(paths.values()))
assert len(history)==65 and len(paths)==66
def point(f):return s.Point(f[:2])
def iou(a,b):
    area=a.intersection(b).area
    return dict(m2=round(a.area,2),target=round(b.area,2),covered=round(area/b.area,5),iou=round(area/(a.area+b.area-area),5))
def load(root):
    index=json.loads((root/'index.bin').read_bytes())
    obj=[];parts={-2:[],-17:[],-28:[]}
    unchanged=[]
    with (root/'world.bin').open('rb') as world:
        for key,(pos,length,uncompressed) in index.items():
            i,j=map(int,key.split(','))
            if i< -1 or j> -7 or i>3 or j< -12:continue
            world.seek(pos)
            raw=zlib.decompress(world.read(length))
            assert len(raw)==uncompressed
            end=int.from_bytes(raw[:4],'little')+4
            obj.extend(json.loads(raw[4:end])[0])
            start=end+288*288*4
            tris=np.frombuffer(raw,dtype='<f4',offset=start).reshape(2,-1,3,3)
            for slot in parts:
                mask=tris[1,:,0,0]==slot
                if not mask.any():continue
                xy=tris[0,mask][:,:,[0,2]]
                if slot==-2:
                    # The original neighborhood mesh used a 5.24m square
                    # projection. Nearby municipal overlays use 5.11 x 4.37m.
                    # Keep each complete lot even when the old mesh totally
                    # missed the right driveway.
                    if key not in cells:continue
                    uv=tris[1,mask][:,:,1:]
                    municipal=(np.abs(uv-xy/[5.11,4.37])<.00016).all((1,2))
                    previous=(np.abs(uv-xy/5.24)<.00016).all((1,2))
                    if root==original:xy=xy[previous]
                    else:
                        unchanged.extend(xy[previous])
                        xy=xy[~(municipal|previous)]
                if slot==-17:
                    close=s.intersects_xy(front.buffer(.02),*xy.mean(1).T)
                    if close.any():
                        excess=np.max(np.abs(xy[close]-[144*i+72,144*j+72]))-72
                        assert excess<=7,('walk owner',key,float(excess))
                parts[slot].append(xy)
    shapes={}
    for slot,tris in parts.items():
        a=np.concatenate(tris)
        shapes[slot]=s.union_all(s.polygons(a),grid_size=.002)
    other=s.union_all(s.polygons(np.asarray(unchanged)),grid_size=.002) if unchanged else s.Polygon()
    return shapes,obj,other
root=Path('Unity/Assets/StreamingAssets/Amherst')
import os
out=Path(os.environ.get('AMHERST_LOT_REPORT','output/frontages-study'))
out.mkdir(exist_ok=True,parents=True)
player=len(sys.argv)>1
if player:
    installed=Path(sys.argv[1])/'Contents/Resources/Data/StreamingAssets/Amherst'
    for file in ['world.bin','index.bin','routes.bin','surface.bin','grading.bin','paint.bin']:
        def digest(p):
            with (p/file).open('rb') as f:return hashlib.file_digest(f,'sha256').digest()
        assert digest(root)==digest(installed),file
    root=installed
original=Path('.cache/frontages/source')
cells={str(math.floor(h['x']/144))+','+str(math.floor(h['z']/144)) for h in home}
shapes,things,other=load(root)
d=shapes[-2];w=shapes[-17];sidewalk=shapes[-28]
def camera(g):
    return [s.get_coordinates(p.exterior).round(3).tolist() for p in s.get_parts(g) if p.area>.12]
report=dict(installed=player,drive=iou(d,historic),fit=iou(d,target),walk=iou(w.intersection(front.buffer(.01)),front))
if (original/'world.bin').exists():
    before=load(original)[0][-2].difference(other)
    report['previous']=iou(before,historic)
    (out/'old.json').write_text(json.dumps(camera(before)))
(out/'now.json').write_text(json.dumps(camera(d)))
print(report,flush=True)
obstructed=[]
for model,x,_,z,yaw,wx,wy,wz,*rest in things:
    if 6<=model<=23 and (d.distance(s.Point(x,z))<.26 or front.distance(s.Point(x,z))<.26):
        obstructed.append((model,x,z))
assert not obstructed,obstructed[:5]
assert report['fit']['iou']>.999 and report['walk']['iou']>.998,report
assert report['drive']['covered']>.966 and report['drive']['iou']>.93
parked=[]
for lot,car,x,z,a in json.loads(Path('src/valley-green.json').read_bytes())['cars']:
    pose,=[r for r in things if r[0]==car and math.hypot(r[1]-x,r[3]-z)<.001]
    assert abs(pose[4]-a)<.0001
    body=translate(rotate(s.box(-1.04,-2.57,1.04,2.57),a,origin=(0,0),use_radians=True),x,z)
    paving=d.intersection(group[str(lot)].buffer(.01))
    assert paving.contains(body) and body.distance(front)>.36 and body.distance(sidewalk)>1.24
    parked.append(round(body.distance(paving.boundary),3))
assert len(parked)==22
report['carMargins']=parked
print('Parked cars',len(parked),'smallest edge clearance',min(parked))
report['approaches']=[]
for k,row in sites.items():
    p=group[k] if k in group else group[str(row['shared'])]
    a=d.intersection(p.buffer(.008))
    b=w.intersection(paths[k].buffer(.008))
    assert a.area/p.area>.995 and b.area/paths[k].area>.99,k
    assert point(row['walk']['step']).distance(b)<.01,k
    if row['walk']['public']:
        if k!='62':assert b.distance(sidewalk)<.015,k
    else:assert a.distance(b)<.008,(k,a.distance(b))
    if row['bay']:
        h=home[int(k)];bay=row['bay']
        yaw=h['yaw']-bay['side']*math.pi/2+bay.get('angle',0)
        if 'annex' in h:
            assert bay['wing']==-1 and h['annex']['angle']==bay['angle']
        sill=s.LineString([(bay['u']+t*bay['width']*.5,bay['v']+.23) for t in (-1,1)])
        line=translate(rotate(sill,yaw,origin=(0,0),use_radians=True),h['x'],h['z'])
        assert line.difference(a).length<=.012,('sill',k,line.difference(a).length)
    assert a.distance(point(row['lip']))<.12,(k,a.distance(point(row['lip'])))
    j=row['walk']['source']
    report['approaches'].append(dict(house=int(k),source=row['source'],drive=iou(a,history[k]) if k in group else 'shared',walk=iou(b,ws[j]) if j else 'inferred'))
(out/('player.json' if player else 'stage.json')).write_text(json.dumps(report,indent=2)+'\n')
