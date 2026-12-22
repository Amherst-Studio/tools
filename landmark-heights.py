"""Compare the packed roof meshes with a historical USGS point survey.
Run roof-points.py for both districts first. No imagery is used. Offsets in
meters are positive where the game is taller. Trees or a changed roof can
affect results. This is a comparison, never an unreviewed adjustment.
To compare downtown facades use
  python scripts/landmark-heights.py output-name previous-data-folder --district
where the previous folder holds the original index.bin and world.bin.
The same survey informed the build. Treat error as a fit measurement.
"""
from pathlib import Path
import json,zlib,struct,sys,subprocess
import numpy as np
from shapely import Polygon,contains_xy
src=Path('.cache/roof-scan/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018')
root=Path('Unity/Assets/StreamingAssets/Amherst')
art=Path('Unity/Assets/Resources')
index=json.loads((root/'index.bin').read_bytes())
buildings=json.loads(Path('src/map.json').read_bytes())['buildings']
def unpack(buf):
    return np.frombuffer(buf,dtype='<f4',count=len(buf)//8).reshape(-1,3,3)
def mesh(x,z,root=root,art=art,index=index):
    if x==662:
        data=(art/'Cherry.bytes').read_bytes()
        return unpack(data[4+8*struct.unpack_from('<I',data)[0]:])
    off,n,_=index[f'{int(x//144)},{int(z//144)}']
    with (root/'world.bin').open('rb') as f:
        f.seek(off)
        data=zlib.decompress(f.read(n))
    start=4+struct.unpack_from('<I',data)[0]+288*288*4
    part=unpack(data[start:])
    if x in (156.4,369,176.4):
        with (art/'Places.bytes').open('rb') as f:
            for i in (156.4,369,176.4):
                size=struct.unpack('<I',f.read(4))[0]
                if i==x:return np.concatenate((part,unpack(f.read(size))))
                f.seek(size,1)
    return part
previous=Path(sys.argv[2]) if len(sys.argv)>2 else None
district='--district' in sys.argv
paired=[]
def compare(title,x,z):
    survey='downtown' if district or x==-305.8 else 'landmarks'
    points=np.load(src/(survey+'.npy'),mmap_mode='r')
    if x==662:coords=json.loads(Path('src/cherry-home.json').read_bytes())['corners']
    else:coords=next(r[7] for r in buildings if [x,z]==r[:2])
    poly=Polygon(np.array(coords).reshape(-1,2)).buffer(-1)
    u0,v0,u1,v1=poly.bounds
    u,v=points[:,0],points[:,1]
    sub=points[(u>u0)&(u<u1)&(v>v0)&(v<v1)]
    u,v,h,c,last=sub.T
    take=(c==1)&(last==1)&contains_xy(poly,u,v)
    u,v,h=u[take],v[take],h[take]
    # Bin returns at 1 m, rejecting mixed roof edges and very sparse cells.
    bins={}
    for a,b,d in zip(np.floor(u).astype(int),np.floor(v).astype(int),h):
        bins.setdefault((a,b),[]).append(float(d))
    keep=[(i,j,np.median(h)) for (i,j),h in bins.items() if len(h)>=3 and max(h)-min(h)<1.25]
    if district and len(keep)<=30:return {'name':title,'excluded':'too few cells','squares':len(keep)}
    assert len(keep)>30,title
    i,j,laser=np.array(keep).T
    game=sample(mesh(x,z),i,j)
    good=np.isfinite(game)
    delta=game[good]-laser[good]
    assert len(delta)>.70*len(game),title
    q=lambda a,t:round(float(np.percentile(a,t)),2)
    stats={'name':title,'squares':int(good.sum()),'missing':int((~good).sum()),'bias_m':q(delta,50),
           'median_abs_m':q(abs(delta),50),'p90_abs_m':q(abs(delta),90)}
    if previous and (district or x in (156.4,369,176.4,-305.8) or
                     (x==662 and (previous.parent.parent/'Resources'/'Cherry.bytes').exists())):
        other=json.loads((previous/'index.bin').read_bytes())
        previous_art=previous if (previous/"Places.bytes").exists() else previous.parent.parent/"Resources"
        before=sample(mesh(x,z,previous,previous_art,other),i,j)
        common=np.isfinite(before)&good
        err0=np.abs(before[common]-laser[common]);err1=np.abs(game[common]-laser[common])
        paired.append((err0,err1))
        stats['paired']={'squares':int(common.sum()),'earlier_median_abs_m':q(err0,50),
            'earlier_p90_abs_m':q(err0,90),'current_median_abs_m':q(err1,50),'current_p90_abs_m':q(err1,90)}
    print(stats)
    return stats
def sample(triangles,i,j):
    imin,jmin=int(i.min()),int(j.min())
    raster=np.full((int(i.max()-imin+1),int(j.max()-jmin+1)),-np.inf)
    sides=triangles[:,1:]-triangles[:,0:1]
    area=sides[:,0,0]*sides[:,1,2]-sides[:,0,2]*sides[:,1,0]
    # Evaluate triangles at the center of each 1 m survey square.
    for a,b,c in triangles[abs(area)>.05].astype('f8'):
        lo=max(imin,int(np.floor(min(a[0],b[0],c[0]))))
        hi=min(imin+len(raster)-1,int(np.floor(max(a[0],b[0],c[0]))))
        left=max(jmin,int(np.floor(min(a[2],b[2],c[2]))))
        right=min(jmin+raster.shape[1]-1,int(np.floor(max(a[2],b[2],c[2]))))
        if lo>hi or left>right:continue
        X,Y=np.ogrid[lo:hi+1,left:right+1]
        X=X+.5-a[0];Y=Y+.5-a[2]
        b,c=b-a,c-a
        det=b[0]*c[2]-c[0]*b[2]
        r=(X*c[2]-Y*c[0])/det;s=(Y*b[0]-X*b[2])/det
        inside=(r>=-1e-6)&(s>=-1e-6)&(s+r<=1.000001)
        view=raster[lo-imin:hi+1-imin,left-jmin:right+1-jmin]
        np.maximum(view,a[1]+95+r*b[1]+s*c[1],out=view,where=inside)
    return raster[(i-imin).astype(int),(j-jmin).astype(int)]
if district:
    # Reuse the placement ledger rather than restating 35 footprint keys.
    plan="import {blocks} from './scripts/district-plan.mjs';console.log(JSON.stringify(blocks))"
    rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',plan]))
    results=[compare(f'{x}, {z} {list(faces.values())[0][0]}',x,z) for x,z,_,_,_,faces in rows]
else:results=[compare(*site) for site in [('Cherry Lane',662,-1016),('North Fire Station',-12.8,-987.5),
 ('UMass police station',.5,-880),('Wildwood',156.4,299.5),('Regional middle school',369,598.5),
 ('Regional high school',176.4,1023.6),('Town Hall',-305.8,1614.6)]]
out=Path('output')/(sys.argv[1] if len(sys.argv)>1 else 'roofline')
out.mkdir(exist_ok=True)
if district:
    earlier,current=(np.concatenate(a) for a in zip(*paired))
    totals={'building_count':len(paired),'common_squares':len(earlier),
        'earlier_abs_m':np.round(np.percentile(earlier,[50,90]),3).tolist(),
        'current_abs_m':np.round(np.percentile(current,[50,90]),3).tolist()}
    print(totals)
    (out/'district-heights.json').write_text(json.dumps({
      'source':src.name,'note':'In-sample comparison of 1 m bins, median and 90th percentile. The same survey informed modeling.',
      'paired':totals,'results':results},indent=2)+'\n')
    sys.exit()
(out/'landmarks.json').write_text(json.dumps({'source':src.name,'results':results},indent=2)+'\n')
(out/'landmark-tiles.json').write_bytes((src/'landmarks.json').read_bytes())
