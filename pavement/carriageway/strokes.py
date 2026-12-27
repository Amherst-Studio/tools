"""Reassemble paint.bin strokes across the 3 m terrain cuts in roads.mjs:49-83.
Each packet uses a 2.5 mm integer grid. Join fan diagonals
and exact reversed edges along x, y and x+y cuts. Don't join at a bend."""
from markings import *
def pieces():
 for kind,p,ids in packets():
  z=np.rint(p*400).astype('i4')
  # Triangle fan diagonals meet inside a terrain cell, in record order.
  fan=np.all(z[1:,0]==z[:-1,0],1)&np.all(z[1:,1]==z[:-1,2],1)&(np.diff(ids)==13)&(kind[1:]==kind[:-1])
  root=np.maximum.accumulate(np.where(np.r_[False,fan],0,np.arange(len(z))))
  match={}
  def find(i):
   while root[i]!=i:root[i]=root[root[i]];i=root[i]
   return i
  for a,b in ((0,1),(1,2),(2,0)):
   u,v=z[:,a],z[:,b]
   ends=lambda t:np.column_stack([t,t.sum(1)])
   m0,n0=ends(u),ends(v)
   cut=((m0%1200==0)&(m0==n0))|((abs(m0-n0)<=1)&(abs((m0+600)%1200-600)<=1)&(np.arange(3)==2))
   for i in np.flatnonzero(cut.any(1)&(u!=v).any(1)):
    k=kind[i],*u[i],*v[i]
    j=match.pop((kind[i],*v[i],*u[i]),None)
    if j is not None:root[find(i)]=find(j)
    else:match[k]=i
  for _ in range(20):
   if np.array_equal(root,root[root]):break
   root=root[root]
  order=np.argsort(root,kind='stable')
  cuts=np.r_[0,np.flatnonzero(np.diff(root[order]))+1,len(root)]
  for a,b in zip(cuts,cuts[1:]):
   ix=order[a:b];xy=p[ix].reshape(-1,2)
   if np.ptp(xy,0).max()<.25:continue
   # Use the longest convex hull edge on the outside
   # outer edge to avoid confusing the diagonal with the stroke.

   # Use convex hull for the two parallel sides.
   outline=poly(xy);cloud=Shape(hull(outline.p))
   if typeid(cloud.p)!=3:continue
   ring=next(cloud.rings())[0]
   e=np.diff(ring,axis=0);v=e[np.square(e).sum(1).argmax()];v=v/np.linalg.norm(v)
   normal=v[::-1]*[-1,1]
   t=ring@v;s=ring@normal
   q=np.outer([t.min(),t.max()],v)+normal*(s.max()+s.min())*.5
   yield int(kind[ix[0]]),q,np.ptp(s),ids[ix]
