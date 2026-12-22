"""Download just the USGS EPT blocks for one survey.
Run with laspy[lazrs], numpy and pyproj. No signed requests or paid buckets.
"""
import argparse,hashlib,json,subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
import laspy
from pyproj import Transformer

project='USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
host='https://usgs-lidar-public.s3.amazonaws.com/'+project+'/'
dest=Path('.cache/roof-scan')/project
dest.mkdir(parents=True,exist_ok=True)
def get(name):
    path=dest/name
    if not path.exists():
        path.parent.mkdir(exist_ok=True)
        tmp=path.with_suffix('.part')
        subprocess.run(['curl','-fsSL','--retry','2','--max-time','70','--max-filesize','16000000',host+name,'-o',str(tmp)],check=True)
        tmp.replace(path)
    return path
ept=json.loads(get('ept.json').read_bytes())
assert ept['dataType']=='laszip' and str(ept['srs']['horizontal'])=='3857'
cli=argparse.ArgumentParser()
districts={'downtown':[(-790,1080,-80,2090)],
           'amity':[(-550,1460,-430,1596)],
           'montague':[(-1385,-2370,-1240,-2210)],
           'avenues':[(-270,-1710,66,-890),(-402,-890,70,1190)],
           'pineyards':[(-1320,-2415,-620,-2145),(-840,-2640,-280,-2220),
                        (190,-2680,812,-2475),(275,-2520,610,-2360),(-802,-2900,-600,-2495)],
           'schoolyards':[(-346,555,144,905),(380,607,640,882),(-200,-1130,125,735)],
           'schoolstreets':[(70,72,469,1030),(469,100,855,402)],
           'college':[(-1470,-290,-650,440)],
           'quadrangle':[(-455,1830,90,2370)],
           'garage':[(-1440,-270,-1050,100)],
           'hadley':[(-3200,3080,-2180,4020)],
           'woodland':[(-625,-3430,270,-2560),(-333,-2560,319,-1680)],
           'orchard':[(-60,-1780,420,-950),(395,-1440,946,-795)],
           'landmarks':[(-90,-1055,70,-810),(522,-1210,820,-931),
                        (46,197,246,396),(241,449,489,744),(39,875,315,1162)]}
cli.add_argument('district',choices=sorted(districts),nargs='?',default='downtown')
district=cli.parse_args().district
xy=Transformer.from_crs(4326,3857,always_xy=True)
lonlat=Transformer.from_crs(3857,4326,always_xy=True)
bounds=[]
for east0,south0,east1,south1 in districts[district]:
    xmin,ymin=xy.transform(east0/82350-72.515,42.39-south1/111090)
    xmax,ymax=xy.transform(east1/82350-72.515,42.39-south0/111090)
    bounds.append((xmin,ymin,xmax,ymax))
x0,y0,z0,x1,y1,z1=ept['bounds']
keys={}
def visit(node):
    for k,count in json.loads(get('ept-hierarchy/'+node+'.json').read_bytes()).items():
        level,ix,iy,iz=map(int,k.split('-'))
        w=(x1-x0)/2**level
        x,y,z=x0+ix*w,y0+iy*w,z0+iz*w
        if z>300 or z+w<0 or not any(x<=xmax and x+w>=xmin and y<=ymax and y+w>=ymin for xmin,ymin,xmax,ymax in bounds):continue
        if count==-1:
            assert k!=node
            visit(k)
        elif count>0 and level<=9:keys[k]=count
visit('0-0-0-0')
print('EPT blocks',len(keys),'raw points',sum(keys.values()),flush=True)
assert 0<len(keys)<180 and sum(keys.values())<26000000
def download(k):return get('ept-data/'+k+'.laz')
with ThreadPoolExecutor(4) as workers:chunks=list(workers.map(download,sorted(keys)))
samples=[]
manifest=[]
for path in chunks:
    pts=laspy.read(path,laz_backend=laspy.LazBackend.Lazrs)
    assert len(pts.points)==keys[path.stem]
    manifest.append([path.name,len(pts.points),hashlib.sha256(path.read_bytes()).hexdigest()])
    x,y=np.asarray(pts.x),np.asarray(pts.y)
    pick=np.zeros(len(x),dtype=bool)
    for xmin,ymin,xmax,ymax in bounds:
        pick|=(x>=xmin)&(x<=xmax)&(y>=ymin)&(y<=ymax)
    pick&=(pts.withheld==0)
    lon,lat=lonlat.transform(x[pick],y[pick])
    samples.append(np.column_stack([(lon+72.515)*82350,(42.39-lat)*111090,np.asarray(pts.z)[pick],np.asarray(pts.classification)[pick],(pts.return_number==pts.number_of_returns)[pick]]).astype('f4'))
    del pts
data=np.concatenate(samples)
np.save(dest/(district+'.npy'),data)
(dest/(district+'.json')).write_text(json.dumps(dict(project=project,url=host,blocks=manifest,points=len(data)),indent=2))
print('Local samples',data.shape,np.unique(data[:,3],return_counts=True))
