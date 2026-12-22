"""Check installed Gables houses against Bend in place. No imports, copies or asset writes.
From project root run with NumPy and Python -IB. --preview is explicitly pre-install only.
"""
import argparse, collections, functools, hashlib, itertools, json, math, re, struct, zlib
from pathlib import Path
import numpy as np
if not __debug__: raise RuntimeError('Run with assertions enabled')
arg=argparse.ArgumentParser()
arg.add_argument('--preview',action='store_true',help='simulate frozen candidate in memory on Bend sources')
arg.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
opt=arg.parse_args()
base=Path('.source-versions/bend-release-01')
frozen=base/'scripts/field/bend/distance'
control=base/'Unity/Assets'
assets=control if opt.preview else opt.assets
cs,res,stream=(assets/k for k in ('Amherst','Resources','StreamingAssets/Amherst'))
def digest(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1<<20),b''):h.update(b)
    return h.hexdigest()

# No live fallback. The original Bend release and frozen reviewed diff
# are an independent reference. Apply text hunks to strings only.
for p,s in {
    frozen/'BendHouses.cs':'f6873aa2aadc460953b3c0ea3c1c35055233050c3080b4740f3243004488fd17',
    frozen/'hooks.patch':'a9212c66e6a3c577c7f0618a7dd0dc823265933cf66deb349591f4db015f084a',
    frozen/'feet.patch':'d88fca39b04c22b145eaa9cd5839795dd6e8ce8788e5d04d146ef32b7146c212',
    control/'Amherst/Neighborhood.cs':'b4bf0622b84a27ff25f500d3d57037ec3932e983eae35a22115cbc4a8ed461a0',
    control/'Amherst/Rooflines.cs':'29ed1fee9626f9a6a972aa3224df29e205b6373f6b9ef9399bc8c551c155a569',
    control/'Resources/Cherry.bytes':'e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796',
    control/'Resources/LoopPackets.bytes':'f21aa333cb2a3c14f1882ebffb00d4bf33de1a90b30221d5771d475b753e8e76',
}.items(): assert digest(p)==s,('control changed',p)
overlay={k:(control/'Amherst'/k).read_text() for k in ('Neighborhood.cs','Rooflines.cs')}
overlay['BendHouses.cs']=(frozen/'BendHouses.cs').read_text()
for patch in ['hooks.patch','feet.patch']:
    for file in (frozen/patch).read_text().split('--- a/Unity/Assets/Amherst/')[1:]:
        name=file.splitlines()[0]
        for hunk in re.split(r'^@@ .*?@@.*?\n',file,flags=re.M)[1:]:
            part=lambda signs:''.join(t[1:]for t in hunk.splitlines(True) if t[:1] in signs)
            old,new=part(' -'),part(' +')
            assert old and overlay[name].count(old)==1,name
            overlay[name]=overlay[name].replace(old,new)
def compact(s):return re.sub(r'\s+','',re.sub(r'//[^\n]*','',s))
def source(name):
    f=name+'.cs'
    if opt.preview and f in overlay:return overlay[f]
    return (cs/f).read_text()
def scope(text,header):
    assert text.count(header)==1,header
    i=text.index(header)
    start=text.index('{',i)
    level=0
    for k in range(start,len(text)):
        if text[k]=='{':level+=1
        if text[k]=='}':
            level-=1
            if level==0:return text[i:k+1]
    raise AssertionError(header)
def equal(k):
    if not opt.preview:assert digest(assets/k)==digest(control/k),('Bend dependency changed',k)
# A camera diagnostic elsewhere in a partial class is allowed. Rendering
# and suppression functions must remain identical apart from the reviewed hooks.
for name in ('BendHouses','Rooflines'):
    assert compact(source(name))==compact(overlay[name+'.cs']),('unexpected installed source',name)
for method in ('void MakeLoop(','void LoadPlaces(','void Stream(','void Sky(','SurfaceBuffers DecodeSurface(byte[] raw,int id,int bytes,','Mesh UploadSurface(','GameObject Make('):
    assert compact(scope(source('Neighborhood'),method))==compact(scope(overlay['Neighborhood.cs'],method)),method
for name in ('Skyline','Stroll','BendFronts','BendLeaves','Hearth','HearthSiding','EastDistant','PorchDistance'):
    equal('Amherst/'+name+'.cs')
ch=compact(source('Neighborhood'))
for term in ('MakeLoop();InitSkyline();','if(loopHomes.Contains(anchor))continue;',
             'foreach(varmeshinloopMeshes)Destroy(mesh);','mesh.SetNormals(buffers.normals,0,n)',
             'ToSingle(raw,4+i*8)','Mathf.Max(Mathf.Abs(a.x-b.x),Mathf.Abs(a.y-b.y))'):
    assert term in ch,term
for name in ('facades.png','MarketGlass.shader','red_bricks_04.jpg','roof_slates_03.jpg'):
    equal('Resources/'+name);equal('Resources/'+name+'.meta')
for name in ('survey','grading','sills','overpasses'):
    equal('StreamingAssets/Amherst/'+name+'.bin')
roofFiles=re.findall(r'ReadRooflines\("([^"]+)"',source('Skyline'))
for name in ('Cherry','LoopPackets','Hearth','HomeSites','HomeElevations','Skyline','Storefronts','BendLeaves','BendFronts',*roofFiles):
    equal('Resources/'+name+'.bytes')
csH=compact(source('BendHouses'))
registrations={int(i):tuple(map(int,v.split(','))) for i,v in re.findall(r'(\d+)=>\(([-0-9,]+)\)',csH)}
feet={int(i):list(map(int,v.split(','))) for i,v in re.findall(r'(\d+)=>new\[\]\{([0-9,]+)\}',csH)}
assert set(registrations)==set(feet)=={1,3,4,5,6,7,8}
assert sum(map(len,feet.values()))==87
def resource(name):return res/(name+'.bytes')
def read(name):return resource(name).read_bytes()
def at(buf,pos=0):return struct.unpack_from('<i',buf,pos)[0]
def key(x,z):return round(float(x)*10),round(float(z)*10)
def owner(k):return k[0]//1440,k[1]//1440
raw=resource('Cherry')
anchors=[key(*v)for v in np.fromfile(raw,'<f4',count=18,offset=4).reshape(-1,2)]
assert len(set(anchors))==9
raw=np.memmap(raw,'<f4','r',offset=76).reshape(2,-1,3,3)
pack=np.fromfile(resource('LoopPackets'),'<i4')
assert tuple(pack[:3])==(0x3148434c,raw.shape[1],10)
p=3;ids={};first={}
for i in range(10):
    n=pack[p];p+=1
    run=pack[p:p+2*n].reshape(-1,2);p+=2*n
    first[i]=run[0][1]
    ids[i]=np.concatenate([np.arange(a,a+b)for a,b in run])
assert p==len(pack) and np.array_equal(np.sort(np.concatenate(list(ids.values()))),np.arange(raw.shape[1]))
hse=read('HomeSites');hlo=read('HomeElevations')
assert hse[:4]==b'HSE1' and hlo[:4]==b'HLO1'
kit=collections.defaultdict(list)
for row in np.frombuffer(hse,'<f4',offset=8).reshape(-1,7):
    k=key(row[1],row[2])
    if k in anchors:kit[k].append(int(row[0]))
p=8;cost=[]
for _ in range(at(hlo,4)):
    count=at(hlo,p);p+=4+60*count;cost.append(count)
assert p==len(hlo)
sky=collections.defaultdict(list)
for row in np.fromfile(resource('Skyline'),'<f4').reshape(-1,8):
    k=key(row[0],row[2])
    if k in anchors:sky[k].append(int(row[7]))
assert all(sky[k]==[1] for k in anchors)
assert kit[anchors[0]]==[27] and not kit[anchors[2]]
for name in roofFiles:
    with resource(name).open('rb') as f:
        n=at(f.read(4))
        assert not any(key(*v)in anchors for v in struct.iter_unpack('<ff',f.read(n*8))),name
store=read('Storefronts');p=8
for _ in range(4):p+=at(store,p)+4
assert not any(key(r[1],r[3])in anchors for r in struct.iter_unpack('<8f',store[p:]))
def world(assets):
    root=assets/'StreamingAssets/Amherst';idx=json.loads((root/'index.bin').read_bytes())
    out=collections.defaultdict(list);cells=[]
    with (root/'world.bin').open('rb')as f:
        for name in ('4,-8','5,-8'):
            start,count,size=idx[name];f.seek(start)
            cell=zlib.decompress(f.read(count));assert len(cell)==size
            cells.append(hashlib.sha256(cell).digest())
            for row in json.loads(cell[4:4+at(cell)])[0]:
                if 24<=row[0]<=39:out[key(row[1],row[3])].append(int(row[0]))
    return cells,out
cells,instance=world(assets)
assert cells==world(control)[0]
for i,k in enumerate(anchors):assert instance[k]==([39] if i==2 else kit[k]),('instance',i,k)
# A non-loop neighbor in the same cell, using the same kit, is not suppressed.
assert instance[(8143,-10286)]==[33] and (8143,-10286) not in anchors

# Survey, 3 m grading and the horizon's 6/12/36 m triangles. Verify
# no lake overrides, then replay the sparse overpass grade table.
import gzip
equal('StreamingAssets/Amherst/reservoirs.bin')
with gzip.open(stream/'reservoirs.bin') as f:
    magic,bodies,pages,_=struct.unpack('<4siii',f.read(16))
    assert magic==b'LAK1'
    f.read(4*bodies);water=set()
    for _ in range(pages):
        u,v,body=struct.unpack('<hhB',f.read(5));water.add((u+72,v+59))
        if not body:f.read(48*48*3)
survey=np.memmap(stream/'survey.bin','<i2','r').reshape(3900,5500)
grades=np.memmap(stream/'grading.bin',[('id','<i4'),('tile','<i2',(48,48))],'r')
page={q['id']:q['tile']for q in grades}
bridgeRows=json.loads((stream/'overpasses.bin').read_bytes())['vertices']
bridges=dict(zip(bridgeRows[::2],bridgeRows[1::2]))
@functools.lru_cache(None)
def y(x,z):
    i,j=(x+10800)//3,(z+9300)//3
    assert 0<x<1000 and -1300<z< -900 and ((i-144)//48,(j-268)//48) not in water
    pixels=sum(int(survey[(j+a)//2,(i+b)//2])for a,b in itertools.product(range(2),repeat=2))
    g=page.get(i//48+256*(j//48))
    baseY=np.float32(pixels)*np.float32(.0125)-np.float32(95)
    sample=bridges.get(i+11000*j)
    offset=round(np.float32(sample)-baseY*np.float32(1000)) if sample is not None else (int(g[j%48,i%48]) if g is not None else 0)
    return float(baseY+np.float32(offset)*np.float32(.001))
def grade(x,z,d,e):
    a,b=math.floor(x/d)*d,math.floor(z/e)*e
    u,v=(x-a)/d,(z-b)/e
    return y(a+d,b)*min(u,1-v)+y(a,b+e)*min(v,1-u)+max(1-u-v,0)*y(a,b)+max(u+v-1,0)*y(a+d,b+e)
grids=list(itertools.product((6,12,36),repeat=2))
def breaks(a,b,d,e):
    # Include each triangle cut along the edge, including the diagonal.
    x,_,z=map(float,a);u,_,v=map(float,b);ts={0.,1.}
    for start,end in ((x/d,u/d),(z/e,v/e),(x/d+z/e,u/d+v/e)):
        for i in range(math.floor(min(start,end))+1,math.ceil(max(start,end))):ts.add((i-start)/(end-start))
    return [grade(x+(u-x)*t,z+(v-z)*t,d,e)for t in ts]
def normals(pts):
    # Restore Unity +Z, then use its 021 winding.
    verts=pts*np.array([1,1,-1],dtype='<f4')
    cross=np.cross(verts[:,2]-verts[:,0],verts[:,1]-verts[:,0])
    length=np.linalg.norm(cross,axis=1)
    return cross/np.where(length>1e-5,length,np.inf)[:,None],length
def material(c):
    # Raw -n tags are exact. Legacy swatch markers are unambiguous
    # primary colours in the participating packets.
    g=np.clip(c,0,1)
    rgb=np.rint(np.where(g<=.0031308,12.92*g,1.055*g**(1/2.4)-.055)*31).astype(int)
    out=np.zeros(len(c),dtype=np.uint8)
    for j,color in enumerate([(23,14,10),(31,0,31),(0,31,0),(0,31,31),(31,31,0)],1):
        out[(rgb==color).all(axis=1)]=j
    for tag,slot in re.findall(r'-(\d+)f=>(\d+)',scope(source('Neighborhood'),'SurfaceBuffers DecodeSurface(byte[] raw,int id,int bytes,')):
        out[c[:,0]==-int(tag)]=int(slot)
    assert (out[c[:,0]<0]>0).all()
    return out
# Direct live provenance. Material group masks are suppressed first.
# Only the leaf ranges remove vertices before the architectural split.
leaf=read('BendLeaves')
assert struct.unpack_from('<4siII',leaf)==(b'BDL1',resource('Cherry').stat().st_size,17,59280)
l=16+17*8
removed=collections.defaultdict(list)
for row in re.findall(r'case (\d+): (?:Drive\((\d+),(\d+)\);)?Walk\((\d+),(\d+),(\d+)\);',source('BendFronts')):
    i,start,n,a,b,c=map(lambda v:int(v or 0),row)
    if n:removed[i].append((start,n,-2))
    removed[i]+=[(a,b,-17),(a+b,c,0)]
assert set(removed)==set(registrations)
assert 'if(packet==7)TakeStrollRun(b.groups[8],2738,158);' in compact(source('Stroll'))
removed[7].append((2738,158,-2))
stats=collections.Counter()
swatch=collections.Counter()
counts=json.loads((frozen/'counts.json').read_text())
deep=0.;shallow=-100.;groundMin=100.
for i in range(10):
    span=at(leaf,l)
    runs=np.frombuffer(leaf,dtype='<u2',count=span*4,offset=l+4).reshape(-1,4).astype(int)
    l+=4+8*span
    if i not in registrations:continue
    x,z,proxy,parcel,a,b,c=registrations[i]
    assert anchors[i]==(x,z) and first[i]==parcel and 0<a<b<c<parcel
    assert kit[x,z]==[proxy]
    stats['proxyFaces']+=cost[proxy-24]
    xyz,uv=raw[:,ids[i]]
    tag=uv[:,0,0];group=material(uv[:,0])
    draw=group!=19
    for start,n,t in removed[i]:
        end=start+n
        assert n>0 and end<=parcel and draw[start:end].all()
        if t:assert (tag[start:end]==t).all()
        else:assert (group[start:end]==0).all()
        draw[start:end]=False
    gone=np.zeros(len(draw),bool)
    for j,n,_,_ in runs:
        assert j>=c and (group[j:j+n]==0).all() and draw[j:j+n].all() and not gone[j:j+n].any()
        gone[j:j+n]=True
    src=np.flatnonzero(~gone)
    # Simulate Array.Copy semantics, including overlaps. Verify actual
    # membership per layer and exact ordered triplets, not just counts.
    q=a+c-b
    dst=np.concatenate((src[:a],src[b:c]))
    remainder=src.copy()
    remainder[:b-a]=remainder[a:b].copy()
    remainder[b-a:len(src)-q]=remainder[c:].copy()
    remainder=remainder[:len(src)-q]
    assert np.array_equal(np.sort(np.r_[dst,remainder]),src)
    eligible=draw[src]
    assert draw[dst].all()
    original=src[eligible]
    mats=group[src]
    occupied=0
    for layer in np.unique(mats[eligible]):
        idx=np.flatnonzero((mats==layer)&eligible)
        sel=(idx<a)|((idx>=b)&(idx<c))
        houseIndex=idx[sel]-np.where(idx[sel]<a,0,b-a)
        yardIndex=idx[~sel]-np.where(idx[~sel]<b,a,q)
        assert np.array_equal(dst[houseIndex],src[idx[sel]])
        assert np.array_equal(remainder[yardIndex],src[idx[~sel]])
        stats['extraNearSubmeshes']+=int(bool(len(houseIndex) and len(yardIndex)))
        stats['farSubmeshes']+=int(bool(len(houseIndex)))
        occupied+=len(houseIndex)
    assert occupied==q
    assert np.array_equal(np.sort(np.r_[dst,remainder[draw[remainder]]]),original)
    stamp=hashlib.sha256()
    for s,t in [(0,a),(b,c)]:
        for channel in [xyz,uv]:stamp.update(channel[s:t].tobytes())
    assert stamp.hexdigest()==counts[i]['sha']
    oldNormal,length=normals(xyz[dst])
    stats['originalSubThresholdNormals']+=int((length<=1e-5).sum())
    roof=(group[dst]==(4 if i==4 else 7))&(np.abs(oldNormal[:,1])>.2)
    assert roof.sum()>0 and (group[dst]==14).any()
    assert np.isfinite(oldNormal).all() and np.isfinite(uv[dst]).all()
    stats['roofFaces']+=int(roof.sum())
    stats['glassFaces']+=int((group[dst]==14).sum())
    # Replay bottom extension in float32. Every new face must be a
    # vertical continuation, use identical swatch and matching normals,
    # and connect at an original lower edge. No cap faces or new slots.
    extra=[];offsets=feet[i]
    assert sorted(set(offsets))==offsets
    for start in offsets:
        for side in [4,6,8,10]:
            j=b+start+side
            assert j+2<=c and (group[j:j+2]==0).all() and draw[j:j+2].all()
            assert np.array_equal(xyz[j:j+2],xyz[dst[a+start+side:a+start+side+2]])
            part=xyz[j:j+2].copy()
            assert (uv[j:j+2]==uv[j,0]).all()
            low=part[0,0,1]
            assert low==part[0,1,1]==part[1,2,1] and part[0,2,1]>low
            pts=part.reshape(6,3)
            pts[[0,1,5],1]=low-np.float32(1.66)
            pts[[2,3,4],1]=low
            n,length=normals(part)
            assert min(length)>1e-5 and np.max(abs(n[:,1]))<1e-6
            assert np.max(abs(n-normals(xyz[j:j+2])[0]))<2e-6
            assert np.array_equal(pts[[4,2]],xyz[j,:2])
            p,r=pts[:2]
            shallow=max(shallow,float(low)-min(breaks(p,r,3,3)))
            for d,e in grids:
                land=min(breaks(p,r,d,e))-.54
                deep=max(deep,float(low)-land)
                groundMin=min(groundMin,land-float(pts[0,1]))
            extra.append(part)
    extra=np.concatenate(extra)
    def facekeys(t):
        return {tuple(sorted(v.tobytes()for v in f))for f in t}
    new=facekeys(extra)
    assert len(new)==len(extra) and not (new&facekeys(xyz[original])),('duplicate post',i)
    n1,n2=len(dst)+len(extra),len(remainder)
    assert n1*3<65536 and n2*3<65536
    stats['originalHouseFaces']+=len(dst)
    stats['extraFaces']+=len(extra)
    stats['beforeBytes']+=96*len(src)+(6 if len(src)*3<=65535 else 12)*len(original)
    stats['afterBytes']+=96*(n1+n2)+6*(len(original)+len(extra))
    stats['peakExtraVertexScratch']=max(stats['peakExtraVertexScratch'],n1*96)
    print('lot',i,'firstRun',int(first[i]),'shell+deck',q,'feet',len(extra),'roof',int(roof.sum()),'kit',proxy,'owner',owner((x,z)))
assert l==len(leaf)
assert deep<1.48 and shallow<-.09 and groundMin>.18
print(dict(stats),dict(shallow=round(shallow,4),deep=round(deep,4),groundMin=round(groundMin,4)))

# Discrete owner visibility test. Check the 795 m prop cutoff from both
# directions, the exact nine-cell bound, distance suppression, both tiles,
# and mixed ownership during a queued load. This is a submission gate,
# not a pixel test. Occlusion and frustum culling happen after this gate.
equal('Amherst/Streaming.cs')
assert 'previous=center;' in source('Streaming')
assert 'if(move)ChangeRing(player,center,jump);' in compact(source('Streaming'))
assert 'if(s.kit==0)return;' in csH
assert 'boolshow=close||(!testHideDistance&&Distance(previous,item.owner)<=FarCells);' in csH
assert 'constintNearCells=3,FarCells=9;' in compact(source('Skyline'))
assert 'if(cherry.activeSelf!=onLoop)cherry.SetActive(onLoop);' in ch
assert stats['proxyFaces']==715 and stats['originalHouseFaces']==51208 and stats['extraFaces']==696
assert stats['originalSubThresholdNormals']==0 and stats['roofFaces']==79 and stats['glassFaces']==372
assert stats['beforeBytes']-stats['afterBytes']==97062
assert stats['extraNearSubmeshes']==8 and stats['farSubmeshes']==32
def gate(x,z,hidden=False):
    point=np.array([x,z],dtype='<f4')
    delta=point-np.array([674,-1075],dtype='<f4')
    close=bool(delta@delta<795**2)
    cx,cz=map(int,np.floor(point/144))
    shown=[]
    for i in registrations:
        hx,hz=owner(anchors[i]);dist=max(abs(cx-hx),abs(cz-hz))
        if close:assert dist<=9
        # 795 m and active-cell membership are different predicates.
        # At the two eastern outer corners of the three-cell ring, a
        # prop-hidden house can have a live tile. Only the QA distance
        # switch suppresses those submissions. Normal play must keep them.
        show=close or not hidden and dist<=9
        if dist<=3 and not close:
            assert hx==5 and cx==8 and cz in (-11,-5)
            assert show!=hidden
        assert show==(close if hidden else dist<=9)
        if show:shown.append(i)
    return close,shown
for x,z in itertools.product(range(-8,18),range(-20,5)):
    for fx,fz in ((.25,.25),(72,72),(143.75,143.75)):
        for hidden in (False,True):
            gate(x*144+fx,z*144+fz,hidden)
for z in (-1583.75,-576.25):
    assert gate(1295.75,z)==(False,list(registrations))
    assert gate(1295.75,z,True)==(False,[])
for d in range(360):
    t=math.radians(d)
    for radius in (794.9,795.1):
        x,z=674+radius*math.cos(t),-1075+radius*math.sin(t)
        close,shown=gate(x,z)
        assert close==(radius<795) and len(shown)==7
import csv
views=0
for name in ('front','rear','deck','stair'):
    table=Path('scripts/field/gables')/(name+'.csv')
    if opt.preview and not table.is_file():continue
    camera=collections.defaultdict(dict)
    with table.open()as f:
        for title,*p in csv.reader(f):
            label,state=title.rsplit('-',1)
            code=int(label.split('-')[1])
            assert code in registrations and state in ('in','out','return') and state not in camera[label]
            x,z=map(float,p[:2]);close,shown=gate(x,z)
            assert code in shown and len(shown)==7
            if state!='return':assert close==(state=='in'),title
            camera[label][state]=p
            views+=1
    if name!='stair':assert {int(label.split('-')[1])for label in camera}==set(registrations)
    for states in camera.values():
        assert set(states)=={'in','out','return'} and states['return']==next(iter(states.values()))
print('Preview' if opt.preview else 'Installed','direct source and packed replay PASS',dict(cameraRows=views,radialPositions=720,cellTests=3900))
