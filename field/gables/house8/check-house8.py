"""Read-only verification of the 4591 successor on the original Gables code.
From project root run with Python -IB and NumPy. Use --assets with the proposed Unity Assets tree and --original for Gables. Default reads the installed successor from Unity/Assets.
"""
from pathlib import Path
from hashlib import sha256
import argparse,collections,re,struct
import numpy as np
if not __debug__:raise RuntimeError('Enable assertions')
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
p.add_argument('--original',type=Path)
opt=p.parse_args()
base=opt.assets
art=base/'Resources'
cs=base/'Amherst'
trial=fronts=leaves=art
module=cs/'BendHouses.cs'
control=Path('.source-versions/bend-release-01/Unity/Assets')
def get(file,pin):
    b=file.read_bytes()
    assert sha256(b).hexdigest()==pin,('stale input',file)
    return b
def compact(text):return re.sub(r'\s+','',re.sub(r'//[^\n]*','',text))
def require(text,*parts):
    start=0
    for token in parts:
        i=text.find(token,start)
        assert i>=start,token
        start=i+len(token)
def code(name,stage=''):
    path=cs
    return compact((path/(name+'.cs')).read_text())
def sha(b):return sha256(b).hexdigest()
src=get(module,'2e5a3194ac7564b3513e3384540a60fc1e5fddb445cb6d5693e236a960aa1b42').decode()
if opt.original:
    get(opt.original/'BendHouses.cs','ffc7cb37ab14c8c98297dc45d9c0129e950e7b0e76ea1bb88f4f847880929247')
    # The successor changes precisely one prefix, removes legacy foot rows
    # from that property only, and corrects the zero-length normals there.
    old=compact((opt.original/'BendHouses.cs').read_text())
    now=compact(src)
    start=now.index('if(packet==8){')
    before=now[:start]+now[now.index('varmaterials=',start):]
    compare=old.replace('8=>(7237,-11261,33,11464,3183,6604,8564),','8=>(7237,-11261,33,35371,29130,29130,29130),').replace('8=>new[]{464,512,644,692,836,884,1088,1136,1548,1768},','')
    assert before==compare
raw=get(trial/'Cherry.bytes','dff0e78090f40c38704403cfc781fd39c9dfc5b487c143dd0c2a08fe8c86e6bc')
packet=get(trial/'LoopPackets.bytes','53b54d915eea7ecb3a8056ac1c8becffa88877de6066f53c02c736bad16329e8')
leaf=get(leaves/'BendLeaves.bytes','a601f762401336c22ee4933c1ae2c568c7f3c1db4be1a49b55118563229a530d')
front=get(fronts/'BendFronts.bytes','b967350c1e60e7372234ce023e035f0ffdbfa51f1712b86d1ed07c7649602a05')
assert struct.unpack_from('<4si',front)==(b'BFR2',14)
assert struct.unpack_from('<4siii',leaf)==(b'BDL1',len(raw),17,59280)
# Production signatures and upload order. Installed mode additionally
# demands the contact-reader hook. Staged mode runs before it is wired.
nh=code('Neighborhood')
wanted=['if(j==0)firstRun=size/36;', 'varbuffers=DecodeSurface(faces,-3);']
wanted+=['if(i==8)ReadGablesApproach(faces);']
require(nh,*wanted,'ReadApproach(buffers);','TransferStones(i,buffers);','TransferBendFronts(i,buffers);','TransferBendLeaves(i,buffers);','TakeBendHouse(i,firstRun,raw,buffers);','varpart=UploadSurface(buffers,-3);')
require(nh,'indexFormat=n>65535?IndexFormat.UInt32:IndexFormat.UInt16','mesh.SetVertices(vertices,0,n);','mesh.SetUVs(0,uv,0,n);','mesh.SetNormals(buffers.normals,0,n);')
require(code('Rooflines'),'!occupied.Add(key)','if(bendHouses.TryGetValue(key,outvarowner)){','bendOwners++;continue;','group.sites.Add(')
require(code('GablesStep','step'),'GableDrive=217,GablePath=46,GableCaps=22','if(tag==-2)','elseif(tag==-17)','elseif(tag==-30)')
require(code('Stroll','fronts'),'8=>104','b.groups[19].Clear()')
require(code('BendFronts','fronts'),'case8:Drive(29130,217);Walk(30995,46,52);break;','0x32524642')
require(compact(src),'8=>(7237,-11261,33,35371,29130,29130,29130),','CopyBendLeafRange(src,0,dst,0,a);','if(packet==8){','if(dst.normals[v].sqrMagnitude!=0f)continue;','Vector3.Cross(dst.vertices[v+2]-origin,dst.vertices[v+1]-origin);','dst.normals[v]=dst.normals[v+1]=dst.normals[v+2]=cross/length;','materials.Add(i==14?hearthGlass:fronts[i]);','src.vertexCount-=n;','UploadSurface(dst,-3);')
assert '8=>new[]' not in compact(src)
rows=np.frombuffer(packet,'<i4')
geo=np.frombuffer(raw,'<f4',offset=76).reshape(2,-1,3,3)
assert tuple(rows[:3])==(0x3148434c,geo.shape[1],10)
start=3;lp=16+17*8
for i in range(10):
    count=int(rows[start]);start+=1
    runs=rows[start:start+2*count].reshape(-1,2);start+=2*count
    n=struct.unpack_from('<i',leaf,lp)[0];lp+=4
    changes=np.frombuffer(leaf,'<u2',count=n*4,offset=lp).reshape(-1,4).astype(int);lp+=n*8
    if i!=8:continue
    assert runs[0].tolist()==[174614,35371]
    source=np.concatenate([np.arange(x,x+y)for x,y in runs])
    removed=np.zeros(len(source),bool)
    for j,k,_,_ in changes:
        assert j>=35371 and not removed[j:j+k].any()
        removed[j:j+k]=True
assert len(source)==39839 and start==len(rows) and lp==len(leaf)
P,U=geo[:,source]
address=np.frombuffer(raw,'<f4',count=18,offset=4).reshape(-1,2)[8]
assert list(map(round,address.astype(float)*10))==[7237,-11261]
assert np.all(source[:35371]==np.arange(174614,209985))
# Independently derive the architecture limit from the first terrain
# apron. Early -30 and later -2 both render through slot 8.
tags=U[:,0,0]
end=int(np.min(np.flatnonzero(tags==-2)))
assert end==29130
assert sha(P[:end].tobytes()+U[:end].tobytes())=='3fb656bc3ca2213e24372afc52db056dfbe0ed9c1834f7b3351b170c31006881'
assert np.array_equal(np.flatnonzero(tags==-2),np.arange(29130,29347))
assert np.array_equal(np.flatnonzero(tags==-17),np.arange(30995,31041))
assert len(tags[tags==-14])==104 and (tags[31041:31093]>=0).all()
contact=(tags==-2)|(tags==-17)|(tags==-30)
assert contact.sum()==285 and contact[:end].sum()==22
assert (tags[removed]>=0).all() and not removed[31041:31093].any()
kept=(tags!=-14)&(tags!=-2)&(tags!=-17)
kept[31041:31093]=False
assert kept[:end].all()
# Copy the compacted triplets and test every submesh using the reflected
# order 021. Original and retained order must be identical per material.
col=np.maximum(0,U[:,0])
rgb=np.rint(31*np.where(col<.0031308,col*12.92,1.055*col**(1/2.4)-.055)).astype(int)
layer=np.zeros(len(tags),int)
for i,color in enumerate([(23,14,10),(31,0,31),(0,31,0),(0,31,31),(31,31,0)],1):layer[(rgb==color).all(axis=1)]=i
for tag,slot in [(-1,7),(-2,8),(-8,14),(-10,16),(-14,19),(-15,20),(-17,22),(-30,8)]:layer[tags==tag]=slot
assert not (layer[tags<0]==0).any()
render=kept&~removed
compacted=np.flatnonzero(~removed)
house=compacted[:end].copy()
yard=compacted[end:].copy()
assert np.array_equal(house,np.arange(end))
assert len(yard)*3<65536<3*len(house)
assert (layer[house]==8).sum()==22 and not np.isin(layer[yard[kept[yard]]],[8,19,22]).any()
for slot in np.unique(layer):
    before=np.flatnonzero((layer==slot)&render)
    index=np.flatnonzero((layer[compacted]==slot)&kept[compacted])
    shellIds=index[index<end]
    outside=index[index>=end]-end
    assert np.array_equal(before,np.r_[house[shellIds],yard[outside]])
    tri=shellIds[:,None]*3+np.array([[0,2,1]])
    assert np.array_equal(P[house].reshape(-1,3)[tri],P.reshape(-1,3)[tri])
    assert np.array_equal(U[house].reshape(-1,3)[tri],U.reshape(-1,3)[tri])
assert len({t.tobytes()for t in P[house]})==end
# Compute an independent world-space orientation before the reflection.
original=np.cross(P[house,1]-P[house,0],P[house,2]-P[house,0])
original[:,2]*=-1
positions=P[house].copy()
positions[:,:,2]*=-1
triangles=positions[:,[0,2,1]]
cross=np.cross(triangles[:,1]-triangles[:,0],triangles[:,2]-triangles[:,0])
assert np.array_equal(cross,original)
mag=np.linalg.norm(cross,axis=1)
initial=cross/np.where(mag>1e-5,mag,np.inf)[:,None]
zero=np.flatnonzero((initial*initial).sum(axis=1)==0)
assert zero.tolist()==[6831] and mag[6831]>1e-9 and tags[6831]==-1
corrected=initial.copy()
corrected[zero]=cross[zero]/mag[zero,None]
assert np.max(abs(np.linalg.norm(corrected,axis=1)-1))<2e-7
assert np.flatnonzero((initial!=corrected).any(axis=1)).tolist()==[6831]
assert np.array_equal(initial[[6830,6832]],corrected[[6830,6832]])
np.testing.assert_allclose(corrected[6831],[-.611723,.14015986,-.7785565],atol=.000002)
assert np.array_equal(positions*np.array([1,1,-1],np.float32),P[:end])
# New shell is a single owner. No residual copies of the old deck or
# omitted original normals. Compare all other six selectable prefixes.
prior=control/'Resources'
old=np.memmap(prior/'Cherry.bytes','<f4','r',offset=76).reshape(2,-1,3,3)
assert np.array_equal(geo[:,:174614],old[:,:174614])
legacy=old[0,174614+6604:174614+8564]
assert not ({f.tobytes()for f in legacy}&{f.tobytes() for f in P})
assert not (P[house].reshape(-1,3)[:,0]>=720).all() and (P[house].reshape(-1,3)[:,0]>720).any()
oldBytes=(5143+80+8311)*96+(5143+80+7892)*6
newBytes=29130*108+len(yard)*96+render[yard].sum()*6
print('Staged' if opt.original else 'Installed','4591 pass',dict(shell=end,vertices=3*end,slotFaces=dict(collections.Counter(layer[house].tolist())),postLeaves=len(yard),drawnYard=int(render[yard].sum()),fixedNormal=int(zero[0]),normal=corrected[6831].tolist(),bytes=int(newBytes),delta=int(newBytes-oldBytes)))
