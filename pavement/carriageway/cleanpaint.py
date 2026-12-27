from crossings import *
from pathlib import Path
def continuous(j,p):
 # Only through lanes. A side road terminating at a centerline does
 # not make the centerline a transverse marking. Follow OSM splits.
 for sign in (-1,1):
  u=U[j]*sign;end=B[j] if sign==1 else A[j]
  dist=(end-p)@u
  for _ in range(12):
   if dist>=3.5:break
   js=nearby(end,end)
   candidates=[]
   for k in js:
    if not carriageway(R[k]):continue
    if np.linalg.norm(A[k]-end)<.025:v=U[k];other=B[k]
    elif np.linalg.norm(B[k]-end)<.025:v=-U[k];other=A[k]
    else:continue
    if v@u>.82:candidates.append((v@u,k,other))
   if not candidates:return False
   _,k,end=max(candidates,key=lambda a:a[0])
   dist+=L[k]
 return True
offsets0=np.asarray(rules['index'])
def triangles(ids):
 origin=offsets0[np.searchsorted(offsets0[:,2],ids,side='right')-1,:2]*144
 return stream.view(record)[ids//13]['p']*.0025-4+origin[:,None,:]
def crosscheck(s,raw):
 conflicts=[]
 for (i,j,k),(p,deg) in raw.items():
  c,ab,w,ids=s[i]
  if k!='lane':
   _,cd,width,jds=s[j]
   # Ignore parallel plate seams and joins meeting at a common miter.
   # Require an actual intersection in the triangles, not the fitted
   # rectangle's extrapolation past a skewed stroke end.
   if not (.133<width<.143 and .133<w<.143):continue
   # Adjacent sections meeting at a common end, including a
   # slightly overhanging miter, form a bend and not an X.
   if max(min(np.linalg.norm(a-p) for a in branch) for branch in (ab,cd))<.14:continue
   if set(map(tuple,triangles(ids).reshape(-1,2))) & set(map(tuple,triangles(jds).reshape(-1,2))):continue
   if deg<.05:continue
   def vicinity(items):
    xy=triangles(items)
    return merge(poly(t) for t in xy[((xy.min(1)<=p+.25)&(xy.max(1)>=p-.25)).all(1)])
   if (vicinity(ids)&vicinity(jds)).area<.001:continue
  else:
   if not continuous(j,p):continue
  conflicts.append((k,i,j,p,deg))
 return conflicts
def clean(s):
 r=scan(s)
 events=crosscheck(s,r)
 print(collections.Counter(x[0] for x in events))
 out=set();rows=[]
 for kind,i,j,p,deg in events:
  affected=[i,j] if kind!='lane' else [i]
  omit0=[]
  for ident in affected:
   c,ab,w,ids=s[ident]
   a,b=ab;v=(b-a)/np.linalg.norm(b-a)
   t=(triangles(ids)-p)@v
   # Cut a local gap sized to the crossing, with no isolated end stubs.
   gap=min(6,1.35/max(.1,math.sin(math.radians(deg))))
   lo=t.min() if t.min()>-gap-2 else -gap
   hi=t.max() if t.max()<gap+2 else gap
   select=(t.min(1)<hi)&(t.max(1)>lo)
   # Terrain clipping may leave an isolated triangular tip. Test
   # the surviving length after whole records have been removed.
   for side in [t.max(1)<=lo,t.min(1)>=hi]:
    if side.any() and np.ptp(t[side])<2:select|=side
   chosen=ids[select]
   assert len(chosen)
   omit0.extend(map(int,chosen));out.update(omit0)
  rows.append([kind,*np.round(p,4),round(deg,3),i,j if kind!='lane' else R[j],len(omit0),' '.join(map(str,sorted(omit0)))])
 with open('paint-crossings.csv','w',newline='')as f:
  writer=csv.writer(f);writer.writerow('type x y angle_deg stroke other_stroke_or_road records byte_offsets'.split());writer.writerows(rows)
 new=sorted(prior|out)
 assert not out.intersection(prior|edges)
 assert all(x%13==0 and stream[x]<2 for x in new)
 path=Path('fixed/paintfix.bin')
 path.write_bytes(struct.pack('<IqI',0x31584650,len(stream),len(new))+np.asarray(new,'<i4').tobytes())
 reread=offsets(path)
 assert reread-prior==out and prior<=reread
 for kind,i,j,p,deg in events:
  for ident in ([i,j] if kind!='lane' else [i]):
   _,ab,_,ids=s[ident]
   kept=[x for x in ids if x not in reread]
   if kept:
    distance=(triangles(np.array(kept))-p)@((ab[1]-ab[0])/np.linalg.norm(ab[1]-ab[0]))
    assert ((distance.min(1)>.9)|(distance.max(1)<-.9)).all()
 locations=group([poly([p,p+[.00001,0],p+[0,.00001]]) for _,_,_,p,_ in events],5)
 with open('paint-places.csv','w',newline='') as f:
  writer=csv.writer(f)
  writer.writerow(['place','x','y','yellow_pairs','lane_hits','boundary_hits','crossing_rows'])
  for number,idx in enumerate(locations,1):
   p=np.mean([events[i][3] for i in idx],0)
   count0=sum(events[i][0]=='yellow' for i in idx)
   lane=sum(events[i][0]=='lane' for i in idx)
   writer.writerow([number,*np.round(p,3),count0,lane,len(idx)-count0-lane,' '.join(str(i+2) for i in idx)])
 print(len(locations),'places,',len(events),'crossings,',len(out),'new offsets,',len(new),'total. All witnesses clear.')
