"""Subtract only the authenticated Cherry -28 overlay in the signed atlas.

The original native base precedes the warm sidewalk contribution in
verges.mjs. Recover the same turf beneath the precise draped walk geometry.
Run with GIS Python -IB at project root. Writes only to a fresh directory.
"""
import argparse,ctypes as C,sys,json,math,subprocess,zlib
from pathlib import Path
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Enable assertions')
sys.path.insert(0,'scripts/field/crossing')
from ramp_atlas import world,atlas,sha,digest,crop,pixels,jpeg,turbo,Transform,filtertype,pointer
from packed import readjson,readchunk,unpack
prior=Path('.source-versions/porchlight-release-01/Unity/Assets')
src=prior/atlas
signed='6e8eb567848772cd400132a7116ea41abe342be6e0801c6adddd646f40c8b779'
left,top,w,h=4096,5104,208,96
box=f'{w}x{h}+{left}+{top}'
captures=['f684ec4b520119992de2c8733347dd1adbdee4024c1088aff844e00b0c575b71',
          '9d537a478282e6b1c9056814399c3c868e561f33b0dcf2e141e0783fcb2ffa63',
          'c6a6d41735c1c0c103dd24be3dfa945c3914c19b50e6bbd9580ce824a19083f2']
# SHA-256 per walk.mjs in packed face order, interleaving XYZ and UV.
walks=['8c20ad59c28e3be9cb9b6698216f5b957665c99f8a6400da10004e858677d162',
       '191f8ef5cd2877338664e60d9507803ab2634d2546b7b06388fd4ac3cb4a956a',
       'f2965d0e0b5a2bcb5f79e07dd7a6c4161656ef4c8c345e8ed8a68f6a7100a5d4']
def native(folder=Path('.cache/verges/survey')):
    keys=(folder/'cells.csv').read_text().splitlines()
    assert keys[780:783]==['3,-8','4,-8','5,-8']
    assert 'AMHERST ground survey passed 4927 pages' in (folder/'game.log').read_text()
    pages=[]
    for i,d in enumerate(captures):
        page=readchunk(folder/'base.rgba',(780+i)*262144,262144)
        assert sha(page)==d
        pages.append(np.frombuffer(page,'u1').reshape(256,256,4))
    # A JPEG texel averages exactly four 562.5 mm ground samples.
    p=np.concatenate(pages,axis=1)[32:224,128:544,:3].astype(np.float64)
    rgb=np.rint(np.sqrt((p.reshape(h,2,w,2,3)**2).mean((1,3)))).astype('u1')
    return rgb[::-1]

def tris():
    root=prior/world
    idx=readjson(root/'index.bin')
    paths=[];retained=[]
    for i in range(3,6):
        at,n,_=idx[f'{i},-8']
        p,c=np.frombuffer(unpack(readchunk(root/'world.bin',at,n))[-1],'<f4').reshape(2,-1,3,3)
        pick=c[:,0,0]==-28
        t=p[:,:,::2].astype(float)
        # Only the extension of SWALK 2458 is owned by the western cell.
        if i==3:pick&=(t[:,:,0].min(1)>513)&(t[:,:,1].min(1)>-1134)
        other=np.isin(c[:,0,0],[-6,-7,-17,-18,-19,-28,-30])&~pick
        other&=(t[:,:,0].max(1)>504)&(t[:,:,0].min(1)<738)&(t[:,:,1].max(1)>-1134)&(t[:,:,1].min(1)<-1026)
        if other.any():
            assert i==3 and np.all(np.isin(c[other,0,0],[-28,-17]))
            retained.append(t[other])
        body=np.stack([p[pick],c[pick]])
        assert sha(body.transpose(1,0,2,3).tobytes())==walks[i-3] and np.all(body[1,:,:,0]==-28)
        paths.append(body[0,:,:,::2].astype(float))
    return np.concatenate(paths),np.concatenate(retained)

def coverage(p):
    # Reproduce verges.mjs 8 sub-rows and per-span 10-bit rounding.
    q=p/1.125+[3648-left,4000-(8192-top-h)]
    assert np.all(q>=-1e-6) and np.all(q<[w,h])
    area=np.zeros((h,w),'i4')
    for row in q:
        (x0,y0),(x1,y1),(x2,y2)=sorted(row,key=lambda pt:pt[1])
        if y2-y0<1e-6:continue
        slope=(x2-x0)/(y2-y0)
        for r in range(math.ceil(y0*8-.5),math.ceil(y2*8-.5)):
            y=(r+.5)/8
            a=x0+(y-y0)*slope
            b=x0+(y-y0)*(x1-x0)/(y1-y0) if y<y1 else x1+(y-y1)*(x2-x1)/(y2-y1)
            if a>b:a,b=b,a
            for i in range(int(a),math.ceil(b)):
                area[r>>3,i]+=math.floor(.5+1024*(min(i+1,b)-max(i,a)))
    return area[::-1]

def encode(p):
 assert p.shape==(h,w,3) and p.dtype==np.uint8
 return jpeg('cjpeg','-quality','98',data=b'P6\n208 96\n255\n'+p.tobytes())

# TurboJPEG's documented lossless custom-filter API exposes the original
# quantized DCT. Work on the tiny crop, never on the full 8192-pixel image.
def coefficients(blob):
 lib=C.CDLL(str(turbo/'lib/libturbojpeg.dylib'))
 lib.tj3Init.argtypes=[C.c_int];lib.tj3Init.restype=pointer
 lib.tj3Transform.argtypes=[pointer,C.c_char_p,C.c_size_t,C.c_int,
   C.POINTER(pointer),C.POINTER(C.c_size_t),C.POINTER(Transform)]
 lib.tj3Destroy.argtypes=[pointer];lib.tj3Destroy.restype=None
 lib.tj3Free.argtypes=[pointer];lib.tj3Free.restype=None
 blocks={}
 @filtertype
 def visit(ptr,region,plane,c,idx,transform):
  if idx!=0 or c not in (0,1,2) or plane.w!=(w//2 if c else w) or plane.h!=(h//2 if c else h):return -1
  if any(v%8 for v in [region.x,region.y,region.w,region.h]):return -1
  array=np.ctypeslib.as_array(ptr,shape=(region.w*region.h,)).reshape(region.h//8,region.w//8,64)
  for i,j in np.ndindex(array.shape[:2]):
   key=(c,region.x//8+j,region.y//8+i)
   if key in blocks:return -1
   blocks[key]=array[i,j].astype(int)
  return 0
 handle=lib.tj3Init(2)
 assert handle
 ptr=pointer();n=C.c_size_t();xform=Transform(filter=visit)
 try:
  rc=lib.tj3Transform(handle,blob,len(blob),1,C.byref(ptr),C.byref(n),C.byref(xform))
  assert rc==0 and ptr.value and n.value and len(blocks)==468,(rc,len(blocks))
  return blocks
 finally:
  if ptr.value:lib.tj3Free(ptr)
  lib.tj3Destroy(handle)

def compose(rgb,mask):
    alpha=np.minimum(mask,8191)[:,:,None]/8191
    return np.rint(np.sqrt((1-alpha)*(rgb.astype(float)**2)+alpha*np.square([179.,165.,146.]))).astype('u1')

def build(rgb):
    tr,keep=tris()
    assert len(tr)==4053 and len(keep)==146
    mask,base=coverage(tr),coverage(keep)
    assert np.all((mask*base)==0)
    raw=compose(rgb,mask+base)
    updated=compose(rgb,base)
    selected=mask>0
    assert selected.sum()==847
    assert np.array_equal(raw[~selected],updated[~selected])
    assert digest(src)==signed
    old=crop(src,box)
    template=encode(raw)
    new=encode(updated)
    assert old[:177]==template[:177]==new[:177]
    priorBlocks=coefficients(old)
    original=coefficients(template)
    after=coefficients(new)
    changed=[]
    for key in original:
        c,x,y=key
        assert np.array_equal(priorBlocks[key],original[key]),('original native replay failed',key)
        if np.array_equal(original[key],after[key]):continue
        n=16 if c else 8
        assert selected[y*n:(y+1)*n,x*n:(x+1)*n].any()
        changed.append([int(c),int(left+x*n),int(top+y*n)])
    return old,new,changed,mask,base

def restored():
    raw=zlib.decompress(Path(__file__).with_name('stroll-lawn.rgb.z').read_bytes())
    assert sha(raw)=='1c2c8f1e4b9dc330a82897dfac42945951192a34dd6c1d217f0cb63ebcc4219f'
    return np.frombuffer(raw,'u1').reshape(h,w,3)

def summarize(old,new,changed,mask,other):
    assert len(changed)==122 and [sum(k[0]==c for k in changed) for c in range(3)]==[64,29,29]
    assert sha(mask.tobytes())=='a21e7fbb847b511abaa9f4abdf01f48fdf5ecf3317c879617d4fddcac4120e97'
    assert sha(old)=='8ce3253333edae2c078762504408569e707c7096a0f77f21e8d3e28994133152'
    assert sha(new)=='99fca01a073c877d8810facb729a23aad441632553d8c777c79f959332264475'
    a,b=[pixels(x,True).astype(int) for x in (old,new)]
    err=np.max(abs(a-b),axis=2)
    assert err[mask==0].max()<=12 and np.mean(err[mask==0])<.73
    assert err[other>0].max()<=3
    inner=mask>=6553
    center=[np.median(p[inner],axis=0).tolist()for p in (a,b)]
    assert center==[[170,168,134],[111,120,70]]
    z,x=np.mgrid[0:h,0:w]
    X=(left+x+.5-3648)*1.125
    Z=(8192-top-z-.5-4000)*1.125
    # Inspect the central apron strip away from the physical walk joint,
    # where a 1.125 m square can intersect both the drive and the walk.
    drive=readjson(prior.parents[1]/'src/loopfront.json')
    margins={}
    for key in ['662','705.4']:
        path=drive[key]
        probe=sh.contains_xy(sh.Polygon(path['ring']).buffer(-.8),X,Z)
        assert not mask[probe].any() and err[probe].max()<=6
        margins[str(path['id'])]=[int(probe.sum()),int(err[probe].max())]
    return dict(prior=signed,crop=box,selected=int((mask>0).sum()),
                replayedBlocks=468,changedBlocks=len(changed),unchangedBlocks=468-len(changed),
                centerBeforeAfter=center,driveSamplesAndPeakDelta=margins,
                exteriorPeakInCrop=int(err[mask==0].max()),
                exteriorMeanInCrop=float(err[mask==0].mean()),otherPathPeak=int(err[other>0].max()))

def verify(path,old,new,changed,mask,other):
    report=summarize(old,new,changed,mask,other)
    assert crop(path,box)==new,'correction mismatch'
    def exterior(p):
        return sha(jpeg('jpegtran','-copy','none','-wipe',box,p))
    assert exterior(src)==exterior(path),'offsite JPEG coefficient change'
    # Includes original Wildwood, Strong, Harvard and Main Street windows.
    halo=f'{w+32}x{h+32}+{left-16}+{top-16}'
    a,b=[pixels(crop(p,halo),True).astype(int) for p in (src,path)]
    err=np.max(abs(a-b),axis=2)
    y,x=np.mgrid[:h+32,:w+32]
    assert not err[(x<15)|(x>=w+17)|(y<15)|(y>=h+17)].any()
    ext=err[~np.pad(mask>0,16)]
    assert ext.max()<=12 and (ext>9).sum()<=14
    report.update(sha256=digest(path),haloMax=int(ext.max()),haloOver9=int((ext>9).sum()))
    assert report['sha256']=='1e9f7926cc0c78ac7a51a7bf9b181fd0f2d635eed29cc1c900e5c625b6ec9c9d'
    return report

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    modes=parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--build',type=Path,metavar='FRESH_DIR')
    modes.add_argument('--verify',type=Path,metavar='JPEG')
    modes.add_argument('--control',action='store_true')
    parser.add_argument('--native',type=Path,metavar='ORIGINAL_CAPTURE')
    args=parser.parse_args()
    raw=restored()
    if args.native:assert np.array_equal(native(args.native),raw),'original native survey changed'
    data=build(raw)
    if args.control:
        report=summarize(*data)
    elif args.verify:
        report=verify(args.verify,*data)
    else:
        out=args.build
        out.mkdir()
        target=out/atlas.name
        subprocess.run([turbo/'bin/jpegtran','-copy','all','-drop',f'+{left}+{top}',
                        '/dev/stdin','-outfile',target,src],input=data[1],check=True)
        (out/'blocks.json').write_text(json.dumps(data[2])+'\n')
        report=verify(target,*data)
        (out/'audit.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))

if __name__=='__main__':main()
