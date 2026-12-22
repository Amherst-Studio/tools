"""Read only completed Amherst native assets. East and south in metres."""
from pathlib import Path
from collections import Counter
import json, struct, hashlib, zlib, math
import numpy as np
import shapely as sh
from shapely.geometry import Point, LineString, Polygon
from shapely.ops import unary_union
SURVEY=(-53.7,-538.3);R=math.hypot(1,.15)
def local(x,z):return (x+53.7+.15*(z+538.3))/R,(z+538.3-.15*(x+53.7))/R
def world(u,t):return -53.7+(u-.15*t)/R,-538.3+(.15*u+t)/R
KEYS=[(-1,-5),(-1,-4),(0,-4)]
def readjson(path):return json.loads(path.read_bytes())
def sha(b):return hashlib.sha256(b).hexdigest()
def readchunk(path,offset,length):
 with path.open('rb')as f:f.seek(offset);body=f.read(length)
 assert len(body)==length
 return body
def material(data):
 rgb=data[:,:,:3]
 return (rgb[:,:,0]>=79)&(rgb[:,:,0]<=89)&(rgb[:,:,1]==86)&(rgb[:,:,2]==101)
def unpack(data):
 data=zlib.decompress(data);n=int.from_bytes(data[:4],'little')
 meta=json.loads(data[4:4+n]);p=4+n
 rgba=np.frombuffer(data,dtype='u1',count=288*288*4,offset=p).reshape(288,288,4)
 return meta,rgba,data[p+288*288*4:]
def buses(data):
 version,length=struct.unpack_from('<ii',data)
 assert version==1
 ptr=8; stops=[]
 for i in range(length):
  begin=ptr
  x,z,roof=struct.unpack_from('<ffi',data,ptr);ptr+=32 if roof else 12
  for size in [1,20,20]:
   n=struct.unpack_from('<i',data,ptr)[0]
   ptr+=4+size*n
  stops.append({'id':i,'x':x,'z':z,'roof':roof,'sha':sha(data[begin:ptr])})
 assert ptr==len(data)
 return stops
def triples(data,key):
 assert len(data)%13==0
 raw=np.frombuffer(data,dtype='u1').reshape(-1,13)
 if not len(raw):return [],np.empty((0,3,2))
 assert raw[:,0].max()<4
 grid=raw[:,1:].copy().view('<u2').reshape(-1,3,2)
 tri=grid.astype(float)/400-4+np.asarray(key)*144
 assert np.all(grid<=148*400) and np.all(grid>=4*400)
 return raw[:,0],tri
class Pack:
 def __init__(self,root):
  self.root=root; self.world=w=root/'StreamingAssets/Amherst'; self.res=r=root/'Resources'
  self.index=readjson(w/'index.bin');self.routes=readjson(w/'routes.bin')['roads']
  self.rules=rr=readjson(r/'RoadRules.json')
  self.paint={(i,j):(a,b)for i,j,a,b in rr['index']}
  self.transit=buses((r/'Transit.bytes').read_bytes())
  self.pixels={}; self.meta={};self.marks=[];self.triangles=[]
  for cell in KEYS:
   self.meta[cell],self.pixels[cell],_=self.cell(cell)
   k,v=triples(self.rawpaint(cell),cell)
   self.marks.extend(k);self.triangles.extend(v)
  self.marks=np.asarray(self.marks);self.triangles=np.asarray(self.triangles)
  self.street=np.stack(local(self.triangles[:,:,0],self.triangles[:,:,1]),axis=-1)
  self.bays={}; offset=4
  with (w/'aprons.bin').open('rb')as f:
   f.seek(4)
   while a:=f.read(8):
    x,z,n=struct.unpack('<hhI',a)
    if (x,z)in KEYS:
     self.bays[(x,z)]=np.frombuffer(zlib.decompress(f.read(n),-15),dtype='u1').reshape(290,290,4)
    else:f.seek(n,1)
 def rawpaint(self,cell):return readchunk(self.world/'paint.bin',*self.paint[cell]) if cell in self.paint else b''
 def cell(self,cell):
  pos,n,size=self.index[','.join(map(str,cell))]
  return unpack(readchunk(self.world/'world.bin',pos,n))
 def raster(self,x,z):
  a=math.floor(x*2);b=math.floor(z*2)
  key=(a//288,b//288);i,j=a%288,b%288
  pixel=self.pixels[key][j,i]
  ash=78<=pixel[0]<=90 and 85<=pixel[1]<=87 and 100<=pixel[2]<=102
  if key in self.bays:ash=ash or self.bays[key][j+1,i+1,0]>=80
  return int(ash)
 def rows(self,z):
  xs=np.arange(-87.75,-25,.5);d=[self.raster(x,z)for x in xs]
  bounds=np.flatnonzero(np.diff([0,*d,0])).reshape(-1,2)
  return [list(x*.5-88)for x in bounds]
 def localRoad(self,t):
  u=np.arange(-14,16,.025);run=np.array([self.raster(*world(x,t))for x in u])
  bounds=np.flatnonzero(np.diff([0,*run,0])).reshape(-1,2)
  return next((list(np.round((pt-.5)*.025-14,4))for pt in bounds if pt[0]<=560<=pt[1]),None)
 def union(self,kind,extent=(-16,-90,18,90)):
  a,b,c,d=extent
  q=self.street[(self.marks==kind)&(self.street[:,:,0].min(1)<c)&(self.street[:,:,0].max(1)>a)&(self.street[:,:,1].min(1)<d)&(self.street[:,:,1].max(1)>b)]
  return sh.union_all(sh.polygons(q))
def slices(geometry,start,end,join=.005):
 line=LineString([start,end])
 spans=[]
 for shape in sh.get_parts(line.intersection(geometry)):
  if shape.length<=1e-6:continue
  a,b=sorted([line.project(Point(shape.coords[0])),line.project(Point(shape.coords[-1]))])
  spans.append([a,b])
 merged=[]
 for a,b in sorted(spans):
  if merged and a<=merged[-1][1]+join:merged[-1][1]=max(merged[-1][1],b)
  else:merged.append([a,b])
 return [[round(a,4),round(b,4)]for a,b in merged]
