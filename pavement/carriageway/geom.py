"""Small GEOS C binding. Uses an installed GEOS shared library, no package install."""
import os,ctypes as c,glob,struct,numpy as np,ctypes.util
from pathlib import Path
lib=os.environ.get('GEOS_DLL')
if not lib:
 import sys
 paths=[name for folder in sys.path for pattern in ['shapely.libs/geos_c*.dll','shapely.libs/libgeos_c*.so*','shapely/.dylibs/libgeos_c*.dylib'] for name in glob.glob(str(Path(folder)/pattern))]
 if paths:lib=os.path.abspath(paths[0])
 else:lib=ctypes.util.find_library('geos_c')
if not lib:raise RuntimeError('Set GEOS_DLL to GEOS >=3.12 geos_c')
if os.name=='nt':dllpath=os.add_dll_directory(os.path.dirname(lib))
G=c.CDLL(lib)
P,I,D=c.c_void_p,c.c_int,c.c_double
def fun(n,r=P,*types):
 f=getattr(G,'GEOS'+n);f.argtypes=types;f.restype=r;return f
G.initGEOS(None,None)
load=fun('GeomFromWKB_buf',P,c.c_char_p,c.c_size_t)
destroy=fun('Geom_destroy',None,P)
clone=fun('Geom_clone',P,P)
collection=fun('Geom_createCollection',P,I,P,I)
union=fun('UnaryUnion',P,P)
inter=fun('Intersection',P,P,P)
diff=fun('Difference',P,P,P)
boundary=fun('Boundary',P,P)
triangulate=fun('ConstrainedDelaunayTriangulation',P,P)
rect=fun('MinimumRotatedRectangle',P,P)
hull=fun('ConvexHull',P,P)
cent=fun('GetCentroid',P,P)
area_=fun('Area',I,P,P)
dist=fun('Distance',I,P,P,P)
buffer=fun('Buffer',P,P,D,I)
empty=fun('isEmpty',c.c_byte,P)
valid=fun('isValid',c.c_byte,P)
typeid=fun('GeomTypeId',I,P)
count=fun('GetNumGeometries',I,P)
child=fun('GetGeometryN',P,P,I)
ext=fun('GetExteriorRing',P,P)
holes=fun('GetNumInteriorRings',I,P)
hole=fun('GetInteriorRingN',P,P,I)
seq=fun('Geom_getCoordSeq',P,P)
size=fun('CoordSeq_getSize',I,P,P)
copy=fun('CoordSeq_copyToBuffer',I,P,P,I,I)
class Shape:
 def __init__(self,p):
  if not p:raise ValueError('GEOS operation failed')
  self.p=p
 def __del__(self,free=destroy):
  if hasattr(self,'p'):free(self.p)
 def __bool__(self):return not empty(self.p)
 def __and__(self,b):return Shape(inter(self.p,b.p))
 def __sub__(self,b):return Shape(diff(self.p,b.p))
 def buffer(self,r,n=8):return Shape(buffer(self.p,r,n))
 def distance(self,b):
  d=D();assert dist(self.p,b.p,c.byref(d));return d.value
 @property
 def area(self):
  a=D();assert area_(self.p,c.byref(a));return a.value
 @property
 def center(self):return coords(Shape(cent(self.p)))[0]
 @property
 def bounds(self):
  a=np.concatenate([r[0] for r in self.rings()]);return (*a.min(0),*a.max(0))
 def rings(self):yield from rings(self.p)
 def parts(self):
  for r in self.rings():yield poly(*r)
 def tris(self):
  if self.area>0:
   for r in Shape(triangulate(self.p)).rings():yield r[0][:-1]
def coords(s):
 q=seq(s.p);n=I();assert size(q,c.byref(n))
 a=np.empty((n.value,2));assert copy(q,a.ctypes.data,0,0);return a
def rings(p):
 if empty(p):return
 k=typeid(p)
 if k==3:yield [coords(Shape(clone(q))) for q in [ext(p)]+[hole(p,i) for i in range(holes(p))]]
 elif k>=4:
  for i in range(count(p)):yield from rings(child(p,i))
def poly(*rs):
 b=struct.pack('<BII',1,3,len(rs))
 for r in rs:
  a=np.asarray(r,'<f8').reshape(-1,2);close=not np.array_equal(a[0],a[-1])
  b+=struct.pack('<I',len(a)+close)+a.tobytes()+(a[0].tobytes() if close else b'')
 return Shape(load(b,len(b)))
def merge(gs):
 gs=list(gs)
 if not gs:return poly()
 if len(gs)==1:return gs[0]
 s=Shape(collection(7,(P*len(gs))(*(clone(g.p) for g in gs)),len(gs)))
 return Shape(union(s.p))
def box(x,y,u,v):return poly([(x,y),(x,v),(u,v),(u,y)])
