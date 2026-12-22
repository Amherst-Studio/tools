"""Read-only verification of the frozen Hearth to Ridgewalk transition.
Run with the alignment Python from the project root. --control chooses
Hearth. The default and --player use the frozen Ridgewalk sources.
--pack [Unity/Assets] checks isolated geometry against the same sources.
--player 'Amherst Ridgewalk.app' verifies the signed game's data and hooks.

"""
import argparse,ctypes,json,os,runpy,struct,subprocess,zlib
from pathlib import Path
from collections import Counter
from hashlib import sha256,file_digest
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Enable assertions')
assets=Path('Unity/Assets')
base=Path('.source-versions/hearth-release-01')
prior=base/assets
old=prior/'StreamingAssets/Amherst'
manifest=(base/'version.json').read_bytes()
assert sha256(manifest).hexdigest()=='523ea53f7a8b782be299a53aee5b91dc05f792e1758f1f99904dad2bf9de7fcc'
frozen=json.loads(manifest)['files']
assert len(frozen)==1973
key='3,-10'
identifier='116928_906223'
RELEASE={
    'CameraClearance':'531749c18d4aaf5618427fb84f63e5bbd26bda8185eb0f28cffb0bf6d2833b0e',
    'Homecoming':'5eb160280f7a57c6bc87f676b5290991119ad9c1627a33ad1786a32c2524fbc9',
    'Horizon':'9223f6cbc355cd1f2603974103deb06525eefca62ec1e554aef16a248865234f',
    'ManualDriveCheck':'f43555def991b8a16e93d70460c3a9788c5c9f65535726d2a3a5b51baa57359a',
    'Neighborhood':'2eb81db19183e57b0154a6a9e677e164aa65ef875a6c059d552b4ea929160a4d',
    'PlayCheck':'fbe60cc8fb4c9379e8d86cd92130c32386f318775090cfbf8246a070831a874b',
    'Ridge':'c87899b6cc6db3200f5c2212a16091b46d2fb98914100de43fae230981622a8a',
    'RidgeDrive':'ae6366d26038c07f4447f14b88ddac57f8362cf654e102a135c442377f7f87e3',
    'RidgeRear':'7404979fd830fc959c789b96b5dc8297cfe76c591453966dcb367b1ee451652c',
    'RidgeWalk':'7afec9aebe9604cfc9d65e8571f573e1042f11a7838dca765df4f721a418a55e',
    'RidgeWeather':'bc7a75ae47c7209c23483761e9c63d3d27cf18d9d1eef0ea8d1d6ee5cd54baf3',
    'Skyline':'5096ea5c77f3d2cec341e38ddd6edc29a6a8a6aa9961f21e1e645ff06d77f54b',
    'Canopy':'293e5e52b85537df3fed84ae10bdf1e124e87730d91e9bebd0d737b57531976c',
    'WireTrees':'87f7918e205e5967a4ae77ae490b0e8750fbcddbc051eb3c5be94bf644403afa',
    'Woodland':'40917e68577861a24fc6eaec448029d6a1471e43e4646f9090f557616181c15a',
    'WorldData':'06439471345098f278e89358df1c22d9773032df4c02ed8f3cc81e7aad5242c0',
}
CENTRAL_BC1='2f0a8f8a505aed23316f4d2f48beb583af297f3a0d58765ddefcbb5c72de3aec'

def digest(path):
    with path.open('rb')as f:return file_digest(f,'sha256').hexdigest()

def trusted(name):
    path=base/name
    assert digest(path)==frozen[str(name)][1],('damaged Hearth reference',str(name))
    return path

# Codecs and legacy source checks come only from verified, immutable trees.
hearth=runpy.run_path(str(trusted('scripts/field/hearth/check.py')))
wood=runpy.run_path(str(trusted('scripts/field/junction/check-woodland.py')))
node=hearth['node']
core=hearth['core']
decode=core['decode']
stream=Path('StreamingAssets/Amherst')
target=Path('.source-versions/ridgewalk-release-01')
endpoint=(target/'version.json').read_bytes()
assert sha256(endpoint).hexdigest()=='8a159ffb34da3f769afbe6d480c5de80eb1fda718d2479e262ee51254cfed071'
ridgeFiles=json.loads(endpoint)['files']
assert len(ridgeFiles)==2048
ridge=target/'scripts/field/ridge'

def ledger(folder):
    # Preserve cell order and all compressed lengths, decompressed lengths
    # and byte sequences except the selected cell. Offsets must remain dense.
    index=decode((folder/'index.bin').read_bytes())
    assert len(index)==32700 and key in index
    start=0
    for offset,n,size in index.values():
        assert offset==start and n>0 and size>0
        start+=n
    assert (folder/'world.bin').stat().st_size==start
    return index

def world(folder,control):
    a,b=ledger(old),ledger(folder)
    assert list(a)==list(b)
    assert all(a[k][1:]==b[k][1:]for k in a if k!=key)
    left,n,size=a[key]
    right,m,new_size=b[key]
    assert left==right
    with (old/'world.bin').open('rb')as f,(folder/'world.bin').open('rb')as g:
        def same(n):
            while n:
                take=min(n,2**22)
                buf=f.read(take)
                assert len(buf)==take and buf==g.read(take),'unrelated packed cell changed'
                n-=take
        same(left)
        before=f.read(n)
        after=g.read(m)
        assert (before==after)==control
        same((old/'world.bin').stat().st_size-left-n)
        assert not f.read(1) and not g.read(1)
    def unpack(blob,n):
        row,pixels,faces=core['cell'](blob,n)
        return row,pixels,core['triangles'](faces)
    if not control:
        # The new gable changes no Ridgeline poses, contacts, roads or terrain.
        raw=zlib.decompress(after)
        stop=4+int.from_bytes(raw[:4],'little')+288**2*4
        assert stop==339154
        assert sha256(raw[:stop]).hexdigest()=='111b2cd8b9c80a4dcbd6075f814943bdf9056e73d306fae76575c0826689dab4'
    prev,rgba,a=unpack(before,size)
    cur,pixels,b=unpack(after,new_size)
    assert len(a)==32460 and list(map(len,prev))==[15,52,0,1]
    assert rgba==pixels,'vegetation, surface or land cover changed'
    assert prev[0]==cur[0] and prev[2:]==cur[2:] and cur[3]==[717]
    assert np.isfinite(a).all() and np.isfinite(b).all()
    report=dict(identicalCells=32700-int(not control),key=key,poses=len(cur[0]),
                colliders=len(cur[1]),road=cur[3],faces=len(b),previousFaces=len(a))
    return report,prev,cur,a,b

def gable(strip):
    # Identical one-time trim insertion in both detail levels, after
    # the intact attic and rear, before any site treatments.
    assert len(strip)==222 and strip[:,1].min()>=0 and strip[:,1].max()<=1
    assert sha256(strip.swapaxes(0,1).tobytes()).hexdigest()=='26b715c0f50669772593c2e207bd104f29ae003c90eb186ac7f592c54c606b85'

def terrain(faces):
    p=faces[np.isin(faces[:,1,0,0],[-2,-17]),0][:,:,[0,2]]
    assert len(p)
    obj=sh.union_all(sh.polygons(p.astype(float)))
    j,i=np.mgrid[0:290,0:290]*.5-.25
    return sh.dwithin(sh.points(i+432,j-1440),obj,.74)

def masks(live,oldLot,newLot):
    walk=core['walk_pages']
    margins=core['margins']
    x,y=walk(old),walk(live/stream)
    u,v=[margins(d/'Resources/CurbMargins.bytes')for d in (prior,live)]
    assert len(x)==889 and len(u)==395 and key in u
    for orig,target in ((x,y),(u,v)):
        assert list(orig)==list(target)
        assert [k for k in orig if orig[k]!=target[k]]==[key]
    a,b=core['page_pixels'](x[key]),core['page_pixels'](y[key])
    assert np.array_equal(a[:,:,:2],core['margin_pixels'](u[key]))
    assert np.array_equal(b[:,:,:2],core['margin_pixels'](v[key]))
    assert np.array_equal(a[:,:,[0,2,3]],b[:,:,[0,2,3]])
    assert np.array_equal(a[:,:,1]&254,b[:,:,1]&254)
    occupied=a[:,:,1]&1
    was,now=terrain(oldLot),terrain(newLot)
    assert np.all(occupied[was]==1)
    # Derive the complete delta directly from the emitted walk and drive.
    expected=((occupied==1)&~was)|now
    assert np.array_equal(b[:,:,1]&1,expected),'unrelated occupancy change'
    j,i=np.where((occupied==1)&~expected)
    assert (i*.5+431.75).tolist()==[478.25]*3
    assert (j*.5-1440.25).tolist()==[-1352.25,-1351.75,-1351.25]
    assert np.sum((occupied==0)&expected)==95
    return dict(unchangedWalks=len(x)-1,unchangedMargins=len(u)-1,
                released=3,added=95),a,b

def far(live):
    def parts(path):
        data=path.read_bytes()
        n,=struct.unpack_from('<I',data)
        i=4+8*n
        result={}
        while i<len(data):
            x,z,size=struct.unpack_from('<iii',data,i);i+=12
            assert (x,z)not in result and size and not size%72 and i+size<=len(data)
            result[x,z]=data[i:i+size]
            i+=size
        assert i==len(data)
        return data[:4+8*n],result
    addr,p=parts(prior/'Resources/Roofscape.bytes')
    addq,q=parts(live/'Resources/Roofscape.bytes')
    assert addr==addq and len(addr)==4+8*963
    homes=np.frombuffer(addr,'<f4',offset=4).reshape(-1,2)
    assert ((homes==np.array([485.9,-1345.3],dtype='f')).all(1)).sum()==1
    assert len(p)==254 and list(p)==list(q)
    assert [k for k in p if p[k]!=q[k]]==[(3,-10)]
    before,after=[np.frombuffer(d[3,-10],'<f4').reshape(2,-1,9)for d in (p,q)]
    assert before.shape[1]==192 and after.shape[1]==112
    assert before[:,:112].tobytes()==after.tobytes()
    roof=live/'Resources/RidgeRoof.bytes'
    new,blocks=parts(roof)
    assert new==bytes(4) and list(blocks)==[(3,-10)]
    data=blocks[3,-10]
    js="""import {ridgeRoofBytes}from './scripts/field/ridge/far.mjs'
process.stdout.write(ridgeRoofBytes())"""
    assert subprocess.check_output([node,'--input-type=module','-e',js],cwd=target)==roof.read_bytes()
    distant=core['triangles'](core['unpack'](data))
    assert len(distant)==11866
    gable(distant[11644:])
    retained=distant[:11644]
    priorRoof=roof.read_bytes()[:12]+struct.pack('<I',11644*72)+retained.swapaxes(0,1).tobytes()
    assert sha256(priorRoof).hexdigest()=='8324aeb9fefec33e1c64e6f6ed21f64f97004bfd1278055c5126139918894d96'
    assert kept(retained,True)==11480
    return dict(retainedFromPilot=11480,addresses=len(homes),otherBlocks=len(p)-1,neighborFaces=112,ridgeFaces=len(data)//72)



def replay(root):
    js=r"""import {Model} from './src/models.js'
import {homeTiles} from './scripts/house-sites.mjs'
import {houseMesh,terrainPatch} from './scripts/hillside.mjs'
import {frontBeds} from './scripts/gable-gardens.mjs'
const [,,h]=homeTiles.get('3,-10')
const near=new Model(),walk=new Model(),shrubs=[]
const front=houseMesh(near,h,shrubs,null,null)
frontBeds(near,h,front)
const wall=new Model()
if(h.townStructure===4623){
 (await import('./scripts/field/ridge/border.mjs')).ridgeBorder(near)
 ;(await import('./scripts/field/ridge/garden.mjs')).ridgeGarden(near)
 ;(await import('./scripts/field/ridge/wall.mjs')).wall1014(wall)
}
for(const tri of h.drive.surface.walk.triangles)terrainPatch(walk,tri,.036,(m,pts)=>{
 for(const [x,y,z]of pts){m.pos.push(x,y,z);m.col.push(-17,x/3.4,z/3.4)}
})
process.stdout.write(JSON.stringify({rects:h.rects,shrubs})+'\n')
for(const m of [near,walk,wall]){
 const n=Buffer.alloc(4);n.writeUInt32LE(m.pos.length/9)
 process.stdout.write(n)
 for(const row of [m.pos,m.col])process.stdout.write(Buffer.from(Float32Array.from(row).buffer))
}"""
    raw=subprocess.check_output([node,'--input-type=module','-e',js],cwd=root)
    head,data=raw.split(b'\n',1)
    info=decode(head)
    parts=[]
    for _ in range(3):
        n,=struct.unpack_from('<I',data)
        parts.append(np.frombuffer(data,'<f4',18*n,4).reshape(2,n,3,3).swapaxes(0,1))
        data=data[4+72*n:]
    assert not data
    return info['rects'],info['shrubs'],*parts

def contacts(b,near):
    # Reproduce the runtime asphalt gate. Check that it claims all 210
    # driveway triangles, and none of the other 458 in the same tile.
    x,y,z=b[:,0].swapaxes(0,2)
    selected=(b[:,1,0,0]==-2)&((x>=456.95)&(x<=490.94)&(z>=-1365.72)&(z<=-1351.50)).all(0)
    assert selected.sum()==210 and (b[:,1,0,0]==-2).sum()==668
    assert b[selected].tobytes()==near[near[:,1,0,0]==-2].tobytes()
    rear=decode((ridge/'rear.json').read_bytes())
    assert rear['id']==identifier and rear['base']==-16.74
    upper=near[near[:,1,0,0]==-30,0].astype(float)
    assert len(upper)==65
    assert np.max(np.ptp(upper[:,:,1],axis=1))==0
    c,s=np.cos(rear['yaw']),np.sin(rear['yaw'])
    uv=(upper[:,:,[0,2]]-[rear['x'],rear['z']])@np.array([[c,-s],[s,c]])
    polygons=sh.polygons(uv)
    ys=upper[:,0,1]-rear['base']
    # Validate the two deck plates and all stair treads in the town
    # frame. Restrict tolerances to Float32 coordinates at 1.35 km.
    def plate(expected,level):
        p=sh.Polygon(expected)
        idx=np.abs(ys-level)<.000002
        cover=sh.union_all(polygons[idx])
        assert cover.is_valid and p.hausdorff_distance(cover)<.00015
        assert cover.symmetric_difference(p).area<.003
        assert cover.contains(p.representative_point())
    for item in rear['plates']:plate(item['ring'],item['h'])
    for flight,name,count in zip(rear['runs'],[7761,7764],[12,11],strict=True):
        assert flight['id']==name and len(flight['treads'])==count
        for j,t in enumerate(flight['treads']):
            height=flight['peak']-(count-j)*flight['rise']
            assert abs(t['h']-height)<.000002
            plate(t['ring'],t['h'])
    for v,z,h in [(6.77,8.08,.815),(8.08,8.39,.683),(8.39,8.7001381,.55)]:
        plate([[1.1,v],[4.4,v],[4.4,z],[1.1,z]],h)
    return dict(drive=210,front=3,rear=23,deck=2)

def kept(block,far=False):
    # Against the reviewed pilot, only two toe pairs, their rectangular
    # stringers and ten supports changed. Far detail removes 3,254 earlier
    # faces. The retained sequences are pinned across every gap.
    ranges=[(13614,13622),(13754,13778),(13782,13790),(13914,13938)]
    ranges.extend((13952+36*i,13962+36*i)for i in range(10))
    index=np.ones(len(block),bool)
    for start,end in ranges:
        if far:start-=3254;end-=3254
        index[start:end]=False
    assert (~index).sum()==164
    common=block[index]
    assert sha256(common.tobytes()).hexdigest()==(
        '9f0b5ef1479ef1e6c8598b2fd3aaaf491b64289befce4ddc1b8f65561901a093'if far else
        'c8dc4bd3aabdcdd113cd9a25af28dcb19da220f43e44ef3fd7bb213c374e05d4')
    return len(common)

def camera_rails(live):
    # Scan only metadata, including records crossing cell boundaries.
    # Mirror RidgeRail in float32. The .195 m lens clearance must select
    # all nine measured guard locations and no unrelated footprint.
    F=np.float32
    c,s=np.cos(F(1.3042073)),np.sin(F(1.3042073))
    found=[]
    folder=live/stream
    with (folder/'world.bin').open('rb')as f:
        for label,(off,n,_)in ledger(folder).items():
            assert f.tell()==off
            chunk=f.read(n)
            d=zlib.decompressobj()
            size,=struct.unpack('<I',d.decompress(chunk,4))
            raw=d.decompress(d.unconsumed_tail,size)
            assert len(raw)==size
            for i,row in enumerate(json.loads(raw)[1]):
                x,z,w,h,yaw,poly=row
                if not (495.9<x<500.1 and -1346.1<z< -1333.9):continue
                x,z=F(x),F(z)
                if abs(F(h)*F(.5)-F(.049))>F(.0001)or not(496<=x<=500 and -1346<=z<=-1334)or poly:continue
                dx,dz=x-F(485.9),z+F(1345.3)
                u,v=c*dx+s*dz,c*dz-s*dx
                if F(1.59)<u<F(13.83)and F(-11.53)<v<F(-7.41):found.append((label,i))
    assert found==[(key,i)for i in range(1,10)],('camera lens scope mismatch',found)
    return len(found)

def lot(live):
    report,prev,cur,a,b=world(live/stream,False)
    assert len(cur[1])==57
    assert cur[1][10:]==prev[1][5:]
    first,last=9235,14690
    begin,end=24751,24843
    # Wall 1014 is in a street layer, far after the private walk. Its
    # endpoints in Hearth are independent of the evolving house length.
    wall0,wall1=27132,28848
    assert sha256(a[wall0:wall1].swapaxes(0,1).tobytes()).hexdigest()=='b5cce912b5c830bce55ec5c7958f18905b9a0f4ae973b9570795a16f17bfcdf5'
    boxes,plants,near,walk,wall=replay(target)
    assert boxes==cur[1][:10] and plants==[]
    assert len(near)==30665 and len(walk)==111
    n=first+len(near)
    start=n+begin-last
    finish=start+len(walk)
    l=finish+wall0-end
    r=l+len(wall)
    assert (l,r,len(b))==(52361,55041,58653)
    assert sha256(wall.swapaxes(0,1).tobytes()).hexdigest()=='0d3ae8bb70567f813068049e2ae53eacb580e4de94e4b323e771fab2e2e0c2a6'
    assert wall[:,1].min()>=0 and wall[:,1].max()<=1
    for orig,now in [(a[:first],b[:first]),(a[last:begin],b[n:start]),
                     (a[end:wall0],b[finish:l]),(a[wall1:],b[r:])]:
        assert orig.tobytes()==now.tobytes(),'lost or changed neighboring geometry'
    assert near.tobytes()==b[first:n].tobytes(),'source mismatch site 63'
    assert walk.tobytes()==b[start:finish].tobytes(),'source mismatch 2047'
    assert wall.tobytes()==b[l:r].tobytes(),'source mismatch 1014'
    assert len(boxes[0][-1])==60 and all(not row[-1]for row in boxes[1:])
    assert all(x[0]>0 and x[1]<0 for x in boxes)
    assert sha256(walk.tobytes()).hexdigest()=='9c963ced0437cf7c7d5847b02f6bd06fcce088e4bc04bd18c2b0b25ea098d296'
    assert first+16350==25585
    gable(b[25585:25807])
    oldCell=np.concatenate((b[:25585],b[25807:]))
    assert len(oldCell)==58431
    assert sha256(oldCell.tobytes()).hexdigest()=='dfce923ed0ea22e6b61d873a0023f30bd0bcb1181ca9d30521567a8b8869745c'
    priorNear=np.concatenate((near[:16350],near[16572:]))
    assert len(priorNear)==30443
    assert sha256(priorNear.tobytes()).hexdigest()=='229334ecb0d1ad33c4f58be2020194f809045da3cb76420b8c065381d3151da8'
    # Insertion immediately before the unaltered three historical trees.
    startB=28953-6414
    endB=startB+1490
    border=priorNear[startB:endB]
    unchangedGarden=priorNear[endB:]
    assert sha256(unchangedGarden.swapaxes(0,1).tobytes()).hexdigest()=='c804226d459cdaff5f2658fa2647f582248a4183f9270cee37abfdaf71ab2562'
    assert sha256(border.swapaxes(0,1).tobytes()).hexdigest()=='7b3245478e7d1d6d9719f4203d555fc5f46600afbea8a079cff1c54d285e4dde'
    assert np.min(border[:,1])>=0 and np.max(border[:,1])<=1
    standard=np.concatenate([priorNear[:startB],unchangedGarden])
    assert sha256(standard.tobytes()).hexdigest()=='87a3993ac4782d23cfb8bd579acf961a20982b78e162b84c0554acbabb810772'
    retained=kept(standard)
    oldLot=np.concatenate((a[first:last],a[begin:end]))
    newLot=np.concatenate((near,walk))
    assert len(oldLot)==5547
    common=len(a)-len(oldLot)-(wall1-wall0)
    assert common==25197
    tags=newLot[:,1,0,0]
    assert np.sum(tags==-2)==210 and np.sum(tags==-17)==111
    assert np.sum(tags==-1)==0 and np.sum(tags==-10)==90
    assert (newLot[tags<0,1,:,0]==tags[tags<0,None]).all()
    masksReport,oldWalk,newWalk=masks(live,oldLot,newLot)
    report.update(previousSiteFaces=len(oldLot),siteFaces=len(newLot),otherFaces=common,
                  gableFaces=222,retainedFromRidgeline=len(oldCell),retainedFromPilot=retained+len(walk),border=len(border),garden=len(unchangedGarden),
                  wall1014=dict(previous=[wall0,wall1],actual=[l,r]),
                  otherColliders=47,cameraRails=camera_rails(live),materials=Counter(map(int,tags[tags<0])),masks=masksReport,
                  skyline=far(live),contacts=contacts(b,near))
    return report,oldWalk,newWalk,newLot

def compare_chart(live):
    js="""import {createCanvas,loadImage}from '@napi-rs/canvas'
const ctx=createCanvas(4096,4096).getContext('2d')
const read=async path=>{
 const im=await loadImage(path)
 if(im.width!==4096||im.height!==4096)throw Error('Unexpected central atlas size')
 ctx.clearRect(0,0,4096,4096)
 ctx.drawImage(im,0,0)
 return new Uint32Array(ctx.getImageData(0,0,4096,4096).data.buffer)
}
const a=await read(process.argv[1]),b=await read(process.argv[2]),edits=[]
for(let i=0;i<a.length;i++)if(a[i]!==b[i])edits.push([i%4096,i>>12,a[i],b[i]])
process.stdout.write(JSON.stringify(edits))"""
    rel='Resources/Central.png'
    return np.array(decode(subprocess.check_output([node,'--input-type=module','-e',js,prior/rel,live/rel])))

def woodland(live,a,b):
    # Preserve System.Random draws and ground filtering. Old and current
    # meshes keep the same roots. A branch variant trims pine 17 by the stair.
    was=wood['tile'](prior,key)
    now=wood['tile'](live,key,prior)
    assert was[2]==now[2] and np.array_equal(was[1],now[1])
    assert all(not q[-1]for q in was[0])
    assert [i for i,q in enumerate(now[0])if q[-1]]==[0]
    assert len(now[0][0][-1])==60
    # Only the ring of 4623 opts into a 3 m clearance beyond polygon
    # edges. Other contacts are rotated rectangles. Reproduce both.
    def occupied(x,z):
        for cx,cz,w,d,t,ring in now[0]:
            du,dv=x-np.float32(cx),z-np.float32(cz)
            c,s=np.cos(np.float32(t)),np.sin(np.float32(t))
            if abs(du*c+dv*s)>np.float32(w*.5+3)or abs(dv*c-du*s)>np.float32(d*.5+3):continue
            if not ring or sh.Polygon(np.array(ring,'f').reshape(-1,2)).distance(sh.Point(x,z))<3:return True
        return False
    diff=[]
    def check(i,x,z,old):
        if occupied(x,z)!=old:diff.append((i,float(x),float(z),bool(old)))
    events=wood['candidates'](key,*was,check)
    assert (len(events),sum(len(q)==14 for q in events))==(293,113)
    assert diff==[(269,501.845947265625,-1341.100830078125,False),
                  (289,502.5,-1333.5,False)],('changed occupancy',diff)
    assert was[2][3*269+2]==0 and was[2][3*289+2]==68
    # Both changed slots consume the complete old draws under the scoped
    # Woodland exception. Prove the new mask clears no additional root.
    roots=[]
    for e in events:
        roots.append(e[1:3])
        if len(e)==14:roots.append(e[8:10])
    x,z=np.floor((np.asarray(roots)-[432,-1440])*2).astype(int).T+1
    assert np.array_equal(a[z,x],b[z,x])
    assert len(next(e for e in events if e[0]==269))==14
    pine=next(e for e in events if e[0]==289)
    assert pine[1:3]==(502.5,-1333.5) and pine[3] and 15+int(pine[7]*3)==17
    return dict(stairTrim=8,primaryDraws=len(events),saplingDraws=len(roots)-len(events),
                suppressedStand=269,retainedStand=289,measuredCrownMeters=13.6)

def ground_lods(live,near):
    data=(live/'Resources/RidgeLot.bytes').read_bytes()
    assert data[:4]==bytes(4)
    js="""import{ridgeLotBytes}from './scripts/field/ridge/lot-lod.mjs'
process.stdout.write(ridgeLotBytes())"""
    assert data==subprocess.check_output([node,'--input-type=module','-e',js],cwd=target)
    pos=4
    def polygon(mesh,key):
        pts=mesh[mesh[:,1,0,0]==key,0][:,:,[0,2]]
        assert len(pts)
        return sh.union_all(sh.polygons(pts.astype(float)))
    origin={slot:polygon(near,slot)for slot in (-2,-17)}
    count=[]
    for _ in range(9):
        x,z,size=struct.unpack_from('<iii',data,pos);pos+=12
        assert (x,z)==(3,-10)and size>0 and size%72==0
        page=core['triangles'](core['unpack'](data[pos:pos+size]))
        pos+=size
        assert set(page[:,1,:,0].flat)=={-2,-17}
        for slot,original in origin.items():
            other=polygon(page,slot)
            assert original.symmetric_difference(other).area<.01
        count.append(len(page))
    assert pos==len(data)
    return count

def chart(live):
    edits=compare_chart(live)
    assert edits.shape==(57,4)
    assert edits.min(0)[:2].tolist()==[2033,1530] and edits.max(0)[:2].tolist()==[2041,1541]
    assert digest(live/'Resources/Central.png')=='cf593bb44aad7cf6a901519d4cb9904c102bde6d0b1d87137c8de2713f373d8b'
    return len(edits)

def packs(live):
    report,a,b,near=lot(live)
    report.update(vegetation=woodland(live,a,b),drapeFaces=ground_lods(live,near),chartPixels=chart(live))
    assert digest(live/'Resources/RidgeRoof.bytes')=='675a9c033a9bee40ed3f42a0e431f3af6a547a327cb4afde3a69b5b4bbe3269f'
    assert digest(live/'Resources/RidgeLot.bytes')=='3cc07e9b39e4ab30a954f09fbc185f771e30dcebef9b34757f890ec48d46a406'
    assert digest(live/stream/'world.bin')=='d65050af7cd3fe568f1055548404325fa50040930887d4cd613ed2530d7c3060'
    return report



def central(player):
    # Read just the atlas header and its resS payload. The signed texture
    # can be stale even when a local PNG was correctly regenerated.
    num=core['num']
    lib=ctypes.CDLL('/opt/homebrew/opt/lz4/lib/liblz4.dylib')
    def unzip(blob,n,flags):
        if not flags&63:
            assert len(blob)==n
            return blob
        assert flags&63 in (2,3) and 0<n<=2**24
        dst=ctypes.create_string_buffer(n)
        assert lib.LZ4_decompress_safe(blob,dst,len(blob),n)==n
        return dst.raw
    with (player/'data.unity3d').open('rb')as f:
        h=f.read(96)
        assert h[:8]==b'UnityFS\0' and num(h,8,'I')[0]==9
        ptr=h.index(0,h.index(0,12)+1)+1
        total,c,n,flags=num(h,ptr,'QIII')
        assert total==f.seek(0,2) and flags==0x243
        f.seek((ptr+35)&~15)
        info=unzip(f.read(c),n,flags)
        start=(f.tell()+15)&~15
        count=num(info,16,'I')[0]
        i=20+18*count
        entries=num(info,i,'I')[0];i+=4
        files={}
        for _ in range(entries):
            offset,n,_=num(info,i,'QQI')
            end=info.index(0,i+20)
            files[info[i+20:end]]=(offset,n)
            i=end+1
        def blocks(first,size):
            pos=0
            for j in range(count):
                n,c,flags,rel=num(info,20+18*j,'IIHQ')
                if pos+n>first and pos<first+size:
                    f.seek(start+rel)
                    yield unzip(f.read(c),n,flags)[max(0,first-pos):min(n,first+size-pos)]
                pos+=n
        marker=struct.pack('<I',7)+b'Central\0'
        tail=b''
        for raw in blocks(*files[b'resources.assets']):
            data=tail+raw
            at=data.find(marker)
            if 0<=at<=len(data)-164:
                i=at+len(marker)
                assert struct.unpack_from('<7I',data,i)==(1,4096,4096,11184824,0,10,13)
                startRes,used,chars=struct.unpack_from('<QII',data,i+92)
                page=data[i+108:i+108+chars]
                if page==b'resources.assets.resS':
                    offset,size=files[page]
                    assert startRes+used<=size
                    return b''.join(blocks(offset+startRes,used))
            tail=data[-512:]
        raise AssertionError('Central atlas missing')

def bc1_exterior(blob):
    first=0
    h=sha256()
    for level in range(13):
        side=max(1,1024>>level)
        size=8*side**2
        page=np.frombuffer(blob,'<u8',side*side,first).reshape(side,side)
        s=4<<level
        a,b=2033//s,(2042+s-1)//s
        u,v=(4096-1542)//s,(4096-1530+s-1)//s
        assert 0<=a<b<=side and 0<=u<v<=side
        h.update(page[:u]);h.update(page[v:])
        h.update(page[u:v,:a].tobytes());h.update(page[u:v,b:].tobytes())
        first+=size
    assert len(blob)==first
    return h.hexdigest()

def sources(control):
    root=base if control else target
    plan=decode((ridge/'plan.json').read_bytes())if not control else None
    changes=[]
    for name in sorted(frozen):
        if not name.startswith(('src/','native/')):continue
        before=trusted(name)
        now=root/name
        if control or digest(now)==frozen[name][1]:continue
        changes.append(name)
        a,b=map(lambda f:decode(f.read_bytes()),[before,now])
        if name=='src/neighborhood-roofs.json':
            assert len(a['homes'])==len(b['homes'])==66
            oldHome,newHome=a['homes'][63],b['homes'][63]
            assert newHome==plan['record'] and newHome['townStructure']==4623
            assert newHome['record']==oldHome['record']==identifier
            assert all(oldHome[k]==newHome[k]for k in ('x','z','base','near','road'))
            assert all(oldHome[k]==val for k,val in newHome['priorState'].items())
            a['homes'][63]=newHome
        else:
            assert name=='src/valley-lots.json'
            assert b['63']==plan['lot'] and b['63']['record']==identifier
            assert b['63']['id']==989 and b['63']['walk']['source']==2047
            a['63']=b['63']
        assert a==b,'unrelated edits in '+name
    assert changes==([]if control else ['src/neighborhood-roofs.json','src/valley-lots.json'])
    return changes

def inventory(live,player,control):
    def paths(root):return {p.relative_to(root)for p in root.rglob('*')if p.is_file()}
    expected={Path(k).relative_to(assets)for k in frozen if k.startswith('Unity/Assets/')}
    assert len(expected)==684 and paths(prior)==expected
    hooks=RELEASE
    added=set()if control else set(map(Path,(
        'Resources/RidgeLot.bytes','Resources/RidgeRoof.bytes')))
    if not control:
        added.update({Path('Amherst')/(k+'.cs')for k in hooks}-expected)
    info={Path(str(k)+'.meta')for k in added}
    found=paths(live)
    assert expected|added<=found,('missing assets',(expected|added)-found)
    assert found<=expected|added|info,('unrelated asset additions',found-expected-added-info)
    if player:assert info<=found,('missing import records',info-found)
    streams={k for k in expected if k.parts[0]=='StreamingAssets'and k.suffix!='.meta'}
    assert len(streams)==23
    if player:
        current={Path('StreamingAssets')/p for p in paths(player/'StreamingAssets')if p.suffix!='.meta'}
        assert streams==current,('unrelated player streams',streams^current)
    changed=set()
    for item in sorted(expected):
        original=trusted(assets/item)
        ref=frozen[str(assets/item)][1]
        now=ref if control else digest(live/item)
        if now!=ref:changed.add(item)
        if player and item in streams:
            assert digest(player/item)==now,('stale signed stream',item)
    required=set()
    if not control:
        required.update(stream/p for p in ['index.bin','world.bin','walks.bin'])
        required.update(Path('Resources')/p for p in ['Roofscape.bytes','CurbMargins.bytes','Central.png'])
        for name,pin in hooks.items():
            k=Path('Amherst')/(name+'.cs')
            assert digest(live/k)==pin,('review source',name)
            if k in expected:required.add(k)
    assert required==changed,('unrelated or missing edits',required^changed)
    return dict(preservedAssets=len(expected)-len(changed),changedAssets=sorted(map(str,changed)),
                addedAssets=sorted(map(str,found-expected)),signedStreamingFiles=len(streams)if player else 0,
                changedSources=sources(control))

def compiled_contacts(code):
    # The fifth radius-aware property test adds one Mono local before
    # the existing field store. Match local loads, coordinates and gates.
    value=lambda n:struct.pack('<Bf',0x22,n)
    def rings(x,z,w,h,n):
        assert code.count(value(x))==1
        i=code.index(value(x))
        assert code[i-7:i]==code[i+29:i+36] and code[i+7:i+14]==code[i+43:i+50]
        assert code[i+14:i+19]==value(z)
        assert code[i+21:i+27]==bytes([0x11,11,0x8e,0x69,0x1f,n])
        assert code[i+36:i+41]==value(w) and code[i+50:i+55]==value(h)
        assert code[i+57:i+63]==bytes([0x11,11,0x8e,0x69,0x1f,18])
        return i
    a=rings(625.4,1069.3,627,1037,24)
    b=rings(549.89,1612.64,505.8,1607.35,10)
    assert b-a==104 and code[a-20:a-17]==bytes.fromhex('1a 33 5a') and code[a-10:a-7]==bytes.fromhex('1d 33 50')
    assert code[b-21:b-18]==bytes.fromhex('19 33 5b') and code[b-11:b-7]==bytes.fromhex('1f 0b 33 50')
    c=b+112
    assert code[c-29:c-26]==bytes.fromhex('19 33 47')
    assert code[c-19:c-7]==bytes.fromhex('1f f6 33 3c 11 0b 8e 69 1f 1e 33 34')
    assert code[c-7:c]==code[b-7:b] and code[c+18:c+25]==code[b+7:b+14]
    assert code[c:c+6]==value(486.00638)+b'\x59'
    assert code[c+25:c+31]==value(1344.31718)+b'\x58'
    assert code[c+11:c+16]==value(.002)==code[c+36:c+41]
    assert code[b+180:b+195]==bytes.fromhex('11 0c 11 0d 60 11 0e 60 11 0f 60 11 10 60 7d')
    def vector(x,z):
        head=value(x)+value(z)+b'\x73'
        assert code.count(head)==1
        i=code.index(head)
        assert value(.0001)in code[i+15:i+42]
        return i
    at=vector(542.26062,1602.06897)
    assert code[at-27:at-24]==bytes.fromhex('19 33 3f')
    assert code[at-17:at]==bytes.fromhex('1f 0b 33 34 11 05 1f 0f 33 2e 11 04 18 33 29 11 06')
    # The same additions also split the two 3515 guards. Keep the Strong
    # Street pole and every previous root gate intact on both sides.
    left=vector(132.50545,-400.695)
    measured=vector(502.5,-1333.5)
    root=vector(11.5,196.5)
    released=vector(501.84595,-1341.10083)
    right=vector(133.39632,-404.66211)
    assert measured-left==92 and root-left==169 and released-left==220 and right-left==270
    assert code[measured-27:measured-17]==bytes.fromhex('1f f6 33 08 11 05 1f 09 fe 01')
    for p,j in ((measured,14),(released,13)):
        assert code[p-8:p]==bytes([17,4,31,j,51,41,17,6])
        assert code[p+11:p+15]==code[root+11:root+15]==code[left+11:left+15]

def signed(app,player,live,control):
    code=player/'Managed/Assembly-CSharp.dll'
    dll=code.read_bytes()
    if control:
        assert digest(code)=='8d95227122a65da043536ca46e48040ffb35f7cf2428c3fa329b83a304b62ab7'
        assert digest(player/'data.unity3d')=='9fd0dcefc1066b67dc6ec8c0cb6d5e8a2d338a49c718af642ba94599257520e9'
        return hearth['signed'](app,player,live,False)
    for name in ('RidgeDrive','RidgeSurface','RidgeEyes','RidgeWalk','RidgeRange','RidgeAim','GalleryAim','GalleryRange',
                 'LoadHearth','LoadSiding','HearthFloor','ApplyGarden','ReadApproach','HearthWalk'):
        assert name.encode()+b'\0'in dll,('missing compiled hook',name)
    for k in ('-ridgeWeather','-ridgeRear','-ridgeDrive'):
        assert k.encode('utf-16-le') in dll
    for k in ('RidgeRail','RidgeRear','RidgeWeather','RidgeGlance','RidgeLane'):
        assert k.encode()+bytes(1) in dll
    for name in ('-ridgeWalk','-ridgeFilm','RidgeRoof','RidgeLot','Cherry Lane 4623',
                 'Hearth','_Cherry','-hearthWalk','LoopPlants','LoopPackets','YardSurface','JunctionWalks',
                 'JunctionRoof','JunctionHomes','WhitneyRoof','crossingHolds','-junctionDrive'):
        assert name.encode('utf-16-le')in dll,('stale release',name)
    for x,z in [(501.84595,-1341.10083),(502.5,-1333.5)]:
        assert dll.count(struct.pack('<BfBfB',0x22,x,0x22,z,0x73))==1
    # Local stair-facing axis in the new Canopy.Grow branch.
    assert dll.count(struct.pack('<BfBfBfB',0x22,-.87814417,0x22,0,0x22,.47839608,0x28))==1
    compiled_contacts(dll)
    hearth['glass_in_player'](player,False)
    data=core['compiled'](player,live)
    assert len(data['embeddedBytes'])==63
    assert data['atlasBC1']=='326fd17a6eb70eafd9c56bf17b23d69bdee0ca20e6e97ecbf8e44e6580b63f67'
    tile=central(player)
    assert bc1_exterior(tile)=='a67e98b737cd00bac37b7bc3765e8ed21b0bf4b5449819dfe78c9fb000ceabfe'
    assert sha256(tile).hexdigest()==CENTRAL_BC1,('review imported Central chart',sha256(tile).hexdigest())
    return dict(path=str(app),centralBC1=sha256(tile).hexdigest(),**data)

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--control',action='store_true')
    cli.add_argument('--pack',nargs='?',const=assets,type=Path)
    cli.add_argument('--player',type=Path)
    args=cli.parse_args()
    if args.pack:
        if args.control or args.player:cli.error('--pack only checks isolated data')
        return dict(mode='isolated 3,-10',geometry=packs(args.pack))
    app=args.player
    control=args.control
    live=prior if control else target/assets
    if not control:
        for name,(_,pin,_)in ridgeFiles.items():
            if name.startswith(('Unity/Assets/','scripts/','src/','native/')):
                assert digest(target/name)==pin,('damaged Ridgewalk reference',name)
    player=None
    if app:
        assert app.resolve().is_relative_to(Path.cwd()) and app.suffix=='.app'
        runpy.run_path(str(trusted('scripts/check-unityfs.py')))['check'](app)
        subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
        player=app/'Contents/Resources/Data'
    ledger=inventory(live,player,control)
    geometry=world(old,True)[0]if control else packs(live)
    score=signed(app,player,live,control)if player else None
    return dict(mode='Hearth control'if control else 'frozen Ridgewalk',
                baseline=base.name,assets=ledger,geometry=geometry,signedPlayer=score)

if __name__=='__main__':print(json.dumps(run(),indent=2,allow_nan=False))
