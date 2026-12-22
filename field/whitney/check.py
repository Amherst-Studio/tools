"""Read-only Harvard and North Whitney scope and signed-player check.

Run from the repository root with the alignment Python and assertions enabled.
--control audits only .source-versions/strong-release-01, optionally against
the corresponding signed app. --pack is for the current pre-atlas candidate.
The default mode checks the complete pack, optionally against --player.
--whitney audits only the frozen Whitney endpoint and optional signed app.
"""
from pathlib import Path
from collections import Counter
from hashlib import sha256
import argparse, base64, ctypes, hashlib, json, os, runpy, shutil, struct, subprocess, zlib
import numpy as np
import shapely as sh

if not __debug__:
    raise RuntimeError('Enable assertions')
base=Path('.source-versions/strong-release-01')
assets=Path('Unity/Assets')
stream=Path('StreamingAssets')
prior=base/assets
manifest=(base/'version.json').read_bytes()
assert sha256(manifest).hexdigest()=='5df4bfb0d650f343f9de874ef4d6639754ee2eb45103ed8c3a00e43691d16e53'
frozen=json.loads(manifest)['files']
key='4,7'

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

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
        # The imported streets atlas is a BC1 texture in a separate UnityFS
        # stream. A changed source JPEG alone cannot detect a stale player.
        marker=struct.pack('<I',14)+b'DistantStreets'+bytes(2)
        assert resources.count(marker)==1
        at=resources.index(marker)+len(marker)
        n=44739256
        assert struct.unpack_from('<7I',resources,at)==(1,8192,8192,n,0,10,14)
        page='resources.assets.resS'
        local,used,chars=struct.unpack_from('<QII',resources,at+92)
        assert used==n and chars==len(page) and resources[at+108:at+108+chars]==page.encode()
        offset,capacity=table[page]
        assert local+n<=capacity
        head=offset+local
        pos=0
        texture=sha256()
        for i in range(blocks):
            k,c,flags,rel=num(info,20+18*i,'IIHQ')
            if pos+k>head and pos<head+n:
                assert start+rel+c<=total
                f.seek(start+rel)
                raw=unzip(f.read(c),k,flags&63)
                texture.update(raw[max(head-pos,0):min(k,head+n-pos)])
            pos+=k
        # Pinned after comparing all fourteen mips of the signed releases.
        # Only 137 full-resolution BC1 blocks and 53 lower-level blocks
        # differ, each intersecting 64x80+4160+3216 in the source image.
        expected={
            '20f35a0bc4fcd7212eb2bba1833e576cbaa552016264b26239e9351fdf9e3241':
                '64af23add4933d35dc8a29c19a5965a425c1d1759cffb91c795dfdf027a5860b',
            'e4e67f14e0942745a6fa40a7f0021447b960778fa56387fea1046ebbc64eddfb':
                '42f6a4399a1ea993dfb58a2d3b4e36995d7cdbe31853e51211847edc37845d69'}
        source=digest(directory/'Resources/DistantStreets.jpg')
        assert texture.hexdigest()==expected[source],'stale packed DistantStreets atlas'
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
    return dict(embeddedBytes=out,compiledChapterText=names,atlasBC1=texture.hexdigest())

def unpack(mesh):
    pairs=np.frombuffer(mesh,'<f4').reshape(2,-1,3,3).swapaxes(0,1)
    assert np.isfinite(pairs).all()
    return [t.tobytes() for t in pairs]

def triangles(faces):
    return np.frombuffer(b''.join(faces),'<f4').reshape(-1,2,3,3)

def bounds(p):
    return np.round([p.min(0),p.max(0)],5).tolist()

def cell(blob,n):
    d=zlib.decompressobj()
    raw=d.decompress(blob)+d.flush()
    assert d.eof and not d.unused_data and len(raw)==n
    j=int.from_bytes(raw[:4],'little')+4
    k=j+288**2*4
    assert 4<j<k<=len(raw) and (n-k)%72==0
    return decode(raw[4:j]),raw[j:k],unpack(raw[k:])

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

def page_pixels(blob):
    d=zlib.decompressobj(-15)
    raw=d.decompress(blob)+d.flush()
    assert d.eof and not d.unused_data
    return np.frombuffer(raw,'u1').reshape(290,290,4)

def houses(metadata):
    # The 16 homes are kit instances in Strong, not loose world triangles.
    # Match each to the original collider before resolving the three
    # superseded instances of the two Harvard Avenue buildings.
    poses,boxes,labels,links=metadata
    assert len(poses)==len(boxes)==16 and labels==[] and links==[553,716,856,911,4541]
    shapes=[]
    for pose,(x,z,w,d,angle,polygon) in zip(poses,boxes):
        assert 24<=pose[0]<=36 and [x,z]==[pose[1],pose[3]] and not polygon
        assert min(w,d)>0 and abs(np.sin(pose[4]-angle))<.001
        s,c=np.sin(angle),np.cos(angle)
        corners=np.array([[w,d],[-w,d],[-w,-d],[w,-d]])@[[c,s],[-s,c]]/2+[x,z]
        shapes.append(sh.Polygon(corners))
    return shapes

def replay(original,root):
    # Replay only the new measurements in memory. Geometry and colors
    # below are compared with the packed result in float32 source order.
    js="""
import {Model} from './src/models.js'
import {whitneyWalk} from './scripts/field/whitney/landing.mjs'
import {home10089,solids10089} from './scripts/field/whitney/entry/home10089.mjs'
import {home10114,solids10114} from './scripts/field/whitney/entry/home10114.mjs'
import {whitneyPoles,whitneySolids} from './scripts/field/whitney/supports.mjs'
import {whitneyApron} from './scripts/field/whitney/apron.mjs'
import {readFileSync} from 'node:fs'
const pixels=readFileSync(0)
whitneyApron('4,7',pixels)
const encode=draw=>{
  const m=new Model()
  draw(m)
  return Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer).toString('base64')
}
process.stdout.write(JSON.stringify({walk:encode(whitneyWalk),south:encode(home10089),
  north:encode(home10114),poles:encode(whitneyPoles),sites:[...solids10089(),...solids10114()],
  solids:whitneySolids(),rgba:pixels.toString('base64')}))
"""
    env=dict(os.environ,AMHERST_GRADE_INPUT=str((root/assets/stream/'Amherst/grading.bin').resolve()))
    node=shutil.which('node') or '/opt/homebrew/bin/node'
    if '/ChatGPT.app/' in node:node='/opt/homebrew/bin/node'
    data=decode(subprocess.check_output([node,'--input-type=module','-e',js],cwd=root,env=env,input=original))
    read=lambda name:base64.b64decode(data[name],validate=True)
    return [unpack(read(k))for k in ('walk','south','north','poles')],data['sites'],data['solids'],read('rgba')

def surface(faces,tags):
    t=triangles(faces)
    points=t[np.isin(t[:,1,0,0],tags),0][:,:,[0,2]].astype(float)
    return sh.union_all(sh.polygons(points))

def apron(a,b,expected):
    assert b==expected and sha256(b).hexdigest()=='7e0155516b8dba3416292448207eeb4a106b091d54e4a8623ad1a2349f096e51'
    p,q=[np.frombuffer(raw,'u1').reshape(288,288,4)for raw in (a,b)]
    # The repaired Harvard shoulder keeps its three original wear values.
    # Restore the earlier lawn in memory to prove that no other pixel moved.
    trial=q.copy()
    assert trial[86,23:26].tolist()==[[84,86,101,2],[83,86,101,2],[83,86,101,2]]
    assert np.array_equal(trial[86,23:26],p[86,23:26])
    trial[86,23:26,:3]=[111,139,67]
    assert sha256(trial.tobytes()).hexdigest()=='a7637b27f183803f795aeec0c6b77068a65d3bc32e55f222cb3d4eb77bf2d16b'
    rows,cols=np.where((p!=q).any(2))
    coords=np.column_stack([576.25+cols*.5,1008.25+rows*.5])
    assert bounds(coords)==[[578.25,1009.75],[620.75,1094.25]]
    assert Counter(map(tuple,q[rows,cols,:3]))=={(111,139,67):1126,(89,86,101):356}
    return dict(pixels=len(rows),bounds=bounds(coords),landCoverPreserved=True)

def survey(root,name,expected):
    path=root/'scripts/field/whitney/entry'/name
    assert digest(path)==expected,('changed property reference',name)
    return decode(path.read_bytes())

def house(site,faces,row,bodies,root):
    # Distinguish surveyed roofs from pedestrian collision. Two vertices
    # at 10089 belong to the front stair. The north porch at 10114 has
    # a recess under the roof to permit entry from private walk 6360.
    src=survey(root,'footprints.json','35622539043be283b453b7eb78b6de32951db8cec586d73f1b431c2ccedbf803')
    roofs=survey(root,'roofs.json','ab4e33adc180a98c28b7daf56d43690a396147cfcc189c376355c09839fc5fa2')
    datum=survey(root,'datum.json','6f2f0fc8cf338a239eba75de53a04433508ffa2bdb83bb683bbe3af178b814e8')
    frame=src['frames'][site]
    ring=np.array(src['features'][site]['xz'])
    assert np.array_equal(ring[0],ring[-1])
    outline=sh.Polygon(ring)
    retired=[i for i,p in enumerate(bodies)if outline.intersects(p)]
    south=site=='10089'
    assert retired==([9,11] if south else [8])
    assert outline.is_valid and len(ring)==(27 if south else 17)
    x,z,w,h,angle,flat=row
    points=np.array(flat).reshape(-1,2)
    if south:
        assert np.array_equal(points,np.delete(ring[:-1],[10,11],axis=0))
    else:
        notch=np.array([[9.555,-2.5154],[9.555,-1.639],[10.3316,-1.639]])
        cut=notch@np.array([frame['u'],frame['v']])+frame['origin']
        assert points.shape==(18,2) and np.array_equal(points[:15],ring[:15])
        assert np.max(abs(points[15:]-cut))<1e-8,'north porch collision changed'
    collision=sh.Polygon(points)
    assert collision.is_valid and abs(collision.area-(202.71185 if south else 159.93392))<.00001
    c,s=np.cos(angle),np.sin(angle)
    assert abs(angle-np.arctan2(*frame['u'][::-1]))<1e-8
    local=(points-[x,z])@[[c,-s],[s,c]]
    assert (np.abs(local)<[w/2,h/2]).all(),('broad phase clips building',site)

    f=triangles(faces)
    verts=f[:,0].astype(float)
    normals=np.cross(verts[:,1]-verts[:,0],verts[:,2]-verts[:,0])
    assert (np.linalg.norm(normals,axis=1)>1e-10).all(),('degenerate face',site)
    corners=verts[:,:,[0,2]].reshape(-1,2)
    near=max(np.linalg.norm(corners-p,axis=1).min() for p in ring[:-1])
    assert near<.025,('missing surveyed corner',site,near)
    # Convert the actual packed roof back into its local footprint frame.
    # Preserve every fitted plane including the lower wings. The small
    # cricket joining garage and wing at 10089 is explicitly inferred.
    roof=verts[f[:,1,0,0]==-10].reshape(-1,3)
    uv=(roof[:,[0,2]]-frame['origin'])@np.linalg.inv(np.array([frame['u'],frame['v']]))
    planes=roofs[site]['planes']
    coefficients=[v['abc']for v in planes.values()]
    if south:coefficients.append([0,.069,2.61-.069*2.5])
    height=np.c_[uv,np.ones(len(uv))]@np.array(coefficients).T
    actual=roof[:,1]-datum[site]['gameDatum']
    errors=np.abs(height-actual[:,None]).reshape(-1,3,len(coefficients)).max(1)
    assert set(errors.argmin(1))==set(range(len(coefficients)))
    assert errors.min(1).max()<.001,('roof does not match fit',site)
    if south:
        link=uv.reshape(-1,3,2)[errors.argmin(1)==len(planes)]
        assert len(link)==2 and (link>=[16.81,2.42]).all() and (link<=[17.36,3.96]).all()
    treads=surface(faces,[-6])
    assert abs(treads.area-(4.72141555 if south else 1.99661294))<1e-7
    assert treads.intersection(collision).area<.0001,'stair inside building solid'
    treadPairs=sh.polygons(verts[f[:,1,0,0]==-6][:,:,[0,2]])
    assert len(treadPairs)==(30 if south else 6)
    body=collision.buffer(.24)
    clear=[sh.union_all(treadPairs[i:i+2]).difference(body).area for i in range(0,len(treadPairs),2)]
    assert min(clear)>.08,('stair obstructed at 240 mm radius',site,min(clear))
    stamp=sha256(b''.join(faces)).hexdigest()
    assert stamp==('a31388c1da71af428b125988ab2461d820ac2e683c9fc621af778e52cd6ca3ec' if south
                   else 'aa69d7f3ddaea1e66500080e6173f039dc0f4b37c18c270eb4e683996a3e6833'),(site,stamp)
    return collision,dict(retiredKitRows=retired,faces=len(faces),surveyedCorners=len(ring)-1,
                          collisionCorners=len(points),footprintArea=round(outline.area,5),
                          roofPlanes=len(planes),stairArea=round(treads.area,5),
                          smallestTreadClearArea=round(min(clear),6),maximumCornerGapM=round(float(near),6),sha256=stamp)

def porch_rail(faces,distant=False):
    # One reversed guard run. Pin all previous non-rail faces, plus each
    # height and material on the run itself, against the first Whitney pack.
    if distant:
        start,stop=19478,19526
        other='f8bbcaee2bd77c77fa20c92c32cf357ffd4629dc6b5c0826f514b4fe16127884'
        channels='4309702295873a8ca7fd691f18d93a3327457597d53df554fb6730848a256b58'
    else:
        start,stop=12320,12584
        other='692c6d27c9c3eed5deee83b2bd7bc2d6ac8382873094ed14ab9a4fb3cb9a4dd9'
        channels='99c80cef166878acbf14c5978cfb1a56ecd03605fa322f22808251ef28239c59'
    assert sha256(b''.join(faces[:start]+faces[stop:])).hexdigest()==other
    rail=triangles(faces[start:stop])
    assert sha256(rail[:,1].tobytes()+rail[:,0,:,1].tobytes()).hexdigest()==channels
    assert np.allclose(bounds(rail[:,0].reshape(-1,3)),
        [[626.585,-3.057,1041.346],[626.928,-1.804,1042.733]],rtol=0,atol=.00051)

def geometry(faces,bodies,extra,a,b,root):
    (walk,south,north,poles),sites,solids,rgba=replay(a,root)
    porch_rail(north)
    assert faces==walk+south+north+poles,'wrong packed geometry, order or materials'
    assert extra==sites+solids and len(sites)==2,'unmatched building or pole collider'
    assert len(walk)==612 and sha256(b''.join(walk)).hexdigest()=='0396c26a1b2f553310be5ae876716b93546c441d375536a7cdf4f1e86288af23'
    assert len(poles)==5278 and sha256(b''.join(poles)).hexdigest()=='3760389f3169936b127e76ff9c06a2716cfe559a0c1c78f607cbabcaab4a43a8'
    assert ((triangles(poles)[:,1]>=0)&(triangles(poles)[:,1]<=1)).all()
    public=surface(walk,[-28])
    assert len(public.geoms)==2 and abs(public.area-103.36218)<.001
    assert all(public.disjoint(shape) for shape in bodies)
    posts=[sh.Point(*p) for p in [(586.628,1052.011),(611.156,1047.464),(592.48,1042.82)]]
    gaps=[public.distance(post)for post in posts]
    assert min(gaps)>.54
    assert solids==[[x,z,.26,.26,0,[]]for x,z in
            [(606.313,1024.114),(602.207,1058.989),(598.872,1084.828),(642.945,1060.556)]]
    boxes=[sh.box(x-w/2,z-h/2,x+w/2,z+h/2)for x,z,w,h,*_ in solids]
    models={}
    homes=[p for i,p in enumerate(bodies)if i not in (8,9,11)]
    for site,mesh,row in zip(['10089','10114'],[south,north],sites):
        shape,models[site]=house(site,mesh,row,bodies,root)
        assert all(shape.disjoint(other) for other in homes)
        homes.append(shape)
    distances=[min(q.distance(pole)for q in homes)for pole in boxes]
    assert min(distances)>5.88 and all(pole.disjoint(public)for pole in boxes)
    return dict(properties=models,poleFaces=len(poles),newPoleColliders=len(solids),poleClearanceToHomes=np.round(distances,5).tolist(),
                walkFaces=len(walk),publicWalkArea=round(public.area,5),signClearanceToWalk=np.round(gaps,5).tolist(),
                apron=apron(a,b,rgba))

def tile(u,total,v,size,control,root):
    prev,a,old=cell(u,total)
    cur,b,new=cell(v,size)
    assert sha256(zlib.decompress(u)).hexdigest()=='19fd7623a961fc6db61101849585ce71b6701b44712758aa9923b0b3f6e06907'
    assert not old and sha256(a).hexdigest()=='946cd6e98df271cd527eaa603882e4dcbd70841ff4191fe0cfe3e765f7d8da79'
    canonical=json.dumps(prev,separators=(',',':'),allow_nan=False)
    assert sha256(canonical.encode()).hexdigest()=='2ba585f4de0c2c9cf37a63bd7720c10ada9a0f6c46ed00354f4d3488e252349c'
    assert a[3::4]==b[3::4],'changed NOAA land cover'
    buildings=houses(prev)
    replaced={8:(627.1,1037.1),9:(634.3,1068.3),11:(621.9,1068.1)}
    assert all(tuple(prev[1][i][:2])==pos for i,pos in replaced.items())
    keep=[i for i in range(16)if control or i not in replaced]
    assert cur[0]==[prev[0][i]for i in keep] and cur[2:]==prev[2:],'instance, label or road link changed'
    assert cur[1][:len(keep)]==[prev[1][i]for i in keep],'original collision changed'
    report=dict(faces=len(new),preservedKitInstances=len(keep),preservedColliders=len(keep),links=prev[3])
    if control:
        assert a==b and cur==prev and not new
    else:
        record=decode((root/'scripts/field/whitney/entry/replaces.json').read_bytes())
        assert record['cell']==key and record['baseline']==base.name
        assert [r['building'] for r in record['sites']]==[10114,10089,10089]
        for i,site in zip(replaced,record['sites']):
            assert prev[0][i]==site['kit'] and prev[1][i]==site['box']
        report.update(geometry(new,buildings,cur[1][len(keep):],a,b,root))
    return report,new

def masks(old,new,live,control,faces):
    a,b=[walk_pages(folder) for folder in (old,new)]
    u,v=[margins(folder/'Resources/CurbMargins.bytes') for folder in (prior,live)]
    assert len(u)==393 and key not in u
    # The new curb page is queued before walk-only pages. Requiring its
    # exact insertion also protects the relative order of every other page.
    assert len(a)==889 and list(a)[679]==key
    order=list(a)
    if not control:order.insert(392,order.pop(679))
    assert order==list(b)
    delta=[k for k in a if a[k]!=b[k]]
    assert delta==([] if control else [key]),('unexpected walk change',delta)
    assert {k:p for k,p in v.items()if k!=key}==u
    assert [k for k in v if k!=key]==list(u)
    assert (key in v)==(not control)
    assert list(v)==order[:len(v)]
    before,after=page_pixels(a[key]),page_pixels(b[key])
    assert sha256(before.tobytes()).hexdigest()=='c0a06e1e8e4697b350918e5d6e5b0ef55dc5faea1d7f5b2761449bbf80826fef'
    assert np.array_equal(before[:,:,2:],after[:,:,2:]),'historical path mask changed'
    if not control:
        assert np.array_equal(margin_pixels(v[key]),after[:,:,:2])
        z,x=np.mgrid[0:290,0:290]*.5-.25
        floor=surface(faces,[-6,-28])
        expected=sh.distance(sh.points(x+576,z+1008),floor)<.74
        assert np.array_equal(after[:,:,1]&1,expected) and not after[:,:,0].any()
        assert not np.any(expected[[0,1,-2,-1],:]) and not np.any(expected[:,[0,1,-2,-1]])
        high=after[:,:,1]&254
        assert not high[[0,-1],:].any() and not high[:,[0,-1]].any() and np.count_nonzero(high)==526
        assert sha256(high[1:-1,1:-1].tobytes()).hexdigest()=='420ec0bdf642b92c0a1c745c34af80a49618d1a312be8b8669cdce069e5802b6'
    return dict(walkPages=len(a),untouchedWalkPages=len(a)-len(delta),existingMargins=len(u),
                marginPages=len(v),originalWalkB=int(np.count_nonzero(before[:,:,2])),
                exclusionSamples=int(np.count_nonzero(after[:,:,1]&1)),vergeSamples=int(np.count_nonzero(after[:,:,1]&254)))

def points(raw):
    data=np.frombuffer(raw,'u1').reshape(-1,13)
    p=data[:,1:].copy().view('<u2').reshape(-1,3,2).astype(float)/400+[572,1004]
    return data[:,0],p

def old_marks(cell,controls):
    assert sha256(cell).hexdigest()=='18052c66e8487de2ee6c6a5a8393fe8c27eabea2161aa04a0a65db68207a40ac'
    color,p=points(cell)
    assert len(p)==1548
    for row,(a,b) in zip(controls,((0,10),(10,20),(20,26),(26,32))):
        f=np.array(row[2:4])
        q=p-row[:2]
        x=q@f
        y=q@[-f[1],f[0]]
        match=((np.abs(x)<.2302)&(y>.1372)&(y<row[4]-.4172)).all(1)&(color==0)
        assert np.flatnonzero(match).tolist()==list(range(a,b))
    return dict(stopBars=4,faces=len(p))

def new_marks(packed,controls,faces):
    # 166 white crossing triangles and six faces per inbound bar.
    color,p=points(packed)
    assert len(p)==178 and not color.any()
    geometry=sh.polygons(p)
    new=sh.union_all(geometry[:178])
    assert abs(new.area-sh.area(geometry[:178]).sum())<1e-8
    crossing=sh.union_all(geometry[:166])
    assert crossing.geom_type=='Polygon' and len(crossing.interiors)==8
    assert abs(crossing.area-7.470059375)<1e-7
    assert crossing.distance(sh.Point(592.48,1042.82))>.80
    line=sh.LineString([[593.7455,1042.8005],[592.9915,1054.83]])
    bars=sh.get_parts(crossing.intersection(line))
    assert len(bars)==9 and max(abs(s.length-.3048)for s in bars)<.004
    lips=surface(faces[:612],[-28])
    assert len(lips.geoms)==2 and all(.08<p.distance(crossing)<.09 for p in lips.geoms)
    positions=[(586.628,1052.011),(611.156,1047.464)]
    for i,(row,support) in enumerate(zip(controls,positions)):
        stripe=sh.union_all(geometry[166+6*i:172+6*i])
        f=np.array(row[2:4])
        side=np.array([-f[1],f[0]])
        center=row[:2]+1.34112*side
        post=row[:2]+row[10]*f+row[12]*side
        assert stripe.geom_type=='Polygon' and stripe.centroid.distance(sh.Point(center))<.001
        assert abs(stripe.area-.4572*[2.46,2.625][i])<.002
        assert np.linalg.norm(post-support)<.00025
        assert np.dot([599,1050.2]-np.array(row[:2]),f)>11 and row[12]>row[4]
    return dict(stopBars=2,crossingRungs=len(bars),faces=len(p),newWhite=178,paintedArea=round(new.area,5))

def omitted(before,after,x,z,corridor):
    # Match actual ordered words, not just the number of triangles.
    # No unmatched new face, changed position, or reordered survivor.
    if (x,z)==(4,7):
        before=before[32*13:]
        after=after[178*13:]
    at=0
    missing=bytearray()
    for i in range(0,len(before),13):
        if before[i:i+13]==after[at:at+13]:
            at+=13
        else:
            missing+=before[i:i+13]
    assert at==len(after) and missing,('unrelated markings changed',x,z)
    color,p=points(missing)
    assert np.all(color<=3),'unexpected paint material'
    p+=[144*(x-4),144*(z-7)]
    distances=sh.distance(corridor,sh.points(p))
    # Check each removed material against its own observed band relative
    # to the unmodified 473, 716 and 597 polylines. Public stop plates,
    # turn arrows, rail warnings and unrelated streets retain their order.
    for k,lo,hi in [(0,2.64,2.942),(1,.069,.211),(2,2.821,3.302),(3,3.142,3.530)]:
        d=distances[color==k]
        assert ((d>lo)&(d<hi)).all(),('unrelated stripe removed',x,z,k)
    return Counter(color.tolist())

def paint_check(old,new,live,control,faces):
    path=Path('Resources/RoadRules.json')
    model=decode((prior/path).read_bytes())
    rules=decode((live/path).read_bytes())
    assert model['index'][487]==[4,7,10002980,20124]
    assert len(model['index'])==3596 and len(rules['index'])==(3596 if control else 3589)
    assert model['stats']['triangles']==4965147 and model['stats']['stops']==185
    assert model['profile'][553]==[0,2,25,[6.096]*11]
    assert model['profile'][716]==[0,2,0,[6.4008,6.5532,6.7056,6.7056,6.7056,6.7056]]
    assert model['signs'][319]==[594.8714,1044.9333,-.9933,-.1159,.1246,-.9922,'Harvard Avenue','North Whitney Street']
    prev=model['bars'][288:292]
    assert [r[9]for r in prev]==[6300399603]*2+[6300399604]*2
    assert len(model['bars'])==405 and model['bars'][396][8:10]==[809,-16]
    if not control:
        model['bars'][288:292]=[
            [587.5445,1048.7801,.9923,.1242,3.048,1,0,0,553,6300399603,-.5083,0,3.3196],
            [610.8571,1051.6983,-.9921,-.1252,3.048,1,0,0,553,6300399604,.2335,0,4.2385]]
        model['stats']['stops']-=2
        model['signs'][319][:2]=[592.48,1042.82]
        assert model['bars'][394][8:10]==[809,-16]
    street=[r for r in model['bars'] if r[8] in (553,716)]
    assert len(street)==(4 if control else 2) and all(r[8]==553 for r in street)
    roads=decode((old/'routes.bin').read_bytes())['roads']
    assert [roads[k][0]for k in (473,716,597)]==['North Whitney Street','North Whitney Street','Red Gate Lane']
    corridor=sh.union_all([sh.LineString(np.array(roads[k][2]).reshape(-1,2)) for k in (473,716,597)])
    changed=[]
    removed=Counter()
    changedFaces={(3,10):1500,(4,7):1516,(3,9):1501,(3,8):512,(4,8):926,(3,3):1567,(3,2):1675,
                  (3,1):145,(4,1):538,(4,5):1993,(4,4):2023,(4,3):502,(4,2):67,(4,6):1591}
    expected={} if control else changedFaces
    target=list(model['index'])
    if not control:
        target.insert(3,target.pop(487))
        assert digest(new/'paint.bin')=='3ad293979f7fa296dd8d70e6dda4f26f27e6ba691c4d82619a5e491b88987305'
        assert digest(live/path)=='8120d5447287b89bed9a56255be09b828a95b52eba87ec50e3f77987d33e48f1'
    # The early crossing draw registers (4,7) once. Resolve by key, and
    # rebuild the complete index including absolute byte offsets.
    offsets={}
    end=0
    for row in target:
        x,z,_,count=row
        assert (x,z) not in offsets and count>0 and count%13==0
        count+=13*((146 if not control and (x,z)==(4,7) else 0)-expected.get((x,z),0))
        assert count>=0
        offsets[(x,z)]=[x,z,end,count]
        end+=count
    empty=[list(cell)for cell,row in offsets.items()if not row[3]]
    assert empty==([] if control else [[3,8],[4,8],[4,5],[4,4],[4,3],[4,2],[4,6]])
    installed=[row for row in offsets.values()if row[3]]
    assert installed==rules['index'],'paint offset table mismatch'
    delta=end-model['stats']['triangles']*13
    with (old/'paint.bin').open('rb') as src,(new/'paint.bin').open('rb') as dst:
        for n,before in enumerate(model['index']):
            i,j,at,count=before
            I,J,off,size=offsets[(i,j)]
            assert at==src.tell()
            dst.seek(off)
            raw,packed=src.read(count),dst.read(size)
            assert len(raw)==count and len(packed)==size
            if n==487:
                shape=old_marks(raw,prev)
                if not control:shape=new_marks(packed,street,faces)
            if (i,j) in expected:
                loss=omitted(raw,packed,i,j,corridor)
                assert sum(loss.values())==expected[i,j]
                removed.update(loss)
                changed.append([i,j])
            else:
                assert packed==raw,('changed adjacent paint',i,j)
        assert not src.read(1) and dst.seek(0,2)==end
        model['stats']['triangles']+=delta//13
        model['index']=installed
        model['stats']['tiles']=len(installed)
        assert end==model['stats']['triangles']*13
    assert removed==({} if control else {0:3967,1:4062,2:4078,3:3949})
    assert model==rules,('changed road metadata',[k for k,v in model.items()if rules.get(k)!=v])
    return dict(junction=shape,changedPages=changed,identicalPages=len(target)-len(changed),retiredEmptyPages=empty,
                stops=model['stats']['stops'],unrelatedControls=len(model['bars'])-len(street),
                unchangedSigns=len(model['signs'])-int(not control),unchangedMarkers=len(model['marker']),
                edgeFacesRemoved=removed[0],centerFacesRemoved=removed[1],shoulderFacesRemoved=removed[2]+removed[3],
                totalTriangles=model['stats']['triangles'],offsetDelta=delta)

def world_check(old,new,control,root=Path('.')):
    a,b=[decode((d/'index.bin').read_bytes()) for d in [old,new]]
    assert list(a)==list(b) and len(a)==32700
    changed=[]
    with (old/'world.bin').open('rb') as f,(new/'world.bin').open('rb') as g:
        for k,(start,n,total) in a.items():
            off,m,size=b[k]
            assert start==f.tell() and off==g.tell() and min(n,m,size,total)>0
            u,v=f.read(n),g.read(m)
            assert len(u)==n and len(v)==m
            if u!=v or size!=total:changed.append(k)
            if k==key:
                focus,models=tile(u,total,v,size,control,root)
            else:
                assert u==v and total==size,('unrelated cell',k)
        assert not f.read(1) and not g.read(1)
    assert changed==([] if control else [key])
    return dict(identicalCells=len(a)-len(changed),changedCells=changed,junction=focus),models

def hooks(path):
    source=(prior/'Amherst/PlayCheck.cs').read_bytes()
    anchor=b'            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-strongWalk")>=0){'
    additions=b''.join(b'            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-whitney'+name+b'")>=0){\n'
                       b'                yield return Whitney'+name+b'();Application.Quit();yield break;\n'
                       b'            }\n' for name in (b'Walk',b'Drive'))
    assert source.count(anchor)==1 and path.read_bytes()==source.replace(anchor,additions+anchor),'unexpected PlayCheck change'

def collisions(path):
    source=(prior/'Amherst/WorldData.cs').read_bytes()
    before=b'                        tile.houses.Add(new Footprint{center=center,radiusAware=court||grove,'
    after=b"""                        // Harvard Avenue has surveyed wall rings and separate, walkable entry stairs.
                        bool whitney=cell.x==4&&cell.y==7&&(
                            center.x==625.4f&&center.y==1069.3f&&outline.Length==24||
                            center.x==627f&&center.y==1037f&&outline.Length==18);
                        tile.houses.Add(new Footprint{center=center,radiusAware=court||grove||whitney,"""
    assert source.count(before)==1 and path.read_bytes()==source.replace(before,after),'unexpected WorldData change'

def stand_player(code,control):
    # Detect a stale trial DLL even if it carries both Strong capture flags.
    # The Mono IL for each position loads two single precision constants
    # before constructing the Vector2 in this same small guard.
    def vector(x,z):
        return struct.pack('<BfBfB',0x22,x,0x22,z,0x73)
    def locate(x,z):
        head=vector(x,z)
        assert code.count(head)==1,('unexpected number of stand anchors',x,z)
        return code.index(head)
    left=locate(132.50545,-400.695)
    right=locate(133.39632,-404.66211)
    assert 0<right-left<256
    root=vector(11.5,196.5)
    assert code.count(root)==int(not control),'stale Strong tree placement code'
    if not control:
        at=code.index(root)
        assert left<at<right and code[at+11:at+15]==code[left+11:left+15]
        assert struct.pack('<Bf',0x22,.0001) in code[at+15:min(right,at+48)]

def ring_player(code,control):
    # Catch a stale candidate DLL even if it already has the capture flags.
    # Compare private cell, Vector2 and ring tests. Token IDs for Mono field
    # references can change at build time, so compare them by correspondence.
    def value(x):
        return struct.pack('<Bf',0x22,x)
    south=value(625.4)
    if control:
        assert south not in code
        return
    assert code.count(south)==1,'missing or duplicate Harvard collision guard'
    i=code.index(south)
    assert code[i-20:i-17]==bytes([0x1a,0x33,0x5a])   # cell.x != 4
    assert code[i-10:i-7]==bytes([0x1d,0x33,0x50])    # cell.y != 7
    assert code[i-7:i]==code[i+29:i+36] and code[i+7:i+14]==code[i+43:i+50]
    assert code[i+14:i+19]==value(1069.3)
    assert code[i+21:i+27]==bytes([0x11,11,0x8e,0x69,0x1f,24])
    assert code[i+36:i+41]==value(627) and code[i+50:i+55]==value(1037)
    assert code[i+57:i+63]==bytes([0x11,11,0x8e,0x69,0x1f,18])
    assert bytes([0x11,12,0x11,13,0x60,0x11,14,0x60,0x7d]) in code[i+80:i+120]

def home_directories(live,control):
    # Residential shells are loaded independently of the active cell.
    # Validate all 16 entries against the original records, even the three
    # keys that remain reserved solely to suppress generic skyline models.
    d=prior/stream/'Amherst'
    off,n,size=decode((d/'index.bin').read_bytes())[key]
    with (d/'world.bin').open('rb')as f:
        f.seek(off)
        metadata,_,_=cell(f.read(n),size)
    raw=(prior/'Resources/HomeSites.bytes').read_bytes()
    assert raw[:8]==struct.pack('<4sI',b'HSE1',22422)
    sites=np.frombuffer(raw,'<f4',offset=8).reshape(22422,7)
    sky=np.frombuffer((prior/'Resources/Skyline.bytes').read_bytes(),'<f4').reshape(26764,8)
    sill=(prior/stream/'Amherst/sills.bin').read_bytes()
    assert sill[:4]==b'SIL1'
    pos=8+struct.unpack_from('<I',sill,4)[0]
    grade=np.frombuffer(sill,'<i4',offset=pos).reshape(22422,7)
    def addresses(table,cols):
        return np.rint(table[:,cols]*10).astype(int)
    keys=addresses(sites,[1,2])
    far=addresses(sky,[0,2])
    assert len(set(map(tuple,keys)))==len(keys) and np.array_equal(keys,grade[:,:2])
    def which(rows):
        return np.flatnonzero((rows//1440==[4,7]).all(axis=1))
    home_rows,sky_rows=which(keys),which(far)
    assert np.array_equal(home_rows,np.arange(290,306)) and len(sky_rows)==16
    assert np.array_equal(keys[home_rows],far[sky_rows])
    original=np.array(metadata[0],'<f4')[:,[0,1,3,4,5,6,7]]
    assert np.array_equal(original,sites[home_rows]),'packed house pose mismatch'
    removed=np.array([8,9,11])
    assert np.array_equal(sky_rows[removed],[21380,21381,21391])
    assert np.array_equal(keys[home_rows[removed]],[[6271,10371],[6343,10683],[6219,10681]])
    keep=np.ones(len(keys),dtype=bool)
    if not control:keep[home_rows[removed]]=False
    expected=struct.pack('<4sI',b'HSE1',keep.sum())+sites[keep].tobytes()
    assert (live/'Resources/HomeSites.bytes').read_bytes()==expected,'unrelated home pose edits'
    assert (live/stream/'Amherst/sills.bin').read_bytes()==sill[:pos]+grade[keep].tobytes(),'unrelated sill edits'
    return dict(registeredSites=int(keep.sum()),reservedAddresses=keys[~keep].tolist(),
                retainedLocalPoses=int(keep[home_rows].sum()))

def distant(live,faces):
    # Reserve the same three keys ahead of both shared draw passes. The
    # frozen active-cell guard still excludes the far mesh when near.
    source=(prior/'Amherst/Skyline.cs').read_bytes()
    anchor=b'            ReadHomes(homes);'
    added=b"""            // Register all retired kit addresses before reading the ordinary
            // house list. Its duplicate guard also rejects a stale HSE1 packet.
            int whitneyRoof=ridgeBlocks.Count,previousCount=homes.Count;
            ReadRooflines("WhitneyRoof",homes,true);
            if(homes.Count!=previousCount+3||ridgeBlocks.Count!=whitneyRoof+1||
               ridgeBlocks[whitneyRoof].Key!=new Vector2Int(4,7))
                throw new System.IO.InvalidDataException("Harvard Avenue roof registration");
            ridgeBlocks[whitneyRoof].Value.name="Harvard Avenue";
"""
    assert source.count(anchor)==1 and (live/'Amherst/Skyline.cs').read_bytes()==source.replace(anchor,added+anchor)
    raw=(live/'Resources/WhitneyRoof.bytes').read_bytes()
    assert sha256(raw).hexdigest()=='bf4142e1736e24ce1c8f0492c6efc0ae3ea7997543fcc0e2de31f1f79f9045e4'
    assert raw[:40]==struct.pack('<i6fiii',3,627.1,1037.1,634.3,1068.3,621.9,1068.1,4,7,20540*72)
    far=unpack(raw[40:])
    porch_rail(far,True)
    assert len(far)==20540 and len(faces)==36618
    for near,shell in [(faces[612:17718],far[:11874]),(faces[17718:31340],far[11874:])]:
        # All retained faces, including material channels, must match the
        # near geometry in order and with the same per-property bounds.
        seq=iter(near)
        assert all(face in seq for face in shell),'distant geometry drift'
        a,b=[triangles(mesh) for mesh in [near,shell]]
        assert np.array_equal(a[a[:,1,0,0]<0],b[b[:,1,0,0]<0]),'changed stair, glass or roof'
        for fn in (np.min,np.max):
            assert np.array_equal(fn(a[:,0],axis=(0,1)),fn(b[:,0],axis=(0,1)))
    return dict(distantFaces={'10089':11874,'10114':8666},distantCell=[4,7])

def inventory(live,app,control,pack):
    # The frozen asset list also protects the Afterhours source art, HDRP
    # configuration, scene, shared materials and all original gameplay code.
    expected={Path(k).relative_to(assets) for k in frozen if k.startswith('Unity/Assets/')}
    def paths(root):
        return {p.relative_to(root)for p in root.rglob('*')if p.is_file()}
    assert len(expected)==654 and paths(prior)==expected
    extras={Path('Amherst')/('Whitney'+task+'.cs')for task in ['Drive','Walk']} if not control else set()
    if not control:extras.add(Path('Resources/WhitneyRoof.bytes'))
    found=paths(live)
    assert expected|extras<=found
    assert not found-expected-extras-{Path(str(p)+'.meta') for p in extras},('unexpected Unity asset',found-expected-extras)
    streams={p for p in expected if p.parts[0]=='StreamingAssets' and p.suffix!='.meta'}
    assert len(streams)==23
    if app:
        assert streams=={stream/p for p in paths(app/stream) if p.suffix!='.meta'}
    changes=set()
    for p in sorted(expected):
        tag=frozen[str(assets/p)][1]
        assert digest(prior/p)==tag,('damaged Strong reference',p)
        actual=tag if control else digest(live/p)
        if actual!=tag:changes.add(p)
        if app and p in streams:assert digest(app/p)==actual,('player stream mismatch',p)
    if not control:
        required={stream/'Amherst'/(name+'.bin') for name in ('world','index','walks','paint')}
        required.update({Path('Resources/CurbMargins.bytes'),Path('Resources/RoadRules.json'),Path('Amherst/PlayCheck.cs')})
        required.update({Path('Amherst/WorldData.cs'),Path('Amherst/Skyline.cs'),
                         Path('Resources/HomeSites.bytes'),stream/'Amherst/sills.bin'})
        atlas=Path('Resources/DistantStreets.jpg')
        if not pack:required.add(atlas)
        assert changes-{stream/'Credits.txt'}==required,('changed files',changes^required)
        hooks(live/'Amherst/PlayCheck.cs')
        collisions(live/'Amherst/WorldData.cs')
        if atlas in changes:
            assert digest(live/atlas)=='e4e67f14e0942745a6fa40a7f0021447b960778fa56387fea1046ebbc64eddfb'
            tool=Path(os.getenv('JPEG_TURBO','/opt/homebrew/opt/jpeg-turbo'))/'bin/jpegtran'
            def untouched(file):
                return sha256(subprocess.check_output([tool,'-copy','none','-wipe','64x80+4160+3216',file])).digest()
            assert untouched(live/atlas)==untouched(prior/atlas),'unrelated distant streets changed'
    else:
        assert not changes
    return dict(unchangedAssets=len(expected)-len(changes),verifiedStreamingFiles=len(streams),
                changedAssets=sorted(map(str,changes)),additions=sorted(map(str,found-expected)))

def verify_player(player,app,live,control):
    if control:
        assert digest(app/'Managed/Assembly-CSharp.dll')=='84ce3f4363dcc04f8447535f305c9bef0e633d3da3ea64e1d18a2634a429439e'
        assert digest(app/'data.unity3d')=='6683823f0b22a2d3ef7e404af7f4a1248efaab1087f4da484991883e0a85bdc2'
    data=compiled(app,live)
    assert len(data['embeddedBytes'])==(56 if control else 57)
    assert ('WhitneyRoof' in data['embeddedBytes'])==(not control)
    code=(app/'Managed/Assembly-CSharp.dll').read_bytes()
    stand_player(code,False)
    ring_player(code,control)
    assert ('WhitneyRoof'.encode('utf-16-le') in code)==(not control),'stale Whitney skyline'
    for opt in ('-strongWalk','-strongDrive'):
        assert opt.encode('utf-16-le') in code,('lost Strong hook',opt)
    for opt in ('-whitneyWalk','-whitneyDrive'):
        assert (opt.encode('utf-16-le') in code)==(not control),('player hook mismatch',opt)
    return dict(path=str(player),**data)

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--control',action='store_true')
    cli.add_argument('--pack',action='store_true')
    cli.add_argument('--whitney',action='store_true')
    cli.add_argument('--player',type=Path)
    args=cli.parse_args()
    if args.pack and (args.control or args.player):cli.error('--pack is only for a pre-atlas candidate')
    root=base if args.control else Path('.')
    if args.whitney:
        if args.control or args.pack:cli.error('--whitney selects only the frozen Whitney release')
        root=Path('.source-versions/whitney-release-01')
        manifest=(root/'version.json').read_bytes()
        assert sha256(manifest).hexdigest()=='ed0fcb3ec64ee91510e49e4582f55aadaebd71495612e73b043e8ba692ea21cf'
        release=decode(manifest)['files']
        for path,(_,tag,_) in release.items():
            if path.startswith('scripts/field/whitney/') or path in ('native/data/survey.bin','src/models.js',
                    'scripts/graded-height.mjs','scripts/loop-detail.mjs'):
                assert digest(root/path)==tag,('damaged Whitney replay input',path)
    live=root/assets
    app=None
    if args.player:
        assert args.player.resolve().is_relative_to(Path.cwd()) and args.player.suffix=='.app'
        tool='scripts/check-unityfs.py'
        assert digest(base/tool)==frozen[tool][1]
        runpy.run_path(str(base/tool))['check'](args.player)
        subprocess.run(['codesign','--verify','--deep','--strict',args.player],check=True)
        app=args.player/'Contents/Resources/Data'
    ledger=inventory(live,app,args.control,args.pack)
    for file in ('native/data/routes.bin','scripts/field/strong/evidence.json','src/map.json','src/road-survey.json',
                 'src/traffic-posts.json','src/wildwood-drive-registration.json','scripts/field/strong/town/harvard/harvard.json'):
        assert digest(root/file)==digest(base/file)==frozen[file][1]
    old=prior/stream/'Amherst'
    new=(app or live)/stream/'Amherst'
    world,models=world_check(old,new,args.control,root)
    world['residential']=home_directories(live,args.control)
    if not args.control:world['residential'].update(distant(live,models))
    paint=paint_check(old,new,live,args.control,models)
    walk=masks(old,new,live,args.control,models)
    player=verify_player(args.player,app,live,args.control) if app else None
    if args.whitney:
        assert ledger['unchangedAssets']==641 and len(ledger['additions'])==6
        for name in ledger['changedAssets']+ledger['additions']:
            assert digest(live/name)==release[str(assets/name)][1],('damaged Whitney release asset',name)
        if app:
            assert digest(app/'Managed/Assembly-CSharp.dll')=='883ce121156173921c313f12ed919be95fd06ac6d12847683576795497d9cee2'
            assert digest(app/'data.unity3d')=='9c580140264a371351d26522e8958fb2fb0efb4e547a596a03664dcadd64113f'
    return dict(mode='Strong control' if args.control else 'pre-atlas pack' if args.pack else
                'frozen Whitney release' if args.whitney else 'Whitney candidate',
                baseline=base.name,network=digest(new/'routes.bin'),world=world,
                paint=paint,walkPages=walk,assets=ledger,signedPlayer=player)
if __name__=='__main__':
    print(json.dumps(run(),indent=2,allow_nan=False))
