"""Register candidate service return against the archived 2009 survey and signed LindenPond packet.
All changes are in-memory design-space calculations; no runtime or production assets are generated.
"""
import runpy
from pathlib import Path
D=runpy.run_path(str(Path(__file__).with_name('compare.py')))
globals().update({k:v for k,v in D.items()if not k.startswith('_')})
region=sh.box(-3.45,3.60,-1.90,6.62)
endpt=cl.interpolate(cl.length)
test=sh.ops.substring(cl,0,cl.length-.32)
def check(t,q,f):
 # Clip footprint only at approach. The route witnesses cover the entire line,
 # so expand the AABB by >.5 m to retain every potential footprint obstructing it.
 w=mask(0,2738)&(q[:,:,0].min(1)<-.98)&(q[:,:,0].max(1)>-4.10)&(q[:,:,1].max(1)>3.12)&(q[:,:,1].min(1)<10.20)
 faces=sh.convex_hull(sh.multipoints(q[w]))
 visibleBody=sh.union_all(faces)
 closed=sh.union_all([f,visibleBody])
 envelope=closed.buffer(.24,quad_segs=96)
 return dict(footprintOnWalkM2=f.intersection(walk).area,
  blocked3999M=f.intersection(cl).length,blocked3999EnvelopeM=envelope.intersection(cl).length,
  distanceToSideSash=hull(q,2506,2530).distance(cl),
  distanceToLeader=min(hull(q,i,i+20).distance(cl) for i in [716,1888,2654]),
  clearanceToBodyAxis=test.distance(closed),
  blockedBodyUntil320mm=test.intersection(envelope).length,
  aperturePointGap=closed.distance(endpt),
  footprintOn2436=f.intersection(data('SWALK',2436)).area)
def narrowed():
 t,q,f=plan(True,True)
 # Recess the whole existing sash by 25 mm. No change to casing, opening
 # size, grille, reveals, number of panes, or material identities.
 t[2506:2530,:,0]+=.025
 return t,t@toTown,f
out={k:check(*variant) for k,variant in [('signed',plan()),('registerReturn',plan(True)),('shiftLeaders',plan(True,True)),('recessSash',narrowed())]}
t,q,f=narrowed()
selected=np.where((abs(old-t)>.000001).any(axis=(1,2)))[0]
spans=[[int(k[0]),int(k[-1]+1)]for k in np.split(selected,np.where(np.diff(selected)!=1)[0]+1)]
M=lambda i,j:hull(q,i,j)
details={
 'garageMeasuredVsSignedBearingDegrees':(parcel['sill']['garageBearing']-parcel['previousBearing'])*180/np.pi,
 'newSideWallUAtExistingRearFront':[u(3.62),u(6.18)],'surveyReturnOldUV':[start.tolist(),end.tolist()],
 'oldServiceAngleYaw':parcel['previousBearing'],'mappedYaw':bearing,
 'oldCornerU':-2.76,'vertexChanges':int((old!=t).any(axis=2).sum()),
 'triangleRanges':spans,'unchangedHouseTriangles':len(old)-len(selected),
 'garageLampToRelocatedLeader':M(1346,1360).distance(M(1888,1908)),
 'frontLeftSashToRelocatedLeader':M(2182,2236).distance(M(2654,2674)),
 'frontLeftTrimToRelocatedLeader':M(1968,1980).distance(M(2654,2674)),
 'leaderFootClearOf2437':[M(i,i+20).distance(walk)for i in (716,1888,2654)],
 'heightOfSideSashAboveDatum':[float(alt[2518:2520].min()),float(alt[2518:2520].max())],
 'surveyReturnLength':float(np.linalg.norm(end-start)),
 'residualForwardExtensionAtCorner':6.18-end[1],
 'verticalEaveGapIfSimplyShortened':float((6.18-end[1])*.42),
 'garageOpeningCurrentCenterToMeasuredM':parcel['sill']['delta'],
 'unchangedRoofAndGarageFixings':bool(all(np.array_equal(t[i:j],old[i:j]) for i,j in [(0,716),(736,1888),(1908,1952),(1980,2460),(2530,2654),(2674,2738)])),
 'proposedMainLeaderFootInsidePorchM2':M(716,736).convex_hull.intersection(f).area,
 'signedMainLeaderFootInsidePorchM2':hull(ps,716,736).convex_hull.intersection(solid).area,
 'proposedGarageLeaderInsideSurveyDriveM2':M(1888,1908).convex_hull.intersection(drive).area,
 'proposedFootprintOverlapWithDriveM2':f.intersection(drive).area
}
def measureCorners():
 pts=np.array(town.exterior.coords)
 a0=sh.LineString([pts[4],pts[5]])
 b0=sh.LineString([pts[3],pts[4]])
 # Analysis only. Preserve the existing east seam to v≈6.04 instead of pushing
 # it to the survey's east wall beyond the signed roof overhang.
 na=sh.LineString([corners[3],corners[4]])
 ex=na.intersection(sh.LineString([(10.74,5),(10.74,7)]))
 p=np.array([[u(3.62),3.62],[10.74,3.62],[ex.x,ex.y],end])
 shortened=sh.union_all([sh.Polygon(p@toTown),boxes[0][1],boxes[1][1]])
 return dict(oldFrontEndEastV=6.18,newFrontEndEastV=ex.y,newFrontEndWestV=end[1],
  footprintOverlap2437=shortened.intersection(walk).area,footprintOverlap2436=shortened.intersection(data('SWALK',2436)).area,
  driveOverlapM2=shortened.intersection(drive).area,
  surveyWallOverlapDriveM2=town.intersection(drive).area,
  surveyOverlap2437=town.intersection(walk).area,
  surveyOverlap2436=town.intersection(data('SWALK',2436)).area,
  residualWalkCoverageConflictM2=walk.intersection(f).area,
  clippedWalkMissingM2=walk.difference(visible).area,
  signedOverhangBeyondRecess=max(-2.30377-q[2628:2630,:,0].min(),0))

def wind(w):
 p=np.stack([w[:,:,0],alt[:2738],w[:,:,1]],axis=2)
 return np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
N1=wind(t)[selected]
N0=wind(old)[selected]
assert np.min(np.sum(N0*N1,axis=1))>0 and np.min(np.linalg.norm(N1,axis=1))>1.e-6
assert details['unchangedRoofAndGarageFixings'] and details['unchangedHouseTriangles']==2582
assert min(details['leaderFootClearOf2437'])>.13
assert out['recessSash']['clearanceToBodyAxis']>.262 and out['recessSash']['blockedBodyUntil320mm']==0
assert out['registerReturn']['distanceToSideSash']<.24 and out['registerReturn']['footprintOnWalkM2']>.052
assert out['signed']['blocked3999M']>.949 and measureCorners()['footprintOverlap2437']<.0002
assert details['frontLeftSashToRelocatedLeader']>.18 and details['garageLampToRelocatedLeader']>.33
def auditLaser():
 raw=parcel['supplement']['sideApproach']
 xs=[sh.Point(q[:2]) for q in raw]
 return {'samples':len(xs),'underExistingWallOnWalk':[s for s,x in zip(raw,xs)if solid.contains(x) and walk.contains(x)],'underRegisteredReturnOnWalk':[s for s,x in zip(raw,xs)if f.contains(x) and walk.contains(x)],'outsideWalkTouchingMappedHouse':[s for s,x in zip(raw,xs)if not walk.contains(x) and town.contains(x)]}
stats=dict(profiles=out,details=details,frontFootprintOnly=measureCorners(),las=auditLaser())
if __name__=='__main__':print(json.dumps(stats,indent=2))
