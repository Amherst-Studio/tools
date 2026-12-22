from pathlib import Path
import json,zlib
from collections import Counter
a=Path(__file__).resolve().parent
b=Path('.source-versions/pavement-release-01/Unity/Assets/StreamingAssets/Amherst')
d=Path('Unity/Assets/StreamingAssets/Amherst')
def unpack(raw):
 data=zlib.decompress(raw)
 offset=int.from_bytes(data[:4],'little')+4
 return json.loads(data[4:offset]),data[offset:]
def sub(x,y):
 counts=Counter(map(str,y));diff=[]
 for row in x:
    if counts[str(row)]>0:counts[str(row)]-=1
    else:diff.append(row)
 return sorted(diff)
left,right=[json.loads((p/'index.bin').read_text()) for p in (b,d)]
assert list(left)==list(right)
fit=json.loads((a/'garage-signature.json').read_text())
changes={};total=0
with (b/'world.bin').open('rb')as old,(d/'world.bin').open('rb')as new:
 for key in left:
  if not isinstance(left[key],list)or not isinstance(left[key][0],int):continue
  def chunk(f,row):
   f.seek(row[0]);return f.read(row[1])
  x=chunk(old,left[key]);y=chunk(new,right[key]);total+=1
  if x==y:continue
  m,g=unpack(x);n,h=unpack(y)
  assert g==h,key+' changed geometry, attributes or ground'
  assert m[:1]+m[2:]==n[:1]+n[2:],key+' non-physics metadata changed'
  removed=sub(m[1],n[1]);added=sub(n[1],m[1])
  assert removed==sorted(k['from'] for k in fit['boxes']),removed
  assert added==sorted(k['to']for k in fit['boxes']),added
  changes[key]=dict(removed=removed,added=added)
report=dict(compared=total,changes=changes)
assert total==32700 and list(changes)==['4,-8']
print(json.dumps(report,indent=2))
