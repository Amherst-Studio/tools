"""Check North Whitney's terrain, markings and the curved mouth in packed 4,7.

The road texture is sampled with up to 66.96 mm of material jitter. In
the curved return, signed apron 95 is sampled separately without jitter.
Audit either opaque asphalt or a majority asphalt blend at every point,
including the worst worn-edge perturbation of 4.896 apron levels.
Projection and vertical clipping operate in metres, before camera effects.
"""
import argparse, json, runpy, struct, sys, zlib
from pathlib import Path
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError('Keep assertions enabled')
sys.path.insert(0,'scripts/park')
from packed import readjson, material, sha
check=runpy.run_path('scripts/field/strong/check-strong-paint.py')
old=Path('.source-versions/strong-release-01/Unity/Assets')
active=Path('Unity/Assets')
cell=(4,7)
region=sh.box(583,1037,614,1063)
def returns(assets):
 with (assets/'StreamingAssets/Amherst/aprons.bin').open('rb') as f:
  assert f.read(4)==b'YRD1'
  while info:=f.read(8):
   i,j,n=struct.unpack('<hhI',info)
   if (i,j)!=cell:
    f.seek(n,1)
    continue
   tile=np.frombuffer(zlib.decompress(f.read(n),-15),'u1').reshape(290,290,4)
   return tile[1:-1,1:-1,0].astype(float)
 raise AssertionError('No return field')
def support(ink,rgba,r):
 # Overlay every non-asphalt nearest-neighbor square expanded to match
 # the fragment shader jitter. Split intersections at all SDF cell edges.
 # Bilinear minima occur on the boundaries. Along each clipped edge
 # inspect both endpoints and any stationary point of the quadratic.
 j,i=np.nonzero(~material(rgba))
 x,z=576.25+i*.5,1008.25+j*.5
 extent=.25+.00093*.5*144
 samples=sh.box(x-extent,z-extent,x+extent,z+extent)
 lookup=sh.intersects(samples,ink)
 minimum=255.
 location=None
 for a,b,patch in zip(i[lookup],j[lookup],samples[lookup]):
  limit=patch.intersection(ink)
  for y in [b-1,b]:
   for u in [a-1,a]:
    x0,z0=576.25+u*.5,1008.25+y*.5
    shape=sh.intersection(limit,sh.box(x0,z0,x0+.5,z0+.5))
    for part in sh.get_parts(shape):
     for ring in sh.get_rings(part) if part.geom_type=='Polygon' else [part]:
      vertices=sh.get_coordinates(ring)
      if not len(vertices):continue
      def value(p):
       s,t=2*(p-[x0,z0])
       return (1-t)*((1-s)*r[y,u]+s*r[y,u+1])+t*((1-s)*r[y+1,u]+s*r[y+1,u+1])
      for c,d in zip(vertices,np.roll(vertices,1,axis=0)):
       f0,f1,fm=value(c),value(d),value((c+d)*.5)
       q=2*(f0+f1-2*fm)
       if f0<minimum:minimum,location=f0,c
       if q>0:
        t=(f0+q-f1)/(2*q)
        if 0<t<1:
         v=c+t*(d-c)
         if value(v)<minimum:minimum,location=value(v),v
 assert minimum>80+64*(.095+.058)*.5,(minimum,location)
 return dict(mixedCells=int(lookup.sum()),minReturn=round(float(minimum),5))
def validate(rgba,roads):
 data=readjson(Path(__file__).with_name('junction.json'))
 road=sh.Polygon(data['road'])
 paths=sh.union_all([sh.Polygon(p) for p in data['walks']])
 assert road.is_valid and paths.is_valid
 assert sha(rgba.tobytes())=='7e0155516b8dba3416292448207eeb4a106b091d54e4a8623ad1a2349f096e51'
 _,_,_,original=check['region'](old,cell)
 assert np.array_equal(original[:,:,3],rgba[:,:,3])
 j,i=np.nonzero((original!=rgba).any(2))
 x,z=576.25+i*.5,1008.25+j*.5
 pts=sh.points(x,z)
 walk=(original[j,i,0]>146)&(original[j,i,1]>146)&(original[j,i,2]>67)
 assert walk.sum()==950 and sh.distance(pts[walk],paths.union(road)).max()<1.65
 assert sh.distance(pts[~walk],road).max()<1.35
 lawn=(rgba[j,i,:3]==[111,139,67]).all(1)
 assert sh.distance(pts[walk&lawn],paths).max()<1.65
 assert lawn.sum()==1126 and (material(rgba)[j,i]==~lawn).all()
 # A lawn correction never becomes a seedable meadow. The C-CAP class
 # stays intact in alpha. Authored turf bypasses C-CAP pavement infill.
 assert len(i)==1482 and not (lawn&(original[j,i,0]==146)).any()
 k,t=check['marks'](roads,cell)
 poly=sh.polygons(t)
 ink=sh.union_all(poly[(k==0)&sh.intersects(poly,region)])
 parts=sorted(sh.get_parts(ink),key=lambda p:p.centroid.x)
 assert len(parts)==3
 a,b,c=parts
 assert road.contains(b) and b.distance(road.boundary)>.08
 assert a.union(c).difference(road).area<.144
 rr=returns(old)
 coverage=[support(p,rgba,rr)for p in parts]
 assert not coverage[0]['mixedCells'] and not coverage[2]['mixedCells']
 return dict(updatedSamples=len(i),restoredPath=int(walk.sum()),surveyGapMillimeters=round(b.distance(road.boundary)*1000,3),
             stopInkOutside2009=round(a.union(c).difference(road).area,5),westCrossingEast=coverage)
if __name__=='__main__':
 cli=argparse.ArgumentParser(description=__doc__)
 cli.add_argument('--assets',type=Path,default=active)
 cli.add_argument('--roads',type=Path)
 cli.add_argument('--grade',type=Path)
 args=cli.parse_args()
 site=args.assets
 roads=args.roads or site
 result=check['inspect'](args.grade or site,cell,region,site,roads)
 assert result['white']==178 and result['yellow']==0
 for s in ['3x3','6x12','12x6','12x12']:
  hidden,clearance,count=result[s]
  assert not hidden and not count and clearance>=11.9,(s,result[s])
 assert result['slot-28']==(0.,None,0)
 assert np.array_equal(returns(site if (site/'StreamingAssets/Amherst/aprons.bin').exists() else old),returns(old))
 result.update(validate(check['region'](site,cell)[3],roads))
 print(json.dumps(result,indent=2))
