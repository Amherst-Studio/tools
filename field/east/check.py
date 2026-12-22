"""Read-only Ridgewalk -> Eastbank acceptance, run from project root.
Default to the frozen Eastbank release. Use --control for Ridgewalk, --player PATH for a signed app or
--pack DIR/Unity/Assets to check a staged Eastbank data bake.
"""
import argparse,json,runpy,struct,subprocess,zlib
from hashlib import sha256,file_digest
from pathlib import Path
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Enable assertions')
base=Path('.source-versions/ridgewalk-release-01')
endpoint=Path('.source-versions/eastbank-release-01')
eastRaw=(endpoint/'version.json').read_bytes()
assert sha256(eastRaw).hexdigest()=='d8baec440f659e05abae0f0557a06979b294a491606bc722572643fb678172ce'
eastFiles=json.loads(eastRaw)['files']
assert len(eastFiles)==2117
assets=Path('Unity/Assets')
stream=Path('StreamingAssets/Amherst')
prior=base/assets
old=prior/stream
key='4,-8'
raw=(base/'version.json').read_bytes()
assert sha256(raw).hexdigest()=='8a159ffb34da3f769afbe6d480c5de80eb1fda718d2479e262ee51254cfed071'
frozen=json.loads(raw)['files']
assert len(frozen)==2048

def digest(path):
    with path.open('rb')as f:return file_digest(f,'sha256').hexdigest()

def trusted(name):
    assert digest(base/name)==frozen[str(name)][1],('damaged Ridgewalk reference',str(name))
    return base/name

ridge=runpy.run_path(str(trusted('scripts/field/ridge/check.py')))
node,core,hearth,wood=(ridge[k]for k in ['node','core','hearth','wood'])
ledger=ridge['ledger']
decode=core['decode']
F=np.float32
def js(code,*args):
    return subprocess.check_output([node,'--input-type=module','-e',code,*args],cwd=endpoint)

def sources(control):
    root=base if control else endpoint
    paths={k for k in frozen if k.startswith(('src/','native/'))}
    assert len(paths)==111
    changed=[]
    for path in sorted(paths):
        pf=trusted(path)
        after=root/path
        if control or digest(after)==frozen[path][1]:continue
        changed.append(path)
        a,b=[decode(f.read_bytes())for f in (pf,after)]
        target=decode((endpoint/'scripts/field/east/record.json').read_bytes())
        if path=='src/loop-roofs.json':
            h,j=a['homes'][6],b['homes'][6]
            assert j==target['record'] and j['townStructure']==4571 and j['record']=='117144_905893'
            assert j['x']==705.4 and j['z']==-1016.6 and abs(j['yaw']-2.967129565)<1e-8
            assert all(h[k]==j[k]for k in ('x','z','road','near','base','record','imagery'))
            a['homes'][6]=j
        else:
            assert path=='src/loopfront.json'
            d=b['705.4']
            assert d==target['lot'] and d['id']==1078 and d['walk']['source']==[2427]
            # Preserve the exposed lip and full apron below the parked car.
            tie=sh.box(670,-1060,715,-1026)
            prev=sh.Polygon(a['705.4']['ring']).intersection(tie)
            new=sh.Polygon(d['ring']).intersection(tie)
            assert prev.equals(new) and abs(prev.area-50.80885685)<1e-6
            a['705.4']=d
        assert a==b,('unrelated changes',path)
    assert changed==([]if control else ['src/loop-roofs.json','src/loopfront.json'])
    return changed

def world(live,control):
    # Preserve packed order, offsets and all other cells, including the one
    # across the deck's southern edge. Strip metadata to compare the entire
    # terrain and face payload directly even within the selected cell.
    folder=live/stream
    a,b=ledger(old),ledger(folder)
    assert list(a)==list(b)
    assert all(a[k][1:]==b[k][1:]for k in a if k!=key)
    left,n,size=a[key]
    right,m,new_size=b[key]
    assert (left,n,size)==(30004718,226990,1317037)and left==right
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
    def unpack(blob,size):
        row,rgba,mesh=core['cell'](blob,size)
        faces=core['triangles'](mesh)
        assert sha256(faces.tobytes()).hexdigest()=='ad4c3d9ec9aa058f1943e1c02f493c5810b6ec77c9749ce85e1ba7cf1519fb4c'
        buf=zlib.decompress(blob)
        return row,buf[4+int.from_bytes(buf[:4],'little'):]
    p,tail=unpack(before,size)
    q,payload=unpack(after,new_size)
    assert tail==payload
    assert list(map(len,p))==[7,32,0,4] and p[3]==[464,717,774,995]
    assert p[0]==q[0] and p[2:]==q[2:]
    assert q[0][0]==[27,705.4,-15.567,-1016.6,2.907,1.206,1,.8]
    if not control:
        assert p[1][2:]==q[1][3:] and len(q[1])==33
        refs=decode(js("""import{solids4571}from './scripts/field/east/house.mjs'
import{loopSites}from './scripts/loop-sites.mjs'
const h=loopSites.get('705.4,-1016.6')
process.stdout.write(JSON.stringify([solids4571(),h.rects]))"""))
        assert refs[0]==refs[1]==q[1][:3]
        assert [len(rec[-1])for rec in q[1][:3]]==[18,0,0]
        wall=sh.Polygon(np.array(q[1][0][-1]).reshape(-1,2))
        assert wall.is_valid
    return dict(identicalCells=32700-int(not control),key=key,poses=len(q[0]),unchangedFaces=13655,
                previousContacts=len(p[1]),newContacts=len(q[1]),roads=q[3])

def masks(live):
    x,y=core['walk_pages'](old),core['walk_pages'](live/stream)
    u,v=[core['margins'](d/'Resources/CurbMargins.bytes')for d in (prior,live)]
    assert len(x)==889 and len(u)==395
    for a,b in ((x,y),(u,v)):
        assert list(a)==list(b) and [k for k in a if a[k]!=b[k]]==[key]
    a,b=core['page_pixels'](x[key]),core['page_pixels'](y[key])
    assert np.array_equal(a[:,:,:2],core['margin_pixels'](u[key]))
    assert np.array_equal(b[:,:,:2],core['margin_pixels'](v[key]))
    # Only a one-bit reservation of turf under restored driveway 1078.
    # Compute from source triangles, independent of the packer's scan.
    j,i=np.mgrid[0:290,0:290]*.5-.25
    def coverage(root):
        lot=decode((root/'src/loopfront.json').read_bytes())['705.4']
        surface=sh.union_all(sh.polygons(np.array(lot['triangles'])))
        return sh.dwithin(sh.points(i+576,j-1152),surface,.74)
    p,q=coverage(base),coverage(endpoint)
    assert p.sum()==523 and q.sum()==544 and not np.any(p&~q)
    assert np.all((a[:,:,1]&1)[p])
    expected=a.copy()
    expected[:,:,1][q]|=1
    assert np.array_equal(expected,b)
    j,i=np.where(a[:,:,1]!=b[:,:,1])
    assert len(j)==21 and [int(x)for x in (i.min(),i.max(),j.min(),j.max())]==[239,255,264,269]
    return dict(added=21,released=0,unchangedWalkPages=len(x)-1,unchangedMarginPages=len(u)-1)

def woodland(live):
    # The 175 Cherry Lane exclusion precedes all species draws. Preserve
    # those draw boundaries, the old contact policy and every root decision.
    report={}
    for k in [key,'4,-7']:
        was=wood['tile'](prior,k)
        now=wood['tile'](live,k,prior)
        assert np.array_equal(was[1],now[1]) and was[2]==now[2]
        if k!=key:assert was[0]==now[0]
        def trace(payload):
            boxes,rgba,peaks=payload
            solids=wood['hitboxes'](k,boxes)
            rings=[sh.Polygon(np.array(row[-1],'f').reshape(-1,2))for row in boxes if row[-1]]
            assert len(rings)==int(len(boxes)==33)
            i,j=map(int,k.split(','))
            ox,oz=144*i,144*j
            rand=wood['seeded_rng'](i,j).__next__
            log=[]
            def at(x,z):
                return rgba[min(287,max(0,int(2*(z-oz)))),min(287,max(0,int(2*(x-ox))))]
            def jitter(u,t):
                return F(u)+(F(t+.06)+rand()*F(.88))*F(7.2)
            for slot in range(400):
                x,z=jitter(ox,slot%20),jitter(oz,slot//20)
                a,b,h=peaks[3*slot:3*slot+3]
                if h:x,z=F(ox+a+.5),F(oz+b+.5)
                r,g,b,cover=at(x,z)
                meadow=(r,g,b)==(146,155,67)
                if not meadow and (r,g,b)!=(141,156,69):continue
                woods=cover in (9,10,13)
                scrub=cover in (12,14)
                if not(woods or scrub or cover==255 and meadow and rand()<F(.47)):continue
                if 652<x<680 and -1039<z< -1015:continue
                if solids(x,z) or any(poly.distance(sh.Point(x,z))<3 for poly in rings):continue
                pine=rand()<F(.88 if cover==10 else .23 if cover==255 else .04)
                scale=rand();spread=.36 if scrub else rand();spin=rand();variety=rand()
                event=[slot,x,z,pine,scale,spread,spin,variety]
                if woods and rand()<F(.39):
                    u=x+(rand()-F(.5))*F(4.6);v=z+(rand()-F(.5))*F(4.6)
                    branch=at(u,v)
                    event.extend([u,v])
                    if ox<=u<ox+144 and oz<=v<oz+144 and branch[0]==146 and branch[-1]==cover:
                        event.extend(rand()for _ in range(4))
                log.append(tuple(event))
            return log
        before=trace(was)
        assert before==trace(now),('changed stand sequence',k)
        report[k]=dict(stand=len(before),sapling=sum(len(e)==14 for e in before))
    assert report=={'4,-8':dict(stand=170,sapling=60),'4,-7':dict(stand=218,sapling=73)}
    return report

def yard(live):
    a,b=[np.frombuffer((d/'Resources/YardSurface.bytes').read_bytes(),'u1').reshape(768,864,4)for d in (prior,live)]
    channels=np.sum(a!=b,axis=(0,1)).tolist()
    j,i=np.where(np.any(a!=b,axis=2))
    x,z=552+(i+.5)/4,-1176+(j+.5)/4
    pts=sh.points(x,z)
    allowed=np.zeros(len(j),bool)
    allowedGB=allowed.copy()
    def reach(area,radius,redOnly=False):
        mask=sh.dwithin(pts,area,radius)
        allowed[mask]=True
        if not redOnly:allowedGB[mask]=True
    def rect(x,z,yaw,l,t,r,b):
        c,s=np.cos(yaw),np.sin(yaw)
        return sh.Polygon([(x+u*c-v*s,z+u*s+v*c)for u,v in [(l,t),(l,b),(r,b),(r,t)]])
    for root,d in [(base,prior),(endpoint,live)]:
        h=json.loads((root/'src/loop-roofs.json').read_bytes())['homes'][6]
        shape=json.loads((root/'src/loopfront.json').read_bytes())['705.4']
        pl=json.loads((d/'Resources/LoopPlants.json').read_bytes())
        for part in h['parts']:
            r=rect(h['x'],h['z'],h['yaw'],*part[:4])
            reach(r.boundary,.73/2+1.89+.18)
            reach(r,4.5,True)
        for cx,cz,w,d,yaw,_,key in pl['lots']['floors']:
            if key!=6009:continue
            reach(rect(cx,cz,yaw,-w,-d,w,d).boundary,.614/2+.971+.18)
            reach(sh.Point(cx,cz),np.hypot(w,d)+.91,True)
        for i,(du,dv) in zip([5,6,7],[(0,.17),(0,.59),(-.57,1.55)]):
            _,tx,_,tz,*_=pl['plantings'][i]
            oldYaw=2.90454
            tx-=np.sin(oldYaw)*.49
            tz+=np.cos(oldYaw)*.49
            if root!=base:
                tx+=np.cos(h['yaw'])*du-np.sin(h['yaw'])*dv
                tz+=np.cos(h['yaw'])*dv+np.sin(h['yaw'])*du
            reach(sh.LineString([(tx-.15,tz),(tx+.15,tz)]),.85/2+.55+.18)
        _,cx,_,cz,_,sx,*_=pl['plantings'][3]
        reach(sh.Point(cx,cz),.91+4.8*sx,True)
        reach(sh.Polygon(shape['ring']).boundary,.14/2+.61+.18)
        reach(sh.Polygon(shape['walk']['ring']).boundary,.139/2+.392+.18)
    badGB=(~allowedGB)&np.any(a[j,i,1:3]!=b[j,i,1:3],axis=1)
    # Edge tolerances include the maximum diagonal from a 25 cm pixel
    # center to its corner. Red-only shade cannot explain soil or turf.
    assert allowed.all() and not badGB.any()
    assert channels==[6749,5463,5361,0] and len(j)==7724
    bounds=[x.min(),z.min(),x.max(),z.max()]
    assert bounds==[690.625,-1033.875,722.125,-1005.625]
    return dict(channels=channels,bounds=bounds,texels=len(j))

def cherry(live):
    a,owners=hearth['packet'](prior/'Resources')
    b,ids=hearth['packet'](live/'Resources')
    data=(live/'Resources/East.bytes').read_bytes()
    magic,shell,deck,end,parcel=struct.unpack_from('<4s4I',data)
    assert (magic,shell,deck,end,parcel)==(b'EAS1',20460,34164,38516,39923)
    # Anchor zero ends with drive weathering. Require every subsequent
    # parcel, including detached beds, the island and all 175 details.
    assert a.shape==(2,263803,3,3)and b.shape==(2,290132,3,3)
    assert not owners[:13594].any() and not ids[:parcel].any()
    assert np.array_equal(owners[13594:],ids[parcel:])
    assert a[:,13594:].tobytes()==b[:,parcel:].tobytes()
    # Early Eastbank test to release. Only the three revised flower
    # groups and the 14 baluster heights changed in the expanded parcel.
    bars=deck+np.r_[2184:2268,2312:2396]
    keep=np.ones(b.shape,bool)
    keep[:,24456:31860]=False
    keep[0,bars,:,1]=False
    assert sha256(b[keep].tobytes()).hexdigest()=='3fe5ee91a151bdd74711e89fa926198b13259882a90532d0135bb0339461075b'
    assert sha256(b[0,bars,:,1].tobytes()).hexdigest()=='31b454f29360440f3fc411ccc98a1f83015590c9967d6c830cf182d292d88cf7'
    assert all(len(np.unique(post))==2 for post in b[0,bars,:,1].reshape(14,36))
    flowers=b[:,24456:31860]
    assert (flowers[1]>=0).all() and (flowers[1]<=1).all()
    assert 700.90<flowers[0,:,:,0].min() and flowers[0,:,:,0].max()<704.23
    assert -1024.58<flowers[0,:,:,2].min() and flowers[0,:,:,2].max()< -1022.43
    a1,b1=[decode((d/'Resources/LoopPlants.json').read_bytes())for d in (prior,live)]
    plants,other=a1.pop('plantings'),b1.pop('plantings')
    assert len(plants)==len(other)==144
    assert [i for i,(p,q)in enumerate(zip(plants,other))if p!=q]==[3]
    p,q=plants[3],other[3]
    assert p[0]==q[0]and p[4:]==q[4:]
    assert abs(np.hypot(p[1]-q[1],p[3]-q[3])-.46)<1e-6
    lots,updated=a1.pop('lots'),b1.pop('lots')
    assert a1==b1 and len(b1['orchard'])==182 and len(b1['crowns'])==39 and len(b1['cars'])==5
    for name,left,right in [('floors',3,5),('rails',6,8),('stairs',1,1)]:
        p,q=lots.pop(name),updated.pop(name)
        assert p[left:]==q[right:]
        assert all((t['id']if name=='stairs'else t[-1])==6009 for t in p[:left]+q[:right])
    assert lots==updated
    def shape(mesh,slot):
        points=mesh[0,mesh[1,:,0,0]==slot][:,:,[0,2]]
        assert len(points)>0
        return sh.union_all(sh.polygons(points.astype(float)))
    pavement=np.flatnonzero(np.isin(b[1,:parcel,0,0],(-2,-17)))
    assert pavement.min()>=shell and pavement.max()<deck
    near={slot:shape(b[:,:parcel],slot)for slot in (-2,-17)}
    pos=20
    counts=[]
    for _ in range(9):
        size,=struct.unpack_from('<I',data,pos);pos+=4
        assert size%72==0 and size>0
        page=np.frombuffer(data,'<f4',size//4,pos).reshape(2,-1,3,3)
        pos+=size
        assert np.isfinite(page).all() and set(page[1,:,:,0].flat)=={-2,-17}
        assert (page[1,:,:,0]==page[1,:,0,0,None]).all()
        for slot,p in near.items():
            assert shape(page,slot).symmetric_difference(p).area<.01
        counts.append(len(page[0]))
    assert pos==len(data)
    return dict(prior4571=13594,actual4571=parcel,unchangedSuffix=len(ids)-parcel,
                preservedOrchard=182,preservedCars=5,deckBalusters=14,flowerFaces=7404,movedShrubs=[3],deck=6009,groundFaces=counts)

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

def bc1_exterior(blob):
    first=0
    h=sha256()
    for level in range(13):
        side=max(1,1024>>level)
        size=8*side**2
        page=np.frombuffer(blob,'<u8',side*side,first).reshape(side,side)
        s=4<<level
        a,b=2121//s,(2131+s-1)//s
        u,v=(4096-1670)//s,(4096-1664+s-1)//s
        assert 0<=a<b<=side and 0<=u<v<=side
        h.update(page[:u]);h.update(page[v:])
        h.update(page[u:v,:a].tobytes());h.update(page[u:v,b:].tobytes())
        first+=size
    assert len(blob)==first
    return h.hexdigest()

content={
    'Resources/Central.png':'6b6ae0f7b61b9529c66bbf9d42583439dfc57e901f40db5d65d0414c8752705f',
    'Resources/Cherry.bytes':'e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796',
    'Resources/CurbMargins.bytes':'f00f71776868e94f5494ffb6b79718368d8b0619426fdb5e27f0f29c66975419',
    'Resources/East.bytes':'d749d016bed5e96605bdb7384a12a12c46a33071283186e6d73cba58dbc9bf28',
    'Resources/LoopPackets.bytes':'f21aa333cb2a3c14f1882ebffb00d4bf33de1a90b30221d5771d475b753e8e76',
    'Resources/LoopPlants.json':'e65bc8980422251e27cf37b815fe80ae45ae2cb9427fe378b6eb2483a85f1a9a',
    'Resources/YardSurface.bytes':'c55dedc69b06cdf9668687a34f18ade95331cbbbb56d35a0cc2d228987054ce0',
    'StreamingAssets/Amherst/index.bin':'66d4d902da055ca10ed2239557939ac093cd0f0779ad0415af17db6ee11adddb',
    'StreamingAssets/Amherst/walks.bin':'f007d170f0d4d226fd82e965f44b08c30ac542736018a2bd1d1fd17a2a4e010e',
    'StreamingAssets/Amherst/world.bin':'fe3050731271cc2bc291727be4fdb162d1986f967ab74a6ded6dc6583beabdd2',
}

hooks={
    'Amherst/East.cs':'52a65158ae0525d85863a78e4949021792a80f0d7c9b40dae8572c30e92b42c2',
    'Amherst/EastDistant.cs':'50373ae2c9c2a3936939c937badda934694ccba20a02f410f11cfd2141be9b39',
    'Amherst/EastDrive.cs':'7d77f6442d03e417815bb3c498d16b738e5d3e5b8c41eb5ee167392f69177f36',
    'Amherst/EastRear.cs':'32375b10d95f74ad4a62ffed682f088ae774e1238afd84e12926b8cfd477f5f0',
    'Amherst/EastWalk.cs':'ce748c1648329d3ae6e8d85531662c2e4a417d3830ab4183de15a596c8f8abaf',
    'Amherst/EastWeather.cs':'905b363aad88d466284511b0f59d78f898f5792eb762138f8ff9d99e209b2442',
    'Amherst/Homecoming.cs':'9e7e530fa78a6a6ad6c59c15edafc6521b78ed52f07b5a33283b09b82c559ea9',
    'Amherst/ManualDriveCheck.cs':'4c0a555a9a42b89cb963f29b96109207109e0ee1c5159007fc7867ec4158b5c4',
    'Amherst/Neighborhood.cs':'30e6b605778e8209cdfcd9d249ee69ddd334d5b6afd83edd519194fabd3c0a85',
    'Amherst/PlayCheck.cs':'af9e258a9b1586fc9da2b751d870205f338cadcfc78dba67cefd713a8a4400d2',
    'Amherst/Rooflines.cs':'29ed1fee9626f9a6a972aa3224df29e205b6373f6b9ef9399bc8c551c155a569',
    'Amherst/Skyline.cs':'2a31047346fd6581cf5006c518252ed31d98bc3d929c961eee3652d0588a6d21',
    'Amherst/WorldData.cs':'8c4ae766dd2c1b9eefd50b67e7441eabb72e090c1f4c8f69d9337e584aa664ea',
}

def chart(live):
    edits=compare_chart(live)
    assert edits.shape==(36,4)
    assert edits.min(0)[:2].tolist()==[2121,1664] and edits.max(0)[:2].tolist()==[2130,1669]
    assert sha256(edits.tobytes()).hexdigest()=='25acd875678f9ac9d6f9c6e2fb008730537290ed903a8b0fb131b83f390ff722'
    return len(edits)

def inventory(live,player,control):
    def paths(root):return {p.relative_to(root)for p in root.rglob('*')if p.is_file()}
    expected={Path(k).relative_to(assets)for k in frozen if k.startswith('Unity/Assets/')}
    assert len(expected)==698 and paths(prior)==expected
    release={}if control else {**content,**hooks}
    extra=set(map(Path,release))-expected
    meta={Path(str(k)+'.meta')for k in extra}
    found=paths(live)
    assert expected|extra<=found,('missing assets',(expected|extra)-found)
    assert found<=expected|extra|meta,('unrelated asset additions',found-expected-extra-meta)
    if player:assert meta<=found
    streams={k for k in expected if k.parts[0]=='StreamingAssets'and k.suffix!='.meta'}
    assert len(streams)==23
    if player:
        included={Path('StreamingAssets')/p for p in paths(player/'StreamingAssets')if p.suffix!='.meta'}
        assert included==streams,('unrelated signed streams',included^streams)
    changed=set()
    for rel in sorted(expected):
        trusted(assets/rel)
        ref=frozen[str(assets/rel)][1]
        now=ref if control else digest(live/rel)
        if now!=ref:changed.add(rel)
        if player and rel in streams:assert digest(player/rel)==now,('stale signed stream',rel)
    assert changed|extra==set(map(Path,release)),('asset scope',changed^set(map(Path,release))^extra)
    for name,pin in release.items():
        assert digest(live/name)==pin,('review release input',name)
    return dict(preservedAssets=len(expected)-len(changed),changedAssets=sorted(map(str,changed)),
                addedAssets=sorted(map(str,found-expected)),signedStreamingFiles=len(streams)if player else 0)

def pack(live,control):
    report=world(live,control)
    report.update(source=sources(control),standDraws=woodland(live))
    if not control:
        report.update(ground=masks(live),yard=yard(live),lot=cherry(live),chartPixels=chart(live))
        for name,pin in content.items():
            assert digest(live/name)==pin,('review packet',name)
    return report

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
    d=c+84
    assert code[d-29:d-26]==bytes.fromhex('1a 33 47')
    assert code[d-19:d-7]==bytes.fromhex('1f f8 33 3c 11 0b 8e 69 1f 09 33 34')
    assert code[d-7:d]==code[c-7:c] and code[d+18:d+25]==code[c+18:c+25]
    assert code[d:d+6]==value(706.54404)+bytes([0x59])
    assert code[d+25:d+31]==value(1015.92849)+bytes([0x58])
    assert code[d+11:d+16]==value(.002)==code[d+36:d+41]
    assert code[b+264:b+282]==bytes.fromhex('11 0c 11 0d 60 11 0e 60 11 0f 60 11 10 60 11 11 60 7d')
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
        assert digest(code)=='4ba4f9600a4bd6794cc2b932462dbe27d255f78499c21067a7a13b58312ff3ed'
        assert digest(player/'data.unity3d')=='158f4561d6d0e71493a6307ebdcc2da43ed07291bc1c428b28c03ba4e28e4e5f'
        return ridge['signed'](app,player,live,False)
    for name in ('ReadEastApproach','EastGlance','EastLoopLine','EastRearAim','EastRearEyes',
                 'EastWalk','EastWeather','EastRear','DrawEastGround','RidgeDrive','RidgeSurface','RidgeEyes','RidgeWalk','RidgeRange','RidgeAim','GalleryAim','GalleryRange',
                 'LoadHearth','LoadSiding','HearthFloor','ApplyGarden','ReadApproach','HearthWalk'):
        assert name.encode()+b'\0'in dll,('missing compiled hook',name)
    for k in ('-ridgeWeather','-ridgeRear','-ridgeDrive'):
        assert k.encode('utf-16-le') in dll
    for k in ('RidgeRail','RidgeRear','RidgeWeather','RidgeGlance','RidgeLane'):
        assert k.encode()+bytes(1) in dll
    for name in ('-eastWalk','-eastDrive','-eastRear','-eastFilm','-eastWeather','-ridgeWalk','-ridgeFilm','RidgeRoof','RidgeLot','Cherry Lane 4623',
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
    assert len(data['embeddedBytes'])==64
    assert data['atlasBC1']=='326fd17a6eb70eafd9c56bf17b23d69bdee0ca20e6e97ecbf8e44e6580b63f67'
    tile=ridge['central'](player)
    assert bc1_exterior(tile)=='925ffd8b590a58283c24eb91dd9acc17a5a0554395144252b095785d1c0ba6b0'
    assert sha256(tile).hexdigest()=='28604d808399e618c5a1563a911324ec93a3c55e1b62b6bb69b02638f9f23db3',('review imported Central chart',sha256(tile).hexdigest())
    return dict(path=str(app),centralBC1=sha256(tile).hexdigest(),**data)

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--control',action='store_true')
    cli.add_argument('--pack',type=Path,metavar='Unity/Assets')
    cli.add_argument('--player',type=Path)
    args=cli.parse_args()
    if args.pack:
        if args.player or args.control:cli.error('--pack checks staged Eastbank files only')
        return dict(mode='isolated 4,-8',geometry=pack(args.pack,False))
    control=args.control
    app=args.player
    live=prior if control else endpoint/assets
    if not control:
        for name,(_,pin,_)in eastFiles.items():
            if name.startswith(('scripts/','src/','native/')) or name.startswith('Unity/Assets/') and not name.startswith('Unity/Assets/StreamingAssets/'):
                assert digest(endpoint/name)==pin,('damaged Eastbank reference',name)
    player=None
    if app:
        assert app.resolve().is_relative_to(Path.cwd()) and app.suffix=='.app'
        runpy.run_path(str(trusted('scripts/check-unityfs.py')))['check'](app)
        subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
        player=app/'Contents/Resources/Data'
    audit=inventory(live,player,control)
    geometry=pack(live,control)
    actual=signed(app,player,live,control)if player else None
    return dict(mode='Ridgewalk control'if control else 'frozen Eastbank',
                baseline=base.name,assets=audit,geometry=geometry,signedPlayer=actual)

if __name__=='__main__':print(json.dumps(run(),indent=2,allow_nan=False))
