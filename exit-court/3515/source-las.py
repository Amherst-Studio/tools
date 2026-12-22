"""Extract 3515 using the existing 2015 LAS cache. No network or project writes."""
from pathlib import Path
import json,io,hashlib,laspy,pyproj,numpy as np
out=Path(__file__).parent
info=json.load(open('src/village-tiles.json'))
catalog={f:[n,sha]for source in [info,json.load(open('src/cushman-tiles.json'))] for f,n,sha in source['blocks']}
root=Path('.cache/roof-scan')/info['project']
ep=json.load(open(root/'ept.json'))
assert ep['dataType']=='laszip' and str(ep['srs']['horizontal'])=='3857'
x0,y0,z0,x1,y1,z1=ep['bounds']
tr=pyproj.Transformer.from_crs(4326,3857,always_xy=True)
def crs(x,z):return tr.transform(x/82350-72.515,42.39-z/111090)
xmin,ymin=crs(124,-379);xmax,ymax=crs(163,-432)
blocks={}
def gather(key):
  for tag,n in json.load(open(root/'ept-hierarchy'/(key+'.json'))).items():
    level,i,j,k=map(int,tag.split('-'))
    w=(x1-x0)/2**level
    a,b,c=x0+i*w,y0+j*w,z0+k*w
    if c>138 or c+w<90 or a>xmax or a+w<xmin or b>ymax or b+w<ymin or level>9:continue
    if n==-1:
      assert key!=tag
      gather(tag)
    elif n>0:blocks[tag+'.laz']=n
gather('0-0-0-0')
pts=[];manifest=[]
for name,n in sorted(blocks.items()):
    path=root/'ept-data'/name
    data=path.read_bytes();sha=hashlib.sha256(data).hexdigest()
    assert catalog[name]==[n,sha],name
    d=laspy.read(io.BytesIO(data),laz_backend=laspy.LazBackend.Lazrs)
    assert len(d.points)==n
    xx,yy=np.asarray(d.x),np.asarray(d.y)
    f=(xx>=xmin)&(xx<=xmax)&(yy>=ymin)&(yy<=ymax)&(d.withheld==0)&(d.classification==1)&(d.return_number==d.number_of_returns)
    lon,lat=tr.transform(xx[f],yy[f],direction='INVERSE')
    x,z=(lon+72.515)*82350,(42.39-lat)*111090
    pts.append(np.column_stack([x,z,np.asarray(d.z)[f]]))
    manifest.append([name,n,sha,int(f.sum())])
xyz=np.concatenate(pts)
np.save(out/'returns.npy',xyz)
(out/'laser.json').write_text(json.dumps(dict(project=info['project'],url=info['url'],blocks=manifest,points=len(xyz),bounds=[124,-432,163,-379]),indent=1)+'\n')
print('LAS blocks',len(blocks),'samples',len(xyz))
