"""Read-only 4571 garden regression. Run GIS Python -IB from project root, optional candidate root."""
from pathlib import Path
import json,math,sys,subprocess
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError("Run without -O")
base=Path('.source-versions/ridgewalk-release-01')
cand=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
res=Path('Unity/Assets/Resources')
def load(p):return json.loads(Path(p).read_bytes())
def packed(p):
 d=(p/res/'Cherry.bytes').read_bytes()
 assert int.from_bytes(d[:4],'little')==9
 return np.frombuffer(d[76:],dtype='<f4').reshape(2,-1,3,3)
def garden(p):return load(p/res/'LoopPlants.json')['plantings']
def union(t):
 polys=sh.polygons(t[:,:,[0,2]].astype(float))
 return sh.union_all(polys[sh.area(polys)>1e-10])
def locate(a,t):
 k=a.tobytes().find(t.tobytes())
 assert k>=0 and k%36==0,'Signed baseline range not recovered'
 return k//36
def same(a,b):
 assert a.shape==b.shape and a.tobytes()==b.tobytes(),'Unrelated geometry or vertex colors changed'
def node(js,value=None):
 return subprocess.check_output(['node','--input-type=module','-e',js],input=json.dumps(value).encode())
def grade(pts):
 js="""import {height} from './scripts/graded-height.mjs';import{readFileSync}from'node:fs';console.log(JSON.stringify(JSON.parse(readFileSync(0)).map(([x,z])=>height(x,z))))"""
 return np.asarray(json.loads(node(js,np.array(pts).tolist())))

a,b=packed(base),packed(cand)
p,P=garden(base),garden(cand)
assert len(p)==len(P)==144 and [i for i,r in enumerate(p) if r!=P[i]]==[3]
assert p[3][0]==P[3][0] and p[3][4:]==P[3][4:]
plan=load('scripts/field/east/record.json')
h=plan['record']
assert h['townStructure']==4571 and h['record']=='117144_905893'
c,s=math.cos(h['yaw']),math.sin(h['yaw'])
def delta(du,dv): return np.array([c*du-s*dv,s*du+c*dv])
def world(u,v): return delta(u,v)+[h['x'],h['z']]
assert np.linalg.norm(np.subtract(P[3][1:4:2],p[3][1:4:2])-delta(0,.46))<1e-7
assert abs(P[3][2]+.075-grade([P[3][1:4:2]])[0])<1e-6
house=sh.Polygon(h['worldRing'])
walk=sh.Polygon(plan['lot']['walk']['ring'])
drive=sh.Polygon(plan['lot']['ring'])
# Verify both the historical public evidence and the 42 mm walk-apron tie in the game.
avoid=sh.union_all([drive,walk,house,sh.Polygon(plan['evidence']['surveyWalk']),sh.Polygon(plan['evidence']['surveyDrive'])])
g=locate(b[0],a[0,4679:6635])
same(b[:,g:g+1956],a[:,4679:6635])
# Replay the first property in isolation, including the initial mailbox
# planting draws that fix the historic colours and heights of the beds.
js="""import {Model} from './src/models.js'
import {loopSites} from './scripts/loop-sites.mjs'
import {eastHedge} from './scripts/field/east/garden.mjs'
import {frontage4571} from './scripts/field/east/house.mjs'
import {postBox,border} from './scripts/door-yard.mjs'
const h=frontage4571(loopSites.get('705.4,-1016.6')),m=new Model()
postBox(new Model(),...h.world(...h.drive.mail),h.yaw,'#535353','#cccccc')
eastHedge(m,h,[],{border})
process.stdout.write(Buffer.from(new Float32Array([...m.pos,...m.col]).buffer))"""
replay=np.frombuffer(node(js),dtype='<f4').reshape(2,11664,3,3)
same(replay,b[:,g:g+11664])
moves=[]
for i,j,m,n,du,dv in ((6635,6917,1956,2922,0,.17),(6917,7745,2922,8394,0,.59),(7745,8027,8394,9360,-.57,1.55)):
 after=b[0,g+m:g+n]
 def fixed(m0,n0,count):
  same(b[1,g+m0:g+m0+count],a[1,n0:n0+count])
  assert np.max(abs(b[0,g+m0:g+m0+count][:,:,[0,2]]-a[0,n0:n0+count][:,:,[0,2]]-delta(du,dv)))<.00014
 fixed(n-54,j-54,54)
 if i==6917:
  for k in range(9):fixed(m+602*k,i+86*k,8)
  lookup=[(m+602*k+8+24*w,i+86*k+8+4*w,1,1)for k in range(9)for w in range(9)]
 else:lookup=[(m+24*k,i+6*k,2,0)for k in range(38)]
 for new,old,side,idx in lookup:
  ref=a[0,[old,old+side],[0,idx]][:,[0,2]]+delta(du,dv)
  leaf=b[0,g+new:g+new+24].reshape(-1,3)[:,[0,2]]
  assert np.max(np.linalg.norm(leaf[:,None]-ref,axis=2).min(0))<.00017
  # Every leaf still takes its hue from the two original sides.
  src=a[1,[old,old+side+1],0]
  dst=b[1,g+new:g+new+24].reshape(-1,3)
  normalized=lambda colors:colors/colors.sum(1,keepdims=True)
  assert np.max(np.linalg.norm(normalized(dst)[:,None]-normalized(src),axis=2).min(1))<1e-6
 assert np.min(np.linalg.norm(np.cross(after[:,1]-after[:,0],after[:,2]-after[:,0]),axis=1))>1e-6
 G=union(after)
 assert G.distance(avoid)>.08
 moves.append([i,j,round(G.distance(avoid),4)])
gr=locate(b[0],a[0,12187:12239])
same(b[1,gr:gr+536],a[1,12187:12723])
D=b[0,gr:gr+536]-a[0,12187:12723]
groups=np.where((D!=0).reshape(134,-1).any(1))[0]*4+12187
assert groups.tolist()==[12243,12263,12271,12303,*range(12391,12515,4),12547,12559]
assert np.ptp(D.reshape(134,12,3),axis=1).max()<=.00014
grass=union(b[0,gr:gr+536])
for i,j in [(236501,237017),(249021,249453),(261173,262389)]:
 shifted=b.shape[1]-a.shape[1]
 same(b[:,i+shifted:j+shifted],a[:,i:j])
# Verify the entire new model, then measure each root and footprint.
js="""import {Model} from './src/models.js';import {eastFoundation} from './scripts/field/east/garden.mjs';const m=new Model();eastFoundation(m);process.stdout.write(Buffer.from(new Float32Array([...m.pos,...m.col]).buffer))"""
foundation=np.frombuffer(node(js),dtype='<f4').reshape(2,2304,3,3)
same(foundation,b[:,g+9360:g+11664])
homes=[]
for i,(u,v) in enumerate([(-10.11,4.68),(1.48,4.317)]):
 shrub=foundation[0,1152*i:1152*(i+1)]
 G=union(shrub)
 assert G.distance(avoid)>.19
 roots=shrub.reshape(12,96,3,3)[:,:8]
 dx=roots.reshape(-1,3)[:,[0,2]]
 y=grade(dx).reshape(roots.shape[:3])
 dy=roots[:,:,:,1]-y
 assert dy.min((1,2)).max()<-.035 and dy.max((1,2)).min()>.08
 peak=shrub[:,:,1].max()-grade([world(u,v)])[0]
 assert abs(peak-[.76,.90][i])<.11
 homes.append(dict(tall=round(float(peak),4),gap=round(G.distance(avoid),4)))
print('4571 preserved borders and detached beds, moved groups',moves,'new low growth',homes)
print('Grass clumps moved',len(groups),'packed driveway clearance',round(grass.distance(drive),4),'walk',round(grass.distance(walk),4),'survey',round(grass.distance(avoid),4))
assert grass.distance(avoid)>.007
# Understory.Brush card geometry, y offset and texture subdivision. Use
# actual full-resolution canopy alpha. Mip/filter combinations can differ.
js="""import {loadImage,createCanvas} from '@napi-rs/canvas';const c=createCanvas(2048,2048).getContext('2d');c.drawImage(await loadImage('Unity/Assets/Resources/northern_foliage.png'),0,0);process.stdout.write(Buffer.from(c.getImageData(0,0,2048,2048).data.filter((v,i)=>i%4===3)))"""
im=np.frombuffer(node(js),dtype='u1').reshape(2048,2048)
def positions(data):
 js="""import {local} from './scripts/wildwood/brush.mjs';import{readFileSync}from'node:fs'; const [k,x,y,z,a,w,h,d]=JSON.parse(readFileSync(0));console.log(JSON.stringify(local([k,x,z,a,w,h,d,y])))"""
 return np.array(json.loads(node(js,data)))
def overlap(row):
 t=positions(row)
 pts=[]
 for tri in t.reshape(-1,6,6)[:,[[0,1,3],[0,3,2],[2,3,5],[2,5,4]],:].reshape(-1,3,6):
  vertices=tri[:,:2]
  if walk.distance(sh.Polygon(vertices))>.025:continue
  col=int(tri[0,3])
  uv=tri[:,4:]*np.array([.992*512,-.992*512])+np.array([.004*512,.996*512])-.5
  alpha=im[(col//4)*512:((col//4)+1)*512,(col%4)*512:((col%4)+1)*512]
  r,c=np.where(alpha>=.42*255)
  st=np.c_[c-uv[0,0],r-uv[0,1]]@np.linalg.inv(uv[1:]-uv[0])
  st=st[(st.min(1)>=0)&(st.sum(1)<=1)]
  pts.append(st@(vertices[1:]-vertices[0])+vertices[0])
 points=np.concatenate(pts);inside=sh.contains_xy(walk,*points.T)
 return (int(inside.sum()),float(sh.distance(walk.boundary,sh.points(points[inside])).max()) if inside.any() else float(sh.distance(walk,sh.points(points)).min()))
before=overlap(p[3]);other=overlap(P[2]);new=walk.distance(sh.convex_hull(sh.multipoints(positions(P[3])[:,:2])))
assert before[0]>0 and before[1]>.15 and other[0]==0 and other[1]>.005 and new>.09
print('Opaque texels before 3 and peak overlap',before,'retained 2 and nearest gap',other,'new 3 all-corners gap',round(new,4))
