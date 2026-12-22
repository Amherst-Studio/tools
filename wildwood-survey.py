"""Fit Wildwood's folded roof to USGS last returns. Rebuild after roof-points.py.
XY in the map's rotated school frame. Z uses the native game's 95 m datum.
The individual courtyard and penthouse extents are interpreted, not legal lines.
"""
from pathlib import Path
import numpy as np
import json
from shapely import box, Polygon, constrained_delaunay_triangles, orient_polygons, contains_xy
origin=[155.9,253.65,-.675]
x,z,a=origin
c,s=np.cos(a),np.sin(a)
def local(xy):
    return (np.array(xy).reshape(-1,2)-[x,z])@np.array([[c,-s],[s,c]])
pack=json.loads(Path('src/map.json').read_bytes())
shell=local(next(b[7] for b in pack['buildings'] if b[:2]==[156.4,299.5]))
# Main vestibule opens toward the crosswalk.
shell=np.insert(shell,23,[[-45.4,-.19],[-45.4,1.58],[-39.8,1.58],[-39.8,-.19]],axis=0)
outer=Polygon(shell)
for left,top,right,bottom in [(-69.2,28.3,-61.6,43.7),(-59.3,16.9,-54.1,21.9)]+[
        (u-3,v-2.06,u+3,v+2.06) for u in [-30.4,-10.15,10.0] for v in [19.65,52.7]]:
    outer=outer.difference(box(left,top,right,bottom))
gym=outer.intersection(box(6.15,24.26,34,46.55))
hall=box(-56.8,46.94,-43.45,56.39)
low=outer.difference(gym).difference(hall)
assert abs(low.area+gym.area+hall.area-outer.area)<.001
src=Path('.cache/roof-scan/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/landmarks.npy')
rows=np.load(src,mmap_mode='r')
obs=rows[(abs(rows[:,0]-156)<125)&(abs(rows[:,1]-300)<128)&(rows[:,3]==1)&(rows[:,4]==1)]
u,v=local(obs[:,:2]).T
h=obs[:,2]-95
def wing(name,shape,ridges):
    # Piecewise linear sections meet exactly. Iteratively reject vents and trees.
    keep=contains_xy(shape.buffer(-.45),u,v)&(h>6)&(h<14)
    xs=np.array(ridges)
    A=np.array([np.interp(u,xs,row) for row in np.eye(len(xs))]).T
    for eps in [.45,.24,.16,.16]:
        levels=np.linalg.lstsq(A[keep],h[keep],rcond=None)[0]
        keep&=abs(A@levels-h)<eps
    assert keep.sum()>200
    def xyz(pt):return [round(float(pt[0]),4),round(float(np.interp(pt[0],xs,levels)),3),round(float(pt[1]),4)]
    triangles=[]
    for l,r in zip(xs,xs[1:]):
        part=shape.intersection(box(l,-10,r,80))
        for tri in orient_polygons(constrained_delaunay_triangles(part),exterior_cw=True).geoms:
            triangles.append([xyz(p) for p in list(tri.exterior.coords)[:3]])
    sides=[]
    for ring in [shape.exterior,*shape.interiors]:
        for p,q in zip(ring.coords, list(ring.coords)[1:]):
            split=[0]+sorted((t-p[0])/(q[0]-p[0]) for t in xs if min(p[0],q[0])<t<max(p[0],q[0]))
            sides.extend(xyz(np.array(p)*(1-t)+np.array(q)*t) for t in split)
        sides.append(None)
    print(name,keep.sum(),levels.round(3))
    return dict(samples=int(keep.sum()),profile=list(zip(ridges,levels.round(3).tolist())),triangles=triangles,sides=sides)
data=dict(origin=origin,fits={},outline=shell.round(4).tolist(),
          classrooms=wing('classrooms',low,[-89.2,-79.6,-67.8,-56.2,-44,-32.15,-20.5,-10,0,10,20.95]),
          gym=wing('gym',gym,[6,14,33]),hall=wing('hall',hall,[-57,-43]))
Path('src/wildwood.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
