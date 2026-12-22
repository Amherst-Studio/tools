"""Reproduce positions, dimensions and a numeric comparison for the 12 sites.
Requires local Town of Amherst basemap and lot-scan.py --village.
Keep historic geometry, present-day anchor and design judgment separate.
"""
from pathlib import Path
import json,math
import numpy as np
from amherst_2009 import read
from roof_fit import ground
from shapely.affinity import affine_transform
from shapely.geometry import Point
source=json.loads(Path('src/village-sites.json').read_text())
catalog={i:g for i,kind,g in read('STRUCTURES',(-1440,1150,740,-3410)) if kind=='BLDG'}
points=np.load('.cache/entries/district.npy')
# West, back, east and front in local coordinates. Ridge direction,
# ridge offset, peak above the local survey datum, roof slope.
# The market's transverse roof continues over the full rear wing.
# Each row is an authored reduction of the town plan and 3DEP sections.
plans=[
 [[1.34,-5.12,8.38,13.18,1,4.86,5.70,.66],[-7.69,-15.22,8.38,-5.12,0,-10.17,7.28,.66]],
 [[-6.74,-.43,6.8,10.67,0,6.23,7.87,.18],[-3.69,-5.42,6.8,-.43,0,-.65,6.69,.18]],
 [[-13.08,-3.79,-3.37,4.15,0,.04,6.74,.34],[-3.37,-3.79,6.48,4.15,0,.04,7.44,.37]],
 [[-4.04,-7.96,4.05,9.03,1,0,11.72,.96],[-6.03,-1.99,-4.04,1.76,0,-.28,9.34,.96],[4.05,-2.94,5.47,2.79,0,-.07,10.25,.96]],
 [[-2.55,-2.09,7.39,5.94,0,1.94,7.56,.35],[-13.75,-5.81,-2.55,2.04,0,-1.93,6.55,.37]],
 [[-7.74,-8.66,6.28,11.21,1,-.37,10.03,.48],[6.28,.58,7.56,6.23,0,3.41,8.85,.66]],
 [[-3.04,-3.88,7.15,4.12,0,2.89,5.09,.19],[-13.62,-2.18,-3.04,3.2,0,.51,4.48,.12]],
 [[-6.73,-4.5,4.64,7.96,0,.43,11.24,.78],[-2.23,-6.71,4.64,-4.5,1,2.44,9.26,.78]],
 [[-11.21,-6.15,10.54,4.8,0,-.68,7.19,.36]],
 [[-11.41,-4.91,7.53,5.11,0,.1,5.16,.24]],
 [[-8.45,-5.8,-2.18,7.8,1,-5.27,7.02,.60],[-2.18,-4.9,.9,2.55,0,-1.45,4.13,.32],[.9,-4.9,8.19,5.14,0,-.23,7.94,.42]],
 [[-14.12,-6.4,14.12,6.4,0,0,9.24,.48]]]
# Access sections estimated from the town pavement, orthophoto and the
# remaining building setbacks. Preserve every junction and centerline.
profiles=[
 (3906,905884279,[5.15,3.82,3.53,3.22,3.2],'Cushman shared west drive and narrow track side'),
 (2123,293592548,[4.4,3.35,3.29,4.0,4.3,4.25,3.46,3.30,4.3],'North Pleasant loop'),
 (3438,831735416,[2.96,2.68,2.64,2.72,2.80,2.84,3.03,3.32],'East Pleasant courtyard'),
 (2880,741938018,[3.64,3.42,3.4,3.65,4.25,4.61],'North Pleasant shared entrance'),
 (4018,913604921,[5.7,5.7,5.7,5.7,5.35,3.76,4.38,5.7],'Tennis courts turn'),
 (2891,742478216,[3.82,3.33,3.12,3.32,3.79,4.05],'North Pleasant angled approach'),
 (4631,983121441,[4.12,3.69,3.6,3.5,3.51,3.75,4.1],'Montague outbuilding'),
 (977,9058851,[3.85,3.67],'Eames gravel access'),
 (3319,770245089,[3.30]*24,'North loop')]
directions=[3.08,1.4,.15,-1.59,.155,-1.61,.135,-1.96,-2.19,-.27,.18,4.349]
homes=[]
for i,(site,parts,o) in enumerate(zip(source['sites'],plans,directions)):
    x,z=site['x'],site['z']
    g=catalog.get(site['structure'])
    if g:
        poly=min(g.geoms,key=lambda p:p.distance(Point(x,z)))
        dx,dz=np.diff(np.array(poly.exterior.coords).T)
        a=np.angle(np.sum(np.hypot(dx,dz)*np.exp(4j*np.arctan2(dz,dx))))/4
        a+=round((o-a)*2/math.pi)*math.pi/2
        assert poly.distance(Point(x,z))<5
    else:a=o
    c,d=math.cos(a),math.sin(a)
    base=ground(x,z)
    px,pz,ph=points.T.astype('f8')
    u,v=(px-x)*c+(pz-z)*d,(pz-z)*c-(px-x)*d
    err=[]
    for l,t,r,b,axis,m,h,s in parts:
        mask=(u>l+.27)&(u<r-.27)&(v>t+.27)&(v<b-.27)&(ph-base>1.5)&(ph-base<14)
        vals=(ph-base-h+np.abs((u if axis else v)-m)*s)[mask]
        err.append([len(vals),round(float(np.median(np.abs(vals))),3) if len(vals)>10 else None])
    print(i,site['name'],err)
    homes.append(dict(**site,yaw=round(a,6),base=round(base-95,3),near=[round(x-d*22,3),round(z+c*22,3)],
        record='TOA09-'+str(site['structure']) if g else 'OSM-'+str(site['osm']),styleId=2000+i,
        imagery='TOA 2009 and MassGIS 2025' if g else 'OSM and MassGIS 2025',
        outline=np.array(affine_transform(poly,[c,d,-d,c,-x*c-z*d,x*d-z*c]).exterior.coords).round(3).tolist() if g else None,
        parts=parts,fit=err,village=i))
Path('src/village-plan.json').write_text(json.dumps(dict(homes=homes,profiles=profiles),indent=1,ensure_ascii=False)+'\n')
