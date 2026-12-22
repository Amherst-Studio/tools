"""Small, read-only geometric study. A design-space stress test, not a replacement mesh."""
from pathlib import Path
import runpy
DIR=Path(__file__).resolve().parent
D=runpy.run_path(str(DIR/'inspect-geometry.py'))
globals().update({k:v for k,v in D.items() if not k.startswith('_')})
prev=turn(parcel['previousBearing'])
toTown=prev.T@rot
corners=np.array(town.exterior.coords)@toTown.T
end,start=corners[4:6]
def u(v):return start[0]+(end[0]-start[0])*(v-start[1])/(end[1]-start[1])
def plan(sideshift=False,spouts=False):
 # Retain angles, front and rear joints. Only the west return moves.
 t=old.copy()
 p=np.array([[-2.76,3.62],[10.74,3.62],[10.74,6.18],[-2.76,6.18]])
 if sideshift:
  p[[0,3],0]=u(p[[0,3],1])
  for i,j in [(1952,1968),(2460,2464)]:
   w=t[i:j];q=w[:,:,0]<0;w[q,0]+=u(w[q,1])+2.76
  for i,j,offset in [(1968,1980,6.18),(2464,2506,None),(2506,2530,4.90)]:
   w=t[i:j]; w[:,:,0]+=u(w[:,:,1] if offset is None else offset)+2.76
 if spouts:
  # Trial shifts along existing horizontal gutters. Never shorten, re-skin, 
  # remove or scale the pipe, mounting points or vertical section.
  for a,b,du in [(716,736,.49),(1888,1908,-.72),(2654,2674,2.16)]:
   t[a:b,:,0]+=du
 proposed=sh.Polygon(p@toTown)
 f=sh.union_all([boxes[0][1],boxes[1][1],proposed])
 return t,t@toTown,f
def mask(a,b):return ((alt[a:b].max(1)>.62)&(alt[a:b].min(1)<2.65))
def hull(pts,a,b):return sh.union_all(sh.convex_hull(sh.multipoints(pts[a:b][mask(a,b)])))
import shapely.ops
