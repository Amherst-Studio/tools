"""Obtain last-return elevations near homes in the school and northern districts.
Reuse earlier LAZ blocks, stream any additions and retain only local returns.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json,hashlib,io,subprocess,sys
import numpy as np
import laspy
from pyproj import Transformer

project='USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
host='https://usgs-lidar-public.s3.amazonaws.com/'+project+'/'
root=Path('.cache/roof-scan')/project
village='--village' in sys.argv
tmp=Path('.cache/entries' if village else '.cache/cushman')
tmp.mkdir(parents=True,exist_ok=True)
def fetch(key):
    path=root/key
    if path.exists():return path.read_bytes()
    return subprocess.check_output(['curl','-fsSL','--max-filesize','16000000','--max-time','60','--retry','3',host+key])

ept=json.loads(fetch('ept.json'))
assert ept['dataType']=='laszip' and str(ept['srs']['horizontal'])=='3857'
xy=Transformer.from_crs(4326,3857,always_xy=True)
lonlat=Transformer.from_crs(3857,4326,always_xy=True)
def tr(x,z):return xy.transform(x/82350-72.515,42.39-z/111090)
# Use rectangles, not point-by-point queries. No personal information.
if village:
    cases=json.loads(Path('src/village-sites.json').read_text())['sites']
    lots=np.array([[q['x'],q['z']] for q in cases])
else:
    lots=np.array([[x,z] for _,x,z,_ in json.loads((tmp/'candidates.json').read_bytes())])
xmin,ymin=tr(lots[:,0]-26,lots[:,1]+26)
xmax,ymax=tr(lots[:,0]+26,lots[:,1]-26)
x0,y0,z0,x1,y1,z1=ept['bounds']
keys={}
def visit(node):
    for k,n in json.loads(fetch('ept-hierarchy/'+node+'.json')).items():
        level,ix,iy,iz=map(int,k.split('-'))
        w=(x1-x0)/2**level
        x,y,z=x0+ix*w,y0+iy*w,z0+iz*w
        if z>300 or z+w<0 or level>9:continue
        if not np.any((x<=xmax)&(x+w>=xmin)&(y<=ymax)&(y+w>=ymin)):continue
        if n==-1:
            assert k!=node
            visit(k)
        elif n>0:keys[k]=n
visit('0-0-0-0')
def filename(k):return 'ept-data/'+k+'.laz'
missing=[k for k in keys if not (root/filename(k)).exists()]
print(len(keys),'blocks',sum(keys.values()),'points,',len(missing),'uncached',sum(keys[k] for k in missing),flush=True)
if '--size' in sys.argv:sys.exit()
# 12 m grid accelerates the spatial crop. Exact footprint masks follow at fit time.
mask=np.zeros((500,330),dtype=bool)
for x,z in lots:
    i,j=int((x+1800)//12),int((z+3600)//12)
    mask[j-3:j+4,i-3:i+4]=True

def extract(k):
    part=tmp/(k+'.npz')
    if part.exists():
        with np.load(part) as f:
            if f['tag'].item()==tag:return [k+'.laz',keys[k],f['sha'].item()],f['xyz']
    data=fetch(filename(k))
    pts=laspy.read(io.BytesIO(data),laz_backend=laspy.LazBackend.Lazrs)
    assert len(pts.points)==keys[k]
    sha=hashlib.sha256(data).hexdigest()
    x,y=np.asarray(pts.x),np.asarray(pts.y)
    pick=(x>=xmin.min())&(x<=xmax.max())&(y>=ymin.min())&(y<=ymax.max())
    pick&=(pts.withheld==0)&(pts.classification==1)&(pts.return_number==pts.number_of_returns)
    lon,lat=lonlat.transform(x[pick],y[pick])
    u,v=(lon+72.515)*82350,(42.39-lat)*111090
    inside=mask[((v+3600)//12).astype(int),((u+1800)//12).astype(int)]
    xyz=np.column_stack([u[inside],v[inside],np.asarray(pts.z)[pick][inside]]).astype('<f4')
    # Keep compact extracts for uncached blocks so another fit needs no download.
    if not (root/filename(k)).exists():np.savez_compressed(part,xyz=xyz,sha=sha,tag=tag)
    return [k+'.laz',keys[k],sha],xyz
tag=hashlib.sha256(lots.tobytes()).hexdigest()
manifest=[];parts=[]
with ThreadPoolExecutor(3) as workers:
    for i,(record,xyz) in enumerate(workers.map(extract,sorted(keys))):
        manifest.append(record);parts.append(xyz)
        if i%50==0:print(i,len(keys),flush=True)
data=np.concatenate(parts)
np.save(tmp/'district.npy',data)
Path('src/village-tiles.json' if village else 'src/cushman-tiles.json').write_text(json.dumps(dict(project=project,url=host,blocks=manifest,points=len(data),selection=tag),indent=1)+'\n')
print('Filtered points',len(data))
