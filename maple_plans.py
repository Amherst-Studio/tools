"""Refit the four discrepant assemblies. Preserve their persistent site keys.
Bounds in street-facing coordinates come from TOA09 walls and lidar edges.
The out-of-square garage is a separate rigid frame around the same origin.
"""
from pathlib import Path
import math,json
import numpy as np
import shapely as s
from shapely.affinity import rotate
from roof_fit import fit

# Structure FID, old heading, correction, wall rectangles. The rear deck at
# 3707 is separate from the living area. It is not a third gabled roof.
plans={
 '116759_906197':(3707,.42615,-.04227,[[1.54,-1.66,11.09,6.79],[-5.53,-.85,1.54,6.79]]),
 '116835_906191':(3705,.37607,-.03357,[[-5.89,-3.60,4.57,5.78],[4.57,-6.04,11.89,2.4]]),
 '116676_906062':(3676,-1.55829,-.029,[[.62,-5.09,14.18,6.58],[-5.55,-4.91,.62,2.94],[-8.28,-2.93,-5.55,2.94]]),
 '116929_906032':(3496,-2.21928,.00497,[[-13.33,-1.61,1.09,6.83],[1.09,-4.02,8.82,3.99],[-8.47,-2.81,1.09,-1.61]])}
def turn(a,t):
    c,b=math.cos(t),math.sin(t)
    return np.asarray(a)@np.array([[c,-b],[b,c]])
def shape(h):
    if h.get('townStructure')==4623:return s.Polygon(h['floor4623'])
    sections=[s.box(*p[:4]) for p in h['parts']]
    if 'annex' in h:
        a=h['annex']
        sections.append(rotate(s.box(*a['part'][:4]),a['angle'],origin=(0,0),use_radians=True))
    return s.union_all(sections)
def refit(homes,cloud):
    count=0
    for h in homes:
        if h['record'] not in plans:continue
        count+=1
        fid,t,d,rects=plans[h['record']]
        assert abs(h['yaw']-t)<.0001 or abs(h['yaw']-t-d)<.0001
        heading=round(t+d,5)
        x,z=h['x'],h['z']
        a,b=np.searchsorted(cloud[:,0],[x-27,x+27])
        pts=cloud[a:b]
        q=pts[abs(pts[:,1]-z)<27].copy()
        q[:,:2]=turn(q[:,:2]-[x,z],heading)
        q[:,2]-=95+h['base']
        # Spatially interleaved test strips. Hold out entire half-metre
        # bands before estimating either sloping plane.
        train=(np.floor(q[:,0]*2).astype(int)%5)!=0
        h['parts']=[p+fit(p,q,train,4.2) for p in rects]
        if fid==3676:
            angle=.799
            center=turn([-9.9,4.59],angle)
            rect=(np.r_[center,center]+[-4.69,-4.54,4.69,4.54]).round(3).tolist()
            garage=q.copy()
            garage[:,:2]=turn(q[:,:2],angle)
            h['annex']=dict(angle=angle,part=rect+fit(rect,garage,train,4.65))
        h['townStructure']=fid
        h['outline']=turn(h['outline'],heading-h['yaw']).round(3).tolist()
        h['yaw']=heading
        m=shape(h)
        p=s.Polygon(h['outline']).buffer(0)
        h['newFit']=round(m.intersection(p).area/m.union(p).area,4)
        print(fid,h['parts'],h.get('annex',''))
    assert count==4

if __name__=='__main__':
    file=Path('src/neighborhood-roofs.json')
    pack=json.loads(file.read_bytes())
    raw=np.load(Path('.cache/roof-scan')/pack['project']/'orchard.npy',mmap_mode='r')
    data=raw[(raw[:,3]==1)&(raw[:,4]==1)&(raw[:,0]>185)&(raw[:,0]<527),:3].astype('f8')
    refit(pack['homes'],data[np.argsort(data[:,0])])
    file.write_text(json.dumps(pack,indent=1)+'\n')
