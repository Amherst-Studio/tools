"""Check native Hawthorn walk CSV and captures. Supply the test output folder."""
from pathlib import Path
import math, csv, sys, hashlib
import struct,zlib
if not __debug__:raise SystemExit('Assertions required')
d=Path(sys.argv[1])
with (d/'hawthorn-walk.csv').open() as f:
 rows=list(csv.DictReader(f))
assert len(rows)==334
assert 'AMHERST Hawthorn walk passed' in (d/'game.log').read_text()
images=set()
for route,count,start,door,top in (
 ('front',110,(717.547396,-1115.242891),(722.830214,-1117.663066),-19.57),
 ('rear',56,(731.408105,-1131.362481),(733.763349,-1129.436177),-19.63)):
 trips=[r for r in rows if r['route']==route]
 assert len(trips)==2*count+1
 path=[];flags=[];support=[];peak=0
 for i,q in enumerate(trips):
  k=min(i,2*count-i)
  f=lambda col:float(q[col])
  assert int(q['tick'])==i and int(q['station'])==k
  assert all(math.isfinite(f(c)) for c in q if c not in ('route','key','shot'))
  p=f('east'),f('south')
  camera=f('eyeEast'),f('eyeSouth')
  if i==0:
   assert q['key']=='-' and math.dist(start,p)<.003
  else:
   assert q['key'].startswith('W' if i<=count else 'S')
   assert abs(math.dist(path[-1],p)-1.63/30)<.00035
   assert abs(f('stepY'))<.084
  path.append(p)
  if i==count:
   assert math.dist(door,p)<.015 and abs(f('feet')-top)<.002
  if i>count:assert math.dist(p,path[k])<.01
  if route=='rear':
   steps=[14,18,22,26,31,35,39,43,47,55]
   if k in steps:assert abs(f('feet')+21.304-.186*steps.index(k))<.002
   if k<=10:assert f('lift')<.002
  else:
   if k<=12: assert abs(f('lift')-.026)<.0015
   elif 15<=k<=102:assert abs(f('lift')-.036)<.0015
   elif k>=106:assert abs(f('feet')-top)<.002
   else:assert f('lift')>.024
  assert abs(f('feet')-f('lift')-f('grade'))<.00001
  assert abs(math.dist(camera,p)-f('arm'))<.00002
  assert 1.5<f('arm')<=3.122 and .005<f('shoe')<.50 and .3<f('head')<.995
  contact=min(f('heelToeL'),f('heelToeR'))
  support.append(contact)
  if contact<-.025 or contact>.1:flags.append((i,contact))
  peak=max(peak,abs(f('stepY')))
  if q['shot']:
   assert q['shot']==f'{route}-{i:03d}'
   png=(d/('hawthorn-'+q['shot']+'.png')).read_bytes()
   assert png[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>II',png,16)==(1920,1080)
   offset=8
   while offset<len(png):
    length=struct.unpack_from('>I',png,offset)[0]
    end=offset+length+8
    assert struct.unpack_from('>I',png,end)[0]==zlib.crc32(png[offset+4:end])
    offset=end+4
   assert offset==len(png) and png[-8:-4]==b'IEND'
   images.add(hashlib.sha256(png).digest())
 print(route,'samples',len(path),'meters',round(sum(math.dist(a,b)for a,b in zip(path,path[1:])),4),
  'peak Y step',peak,'head',max(float(r['head']) for r in trips),'boot',min(float(r['shoe'])for r in trips),
  'support',min(support),max(support),'sole flags',flags)
assert len(images)==17
print('334 samples, 17 distinct captures. Inspect contact flags and visible frames independently.')
