"""Read the two new PCI2 mesh payloads without accepting a rebaked field or lot."""
from packed import *
from grade import Heights
CELLS={(-1,-4),(0,-4)}
# Estimated seam stations from the registered 2025 profile. Coordinates
# are x at d=-0.7 m across the road and dx/dd. Texture shapes are art.
CROSS=[(-34.13,-.15),(-25.31,-.17),(-20.19,-.07),(4.44,-.20),(16,-.05),
 (21.25,.03),(28.31,-.10),(34.19,-.05),(64.56,-.10),(73.19,-.17),
 (84.56,-.13),(92.81,-.15),(99.44,-.05),(115.63,-.03),(122.31,-.03)]
ALONG=[(41.05,1.25),(59.2,-.49)]
def readPCI(root):
 raw=(root/'surface.bin').read_bytes()
 assert raw[:4]==b'PCI2'
 p=4;pages={}
 while p<len(raw):
  x,z,n,mesh,lot=struct.unpack_from('<hhIII',raw,p);p+=16
  assert (x,z)not in pages and mesh%24==0 and lot in (0,290**2*4)
  pages[x,z]=(mesh,lot,raw[p:p+n]);p+=n
 assert p==len(raw)
 return pages
def decode(data):
 mesh,lot,block=data
 pixels=zlib.decompress(block,-15)
 assert len(pixels)==146**2*4+lot+mesh
 return pixels[:-mesh or None],pixels[len(pixels)-mesh:]
def auditShapes(pack,meshes):
 assert meshes.keys()==CELLS
 height=Heights(pack.root)
 allPts=[];report={}
 for key,data in meshes.items():
  m=np.frombuffer(data,dtype='<u2').reshape(-1,3,4).astype(float)
  assert len(m)>0 and m[:,:,:2].max()<=144*450
  t=m[:,:,:2]/450+144*np.array(key)
  a,b,c=np.transpose(t,(1,0,2));u,v=(b-a).T;s,r=(c-a).T
  assert np.all(u*r-v*s>0),'reversed faces'
  for vals,unit in [(m[:,:,0],1350),(m[:,:,1],1350),(m[:,:,0]+m[:,:,1],1350),
                    (m[:,:,2],65535/4),(m[:,:,3],65535/4)]:
   assert np.all(np.ceil((vals.min(1)+1.01)/unit)*unit>=vals.max(1)-1.01),'cross-cell split'
  # Test the quantized mesh against the actual 3m split in Unity.
  center=t.mean(1)
  delta=np.abs(height.height(*center.T)-height.height(t[:,:,0],t[:,:,1]).mean(1))
  assert delta.max()<.0003,'terrain split drift'
  report[','.join(map(str,key))]=dict(triangles=len(t),heightErrorMM=round(float(delta.max()*1000),4))
  allPts.append(t)
 t=np.concatenate(allPts)
 surf=sh.union_all(sh.polygons(t))
 shapes=sorted(sh.get_parts(surf.buffer(.003,quad_segs=1)),key=lambda q:q.centroid.x)
 assert len(shapes)==len(CROSS)+len(ALONG),'repair component count'
 expected=sorted([(x,-.7,s)for x,s in CROSS]+[(x,d,None)for x,d in ALONG])
 k=18.1/161.6
 offsets=[];turn=[]
 for q,(x,d,slope) in zip(shapes,expected):
  center=Point(x,-528.4+(x+46.5)*k+d)
  offsets.append(center.distance(q.centroid))
  edges=np.diff(np.array(q.minimum_rotated_rectangle.exterior.xy),axis=1).T
  edge=edges[np.linalg.norm(edges,axis=1).argmax()]
  aim=np.array([1,k]if slope is None else[slope,1+k*slope])
  angle=np.arccos(np.clip(abs(np.dot(edge,aim))/(np.linalg.norm(edge)*np.linalg.norm(aim)),0,1))
  turn.append(math.degrees(angle))
 assert max(offsets)<.05 and max(turn)<1,'profile station or direction changed'
 ref=readjson(Path('src/entrance-574.json'))
 road=Polygon([*ref['northEdge'],*reversed(ref['southTravelEdge'])])
 assert road.covers(surf),'repair extends beyond travel'
 paint=sh.union_all(sh.polygons(pack.triangles[np.isin(pack.marks,[0,1])]))
 assert paint.disjoint(surf)and Polygon(ref['parkingStrip']).disjoint(surf),'overlapping paint or parking'
 assert all(pack.raster(x,z)for x,z in t.reshape(-1,2)),'repair vertex outside packed asphalt'
 return dict(pages=report,transverse=len(CROSS),longitudinal=len(ALONG),area_m2=round(surf.area,4),
  maxOffsetFromEstimate_m=round(max(offsets),5),maxAngleDegrees=round(max(turn),4),clearanceFromPaint_m=round(surf.distance(paint),4))
def auditRepairs(old,new):
 a,b=readPCI(old.world),readPCI(new.world)
 assert a.keys()==b.keys()
 assert {k for k in a if a[k]!=b[k]}==CELLS,'unexpected surface change'
 meshes={}
 for k in CELLS:
  before,x=decode(a[k]);after,y=decode(b[k])
  assert not x and before==after and y,'condition, yard or existing mesh changed'
  meshes[k]=y
 return dict(originalPages=len(a),byteDelta=sum(len(b[k][2])-len(a[k][2])for k in CELLS),**auditShapes(new,meshes))
