"""Patch the Main and Whitney JPEG in one 80 x 96 window, using the captured
junction terrain for both builds. No white paint is baked into the JPEG.
ApproachPaint streams the current geometry over the same 6/12 m ridge.
Run from the project root, with assertions enabled.
"""
import ctypes as C
import argparse, json, subprocess, sys
from pathlib import Path
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Keep assertions enabled')
sys.path.insert(0,'scripts/field/crossing')
from ramp_atlas import current, world, atlas, sha, digest, crop, pixels, jpeg, turbo, Transform, filtertype, pointer
from packed import readjson,readchunk,unpack

prior=Path('.source-versions/whitney-release-01/Unity/Assets')
historical=Path('.cache/junction-run/ground-before')
signed='e4e67f14e0942745a6fa40a7f0021447b960778fa56387fea1046ebbc64eddfb'
previous='16677c1716c249fa5a9474c39995ca7711b516dd4679176b84489de1ed030798'
left,top=4080,2736
box=f'80x96+{left}+{top}'
# ValleyUV in Horizon.cs. x[486,576], z[1530,1638], 1.125 m bottom-up.
z,x=np.mgrid[:96,:80]
X=486+x*1.125
Z=1638-(z+1)*1.125
bins=sh.box(X,Z,X+1.125,Z+1.125)
scope={-28:sh.box(496,1538,569,1612),-6:sh.box(488,1590,558,1630)}

def packet(root):
 w=root/world
 site=[]
 for key in ['3,10','3,11']:
  at,n,_=readjson(w/'index.bin')[key]
  _,_,body=unpack(readchunk(w/'world.bin',at,n))
  pos,col=np.frombuffer(body,'<f4').reshape(2,-1,3,3)
  site.append((pos[:,:,[0,2]].astype(float),col[:,0,0].astype(int)))
 return tuple(np.concatenate(v) for v in zip(*site))

def fractions(tris,tags):
 # Composite only the four raised public walks and measured concrete
 # steps. The signed driveways and returns are already in the capture.
 areas=[]
 for tag in (-6,-28):
  poly=sh.polygons(tris[tags==tag])
  merged=sh.union_all(poly[sh.area(poly)>1e-9])
  assert merged.is_valid and merged.difference(scope[tag]).area<1e-5
  assert abs(sh.area(poly).sum()-merged.area)<.001,('overlap',tag)
  areas.append(merged)
 assert areas[0].intersection(areas[1]).area<1e-5
 frac=np.stack([sh.area(sh.intersection(bins,q))/1.125**2 for q in areas],axis=2)
 assert frac.sum(2).max()<=1.00001
 assert abs(frac.sum()*1.125**2-sum(s.area for s in areas))<1e-5
 return frac

def native(directory,root):
 manifest=readjson(directory/'source.json')
 assert (directory/'cells.csv').read_text()=='3,10\n3,11\n'
 assert manifest['pages']==2 and manifest['pixels']==256 and manifest['cells']==['3,10','3,11']
 assert 'AMHERST ground survey passed 2 pages' in (directory/'game.log').read_text()
 keys=[world/k for k in ('world.bin','index.bin','walks.bin','aprons.bin','gardens.bin','paint.bin')]
 keys+=[Path('Resources')/k for k in ('GroundMix.shader','RoadRules.json','Shoulders.bytes')]
 assert manifest['digests']=={str(current/k):digest(root/k) for k in keys},'Stale native pages'
 raw=(directory/'base.rgba').read_bytes()
 if root==prior:assert sha(raw)==previous
 return np.concatenate(np.frombuffer(raw,'u1').reshape(2,256,256,4),axis=0)

def target(raw,areas):
 # 2x2 native samples per JPEG texel. Composite by the exact projected
 # coverage of the public walks, averaging squared channel values.
 stripe=raw[160:352,96:256,:3].astype(float)
 mean=(stripe.reshape(96,2,80,2,3)**2).mean((1,3))[::-1]
 color=mean*(1-areas.sum(2,keepdims=True))+areas@np.square([[179.,165.,146.],[76.,77.,84.]])
 return np.rint(np.sqrt(np.maximum(0,color))).astype('u1')

def encode(p):
 assert p.shape==(96,80,3) and p.dtype==np.uint8
 return jpeg('cjpeg','-quality','98',data=b'P6\n80 96\n255\n'+p.tobytes())

# TurboJPEG's documented lossless custom-filter API exposes the original
# quantized DCT. Work on the tiny crop, never on the full 8192-pixel image.
def coefficients(blob,delta=None):
 lib=C.CDLL(str(turbo/'lib/libturbojpeg.dylib'))
 lib.tj3Init.argtypes=[C.c_int];lib.tj3Init.restype=pointer
 lib.tj3Transform.argtypes=[pointer,C.c_char_p,C.c_size_t,C.c_int,
   C.POINTER(pointer),C.POINTER(C.c_size_t),C.POINTER(Transform)]
 lib.tj3Destroy.argtypes=[pointer];lib.tj3Destroy.restype=None
 lib.tj3Free.argtypes=[pointer];lib.tj3Free.restype=None
 blocks={}
 @filtertype
 def visit(ptr,region,plane,c,idx,transform):
  if idx!=0 or c not in (0,1,2) or plane.w!=(40 if c else 80) or plane.h!=(48 if c else 96):return -1
  if any(v%8 for v in [region.x,region.y,region.w,region.h]):return -1
  array=np.ctypeslib.as_array(ptr,shape=(region.w*region.h,)).reshape(region.h//8,region.w//8,64)
  for i,j in np.ndindex(array.shape[:2]):
   key=(c,region.x//8+j,region.y//8+i)
   if key in blocks:return -1
   if delta is not None:
    values=array[i,j].astype(int)+delta[key]
    if np.max(np.abs(values))>1023:return -1
    array[i,j]=values
   blocks[key]=array[i,j].astype(int)
  return 0
 handle=lib.tj3Init(2)
 assert handle
 ptr=pointer();n=C.c_size_t();xform=Transform(filter=visit)
 try:
  rc=lib.tj3Transform(handle,blob,len(blob),1,C.byref(ptr),C.byref(n),C.byref(xform))
  assert rc==0 and ptr.value and n.value and len(blocks)==180,(rc,len(blocks))
  return blocks,C.string_at(ptr,n.value)
 finally:
  if ptr.value:lib.tj3Free(ptr)
  lib.tj3Destroy(handle)

def quantize(original,raw,selected):
 # jpegtran and cjpeg use the same 98-quality quantization and sampling.
 # Subtract a no-change encode. Its rounding loss cancels, including
 # component conversion, in every block outside the precise footprint.
 base=pixels(original)
 new=base.copy();new[selected]=raw[selected]
 e0,e1=encode(base),encode(new)
 assert e0[:177]==e1[:177]==original[:177], 'Confirm JPEG quantization and sampling'
 ref,_=coefficients(e0);now,_=coefficients(e1)
 delta={k:now[k]-ref[k] for k in ref}
 before,_=coefficients(original)
 adjusted,patch=coefficients(original,delta)
 saved,_=coefficients(patch)
 changed=[]
 for key in before:
  c,x,y=key
  assert np.array_equal(saved[key],adjusted[key])
  if np.array_equal(saved[key],before[key]):continue
  width=16 if c else 8
  assert selected[y*width:(y+1)*width,x*width:(x+1)*width].any(),('offsite DCT',key)
  changed.append(key)
 return patch,sorted(changed)

def correction(original,raw,selected):
 # JPEG subsamples color 2:1 on each axis. Retain the full luminance
 # edge. Only reduce the chroma change of a contributing 2x2 sample
 # where its interpolation would tint a neighboring unchanged texel.
 src=pixels(original)
 rgb=raw.astype(float)-src
 gray=rgb@np.array([.299,.587,.114])
 luma=src+gray[:,:,None]
 gain=np.ones((48,40))
 reference=pixels(original,True).astype(int)
 for _ in range(6):
  weight=gain.repeat(2,axis=0).repeat(2,axis=1)
  buf=(luma+(raw-luma)*weight[:,:,None]).clip(0,255).round().astype('u1')
  patch,blocks=quantize(original,buf,selected)
  diff=np.max(abs(pixels(patch,True).astype(int)-reference),axis=2)
  leak=(diff>9)&~selected
  if not leak.any():return patch,blocks
  affected=np.zeros_like(gain,bool)
  for y,x in np.argwhere(leak):
   # The 3:1 interpolator uses this chroma sample and its neighbor
   # to the left/top for even texels, or right/bottom for odd ones.
   affected[max(0,(y-1)//2):(y+1)//2+1,max(0,(x-1)//2):(x+1)//2+1]=True
  gain[affected]*=.57
 raise AssertionError('Review JPEG chroma sharing at the pavement edge')

def prepare(source,control=False):
 assert digest(prior/atlas)==signed
 revised=prior if control else current
 w0,w1=packet(prior),packet(revised)
 assert not np.isin(w0[1],[-6,-28]).any()
 a,b=fractions(*w0),fractions(*w1)
 old=native(historical,prior)
 new=native(source,revised)
 changed=(old!=new).any(2)
 y,x=np.mgrid[:512,:256];x=432+(x+.5)*.5625;y=1440+(y+.5)*.5625
 assert np.array_equal(old[:,:,3],new[:,:,3])
 zone=(x>=486)&(x<576)&(y>=1530)&(y<1638)
 assert not changed[~zone].any(),'Unexpected native terrain edit'
 center=target(new,b)
 selected=(target(old,a)!=center).any(2)
 original=crop(prior/atlas,box)
 if control:
  assert not selected.any() and not changed.any()
  return original,selected,dict(control=True)
 assert selected.any() and b[:,:,1].sum()*1.125**2>200,'Review asphalt coverage'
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
 assert crop(original,'64x80+4160+3216')==crop(file,'64x80+4160+3216'),'Harvard crossing moved'
 assert crop(original,'48x64+3664+3984')==crop(file,'48x64+3664+3984'),'Strong crossing moved'
 halo='112x128+4064+2720'
 raw0,raw1=[pixels(crop(f,halo),True).astype(int) for f in (original,file)]
 delta=np.max(np.abs(raw0-raw1),axis=2)
 y,x=np.mgrid[:128,:112]
 assert not delta[(x<15)|(x>=97)|(y<15)|(y>=113)].any()
 worst=int(delta[~np.pad(selected,16)].max())
 assert worst<=9,('review adjoining chroma',worst)
 report.update(atlas=digest(file),preservedBlocks=180-len(moved),maxOutsideTexelDelta=worst)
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
