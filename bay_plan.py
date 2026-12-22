"""TOA09 house 4592, drive 1091, walk 2456 and deck 6021.
The 2011 MassGIS polygon is displaced relative to both town survey and
laser edges. Keep the exact site key, retain the old source separately,
and fit in a new common wall frame. 2015 lidar shows a shallow rear plane
over the garage that a symmetric gable would cut off by about a metre.
"""
import numpy as np
import shapely as s
from roof_fit import fit
from amherst_2009 import read

def refit_bay(homes,cloud):
    h,=[h for h in homes if h['record']=='117128_906011']
    assert [h['x'],h['z']]==[687.9,-1133.8]
    wall,=[p for i,t,p in read('STRUCTURES',(676,-1120,705,-1147)) if i==4592]
    x,z=h['x'],h['z']
    xy=s.get_coordinates(wall)[:-1]-[x,z]
    dx,dz=np.diff(s.get_coordinates(wall).T)
    yaw=round(float(np.angle(np.sum(np.hypot(dx,dz)*np.exp(4j*np.arctan2(dz,dx))))/4),5)
    c,d=np.cos(yaw),np.sin(yaw)
    rotate=np.array([[c,-d],[d,c]])
    local=xy@rotate
    plan=s.Polygon(local)
    # The 37 cm centre projection lines up with the recorded private walk.
    assert np.allclose(local, [[-7.89,-4.22],[12.84,-4.22],[12.84,5.28],[8.69,5.28],
        [8.69,5.66],[4.65,5.66],[4.65,5.3],[.47,5.3],[.47,4.63],[-7.89,4.63]],atol=.01)
    main,garage,bay=[.47,-4.22,12.84,5.29],[-7.89,-4.22,.47,4.63],[4.65,5.29,8.69,5.66]
    p=cloud[(abs(cloud[:,0]-x)<20)&(abs(cloud[:,1]-z)<20)].astype('f8')
    p[:,:2]=(p[:,:2]-[x,z])@rotate
    p[:,2]-=95+h['base']
    u,v,y=p.T
    train=np.floor(u*2).astype(int)%5!=0
    def wing(a,b):
        keep=train&(u>garage[0]+.15)&(u<garage[2]-.3)&(v>a)&(v<b)&(y>3.)&(y<10.)
        # Reject wall, shrub and underside samples, including the wall
        # shared with the taller main gable. Keep roof pitch in rise/run.
        for _ in range(4):
            k,j=np.polyfit(v[keep],y[keep],1)
            keep&=abs(k*v+j-y)<.55
        assert keep.sum()>60
        return k,j,keep
    back,y0,a=wing(-4,-.3)
    front,y1,b=wing(.4,4.5)
    ridge=(y1-y0)/(back-front)
    peak=y0+back*ridge
    assert 0<ridge<.5 and .16<back<.3 and -.89<front<-.73
    error=np.median(abs(y[a|b]-peak-np.where(v[a|b]<ridge,back,front)*(v[a|b]-ridge)))
    parts=[main+fit(main,p,train,4.9),garage+[0,round(float(ridge),3),round(float(peak),3),
        round(float(-front),3),int((a|b).sum()),round(float(error),3)]]
    # Laser returns above the main slope form a cross gable over that
    # projection. Use its surveyed centre as the ridge and fit both halves.
    _,mid,top,pitch=parts[0][4:8]
    axis=round((bay[0]+bay[2])*.5,2)
    cap=train&(u>bay[0])&(u<bay[2])&(v>4.4)&(v<5.85)&(y>6.56)&(y>top-pitch*(v-mid)+.11)
    k,j=np.polyfit(abs(u[cap]-axis),y[cap],1)
    assert .72<-k<1.05 and 8<j<8.6 and cap.sum()>=10
    error=np.median(abs(j+k*abs(u[cap]-axis)-y[cap]))
    parts.append(bay+[1,axis,round(float(j),3),round(float(-k),3),int(cap.sum()),round(float(error),3)])
    def iou(mesh):
        return round(plan.intersection(mesh).area/plan.union(mesh).area,4)
    if 'priorSurvey' not in h:
        h['priorSurvey']={k:h[k] for k in ('outline','imagery','yaw','oldFit','newFit','parts')}
    prior=h['priorSurvey']
    t=prior['yaw']-yaw
    old=s.union_all([s.Polygon(s.get_coordinates(s.box(*q[:4]))@np.array([[np.cos(t),np.sin(t)],[-np.sin(t),np.cos(t)]])) for q in prior['parts']])
    h.update(yaw=yaw,townStructure=4592,outline=local.round(3).tolist(),
             imagery='TOA09 STRUCTURES 4592 + USGS MA QL1 2015',
             oldFit=iou(old),newFit=iou(s.union_all([s.box(*q[:4]) for q in parts])),
             parts=parts,garageRearPitch=round(float(back),3))
    return p[(~train)&s.contains_xy(plan.buffer(-.36),u,v)&(y>1.5)&(y<14)]
