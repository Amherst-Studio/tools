"""Inspect TOA09 and current Cherry Lane 116928_906223, local metric axes and roof returns."""
from pathlib import Path
import sys,math,json
import shapely as sh
import numpy as np
sys.path.insert(0,'scripts')
from amherst_2009 import read
def load(p):return json.loads(Path(p).read_text())
source=Path(sys.argv[1]) if len(sys.argv)>1 else Path('src')
src=load(source/'neighborhood-roofs.json')
h=src['homes'][63];l=load(source/'valley-lots.json')['63']
assert h['record']=='116928_906223' and l['id']==989 and l['walk']['source']==2047
origin=np.array([h['x'],h['z']]);bound=(450,-1320,510,-1370)
def turn(a):return np.array([[math.cos(a),-math.sin(a)],[math.sin(a),math.cos(a)]])
def one(k,typ,fid):
 g,=[g for i,t,g in read(k,bound) if i==fid and t==typ];return g
house=one('STRUCTURES','BLDG',4623)
pts=sh.get_coordinates(house)
a=math.atan2(*(pts[18]-pts[17])[::-1])+math.pi
local=lambda g:sh.transform(g,lambda p:(p-origin)@turn(a))
world=lambda g:sh.transform(g,lambda p:p@turn(a).T+origin)
uv=lambda g:sh.get_coordinates(local(g)).round(3)
walk=one('SWALK','PWALK',2047)
cl=sh.line_merge(one('SWALK_CL','PWALK',2893))
cloud=np.load(Path('.cache/roof-scan')/src['project']/'orchard.npy',mmap_mode='r')
pp=cloud[(abs(cloud[:,0]-h['x'])<25)&(abs(cloud[:,1]-h['z'])<25)].astype('float64')
pp[:,2]-=(95+h['base']);loc=pp.copy();loc[:,:2]=(pp[:,:2]-origin)@turn(a); u,v,y,cls,last=loc.T
import subprocess
ortho=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('luma.mjs'))]))
aerial=np.array(ortho['samples']);au,av=((aerial[:,:2]-origin)@turn(a)).T;al=aerial[:,2]

# Fixed sample windows picked on each run of clear roof. Narrow front-wing
# dormers and the two lower projections are not part of either primary pitch.
windows={
 'garageRear':[-10.1,-7.25,-1.15,-1.85,1],
 'garageStreet':[-10.18,-.95,-1.2,4.76,1],
 'mainNorth':[.2,-7.15,5.6,7.57,0],
 'mainSouth':[6.45,-7.15,9.4,7.57,0],
 'dormerOne':[-8.85,.85,-6.56,3.66,1],
 'dormerTwo':[-4.34,.85,-2.02,3.66,1],
 'lowBay':[7.45,8.51,10.64,10.65,1],
 'rearBay':[.86,-10.31,3.03,-8.34,1]}
def held(a):return (np.floor(2*a).astype('int64')%5)==0
def fit(k):
 l,t,r,b,j=windows[k]; x=[u,v][j]
 ok=(cls==1)&(last==1)&(y>2.65)&(y<12)&(u>=l)&(u<=r)&(v>=t)&(v<=b)
 # Garage has two elevated dormers measuring a different pitch.
 if k=='garageStreet':ok&=(v<.28)|(v>4.08)|((u>-5.65)&(u<-4.9))|(u<-9.6)|(u>-1.47)
 test=ok&held(x);train=ok&~test
 X=np.column_stack([x,np.ones(len(u))])
 def solve(at):return np.linalg.lstsq(X[at],y[at],rcond=None)[0]
 beta=solve(train)
 for tol in [.74,.4,.2,.14]:beta=solve(train&(abs(X@beta-y)<tol))
 cost=abs(X@beta-y)
 return {'boundsUV':windows[k][:4],'slopeAxis':'uv'[j],'slope':beta[0],'intercept':beta[1],
   'trainPoints':int(train.sum()),'inliers14cm':int((train&(cost<.14)).sum()),'heldPoints':int(test.sum()),'heldMedian':np.median(cost[test]) if test.sum() else None,'heldP90':np.percentile(cost[test],90) if test.sum() else None}
fits={k:fit(k) for k in windows}

def ridge(k1,k2):
 a,b=fits[k1],fits[k2]
 c=(b['intercept']-a['intercept'])/(a['slope']-b['slope'])
 return dict(axis=a['slopeAxis'],station=c,peak=a['slope']*c+a['intercept'])
def coords(g):return sh.get_coordinates(g).tolist()
def info(g):return dict(uv=coords(local(g)),xz=coords(g),area=g.area,length=g.length)
def point(p):return dict(uv=coords(local(p))[0],xz=coords(p)[0])
def low(lo,hi):
 arr=y[(u>1)&(u<4.5)&(v>=lo)&(v<hi)&(y>0)&(y<1.4)]
 return dict(v=[lo,hi],n=len(arr),median=np.median(arr),min=arr.min(),max=arr.max())
def light(l,t,r,b):
 vals=al[(au>=l)&(au<r)&(av>=t)&(av<b)]
 return dict(uv=[l,t,r,b],n=len(vals),luma=np.median(vals))
def rx(z):
 if isinstance(z,dict):return {k:rx(v) for k,v in z.items()}
 if isinstance(z,(list,tuple)):return [rx(v) for v in z]
 if isinstance(z,(float,np.floating)):return round(float(z),7)
 return z

def measure():
 from shapely.ops import substring
 drive=one('DRIVEWAY','DRIVE-PAV',989)
 deck=one('STRUCTURES','DECK',6032)
 wall=one('WALL','RETWALL',1014)
 assert h['yaw']==1.39188 and len(pts)==27
 old=sh.transform(sh.union_all([sh.box(*p[:4])for p in h['parts']]),lambda p:(p@turn(h['yaw']).T+origin))
 oldD=sh.Polygon(l['ring']);oldW=sh.Polygon(l['walk']['ring'])
 oldF=sh.Point(l['walk']['step']);oldA=sh.Point(l['anchor'])
 end=sh.Point(cl.coords[0])
 clash=walk.intersection(old);inside=sh.contains_xy(clash,*pp[:,:2].T)
 high=inside&(y>=1)
 fringe=sh.distance(house,sh.points(pp[high,:2]))
 wallLine=sh.LineString(pts[18:15:-1])
 overlap=sh.get_parts(drive.difference(oldD));wedge=max(overlap,key=lambda g:g.area)
 proposedD=oldD.union(wedge)
 # Project the old side-3 door *center* onto the actual wall. This is a
 # placement hypothesis, not a surveyed garage opening.
 bay=l['bay']
 garage=sh.LineString(pts[24:])
 v0=([-bay['v'],bay['u']]@turn(h['yaw']).T@turn(a))[1]
 c=garage.interpolate(garage.project(world(sh.Point(-10.416,v0))))
 u0,v0=coords(local(c))[0]
 sill=world(sh.LineString([[u0-.23,v0+d*bay['width']*.5] for d in [-1,1]]))
 # Landmark centerline stays usable to 30cm from the eave, excluding
 # the last 30cm where the path becomes driveway. This tests *plan* only.
 clear=substring(cl,.30,cl.length-.3)
 head=substring(cl,1,cl.length-.3)
 contact=cl.interpolate(.36)
 gates=dict(minFaceClearM=clear.distance(house),minWalkEdgeM=clear.distance(walk.boundary),turnFaceMinM=head.distance(house),turnWalkEdgeMinM=head.distance(walk.boundary),testBodyRadiusM=.24)
 slices=[low(t,b) for t,b in [(8.82,9.85),(8.53,8.81),(8.19,8.52),(7.38,7.84)]]
 lights=[light(l,t,r,b) for l,t,r,b in [(0,7.6,3.7,8.3),(0,8.8,3.7,9.24),(0,9.9,2.7,10.46),(7.6,8.8,10.3,9.24)]]
 assert .84<house.intersection(old).area/house.union(old).area<.86
 assert 14.57<clash.area<14.58 and 5.21<cl.intersection(old).length<5.23 and inside.sum()==64 and high.sum()==12 and fringe.max()<.20
 assert wallLine.distance(end)<.0001 and walk.intersection(house).area<.00014 and cl.disjoint(house)
 assert 7.19<wedge.area<7.20 and proposedD.intersection(house).area<.001 and sill.distance(oldD)>.15 and sill.difference(proposedD).length<.001
 assert clear.distance(house)>.28 and clear.distance(walk.boundary)>.28
 assert lights[1]['luma']+40<min(s['luma']for i,s in enumerate(lights)if i!=1)
 assert .35<slices[0]['median']<.44 and .74<slices[-1]['median']<.86
 return rx(dict(status='Survey proposal only. No edits to geometry, assets, saves or control masks.',
 frame=dict(site=63,record=h['record'],originXZ=origin.tolist(),yawRad=a,sourceYawRad=h['yaw'],deltaDegrees=math.degrees(a-h['yaw']),base=h['base'],tile='3,-10',
 axes='[x,z] = origin + [u*cos(yaw)-v*sin(yaw), u*sin(yaw)+v*cos(yaw)]. +v faces Cherry. y equals 2015 LAS altitude minus 95 minus base.'),
 source=dict(building='TOA09_STRUCTURES 4623 BLDG',townSha256='dbdfffcfd5fcc1ce58caefc97fc2507ff32768a7c45d53a5861395543f1a68ff',state=h['imagery'],lidar=src['project'],ortho2025SHA256=ortho['files']),
 baseline=dict(footprintIoU=house.intersection(old).area/house.union(old).area,sourceWalkOverlapM2=oldW.intersection(walk).area,sourceWalkUnderBuildingM2=clash.area,clippedCenterlineM=cl.intersection(old).length,insideM=end.distance(old.boundary),oldStep=point(oldF),stepToSurveyEndM=end.distance(oldF),oldAnchor=point(oldA),lidarDispute=dict(count=int(inside.sum()),ground=int((inside&(cls==2)).sum()),below1m=int((inside&(y<1)).sum()),above1m=int(high.sum()),maxRaisedDistanceToTownOutlineM=fringe.max())),
 plan=dict(surveyEnvelope4623=info(house),facade=info(wallLine),walk2047=info(walk),center2893=info(cl),endpoint=point(end),candidateLowStepToe=point(contact),endpointToFacadeM=end.distance(wallLine),walkUnderSurveyM2=house.intersection(walk).area,centerUnderSurveyM=cl.intersection(house).length,routeClearance=gates,
 garage=dict(drive=989,side=3,wall=info(garage),restoreOnly=info(wedge),estimatedSillCenter=point(c),widthAssumed=bay['width'],check23cmOut=info(sill),currentSillClearDifferenceM=sill.difference(oldD).length,proposedSillUncoveredM=sill.difference(proposedD).length,afterDriveWalkOverlapM2=proposedD.intersection(walk).area),
 retain=dict(rearDeck6032=info(deck),rearStairs=[info(one('STRUCTURES','STAIR',i))for i in (7761,7764)],wall1014=info(wall),wallDistanceWalkM=wall.distance(walk))),
 elevations=dict(lowReturnsAtU1To4p5=slices,fitWindows=fits,ridges=dict(garage=ridge('garageRear','garageStreet'),main=ridge('mainNorth','mainSouth'))),
 aerialFrontLuma=lights,
 confidence=['High confidence in historic envelope, driveway contact and PWALK end, not in the precise door depth. Preserve the angled lower bay at positive u.','Elevated steps and a porch under the eave are inferred. Do not interpret a roof outline as a surveyed ground-floor wall.','Main gables have strong evidence, but dormer limits and lower returns need separate fits. 2025 imagery supports a recess qualitatively only.']))
if __name__=='__main__':print(json.dumps(measure(),indent=2,allow_nan=False))
