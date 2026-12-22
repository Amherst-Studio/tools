"""BFR2 runtime audit. Checks renderer slot ownership and interaction with BDL1.
Run with numpy from repo root. Optional arguments: assets, staged C#, staged BFR2,
staged BDL1. Staged inputs allow the same test before and after integration.
"""
from pathlib import Path
import re, sys, struct, json
from collections import Counter, defaultdict
import numpy as np

if not __debug__:raise RuntimeError('Run with assertions enabled')
def arg(i,default):return Path(sys.argv[i]) if len(sys.argv)>i else default
assets=arg(1,Path('Unity/Assets'))
cs=arg(2,assets/'Amherst')
res=assets/'Resources'
fronts=arg(3,res/'BendFronts.bytes').read_bytes()
leaves=arg(4,res/'BendLeaves.bytes').read_bytes()
def source(file):
    file=f'{file}.cs'
    return (cs/file).read_text()
def order(file,*tokens):
    s=source(file);at=0
    for q in tokens:
        assert s.count(q)==1,q
        at=s.index(q,at)+len(q)
order('Neighborhood','LoadBendLeaves(raw);','ReadApproach(buffers);','TransferStones(i,buffers);',
      'TransferBendFronts(i,buffers);','TransferBendLeaves(i,buffers);','LoadBendFronts();',
      'StreamRing(player,center,immediate);','UpdateStroll();','foreach(var mesh in strollMeshes)Destroy(mesh);')
order('Skyline','foreach(var item in stroll)','item.grid=Axis(item.x-','DrawStroll(args);','DrawWalkMargins(eye,args);','DrawBendLeaves(eye,args);')
order('Stroll','void UpdateStroll()','item.close.SetActive','void DrawStroll','Distance(previous,item.cell)>FarCells',
      'var part=item.far[item.grid];','int side=mixed==2?0:1;','var path=bendEnds[side];','args.material=fronts[22];','var garage=garageEnds[side];','Graphics.RenderMesh(args,garage,0,Matrix4x4.identity);')
order('BendFronts','void LoadBendFronts()','var near=StrollMesh(r,tag);','row.close=Make(',
      'for(int g=0;g<9;g++)row.far[g]=StrollMesh(r,tag);','stroll.Add(row);','bendEnds[side]=StrollMesh(r,-17);','garageEnds[side]=StrollMesh(r,-2);')
assert 'if(seen!=0x7ff7)' in source('BendFronts') and 'tag==-17?5:10' in source('BendFronts')
# Decode live transfer calls, including the faces that would be removed
# from swatch group 0 before BDL1's vertex compaction.
survey=json.loads(Path(__file__).with_name('private-gables.json').read_text())
ch=np.memmap(res/'Cherry.bytes',mode='r',dtype='<f4',offset=76).reshape(2,-1,3,3)
pk=np.fromfile(res/'LoopPackets.bytes',dtype='<i4')
assert tuple(pk[:3])==(0x3148434c,ch.shape[1],10)
slots={};at=3
for i in range(10):
    n=pk[at];at+=1
    slots[i]=np.concatenate([np.arange(p,p+k) for p,k in pk[at:at+2*n].reshape(-1,2)])
    at+=2*n
assert at==len(pk)
table=defaultdict(list)
for p,aa,bb,start,n,side in re.findall(r'case (\d+): (?:Drive\((\d+),(\d+)\);)?Walk\((\d+),(\d+),(\d+)\);',source('BendFronts')):
    p,start,n,side=map(int,(p,start,n,side))
    if aa:table[p].append((-2,int(aa),int(bb)))
    table[p]+=[(-17,start,n),(0,start+n,side)]
want=defaultdict(list)
for q in survey['stats']:
    if q['owner']!='Cherry':continue
    p=q['packet'];a,b=q['packetFaces']
    assert np.array_equal(slots[p][a:b],np.arange(*q['globalFaces']))
    want[p].append((q['slot'],a,b-a))
    if q.get('cheeks'):
        c,d=q['cheeks'];assert c==b
        want[p].append((0,c,d-c))
assert table==want and set(table)=={1,3,4,5,6,7,8}
assert struct.unpack_from('<4sIii',leaves)[:3]==(b'BDL1',76+ch.shape[1]*72,17)
off=16+17*8;counts=Counter();tops=Counter()
for p in range(10):
    nr=struct.unpack_from('<i',leaves,off)[0];off+=4
    spans=np.frombuffer(leaves,'<u2',count=nr*4,offset=off).reshape(nr,4).astype(int);off+=nr*8
    if p not in table:continue
    tags=ch[1,slots[p],0,0]
    taken=np.zeros(len(tags),bool)
    for tag,a,n in table[p]:
        assert not taken[a:a+n].any() and len(tags)>=a+n
        assert (tags[a:a+n]==tag).all() if tag else (tags[a:a+n]>=0).all()
        if tag:tops.update(v.tobytes()for v in ch[:,slots[p][a:a+n]].swapaxes(0,1))
        taken[a:a+n]=True;counts[tag]+=n
    # Stroll already removed 1083 from packet 7. Verify a disjoint
    # partition all the way through the BDL1 compaction and 021 remap.
    if p==7:
        assert not taken[2738:2896].any()
        taken[2738:2896]=True
    leaf=np.zeros(len(tags),bool)
    for a,n,g,to in spans:
        assert not (leaf[a:a+n]|taken[a:a+n]).any() and (tags[a:a+n]>=0).all()
        leaf[a:a+n]=True
    compact=slots[p][~leaf]
    offsets=np.cumsum(leaf)
    for mask in (tags>=0,np.isin(tags,[-2,-30]),tags==-17):
        keep=np.flatnonzero(mask&~taken&~leaf)
        assert np.array_equal(compact[keep-offsets[keep]],slots[p][keep])
assert off==len(leaves) and counts=={-2:1262,-17:629,0:576}

# Replay the same packed normals used in StrollMesh, including skinny
# fragments below Vector3.normalized's usual cutoff. No Unity mocks.
assert struct.unpack_from('<4si',fronts)==(b'BFR2',14)
off=8;triangles=small=meshes=0;present=Counter()
def part(tag):
    global off,triangles,small,meshes
    n=struct.unpack_from('<I',fronts,off)[0];off+=4
    assert 0<n<65536*24 and n%72==0
    v=np.frombuffer(fronts,'<f4',count=n//4,offset=off).reshape(2,-1,3,3);off+=n
    assert np.isfinite(v).all()
    if tag:assert (v[1,:,:,0]==tag).all()
    else:assert (v[1]==v[1,0,0]).all() and (v[1,0,0]==ch[1,44981,0]).all()
    p=v[0]*np.array([1,1,-1],dtype='f4')
    cross=np.cross(p[:,2]-p[:,0],p[:,1]-p[:,0])
    length=np.linalg.norm(cross,axis=1)
    assert (length>0).all()
    assert np.max(abs(np.linalg.norm(cross/length[:,None],axis=1)-1))<2e-7
    triangles+=len(length);small+=int((length<=1e-5).sum());meshes+=1
    return v
expected={-2:[305,569,386,0,2],-17:[142,169,131,162,25],0:[322,358,284,320,60]}
buckets=[(8,-15),(8,-16),(9,-16),(10,-15),(10,-16)]
rows={}
bits=0
for _ in range(14):
    cx,cz,hx,hz,tag=struct.unpack_from('<5i',fronts,off);off+=20
    assert (cx,cz)==(hx//2,hz//2) and cz==-8
    key=(hx,hz,tag);assert key not in rows
    q=rows[key]=[part(tag) for _ in range(10)]
    assert q[0].shape[1]==expected[tag][buckets.index((hx,hz))]
    bit=1<<(buckets.index((hx,hz))+{-2:0,-17:5,0:10}[tag])
    assert not bits&bit;bits|=bit
    if tag:present.update(v.tobytes() for v in q[0].swapaxes(0,1))
assert tops==present and bits==0x7ff7
def edge(t):
    p=t[0].reshape(-1,3)
    return np.unique(p[p[:,0]==720],axis=0)
families=[]
for tag,k in [(-17,3),(-2,2)]:
    edges=[edge(q)for q in rows[9,-16,tag]]
    families.append(edges)
    for y,mesh in zip(edges,rows[10,-16,tag]):
        assert y.shape==(k,3) and np.array_equal(y,edge(mesh))
    for sign in (1,-1):
        v=part(tag)[0]
        assert len(v)==(k-1)*2 and (v[:,:,0]==720).all()
        assert (sign*np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])[:,0]>0).all()
        for x,y,z in edges[0]:
            vals=np.unique(v[:,:,1][v[:,:,2]==z])
            assert len(vals)==2 and y==vals[1]
            for e in edges[1:]:assert vals[0]+.15<e[e[:,2]==z,1].min()<y
assert off==len(fronts) and meshes==144
# Simulate neighboring publication/retirement independent of the 72 m
# grade packet. West and east may disagree while a new grid is pending.
def axis(d):return 0 if abs(d)<504 else 1 if abs(d)<1296 else 2
states=0
for x in range(-6,16):
    for z in range(-18,3):
        grids={(h,k):axis((h-2*x)*72-36)+3*axis((k-2*z)*72-36)for h,k in buckets}
        for edges in families:assert np.array_equal(edges[1+grids[9,-16]],edges[1+grids[10,-16]])
        for mask in range(8):
            live=lambda cx:bool(mask&(1<<(cx-3)))
            mode=mask&6
            assert (mode==2)==(live(4)and not live(5))
            assert (mode==4)==(live(5)and not live(4))
            for (hx,hz,tag),parts in rows.items():
                near=live(hx//2)
                layer=0 if near else grids[hx,hz]+1
                assert (parts[layer]is parts[0])==near
            states+=1
print(dict(topTransfers=sum(tops.values()),originalSides=counts[0],nearSides=sum(expected[0]),
           meshes=meshes,triangles=triangles,tinyNormals=small,vertexIndexBytes=triangles*3*34,
           activeGridCombinations=states))
