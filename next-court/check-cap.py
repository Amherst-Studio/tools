"""Check the 3418 underlay against frozen East Court. Optional --live verifies a packed game."""
import sys,json,zlib,hashlib,subprocess
from pathlib import Path
import numpy as np
import shapely as sh
folder=Path(__file__).resolve().parent
src=Path('scripts/next-court')
def field(root):
    f=root/'Unity/Assets/StreamingAssets/Amherst'
    offset,size,raw=json.loads((f/'index.bin').read_bytes())['1,-3']
    with (f/'world.bin').open('rb')as fp:
        fp.seek(offset);page=zlib.decompress(fp.read(size))
    h=4+int.from_bytes(page[:4],'little')
    assert len(page)==raw
    return page[h:h+288*288*4]
before=field(Path('.source-versions/east-court-release-01'))
js="""import {exitCap} from './cap.mjs'
import {readFileSync} from 'node:fs'
const p=readFileSync(0);exitCap('1,-3',p);process.stdout.write(p)"""
after=subprocess.check_output(['node','--input-type=module','-e',js],input=before,cwd=folder)
assert hashlib.sha256(before).hexdigest()=='bb4a98123fbeb3880c6467998a35a073f4fee03b0166187f6fe94269b66d23b2'
assert hashlib.sha256(after).hexdigest()=='fd44806b0e5c2d0c132b0a697a8b62f12d445dafcb27fb82776f4b62ef0bff34'
if '--live' in sys.argv:assert field(Path('.'))==after
old,new=[np.frombuffer(v,np.uint8).reshape(288,288,4)for v in (before,after)]
j,i=np.nonzero((old!=new).any(axis=2))
assert len(i)==56 and (new[j,i]==[89,86,101,2]).all() and (old[:,:,3]==new[:,:,3]).all()
# Preserve the neighboring grass generator's border test at p+(2,-2).
idx=old[j,i,1]>old[j,i,0]
assert (old[j[idx]+4,i[idx]-4,3]==2).all()
spec=json.loads((src/'lot-exit.json').read_bytes())
line=sh.LineString(spec['nodes'])
road=line.buffer(spec['halfWidth']+.002,quad_segs=32)
cover=sh.union_all([sh.Polygon(spec['exterior']),road],grid_size=.00001).buffer(.00005)
x=144.25+i*.5;z=-431.75+j*.5
r=.5+144*.00093/2
assert sh.covers(cover,sh.box(x-r,z-r,x+r,z+r)).all()
margin=sh.distance(cover.boundary,sh.points(x,z)).min()
# GroundMix samples linear RGB then tests b > .82*r and b > .82*g.
# Sweep the signed-width semicircle just inside the parking edge, plus
# worst-case and center UV displacement independently in each dimension.
theta=np.linspace(np.arctan2(-3.5,-17.9),np.arctan2(-3.5,-17.9)+np.pi,700)
unit=np.stack([np.cos(theta),np.sin(theta)],axis=-1)
for inset in (.005,.085,.175,-.07):
    pts=unit*(2.85-inset)+[161.7,-406.1]
    taps=np.vstack([pts+[dx,dz]for dx in(-.067,0,.067)for dz in(-.067,0,.067)])
    uv=(taps-[144.25,-431.75])*2
    a,b=np.floor(uv).astype(int).T
    u,v=(uv-np.floor(uv)).T
    def fails(rgb):
        c=np.zeros((len(taps),3))
        for s in (0,1):
            for t in (0,1):
                pix=((rgb[b+t,a+s,:3]/255+.055)/1.055)**2.4
                c+=pix*((u if s else 1-u)*(v if t else 1-v))[:,None]
        return int(np.count_nonzero(c[:,2]<=.82*np.maximum(c[:,0],c[:,1])))
    print('Inset',inset,'m. Non-asphalt RGB decisions',fails(old),'to',fails(new),'of',len(taps))
    assert fails(new)==0
print('56 RGB changes. All NOAA class 2. Min edge clearance %.4f m, max sample reach %.4f m.'%(margin,r*2**.5))
