"""Independent zlib and directory replay from the project root. No writes."""
from pathlib import Path
from hashlib import sha256
import zlib,struct,json
base=Path('.source-versions/bend-release-01/Unity/Assets/StreamingAssets/Amherst')
import sys
stage=Path(sys.argv[1])
read=lambda f:json.loads(f.read_bytes())
old,now=[read(d/'index.bin') for d in (base,stage)]
manifest=read(stage/'manifest.json')
assert list(old)==list(now) and len(old)==32700
src,dst=sha256(),sha256()
pos=0
with (base/'world.bin').open('rb') as source:
 for key,(at,n,m) in old.items():
  assert source.tell()==at
  data=source.read(n)
  assert len(data)==n
  src.update(data)
  if key=='5,-8':
   before=zlib.decompress(data)
   data=(stage/'5,-8.zlib').read_bytes()
   after=zlib.decompress(data)
   assert zlib.decompress(data[2:-4],wbits=-15)==after
   assert struct.unpack('>I',data[-4:])[0]==zlib.adler32(after)
   n,m=len(data),len(after)
   d0,d1=[4+struct.unpack_from('<I',b)[0]for b in (before,after)]
   assert (d0,d1)==(533,1544)
   assert before[d0:]==after[d1:] and len(after)-d1-288*288*4==495*72
   h0,h1=before[4:d0],after[4:d1]
   split=h0.index(b'[726.4702099666171,-1124.3529491304328')
   assert h0[:split]==h1[:split]
   assert h0[h0.index(b'],[],[464,717]]'):]==h1[h1.index(b'],[],[464,717]]'):]
   a,b=json.loads(h0),json.loads(h1)
   assert (len(a[1]),len(b[1]))==(6,8)
   assert a[0]==b[0] and a[1][:4]==b[1][:4] and a[2:]==b[2:]
   assert len(b[1][4][-1])==44 and b[1][5][3]==b[1][6][3]==.104
   assert b[1][7][:4]==[720.7370277,-1113.82506439,.17,.17]
  assert now[key]==[pos,n,m]
  dst.update(data);pos+=n
 assert not source.read(1)
assert pos==manifest['worldBytes']
assert src.hexdigest()==manifest['sha256']['before']['world']
assert dst.hexdigest()==manifest['sha256']['after']['world']
assert sha256((stage/'index.bin').read_bytes()).hexdigest()==manifest['sha256']['after']['index']
print('Verified all 32,700 offsets and both complete world digests, unchanged metadata outside solids, RGBA and 495 faces')
