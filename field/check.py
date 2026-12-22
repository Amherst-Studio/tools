"""Read-only Wildwood school approach and release-scope ledger, from project root.
Use the alignment environment, Node >=22.15 and Homebrew liblz4 on the Mac.
The normal mode requires an integrated pack. --control audits the named previous
release itself for reproducibility and cannot pass a candidate as a control.
"""
from pathlib import Path
from collections import Counter
from hashlib import sha256
import argparse, base64, ctypes, hashlib, json, os, shutil, struct, subprocess, sys, zlib
import numpy as np
import shapely as sh

if not __debug__:
    raise RuntimeError('Enable assertions')
base = Path('.source-versions/wildwood-release-02')
assets = Path('Unity/Assets')
stream = Path('StreamingAssets')
prior = base/assets
manifest = (base/'version.json').read_bytes()
assert sha256(manifest).hexdigest() == 'b54dc522932379892e1dd91e8589ff33dcd55a4dcae49849bc5a2b1e992036dc'
frozen = json.loads(manifest)['files']
origin = [155.9,253.65]
a = -.675
rotation = np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
def uv(points):
    return (np.asarray(points)-origin)@rotation

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def reference(key):
    expected = frozen[str(assets/key)][1]
    assert digest(prior/key)==expected,('damaged control',key)
    return expected

def num(blob,i,fmt):
    return struct.unpack_from('>'+fmt,blob,i)

def compiled(app, directory):
    # UnityFS layout used by scripts/daybreak/verify_daybreak.py. Decode only
    # the overlapping resources.assets blocks in RAM, no extracted files.
    lib=ctypes.CDLL('/opt/homebrew/opt/lz4/lib/liblz4.dylib')
    def unzip(src,n,mode):
        if mode==0:
            assert len(src)==n
            return src
        assert 0<n<=2**24 and mode in (2,3)
        out=ctypes.create_string_buffer(n)
        assert lib.LZ4_decompress_safe(src,out,len(src),n)==n
        return out.raw
    with (app/'data.unity3d').open('rb') as f:
        h=f.read(96)
        assert h[:8]==b'UnityFS\x00' and num(h,8,'I')[0]==9
        loc=h.index(0,h.index(0,12)+1)+1
        total,c,n,flags=num(h,loc,'QIII')
        assert total==f.seek(0,2) and flags==0x243
        f.seek((loc+35)&~15)
        info=unzip(f.read(c),n,flags&63)
        start=(f.tell()+15)&~15
        blocks=num(info,16,'I')[0]
        p=20+18*blocks
        count=num(info,p,'I')[0]
        p+=4
        table={}
        for _ in range(count):
            offset,n,_=num(info,p,'QQI')
            q=info.index(0,p+20)
            table[info[p+20:q].decode()]=(offset,n)
            p=q+1
        assert p==len(info)
        head,length=table['resources.assets']
        assert 0<length<2**30
        resources=bytearray()
        pos=0
        for i in range(blocks):
            n,c,flags,rel=num(info,20+18*i,'IIHQ')
            if pos+n>head and pos<head+length:
                assert start+rel+c<=total
                f.seek(start+rel)
                b=unzip(f.read(c),n,flags&63)
                resources.extend(b[max(0,head-pos):min(n,head+length-pos)])
            pos+=n
        assert len(resources)==length
    out={}
    # Compare every geometry, route and actor TextAsset, including nested
    # vehicle meshes and poses. The bundle stores bare stems for these files.
    for item in sorted((directory/'Resources').rglob('*')):
        if item.suffix not in ('.bytes','.json'):continue
        key=item.stem
        assert key not in out,('ambiguous asset stem',key)
        src=item.read_bytes()
        header=struct.pack('<I',len(key))+key.encode()+b'\x00'*(-len(key)%4)+struct.pack('<I',len(src))
        marker=header+src[:64]
        at=resources.find(marker)
        assert at>=0 and resources.find(marker,at+1)==-1,('missing/duplicate',key)
        at+=len(header)
        assert resources[at:at+len(src)]==src,('signed data mismatch',key)
        out[key]=sha256(src).hexdigest()
    code=(app/'Managed/Assembly-CSharp.dll').read_bytes()
    names=['A day at Puffer’s','School days','West on Route 9','Still waters','Home again']
    assert all(name.encode('utf-16-le') in code for name in names),'missing chapter text in compiled player'
    return dict(embeddedBytes=out,compiledChapterText=names)

# Expose the two existing private mesh writers in memory. No authoring,
# atlas writes or intercepted data. Never call schoolRoute() or the packer.
replay = r"""
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {existsSync} from 'node:fs'
const paths=process.argv.slice(1)
const src=(path,part)=>pathToFileURL(resolve(path,part)).href
const files=new Set(paths.map(path=>src(path,'scripts/schoolpath.mjs')))
registerHooks({load(url,ctx,next){
 const m=next(url,ctx)
 if(files.has(url))return {...m, source:String(m.source)+'\nexport {sign as drawSign, ribbon as drawRibbon}'}
 return m
}})
async function collect(path){
 const get=name=>import(src(path,name))
 const {Model}=await get('src/models.js')
 const {drawSign,drawRibbon,assemblies}=await get('scripts/schoolpath.mjs')
 const {segments}=await get('scripts/schoolpath-plan.mjs')
 const {schoolFrame}=await get('scripts/school-sites.mjs')
 const {westWalk}=await get('scripts/wildwood/connector.mjs')
 const frame=schoolFrame('wild'), parts={}
 function emit(k,m){
   if(!m.pos.length||m.pos.length!==m.col.length)throw Error('Malformed '+k)
   parts[k]=Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer).toString('base64')
 }
 for(const key of ['maple','hall']){
   const tiles={}
   drawRibbon(([x,z])=>{
     const id=[Math.floor(x/144),Math.floor(z/144)].join()
     return (tiles[id]??=new Model()).frame()
   },...segments.find(s=>s[0]===key))
   if(tiles['0,2'])emit(key,tiles['0,2'])
 }
 for(const id of [10,11]){
   const m=new Model()
   drawSign(m,...assemblies[id])
   emit('sign'+id,m)
 }
 emit('walk',westWalk(new Model(),frame))
 const shrubs='scripts/wildwood/shrubs.mjs'
 const bushes=existsSync(resolve(path,shrubs))?(await get(shrubs)).westShrubs(frame):[]
 return {parts,assemblies,bushes}
}
const result=[]
for(const path of paths)result.push(await collect(path))
process.stdout.write(JSON.stringify(result))
"""

def unpack(mesh):
    pairs=np.frombuffer(mesh,'<f4').reshape(2,-1,3,3).swapaxes(0,1)
    assert np.isfinite(pairs).all()
    return [t.tobytes() for t in pairs]

def triangles(faces):
    return np.frombuffer(b''.join(faces),'<f4').reshape(-1,2,3,3)

def bounds(p):
    return np.round([p.min(0),p.max(0)],5).tolist()

def describe(faces):
    if not faces:return {'faces':0}
    t=triangles(faces)
    tags=t[:,1,0,0]
    pos=t[:,0].reshape(-1,3).astype(float)
    keys=Counter(str(int(k)) if k<0 else 'vertexRGB' for k in tags)
    return dict(faces=len(t),materials=dict(keys),xyz=bounds(pos),uv=bounds(uv(pos[:,[0,2]])))

def cell(blob,n):
    d=zlib.decompressobj()
    raw=d.decompress(blob)+d.flush()
    assert d.eof and not d.unused_data and len(raw)==n
    j=int.from_bytes(raw[:4],'little')+4
    k=j+288**2*4
    assert 4<j<k<len(raw) and (n-k)%72==0
    return json.loads(raw[4:j]),raw[j:k],unpack(raw[k:])

def strip(faces,pieces):
    # Remove one exact contiguous occurrence of every declared component.
    # Each triangle retains its vertex order and all three material triplets.
    matches=[]
    for name,part in pieces.items():
        starts=[i for i,f in enumerate(faces) if f==part[0] and faces[i:i+len(part)]==part]
        assert len(starts)==1,('component count',name,len(starts))
        matches.append((starts[0],starts[0]+len(part)))
    keep=[]
    cursor=0
    for i,j in sorted(matches):
        assert cursor<=i
        keep.extend(faces[cursor:i])
        cursor=j
    return keep+faces[cursor:]

def delta(old,new):
    a,b=Counter(old),Counter(new)
    return dict(retained=sum((a&b).values()),removed=describe(list((a-b).elements())),added=describe(list((b-a).elements())))

def get_pieces(directory):
    env={k:v for k,v in os.environ.items() if k!='AMHERST_GRADE_INPUT'}
    if (shutil.which('node') or '').startswith('/Applications/ChatGPT.app/'):
        env['PATH']='/opt/homebrew/bin:'+env['PATH']
    result=json.loads(subprocess.check_output(['node','--input-type=module','-e',replay, str(base),str(directory)],env=env))
    for r in result:
        r['parts']={k:unpack(base64.b64decode(v,validate=True)) for k,v in r['parts'].items()}
    return result


def surfaces(part):
    if not part:return sh.Polygon()
    t=triangles(part)
    floor=t[np.isin(t[:,1,0,0],[-30,-32]),0]
    assert len(floor)
    tris=sh.polygons(uv(floor[:,:,[0,2]]))
    area=sh.union_all(tris)
    assert sh.area(tris).sum()-area.area<.00005,'intersecting faces within an approach'
    return area

def survey_check(parts,control):
    # Decode the historical survey independently of the westRing JS function.
    sys.path.insert(0,'scripts')
    from amherst_2009 import read
    from shapely.affinity import translate
    survey=next(g for i,t,g in read('SWALK',(19,462,250,186)) if i==7330 and t=='BITUMINOUS')
    shape=translate(sh.transform(survey,uv),.7124,-.5714)
    end=max(v for u,v in sh.get_coordinates(shape) if -89.2<u<-89.075 and 14.85<v<14.92)
    cut=shape.intersection(sh.box(-180,-34,-50,end))
    ring=sh.get_coordinates(cut).round(5)[:-1]
    assert len(ring)==194
    survey=sh.Polygon(ring)
    assert survey.is_valid and abs(survey.area-184.52474)<.0002
    walk=surfaces(parts['walk'])
    maple=surfaces(parts.get('maple'))
    hall=surfaces(parts['hall'])
    legacy=hall.union(maple)
    missing=survey.difference(walk.union(legacy))
    zone=sh.box(-66.625,-9.31,-66.55,-6.17)
    overlap=walk.intersection(legacy).area
    fork=maple.intersection(hall).area
    shared=walk.boundary.intersection(hall.boundary).length
    # Only two tie-ins are authored. Reconstruct them from independent
    # TOA09 vertices to retain the whole 14-point curb and pad margins.
    x,y=ring[53:55]
    lip=x+(y-x)*(-6.18-x[1])/(y[1]-x[1])
    tip=[[-117.587466843,-25.842081311],[-118.710864913,-23.878487214]]
    target=sh.Polygon([*ring[:54],lip,[-66.62,-6.18],[-66.62,-9.30],*ring[55:127],*tip,*ring[139:]])
    assert target.is_valid and abs(target.area-190.661493)<.00002
    off=walk.difference(survey)
    if control:
        assert abs(missing.area-77.72026)<.001
        assert abs(overlap-21.30185)<.001 and abs(fork-2.69976)<.001
    else:
        assert maple.is_empty and not hall.is_empty
        assert walk.geom_type=='Polygon' and walk.is_valid
        assert overlap<1e-6 and fork<1e-6,(overlap,fork)
        assert missing.difference(zone).area<.002 and missing.area<.115,(missing.area,missing.bounds)
        assert abs(shared-1.98003)<.0001,('detached hall',shared)
        assert walk.symmetric_difference(target).area<.002,'walk outside registered edges and tie-ins'
        assert abs(off.area-6.24390)<.002,('beyond survey',off.area)
        assert abs(missing.area-.10724)<.002
    return dict(surveyM2=survey.area,walkM2=walk.area,uncoveredM2=missing.area,
                uncoveredAwayFromConcreteM2=missing.difference(zone).area,
                outsideSurveyM2=off.area,crossingTieM2=off.intersection(sh.box(-120,-27,-113,-22)).area,
                concreteTieM2=off.intersection(sh.box(-69,-10,-66,-8)).area,overlapM2=overlap,forkOverlapM2=fork,sharedHallEdgeM=shared)

def shrubs(before,after,extra,control):
    assert before[1:]==after[1:],'collision, mission or label metadata changed'
    assert before[0]+extra==after[0],'unexpected changes in original or new plant, car or prop transforms'
    if control:
        assert not extra
        return []
    assert len(extra)==9
    result=[]
    for i,center in enumerate([[-88.53491,-4.44305],[-70.62649,-3.56992],[-66.04571,-4.37325]]):
        pack=extra[3*i:3*i+3]
        assert sorted(t[0] for t in pack)==[6,7,8]
        offsets=uv([[t[1],t[3]]for t in pack])
        assert np.linalg.norm(offsets[0]-center)<.01
        assert np.max(np.linalg.norm(offsets-center,axis=1))<.6
        for row in pack:
            assert len(row)==10 and 0<=row[1]<144 and 288<=row[3]<432 and row[8:]==[0,1]
            assert 2.5<row[2]<5 and min(row[5:8])>.04 and max(row[5:8])<.24
        result.append(dict(centerUV=center,sprays=len(pack),tags=[t[0] for t in pack]))
    return result

def walk_pages(folder):
    with (folder/'walks.bin').open('rb') as f:
        magic,n=struct.unpack('<4sI',f.read(8))
        assert magic==b'WKS1' and n==889
        index=[struct.unpack('<hhII',f.read(12)) for _ in range(n)]
        pages={}
        for i,j,offset,size in index:
            key=f'{i},{j}'
            assert f.tell()==offset and key not in pages and size>0
            pages[key]=f.read(size)
            assert len(pages[key])==size
        assert not f.read(1)
    return pages

def walks(old,new,control):
    a,b=walk_pages(old),walk_pages(new)
    assert list(a)==list(b)
    result={}
    for k,page in a.items():
        if b[k]==page:continue
        assert k in ('0,1','0,2'),('unexpected walk page change',k)
        x,y=map(int,k.split(','))
        def dec(p):return np.frombuffer(zlib.decompress(p,-15),'u1').reshape(290,290,4)
        p,q=dec(page),dec(b[k])
        changed=np.sum(p!=q,axis=(0,1)).tolist()
        iy,ix=np.where(p[:,:,1]!=q[:,:,1])
        assert changed==[0,len(ix),0,0] and len(ix),('non-verge data changed',changed)
        coords=uv(np.stack([144*x+(ix-.5)/2,144*y+(iy-.5)/2],axis=1))
        assert np.all(coords>[-121,-28]) and np.all(coords<[-55,25]),bounds(coords)
        result[k]=dict(changedRGBA=changed,extentUV=bounds(coords))
    assert (not result if control else '0,2' in result)
    return result

def world_check(old,new,models,control):
    a,b=[json.loads((d/'index.bin').read_bytes()) for d in [old,new]]
    assert list(a)==list(b) and len(a)==32700
    changes=[]
    originals=models[0]['parts']
    proposed=models[1]['parts']
    assert not models[0]['bushes']
    assert {name:len(part) for name,part in originals.items()}==dict(maple=320,hall=785,sign10=416,sign11=416,walk=1061)
    assert set(proposed)==(set(originals) if control else set(originals)-{'maple'})
    A,B=[v['assemblies'] for v in models]
    assert len(A)==len(B)==15 and A[:10]+A[12:]==B[:10]+B[12:]
    if not control:
        assert B[10]==[36.87,305.36,*A[10][2:]] and B[11]==A[11]
    with (old/'world.bin').open('rb') as f,(new/'world.bin').open('rb') as g:
        for key,(start,n,total) in a.items():
            off,m,size=b[key]
            assert start==f.tell() and off==g.tell() and min(n,m,size,total)>0
            u,v=f.read(n),g.read(m)
            assert len(u)==n and len(v)==m
            if u!=v or size!=total:changes.append(key)
            if key!='0,2':
                assert u==v and total==size,('unrelated cell',key)
                continue
            prev,ground,faces=cell(u,total)
            cur,other,live=cell(v,size)
            assert ground==other,'changed world ground or NOAA classes'
            groups=shrubs(prev,cur,models[1]['bushes'],control)
            rest=strip(faces,originals)
            assert len(rest)==965 and strip(live,proposed)==rest,'unrelated faces changed or reordered'
            ledgers={name:delta(component,proposed.get(name,[])) for name,component in originals.items()}
            if not control:
                for name,box in [('hall',[-94,-10,-87,28]),('maple',[-120,-27,-82,-5]),('walk',[-120,-26,-65,16])]:
                    for k in ('removed','added'):
                        part=ledgers[name][k]
                        if part['faces']:
                            lo,hi=part['uv']
                            assert np.all(np.array(lo)>=box[:2]) and np.all(np.array(hi)<=box[2:]),(name,k,lo,hi)
                for i in (10,11):
                    post=proposed['sign'+str(i)]
                    p=triangles(post)
                    assert np.count_nonzero(p[:,1,0,0]==-29)==9
                    points=p[:,0].reshape(-1,3)
                    x,z=B[i][:2]
                    assert np.max(np.linalg.norm(points[:,[0,2]]-[x,z],axis=1))<.40
            assert len(faces)==3963
            report=dict(originalFaces=len(faces),liveFaces=len(live),unrelatedFacesIdentical=len(rest),
                        retainedInChangedComponents=sum(d['retained'] for d in ledgers.values()),
                        originalInstances=len(prev[0]),retainedSolids=len(prev[1]),shrubs=groups,
                        perComponent=ledgers,signRecords=B[10:12])
        assert not f.read(1) and not g.read(1)
    assert changes==([] if control else ['0,2'])
    return dict(identicalCells=len(a)-len(changes),changedCells=changes,west=report,
                survey=survey_check(proposed,control),walkPages=walks(old,new,control))

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--player',type=Path)
    cli.add_argument('--control',action='store_true')
    args=cli.parse_args()
    root=base if args.control else Path('.')
    live=root/assets
    app=None
    if args.player:
        assert args.player.resolve().is_relative_to(Path.cwd()) and args.player.suffix=='.app'
        subprocess.run(['codesign','--verify','--deep','--strict',args.player],check=True)
        app=args.player/'Contents/Resources/Data'
    def files(d):return {p.relative_to(d)for p in (d/stream).rglob('*')if p.is_file() and p.suffix!='.meta'}
    paths=files(prior)
    assert files(live)==paths
    if app:assert files(app)==paths
    changed=[]
    for f in sorted(paths):
        original=reference(f)
        actual=original if args.control else digest(live/f)
        if app:assert digest(app/f)==actual,('app mismatch',f)
        if original!=actual:changed.append(str(f))
    allowed={'StreamingAssets/Amherst/'+f+'.bin' for f in ('walks','world','index')}
    assert (not changed if args.control else set(changed)-{'StreamingAssets/Credits.txt'}==allowed),changed
    # Freeze all previous Resources, including textures, authoring metadata,
    # facade and roof geometry, apart from the four reviewed visual inputs.
    def resources(d):
        return {p.relative_to(d) for p in (d/'Resources').rglob('*') if p.is_file()}
    expected={Path(k).relative_to(assets) for k in frozen if k.startswith('Unity/Assets/Resources/')}
    assert resources(prior)==expected
    additions={Path('Resources')/(f+suffix) for f in ('FieldLines.bytes','FilteredBrush.asset','FilteredPaint.mat') for suffix in ('','.meta')}
    permitted={Path('Resources')/f for f in ('CurbMargins.bytes','DistantStreets.jpg','GroundMix.shader','MarketGlass.shader')}
    target=expected if args.control else expected|additions
    names=resources(live)
    assert names==target,('resource inventory',names^target)
    edits={p for p in expected if digest(live/p)!=frozen[str(assets/p)][1]}
    assert not (edits-(set() if args.control else permitted)),('unreviewed resource changes',edits-permitted)
    protected={}
    for name in ('Amherst/Journeys.cs','Amherst/Homecoming.cs','Amherst/RegistrationCheck.cs','Amherst/Menus.cs','Resources/Places.bytes','Resources/SchoolDistance.bytes'):
        tag=reference(name)
        # Permit exactly the extracted speed function and its two callers.
        # The previous school test divided by obsolete movement speeds.
        checkedSource=(prior/name).read_bytes()
        if not args.control and name=='Amherst/Homecoming.cs':
            anchor=b'        void Walk(float dt,float forward,float strafe){'
            definition=(b'        // Keep the 5 cm school-route sampler in lockstep with normal movement.\n'
                        b'        static float FootSpeed(bool running)=>running?3.95f:1.63f;\n')
            assert checkedSource.count(anchor)==checkedSource.count(b'dt*(running?3.95f:1.63f)')==1
            checkedSource=checkedSource.replace(anchor,definition+anchor).replace(b'dt*(running?3.95f:1.63f)',b'dt*FootSpeed(running)')
        if not args.control and name=='Amherst/RegistrationCheck.cs':
            original=b'Walk(.05f/(running?5.75f:2.85f),1,0);'
            assert checkedSource.count(original)==1
            checkedSource=checkedSource.replace(original,b'Walk(.05f/FootSpeed(running),1,0);')
        assert checkedSource==(live/name).read_bytes(),('unexpected mission, UI or campus change',name)
        protected[name]=dict(previous=tag,current=sha256(checkedSource).hexdigest())
    controlFiles=['scripts/schoolpath.mjs','scripts/schoolpath-plan.mjs','scripts/wildwood/connector.mjs','src/models.js']
    for path in controlFiles:
        assert digest(base/path)==frozen[path][1],path
    assert digest(root/'scripts/schoolpath-plan.mjs')==frozen['scripts/schoolpath-plan.mjs'][1]
    models=get_pieces(root)
    result=world_check(prior/stream/'Amherst',(app or live)/stream/'Amherst',models,args.control)
    return dict(mode='historical control' if args.control else 'field candidate',baseline=base.name,
                player=str(args.player) if app else None,verifiedStreamingFiles=len(paths),
                unchangedResources=len(expected)-len(edits),changedResources=sorted(map(str,edits)),
                addedResources=sorted(map(str,names-expected)),changedStreamingFiles=changed,protectedSources=protected,
                routeSHA256=reference(stream/'Amherst/routes.bin'),
                signedPayloads=compiled(app,live) if app else None,**result)
if __name__=='__main__':
    print(json.dumps(run(),indent=2,allow_nan=False))
