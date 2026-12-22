"""Replay Woodland.PlantStandTrees for Main and Whitney, before the final draw filters.
Run from the project root with .cache/alignment/tools/bin/python -IB.
"""
from pathlib import Path
import argparse,hashlib,json,struct,zlib
import numpy as np
import shapely as sh

F=np.float32
old=Path('.source-versions/whitney-release-01/Unity/Assets')
live=Path('Unity/Assets')

def tile(folder,key,resources=None):
    resources=resources or folder
    stream=folder/'StreamingAssets/Amherst'
    off,n,total=json.loads((stream/'index.bin').read_bytes())[key]
    with (stream/'world.bin').open('rb') as f:
        f.seek(off)
        b=zlib.decompress(f.read(n))
    assert len(b)==total
    at=4+struct.unpack_from('<I',b)[0]
    poses,boxes,signs,links=json.loads(b[4:at])
    assert not any(44<=p[0]<50 for p in poses),'include parked vehicles'
    rgba=np.frombuffer(b,'u1',288*288*4,at).reshape(288,288,4)
    x,z=map(int,key.split(','))
    crowns=(resources/'Resources/Crowns.bytes').read_bytes()
    assert crowns[:4]==b'ELM1'
    peaks=next((crowns[i+4:i+1204]for i in range(8,len(crowns),1204)
                if struct.unpack_from('<hh',crowns,i)==(x,z)),bytes(1200))
    with (resources/'Resources/LowReturns.bytes').open('rb')as f:
        u,v,w,h=struct.unpack('<4i',f.read(16))
    assert v+h*4<=144*z,'replay WoodlandEdge understory as well'
    return boxes,rgba,peaks

def seeded_rng(x,z):
    m=2147483647
    t=161803398-(x*319489+z*9541)
    a=[0]*55+[t]
    j=1
    for i in range(1,55):
        a[21*i%55]=j
        t,j=j,(t-j)%m
    for _ in range(4):
        for k in range(1,56):
            a[k]=(a[k]-a[1+(k+30)%55])%m
    i,j=0,21
    while True:
        i=i%55+1
        j=j%55+1
        a[i]=(a[i]-a[j])%m
        yield F(a[i]*(1./m))

def hitboxes(key,boxes):
    result=[]
    for x,z,width,depth,t,flat in boxes:
        poly=sh.Polygon(np.array(flat,dtype='f').reshape(-1,2)) if flat else None
        # Existing 454.4/1543.1 uses the plain polygon test. Both
        # replacement houses in 3,11 include the 3 m radius at the wall.
        expanded=poly is not None and key=='3,11'
        result.append((F(x),F(z),F(width*.5+3),F(depth*.5+3),np.cos(F(t)),np.sin(F(t)),poly,expanded))
    def occupied(x,z):
        for a,b,w,d,c,s,poly,expanded in result:
            u=x-a;v=z-b
            if abs(c*u+s*v)>w or abs(c*v-s*u)>d:continue
            if poly is None:return True
            q=sh.Point(x,z)
            if poly.contains(q) or (expanded and poly.distance(q)<3):return True
        return False
    return occupied

def candidates(key,boxes,pixels,peaks,inspect=None,hold=False):
    i,j=map(int,key.split(','))
    ox,oz=i*144,j*144
    rand=seeded_rng(i,j).__next__
    blocked=hitboxes(key,boxes)
    def at(x,z):
        return pixels[min(287,max(0,int(2*(z-oz)))),min(287,max(0,int(2*(x-ox))))]
    def jitter(o,k):
        return F(o)+(F(k+.06)+rand()*F(.88))*F(7.2)
    draws=[]
    for k in range(400):
        x,z=jitter(ox,k%20),jitter(oz,k//20)
        a,b,h=peaks[3*k:3*k+3]
        if h:x,z=F(ox+a+.5),F(oz+b+.5)
        r,g,b,cover=at(x,z)
        meadow=(r,g,b)==(146,155,67)
        if not meadow and (r,g,b)!=(141,156,69):continue
        woods=cover in (9,10,13);scrub=cover in (12,14)
        if not(woods or scrub or cover==255 and meadow and rand()<F(.47)):continue
        skip=blocked(x,z)
        if inspect is not None:inspect(k,x,z,skip)
        if hold and key=='3,11' and k==55 and (x-F(542.26062))**2+(z-F(1602.06897))**2<F(.0001):continue
        if skip:continue
        pine=rand()<F(.88 if cover==10 else .23 if cover==255 else .04)
        scale=rand();spread=.36 if scrub else rand();spin=rand();variety=rand()
        event=[k,x,z,pine,scale,spread,spin,variety]
        if woods and rand()<F(.39):
            u=x+(rand()-F(.5))*F(4.6);v=z+(rand()-F(.5))*F(4.6)
            branch=at(u,v)
            event.extend([u,v])
            if ox<=u<ox+144 and oz<=v<oz+144 and branch[0]==146 and branch[-1]==cover:
                event.extend(rand() for _ in range(4))
        draws.append(tuple(event))
    return draws

def verify(folder,resources=None):
    resources=resources or folder
    for name in ['Crowns','LowReturns']:
        p=Path('Resources')/(name+'.bytes')
        assert (old/p).read_bytes()==(resources/p).read_bytes(),('changed stand input',name)
    for name,stamp in [('Woodland','86ab4fcfb2df5112fede93adc80f322764baa5e3c02eca0361b269611fb9e08a'),
                       ('WorldData','9593546aa1adde35ef80bb2b299a3d04e1f0548d755457456dea66ab3839599d')]:
        assert hashlib.sha256((resources/f'Amherst/{name}.cs').read_bytes()).hexdigest()==stamp
    summary={}
    for key,expected in [('3,10',(151,62)),('3,11',(93,30))]:
        before=tile(old,key)
        after=tile(folder,key,resources)
        a,b=before[1],after[1]
        assert before[2]==after[2] and np.array_equal(a[:,:,3],b[:,:,3])
        # Register occupied-bit changes using the original random sequence.
        # Detect a seemingly harmless new opening as well as cleared roots.
        test=hitboxes(key,after[0])
        mismatch=[]
        def compare(k,x,z,original):
            if test(x,z)!=original:mismatch.append([k,float(x),float(z),original])
        first=candidates(key,*before,compare)
        second=candidates(key,*after,hold=True)
        assert (len(first),sum(len(e)==14 for e in first))==expected
        assert mismatch==([[55,542.2606201171875,1602.0689697265625,True]] if key=='3,11' else []),('new occupied transition',key,mismatch)
        assert first==second,('shifted planted sequence',key,len(first),len(second))
        summary[key]=dict(primary=expected[0],sapling=expected[1],preservedExclusions=[m[0]for m in mismatch])
    return summary

if __name__=='__main__':
    if not __debug__:raise RuntimeError('Enable assertions')
    cli=argparse.ArgumentParser()
    cli.add_argument('--assets',type=Path,default=live)
    cli.add_argument('--resources',type=Path,default=live)
    opt=cli.parse_args()
    print(json.dumps(verify(opt.assets,opt.resources),indent=2))
