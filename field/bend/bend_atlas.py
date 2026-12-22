"""Restore only the south return in the signed Streetside horizon.
Read from project root. Never overwrite a player, atlas or previous trial.
"""
from pathlib import Path
import argparse,json,subprocess,sys
import numpy as np
sys.path.insert(0,'scripts/field/stroll')
import stroll_atlas as st
sys.path.insert(0,str(Path(__file__).resolve().parent))
import visual1094 as edge
from ramp_atlas import crop,pixels,jpeg,digest,sha,turbo
from packed import readjson,readchunk,unpack,material
if not __debug__:raise RuntimeError('Run with assertions enabled')
source=Path('.source-versions/streetside-release-01/Unity/Assets')
old=source/st.atlas
signed='1e9f7926cc0c78ac7a51a7bf9b181fd0f2d635eed29cc1c900e5c625b6ec9c9d'
ids=Path('scripts/pavement/south-texels.json')
atlasbox='16x64+4208+5136'
record=Path(__file__).with_name('return-rgb.json')
# One native world texel is 4/9 of a JPEG texel. Work in eighth-metres
# to cover each positive intersection, including the curved ends.
def domain():
    assert digest(ids)=='19190677ff47ad6b7a2d70524300c57fd967e38205401363f7a6e9271c837856'
    src=source/st.world
    packet=readchunk(src/'world.bin',*readjson(src/'index.bin')['4,-8'][:2])
    assert sha(packet)=='9fcf907f8544b7d7f3f43ad2774f7f0cb238f1837c9450861db2ccf79481c9be'
    cover=np.zeros((288,288),bool)
    cover.flat[readjson(ids)]=True
    assert cover.sum()==159 and np.all(material(unpack(packet)[1])[cover])
    weights=cover.repeat(4,0).repeat(4,1).reshape(128,9,128,9).sum((1,3))[::-1]
    assert sha(weights.astype('<i8').tobytes())=='9eb8b0699e164fa23b2a6e209ceb3fefaadfd087040fb146104a93fb74f74fc2'
    j,i=np.nonzero(weights)
    # Unity bottom-up page 4,-8 occupies [4160,4288) × [5088,5216).
    rows=j+5088-st.top; cols=i+4160-st.left
    mask=np.zeros((st.h,st.w),'u1')
    mask[rows,cols]=weights[j,i]
    assert np.count_nonzero(mask)==51 and mask.sum()==16*159
    edge.verify()
    ext=edge.scope.repeat(4,0).repeat(4,1).reshape(128,9,128,9).sum((1,3))[::-1]
    assert sha(ext.astype('<i8').tobytes())=='ca7710a54ea8abf36eeb0401b90ef8e0b3f1a19add1909478d3dd131ce26b0e5'
    j,i=np.nonzero(ext)
    rows=j+5088-st.top;cols=i+4160-st.left
    assert not mask[rows,cols].any()
    mask[rows,cols]=ext[j,i]
    assert np.count_nonzero(mask)==113 and mask.sum()==16*(159+133)
    return mask
def swatch(path):
    blob=path.read_bytes()
    n=int((len(blob)//4)**.5)
    assert n in (256,512,1024) and len(blob)==4*n*n,'north-first sRGB RGBA8 required'
    p=np.frombuffer(blob,'u1').reshape(n,n,4)[:,:,:3].astype('f8')
    # Same coverage filter as verges.mjs. The current page supplies
    # the entire foot of each selected sample, including the grass side.
    t=n//128
    data=np.rint(np.sqrt((p.reshape(128,t,128,t,3)**2).mean((1,3)))).astype('u1')[::-1]
    mask=domain()
    r,c=np.nonzero(mask)
    rgb=data[r+st.top-5088,c+st.left-4160]
    return {'owner':[4,-8],'width':n,'sha256':sha(blob),'rgb':rgb.tolist()}
def make(row):
    assert digest(old)==signed
    assert row['sha256']=='2848c3097f2417d143428b46fe67d9896b789e1591c865adaf836513f72733f9'
    assert digest(record)=='2730ed14b09c26894e3df833a693af3601bab762c18040c0f3c5aa87c0a454dd'
    mask=domain();sel=mask>0
    # Recover the exact pre-JPEG RGB from the Streetside source. The
    # old remaining concrete paths must not touch the changed return.
    native=st.restored()
    _,keep=st.tris();alpha=st.coverage(keep)
    assert not alpha[sel].any()
    before=st.compose(native,alpha)
    original=crop(old,st.box)
    assert st.encode(before)==original,'Streetside replay failed'
    assert row['owner']==[4,-8] and row['width'] in (256,512,1024)
    after=before.copy();after[sel]=np.array(row['rgb'],'u1')
    assert np.array_equal(before[~sel],after[~sel])
    interior=(mask>=52)&(np.arange(st.h)[:,None]<64)
    drive=(mask>=36)&(np.arange(st.h)[:,None]>=64)
    assert np.median(before[drive,1].astype(int)-before[drive,2])<35
    assert np.median(after[drive,1].astype(int)-after[drive,2])>35
    assert np.median(before[interior,1].astype(int)-before[interior,2])>25
    assert np.median(after[interior,1].astype(int)-after[interior,2])<10,'review page color/orientation'
    target=st.encode(after)
    blocks=st.coefficients(original);new=st.coefficients(target)
    changed=[]
    for key in blocks:
        if np.array_equal(blocks[key],new[key]):continue
        c,x,y=key;n=16 if c else 8
        assert sel[y*n:(y+1)*n,x*n:(x+1)*n].any()
        u=st.left+x*n;v=st.top+y*n
        assert u>=4208 and v>=5136 and u+n<=4224 and v+n<=5200
        changed.append([c,u,v])
    err=np.max(abs(pixels(original,True).astype(int)-pixels(target,True).astype(int)),axis=2)
    assert len(changed)==17 and err[~sel].max()==12 and int((err[~sel]>9).sum())==2
    patch=jpeg('jpegtran','-crop','16x64+112+32',data=target)
    report={'prior':signed,'owner':[4,-8],'crop':atlasbox,'sourceSha256':row['sha256'],
            'activeTexels':int(sel.sum()),'area':float(mask.sum())/64,
            'changedBlocks':changed,'retainedBlocksInReplay':len(blocks)-len(changed),
            'edgeBeforeAfter':[np.median(a[drive],axis=0).tolist()for a in (before,after)],
            'nativeBeforeAfter':[np.median(a[interior],axis=0).tolist()for a in (before,after)],
            'haloPeak':int(err[~sel].max()),'haloGt9':int((err[~sel]>9).sum())}
    return patch,target,report
def verify(path,patch,target,report):
    # JPEG coefficients are immutable everywhere except the exact 4 MCUs.
    assert crop(path,atlasbox)==patch and crop(path,st.box)==target
    def exterior(p):return sha(jpeg('jpegtran','-copy','none','-wipe',atlasbox,p))
    assert exterior(old)==exterior(path),'outside returned coverage'
    report['sha256']=digest(path)
    assert report['sha256']=='050d57b7fb275834c13160d61bcb7c137f71d43094032f4c58f685b42b3ef720'
    return report
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--capture',type=Path,help='optional sRGB 4,-8 raw RGBA8 native page')
    g=p.add_mutually_exclusive_group(required=True)
    g.add_argument('--verify',type=Path)
    g.add_argument('--build',type=Path)
    g.add_argument('--control',action='store_true')
    opt=p.parse_args()
    data=swatch(opt.capture) if opt.capture else readjson(record)
    assert data==readjson(record),'capture mismatch'
    patch,target,report=make(data)
    if opt.build:
        out=opt.build;out.mkdir()
        path=out/old.name
        subprocess.run([turbo/'bin/jpegtran','-copy','all','-drop','+4208+5136',
                        '/dev/stdin','-outfile',path,old],input=patch,check=True)
        verify(path,patch,target,report)
        (out/'audit.json').write_text(json.dumps(report,indent=2)+'\n')
        (out/record.name).write_text(json.dumps(data,separators=(',',':'))+'\n')
    elif opt.verify:verify(opt.verify,patch,target,report)
    print(json.dumps(report,indent=2))
if __name__=='__main__':main()
