"""Read-only Wildwood raised crossing and release-scope ledger, from project root.
Use the alignment environment, Node >=22.15 and Homebrew liblz4/jpeg-turbo.
The normal mode requires the integrated pack and refreshed distant atlas.
--pack checks the new packed approach before the native atlas survey.
--control checks the previous release itself. --player verifies a signed app
against the selected release and compares each embedded binary/JSON asset.
"""
from pathlib import Path
from collections import Counter
from hashlib import sha256
import argparse, base64, ctypes, hashlib, json, os, shutil, struct, subprocess, sys, zlib
import numpy as np
import shapely as sh

if not __debug__:
    raise RuntimeError('Enable assertions')
base = Path('.source-versions/schoolyard-release-01')
assets = Path('Unity/Assets')
stream = Path('StreamingAssets')
prior = base/assets
manifest = (base/'version.json').read_bytes()
assert sha256(manifest).hexdigest() == '983c745a0bd181b6e48ea99fb7e1fb31457e2ad9f80da453ed0e62d6d82e721a'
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
 for(const key of ['driveway','hall']){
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
    result=[]
    # Isolate each module cache and grade. A shared node process could read
    # the revised height override while replaying old survey and signs.
    for path in (base,directory):
        env['AMHERST_GRADE_INPUT']=str((path/assets/stream/'Amherst/grading.bin').resolve())
        result.extend(json.loads(subprocess.check_output(['node','--input-type=module','-e',replay,str(path)],env=env)))
    for r in result:
        r['parts']={k:unpack(base64.b64decode(v,validate=True)) for k,v in r['parts'].items()}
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

def decode(data):
    def unique(items):
        values=dict(items)
        assert len(values)==len(items),'duplicate JSON key'
        return values
    return json.loads(data,object_pairs_hook=unique)

def table(old,new,control):
    # The height grid is immutable. Only ten already specified absolute
    # elevations can be appended to the node override list. Byte-check the
    # surrounding bridge, tunnel and wedge data too.
    before=(old/'overpasses.bin').read_bytes()
    after=(new/'overpasses.bin').read_bytes()
    ref=decode(before)['vertices']
    assert len(ref)==269094
    if control:
        assert before==after
        return dict(originalOverrides=len(ref)//2,appended=[])
    path=Path('scripts/field/crossing/table.json')
    spec=decode(path.read_bytes())
    assert spec['id']=='MA-606229/33+64' and spec['nominalRiseM']==.0762
    assert spec['vertices']==[[x,z,h,52 if x==48 else 76]
        for z,row in zip([306,309],[[5.771,5.765,5.752,5.712,5.620],[5.708,5.7055,5.701,5.679,5.612]])
        for x,h in zip([36,39,42,45,48],row)]
    prev=set(ref[::2])
    extra=[]
    for x,z,h,lift in spec['vertices']:
        key=(x+10800)//3+11000*((z+9300)//3)
        assert key not in prev and key not in extra
        extra.extend([key,int(np.floor(1000*h+.5))+lift])
    start=before.index(b'"vertices":[')
    stop=before.index(b']',start)
    addition=(','.join(['',*map(str,extra)])).encode()
    assert after==before[:stop]+addition+before[stop:],'unexpected vertical curve or bridge changes'
    return dict(originalOverrides=len(ref)//2,appended=spec['vertices'],nominalCrestM=spec['nominalCrestM'])

def crossing(old,new,live,control):
    # The 0,2 cell contains only the crossing, the four warning stripes
    # and two chevrons. All other cells remain byte-for-byte identical.
    r=Path('Resources/RoadRules.json')
    road=decode((prior/r).read_bytes())
    prefs=decode((live/r).read_bytes())
    assert len(road['index'])==3596 and road['index'][2]==[0,2,3536,1872]
    at,end=3536,5408
    size=0 if control else 195
    with (old/'paint.bin').open('rb') as f,(new/'paint.bin').open('rb') as g:
        assert f.read(at)==g.read(at)
        legacy=f.read(end-at)
        assert sha256(legacy[:13*108]).hexdigest()=='b67aa3872b1095a518557bd81bcdc12a406dc0f173e248028982b1168f0fb761'
        cell=g.read(end-at+size)
        strip=cell[:13*(108 if control else 129)]
        if control:assert legacy==cell
        else:
            assert sha256(cell).hexdigest()=='7e23e0f83c5469c2ae3a7b59fc2947a650b64e708dcdf0ff056658e8a5907c51'
            assert sha256(strip).hexdigest()=='36a8cd2801312846ed6e0ffee00c2301371c3075625868672e2ad5660d326f9e'
        while chunk:=f.read(1024*1024):assert chunk==g.read(len(chunk)),'changed unrelated paint'
        assert not g.read(1) and f.tell()==4965138*13
        total=g.tell()
    road['index'][2][3]+=size
    for cell in road['index'][3:]:cell[2]+=size
    road['stats']['triangles']+=size//13
    assert road['profile'][808]==[0,1,0,[9.144,9.144,9.144,7.7,6,5.7]]
    if not control:road['profile'][808][3]=[9.144,9.144,8.5344,9.144,6,5.7]
    assert prefs==road and prefs['stats']['triangles']*13==total,'changed road rules or unrelated control records'
    if not control:
        assert digest(live/r)=='b5ad010e9d78dd2b40840e898ea47cd9c8e1cf05a3b70fa6683df22f0c082db7'
    pos=0
    seen=set()
    for i,j,off,n in prefs['index']:
        assert pos==off and n>0 and n%13==0 and (i,j) not in seen
        pos+=n
        seen.add((i,j))
    assert pos==total
    raw=np.frombuffer(strip,dtype='u1').reshape(-1,13)
    assert not raw[:,0].any()
    points=raw[:,1:].copy().view('<u2').reshape(-1,3,2).astype(float)/400+[-4,284]
    faces=sh.polygons(points)
    shape=sh.union_all(faces)
    overlap=float(sh.area(faces).sum()-shape.area)
    target=decode((base/'scripts/field/crossing/target.json').read_bytes())
    center=np.asarray(target['centerXZ'])
    axis=np.asarray(target['tangent'])
    samples=center+np.array([[-9.],[9.]])*axis
    bars=shape.intersection(sh.LineString(samples))
    count=len(sh.get_parts(bars))
    if control:assert count==11
    else:
        goal=sh.union_all(sh.polygons(target['railsThenBarsXZ']))
        assert count==7 and shape.geom_type=='Polygon' and len(shape.interiors)==6
        assert abs(overlap)<1e-6 and abs(shape.area-13.0094125)<1e-6
        assert np.all(abs(sh.length(sh.get_parts(bars))-.6096)<.005)
        assert shape.symmetric_difference(goal).area<.06
    return (shape,dict(cell=prefs['index'][2],retainedCells=len(seen)-1,
        profile808=prefs['profile'][808],crossingTriangles=len(raw),
        approachTriangles=prefs['index'][2][3]//13-len(raw),
        otherTrianglesIdentical=4965138-144,whiteAreaM2=shape.area,
        interiorBars=count,overlapM2=overlap,changedOffsetCount=3593 if size else 0))

def margins(path):
    data=path.read_bytes()
    assert data[:4]==b'VGE1'
    pos=4
    pages={}
    while pos<len(data):
        i,j,n=struct.unpack_from('<hhI',data,pos)
        pos+=8
        key=f'{i},{j}'
        assert key not in pages and pos+n<=len(data)
        pages[key]=data[pos:pos+n]
        pos+=n
    return pages

def margin_pixels(page):
    result=np.zeros([290*290,2],dtype='u1')
    stop=p=0
    while p<len(page):
        start,n=struct.unpack_from('<IH',page,p)
        p+=6
        assert n>0 and stop<=start and start+n<=len(result)
        stop=start+n
        result[start:stop]=np.frombuffer(page,'u1',2*n,p).reshape(n,2)
        p+=2*n
    assert p==len(page)
    return result.reshape(290,290,2)

def restored_samples():
    # Original asphalt retained at the west landing and the north mouth
    # of the east loop. Exact 0.5 m columns per row in the reviewed pack.
    east=[]
    for row,(start,n) in enumerate(((53.75,7),(51.25,3),(50.25,3),(49.25,4),
            (48.75,4),(47.75,5),(46.75,5),(46.25,5),(45.75,5),(45.75,4))):
        east.extend([start+i*.5,302.75+row*.5] for i in range(n))
    assert len(east)==45
    survey=decode((base/'scripts/wildwood/walk-west.json').read_bytes())
    road,=[r for r in survey['context']if r['id']==5 and r['layer']=='ROAD']
    boundary=sh.Polygon(road['ring'])
    points=sh.points(uv(east))
    assert sh.contains(boundary,points).all() and sh.distance(boundary.boundary,points).min()>2.29
    x,z=np.asarray(east+[[36.75,306.75],[36.75,307.25]]).T
    return (2*z-576).astype(int),(2*x).astype(int)

def bend_samples():
    # Reconstruct both profiles independently, at the exact global texel
    # centers. Both sides south of the crossing are unmasked in this strip.
    old=[[288,39,None],[292.4,38.04,None],[300,37.32,None],[302.5,37.10,55.5],
         [303,37.05,51.5],[305,36.96,47.8],[306.1,36.87,45.88],[306.68,36.83,45.39],
         [308.49,36.69,45.25],[309.12,36.52,45.21],[310,36.20,45.05],[314,35.8,44.6],
         [320,35.4,44.30],[322.9,35.63,44.77],[326,37.0,46.3],[330,40.05,None],
         [333,41.7,None],[335,42.5,None]]
    new=decode(Path('scripts/field/crossing/edges.json').read_bytes())['rows']
    assert new==old[:11]+[[314,35.8,44.89]]+old[12:15]+[
        [328,38.01,None],[330,39.23,None],[332,40.35,None],[333,40.85,None],[335,41.50,None]]
    z,x=np.mgrid[0:288,0:288]*.5+.25
    z+=288
    def paved(rows):
        source=np.asarray(rows,dtype=float)
        west,east=[np.interp(z,source[:,0],side)for side in source[:,1:].T]
        return (x>=west)&(np.isnan(east)|(x<=east))&(z>=310)&(z<335)
    a,b=paved(old),paved(new)
    extra=b&~a
    assert not (a&~b).any() and extra.sum()==30
    assert (extra&(x==44.75)).sum()==6 and (extra&(z>327)).sum()==24
    return np.where(extra)

def walks(old,new,live,control,models):
    a,b=walk_pages(old),walk_pages(new)
    u,v=[margins(root/'Resources/CurbMargins.bytes') for root in (prior,live)]
    assert list(a)==list(b) and list(u)==list(v)
    for prev,cur in ((a,b),(u,v)):
        changed=[k for k in prev if prev[k]!=cur[k]]
        assert changed==([] if control else ['0,2']),('unexpected walk page changes',changed)
    def page(p):
        d=zlib.decompressobj(-15)
        raw=d.decompress(p['0,2'])+d.flush()
        assert d.eof and not d.unused_data
        return np.frombuffer(raw,'u1').reshape(290,290,4)
    p,q=page(a),page(b)
    for mask,w,record in [(u,p,models[0]),(v,q,models[1])]:
        assert np.array_equal(margin_pixels(mask['0,2']),w[:,:,:2])
        # Compare every local occupation bit with pavement in the exact
        # triangles that passed strip(). Adjacent planters are outside this box.
        y,x=np.mgrid[0:290,0:290]*.5-.25
        y+=288
        region=(x>=31)&(x<=51)&(y>=303)&(y<=311)
        pieces=record['parts']
        t=triangles(pieces['driveway']+pieces['walk'])
        floor=t[np.isin(t[:,1,0,0],[-6,-28,-32]),0]
        surface=sh.union_all(sh.polygons(floor[:,:,[0,2]]))
        occupied=sh.distance(sh.points(x[region],y[region]),surface)<.74
        misses=(w[:,:,1][region]&1)!=occupied
        assert not misses.any(),('mismatched planting protection',int(misses.sum()))
    assert np.array_equal(p[:,:,[0,2,3]],q[:,:,[0,2,3]])
    assert np.array_equal(p[:,:,1]&254,q[:,:,1]&254)
    changed=p[:,:,1]!=q[:,:,1]
    assert np.all(region[changed])
    assert changed.sum()==(0 if control else 71)
    assert (q[:,:,1][changed]&1).all()
    clearances=[]
    if not control:
        j,i=restored_samples()
        assert not (q[j+1,i+1,1]&254).any(),'restored asphalt under marked grass'
        j,i=bend_samples()
        assert not q[j+1,i+1,1].any(),'unexpected planting mask in fitted bend'
        rows=decode(Path('scripts/field/crossing/edges.json').read_bytes())['rows']
        for i,(east,south,*_) in enumerate(models[1]['assemblies'][10:12]):
            point=sh.Point(east,south)
            edge=sh.LineString([(row[i+1],row[0])for row in rows if row[i+1] is not None])
            # The ground collar is the widest point below the sign panel.
            walkGap,driveGap=[item.distance(point)-.086 for item in (surface,edge)]
            assert min(walkGap,driveGap)>.5
            r,c=int((south-288)*2)+1,int(east*2)+1
            assert q[r,c,1]&1,'post center not in protected no-trunk sample'
            clearances.append(dict(xz=[east,south],walkGapM=walkGap,driveGapM=driveGap))
    return dict(walkPages=len(a),marginPages=len(u),checkedMaskSamples=int(region.sum()),
                collarClearances=clearances,
                occupancyGains=int(((q[:,:,1]&1)*changed).sum()),occupancyLosses=int(((p[:,:,1]&1)*changed).sum()))


def floor(part):
    t=triangles(part)
    k=np.isin(t[:,1,0,0],[-28,-6,-32])
    parts=sh.polygons(t[k,0][:,:,[0,2]])
    outline=sh.union_all(parts)
    assert outline.is_valid and abs(sh.area(parts).sum()-outline.area)<1e-6
    return outline

def joints(parts,paint,control):
    driveway=parts['driveway']
    original=floor(driveway[:99])
    east=floor(parts['walk'])
    handoff=driveway[99:]
    ramp=floor(handoff)
    assert original.intersection(ramp).area<1e-6 and east.intersection(ramp).area<1e-6
    ties=[ramp.boundary.intersection(side.boundary).length for side in (original,east)]
    gap=paint.distance(ramp)
    overlap=ramp.intersection(paint).area
    if control:
        assert len(handoff)==20 and overlap>.05
        return dict(sharedEdgesM=ties,overlapWithPaintM2=overlap)
    assert gap>.042 and gap<.048 and overlap==0
    assert len(ramp.geoms)==2 and all(not part.interiors for part in ramp.geoms)
    assert abs(ramp.area-15.07444)<.0001 and abs(sum(ties)-4.26233)<.0001
    assert min(ties)>1.99
    t=triangles(handoff)
    assert set(t[t[:,1,0,0]<0,1,0,0])=={-6,-28,-32}
    pos=t[:,0].astype(float)
    assert sh.box(33,304.9,48.4,309.3).covers(sh.multipoints(pos[:,:,[0,2]].reshape(-1,2)))
    # Check that both panels, the individual truncated castings and every
    # upper face pitch are present in the actual world cell. Omit collars and
    # vertical skirts by retaining only faces entirely within panel bounds.
    layout=decode((base/'scripts/field/crossing/target.json').read_bytes())
    matrix=np.array([layout['tangent'],layout['normal']]).T
    u,v=((pos[:,:,[0,2]]-layout['centerXZ'])@matrix).transpose(2,0,1)
    plates=[]
    for side,n,span in [(-1,34,7*.3048-.1),(1,35,7.1*.3048-.1)]:
        s=u*side-(layout['lengthM']/2+.045)
        keep=(s.min(1)>.0549)&(s.max(1)<.6647)&(np.abs(v).max(1)<span/2+.0001)
        assert np.all((t[keep,1]>=0)&(t[keep,1]<=1))
        panels=np.stack([s[keep],v[keep]],axis=-1)
        assert np.max(np.abs(panels.min((0,1))-[.055,-span/2]))<.00005
        assert np.max(np.abs(panels.max((0,1))-[.6646,span/2]))<.00005
        pitch=.0254*2.3
        centers=np.array([.055+.6096/2,0.])
        # Each cap has six vertices, each most of a radius from the same
        # grid point. Four triangles form its fan. Verify the sidewalls too.
        local=panels-centers
        mid=np.mean(local,axis=1)/pitch
        offset=np.array([4.5,(n-1)*.5])
        indexes=np.rint(mid+offset).astype(int)
        expected=(indexes-offset)*pitch
        radius=np.linalg.norm(local-expected[:,None,:],axis=2)
        narrow=.0254*1.25/2*.55
        broad=.0254*1.25/2
        roof=(abs(radius-narrow)<.00004).all(1)
        sides=((abs(radius-broad)<.00004)|(abs(radius-narrow)<.00004)).all(1)&~roof
        for select,count in [(roof,4),(sides,12)]:
            found=Counter(map(tuple,indexes[select]))
            assert found=={(i,j):count for i in range(10) for j in range(n)},(side,count,len(found))
        plates.append(dict(side=side,faces=int(keep.sum()),rows=10,columns=n,castings=n*10))
    return dict(sharedEdgesM=ties,landingAreaM2=ramp.area,minimumPaintGapM=gap,
                overlapWithPaintM2=overlap,panels=plates)

def interior_lane(key):
    # Use the current registered path, distinct from the Schoolyard replay.
    # At each 0.5 m sample center, interpolate the width perpendicular to
    # its segment. Check every center at least half a diagonal inside an edge.
    road=decode((assets/stream/'Amherst/routes.bin').read_bytes())['roads'][808]
    width=decode((assets/'Resources/RoadRules.json').read_bytes())['profile'][808][3]
    path=np.asarray(road[2]).reshape(-1,2)
    z,x=np.mgrid[0:288,0:288]*.5+.25
    z+=144*int(key[-1])
    mask=np.zeros_like(z,dtype=bool)
    for i,(a,b) in enumerate(zip(path,path[1:])):
        dx,dz=b-a
        distance2=dx*dx+dz*dz
        r,s=x-a[0],z-a[1]
        t=(dx*r+dz*s)/distance2
        cross=abs(r*dz-s*dx)/np.sqrt(distance2)
        radius=.5*(width[i]+t*(width[i+1]-width[i]))
        mask|=(t>=0)&(t<=1)&(cross<=radius-.25*np.sqrt(2))
    assert mask.sum()=={'0,1':81,'0,2':2435}[key]
    return mask

def local_ground(old,new,control,key='0,2'):
    # The fitted road is rasterized before the narrow apron pass. Preserve
    # its antialiasing and the exact north socket across the z=288 seam.
    a,b=[np.frombuffer(row,'u1').reshape(288,288,4) for row in (old,new)]
    changes=np.any(a!=b,axis=2)
    if control:
        assert not changes.any()
        return dict(changed=0)
    expected={
        '0,1':(21,[[38.75,284.75],[40.75,287.75]],'bc04b48f30b3c482330e56fe80455a64660774ecfb6d046b4fbf91f9cccf4309'),
        '0,2':(1013,[[35.25,288.25],[55.75,337.25]],'22cd9f19db529a2b3a37e2e2eb3680aec7b4bed046a41b3861f82f38fb886234')
    }
    count,extent,reference=expected[key]
    assert np.array_equal(a[:,:,3],b[:,:,3]),'changed terrain classification'
    j,i=np.where(changes)
    coords=np.column_stack([i*.5+.25,j*.5+int(key[-1])*144+.25])
    assert len(i)==count and bounds(coords)==extent,(key,len(i),bounds(coords))
    actual=sha256(new).hexdigest()
    assert actual==reference,('unexpected paint, verge or tie RGB',key,actual)
    core=interior_lane(key)
    def misses(ground):
        color=ground[core,:3].astype(int)
        return int((np.abs(color-[89,86,101]).sum(1)>=39).sum())
    assert misses(b)==0,('off-pavement samples in 808',key)
    if key=='0,2':
        for x,z in [(36.75,306.25),(45.25,308.75),(45.25,309.25)]:
            assert np.array_equal(b[int(2*z-576),int(2*x),:3],[89,86,101]),'uncovered rail tip'
        # Reverse only the surveyed edge extensions. The frozen predecessor
        # missed 22 interior samples. The other eight follow the exposed edge.
        rows,cols=bend_samples()
        surf=b[rows,cols]
        assert np.all((82<=surf[:,0])&(surf[:,0]<=89)) and np.all(surf[:,1:]==[86,101,2])
        trial=b.copy()
        trial[rows,cols,:3]=[111,139,67]
        assert sha256(trial.tobytes()).hexdigest()=='257be76a958a0e54db3a481877a15755847f04554e358238a5f7d3f1ec9d0000'
        assert core[rows,cols].sum()==22 and misses(trial)==22
        # Reconstruct the reviewed three-tip pack in memory. Exclude any
        # accidental changes outside these two groups, even inside the apron.
        rows,cols=restored_samples()
        assert np.all(a[rows,cols]==[89,86,101,2])
        assert np.array_equal(a[rows,cols],b[rows,cols]),'asphalt restoration changed'
        trial[rows,cols,:3]=[111,139,67]
        assert sha256(trial.tobytes()).hexdigest()=='6f259b72047b5a0e0aab23cb556d0dcfe058635eabd0e8e44cf1a87860b1a810'
    return dict(changed=len(j),bounds=bounds(coords),channels=np.sum(a!=b,axis=(0,1)).tolist(),sha256=actual,
                lane808InteriorSamples=int(core.sum()),outsideAsphalt=misses(b))

def cell_check(u,total,v,size,models,paint,control):
    originals,proposed=[p['parts'] for p in models]
    assert {key:len(item) for key,item in originals.items()}==dict(
        driveway=119,hall=623,sign10=902,sign11=890,walk=1762)
    assert originals.keys()==proposed.keys()
    assert originals['hall']==proposed['hall']
    prev,ground,faces=cell(u,total)
    cur,other,live=cell(v,size)
    assert prev==cur and [len(row) for row in prev]==[18,9,0,4] and prev[3]==[808,809,2277,2808]
    assert models[0]['bushes']==models[1]['bushes'] and len(models[0]['bushes'])==9
    assert len(faces)==5142
    unaltered=strip(faces,originals)
    assert len(unaltered)==846 and strip(live,proposed)==unaltered,'unrelated face or ordering'
    a,b=[p['assemblies'] for p in models]
    assert len(a)==len(b)==15 and a[:10]+a[12:]==b[:10]+b[12:]
    if not control:
        assert [e[:2] for e in b[10:12]]==[[36.29,305.43],[46.05,309.92]]
    for k in (10,11):
        assert a[k][4:]==b[k][4:] and np.dot(a[k][2:4],b[k][2:4])>.97
        name='sign'+str(k)
        old=triangles(originals[name])
        new=triangles(proposed[name])
        assert np.max(np.linalg.norm(new[:,0][:,:,[0,2]]-b[k][:2],axis=2))<.40
        labels=[]
        for q in (old,new):
            plaque=q[q[:,1,0,0]==-29]
            assert len(plaque)==9
            labels.append(plaque[:,1])
        assert np.array_equal(*labels),'changed post lettering or symbols'
    for key,prefix in [('walk',1762),('driveway',99)]:
        p,q=[triangles(pieces[key][:prefix]).copy() for pieces in (originals,proposed)]
        dy=q[:,0,:,1]-p[:,0,:,1]
        assert dy.min()>-.0001 and dy.max()<.078
        moved=p[:,0][dy!=0][:,[0,2]]
        assert (moved>=[33,303]).all() and (moved<=[51,312]).all()
        p[:,0,:,1]=q[:,0,:,1]
        assert np.array_equal(p,q),'old path vertex changed horizontally or lost material'
    return dict(originalFaces=len(faces),liveFaces=len(live),unrelatedFacesIdentical=len(unaltered),
        retainedInstances=len(cur[0]),retainedSolids=len(cur[1]),linkedRoads=cur[3],
        assemblyRecords=b[10:12],channels=local_ground(ground,other,control),
        joints=joints(proposed,paint,control),
        perComponent={k:delta(v,proposed[k]) for k,v in originals.items()})

def world_check(old,new,models,paint,control):
    a,b=[decode((d/'index.bin').read_bytes()) for d in [old,new]]
    assert list(a)==list(b) and len(a)==32700
    changes=[]
    with (old/'world.bin').open('rb') as f,(new/'world.bin').open('rb') as g:
        for key,(start,n,total) in a.items():
            off,m,size=b[key]
            assert start==f.tell() and off==g.tell() and min(n,m,size,total)>0
            u,v=f.read(n),g.read(m)
            assert len(u)==n and len(v)==m
            if u!=v or size!=total:changes.append(key)
            if key=='0,1':
                first,orig,faces=cell(u,total)
                last,now,current=cell(v,size)
                assert faces==current and first==last and len(faces)==14277,'changed northern approach'
                north=dict(unchangedFaces=len(faces),retainedInstances=len(first[0]),
                           retainedSolids=len(first[1]),linkedRoads=first[3],
                           channels=local_ground(orig,now,control,key))
                continue
            if key!='0,2':
                assert u==v and total==size,('unrelated cell',key)
                continue
            report=cell_check(u,total,v,size,models,paint,control)
        assert not f.read(1) and not g.read(1)
    assert sorted(changes)==([] if control else ['0,1','0,2'])
    return dict(identicalCells=len(a)-len(changes),changedCells=changes,north=north,west=report)

def network(root,old,new,control):
    nodes=[28219,28380,28544]
    stations=[[42.65,292.4],[41.041,307.587],[40.2,322.9]]
    oldCoordinates=[[43.2,292.4],[43,307.9],[42.7,322.9]]
    if not control:
        registration=decode((root/'src/wildwood-drive-registration.json').read_bytes())
        assert registration['road']==808 and registration['way']==9058435
        assert registration['steps']==[a+b for a,b in zip(oldCoordinates,stations)]
        assert registration['fullWidthM']==[9.144,9.144,8.5344,9.144,6,5.7]
    native='native/data/routes.bin'
    assert digest(base/native)==frozen[native][1]
    result={}
    for kind,previous,current in [('runtime',old/'routes.bin',new/'routes.bin'),
                                  ('native',base/native,root/native)]:
        before=decode(previous.read_bytes())
        after=decode(current.read_bytes())
        road=before['roads'][808]
        assert road[:2]==['',0] and len(road[2])==12
        for i,(index,station) in enumerate(zip(nodes,stations)):
            point=before['nodes'][index]
            assert point[:2]==road[2][2*i+2:2*i+4]==oldCoordinates[i] and len(point)==4
            for neighbor in point[2:]:
                assert index in before['nodes'][neighbor][2:],'nonreciprocal link'
            if not control:
                point[:2]=station
                road[2][2*i+2:2*i+4]=station
        assert after==before,('unexpected route change',kind)
        if not control:
            expected={'native':'53438644c385ed2bd549c4eb11751f487ce711f83b069be51957686ca837a4e9',
                      'runtime':'36cff454286846640e2201806bde2fb07b122c92d0150a68442910a30e5ce12d'}
            assert digest(current)==expected[kind],('unexpected route encoding',kind)
        result[kind]=dict(roads=len(after['roads']),nodes=len(after['nodes']),stops=len(after['stops']),
                          road808=road,sha256=digest(current))
    return result

def protected(live,control):
    # Check all source files including input, profiles, vehicle handoff,
    # collisions, lighting, save, photo visits, cameras, route and simulation.
    expected={Path(k).relative_to(assets) for k in frozen if k.startswith('Unity/Assets/Amherst/')}
    def sources(folder):
        return {q.relative_to(folder)for q in (folder/'Amherst').rglob('*')if q.is_file()}
    assert len(expected)==190 and sources(prior)==expected
    new={Path('Amherst')/('Ramp'+task+'.cs')for task in ['Drive','Walk']} if not control else set()
    found=sources(live)
    assert all(path in found for path in new)
    assert found-{Path(str(path)+'.meta')for path in new}==expected|new,'unexpected scripts'
    test=Path('Amherst/PlayCheck.cs')
    for item in expected:
        original=reference(item)
        if item==test and not control:
            src=(prior/item).read_bytes()
            anchor=b'            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-westWalk")>=0){'
            addition=b"""            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-rampWalk")>=0){
                yield return WildwoodRampWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-rampDrive")>=0){
                yield return RampDrive();Application.Quit();yield break;
            }
"""
            assert src.count(anchor)==1 and (live/item).read_bytes()==src.replace(anchor,addition+anchor)
        else:
            assert digest(live/item)==original,('changed previous source',item)
    return dict(identicalRuntimeSources=95-int(not control),
                newTestSources={str(p):digest(live/p)for p in sorted(new)},
                testHooks=digest(live/test))

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--player',type=Path)
    cli.add_argument('--control',action='store_true')
    cli.add_argument('--pack',action='store_true')
    cli.add_argument('--westgate',action='store_true',help='Compare the frozen Westgate step to Schoolyard')
    args=cli.parse_args()
    if args.pack and (args.control or args.player):cli.error('--pack is for pre-atlas checks only')
    if args.westgate and (args.control or args.pack):cli.error('--westgate selects the frozen post-repair step')
    root=base if args.control else Path('.source-versions/westgate-release-01') if args.westgate else Path('.')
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
    allowed={'StreamingAssets/Amherst/'+f+'.bin' for f in ('walks','world','index','overpasses','paint','routes')}
    assert (not changed if args.control else set(changed)-{'StreamingAssets/Credits.txt'}==allowed),changed
    def resources(d):return {p.relative_to(d) for p in (d/'Resources').rglob('*') if p.is_file()}
    expected={Path(k).relative_to(assets) for k in frozen if k.startswith('Unity/Assets/Resources/')}
    assert resources(prior)==expected and len(expected)==315
    atlas=Path('Resources/DistantStreets.jpg')
    permitted={Path('Resources')/f for f in ('CurbMargins.bytes','RoadRules.json')}
    if not args.pack:permitted.add(atlas)
    names=resources(live)
    assert names==expected,('resource inventory',names^expected)
    edits={p for p in expected if digest(live/p)!=reference(p)}
    assert edits==(set() if args.control else permitted),('resource changes',edits)
    if atlas in edits:
        # Lossless DCT comparison outside the native capture window.
        tool=Path(os.getenv('JPEG_TURBO','/opt/homebrew/opt/jpeg-turbo'))/'bin/jpegtran'
        def untouched(file):
            return sha256(subprocess.check_output([tool,'-copy','none','-wipe','48x64+3664+3888',file])).digest()
        assert untouched(live/atlas)==untouched(prior/atlas),'unrelated distant street edits'
    source=protected(live,args.control)
    for key in ('schoolpath-plan.mjs','school-sites.mjs','field/stand.mjs','wildwood/connector.mjs',
                'wildwood/shrubs.mjs','wildwood/walk-west.json','field/crossing/target.json','graded-height.mjs'):
        name='scripts/'+key
        assert digest(root/name)==digest(base/name)==frozen[name][1],name
    for key in ('scripts/schoolpath.mjs','scripts/field/posts.json','src/models.js'):
        assert digest(base/key)==frozen[key][1],key
    old=prior/stream/'Amherst'
    new=(app or live)/stream/'Amherst'
    models=get_pieces(root)
    route=network(root,old,new,args.control)
    grade=table(old,new,args.control)
    paint,mark=crossing(old,new,live,args.control)
    world=world_check(old,new,models,paint,args.control)
    cover=walks(old,new,live,args.control,models)
    payload=compiled(app,live) if app else None
    if app:
        assert len(payload['embeddedBytes'])==56
        code=(app/'Managed/Assembly-CSharp.dll').read_bytes()
        for key in ('-rampWalk','-rampDrive'):
            assert (key.encode('utf-16-le') in code)==(not args.control),('signed player test hook',key)
    return dict(mode='historical control' if args.control else 'pre-atlas pack' if args.pack else 'ramp candidate',baseline=base.name,
                player=str(args.player) if app else None,verifiedStreamingFiles=len(paths),
                unchangedResources=len(expected)-len(edits),changedResources=sorted(map(str,edits)),
                changedStreamingFiles=changed,protectedSources=source,network=route,heightTable=grade,
                crossingPaint=mark,walkPages=cover,signedPayloads=payload,**world)
if __name__=='__main__':
    print(json.dumps(run(),indent=2,allow_nan=False))
