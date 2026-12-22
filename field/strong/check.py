"""Read-only Strong Street crossing scope and signed-player check.

Run from the repository root with the alignment Python and assertions enabled.
--control audits only .source-versions/westgate-release-01, optionally against
the corresponding signed app. --pack is for the current pre-atlas candidate.
The default mode checks the complete pack, optionally against --player.
--strong checks the frozen post-repair release independently of the live project.
"""
from pathlib import Path
from collections import Counter
from hashlib import sha256
import argparse, base64, ctypes, hashlib, json, os, shutil, struct, subprocess, zlib
import numpy as np
import shapely as sh

if not __debug__:
    raise RuntimeError('Enable assertions')
base=Path('.source-versions/westgate-release-01')
assets=Path('Unity/Assets')
stream=Path('StreamingAssets')
prior=base/assets
manifest=(base/'version.json').read_bytes()
assert sha256(manifest).hexdigest()=='841f08e515cf39cb6257dc59bcf47523aabb84931db63003f8698cdad5636ecf'
frozen=json.loads(manifest)['files']
key='0,1'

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
    assert 4<j<k<len(raw) and (n-k)%72==0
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

def evidence():
    name='scripts/field/strong/evidence.json'
    assert digest(base/name)==frozen[name][1]
    record=decode((base/name).read_bytes())
    assert record['osm']['wayIndex']==809 and record['osm']['point'][:3]==[6304679630,49.9,203.3]
    return record

def marking_shapes(raw,control):
    data=np.frombuffer(raw,'u1').reshape(-1,13)
    assert set(data[:,0])==({0} if control else {0,1}),'unexpected marking class'
    p=data[:,1:].copy().view('<u2').reshape(-1,3,2).astype(float)/400+[-4,140]
    polys=sh.polygons(p)
    shape=sh.union_all(polys)
    assert shape.is_valid
    overlap=float(sh.area(polys).sum()-shape.area)
    if control:
        assert len(p)==164 and len(shape.geoms)==3
        section=sh.LineString([[39.76454356,208.59818531],[58.74956461,201.63182142]])
        bars=sh.get_parts(section.intersection(shape))
        assert len(bars)==15
    else:
        survey=evidence()['ortho']
        goals=np.array(survey['rungs'])
        axis=goals[-1]-goals[0]
        axis/=np.linalg.norm(axis)
        section=sh.LineString([goals[0]-axis,goals[-1]+axis])
        white=sh.union_all(polys[data[:,0]==0])
        assert white.geom_type=='MultiPolygon' and sorted(len(piece.interiors)for piece in white.geoms)==[0,11]
        bars=sorted(sh.get_parts(section.intersection(white)),key=lambda a:a.centroid.x)
        assert len(bars)==12,'missing rung or duplicate stop line'
        for goal,bar in zip(goals,bars):
            assert abs(bar.length-.6096)<.003 and bar.centroid.distance(sh.Point(goal))<.002
        for line in [*survey['rails'],survey['stop']]:
            band=sh.LineString(line).buffer(.1524,cap_style='flat')
            assert white.intersection(band).area>band.area-.012,'rail or oblique stop line'
        assert abs(overlap)<1e-7,('overlapping road paint',overlap)
    return dict(faces=len(p),bars=len(bars),paintedM2=shape.area,overdrawM2=max(0.,overlap))

def crossing(cell0,cell1,control):
    # Offsets are triangle indices within paint page (0,1), not global bytes.
    assert len(cell0)==2907*13
    old=cell0[845*13:1009*13]
    assert sha256(old).hexdigest()=='ea584d9b2c5983a638d0264f3cc635e13d5534fa19288ccaf2dea1bfa3155b73'
    if control:
        assert cell0==cell1
        return marking_shapes(old,True)
    assert len(cell1)==2901*13
    assert sha256(cell1).hexdigest()=='6283fb59a370be14b806a07c0c28c9fdddae026c46556091abb9636f9fac6d91'
    # Intervals in old/new face ordinals. The first replaces the crossing
    # and double stripe. The rest cut only the paired yellow lines, the
    # driveway-side white line and its gutter and edge trim. Preserve both
    # the north line and the north shoulder of 477.
    spans=[(845,1009,845,1132),(1523,1529,1646,1652),(1545,1571,1668,1682),
           (1577,1583,1688,1688),(1595,1623,1700,1700),(1629,1635,1706,1706),
           (1649,1679,1720,1720),(1687,1708,1728,1728),(1714,1732,1734,1742),
           (1736,1742,1746,1746),(1762,1772,1766,1766),(1802,1808,1796,1802),
           (1818,1840,1812,1834)]
    prev=now=0
    for i,j,a,b in spans:
        assert cell0[13*prev:13*i]==cell1[13*now:13*a],('unrelated paint edit',prev,i)
        prev,now=j,b
    assert cell0[13*prev:]==cell1[13*now:]
    painted=marking_shapes(cell1[845*13:1132*13],False)
    data=np.frombuffer(cell1,'u1').reshape(-1,13)
    # Only material classes 2 and 3 changed since the first trial. Check
    # the complete ordered white/yellow byte sequence without that build.
    assert Counter(data[:,0].tolist())=={0:1367,1:706,2:432,3:396}
    assert sha256(data[data[:,0]<2].tobytes()).hexdigest()=='c87c574de4a0e2455a7f4dc22f02655fdbcc981a7d84223e6ece8cbe3cc23671'
    pts=data[:,1:].copy().view('<u2').reshape(-1,3,2).astype(float)/400+[-4,140]
    region=sh.union_all(sh.polygons(pts[845:1132]))
    nearby=sh.union_all(sh.polygons(np.vstack((pts[:845],pts[1132:]))))
    assert region.intersection(nearby).area<1e-7,'double paint under crossing'
    painted.update(previousInterval=[845,1009],currentInterval=[845,1132],
                   unchangedFacesInCell=2907-sum(j-i for i,j,_,_ in spans))
    return painted

def paint_check(old,new,live,control):
    path=Path('Resources/RoadRules.json')
    model=decode((prior/path).read_bytes())
    rules=decode((live/path).read_bytes())
    assert model['index'][6]==[0,1,110266,37791]
    assert len(model['index'])==len(rules['index'])==3596
    assert model['stats']['triangles']==4965153
    assert model['profile'][809]==[0,2,0,[9.144,9.144,9.144]]
    assert model['bars'][396]==[49.3119,209.8669,.0892,-.996,4.572,1,0,0,809,-16,-.93,0,7.92]
    if not control:
        model['bars'][396]=[49.7536,205.3771,.0703,-.9975,4.572,1,0,0,809,-16,-.0014,0,7.7446]
        # Recover both offsets as the player does. The control is on the
        # vehicle approach. The pedestrian crossing remains uncontrolled.
        row=rules['bars'][396]
        ctr,axis=np.array(row[:2]),np.array(row[2:4])
        right=np.array([-axis[1],axis[0]])
        lane=ctr+1.524*right
        pole=ctr+row[10]*axis+row[12]*right
        plan=evidence()
        assert sh.LineString(plan['ortho']['stop']).distance(sh.Point(lane))<.0005
        assert np.linalg.norm(pole-plan['laser']['support']['INFRA11671']['centroid'])<.001
        assert len([r for r in rules['bars']if r[9]==-16])==1
    changed=[]
    delta=0
    with (old/'paint.bin').open('rb') as src,(new/'paint.bin').open('rb') as dst:
        for n,(before,after) in enumerate(zip(model['index'],rules['index'])):
            i,j,at,count=before
            I,J,off,size=after
            assert [i,j]==[I,J] and at==src.tell() and off==dst.tell()
            assert off-at==delta and count%13==size%13==0 and min(count,size)>0
            raw,packed=src.read(count),dst.read(size)
            assert len(raw)==count and len(packed)==size
            before[2]+=delta
            if n==6:
                shape=crossing(raw,packed,control)
                before[3]=size
                delta=size-count
            else:
                assert packed==raw,('changed adjacent paint',i,j)
            if raw!=packed:changed.append([i,j])
        assert not src.read(1) and not dst.read(1)
        model['stats']['triangles']+=delta//13
        assert dst.tell()==model['stats']['triangles']*13
    assert changed==([] if control else [[0,1]])
    assert model==rules,('changed road metadata',[k for k,v in model.items()if rules.get(k)!=v])
    if not control:
        assert digest(live/path)=='9372099d17f10c73fe614a14924065794f4f6e13d009e15bda2e8092d96b306a'
    return dict(photoFit=shape,changedPages=changed,identicalPages=len(model['index'])-len(changed),
                stop=model['bars'][396],unchangedControls=len(model['bars'])-int(not control),
                unchangedSigns=len(model['signs']),unchangedMarkers=len(model['marker']),
                totalTriangles=model['stats']['triangles'],offsetDelta=delta)

def page_pixels(blob):
    d=zlib.decompressobj(-15)
    raw=d.decompress(blob)+d.flush()
    assert d.eof and not d.unused_data
    return np.frombuffer(raw,'u1').reshape(290,290,4)

def occupancy(ground,mesh):
    # Recalculate trunk exclusion from packed surfaces rather than relying
    # on a second copy of a generator's unquantized planning polygons.
    z,x=np.mgrid[0:290,0:290]*.5-.25
    z+=144
    region=(x>=30)&(x<=67)&(z>=192)&(z<=225)
    t=triangles(mesh)
    p=t[:,0][:,:,[0,2]].astype(float)
    keep=np.isin(t[:,1,0,0],[-6,-17,-18,-19,-28,-30,-32])
    keep&=(p.min(1)<=[68,226]).all(1)&(p.max(1)>=[29,191]).all(1)
    floor=sh.union_all(sh.polygons(p[keep]))
    distance=sh.distance(sh.points(x[region],z[region]),floor)
    occupied=ground[:,:,1][region]&1
    assert np.array_equal(occupied,distance<.74),'planting exclusion inconsistent with pavement'
    return int(occupied.sum())

def masks(old,new,live,control,models):
    a,b=walk_pages(old),walk_pages(new)
    u,v=[margins(folder/'Resources/CurbMargins.bytes') for folder in (prior,live)]
    assert len(u)==393
    for p,q in ((a,b),(u,v)):
        assert list(p)==list(q)
        change=[k for k in p if p[k]!=q[k]]
        assert change==([] if control else [key]),('unexpected walk or margin page',change)
    prev,now=page_pixels(a[key]),page_pixels(b[key])
    for r,pixels in ((u,prev),(v,now)):
        assert np.array_equal(margin_pixels(r[key]),pixels[:,:,:2])
    assert np.array_equal(prev[:,:,2:],now[:,:,2:]),'public walk mask changed'
    rows,cols=np.where((prev!=now).any(2))
    report=dict(walkPages=len(a),marginPages=len(u),changedSamples=len(rows),
                channelCounts=(prev!=now).sum((0,1)).tolist())
    report['occupied']=[occupancy(page,mesh) for page,mesh in zip((prev,now),models)]
    assert report['occupied']==[725,725 if control else 673]
    if not control:
        coords=np.column_stack([.5*cols-.25,.5*rows+143.75])
        assert np.all(coords>=[30,192]) and np.all(coords<=[67,225]),bounds(coords)
        report['bounds']=bounds(coords)
        assert report['bounds']==[[35.25,197.75],[60.75,221.75]]
        flag=(now[:,:,1]&1).astype(int)-(prev[:,:,1]&1)
        upper=((prev[:,:,:2]&[255,254])!=(now[:,:,:2]&[255,254])).any(2)
        report.update(released=int((flag<0).sum()),reserved=int((flag>0).sum()),curbSamples=int(upper.sum()))
        assert (len(rows),report['released'],report['reserved'],report['curbSamples'])==(612,83,31,608)
        assert sha256(now.tobytes()).hexdigest()=='a92f9bdd57fc1551bad76820a0ead3236260e5b89fe5a8510ee42171386f031b'
    return report

def replay(a,root):
    # Generate ONLY the three local overlays and one apron in memory.
    # No project import, writes, or world rebake. Match final packed floats.
    js="""
import {Model} from './src/models.js'
import {strongLandings} from './scripts/field/strong/landing.mjs'
import {strongPoles,supportSolids} from './scripts/field/strong/supports.mjs'
import {appendStrongWarnings} from './scripts/field/strong/warning.mjs'
import {strongApron} from './scripts/field/strong/apron.mjs'
import {readFileSync as read} from 'node:fs'
const pixels=read(0)
strongApron('0,1',pixels)
const bits=m=>Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer).toString('base64')
const landing=strongLandings(new Model()), walk=bits(landing), offset=landing.pos.length
appendStrongWarnings(landing)
const plates=bits({pos:landing.pos.slice(offset),col:landing.col.slice(offset)})
process.stdout.write(JSON.stringify({walk,plates,poles:bits(strongPoles()),solids:supportSolids(),apron:pixels.toString('base64')}))
"""
    env=dict(os.environ,AMHERST_GRADE_INPUT=str((root/assets/stream/'Amherst/grading.bin').resolve()))
    node=shutil.which('node') or '/opt/homebrew/bin/node'
    if '/ChatGPT.app/' in node:node='/opt/homebrew/bin/node'
    data=decode(subprocess.check_output([node,'--input-type=module','-e',js],
                                       env=env,input=a,cwd=root))
    read=lambda key:base64.b64decode(data[key],validate=True)
    return unpack(read('walk')),unpack(read('plates')),unpack(read('poles')),data['solids'],read('apron')

def junctions(walk,keep):
    # Require entire shared XYZ edges, including both endpoints, without
    # proximity snapping. The reported lengths are plan distances.
    def part(faces,tags):
        t=triangles(faces)
        return t[np.isin(t[:,1,0,0],tags),0].astype(float)
    def edges(faces,tag):
        return {tuple(sorted((tuple(p),tuple(q)))) for tri in part(faces,[tag])
                for p,q in zip(tri,tri[[1,2,0]])}
    counts={}
    for tag,n,metres in ((-6,7,3.2610979743),(-28,2,2.0314495286),(-14,8,.6202119650)):
        tie=edges(walk,tag)&edges(keep,tag)
        span=sum(np.linalg.norm((np.array(p)-q)[[0,2]])for p,q in tie)
        assert len(tie)==n and abs(span-metres)<1e-8,('broken tie',tag,len(tie),span)
        counts[tag]=dict(edges=n,planMetres=round(float(span),6))
    def footprint(faces):
        polys=sh.polygons(part(faces,[-6,-14,-17,-18,-19,-28,-30,-32])[:,:,[0,2]])
        return sh.union_all(polys[sh.area(polys)>1e-10])
    added,retained=footprint(walk),footprint(keep)
    assert added.intersection(retained).area<1e-10,'overlap with retained pavement'
    return counts,added.union(retained)

def apron(a,b,expected):
    assert b==expected,'ground differs from apron replay'
    assert sha256(b).hexdigest()=='cea8de472511b2c959232eb68b0e9ed2a5332d628fbee28de6b32847e7ca08a2'
    p,q=[np.frombuffer(raw,'u1').reshape(288,288,4) for raw in (a,b)]
    rows,cols=np.where((p!=q).any(2))
    coords=np.column_stack([.5*cols+.25,.5*rows+144.25])
    assert bounds(coords)==[[36.25,198.75],[60.25,222.25]]
    assert Counter(map(tuple,q[rows,cols,:3]))=={(89,86,101):15,(111,139,67):142}
    return dict(changedRGB=len(rows),bounds=bounds(coords),originalLandCover=True)

def geometry(old,new,a,b,prev,cur,root):
    # Historical 477 south-side furnish calls 4–10 and 20–21, plus
    # the first two driveway segments. Preserve every other triangle in
    # exact source order, including all positions and material triplets.
    spans=((934,976),(1134,1192),(1252,1284),(1384,1406),(1476,1498),(3948,3990))
    removed={i for a,b in spans for i in range(a,b)}
    keep=[face for i,face in enumerate(old)if i not in removed]
    assert len(keep)==14059
    assert sha256(b''.join(keep)).hexdigest()=='bbb3bf7ecd291e73a41d7eae917d4daf0a78af40ed2f5dc3def553345a673cd0'
    walk,plates,poles,solids,pixels=replay(a,root)
    assert solids==[[11.27,196.49,.28,.28,0,[]],[60.965,201.072,.26,.26,0,[]],[85.55,187.98,.28,.28,0,[]]]
    assert cur==[prev[0],prev[1]+solids,*prev[2:]],'changed old instances, collisions or road links'
    assert len(walk)==467 and sha256(b''.join(walk)).hexdigest()=='f640f600913610afda1ac7638ea87275d328574f9d704a32b6504c3400791fd8'
    assert len(poles)==4314 and sha256(b''.join(poles)).hexdigest()=='2e4b5f58a15ae7bbe201863d801cf4c5766995dae23779e1bdcaafa101b2c3b0'
    assert len(plates)==9263 and sha256(b''.join(plates)).hexdigest()=='fbcd3033f721d0b73815d29b6e78b6bf74c5fed247ff6ff9869324123e1dd6c2'
    for rgb in [poles,plates]:
        assert ((triangles(rgb)[:,1]>=0)&(triangles(rgb)[:,1]<=1)).all(),'unplanned material tag'
    assert new==keep[:3772]+walk+plates+keep[3772:]+poles,'wrong packed geometry, order or materials'
    joins,pavement=junctions(walk,keep)
    gaps=[sh.box(x-w/2,z-h/2,x+w/2,z+h/2).distance(pavement)for x,z,w,h,*_ in solids]
    assert np.allclose(gaps,[.1101928711,.0270388916,.1762745579],atol=1e-8,rtol=0)
    return dict(preserved=len(keep),removed=len(removed),landings=len(walk),warnings=len(plates),
                supports=len(poles),addedColliders=len(solids),typedContacts=joins,
                poleClearanceMetres=np.round(gaps,6).tolist(),apron=apron(a,b,pixels))

def tile(u,total,v,size,control,root):
    prev,a,old=cell(u,total)
    cur,b,new=cell(v,size)
    assert len(old)==14277 and [len(i)for i in prev]==[49,20,0,5]
    assert prev[3]==[477,808,809,2277,2366]
    assert sha256(a).hexdigest()=='bc04b48f30b3c482330e56fe80455a64660774ecfb6d046b4fbf91f9cccf4309'
    assert sha256(b''.join(old)).hexdigest()=='1faee52dfdd23c1597dedcfee3e6e5876d23c59a0663bfcd1e5fa69cd5dfb32a'
    assert a[3::4]==b[3::4],'changed NOAA classification'
    if control:
        assert a==b and new==old and cur==prev
        checked=dict(preserved=len(old))
    else:
        checked=geometry(old,new,a,b,prev,cur,root)
    return dict(faces=len(new),**checked,roadLinks=prev[3],
                oldInstances=len(prev[0]),oldColliders=len(prev[1])),(old,new)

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
    return dict(identicalCells=len(a)-len(changed),changedCells=changed,driveway=focus),models

def hooks(path):
    source=(prior/'Amherst/PlayCheck.cs').read_bytes()
    anchor=b'            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-rampWalk")>=0){'
    additions=b''.join(b'            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-strong'+name+b'")>=0){\n'
                       b'                yield return Strong'+name+b'();Application.Quit();yield break;\n'
                       b'            }\n' for name in (b'Walk',b'Drive'))
    assert source.count(anchor)==1 and path.read_bytes()==source.replace(anchor,additions+anchor),'unexpected PlayCheck change'

def stand_source(path):
    # A collision box stops candidate 141. Preserve its random draws at the
    # measured (11.5,196.5) crown but never add its pose. No other branch
    # of the placement stream, or even its comments, may change.
    old=(prior/'Amherst/Woodland.cs').read_bytes()
    anchor=b'                    bool formerRoot=west3515&&j==3'
    patch=b"""                    // Strong Street pole 11677 occupies the old candidate.
                    // Consume its draws so downstream trees retain their poses.
                    bool formerRoot=cell.x==0&&cell.y==1&&i==1&&j==7&&(point-new Vector2(11.5f,196.5f)).sqrMagnitude<.0001f||
                        west3515&&j==3"""
    assert old.count(anchor)==1 and path.read_bytes()==old.replace(anchor,patch),'unexpected Woodland change'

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

def inventory(live,app,control,pack):
    # The frozen asset list also protects the Afterhours source art, HDRP
    # configuration, scene, shared materials and all original gameplay code.
    expected={Path(k).relative_to(assets) for k in frozen if k.startswith('Unity/Assets/')}
    def paths(root):
        return {p.relative_to(root)for p in root.rglob('*')if p.is_file()}
    assert len(expected)==650 and paths(prior)==expected
    extras={Path('Amherst')/('Strong'+task+'.cs')for task in ['Drive','Walk']} if not control else set()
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
        assert digest(prior/p)==tag,('damaged Westgate reference',p)
        actual=tag if control else digest(live/p)
        if actual!=tag:changes.add(p)
        if app and p in streams:assert digest(app/p)==actual,('player stream mismatch',p)
    if not control:
        required={stream/'Amherst'/(name+'.bin') for name in ('world','index','walks','paint')}
        required.update({Path('Resources/CurbMargins.bytes'),Path('Resources/RoadRules.json'),Path('Amherst/PlayCheck.cs')})
        required.add(Path('Amherst/Woodland.cs'))
        atlas=Path('Resources/DistantStreets.jpg')
        if not pack:required.add(atlas)
        assert changes-{stream/'Credits.txt'}==required,('changed files',changes^required)
        hooks(live/'Amherst/PlayCheck.cs')
        stand_source(live/'Amherst/Woodland.cs')
        if atlas in changes:
            tool=Path(os.getenv('JPEG_TURBO','/opt/homebrew/opt/jpeg-turbo'))/'bin/jpegtran'
            def untouched(file):
                return sha256(subprocess.check_output([tool,'-copy','none','-wipe','48x64+3664+3984',file])).digest()
            assert untouched(live/atlas)==untouched(prior/atlas),'unrelated distant streets changed'
    else:
        assert not changes
    return dict(unchangedAssets=len(expected)-len(changes),verifiedStreamingFiles=len(streams),
                changedAssets=sorted(map(str,changes)),additions=sorted(map(str,found-expected)))

def verify_player(player,app,live,control):
    if control:
        assert digest(app/'Managed/Assembly-CSharp.dll')=='0cba9491c772dbcef60e477c729628b3852b90232be47eefe04cafb975ad3634'
        assert digest(app/'data.unity3d')=='25cbe583ff2f621b51cdaa5a389eebf473433aba8fb709bb531f1a70d8675fe0'
    data=compiled(app,live)
    assert len(data['embeddedBytes'])==56
    code=(app/'Managed/Assembly-CSharp.dll').read_bytes()
    stand_player(code,control)
    for opt in ('-strongWalk','-strongDrive'):
        assert (opt.encode('utf-16-le') in code)==(not control),('player hook mismatch',opt)
    return dict(path=str(player),**data)

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--control',action='store_true')
    cli.add_argument('--pack',action='store_true')
    cli.add_argument('--strong',action='store_true',help='Compare frozen Strong to Westgate')
    cli.add_argument('--player',type=Path)
    args=cli.parse_args()
    if args.pack and (args.control or args.player):cli.error('--pack is only for a pre-atlas candidate')
    if args.strong and (args.control or args.pack):cli.error('--strong selects the frozen Strong release')
    root=base if args.control else Path('.source-versions/strong-release-01') if args.strong else Path('.')
    if args.strong:
        assert digest(root/'version.json')=='5df4bfb0d650f343f9de874ef4d6639754ee2eb45103ed8c3a00e43691d16e53'
        release=decode((root/'version.json').read_bytes())['files']
        for name in ['native/data/survey.bin','scripts/field/strong/apron.mjs','scripts/field/strong/landing.mjs',
                     'scripts/field/strong/edge.mjs','scripts/field/strong/supports.mjs','scripts/field/strong/warning.mjs']:
            assert digest(root/name)==release[name][1],('damaged Strong replay input',name)
    live=root/assets
    app=None
    if args.player:
        assert args.player.resolve().is_relative_to(Path.cwd()) and args.player.suffix=='.app'
        subprocess.run(['codesign','--verify','--deep','--strict',args.player],check=True)
        app=args.player/'Contents/Resources/Data'
    ledger=inventory(live,app,args.control,args.pack)
    for file in ('native/data/routes.bin','scripts/field/strong/evidence.json'):
        assert digest(root/file)==digest(base/file)==frozen[file][1]
    old=prior/stream/'Amherst'
    new=(app or live)/stream/'Amherst'
    world,models=world_check(old,new,args.control,root)
    paint=paint_check(old,new,live,args.control)
    walk=masks(old,new,live,args.control,models)
    player=verify_player(args.player,app,live,args.control) if app else None
    if args.strong:
        assert ledger['unchangedAssets']==640 and len(ledger['additions'])==4
        for name in ledger['changedAssets']+ledger['additions']:
            assert digest(live/name)==release[str(assets/name)][1],('damaged Strong release asset',name)
        if app:
            assert digest(app/'Managed/Assembly-CSharp.dll')=='84ce3f4363dcc04f8447535f305c9bef0e633d3da3ea64e1d18a2634a429439e'
            assert digest(app/'data.unity3d')=='6683823f0b22a2d3ef7e404af7f4a1248efaab1087f4da484991883e0a85bdc2'
    return dict(mode='Westgate control' if args.control else 'pre-atlas pack' if args.pack else 'frozen Strong release' if args.strong else 'Strong candidate',
                baseline=base.name,network=digest(new/'routes.bin'),world=world,
                paint=paint,walkPages=walk,assets=ledger,signedPlayer=player)
if __name__=='__main__':
    print(json.dumps(run(),indent=2,allow_nan=False))
