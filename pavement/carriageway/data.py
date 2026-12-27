from pathlib import Path
import struct, zlib, json, numpy as np, collections, os, re
g=Path(os.environ["GAME"])/"Assets"
m=g/"StreamingAssets/Amherst"
w=Path(os.environ["SOURCE"])/"src"
def read(p):return json.loads(p.read_bytes())
roads=read(m/'routes.bin')['roads']
rules=read(g/'Resources/RoadRules.json')
survey=read(w/'road-survey.json')
bridges=read(m/'overpasses.bin')
widths=read(w/'street-widths.json')['streets']
def tiles(root=m):
 with open(root/'world.bin','rb') as f:
  for key,(pos,n,size) in read(root/'index.bin').items():
   f.seek(pos); b=f.read(n)
   yield key,b,size
def decode(b,size):
 raw=zlib.decompress(b)
 assert len(raw)==size
 off=4+struct.unpack_from('<I',raw)[0]+288**2*4
 return raw[:off],np.frombuffer(raw[off:],'<f4').reshape(2,-1,3,3)
def loadcollege():
 with open(g/'Resources/College.bytes','rb') as f:
  for i in range(4):
   n=struct.unpack('<i',f.read(4))[0]
   yield np.frombuffer(f.read(n),'<f4').reshape(2,-1,3,3)
