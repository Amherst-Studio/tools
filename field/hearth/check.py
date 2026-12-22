"""Read-only Lookout -> Hearth release correspondence from the project root.

--control verifies the immutable Lookout inputs. --pack DIR checks only the
four staged lot outputs in DIR. --player PATH verifies a signed macOS app.
--player 'Amherst Lookout.app' selects the signed control by default. Set
--hearth to explicitly demand the frozen Hearth build, including negative tests.
"""
import argparse, ctypes, json, math, os, runpy, shutil, struct, subprocess, zlib
from collections import Counter
from hashlib import sha256, file_digest
from pathlib import Path
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Keep assertions enabled')
base=Path('.source-versions/lookout-release-01')
hearth=Path('.source-versions/hearth-release-01')
hearth_raw=(hearth/'version.json').read_bytes()
assert sha256(hearth_raw).hexdigest()=='523ea53f7a8b782be299a53aee5b91dc05f792e1758f1f99904dad2bf9de7fcc'
assert len(json.loads(hearth_raw)['files'])==1973
assets=Path('Unity/Assets')
prior=base/assets
raw=(base/'version.json').read_bytes()
assert sha256(raw).hexdigest()=='703396086bc1f0f99c3e33d40cab6bf93b7a8f76535f29f772caebc10c56c1a6'
frozen=json.loads(raw)['files']
assert len(frozen)==1925

def digest(path):
    with path.open('rb')as f:return file_digest(f,'sha256').hexdigest()

def trusted(name):
    path=base/name
    assert digest(path)==frozen[str(name)][1],('damaged Lookout reference',str(name))
    return path

def read_json(path):return json.loads(path.read_bytes())

node=shutil.which('node') or '/opt/homebrew/bin/node'
if '/ChatGPT.app/' in node:node='/opt/homebrew/bin/node'
core=runpy.run_path(str(trusted('scripts/field/junction/check.py')))
home='117100_905895'
catalog=read_json(trusted('scripts/pavement/property-signatures.json'))
lot_files=('Cherry.bytes','LoopPackets.bytes','LoopPlants.json','YardSurface.bytes')

def original_records(root):
    # The old property checker owns its original dated golden. Reopen that
    # version to resolve the home identity and garage corrections once.
    for k in ('scripts/homeward/property-check.mjs','scripts/homeward/garage-signature.json',
              'scripts/pavement/property-check.mjs','scripts/pavement/neighbor-fingerprints.json',
              'scripts/pavement/check-neighbors.mjs'):
        trusted(k)
    for k in ('src/cherry-home.json','src/cherry-rails.json','src/cherry-registration.json',
              'src/cherry-returns.json','src/loop-roofs.json','src/loop-trees.json',
              'src/loopfront.json','src/neighborhood-roofs.json','src/valley-lots.json',
              'src/north-roofs.json','src/gable-roofs.json','src/cushman-roofs.json',
              'src/map.json','src/traffic-posts.json','src/road-survey.json',
              'native/data/routes.bin','native/data/survey.bin','native/data/index.bin',
              'native/data/world.bin','scripts/home-plan.mjs','scripts/loop-sites.mjs',
              'scripts/loop-detail.mjs','scripts/loop-packets.mjs'):
        trusted(k)
        if root!=base:assert digest(root/k)==frozen[k][1],('unrelated survey edit',k)
    source=read_json(base/'src/cherry-home.json')
    assert source['way']==217240410
    entry=source['garageFit']
    assert entry['anchor']==[662,-1016,-2.851] and entry['record']==home and entry['structure']==4572
    subprocess.check_output([node,'scripts/homeward/property-check.mjs'],cwd=base)
    neighbors=json.loads(subprocess.check_output([node,'scripts/pavement/check-neighbors.mjs',
        '--root',root.resolve()],cwd=base))
    assert neighbors==dict(homes=66,tiles=18,boxes=220,faces=299641,roof=880,wall=2640,
                           drive=9964,walkFaces=4376,changed=[])
    props=catalog['result']['properties']
    assert len(props)==9 and len(props[home]['colliders'])==12
    # The house number is gated by model 39. Check that this remains the
    # only owner in the entire map, rather than just around the loop.
    folder=root/assets/'StreamingAssets/Amherst'
    labels=[]
    with (folder/'world.bin').open('rb') as f:
        for key,(at,n,_)in read_json(folder/'index.bin').items():
            assert f.tell()==at
            data=f.read(n)
            inflater=zlib.decompressobj()
            count=int.from_bytes(inflater.decompress(data,4),'little')
            head=inflater.decompress(inflater.unconsumed_tail,count)
            assert len(head)==count
            if b'[39,' in head:
                labels.extend((key,p)for p in json.loads(head)[0] if p[0]==39)
        assert not f.read(1)
    assert labels==[('4,-8',[39,662,-12.367,-1016,-2.851,1.475,1,1.282])]
    return dict(neighbors=neighbors,anchors=len(props),lotColliders=sum(len(p['colliders'])for p in props.values()))

def local(xyz):
    q=xyz.astype(float)
    d=q-[662,-12.367,-1016]
    c,s=math.cos(-2.851),math.sin(-2.851)
    return d@np.array([[c,0,-s],[0,1,0],[s,0,c]])

def packet(folder):
    raw=(folder/'Cherry.bytes').read_bytes()
    header=raw[:76]
    assert int.from_bytes(header[:4],'little')==9
    expected=sorted(catalog['records'],key=lambda q:catalog['result']['packets'][q['id']]['index'])
    assert expected[2]['id']==home
    centers=np.frombuffer(header,'<f4',18,4).reshape(9,2)
    assert np.array_equal(centers,np.array([q['xz']for q in expected],'<f4'))
    centers=np.vstack((centers,[681.45,-1073.5]))
    faces=np.frombuffer(raw,'<f4',offset=76).reshape(2,-1,3,3)
    xyz,paint=faces
    assert np.isfinite(faces).all()
    pos=xyz[:,:,[0,2]].astype(float)
    mid=pos.mean(axis=1)
    # Recompute ownership and the canonical run table independently of
    # the exporter. This detects two identical faces assigned to one slot.
    ids=np.argmin(np.sum((mid[:,None]-centers)**2,axis=2),axis=1)
    assert (np.sum((pos-centers[ids,None])**2,axis=2)<44**2).all()
    runs=np.r_[0,np.flatnonzero(ids[1:]!=ids[:-1])+1,len(ids)]
    words=[0x3148434c,len(ids),10]
    groups=ids[runs[:-1]]
    for key in range(10):
        rows=np.flatnonzero(groups==key)
        assert len(rows)
        words.append(len(rows))
        for i in rows:words.extend([runs[i],runs[i+1]-runs[i]])
    assert (folder/'LoopPackets.bytes').read_bytes()==np.asarray(words,'<u4').tobytes(),'unassigned or reordered triangle'
    return faces,ids

def rows(a):
    return np.ascontiguousarray(a.transpose(1,0,2,3)).reshape(-1,18).view('V72').ravel()

def plants(before,after):
    a,b=[read_json(p/'LoopPlants.json') for p in (before,after)]
    c,d=a.pop('plantings'),b.pop('plantings')
    assert a==b and len(c)==len(d)==144,'yard platforms, parked cars, mapped trees or hoop changed'
    moved=[i for i,(x,y)in enumerate(zip(c,d))if x!=y]
    assert moved==[11,12,13,14],('unexpected moved shrubs',moved)
    cos,sin=math.cos(-2.84982),math.sin(-2.84982)
    for i,(u,v)in zip(moved,[(-4.31,10.60),(-2.78,10.90),(-1.25,10.62),(.16,10.49)]):
        x,y=c[i],d[i]
        assert x[0]==y[0] and x[4:]==y[4:]
        assert math.dist([y[1],y[3]],[662+u*cos-v*sin,-1016+u*sin+v*cos])<1e-6
    return moved

def yard(before,after):
    a,b=[np.frombuffer((q/'YardSurface.bytes').read_bytes(),'u1').reshape(768,864,4)for q in (before,after)]
    j,i=np.where(np.any(a!=b,axis=2))
    assert len(j)==842 and np.array_equal(a[:,:,3],b[:,:,3])
    x=552+(i+.5)/4
    z=-1176+(j+.5)/4
    bounds=[x.min(),z.min(),x.max(),z.max()]
    assert bounds==[660.875,-1027.875,672.625,-1015.125]
    assert np.sum(a!=b,axis=(0,1)).tolist()==[708,478,41,0]
    return dict(texels=len(j),bounds=bounds,channels=[708,478,41,0])

def segment(faces):
    xyz,tag=faces
    assert len(xyz)>0
    p=local(xyz)
    written=tag[:,0,0]
    ids=written[written<0]
    labels=Counter(ids.tolist())
    assert set(labels)<={-17,-27}
    return dict(faces=len(xyz),concrete=labels[-17],mulch=labels[-27],
                lower=np.round(p.min((0,1)),5).tolist(),upper=np.round(p.max((0,1)),5).tolist(),
                hash=sha256(np.ascontiguousarray(faces)).hexdigest())

def registration(target,bank,grass):
    path=hearth/'scripts/field/hearth/approach.json'
    assert digest(path)=='30f7e357bbd75769e2646ee321c0732f0c7c23e9e2f90ec1d50adde9e78da2e0'
    survey=read_json(path)['survey']
    reference=sh.Polygon(survey['2428']['uv'])
    def polys(tag):return sh.polygons(local(target[0,target[1,:,0,0]==tag])[:,:,[0,2]])
    tiles=polys(-17)
    assert len(tiles)==55
    walk=sh.union_all(tiles)
    assert walk.geom_type=='Polygon' and not walk.interiors and walk.is_valid
    assert abs(walk.area-sh.area(tiles).sum())<1e-8
    coverage=reference.intersection(walk).area/reference.area
    assert coverage>.99998 and walk.boundary.hausdorff_distance(reference.boundary)<.0241
    assert not walk.intersects(sh.union_all(polys(-27)))
    # The garage-side tie-in extends only the surveyed joint onto asphalt.
    assert .0338<walk.intersection(sh.union_all(polys(-2))).area<.0339
    assert walk.distance(sh.union_all(sh.polygons(local(grass)[:,:,[0,2]])))>.06
    walls=sh.union_all(sh.polygons(local(bank)[:,:,[0,2]]))
    runs=sorted(sh.get_parts(walls),key=lambda g:g.bounds[0])
    assert len(runs)==2 and walls.distance(walk)>.037
    for run,key in zip(runs,('1405','1406')):
        line=sh.LineString(survey[key]['uv'])
        assert run.buffer(.006).covers(line) and line.hausdorff_distance(run.boundary)<.133
    return dict(publicRecord=2428,coverage=round(coverage,7),area=round(walk.area,5),
                returnIds=[1405,1406],wallGapMM=round(walk.distance(walls)*1000,3))

def grade(mesh,selected):
    # Check the points that drive the runtime height calculation against
    # the frozen grade field, including every edge midpoint and centroid.
    for path in ('scripts/graded-height.mjs','scripts/terrain.mjs','src/geo.js',
                 'native/data/survey.bin','Unity/Assets/StreamingAssets/Amherst/grading.bin',
                 'Unity/Assets/StreamingAssets/Amherst/overpasses.bin'):
        trusted(path)
    xyz=mesh[0,selected].astype(float)
    points=np.concatenate((xyz,xyz.mean(axis=1,keepdims=True),.5*(xyz+np.roll(xyz,1,axis=1))),axis=1)
    js="""import {readFileSync} from 'node:fs'
import {height} from './scripts/graded-height.mjs'
const input=JSON.parse(readFileSync(0,'utf8'))
process.stdout.write(JSON.stringify(input.map(row=>row.map(([x,y,z])=>y-height(x,z)))))"""
    env=dict(os.environ,AMHERST_GRADE_INPUT=str((prior/'StreamingAssets/Amherst/grading.bin').resolve()))
    out=subprocess.check_output([node,'--input-type=module','-e',js],cwd=base,env=env,
                                input=json.dumps(points.tolist()).encode())
    lift=np.array(json.loads(out))
    assert lift.shape==points.shape[:2]
    expected=np.where(mesh[1,selected,0,0]==-2,.026,.036)
    deviation=float(np.max(np.abs(lift-expected[:,None])))
    assert deviation<.00002
    return dict(facets=len(xyz),samples=int(lift.size),maxErrorMM=round(1000*deviation,6))

def delta(a,b,owner,changed):
    # Isolate only the western downpipe, western garden plus path,
    # fitted stone return and 17 clumps by their exact old face ordinals.
    begin,left,right,end=51391,56407,61076,61796
    assert len(owner)==264196 and (owner[begin:end]==2).all()
    at=np.flatnonzero(rows(b)==rows(a[:,left:left+1])[0])
    assert len(at)==1
    i=int(at[0])
    j=i+right-left
    k=end+len(changed)-len(owner)
    assert (i,j,k)==(56184,60853,61403) and (changed[begin:k]==2).all()
    grass=k+(73124-end)
    for source,target in ((a[:,:51231],b[:,:51231]),(a[:,51273:begin],b[:,51273:begin]),
                          (a[:,left:right],b[:,i:j]),(a[:,end:73124],b[:,k:grass]),(a[:,73192:],b[:,grass+68:])):
        assert source.tobytes()==target.tobytes(),'altered face, UV, material or order outside the west bed, return and walk'
    assert np.array_equal(a[1,51203:51297],b[1,51203:51297])
    assert np.array_equal(a[1,73124:73192],b[1,grass:grass+68])
    translation=(b[0,grass:grass+68]-a[0,73124:73192]).reshape(17,12,3)
    assert np.ptp(translation,axis=1).max()<.00013,'changed blade orientation or scale'
    assert np.all(owner[51203:51391]==2) and np.all(owner[73124:73192]==2)
    old=np.concatenate((a[:,51231:51273],a[:,begin:left],a[:,right:end],a[:,73124:73192]),axis=1)
    new=np.concatenate((b[:,51231:51273],b[:,begin:i],b[:,j:k],b[:,grass:grass+68]),axis=1)
    assert np.array_equal(owner[:begin],changed[:begin]) and np.array_equal(owner[end:],changed[k:])
    common=sum((Counter(map(bytes,rows(old)))&Counter(map(bytes,rows(new)))).values())
    assert len(owner)-old.shape[1]+common==258350
    geometry=registration(b[:,changed==2],b[0,j:k],b[0,grass:grass+68])
    return dict(old=segment(old),new=segment(new),westEnd=i,bankStart=j,bankEnd=k,
                matching=len(owner)-old.shape[1]+common,removed=old.shape[1]-common,added=new.shape[1]-common,
                survey=geometry)

def lots(folder,control=False):
    reference=prior/'Resources'
    for name in lot_files:trusted(assets/'Resources'/name)
    a,owner=packet(reference)
    assert len(owner)==264196 and (owner==2).sum()==56797
    report=dict(address=home,originalFaces=len(owner),originalHomeFaces=56797,packet=2)
    if control:return report
    for name,stamp in zip(lot_files,[
            '77279b8f532a06934159a4e2b4bdf092e152a69acb1fe8ff65061a599fc26fa2',
            'fbe45a16e32c186a85cd2658c18f5e2d92b454ae9b062e244bf268aafb81fa4c',
            '3d2ec26ea023a3dc6af8e0a16c1014a7297c12e036972204725049f0c584c823',
            '9154106df5c11763fd8eb6ebb4e8824d4fc301fad25e63b0bd28271f82a093de']):
        assert digest(folder/name)==stamp,('unreviewed Cherry change',name)
    b,changed=packet(folder)
    ids=[int(x)for x in np.flatnonzero(np.bincount(owner)!=np.bincount(changed))]
    assert ids==[2],('unrelated packet count',ids)
    # Reproduce Hearth.ReadApproach's first-vertex gate, including all
    # slot-8 aliases. No other lot gains a new support or loses one.
    first=b[0,:,0]
    tags=b[1,:,0,0]
    selected=np.isin(tags,[-2,-30,-17])&(first[:,0]>=654)&(first[:,0]<=686)&(first[:,2]>=-1042)&(first[:,2]<=-1011)
    assert np.array_equal(selected,(changed==2)&np.isin(tags,[-2,-17]))
    assert Counter(tags[selected].tolist())=={-2:172,-17:55}
    for axis,lo,hi in ((0,654,686),(2,-1042,-1011)):
        limits=b[0,selected,:,axis]
        assert limits.min()>=lo and limits.max()<=hi
    panes=a[1,:,0,0]==-8
    assert np.bincount(owner[panes],minlength=10).tolist()==[46,52,62,46,70,46,42,50,70,0]
    assert np.array_equal(a[:,panes],b[:,tags==-8])
    report.update(faces=len(changed),homeFaces=int((changed==2).sum()),windowQuads=int(panes.sum())//2,
                  grade=grade(b,selected),moved=plants(reference,folder),
                  yard=yard(reference,folder),geometry=delta(a,b,owner,changed))
    return report

def siding(blob,folder):
    assert struct.unpack_from('<4sIII',blob)==(b'LAP1',688,2048,512)
    assert len(blob)==16+688*44+2048*512*4
    assert sha256(blob).hexdigest()=='f950f6a599eca2fac07354fa478e2fffd5a40b5ce9b9630a76331c6569b74aca'
    table=np.frombuffer(blob,'<f4',688*11,16).reshape(688,11)
    groups,index=table[:,:2].view('<i4').T
    assert (groups==2).all() and index.min()>=0 and (np.diff(index)>0).all()
    p=table[:,2:5]
    uv=table[:,5:].reshape(-1,3,2)
    assert np.isfinite(uv).all() and (np.ptp(uv[:,:,1],axis=1)==15/512).all()
    d=uv[:,1:]-uv[:,:1]
    assert np.min(np.abs(d[:,0,0]*d[:,1,1]-d[:,0,1]*d[:,1,0]))>.0048
    for root in (prior/'Resources',folder):
        faces,owners=packet(root)
        selected=faces[:,owners==2][:,index]
        assert np.array_equal(selected[0,:,0],p),'stale LAP1 board reference'
        # Includes all corners, winding and original uncompressed swatches.
        assert sha256(np.ascontiguousarray(selected)).hexdigest()=='24e926a23384c0071c0823932d449537c908c0eac3db09845f08162be03f6f91'
        assert (selected[1]>.39).all() and (selected[1]<.79).all()
    return dict(faces=len(index),owner=home,mapSize=[2048,512])

def layers(folder):
    blob=(folder/'Hearth.bytes').read_bytes()
    assert blob[:4]==b'HRT1'
    pos=4
    out=[]
    for label in ('siding','porch','garden','turf'):
        n=struct.unpack_from('<i',blob,pos)[0]
        pos+=4
        assert 0<n<=len(blob)-pos,('invalid Hearth section',label)
        out.append(blob[pos:pos+n])
        pos+=n
    assert pos==len(blob),'trailing Hearth data'
    return out

def overlay(blob):
    assert len(blob)>0 and len(blob)%72==0
    mesh=np.frombuffer(blob,'<f4').reshape(2,-1,3,3)
    assert np.isfinite(mesh).all()
    pos,tag=mesh
    area=np.linalg.norm(np.cross(pos[:,1]-pos[:,0],pos[:,2]-pos[:,0]),axis=1)
    textured=tag[:,0,0]<0
    assert (tag[textured,:,0]==tag[textured,:1,0]).all()
    assert (tag[~textured]>=0).all() and (tag[~textured]<=1).all()
    values=local(pos)
    assert np.all(np.abs(pos-[662,-12.367,-1016])<[18,6,13]),'new detail escaped original lot'
    return dict(faces=len(pos),minDoubleArea=round(float(area.min()),10),
                bounds=np.round([values.min((0,1)),values.max((0,1))],4).tolist(),
                materials=Counter(tag[textured,0,0].tolist()),digest=sha256(blob).hexdigest())

def hooks(live):
    expected={
        'Neighborhood':'d7d061e744f3f1090a21c3a1da60638e0a87db287b1a5bb3469925f1af35d033',
        'PlayCheck':'584d178427f4e5058c1b38bb08e30ac62981d436bd8585f2b0e36df9be55b39d',
        'CherryLane':'30ece06dcfb87002c89974fe3c228d1a32acc88050a70d69ee994bf6461e4375',
        'Homecoming':'39495c3c07e02b93ff065c248cf3f83d0db4c4549a1017bf9454fcf7cf86140f',
        'HearthCamera':'364837689e69eed1b27f2cd37f12d9772cbf68be455c27ee03cf29c66a30f483',
        'Hearth':'e1b4b9823d8eb2ffcffd9b22d912ae40b36aa786a5ea85e8c30fdc8917dc5401',
        'HearthWalk':'d3d530f9459803e8721a5a86128689fbf5b4fda9289f137891a449118ba4697a',
        'HearthSiding':'584cd3f8a9e3b40610d044f1a2bf6bc6cc30fea7a0dbbc00d044a17f31fdd06f',
        'HearthGarden':'f237de9771f4a64c65e1f54adb58e331af5d4d738eea92fbed46a6035d17fd2f',
    }
    for name,value in expected.items():
        assert digest(live/f'Amherst/{name}.cs')==value,('review Cherry hook',name)

def intended(folder,before,faces):
    blocked=np.zeros((768,864),bool)
    triangles=faces[0,np.isin(faces[1,:,0,0],[-1,-2,-14,-17,-27])][:,:,[0,2]]
    xy=(triangles.astype(float)-[552,-1176])*4-.5
    mins=np.floor(xy.min(1)).astype(int)-1
    maxs=np.ceil(xy.max(1)).astype(int)+2
    for (x,z),(u,v)in zip(mins,maxs):
        if u>0 and v>0 and x<864 and z<768:
            blocked[max(z,0):v,max(x,0):u]=True
    i,j=np.meshgrid(np.arange(352,532),np.arange(530,695))
    i,j=i.ravel(),j.ravel()
    idx=j*864+i
    x=552+(i+.5)/4
    z=-1176+(j+.5)/4
    u,y,v=local(np.stack((x,np.zeros(len(x)),z),axis=1)).T
    clamp=lambda q:np.clip(q,0.,1.)
    weight=clamp(np.minimum.reduce([u+16,15-u,v+9,20-v])/2.6)
    pick=(weight>0)&(~blocked[j,i])&(before[idx,0]<=213)
    idx,x,z,u,v,weight=[q[pick]for q in (idx,x,z,u,v,weight)]
    plants=read_json(folder/'LoopPlants.json')
    centers=[(670.94,-1024.56,.81)]
    centers.extend((r[1],r[3],min(1.18,r[5]*3.7))for r in plants['plantings']
                   if 645<r[1]<681 and -1037<r[3]<-1000)
    centers.extend((a,b,1.12+.052*h)for a,b,h in plants['orchard']
                   if 640<a<683 and -1044<b<-1000)
    noise=np.sin(3.2*x+1.1*z)*np.cos(2.73*z-1.12*x)
    waves=.41*np.cos(.48*u+.63*v+.51*np.sin(.83*v))+.33*np.sin(.28*u-.61*v)+.26*np.sin(.92*u+.16*v)
    wear=clamp((waves+.15*noise-.05)*1.6)
    radius=np.minimum.reduce([np.hypot(x-a,z-b)/r for a,b,r in centers])+.095*noise
    shade=clamp(1-.76*radius)**2
    bed=clamp((1.46-radius)*1.38)
    red,green,blue,alpha=before[idx].astype(float).T
    rgb=np.column_stack((red+weight*((218-red)*shade+9*wear),
                         green+weight*np.maximum(192*bed+28*wear-green,0),blue,
                         alpha+weight*(30*waves-27*wear+12*noise-23*bed)))
    target=before.copy()
    target[idx]=np.clip(np.floor(rgb+.5),0,255).astype('u1')
    return idx,target


def meadow(patch,folder):
    # Decode the run list exactly as HearthGarden.cs applies it. Recompute
    # allowed points and channel values independently from the packed mesh.
    before=np.frombuffer((folder/'YardSurface.bytes').read_bytes(),'u1').reshape(768*864,4)
    after=before.copy()
    total=struct.unpack_from('<i',patch)[0]
    assert total==395
    assert sha256(patch).hexdigest()=='f736586463170bfeb931086871579e49329432c1407e1eb77f8691f5fad46fc1'
    pos,previous,words=4,0,0
    claimed=np.zeros(len(before),bool)
    for row in range(total):
        start,n=struct.unpack_from('<iH',patch,pos)
        pos+=6
        assert n>0 and previous<=start<=len(before)-n and start%864+n<=864
        after[start:start+n]=np.frombuffer(patch,'u1',n*4,pos).reshape(n,4)
        claimed[start:start+n]=True
        pos+=n*4
        previous=start+n
        words+=n
    assert pos==len(patch) and words==10019
    faces,_=packet(folder)
    idx,expected=intended(folder,before,faces)
    assert np.array_equal(np.flatnonzero(claimed),idx)
    assert np.array_equal(expected,after)
    changed=np.flatnonzero(np.any(before!=after,axis=1))
    assert len(changed)==9431 and np.array_equal(before[:,2],after[:,2])
    assert np.sum(before!=after,axis=0).tolist()==[4137,3222,0,8736]
    assert sha256(after).hexdigest()=='66653fe0c0a932c97e617ddd28cf25ff02a86ac7cb274ff1af712203bf1ea853'
    x=552+(changed%864+.5)/4
    z=-1176+(changed//864+.5)/4
    pts=np.stack((x,z),axis=1)
    loc=np.frombuffer((folder/'Cherry.bytes').read_bytes(),offset=4,count=18,dtype='<f4').reshape(9,2)
    dist=np.linalg.norm(pts[:,None]-np.vstack((loc,[681.45,-1073.5])),axis=2)
    assert (np.argmin(dist,axis=1)==2).all()
    assert np.min(np.partition(dist,1,axis=1)[:,1]-dist[:,2])>1.05
    clearances={}
    for key in (-2,-14,-17,-27):
        polys=faces[0,faces[1,:,0,0]==key][:,:,[0,2]]
        keep=(polys[:,:,0].max(1)>644)&(polys[:,:,0].min(1)<684)&(polys[:,:,1].max(1)>-1041)&(polys[:,:,1].min(1)<-1000)
        assert np.any(keep)
        distance=sh.distance(sh.points(pts),sh.union_all(sh.polygons(polys[keep].astype(float)))).min()
        assert distance>.54
        clearances[key]=round(float(distance),5)
    data=folder.parent/'StreamingAssets/Amherst'
    index=read_json(data/'index.bin')
    with (data/'world.bin').open('rb') as stream:
        for key,n in [('4,-8',8869),('4,-7',562)]:
            offset,count,size=index[key]
            stream.seek(offset)
            page=core['cell'](stream.read(count),size)
            sel=np.floor(z/144)==int(key[-2:])
            assert sel.sum()==n and (np.floor(x[sel]/144)==4).all()
            grid=np.frombuffer(page[1],'u1').reshape(288,288,4)
            colors=grid[np.floor((z[sel]%144)*2).astype(int),np.floor((x[sel]%144)*2).astype(int)]
            assert set(map(tuple,colors[:,:3]))<={(111,139,67),(146,155,67)},'turf escaped grass grid'
    return dict(records=total,samples=words,changed=len(changed),channels=np.sum(before!=after,axis=0).tolist(),
                bounds=[x.min(),z.min(),x.max(),z.max()],patch=sha256(patch).hexdigest(),
                clearanceMeters=clearances,renderedYard=sha256(after).hexdigest())

def fittings(folder,trim,flowers):
    # The narrowest gap on the new panel is at the top of the western
    # return. Measure packed Float32 surfaces including the coping.
    xyz=np.frombuffer(trim,'<f4').reshape(2,-1,3,3)
    parts=[
        ('porch',0,6924,'b371ccd3deec94fc234643f256178e2ad69e6815f7e824f9493ca505566554a0'),
        ('garage',6924,9135,'a2efb7c735da5b6b3574d025cbbfc3a91267879c7eae45474fbcd9deb3707a3f'),
        ('trellis',9135,9719,'f400ac23c24d22b555252b996db5742ed40e32fb9e5737ea0cefbcf4b944c409'),
    ]
    for key,begin,end,pin in parts:
        assert sha256(np.ascontiguousarray(xyz[:,begin:end])).hexdigest()==pin,key
    mesh,owner=packet(folder)
    def area(pts):return sh.union_all(sh.polygons(local(pts)[:,:,[0,2]]))
    def ground(tag):return area(mesh[0,(owner==2)&(mesh[1,:,0,0]==tag)])
    panel=area(xyz[0,9135:])
    bush=area(np.frombuffer(flowers,'<f4').reshape(2,-1,3,3)[0])
    wall=area(mesh[0,60853:61403])
    path,drive=ground(-17),ground(-2)
    assert panel.distance(wall)>.0169
    assert bush.distance(path)>.686 and bush.distance(drive)>.848
    assert panel.distance(path)>.188 and panel.distance(drive)>.292
    return dict(faces={name:last-first for name,first,last,_ in parts},
                copingGapMM=round(panel.distance(wall)*1000,4),
                clearToWalkMM=round(bush.distance(path)*1000,3),
                clearToDriveMM=round(bush.distance(drive)*1000,3))

def details(live):
    hooks(live)
    folder=live/'Resources'
    assert digest(folder/'Hearth.bytes')=='74b03acac528388ae2dca16b795cff5271d59e9d822c2153f0b5486ece693ab8'
    boards,trim,flowers,patch=layers(folder)
    lap=siding(boards,folder)
    front,plants=overlay(trim),overlay(flowers)
    assert not front['materials'] and not plants['materials']
    assert front['minDoubleArea']>1e-5 and plants['minDoubleArea']>1e-5
    assert front['faces']==9719 and front['digest']=='e6a7805fdae2da190094e7fe94d209b274a95d704222d7a22d6844c71db94e84'
    assert plants['faces']==5878 and plants['digest']=='eecee61c8c8ca24007e4cc75b9f8205e08faeba7a1e4815cd83809fc87b5f6a6'
    footprint=np.frombuffer(flowers,'<f4').reshape(2,-1,3)[0][:,[0,2]]
    assert np.linalg.norm(footprint-[670.94,-1024.56],axis=1).max()<.708
    return dict(siding=lap,joinery=front,garden=plants,fittings=fittings(folder,trim,flowers),
                turf=meadow(patch,folder))

def inventory(root,player,control):
    live=root/assets
    def paths(folder):return {q.relative_to(folder)for q in folder.rglob('*')if q.is_file()}
    expected={Path(k).relative_to(assets)for k in frozen if k.startswith('Unity/Assets/')}
    assert len(expected)==672 and paths(prior)==expected
    code=('Hearth','HearthSiding','HearthWalk','HearthGarden','HearthCamera')
    extras=set() if control else {Path('Resources/Hearth.bytes')}|{Path(f'Amherst/{k}.cs')for k in code}
    metadata={Path(str(p)+'.meta')for p in extras}
    found=paths(live)
    assert found>=expected|extras,('missing assets',(expected|extras)-found)
    assert found<=expected|extras|metadata,('unrelated additions',found-expected-extras-metadata)
    if player:assert metadata<=found,('missing import records',metadata-found)
    listing={p for p in expected if p.parts[0]=='StreamingAssets' and p.suffix!='.meta'}
    assert len(listing)==23
    if player:
        assert listing=={Path('StreamingAssets')/p for p in paths(player/'StreamingAssets')if p.suffix!='.meta'}
    changed=[]
    for p in sorted(expected):
        path=assets/p
        trusted(path)
        reference=frozen[str(path)][1]
        actual=reference if control else digest(live/p)
        if actual!=reference:changed.append(str(p))
        if player and p in listing:
            assert digest(player/p)==actual,('stale signed stream',p)
    required=set() if control else {'Resources/'+name for name in lot_files}|{
        'Resources/MarketGlass.shader','Amherst/Neighborhood.cs','Amherst/PlayCheck.cs',
        'Amherst/Homecoming.cs','Amherst/CherryLane.cs'}
    assert set(changed)==required,('unrelated or missing changes',required^set(changed))
    data=live/'StreamingAssets/Amherst'
    assert len(read_json(data/'index.bin'))==32700
    return dict(preservedAssets=len(expected)-len(changed),changedAssets=changed,
                addedAssets=sorted(map(str,found-expected)),preservedCells=32700,
                signedStreamingFiles=len(listing)if player else 0)

def shader(root):
    path='Resources/MarketGlass.shader'
    original=(prior/path).read_bytes()
    source=(root/assets/path).read_bytes()
    assert sha256(source).hexdigest()=='feec5e5a1af91b9d0af59ff2f9993e96e53db068fb4f4e1ceef7f12b5772436c'
    first=source.index(b"    // Cherry Lane's nine lots")
    end=source.index(b'    float4 Frag(',first)
    assert b'_Time' not in source[first:end]
    trimmed=source[:first]+source[end:]
    for line in (b'   _Cherry("Cherry Lane",float)=0\n',b'    float _Cherry;\n',
                 b'       if(_Cherry>.5)return CherryGlass(i,R,tangent,facing,ray,dist);\n'):
        assert trimmed.count(line)==1
        trimmed=trimmed.replace(line,b'')
    assert trimmed==original,'MarketGlass changes outside the Cherry branch'

def glass_in_player(player,control):
    # Unity stores a serialized property list and the per-pass constant
    # buffer name table in resources.assets. Inspect these after signing.
    lib=ctypes.CDLL('/opt/homebrew/opt/lz4/lib/liblz4.dylib')
    def block(blob,n,flags):
        assert 0<n<=2**24
        if flags&63==0:
            assert len(blob)==n
            return blob
        assert flags&63 in (2,3)
        buf=ctypes.create_string_buffer(n)
        assert lib.LZ4_decompress_safe(blob,buf,len(blob),n)==n
        return buf.raw
    num=core['num']
    with (player/'data.unity3d').open('rb')as f:
        h=f.read(96)
        assert h[:8]==b'UnityFS\0' and num(h,8,'I')[0]==9
        start=h.index(0,h.index(0,12)+1)+1
        full,c,n,flags=num(h,start,'QIII')
        assert full==f.seek(0,2) and flags==0x243
        f.seek((start+35)&~15)
        info=block(f.read(c),n,flags)
        base_offset=(f.tell()+15)&~15
        blocks=num(info,16,'I')[0]
        p=20+18*blocks
        files=num(info,p,'I')[0];p+=4
        table={}
        for _ in range(files):
            off,n,_=num(info,p,'QQI')
            end=info.index(0,p+20)
            table[info[p+20:end]]=(off,n)
            p=end+1
        head,size=table[b'resources.assets']
        pos=0;tail=b''
        marker=b'_House\0\0\x0b\0\0\0Residential\0'
        for j in range(blocks):
            n,c,flags,rel=num(info,20+18*j,'IIHQ')
            if pos+n>head and pos<head+size:
                f.seek(base_offset+rel)
                raw=block(f.read(c),n,flags)
                chunk=tail+raw[max(0,head-pos):min(n,head+size-pos)]
                offset=chunk.find(marker)
                if 68<=offset<=len(chunk)-1024:
                    assert b'_Classroom' in chunk[offset-68:offset]
                    part=chunk[offset:offset+768]
                    prop=b'_Cherry\0\x0b\0\0\0Cherry Lane\0'
                    assert (prop in part)==(not control),'stale MarketGlass property block'
                    assert part.count(b'_Cherry\0')==(0 if control else 2),'stale MarketGlass pass'
                    return
                tail=chunk[-1536:]
            pos+=n
    raise AssertionError('MarketGlass property marker missing')

def signed(app,player,live,control):
    code=player/'Managed/Assembly-CSharp.dll'
    if control:
        assert digest(code)=='1ca1c2349307d035c714bbf121a239c63024f803f64bfef3ad0b35400d470f65'
        assert digest(player/'data.unity3d')=='f8f3cdbf5713be7162d82602bf14c2a868ac4ea6c7f20065e02bdcd11923389a'
    else:
        assert digest(code)=='8d95227122a65da043536ca46e48040ffb35f7cf2428c3fa329b83a304b62ab7'
        assert digest(player/'data.unity3d')=='9fd0dcefc1066b67dc6ec8c0cb6d5e8a2d338a49c718af642ba94599257520e9'
    dll=code.read_bytes()
    for k in ('Hearth','_Cherry','Expected HRT1 details','-hearthWalk','-hearthWeather','Gallery and bay',
              'Foundation garden','175 exposed boards','175 painted clapboards'):
        assert (k.encode('utf-16-le')in dll)==(not control),('wrong Cherry lens',k)
    for k in ('LoadHearth','ReadApproach','HearthFloor','HearthYard','DressSiding',
              'LoadSiding','ReleaseSiding','ApplyGarden','HearthWalk','GalleryRange','GalleryAim'):
        assert (k.encode()+b'\0'in dll)==(not control),('wrong Cherry renderer',k)
    if not control:
        # Inspect the stair cap transition in the compiled player. Older
        # previews used a different blend width at the same four noses.
        ldc=lambda n:b'\x22'+struct.pack('<f',n)
        pos=dll.index(ldc(7.446))
        assert dll.count(ldc(7.446))==1
        window=dll[pos:pos+124]
        assert window.count(ldc(.0675))==2 and window.count(ldc(.135))==1
        assert all(ldc(k)in window for k in (.315,.324,.16))
    core['junction_player'](dll)
    core['core']['stand_player'](dll,False)
    for k in ('Cherry','LoopPackets','LoopPlants','YardSurface','JunctionWalks','WhitneyRoof',
              'JunctionRoof','JunctionHomes','crossingHolds','-junctionWalk','-junctionDrive'):
        assert k.encode('utf-16-le') in dll,('missing earlier loader',k)
    result=core['compiled'](player,live)
    assert len(result['embeddedBytes'])==(60 if control else 61)
    assert result['atlasBC1']=='326fd17a6eb70eafd9c56bf17b23d69bdee0ca20e6e97ecbf8e44e6580b63f67'
    glass_in_player(player,control)
    return dict(path=str(app),**result)

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    selector=cli.add_mutually_exclusive_group()
    selector.add_argument('--control',action='store_true')
    selector.add_argument('--hearth',action='store_true')
    cli.add_argument('--pack',type=Path)
    cli.add_argument('--player',type=Path)
    args=cli.parse_args()
    if args.pack:
        if args.control or args.player or args.hearth:cli.error('--pack checks only staged resources')
        return dict(mode='staged Cherry resources',lots=lots(args.pack))
    app=args.player
    control=args.control or bool(app and app.name=='Amherst Lookout.app' and not args.hearth)
    root=base if control else hearth
    live=root/assets
    player=None
    if app:
        assert app.resolve().is_relative_to(Path.cwd()) and app.suffix=='.app'
        runpy.run_path(str(trusted('scripts/check-unityfs.py')))['check'](app)
        subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
        player=app/'Contents/Resources/Data'
    assets_ledger=inventory(root,player,control)
    records=original_records(root)
    packet_report=lots(live/'Resources',control)
    if not control:
        shader(root)
        packet_report['overlay']=details(live)
    report=signed(app,player,live,control) if app else None
    return dict(mode='Lookout control' if control else 'frozen Hearth release',
                baseline=base.name,assets=assets_ledger,properties=records,
                lots=packet_report,signedPlayer=report)

if __name__=='__main__':
    print(json.dumps(run(),indent=2,allow_nan=False))
