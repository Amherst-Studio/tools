"""Compare the two packed exteriors against the public 2015 USGS roof returns.
This measures agreement with the modelling source. It cannot establish the
accuracy of modern ornament, walls, facades, interior space or the 2017 entry.
"""
import json,struct,zlib
from pathlib import Path
import numpy as np
survey=json.loads(Path('src/college-survey.json').read_bytes())
prefix=Path('native/data')
out=Path('output/college-study')
out.mkdir(exist_ok=True,parents=True)
def positions(buffer):
    return np.frombuffer(buffer,dtype='<f4',count=len(buffer)//8).reshape(-1,3,3)
offset,size,_=json.loads((prefix/'index.bin').read_bytes())['-8,0']
with (prefix/'world.bin').open('rb') as f:
    f.seek(offset)
    raw=zlib.decompress(f.read(size))
old=positions(raw[4+struct.unpack_from('<I',raw)[0]+288*288*4:])
assert len(old)==6340
with Path('Unity/Assets/Resources/College.bytes').open('rb') as f:
    models=[positions(f.read(struct.unpack('<I',f.read(4))[0])) for _ in range(4)]
    assert not f.read(1)
points=np.load(Path('.cache/roof-scan')/survey['source']/'college.npy',mmap_mode='r')
def surface(tris,x,z):
    result=np.full(x.shape,-np.inf)
    # Barycentric height of highest packed triangle above each laser point.
    # Prefilter by area in plan, skipping vertical faces.
    a=tris[:,0];b=tris[:,1]-a;c=tris[:,2]-a
    det=b[:,0]*c[:,2]-b[:,2]*c[:,0]
    for j in np.flatnonzero(abs(det)>1e-6):
        p=tris[j]
        pick=(x>=min(p[:,0]))&(x<=max(p[:,0]))&(z>=min(p[:,2]))&(z<=max(p[:,2]))
        if not pick.any():continue
        dx=x[pick]-a[j,0];dz=z[pick]-a[j,2]
        u=(dx*c[j,2]-dz*c[j,0])/det[j]
        v=(dz*b[j,0]-dx*b[j,2])/det[j]
        above=(u>=-1e-6)&(v>=-1e-6)&(u+v<1.000001)
        if not above.any():continue
        indices=np.flatnonzero(pick)[above]
        result[indices]=np.maximum(result[indices],a[j,1]+b[j,1]*u[above]+c[j,1]*v[above])
    return result
def compare(which,center):
    cx,cz=center
    x,z,y,kind,last=points[(abs(points[:,0]-cx)<50)&(abs(points[:,1]-cz)<50)].astype('f8').T
    c,s=np.cos(survey['angle']),np.sin(survey['angle'])
    u,v=c*(x-cx)+s*(z-cz),c*(z-cz)-s*(x-cx)
    y-=95
    if which==0:
        # Exclude returns grazing the vertical ribs and near equipment outside
        # the main roof rectangle. Retain the penthouse and mechanical bays.
        du,dv=survey['tower']
        keep=(abs(u-du)<14.9)&(abs(v-dv)<14.9)&(y>56)
    else:
        nave=(abs(u+1.77)<7.8)&(abs(v+1.04)<10.8)
        cross=(abs(u+.6)<9.6)&(abs(v+1.49)<6)
        tower=(abs(u-8.46)<2.26)&(abs(v-8.32)<2.26)
        keep=(nave|cross|tower)&(y>-17)
    keep&=(kind==1)
    x=x[keep];z=z[keep];y=y[keep]
    before=surface(old,x,z)
    after=surface(models[which],x,z)
    pair=np.isfinite(after)&np.isfinite(before)
    def score(h):
        abs_error=np.abs(h[pair]-y[pair])
        return dict(median_m=round(float(np.median(abs_error)),3),p90_m=round(float(np.percentile(abs_error,90)),3),
                    within_1m_pct=round(float(np.mean(abs_error<=1)*100),1))
    assert pair.sum()>500
    return dict(target_returns=int(len(y)),paired=int(pair.sum()),missing_old=int(sum(~np.isfinite(before))),
                missing_new=int(sum(~np.isfinite(after))),previous=score(before),current=score(after))
report=dict(source=survey['source'],comparison='Absolute error along the vertical at paired 2015 roof returns, in sample. Exterior roof volumes only.',
    library=compare(0,survey['plazaCenter']),chapel=compare(1,survey['chapelCenter']))
print(report)
(out/'fit.json').write_text(json.dumps(report,indent=2)+'\n')
