"""Patch the Strong Street JPEG in one 48 x 64 window, using the captured
west-mode terrain for both builds. No white paint is baked into the JPEG.
ApproachPaint streams the current geometry over the same 6/12 m ridge.
Run from the project root, with assertions enabled.
"""
import argparse, json, subprocess, sys
from pathlib import Path
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Keep assertions enabled')
sys.path.insert(0,'scripts/field/crossing')
from ramp_atlas import current, world, atlas, sha, digest, crop, correction, pixels, jpeg, turbo, coefficients
from packed import readjson,readchunk,unpack

prior=Path('.source-versions/westgate-release-01/Unity/Assets')
historical=Path('.cache/ramp-run/ground-5')
signed='f0f740c9476ddec0ec17ef222137aebc654ca347102d6d26f6991f5d03dae0d8'
previous='bb9333996a1cf8609213757065a5c1984fc6ae2221fd0c6fc5c15d848770763a'
left,top=3664,3984
box=f'48x64+{left}+{top}'
# ValleyUV in Horizon.cs. x[18,72], z[162,234], 1.125 m bottom-up.
z,x=np.mgrid[:64,:48]
X=18+x*1.125
Z=234-(z+1)*1.125
bins=sh.box(X,Z,X+1.125,Z+1.125)
scope=sh.box(30,191,67,221)

def packet(root):
 w=root/world
 at,n,_=readjson(w/'index.bin')['0,1']
 _,rgba,body=unpack(readchunk(w/'world.bin',at,n))
 pos,col=np.frombuffer(body,'<f4').reshape(2,-1,3,3)
 return pos[:,:,[0,2]].astype(float),col[:,0,0].astype(int),rgba

def surface(tris,tags,k):
 p=tris[tags==k]
 p=p[(p[:,:,0].min(1)<72)&(p[:,:,0].max(1)>18)&(p[:,:,1].min(1)<234)&(p[:,:,1].max(1)>162)]
 poly=sh.polygons(p)
 u=sh.union_all(poly)
 assert u.is_valid
 if k in (-6,-28):assert sh.area(poly).sum()-u.area<.001,('overlap',k)
 return p,u

def changes(old,new):
 shapes={}
 for k in [-6,-7,-17,-18,-19,-28,-30,-32]:
  before,a=surface(*old[:2],k)
  after,b=surface(*new[:2],k)
  revised=a.symmetric_difference(b)
  assert revised.difference(scope).area<.00001,(k,revised.bounds,revised.area)
  if k not in (-6,-28):assert revised.area<.00001,('review extra material',k)
  shapes[k]=before,after,a,b
 # Prior verges.mjs assigned concrete to -28. Change only replacement
 # triangles to CommonBitumen, preserving the rest of the existing walk.
 before,after,a,b=shapes[-28]
 priorFaces={t.tobytes()for t in before}
 fresh=sh.union_all([sh.Polygon(t) for t in after if t.tobytes() not in priorFaces])
 assert fresh.difference(scope).area<.00001,('widened -28 replacement',fresh.bounds)
 oldConcrete=shapes[-6][2].union(a)
 concrete=shapes[-6][3].union(b.difference(fresh))
 assert concrete.intersection(fresh).area<.0001
 def areas(c,d):
  frac=np.stack([sh.area(sh.intersection(bins,p))/1.125**2 for p in (c,d)],axis=2)
  assert frac.sum(2).max()<=1.00001
  return frac
 return areas(oldConcrete,sh.Polygon()),areas(concrete,fresh)

def native(directory,root):
 manifest=readjson(directory/'source.json')
 assert (directory/'cells.csv').read_text()=='0,1\n0,2\n'
 assert manifest['pages']==2 and manifest['pixels']==256 and manifest['cells']==['0,1','0,2']
 assert 'AMHERST ground survey passed 2 pages' in (directory/'game.log').read_text()
 keys=[world/k for k in ('world.bin','index.bin','walks.bin','aprons.bin','gardens.bin','paint.bin')]
 keys+=[Path('Resources')/k for k in ('GroundMix.shader','RoadRules.json','Shoulders.bytes')]
 assert manifest['digests']=={str(current/k):digest(root/k) for k in keys},'Stale native pages'
 raw=(directory/'base.rgba').read_bytes()
 if root==prior:assert sha(raw)==previous
 return np.frombuffer(raw,'u1').reshape(512,256,4)

def target(raw,areas):
 # 2x2 native samples per JPEG texel. Composite by the exact projected
 # coverage of the public walks, averaging squared channel values.
 stripe=raw[32:160,32:128,:3].astype(float)
 mean=(stripe.reshape(64,2,48,2,3)**2).mean((1,3))[::-1]
 color=mean*(1-areas.sum(2,keepdims=True))+areas@np.square([[179.,165.,146.],[76.,77.,84.]])
 return np.rint(np.sqrt(np.maximum(0,color))).astype('u1')

def prepare(source,control=False):
 assert digest(prior/atlas)==signed
 revised=prior if control else current
 w0,w1=packet(prior),packet(revised)
 a,b=changes(w0,w1)
 old=native(historical,prior)
 new=native(source,revised)
 changed=(old!=new).any(2)
 y,x=np.mgrid[:512,:256];x=(x+.5)*.5625;y=144+(y+.5)*.5625
 assert np.array_equal(old[:,:,3],new[:,:,3])
 assert not changed[(x<29)|(x>68)|(y<190)|(y>224)].any(),'Unexpected native terrain edit'
 center=target(new,b)
 selected=(target(old,a)!=center).any(2)
 original=crop(prior/atlas,box)
 if control:
  assert not selected.any() and not changed.any()
  return original,selected,dict(control=True)
 assert selected.any(),'No atlas update needed'
 patch,blocks=correction(original,center,selected)
 report=dict(prior=signed,box=box,survey=digest(source/'base.rgba'),changedNative=int(changed.sum()),
             walkTexels=int((abs(b-a).max(2)>1e-6).sum()),selectedTexels=int(selected.sum()),
             selectedDigest=sha(selected.tobytes()),changedBlocks=blocks,patch=sha(patch),
             concreteAreaDelta=round(float((b[:,:,0]-a[:,:,0]).sum()*1.125**2),6),
             asphaltAreaDelta=round(float((b[:,:,1]-a[:,:,1]).sum()*1.125**2),6))
 return patch,selected,report

def verify(source,file,control=False):
 patch,selected,report=prepare(source,control)
 original=prior/atlas
 assert crop(file,box)==jpeg('jpegtran',data=patch)
 def outside(path):return sha(jpeg('jpegtran','-copy','none','-wipe',box,path))
 assert outside(original)==outside(file),'Offsite DCT change'
 assert crop(original,'48x64+3664+3888')==crop(file,'48x64+3664+3888'),'Westgate crossing moved'
 before,after=[coefficients(crop(f,box))[0] for f in (original,file)]
 moved=[]
 for key,v in before.items():
  if np.array_equal(v,after[key]):continue
  k,x,y=key
  size=8 if k==0 else 16
  assert selected[y*size:y*size+size,x*size:x*size+size].any()
  moved.append(key)
 assert sorted(moved)==report.get('changedBlocks',[])
 halo='80x96+3648+3968'
 raw0,raw1=[pixels(crop(f,halo),True).astype(int) for f in (original,file)]
 delta=np.max(np.abs(raw0-raw1),axis=2)
 y,x=np.mgrid[:96,:80]
 assert not delta[(x<15)|(x>=65)|(y<15)|(y>=81)].any()
 worst=int(delta[~np.pad(selected,16)].max())
 assert worst<=9,('review adjoining chroma',worst)
 report.update(atlas=digest(file),preservedBlocks=72-len(moved),maxOutsideTexelDelta=worst)
 return report

def build(source,out):
 patch,sel,report=prepare(source)
 out.mkdir()
 # Feed the tiny insertion directly through stdin. No full-size
 # decoded image, preview JPEG, or secondary copy is stored.
 target=out/atlas.name
 subprocess.run([turbo/'bin/jpegtran','-copy','all','-drop',f'+{left}+{top}',
                 '/dev/stdin','-outfile',target,prior/atlas],input=patch,check=True)
 assert crop(target,box)==jpeg('jpegtran',data=patch)
 report.update(atlas=digest(target))
 (out/'audit.json').write_text(json.dumps(report,indent=2)+'\n')
 return report

if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('mode',choices=['prepare','build','check','control'])
 parser.add_argument('source',nargs='?',type=Path)
 parser.add_argument('path',nargs='?',type=Path)
 args=parser.parse_args()
 if args.mode=='control':result=verify(historical,prior/atlas,True)
 elif args.mode=='prepare':result=prepare(args.source)[-1]
 elif args.mode=='check':result=verify(args.source,args.path)
 else:result=build(args.source,args.path)
 print(json.dumps(result,indent=2))
