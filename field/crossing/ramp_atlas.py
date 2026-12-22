"""Refresh the registered driveway and both ramps. Run from the repository root.

    python -IB scripts/field/crossing/ramp_atlas.py CAPTURE FRESH_OUT

Use the two native pages from scripts/wildwood/ground-survey.sh in west mode.
Schoolyard already has the west sidewalk and connector. Recompose changed
texels from the new survey, preserving every unrelated DCT block. Do not
paint a second crossing into the JPEG. ApproachPaint.cs streams the current
paint.bin over this same ground at rings 4 and 5, including the seven bars.
"""
from pathlib import Path
import argparse, ctypes as C, hashlib, json, os, subprocess, sys, zlib
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError('Keep assertions enabled')
sys.path.insert(0,'scripts/park')
from packed import readjson,readchunk,unpack

prior=Path('.source-versions/schoolyard-release-01/Unity/Assets')
current=Path('Unity/Assets')
world=Path('StreamingAssets/Amherst')
atlas=Path('Resources/DistantStreets.jpg')
signed='9cfe11b43f4381410bc4ff24e07f64423d8b90f43b488bc40d3021dd41b1e961'
turbo=Path(os.environ.get('JPEG_TURBO','/opt/homebrew/opt/jpeg-turbo'))
# 48 x 64 pixels at 1.125 m, aligned to twelve 4:2:0 MCUs. JPEG is bottom-up.
left,top=3664,3888
box=f'48x64+{left}+{top}'
size=1.125
def sha(data):return hashlib.sha256(data).hexdigest()
def digest(path):
 with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def jpeg(name,*args,data=None):
 return subprocess.check_output([turbo/'bin'/name,*args],input=data)
def crop(path,region=box):
 return jpeg('jpegtran','-crop',region,path)
def pixels(blob,smooth=False):
 b=jpeg('djpeg',*(() if smooth else ('-nosmooth',)),data=blob)
 magic,dims,maximum,p=b.split(b'\n',3)
 w,h=map(int,dims.split())
 assert magic==b'P6' and maximum==b'255'
 return np.frombuffer(p,dtype='u1').reshape(h,w,3)
def encode(p):
 assert p.shape==(64,48,3) and p.dtype==np.uint8
 return jpeg('cjpeg','-quality','98',data=b'P6\n48 64\n255\n'+p.tobytes())

# TurboJPEG's documented lossless custom-filter API exposes the original
# quantized DCT. Work on the tiny crop, never on the full 8192-pixel image.
class Rect(C.Structure):
 _fields_=[(k,C.c_int)for k in 'xywh']
pointer=C.c_void_p
filtertype=C.CFUNCTYPE(C.c_int,C.POINTER(C.c_short),Rect,Rect,C.c_int,C.c_int,pointer)
class Transform(C.Structure):
 _fields_=[('r',Rect),('op',C.c_int),('options',C.c_int),('data',pointer),('filter',filtertype)]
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
  if idx!=0 or c not in (0,1,2) or plane.w!=(24 if c else 48) or plane.h!=(32 if c else 64):return -1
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
  assert rc==0 and ptr.value and n.value and len(blocks)==72,(rc,len(blocks))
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
 gain=np.ones((32,24))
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

def mesh(root):
 w=root/world
 at,n,size=readjson(w/'index.bin')['0,2']
 b=readchunk(w/'world.bin',at,n)
 if root==prior:assert sha(b)=='cb6a1844ce34a2356a9a76a64727c29252d801aafef294b0669660d207a02525'
 meta,rgba,geo=unpack(b)
 p,c=np.frombuffer(geo,'<f4').reshape(2,-1,3,3).astype(float)
 t=p[:,:,[0,2]]
 tags=c[:,0,0]
 # The signed background was generated by verges.mjs, where -28
 # used the concrete swatch. Preserve that convention on untouched
 # samples. The new turn uses CommonBitumen just like SWALK 7330
 # (Neighborhood.cs). Match both as asphalt in the changed footprint.
 scope=np.isin(tags,[-6,-28,-32])&(t[:,:,0].min(1)<72)&(t[:,:,0].max(1)>18)&(t[:,:,1].min(1)<342)
 turn=scope&(tags==-28)&(t[:,:,1].min(1)>305)
 assert turn.sum()==(8 if root==prior else 18)
 bitumen=scope&(tags==-32)
 if root!=prior:bitumen|=turn
 areas=[]
 for mask in (scope&~bitumen,bitumen):
  pieces=sh.polygons(t[mask])
  surface=sh.union_all(pieces)
  assert surface.is_valid and surface.area>0
  assert abs(sh.area(pieces).sum()-surface.area)<.001
  areas.append(surface)
 assert areas[0].intersection(areas[1]).area<.0001
 return areas

def coverage(old,new):
 # Exact 2-D clipping, including interior triangle splits and the 306 m
 # JPEG boundary. Different heights and triangle diagonals do not repaint.
 revised=[a.symmetric_difference(b)for a,b in zip(old,new)]
 for d in revised:
  assert d.area>.01 and sh.box(32,304,49,310).covers(d),('landing scope',d.bounds,d.area)
 y,x=np.mgrid[:64,:48]
 X=18+x*size;Z=342-(y+1)*size
 bins=sh.box(X,Z,X+size,Z+size)
 def fractions(areas):
  return np.stack([sh.area(sh.intersection(bins,a))/size**2 for a in areas],axis=-1)
 a,b=fractions(old),fractions(new)
 selected=np.max(np.abs(a-b),axis=2)>1e-6
 assert selected.any() and np.max(b.sum(2))<=1.00001
 return selected,a,b

def native(dir):
 manifest=readjson(dir/'source.json')
 assert manifest['cells']==['0,1','0,2'] and manifest['pixels']==256 and manifest['pages']==2
 assert (dir/'cells.csv').read_text()=='0,1\n0,2\n'
 assert 'AMHERST ground survey passed 2 pages' in (dir/'game.log').read_text()
 keys=[world/k for k in ('world.bin','index.bin','walks.bin','aprons.bin','gardens.bin','paint.bin')]
 keys+=[Path('Resources')/k for k in ('GroundMix.shader','RoadRules.json','Shoulders.bytes')]
 assert {str(current/k):digest(current/k)for k in keys}==manifest['digests'],'Stale ground survey'
 pixels=np.fromfile(dir/'base.rgba',dtype='u1').reshape(2,256,256,4)
 # Prior RAW pages from the signed Schoolyard survey. The two-page
 # capture SHA-256 is 00b0a5cddfefb2933811f8df299fc3b755794df777a30bff0665df945e9f8dd6.
 # Compare all 131,072 native samples before cropping to the micro-edit.
 signedPages=zlib.decompress(Path(__file__).with_name('schoolyard-west.rgba.z').read_bytes())
 assert sha(signedPages)=='00b0a5cddfefb2933811f8df299fc3b755794df777a30bff0665df945e9f8dd6'
 old=np.frombuffer(signedPages,'u1').reshape(512,256,4)
 new=pixels.reshape(512,256,4)
 delta=(old[:,:,:3]!=new[:,:,:3]).any(2)
 y,x=np.mgrid[:512,:256]
 x=(x+.5)*.5625;y=144+(y+.5)*.5625
 # The shifted north tie also modifies 21 source pixels in page 0,1.
 north=(x>37)&(x<42)&(y>283.5)&(y<288)
 lane=(x>33)&(x<59)&(y>=288)&(y<339)
 # Bilinear G1 occupancy at x32.75,z308.25 changes one
 # blue LSB on the adjacent native sample west of the landing.
 fringe=(x==32.34375)&(y==307.96875)
 assert not delta[~(north|lane|fringe)].any(),'Unexpected diffuse change outside driveway'
 assert np.max(np.abs(new[fringe].astype(int)-old[fringe]))<=1
 assert np.array_equal(new[fringe,:2],old[fringe,:2])
 def diffuse(raw):
  sample=raw[224:352,32:128,:3].astype(float)
  return (sample.reshape(64,2,48,2,3)**2).mean((1,3))[::-1]
 return diffuse(old),diffuse(new),int(delta.sum())

def build(dir):
 assert digest(prior/atlas)==signed
 old=crop(prior/atlas)
 select,a,b=coverage(mesh(prior),mesh(current))
 past,terrain,nativePixels=native(dir)
 colors=np.array([[179,165,146],[76,77,84]],float) # verges.mjs, concrete and asphalt
 def composite(page,area):
  raw=(1-area.sum(2,keepdims=True))*page+area@(colors**2)
  return np.rint(np.sqrt(np.maximum(0,raw))).astype('u1')
 oldRGB=composite(past,a)
 fresh=composite(terrain,b)
 # A changed ground sample under a solid walk or below one step of
 # 8-bit sRGB is invisible in the far texture. Leave its blocks alone.
 ground=(oldRGB!=fresh).any(2)
 physical=int(select.sum())
 select=ground
 assert select.any() and physical==22
 patch,changed=correction(old,fresh,select)
 assert len(changed)>0
 return patch,dict(source=signed,box=box,pixels=int(select.sum()),blocks=changed,
   changedNative=nativePixels,landingTexels=physical,selected=sha(select.tobytes()),
   patch=sha(patch),survey=digest(dir/'base.rgba'),manifest=digest(dir/'source.json'),
   concreteChangeM2=round(float((b[:,:,0]-a[:,:,0]).sum()*size**2),5),
   asphaltChangeM2=round(float((b[:,:,1]-a[:,:,1]).sum()*size**2),5))
if __name__=='__main__':
 cli=argparse.ArgumentParser(description=__doc__)
 cli.add_argument('survey',type=Path)
 cli.add_argument('out',type=Path)
 args=cli.parse_args()
 patch,report=build(args.survey)
 args.out.mkdir()
 panel=args.out/'patch.jpg';target=args.out/atlas.name
 panel.write_bytes(patch)
 subprocess.run([turbo/'bin/jpegtran','-copy','all','-drop',f'+{left}+{top}',panel,
                 '-outfile',target,prior/atlas],check=True)
 assert crop(target)==jpeg('jpegtran',data=patch)
 report['result']=digest(target)
 (args.out/'audit.json').write_text(json.dumps(report,indent=2)+'\n')
 print(json.dumps(report,indent=2))
