"""Print the only geodata consumed by return.mjs to stdout from project root."""
import sys,json
from pathlib import Path
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read
ids=[5306,5171,5134,5121]
box=sh.box(490,1534,572,1616)
def get(layer,keys):
 out={}
 for i,k,g in read(layer,(490,1616,572,1534)):
  if i not in keys:continue
  p=g.intersection(box)
  assert p.geom_type=='Polygon' and not p.interiors
  out[i]=sh.get_coordinates(p)[:-1].round(6).tolist()
 assert sorted(out)==sorted(keys)
 return out
roads=json.loads(Path('.source-versions/whitney-release-01/Unity/Assets/StreamingAssets/Amherst/routes.bin').read_text())['roads']
def trace(rid,a,b):
 p=roads[rid][2]
 return list(zip(p[::2],p[1::2]))[a:b]
print(json.dumps(dict(source='TOA09 ROAD 5 and SWALK. EPSG 2249, scripts/amherst_2009.py. No imagery pixels.',road=get('ROAD',[5])[5],walks=get('SWALK',ids),south=trace(963,-4,None),north=trace(473,0,4),main=trace(2851,roads[2851][2].index(535.8)//2-1,roads[2851][2].index(535.8)//2+2)),separators=(',',':')))
