import json,numpy as np,math,shapely as sh,sys
from pathlib import Path
sys.path.insert(0,'scripts')
from amherst_2009 import read
X,Z,Y,A=705.4,-1016.6,-15.57,2.967129565121529
turn=lambda a:np.array([[math.cos(a),-math.sin(a)],[math.sin(a),math.cos(a)]])
local=lambda p:(p-[X,Z])@turn(A)
world=lambda p:p@turn(A).T+[X,Z]
town={i:g for i,t,g in read('STRUCTURES',(689,-1000,722,-1028))}
d=sh.transform(town[6009],local)
house=sh.transform(town[4571],local)
project='USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
las=np.load(Path('.cache/roof-scan')/project/'orchard.npy',mmap_mode='r')
pp=las[(abs(las[:,0]-711)<10)&(abs(las[:,1]+1010)<10)].astype(float)
pp[:,:2]=local(pp[:,:2]);pp[:,2]-=95+Y
u,v,y,cl,last=pp.T
dk=sh.contains_xy(d.buffer(-.2),u,v)&(cl==1)&(last==1)
pts=sh.get_coordinates(d)[:-1]
L,R=np.mean(pts[1:3,0]),np.mean(pts[[0,3],0])
back=np.mean(pts[2:,1])
# Rounded outward to the next tenth of a millimetre. The wall changes its
# alignment by less than 0.04 mm over the door axis.
wall=math.floor(np.min(sh.get_coordinates(house)[:,1])*1e4)/1e4
deckY=round(Y+np.median(y[dk]),2)
aligned=sh.box(L,back,R,wall)
old=json.loads(Path('.source-versions/ridgewalk-release-01/Unity/Assets/Resources/LoopPlants.json').read_text())
a,b,w,h,t,H,_=next(row for row in old['lots']['floors'] if row[-1]==6009)
oldFloor=sh.Polygon(local(np.array([[-w,-h],[-w,h],[w,h],[w,-h]])@turn(t).T+[a,b]))
assert np.max(sh.distance(sh.points(pts),aligned.boundary))<.0003 and aligned.intersection(house).area==0
assert 6.73<oldFloor.intersection(house).area<6.75 and deckY==-15.02
dossier=dict(site='117144_905893',structure=4571,deck=6009,project=project,observedXZ=world(pts).round(7).tolist(),observedUV=pts.round(7).tolist(),
    count=int(dk.sum()),interiorP05_50_95=np.percentile(y[dk],[5,50,95]).round(5).tolist(),oldOverlapM2=round(oldFloor.intersection(house).area,6),
    oldIoU=round(d.intersection(oldFloor).area/d.union(oldFloor).area,6),newIoU=round(d.intersection(aligned).area/d.union(aligned).area,6),
    fit=dict(x=X,z=Z,yaw=A,base=Y,minU=round(L,7),maxU=round(R,7),backV=round(back,7),wallV=wall,deckY=deckY))
print(json.dumps(dossier,indent=2))
